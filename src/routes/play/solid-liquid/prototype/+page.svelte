<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Solid or liquid redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared BatchSceneArt
	 * (game="solid-liquid"), BunnyFace (face.happy), Confetti and FruitArt
	 * (apple + watermelon):
	 *   A Kitchen sorting bins (kb-) — sunny kitchen counter, crate vs glass jar.
	 *   B Snow-or-wave dial (sd-)   — mountain lake, two-half dial with a needle.
	 *   C Bunny's lab lever (ll-)   — Bunny's garden lab bench, two-way lever.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		SOLID_LIQUID_SCENES,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/solid-liquid-prototype.js';
	import { SOLID_LIQUID_ROUNDS, type SolidLiquidId } from '#lib/solid-liquid.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const HELPER_GOOD = 'Yes!';
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	let iteration = $state<PrototypeMechanicKey>('A');
	let ready = $state(false);
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/solid-liquid', { locale }));

	onMount(() => {
		let initial: PrototypeMechanicKey | null = null;
		try {
			const raw = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(raw)) initial = raw;
		} catch {
			initial = null;
		}
		if (initial && initial !== iteration) iteration = initial;
		ready = true;
	});

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<SolidLiquidId | null>(null);
	let wrongValue = $state<SolidLiquidId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');

	function labelFor(value: SolidLiquidId): string {
		return value === 'solid' ? m.solidliq_solid() : m.solidliq_liquid();
	}

	const promptText = $derived(m.solidliq_prompt());
	const hintText = $derived(m.solidliq_hint());
	const helperText = $derived(
		correct ? HELPER_GOOD : wrongActive ? active.helperWrong : active.helperIdle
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

	function answer(value: SolidLiquidId): void {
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
					playSfx('win');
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
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			/* ignore */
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

	// ── State panel ─────────────────────────────────────────────────────────
	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		summary: done ? '—' : `${current.scene} → ${current.answer}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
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

{#snippet sparks(prefix: string)}
	<span class="proto-burst {prefix}-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="proto-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet kbBin(option: SolidLiquidId, index: number)}
	<button
		type="button"
		class="proto-option kb-bin"
		class:good={correct && option === current.answer}
		class:wrong={wrongActive && option === wrongValue}
		data-index={index}
		data-option={option}
		data-side={index === 0 ? 'left' : 'right'}
		disabled={feedback !== null}
		aria-label={labelFor(option)}
		onclick={() => answer(option)}
	>
		<span class="kb-bin-art" aria-hidden="true">
			{#if option === 'solid'}
				<span class="kb-crate"><i></i><i></i><i></i></span>
			{:else}
				<span class="kb-jar"><i></i></span>
			{/if}
		</span>
		<span class="kb-bin-label">{labelFor(option)}</span>
	</button>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done {cfg.prefix}-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="proto-win-art" aria-hidden="true">
			<span class="proto-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="proto-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="proto-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Solid or liquid redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-ready={ready}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Solid or liquid — mechanics</h1>
		<p>
			Learning goal: <strong>{m.solidliq_desc()}</strong> Existing shape: a picture cue rendered
			with
			<code>BatchSceneArt</code>
			(<code>game="solid-liquid"</code>) and a localized prompt <code>solidliq_prompt</code>
			(<strong class="banner-prompt">“{promptText}”</strong>), hint <code>solidliq_hint</code>
			(<strong class="banner-hint">“{hintText}”</strong>) and two answer labels
			<code>solidliq_solid</code> / <code>solidliq_liquid</code>
			(<strong class="banner-labels">“{m.solidliq_solid()}” / “{m.solidliq_liquid()}”</strong>).
			<code>SOLID_LIQUID_LEVELS</code> sets each level's scenes (<code>EARLY</code> block + water,
			<code>MID</code> adds rock + juice, <code>ALL</code> adds ice-cube + milk),
			<code>SCENE_ANSWER</code> maps each scene to solid or liquid and <code>pickRounds</code> deals
			<code>SOLID_LIQUID_ROUNDS</code> ({SOLID_LIQUID_ROUNDS}) rounds with shuffled
			<code>[solid, liquid]</code> options. This round prototypes three genuinely different
			mechanics over the same four demo boards mirroring the level ladder (levels 1, 4, 7, 10),
			derived from seeded <code>pickRounds</code> deals and validated against
			<code>SOLID_LIQUID_LEVELS</code>
			/
			<code>SCENE_ANSWER</code>
			(both answers, both option orders and both sides):
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}Board {b.id} Level {b.level} / {b.scene}
				→ {b.answer} / options {b.options.join(' / ')} (answer {b.side}){/each}.
			<strong>A Kitchen sorting bins</strong>
			— a sunny kitchen counter with a tiled wall, a window with a sun, a pot with rising steam and the
			shared Bunny as kitchen helper; a wooden solid crate and a glass liquid jar flank the picture card.
			Tap the bin it belongs in: the card slides toward the chosen bin with a honey ring, 6 sparks fly
			and Bunny hops.
			<strong>B Snow-or-wave dial</strong>
			— a bright mountain lake with sun, clouds, snowflakes and a lapping lake behind a round two-half
			dial (snowy solid half, watery liquid half) with the picture in its hub. Tap a half: the needle
			swings toward it, the hub gains a honey ring and 6 sparks fly.
			<strong>C Bunny's lab lever</strong>
			— Bunny's garden lab with sun, clouds, bushes, a bubbling flask and test tube, and a long wooden
			bench carrying a two-way lever under a specimen window and lamp. Tap either end of the lever: the
			knob slides across, the lamp lights honey on the right side, 6 sparks fly and Bunny hops. Every
			right answer gives localized <code>correctTap</code> “{m.correctTap()}” (<code>
				.feedback.good
			</code>), 6 sparks, a 1040 ms honey-pip hold (the hold pip waits empty for 140 ms, then fills,
			and the board advances when the hold ends); every wrong answer gives localized
			<code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock on the
			options (no fail state, misses counted). The 4th-board win card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and Play
			again. Shared art only: <code>BatchSceneArt</code> (<code>game="solid-liquid"</code> for the
			six scenes <code>block</code>, <code>rock</code>, <code>ice-cube</code>, <code>water</code>,
			<code>juice</code>, <code>milk</code>), <code>BunnyFace</code> (<code>face.happy</code>),
			<code>Confetti</code> and <code>FruitArt</code> apple + watermelon — existing shared components
			and art keys, no new art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Solid or liquid mechanics">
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
				<h2 class="proto-title">{m.solidliq_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips proto-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip proto-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="proto-prompt">{promptText}</p>
				<p class="proto-hint">{hintText}</p>
				<p class="proto-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Kitchen sorting bins ─────────────────────────────── -->
				<div
					class="proto-stage kb-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done || !picked ? '' : picked}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="kb-room" aria-hidden="true">
							<span class="kb-tile"></span>
							<span class="kb-window">
								<i class="kb-sun"></i>
								<i class="kb-window-bar kb-window-bar-v"></i>
								<i class="kb-window-bar kb-window-bar-h"></i>
							</span>
							<span class="kb-shelf"></span>
							<span class="kb-pot">
								<i class="kb-steam kb-steam-1"></i>
								<i class="kb-steam kb-steam-2"></i>
							</span>
							<i class="kb-leaf kb-leaf-1"></i>
							<i class="kb-leaf kb-leaf-2"></i>
						</div>
						<div class="kb-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="kb-top" aria-hidden="true"></div>
						<div class="kb-counter">
							{@render kbBin(current.options[0], 0)}
							<div
								class="kb-cue"
								class:good={correct}
								class:wrong={wrongActive}
								class:to-left={correct && picked === current.options[0]}
								class:to-right={correct && picked === current.options[1]}
								aria-hidden="true"
							>
								<span class="kb-cue-art">
									<BatchSceneArt game="solid-liquid" scene={current.scene} />
								</span>
								{#if correct}{@render sparks('kb')}{/if}
							</div>
							{@render kbBin(current.options[1], 1)}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Snow-or-wave dial ────────────────────────────────── -->
				<div
					class="proto-stage sd-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done || !picked ? '' : picked}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sd-scene" aria-hidden="true">
							<i class="sd-sun"></i>
							<i class="sd-cloud sd-cloud-1"></i>
							<i class="sd-cloud sd-cloud-2"></i>
							<i class="sd-flake sd-flake-1"></i>
							<i class="sd-flake sd-flake-2"></i>
							<i class="sd-flake sd-flake-3"></i>
							<span class="sd-peak sd-peak-1"></span>
							<span class="sd-peak sd-peak-2"></span>
							<span class="sd-lake"></span>
						</div>
						<div class="sd-dial" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								<button
									type="button"
									class="proto-option sd-option"
									class:good={correct && option === current.answer}
									class:wrong={wrongActive && option === wrongValue}
									data-index={index}
									data-option={option}
									data-side={index === 0 ? 'left' : 'right'}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="sd-label">{labelFor(option)}</span>
								</button>
							{/each}
							<span
								class="sd-needle"
								class:left={picked !== null && picked === current.options[0]}
								class:right={picked !== null && picked === current.options[1]}
								class:good={correct}
								class:retry={wrongActive}
								aria-hidden="true"
							></span>
							<div class="sd-hub" class:good={correct} class:wrong={wrongActive} aria-hidden="true">
								<span class="sd-cue-art">
									<BatchSceneArt game="solid-liquid" scene={current.scene} />
								</span>
								{#if correct}{@render sparks('sd')}{/if}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Bunny's lab lever ────────────────────────────────── -->
				<div
					class="proto-stage ll-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done || !picked ? '' : picked}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ll-scene" aria-hidden="true">
							<i class="ll-sun"></i>
							<i class="ll-cloud ll-cloud-1"></i>
							<i class="ll-cloud ll-cloud-2"></i>
							<span class="ll-bush ll-bush-1"></span>
							<span class="ll-bush ll-bush-2"></span>
							<i class="ll-leaf ll-leaf-1"></i>
							<i class="ll-leaf ll-leaf-2"></i>
							<i class="ll-leaf ll-leaf-3"></i>
						</div>
						<div class="ll-top">
							<div class="ll-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="ll-stand" aria-hidden="true">
								<span class="ll-lamp" class:on={correct}></span>
								<div class="ll-view" class:good={correct} class:wrong={wrongActive}>
									<span class="ll-cue-art">
										<BatchSceneArt game="solid-liquid" scene={current.scene} />
									</span>
									{#if correct}{@render sparks('ll')}{/if}
								</div>
							</div>
							<div class="ll-glassware" aria-hidden="true">
								<span class="ll-flask"><i class="ll-flask-liquid"></i></span>
								<span class="ll-tube">
									<i class="ll-bubble ll-bubble-1"></i>
									<i class="ll-bubble ll-bubble-2"></i>
								</span>
							</div>
						</div>
						<div class="ll-bench">
							<div class="ll-lever">
								<span class="ll-track" aria-hidden="true"></span>
								<span
									class="ll-knob"
									class:left={picked !== null && picked === current.options[0]}
									class:right={picked !== null && picked === current.options[1]}
									class:good={correct}
									class:wrong={wrongActive}
									aria-hidden="true"
								></span>
								<div class="ll-ends">
									{#each current.options as option, index (option)}
										<button
											type="button"
											class="proto-option ll-end"
											class:good={correct && option === current.answer}
											class:wrong={wrongActive && option === wrongValue}
											data-index={index}
											data-option={option}
											data-side={index === 0 ? 'left' : 'right'}
											disabled={feedback !== null}
											aria-label={labelFor(option)}
											onclick={() => answer(option)}
										>
											<span class="ll-end-text">{labelFor(option)}</span>
										</button>
									{/each}
								</div>
							</div>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback proto-feedback"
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
					<dt>Prompt / answer</dt>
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

	<section class="proto-tray" aria-label="Shared art in Solid or liquid">
		<h2>
			Shared art reused
			<small>
				<code>BatchSceneArt</code> renders the six <code>solid-liquid</code> scenes (<code>
					block
				</code>, <code>rock</code>, <code>ice-cube</code>, <code>water</code>, <code>juice</code>,
				<code>milk</code>); <code>BunnyFace</code> (<code>face.happy</code>) helps in the kitchen
				and lab, <code>FruitArt</code> apple + watermelon fill the win card and
				<code>Confetti</code>
				celebrates — no new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each SOLID_LIQUID_SCENES as scene, index (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art"><BatchSceneArt game="solid-liquid" {scene} /></span>
					<figcaption>
						<code>scene: {scene}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-sticker="apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-sticker="watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" i={2} /></span>
				<figcaption>
					<code>fruit.watermelon</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-sticker="face-happy">
				<span class="cue-art"><BunnyFace emotion="happy" i={0} /></span>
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

	.proto-banner .banner-prompt,
	.proto-banner .banner-hint,
	.proto-banner .banner-labels {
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
		max-width: 38rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.86rem;
		line-height: 1.42;
	}

	.proto-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.proto-pips .proto-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.proto-pips .proto-pip.full {
		transform: scale(1.12);
	}

	.proto-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.proto-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.proto-helper {
		margin: 0.35rem auto 0;
		max-width: 34rem;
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

	.proto-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.proto-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	.proto-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared stage + options + sparks + bunny ───────────────────────────── */
	.proto-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
		min-height: 21.5rem;
		display: flex;
		flex-direction: column;
	}

	.proto-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
		min-height: 0;
		display: block;
	}

	.proto-option {
		cursor: pointer;
		color: inherit;
		font: inherit;
		-webkit-tap-highlight-color: transparent;
	}

	.proto-option:disabled {
		cursor: default;
	}

	.proto-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.proto-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: proto-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.proto-spark:nth-child(2n) {
		background: #ffd166;
	}

	.proto-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes proto-spark-fly {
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

	@keyframes proto-cue-hop {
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
			transform: translateY(-0.16rem) scale(1.03);
		}
	}

	@keyframes proto-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.28rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.22rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.16rem) rotate(2deg);
		}
	}

	@keyframes proto-bunny-hop {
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

	.kb-bunny :global(svg),
	.ll-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	/* ── A — Kitchen sorting bins (kb-) ────────────────────────────────────── */
	.kb-stage {
		background: linear-gradient(180deg, #ffe9c8 0%, #fff5e2 34%, #f7dcb2 58%, #ecc287 100%);
		padding: 0.55rem 0.6rem 0.85rem;
	}

	.kb-room {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.kb-tile {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 52%;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.5) 0 2px, transparent 2px 2.4rem),
			repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.5) 0 2px, transparent 2px 1.8rem),
			linear-gradient(180deg, #fdf0d8, #f4dfbd);
		opacity: 0.75;
	}

	.kb-window {
		position: absolute;
		top: 0.75rem;
		left: 36%;
		width: 5.2rem;
		height: 4.1rem;
		border-radius: 0.7rem;
		border: 0.28rem solid #fffdf7;
		background: linear-gradient(180deg, #8fd0f5, #d9f0ff 70%, #c9ebc0 70%, #b9e2ad);
		box-shadow:
			0 0.2rem 0.5rem rgba(120, 80, 30, 0.18),
			inset 0 0 0 1px rgba(120, 90, 50, 0.08);
		overflow: hidden;
	}

	.kb-sun {
		position: absolute;
		top: 0.35rem;
		right: 0.45rem;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.8rem rgba(255, 210, 74, 0.7);
		animation: kb-sun-pulse 3.6s ease-in-out infinite;
	}

	.kb-window-bar {
		position: absolute;
		background: #fffdf7;
		opacity: 0.9;
	}

	.kb-window-bar-v {
		top: 0;
		bottom: 0;
		left: 50%;
		width: 0.22rem;
		transform: translateX(-50%);
	}

	.kb-window-bar-h {
		left: 0;
		right: 0;
		top: 50%;
		height: 0.22rem;
		transform: translateY(-50%);
	}

	.kb-shelf {
		position: absolute;
		top: 4.35rem;
		right: 0.85rem;
		width: 5.4rem;
		height: 0.42rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow:
			0 0.18rem 0 #8a5726,
			0 0.3rem 0.4rem rgba(80, 45, 15, 0.2);
	}

	.kb-pot {
		position: absolute;
		top: 2.75rem;
		right: 2rem;
		width: 2.7rem;
		height: 1.65rem;
		border-radius: 0.35rem 0.35rem 0.9rem 0.9rem;
		background: linear-gradient(180deg, #f08a6c, #d95f45);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 220, 200, 0.45),
			0 0.15rem 0.25rem rgba(80, 40, 20, 0.22);
	}

	.kb-pot::before {
		content: '';
		position: absolute;
		left: -0.28rem;
		right: -0.28rem;
		top: -0.16rem;
		height: 0.3rem;
		border-radius: 999px;
		background: #b94a35;
	}

	.kb-steam {
		position: absolute;
		top: -1.35rem;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.85);
		opacity: 0;
	}

	.kb-steam-1 {
		left: 0.65rem;
		animation: kb-steam-rise 2.2s ease-in-out infinite;
	}

	.kb-steam-2 {
		left: 1.45rem;
		animation: kb-steam-rise 2.2s ease-in-out -0.9s infinite;
	}

	.kb-leaf {
		position: absolute;
		top: 0.25rem;
		width: 1.05rem;
		height: 0.55rem;
		border-radius: 999px 0 999px 0;
		background: #5da85f;
		transform-origin: left center;
		animation: kb-leaf-sway 3.2s ease-in-out infinite;
	}

	.kb-leaf-1 {
		right: 1.5rem;
	}

	.kb-leaf-2 {
		top: 1.05rem;
		right: 0.9rem;
		background: #6bb86c;
		animation-delay: -1.1s;
	}

	.kb-bunny {
		position: absolute;
		top: 0.95rem;
		left: 1.15rem;
		z-index: 2;
		width: 4.2rem;
		height: 4.2rem;
	}

	.kb-bunny.hop {
		animation: proto-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.kb-top {
		height: 5.3rem;
		flex: none;
	}

	.kb-counter {
		position: relative;
		z-index: 3;
		margin-top: auto;
		display: grid;
		grid-template-columns: minmax(4.6rem, 1fr) minmax(0, 1.3fr) minmax(4.6rem, 1fr);
		gap: clamp(0.3rem, 1.5vw, 0.7rem);
		align-items: center;
		padding: 0.55rem 0.5rem 0.6rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #f8e2bf, #eec78e 55%, #d9a566);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 248, 232, 0.7),
			0 0.38rem 0 #b98448,
			0 0.6rem 0.8rem rgba(120, 70, 25, 0.22);
	}

	.kb-bin {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.3rem;
		min-width: 0;
		min-height: 8.3rem;
		padding: 0.45rem 0.25rem;
		border-radius: 1.05rem;
		border: 2px solid #e6c99c;
		background: linear-gradient(180deg, #fffdf7, #fff4de);
		box-shadow: 0 0.26rem 0.45rem rgba(110, 70, 30, 0.16);
		transition:
			transform 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			background 160ms ease;
	}

	.kb-bin:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.kb-bin-art {
		display: grid;
		place-items: center;
		width: 100%;
		height: 3.7rem;
	}

	.kb-crate {
		position: relative;
		display: block;
		width: 3.1rem;
		height: 2.6rem;
		margin-top: 0.45rem;
		border-radius: 0.35rem 0.35rem 0.55rem 0.55rem;
		background: repeating-linear-gradient(0deg, #cf9552 0 0.46rem, #a86d34 0.46rem 0.58rem);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 240, 215, 0.45),
			0 0.2rem 0.3rem rgba(80, 45, 15, 0.22);
	}

	.kb-crate i {
		position: absolute;
		top: -0.42rem;
		width: 0.66rem;
		height: 0.62rem;
		border-radius: 0.14rem;
		background: linear-gradient(135deg, #f3e4c8, #c9ad7e);
		border: 1px solid #a98b5c;
	}

	.kb-crate i:nth-child(1) {
		left: 0.28rem;
	}

	.kb-crate i:nth-child(2) {
		left: 1.2rem;
		top: -0.62rem;
	}

	.kb-crate i:nth-child(3) {
		right: 0.28rem;
	}

	.kb-jar {
		position: relative;
		display: block;
		width: 2.6rem;
		height: 2.95rem;
		margin-top: 0.3rem;
		border-radius: 0.5rem 0.5rem 0.85rem 0.85rem;
		border: 2px solid #9cc8dd;
		background: linear-gradient(
			180deg,
			rgba(224, 243, 252, 0.85) 0 34%,
			rgba(126, 190, 224, 0.8) 34% 100%
		);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.7),
			0 0.2rem 0.3rem rgba(60, 110, 140, 0.18);
	}

	.kb-jar::before {
		content: '';
		position: absolute;
		left: -0.18rem;
		right: -0.18rem;
		top: -0.34rem;
		height: 0.42rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
	}

	.kb-jar i {
		position: absolute;
		left: 0.2rem;
		right: 0.2rem;
		bottom: 0.55rem;
		height: 0.3rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.75);
	}

	.kb-bin-label {
		display: inline-block;
		max-width: 100%;
		padding: 0.18rem 0.55rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 2px solid #ecd6b2;
		font-size: clamp(0.92rem, 2.3vw, 1.12rem);
		font-weight: 800;
		line-height: 1.2;
		color: #7a4a12;
		white-space: nowrap;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.kb-bin.good {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff9e6, #ffefc4);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0.3rem 0.55rem rgba(140, 90, 20, 0.2);
	}

	.kb-bin.good .kb-bin-label {
		border-color: #f5a623;
		background: #f5a623;
		color: #ffffff;
	}

	.kb-bin.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff4f2, #ffe4e0);
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.24);
		animation: proto-wobble 420ms ease-in-out 1;
	}

	.kb-bin.wrong .kb-bin-label {
		border-color: #e4574f;
		background: #e4574f;
		color: #ffffff;
	}

	.kb-cue {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		max-width: 11rem;
		aspect-ratio: 1;
		margin: 0 auto;
		padding: 0.45rem;
		border-radius: 1.15rem;
		border: 2px solid #f0dcbb;
		background: #fffdf7;
		box-shadow: 0 0.28rem 0.55rem rgba(110, 70, 30, 0.18);
		transition:
			transform 260ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.kb-cue-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.kb-cue-art :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.kb-cue.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.32),
			0 0.4rem 0.75rem rgba(140, 90, 20, 0.22);
	}

	.kb-cue.good .kb-cue-art {
		animation: proto-cue-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.kb-cue.good.to-left {
		transform: translateX(-1.05rem) rotate(-4deg);
	}

	.kb-cue.good.to-right {
		transform: translateX(1.05rem) rotate(4deg);
	}

	.kb-cue.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.24);
	}

	.kb-cue.wrong .kb-cue-art {
		animation: proto-wobble 420ms ease-in-out 1;
	}

	@keyframes kb-sun-pulse {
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

	@keyframes kb-steam-rise {
		0% {
			transform: translateY(0.5rem) scaleX(1);
			opacity: 0;
		}
		35% {
			opacity: 0.85;
		}
		100% {
			transform: translateY(-1.5rem) scaleX(1.3);
			opacity: 0;
		}
	}

	@keyframes kb-leaf-sway {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(8deg);
		}
	}

	/* ── B — Snow-or-wave dial (sd-) ───────────────────────────────────────── */
	.sd-stage {
		background: linear-gradient(
			180deg,
			#a9d8f7 0%,
			#cdeafc 22%,
			#e2f5ff 40%,
			#c9edf0 58%,
			#93d2e4 78%,
			#63b7d6 100%
		);
		padding: 0.5rem 0.55rem 0.9rem;
		align-items: center;
	}

	.sd-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.sd-sun {
		position: absolute;
		top: 0.8rem;
		right: 10%;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: sd-sun-pulse 3.8s ease-in-out infinite;
	}

	.sd-cloud {
		position: absolute;
		width: 4rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.2rem 0.32rem 0 -0.2rem #ffffff,
			-1rem 0.32rem 0 -0.3rem #ffffff;
		animation: sd-cloud-drift 11s ease-in-out infinite alternate;
	}

	.sd-cloud-1 {
		top: 1.1rem;
		left: 7%;
	}

	.sd-cloud-2 {
		top: 2.5rem;
		right: 20%;
		width: 3rem;
		height: 0.82rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.sd-flake {
		position: absolute;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #ffffff;
		box-shadow: 0 0 0.3rem rgba(255, 255, 255, 0.9);
		animation: sd-flake-fall 3.4s linear infinite;
	}

	.sd-flake-1 {
		top: 0.6rem;
		left: 28%;
	}

	.sd-flake-2 {
		top: 0.2rem;
		left: 35%;
		animation-delay: -1.2s;
		animation-duration: 4s;
	}

	.sd-flake-3 {
		top: 1.6rem;
		left: 22%;
		animation-delay: -2.3s;
		animation-duration: 3.8s;
	}

	.sd-peak {
		position: absolute;
		bottom: 1.6rem;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		background: linear-gradient(165deg, #ffffff 0 42%, #9fb9cf 42% 100%);
		opacity: 0.92;
	}

	.sd-peak-1 {
		left: 2%;
		width: 11rem;
		height: 7.2rem;
	}

	.sd-peak-2 {
		right: 4%;
		width: 8rem;
		height: 5rem;
		opacity: 0.8;
	}

	.sd-lake {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.4rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.32) 0 0.6rem,
				transparent 0.6rem 1.5rem
			),
			linear-gradient(180deg, #74c1db, #4fa5c8);
		box-shadow: 0 -0.14rem 0 rgba(255, 255, 255, 0.5);
		animation: sd-lake-shift 6s linear infinite;
	}

	.sd-dial {
		position: relative;
		z-index: 2;
		width: min(100%, 19.5rem);
		aspect-ratio: 1;
		margin: 0.55rem auto 0;
		border-radius: 50%;
		border: 0.42rem solid #fffdf7;
		background: #fffdf7;
		box-shadow:
			0 0.5rem 1rem rgba(25, 75, 105, 0.28),
			inset 0 0 0 2px rgba(170, 200, 215, 0.45);
		overflow: hidden;
		isolation: isolate;
	}

	.sd-option {
		position: absolute;
		top: 0;
		height: 100%;
		width: 50%;
		display: block;
		padding: 0;
		border: none;
		font: inherit;
		transition:
			box-shadow 180ms ease,
			filter 180ms ease;
	}

	.sd-option[data-index='0'] {
		left: 0;
		border-radius: 999px 0 0 999px;
		background:
			radial-gradient(circle at 24% 34%, rgba(255, 255, 255, 0.95) 0 0.14rem, transparent 0.17rem),
			radial-gradient(circle at 40% 62%, rgba(255, 255, 255, 0.9) 0 0.12rem, transparent 0.15rem),
			radial-gradient(circle at 18% 70%, rgba(255, 255, 255, 0.9) 0 0.1rem, transparent 0.13rem),
			linear-gradient(160deg, #f4fbff 0%, #d5edfc 52%, #b4dcf1 100%);
	}

	.sd-option[data-index='1'] {
		right: 0;
		border-radius: 0 999px 999px 0;
		background:
			repeating-linear-gradient(
				180deg,
				rgba(255, 255, 255, 0.28) 0 0.34rem,
				transparent 0.34rem 0.9rem
			),
			linear-gradient(200deg, #dbf6fc 0%, #93d5ea 52%, #62bcda 100%);
	}

	.sd-option:hover:not(:disabled) {
		filter: brightness(1.04);
	}

	.sd-option.good {
		box-shadow:
			inset 0 0 0 0.26rem #f5a623,
			inset 0 0 1.3rem rgba(245, 166, 35, 0.55);
		filter: saturate(1.08) brightness(1.03);
	}

	.sd-option.wrong {
		box-shadow:
			inset 0 0 0 0.24rem #e4574f,
			inset 0 0 1rem rgba(228, 87, 79, 0.42);
		animation: proto-wobble 420ms ease-in-out 1;
	}

	.sd-label {
		position: absolute;
		top: 50%;
		transform: translateY(-50%);
		display: inline-block;
		padding: 0.18rem 0.5rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 2px solid #cfe3ee;
		font-size: clamp(0.88rem, 2.2vw, 1.08rem);
		font-weight: 800;
		line-height: 1.2;
		color: #2f5a70;
		white-space: nowrap;
		box-shadow: 0 0.16rem 0.3rem rgba(30, 80, 110, 0.18);
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.sd-option[data-index='0'] .sd-label {
		left: 4%;
	}

	.sd-option[data-index='1'] .sd-label {
		right: 4%;
		color: #1f6a86;
	}

	.sd-option.good .sd-label {
		border-color: #f5a623;
		background: #f5a623;
		color: #ffffff;
	}

	.sd-option.wrong .sd-label {
		border-color: #e4574f;
		background: #e4574f;
		color: #ffffff;
	}

	.sd-hub {
		position: absolute;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%);
		z-index: 4;
		display: grid;
		place-items: center;
		width: 40%;
		aspect-ratio: 1;
		padding: 0.35rem;
		border-radius: 50%;
		border: 2px solid #f0dcbb;
		background: #fffdf7;
		box-shadow: 0 0.28rem 0.55rem rgba(30, 80, 110, 0.25);
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease;
		pointer-events: none;
	}

	.sd-cue-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sd-cue-art :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.sd-hub.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.34),
			0 0.35rem 0.7rem rgba(30, 80, 110, 0.22);
	}

	.sd-hub.good .sd-cue-art {
		animation: proto-cue-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sd-hub.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.25),
			0 0.35rem 0.7rem rgba(30, 80, 110, 0.22);
	}

	.sd-hub.wrong .sd-cue-art {
		animation: proto-wobble 420ms ease-in-out 1;
	}

	.sd-needle {
		position: absolute;
		left: 50%;
		top: 50%;
		z-index: 2;
		width: 0.34rem;
		height: 44%;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffd166 0 28%, #4a342e 28% 100%);
		box-shadow: 0 0.1rem 0.25rem rgba(30, 60, 80, 0.25);
		transform-origin: 50% 100%;
		transform: translate(-50%, -100%) rotate(0deg);
		transition:
			transform 320ms cubic-bezier(0.3, 1.4, 0.5, 1),
			background 180ms ease;
		pointer-events: none;
	}

	.sd-needle::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		transform: translateX(-50%);
		border-left: 0.28rem solid transparent;
		border-right: 0.28rem solid transparent;
		border-bottom: 0.46rem solid #ffd166;
	}

	.sd-needle.left {
		transform: translate(-50%, -100%) rotate(-62deg);
	}

	.sd-needle.right {
		transform: translate(-50%, -100%) rotate(62deg);
	}

	.sd-needle.good {
		background: linear-gradient(180deg, #ffe08a 0 30%, #f5a623 30% 100%);
	}

	.sd-needle.good::before {
		border-bottom-color: #f5a623;
	}

	.sd-needle.retry {
		background: linear-gradient(180deg, #ffb3ad 0 30%, #e4574f 30% 100%);
	}

	.sd-needle.retry::before {
		border-bottom-color: #e4574f;
	}

	@keyframes sd-sun-pulse {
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

	@keyframes sd-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.8rem);
		}
	}

	@keyframes sd-flake-fall {
		0% {
			transform: translateY(-0.4rem);
			opacity: 0;
		}
		30% {
			opacity: 0.9;
		}
		100% {
			transform: translateY(2.6rem);
			opacity: 0;
		}
	}

	@keyframes sd-lake-shift {
		from {
			background-position: 0 0;
		}
		to {
			background-position: 2.8rem 0;
		}
	}

	/* ── C — Bunny's lab lever (ll-) ───────────────────────────────────────── */
	.ll-stage {
		background: linear-gradient(
			180deg,
			#bfe6ff 0%,
			#e3f5ff 24%,
			#d8f0c6 46%,
			#b3dd95 66%,
			#8fc471 100%
		);
		padding: 0.5rem 0.55rem 0.9rem;
	}

	.ll-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.ll-sun {
		position: absolute;
		top: 0.7rem;
		right: 2rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.65);
		animation: ll-sun-pulse 3.7s ease-in-out infinite;
	}

	.ll-cloud {
		position: absolute;
		width: 3.6rem;
		height: 0.95rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.05rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: ll-cloud-drift 12s ease-in-out infinite alternate;
	}

	.ll-cloud-1 {
		top: 1.3rem;
		left: 36%;
	}

	.ll-cloud-2 {
		top: 2.3rem;
		left: 58%;
		width: 2.6rem;
		height: 0.72rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.ll-bush {
		position: absolute;
		bottom: 3.2rem;
		border-radius: 50% 50% 0 0;
	}

	.ll-bush-1 {
		left: -6%;
		width: 45%;
		height: 4.2rem;
		background: #86bd69;
	}

	.ll-bush-2 {
		right: -8%;
		width: 52%;
		height: 4.8rem;
		background: #76b25c;
	}

	.ll-leaf {
		position: absolute;
		width: 1rem;
		height: 0.52rem;
		border-radius: 999px 0 999px 0;
		background: #5da85f;
		transform-origin: left center;
		animation: ll-leaf-sway 3.3s ease-in-out infinite;
	}

	.ll-leaf-1 {
		top: 0.4rem;
		left: 0.6rem;
	}

	.ll-leaf-2 {
		top: 1.2rem;
		left: 0.3rem;
		background: #6bb86c;
		animation-delay: -1s;
	}

	.ll-leaf-3 {
		top: 0.6rem;
		right: 5.2rem;
		background: #6bb86c;
		animation-delay: -0.5s;
	}

	.ll-top {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.4rem;
		padding: 0.15rem 0.25rem 0;
		flex: none;
	}

	.ll-bunny {
		flex: none;
		width: 4.3rem;
		height: 4.3rem;
		margin-top: 1.5rem;
	}

	.ll-bunny.hop {
		animation: proto-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ll-stand {
		position: relative;
		flex: 0 1 auto;
		padding-top: 1.25rem;
	}

	.ll-lamp {
		position: absolute;
		top: 0;
		left: 50%;
		transform: translateX(-50%);
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		border: 2px solid #b7a98f;
		background: radial-gradient(circle at 38% 32%, #f3ece0, #cfc2ad);
		transition:
			background 180ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.ll-lamp.on {
		border-color: #f5a623;
		background: radial-gradient(circle at 38% 32%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.35),
			0 0 1rem rgba(245, 166, 35, 0.7);
	}

	.ll-view {
		position: relative;
		display: grid;
		place-items: center;
		width: clamp(6rem, 24vw, 7.4rem);
		aspect-ratio: 1;
		padding: 0.4rem;
		border-radius: 1.1rem;
		border: 2px solid #f0dcbb;
		background: #fffdf7;
		box-shadow: 0 0.28rem 0.55rem rgba(80, 60, 30, 0.2);
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.ll-cue-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ll-cue-art :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.ll-view.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.32),
			0 0.4rem 0.75rem rgba(140, 90, 20, 0.22);
	}

	.ll-view.good .ll-cue-art {
		animation: proto-cue-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ll-view.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.24);
	}

	.ll-view.wrong .ll-cue-art {
		animation: proto-wobble 420ms ease-in-out 1;
	}

	.ll-glassware {
		position: relative;
		flex: none;
		display: flex;
		align-items: flex-end;
		gap: 0.3rem;
		margin-top: 1.85rem;
	}

	.ll-flask {
		position: relative;
		display: block;
		width: 2.5rem;
		height: 2.9rem;
		clip-path: polygon(38% 0, 62% 0, 62% 28%, 100% 100%, 0 100%, 38% 28%);
		background: linear-gradient(180deg, rgba(233, 248, 255, 0.95), rgba(188, 226, 242, 0.9));
		filter: drop-shadow(0 0.12rem 0.16rem rgba(40, 90, 110, 0.22));
		overflow: hidden;
	}

	.ll-flask-liquid {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 46%;
		background: linear-gradient(180deg, #7dc7e2, #4fa5c8);
	}

	.ll-tube {
		position: relative;
		display: block;
		width: 1.15rem;
		height: 3.1rem;
		border-radius: 0.55rem 0.55rem 0.8rem 0.8rem;
		border: 2px solid #9cc8dd;
		background: linear-gradient(
			180deg,
			rgba(236, 248, 254, 0.9) 0 38%,
			rgba(126, 190, 224, 0.8) 38% 100%
		);
		box-shadow: inset 0 0.15rem 0 rgba(255, 255, 255, 0.65);
	}

	.ll-tube::before {
		content: '';
		position: absolute;
		left: -0.2rem;
		right: -0.2rem;
		top: -0.34rem;
		height: 0.34rem;
		border-radius: 0.2rem;
		background: #c78d4e;
	}

	.ll-bubble {
		position: absolute;
		bottom: 0.25rem;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.85);
		animation: ll-bubble-rise 1.8s ease-in infinite;
	}

	.ll-bubble-1 {
		left: 0.28rem;
	}

	.ll-bubble-2 {
		left: 0.5rem;
		bottom: 0.5rem;
		width: 0.22rem;
		height: 0.22rem;
		animation-delay: -0.9s;
	}

	.ll-bench {
		position: relative;
		z-index: 3;
		margin-top: auto;
		padding: 0.55rem 0.6rem 0.65rem;
		border-radius: 0.95rem;
		background: linear-gradient(180deg, #e2b376, #c98f4d 46%, #ad7236 100%);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.45),
			0 0.38rem 0 #8a5726,
			0 0.6rem 0.85rem rgba(80, 45, 15, 0.22);
	}

	.ll-lever {
		position: relative;
		max-width: 30rem;
		margin: 0 auto;
		padding-top: 1.5rem;
	}

	.ll-track {
		position: absolute;
		top: 0;
		left: 5%;
		right: 5%;
		height: 0.78rem;
		border-radius: 999px;
		background:
			repeating-linear-gradient(90deg, rgba(255, 240, 215, 0.25) 0 1px, transparent 1px 1.2rem),
			linear-gradient(180deg, #7b5e43, #5a412c);
		box-shadow: inset 0 0.18rem 0.22rem rgba(0, 0, 0, 0.32);
	}

	.ll-knob {
		position: absolute;
		top: -0.38rem;
		left: 50%;
		z-index: 2;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		border: 2px solid #fffdf7;
		background: radial-gradient(circle at 38% 32%, #ffe7a8, #f5a623 62%, #c98010);
		box-shadow: 0 0.22rem 0.38rem rgba(50, 30, 10, 0.35);
		transform: translateX(-50%);
		transition:
			left 260ms cubic-bezier(0.3, 1.4, 0.5, 1),
			background 180ms ease,
			box-shadow 180ms ease;
		pointer-events: none;
	}

	.ll-knob.left {
		left: 11%;
	}

	.ll-knob.right {
		left: 89%;
	}

	.ll-knob.good {
		box-shadow:
			0 0 0 0.2rem #f5a623,
			0 0 0.85rem rgba(245, 166, 35, 0.75),
			0 0.22rem 0.38rem rgba(50, 30, 10, 0.3);
	}

	.ll-knob.wrong {
		background: radial-gradient(circle at 38% 32%, #ffd0cc, #e4574f 62%, #b93a34);
		box-shadow:
			0 0 0 0.2rem #e4574f,
			0 0 0.8rem rgba(228, 87, 79, 0.55),
			0 0.22rem 0.38rem rgba(50, 30, 10, 0.3);
	}

	.ll-ends {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.6rem;
	}

	.ll-end {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		min-width: 0;
		min-height: 3.4rem;
		padding: 0.5rem 0.6rem;
		border-radius: 0.9rem;
		border: 2px solid #f0dcbb;
		background: linear-gradient(180deg, #fffdf7, #fff4de);
		font-size: clamp(0.98rem, 2.3vw, 1.18rem);
		font-weight: 800;
		line-height: 1.2;
		color: #7a4a12;
		box-shadow: 0 0.24rem 0.4rem rgba(80, 45, 15, 0.18);
		transition:
			transform 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			background 160ms ease,
			color 160ms ease;
	}

	.ll-end::before {
		font-size: 1rem;
		opacity: 0.65;
	}

	.ll-end[data-side='left']::before {
		content: '←';
	}

	.ll-end[data-side='right']::before {
		content: '→';
	}

	.ll-end:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.ll-end.good {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff9e6, #ffefc4);
		color: #7a4a12;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0.24rem 0.4rem rgba(80, 45, 15, 0.18);
	}

	.ll-end.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff4f2, #ffe4e0);
		color: #b93a34;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.24);
		animation: proto-wobble 420ms ease-in-out 1;
	}

	.ll-end-text {
		pointer-events: none;
	}

	@keyframes ll-sun-pulse {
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

	@keyframes ll-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.8rem);
		}
	}

	@keyframes ll-leaf-sway {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(8deg);
		}
	}

	@keyframes ll-bubble-rise {
		0% {
			transform: translateY(0) scale(0.8);
			opacity: 0;
		}
		30% {
			opacity: 0.9;
		}
		100% {
			transform: translateY(-1.3rem) scale(1.1);
			opacity: 0;
		}
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.proto-win-art {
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

	.proto-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.proto-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.proto-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.proto-win-stars span:nth-child(2) {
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
		white-space: nowrap;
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
		line-height: 1.45;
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
		width: 2.2rem;
		height: 2.2rem;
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
		flex: 0 1 auto;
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
		width: 1.7rem;
		height: 1.7rem;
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

		.cue-grid {
			grid-template-columns: repeat(5, minmax(0, 1fr));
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

		.proto-prompt {
			font-size: 1.32rem;
		}

		.proto-helper {
			font-size: 0.84rem;
		}

		.proto-stage {
			border-radius: 1.15rem;
			min-height: 20.5rem;
		}

		.proto-stage[data-phase='done'] {
			min-height: 0;
		}

		.kb-stage {
			padding: 0.5rem 0.45rem 0.8rem;
		}

		.kb-bunny {
			top: 0.85rem;
			left: 0.6rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.kb-window {
			top: 0.7rem;
			left: 33%;
			width: 4.3rem;
			height: 3.4rem;
		}

		.kb-sun {
			width: 1.2rem;
			height: 1.2rem;
		}

		.kb-shelf {
			top: 3.75rem;
			right: 0.6rem;
			width: 4.4rem;
		}

		.kb-pot {
			top: 2.3rem;
			right: 1.25rem;
			width: 2.2rem;
			height: 1.4rem;
		}

		.kb-top {
			height: 4.5rem;
		}

		.kb-counter {
			grid-template-columns: minmax(4.2rem, 1fr) minmax(0, 1.25fr) minmax(4.2rem, 1fr);
			gap: 0.3rem;
			padding: 0.4rem 0.3rem 0.45rem;
		}

		.kb-bin {
			min-height: 7.4rem;
			padding: 0.35rem 0.15rem;
			border-radius: 0.85rem;
		}

		.kb-bin-art {
			height: 3.1rem;
		}

		.kb-crate {
			width: 2.6rem;
			height: 2.2rem;
		}

		.kb-jar {
			width: 2.1rem;
			height: 2.5rem;
		}

		.kb-bin-label {
			font-size: 0.88rem;
			padding: 0.15rem 0.4rem;
		}

		.kb-cue {
			max-width: 8.4rem;
			padding: 0.3rem;
			border-radius: 0.95rem;
		}

		.sd-stage {
			padding: 0.45rem 0.4rem 0.8rem;
		}

		.sd-sun {
			top: 0.55rem;
			right: 9%;
			width: 2rem;
			height: 2rem;
		}

		.sd-cloud-1 {
			top: 0.95rem;
			left: 6%;
			width: 3rem;
			height: 0.85rem;
		}

		.sd-cloud-2 {
			top: 2rem;
			right: 18%;
			width: 2.2rem;
			height: 0.66rem;
		}

		.sd-peak-1 {
			width: 7.5rem;
			height: 5rem;
		}

		.sd-peak-2 {
			right: 1%;
			width: 5.5rem;
			height: 3.6rem;
		}

		.sd-dial {
			width: min(100%, 18.75rem);
			margin-top: 0.45rem;
		}

		.sd-label {
			font-size: 0.86rem;
			padding: 0.16rem 0.4rem;
		}

		.sd-option[data-index='0'] .sd-label {
			left: 3.5%;
		}

		.sd-option[data-index='1'] .sd-label {
			right: 3.5%;
		}

		.ll-stage {
			padding: 0.45rem 0.4rem 0.8rem;
		}

		.ll-sun {
			top: 0.55rem;
			right: 1.2rem;
			width: 2rem;
			height: 2rem;
		}

		.ll-cloud-1 {
			top: 1rem;
			left: 36%;
			width: 2.8rem;
			height: 0.78rem;
		}

		.ll-cloud-2 {
			top: 1.9rem;
			left: 57%;
			width: 2rem;
			height: 0.6rem;
		}

		.ll-bunny {
			width: 3.4rem;
			height: 3.4rem;
			margin-top: 1.6rem;
		}

		.ll-bench {
			padding: 0.45rem 0.4rem 0.55rem;
		}

		.ll-end {
			min-height: 3.2rem;
			font-size: 0.98rem;
			padding: 0.45rem 0.4rem;
		}

		.ll-ends {
			gap: 0.45rem;
		}

		.proto-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.cue-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.45rem;
		}

		.proto-switcher {
			gap: 0.28rem;
			padding: 0.3rem 0.32rem;
			font-size: 0.74rem;
		}

		.proto-switcher-arrow {
			width: 2.75rem;
			height: 2.75rem;
		}

		.proto-switcher-tab {
			width: 2.75rem;
			height: 2.75rem;
			font-size: 0.82rem;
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
		.proto-shell .pip,
		.proto-shell .proto-pip,
		.kb-sun,
		.kb-steam,
		.kb-leaf,
		.kb-bunny.hop,
		.sd-sun,
		.sd-cloud,
		.sd-flake,
		.sd-lake,
		.sd-cue-art,
		.sd-option,
		.ll-sun,
		.ll-cloud,
		.ll-leaf,
		.ll-bubble,
		.ll-bunny.hop,
		.kb-bin.good,
		.kb-bin.wrong,
		.kb-cue-art,
		.ll-view.good .ll-cue-art,
		.ll-view.wrong .ll-cue-art,
		.ll-end.wrong,
		.proto-burst,
		.proto-spark,
		.proto-win-art,
		.proto-win-cue :global(svg) {
			animation: none !important;
		}

		.proto-burst {
			display: none !important;
		}

		.kb-bunny.hop,
		.ll-bunny.hop {
			transform: none !important;
		}
	}
</style>
