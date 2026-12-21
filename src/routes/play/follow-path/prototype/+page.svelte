<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Follow the path redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), validated against PATH_LEVELS +
	 * pickRounds + LAYOUT_ANSWER and reusing only shared PathArt, FruitArt
	 * (apple + watermelon), BunnyFace (face.happy) and Confetti:
	 *   A Signpost compass garden (sg-) — wooden signposts around the map.
	 *   B Stepping-stone river (sr-) — stepping stones in a 2×2 river grid.
	 *   C Campfire trail lanterns (cm-) — glowing lantern markers at night camp.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		PATH_ARROW,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		TRAY_LAYOUTS,
		isPrototypeKey,
		mechanicConfig,
		type FollowPathDemoBoard,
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

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/follow-path', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<PathDir | null>(null);
	let wrongDir = $state<PathDir | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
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
				} else {
					board += 1;
				}
			});
		} else {
			picked = dir;
			wrongDir = dir;
			feedback = 'wrong';
			misses += 1;
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongDir = null;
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
	function boardSummary(b: FollowPathDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.layout} / ${b.optionCount} choices · → ${b.answer}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : promptText,
		round: done ? '—' : `L${current.level} · ${current.layout} → ${current.answer}`,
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
		<div class="fp-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Follow the path redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Follow the path — mechanics</h1>
		<p>
			Learning goal: <strong>{m.path_desc()}</strong> Existing shape: one maze fork with a localized
			prompt <code>path_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>), hint <code>path_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>) and direction labels
			<code>path_up</code>/<code>path_down</code>/<code>path_left</code>/<code>path_right</code>
			(<strong class="proto-labels">
				“{labelFor('up')} · {labelFor('down')} · {labelFor('left')} · {labelFor('right')}”
			</strong>). <code>PATH_LEVELS</code> sets the allowed layouts and <code>optionCount</code>;
			<code>LAYOUT_ANSWER</code> maps each layout to its exit and <code>pickRounds</code> deals
			<code>PATH_ROUNDS</code>
			({TOTAL_HONEY_PIPS}) rounds. This round prototypes three genuinely different mechanics over
			the same four demo boards mirroring the level ladder (levels 1, 4, 7, 10) and validated
			against
			<code>PATH_LEVELS</code>/<code>pickRounds</code>/<code>LAYOUT_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Signpost compass garden</strong>
			— a sunny garden crossroads with sky, sun, clouds, hills, trees, flowers, a butterfly and the shared
			Bunny as guide; the fork map sits in a wooden frame with wooden signposts placed up, down, left
			and right around it. Tap the signpost pointing the way: its arrow and localized direction word light
			up with a honey ring and green border, the map glows, 6 sparks fly and Bunny hops.
			<strong>B Stepping-stone river</strong>
			— a sunny river crossing with the fork map on a wooden stand and stepping stones laid in a 2×2 grid
			across the water. Tap the stone with the arrow that points toward the green goal: the stone lights
			honey and green, hops, the map glows, 6 sparks fly and Bunny hops.
			<strong>C Campfire trail lanterns</strong>
			— a cozy night camp with a moon, twinkling stars, tent, campfire, the fork map lit by firelight
			and glowing trail lanterns in a row. Tap the lantern that points the way: it lights honey and green,
			lifts, the map glows, 6 sparks fly and Bunny hops. Every right answer gives localized
			<code>correctTap</code> “{m.correctTap()}”, 6 sparks, a 140 ms pip fill inside a 1040 ms
			correct hold (the hold pip waits empty, then fills, and the board advances when the hold
			ends); every wrong answer gives localized <code>tryAgain</code> “{m.tryAgain()}” with a coral
			wobble and a 900 ms lock on the options (no fail state, misses counted). The 4th-board win
			card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and Play
			again. Shared art only: <code>PathArt</code>, <code>FruitArt</code> (apple + watermelon),
			<code>BunnyFace</code> (<code>face.happy</code>) and <code>Confetti</code> — existing shared components
			and art keys, no new art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Follow the path mechanics">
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
				<h2 class="proto-title">{m.path_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips fp-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip fp-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="fp-prompt">
					<strong class="fp-prompt-word">{promptText}</strong>
				</p>
				<p class="fp-hint">{hintText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Signpost compass garden ─────────────────────────── -->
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
						<div class="sg-scene" aria-hidden="true">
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
						<div class="sg-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="sg-compass" role="group" aria-label={promptText}>
							<div class="sg-map" class:lit={correct} aria-hidden="true">
								<PathArt layout={current.layout} />
							</div>
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								<button
									class="path-opt sg-opt sg-dir-{option}"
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
										{@render sparks('sg-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Stepping-stone river ─────────────────────────────── -->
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
						<div class="sr-scene" aria-hidden="true">
							<span class="sr-sun"></span>
							<span class="sr-cloud sr-cloud-1"></span>
							<span class="sr-cloud sr-cloud-2"></span>
							<span class="sr-hill sr-hill-1"></span>
							<span class="sr-hill sr-hill-2"></span>
							<span class="sr-tree sr-tree-1"></span>
							<span class="sr-tree sr-tree-2"></span>
						</div>
						<div class="sr-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="sr-top">
							<div class="sr-map" class:lit={correct} aria-hidden="true">
								<PathArt layout={current.layout} />
							</div>
						</div>
						<div class="sr-river" role="group" aria-label={promptText}>
							<span class="sr-lily sr-lily-1" aria-hidden="true"></span>
							<span class="sr-lily sr-lily-2" aria-hidden="true"></span>
							<span class="sr-reed sr-reed-1" aria-hidden="true"></span>
							<span class="sr-reed sr-reed-2" aria-hidden="true"></span>
							<div class="sr-stones">
								{#each current.options as option, index (option)}
									{@const chosen = correct && option === current.answer}
									<button
										class="path-opt sr-opt"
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
											{@render sparks('sr-burst')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Campfire trail lanterns ──────────────────────────── -->
				<div
					class="fp-stage cm-stage"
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
						<div class="cm-scene" aria-hidden="true">
							<span class="cm-moon"></span>
							<span class="cm-star cm-star-1"></span>
							<span class="cm-star cm-star-2"></span>
							<span class="cm-star cm-star-3"></span>
							<span class="cm-hill cm-hill-1"></span>
							<span class="cm-hill cm-hill-2"></span>
							<span class="cm-tent"></span>
							<span class="cm-fire"><i></i></span>
						</div>
						<div class="cm-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="cm-map" class:lit={correct} aria-hidden="true">
							<PathArt layout={current.layout} />
						</div>
						<div
							class="cm-markers"
							role="group"
							aria-label={promptText}
							style={`--opts:${current.options.length}`}
						>
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								<button
									class="path-opt cm-opt"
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
										{@render sparks('cm-burst')}
									{/if}
								</button>
							{/each}
						</div>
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
					<dt>Prompt</dt>
					<dd data-state="prompt">{statePanel.prompt}</dd>
				</div>
				<div>
					<dt>Round</dt>
					<dd data-state="round">{statePanel.round}</dd>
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
				shared components and art keys, no new art keys or messages in this mechanics round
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

	.fp-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.fp-pips .fp-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.fp-pips .fp-pip.full {
		transform: scale(1.12);
	}

	.fp-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.fp-prompt-word {
		color: #b4651a;
	}

	.fp-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.fp-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared mechanics ──────────────────────────────────────────────────── */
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

	.path-opt {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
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
		font-size: 1.35rem;
		font-weight: 800;
		line-height: 1;
		pointer-events: none;
	}

	.fp-opt-label {
		display: block;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1.12;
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

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.sg-bunny,
	.sr-bunny,
	.cm-bunny {
		position: absolute;
		z-index: 4;
		pointer-events: none;
	}

	.sg-bunny :global(svg),
	.sr-bunny :global(svg),
	.cm-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sg-bunny.hop,
	.sr-bunny.hop,
	.cm-bunny.hop {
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

	/* ── A — Signpost compass garden (sg-) ─────────────────────────────────── */
	.sg-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#dff1ff 22%,
			#d4efc0 44%,
			#a9d888 68%,
			#8fc46e 100%
		);
		padding: 0.4rem 0.55rem 0.75rem;
	}

	.sg-scene,
	.sr-scene,
	.cm-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.sg-sun,
	.sr-sun {
		position: absolute;
		top: 0.6rem;
		right: 1.4rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: fp-sun-pulse 3.6s ease-in-out infinite;
	}

	.sg-cloud,
	.sr-cloud {
		position: absolute;
		width: 3.8rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.2rem 0.32rem 0 -0.18rem #ffffff,
			-1rem 0.32rem 0 -0.28rem #ffffff;
		animation: fp-cloud-drift 11s ease-in-out infinite alternate;
	}

	.sg-cloud-1,
	.sr-cloud-1 {
		top: 1.05rem;
		left: 31%;
	}

	.sg-cloud-2,
	.sr-cloud-2 {
		top: 2.2rem;
		left: 56%;
		width: 2.7rem;
		height: 0.78rem;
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
		height: 4.1rem;
		background: #b4dd8c;
	}

	.sg-hill-2,
	.sr-hill-2 {
		top: 2.3rem;
		right: -10%;
		width: 68%;
		height: 4.5rem;
		background: #9fd175;
	}

	.sg-tree,
	.sr-tree {
		position: absolute;
		width: 1.6rem;
		height: 2.8rem;
		z-index: 2;
	}

	.sg-tree::before,
	.sr-tree::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.42rem;
		height: 0.95rem;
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
		width: 1.6rem;
		height: 1.9rem;
		border-radius: 50% 50% 46% 46%;
		background: radial-gradient(circle at 38% 30%, #8fce7f, #5da85f 65%, #4b944f);
		box-shadow:
			-0.42rem 0.55rem 0 -0.28rem #67b469,
			0.42rem 0.55rem 0 -0.28rem #67b469;
		transform: translateX(-50%);
	}

	.sg-tree-1,
	.sr-tree-1 {
		top: 4.35rem;
		left: 6%;
	}

	.sg-tree-2,
	.sr-tree-2 {
		top: 4.55rem;
		right: 6%;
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
		left: 0.7rem;
		bottom: 0.55rem;
	}

	.sg-flower-2 {
		right: 0.8rem;
		bottom: 0.6rem;
	}

	.sg-flower-3 {
		top: 4.7rem;
		right: 19%;
	}

	.sg-butterfly {
		position: absolute;
		z-index: 2;
		top: 1.55rem;
		left: 52%;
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

	.sg-bunny {
		top: 0.85rem;
		left: 1.1rem;
		width: 4rem;
		height: 4rem;
	}

	.sg-compass {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		grid-template-areas:
			'. up .'
			'left map right'
			'. down .';
		align-items: center;
		justify-items: center;
		gap: 0.32rem 0.5rem;
		max-width: 31rem;
		margin: 0 auto;
		padding-top: 4.7rem;
	}

	.sg-map {
		grid-area: map;
		width: 100%;
		max-width: 9.6rem;
		padding: 0.32rem;
		border-radius: 1rem;
		border: 3px solid #b97c42;
		background: linear-gradient(180deg, #f6e3be, #e8c78f);
		box-shadow:
			0 0.35rem 0 #8f5b28,
			0 0.6rem 0.9rem rgba(80, 50, 20, 0.2);
		transition: background-color 200ms ease;
	}

	.sg-map :global(svg) {
		display: block;
		width: 100%;
		height: auto;
		border-radius: 0.65rem;
	}

	.sg-map.lit {
		border-color: #5da85f;
		box-shadow:
			0 0.35rem 0 #8f5b28,
			0 0 0 0.22rem #f5a623,
			0 0 1.4rem 0.25rem rgba(245, 166, 35, 0.65);
	}

	.sg-opt {
		flex-direction: column;
		gap: 0.05rem;
		min-width: 4.6rem;
		min-height: 3.15rem;
		padding: 0.28rem 0.45rem;
		border-radius: 0.75rem;
		border: 2px solid #8f5b28;
		background:
			repeating-linear-gradient(90deg, rgba(255, 240, 210, 0.25) 0 0.5rem, transparent 0.5rem 1rem),
			linear-gradient(180deg, #e2b376, #b97c42);
		color: #fffaf0;
		text-shadow: 0 1px 0 rgba(90, 52, 20, 0.55);
		box-shadow:
			0 0.28rem 0 #7e4f22,
			0 0.45rem 0.7rem rgba(80, 45, 15, 0.22);
	}

	.sg-opt[data-dir='up'] {
		grid-area: up;
	}

	.sg-opt[data-dir='down'] {
		grid-area: down;
	}

	.sg-opt[data-dir='left'] {
		grid-area: left;
	}

	.sg-opt[data-dir='right'] {
		grid-area: right;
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

	/* ── B — Stepping-stone river (sr-) ────────────────────────────────────── */
	.sr-stage {
		background: linear-gradient(
			180deg,
			#c6e8fb 0%,
			#e6f5ff 22%,
			#d7f0c5 44%,
			#a9d888 70%,
			#8fc46e 100%
		);
		padding: 0.4rem 0.55rem 0.75rem;
	}

	.sr-bunny {
		top: 0.85rem;
		left: 1.1rem;
		width: 4rem;
		height: 4rem;
	}

	.sr-top {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		padding-top: 4.35rem;
	}

	.sr-map {
		width: clamp(7.2rem, 32vw, 9.8rem);
		padding: 0.32rem;
		border-radius: 1rem;
		border: 3px solid #b97c42;
		background: linear-gradient(180deg, #f6e3be, #e8c78f);
		box-shadow:
			0 0.35rem 0 #8f5b28,
			0 0.6rem 0.9rem rgba(80, 50, 20, 0.2);
		transition: background-color 200ms ease;
	}

	.sr-map :global(svg) {
		display: block;
		width: 100%;
		height: auto;
		border-radius: 0.65rem;
	}

	.sr-map.lit {
		border-color: #5da85f;
		box-shadow:
			0 0.35rem 0 #8f5b28,
			0 0 0 0.22rem #f5a623,
			0 0 1.4rem 0.25rem rgba(245, 166, 35, 0.65);
	}

	.sr-river {
		position: relative;
		z-index: 3;
		max-width: 34rem;
		margin: 0.55rem auto 0;
		padding: 0.65rem 0.6rem 0.75rem;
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

	.sr-stones {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.5rem 0.75rem;
		max-width: 27rem;
		margin: 0 auto;
	}

	.sr-opt {
		width: 100%;
		min-height: 3.15rem;
		padding: 0.3rem 0.55rem;
		border-radius: 999px;
		border: 2px solid #8f8674;
		background:
			radial-gradient(circle at 30% 25%, rgba(255, 255, 255, 0.55), transparent 42%),
			linear-gradient(180deg, #ece7db, #bdb5a3);
		color: #4a342e;
		box-shadow:
			0 0.3rem 0 #8a8170,
			0 0.45rem 0.7rem rgba(20, 55, 85, 0.25),
			inset 0 -0.12rem 0 rgba(120, 112, 96, 0.3);
	}

	.sr-opt:last-child:nth-child(odd) {
		grid-column: 1 / -1;
		justify-self: center;
		width: calc(50% - 0.375rem);
	}

	.sr-opt.good {
		animation: sr-stone-hop 600ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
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
		z-index: 3;
		bottom: 0.2rem;
		width: 0.34rem;
		height: 1.5rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #7bc46f, #4b944f);
		box-shadow:
			0.45rem 0.25rem 0 -0.06rem #5da85f,
			-0.4rem 0.35rem 0 -0.08rem #6bb86c;
		pointer-events: none;
	}

	.sr-reed-1 {
		left: 0.25rem;
	}

	.sr-reed-2 {
		right: 0.25rem;
		bottom: 0.35rem;
		transform: scale(0.9);
	}

	/* ── C — Campfire trail lanterns (cm-) ─────────────────────────────────── */
	.cm-stage {
		background: linear-gradient(
			180deg,
			#243364 0%,
			#3c4580 26%,
			#6a5b9a 48%,
			#c97b63 68%,
			#4d7a52 72%,
			#2f5238 100%
		);
		padding: 0.4rem 0.55rem 0.8rem;
	}

	.cm-moon {
		position: absolute;
		top: 0.7rem;
		right: 1.5rem;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 50%;
		background: #fff2b8;
		box-shadow:
			0 0 1.3rem rgba(255, 235, 160, 0.7),
			inset -0.62rem 0.28rem 0 0 #3c4580;
		animation: fp-sun-pulse 4.2s ease-in-out infinite;
	}

	.cm-star {
		position: absolute;
		width: 0.28rem;
		height: 0.28rem;
		border-radius: 50%;
		background: #fff7d6;
		box-shadow: 0 0 0.35rem rgba(255, 247, 214, 0.8);
		animation: fp-twinkle 2.6s ease-in-out infinite;
	}

	.cm-star-1 {
		top: 0.85rem;
		left: 34%;
	}

	.cm-star-2 {
		top: 1.7rem;
		left: 58%;
		animation-delay: -0.8s;
		width: 0.22rem;
		height: 0.22rem;
	}

	.cm-star-3 {
		top: 0.55rem;
		right: 36%;
		animation-delay: -1.6s;
		width: 0.2rem;
		height: 0.2rem;
	}

	.cm-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.cm-hill-1 {
		bottom: 0;
		left: -10%;
		width: 64%;
		height: 4.4rem;
		background: #335f43;
	}

	.cm-hill-2 {
		bottom: 0;
		right: -12%;
		width: 68%;
		height: 3.8rem;
		background: #3a6b4a;
	}

	.cm-tent {
		position: absolute;
		left: 9%;
		top: 5.6rem;
		width: 0;
		height: 0;
		border-left: 1.9rem solid transparent;
		border-right: 1.9rem solid transparent;
		border-bottom: 2.5rem solid #e8a25a;
		filter: drop-shadow(0 0.22rem 0.25rem rgba(0, 0, 0, 0.3));
		z-index: 1;
	}

	.cm-tent::after {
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

	.cm-fire {
		position: absolute;
		right: 11%;
		top: 6.4rem;
		width: 1.7rem;
		height: 1.7rem;
		z-index: 1;
	}

	.cm-fire::before {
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

	.cm-fire i {
		position: absolute;
		left: 50%;
		bottom: 0.12rem;
		width: 1.05rem;
		height: 1.4rem;
		border-radius: 60% 60% 50% 50% / 70% 70% 35% 35%;
		background: radial-gradient(
			circle at 50% 72%,
			#fff3b0 0 22%,
			#ffd24a 30%,
			#f5a623 60%,
			#e4574f 100%
		);
		box-shadow: 0 0 0.9rem rgba(255, 180, 70, 0.75);
		transform: translateX(-50%);
		transform-origin: 50% 100%;
		animation: fp-fire-flicker 900ms ease-in-out infinite;
	}

	.cm-bunny {
		top: 0.85rem;
		left: 1.1rem;
		width: 4rem;
		height: 4rem;
	}

	.cm-map {
		position: relative;
		z-index: 3;
		width: clamp(7.2rem, 30vw, 9.8rem);
		margin: 4.35rem auto 0;
		padding: 0.32rem;
		border-radius: 1rem;
		border: 3px solid #f0c36b;
		background: linear-gradient(180deg, #fbe8bf, #e8c78f);
		box-shadow:
			0 0.35rem 0 #7e4f22,
			0 0 0 0.22rem rgba(255, 196, 96, 0.35),
			0 0 1.6rem 0.3rem rgba(255, 180, 80, 0.55);
		transition: background-color 200ms ease;
	}

	.cm-map :global(svg) {
		display: block;
		width: 100%;
		height: auto;
		border-radius: 0.65rem;
	}

	.cm-map.lit {
		border-color: #5da85f;
		box-shadow:
			0 0.35rem 0 #7e4f22,
			0 0 0 0.22rem #f5a623,
			0 0 1.7rem 0.35rem rgba(245, 166, 35, 0.75);
	}

	.cm-markers {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(var(--opts, 3), minmax(0, 1fr));
		gap: 0.45rem;
		max-width: 30rem;
		margin: 0.7rem auto 0;
		padding: 0 0.1rem;
	}

	.cm-opt {
		flex-direction: column;
		gap: 0.05rem;
		min-width: 0;
		min-height: 3.4rem;
		padding: 0.28rem 0.2rem 0.32rem;
		border-radius: 0.7rem 0.7rem 1.25rem 1.25rem;
		border: 2px solid #f0c36b;
		background:
			radial-gradient(circle at 50% 18%, rgba(255, 240, 190, 0.8), transparent 45%),
			linear-gradient(180deg, #fff6d8, #f2cf8b);
		color: #5a3620;
		box-shadow:
			0 0.28rem 0 #a86d34,
			0 0 0.9rem rgba(255, 190, 90, 0.4);
	}

	.cm-opt::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 0.5rem;
		height: 0.42rem;
		border-radius: 0.2rem 0.2rem 0 0;
		background: #8a5a32;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.cm-opt.good {
		animation: cm-lantern-lift 640ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes cm-lantern-lift {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.07) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.04rem) scale(1.02) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.04);
		}
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.fp-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.fp-win-art {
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

	.fp-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.fp-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fp-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.fp-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.fp-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.fp-done p {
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

		.fp-prompt {
			font-size: 1.32rem;
		}

		.fp-hint {
			font-size: 0.84rem;
		}

		.fp-stage {
			border-radius: 1.15rem;
		}

		.sg-bunny,
		.sr-bunny,
		.cm-bunny {
			top: 0.7rem;
			left: 0.65rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.sg-sun,
		.sr-sun {
			top: 0.55rem;
			right: 0.9rem;
			width: 2.2rem;
			height: 2.2rem;
		}

		.cm-moon {
			top: 0.55rem;
			right: 0.9rem;
			width: 2rem;
			height: 2rem;
			box-shadow:
				0 0 1rem rgba(255, 235, 160, 0.7),
				inset -0.52rem 0.22rem 0 0 #3c4580;
		}

		.sg-cloud-1,
		.sr-cloud-1 {
			top: 0.95rem;
			left: 30%;
			width: 3rem;
			height: 0.86rem;
		}

		.sg-cloud-2,
		.sr-cloud-2 {
			top: 2rem;
			left: 54%;
			width: 2.2rem;
			height: 0.66rem;
		}

		.sg-tree-1,
		.sr-tree-1 {
			top: 4.1rem;
			left: 4%;
			transform: scale(0.82);
		}

		.sg-tree-2,
		.sr-tree-2 {
			top: 4.3rem;
			right: 4%;
			transform: scale(0.72);
		}

		.sg-hill-1,
		.sr-hill-1 {
			top: 2.4rem;
			height: 3.5rem;
		}

		.sg-hill-2,
		.sr-hill-2 {
			top: 2.1rem;
			height: 3.8rem;
		}

		.sg-compass {
			padding-top: 4.05rem;
			gap: 0.26rem 0.3rem;
		}

		.sg-map {
			max-width: 8.5rem;
			padding: 0.26rem;
			border-width: 2px;
			box-shadow:
				0 0.28rem 0 #8f5b28,
				0 0.45rem 0.7rem rgba(80, 50, 20, 0.2);
		}

		.sg-opt {
			min-width: 4.35rem;
			min-height: 3rem;
			padding: 0.24rem 0.32rem;
			border-radius: 0.65rem;
		}

		.fp-opt-arrow {
			font-size: 1.18rem;
		}

		.fp-opt-label {
			font-size: 0.7rem;
		}

		.sg-stage,
		.sr-stage,
		.cm-stage {
			padding: 0.3rem 0.45rem 0.7rem;
		}

		.sr-top {
			padding-top: 4rem;
		}

		.sr-map,
		.cm-map {
			width: 7.6rem;
			padding: 0.26rem;
			border-width: 2px;
		}

		.sr-river {
			padding: 0.55rem 0.5rem 0.65rem;
			border-radius: 1rem;
		}

		.sr-stones {
			gap: 0.45rem 0.5rem;
		}

		.sr-opt {
			min-height: 3rem;
			padding: 0.26rem 0.35rem;
		}

		.sr-opt:last-child:nth-child(odd) {
			width: calc(50% - 0.25rem);
		}

		.cm-map {
			margin-top: 4rem;
		}

		.cm-markers {
			gap: 0.35rem;
			margin-top: 0.65rem;
		}

		.cm-opt {
			min-height: 3.25rem;
			padding: 0.26rem 0.15rem 0.3rem;
			border-radius: 0.6rem 0.6rem 1.05rem 1.05rem;
		}

		.cm-tent {
			left: 7%;
			top: 5.1rem;
			transform: scale(0.8);
			transform-origin: left top;
		}

		.cm-fire {
			right: 8%;
			top: 5.9rem;
			transform: scale(0.84);
			transform-origin: right top;
		}

		.fp-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.fp-done h2 {
			font-size: 1.35rem;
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
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.idle-bob-btn),
		.sg-sun,
		.sg-cloud,
		.sg-tree,
		.sg-flower,
		.sg-butterfly,
		.sg-bunny.hop,
		.sg-map.lit,
		.sg-opt.good,
		.sr-sun,
		.sr-cloud,
		.sr-tree,
		.sr-bunny.hop,
		.sr-map.lit,
		.sr-opt.good,
		.sr-lily,
		.cm-moon,
		.cm-star,
		.cm-fire i,
		.cm-bunny.hop,
		.cm-map.lit,
		.cm-opt.good,
		.path-opt.wrong,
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
		.cm-bunny.hop,
		.fp-spark {
			transform: none !important;
		}

		.fp-opt-arrow,
		.fp-opt-label {
			animation: none !important;
		}

		.fp-burst {
			display: none !important;
		}
	}
</style>
