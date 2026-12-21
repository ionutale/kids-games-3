<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Left or right redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared LeftRightArt,
	 * FruitArt (apple + watermelon stickers), BunnyFace (face.happy) and Confetti:
	 *   A Meadow path fork (mf-) — sunny meadow, signpost cue, two stone paths.
	 *   B Market crate sort (mk-) — market stall, stall sign cue, two wooden crates.
	 *   C Moonlit rocket launch (rk-) — night sky, rocket screen cue, two launch pads.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_CUES,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		SIDE_ARROW,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		demoBoardSummary,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/left-right-prototype.js';
	import { LEFT_RIGHT_ROUNDS, type SideId } from '#lib/left-right.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import LeftRightArt from '#lib/components/LeftRightArt.svelte';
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
	const STARS = Array.from({ length: 8 }, (_, i) => i);
	const BUNTING = Array.from({ length: 7 }, (_, i) => i);
	const VALANCE = Array.from({ length: 8 }, (_, i) => i);

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/left-right', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<SideId | null>(null);
	let wrongSide = $state<SideId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');

	function labelFor(side: SideId): string {
		return side === 'left' ? m.lr_left() : m.lr_right();
	}

	const promptText = $derived(m.lr_prompt());
	const hintText = $derived(m.lr_hint());
	const helperText = $derived(
		correct ? active.helperGood : wrongActive ? active.helperWrong : active.helperIdle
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
		wrongSide = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(side: SideId): void {
		if (!alive || done || feedback !== null) return;
		if (side === current.answer) {
			picked = side;
			wrongSide = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongSide = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			picked = side;
			wrongSide = side;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongSide = null;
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

	// ── State panel ─────────────────────────────────────────────────────────
	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done
			? '—'
			: `${m.lr_prompt()} · ${current.cue} ${SIDE_ARROW[current.side]}${current.subtle ? ' · subtle' : ''}`,
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice: done
			? '—'
			: correct && picked
				? `Picked ${labelFor(picked)} ✓`
				: wrongActive && picked
					? `Picked ${labelFor(picked)} · not ${labelFor(current.answer)}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="lr-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="lr-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet answerRow(prefix: 'mf' | 'mk' | 'rk')}
	<div class="lr-answers {prefix}-answers" role="group" aria-label={promptText}>
		{#each current.options as option, index (option)}
			{@const chosen = correct && picked === option}
			{@const missed = wrongActive && wrongSide === option}
			<button
				type="button"
				class="lr-answer {prefix}-answer"
				class:good={chosen}
				class:wrong={missed}
				data-side={option}
				data-option-index={index}
				aria-label={labelFor(option)}
				disabled={feedback !== null}
				onclick={() => answer(option)}
			>
				{#if prefix === 'mk'}
					<span class="mk-crate-dots" aria-hidden="true"><i></i><i></i><i></i></span>
				{/if}
				<span class="lr-answer-icon" aria-hidden="true">{SIDE_ARROW[option]}</span>
				<span class="lr-answer-label">{labelFor(option)}</span>
				{#if chosen}
					{@render sparks(`${prefix}-burst`)}
				{/if}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done lr-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="lr-win-art" aria-hidden="true">
			<span class="lr-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="lr-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="lr-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Left or right redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Left or right — mechanics</h1>
		<p>
			Learning goal: <strong>{m.lr_desc()}</strong> Existing shape: a shared
			<code>LeftRightArt</code> cue (arrow or side, left or right, optional <code>subtle</code>)
			with the localized prompt <code>lr_prompt</code>
			(<strong class="proto-prompt">“{m.lr_prompt()}”</strong>), labels <code>lr_left</code> /
			<code>lr_right</code>
			(<strong class="proto-labels">“{labelFor('left')}” / “{labelFor('right')}”</strong>) and hint
			<code>lr_hint</code>
			(<strong class="proto-hint">“{m.lr_hint()}”</strong>). <code>LEFT_RIGHT_LEVELS</code> opens
			arrow cues on levels 1–2, side cues on 3–4, both from 5 and <code>subtle</code> cues from 8;
			<code>pickRounds</code> deals <code>LEFT_RIGHT_ROUNDS</code> ({LEFT_RIGHT_ROUNDS}) rounds per
			level with shuffled cue order, side order and option order. This round prototypes three
			genuinely different mechanics over the same four demo boards mirroring the level ladder
			(levels 1, 4, 7, 10), each round dealt by <code>pickRounds</code> with a seeded RNG and
			validated against
			<code>LEFT_RIGHT_LEVELS</code>/<code>pickRounds</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{demoBoardSummary(b)}{/each}.
			<strong>A Meadow path fork</strong>
			— a sunny meadow with sky, sun, clouds, hills, grass, flowers, butterflies, a wooden signpost and
			the shared Bunny as guide; the cue sits on the signpost and two big paths wait left and right. Tap
			the matching path: honey ring, hop, 6 sparks, localized label, and Bunny hops.
			<strong>B Market crate sort</strong>
			— a sunny market stall with a striped awning, scallops, bunting, posts, crates and the shared Bunny
			as shopkeeper; the cue sits on the stall sign above a wooden counter holding two painted crates.
			Tap the matching crate: honey glow, crate hop, 6 sparks and Bunny hops.
			<strong>C Moonlit rocket launch</strong>
			— a starry night sky with moon, twinkling stars, clouds, dark hills, a little rocket with the cue
			on its screen and the shared Bunny as astronaut; two glowing launch pads wait left and right. Tap
			the matching pad: honey glow, pad hop, 6 sparks and Bunny hops. Every right answer gives localized
			<code>correctTap</code>
			“{m.correctTap()}” (<code>.feedback.good</code>),
			<code>playSfx('correct')</code>, 6 sparks, and a 1040 ms honey-pip hold (the pip fills after
			140 ms and the hold pip waits empty at tap until the hold ends, then the board advances);
			every wrong answer gives localized <code>tryAgain</code> “{m.tryAgain()}” (<code>
				.feedback.retry
			</code>) with a coral wobble, <code>playSfx('wrong')</code> and a 900 ms lock on the options
			(no fail state, misses counted). The 4th-board win card shows <code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon <code>FruitArt</code> stickers in
			a dashed frame, 3 stars and Play again. Shared art only: <code>LeftRightArt</code>,
			<code>FruitArt</code>, <code>BunnyFace</code> (<code>face.happy</code>) and
			<code>Confetti</code>
			— existing shared components and art keys, no new art keys or messages in this mechanics round.
			Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Left or right mechanics">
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
				<h2 class="proto-title">{m.lr_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips lr-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip lr-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="lr-prompt">{promptText}</p>
				<p class="lr-hint">{hintText}</p>
				<p class="lr-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Meadow path fork ────────────────────────────────────── -->
				<div
					class="lr-stage mf-stage"
					data-variant={iteration}
					data-mechanic={iteration}
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-cue={current.cue}
					data-side={current.side}
					data-answer={current.answer}
					data-subtle={String(current.subtle)}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="mf-scene" aria-hidden="true">
							<span class="mf-sun"></span>
							<span class="mf-cloud mf-cloud-1"></span>
							<span class="mf-cloud mf-cloud-2"></span>
							<span class="mf-hill mf-hill-1"></span>
							<span class="mf-hill mf-hill-2"></span>
							<span class="mf-grass"></span>
							<span class="mf-butterfly mf-butterfly-1"></span>
							<span class="mf-butterfly mf-butterfly-2"></span>
						</div>
						<div class="mf-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="mf-signpost">
							<div class="lr-cue-card mf-cue-card" aria-hidden="true">
								<LeftRightArt side={current.side} cue={current.cue} subtle={current.subtle} />
							</div>
							<span class="mf-sign-post" aria-hidden="true"></span>
						</div>
						<div class="mf-paths">
							{@render answerRow('mf')}
						</div>
						<span class="mf-flower mf-flower-1" aria-hidden="true"></span>
						<span class="mf-flower mf-flower-2" aria-hidden="true"></span>
						<span class="mf-flower mf-flower-3" aria-hidden="true"></span>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Market crate sort ──────────────────────────────────── -->
				<div
					class="lr-stage mk-stage"
					data-variant={iteration}
					data-mechanic={iteration}
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-cue={current.cue}
					data-side={current.side}
					data-answer={current.answer}
					data-subtle={String(current.subtle)}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="mk-awning" aria-hidden="true">
							<span class="mk-awning-top"></span>
							<span class="mk-scallops">
								{#each VALANCE as scallop (scallop)}
									<i></i>
								{/each}
							</span>
						</div>
						<div class="mk-bunting" aria-hidden="true">
							{#each BUNTING as flag (flag)}
								<i></i>
							{/each}
						</div>
						<span class="mk-post mk-post-l" aria-hidden="true"></span>
						<span class="mk-post mk-post-r" aria-hidden="true"></span>
						<span class="mk-sun" aria-hidden="true"></span>
						<div class="mk-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="mk-sign">
							<span class="mk-sign-roof" aria-hidden="true"></span>
							<div class="lr-cue-card mk-cue-card" aria-hidden="true">
								<LeftRightArt side={current.side} cue={current.cue} subtle={current.subtle} />
							</div>
							<span class="mk-sign-leg mk-sign-leg-l" aria-hidden="true"></span>
							<span class="mk-sign-leg mk-sign-leg-r" aria-hidden="true"></span>
						</div>
						<div class="mk-counter">
							<span class="mk-counter-top" aria-hidden="true"></span>
							<div class="mk-crates">
								{@render answerRow('mk')}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Moonlit rocket launch ─────────────────────────────── -->
				<div
					class="lr-stage rk-stage"
					data-variant={iteration}
					data-mechanic={iteration}
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-cue={current.cue}
					data-side={current.side}
					data-answer={current.answer}
					data-subtle={String(current.subtle)}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="rk-sky" aria-hidden="true">
							{#each STARS as star (star)}
								<i class="rk-star"></i>
							{/each}
							<span class="rk-moon"></span>
							<span class="rk-cloud rk-cloud-1"></span>
							<span class="rk-cloud rk-cloud-2"></span>
							<span class="rk-hill rk-hill-1"></span>
							<span class="rk-hill rk-hill-2"></span>
						</div>
						<div class="rk-top">
							<div class="rk-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="rk-rocket">
								<span class="rk-fin rk-fin-l" aria-hidden="true"></span>
								<span class="rk-fin rk-fin-r" aria-hidden="true"></span>
								<div class="rk-body">
									<span class="rk-window" aria-hidden="true"></span>
									<div class="lr-cue-card rk-screen" aria-hidden="true">
										<LeftRightArt side={current.side} cue={current.cue} subtle={current.subtle} />
									</div>
								</div>
								<span class="rk-flame" aria-hidden="true"></span>
							</div>
						</div>
						<div class="rk-pads">
							{@render answerRow('rk')}
						</div>
						<div class="rk-ground" aria-hidden="true"></div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback lr-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Left or right">
		<h2>
			Shared art reused
			<small>
				<code>LeftRightArt</code> arrow / side cues (plus <code>subtle</code>),
				<code>FruitArt</code>
				apple + watermelon on the win card, <code>BunnyFace</code>
				(<code>face.happy</code>) as guide and <code>Confetti</code> — no new art keys or messages in
				this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_CUES as cue (cue.id)}
				<figure class="cue-item" data-art={cue.id}>
					<span class="cue-art">
						<LeftRightArt side={cue.side} cue={cue.cue} subtle={cue.subtle} />
					</span>
					<figcaption>
						<code>LeftRightArt {cue.label}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-art="fruit-apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="fruit-watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" i={2} /></span>
				<figcaption>
					<code>fruit.watermelon</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="bunny-happy">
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

	.proto-banner .proto-prompt,
	.proto-banner .proto-labels,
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

	.lr-pips {
		margin: 0.45rem 0 0.3rem;
	}

	.lr-pips .lr-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.lr-pips .lr-pip.full {
		transform: scale(1.12);
	}

	.lr-prompt {
		margin: 0.5rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.lr-hint {
		margin: 0.25rem auto 0;
		max-width: 34rem;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.lr-helper {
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

	.lr-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.lr-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared left-or-right mechanics ───────────────────────────────────── */
	.lr-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.lr-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.lr-answers {
		position: relative;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: clamp(0.6rem, 2vw, 0.95rem);
		align-items: stretch;
		max-width: 26rem;
		margin: 0 auto;
	}

	.lr-answer {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		width: 100%;
		min-height: 3.5rem;
		padding: 0.6rem 0.7rem;
		border: none;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			border-color 180ms ease;
		animation: lr-btn-bob 2.6s ease-in-out infinite;
	}

	.lr-answer:nth-child(2n) {
		animation-delay: 0.45s;
	}

	.lr-answer:disabled {
		cursor: default;
	}

	.lr-answer-icon {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.85);
		color: #b4651a;
		font-size: 1.2rem;
		font-weight: 800;
		line-height: 1;
	}

	.lr-answer-label {
		font-size: 1.2rem;
		font-weight: 800;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}

	.lr-answer.good {
		z-index: 5;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: lr-opt-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.lr-answer.wrong {
		z-index: 5;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: lr-wobble 420ms ease-in-out 1;
	}

	.lr-answer.good .lr-answer-icon {
		background: #f5a623;
		color: #ffffff;
	}

	.lr-answer.wrong .lr-answer-icon {
		background: #e4574f;
		color: #ffffff;
	}

	@keyframes lr-btn-bob {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-3px);
		}
	}

	@keyframes lr-opt-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.55rem) scale(1.05) rotate(-2deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.02);
		}
	}

	@keyframes lr-wobble {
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

	.lr-cue-card {
		position: relative;
		width: 6rem;
		height: 6rem;
		pointer-events: none;
	}

	.lr-cue-card :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.lr-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.lr-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: lr-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.lr-spark:nth-child(2n) {
		background: #ffd166;
	}

	.lr-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes lr-spark-fly {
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

	.lr-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.mf-bunny,
	.mk-bunny,
	.rk-bunny {
		position: absolute;
		z-index: 3;
	}

	.mf-bunny :global(svg),
	.mk-bunny :global(svg),
	.rk-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mf-bunny.hop,
	.mk-bunny.hop,
	.rk-bunny.hop {
		animation: lr-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes lr-bunny-hop {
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
	@keyframes lr-sun-pulse {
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

	@keyframes lr-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes lr-butterfly-flutter {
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

	@keyframes lr-bunting-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes lr-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.82);
		}
		50% {
			opacity: 1;
			transform: scale(1.12);
		}
	}

	@keyframes lr-moon-glow {
		0%,
		100% {
			box-shadow: 0 0 1.4rem rgba(255, 240, 180, 0.45);
		}
		50% {
			box-shadow: 0 0 2.4rem rgba(255, 240, 180, 0.75);
		}
	}

	@keyframes lr-rocket-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-1.5deg);
		}
		50% {
			transform: translateY(-0.35rem) rotate(1.5deg);
		}
	}

	@keyframes lr-flame-flicker {
		0%,
		100% {
			transform: scaleY(1) scaleX(1);
			opacity: 0.92;
		}
		50% {
			transform: scaleY(1.22) scaleX(0.88);
			opacity: 1;
		}
	}

	/* ── A — Meadow path fork (mf-) ────────────────────────────────────────── */
	.mf-stage {
		background: linear-gradient(
			180deg,
			#a9d8fb 0%,
			#dcf1ff 20%,
			#c9ecff 32%,
			#b7e3a0 50%,
			#93cb73 74%,
			#7dba5e 100%
		);
		padding: 0.4rem 0.6rem 0.85rem;
		min-height: 15.5rem;
	}

	.mf-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.mf-sun {
		position: absolute;
		top: 0.65rem;
		right: 22%;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: lr-sun-pulse 3.6s ease-in-out infinite;
	}

	.mf-cloud {
		position: absolute;
		width: 4rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.2rem 0.34rem 0 -0.2rem #ffffff,
			-1rem 0.34rem 0 -0.3rem #ffffff;
		animation: lr-cloud-drift 11s ease-in-out infinite alternate;
	}

	.mf-cloud-1 {
		top: 1.2rem;
		left: 20%;
	}

	.mf-cloud-2 {
		top: 2.5rem;
		left: 46%;
		width: 2.9rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.mf-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.mf-hill-1 {
		top: 5.7rem;
		left: -8%;
		width: 62%;
		height: 4rem;
		background: #b4dd8c;
	}

	.mf-hill-2 {
		top: 5.3rem;
		right: -10%;
		width: 68%;
		height: 4.4rem;
		background: #9fd175;
	}

	.mf-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 8.9rem;
		bottom: 0;
		background: linear-gradient(#8ac66a, #6fae54);
	}

	.mf-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: lr-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.mf-butterfly-1 {
		top: 1.9rem;
		left: 40%;
	}

	.mf-butterfly-2 {
		top: 3.1rem;
		left: 62%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.mf-butterfly::before,
	.mf-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.mf-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.mf-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.mf-flower {
		position: absolute;
		z-index: 4;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.44rem 0 0 -0.13rem #ffffff,
			-0.44rem 0 0 -0.13rem #ffffff,
			0 0.44rem 0 -0.13rem #ffffff,
			0 -0.44rem 0 -0.13rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}

	.mf-flower-1 {
		left: 0.6rem;
		bottom: 0.45rem;
	}

	.mf-flower-2 {
		right: 0.7rem;
		bottom: 0.5rem;
	}

	.mf-flower-3 {
		top: 8.4rem;
		right: 24%;
	}

	.mf-bunny {
		top: 0.95rem;
		left: 1.15rem;
		width: 4.4rem;
		height: 4.4rem;
	}

	.mf-signpost {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: fit-content;
		margin: 4.55rem auto 0;
	}

	.mf-signpost .mf-cue-card {
		width: 5.9rem;
		height: 5.9rem;
		padding: 0.16rem;
		border-radius: 1.1rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow:
			0 0.28rem 0.5rem rgba(80, 45, 15, 0.28),
			inset 0 0.14rem 0 rgba(255, 240, 215, 0.5);
	}

	.mf-sign-post {
		display: block;
		width: 0.62rem;
		height: 1.35rem;
		border-radius: 0 0 0.25rem 0.25rem;
		background: linear-gradient(90deg, #c58a4d, #9a6a3a);
		box-shadow: 0 0.15rem 0.3rem rgba(80, 45, 15, 0.25);
	}

	.mf-paths {
		position: relative;
		z-index: 4;
		margin-top: 0.55rem;
		padding: 0 0.35rem;
	}

	.mf-answer {
		border-radius: 999px;
		border: 2px solid #f1dcb9;
		background:
			linear-gradient(90deg, transparent 0 46%, #f3e2c4 46% 54%, transparent 54% 100%),
			linear-gradient(180deg, #fffaf0, #f4e2c2);
		box-shadow:
			0 0.28rem 0 #c9a878,
			0 0.45rem 0.7rem rgba(80, 50, 20, 0.22);
	}

	/* ── B — Market crate sort (mk-) ───────────────────────────────────────── */
	.mk-stage {
		background: linear-gradient(180deg, #d4ecff 0%, #eef7ff 18%, #fff3dd 42%, #ffe8c4 100%);
		padding: 5.2rem 0.6rem 0.95rem;
		min-height: 21rem;
	}

	.mk-awning {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 3.05rem;
		z-index: 4;
		pointer-events: none;
	}

	.mk-awning-top {
		display: block;
		height: 2.15rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 2.1rem, #fff7ec 2.1rem 4.2rem);
		border-bottom: 0.16rem solid rgba(140, 60, 30, 0.18);
		box-shadow: 0 0.25rem 0.5rem rgba(80, 40, 20, 0.14);
	}

	.mk-scallops {
		display: flex;
		height: 0.9rem;
	}

	.mk-scallops i {
		flex: 1;
		height: 0.9rem;
		border-radius: 0 0 999px 999px;
		background: #e4574f;
		box-shadow: 0 0.12rem 0.2rem rgba(80, 40, 20, 0.12);
	}

	.mk-scallops i:nth-child(2n) {
		background: #fff7ec;
	}

	.mk-bunting {
		position: absolute;
		top: 3.05rem;
		left: 3%;
		right: 3%;
		display: flex;
		justify-content: space-between;
		z-index: 5;
		pointer-events: none;
	}

	.mk-bunting::before {
		content: '';
		position: absolute;
		left: -1%;
		right: -1%;
		top: -0.1rem;
		height: 2px;
		background: #b98a5a;
	}

	.mk-bunting i {
		position: relative;
		width: 1.05rem;
		height: 1.15rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: 50% 0;
		animation: lr-bunting-sway 2.8s ease-in-out infinite;
	}

	.mk-bunting i:nth-child(2n) {
		background: #5aa9e6;
		animation-delay: -0.5s;
	}

	.mk-bunting i:nth-child(3n) {
		background: #6aa84f;
		animation-delay: -1.1s;
	}

	.mk-bunting i:nth-child(4n) {
		background: #9b7ed9;
		animation-delay: -1.7s;
	}

	.mk-post {
		position: absolute;
		top: 3rem;
		bottom: 0;
		width: 0.62rem;
		z-index: 2;
		background: linear-gradient(90deg, #c58a4d, #a86d34);
		border-radius: 0 0 0.3rem 0.3rem;
	}

	.mk-post-l {
		left: 0.7rem;
	}

	.mk-post-r {
		right: 0.7rem;
	}

	.mk-sun {
		position: absolute;
		top: 3.45rem;
		right: 24%;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.2rem rgba(255, 210, 74, 0.7);
		z-index: 1;
		animation: lr-sun-pulse 3.6s ease-in-out infinite;
	}

	.mk-bunny {
		top: 4.75rem;
		left: 1.65rem;
		width: 3.9rem;
		height: 3.9rem;
	}

	.mk-crate-dots {
		position: absolute;
		top: 0.18rem;
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		gap: 0.16rem;
		pointer-events: none;
	}

	.mk-crate-dots i {
		display: block;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffd9a0, #f5a623 65%, #d98a1f);
	}

	.mk-crate-dots i:nth-child(2) {
		background: radial-gradient(circle at 35% 30%, #ffd0d0, #e4574f 65%, #b93a34);
	}

	.mk-crate-dots i:nth-child(3) {
		background: radial-gradient(circle at 35% 30%, #d7f0c4, #6aa84f 65%, #4c7d38);
	}

	.mk-sign {
		position: relative;
		z-index: 4;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: fit-content;
		margin: 0 auto;
		padding-top: 0.25rem;
	}

	.mk-sign-roof {
		position: absolute;
		top: -0.15rem;
		left: 50%;
		width: 9rem;
		height: 0.7rem;
		transform: translateX(-50%);
		border-radius: 999px 999px 0.3rem 0.3rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.8rem, #fff7ec 0.8rem 1.6rem);
		border: 2px solid #c9a878;
		border-bottom: none;
		box-shadow: 0 0.18rem 0.35rem rgba(80, 45, 15, 0.18);
	}

	.mk-sign .mk-cue-card {
		margin-top: 0.42rem;
		width: 5.6rem;
		height: 5.6rem;
		padding: 0.16rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #e2b376, #c98f4d);
		border: 2px solid #a86d34;
		box-shadow:
			0 0.22rem 0.4rem rgba(80, 45, 15, 0.22),
			inset 0 0.12rem 0 rgba(255, 240, 215, 0.45);
	}

	.mk-sign-leg {
		position: absolute;
		top: 4.9rem;
		width: 0.42rem;
		height: 2.1rem;
		background: linear-gradient(90deg, #cf9552, #9a6a3a);
		border-radius: 0.2rem;
		z-index: -1;
	}

	.mk-sign-leg-l {
		left: 1.15rem;
		transform: rotate(7deg);
	}

	.mk-sign-leg-r {
		right: 1.15rem;
		transform: rotate(-7deg);
	}

	.mk-counter {
		position: relative;
		z-index: 3;
		max-width: 35rem;
		margin: 0.55rem auto 0;
		padding: 0.75rem 0.7rem 1.15rem;
		border-radius: 0.85rem 0.85rem 1rem 1rem;
		background: linear-gradient(180deg, #d9a363, #b97c42 34%, #a56a34 100%);
		box-shadow:
			0 0.45rem 0 #8a5726,
			0 0.7rem 1rem rgba(80, 45, 15, 0.22);
	}

	.mk-counter-top {
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		top: 0.2rem;
		height: 0.4rem;
		border-radius: 999px;
		background: rgba(255, 238, 210, 0.42);
		pointer-events: none;
	}

	.mk-counter::after {
		content: '';
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		bottom: 0.34rem;
		height: 0.45rem;
		border-radius: 999px;
		background: rgba(90, 52, 20, 0.28);
	}

	.mk-crates {
		position: relative;
	}

	.mk-answer {
		flex-direction: column;
		gap: 0.15rem;
		padding: 0.72rem 0.45rem 0.5rem;
		min-height: 4.7rem;
		border-radius: 0.55rem 0.55rem 0.7rem 0.7rem;
		border: 2px solid #a86d34;
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.22) 0 3px, transparent 3px 8px),
			linear-gradient(180deg, #f6dfbc 0%, #e5b87d 46%, #c88d4c 100%);
		box-shadow:
			inset 0 0.2rem 0.35rem rgba(255, 244, 225, 0.6),
			0 0.28rem 0.45rem rgba(50, 25, 8, 0.3);
	}

	.mk-answer .lr-answer-icon {
		position: absolute;
		left: 0.4rem;
		top: 0.42rem;
		width: 1.7rem;
		height: 1.7rem;
		font-size: 1rem;
		background: #fff7e6;
		border: 1px solid #d9b27a;
	}

	.mk-answer .lr-answer-label {
		padding: 0.1rem 0.5rem;
		border-radius: 0.45rem;
		background: #fff7e6;
		border: 1px solid #d9b27a;
		color: #7a3f12;
		font-size: 1.08rem;
	}

	/* ── C — Moonlit rocket launch (rk-) ───────────────────────────────────── */
	.rk-stage {
		background: linear-gradient(180deg, #141a3d 0%, #1d2554 34%, #2b3270 62%, #3a3f86 100%);
		padding: 0.5rem 0.6rem 0.95rem;
		min-height: 21rem;
	}

	.rk-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.rk-star {
		position: absolute;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: #fff6d8;
		box-shadow: 0 0 0.4rem rgba(255, 246, 216, 0.8);
		animation: lr-twinkle 2.6s ease-in-out infinite;
	}

	.rk-star:nth-child(1) {
		top: 0.8rem;
		left: 8%;
	}

	.rk-star:nth-child(2) {
		top: 1.9rem;
		left: 22%;
		animation-delay: -0.7s;
	}

	.rk-star:nth-child(3) {
		top: 0.7rem;
		left: 38%;
		animation-delay: -1.2s;
	}

	.rk-star:nth-child(4) {
		top: 2.6rem;
		left: 52%;
		animation-delay: -1.8s;
	}

	.rk-star:nth-child(5) {
		top: 1.1rem;
		left: 68%;
		animation-delay: -0.3s;
	}

	.rk-star:nth-child(6) {
		top: 3rem;
		left: 84%;
		animation-delay: -2.1s;
	}

	.rk-star:nth-child(7) {
		top: 4.6rem;
		left: 11%;
		animation-delay: -1.5s;
	}

	.rk-star:nth-child(8) {
		top: 5.2rem;
		left: 90%;
		animation-delay: -0.9s;
	}

	.rk-moon {
		position: absolute;
		top: 0.85rem;
		right: 1.35rem;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background:
			radial-gradient(circle at 32% 34%, rgba(214, 206, 176, 0.55) 0 0.32rem, transparent 0.36rem),
			radial-gradient(circle at 66% 62%, rgba(214, 206, 176, 0.5) 0 0.24rem, transparent 0.28rem),
			radial-gradient(circle at 44% 38%, #fff8d9, #ffe9a3 62%, #eecf7c);
		animation: lr-moon-glow 4.2s ease-in-out infinite;
	}

	.rk-cloud {
		position: absolute;
		width: 3.4rem;
		height: 0.92rem;
		border-radius: 999px;
		background: rgba(190, 205, 255, 0.28);
		box-shadow:
			1rem 0.28rem 0 -0.2rem rgba(190, 205, 255, 0.28),
			-0.9rem 0.28rem 0 -0.28rem rgba(190, 205, 255, 0.28);
		animation: lr-cloud-drift 13s ease-in-out infinite alternate;
	}

	.rk-cloud-1 {
		top: 4.2rem;
		left: 16%;
	}

	.rk-cloud-2 {
		top: 6.1rem;
		right: 18%;
		width: 2.6rem;
		height: 0.75rem;
		animation-direction: alternate-reverse;
	}

	.rk-hill {
		position: absolute;
		bottom: 0;
		border-radius: 50% 50% 0 0;
	}

	.rk-hill-1 {
		left: -12%;
		width: 64%;
		height: 5.2rem;
		background: #232a5c;
	}

	.rk-hill-2 {
		right: -14%;
		width: 70%;
		height: 6rem;
		background: #2b3470;
	}

	.rk-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.3rem;
		z-index: 2;
		background: linear-gradient(180deg, #2a3268, #1b2148);
		pointer-events: none;
	}

	.rk-top {
		position: relative;
		z-index: 3;
		height: 8.2rem;
		padding-top: 0.45rem;
	}

	.rk-rocket {
		position: relative;
		width: 7.4rem;
		margin: 0 auto;
		animation: lr-rocket-bob 3.4s ease-in-out infinite;
	}

	.rk-body {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.16rem;
		padding: 0.5rem 0.6rem 0.55rem;
		border-radius: 50% 50% 22% 22% / 42% 42% 16% 16%;
		border: 2px solid #b9c6ea;
		background: linear-gradient(180deg, #fdfefe 0%, #dfe6f7 55%, #b8c4e6 100%);
		box-shadow:
			inset 0 0.2rem 0.35rem rgba(255, 255, 255, 0.85),
			0 0.35rem 0.7rem rgba(8, 12, 40, 0.4);
	}

	.rk-window {
		display: block;
		width: 1.65rem;
		height: 1.65rem;
		border-radius: 50%;
		border: 0.18rem solid #9aa9d8;
		background: radial-gradient(circle at 35% 30%, #bfe6ff, #5aa9e6 62%, #3d7fbd);
		box-shadow: inset 0 0.12rem 0.25rem rgba(10, 30, 70, 0.35);
	}

	.rk-screen {
		width: 3.35rem;
		height: 3.35rem;
		border-radius: 0.65rem;
		box-shadow: 0 0 0 0.14rem #9aa9d8;
	}

	.rk-fin {
		position: absolute;
		bottom: 0.25rem;
		width: 1.5rem;
		height: 2.2rem;
		background: linear-gradient(180deg, #e4574f, #b93a34);
		z-index: -1;
	}

	.rk-fin-l {
		left: -0.75rem;
		border-radius: 0.7rem 0 0 1.2rem;
		transform: skewY(-10deg);
	}

	.rk-fin-r {
		right: -0.75rem;
		border-radius: 0 0.7rem 1.2rem 0;
		transform: skewY(10deg);
	}

	.rk-flame {
		position: absolute;
		left: 50%;
		top: 100%;
		width: 1.5rem;
		height: 1.35rem;
		margin-left: -0.75rem;
		margin-top: -0.05rem;
		clip-path: polygon(50% 100%, 0 0, 50% 22%, 100% 0);
		background: linear-gradient(180deg, #ffd166, #f5a623 55%, #e4574f);
		transform-origin: 50% 0;
		animation: lr-flame-flicker 0.9s ease-in-out infinite;
		z-index: -1;
	}

	.rk-bunny {
		top: 0.35rem;
		right: calc(50% + 4.4rem);
		width: 3.9rem;
		height: 3.9rem;
	}

	.rk-pads {
		position: relative;
		z-index: 4;
		margin-top: 0.45rem;
		padding: 0 0.3rem;
	}

	.rk-answer {
		border-radius: 1.2rem;
		border: 2px solid #8fa4e8;
		background:
			radial-gradient(circle at 50% 0%, rgba(140, 170, 255, 0.45), transparent 60%),
			linear-gradient(180deg, #3d4890, #262d66);
		color: #f4f7ff;
		box-shadow:
			0 0 0 0.18rem rgba(140, 170, 255, 0.28),
			0 0.4rem 0.8rem rgba(5, 8, 30, 0.45);
	}

	.rk-answer .lr-answer-icon {
		background: #f4f7ff;
		color: #2b3270;
	}

	.rk-answer .lr-answer-label {
		color: #f4f7ff;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.lr-win-art {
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

	.lr-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.lr-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.lr-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.lr-win-stars span:nth-child(2) {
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

		.lr-prompt {
			font-size: 1.32rem;
		}

		.lr-helper {
			font-size: 0.84rem;
		}

		.lr-stage {
			border-radius: 1.15rem;
		}

		.lr-answer {
			min-height: 3.3rem;
			padding: 0.5rem 0.4rem;
			gap: 0.35rem;
		}

		.lr-answer-icon {
			width: 1.8rem;
			height: 1.8rem;
			font-size: 1.05rem;
		}

		.lr-answer-label {
			font-size: 1.02rem;
		}

		.lr-cue-card {
			width: 5rem;
			height: 5rem;
		}

		.mf-stage {
			padding: 0.3rem 0.45rem 0.7rem;
			min-height: 14.4rem;
		}

		.mf-sun {
			top: 0.55rem;
			right: 20%;
			width: 2.4rem;
			height: 2.4rem;
		}

		.mf-cloud-1 {
			top: 1rem;
			left: 24%;
			width: 3.1rem;
			height: 0.9rem;
		}

		.mf-cloud-2 {
			top: 2.1rem;
			left: 45%;
			width: 2.3rem;
			height: 0.7rem;
		}

		.mf-butterfly-1 {
			top: 1.7rem;
			left: 44%;
		}

		.mf-butterfly-2 {
			top: 2.7rem;
			left: 64%;
		}

		.mf-hill-1 {
			top: 5rem;
			height: 3.2rem;
		}

		.mf-hill-2 {
			top: 4.7rem;
			height: 3.5rem;
		}

		.mf-grass {
			top: 7.7rem;
		}

		.mf-bunny {
			top: 0.8rem;
			left: 0.55rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.mf-signpost {
			margin-top: 3.95rem;
		}

		.mf-signpost .mf-cue-card {
			width: 4.9rem;
			height: 4.9rem;
		}

		.mf-sign-post {
			height: 1rem;
		}

		.mf-flower,
		.rk-bloom {
			width: 0.68rem;
			height: 0.68rem;
			box-shadow:
				0.36rem 0 0 -0.11rem #ffffff,
				-0.36rem 0 0 -0.11rem #ffffff,
				0 0.36rem 0 -0.11rem #ffffff,
				0 -0.36rem 0 -0.11rem #ffffff;
		}

		.mf-flower-3 {
			top: 7.2rem;
			right: 26%;
		}

		.mk-stage {
			padding: 4.75rem 0.45rem 0.8rem;
			min-height: 20rem;
		}

		.mk-awning {
			height: 2.75rem;
		}

		.mk-awning-top {
			height: 1.95rem;
			background: repeating-linear-gradient(90deg, #e4574f 0 1.5rem, #fff7ec 1.5rem 3rem);
		}

		.mk-scallops {
			height: 0.8rem;
		}

		.mk-scallops i {
			height: 0.8rem;
		}

		.mk-bunting {
			top: 2.75rem;
			left: 6%;
			right: 6%;
		}

		.mk-bunting i {
			width: 0.8rem;
			height: 0.9rem;
		}

		.mk-post {
			top: 2.7rem;
			width: 0.5rem;
		}

		.mk-post-l {
			left: 0.45rem;
		}

		.mk-post-r {
			right: 0.45rem;
		}

		.mk-sun {
			top: 2.9rem;
			right: 24%;
			width: 1.6rem;
			height: 1.6rem;
		}

		.mk-bunny {
			top: 4.65rem;
			left: 0.85rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.mk-sign-roof {
			width: 7.6rem;
			height: 0.62rem;
		}

		.mk-sign .mk-cue-card {
			width: 4.7rem;
			height: 4.7rem;
		}

		.mk-sign-leg {
			top: 4.35rem;
			height: 1.9rem;
		}

		.mk-counter {
			margin-top: 0.55rem;
			padding: 0.65rem 0.45rem 1rem;
		}

		.mk-answer {
			min-height: 4.5rem;
			padding: 0.7rem 0.35rem 0.45rem;
		}

		.mk-answer .lr-answer-icon {
			left: 0.3rem;
			top: 0.38rem;
			width: 1.5rem;
			height: 1.5rem;
			font-size: 0.9rem;
		}

		.mk-answer .lr-answer-label {
			font-size: 0.98rem;
			padding: 0.08rem 0.4rem;
		}

		.rk-stage {
			padding: 0.35rem 0.45rem 0.75rem;
			min-height: 20rem;
		}

		.rk-moon {
			top: 0.7rem;
			right: 0.95rem;
			width: 2.4rem;
			height: 2.4rem;
		}

		.rk-top {
			height: 7.6rem;
		}

		.rk-rocket {
			width: 6.5rem;
		}

		.rk-screen {
			width: 2.95rem;
			height: 2.95rem;
		}

		.rk-window {
			width: 1.4rem;
			height: 1.4rem;
		}

		.rk-bunny {
			right: calc(50% + 3.85rem);
			top: 0.55rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.rk-cloud-1 {
			top: 4.4rem;
			left: 8%;
			width: 2.6rem;
		}

		.rk-cloud-2 {
			top: 5.9rem;
			right: 10%;
			width: 2.2rem;
		}

		.lr-win-cue {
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
		.proto-shell :global(.lr-cue),
		.mf-sun,
		.mf-cloud,
		.mf-butterfly,
		.mf-bunny.hop,
		.mk-sun,
		.mk-bunting i,
		.mk-bunny.hop,
		.rk-star,
		.rk-moon,
		.rk-cloud,
		.rk-rocket,
		.rk-flame,
		.rk-bunny.hop,
		.lr-answer,
		.lr-answer.good,
		.lr-answer.wrong,
		.lr-burst,
		.lr-spark,
		.lr-win-art,
		.lr-win-cue :global(svg) {
			animation: none !important;
		}

		.lr-burst {
			display: none !important;
		}

		.lr-answer.good,
		.lr-answer.wrong,
		.mf-bunny.hop,
		.mk-bunny.hop,
		.rk-bunny.hop {
			transform: none !important;
		}
	}
</style>
