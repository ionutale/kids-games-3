<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Half and share redesign, round 1 (3 mechanics).
	 * All three mechanics solve the same four demo boards (levels 1, 4, 7, 10)
	 * and reuse only the 10 approved shared realistic fruit.* stickers (plus the
	 * shared realistic bunny face.happy in C):
	 *   A Picnic two-plate deal — tap the platter to deal a pair, then tap the numeral tag.
	 *   B Halving board divider — drag or tap the wooden divider to split the row in half, then tap the tag.
	 *   C Bunny's number house — drag or tap the half tile into the house slot; both windows fill.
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
		type PrototypeMechanicKey
	} from '#lib/half-share-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const DEAL_MS = 280;
	const TILES = [1, 2, 3, 4, 5, 6];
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
	const prefix = $derived(iteration === 'A' ? 'pn' : iteration === 'B' ? 'hb' : 'bh');
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/half-share', { locale }));

	const goal = $derived(m.half_desc());
	const promptText = $derived(m.half_prompt_lead() + m.half_prompt_word() + m.half_prompt_tail());
	const hint = $derived(m.half_hint());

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

	// ── Shared game state (one active iteration; switching resets fresh) ────
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrong = $state<number | null>(null);
	let right = $state<number | null>(null);
	let misses = $state(0);

	// A — Picnic two-plate deal
	let aDealt = $state(0);
	let aPhase = $state<'deal' | 'tags'>('deal');
	let aBusy = $state(false);
	let aFlying = $state(false);

	// B — Halving board divider
	let cutGap = $state(0);
	let hbPhase = $state<'split' | 'tags'>('split');
	let hbDragging = $state(false);
	let hbPointer = -1;
	let hbMoved = false;
	let hbSuppressClick = false;
	let hbRowEl = $state<HTMLDivElement | null>(null);
	let wrongKind = $state<'cut' | 'tag' | null>(null);
	let wrongGap = $state<number | null>(null);

	// C — Bunny's number house
	let bhDragValue = $state<number | null>(null);
	let bhDragActive = $state(false);
	let bhHover = $state(false);
	let bhGhost = $state<{ x: number; y: number } | null>(null);
	let bhPointer = -1;
	let bhStartX = 0;
	let bhStartY = 0;
	let bhMovedFlag = false;
	let bhSuppressClick = false;

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct' && right !== null);
	const aLeft = $derived(Math.max(0, current.shown - aDealt));
	const aEach = $derived(Math.floor(aDealt / 2));
	const platterIndices = $derived(
		Array.from({ length: Math.max(0, current.shown - aDealt) }, (_, i) => aDealt + i)
	);
	const plateIndices = $derived(Array.from({ length: aEach }, (_, i) => i));
	const rowIndices = $derived(Array.from({ length: current.shown }, (_, i) => i));
	const gapTicks = $derived(Array.from({ length: current.shown + 1 }, (_, i) => i));
	const roofIndices = $derived(Array.from({ length: current.shown }, (_, i) => i));
	const leftFill = $derived(correct ? Array.from({ length: current.answer }, (_, i) => i) : []);
	const rightFill = $derived(
		correct ? Array.from({ length: current.answer }, (_, i) => current.answer - 1 - i) : []
	);
	const splitGood = $derived(hbPhase === 'tags');
	const helperGood = $derived(correct || (iteration === 'B' && hbPhase === 'tags'));

	const helper = $derived.by(() => {
		if (correct) {
			if (iteration === 'A') {
				return `Fair share! ${current.shown} split into two halves of ${current.answer}.`;
			}
			return `Two equal halves of ${current.answer}!`;
		}
		if (iteration === 'A') {
			return aPhase === 'deal'
				? 'Tap the fruit platter to deal one fruit to each plate.'
				: 'Both plates have the same! Tap how many are on each plate.';
		}
		if (iteration === 'B') {
			return hbPhase === 'split'
				? 'Drag the wooden divider along the board to cut the row into two equal halves — or tap the board.'
				: `Cut in half! ${current.shown} has two equal halves. Now tap how many are in each.`;
		}
		return 'Count the fruit on the roof. Drag the tile that shows how many go in each half into the house — or just tap it.';
	});

	function resetBhDrag(): void {
		bhPointer = -1;
		bhMovedFlag = false;
		bhDragActive = false;
		bhDragValue = null;
		bhHover = false;
		bhGhost = null;
	}
	function resetHbDrag(): void {
		hbPointer = -1;
		hbDragging = false;
		hbMoved = false;
	}
	function resetBoardState(): void {
		feedback = null;
		wrong = null;
		right = null;
		wrongKind = null;
		wrongGap = null;
		aDealt = 0;
		aPhase = 'deal';
		aBusy = false;
		aFlying = false;
		cutGap = 0;
		hbPhase = 'split';
		resetHbDrag();
		resetBhDrag();
	}
	function start(): void {
		timers.clear();
		board = 0;
		pips = [false, false, false];
		done = false;
		misses = 0;
		bhSuppressClick = false;
		hbSuppressClick = false;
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
	function dealPair(): void {
		if (!alive || done || feedback !== null) return;
		if (iteration !== 'A' || aPhase !== 'deal' || aBusy) return;
		if (aDealt + 2 > current.shown) return;
		aDealt += 2;
		aBusy = true;
		aFlying = true;
		timers.later(DEAL_MS, () => {
			aBusy = false;
			aFlying = false;
			if (aDealt >= current.shown) aPhase = 'tags';
		});
	}

	// ── A / B tag actions ───────────────────────────────────────────────────
	function pickTag(value: number): void {
		if (!alive || done || feedback !== null) return;
		if (iteration === 'A' && aPhase !== 'tags') return;
		if (iteration === 'B' && hbPhase !== 'tags') return;
		if (iteration !== 'A' && iteration !== 'B') return;
		if (value === current.answer) {
			right = value;
			wrong = null;
			wrongKind = null;
			wrongGap = null;
			feedback = 'correct';
			timers.later(ADVANCE_MS, finishBoard);
		} else {
			right = null;
			wrong = value;
			wrongKind = 'tag';
			wrongGap = null;
			feedback = 'wrong';
			misses += 1;
			timers.later(WRONG_MS, () => {
				feedback = null;
				wrong = null;
				wrongKind = null;
				wrongGap = null;
			});
		}
	}

	// ── B actions ───────────────────────────────────────────────────────────
	function clampGap(gap: number): number {
		return Math.max(0, Math.min(current.shown, Math.round(gap)));
	}
	function gapFromClientX(clientX: number): number | null {
		const el = hbRowEl;
		if (!el) return null;
		const rect = el.getBoundingClientRect();
		if (rect.width <= 0) return null;
		return clampGap(((clientX - rect.left) / rect.width) * current.shown);
	}
	function commitCut(gap: number): void {
		if (!alive || done || feedback !== null || hbPhase !== 'split') return;
		const target = clampGap(gap);
		cutGap = target;
		if (target * 2 === current.shown) {
			hbPhase = 'tags';
		} else {
			right = null;
			wrong = null;
			wrongKind = 'cut';
			wrongGap = target;
			feedback = 'wrong';
			misses += 1;
			timers.later(WRONG_MS, () => {
				feedback = null;
				wrongKind = null;
				wrongGap = null;
			});
		}
	}
	function dividerDown(event: PointerEvent): void {
		if (!alive || done || feedback !== null || hbPhase !== 'split') return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		event.preventDefault();
		hbPointer = event.pointerId;
		hbDragging = true;
		hbMoved = false;
	}
	function dividerMove(event: PointerEvent): void {
		if (hbPointer === -1 || event.pointerId !== hbPointer) return;
		if (!alive || done || feedback !== null || hbPhase !== 'split') return;
		const gap = gapFromClientX(event.clientX);
		if (gap === null) return;
		hbMoved = true;
		if (gap !== cutGap) cutGap = gap;
	}
	function dividerUp(event: PointerEvent): void {
		if (hbPointer === -1 || event.pointerId !== hbPointer) return;
		const gap = cutGap;
		hbPointer = -1;
		hbDragging = false;
		hbMoved = false;
		hbSuppressClick = true;
		timers.later(0, () => {
			hbSuppressClick = false;
		});
		commitCut(gap);
	}
	function dividerCancel(event: PointerEvent): void {
		if (hbPointer === -1 || event.pointerId !== hbPointer) return;
		resetHbDrag();
	}
	function rowClick(event: MouseEvent): void {
		if (!alive || done || feedback !== null || hbPhase !== 'split') return;
		if (hbSuppressClick) return;
		const target = event.target as Element | null;
		if (target?.closest?.('.hb-divider')) return;
		const gap = gapFromClientX(event.clientX);
		if (gap === null) return;
		commitCut(gap);
	}

	// ── C actions ───────────────────────────────────────────────────────────
	function pickTile(value: number): void {
		if (!alive || done || feedback !== null) return;
		if (iteration !== 'C') return;
		if (value === current.answer) {
			right = value;
			wrong = null;
			feedback = 'correct';
			timers.later(ADVANCE_MS, finishBoard);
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
	function tileDown(event: PointerEvent, value: number): void {
		if (!alive || done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		bhPointer = event.pointerId;
		bhStartX = event.clientX;
		bhStartY = event.clientY;
		bhDragValue = value;
		bhMovedFlag = false;
		bhDragActive = false;
		bhHover = false;
		bhGhost = null;
	}
	function tileMove(event: PointerEvent): void {
		if (bhPointer === -1 || event.pointerId !== bhPointer || bhDragValue === null) return;
		if (!alive) return;
		if (!bhMovedFlag) {
			if (Math.hypot(event.clientX - bhStartX, event.clientY - bhStartY) < 8) return;
			bhMovedFlag = true;
			bhDragActive = true;
		}
		bhGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		bhHover = !!under?.closest?.('.bh-slot');
	}
	function tileUp(event: PointerEvent): void {
		if (bhPointer === -1 || event.pointerId !== bhPointer) return;
		const value = bhDragValue;
		const wasMoved = bhMovedFlag;
		const over = bhHover;
		resetBhDrag();
		if (wasMoved) {
			bhSuppressClick = true;
			timers.later(0, () => {
				bhSuppressClick = false;
			});
			if (over && value !== null && !done && feedback === null) pickTile(value);
		}
	}
	function tileCancel(event: PointerEvent): void {
		if (bhPointer === -1 || event.pointerId !== bhPointer) return;
		resetBhDrag();
	}
	function tileClick(value: number): void {
		if (bhSuppressClick) return;
		pickTile(value);
	}

	function onWindowPointerMove(event: PointerEvent): void {
		dividerMove(event);
		tileMove(event);
	}
	function onWindowPointerUp(event: PointerEvent): void {
		dividerUp(event);
		tileUp(event);
	}
	function onWindowPointerCancel(event: PointerEvent): void {
		dividerCancel(event);
		tileCancel(event);
	}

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
		resetHbDrag();
		resetBhDrag();
	});

	const statePanel = $derived.by(() => {
		let choice = '—';
		let result: 'idle' | 'split' | 'correct' | 'wrong' | 'done' = 'idle';
		if (done) {
			result = 'done';
		} else if (iteration === 'B') {
			if (feedback === 'wrong') {
				result = 'wrong';
				if (wrongKind === 'cut' && wrongGap !== null) choice = `Cut at ${wrongGap} · not half`;
				else if (wrong !== null) choice = `Picked ${wrong} · not half`;
			} else if (feedback === 'correct' && right !== null) {
				result = 'correct';
				choice = `Picked ${right} ✓`;
			} else if (hbPhase === 'tags') {
				result = 'split';
				choice = 'Cut in half ✓';
			}
		} else if (feedback === 'correct' && right !== null) {
			result = 'correct';
			choice = `Picked ${right} ✓`;
		} else if (feedback === 'wrong' && wrong !== null) {
			result = 'wrong';
			choice = `Picked ${wrong} · not half`;
		}
		const progress = done ? '—' : feedback === 'correct' ? '1 / 1' : '0 / 1';
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done ? '—' : `${current.shown} · ?`,
			progress,
			choice,
			result,
			misses
		};
	});
	const progressLabel = $derived(
		iteration === 'A' ? 'Shared' : iteration === 'B' ? 'Split' : 'Filled'
	);
</script>

{#snippet burst(p: string)}
	{#if correct && right !== null}
		<span class="half-burst {p}-burst" aria-hidden="true">
			{#each SPARKS as spark, index (index)}
				<i
					class="half-spark {p}-spark"
					style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
				></i>
			{/each}
		</span>
	{/if}
{/snippet}

{#snippet pipsBlock(p: string)}
	<div class="half-pips {p}-pips" aria-hidden="true">
		{#each pips as filled, index (index)}
			<span class="half-pip {p}-pip" class:full={filled}></span>
		{/each}
	</div>
{/snippet}

{#snippet tagsBlock(p: string, asleep: boolean, label: string, onpick: (value: number) => void)}
	<div class="half-tags {p}-tags" role="group" aria-label={label}>
		{#each current.options as option (option)}
			<button
				class="half-tag {p}-tag"
				class:asleep
				class:good={correct && right === option}
				class:wrong={feedback === 'wrong' && wrong === option}
				data-value={option}
				type="button"
				disabled={done || asleep || feedback !== null}
				aria-label={String(option)}
				onclick={() => onpick(option)}
			>
				<span class="half-tag-hole" aria-hidden="true"></span>
				<span class="half-tag-num {p}-tag-num">{option}</span>
			</button>
		{/each}
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Half and share redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Half and share — mechanics</h1>
		<p>
			Learning goal: <strong>{goal}</strong> Existing game: kind <code>choice</code> with native
			<code>fruitGroup</code>, prompt <code>half_prompt_lead</code>/<code>half_prompt_word</code>/
			<code>half_prompt_tail</code> ( <strong class="proto-prompt">“{promptText}”</strong> ) and
			hint
			<code>half_hint</code> ( <strong class="proto-hint">“{hint}”</strong> ). Four demo boards
			mirror the level ladder (levels 1, 4, 7, 10): {#each DEMO_BOARDS as b, index (b.id)}{index > 0
					? '; '
					: ''}Board
				{b.id} Level {b.level} / {b.fruit} / shown {b.shown} → answer {b.answer} / options
				{b.options.join(', ')}{/each}. In every mechanic the child acts out or builds the two equal
			halves from realistic fruit, then commits the answer: <strong>A Picnic two-plate deal</strong>
			— a sunny picnic blanket with sky, sun, two drifting clouds, hills, grass, flowers, butterflies,
			red gingham blanket and wicker hamper; tap the wooden fruit platter to deal a pair, one fruit arcing
			to the left plate and one to the right plate, until the platter is empty, then tap the woken wooden
			numeral tag showing how many are on each plate.
			<strong>B Halving board divider</strong>
			— a sunny kitchen-garden table with checkered cloth, window, sun, clouds and potted herbs; drag
			the chunky wooden divider along the cutting board (or tap the board) to cut the single fruit row
			at the middle gap, then tap the woken numeral tag showing how many are in each half.
			<strong>C Bunny's number house</strong>
			— a cozy playroom-garden with sky, sun, clouds, flowers and rug; a wooden toy house with a round
			honey roof plaque showing the whole pile, two empty dashed windows, a wooden tile slot and a tray
			of six wooden number tiles 1–6, with the shared realistic bunny peeking beside it; drag or tap the
			tile that shows how many go in each half and both windows mirror-fill with realistic fruit. Every
			right answer gives localized <code>correctTap</code> in green, 6 sparks, a green helper, a
			1040 ms honey-pip hold and then advances; every wrong answer shows a coral 900 ms lock with
			localized <code>tryAgain</code> “Try again!” (tags stay or wake as designed, no fail state,
			misses counted). The 4th board win shows three stars, realistic apple + watermelon art in a
			dashed wooden frame, Confetti and Play again. Shared art only: the 10 approved shared
			realistic <code>fruit.*</code> stickers and the shared realistic bunny
			<code>face.happy</code> in C — no new stickers, art keys or messages.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Half and share round 1 mechanics">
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
					<div class="half-win-art {prefix}-win-art" aria-hidden="true">
						<span class="half-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="half-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{active.doneTitle}</h2>
					<p>{active.doneSubtitle}</p>
					<div class="half-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					<button class="btn" type="button" onclick={start}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.half_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<p class="half-helper {prefix}-helper" class:good={helperGood}>{helper}</p>
				{@render pipsBlock(prefix)}

				{#if iteration === 'A'}
					<div
						class="half-stage pn-stage"
						data-iteration="A"
						data-board={board + 1}
						data-phase={aPhase}
						data-feedback={feedback ?? ''}
						data-busy={aBusy ? 'true' : 'false'}
						data-dealt={aDealt}
					>
						<span class="pn-sky" aria-hidden="true"></span>
						<span class="pn-sun" aria-hidden="true"></span>
						<span class="pn-cloud c1" aria-hidden="true"></span>
						<span class="pn-cloud c2" aria-hidden="true"></span>
						<span class="pn-hill back" aria-hidden="true"></span>
						<span class="pn-hill front" aria-hidden="true"></span>
						<span class="pn-meadow" aria-hidden="true"></span>
						<span class="pn-flowers" aria-hidden="true">
							{#each FLOWERS as i (i)}<i class="pn-flower f{i + 1}"></i>{/each}
						</span>
						{#each BUTTERFLIES as i (i)}
							<i class="pn-butterfly b{i + 1}" aria-hidden="true"></i>
						{/each}
						<span class="pn-blanket" aria-hidden="true"></span>
						<span class="pn-hamper" aria-hidden="true">
							<i class="pn-hamper-handle"></i>
							<i class="pn-hamper-body"></i>
							<i class="pn-hamper-lid"></i>
						</span>
						<span class="pn-note" aria-live="off">
							{#if aPhase === 'deal'}{aBusy ? 'Dealing one each…' : 'Deal 1 each!'}{:else}Plates
								match!{/if}
						</span>
						<div class="pn-play">
							<div class="pn-plate left" class:good={correct} role="group" aria-label="Left plate">
								<span class="pn-plate-label" aria-hidden="true">Left plate</span>
								<div
									class="pn-plate-fruits"
									role="img"
									aria-label={`${aEach} ${current.fruitPlural} on the left plate`}
								>
									{#each plateIndices as idx (idx)}
										<span class="pn-mini left" data-fruit-index={idx}>
											<FruitArt fruit={current.fruit} i={idx} happy={correct} />
										</span>
									{/each}
								</div>
							</div>
							<button
								class="pn-platter"
								type="button"
								disabled={done || aPhase !== 'deal' || aBusy || aLeft < 2 || feedback !== null}
								aria-label={`Fruit platter with ${aLeft} ${current.fruitPlural}`}
								onclick={dealPair}
							>
								<div
									class="pn-platter-fruits"
									role="img"
									aria-label={`${aLeft} ${current.fruitPlural} on the platter`}
								>
									{#each platterIndices as idx (idx)}
										<span class="pn-platter-fruit" data-fruit-index={idx}>
											<FruitArt fruit={current.fruit} i={idx} />
										</span>
									{/each}
								</div>
								<span class="pn-platter-label" aria-hidden="true">
									{#if aBusy}Dealing…{:else if aPhase === 'tags'}Platter empty{:else if aLeft === 0}Platter
										empty{:else}{aLeft} on the platter{/if}
								</span>
							</button>
							<div
								class="pn-plate right"
								class:good={correct}
								role="group"
								aria-label="Right plate"
							>
								<span class="pn-plate-label" aria-hidden="true">Right plate</span>
								<div
									class="pn-plate-fruits"
									role="img"
									aria-label={`${aEach} ${current.fruitPlural} on the right plate`}
								>
									{#each plateIndices as idx (idx)}
										<span class="pn-mini right" data-fruit-index={idx}>
											<FruitArt fruit={current.fruit} i={idx} happy={correct} />
										</span>
									{/each}
								</div>
							</div>
						</div>
						{#if aFlying}
							<span class="pn-fly left" aria-hidden="true">
								<FruitArt fruit={current.fruit} i={1} />
							</span>
							<span class="pn-fly right" aria-hidden="true">
								<FruitArt fruit={current.fruit} i={2} />
							</span>
						{/if}
						{@render burst('pn')}
						{@render tagsBlock(
							'pn',
							aPhase !== 'tags',
							'How many fruit are on each plate?',
							pickTag
						)}
					</div>
				{:else if iteration === 'B'}
					<div
						class="half-stage hb-stage"
						data-iteration="B"
						data-board={board + 1}
						data-phase={hbPhase}
						data-gap={cutGap}
						data-feedback={feedback ?? ''}
					>
						<span class="hb-wall" aria-hidden="true"></span>
						<div class="hb-window" aria-hidden="true">
							<span class="hb-window-sky"></span>
							<span class="hb-window-sun"></span>
							<span class="hb-cloud c1"></span>
							<span class="hb-cloud c2"></span>
							<span class="hb-window-bar v"></span>
							<span class="hb-window-bar h"></span>
						</div>
						<span class="hb-tablecloth" aria-hidden="true"></span>
						<span class="hb-pots" aria-hidden="true">
							<i class="hb-pot p1">
								<b class="hb-herb h1"></b><b class="hb-herb h2"></b><b class="hb-herb h3"></b>
							</i>
							<i class="hb-pot p2"><b class="hb-herb h1"></b><b class="hb-herb h2"></b></i>
							<i class="hb-pot-flower p3"></i>
						</span>
						<div class="hb-board">
							<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_noninteractive_element_interactions -->
							<div
								class="hb-row"
								bind:this={hbRowEl}
								role="group"
								aria-label={`${current.shown} ${current.fruitPlural} in a row`}
								onclick={rowClick}
							>
								<span class="hb-half left" class:good={splitGood || correct} aria-hidden="true"
								></span>
								<span class="hb-half right" class:good={splitGood || correct} aria-hidden="true"
								></span>
								{#each rowIndices as idx (idx)}
									<span class="hb-cell" data-index={idx}>
										<span class="hb-fruit">
											<FruitArt fruit={current.fruit} i={idx} happy={correct} />
										</span>
									</span>
								{/each}
								<div
									class="hb-divider"
									class:dragging={hbDragging}
									class:wobble={feedback === 'wrong' && wrongKind === 'cut'}
									class:locked={hbPhase === 'tags'}
									role="slider"
									tabindex="0"
									aria-label="Wooden divider"
									aria-valuemin="0"
									aria-valuemax={current.shown}
									aria-valuenow={cutGap}
									data-gap={cutGap}
									style={`left:${(cutGap / current.shown) * 100}%`}
									onpointerdown={dividerDown}
								>
									<span class="hb-wood" aria-hidden="true">
										<span class="hb-knob"></span>
										<span class="hb-wood-face"></span>
									</span>
								</div>
							</div>
							<div class="hb-ticks" aria-hidden="true">
								{#each gapTicks as g (g)}
									<span class="hb-tick" style={`left:${(g / current.shown) * 100}%`}></span>
								{/each}
							</div>
							<div class="hb-brackets" class:show={splitGood || correct} aria-hidden="true">
								<span class="hb-bracket left"></span>
								<span class="hb-bracket right"></span>
							</div>
						</div>
						{@render burst('hb')}
						{@render tagsBlock(
							'hb',
							hbPhase !== 'tags',
							'How many fruit are in each half?',
							pickTag
						)}
					</div>
				{:else}
					<div
						class="half-stage bh-stage"
						data-iteration="C"
						data-board={board + 1}
						data-phase={feedback ?? 'idle'}
						data-feedback={feedback ?? ''}
					>
						<span class="bh-sky" aria-hidden="true"></span>
						<span class="bh-sun" aria-hidden="true"></span>
						<span class="bh-cloud c1" aria-hidden="true"></span>
						<span class="bh-cloud c2" aria-hidden="true"></span>
						<span class="bh-hill back" aria-hidden="true"></span>
						<span class="bh-hill front" aria-hidden="true"></span>
						<span class="bh-ground" aria-hidden="true"></span>
						<span class="bh-rug" aria-hidden="true"></span>
						<span class="bh-flowers" aria-hidden="true">
							{#each FLOWERS as i (i)}<i class="bh-flower f{i + 1}"></i>{/each}
						</span>
						<div class="bh-play">
							<div class="bh-house">
								<div class="bh-roof" aria-hidden="true"></div>
								<div
									class="bh-plaque"
									class:good={correct}
									role="img"
									aria-label={`Roof pile of ${current.shown} ${current.fruitPlural}`}
								>
									<div class="bh-roof-fruits">
										{#each roofIndices as idx (idx)}
											<span class="bh-roof-fruit" data-fruit-index={idx}>
												<FruitArt fruit={current.fruit} i={idx} happy={correct} />
											</span>
										{/each}
									</div>
								</div>
								<div class="bh-front">
									<div
										class="bh-window left"
										class:good={correct}
										role="group"
										aria-label="Left window"
									>
										{#if correct && right !== null}
											{#each leftFill as idx, order (order)}
												<span
													class="bh-win-fruit"
													data-fruit-index={idx}
													style={`animation-delay:${order * 45}ms`}
												>
													<FruitArt fruit={current.fruit} i={idx} happy />
												</span>
											{/each}
										{:else}
											<span class="bh-window-empty" aria-hidden="true"></span>
										{/if}
									</div>
									<div
										class="bh-slot"
										class:hot={bhDragActive && bhHover}
										class:good={correct}
										data-role="slot"
										role="group"
										aria-label="Tile slot on the house"
									>
										{#if correct && right !== null}
											<span class="bh-placed" data-placed={right}>{right}</span>
										{:else}
											<span class="bh-slot-dash" aria-hidden="true"></span>
										{/if}
									</div>
									<div
										class="bh-window right"
										class:good={correct}
										role="group"
										aria-label="Right window"
									>
										{#if correct && right !== null}
											{#each rightFill as idx, order (order)}
												<span
													class="bh-win-fruit"
													data-fruit-index={idx}
													style={`animation-delay:${order * 45}ms`}
												>
													<FruitArt fruit={current.fruit} i={idx} happy />
												</span>
											{/each}
										{:else}
											<span class="bh-window-empty" aria-hidden="true"></span>
										{/if}
									</div>
								</div>
							</div>
							<div
								class="bh-bunny"
								class:hop={correct}
								class:oops={feedback === 'wrong'}
								role="img"
								aria-label="Bunny"
							>
								<span class="bh-bunny-glow" aria-hidden="true"></span>
								<span class="bh-bunny-face"><BunnyFace emotion="happy" i={2} /></span>
							</div>
						</div>
						{@render burst('bh')}
						<div class="bh-tiles" role="group" aria-label="How many go in each half?">
							{#each TILES as n (n)}
								<button
									class="bh-tile"
									class:good={correct && right === n}
									class:wrong={feedback === 'wrong' && wrong === n}
									class:dim={bhDragActive && bhDragValue === n}
									data-value={n}
									type="button"
									disabled={done || feedback !== null}
									aria-label={String(n)}
									onpointerdown={(event) => tileDown(event, n)}
									onclick={() => tileClick(n)}
								>
									<span class="bh-tile-notch" aria-hidden="true"></span>
									<span class="bh-tile-num">{n}</span>
								</button>
							{/each}
						</div>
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
					<dt>{progressLabel}</dt>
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

	<section class="proto-tray" aria-label="Fruits in Half and share">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused in all three mechanics; C also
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

{#if bhDragActive && bhGhost && bhDragValue !== null}
	<span class="bh-ghost" style={`left:${bhGhost.x}px; top:${bhGhost.y}px;`} aria-hidden="true">
		<span class="bh-ghost-num">{bhDragValue}</span>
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
	onpointermove={onWindowPointerMove}
	onpointerup={onWindowPointerUp}
	onpointercancel={onWindowPointerCancel}
/>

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
	.hb-divider:focus-visible,
	.half-tag:focus-visible,
	.bh-tile:focus-visible,
	.pn-platter:focus-visible {
		outline: 4px solid var(--sky, #5aa9e6);
		outline-offset: 3px;
	}

	.proto-done {
		position: relative;
		text-align: center;
		padding: 1rem 0.5rem 1rem;
	}

	.half-win-art {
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

	.pn-win-art {
		background: #fff9e8;
		border-color: #d9b478;
	}

	.hb-win-art {
		background: #fff6e0;
		border-color: #d9a04e;
	}

	.bh-win-art {
		background: #fff6f0;
		border-color: #d9b478;
	}

	.half-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.half-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.half-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.half-win-stars span:nth-child(2) {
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

	/* ── Shared helper, pips, tags ────────────────────────────────────────── */
	.half-helper {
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

	.half-helper.good {
		background: #eef9ea;
		border-color: #a9dca9;
		color: #2d6b32;
	}

	.half-pips {
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 0.5rem 0 0.6rem;
	}

	.half-pip {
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

	.half-pip.full {
		background: #ffd66e;
		transform: scale(1.08);
	}

	.half-tags {
		position: relative;
		z-index: 6;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
		width: fit-content;
		max-width: 100%;
		margin: 0 auto;
		padding: 0.42rem 0.6rem;
		border-radius: 1rem;
		background: rgba(255, 249, 236, 0.92);
		border: 2px solid #d9b98b;
		box-shadow: 0 0.25rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.half-tag {
		position: relative;
		display: grid;
		place-items: center;
		min-width: 3.05rem;
		min-height: 3.05rem;
		padding: 0.25rem 0.6rem;
		border-radius: 0.85rem;
		border: 2.5px solid #b7854e;
		background: linear-gradient(180deg, #f7dfb8, #e2bc86);
		color: #5b3a1e;
		font: inherit;
		font-size: 1.65rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		touch-action: manipulation;
		transition:
			border-color 160ms ease,
			background 160ms ease,
			transform 160ms ease,
			opacity 160ms ease,
			box-shadow 160ms ease,
			filter 160ms ease;
	}

	.half-tag.asleep {
		opacity: 0.42;
		filter: grayscale(0.85);
		cursor: default;
	}

	.half-tag:disabled {
		cursor: default;
	}

	.half-tag.good {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.3);
		animation: half-good-hop 520ms ease;
	}

	.half-tag.wrong {
		border-color: #e4574f;
		background: #fff0ee;
		color: #b93a34;
		animation: half-shake 420ms ease;
	}

	.half-tag-hole {
		position: absolute;
		top: 0.22rem;
		left: 50%;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #fff9ec;
		border: 1px solid #c9a26f;
		transform: translateX(-50%);
		box-sizing: border-box;
	}

	.half-tag-num {
		margin-top: 0.16rem;
	}

	/* ── Shared sparks ────────────────────────────────────────────────────── */
	.half-burst {
		position: absolute;
		inset: 0;
		z-index: 9;
		pointer-events: none;
	}

	.half-spark {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 2px;
		background: linear-gradient(135deg, #ffe38a, #f5a623);
		box-shadow: 0 0 0.35rem rgba(245, 166, 35, 0.65);
		opacity: 0;
		animation: half-spark-burst 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	@keyframes half-spark-burst {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.4) rotate(0deg);
		}
		22% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.1)
				rotate(var(--rot));
		}
	}

	@keyframes half-good-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.55rem) scale(1.1);
		}
		70% {
			transform: translateY(0.08rem) scale(1.03);
		}
		100% {
			transform: translateY(0) scale(1);
		}
	}

	@keyframes half-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.28rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.26rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.18rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.12rem) rotate(1deg);
		}
	}

	@keyframes half-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.6rem);
		}
	}

	@keyframes half-flutter {
		from {
			transform: translate(0, 0) rotate(-8deg);
		}
		to {
			transform: translate(0.7rem, -0.45rem) rotate(8deg);
		}
	}

	/* ── Stages ───────────────────────────────────────────────────────────── */
	.half-stage {
		position: relative;
		overflow: clip;
		border-radius: 1.3rem;
		border: 2px solid #e9cfa6;
		box-sizing: border-box;
		width: 100%;
	}

	/* ── A — Picnic two-plate deal ────────────────────────────────────────── */
	.pn-stage {
		min-height: 27.5rem;
		padding: 0.8rem 0.75rem 0.7rem;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 0.55rem;
		background: linear-gradient(180deg, #bfe6ff 0%, #e6f6ff 38%, #cfe9a8 38%, #a8d87c 100%);
	}

	.pn-sky {
		position: absolute;
		inset: 0 0 55% 0;
		background: linear-gradient(180deg, #a9dcff 0%, #e4f5ff 100%);
	}

	.pn-sun {
		position: absolute;
		top: 0.9rem;
		right: 1.3rem;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 38%, #fff3b0 0 30%, #ffd66e 55%, #f5a623 100%);
		box-shadow: 0 0 1.4rem rgba(255, 214, 110, 0.85);
		z-index: 1;
	}

	.pn-cloud {
		position: absolute;
		width: 4.6rem;
		height: 1.55rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow: 0 0.15rem 0.35rem rgba(120, 170, 200, 0.2);
		animation: half-cloud-drift 9s ease-in-out infinite alternate;
		z-index: 1;
	}

	.pn-cloud::before,
	.pn-cloud::after {
		content: '';
		position: absolute;
		background: #ffffff;
		border-radius: 50%;
	}

	.pn-cloud::before {
		left: 0.7rem;
		top: -0.62rem;
		width: 1.8rem;
		height: 1.8rem;
	}

	.pn-cloud::after {
		right: 0.75rem;
		top: -0.42rem;
		width: 1.35rem;
		height: 1.35rem;
	}

	.pn-cloud.c1 {
		left: 8%;
		top: 1.25rem;
	}

	.pn-cloud.c2 {
		right: 26%;
		top: 2.55rem;
		transform: scale(0.8);
		animation-delay: 1.6s;
	}

	.pn-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 1;
	}

	.pn-hill.back {
		left: -12%;
		right: 34%;
		bottom: 42%;
		height: 5.4rem;
		background: #9ed07a;
	}

	.pn-hill.front {
		right: -14%;
		left: 42%;
		bottom: 40%;
		height: 4.4rem;
		background: #8ac467;
	}

	.pn-meadow {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 46%;
		background: linear-gradient(180deg, #b6df8b 0%, #8cc766 100%);
		z-index: 1;
	}

	.pn-blanket {
		position: absolute;
		left: 3%;
		right: 3%;
		bottom: 3.3rem;
		height: 12.2rem;
		border-radius: 1.4rem;
		background-color: #e4574f;
		background-image:
			linear-gradient(90deg, rgba(255, 255, 255, 0.32) 50%, transparent 50%),
			linear-gradient(rgba(255, 255, 255, 0.32) 50%, transparent 50%);
		background-size: 2.4rem 2.4rem;
		border: 3px solid #c9433c;
		box-shadow: 0 0.45rem 0.8rem rgba(90, 45, 30, 0.2);
		transform: rotate(-1.2deg);
		z-index: 2;
	}

	.pn-hamper {
		position: absolute;
		left: 4.4rem;
		bottom: 16.4rem;
		width: 5.2rem;
		height: 4.4rem;
		z-index: 2;
		pointer-events: none;
		transform: scale(0.9);
		transform-origin: 50% 100%;
	}

	.pn-hamper-body {
		position: absolute;
		left: 0;
		bottom: 0;
		width: 4.6rem;
		height: 2.5rem;
		border-radius: 0.4rem 0.4rem 0.85rem 0.85rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(122, 82, 37, 0.34) 0 0.18rem,
				transparent 0.18rem 0.58rem
			),
			repeating-linear-gradient(
				0deg,
				rgba(122, 82, 37, 0.28) 0 0.18rem,
				transparent 0.18rem 0.58rem
			),
			linear-gradient(180deg, #e7c084, #c99355);
		border: 2px solid #9a6a3a;
		box-sizing: border-box;
	}

	.pn-hamper-lid {
		position: absolute;
		left: -0.15rem;
		bottom: 2.25rem;
		width: 4.9rem;
		height: 0.95rem;
		border-radius: 0.55rem;
		background: linear-gradient(180deg, #f0cf99, #d6a367);
		border: 2px solid #9a6a3a;
		box-sizing: border-box;
	}

	.pn-hamper-handle {
		position: absolute;
		left: 0.85rem;
		bottom: 2.8rem;
		width: 2.9rem;
		height: 1.7rem;
		border: 3px solid #9a6a3a;
		border-bottom-color: transparent;
		border-radius: 1.6rem 1.6rem 0 0;
		box-sizing: border-box;
	}

	.pn-flowers {
		position: absolute;
		inset: 0;
		z-index: 2;
		pointer-events: none;
	}

	.pn-flower {
		position: absolute;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd66e 0 32%, #fff 34% 60%, #f4a3a3 62% 100%);
		box-shadow: 0 0 0 0.16rem rgba(255, 255, 255, 0.35);
	}

	.pn-flower.f1 {
		left: 5%;
		bottom: 2.2rem;
	}

	.pn-flower.f2 {
		left: 13%;
		bottom: 1.2rem;
	}

	.pn-flower.f3 {
		right: 8%;
		bottom: 2.4rem;
	}

	.pn-flower.f4 {
		right: 18%;
		bottom: 1rem;
	}

	.pn-butterfly {
		position: absolute;
		width: 1.05rem;
		height: 1.05rem;
		z-index: 3;
		pointer-events: none;
		background:
			radial-gradient(ellipse at 26% 50%, #ffb3c8 0 48%, transparent 52%),
			radial-gradient(ellipse at 74% 50%, #b9a2ea 0 48%, transparent 52%);
		animation: half-flutter 4.6s ease-in-out infinite alternate;
	}

	.pn-butterfly.b1 {
		left: 30%;
		top: 5.2rem;
	}

	.pn-butterfly.b2 {
		right: 24%;
		top: 6.2rem;
		animation-delay: 1.2s;
	}

	.pn-note {
		position: absolute;
		top: 0.7rem;
		left: 50%;
		transform: translateX(-50%);
		z-index: 5;
		padding: 0.14rem 0.7rem;
		border-radius: 999px;
		background: rgba(255, 249, 236, 0.92);
		border: 1.5px solid #e8c98d;
		color: #8f5a1e;
		font-size: 0.74rem;
		font-weight: 800;
		white-space: nowrap;
		pointer-events: none;
	}

	.pn-play {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: minmax(0, 0.94fr) minmax(0, 1.24fr) minmax(0, 0.94fr);
		gap: 0.5rem;
		align-items: center;
		justify-items: center;
		width: 100%;
	}

	.pn-plate {
		position: relative;
		width: 100%;
		max-width: 10rem;
		min-height: 8.8rem;
		padding: 0.8rem 0.4rem 1.35rem;
		box-sizing: border-box;
		border-radius: 50%;
		border: 4px solid #d9c3a2;
		background: radial-gradient(circle at 50% 42%, #fffdf7 0 56%, #f1e2c8 60% 100%);
		box-shadow:
			inset 0 0.2rem 0.4rem rgba(255, 255, 255, 0.8),
			0 0.35rem 0.6rem rgba(90, 55, 20, 0.2);
		display: grid;
		place-items: center;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.pn-plate::before {
		content: '';
		position: absolute;
		inset: 12% -4% -8% 8%;
		z-index: -1;
		border-radius: 0.7rem;
		background-color: #f4a3a3;
		background-image:
			linear-gradient(90deg, rgba(255, 255, 255, 0.55) 50%, transparent 50%),
			linear-gradient(rgba(255, 255, 255, 0.55) 50%, transparent 50%);
		background-size: 0.7rem 0.7rem;
		border: 2px solid #e08a8a;
		transform: rotate(-4deg);
	}

	.pn-plate.right::before {
		inset: 12% 8% -8% -4%;
		transform: rotate(4deg);
	}

	.pn-plate.good {
		border-color: #6fbf73;
		box-shadow:
			0 0 0 3px rgba(111, 191, 115, 0.32),
			0 0 1.2rem rgba(111, 191, 115, 0.55);
	}

	.pn-plate-fruits {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.08rem;
		place-items: center;
		justify-content: center;
		width: 100%;
		max-width: 6.3rem;
		min-height: 2.1rem;
	}

	.pn-mini {
		display: grid;
		place-items: center;
		width: clamp(1.35rem, 4.6vw, 1.72rem);
		aspect-ratio: 1;
		animation: half-mini-pop 420ms cubic-bezier(0.3, 1.3, 0.5, 1) both;
	}

	.pn-mini :global(svg),
	.pn-platter-fruit :global(svg),
	.pn-fly :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.pn-plate-label {
		position: absolute;
		bottom: 0.2rem;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.05rem 0.45rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.9);
		border: 1px solid #e3cfae;
		font-size: 0.58rem;
		font-weight: 800;
		letter-spacing: 0.03em;
		text-transform: uppercase;
		color: #8a6a44;
		white-space: nowrap;
		pointer-events: none;
	}

	.pn-platter {
		position: relative;
		width: 100%;
		max-width: 15.5rem;
		min-height: 10.8rem;
		padding: 1rem 0.65rem 1.35rem;
		border-radius: 50% / 44%;
		border: 4px solid #b7854e;
		background: radial-gradient(ellipse at 50% 36%, #f8e2bd 0 54%, #e4bf8a 56% 100%);
		box-shadow:
			inset 0 0.35rem 0.6rem rgba(255, 255, 255, 0.4),
			0 0.55rem 0.85rem rgba(90, 55, 20, 0.28);
		color: var(--ink);
		font: inherit;
		cursor: pointer;
		display: grid;
		place-items: center;
		gap: 0.2rem;
		touch-action: manipulation;
		transition:
			transform 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			filter 160ms ease;
	}

	.pn-platter:active:not(:disabled) {
		transform: scale(0.975);
	}

	.pn-platter:disabled {
		cursor: default;
	}

	.pn-platter-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.12rem;
		width: 100%;
		max-width: 9rem;
		min-height: 2.1rem;
	}

	.pn-platter-fruit {
		display: grid;
		place-items: center;
		width: clamp(1.3rem, 4.4vw, 1.95rem);
		aspect-ratio: 1;
		animation: half-mini-pop 380ms cubic-bezier(0.3, 1.3, 0.5, 1) both;
	}

	.pn-platter-label {
		position: absolute;
		bottom: 0.28rem;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.05rem 0.5rem;
		border-radius: 999px;
		background: rgba(255, 249, 236, 0.85);
		font-size: 0.6rem;
		font-weight: 800;
		letter-spacing: 0.03em;
		text-transform: uppercase;
		color: #8a5a2a;
		white-space: nowrap;
		pointer-events: none;
	}

	.pn-fly {
		position: absolute;
		top: 44%;
		left: 50%;
		z-index: 7;
		width: 1.8rem;
		height: 1.8rem;
		margin: -0.9rem 0 0 -0.9rem;
		pointer-events: none;
	}

	.pn-fly.left {
		animation: half-flight-left 280ms ease-in both;
	}

	.pn-fly.right {
		animation: half-flight-right 280ms ease-in both;
	}

	@keyframes half-flight-left {
		from {
			opacity: 0.9;
			transform: translate(0, -0.6rem) scale(0.8) rotate(0deg);
		}
		to {
			opacity: 1;
			transform: translate(-7.2rem, 0.9rem) scale(1) rotate(-18deg);
		}
	}

	@keyframes half-flight-right {
		from {
			opacity: 0.9;
			transform: translate(0, -0.6rem) scale(0.8) rotate(0deg);
		}
		to {
			opacity: 1;
			transform: translate(7.2rem, 0.9rem) scale(1) rotate(18deg);
		}
	}

	@keyframes half-mini-pop {
		0% {
			opacity: 0;
			transform: scale(0.35);
		}
		70% {
			opacity: 1;
			transform: scale(1.1);
		}
		100% {
			opacity: 1;
			transform: scale(1);
		}
	}

	.pn-stage .half-burst .half-spark {
		top: 42%;
	}

	.pn-stage .half-tags {
		z-index: 6;
	}

	/* ── B — Halving board divider ────────────────────────────────────────── */
	.hb-stage {
		min-height: 26.5rem;
		padding: 0.75rem 0.7rem 0.7rem;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 0.5rem;
		background: linear-gradient(180deg, #fdf4e2 0%, #f7e8cd 100%);
	}

	.hb-wall {
		position: absolute;
		inset: 0 0 52% 0;
		background:
			repeating-linear-gradient(90deg, rgba(230, 207, 168, 0.28) 0 2px, transparent 2px 3.2rem),
			linear-gradient(180deg, #fff7e8 0%, #fbeed7 100%);
	}

	.hb-window {
		position: absolute;
		top: 0.85rem;
		left: 1.1rem;
		width: 8.2rem;
		height: 5.2rem;
		border-radius: 1rem;
		border: 5px solid #ffffff;
		background: #bfe6ff;
		box-shadow:
			0 0 0 2px #d8bd93,
			0 0.3rem 0.6rem rgba(90, 55, 20, 0.16);
		box-sizing: border-box;
		overflow: hidden;
		z-index: 1;
		pointer-events: none;
	}

	.hb-window-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #9bd6ff 0%, #e8f7ff 100%);
	}

	.hb-window-sun {
		position: absolute;
		top: 0.35rem;
		right: 0.6rem;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 38%, #fff3b0 0 30%, #ffd66e 55%, #f5a623 100%);
		box-shadow: 0 0 0.7rem rgba(255, 214, 110, 0.85);
	}

	.hb-cloud {
		position: absolute;
		width: 2.5rem;
		height: 0.82rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		animation: half-cloud-drift 8s ease-in-out infinite alternate;
	}

	.hb-cloud::before {
		content: '';
		position: absolute;
		left: 0.4rem;
		top: -0.32rem;
		width: 0.95rem;
		height: 0.95rem;
		border-radius: 50%;
		background: #ffffff;
	}

	.hb-cloud.c1 {
		left: 0.5rem;
		top: 2.7rem;
	}

	.hb-cloud.c2 {
		left: 3.5rem;
		top: 1.3rem;
		transform: scale(0.75);
		animation-delay: 1.4s;
	}

	.hb-window-bar {
		position: absolute;
		background: #ffffff;
		box-shadow: 0 0 0 1px #d8bd93;
	}

	.hb-window-bar.v {
		top: 0;
		bottom: 0;
		left: 50%;
		width: 0.3rem;
		transform: translateX(-50%);
	}

	.hb-window-bar.h {
		left: 0;
		right: 0;
		top: 50%;
		height: 0.3rem;
		transform: translateY(-50%);
	}

	.hb-tablecloth {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 58%;
		background-color: #fff7e6;
		background-image:
			linear-gradient(90deg, rgba(90, 169, 230, 0.16) 50%, transparent 50%),
			linear-gradient(rgba(90, 169, 230, 0.16) 50%, transparent 50%);
		background-size: 2.2rem 2.2rem;
		border-top: 3px solid #e3c99d;
		z-index: 1;
	}

	.hb-pots {
		position: absolute;
		top: 1.1rem;
		right: 1.1rem;
		width: 6.8rem;
		height: 5.2rem;
		z-index: 2;
		pointer-events: none;
	}

	.hb-pot {
		position: absolute;
		bottom: 0;
		display: block;
		width: 2.5rem;
		height: 2rem;
		background: linear-gradient(180deg, #e08a5c, #c2653c);
		clip-path: polygon(6% 0, 94% 0, 80% 100%, 20% 100%);
		box-shadow: inset 0 0.35rem 0 rgba(255, 255, 255, 0.28);
	}

	.hb-pot.p1 {
		left: 0.2rem;
	}

	.hb-pot.p2 {
		right: 0.3rem;
		width: 2.15rem;
		height: 1.75rem;
	}

	.hb-herb {
		position: absolute;
		display: block;
		width: 1.15rem;
		height: 1.7rem;
		border-radius: 50% 50% 45% 45%;
		background: linear-gradient(180deg, #8fce7c, #5da85f);
		transform-origin: 50% 100%;
	}

	.hb-herb.h1 {
		left: 0.2rem;
		bottom: 1.65rem;
		transform: rotate(-22deg);
	}

	.hb-herb.h2 {
		left: 0.8rem;
		bottom: 1.8rem;
		height: 2rem;
	}

	.hb-herb.h3 {
		right: 0.2rem;
		bottom: 1.65rem;
		transform: rotate(22deg);
	}

	.hb-pot-flower {
		position: absolute;
		right: 1.15rem;
		bottom: 0;
		width: 1.55rem;
		height: 1.45rem;
		border-radius: 0.35rem 0.35rem 0.6rem 0.6rem;
		background: linear-gradient(180deg, #f4a3a3, #dc7d7d);
		box-shadow: 0 -1.45rem 0 -0.54rem #6aa84f;
	}

	.hb-pot-flower::before {
		content: '';
		position: absolute;
		top: -2rem;
		left: 50%;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd66e 0 30%, #fff 32% 58%, #f4a3a3 60% 100%);
		transform: translateX(-50%);
	}

	.hb-board {
		position: relative;
		z-index: 4;
		width: 100%;
		max-width: 46rem;
		margin: 0 auto;
		padding: 0.55rem 1.8rem 0.35rem;
		box-sizing: border-box;
		border-radius: 1.25rem;
		border: 3px solid #9a6a3a;
		background: linear-gradient(180deg, #ecc58d 0%, #d9a66a 55%, #c99355 100%);
		box-shadow:
			inset 0 0.3rem 0 rgba(255, 255, 255, 0.32),
			0 0.55rem 0.85rem rgba(90, 55, 20, 0.28);
	}

	.hb-row {
		position: relative;
		display: flex;
		flex-wrap: nowrap;
		align-items: center;
		height: 3.55rem;
		cursor: pointer;
		touch-action: manipulation;
	}

	.hb-cell {
		position: relative;
		z-index: 1;
		flex: 1 1 0;
		min-width: 0;
		height: 100%;
		display: grid;
		place-items: center;
		pointer-events: none;
	}

	.hb-fruit {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		padding: 0.16rem;
		box-sizing: border-box;
	}

	.hb-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		max-width: 3.1rem;
		max-height: 3.1rem;
		pointer-events: none;
	}

	.hb-half {
		position: absolute;
		top: 0.1rem;
		bottom: 0.1rem;
		width: 50%;
		z-index: 0;
		border: 2px solid transparent;
		border-radius: 0.7rem;
		box-sizing: border-box;
		pointer-events: none;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.hb-half.left {
		left: 0;
	}

	.hb-half.right {
		right: 0;
	}

	.hb-half.good {
		border-color: #6fbf73;
		background: rgba(111, 191, 115, 0.2);
		box-shadow: 0 0 0.9rem rgba(111, 191, 115, 0.5);
	}

	.hb-divider {
		position: absolute;
		top: -0.35rem;
		z-index: 6;
		width: 2.9rem;
		height: 5rem;
		transform: translateX(-50%);
		cursor: grab;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
	}

	.hb-divider.locked {
		cursor: default;
	}

	.hb-wood {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
		height: 100%;
		border-radius: 0.95rem 0.95rem 1.15rem 1.15rem;
		border: 2.5px solid #9a6a3a;
		background: linear-gradient(180deg, #f2d29d 0%, #dba96b 62%, #c48f51 100%);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.42),
			0 0.35rem 0.55rem rgba(90, 55, 20, 0.3);
		box-sizing: border-box;
		pointer-events: none;
		transition:
			transform 140ms ease,
			box-shadow 140ms ease,
			border-color 140ms ease;
	}

	.hb-knob {
		position: absolute;
		top: 0.45rem;
		left: 50%;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff3cc 0 24%, #ffd66e 50%, #f5a623 100%);
		border: 2px solid #d98a1f;
		box-sizing: border-box;
		transform: translateX(-50%);
		box-shadow: 0 0.12rem 0.25rem rgba(90, 55, 20, 0.28);
	}

	.hb-wood-face {
		position: absolute;
		left: 0.38rem;
		right: 0.38rem;
		bottom: 0.55rem;
		height: 2.1rem;
		border-radius: 0.5rem 0.5rem 0.8rem 0.8rem;
		background:
			linear-gradient(90deg, transparent 46%, rgba(122, 82, 37, 0.25) 46% 54%, transparent 54%),
			linear-gradient(180deg, #f7e0b3, #e2bc86);
		border: 1.5px solid #b7854e;
		box-sizing: border-box;
	}

	.hb-divider.dragging .hb-wood {
		transform: translateY(-6px) scale(1.04);
		border-color: #f5a623;
		box-shadow:
			0 0.65rem 0.9rem rgba(90, 55, 20, 0.32),
			0 0 0 4px rgba(245, 166, 35, 0.48);
	}

	.hb-divider.wobble .hb-wood {
		border-color: #e4574f;
		box-shadow:
			0 0.35rem 0.55rem rgba(90, 55, 20, 0.3),
			0 0 0 4px rgba(228, 87, 79, 0.4);
		animation: half-divider-wobble 440ms ease;
	}

	@keyframes half-divider-wobble {
		0%,
		100% {
			transform: rotate(0deg);
		}
		20% {
			transform: rotate(-7deg);
		}
		40% {
			transform: rotate(6deg);
		}
		60% {
			transform: rotate(-4deg);
		}
		80% {
			transform: rotate(3deg);
		}
	}

	.hb-ticks {
		position: relative;
		height: 0.62rem;
		margin-top: 0.1rem;
		pointer-events: none;
	}

	.hb-tick {
		position: absolute;
		top: 0.08rem;
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: #f5a623;
		border: 1px solid #d98a1f;
		box-sizing: border-box;
		transform: translateX(-50%);
		opacity: 0.86;
	}

	.hb-brackets {
		position: relative;
		height: 0.72rem;
		margin-top: 0.05rem;
		opacity: 0;
		transition: opacity 160ms ease;
		pointer-events: none;
	}

	.hb-brackets.show {
		opacity: 1;
	}

	.hb-bracket {
		position: absolute;
		top: 0;
		width: 50%;
		height: 0.62rem;
		border-bottom: 4px solid #f5a623;
		box-sizing: border-box;
	}

	.hb-bracket.left {
		left: 0;
		border-left: 4px solid #f5a623;
		border-bottom-left-radius: 0.7rem;
	}

	.hb-bracket.right {
		right: 0;
		border-right: 4px solid #f5a623;
		border-bottom-right-radius: 0.7rem;
	}

	.hb-stage .half-tags {
		margin-top: 0.15rem;
	}

	.hb-stage .half-burst .half-spark {
		top: 40%;
	}

	/* ── C — Bunny's number house ─────────────────────────────────────────── */
	.bh-stage {
		min-height: 27.5rem;
		padding: 0.75rem 0.7rem 0.7rem;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 0.55rem;
		background: linear-gradient(180deg, #c6e8ff 0%, #eaf7ff 100%);
	}

	.bh-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #b3e0ff 0%, #e7f6ff 52%, #d8efb7 52%, #b6df90 100%);
	}

	.bh-sun {
		position: absolute;
		top: 0.85rem;
		right: 1.2rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 38%, #fff3b0 0 30%, #ffd66e 55%, #f5a623 100%);
		box-shadow: 0 0 1.3rem rgba(255, 214, 110, 0.85);
		z-index: 1;
	}

	.bh-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.4rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow: 0 0.15rem 0.35rem rgba(120, 170, 200, 0.2);
		animation: half-cloud-drift 10s ease-in-out infinite alternate;
		z-index: 1;
	}

	.bh-cloud::before,
	.bh-cloud::after {
		content: '';
		position: absolute;
		background: #ffffff;
		border-radius: 50%;
	}

	.bh-cloud::before {
		left: 0.6rem;
		top: -0.55rem;
		width: 1.6rem;
		height: 1.6rem;
	}

	.bh-cloud::after {
		right: 0.65rem;
		top: -0.38rem;
		width: 1.2rem;
		height: 1.2rem;
	}

	.bh-cloud.c1 {
		left: 8%;
		top: 1.2rem;
	}

	.bh-cloud.c2 {
		right: 25%;
		top: 2.4rem;
		transform: scale(0.8);
		animation-delay: 1.8s;
	}

	.bh-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 1;
	}

	.bh-hill.back {
		left: -10%;
		right: 40%;
		bottom: 42%;
		height: 4.8rem;
		background: #a6d583;
	}

	.bh-hill.front {
		right: -12%;
		left: 48%;
		bottom: 40%;
		height: 4rem;
		background: #90c96c;
	}

	.bh-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 46%;
		background: linear-gradient(180deg, #b9e18f 0%, #93cb6d 100%);
		z-index: 1;
	}

	.bh-rug {
		position: absolute;
		left: 8%;
		right: 8%;
		bottom: 4.4rem;
		height: 8.5rem;
		border-radius: 50%;
		background: radial-gradient(
			ellipse,
			#ffe6c2 0 42%,
			#f7c58c 44% 62%,
			#f4a3a3 64% 82%,
			#e28383 84% 100%
		);
		opacity: 0.9;
		z-index: 2;
		pointer-events: none;
	}

	.bh-flowers {
		position: absolute;
		inset: 0;
		z-index: 2;
		pointer-events: none;
	}

	.bh-flower {
		position: absolute;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd66e 0 32%, #fff 34% 60%, #f4a3a3 62% 100%);
		box-shadow: 0 0 0 0.16rem rgba(255, 255, 255, 0.35);
	}

	.bh-flower.f1 {
		left: 6%;
		bottom: 2.4rem;
	}

	.bh-flower.f2 {
		left: 16%;
		bottom: 1.3rem;
	}

	.bh-flower.f3 {
		right: 7%;
		bottom: 2.6rem;
	}

	.bh-flower.f4 {
		right: 19%;
		bottom: 1.2rem;
	}

	.bh-play {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		width: 100%;
		margin-top: auto;
	}

	.bh-house {
		position: relative;
		flex: none;
		width: clamp(14.6rem, 72%, 20rem);
	}

	.bh-roof {
		height: 7rem;
		margin-bottom: -0.35rem;
		background:
			linear-gradient(180deg, rgba(255, 255, 255, 0.16) 0 20%, transparent 20%),
			linear-gradient(180deg, #cf6a58 0%, #ad4d42 100%);
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		filter: drop-shadow(0 0.25rem 0.25rem rgba(90, 45, 30, 0.2));
	}

	.bh-plaque {
		position: absolute;
		top: 1.55rem;
		left: 50%;
		z-index: 3;
		width: 7.3rem;
		height: 7.3rem;
		border-radius: 50%;
		border: 3px solid #d98a1f;
		background: radial-gradient(circle at 38% 30%, #fff6d6 0 28%, #ffd66e 58%, #f5a623 100%);
		box-shadow:
			inset 0 0.22rem 0.4rem rgba(255, 255, 255, 0.62),
			0 0.35rem 0.7rem rgba(90, 55, 20, 0.3);
		display: grid;
		place-items: center;
		box-sizing: border-box;
		transform: translateX(-50%);
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.bh-plaque.good {
		border-color: #6fbf73;
		box-shadow:
			0 0 0 4px rgba(111, 191, 115, 0.34),
			0 0 1.3rem rgba(111, 191, 115, 0.64);
	}

	.bh-roof-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.05rem;
		width: 5.5rem;
		max-height: 5.5rem;
	}

	.bh-roof-fruit {
		display: grid;
		place-items: center;
		width: clamp(1.06rem, 4.3vw, 1.28rem);
		height: clamp(1.06rem, 4.3vw, 1.28rem);
	}

	.bh-roof-fruit :global(svg),
	.bh-win-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.bh-front {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: minmax(0, 1fr) 3.4rem minmax(0, 1fr);
		align-items: center;
		gap: 0.42rem;
		padding: 2.25rem 0.75rem 0.8rem;
		border-radius: 0 0 1rem 1rem;
		border: 3px solid #b7854e;
		border-top: none;
		background:
			repeating-linear-gradient(0deg, rgba(154, 106, 58, 0.16) 0 2px, transparent 2px 1.4rem),
			linear-gradient(180deg, #f3d8ad 0%, #e5bf8a 100%);
		box-shadow: 0 0.45rem 0.8rem rgba(90, 55, 20, 0.24);
		box-sizing: border-box;
	}

	.bh-window {
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.06rem;
		min-height: 5rem;
		padding: 0.3rem 0.22rem;
		box-sizing: border-box;
		border: 3px dashed #b7854e;
		border-radius: 0.8rem;
		background: rgba(207, 235, 255, 0.78);
		box-shadow: inset 0 0.15rem 0.35rem rgba(70, 100, 130, 0.16);
		transition:
			border-color 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.bh-window.good {
		border-style: solid;
		border-color: #6fbf73;
		background: #eef9ea;
		box-shadow:
			0 0 0 3px rgba(111, 191, 115, 0.3),
			inset 0 0.15rem 0.35rem rgba(70, 100, 130, 0.1);
	}

	.bh-window-empty {
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 50%;
		border: 2px dashed #b9a68a;
		opacity: 0.65;
	}

	.bh-win-fruit {
		display: grid;
		place-items: center;
		width: clamp(1.22rem, 4.9vw, 1.58rem);
		height: clamp(1.22rem, 4.9vw, 1.58rem);
		animation: half-fruit-pop 420ms cubic-bezier(0.3, 1.35, 0.5, 1) both;
	}

	@keyframes half-fruit-pop {
		0% {
			opacity: 0;
			transform: scale(0.25) translateY(0.3rem);
		}
		70% {
			opacity: 1;
			transform: scale(1.12) translateY(0);
		}
		100% {
			opacity: 1;
			transform: scale(1) translateY(0);
		}
	}

	.bh-slot {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.4rem;
		height: 4.15rem;
		border-radius: 0.8rem;
		border: 3px dashed #a67c52;
		background: #d9b382;
		box-shadow: inset 0 0.2rem 0.4rem rgba(90, 55, 20, 0.26);
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.bh-slot.hot {
		border-color: #f5a623;
		background: #fff2cf;
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.34),
			inset 0 0.2rem 0.4rem rgba(90, 55, 20, 0.12);
	}

	.bh-slot.good {
		border-style: solid;
		border-color: #6fbf73;
		background: #eef9ea;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.3);
	}

	.bh-slot-dash {
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 0.35rem;
		border: 2px dashed #a67c52;
		opacity: 0.7;
	}

	.bh-placed {
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.9rem;
		border-radius: 0.6rem;
		border: 2px solid #6fbf73;
		background: #fffdf7;
		color: #2d6b32;
		font-size: 1.6rem;
		font-weight: 800;
		line-height: 1;
		animation: half-good-hop 520ms ease;
	}

	.bh-bunny {
		position: relative;
		flex: none;
		width: clamp(3.7rem, 11vw, 5rem);
		height: clamp(3.7rem, 11vw, 5rem);
		margin-left: -0.55rem;
		margin-bottom: 0.3rem;
		z-index: 5;
		transform-origin: 50% 92%;
	}

	.bh-bunny-glow {
		position: absolute;
		inset: 2%;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 214, 110, 0.8) 0%, rgba(255, 214, 110, 0) 70%);
		opacity: 0;
		transition:
			opacity 220ms ease,
			transform 220ms ease;
		z-index: -1;
	}

	.bh-bunny-face {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bh-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		filter: drop-shadow(0 0.26rem 0.32rem rgba(70, 60, 20, 0.28));
	}

	.bh-bunny.hop {
		animation: half-bunny-hop 620ms cubic-bezier(0.3, 1.25, 0.45, 1);
	}

	.bh-bunny.hop .bh-bunny-glow {
		opacity: 1;
		transform: scale(1.16);
	}

	.bh-bunny.oops {
		animation: half-bunny-oops 480ms ease;
	}

	@keyframes half-bunny-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		36% {
			transform: translateY(-1.15rem) scale(1.06);
		}
		66% {
			transform: translateY(0.1rem) scale(0.97);
		}
		100% {
			transform: translateY(0) scale(1);
		}
	}

	@keyframes half-bunny-oops {
		0%,
		100% {
			transform: rotate(0deg) translateY(0);
		}
		25% {
			transform: rotate(-7deg) translateY(0.12rem);
		}
		55% {
			transform: rotate(6deg) translateY(0.12rem);
		}
		80% {
			transform: rotate(-3deg) translateY(0.06rem);
		}
	}

	.bh-tiles {
		position: relative;
		z-index: 6;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.38rem;
		width: 100%;
		max-width: 25rem;
		margin: 0 auto;
		padding: 0.42rem 0.5rem;
		box-sizing: border-box;
		border-radius: 1rem;
		background: rgba(255, 249, 236, 0.92);
		border: 2px solid #d9b98b;
		box-shadow: 0 0.25rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.bh-tile {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.1rem;
		height: 3.45rem;
		min-width: 44px;
		min-height: 44px;
		padding: 0;
		border-radius: 0.75rem;
		border: 2.5px solid #b7854e;
		background: linear-gradient(180deg, #f7dfb8, #e2bc86);
		color: #5b3a1e;
		font: inherit;
		font-size: 1.55rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		touch-action: none;
		transition:
			transform 140ms ease,
			border-color 160ms ease,
			background 160ms ease,
			opacity 160ms ease,
			box-shadow 160ms ease;
	}

	.bh-tile:disabled {
		cursor: default;
	}

	.bh-tile.dim {
		opacity: 0.35;
	}

	.bh-tile.good {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.3);
		animation: half-good-hop 520ms ease;
	}

	.bh-tile.wrong {
		border-color: #e4574f;
		background: #fff0ee;
		color: #b93a34;
		animation: half-shake 420ms ease;
	}

	.bh-tile-notch {
		position: absolute;
		top: 0.3rem;
		left: 50%;
		width: 0;
		height: 0;
		border-left: 0.3rem solid transparent;
		border-right: 0.3rem solid transparent;
		border-bottom: 0.34rem solid #b7854e;
		transform: translateX(-50%);
		opacity: 0.85;
	}

	.bh-tile.good .bh-tile-notch {
		border-bottom-color: #6fbf73;
	}

	.bh-tile.wrong .bh-tile-notch {
		border-bottom-color: #e4574f;
	}

	.bh-tile-num {
		margin-top: 0.25rem;
	}

	.bh-ghost {
		position: fixed;
		z-index: 80;
		display: grid;
		place-items: center;
		width: 3.1rem;
		height: 3.45rem;
		border-radius: 0.75rem;
		border: 2.5px solid #b7854e;
		background: linear-gradient(180deg, #f7dfb8, #e2bc86);
		color: #5b3a1e;
		box-shadow: 0 0.7rem 1.2rem rgba(90, 55, 20, 0.35);
		pointer-events: none;
		transform: translate(-50%, -50%) rotate(-6deg);
		font-size: 1.55rem;
		font-weight: 800;
		line-height: 1;
		box-sizing: border-box;
	}

	.bh-ghost-num {
		margin-top: 0.25rem;
	}

	.bh-stage .half-burst .half-spark {
		top: 40%;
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

		.half-helper {
			font-size: 0.8rem;
			padding: 0.3rem 0.65rem;
		}

		.feedback {
			font-size: 1.2rem;
		}

		.half-pip {
			width: 0.95rem;
			height: 0.95rem;
		}

		.half-tag {
			min-width: 2.85rem;
			min-height: 2.85rem;
			font-size: 1.5rem;
			padding: 0.2rem 0.5rem;
		}

		.half-tags {
			gap: 0.4rem;
			padding: 0.35rem 0.5rem;
		}

		/* A mobile */
		.pn-stage {
			min-height: 25.5rem;
			padding: 0.55rem 0.45rem 0.55rem;
			gap: 0.45rem;
		}

		.pn-play {
			grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.2fr) minmax(0, 0.92fr);
			gap: 0.3rem;
		}

		.pn-plate {
			min-height: 7.6rem;
			padding: 0.55rem 0.2rem 1.2rem;
			border-width: 3px;
		}

		.pn-plate::before {
			inset: 12% -2% -6% 4%;
		}

		.pn-plate.right::before {
			inset: 12% 4% -6% -2%;
		}

		.pn-plate-fruits {
			max-width: 4.5rem;
			gap: 0.04rem;
		}

		.pn-mini {
			width: clamp(1.2rem, 6.4vw, 1.55rem);
		}

		.pn-plate-label {
			font-size: 0.5rem;
			padding: 0.03rem 0.32rem;
			bottom: 0.15rem;
		}

		.pn-platter {
			min-height: 8.9rem;
			padding: 0.65rem 0.3rem 1.2rem;
			border-width: 3px;
		}

		.pn-platter-fruits {
			max-width: 5.9rem;
			gap: 0.06rem;
		}

		.pn-platter-fruit {
			width: clamp(1.12rem, 6vw, 1.4rem);
		}

		.pn-platter-label {
			font-size: 0.5rem;
			padding: 0.03rem 0.34rem;
			bottom: 0.15rem;
		}

		.pn-blanket {
			bottom: 3.2rem;
			height: 11rem;
		}

		.pn-hamper {
			left: 1.2rem;
			bottom: 15.2rem;
			transform: scale(0.72);
			transform-origin: 50% 100%;
		}

		.pn-flowers {
			display: none;
		}

		.pn-fly {
			width: 1.35rem;
			height: 1.35rem;
			margin: -0.68rem 0 0 -0.68rem;
		}

		@keyframes half-flight-left {
			from {
				opacity: 0.9;
				transform: translate(0, -0.5rem) scale(0.8) rotate(0deg);
			}
			to {
				opacity: 1;
				transform: translate(-5.4rem, 0.75rem) scale(1) rotate(-18deg);
			}
		}

		@keyframes half-flight-right {
			from {
				opacity: 0.9;
				transform: translate(0, -0.5rem) scale(0.8) rotate(0deg);
			}
			to {
				opacity: 1;
				transform: translate(5.4rem, 0.75rem) scale(1) rotate(18deg);
			}
		}

		.pn-sun {
			width: 2.4rem;
			height: 2.4rem;
			right: 0.85rem;
			top: 0.7rem;
		}

		.pn-note {
			top: 0.45rem;
			font-size: 0.66rem;
		}

		.pn-cloud.c1 {
			left: 4%;
			top: 1rem;
			transform: scale(0.8);
		}

		.pn-cloud.c2 {
			right: 22%;
			top: 2.1rem;
			transform: scale(0.62);
		}

		/* B mobile */
		.hb-stage {
			min-height: 24rem;
			padding: 0.5rem 0.4rem 0.55rem;
			gap: 0.4rem;
		}

		.hb-window {
			top: 0.6rem;
			left: 0.65rem;
			width: 5.9rem;
			height: 3.8rem;
			border-width: 4px;
		}

		.hb-pots {
			top: 0.7rem;
			right: 0.55rem;
			transform: scale(0.8);
			transform-origin: 100% 0;
		}

		.hb-board {
			padding: 0.4rem 1.2rem 0.25rem;
			border-width: 2.5px;
			border-radius: 1rem;
		}

		.hb-row {
			height: 2.35rem;
		}

		.hb-fruit {
			padding: 0.08rem;
		}

		.hb-divider {
			top: -0.2rem;
			width: 2.75rem;
			height: 4.15rem;
		}

		.hb-wood {
			border-width: 2px;
		}

		.hb-knob {
			top: 0.35rem;
			width: 1.05rem;
			height: 1.05rem;
		}

		.hb-wood-face {
			left: 0.3rem;
			right: 0.3rem;
			bottom: 0.4rem;
			height: 1.65rem;
		}

		.hb-ticks {
			height: 0.5rem;
		}

		.hb-tick {
			width: 0.34rem;
			height: 0.34rem;
		}

		.hb-brackets {
			height: 0.62rem;
		}

		/* C mobile */
		.bh-stage {
			min-height: 25.5rem;
			padding: 0.5rem 0.4rem 0.55rem;
			gap: 0.42rem;
		}

		.bh-sun {
			width: 2.3rem;
			height: 2.3rem;
			right: 0.8rem;
			top: 0.65rem;
		}

		.bh-cloud.c1 {
			left: 4%;
			top: 1rem;
			transform: scale(0.78);
		}

		.bh-cloud.c2 {
			right: 21%;
			top: 2rem;
			transform: scale(0.58);
		}

		.bh-house {
			width: min(15.2rem, 76%);
		}

		.bh-roof {
			height: 6rem;
		}

		.bh-plaque {
			top: 1.2rem;
			width: 6.5rem;
			height: 6.5rem;
		}

		.bh-roof-fruits {
			width: 4.9rem;
			max-height: 4.9rem;
			gap: 0.03rem;
		}

		.bh-roof-fruit {
			width: 1.1rem;
			height: 1.1rem;
		}

		.bh-front {
			grid-template-columns: minmax(0, 1fr) 2.95rem minmax(0, 1fr);
			gap: 0.3rem;
			padding: 1.75rem 0.45rem 0.6rem;
			border-width: 2.5px;
			border-radius: 0 0 0.85rem 0.85rem;
		}

		.bh-window {
			min-height: 4.35rem;
			padding: 0.22rem 0.12rem;
			border-width: 2.5px;
			border-radius: 0.65rem;
		}

		.bh-win-fruit {
			width: clamp(1.05rem, 5.1vw, 1.3rem);
			height: clamp(1.05rem, 5.1vw, 1.3rem);
		}

		.bh-slot {
			width: 2.95rem;
			height: 3.65rem;
			border-width: 2.5px;
		}

		.bh-placed {
			width: 2.1rem;
			height: 2.45rem;
			font-size: 1.35rem;
		}

		.bh-bunny {
			width: 3.3rem;
			height: 3.3rem;
			margin-left: -0.4rem;
			margin-bottom: 0.2rem;
		}

		.bh-rug {
			bottom: 3.8rem;
			height: 7rem;
		}

		.bh-flowers {
			display: none;
		}

		.bh-tiles {
			gap: 0.22rem;
			padding: 0.32rem 0.28rem;
			max-width: 21.5rem;
		}

		.bh-tile {
			width: 2.86rem;
			height: 3.1rem;
			font-size: 1.4rem;
		}

		.bh-tile-notch {
			top: 0.22rem;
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
		.half-helper {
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
		.proto-switcher :where(*),
		.bh-ghost {
			animation: none !important;
			transition: none !important;
		}

		.half-burst,
		.pn-burst,
		.hb-burst,
		.bh-burst,
		.half-spark,
		.pn-spark,
		.hb-spark,
		.bh-spark {
			display: none !important;
		}

		.bh-ghost {
			transform: translate(-50%, -50%) !important;
		}

		.hb-wood {
			transform: none !important;
		}

		.proto-tab:hover,
		.proto-switcher-arrow:hover {
			transform: none !important;
		}

		.hb-divider.dragging .hb-wood,
		.hb-divider.wobble .hb-wood {
			transform: none !important;
		}
	}
</style>
