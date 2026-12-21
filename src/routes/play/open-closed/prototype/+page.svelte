<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Open or closed redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared OpenClosedArt,
	 * BunnyFace (face.happy), FruitArt (apple + watermelon win frame) and Confetti:
	 *   A Cozy porch doors (pr-) — golden-hour porch, hinged door answers.
	 *   B Playroom switch (pl-) — sunny playroom, two-way wooden light switch.
	 *   C Park basket toss (pk-) — park picnic, drag-or-tap the card into a basket.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_SUBJECTS,
		MIRROR_LEVELS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		type OpenClosedDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/open-closed-prototype.js';
	import {
		MAX_OPEN_CLOSED_LEVEL,
		OPEN_CLOSED_LEVELS,
		OPEN_CLOSED_ROUNDS,
		type OpenClosedId
	} from '#lib/open-closed.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import OpenClosedArt from '#lib/components/OpenClosedArt.svelte';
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
	const PICKETS = Array.from({ length: 9 }, (_, i) => i);
	const BUNTING = Array.from({ length: 5 }, (_, i) => i);
	const BLOCKS = Array.from({ length: 3 }, (_, i) => i);

	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/open-closed', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<OpenClosedId | null>(null);
	let wrongPick = $state<OpenClosedId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');

	function labelFor(value: OpenClosedId): string {
		return value === 'open' ? m.openclosed_open() : m.openclosed_closed();
	}

	const helperText = $derived(
		correct ? m.correctTap() : wrongActive ? active.helperWrong : active.helperIdle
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
		alive = true;
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		wrongPick = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: OpenClosedId): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			picked = value;
			wrongPick = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongPick = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			picked = value;
			wrongPick = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongPick = null;
			});
		}
	}

	function onDragStart(event: DragEvent): void {
		if (done || feedback !== null) {
			event.preventDefault();
			return;
		}
		try {
			event.dataTransfer?.setData('text/plain', current.subject);
			if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
		} catch {
			// Drag is a bonus path; tapping a basket always works.
		}
	}

	function onDrop(event: DragEvent, value: OpenClosedId): void {
		event.preventDefault();
		answer(value);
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
			// History may be unavailable (sandboxed/prerender); switching still works.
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
			const variant = new URL(window.location.href).searchParams.get('variant');
			if (isPrototypeKey(variant) && variant !== iteration) {
				iteration = variant;
				start();
			}
		} catch {
			// Defaults to A when the URL cannot be read.
		}
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: OpenClosedDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.subject} → ${b.answer} / options ${b.options.join(', ')}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${current.subject} → ${current.answer}`,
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
	<span class="oc-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="oc-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet subjectArt()}
	<div class="oc-subject-art" aria-hidden="true">
		<OpenClosedArt subject={current.subject} />
	</div>
{/snippet}

{#snippet optionsA()}
	<div class="oc-a-options" role="group" aria-label={m.openclosed_prompt()}>
		{#each current.options as value, index (value)}
			{@const chosen = correct && value === current.answer}
			{@const bad = wrongActive && value === wrongPick}
			<button
				type="button"
				class="oc-option oc-a-option oc-a-door"
				class:good={chosen}
				class:wrong={bad}
				data-value={value}
				data-index={index}
				data-option={value}
				disabled={feedback !== null}
				aria-label={labelFor(value)}
				onclick={() => answer(value)}
			>
				<span class="oc-a-door-face" aria-hidden="true"><span class="oc-a-knob"></span></span>
				<span class="oc-option-label">{labelFor(value)}</span>
				{#if chosen}{@render sparks('oc-a-burst')}{/if}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet optionsB()}
	<div class="oc-b-switch" role="group" aria-label={m.openclosed_prompt()}>
		{#each current.options as value, index (value)}
			{@const chosen = correct && value === current.answer}
			{@const bad = wrongActive && value === wrongPick}
			<button
				type="button"
				class="oc-option oc-b-option oc-b-toggle"
				class:good={chosen}
				class:wrong={bad}
				data-value={value}
				data-index={index}
				data-option={value}
				disabled={feedback !== null}
				aria-label={labelFor(value)}
				onclick={() => answer(value)}
			>
				<span class="oc-b-track" aria-hidden="true"><span class="oc-b-knob"></span></span>
				<span class="oc-option-label">{labelFor(value)}</span>
				{#if chosen}{@render sparks('oc-b-burst')}{/if}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet optionsC()}
	<div class="oc-c-baskets" role="group" aria-label={m.openclosed_prompt()}>
		{#each current.options as value, index (value)}
			{@const chosen = correct && value === current.answer}
			{@const bad = wrongActive && value === wrongPick}
			<button
				type="button"
				class="oc-option oc-c-option oc-c-basket"
				class:good={chosen}
				class:wrong={bad}
				data-value={value}
				data-index={index}
				data-option={value}
				disabled={feedback !== null}
				aria-label={labelFor(value)}
				onclick={() => answer(value)}
				ondragover={(event) => event.preventDefault()}
				ondrop={(event) => onDrop(event, value)}
			>
				<span class="oc-c-basket-body" aria-hidden="true"></span>
				<span class="oc-option-label">{labelFor(value)}</span>
				{#if chosen}{@render sparks('oc-c-burst')}{/if}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done oc-done" data-variant={cfg.key}>
		<Confetti />
		<div class="oc-win-art" aria-hidden="true">
			<span class="oc-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="oc-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p>{m.cheer()}</p>
		<div class="oc-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Open or closed redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Open or closed — mechanics</h1>
		<p>
			Learning goal: <strong>{m.openclosed_desc()}</strong> Existing shape: the shared
			<code>OpenClosedArt</code>
			draws a door, box or book, with the localized prompt <code>openclosed_prompt</code>
			(<strong class="proto-prompt">“{m.openclosed_prompt()}”</strong>), the labels
			<code>openclosed_open</code> / <code>openclosed_closed</code>
			(<strong>“{m.openclosed_open()}”</strong> / <strong>“{m.openclosed_closed()}”</strong>) and
			hint
			<code>openclosed_hint</code>
			(<strong class="proto-hint">“{m.openclosed_hint()}”</strong>). <code>OPEN_CLOSED_LEVELS</code>
			covers {OPEN_CLOSED_LEVELS.length} levels up to <code>MAX_OPEN_CLOSED_LEVEL</code>
			({MAX_OPEN_CLOSED_LEVEL}); <code>pickRounds</code> deals <code>OPEN_CLOSED_ROUNDS</code>
			({OPEN_CLOSED_ROUNDS}) rounds with shuffled <code>open</code>/<code>closed</code> options and
			<code>SUBJECT_ANSWER</code> maps each subject to its answer. This round prototypes three
			genuinely different mechanics over the same four demo boards mirroring the level ladder
			(levels
			{MIRROR_LEVELS.join(', ')}) and validated against
			<code>OPEN_CLOSED_LEVELS</code>/<code>pickRounds</code>/<code>SUBJECT_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Cozy porch doors</strong>
			— a golden-hour porch with a striped awning, hills, grass, picket fence, flowers, a butterfly, a
			sun, clouds and the shared Bunny as neighbour; the picture sits in the curtained house window and
			the two answers are hinged wooden doors (honey door swings open, coral door wobbles on a miss).
			<strong>B Playroom switch</strong>
			— a sunny playroom with a window and sun, toy blocks on a shelf, a ball, a bunting line, a rug and
			the shared Bunny as playmate; the picture sits on a little easel and the answers are the two halves
			of a two-way wooden light switch plate.
			<strong>C Park basket toss</strong>
			— a sunny park with a tree, clouds, grass, flowers, butterflies, a gingham blanket and the shared
			Bunny as picnic pal; the picture is a draggable card and the answers are two wicker baskets you
			can drag the card into or simply tap. Every right answer gives localized
			<code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks, a 1040 ms
			honey-pip hold (the hold pip waits empty, then fills, and the board advances when the hold
			ends); every wrong answer gives localized <code>tryAgain</code> “{m.tryAgain()}” (<code>
				.feedback.retry
			</code>) with a coral wobble and a 900 ms lock on the answers (no fail state, misses counted).
			The 4th-board win card shows <code>&lt;Confetti /&gt;</code> (skipped under reduced motion),
			realistic apple + watermelon in a dashed frame, 3 stars and localized Play again. Shared art
			only:
			<code>OpenClosedArt</code>, <code>BunnyFace</code> (<code>face.happy</code>),
			<code>FruitArt</code>
			(apple + watermelon) and <code>Confetti</code> — existing shared components and art keys, no new
			art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Open or closed mechanics">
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
				<h2 class="proto-title">{m.openclosed_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips oc-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip oc-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="oc-prompt">
					<strong class="oc-prompt-text">{m.openclosed_prompt()}</strong>
				</p>
				<p class="oc-hint">{m.openclosed_hint()}</p>
				<p class="oc-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Cozy porch doors ─────────────────────────────────── -->
				<div
					class="oc-stage oc-a-stage"
					data-variant="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-subject={current.subject}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="oc-a-scene" aria-hidden="true">
							<span class="oc-a-sun"></span>
							<span class="oc-a-cloud oc-a-cloud-1"></span>
							<span class="oc-a-cloud oc-a-cloud-2"></span>
							<span class="oc-a-hill oc-a-hill-1"></span>
							<span class="oc-a-hill oc-a-hill-2"></span>
							<span class="oc-a-grass"></span>
							<span class="oc-a-fence">
								{#each PICKETS as picket (picket)}
									<i></i>
								{/each}
							</span>
							<span class="oc-a-butterfly oc-a-butterfly-1"></span>
							<span class="oc-a-flower oc-a-flower-1"></span>
							<span class="oc-a-flower oc-a-flower-2"></span>
							<span class="oc-a-flower oc-a-flower-3"></span>
						</div>
						<div class="oc-a-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="oc-a-house">
							<span class="oc-a-awning" aria-hidden="true"></span>
							<div class="oc-a-window">
								<span class="oc-a-curtain oc-a-curtain-l" aria-hidden="true"></span>
								<span class="oc-a-curtain oc-a-curtain-r" aria-hidden="true"></span>
								{@render subjectArt()}
							</div>
							<span class="oc-a-mat" aria-hidden="true"></span>
						</div>
						{@render optionsA()}
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Playroom switch ──────────────────────────────────── -->
				<div
					class="oc-stage oc-b-stage"
					data-variant="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-subject={current.subject}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="oc-b-scene" aria-hidden="true">
							<span class="oc-b-window">
								<i class="oc-b-sun"></i>
								<i class="oc-b-window-bar"></i>
							</span>
							<span class="oc-b-bunting">
								{#each BUNTING as flag (flag)}
									<i></i>
								{/each}
							</span>
							<span class="oc-b-blocks">
								{#each BLOCKS as block (block)}
									<i></i>
								{/each}
							</span>
							<span class="oc-b-shelf"></span>
							<span class="oc-b-rug"></span>
							<span class="oc-b-ball"></span>
						</div>
						<div class="oc-b-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="oc-b-easel">
							{@render subjectArt()}
						</div>
						{@render optionsB()}
					{/if}
				</div>
			{:else}
				<!-- ── C — Park basket toss ─────────────────────────────────── -->
				<div
					class="oc-stage oc-c-stage"
					data-variant="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-subject={current.subject}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="oc-c-scene" aria-hidden="true">
							<span class="oc-c-sun"></span>
							<span class="oc-c-cloud oc-c-cloud-1"></span>
							<span class="oc-c-cloud oc-c-cloud-2"></span>
							<span class="oc-c-tree"><i class="oc-c-trunk"></i><i class="oc-c-canopy"></i></span>
							<span class="oc-c-grass"></span>
							<span class="oc-c-butterfly oc-c-butterfly-1"></span>
							<span class="oc-c-butterfly oc-c-butterfly-2"></span>
							<span class="oc-c-flower oc-c-flower-1"></span>
							<span class="oc-c-flower oc-c-flower-2"></span>
							<span class="oc-c-flower oc-c-flower-3"></span>
						</div>
						<div class="oc-c-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="oc-c-playfield">
							<div
								class="oc-c-card"
								class:good={correct}
								draggable={feedback === null}
								role="img"
								aria-label={m.openclosed_prompt()}
								data-subject={current.subject}
								ondragstart={onDragStart}
							>
								{@render subjectArt()}
							</div>
							<span class="oc-c-grip" aria-hidden="true"><i></i><i></i><i></i></span>
						</div>
						{@render optionsC()}
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback oc-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Open or closed">
		<h2>
			Shared art reused
			<small>
				<code>OpenClosedArt</code> renders all 6 door/box/book subjects; <code>BunnyFace</code>
				(<code>face.happy</code>), <code>FruitArt</code> (apple + watermelon win frame) and
				<code>Confetti</code> complete the prototype scenes — no new art keys or messages in this mechanics
				round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SUBJECTS as subject (subject)}
				<figure class="cue-item" data-subject={subject}>
					<span class="cue-art"><OpenClosedArt {subject} /></span>
					<figcaption>
						<code>open-closed.{subject}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-cue="face-happy">
				<span class="cue-art"><BunnyFace emotion="happy" /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-cue="apple">
				<span class="cue-art"><FruitArt fruit="apple" /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-cue="watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" /></span>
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

	.oc-pips .oc-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.oc-pips .oc-pip.full {
		transform: scale(1.12);
	}

	.oc-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.oc-prompt-text {
		color: #b4651a;
	}

	.oc-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.oc-helper {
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

	.oc-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.oc-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared open/closed mechanics ──────────────────────────────────────── */
	.oc-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.oc-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.oc-subject-art {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.oc-subject-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: inherit;
	}

	.oc-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		min-width: 44px;
		min-height: 44px;
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
	}

	.oc-option:disabled {
		cursor: default;
	}

	.oc-option.good {
		z-index: 5;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: oc-good-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.oc-option.wrong {
		z-index: 5;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: oc-wobble 420ms ease-in-out 1;
	}

	.oc-option-label {
		display: inline-block;
		padding: 0.12rem 0.52rem;
		border-radius: 999px;
		background: #fff7ec;
		color: #7a3a12;
		font-size: 0.92rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.15rem 0.3rem rgba(90, 55, 20, 0.16);
		pointer-events: none;
	}

	@keyframes oc-good-hop {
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
			transform: translateY(-0.18rem) scale(1.03);
		}
	}

	@keyframes oc-wobble {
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

	.oc-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.oc-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: oc-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.oc-spark:nth-child(2n) {
		background: #ffd166;
	}

	.oc-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes oc-spark-fly {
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

	.oc-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared bunny wrappers + ambient keyframes ─────────────────────────── */
	.oc-a-bunny,
	.oc-b-bunny,
	.oc-c-bunny {
		position: absolute;
		z-index: 3;
	}

	.oc-a-bunny :global(svg),
	.oc-b-bunny :global(svg),
	.oc-c-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.oc-a-bunny.hop,
	.oc-b-bunny.hop,
	.oc-c-bunny.hop {
		animation: oc-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes oc-bunny-hop {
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

	@keyframes oc-sun-pulse {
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

	@keyframes oc-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes oc-butterfly-flutter {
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

	@keyframes oc-bunting-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes oc-leaf-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	/* ── A — Cozy porch doors (pr-) ────────────────────────────────────────── */
	.oc-a-stage {
		background: linear-gradient(180deg, #ffe4b5 0%, #fff0d2 24%, #ffe7c0 44%, #f6d9a8 100%);
		padding: 0.4rem 0.55rem 0.75rem;
	}

	.oc-a-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.oc-a-sun {
		position: absolute;
		top: 0.65rem;
		right: 24%;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: oc-sun-pulse 3.6s ease-in-out infinite;
	}

	.oc-a-cloud {
		position: absolute;
		width: 4.1rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.25rem 0.34rem 0 -0.2rem #ffffff,
			-1.05rem 0.34rem 0 -0.3rem #ffffff;
		animation: oc-cloud-drift 11s ease-in-out infinite alternate;
	}

	.oc-a-cloud-1 {
		top: 1.1rem;
		left: 24%;
	}

	.oc-a-cloud-2 {
		top: 2.35rem;
		left: 48%;
		width: 2.9rem;
		height: 0.8rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.oc-a-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.oc-a-hill-1 {
		top: 2.9rem;
		left: -8%;
		width: 62%;
		height: 3.8rem;
		background: #e9c987;
	}

	.oc-a-hill-2 {
		top: 2.5rem;
		right: -10%;
		width: 68%;
		height: 4.2rem;
		background: #dfb972;
	}

	.oc-a-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.1rem;
		bottom: 0;
		background: linear-gradient(#cfe3a2, #b9d486);
	}

	.oc-a-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.55rem;
		display: flex;
		justify-content: space-between;
		padding: 0 0.35rem;
		height: 1.55rem;
		border-top: 0.2rem solid #fff8ea;
		border-bottom: 0.2rem solid #fff8ea;
		background: rgba(255, 248, 234, 0.42);
	}

	.oc-a-fence i {
		width: 0.6rem;
		height: 1.9rem;
		margin-top: -0.35rem;
		background: #fff8ea;
		border-radius: 0.25rem 0.25rem 0 0;
		box-shadow: 0 0.12rem 0.2rem rgba(120, 80, 35, 0.12);
	}

	.oc-a-butterfly,
	.oc-c-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: oc-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.oc-a-butterfly-1 {
		top: 1.5rem;
		left: 36%;
	}

	.oc-a-butterfly::before,
	.oc-a-butterfly::after,
	.oc-c-butterfly::before,
	.oc-c-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.oc-a-butterfly::before,
	.oc-c-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.oc-a-butterfly::after,
	.oc-c-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.oc-a-flower,
	.oc-c-flower {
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

	.oc-a-flower-1 {
		left: 0.6rem;
		bottom: 0.45rem;
	}

	.oc-a-flower-2 {
		right: 0.7rem;
		bottom: 0.5rem;
	}

	.oc-a-flower-3 {
		top: 5.2rem;
		right: 30%;
	}

	.oc-a-bunny {
		top: 1.15rem;
		left: 1.3rem;
		width: 4.5rem;
		height: 4.5rem;
	}

	.oc-a-house {
		position: relative;
		z-index: 2;
		width: min(100%, 22rem);
		margin: 6.1rem auto 0;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.oc-a-awning {
		display: block;
		width: 100%;
		height: 1.55rem;
		border-radius: 0.9rem 0.9rem 0.35rem 0.35rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 1.4rem, #fff7ec 1.4rem 2.8rem);
		border-bottom: 0.34rem solid #fff7ec;
		box-shadow: 0 0.28rem 0.5rem rgba(120, 70, 30, 0.2);
	}

	.oc-a-window {
		position: relative;
		margin-top: -0.1rem;
		padding: 0.55rem;
		border-radius: 0.95rem;
		border: 3px solid #c58a4d;
		background: linear-gradient(180deg, #fff8ea, #f7e6c8);
		box-shadow:
			0 0.32rem 0 #a86d34,
			inset 0 0.15rem 0 rgba(255, 255, 255, 0.55);
		overflow: hidden;
	}

	.oc-a-window .oc-subject-art {
		width: 7.2rem;
		height: 7.2rem;
	}

	.oc-a-curtain {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 1.1rem;
		background: repeating-linear-gradient(90deg, #f4a3a3 0 0.34rem, #ffd9d9 0.34rem 0.68rem);
		opacity: 0.9;
		pointer-events: none;
	}

	.oc-a-curtain-l {
		left: 0;
		border-radius: 0 0 0.9rem 0;
	}

	.oc-a-curtain-r {
		right: 0;
		border-radius: 0 0 0 0.9rem;
	}

	.oc-a-mat {
		width: 5.2rem;
		height: 0.5rem;
		margin-top: 0.45rem;
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #c58a4d 0 0.55rem, #a86d34 0.55rem 1.1rem);
		box-shadow: 0 0.15rem 0.35rem rgba(90, 55, 20, 0.2);
	}

	.oc-a-options {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.65rem;
		max-width: 22rem;
		margin: 0.85rem auto 0;
	}

	.oc-a-door {
		width: 100%;
		min-height: 5.9rem;
		padding: 0.45rem 0.4rem 0.45rem;
		border-radius: 1rem 1rem 0.55rem 0.55rem;
		border: 2px solid #b07436;
		background: repeating-linear-gradient(90deg, #d9a363 0 0.9rem, #cf9552 0.9rem 1.8rem);
		box-shadow:
			0 0.28rem 0 #8a5726,
			0 0.45rem 0.7rem rgba(80, 45, 15, 0.22);
		overflow: visible;
	}

	.oc-a-door-face {
		position: relative;
		display: block;
		width: 3rem;
		height: 3rem;
		border-radius: 0.45rem 0.45rem 0.3rem 0.3rem;
		border: 2px solid #a86d34;
		background: linear-gradient(180deg, #f6d38c 0%, #e8b55e 100%);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.45),
			0 0.15rem 0.3rem rgba(90, 55, 20, 0.18);
		transition: transform 200ms ease;
		transform-origin: left center;
	}

	.oc-a-knob {
		position: absolute;
		right: 0.35rem;
		top: 50%;
		width: 0.42rem;
		height: 0.42rem;
		transform: translateY(-50%);
		border-radius: 50%;
		background: #ffd166;
		border: 1px solid #a86d34;
	}

	.oc-a-door.good .oc-a-door-face {
		transform: perspective(140px) rotateY(-32deg);
		background: linear-gradient(180deg, #ffe7a8 0%, #f5a623 100%);
	}

	/* ── B — Playroom switch (pl-) ─────────────────────────────────────────── */
	.oc-b-stage {
		background: linear-gradient(180deg, #d4ecff 0%, #eef7ff 18%, #fff3dd 46%, #ffe8c4 100%);
		padding: 0.45rem 0.6rem 0.85rem;
	}

	.oc-b-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.oc-b-window {
		position: absolute;
		top: 0.8rem;
		left: 1rem;
		width: 3.7rem;
		height: 2.8rem;
		border-radius: 0.5rem;
		border: 3px solid #fff8ea;
		background: linear-gradient(180deg, #9fd4fb, #d9f0ff);
		box-shadow: 0 0.2rem 0.4rem rgba(80, 110, 140, 0.18);
		overflow: hidden;
	}

	.oc-b-sun {
		position: absolute;
		top: 0.35rem;
		right: 0.4rem;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.7rem rgba(255, 210, 74, 0.7);
		animation: oc-sun-pulse 3.6s ease-in-out infinite;
	}

	.oc-b-window-bar {
		position: absolute;
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.2rem;
		transform: translateX(-50%);
		background: #fff8ea;
	}

	.oc-b-bunting {
		position: absolute;
		top: 0.55rem;
		left: 30%;
		right: 30%;
		display: flex;
		justify-content: space-between;
	}

	.oc-b-bunting::before {
		content: '';
		position: absolute;
		left: -4%;
		right: -4%;
		top: -0.05rem;
		height: 2px;
		background: #b98a5a;
	}

	.oc-b-bunting i {
		position: relative;
		width: 0.8rem;
		height: 0.9rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: 50% 0;
		animation: oc-bunting-sway 2.8s ease-in-out infinite;
	}

	.oc-b-bunting i:nth-child(2n) {
		background: #5aa9e6;
		animation-delay: -0.5s;
	}

	.oc-b-bunting i:nth-child(3n) {
		background: #6aa84f;
		animation-delay: -1.1s;
	}

	.oc-b-bunting i:nth-child(4n) {
		background: #9b7ed9;
		animation-delay: -1.7s;
	}

	.oc-b-blocks {
		position: absolute;
		top: 3rem;
		right: 1.2rem;
		display: flex;
		align-items: flex-end;
		gap: 0.18rem;
	}

	.oc-b-blocks i {
		display: block;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 0.2rem;
		background: #e4574f;
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.35);
	}

	.oc-b-blocks i:nth-child(2n) {
		height: 1.05rem;
		background: #5aa9e6;
	}

	.oc-b-blocks i:nth-child(3n) {
		background: #f5a623;
	}

	.oc-b-shelf {
		position: absolute;
		top: 3.95rem;
		right: 1rem;
		width: 4.6rem;
		height: 0.42rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.18rem 0.3rem rgba(80, 45, 15, 0.22);
	}

	.oc-b-rug {
		position: absolute;
		left: 12%;
		right: 12%;
		bottom: 0.45rem;
		height: 2.5rem;
		border-radius: 50%;
		background: repeating-radial-gradient(circle, #f4a3a3 0 0.55rem, #ffe3d0 0.55rem 1.1rem);
		opacity: 0.75;
	}

	.oc-b-ball {
		position: absolute;
		top: 4.75rem;
		right: 1.35rem;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff3b0, #5aa9e6 58%, #3b7fb5);
		box-shadow: 0 0.2rem 0.4rem rgba(60, 90, 120, 0.22);
	}

	.oc-b-bunny {
		top: 4.95rem;
		left: 1.2rem;
		width: 4.1rem;
		height: 4.1rem;
	}

	.oc-b-easel {
		position: relative;
		z-index: 3;
		width: min(100%, 20rem);
		margin: 4.5rem auto 0;
		padding: 0.65rem;
		border-radius: 1.1rem;
		border: 3px solid #c58a4d;
		background: linear-gradient(180deg, #fffaf0, #f7e6c8);
		box-shadow:
			0 0.34rem 0 #a86d34,
			0 0.5rem 0.8rem rgba(80, 45, 15, 0.2);
	}

	.oc-b-easel .oc-subject-art {
		width: 7rem;
		height: 7rem;
		margin: 0 auto;
	}

	.oc-b-switch {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.5rem;
		max-width: 21rem;
		margin: 0.95rem auto 0;
		padding: 0.45rem;
		border-radius: 1.2rem;
		border: 2px solid #a86d34;
		background: linear-gradient(180deg, #e2b376, #c98f4d);
		box-shadow:
			0 0.32rem 0 #8a5726,
			0 0.5rem 0.8rem rgba(80, 45, 15, 0.2);
	}

	.oc-b-toggle {
		width: 100%;
		min-height: 4.5rem;
		padding: 0.4rem 0.35rem 0.45rem;
		border-radius: 0.85rem;
		border: 2px solid #d9b57f;
		background: linear-gradient(180deg, #fffaf0, #f7e6c8);
		box-shadow: inset 0 0.12rem 0.25rem rgba(120, 80, 35, 0.16);
	}

	.oc-b-track {
		position: relative;
		display: block;
		width: 3.1rem;
		height: 1.45rem;
		border-radius: 999px;
		background: #ead9bd;
		box-shadow: inset 0 0.12rem 0.25rem rgba(120, 80, 35, 0.24);
		transition: background-color 180ms ease;
	}

	.oc-b-knob {
		position: absolute;
		left: 0.16rem;
		top: 50%;
		width: 1.1rem;
		height: 1.1rem;
		transform: translateY(-50%);
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid #c58a4d;
		box-shadow: 0 0.12rem 0.22rem rgba(90, 55, 20, 0.24);
		transition:
			left 200ms ease,
			background-color 200ms ease;
	}

	.oc-b-toggle.good .oc-b-track {
		background: #f5a623;
	}

	.oc-b-toggle.good .oc-b-knob {
		left: calc(100% - 1.26rem);
		background: #fffdf7;
		border-color: #b4651a;
	}

	/* ── C — Park basket toss (pk-) ────────────────────────────────────────── */
	.oc-c-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 24%,
			#d4efc0 46%,
			#a9d888 68%,
			#8fc46e 100%
		);
		padding: 0.4rem 0.6rem 0.85rem;
	}

	.oc-c-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.oc-c-sun {
		position: absolute;
		top: 0.6rem;
		right: 1.6rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: oc-sun-pulse 3.6s ease-in-out infinite;
	}

	.oc-c-cloud {
		position: absolute;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: oc-cloud-drift 12s ease-in-out infinite alternate;
	}

	.oc-c-cloud-1 {
		top: 1.3rem;
		left: 40%;
	}

	.oc-c-cloud-2 {
		top: 2.55rem;
		left: 58%;
		width: 2.5rem;
		height: 0.72rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.oc-c-tree {
		position: absolute;
		top: 2.1rem;
		left: 1.1rem;
		width: 4.2rem;
		height: 5.2rem;
	}

	.oc-c-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.65rem;
		height: 2.5rem;
		transform: translateX(-50%);
		border-radius: 0.3rem;
		background: linear-gradient(90deg, #c58a4d, #9a6a3a);
	}

	.oc-c-canopy {
		position: absolute;
		left: 0;
		top: 0;
		width: 4.2rem;
		height: 3.4rem;
		border-radius: 50% 50% 46% 46%;
		background:
			radial-gradient(circle at 32% 34%, #9fd175 0 34%, transparent 36%),
			radial-gradient(circle at 68% 30%, #8fc46e 0 36%, transparent 38%),
			radial-gradient(circle at 50% 64%, #7fb85e 0 46%, transparent 48%);
		transform-origin: 50% 90%;
		animation: oc-leaf-sway 3.4s ease-in-out infinite;
	}

	.oc-c-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 6.7rem;
		bottom: 0;
		background: linear-gradient(#9fd175, #7fb85e);
	}

	.oc-c-butterfly-1 {
		top: 2rem;
		left: 34%;
	}

	.oc-c-butterfly-2 {
		top: 1.1rem;
		left: 56%;
		animation-delay: -1.2s;
		animation-duration: 3.3s;
	}

	.oc-c-flower-1 {
		left: 0.7rem;
		bottom: 0.45rem;
	}

	.oc-c-flower-2 {
		right: 0.8rem;
		bottom: 0.5rem;
	}

	.oc-c-flower-3 {
		top: 6.2rem;
		right: 33%;
	}

	.oc-c-bunny {
		top: 1.5rem;
		left: 5.4rem;
		width: 4rem;
		height: 4rem;
	}

	.oc-c-playfield {
		position: relative;
		z-index: 3;
		width: fit-content;
		margin: 3.5rem auto 0;
	}

	.oc-c-card {
		width: 7.4rem;
		height: 7.4rem;
		padding: 0.55rem;
		border-radius: 1.2rem;
		border: 3px solid #fffdf7;
		background: #fffdf7;
		box-shadow:
			0 0.35rem 0 #e3c9a4,
			0 0.55rem 0.9rem rgba(70, 50, 20, 0.24);
		transform: rotate(-2deg);
		cursor: grab;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.oc-c-card:active {
		cursor: grabbing;
	}

	.oc-c-card.good {
		z-index: 5;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: oc-good-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.oc-c-grip {
		display: flex;
		justify-content: center;
		gap: 0.22rem;
		margin-top: 0.55rem;
	}

	.oc-c-grip i {
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: rgba(255, 253, 247, 0.85);
	}

	.oc-c-baskets {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.55rem;
		max-width: 24rem;
		margin: 0.6rem auto 0;
		padding: 0.45rem 0.5rem 0.55rem;
		border-radius: 1.1rem;
		border: 2px solid #f3dcc2;
		background:
			repeating-linear-gradient(0deg, rgba(228, 87, 79, 0.18) 0 0.8rem, transparent 0.8rem 1.6rem),
			repeating-linear-gradient(90deg, rgba(228, 87, 79, 0.18) 0 0.8rem, transparent 0.8rem 1.6rem),
			rgba(255, 247, 230, 0.94);
		box-shadow: 0 0.32rem 0.7rem rgba(70, 50, 20, 0.16);
	}

	.oc-c-basket {
		width: 100%;
		min-height: 5.6rem;
		padding: 0.35rem 0.25rem 0.35rem;
		border: 2px solid transparent;
		border-radius: 1rem;
		background: transparent;
	}

	.oc-c-basket-body {
		position: relative;
		display: block;
		width: 4.1rem;
		height: 3rem;
		margin-top: 0.35rem;
		border-radius: 0.55rem 0.55rem 1.35rem 1.35rem;
		border: 2px solid #a86d34;
		background:
			repeating-linear-gradient(90deg, rgba(120, 72, 28, 0.2) 0 3px, transparent 3px 9px),
			linear-gradient(180deg, #f6dfbc 0%, #e5b87d 46%, #c88d4c 100%);
		box-shadow:
			inset 0 0.18rem 0.3rem rgba(255, 244, 225, 0.6),
			0 0.22rem 0.4rem rgba(80, 45, 15, 0.2);
		transition:
			transform 180ms ease,
			background-color 180ms ease;
	}

	.oc-c-basket-body::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.55rem;
		width: 2.3rem;
		height: 1rem;
		transform: translateX(-50%);
		border: 0.24rem solid #b07436;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}

	.oc-c-basket.good .oc-c-basket-body {
		background:
			repeating-linear-gradient(90deg, rgba(120, 72, 28, 0.18) 0 3px, transparent 3px 9px),
			linear-gradient(180deg, #ffe7a8 0%, #f5c56b 55%, #e8a04a 100%);
	}

	.oc-c-basket.wrong .oc-c-basket-body {
		filter: saturate(0.85);
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.oc-win-art {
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

	.oc-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.oc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.oc-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.oc-win-stars span:nth-child(2) {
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

		.oc-prompt {
			font-size: 1.32rem;
		}

		.oc-helper {
			font-size: 0.84rem;
		}

		.oc-stage {
			border-radius: 1.15rem;
		}

		.oc-subject-art :global(svg) {
			border-radius: 0.55rem;
		}

		.oc-a-stage {
			padding: 0.3rem 0.45rem 0.6rem;
		}

		.oc-a-bunny {
			top: 0.9rem;
			left: 0.55rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.oc-a-sun {
			top: 0.6rem;
			right: 24%;
			width: 2.3rem;
			height: 2.3rem;
		}

		.oc-a-cloud-1 {
			top: 1rem;
			left: 25%;
			width: 3rem;
			height: 0.85rem;
		}

		.oc-a-cloud-2 {
			top: 2.2rem;
			left: 46%;
			width: 2.2rem;
			height: 0.66rem;
		}

		.oc-a-butterfly-1 {
			top: 1.5rem;
			left: 44%;
		}

		.oc-a-grass {
			top: 4.3rem;
		}

		.oc-a-hill-1 {
			top: 2.5rem;
			height: 3rem;
		}

		.oc-a-hill-2 {
			top: 2.2rem;
			height: 3.3rem;
		}

		.oc-a-fence {
			top: 4.7rem;
			height: 1.25rem;
		}

		.oc-a-fence i {
			width: 0.46rem;
			height: 1.5rem;
		}

		.oc-a-flower-3 {
			top: 4.5rem;
			right: 33%;
		}

		.oc-a-house {
			width: min(100%, 18rem);
			margin-top: 5.1rem;
		}

		.oc-a-awning {
			height: 1.15rem;
			background: repeating-linear-gradient(90deg, #e4574f 0 1.05rem, #fff7ec 1.05rem 2.1rem);
		}

		.oc-a-window {
			padding: 0.4rem;
		}

		.oc-a-window .oc-subject-art {
			width: 5.4rem;
			height: 5.4rem;
		}

		.oc-a-curtain {
			width: 0.8rem;
		}

		.oc-a-mat {
			width: 4.2rem;
			height: 0.4rem;
			margin-top: 0.4rem;
		}

		.oc-a-options {
			gap: 0.5rem;
			margin-top: 0.7rem;
		}

		.oc-a-door {
			min-height: 5.2rem;
			padding: 0.35rem 0.3rem;
		}

		.oc-a-door-face {
			width: 2.5rem;
			height: 2.5rem;
		}

		.oc-a-flower,
		.oc-c-flower {
			width: 0.7rem;
			height: 0.7rem;
			box-shadow:
				0.36rem 0 0 -0.11rem #ffffff,
				-0.36rem 0 0 -0.11rem #ffffff,
				0 0.36rem 0 -0.11rem #ffffff,
				0 -0.36rem 0 -0.11rem #ffffff;
		}

		.oc-b-stage {
			padding: 0.35rem 0.45rem 0.7rem;
		}

		.oc-b-window {
			top: 0.6rem;
			left: 0.6rem;
			width: 2.8rem;
			height: 2.1rem;
		}

		.oc-b-sun {
			width: 0.95rem;
			height: 0.95rem;
		}

		.oc-b-bunting {
			top: 0.45rem;
			left: 34%;
			right: 34%;
		}

		.oc-b-bunting i {
			width: 0.58rem;
			height: 0.66rem;
		}

		.oc-b-blocks {
			top: 2.4rem;
			right: 0.75rem;
		}

		.oc-b-blocks i {
			width: 0.65rem;
			height: 0.65rem;
		}

		.oc-b-shelf {
			top: 3.2rem;
			right: 0.65rem;
			width: 3.5rem;
		}

		.oc-b-ball {
			top: 4rem;
			right: 0.85rem;
			width: 1.7rem;
			height: 1.7rem;
		}

		.oc-b-bunny {
			top: 4.1rem;
			left: 0.75rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.oc-b-easel {
			width: min(100%, 16.5rem);
			margin-top: 3.75rem;
			padding: 0.5rem;
		}

		.oc-b-easel .oc-subject-art {
			width: 5.4rem;
			height: 5.4rem;
		}

		.oc-b-switch {
			margin-top: 0.75rem;
			padding: 0.35rem;
			gap: 0.4rem;
		}

		.oc-b-toggle {
			min-height: 4.1rem;
			padding: 0.3rem 0.25rem 0.35rem;
		}

		.oc-b-track {
			width: 2.7rem;
			height: 1.3rem;
		}

		.oc-b-knob {
			width: 1rem;
			height: 1rem;
		}

		.oc-b-toggle.good .oc-b-knob {
			left: calc(100% - 1.16rem);
		}

		.oc-c-stage {
			padding: 0.35rem 0.45rem 0.7rem;
		}

		.oc-c-sun {
			top: 0.5rem;
			right: 1rem;
			width: 2rem;
			height: 2rem;
		}

		.oc-c-cloud-1 {
			top: 1.1rem;
			left: 42%;
			width: 2.7rem;
			height: 0.78rem;
		}

		.oc-c-cloud-2 {
			top: 2.2rem;
			left: 58%;
			width: 1.9rem;
			height: 0.58rem;
		}

		.oc-c-tree {
			top: 1.8rem;
			left: 0.5rem;
			width: 3.2rem;
			height: 4.1rem;
		}

		.oc-c-canopy {
			width: 3.2rem;
			height: 2.6rem;
		}

		.oc-c-trunk {
			width: 0.5rem;
			height: 2rem;
		}

		.oc-c-grass {
			top: 5.4rem;
		}

		.oc-c-bunny {
			top: 1.4rem;
			left: 4rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.oc-c-butterfly-1 {
			top: 2.6rem;
			left: 37%;
		}

		.oc-c-butterfly-2 {
			top: 1.6rem;
			left: 60%;
		}

		.oc-c-playfield {
			margin-top: 3rem;
		}

		.oc-c-card {
			width: 6rem;
			height: 6rem;
			padding: 0.42rem;
		}

		.oc-c-grip {
			margin-top: 0.42rem;
		}

		.oc-c-baskets {
			gap: 0.4rem;
			margin-top: 0.45rem;
			padding: 0.35rem 0.35rem 0.45rem;
		}

		.oc-c-basket {
			min-height: 5rem;
			padding: 0.28rem 0.15rem;
		}

		.oc-c-basket-body {
			width: 3.4rem;
			height: 2.55rem;
		}

		.oc-option-label {
			font-size: 0.82rem;
			padding: 0.1rem 0.42rem;
		}

		.oc-win-cue {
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
			animation: none !important;
			transition-duration: 0s !important;
		}

		.proto-shell :global(.open-closed-art),
		.proto-shell :global(.open-closed-art *) {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.oc-burst {
			display: none !important;
		}

		.oc-option.good,
		.oc-option.wrong,
		.oc-a-bunny.hop,
		.oc-b-bunny.hop,
		.oc-c-bunny.hop,
		.oc-c-card.good {
			transform: none !important;
		}

		.oc-win-art,
		.oc-win-cue :global(svg) {
			animation: none !important;
		}
	}
</style>
