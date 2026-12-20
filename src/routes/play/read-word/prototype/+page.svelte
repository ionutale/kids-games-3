<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Read the word redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards,
	 * using the existing shared art (FruitArt fruit.* stickers, ShapeArt red
	 * shapes and BunnyFace feelings + bunny buddy):
	 *   A Storybook nook — open storybook with the target word on the left page and a dashed
	 *     picture frame on the right; tap the matching picture card and its art pops into the frame.
	 *   B Label the market crates — drag the wooden word tag onto the matching picture crate
	 *     (or just tap the crate); the label snaps onto the crate with a green ✓ sticker.
	 *   C Word-bot scanner — a boxy word-bot shows the word on its body screen behind a conveyor
	 *     belt of picture tiles; tap the matching tile and the bot scans it with a sweeping beam.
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
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		equationFor,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/read-word-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import ShapeArt from '#lib/components/ShapeArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const SCAN_MS = 420;
	const DRAG_THRESHOLD = 8;
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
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

	const range = (n: number) => Array.from({ length: n }, (_, i) => i);

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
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

	// ── Shared round state (all three mechanics share the four demo boards) ──
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrong = $state<string | null>(null);
	let right = $state<string | null>(null);
	let misses = $state(0);
	/** A: picture popped into the page frame. B: label placed on the crate. */
	let placed = $state(false);
	/** C: scanner beam finished and the tile/bot turned green. */
	let scanned = $state(false);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const targetWord = $derived(wordFor(current.kind, current.answer));
	const optionWord = (option: string) => wordFor(current.kind, option);

	const boardSummary = DEMO_BOARDS.map(
		(b) =>
			`Board ${b.id} Level ${b.level} · ${b.kind}${b.level === 10 ? ' (tight)' : ''} · answer ${b.answer} → options ${b.options.join(', ')}`
	).join('; ');

	function burstLeft(count: number, option: string | null): number {
		const index = Math.max(0, current.options.indexOf(option ?? current.answer));
		return ((index + 0.5) / Math.max(1, count)) * 100;
	}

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

	// ── B drag state ────────────────────────────────────────────────────────
	interface DragState {
		x: number;
		y: number;
		hot: string | null;
	}
	let drag = $state<DragState | null>(null);
	let pendingDrag: { pointerId: number; startX: number; startY: number } | null = null;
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
		scanned = false;
	}

	function attempt(option: string): void {
		if (!alive || done || feedback !== null) return;
		if (option === current.answer) {
			wrong = null;
			right = option;
			feedback = 'correct';
			if (iteration === 'A' || iteration === 'B') placed = true;
			if (iteration === 'C') {
				scanned = false;
				timers.later(SCAN_MS, () => {
					scanned = true;
				});
			}
			timers.later(ADVANCE_MS, () => {
				pips = pips.map((filled, index) => (index === board ? true : filled));
				feedback = null;
				right = null;
				wrong = null;
				placed = false;
				scanned = false;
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
			scanned = false;
			misses += 1;
			timers.later(WRONG_MS, () => {
				feedback = null;
				wrong = null;
			});
		}
	}

	function dragTargetAt(x: number, y: number): string | null {
		if (typeof document === 'undefined') return null;
		const el = document.elementFromPoint(x, y);
		const crate = el?.closest<HTMLElement>('.rw-crate[data-option]');
		if (!crate) return null;
		const option = crate.getAttribute('data-option');
		return option && current.options.includes(option) ? option : null;
	}

	function onTagPointerDown(event: PointerEvent): void {
		if (iteration !== 'B' || done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (pendingDrag || drag) return;
		pendingDrag = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY };
	}

	function onWindowPointerMove(event: PointerEvent): void {
		if (iteration !== 'B' || done || feedback !== null) {
			if (drag) cancelDrag();
			return;
		}
		if (pendingDrag && !drag) {
			if (event.pointerId !== pendingDrag.pointerId) return;
			const dx = event.clientX - pendingDrag.startX;
			const dy = event.clientY - pendingDrag.startY;
			if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
			drag = {
				x: event.clientX,
				y: event.clientY,
				hot: dragTargetAt(event.clientX, event.clientY)
			};
			return;
		}
		if (!drag) return;
		if (pendingDrag && event.pointerId !== pendingDrag.pointerId) return;
		drag = {
			x: event.clientX,
			y: event.clientY,
			hot: dragTargetAt(event.clientX, event.clientY)
		};
	}

	function onWindowPointerUp(event: PointerEvent): void {
		if (pendingDrag && !drag) {
			if (event.pointerId === pendingDrag.pointerId) pendingDrag = null;
			return;
		}
		if (!drag) return;
		const hot = dragTargetAt(event.clientX, event.clientY);
		cancelDrag();
		dragJustEnded = true;
		timers.later(180, () => {
			dragJustEnded = false;
		});
		if (iteration !== 'B' || done || feedback !== null) return;
		if (hot !== null) attempt(hot);
	}

	function onWindowPointerCancel(): void {
		cancelDrag();
	}

	function onCrateClick(option: string): void {
		if (iteration !== 'B' || dragJustEnded) return;
		attempt(option);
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
		if (correct) {
			if (iteration === 'A') return 'Yes! The picture popped into the storybook.';
			if (iteration === 'B') return 'Yes! The word label found its crate.';
			return scanned ? 'Yes! The word-bot scanned the match.' : 'Scanning the picture on the belt…';
		}
		if (wrongActive) {
			if (iteration === 'A') return 'Look at the word in the storybook and try another picture.';
			if (iteration === 'B') return 'That crate does not match. Try another picture.';
			return 'Beep! That picture does not match. Try another tile.';
		}
		if (iteration === 'A')
			return 'Read the word in the storybook, then tap the picture card that matches it.';
		if (iteration === 'B')
			return 'Drag the word tag onto the matching picture crate — or just tap the crate.';
		return 'Read the word on the word-bot screen, then tap the matching picture tile on the belt.';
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

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done rw-done" data-mechanic={cfg.key}>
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
	<title>Lumi — Read the word redesign round 1 (3 mechanics)</title>
</svelte:head>

<div class="proto-shell">
	<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Read the word — mechanics</h1>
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
			apple must sit beside pear. In every mechanic the big target word is localized exactly like the
			real page: fruit from
			<code>WORDS[locale]</code> (apple → {wordFor('fruit', 'apple')}), shape and feeling from the
			shared capitalized <code>shape_*</code> / <code>emotion_*</code> messages (star →
			{wordFor('shape', 'star')}, happy → {wordFor('feeling', 'happy')}).
			<strong>A Storybook nook</strong>
			— a cozy sunlit reading nook with a window, sun, clouds, a bookshelf of colorful books, a potted
			plant and a braided rug; an open big storybook on a wooden stand shows the target word on the left
			page (with a small pointing star) and an empty dashed picture frame on the right page. The child
			reads the word and taps the picture card that matches: the art pops into the page frame with a green
			ring, the word glows green, six sparks fly and the bunny reading buddy hops.
			<strong>B Label the market crates</strong>
			— a sunny farmers-market table with a hanging FARM MARKET sign, bunting, hills, wooden picture crates
			(each showing one option's picture with a small produce tag string) and the bunny shopkeeper. The
			target word is printed on a chunky wooden label tag on a clipboard; the child drags the label tag
			onto the matching picture crate (a fixed rotated ghost follows the pointer, the source dims, a honey-hot
			ring marks the hovered crate, and a calm drop-away cancels with no penalty after an 8 px threshold)
			— or simply taps a crate. Right: the label snaps onto the crate with a green ✓ sticker, the crate
			hops with a sparkle and the word tag glows green. Wrong: the crate and tag wobble coral and the
			label springs back to the clipboard.
			<strong>C Word-bot scanner</strong>
			— a toy reading factory with a friendly boxy CSS word-bot (screen face, blinking antenna, arms and
			a body screen showing the target word in big type) behind a conveyor belt carrying the picture tiles.
			The child taps the matching tile: the conveyor locks, a scanner beam sweeps over the chosen tile,
			the tile lifts with a honey ring and greens, the bot screen turns green and the bot celebrates with
			arms up and a fast-blinking antenna; a wrong tile wobbles coral and the bot screen flashes surprised
			coral with a shake. Every right answer gives localized <code>correctTap</code>
			“{m.correctTap()}”, 6 sparks, a green helper, a 1040 ms honey-pip hold and then the pip fills
			and advances; every wrong answer gives localized <code>tryAgain</code> “{m.tryAgain()}” with a
			coral wobble and a 900 ms lock on the options (no fail state, misses counted). The 4th board
			win shows three stars, realistic apple + watermelon art in a dashed wooden frame, Confetti and
			Play again. Shared art only: existing <code>FruitArt</code>
			fruit stickers, <code>ShapeArt</code> red shapes and <code>BunnyFace</code> feelings plus the bunny
			buddy — no new art keys, stickers or messages.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Read the word round 1 mechanics">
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
				<!-- ── A — Storybook nook ──────────────────────────────────────── -->
				<div
					class="rw-stage sb-stage"
					data-mechanic="A"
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
						<div class="sb-scene" aria-hidden="true">
							<span class="sb-window">
								<span class="sb-sun"></span>
								<span class="sb-cloud c1"></span>
								<span class="sb-cloud c2"></span>
							</span>
							<span class="sb-shelf">
								{#each BOOKS as book, i (i)}
									<i
										class="sb-shelf-book"
										style={`--bh:${book.h}; --bc:${book.c}; --tilt:${book.t};`}
									></i>
								{/each}
								<span class="sb-shelf-board"></span>
							</span>
							<span class="sb-plant">
								<i class="sb-leaf l1"></i><i class="sb-leaf l2"></i><i class="sb-leaf l3"></i>
								<i class="sb-pot"></i>
							</span>
							<span class="sb-rug"></span>
						</div>
						<div class="sb-nook">
							<div class="sb-bunny" class:hop={correct} class:oops={wrongActive} aria-hidden="true">
								<span class="sb-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
								<span class="sb-bunny-book"></span>
							</div>
							<div class="sb-book-stand">
								<div class="sb-book" class:good={correct}>
									<span class="sb-page left">
										<span class="sb-word" class:glow={correct} data-word>{targetWord}</span>
										<span class="sb-pointer" aria-hidden="true">★</span>
									</span>
									<span class="sb-spine" aria-hidden="true"></span>
									<span class="sb-page right">
										{#if placed}
											<span class="sb-frame filled good" data-page-picture>
												<span class="sb-frame-art">
													{@render picture(current.kind, current.answer, board, true)}
												</span>
												<span class="sb-frame-check" aria-hidden="true">✓</span>
											</span>
										{:else}
											<span class="sb-frame empty" aria-hidden="true"></span>
										{/if}
									</span>
								</div>
								<span class="sb-stand-wood" aria-hidden="true"></span>
								{#if correct}
									{@render sparks('sb-burst', 73, 46)}
								{/if}
							</div>
						</div>
						<div class="sb-cards" role="group" aria-label={targetWord}>
							{#each current.options as option, index (option)}
								<button
									type="button"
									class="rw-tile sb-card mc-opt rw-opt"
									class:good={correct && right === option}
									class:wrong={wrongActive && wrong === option}
									data-option={option}
									disabled={feedback !== null}
									aria-label={optionWord(option)}
									onclick={() => attempt(option)}
								>
									<span class="sb-card-art">
										{@render picture(current.kind, option, index, correct && right === option)}
									</span>
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Label the market crates ────────────────────────────── -->
				<div
					class="rw-stage lc-stage"
					class:dragging={drag !== null}
					data-mechanic="B"
					data-board={board + 1}
					data-kind={current.kind}
					data-answer={current.answer}
					data-answer-word={targetWord}
					data-phase={done ? 'done' : 'answer'}
					data-feedback={feedback ?? ''}
					data-label-placed={placed ? 'true' : 'false'}
					data-dragging={drag !== null ? 'true' : 'false'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="lc-scene" aria-hidden="true">
							<span class="lc-sun"></span>
							<span class="lc-cloud c1"></span>
							<span class="lc-cloud c2"></span>
							<span class="lc-bunting">
								{#each range(12) as i (i)}<i style={`--f:${i % 3}`}></i>{/each}
							</span>
							<span class="lc-sign">FARM MARKET</span>
							<span class="lc-hill h1"></span>
							<span class="lc-hill h2"></span>
							<span class="lc-table"></span>
						</div>
						<div class="lc-top">
							<div class="lc-clipboard" class:active={placed || drag !== null}>
								<span class="lc-clip" aria-hidden="true"></span>
								<span class="lc-paper">
									{#if !placed}
										<!-- svelte-ignore a11y_no_static_element_interactions -->
										<span
											class="rw-tag lc-tag"
											class:dragging={drag !== null}
											class:dimmed={drag !== null}
											class:wrong={wrongActive}
											data-label-tag
											role="img"
											aria-label={`Word tag: ${targetWord}. Drag it onto the matching picture crate, or tap a crate.`}
											onpointerdown={onTagPointerDown}
										>
											<span class="lc-tag-hole" aria-hidden="true"></span>
											<b class="lc-tag-word" data-word>{targetWord}</b>
										</span>
									{:else}
										<span class="lc-tag-space" aria-hidden="true">Label placed!</span>
									{/if}
								</span>
								<span class="lc-clip-caption" aria-hidden="true">produce tag</span>
							</div>
							<div class="lc-bunny" class:hop={correct} class:oops={wrongActive} aria-hidden="true">
								<span class="lc-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
								<span class="lc-apron"><i></i></span>
							</div>
						</div>
						<div class="lc-crates" role="group" aria-label={targetWord}>
							{#each current.options as option, index (option)}
								<button
									type="button"
									class="rw-crate mc-opt rw-opt"
									class:good={correct && right === option}
									class:wrong={wrongActive && wrong === option}
									class:hot={drag?.hot === option}
									data-option={option}
									disabled={feedback !== null}
									aria-label={optionWord(option)}
									onclick={() => onCrateClick(option)}
								>
									<span class="lc-string" aria-hidden="true"><i></i></span>
									<span class="lc-crate-inner">
										<span class="lc-crate-art">
											{@render picture(current.kind, option, index, correct && right === option)}
										</span>
									</span>
									{#if correct && right === option && placed}
										<span class="lc-sticker" aria-hidden="true">✓</span>
										<span class="rw-tag lc-placed-tag" data-placed-tag aria-hidden="true">
											<span class="lc-tag-hole"></span>
											<b class="lc-tag-word">{targetWord}</b>
										</span>
									{/if}
								</button>
							{/each}
							{#if correct}
								{@render sparks('lc-burst', burstLeft(current.options.length, right), 52)}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Word-bot scanner ───────────────────────────────────── -->
				<div
					class="rw-stage ws-stage"
					class:scanning={correct}
					data-mechanic="C"
					data-board={board + 1}
					data-kind={current.kind}
					data-answer={current.answer}
					data-answer-word={targetWord}
					data-phase={done ? 'done' : correct ? 'scanning' : 'answer'}
					data-feedback={feedback ?? ''}
					data-scanned={scanned ? 'true' : 'false'}
					data-bot-state={done
						? 'idle'
						: correct
							? scanned
								? 'green'
								: 'scanning'
							: wrongActive
								? 'oops'
								: 'idle'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ws-scene" aria-hidden="true">
							<span class="ws-wall"></span>
							<span class="ws-lamp l1"></span>
							<span class="ws-lamp l2"></span>
							<span class="ws-lamp l3"></span>
							<span class="ws-pipe p1"></span>
							<span class="ws-pipe p2"></span>
							<span class="ws-gear g1">⚙</span>
							<span class="ws-gear g2">⚙</span>
						</div>
						<div class="ws-factory">
							<div
								class="ws-bot"
								class:scanning={correct && !scanned}
								class:green={correct && scanned}
								class:oops={wrongActive}
							>
								<span class="ws-antenna" aria-hidden="true"><i class="ws-antenna-tip"></i></span>
								<div class="ws-bot-head" aria-hidden="true">
									<span class="ws-ear l"></span><span class="ws-ear r"></span>
									<span class="ws-bot-face">
										<i class="ws-eye l"></i><i class="ws-eye r"></i>
										<i class="ws-mouth"></i>
									</span>
								</div>
								<div class="ws-bot-body">
									<span class="ws-arm l" aria-hidden="true"></span>
									<span class="ws-arm r" aria-hidden="true"></span>
									<div class="ws-screen" data-bot-screen>
										<span class="ws-screen-line" aria-hidden="true"></span>
										<span class="ws-word" data-word>{targetWord}</span>
										<span class="ws-screen-line" aria-hidden="true"></span>
									</div>
									<span class="ws-dots" aria-hidden="true"><i></i><i></i><i></i></span>
								</div>
							</div>
							<div class="ws-conveyor" class:paused={correct}>
								<div class="ws-tiles" role="group" aria-label={targetWord}>
									{#each current.options as option, index (option)}
										<button
											type="button"
											class="rw-tile ws-tile mc-opt rw-opt"
											class:scanning={correct && right === option && !scanned}
											class:good={correct && right === option && scanned}
											class:wrong={wrongActive && wrong === option}
											data-option={option}
											disabled={feedback !== null}
											aria-label={optionWord(option)}
											onclick={() => attempt(option)}
										>
											<span class="ws-tile-art">
												{@render picture(
													current.kind,
													option,
													index,
													correct && right === option && scanned
												)}
											</span>
											{#if correct && right === option && !scanned}
												<span class="ws-beam" data-scan-beam aria-hidden="true"></span>
											{/if}
											{#if correct && right === option && scanned}
												<span class="ws-tile-check" aria-hidden="true">✓</span>
											{/if}
										</button>
									{/each}
								</div>
								<div class="ws-belt" aria-hidden="true">
									<span class="ws-roller l"></span>
									<span class="ws-roller r"></span>
								</div>
								<span class="ws-belt-legs" aria-hidden="true"><i></i><i></i></span>
								{#if correct}
									{@render sparks('ws-burst', burstLeft(current.options.length, right), 44)}
								{/if}
							</div>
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
				10 approved realistic <code>fruit.*</code> stickers for the storybook page, market crates,
				scanner belt and win art — no new art keys in this mechanics round; picture options reuse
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

{#if drag}
	<span
		class="lc-ghost"
		data-drag-ghost
		aria-hidden="true"
		style={`left:${drag.x}px; top:${drag.y}px;`}
	>
		<span class="lc-tag-hole"></span>
		<b>{targetWord}</b>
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

	/* ── A — Storybook nook ────────────────────────────────────────────────── */
	.sb-stage {
		min-height: 31rem;
		padding: 1.1rem 0.9rem 0.9rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		border: 2.5px solid #e8c99a;
		background: linear-gradient(180deg, #fff4dc 0%, #ffe9c8 46%, #f6dcc0 100%);
	}

	.sb-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 0;
	}

	.sb-window {
		position: absolute;
		left: 0.9rem;
		top: 0.85rem;
		width: 8.4rem;
		height: 6.5rem;
		border-radius: 0.95rem;
		border: 4px solid #c98f58;
		background: linear-gradient(180deg, #8fd0ff 0%, #cdeeff 62%, #e7f7d8 100%);
		box-shadow:
			inset 0 0 0 3px #fff7ec,
			0 0.25rem 0 #a86e3c;
	}

	.sb-window::before,
	.sb-window::after {
		content: '';
		position: absolute;
		background: #fff7ec;
		opacity: 0.9;
	}

	.sb-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.28rem;
		transform: translateX(-50%);
	}

	.sb-window::after {
		top: 52%;
		left: 0;
		right: 0;
		height: 0.28rem;
		transform: translateY(-50%);
	}

	.sb-sun,
	.lc-sun {
		position: absolute;
		top: 0.5rem;
		right: 0.6rem;
		width: 1.95rem;
		height: 1.95rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #ffe89a, #f5a623 72%);
		box-shadow: 0 0 0 0.3rem rgba(255, 214, 110, 0.42);
		animation: rw-sun-pulse 2.8s ease-in-out infinite;
	}

	.sb-cloud,
	.lc-cloud {
		position: absolute;
		width: 2.6rem;
		height: 0.9rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.95;
		animation: rw-cloud-drift 6.5s ease-in-out infinite alternate;
	}

	.sb-cloud::before,
	.sb-cloud::after,
	.lc-cloud::before,
	.lc-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.sb-cloud::before,
	.lc-cloud::before {
		left: 0.35rem;
		top: -0.4rem;
		width: 1.05rem;
		height: 1.05rem;
	}

	.sb-cloud::after,
	.lc-cloud::after {
		right: 0.35rem;
		top: -0.3rem;
		width: 0.85rem;
		height: 0.85rem;
	}

	.sb-cloud.c1 {
		left: 0.9rem;
		top: 3.3rem;
	}

	.sb-cloud.c2 {
		right: 0.7rem;
		top: 4.5rem;
		width: 2rem;
		height: 0.72rem;
		animation-delay: -3.2s;
	}

	.sb-shelf {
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

	.sb-shelf-book {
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

	.sb-shelf-board {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 0.5rem;
		background: linear-gradient(#d59a5c, #bd8145);
		border-top: 2px solid #7a4a24;
	}

	.sb-plant {
		position: absolute;
		left: 1rem;
		bottom: 0.9rem;
		width: 3.2rem;
		height: 4.4rem;
	}

	.sb-leaf {
		position: absolute;
		display: block;
		width: 1.35rem;
		height: 2.5rem;
		border-radius: 999px 999px 999px 999px / 70% 70% 30% 30%;
		background: linear-gradient(160deg, #9bd07c, #5da85f);
		transform-origin: 50% 100%;
		animation: rw-leaf-sway 3.4s ease-in-out infinite;
	}

	.sb-leaf.l1 {
		left: 0.9rem;
		bottom: 1.2rem;
		transform: rotate(-26deg);
	}

	.sb-leaf.l2 {
		left: 1.05rem;
		bottom: 1.3rem;
		transform: rotate(4deg);
		animation-delay: -1.1s;
	}

	.sb-leaf.l3 {
		left: 1.15rem;
		bottom: 1.15rem;
		transform: rotate(32deg);
		animation-delay: -2.2s;
	}

	.sb-pot {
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

	.sb-rug {
		position: absolute;
		left: 50%;
		bottom: 0.15rem;
		width: 88%;
		height: 5.4rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: repeating-radial-gradient(
			ellipse at center,
			#e9b06c 0 8%,
			#f6d29a 8% 16%,
			#d98b5f 16% 24%,
			#f3c088 24% 32%,
			#e6a35c 32% 40%
		);
		opacity: 0.8;
	}

	.sb-nook {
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

	.sb-bunny {
		position: relative;
		flex: none;
		width: 4.6rem;
		height: 5.7rem;
		margin-bottom: 0.2rem;
	}

	.sb-bunny-art {
		position: absolute;
		left: 0;
		top: 0;
		width: 4.6rem;
		height: 4.6rem;
	}

	.sb-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sb-bunny-book {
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

	.sb-bunny.hop,
	.lc-bunny.hop {
		animation: rw-hop 560ms ease;
	}

	.sb-bunny.oops,
	.lc-bunny.oops {
		animation: rw-oops 460ms ease-in-out;
	}

	.sb-book-stand {
		position: relative;
		width: min(100%, 24rem);
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.sb-book-stand > .sb-book {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-columns: minmax(0, 1fr) 0.38rem minmax(0, 1fr);
		width: 100%;
		height: 9.8rem;
		padding: 0.42rem;
		border-radius: 0.8rem;
		border: 3px solid #8f5a2c;
		background: linear-gradient(180deg, #c98d4b, #a86e3c);
		box-shadow:
			0 0.42rem 0 #7a4a24,
			0 0.8rem 1.2rem rgba(90, 55, 20, 0.24);
	}

	.sb-page {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0.4rem 0.35rem;
		background: #fffdf4;
		box-shadow: inset 0 0 0 1px #ecd9b8;
		min-width: 0;
	}

	.sb-page.left {
		border-radius: 0.5rem 0 0 0.5rem;
		background: linear-gradient(90deg, #fffdf4 78%, #f4e8d0 100%);
	}

	.sb-page.right {
		border-radius: 0 0.5rem 0.5rem 0;
		background: linear-gradient(270deg, #fffdf4 78%, #f4e8d0 100%);
	}

	.sb-spine {
		display: block;
		background: linear-gradient(90deg, #d9b888, #9b6a3a 50%, #d9b888);
	}

	.sb-word {
		display: block;
		max-width: 100%;
		padding-bottom: 0.45rem;
		font-size: clamp(1.55rem, 4.2vw, 2.6rem);
		font-weight: 900;
		line-height: 1.05;
		letter-spacing: 0.01em;
		color: #4a342e;
		text-align: center;
		overflow-wrap: anywhere;
		transition:
			color 200ms ease,
			text-shadow 200ms ease;
	}

	.sb-word.glow {
		color: #2d6b32;
		text-shadow: 0 0 0.65rem rgba(95, 174, 98, 0.6);
		animation: sb-word-glow 700ms ease;
	}

	.sb-pointer {
		position: absolute;
		right: 0.4rem;
		bottom: 0.32rem;
		font-size: 1.05rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 0.1rem 0 #c4841a;
		animation: sb-pointer-bob 1.6s ease-in-out infinite;
	}

	.sb-frame {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border-radius: 0.55rem;
	}

	.sb-frame.empty {
		border: 2.5px dashed #d9b27c;
		background: #fff7e8;
	}

	.sb-frame.filled {
		border: 2.5px solid #5fae62;
		background: #f0faea;
		box-shadow: 0 0 0 3px rgba(95, 174, 98, 0.35);
		animation: sb-pop-in 460ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
	}

	.sb-frame-art {
		width: 4.3rem;
		height: 4.3rem;
		max-width: 88%;
		max-height: 88%;
	}

	.sb-frame-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sb-frame-check {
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

	.sb-stand-wood {
		position: relative;
		z-index: 0;
		display: block;
		width: 104%;
		height: 0.72rem;
		margin-top: -0.38rem;
		border-radius: 0.4rem;
		border: 2px solid #7a4a24;
		background: repeating-linear-gradient(90deg, #d59a5c 0 2.2rem, #bd8145 2.2rem 2.3rem);
		box-shadow: 0 0.2rem 0 rgba(90, 55, 20, 0.28);
	}

	.sb-burst {
		left: 73%;
		top: 46%;
	}

	.sb-cards {
		position: relative;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.65rem;
		width: 100%;
		padding: 0.55rem 0.55rem 0.6rem;
		border-radius: 1rem;
		background: rgba(255, 250, 240, 0.86);
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.7rem rgba(120, 80, 40, 0.12);
	}

	.sb-card {
		position: relative;
		width: 5.2rem;
		height: 5.2rem;
		padding: 0.42rem;
		border-radius: 0.95rem;
		border: 2.5px solid #ecd4ad;
		background: #fffdf7;
		box-shadow: 0 0.26rem 0 #d8b98c;
		display: grid;
		place-items: center;
	}

	.sb-card:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.sb-card-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sb-card-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sb-card.good {
		border-color: #5fae62;
		background: #e6f7df;
		box-shadow:
			0 0 0 3px #ffd66e,
			0 0.26rem 0 #3f8f42;
		animation: rw-good-pop 420ms ease;
	}

	.sb-card.wrong {
		border-color: #e4574f;
		background: #fde7e5;
		box-shadow: 0 0.26rem 0 #b93a34;
		animation: rw-wobble 440ms ease-in-out;
	}

	/* ── B — Label the market crates ───────────────────────────────────────── */
	.lc-stage {
		min-height: 31rem;
		padding: 2.55rem 0.9rem 0.9rem;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 0.8rem;
		border: 2.5px solid #e8c99a;
		background: linear-gradient(180deg, #9fd6ff 0%, #d3eeff 36%, #eef8df 58%, #f6e7cf 100%);
	}

	.lc-stage.dragging {
		cursor: grabbing;
	}

	.lc-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 0;
	}

	.lc-sun {
		top: 2.7rem;
		right: 1rem;
		width: 2.25rem;
		height: 2.25rem;
	}

	.lc-cloud.c1 {
		left: 1rem;
		top: 3.1rem;
	}

	.lc-cloud.c2 {
		right: 4.4rem;
		top: 4.5rem;
		width: 2.1rem;
		height: 0.76rem;
		animation-delay: -2.8s;
	}

	.lc-bunting {
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		top: 2.05rem;
		display: flex;
		justify-content: space-between;
		z-index: 1;
	}

	.lc-bunting i {
		width: 0.62rem;
		height: 0.52rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
	}

	.lc-bunting i:nth-child(3n + 2) {
		background: #5aa9e6;
	}

	.lc-bunting i:nth-child(3n + 3) {
		background: #e4574f;
	}

	.lc-sign {
		position: absolute;
		top: 0.42rem;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.1rem 0.65rem 0.14rem;
		border-radius: 0.4rem;
		background: linear-gradient(#f0c37f, #d99f57);
		border: 2px solid #9b6a3a;
		color: #5a3a22;
		font-size: 0.58rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		white-space: nowrap;
		box-shadow: 0 0.15rem 0 #9b6a3a;
		z-index: 2;
	}

	.lc-sign::before,
	.lc-sign::after {
		content: '';
		position: absolute;
		top: -0.44rem;
		width: 2px;
		height: 0.44rem;
		background: #7a542e;
	}

	.lc-sign::before {
		left: 0.55rem;
	}

	.lc-sign::after {
		right: 0.55rem;
	}

	.lc-hill {
		position: absolute;
		bottom: 4.2rem;
		border-radius: 50% 50% 0 0;
		background: #bfe6a0;
		z-index: 0;
	}

	.lc-hill.h1 {
		left: -2.5rem;
		width: 17rem;
		height: 5.2rem;
	}

	.lc-hill.h2 {
		right: -3rem;
		width: 19rem;
		height: 6.2rem;
		background: #a9da8c;
	}

	.lc-table {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 6.4rem;
		background:
			repeating-linear-gradient(90deg, #d59a5c 0 3.4rem, #bd8145 3.4rem 3.5rem),
			linear-gradient(#d59a5c, #bd8145);
		border-top: 3px solid #9b6a3a;
	}

	.lc-top {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 0.5rem;
		width: 100%;
		flex: 1;
		padding: 1.4rem 0.3rem 0;
	}

	.lc-clipboard {
		position: relative;
		max-width: 63%;
		min-width: 9.5rem;
		padding: 0.5rem 0.5rem 0.32rem;
		border-radius: 0.75rem;
		border: 3px solid #8f5a2c;
		background: linear-gradient(180deg, #cf9452, #b1773d);
		box-shadow: 0 0.3rem 0 #7a4a24;
		transform: rotate(-1.5deg);
		margin-top: 0.55rem;
	}

	.lc-clip {
		position: absolute;
		top: -0.62rem;
		left: 50%;
		width: 3rem;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 0.35rem;
		border: 2px solid #6f8094;
		background: linear-gradient(180deg, #e6edf4, #a8b8c9);
		box-shadow: inset 0 0.15rem 0 rgba(255, 255, 255, 0.6);
	}

	.lc-paper {
		display: grid;
		place-items: center;
		min-height: 4.6rem;
		padding: 0.65rem 0.55rem 0.5rem;
		border-radius: 0.42rem;
		background: #fffdf7;
		box-shadow: inset 0 0 0 1px #ecd9b8;
	}

	.lc-clip-caption {
		display: block;
		margin-top: 0.22rem;
		text-align: center;
		font-size: 0.52rem;
		font-weight: 800;
		letter-spacing: 0.09em;
		text-transform: uppercase;
		color: #fff3df;
	}

	.rw-tag {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		min-height: 2.75rem;
		max-width: 100%;
		padding: 0.32rem 0.7rem 0.32rem 0.85rem;
		border-radius: 0.7rem;
		border: 3px solid #9b6a3a;
		background: linear-gradient(180deg, #f8cb78, #e3a44e);
		color: #4a342e;
		box-shadow:
			0 0.26rem 0 #8f5a2c,
			0 0.45rem 0.7rem rgba(90, 55, 20, 0.24);
		transform: rotate(-2deg);
		transform-origin: center;
		user-select: none;
		-webkit-user-select: none;
		touch-action: none;
		transition:
			opacity 140ms ease,
			border-color 140ms ease,
			background-color 140ms ease,
			transform 140ms ease;
	}

	.lc-tag {
		cursor: grab;
	}

	.lc-tag.dimmed {
		opacity: 0.35;
	}

	.lc-tag.dragging {
		cursor: grabbing;
	}

	.lc-tag.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fde7e5, #f8c9c5);
		color: #b93a34;
		animation: lc-tag-spring 520ms ease;
	}

	.lc-tag-hole {
		flex: none;
		display: inline-block;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #fff7ec;
		border: 2px solid #9b6a3a;
		box-shadow: inset 0 0.08rem 0.12rem rgba(90, 55, 20, 0.3);
	}

	.lc-tag-word {
		display: block;
		font-size: clamp(1.3rem, 3.8vw, 2rem);
		font-weight: 900;
		line-height: 1.08;
		letter-spacing: 0.01em;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.lc-tag-space {
		padding: 0.55rem 0.4rem;
		font-size: 0.8rem;
		font-weight: 800;
		color: #b07a3a;
		text-align: center;
	}

	.lc-bunny {
		position: relative;
		flex: none;
		width: 4.9rem;
		height: 6.3rem;
		margin-bottom: 0.1rem;
	}

	.lc-bunny-art {
		position: absolute;
		left: 0;
		top: 0;
		width: 4.9rem;
		height: 4.9rem;
	}

	.lc-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.lc-apron {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 2.9rem;
		height: 2.2rem;
		transform: translateX(-50%);
		border-radius: 0.5rem 0.5rem 1.1rem 1.1rem;
		border: 2.5px solid #d8c3a5;
		background: linear-gradient(#fffdf7, #f4ead8);
		box-shadow: 0 0.15rem 0 rgba(120, 90, 50, 0.16);
		z-index: 2;
	}

	.lc-apron i {
		position: absolute;
		left: 50%;
		bottom: 0.32rem;
		width: 1.3rem;
		height: 0.65rem;
		transform: translateX(-50%);
		border-radius: 0.2rem 0.2rem 0.5rem 0.5rem;
		border: 1.5px solid #5da85f;
		background: #a9da8c;
	}

	.lc-apron::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.22rem;
		width: 3.3rem;
		height: 0.4rem;
		transform: translateX(-50%);
		border-radius: 999px;
		border: 1.5px solid #3f8f42;
		background: #5da85f;
	}

	.lc-crates {
		position: relative;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: flex-end;
		gap: 0.8rem;
		width: 100%;
		padding: 1.45rem 0.5rem 0.55rem;
	}

	.rw-crate {
		position: relative;
		width: 6.3rem;
		height: 6.7rem;
		padding: 0.42rem;
		border-radius: 0.65rem;
		border: 3px solid #9b6a3a;
		background-color: #d9a05c;
		background-image: repeating-linear-gradient(
			180deg,
			rgba(120, 75, 35, 0) 0 1.15rem,
			rgba(120, 75, 35, 0.22) 1.15rem 1.28rem
		);
		box-shadow:
			0 0.34rem 0 #8f5a2c,
			0 0.55rem 0.8rem rgba(70, 45, 20, 0.22);
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.rw-crate:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.lc-string {
		position: absolute;
		left: 50%;
		top: -0.86rem;
		width: 1.75rem;
		height: 1.1rem;
		transform: translateX(-50%);
		border: 2.5px solid #9b6a3a;
		border-bottom: none;
		border-radius: 0.9rem 0.9rem 0 0;
		pointer-events: none;
		z-index: 2;
	}

	.lc-string i {
		position: absolute;
		left: 50%;
		top: 0.28rem;
		width: 0.6rem;
		height: 0.42rem;
		transform: translateX(-50%) rotate(-6deg);
		border-radius: 0.16rem;
		border: 1.5px solid #9b6a3a;
		background: #ffe6c2;
	}

	.lc-crate-inner {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		padding: 0.35rem;
		border-radius: 0.42rem;
		border: 2px dashed #d9b27c;
		background: #fff7e8;
		box-shadow: inset 0 0.14rem 0.3rem rgba(90, 55, 20, 0.16);
		overflow: hidden;
	}

	.lc-crate-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.lc-crate-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.rw-crate.hot {
		border-color: #f5a623;
		background-color: #ffe9b0;
		background-image: none;
		box-shadow:
			0 0 0 4px #ffd66e,
			0 0 0 7px #f5a623,
			0 0.34rem 0 #c4841a;
		transform: translateY(-0.2rem) scale(1.03);
	}

	.rw-crate.good {
		border-color: #5fae62;
		background-color: #e6f7df;
		background-image: linear-gradient(180deg, #e6f7df, #cdecc4);
		box-shadow:
			0 0 0 4px #ffd66e,
			0 0 0 7px #f5a623,
			0 0.34rem 0 #3f8f42;
		animation: lc-crate-hop 560ms ease;
	}

	.rw-crate.wrong {
		border-color: #e4574f;
		background-color: #fde7e5;
		background-image: linear-gradient(180deg, #fde7e5, #f8cfcb);
		box-shadow: 0 0.34rem 0 #b93a34;
		animation: rw-wobble 440ms ease-in-out;
	}

	.lc-sticker {
		position: absolute;
		right: -0.6rem;
		top: -0.72rem;
		display: grid;
		place-items: center;
		width: 1.95rem;
		height: 1.95rem;
		border-radius: 50%;
		border: 2.5px solid #fffdf7;
		background: #5da85f;
		color: #ffffff;
		font-size: 1rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(45, 107, 50, 0.35);
		z-index: 4;
		animation: rw-pop 380ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
	}

	.lc-placed-tag {
		position: absolute;
		left: 45%;
		top: -1.45rem;
		z-index: 5;
		gap: 0.25rem;
		padding: 0.16rem 0.5rem 0.18rem 0.45rem;
		border-color: #3f8f42;
		background: linear-gradient(180deg, #e6f7df, #c4ebba);
		color: #2d6b32;
		box-shadow:
			0 0 0 3px #ffd66e,
			0 0.22rem 0 #3f8f42;
		transform: translateX(-50%) rotate(-3deg);
		animation: lc-placed-pop 380ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
		white-space: nowrap;
	}

	.lc-placed-tag .lc-tag-hole {
		width: 0.45rem;
		height: 0.45rem;
		border-color: #3f8f42;
	}

	.lc-placed-tag .lc-tag-word {
		font-size: 0.98rem;
		color: #2d6b32;
	}

	.lc-burst {
		left: 50%;
		top: 56%;
	}

	.lc-ghost {
		position: fixed;
		z-index: 320;
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		max-width: 14rem;
		padding: 0.4rem 0.85rem 0.4rem 0.7rem;
		border-radius: 0.7rem;
		border: 3px solid #f5a623;
		background: linear-gradient(180deg, #ffe4a6, #ffd06a);
		color: #4a2c1a;
		box-shadow:
			0 0 0 4px rgba(255, 214, 110, 0.55),
			0 0.6rem 1rem rgba(70, 45, 20, 0.3);
		transform: translate(-50%, -50%) rotate(-7deg);
		pointer-events: none;
		white-space: nowrap;
	}

	.lc-ghost b {
		font-size: 1.45rem;
		font-weight: 900;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}

	/* ── C — Word-bot scanner ──────────────────────────────────────────────── */
	.ws-stage {
		min-height: 32rem;
		padding: 0.8rem 0.75rem 0.8rem;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		border: 2.5px solid #b9c6ea;
		background: linear-gradient(180deg, #e3f1ff 0%, #d3e5fb 48%, #eae4fa 100%);
	}

	.ws-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 0;
	}

	.ws-wall {
		position: absolute;
		inset: 0;
		background-image: radial-gradient(rgba(110, 125, 180, 0.16) 1.5px, transparent 1.6px);
		background-size: 1.15rem 1.15rem;
	}

	.ws-lamp {
		position: absolute;
		top: 0;
		width: 2.1rem;
		height: 1.5rem;
		border-radius: 0 0 1.1rem 1.1rem;
		background: linear-gradient(180deg, #f5a623, #ffd66e);
		border: 2px solid #c4841a;
		border-top: none;
		animation: ws-lamp-glow 2.8s ease-in-out infinite;
		box-shadow: 0 0.45rem 1rem rgba(255, 214, 110, 0.55);
	}

	.ws-lamp::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.9rem;
		width: 2px;
		height: 0.9rem;
		background: #8d9bbd;
	}

	.ws-lamp.l1 {
		left: 1.1rem;
	}

	.ws-lamp.l2 {
		left: 50%;
		transform: translateX(-50%);
		animation-delay: -0.9s;
	}

	.ws-lamp.l3 {
		right: 1.1rem;
		animation-delay: -1.8s;
	}

	.ws-pipe {
		position: absolute;
		top: 1.4rem;
		bottom: 8.5rem;
		width: 0.55rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #c4cfe8, #9aa9cc);
		border: 2px solid #7c8bab;
		opacity: 0.7;
	}

	.ws-pipe.p1 {
		left: 0.75rem;
	}

	.ws-pipe.p2 {
		right: 0.75rem;
	}

	.ws-gear {
		position: absolute;
		font-size: 2.3rem;
		line-height: 1;
		color: rgba(110, 100, 165, 0.32);
		animation: ws-gear-spin 11s linear infinite;
	}

	.ws-gear.g1 {
		right: 0.75rem;
		top: 3.1rem;
	}

	.ws-gear.g2 {
		left: 0.85rem;
		top: 5.4rem;
		font-size: 1.6rem;
		animation-direction: reverse;
		animation-duration: 8s;
	}

	.ws-factory {
		position: relative;
		z-index: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		width: 100%;
		flex: 1;
		gap: 0.35rem;
	}

	.ws-bot {
		position: relative;
		z-index: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 0.55rem;
	}

	.ws-bot.green {
		animation: ws-bot-cheer 560ms ease;
	}

	.ws-bot.oops {
		animation: ws-bot-oops 460ms ease-in-out;
	}

	.ws-antenna {
		position: relative;
		display: block;
		width: 0.3rem;
		height: 1.25rem;
		margin-bottom: -0.12rem;
		border-radius: 999px;
		background: linear-gradient(#8d9bbd, #5d6b8c);
		z-index: 3;
	}

	.ws-antenna-tip {
		position: absolute;
		left: 50%;
		top: -0.62rem;
		display: block;
		width: 0.88rem;
		height: 0.88rem;
		transform: translateX(-50%);
		border-radius: 50%;
		border: 2px solid #c4841a;
		background: radial-gradient(circle at 35% 30%, #fff3b0, #f5a623 70%);
		animation: ws-antenna-blink 1.8s ease-in-out infinite;
	}

	.ws-bot.scanning .ws-antenna-tip {
		animation-duration: 0.6s;
	}

	.ws-bot.green .ws-antenna-tip {
		border-color: #2f8735;
		background: radial-gradient(circle at 35% 30%, #e2ffd9, #4fc45a 70%);
		animation-duration: 0.32s;
	}

	.ws-bot.oops .ws-antenna-tip {
		border-color: #b93a34;
		background: radial-gradient(circle at 35% 30%, #ffd6d0, #e4574f 70%);
		animation: none;
	}

	.ws-bot-head {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 7.6rem;
		height: 4rem;
		border-radius: 1.4rem;
		border: 3px solid #5d6b8c;
		background: linear-gradient(180deg, #b3c2e6, #8697c4);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.5),
			0 0.3rem 0 rgba(60, 70, 110, 0.22);
		transition:
			background 200ms ease,
			border-color 200ms ease;
	}

	.ws-ear {
		position: absolute;
		top: 50%;
		display: block;
		width: 0.85rem;
		height: 1.35rem;
		transform: translateY(-50%);
		border-radius: 0.35rem;
		border: 2.5px solid #5d6b8c;
		background: #9aa9cf;
	}

	.ws-ear.l {
		left: -0.72rem;
	}

	.ws-ear.r {
		right: -0.72rem;
	}

	.ws-bot-face {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.8rem;
		width: 5.9rem;
		height: 2.6rem;
		border-radius: 0.9rem;
		background: #2b3550;
		box-shadow: inset 0 0 0 2px #4a5a82;
		position: relative;
		transition:
			background-color 200ms ease,
			box-shadow 200ms ease;
	}

	.ws-eye {
		display: block;
		width: 0.66rem;
		height: 0.78rem;
		border-radius: 999px;
		background: #9fe3ff;
		box-shadow: 0 0 0.45rem #7fd8ff;
		transition:
			background-color 200ms ease,
			height 200ms ease,
			width 200ms ease,
			border-radius 200ms ease;
	}

	.ws-mouth {
		position: absolute;
		left: 50%;
		bottom: 0.4rem;
		width: 1.3rem;
		height: 0.58rem;
		transform: translateX(-50%);
		border-bottom: 3px solid #9fe3ff;
		border-radius: 0 0 999px 999px;
		transition:
			border-color 200ms ease,
			width 200ms ease;
	}

	.ws-bot.green .ws-bot-head {
		border-color: #3f8f42;
	}

	.ws-bot.green .ws-bot-face {
		background: #1f4a2c;
		box-shadow:
			inset 0 0 0 2px #5fae62,
			0 0 0.7rem rgba(95, 190, 104, 0.7);
	}

	.ws-bot.green .ws-eye {
		height: 0.55rem;
		border-radius: 999px 999px 0.3rem 0.3rem;
		background: #b9ffb0;
		box-shadow: 0 0 0.5rem #8df08a;
		transform: translateY(-0.12rem);
	}

	.ws-bot.green .ws-mouth {
		width: 1.7rem;
		height: 0.72rem;
		border-color: #b9ffb0;
	}

	.ws-bot.oops .ws-bot-head {
		border-color: #b93a34;
	}

	.ws-bot.oops .ws-bot-face {
		background: #6b1f22;
		box-shadow:
			inset 0 0 0 2px #ff8f86,
			0 0 0.7rem rgba(228, 87, 79, 0.65);
		animation: rw-wobble 440ms ease-in-out;
	}

	.ws-bot.oops .ws-eye {
		width: 0.82rem;
		height: 0.82rem;
		border-radius: 50%;
		background: #ffd6d0;
		box-shadow: 0 0 0.5rem #ff7a6f;
	}

	.ws-bot.oops .ws-mouth {
		width: 0.7rem;
		height: 0.7rem;
		border: 3px solid #ffd6d0;
		border-radius: 50%;
		bottom: 0.36rem;
	}

	.ws-bot-body {
		position: relative;
		z-index: 1;
		width: 11.5rem;
		margin-top: -0.28rem;
		padding: 0.62rem 0.65rem 0.45rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.36rem;
		border-radius: 1.35rem;
		border: 3px solid #5d6b8c;
		background: linear-gradient(180deg, #b3c2e6, #7f90bd);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.42),
			0 0.35rem 0 rgba(60, 70, 110, 0.26);
	}

	.ws-arm {
		position: absolute;
		top: 0.85rem;
		display: block;
		width: 0.58rem;
		height: 2.9rem;
		border-radius: 999px;
		border: 3px solid #5d6b8c;
		background: linear-gradient(180deg, #a9b8dc, #7c8dbb);
		transform-origin: 50% 0%;
		transition: transform 240ms ease;
		z-index: 2;
	}

	.ws-arm::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.42rem;
		width: 0.95rem;
		height: 0.95rem;
		transform: translateX(-50%);
		border-radius: 50%;
		border: 3px solid #5d6b8c;
		background: #f5a623;
	}

	.ws-arm.l {
		left: 0.15rem;
		transform: rotate(24deg);
	}

	.ws-arm.r {
		right: 0.15rem;
		transform: rotate(-24deg);
	}

	.ws-bot.scanning .ws-arm.l {
		transform: rotate(48deg);
	}

	.ws-bot.scanning .ws-arm.r {
		transform: rotate(-48deg);
	}

	.ws-bot.green .ws-arm.l {
		transform: rotate(152deg);
	}

	.ws-bot.green .ws-arm.r {
		transform: rotate(-152deg);
	}

	.ws-screen {
		position: relative;
		width: 100%;
		min-height: 4.4rem;
		padding: 0.42rem 0.5rem;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.25rem;
		border-radius: 0.7rem;
		border: 3px solid #e0b264;
		background: #fff4d6;
		box-shadow: inset 0 0.2rem 0.4rem rgba(120, 80, 20, 0.12);
		overflow: hidden;
		transition:
			background-color 200ms ease,
			border-color 200ms ease,
			box-shadow 200ms ease;
	}

	.ws-bot.scanning .ws-screen {
		border-color: #f5a623;
	}

	.ws-bot.green .ws-screen {
		border-color: #5fae62;
		background: #dff5d8;
		box-shadow:
			inset 0 0.2rem 0.4rem rgba(45, 107, 50, 0.14),
			0 0 0 3px rgba(255, 214, 110, 0.8);
	}

	.ws-bot.oops .ws-screen {
		border-color: #e4574f;
		background: #fde7e5;
		box-shadow: inset 0 0.2rem 0.4rem rgba(185, 58, 52, 0.16);
	}

	.ws-screen-line {
		flex: none;
		width: 0.35rem;
		height: 0.62rem;
		border-radius: 999px;
		background: rgba(224, 178, 100, 0.45);
	}

	.ws-word {
		display: block;
		max-width: 100%;
		font-size: clamp(1.45rem, 4vw, 2.05rem);
		font-weight: 900;
		line-height: 1.05;
		letter-spacing: 0.01em;
		color: #4a342e;
		text-align: center;
		overflow-wrap: anywhere;
		transition: color 200ms ease;
	}

	.ws-bot.green .ws-word {
		color: #2d6b32;
	}

	.ws-bot.oops .ws-word {
		color: #b93a34;
	}

	.ws-dots {
		display: flex;
		gap: 0.35rem;
	}

	.ws-dots i {
		display: block;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		border: 1.5px solid rgba(60, 70, 110, 0.35);
	}

	.ws-dots i:nth-child(1) {
		background: #e4574f;
	}

	.ws-dots i:nth-child(2) {
		background: #f5a623;
	}

	.ws-dots i:nth-child(3) {
		background: #5da85f;
	}

	.ws-conveyor {
		position: relative;
		z-index: 2;
		width: 100%;
		margin-top: 0.45rem;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.ws-tiles {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: flex-end;
		gap: 0.85rem;
		width: 100%;
		padding: 0.2rem 0.6rem 0.5rem;
	}

	.ws-tile {
		position: relative;
		width: 5.2rem;
		height: 5.2rem;
		padding: 0.42rem;
		border-radius: 1rem;
		border: 2.5px solid #c9d4ee;
		background: #fffdf7;
		box-shadow: 0 0.3rem 0 #b3c0df;
		display: grid;
		place-items: center;
	}

	.ws-tile:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.ws-tile-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ws-tile-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ws-tile.scanning {
		border-color: #f5a623;
		background: #fff8e6;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.28),
			0 0.3rem 0 #c4841a;
	}

	.ws-tile.good {
		border-color: #5fae62;
		background-color: #e6f7df;
		background-image: linear-gradient(180deg, #e6f7df, #cdecc4);
		box-shadow:
			0 0 0 4px #ffd66e,
			0 0 0 7px #f5a623,
			0 0.36rem 0 #3f8f42;
		animation: ws-tile-lift 460ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
	}

	.ws-tile.wrong {
		border-color: #e4574f;
		background-color: #fde7e5;
		background-image: linear-gradient(180deg, #fde7e5, #f8cfcb);
		box-shadow: 0 0.3rem 0 #b93a34;
		animation: rw-wobble 440ms ease-in-out;
	}

	.ws-beam {
		position: absolute;
		top: -0.45rem;
		bottom: -0.45rem;
		left: 50%;
		width: 0.3rem;
		margin-left: -0.15rem;
		border-radius: 999px;
		background: linear-gradient(
			180deg,
			rgba(255, 214, 110, 0) 0%,
			#ffd66e 25%,
			#f5a623 75%,
			rgba(245, 166, 35, 0) 100%
		);
		box-shadow: 0 0 0.8rem 0.2rem rgba(245, 166, 35, 0.65);
		animation: ws-beam-sweep 420ms ease-in-out both;
		pointer-events: none;
		z-index: 3;
	}

	.ws-tile-check {
		position: absolute;
		right: -0.45rem;
		top: -0.5rem;
		display: grid;
		place-items: center;
		width: 1.65rem;
		height: 1.65rem;
		border-radius: 50%;
		border: 2.5px solid #fffdf7;
		background: #5da85f;
		color: #ffffff;
		font-size: 0.9rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.2rem 0.4rem rgba(45, 107, 50, 0.35);
		z-index: 4;
		animation: rw-pop 380ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
	}

	.ws-belt {
		position: relative;
		width: 100%;
		height: 2.1rem;
		border-radius: 999px;
		border: 3px solid #4c5a7a;
		background-color: #6d7c9c;
		background-image: repeating-linear-gradient(90deg, #6d7c9c 0 1.3rem, #8190b0 1.3rem 2.6rem);
		background-size: 2.6rem 100%;
		box-shadow:
			inset 0 0.22rem 0 rgba(255, 255, 255, 0.2),
			0 0.3rem 0 rgba(50, 60, 90, 0.25);
		animation: ws-belt-roll 2.2s linear infinite;
	}

	.ws-conveyor.paused .ws-belt {
		animation-play-state: paused;
	}

	.ws-roller {
		position: absolute;
		top: 50%;
		display: block;
		width: 1.35rem;
		height: 1.35rem;
		transform: translateY(-50%);
		border-radius: 50%;
		border: 2.5px solid #4c5a7a;
		background: radial-gradient(circle at 38% 32%, #f2f6fb, #b6c3d9 60%, #7f90ae 100%);
	}

	.ws-roller::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.36rem;
		height: 0.36rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: #4c5a7a;
	}

	.ws-roller.l {
		left: 0.5rem;
	}

	.ws-roller.r {
		right: 0.5rem;
	}

	.ws-belt-legs {
		display: flex;
		justify-content: space-between;
		width: 86%;
	}

	.ws-belt-legs i {
		display: block;
		width: 1.1rem;
		height: 1.25rem;
		border: 2.5px solid #4c5a7a;
		border-top: none;
		border-radius: 0 0 0.4rem 0.4rem;
		background: linear-gradient(#7c8bab, #5d6b8c);
	}

	.ws-burst {
		left: 50%;
		top: 34%;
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

	@keyframes rw-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.07);
		}
	}

	@keyframes rw-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.9rem);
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

	@keyframes sb-pointer-bob {
		0%,
		100% {
			transform: translate(0, 0) rotate(-8deg);
		}
		50% {
			transform: translate(-0.18rem, -0.22rem) rotate(4deg);
		}
	}

	@keyframes sb-pop-in {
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

	@keyframes sb-word-glow {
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

	@keyframes lc-tag-spring {
		0% {
			transform: rotate(-2deg) translateX(0) scale(1);
		}
		25% {
			transform: rotate(5deg) translateX(0.35rem) scale(1.04);
		}
		55% {
			transform: rotate(-7deg) translateX(-0.25rem);
		}
		80% {
			transform: rotate(3deg) translateX(0.1rem);
		}
		100% {
			transform: rotate(-2deg) translateX(0) scale(1);
		}
	}

	@keyframes lc-placed-pop {
		0% {
			transform: translateX(-50%) rotate(-3deg) scale(0.4);
			opacity: 0;
		}
		70% {
			transform: translateX(-50%) rotate(-3deg) scale(1.12);
			opacity: 1;
		}
		100% {
			transform: translateX(-50%) rotate(-3deg) scale(1);
			opacity: 1;
		}
	}

	@keyframes lc-crate-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.45rem) scale(1.04);
		}
		65% {
			transform: translateY(0.06rem);
		}
	}

	@keyframes ws-belt-roll {
		from {
			background-position: 0 0;
		}
		to {
			background-position: 2.6rem 0;
		}
	}

	@keyframes ws-antenna-blink {
		0%,
		100% {
			opacity: 1;
			box-shadow: 0 0 0.5rem #ffd66e;
		}
		50% {
			opacity: 0.35;
			box-shadow: 0 0 0 rgba(255, 214, 110, 0);
		}
	}

	@keyframes ws-lamp-glow {
		0%,
		100% {
			opacity: 0.55;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes ws-gear-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes ws-beam-sweep {
		0% {
			left: 12%;
			opacity: 0.2;
		}
		20% {
			opacity: 1;
		}
		50% {
			left: 86%;
			opacity: 1;
		}
		80% {
			left: 50%;
			opacity: 0.9;
		}
		100% {
			left: 12%;
			opacity: 0.2;
		}
	}

	@keyframes ws-tile-lift {
		0% {
			transform: translateY(0) scale(1);
		}
		55% {
			transform: translateY(-0.55rem) scale(1.08);
		}
		100% {
			transform: translateY(-0.42rem) scale(1.04);
		}
	}

	@keyframes ws-bot-cheer {
		0%,
		100% {
			transform: translateY(0) rotate(0);
		}
		30% {
			transform: translateY(-0.45rem) rotate(-3deg) scale(1.03);
		}
		60% {
			transform: translateY(0.05rem) rotate(3deg);
		}
		80% {
			transform: translateY(-0.2rem) rotate(-1deg);
		}
	}

	@keyframes ws-bot-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
		}
		45% {
			transform: translateX(0.3rem) rotate(4deg);
		}
		70% {
			transform: translateX(-0.18rem) rotate(-2deg);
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
		.sb-stage {
			min-height: 28rem;
			padding: 0.85rem 0.5rem 0.65rem;
			gap: 0.55rem;
		}
		.sb-window {
			left: 0.5rem;
			top: 0.55rem;
			width: 5.6rem;
			height: 4.4rem;
			border-width: 3px;
		}
		.sb-shelf {
			right: 0.5rem;
			top: 0.55rem;
			width: 5.4rem;
			height: 4.6rem;
			padding: 0 0.25rem 0.5rem;
			gap: 0.08rem;
		}
		.sb-shelf-book {
			width: 0.42rem;
			height: calc(var(--bh, 3rem) * 0.68);
		}
		.sb-shelf-board {
			height: 0.36rem;
		}
		.sb-plant {
			left: 0.55rem;
			bottom: 0.55rem;
			width: 2.4rem;
			height: 3.3rem;
		}
		.sb-leaf {
			width: 1rem;
			height: 1.9rem;
		}
		.sb-leaf.l1 {
			left: 0.65rem;
			bottom: 0.9rem;
		}
		.sb-leaf.l2 {
			left: 0.8rem;
			bottom: 1rem;
		}
		.sb-leaf.l3 {
			left: 0.85rem;
			bottom: 0.85rem;
		}
		.sb-pot {
			left: 0.4rem;
			width: 1.65rem;
			height: 1.3rem;
			border-width: 2px;
		}
		.sb-rug {
			height: 4.2rem;
		}
		.sb-nook {
			padding-top: 4.6rem;
			gap: 0.15rem;
		}
		.sb-bunny {
			width: 3.1rem;
			height: 4rem;
			margin-bottom: 0.1rem;
		}
		.sb-bunny-art {
			width: 3.1rem;
			height: 3.1rem;
		}
		.sb-bunny-book {
			width: 2rem;
			height: 1.15rem;
			border-width: 1.5px;
		}
		.sb-book-stand {
			width: calc(100% - 2.9rem);
		}
		.sb-book-stand > .sb-book {
			height: 8.4rem;
			padding: 0.32rem;
			grid-template-columns: minmax(0, 1fr) 0.28rem minmax(0, 1fr);
			border-width: 2.5px;
		}
		.sb-page {
			padding: 0.3rem 0.22rem;
		}
		.sb-word {
			font-size: clamp(1.35rem, 6.6vw, 1.8rem);
			padding-bottom: 0.5rem;
		}
		.sb-pointer {
			right: 0.25rem;
			bottom: 0.22rem;
			font-size: 0.82rem;
		}
		.sb-frame-art {
			width: 3.2rem;
			height: 3.2rem;
		}
		.sb-frame-check {
			right: -0.35rem;
			top: -0.35rem;
			width: 1.25rem;
			height: 1.25rem;
			font-size: 0.7rem;
		}
		.sb-stand-wood {
			height: 0.55rem;
			width: 102%;
		}
		.sb-cards {
			gap: 0.5rem;
			padding: 0.45rem 0.4rem 0.5rem;
		}
		.sb-card {
			width: 4.6rem;
			height: 4.6rem;
			padding: 0.34rem;
		}

		/* B mobile */
		.lc-stage {
			min-height: 27.5rem;
			padding: 2.35rem 0.5rem 0.65rem;
			gap: 0.55rem;
		}
		.lc-sign {
			font-size: 0.5rem;
			top: 0.42rem;
		}
		.lc-bunting {
			top: 1.95rem;
		}
		.lc-bunting i {
			width: 0.5rem;
			height: 0.42rem;
		}
		.lc-sun {
			top: 2.45rem;
			right: 0.6rem;
			width: 1.8rem;
			height: 1.8rem;
		}
		.lc-cloud.c1 {
			left: 0.6rem;
			top: 2.75rem;
			width: 2.2rem;
			height: 0.78rem;
		}
		.lc-cloud.c2 {
			right: 2.9rem;
			top: 4rem;
			width: 1.8rem;
			height: 0.68rem;
		}
		.lc-top {
			padding: 1.1rem 0.1rem 0;
		}
		.lc-clipboard {
			min-width: 0;
			max-width: 64%;
			padding: 0.4rem 0.4rem 0.28rem;
		}
		.lc-paper {
			min-height: 4rem;
			padding: 0.5rem 0.35rem 0.4rem;
		}
		.rw-tag {
			padding: 0.26rem 0.5rem 0.26rem 0.55rem;
			gap: 0.3rem;
			border-width: 2.5px;
		}
		.lc-tag-word {
			font-size: clamp(1.15rem, 5.2vw, 1.5rem);
		}
		.lc-tag-hole {
			width: 0.48rem;
			height: 0.48rem;
			border-width: 1.5px;
		}
		.lc-bunny {
			width: 3.6rem;
			height: 4.7rem;
		}
		.lc-bunny-art {
			width: 3.6rem;
			height: 3.6rem;
		}
		.lc-apron {
			width: 2.2rem;
			height: 1.6rem;
			border-width: 2px;
		}
		.lc-apron i {
			width: 0.95rem;
			height: 0.48rem;
			bottom: 0.22rem;
			border-width: 1px;
		}
		.lc-apron::before {
			width: 2.5rem;
			height: 0.3rem;
			top: -0.16rem;
			border-width: 1px;
		}
		.lc-crates {
			gap: 0.55rem;
			padding: 1.3rem 0.15rem 0.4rem;
		}
		.rw-crate {
			width: 5.2rem;
			height: 5.5rem;
			padding: 0.32rem;
			border-width: 2.5px;
		}
		.lc-placed-tag {
			left: 44%;
			top: -1.15rem;
			padding: 0.1rem 0.36rem;
		}
		.lc-placed-tag .lc-tag-word {
			font-size: 0.78rem;
		}
		.lc-placed-tag .lc-tag-hole {
			width: 0.36rem;
			height: 0.36rem;
		}
		.lc-sticker {
			right: -0.35rem;
			top: -0.45rem;
			width: 1.55rem;
			height: 1.55rem;
			font-size: 0.8rem;
		}
		.lc-ghost {
			max-width: 11rem;
			padding: 0.3rem 0.65rem 0.3rem 0.55rem;
		}
		.lc-ghost b {
			font-size: 1.15rem;
		}

		/* C mobile */
		.ws-stage {
			min-height: 28.5rem;
			padding: 0.6rem 0.45rem 0.6rem;
		}
		.ws-lamp {
			width: 1.5rem;
			height: 1.1rem;
		}
		.ws-lamp.l1 {
			left: 0.6rem;
		}
		.ws-lamp.l3 {
			right: 0.6rem;
		}
		.ws-pipe {
			display: none;
		}
		.ws-gear {
			font-size: 1.6rem;
		}
		.ws-gear.g1 {
			right: 0.4rem;
			top: 2.2rem;
		}
		.ws-gear.g2 {
			left: 0.5rem;
			top: 3.4rem;
			font-size: 1.15rem;
		}
		.ws-factory {
			gap: 0.2rem;
		}
		.ws-bot {
			margin-top: 0.5rem;
		}
		.ws-antenna {
			height: 1rem;
		}
		.ws-antenna-tip {
			top: -0.52rem;
			width: 0.74rem;
			height: 0.74rem;
		}
		.ws-bot-head {
			width: 6.5rem;
			height: 3.4rem;
			border-radius: 1.15rem;
		}
		.ws-bot-face {
			width: 5rem;
			height: 2.2rem;
			gap: 0.65rem;
			border-radius: 0.75rem;
		}
		.ws-ear {
			width: 0.68rem;
			height: 1.1rem;
		}
		.ws-ear.l {
			left: -0.58rem;
		}
		.ws-ear.r {
			right: -0.58rem;
		}
		.ws-eye {
			width: 0.55rem;
			height: 0.65rem;
		}
		.ws-mouth {
			width: 1.05rem;
			height: 0.48rem;
			bottom: 0.32rem;
		}
		.ws-bot-body {
			width: 10rem;
			padding: 0.5rem 0.5rem 0.36rem;
			gap: 0.26rem;
			border-radius: 1.1rem;
		}
		.ws-arm {
			top: 0.7rem;
			width: 0.48rem;
			height: 2.4rem;
		}
		.ws-arm::after {
			width: 0.78rem;
			height: 0.78rem;
		}
		.ws-screen {
			min-height: 3.8rem;
			padding: 0.35rem 0.35rem;
			border-width: 2.5px;
		}
		.ws-word {
			font-size: clamp(1.3rem, 5.6vw, 1.7rem);
		}
		.ws-screen-line {
			width: 0.26rem;
			height: 0.5rem;
		}
		.ws-dots i {
			width: 0.34rem;
			height: 0.34rem;
		}
		.ws-conveyor {
			margin-top: 0.35rem;
		}
		.ws-tiles {
			gap: 0.6rem;
			padding: 0.15rem 0.35rem 0.45rem;
		}
		.ws-tile {
			width: 4.55rem;
			height: 4.55rem;
			padding: 0.32rem;
			border-radius: 0.9rem;
		}
		.ws-belt {
			height: 1.75rem;
			border-width: 2.5px;
		}
		.ws-roller {
			width: 1.1rem;
			height: 1.1rem;
			border-width: 2px;
		}
		.ws-belt-legs i {
			width: 0.9rem;
			height: 1rem;
			border-width: 2px;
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
		.rw-tag,
		.lc-clipboard,
		.sb-sun,
		.lc-sun,
		.sb-cloud,
		.lc-cloud,
		.sb-leaf,
		.sb-pointer,
		.sb-bunny,
		.lc-bunny,
		.sb-book,
		.sb-frame,
		.sb-frame-check,
		.sb-word,
		.sb-book-stand > .sb-book,
		.lc-tag,
		.lc-placed-tag,
		.lc-sticker,
		.ws-bot,
		.ws-bot-head,
		.ws-bot-face,
		.ws-eye,
		.ws-mouth,
		.ws-screen,
		.ws-word,
		.ws-antenna-tip,
		.ws-arm,
		.ws-belt,
		.ws-gear,
		.ws-lamp,
		.ws-beam,
		.ws-tile,
		.ws-tile-check,
		.rw-spark {
			animation: none !important;
			transition: none !important;
		}
		.rw-burst {
			display: none;
		}
	}
</style>
