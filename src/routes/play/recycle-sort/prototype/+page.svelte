<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Recycle sort redesign, round 2 (sorting station
	 * interaction + sticker/UI iterations).
	 * Round 1 picked "A Park sorting station"; round 2 iterates three takes on
	 * that same sorting-station family over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared RecycleArt,
	 * BunnyFace (face.happy), FruitArt (apple + watermelon win card) and Confetti:
	 *   A Meadow morning tap        — bright morning park, tap bins or drag item (mg-).
	 *   B Golden hour lift & place  — sunset park, lift item then tap bin or drag (gh-).
	 *   C Lantern night drag & drop — twilight park, drag item into lantern bin or tap-select (nl-).
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_ITEMS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey,
		type RecycleDemoBoard
	} from '#lib/recycle-sort-prototype.js';
	import type { BinId } from '#lib/recycle-sort.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import RecycleArt from '#lib/components/RecycleArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const DRAG_THRESHOLD = 10;
	const SPARKS = [
		{ x: '-2.1rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '1.9rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.1rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2rem', r: '-10deg', d: 55 }
	] as const;
	const GOLDEN_BULBS = [
		{ left: '8%', top: '0.9rem', color: '#ffd66e', delay: 0 },
		{ left: '22%', top: '1.55rem', color: '#ff9f7a', delay: 260 },
		{ left: '36%', top: '1.95rem', color: '#9fd8ff', delay: 520 },
		{ left: '50%', top: '2.1rem', color: '#ffd66e', delay: 140 },
		{ left: '64%', top: '1.95rem', color: '#b8e986', delay: 640 },
		{ left: '78%', top: '1.55rem', color: '#ff9f7a', delay: 380 },
		{ left: '92%', top: '0.9rem', color: '#ffd66e', delay: 800 }
	] as const;
	const NIGHT_STARS = [
		{ left: '5%', top: '9%', size: 3, delay: 0 },
		{ left: '13%', top: '22%', size: 2, delay: 420 },
		{ left: '21%', top: '8%', size: 2.5, delay: 900 },
		{ left: '30%', top: '18%', size: 2, delay: 220 },
		{ left: '38%', top: '6%', size: 3, delay: 1300 },
		{ left: '47%', top: '15%', size: 2, delay: 640 },
		{ left: '55%', top: '7%', size: 2.5, delay: 1080 },
		{ left: '64%', top: '20%', size: 2, delay: 300 },
		{ left: '73%', top: '9%', size: 3, delay: 760 },
		{ left: '82%', top: '24%', size: 2, delay: 1500 },
		{ left: '89%', top: '12%', size: 2.5, delay: 500 },
		{ left: '94%', top: '31%', size: 2, delay: 1180 }
	] as const;

	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/recycle-sort', { locale }));

	// ── Shared round state (all three iterations use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<BinId | null>(null);
	let wrongValue = $state<BinId | null>(null);
	let misses = $state(0);
	// Pick/lift + drag state shared by B (lift & place) and C (drag & drop).
	let lifted = $state(false);
	let dragging = $state(false);
	let hoverBin = $state<BinId | null>(null);
	let ghost = $state<{ x: number; y: number } | null>(null);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.recycle_prompt());
	const hintText = $derived(m.recycle_hint());
	const helperText = $derived(
		correct
			? m.correctTap()
			: wrongActive
				? active.helperWrong
				: lifted
					? active.helperPicked
					: active.helperIdle
	);

	function labelFor(value: BinId): string {
		if (value === 'paper') return m.recycle_paper();
		if (value === 'plastic') return m.recycle_plastic();
		return m.recycle_trash();
	}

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

	// ── Drag state (pointer events on the item, window move/up/cancel) ──────
	let pointerId = -1;
	let dragMoved = false;
	let dragStartX = 0;
	let dragStartY = 0;
	let suppressClick = false;

	function resetDrag(): void {
		pointerId = -1;
		dragMoved = false;
		suppressClick = false;
		dragging = false;
		hoverBin = null;
		ghost = null;
	}

	function binAtPoint(x: number, y: number): BinId | null {
		if (typeof document === 'undefined') return null;
		for (const el of document.querySelectorAll('.rx-stage .rx-option')) {
			const r = el.getBoundingClientRect();
			if (x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6) {
				const bin = el.getAttribute('data-bin');
				if (bin === 'paper' || bin === 'plastic' || bin === 'trash') return bin;
			}
		}
		return null;
	}

	function itemPointerDown(event: PointerEvent): void {
		if (!alive || done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (event.pointerType === 'touch' && !active.drag) return;
		pointerId = event.pointerId;
		dragMoved = false;
		suppressClick = false;
		dragStartX = event.clientX;
		dragStartY = event.clientY;
		dragging = false;
		hoverBin = null;
		ghost = null;
	}

	function itemPointerMove(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		if (!dragMoved) {
			if (Math.hypot(event.clientX - dragStartX, event.clientY - dragStartY) < DRAG_THRESHOLD) {
				return;
			}
			dragMoved = true;
			dragging = true;
			playSfx('tap');
		}
		ghost = { x: event.clientX, y: event.clientY };
		hoverBin = binAtPoint(event.clientX, event.clientY);
	}

	function itemPointerUp(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		const moved = dragMoved;
		const target = binAtPoint(event.clientX, event.clientY) ?? hoverBin;
		const shouldSuppress = moved;
		resetDrag();
		if (shouldSuppress) {
			suppressClick = true;
			setTimeout(() => {
				suppressClick = false;
			}, 0);
			if (target) answer(target);
		}
	}

	function itemPointerCancel(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		resetDrag();
	}

	function itemClick(): void {
		if (suppressClick) {
			suppressClick = false;
			return;
		}
		if (!alive || done || feedback !== null || !active.pickFirst) return;
		if (!lifted) {
			lifted = true;
			playSfx('tap');
		}
	}

	// ── Gameplay ────────────────────────────────────────────────────────────
	function start(): void {
		clearTimers();
		resetDrag();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		misses = 0;
		lifted = false;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: BinId): void {
		if (!alive || done || feedback !== null) return;
		if (!current.options.includes(value)) return;
		if (value === current.answer) {
			picked = value;
			wrongValue = null;
			feedback = 'correct';
			lifted = false;
			hoverBin = null;
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongValue = null;
				lifted = false;
				hoverBin = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
				} else {
					board += 1;
				}
			});
		} else {
			picked = value;
			wrongValue = value;
			feedback = 'wrong';
			hoverBin = null;
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongValue = null;
			});
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	onMount(() => {
		try {
			const variant = new URL(window.location.href).searchParams.get('variant');
			if (isPrototypeKey(variant) && variant !== iteration) iteration = variant;
		} catch {
			/* ignore malformed URLs during hydration */
		}
	});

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
	function boardSummary(b: RecycleDemoBoard): string {
		return `Board ${b.id} ${b.label}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		item: done ? '—' : `${current.item} → ${current.answer} · ${current.options.join('/')}`,
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Picked ${picked} ✓`
				: wrongActive && picked !== null
					? `Picked ${picked} · not ${current.answer}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="rx-burst {extra}" aria-hidden="true" data-burst>
		{#each SPARKS as spark, index (index)}
			<i
				class="rx-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet options(prefix: string, shape: 'bin' | 'dome' | 'lantern')}
	<div
		class="rx-options {prefix}-options"
		class:armed={lifted}
		class:prelift={active.pickFirst && !lifted}
		role="group"
		aria-label={promptText}
		style={`--opt-count:${current.options.length}`}
		data-options-wrap={prefix}
		data-armed={lifted ? 'true' : 'false'}
	>
		{#each current.options as option, index (option)}
			{@const chosen = correct && option === current.answer}
			{@const bad = wrongActive && option === wrongValue}
			{@const hot = dragging && hoverBin === option}
			<button
				type="button"
				class="rx-option {prefix}-option"
				class:good={chosen}
				class:wrong={bad}
				class:hot
				data-bin={option}
				data-index={index}
				data-hot={hot ? 'true' : 'false'}
				data-selected={picked === option ? 'true' : 'false'}
				disabled={feedback !== null || (active.pickFirst && !lifted)}
				aria-label={labelFor(option)}
				onclick={() => answer(option)}
			>
				{#if shape === 'bin'}
					<span class="rx-shape mg-shape" aria-hidden="true">
						<span class="mg-lid"></span>
						<span class="mg-body"></span>
					</span>
				{:else if shape === 'dome'}
					<span class="rx-shape gh-shape" aria-hidden="true">
						<span class="gh-roof"></span>
						<span class="gh-body"></span>
					</span>
				{:else}
					<span class="rx-shape nl-shape" aria-hidden="true">
						<span class="nl-cap"></span>
						<span class="nl-arch"></span>
						<span class="nl-base"></span>
					</span>
				{/if}
				<span class="rx-option-word">{labelFor(option)}</span>
				{#if chosen}
					{@render sparks(`${prefix}-burst`)}
				{/if}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done rx-done" data-mechanic={cfg.key} data-variant={cfg.key}>
		<Confetti />
		<div class="rx-win-art" aria-hidden="true">
			<span class="rx-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="rx-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="rx-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn rx-again" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Recycle sort redesign round 2 (sorting station iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Recycle sort — sorting station iterations</h1>
		<p>
			Learning goal: <strong>{m.recycle_desc()}</strong> Existing shape: an item art (<code>
				RecycleArt
			</code>) with localized prompt <code>recycle_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>) and hint <code>recycle_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>), and localized bin words
			<code>recycle_paper</code>/<code>recycle_plastic</code>/<code>recycle_trash</code>
			(“{m.recycle_paper()}” / “{m.recycle_plastic()}” / “{m.recycle_trash()}”).
			<code>RECYCLE_LEVELS</code> sets each level's <code>items</code> and <code>bins</code>,
			<code>ITEM_BIN</code> maps every item to its bin and <code>pickRounds</code> deals
			<code>RECYCLE_ROUNDS</code> ({TOTAL_HONEY_PIPS}) rounds with shuffled options. Round 1 picked
			<strong>A Park sorting station</strong>; round 2 iterates three interaction + sticker/UI takes
			on it over the same four demo boards mirroring the level ladder (levels 1, 4, 7, 10), each
			dealt from a seeded <code>pickRounds</code> and validated at module load in
			<code>recycle-sort-prototype.ts</code> (<code>DEMO_BOARDS</code> +
			<code>validateDemoBoards()</code>) against
			<code>RECYCLE_LEVELS</code>/<code>ITEM_BIN</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Meadow morning tap</strong>
			— a bright morning park (high sun, drifting clouds, picket fence, hills, trees, flowers, butterflies,
			Bunny as helper) with big colour-coded floor bins; tap a bin or drag the item onto it.
			<strong>B Golden hour lift &amp; place</strong>
			— a sunset park (low sun, bunting bulbs, silhouette trees, picnic blanket, Bunny) where you lift
			the item first (tap it) and then tap its domed sunset bin, or drag the item straight onto a bin.
			<strong>C Lantern night drag &amp; drop</strong>
			— a twilight park (crescent moon, twinkling stars, fireflies, glowing lantern posts, Bunny) where
			you drag the glowing item into its lantern-arch bin, or tap the item then the bin. Every right answer
			plays <code>playSfx('correct')</code>, gives localized <code>correctTap</code>
			“{m.correctTap()}”, a honey ring, lid/roof/cap pop, item drop via
			<code>RecycleArt dropBin</code>, 6 sparks, a Bunny hop cause and a 1040 ms hold (the honey pip
			fills after 140 ms and the board advances when the hold ends); every wrong answer gives
			localized <code>tryAgain</code>
			“{m.tryAgain()}” with a coral wobble, a 900 ms lock (ignored taps, misses counted, no fail
			state). The 4th-board win card shows <code>&lt;Confetti /&gt;</code> (skipped under reduced
			motion), realistic apple + watermelon stickers in a dashed frame, 3 stars and localized
			<code>replay</code> “{m.replay()}”. Shared art only: <code>RecycleArt</code>,
			<code>BunnyFace</code> (<code>face.happy</code>), <code>FruitArt</code> (apple + watermelon)
			and
			<code>Confetti</code> — no new art keys or messages. Try all three.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Recycle sort sorting station iterations">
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
				<h2 class="proto-title">{m.recycle_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips rx-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span
							class="pip rx-pip"
							class:full={on}
							class:next={!on && index === board}
							data-pip={index}
							data-full={on ? 'true' : 'false'}
						></span>
					{/each}
				</div>
				<p class="rx-prompt">{promptText}</p>
				<p class="rx-hint">{hintText}</p>
				<p class="rx-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Meadow morning tap (mg-) ─────────────────────────── -->
				<div
					class="rx-stage mg-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-item={current.item}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-lifted="false"
					data-dragging={dragging ? 'true' : 'false'}
					data-hover-bin={hoverBin ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="rx-scene mg-scene" aria-hidden="true">
							<span class="mg-sun"></span>
							<span class="mg-cloud mg-cloud-1"></span>
							<span class="mg-cloud mg-cloud-2"></span>
							<span class="mg-cloud mg-cloud-3"></span>
							<span class="mg-hill mg-hill-1"></span>
							<span class="mg-hill mg-hill-2"></span>
							<span class="mg-fence"></span>
							<span class="mg-grass"></span>
							<span class="mg-tree mg-tree-1">
								<i class="mg-canopy"></i><i class="mg-trunk"></i>
							</span>
							<span class="mg-tree mg-tree-2">
								<i class="mg-canopy"></i><i class="mg-trunk"></i>
							</span>
							<span class="mg-flower mg-flower-1"></span>
							<span class="mg-flower mg-flower-2"></span>
							<span class="mg-flower mg-flower-3"></span>
							<span class="mg-flower mg-flower-4"></span>
							<span class="mg-butterfly mg-butterfly-1"></span>
							<span class="mg-butterfly mg-butterfly-2"></span>
						</div>
						<div class="rx-bunny mg-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div
							class="rx-item mg-item"
							class:dragging
							data-item={current.item}
							data-drag-source="item"
							role="img"
							aria-label={m.recycle_desc()}
							onpointerdown={itemPointerDown}
						>
							<RecycleArt item={current.item} dropBin={correct ? current.answer : null} />
							<span class="mg-drag-cue" aria-hidden="true"><i></i><i></i><i></i></span>
						</div>
						{@render options('mg', 'bin')}
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Golden hour lift & place (gh-) ───────────────────── -->
				<div
					class="rx-stage gh-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-item={current.item}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-lifted={lifted ? 'true' : 'false'}
					data-dragging={dragging ? 'true' : 'false'}
					data-hover-bin={hoverBin ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="rx-scene gh-scene" aria-hidden="true">
							<span class="gh-sun"></span>
							<span class="gh-streak gh-streak-1"></span>
							<span class="gh-streak gh-streak-2"></span>
							<span class="gh-streak gh-streak-3"></span>
							<span class="gh-hill gh-hill-1"></span>
							<span class="gh-hill gh-hill-2"></span>
							<span class="gh-treeline gh-tree-1"><i></i></span>
							<span class="gh-treeline gh-tree-2"><i></i></span>
							<span class="gh-rail"></span>
							<span class="gh-bunting">
								{#each GOLDEN_BULBS as bulb, index (index)}
									<i
										class="gh-bulb gh-bulb-{index + 1}"
										style={`left:${bulb.left}; top:${bulb.top}; --bulb:${bulb.color}; --d:${bulb.delay}ms;`}
									></i>
								{/each}
							</span>
							<span class="gh-lamp gh-lamp-1"></span>
							<span class="gh-lamp gh-lamp-2"></span>
							<span class="gh-ground"></span>
							<span class="gh-blanket"></span>
						</div>
						<div class="rx-bunny gh-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<button
							type="button"
							class="rx-item gh-item"
							class:lifted
							class:dragging
							data-item={current.item}
							data-drag-source="item"
							data-lifted={lifted ? 'true' : 'false'}
							aria-pressed={lifted}
							aria-label={m.recycle_desc()}
							onpointerdown={itemPointerDown}
							onclick={itemClick}
						>
							<RecycleArt item={current.item} dropBin={correct ? current.answer : null} />
							<span class="gh-lift-cue" aria-hidden="true"></span>
						</button>
						{@render options('gh', 'dome')}
					{/if}
				</div>
			{:else}
				<!-- ── C — Lantern night drag & drop (nl-) ──────────────────── -->
				<div
					class="rx-stage nl-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-item={current.item}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-lifted={lifted ? 'true' : 'false'}
					data-dragging={dragging ? 'true' : 'false'}
					data-hover-bin={hoverBin ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="rx-scene nl-scene" aria-hidden="true">
							{#each NIGHT_STARS as star, index (index)}
								<i
									class="nl-star"
									style={`left:${star.left}; top:${star.top}; width:${star.size}px; height:${star.size}px; animation-delay:-${star.delay}ms;`}
								></i>
							{/each}
							<span class="nl-moon"></span>
							<span class="nl-hill nl-hill-1"></span>
							<span class="nl-hill nl-hill-2"></span>
							<span class="nl-treeline nl-tree-1"><i></i></span>
							<span class="nl-treeline nl-tree-2"><i></i></span>
							<span class="nl-treeline nl-tree-3"><i></i></span>
							<span class="nl-ground"></span>
							<span class="nl-lantern nl-lantern-1"><i></i></span>
							<span class="nl-lantern nl-lantern-2"><i></i></span>
							<span class="nl-firefly nl-firefly-1"></span>
							<span class="nl-firefly nl-firefly-2"></span>
							<span class="nl-firefly nl-firefly-3"></span>
							<span class="nl-firefly nl-firefly-4"></span>
							<span class="nl-firefly nl-firefly-5"></span>
						</div>
						<div class="rx-bunny nl-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<button
							type="button"
							class="rx-item nl-item"
							class:lifted
							class:dragging
							data-item={current.item}
							data-drag-source="item"
							data-lifted={lifted ? 'true' : 'false'}
							aria-pressed={lifted}
							aria-label={m.recycle_desc()}
							onpointerdown={itemPointerDown}
							onclick={itemClick}
						>
							<span class="nl-orbit" aria-hidden="true"></span>
							<RecycleArt item={current.item} dropBin={correct ? current.answer : null} />
						</button>
						{@render options('nl', 'lantern')}
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback rx-feedback"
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
					<dt>Item → bin</dt>
					<dd data-state="item">{statePanel.item}</dd>
				</div>
				<div>
					<dt>Completed</dt>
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

	<section class="proto-tray" aria-label="Shared art in Recycle sort">
		<h2>
			Shared art reused
			<small>
				<code>RecycleArt</code> renders all 6 items and the drop bins in every scene and this tray;
				the shared <code>BunnyFace</code> (<code>face.happy</code>) is the park helper at morning,
				golden hour and twilight; <code>FruitArt</code> (apple + watermelon) fills the win card and
				<code>Confetti</code> celebrates — no new art keys or messages in this iteration round
			</small>
		</h2>
		<div class="rx-cue-grid">
			{#each DEMO_ITEMS as item, index (item)}
				<figure class="rx-cue" data-item={item}>
					<span class="rx-cue-art"><RecycleArt {item} /></span>
					<figcaption>
						<code>RecycleArt · {item}</code><small class="rx-cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
		</div>
	</section>
</div>

{#if dragging && ghost}
	<div
		class="rx-ghost"
		data-ghost-item={current.item}
		style={`left:${ghost.x}px; top:${ghost.y}px;`}
		aria-hidden="true"
	>
		<RecycleArt item={current.item} />
	</div>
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

<svelte:window
	onkeydown={onSwitcherKey}
	onpointermove={itemPointerMove}
	onpointerup={itemPointerUp}
	onpointercancel={itemPointerCancel}
/>

<style>
	/* ── Shell ─────────────────────────────────────────────────────────────── */
	.proto-shell {
		max-width: 66rem;
		margin: 0 auto;
		padding-bottom: 4rem;
	}

	.proto-banner {
		margin: 1rem 0 0.85rem;
		padding: 1.1rem 1.35rem;
		border-radius: 1.25rem;
		border: 1px solid #efdcc0;
		background:
			radial-gradient(circle at 92% 12%, rgba(255, 214, 110, 0.32), transparent 30%),
			radial-gradient(circle at 6% 90%, rgba(127, 196, 245, 0.18), transparent 34%),
			linear-gradient(135deg, #fff8ea, #fffdf7 55%, #eef7ff);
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
		min-height: 44px;
		transition:
			border-color 140ms ease,
			background 140ms ease,
			transform 140ms ease,
			box-shadow 140ms ease;
	}

	.proto-tab[data-tab='A'] {
		background: linear-gradient(135deg, #fffdf7, #f2fbff);
	}

	.proto-tab[data-tab='B'] {
		background: linear-gradient(135deg, #fffdf7, #fff1e0);
	}

	.proto-tab[data-tab='C'] {
		background: linear-gradient(135deg, #fffdf7, #eef0ff);
	}

	.proto-tab:hover {
		transform: translateY(-2px);
		box-shadow: 0 0.35rem 0.8rem rgba(150, 110, 60, 0.14);
	}

	.proto-tab:focus-visible {
		outline: 3px solid #f5a623;
		outline-offset: 2px;
	}

	.proto-tab.active {
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow: 0 0.3rem 0.8rem rgba(245, 166, 35, 0.24);
	}

	.proto-tab[data-tab='C'].active {
		background: linear-gradient(135deg, #fff8e6, #e8ebff);
	}

	.proto-tab[data-tab='B'].active {
		background: linear-gradient(135deg, #fff8e6, #ffe9d2);
	}

	.proto-tab-key {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-weight: 800;
		box-shadow: inset 0 -0.14rem 0 rgba(120, 70, 10, 0.25);
	}

	.proto-tab[data-tab='B'] .proto-tab-key {
		background: #e08a52;
	}

	.proto-tab[data-tab='C'] .proto-tab-key {
		background: #6369d8;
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
		grid-template-columns: minmax(0, 1fr) 17rem;
		gap: 1rem;
		align-items: start;
	}

	.proto-play-card {
		padding: 1.05rem 1.15rem 0.9rem;
		min-width: 0;
		overflow: hidden;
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
		max-width: 37rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.86rem;
		line-height: 1.42;
	}

	.rx-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		margin: 0.45rem 0 0.35rem;
	}

	.rx-pip {
		display: block;
		width: 1.35rem;
		height: 1.5rem;
		background-color: rgb(234, 217, 189);
		clip-path: polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%);
		transition:
			background-color 180ms ease,
			transform 180ms ease;
	}

	.rx-pip.next {
		animation: rx-pip-pulse 1.6s ease-in-out infinite;
	}

	.rx-pip.full {
		background-color: rgb(245, 166, 35);
		transform: scale(1.12);
	}

	.rx-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.rx-hint {
		margin: 0.25rem auto 0;
		max-width: 35rem;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.rx-helper {
		margin: 0.42rem auto 0;
		max-width: 33rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.34rem 0.7rem;
		border-radius: 0.85rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		box-shadow: inset 0 0 0 1px rgba(190, 140, 60, 0.18);
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.rx-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
		box-shadow: inset 0 0 0 1px rgba(80, 150, 80, 0.25);
	}

	.rx-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
		box-shadow: inset 0 0 0 1px rgba(200, 90, 80, 0.25);
	}

	/* ── Shared stage + options ────────────────────────────────────────────── */
	.rx-stage {
		position: relative;
		margin-top: 0.6rem;
		border-radius: 1.5rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.rx-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.rx-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.rx-options {
		position: relative;
		z-index: 6;
		display: grid;
		grid-template-columns: repeat(var(--opt-count, 3), minmax(0, 1fr));
		gap: clamp(0.32rem, 1.5vw, 0.65rem);
		width: 100%;
		max-width: 37rem;
		margin: 0.7rem auto 0;
		align-items: end;
	}

	.rx-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.32rem;
		min-width: 0;
		min-height: 8.4rem;
		padding: 0.55rem 0.35rem 0.6rem;
		border: 2px solid #e6d3b4;
		border-radius: 1.25rem;
		background: #fffdf7;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			filter 180ms ease,
			opacity 180ms ease;
	}

	.rx-option:hover:not(:disabled) {
		transform: translateY(-4px);
		box-shadow: 0 0.55rem 1rem rgba(90, 60, 25, 0.18);
	}

	.rx-option:focus-visible {
		outline: 3px solid #f5a623;
		outline-offset: 3px;
	}

	.rx-option:active:not(:disabled) {
		transform: translateY(-1px) scale(0.985);
	}

	.rx-option:disabled {
		cursor: default;
	}

	.rx-option.hot,
	.rx-option.hot:not(:disabled):hover {
		transform: translateY(-0.35rem) scale(1.04);
		box-shadow:
			0 0 0 0.22rem #ffd66e,
			0 0 0 0.46rem rgba(255, 214, 110, 0.38),
			0 0.7rem 1.2rem rgba(120, 70, 10, 0.25);
	}

	.rx-option.good {
		z-index: 5;
		border-color: transparent;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.48rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: rx-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.rx-option.wrong {
		z-index: 5;
		border-color: transparent;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.44rem rgba(228, 87, 79, 0.26);
		animation: rx-wobble 420ms ease-in-out 1;
	}

	.rx-option-word {
		position: relative;
		z-index: 2;
		display: block;
		max-width: 100%;
		font-size: clamp(0.88rem, 2.3vw, 1.08rem);
		font-weight: 800;
		line-height: 1.15;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.rx-shape {
		position: relative;
		display: block;
		flex: none;
		pointer-events: none;
	}

	.rx-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 7;
		pointer-events: none;
	}

	.rx-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
		animation: rx-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.rx-spark:nth-child(2n) {
		background: #ffd166;
	}

	.rx-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.rx-spark:nth-child(4n) {
		background: #9fd8ff;
	}

	.rx-feedback {
		min-height: 1.45rem;
		margin: 0.55rem 0 0.1rem;
		text-align: center;
		font-size: 1rem;
		font-weight: 800;
		line-height: 1.35;
		color: var(--ink-soft);
	}

	.rx-feedback.good {
		color: rgb(93, 168, 95);
	}

	.rx-feedback.retry {
		color: rgb(228, 87, 79);
	}

	/* ── Shared item source + bunny + ghost ────────────────────────────────── */
	.rx-item {
		position: relative;
		z-index: 4;
		display: block;
		width: fit-content;
		max-width: 100%;
		margin: 0.4rem auto 0;
		padding: 0.3rem 0.55rem 0.1rem;
		border-radius: 1.45rem;
		border: 2px solid #f1dfc5;
		background: rgba(255, 253, 247, 0.95);
		color: var(--ink);
		font: inherit;
		box-shadow: 0 0.45rem 1rem rgba(60, 80, 40, 0.18);
		cursor: grab;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			opacity 180ms ease,
			border-color 180ms ease;
	}

	.rx-item :global(.recycle-art-wrap) {
		margin: 0 auto;
	}

	.rx-item:hover {
		transform: translateY(-2px);
	}

	.rx-item:active {
		cursor: grabbing;
	}

	.rx-item:focus-visible {
		outline: 3px solid #f5a623;
		outline-offset: 3px;
	}

	.rx-item.dragging {
		opacity: 0.35;
		cursor: grabbing;
	}

	.rx-item.dragging:hover {
		transform: none;
	}

	.rx-bunny {
		position: absolute;
		z-index: 3;
		pointer-events: none;
	}

	.rx-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.rx-bunny.hop {
		animation: rx-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.rx-ghost {
		position: fixed;
		z-index: 300;
		width: 3.8rem;
		height: 3.8rem;
		overflow: hidden;
		border-radius: 50%;
		border: 2px solid #f5a623;
		background: rgba(255, 253, 247, 0.96);
		box-shadow:
			0 0 0 0.3rem rgba(245, 166, 35, 0.25),
			0 0.7rem 1.3rem rgba(40, 25, 10, 0.32);
		transform: translate(-50%, -55%) rotate(-5deg);
		pointer-events: none;
	}

	.rx-ghost :global(.recycle-art-wrap) {
		position: absolute;
		left: 50%;
		top: -0.12rem;
		margin: 0;
		transform: translateX(-50%) scale(1.02);
		transform-origin: 50% 10%;
	}

	/* ── Shared ambient keyframes ──────────────────────────────────────────── */
	@keyframes rx-sun-pulse {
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

	@keyframes rx-cloud-drift {
		from {
			transform: translateX(-0.7rem);
		}
		to {
			transform: translateX(1rem);
		}
	}

	@keyframes rx-tree-sway {
		0%,
		100% {
			transform: rotate(-3deg);
		}
		50% {
			transform: rotate(4deg);
		}
	}

	@keyframes rx-light-blink {
		0%,
		100% {
			opacity: 0.45;
			transform: scale(0.94);
		}
		50% {
			opacity: 1;
			transform: scale(1.06);
		}
	}

	@keyframes rx-pip-pulse {
		0%,
		100% {
			transform: scale(0.96);
		}
		50% {
			transform: scale(1.08);
		}
	}

	@keyframes rx-butterfly {
		from {
			transform: translate(-0.5rem, 0.15rem) rotate(-8deg);
		}
		to {
			transform: translate(0.7rem, -0.35rem) rotate(8deg);
		}
	}

	@keyframes rx-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.8);
		}
		50% {
			opacity: 1;
			transform: scale(1.15);
		}
	}

	@keyframes rx-moon-glow {
		0%,
		100% {
			filter: drop-shadow(0 0 0.45rem rgba(255, 242, 190, 0.55));
		}
		50% {
			filter: drop-shadow(0 0 0.9rem rgba(255, 242, 190, 0.9));
		}
	}

	@keyframes rx-firefly {
		0% {
			opacity: 0.15;
			transform: translate(0, 0) scale(0.75);
		}
		35% {
			opacity: 0.95;
		}
		70% {
			opacity: 0.55;
			transform: translate(0.9rem, -0.7rem) scale(1.05);
		}
		100% {
			opacity: 0.15;
			transform: translate(-0.5rem, -1.4rem) scale(0.8);
		}
	}

	@keyframes rx-lantern-sway {
		0%,
		100% {
			transform: rotate(-2.5deg);
		}
		50% {
			transform: rotate(2.5deg);
		}
	}

	@keyframes rx-orbit-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes rx-cloud-scud {
		from {
			transform: translateX(-0.9rem) scaleX(1);
		}
		to {
			transform: translateX(1.2rem) scaleX(1.08);
		}
	}

	@keyframes rx-option-hop {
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

	@keyframes rx-wobble {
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

	@keyframes rx-spark-fly {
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

	@keyframes rx-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.85rem) rotate(-4deg);
		}
		65% {
			transform: translateY(0) rotate(3deg);
		}
		82% {
			transform: translateY(-0.3rem) rotate(-1deg);
		}
	}

	/* ── A — Meadow morning tap (mg-) ──────────────────────────────────────── */
	.mg-stage {
		background: linear-gradient(
			180deg,
			#7cc8ff 0%,
			#a9deff 24%,
			#dff3ff 42%,
			#c8ebc4 54%,
			#93d078 68%,
			#6bb35a 100%
		);
		border-color: #a5d2e8;
		padding: 0.4rem 0.6rem 0.85rem;
	}

	.mg-sun {
		position: absolute;
		top: 0.85rem;
		right: 17%;
		width: 4rem;
		height: 4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6bf, #ffd84f 58%, #f5a623);
		box-shadow:
			0 0 0 0.55rem rgba(255, 232, 140, 0.35),
			0 0 2.4rem 0.5rem rgba(255, 214, 90, 0.65);
		animation: rx-sun-pulse 4s ease-in-out infinite;
	}

	.mg-cloud {
		position: absolute;
		width: 4.4rem;
		height: 1.2rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.95;
		box-shadow:
			1.3rem 0.35rem 0 -0.18rem #ffffff,
			-1.2rem 0.38rem 0 -0.28rem #ffffff,
			0.2rem -0.4rem 0 -0.25rem #ffffff;
		animation: rx-cloud-drift 11s ease-in-out infinite alternate;
	}

	.mg-cloud-1 {
		top: 1.1rem;
		left: 21%;
	}

	.mg-cloud-2 {
		top: 2.5rem;
		left: 47%;
		width: 3.1rem;
		height: 0.86rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.mg-cloud-3 {
		top: 0.7rem;
		right: 32%;
		width: 2.6rem;
		height: 0.76rem;
		opacity: 0.8;
		animation-duration: 16s;
		animation-delay: -4s;
	}

	.mg-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.mg-hill-1 {
		top: 2.9rem;
		left: -8%;
		width: 64%;
		height: 4.4rem;
		background: linear-gradient(180deg, #b6e08f, #96cc74);
	}

	.mg-hill-2 {
		top: 2.4rem;
		right: -10%;
		width: 70%;
		height: 4.8rem;
		background: linear-gradient(180deg, #a3d77d, #84bf66);
	}

	.mg-fence {
		position: absolute;
		top: 5.55rem;
		left: 8%;
		right: 8%;
		height: 1.05rem;
		background: repeating-linear-gradient(90deg, #fff8ea 0 0.36rem, transparent 0.36rem 0.82rem);
		border-radius: 0.3rem 0.3rem 0 0;
		opacity: 0.92;
	}

	.mg-fence::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0.34rem;
		height: 0.24rem;
		background: #f5e2c4;
		box-shadow: 0 0.3rem 0 #e7cda8;
	}

	.mg-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 6.2rem;
		bottom: 0;
		background:
			repeating-linear-gradient(
				100deg,
				rgba(255, 255, 255, 0.08) 0 0.22rem,
				transparent 0.22rem 1.1rem
			),
			linear-gradient(180deg, #8fce72, #6bb35a 60%, #5a9f4d);
	}

	.mg-tree {
		position: absolute;
		top: 2rem;
		width: 3.4rem;
		height: 5.2rem;
		z-index: 1;
	}

	.mg-tree-1 {
		left: 7.5rem;
	}

	.mg-tree-2 {
		right: 7rem;
		top: 2.35rem;
		transform: scale(0.86);
	}

	.mg-canopy {
		position: absolute;
		left: 50%;
		top: 0;
		width: 3.3rem;
		height: 3.1rem;
		margin-left: -1.65rem;
		border-radius: 50% 50% 46% 46%;
		background: radial-gradient(circle at 38% 30%, #a6e08b, #5da85f 72%);
		box-shadow:
			0.95rem 0.6rem 0 -0.5rem #6ab66a,
			-0.9rem 0.65rem 0 -0.45rem #6ab66a,
			0 -0.25rem 0 -0.3rem #8fd07a;
		transform-origin: 50% 100%;
		animation: rx-tree-sway 3.6s ease-in-out infinite;
	}

	.mg-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.56rem;
		height: 2.5rem;
		margin-left: -0.28rem;
		border-radius: 0.24rem;
		background: linear-gradient(90deg, #b9824a, #8f5c2b);
	}

	.mg-flower {
		position: absolute;
		z-index: 2;
		width: 0.82rem;
		height: 0.82rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 32%, #fff7ec 34% 100%);
		box-shadow:
			0.46rem 0 0 -0.13rem #ffffff,
			-0.46rem 0 0 -0.13rem #ffffff,
			0 0.46rem 0 -0.13rem #ffffff,
			0 -0.46rem 0 -0.13rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
	}

	.mg-flower-1 {
		left: 0.8rem;
		bottom: 0.7rem;
	}

	.mg-flower-2 {
		right: 0.9rem;
		bottom: 0.85rem;
	}

	.mg-flower-3 {
		top: 6.05rem;
		right: 28%;
	}

	.mg-flower-4 {
		top: 6.55rem;
		left: 31%;
		transform: scale(0.84);
	}

	.mg-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.62rem;
		height: 0.5rem;
		animation: rx-butterfly 4.4s ease-in-out infinite alternate;
	}

	.mg-butterfly::before,
	.mg-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.42rem;
		height: 0.5rem;
		border-radius: 60% 60% 50% 50%;
		background: #ffe27a;
		box-shadow: 0 0 0.25rem rgba(255, 226, 122, 0.7);
	}

	.mg-butterfly::before {
		left: -0.32rem;
		transform: rotate(-18deg);
		background: #ffb36b;
	}

	.mg-butterfly::after {
		right: -0.32rem;
		transform: rotate(18deg);
	}

	.mg-butterfly-1 {
		left: 28%;
		top: 4.5rem;
	}

	.mg-butterfly-2 {
		right: 26%;
		top: 3.9rem;
		animation-duration: 5.4s;
		animation-delay: -2s;
	}

	.mg-bunny {
		top: 1rem;
		left: 1.15rem;
		width: 4.6rem;
		height: 4.6rem;
		filter: drop-shadow(0 0.25rem 0.3rem rgba(40, 80, 40, 0.28));
	}

	.mg-item {
		margin-top: 5.4rem;
		border-color: #d9ecc9;
		background: linear-gradient(180deg, rgba(255, 254, 249, 0.97), rgba(240, 250, 232, 0.95));
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.65),
			0 0.55rem 1.15rem rgba(40, 90, 50, 0.24);
	}

	.mg-drag-cue {
		position: absolute;
		right: 0.55rem;
		top: 0.5rem;
		display: flex;
		gap: 0.14rem;
		padding: 0.2rem 0.28rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.92);
		box-shadow: 0 0.1rem 0.28rem rgba(60, 80, 40, 0.2);
	}

	.mg-drag-cue i {
		width: 0.22rem;
		height: 0.22rem;
		border-radius: 50%;
		background: #7aa86a;
	}

	.mg-options {
		margin-top: 0.75rem;
	}

	.mg-option {
		min-height: 8.6rem;
		border-color: #c4e0bc;
		background: linear-gradient(180deg, #fffef9, #ecf8e2);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.8),
			0 0.4rem 0.7rem rgba(40, 90, 45, 0.14);
	}

	.mg-shape {
		width: 5rem;
		height: 4.6rem;
	}

	.mg-lid {
		position: absolute;
		left: 50%;
		top: 0.15rem;
		width: 5.5rem;
		height: 0.85rem;
		margin-left: -2.75rem;
		border-radius: 0.42rem;
		background: linear-gradient(180deg, #d5e2ea, #a9bccb);
		box-shadow:
			0 0.1rem 0 rgba(40, 70, 50, 0.25),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.55);
		transform-origin: 7% 100%;
		transition: transform 200ms ease;
	}

	.mg-lid::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.28rem;
		width: 1.5rem;
		height: 0.32rem;
		margin-left: -0.75rem;
		border-radius: 0.22rem 0.22rem 0 0;
		background: inherit;
		border-top: 2px solid rgba(255, 255, 255, 0.45);
	}

	.mg-lid::after {
		content: '';
		position: absolute;
		left: 0.4rem;
		right: 0.4rem;
		bottom: -0.14rem;
		height: 0.16rem;
		border-radius: 0.1rem;
		background: rgba(30, 60, 40, 0.22);
	}

	.mg-body {
		position: absolute;
		left: 0.3rem;
		right: 0.3rem;
		top: 1.06rem;
		bottom: 0;
		border-radius: 0.32rem 0.32rem 0.8rem 0.8rem;
		box-shadow:
			inset 0 0.24rem 0 rgba(255, 255, 255, 0.34),
			inset 0 -0.32rem 0 rgba(0, 0, 0, 0.14),
			0 0.4rem 0.6rem rgba(30, 60, 30, 0.24);
		transition: box-shadow 200ms ease;
	}

	.mg-body::before {
		content: '';
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: 0.55rem;
		height: 42%;
		border-radius: 0.22rem;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.2) 0 0.16rem,
			transparent 0.16rem 0.58rem
		);
	}

	.mg-body::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.36rem;
		width: 4.1rem;
		height: 0.5rem;
		margin-left: -2.05rem;
		border-radius: 50%;
		background: radial-gradient(ellipse, rgba(30, 70, 35, 0.32), transparent 70%);
	}

	.mg-option[data-bin='paper'] .mg-body {
		background: linear-gradient(180deg, #5aa9e6 0%, #3f8cc9 100%);
	}

	.mg-option[data-bin='plastic'] .mg-body {
		background: linear-gradient(180deg, #f5c453 0%, #dea32b 100%);
	}

	.mg-option[data-bin='trash'] .mg-body {
		background: linear-gradient(180deg, #8b8b8b 0%, #666666 100%);
	}

	.mg-option[data-bin='paper'] .mg-lid {
		background: linear-gradient(180deg, #82c1f2, #4f97d6);
	}

	.mg-option[data-bin='plastic'] .mg-lid {
		background: linear-gradient(180deg, #ffd97a, #e9b23c);
	}

	.mg-option[data-bin='trash'] .mg-lid {
		background: linear-gradient(180deg, #a6a6a6, #7c7c7c);
	}

	.mg-option-word {
		color: #1f4a2a;
	}

	.mg-option.good .mg-lid {
		transform: rotate(-30deg) translateY(-0.14rem);
	}

	.mg-option.good .mg-body {
		box-shadow:
			inset 0 0.24rem 0 rgba(255, 255, 255, 0.4),
			inset 0 -0.32rem 0 rgba(0, 0, 0, 0.12),
			0 0 0.95rem rgba(245, 166, 35, 0.7);
	}

	.mg-option.hot .mg-lid {
		transform: rotate(-24deg) translateY(-0.1rem);
	}

	/* ── B — Golden hour lift & place (gh-) ────────────────────────────────── */
	.gh-stage {
		background: linear-gradient(
			180deg,
			#5e6fc9 0%,
			#8f7fd4 16%,
			#e095a8 33%,
			#f8b184 50%,
			#ffd182 65%,
			#f2ab62 77%,
			#cf8a4d 88%,
			#a86a3c 100%
		);
		border-color: #e2b17c;
		padding: 0.4rem 0.6rem 0.85rem;
	}

	.gh-sun {
		position: absolute;
		top: 3.4rem;
		right: 14%;
		width: 6.2rem;
		height: 6.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 45% 40%, #fff7cf, #ffd166 55%, #ff9e4f 100%);
		box-shadow:
			0 0 0 0.8rem rgba(255, 209, 102, 0.22),
			0 0 3.4rem 0.9rem rgba(255, 176, 90, 0.65);
		animation: rx-sun-pulse 4.8s ease-in-out infinite;
	}

	.gh-streak {
		position: absolute;
		width: 6.4rem;
		height: 0.72rem;
		border-radius: 999px;
		background: linear-gradient(90deg, rgba(255, 236, 214, 0.75), rgba(255, 200, 170, 0.35));
		animation: rx-cloud-scud 13s ease-in-out infinite alternate;
	}

	.gh-streak-1 {
		top: 1.15rem;
		left: 24%;
	}

	.gh-streak-2 {
		top: 2.25rem;
		left: 44%;
		width: 4.4rem;
		animation-duration: 16s;
		animation-direction: alternate-reverse;
	}

	.gh-streak-3 {
		top: 2.9rem;
		left: 6%;
		width: 3.6rem;
		opacity: 0.8;
		animation-duration: 18s;
		animation-delay: -5s;
	}

	.gh-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.gh-hill-1 {
		top: 5.8rem;
		left: -12%;
		width: 74%;
		height: 5.2rem;
		background: linear-gradient(180deg, #b0685a, #8d4a43);
	}

	.gh-hill-2 {
		top: 6rem;
		right: -14%;
		width: 78%;
		height: 5rem;
		background: linear-gradient(180deg, #9a5a52, #7b3f3e);
	}

	.gh-treeline {
		position: absolute;
		top: 3.2rem;
		width: 3.1rem;
		height: 5rem;
		z-index: 1;
	}

	.gh-treeline i {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.44rem;
		height: 2.5rem;
		margin-left: -0.22rem;
		border-radius: 0.2rem;
		background: #4c2a2a;
	}

	.gh-treeline::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 3.1rem;
		height: 3rem;
		margin-left: -1.55rem;
		border-radius: 50% 50% 44% 44%;
		background: radial-gradient(circle at 36% 28%, #6d3a37, #44262c 72%);
		box-shadow:
			0.85rem 0.65rem 0 -0.5rem #513039,
			-0.8rem 0.7rem 0 -0.45rem #4a2a31;
		transform-origin: 50% 100%;
		animation: rx-tree-sway 5.2s ease-in-out infinite;
	}

	.gh-tree-1 {
		left: 7.4rem;
	}

	.gh-tree-2 {
		right: 6.6rem;
		top: 3.5rem;
		transform: scale(0.82);
	}

	.gh-rail {
		position: absolute;
		top: 0.75rem;
		left: 4%;
		right: 4%;
		height: 2.1rem;
		border-top: 2px solid rgba(70, 35, 30, 0.55);
		border-radius: 50% / 100% 100% 0 0;
	}

	.gh-bunting {
		position: absolute;
		inset: 0;
	}

	.gh-bulb {
		position: absolute;
		width: 0.6rem;
		height: 0.74rem;
		border-radius: 50% 50% 45% 45%;
		background: radial-gradient(circle at 38% 32%, #ffffff, var(--bulb, #ffd66e) 60%);
		box-shadow: 0 0 0.75rem 0.12rem var(--bulb, #ffd66e);
		animation: rx-light-blink 2.6s ease-in-out infinite;
		animation-delay: var(--d, 0ms);
	}

	.gh-lamp {
		position: absolute;
		top: 2.2rem;
		width: 1rem;
		height: 1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c9, #ffb65c 65%, #f08a3c);
		box-shadow: 0 0 1.1rem 0.25rem rgba(255, 186, 100, 0.75);
		animation: rx-light-blink 3.2s ease-in-out infinite;
	}

	.gh-lamp-1 {
		left: 30%;
	}

	.gh-lamp-2 {
		right: 27%;
		animation-delay: -1.4s;
	}

	.gh-ground {
		position: absolute;
		left: 0;
		right: 0;
		top: 8.1rem;
		bottom: 0;
		background:
			repeating-linear-gradient(
				96deg,
				rgba(255, 226, 180, 0.09) 0 0.2rem,
				transparent 0.2rem 1.2rem
			),
			linear-gradient(180deg, #c88d4e, #9c663b 62%, #7d4f31);
	}

	.gh-blanket {
		position: absolute;
		left: 13%;
		top: 8.85rem;
		width: 46%;
		height: 2.7rem;
		border-radius: 0.5rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 244, 224, 0.55) 0 0.7rem,
				transparent 0.7rem 1.4rem
			),
			repeating-linear-gradient(
				0deg,
				rgba(255, 244, 224, 0.55) 0 0.55rem,
				transparent 0.55rem 1.1rem
			),
			linear-gradient(135deg, #e2645a, #c9494a);
		box-shadow: 0 0.35rem 0.7rem rgba(70, 35, 15, 0.3);
		transform: rotate(-2deg) skewX(-12deg);
		z-index: 1;
	}

	.gh-bunny {
		top: 1.05rem;
		left: 1.1rem;
		width: 4.5rem;
		height: 4.5rem;
		filter: drop-shadow(0 0.25rem 0.35rem rgba(70, 30, 20, 0.4));
	}

	.gh-item {
		margin-top: 5.5rem;
		border-color: #f0c48e;
		background: linear-gradient(180deg, rgba(255, 252, 242, 0.97), rgba(255, 236, 208, 0.95));
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.55),
			0 0.55rem 1.2rem rgba(110, 55, 20, 0.34);
	}

	.gh-item.lifted {
		transform: translateY(-0.42rem) scale(1.04) rotate(-2deg);
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 1.4rem 0.2rem rgba(255, 209, 102, 0.7),
			0 0.85rem 1.4rem rgba(110, 55, 20, 0.38);
	}

	.gh-lift-cue {
		position: absolute;
		right: 0.55rem;
		top: 0.55rem;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #ffe08a, #f5a623);
		box-shadow:
			0 0.2rem 0.45rem rgba(120, 70, 10, 0.3),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.55);
		transition: opacity 160ms ease;
	}

	.gh-lift-cue::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.58rem;
		height: 0.58rem;
		border-left: 0.2rem solid #6b3d12;
		border-top: 0.2rem solid #6b3d12;
		transform: translate(-50%, -30%) rotate(45deg);
	}

	.gh-item.lifted .gh-lift-cue {
		opacity: 0;
	}

	.gh-item.lifted:hover {
		transform: translateY(-0.42rem) scale(1.04) rotate(-2deg);
	}

	.gh-options {
		margin-top: 0.75rem;
	}

	.gh-options.prelift .gh-option {
		filter: saturate(0.68) brightness(0.96);
		opacity: 0.9;
	}

	.gh-option {
		min-height: 8.6rem;
		border-color: #efc392;
		background: linear-gradient(180deg, #fffdf6, #ffe8cd);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.8),
			0 0.4rem 0.75rem rgba(110, 55, 20, 0.2);
	}

	.gh-shape {
		width: 4.8rem;
		height: 4.6rem;
	}

	.gh-roof {
		position: absolute;
		left: 50%;
		top: 0.08rem;
		width: 5.2rem;
		height: 1.95rem;
		margin-left: -2.6rem;
		border-radius: 50% 50% 14% 14% / 84% 84% 16% 16%;
		background: linear-gradient(180deg, #d5e2ea, #aabccb);
		box-shadow:
			0 0.12rem 0 rgba(80, 45, 20, 0.28),
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.55);
		transition: transform 220ms ease;
	}

	.gh-roof::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.28rem;
		width: 1.3rem;
		height: 0.36rem;
		margin-left: -0.65rem;
		border-radius: 0.24rem 0.24rem 0 0;
		background: inherit;
		border-top: 2px solid rgba(255, 255, 255, 0.45);
	}

	.gh-roof::after {
		content: '';
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		bottom: 0.28rem;
		height: 0.16rem;
		border-radius: 0.1rem;
		background: rgba(60, 30, 10, 0.24);
	}

	.gh-body {
		position: absolute;
		left: 0.42rem;
		right: 0.42rem;
		top: 1.42rem;
		bottom: 0;
		border-radius: 0.3rem 0.3rem 0.8rem 0.8rem;
		box-shadow:
			inset 0 0.24rem 0 rgba(255, 255, 255, 0.34),
			inset 0 -0.32rem 0 rgba(0, 0, 0, 0.14),
			0 0.42rem 0.65rem rgba(80, 40, 15, 0.28);
		transition: box-shadow 200ms ease;
	}

	.gh-body::before {
		content: '';
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: 0.5rem;
		height: 42%;
		border-radius: 0.22rem;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.2) 0 0.16rem,
			transparent 0.16rem 0.6rem
		);
	}

	.gh-body::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.36rem;
		width: 4rem;
		height: 0.48rem;
		margin-left: -2rem;
		border-radius: 50%;
		background: radial-gradient(ellipse, rgba(70, 35, 15, 0.34), transparent 70%);
	}

	.gh-option[data-bin='paper'] .gh-body {
		background: linear-gradient(180deg, #6fb7ee 0%, #3f8cc9 100%);
	}

	.gh-option[data-bin='plastic'] .gh-body {
		background: linear-gradient(180deg, #ffd36e 0%, #e9a92f 100%);
	}

	.gh-option[data-bin='trash'] .gh-body {
		background: linear-gradient(180deg, #9aa0aa 0%, #6a6f7a 100%);
	}

	.gh-option[data-bin='paper'] .gh-roof {
		background: linear-gradient(180deg, #9ed3f6, #4f97d6);
	}

	.gh-option[data-bin='plastic'] .gh-roof {
		background: linear-gradient(180deg, #ffe294, #e9b23c);
	}

	.gh-option[data-bin='trash'] .gh-roof {
		background: linear-gradient(180deg, #b9bec7, #7c818c);
	}

	.gh-option-word {
		color: #6a3a12;
	}

	.gh-options.armed .gh-option:not(:disabled) {
		box-shadow:
			0 0 0 0.16rem rgba(245, 166, 35, 0.55),
			0 0.45rem 0.85rem rgba(110, 55, 20, 0.24);
	}

	.gh-option.good .gh-roof {
		transform: translateY(-0.52rem) rotate(-10deg);
	}

	.gh-option.good .gh-body {
		box-shadow:
			inset 0 0.24rem 0 rgba(255, 255, 255, 0.4),
			inset 0 -0.32rem 0 rgba(0, 0, 0, 0.12),
			0 0 0.95rem rgba(245, 166, 35, 0.72);
	}

	.gh-option.hot {
		filter: none !important;
		opacity: 1 !important;
	}

	.gh-option.hot .gh-roof {
		transform: translateY(-0.34rem) rotate(-6deg);
	}

	/* ── C — Lantern night drag & drop (nl-) ───────────────────────────────── */
	.nl-stage {
		background: linear-gradient(
			180deg,
			#0b1036 0%,
			#18215c 24%,
			#28347f 44%,
			#39428f 56%,
			#1c3f4d 70%,
			#12313a 100%
		);
		border-color: #3d4a9c;
		padding: 0.4rem 0.6rem 0.85rem;
		color: #fff7ec;
	}

	.nl-star {
		position: absolute;
		border-radius: 50%;
		background: #fff7d6;
		box-shadow: 0 0 0.4rem rgba(255, 244, 200, 0.85);
		animation: rx-twinkle 2.8s ease-in-out infinite;
	}

	.nl-moon {
		position: absolute;
		top: 0.9rem;
		right: 15%;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		box-shadow: inset -0.68rem -0.2rem 0 0 #fff2bf;
		transform: rotate(-18deg);
		animation: rx-moon-glow 4.8s ease-in-out infinite;
	}

	.nl-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.nl-hill-1 {
		top: 5.2rem;
		left: -10%;
		width: 70%;
		height: 4.6rem;
		background: linear-gradient(180deg, #232f6e, #182457);
	}

	.nl-hill-2 {
		top: 5.4rem;
		right: -12%;
		width: 74%;
		height: 4.4rem;
		background: linear-gradient(180deg, #1d2a64, #131e4d);
	}

	.nl-treeline {
		position: absolute;
		top: 4.25rem;
		width: 2.7rem;
		height: 3.8rem;
		z-index: 1;
	}

	.nl-treeline i {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.34rem;
		height: 1.9rem;
		margin-left: -0.17rem;
		border-radius: 0.16rem;
		background: #0c1638;
	}

	.nl-treeline::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 2.6rem;
		height: 2.5rem;
		margin-left: -1.3rem;
		border-radius: 50% 50% 44% 44%;
		background: radial-gradient(circle at 36% 26%, #1e2b66, #0c1638 74%);
		box-shadow:
			0.7rem 0.5rem 0 -0.42rem #0f1a42,
			-0.66rem 0.55rem 0 -0.4rem #0d173c;
		transform-origin: 50% 100%;
		animation: rx-tree-sway 5.6s ease-in-out infinite;
	}

	.nl-tree-1 {
		left: 6.2rem;
	}

	.nl-tree-2 {
		right: 5.6rem;
		top: 4.5rem;
		transform: scale(0.82);
	}

	.nl-tree-3 {
		left: 33%;
		top: 4.9rem;
		transform: scale(0.62);
	}

	.nl-ground {
		position: absolute;
		left: 0;
		right: 0;
		top: 6.9rem;
		bottom: 0;
		background:
			radial-gradient(circle at 22% 32%, rgba(255, 214, 110, 0.16), transparent 34%),
			radial-gradient(circle at 78% 36%, rgba(255, 214, 110, 0.14), transparent 32%),
			repeating-linear-gradient(
				98deg,
				rgba(160, 235, 220, 0.05) 0 0.2rem,
				transparent 0.2rem 1.2rem
			),
			linear-gradient(180deg, #1c4950, #123238 62%, #0d282e);
	}

	.nl-lantern {
		position: absolute;
		top: 1.5rem;
		width: 2rem;
		height: 5.4rem;
		z-index: 1;
		transform-origin: 50% 0;
		animation: rx-lantern-sway 4.4s ease-in-out infinite;
	}

	.nl-lantern i {
		position: absolute;
		left: 50%;
		top: 1.9rem;
		width: 1.35rem;
		height: 1.65rem;
		margin-left: -0.675rem;
		border-radius: 0.45rem;
		background: linear-gradient(180deg, #fff3b8, #ffc24f 55%, #f08f30);
		box-shadow:
			0 0 0.2rem 0.1rem rgba(255, 236, 170, 0.9),
			0 0 1.6rem 0.5rem rgba(255, 190, 90, 0.65);
		animation: rx-light-blink 2.8s ease-in-out infinite;
	}

	.nl-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.22rem;
		height: 2.2rem;
		margin-left: -0.11rem;
		border-radius: 0.12rem;
		background: linear-gradient(180deg, #59639e, #2c3468);
	}

	.nl-lantern::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 3.5rem;
		width: 0.24rem;
		height: 1.9rem;
		margin-left: -0.12rem;
		border-radius: 0.12rem;
		background: linear-gradient(180deg, #3c4684, #1b224e);
	}

	.nl-lantern-1 {
		left: 27%;
	}

	.nl-lantern-2 {
		right: 25%;
		top: 1.75rem;
		transform: scale(0.9);
		animation-delay: -1.6s;
	}

	.nl-lantern-2 i {
		animation-delay: -1.2s;
	}

	.nl-firefly {
		position: absolute;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: #fff7a8;
		box-shadow: 0 0 0.55rem 0.18rem rgba(255, 240, 130, 0.85);
		animation: rx-firefly 5.6s ease-in-out infinite;
		z-index: 2;
	}

	.nl-firefly-1 {
		left: 20%;
		top: 7.4rem;
	}

	.nl-firefly-2 {
		left: 46%;
		top: 5.8rem;
		animation-delay: -1.4s;
		animation-duration: 6.4s;
	}

	.nl-firefly-3 {
		right: 18%;
		top: 7.2rem;
		animation-delay: -2.8s;
	}

	.nl-firefly-4 {
		right: 36%;
		top: 4.3rem;
		animation-delay: -4s;
		animation-duration: 7.2s;
	}

	.nl-firefly-5 {
		left: 9%;
		top: 4.6rem;
		animation-delay: -2s;
		animation-duration: 6s;
	}

	.nl-bunny {
		top: 1.1rem;
		left: 1.05rem;
		width: 4.4rem;
		height: 4.4rem;
		filter: drop-shadow(0 0 0.7rem rgba(255, 222, 150, 0.4));
	}

	.nl-item {
		margin-top: 5.6rem;
		border-color: rgba(160, 182, 255, 0.5);
		background: linear-gradient(180deg, rgba(42, 54, 122, 0.95), rgba(22, 30, 78, 0.96));
		box-shadow:
			inset 0 0 0 1px rgba(255, 255, 255, 0.1),
			0 0 1.5rem rgba(108, 128, 255, 0.38),
			0 0.65rem 1.2rem rgba(0, 0, 20, 0.55);
	}

	.nl-item.lifted {
		transform: translateY(-0.36rem) scale(1.035);
		border-color: #ffd66e;
		box-shadow:
			0 0 0 0.26rem #ffd66e,
			0 0 2rem 0.3rem rgba(255, 214, 110, 0.62),
			0 0.8rem 1.4rem rgba(0, 0, 20, 0.55);
	}

	.nl-item.lifted:hover {
		transform: translateY(-0.36rem) scale(1.035);
	}

	.nl-orbit {
		position: absolute;
		left: 50%;
		top: 44%;
		width: 12.9rem;
		height: 12.9rem;
		margin-left: -6.45rem;
		margin-top: -6.45rem;
		border-radius: 50%;
		border: 1.5px dashed rgba(255, 220, 140, 0.55);
		box-shadow: 0 0 0.7rem rgba(255, 214, 110, 0.22);
		animation: rx-orbit-spin 26s linear infinite;
		pointer-events: none;
	}

	.nl-options {
		margin-top: 0.75rem;
	}

	.nl-options.prelift .nl-option {
		filter: saturate(0.78) brightness(0.9);
	}

	.nl-option {
		min-height: 8.6rem;
		border-color: rgba(140, 160, 255, 0.36);
		background: linear-gradient(180deg, rgba(34, 44, 104, 0.94), rgba(16, 22, 60, 0.96));
		color: #fff7ec;
		box-shadow:
			inset 0 0 0 1px rgba(255, 255, 255, 0.07),
			0 0.5rem 1rem rgba(0, 0, 15, 0.45);
	}

	.nl-option[data-bin='paper'] {
		--c1: #86c9f7;
		--c2: #3a86c8;
		--glow: rgba(96, 176, 240, 0.7);
	}

	.nl-option[data-bin='plastic'] {
		--c1: #ffd978;
		--c2: #e6a52b;
		--glow: rgba(255, 205, 100, 0.7);
	}

	.nl-option[data-bin='trash'] {
		--c1: #b4b9c4;
		--c2: #6c7280;
		--glow: rgba(170, 178, 200, 0.6);
	}

	.nl-shape {
		width: 4.7rem;
		height: 4.75rem;
	}

	.nl-arch {
		position: absolute;
		left: 0.1rem;
		right: 0.1rem;
		top: 0.42rem;
		bottom: 0.22rem;
		border-radius: 2.3rem 2.3rem 0.7rem 0.7rem;
		background:
			radial-gradient(circle at 50% 26%, rgba(255, 255, 255, 0.38), transparent 46%),
			linear-gradient(180deg, var(--c1, #86c9f7), var(--c2, #3a86c8));
		box-shadow:
			inset 0 0.24rem 0.5rem rgba(255, 255, 255, 0.34),
			inset 0 -0.4rem 0.7rem rgba(0, 0, 0, 0.3),
			0 0 1.05rem 0.08rem var(--glow, rgba(96, 176, 240, 0.7));
		transition: box-shadow 200ms ease;
	}

	.nl-arch::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 36%;
		width: 1.25rem;
		height: 1.25rem;
		margin-left: -0.625rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 34%, #fffbe0, #ffd66e 58%, #f5a623);
		box-shadow: 0 0 0.9rem rgba(255, 214, 110, 0.9);
	}

	.nl-arch::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0.4rem;
		width: 2.4rem;
		height: 0.16rem;
		margin-left: -1.2rem;
		border-radius: 0.1rem;
		background: rgba(10, 14, 40, 0.35);
	}

	.nl-base {
		position: absolute;
		left: 0.28rem;
		right: 0.28rem;
		bottom: 0;
		height: 0.5rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #3d4a94, #1b2458);
		box-shadow: 0 0.28rem 0.5rem rgba(0, 0, 15, 0.5);
	}

	.nl-cap {
		position: absolute;
		left: 50%;
		top: 0;
		width: 1.5rem;
		height: 0.72rem;
		margin-left: -0.75rem;
		border-radius: 50% 50% 22% 22%;
		background: linear-gradient(180deg, var(--c1, #86c9f7), var(--c2, #3a86c8));
		box-shadow: 0 0 0.5rem var(--glow, rgba(96, 176, 240, 0.7));
		transition: transform 200ms ease;
		z-index: 1;
	}

	.nl-option-word {
		color: #fff7ec;
		text-shadow: 0 1px 2px rgba(0, 0, 20, 0.5);
	}

	.nl-options.armed .nl-option:not(:disabled) .nl-arch {
		box-shadow:
			inset 0 0.24rem 0.5rem rgba(255, 255, 255, 0.38),
			inset 0 -0.4rem 0.7rem rgba(0, 0, 0, 0.3),
			0 0 1.25rem 0.16rem var(--glow, rgba(96, 176, 240, 0.7));
	}

	.nl-option.hot {
		filter: none !important;
	}

	.nl-option.hot .nl-arch {
		box-shadow:
			0 0 0 0.22rem #ffd66e,
			0 0 0 0.44rem rgba(255, 214, 110, 0.35),
			0 0 1.8rem 0.24rem var(--glow, rgba(96, 176, 240, 0.7));
	}

	.nl-option.hot .nl-cap {
		transform: translateY(-0.3rem) rotate(-8deg);
	}

	.nl-option.good .nl-cap {
		transform: translateY(-0.56rem) rotate(-14deg);
	}

	.nl-option.good .nl-arch {
		box-shadow:
			0 0 0.95rem rgba(245, 166, 35, 0.9),
			inset 0 0.24rem 0.5rem rgba(255, 255, 255, 0.4);
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.rx-win-art {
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

	.rx-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.rx-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.rx-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.rx-win-stars span:nth-child(2) {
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
		flex: none;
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

	.rx-cue-grid {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 0.55rem;
	}

	.rx-cue {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		min-width: 0;
	}

	.rx-cue-art {
		position: relative;
		display: block;
		width: 100%;
		height: 5.7rem;
		min-height: 0;
		border-radius: 0.85rem;
		background: #fff7e8;
		border: 1px solid #efdcc0;
		overflow: hidden;
	}

	.rx-cue-art :global(.recycle-art-wrap) {
		position: absolute;
		left: 50%;
		top: 50%;
		margin: 0;
		transform: translate(-50%, -50%) scale(0.48);
	}

	.rx-cue figcaption {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.08rem;
		font-size: 0.62rem;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.rx-cue figcaption .rx-cue-shared {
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
			padding: 0.95rem 0.7rem 0.8rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.rx-prompt {
			font-size: 1.32rem;
		}

		.rx-hint {
			font-size: 0.84rem;
		}

		.rx-helper {
			font-size: 0.82rem;
		}

		.rx-stage {
			border-radius: 1.15rem;
		}

		.rx-item {
			padding: 0.2rem 0.4rem 0.05rem;
			border-radius: 1.2rem;
		}

		.rx-option {
			min-height: 7.7rem;
			padding: 0.42rem 0.2rem 0.48rem;
			gap: 0.24rem;
			border-radius: 0.95rem;
		}

		.rx-option-word {
			font-size: 0.8rem;
		}

		.rx-bunny {
			width: 3.2rem;
			height: 3.2rem;
		}

		.mg-stage,
		.gh-stage,
		.nl-stage {
			padding: 0.3rem 0.38rem 0.62rem;
		}

		.mg-sun {
			top: 0.55rem;
			right: 19%;
			width: 2.6rem;
			height: 2.6rem;
		}

		.mg-cloud-1 {
			top: 0.9rem;
			left: 26%;
			width: 3.1rem;
			height: 0.9rem;
		}

		.mg-cloud-2 {
			top: 2rem;
			left: 48%;
			width: 2.3rem;
			height: 0.68rem;
		}

		.mg-cloud-3 {
			top: 0.6rem;
			right: 30%;
			width: 2rem;
			height: 0.62rem;
		}

		.mg-hill-1 {
			top: 2.3rem;
			height: 3.3rem;
		}

		.mg-hill-2 {
			top: 2rem;
			height: 3.6rem;
		}

		.mg-fence {
			top: 4.55rem;
			height: 0.85rem;
		}

		.mg-grass {
			top: 5.1rem;
		}

		.mg-tree {
			top: 1.6rem;
			transform: scale(0.8);
		}

		.mg-tree-1 {
			left: 5.4rem;
		}

		.mg-tree-2 {
			right: 5rem;
			top: 1.85rem;
			transform: scale(0.68);
		}

		.mg-flower-3 {
			top: 4.95rem;
		}

		.mg-flower-4 {
			top: 5.35rem;
		}

		.mg-butterfly-1 {
			left: 30%;
			top: 3.7rem;
		}

		.mg-butterfly-2 {
			right: 28%;
			top: 3.2rem;
		}

		.mg-bunny {
			top: 0.8rem;
			left: 0.5rem;
		}

		.mg-item {
			margin-top: 4.5rem;
		}

		.mg-option {
			min-height: 7.7rem;
		}

		.mg-shape {
			width: 4.15rem;
			height: 3.9rem;
		}

		.mg-lid {
			width: 4.6rem;
			height: 0.7rem;
			margin-left: -2.3rem;
			top: 0.1rem;
		}

		.mg-body {
			left: 0.22rem;
			right: 0.22rem;
			top: 0.88rem;
		}

		.mg-body::after {
			width: 3.4rem;
			margin-left: -1.7rem;
		}

		.mg-drag-cue {
			right: 0.35rem;
			top: 0.35rem;
		}

		.gh-sun {
			top: 2.8rem;
			right: 14%;
			width: 4.2rem;
			height: 4.2rem;
		}

		.gh-streak-1 {
			top: 0.9rem;
			left: 27%;
			width: 4.4rem;
		}

		.gh-streak-2 {
			top: 1.8rem;
			left: 46%;
			width: 3.2rem;
		}

		.gh-streak-3 {
			top: 2.35rem;
			left: 8%;
			width: 2.6rem;
		}

		.gh-hill-1,
		.gh-hill-2 {
			top: 4.9rem;
			height: 4rem;
		}

		.gh-treeline {
			top: 2.8rem;
			transform: scale(0.8);
		}

		.gh-tree-1 {
			left: 5rem;
		}

		.gh-tree-2 {
			right: 4.6rem;
			top: 3rem;
			transform: scale(0.68);
		}

		.gh-bulb {
			width: 0.48rem;
			height: 0.6rem;
		}

		.gh-lamp {
			top: 1.9rem;
			width: 0.8rem;
			height: 0.8rem;
		}

		.gh-ground {
			top: 6.7rem;
		}

		.gh-blanket {
			left: 17%;
			top: 7.35rem;
			height: 2.2rem;
		}

		.gh-bunny {
			top: 0.85rem;
			left: 0.5rem;
		}

		.gh-item {
			margin-top: 4.65rem;
		}

		.gh-option {
			min-height: 7.7rem;
		}

		.gh-shape {
			width: 4.05rem;
			height: 3.95rem;
		}

		.gh-roof {
			width: 4.5rem;
			height: 1.65rem;
			margin-left: -2.25rem;
		}

		.gh-body {
			left: 0.3rem;
			right: 0.3rem;
			top: 1.2rem;
		}

		.gh-body::after {
			width: 3.3rem;
			margin-left: -1.65rem;
		}

		.nl-moon {
			top: 0.65rem;
			right: 17%;
			width: 2.2rem;
			height: 2.2rem;
			box-shadow: inset -0.52rem -0.16rem 0 0 #fff2bf;
		}

		.nl-hill-1,
		.nl-hill-2 {
			top: 4.4rem;
			height: 3.7rem;
		}

		.nl-treeline {
			top: 3.7rem;
			transform: scale(0.72);
		}

		.nl-tree-1 {
			left: 4.4rem;
		}

		.nl-tree-2 {
			right: 4rem;
			top: 3.9rem;
			transform: scale(0.62);
		}

		.nl-tree-3 {
			top: 4.2rem;
			left: 34%;
			transform: scale(0.5);
		}

		.nl-ground {
			top: 5.7rem;
		}

		.nl-lantern {
			top: 1.15rem;
			transform: scale(0.8);
			transform-origin: 50% 0;
		}

		.nl-lantern-1 {
			left: 25%;
		}

		.nl-lantern-2 {
			right: 23%;
		}

		.nl-firefly-2 {
			top: 4.9rem;
		}

		.nl-firefly-4 {
			top: 3.7rem;
		}

		.nl-firefly-5 {
			top: 3.9rem;
		}

		.nl-bunny {
			top: 0.9rem;
			left: 0.45rem;
		}

		.nl-item {
			margin-top: 4.75rem;
		}

		.nl-orbit {
			width: 11.4rem;
			height: 11.4rem;
			margin-left: -5.7rem;
			margin-top: -5.7rem;
		}

		.nl-option {
			min-height: 7.7rem;
		}

		.nl-shape {
			width: 3.95rem;
			height: 4rem;
		}

		.nl-arch {
			left: 0.06rem;
			right: 0.06rem;
			top: 0.36rem;
			bottom: 0.2rem;
		}

		.nl-base {
			left: 0.2rem;
			right: 0.2rem;
			height: 0.42rem;
		}

		.nl-cap {
			width: 1.25rem;
			height: 0.62rem;
			margin-left: -0.625rem;
		}

		.rx-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.rx-cue-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.4rem;
		}

		.rx-cue-art {
			height: 5.5rem;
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
		.proto-shell *::after,
		.proto-shell :global(*) {
			transition-duration: 0s !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.idle-bob-btn),
		.rx-pip.next,
		.mg-sun,
		.mg-cloud,
		.mg-canopy,
		.mg-butterfly,
		.gh-sun,
		.gh-streak,
		.gh-treeline::before,
		.gh-bulb,
		.gh-lamp,
		.nl-star,
		.nl-moon,
		.nl-treeline::before,
		.nl-lantern,
		.nl-lantern i,
		.nl-firefly,
		.nl-orbit,
		.rx-option.good,
		.rx-option.wrong,
		.rx-burst,
		.rx-spark,
		.rx-bunny.hop,
		.rx-win-cue :global(svg) {
			animation: none !important;
		}

		.rx-burst {
			display: none !important;
		}

		.rx-option.good,
		.rx-option.wrong,
		.rx-option.hot,
		.rx-item,
		.rx-item.lifted,
		.rx-item:hover,
		.rx-bunny.hop,
		.rx-ghost {
			transform: none !important;
		}

		.rx-ghost {
			margin-left: -1.9rem;
			margin-top: -2.1rem;
		}

		.mg-option.good .mg-lid,
		.gh-option.good .gh-roof,
		.gh-option.hot .gh-roof,
		.nl-option.good .nl-cap,
		.nl-option.hot .nl-cap {
			transform: none !important;
		}
	}
</style>
