<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — First or last redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared FruitArt (10 approved
	 * realistic fruit.* stickers), BunnyFace (face.happy) and Confetti:
	 *   A Picnic fruit row (pr-) — gingham picnic blanket, wooden platter of fruit.
	 *   B Market fruit shelf (ms-) — sunny market stall, wooden tray on the counter.
	 *   C Bunny's fruit row (vr-) — sunny garden, hanging baskets on a trellis.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		SPOT_ARROW,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		type PositionDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/position-prototype.js';
	import { POSITION_ROUNDS, type Spot } from '#lib/position.js';
	import type { FruitId } from '#lib/count-fruit.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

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
	const BUNTING = Array.from({ length: 7 }, (_, i) => i);
	const VALANCE = Array.from({ length: 8 }, (_, i) => i);

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/position', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<number | null>(null);
	let wrongIndex = $state<number | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	function placeWord(ask: Spot): string {
		return words(`pos_${ask}`);
	}

	function placeHint(ask: Spot): string {
		return words(`pos_hint_${ask}`);
	}

	const promptText = $derived(`${m.pos_tap()} ${placeWord(current.ask)}`);
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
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

	function start(): void {
		clearTimers();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		wrongIndex = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(index: number): void {
		if (!alive || done || feedback !== null) return;
		if (index === current.answerIndex) {
			picked = index;
			wrongIndex = null;
			feedback = 'correct';
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongIndex = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
				} else {
					board += 1;
				}
			});
		} else {
			picked = index;
			wrongIndex = index;
			feedback = 'wrong';
			misses += 1;
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongIndex = null;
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
	function boardSummary(b: PositionDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.fruit} / length ${b.length} · ${b.ask} → #${b.answerIndex + 1}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		equation: done ? '—' : `${current.length} · ${current.ask}`,
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Picked #${picked + 1} ✓`
				: wrongActive && picked !== null
					? `Picked #${picked + 1} · not ${current.ask}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="pos-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="pos-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet fruitRow(prefix: string)}
	<div
		class="pos-fruits {prefix}-fruits"
		role="group"
		aria-label={promptText}
		style={`--len:${current.length}`}
	>
		{#each Array.from({ length: current.length }, (_, i) => i) as index (index)}
			{@const chosen = correct && index === current.answerIndex}
			<button
				type="button"
				class="pos-fruit {prefix}-fruit"
				class:good={chosen}
				class:wrong={wrongActive && index === wrongIndex}
				data-index={index}
				data-ask={current.ask}
				disabled={feedback !== null}
				aria-label={String(index + 1)}
				onclick={() => answer(index)}
			>
				<span class="pos-fruit-art">
					<FruitArt fruit={current.fruit} happy={chosen} i={index} />
				</span>
				{#if chosen}
					<span class="pos-arrow" data-arrow={SPOT_ARROW[current.ask]} aria-hidden="true">
						{SPOT_ARROW[current.ask]}
					</span>
					<span class="pos-label" data-ask={current.ask}>{placeWord(current.ask)}</span>
					{@render sparks(`${prefix}-burst`)}
				{/if}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done pos-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="pos-win-art" aria-hidden="true">
			<span class="pos-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="pos-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="pos-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — First or last redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>First or last — mechanics</h1>
		<p>
			Learning goal: <strong>{m.pos_desc()}</strong> Existing shape: a row of the same fruit with a
			localized prompt <code>pos_tap</code> + <code>pos_&#123;ask&#125;</code>
			(<strong class="proto-prompt">“{promptText}”</strong>) and hint
			<code>pos_hint_&#123;ask&#125;</code>
			(<strong class="proto-hint">“{placeHint(current.ask)}”</strong>). <code>POSITION_LEVELS</code>
			sets the fruit, row <code>length</code> and allowed <code>asks</code>; <code>indexFor</code>
			maps each place to its index (first is the left end) and <code>pickRounds</code> deals
			<code>POSITION_ROUNDS</code> ({POSITION_ROUNDS}) rounds. This round prototypes three genuinely
			different mechanics over the same four demo boards mirroring the level ladder (levels 1, 4, 7,
			10) and validated against <code>POSITION_LEVELS</code>/<code>pickRounds</code>/<code>
				indexFor
			</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Picnic fruit row</strong>
			— a sunny gingham picnic blanket with sky, sun, clouds, hills, grass, a hamper, flowers, butterflies
			and the shared Bunny as guest; the fruit sit on a long wooden platter. Tap the named fruit: a honey
			ring closes round it with an arrow badge (first ←, last →, middle ↓, second ••), a small honey label
			shows the localized place word, the fruit hops, 6 sparks fly and Bunny hops.
			<strong>B Market fruit shelf</strong>
			— a sunny market stall with a striped awning, bunting, crates, a wooden counter and the shared Bunny
			as shopkeeper; the fruit sit in a wooden tray on the counter. Tap the named fruit: the tray glows,
			then the honey ring, arrow badge, localized label, 6 sparks and Bunny hop follow.
			<strong>C Bunny's fruit row</strong>
			— a sunny garden with a wooden trellis, hanging baskets of fruit and the shared Bunny as gardener.
			Tap the named fruit: honey ring, arrow badge, localized label, 6 sparks and Bunny hop. Every right
			answer gives localized <code>correctTap</code> “{m.correctTap()}” (<code>
				.feedback.good
			</code>), 6 sparks, a 1040 ms honey-pip hold (the hold pip waits empty, then fills, and the
			board advances when the hold ends); every wrong answer gives localized <code>tryAgain</code>
			“{m.tryAgain()}” (<code> .feedback.retry </code>) with a coral wobble and a 900 ms lock on the
			fruit (no fail state, misses counted). The 4th-board win card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and Play
			again. Shared art only: <code>FruitArt</code>
			(the 10 approved realistic <code>fruit.*</code> stickers), <code>BunnyFace</code> (<code>
				face.happy
			</code>) and <code>Confetti</code> — existing shared components and art keys, no new art keys or
			messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="First or last mechanics">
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
				<h2 class="proto-title">{m.pos_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips pos-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip pos-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="pos-prompt">
					<span class="pos-tap">{m.pos_tap()}</span>
					<strong class="pos-word">{placeWord(current.ask)}</strong>
				</p>
				<p class="pos-hint">{placeHint(current.ask)}</p>
				<p class="pos-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Picnic fruit row ─────────────────────────────────── -->
				<div
					class="pos-stage pr-stage"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-ask={current.ask}
					data-length={current.length}
					data-answer={current.answerIndex}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="pr-scene" aria-hidden="true">
							<span class="pr-sun"></span>
							<span class="pr-cloud pr-cloud-1"></span>
							<span class="pr-cloud pr-cloud-2"></span>
							<span class="pr-grass"></span>
							<span class="pr-hill pr-hill-1"></span>
							<span class="pr-hill pr-hill-2"></span>
							<span class="pr-butterfly pr-butterfly-1"></span>
							<span class="pr-butterfly pr-butterfly-2"></span>
						</div>
						<div class="pr-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="pr-hamper" aria-hidden="true">
							<span class="pr-hamper-handle"></span>
							<span class="pr-hamper-cloth"></span>
							<span class="pr-hamper-body"></span>
						</div>
						<div class="pr-blanket">
							<div class="pr-platter">
								{@render fruitRow('pr')}
							</div>
						</div>
						<span class="pr-flower pr-flower-1" aria-hidden="true"></span>
						<span class="pr-flower pr-flower-2" aria-hidden="true"></span>
						<span class="pr-flower pr-flower-3" aria-hidden="true"></span>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Market fruit shelf ───────────────────────────────── -->
				<div
					class="pos-stage ms-stage"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-ask={current.ask}
					data-length={current.length}
					data-answer={current.answerIndex}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ms-sun" aria-hidden="true"></div>
						<div class="ms-awning" aria-hidden="true">
							<span class="ms-awning-top"></span>
							<span class="ms-scallops">
								{#each VALANCE as scallop (scallop)}
									<i></i>
								{/each}
							</span>
						</div>
						<div class="ms-bunting" aria-hidden="true">
							{#each BUNTING as flag (flag)}
								<i></i>
							{/each}
						</div>
						<span class="ms-post ms-post-l" aria-hidden="true"></span>
						<span class="ms-post ms-post-r" aria-hidden="true"></span>
						<div class="ms-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="ms-crates" aria-hidden="true">
							<span class="ms-crate ms-crate-1"><i></i><i></i><i></i></span>
							<span class="ms-crate ms-crate-2"><i></i><i></i><i></i></span>
						</div>
						<div class="ms-counter">
							<div class="ms-tray" class:glow={correct}>
								{@render fruitRow('ms')}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Bunny's fruit row ────────────────────────────────── -->
				<div
					class="pos-stage vr-stage"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-ask={current.ask}
					data-length={current.length}
					data-answer={current.answerIndex}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="vr-scene" aria-hidden="true">
							<span class="vr-sun"></span>
							<span class="vr-cloud vr-cloud-1"></span>
							<span class="vr-butterfly vr-butterfly-1"></span>
							<span class="vr-butterfly vr-butterfly-2"></span>
						</div>
						<div class="vr-trellis" aria-hidden="true">
							<span class="vr-cross vr-cross-top"></span>
							<span class="vr-cross vr-cross-bottom"></span>
							<span class="vr-lattice vr-lattice-1"></span>
							<span class="vr-lattice vr-lattice-2"></span>
							<span class="vr-lattice vr-lattice-3"></span>
						</div>
						<span class="vr-post vr-post-l" aria-hidden="true"></span>
						<span class="vr-post vr-post-r" aria-hidden="true"></span>
						<div class="vr-top">
							<div class="vr-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<span class="vr-leaf vr-leaf-1" aria-hidden="true"></span>
							<span class="vr-leaf vr-leaf-2" aria-hidden="true"></span>
							<span class="vr-leaf vr-leaf-3" aria-hidden="true"></span>
						</div>
						<div class="vr-row">
							<div class="vr-baskets">
								<span class="vr-beam" aria-hidden="true"></span>
								{@render fruitRow('vr')}
							</div>
						</div>
						<div class="vr-ground" aria-hidden="true">
							<span class="vr-bloom vr-bloom-1"></span>
							<span class="vr-bloom vr-bloom-2"></span>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback pos-feedback"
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
					<dt>Found</dt>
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

	<section class="proto-tray" aria-label="Shared art in First or last">
		<h2>
			Shared art reused
			<small>
				10 approved realistic <code>fruit.*</code> stickers fill the tray and the apple + watermelon
				win card; <code>FruitArt</code> renders the rows and scenes and the shared
				<code>BunnyFace</code>
				(<code>face.happy</code>) is the picnic guest, market shopkeeper and gardener — no new art
				keys or messages in this mechanics round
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

	.pos-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.pos-pips .pos-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.pos-pips .pos-pip.full {
		transform: scale(1.12);
	}

	.pos-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.pos-word {
		color: #b4651a;
	}

	.pos-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.pos-helper {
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

	.pos-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.pos-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared position mechanics ─────────────────────────────────────────── */
	.pos-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.pos-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.pos-fruits {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--len, 3), minmax(0, 1fr));
		gap: clamp(0.22rem, 1.2vw, 0.5rem);
		align-items: end;
		width: 100%;
		padding: 0.2rem 0 1.85rem;
	}

	.pos-fruit {
		position: relative;
		display: grid;
		place-items: center;
		justify-self: center;
		width: 100%;
		max-width: 5.4rem;
		min-height: 2.85rem;
		aspect-ratio: 1;
		padding: 0.1rem;
		border: none;
		border-radius: 1rem;
		background: transparent;
		color: inherit;
		font: inherit;
		cursor: pointer;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.pos-fruit:disabled {
		cursor: default;
	}

	.pos-fruit-art {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.pos-fruit-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pos-fruit.good {
		z-index: 5;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: pos-fruit-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pos-fruit.wrong {
		z-index: 5;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: pos-wobble 420ms ease-in-out 1;
	}

	@keyframes pos-fruit-hop {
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

	@keyframes pos-wobble {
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

	.pos-arrow {
		position: absolute;
		top: -0.42rem;
		right: -0.42rem;
		z-index: 6;
		display: grid;
		place-items: center;
		min-width: 1.6rem;
		height: 1.6rem;
		padding: 0 0.3rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.95rem;
		font-weight: 800;
		line-height: 1;
		letter-spacing: 0.04em;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: pos-arrow-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pos-fruit[data-ask='first'] .pos-arrow {
		left: 0;
		right: auto;
	}

	.pos-fruit[data-ask='last'] .pos-arrow {
		right: 0;
	}

	@keyframes pos-arrow-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.pos-label {
		position: absolute;
		left: 50%;
		top: calc(100% + 0.18rem);
		--lx: -50%;
		transform: translateX(var(--lx));
		z-index: 6;
		padding: 0.14rem 0.48rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.66rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.18rem 0.4rem rgba(140, 90, 20, 0.22);
		pointer-events: none;
		animation: pos-label-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pos-fruit[data-ask='first'] .pos-label {
		left: 0;
		--lx: 0%;
	}

	.pos-fruit[data-ask='last'] .pos-label {
		left: auto;
		right: 0;
		--lx: 0%;
	}

	@keyframes pos-label-pop {
		from {
			opacity: 0;
			transform: translateX(var(--lx)) translateY(0.3rem) scale(0.65);
		}
		to {
			opacity: 1;
			transform: translateX(var(--lx)) translateY(0) scale(1);
		}
	}

	.pos-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.pos-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: pos-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.pos-spark:nth-child(2n) {
		background: #ffd166;
	}

	.pos-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes pos-spark-fly {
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

	.pos-feedback {
		margin-bottom: 0.1rem;
	}

	.pos-fruits [data-index] {
		-webkit-tap-highlight-color: transparent;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.pr-bunny,
	.ms-bunny,
	.vr-bunny {
		position: absolute;
		z-index: 3;
	}

	.pr-bunny :global(svg),
	.ms-bunny :global(svg),
	.vr-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pr-bunny.hop,
	.ms-bunny.hop,
	.vr-bunny.hop {
		animation: pos-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes pos-bunny-hop {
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

	/* ── Shared ambient keyframes ──────────────────────────────────────────── */
	@keyframes pos-sun-pulse {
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

	@keyframes pos-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes pos-butterfly-flutter {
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

	@keyframes pos-bunting-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes pos-leaf-sway {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(8deg);
		}
	}

	/* ── A — Picnic fruit row (pr-) ────────────────────────────────────────── */
	.pr-stage {
		background: linear-gradient(180deg, #b9e0fb 0%, #dff1ff 22%, #d4ecff 38%, #c6e6fb 100%);
		padding: 0.4rem 0.55rem 0.7rem;
	}

	.pr-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.pr-sun {
		position: absolute;
		top: 0.65rem;
		right: 26%;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: pos-sun-pulse 3.6s ease-in-out infinite;
	}

	.pr-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.3rem 0.35rem 0 -0.2rem #ffffff,
			-1.1rem 0.35rem 0 -0.3rem #ffffff;
		animation: pos-cloud-drift 11s ease-in-out infinite alternate;
	}

	.pr-cloud-1 {
		top: 1.15rem;
		left: 22%;
	}

	.pr-cloud-2 {
		top: 2.4rem;
		left: 44%;
		width: 3rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.pr-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.1rem;
		bottom: 0;
		background: linear-gradient(#8fc46e, #79b25a);
	}

	.pr-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.pr-hill-1 {
		top: 2.5rem;
		left: -8%;
		width: 62%;
		height: 3.9rem;
		background: #b4dd8c;
	}

	.pr-hill-2 {
		top: 2.1rem;
		right: -10%;
		width: 68%;
		height: 4.3rem;
		background: #9fd175;
	}

	.pr-butterfly,
	.vr-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: pos-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.pr-butterfly-1 {
		top: 1.5rem;
		left: 34%;
	}

	.pr-butterfly-2 {
		top: 2.7rem;
		left: 56%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.pr-butterfly::before,
	.pr-butterfly::after,
	.vr-butterfly::before,
	.vr-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.pr-butterfly::before,
	.vr-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.pr-butterfly::after,
	.vr-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.pr-flower,
	.vr-bloom {
		position: absolute;
		z-index: 4;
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

	.pr-flower-1 {
		left: 0.6rem;
		bottom: 0.5rem;
	}

	.pr-flower-2 {
		right: 0.7rem;
		bottom: 0.55rem;
	}

	.pr-flower-3 {
		top: 5.15rem;
		right: 31%;
	}

	.pr-bunny {
		top: 1.05rem;
		left: 1.35rem;
		width: 4.6rem;
		height: 4.6rem;
	}

	.pr-hamper {
		position: absolute;
		top: 1.7rem;
		right: 1.4rem;
		width: 5rem;
		height: 4.3rem;
		z-index: 3;
		pointer-events: none;
	}

	.pr-hamper-handle {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2.6rem;
		height: 2.3rem;
		transform: translateX(-50%);
		border: 0.32rem solid #c58a4d;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}

	.pr-hamper-cloth {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: 1.3rem;
		height: 0.85rem;
		border-radius: 0.5rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.5rem, #fff7ec 0.5rem 1rem);
		box-shadow: 0 0.15rem 0.25rem rgba(80, 45, 15, 0.2);
		z-index: 2;
	}

	.pr-hamper-body {
		position: absolute;
		left: 0.15rem;
		right: 0.15rem;
		top: 1.85rem;
		bottom: 0;
		border-radius: 0.4rem 0.4rem 0.85rem 0.85rem;
		background: repeating-linear-gradient(0deg, #cf9552 0 0.44rem, #ad7236 0.44rem 0.62rem);
		box-shadow: 0 0.25rem 0.5rem rgba(80, 45, 15, 0.25);
	}

	.pr-blanket {
		position: relative;
		z-index: 2;
		margin: 6.6rem 0.9rem 0;
		padding: 0.55rem 0.55rem 0.4rem;
		border-radius: 1.1rem;
		border: 2px solid #f3dcc2;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(228, 87, 79, 0.22) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			repeating-linear-gradient(
				90deg,
				rgba(228, 87, 79, 0.22) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			#fff7e6;
		box-shadow: 0 0.35rem 0.8rem rgba(80, 50, 20, 0.16);
	}

	.pr-platter {
		position: relative;
		max-width: 34rem;
		margin: 0 auto;
		padding: 0.5rem 0.55rem 0.15rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d9a363, #b97c42);
		box-shadow:
			0 0.38rem 0 #8f5b28,
			inset 0 0.18rem 0 rgba(255, 238, 210, 0.45);
	}

	.pr-fruit {
		border-radius: 50%;
		background: radial-gradient(circle at 50% 42%, #fffdf7 0 58%, #f3e3c8 100%);
		box-shadow:
			0 0.18rem 0.3rem rgba(90, 55, 20, 0.18),
			inset 0 -0.12rem 0 rgba(160, 120, 70, 0.25);
	}

	/* ── B — Market fruit shelf (ms-) ──────────────────────────────────────── */
	.ms-stage {
		background: linear-gradient(180deg, #d4ecff 0%, #eef7ff 18%, #fff3dd 42%, #ffe8c4 100%);
		padding: 5.1rem 0.6rem 0.9rem;
	}

	.ms-sun {
		position: absolute;
		top: 3.35rem;
		right: 25%;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.2rem rgba(255, 210, 74, 0.7);
		z-index: 1;
		animation: pos-sun-pulse 3.6s ease-in-out infinite;
	}

	.ms-awning {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 3.05rem;
		z-index: 4;
		pointer-events: none;
	}

	.ms-awning-top {
		display: block;
		height: 2.15rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 2.1rem, #fff7ec 2.1rem 4.2rem);
		border-bottom: 0.16rem solid rgba(140, 60, 30, 0.18);
		box-shadow: 0 0.25rem 0.5rem rgba(80, 40, 20, 0.14);
	}

	.ms-scallops {
		display: flex;
		height: 0.9rem;
	}

	.ms-scallops i {
		flex: 1;
		height: 0.9rem;
		border-radius: 0 0 999px 999px;
		background: #e4574f;
		box-shadow: 0 0.12rem 0.2rem rgba(80, 40, 20, 0.12);
	}

	.ms-scallops i:nth-child(2n) {
		background: #fff7ec;
	}

	.ms-bunting {
		position: absolute;
		top: 3.05rem;
		left: 3%;
		right: 3%;
		display: flex;
		justify-content: space-between;
		z-index: 5;
		pointer-events: none;
	}

	.ms-bunting::before {
		content: '';
		position: absolute;
		left: -1%;
		right: -1%;
		top: -0.1rem;
		height: 2px;
		background: #b98a5a;
	}

	.ms-bunting i {
		position: relative;
		width: 1.05rem;
		height: 1.15rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: 50% 0;
		animation: pos-bunting-sway 2.8s ease-in-out infinite;
	}

	.ms-bunting i:nth-child(2n) {
		background: #5aa9e6;
		animation-delay: -0.5s;
	}

	.ms-bunting i:nth-child(3n) {
		background: #6aa84f;
		animation-delay: -1.1s;
	}

	.ms-bunting i:nth-child(4n) {
		background: #9b7ed9;
		animation-delay: -1.7s;
	}

	.ms-post {
		position: absolute;
		top: 3rem;
		bottom: 0;
		width: 0.62rem;
		z-index: 2;
		background: linear-gradient(90deg, #c58a4d, #a86d34);
		border-radius: 0 0 0.3rem 0.3rem;
	}

	.ms-post-l {
		left: 0.7rem;
	}

	.ms-post-r {
		right: 0.7rem;
	}

	.ms-bunny {
		top: 4.75rem;
		left: 1.65rem;
		width: 3.9rem;
		height: 3.9rem;
	}

	.ms-crates {
		position: absolute;
		top: 4.95rem;
		right: 1.65rem;
		display: flex;
		align-items: flex-end;
		gap: 0.45rem;
		z-index: 3;
		pointer-events: none;
	}

	.ms-crate {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.16rem;
		width: 3rem;
		height: 3.3rem;
		padding: 0.28rem 0.22rem;
		border-radius: 0.4rem 0.4rem 0.55rem 0.55rem;
		background: repeating-linear-gradient(0deg, #cf9552 0 0.5rem, #a86d34 0.5rem 0.62rem);
		box-shadow: 0 0.25rem 0.4rem rgba(80, 45, 15, 0.22);
	}

	.ms-crate-2 {
		width: 2.6rem;
		height: 2.7rem;
	}

	.ms-crate i {
		display: block;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffd9a0, #f5a623 65%, #d98a1f);
	}

	.ms-crate-2 i {
		background: radial-gradient(circle at 35% 30%, #ffd0d0, #e4574f 65%, #b93a34);
	}

	.ms-counter {
		position: relative;
		z-index: 3;
		max-width: 36rem;
		margin: 3.6rem auto 0;
		padding: 0.5rem 0.65rem 1.1rem;
		border-radius: 0.8rem 0.8rem 1rem 1rem;
		background: linear-gradient(180deg, #d9a363, #b97c42 34%, #a56a34 100%);
		box-shadow:
			0 0.45rem 0 #8a5726,
			0 0.7rem 1rem rgba(80, 45, 15, 0.22);
	}

	.ms-counter::after {
		content: '';
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		bottom: 0.34rem;
		height: 0.45rem;
		border-radius: 999px;
		background: rgba(90, 52, 20, 0.28);
	}

	.ms-tray {
		position: relative;
		padding: 0.32rem 0.55rem 0.12rem;
		border-radius: 0.85rem;
		border: 2px solid #a86d34;
		background: linear-gradient(180deg, #e2b376, #c98f4d);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.4),
			0 0.25rem 0.4rem rgba(80, 45, 15, 0.2);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.ms-tray.glow {
		border-color: #f5a623;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.4),
			0 0 0 0.22rem rgba(245, 166, 35, 0.6),
			0 0 1.5rem 0.35rem rgba(245, 166, 35, 0.55);
	}

	.ms-fruit {
		border-radius: 0.9rem 0.9rem 0.6rem 0.6rem;
		background: linear-gradient(180deg, #fffaf0, #f7e6c8);
		box-shadow: inset 0 0.12rem 0.25rem rgba(120, 80, 35, 0.16);
	}

	/* ── C — Bunny's fruit row (vr-) ───────────────────────────────────────── */
	.vr-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 24%,
			#d4efc0 46%,
			#a9d888 66%,
			#8fc46e 100%
		);
		padding: 0.4rem 0.65rem 0.85rem;
	}

	.vr-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.vr-sun {
		position: absolute;
		top: 0.55rem;
		right: 2.1rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: pos-sun-pulse 3.6s ease-in-out infinite;
	}

	.vr-cloud {
		position: absolute;
		top: 1.35rem;
		left: 38%;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: pos-cloud-drift 12s ease-in-out infinite alternate;
	}

	.vr-butterfly-1 {
		top: 2.1rem;
		left: 31%;
	}

	.vr-butterfly-2 {
		top: 1.1rem;
		left: 55%;
		animation-delay: -1.2s;
		animation-duration: 3.3s;
	}

	.vr-trellis {
		position: absolute;
		top: 0.3rem;
		left: 0.3rem;
		right: 0.3rem;
		height: 5.3rem;
		z-index: 1;
		pointer-events: none;
	}

	.vr-cross {
		position: absolute;
		left: 0.2rem;
		right: 0.2rem;
		height: 0.3rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #cf9552, #b07436);
		box-shadow: 0 0.1rem 0 rgba(120, 76, 32, 0.35);
	}

	.vr-cross-top {
		top: 0.85rem;
	}

	.vr-cross-bottom {
		top: 4.8rem;
	}

	.vr-lattice {
		position: absolute;
		top: 1.1rem;
		height: 4rem;
		width: 0.28rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #cf9552, #b07436);
		box-shadow: 0.08rem 0 0 rgba(120, 76, 32, 0.28);
	}

	.vr-lattice-1 {
		left: 28%;
		transform: rotate(24deg);
	}

	.vr-lattice-2 {
		left: 50%;
		transform: rotate(-24deg);
	}

	.vr-lattice-3 {
		left: 72%;
		transform: rotate(24deg);
	}

	.vr-post {
		position: absolute;
		top: 0.3rem;
		bottom: 0.7rem;
		width: 0.5rem;
		z-index: 2;
		background: linear-gradient(90deg, #cf9552, #a86d34);
		border-radius: 0.25rem;
		box-shadow: 0 0.15rem 0.3rem rgba(80, 45, 15, 0.2);
	}

	.vr-post-l {
		left: 0.35rem;
	}

	.vr-post-r {
		right: 0.35rem;
	}

	.vr-top {
		position: relative;
		height: 5.35rem;
		z-index: 3;
	}

	.vr-bunny {
		top: 0.15rem;
		left: 1.2rem;
		width: 4.6rem;
		height: 4.6rem;
	}

	.vr-leaf {
		position: absolute;
		z-index: 4;
		width: 1.1rem;
		height: 0.6rem;
		border-radius: 999px 0 999px 0;
		background: #5da85f;
		transform-origin: left center;
		animation: pos-leaf-sway 3.2s ease-in-out infinite;
		pointer-events: none;
	}

	.vr-leaf-1 {
		top: 0.55rem;
		left: 27%;
	}

	.vr-leaf-2 {
		top: 4.55rem;
		left: 46%;
		background: #6bb86c;
		animation-delay: -1.1s;
	}

	.vr-leaf-3 {
		top: 0.9rem;
		right: 23%;
		background: #6bb86c;
		animation-delay: -0.6s;
	}

	.vr-row {
		position: relative;
		z-index: 3;
		margin-top: 0.3rem;
	}

	.vr-baskets {
		position: relative;
		padding-top: 0.8rem;
	}

	.vr-beam {
		position: absolute;
		top: 0;
		left: -0.3rem;
		right: -0.3rem;
		height: 0.62rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow:
			0 0.18rem 0 #8a5726,
			0 0.3rem 0.45rem rgba(80, 45, 15, 0.2);
	}

	.vr-fruits {
		max-width: 34rem;
		margin: 0 auto;
	}

	.vr-fruit {
		border-radius: 0.95rem 0.95rem 1.7rem 1.7rem;
		border: 2px solid #b07436;
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.2) 0 3px, transparent 3px 8px),
			linear-gradient(180deg, #f6dfbc 0%, #e5b87d 46%, #c88d4c 100%);
		box-shadow:
			inset 0 0.2rem 0.35rem rgba(255, 244, 225, 0.6),
			0 0.25rem 0.45rem rgba(80, 45, 15, 0.2);
	}

	.vr-fruit::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.74rem;
		width: 2px;
		height: 0.74rem;
		background: #9a6a3a;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.vr-fruit .pos-fruit-art {
		width: 88%;
		height: 86%;
	}

	.vr-fruit.good,
	.vr-fruit.wrong {
		border-color: transparent;
	}

	.vr-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.6rem;
		z-index: 4;
		pointer-events: none;
	}

	.vr-bloom-1 {
		left: 1.1rem;
		bottom: 0.35rem;
	}

	.vr-bloom-2 {
		right: 1.1rem;
		bottom: 0.35rem;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.pos-win-art {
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

	.pos-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.pos-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pos-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.pos-win-stars span:nth-child(2) {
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

		.pos-prompt {
			font-size: 1.32rem;
		}

		.pos-helper {
			font-size: 0.84rem;
		}

		.pos-stage {
			border-radius: 1.15rem;
		}

		.pos-fruit {
			border-radius: 0.75rem;
		}

		.pos-label {
			font-size: 0.6rem;
			padding: 0.12rem 0.36rem;
		}

		.pos-arrow {
			min-width: 1.4rem;
			height: 1.4rem;
			font-size: 0.82rem;
		}

		.pr-stage {
			padding: 0.3rem 0.45rem 0.6rem;
		}

		.pr-bunny {
			top: 0.9rem;
			left: 0.55rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.pr-hamper {
			top: 1.45rem;
			right: 0.7rem;
			width: 4.1rem;
			height: 3.5rem;
		}

		.pr-hamper-handle {
			width: 2.1rem;
			height: 1.9rem;
			border-width: 0.26rem;
		}

		.pr-hamper-cloth {
			top: 1.05rem;
			height: 0.7rem;
		}

		.pr-hamper-body {
			top: 1.5rem;
		}

		.pr-sun {
			top: 0.65rem;
			right: 26%;
			width: 2.4rem;
			height: 2.4rem;
		}

		.pr-cloud-1 {
			top: 1rem;
			left: 23%;
			width: 3.1rem;
			height: 0.9rem;
		}

		.pr-cloud-2 {
			top: 2.1rem;
			left: 43%;
			width: 2.3rem;
			height: 0.7rem;
		}

		.pr-butterfly-1 {
			top: 1.5rem;
			left: 43%;
		}

		.pr-butterfly-2 {
			top: 2.5rem;
			left: 62%;
		}

		.pr-grass {
			top: 4.3rem;
		}

		.pr-hill-1 {
			top: 2.3rem;
			height: 3.1rem;
		}

		.pr-hill-2 {
			top: 2rem;
			height: 3.4rem;
		}

		.pr-blanket {
			margin: 5.35rem 0.3rem 0;
			padding: 0.35rem 0.3rem 0.25rem;
			border-radius: 0.95rem;
		}

		.pr-platter {
			padding: 0.32rem 0.35rem 0.1rem;
		}

		.pr-flower-3 {
			top: 4.65rem;
			right: 34%;
		}

		.pr-flower,
		.vr-bloom {
			width: 0.7rem;
			height: 0.7rem;
			box-shadow:
				0.36rem 0 0 -0.11rem #ffffff,
				-0.36rem 0 0 -0.11rem #ffffff,
				0 0.36rem 0 -0.11rem #ffffff,
				0 -0.36rem 0 -0.11rem #ffffff;
		}

		.ms-stage {
			padding: 4.7rem 0.45rem 0.8rem;
		}

		.ms-awning {
			height: 2.75rem;
		}

		.ms-awning-top {
			height: 1.95rem;
			background: repeating-linear-gradient(90deg, #e4574f 0 1.5rem, #fff7ec 1.5rem 3rem);
		}

		.ms-scallops {
			height: 0.8rem;
		}

		.ms-scallops i {
			height: 0.8rem;
		}

		.ms-bunting {
			top: 2.75rem;
			left: 6%;
			right: 6%;
		}

		.ms-bunting i {
			width: 0.8rem;
			height: 0.9rem;
		}

		.ms-post {
			top: 2.7rem;
			width: 0.5rem;
		}

		.ms-post-l {
			left: 0.45rem;
		}

		.ms-post-r {
			right: 0.45rem;
		}

		.ms-sun {
			top: 2.9rem;
			right: 25%;
			width: 1.6rem;
			height: 1.6rem;
		}

		.ms-bunny {
			top: 4.65rem;
			left: 0.85rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.ms-crates {
			top: 5.15rem;
			right: 1.2rem;
			gap: 0.3rem;
		}

		.ms-crate {
			width: 2.35rem;
			height: 2.75rem;
			padding: 0.22rem 0.18rem;
		}

		.ms-crate-2 {
			width: 2.05rem;
			height: 2.3rem;
		}

		.ms-crate i {
			width: 0.45rem;
			height: 0.45rem;
		}

		.ms-counter {
			margin-top: 3.75rem;
			padding: 0.4rem 0.4rem 0.95rem;
		}

		.ms-tray {
			padding: 0.26rem 0.32rem 0.1rem;
		}

		.vr-stage {
			padding: 0.3rem 0.45rem 0.75rem;
		}

		.vr-top {
			height: 4.45rem;
		}

		.vr-bunny {
			top: 0.25rem;
			left: 0.5rem;
			width: 3.5rem;
			height: 3.5rem;
		}

		.vr-sun {
			top: 0.5rem;
			right: 1.15rem;
			width: 2.15rem;
			height: 2.15rem;
		}

		.vr-cloud {
			top: 1.2rem;
			left: 36%;
			width: 2.6rem;
			height: 0.78rem;
		}

		.vr-butterfly-1 {
			top: 2.4rem;
			left: 37%;
		}

		.vr-butterfly-2 {
			top: 1.2rem;
			left: 63%;
		}

		.vr-trellis {
			height: 4.4rem;
		}

		.vr-cross-top {
			top: 0.7rem;
		}

		.vr-cross-bottom {
			top: 3.95rem;
		}

		.vr-lattice {
			top: 0.95rem;
			height: 3.3rem;
			width: 0.24rem;
		}

		.vr-leaf {
			width: 0.9rem;
			height: 0.5rem;
		}

		.vr-leaf-1 {
			top: 0.5rem;
			left: 32%;
		}

		.vr-leaf-2 {
			top: 3.65rem;
			left: 48%;
		}

		.vr-leaf-3 {
			top: 0.8rem;
			right: 27%;
		}

		.vr-baskets {
			padding-top: 0.72rem;
		}

		.vr-fruit {
			border-radius: 0.7rem 0.7rem 1.3rem 1.3rem;
		}

		.vr-fruit::before {
			top: -0.66rem;
			height: 0.66rem;
		}

		.pos-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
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
		.proto-shell :global(.idle-bob-btn),
		.pr-sun,
		.pr-cloud,
		.pr-butterfly,
		.pr-bunny.hop,
		.ms-sun,
		.ms-bunting i,
		.ms-bunny.hop,
		.vr-sun,
		.vr-cloud,
		.vr-butterfly,
		.vr-leaf,
		.vr-bunny.hop,
		.pos-fruit.good,
		.pos-fruit.wrong,
		.pos-arrow,
		.pos-label,
		.pos-burst,
		.pos-spark,
		.pos-win-art,
		.pos-win-cue :global(svg) {
			animation: none !important;
		}

		.pos-burst {
			display: none !important;
		}

		.pos-fruit.good,
		.pos-fruit.wrong,
		.pr-bunny.hop,
		.ms-bunny.hop,
		.vr-bunny.hop {
			transform: none !important;
		}
	}
</style>
