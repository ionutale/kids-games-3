<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Ask or grab redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared BatchSceneArt
	 * (game="ask-grab" scenes), BunnyFace (face.happy), FruitArt (apple +
	 * watermelon on the win card) and Confetti:
	 *   A Playground pick (pl-) — sunny playground, wooden picture sign, two big Ask/Grab cards.
	 *   B Garden gate doors (gg-) — garden gate, hanging picture sign, two tall arched doors.
	 *   C Café bubbles (cb-) — cosy café corner, framed picture, two floating speech bubbles.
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
		type AskGrabDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/ask-grab-prototype.js';
	import { ASK_GRAB_ROUNDS, type AskGrabId } from '#lib/ask-grab.js';
	import { playSfx } from '#lib/sound.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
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
	const JARS = [0, 1, 2];

	let iteration = $state<PrototypeMechanicKey>('A');
	let ready = $state(false);
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/ask-grab', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<AskGrabId | null>(null);
	let wrongValue = $state<AskGrabId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.askgrab_prompt());
	const hintText = $derived(m.askgrab_hint());

	function optionLabel(value: AskGrabId): string {
		return value === 'ask' ? m.askgrab_ask() : m.askgrab_grab();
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
		wrongValue = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: AskGrabId): void {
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
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongValue = null;
			});
		}
	}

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
			/* URL sync is best-effort in the prototype */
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
			const variant = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(variant) && variant !== iteration) iteration = variant;
		} catch {
			/* keep variant A when the URL cannot be read */
		}
		start();
		ready = true;
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: AskGrabDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} → ${b.answer} / options ${b.options.join('/')}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${current.scene} → ${current.answer}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `${picked} ✓`
				: wrongActive && picked !== null
					? `${picked} · not ${current.answer}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks()}
	<span class="ag-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="ag-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done ag-done" data-variant={cfg.key}>
		<Confetti />
		<div class="ag-win-art" aria-hidden="true">
			<span class="ag-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="ag-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p>{m.cheer()}</p>
		<div class="ag-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn ag-replay" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Ask or grab redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-ready={ready}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Ask or grab — mechanics</h1>
		<p>
			Learning goal: <strong>{m.askgrab_desc()}</strong> Existing shape: one scene from
			<code>SCENE_ANSWER</code>
			(<code>raise-hand</code>, <code>please-cup</code>, <code>wait-turn</code> → <code>ask</code>;
			<code>snatch</code>, <code>push-in</code>, <code>take-without</code> → <code>grab</code>) with
			a localized prompt <code>askgrab_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>), hint <code>askgrab_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>) and two answer words
			<code>askgrab_ask</code>
			/ <code>askgrab_grab</code>
			(<strong>“{m.askgrab_ask()}”</strong> / <strong>“{m.askgrab_grab()}”</strong>).
			<code>ASK_GRAB_LEVELS</code> unlocks six scenes over ten levels and <code>pickRounds</code>
			deals
			<code>ASK_GRAB_ROUNDS</code> ({ASK_GRAB_ROUNDS}) rounds with shuffled Ask/Grab options. This
			round prototypes three genuinely different mechanics over the same four demo boards mirroring
			the level ladder (levels 1, 4, 7, 10) and validated against
			<code>ASK_GRAB_LEVELS</code>/<code>pickRounds</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Playground pick</strong>
			— a sunny playground with sky, sun, clouds, hills, grass, slide, swing, hopscotch and the shared
			Bunny as playmate; the scene hangs on a wooden sign above two big Ask/Grab cards. Tap the right
			card: a honey ring, a ✓ badge, 6 sparks, a card hop and a Bunny hop follow.
			<strong>B Garden gate doors</strong>
			— a sunny garden with hedge, flowers, butterflies and the shared Bunny as gardener; the scene hangs
			from a beam above a wooden gate with two tall arched Ask/Grab doors. Tap the right door: its panel
			swings open on a honey doorway with a honey ring, ✓ badge, 6 sparks and Bunny hop.
			<strong>C Café bubbles</strong>
			— a cosy café corner with a hanging lamp, shelf, cup and the shared Bunny as host; the picture hangs
			above two floating Ask/Grab speech bubbles. Tap the right bubble: it pops with a honey ring, ✓ badge,
			6 sparks and Bunny hop. Every right answer gives localized <code>correctTap</code>
			“{m.correctTap()}” (<code>.feedback.good</code>) and <code>playSfx('correct')</code>, plus a
			1040 ms honey-pip hold (the hold pip waits 140 ms, fills, and the board advances when the hold
			ends); every wrong answer gives localized <code>tryAgain</code> “{m.tryAgain()}” (<code>
				.feedback.retry
			</code>) with a coral wobble and a 900 ms lock on both options (no fail state, misses
			counted). The 4th-board win card shows <code>&lt;Confetti /&gt;</code> (skipped under reduced
			motion), realistic apple + watermelon in a dashed frame, 3 stars, localized
			<code>levelComplete</code>
			/
			<code>cheer</code> / <code>replay</code> and Play again. Shared art only:
			<code>BatchSceneArt</code>
			(<code>game="ask-grab"</code> scenes), <code>BunnyFace</code> (<code>face.happy</code>),
			<code>FruitArt</code> (apple + watermelon) and <code>Confetti</code> — existing shared components
			and art keys, no new art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Ask or grab mechanics">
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
				<p class="proto-kicker">
					Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}
				</p>
				<h2 class="proto-title">{m.askgrab_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips ag-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip ag-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="ag-prompt">{promptText}</p>
				<p class="ag-hint">{hintText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Playground pick ──────────────────────────────────── -->
				<div
					class="ag-stage pl-stage"
					data-variant="A"
					data-ready={ready}
					data-board={board + 1}
					data-level={current.level}
					data-phase={done ? 'done' : 'answer'}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="pl-scene" aria-hidden="true">
							<span class="pl-sun"></span>
							<span class="pl-cloud pl-cloud-1"></span>
							<span class="pl-cloud pl-cloud-2"></span>
							<span class="pl-hill pl-hill-1"></span>
							<span class="pl-hill pl-hill-2"></span>
							<span class="pl-ground"></span>
							<span class="pl-slide"></span>
							<span class="pl-swing"></span>
							<span class="pl-hopscotch"><i></i><i></i><i></i></span>
						</div>
						<div class="pl-top">
							<div class="pl-frame">
								<div class="ag-art pl-art">
									<BatchSceneArt game="ask-grab" scene={current.scene} />
								</div>
							</div>
							<div class="pl-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
						<div class="ag-options pl-options" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								{@const bad = wrongActive && option === wrongValue}
								<button
									type="button"
									class="ag-option pl-card"
									class:good={chosen}
									class:wrong={bad}
									data-option={option}
									data-index={index}
									aria-label={optionLabel(option)}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="ag-opt-word">{optionLabel(option)}</span>
									{#if chosen}
										<span class="ag-tick" aria-hidden="true">✓</span>
										{@render sparks()}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Garden gate doors ────────────────────────────────── -->
				<div
					class="ag-stage gg-stage"
					data-variant="B"
					data-ready={ready}
					data-board={board + 1}
					data-level={current.level}
					data-phase={done ? 'done' : 'answer'}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="gg-scene" aria-hidden="true">
							<span class="gg-sun"></span>
							<span class="gg-cloud"></span>
							<span class="gg-hill gg-hill-1"></span>
							<span class="gg-hill gg-hill-2"></span>
							<span class="gg-hedge"></span>
							<span class="gg-butterfly gg-butterfly-1"></span>
							<span class="gg-butterfly gg-butterfly-2"></span>
						</div>
						<div class="gg-top">
							<div class="gg-sign">
								<div class="ag-art gg-art">
									<BatchSceneArt game="ask-grab" scene={current.scene} />
								</div>
							</div>
							<div class="gg-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
						<span class="gg-flower gg-flower-1" aria-hidden="true"></span>
						<span class="gg-flower gg-flower-2" aria-hidden="true"></span>
						<div class="gg-gate">
							<span class="gg-post gg-post-l" aria-hidden="true"></span>
							<span class="gg-post gg-post-r" aria-hidden="true"></span>
							<div class="ag-options gg-options" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									{@const chosen = correct && option === current.answer}
									{@const bad = wrongActive && option === wrongValue}
									<button
										type="button"
										class="ag-option gg-door"
										class:good={chosen}
										class:wrong={bad}
										data-option={option}
										data-index={index}
										aria-label={optionLabel(option)}
										disabled={feedback !== null}
										onclick={() => answer(option)}
									>
										<span class="gg-behind" aria-hidden="true"></span>
										<span class="gg-panel">
											<span class="gg-plaque">
												<span class="ag-opt-word">{optionLabel(option)}</span>
											</span>
											<span class="gg-knob" aria-hidden="true"></span>
										</span>
										{#if chosen}
											<span class="ag-tick" aria-hidden="true">✓</span>
											{@render sparks()}
										{/if}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Café bubbles ─────────────────────────────────────── -->
				<div
					class="ag-stage cb-stage"
					data-variant="C"
					data-ready={ready}
					data-board={board + 1}
					data-level={current.level}
					data-phase={done ? 'done' : 'answer'}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="cb-scene" aria-hidden="true">
							<span class="cb-lamp"></span>
							<span class="cb-shelf">
								{#each JARS as jar (jar)}
									<i
										class="cb-jar"
										class:cb-jar-honey={jar === 0}
										class:cb-jar-sky={jar === 1}
										class:cb-jar-coral={jar === 2}
									></i>
								{/each}
							</span>
							<span class="cb-floor"></span>
						</div>
						<div class="cb-top">
							<div class="cb-frame">
								<div class="ag-art cb-art">
									<BatchSceneArt game="ask-grab" scene={current.scene} />
								</div>
							</div>
							<div class="cb-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<span class="cb-cup" aria-hidden="true">
								<i class="cb-steam cb-steam-1"></i>
								<i class="cb-steam cb-steam-2"></i>
							</span>
						</div>
						<div class="ag-options cb-options" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								{@const bad = wrongActive && option === wrongValue}
								<button
									type="button"
									class="ag-option cb-bubble"
									class:good={chosen}
									class:wrong={bad}
									data-option={option}
									data-index={index}
									aria-label={optionLabel(option)}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="ag-opt-word">{optionLabel(option)}</span>
									{#if chosen}
										<span class="ag-tick" aria-hidden="true">✓</span>
										{@render sparks()}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback ag-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Ask or grab">
		<h2>
			Shared art reused
			<small>
				six shared <code>BatchSceneArt</code> scenes (<code>game="ask-grab"</code>) fill the tray
				and every picture sign; <code>BunnyFace</code>
				(<code>face.happy</code>) is the playground pal, gardener and café host,
				<code>FruitArt</code>
				(apple + watermelon) fills the win card and <code>Confetti</code> celebrates the finish — no new
				art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SCENES as scene, index (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art"><BatchSceneArt game="ask-grab" {scene} /></span>
					<figcaption>
						<code>{sceneArtKey(scene)}</code><small class="cue-shared">shared</small>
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

	.ag-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.ag-pips .ag-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.ag-pips .ag-pip.full {
		transform: scale(1.12);
		background: #f5a623;
		border-color: #f5a623;
	}

	.ag-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.6rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.2;
	}

	.ag-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.95rem;
		font-weight: 700;
		color: var(--ink-soft);
		line-height: 1.35;
	}

	/* ── Shared ask-or-grab mechanics ──────────────────────────────────────── */
	.ag-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.ag-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.ag-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ag-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.ag-options {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem;
		max-width: 32rem;
		margin: 0 auto;
	}

	.ag-option {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-width: 0;
		min-height: 5rem;
		padding: 0.55rem 0.65rem;
		border: 3px solid #e6d3b4;
		border-radius: 1.15rem;
		background: #fffdf7;
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		font-size: 1.4rem;
		line-height: 1.15;
		text-align: center;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.ag-option:disabled {
		cursor: default;
	}

	.ag-option.good {
		z-index: 5;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: ag-opt-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ag-option.wrong {
		z-index: 5;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: ag-opt-wobble 420ms ease-in-out 1;
	}

	.ag-opt-word {
		position: relative;
		z-index: 2;
		pointer-events: none;
	}

	.ag-tick {
		position: absolute;
		top: 0.3rem;
		right: 0.3rem;
		z-index: 7;
		display: grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.85rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: ag-tick-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ag-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 8;
		pointer-events: none;
	}

	.ag-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: ag-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.ag-spark:nth-child(2n) {
		background: #ffd166;
	}

	.ag-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes ag-opt-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.6rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.16rem) scale(1.03);
		}
	}

	@keyframes ag-bubble-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.35rem) scale(1.08) rotate(-1.5deg);
		}
		65% {
			transform: translateY(0.05rem) scale(0.98) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.04);
		}
	}

	@keyframes ag-opt-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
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

	@keyframes ag-tick-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes ag-spark-fly {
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

	@keyframes ag-bunny-hop {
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
	@keyframes ag-sun-pulse {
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

	@keyframes ag-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes ag-butterfly-flutter {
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

	@keyframes ag-swing {
		0%,
		100% {
			transform: rotate(-7deg);
		}
		50% {
			transform: rotate(7deg);
		}
	}

	@keyframes ag-flower-sway {
		0%,
		100% {
			transform: rotate(-7deg);
		}
		50% {
			transform: rotate(8deg);
		}
	}

	@keyframes ag-lamp-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(4deg);
		}
	}

	@keyframes ag-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.3rem) scale(0.85);
		}
		35% {
			opacity: 0.85;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.25rem) scale(1.1);
		}
	}

	.ag-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.pl-bunny,
	.gg-bunny,
	.cb-bunny {
		position: absolute;
		z-index: 4;
		pointer-events: none;
	}

	.pl-bunny :global(svg),
	.gg-bunny :global(svg),
	.cb-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pl-bunny.hop,
	.gg-bunny.hop,
	.cb-bunny.hop {
		animation: ag-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── A — Playground pick (pl-) ─────────────────────────────────────────── */
	.pl-stage {
		background: linear-gradient(180deg, #b9e0fb 0%, #dff1ff 22%, #d4ecff 40%, #c6e6fb 100%);
		padding: 0.4rem 0.55rem 0.75rem;
	}

	.pl-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.pl-sun {
		position: absolute;
		top: 0.6rem;
		right: 9%;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: ag-sun-pulse 3.6s ease-in-out infinite;
	}

	.pl-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.3rem 0.35rem 0 -0.2rem #ffffff,
			-1.1rem 0.35rem 0 -0.3rem #ffffff;
		animation: ag-cloud-drift 11s ease-in-out infinite alternate;
	}

	.pl-cloud-1 {
		top: 1.15rem;
		left: 8%;
	}

	.pl-cloud-2 {
		top: 2.5rem;
		left: 21%;
		width: 3rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.pl-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.pl-hill-1 {
		top: 4.5rem;
		left: -8%;
		width: 62%;
		height: 4.6rem;
		background: #b4dd8c;
	}

	.pl-hill-2 {
		top: 4.1rem;
		right: -10%;
		width: 68%;
		height: 5rem;
		background: #9fd175;
	}

	.pl-ground {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.6rem;
		bottom: 0;
		background: linear-gradient(#8fc46e, #79b25a);
	}

	.pl-slide {
		position: absolute;
		top: 1.9rem;
		right: 1.3rem;
		width: 3.4rem;
		height: 4.6rem;
		z-index: 1;
	}

	.pl-slide::before {
		content: '';
		position: absolute;
		right: 0.35rem;
		top: 0.3rem;
		width: 0.5rem;
		height: 3.4rem;
		border-radius: 0.2rem;
		background: repeating-linear-gradient(0deg, #e4b06c 0 0.38rem, #b97c42 0.38rem 0.52rem);
	}

	.pl-slide::after {
		content: '';
		position: absolute;
		left: 0.15rem;
		top: 1.4rem;
		width: 0.62rem;
		height: 3.1rem;
		border-radius: 0.4rem;
		background: linear-gradient(180deg, #ffb45e, #e4574f);
		transform: rotate(26deg);
		transform-origin: top center;
		box-shadow: 0 0.15rem 0.3rem rgba(80, 45, 15, 0.25);
	}

	.pl-swing {
		position: absolute;
		top: 0.95rem;
		left: 1.4rem;
		width: 2.8rem;
		height: 4rem;
		transform-origin: 50% 0;
		animation: ag-swing 3.2s ease-in-out infinite;
		z-index: 1;
	}

	.pl-swing::before {
		content: '';
		position: absolute;
		left: 0.45rem;
		top: 0.15rem;
		width: 1.9rem;
		height: 2.7rem;
		border-left: 2px solid #9a6a3a;
		border-right: 2px solid #9a6a3a;
	}

	.pl-swing::after {
		content: '';
		position: absolute;
		left: 0.3rem;
		top: 2.7rem;
		width: 2.2rem;
		height: 0.55rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #f5a623, #d98a1f);
		box-shadow: 0 0.15rem 0.25rem rgba(80, 45, 15, 0.25);
	}

	.pl-hopscotch {
		position: absolute;
		left: 8%;
		bottom: 0.55rem;
		display: flex;
		gap: 0.2rem;
		z-index: 1;
	}

	.pl-hopscotch i {
		display: block;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 0.3rem;
		border: 2px solid rgba(255, 255, 255, 0.75);
		background: rgba(255, 255, 255, 0.22);
	}

	.pl-hopscotch i:nth-child(2) {
		transform: translateY(-0.45rem);
		background: rgba(245, 166, 35, 0.35);
	}

	.pl-top {
		position: relative;
		z-index: 2;
		height: 7.9rem;
	}

	.pl-frame {
		position: absolute;
		left: 50%;
		top: 0.45rem;
		transform: translateX(-50%);
		width: 9.3rem;
		height: 7.15rem;
		padding: 0.42rem;
		border-radius: 1.05rem;
		border: 3px solid #d9a363;
		background: linear-gradient(180deg, #fffdf7, #fff3dd);
		box-shadow:
			0 0.35rem 0 #b97c42,
			0 0.62rem 0.9rem rgba(80, 45, 15, 0.22);
	}

	.pl-frame::before,
	.pl-frame::after {
		content: '';
		position: absolute;
		bottom: -1.05rem;
		width: 0.42rem;
		height: 1rem;
		border-radius: 0.2rem;
		background: #b97c42;
	}

	.pl-frame::before {
		left: 1.3rem;
		transform: rotate(8deg);
	}

	.pl-frame::after {
		right: 1.3rem;
		transform: rotate(-8deg);
	}

	.pl-bunny {
		left: 0.7rem;
		bottom: -0.15rem;
		width: 4.3rem;
		height: 4.3rem;
	}

	.pl-options {
		margin-top: 0.25rem;
	}

	.pl-card {
		background: linear-gradient(180deg, #fffdf7, #fff3dd);
		box-shadow:
			0 0.3rem 0 #d9c3a0,
			0 0.5rem 0.8rem rgba(80, 45, 15, 0.16);
	}

	.pl-card.good {
		background: #fff6e2;
	}

	/* ── B — Garden gate doors (gg-) ───────────────────────────────────────── */
	.gg-stage {
		background: linear-gradient(180deg, #cfe9ff 0%, #eaf6ff 22%, #e3f4d0 46%, #b7dc94 100%);
		padding: 0.4rem 0.55rem 0.85rem;
	}

	.gg-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.gg-sun {
		position: absolute;
		top: 0.55rem;
		right: 9%;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.65);
		animation: ag-sun-pulse 3.6s ease-in-out infinite;
	}

	.gg-cloud {
		position: absolute;
		top: 1.2rem;
		left: 9%;
		width: 3.8rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: ag-cloud-drift 12s ease-in-out infinite alternate;
	}

	.gg-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.gg-hill-1 {
		top: 4.9rem;
		left: -10%;
		width: 65%;
		height: 4.5rem;
		background: #a8d782;
	}

	.gg-hill-2 {
		top: 4.6rem;
		right: -12%;
		width: 70%;
		height: 4.9rem;
		background: #97cc72;
	}

	.gg-hedge {
		position: absolute;
		left: 0;
		right: 0;
		top: 6.55rem;
		height: 2.1rem;
		background:
			linear-gradient(0deg, #569a55 0 0.75rem, transparent 0.75rem),
			radial-gradient(circle at 1.1rem 100%, #63ac61 0 1.12rem, transparent 1.15rem) 0 0 / 2.2rem
				2.1rem repeat-x;
	}

	.gg-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: ag-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.gg-butterfly-1 {
		top: 1.9rem;
		left: 36%;
	}

	.gg-butterfly-2 {
		top: 2.7rem;
		left: 60%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.gg-butterfly::before,
	.gg-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.gg-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.gg-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.gg-flower {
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
		animation: ag-flower-sway 3.2s ease-in-out infinite;
	}

	.gg-flower-1 {
		left: 1.1rem;
		bottom: 1.55rem;
	}

	.gg-flower-2 {
		right: 1.1rem;
		bottom: 1.65rem;
		animation-delay: -1.2s;
	}

	.gg-top {
		position: relative;
		z-index: 2;
		height: 7.6rem;
	}

	.gg-sign {
		position: absolute;
		left: 50%;
		top: 0.15rem;
		transform: translateX(-50%);
		width: 9.4rem;
		height: 7rem;
		padding: 0.42rem;
		border-radius: 1rem;
		border: 3px solid #d9a363;
		background: linear-gradient(180deg, #fffdf7, #fff3dd);
		box-shadow:
			0 0.35rem 0 #b97c42,
			0 0.6rem 0.9rem rgba(80, 45, 15, 0.22);
	}

	.gg-sign::before,
	.gg-sign::after {
		content: '';
		position: absolute;
		top: -0.65rem;
		width: 2px;
		height: 0.72rem;
		background: #9a6a3a;
	}

	.gg-sign::before {
		left: 1.5rem;
	}

	.gg-sign::after {
		right: 1.5rem;
	}

	.gg-bunny {
		right: 0.9rem;
		bottom: -0.1rem;
		width: 4.1rem;
		height: 4.1rem;
	}

	.gg-gate {
		position: relative;
		z-index: 3;
		max-width: 31rem;
		margin: 0.15rem auto 0;
		padding-top: 0.55rem;
	}

	.gg-gate::before {
		content: '';
		position: absolute;
		left: -0.25rem;
		right: -0.25rem;
		top: 0;
		height: 0.65rem;
		border-radius: 0.32rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow:
			0 0.18rem 0 #8a5726,
			0 0.3rem 0.45rem rgba(80, 45, 15, 0.22);
	}

	.gg-post {
		position: absolute;
		top: 0.2rem;
		bottom: -0.25rem;
		width: 0.55rem;
		border-radius: 0.28rem;
		background: linear-gradient(90deg, #cf9552, #a86d34);
		box-shadow: 0 0.15rem 0.3rem rgba(80, 45, 15, 0.2);
		z-index: 4;
		pointer-events: none;
	}

	.gg-post-l {
		left: -0.15rem;
	}

	.gg-post-r {
		right: -0.15rem;
	}

	.gg-options {
		max-width: none;
		padding: 0.55rem 0.75rem 0.8rem;
	}

	.gg-door {
		display: block;
		min-height: 7rem;
		padding: 0;
		border: 3px solid #a86d34;
		border-radius: 3.4rem 3.4rem 0.7rem 0.7rem;
		background: #8a5726;
		overflow: visible;
	}

	.gg-behind {
		position: absolute;
		inset: 0;
		z-index: 0;
		border-radius: inherit;
		background: radial-gradient(circle at 50% 44%, #fff3c4 0 26%, #ffd166 46%, #f5a623 100%);
		overflow: hidden;
	}

	.gg-panel {
		position: absolute;
		inset: 0;
		z-index: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		border-radius: inherit;
		background:
			repeating-linear-gradient(90deg, rgba(120, 72, 28, 0.16) 0 2px, transparent 2px 1.45rem),
			linear-gradient(180deg, #e2b376, #c98f4d);
		box-shadow: inset 0 0.2rem 0 rgba(255, 240, 215, 0.45);
		transform-origin: left center;
		backface-visibility: hidden;
	}

	.gg-door.good {
		animation: none;
	}

	.gg-door.good .gg-panel {
		animation: ag-door-open 780ms cubic-bezier(0.4, 0, 0.2, 1) both;
	}

	.gg-door.wrong {
		border-color: #e4574f;
	}

	@keyframes ag-door-open {
		0% {
			transform: perspective(600px) rotateY(0deg);
		}
		100% {
			transform: perspective(600px) rotateY(-72deg);
		}
	}

	.gg-plaque {
		position: relative;
		z-index: 2;
		padding: 0.22rem 0.62rem;
		border-radius: 0.7rem;
		background: #fffdf7;
		border: 2px solid #a86d34;
		box-shadow: 0 0.18rem 0 rgba(90, 55, 20, 0.25);
		font-size: 1.12rem;
		font-weight: 800;
		line-height: 1.2;
		color: var(--ink);
		white-space: nowrap;
	}

	.gg-knob {
		position: relative;
		z-index: 2;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff3b0, #f5a623 65%, #c4841a);
		box-shadow: 0 1px 2px rgba(60, 35, 10, 0.4);
		align-self: flex-end;
		margin-right: 18%;
		margin-top: -0.2rem;
	}

	.gg-door .ag-tick {
		top: 0.4rem;
		right: 0.4rem;
	}

	/* ── C — Café bubbles (cb-) ────────────────────────────────────────────── */
	.cb-stage {
		background: linear-gradient(180deg, #fff1dc 0%, #ffe7cc 38%, #f7d9b5 72%, #e9bd8f 100%);
		padding: 0.45rem 0.6rem 0.95rem;
	}

	.cb-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.cb-lamp {
		position: absolute;
		top: 0.15rem;
		left: 1.35rem;
		width: 3rem;
		height: 3.6rem;
		transform-origin: 50% 0;
		animation: ag-lamp-sway 3.4s ease-in-out infinite;
	}

	.cb-lamp::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 1.45rem;
		background: #9a6a3a;
		transform: translateX(-50%);
	}

	.cb-lamp::after {
		content: '';
		position: absolute;
		left: 0.35rem;
		top: 1.35rem;
		width: 2.3rem;
		height: 1.55rem;
		border-radius: 55% 55% 22% 22% / 82% 82% 18% 18%;
		background: linear-gradient(180deg, #f5a623, #e4574f);
		box-shadow:
			0 0.35rem 0.7rem rgba(245, 166, 35, 0.55),
			inset 0 0.18rem 0 rgba(255, 240, 215, 0.45);
	}

	.cb-shelf {
		position: absolute;
		top: 2.55rem;
		right: 1.15rem;
		width: 5rem;
		height: 0.42rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #cf9552, #a86d34);
		box-shadow: 0 0.18rem 0.25rem rgba(90, 55, 20, 0.22);
	}

	.cb-jar {
		position: absolute;
		bottom: 0.42rem;
		width: 0.85rem;
		height: 1.15rem;
		border-radius: 0.3rem 0.3rem 0.25rem 0.25rem;
		border: 2px solid rgba(255, 253, 247, 0.85);
		background: #f5a623;
	}

	.cb-jar-honey {
		left: 0.45rem;
		height: 1.3rem;
		background: #f5a623;
	}

	.cb-jar-sky {
		left: 1.7rem;
		background: #5aa9e6;
	}

	.cb-jar-coral {
		left: 2.95rem;
		height: 1rem;
		background: #e4574f;
	}

	.cb-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 5.2rem;
		background:
			repeating-linear-gradient(90deg, rgba(160, 100, 50, 0.12) 0 2px, transparent 2px 2.2rem),
			repeating-linear-gradient(0deg, rgba(160, 100, 50, 0.12) 0 2px, transparent 2px 2.2rem),
			linear-gradient(180deg, #eec89c, #e2b183);
		border-top: 2px solid rgba(160, 100, 50, 0.22);
	}

	.cb-top {
		position: relative;
		z-index: 2;
		height: 7.9rem;
	}

	.cb-frame {
		position: absolute;
		left: 50%;
		top: 0.4rem;
		transform: translateX(-50%);
		width: 9.3rem;
		height: 7.15rem;
		padding: 0.42rem;
		border-radius: 1.2rem;
		border: 3px solid #d9a363;
		background: linear-gradient(180deg, #fffdf7, #fff3dd);
		box-shadow:
			0 0.35rem 0 #b97c42,
			0 0.62rem 0.9rem rgba(80, 45, 15, 0.22);
	}

	.cb-frame::before {
		content: '';
		position: absolute;
		inset: 0.16rem;
		border: 2px dashed rgba(201, 154, 94, 0.55);
		border-radius: 0.9rem;
		pointer-events: none;
	}

	.cb-art {
		position: relative;
		z-index: 1;
	}

	.cb-bunny {
		left: 0.75rem;
		bottom: -0.1rem;
		width: 4.1rem;
		height: 4.1rem;
	}

	.cb-cup {
		position: absolute;
		right: 1.35rem;
		bottom: 0.2rem;
		width: 2.5rem;
		height: 1.65rem;
		z-index: 2;
		border-radius: 0.3rem 0.3rem 0.85rem 0.85rem;
		border: 3px solid #b97c42;
		background: linear-gradient(180deg, #fffdf7, #ffe9c9);
		box-shadow: 0 0.2rem 0.35rem rgba(90, 55, 20, 0.2);
	}

	.cb-cup::after {
		content: '';
		position: absolute;
		right: -0.62rem;
		top: 0.22rem;
		width: 0.58rem;
		height: 0.75rem;
		border: 3px solid #b97c42;
		border-left: none;
		border-radius: 0 999px 999px 0;
	}

	.cb-steam {
		position: absolute;
		top: -1.15rem;
		width: 0.28rem;
		height: 0.9rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.9);
		box-shadow: 0 0 0.3rem rgba(255, 255, 255, 0.6);
		animation: ag-steam-rise 2.8s ease-in-out infinite;
	}

	.cb-steam-1 {
		left: 0.55rem;
	}

	.cb-steam-2 {
		left: 1.35rem;
		animation-delay: -1.3s;
		animation-duration: 3.2s;
	}

	.cb-options {
		gap: 0.8rem;
		padding-bottom: 0.45rem;
	}

	.cb-bubble {
		border-radius: 1.7rem;
		background: #fffdf7;
		box-shadow:
			0 0.3rem 0 #d9c3a0,
			0 0.5rem 0.8rem rgba(80, 45, 15, 0.14);
	}

	.cb-bubble::after {
		content: '';
		position: absolute;
		bottom: -0.68rem;
		width: 0;
		height: 0;
		border-left: 0.55rem solid transparent;
		border-right: 0.55rem solid transparent;
		border-top: 0.68rem solid #fffdf7;
		filter: drop-shadow(0 0.12rem 0 #d9c3a0);
		pointer-events: none;
	}

	.cb-bubble:first-child::after {
		left: 1.4rem;
	}

	.cb-bubble:last-child::after {
		right: 1.4rem;
	}

	.cb-bubble.good {
		background: #fff6e2;
		animation: ag-bubble-pop 620ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.cb-bubble.good::after {
		border-top-color: #fff6e2;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.ag-win-art {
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

	.ag-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.ag-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ag-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.ag-win-stars span:nth-child(2) {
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
		grid-template-columns: repeat(6, minmax(0, 1fr));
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

	.cue-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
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
			padding: 0.95rem 0.8rem 0.85rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.ag-prompt {
			font-size: 1.38rem;
		}

		.ag-hint {
			font-size: 0.86rem;
		}

		.ag-stage {
			border-radius: 1.15rem;
		}

		.ag-option {
			font-size: 1.22rem;
			min-height: 4.8rem;
			border-radius: 1rem;
		}

		.ag-options {
			gap: 0.55rem;
		}

		.pl-top {
			height: 6.7rem;
		}

		.pl-frame {
			top: 0.35rem;
			width: 7.9rem;
			height: 6.1rem;
			padding: 0.32rem;
			border-radius: 0.9rem;
		}

		.pl-frame::before {
			left: 1rem;
		}

		.pl-frame::after {
			right: 1rem;
		}

		.pl-bunny {
			left: 0.35rem;
			bottom: 0.05rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.pl-sun {
			top: 0.5rem;
			right: 7%;
			width: 2.1rem;
			height: 2.1rem;
		}

		.pl-cloud-1 {
			top: 0.9rem;
			left: 9%;
			width: 3rem;
			height: 0.85rem;
		}

		.pl-cloud-2 {
			top: 2rem;
			left: 16%;
			width: 2.2rem;
			height: 0.65rem;
		}

		.pl-slide {
			top: 1.55rem;
			right: 0.7rem;
			width: 2.6rem;
			height: 3.8rem;
		}

		.pl-slide::before {
			height: 2.9rem;
		}

		.pl-slide::after {
			height: 2.6rem;
			left: 0;
		}

		.pl-swing {
			top: 0.7rem;
			left: 0.85rem;
			width: 2.1rem;
			height: 3.1rem;
		}

		.pl-swing::before {
			left: 0.3rem;
			width: 1.45rem;
			height: 2.1rem;
		}

		.pl-swing::after {
			left: 0.15rem;
			top: 2.1rem;
			width: 1.75rem;
			height: 0.45rem;
		}

		.pl-ground {
			top: 4.7rem;
		}

		.pl-hill-1 {
			top: 3.6rem;
			height: 4rem;
		}

		.pl-hill-2 {
			top: 3.3rem;
			height: 4.3rem;
		}

		.pl-hopscotch {
			left: 5%;
			bottom: 0.4rem;
		}

		.pl-hopscotch i {
			width: 1.05rem;
			height: 1.05rem;
		}

		.gg-top {
			height: 6.6rem;
		}

		.gg-sign {
			top: 0.15rem;
			width: 8rem;
			height: 6.1rem;
			padding: 0.32rem;
			border-radius: 0.9rem;
		}

		.gg-sign::before {
			left: 1.2rem;
		}

		.gg-sign::after {
			right: 1.2rem;
		}

		.gg-bunny {
			right: 0.3rem;
			bottom: 0.05rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.gg-sun {
			top: 0.45rem;
			right: 7%;
			width: 1.9rem;
			height: 1.9rem;
		}

		.gg-cloud {
			top: 1rem;
			left: 8%;
			width: 2.8rem;
			height: 0.8rem;
		}

		.gg-butterfly-1 {
			top: 1.5rem;
			left: 34%;
		}

		.gg-butterfly-2 {
			top: 2.2rem;
			left: 60%;
		}

		.gg-hill-1 {
			top: 4.2rem;
			height: 3.8rem;
		}

		.gg-hill-2 {
			top: 3.9rem;
			height: 4.1rem;
		}

		.gg-hedge {
			top: 5.7rem;
			height: 1.8rem;
			background:
				linear-gradient(0deg, #569a55 0 0.65rem, transparent 0.65rem),
				radial-gradient(circle at 0.95rem 100%, #63ac61 0 0.97rem, transparent 1rem) 0 0 / 1.9rem
					1.8rem repeat-x;
		}

		.gg-flower {
			width: 0.7rem;
			height: 0.7rem;
			box-shadow:
				0.36rem 0 0 -0.11rem #ffffff,
				-0.36rem 0 0 -0.11rem #ffffff,
				0 0.36rem 0 -0.11rem #ffffff,
				0 -0.36rem 0 -0.11rem #ffffff;
		}

		.gg-flower-1 {
			left: 0.75rem;
			bottom: 1.25rem;
		}

		.gg-flower-2 {
			right: 0.75rem;
			bottom: 1.35rem;
		}

		.gg-gate {
			padding-top: 0.45rem;
		}

		.gg-options {
			padding: 0.5rem 0.5rem 0.7rem;
			gap: 0.55rem;
		}

		.gg-door {
			min-height: 6.4rem;
			border-radius: 2.9rem 2.9rem 0.65rem 0.65rem;
		}

		.gg-post {
			width: 0.45rem;
		}

		.gg-plaque {
			font-size: 1rem;
			padding: 0.2rem 0.5rem;
		}

		.cb-top {
			height: 6.7rem;
		}

		.cb-frame {
			top: 0.35rem;
			width: 7.9rem;
			height: 6.1rem;
			padding: 0.32rem;
			border-radius: 1rem;
		}

		.cb-bunny {
			left: 0.35rem;
			bottom: 0.05rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.cb-lamp {
			top: 0.15rem;
			left: 0.9rem;
			width: 2.4rem;
			height: 3rem;
		}

		.cb-lamp::after {
			left: 0.25rem;
			top: 1.15rem;
			width: 1.9rem;
			height: 1.3rem;
		}

		.cb-shelf {
			top: 2.15rem;
			right: 0.8rem;
			width: 4.1rem;
		}

		.cb-jar {
			width: 0.7rem;
			height: 0.95rem;
		}

		.cb-jar-honey {
			left: 0.35rem;
			height: 1.1rem;
		}

		.cb-jar-sky {
			left: 1.4rem;
		}

		.cb-jar-coral {
			left: 2.45rem;
			height: 0.85rem;
		}

		.cb-cup {
			right: 0.75rem;
			bottom: 0.15rem;
			width: 2.1rem;
			height: 1.4rem;
		}

		.cb-options {
			gap: 0.65rem;
		}

		.cb-bubble {
			border-radius: 1.4rem;
		}

		.ag-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.cue-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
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
		.proto-shell :global(svg *),
		.pl-sun,
		.pl-cloud,
		.pl-swing,
		.gg-sun,
		.gg-cloud,
		.gg-butterfly,
		.gg-flower,
		.cb-lamp,
		.cb-steam,
		.pl-bunny.hop,
		.gg-bunny.hop,
		.cb-bunny.hop,
		.ag-option.good,
		.ag-option.wrong,
		.gg-panel,
		.ag-tick,
		.ag-burst,
		.ag-spark,
		.ag-win-art,
		.ag-win-cue :global(svg) {
			animation: none !important;
		}

		.ag-burst {
			display: none !important;
		}

		.ag-option.good,
		.ag-option.wrong,
		.pl-bunny.hop,
		.gg-bunny.hop,
		.cb-bunny.hop,
		.gg-panel {
			transform: none !important;
		}
	}
</style>
