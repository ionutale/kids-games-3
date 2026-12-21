<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Recycle sort redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared RecycleArt,
	 * BunnyFace (face.happy), FruitArt (apple + watermelon win card) and Confetti:
	 *   A Park sorting station (ss-) — sunny park, three big floor bins to tap.
	 *   B Conveyor belt sorter (cb-) — recycling plant, item on the belt, three chute levers.
	 *   C Bunny's recycling truck (tk-) — sunny street, three curbside crates to load.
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
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/recycle-sort', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<BinId | null>(null);
	let wrongValue = $state<BinId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.recycle_prompt());
	const hintText = $derived(m.recycle_hint());
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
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

	function start(): void {
		clearTimers();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: BinId): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			picked = value;
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongValue = null;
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
	<span class="rx-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="rx-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet options(prefix: string, shape: 'bin' | 'chute' | 'crate')}
	<div
		class="rx-options {prefix}-options"
		role="group"
		aria-label={promptText}
		style={`--opt-count:${current.options.length}`}
	>
		{#each current.options as option, index (option)}
			{@const chosen = correct && option === current.answer}
			{@const bad = wrongActive && option === wrongValue}
			<button
				type="button"
				class="rx-option {prefix}-option"
				class:good={chosen}
				class:wrong={bad}
				data-bin={option}
				data-index={index}
				disabled={feedback !== null}
				aria-label={labelFor(option)}
				onclick={() => answer(option)}
			>
				{#if shape === 'bin'}
					<span class="rx-shape ss-bin" aria-hidden="true">
						<span class="ss-bin-lid"></span>
						<span class="ss-bin-body"></span>
					</span>
				{:else if shape === 'chute'}
					<span class="rx-shape cb-chute" aria-hidden="true">
						<span class="cb-chute-mouth"></span>
						<span class="cb-lever"></span>
					</span>
				{:else}
					<span class="rx-shape tk-crate" aria-hidden="true">
						<span class="tk-crate-lid"></span>
						<span class="tk-crate-body"></span>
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
	<div class="proto-done rx-done" data-mechanic={cfg.key}>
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
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Recycle sort redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Recycle sort — mechanics</h1>
		<p>
			Learning goal: <strong>{m.recycle_desc()}</strong> Existing shape: an item art (<code>
				RecycleArt
			</code>) with localized prompt <code>recycle_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>) and hint <code>recycle_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>), and localized bin words
			<code>recycle_paper</code>/<code>recycle_plastic</code>/<code>recycle_trash</code>
			(“{m.recycle_paper()}” / “{m.recycle_plastic()}” / “{m.recycle_trash()}”).
			<code>RECYCLE_LEVELS</code> sets each level's <code>items</code> and <code>bins</code>,
			<code>ITEM_BIN</code> maps each item to its bin, and <code>pickRounds</code> deals
			<code>RECYCLE_ROUNDS</code> ({TOTAL_HONEY_PIPS}) rounds with shuffled options. This round
			prototypes three genuinely different mechanics over the same four demo boards mirroring the
			level ladder (levels 1, 4, 7, 10), each dealt from a seeded <code>pickRounds</code> and
			validated in <code>recycle-sort-prototype.ts</code> against
			<code>RECYCLE_LEVELS</code>/<code>ITEM_BIN</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Park sorting station</strong>
			— a sunny park with sky, sun, clouds, hills, grass, trees, flowers and the shared Bunny as park
			helper; the shared item art sits in a little display with three big coloured floor bins below. Tap
			the bin that matches the item: the chosen bin gets a honey ring, its lid pops, the item drops with
			<code>RecycleArt dropBin</code>, 6 sparks fly and Bunny hops.
			<strong>B Conveyor belt sorter</strong>
			— a recycling plant with pipes, lamps, spinning gears, steam vents, a moving conveyor belt and Bunny
			as operator; the item sits in a steel bay above three chute levers. Tap the matching chute lever:
			the lever pulls, the gate glows honey, the item drops, 6 sparks fly and Bunny hops.
			<strong>C Bunny's recycling truck</strong>
			— a sunny street with houses, a recycling truck with three coloured compartments and Bunny as driver;
			the item waits above three curbside crates. Tap the matching crate: the crate lid opens with a honey
			ring, the item drops, the truck lamp flashes, 6 sparks fly and Bunny hops. Every right answer plays
			<code>playSfx('correct')</code>, gives localized <code>correctTap</code>
			“{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks and a 1040 ms honey-pip hold (the
			pip fills after 140 ms and the board advances when the hold ends); every wrong answer gives
			localized <code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock on the
			options (no fail state, misses counted). The 4th-board win card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and Play
			again. Shared art only: <code>RecycleArt</code>, <code>BunnyFace</code> (<code>
				face.happy
			</code>),
			<code>FruitArt</code> (apple + watermelon) and <code>Confetti</code> — existing shared components
			and art keys, no new art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Recycle sort mechanics">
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
						<span class="pip rx-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="rx-prompt">{promptText}</p>
				<p class="rx-hint">{hintText}</p>
				<p class="rx-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Park sorting station ─────────────────────────────── -->
				<div
					class="rx-stage ss-stage"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-item={current.item}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ss-scene" aria-hidden="true">
							<span class="ss-sun"></span>
							<span class="ss-cloud ss-cloud-1"></span>
							<span class="ss-cloud ss-cloud-2"></span>
							<span class="ss-hill ss-hill-1"></span>
							<span class="ss-hill ss-hill-2"></span>
							<span class="ss-grass"></span>
							<span class="ss-tree ss-tree-1">
								<i class="ss-canopy"></i><i class="ss-trunk"></i>
							</span>
							<span class="ss-tree ss-tree-2">
								<i class="ss-canopy"></i><i class="ss-trunk"></i>
							</span>
							<span class="ss-flower ss-flower-1"></span>
							<span class="ss-flower ss-flower-2"></span>
							<span class="ss-flower ss-flower-3"></span>
						</div>
						<div class="ss-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="ss-art">
							<RecycleArt item={current.item} dropBin={correct ? current.answer : null} />
						</div>
						{@render options('ss', 'bin')}
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Conveyor belt sorter ─────────────────────────────── -->
				<div
					class="rx-stage cb-stage"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-item={current.item}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="cb-scene" aria-hidden="true">
							<span class="cb-pipe cb-pipe-1"></span>
							<span class="cb-pipe cb-pipe-2"></span>
							<span class="cb-lamp cb-lamp-1"></span>
							<span class="cb-lamp cb-lamp-2"></span>
							<span class="cb-gear cb-gear-1"></span>
							<span class="cb-gear cb-gear-2"></span>
							<span class="cb-steam cb-steam-1"></span>
							<span class="cb-steam cb-steam-2"></span>
						</div>
						<div class="cb-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="cb-belt" aria-hidden="true">
							<span class="cb-belt-track"></span>
							<span class="cb-roller cb-roller-1"></span>
							<span class="cb-roller cb-roller-2"></span>
							<span class="cb-roller cb-roller-3"></span>
						</div>
						<div class="cb-art">
							<RecycleArt item={current.item} dropBin={correct ? current.answer : null} />
						</div>
						{@render options('cb', 'chute')}
					{/if}
				</div>
			{:else}
				<!-- ── C — Bunny's recycling truck ──────────────────────────── -->
				<div
					class="rx-stage tk-stage"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-item={current.item}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="tk-scene" aria-hidden="true">
							<span class="tk-sun"></span>
							<span class="tk-cloud tk-cloud-1"></span>
							<span class="tk-house tk-house-1"><i></i><i></i></span>
							<span class="tk-house tk-house-2"><i></i><i></i></span>
							<span class="tk-road"></span>
							<span class="tk-kerb"></span>
						</div>
						<div class="tk-truck" aria-hidden="true">
							<span class="tk-hopper">
								<i class="tk-compartment tk-comp-1"></i>
								<i class="tk-compartment tk-comp-2"></i>
								<i class="tk-compartment tk-comp-3"></i>
								<i class="tk-lamp tk-lamp-1"></i>
							</span>
							<span class="tk-cab"><i class="tk-window"></i></span>
							<span class="tk-chassis"></span>
							<span class="tk-wheel tk-wheel-l"></span>
							<span class="tk-wheel tk-wheel-r"></span>
						</div>
						<div class="tk-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="tk-art">
							<RecycleArt item={current.item} dropBin={correct ? current.answer : null} />
						</div>
						{@render options('tk', 'crate')}
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback rx-feedback"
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
				the shared <code>BunnyFace</code> (<code>face.happy</code>) is the park helper, plant
				operator and truck driver; <code>FruitArt</code> (apple + watermelon) fills the win card and
				<code>Confetti</code> celebrates — no new art keys or messages in this mechanics round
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
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #eef7ff);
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

	.rx-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.rx-pips .rx-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.rx-pips .rx-pip.full {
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
		max-width: 34rem;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.rx-helper {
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

	.rx-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.rx-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared stage + options ────────────────────────────────────────────── */
	.rx-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.rx-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.rx-options {
		position: relative;
		z-index: 5;
		display: grid;
		grid-template-columns: repeat(var(--opt-count, 3), minmax(0, 1fr));
		gap: clamp(0.32rem, 1.5vw, 0.65rem);
		width: 100%;
		max-width: 32rem;
		margin: 0.55rem auto 0;
	}

	.rx-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.22rem;
		min-width: 0;
		min-height: 5.3rem;
		padding: 0.42rem 0.3rem 0.45rem;
		border: 2px solid #e6d3b4;
		border-radius: 1rem;
		background: #fffdf7;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.rx-option:disabled {
		cursor: default;
	}

	.rx-option.good {
		z-index: 5;
		border-color: transparent;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: rx-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.rx-option.wrong {
		z-index: 5;
		border-color: transparent;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: rx-wobble 420ms ease-in-out 1;
	}

	.rx-option-word {
		display: block;
		max-width: 100%;
		font-size: clamp(0.82rem, 2.4vw, 1.02rem);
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
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.rx-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: rx-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.rx-spark:nth-child(2n) {
		background: #ffd166;
	}

	.rx-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.rx-feedback {
		margin-bottom: 0.1rem;
	}

	@keyframes rx-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.18rem) scale(1.03);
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
			transform: translateY(-0.8rem) rotate(-4deg);
		}
		65% {
			transform: translateY(0) rotate(3deg);
		}
		82% {
			transform: translateY(-0.3rem) rotate(-1deg);
		}
	}

	.ss-bunny,
	.cb-bunny,
	.tk-bunny {
		position: absolute;
		z-index: 4;
	}

	.ss-bunny :global(svg),
	.cb-bunny :global(svg),
	.tk-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-bunny.hop,
	.cb-bunny.hop,
	.tk-bunny.hop {
		animation: rx-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ss-art,
	.cb-art,
	.tk-art {
		position: relative;
		z-index: 3;
		width: fit-content;
		max-width: 100%;
		margin: 0 auto;
		padding: 0.15rem 0.45rem;
		border-radius: 1.1rem;
	}

	.ss-art :global(.recycle-art-wrap),
	.cb-art :global(.recycle-art-wrap),
	.tk-art :global(.recycle-art-wrap) {
		margin: 0 auto;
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
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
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

	@keyframes rx-gear-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes rx-belt-slide {
		from {
			background-position-x: 0;
		}
		to {
			background-position-x: 1.1rem;
		}
	}

	@keyframes rx-steam-rise {
		0% {
			opacity: 0.15;
			transform: translateY(0.5rem) scale(0.8);
		}
		50% {
			opacity: 0.8;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.4rem) scale(1.15);
		}
	}

	@keyframes rx-light-blink {
		0%,
		100% {
			opacity: 0.35;
		}
		50% {
			opacity: 1;
		}
	}

	/* ── A — Park sorting station (ss-) ────────────────────────────────────── */
	.ss-stage {
		background: linear-gradient(180deg, #b9e0fb 0%, #dff1ff 22%, #d4ecff 38%, #c6e6fb 100%);
		padding: 0.4rem 0.55rem 0.75rem;
	}

	.ss-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.ss-sun {
		position: absolute;
		top: 0.65rem;
		right: 20%;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: rx-sun-pulse 3.6s ease-in-out infinite;
	}

	.ss-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.3rem 0.35rem 0 -0.2rem #ffffff,
			-1.1rem 0.35rem 0 -0.3rem #ffffff;
		animation: rx-cloud-drift 11s ease-in-out infinite alternate;
	}

	.ss-cloud-1 {
		top: 1.15rem;
		left: 22%;
	}

	.ss-cloud-2 {
		top: 2.4rem;
		left: 46%;
		width: 3rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.ss-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.ss-hill-1 {
		top: 2.4rem;
		left: -8%;
		width: 62%;
		height: 3.8rem;
		background: #b4dd8c;
	}

	.ss-hill-2 {
		top: 2rem;
		right: -10%;
		width: 68%;
		height: 4.2rem;
		background: #9fd175;
	}

	.ss-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 4.8rem;
		bottom: 0;
		background: linear-gradient(#8fc46e, #79b25a);
	}

	.ss-tree {
		position: absolute;
		top: 1.6rem;
		width: 3rem;
		height: 4.6rem;
		z-index: 1;
	}

	.ss-tree-1 {
		left: 7.2rem;
	}

	.ss-tree-2 {
		right: 6.8rem;
		top: 1.9rem;
		transform: scale(0.86);
	}

	.ss-canopy {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2.9rem;
		height: 2.7rem;
		margin-left: -1.45rem;
		border-radius: 50% 50% 46% 46%;
		background: radial-gradient(circle at 38% 32%, #8fd07a, #5da85f 70%);
		box-shadow:
			0.85rem 0.55rem 0 -0.45rem #6ab66a,
			-0.8rem 0.6rem 0 -0.4rem #6ab66a;
		transform-origin: 50% 100%;
		animation: rx-tree-sway 3.4s ease-in-out infinite;
	}

	.ss-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.5rem;
		height: 2.2rem;
		margin-left: -0.25rem;
		border-radius: 0.2rem;
		background: linear-gradient(90deg, #b9824a, #96632f);
	}

	.ss-flower {
		position: absolute;
		z-index: 1;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.48rem 0 0 -0.14rem #ffffff,
			-0.48rem 0 0 -0.14rem #ffffff,
			0 0.48rem 0 -0.14rem #ffffff,
			0 -0.48rem 0 -0.14rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}

	.ss-flower-1 {
		left: 0.7rem;
		bottom: 0.55rem;
	}

	.ss-flower-2 {
		right: 0.8rem;
		bottom: 0.6rem;
	}

	.ss-flower-3 {
		top: 4.75rem;
		right: 30%;
	}

	.ss-bunny {
		top: 0.95rem;
		left: 1.15rem;
		width: 4.4rem;
		height: 4.4rem;
	}

	.ss-art {
		margin-top: 5.3rem;
		background: rgba(255, 253, 247, 0.9);
		border: 2px solid #f1dfc5;
		box-shadow: 0 0.35rem 0.8rem rgba(70, 90, 40, 0.16);
	}

	.ss-option[data-bin='paper'] .ss-bin-body {
		background: linear-gradient(180deg, #5aa9e6, #3f8cc9);
	}

	.ss-option[data-bin='plastic'] .ss-bin-body {
		background: linear-gradient(180deg, #f5c453, #dea32b);
	}

	.ss-option[data-bin='trash'] .ss-bin-body {
		background: linear-gradient(180deg, #8b8b8b, #666666);
	}

	.ss-option[data-bin='paper'] .ss-bin-lid {
		background: linear-gradient(180deg, #82c1f2, #4f97d6);
	}

	.ss-option[data-bin='plastic'] .ss-bin-lid {
		background: linear-gradient(180deg, #ffd97a, #e9b23c);
	}

	.ss-option[data-bin='trash'] .ss-bin-lid {
		background: linear-gradient(180deg, #a6a6a6, #7c7c7c);
	}

	.ss-bin {
		width: 2.9rem;
		height: 2.45rem;
	}

	.ss-bin-lid {
		position: absolute;
		left: 50%;
		top: 0.1rem;
		width: 3.15rem;
		height: 0.55rem;
		margin-left: -1.575rem;
		border-radius: 0.32rem;
		transform-origin: 8% 100%;
		transition: transform 200ms ease;
	}

	.ss-bin-lid::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.24rem;
		width: 1.1rem;
		height: 0.26rem;
		margin-left: -0.55rem;
		border-radius: 0.2rem 0.2rem 0 0;
		background: inherit;
	}

	.ss-bin-body {
		position: absolute;
		left: 0.15rem;
		right: 0.15rem;
		top: 0.66rem;
		bottom: 0;
		border-radius: 0.25rem 0.25rem 0.55rem 0.55rem;
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.3);
	}

	.ss-option.good .ss-bin-lid {
		transform: rotate(-26deg) translateY(-0.12rem);
	}

	.ss-option.good .ss-bin-body {
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.3),
			0 0 0.8rem rgba(245, 166, 35, 0.6);
	}

	/* ── B — Conveyor belt sorter (cb-) ────────────────────────────────────── */
	.cb-stage {
		background: linear-gradient(180deg, #dbe8f3 0%, #e9f1f8 26%, #ecdcc4 64%, #d9bf9a 100%);
		padding: 0.4rem 0.55rem 0.8rem;
	}

	.cb-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.cb-pipe {
		position: absolute;
		top: 0.45rem;
		height: 0.42rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #b8c6d4, #8fa2b5);
		box-shadow: 0 0.12rem 0 rgba(70, 90, 110, 0.3);
	}

	.cb-pipe-1 {
		left: -0.3rem;
		width: 44%;
	}

	.cb-pipe-2 {
		right: -0.3rem;
		top: 1.05rem;
		width: 36%;
		background: linear-gradient(180deg, #e2b373, #c58a4d);
	}

	.cb-lamp {
		position: absolute;
		top: 1.9rem;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff0a8, #f5a623);
		box-shadow: 0 0 0.6rem rgba(245, 166, 35, 0.7);
		animation: rx-light-blink 2.4s ease-in-out infinite;
	}

	.cb-lamp-1 {
		left: 34%;
	}

	.cb-lamp-2 {
		right: 30%;
		animation-delay: -1.2s;
		background: radial-gradient(circle at 40% 35%, #c8f5c0, #5da85f);
		box-shadow: 0 0 0.6rem rgba(93, 168, 95, 0.7);
	}

	.cb-gear {
		position: absolute;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background:
			radial-gradient(circle, #d7a25f 0 28%, #b97c42 30% 62%, transparent 64%),
			repeating-conic-gradient(#b97c42 0 12deg, transparent 12deg 30deg);
		opacity: 0.9;
		animation: rx-gear-spin 9s linear infinite;
	}

	.cb-gear-1 {
		right: 1.1rem;
		top: 3.2rem;
	}

	.cb-gear-2 {
		right: 3.5rem;
		top: 4.1rem;
		width: 2.1rem;
		height: 2.1rem;
		animation-duration: 7s;
		animation-direction: reverse;
		background:
			radial-gradient(circle, #e2b373 0 28%, #c58a4d 30% 62%, transparent 64%),
			repeating-conic-gradient(#c58a4d 0 12deg, transparent 12deg 30deg);
	}

	.cb-steam {
		position: absolute;
		bottom: 8.6rem;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.75);
		filter: blur(2px);
		animation: rx-steam-rise 2.8s ease-out infinite;
	}

	.cb-steam-1 {
		left: 26%;
	}

	.cb-steam-2 {
		left: 31%;
		animation-delay: -1.4s;
	}

	.cb-bunny {
		top: 1.75rem;
		left: 1.05rem;
		width: 4rem;
		height: 4rem;
	}

	.cb-belt {
		position: absolute;
		left: 0.9rem;
		right: 0.9rem;
		top: 6.15rem;
		height: 1.35rem;
		z-index: 2;
		pointer-events: none;
	}

	.cb-belt-track {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 0.8rem;
		border-radius: 0.4rem;
		background: repeating-linear-gradient(90deg, #5b6b7a 0 0.55rem, #7f92a3 0.55rem 1.1rem);
		box-shadow:
			0 0.18rem 0 #4a5866,
			0 0.35rem 0.5rem rgba(40, 55, 70, 0.25);
		animation: rx-belt-slide 0.9s linear infinite;
	}

	.cb-roller {
		position: absolute;
		top: 0.45rem;
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 32%, #cfd9e2, #7c8d9d);
		border: 2px solid #4a5866;
	}

	.cb-roller-1 {
		left: 0.4rem;
	}

	.cb-roller-2 {
		left: 50%;
		margin-left: -0.4rem;
	}

	.cb-roller-3 {
		right: 0.4rem;
	}

	.cb-art {
		margin-top: 0.85rem;
		background: rgba(255, 253, 247, 0.9);
		border: 2px solid #b9c7d5;
		box-shadow:
			0 0.35rem 0.8rem rgba(60, 80, 100, 0.18),
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.7);
	}

	.cb-option {
		background: linear-gradient(180deg, #fffdf7, #eef2f6);
		border-color: #b9c7d5;
	}

	.cb-chute {
		width: 3rem;
		height: 2.3rem;
	}

	.cb-chute-mouth {
		position: absolute;
		left: 0.2rem;
		right: 0.2rem;
		top: 0;
		height: 1.35rem;
		border-radius: 0.3rem 0.3rem 0.55rem 0.55rem;
		border: 2px solid rgba(60, 80, 100, 0.35);
		background: linear-gradient(180deg, #57636f, #3c4650);
		box-shadow: inset 0 0.2rem 0.3rem rgba(0, 0, 0, 0.35);
	}

	.cb-option[data-bin='paper'] .cb-chute {
		border-radius: 0.4rem;
		box-shadow: inset 0 -0.28rem 0 #4f97d6;
	}

	.cb-option[data-bin='plastic'] .cb-chute {
		border-radius: 0.4rem;
		box-shadow: inset 0 -0.28rem 0 #e9b23c;
	}

	.cb-option[data-bin='trash'] .cb-chute {
		border-radius: 0.4rem;
		box-shadow: inset 0 -0.28rem 0 #7c7c7c;
	}

	.cb-lever {
		position: absolute;
		left: 50%;
		bottom: -0.1rem;
		width: 0.34rem;
		height: 1.25rem;
		margin-left: -0.17rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #9aa8b6, #66727e);
		transform-origin: 50% 100%;
		transform: rotate(18deg);
		transition: transform 200ms ease;
	}

	.cb-lever::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.34rem;
		width: 0.7rem;
		height: 0.7rem;
		margin-left: -0.35rem;
		border-radius: 50%;
		background: #e4574f;
		box-shadow: 0 0.1rem 0.2rem rgba(80, 40, 20, 0.3);
	}

	.cb-option.good .cb-lever {
		transform: rotate(-32deg);
	}

	.cb-option.good .cb-chute-mouth {
		box-shadow:
			inset 0 0.2rem 0.3rem rgba(0, 0, 0, 0.35),
			0 0 0.9rem rgba(245, 166, 35, 0.75);
	}

	/* ── C — Bunny's recycling truck (tk-) ─────────────────────────────────── */
	.tk-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 24%,
			#f4ead8 56%,
			#e4cfae 78%,
			#c9b08a 100%
		);
		padding: 0.4rem 0.55rem 0.85rem;
	}

	.tk-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.tk-sun {
		position: absolute;
		top: 0.6rem;
		right: 1.9rem;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: rx-sun-pulse 3.6s ease-in-out infinite;
	}

	.tk-cloud {
		position: absolute;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: rx-cloud-drift 12s ease-in-out infinite alternate;
	}

	.tk-cloud-1 {
		top: 1.4rem;
		left: 34%;
	}

	.tk-house {
		position: absolute;
		top: 3.1rem;
		width: 3.1rem;
		height: 2.5rem;
		border-radius: 0.25rem;
		background: #f3d6b0;
		box-shadow: 0 0.2rem 0 rgba(120, 80, 40, 0.15);
	}

	.tk-house::before {
		content: '';
		position: absolute;
		left: -0.25rem;
		right: -0.25rem;
		top: -0.95rem;
		height: 1rem;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		background: #d97a5f;
	}

	.tk-house-1 {
		left: 1.1rem;
	}

	.tk-house-2 {
		right: 1.3rem;
		top: 3.35rem;
		height: 2.25rem;
		background: #d9e7f2;
	}

	.tk-house-2::before {
		background: #8fa9c2;
	}

	.tk-house i {
		position: absolute;
		top: 0.45rem;
		width: 0.6rem;
		height: 0.7rem;
		border-radius: 0.1rem;
		background: #fff7ec;
		border: 1px solid #d8b98c;
	}

	.tk-house i:first-child {
		left: 0.55rem;
	}

	.tk-house i:last-child {
		right: 0.55rem;
	}

	.tk-road {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.65rem;
		bottom: 0;
		background: linear-gradient(#8c8f96, #74777e 60%, #686b72);
	}

	.tk-kerb {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.35rem;
		height: 0.36rem;
		background: repeating-linear-gradient(90deg, #e9e2d2 0 1.5rem, #cfc5b0 1.5rem 3rem);
	}

	.tk-truck {
		position: relative;
		z-index: 2;
		height: 5.1rem;
		margin: 0.45rem 0.4rem 0 4.15rem;
	}

	.tk-hopper {
		position: absolute;
		left: 0;
		right: 4.55rem;
		top: 0.65rem;
		height: 3.1rem;
		border-radius: 0.5rem 0.7rem 0.3rem 0.3rem;
		background: linear-gradient(180deg, #7fbf8a, #5da85f 55%, #4c8f4e);
		box-shadow:
			0 0.22rem 0 #3f7a41,
			0 0.35rem 0.5rem rgba(40, 60, 40, 0.25);
		display: flex;
		align-items: center;
		justify-content: space-evenly;
		gap: 0.2rem;
		padding: 0.45rem 0.4rem 0.2rem;
	}

	.tk-compartment {
		display: block;
		width: 25%;
		height: 1.35rem;
		border-radius: 0.25rem;
		border: 1.5px solid rgba(60, 50, 30, 0.4);
		background: #5aa9e6;
	}

	.tk-comp-2 {
		background: #f5c453;
	}

	.tk-comp-3 {
		background: #9b9b9b;
	}

	.tk-lamp {
		position: absolute;
		left: 0.45rem;
		top: 0.35rem;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c0, #f5a623);
		box-shadow: 0 0 0.55rem rgba(245, 166, 35, 0.8);
		animation: rx-light-blink 1.8s ease-in-out infinite;
	}

	.tk-cab {
		position: absolute;
		right: 0;
		top: 1.15rem;
		width: 4.5rem;
		height: 2.6rem;
		border-radius: 0.6rem 1rem 0.35rem 0.35rem;
		background: linear-gradient(180deg, #8fc7f0, #5aa9e6 60%, #3f8cc9);
		box-shadow:
			0 0.22rem 0 #3579b1,
			0 0.35rem 0.5rem rgba(40, 60, 90, 0.25);
	}

	.tk-window {
		position: absolute;
		left: 0.55rem;
		top: 0.45rem;
		width: 2rem;
		height: 1.15rem;
		border-radius: 0.35rem 0.55rem 0.2rem 0.2rem;
		background: linear-gradient(135deg, #eaf7ff, #bfe3fb);
		border: 2px solid rgba(255, 255, 255, 0.65);
	}

	.tk-chassis {
		position: absolute;
		left: 0.3rem;
		right: 0.4rem;
		top: 3.75rem;
		height: 0.55rem;
		border-radius: 0.3rem;
		background: #4c5560;
	}

	.tk-wheel {
		position: absolute;
		top: 3.75rem;
		width: 1.2rem;
		height: 1.2rem;
		border-radius: 50%;
		background: radial-gradient(circle, #cfd4da 0 34%, #2f353c 36% 100%);
		border: 2px solid #23282e;
	}

	.tk-wheel-l {
		left: 1.1rem;
	}

	.tk-wheel-r {
		right: 1.1rem;
	}

	.tk-bunny {
		top: 0.85rem;
		left: 0.75rem;
		width: 3.5rem;
		height: 3.5rem;
	}

	.tk-art {
		margin-top: 1.15rem;
		background: rgba(255, 253, 247, 0.92);
		border: 2px solid #e3cfa8;
		box-shadow: 0 0.35rem 0.8rem rgba(90, 70, 40, 0.18);
	}

	.tk-option {
		background: linear-gradient(180deg, #fffdf7, #f8ecda);
		border-color: #d9be94;
	}

	.tk-crate {
		width: 2.9rem;
		height: 2.45rem;
	}

	.tk-crate-body {
		position: absolute;
		left: 0.1rem;
		right: 0.1rem;
		top: 0.62rem;
		bottom: 0;
		border-radius: 0.2rem 0.2rem 0.45rem 0.45rem;
		border: 2px solid rgba(90, 60, 25, 0.35);
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.22) 0 2px, transparent 2px 7px),
			linear-gradient(180deg, #e5b87d, #c88d4c);
		box-shadow: inset 0 0.16rem 0 rgba(255, 244, 225, 0.55);
	}

	.tk-option[data-bin='paper'] .tk-crate-body {
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.22) 0 2px, transparent 2px 7px),
			linear-gradient(180deg, #9cc9ef, #5aa9e6);
	}

	.tk-option[data-bin='plastic'] .tk-crate-body {
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.22) 0 2px, transparent 2px 7px),
			linear-gradient(180deg, #ffd97a, #e9b23c);
	}

	.tk-option[data-bin='trash'] .tk-crate-body {
		background:
			repeating-linear-gradient(0deg, rgba(40, 40, 40, 0.22) 0 2px, transparent 2px 7px),
			linear-gradient(180deg, #b0b0b0, #7c7c7c);
	}

	.tk-crate-lid {
		position: absolute;
		left: 50%;
		top: 0.12rem;
		width: 3.05rem;
		height: 0.52rem;
		margin-left: -1.525rem;
		border-radius: 0.28rem;
		background: linear-gradient(180deg, #e2b376, #b97c42);
		box-shadow: 0 0.1rem 0 rgba(90, 60, 25, 0.25);
		transform-origin: 10% 100%;
		transition: transform 200ms ease;
	}

	.tk-option.good .tk-crate-lid {
		transform: rotate(-28deg) translateY(-0.12rem);
	}

	.tk-option.good .tk-crate-body {
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.4),
			0 0 0.8rem rgba(245, 166, 35, 0.6);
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
			padding: 0.95rem 0.8rem 0.85rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.rx-prompt {
			font-size: 1.32rem;
		}

		.rx-helper {
			font-size: 0.84rem;
		}

		.rx-stage {
			border-radius: 1.15rem;
		}

		.rx-option {
			min-height: 4.9rem;
			padding: 0.38rem 0.2rem 0.4rem;
			border-radius: 0.85rem;
		}

		.rx-option-word {
			font-size: 0.8rem;
		}

		.ss-stage {
			padding: 0.3rem 0.4rem 0.6rem;
		}

		.ss-bunny {
			top: 0.8rem;
			left: 0.55rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.ss-sun {
			top: 0.6rem;
			right: 22%;
			width: 2.4rem;
			height: 2.4rem;
		}

		.ss-cloud-1 {
			top: 1rem;
			left: 24%;
			width: 3.1rem;
			height: 0.9rem;
		}

		.ss-cloud-2 {
			top: 2.1rem;
			left: 46%;
			width: 2.3rem;
			height: 0.7rem;
		}

		.ss-grass {
			top: 4.2rem;
		}

		.ss-hill-1 {
			top: 2.2rem;
			height: 3rem;
		}

		.ss-hill-2 {
			top: 1.9rem;
			height: 3.3rem;
		}

		.ss-tree {
			top: 1.4rem;
			transform: scale(0.82);
		}

		.ss-tree-1 {
			left: 5.6rem;
		}

		.ss-tree-2 {
			right: 5.2rem;
			top: 1.6rem;
			transform: scale(0.7);
		}

		.ss-flower {
			width: 0.7rem;
			height: 0.7rem;
			box-shadow:
				0.36rem 0 0 -0.11rem #ffffff,
				-0.36rem 0 0 -0.11rem #ffffff,
				0 0.36rem 0 -0.11rem #ffffff,
				0 -0.36rem 0 -0.11rem #ffffff;
		}

		.ss-flower-3 {
			top: 4.2rem;
			right: 32%;
		}

		.ss-art {
			margin-top: 4.6rem;
		}

		.cb-stage {
			padding: 0.3rem 0.4rem 0.65rem;
		}

		.cb-bunny {
			top: 1.65rem;
			left: 0.55rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.cb-gear-1 {
			right: 0.65rem;
			top: 3rem;
			width: 2.3rem;
			height: 2.3rem;
		}

		.cb-gear-2 {
			right: 2.5rem;
			top: 3.8rem;
			width: 1.7rem;
			height: 1.7rem;
		}

		.cb-lamp {
			top: 1.85rem;
			width: 0.7rem;
			height: 0.7rem;
		}

		.cb-belt {
			top: 5.7rem;
			left: 0.6rem;
			right: 0.6rem;
		}

		.cb-steam {
			bottom: 7.95rem;
		}

		.cb-art {
			margin-top: 0.75rem;
		}

		.tk-stage {
			padding: 0.3rem 0.4rem 0.7rem;
		}

		.tk-sun {
			top: 0.5rem;
			right: 1rem;
			width: 2.15rem;
			height: 2.15rem;
		}

		.tk-cloud-1 {
			top: 1.2rem;
			left: 32%;
			width: 2.6rem;
			height: 0.78rem;
		}

		.tk-house-1 {
			left: 0.5rem;
			top: 2.9rem;
			transform: scale(0.86);
		}

		.tk-house-2 {
			right: 0.5rem;
			top: 3.1rem;
			transform: scale(0.82);
		}

		.tk-truck {
			margin: 0.4rem 0.1rem 0 3.15rem;
			height: 4.9rem;
		}

		.tk-hopper {
			right: 4rem;
			top: 0.65rem;
			height: 2.85rem;
			padding: 0.4rem 0.25rem 0.15rem;
		}

		.tk-cab {
			width: 4rem;
			height: 2.45rem;
			top: 1.05rem;
		}

		.tk-window {
			width: 1.7rem;
			height: 1.05rem;
		}

		.tk-chassis {
			top: 3.45rem;
		}

		.tk-wheel {
			top: 3.45rem;
			width: 1.05rem;
			height: 1.05rem;
		}

		.tk-bunny {
			top: 0.9rem;
			left: 0.4rem;
			width: 2.95rem;
			height: 2.95rem;
		}

		.tk-art {
			margin-top: 1.05rem;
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
		.ss-sun,
		.ss-cloud,
		.ss-canopy,
		.ss-bunny.hop,
		.cb-gear,
		.cb-belt-track,
		.cb-steam,
		.cb-lamp,
		.cb-bunny.hop,
		.tk-sun,
		.tk-cloud,
		.tk-lamp,
		.tk-bunny.hop,
		.rx-option.good,
		.rx-option.wrong,
		.rx-burst,
		.rx-spark,
		.rx-win-cue :global(svg) {
			animation: none !important;
		}

		.rx-burst {
			display: none !important;
		}

		.rx-option.good,
		.rx-option.wrong,
		.ss-bunny.hop,
		.cb-bunny.hop,
		.tk-bunny.hop {
			transform: none !important;
		}

		.ss-option.good .ss-bin-lid,
		.cb-option.good .cb-lever,
		.tk-option.good .tk-crate-lid {
			transform: none !important;
		}
	}
</style>
