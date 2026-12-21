<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Sort by color redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared ShapeArt
	 * (approved shape.* stickers), BunnyFace (face.happy), Confetti and FruitArt
	 * (apple + watermelon on the win card):
	 *   A Bunny's toy bins (tb-) — cosy playroom shelf, tap a shape then its color bin.
	 *   B Sorting station (ss-) — Bunny's workshop, tap the color chute for the shape on the star pad.
	 *   C Garden baskets (gb-) — sunny garden, drag each shape into its color basket.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_COMBOS,
		DEMO_VALIDATION,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/sort-color-prototype.js';
	import type { ColorId } from '#lib/color-shapes.js';
	import { SORT_ROUNDS, type SortItem } from '#lib/sort-color.js';
	import { playSfx } from '#lib/sound.js';
	import ShapeArt from '#lib/components/ShapeArt.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const SNAP_MS = 560;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const FENCE = Array.from({ length: 12 }, (_, i) => i);
	const ROLLERS = Array.from({ length: 4 }, (_, i) => i);
	const MECH = {
		A: mechanicConfig('A'),
		B: mechanicConfig('B'),
		C: mechanicConfig('C')
	};

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/sort-color', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let placed = $state<Record<string, boolean>>({});
	let selectedId = $state<string | null>(null);
	let wrongBucket = $state<ColorId | null>(null);
	let wrongItemId = $state<string | null>(null);
	let lastPick = $state<{ item: SortItem; bucket: ColorId } | null>(null);
	let misses = $state(0);
	let drag = $state<{
		id: string;
		x: number;
		y: number;
		startX: number;
		startY: number;
		moved: boolean;
	} | null>(null);
	let dragOver = $state<ColorId | null>(null);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const loose = $derived(current.items.filter((item) => !placed[item.id]));
	const placedCount = $derived(current.items.length - loose.length);
	const totalItems = $derived(current.items.length);
	const boardSorted = $derived(!done && loose.length === 0);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const busy = $derived(feedback !== null);
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	function colorWord(color: ColorId): string {
		return words(`color_${color}`);
	}

	const draggedItem = $derived(
		drag ? (current.items.find((item) => item.id === drag?.id) ?? null) : null
	);
	const selected = $derived(loose.find((item) => item.id === selectedId) ?? null);
	const activeItem = $derived(
		iteration === 'A'
			? (selected ?? loose[0] ?? null)
			: iteration === 'C'
				? draggedItem && !placed[draggedItem.id]
					? draggedItem
					: (selected ?? loose[0] ?? null)
				: (loose[0] ?? null)
	);
	const answerItem = $derived(activeItem ?? lastPick?.item ?? null);
	const answerColor = $derived(answerItem?.color ?? current.buckets[0]);

	const promptText = $derived(m.sort_prompt());
	const hintText = $derived(m.sort_hint());
	const helperText = $derived(
		correct ? m.correctTap() : wrongActive ? active.helperWrong : active.helperIdle
	);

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

	function inBucket(bucket: ColorId): SortItem[] {
		return current.items.filter((item) => placed[item.id] && item.color === bucket);
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function cancelDrag(): void {
		drag = null;
		dragOver = null;
		if (typeof window !== 'undefined') {
			window.removeEventListener('pointermove', onPointerMove);
			window.removeEventListener('pointerup', onPointerUp);
			window.removeEventListener('pointercancel', onPointerCancel);
		}
	}

	function start(): void {
		clearTimers();
		cancelDrag();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		placed = {};
		selectedId = null;
		wrongBucket = null;
		wrongItemId = null;
		lastPick = null;
		misses = 0;
	}

	function resolve(item: SortItem, bucket: ColorId): void {
		if (!alive || done || feedback !== null || placed[item.id]) return;
		if (item.color === bucket) {
			const isLast = loose.length === 1;
			placed = { ...placed, [item.id]: true };
			selectedId = null;
			wrongBucket = null;
			wrongItemId = null;
			lastPick = { item, bucket };
			feedback = 'correct';
			playSfx('correct');
			if (isLast) {
				if (isReduced()) fillPip(board);
				else later(PIP_DELAY_MS, () => fillPip(board));
				later(ADVANCE_MS, () => {
					fillPip(board);
					feedback = null;
					wrongBucket = null;
					wrongItemId = null;
					selectedId = null;
					if (board + 1 >= DEMO_BOARDS.length) {
						done = true;
						playSfx('win');
					} else {
						lastPick = null;
						placed = {};
						board += 1;
					}
				});
			} else {
				later(SNAP_MS, () => {
					if (!alive) return;
					feedback = null;
					lastPick = null;
					wrongBucket = null;
					wrongItemId = null;
				});
			}
		} else {
			wrongBucket = bucket;
			wrongItemId = item.id;
			lastPick = { item, bucket };
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				if (!alive) return;
				feedback = null;
				wrongBucket = null;
				wrongItemId = null;
				lastPick = null;
			});
		}
	}

	function selectItem(item: SortItem): void {
		if (!alive || done || feedback !== null || placed[item.id]) return;
		selectedId = item.id;
		playSfx('tap');
	}

	function toggleSelect(item: SortItem): void {
		if (!alive || done || feedback !== null || placed[item.id]) return;
		selectedId = selectedId === item.id ? null : item.id;
		playSfx('tap');
	}

	function onShapeClick(event: MouseEvent, item: SortItem): void {
		if (iteration === 'C') {
			if (event.detail === 0) toggleSelect(item);
			return;
		}
		selectItem(item);
	}

	function pickBucket(bucket: ColorId): void {
		if (!alive || done || feedback !== null) return;
		const item = iteration === 'A' || iteration === 'C' ? selected : loose[0];
		if (!item) return;
		resolve(item, bucket);
	}

	// ── C — pointer drag onto baskets (tap fallback handled above) ──────────
	function bucketAt(x: number, y: number): ColorId | null {
		if (typeof document === 'undefined') return null;
		const el = document.elementFromPoint(x, y)?.closest('.gb-basket') as HTMLElement | null;
		const color = el?.getAttribute('data-color');
		return color && current.buckets.includes(color as ColorId) ? (color as ColorId) : null;
	}

	function onPointerMove(event: PointerEvent): void {
		if (!drag) return;
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		const moved = drag.moved || Math.hypot(dx, dy) > 6;
		drag = {
			id: drag.id,
			x: event.clientX,
			y: event.clientY,
			startX: drag.startX,
			startY: drag.startY,
			moved
		};
		if (!moved) return;
		if (selectedId !== null) selectedId = null;
		const color = bucketAt(event.clientX, event.clientY);
		if (color !== dragOver) dragOver = color;
	}

	function onPointerUp(event: PointerEvent): void {
		if (!drag) return;
		const snapshot = drag;
		const color = snapshot.moved ? bucketAt(event.clientX, event.clientY) : null;
		const item = current.items.find((entry) => entry.id === snapshot.id) ?? null;
		cancelDrag();
		if (!alive || done || feedback !== null || !item || placed[item.id]) return;
		if (snapshot.moved) {
			if (color) resolve(item, color);
		} else {
			toggleSelect(item);
		}
	}

	function onPointerCancel(): void {
		cancelDrag();
	}

	function onItemPointerDown(event: PointerEvent, item: SortItem): void {
		if (iteration !== 'C') return;
		if (!alive || done || feedback !== null || placed[item.id]) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		drag = {
			id: item.id,
			x: event.clientX,
			y: event.clientY,
			startX: event.clientX,
			startY: event.clientY,
			moved: false
		};
		dragOver = null;
		window.addEventListener('pointermove', onPointerMove);
		window.addEventListener('pointerup', onPointerUp);
		window.addEventListener('pointercancel', onPointerCancel);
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
		cancelDrag();
	});

	// ── State panel ─────────────────────────────────────────────────────────
	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		round: done
			? '—'
			: `L${current.level} · ${totalItems} shapes · ${current.buckets.length} colors`,
		completed: done ? '—' : boardSorted ? '1 / 1' : '0 / 1',
		choice:
			correct && lastPick
				? `Picked ${lastPick.bucket} ✓`
				: wrongActive && lastPick
					? `Picked ${lastPick.bucket} · not ${lastPick.item.color}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="s-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="s-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done s-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="s-win-art" aria-hidden="true">
			<span class="s-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="s-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p>{m.cheer()}</p>
		<div class="s-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Sort by color redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Sort by color — mechanics</h1>
		<p>
			Learning goal: <strong>{m.sort_desc()}</strong> Existing shape: loose colored shapes with a
			localized prompt <code>sort_prompt</code> (<strong class="proto-prompt">
				“{promptText}”
			</strong>) and hint <code>sort_hint</code> (<strong class="proto-hint">“{hintText}”</strong>),
			the localized <code>correctTap</code>/<code>tryAgain</code> feedback and color labels
			<code>color_&#123;color&#125;</code>
			(<strong class="proto-color">“{colorWord('red')} / {colorWord('blue')}”</strong>) plus
			<code>color_&#123;color&#125;_solo</code> and <code>color_&#123;color&#125;_f</code>.
			<code>SORT_LEVELS</code> sets <code>colors</code>, <code>shapes</code>,
			<code>bucketCount</code>
			and <code>itemCount</code>; <code>pickRounds</code> deals <code>SORT_ROUNDS</code>
			({SORT_ROUNDS}) rounds of <code>buckets</code> and <code>items</code>; every item has a
			matching bucket. This round prototypes three genuinely different mechanics over the same four
			demo boards mirroring the level ladder (levels 1, 4, 7, 10), picked with a seeded RNG and
			validated against
			<code>SORT_LEVELS</code>/<code>getSortLevel</code>/<code>pickRounds</code>
			({DEMO_VALIDATION.checks} checks, {DEMO_VALIDATION.ok ? 'ok' : 'failed'}):
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{b.summary}{/each}.
			<strong>A {MECH.A.label}</strong>
			— a cosy playroom with a window, curtains, a framed picture, toy blocks, a braided rug and the shared
			Bunny as playmate; colored toy bins sit on a wooden shelf and loose shapes rest on the rug. Tap
			a loose shape to pick it up, then tap its matching color bin: the bin glows honey and green, the
			shape lands in its tray with a happy face, 6 sparks fly and Bunny hops.
			<strong>B {MECH.B.label}</strong>
			— Bunny's workshop with turning gears, a hanging lamp, a moving conveyor belt and colored sorting
			chutes on a wooden bench. The next shape rides the belt to the star pad; tap the matching color
			chute directly (one tap, no picking) and the shape drops into the chute tray with a honey-green
			glow, 6 sparks and a Bunny hop.
			<strong>C {MECH.C.label}</strong>
			— a sunny garden with a picket fence, hills, clouds, butterflies, flowers and Bunny as gardener;
			loose shapes rest in a wooden crate and colored wicker baskets line the grass. Drag a shape into
			its matching color basket (or tap a shape, then a basket): the basket glows honey and green, the
			shape lands happy inside, 6 sparks fly and Bunny hops. Every right placement gives localized
			<code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks and
			<code>playSfx('correct')</code>; a non-final shape snaps in {SNAP_MS} ms, and the last shape of
			a board starts the {ADVANCE_MS} ms honey-pip hold (the hold pip waits empty at tap, fills at
			{PIP_DELAY_MS} ms, and the board advances when the hold ends; under reduced motion the pip fills
			instantly and the hold is kept). Every wrong group gives localized <code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble on the group and shape and
			a
			{WRONG_MS} ms lock (taps ignored synchronously, misses counted, no fail state). The 4th-board win
			card shows localized <code>levelComplete</code>/<code>cheer</code>/<code>replay</code>
			(“{m.levelComplete()}”, “{m.cheer()}”, “{m.replay()}”), <code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon stickers in a dashed frame, 3 stars
			and Play again. Shared art only: <code>ShapeArt</code> (approved <code>shape.*</code>
			stickers),
			<code>BunnyFace</code> (<code>face.happy</code>), <code>Confetti</code> and
			<code>FruitArt</code>
			for the win apple + watermelon — no new art keys or messages in this mechanics round. Play all three,
			then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Sort by color mechanics">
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
				<h2 class="proto-title">{m.sort_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips s-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip s-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="s-prompt">{promptText}</p>
				<p class="s-hint">{hintText}</p>
				<p class="s-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Bunny's toy bins ─────────────────────────────────── -->
				<div
					class="s-stage tb-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-items={totalItems}
					data-placed={placedCount}
					data-remaining={loose.length}
					data-answer={answerColor}
					data-answer-id={answerItem?.id ?? ''}
					data-answer-shape={answerItem?.shape ?? ''}
					data-completed={boardSorted ? '1' : '0'}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="tb-room" aria-hidden="true">
							<span class="tb-window">
								<i class="tb-window-sun"></i><i class="tb-window-cloud"></i>
							</span>
							<span class="tb-curtain tb-curtain-l"></span>
							<span class="tb-curtain tb-curtain-r"></span>
							<span class="tb-picture"></span>
							<span class="tb-floor"></span>
							<span class="tb-rug"></span>
						</div>
						<div class="tb-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="tb-shelf" style={`--cols:${current.buckets.length}`}>
							<div class="tb-bins" role="group" aria-label={promptText}>
								{#each current.buckets as bucket (bucket)}
									<button
										type="button"
										class="tb-bin s-bucket"
										class:good={correct && lastPick?.bucket === bucket}
										class:wrong={wrongActive && wrongBucket === bucket}
										data-color={bucket}
										aria-label={colorWord(bucket)}
										disabled={busy}
										onclick={() => pickBucket(bucket)}
									>
										<span class="tb-bin-label">{colorWord(bucket)}</span>
										<span class="tb-bin-tray" aria-hidden="true">
											{#each inBucket(bucket) as item, i (item.id)}
												<span class="s-placed tb-placed" data-placed-item={item.id}>
													<ShapeArt shape={item.shape} color={item.color} happy={true} {i} />
												</span>
											{/each}
										</span>
										{#if correct && lastPick?.bucket === bucket}
											{@render sparks('tb-burst')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
						<div class="tb-play">
							<div class="tb-loose" role="group" aria-label={promptText}>
								{#each loose as item, i (item.id)}
									<button
										type="button"
										class="tb-shape s-item"
										class:selected={selectedId === item.id}
										class:wrong={wrongActive && wrongItemId === item.id}
										data-item={item.id}
										data-color={item.color}
										data-shape={item.shape}
										aria-label={colorWord(item.color)}
										aria-pressed={selectedId === item.id}
										disabled={busy}
										onclick={(e) => onShapeClick(e, item)}
									>
										<ShapeArt
											shape={item.shape}
											color={item.color}
											happy={selectedId === item.id}
											{i}
										/>
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Sorting station ──────────────────────────────────── -->
				<div
					class="s-stage ss-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-items={totalItems}
					data-placed={placedCount}
					data-remaining={loose.length}
					data-answer={answerColor}
					data-answer-id={answerItem?.id ?? ''}
					data-answer-shape={answerItem?.shape ?? ''}
					data-completed={boardSorted ? '1' : '0'}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ss-room" aria-hidden="true">
							<span class="ss-gear ss-gear-1"></span>
							<span class="ss-gear ss-gear-2"></span>
							<span class="ss-floor"></span>
							<span class="ss-lamp">
								<i class="ss-lamp-cord"></i><i class="ss-lamp-shade"></i><i class="ss-lamp-glow"
								></i>
							</span>
						</div>
						<div class="ss-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="ss-top">
							<div class="ss-pad" class:good={correct} class:wrong={wrongActive}>
								{#if activeItem}
									<span class="ss-pad-flag" aria-hidden="true">Next</span>
								{/if}
								{#if activeItem}
									<span
										class="ss-focus"
										class:wrong={wrongActive}
										class:good={correct}
										data-focus-item={activeItem.id}
										data-color={activeItem.color}
										data-shape={activeItem.shape}
									>
										<ShapeArt
											shape={activeItem.shape}
											color={activeItem.color}
											happy={correct}
											i={0}
										/>
									</span>
								{:else if lastPick}
									<span
										class="ss-focus good"
										data-focus-item={lastPick.item.id}
										data-color={lastPick.item.color}
										data-shape={lastPick.item.shape}
									>
										<ShapeArt
											shape={lastPick.item.shape}
											color={lastPick.item.color}
											happy={true}
											i={0}
										/>
									</span>
								{/if}
							</div>
							<div class="ss-queue" aria-hidden="true">
								{#each loose.slice(1) as item, i (item.id)}
									<span class="ss-queue-item" data-queue-item={item.id}>
										<ShapeArt shape={item.shape} color={item.color} i={i + 1} />
									</span>
								{/each}
							</div>
						</div>
						<div class="ss-belt" aria-hidden="true">
							{#each ROLLERS as roller (roller)}
								<i class={`ss-roller ss-roller-${roller + 1}`}></i>
							{/each}
						</div>
						<div
							class="ss-chutes"
							role="group"
							aria-label={promptText}
							style={`--cols:${current.buckets.length}`}
						>
							{#each current.buckets as bucket (bucket)}
								<button
									type="button"
									class="ss-chute s-bucket"
									class:good={correct && lastPick?.bucket === bucket}
									class:wrong={wrongActive && wrongBucket === bucket}
									data-color={bucket}
									aria-label={colorWord(bucket)}
									disabled={busy}
									onclick={() => pickBucket(bucket)}
								>
									<span class="ss-chute-mouth" aria-hidden="true"></span>
									<span class="ss-chute-label">{colorWord(bucket)}</span>
									<span class="ss-chute-tray" aria-hidden="true">
										{#each inBucket(bucket) as item, i (item.id)}
											<span class="s-placed ss-placed" data-placed-item={item.id}>
												<ShapeArt shape={item.shape} color={item.color} happy={true} {i} />
											</span>
										{/each}
									</span>
									{#if correct && lastPick?.bucket === bucket}
										{@render sparks('ss-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Garden baskets ───────────────────────────────────── -->
				<div
					class="s-stage gb-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-items={totalItems}
					data-placed={placedCount}
					data-remaining={loose.length}
					data-answer={answerColor}
					data-answer-id={answerItem?.id ?? ''}
					data-answer-shape={answerItem?.shape ?? ''}
					data-completed={boardSorted ? '1' : '0'}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="gb-scene" aria-hidden="true">
							<span class="gb-sun"></span>
							<span class="gb-cloud gb-cloud-1"></span>
							<span class="gb-cloud gb-cloud-2"></span>
							<span class="gb-hill gb-hill-1"></span>
							<span class="gb-hill gb-hill-2"></span>
							<span class="gb-fence">
								{#each FENCE as picket (picket)}
									<i></i>
								{/each}
							</span>
							<span class="gb-butterfly gb-butterfly-1"></span>
							<span class="gb-butterfly gb-butterfly-2"></span>
							<span class="gb-flower gb-flower-1"></span>
							<span class="gb-flower gb-flower-2"></span>
							<span class="gb-flower gb-flower-3"></span>
						</div>
						<div class="gb-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="gb-play">
							<div class="gb-loose" role="group" aria-label={promptText}>
								{#each loose as item, i (item.id)}
									<button
										type="button"
										class="gb-shape s-item"
										class:selected={selectedId === item.id}
										class:wrong={wrongActive && wrongItemId === item.id}
										class:dragging={drag?.id === item.id}
										data-item={item.id}
										data-color={item.color}
										data-shape={item.shape}
										aria-label={colorWord(item.color)}
										aria-pressed={selectedId === item.id}
										disabled={busy}
										onpointerdown={(e) => onItemPointerDown(e, item)}
										onclick={(e) => onShapeClick(e, item)}
									>
										<ShapeArt
											shape={item.shape}
											color={item.color}
											happy={selectedId === item.id || drag?.id === item.id}
											{i}
										/>
									</button>
								{/each}
							</div>
						</div>
						<div
							class="gb-baskets"
							role="group"
							aria-label={promptText}
							style={`--cols:${current.buckets.length}`}
						>
							{#each current.buckets as bucket (bucket)}
								<button
									type="button"
									class="gb-basket s-bucket"
									class:over={dragOver === bucket && drag !== null}
									class:good={correct && lastPick?.bucket === bucket}
									class:wrong={wrongActive && wrongBucket === bucket}
									data-color={bucket}
									aria-label={colorWord(bucket)}
									disabled={busy}
									onclick={() => pickBucket(bucket)}
								>
									<span class="gb-basket-tray" aria-hidden="true">
										{#each inBucket(bucket) as item, i (item.id)}
											<span class="s-placed gb-placed" data-placed-item={item.id}>
												<ShapeArt shape={item.shape} color={item.color} happy={true} {i} />
											</span>
										{/each}
									</span>
									<span class="gb-basket-body" aria-hidden="true"></span>
									<span class="gb-basket-label">{colorWord(bucket)}</span>
									{#if correct && lastPick?.bucket === bucket}
										{@render sparks('gb-burst')}
									{/if}
								</button>
							{/each}
						</div>
						{#if drag && drag.moved && draggedItem}
							<div class="gb-ghost" style={`left:${drag.x}px; top:${drag.y}px;`} aria-hidden="true">
								<ShapeArt shape={draggedItem.shape} color={draggedItem.color} happy={true} i={0} />
							</div>
						{/if}
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback s-feedback"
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
					<dt>Round</dt>
					<dd data-state="round">{statePanel.round}</dd>
				</div>
				<div>
					<dt>Completed</dt>
					<dd data-state="completed">{statePanel.completed}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Sort by color">
		<h2>
			Shared art reused
			<small>
				{DEMO_COMBOS.length} distinct <code>shape.*</code> stickers across the four boards (30
				approved colour + shape stickers exist) rendered by <code>ShapeArt</code>;
				<code>BunnyFace</code>
				(<code>face.happy</code>) guest in every scene; <code>Confetti</code> on the win card and
				realistic
				<code>fruit.apple</code> + <code>fruit.watermelon</code> stickers in its dashed frame — no new
				art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_COMBOS as combo, index (combo.artKey)}
				<figure class="cue-item" data-combo={combo.artKey}>
					<span class="cue-art">
						<ShapeArt shape={combo.shape} color={combo.color} i={index} />
					</span>
					<figcaption>
						<code>{combo.artKey}</code><small class="cue-shared">shared</small>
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
	.proto-banner .proto-hint,
	.proto-banner .proto-color {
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

	.s-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.s-pips .s-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.s-pips .s-pip.full {
		transform: scale(1.12);
	}

	.s-prompt {
		margin: 0.5rem 0 0;
		text-align: center;
		font-size: 1.45rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.s-hint {
		margin: 0.2rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.s-helper {
		margin: 0.35rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.32rem 0.6rem;
		border-radius: 0.8rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.s-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.s-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared gameplay primitives ────────────────────────────────────────── */
	.s-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
	}

	.s-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.s-bucket[data-color='red'] {
		--bc: #e4574f;
		--bc-dark: #b93a34;
		--bc-soft: #fde8e6;
		--bc-ink: #8f2f2a;
	}

	.s-bucket[data-color='blue'] {
		--bc: #5aa9e6;
		--bc-dark: #3d7fb5;
		--bc-soft: #e4f2fc;
		--bc-ink: #295d86;
	}

	.s-bucket[data-color='yellow'] {
		--bc: #f2c230;
		--bc-dark: #c99a1a;
		--bc-soft: #fdf3cf;
		--bc-ink: #7e6112;
	}

	.s-bucket[data-color='green'] {
		--bc: #5da85f;
		--bc-dark: #3f7d42;
		--bc-soft: #e5f4e4;
		--bc-ink: #2f6032;
	}

	.s-bucket[data-color='orange'] {
		--bc: #ef8c3b;
		--bc-dark: #c96f22;
		--bc-soft: #fdece0;
		--bc-ink: #8a4a17;
	}

	.s-bucket[data-color='purple'] {
		--bc: #9b7ed9;
		--bc-dark: #7258b4;
		--bc-soft: #ede7fa;
		--bc-ink: #513d86;
	}

	.s-bucket.good {
		z-index: 6;
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.24);
		animation: s-bucket-pop 520ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.s-bucket.wrong {
		z-index: 6;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: s-wobble 420ms ease-in-out 1;
	}

	.s-item {
		position: relative;
		display: grid;
		place-items: center;
		aspect-ratio: 1;
		padding: 0.16rem;
		border: 2px solid #ecd9bd;
		border-radius: 1.1rem;
		background: radial-gradient(circle at 50% 42%, #fffdf7 0 60%, #f5e7d1 100%);
		box-shadow:
			0 0.2rem 0.35rem rgba(90, 55, 20, 0.16),
			inset 0 -0.12rem 0 rgba(160, 120, 70, 0.18);
		color: inherit;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			opacity 180ms ease;
	}

	.s-item :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.s-item:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.s-item:disabled {
		cursor: default;
	}

	.s-item.selected {
		z-index: 5;
		border-color: #f5a623;
		transform: translateY(-0.28rem) scale(1.06);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.3),
			0 0.45rem 0.8rem rgba(140, 90, 20, 0.22);
	}

	.s-item.wrong {
		z-index: 5;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: s-wobble 420ms ease-in-out 1;
	}

	.s-item.dragging {
		opacity: 0.32;
		transform: scale(0.94);
		box-shadow: none;
	}

	.s-placed {
		display: block;
		flex: none;
	}

	.s-placed :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.s-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 8;
		pointer-events: none;
	}

	.s-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: s-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.s-spark:nth-child(2n) {
		background: #ffd166;
	}

	.s-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.s-feedback {
		margin-bottom: 0.1rem;
	}

	.s-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.s-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.85rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.1rem;
		background: rgb(255, 250, 240);
	}

	.s-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.s-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.s-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.s-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.s-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.s-done p {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
	}

	/* ── A — Bunny's toy bins (tb-) ────────────────────────────────────────── */
	.tb-stage {
		background: linear-gradient(180deg, #ffe4c6 0%, #fff1dd 44%, #f8ddb6 72%, #ecc38e 100%);
		padding: 0.45rem 0.55rem 0.75rem;
	}

	.tb-room {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.tb-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 5.4rem;
		border-top: 0.22rem solid #a86d34;
		background:
			repeating-linear-gradient(90deg, #d9a363 0 4.5rem, #c98f4d 4.5rem 4.66rem),
			linear-gradient(180deg, #d9a363, #bd8145);
	}

	.tb-rug {
		position: absolute;
		left: 8%;
		right: 8%;
		bottom: 0.45rem;
		height: 7rem;
		border-radius: 50%;
		background: repeating-radial-gradient(
			ellipse at 50% 50%,
			#f6b5b5 0 0.5rem,
			#fff3dd 0.5rem 1rem,
			#b9a3e6 1rem 1.3rem,
			#fff3dd 1.3rem 1.85rem
		);
		box-shadow:
			0 0.25rem 0.5rem rgba(80, 45, 15, 0.2),
			inset 0 0 0 0.18rem rgba(255, 253, 247, 0.6);
		opacity: 0.95;
	}

	.tb-window {
		position: absolute;
		top: 0.85rem;
		left: 0.95rem;
		width: 5.1rem;
		height: 4.2rem;
		border-radius: 0.75rem;
		border: 0.34rem solid #b98a5a;
		background: linear-gradient(180deg, #b7e0fb 0%, #e6f6ff 70%, #c2e7c0 100%);
		box-shadow:
			inset 0 0.15rem 0.3rem rgba(255, 255, 255, 0.6),
			0 0.25rem 0.4rem rgba(80, 50, 20, 0.16);
		overflow: hidden;
	}

	.tb-window::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.16rem;
		margin-left: -0.08rem;
		background: #e3c9a3;
	}

	.tb-window::after {
		content: '';
		position: absolute;
		top: 50%;
		left: 0;
		right: 0;
		height: 0.16rem;
		margin-top: -0.08rem;
		background: #e3c9a3;
	}

	.tb-window-sun {
		position: absolute;
		top: 0.38rem;
		right: 0.45rem;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0 0.28rem rgba(255, 226, 130, 0.45);
		animation: s-sun-pulse 3.6s ease-in-out infinite;
	}

	.tb-window-cloud {
		position: absolute;
		top: 1.05rem;
		left: 0.35rem;
		width: 1.5rem;
		height: 0.5rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0.45rem 0.12rem 0 -0.08rem #ffffff;
	}

	.tb-curtain {
		position: absolute;
		top: 0.6rem;
		width: 1.2rem;
		height: 4.7rem;
		border-radius: 0.35rem 0.35rem 999px 999px;
		background: repeating-linear-gradient(90deg, #f4a3a3 0 0.38rem, #f9c8c8 0.38rem 0.76rem);
		box-shadow: 0 0.2rem 0.35rem rgba(90, 40, 40, 0.16);
		transform-origin: 50% 0;
		animation: s-curtain-sway 4.8s ease-in-out infinite;
	}

	.tb-curtain-l {
		left: 0.45rem;
	}

	.tb-curtain-r {
		left: 5.05rem;
		animation-delay: -2.2s;
	}

	.tb-picture {
		position: absolute;
		top: 1rem;
		right: 1.05rem;
		width: 4.4rem;
		height: 3.1rem;
		border-radius: 0.55rem;
		border: 0.28rem solid #b98a5a;
		background:
			radial-gradient(circle at 72% 28%, #ffd24a 0 0.42rem, transparent 0.45rem),
			linear-gradient(160deg, #bfe3fb 0 55%, #9fd175 55% 100%);
		box-shadow: 0 0.22rem 0.4rem rgba(80, 50, 20, 0.18);
	}

	.tb-bunny {
		position: absolute;
		top: 1.05rem;
		left: 0;
		right: 0;
		z-index: 3;
		width: 4.1rem;
		height: 4.1rem;
		margin: 0 auto;
	}

	.tb-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tb-bunny.hop {
		animation: s-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.tb-shelf {
		position: relative;
		z-index: 3;
		margin: 5.9rem 0.55rem 0;
		padding: 0.32rem 0.45rem 0.5rem;
		border-radius: 0.9rem;
		border: 2px solid #b07436;
		background: linear-gradient(180deg, #e2b376, #c98f4d);
		box-shadow:
			0 0.42rem 0 #a86d34,
			0 0.65rem 0.9rem rgba(80, 45, 15, 0.22),
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.4);
	}

	.tb-bins {
		display: grid;
		grid-template-columns: repeat(var(--cols, 2), minmax(0, 1fr));
		gap: 0.45rem;
		align-items: end;
		max-width: 34rem;
		margin: 0 auto;
	}

	.tb-bin {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.22rem;
		min-width: 0;
		min-height: 5.2rem;
		padding: 0.55rem 0.28rem 0.35rem;
		border-radius: 0.65rem 0.65rem 0.95rem 0.95rem;
		border: 2px solid rgba(255, 253, 247, 0.72);
		background: linear-gradient(180deg, var(--bc) 0%, var(--bc-dark) 100%);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.38),
			inset 0 -0.18rem 0 rgba(0, 0, 0, 0.12),
			0 0.22rem 0.35rem rgba(60, 35, 15, 0.22);
		color: #ffffff;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.tb-bin::before {
		content: '';
		position: absolute;
		top: 0.2rem;
		left: 50%;
		width: 46%;
		height: 0.24rem;
		margin-left: -23%;
		border-radius: 999px;
		background: rgba(40, 25, 10, 0.24);
		box-shadow: 0 0.05rem 0 rgba(255, 255, 255, 0.24);
	}

	.tb-bin:disabled {
		cursor: default;
	}

	.tb-bin.good {
		border-color: #5da85f;
	}

	.tb-bin-label {
		position: relative;
		z-index: 2;
		max-width: 100%;
		padding: 0.05rem 0.36rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.94);
		color: #4a342e;
		font-size: clamp(0.5rem, 1.55vw, 0.72rem);
		font-weight: 800;
		line-height: 1.35;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		box-shadow: 0 0.1rem 0.2rem rgba(40, 20, 5, 0.18);
	}

	.tb-bin-tray {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.04rem;
		width: 100%;
		min-height: 1.55rem;
		padding: 0.08rem 0.1rem;
		border-radius: 0.45rem;
		background: rgba(255, 253, 247, 0.34);
		box-shadow: inset 0 0.1rem 0.2rem rgba(40, 25, 10, 0.2);
	}

	.tb-bin .s-placed {
		width: 1.35rem;
		height: 1.35rem;
	}

	.tb-play {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 5.6rem;
		margin: 0.85rem 0.55rem 0;
		padding: 0.45rem 0.35rem;
	}

	.tb-loose {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.5rem 0.55rem;
		width: 100%;
		max-width: 30rem;
		margin: 0 auto;
	}

	.tb-shape {
		width: clamp(3rem, 9.5vw, 4rem);
	}

	/* ── B — Sorting station (ss-) ─────────────────────────────────────────── */
	.ss-stage {
		background: linear-gradient(180deg, #cfe7f8 0%, #e6f2fa 34%, #f7e6c8 62%, #eccb9c 100%);
		padding: 0.45rem 0.55rem 0.8rem;
	}

	.ss-room {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.ss-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 3.4rem;
		border-top: 0.2rem solid #a86d34;
		background:
			repeating-linear-gradient(90deg, #d9a363 0 4.5rem, #c98f4d 4.5rem 4.66rem),
			linear-gradient(180deg, #d9a363, #bd8145);
	}

	.ss-gear {
		position: absolute;
		border-radius: 50%;
		border: 0.34rem dashed #7f99ab;
		background: repeating-conic-gradient(#9fb7c8 0 16deg, #c6d8e4 16deg 32deg);
		box-shadow: 0 0.25rem 0.45rem rgba(50, 70, 85, 0.2);
		animation: s-gear-spin 16s linear infinite;
	}

	.ss-gear-1 {
		top: 1rem;
		right: 1rem;
		width: 4.5rem;
		height: 4.5rem;
	}

	.ss-gear-2 {
		top: 2.55rem;
		right: 4.7rem;
		width: 2.7rem;
		height: 2.7rem;
		border-width: 0.26rem;
		animation-duration: 11s;
		animation-direction: reverse;
	}

	.ss-lamp {
		position: absolute;
		top: 0;
		left: 44%;
		width: 3.4rem;
		height: 3.5rem;
		transform-origin: 50% 0;
		animation: s-lamp-sway 4.2s ease-in-out infinite;
	}

	.ss-lamp-cord {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.14rem;
		height: 1.2rem;
		margin-left: -0.07rem;
		background: #8a6a4a;
	}

	.ss-lamp-shade {
		position: absolute;
		left: 50%;
		top: 1.1rem;
		width: 2.8rem;
		height: 1.25rem;
		margin-left: -1.4rem;
		clip-path: polygon(24% 0, 76% 0, 100% 100%, 0 100%);
		background: linear-gradient(180deg, #f5a623, #d98a1f);
		border-radius: 0.2rem;
	}

	.ss-lamp-glow {
		position: absolute;
		left: 50%;
		top: 2.25rem;
		width: 2.6rem;
		height: 1.1rem;
		margin-left: -1.3rem;
		background: radial-gradient(ellipse at top, rgba(255, 226, 130, 0.75), transparent 72%);
	}

	.ss-bunny {
		position: absolute;
		top: 1.05rem;
		left: 1.15rem;
		z-index: 3;
		width: 4rem;
		height: 4rem;
	}

	.ss-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-bunny.hop {
		animation: s-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ss-top {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
		min-height: 5.6rem;
		margin: 3.35rem auto 0;
	}

	.ss-pad {
		position: relative;
		flex: none;
		display: grid;
		place-items: center;
		width: 5.5rem;
		height: 5.5rem;
		border-radius: 50%;
		border: 2px solid #e2b78a;
		background: radial-gradient(circle at 50% 40%, #fffdf7 0 52%, #ffe9b8 76%, #f2c067 100%);
		box-shadow:
			0 0.35rem 0.7rem rgba(90, 55, 20, 0.2),
			inset 0 0 0 0.28rem rgba(255, 255, 255, 0.55);
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.ss-pad.good {
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0.45rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: s-pad-pop 520ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ss-pad.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
	}

	.ss-pad-flag {
		position: absolute;
		top: -0.55rem;
		left: 50%;
		z-index: 3;
		padding: 0.05rem 0.45rem;
		border-radius: 999px;
		background: #4a342e;
		color: #fff7ec;
		font-size: 0.56rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		white-space: nowrap;
		box-shadow: 0 0.15rem 0.3rem rgba(40, 25, 10, 0.25);
		transform: translateX(-50%);
	}

	.ss-focus {
		display: block;
		width: 4.2rem;
		height: 4.2rem;
	}

	.ss-focus :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-focus.wrong {
		animation: s-wobble 420ms ease-in-out 1;
	}

	.ss-queue {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		min-width: 4.2rem;
		max-width: 13.5rem;
		min-height: 3.2rem;
		padding: 0.3rem 0.5rem;
		border-radius: 999px;
		border: 2px solid #495963;
		background: repeating-linear-gradient(90deg, #6b7d8a 0 0.55rem, #566772 0.55rem 1.1rem);
		box-shadow:
			inset 0 0.16rem 0.25rem rgba(255, 255, 255, 0.18),
			0 0.25rem 0.45rem rgba(50, 40, 30, 0.22);
		overflow: hidden;
	}

	.ss-queue-item {
		display: block;
		flex: none;
		width: 2.35rem;
		height: 2.35rem;
		padding: 0.14rem;
		border-radius: 0.65rem;
		border: 1.5px solid #e2cba8;
		background: radial-gradient(circle at 50% 42%, #fffdf7 0 62%, #f1e2c9 100%);
		box-shadow: 0 0.12rem 0.2rem rgba(40, 30, 20, 0.2);
	}

	.ss-queue-item :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-belt {
		position: relative;
		z-index: 3;
		height: 1.55rem;
		margin: 0.55rem 1.1rem 0;
		border-radius: 999px;
		border: 2px solid #46545f;
		background: repeating-linear-gradient(90deg, #6b7d8a 0 0.8rem, #566772 0.8rem 1.6rem);
		background-size: 1.6rem 100%;
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.18),
			0 0.3rem 0.5rem rgba(60, 40, 20, 0.22);
		animation: s-belt-move 1.8s linear infinite;
	}

	.ss-roller {
		position: absolute;
		bottom: -0.62rem;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		border: 2px solid #46545f;
		background: radial-gradient(circle at 38% 34%, #e8eef2 0 24%, #9fb2bf 26% 62%, #5d707d 100%);
	}

	.ss-roller-1 {
		left: 6%;
	}

	.ss-roller-2 {
		left: 34%;
	}

	.ss-roller-3 {
		left: 61%;
	}

	.ss-roller-4 {
		left: 86%;
	}

	.ss-chutes {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(var(--cols, 2), minmax(0, 1fr));
		gap: 0.45rem;
		align-items: end;
		max-width: 34rem;
		margin: 1.05rem auto 0;
	}

	.ss-chute {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		min-width: 0;
		min-height: 5.9rem;
		padding: 0.32rem 0.26rem 0.35rem;
		border-radius: 0.8rem 0.8rem 1rem 1rem;
		border: 2px solid #b07436;
		background: linear-gradient(180deg, #e7bc82, #c98f4d);
		box-shadow:
			0 0.3rem 0 #a86d34,
			0 0.45rem 0.7rem rgba(80, 45, 15, 0.2),
			inset 0 0.14rem 0 rgba(255, 244, 225, 0.5);
		color: #4a342e;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.ss-chute:disabled {
		cursor: default;
	}

	.ss-chute-mouth {
		display: block;
		width: 82%;
		height: 1.05rem;
		border-radius: 999px;
		border: 2px solid rgba(255, 253, 247, 0.72);
		background: linear-gradient(180deg, var(--bc), var(--bc-dark));
		box-shadow:
			inset 0 0.16rem 0.28rem rgba(0, 0, 0, 0.22),
			0 0.08rem 0.16rem rgba(255, 255, 255, 0.25);
	}

	.ss-chute-label {
		max-width: 100%;
		padding: 0.04rem 0.36rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.94);
		color: #4a342e;
		font-size: clamp(0.5rem, 1.55vw, 0.72rem);
		font-weight: 800;
		line-height: 1.35;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		box-shadow: 0 0.1rem 0.2rem rgba(40, 20, 5, 0.18);
	}

	.ss-chute-tray {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.04rem;
		width: 100%;
		min-height: 1.55rem;
		padding: 0.08rem 0.1rem;
		border-radius: 0.45rem;
		background: rgba(255, 253, 247, 0.42);
		box-shadow: inset 0 0.1rem 0.2rem rgba(40, 25, 10, 0.18);
	}

	.ss-chute .s-placed {
		width: 1.35rem;
		height: 1.35rem;
	}

	.ss-chute.good {
		border-color: #5da85f;
	}

	/* ── C — Garden baskets (gb-) ──────────────────────────────────────────── */
	.gb-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 26%,
			#d4efc0 48%,
			#a9d888 70%,
			#8fc46e 100%
		);
		padding: 0.45rem 0.55rem 0.8rem;
	}

	.gb-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.gb-sun {
		position: absolute;
		top: 0.65rem;
		right: 1.6rem;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: s-sun-pulse 3.6s ease-in-out infinite;
	}

	.gb-cloud {
		position: absolute;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: s-cloud-drift 12s ease-in-out infinite alternate;
	}

	.gb-cloud-1 {
		top: 1.15rem;
		left: 32%;
	}

	.gb-cloud-2 {
		top: 2.15rem;
		left: 58%;
		width: 2.6rem;
		height: 0.78rem;
		animation-direction: alternate-reverse;
		animation-duration: 14s;
	}

	.gb-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.gb-hill-1 {
		top: 2.9rem;
		left: -8%;
		width: 62%;
		height: 4rem;
		background: #b4dd8c;
	}

	.gb-hill-2 {
		top: 2.5rem;
		right: -10%;
		width: 68%;
		height: 4.4rem;
		background: #9fd175;
	}

	.gb-fence {
		position: absolute;
		top: 4.15rem;
		left: 0;
		right: 0;
		z-index: 1;
		display: flex;
		justify-content: space-around;
		height: 2rem;
	}

	.gb-fence i {
		width: 0.72rem;
		height: 2rem;
		background: #fff7ea;
		clip-path: polygon(50% 0, 100% 22%, 100% 100%, 0 100%, 0 22%);
		box-shadow: inset 0 -0.16rem 0 #e8d4b6;
	}

	.gb-fence::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0.55rem;
		height: 0.3rem;
		background: #eed9bb;
		box-shadow: 0 0.75rem 0 #eed9bb;
	}

	.gb-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: s-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.gb-butterfly-1 {
		top: 1.6rem;
		left: 26%;
	}

	.gb-butterfly-2 {
		top: 2.7rem;
		left: 68%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.gb-butterfly::before,
	.gb-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.gb-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.gb-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.gb-flower {
		position: absolute;
		z-index: 2;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.45rem 0 0 -0.13rem #ffffff,
			-0.45rem 0 0 -0.13rem #ffffff,
			0 0.45rem 0 -0.13rem #ffffff,
			0 -0.45rem 0 -0.13rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
	}

	.gb-flower-1 {
		top: 5.9rem;
		left: 0.7rem;
	}

	.gb-flower-2 {
		top: 5.9rem;
		right: 0.7rem;
	}

	.gb-flower-3 {
		top: 6.15rem;
		left: 30%;
	}

	.gb-bunny {
		position: absolute;
		top: 0.95rem;
		left: 1.15rem;
		z-index: 3;
		width: 4rem;
		height: 4rem;
	}

	.gb-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gb-bunny.hop {
		animation: s-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gb-play {
		position: relative;
		z-index: 4;
		max-width: 30rem;
		margin: 6.4rem auto 0;
		padding: 0.45rem 0.5rem;
		border-radius: 1rem;
		border: 2px solid #b07436;
		background: linear-gradient(180deg, #e7bc82, #cf9657);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 244, 225, 0.55),
			0 0.3rem 0.6rem rgba(80, 45, 15, 0.22);
	}

	.gb-loose {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.45rem 0.55rem;
		width: 100%;
	}

	.gb-shape {
		width: clamp(2.95rem, 9vw, 3.85rem);
		touch-action: none;
	}

	.gb-baskets {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(var(--cols, 2), minmax(0, 1fr));
		gap: 0.4rem;
		align-items: end;
		max-width: 34rem;
		margin: 0.8rem auto 0;
	}

	.gb-basket {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.18rem;
		min-width: 0;
		min-height: 5.1rem;
		padding: 0.1rem 0.16rem 0.22rem;
		border: 2px solid transparent;
		border-radius: 0.9rem;
		background: transparent;
		color: #4a342e;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			background 180ms ease,
			box-shadow 180ms ease;
	}

	.gb-basket:disabled {
		cursor: default;
	}

	.gb-basket-tray {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: center;
		gap: 0.02rem;
		width: 100%;
		min-height: 1.45rem;
		padding: 0 0.18rem;
		margin-bottom: -0.5rem;
	}

	.gb-basket-tray .s-placed {
		width: 1.3rem;
		height: 1.3rem;
	}

	.gb-basket-body {
		position: relative;
		z-index: 1;
		display: block;
		width: 100%;
		height: 2.55rem;
		border-radius: 0.45rem 0.45rem 1.25rem 1.25rem;
		border: 2px solid #b07436;
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.22) 0 2px, transparent 2px 7px),
			linear-gradient(180deg, #f6dfbc 0%, #e5b87d 48%, #c88d4c 100%);
		box-shadow:
			inset 0 0.2rem 0.3rem rgba(255, 244, 225, 0.6),
			0 0.25rem 0.4rem rgba(80, 45, 15, 0.22);
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.gb-basket-body::before {
		content: '';
		position: absolute;
		top: -0.28rem;
		left: -0.12rem;
		right: -0.12rem;
		height: 0.62rem;
		border-radius: 999px;
		border: 2px solid rgba(255, 253, 247, 0.75);
		background: linear-gradient(180deg, var(--bc), var(--bc-dark));
		box-shadow: 0 0.12rem 0.22rem rgba(40, 25, 10, 0.2);
	}

	.gb-basket-body::after {
		content: '';
		position: absolute;
		left: 12%;
		right: 12%;
		bottom: 0.38rem;
		height: 0.16rem;
		border-radius: 999px;
		background: rgba(90, 52, 20, 0.25);
		box-shadow: 0 -0.62rem 0 rgba(90, 52, 20, 0.22);
	}

	.gb-basket-label {
		max-width: 100%;
		padding: 0.04rem 0.36rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.94);
		color: #4a342e;
		font-size: clamp(0.5rem, 1.55vw, 0.72rem);
		font-weight: 800;
		line-height: 1.35;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		box-shadow: 0 0.1rem 0.2rem rgba(40, 20, 5, 0.18);
	}

	.gb-basket.over .gb-basket-body {
		transform: translateY(-0.22rem) scale(1.04);
		border-color: var(--bc);
		box-shadow:
			0 0 0 0.2rem var(--bc),
			0 0 0 0.38rem rgba(255, 253, 247, 0.65),
			0 0.35rem 0.6rem rgba(80, 45, 15, 0.22);
	}

	.gb-basket.good {
		background: rgba(255, 253, 247, 0.38);
	}

	.gb-basket.good .gb-basket-body {
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0.45rem 0.8rem rgba(140, 90, 20, 0.24);
		animation: s-bucket-pop 520ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gb-basket.wrong {
		background: rgba(253, 232, 230, 0.55);
	}

	.gb-basket.wrong .gb-basket-body {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: s-wobble 420ms ease-in-out 1;
	}

	.gb-burst {
		top: 38%;
	}

	.gb-ghost {
		position: fixed;
		z-index: 90;
		width: 4.2rem;
		height: 4.2rem;
		margin-top: -2.1rem;
		margin-left: -2.1rem;
		pointer-events: none;
		filter: drop-shadow(0 0.45rem 0.6rem rgba(80, 45, 15, 0.32));
		transform: scale(1.06) rotate(-3deg);
	}

	.gb-ghost :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes s-bucket-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.32rem) scale(1.06);
		}
		70% {
			transform: translateY(0.04rem) scale(0.99);
		}
		100% {
			transform: translateY(-0.08rem) scale(1.02);
		}
	}

	@keyframes s-pad-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.08) rotate(-2deg);
		}
		100% {
			transform: scale(1.03);
		}
	}

	@keyframes s-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-5deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	@keyframes s-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.8rem) rotate(-4deg);
		}
		65% {
			transform: translateY(0) rotate(3deg);
		}
		82% {
			transform: translateY(-0.3rem) rotate(-1deg);
		}
	}

	@keyframes s-spark-fly {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
		}
		20% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1)
				rotate(var(--rot));
		}
	}

	@keyframes s-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.92;
		}
		50% {
			transform: scale(1.07);
			opacity: 1;
		}
	}

	@keyframes s-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes s-curtain-sway {
		0%,
		100% {
			transform: rotate(-2deg);
		}
		50% {
			transform: rotate(2deg);
		}
	}

	@keyframes s-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-4deg);
		}
		35% {
			transform: translate(0.4rem, -0.32rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.22rem, -0.55rem) rotate(-3deg);
		}
	}

	@keyframes s-gear-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes s-lamp-sway {
		0%,
		100% {
			transform: rotate(-2.4deg);
		}
		50% {
			transform: rotate(2.4deg);
		}
	}

	@keyframes s-belt-move {
		from {
			background-position: 0 0;
		}
		to {
			background-position: 1.6rem 0;
		}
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
		grid-template-columns: repeat(7, minmax(0, 1fr));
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
		font-size: 0.6rem;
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
			padding: 0.8rem 0.75rem 0.75rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.s-prompt {
			font-size: 1.3rem;
		}

		.s-helper {
			font-size: 0.84rem;
		}

		.s-stage {
			border-radius: 1.15rem;
		}

		.s-burst {
			width: 0.42rem;
			height: 0.42rem;
		}

		.s-spark {
			width: 0.42rem;
			height: 0.42rem;
		}

		.s-placed {
			width: 1.05rem;
			height: 1.05rem;
		}

		/* A */
		.tb-stage {
			padding: 0.35rem 0.35rem 0.65rem;
		}

		.tb-window {
			top: 0.7rem;
			left: 0.6rem;
			width: 3.9rem;
			height: 3.2rem;
			border-width: 0.26rem;
		}

		.tb-curtain {
			top: 0.5rem;
			width: 0.92rem;
			height: 3.6rem;
		}

		.tb-curtain-l {
			left: 0.25rem;
		}

		.tb-curtain-r {
			left: 3.66rem;
		}

		.tb-picture {
			top: 0.8rem;
			right: 0.65rem;
			width: 3.3rem;
			height: 2.35rem;
			border-width: 0.22rem;
		}

		.tb-bunny {
			top: 0.8rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.tb-shelf {
			margin: 4.55rem 0.12rem 0;
			padding: 0.28rem 0.2rem 0.42rem;
		}

		.tb-bins {
			gap: 0.25rem;
		}

		.tb-bin {
			min-height: 4.75rem;
			padding: 0.5rem 0.14rem 0.28rem;
			border-radius: 0.55rem 0.55rem 0.8rem 0.8rem;
		}

		.tb-bin-label {
			padding: 0.04rem 0.2rem;
		}

		.tb-bin-tray {
			min-height: 1.35rem;
			padding: 0.06rem 0.04rem;
		}

		.tb-bin .s-placed {
			width: 1.1rem;
			height: 1.1rem;
		}

		.tb-play {
			min-height: 4.4rem;
			margin: 0.55rem 0 0;
			padding: 0.3rem 0.05rem;
		}

		.tb-loose {
			gap: 0.25rem;
		}

		.tb-shape {
			width: 2.9rem;
			height: 2.9rem;
		}

		.tb-floor {
			height: 4.4rem;
		}

		.tb-rug {
			height: 5.8rem;
		}

		/* B */
		.ss-stage {
			padding: 0.35rem 0.35rem 0.7rem;
		}

		.ss-bunny {
			top: 0.8rem;
			left: 0.7rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.ss-gear-1 {
			top: 0.8rem;
			right: 0.7rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.ss-gear-2 {
			top: 2.15rem;
			right: 3.45rem;
			width: 2rem;
			height: 2rem;
		}

		.ss-lamp {
			left: 40%;
			width: 2.8rem;
			height: 3rem;
		}

		.ss-top {
			gap: 0.45rem;
			min-height: 4.8rem;
			margin: 2.95rem auto 0;
		}

		.ss-pad {
			width: 4.7rem;
			height: 4.7rem;
		}

		.ss-focus {
			width: 3.6rem;
			height: 3.6rem;
		}

		.ss-queue {
			gap: 0.2rem;
			min-width: 3rem;
			min-height: 2.7rem;
			padding: 0.22rem 0.32rem;
		}

		.ss-queue-item {
			width: 1.85rem;
			height: 1.85rem;
			padding: 0.1rem;
			border-radius: 0.5rem;
		}

		.ss-belt {
			height: 1.3rem;
			margin: 0.5rem 0.5rem 0;
		}

		.ss-roller {
			bottom: -0.56rem;
			width: 1rem;
			height: 1rem;
		}

		.ss-chutes {
			gap: 0.25rem;
			margin-top: 0.95rem;
		}

		.ss-chute {
			gap: 0.15rem;
			min-height: 5.15rem;
			padding: 0.28rem 0.14rem 0.28rem;
			border-radius: 0.65rem 0.65rem 0.85rem 0.85rem;
		}

		.ss-chute-mouth {
			height: 0.85rem;
			width: 86%;
		}

		.ss-chute-label {
			padding: 0.04rem 0.18rem;
		}

		.ss-chute-tray {
			min-height: 1.35rem;
			padding: 0.06rem 0.04rem;
		}

		.ss-chute .s-placed {
			width: 1.1rem;
			height: 1.1rem;
		}

		/* C */
		.gb-stage {
			padding: 0.35rem 0.35rem 0.7rem;
		}

		.gb-sun {
			top: 0.55rem;
			right: 1rem;
			width: 2.2rem;
			height: 2.2rem;
		}

		.gb-cloud-1 {
			top: 1rem;
			left: 34%;
			width: 2.8rem;
			height: 0.8rem;
		}

		.gb-cloud-2 {
			top: 1.9rem;
			left: 58%;
			width: 2rem;
			height: 0.62rem;
		}

		.gb-hill-1 {
			top: 2.5rem;
			height: 3.3rem;
		}

		.gb-hill-2 {
			top: 2.15rem;
			height: 3.6rem;
		}

		.gb-fence {
			top: 3.75rem;
			height: 1.75rem;
		}

		.gb-fence i {
			width: 0.58rem;
			height: 1.75rem;
		}

		.gb-butterfly-1 {
			top: 1.45rem;
			left: 32%;
		}

		.gb-butterfly-2 {
			top: 2.4rem;
			left: 68%;
		}

		.gb-flower-1 {
			top: 5.55rem;
			left: 0.45rem;
		}

		.gb-flower-2 {
			top: 5.55rem;
			right: 0.45rem;
		}

		.gb-flower-3 {
			top: 5.7rem;
			left: 32%;
		}

		.gb-bunny {
			top: 0.8rem;
			left: 0.7rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.gb-play {
			margin: 5.9rem 0 0;
			padding: 0.28rem 0.12rem;
		}

		.gb-loose {
			gap: 0.2rem;
		}

		.gb-shape {
			width: 2.75rem;
			height: 2.75rem;
		}

		.gb-baskets {
			gap: 0.25rem;
			margin-top: 0.6rem;
		}

		.gb-basket {
			gap: 0.12rem;
			min-height: 4.7rem;
			padding: 0.08rem 0.08rem 0.16rem;
		}

		.gb-basket-body {
			height: 2.2rem;
		}

		.gb-basket-body::before {
			height: 0.52rem;
			top: -0.22rem;
		}

		.gb-basket-tray {
			min-height: 1.25rem;
			padding: 0 0.08rem;
			margin-bottom: -0.42rem;
		}

		.gb-basket-tray .s-placed {
			width: 1.05rem;
			height: 1.05rem;
		}

		.gb-basket-label {
			padding: 0.04rem 0.18rem;
		}

		.gb-ghost {
			width: 3.6rem;
			height: 3.6rem;
			margin-top: -1.8rem;
			margin-left: -1.8rem;
		}

		/* Win card + tray + switcher */
		.s-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.s-done h2 {
			font-size: 1.35rem;
		}

		.cue-grid {
			grid-template-columns: repeat(4, minmax(0, 1fr));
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
		.proto-shell :global(.idle-bob-btn),
		.tb-bunny.hop,
		.tb-window-sun,
		.tb-curtain,
		.tb-bin.good,
		.tb-bin.wrong,
		.tb-shape.selected,
		.tb-shape.wrong,
		.ss-bunny.hop,
		.ss-gear,
		.ss-lamp,
		.ss-belt,
		.ss-pad.good,
		.ss-pad.wrong,
		.ss-focus.wrong,
		.ss-chute.good,
		.ss-chute.wrong,
		.gb-bunny.hop,
		.gb-sun,
		.gb-cloud,
		.gb-butterfly,
		.gb-shape.selected,
		.gb-shape.wrong,
		.gb-basket.good .gb-basket-body,
		.gb-basket.wrong .gb-basket-body,
		.s-bucket.good,
		.s-bucket.wrong,
		.s-spark,
		.s-burst,
		.s-win-art,
		.s-win-cue :global(svg) {
			animation: none !important;
		}

		.s-burst {
			display: none !important;
		}

		.s-item.wrong,
		.ss-focus.wrong,
		.ss-pad.good,
		.ss-pad.wrong,
		.tb-bunny.hop,
		.ss-bunny.hop,
		.gb-bunny.hop,
		.s-bucket.good,
		.s-bucket.wrong,
		.gb-basket.good .gb-basket-body,
		.gb-basket.wrong .gb-basket-body {
			transform: none !important;
		}
	}
</style>
