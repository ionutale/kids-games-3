<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Hot or cold redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared HotColdArt,
	 * BunnyFace (face.happy), FruitArt (apple + watermelon win card) and Confetti:
	 *   A Hearth & freezer doors (hf-) — split kitchen, oven door vs freezer door.
	 *   B Thermometer weather station (ws-) — open sky, two caps over a thermometer.
	 *   C Split weather valley (sv-) — sunny meadow half vs snowy slope half.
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
		type HotColdDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/hot-cold-prototype.js';
	import { HOT_COLD_ROUNDS, type HotColdId } from '#lib/hot-cold.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import HotColdArt from '#lib/components/HotColdArt.svelte';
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
	const TICKS = Array.from({ length: 7 }, (_, i) => i);

	let iteration = $state<PrototypeMechanicKey>('A');
	let ready = $state(false);
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/hot-cold', { locale }));

	onMount(() => {
		try {
			const variant = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(variant) && variant !== iteration) {
				iteration = variant;
				start();
			}
		} catch {
			/* prototype URL read is best-effort */
		}
		ready = true;
	});

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<HotColdId | null>(null);
	let wrongOption = $state<HotColdId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.hotcold_prompt());
	const hintText = $derived(m.hotcold_hint());
	const fillSide = $derived(
		correct ? (current.options[1] === current.answer ? 'right' : 'left') : ''
	);

	function labelFor(option: HotColdId): string {
		return option === 'hot' ? m.hotcold_hot() : m.hotcold_cold();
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
		wrongOption = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(option: HotColdId): void {
		if (!alive || done || feedback !== null) return;
		if (option === current.answer) {
			picked = option;
			wrongOption = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongOption = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			picked = option;
			wrongOption = option;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongOption = null;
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
			/* ignore history restrictions */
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
	function boardSummary(b: HotColdDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} → ${b.answer} / [${b.options.join(', ')}]`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${current.scene} → ${current.answer} · [${current.options.join(', ')}]`,
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `${labelFor(picked)} ✓`
				: wrongActive && picked !== null
					? `${labelFor(picked)} · not ${labelFor(current.answer)}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="hc-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="hc-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel()}
	<div class="proto-done hc-done" data-mechanic={iteration}>
		<Confetti />
		<div class="hc-win-art" aria-hidden="true">
			<span class="hc-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="hc-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p class="hc-cheer">{m.cheer()}</p>
		<div class="hc-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn hc-replay" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Hot or cold redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-ready={ready}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Hot or cold — mechanics</h1>
		<p>
			Learning goal: <strong>{m.hotcold_desc()}</strong> Existing shape: a <code>HotColdArt</code>
			scene card with the localized prompt <code>hotcold_prompt</code> (<strong
				class="proto-prompt"
			>
				“{promptText}”
			</strong>) and hint <code>hotcold_hint</code> (<strong class="proto-hint">
				“{hintText}”
			</strong>), answered by two buttons <code>hotcold_hot</code> “{m.hotcold_hot()}” and
			<code>hotcold_cold</code>
			“{m.hotcold_cold()}”.
			<code>HOT_COLD_LEVELS</code> sets the allowed scenes per level; <code>pickRounds</code>
			shuffles them and deals <code>HOT_COLD_ROUNDS</code> ({HOT_COLD_ROUNDS}) rounds with answer
			<code>SCENE_ANSWER[scene]</code> and shuffled <code>options</code>. This round prototypes
			three genuinely different mechanics over the same four demo boards mirroring the level ladder
			(levels 1, 4, 7, 10) and validated against <code>HOT_COLD_LEVELS</code>/<code>
				pickRounds
			</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Hearth &amp; freezer doors</strong>
			— a split kitchen with a warm brick oven side and a frosty freezer side, the shared Bunny as chef
			and the scene card on the counter; the two answer buttons are the oven door and the freezer door
			(in the deal's option order). Tap the matching door: it glows honey, the scene card hops, 6 sparks
			fly and Bunny hops.
			<strong>B Thermometer weather station</strong>
			— an open-sky weather station with sun, clouds, snowflakes and hills, the shared Bunny as observer,
			the scene card in a hanging porthole and a giant horizontal thermometer below; the two answer buttons
			are the warm cap and the icy bulb (in option order). Tap the right cap: the mercury fills toward
			that end, the cap glows honey, the card hops, 6 sparks fly and Bunny hops.
			<strong>C Split weather valley</strong>
			— one wide valley split down the middle, sunny meadow on the hot half and snowy slope on the cold
			half (in option order), the shared Bunny as guide and the scene card on a signpost between them.
			Tap the side where the scene belongs: the zone lights honey, the sign hops, 6 sparks fly and Bunny
			hops. Every right answer gives localized <code>correctTap</code> “{m.correctTap()}” (<code>
				.feedback.good
			</code>), 6 sparks, <code>playSfx('correct')</code> and a 1040 ms honey-pip hold (the hold pip
			waits empty, fills after 140 ms, and the board advances when the hold ends); every wrong
			answer gives localized
			<code>tryAgain</code> “{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and
			a 900 ms lock on the answers (no fail state, misses counted). The 4th-board win card shows
			<code>&lt;Confetti /&gt;</code> (skipped under reduced motion), realistic apple + watermelon
			in a dashed frame, 3 stars and localized <code>replay</code> “{m.replay()}”. Shared art only:
			<code>HotColdArt</code> (the 6 scenes), <code>BunnyFace</code> (<code>face.happy</code>),
			<code>FruitArt</code> (apple + watermelon) and <code>Confetti</code> — existing shared components
			and art keys, no new art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Hot or cold mechanics">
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
				<h2 class="proto-title">{m.hotcold_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips hc-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip hc-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="hc-prompt">{promptText}</p>
				<p class="hc-hint">{hintText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Hearth & freezer doors ───────────────────────────── -->
				<div
					class="hc-stage hf-stage"
					data-variant={iteration}
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel()}
					{:else}
						<div class="hf-scene" aria-hidden="true">
							<span class="hf-glow"></span>
							<span class="hf-ice"></span>
							<span class="hf-tile"></span>
							<span class="hf-steam"><i></i><i></i><i></i></span>
							<span class="hf-flake hf-flake-1"></span>
							<span class="hf-flake hf-flake-2"></span>
							<span class="hf-flake hf-flake-3"></span>
							<span class="hf-icicle hf-icicle-1"></span>
							<span class="hf-icicle hf-icicle-2"></span>
							<span class="hf-icicle hf-icicle-3"></span>
						</div>
						<div class="hf-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="hf-plate" class:hop={correct}>
							<HotColdArt scene={current.scene} result={correct ? current.answer : null} />
						</div>
						<div class="hf-counter">
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								<button
									type="button"
									class="hc-answer hf-door hf-door-{option}"
									class:good={chosen}
									class:wrong={wrongActive && option === wrongOption}
									data-option={option}
									data-order={index}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="hf-door-window" aria-hidden="true">
										{#if option === 'hot'}
											<i class="hf-flame"></i>
										{:else}
											<i class="hf-frost"></i>
										{/if}
									</span>
									<span class="hc-answer-label">{labelFor(option)}</span>
									<span class="hf-door-handle" aria-hidden="true"></span>
									{#if chosen}{@render sparks('hf-burst')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Thermometer weather station ──────────────────────── -->
				<div
					class="hc-stage ws-stage"
					data-variant={iteration}
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel()}
					{:else}
						<div class="ws-sky" aria-hidden="true">
							<span class="ws-sun"></span>
							<span class="ws-cloud ws-cloud-1"></span>
							<span class="ws-cloud ws-cloud-2"></span>
							<span class="ws-flake ws-flake-1"></span>
							<span class="ws-flake ws-flake-2"></span>
							<span class="ws-flake ws-flake-3"></span>
							<span class="ws-hill ws-hill-1"></span>
							<span class="ws-hill ws-hill-2"></span>
							<span class="ws-snow"></span>
						</div>
						<div class="ws-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="ws-porthole" class:hop={correct}>
							<HotColdArt scene={current.scene} result={correct ? current.answer : null} />
						</div>
						<div class="ws-console">
							<div class="ws-caps">
								{#each current.options as option, index (option)}
									{@const chosen = correct && option === current.answer}
									<button
										type="button"
										class="hc-answer ws-cap ws-cap-{option}"
										class:good={chosen}
										class:wrong={wrongActive && option === wrongOption}
										data-option={option}
										data-order={index}
										disabled={feedback !== null}
										onclick={() => answer(option)}
									>
										<span class="ws-cap-icon" aria-hidden="true">
											{#if option === 'hot'}
												<i class="ws-ray"></i>
											{:else}
												<i class="ws-snowdot"></i>
											{/if}
										</span>
										<span class="hc-answer-label">{labelFor(option)}</span>
										{#if chosen}{@render sparks('ws-burst')}{/if}
									</button>
								{/each}
							</div>
							<div
								class="ws-tube"
								class:filled={correct}
								data-fill-option={correct ? current.answer : ''}
								data-fill-side={fillSide}
								aria-hidden="true"
							>
								<span class="ws-tube-bulb ws-tube-bulb-l"></span>
								<span class="ws-tube-bulb ws-tube-bulb-r"></span>
								<span class="ws-tube-glass">
									<span
										class="ws-mercury"
										class:fill={correct}
										class:hot={correct && current.answer === 'hot'}
										class:cold={correct && current.answer === 'cold'}
										class:right={correct && fillSide === 'right'}
										class:left={correct && fillSide === 'left'}
									></span>
								</span>
								<span class="ws-ticks">
									{#each TICKS as tick (tick)}
										<i></i>
									{/each}
								</span>
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Split weather valley ─────────────────────────────── -->
				<div
					class="hc-stage sv-stage"
					data-variant={iteration}
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel()}
					{:else}
						<div class="sv-sky" aria-hidden="true">
							<span class="sv-cloud sv-cloud-1"></span>
							<span class="sv-cloud sv-cloud-2"></span>
							<span class="sv-cloud sv-cloud-3"></span>
						</div>
						<div class="sv-top">
							<div class="sv-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="sv-sign" class:hop={correct}>
								<span class="sv-sign-post" aria-hidden="true"></span>
								<div class="sv-card">
									<HotColdArt scene={current.scene} result={correct ? current.answer : null} />
								</div>
							</div>
						</div>
						<div class="sv-zones">
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								<button
									type="button"
									class="hc-answer sv-zone sv-zone-{option}"
									class:good={chosen}
									class:wrong={wrongActive && option === wrongOption}
									data-option={option}
									data-order={index}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="sv-zone-scene" aria-hidden="true">
										{#if option === 'hot'}
											<i class="sv-sun"></i>
											<i class="sv-hill sv-hill-1"></i>
											<i class="sv-hill sv-hill-2"></i>
											<i class="sv-flower sv-flower-1"></i>
											<i class="sv-flower sv-flower-2"></i>
										{:else}
											<i class="sv-slope sv-slope-1"></i>
											<i class="sv-slope sv-slope-2"></i>
											<i class="sv-pine sv-pine-1"></i>
											<i class="sv-pine sv-pine-2"></i>
											<i class="sv-flake sv-flake-1"></i>
											<i class="sv-flake sv-flake-2"></i>
											<i class="sv-flake sv-flake-3"></i>
										{/if}
									</span>
									<span class="hc-answer-label sv-zone-label">{labelFor(option)}</span>
									{#if chosen}{@render sparks('sv-burst')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback hc-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Hot or cold">
		<h2>
			Shared art reused
			<small>
				<code>HotColdArt</code> renders all six scenes (sun, soup, fire, snow, ice, fridge) and the
				reveal shimmer/frost; <code>BunnyFace</code> (<code>face.happy</code>) is the chef, weather
				observer and valley guide; <code>FruitArt</code> supplies the apple + watermelon win card
				and
				<code>Confetti</code> the win burst — no new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid hc-cue-grid">
			{#each DEMO_SCENES as scene, index (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art hc-cue-art"><HotColdArt {scene} /></span>
					<figcaption>
						<code>HotColdArt {scene}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-fruit="apple">
				<span class="cue-art hc-cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption>
					<code>FruitArt apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-fruit="watermelon">
				<span class="cue-art hc-cue-art"><FruitArt fruit="watermelon" i={2} /></span>
				<figcaption>
					<code>FruitArt watermelon</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-bunny="happy">
				<span class="cue-art hc-cue-art"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption>
					<code>BunnyFace happy</code><small class="cue-shared">shared</small>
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
		background: linear-gradient(135deg, #eef8ff, #fffdf7 55%, #fff1e6);
		box-shadow: 0 0.4rem 1rem rgba(60, 110, 150, 0.09);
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
		background: #e8f2fa;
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
		border: 2px solid #d9e5ee;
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
		color: #3f7396;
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

	.hc-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.hc-pips .hc-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.hc-pips .hc-pip.full {
		transform: scale(1.12);
	}

	.hc-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.hc-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	/* ── Shared mechanics ─────────────────────────────────────────────────── */
	.hc-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #d7e3ea;
		overflow: hidden;
		isolation: isolate;
	}

	.hc-stage[data-phase='done'] {
		background: linear-gradient(180deg, #eaf6ff, #fff3e2);
		padding: 0.35rem;
	}

	.hc-answer {
		position: relative;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		border: none;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			filter 180ms ease;
	}

	.hc-answer:focus-visible {
		outline: 3px solid #f5a623;
		outline-offset: 2px;
	}

	.hc-answer:disabled {
		cursor: default;
	}

	.hc-answer-label {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 1.7rem;
		padding: 0.12rem 0.75rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.92);
		color: var(--ink);
		font-size: 1rem;
		font-weight: 800;
		line-height: 1.1;
		white-space: nowrap;
		box-shadow: 0 0.12rem 0.3rem rgba(40, 25, 10, 0.16);
	}

	.hc-answer.good {
		z-index: 5;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: hc-art-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.hc-answer.good .hc-answer-label {
		background: #f5a623;
		color: #ffffff;
	}

	.hc-answer.wrong {
		z-index: 5;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: hc-wobble 420ms ease-in-out 1;
	}

	@keyframes hc-art-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.04) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.02);
		}
	}

	@keyframes hc-zone-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.025);
		}
		100% {
			transform: scale(1.01);
		}
	}

	@keyframes hc-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(3.5deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2.5deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	.hc-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.hc-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: hc-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.hc-spark:nth-child(2n) {
		background: #ffd166;
	}

	.hc-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes hc-spark-fly {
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

	.hc-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared card / bunny wrappers ─────────────────────────────────────── */
	.hf-plate,
	.ws-porthole,
	.sv-card {
		position: relative;
		width: fit-content;
		padding: 0.28rem;
		border-radius: 1.3rem;
		background: #fffdf7;
		border: 2px solid #d9c8ae;
		box-shadow: 0 0.4rem 0.8rem rgba(100, 75, 40, 0.2);
	}

	.hf-plate :global(.hc-art),
	.ws-porthole :global(.hc-art),
	.sv-card :global(.hc-art) {
		display: block;
		width: 10.4rem;
		height: 10.4rem;
		margin: 0;
		border-radius: 1rem;
	}

	.hf-plate.hop,
	.ws-porthole.hop,
	.sv-sign.hop {
		animation: hc-card-hop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes hc-card-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.7rem) scale(1.05) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.16rem) scale(1.02);
		}
	}

	.hf-bunny,
	.ws-bunny,
	.sv-bunny {
		position: absolute;
		z-index: 4;
		width: 3.6rem;
		height: 3.6rem;
	}

	.hf-bunny :global(svg),
	.ws-bunny :global(svg),
	.sv-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hf-bunny.hop,
	.ws-bunny.hop,
	.sv-bunny.hop {
		animation: hc-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes hc-bunny-hop {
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

	/* ── Shared ambient keyframes ─────────────────────────────────────────── */
	@keyframes hc-glow-pulse {
		0%,
		100% {
			opacity: 0.72;
			transform: scale(1);
		}
		50% {
			opacity: 1;
			transform: scale(1.05);
		}
	}

	@keyframes hc-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.3rem) scale(0.8);
		}
		35% {
			opacity: 0.85;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.6rem) scale(1.2);
		}
	}

	@keyframes hc-flake-fall {
		0% {
			opacity: 0;
			transform: translateY(-0.5rem);
		}
		25% {
			opacity: 0.95;
		}
		100% {
			opacity: 0.2;
			transform: translateY(1.2rem);
		}
	}

	@keyframes hc-flame-flick {
		0%,
		100% {
			transform: scale(1) rotate(-2deg);
		}
		50% {
			transform: scale(1.12, 0.92) rotate(3deg);
		}
	}

	@keyframes hc-sun-pulse {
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

	@keyframes hc-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes hc-ray-spin {
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes hc-snowdot-twinkle {
		0%,
		100% {
			opacity: 0.65;
			transform: scale(0.92);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	@keyframes hc-pine-sway {
		0%,
		100% {
			transform: rotate(-3deg);
		}
		50% {
			transform: rotate(3deg);
		}
	}

	/* ── A — Hearth & freezer doors (hf-) ─────────────────────────────────── */
	.hf-stage {
		background: linear-gradient(180deg, #fdeedd 0%, #fff8ec 48%, #e8f3fb 100%);
		padding: 0.4rem 0.65rem 0.75rem;
	}

	.hf-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.hf-glow {
		position: absolute;
		left: 0;
		top: 0;
		bottom: 0;
		width: 52%;
		background: radial-gradient(circle at 34% 26%, rgba(255, 196, 100, 0.55), transparent 66%);
		animation: hc-glow-pulse 3.4s ease-in-out infinite;
	}

	.hf-ice {
		position: absolute;
		right: 0;
		top: 0;
		bottom: 0;
		width: 52%;
		background: radial-gradient(circle at 68% 22%, rgba(210, 238, 255, 0.95), transparent 62%);
		animation: hc-glow-pulse 4.2s ease-in-out infinite;
		animation-delay: -1.4s;
	}

	.hf-tile {
		position: absolute;
		left: 0;
		right: 0;
		top: 2.6rem;
		height: 0.5rem;
		background: repeating-linear-gradient(
			90deg,
			rgba(170, 112, 60, 0.28) 0 2px,
			transparent 2px 1.8rem
		);
		opacity: 0.7;
	}

	.hf-steam {
		position: absolute;
		left: 13%;
		top: 4.6rem;
		width: 2rem;
		height: 2rem;
	}

	.hf-steam i {
		position: absolute;
		bottom: 0;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: rgba(255, 250, 240, 0.9);
		box-shadow: 0 0 0.4rem rgba(255, 255, 255, 0.8);
		animation: hc-steam-rise 2.4s ease-in-out infinite;
	}

	.hf-steam i:nth-child(1) {
		left: 0.2rem;
	}

	.hf-steam i:nth-child(2) {
		left: 0.9rem;
		animation-delay: -0.8s;
	}

	.hf-steam i:nth-child(3) {
		left: 1.5rem;
		animation-delay: -1.5s;
	}

	.hf-flake,
	.ws-flake,
	.sv-flake {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #ffffff;
		box-shadow:
			0 0 0.3rem rgba(255, 255, 255, 0.9),
			0.26rem 0.12rem 0 -0.08rem #ffffff,
			-0.24rem 0.1rem 0 -0.08rem #ffffff;
		animation: hc-flake-fall 2.8s linear infinite;
	}

	.hf-flake-1 {
		top: 1.1rem;
		right: 27%;
	}

	.hf-flake-2 {
		top: 2.2rem;
		right: 12%;
		animation-delay: -0.9s;
	}

	.hf-flake-3 {
		top: 3.4rem;
		right: 36%;
		animation-delay: -1.7s;
	}

	.hf-icicle {
		position: absolute;
		top: 0;
		width: 0;
		height: 0;
		border-left: 0.28rem solid transparent;
		border-right: 0.28rem solid transparent;
		border-top: 0.85rem solid #d6eefc;
		filter: drop-shadow(0 0.1rem 0.1rem rgba(90, 150, 190, 0.35));
	}

	.hf-icicle-1 {
		right: 8%;
	}

	.hf-icicle-2 {
		right: 18%;
		border-top-width: 0.65rem;
	}

	.hf-icicle-3 {
		right: 30%;
		border-top-width: 0.55rem;
	}

	.hf-bunny {
		top: 0.65rem;
		left: 0.95rem;
	}

	.hf-plate {
		z-index: 3;
		margin: 0.7rem auto 0.55rem;
	}

	.hf-plate::before {
		content: '';
		position: absolute;
		left: 12%;
		right: 12%;
		bottom: -0.42rem;
		height: 0.3rem;
		border-radius: 999px;
		background: rgba(90, 52, 20, 0.25);
	}

	.hf-counter {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.6rem;
		padding: 0.6rem 0.65rem 0.65rem;
		border-radius: 1.1rem;
		border: 2px solid #96602c;
		background: linear-gradient(180deg, #cf9558, #a86d34);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 235, 205, 0.4),
			0 0.3rem 0.6rem rgba(80, 45, 15, 0.2);
	}

	.hf-door {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.28rem;
		min-height: 5.4rem;
		padding: 0.55rem 0.45rem 0.55rem;
		border-radius: 1rem 1rem 0.85rem 0.85rem;
		font-weight: 800;
	}

	.hf-door-hot {
		border: 2px solid #8f3f1f;
		background: linear-gradient(180deg, #f7b267 0%, #e07a3f 55%, #b9542b 100%);
		color: #fff7ec;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 235, 200, 0.45),
			0 0.25rem 0.45rem rgba(80, 30, 10, 0.25);
	}

	.hf-door-cold {
		border: 2px solid #5b97bb;
		background: linear-gradient(180deg, #eaf7ff 0%, #b9dff5 55%, #8ec5e6 100%);
		color: #194a66;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.75),
			0 0.25rem 0.45rem rgba(20, 70, 100, 0.22);
	}

	.hf-door-window {
		display: grid;
		place-items: center;
		width: 2.35rem;
		height: 2.35rem;
		border-radius: 50%;
		background: #3a1f14;
		box-shadow:
			inset 0 0 0.7rem rgba(255, 150, 60, 0.85),
			0 0 0 2px rgba(255, 240, 215, 0.55);
	}

	.hf-door-cold .hf-door-window {
		background: #2f6b8c;
		box-shadow:
			inset 0 0 0.7rem rgba(200, 240, 255, 0.85),
			0 0 0 2px rgba(255, 255, 255, 0.75);
	}

	.hf-flame {
		width: 0.85rem;
		height: 1.25rem;
		border-radius: 50% 50% 50% 50% / 62% 62% 38% 38%;
		background: radial-gradient(circle at 50% 70%, #fff3b0, #ffd24a 42%, #f5a623 74%, #e4574f);
		transform-origin: center bottom;
		animation: hc-flame-flick 1.1s ease-in-out infinite;
	}

	.hf-frost {
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffffff 0 34%, #bfe9ff 36% 100%);
		box-shadow:
			0 0 0.35rem rgba(220, 245, 255, 0.9),
			0.5rem 0 0 -0.2rem #dff4ff,
			-0.5rem 0 0 -0.2rem #dff4ff;
	}

	.hf-door-handle {
		position: absolute;
		right: 0.42rem;
		top: 50%;
		width: 0.3rem;
		height: 1.3rem;
		margin-top: -0.65rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.85);
		box-shadow: 0 0.1rem 0.18rem rgba(50, 30, 10, 0.28);
	}

	.hf-door .hc-answer-label {
		color: #7c3512;
	}

	.hf-door-cold .hc-answer-label {
		color: #164a68;
	}

	.hf-door.good .hc-answer-label {
		color: #ffffff;
	}

	/* ── B — Thermometer weather station (ws-) ────────────────────────────── */
	.ws-stage {
		background: linear-gradient(180deg, #a8dbfb 0%, #d7efff 32%, #eef8ff 58%, #d7ecf8 100%);
		padding: 0.4rem 0.65rem 0.85rem;
	}

	.ws-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.ws-sun {
		position: absolute;
		top: 0.7rem;
		right: 1.5rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: hc-sun-pulse 3.6s ease-in-out infinite;
	}

	.ws-cloud {
		position: absolute;
		width: 3.8rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: hc-cloud-drift 11s ease-in-out infinite alternate;
	}

	.ws-cloud-1 {
		top: 1.2rem;
		left: 26%;
	}

	.ws-cloud-2 {
		top: 2.5rem;
		right: 22%;
		width: 2.9rem;
		height: 0.82rem;
		animation-direction: alternate-reverse;
		animation-duration: 13s;
	}

	.ws-flake-1 {
		top: 1.4rem;
		left: 9%;
	}

	.ws-flake-2 {
		top: 2.8rem;
		left: 16%;
		animation-delay: -1.1s;
	}

	.ws-flake-3 {
		top: 3.9rem;
		left: 5%;
		animation-delay: -2s;
	}

	.ws-hill {
		position: absolute;
		bottom: 0;
		border-radius: 50% 50% 0 0;
	}

	.ws-hill-1 {
		left: -8%;
		width: 62%;
		height: 3.4rem;
		background: #c6e6cb;
	}

	.ws-hill-2 {
		right: -10%;
		width: 68%;
		height: 3.9rem;
		background: #dcf0e0;
	}

	.ws-snow {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1.5rem;
		background: linear-gradient(180deg, #ffffff, #e4f2fb);
	}

	.ws-bunny {
		top: 0.55rem;
		left: 0.9rem;
	}

	.ws-porthole {
		z-index: 2;
		margin: 0.55rem auto 0.5rem;
		border-radius: 50%;
		padding: 0.32rem;
		border-color: #8fa9b8;
	}

	.ws-porthole :global(.hc-art) {
		border-radius: 50%;
	}

	.ws-console {
		position: relative;
		z-index: 3;
		margin: 0 auto;
		max-width: 27rem;
		padding: 0.55rem 0.6rem 0.6rem;
		border-radius: 1.15rem;
		border: 2px solid #8fa9b8;
		background: linear-gradient(180deg, #fffdf7, #eef6fb);
		box-shadow:
			inset 0 0.15rem 0 rgba(255, 255, 255, 0.85),
			0 0.3rem 0.55rem rgba(40, 80, 110, 0.16);
	}

	.ws-caps {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.55rem;
	}

	.ws-cap {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		min-height: 3.2rem;
		padding: 0.4rem 0.5rem;
		border-radius: 0.9rem;
		font-weight: 800;
	}

	.ws-cap-hot {
		border: 2px solid #c96a2c;
		background: linear-gradient(180deg, #ffc77d 0%, #f39a4a 55%, #e07a3f 100%);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 240, 210, 0.5),
			0 0.2rem 0.4rem rgba(140, 70, 20, 0.22);
	}

	.ws-cap-cold {
		border: 2px solid #5b97bb;
		background: linear-gradient(180deg, #eef9ff 0%, #b9dff5 55%, #8ec5e6 100%);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.8),
			0 0.2rem 0.4rem rgba(30, 80, 110, 0.2);
	}

	.ws-cap-icon {
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 50%;
		background: rgba(255, 253, 247, 0.55);
	}

	.ws-ray {
		position: relative;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow:
			0 0 0 0.16rem #ffd166,
			0 0 0 0.32rem rgba(245, 166, 35, 0.35);
		animation: hc-ray-spin 4.2s linear infinite;
	}

	.ws-ray::before,
	.ws-ray::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 1.5rem;
		height: 2px;
		margin: -1px 0 0 -0.75rem;
		background: linear-gradient(90deg, #f5a623 0 26%, transparent 26% 74%, #f5a623 74% 100%);
	}

	.ws-ray::after {
		transform: rotate(90deg);
	}

	.ws-snowdot {
		width: 0.82rem;
		height: 0.82rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffffff 0 36%, #6fb6dd 38% 100%);
		box-shadow:
			0 0 0 0.14rem rgba(255, 255, 255, 0.8),
			0 0 0.4rem rgba(110, 185, 225, 0.8);
		animation: hc-snowdot-twinkle 1.8s ease-in-out infinite;
	}

	.ws-cap .hc-answer-label {
		color: #7c3512;
	}

	.ws-cap-cold .hc-answer-label {
		color: #164a68;
	}

	.ws-cap.good .hc-answer-label {
		color: #ffffff;
	}

	.ws-tube {
		position: relative;
		margin: 0.6rem 0.5rem 0.2rem;
		height: 2.3rem;
	}

	.ws-tube-glass {
		position: absolute;
		left: 0.4rem;
		right: 0.4rem;
		top: 50%;
		height: 1.05rem;
		margin-top: -0.525rem;
		border-radius: 999px;
		border: 2px solid #8fa9b8;
		background: linear-gradient(180deg, #f4fbff, #dbeef9);
		box-shadow: inset 0 0.12rem 0.25rem rgba(60, 100, 130, 0.25);
		overflow: hidden;
	}

	.ws-mercury {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 50%;
		width: 0;
		border-radius: 999px;
		background: #f5a623;
		box-shadow: 0 0 0.6rem rgba(245, 166, 35, 0.65);
		transition:
			left 420ms ease,
			width 420ms ease;
	}

	.ws-mercury.fill {
		width: 46%;
	}

	.ws-mercury.fill.right {
		left: 52%;
	}

	.ws-mercury.fill.left {
		left: 2%;
	}

	.ws-mercury.cold {
		background: #5aa9e6;
		box-shadow: 0 0 0.6rem rgba(90, 169, 230, 0.65);
	}

	.ws-tube-bulb {
		position: absolute;
		top: 50%;
		width: 1.9rem;
		height: 1.9rem;
		margin-top: -0.95rem;
		border-radius: 50%;
		z-index: 2;
		border: 2px solid #8fa9b8;
	}

	.ws-tube-bulb-l {
		left: -0.15rem;
		background: radial-gradient(circle at 40% 35%, #ffffff, #bfe9ff 55%, #7cc0e8);
	}

	.ws-tube-bulb-r {
		right: -0.15rem;
		background: radial-gradient(circle at 40% 35%, #fff8d8, #ffd166 55%, #f5a623);
	}

	.ws-ticks {
		position: absolute;
		left: 2rem;
		right: 2rem;
		top: 0.15rem;
		display: flex;
		justify-content: space-between;
	}

	.ws-ticks i {
		width: 2px;
		height: 0.34rem;
		border-radius: 2px;
		background: #8fa9b8;
	}

	/* ── C — Split weather valley (sv-) ───────────────────────────────────── */
	.sv-stage {
		background: linear-gradient(180deg, #a8dbfb 0%, #dcf1ff 38%, #f4fbff 100%);
		padding: 0.35rem 0.45rem 0.6rem;
	}

	.sv-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.sv-cloud {
		position: absolute;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1rem 0.28rem 0 -0.18rem #ffffff,
			-0.85rem 0.28rem 0 -0.26rem #ffffff;
		animation: hc-cloud-drift 11s ease-in-out infinite alternate;
	}

	.sv-cloud-1 {
		top: 0.9rem;
		left: 8%;
	}

	.sv-cloud-2 {
		top: 1.8rem;
		right: 9%;
		width: 2.7rem;
		height: 0.78rem;
		animation-direction: alternate-reverse;
		animation-duration: 13s;
	}

	.sv-cloud-3 {
		top: 0.55rem;
		left: 62%;
		width: 2.2rem;
		height: 0.65rem;
		animation-delay: -4s;
	}

	.sv-top {
		position: relative;
		z-index: 3;
		height: 9.7rem;
	}

	.sv-bunny {
		top: 0.75rem;
		left: 1.1rem;
	}

	.sv-sign {
		position: relative;
		z-index: 3;
		width: fit-content;
		margin: 0.1rem auto 0;
		padding-bottom: 1.35rem;
	}

	.sv-sign-post {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.5rem;
		height: 2.3rem;
		margin-left: -0.25rem;
		border-radius: 0.2rem;
		background: linear-gradient(90deg, #c98f55, #9a6a3a);
		box-shadow: 0 0.12rem 0.25rem rgba(70, 45, 20, 0.25);
	}

	.sv-card :global(.hc-art) {
		width: 8.4rem;
		height: 8.4rem;
	}

	.sv-card {
		border-radius: 1.1rem;
	}

	.sv-zones {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		border-radius: 1.1rem;
		overflow: hidden;
		border: 2px solid #e6d3b4;
		box-shadow: 0 0.3rem 0.55rem rgba(80, 60, 30, 0.16);
	}

	.sv-zone {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		min-height: 10.6rem;
		padding: 0.6rem 0.45rem 0.75rem;
		border-radius: 0;
		overflow: hidden;
		font-weight: 800;
	}

	.sv-zone + .sv-zone {
		border-left: 3px solid #fffdf7;
	}

	.sv-zone-hot {
		background: linear-gradient(180deg, #9edbff 0%, #d8f1ff 42%, #bfe59a 43%, #8fc86a 100%);
		color: #6b3c08;
	}

	.sv-zone-cold {
		background: linear-gradient(180deg, #cfe6f7 0%, #eef8ff 42%, #ffffff 43%, #dcecf7 100%);
		color: #1d4f6e;
	}

	.sv-zone-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.sv-sun {
		position: absolute;
		top: 0.65rem;
		right: 0.85rem;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.1rem rgba(255, 210, 74, 0.65);
		animation: hc-sun-pulse 3.4s ease-in-out infinite;
	}

	.sv-hill {
		position: absolute;
		bottom: 2.4rem;
		border-radius: 50% 50% 0 0;
	}

	.sv-hill-1 {
		left: -12%;
		width: 70%;
		height: 3.4rem;
		background: #a7da82;
	}

	.sv-hill-2 {
		right: -14%;
		width: 66%;
		height: 2.7rem;
		background: #93ce6f;
	}

	.sv-flower {
		position: absolute;
		bottom: 1rem;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.34rem 0 0 -0.1rem #ffffff,
			-0.34rem 0 0 -0.1rem #ffffff;
	}

	.sv-flower-1 {
		left: 16%;
	}

	.sv-flower-2 {
		right: 20%;
		bottom: 0.85rem;
		background: radial-gradient(circle, #ffd24a 0 30%, #ffe0e6 32% 100%);
	}

	.sv-slope {
		position: absolute;
		left: -10%;
		right: -10%;
		bottom: 0;
		border-radius: 50% 50% 0 0;
		background: #ffffff;
		box-shadow: inset 0 0.2rem 0 rgba(160, 200, 225, 0.35);
	}

	.sv-slope-1 {
		height: 5.4rem;
	}

	.sv-slope-2 {
		height: 3.6rem;
		background: #f2fafe;
	}

	.sv-pine {
		position: absolute;
		bottom: 2.9rem;
		width: 0;
		height: 0;
		border-left: 0.85rem solid transparent;
		border-right: 0.85rem solid transparent;
		border-bottom: 2.2rem solid #4f8f7a;
		transform-origin: center bottom;
		animation: hc-pine-sway 3.6s ease-in-out infinite;
	}

	.sv-pine::after {
		content: '';
		position: absolute;
		left: -0.55rem;
		top: 0.55rem;
		border-left: 0.55rem solid transparent;
		border-right: 0.55rem solid transparent;
		border-bottom: 1.6rem solid #3f7d69;
	}

	.sv-pine-1 {
		left: 14%;
	}

	.sv-pine-2 {
		right: 15%;
		bottom: 2.3rem;
		transform: scale(0.82);
		animation-delay: -1.4s;
	}

	.sv-zone-cold .sv-flake {
		animation-name: hc-flake-fall;
	}

	.sv-zone-cold .sv-flake-1 {
		top: 0.9rem;
		left: 24%;
	}

	.sv-zone-cold .sv-flake-2 {
		top: 1.8rem;
		right: 22%;
		animation-delay: -0.9s;
	}

	.sv-zone-cold .sv-flake-3 {
		top: 3.1rem;
		left: 52%;
		animation-delay: -1.7s;
	}

	.sv-zone-label {
		position: relative;
		z-index: 3;
		margin-top: auto;
		font-size: 1.05rem;
		color: #6b3c08;
	}

	.sv-zone-cold .sv-zone-label {
		color: #1d4f6e;
	}

	.sv-zone.good {
		box-shadow:
			inset 0 0 0 0.3rem #f5a623,
			inset 0 0 0 0.55rem rgba(255, 255, 255, 0.6);
		animation: hc-zone-pop 620ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sv-zone.wrong {
		box-shadow:
			inset 0 0 0 0.3rem #e4574f,
			inset 0 0 0 0.55rem rgba(255, 255, 255, 0.55);
		animation: hc-wobble 420ms ease-in-out 1;
	}

	.sv-zone.good .hc-answer-label {
		background: #f5a623;
		color: #ffffff;
	}

	.sv-burst {
		top: 44%;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.hc-win-art {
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

	.hc-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.hc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hc-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.hc-win-stars span:nth-child(2) {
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

	/* ── State panel ──────────────────────────────────────────────────────── */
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
		flex: none;
	}

	.proto-state dd {
		margin: 0;
		font-weight: 700;
		text-align: right;
		word-break: break-word;
		min-width: 0;
	}

	.proto-reset {
		width: 100%;
		margin-top: 0.7rem;
	}

	/* ── Shared art tray ──────────────────────────────────────────────────── */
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
		background: #e8f2fa;
		padding: 0.03rem 0.25rem;
		border-radius: 0.25rem;
	}

	.hc-cue-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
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
		background: #f4f9fd;
		border: 1px solid #d9e5ee;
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

	.hc-cue-art :global(.hc-art) {
		width: 100%;
		height: 100%;
		margin: 0;
		border-width: 2px;
		border-radius: 0.7rem;
		animation: none;
	}

	.hc-cue-art :global(.hc-art *) {
		animation: none !important;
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

	/* ── Dev switcher ─────────────────────────────────────────────────────── */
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

	/* ── Responsive ───────────────────────────────────────────────────────── */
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

		.hc-prompt {
			font-size: 1.32rem;
		}

		.hc-hint {
			font-size: 0.82rem;
		}

		.hc-stage {
			border-radius: 1.15rem;
		}

		.hf-plate :global(.hc-art),
		.ws-porthole :global(.hc-art) {
			width: 8.8rem;
			height: 8.8rem;
		}

		.hf-bunny,
		.ws-bunny,
		.sv-bunny {
			width: 3rem;
			height: 3rem;
		}

		.hf-bunny,
		.ws-bunny {
			top: 0.5rem;
			left: 0.6rem;
		}

		.hf-stage,
		.ws-stage {
			padding: 0.3rem 0.45rem 0.65rem;
		}

		.hf-stage {
			padding-bottom: 0.6rem;
		}

		.hf-plate {
			margin: 0.5rem auto 0.45rem;
		}

		.hf-counter {
			gap: 0.42rem;
			padding: 0.45rem;
		}

		.hf-door {
			min-height: 4.9rem;
			padding: 0.45rem 0.35rem;
		}

		.hf-door-window {
			width: 2rem;
			height: 2rem;
		}

		.hf-steam {
			left: 8%;
			top: 4.1rem;
		}

		.ws-porthole {
			margin: 0.45rem auto 0.4rem;
		}

		.ws-console {
			padding: 0.45rem 0.45rem 0.5rem;
		}

		.ws-caps {
			gap: 0.42rem;
		}

		.ws-cap {
			min-height: 3rem;
			padding: 0.35rem 0.3rem;
			gap: 0.28rem;
		}

		.ws-cap-icon {
			width: 1.55rem;
			height: 1.55rem;
		}

		.ws-tube {
			margin: 0.5rem 0.35rem 0.15rem;
		}

		.ws-tube-bulb {
			width: 1.55rem;
			height: 1.55rem;
			margin-top: -0.775rem;
		}

		.ws-ticks {
			left: 1.6rem;
			right: 1.6rem;
		}

		.sv-top {
			height: 8.6rem;
		}

		.sv-card :global(.hc-art) {
			width: 7.4rem;
			height: 7.4rem;
		}

		.sv-bunny {
			top: 0.65rem;
			left: 0.7rem;
		}

		.sv-zone {
			min-height: 9.6rem;
		}

		.hc-answer-label {
			font-size: 0.92rem;
			padding: 0.1rem 0.6rem;
		}

		.hc-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.hc-cue-grid {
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

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after {
			transition-duration: 0s !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-bob-btn),
		.proto-shell :global(.idle-pip),
		.proto-shell :global(.hc-art),
		.proto-shell :global(.hc-art *),
		.hf-glow,
		.hf-ice,
		.hf-steam i,
		.hf-flake,
		.hf-flame,
		.ws-sun,
		.ws-cloud,
		.ws-flake,
		.ws-ray,
		.ws-snowdot,
		.sv-cloud,
		.sv-sun,
		.sv-flake,
		.sv-pine,
		.hf-plate.hop,
		.ws-porthole.hop,
		.sv-sign.hop,
		.hf-bunny.hop,
		.ws-bunny.hop,
		.sv-bunny.hop,
		.hc-answer.good,
		.hc-answer.wrong,
		.sv-zone.good,
		.sv-zone.wrong,
		.hc-spark,
		.hc-burst {
			animation: none !important;
		}

		.hc-burst {
			display: none !important;
		}

		.hc-answer.good,
		.hc-answer.wrong,
		.hf-plate.hop,
		.ws-porthole.hop,
		.sv-sign.hop,
		.hf-bunny.hop,
		.ws-bunny.hop,
		.sv-bunny.hop {
			transform: none !important;
		}
	}
</style>
