<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — New or old redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared BatchSceneArt
	 * (game="new-old", the six existing scenes), BunnyFace (face.happy), FruitArt
	 * (apple + watermelon) and Confetti:
	 *   A Toy shop window (sw-) — price tags hanging under a shop display window.
	 *   B Conveyor sorting bins (cv-) — crates at the end of a rolling belt.
	 *   C Repair bench stamps (rb-) — ink stamps pressed onto an inspection card.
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
		type NewOldDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/new-old-prototype.js';
	import { NEW_OLD_ROUNDS, type NewOldId } from '#lib/new-old.js';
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
	const VALANCE = Array.from({ length: 8 }, (_, i) => i);
	const ROLLERS = Array.from({ length: 6 }, (_, i) => i);

	let ready = $state(false);
	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/new-old', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<NewOldId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');

	function labelFor(value: NewOldId): string {
		return value === 'new' ? m.newold_new() : m.newold_old();
	}

	const promptText = $derived(m.newold_prompt());
	const hintText = $derived(m.newold_hint());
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
		pips = Array.from({ length: TOTAL_HONEY_PIPS }, () => false);
		done = false;
		feedback = null;
		picked = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: NewOldId): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			picked = value;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			picked = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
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
			/* dev-only URL sync; ignore history failures */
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
			if (isPrototypeKey(variant) && variant !== iteration) {
				iteration = variant;
				start();
			}
		} catch {
			/* keep default variant A */
		}
		ready = true;
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: NewOldDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} / ${b.answer} / options ${b.options.join(',')}`;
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
	<span class="no-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="no-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done no-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="no-win-art" aria-hidden="true">
			<span class="no-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="no-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="no-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — New or old redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-ready={ready ? 'yes' : 'no'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>New or old — mechanics</h1>
		<p>
			Learning goal: <strong>{m.newold_desc()}</strong> Existing shape: a <code>BatchSceneArt</code>
			scene (<code>game="new-old"</code>), the localized prompt <code>newold_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>), hint <code>newold_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>) and two word buttons
			<code>newold_new</code>
			/
			<code>newold_old</code> (<strong>“{m.newold_new()}”</strong> /
			<strong>“{m.newold_old()}”</strong>). <code>NEW_OLD_LEVELS</code> sets the allowed
			<code>scenes</code> per level, <code>SCENE_ANSWER</code> maps each of the six scenes to new or
			old and <code>pickRounds</code> deals <code>NEW_OLD_ROUNDS</code> ({NEW_OLD_ROUNDS}) rounds
			with shuffled options. This round prototypes three genuinely different mechanics over the same
			four demo boards mirroring the level ladder (levels 1, 4, 7, 10) and validated against
			<code>NEW_OLD_LEVELS</code>/<code>getNewOldLevel</code>/<code>pickRounds</code>/<code>
				SCENE_ANSWER
			</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Toy shop window</strong>
			— a sunny toy shop with a striped awning, hanging sign, glass display window, pedestal, shelf blocks
			and Bunny as shopkeeper; the toy sits in the window. Tap the New or Old price tag hanging below
			the window: the chosen tag gets a honey ring, the toy hops, 6 sparks fly and Bunny hops.
			<strong>B Conveyor sorting bins</strong>
			— a sorting room with a rolling conveyor belt and rollers, a glowing lamp, spinning gears and Bunny
			as foreman; the toy rides the belt above two wooden crates. Tap the New or Old crate: the toy slides
			toward the crate, the chosen crate gets a honey ring, 6 sparks fly and Bunny hops.
			<strong>C Repair bench stamps</strong>
			— a cozy workbench with a pegboard, desk lamp, hanging tools, a taped inspection card and Bunny
			as inspector; the toy is mounted on the card. Tap the New or Old rubber stamp: the stamp presses
			down and leaves a honey ink label on the card, 6 sparks fly and Bunny hops. Every right answer gives
			localized <code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>),
			<code>playSfx('correct')</code>, 6 sparks, a 1040 ms honey-pip hold (the hold pip waits empty,
			then fills, and the board advances when the hold ends); every wrong answer gives localized
			<code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock on the
			options (no fail state, misses counted). The 4th-board win card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and Play
			again. Shared art only: <code>BatchSceneArt</code> (<code>game="new-old"</code>, the six
			existing scenes),
			<code>FruitArt</code> (apple + watermelon), <code>BunnyFace</code> (<code>face.happy</code>)
			and
			<code>Confetti</code> — existing shared components and art keys, no new art keys or messages in
			this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="New or old mechanics">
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
				<h2 class="proto-title">{m.newold_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips no-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip no-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="no-prompt">{promptText}</p>
				<p class="no-hint">{hintText}</p>
				<p class="no-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Toy shop window ──────────────────────────────────── -->
				<div
					class="no-stage sw-stage"
					data-variant={iteration}
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sw-scene" aria-hidden="true">
							<span class="sw-awning"></span>
							<span class="sw-scallops">
								{#each VALANCE as scallop (scallop)}
									<i></i>
								{/each}
							</span>
							<span class="sw-sign">
								<span class="sw-sign-face">{m.newold_new()} · {m.newold_old()}</span>
							</span>
						</div>
						<span class="sw-glint sw-glint-1" aria-hidden="true"></span>
						<span class="sw-glint sw-glint-2" aria-hidden="true"></span>
						<div class="sw-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="sw-window">
							<span class="sw-glass" aria-hidden="true"></span>
							<div class="sw-item" class:hop={correct}>
								<BatchSceneArt game="new-old" scene={current.scene} />
							</div>
							<span class="sw-pedestal" aria-hidden="true"></span>
						</div>
						<span class="sw-shelf" aria-hidden="true"></span>
						<span class="sw-block sw-block-1" aria-hidden="true"></span>
						<span class="sw-block sw-block-2" aria-hidden="true"></span>
						<div class="sw-tags" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								<button
									type="button"
									class="no-option sw-tag"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									data-option={option}
									data-index={index}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="sw-tag-string" aria-hidden="true"></span>
									<span class="sw-tag-hole" aria-hidden="true"></span>
									<span class="no-option-word sw-tag-word">{labelFor(option)}</span>
									{#if chosen}
										{@render sparks('sw-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Conveyor sorting bins ────────────────────────────── -->
				<div
					class="no-stage cv-stage"
					data-variant={iteration}
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="cv-scene" aria-hidden="true">
							<span class="cv-window"></span>
							<span class="cv-lamp"></span>
							<span class="cv-gear cv-gear-1"></span>
							<span class="cv-gear cv-gear-2"></span>
						</div>
						<div class="cv-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="cv-belt-wrap">
							<div
								class="cv-item"
								class:send-left={correct && picked === current.options[0]}
								class:send-right={correct && picked === current.options[1]}
							>
								<BatchSceneArt game="new-old" scene={current.scene} />
							</div>
							<span class="cv-chute cv-chute-l" aria-hidden="true"></span>
							<span class="cv-chute cv-chute-r" aria-hidden="true"></span>
							<span class="cv-belt" aria-hidden="true"><span class="cv-stripes"></span></span>
							<span class="cv-rollers" aria-hidden="true">
								{#each ROLLERS as roller (roller)}
									<i></i>
								{/each}
							</span>
						</div>
						<div class="cv-bins" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								<button
									type="button"
									class="no-option cv-bin"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									data-option={option}
									data-index={index}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="cv-bin-lid" aria-hidden="true"></span>
									<span class="no-option-word cv-bin-word">{labelFor(option)}</span>
									{#if chosen}
										<span class="cv-bin-check" aria-hidden="true">✓</span>
										{@render sparks('cv-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Repair bench stamps ──────────────────────────────── -->
				<div
					class="no-stage rb-stage"
					data-variant={iteration}
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="rb-scene" aria-hidden="true">
							<span class="rb-pegboard"></span>
							<span class="rb-tools"><i></i><i></i><i></i></span>
							<span class="rb-lamp">
								<span class="rb-lamp-arm"></span>
								<span class="rb-lamp-head"></span>
								<span class="rb-lamp-beam"></span>
							</span>
							<span class="rb-spark rb-spark-1"></span>
							<span class="rb-spark rb-spark-2"></span>
						</div>
						<div class="rb-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="rb-card" class:glow={correct}>
							<span class="rb-tape rb-tape-1" aria-hidden="true"></span>
							<span class="rb-tape rb-tape-2" aria-hidden="true"></span>
							<div class="rb-item">
								<BatchSceneArt game="new-old" scene={current.scene} />
							</div>
							{#if correct && picked !== null}
								<span class="rb-mark" data-mark={picked}>{labelFor(picked)}</span>
							{/if}
						</div>
						<div class="rb-stamps" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								<button
									type="button"
									class="no-option rb-stamp"
									class:good={chosen}
									class:press={chosen}
									class:wrong={wrongActive && picked === option}
									data-option={option}
									data-index={index}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="rb-stamp-handle" aria-hidden="true"></span>
									<span class="rb-stamp-base">
										<span class="no-option-word rb-stamp-word">{labelFor(option)}</span>
									</span>
									{#if chosen}
										{@render sparks('rb-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback no-feedback"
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

	<section class="proto-tray" aria-label="Shared art in New or old">
		<h2>
			Shared art reused
			<small>
				<code>BatchSceneArt</code> renders all six existing <code>new-old</code> scenes; the apple +
				watermelon <code>FruitArt</code> win card and <code>BunnyFace</code> (<code>
					face.happy
				</code>) are shared too — no new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SCENES as scene, index (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art"><BatchSceneArt game="new-old" {scene} /></span>
					<figcaption>
						<code>{sceneArtKey(scene)}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-art="fruit.apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="fruit.watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" i={2} /></span>
				<figcaption>
					<code>fruit.watermelon</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="face.happy">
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

	.no-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.no-pips .no-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.no-pips .no-pip.full {
		transform: scale(1.12);
	}

	.no-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.no-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.no-helper {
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

	.no-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.no-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared new-old mechanics ─────────────────────────────────────────── */
	.no-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.no-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.no-option {
		position: relative;
		color: inherit;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.no-option:disabled {
		cursor: default;
	}

	.no-option-word {
		position: relative;
		z-index: 2;
		font-weight: 800;
		line-height: 1.1;
		white-space: nowrap;
	}

	.no-option.good {
		z-index: 5;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: no-good-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.no-option.wrong {
		z-index: 5;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: no-wobble 420ms ease-in-out 1;
	}

	@keyframes no-good-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.03);
		}
	}

	@keyframes no-wobble {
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
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	.no-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.no-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: no-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.no-spark:nth-child(2n) {
		background: #ffd166;
	}

	.no-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes no-spark-fly {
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

	.no-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.sw-bunny,
	.cv-bunny,
	.rb-bunny {
		position: absolute;
		z-index: 4;
	}

	.sw-bunny :global(svg),
	.cv-bunny :global(svg),
	.rb-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sw-bunny.hop,
	.cv-bunny.hop,
	.rb-bunny.hop {
		animation: no-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes no-bunny-hop {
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

	@keyframes no-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: rotate(45deg) scale(0.75);
		}
		50% {
			opacity: 1;
			transform: rotate(45deg) scale(1.1);
		}
	}

	/* ── A — Toy shop window (sw-) ─────────────────────────────────────────── */
	.sw-stage {
		background: linear-gradient(180deg, #ffe9c4 0%, #fff3dd 36%, #ffe0b4 100%);
		padding: 0.35rem 0.6rem 0.85rem;
	}

	.sw-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.sw-awning {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 1.7rem;
		background: repeating-linear-gradient(90deg, #f5a623 0 1.9rem, #fff7ec 1.9rem 3.8rem);
		border-bottom: 0.14rem solid rgba(140, 90, 30, 0.16);
		box-shadow: 0 0.2rem 0.45rem rgba(120, 70, 20, 0.14);
	}

	.sw-scallops {
		position: absolute;
		top: 1.7rem;
		left: 0;
		right: 0;
		display: flex;
		height: 0.72rem;
	}

	.sw-scallops i {
		flex: 1;
		height: 0.72rem;
		border-radius: 0 0 999px 999px;
		background: #f5a623;
		box-shadow: 0 0.1rem 0.18rem rgba(120, 70, 20, 0.12);
	}

	.sw-scallops i:nth-child(2n) {
		background: #fff7ec;
	}

	.sw-sign {
		position: absolute;
		top: 2.55rem;
		right: 1.2rem;
		z-index: 3;
		padding: 0.22rem 0.58rem;
		border-radius: 0.45rem;
		border: 2px solid #d9a363;
		background: #fffaf0;
		box-shadow: 0 0.18rem 0 #b97c42;
		transform-origin: 50% -0.9rem;
		animation: no-sign-sway 3.2s ease-in-out infinite;
	}

	.sw-sign::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.95rem;
		width: 2px;
		height: 0.95rem;
		background: #b98a5a;
		transform: translateX(-50%);
	}

	.sw-sign-face {
		display: block;
		font-size: 0.6rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #8f5a1e;
		white-space: nowrap;
	}

	.sw-glint {
		position: absolute;
		z-index: 2;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 2px;
		background: #ffd166;
		box-shadow: 0 0 0.55rem #ffe08a;
		transform: rotate(45deg);
		animation: no-twinkle 2.4s ease-in-out infinite;
		pointer-events: none;
	}

	.sw-glint-1 {
		top: 3.4rem;
		left: 29%;
	}

	.sw-glint-2 {
		top: 4.4rem;
		right: 29%;
		animation-delay: -1.2s;
	}

	.sw-bunny {
		top: 2.25rem;
		left: 1.05rem;
		width: 4.1rem;
		height: 4.1rem;
	}

	.sw-window {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		max-width: 22rem;
		height: 10rem;
		margin: 3.55rem auto 0;
		border-radius: 1.2rem 1.2rem 0.9rem 0.9rem;
		border: 0.32rem solid #c98f4d;
		background: linear-gradient(180deg, #fffdf7, #ffeccd 70%, #ffdca8);
		box-shadow:
			inset 0 0 1rem rgba(255, 255, 255, 0.8),
			0 0.35rem 0 #a86d34,
			0 0.55rem 0.9rem rgba(90, 55, 20, 0.22);
	}

	.sw-glass {
		position: absolute;
		inset: 0;
		z-index: 1;
		border-radius: 0.9rem 0.9rem 0.6rem 0.6rem;
		background: linear-gradient(
			125deg,
			rgba(255, 255, 255, 0.55) 0 18%,
			transparent 18% 30%,
			rgba(255, 255, 255, 0.35) 30% 36%,
			transparent 36%
		);
		pointer-events: none;
	}

	.sw-item {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 8.4rem;
		height: 7.2rem;
		margin-bottom: 1.05rem;
		transform-origin: 50% 85%;
	}

	.sw-item :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.sw-item.hop {
		animation: no-item-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes no-item-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.65rem) scale(1.08) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
	}

	.sw-pedestal {
		position: absolute;
		left: 50%;
		bottom: 0;
		z-index: 2;
		width: 9.5rem;
		height: 1.3rem;
		transform: translateX(-50%);
		border-radius: 0.5rem 0.5rem 0.35rem 0.35rem;
		background: linear-gradient(180deg, #f6c27a, #d9934a);
		box-shadow: 0 0.18rem 0 #a86d34;
	}

	.sw-shelf {
		position: absolute;
		left: 0.9rem;
		right: 0.9rem;
		top: 13.55rem;
		z-index: 1;
		height: 0.42rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.16rem 0 #8a5726;
		pointer-events: none;
	}

	.sw-block {
		position: absolute;
		z-index: 1;
		width: 1rem;
		height: 1rem;
		border-radius: 0.25rem;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 20, 0.3);
		pointer-events: none;
	}

	.sw-block-1 {
		left: 1.6rem;
		top: 12.1rem;
		background: #e4574f;
	}

	.sw-block-2 {
		right: 1.7rem;
		top: 12.3rem;
		width: 0.8rem;
		height: 0.8rem;
		background: #5aa9e6;
	}

	.sw-tags {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem;
		max-width: 21rem;
		margin: 1.55rem auto 0;
		padding: 0 0.2rem;
	}

	.sw-tag {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 3.5rem;
		padding: 0.5rem 0.9rem 0.55rem 1.85rem;
		border-radius: 0.8rem 1.2rem 1.2rem 0.8rem;
		border: 2px solid #d9a363;
		background: linear-gradient(180deg, #fffaf0, #ffe8c4);
		color: #7a4a12;
		box-shadow:
			0 0.22rem 0 #b97c42,
			0 0.35rem 0.6rem rgba(120, 70, 20, 0.18);
	}

	.sw-tag-string {
		position: absolute;
		left: 0.95rem;
		top: -1.05rem;
		width: 2px;
		height: 1.05rem;
		background: #b98a5a;
		pointer-events: none;
	}

	.sw-tag-hole {
		position: absolute;
		left: 0.58rem;
		top: 50%;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #ffe1b3;
		box-shadow: inset 0 0.08rem 0.14rem rgba(120, 70, 20, 0.35);
		transform: translateY(-50%);
		pointer-events: none;
	}

	.sw-tag-word {
		font-size: 1.35rem;
	}

	.sw-tag.good {
		border-color: #f5a623;
		background: linear-gradient(180deg, #ffe9b5, #f5c25a);
		color: #6b3f0c;
		animation: no-tag-swing 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sw-tag.good .sw-tag-hole {
		background: #fff7e0;
	}

	.sw-burst {
		top: 44%;
	}

	@keyframes no-sign-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(4deg);
		}
	}

	@keyframes no-tag-swing {
		0% {
			transform: translateY(0) rotate(0deg) scale(1);
		}
		35% {
			transform: translateY(-0.45rem) rotate(-4deg) scale(1.05);
		}
		65% {
			transform: translateY(0.04rem) rotate(3deg) scale(1.01);
		}
		100% {
			transform: translateY(-0.12rem) rotate(-1deg) scale(1.03);
		}
	}

	/* ── B — Conveyor sorting bins (cv-) ───────────────────────────────────── */
	.cv-stage {
		background: linear-gradient(180deg, #d7e9f7 0%, #eaf4fb 34%, #f7ecd6 72%, #efd9b7 100%);
		padding: 0.4rem 0.6rem 0.9rem;
	}

	.cv-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.cv-window {
		position: absolute;
		top: 0.9rem;
		left: 30%;
		right: 30%;
		height: 2.3rem;
		border-radius: 0.8rem;
		border: 2px solid #b5cfe2;
		background: linear-gradient(180deg, #bfe0f7, #e8f5ff);
		box-shadow: inset 0 0.2rem 0.5rem rgba(255, 255, 255, 0.8);
	}

	.cv-lamp {
		position: absolute;
		top: 0.55rem;
		right: 1.4rem;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.7);
		z-index: 2;
		animation: no-lamp-pulse 3.4s ease-in-out infinite;
	}

	@keyframes no-lamp-pulse {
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

	.cv-gear {
		position: absolute;
		z-index: 2;
		border-radius: 50%;
		border: 0.2rem solid #8499ab;
		background: repeating-conic-gradient(#9fb3c4 0 18deg, #c7d6e2 18deg 36deg);
		box-shadow: inset 0 0 0.3rem rgba(60, 80, 100, 0.25);
		animation: no-gear-spin 9s linear infinite;
	}

	.cv-gear::before {
		content: '';
		position: absolute;
		inset: 32%;
		border-radius: 50%;
		border: 2px solid #8499ab;
		background: #eaf4fb;
	}

	.cv-gear-1 {
		top: 1rem;
		right: 5rem;
		width: 2.3rem;
		height: 2.3rem;
	}

	.cv-gear-2 {
		top: 2.65rem;
		right: 2.9rem;
		width: 1.5rem;
		height: 1.5rem;
		animation-direction: reverse;
		animation-duration: 12s;
	}

	@keyframes no-gear-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	.cv-bunny {
		top: 1.05rem;
		left: 1.25rem;
		width: 4rem;
		height: 4rem;
	}

	.cv-belt-wrap {
		position: relative;
		z-index: 3;
		height: 8.2rem;
	}

	.cv-item {
		position: absolute;
		left: 50%;
		bottom: 2.45rem;
		z-index: 4;
		display: grid;
		place-items: center;
		width: 7.6rem;
		height: 6.2rem;
		margin-left: -3.8rem;
		transform-origin: 50% 85%;
		filter: drop-shadow(0 0.3rem 0.35rem rgba(60, 80, 100, 0.25));
	}

	.cv-item :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.cv-item.send-left {
		animation: no-item-slide-left 780ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	.cv-item.send-right {
		animation: no-item-slide-right 780ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	@keyframes no-item-slide-left {
		0% {
			transform: translateX(0) rotate(0deg) scale(1);
		}
		40% {
			transform: translateX(-1.2rem) translateY(-0.35rem) rotate(-4deg) scale(1.05);
		}
		100% {
			transform: translateX(-2.5rem) translateY(0) rotate(-2deg) scale(1.02);
		}
	}

	@keyframes no-item-slide-right {
		0% {
			transform: translateX(0) rotate(0deg) scale(1);
		}
		40% {
			transform: translateX(1.2rem) translateY(-0.35rem) rotate(4deg) scale(1.05);
		}
		100% {
			transform: translateX(2.5rem) translateY(0) rotate(2deg) scale(1.02);
		}
	}

	.cv-belt {
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		bottom: 1.15rem;
		z-index: 2;
		height: 1.15rem;
		border-radius: 0.6rem;
		border: 2px solid #465868;
		background: #5f7385;
		overflow: hidden;
		box-shadow:
			0 0.2rem 0 #465868,
			0 0.35rem 0.5rem rgba(50, 65, 80, 0.25);
	}

	.cv-stripes {
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(115deg, #7f95a8 0 0.55rem, #627789 0.55rem 1.1rem);
		background-size: 2.2rem 100%;
		animation: no-belt-move 1.1s linear infinite;
	}

	@keyframes no-belt-move {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(1.1rem);
		}
	}

	.cv-rollers {
		position: absolute;
		left: 1rem;
		right: 1rem;
		bottom: 0.22rem;
		z-index: 1;
		display: flex;
		justify-content: space-between;
	}

	.cv-rollers i {
		display: block;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		border: 2px solid #465868;
		background: radial-gradient(circle at 38% 32%, #cfdbe5, #7f95a8 65%, #5f7385);
		animation: no-roller-spin 1.1s linear infinite;
	}

	@keyframes no-roller-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	.cv-chute {
		position: absolute;
		bottom: 0.55rem;
		z-index: 2;
		width: 1.9rem;
		height: 0.45rem;
		border-radius: 999px;
		background: #b98a5a;
		opacity: 0.85;
	}

	.cv-chute-l {
		left: 12%;
	}

	.cv-chute-r {
		right: 12%;
	}

	.cv-bins {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem;
		max-width: 26rem;
		margin: 0.7rem auto 0;
		padding: 0 0.1rem;
	}

	.cv-bin {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 4.4rem;
		padding: 0.75rem 0.6rem 0.45rem;
		border-radius: 0.55rem 0.55rem 0.9rem 0.9rem;
		border: 2px solid #c98a2c;
		background: repeating-linear-gradient(0deg, #f2c56d 0 0.58rem, #d99a34 0.58rem 0.72rem);
		box-shadow:
			0 0.28rem 0 #a86d1c,
			0 0.45rem 0.7rem rgba(80, 45, 15, 0.22);
		color: #fff7ec;
		text-shadow: 0 1px 0 rgba(80, 45, 15, 0.5);
	}

	.cv-bin[data-option='old'] {
		border-color: #7f95a8;
		background: repeating-linear-gradient(0deg, #b9c6d2 0 0.58rem, #93a6b6 0.58rem 0.72rem);
		box-shadow:
			0 0.28rem 0 #667b8d,
			0 0.45rem 0.7rem rgba(60, 80, 100, 0.22);
	}

	.cv-bin-lid {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: -0.55rem;
		height: 0.55rem;
		border-radius: 0.3rem;
		background: #a86d1c;
		box-shadow: 0 0.1rem 0 rgba(40, 25, 10, 0.25);
		pointer-events: none;
	}

	.cv-bin[data-option='old'] .cv-bin-lid {
		background: #667b8d;
	}

	.cv-bin.good,
	.cv-bin[data-option='old'].good {
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
	}

	.cv-bin.wrong,
	.cv-bin[data-option='old'].wrong {
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
	}

	.cv-bin-word {
		font-size: 1.4rem;
		color: #fff7ec;
	}

	.cv-bin-check {
		position: absolute;
		top: 0.35rem;
		right: 0.5rem;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 50%;
		background: #fffdf7;
		color: #b4651a;
		font-size: 0.85rem;
		font-weight: 800;
		line-height: 1;
		animation: no-check-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes no-check-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.cv-burst {
		top: 42%;
	}

	/* ── C — Repair bench stamps (rb-) ─────────────────────────────────────── */
	.rb-stage {
		background: linear-gradient(180deg, #f6e2c2 0%, #f0d1a6 52%, #e2b47c 100%);
		padding: 0.45rem 0.6rem 0.9rem;
	}

	.rb-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.rb-pegboard {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: 0.5rem;
		height: 5.4rem;
		border-radius: 0.8rem;
		border: 2px solid #c79f6c;
		background-color: #e9cda4;
		background-image: radial-gradient(#c79f6c 1.1px, transparent 1.3px);
		background-size: 0.8rem 0.8rem;
		box-shadow: inset 0 0.15rem 0.4rem rgba(120, 80, 40, 0.18);
	}

	.rb-tools {
		position: absolute;
		top: 0.95rem;
		left: 4.6rem;
		z-index: 2;
		display: flex;
		align-items: flex-start;
		gap: 0.55rem;
	}

	.rb-tools i {
		display: block;
		width: 0.38rem;
		height: 2.1rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #9aa9b6, #71818f);
		box-shadow: 0 0.12rem 0 rgba(60, 70, 80, 0.35);
	}

	.rb-tools i:nth-child(1) {
		height: 1.9rem;
	}

	.rb-tools i:nth-child(2) {
		height: 2.4rem;
		background: linear-gradient(180deg, #f5a623, #c98a1c);
	}

	.rb-tools i:nth-child(3) {
		height: 1.6rem;
	}

	.rb-lamp {
		position: absolute;
		top: 0.35rem;
		right: 1.3rem;
		z-index: 2;
		width: 5.5rem;
		height: 4.6rem;
		animation: no-lamp-glow 3.6s ease-in-out infinite;
	}

	.rb-lamp-arm {
		position: absolute;
		right: 1.55rem;
		top: 0.2rem;
		width: 0.35rem;
		height: 1.5rem;
		border-radius: 0.2rem;
		background: #8a6a4a;
		transform: rotate(26deg);
		transform-origin: top;
	}

	.rb-lamp-head {
		position: absolute;
		right: 0.5rem;
		top: 1.15rem;
		width: 2.5rem;
		height: 1.5rem;
		border-radius: 0.4rem 0.4rem 1rem 1rem;
		background: linear-gradient(180deg, #e4574f, #b93a34);
		box-shadow:
			0 0.2rem 0 #8a2723,
			0 0.5rem 1.6rem 0.5rem rgba(255, 214, 90, 0.55);
		transform: rotate(-14deg);
	}

	.rb-lamp-beam {
		position: absolute;
		right: -0.4rem;
		top: 2.2rem;
		width: 5.2rem;
		height: 3.6rem;
		background: linear-gradient(180deg, rgba(255, 224, 130, 0.5), rgba(255, 224, 130, 0));
		clip-path: polygon(46% 0, 66% 0, 100% 100%, 0 100%);
	}

	@keyframes no-lamp-glow {
		0%,
		100% {
			filter: brightness(1);
			opacity: 0.94;
		}
		50% {
			filter: brightness(1.08);
			opacity: 1;
		}
	}

	.rb-spark {
		position: absolute;
		z-index: 2;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 2px;
		background: #ffd166;
		box-shadow: 0 0 0.45rem #ffe08a;
		transform: rotate(45deg);
		animation: no-twinkle 2.6s ease-in-out infinite;
	}

	.rb-spark-1 {
		top: 2.1rem;
		left: 34%;
	}

	.rb-spark-2 {
		top: 3.4rem;
		right: 31%;
		animation-delay: -1.2s;
	}

	.rb-bunny {
		top: 1.1rem;
		left: 0.95rem;
		width: 3.6rem;
		height: 3.6rem;
	}

	.rb-card {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		width: min(19rem, 84%);
		margin: 4.25rem auto 0;
		padding: 0.45rem 0.45rem 0.5rem;
		border-radius: 0.9rem;
		border: 2px dashed #c99a5e;
		background: #fffaf0;
		box-shadow:
			0 0.3rem 0 #d2b48c,
			0 0.5rem 0.9rem rgba(90, 55, 20, 0.22);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.rb-card.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.55),
			0 0 0.35rem rgba(245, 166, 35, 0.4),
			0 0 1.4rem 0.3rem rgba(245, 166, 35, 0.5);
	}

	.rb-tape {
		position: absolute;
		z-index: 4;
		width: 2.4rem;
		height: 0.8rem;
		background: rgba(245, 201, 120, 0.78);
		border-left: 1px dashed rgba(160, 110, 40, 0.25);
		border-right: 1px dashed rgba(160, 110, 40, 0.25);
		box-shadow: 0 0.1rem 0.18rem rgba(90, 55, 20, 0.15);
	}

	.rb-tape-1 {
		top: -0.45rem;
		left: -0.55rem;
		transform: rotate(-32deg);
	}

	.rb-tape-2 {
		top: -0.45rem;
		right: -0.55rem;
		transform: rotate(32deg);
	}

	.rb-item {
		display: grid;
		place-items: center;
		width: 7.4rem;
		height: 6.2rem;
	}

	.rb-item :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.rb-mark {
		position: absolute;
		right: 0.55rem;
		bottom: 0.45rem;
		z-index: 5;
		padding: 0.14rem 0.5rem;
		border-radius: 0.45rem;
		border: 2px solid #f5a623;
		background: #fff3d6;
		color: #b4651a;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.03em;
		line-height: 1.1;
		white-space: nowrap;
		box-shadow: 0 0.12rem 0.3rem rgba(140, 90, 20, 0.22);
		transform: rotate(-4deg);
		animation: no-mark-stamp 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes no-mark-stamp {
		from {
			opacity: 0;
			transform: scale(1.4) rotate(-14deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(-4deg);
		}
	}

	.rb-stamps {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem;
		max-width: 22rem;
		margin: 0.9rem auto 0;
		padding: 0 0.1rem;
	}

	.rb-stamp {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-start;
		min-height: 4.5rem;
		padding: 0.1rem 0.5rem 0.45rem;
		border: none;
		border-radius: 1rem;
		background: transparent;
		color: #7a4a12;
		transform-origin: 50% 100%;
	}

	.rb-stamp-handle {
		display: block;
		z-index: 1;
		width: 2.2rem;
		height: 1.55rem;
		margin-bottom: -0.12rem;
		border-radius: 999px 999px 0.45rem 0.45rem;
		border: 2px solid #8a5726;
		background: linear-gradient(180deg, #d9a363, #a86d34);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 238, 210, 0.4),
			0 0.12rem 0 rgba(90, 55, 20, 0.25);
	}

	.rb-stamp-base {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-height: 2.55rem;
		padding: 0.3rem 0.7rem;
		border-radius: 0.55rem;
		border: 2px solid #e0a13a;
		background: linear-gradient(180deg, #fff6df, #ffe2a8);
		box-shadow:
			0 0.22rem 0 #b9781e,
			0 0.32rem 0.5rem rgba(90, 55, 20, 0.2);
		color: #8a5310;
	}

	.rb-stamp[data-option='old'] .rb-stamp-handle {
		border-color: #5f7385;
		background: linear-gradient(180deg, #b9c6d2, #7f95a8);
	}

	.rb-stamp[data-option='old'] .rb-stamp-base {
		border-color: #8fa3b5;
		background: linear-gradient(180deg, #f4f8fb, #dbe6ef);
		box-shadow:
			0 0.22rem 0 #6c8294,
			0 0.32rem 0.5rem rgba(60, 80, 100, 0.2);
		color: #445b6e;
	}

	.rb-stamp-word {
		font-size: 1.35rem;
	}

	.rb-stamp.good {
		border-radius: 1rem;
		animation: no-stamp-press 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.rb-stamp.good .rb-stamp-base {
		border-color: #f5a623;
	}

	.rb-stamp.wrong {
		border-radius: 1rem;
	}

	.rb-burst {
		top: 55%;
	}

	@keyframes no-stamp-press {
		0% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(0.55rem) scale(1.03);
		}
		62% {
			transform: translateY(-0.3rem) scale(1.02) rotate(-2deg);
		}
		100% {
			transform: translateY(0) scale(1.02);
		}
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.no-win-art {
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

	.no-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.no-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.no-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.no-win-stars span:nth-child(2) {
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

		.no-prompt {
			font-size: 1.32rem;
		}

		.no-helper {
			font-size: 0.84rem;
		}

		.no-stage {
			border-radius: 1.15rem;
		}

		.no-option.good,
		.no-option.wrong {
			box-shadow:
				0 0 0 0.2rem #f5a623,
				0 0 0 0.36rem rgba(245, 166, 35, 0.3);
		}

		.no-option.wrong {
			box-shadow:
				0 0 0 0.2rem #e4574f,
				0 0 0 0.36rem rgba(228, 87, 79, 0.26);
		}

		/* A — shop window */
		.sw-stage {
			padding: 0.3rem 0.45rem 0.7rem;
		}

		.sw-awning {
			height: 1.4rem;
			background: repeating-linear-gradient(90deg, #f5a623 0 1.4rem, #fff7ec 1.4rem 2.8rem);
		}

		.sw-scallops {
			top: 1.4rem;
			height: 0.6rem;
		}

		.sw-scallops i {
			height: 0.6rem;
		}

		.sw-bunny {
			top: 2.05rem;
			left: 0.55rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.sw-sign {
			top: 2.25rem;
			right: 0.7rem;
			padding: 0.18rem 0.4rem;
		}

		.sw-sign-face {
			font-size: 0.5rem;
		}

		.sw-window {
			height: 8.3rem;
			margin-top: 3.1rem;
			border-width: 0.26rem;
			border-radius: 1rem 1rem 0.75rem 0.75rem;
		}

		.sw-item {
			width: 6.9rem;
			height: 5.9rem;
			margin-bottom: 0.9rem;
		}

		.sw-pedestal {
			width: 7.6rem;
			height: 1.05rem;
		}

		.sw-shelf {
			top: 11.15rem;
			height: 0.34rem;
		}

		.sw-block {
			width: 0.8rem;
			height: 0.8rem;
		}

		.sw-block-1 {
			left: 0.9rem;
			top: 10.15rem;
		}

		.sw-block-2 {
			right: 1rem;
			top: 10.25rem;
			width: 0.65rem;
			height: 0.65rem;
		}

		.sw-glint-1 {
			top: 3rem;
			left: 26%;
		}

		.sw-glint-2 {
			top: 3.9rem;
			right: 26%;
		}

		.sw-tags {
			gap: 0.55rem;
			margin-top: 1.45rem;
			padding: 0 0.05rem;
		}

		.sw-tag {
			min-height: 3.1rem;
			padding: 0.4rem 0.5rem 0.45rem 1.55rem;
		}

		.sw-tag-string {
			left: 0.75rem;
			top: -0.95rem;
			height: 0.95rem;
		}

		.sw-tag-hole {
			left: 0.45rem;
			width: 0.45rem;
			height: 0.45rem;
		}

		.sw-tag-word {
			font-size: 1.15rem;
		}

		/* B — conveyor */
		.cv-stage {
			padding: 0.3rem 0.45rem 0.75rem;
		}

		.cv-window {
			left: 28%;
			right: 28%;
			height: 1.9rem;
			top: 0.75rem;
		}

		.cv-lamp {
			top: 0.45rem;
			right: 0.9rem;
			width: 1.7rem;
			height: 1.7rem;
		}

		.cv-gear-1 {
			top: 0.8rem;
			right: 3.7rem;
			width: 1.9rem;
			height: 1.9rem;
		}

		.cv-gear-2 {
			top: 2.2rem;
			right: 2rem;
			width: 1.25rem;
			height: 1.25rem;
		}

		.cv-bunny {
			top: 0.9rem;
			left: 0.75rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.cv-belt-wrap {
			height: 7.1rem;
		}

		.cv-item {
			bottom: 2.15rem;
			width: 6.2rem;
			height: 5.1rem;
			margin-left: -3.1rem;
		}

		.cv-belt {
			left: 0.3rem;
			right: 0.3rem;
			bottom: 1rem;
			height: 1rem;
		}

		.cv-rollers {
			left: 0.65rem;
			right: 0.65rem;
			bottom: 0.18rem;
		}

		.cv-rollers i {
			width: 0.85rem;
			height: 0.85rem;
		}

		.cv-chute {
			bottom: 0.42rem;
			width: 1.4rem;
		}

		.cv-bins {
			gap: 0.55rem;
			margin-top: 0.7rem;
		}

		.cv-bin {
			min-height: 3.7rem;
			padding: 0.65rem 0.45rem 0.4rem;
		}

		.cv-bin-word {
			font-size: 1.2rem;
		}

		/* C — repair bench */
		.rb-stage {
			padding: 0.3rem 0.45rem 0.75rem;
		}

		.rb-pegboard {
			left: 0.35rem;
			right: 0.35rem;
			top: 0.35rem;
			height: 4.6rem;
			background-size: 0.7rem 0.7rem;
		}

		.rb-bunny {
			top: 0.9rem;
			left: 0.55rem;
			width: 3rem;
			height: 3rem;
		}

		.rb-tools {
			top: 0.8rem;
			left: 3.7rem;
			gap: 0.4rem;
		}

		.rb-tools i {
			width: 0.32rem;
			height: 1.7rem;
		}

		.rb-tools i:nth-child(1) {
			height: 1.55rem;
		}

		.rb-tools i:nth-child(2) {
			height: 1.95rem;
		}

		.rb-tools i:nth-child(3) {
			height: 1.35rem;
		}

		.rb-lamp {
			top: 0.3rem;
			right: 0.8rem;
			width: 4.4rem;
			height: 4rem;
		}

		.rb-lamp-head {
			right: 0.35rem;
			top: 1rem;
			width: 2.05rem;
			height: 1.25rem;
		}

		.rb-lamp-arm {
			right: 1.3rem;
			height: 1.3rem;
		}

		.rb-lamp-beam {
			top: 1.85rem;
			width: 4.2rem;
			height: 3rem;
		}

		.rb-spark-1 {
			top: 1.8rem;
			left: 35%;
		}

		.rb-spark-2 {
			top: 2.9rem;
			right: 32%;
		}

		.rb-card {
			margin-top: 3.75rem;
			padding: 0.35rem 0.35rem 0.4rem;
		}

		.rb-item {
			width: 6.1rem;
			height: 5.1rem;
		}

		.rb-tape {
			width: 1.9rem;
			height: 0.65rem;
		}

		.rb-stamps {
			gap: 0.55rem;
			margin-top: 0.8rem;
		}

		.rb-stamp {
			min-height: 4rem;
			padding: 0.05rem 0.25rem 0.35rem;
		}

		.rb-stamp-handle {
			width: 1.9rem;
			height: 1.35rem;
		}

		.rb-stamp-base {
			min-height: 2.3rem;
			padding: 0.25rem 0.45rem;
		}

		.rb-stamp-word {
			font-size: 1.15rem;
		}

		.no-win-cue {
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
		.sw-sign,
		.sw-glint,
		.sw-bunny.hop,
		.sw-item.hop,
		.sw-tag.good,
		.cv-lamp,
		.cv-gear,
		.cv-stripes,
		.cv-rollers i,
		.cv-bunny.hop,
		.cv-item.send-left,
		.cv-item.send-right,
		.cv-bin.good,
		.cv-bin-check,
		.rb-lamp,
		.rb-spark,
		.rb-bunny.hop,
		.rb-card,
		.rb-mark,
		.rb-stamp.good,
		.no-option.wrong,
		.no-burst,
		.no-spark,
		.no-win-art,
		.no-win-cue :global(svg) {
			animation: none !important;
		}

		.no-burst {
			display: none !important;
		}

		.no-option.good,
		.no-option.wrong,
		.sw-bunny.hop,
		.cv-bunny.hop,
		.rb-bunny.hop,
		.sw-item.hop,
		.cv-item.send-left,
		.cv-item.send-right,
		.rb-stamp.good {
			transform: none !important;
		}
	}
</style>
