<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Full or empty redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared BatchSceneArt
	 * (game="full-empty"), BunnyFace (face.happy), FruitArt (apple + watermelon)
	 * and Confetti:
	 *   A Picnic answer cards (pk-) — gingham picnic blanket, wooden board, cards.
	 *   B Delivery sorting bins (dl-) — parcel depot conveyor belt and bins.
	 *   C Cupboard peek doors (cd-) — cosy kitchen counter and cupboard doors.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_SCENES,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		sceneArtKey,
		type FullEmptyDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/full-empty-prototype.js';
	import type { FullEmptyId } from '#lib/full-empty.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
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
	const BUNTING = Array.from({ length: 7 }, (_, i) => i);
	const BELTS = Array.from({ length: 8 }, (_, i) => i);

	let iteration = $state<PrototypeMechanicKey>('A');
	let hydrated = $state(false);
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/full-empty', { locale }));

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
	const promptText = $derived(m.fullempty_prompt());
	const helperText = $derived(
		correct ? m.correctTap() : wrongActive ? active.helperWrong : active.helperIdle
	);

	function labelFor(value: FullEmptyId): string {
		return value === 'full' ? m.fullempty_full() : m.fullempty_empty();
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
		wrongIndex = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(index: number): void {
		if (!alive || done || feedback !== null) return;
		const value = current.options[index];
		if (value === current.answer) {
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
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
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

	// ── Variant from ?variant=A|B|C (onMount + try/catch keeps prerender safe) ─
	onMount(() => {
		hydrated = true;
		try {
			const raw = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(raw) && raw !== iteration) {
				iteration = raw;
				start();
			}
		} catch {
			/* ignore malformed URL during hydration */
		}
	});

	// ── Switcher ────────────────────────────────────────────────────────────
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			/* history unavailable */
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

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: FullEmptyDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} / options ${b.options.join('/')} · ${b.answer} → #${b.answerIndex + 1}`;
	}

	function chooseWord(value: FullEmptyId | null): string {
		return value === 'full' ? 'Full' : value === 'empty' ? 'Empty' : '—';
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${current.scene} → ${current.answer}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Picked ${chooseWord(current.options[picked])} ✓`
				: wrongActive && picked !== null
					? `Picked ${chooseWord(current.options[picked])} · not ${current.answer}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(prefix: string)}
	<span class="fe-burst {prefix}-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="fe-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet sceneArt(scene: (typeof DEMO_SCENES)[number], extra: string)}
	<div class="fe-scene-art {extra}" aria-hidden="true">
		<BatchSceneArt game="full-empty" {scene} />
	</div>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done fe-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="fe-win-art" aria-hidden="true">
			<span class="fe-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="fe-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p>{m.cheer()}</p>
		<div class="fe-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Full or empty redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-ready={hydrated}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Full or empty — mechanics</h1>
		<p>
			Learning goal: <strong>{m.fullempty_desc()}</strong> Existing shape: localized prompt
			<code>fullempty_prompt</code>
			(<strong class="proto-prompt">“{m.fullempty_prompt()}”</strong>), hint
			<code>fullempty_hint</code>
			(<strong class="proto-hint">“{m.fullempty_hint()}”</strong>) and labels
			<code>fullempty_full</code> “{m.fullempty_full()}” / <code>fullempty_empty</code>
			“{m.fullempty_empty()}”.
			<code>FULL_EMPTY_LEVELS</code> sets the allowed scenes per level and <code>pickRounds</code>
			deals
			<code>FULL_EMPTY_ROUNDS</code> ({TOTAL_HONEY_PIPS}) rounds, each holding the scene, the answer
			from
			<code>SCENE_ANSWER</code> and both options shuffled. This round prototypes three genuinely
			different mechanics over the same four demo boards mirroring the level ladder (levels 1, 4, 7,
			10) and validated against <code>FULL_EMPTY_LEVELS</code>/<code>pickRounds</code>/<code>
				SCENE_ANSWER
			</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Picnic answer cards</strong>
			— a sunny gingham picnic blanket with sky, sun, clouds, hills, grass, a hamper, flowers, butterflies
			and Bunny as guest; the container (<code>BatchSceneArt game="full-empty"</code>) sits on a
			wooden board and two cards on the cloth read Full / Empty in the round's option order.
			<strong>B Delivery sorting bins</strong>
			— a little parcel depot with a rolling conveyor belt, wooden shelves, crates and Bunny as sorter;
			the container rides a parcel on the belt and two wicker bins below read Full / Empty.
			<strong>C Cupboard peek doors</strong>
			— a cosy kitchen with a tiled backsplash, a shelf of jars and a plant, a wooden counter and Bunny
			as cook; the container sits on the counter above a cupboard with two Full / Empty doors that swing
			open to peek inside. Every right answer gives localized <code>correctTap</code>
			“{m.correctTap()}” (<code>.feedback.good</code>), a honey highlight, 6 sparks, a bunny hop and
			a 1040 ms honey-pip hold (the hold pip waits empty, fills at 140 ms, and the board advances
			when the hold ends); every wrong answer gives localized <code>tryAgain</code> “{m.tryAgain()}”
			(<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock on the options (no fail
			state, misses counted). The 4th-board win card shows <code>&lt;Confetti /&gt;</code> (skipped
			under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and Play again.
			Shared art only: <code>BatchSceneArt</code>
			(<code>game="full-empty"</code>), <code>BunnyFace</code> (<code>face.happy</code>),
			<code>FruitArt</code>
			(apple + watermelon stickers) and <code>Confetti</code> — existing shared components and art keys,
			no new art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Full or empty mechanics">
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
				<h2 class="proto-title">{m.fullempty_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips fe-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip fe-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="fe-prompt">{m.fullempty_prompt()}</p>
				<p class="fe-hint">{m.fullempty_hint()}</p>
				<p class="fe-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Picnic answer cards ──────────────────────────────── -->
				<div
					class="fe-stage pk-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="pk-scene" aria-hidden="true">
							<span class="pk-sun"></span>
							<span class="pk-cloud pk-cloud-1"></span>
							<span class="pk-cloud pk-cloud-2"></span>
							<span class="pk-grass"></span>
							<span class="pk-hill pk-hill-1"></span>
							<span class="pk-hill pk-hill-2"></span>
							<span class="pk-butterfly pk-butterfly-1"></span>
							<span class="pk-butterfly pk-butterfly-2"></span>
						</div>
						<div class="pk-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="pk-hamper" aria-hidden="true">
							<span class="pk-hamper-handle"></span>
							<span class="pk-hamper-cloth"></span>
							<span class="pk-hamper-body"></span>
						</div>
						<div class="pk-blanket">
							<div class="pk-board">
								{@render sceneArt(current.scene, 'pk-scene-art')}
							</div>
							<div class="pk-options fe-options" role="group" aria-label={promptText}>
								{#each current.options as option, index (board + '-' + option)}
									{@const chosen = correct && index === current.answerIndex}
									<button
										type="button"
										class="fe-option pk-card pk-option"
										class:good={chosen}
										class:wrong={wrongActive && index === wrongIndex}
										data-value={option}
										data-index={index}
										data-answer={option === current.answer}
										disabled={feedback !== null}
										aria-label={labelFor(option)}
										onclick={() => answer(index)}
									>
										<span class="pk-card-dot" class:filled={option === 'full'} aria-hidden="true"
										></span>
										<span class="pk-card-label">{labelFor(option)}</span>
										{#if chosen}
											{@render sparks('pk')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
						<span class="pk-flower pk-flower-1" aria-hidden="true"></span>
						<span class="pk-flower pk-flower-2" aria-hidden="true"></span>
						<span class="pk-flower pk-flower-3" aria-hidden="true"></span>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Delivery sorting bins ────────────────────────────── -->
				<div
					class="fe-stage dl-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="dl-scene" aria-hidden="true">
							<span class="dl-roof"></span>
							<span class="dl-lamp dl-lamp-1"></span>
							<span class="dl-lamp dl-lamp-2"></span>
							<span class="dl-bunting">
								{#each BUNTING as flag (flag)}
									<i></i>
								{/each}
							</span>
						</div>
						<div class="dl-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="dl-shelf" aria-hidden="true">
							<span class="dl-shelf-box dl-shelf-box-1"></span>
							<span class="dl-shelf-box dl-shelf-box-2"></span>
							<span class="dl-shelf-box dl-shelf-box-3"></span>
						</div>
						<div class="dl-belt">
							<div
								class="dl-parcel"
								class:sorted={correct}
								class:to-left={correct && current.answerIndex === 0}
								class:to-right={correct && current.answerIndex === 1}
							>
								{@render sceneArt(current.scene, 'dl-scene-art')}
							</div>
							<div class="dl-rollers" aria-hidden="true">
								{#each BELTS as roller (roller)}
									<i></i>
								{/each}
							</div>
							<span class="dl-belt-leg dl-belt-leg-l" aria-hidden="true"></span>
							<span class="dl-belt-leg dl-belt-leg-r" aria-hidden="true"></span>
						</div>
						<div class="dl-options fe-options" role="group" aria-label={promptText}>
							{#each current.options as option, index (board + '-' + option)}
								{@const chosen = correct && index === current.answerIndex}
								<button
									type="button"
									class="fe-option dl-bin dl-option"
									class:good={chosen}
									class:wrong={wrongActive && index === wrongIndex}
									data-value={option}
									data-index={index}
									data-answer={option === current.answer}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(index)}
								>
									<span class="dl-bin-mouth" aria-hidden="true"></span>
									<span class="dl-bin-body">
										<span class="dl-bin-icon" class:filled={option === 'full'} aria-hidden="true"
										></span>
										<span class="dl-bin-label">{labelFor(option)}</span>
									</span>
									{#if chosen}
										{@render sparks('dl')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Cupboard peek doors ──────────────────────────────── -->
				<div
					class="fe-stage cd-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="cd-scene" aria-hidden="true">
							<span class="cd-tiles"></span>
							<span class="cd-lamp"></span>
						</div>
						<div class="cd-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="cd-shelf" aria-hidden="true">
							<span class="cd-jar cd-jar-1"></span>
							<span class="cd-jar cd-jar-2"></span>
							<span class="cd-plant"><i></i><i></i><i></i></span>
						</div>
						<div class="cd-counter">
							<div class="cd-board">
								{@render sceneArt(current.scene, 'cd-scene-art')}
							</div>
						</div>
						<div class="cd-cupboard">
							<div class="cd-options fe-options" role="group" aria-label={promptText}>
								{#each current.options as option, index (board + '-' + option)}
									{@const chosen = correct && index === current.answerIndex}
									<button
										type="button"
										class="fe-option cd-door cd-option"
										class:open={chosen}
										class:good={chosen}
										class:wrong={wrongActive && index === wrongIndex}
										data-value={option}
										data-index={index}
										data-answer={option === current.answer}
										disabled={feedback !== null}
										aria-label={labelFor(option)}
										onclick={() => answer(index)}
									>
										<span class="cd-peek" aria-hidden="true">
											<span class="cd-peek-star">★</span>
										</span>
										<span class="cd-panel">
											<span class="cd-knob" aria-hidden="true"></span>
											<span class="cd-label">{labelFor(option)}</span>
										</span>
										{#if chosen}
											{@render sparks('cd')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback fe-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Full or empty">
		<h2>
			Shared art reused
			<small>
				<code>BatchSceneArt</code> renders all 6 shared <code>full-empty</code> scenes (bowl, glass
				and box, full and empty); apple + watermelon <code>FruitArt</code> stickers fill the win
				card and the shared
				<code>BunnyFace</code>
				(<code>face.happy</code>) is the picnic guest, depot sorter and kitchen cook — no new art
				keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid fe-cue-grid">
			{#each DEMO_SCENES as scene, index (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art cue-scene"><BatchSceneArt game="full-empty" {scene} /></span>
					<figcaption>
						<code>{sceneArtKey(scene)}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			{#each ['apple', 'watermelon'] as fruit, index (fruit)}
				<figure class="cue-item" data-fruit={fruit}>
					<span class="cue-art"><FruitArt {fruit} i={index} /></span>
					<figcaption>
						<code>fruit.{fruit}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-face="happy">
				<span class="cue-art"><BunnyFace emotion="happy" /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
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
		overflow-wrap: anywhere;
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

	.fe-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.fe-pips .fe-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.fe-pips .fe-pip.full {
		transform: scale(1.12);
	}

	.fe-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.55rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.fe-hint {
		margin: 0.25rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.fe-helper {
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

	.fe-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.fe-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared stage + options mechanics ──────────────────────────────────── */
	.fe-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.fe-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.fe-scene-art {
		display: grid;
		place-items: center;
		border-radius: 1rem;
		background: radial-gradient(circle at 50% 42%, #fffdf7 0 58%, #fff3df 100%);
		box-shadow:
			0 0.18rem 0.35rem rgba(90, 55, 20, 0.16),
			inset 0 -0.12rem 0 rgba(160, 120, 70, 0.2);
		overflow: hidden;
	}

	.fe-scene-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.fe-options {
		position: relative;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem;
		width: 100%;
		min-width: 0;
	}

	.fe-option {
		position: relative;
		min-width: 0;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
	}

	.fe-option:disabled {
		cursor: default;
	}

	.fe-option.good {
		z-index: 6;
		animation: fe-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.fe-option.wrong {
		z-index: 6;
		animation: fe-wobble 420ms ease-in-out 1;
	}

	@keyframes fe-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.55rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.03);
		}
	}

	@keyframes fe-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2.5deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(1.5deg);
		}
	}

	.fe-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 7;
		pointer-events: none;
	}

	.fe-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: fe-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.fe-spark:nth-child(2n) {
		background: #ffd166;
	}

	.fe-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes fe-spark-fly {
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

	.fe-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.pk-bunny,
	.dl-bunny,
	.cd-bunny {
		position: absolute;
		z-index: 3;
	}

	.pk-bunny :global(svg),
	.dl-bunny :global(svg),
	.cd-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pk-bunny.hop,
	.dl-bunny.hop,
	.cd-bunny.hop {
		animation: fe-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes fe-bunny-hop {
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
	@keyframes fe-sun-pulse {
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

	@keyframes fe-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes fe-butterfly-flutter {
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

	@keyframes fe-lamp-glow {
		0%,
		100% {
			opacity: 0.78;
			filter: brightness(1);
		}
		50% {
			opacity: 1;
			filter: brightness(1.15);
		}
	}

	@keyframes fe-roller-spin {
		from {
			background-position: 0 0;
		}
		to {
			background-position: 0.9rem 0;
		}
	}

	@keyframes fe-leaf-sway {
		0%,
		100% {
			transform: rotate(-9deg);
		}
		50% {
			transform: rotate(9deg);
		}
	}

	/* ── A — Picnic answer cards (pk-) ─────────────────────────────────────── */
	.pk-stage {
		background: linear-gradient(180deg, #b9e0fb 0%, #dff1ff 22%, #d4ecff 38%, #c6e6fb 100%);
		padding: 0.4rem 0.55rem 0.7rem;
	}

	.pk-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.pk-sun {
		position: absolute;
		top: 0.65rem;
		right: 26%;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: fe-sun-pulse 3.6s ease-in-out infinite;
	}

	.pk-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.3rem 0.35rem 0 -0.2rem #ffffff,
			-1.1rem 0.35rem 0 -0.3rem #ffffff;
		animation: fe-cloud-drift 11s ease-in-out infinite alternate;
	}

	.pk-cloud-1 {
		top: 1.15rem;
		left: 22%;
	}

	.pk-cloud-2 {
		top: 2.4rem;
		left: 44%;
		width: 3rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.pk-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.1rem;
		bottom: 0;
		background: linear-gradient(#8fc46e, #79b25a);
	}

	.pk-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.pk-hill-1 {
		top: 2.5rem;
		left: -8%;
		width: 62%;
		height: 3.9rem;
		background: #b4dd8c;
	}

	.pk-hill-2 {
		top: 2.1rem;
		right: -10%;
		width: 68%;
		height: 4.3rem;
		background: #9fd175;
	}

	.pk-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: fe-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.pk-butterfly-1 {
		top: 1.5rem;
		left: 34%;
	}

	.pk-butterfly-2 {
		top: 2.7rem;
		left: 56%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.pk-butterfly::before,
	.pk-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.pk-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.pk-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.pk-flower {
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

	.pk-flower-1 {
		left: 0.6rem;
		bottom: 0.5rem;
	}

	.pk-flower-2 {
		right: 0.7rem;
		bottom: 0.55rem;
	}

	.pk-flower-3 {
		top: 5.15rem;
		right: 31%;
	}

	.pk-bunny {
		top: 1.05rem;
		left: 1.35rem;
		width: 4.6rem;
		height: 4.6rem;
	}

	.pk-hamper {
		position: absolute;
		top: 1.7rem;
		right: 1.4rem;
		width: 5rem;
		height: 4.3rem;
		z-index: 3;
		pointer-events: none;
	}

	.pk-hamper-handle {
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

	.pk-hamper-cloth {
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

	.pk-hamper-body {
		position: absolute;
		left: 0.15rem;
		right: 0.15rem;
		top: 1.85rem;
		bottom: 0;
		border-radius: 0.4rem 0.4rem 0.85rem 0.85rem;
		background: repeating-linear-gradient(0deg, #cf9552 0 0.44rem, #ad7236 0.44rem 0.62rem);
		box-shadow: 0 0.25rem 0.5rem rgba(80, 45, 15, 0.25);
	}

	.pk-blanket {
		position: relative;
		z-index: 2;
		margin: 6.6rem 0.9rem 0;
		padding: 0.55rem 0.55rem 0.6rem;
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

	.pk-board {
		position: relative;
		max-width: 19rem;
		margin: 0 auto;
		padding: 0.42rem 0.9rem;
		border-radius: 1.25rem;
		background: linear-gradient(180deg, #d9a363, #b97c42);
		box-shadow:
			0 0.34rem 0 #8f5b28,
			inset 0 0.16rem 0 rgba(255, 238, 210, 0.45);
		display: grid;
		place-items: center;
	}

	.pk-scene-art {
		width: 8.8rem;
		height: 8.8rem;
	}

	.pk-options {
		max-width: 26rem;
		margin: 0.7rem auto 0;
	}

	.pk-card {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		min-height: 3.7rem;
		padding: 0.55rem 0.65rem;
		border-radius: 1.1rem;
		border: 3px solid #ecd9bd;
		background: #fffdf7;
		box-shadow:
			0 0.25rem 0 #e3cba6,
			0 0.35rem 0.6rem rgba(90, 55, 20, 0.15);
		font-weight: 800;
		font-size: 1.35rem;
		line-height: 1.1;
	}

	.pk-card-dot {
		flex: none;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		border: 3px solid #d9a35f;
		background: transparent;
	}

	.pk-card-dot.filled {
		border-color: #d98a1f;
		background: radial-gradient(circle at 35% 30%, #ffe08a, #f5a623 62%, #d98a1f);
		box-shadow: inset 0 -0.1rem 0 rgba(140, 90, 20, 0.25);
	}

	.pk-card-label {
		min-width: 0;
	}

	.pk-card.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
	}

	.pk-card.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
	}

	/* ── B — Delivery sorting bins (dl-) ───────────────────────────────────── */
	.dl-stage {
		background: linear-gradient(180deg, #a9cdec 0%, #d4e6f6 24%, #f2eee2 52%, #efdcbd 100%);
		padding: 0.4rem 0.65rem 0.95rem;
	}

	.dl-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.dl-roof {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 1.05rem;
		background: repeating-linear-gradient(90deg, #3f6a8c 0 1.7rem, #325873 1.7rem 3.4rem);
		box-shadow: 0 0.18rem 0.4rem rgba(40, 60, 80, 0.22);
	}

	.dl-lamp {
		position: absolute;
		top: 2.35rem;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c4, #ffd24a 62%, #f5a623);
		box-shadow: 0 0 0.9rem rgba(255, 210, 74, 0.75);
		animation: fe-lamp-glow 2.8s ease-in-out infinite;
	}

	.dl-lamp::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 2px;
		height: 1.3rem;
		background: #5c6b78;
		transform: translateX(-50%);
	}

	.dl-lamp-1 {
		left: 35%;
	}

	.dl-lamp-2 {
		right: 24%;
		animation-delay: -1.3s;
	}

	.dl-bunting {
		position: absolute;
		top: 1.05rem;
		left: 2%;
		right: 2%;
		display: flex;
		justify-content: space-between;
	}

	.dl-bunting i {
		width: 0.9rem;
		height: 0.95rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
	}

	.dl-bunting i:nth-child(2n) {
		background: #5aa9e6;
	}

	.dl-bunting i:nth-child(3n) {
		background: #6aa84f;
	}

	.dl-bunting i:nth-child(4n) {
		background: #9b7ed9;
	}

	.dl-bunny {
		top: 3.35rem;
		left: 1.1rem;
		width: 4.2rem;
		height: 4.2rem;
	}

	.dl-shelf {
		position: absolute;
		top: 4.15rem;
		right: 1.2rem;
		display: flex;
		align-items: flex-end;
		gap: 0.35rem;
		padding: 0 0.45rem 0.32rem;
		border-bottom: 0.34rem solid #b07436;
		border-radius: 0.2rem;
		z-index: 2;
	}

	.dl-shelf-box {
		display: block;
		width: 1.9rem;
		height: 1.85rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #f3d3a4, #dba968);
		border: 2px solid #c58a4d;
		box-shadow: 0 0.16rem 0.25rem rgba(80, 45, 15, 0.2);
	}

	.dl-shelf-box-2 {
		height: 1.45rem;
		background: linear-gradient(180deg, #f7d7d0, #e4a59b);
		border-color: #c9857a;
	}

	.dl-shelf-box-3 {
		height: 2.05rem;
		background: linear-gradient(180deg, #cfe4f5, #9bc1de);
		border-color: #7fa6c4;
	}

	.dl-belt {
		position: relative;
		z-index: 2;
		max-width: 34rem;
		margin: 4.75rem auto 0;
		padding-bottom: 0.55rem;
	}

	.dl-parcel {
		position: relative;
		z-index: 3;
		display: grid;
		place-items: center;
		width: fit-content;
		margin: 0 auto;
		padding: 0.4rem;
		border-radius: 1.1rem;
		border: 3px solid #d9a35f;
		background: linear-gradient(180deg, #f3d3a4, #e3b376);
		box-shadow:
			0 0.32rem 0.55rem rgba(80, 45, 15, 0.22),
			inset 0 0.12rem 0 rgba(255, 244, 225, 0.6);
		transition:
			transform 420ms cubic-bezier(0.3, 1.25, 0.5, 1),
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.dl-parcel::before {
		content: '';
		position: absolute;
		top: -0.16rem;
		left: 50%;
		width: 2.1rem;
		height: 0.62rem;
		border-radius: 0.2rem;
		background: #f9ead0;
		border: 2px solid #d9a35f;
		transform: translateX(-50%);
		z-index: 4;
	}

	.dl-scene-art {
		width: 8.2rem;
		height: 8.2rem;
	}

	.dl-parcel.sorted {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.8rem rgba(140, 90, 20, 0.22);
	}

	.dl-parcel.to-left {
		transform: translateX(clamp(-3.4rem, -8vw, -1.6rem)) scale(1.03);
	}

	.dl-parcel.to-right {
		transform: translateX(clamp(1.6rem, 8vw, 3.4rem)) scale(1.03);
	}

	.dl-rollers {
		position: relative;
		z-index: 2;
		display: flex;
		gap: 0.25rem;
		margin-top: -0.2rem;
		padding: 0.26rem 0.55rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #5c6b78, #3d4a55);
		box-shadow:
			0 0.24rem 0 #2c3740,
			0 0.35rem 0.5rem rgba(40, 55, 70, 0.25);
	}

	.dl-rollers i {
		flex: 1;
		height: 0.55rem;
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #9fb0bd 0 0.45rem, #7d8f9d 0.45rem 0.9rem);
		animation: fe-roller-spin 2.4s linear infinite;
	}

	.dl-belt-leg {
		position: absolute;
		bottom: 0;
		width: 0.5rem;
		height: 0.62rem;
		border-radius: 0 0 0.2rem 0.2rem;
		background: #3d4a55;
		z-index: 1;
	}

	.dl-belt-leg-l {
		left: 16%;
	}

	.dl-belt-leg-r {
		right: 16%;
	}

	.dl-options {
		max-width: 30rem;
		margin: 0.45rem auto 0;
		gap: 0.75rem;
		z-index: 3;
	}

	.dl-bin {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		min-height: 5.2rem;
		padding: 0.95rem 0.55rem 0.5rem;
		border: 3px solid #c58a4d;
		border-radius: 0.7rem 0.7rem 1.1rem 1.1rem;
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.16) 0 3px, transparent 3px 9px),
			linear-gradient(180deg, #f6dfbc 0%, #e5b87d 48%, #c88d4c 100%);
		box-shadow:
			0 0.28rem 0 #9a6a3a,
			0 0.35rem 0.6rem rgba(60, 40, 20, 0.18);
		font-weight: 800;
		font-size: 1.35rem;
		line-height: 1.1;
	}

	.dl-bin-mouth {
		position: absolute;
		top: 0.3rem;
		left: 12%;
		right: 12%;
		height: 0.42rem;
		border-radius: 999px;
		background: #6d4a2a;
		box-shadow: inset 0 0.12rem 0 rgba(0, 0, 0, 0.25);
	}

	.dl-bin-body {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-width: 0;
	}

	.dl-bin-icon {
		flex: none;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		border: 3px solid #a86d34;
		background: transparent;
	}

	.dl-bin-icon.filled {
		border-color: #d98a1f;
		background: radial-gradient(circle at 35% 30%, #ffe08a, #f5a623 62%, #d98a1f);
		box-shadow: inset 0 -0.1rem 0 rgba(140, 90, 20, 0.25);
	}

	.dl-bin-label {
		min-width: 0;
	}

	.dl-bin.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.3rem 0 #9a6a3a,
			0 0.5rem 0.8rem rgba(140, 90, 20, 0.22);
	}

	.dl-bin.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26),
			0 0.3rem 0 #9a6a3a;
	}

	/* ── C — Cupboard peek doors (cd-) ─────────────────────────────────────── */
	.cd-stage {
		background: linear-gradient(180deg, #fbe7c6 0%, #f6ddb6 40%, #edd0a4 70%, #e2c293 100%);
		padding: 0.4rem 0.6rem 0.9rem;
	}

	.cd-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.cd-tiles {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 6.4rem;
		background-color: #dcecf5;
		background-image:
			linear-gradient(rgba(255, 255, 255, 0.75) 2px, transparent 2px),
			linear-gradient(90deg, rgba(255, 255, 255, 0.75) 2px, transparent 2px);
		background-size: 2.1rem 2.1rem;
		border-bottom: 2px solid #c9d9e2;
	}

	.cd-lamp {
		position: absolute;
		top: 0.55rem;
		left: 46%;
		width: 2.1rem;
		height: 1.35rem;
		border-radius: 999px 999px 0.35rem 0.35rem;
		background: radial-gradient(circle at 50% 30%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.3rem rgba(255, 210, 74, 0.7);
		animation: fe-lamp-glow 2.8s ease-in-out infinite;
	}

	.cd-lamp::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 2px;
		height: 0.8rem;
		background: #b98a5a;
		transform: translateX(-50%);
	}

	.cd-bunny {
		top: 3.35rem;
		left: 1.1rem;
		width: 4.2rem;
		height: 4.2rem;
	}

	.cd-shelf {
		position: absolute;
		top: 2.75rem;
		right: 0.9rem;
		display: flex;
		align-items: flex-end;
		gap: 0.45rem;
		padding: 0 0.55rem 0.45rem;
		border-bottom: 0.36rem solid #b07436;
		border-radius: 0.2rem;
		z-index: 1;
	}

	.cd-jar {
		display: block;
		width: 1.2rem;
		height: 1.6rem;
		border-radius: 0.3rem 0.3rem 0.45rem 0.45rem;
		background: linear-gradient(180deg, #d8edf8, #a5cfe8);
		border: 2px solid rgba(255, 255, 255, 0.75);
		box-shadow: 0 0.16rem 0.25rem rgba(80, 50, 20, 0.16);
	}

	.cd-jar-2 {
		height: 1.35rem;
		background: linear-gradient(180deg, #ffd7c9, #eea18f);
	}

	.cd-plant {
		position: relative;
		display: block;
		width: 1.7rem;
		height: 1.3rem;
		border-radius: 0.25rem 0.25rem 0.55rem 0.55rem;
		background: linear-gradient(180deg, #d98a4f, #b96a34);
		box-shadow: 0 0.16rem 0.25rem rgba(80, 50, 20, 0.16);
	}

	.cd-plant i {
		position: absolute;
		bottom: 76%;
		width: 0.4rem;
		border-radius: 999px 999px 0 0;
		background: #5da85f;
		transform-origin: 50% 100%;
		animation: fe-leaf-sway 3.2s ease-in-out infinite;
	}

	.cd-plant i:nth-child(1) {
		left: 0.12rem;
		height: 1.2rem;
		animation-delay: -0.4s;
	}

	.cd-plant i:nth-child(2) {
		left: 0.65rem;
		height: 1.55rem;
		background: #6bb86c;
		animation-delay: -1.2s;
	}

	.cd-plant i:nth-child(3) {
		left: 1.12rem;
		height: 1.05rem;
		background: #6bb86c;
		animation-delay: -0.8s;
	}

	.cd-counter {
		position: relative;
		z-index: 2;
		max-width: 34rem;
		margin: 5.35rem auto 0;
		padding: 0.5rem 0.7rem 0.65rem;
		border-radius: 0.9rem 0.9rem 0.5rem 0.5rem;
		background: linear-gradient(180deg, #d9a363, #b97c42 38%, #a56a34 100%);
		box-shadow:
			0 0.42rem 0 #8a5726,
			0 0.58rem 0.9rem rgba(80, 45, 15, 0.2);
	}

	.cd-board {
		max-width: 16rem;
		margin: 0 auto;
		padding: 0.38rem;
		border-radius: 1.1rem;
		border: 2px solid #f3dcc2;
		background: linear-gradient(180deg, #fffaf0, #f7e6c8);
		box-shadow: inset 0 0.12rem 0.25rem rgba(120, 80, 35, 0.16);
		display: grid;
		place-items: center;
	}

	.cd-scene-art {
		width: 8.2rem;
		height: 8.2rem;
		background: radial-gradient(circle at 50% 42%, #fffdf7 0 58%, #fff0d8 100%);
	}

	.cd-cupboard {
		position: relative;
		z-index: 3;
		max-width: 34rem;
		margin: 0.7rem auto 0;
		padding: 0.42rem;
		border-radius: 0.75rem 0.75rem 0.95rem 0.95rem;
		background: linear-gradient(180deg, #c58a4d, #a86d34);
		box-shadow:
			0 0.34rem 0 #7d4e22,
			0 0.45rem 0.7rem rgba(60, 35, 10, 0.22);
	}

	.cd-options {
		gap: 0.55rem;
	}

	.cd-door {
		min-height: 4.8rem;
		padding: 0;
		border: none;
		border-radius: 0.55rem;
		background: transparent;
		perspective: 500px;
		overflow: visible;
	}

	.cd-peek {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		border-radius: 0.55rem;
		background: radial-gradient(circle at 50% 45%, #fff6d8, #f5a623 85%);
		overflow: hidden;
	}

	.cd-peek-star {
		color: #ffffff;
		font-size: 1.7rem;
		line-height: 1;
		text-shadow: 0 0.12rem 0.25rem rgba(140, 90, 20, 0.35);
	}

	.cd-panel {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0.5rem 0.7rem;
		border-radius: 0.55rem;
		border: 3px solid #e2b376;
		background: linear-gradient(180deg, #f6dfbc, #e5b87d 55%, #d19a58);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 244, 225, 0.55),
			0 0.22rem 0 #8a5726;
		transform-origin: left center;
		backface-visibility: hidden;
		transition: transform 320ms ease;
	}

	.cd-door.open .cd-panel {
		transform: rotateY(-78deg);
		box-shadow: none;
	}

	.cd-knob {
		position: absolute;
		right: 0.5rem;
		top: 50%;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffe9a8, #d98a1f);
		box-shadow: 0 0.08rem 0.15rem rgba(80, 45, 15, 0.4);
		transform: translateY(-50%);
	}

	.cd-label {
		font-weight: 800;
		font-size: 1.35rem;
		line-height: 1.1;
		color: var(--ink);
		min-width: 0;
	}

	.cd-door.good {
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.34),
			0 0.3rem 0.5rem rgba(140, 90, 20, 0.24);
		animation: fe-door-pop 640ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.cd-door.wrong {
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.26);
	}

	.cd-door.wrong .cd-panel {
		border-color: #e4574f;
	}

	@keyframes fe-door-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.05) translateY(-0.28rem);
		}
		100% {
			transform: scale(1.02);
		}
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.fe-win-art {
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

	.fe-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.fe-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fe-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.fe-win-stars span:nth-child(2) {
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

	.cue-art :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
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

	.cue-item figcaption code {
		max-width: 100%;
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
		padding: 0.3rem 0.4rem;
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

		.fe-prompt {
			font-size: 1.32rem;
		}

		.fe-hint,
		.fe-helper {
			font-size: 0.84rem;
		}

		.fe-stage {
			border-radius: 1.15rem;
		}

		.fe-options {
			gap: 0.5rem;
		}

		.pk-stage {
			padding: 0.3rem 0.45rem 0.6rem;
		}

		.pk-bunny {
			top: 0.9rem;
			left: 0.55rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.pk-hamper {
			top: 1.45rem;
			right: 0.7rem;
			width: 4.1rem;
			height: 3.5rem;
		}

		.pk-hamper-handle {
			width: 2.1rem;
			height: 1.9rem;
			border-width: 0.26rem;
		}

		.pk-hamper-cloth {
			top: 1.05rem;
			height: 0.7rem;
		}

		.pk-hamper-body {
			top: 1.5rem;
		}

		.pk-sun {
			top: 0.65rem;
			right: 26%;
			width: 2.4rem;
			height: 2.4rem;
		}

		.pk-cloud-1 {
			top: 1rem;
			left: 23%;
			width: 3.1rem;
			height: 0.9rem;
		}

		.pk-cloud-2 {
			top: 2.1rem;
			left: 43%;
			width: 2.3rem;
			height: 0.7rem;
		}

		.pk-butterfly-1 {
			top: 1.5rem;
			left: 43%;
		}

		.pk-butterfly-2 {
			top: 2.5rem;
			left: 62%;
		}

		.pk-grass {
			top: 4.3rem;
		}

		.pk-hill-1 {
			top: 2.3rem;
			height: 3.1rem;
		}

		.pk-hill-2 {
			top: 2rem;
			height: 3.4rem;
		}

		.pk-blanket {
			margin: 5.35rem 0.3rem 0;
			padding: 0.35rem 0.3rem 0.4rem;
			border-radius: 0.95rem;
		}

		.pk-board {
			padding: 0.3rem 0.55rem;
			border-radius: 1rem;
		}

		.pk-scene-art {
			width: 7rem;
			height: 7rem;
		}

		.pk-options {
			margin-top: 0.55rem;
		}

		.pk-card {
			min-height: 3.4rem;
			padding: 0.45rem 0.4rem;
			gap: 0.35rem;
			border-radius: 0.9rem;
			font-size: 1.15rem;
		}

		.pk-card-dot {
			width: 0.95rem;
			height: 0.95rem;
			border-width: 2.5px;
		}

		.pk-flower-3 {
			top: 4.65rem;
			right: 34%;
		}

		.pk-flower {
			width: 0.7rem;
			height: 0.7rem;
			box-shadow:
				0.36rem 0 0 -0.11rem #ffffff,
				-0.36rem 0 0 -0.11rem #ffffff,
				0 0.36rem 0 -0.11rem #ffffff,
				0 -0.36rem 0 -0.11rem #ffffff;
		}

		.dl-stage {
			padding: 0.35rem 0.45rem 0.8rem;
		}

		.dl-bunny {
			top: 3.3rem;
			left: 0.65rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.dl-shelf {
			top: 4rem;
			right: 0.8rem;
			gap: 0.25rem;
		}

		.dl-shelf-box {
			width: 1.45rem;
			height: 1.45rem;
		}

		.dl-shelf-box-2 {
			height: 1.15rem;
		}

		.dl-shelf-box-3 {
			height: 1.6rem;
		}

		.dl-lamp-1 {
			left: 38%;
		}

		.dl-lamp-2 {
			right: 28%;
		}

		.dl-belt {
			margin-top: 4.6rem;
		}

		.dl-parcel {
			padding: 0.3rem;
			border-radius: 0.9rem;
		}

		.dl-scene-art {
			width: 6.9rem;
			height: 6.9rem;
		}

		.dl-bin {
			min-height: 4.7rem;
			padding: 0.85rem 0.35rem 0.45rem;
			font-size: 1.15rem;
		}

		.dl-bin-icon {
			width: 0.95rem;
			height: 0.95rem;
			border-width: 2.5px;
		}

		.cd-stage {
			padding: 0.35rem 0.45rem 0.8rem;
		}

		.cd-bunny {
			top: 3.4rem;
			left: 0.65rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.cd-shelf {
			top: 2.9rem;
			right: 0.55rem;
			gap: 0.3rem;
			padding: 0 0.4rem 0.38rem;
		}

		.cd-jar {
			width: 1rem;
			height: 1.35rem;
		}

		.cd-jar-2 {
			height: 1.15rem;
		}

		.cd-plant {
			width: 1.45rem;
			height: 1.15rem;
		}

		.cd-plant i {
			width: 0.32rem;
		}

		.cd-plant i:nth-child(1) {
			left: 0.08rem;
			height: 1rem;
		}

		.cd-plant i:nth-child(2) {
			left: 0.55rem;
			height: 1.3rem;
		}

		.cd-plant i:nth-child(3) {
			left: 0.95rem;
			height: 0.9rem;
		}

		.cd-tiles {
			height: 5.2rem;
			background-size: 1.7rem 1.7rem;
		}

		.cd-lamp {
			left: 45%;
			width: 1.75rem;
			height: 1.1rem;
		}

		.cd-counter {
			margin-top: 4.55rem;
			padding: 0.4rem 0.5rem 0.55rem;
		}

		.cd-scene-art {
			width: 6.9rem;
			height: 6.9rem;
		}

		.cd-cupboard {
			margin-top: 0.6rem;
			padding: 0.35rem;
		}

		.cd-door {
			min-height: 4.4rem;
		}

		.cd-label {
			font-size: 1.15rem;
		}

		.cd-knob {
			right: 0.35rem;
			width: 0.48rem;
			height: 0.48rem;
		}

		.fe-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.fe-cue-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.4rem;
		}

		.proto-switcher {
			gap: 0.28rem;
			padding: 0.24rem 0.3rem;
			font-size: 0.74rem;
		}

		.proto-switcher-arrow,
		.proto-switcher-tab {
			width: 2.8rem;
			height: 2.8rem;
		}

		.proto-switcher-tab {
			font-size: 0.76rem;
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
		.proto-shell :global(.batch-scene-art),
		.proto-shell :global(.batch-scene-art *),
		.pk-sun,
		.pk-cloud,
		.pk-butterfly,
		.pk-bunny.hop,
		.dl-lamp,
		.dl-rollers i,
		.dl-bunny.hop,
		.cd-lamp,
		.cd-plant i,
		.cd-bunny.hop,
		.fe-option.good,
		.fe-option.wrong,
		.fe-burst,
		.fe-spark,
		.fe-win-cue :global(svg) {
			animation: none !important;
		}

		.fe-burst {
			display: none !important;
		}

		.fe-option.good,
		.fe-option.wrong,
		.dl-parcel.sorted,
		.pk-bunny.hop,
		.dl-bunny.hop,
		.cd-bunny.hop {
			transform: none !important;
		}
	}
</style>
