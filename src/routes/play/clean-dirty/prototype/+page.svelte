<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Clean or dirty redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared BatchSceneArt
	 * (game="clean-dirty"), BunnyFace (face.happy), FruitArt (apple + watermelon
	 * win card) and Confetti. No new art keys or messages. Never merged.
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
		type CleanDirtyDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/clean-dirty-prototype.js';
	import { CLEAN_DIRTY_ROUNDS, type CleanDirtyId } from '#lib/clean-dirty.js';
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
	const BUBBLES = [1, 2, 3, 4, 5];
	const TWINKLES = [1, 2, 3];

	let iteration = $state<PrototypeMechanicKey>('A');
	let hydrated = $state(false);
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/clean-dirty', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<CleanDirtyId | null>(null);
	let wrongValue = $state<CleanDirtyId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');

	function labelFor(value: CleanDirtyId): string {
		return value === 'clean' ? m.cleandirty_clean() : m.cleandirty_dirty();
	}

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
		wrongValue = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: CleanDirtyId): void {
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
	onMount(() => {
		try {
			const variant = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(variant)) iteration = variant;
		} catch {
			/* keep the default variant when the URL cannot be read */
		}
		hydrated = true;
	});

	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			/* history sync is best-effort */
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
	function boardSummary(b: CleanDirtyDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} → ${b.answer} · choices ${b.options.join('/')}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${current.scene} → ${current.answer}`,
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

{#snippet sparks(extra: string)}
	<span class="cd-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="cd-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet pictureCard(prefix: string)}
	<div
		class="cd-scene-card {prefix}-card"
		class:good={correct}
		class:wrong={wrongActive}
		data-card={prefix}
	>
		<div class="cd-scene-art" aria-hidden="true">
			<BatchSceneArt game="clean-dirty" scene={current.scene} />
		</div>
		{#if correct && prefix !== 'st'}
			<span class="cd-card-check" aria-hidden="true">✓</span>
		{/if}
	</div>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done cd-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="cd-win-art" aria-hidden="true">
			<span class="cd-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="cd-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="cd-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Clean or dirty redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-hydrated={hydrated ? 'true' : 'false'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Clean or dirty — mechanics</h1>
		<p>
			Learning goal: <strong class="proto-goal">{m.cleandirty_desc()}</strong> Existing shape: one
			<code>BatchSceneArt</code>
			scene (<code>game="clean-dirty"</code>) with localized prompt <code>cleandirty_prompt</code>
			(<strong class="proto-prompt">“{m.cleandirty_prompt()}”</strong>), hint
			<code>cleandirty_hint</code>
			(<strong class="proto-hint">“{m.cleandirty_hint()}”</strong>) and two word answers
			<code>cleandirty_clean</code> / <code>cleandirty_dirty</code>
			(<strong>“{m.cleandirty_clean()}”</strong> / <strong>“{m.cleandirty_dirty()}”</strong>).
			<code>CLEAN_DIRTY_LEVELS</code> sets each level's <code>scenes</code> pool,
			<code>SCENE_ANSWER</code>
			maps each scene to its answer and <code>pickRounds</code> deals
			<code>CLEAN_DIRTY_ROUNDS</code>
			({CLEAN_DIRTY_ROUNDS}) rounds with shuffled clean/dirty options. This round prototypes three
			genuinely different mechanics over the same four demo boards mirroring the level ladder
			(levels 1, 4, 7, 10) and validated against <code>CLEAN_DIRTY_LEVELS</code>/<code>
				pickRounds
			</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Wash-day baskets</strong>
			— a sunny wash-day yard with sky, sun, clouds, grass, a clothesline of swaying cloths, a wooden
			bench and the shared Bunny as helper; the picture card sits on the bench and two wicker baskets
			wait on the grass. Tap the clean basket (sparkle) or the dirty basket (mud): a honey ring closes
			round the chosen basket and card, a green tick pops, 6 sparks fly, Bunny hops and
			<code>playSfx('correct')</code>
			plays.
			<strong>B Kitchen sink dial</strong>
			— a tiled kitchen with a window, floating soap bubbles and the shared Bunny as dishwasher; the picture
			card sits in the sink basin under the faucet and a big two-half dial with a turning knob waits below.
			Tap clean or dirty: the dial knob swings to that half, the dial and half glow honey, 6 sparks fly
			and Bunny hops.
			<strong>C Inspector Bunny's stamps</strong>
			— a detective desk with a warm lamp glow, a shelf of books, twinkles, a magnifying lens over the
			polaroid picture card and the shared Bunny as inspector; two rubber stamps (green clean, brown dirty)
			wait below. Tap a stamp: it slams a matching ink mark with the localized word onto the card, 6 sparks
			fly and Bunny hops. Every right answer gives localized <code>correctTap</code>
			“{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks, a 1040 ms honey-pip hold (the hold
			pip waits empty, then fills, and the board advances when the hold ends); every wrong answer
			gives localized
			<code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock on the
			options (no fail state, misses counted, taps ignored while locked). The 4th-board win card
			shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and Play
			again. Shared art only: <code>BatchSceneArt</code> (the 6 existing clean-dirty scenes),
			<code>BunnyFace</code> (<code>face.happy</code>), <code>FruitArt</code>
			(<code>fruit.apple</code> + <code>fruit.watermelon</code>) and <code>Confetti</code> — existing
			shared components and art keys, no new art keys or messages in this mechanics round. Play all three,
			then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Clean or dirty mechanics">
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
				<h2 class="proto-title">{m.cleandirty_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips cd-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip cd-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="cd-prompt">{m.cleandirty_prompt()}</p>
				<p class="cd-hint">{m.cleandirty_hint()}</p>
				<p class="cd-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Wash-day baskets ─────────────────────────────────── -->
				<div
					class="cd-stage wb-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done ? '' : (picked ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="wb-scene" aria-hidden="true">
							<span class="wb-sun"></span>
							<span class="wb-cloud wb-cloud-1"></span>
							<span class="wb-cloud wb-cloud-2"></span>
							<span class="wb-grass"></span>
							<span class="wb-line"></span>
							<span class="wb-peg wb-peg-1"></span>
							<span class="wb-peg wb-peg-2"></span>
							<span class="wb-cloth wb-cloth-1"></span>
							<span class="wb-cloth wb-cloth-2"></span>
							<span class="wb-cloth wb-cloth-3"></span>
							<span class="wb-flower wb-flower-1"></span>
							<span class="wb-flower wb-flower-2"></span>
						</div>
						<div class="wb-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="wb-bench">
							{@render pictureCard('wb')}
						</div>
						<div class="wb-baskets" role="group" aria-label={m.cleandirty_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								<button
									type="button"
									class="cd-option wb-basket wb-basket-{option}"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									data-option={option}
									data-index={index}
									data-label={labelFor(option)}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="wb-basket-art" aria-hidden="true">
										<span class="wb-handle"></span>
										<span class="wb-basket-body">
											{#if option === 'clean'}
												<span class="wb-sparkle"></span>
											{:else}
												<span class="wb-mud"></span>
											{/if}
										</span>
									</span>
									<span class="cd-option-label">{labelFor(option)}</span>
									{#if chosen}{@render sparks('wb')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Kitchen sink dial ────────────────────────────────── -->
				<div
					class="cd-stage sk-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done ? '' : (picked ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sk-scene" aria-hidden="true">
							<span class="sk-window"></span>
							{#each BUBBLES as bubble (bubble)}
								<span class="sk-bubble sk-bubble-{bubble}"></span>
							{/each}
						</div>
						<div class="sk-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="sk-sink">
							<span class="sk-faucet" aria-hidden="true"><span class="sk-drop"></span></span>
							<div class="sk-basin">
								{@render pictureCard('sk')}
							</div>
						</div>
						<div
							class="sk-dial"
							class:good={correct}
							class:wrong={wrongActive}
							class:turn-left={picked !== null && current.options[0] === picked}
							class:turn-right={picked !== null && current.options[1] === picked}
							role="group"
							aria-label={m.cleandirty_prompt()}
						>
							<span class="sk-knob" aria-hidden="true"><i class="sk-knob-cap"></i></span>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								<button
									type="button"
									class="cd-option sk-half sk-half-{index} sk-{option}"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									data-option={option}
									data-index={index}
									data-label={labelFor(option)}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="sk-half-icon" aria-hidden="true">
										{option === 'clean' ? '✦' : '●'}
									</span>
									<span class="cd-option-label">{labelFor(option)}</span>
									{#if chosen}{@render sparks('sk')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Inspector Bunny's stamps ─────────────────────────── -->
				<div
					class="cd-stage st-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done ? '' : (picked ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="st-scene" aria-hidden="true">
							<span class="st-lamp"></span>
							<span class="st-shelf"></span>
							{#each TWINKLES as twinkle (twinkle)}
								<span class="st-twinkle st-twinkle-{twinkle}"></span>
							{/each}
						</div>
						<div class="st-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="st-desk">
							<div class="st-photo">
								{@render pictureCard('st')}
								{#if correct && picked !== null}
									<span class="st-mark st-mark-{picked}" data-stamp={picked} aria-hidden="true">
										{labelFor(picked)}
									</span>
								{/if}
							</div>
							<span class="st-lens" class:good={correct} aria-hidden="true"></span>
						</div>
						<div class="st-stamps" role="group" aria-label={m.cleandirty_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								<button
									type="button"
									class="cd-option st-stamp st-stamp-{option}"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									data-option={option}
									data-index={index}
									data-label={labelFor(option)}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="st-stamp-art" aria-hidden="true">
										<span class="st-stamp-handle"></span>
										<span class="st-stamp-base">{option === 'clean' ? '✦' : '●'}</span>
									</span>
									<span class="cd-option-label">{labelFor(option)}</span>
									{#if chosen}{@render sparks('st')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback cd-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Clean or dirty">
		<h2>
			Shared art reused
			<small>
				<code>BatchSceneArt</code> renders all {DEMO_SCENES.length} existing
				<code>clean-dirty</code> scenes (shared scene art, no new stickers), <code>BunnyFace</code>
				(<code>face.happy</code>) is the helper, dishwasher and inspector, <code>FruitArt</code>
				brings the realistic apple + watermelon to the win card and <code>Confetti</code> celebrates —
				no new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SCENES as scene (scene)}
				<figure class="cue-item" data-cue={`scene:${scene}`} data-scene={scene}>
					<span class="cue-art"><BatchSceneArt game="clean-dirty" {scene} /></span>
					<figcaption>
						<code>batch.clean-dirty.{scene}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-cue="bunny">
				<span class="cue-art"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption><code>face.happy</code><small class="cue-shared">shared</small></figcaption>
			</figure>
			<figure class="cue-item" data-cue="apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption><code>fruit.apple</code><small class="cue-shared">shared</small></figcaption>
			</figure>
			<figure class="cue-item" data-cue="watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" i={2} /></span>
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

	.proto-banner .proto-goal,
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

	.cd-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.cd-pips .cd-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.cd-pips .cd-pip.full {
		transform: scale(1.12);
	}

	.cd-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.cd-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.cd-helper {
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

	.cd-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.cd-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared clean-or-dirty mechanics ───────────────────────────────────── */
	.cd-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.cd-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.cd-scene-card {
		position: relative;
		width: fit-content;
		margin: 0 auto;
		padding: 0.32rem 0.32rem 0.36rem;
		border-radius: 1.1rem;
		border: 2px solid #f0dfc8;
		background: #fffdf7;
		box-shadow: 0 0.32rem 0.75rem rgba(122, 84, 52, 0.18);
		transition:
			transform 200ms ease,
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.cd-scene-art {
		width: 6.9rem;
		height: 6.9rem;
	}

	.cd-scene-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
		border-radius: 0.8rem;
	}

	.cd-scene-card.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.3),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: cd-card-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.cd-scene-card.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.24);
		animation: cd-card-shake 420ms ease-in-out 1;
	}

	.cd-card-check {
		position: absolute;
		top: -0.5rem;
		right: -0.5rem;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 1.65rem;
		height: 1.65rem;
		border-radius: 50%;
		background: #5da85f;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.95rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(45, 107, 50, 0.3);
		animation: cd-mark-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.cd-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.25rem;
		min-width: 0;
		min-height: 3.2rem;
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

	.cd-option:disabled {
		cursor: default;
	}

	.cd-option-label {
		font-size: 1.15rem;
		font-weight: 800;
		line-height: 1.15;
		text-align: center;
	}

	.cd-option.good {
		z-index: 5;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: cd-opt-good 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.cd-option.wrong {
		z-index: 5;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.26);
		animation: cd-wobble 420ms ease-in-out 1;
	}

	.cd-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.cd-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: cd-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.cd-spark:nth-child(2n) {
		background: #ffd166;
	}

	.cd-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.cd-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.wb-bunny,
	.sk-bunny,
	.st-bunny {
		position: absolute;
		z-index: 3;
		width: 4.2rem;
		height: 4.2rem;
	}

	.wb-bunny :global(svg),
	.sk-bunny :global(svg),
	.st-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.wb-bunny.hop,
	.sk-bunny.hop,
	.st-bunny.hop {
		animation: cd-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── Shared keyframes ──────────────────────────────────────────────────── */
	@keyframes cd-opt-good {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.02);
		}
	}

	@keyframes cd-wobble {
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
			transform: translateX(-0.24rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(1.5deg);
		}
	}

	@keyframes cd-card-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.58rem) scale(1.06) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.16rem) scale(1.03);
		}
	}

	@keyframes cd-card-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.3rem) rotate(-3deg);
		}
		50% {
			transform: translateX(0.28rem) rotate(2.5deg);
		}
		75% {
			transform: translateX(-0.18rem) rotate(-1.5deg);
		}
	}

	@keyframes cd-mark-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes cd-spark-fly {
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

	@keyframes cd-bunny-hop {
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

	@keyframes cd-sun-pulse {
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

	@keyframes cd-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes cd-cloth-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes cd-bubble-rise {
		0%,
		100% {
			transform: translateY(0) scale(1);
			opacity: 0.9;
		}
		50% {
			transform: translateY(-0.7rem) scale(1.08);
			opacity: 1;
		}
	}

	@keyframes cd-drop-pulse {
		0%,
		100% {
			transform: translateY(0) scaleY(1);
			opacity: 0.85;
		}
		50% {
			transform: translateY(0.32rem) scaleY(1.15);
			opacity: 0.5;
		}
	}

	@keyframes cd-window-glow {
		0%,
		100% {
			filter: brightness(1);
		}
		50% {
			filter: brightness(1.08);
		}
	}

	@keyframes cd-lamp-sway {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.85;
		}
		50% {
			transform: scale(1.08);
			opacity: 1;
		}
	}

	@keyframes cd-spark-twinkle {
		0%,
		100% {
			transform: scale(0.7);
			opacity: 0.45;
		}
		50% {
			transform: scale(1.15);
			opacity: 1;
		}
	}

	@keyframes cd-lens-shine {
		0%,
		100% {
			transform: translate(0, 0) rotate(0deg);
		}
		50% {
			transform: translate(-0.12rem, 0.16rem) rotate(-5deg);
		}
	}

	@keyframes st-mark-slam {
		from {
			opacity: 0;
			transform: scale(1.85) rotate(-14deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(-8deg);
		}
	}

	/* ── A — Wash-day baskets (wb-) ────────────────────────────────────────── */
	.wb-stage {
		background: linear-gradient(180deg, #b9e0fb 0%, #dff1ff 26%, #d4ecff 52%, #bfe4ff 100%);
		padding: 0.4rem 0.55rem 0.7rem;
	}

	.wb-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.wb-sun {
		position: absolute;
		top: 0.65rem;
		right: 24%;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: cd-sun-pulse 3.6s ease-in-out infinite;
	}

	.wb-cloud {
		position: absolute;
		width: 3.8rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.2rem 0.32rem 0 -0.2rem #ffffff,
			-1rem 0.32rem 0 -0.3rem #ffffff;
		animation: cd-cloud-drift 12s ease-in-out infinite alternate;
	}

	.wb-cloud-1 {
		top: 1.2rem;
		left: 27%;
	}

	.wb-cloud-2 {
		top: 2.5rem;
		left: 56%;
		width: 2.7rem;
		height: 0.8rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.wb-grass {
		position: absolute;
		left: -4%;
		right: -4%;
		bottom: -1.4rem;
		height: 46%;
		border-radius: 50% 50% 0 0 / 1.8rem 1.8rem 0 0;
		background: linear-gradient(180deg, #a6db86, #7fc067);
		border-top: 0.18rem solid #b9e59f;
	}

	.wb-line {
		position: absolute;
		top: 1.55rem;
		left: 0;
		right: 0;
		height: 0.16rem;
		border-radius: 999px;
		background: linear-gradient(90deg, transparent, #b98a5a 8%, #b98a5a 92%, transparent);
	}

	.wb-cloth {
		position: absolute;
		top: 1.68rem;
		width: 1.85rem;
		height: 1.45rem;
		border-radius: 0.3rem 0.3rem 0.55rem 0.55rem;
		transform-origin: 50% 0%;
		box-shadow: 0 0.15rem 0.3rem rgba(90, 60, 30, 0.14);
		animation: cd-cloth-sway 3.4s ease-in-out infinite;
	}

	.wb-cloth-1 {
		left: 32%;
		background: linear-gradient(180deg, #ffffff, #eaf4ff);
	}

	.wb-cloth-2 {
		left: 44%;
		background: linear-gradient(180deg, #ff9d9d, #f4a3a3);
		animation-delay: 0.4s;
	}

	.wb-cloth-3 {
		left: 56%;
		background: linear-gradient(180deg, #a8d8ff, #7cc0f2);
		animation-delay: 0.8s;
	}

	.wb-peg {
		position: absolute;
		top: 1.42rem;
		width: 0.28rem;
		height: 0.55rem;
		border-radius: 999px;
		background: #c98b4f;
	}

	.wb-peg-1 {
		left: 33.3%;
	}

	.wb-peg-2 {
		left: 57.3%;
	}

	.wb-flower {
		position: absolute;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: #fff3b0;
		box-shadow:
			0.36rem 0 0 -0.11rem #ffffff,
			-0.36rem 0 0 -0.11rem #ffffff,
			0 0.36rem 0 -0.11rem #ffffff,
			0 -0.36rem 0 -0.11rem #ffffff;
	}

	.wb-flower-1 {
		left: 0.8rem;
		bottom: 1.3rem;
	}

	.wb-flower-2 {
		right: 0.9rem;
		bottom: 2.1rem;
	}

	.wb-bunny {
		top: 0.85rem;
		left: 0.8rem;
	}

	.wb-bench {
		position: relative;
		z-index: 2;
		width: fit-content;
		margin: 5rem auto 0;
		padding: 0.4rem 0.6rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #e0ac74, #c68c53);
		border: 2px solid #b1763f;
		box-shadow:
			0 0.35rem 0 #96602f,
			0 0.6rem 0.9rem rgba(80, 50, 20, 0.18);
	}

	.wb-bench::before,
	.wb-bench::after {
		content: '';
		position: absolute;
		bottom: -0.5rem;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 0 0 0.25rem 0.25rem;
		background: #8a5a2c;
	}

	.wb-bench::before {
		left: 0.9rem;
	}

	.wb-bench::after {
		right: 0.9rem;
	}

	.wb-baskets {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
		width: 100%;
		max-width: 27rem;
		margin: 0.9rem auto 0;
		padding: 0 0.1rem;
	}

	.wb-basket {
		min-height: 6.1rem;
		padding: 0.42rem 0.4rem 0.5rem;
		border-radius: 1.15rem;
		border: 2px solid #e6d3b4;
		background: #fffdf7;
		box-shadow: 0 0.3rem 0 rgba(122, 84, 52, 0.16);
	}

	.wb-basket-clean {
		background: linear-gradient(180deg, #fffdf7, #eef8ff);
	}

	.wb-basket-dirty {
		background: linear-gradient(180deg, #fffdf7, #fdf1e4);
	}

	.wb-basket-art {
		position: relative;
		display: block;
		width: 4.2rem;
		height: 3rem;
	}

	.wb-handle {
		position: absolute;
		top: 0;
		left: 50%;
		transform: translateX(-50%);
		width: 2.4rem;
		height: 1.5rem;
		border: 0.28rem solid #b97a42;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}

	.wb-basket-body {
		position: absolute;
		bottom: 0;
		left: 50%;
		transform: translateX(-50%);
		width: 3.7rem;
		height: 2.05rem;
		border-radius: 0.4rem 0.4rem 1.05rem 1.05rem;
		border: 2px solid #96602f;
		background:
			repeating-linear-gradient(0deg, rgba(110, 65, 25, 0.28) 0 2px, transparent 2px 0.52rem),
			repeating-linear-gradient(90deg, #cf9458 0 0.44rem, #bd7d45 0.44rem 0.88rem);
		box-shadow: 0 0.18rem 0 #8a5a2c;
	}

	.wb-sparkle {
		position: absolute;
		top: 0.5rem;
		left: 50%;
		width: 0.9rem;
		height: 0.9rem;
		transform: translateX(-50%);
	}

	.wb-sparkle::before,
	.wb-sparkle::after {
		content: '';
		position: absolute;
		top: 50%;
		left: 50%;
		border-radius: 999px;
		background: #fff8d6;
		box-shadow: 0 0 0.4rem #fff3a8;
	}

	.wb-sparkle::before {
		width: 0.9rem;
		height: 0.24rem;
		transform: translate(-50%, -50%);
	}

	.wb-sparkle::after {
		width: 0.24rem;
		height: 0.9rem;
		transform: translate(-50%, -50%);
	}

	.wb-mud {
		position: absolute;
		top: 0.55rem;
		left: 50%;
		width: 0.95rem;
		height: 0.58rem;
		border-radius: 50%;
		transform: translateX(-50%);
		background: #6a4030;
		box-shadow:
			1rem -0.28rem 0 -0.1rem #8a5a3a,
			-0.95rem 0.12rem 0 -0.14rem #7a4a30,
			0.1rem 0.34rem 0 -0.18rem #5a3426;
	}

	/* ── B — Kitchen sink dial (sk-) ───────────────────────────────────────── */
	.sk-stage {
		background-color: #e6f3f6;
		background-image:
			repeating-linear-gradient(
				0deg,
				transparent 0 2.35rem,
				rgba(150, 195, 205, 0.28) 2.35rem calc(2.35rem + 2px)
			),
			repeating-linear-gradient(
				90deg,
				transparent 0 2.35rem,
				rgba(150, 195, 205, 0.28) 2.35rem calc(2.35rem + 2px)
			),
			linear-gradient(180deg, #eef8fa 0%, #dceff3 100%);
		padding: 0.5rem 0.6rem 0.8rem;
	}

	.sk-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.sk-window {
		position: absolute;
		top: 1rem;
		right: 1rem;
		width: 4rem;
		height: 4.4rem;
		border-radius: 0.8rem;
		border: 0.32rem solid #fffdf7;
		background: linear-gradient(180deg, #a9dcff, #e8f6ff 70%, #bfe6a5);
		box-shadow: 0 0.3rem 0.6rem rgba(90, 130, 145, 0.22);
		animation: cd-window-glow 4s ease-in-out infinite;
	}

	.sk-window::before {
		content: '';
		position: absolute;
		inset: 0;
		background:
			linear-gradient(90deg, transparent 46%, #fffdf7 46% 54%, transparent 54%),
			linear-gradient(0deg, transparent 46%, #fffdf7 46% 54%, transparent 54%);
	}

	.sk-bubble {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(
			circle at 32% 28%,
			#ffffff,
			rgba(200, 235, 245, 0.55) 65%,
			rgba(160, 215, 230, 0.4)
		);
		border: 1px solid rgba(255, 255, 255, 0.85);
		animation: cd-bubble-rise 3.6s ease-in-out infinite;
	}

	.sk-bubble-1 {
		left: 9%;
		top: 46%;
		width: 1.15rem;
		height: 1.15rem;
	}

	.sk-bubble-2 {
		left: 20%;
		top: 62%;
		width: 0.7rem;
		height: 0.7rem;
		animation-delay: 0.7s;
	}

	.sk-bubble-3 {
		right: 12%;
		top: 44%;
		width: 0.9rem;
		height: 0.9rem;
		animation-delay: 1.1s;
	}

	.sk-bubble-4 {
		right: 24%;
		top: 66%;
		width: 1.3rem;
		height: 1.3rem;
		animation-delay: 0.3s;
	}

	.sk-bubble-5 {
		left: 34%;
		top: 16%;
		width: 0.62rem;
		height: 0.62rem;
		animation-delay: 1.5s;
	}

	.sk-bunny {
		top: 0.85rem;
		left: 0.85rem;
	}

	.sk-sink {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: fit-content;
		margin: 4.4rem auto 0;
	}

	.sk-faucet {
		position: relative;
		z-index: 1;
		width: 4.3rem;
		height: 2.35rem;
		margin-bottom: -0.35rem;
		border: 0.42rem solid #a8bfc8;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}

	.sk-faucet::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 1.5rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #a8bfc8;
	}

	.sk-faucet::after {
		content: '';
		position: absolute;
		right: -0.26rem;
		bottom: 0.55rem;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 0 0 999px 999px;
		background: #a8bfc8;
	}

	.sk-drop {
		position: absolute;
		right: 0.05rem;
		bottom: 0.02rem;
		width: 0.34rem;
		height: 0.46rem;
		border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
		background: #5aa9e6;
		opacity: 0.85;
		animation: cd-drop-pulse 1.8s ease-in-out infinite;
	}

	.sk-basin {
		position: relative;
		z-index: 2;
		padding: 0.42rem 0.58rem 0.52rem;
		border-radius: 1.1rem 1.1rem 2rem 2rem;
		border: 3px solid #b7d5de;
		background: linear-gradient(180deg, #ffffff, #d7ecf2);
		box-shadow:
			inset 0 0.3rem 0.65rem rgba(120, 160, 175, 0.22),
			0 0.4rem 0 #a8c6cf,
			0 0.7rem 0.9rem rgba(80, 120, 135, 0.18);
	}

	.sk-dial {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.55rem;
		align-items: stretch;
		width: 100%;
		max-width: 30rem;
		margin: 1rem auto 0;
		padding: 0.42rem;
		border-radius: 999px;
		border: 3px solid #d3e2e5;
		background: linear-gradient(180deg, #ffffff, #eef4f5);
		box-shadow: 0 0.35rem 0 #b9ccd0;
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease;
	}

	.sk-dial.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.35),
			0 0.35rem 0 #b9ccd0;
	}

	.sk-half {
		flex-direction: row;
		gap: 0.4rem;
		min-height: 3.9rem;
		padding: 0.45rem 0.85rem;
		border-radius: 999px;
		border: 2px solid transparent;
		background: linear-gradient(180deg, #f2fbfd, #dff1f6);
		box-shadow: 0 0.2rem 0 rgba(140, 180, 190, 0.35);
	}

	.sk-half-0 {
		padding-right: 1.85rem;
	}

	.sk-half-1 {
		padding-left: 1.85rem;
	}

	.sk-clean {
		background: linear-gradient(180deg, #f6fdf6, #dff3e0);
	}

	.sk-dirty {
		background: linear-gradient(180deg, #fff9f3, #f6e3d3);
	}

	.sk-half-icon {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.85);
		font-size: 0.92rem;
		line-height: 1;
		font-weight: 800;
	}

	.sk-clean .sk-half-icon {
		color: #4c9a52;
	}

	.sk-dirty .sk-half-icon {
		color: #a0643a;
	}

	.sk-half .cd-option-label {
		font-size: 1.18rem;
	}

	.sk-knob {
		position: absolute;
		left: 50%;
		top: 50%;
		z-index: 8;
		display: grid;
		place-items: center;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		border: 3px solid #fffdf7;
		background: radial-gradient(circle at 35% 30%, #ffffff, #f3c98a 55%, #d9944a);
		box-shadow:
			0 0.2rem 0.5rem rgba(110, 80, 40, 0.3),
			inset 0 -0.2rem 0.3rem rgba(120, 70, 20, 0.25);
		transform: translate(-50%, -50%) rotate(0deg);
		transition: transform 240ms cubic-bezier(0.3, 1.5, 0.5, 1);
		pointer-events: none;
	}

	.sk-knob::before {
		content: '';
		position: absolute;
		top: 0.12rem;
		left: 50%;
		width: 0.46rem;
		height: 0.82rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #e4574f;
		box-shadow: 0 0.08rem 0.16rem rgba(0, 0, 0, 0.2);
	}

	.sk-knob-cap {
		display: block;
		width: 0.95rem;
		height: 0.95rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow: inset 0 0.12rem 0.2rem rgba(140, 90, 40, 0.25);
	}

	.sk-dial.turn-left .sk-knob {
		transform: translate(-50%, -50%) rotate(-62deg);
	}

	.sk-dial.turn-right .sk-knob {
		transform: translate(-50%, -50%) rotate(62deg);
	}

	/* ── C — Inspector Bunny's stamps (st-) ────────────────────────────────── */
	.st-stage {
		background: linear-gradient(180deg, #f8ecd9 0%, #f3dfc4 55%, #e9cda8 100%);
		padding: 0.5rem 0.6rem 0.8rem;
	}

	.st-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.st-lamp {
		position: absolute;
		top: -1.2rem;
		right: 18%;
		width: 7rem;
		height: 7rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 236, 170, 0.85) 0%,
			rgba(255, 236, 170, 0.35) 45%,
			transparent 70%
		);
		animation: cd-lamp-sway 4.2s ease-in-out infinite;
	}

	.st-shelf {
		position: absolute;
		top: 1.55rem;
		right: 0.9rem;
		width: 6.2rem;
		height: 0.5rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #c98b4f, #a9743f);
		box-shadow: 0 0.28rem 0 #8a5a2c;
	}

	.st-shelf::before {
		content: '';
		position: absolute;
		right: 0.5rem;
		bottom: 0.45rem;
		width: 3.2rem;
		height: 1.3rem;
		border-radius: 0.15rem 0.15rem 0 0;
		background: repeating-linear-gradient(
			90deg,
			#e4574f 0 0.45rem,
			#f5a623 0.45rem 0.9rem,
			#5aa9e6 0.9rem 1.35rem,
			#5da85f 1.35rem 1.8rem
		);
	}

	.st-twinkle {
		position: absolute;
		border-radius: 50%;
		background: #ffd166;
		box-shadow: 0 0 0.55rem rgba(255, 209, 102, 0.8);
		animation: cd-spark-twinkle 2.6s ease-in-out infinite;
	}

	.st-twinkle-1 {
		top: 1.2rem;
		left: 33%;
		width: 0.42rem;
		height: 0.42rem;
	}

	.st-twinkle-2 {
		top: 3.1rem;
		right: 34%;
		width: 0.34rem;
		height: 0.34rem;
		animation-delay: 0.8s;
	}

	.st-twinkle-3 {
		top: 0.9rem;
		right: 6%;
		width: 0.3rem;
		height: 0.3rem;
		animation-delay: 1.4s;
	}

	.st-bunny {
		top: 0.85rem;
		left: 0.85rem;
	}

	.st-desk {
		position: relative;
		z-index: 2;
		width: fit-content;
		margin: 4.6rem auto 0;
	}

	.st-photo {
		position: relative;
	}

	.st-card {
		padding: 0.42rem 0.42rem 1.2rem;
		border-radius: 0.95rem;
		transform: rotate(-1.6deg);
	}

	.st-lens {
		position: absolute;
		top: -0.85rem;
		right: -0.95rem;
		z-index: 5;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		border: 0.32rem solid #8a6a4a;
		background: radial-gradient(
			circle at 32% 28%,
			rgba(255, 255, 255, 0.85),
			rgba(200, 232, 244, 0.38) 55%,
			rgba(160, 214, 235, 0.3)
		);
		box-shadow:
			0 0.2rem 0.45rem rgba(70, 45, 20, 0.28),
			inset 0 0 0.45rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
		animation: cd-lens-shine 3.6s ease-in-out infinite;
	}

	.st-lens::after {
		content: '';
		position: absolute;
		right: -0.42rem;
		bottom: -0.7rem;
		width: 0.42rem;
		height: 1.2rem;
		border-radius: 999px;
		background: #8a6a4a;
		transform: rotate(-42deg);
	}

	.st-lens.good {
		border-color: #5da85f;
	}

	.st-mark {
		position: absolute;
		right: -0.45rem;
		bottom: 0.15rem;
		z-index: 6;
		padding: 0.1rem 0.5rem;
		border: 2px solid;
		border-radius: 0.55rem;
		font-size: 0.76rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		line-height: 1.25;
		white-space: nowrap;
		transform: rotate(-8deg);
		animation: st-mark-slam 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.st-mark-clean {
		color: #3f8a46;
		border-color: #5da85f;
		background: #eef9ec;
	}

	.st-mark-dirty {
		color: #9a5a2c;
		border-color: #c98b4f;
		background: #fdf1e2;
	}

	.st-stamps {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
		width: 100%;
		max-width: 27rem;
		margin: 0.95rem auto 0;
	}

	.st-stamp {
		min-height: 6.1rem;
		padding: 0.42rem 0.4rem 0.5rem;
		border-radius: 1.15rem;
		border: 2px solid #e6d3b4;
		background: #fffdf7;
		box-shadow: 0 0.3rem 0 rgba(122, 84, 52, 0.16);
	}

	.st-stamp-art {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		height: 2.95rem;
	}

	.st-stamp-handle {
		width: 1.25rem;
		height: 1.6rem;
		margin-bottom: -0.1rem;
		border-radius: 999px 999px 0.4rem 0.4rem;
		border: 2px solid #8a5a2c;
		border-bottom: none;
		background: linear-gradient(180deg, #d9a066, #a9743f);
	}

	.st-stamp-base {
		display: grid;
		place-items: center;
		width: 3.5rem;
		height: 1.4rem;
		border-radius: 0.5rem;
		border: 2px solid rgba(0, 0, 0, 0.12);
		color: #ffffff;
		font-size: 0.82rem;
		line-height: 1;
		box-shadow: 0 0.2rem 0 rgba(0, 0, 0, 0.16);
	}

	.st-stamp-clean .st-stamp-base {
		background: linear-gradient(180deg, #7cc47f, #4f9a55);
	}

	.st-stamp-dirty .st-stamp-base {
		background: linear-gradient(180deg, #c98b4f, #9a6a3a);
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.cd-win-art {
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

	.cd-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.cd-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cd-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.cd-win-stars span:nth-child(2) {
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
		.proto-banner {
			padding: 0.9rem 0.9rem;
		}

		.proto-banner h1 {
			font-size: 1.4rem;
		}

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

		.cd-prompt {
			font-size: 1.34rem;
		}

		.cd-hint {
			font-size: 0.84rem;
		}

		.cd-helper {
			font-size: 0.84rem;
		}

		.cd-stage {
			border-radius: 1.15rem;
		}

		.cd-scene-art {
			width: 5.8rem;
			height: 5.8rem;
		}

		.cd-option-label {
			font-size: 1.05rem;
		}

		.wb-bunny,
		.sk-bunny,
		.st-bunny {
			top: 0.7rem;
			left: 0.6rem;
			width: 3.35rem;
			height: 3.35rem;
		}

		.wb-stage {
			padding: 0.35rem 0.45rem 0.6rem;
		}

		.wb-sun {
			top: 0.65rem;
			right: 22%;
			width: 2.3rem;
			height: 2.3rem;
		}

		.wb-cloud-1 {
			top: 1.05rem;
			left: 31%;
			width: 3rem;
			height: 0.85rem;
		}

		.wb-cloud-2 {
			top: 2.15rem;
			left: 59%;
			width: 2.2rem;
			height: 0.68rem;
		}

		.wb-line {
			top: 1.35rem;
		}

		.wb-peg {
			top: 1.24rem;
			width: 0.24rem;
			height: 0.48rem;
		}

		.wb-peg-1 {
			left: 32.2%;
		}

		.wb-peg-2 {
			left: 59.2%;
		}

		.wb-cloth {
			top: 1.48rem;
			width: 1.5rem;
			height: 1.22rem;
		}

		.wb-cloth-2 {
			left: 42%;
		}

		.wb-cloth-3 {
			left: 58%;
		}

		.wb-bench {
			margin-top: 4.45rem;
			padding: 0.32rem 0.48rem;
		}

		.wb-baskets {
			gap: 0.5rem;
			margin-top: 0.7rem;
		}

		.wb-basket {
			min-height: 5.5rem;
			padding: 0.36rem 0.3rem 0.42rem;
			border-radius: 1rem;
		}

		.wb-basket-art {
			width: 3.6rem;
			height: 2.6rem;
		}

		.wb-basket-body {
			width: 3.2rem;
			height: 1.8rem;
		}

		.wb-handle {
			width: 2.1rem;
			height: 1.3rem;
		}

		.wb-flower {
			width: 0.6rem;
			height: 0.6rem;
			box-shadow:
				0.3rem 0 0 -0.09rem #ffffff,
				-0.3rem 0 0 -0.09rem #ffffff,
				0 0.3rem 0 -0.09rem #ffffff,
				0 -0.3rem 0 -0.09rem #ffffff;
		}

		.sk-stage {
			padding: 0.35rem 0.45rem 0.65rem;
		}

		.sk-window {
			top: 0.8rem;
			right: 0.7rem;
			width: 3.1rem;
			height: 3.4rem;
			border-width: 0.26rem;
		}

		.sk-bubble-1 {
			left: 6%;
			top: 40%;
			width: 0.9rem;
			height: 0.9rem;
		}

		.sk-bubble-2 {
			left: 14%;
			top: 58%;
		}

		.sk-bubble-3 {
			right: 7%;
			top: 38%;
		}

		.sk-bubble-4 {
			right: 16%;
			top: 62%;
			width: 1rem;
			height: 1rem;
		}

		.sk-bubble-5 {
			left: 38%;
			top: 12%;
		}

		.sk-sink {
			margin-top: 3.85rem;
		}

		.sk-faucet {
			width: 3.7rem;
			height: 2rem;
			border-width: 0.36rem;
		}

		.sk-basin {
			padding: 0.34rem 0.45rem 0.42rem;
			border-radius: 0.95rem 0.95rem 1.7rem 1.7rem;
		}

		.sk-dial {
			gap: 0.42rem;
			margin-top: 0.85rem;
			padding: 0.32rem;
			border-width: 2px;
		}

		.sk-half {
			gap: 0.26rem;
			min-height: 3.5rem;
			padding: 0.4rem 0.4rem;
		}

		.sk-half-0 {
			padding-right: 1.32rem;
		}

		.sk-half-1 {
			padding-left: 1.32rem;
		}

		.sk-half .cd-option-label {
			font-size: 0.96rem;
		}

		.sk-half-icon {
			width: 1.3rem;
			height: 1.3rem;
			font-size: 0.76rem;
		}

		.sk-knob {
			width: 2.45rem;
			height: 2.45rem;
			border-width: 2px;
		}

		.sk-knob::before {
			top: 0.1rem;
			width: 0.4rem;
			height: 0.68rem;
		}

		.sk-knob-cap {
			width: 0.8rem;
			height: 0.8rem;
		}

		.st-stage {
			padding: 0.35rem 0.45rem 0.65rem;
		}

		.st-lamp {
			right: 12%;
			width: 5.4rem;
			height: 5.4rem;
		}

		.st-shelf {
			top: 1.15rem;
			right: 0.6rem;
			width: 4.6rem;
			height: 0.42rem;
		}

		.st-shelf::before {
			right: 0.35rem;
			bottom: 0.38rem;
			width: 2.6rem;
			height: 1rem;
			background: repeating-linear-gradient(
				90deg,
				#e4574f 0 0.38rem,
				#f5a623 0.38rem 0.76rem,
				#5aa9e6 0.76rem 1.14rem,
				#5da85f 1.14rem 1.52rem
			);
		}

		.st-twinkle-1 {
			left: 32%;
		}

		.st-desk {
			margin-top: 4rem;
		}

		.st-lens {
			top: -0.65rem;
			right: -0.7rem;
			width: 2.3rem;
			height: 2.3rem;
			border-width: 0.26rem;
		}

		.st-lens::after {
			right: -0.32rem;
			bottom: -0.55rem;
			width: 0.34rem;
			height: 0.95rem;
		}

		.st-mark {
			right: -0.3rem;
			padding: 0.08rem 0.4rem;
			font-size: 0.68rem;
		}

		.st-stamps {
			gap: 0.5rem;
			margin-top: 0.75rem;
		}

		.st-stamp {
			min-height: 5.5rem;
			padding: 0.36rem 0.3rem 0.42rem;
			border-radius: 1rem;
		}

		.st-stamp-art {
			height: 2.6rem;
		}

		.st-stamp-handle {
			width: 1.1rem;
			height: 1.4rem;
		}

		.st-stamp-base {
			width: 3rem;
			height: 1.25rem;
		}

		.cd-win-cue {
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
			gap: 0.3rem;
			padding: 0.3rem 0.35rem;
			font-size: 0.74rem;
		}

		.proto-switcher-arrow {
			width: 2.75rem;
			height: 2.75rem;
		}

		.proto-switcher-tab {
			width: 2.75rem;
			height: 2.75rem;
			font-size: 0.78rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after {
			transition-duration: 0s !important;
			animation: none !important;
		}

		.proto-shell :global(.batch-scene-art),
		.proto-shell :global(.batch-scene-art *),
		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway) {
			animation: none !important;
		}

		.wb-bunny.hop,
		.sk-bunny.hop,
		.st-bunny.hop,
		.cd-option.good,
		.cd-option.wrong,
		.cd-scene-card.good,
		.cd-scene-card.wrong,
		.cd-win-cue :global(svg) {
			transform: none !important;
		}

		.cd-burst {
			display: none !important;
		}
	}
</style>
