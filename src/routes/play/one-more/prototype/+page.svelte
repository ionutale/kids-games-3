<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — One more redesign, round 3 (interaction + sticker/UI
	 * iterations of the chosen round-1 mechanic B, Ten-frame garden row).
	 * All three iterations keep the same proven mechanic over the same four demo
	 * boards (levels 1, 4, 7, 10), reusing only the approved shared realistic
	 * fruit.* stickers (and the shared face.happy bunny in A and C):
	 *   A Bunny's sunny garden planter — rustic wooden planter crate, sprouting next fruit, Bunny hops.
	 *   B Market morning ten-frame crate — slatted produce crate, dropping next fruit, sign bounces.
	 *   C Twilight picnic ten-frame tray — lantern-lit wooden tray, lantern-glow pop, Bunny hops.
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
	} from '#lib/one-more-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const PICKETS = Array.from({ length: 9 }, (_, i) => i);
	const BUNTING = Array.from({ length: 7 }, (_, i) => i);
	const VALANCE = Array.from({ length: 8 }, (_, i) => i);
	const STARS = Array.from({ length: 8 }, (_, i) => i);
	const LANTERNS = Array.from({ length: 5 }, (_, i) => i);
	const FIREFLIES = Array.from({ length: 4 }, (_, i) => i);
	const DAISIES = Array.from({ length: 4 }, (_, i) => i);

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const prefix = $derived(iteration === 'A' ? 'gp' : iteration === 'B' ? 'mk' : 'tw');
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/one-more', { locale }));

	const goal = $derived(m.omore_desc());
	const promptText = $derived(
		m.omore_prompt_lead() + m.omore_prompt_word() + m.omore_prompt_tail()
	);
	const hint = $derived(m.omore_hint());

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

	// ── Shared ten-frame game state (one active iteration; switching resets fresh) ──
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrong = $state<number | null>(null);
	let right = $state<number | null>(null);
	let misses = $state(0);
	let cheer = $state(false);

	// Drag state
	let dragValue = $state<number | null>(null);
	let dragActive = $state(false);
	let hover = $state(false);
	let ghost = $state<{ x: number; y: number } | null>(null);
	let pointerId = -1;
	let startX = 0;
	let startY = 0;
	let moved = false;
	let suppressClick = false;

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct' && right !== null);
	const cells = $derived(
		Array.from({ length: 10 }, (_, i) => {
			const n = i + 1;
			const filled = n <= current.shown;
			const added = n === current.shown + 1 && correct;
			const unused = n > current.shown + 1;
			return { index: i, n, filled, added, unused, addCell: n === current.shown + 1 };
		})
	);
	const helper = $derived.by(() => {
		if (feedback === 'correct') {
			return `One more! ${current.shown} + 1 = ${current.answer}`;
		}
		if (feedback === 'wrong') return 'Count again — which block is one more?';
		const place = iteration === 'A' ? 'planter' : iteration === 'B' ? 'crate' : 'tray';
		return `Count the fruit in the ${place}. Drag the block that is one more into the +1 slot — or just tap it.`;
	});

	function resetDrag(): void {
		pointerId = -1;
		moved = false;
		dragActive = false;
		dragValue = null;
		hover = false;
		ghost = null;
	}
	function start(): void {
		timers.clear();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		wrong = null;
		right = null;
		misses = 0;
		cheer = false;
		suppressClick = false;
		resetDrag();
	}
	function answer(value: number): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			wrong = null;
			right = value;
			feedback = 'correct';
			cheer = true;
			timers.later(ADVANCE_MS, () => {
				if (board < TOTAL_HONEY_PIPS) {
					pips = pips.map((filled, index) => (index === board ? true : filled));
				}
				feedback = null;
				right = null;
				cheer = false;
				if (board + 1 >= TOTAL_DEMO_BOARDS) done = true;
				else board += 1;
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
	function blockDown(event: PointerEvent, value: number): void {
		if (!alive || done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		pointerId = event.pointerId;
		startX = event.clientX;
		startY = event.clientY;
		dragValue = value;
		moved = false;
		dragActive = false;
		hover = false;
		ghost = null;
	}
	function blockMove(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId || dragValue === null) return;
		if (!moved) {
			if (Math.hypot(event.clientX - startX, event.clientY - startY) < 8) return;
			moved = true;
			dragActive = true;
		}
		ghost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		hover = !!under?.closest?.('.tf-slot');
	}
	function blockUp(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		const value = dragValue;
		const wasMoved = moved;
		const over = hover;
		resetDrag();
		if (wasMoved) {
			suppressClick = true;
			timers.later(0, () => {
				suppressClick = false;
			});
			if (over && value !== null && !done && feedback === null) answer(value);
		}
	}
	function blockCancel(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		resetDrag();
	}
	function blockClick(value: number): void {
		if (suppressClick) return;
		answer(value);
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	const ITERATION_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			timers.clear();
			start();
			iteration = key;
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
	function onWindowPointerMove(event: PointerEvent): void {
		blockMove(event);
	}
	function onWindowPointerUp(event: PointerEvent): void {
		blockUp(event);
	}
	function onWindowPointerCancel(event: PointerEvent): void {
		blockCancel(event);
	}
	onDestroy(() => {
		alive = false;
		timers.clear();
		resetDrag();
	});

	const statePanel = $derived({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		equation: done ? '—' : `${current.shown} + 1 = ?`,
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			right !== null ? `Added ${right} ✓` : wrong !== null ? `Added ${wrong} · not one more` : '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	});
</script>

{#snippet tenframe(p: string, ariaLabel: string)}
	<div class="tf-tenframe {p}-tenframe" role="img" aria-label={ariaLabel}>
		{#each cells as cell (cell.n)}
			<span
				class="tf-cell {p}-cell"
				class:filled={cell.filled}
				class:added={cell.added}
				class:unused={cell.unused}
				class:add-cell={cell.addCell && !cell.added}
				data-cell={cell.n}
				data-filled={cell.filled}
				data-added={cell.added}
			>
				{#if cell.filled}
					<span class="tf-fruit {p}-fruit" data-fruit-index={cell.index}>
						<FruitArt fruit={current.fruit} i={cell.index} happy={correct} />
						{#if p === 'gp'}<i class="gp-leaf" aria-hidden="true"></i>{/if}
					</span>
				{:else if cell.added}
					<span class="tf-mini {p}-mini" data-fruit-index={current.shown}>
						<FruitArt fruit={current.fruit} i={current.shown} happy />
						{#if p === 'gp'}<i class="gp-leaf sprout" aria-hidden="true"></i>{/if}
						{#if p === 'tw'}<i class="tw-glow" aria-hidden="true"></i>{/if}
					</span>
				{:else if cell.addCell}
					<span class="tf-plus {p}-plus" aria-hidden="true">+1</span>
				{/if}
			</span>
		{/each}
	</div>
{/snippet}

{#snippet slot(p: string, slotLabel: string)}
	<div
		class="tf-slot {p}-slot"
		class:hot={dragActive && hover}
		class:won={correct}
		class:bad={feedback === 'wrong'}
		data-role="slot"
	>
		<span class="tf-slot-tag {p}-slot-tag" aria-hidden="true">+1</span>
		<span class="tf-slot-label {p}-slot-label">{slotLabel}</span>
		<span class="tf-slot-well {p}-slot-well" aria-hidden="true">
			{#if correct && right !== null}
				<span class="tf-slot-num {p}-slot-block" data-placed={right}>{right}</span>
			{:else}
				<span class="tf-slot-dash {p}-slot-dash"></span>
			{/if}
		</span>
	</div>
{/snippet}

{#snippet blocks(p: string)}
	<div class="tf-blocks {p}-blocks" role="group" aria-label="Which number is one more?">
		{#each current.options as option (option)}
			<button
				class="tf-block {p}-block"
				class:good={correct && right === option}
				class:used={correct && right === option}
				class:wrong={feedback === 'wrong' && wrong === option}
				class:dim={dragActive && dragValue === option}
				data-value={option}
				type="button"
				disabled={feedback !== null}
				aria-label={String(option)}
				onpointerdown={(event) => blockDown(event, option)}
				onclick={() => blockClick(option)}
			>
				{#if p === 'gp'}<span class="gp-block-grain" aria-hidden="true"></span>{/if}
				{#if p === 'mk'}<span class="mk-block-stripe" aria-hidden="true"></span>{/if}
				{#if p === 'tw'}<span class="tw-block-crater" aria-hidden="true"></span>{/if}
				<span class="tf-block-face {p}-block-face">{option}</span>
			</button>
		{/each}
	</div>
{/snippet}

{#snippet burst(p: string)}
	{#if correct && right !== null}
		<span class="tf-burst {p}-burst" aria-hidden="true">
			{#each SPARKS as spark, index (index)}
				<i
					class="tf-spark {p}-spark"
					style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
				></i>
			{/each}
		</span>
	{/if}
{/snippet}

<svelte:head>
	<title>Lumi — One more redesign round 3 (Ten-frame garden row iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 3 (iterations) · not shipped</span>
		<h1>One more — Ten-frame garden row iterations</h1>
		<p>
			Learning goal: <strong>{goal}</strong> Existing game: kind <code>choice</code> with native
			<code>fruitGroup</code>, prompt <code>omore_prompt_lead</code>/<code>
				omore_prompt_word
			</code>/<code>omore_prompt_tail</code> ( <strong class="proto-prompt">“{promptText}”</strong>
			) and hint <code>omore_hint</code> ( <strong class="proto-hint">“{hint}”</strong> ). After
			round 1 prototyped three mechanics and round 2 reworked them, the user chose to go back to the
			round-1 trios and the main agent picked the strongest one:
			<strong>B Ten-frame garden row</strong>. All three round-3 iterations keep that proven
			mechanic over the same four demo boards (Board 1 Level 1 / apple / shown 1 → answer 2 options
			4, 2; Board 2 Level 4 / banana / shown 3 → answer 4 options 4, 1, 6; Board 3 Level 7 / lemon /
			shown 5 → answer 6 options 8, 6, 7; Board 4 Level 10 / watermelon / shown 7 → answer 8 options
			9, 8, 10, 6): a 5 × 2 ten-frame holds realistic fruit in its first <code>shown</code> cells,
			an empty dashed “+1” slot waits beside it and chunky wooden number blocks sit below. Drag the
			block that is one more onto the +1 slot (fixed rotated ghost, dimmed source block, honey-hot
			slot on hover, calm drop-away with no penalty) or just tap it — the right block lands, the
			next ten-frame cell gets one more realistic fruit, 6 sparks pop, the helper turns green, a
			honey pip fills after a 1040 ms hold and the 4th board shows the win card with Confetti + Play
			again; wrong choices show coral block + coral slot shake and <code>tryAgain</code> “Try
			again!” with a 900 ms lock (no fail state, misses counted).
			<strong>A Bunny's sunny garden planter</strong> — a warm sunny backyard garden with picket
			fence, tall sunflowers and daisies, watering can, terracotta pots, layered green hills,
			glowing sun, two drifting clouds, butterflies and the shared realistic bunny; the ten-frame is
			a rustic wooden planter crate of 5 × 2 soil cells where the next fruit sprouts with a tiny
			leaf sprig, the block drops in with a soil/leaf puff and Bunny hops.
			<strong>B Market morning ten-frame crate</strong>
			— a honey/cream striped awning market stall with hanging sign, bunting, stacked produce baskets,
			chalkboard and warm morning sun; the ten-frame is a slatted wooden produce crate, the block flips
			green in the +1 mini-crate slot, the next fruit drops in from above with a bounce and the hanging
			sign gives a tiny bounce (no Bunny).
			<strong>C Twilight picnic ten-frame tray</strong>
			— a deep blue-violet dusk with stars, glowing crescent moon, string of warm glowing lanterns, fireflies,
			meadow hills, red gingham picnic blanket and hamper with the shared realistic bunny; the wooden
			ten-frame tray sits on the blanket with honey-lit cells, moon-pale blocks sit on a little cloth,
			the moon block glows honey in the +1 tray slot and the next fruit pops with a warm lantern-glow
			pop and Bunny hops. Shared art only: the 10 approved shared realistic
			<code>fruit.*</code>
			stickers and the shared realistic bunny
			<code>face.happy</code> in A and C — no new stickers, art keys or messages.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="One more round 3 iterations">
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
					<div class="tf-win-art {prefix}-win-art" aria-hidden="true">
						<span class="tf-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="tf-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{active.doneTitle}</h2>
					<p>{active.doneSubtitle}</p>
					<div class="tf-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					<button class="btn" type="button" onclick={start}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.omore_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<p class="tf-helper {prefix}-helper" class:good={correct}>{helper}</p>
				<div class="tf-pips" aria-hidden="true">
					{#each pips as filled, index (index)}
						<span class="tf-pip" class:full={filled}></span>
					{/each}
				</div>

				{#if iteration === 'A'}
					<div
						class="tf-stage gp-stage"
						data-iteration="A"
						data-feedback={feedback ?? ''}
						data-board={board + 1}
					>
						<span class="gp-sky" aria-hidden="true"></span>
						<span class="gp-sun" aria-hidden="true"></span>
						<span class="gp-cloud c1" aria-hidden="true"></span>
						<span class="gp-cloud c2" aria-hidden="true"></span>
						<span class="gp-hill back" aria-hidden="true"></span>
						<span class="gp-hill front" aria-hidden="true"></span>
						<span class="gp-fence" aria-hidden="true">
							{#each PICKETS as i (i)}<i></i>{/each}
							<b class="rail top"></b><b class="rail bottom"></b>
						</span>
						<span class="gp-ground" aria-hidden="true"></span>
						<span class="gp-sunflowers" aria-hidden="true">
							<i class="gp-sunflower s1"><b></b></i>
							<i class="gp-sunflower s2"><b></b></i>
							<i class="gp-sunflower s3"><b></b></i>
						</span>
						<span class="gp-daisies" aria-hidden="true">
							{#each DAISIES as i (i)}<i class="gp-daisy d{i + 1}"></i>{/each}
						</span>
						<span class="gp-can" aria-hidden="true">
							<i class="gp-can-body"></i>
							<i class="gp-can-spout"></i>
							<i class="gp-can-handle"></i>
						</span>
						<span class="gp-pots" aria-hidden="true">
							<i class="gp-pot p1"></i><i class="gp-pot p2"></i>
						</span>
						<i class="gp-butterfly b1" aria-hidden="true"></i>
						<i class="gp-butterfly b2" aria-hidden="true"></i>
						<div class="tf-play gp-play">
							<div class="gp-bunny" class:cheer class:happy={correct} role="img" aria-label="Bunny">
								<span class="gp-bunny-glow" aria-hidden="true"></span>
								<span class="gp-bunny-face"><BunnyFace emotion="happy" i={2} /></span>
							</div>
							<div class="tf-crate gp-crate" class:good={correct} class:sprout={correct}>
								<span class="tf-crate-label gp-crate-label">Ten-frame planter</span>
								{@render tenframe('gp', `${current.shown} fruit in the ten-frame planter`)}
								<span class="tf-count gp-count" aria-hidden="true">
									{#if correct && right !== null}
										{current.shown} + 1 = {current.answer}
									{:else}
										{current.shown}
									{/if}
								</span>
							</div>
							{@render slot('gp', '+1 planter slot')}
						</div>
						{#if correct && right !== null}
							<span class="gp-puff tf-puff" aria-hidden="true"><i></i><i></i><i></i></span>
						{/if}
						{@render burst('gp')}
						<div class="gp-wheelbarrow">
							<span class="gp-wheelbarrow-bed" aria-hidden="true"></span>
							{@render blocks('gp')}
							<span class="gp-wheel" aria-hidden="true"></span>
							<span class="gp-wheelbarrow-handle" aria-hidden="true"></span>
						</div>
					</div>
				{:else if iteration === 'B'}
					<div
						class="tf-stage mk-stage"
						data-iteration="B"
						data-feedback={feedback ?? ''}
						data-board={board + 1}
					>
						<span class="mk-sky" aria-hidden="true"></span>
						<span class="mk-sun" aria-hidden="true"></span>
						<span class="mk-cloud c1" aria-hidden="true"></span>
						<span class="mk-cloud c2" aria-hidden="true"></span>
						<span class="mk-hill back" aria-hidden="true"></span>
						<span class="mk-hill front" aria-hidden="true"></span>
						<span class="mk-ground" aria-hidden="true"></span>
						<span class="mk-stall" aria-hidden="true">
							<i class="mk-awning"></i>
							<i class="mk-valance">
								{#each VALANCE as i (i)}<b></b>{/each}
							</i>
							<i class="mk-pole left"></i>
							<i class="mk-pole right"></i>
							<i class="mk-counter"></i>
						</span>
						<span class="mk-bunting" aria-hidden="true">
							{#each BUNTING as i (i)}<i></i>{/each}
						</span>
						<span class="mk-sign" class:bounce={cheer} aria-hidden="true">
							<i class="mk-sign-string l"></i><i class="mk-sign-string r"></i>
							<b>FRESH FRUIT</b>
						</span>
						<span class="mk-baskets" aria-hidden="true">
							<i class="mk-basket b1"><b></b><b></b><b></b></i>
							<i class="mk-basket b2"><b></b><b></b></i>
							<i class="mk-crate-stack"></i>
						</span>
						<span class="mk-chalkboard" aria-hidden="true">
							<i class="mk-chalk-line l1"></i><i class="mk-chalk-line l2"></i><b>+1</b>
						</span>
						<div class="tf-play mk-play">
							<div class="tf-crate mk-crate" class:good={correct}>
								<span class="tf-crate-label mk-crate-label">Ten-frame produce crate</span>
								{@render tenframe('mk', `${current.shown} fruit in the ten-frame crate`)}
								<span class="tf-count mk-count" aria-hidden="true">
									{#if correct && right !== null}
										{current.shown} + 1 = {current.answer}
									{:else}
										{current.shown}
									{/if}
								</span>
							</div>
							{@render slot('mk', '+1 mini-crate slot')}
						</div>
						{@render burst('mk')}
						<div class="mk-tray">
							{@render blocks('mk')}
						</div>
					</div>
				{:else}
					<div
						class="tf-stage tw-stage"
						data-iteration="C"
						data-feedback={feedback ?? ''}
						data-board={board + 1}
					>
						<span class="tw-sky" aria-hidden="true"></span>
						<span class="tw-stars" aria-hidden="true">
							{#each STARS as i (i)}<i class="tw-star"></i>{/each}
						</span>
						<span class="tw-moon" aria-hidden="true"><i class="tw-moon-cut"></i></span>
						<span class="tw-hill back" aria-hidden="true"></span>
						<span class="tw-hill front" aria-hidden="true"></span>
						<span class="tw-meadow" aria-hidden="true"></span>
						<span class="tw-lanterns" aria-hidden="true">
							<i class="tw-string"></i>
							{#each LANTERNS as i (i)}<i class="tw-lantern l{i + 1}"><b></b></i>{/each}
						</span>
						{#each FIREFLIES as i (i)}<i class="tw-firefly f{i + 1}" aria-hidden="true"></i>{/each}
						<span class="tw-blanket" aria-hidden="true"></span>
						<span class="tw-hamper" aria-hidden="true">
							<i class="tw-hamper-handle"></i>
							<i class="tw-hamper-body"></i>
							<i class="tw-hamper-band"></i>
							<i class="tw-hamper-lid"></i>
						</span>
						<div class="tf-play tw-play">
							<div class="tw-bunny" class:cheer class:happy={correct} role="img" aria-label="Bunny">
								<span class="tw-bunny-glow" aria-hidden="true"></span>
								<span class="tw-bunny-face"><BunnyFace emotion="happy" i={2} /></span>
							</div>
							<div class="tf-crate tw-crate" class:good={correct}>
								<span class="tf-crate-label tw-crate-label">Ten-frame moon tray</span>
								{@render tenframe('tw', `${current.shown} fruit in the ten-frame tray`)}
								<span class="tf-count tw-count" aria-hidden="true">
									{#if correct && right !== null}
										{current.shown} + 1 = {current.answer}
									{:else}
										{current.shown}
									{/if}
								</span>
							</div>
							{@render slot('tw', '+1 tray slot')}
						</div>
						{@render burst('tw')}
						<div class="tw-cloth">
							{@render blocks('tw')}
						</div>
					</div>
				{/if}

				<p
					class="feedback tf-feedback"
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
					<dt>Added</dt>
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

	<section class="proto-tray" aria-label="Fruits in One more">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused in all three iterations; A and C
				also reuse the shared realistic bunny <code>face.happy</code> sticker — no new stickers, art keys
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

{#if dragActive && ghost && dragValue !== null}
	<span
		class="tf-ghost {prefix}-ghost"
		style={`left:${ghost.x}px; top:${ghost.y}px;`}
		aria-hidden="true"
	>
		<span>{dragValue}</span>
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
	.proto-reset:focus-visible {
		outline: 4px solid var(--sky, #5aa9e6);
		outline-offset: 3px;
	}

	.proto-done {
		position: relative;
		text-align: center;
		padding: 1rem 0.5rem 1rem;
	}

	.tf-win-art {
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

	.gp-win-art {
		background: #fff9e8;
		border-color: #d9b478;
	}

	.mk-win-art {
		background: #fff6e0;
		border-color: #d9a04e;
	}

	.tw-win-art {
		background: #f4f0ff;
		border-color: #b6a9e2;
	}

	.tf-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.tf-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tf-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.tf-win-stars span:nth-child(2) {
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

	/* ── Shared helpers, pips, bursts, ghosts ─────────────────────────────── */
	.tf-helper {
		display: flex;
		align-items: center;
		justify-content: center;
		width: fit-content;
		max-width: 100%;
		margin: 0.05rem auto 0.42rem;
		padding: 0.28rem 0.8rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcba;
		color: #7a4a12;
		font-size: 0.84rem;
		font-weight: 700;
		line-height: 1.25;
		text-align: center;
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.tf-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.tf-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.26rem 0.48rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.tf-pip {
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 0.42rem;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.tf-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.tf-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.tf-burst {
		position: absolute;
		left: 48%;
		top: 56%;
		width: 0;
		height: 0;
		z-index: 9;
		pointer-events: none;
	}

	.tf-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: one-more-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.tf-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.tf-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.tf-ghost {
		position: fixed;
		z-index: 96;
		display: grid;
		place-items: center;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 0.85rem;
		border: 3px solid;
		transform: translate(-50%, -50%) rotate(-5deg);
		pointer-events: none;
		box-sizing: border-box;
		font-weight: 900;
		line-height: 1;
		font-size: 1.6rem;
	}

	.gp-ghost {
		background: linear-gradient(180deg, #fff0d2 0%, #efc98c 55%, #d6a765 100%);
		border-color: #8a5a2b;
		color: #5a3a12;
		box-shadow: 0 0.35rem 0.5rem rgba(80, 45, 10, 0.3);
	}

	.mk-ghost {
		background: linear-gradient(180deg, #fff1d6 0%, #f3c98a 52%, #d99a52 100%);
		border-color: #b06a2c;
		color: #6b3d12;
		box-shadow: 0 0.35rem 0.5rem rgba(110, 60, 15, 0.3);
	}

	.tw-ghost {
		background: linear-gradient(180deg, #ffffff 0%, #f0ecff 48%, #cfc7f0 100%);
		border-color: #9a8fc7;
		color: #3f3475;
		box-shadow: 0 0.35rem 0.5rem rgba(15, 12, 50, 0.42);
	}

	/* ── Shared stage / play pieces ───────────────────────────────────────── */
	.tf-stage {
		position: relative;
		min-height: 28.5rem;
		padding: 0.75rem 0.8rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #d9cdb4;
		overflow: hidden;
		overflow: clip;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #bfe4ff;
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease;
	}

	.tf-stage[data-feedback='correct'] {
		border-color: #b9dcb1;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.24);
	}

	.tf-stage[data-feedback='wrong'] {
		border-color: #efbdb6;
		box-shadow: 0 0 0 3px rgba(228, 87, 79, 0.16);
	}

	.tf-play {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.65rem;
		width: 100%;
		margin-top: auto;
	}

	.tf-crate {
		flex: 0 1 20rem;
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.28rem;
		padding: 0.34rem 0.4rem 0.4rem;
		border-radius: 1.15rem;
		border: 2px solid #b7854e;
		background: linear-gradient(180deg, #f0d3a6 0%, #dcb37c 60%, #c99a60 100%);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.45),
			0 0.36rem 0 #9c6d3c,
			0 0.62rem 0.85rem rgba(70, 50, 20, 0.24);
		box-sizing: border-box;
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease,
			background 200ms ease;
	}

	.tf-crate.good {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.45),
			0 0.36rem 0 #5f9f63,
			0 0 0 4px rgba(111, 191, 115, 0.28),
			0 0.62rem 0.85rem rgba(50, 110, 60, 0.24);
	}

	.tf-crate-label {
		font-size: 0.62rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #7d5026;
		line-height: 1.1;
		transition: color 200ms ease;
	}

	.tf-crate.good .tf-crate-label {
		color: #2f6b36;
	}

	.tf-tenframe {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: clamp(0.2rem, 0.9vw, 0.36rem);
		width: 100%;
		padding: clamp(0.26rem, 0.9vw, 0.4rem);
		border-radius: 0.85rem;
		border: 2px solid #b7854e;
		background: linear-gradient(180deg, #e8c797 0%, #d2a36a 100%);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.4);
		box-sizing: border-box;
		transition: border-color 200ms ease;
	}

	.tf-crate.good .tf-tenframe {
		border-color: #6fbf73;
	}

	.tf-cell {
		position: relative;
		display: grid;
		place-items: center;
		min-width: 0;
		aspect-ratio: 1;
		border-radius: 0.6rem;
		border: 2px dashed #e2cba4;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 180ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.tf-cell.filled {
		border-style: solid;
		border-color: #e7cfa8;
		background: #fffdf6;
	}

	.tf-cell.add-cell {
		border-color: #e3a83e;
		background: #fff2d2;
		box-shadow: inset 0 0 0 2px rgba(245, 166, 35, 0.2);
	}

	.tf-cell.added {
		border-style: solid;
		border-color: #6fbf73;
		background: #eef9ea;
		box-shadow: 0 0 0 2px rgba(111, 191, 115, 0.3);
	}

	.tf-cell.unused {
		border-color: #eadfc9;
		background: rgba(255, 250, 240, 0.5);
		opacity: 0.72;
	}

	.tf-plus {
		font-size: clamp(0.72rem, 2.6vw, 0.95rem);
		font-weight: 900;
		color: #b0651c;
		line-height: 1;
	}

	.tf-fruit,
	.tf-mini {
		position: relative;
		display: block;
		width: 86%;
		height: 86%;
	}

	.tf-fruit :global(svg),
	.tf-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tf-count {
		font-size: 0.82rem;
		font-weight: 800;
		color: #6b4520;
		line-height: 1.1;
		letter-spacing: 0.02em;
		transition: color 200ms ease;
	}

	.tf-crate.good .tf-count {
		color: #2f6b36;
	}

	.tf-slot {
		position: relative;
		flex: 0 0 5.6rem;
		align-self: stretch;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.28rem;
		padding: 0.4rem 0.3rem;
		border-radius: 1rem;
		border: 2.5px dashed #dfa84e;
		background: rgba(255, 250, 240, 0.9);
		box-shadow: inset 0 0 0 3px rgba(255, 255, 255, 0.5);
		box-sizing: border-box;
		transition:
			border-color 180ms ease,
			background 180ms ease,
			box-shadow 180ms ease,
			transform 180ms ease;
	}

	.tf-slot.hot {
		border-color: #f5a623;
		background: #fff2cf;
		box-shadow:
			inset 0 0 0 3px rgba(255, 255, 255, 0.55),
			0 0 0 4px rgba(245, 166, 35, 0.28);
		transform: translateY(-2px);
	}

	.tf-slot.won {
		border-style: solid;
		border-color: #6fbf73;
		background: #eef9ea;
		box-shadow:
			inset 0 0 0 3px rgba(255, 255, 255, 0.55),
			0 0 0 4px rgba(111, 191, 115, 0.26);
	}

	.tf-slot.bad {
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow:
			inset 0 0 0 3px rgba(255, 255, 255, 0.5),
			0 0 0 4px rgba(228, 87, 79, 0.2);
		animation: one-more-shake 420ms ease;
	}

	.tf-slot-tag {
		display: inline-grid;
		place-items: center;
		min-width: 1.7rem;
		height: 1.35rem;
		padding: 0 0.42rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.74rem;
		font-weight: 900;
		line-height: 1;
		letter-spacing: 0.03em;
		box-shadow: 0 0.14rem 0 #c4841a;
		box-sizing: border-box;
	}

	.tf-slot-label {
		font-size: 0.66rem;
		font-weight: 900;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #a86a1c;
		line-height: 1.12;
		text-align: center;
	}

	.tf-slot.won .tf-slot-label {
		color: #2f6b36;
	}

	.tf-slot.bad .tf-slot-label {
		color: #a8322c;
	}

	.tf-slot-well {
		display: grid;
		place-items: center;
		width: clamp(2.6rem, 9vw, 3.2rem);
		height: clamp(2.6rem, 9vw, 3.2rem);
		border-radius: 0.8rem;
		background: #fffdf7;
		border: 2px dashed #d9b27c;
		box-sizing: border-box;
		transition:
			border-color 180ms ease,
			background 180ms ease;
	}

	.tf-slot.won .tf-slot-well {
		border-style: solid;
		border-color: #6fbf73;
		background: #ffffff;
	}

	.tf-slot-dash {
		width: 1.1rem;
		height: 0.22rem;
		border-radius: 999px;
		background: #e0bd86;
	}

	.tf-slot-num {
		font-size: clamp(1.3rem, 4.6vw, 1.65rem);
		font-weight: 900;
		color: #23522a;
		line-height: 1;
		animation: one-more-tag-hop 420ms cubic-bezier(0.2, 1.3, 0.4, 1) both;
	}

	.tf-blocks {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: clamp(0.5rem, 2.4vw, 0.85rem);
		flex-wrap: wrap;
		width: 100%;
		margin-top: 0.55rem;
		padding: 0.15rem 0 0.1rem;
	}

	.tf-block {
		position: relative;
		display: grid;
		place-items: center;
		width: clamp(3.6rem, 13vw, 4.4rem);
		height: clamp(3.6rem, 13vw, 4.4rem);
		min-width: 3.4rem;
		min-height: 3.4rem;
		padding: 0;
		border-radius: 0.95rem;
		border: 3px solid #8a5a2b;
		background: linear-gradient(180deg, #fff0d2 0%, #efc98c 48%, #d6a765 100%);
		color: #5a3a12;
		font: inherit;
		font-weight: 900;
		font-size: clamp(1.6rem, 6vw, 2.05rem);
		line-height: 1;
		cursor: pointer;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.7),
			inset 0 -0.24rem 0 rgba(138, 90, 43, 0.22),
			0 0.32rem 0 #7c4d20,
			0 0.58rem 0.8rem rgba(70, 40, 10, 0.26);
		transition:
			transform 150ms ease,
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			color 160ms ease,
			opacity 160ms ease,
			filter 160ms ease;
		touch-action: none;
		-webkit-tap-highlight-color: transparent;
		box-sizing: border-box;
	}

	.tf-block-face {
		position: relative;
		z-index: 1;
		display: block;
		line-height: 1;
	}

	.tf-block:hover:not(:disabled) {
		transform: translateY(-2px) rotate(-1.5deg);
		filter: brightness(1.03);
	}

	.tf-block:active:not(:disabled) {
		transform: translateY(2px);
	}

	.tf-block:focus-visible {
		outline: 4px solid var(--sky, #5aa9e6);
		outline-offset: 3px;
	}

	.tf-block:disabled {
		cursor: default;
	}

	.tf-block.dim {
		opacity: 0.42;
	}

	.tf-block.used {
		opacity: 0.55;
	}

	.tf-block.good {
		border-color: #6fbf73;
		background: linear-gradient(180deg, #ffffff 0%, #dcf5d4 48%, #9fd998 100%);
		color: #23522a;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.75),
			0 0.32rem 0 #4f9a55,
			0 0.58rem 0.8rem rgba(50, 110, 60, 0.28);
		animation: one-more-good-hop 520ms cubic-bezier(0.25, 1.3, 0.4, 1);
	}

	.tf-block.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #ffffff 0%, #ffe2df 48%, #f2a39c 100%);
		color: #6e1f1b;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.7),
			0 0.32rem 0 #b93a34,
			0 0.58rem 0.8rem rgba(160, 60, 50, 0.28);
		animation: one-more-shake 420ms ease;
	}

	.tf-puff {
		position: absolute;
		left: 36%;
		top: 54%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.tf-puff i {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.72rem;
		height: 0.46rem;
		border-radius: 100% 0 100% 0;
		background: #7bbf62;
		opacity: 0;
		animation: gp-puff 620ms ease-out forwards;
	}

	.tf-puff i:nth-child(1) {
		--px: -1.5rem;
		--py: -1.1rem;
	}

	.tf-puff i:nth-child(2) {
		--px: 1.3rem;
		--py: -1.5rem;
		background: #95cf6d;
		animation-delay: 50ms;
	}

	.tf-puff i:nth-child(3) {
		--px: 0.4rem;
		--py: 1rem;
		background: #c99b68;
		animation-delay: 90ms;
	}

	/* ── A — Bunny's sunny garden planter ─────────────────────────────────── */
	.gp-stage {
		min-height: 29rem;
		border-color: #d9c795;
		background: linear-gradient(180deg, #a8dcff 0%, #ffe9b8 100%);
	}

	.gp-sky {
		position: absolute;
		inset: 0 0 44% 0;
		background: linear-gradient(180deg, #9fd8ff 0%, #ffe9b8 96%);
		pointer-events: none;
		z-index: 0;
	}

	.gp-sun {
		position: absolute;
		right: 1.4rem;
		top: 1.1rem;
		width: 3.4rem;
		height: 3.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 42%, #fffbe0 0 38%, #ffd45e 68%);
		box-shadow:
			0 0 0 0.5rem rgba(255, 226, 130, 0.42),
			0 0 0 1.05rem rgba(255, 226, 130, 0.2);
		z-index: 1;
		pointer-events: none;
		animation: gp-sun-pulse 4.2s ease-in-out infinite alternate;
	}

	.gp-cloud {
		position: absolute;
		z-index: 1;
		width: 3.4rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.93;
		animation: one-more-cloud-drift 9s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.gp-cloud::before,
	.gp-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.gp-cloud::before {
		width: 1.5rem;
		height: 1.5rem;
		left: 0.45rem;
		top: -0.65rem;
	}

	.gp-cloud::after {
		width: 1.1rem;
		height: 1.1rem;
		left: 1.6rem;
		top: -0.45rem;
	}

	.gp-cloud.c1 {
		left: 26%;
		top: 2.1rem;
	}

	.gp-cloud.c2 {
		right: 27%;
		top: 3.4rem;
		width: 2.6rem;
		height: 1rem;
		animation-duration: 11.5s;
		animation-direction: alternate-reverse;
		opacity: 0.85;
	}

	.gp-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		pointer-events: none;
		z-index: 0;
	}

	.gp-hill.back {
		left: -5rem;
		right: -4rem;
		bottom: 30%;
		height: 40%;
		background: linear-gradient(180deg, #cbe9a8, #a9d98c);
	}

	.gp-hill.front {
		left: -3rem;
		right: -6rem;
		bottom: 23%;
		height: 34%;
		background: linear-gradient(180deg, #a6dc8f, #86c978);
	}

	.gp-fence {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 34%;
		height: 2.7rem;
		display: flex;
		align-items: flex-end;
		gap: 0.4rem;
		padding: 0 0.8rem;
		z-index: 1;
		pointer-events: none;
	}

	.gp-fence i {
		flex: 1 1 0;
		min-width: 0;
		height: 2.1rem;
		background: linear-gradient(180deg, #fffdf6, #f1e4c8);
		border: 2px solid #d9c69e;
		border-bottom: 0;
		border-radius: 0.22rem 0.22rem 0 0;
		clip-path: polygon(50% 0, 100% 22%, 100% 100%, 0 100%, 0 22%);
		box-sizing: border-box;
	}

	.gp-fence .rail {
		position: absolute;
		left: 0.4rem;
		right: 0.4rem;
		height: 0.3rem;
		border-radius: 999px;
		background: #ead9b6;
		border: 1px solid #d9c69e;
		box-sizing: border-box;
	}

	.gp-fence .rail.top {
		bottom: 1.25rem;
	}

	.gp-fence .rail.bottom {
		bottom: 0.4rem;
	}

	.gp-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 46%;
		background: linear-gradient(180deg, #a9db8c 0%, #85c873 100%);
		pointer-events: none;
		z-index: 0;
	}

	.gp-sunflowers {
		position: absolute;
		left: 1rem;
		top: 4.3rem;
		width: 4.6rem;
		height: 7.6rem;
		z-index: 1;
		pointer-events: none;
	}

	.gp-sunflower {
		position: absolute;
		bottom: 0;
		width: 0.34rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #5b9a4b, #43803a);
		transform-origin: 50% 100%;
		animation: gp-sway 3.8s ease-in-out infinite alternate;
	}

	.gp-sunflower b {
		position: absolute;
		top: -1.15rem;
		left: 50%;
		width: 2rem;
		height: 2rem;
		margin-left: -1rem;
		border-radius: 50%;
		background: radial-gradient(circle, #6b3f1a 0 24%, #ffcf3d 27% 62%, #f5a623 66% 100%);
		box-shadow: 0 0 0 0.24rem #ffd95e;
	}

	.gp-sunflower.s1 {
		left: 0.2rem;
		height: 5.6rem;
	}

	.gp-sunflower.s2 {
		left: 1.9rem;
		height: 7rem;
		animation-delay: 0.7s;
	}

	.gp-sunflower.s3 {
		left: 3.4rem;
		height: 4.4rem;
		animation-delay: 1.3s;
	}

	.gp-daisies {
		position: absolute;
		right: 1.2rem;
		bottom: 9%;
		width: 6.4rem;
		height: 4.4rem;
		z-index: 2;
		pointer-events: none;
	}

	.gp-daisy {
		position: absolute;
		width: 0.82rem;
		height: 0.82rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffcf3d 0 30%, #ffffff 34% 70%, transparent 74%);
		animation: gp-sway 4.6s ease-in-out infinite alternate;
	}

	.gp-daisy.d1 {
		left: 0.2rem;
		top: 1.6rem;
	}

	.gp-daisy.d2 {
		left: 1.9rem;
		top: 0.5rem;
		animation-delay: 0.6s;
	}

	.gp-daisy.d3 {
		left: 3.4rem;
		top: 2rem;
		animation-delay: 1.1s;
	}

	.gp-daisy.d4 {
		left: 4.9rem;
		top: 0.9rem;
		animation-delay: 0.3s;
	}

	.gp-can {
		position: absolute;
		right: 1.4rem;
		top: 6.9rem;
		width: 3.6rem;
		height: 2.6rem;
		z-index: 1;
		pointer-events: none;
	}

	.gp-can-body {
		position: absolute;
		left: 0.75rem;
		bottom: 0;
		width: 2rem;
		height: 1.8rem;
		border-radius: 0.45rem;
		background: linear-gradient(180deg, #9bd7ea, #5aa9c9);
		border: 2px solid #3d87a6;
		box-sizing: border-box;
	}

	.gp-can-spout {
		position: absolute;
		right: -0.95rem;
		bottom: 0.9rem;
		width: 1.7rem;
		height: 0.42rem;
		border-radius: 999px;
		background: #5aa9c9;
		border: 1px solid #3d87a6;
		transform: rotate(-28deg);
		transform-origin: left center;
	}

	.gp-can-handle {
		position: absolute;
		left: 0;
		bottom: 0.4rem;
		width: 1.15rem;
		height: 1.35rem;
		border: 3px solid #4b97b6;
		border-right-color: transparent;
		border-radius: 50%;
		box-sizing: border-box;
	}

	.gp-pots {
		position: absolute;
		right: 2.4rem;
		bottom: 13%;
		width: 4rem;
		height: 1.8rem;
		z-index: 2;
		pointer-events: none;
	}

	.gp-pot {
		position: absolute;
		bottom: 0;
		width: 1.7rem;
		height: 1.5rem;
		background: linear-gradient(180deg, #e08a5c, #c2653c);
		clip-path: polygon(6% 0, 94% 0, 80% 100%, 20% 100%);
		box-shadow: inset 0 0.28rem 0 rgba(255, 255, 255, 0.28);
	}

	.gp-pot.p1 {
		left: 0;
	}

	.gp-pot.p2 {
		right: 0;
		width: 1.35rem;
		height: 1.2rem;
	}

	.gp-butterfly {
		position: absolute;
		width: 0.86rem;
		height: 0.86rem;
		z-index: 2;
		pointer-events: none;
		background:
			radial-gradient(ellipse at 26% 50%, #ffb3c8 0 48%, transparent 52%),
			radial-gradient(ellipse at 74% 50%, #b9a2ea 0 48%, transparent 52%);
		animation: gp-flutter 4.6s ease-in-out infinite alternate;
	}

	.gp-butterfly.b1 {
		left: 31%;
		top: 21%;
	}

	.gp-butterfly.b2 {
		right: 25%;
		top: 31%;
		animation-delay: 1.2s;
	}

	.gp-play {
		display: grid;
		grid-template-columns: auto minmax(0, 20rem) 5.7rem;
		align-items: end;
		justify-content: center;
		gap: 0.55rem;
	}

	.gp-bunny {
		position: relative;
		width: clamp(4rem, 10vw, 5.2rem);
		height: clamp(4rem, 10vw, 5.2rem);
		margin-bottom: 0.4rem;
		z-index: 3;
		transform-origin: 50% 92%;
	}

	.gp-bunny-glow {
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

	.gp-bunny-face {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gp-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		filter: drop-shadow(0 0.26rem 0.32rem rgba(70, 60, 20, 0.28));
	}

	.gp-bunny.happy .gp-bunny-glow {
		opacity: 1;
		transform: scale(1.16);
	}

	.gp-bunny.cheer {
		animation: one-more-bunny-hop 620ms cubic-bezier(0.3, 1.25, 0.45, 1);
	}

	.gp-crate {
		border-color: #b7854e;
		background: linear-gradient(180deg, #f0d3a6 0%, #dcb37c 60%, #c99a60 100%);
	}

	.gp-crate.sprout {
		background: linear-gradient(180deg, #e9d9ae 0%, #d5b47c 60%, #c39a62 100%);
	}

	.gp-tenframe {
		border-color: #6d4527;
		background: linear-gradient(180deg, #8a5c36 0%, #6f4626 100%);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.18);
	}

	.gp-crate.good .gp-tenframe {
		border-color: #6fbf73;
	}

	.gp-cell {
		border: 2px dashed #a67c52;
		background: #6f4a2c;
		box-shadow: inset 0 0.16rem 0.24rem rgba(30, 15, 0, 0.26);
	}

	.gp-cell.filled {
		border-style: solid;
		border-color: #7a5230;
		background: radial-gradient(circle at 50% 62%, #8f623c 0 46%, #7b5332 100%);
	}

	.gp-cell.add-cell {
		border-color: #f5a623;
		background: #845734;
		box-shadow:
			inset 0 0.16rem 0.24rem rgba(30, 15, 0, 0.2),
			inset 0 0 0 2px rgba(245, 166, 35, 0.35);
	}

	.gp-cell.added {
		border-style: solid;
		border-color: #6fbf73;
		background: radial-gradient(circle at 50% 62%, #8f623c 0 46%, #7b5332 100%);
		box-shadow: 0 0 0 2px rgba(111, 191, 115, 0.36);
	}

	.gp-cell.unused {
		border-color: #8a6544;
		background: rgba(111, 74, 44, 0.6);
		opacity: 0.72;
	}

	.gp-plus {
		color: #ffd66e;
	}

	.gp-leaf {
		position: absolute;
		top: -6%;
		right: 2%;
		width: 0.72rem;
		height: 0.44rem;
		border-radius: 100% 0 100% 0;
		background: #79c268;
		box-shadow: -0.26rem 0.12rem 0 -0.02rem #529a4b;
		transform: rotate(-20deg);
		pointer-events: none;
	}

	.gp-leaf.sprout {
		width: 0.86rem;
		height: 0.52rem;
		background: #95d77f;
	}

	.gp-mini {
		animation: gp-sprout 560ms cubic-bezier(0.22, 1.35, 0.42, 1) both;
	}

	.gp-fruit {
		animation: gp-fruit-nod 360ms ease;
	}

	.gp-crate.good .gp-count {
		color: #23522a;
	}

	.gp-slot-tag {
		background: #f5a623;
		color: #ffffff;
	}

	.gp-burst {
		top: 55%;
		left: 46%;
	}

	.gp-wheelbarrow {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: center;
		width: 100%;
		max-width: 25rem;
		margin-top: 0.65rem;
		padding: 0.15rem 1.7rem 0.25rem 1.3rem;
		box-sizing: border-box;
	}

	.gp-wheelbarrow-bed {
		position: absolute;
		inset: 0.1rem 0.85rem 0.35rem 0.35rem;
		border-radius: 0.95rem;
		border: 2px solid #a8774a;
		background: linear-gradient(180deg, #e7c28f, #c99a60);
		box-shadow: 0 0.25rem 0 #8f6238;
		z-index: 0;
	}

	.gp-wheelbarrow .gp-blocks {
		z-index: 1;
		margin-top: 0;
	}

	.gp-wheel {
		position: absolute;
		right: 0.15rem;
		bottom: -0.2rem;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		border: 4px solid #7a5230;
		background: radial-gradient(circle, #f5d9a8 0 35%, #b7854e 38% 100%);
		box-shadow: 0 0.12rem 0 rgba(60, 35, 10, 0.25);
		z-index: 2;
	}

	.gp-wheelbarrow-handle {
		position: absolute;
		left: -0.1rem;
		bottom: 0.95rem;
		width: 1.1rem;
		height: 0.32rem;
		border-radius: 999px;
		background: #a8774a;
		transform: rotate(-24deg);
		z-index: 2;
	}

	.gp-block {
		border-color: #8a5a2b;
		background: linear-gradient(180deg, #fff0d2 0%, #efc98c 48%, #d6a765 100%);
		color: #5a3a12;
	}

	.gp-block-grain {
		position: absolute;
		left: 18%;
		right: 18%;
		top: 0.45rem;
		height: 0.18rem;
		border-radius: 999px;
		background: rgba(138, 90, 43, 0.24);
	}

	/* ── B — Market morning ten-frame crate ───────────────────────────────── */
	.mk-stage {
		min-height: 29rem;
		border-color: #e2c998;
		background: linear-gradient(180deg, #ffe4ad 0%, #fff5df 100%);
	}

	.mk-sky {
		position: absolute;
		inset: 0 0 45% 0;
		background: linear-gradient(180deg, #ffe2a8 0%, #fff6e2 96%);
		pointer-events: none;
		z-index: 0;
	}

	.mk-sun {
		position: absolute;
		left: 1.3rem;
		top: 1rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 45% 45%, #fff8d8 0 40%, #ffbf47 72%);
		box-shadow:
			0 0 0 0.44rem rgba(255, 205, 110, 0.42),
			0 0 0 0.95rem rgba(255, 205, 110, 0.2);
		z-index: 1;
		pointer-events: none;
		animation: mk-sun-pulse 4.4s ease-in-out infinite alternate;
	}

	.mk-cloud {
		position: absolute;
		z-index: 1;
		width: 3rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		animation: one-more-cloud-drift 10.5s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.mk-cloud::before,
	.mk-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.mk-cloud::before {
		width: 1.35rem;
		height: 1.35rem;
		left: 0.42rem;
		top: -0.58rem;
	}

	.mk-cloud::after {
		width: 1rem;
		height: 1rem;
		left: 1.45rem;
		top: -0.38rem;
	}

	.mk-cloud.c1 {
		right: 24%;
		top: 1.4rem;
	}

	.mk-cloud.c2 {
		right: 6%;
		top: 3.6rem;
		width: 2.4rem;
		height: 0.95rem;
		animation-duration: 12.5s;
		animation-direction: alternate-reverse;
		opacity: 0.84;
	}

	.mk-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		pointer-events: none;
		z-index: 0;
	}

	.mk-hill.back {
		left: -5rem;
		right: -4rem;
		bottom: 31%;
		height: 38%;
		background: linear-gradient(180deg, #e2e6b8, #cdd9a2);
	}

	.mk-hill.front {
		left: -3rem;
		right: -6rem;
		bottom: 25%;
		height: 32%;
		background: linear-gradient(180deg, #d3dba6, #bccb8c);
	}

	.mk-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 47%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(160, 120, 70, 0.12) 0 2.4rem,
				transparent 2.4rem 4.8rem
			),
			linear-gradient(180deg, #ecd8b0 0%, #d8bd8e 100%);
		pointer-events: none;
		z-index: 0;
	}

	.mk-stall {
		position: absolute;
		left: 50%;
		top: 0;
		width: 94%;
		max-width: 40rem;
		height: 16rem;
		transform: translateX(-50%);
		z-index: 0;
		pointer-events: none;
	}

	.mk-awning {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2.9rem;
		border-radius: 0 0 0.45rem 0.45rem;
		border-bottom: 3px solid #d98a1f;
		background: repeating-linear-gradient(90deg, #f5a623 0 2.1rem, #fff3d6 2.1rem 4.2rem);
		box-shadow: 0 0.3rem 0.6rem rgba(150, 90, 20, 0.18);
	}

	.mk-valance {
		position: absolute;
		left: 0;
		right: 0;
		top: 2.78rem;
		display: flex;
		height: 1.05rem;
	}

	.mk-valance b {
		flex: 1 1 0;
		min-width: 0;
		background: #f5a623;
		border-radius: 0 0 50% 50%;
	}

	.mk-valance b:nth-child(even) {
		background: #fff3d6;
		border: 2px solid #e7b25a;
		border-top: 0;
		box-sizing: border-box;
	}

	.mk-pole {
		position: absolute;
		top: 2.9rem;
		bottom: 3rem;
		width: 0.52rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #d9a05a, #b97b3a);
	}

	.mk-pole.left {
		left: 0.7rem;
	}

	.mk-pole.right {
		right: 0.7rem;
	}

	.mk-counter {
		position: absolute;
		left: 0.3rem;
		right: 0.3rem;
		bottom: 3.1rem;
		height: 2.6rem;
		border-radius: 0.7rem;
		border: 2px solid #b7854e;
		background: linear-gradient(180deg, #f0d3a6, #d2a36a);
		box-shadow: 0 0.32rem 0 #9c6d3c;
		box-sizing: border-box;
	}

	.mk-bunting {
		position: absolute;
		left: 5%;
		right: 5%;
		top: 6.05rem;
		display: flex;
		justify-content: space-between;
		z-index: 2;
		pointer-events: none;
	}

	.mk-bunting::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2px;
		border-radius: 999px;
		background: rgba(150, 100, 45, 0.45);
	}

	.mk-bunting i {
		width: clamp(0.62rem, 2.1vw, 0.82rem);
		height: clamp(0.85rem, 3vw, 1.1rem);
		margin-top: 1px;
		background: #f5a623;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		transform-origin: 50% 0;
		animation: one-more-flag-sway 3.4s ease-in-out infinite alternate;
	}

	.mk-bunting i:nth-child(even) {
		background: #e4574f;
		animation-delay: 0.45s;
	}

	.mk-bunting i:nth-child(3n) {
		background: #6aa84f;
		animation-delay: 0.8s;
	}

	.mk-bunting i:nth-child(4n) {
		background: #5aa9e6;
		animation-delay: 0.25s;
	}

	.mk-sign {
		position: absolute;
		left: 50%;
		top: 3.55rem;
		z-index: 3;
		padding: 0.3rem 0.95rem;
		border-radius: 0.6rem;
		border: 3px solid #b7854e;
		background: linear-gradient(180deg, #fff6e0, #ffe6b8);
		box-shadow: 0 0.25rem 0 #9c6d3c;
		color: #7a4a12;
		font-size: 0.8rem;
		font-weight: 900;
		letter-spacing: 0.08em;
		line-height: 1.1;
		white-space: nowrap;
		transform: translateX(-50%) rotate(-2deg);
		pointer-events: none;
	}

	.mk-sign b {
		position: relative;
		z-index: 1;
		display: block;
	}

	.mk-sign-string {
		position: absolute;
		top: -1.05rem;
		width: 2px;
		height: 1.1rem;
		background: #9c6d3c;
	}

	.mk-sign-string.l {
		left: 18%;
	}

	.mk-sign-string.r {
		right: 18%;
	}

	.mk-sign.bounce {
		animation: mk-sign-bounce 560ms cubic-bezier(0.3, 1.3, 0.45, 1);
	}

	.mk-baskets {
		position: absolute;
		left: 0.8rem;
		bottom: 27%;
		width: 5.2rem;
		height: 5.4rem;
		z-index: 1;
		pointer-events: none;
	}

	.mk-basket {
		position: absolute;
		width: 3.2rem;
		height: 2rem;
		border-radius: 0.3rem 0.3rem 0.9rem 0.9rem;
		border: 2px solid #96673a;
		background: linear-gradient(180deg, #e7c28f, #c08e54);
		box-shadow: inset 0 0.2rem 0 rgba(255, 255, 255, 0.35);
		box-sizing: border-box;
	}

	.mk-basket b {
		position: absolute;
		top: -0.42rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: #e4574f;
		box-shadow: inset -0.1rem -0.1rem 0 rgba(0, 0, 0, 0.14);
	}

	.mk-basket b:nth-child(1) {
		left: 0.35rem;
	}

	.mk-basket b:nth-child(2) {
		left: 1.05rem;
		top: -0.52rem;
		background: #f5a623;
	}

	.mk-basket b:nth-child(3) {
		left: 1.75rem;
		top: -0.44rem;
		background: #6aa84f;
	}

	.mk-basket.b1 {
		left: 0;
		bottom: 0.5rem;
		transform: rotate(-3deg);
	}

	.mk-basket.b2 {
		right: 0;
		bottom: 1.8rem;
		width: 2.8rem;
		height: 1.8rem;
		transform: rotate(3deg);
	}

	.mk-crate-stack {
		position: absolute;
		left: 0.45rem;
		bottom: -0.25rem;
		width: 3.5rem;
		height: 1.5rem;
		border-radius: 0.3rem;
		border: 2px solid #96673a;
		background: repeating-linear-gradient(0deg, #c99a60 0 0.28rem, #a8774a 0.28rem 0.42rem);
		box-sizing: border-box;
	}

	.mk-chalkboard {
		position: absolute;
		right: 0.85rem;
		top: 9.3rem;
		width: 4.3rem;
		height: 3.6rem;
		z-index: 2;
		display: grid;
		place-items: center;
		border-radius: 0.4rem;
		border: 3px solid #b7854e;
		background: #3f5a4a;
		box-shadow: 0 0.2rem 0 #8f6238;
		color: #fff6e0;
		font-size: 1.1rem;
		font-weight: 900;
		pointer-events: none;
	}

	.mk-chalkboard b {
		margin-left: 1.3rem;
	}

	.mk-chalk-line {
		position: absolute;
		left: 0.45rem;
		height: 2px;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.45);
	}

	.mk-chalk-line.l1 {
		top: 0.75rem;
		width: 1.5rem;
	}

	.mk-chalk-line.l2 {
		top: 1.1rem;
		width: 0.95rem;
	}

	.mk-play {
		display: grid;
		grid-template-columns: minmax(0, 20rem) 5.7rem;
		align-items: stretch;
		justify-content: center;
		gap: 0.6rem;
	}

	.mk-crate {
		position: relative;
		border-color: #a8774a;
		background: linear-gradient(180deg, #f4dcb4 0%, #e2bc86 55%, #d4a974 100%);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.5),
			inset 0 -0.3rem 0 rgba(150, 100, 50, 0.16),
			0 0.36rem 0 #96673a,
			0 0.62rem 0.85rem rgba(90, 60, 20, 0.24);
	}

	.mk-crate::before,
	.mk-crate::after {
		content: '';
		position: absolute;
		pointer-events: none;
		z-index: 0;
	}

	.mk-crate::before {
		inset: 0;
		border-radius: inherit;
		background: repeating-linear-gradient(
			90deg,
			transparent 0 2.4rem,
			rgba(150, 100, 50, 0.16) 2.4rem calc(2.4rem + 2px)
		);
	}

	.mk-crate::after {
		left: 0.32rem;
		right: 0.32rem;
		bottom: 0.12rem;
		height: 0.2rem;
		border-radius: 999px;
		background: rgba(150, 100, 50, 0.22);
	}

	.mk-crate > * {
		position: relative;
		z-index: 1;
	}

	.mk-tenframe {
		border-color: #a8774a;
		background: linear-gradient(180deg, #e8c797 0%, #cfa067 100%);
	}

	.mk-crate.good .mk-tenframe {
		border-color: #6fbf73;
	}

	.mk-cell.filled {
		border-color: #e7cfa8;
		background: #fffdf6;
	}

	.mk-cell.added {
		border-color: #6fbf73;
		background: #eef9ea;
		box-shadow: 0 0 0 2px rgba(111, 191, 115, 0.3);
	}

	.mk-mini {
		animation: mk-drop-bounce 580ms cubic-bezier(0.24, 1.28, 0.42, 1) both;
	}

	.mk-crate.good .mk-count {
		color: #23522a;
	}

	.mk-slot-tag {
		background: #f5a623;
		color: #ffffff;
	}

	.mk-burst {
		top: 55%;
		left: 46%;
	}

	.mk-tray {
		position: relative;
		z-index: 3;
		width: 100%;
		max-width: 26rem;
		margin-top: 0.55rem;
		padding: 0.2rem 0.65rem 0.45rem;
		border-radius: 0.95rem;
		border: 2px solid #c99a60;
		background: linear-gradient(180deg, #f0d3a6, #dcb37c);
		box-shadow: 0 0.28rem 0 #9c6d3c;
		box-sizing: border-box;
	}

	.mk-tray .mk-blocks {
		margin-top: 0;
	}

	.mk-block {
		border-color: #b06a2c;
		background: linear-gradient(180deg, #fff1d6 0%, #f3c98a 50%, #d99a52 100%);
		color: #6b3d12;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.72),
			inset 0 -0.24rem 0 rgba(176, 106, 44, 0.24),
			0 0.32rem 0 #9c5a22,
			0 0.58rem 0.8rem rgba(100, 55, 15, 0.26);
	}

	.mk-block-stripe {
		position: absolute;
		left: 20%;
		right: 20%;
		bottom: 0.45rem;
		height: 0.2rem;
		border-radius: 999px;
		background: rgba(176, 106, 44, 0.35);
	}

	/* ── C — Twilight picnic ten-frame tray ───────────────────────────────── */
	.tw-stage {
		min-height: 29rem;
		border-color: #3b3f75;
		background: linear-gradient(180deg, #1b2450 0%, #4a3d86 58%, #8a4f8a 100%);
	}

	.tw-sky {
		position: absolute;
		inset: 0 0 44% 0;
		background: linear-gradient(180deg, #1a2250 0%, #3d3478 58%, #a86490 100%);
		pointer-events: none;
		z-index: 0;
	}

	.tw-stars {
		position: absolute;
		inset: 0 0 45% 0;
		z-index: 1;
		pointer-events: none;
	}

	.tw-star {
		position: absolute;
		width: 2px;
		height: 2px;
		border-radius: 50%;
		background: #fff7d6;
		box-shadow: 0 0 0.35rem #fff3b0;
		animation: tw-twinkle 2.8s ease-in-out infinite alternate;
	}

	.tw-star:nth-child(1) {
		left: 8%;
		top: 12%;
	}

	.tw-star:nth-child(2) {
		left: 19%;
		top: 24%;
		animation-delay: 0.5s;
	}

	.tw-star:nth-child(3) {
		left: 31%;
		top: 9%;
		animation-delay: 1s;
	}

	.tw-star:nth-child(4) {
		left: 43%;
		top: 21%;
		animation-delay: 0.3s;
	}

	.tw-star:nth-child(5) {
		left: 56%;
		top: 11%;
		animation-delay: 1.3s;
	}

	.tw-star:nth-child(6) {
		left: 68%;
		top: 26%;
		animation-delay: 0.7s;
	}

	.tw-star:nth-child(7) {
		left: 79%;
		top: 14%;
		animation-delay: 1.6s;
	}

	.tw-star:nth-child(8) {
		left: 90%;
		top: 28%;
		animation-delay: 0.2s;
	}

	.tw-moon {
		position: absolute;
		right: 1.5rem;
		top: 1.1rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 236, 170, 0.34), transparent 68%);
		z-index: 1;
		pointer-events: none;
		animation: tw-moon-pulse 3.8s ease-in-out infinite alternate;
	}

	.tw-moon-cut {
		position: absolute;
		inset: 0.1rem;
		border-radius: 50%;
		box-shadow: inset -0.58rem 0.12rem 0 0 #ffefb0;
		transform: rotate(-18deg);
	}

	.tw-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		pointer-events: none;
		z-index: 0;
	}

	.tw-hill.back {
		left: -5rem;
		right: -4rem;
		bottom: 30%;
		height: 38%;
		background: linear-gradient(180deg, #454a86, #343a70);
	}

	.tw-hill.front {
		left: -3rem;
		right: -6rem;
		bottom: 23%;
		height: 33%;
		background: linear-gradient(180deg, #2f4f66, #274250);
	}

	.tw-meadow {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 47%;
		background: linear-gradient(180deg, #2a4454 0%, #203442 100%);
		pointer-events: none;
		z-index: 0;
	}

	.tw-lanterns {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 5rem;
		z-index: 2;
		pointer-events: none;
	}

	.tw-string {
		position: absolute;
		left: 2%;
		right: 2%;
		top: 0.6rem;
		height: 2px;
		border-radius: 999px;
		background: rgba(255, 225, 160, 0.55);
	}

	.tw-lantern {
		position: absolute;
		top: 0.62rem;
		width: 0.95rem;
		height: 1.3rem;
		border-radius: 0.36rem 0.36rem 0.5rem 0.5rem;
		background: radial-gradient(circle at 50% 40%, #fff6c8, #ffc95a 60%, #f39a3a);
		box-shadow:
			0 0 0.7rem 0.25rem rgba(255, 214, 120, 0.55),
			0 0 1.5rem 0.6rem rgba(255, 214, 120, 0.22);
		animation: tw-lantern-glow 2.6s ease-in-out infinite alternate;
	}

	.tw-lantern b {
		position: absolute;
		top: -0.28rem;
		left: 24%;
		right: 24%;
		height: 0.3rem;
		border-radius: 0.16rem;
		background: #8a6a3a;
	}

	.tw-lantern.l1 {
		left: 10%;
	}

	.tw-lantern.l2 {
		left: 28%;
		animation-delay: 0.4s;
	}

	.tw-lantern.l3 {
		left: 46%;
		animation-delay: 0.8s;
	}

	.tw-lantern.l4 {
		left: 64%;
		animation-delay: 1.2s;
	}

	.tw-lantern.l5 {
		left: 82%;
		animation-delay: 1.6s;
	}

	.tw-firefly {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #fff59a;
		box-shadow: 0 0 0.5rem 0.18rem rgba(255, 245, 154, 0.8);
		z-index: 2;
		pointer-events: none;
		animation: tw-firefly-drift 6s ease-in-out infinite alternate;
	}

	.tw-firefly.f1 {
		left: 12%;
		top: 32%;
	}

	.tw-firefly.f2 {
		left: 79%;
		top: 39%;
		animation-delay: 0.9s;
	}

	.tw-firefly.f3 {
		left: 23%;
		top: 48%;
		animation-delay: 1.7s;
	}

	.tw-firefly.f4 {
		right: 13%;
		top: 55%;
		animation-delay: 0.4s;
	}

	.tw-blanket {
		position: absolute;
		left: 50%;
		bottom: 4.6rem;
		width: 96%;
		max-width: 34rem;
		height: 13.5rem;
		transform: translateX(-50%) perspective(30rem) rotateX(36deg);
		border-radius: 1.2rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.55) 0 1.4rem,
				transparent 1.4rem 2.8rem
			),
			repeating-linear-gradient(
				0deg,
				rgba(255, 255, 255, 0.45) 0 1.4rem,
				transparent 1.4rem 2.8rem
			),
			linear-gradient(135deg, #c8433f 0%, #a8323a 100%);
		box-shadow:
			0 0.5rem 0 rgba(20, 10, 35, 0.24),
			0 1rem 1.4rem rgba(10, 8, 30, 0.3);
		z-index: 1;
		pointer-events: none;
	}

	.tw-hamper {
		position: absolute;
		left: 1.1rem;
		bottom: 26%;
		width: 4.2rem;
		height: 3.8rem;
		z-index: 2;
		pointer-events: none;
	}

	.tw-hamper-body {
		position: absolute;
		inset: 0.8rem 0 0 0;
		border-radius: 0.5rem 0.5rem 0.8rem 0.8rem;
		border: 2px solid #8f5a28;
		background: repeating-linear-gradient(0deg, #d9a05a 0 0.32rem, #b97b3a 0.32rem 0.46rem);
		box-shadow: 0 0.2rem 0 rgba(0, 0, 0, 0.25);
		box-sizing: border-box;
	}

	.tw-hamper-lid {
		position: absolute;
		top: 0.32rem;
		left: -0.25rem;
		right: -0.25rem;
		height: 0.72rem;
		z-index: 1;
		border-radius: 0.5rem;
		border: 2px solid #8f5a28;
		background: linear-gradient(180deg, #e7b877, #c98b4a);
		box-sizing: border-box;
	}

	.tw-hamper-handle {
		position: absolute;
		top: -0.55rem;
		left: 25%;
		right: 25%;
		height: 1.15rem;
		border: 3px solid #e7b877;
		border-bottom: 0;
		border-radius: 999px 999px 0 0;
		box-sizing: border-box;
	}

	.tw-hamper-band {
		position: absolute;
		left: 0;
		right: 0;
		top: 2.05rem;
		height: 0.3rem;
		background: rgba(255, 244, 214, 0.6);
		z-index: 1;
	}

	.tw-play {
		display: grid;
		grid-template-columns: auto minmax(0, 20rem) 5.7rem;
		align-items: end;
		justify-content: center;
		gap: 0.55rem;
	}

	.tw-bunny {
		position: relative;
		width: clamp(4rem, 10vw, 5.2rem);
		height: clamp(4rem, 10vw, 5.2rem);
		margin-bottom: 0.4rem;
		z-index: 3;
		transform-origin: 50% 92%;
	}

	.tw-bunny-glow {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 214, 110, 0.85) 0%, rgba(255, 214, 110, 0) 70%);
		opacity: 0;
		transition:
			opacity 220ms ease,
			transform 220ms ease;
		z-index: -1;
	}

	.tw-bunny-face {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tw-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		filter: drop-shadow(0 0.26rem 0.32rem rgba(5, 5, 30, 0.45));
	}

	.tw-bunny.happy .tw-bunny-glow {
		opacity: 1;
		transform: scale(1.18);
	}

	.tw-bunny.cheer {
		animation: one-more-bunny-hop 620ms cubic-bezier(0.3, 1.25, 0.45, 1);
	}

	.tw-crate {
		border-color: #8f86c7;
		background: linear-gradient(180deg, #e9e4ff 0%, #c9c0ee 55%, #a99eda 100%);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.5),
			0 0.36rem 0 #7a72b0,
			0 0.62rem 0.85rem rgba(8, 8, 35, 0.45);
	}

	.tw-crate.good {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.5),
			0 0.36rem 0 #5f9f63,
			0 0 0 4px rgba(111, 191, 115, 0.3),
			0 0.62rem 0.85rem rgba(8, 8, 35, 0.45);
	}

	.tw-crate-label {
		color: #4a3f85;
	}

	.tw-crate.good .tw-crate-label {
		color: #2f6b36;
	}

	.tw-tenframe {
		border-color: #8f86c7;
		background: linear-gradient(180deg, #4a3f85 0%, #342c64 100%);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.14);
	}

	.tw-crate.good .tw-tenframe {
		border-color: #6fbf73;
	}

	.tw-cell {
		border: 2px dashed #7d74b5;
		background: #352d63;
		box-shadow: inset 0 0.16rem 0.24rem rgba(5, 5, 25, 0.35);
	}

	.tw-cell.filled {
		border-style: solid;
		border-color: #e8b85c;
		background: radial-gradient(circle at 50% 45%, #fff3c9 0 55%, #f6d27e 100%);
		box-shadow:
			inset 0 0 0.5rem rgba(245, 166, 35, 0.45),
			0 0 0.45rem rgba(255, 214, 110, 0.3);
	}

	.tw-cell.add-cell {
		border-color: #f5a623;
		background: #3e3474;
		box-shadow:
			inset 0 0.16rem 0.24rem rgba(5, 5, 25, 0.3),
			inset 0 0 0 2px rgba(245, 166, 35, 0.28);
	}

	.tw-cell.added {
		border-style: solid;
		border-color: #6fbf73;
		background: radial-gradient(circle at 50% 45%, #fff7da 0 55%, #f3d283 100%);
		box-shadow:
			0 0 0 2px rgba(111, 191, 115, 0.36),
			0 0 0.6rem rgba(255, 214, 110, 0.5);
		animation: tw-cell-bounce 580ms cubic-bezier(0.25, 1.3, 0.4, 1);
	}

	.tw-cell.unused {
		border-color: #5d5696;
		background: rgba(53, 45, 99, 0.6);
		opacity: 0.72;
	}

	.tw-plus {
		color: #ffd66e;
	}

	.tw-mini {
		animation: tw-lantern-pop 580ms cubic-bezier(0.22, 1.3, 0.42, 1) both;
	}

	.tw-mini :global(svg) {
		position: relative;
		z-index: 1;
	}

	.tw-glow {
		position: absolute;
		inset: -32%;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 214, 110, 0.95) 0%, rgba(255, 214, 110, 0) 70%);
		z-index: 0;
		animation: tw-glow-pop 620ms ease-out both;
		pointer-events: none;
	}

	.tw-count {
		color: #3f3475;
	}

	.tw-crate.good .tw-count {
		color: #23522a;
	}

	.tw-slot {
		border-color: #e8b85c;
		background: rgba(34, 28, 74, 0.66);
		box-shadow: inset 0 0 0 3px rgba(255, 255, 255, 0.08);
	}

	.tw-slot.hot {
		border-color: #f5a623;
		background: #fff2cf;
		box-shadow:
			inset 0 0 0 3px rgba(255, 255, 255, 0.55),
			0 0 0 4px rgba(245, 166, 35, 0.32);
	}

	.tw-slot .tw-slot-label {
		color: #ffe1a0;
	}

	.tw-slot.hot .tw-slot-label {
		color: #a86a1c;
	}

	.tw-slot .tw-slot-well {
		border-color: #8f86c7;
		background: #221c4a;
	}

	.tw-slot .tw-slot-dash {
		background: #8f86c7;
	}

	.tw-slot.won {
		border-color: #6fbf73;
		background: #1f3a34;
		box-shadow:
			inset 0 0 0 3px rgba(255, 255, 255, 0.1),
			0 0 0 4px rgba(111, 191, 115, 0.3);
	}

	.tw-slot.won .tw-slot-label {
		color: #b9f0b0;
	}

	.tw-slot.won .tw-slot-well {
		border-color: #6fbf73;
		background: #eef9ea;
	}

	.tw-slot.bad {
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow:
			inset 0 0 0 3px rgba(255, 255, 255, 0.5),
			0 0 0 4px rgba(228, 87, 79, 0.25);
	}

	.tw-slot.bad .tw-slot-label {
		color: #a8322c;
	}

	.tw-slot.bad .tw-slot-well {
		background: #fffdf7;
		border-color: #d9b27c;
	}

	.tw-burst {
		top: 54%;
		left: 46%;
	}

	.tw-cloth {
		position: relative;
		z-index: 3;
		width: 100%;
		max-width: 25rem;
		margin-top: 0.55rem;
		padding: 0.28rem 0.65rem 0.4rem;
		border-radius: 0.95rem;
		border: 2px dashed #e9dfc0;
		background:
			repeating-linear-gradient(45deg, rgba(255, 255, 255, 0.12) 0 0.5rem, transparent 0.5rem 1rem),
			linear-gradient(180deg, #f6efdc, #e6dcc0);
		box-shadow: 0 0.28rem 0 #b8ae93;
		box-sizing: border-box;
	}

	.tw-cloth .tw-blocks {
		margin-top: 0.15rem;
	}

	.tw-block {
		border-color: #9a8fc7;
		background: linear-gradient(180deg, #ffffff 0%, #f0ecff 48%, #cfc7f0 100%);
		color: #3f3475;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.8),
			inset 0 -0.24rem 0 rgba(122, 114, 176, 0.24),
			0 0.32rem 0 #7a72b0,
			0 0.58rem 0.8rem rgba(10, 10, 40, 0.42);
	}

	.tw-block-crater {
		position: absolute;
		top: 0.55rem;
		right: 0.55rem;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: rgba(154, 143, 199, 0.28);
		box-shadow: -0.2rem 0.5rem 0 -0.08rem rgba(154, 143, 199, 0.22);
	}

	.tw-block.good {
		border-color: #6fbf73;
		background: linear-gradient(180deg, #ffffff 0%, #e8f8e2 48%, #b9e6b2 100%);
		color: #23522a;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.8),
			0 0.32rem 0 #4f9a55,
			0 0.58rem 0.8rem rgba(20, 50, 25, 0.36);
	}

	.tw-slot-block {
		color: #23522a;
	}

	/* ── Scene tray ───────────────────────────────────────────────────────── */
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
		color: #ffffff;
		font-size: 0.78rem;
		vertical-align: middle;
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes one-more-cloud-drift {
		from {
			transform: translateX(-0.55rem);
		}
		to {
			transform: translateX(0.75rem);
		}
	}

	@keyframes one-more-flag-sway {
		from {
			transform: rotate(-4deg);
		}
		to {
			transform: rotate(5deg);
		}
	}

	@keyframes one-more-spark {
		0% {
			opacity: 1;
			transform: translate(0, 0) scale(1) rotate(0deg);
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(0.45) rotate(var(--rot));
		}
	}

	@keyframes one-more-tag-hop {
		0% {
			opacity: 0;
			transform: translateY(1.2rem) scale(0.45) rotate(-18deg);
		}
		62% {
			opacity: 1;
			transform: translateY(-0.18rem) scale(1.1) rotate(3deg);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	@keyframes one-more-good-hop {
		0% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
		38% {
			transform: translateY(-0.55rem) scale(1.1) rotate(-4deg);
		}
		70% {
			transform: translateY(0.1rem) scale(0.98) rotate(1deg);
		}
		100% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	@keyframes one-more-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.38rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.38rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.26rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.26rem) rotate(2deg);
		}
	}

	@keyframes one-more-bunny-hop {
		0% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
		28% {
			transform: translateY(-0.9rem) scale(1.05, 0.97) rotate(-4deg);
		}
		52% {
			transform: translateY(0) scale(0.97, 1.04) rotate(2deg);
		}
		74% {
			transform: translateY(-0.35rem) scale(1.02, 0.99) rotate(-1deg);
		}
		100% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	@keyframes gp-sun-pulse {
		from {
			transform: scale(1);
			box-shadow:
				0 0 0 0.5rem rgba(255, 226, 130, 0.42),
				0 0 0 1.05rem rgba(255, 226, 130, 0.2);
		}
		to {
			transform: scale(1.05);
			box-shadow:
				0 0 0 0.62rem rgba(255, 226, 130, 0.5),
				0 0 0 1.25rem rgba(255, 226, 130, 0.24);
		}
	}

	@keyframes gp-sway {
		from {
			transform: rotate(-3deg);
		}
		to {
			transform: rotate(4deg);
		}
	}

	@keyframes gp-flutter {
		from {
			transform: translate(-0.35rem, -0.2rem) rotate(-8deg);
		}
		to {
			transform: translate(0.4rem, 0.3rem) rotate(8deg);
		}
	}

	@keyframes gp-sprout {
		0% {
			opacity: 0;
			transform: translateY(0.95rem) scale(0.22) rotate(-14deg);
		}
		58% {
			opacity: 1;
			transform: translateY(-0.3rem) scale(1.14) rotate(5deg);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	@keyframes gp-fruit-nod {
		0%,
		100% {
			transform: rotate(0deg);
		}
		45% {
			transform: rotate(-5deg) scale(1.04);
		}
	}

	@keyframes gp-puff {
		0% {
			opacity: 0.9;
			transform: translate(0, 0) scale(0.7);
		}
		100% {
			opacity: 0;
			transform: translate(var(--px), var(--py)) scale(1.15) rotate(24deg);
		}
	}

	@keyframes mk-sun-pulse {
		from {
			transform: scale(1);
		}
		to {
			transform: scale(1.06);
		}
	}

	@keyframes mk-sign-bounce {
		0% {
			transform: translateX(-50%) translateY(0) rotate(-2deg);
		}
		32% {
			transform: translateX(-50%) translateY(-0.46rem) rotate(3deg);
		}
		62% {
			transform: translateX(-50%) translateY(0.08rem) rotate(-3deg);
		}
		82% {
			transform: translateX(-50%) translateY(-0.12rem) rotate(1deg);
		}
		100% {
			transform: translateX(-50%) translateY(0) rotate(-2deg);
		}
	}

	@keyframes mk-drop-bounce {
		0% {
			opacity: 0;
			transform: translateY(-1.6rem) scale(0.72) rotate(-10deg);
		}
		52% {
			opacity: 1;
			transform: translateY(0.24rem) scale(1.1) rotate(4deg);
		}
		74% {
			transform: translateY(-0.16rem) scale(0.98) rotate(-1deg);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	@keyframes tw-twinkle {
		from {
			opacity: 0.45;
			transform: scale(0.85);
		}
		to {
			opacity: 1;
			transform: scale(1.25);
		}
	}

	@keyframes tw-moon-pulse {
		from {
			transform: scale(1);
		}
		to {
			transform: scale(1.08);
		}
	}

	@keyframes tw-lantern-glow {
		from {
			filter: brightness(0.95);
			box-shadow:
				0 0 0.5rem 0.18rem rgba(255, 214, 120, 0.45),
				0 0 1.1rem 0.4rem rgba(255, 214, 120, 0.16);
		}
		to {
			filter: brightness(1.1);
			box-shadow:
				0 0 0.85rem 0.35rem rgba(255, 214, 120, 0.62),
				0 0 1.8rem 0.8rem rgba(255, 214, 120, 0.28);
		}
	}

	@keyframes tw-firefly-drift {
		from {
			opacity: 0.35;
			transform: translate(-0.35rem, 0.25rem) scale(0.85);
		}
		to {
			opacity: 1;
			transform: translate(0.4rem, -0.35rem) scale(1.15);
		}
	}

	@keyframes tw-cell-bounce {
		0% {
			transform: scale(0.94);
		}
		45% {
			transform: scale(1.06) translateY(-0.12rem);
		}
		75% {
			transform: scale(0.99);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes tw-lantern-pop {
		0% {
			opacity: 0;
			transform: translateY(0.7rem) scale(0.3) rotate(-12deg);
			filter: brightness(1.5);
		}
		55% {
			opacity: 1;
			transform: translateY(-0.24rem) scale(1.14) rotate(3deg);
			filter: brightness(1.15);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1) rotate(0deg);
			filter: brightness(1);
		}
	}

	@keyframes tw-glow-pop {
		0% {
			opacity: 0.95;
			transform: scale(0.5);
		}
		100% {
			opacity: 0;
			transform: scale(1.5);
		}
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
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

		.tf-helper {
			font-size: 0.8rem;
			padding: 0.26rem 0.65rem;
		}

		.tf-stage {
			min-height: 25rem;
			padding: 0.55rem 0.45rem 0.55rem;
		}

		.gp-play {
			grid-template-columns: 3.4rem minmax(0, 1fr);
			grid-template-areas:
				'bunny crate'
				'slot slot';
			align-items: center;
			gap: 0.45rem 0.4rem;
		}

		.gp-bunny {
			grid-area: bunny;
			width: 3.4rem;
			height: 3.4rem;
			margin: 0 auto;
		}

		.gp-crate {
			grid-area: crate;
			flex: none;
			width: 100%;
			max-width: none;
		}

		.gp-slot {
			grid-area: slot;
			flex: 0 0 auto;
			flex-direction: row;
			align-self: stretch;
			width: 100%;
			gap: 0.55rem;
			min-height: 3.2rem;
			padding: 0.3rem 0.5rem;
		}

		.gp-slot .gp-slot-label {
			flex: 1 1 0;
			text-align: left;
		}

		.gp-sunflowers {
			left: 0.5rem;
			top: 4rem;
			transform: scale(0.82);
			transform-origin: 0 100%;
		}

		.gp-can {
			right: 0.6rem;
			top: 5.8rem;
			transform: scale(0.82);
			transform-origin: 100% 100%;
		}

		.gp-daisies {
			right: 0.4rem;
			transform: scale(0.8);
			transform-origin: 100% 100%;
		}

		.gp-fence i {
			height: 1.7rem;
		}

		.gp-fence .rail.top {
			bottom: 1rem;
		}

		.gp-wheelbarrow {
			padding: 0.15rem 1.5rem 0.25rem 1rem;
		}

		.mk-play {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.5rem;
		}

		.mk-crate {
			flex: none;
			width: 100%;
			max-width: 21rem;
			margin: 0 auto;
		}

		.mk-slot {
			flex: 0 0 auto;
			flex-direction: row;
			align-self: stretch;
			width: 100%;
			gap: 0.55rem;
			min-height: 3.2rem;
			padding: 0.3rem 0.5rem;
		}

		.mk-slot .mk-slot-label {
			flex: 1 1 0;
			text-align: left;
		}

		.mk-awning {
			background: repeating-linear-gradient(90deg, #f5a623 0 1.4rem, #fff3d6 1.4rem 2.8rem);
		}

		.mk-sign {
			top: 3.3rem;
			font-size: 0.68rem;
			padding: 0.24rem 0.7rem;
		}

		.mk-bunting {
			top: 5.6rem;
		}

		.mk-baskets {
			left: 0.3rem;
			bottom: 30%;
			transform: scale(0.78);
			transform-origin: 0 100%;
		}

		.mk-chalkboard {
			right: 0.4rem;
			top: 8.2rem;
			transform: scale(0.82);
			transform-origin: 100% 0;
		}

		.mk-sun {
			left: 0.7rem;
			top: 0.7rem;
			width: 2.3rem;
			height: 2.3rem;
		}

		.mk-cloud.c1 {
			right: 26%;
			top: 1rem;
		}

		.mk-cloud.c2 {
			right: 4%;
			top: 2.8rem;
		}

		.tw-play {
			grid-template-columns: 3.4rem minmax(0, 1fr);
			grid-template-areas:
				'bunny crate'
				'slot slot';
			align-items: center;
			gap: 0.45rem 0.4rem;
		}

		.tw-bunny {
			grid-area: bunny;
			width: 3.4rem;
			height: 3.4rem;
			margin: 0 auto;
		}

		.tw-crate {
			grid-area: crate;
			flex: none;
			width: 100%;
			max-width: none;
		}

		.tw-slot {
			grid-area: slot;
			flex: 0 0 auto;
			flex-direction: row;
			align-self: stretch;
			width: 100%;
			gap: 0.55rem;
			min-height: 3.2rem;
			padding: 0.3rem 0.5rem;
		}

		.tw-slot .tw-slot-label {
			flex: 1 1 0;
			text-align: left;
		}

		.tw-blanket {
			bottom: 4.4rem;
			height: 12.5rem;
		}

		.tw-hamper {
			left: 0.4rem;
			bottom: 31%;
			transform: scale(0.8);
			transform-origin: 0 100%;
		}

		.tw-lantern {
			width: 0.8rem;
			height: 1.1rem;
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
		.tf-helper {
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
		.tf-ghost {
			animation: none !important;
			transition: none !important;
		}

		.tf-burst,
		.tf-spark,
		.tf-puff,
		.tf-puff i {
			display: none !important;
		}

		.tf-ghost {
			transform: translate(-50%, -50%) !important;
		}

		.proto-tab:hover,
		.tf-block:hover:not(:disabled),
		.proto-switcher-arrow:hover {
			transform: none !important;
		}
	}
</style>
