<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Rough or smooth redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only the shared BatchSceneArt
	 * (rough-smooth surfaces), BunnyFace (face.happy), FruitArt (apple +
	 * watermelon) and Confetti:
	 *   A Texture table (tt-) — playroom table, framed surface card, two material mats.
	 *   B Sorting baskets (sb-) — sunny garden bench, crate card, two sorting baskets.
	 *   C Two-way lever (tl-) — gallery spotlight, gilded frame, two-sided lever.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		PROTOTYPE_SURFACES,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanicKey,
		type RoughSmoothDemoBoard
	} from '#lib/rough-smooth-prototype.js';
	import { ROUGH_SMOOTH_ROUNDS, type RoughSmoothId } from '#lib/rough-smooth.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const OPTION_CLASS = { tt: 'tt-mat', sb: 'sb-basket', tl: 'tl-arm' } as const;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const BUNTING = Array.from({ length: 7 }, (_, i) => i);

	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/rough-smooth', { locale }));

	onMount(() => {
		try {
			const variant = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(variant) && variant !== iteration) iteration = variant;
		} catch {
			/* keep the default variant when the URL cannot be read (prerender safe) */
		}
	});

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<RoughSmoothId | null>(null);
	let wrongValue = $state<RoughSmoothId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const answerIndex = $derived(current.options.indexOf(current.answer));
	const pickedIndex = $derived(picked === null ? -1 : current.options.indexOf(picked));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');

	const promptText = $derived(m.roughsmooth_prompt());
	const hintText = $derived(m.roughsmooth_hint());
	const helperText = $derived(
		correct ? m.correctTap() : wrongActive ? active.helperWrong : active.helperIdle
	);

	function labelFor(value: RoughSmoothId): string {
		return value === 'rough' ? m.roughsmooth_rough() : m.roughsmooth_smooth();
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

	function answer(value: RoughSmoothId): void {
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
			/* history is unavailable (sandboxed frame); the variant still switches */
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
	function boardSummary(b: RoughSmoothDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} → ${b.answer} / options ${b.options.join(', ')}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		summary: done ? '—' : `${current.scene} → ${current.answer}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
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
	<span class="rs-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="rs-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet optionButton(prefix: 'tt' | 'sb' | 'tl', option: RoughSmoothId, index: number)}
	{@const chosen = correct && option === current.answer}
	{@const failed = wrongActive && option === wrongValue}
	<button
		type="button"
		class="rs-option {OPTION_CLASS[prefix]} {option}"
		class:good={chosen}
		class:wrong={failed}
		data-option={option}
		data-index={index}
		data-side={index === 0 ? 'left' : 'right'}
		disabled={feedback !== null}
		aria-label={labelFor(option)}
		onclick={() => answer(option)}
	>
		<span class="rs-swatch {prefix}-swatch" aria-hidden="true"></span>
		<span class="rs-opt-label {prefix}-label">{labelFor(option)}</span>
		{#if chosen}
			<span class="rs-tick {prefix}-opt-tick" aria-hidden="true">✓</span>
			{@render sparks(`${prefix}-burst`)}
		{/if}
	</button>
{/snippet}

{#snippet surface(scene: RoughSmoothDemoBoard['scene'])}
	<span class="rs-surface" data-scene={scene}>
		<BatchSceneArt game="rough-smooth" {scene} />
	</span>
{/snippet}

{#snippet donePanel()}
	<div class="proto-done rs-done" data-variant={active.key}>
		<Confetti />
		<div class="rs-win-art" aria-hidden="true">
			<span class="rs-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="rs-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p>{m.cheer()}</p>
		<div class="rs-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Rough or smooth redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Rough or smooth — mechanics</h1>
		<p>
			Learning goal: <strong>{m.roughsmooth_desc()}</strong> Existing shape: the real page shows one
			surface art (<code>BatchSceneArt game="rough-smooth" scene=&#123;scene&#125;</code>), asks
			<code>roughsmooth_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>) with hint
			<code>roughsmooth_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>) and offers two words —
			<code>roughsmooth_rough</code> “{m.roughsmooth_rough()}” and
			<code>roughsmooth_smooth</code> “{m.roughsmooth_smooth()}” — under the game name
			<code>roughsmooth_name</code> “{m.roughsmooth_name()}”. <code>ROUGH_SMOOTH_LEVELS</code> sets
			each level's <code>scenes</code>, <code>pickRounds</code> deals
			<code>ROUGH_SMOOTH_ROUNDS</code> ({ROUGH_SMOOTH_ROUNDS}) rounds from the shuffled scenes and
			<code>SCENE_ANSWER</code> maps each surface to its answer. This round prototypes three
			genuinely different mechanics over the same four demo boards mirroring the level ladder
			(levels 1, 4, 7, 10) and validated against
			<code>ROUGH_SMOOTH_LEVELS</code>/<code>pickRounds</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Texture table</strong>
			— a cosy playroom table with a hanging lamp, a window, a leafy plant and the shared Bunny as explorer;
			the surface sits on a framed card and two material mats sit below — bumpy cork for rough and glossy
			blue glass for smooth. Tap the mat that matches: honey ring, 6 sparks, the card glows, Bunny hops.
			<strong>B Sorting baskets</strong>
			— a sunny garden with bunting, a fence and leaves and the shared Bunny as helper; the surface sits
			in a wooden crate above two sorting baskets — bumpy burlap for rough and glossy porcelain for smooth.
			Tap the basket where the surface belongs.
			<strong>C Two-way lever</strong>
			— a cosy gallery wall with a spotlight, curtains and a gilded frame holding the surface and the
			shared Bunny as curator; below it a big two-way lever whose needle swings to the chosen end. Every
			right answer gives localized <code>correctTap</code> “{m.correctTap()}” (<code>
				.feedback.good
			</code>), 6 sparks, a 1040 ms honey-pip hold (the hold pip waits empty, then fills, and the
			board advances when the hold ends) and <code>playSfx('correct')</code>; every wrong answer
			gives localized <code>tryAgain</code> “{m.tryAgain()}” (<code>.feedback.retry</code>) with a
			coral wobble and a 900 ms lock on the choices (no fail state, misses counted). The 4th-board
			win card shows <code>&lt;Confetti /&gt;</code> (skipped under reduced motion), realistic apple
			+ watermelon in a dashed frame, 3 stars, localized
			<code>levelComplete</code>/<code>cheer</code> and <code>replay</code> “{m.replay()}”. Shared
			art only: <code>BatchSceneArt</code>, <code>BunnyFace</code> (<code>face.happy</code>),
			<code>FruitArt</code> and <code>Confetti</code> — existing shared components and art keys, no new
			art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Rough or smooth mechanics">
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
				<h2 class="proto-title">{m.roughsmooth_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips rs-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip rs-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="rs-prompt">
					<span class="rs-question">{promptText}</span>
				</p>
				<p class="rs-hint">{hintText}</p>
				<p class="rs-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Texture table ─────────────────────────────────────── -->
				<div
					class="rs-stage tt-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={answerIndex}
					data-options={current.options.join(',')}
					data-picked={picked ?? ''}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel()}
					{:else}
						<div class="tt-room" aria-hidden="true">
							<span class="tt-lamp"><i></i></span>
							<span class="tt-window"></span>
							<span class="tt-plant"><i></i><i></i><i></i></span>
						</div>
						<div class="tt-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="tt-card" class:glow={correct} data-scene={current.scene}>
							{@render surface(current.scene)}
							{#if correct}<span class="tt-card-badge" aria-hidden="true">✓</span>{/if}
						</div>
						<div class="tt-mats" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@render optionButton('tt', option, index)}
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Sorting baskets ───────────────────────────────────── -->
				<div
					class="rs-stage sb-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={answerIndex}
					data-options={current.options.join(',')}
					data-picked={picked ?? ''}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel()}
					{:else}
						<div class="sb-scene" aria-hidden="true">
							<span class="sb-sun"></span>
							<span class="sb-cloud"></span>
							<span class="sb-bunting">
								{#each BUNTING as flag (flag)}
									<i></i>
								{/each}
							</span>
							<span class="sb-fence"></span>
							<span class="sb-leaf sb-leaf-1"></span>
							<span class="sb-leaf sb-leaf-2"></span>
						</div>
						<div class="sb-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="sb-crate">
							<div class="sb-card" class:glow={correct} data-scene={current.scene}>
								{@render surface(current.scene)}
								{#if correct}<span class="sb-tick" aria-hidden="true">✓</span>{/if}
							</div>
						</div>
						<div class="sb-bench">
							<div class="sb-baskets" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									{@render optionButton('sb', option, index)}
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Two-way lever ─────────────────────────────────────── -->
				<div
					class="rs-stage tl-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={answerIndex}
					data-options={current.options.join(',')}
					data-picked={picked ?? ''}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel()}
					{:else}
						<div class="tl-scene" aria-hidden="true">
							<span class="tl-spot"><i></i></span>
							<span class="tl-curtain tl-curtain-l"></span>
							<span class="tl-curtain tl-curtain-r"></span>
							<span class="tl-star tl-star-1"></span>
							<span class="tl-star tl-star-2"></span>
							<span class="tl-star tl-star-3"></span>
						</div>
						<div class="tl-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="tl-frame" class:glow={correct} data-scene={current.scene}>
							{@render surface(current.scene)}
							{#if correct}<span class="tl-frame-badge" aria-hidden="true">✓</span>{/if}
						</div>
						<div
							class="tl-panel"
							class:tilted={picked !== null}
							style={`--tilt:${pickedIndex === 0 ? '-27deg' : pickedIndex === 1 ? '27deg' : '0deg'}`}
							data-pick={pickedIndex}
						>
							<span class="tl-hub" aria-hidden="true"><i class="tl-needle"></i></span>
							<div class="tl-arms" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									{@render optionButton('tl', option, index)}
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback rs-feedback"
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
					<dd data-state="progress">{statePanel.completed}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Rough or smooth">
		<h2>
			Shared art reused
			<small>
				<code>BatchSceneArt</code> renders the six surfaces (bark, sandpaper, pinecone, glass,
				marble, mirror); <code>FruitArt</code> (apple + watermelon) and <code>BunnyFace</code>
				(<code>face.happy</code>) cover the win card and character — no new art keys or messages in
				this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each PROTOTYPE_SURFACES as scene, index (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art cue-surface"><BatchSceneArt game="rough-smooth" {scene} /></span>
					<figcaption>
						<code>batch.rough-smooth.{scene}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-art="apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption><code>fruit.apple</code><small class="cue-shared">shared</small></figcaption>
			</figure>
			<figure class="cue-item" data-art="watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" i={2} /></span>
				<figcaption>
					<code>fruit.watermelon</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="happy">
				<span class="cue-art"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption><code>face.happy</code><small class="cue-shared">shared</small></figcaption>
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
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #eef7fb);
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

	.rs-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.rs-pips .rs-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.rs-pips .rs-pip.full {
		transform: scale(1.12);
	}

	.rs-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.rs-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.rs-helper {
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

	.rs-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.rs-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared stage + options ────────────────────────────────────────────── */
	.rs-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.rs-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.rs-surface {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		min-width: 0;
		min-height: 0;
		overflow: hidden;
	}

	.rs-surface :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.rs-option {
		position: relative;
		cursor: pointer;
		color: inherit;
		font: inherit;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
	}

	.rs-option:disabled {
		cursor: default;
	}

	.rs-swatch {
		position: relative;
		display: block;
		overflow: hidden;
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.rs-option.rough .rs-swatch {
		background:
			radial-gradient(circle at 22% 30%, rgba(104, 62, 24, 0.5) 0 2px, transparent 2.6px) 0 0 /
				0.52rem 0.52rem,
			radial-gradient(circle at 70% 64%, rgba(255, 240, 214, 0.55) 0 2px, transparent 2.6px) 0
				0.26rem / 0.66rem 0.66rem,
			linear-gradient(180deg, #e6bd86, #b97e3f);
		border: 2px solid #8a5726;
	}

	.rs-option.smooth .rs-swatch {
		background:
			linear-gradient(
				115deg,
				transparent 0 28%,
				rgba(255, 255, 255, 0.78) 34% 42%,
				transparent 48%
			),
			radial-gradient(circle at 26% 22%, rgba(255, 255, 255, 0.85) 0 12%, transparent 32%),
			linear-gradient(150deg, #dff2fd 0%, #a9d8f5 52%, #8cc4e8 100%);
		border: 2px solid #5b9cc4;
	}

	.rs-option.good .rs-swatch {
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
	}

	.rs-option.wrong .rs-swatch {
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
	}

	.rs-option.good {
		z-index: 5;
		animation: rs-fruit-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.rs-option.wrong {
		z-index: 5;
		animation: rs-wobble 420ms ease-in-out 1;
	}

	@keyframes rs-fruit-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.02);
		}
	}

	@keyframes rs-wobble {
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

	.rs-opt-label {
		font-weight: 800;
		line-height: 1.15;
	}

	.rs-tick {
		position: absolute;
		top: -0.55rem;
		right: -0.5rem;
		z-index: 7;
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 1rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: rs-tick-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes rs-tick-pop {
		from {
			opacity: 0;
			transform: scale(0.45) rotate(-14deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.rs-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.rs-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: rs-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.rs-spark:nth-child(2n) {
		background: #ffd166;
	}

	.rs-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes rs-spark-fly {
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

	.rs-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.tt-bunny,
	.sb-bunny,
	.tl-bunny {
		position: absolute;
		z-index: 3;
	}

	.tt-bunny :global(svg),
	.sb-bunny :global(svg),
	.tl-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tt-bunny.hop,
	.sb-bunny.hop,
	.tl-bunny.hop {
		animation: rs-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes rs-bunny-hop {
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

	/* ── A — Texture table (tt-) ───────────────────────────────────────────── */
	.tt-stage {
		min-height: 21.5rem;
		padding: 1.45rem 0.9rem 1rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.42) 0 0.45rem,
				transparent 0.45rem 2.6rem
			),
			linear-gradient(180deg, #fdf1dc 0%, #f7e4c5 100%);
	}

	.tt-stage::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 8.9rem;
		z-index: 0;
		background: linear-gradient(180deg, #ecd0a6 0%, #e2bd8c 14%, #d8b17e 100%);
		box-shadow:
			inset 0 0.28rem 0 rgba(255, 246, 228, 0.7),
			inset 0 -0.35rem 0 rgba(120, 74, 32, 0.16);
		pointer-events: none;
	}

	.tt-room {
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
	}

	.tt-lamp {
		position: absolute;
		top: 0;
		left: 22%;
		width: 0;
		height: 2.3rem;
		border-left: 2px solid #8a5726;
		transform-origin: 50% 0;
		animation: rs-lamp-sway 4.2s ease-in-out infinite;
	}

	.tt-lamp i {
		position: absolute;
		left: -1.35rem;
		top: 2.2rem;
		width: 2.7rem;
		height: 1.35rem;
		border-radius: 0.5rem 0.5rem 1.2rem 1.2rem;
		background: linear-gradient(180deg, #f5a623, #e08a12);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 240, 200, 0.6),
			0 0.2rem 0.4rem rgba(120, 74, 32, 0.22);
	}

	.tt-lamp i::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.34rem;
		width: 0.68rem;
		height: 0.68rem;
		border-radius: 50%;
		background: #fff3b0;
		box-shadow: 0 0 0.8rem 0.35rem rgba(255, 226, 130, 0.6);
		transform: translateX(-50%);
	}

	@keyframes rs-lamp-sway {
		0%,
		100% {
			transform: rotate(-5deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	.tt-window {
		position: absolute;
		top: 1.2rem;
		right: 1.2rem;
		width: 4.8rem;
		height: 4rem;
		border-radius: 0.7rem;
		background:
			linear-gradient(90deg, transparent 46%, #fff7ea 46% 54%, transparent 54%),
			linear-gradient(180deg, transparent 46%, #fff7ea 46% 54%, transparent 54%),
			linear-gradient(165deg, #bfe3fb 0%, #e6f4ff 70%, #d4efc0 70%);
		border: 0.3rem solid #fff7ea;
		box-shadow:
			0 0 0 2px #d9b27f,
			0 0.25rem 0.5rem rgba(120, 74, 32, 0.16);
	}

	.tt-plant {
		position: absolute;
		left: 1.2rem;
		bottom: 0.9rem;
		width: 3.4rem;
		height: 4rem;
		z-index: 1;
	}

	.tt-plant::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 2.3rem;
		height: 1.7rem;
		border-radius: 0.35rem 0.35rem 0.9rem 0.9rem;
		background: linear-gradient(180deg, #e07a5f, #b9533b);
		box-shadow: inset 0 0.14rem 0 rgba(255, 235, 220, 0.45);
		transform: translateX(-50%);
	}

	.tt-plant i {
		position: absolute;
		left: 50%;
		bottom: 1.55rem;
		width: 0.85rem;
		height: 2.1rem;
		border-radius: 999px 999px 0 999px;
		background: #5da85f;
		transform-origin: 50% 100%;
		animation: rs-plant-sway 3.4s ease-in-out infinite;
	}

	.tt-plant i:nth-child(1) {
		margin-left: -1.15rem;
		transform: rotate(-32deg);
		background: #4f9a55;
	}

	.tt-plant i:nth-child(2) {
		margin-left: -0.4rem;
		height: 2.5rem;
		animation-delay: -1.1s;
	}

	.tt-plant i:nth-child(3) {
		margin-left: 0.3rem;
		transform: rotate(30deg);
		background: #6bb86c;
		animation-delay: -0.5s;
	}

	@keyframes rs-plant-sway {
		0%,
		100% {
			rotate: -3deg;
		}
		50% {
			rotate: 4deg;
		}
	}

	.tt-bunny {
		top: 1.3rem;
		left: 1.5rem;
		width: 5rem;
		height: 5rem;
	}

	.tt-card {
		position: relative;
		z-index: 2;
		width: 10.6rem;
		height: 10.6rem;
		margin: 0 auto;
		padding: 0.55rem;
		border-radius: 1.25rem;
		border: 3px solid #d9b27f;
		background: #fffaf0;
		box-shadow:
			0 0.35rem 0.7rem rgba(120, 74, 32, 0.2),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.8);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.tt-card.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.55),
			0 0 1.6rem 0.35rem rgba(245, 166, 35, 0.5),
			0 0.35rem 0.7rem rgba(120, 74, 32, 0.2);
	}

	.tt-card-badge,
	.sb-tick,
	.tl-frame-badge {
		position: absolute;
		top: -0.6rem;
		right: -0.55rem;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 1.8rem;
		height: 1.8rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 1rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		animation: rs-tick-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.tt-mats {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem;
		width: min(100%, 30rem);
		margin: 0.85rem auto 0;
	}

	.tt-mat {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		min-height: 5.6rem;
		padding: 0.5rem 0.6rem;
		border-radius: 1.25rem;
		border: 3px solid #b98a54;
		background: linear-gradient(180deg, #fff6e6, #f3dfc0);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.65),
			0 0.3rem 0.5rem rgba(80, 45, 15, 0.22);
		text-align: left;
	}

	.tt-mat.rough {
		border-color: #9a6a3a;
		background:
			radial-gradient(circle at 18% 28%, rgba(122, 78, 36, 0.2) 0 2px, transparent 2.6px) 0 0 /
				0.6rem 0.6rem,
			linear-gradient(180deg, #f6e3c4, #e6c391);
		color: #5d3714;
	}

	.tt-mat.smooth {
		border-color: #6aa3c8;
		background: linear-gradient(135deg, #f2fbff, #cfeafa 55%, #e9f7ff);
		color: #224c6c;
	}

	.tt-mat .rs-swatch {
		flex: none;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 0.9rem;
	}

	.tt-mat .rs-opt-label {
		font-size: 1.3rem;
	}

	/* ── B — Sorting baskets (sb-) ─────────────────────────────────────────── */
	.sb-stage {
		min-height: 23.5rem;
		padding: 0.5rem 0.6rem 0.8rem;
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 22%,
			#d4efc0 44%,
			#a9d888 64%,
			#8fc46e 100%
		);
	}

	.sb-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.sb-sun {
		position: absolute;
		top: 0.55rem;
		right: 1.6rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.65);
		animation: rs-sun-pulse 3.6s ease-in-out infinite;
	}

	@keyframes rs-sun-pulse {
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

	.sb-cloud {
		position: absolute;
		top: 1.2rem;
		left: 24%;
		width: 3.4rem;
		height: 0.95rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1rem 0.28rem 0 -0.16rem #ffffff,
			-0.9rem 0.28rem 0 -0.24rem #ffffff;
		animation: rs-cloud-drift 12s ease-in-out infinite alternate;
	}

	@keyframes rs-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.8rem);
		}
	}

	.sb-bunting {
		position: absolute;
		top: 0;
		left: 8%;
		right: 8%;
		display: flex;
		justify-content: space-between;
	}

	.sb-bunting i {
		display: block;
		width: 0.9rem;
		height: 1.05rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #e4574f;
		transform-origin: 50% 0;
		animation: rs-bunting-sway 3.2s ease-in-out infinite;
	}

	.sb-bunting i:nth-child(2n) {
		background: #f5a623;
		animation-delay: -0.9s;
	}

	.sb-bunting i:nth-child(3n) {
		background: #5aa9e6;
		animation-delay: -1.7s;
	}

	@keyframes rs-bunting-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	.sb-fence {
		position: absolute;
		top: 6.2rem;
		left: 0;
		right: 0;
		height: 2.4rem;
		background:
			linear-gradient(180deg, transparent 0 42%, #f4e3c6 42% 58%, transparent 58%),
			repeating-linear-gradient(90deg, transparent 0 1.05rem, #f4e3c6 1.05rem 1.75rem);
		opacity: 0.86;
	}

	.sb-leaf {
		position: absolute;
		width: 1.15rem;
		height: 0.6rem;
		border-radius: 999px 0 999px 0;
		background: #5da85f;
		transform-origin: left center;
		animation: rs-leaf-sway 3.2s ease-in-out infinite;
	}

	.sb-leaf-1 {
		top: 5.8rem;
		left: 5%;
	}

	.sb-leaf-2 {
		top: 6.3rem;
		right: 5%;
		background: #6bb86c;
		animation-delay: -1.2s;
	}

	@keyframes rs-leaf-sway {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(8deg);
		}
	}

	.sb-bunny {
		top: 3.5rem;
		left: 1.2rem;
		width: 4.2rem;
		height: 4.2rem;
	}

	.sb-crate {
		position: relative;
		z-index: 2;
		width: fit-content;
		margin: 0.55rem auto 0;
		padding: 0.5rem;
		border-radius: 1.1rem;
		border: 3px solid #a86d34;
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.18) 0 3px, transparent 3px 0.72rem),
			linear-gradient(180deg, #e2b376, #c98f4d);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.45),
			0 0.3rem 0.55rem rgba(80, 45, 15, 0.24);
	}

	.sb-card {
		position: relative;
		width: 9.6rem;
		height: 9.6rem;
		padding: 0.45rem;
		border-radius: 0.85rem;
		border: 3px solid #fff7ea;
		background: #fffaf0;
		box-shadow: inset 0 0.1rem 0.3rem rgba(120, 80, 35, 0.18);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.sb-card.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.55),
			0 0 1.5rem 0.3rem rgba(245, 166, 35, 0.5);
	}

	.sb-bench {
		position: relative;
		z-index: 2;
		margin: 0.75rem 0.25rem 0;
		padding: 0.5rem 0.65rem 0.75rem;
		border-radius: 1.1rem;
		border: 2px solid #8a5726;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow:
			inset 0 0.15rem 0 rgba(255, 240, 215, 0.45),
			0 0.35rem 0.6rem rgba(80, 45, 15, 0.25);
	}

	.sb-baskets {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
		width: min(100%, 32rem);
		margin: 0 auto;
	}

	.sb-basket {
		display: grid;
		justify-items: center;
		gap: 0.28rem;
		min-height: 7rem;
		padding: 0.3rem 0.25rem 0.1rem;
		border: 3px solid transparent;
		border-radius: 1.2rem;
		background: transparent;
	}

	.sb-basket .rs-swatch {
		width: min(100%, 7.6rem);
		height: 4.3rem;
		border-radius: 0.75rem 0.75rem 2.1rem 2.1rem;
		overflow: visible;
	}

	.sb-basket .rs-swatch::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.72rem;
		width: 3.2rem;
		height: 1.35rem;
		border: 0.28rem solid #9a6a3a;
		border-bottom: 0;
		border-radius: 1.7rem 1.7rem 0 0;
		transform: translateX(-50%);
	}

	.sb-basket.smooth .rs-swatch::before {
		border-color: #6aa3c8;
		background: linear-gradient(180deg, rgba(223, 242, 253, 0.9), rgba(169, 216, 245, 0.9));
	}

	.sb-basket .rs-opt-label {
		padding: 0.14rem 0.7rem;
		border-radius: 999px;
		border: 2px solid #e6d3b4;
		background: #fffaf0;
		color: var(--ink);
		font-size: 1.05rem;
		box-shadow: 0 0.14rem 0.3rem rgba(60, 35, 10, 0.2);
		transition:
			background-color 180ms ease,
			color 180ms ease,
			border-color 180ms ease;
	}

	.sb-basket.good .rs-opt-label {
		background: #f5a623;
		border-color: #fffdf7;
		color: #ffffff;
	}

	/* ── C — Two-way lever (tl-) ───────────────────────────────────────────── */
	.tl-stage {
		min-height: 23.5rem;
		padding: 1rem 0.8rem 0.95rem;
		background: linear-gradient(180deg, #2e3350 0%, #3a3f66 48%, #4c3b57 78%, #5d3c45 100%);
	}

	.tl-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.tl-spot {
		position: absolute;
		top: 0;
		left: 50%;
		width: 0;
		height: 2rem;
		border-left: 2px solid #c9a25a;
		transform-origin: 50% 0;
		animation: rs-spot-sway 4.6s ease-in-out infinite;
	}

	.tl-spot i {
		position: absolute;
		left: -3.4rem;
		top: 2rem;
		width: 6.8rem;
		height: 8.4rem;
		background: linear-gradient(180deg, rgba(255, 236, 170, 0.42), rgba(255, 236, 170, 0));
		clip-path: polygon(43% 0, 57% 0, 100% 100%, 0 100%);
	}

	.tl-spot::after {
		content: '';
		position: absolute;
		left: -0.42rem;
		top: 1.6rem;
		width: 0.84rem;
		height: 0.6rem;
		border-radius: 0.2rem 0.2rem 0.3rem 0.3rem;
		background: #f5d27a;
		box-shadow: 0 0 1rem 0.3rem rgba(255, 226, 130, 0.55);
	}

	@keyframes rs-spot-sway {
		0%,
		100% {
			transform: rotate(-3.5deg);
		}
		50% {
			transform: rotate(3.5deg);
		}
	}

	.tl-curtain {
		position: absolute;
		top: 0;
		width: 2.8rem;
		height: 8.2rem;
		background: repeating-linear-gradient(90deg, #7c2f3e 0 0.62rem, #9b3c4d 0.62rem 1.24rem);
		box-shadow: 0 0.3rem 0.5rem rgba(0, 0, 0, 0.28);
		transform-origin: 50% 0;
		animation: rs-curtain-sway 4.4s ease-in-out infinite;
	}

	.tl-curtain-l {
		left: 0;
		border-radius: 0 0 1.6rem 0.4rem;
	}

	.tl-curtain-r {
		right: 0;
		border-radius: 0 0 0.4rem 1.6rem;
		animation-delay: -2.2s;
	}

	@keyframes rs-curtain-sway {
		0%,
		100% {
			transform: skewX(-2.5deg);
		}
		50% {
			transform: skewX(2.5deg);
		}
	}

	.tl-star {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #ffe9a8;
		box-shadow: 0 0 0.5rem 0.12rem rgba(255, 233, 168, 0.7);
		animation: rs-star-twinkle 2.6s ease-in-out infinite;
	}

	.tl-star-1 {
		top: 1.3rem;
		left: 26%;
	}

	.tl-star-2 {
		top: 2.3rem;
		left: 72%;
		animation-delay: -0.9s;
	}

	.tl-star-3 {
		top: 4.6rem;
		left: 34%;
		animation-delay: -1.6s;
	}

	@keyframes rs-star-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.8);
		}
		50% {
			opacity: 1;
			transform: scale(1.15);
		}
	}

	.tl-bunny {
		top: 1.1rem;
		left: 1rem;
		width: 4.2rem;
		height: 4.2rem;
	}

	.tl-frame {
		position: relative;
		z-index: 2;
		width: 10.4rem;
		height: 10.4rem;
		margin: 0.9rem auto 0;
		padding: 0.62rem;
		border-radius: 0.95rem;
		background: linear-gradient(135deg, #f7d98b, #c9953c 44%, #f3d27f 58%, #a87a2c);
		box-shadow:
			0 0.4rem 0.9rem rgba(0, 0, 0, 0.36),
			inset 0 0 0 2px rgba(255, 250, 235, 0.42);
		transition: box-shadow 200ms ease;
	}

	.tl-frame .rs-surface {
		background: #fffaf0;
		border-radius: 0.5rem;
		padding: 0.32rem;
		box-shadow: inset 0 0.1rem 0.3rem rgba(60, 40, 20, 0.25);
	}

	.tl-frame.glow {
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 1.7rem 0.4rem rgba(245, 166, 35, 0.62),
			0 0.4rem 0.9rem rgba(0, 0, 0, 0.36);
	}

	.tl-panel {
		position: relative;
		z-index: 3;
		width: min(100%, 30rem);
		margin: 0.95rem auto 0;
		padding: 0.95rem 0.65rem 0.65rem;
		border-radius: 1.3rem;
		border: 3px solid #a98b62;
		background: linear-gradient(180deg, #efe3cf, #d9c7a8);
		box-shadow:
			0 0.4rem 0.8rem rgba(0, 0, 0, 0.32),
			inset 0 0.14rem 0 rgba(255, 250, 240, 0.65);
	}

	.tl-hub {
		position: absolute;
		top: -1.15rem;
		left: 50%;
		z-index: 5;
		display: block;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 50%;
		border: 3px solid #fffaf0;
		background: radial-gradient(circle at 38% 32%, #ffe9a8, #f5a623 55%, #c27e12);
		box-shadow: 0 0.25rem 0.5rem rgba(60, 35, 10, 0.32);
		transform: translateX(-50%);
	}

	.tl-needle {
		position: absolute;
		left: 50%;
		bottom: 50%;
		width: 0.32rem;
		height: 1.95rem;
		border-radius: 999px;
		background: #3d2418;
		box-shadow: 0 0 0 1px rgba(255, 250, 240, 0.5);
		transform-origin: 50% 100%;
		transform: translateX(-50%) rotate(0deg);
		transition: transform 260ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.tl-panel.tilted .tl-needle {
		transform: translateX(-50%) rotate(var(--tilt, 0deg));
	}

	.tl-arms {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem;
	}

	.tl-arm {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		min-height: 5.2rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		border: 3px solid transparent;
		text-align: left;
	}

	.tl-arm.rough {
		border-color: #b98a54;
		background: linear-gradient(180deg, #f5e6cd, #dfc39d);
		color: #5d3714;
	}

	.tl-arm.smooth {
		border-color: #6aa3c8;
		background: linear-gradient(120deg, #e9f6fd, #b9def5 55%, #f2fbff 70%, #a9d3ee);
		color: #224c6c;
	}

	.tl-arm .rs-swatch {
		flex: none;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 0.8rem;
	}

	.tl-arm .rs-opt-label {
		font-size: 1.3rem;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.rs-win-art {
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
		animation: rs-win-pop 460ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes rs-win-pop {
		from {
			opacity: 0;
			transform: scale(0.72) translateY(0.5rem);
		}
		to {
			opacity: 1;
			transform: scale(1) translateY(0);
		}
	}

	.rs-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.rs-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.rs-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.rs-win-stars span:nth-child(2) {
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

	.cue-surface :global(.batch-scene-art) {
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

		.rs-prompt {
			font-size: 1.32rem;
		}

		.rs-helper {
			font-size: 0.84rem;
		}

		.rs-stage {
			border-radius: 1.15rem;
		}

		/* A mobile */
		.tt-stage {
			min-height: 18.6rem;
			padding: 1.05rem 0.55rem 0.8rem;
		}

		.tt-stage::after {
			height: 7.4rem;
		}

		.tt-bunny {
			top: 0.9rem;
			left: 0.55rem;
			width: 3.5rem;
			height: 3.5rem;
		}

		.tt-window {
			top: 0.85rem;
			right: 0.6rem;
			width: 3.2rem;
			height: 2.9rem;
			border-width: 0.22rem;
		}

		.tt-lamp {
			left: 34%;
			height: 1.6rem;
		}

		.tt-lamp i {
			left: -1.05rem;
			top: 1.5rem;
			width: 2.1rem;
			height: 1.05rem;
		}

		.tt-plant {
			display: none;
		}

		.tt-card {
			width: 8.4rem;
			height: 8.4rem;
			padding: 0.4rem;
			border-radius: 1rem;
		}

		.tt-mats {
			gap: 0.5rem;
			margin-top: 0.7rem;
		}

		.tt-mat {
			gap: 0.42rem;
			min-height: 4.8rem;
			padding: 0.4rem 0.45rem;
			border-radius: 1rem;
		}

		.tt-mat .rs-swatch {
			width: 2.2rem;
			height: 2.2rem;
			border-radius: 0.7rem;
		}

		.tt-mat .rs-opt-label {
			font-size: 1.02rem;
		}

		/* B mobile */
		.sb-stage {
			min-height: 19.6rem;
			padding: 0.4rem 0.4rem 0.7rem;
		}

		.sb-sun {
			top: 0.5rem;
			right: 0.85rem;
			width: 2rem;
			height: 2rem;
		}

		.sb-cloud {
			top: 1.35rem;
			left: 30%;
			width: 2.5rem;
			height: 0.74rem;
		}

		.sb-bunting i {
			width: 0.7rem;
			height: 0.85rem;
		}

		.sb-fence {
			top: 5.2rem;
		}

		.sb-bunny {
			top: 3.4rem;
			left: 0.55rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.sb-crate {
			padding: 0.38rem;
			border-radius: 0.9rem;
		}

		.sb-card {
			width: 7.6rem;
			height: 7.6rem;
			padding: 0.35rem;
		}

		.sb-bench {
			margin: 0.6rem 0.1rem 0;
			padding: 0.45rem 0.4rem 0.6rem;
		}

		.sb-baskets {
			gap: 0.45rem;
		}

		.sb-basket {
			min-height: 6rem;
			padding: 0.3rem 0.15rem 0.1rem;
		}

		.sb-basket .rs-swatch {
			height: 3.5rem;
		}

		.sb-basket .rs-swatch::before {
			top: -0.62rem;
			width: 2.5rem;
			height: 1.1rem;
			border-width: 0.24rem;
		}

		.sb-basket .rs-opt-label {
			font-size: 0.92rem;
			padding: 0.12rem 0.55rem;
		}

		/* C mobile */
		.tl-stage {
			min-height: 19.8rem;
			padding: 0.8rem 0.55rem 0.75rem;
		}

		.tl-curtain {
			width: 1.8rem;
			height: 6rem;
			background: repeating-linear-gradient(90deg, #7c2f3e 0 0.45rem, #9b3c4d 0.45rem 0.9rem);
		}

		.tl-bunny {
			top: 0.8rem;
			left: 0.55rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.tl-spot {
			height: 1.5rem;
		}

		.tl-spot i {
			left: -2.4rem;
			top: 1.5rem;
			width: 4.8rem;
			height: 6rem;
		}

		.tl-frame {
			width: 8.4rem;
			height: 8.4rem;
			margin-top: 0.75rem;
			padding: 0.45rem;
			border-radius: 0.8rem;
		}

		.tl-panel {
			margin-top: 0.85rem;
			padding: 0.9rem 0.45rem 0.55rem;
		}

		.tl-hub {
			width: 1.9rem;
			height: 1.9rem;
			top: -1rem;
		}

		.tl-needle {
			height: 1.65rem;
		}

		.tl-arms {
			gap: 0.45rem;
		}

		.tl-arm {
			gap: 0.4rem;
			min-height: 4.4rem;
			padding: 0.4rem 0.4rem;
			border-radius: 0.85rem;
		}

		.tl-arm .rs-swatch {
			width: 2.1rem;
			height: 2.1rem;
			border-radius: 0.65rem;
		}

		.tl-arm .rs-opt-label {
			font-size: 1rem;
		}

		.rs-win-cue {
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
		.proto-shell :global(.batch-scene-art *),
		.rs-pip,
		.tt-lamp,
		.tt-plant i,
		.sb-sun,
		.sb-cloud,
		.sb-bunting i,
		.sb-leaf,
		.tl-spot,
		.tl-curtain,
		.tl-star,
		.tt-bunny.hop,
		.sb-bunny.hop,
		.tl-bunny.hop,
		.rs-option.good,
		.rs-option.wrong,
		.rs-tick,
		.rs-burst,
		.rs-spark,
		.rs-win-art,
		.rs-win-cue :global(svg) {
			animation: none !important;
		}

		.rs-burst {
			display: none !important;
		}

		.rs-option.good,
		.rs-option.wrong,
		.tt-bunny.hop,
		.sb-bunny.hop,
		.tl-bunny.hop {
			transform: none !important;
		}
	}
</style>
