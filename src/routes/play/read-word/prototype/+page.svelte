<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Read the word redesign, round 2 (iterations).
	 * Three interaction + sticker/UI iterations of the round-1 pick "A Storybook nook",
	 * over the same four demo boards, using the existing shared art (FruitArt fruit.*
	 * stickers, ShapeArt red shapes and BunnyFace feelings + bunny buddy):
	 *   A Sunny morning storybook (sm-) — sunlit reading nook with window, pulsing sun + rays,
	 *     drifting clouds, bookshelf, plant, braided honey rug and soft sunbeam; the bunny reading
	 *     buddy wears a little bow. Open book on a wooden stand: left page word with a bobbing
	 *     star pointer, right page dashed honey frame with a ? hint. Tap a picture card; right pops
	 *     the art into the page frame with a green ring + ✓, the word and underline glow green,
	 *     6 sparks fly, the bunny hops, green helper; wrong wobbles coral with a bunny oops.
	 *   B Moonlit bedtime storybook (mb-) — deep indigo-violet bedtime nook with a night window
	 *     of 12 twinkling stars and a glowing crescent moon, lantern on a side table casting honey
	 *     glow, dark bookshelf, hanging star mobile, soft rug; bunny in a nightcap and blanket.
	 *     Lantern-lit storybook: left page word glows honey-cream, right page golden dashed frame,
	 *     picture cards in a crescent with warm glow. Right pops the art into the frame with a
	 *     glowing gold-green ring + little stars, the lantern brightens/flickers, 6 sparks, hop.
	 *   C Bunny's library card-alley (lc-) — wood-panelled library nook with tall bookshelf of
	 *     spines, rolling ladder, green banker's lamp on a side table, armchair, stack of books,
	 *     potted plant, patterned rug and a bunny librarian with round glasses. Library book open
	 *     on a wooden lectern; picture cards scattered on the rug. Drag the matching card into the
	 *     right-page frame (fixed rotated card ghost, dimmed source, honey-hot frame on hover,
	 *     calm drop-away 8 px cancels with no penalty, release over the frame or tap the card
	 *     answers, ~140 ms busy guard) — or just tap it. Right snaps the art into the frame green,
	 *     word glows, 6 sparks, bunny hops; wrong wobbles coral and the card returns to the rug.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ColorId, ShapeId } from '#lib/color-shapes.js';
	import type { FruitId } from '#lib/count-fruit.js';
	import type { EmotionId } from '#lib/feelings.js';
	import { WORDS, type WordLocale } from '#lib/letters.js';
	import type { ReadKind } from '#lib/read-word.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		PROTOTYPE_ITERATIONS,
		TOTAL_DEMO_BOARDS,
		equationFor,
		fruitArtKey,
		isIterationKey,
		iterationConfig,
		type PrototypeIteration,
		type PrototypeIterationKey
	} from '#lib/read-word-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import ShapeArt from '#lib/components/ShapeArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const DRAG_THRESHOLD = 8;
	const DRAG_GUARD_MS = 140;
	const ITERATION_ORDER: PrototypeIterationKey[] = ['A', 'B', 'C'];
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const BOOKS = [
		{ h: '3.3rem', c: '#e4574f', t: '-2deg' },
		{ h: '2.7rem', c: '#5aa9e6', t: '1deg' },
		{ h: '3.6rem', c: '#f5a623', t: '-1deg' },
		{ h: '2.9rem', c: '#6aa84f', t: '2deg' },
		{ h: '3.4rem', c: '#9b7ed9', t: '-2deg' },
		{ h: '2.6rem', c: '#f4a3a3', t: '1deg' },
		{ h: '3.1rem', c: '#3f8f8a', t: '-1deg' },
		{ h: '2.8rem', c: '#ef8c3b', t: '2deg' }
	];
	const MOON_BOOKS = [
		{ h: '3.2rem', c: '#6b58b8', t: '-2deg' },
		{ h: '2.6rem', c: '#3f6f9e', t: '1deg' },
		{ h: '3.5rem', c: '#8a5a9f', t: '-1deg' },
		{ h: '2.8rem', c: '#3f8a82', t: '2deg' },
		{ h: '3.3rem', c: '#b06a4a', t: '-2deg' },
		{ h: '2.5rem', c: '#5a4a9e', t: '1deg' },
		{ h: '3.1rem', c: '#3d7f95', t: '-1deg' },
		{ h: '2.7rem', c: '#8f6aa8', t: '2deg' }
	];
	const SPINES = [
		{ h: '1.95rem', c: '#8a3b34' },
		{ h: '2.2rem', c: '#c98a3a' },
		{ h: '1.75rem', c: '#3f7f8a' },
		{ h: '2.05rem', c: '#5d8a4a' },
		{ h: '2.3rem', c: '#7a5aa0' },
		{ h: '1.85rem', c: '#b95a4a' },
		{ h: '2.1rem', c: '#d4a24a' },
		{ h: '1.8rem', c: '#4a6f9a' },
		{ h: '2.25rem', c: '#9a4a5a' },
		{ h: '1.9rem', c: '#5f8f5a' },
		{ h: '2.15rem', c: '#c47a3a' },
		{ h: '1.7rem', c: '#6a5a9e' },
		{ h: '2.05rem', c: '#3f7f7a' },
		{ h: '2.3rem', c: '#a84f3f' },
		{ h: '1.85rem', c: '#d4a24a' },
		{ h: '2.2rem', c: '#7a4a8a' },
		{ h: '1.75rem', c: '#4f8a6a' },
		{ h: '2.1rem', c: '#b9624a' }
	];
	const SHELF_ROWS = [SPINES.slice(0, 6), SPINES.slice(6, 12), SPINES.slice(12, 18)];
	const NIGHT_STARS = [
		{ l: 7, t: 15, s: 6, d: 0 },
		{ l: 19, t: 38, s: 4, d: 400 },
		{ l: 32, t: 11, s: 7, d: 800 },
		{ l: 45, t: 31, s: 4, d: 1200 },
		{ l: 57, t: 13, s: 5, d: 200 },
		{ l: 72, t: 40, s: 4, d: 1000 },
		{ l: 86, t: 14, s: 6, d: 600 },
		{ l: 11, t: 68, s: 4, d: 1400 },
		{ l: 29, t: 58, s: 5, d: 300 },
		{ l: 50, t: 74, s: 4, d: 900 },
		{ l: 66, t: 62, s: 5, d: 500 },
		{ l: 90, t: 72, s: 4, d: 1100 }
	];

	const range = (n: number) => Array.from({ length: n }, (_, i) => i);

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(isIterationKey(variant) ? variant : 'A');
	const active = $derived(iterationConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/read-word', { locale }));

	function titleWord(text: string): string {
		return text ? text.charAt(0).toLocaleUpperCase(locale) + text.slice(1) : text;
	}

	function words(key: string): string {
		return (m as unknown as Record<string, () => string>)[key]?.() ?? '';
	}

	/** Same localization as the real page: fruit from WORDS, shape/feeling from messages. */
	function wordFor(kind: ReadKind, key: string): string {
		if (kind === 'fruit') return WORDS[locale as WordLocale][key as FruitId] ?? key;
		if (kind === 'shape') return titleWord(words(`shape_${key}`));
		return titleWord(words(`emotion_${key}`));
	}

	// ── Shared round state (all three storybook iterations share the four demo boards) ──
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrong = $state<string | null>(null);
	let right = $state<string | null>(null);
	let misses = $state(0);
	/** All iterations: picture popped/snapped into the right-page frame. */
	let placed = $state(false);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const targetWord = $derived(wordFor(current.kind, current.answer));
	const optionWord = (option: string) => wordFor(current.kind, option);

	const boardSummary = DEMO_BOARDS.map(
		(b) =>
			`Board ${b.id} Level ${b.level} · ${b.kind}${b.level === 10 ? ' (tight)' : ''} · answer ${b.answer} → options ${b.options.join(', ')}`
	).join('; ');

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
		option: string;
		x: number;
		y: number;
		hot: boolean;
	}
	let drag = $state<DragState | null>(null);
	let pendingDrag: { pointerId: number; option: string; startX: number; startY: number } | null =
		null;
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
		placed = false;
	}

	function attempt(option: string): void {
		if (!alive || done || feedback !== null) return;
		if (option === current.answer) {
			wrong = null;
			right = option;
			feedback = 'correct';
			placed = true;
			timers.later(ADVANCE_MS, () => {
				pips = pips.map((filled, index) => (index === board ? true : filled));
				feedback = null;
				right = null;
				wrong = null;
				placed = false;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
				} else {
					board += 1;
				}
			});
		} else {
			right = null;
			wrong = option;
			feedback = 'wrong';
			placed = false;
			misses += 1;
			timers.later(WRONG_MS, () => {
				feedback = null;
				wrong = null;
			});
		}
	}

	function overFrame(x: number, y: number): boolean {
		if (typeof document === 'undefined') return false;
		const el = document.elementFromPoint(x, y);
		return !!el?.closest('.lc-frame');
	}

	function onCardPointerDown(event: PointerEvent, option: string): void {
		if (iteration !== 'C' || done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (pendingDrag || drag) return;
		pendingDrag = {
			pointerId: event.pointerId,
			option,
			startX: event.clientX,
			startY: event.clientY
		};
	}

	function onWindowPointerMove(event: PointerEvent): void {
		if (iteration !== 'C' || done || feedback !== null) {
			if (drag) cancelDrag();
			return;
		}
		if (pendingDrag && !drag) {
			if (event.pointerId !== pendingDrag.pointerId) return;
			const dx = event.clientX - pendingDrag.startX;
			const dy = event.clientY - pendingDrag.startY;
			if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
			drag = {
				option: pendingDrag.option,
				x: event.clientX,
				y: event.clientY,
				hot: overFrame(event.clientX, event.clientY)
			};
			return;
		}
		if (!drag) return;
		if (pendingDrag && event.pointerId !== pendingDrag.pointerId) return;
		drag = {
			option: drag.option,
			x: event.clientX,
			y: event.clientY,
			hot: overFrame(event.clientX, event.clientY)
		};
	}

	function onWindowPointerUp(event: PointerEvent): void {
		if (iteration !== 'C') {
			cancelDrag();
			return;
		}
		if (pendingDrag && !drag) {
			if (event.pointerId === pendingDrag.pointerId) pendingDrag = null;
			return;
		}
		if (!drag) return;
		if (pendingDrag && event.pointerId !== pendingDrag.pointerId) return;
		const option = drag.option;
		const hot = overFrame(event.clientX, event.clientY);
		cancelDrag();
		dragJustEnded = true;
		timers.later(DRAG_GUARD_MS, () => {
			dragJustEnded = false;
		});
		if (done || feedback !== null) return;
		if (hot) attempt(option);
	}

	function onWindowPointerCancel(): void {
		cancelDrag();
	}

	function onCardClick(option: string): void {
		if (iteration !== 'C' || dragJustEnded) return;
		attempt(option);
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
		if (correct) {
			if (iteration === 'A') return 'Yes! The picture popped into the sunny storybook frame.';
			if (iteration === 'B') return 'Yes! The bedtime picture is glowing in the frame.';
			return 'Yes! The picture card found its place in the library book.';
		}
		if (wrongActive) {
			if (iteration === 'A')
				return 'Look at the word on the sunlit page and try another picture card.';
			if (iteration === 'B')
				return 'Look at the word by lantern light and try another bedtime picture.';
			return 'That card does not match the library word. Try another picture card.';
		}
		if (iteration === 'A')
			return 'Read the word on the sunlit page, then tap the picture card that matches it.';
		if (iteration === 'B')
			return 'Read the bedtime word, then tap the picture card that belongs in the glowing frame.';
		return 'Read the word in the library book, then drag the matching picture card into the frame — or just tap it.';
	});

	const statePanel = $derived.by(() => {
		const pickedRight = right !== null ? wordFor(current.kind, right) : null;
		const pickedWrong = wrong !== null ? wordFor(current.kind, wrong) : null;
		return {
			board: `${done ? TOTAL_DEMO_BOARDS : board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done ? '—' : equationFor(targetWord),
			progressLabel: 'Read',
			progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
			choice:
				pickedRight !== null
					? `Picked ${pickedRight} ✓`
					: pickedWrong !== null
						? `Picked ${pickedWrong} · not right`
						: '—',
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

{#snippet picture(kind: ReadKind, option: string, i: number, happy: boolean)}
	{#if kind === 'fruit'}
		<FruitArt fruit={option as FruitId} {happy} {i} />
	{:else if kind === 'shape'}
		<ShapeArt shape={option as ShapeId} color={'red' as ColorId} {happy} {i} />
	{:else}
		<BunnyFace emotion={option as EmotionId} {i} />
	{/if}
{/snippet}

{#snippet sparks(extra: string, left: number, top: number)}
	<span class="rw-burst {extra}" aria-hidden="true" style={`left:${left}%; top:${top}%;`}>
		{#each SPARKS as spark, index (index)}
			<i
				class="rw-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeIteration)}
	<div class="proto-done rw-done" data-iter={cfg.key}>
		<Confetti />
		<div class="rw-win-art" aria-hidden="true">
			<span class="rw-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="rw-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="rw-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Read the word redesign round 2 (storybook iterations)</title>
</svelte:head>

<div class="proto-shell">
	<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Read the word — storybook iterations</h1>
		<p>
			Learning goal: <code>read_desc</code> <strong>{m.read_desc()}</strong> Existing game: kind
			<code>choice</code>
			with picture choices, prompt <code>read_name</code>
			(<strong class="proto-prompt" data-prompt="name">“{m.read_name()}”</strong>), tap line
			<code>read_tap</code> (<strong data-prompt="tap">“{m.read_tap()}”</strong>) and hint
			<code>read_hint</code> (<strong class="proto-hint" data-prompt="hint">
				“{m.read_hint()}”
			</strong>). Four demo boards mirror the level ladder (levels 1, 4, 7, 10) and every level's
			allowed kinds, pools and option counts: {boardSummary} — Board 4 is tight, so its close partner
			apple must sit beside pear. In every iteration the big target word is localized exactly like the
			real page: fruit from
			<code>WORDS[locale]</code> (apple → {wordFor('fruit', 'apple')}), shape and feeling from the
			shared capitalized <code>shape_*</code> / <code>emotion_*</code> messages (star →
			{wordFor('shape', 'star')}, happy → {wordFor('feeling', 'happy')}). Round 1 picked
			<strong>A Storybook nook</strong>, so round 2 iterates three interaction + sticker/UI takes on
			that mechanic over the same open storybook:
			<strong>A Sunny morning storybook</strong>
			— the refined sunlit reading nook with a blue-sky window, pulsing sun with rays, two drifting clouds,
			colorful bookshelf, potted plant, braided honey rug and soft sunbeam; the shared bunny reading buddy
			wears a little bow. The open storybook on its wooden stand shows the target word in large friendly
			serif type with a bobbing star pointer on the left page and a dashed honey picture frame with a
			<code>?</code>
			hint on the right page; picture cards sit in a tray below. Tap a card only: right pops the art into
			the page frame with a green ring and ✓, the word and underline glow green, six sparks fly, the bunny
			hops and the helper turns green; wrong wobbles the card coral with a bunny oops.
			<strong>B Moonlit bedtime storybook</strong>
			— a deep indigo-violet bedtime nook with a night window of 12 twinkling stars and a glowing crescent
			moon, dark bookshelf, hanging star mobile, soft rug and a bedside lantern on a little table casting
			warm honey glow; the bunny wears a nightcap and a blanket. Open storybook lit by the lantern: the
			left page word glows honey-cream and the right page frame is a soft golden dashed frame; picture
			cards sit in a crescent below with a warm glow. Tap cards only: right pops the art into the frame
			with a glowing gold-green ring and little stars, the word glows, the lantern brightens and flickers,
			six sparks fly and the bunny hops; wrong wobbles the card coral.
			<strong>C Bunny's library card-alley</strong>
			— a warm wood-panelled cozy library nook with a tall bookshelf of book spines, a rolling ladder,
			a green banker's lamp on a side table, an armchair, a stack of books, a potted plant, a patterned
			rug and the bunny librarian wearing round glasses. The big library book stands open on a wooden
			lectern with the word on the left page and an empty dashed picture frame on the right; picture cards
			are scattered on the rug below. Drag the matching card into the right-page frame (a fixed rotated
			card ghost follows the pointer, the source dims, the page frame turns honey-hot on hover, a calm
			drop-away after an 8 px threshold cancels with no penalty, release over the frame or tap the card
			answers, with a ~140 ms busy guard) — or just tap the card. Right snaps the card art into the frame
			green with ring and ✓, the word glows, six sparks fly and the bunny librarian hops; wrong wobbles
			the card coral and the card returns to the rug. Every right answer gives localized
			<code>correctTap</code>
			“{m.correctTap()}”, 6 sparks, a green helper, a 1040 ms honey-pip hold and then the pip fills
			and advances; every wrong answer gives localized
			<code>tryAgain</code> “{m.tryAgain()}” with a coral wobble and a 900 ms lock on the cards (no
			fail state, misses counted). The 4th board win shows three stars, realistic apple + watermelon
			art in a dashed wooden frame, Confetti and Play again. Shared art only: existing
			<code>FruitArt</code>
			fruit stickers, <code>ShapeArt</code> red shapes and <code>BunnyFace</code> feelings plus the bunny
			buddy — no new art keys, stickers or messages.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Read the word round 2 storybook iterations">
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
				<h2 class="proto-title">{m.read_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="rw-pips" aria-hidden="true">
					{#each pips as filled, index (index)}
						<span class="rw-pip" class:full={filled}></span>
					{/each}
				</div>
				<p class="rw-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Sunny morning storybook ─────────────────────────────── -->
				<div
					class="rw-stage sm-stage"
					class:good={correct}
					data-iter="A"
					data-board={board + 1}
					data-kind={current.kind}
					data-answer={current.answer}
					data-answer-word={targetWord}
					data-phase={done ? 'done' : 'answer'}
					data-feedback={feedback ?? ''}
					data-page-filled={placed ? 'true' : 'false'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sm-scene" aria-hidden="true">
							<span class="sm-sunbeam"></span>
							<span class="sm-window">
								<span class="sm-rays"></span>
								<span class="sm-sun"></span>
								<span class="sm-cloud c1"></span>
								<span class="sm-cloud c2"></span>
							</span>
							<span class="sm-shelf">
								{#each BOOKS as book, i (i)}
									<i
										class="sm-shelf-book"
										style={`--bh:${book.h}; --bc:${book.c}; --tilt:${book.t};`}
									></i>
								{/each}
								<span class="sm-shelf-board"></span>
							</span>
							<span class="sm-plant">
								<i class="sm-leaf l1"></i><i class="sm-leaf l2"></i><i class="sm-leaf l3"></i>
								<i class="sm-pot"></i>
							</span>
							<span class="sm-rug"></span>
						</div>
						<div class="sm-nook">
							<div class="sm-bunny" class:hop={correct} class:oops={wrongActive} aria-hidden="true">
								<span class="sm-bow"><i></i><i></i></span>
								<span class="sm-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
								<span class="sm-bunny-book"></span>
							</div>
							<div class="sm-book-stand">
								<div class="sm-book" class:good={correct}>
									<span class="sm-page left">
										<span class="sm-word-wrap">
											<span
												class="sm-word"
												class:glow={correct}
												class:long={targetWord.length >= 9}
												data-word
											>
												{targetWord}
											</span>
											<span class="sm-underline" class:glow={correct}></span>
										</span>
										<span class="sm-pointer" aria-hidden="true">★</span>
									</span>
									<span class="sm-spine" aria-hidden="true"></span>
									<span class="sm-page right">
										{#if placed}
											<span class="sm-frame filled good" data-page-picture>
												<span class="sm-frame-art">
													{@render picture(current.kind, current.answer, board, true)}
												</span>
												<span class="sm-frame-check" aria-hidden="true">✓</span>
											</span>
										{:else}
											<span class="sm-frame empty" aria-hidden="true">
												<i class="sm-frame-ghost">?</i>
											</span>
										{/if}
									</span>
								</div>
								<span class="sm-stand-wood" aria-hidden="true"></span>
								{#if correct}
									{@render sparks('sm-burst', 73, 46)}
								{/if}
							</div>
						</div>
						<div class="sm-cards" role="group" aria-label={targetWord}>
							{#each current.options as option, index (option)}
								<button
									type="button"
									class="rw-tile sm-card rw-opt mc-opt"
									class:good={correct && right === option}
									class:wrong={wrongActive && wrong === option}
									data-option={option}
									disabled={feedback !== null}
									aria-label={optionWord(option)}
									onclick={() => attempt(option)}
								>
									<span class="sm-card-art">
										{@render picture(current.kind, option, index, correct && right === option)}
									</span>
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Moonlit bedtime storybook ───────────────────────────── -->
				<div
					class="rw-stage mb-stage"
					class:good={correct}
					data-iter="B"
					data-board={board + 1}
					data-kind={current.kind}
					data-answer={current.answer}
					data-answer-word={targetWord}
					data-phase={done ? 'done' : 'answer'}
					data-feedback={feedback ?? ''}
					data-page-filled={placed ? 'true' : 'false'}
					data-lit={correct ? 'true' : 'false'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="mb-scene" aria-hidden="true">
							<span class="mb-halo"></span>
							<span class="mb-window">
								<span class="mb-moon-glow"></span>
								<span class="mb-moon"></span>
								{#each NIGHT_STARS as star, i (i)}
									<i
										class="mb-star"
										style={`left:${star.l}%; top:${star.t}%; width:${star.s}px; height:${star.s}px; animation-delay:${star.d}ms;`}
									></i>
								{/each}
								<span class="mb-sill"></span>
							</span>
							<span class="mb-shelf">
								{#each MOON_BOOKS as book, i (i)}
									<i
										class="mb-shelf-book"
										style={`--bh:${book.h}; --bc:${book.c}; --tilt:${book.t};`}
									></i>
								{/each}
								<span class="mb-shelf-board"></span>
							</span>
							<span class="mb-mobile">
								<i class="mb-mobile-bar"></i>
								<i class="mb-mobile-string s1"></i><i class="mb-mobile-star p1"></i>
								<i class="mb-mobile-string s2"></i><i class="mb-mobile-star p2"></i>
								<i class="mb-mobile-string s3"></i><i class="mb-mobile-star p3"></i>
							</span>
							<span class="mb-table">
								<i class="mb-table-top"></i>
								<i class="mb-table-leg"></i>
								<span class="mb-lantern">
									<i class="mb-lantern-glow"></i>
									<i class="mb-lantern-handle"></i>
									<i class="mb-lantern-body"><b></b></i>
									<i class="mb-lantern-base"></i>
								</span>
							</span>
							<span class="mb-rug"></span>
						</div>
						<div class="mb-nook">
							<div class="mb-bunny" class:hop={correct} class:oops={wrongActive} aria-hidden="true">
								<span class="mb-nightcap"></span>
								<span class="mb-nightcap-pom"></span>
								<span class="mb-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
								<span class="mb-blanket"></span>
							</div>
							<div class="mb-book-stand">
								<div class="mb-book" class:good={correct}>
									<span class="mb-page left">
										<span class="mb-word-wrap">
											<span
												class="mb-word"
												class:glow={correct}
												class:long={targetWord.length >= 9}
												data-word
											>
												{targetWord}
											</span>
											<span class="mb-underline" class:glow={correct}></span>
										</span>
										<span class="mb-pointer" aria-hidden="true">☾</span>
									</span>
									<span class="mb-spine" aria-hidden="true"></span>
									<span class="mb-page right">
										{#if placed}
											<span class="mb-frame filled good" data-page-picture>
												<span class="mb-frame-art">
													{@render picture(current.kind, current.answer, board, true)}
												</span>
												<span class="mb-frame-stars" aria-hidden="true">
													<i class="mb-frame-star">✦</i><i class="mb-frame-star">✦</i><i
														class="mb-frame-star"
													>
														✦
													</i>
												</span>
												<span class="mb-frame-check" aria-hidden="true">✓</span>
											</span>
										{:else}
											<span class="mb-frame empty" aria-hidden="true">
												<i class="mb-frame-ghost">?</i>
											</span>
										{/if}
									</span>
								</div>
								<span class="mb-stand-wood" aria-hidden="true"></span>
								{#if correct}
									{@render sparks('mb-burst', 73, 46)}
								{/if}
							</div>
						</div>
						<div class="mb-cards" role="group" aria-label={targetWord}>
							{#each current.options as option, index (option)}
								<button
									type="button"
									class="rw-tile mb-card rw-opt mc-opt"
									class:good={correct && right === option}
									class:wrong={wrongActive && wrong === option}
									data-option={option}
									disabled={feedback !== null}
									aria-label={optionWord(option)}
									onclick={() => attempt(option)}
								>
									<span class="mb-card-art">
										{@render picture(current.kind, option, index, correct && right === option)}
									</span>
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Bunny's library card-alley ─────────────────────────── -->
				<div
					class="rw-stage lc-stage"
					class:good={correct}
					class:dragging={drag !== null}
					data-iter="C"
					data-board={board + 1}
					data-kind={current.kind}
					data-answer={current.answer}
					data-answer-word={targetWord}
					data-phase={done ? 'done' : 'answer'}
					data-feedback={feedback ?? ''}
					data-page-filled={placed ? 'true' : 'false'}
					data-dragging={drag !== null ? 'true' : 'false'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="lc-scene" aria-hidden="true">
							<span class="lc-wall"></span>
							<span class="lc-shelf">
								{#each SHELF_ROWS as row, r (r)}
									<span class="lc-shelf-row">
										{#each row as spine, i (i)}
											<i class="lc-spine" style={`--sh:${spine.h}; --sc:${spine.c};`}></i>
										{/each}
									</span>
								{/each}
							</span>
							<span class="lc-ladder"></span>
							<span class="lc-table">
								<i class="lc-table-top"></i>
								<i class="lc-table-leg"></i>
								<span class="lc-bankers">
									<i class="lc-bankers-glow"></i>
									<i class="lc-bankers-shade"></i>
									<i class="lc-bankers-stem"></i>
									<i class="lc-bankers-base"></i>
								</span>
							</span>
							<span class="lc-stack"><i></i><i></i><i></i></span>
							<span class="lc-plant">
								<i class="lc-leaf l1"></i><i class="lc-leaf l2"></i><i class="lc-leaf l3"></i>
								<i class="lc-pot"></i>
							</span>
							<span class="lc-rug"></span>
						</div>
						<div class="lc-nook">
							<div class="lc-chair-wrap">
								<span class="lc-armchair" aria-hidden="true">
									<i class="lc-chair-back"></i>
									<i class="lc-chair-arm l"></i>
									<i class="lc-chair-arm r"></i>
									<i class="lc-chair-seat"></i>
								</span>
								<div
									class="lc-bunny"
									class:hop={correct}
									class:oops={wrongActive}
									aria-hidden="true"
								>
									<span class="lc-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
									<span class="lc-glasses">
										<i class="lens l"></i><i class="lens r"></i><i class="bridge"></i>
									</span>
								</div>
							</div>
							<div class="lc-podium">
								<div class="lc-book" class:good={correct}>
									<span class="lc-page left">
										<span class="lc-word-wrap">
											<span
												class="lc-word"
												class:glow={correct}
												class:long={targetWord.length >= 9}
												data-word
											>
												{targetWord}
											</span>
											<span class="lc-underline" class:glow={correct}></span>
										</span>
									</span>
									<span class="lc-book-spine" aria-hidden="true"></span>
									<span class="lc-page right">
										{#if placed}
											<span class="lc-frame filled good" data-page-picture>
												<span class="lc-frame-art">
													{@render picture(current.kind, current.answer, board, true)}
												</span>
												<span class="lc-frame-check" aria-hidden="true">✓</span>
											</span>
										{:else}
											<span class="lc-frame empty" class:hot={drag?.hot} aria-hidden="true">
												<i class="lc-frame-ghost">?</i>
											</span>
										{/if}
									</span>
								</div>
								<span class="lc-lectern" aria-hidden="true">
									<i class="lc-lectern-top"></i>
									<i class="lc-lectern-post"></i>
									<i class="lc-lectern-base"></i>
								</span>
								{#if correct}
									{@render sparks('lc-burst', 72, 42)}
								{/if}
							</div>
						</div>
						<div class="lc-cards" role="group" aria-label={targetWord}>
							{#each current.options as option, index (option)}
								<button
									type="button"
									class="rw-tile lc-card rw-opt mc-opt"
									class:good={correct && right === option}
									class:wrong={wrongActive && wrong === option}
									class:dragging={drag?.option === option}
									class:dimmed={drag?.option === option}
									data-option={option}
									disabled={feedback !== null}
									aria-label={optionWord(option)}
									onpointerdown={(event) => onCardPointerDown(event, option)}
									onclick={() => onCardClick(option)}
								>
									<span class="lc-card-art">
										{@render picture(current.kind, option, index, correct && right === option)}
									</span>
								</button>
							{/each}
						</div>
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

	<section class="proto-tray" aria-label="Fruits used across Read the word prototypes">
		<h2>
			Shared fruit stickers reused
			<small>
				10 approved realistic <code>fruit.*</code> stickers for the storybook frames, bedtime glow
				and win art — no new art keys in this iteration round; picture options reuse
				<code>FruitArt</code>, <code>ShapeArt</code> and <code>BunnyFace</code>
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

{#if drag && iteration === 'C' && !done}
	<span
		class="lc-ghost"
		data-drag-ghost
		aria-hidden="true"
		style={`left:${drag.x}px; top:${drag.y}px;`}
	>
		<span class="lc-ghost-art">{@render picture(current.kind, drag.option, 0, false)}</span>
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
	/* ── Shell ─────────────────────────────────────────────────────────────── */
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
		padding: 0.8rem 0.9rem 4.2rem;
	}

	.proto-shell > .btn.back-link {
		margin-bottom: 0.2rem;
	}

	.proto-banner {
		margin: 0.6rem 0 0.85rem;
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
		transition: color 160ms ease;
	}

	.feedback.good {
		color: #3f8f42;
	}

	.feedback.retry {
		color: #d9534f;
	}

	/* ── Shared pips, helper ───────────────────────────────────────────────── */
	.rw-pips {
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

	.rw-pip {
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		background-color: #fffaf0;
		clip-path: polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%);
		transition: background-color 180ms ease;
	}

	.rw-pip.full {
		background-color: #ffd66e;
	}

	.rw-helper {
		margin: 0 auto 0.55rem;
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

	.rw-helper.good {
		background: #eef9ea;
		color: #2d6b32;
		border-color: #b9dfb3;
	}

	.rw-helper.retry {
		background: #fdeceb;
		color: #b93a34;
		border-color: #f2bdb9;
	}

	/* ── Shared stage, options, sparks ─────────────────────────────────────── */
	.rw-stage {
		position: relative;
		overflow: clip;
		border-radius: 1.25rem;
		isolation: isolate;
	}

	.rw-opt {
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		cursor: pointer;
		transition:
			transform 140ms ease,
			background-color 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.rw-opt:disabled {
		cursor: default;
	}

	.rw-burst {
		position: absolute;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 9;
	}

	.rw-spark {
		position: absolute;
		left: -0.42rem;
		top: -0.42rem;
		width: 0.84rem;
		height: 0.84rem;
		background: #ffc83d;
		clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%);
		animation: rw-spark-fly 640ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.rw-tile {
		display: grid;
		place-items: center;
		padding: 0.42rem;
		background: #fffdf7;
		-webkit-tap-highlight-color: transparent;
	}

	.rw-tile-art,
	.sm-card-art,
	.mb-card-art,
	.lc-card-art {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.rw-tile-art :global(svg),
	.sm-card-art :global(svg),
	.mb-card-art :global(svg),
	.lc-card-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	/* ── A — Sunny morning storybook ───────────────────────────────────────── */
	.sm-stage {
		min-height: 31.5rem;
		padding: 1.1rem 0.9rem 0.9rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		border: 2.5px solid #e8c99a;
		background: linear-gradient(180deg, #fff6df 0%, #ffeccd 44%, #f9e2c4 100%);
	}

	.sm-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 0;
	}

	.sm-sunbeam {
		position: absolute;
		left: 3%;
		top: 6%;
		width: 44%;
		height: 74%;
		transform: rotate(22deg);
		transform-origin: top left;
		background: linear-gradient(180deg, rgba(255, 236, 170, 0.58), rgba(255, 236, 170, 0));
		clip-path: polygon(0 0, 34% 0, 100% 100%, 44% 100%);
		filter: blur(3px);
		animation: sm-beam-breathe 5.2s ease-in-out infinite;
	}

	.sm-window {
		position: absolute;
		left: 0.9rem;
		top: 0.85rem;
		width: 8.4rem;
		height: 6.5rem;
		border-radius: 0.95rem;
		border: 4px solid #c98f58;
		background: linear-gradient(180deg, #7cc4ff 0%, #b9e4ff 58%, #e7f7d8 100%);
		box-shadow:
			inset 0 0 0 3px #fff7ec,
			0 0.25rem 0 #a86e3c;
		overflow: hidden;
	}

	.sm-window::before,
	.sm-window::after {
		content: '';
		position: absolute;
		background: #fff7ec;
		opacity: 0.92;
		z-index: 2;
	}

	.sm-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.28rem;
		transform: translateX(-50%);
	}

	.sm-window::after {
		top: 52%;
		left: 0;
		right: 0;
		height: 0.28rem;
		transform: translateY(-50%);
	}

	.sm-rays {
		position: absolute;
		right: -0.78rem;
		top: -0.78rem;
		width: 4.3rem;
		height: 4.3rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 214, 110, 0.92) 0 8deg,
			transparent 8deg 30deg
		);
		-webkit-mask: radial-gradient(circle, transparent 0 32%, #000 34%);
		mask: radial-gradient(circle, transparent 0 32%, #000 34%);
		animation: sm-rays-spin 20s linear infinite;
		z-index: 0;
	}

	.sm-sun {
		position: absolute;
		top: 0.62rem;
		right: 0.95rem;
		width: 1.95rem;
		height: 1.95rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #fff3b0, #f9b02a 64%, #f08a1c 100%);
		box-shadow:
			0 0 0 0.26rem rgba(255, 225, 130, 0.5),
			0 0 0.9rem rgba(255, 196, 70, 0.85);
		animation: sm-sun-pulse 2.8s ease-in-out infinite;
		z-index: 1;
	}

	.sm-cloud {
		position: absolute;
		height: 0.82rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.96;
		animation: sm-cloud-drift 6.5s ease-in-out infinite alternate;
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
		left: 0.32rem;
		top: -0.38rem;
		width: 0.98rem;
		height: 0.98rem;
	}

	.sm-cloud::after {
		right: 0.32rem;
		top: -0.28rem;
		width: 0.8rem;
		height: 0.8rem;
	}

	.sm-cloud.c1 {
		left: 0.55rem;
		top: 2.55rem;
		width: 2.4rem;
	}

	.sm-cloud.c2 {
		right: 0.45rem;
		top: 4.45rem;
		width: 1.9rem;
		height: 0.68rem;
		animation-delay: -3.2s;
	}

	.sm-shelf {
		position: absolute;
		right: 0.85rem;
		top: 0.9rem;
		width: 7.4rem;
		height: 6.6rem;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.14rem;
		padding: 0 0.45rem 0.72rem;
		border-radius: 0.8rem 0.8rem 0.35rem 0.35rem;
		border: 3px solid #8f5a2c;
		background: linear-gradient(180deg, #a86e3c, #8a5628);
		box-shadow: 0 0.3rem 0 rgba(120, 75, 35, 0.35);
		overflow: hidden;
	}

	.sm-shelf-book {
		display: block;
		flex: none;
		width: 0.62rem;
		height: var(--bh, 3rem);
		background: var(--bc, #e4574f);
		border-radius: 0.16rem 0.16rem 0 0;
		border: 1.5px solid rgba(74, 44, 42, 0.35);
		box-shadow: inset -0.14rem 0 0 rgba(255, 255, 255, 0.22);
		transform: rotate(var(--tilt, 0deg));
		transform-origin: bottom center;
	}

	.sm-shelf-board {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 0.5rem;
		background: linear-gradient(#d59a5c, #bd8145);
		border-top: 2px solid #7a4a24;
	}

	.sm-plant {
		position: absolute;
		left: 1rem;
		bottom: 0.9rem;
		width: 3.2rem;
		height: 4.4rem;
	}

	.sm-leaf,
	.lc-leaf {
		position: absolute;
		display: block;
		width: 1.35rem;
		height: 2.5rem;
		border-radius: 999px 999px 999px 999px / 70% 70% 30% 30%;
		background: linear-gradient(160deg, #9bd07c, #5da85f);
		transform-origin: 50% 100%;
		animation: rw-leaf-sway 3.4s ease-in-out infinite;
	}

	.sm-leaf.l1,
	.lc-leaf.l1 {
		left: 0.9rem;
		bottom: 1.2rem;
		transform: rotate(-26deg);
	}

	.sm-leaf.l2,
	.lc-leaf.l2 {
		left: 1.05rem;
		bottom: 1.3rem;
		transform: rotate(4deg);
		animation-delay: -1.1s;
	}

	.sm-leaf.l3,
	.lc-leaf.l3 {
		left: 1.15rem;
		bottom: 1.15rem;
		transform: rotate(32deg);
		animation-delay: -2.2s;
	}

	.sm-pot,
	.lc-pot {
		position: absolute;
		left: 0.55rem;
		bottom: 0;
		display: block;
		width: 2.2rem;
		height: 1.75rem;
		border-radius: 0.25rem 0.25rem 0.8rem 0.8rem;
		background: linear-gradient(180deg, #e88d5c, #c96a3d);
		border: 2.5px solid #9b4a28;
		box-shadow: inset 0 0.25rem 0 rgba(255, 255, 255, 0.25);
	}

	.sm-rug {
		position: absolute;
		left: 50%;
		bottom: 0.15rem;
		width: 88%;
		height: 5.4rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: repeating-radial-gradient(
			ellipse at center,
			#e9a94f 0 8%,
			#f8d48f 8% 16%,
			#d98b3f 16% 24%,
			#f3c088 24% 32%,
			#e6a35c 32% 40%
		);
		opacity: 0.85;
	}

	.sm-nook {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.3rem;
		width: 100%;
		flex: 1;
		padding-top: 0.4rem;
	}

	.sm-bunny,
	.mb-bunny {
		position: relative;
		flex: none;
		width: 4.6rem;
		height: 5.7rem;
		margin-bottom: 0.2rem;
	}

	.sm-bunny-art,
	.mb-bunny-art {
		position: absolute;
		left: 0;
		top: 0;
		width: 4.6rem;
		height: 4.6rem;
	}

	.sm-bunny-art :global(svg),
	.mb-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sm-bow {
		position: absolute;
		left: 50%;
		top: 3.42rem;
		width: 1.55rem;
		height: 0.8rem;
		transform: translateX(-50%);
		z-index: 2;
	}

	.sm-bow i {
		position: absolute;
		top: 0.05rem;
		width: 0.72rem;
		height: 0.72rem;
		background: #e4574f;
		border: 1.5px solid #b93a34;
		border-radius: 0.45rem 0.2rem 0.45rem 0.2rem;
	}

	.sm-bow i:first-child {
		left: 0;
		transform: rotate(-18deg);
	}

	.sm-bow i:last-child {
		right: 0;
		transform: rotate(18deg) scaleX(-1);
	}

	.sm-bow::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.2rem;
		width: 0.42rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #f5a623;
		border: 1.5px solid #c4841a;
	}

	.sm-bunny-book {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 2.9rem;
		height: 1.65rem;
		transform: translateX(-50%);
		border-radius: 0.25rem 0.25rem 0.45rem 0.45rem;
		background: linear-gradient(90deg, #fffdf4 0 47%, #c9a26a 47% 53%, #fffdf4 53% 100%);
		border: 2px solid #8f5a2c;
		box-shadow: 0 0.15rem 0 rgba(90, 55, 20, 0.25);
	}

	.sm-bunny.hop,
	.mb-bunny.hop,
	.lc-bunny.hop {
		animation: rw-hop 560ms ease;
	}

	.sm-bunny.oops,
	.mb-bunny.oops,
	.lc-bunny.oops {
		animation: rw-oops 460ms ease-in-out;
	}

	.sm-book-stand,
	.mb-book-stand {
		position: relative;
		width: min(100%, 24rem);
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.sm-book-stand > .sm-book,
	.mb-book-stand > .mb-book {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-columns: minmax(0, 1fr) 0.38rem minmax(0, 1fr);
		width: 100%;
		height: 9.8rem;
		padding: 0.42rem;
		border-radius: 0.8rem;
		box-shadow:
			0 0.42rem 0 #7a4a24,
			0 0.8rem 1.2rem rgba(90, 55, 20, 0.24);
	}

	.sm-book-stand > .sm-book {
		border: 3px solid #8f5a2c;
		background: linear-gradient(180deg, #c98d4b, #a86e3c);
	}

	.sm-book.good {
		box-shadow:
			0 0.42rem 0 #7a4a24,
			0 0.8rem 1.2rem rgba(90, 55, 20, 0.24),
			0 0 0 3px rgba(95, 174, 98, 0.26);
	}

	.sm-page,
	.lc-page {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0.4rem 0.35rem;
		background: #fffdf4;
		box-shadow: inset 0 0 0 1px #ecd9b8;
		min-width: 0;
	}

	.sm-page.left,
	.lc-page.left {
		border-radius: 0.5rem 0 0 0.5rem;
		background: linear-gradient(90deg, #fffdf4 78%, #f4e8d0 100%);
	}

	.sm-page.right,
	.lc-page.right {
		border-radius: 0 0.5rem 0.5rem 0;
		background: linear-gradient(270deg, #fffdf4 78%, #f4e8d0 100%);
	}

	.sm-spine,
	.mb-spine,
	.lc-book-spine {
		display: block;
		background: linear-gradient(90deg, #d9b888, #9b6a3a 50%, #d9b888);
	}

	.sm-word-wrap,
	.mb-word-wrap,
	.lc-word-wrap {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.26rem;
		max-width: 100%;
		min-width: 0;
	}

	.sm-word,
	.lc-word {
		display: block;
		max-width: 100%;
		font-family: Georgia, 'Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', serif;
		font-size: clamp(1.55rem, 4.2vw, 2.55rem);
		font-weight: 700;
		line-height: 1.05;
		letter-spacing: 0.005em;
		color: #4a342e;
		text-align: center;
		overflow-wrap: anywhere;
		transition:
			color 120ms ease,
			text-shadow 120ms ease;
	}

	.sm-word.long,
	.mb-word.long,
	.lc-word.long {
		font-size: clamp(1.35rem, 3.3vw, 2.05rem);
	}

	.sm-word.glow,
	.lc-word.glow {
		color: #2d6b32;
		text-shadow: 0 0 0.65rem rgba(95, 174, 98, 0.6);
		animation: story-word-glow 700ms ease;
	}

	.sm-underline,
	.lc-underline {
		display: block;
		width: 86%;
		max-width: 100%;
		height: 0.3rem;
		border-radius: 999px;
		background: #e2c69b;
		transition:
			background-color 120ms ease,
			box-shadow 120ms ease,
			width 120ms ease;
	}

	.sm-underline.glow,
	.lc-underline.glow {
		width: 100%;
		background: #5fae62;
		box-shadow: 0 0 0.7rem rgba(95, 174, 98, 0.8);
		animation: story-underline-glow 700ms ease;
	}

	.sm-pointer {
		position: absolute;
		right: 0.4rem;
		bottom: 0.3rem;
		font-size: 1.05rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 0.1rem 0 #c4841a;
		animation: story-pointer-bob 1.6s ease-in-out infinite;
	}

	.sm-frame,
	.mb-frame,
	.lc-frame {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border-radius: 0.55rem;
	}

	.sm-frame.empty,
	.lc-frame.empty {
		border: 2.5px dashed #d9a441;
		background: #fff7e8;
	}

	.lc-frame.empty {
		border-color: #d9b27c;
		transition:
			border-color 120ms ease,
			background-color 120ms ease,
			box-shadow 120ms ease,
			transform 120ms ease;
	}

	.lc-frame.empty.hot {
		border-color: #f5a623;
		border-style: solid;
		background: #ffe9b0;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.3),
			0 0 1rem rgba(255, 214, 110, 0.85);
		transform: scale(1.04);
	}

	.sm-frame-ghost,
	.mb-frame-ghost,
	.lc-frame-ghost {
		font-style: normal;
		font-size: 2.05rem;
		font-weight: 900;
		line-height: 1;
		color: #d9a441;
		opacity: 0.55;
	}

	.mb-frame-ghost {
		color: #f2c66d;
		opacity: 0.62;
	}

	.sm-frame.filled,
	.lc-frame.filled {
		border: 2.5px solid #5fae62;
		background: #f0faea;
		box-shadow:
			0 0 0 3px rgba(95, 174, 98, 0.35),
			0 0.25rem 0.7rem rgba(45, 107, 50, 0.22);
		animation: story-pop-in 460ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
	}

	.sm-frame-art,
	.mb-frame-art,
	.lc-frame-art {
		width: 4.3rem;
		height: 4.3rem;
		max-width: 88%;
		max-height: 88%;
	}

	.sm-frame-art :global(svg),
	.mb-frame-art :global(svg),
	.lc-frame-art :global(svg),
	.lc-ghost-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sm-frame-check,
	.mb-frame-check,
	.lc-frame-check {
		position: absolute;
		right: -0.45rem;
		top: -0.45rem;
		display: grid;
		place-items: center;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		background: #5da85f;
		color: #ffffff;
		font-size: 0.86rem;
		font-weight: 900;
		line-height: 1;
		border: 2px solid #fffdf7;
		box-shadow: 0 0.15rem 0.35rem rgba(45, 107, 50, 0.35);
		animation: rw-pop 380ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
	}

	.sm-stand-wood,
	.mb-stand-wood {
		position: relative;
		z-index: 0;
		display: block;
		width: 104%;
		height: 0.72rem;
		margin-top: -0.38rem;
		border-radius: 0.4rem;
		box-shadow: 0 0.2rem 0 rgba(90, 55, 20, 0.28);
	}

	.sm-stand-wood {
		border: 2px solid #7a4a24;
		background: repeating-linear-gradient(90deg, #d59a5c 0 2.2rem, #bd8145 2.2rem 2.3rem);
	}

	.sm-burst {
		left: 73%;
		top: 46%;
	}

	.sm-cards,
	.lc-cards {
		position: relative;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.65rem;
		width: 100%;
		padding: 0.55rem 0.55rem 0.6rem;
		border-radius: 1rem;
		box-shadow: 0 0.3rem 0.7rem rgba(120, 80, 40, 0.12);
	}

	.sm-cards {
		background: rgba(255, 250, 240, 0.86);
		border: 2px dashed #e2c69b;
	}

	.sm-card {
		position: relative;
		width: 5.2rem;
		height: 5.2rem;
		border-radius: 0.95rem;
		border: 2.5px solid #ecd4ad;
		box-shadow: 0 0.26rem 0 #d8b98c;
	}

	.sm-card:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.sm-card.good,
	.mb-card.good,
	.lc-card.good {
		border-color: #5fae62;
		background: #e6f7df;
		box-shadow:
			0 0 0 3px #ffd66e,
			0 0.26rem 0 #3f8f42;
		animation: rw-good-pop 420ms ease;
	}

	.sm-card.wrong,
	.mb-card.wrong,
	.lc-card.wrong {
		border-color: #e4574f;
		background: #fde7e5;
		box-shadow: 0 0.26rem 0 #b93a34;
		animation: rw-wobble 440ms ease-in-out;
	}

	/* ── B — Moonlit bedtime storybook ─────────────────────────────────────── */
	.mb-stage {
		min-height: 31.5rem;
		padding: 1.1rem 0.9rem 0.9rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		border: 2.5px solid #4c3d86;
		background: linear-gradient(180deg, #1b1847 0%, #2c2368 46%, #3d2d7c 78%, #2a215c 100%);
		box-shadow: inset 0 0 3rem rgba(10, 6, 40, 0.55);
	}

	.mb-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 0;
	}

	.mb-halo {
		position: absolute;
		left: 3.45rem;
		top: 9.15rem;
		width: 19rem;
		height: 19rem;
		margin: -9.5rem 0 0 -9.5rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 214, 110, 0.42) 0,
			rgba(255, 196, 90, 0.16) 38%,
			rgba(255, 196, 90, 0) 68%
		);
		animation: mb-halo-breathe 4.4s ease-in-out infinite;
	}

	.mb-window {
		position: absolute;
		left: 0.9rem;
		top: 0.85rem;
		width: 8.4rem;
		height: 6.5rem;
		border-radius: 0.95rem;
		border: 4px solid #7a63b0;
		background: linear-gradient(180deg, #0f0d2e 0%, #241c5a 55%, #473a8c 100%);
		box-shadow:
			inset 0 0 0 3px #2a2058,
			0 0.25rem 0 #150f33,
			0 0 1.1rem rgba(120, 100, 220, 0.25);
		overflow: hidden;
	}

	.mb-window::before,
	.mb-window::after {
		content: '';
		position: absolute;
		background: rgba(122, 99, 176, 0.55);
		z-index: 2;
	}

	.mb-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.24rem;
		transform: translateX(-50%);
	}

	.mb-window::after {
		top: 52%;
		left: 0;
		right: 0;
		height: 0.24rem;
		transform: translateY(-50%);
	}

	.mb-moon-glow {
		position: absolute;
		right: -0.05rem;
		top: 0.05rem;
		width: 3.6rem;
		height: 3.6rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 230, 150, 0.55) 0, rgba(255, 214, 110, 0) 68%);
		animation: mb-moon-breathe 4s ease-in-out infinite;
	}

	.mb-moon {
		position: absolute;
		right: 0.85rem;
		top: 0.85rem;
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 34%, #fff8d6 0, #ffe08a 55%, #f2b23c 100%);
		-webkit-mask: radial-gradient(circle at 72% 35%, transparent 0 50%, #000 53%);
		mask: radial-gradient(circle at 72% 35%, transparent 0 50%, #000 53%);
		filter: drop-shadow(0 0 0.4rem rgba(255, 214, 110, 0.85));
		z-index: 1;
	}

	.mb-star {
		position: absolute;
		display: block;
		background: #ffe9a8;
		clip-path: polygon(
			50% 0,
			61% 35%,
			98% 35%,
			68% 57%,
			79% 91%,
			50% 70%,
			21% 91%,
			32% 57%,
			2% 35%,
			39% 35%
		);
		animation: mb-twinkle 2.4s ease-in-out infinite;
		z-index: 1;
	}

	.mb-sill {
		position: absolute;
		left: -4px;
		right: -4px;
		bottom: -4px;
		height: 0.5rem;
		background: linear-gradient(#7a63b0, #5a4680);
		border-top: 2px solid #b49ee0;
		z-index: 3;
	}

	.mb-shelf {
		position: absolute;
		right: 0.85rem;
		top: 0.9rem;
		width: 7.4rem;
		height: 6.6rem;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.14rem;
		padding: 0 0.45rem 0.72rem;
		border-radius: 0.8rem 0.8rem 0.35rem 0.35rem;
		border: 3px solid #241a4d;
		background: linear-gradient(180deg, #3a2d6e, #2a2056);
		box-shadow: 0 0.3rem 0 rgba(8, 5, 30, 0.5);
		overflow: hidden;
	}

	.mb-shelf-book {
		display: block;
		flex: none;
		width: 0.62rem;
		height: var(--bh, 3rem);
		background: var(--bc, #6b58b8);
		border-radius: 0.16rem 0.16rem 0 0;
		border: 1.5px solid rgba(12, 8, 40, 0.55);
		box-shadow: inset -0.14rem 0 0 rgba(255, 255, 255, 0.14);
		transform: rotate(var(--tilt, 0deg));
		transform-origin: bottom center;
		filter: brightness(0.92) saturate(0.9);
	}

	.mb-shelf-board {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 0.5rem;
		background: linear-gradient(#5a4a8f, #3d3170);
		border-top: 2px solid #1b1438;
	}

	.mb-mobile {
		position: absolute;
		left: 50%;
		top: 0;
		width: 7.4rem;
		height: 5.4rem;
		margin-left: -3.7rem;
		transform-origin: 50% 0;
		animation: mb-mobile-sway 4.6s ease-in-out infinite;
	}

	.mb-mobile-bar {
		position: absolute;
		left: 8%;
		right: 8%;
		top: 0.1rem;
		height: 0.26rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #8a6fbd, #d9b96a, #8a6fbd);
	}

	.mb-mobile-string {
		position: absolute;
		top: 0.3rem;
		width: 1.5px;
		background: rgba(255, 233, 176, 0.55);
		display: block;
	}

	.mb-mobile-string.s1 {
		left: 14%;
		height: 2.1rem;
	}

	.mb-mobile-string.s2 {
		left: 50%;
		height: 3.1rem;
	}

	.mb-mobile-string.s3 {
		left: 86%;
		height: 1.6rem;
	}

	.mb-mobile-star {
		position: absolute;
		display: block;
		width: 1.05rem;
		height: 1.05rem;
		background: #ffe08a;
		clip-path: polygon(
			50% 0,
			61% 35%,
			98% 35%,
			68% 57%,
			79% 91%,
			50% 70%,
			21% 91%,
			32% 57%,
			2% 35%,
			39% 35%
		);
		animation: mb-twinkle 2.8s ease-in-out infinite;
		filter: drop-shadow(0 0 0.3rem rgba(255, 214, 110, 0.8));
	}

	.mb-mobile-star.p1 {
		left: calc(14% - 0.5rem);
		top: 2.25rem;
	}

	.mb-mobile-star.p2 {
		left: calc(50% - 0.62rem);
		top: 3.25rem;
		width: 1.24rem;
		height: 1.24rem;
		animation-delay: -0.8s;
	}

	.mb-mobile-star.p3 {
		left: calc(86% - 0.5rem);
		top: 1.75rem;
		animation-delay: -1.5s;
	}

	.mb-table {
		position: absolute;
		left: 0.85rem;
		top: 7.7rem;
		width: 5.2rem;
		height: 4.5rem;
	}

	.mb-table-top {
		position: absolute;
		left: 0;
		bottom: 0.9rem;
		width: 100%;
		height: 0.55rem;
		border-radius: 0.3rem;
		background: linear-gradient(#8a5fa8, #5b3d7e);
		border: 2px solid #2c1f52;
	}

	.mb-table-leg {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.5rem;
		height: 1rem;
		transform: translateX(-50%);
		background: #4b3270;
		border-radius: 0 0 0.2rem 0.2rem;
		border: 2px solid #2c1f52;
		border-top: 0;
	}

	.mb-lantern {
		position: absolute;
		left: 50%;
		bottom: 1.35rem;
		width: 3.2rem;
		height: 3.4rem;
		transform: translateX(-50%);
		display: block;
	}

	.mb-lantern-glow {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 3.5rem;
		height: 3.5rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 228, 145, 0.95) 0,
			rgba(255, 200, 90, 0.55) 38%,
			rgba(255, 190, 80, 0) 70%
		);
		animation: mb-lantern-flicker 2.6s ease-in-out infinite;
	}

	.mb-lantern-handle {
		position: absolute;
		left: 50%;
		top: 0;
		width: 1.6rem;
		height: 0.85rem;
		transform: translateX(-50%);
		border: 2.5px solid #6b4a2c;
		border-bottom: 0;
		border-radius: 0.9rem 0.9rem 0 0;
	}

	.mb-lantern-body {
		position: absolute;
		left: 50%;
		top: 0.72rem;
		width: 1.75rem;
		height: 2.2rem;
		transform: translateX(-50%);
		border-radius: 0.35rem;
		background: linear-gradient(180deg, #ffe9a8, #ffc75a 55%, #f2a23c);
		border: 2.5px solid #6b4a2c;
		box-shadow: inset 0 0 0.5rem #fff6d0;
		overflow: hidden;
	}

	.mb-lantern-body b {
		position: absolute;
		left: 50%;
		bottom: 0.32rem;
		width: 0.52rem;
		height: 0.92rem;
		transform: translateX(-50%);
		background: radial-gradient(circle at 50% 70%, #ffffff, #ffb52e 55%, #ff7a1a 100%);
		border-radius: 50% 50% 45% 45%;
		animation: mb-flame 1.1s ease-in-out infinite alternate;
	}

	.mb-lantern-base {
		position: absolute;
		left: 50%;
		bottom: 0.22rem;
		width: 2.3rem;
		height: 0.5rem;
		transform: translateX(-50%);
		border-radius: 0.25rem;
		background: linear-gradient(#8a6038, #5e3d22);
		border: 2px solid #3d2614;
	}

	.mb-stage.good .mb-lantern-glow {
		animation: mb-lantern-bright 0.38s ease-in-out infinite alternate;
		filter: brightness(1.28);
	}

	.mb-stage.good .mb-halo {
		opacity: 1;
		animation: mb-lantern-bright 0.42s ease-in-out infinite alternate;
	}

	.mb-rug {
		position: absolute;
		left: 50%;
		bottom: 0.15rem;
		width: 88%;
		height: 5.4rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background:
			radial-gradient(circle at 20% 40%, rgba(255, 225, 150, 0.32) 0 0.12rem, transparent 0.14rem) 0
				0 / 1.4rem 1.1rem,
			radial-gradient(circle at 70% 65%, rgba(255, 225, 150, 0.26) 0 0.1rem, transparent 0.12rem) 0
				0 / 1.7rem 1.2rem,
			repeating-radial-gradient(
				ellipse at center,
				#3d3180 0 9%,
				#4a3b94 9% 18%,
				#35296e 18% 27%,
				#453686 27% 36%
			);
		border: 2px solid rgba(160, 140, 230, 0.25);
		opacity: 0.94;
	}

	.mb-nook {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.3rem;
		width: 100%;
		flex: 1;
		padding-top: 0.4rem;
	}

	.mb-nightcap {
		position: absolute;
		left: 50%;
		top: -0.25rem;
		width: 3.2rem;
		height: 2.55rem;
		transform: translateX(-44%) rotate(8deg);
		background: linear-gradient(160deg, #8098ea, #4463bd);
		clip-path: polygon(52% 0, 100% 100%, 0 100%);
		z-index: 2;
	}

	.mb-nightcap::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 0.46rem;
		background: #fff4d6;
	}

	.mb-nightcap-pom {
		position: absolute;
		left: 44%;
		top: -0.62rem;
		width: 0.78rem;
		height: 0.78rem;
		border-radius: 50%;
		background: #fff4d6;
		border: 2px solid #c9b68a;
		z-index: 3;
	}

	.mb-blanket {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 4.4rem;
		height: 1.9rem;
		transform: translateX(-50%);
		border-radius: 0.9rem 0.9rem 0.45rem 0.45rem;
		background: repeating-linear-gradient(
			90deg,
			#7d9bea 0 0.5rem,
			#a9c0f5 0.5rem 0.72rem,
			#f5d78a 0.72rem 0.96rem
		);
		border: 2px solid #3f5fb8;
		box-shadow: 0 0.15rem 0 rgba(20, 16, 60, 0.35);
		z-index: 3;
	}

	.mb-book-stand > .mb-book {
		border: 3px solid #1b1438;
		background: linear-gradient(180deg, #4b3780, #30235f);
		box-shadow:
			0 0.42rem 0 #150f33,
			0 0.8rem 1.3rem rgba(5, 3, 25, 0.55),
			0 0 1.4rem rgba(255, 200, 90, 0.16);
	}

	.mb-book.good {
		box-shadow:
			0 0.42rem 0 #150f33,
			0 0.8rem 1.3rem rgba(5, 3, 25, 0.55),
			0 0 1.6rem rgba(255, 214, 110, 0.55),
			0 0 0 3px rgba(184, 224, 122, 0.35);
	}

	.mb-page {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0.4rem 0.35rem;
		background: linear-gradient(180deg, #302a6c 0%, #262054 100%);
		box-shadow:
			inset 0 0 0 1px rgba(255, 225, 150, 0.22),
			inset 0 0 1.2rem rgba(10, 6, 40, 0.5);
		min-width: 0;
	}

	.mb-page.left {
		border-radius: 0.5rem 0 0 0.5rem;
		background: linear-gradient(90deg, #322b70 76%, #272157 100%);
	}

	.mb-page.right {
		border-radius: 0 0.5rem 0.5rem 0;
		background: linear-gradient(270deg, #322b70 76%, #272157 100%);
	}

	.mb-spine {
		display: block;
		background: linear-gradient(90deg, #5a489a, #1b1438 50%, #5a489a);
	}

	.mb-word {
		display: block;
		max-width: 100%;
		font-family: Georgia, 'Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', serif;
		font-size: clamp(1.55rem, 4.2vw, 2.55rem);
		font-weight: 700;
		line-height: 1.05;
		letter-spacing: 0.005em;
		color: #ffe9b0;
		text-align: center;
		overflow-wrap: anywhere;
		transition:
			color 120ms ease,
			text-shadow 120ms ease;
	}

	.mb-word.glow {
		color: #fff3c9;
		text-shadow:
			0 0 0.75rem rgba(255, 214, 110, 0.95),
			0 0 1.3rem rgba(184, 224, 122, 0.55);
		animation: mb-word-glow 700ms ease;
	}

	.mb-underline {
		display: block;
		width: 86%;
		max-width: 100%;
		height: 0.3rem;
		border-radius: 999px;
		background: rgba(255, 214, 110, 0.42);
		transition:
			background-color 120ms ease,
			box-shadow 120ms ease,
			width 120ms ease;
	}

	.mb-underline.glow {
		width: 100%;
		background: #b8e07a;
		box-shadow: 0 0 0.7rem rgba(184, 224, 122, 0.85);
		animation: story-underline-glow 700ms ease;
	}

	.mb-pointer {
		position: absolute;
		right: 0.42rem;
		bottom: 0.28rem;
		font-size: 1.05rem;
		line-height: 1;
		color: #ffd66e;
		text-shadow: 0 0 0.45rem rgba(255, 214, 110, 0.85);
		animation: story-pointer-bob 1.9s ease-in-out infinite;
	}

	.mb-frame.empty {
		border: 2.5px dashed #f2c66d;
		background: rgba(255, 214, 110, 0.1);
	}

	.mb-frame.filled {
		border: 2.5px solid #b8e07a;
		background: #274a45;
		box-shadow:
			0 0 0 3px rgba(184, 224, 122, 0.5),
			0 0 1rem rgba(255, 214, 110, 0.85),
			0 0 1.5rem rgba(184, 224, 122, 0.5);
		animation: story-pop-in 460ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
	}

	.mb-frame-stars {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.mb-frame-star {
		position: absolute;
		font-style: normal;
		font-size: 0.82rem;
		line-height: 1;
		color: #ffe08a;
		text-shadow: 0 0 0.45rem rgba(255, 224, 138, 0.95);
		animation: mb-twinkle 1.25s ease-in-out infinite;
	}

	.mb-frame-star:nth-child(1) {
		left: -0.32rem;
		top: -0.62rem;
	}

	.mb-frame-star:nth-child(2) {
		right: -0.36rem;
		top: -0.5rem;
		animation-delay: -0.4s;
	}

	.mb-frame-star:nth-child(3) {
		left: 16%;
		bottom: -0.62rem;
		animation-delay: -0.8s;
	}

	.mb-stand-wood {
		border: 2px solid #1b1438;
		background: repeating-linear-gradient(90deg, #4b3a78 0 2.2rem, #3a2c64 2.2rem 2.3rem);
		box-shadow: 0 0.2rem 0 rgba(5, 3, 25, 0.4);
	}

	.mb-burst {
		left: 73%;
		top: 46%;
	}

	.mb-cards {
		position: relative;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: flex-end;
		gap: 0.9rem;
		width: 100%;
		padding: 0.72rem 0.6rem 0.78rem;
		border-radius: 1rem;
		background: rgba(14, 10, 46, 0.42);
		border: 1.5px dashed rgba(242, 198, 109, 0.35);
	}

	.mb-card {
		position: relative;
		width: 5.2rem;
		height: 5.2rem;
		border-radius: 0.95rem;
		border: 2.5px solid #f2c66d;
		background: linear-gradient(180deg, #fff8e6, #ffedc4);
		box-shadow:
			0 0 0.9rem rgba(255, 214, 110, 0.42),
			0 0.26rem 0 #6e5226;
	}

	.mb-card:nth-child(1) {
		rotate: -5deg;
		translate: 0 0.16rem;
	}

	.mb-card:nth-child(2) {
		rotate: 4deg;
		translate: 0 0.12rem;
	}

	.mb-card:nth-child(3) {
		rotate: 5deg;
		translate: 0 0.28rem;
	}

	.mb-card:nth-child(1):nth-last-child(3) {
		rotate: -6deg;
		translate: 0 0.5rem;
	}

	.mb-card:nth-child(2):nth-last-child(2) {
		rotate: 0deg;
		translate: 0 -0.12rem;
	}

	.mb-card:nth-child(3):nth-last-child(1) {
		rotate: 6deg;
		translate: 0 0.5rem;
	}

	.mb-card:hover:not(:disabled) {
		translate: 0 -0.14rem;
	}

	/* ── C — Bunny's library card-alley ────────────────────────────────────── */
	.lc-stage {
		min-height: 33rem;
		padding: 1.1rem 0.9rem 0.9rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;
		gap: 0.7rem;
		border: 2.5px solid #8a5a34;
		background: linear-gradient(180deg, #f3d8b0 0%, #e8c190 40%, #d9a86e 100%);
	}

	.lc-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 0;
	}

	.lc-wall {
		position: absolute;
		inset: 0;
		background:
			repeating-linear-gradient(90deg, rgba(122, 74, 38, 0.14) 0 1.5px, transparent 1.5px 3.1rem),
			linear-gradient(180deg, #ecc999 0%, #dba96f 55%, #c9945c 100%);
	}

	.lc-shelf {
		position: absolute;
		right: 0.85rem;
		top: 0.75rem;
		width: 8.4rem;
		height: 10.4rem;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		padding: 0.5rem 0.6rem 0.3rem;
		border: 3px solid #5a3418;
		border-radius: 0.5rem 0.5rem 0.25rem 0.25rem;
		background: linear-gradient(180deg, #7a4a24, #5e3618);
		box-shadow:
			0 0.35rem 0 rgba(60, 32, 10, 0.35),
			inset 0 0 0 2px rgba(255, 220, 160, 0.12);
	}

	.lc-shelf-row {
		display: flex;
		align-items: flex-end;
		gap: 0.12rem;
		height: 2.75rem;
		padding: 0 0.2rem 0.22rem;
		border-bottom: 0.36rem solid #8f5a2c;
		box-shadow: 0 0.12rem 0 rgba(30, 16, 6, 0.4);
	}

	.lc-spine {
		display: block;
		flex: none;
		width: 0.58rem;
		height: var(--sh, 2rem);
		background: var(--sc, #8a3b34);
		border-radius: 0.14rem 0.14rem 0 0;
		border: 1.2px solid rgba(40, 22, 10, 0.45);
		box-shadow: inset -0.12rem 0 0 rgba(255, 255, 255, 0.18);
	}

	.lc-ladder {
		position: absolute;
		right: 8.5rem;
		top: 1.05rem;
		width: 2.3rem;
		height: 10.3rem;
		border-left: 0.3rem solid #b97c44;
		border-right: 0.3rem solid #b97c44;
		border-radius: 0.2rem;
		background: repeating-linear-gradient(180deg, transparent 0 1.05rem, #b97c44 1.05rem 1.3rem);
		transform: rotate(17deg);
		transform-origin: 50% 100%;
		box-shadow:
			inset 0 0.18rem 0 #b97c44,
			0 0.2rem 0.35rem rgba(60, 32, 10, 0.25);
	}

	.lc-table {
		position: absolute;
		left: 0.8rem;
		top: 6.2rem;
		width: 6.4rem;
		height: 4.9rem;
	}

	.lc-table-top {
		position: absolute;
		left: 0;
		bottom: 0.9rem;
		width: 100%;
		height: 0.6rem;
		border-radius: 0.3rem;
		border: 2px solid #5a3418;
		background: linear-gradient(#b97c44, #8f5a2c);
	}

	.lc-table-leg {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.55rem;
		height: 1rem;
		transform: translateX(-50%);
		background: #7a4a24;
		border-radius: 0 0 0.2rem 0.2rem;
		border: 2px solid #4a2a12;
		border-top: 0;
	}

	.lc-bankers {
		position: absolute;
		left: 50%;
		bottom: 1.45rem;
		width: 3.2rem;
		height: 3.3rem;
		transform: translateX(-50%);
		display: block;
	}

	.lc-bankers-glow {
		position: absolute;
		left: 50%;
		top: 58%;
		width: 4.8rem;
		height: 3.6rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(
			ellipse at center,
			rgba(255, 225, 140, 0.8) 0,
			rgba(190, 230, 140, 0.28) 45%,
			rgba(190, 230, 140, 0) 72%
		);
		animation: lc-lamp-glow 3.2s ease-in-out infinite;
	}

	.lc-bankers-shade {
		position: absolute;
		left: 50%;
		top: 0.45rem;
		width: 2.9rem;
		height: 1.25rem;
		transform: translateX(-50%);
		border: 2px solid #14502f;
		border-radius: 1.4rem 1.4rem 0.3rem 0.3rem;
		background: linear-gradient(180deg, #4fae6e 0%, #2c8a52 55%, #1c6b3f 100%);
		box-shadow: inset 0 0.25rem 0.2rem rgba(255, 255, 255, 0.28);
		z-index: 1;
	}

	.lc-bankers-shade::after {
		content: '';
		position: absolute;
		left: 12%;
		right: 12%;
		bottom: -0.32rem;
		height: 0.28rem;
		border-radius: 999px;
		background: #ffe08a;
		box-shadow: 0 0 0.6rem #ffd66e;
	}

	.lc-bankers-stem {
		position: absolute;
		left: 50%;
		top: 1.6rem;
		width: 0.32rem;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 0.15rem;
		background: linear-gradient(90deg, #d9b25a, #a87a2c);
	}

	.lc-bankers-base {
		position: absolute;
		left: 50%;
		bottom: 0.02rem;
		width: 1.7rem;
		height: 0.5rem;
		transform: translateX(-50%);
		border-radius: 50% / 60%;
		background: linear-gradient(#d9b25a, #9a6f26);
		border: 1.5px solid #6e4f1c;
	}

	.lc-stack {
		position: absolute;
		right: 0.9rem;
		bottom: 7.6rem;
		width: 3.4rem;
		height: 2.1rem;
	}

	.lc-stack i {
		position: absolute;
		display: block;
		height: 0.62rem;
		border-radius: 0.16rem;
		border: 2px solid #5a3418;
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.18);
	}

	.lc-stack i:nth-child(1) {
		left: 0;
		bottom: 0;
		width: 100%;
		background: #b9543f;
	}

	.lc-stack i:nth-child(2) {
		left: 0.28rem;
		bottom: 0.64rem;
		width: 84%;
		background: #3f7f8a;
	}

	.lc-stack i:nth-child(3) {
		left: 0.1rem;
		bottom: 1.28rem;
		width: 90%;
		background: #d4a03c;
	}

	.lc-plant {
		position: absolute;
		right: 0.7rem;
		top: 11.7rem;
		width: 3rem;
		height: 4rem;
	}

	.lc-plant .lc-leaf {
		width: 1.15rem;
		height: 2.1rem;
	}

	.lc-plant .lc-leaf.l1 {
		left: 0.85rem;
		bottom: 1.1rem;
	}

	.lc-plant .lc-leaf.l2 {
		left: 0.98rem;
		bottom: 1.2rem;
	}

	.lc-plant .lc-leaf.l3 {
		left: 1.08rem;
		bottom: 1.05rem;
	}

	.lc-pot {
		left: 0.5rem;
		width: 1.9rem;
		height: 1.5rem;
	}

	.lc-rug {
		position: absolute;
		left: 50%;
		bottom: 0.2rem;
		width: 92%;
		height: 6.6rem;
		transform: translateX(-50%);
		border-radius: 50%;
		border: 3px solid #8a3d2e;
		background-color: #b9553f;
		background-image:
			repeating-linear-gradient(
				45deg,
				rgba(255, 224, 170, 0.3) 0 0.42rem,
				transparent 0.42rem 0.95rem
			),
			repeating-linear-gradient(
				-45deg,
				rgba(255, 224, 170, 0.22) 0 0.42rem,
				transparent 0.42rem 0.95rem
			);
		box-shadow: inset 0 0 0 0.28rem rgba(255, 224, 170, 0.25);
	}

	.lc-nook {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.25rem;
		width: 100%;
		flex: 1;
		padding-top: 0.35rem;
	}

	.lc-chair-wrap {
		position: relative;
		flex: none;
		width: 4.9rem;
		height: 5.9rem;
		margin-bottom: 0.1rem;
	}

	.lc-armchair {
		position: absolute;
		left: 0;
		bottom: 0;
		width: 4.9rem;
		height: 4.9rem;
		display: block;
		z-index: 0;
	}

	.lc-chair-back {
		position: absolute;
		left: 50%;
		bottom: 1.1rem;
		width: 3.9rem;
		height: 3.4rem;
		transform: translateX(-50%);
		border-radius: 1.5rem 1.5rem 0.5rem 0.5rem;
		border: 2.5px solid #5f2a22;
		background: linear-gradient(180deg, #b0554a, #8f3f36);
		box-shadow: inset 0 0.35rem 0 rgba(255, 220, 190, 0.18);
	}

	.lc-chair-seat {
		position: absolute;
		left: 0;
		bottom: 0.45rem;
		width: 100%;
		height: 1.3rem;
		border-radius: 0.55rem;
		border: 2.5px solid #5f2a22;
		background: linear-gradient(180deg, #c2685a, #96453a);
	}

	.lc-chair-arm {
		position: absolute;
		bottom: 1.2rem;
		width: 0.85rem;
		height: 1.9rem;
		border-radius: 0.45rem;
		border: 2.5px solid #5f2a22;
		background: linear-gradient(180deg, #b0554a, #8f3f36);
	}

	.lc-chair-arm.l {
		left: 0;
	}

	.lc-chair-arm.r {
		right: 0;
	}

	.lc-bunny {
		position: absolute;
		left: 50%;
		bottom: 0.35rem;
		width: 3.4rem;
		height: 4.2rem;
		margin-left: -1.7rem;
		z-index: 2;
	}

	.lc-bunny-art {
		position: absolute;
		left: 0;
		top: 0;
		width: 3.4rem;
		height: 3.4rem;
	}

	.lc-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.lc-glasses {
		position: absolute;
		left: 0;
		top: 0;
		width: 3.4rem;
		height: 3.4rem;
		pointer-events: none;
		z-index: 3;
	}

	.lc-glasses .lens {
		position: absolute;
		top: 50%;
		width: 22%;
		height: 22%;
		border: 2.5px solid #3a2a22;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.18);
		box-shadow:
			inset 0 0 0.2rem rgba(255, 255, 255, 0.55),
			0 0 0 1.5px rgba(58, 42, 34, 0.16);
	}

	.lc-glasses .lens.l {
		left: 27.5%;
	}

	.lc-glasses .lens.r {
		left: 50.5%;
	}

	.lc-glasses .bridge {
		position: absolute;
		left: 47%;
		top: calc(50% + 10%);
		width: 6%;
		height: 2.5px;
		border-radius: 999px;
		background: #3a2a22;
	}

	.lc-podium {
		position: relative;
		flex: 1;
		max-width: 24rem;
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.lc-book {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-columns: minmax(0, 1fr) 0.38rem minmax(0, 1fr);
		width: 100%;
		height: 9.8rem;
		padding: 0.42rem;
		border-radius: 0.8rem;
		border: 3px solid #6e4320;
		background: linear-gradient(180deg, #b97c44, #8f5a2c);
		box-shadow:
			0 0.42rem 0 #5e3618,
			0 0.8rem 1.2rem rgba(60, 35, 15, 0.3);
	}

	.lc-book.good {
		box-shadow:
			0 0.42rem 0 #5e3618,
			0 0.8rem 1.2rem rgba(60, 35, 15, 0.3),
			0 0 0 3px rgba(95, 174, 98, 0.26);
	}

	.lc-lectern {
		position: relative;
		z-index: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 88%;
		margin-top: -0.36rem;
		pointer-events: none;
	}

	.lc-lectern-top {
		display: block;
		width: 100%;
		height: 0.7rem;
		border-radius: 0.3rem;
		border: 2px solid #5e3618;
		background: linear-gradient(#c98d4b, #a86e3c);
		box-shadow: 0 0.15rem 0 rgba(60, 35, 15, 0.28);
	}

	.lc-lectern-post {
		display: block;
		width: 1.2rem;
		height: 1.5rem;
		margin-top: -0.05rem;
		border: 2px solid #5e3618;
		border-top: 0;
		background: linear-gradient(90deg, #b9803f, #8a5a2c 55%, #7a4a24);
	}

	.lc-lectern-base {
		display: block;
		width: 5rem;
		height: 0.55rem;
		border-radius: 0.3rem;
		border: 2px solid #5e3618;
		background: linear-gradient(#b9803f, #8f5a2c);
	}

	.lc-burst {
		left: 72%;
		top: 42%;
	}

	.lc-cards {
		gap: 1.1rem;
		min-height: 6.4rem;
		align-items: center;
		padding: 0.5rem 0.5rem 0.6rem;
		background: transparent;
		border: 0;
		box-shadow: none;
	}

	.lc-card {
		position: relative;
		width: 5.2rem;
		height: 5.2rem;
		border-radius: 0.95rem;
		border: 2.5px solid #e2c293;
		box-shadow: 0 0.26rem 0 #b98d58;
		touch-action: none;
		cursor: grab;
		user-select: none;
	}

	.lc-card:nth-child(1) {
		rotate: -5deg;
		translate: 0 0.14rem;
	}

	.lc-card:nth-child(2) {
		rotate: 3deg;
		translate: 0 -0.12rem;
	}

	.lc-card:nth-child(3) {
		rotate: -2deg;
		translate: 0 0.26rem;
	}

	.lc-card:hover:not(:disabled) {
		translate: 0 -0.1rem;
	}

	.lc-card.dragging {
		cursor: grabbing;
	}

	.lc-card.dimmed {
		opacity: 0.32;
	}

	.lc-stage.dragging {
		cursor: grabbing;
	}

	.lc-ghost {
		position: fixed;
		z-index: 90;
		display: grid;
		place-items: center;
		width: 4.9rem;
		height: 4.9rem;
		padding: 0.4rem;
		border-radius: 0.95rem;
		border: 2.5px solid #f5a623;
		background: #fffdf7;
		box-shadow:
			0 0.7rem 1.3rem rgba(50, 28, 8, 0.38),
			0 0 0 3px rgba(245, 166, 35, 0.25);
		pointer-events: none;
		transform: translate(-50%, -50%) rotate(-6deg);
	}

	.lc-ghost-art {
		display: block;
		width: 100%;
		height: 100%;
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
	.rw-stage[data-phase='done'] {
		min-height: 0;
		padding: 0.4rem 0.4rem 0.6rem;
		display: block;
		background: transparent;
		border-color: transparent;
		box-shadow: none;
	}

	.proto-done {
		position: relative;
		text-align: center;
		padding: 0.85rem 0.4rem 0.9rem;
	}

	.rw-win-art {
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

	.rw-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.rw-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.rw-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.rw-win-stars span:nth-child(2) {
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
	@keyframes rw-spark-fly {
		0% {
			transform: translate(0, 0) scale(0.3) rotate(0deg);
			opacity: 0;
		}
		20% {
			opacity: 1;
		}
		100% {
			transform: translate(var(--dx), var(--dy)) scale(1) rotate(var(--rot));
			opacity: 0;
		}
	}

	@keyframes rw-pop {
		0% {
			transform: scale(0.4);
			opacity: 0;
		}
		70% {
			transform: scale(1.15);
			opacity: 1;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes rw-wobble {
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
			transform: translateX(-0.18rem) rotate(-2deg);
		}
	}

	@keyframes rw-good-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.08) translateY(-0.2rem);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes rw-hop {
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

	@keyframes rw-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.22rem) rotate(-3deg);
		}
		55% {
			transform: translateX(0.22rem) rotate(3deg);
		}
		80% {
			transform: translateX(-0.1rem);
		}
	}

	@keyframes rw-leaf-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes sm-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.08);
		}
	}

	@keyframes sm-rays-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes sm-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes sm-beam-breathe {
		0%,
		100% {
			opacity: 0.55;
		}
		50% {
			opacity: 0.95;
		}
	}

	@keyframes story-pointer-bob {
		0%,
		100% {
			transform: translate(0, 0) rotate(-8deg);
		}
		50% {
			transform: translate(-0.18rem, -0.22rem) rotate(4deg);
		}
	}

	@keyframes story-pop-in {
		0% {
			transform: scale(0.35) translateY(0.8rem) rotate(-6deg);
			opacity: 0;
		}
		70% {
			transform: scale(1.08) translateY(0) rotate(2deg);
			opacity: 1;
		}
		100% {
			transform: scale(1) rotate(0);
			opacity: 1;
		}
	}

	@keyframes story-word-glow {
		0% {
			text-shadow: 0 0 0 rgba(95, 174, 98, 0);
		}
		50% {
			text-shadow: 0 0 1.1rem rgba(95, 174, 98, 0.75);
		}
		100% {
			text-shadow: 0 0 0.65rem rgba(95, 174, 98, 0.6);
		}
	}

	@keyframes story-underline-glow {
		0% {
			box-shadow: 0 0 0 rgba(95, 174, 98, 0);
		}
		50% {
			box-shadow: 0 0 1rem rgba(95, 174, 98, 0.95);
		}
		100% {
			box-shadow: 0 0 0.7rem rgba(95, 174, 98, 0.8);
		}
	}

	@keyframes mb-twinkle {
		0%,
		100% {
			opacity: 1;
			scale: 1;
		}
		50% {
			opacity: 0.45;
			scale: 0.78;
		}
	}

	@keyframes mb-moon-breathe {
		0%,
		100% {
			opacity: 0.7;
			scale: 1;
		}
		50% {
			opacity: 1;
			scale: 1.12;
		}
	}

	@keyframes mb-lantern-flicker {
		0%,
		100% {
			opacity: 0.82;
			scale: 1;
		}
		35% {
			opacity: 0.95;
			scale: 1.04;
		}
		60% {
			opacity: 0.76;
			scale: 0.97;
		}
		80% {
			opacity: 0.9;
			scale: 1.02;
		}
	}

	@keyframes mb-flame {
		from {
			scale: 1 1;
			opacity: 0.85;
		}
		to {
			scale: 1.1 1.16;
			opacity: 1;
		}
	}

	@keyframes mb-halo-breathe {
		0%,
		100% {
			opacity: 0.66;
			scale: 1;
		}
		50% {
			opacity: 0.88;
			scale: 1.04;
		}
	}

	@keyframes mb-lantern-bright {
		from {
			opacity: 0.86;
			scale: 1;
		}
		to {
			opacity: 1.08;
			scale: 1.07;
		}
	}

	@keyframes mb-mobile-sway {
		0%,
		100% {
			transform: rotate(-3.5deg);
		}
		50% {
			transform: rotate(3.5deg);
		}
	}

	@keyframes mb-word-glow {
		0% {
			text-shadow: 0 0 0 rgba(255, 214, 110, 0);
		}
		50% {
			text-shadow:
				0 0 1.2rem rgba(255, 214, 110, 1),
				0 0 1.8rem rgba(184, 224, 122, 0.75);
		}
		100% {
			text-shadow:
				0 0 0.75rem rgba(255, 214, 110, 0.95),
				0 0 1.3rem rgba(184, 224, 122, 0.55);
		}
	}

	@keyframes lc-lamp-glow {
		0%,
		100% {
			opacity: 0.6;
			scale: 1;
		}
		50% {
			opacity: 1;
			scale: 1.06;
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
		.proto-shell {
			padding: 0.65rem 0.55rem 4.4rem;
		}
		.proto-tabs {
			grid-template-columns: minmax(0, 1fr);
		}
		.proto-banner {
			padding: 0.95rem 0.95rem;
		}
		.proto-banner h1 {
			font-size: 1.4rem;
		}
		.proto-play-card {
			padding: 0.8rem 0.6rem 0.65rem;
		}
		.proto-title {
			font-size: 1.5rem;
		}
		.proto-sub {
			font-size: 0.8rem;
		}
		.rw-helper {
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
		.sm-stage {
			min-height: 29.5rem;
			padding: 0.85rem 0.5rem 0.65rem;
			gap: 0.55rem;
		}
		.sm-window {
			left: 0.5rem;
			top: 0.55rem;
			width: 5.6rem;
			height: 4.4rem;
			border-width: 3px;
		}
		.sm-rays {
			right: -0.58rem;
			top: -0.58rem;
			width: 3.1rem;
			height: 3.1rem;
		}
		.sm-sun {
			top: 0.42rem;
			right: 0.62rem;
			width: 1.4rem;
			height: 1.4rem;
		}
		.sm-cloud.c1 {
			left: 0.4rem;
			top: 1.85rem;
			width: 1.8rem;
			height: 0.64rem;
		}
		.sm-cloud.c2 {
			right: 0.34rem;
			top: 3.05rem;
			width: 1.45rem;
			height: 0.54rem;
		}
		.sm-shelf {
			right: 0.5rem;
			top: 0.55rem;
			width: 5.4rem;
			height: 4.6rem;
			padding: 0 0.25rem 0.5rem;
			gap: 0.08rem;
		}
		.sm-shelf-book {
			width: 0.42rem;
			height: calc(var(--bh, 3rem) * 0.68);
		}
		.sm-shelf-board {
			height: 0.36rem;
		}
		.sm-plant {
			left: 0.55rem;
			bottom: 0.55rem;
			width: 2.4rem;
			height: 3.3rem;
		}
		.sm-leaf {
			width: 1rem;
			height: 1.9rem;
		}
		.sm-leaf.l1 {
			left: 0.65rem;
			bottom: 0.9rem;
		}
		.sm-leaf.l2 {
			left: 0.8rem;
			bottom: 1rem;
		}
		.sm-leaf.l3 {
			left: 0.85rem;
			bottom: 0.85rem;
		}
		.sm-pot {
			left: 0.4rem;
			width: 1.65rem;
			height: 1.3rem;
			border-width: 2px;
		}
		.sm-rug {
			height: 4.2rem;
		}
		.sm-nook {
			padding-top: 4.6rem;
			gap: 0.15rem;
		}
		.sm-bunny {
			width: 3.1rem;
			height: 4rem;
			margin-bottom: 0.1rem;
		}
		.sm-bunny-art {
			width: 3.1rem;
			height: 3.1rem;
		}
		.sm-bow {
			top: 2.3rem;
			width: 1.1rem;
			height: 0.6rem;
		}
		.sm-bow i {
			width: 0.52rem;
			height: 0.52rem;
			border-width: 1.2px;
		}
		.sm-bow::after {
			top: 0.13rem;
			width: 0.32rem;
			height: 0.32rem;
			border-width: 1px;
		}
		.sm-bunny-book {
			width: 2rem;
			height: 1.15rem;
			border-width: 1.5px;
		}
		.sm-book-stand {
			width: calc(100% - 2.9rem);
		}
		.sm-book-stand > .sm-book {
			height: 8.4rem;
			padding: 0.32rem;
			grid-template-columns: minmax(0, 1fr) 0.28rem minmax(0, 1fr);
			border-width: 2.5px;
		}
		.sm-page {
			padding: 0.3rem 0.22rem;
		}
		.sm-word {
			font-size: clamp(1.4rem, 7vw, 1.85rem);
		}
		.sm-pointer {
			right: 0.25rem;
			bottom: 0.22rem;
			font-size: 0.82rem;
		}
		.sm-frame-art {
			width: 3.2rem;
			height: 3.2rem;
		}
		.sm-frame-check {
			right: -0.35rem;
			top: -0.35rem;
			width: 1.25rem;
			height: 1.25rem;
			font-size: 0.7rem;
		}
		.sm-stand-wood {
			height: 0.55rem;
			width: 102%;
		}
		.sm-cards {
			gap: 0.5rem;
			padding: 0.45rem 0.4rem 0.5rem;
		}
		.sm-card {
			width: 4.6rem;
			height: 4.6rem;
			padding: 0.34rem;
		}

		/* B mobile */
		.mb-stage {
			min-height: 31rem;
			padding: 0.85rem 0.5rem 0.65rem;
			gap: 0.55rem;
		}
		.mb-window {
			left: 0.5rem;
			top: 0.55rem;
			width: 5.6rem;
			height: 4.3rem;
			border-width: 3px;
		}
		.mb-moon {
			right: 0.5rem;
			top: 0.5rem;
			width: 1.3rem;
			height: 1.3rem;
		}
		.mb-moon-glow {
			right: -0.15rem;
			top: -0.2rem;
			width: 2.4rem;
			height: 2.4rem;
		}
		.mb-star {
			min-width: 3px;
			min-height: 3px;
		}
		.mb-shelf {
			right: 0.5rem;
			top: 0.55rem;
			width: 5.4rem;
			height: 4.6rem;
			padding: 0 0.25rem 0.5rem;
			gap: 0.08rem;
		}
		.mb-shelf-book {
			width: 0.42rem;
			height: calc(var(--bh, 3rem) * 0.68);
		}
		.mb-shelf-board {
			height: 0.36rem;
		}
		.mb-mobile {
			width: 5rem;
			height: 4.1rem;
			margin-left: -2.5rem;
		}
		.mb-mobile-string.s1 {
			height: 1.45rem;
		}
		.mb-mobile-string.s2 {
			height: 2.25rem;
		}
		.mb-mobile-string.s3 {
			height: 1.1rem;
		}
		.mb-mobile-star {
			width: 0.8rem;
			height: 0.8rem;
		}
		.mb-mobile-star.p1 {
			left: calc(14% - 0.4rem);
			top: 1.6rem;
		}
		.mb-mobile-star.p2 {
			left: calc(50% - 0.5rem);
			top: 2.4rem;
			width: 1rem;
			height: 1rem;
		}
		.mb-mobile-star.p3 {
			left: calc(86% - 0.4rem);
			top: 1.25rem;
		}
		.mb-table {
			left: 0.5rem;
			top: 5.15rem;
			transform: scale(0.8);
			transform-origin: left top;
		}
		.mb-halo {
			left: 2.6rem;
			top: 6.3rem;
			width: 11rem;
			height: 11rem;
			margin: -5.5rem 0 0 -5.5rem;
		}
		.mb-rug {
			height: 4.2rem;
		}
		.mb-nook {
			padding-top: 7.4rem;
			gap: 0.15rem;
		}
		.mb-bunny {
			width: 3.2rem;
			height: 4.25rem;
			margin-bottom: 0.1rem;
		}
		.mb-bunny-art {
			width: 3.2rem;
			height: 3.2rem;
		}
		.mb-nightcap {
			top: -0.18rem;
			width: 2.25rem;
			height: 1.8rem;
		}
		.mb-nightcap::after {
			height: 0.32rem;
		}
		.mb-nightcap-pom {
			top: -0.42rem;
			width: 0.56rem;
			height: 0.56rem;
			border-width: 1.5px;
		}
		.mb-blanket {
			width: 3.1rem;
			height: 1.35rem;
			border-width: 1.5px;
			border-radius: 0.65rem 0.65rem 0.32rem 0.32rem;
			background: repeating-linear-gradient(
				90deg,
				#7d9bea 0 0.36rem,
				#a9c0f5 0.36rem 0.52rem,
				#f5d78a 0.52rem 0.68rem
			);
		}
		.mb-book-stand {
			width: calc(100% - 2.9rem);
		}
		.mb-book-stand > .mb-book {
			height: 8.4rem;
			padding: 0.32rem;
			grid-template-columns: minmax(0, 1fr) 0.28rem minmax(0, 1fr);
			border-width: 2.5px;
		}
		.mb-page {
			padding: 0.3rem 0.22rem;
		}
		.mb-word {
			font-size: clamp(1.4rem, 7vw, 1.85rem);
		}
		.mb-pointer {
			right: 0.22rem;
			bottom: 0.2rem;
			font-size: 0.82rem;
		}
		.mb-frame-art {
			width: 3.2rem;
			height: 3.2rem;
		}
		.mb-frame-check {
			right: -0.35rem;
			top: -0.35rem;
			width: 1.25rem;
			height: 1.25rem;
			font-size: 0.7rem;
		}
		.mb-stand-wood {
			height: 0.55rem;
			width: 102%;
		}
		.mb-cards {
			gap: 0.55rem;
			padding: 0.55rem 0.35rem 0.6rem;
		}
		.mb-card {
			width: 4.6rem;
			height: 4.6rem;
			padding: 0.34rem;
		}
		.mb-card:nth-child(1) {
			rotate: -4deg;
			translate: 0 0.1rem;
		}
		.mb-card:nth-child(2) {
			rotate: 4deg;
			translate: 0 0.1rem;
		}
		.mb-card:nth-child(3) {
			rotate: 4deg;
			translate: 0 0.2rem;
		}
		.mb-card:nth-child(1):nth-last-child(3) {
			rotate: -5deg;
			translate: 0 0.34rem;
		}
		.mb-card:nth-child(2):nth-last-child(2) {
			rotate: 0deg;
			translate: 0 -0.08rem;
		}
		.mb-card:nth-child(3):nth-last-child(1) {
			rotate: 5deg;
			translate: 0 0.34rem;
		}

		/* C mobile */
		.lc-stage {
			min-height: 32rem;
			padding: 0.85rem 0.5rem 0.65rem;
			gap: 0.5rem;
		}
		.lc-shelf {
			right: 0.5rem;
			top: 0.5rem;
			width: 5.4rem;
			height: 6.4rem;
			padding: 0.28rem 0.3rem 0.2rem;
			border-width: 2.5px;
		}
		.lc-shelf-row {
			height: 1.72rem;
			gap: 0.06rem;
			padding: 0 0.08rem 0.14rem;
			border-bottom-width: 0.22rem;
		}
		.lc-spine {
			width: 0.34rem;
			height: calc(var(--sh, 2rem) * 0.62);
			border-width: 1px;
		}
		.lc-ladder {
			right: 5.2rem;
			top: 0.55rem;
			width: 1.35rem;
			height: 5.9rem;
			border-left-width: 0.2rem;
			border-right-width: 0.2rem;
			background: repeating-linear-gradient(180deg, transparent 0 0.62rem, #b97c44 0.62rem 0.8rem);
			transform: rotate(16deg);
		}
		.lc-table {
			left: 0.5rem;
			top: 4.35rem;
			transform: scale(0.68);
			transform-origin: left top;
		}
		.lc-stack,
		.lc-plant {
			display: none;
		}
		.lc-rug {
			height: 5.2rem;
		}
		.lc-nook {
			padding-top: 0.2rem;
			gap: 0.1rem;
		}
		.lc-chair-wrap {
			width: 4rem;
			height: 5rem;
			margin-bottom: 0.05rem;
		}
		.lc-armchair {
			width: 4rem;
			height: 4.2rem;
		}
		.lc-chair-back {
			bottom: 1rem;
			width: 3.2rem;
			height: 2.9rem;
			border-width: 2px;
			border-radius: 1.2rem 1.2rem 0.4rem 0.4rem;
		}
		.lc-chair-seat {
			bottom: 0.35rem;
			height: 1.1rem;
			border-width: 2px;
			border-radius: 0.45rem;
		}
		.lc-chair-arm {
			bottom: 1.05rem;
			width: 0.7rem;
			height: 1.6rem;
			border-width: 2px;
		}
		.lc-bunny {
			bottom: 0.3rem;
			width: 2.9rem;
			height: 3.7rem;
			margin-left: -1.45rem;
		}
		.lc-bunny-art,
		.lc-glasses {
			width: 2.9rem;
			height: 2.9rem;
		}
		.lc-glasses .lens {
			border-width: 2px;
		}
		.lc-podium {
			max-width: none;
		}
		.lc-book {
			height: 8.4rem;
			padding: 0.32rem;
			grid-template-columns: minmax(0, 1fr) 0.28rem minmax(0, 1fr);
			border-width: 2.5px;
		}
		.lc-page {
			padding: 0.3rem 0.22rem;
		}
		.lc-word {
			font-size: clamp(1.4rem, 7.2vw, 1.85rem);
		}
		.sm-word.long,
		.mb-word.long,
		.lc-word.long {
			font-size: clamp(1.2rem, 5.6vw, 1.5rem);
		}
		.lc-frame-art {
			width: 3.2rem;
			height: 3.2rem;
		}
		.lc-frame-check {
			right: -0.35rem;
			top: -0.35rem;
			width: 1.25rem;
			height: 1.25rem;
			font-size: 0.7rem;
		}
		.lc-lectern-top {
			height: 0.55rem;
		}
		.lc-lectern-post {
			height: 1.1rem;
			width: 1rem;
		}
		.lc-lectern-base {
			width: 4rem;
			height: 0.45rem;
		}
		.lc-cards {
			gap: 0.75rem;
			min-height: 5.5rem;
			padding: 0.35rem 0.3rem 0.45rem;
		}
		.lc-card {
			width: 4.5rem;
			height: 4.5rem;
			padding: 0.34rem;
		}
		.lc-card:nth-child(1) {
			rotate: -4deg;
			translate: 0 0.1rem;
		}
		.lc-card:nth-child(2) {
			rotate: 3deg;
			translate: 0 -0.08rem;
		}
		.lc-card:nth-child(3) {
			rotate: -2deg;
			translate: 0 0.18rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.rw-pip,
		.rw-helper,
		.feedback,
		.rw-opt,
		.rw-tile,
		.sm-sun,
		.sm-rays,
		.sm-cloud,
		.sm-sunbeam,
		.sm-leaf,
		.sm-pointer,
		.sm-bunny,
		.sm-book,
		.sm-frame,
		.sm-frame-check,
		.sm-word,
		.sm-underline,
		.mb-star,
		.mb-moon-glow,
		.mb-moon,
		.mb-halo,
		.mb-lantern-glow,
		.mb-lantern-body b,
		.mb-mobile,
		.mb-mobile-star,
		.mb-pointer,
		.mb-bunny,
		.mb-book,
		.mb-frame,
		.mb-frame-check,
		.mb-frame-star,
		.mb-word,
		.mb-underline,
		.lc-leaf,
		.lc-lamp-glow,
		.lc-bankers-glow,
		.lc-bunny,
		.lc-book,
		.lc-frame,
		.lc-frame-check,
		.lc-word,
		.lc-underline,
		.lc-card,
		.lc-ghost,
		.rw-spark {
			animation: none !important;
			transition: none !important;
		}
		.rw-burst {
			display: none;
		}
	}
</style>
