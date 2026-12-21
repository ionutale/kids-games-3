<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Above and below redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared FruitArt (approved
	 * realistic fruit.* stickers), BunnyFace (face.happy) and Confetti:
	 *   A Orchard tree ladder (tl-) — tap the fruit on the orchard ladder.
	 *   B Bunny's market lift (lf-) — call the lift floor in the named place.
	 *   C Bunny's fruit crane (cr-) — move the basket ▲▼ and press Pick.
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
		type AboveBelowDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/above-below-prototype.js';
	import { ABOVE_ROUNDS, MAX_ABOVE_LEVEL, type VerticalSpot } from '#lib/above-below.js';
	import type { FruitId } from '#lib/count-fruit.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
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
	const SCALLOPS = Array.from({ length: 6 }, (_, i) => i);
	const BULBS = Array.from({ length: 4 }, (_, i) => i);
	const CANOPY = Array.from({ length: 3 }, (_, i) => i);
	const TREE_APPLES = Array.from({ length: 3 }, (_, i) => i);
	const RUNGS = Array.from({ length: 4 }, (_, i) => i);

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/above-below', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<number | null>(null);
	let wrongIndex = $state<number | null>(null);
	let misses = $state(0);
	let cursor = $state(1);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	function placeWord(ask: VerticalSpot): string {
		return words(`above_${ask}`);
	}

	const promptText = $derived(m.above_prompt({ place: placeWord(current.ask) }));
	const hintText = $derived(m.above_hint());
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

	function start(): void {
		clearTimers();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		wrongIndex = null;
		misses = 0;
		cursor = 1;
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
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongIndex = null;
				cursor = 1;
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
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongIndex = null;
			});
		}
	}

	function moveCursor(delta: number): void {
		if (!alive || done || feedback !== null) return;
		cursor = Math.min(2, Math.max(0, cursor + delta));
	}

	function grab(): void {
		if (!alive || done || feedback !== null) return;
		answer(cursor);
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
	function boardSummary(b: AboveBelowDemoBoard): string {
		return `Board ${b.id} Level ${b.level} · ${b.items.join('/')} · ${b.ask} → #${b.answerIndex + 1}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		summary: done
			? '—'
			: `${current.ask} · ${current.items.join('/')} → #${current.answerIndex + 1}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice: done
			? '—'
			: correct && picked !== null
				? `Picked #${picked + 1} ✓`
				: wrongActive && picked !== null
					? `Picked #${picked + 1} · not ${current.ask}`
					: iteration === 'C'
						? `Basket on #${cursor + 1}`
						: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="ab-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="ab-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet marks(extra: string)}
	<span class="ab-arrow" data-arrow={SPOT_ARROW[current.ask]} aria-hidden="true">
		{SPOT_ARROW[current.ask]}
	</span>
	<span class="ab-label" data-ask={current.ask}>{placeWord(current.ask)}</span>
	{@render sparks(extra)}
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done ab-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="ab-win-art" aria-hidden="true">
			<span class="ab-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="ab-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p>{m.cheer()}</p>
		<div class="ab-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Above and below redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Above and below — mechanics</h1>
		<p>
			Learning goal: <strong>{m.above_desc()}</strong> Existing shape: three fruits stacked top to
			bottom with a localized prompt <code>above_prompt</code> (<strong class="proto-prompt">
				“{promptText}”
			</strong>) built from the place words <code>above_above</code>/<code>above_below</code>/<code>
				above_between
			</code>, plus the hint <code>above_hint</code> (<strong class="proto-hint">
				“{hintText}”
			</strong>).
			<code>ABOVE_LEVELS</code> sets each level's allowed <code>asks</code> and fruit pool
			<code>fruits</code>; <code>pickRounds</code> deals <code>ABOVE_ROUNDS</code> ({ABOVE_ROUNDS})
			rounds of three distinct fruits and <code>indexFor</code> maps above → top (#1), between →
			middle (#2), below → bottom (#3), up to <code>MAX_ABOVE_LEVEL</code> ({MAX_ABOVE_LEVEL}). This
			round prototypes three genuinely different mechanics over the same four demo boards mirroring
			the level ladder (levels 1, 4, 7, 10), each a seeded round from <code>pickRounds</code>
			validated against <code>ABOVE_LEVELS</code>/<code>pickRounds</code>/<code>indexFor</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Orchard tree ladder</strong>
			— a sunny orchard with sky, sun, clouds, hills, grass, a leafy apple tree and a wooden ladder, flowers,
			butterflies and the shared Bunny as picker; the three fruits sit on the ladder planks. Tap the named
			fruit: a honey ring closes round it with an arrow badge (above ↑, below ↓, between ↕), a honey label
			beside it shows the localized place word, the fruit hops, 6 sparks fly and Bunny hops.
			<strong>B Bunny's market lift</strong>
			— a cosy market hall with a teal striped awning, pulley, cables, a wooden lift shaft and three shelf
			floors, with the shared Bunny as lift attendant and a brass lamp. Call the floor whose fruit is
			in the named place: the floor glows honey, the lamp lights, then the honey ring, arrow badge, localized
			label, 6 sparks and Bunny hop follow.
			<strong>C Bunny's fruit crane</strong>
			— a toy claw crane in Bunny's playroom with fairy bulbs, a glass cabinet, a rail and a honey basket.
			Move the basket ▲/▼ to the named place, then press Pick to grab that fruit: the honey basket and
			ring lock on, with the arrow badge, localized label, 6 sparks and Bunny hop. Every right answer
			gives localized <code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>) and
			<code>playSfx('correct')</code>, 6 sparks, a 1040 ms honey-pip hold (the hold pip waits empty,
			then fills, and the board advances when the hold ends); every wrong answer gives localized
			<code>tryAgain</code> “{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and
			a 900 ms lock (no fail state, misses counted). The 4th-board win card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and localized
			Play again. Shared art only: <code>FruitArt</code> (the 10 approved realistic
			<code>fruit.*</code> stickers), <code>BunnyFace</code> (<code>face.happy</code>) and
			<code>Confetti</code> — existing shared components and art keys, no new art keys or messages in
			this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Above and below mechanics">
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
				<h2 class="proto-title">{m.above_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips ab-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip ab-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="ab-prompt">{promptText}</p>
				<p class="ab-hint">{hintText}</p>
				<p class="ab-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Orchard tree ladder ──────────────────────────────── -->
				<div
					class="ab-stage tl-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-ask={current.ask}
					data-answer={current.answerIndex}
					data-items={current.items.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="tl-scene" aria-hidden="true">
							<span class="tl-sun"></span>
							<span class="tl-cloud tl-cloud-1"></span>
							<span class="tl-cloud tl-cloud-2"></span>
							<span class="tl-hill tl-hill-1"></span>
							<span class="tl-hill tl-hill-2"></span>
							<span class="tl-grass"></span>
							<span class="tl-butterfly tl-butterfly-1"></span>
							<span class="tl-butterfly tl-butterfly-2"></span>
						</div>
						<div class="tl-tree" aria-hidden="true">
							<span class="tl-trunk"></span>
							<span class="tl-canopy">
								{#each CANOPY as blob (blob)}<i class="tl-leaf-blob"></i>{/each}
								{#each TREE_APPLES as apple (apple)}<b class="tl-tree-apple"></b>{/each}
							</span>
						</div>
						<div class="tl-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<span class="tl-flower tl-flower-1" aria-hidden="true"></span>
						<span class="tl-flower tl-flower-2" aria-hidden="true"></span>
						<span class="tl-flower tl-flower-3" aria-hidden="true"></span>
						<div class="tl-ladder">
							<div class="tl-ladder-box">
								<div class="tl-frame" aria-hidden="true">
									<span class="tl-rail tl-rail-l"></span>
									<span class="tl-rail tl-rail-r"></span>
									{#each RUNGS as rung (rung)}
										<span class="tl-rung" style={`--rung:${rung}`}></span>
									{/each}
								</div>
								<div class="ab-stack tl-stack" role="group" aria-label={promptText}>
									{#each current.items as fruit, index (index)}
										{@const chosen = correct && index === current.answerIndex}
										<button
											type="button"
											class="ab-opt tl-opt"
											class:good={chosen}
											class:wrong={wrongActive && index === wrongIndex}
											data-index={index}
											data-ask={current.ask}
											disabled={feedback !== null}
											aria-label={fruit}
											onclick={() => answer(index)}
										>
											<span class="ab-fruit-art">
												<FruitArt {fruit} happy={chosen} i={index} />
											</span>
											{#if chosen}
												{@render marks('tl-burst')}
											{/if}
										</button>
									{/each}
								</div>
							</div>
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Bunny's market lift ──────────────────────────────── -->
				<div
					class="ab-stage lf-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-ask={current.ask}
					data-answer={current.answerIndex}
					data-items={current.items.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="lf-scene" aria-hidden="true">
							<span class="lf-awning">
								<span class="lf-awning-top"></span>
								<span class="lf-scallops">
									{#each SCALLOPS as scallop (scallop)}<i class="lf-scallop"></i>{/each}
								</span>
							</span>
						</div>
						<div class="lf-top">
							<div class="lf-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<span class="lf-lamp" class:glow={correct} aria-hidden="true"></span>
						</div>
						<div class="lf-lift">
							<span class="lf-pulley" aria-hidden="true"></span>
							<span class="lf-cable lf-cable-1" aria-hidden="true"></span>
							<span class="lf-cable lf-cable-2" aria-hidden="true"></span>
							<span class="lf-shaft" aria-hidden="true"></span>
							<span class="lf-post lf-post-l" aria-hidden="true"></span>
							<span class="lf-post lf-post-r" aria-hidden="true"></span>
							<div class="ab-stack lf-floors" role="group" aria-label={promptText}>
								{#each current.items as fruit, index (index)}
									{@const chosen = correct && index === current.answerIndex}
									<button
										type="button"
										class="ab-opt lf-opt"
										class:good={chosen}
										class:wrong={wrongActive && index === wrongIndex}
										data-index={index}
										data-ask={current.ask}
										disabled={feedback !== null}
										aria-label={fruit}
										onclick={() => answer(index)}
									>
										<span class="lf-pin" aria-hidden="true"></span>
										<span class="ab-fruit-art">
											<FruitArt {fruit} happy={chosen} i={index} />
										</span>
										{#if chosen}
											{@render marks('lf-burst')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Bunny's fruit crane ──────────────────────────────── -->
				<div
					class="ab-stage cr-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-ask={current.ask}
					data-answer={current.answerIndex}
					data-items={current.items.join(',')}
					data-cursor={cursor}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="cr-scene" aria-hidden="true">
							<span class="cr-valance">
								{#each SCALLOPS as scallop (scallop)}<i class="cr-scallop"></i>{/each}
							</span>
						</div>
						<div class="cr-top">
							<div class="cr-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<span class="cr-bulbs" aria-hidden="true">
								{#each BULBS as bulb (bulb)}
									<i class="cr-bulb" style={`--bd:${bulb * 320}ms`}></i>
								{/each}
							</span>
						</div>
						<div class="cr-cabinet" style={`--cursor:${cursor}`}>
							<span class="cr-rail" aria-hidden="true"></span>
							<span class="cr-cable" aria-hidden="true"></span>
							<div class="cr-window">
								<span
									class="cr-claw"
									class:good={correct}
									class:wrong={wrongActive}
									aria-hidden="true"
								></span>
								<div class="ab-stack cr-slots" role="group" aria-label={promptText}>
									{#each current.items as fruit, index (index)}
										{@const chosen = correct && index === current.answerIndex}
										{@const targeted = feedback === null && cursor === index}
										<div
											class="cr-slot"
											class:good={chosen}
											class:wrong={wrongActive && index === wrongIndex}
											class:targeted
											data-index={index}
											data-ask={current.ask}
											aria-label={fruit}
										>
											<span class="ab-fruit-art">
												<FruitArt {fruit} happy={chosen} i={index} />
											</span>
											{#if chosen}
												{@render marks('cr-burst')}
											{/if}
										</div>
									{/each}
								</div>
							</div>
						</div>
						<div class="cr-controls">
							<button
								class="cr-btn cr-up"
								type="button"
								aria-label="Move basket up"
								disabled={feedback !== null || cursor === 0}
								onclick={() => moveCursor(-1)}
							>
								▲
							</button>
							<button
								class="cr-btn cr-grab"
								type="button"
								aria-label="Pick the fruit in the basket"
								disabled={feedback !== null}
								onclick={grab}
							>
								Pick
							</button>
							<button
								class="cr-btn cr-down"
								type="button"
								aria-label="Move basket down"
								disabled={feedback !== null || cursor === 2}
								onclick={() => moveCursor(1)}
							>
								▼
							</button>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback ab-feedback"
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
					<dt>Prompt</dt>
					<dd data-state="summary">{statePanel.summary}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Above and below">
		<h2>
			Shared art reused
			<small>
				10 approved realistic <code>fruit.*</code> stickers: 8 feed the level stacks and the apple +
				watermelon pair stars on the win card; <code>FruitArt</code> renders every board and the
				shared <code>BunnyFace</code>
				(<code>face.happy</code>) is orchard picker, lift attendant and crane operator — no new art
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
		min-height: 3.3rem;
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

	.ab-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.ab-pips .ab-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.ab-pips .ab-pip.full {
		transform: scale(1.12);
	}

	.ab-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.ab-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.ab-helper {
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

	.ab-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.ab-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	.ab-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared stage + feedback pieces ────────────────────────────────────── */
	.ab-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.ab-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.ab-stack {
		display: flex;
		flex-direction: column;
	}

	.ab-opt {
		position: relative;
		color: inherit;
		font: inherit;
		cursor: pointer;
		overflow: visible;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
		-webkit-tap-highlight-color: transparent;
	}

	.ab-opt:disabled {
		cursor: default;
	}

	.ab-opt.good {
		z-index: 5;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: ab-fruit-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ab-opt.wrong {
		z-index: 5;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: ab-wobble 420ms ease-in-out 1;
	}

	.ab-fruit-art {
		display: block;
		pointer-events: none;
	}

	.ab-fruit-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ab-arrow {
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
		animation: ab-arrow-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ab-label {
		position: absolute;
		top: 50%;
		z-index: 6;
		transform: translateY(-50%);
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
		animation: ab-label-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ab-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.ab-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: ab-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.ab-spark:nth-child(2n) {
		background: #ffd166;
	}

	.ab-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes ab-fruit-hop {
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

	@keyframes ab-wobble {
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

	@keyframes ab-arrow-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes ab-label-pop {
		from {
			opacity: 0;
			transform: translateY(-50%) scale(0.65);
		}
		to {
			opacity: 1;
			transform: translateY(-50%) scale(1);
		}
	}

	@keyframes ab-spark-fly {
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

	@keyframes ab-bunny-hop {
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
	@keyframes ab-sun-pulse {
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

	@keyframes ab-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes ab-butterfly-flutter {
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

	@keyframes ab-leaf-sway {
		0%,
		100% {
			transform: rotate(-2.4deg);
		}
		50% {
			transform: rotate(2.8deg);
		}
	}

	@keyframes ab-pulley-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes ab-lamp-pulse {
		0%,
		100% {
			transform: scale(1);
			filter: brightness(1);
		}
		50% {
			transform: scale(1.06);
			filter: brightness(1.12);
		}
	}

	@keyframes ab-bulb-twinkle {
		0%,
		100% {
			opacity: 0.6;
			transform: scale(0.92);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	@keyframes ab-claw-sway {
		0%,
		100% {
			transform: translateX(-0.08rem);
		}
		50% {
			transform: translateX(0.08rem);
		}
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.tl-bunny,
	.lf-bunny,
	.cr-bunny {
		position: absolute;
		z-index: 3;
	}

	.tl-bunny :global(svg),
	.lf-bunny :global(svg),
	.cr-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tl-bunny.hop,
	.lf-bunny.hop,
	.cr-bunny.hop {
		animation: ab-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── A — Orchard tree ladder (tl-) ─────────────────────────────────────── */
	.tl-stage {
		background: linear-gradient(
			180deg,
			#b9e0fb 0%,
			#dff1ff 22%,
			#d4ecff 36%,
			#c6e6fb 52%,
			#8fc46e 53%,
			#79b25a 100%
		);
		padding: 0.5rem 0.6rem 0.9rem;
	}

	.tl-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.tl-sun {
		position: absolute;
		top: 0.6rem;
		right: 27%;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: ab-sun-pulse 3.6s ease-in-out infinite;
	}

	.tl-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.3rem 0.35rem 0 -0.2rem #ffffff,
			-1.1rem 0.35rem 0 -0.3rem #ffffff;
		animation: ab-cloud-drift 11s ease-in-out infinite alternate;
	}

	.tl-cloud-1 {
		top: 1.1rem;
		left: 21%;
	}

	.tl-cloud-2 {
		top: 2.4rem;
		left: 47%;
		width: 3rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.tl-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.tl-hill-1 {
		top: 2.7rem;
		left: -8%;
		width: 62%;
		height: 3.9rem;
		background: #b4dd8c;
	}

	.tl-hill-2 {
		top: 2.3rem;
		right: -10%;
		width: 68%;
		height: 4.3rem;
		background: #9fd175;
	}

	.tl-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.2rem;
		bottom: 0;
		background: linear-gradient(#8fc46e, #79b25a);
	}

	.tl-tree {
		position: absolute;
		top: 0.8rem;
		right: 0.4rem;
		width: 8.6rem;
		height: 10.6rem;
		z-index: 1;
		pointer-events: none;
	}

	.tl-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 2.4rem;
		height: 6.4rem;
		transform: translateX(-50%);
		border-radius: 0.4rem;
		background: linear-gradient(90deg, #a86d34, #cf9552 45%, #a86d34);
		box-shadow: inset 0.2rem 0 0 rgba(255, 238, 210, 0.25);
	}

	.tl-canopy {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 5.3rem;
	}

	.tl-leaf-blob {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #7fc46a, #5da85f 62%, #478a4b);
		box-shadow: inset -0.2rem -0.25rem 0 rgba(40, 90, 45, 0.2);
		transform-origin: 50% 80%;
		animation: ab-leaf-sway 3.4s ease-in-out infinite;
	}

	.tl-leaf-blob:nth-of-type(1) {
		left: 0.2rem;
		top: 1.1rem;
		width: 4.2rem;
		height: 3.8rem;
	}

	.tl-leaf-blob:nth-of-type(2) {
		right: 0.1rem;
		top: 0.9rem;
		width: 4.4rem;
		height: 4rem;
		animation-delay: -0.8s;
	}

	.tl-leaf-blob:nth-of-type(3) {
		left: 50%;
		top: 0.1rem;
		width: 4.8rem;
		height: 4.4rem;
		margin-left: -2.4rem;
		background: radial-gradient(circle at 35% 30%, #8fd07a, #66b266 62%, #4f9752);
		animation-delay: -1.6s;
	}

	.tl-tree-apple {
		position: absolute;
		width: 0.78rem;
		height: 0.78rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ff8a7a, #e4574f 60%, #b93a34);
		box-shadow: 0 0.08rem 0.14rem rgba(60, 20, 10, 0.28);
	}

	.tl-canopy b:nth-of-type(1) {
		left: 1.7rem;
		top: 2.6rem;
	}

	.tl-canopy b:nth-of-type(2) {
		right: 2rem;
		top: 1.9rem;
	}

	.tl-canopy b:nth-of-type(3) {
		left: 4.1rem;
		top: 1.4rem;
	}

	.tl-bunny {
		top: 1.05rem;
		left: 1.2rem;
		width: 4.4rem;
		height: 4.4rem;
	}

	.tl-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: ab-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.tl-butterfly-1 {
		top: 1.6rem;
		left: 34%;
	}

	.tl-butterfly-2 {
		top: 3rem;
		left: 55%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.tl-butterfly::before,
	.tl-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.tl-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.tl-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.tl-flower {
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

	.tl-flower-1 {
		left: 0.6rem;
		bottom: 0.5rem;
	}

	.tl-flower-2 {
		right: 0.7rem;
		bottom: 0.55rem;
	}

	.tl-flower-3 {
		top: 5.2rem;
		right: 29%;
	}

	.tl-ladder {
		position: relative;
		z-index: 3;
		max-width: 27rem;
		margin: 6.5rem auto 0;
		padding-right: 5.9rem;
	}

	.tl-ladder-box {
		position: relative;
		padding: 0.6rem 0.55rem 0.6rem 0.7rem;
	}

	.tl-frame {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.tl-rail {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 0.62rem;
		border-radius: 0.35rem;
		background: linear-gradient(90deg, #cf9552, #a86d34);
		box-shadow:
			0 0.2rem 0.35rem rgba(80, 45, 15, 0.22),
			inset 0.12rem 0 0 rgba(255, 238, 210, 0.35);
	}

	.tl-rail-l {
		left: 0;
	}

	.tl-rail-r {
		right: 0;
	}

	.tl-rung {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: calc(14% + var(--rung) * 24%);
		height: 0.34rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.12rem 0 rgba(120, 76, 32, 0.3);
	}

	.tl-stack {
		position: relative;
		z-index: 2;
		gap: 0.7rem;
	}

	.tl-opt {
		display: grid;
		place-items: center;
		width: 100%;
		height: 4.7rem;
		padding: 0;
		border: 2px solid #a86d34;
		border-radius: 0.85rem;
		background: linear-gradient(180deg, #e6b97c, #c98f4d);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.45),
			0 0.24rem 0 #8a5726,
			0 0.35rem 0.5rem rgba(80, 45, 15, 0.18);
	}

	.tl-opt::before {
		content: '';
		position: absolute;
		left: 0.7rem;
		right: 0.7rem;
		top: 50%;
		height: 1.5rem;
		transform: translateY(-50%);
		border-radius: 0.4rem;
		background: repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.1) 0 2px, transparent 2px 7px);
		pointer-events: none;
	}

	.tl-opt .ab-fruit-art {
		position: relative;
		z-index: 1;
		width: 3.8rem;
		height: 3.8rem;
	}

	.tl-opt .ab-label {
		left: calc(100% + 0.5rem);
	}

	/* ── B — Bunny's market lift (lf-) ─────────────────────────────────────── */
	.lf-stage {
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.22) 0 2.2rem,
				transparent 2.2rem 4.4rem
			),
			linear-gradient(180deg, #fdeacb 0%, #f8d8a9 42%, #e9b77c 100%);
		padding: 0.5rem 0.6rem 0.9rem;
	}

	.lf-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.lf-awning {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 2.6rem;
		z-index: 4;
	}

	.lf-awning-top {
		display: block;
		height: 1.9rem;
		background: repeating-linear-gradient(90deg, #3f8f8a 0 2rem, #fff7ec 2rem 4rem);
		border-bottom: 0.14rem solid rgba(30, 70, 70, 0.2);
		box-shadow: 0 0.22rem 0.45rem rgba(80, 50, 20, 0.16);
	}

	.lf-scallops {
		display: flex;
		height: 0.8rem;
	}

	.lf-scallop {
		flex: 1;
		height: 0.8rem;
		border-radius: 0 0 999px 999px;
		background: #3f8f8a;
		box-shadow: 0 0.1rem 0.18rem rgba(80, 50, 20, 0.12);
	}

	.lf-scallop:nth-child(2n) {
		background: #fff7ec;
	}

	.lf-top {
		position: relative;
		z-index: 3;
		height: 5.2rem;
	}

	.lf-bunny {
		top: 2.7rem;
		left: 0.85rem;
		width: 3.7rem;
		height: 3.7rem;
	}

	.lf-lamp {
		position: absolute;
		top: 2.75rem;
		right: 1.2rem;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 50%;
		border: 0.24rem solid #b07436;
		background: radial-gradient(circle at 38% 32%, #fff6c9, #ffd24a 55%, #e2a11e);
		box-shadow: 0 0 1.1rem rgba(255, 210, 74, 0.55);
		animation: ab-lamp-pulse 3.2s ease-in-out infinite;
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.lf-lamp.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.45),
			0 0 1.8rem 0.4rem rgba(245, 166, 35, 0.75);
	}

	.lf-lift {
		position: relative;
		z-index: 2;
		max-width: 22.5rem;
		margin: 0 auto;
		padding-top: 1.05rem;
	}

	.lf-pulley {
		position: absolute;
		top: 0;
		left: 50%;
		width: 1.75rem;
		height: 1.75rem;
		margin-left: -0.875rem;
		border-radius: 50%;
		border: 0.28rem solid #b07436;
		background: radial-gradient(circle at 40% 35%, #f6dfbc, #c98f4d 70%);
		box-shadow: 0 0.15rem 0.3rem rgba(80, 45, 15, 0.25);
		z-index: 3;
		animation: ab-pulley-spin 9s linear infinite;
	}

	.lf-pulley::before,
	.lf-pulley::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.18rem;
		height: 1.05rem;
		margin-left: -0.09rem;
		margin-top: -0.525rem;
		background: #8a5726;
		border-radius: 999px;
	}

	.lf-pulley::after {
		transform: rotate(90deg);
	}

	.lf-cable {
		position: absolute;
		top: 0.5rem;
		bottom: 1.4rem;
		width: 0.14rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #8a5726, #b98a5a);
		z-index: 0;
		opacity: 0.8;
	}

	.lf-cable-1 {
		left: 22%;
	}

	.lf-cable-2 {
		right: 22%;
	}

	.lf-shaft {
		position: absolute;
		top: 0.55rem;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 1;
		border-left: 0.42rem solid #b07436;
		border-right: 0.42rem solid #b07436;
		border-radius: 0.75rem;
		background: linear-gradient(
			90deg,
			rgba(120, 72, 28, 0.16),
			rgba(255, 244, 225, 0.38),
			rgba(120, 72, 28, 0.16)
		);
		box-shadow: 0 0 0.35rem rgba(80, 45, 15, 0.22);
		pointer-events: none;
	}

	.lf-post {
		position: absolute;
		top: 0.95rem;
		bottom: 0.35rem;
		width: 0.18rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #d9a363, #a86d34);
		z-index: 1;
		opacity: 0.75;
	}

	.lf-post-l {
		left: 0.95rem;
	}

	.lf-post-r {
		right: 0.95rem;
	}

	.lf-floors {
		position: relative;
		z-index: 2;
		gap: 0.6rem;
		padding: 0.62rem 0.8rem 0.82rem;
	}

	.lf-opt {
		display: grid;
		place-items: center;
		width: 100%;
		height: 4.7rem;
		padding: 0;
		border: 2px solid #a86d34;
		border-radius: 0.9rem;
		background: linear-gradient(180deg, #e6b97c, #c98f4d);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.45),
			0 0.26rem 0 #8a5726,
			0 0.4rem 0.55rem rgba(80, 45, 15, 0.2);
	}

	.lf-opt .ab-fruit-art {
		position: relative;
		z-index: 1;
		width: 3.7rem;
		height: 3.7rem;
	}

	.lf-opt .ab-label {
		right: 0.55rem;
	}

	.lf-pin {
		position: absolute;
		left: 0.75rem;
		top: 50%;
		width: 0.72rem;
		height: 0.72rem;
		margin-top: -0.36rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff3c4, #f5a623 60%, #c9861a);
		border: 2px solid #fff7ec;
		box-shadow: 0 0.1rem 0.2rem rgba(80, 45, 15, 0.3);
		pointer-events: none;
	}

	/* ── C — Bunny's fruit crane (cr-) ─────────────────────────────────────── */
	.cr-stage {
		background: linear-gradient(180deg, #f3e8ff 0%, #e6dcff 24%, #ffe9f3 58%, #ffd9c9 100%);
		padding: 0.5rem 0.6rem 0.9rem;
	}

	.cr-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.cr-valance {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 1.5rem;
		display: flex;
		z-index: 4;
	}

	.cr-scallop {
		flex: 1;
		height: 1.5rem;
		border-radius: 0 0 999px 999px;
		background: #7b6bd6;
		box-shadow: 0 0.12rem 0.22rem rgba(70, 50, 130, 0.18);
	}

	.cr-scallop:nth-child(2n) {
		background: #f5a623;
	}

	.cr-top {
		position: relative;
		z-index: 3;
		height: 4.85rem;
	}

	.cr-bunny {
		top: 1.95rem;
		left: 0.75rem;
		width: 3.4rem;
		height: 3.4rem;
	}

	.cr-bulbs {
		position: absolute;
		top: 1.5rem;
		left: 5.1rem;
		right: 1rem;
		display: flex;
		justify-content: space-around;
		z-index: 5;
	}

	.cr-bulb {
		width: 0.72rem;
		height: 0.9rem;
		border-radius: 50% 50% 45% 45%;
		background: radial-gradient(circle at 40% 32%, #fff6c9, #ffd24a 55%, #f5a623);
		box-shadow: 0 0 0.55rem rgba(255, 210, 74, 0.75);
		animation: ab-bulb-twinkle 1.9s ease-in-out infinite;
		animation-delay: var(--bd, 0ms);
	}

	.cr-cabinet {
		position: relative;
		z-index: 2;
		--slot-h: 5.1rem;
		--slot-gap: 0.55rem;
		max-width: 22.5rem;
		margin: 0 auto;
		padding: 1.6rem 1.25rem 1.15rem;
		border-radius: 1.3rem;
		border: 0.34rem solid #7b6bd6;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.88), rgba(246, 239, 255, 0.92));
		box-shadow:
			inset 0 0.2rem 0.5rem rgba(123, 107, 214, 0.16),
			0 0.45rem 0 #5a4cb0,
			0 0.7rem 1rem rgba(70, 50, 130, 0.22);
	}

	.cr-rail {
		position: absolute;
		top: 0.62rem;
		left: 0.85rem;
		right: 0.85rem;
		height: 0.34rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d9d5ea, #9a94b8);
		box-shadow: 0 0.1rem 0 rgba(70, 50, 130, 0.25);
		z-index: 1;
	}

	.cr-cable {
		position: absolute;
		left: 50%;
		top: 0.62rem;
		width: 2px;
		height: calc(0.7rem + var(--cursor) * (var(--slot-h) + var(--slot-gap)));
		transform: translateX(-50%);
		background: #9a94b8;
		z-index: 2;
		pointer-events: none;
		transition: height 180ms ease;
	}

	.cr-window {
		position: relative;
	}

	.cr-claw {
		position: absolute;
		left: -0.32rem;
		right: -0.32rem;
		top: calc(var(--cursor) * (var(--slot-h) + var(--slot-gap)) - 0.28rem);
		height: calc(var(--slot-h) + 0.56rem);
		z-index: 0;
		border: 0.24rem solid #f5a623;
		border-radius: 1.15rem;
		background: transparent;
		box-shadow:
			0 0 0 0.18rem rgba(245, 166, 35, 0.2),
			0 0.35rem 0.8rem rgba(90, 60, 140, 0.18);
		pointer-events: none;
		transition:
			top 180ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease;
		animation: ab-claw-sway 2.8s ease-in-out infinite;
	}

	.cr-claw.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.42),
			0 0 1.4rem 0.25rem rgba(245, 166, 35, 0.5);
		animation: none;
	}

	.cr-claw.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.18rem rgba(228, 87, 79, 0.25),
			0 0.35rem 0.8rem rgba(120, 40, 30, 0.2);
		animation: ab-wobble 420ms ease-in-out 1;
	}

	.cr-slots {
		position: relative;
		z-index: 1;
		gap: var(--slot-gap);
	}

	.cr-slot {
		position: relative;
		height: var(--slot-h);
		display: grid;
		place-items: center;
		border-radius: 1rem;
		border: 2px solid #d7c9f5;
		background: linear-gradient(180deg, #ffffff, #f4ecff);
		box-shadow: inset 0 0.14rem 0.3rem rgba(120, 90, 180, 0.12);
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease,
			transform 180ms ease,
			background 180ms ease;
	}

	.cr-slot .ab-fruit-art {
		position: relative;
		z-index: 1;
		width: 3.7rem;
		height: 3.7rem;
	}

	.cr-slot.targeted {
		border-color: #b9a6f0;
		box-shadow:
			inset 0 0.14rem 0.3rem rgba(120, 90, 180, 0.12),
			0 0 0 0.16rem rgba(123, 107, 214, 0.22);
	}

	.cr-slot.good {
		border-color: transparent;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: ab-fruit-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.cr-slot.wrong {
		border-color: transparent;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: ab-wobble 420ms ease-in-out 1;
	}

	.cr-slot .ab-label {
		right: 0.55rem;
	}

	.cr-controls {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
		max-width: 22.5rem;
		margin: 0.75rem auto 0;
	}

	.cr-btn {
		display: grid;
		place-items: center;
		min-width: 2.9rem;
		height: 2.9rem;
		padding: 0 0.7rem;
		border: 2px solid #7b6bd6;
		border-radius: 0.9rem;
		background: #fffdf7;
		color: #4a3a86;
		font: inherit;
		font-size: 1.05rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		box-shadow: 0 0.22rem 0 #b9aee6;
		transition:
			transform 140ms ease,
			box-shadow 140ms ease,
			background 140ms ease,
			opacity 140ms ease;
		-webkit-tap-highlight-color: transparent;
	}

	.cr-btn:active:not(:disabled) {
		transform: translateY(2px);
		box-shadow: 0 0.1rem 0 #b9aee6;
	}

	.cr-btn:disabled {
		opacity: 0.45;
		cursor: default;
		box-shadow: none;
	}

	.cr-grab {
		flex: 1 1 auto;
		border-color: #c9861a;
		background: #f5a623;
		color: #ffffff;
		box-shadow: 0 0.22rem 0 #c9861a;
		font-size: 0.95rem;
		letter-spacing: 0.02em;
	}

	.cr-grab:disabled {
		box-shadow: none;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.ab-win-art {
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

	.ab-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.ab-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ab-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.ab-win-stars span:nth-child(2) {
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
		width: 2.75rem;
		height: 2.75rem;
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
		width: 2.75rem;
		height: 2.75rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.14);
		color: #fff7ec;
		font: inherit;
		font-size: 0.78rem;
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

		.ab-prompt {
			font-size: 1.32rem;
		}

		.ab-helper {
			font-size: 0.84rem;
		}

		.ab-stage {
			border-radius: 1.15rem;
		}

		.ab-label {
			font-size: 0.6rem;
			padding: 0.12rem 0.36rem;
		}

		.ab-arrow {
			min-width: 1.4rem;
			height: 1.4rem;
			font-size: 0.82rem;
		}

		/* A mobile */
		.tl-stage {
			padding: 0.4rem 0.45rem 0.8rem;
		}

		.tl-ladder {
			max-width: none;
			margin-top: 5.35rem;
			padding-right: 5.9rem;
		}

		.tl-ladder-box {
			padding: 0.5rem 0.42rem 0.5rem 0.55rem;
		}

		.tl-stack {
			gap: 0.58rem;
		}

		.tl-opt {
			height: 4.35rem;
			border-radius: 0.72rem;
		}

		.tl-opt .ab-fruit-art {
			width: 3.25rem;
			height: 3.25rem;
		}

		.tl-bunny {
			top: 0.8rem;
			left: 0.6rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.tl-sun {
			top: 0.55rem;
			right: 27%;
			width: 2.4rem;
			height: 2.4rem;
		}

		.tl-cloud-1 {
			top: 1rem;
			left: 23%;
			width: 3.1rem;
			height: 0.9rem;
		}

		.tl-cloud-2 {
			top: 2.1rem;
			left: 43%;
			width: 2.3rem;
			height: 0.7rem;
		}

		.tl-butterfly-1 {
			top: 1.5rem;
			left: 43%;
		}

		.tl-butterfly-2 {
			top: 2.5rem;
			left: 62%;
		}

		.tl-grass {
			top: 4.3rem;
		}

		.tl-hill-1 {
			top: 2.3rem;
			height: 3.1rem;
		}

		.tl-hill-2 {
			top: 2rem;
			height: 3.4rem;
		}

		.tl-tree {
			top: 0.55rem;
			right: 0.1rem;
			width: 6.8rem;
			height: 8.6rem;
		}

		.tl-trunk {
			width: 1.9rem;
			height: 5.1rem;
		}

		.tl-canopy {
			height: 4.3rem;
		}

		.tl-leaf-blob:nth-of-type(1) {
			left: 0.1rem;
			top: 0.9rem;
			width: 3.3rem;
			height: 3rem;
		}

		.tl-leaf-blob:nth-of-type(2) {
			right: 0.05rem;
			top: 0.75rem;
			width: 3.5rem;
			height: 3.2rem;
		}

		.tl-leaf-blob:nth-of-type(3) {
			top: 0.1rem;
			width: 3.8rem;
			height: 3.5rem;
			margin-left: -1.9rem;
		}

		.tl-tree-apple {
			width: 0.62rem;
			height: 0.62rem;
		}

		.tl-canopy b:nth-of-type(1) {
			left: 1.3rem;
			top: 2.05rem;
		}

		.tl-canopy b:nth-of-type(2) {
			right: 1.6rem;
			top: 1.5rem;
		}

		.tl-canopy b:nth-of-type(3) {
			left: 3.2rem;
			top: 1.15rem;
		}

		.tl-flower,
		.tl-butterfly {
			transform-origin: center;
		}

		.tl-flower {
			width: 0.7rem;
			height: 0.7rem;
			box-shadow:
				0.36rem 0 0 -0.11rem #ffffff,
				-0.36rem 0 0 -0.11rem #ffffff,
				0 0.36rem 0 -0.11rem #ffffff,
				0 -0.36rem 0 -0.11rem #ffffff;
		}

		.tl-flower-3 {
			top: 4.55rem;
			right: 33%;
		}

		/* B mobile */
		.lf-stage {
			padding: 0.4rem 0.45rem 0.8rem;
		}

		.lf-awning-top {
			height: 1.72rem;
			background: repeating-linear-gradient(90deg, #3f8f8a 0 1.5rem, #fff7ec 1.5rem 3rem);
		}

		.lf-scallops,
		.lf-scallop {
			height: 0.72rem;
		}

		.lf-top {
			height: 4.55rem;
		}

		.lf-bunny {
			top: 2.4rem;
			left: 0.55rem;
			width: 3.15rem;
			height: 3.15rem;
		}

		.lf-lamp {
			top: 2.5rem;
			right: 0.7rem;
			width: 1.95rem;
			height: 1.95rem;
		}

		.lf-lift {
			padding-top: 0.95rem;
		}

		.lf-pulley {
			width: 1.5rem;
			height: 1.5rem;
			margin-left: -0.75rem;
			border-width: 0.24rem;
		}

		.lf-floors {
			gap: 0.5rem;
			padding: 0.55rem 0.6rem 0.72rem;
		}

		.lf-opt {
			height: 4.3rem;
			border-radius: 0.76rem;
		}

		.lf-opt .ab-fruit-art {
			width: 3.15rem;
			height: 3.15rem;
		}

		.lf-pin {
			left: 0.55rem;
			width: 0.62rem;
			height: 0.62rem;
			margin-top: -0.31rem;
		}

		.lf-opt .ab-label {
			right: 0.45rem;
		}

		/* C mobile */
		.cr-stage {
			padding: 0.4rem 0.45rem 0.8rem;
		}

		.cr-top {
			height: 4.35rem;
		}

		.cr-bunny {
			top: 1.7rem;
			left: 0.45rem;
			width: 3rem;
			height: 3rem;
		}

		.cr-bulbs {
			top: 1.36rem;
			left: 4rem;
			right: 0.5rem;
		}

		.cr-bulb {
			width: 0.6rem;
			height: 0.76rem;
		}

		.cr-cabinet {
			--slot-h: 4.6rem;
			--slot-gap: 0.46rem;
			max-width: none;
			padding: 1.45rem 0.95rem 1rem;
			border-radius: 1.1rem;
		}

		.cr-rail {
			top: 0.56rem;
			left: 0.7rem;
			right: 0.7rem;
		}

		.cr-cable {
			top: 0.56rem;
			height: calc(0.66rem + var(--cursor) * (var(--slot-h) + var(--slot-gap)));
		}

		.cr-slot {
			border-radius: 0.85rem;
		}

		.cr-slot .ab-fruit-art {
			width: 3.2rem;
			height: 3.2rem;
		}

		.cr-claw {
			left: -0.26rem;
			right: -0.26rem;
			top: calc(var(--cursor) * (var(--slot-h) + var(--slot-gap)) - 0.23rem);
			height: calc(var(--slot-h) + 0.46rem);
			border-width: 0.2rem;
			border-radius: 1rem;
		}

		.cr-slot .ab-label {
			right: 0.45rem;
		}

		.cr-controls {
			gap: 0.45rem;
			margin-top: 0.65rem;
		}

		.cr-btn {
			min-width: 2.9rem;
			height: 2.9rem;
		}

		.ab-win-cue {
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
			gap: 0.25rem;
			padding: 0.28rem 0.32rem;
			font-size: 0.72rem;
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
		.tl-sun,
		.tl-cloud,
		.tl-butterfly,
		.tl-leaf-blob,
		.tl-bunny.hop,
		.lf-pulley,
		.lf-lamp,
		.lf-bunny.hop,
		.cr-bulb,
		.cr-claw,
		.cr-bunny.hop,
		.ab-opt.good,
		.ab-opt.wrong,
		.cr-slot.good,
		.cr-slot.wrong,
		.ab-arrow,
		.ab-label,
		.ab-burst,
		.ab-spark,
		.ab-win-art,
		.ab-win-cue :global(svg) {
			animation: none !important;
		}

		.ab-burst {
			display: none !important;
		}

		.ab-opt.good,
		.ab-opt.wrong,
		.cr-slot.good,
		.cr-slot.wrong,
		.tl-bunny.hop,
		.lf-bunny.hop,
		.cr-bunny.hop,
		.cr-claw.wrong {
			transform: none !important;
		}
	}
</style>
