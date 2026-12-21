<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Follow the path redesign, round 2 (clearer path iterations).
	 *
	 * Round 1 buried the map; round 2 makes blue START → green GOAL → next direction
	 * unmistakable. Three genuinely different iterations over the same four demo boards
	 * mirroring the level ladder (levels 1, 4, 7, 10), validated against PATH_LEVELS +
	 * pickRounds + LAYOUT_ANSWER and reusing only shared PathArt, FruitArt (apple +
	 * watermelon), BunnyFace (face.happy) and Confetti:
	 *   A Blueprint signpost garden (sg-) — big wooden map board, wooden signpost answers.
	 *   B Stepping-stone river crossing (sr-) — big dock map card, stepping-stone answers.
	 *   C Campfire trail lanterns (cl-) — bright lit map board, glowing lantern answers.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		PATH_ARROW,
		PATH_BOARD_GEO,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		TRAY_LAYOUTS,
		isPrototypeKey,
		mechanicConfig,
		pct as mapPct,
		type FollowPathDemoBoard,
		type PathBoardGeo,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/follow-path-prototype.js';
	import type { PathDir } from '#lib/follow-path.js';
	import { playSfx } from '#lib/sound.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import PathArt from '#lib/components/PathArt.svelte';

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

	function variantFromParam(value: string | null): PrototypeMechanicKey {
		return isPrototypeKey(value) ? value : 'A';
	}

	function initialVariant(): PrototypeMechanicKey {
		try {
			return variantFromParam(page.url.searchParams.get('variant'));
		} catch {
			return 'A';
		}
	}

	let iteration = $state<PrototypeMechanicKey>(initialVariant());
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/follow-path', { locale }));

	// ── Shared round state (all three iterations use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<PathDir | null>(null);
	let wrongDir = $state<PathDir | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const geo = $derived<PathBoardGeo>(
		PATH_BOARD_GEO[current.layout] ?? PATH_BOARD_GEO['straight-right']
	);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.path_prompt());
	const hintText = $derived(m.path_hint());

	function labelFor(dir: PathDir): string {
		if (dir === 'up') return m.path_up();
		if (dir === 'down') return m.path_down();
		if (dir === 'left') return m.path_left();
		return m.path_right();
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
		pips = Array.from({ length: TOTAL_HONEY_PIPS }, () => false);
		done = false;
		feedback = null;
		picked = null;
		wrongDir = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(dir: PathDir): void {
		if (!alive || done || feedback !== null) return;
		if (dir === current.answer) {
			picked = dir;
			wrongDir = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongDir = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			picked = dir;
			wrongDir = dir;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongDir = null;
			});
		}
	}

	// ── Switcher + URL sync ──────────────────────────────────────────────────
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			/* history unavailable — variant still switched in memory */
		}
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

	onMount(() => {
		try {
			const fromUrl = variantFromParam(new URLSearchParams(window.location.search).get('variant'));
			if (fromUrl !== iteration) {
				iteration = fromUrl;
				start();
			}
		} catch {
			/* keep the variant read during render */
		}
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ───────────────────────────────────────────────────
	function boardSummary(b: FollowPathDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.layout} / ${b.optionCount} choices · → ${b.answer}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		layout: done ? '—' : `L${current.level} · ${current.layout} → ${current.answer}`,
		prompt: done ? '—' : promptText,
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
	<span class="fp-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="fp-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="fp-done" data-mechanic={cfg.key} data-variant={cfg.key}>
		<Confetti />
		<div class="fp-win-art" aria-hidden="true">
			<span class="fp-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="fp-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="fp-win-goal" aria-hidden="true">
			<span class="fp-chip fp-chip-start"><i></i> START</span>
			<span class="fp-win-arrow">→</span>
			<span class="fp-chip fp-chip-goal"><b>★</b> GOAL</span>
		</div>
		<div class="fp-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn fp-play-again" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

{#snippet mapBoard(cfg: PrototypeMechanic)}
	<div class="fp-map-wrap {cfg.prefix}-board" class:lit={correct}>
		<div
			class="fp-map {cfg.prefix}-map"
			class:lit={correct}
			data-layout={current.layout}
			data-guidance={current.answer}
			aria-hidden="true"
		>
			<PathArt layout={current.layout} />
			<span class="fp-ring fp-ring-start" style={`left:${geo.startPct[0]}%;top:${geo.startPct[1]}%`}
			></span>
			<span class="fp-ring fp-ring-goal" style={`left:${geo.goalPct[0]}%;top:${geo.goalPct[1]}%`}
			></span>
			{#each geo.dots as seg, index (index)}
				<span
					class="fp-dots fp-dots-{seg.axis} fp-dots-{seg.origin} {cfg.prefix}-dots"
					style={`left:${mapPct(seg.left)}%;top:${mapPct(seg.top)}%;width:${mapPct(
						seg.width
					)}%;height:${mapPct(seg.height)}%;--tile:${seg.tile}%`}
				></span>
			{/each}
			{#each geo.trace as seg, index (index)}
				<span
					class="fp-trace fp-trace-{seg.axis} fp-trace-{seg.origin} {cfg.prefix}-trace"
					style={`left:${mapPct(seg.left)}%;top:${mapPct(seg.top)}%;width:${mapPct(
						seg.width
					)}%;height:${mapPct(seg.height)}%;--seg-delay:${seg.delay}ms`}
				></span>
			{/each}
			<span
				class="fp-guide {cfg.prefix}-guide"
				style={`--goal-x:${geo.goalPct[0]}%;--goal-y:${geo.goalPct[1]}%`}
			></span>
			<span
				class="fp-badge fp-badge-start map-tip-{geo.startBadge.tip}"
				style={`--bx:${geo.startBadge.x}%;--by:${geo.startBadge.y}%`}
			>
				<i aria-hidden="true"></i> START
			</span>
			<span
				class="fp-badge fp-badge-goal map-tip-{geo.goalBadge.tip}"
				style={`--bx:${geo.goalBadge.x}%;--by:${geo.goalBadge.y}%`}
			>
				<b aria-hidden="true">★</b> GOAL
			</span>
		</div>
	</div>
{/snippet}

{#snippet answers(cfg: PrototypeMechanic)}
	<div
		class="fp-answers {cfg.prefix}-answers"
		role="group"
		aria-label={promptText}
		style={`--opts:${current.options.length}`}
	>
		{#each current.options as option, index (option)}
			{@const chosen = correct && option === current.answer}
			<button
				class="path-opt fp-opt {cfg.prefix}-opt"
				class:good={chosen}
				class:wrong={wrongActive && option === wrongDir}
				type="button"
				data-dir={option}
				data-option={index}
				disabled={feedback !== null}
				aria-label={labelFor(option)}
				onclick={() => answer(option)}
			>
				<span class="fp-opt-arrow" aria-hidden="true">{PATH_ARROW[option]}</span>
				<span class="fp-opt-label">{labelFor(option)}</span>
				{#if chosen}
					{@render sparks(`${cfg.prefix}-burst`)}
				{/if}
			</button>
		{/each}
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Follow the path redesign round 2 (clearer path iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Follow the path — clearer path iterations</h1>
		<p class="proto-lead">
			Round 1 buried the map and the user found the objective unclear. Round 2 makes
			<strong>blue START → green GOAL → which way next?</strong> obvious at a glance: the shared
			<code>PathArt</code> map sits big on a board with a loud blue <strong>START</strong> badge at
			the path start, a loud green <strong>★ GOAL</strong> flag at the path end, a dotted trail
			along the sandy path from start to goal, the localized <code>path_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>) and <code>path_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>) right above it, and big arrow + direction
			word answers.
		</p>
		<p>
			Learning goal: <strong>{m.path_desc()}</strong> Existing shape: direction labels
			<code>path_up</code>/<code>path_down</code>/<code>path_left</code>/<code>path_right</code>
			(<strong class="proto-labels">
				“{labelFor('up')} · {labelFor('down')} · {labelFor('left')} · {labelFor('right')}”
			</strong>), <code>PATH_LEVELS</code> (allowed layouts + <code>optionCount</code>),
			<code>LAYOUT_ANSWER</code> (each layout's exit) and <code>pickRounds</code> dealing
			<code>PATH_ROUNDS</code>
			({TOTAL_HONEY_PIPS}) rounds. This round refines the follow-the-path mechanic three ways over
			the same four demo boards mirroring the level ladder (levels 1, 4, 7, 10) and validated at
			module load against
			<code>PATH_LEVELS</code>/<code>pickRounds</code>/<code>LAYOUT_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
		</p>
		<p>
			<strong>A Blueprint signpost garden</strong>
			— {PROTOTYPE_MECHANICS[0].subtitle}
			<strong>B Stepping-stone river crossing</strong>
			— {PROTOTYPE_MECHANICS[1].subtitle}
			<strong>C Campfire trail lanterns</strong>
			— {PROTOTYPE_MECHANICS[2].subtitle}
		</p>
		<p>
			On a right answer the trail lights up honey, a guide light runs along the path from START to
			the GOAL exit, 6 sparks fly, Bunny hops and localized <code>correctTap</code>
			“{m.correctTap()}” appears — so the child sees <em>why</em> it is right — inside a 1040 ms
			correct hold where the pip waits empty for 140 ms, then fills and the board advances when the
			hold ends. A wrong answer shows localized <code>tryAgain</code> “{m.tryAgain()}” with a coral
			wobble and a 900 ms lock on the answers (no fail state, misses counted). The 4th-board win
			card shows <code>&lt;Confetti /&gt;</code> (skipped under reduced motion), realistic apple +
			watermelon stickers in a dashed frame, 3 stars and localized <code>replay</code>
			“{m.replay()}”. Shared art only — <code>PathArt</code>, <code>FruitArt</code> (apple +
			watermelon), <code>BunnyFace</code> (<code>face.happy</code>) and <code>Confetti</code>; the
			START/GOAL badges, rings, dotted trail and honey guide are CSS placed from the shared layout
			geometry, with no new art keys or messages. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Follow the path clearer path iterations">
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
				<header class="fp-head">
					<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
					<div class="fp-head-row">
						<h2 class="proto-title">{m.path_name()}</h2>
						<div class="pips fp-pips" aria-hidden="true">
							{#each pips as on, index (index)}
								<span class="pip fp-pip" class:full={on} data-pip={index}></span>
							{/each}
						</div>
					</div>
					<p class="fp-prompt">
						<strong class="fp-prompt-word">{promptText}</strong>
					</p>
					<p class="fp-hint">{hintText}</p>
				</header>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Blueprint signpost garden (sg-) ─────────────────── -->
				<div
					class="fp-stage sg-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-layout={current.layout}
					data-answer={current.answer}
					data-options={current.options.join('|')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="fp-scene sg-scene" aria-hidden="true">
							<span class="sg-sun"></span>
							<span class="sg-cloud sg-cloud-1"></span>
							<span class="sg-cloud sg-cloud-2"></span>
							<span class="sg-hill sg-hill-1"></span>
							<span class="sg-hill sg-hill-2"></span>
							<span class="sg-tree sg-tree-1"></span>
							<span class="sg-tree sg-tree-2"></span>
							<span class="sg-flower sg-flower-1"></span>
							<span class="sg-flower sg-flower-2"></span>
							<span class="sg-flower sg-flower-3"></span>
							<span class="sg-butterfly"></span>
						</div>
						<div class="sg-bunny fp-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="fp-board-row">
							{@render mapBoard(active)}
						</div>
						{@render answers(active)}
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Stepping-stone river crossing (sr-) ─────────────── -->
				<div
					class="fp-stage sr-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-layout={current.layout}
					data-answer={current.answer}
					data-options={current.options.join('|')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="fp-scene sr-scene" aria-hidden="true">
							<span class="sr-sun"></span>
							<span class="sr-cloud sr-cloud-1"></span>
							<span class="sr-cloud sr-cloud-2"></span>
							<span class="sr-hill sr-hill-1"></span>
							<span class="sr-hill sr-hill-2"></span>
							<span class="sr-tree sr-tree-1"></span>
							<span class="sr-tree sr-tree-2"></span>
						</div>
						<div class="sr-bunny fp-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="fp-board-row">
							{@render mapBoard(active)}
						</div>
						<div class="sr-river fp-river">
							<span class="sr-lily sr-lily-1" aria-hidden="true"></span>
							<span class="sr-lily sr-lily-2" aria-hidden="true"></span>
							<span class="sr-reed sr-reed-1" aria-hidden="true"></span>
							<span class="sr-reed sr-reed-2" aria-hidden="true"></span>
							{@render answers(active)}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Campfire trail lanterns (cl-) ───────────────────── -->
				<div
					class="fp-stage cl-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-layout={current.layout}
					data-answer={current.answer}
					data-options={current.options.join('|')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="fp-scene cl-scene" aria-hidden="true">
							<span class="cl-moon"></span>
							<span class="cl-star cl-star-1"></span>
							<span class="cl-star cl-star-2"></span>
							<span class="cl-star cl-star-3"></span>
							<span class="cl-hill cl-hill-1"></span>
							<span class="cl-hill cl-hill-2"></span>
							<span class="cl-tent"></span>
							<span class="cl-fire"><i></i></span>
						</div>
						<div class="cl-bunny fp-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="fp-board-row">
							{@render mapBoard(active)}
						</div>
						{@render answers(active)}
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback fp-feedback"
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
					<dt>Layout</dt>
					<dd data-state="layout">{statePanel.layout}</dd>
				</div>
				<div>
					<dt>Prompt</dt>
					<dd data-state="prompt">{statePanel.prompt}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Follow the path">
		<h2>
			Shared art reused
			<small>
				<code>PathArt</code> (six fork layouts), <code>FruitArt</code> (apple + watermelon win
				stickers), <code>BunnyFace</code> (<code>face.happy</code>) and <code>Confetti</code> — existing
				shared components and art keys; START/GOAL badges, rings, dotted trail and honey guide are CSS
				placed from the shared layout geometry, no new art keys or messages in this round
			</small>
		</h2>
		<div class="cue-grid">
			{#each TRAY_LAYOUTS as layout, index (layout)}
				<figure class="cue-item" data-layout={layout}>
					<span class="cue-art cue-path"><PathArt {layout} /></span>
					<figcaption>
						<code>{layout}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-sticker="bunny">
				<span class="cue-art"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-sticker="apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-sticker="watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" i={1} /></span>
				<figcaption>
					<code>fruit.watermelon</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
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
		margin: 0 0 0.5rem;
		color: var(--ink-soft);
		line-height: 1.5;
		font-size: 0.93rem;
	}

	.proto-banner p:last-child {
		margin-bottom: 0;
	}

	.proto-lead {
		color: var(--ink) !important;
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
	.proto-banner .proto-labels {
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
		padding: 1rem 1.1rem 0.75rem;
		min-width: 0;
	}

	.fp-head {
		text-align: center;
	}

	.proto-kicker {
		margin: 0;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: #b07a3a;
		text-align: center;
	}

	.fp-head-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem;
		flex-wrap: wrap;
		margin-top: 0.15rem;
	}

	.proto-title {
		margin: 0;
		font-size: 1.7rem;
		line-height: 1.15;
	}

	.fp-pips {
		margin: 0;
	}

	.fp-pips .fp-pip {
		width: 1.3rem;
		height: 1.3rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.fp-pips .fp-pip.full {
		transform: scale(1.12);
	}

	.fp-prompt {
		margin: 0.4rem 0 0;
		text-align: center;
		font-size: 1.85rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.15;
	}

	.fp-prompt-word {
		color: #b4651a;
	}

	.fp-hint {
		margin: 0.15rem 0 0;
		text-align: center;
		font-size: 1rem;
		font-weight: 700;
		color: var(--ink-soft);
	}

	.fp-feedback {
		margin-bottom: 0.05rem;
	}

	/* ── Shared stage + answers ────────────────────────────────────────────── */
	.fp-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.fp-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #eef7ff);
		padding: 0.35rem;
	}

	.fp-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.fp-bunny {
		position: absolute;
		z-index: 4;
		top: 0.55rem;
		left: 0.9rem;
		width: 3.6rem;
		height: 3.6rem;
		pointer-events: none;
	}

	.fp-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fp-bunny.hop {
		animation: fp-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes fp-bunny-hop {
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

	.fp-answers {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem 0.75rem;
		max-width: 27rem;
		margin: 0.95rem auto 0;
	}

	.fp-answers > .fp-opt:last-child:nth-child(odd) {
		grid-column: 1 / -1;
		justify-self: center;
		width: calc(50% - 0.375rem);
	}

	.path-opt {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-width: 44px;
		min-height: 44px;
		color: inherit;
		font: inherit;
		font-weight: 800;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			transform 180ms ease,
			background-color 180ms ease;
	}

	.path-opt:disabled {
		cursor: default;
	}

	.fp-opt-arrow {
		display: block;
		font-size: 2rem;
		font-weight: 800;
		line-height: 1;
		pointer-events: none;
	}

	.fp-opt-label {
		display: block;
		font-size: 1.05rem;
		font-weight: 800;
		line-height: 1.1;
		pointer-events: none;
	}

	.path-opt.good {
		z-index: 5;
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(93, 168, 95, 0.48),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.24);
	}

	.path-opt.wrong {
		z-index: 5;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: fp-wobble 420ms ease-in-out 1;
	}

	@keyframes fp-wobble {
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

	.fp-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.fp-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: fp-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.fp-spark:nth-child(2n) {
		background: #ffd166;
	}

	.fp-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes fp-spark-fly {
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

	/* ── Shared map board: big map, START/GOAL badges, trail + honey guide ── */
	.fp-board-row {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		padding: 3.85rem 0.2rem 0;
	}

	.fp-map-wrap {
		position: relative;
		width: min(100%, 22rem);
		padding: 0.5rem;
		border-radius: 1.3rem;
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease,
			background-color 200ms ease;
	}

	.fp-map {
		position: relative;
		width: 100%;
		aspect-ratio: 1 / 1;
		border-radius: 0.8rem;
		overflow: hidden;
		container-type: inline-size;
		background: #d8ecc8;
		transition: filter 200ms ease;
	}

	.fp-map :global(svg.path-art) {
		position: absolute;
		inset: 0;
		display: block;
		width: 100%;
		height: 100%;
	}

	.fp-map-wrap .fp-map.lit {
		filter: saturate(1.1) brightness(1.04);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(93, 168, 95, 0.45),
			0 0 1.4rem 0.25rem rgba(245, 166, 35, 0.65);
	}

	.fp-ring {
		position: absolute;
		z-index: 3;
		width: 21%;
		aspect-ratio: 1;
		border-radius: 50%;
		transform: translate(-50%, -50%);
		pointer-events: none;
	}

	.fp-ring-start {
		border: 0.22rem solid #1b7fd4;
		box-shadow:
			0 0 0 0.11rem rgba(255, 255, 255, 0.9),
			0 0 0.7rem rgba(27, 127, 212, 0.6);
	}

	.fp-ring-goal {
		border: 0.22rem solid #2f9e44;
		background: radial-gradient(circle, rgba(47, 158, 68, 0.18), transparent 68%);
		box-shadow:
			0 0 0 0.11rem rgba(255, 255, 255, 0.9),
			0 0 0.8rem rgba(47, 158, 68, 0.65);
	}

	.fp-map.lit .fp-ring {
		animation: fp-ring-pop 700ms ease-out both;
	}

	@keyframes fp-ring-pop {
		0% {
			transform: translate(-50%, -50%) scale(1);
		}
		40% {
			transform: translate(-50%, -50%) scale(1.18);
		}
		100% {
			transform: translate(-50%, -50%) scale(1.06);
		}
	}

	.fp-dots {
		position: absolute;
		z-index: 2;
		pointer-events: none;
		background-image: radial-gradient(
			circle closest-side at center,
			#fffaf0 0 56%,
			rgba(255, 250, 240, 0) 64%
		);
	}

	.fp-dots-h {
		background-repeat: repeat-x;
		background-size: var(--tile) 100%;
		background-position: left center;
	}

	.fp-dots-h.fp-dots-right {
		background-position: right center;
	}

	.fp-dots-v {
		background-repeat: repeat-y;
		background-size: 100% var(--tile);
		background-position: center top;
	}

	.fp-dots-v.fp-dots-bottom {
		background-position: center bottom;
	}

	.fp-trace {
		position: absolute;
		z-index: 1;
		border-radius: 999px;
		background: linear-gradient(90deg, #ffc94d, #f5a623);
		box-shadow:
			0 0 0 0.1rem rgba(255, 250, 240, 0.85),
			0 0 0.55rem rgba(245, 166, 35, 0.85);
		opacity: 0;
		pointer-events: none;
	}

	.fp-trace-h {
		transform: scaleX(0);
	}

	.fp-trace-v {
		transform: scaleY(0);
	}

	.fp-trace-left {
		transform-origin: left center;
	}

	.fp-trace-right {
		transform-origin: right center;
	}

	.fp-trace-top {
		transform-origin: center top;
	}

	.fp-trace-bottom {
		transform-origin: center bottom;
	}

	.fp-map.lit .fp-trace {
		opacity: 1;
		animation-duration: 520ms;
		animation-timing-function: ease-out;
		animation-fill-mode: both;
		animation-delay: var(--seg-delay, 0ms);
	}

	.fp-map.lit .fp-trace-h {
		animation-name: fp-trace-h;
	}

	.fp-map.lit .fp-trace-v {
		animation-name: fp-trace-v;
	}

	@keyframes fp-trace-h {
		from {
			transform: scaleX(0);
		}
		to {
			transform: scaleX(1);
		}
	}

	@keyframes fp-trace-v {
		from {
			transform: scaleY(0);
		}
		to {
			transform: scaleY(1);
		}
	}

	.fp-guide {
		position: absolute;
		z-index: 4;
		left: var(--goal-x);
		top: var(--goal-y);
		width: 10.5%;
		aspect-ratio: 1;
		border-radius: 50%;
		transform: translate(-50%, -50%);
		opacity: 0;
		pointer-events: none;
		background: radial-gradient(
			circle at 38% 35%,
			#fffbe6 0 18%,
			#ffd166 32%,
			#f5a623 72%,
			#d9820b 100%
		);
		border: 0.16rem solid #fffaf0;
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.35),
			0 0 0.9rem rgba(245, 166, 35, 0.9);
	}

	.fp-map.lit .fp-guide {
		opacity: 1;
	}

	.fp-map.lit[data-layout='straight-right'] .fp-guide {
		animation: fp-guide-straight-right 760ms cubic-bezier(0.35, 0, 0.25, 1) both;
	}

	.fp-map.lit[data-layout='straight-left'] .fp-guide {
		animation: fp-guide-straight-left 760ms cubic-bezier(0.35, 0, 0.25, 1) both;
	}

	.fp-map.lit[data-layout='straight-down'] .fp-guide {
		animation: fp-guide-straight-down 760ms cubic-bezier(0.35, 0, 0.25, 1) both;
	}

	.fp-map.lit[data-layout='turn-right'] .fp-guide {
		animation: fp-guide-turn-right 760ms cubic-bezier(0.35, 0, 0.25, 1) both;
	}

	.fp-map.lit[data-layout='turn-left'] .fp-guide {
		animation: fp-guide-turn-left 760ms cubic-bezier(0.35, 0, 0.25, 1) both;
	}

	.fp-map.lit[data-layout='T-pick-right'] .fp-guide {
		animation: fp-guide-t-pick-right 760ms cubic-bezier(0.35, 0, 0.25, 1) both;
	}

	@keyframes fp-guide-straight-right {
		from {
			left: 22.5%;
			top: 50%;
		}
		to {
			left: 77.5%;
			top: 50%;
		}
	}

	@keyframes fp-guide-straight-left {
		from {
			left: 77.5%;
			top: 50%;
		}
		to {
			left: 22.5%;
			top: 50%;
		}
	}

	@keyframes fp-guide-straight-down {
		from {
			left: 50%;
			top: 22.5%;
		}
		to {
			left: 50%;
			top: 77.5%;
		}
	}

	@keyframes fp-guide-turn-right {
		0% {
			left: 50%;
			top: 21.25%;
		}
		55% {
			left: 50%;
			top: 57.5%;
		}
		100% {
			left: 78.75%;
			top: 57.5%;
		}
	}

	@keyframes fp-guide-turn-left {
		0% {
			left: 50%;
			top: 21.25%;
		}
		55% {
			left: 50%;
			top: 57.5%;
		}
		100% {
			left: 21.25%;
			top: 57.5%;
		}
	}

	@keyframes fp-guide-t-pick-right {
		from {
			left: 22.5%;
			top: 50%;
		}
		to {
			left: 77.5%;
			top: 50%;
		}
	}

	.fp-badge {
		position: absolute;
		z-index: 5;
		left: var(--bx);
		top: var(--by);
		transform: translate(-50%, -50%);
		display: inline-flex;
		align-items: center;
		gap: 0.22em;
		padding: 0.2em 0.55em 0.22em;
		border-radius: 999px;
		border: 2px solid #ffffff;
		color: #ffffff;
		font-size: clamp(0.6rem, 3.6cqw, 0.95rem);
		font-weight: 900;
		letter-spacing: 0.04em;
		line-height: 1;
		white-space: nowrap;
		pointer-events: none;
		text-shadow: 0 1px 0 rgba(0, 0, 0, 0.25);
	}

	.fp-badge-start {
		--tip: #1677d2;
		background: linear-gradient(180deg, #3aa0f0, #1677d2);
		box-shadow:
			0 0.16rem 0 #0f5aa3,
			0 0.3rem 0.55rem rgba(10, 60, 110, 0.35);
	}

	.fp-badge-goal {
		--tip: #2f9e44;
		background: linear-gradient(180deg, #57bf62, #2f9e44);
		box-shadow:
			0 0.16rem 0 #1f7a33,
			0 0.3rem 0.55rem rgba(20, 80, 30, 0.35);
	}

	.fp-badge i {
		display: block;
		width: 0.62em;
		height: 0.62em;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #f4fbff, #bfe3ff);
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
	}

	.fp-badge b {
		font-size: 1.05em;
		line-height: 1;
		color: #fff7c2;
	}

	.fp-badge::after {
		content: '';
		position: absolute;
		width: 0;
		height: 0;
		border-style: solid;
		border-color: transparent;
		pointer-events: none;
	}

	.map-tip-down::after {
		top: calc(100% + 1px);
		left: 50%;
		transform: translateX(-50%);
		border-width: 0.32em 0.28em 0 0.28em;
		border-top-color: var(--tip);
	}

	.map-tip-up::after {
		bottom: calc(100% + 1px);
		left: 50%;
		transform: translateX(-50%);
		border-width: 0 0.28em 0.32em 0.28em;
		border-bottom-color: var(--tip);
	}

	.map-tip-right::after {
		left: calc(100% + 1px);
		top: 50%;
		transform: translateY(-50%);
		border-width: 0.28em 0 0.28em 0.32em;
		border-left-color: var(--tip);
	}

	.map-tip-left::after {
		right: calc(100% + 1px);
		top: 50%;
		transform: translateY(-50%);
		border-width: 0.28em 0.32em 0.28em 0;
		border-right-color: var(--tip);
	}

	/* ── Shared ambient keyframes ──────────────────────────────────────────── */
	@keyframes fp-sun-pulse {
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

	@keyframes fp-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes fp-butterfly-flutter {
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

	@keyframes fp-fire-flicker {
		0%,
		100% {
			transform: scale(1) rotate(-2deg);
		}
		30% {
			transform: scale(1.1, 0.92) rotate(3deg);
		}
		60% {
			transform: scale(0.94, 1.12) rotate(-3deg);
		}
	}

	@keyframes fp-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.85);
		}
		50% {
			opacity: 1;
			transform: scale(1.15);
		}
	}

	/* ── A — Blueprint signpost garden (sg-) ───────────────────────────────── */
	.sg-stage {
		background: linear-gradient(
			180deg,
			#b9e2fb 0%,
			#dff1ff 22%,
			#d5efc2 42%,
			#a9d888 70%,
			#8fc46e 100%
		);
		padding: 0.45rem 0.6rem 0.9rem;
	}

	.sg-sun,
	.sr-sun {
		position: absolute;
		top: 0.55rem;
		right: 1.2rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: fp-sun-pulse 3.6s ease-in-out infinite;
	}

	.sg-cloud,
	.sr-cloud {
		position: absolute;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.16rem #ffffff,
			-0.95rem 0.3rem 0 -0.26rem #ffffff;
		animation: fp-cloud-drift 11s ease-in-out infinite alternate;
	}

	.sg-cloud-1,
	.sr-cloud-1 {
		top: 0.75rem;
		left: 30%;
	}

	.sg-cloud-2,
	.sr-cloud-2 {
		top: 1.9rem;
		left: 54%;
		width: 2.6rem;
		height: 0.76rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.sg-hill,
	.sr-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.sg-hill-1,
	.sr-hill-1 {
		top: 2.7rem;
		left: -8%;
		width: 62%;
		height: 4.3rem;
		background: #b4dd8c;
	}

	.sg-hill-2,
	.sr-hill-2 {
		top: 2.3rem;
		right: -10%;
		width: 68%;
		height: 4.7rem;
		background: #9fd175;
	}

	.sg-tree,
	.sr-tree {
		position: absolute;
		width: 1.7rem;
		height: 3rem;
		z-index: 2;
	}

	.sg-tree::before,
	.sr-tree::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.44rem;
		height: 1rem;
		border-radius: 0.2rem;
		background: #a86d34;
		transform: translateX(-50%);
	}

	.sg-tree::after,
	.sr-tree::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 1.7rem;
		height: 2rem;
		border-radius: 50% 50% 46% 46%;
		background: radial-gradient(circle at 38% 30%, #8fce7f, #5da85f 65%, #4b944f);
		box-shadow:
			-0.42rem 0.55rem 0 -0.28rem #67b469,
			0.42rem 0.55rem 0 -0.28rem #67b469;
		transform: translateX(-50%);
	}

	.sg-tree-1,
	.sr-tree-1 {
		top: 4.4rem;
		left: 4%;
	}

	.sg-tree-2,
	.sr-tree-2 {
		top: 4.6rem;
		right: 4%;
		transform: scale(0.86);
	}

	.sg-flower {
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

	.sg-flower-1 {
		left: 0.8rem;
		bottom: 0.6rem;
	}

	.sg-flower-2 {
		right: 0.9rem;
		bottom: 0.65rem;
	}

	.sg-flower-3 {
		top: 4.8rem;
		right: 17%;
	}

	.sg-butterfly {
		position: absolute;
		z-index: 2;
		top: 1.35rem;
		left: 62%;
		width: 0.95rem;
		height: 0.7rem;
		animation: fp-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.sg-butterfly::before,
	.sg-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.sg-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.sg-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.sg-board {
		border: 3px solid #8f5b28;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 236, 200, 0.26) 0 0.6rem,
				transparent 0.6rem 1.2rem
			),
			linear-gradient(180deg, #edc084, #bf8246);
		box-shadow:
			0 0.42rem 0 #7e4f22,
			0 0.72rem 1rem rgba(80, 50, 20, 0.24);
	}

	.sg-board::before,
	.sg-board::after {
		content: '';
		position: absolute;
		top: 0.16rem;
		width: 0.28rem;
		height: 0.28rem;
		border-radius: 50%;
		background: #7e4f22;
		box-shadow: inset 0 1px 0 rgba(255, 236, 200, 0.5);
		pointer-events: none;
	}

	.sg-board::before {
		left: 0.5rem;
	}

	.sg-board::after {
		right: 0.5rem;
	}

	.sg-board .fp-map {
		box-shadow: 0 0 0 2px rgba(255, 247, 230, 0.92);
	}

	.sg-board.lit {
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 1.3rem 0.25rem rgba(245, 166, 35, 0.6),
			0 0.42rem 0 #7e4f22,
			0 0.72rem 1rem rgba(80, 50, 20, 0.24);
	}

	.sg-answers {
		gap: 0.65rem 0.75rem;
		max-width: 28rem;
		margin-top: 1rem;
	}

	.sg-opt {
		min-height: 4.15rem;
		padding: 0.42rem 0.55rem;
		border-radius: 0.8rem;
		border: 2px solid #8f5b28;
		background:
			repeating-linear-gradient(90deg, rgba(255, 240, 210, 0.25) 0 0.5rem, transparent 0.5rem 1rem),
			linear-gradient(180deg, #e2b376, #b97c42);
		color: #fffaf0;
		text-shadow: 0 1px 0 rgba(90, 52, 20, 0.55);
		box-shadow:
			0 0.3rem 0 #7e4f22,
			0 0.5rem 0.75rem rgba(80, 45, 15, 0.24);
	}

	.sg-opt.good {
		animation: sg-sign-hop 620ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes sg-sign-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.07) rotate(-2deg);
		}
		68% {
			transform: translateY(0.04rem) scale(1.02) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.04);
		}
	}

	/* ── B — Stepping-stone river crossing (sr-) ───────────────────────────── */
	.sr-stage {
		background: linear-gradient(
			180deg,
			#c6e8fb 0%,
			#e6f5ff 22%,
			#d7f0c5 42%,
			#a9d888 70%,
			#8fc46e 100%
		);
		padding: 0.45rem 0.6rem 0.9rem;
	}

	.sr-board {
		border: 3px solid #fdf8ec;
		background: linear-gradient(180deg, #f8eed9, #e9d5ae);
		box-shadow:
			0 0 0 3px #4b9fd8,
			0 0.42rem 0 #2c6fa3,
			0 0.75rem 1.1rem rgba(20, 60, 100, 0.3);
	}

	.sr-board::before,
	.sr-board::after {
		content: '';
		position: absolute;
		bottom: -0.62rem;
		width: 0.5rem;
		height: 1.05rem;
		border-radius: 0 0 0.22rem 0.22rem;
		background: linear-gradient(180deg, #a86d34, #7e4f22);
		pointer-events: none;
	}

	.sr-board::before {
		left: 1.6rem;
	}

	.sr-board::after {
		right: 1.6rem;
	}

	.sr-board .fp-map {
		box-shadow: 0 0 0 2px #fdf8ec;
	}

	.sr-board.lit {
		box-shadow:
			0 0 0 3px #4b9fd8,
			0 0 0 0.44rem #f5a623,
			0 0 1.3rem 0.25rem rgba(245, 166, 35, 0.6),
			0 0.42rem 0 #2c6fa3,
			0 0.75rem 1.1rem rgba(20, 60, 100, 0.3);
	}

	.sr-river {
		position: relative;
		z-index: 3;
		max-width: 30rem;
		margin: 1.05rem auto 0;
		padding: 0.95rem 0.75rem 0.85rem;
		border-radius: 1.2rem;
		border: 2px solid #6bb6e6;
		background:
			repeating-linear-gradient(
				170deg,
				rgba(255, 255, 255, 0.22) 0 0.45rem,
				transparent 0.45rem 1.15rem
			),
			linear-gradient(180deg, #9ed9f7, #5aa9e6 55%, #3f8fd0);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.45),
			0 0.35rem 0.7rem rgba(40, 80, 120, 0.22);
	}

	.sr-answers {
		gap: 0.8rem 0.9rem;
		max-width: 25rem;
		margin: 0 auto;
	}

	.sr-opt {
		min-height: 4.15rem;
		padding: 0.45rem 0.6rem;
		border-radius: 999px;
		border: 2px solid #8f8674;
		background:
			radial-gradient(circle at 30% 25%, rgba(255, 255, 255, 0.55), transparent 42%),
			radial-gradient(circle at 80% 74%, rgba(120, 180, 120, 0.35), transparent 42%),
			linear-gradient(180deg, #ece7db, #bdb5a3);
		color: #4a342e;
		box-shadow:
			0 0.3rem 0 #8a8170,
			0 0.5rem 0.75rem rgba(20, 55, 85, 0.28),
			inset 0 -0.12rem 0 rgba(120, 112, 96, 0.3);
	}

	.sr-opt::after {
		content: '';
		position: absolute;
		inset: -0.34rem;
		border-radius: 999px;
		border: 2px solid rgba(255, 255, 255, 0);
		pointer-events: none;
	}

	.sr-opt.good {
		animation: sr-stone-hop 600ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sr-opt.good::after {
		border-color: rgba(255, 255, 255, 0.9);
		animation: sr-ripple 600ms ease-out both;
	}

	@keyframes sr-stone-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.48rem) scale(1.06);
		}
		70% {
			transform: translateY(0.05rem) scale(1.02);
		}
		100% {
			transform: translateY(-0.1rem) scale(1.03);
		}
	}

	@keyframes sr-ripple {
		0% {
			transform: scale(0.94);
			opacity: 0.9;
		}
		100% {
			transform: scale(1.22);
			opacity: 0;
		}
	}

	.sr-lily {
		position: absolute;
		z-index: 1;
		width: 1.4rem;
		height: 0.7rem;
		border-radius: 50%;
		background: #6bb86c;
		box-shadow: inset -0.2rem 0.1rem 0 rgba(255, 255, 255, 0.2);
		opacity: 0.85;
	}

	.sr-lily-1 {
		top: 0.4rem;
		left: 0.8rem;
	}

	.sr-lily-2 {
		right: 1rem;
		bottom: 0.3rem;
		transform: scale(0.85);
	}

	.sr-reed {
		position: absolute;
		z-index: 4;
		bottom: 0.15rem;
		width: 0.34rem;
		height: 1.45rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #7bc46f, #4b944f);
		box-shadow:
			0.45rem 0.25rem 0 -0.06rem #5da85f,
			-0.4rem 0.35rem 0 -0.08rem #6bb86c;
		pointer-events: none;
	}

	.sr-reed-1 {
		left: 0.35rem;
	}

	.sr-reed-2 {
		right: 0.35rem;
		bottom: 0.3rem;
		transform: scale(0.9);
	}

	/* ── C — Campfire trail lanterns (cl-) ─────────────────────────────────── */
	.cl-stage {
		background: linear-gradient(
			180deg,
			#243364 0%,
			#3c4580 26%,
			#6a5b9a 48%,
			#c97b63 68%,
			#4d7a52 74%,
			#2f5238 100%
		);
		padding: 0.45rem 0.6rem 0.95rem;
	}

	.cl-moon {
		position: absolute;
		top: 0.6rem;
		right: 1.3rem;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		background: #fff2b8;
		box-shadow:
			0 0 1.3rem rgba(255, 235, 160, 0.7),
			inset -0.6rem 0.27rem 0 0 #3c4580;
		animation: fp-sun-pulse 4.2s ease-in-out infinite;
	}

	.cl-star {
		position: absolute;
		width: 0.28rem;
		height: 0.28rem;
		border-radius: 50%;
		background: #fff7d6;
		box-shadow: 0 0 0.35rem rgba(255, 247, 214, 0.8);
		animation: fp-twinkle 2.6s ease-in-out infinite;
	}

	.cl-star-1 {
		top: 0.85rem;
		left: 32%;
	}

	.cl-star-2 {
		top: 1.75rem;
		left: 58%;
		width: 0.22rem;
		height: 0.22rem;
		animation-delay: -0.8s;
	}

	.cl-star-3 {
		top: 0.55rem;
		right: 34%;
		width: 0.2rem;
		height: 0.2rem;
		animation-delay: -1.6s;
	}

	.cl-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.cl-hill-1 {
		bottom: 0;
		left: -10%;
		width: 64%;
		height: 4.6rem;
		background: #335f43;
	}

	.cl-hill-2 {
		bottom: 0;
		right: -12%;
		width: 68%;
		height: 4rem;
		background: #3a6b4a;
	}

	.cl-tent {
		position: absolute;
		left: 5%;
		top: 5.7rem;
		width: 0;
		height: 0;
		border-left: 1.9rem solid transparent;
		border-right: 1.9rem solid transparent;
		border-bottom: 2.5rem solid #e8a25a;
		filter: drop-shadow(0 0.22rem 0.25rem rgba(0, 0, 0, 0.3));
		z-index: 1;
	}

	.cl-tent::after {
		content: '';
		position: absolute;
		left: -0.55rem;
		top: 0.8rem;
		width: 0;
		height: 0;
		border-left: 0.55rem solid transparent;
		border-right: 0.55rem solid transparent;
		border-bottom: 1rem solid #7a4b2a;
	}

	.cl-fire {
		position: absolute;
		right: 7%;
		top: 6.1rem;
		width: 1.7rem;
		height: 1.7rem;
		z-index: 1;
	}

	.cl-fire::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: -0.15rem;
		height: 0.42rem;
		border-radius: 999px;
		background: #6b4426;
		box-shadow:
			0.3rem -0.16rem 0 -0.06rem #8a5a32,
			-0.3rem -0.16rem 0 -0.06rem #8a5a32;
		z-index: 2;
	}

	.cl-fire i {
		position: absolute;
		left: 50%;
		bottom: 0.12rem;
		width: 1.05rem;
		height: 1.4rem;
		border-radius: 50% 50% 46% 46% / 66% 66% 34% 34%;
		background: radial-gradient(
			circle at 50% 74%,
			#fff3b0 0 22%,
			#ffd166 40%,
			#f5a623 68%,
			#e4574f 100%
		);
		box-shadow: 0 0 0.9rem rgba(245, 166, 35, 0.7);
		transform-origin: 50% 100%;
		animation: fp-fire-flicker 1.5s ease-in-out infinite;
	}

	.cl-bunny::before {
		content: '';
		position: absolute;
		top: -0.12rem;
		right: 0.02rem;
		width: 0;
		height: 0;
		border-left: 0.46rem solid transparent;
		border-right: 0.46rem solid transparent;
		border-bottom: 0.9rem solid #5aa9e6;
		transform: rotate(26deg);
		z-index: 2;
	}

	.cl-bunny::after {
		content: '';
		position: absolute;
		top: -0.2rem;
		right: -0.08rem;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #fff6dc;
		box-shadow: 0 0 0.3rem #ffe9a8;
		z-index: 2;
	}

	.cl-board {
		border: 3px solid #2b1d14;
		background: linear-gradient(180deg, #7a5232, #4a2e1c);
		box-shadow:
			0 0 0 0.2rem #ffcf6b,
			0 0 1.5rem 0.35rem rgba(255, 190, 80, 0.5),
			0 0.45rem 0 #2a1c12,
			0 0.75rem 1rem rgba(0, 0, 0, 0.35);
	}

	.cl-board::before,
	.cl-board::after {
		content: '';
		position: absolute;
		z-index: 4;
		top: -0.36rem;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fffbe0, #ffd166 60%, #f5a623);
		box-shadow: 0 0 0.55rem 0.15rem rgba(255, 209, 102, 0.85);
		pointer-events: none;
	}

	.cl-board::before {
		left: 12%;
	}

	.cl-board::after {
		right: 12%;
	}

	.cl-board .fp-map {
		box-shadow: 0 0 0 2px #ffe3a3;
	}

	.cl-board.lit {
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 1.6rem 0.4rem rgba(245, 166, 35, 0.7),
			0 0.45rem 0 #2a1c12,
			0 0.75rem 1rem rgba(0, 0, 0, 0.35);
	}

	.cl-answers {
		gap: 0.95rem 0.85rem;
		max-width: 28rem;
		margin-top: 1.25rem;
	}

	.cl-opt {
		min-height: 4.2rem;
		padding: 0.52rem 0.5rem 0.42rem;
		border-radius: 0.7rem 0.7rem 1.15rem 1.15rem;
		border: 2px solid #8a5a2b;
		background:
			radial-gradient(circle at 50% 28%, rgba(255, 244, 200, 0.78), transparent 58%),
			linear-gradient(180deg, #ffd166, #f5a623 60%, #d9820b);
		color: #4a2c14;
		text-shadow: 0 1px 0 rgba(255, 244, 200, 0.55);
		box-shadow:
			0 0 0 0.18rem rgba(255, 209, 102, 0.32),
			0 0.3rem 0 #9c5c14,
			0 0 1.1rem rgba(255, 190, 80, 0.45);
	}

	.cl-opt::before {
		content: '';
		position: absolute;
		top: -0.42rem;
		left: 50%;
		width: 2.3rem;
		height: 0.5rem;
		border-radius: 0.35rem 0.35rem 0.15rem 0.15rem;
		background: linear-gradient(180deg, #5d4037, #3e2723);
		transform: translateX(-50%);
		pointer-events: none;
	}

	.cl-opt.good {
		animation: cl-lantern-lift 620ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes cl-lantern-lift {
		0% {
			transform: translateY(0) rotate(0deg) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) rotate(-2deg) scale(1.06);
		}
		70% {
			transform: translateY(0.04rem) rotate(1.5deg) scale(1.02);
		}
		100% {
			transform: translateY(-0.12rem) rotate(0deg) scale(1.04);
		}
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.fp-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 0.95rem 0.7rem 1.05rem;
	}

	.fp-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.6rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.5rem 0.95rem;
		border: 3px dashed rgb(201, 154, 94);
		border-radius: 1.1rem;
		background: rgb(255, 250, 240);
	}

	.fp-win-cue {
		display: block;
		width: 4.6rem;
		height: 4.6rem;
	}

	.fp-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fp-done h2 {
		margin: 0 0 0.25rem;
		font-size: 1.6rem;
	}

	.fp-done p {
		margin: 0 0 0.55rem;
		color: var(--ink-soft);
		font-weight: 600;
	}

	.fp-win-goal {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		margin: 0.1rem 0 0.35rem;
	}

	.fp-chip {
		display: inline-flex;
		align-items: center;
		gap: 0.25em;
		padding: 0.18em 0.62em;
		border-radius: 999px;
		border: 2px solid #ffffff;
		color: #ffffff;
		font-size: 0.82rem;
		font-weight: 900;
		letter-spacing: 0.04em;
		line-height: 1.15;
		text-shadow: 0 1px 0 rgba(0, 0, 0, 0.25);
	}

	.fp-chip-start {
		background: linear-gradient(180deg, #3aa0f0, #1677d2);
		box-shadow: 0 0.16rem 0 #0f5aa3;
	}

	.fp-chip-goal {
		background: linear-gradient(180deg, #57bf62, #2f9e44);
		box-shadow: 0 0.16rem 0 #1f7a33;
	}

	.fp-chip i {
		display: block;
		width: 0.62em;
		height: 0.62em;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #f4fbff, #bfe3ff);
	}

	.fp-chip b {
		color: #fff7c2;
	}

	.fp-win-arrow {
		color: #b4651a;
		font-size: 1.15rem;
		font-weight: 900;
	}

	.fp-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 0.2rem 0 0.65rem;
		color: #f5a623;
		font-size: 1.5rem;
		line-height: 1;
	}

	.fp-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.fp-play-again {
		font-size: 1.2rem;
		min-height: 3.5rem;
		padding: 0.7rem 1.9rem;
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
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.6rem;
		max-width: 30rem;
		margin: 0 auto;
	}

	.cue-item {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		min-width: 0;
	}

	.cue-art {
		position: relative;
		display: block;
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
		position: absolute;
		inset: 0.35rem;
		display: block;
		width: calc(100% - 0.7rem);
		height: calc(100% - 0.7rem);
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
			font-size: 0.78rem;
		}

		.proto-tab-copy small {
			font-size: 0.64rem;
		}

		.proto-play-card {
			padding: 0.9rem 0.75rem 0.7rem;
		}

		.fp-head-row {
			justify-content: center;
		}

		.proto-title {
			font-size: 1.5rem;
		}

		.fp-prompt {
			font-size: 1.5rem;
		}

		.fp-hint {
			font-size: 0.88rem;
		}

		.fp-stage {
			border-radius: 1.15rem;
		}

		.sg-stage,
		.sr-stage,
		.cl-stage {
			padding: 0.35rem 0.5rem 0.8rem;
		}

		.fp-bunny {
			top: 0.42rem;
			left: 0.55rem;
			width: 3rem;
			height: 3rem;
		}

		.fp-board-row {
			padding-top: 3.2rem;
		}

		.fp-map-wrap {
			width: min(100%, 16.4rem);
			padding: 0.4rem;
			border-radius: 1.1rem;
		}

		.fp-badge {
			font-size: clamp(0.58rem, 3.6cqw, 0.84rem);
		}

		.fp-answers {
			gap: 0.55rem 0.55rem;
			margin-top: 0.8rem;
		}

		.fp-answers > .fp-opt:last-child:nth-child(odd) {
			width: calc(50% - 0.275rem);
		}

		.fp-opt-arrow {
			font-size: 1.7rem;
		}

		.fp-opt-label {
			font-size: 0.95rem;
		}

		.sg-sun,
		.sr-sun {
			top: 0.45rem;
			right: 0.85rem;
			width: 2.1rem;
			height: 2.1rem;
		}

		.sg-cloud-1,
		.sr-cloud-1 {
			top: 0.7rem;
			left: 29%;
			width: 2.9rem;
			height: 0.82rem;
		}

		.sg-cloud-2,
		.sr-cloud-2 {
			top: 1.75rem;
			left: 55%;
			width: 2.1rem;
			height: 0.62rem;
		}

		.sg-hill-1,
		.sr-hill-1 {
			top: 2.2rem;
			height: 3.6rem;
		}

		.sg-hill-2,
		.sr-hill-2 {
			top: 1.9rem;
			height: 3.9rem;
		}

		.sg-tree-1,
		.sr-tree-1 {
			top: 4.15rem;
			left: 3%;
			transform: scale(0.74);
		}

		.sg-tree-2,
		.sr-tree-2 {
			top: 4.35rem;
			right: 3%;
			transform: scale(0.64);
		}

		.sg-flower {
			display: none;
		}

		.sg-butterfly {
			top: 1.15rem;
			left: 60%;
		}

		.sg-opt,
		.sr-opt,
		.cl-opt {
			min-height: 3.9rem;
			padding: 0.35rem 0.4rem;
		}

		.cl-opt {
			padding-top: 0.46rem;
		}

		.sr-river {
			margin-top: 0.95rem;
			padding: 0.85rem 0.55rem 0.75rem;
			border-radius: 1rem;
		}

		.sr-answers {
			gap: 0.7rem 0.6rem;
		}

		.cl-answers {
			gap: 0.9rem 0.65rem;
			margin-top: 1.15rem;
		}

		.cl-moon {
			top: 0.45rem;
			right: 0.85rem;
			width: 1.95rem;
			height: 1.95rem;
			box-shadow:
				0 0 1rem rgba(255, 235, 160, 0.7),
				inset -0.5rem 0.22rem 0 0 #3c4580;
		}

		.cl-tent {
			left: 4%;
			top: 5.05rem;
			transform: scale(0.8);
			transform-origin: left top;
		}

		.cl-fire {
			right: 6%;
			top: 5.85rem;
			transform: scale(0.84);
			transform-origin: right top;
		}

		.fp-win-cue {
			width: 3.7rem;
			height: 3.7rem;
		}

		.fp-done h2 {
			font-size: 1.35rem;
		}

		.fp-win-stars {
			font-size: 1.25rem;
		}

		.cue-grid {
			gap: 0.45rem;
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
		.proto-shell :global(.idle-pulse),
		.proto-shell :global(.idle-bob-btn),
		.sg-sun,
		.sg-cloud,
		.sg-tree,
		.sg-flower,
		.sg-butterfly,
		.sg-bunny.hop,
		.sg-board.lit,
		.sg-opt.good,
		.sr-sun,
		.sr-cloud,
		.sr-tree,
		.sr-bunny.hop,
		.sr-board.lit,
		.sr-opt.good,
		.sr-opt.good::after,
		.sr-lily,
		.cl-moon,
		.cl-star,
		.cl-fire i,
		.cl-bunny.hop,
		.cl-board.lit,
		.cl-opt.good,
		.path-opt.wrong,
		.fp-ring,
		.fp-trace,
		.fp-guide,
		.fp-feedback,
		.fp-burst,
		.fp-spark,
		.fp-win-art,
		.fp-win-cue :global(svg) {
			animation: none !important;
		}

		.path-opt.good,
		.path-opt.wrong,
		.sg-bunny.hop,
		.sr-bunny.hop,
		.cl-bunny.hop,
		.fp-spark {
			transform: none !important;
		}

		.fp-burst {
			display: none !important;
		}

		.fp-map.lit .fp-trace {
			opacity: 1;
			transform: none !important;
		}

		.fp-map.lit .fp-guide {
			left: var(--goal-x);
			top: var(--goal-y);
			opacity: 1;
		}
	}
</style>
