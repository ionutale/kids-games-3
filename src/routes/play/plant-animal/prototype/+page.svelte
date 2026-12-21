<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Plant or animal redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared PlantAnimalArt,
	 * BunnyFace (face.happy), FruitArt (realistic apple + watermelon) and Confetti:
	 *   A Garden gate sort (gg-) — sunny garden, two wooden gates on a path.
	 *   B Field guide tabs (fg-) — naturalist's desk, file card with index tabs.
	 *   C Nature wheel (nw-) — explorer's dial split into two halves round a hub.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_SUBJECTS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		type PlantAnimalDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/plant-animal-prototype.js';
	import { PLANT_ANIMAL_ROUNDS, type PlantAnimalId } from '#lib/plant-animal.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import PlantAnimalArt from '#lib/components/PlantAnimalArt.svelte';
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
	const PICKETS = Array.from({ length: 12 }, (_, i) => i);

	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/plant-animal', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<PlantAnimalId | null>(null);
	let wrongValue = $state<PlantAnimalId | null>(null);
	let misses = $state(0);
	let ready = $state(false);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.plantani_prompt());
	const hintText = $derived(m.plantani_hint());
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
	);

	function labelFor(value: PlantAnimalId): string {
		return value === 'plant' ? m.plantani_plant() : m.plantani_animal();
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
		if (index < 0 || index >= TOTAL_HONEY_PIPS) return;
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: PlantAnimalId): void {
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

	onMount(() => {
		// Read ?variant in onMount inside try/catch so prerender/build never touches history.
		try {
			const variant = new URL(window.location.href).searchParams.get('variant');
			if (isPrototypeKey(variant) && variant !== iteration) {
				iteration = variant;
				start();
			}
		} catch {
			// keep default A
		}
		ready = true;
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: PlantAnimalDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.subject} → ${b.answer} · options ${b.options.join(' / ')}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${current.subject} → ${current.answer}`,
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Picked ${labelFor(picked)} ✓`
				: wrongActive && picked !== null
					? `Picked ${labelFor(picked)} · not ${labelFor(current.answer)}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="pa-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="pa-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet mark(value: PlantAnimalId)}
	<span class="pa-mark {value}" aria-hidden="true"><i></i><i></i><i></i></span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done pa-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="pa-win-art" aria-hidden="true">
			<span class="pa-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="pa-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="pa-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Plant or animal redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-ready={ready ? 'true' : 'false'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Plant or animal — mechanics</h1>
		<p>
			Learning goal: <strong>{m.plantani_desc()}</strong> Existing shape: a living thing from
			<code>PlantAnimalArt</code>
			with the localized question <code>plantani_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>) and hint <code>plantani_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>), answered with two big buttons
			<code>plantani_plant</code> / <code>plantani_animal</code>
			(<strong>“{m.plantani_plant()}” / “{m.plantani_animal()}”</strong>).
			<code>PLANT_ANIMAL_LEVELS</code>
			sets the allowed <code>subjects</code> per level (early flower/dog, mid adds leaf/fish, all
			adds tree/bird), <code>SUBJECT_ANSWER</code> maps each living thing to plant or animal and
			<code>pickRounds</code> deals <code>PLANT_ANIMAL_ROUNDS</code> ({PLANT_ANIMAL_ROUNDS}) rounds
			with both options shuffled. This round prototypes three genuinely different mechanics over the
			same four demo boards mirroring the level ladder (levels 1, 4, 7, 10), each derived from a
			seeded
			<code>pickRounds</code> deal and validated against
			<code>PLANT_ANIMAL_LEVELS</code>/<code>SUBJECT_ANSWER</code>/<code>pickRounds</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Garden gate sort</strong>
			— a sunny garden with sky, sun, clouds, hills, lawn, a picket fence, flower beds, butterflies and
			the shared Bunny as gardener; the living thing stands on a round badge between two wooden gates
			labelled with the localized plant/animal words. Tap a gate: the right gate rings honey, the badge
			hops, 6 sparks fly, a honey label pops and Bunny hops; the wrong gate gets a coral wobble.
			<strong>B Field guide tabs</strong>
			— a naturalist's desk with sun, a leaf sprig, a pencil and the shared Bunny as explorer; the living
			thing sits under a magnifier on a taped field-guide card with two index tabs (Plant / Animal in
			the round's option order). Tap a tab: the right tab glows honey, a honey stamp thumps onto the card,
			the card hops, 6 sparks fly and Bunny hops; the wrong tab gets a coral wobble.
			<strong>C Nature wheel</strong>
			— a round explorer's wheel with a tick halo, two halves (Plant green / Animal honey, in the round's
			option order), the living thing on the centre hub, a pointer needle and the shared Bunny as guide.
			Tap a half: the needle swings to it, that half glows, the hub hops, 6 sparks fly, a honey chip pops
			and Bunny hops; the wrong half gets a coral wobble. Every right answer gives the localized
			<code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks, the shared
			<code>playSfx('correct')</code> and a 1040 ms honey-pip hold (the hold pip waits empty, then
			fills, and the board advances when the hold ends); every wrong answer gives the localized
			<code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock on the
			options (no fail state, misses counted). The 4th-board win card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and Play
			again. Shared art only: <code>PlantAnimalArt</code>, <code>BunnyFace</code> (<code>
				face.happy
			</code>), <code>FruitArt</code>
			and <code>Confetti</code> — existing shared components and art keys, no new art keys or messages
			in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Plant or animal mechanics">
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
				<h2 class="proto-title">{m.plantani_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips pa-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip pa-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="pa-prompt">{promptText}</p>
				<p class="pa-hint">{hintText}</p>
				<p class="pa-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Garden gate sort ─────────────────────────────────── -->
				<div
					class="pa-stage gg-stage"
					data-variant="A"
					data-mechanic="A"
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
						<div class="gg-scene" aria-hidden="true">
							<span class="gg-sun"></span>
							<span class="gg-cloud gg-cloud-1"></span>
							<span class="gg-cloud gg-cloud-2"></span>
							<span class="gg-hill gg-hill-1"></span>
							<span class="gg-hill gg-hill-2"></span>
							<span class="gg-lawn"></span>
							<span class="gg-butterfly gg-butterfly-1"></span>
							<span class="gg-butterfly gg-butterfly-2"></span>
						</div>
						<div class="gg-fence" aria-hidden="true">
							{#each PICKETS as picket (picket)}
								<i></i>
							{/each}
						</div>
						<div class="gg-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<span class="gg-bloom gg-bloom-1" aria-hidden="true"></span>
						<span class="gg-bloom gg-bloom-2" aria-hidden="true"></span>
						<div class="gg-arena">
							<div
								class="gg-subject"
								class:good={correct}
								class:wrong={wrongActive}
								aria-hidden="true"
							>
								<span class="gg-subject-art"><PlantAnimalArt subject={current.subject} /></span>
							</div>
							<div class="gg-gates" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									{@const chosen = correct && picked === option}
									{@const missed = wrongActive && picked === option}
									<button
										class="gg-gate pa-option"
										class:good={chosen}
										class:wrong={missed}
										type="button"
										data-option={option}
										data-side={index === 0 ? 'left' : 'right'}
										disabled={feedback !== null}
										onclick={() => answer(option)}
									>
										<span class="gg-gate-arch" aria-hidden="true"></span>
										<span class="gg-gate-door" aria-hidden="true">
											{@render mark(option)}
										</span>
										<span class="gg-gate-sign">{labelFor(option)}</span>
										{#if chosen}
											{@render sparks('gg-burst')}
											<span class="pa-chip gg-chip">{labelFor(option)}</span>
										{/if}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Field guide tabs ─────────────────────────────────── -->
				<div
					class="pa-stage fg-stage"
					data-variant="B"
					data-mechanic="B"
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
						<div class="fg-scene" aria-hidden="true">
							<span class="fg-sun"></span>
							<span class="fg-sprig">
								<span class="fg-leaf fg-leaf-1"></span>
								<span class="fg-leaf fg-leaf-2"></span>
								<span class="fg-leaf fg-leaf-3"></span>
							</span>
							<span class="fg-pencil"></span>
						</div>
						<div class="fg-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="fg-board">
							<div class="fg-card" class:good={correct} class:wrong={wrongActive}>
								<span class="fg-tape" aria-hidden="true"></span>
								<div class="fg-lens" aria-hidden="true">
									<span class="fg-lens-art"><PlantAnimalArt subject={current.subject} /></span>
									<span class="fg-lens-handle"></span>
								</div>
								<p class="fg-note" aria-hidden="true"><span></span><span></span><span></span></p>
								{#if correct && picked}
									<span class="fg-stamp">{labelFor(picked)}</span>
									{@render sparks('fg-burst')}
								{/if}
							</div>
							<div class="fg-tabs" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									{@const chosen = correct && picked === option}
									{@const missed = wrongActive && picked === option}
									<button
										class="fg-tab pa-option"
										class:good={chosen}
										class:wrong={missed}
										type="button"
										data-option={option}
										data-tab-index={index}
										disabled={feedback !== null}
										onclick={() => answer(option)}
									>
										{@render mark(option)}
										<span class="fg-tab-label">{labelFor(option)}</span>
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Nature wheel ────────────────────────────────────── -->
				<div
					class="pa-stage nw-stage"
					data-variant="C"
					data-mechanic="C"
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
						<div class="nw-scene" aria-hidden="true">
							<span class="nw-sun"></span>
							<span class="nw-cloud"></span>
						</div>
						<div class="nw-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="nw-wheel-wrap">
							<span class="nw-halo" aria-hidden="true"></span>
							<div class="nw-wheel">
								<div class="nw-halves" role="group" aria-label={promptText}>
									{#each current.options as option, index (option)}
										{@const chosen = correct && picked === option}
										{@const missed = wrongActive && picked === option}
										<button
											class="nw-half pa-option"
											class:good={chosen}
											class:wrong={missed}
											type="button"
											data-option={option}
											data-half={index === 0 ? 'top' : 'bottom'}
											disabled={feedback !== null}
											onclick={() => answer(option)}
										>
											{@render mark(option)}
											<span class="nw-half-label">{labelFor(option)}</span>
										</button>
									{/each}
								</div>
								<span
									class="nw-needle"
									class:on={feedback !== null && picked !== null}
									class:good={correct}
									class:wrong={wrongActive}
									style={`--needle:${picked === null || picked === current.options[0] ? '0deg' : '180deg'}`}
									aria-hidden="true"
								></span>
								<div
									class="nw-hub"
									class:good={correct}
									class:wrong={wrongActive}
									aria-hidden="true"
								>
									<span class="nw-hub-art"><PlantAnimalArt subject={current.subject} /></span>
									{#if correct}
										{@render sparks('nw-burst')}
									{/if}
								</div>
							</div>
						</div>
						{#if correct && picked}
							<span class="pa-chip nw-chip">{labelFor(picked)}</span>
						{/if}
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback pa-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Plant or animal">
		<h2>
			Shared art reused
			<small>
				<code>PlantAnimalArt</code> draws all six living things (inline leaf/flower/tree, shared
				<code>kind.dog</code>/<code>kind.fish</code> stickers and inline bird),
				<code>BunnyFace</code>
				(<code>face.happy</code>) is the gardener, explorer and guide, and realistic
				<code>fruit.apple</code> + <code>fruit.watermelon</code> sit on the win card — no new art keys
				or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SUBJECTS as subject, index (subject)}
				<figure class="cue-item" data-subject={subject}>
					<span class="cue-art"><PlantAnimalArt {subject} /></span>
					<figcaption>
						<code>{subject}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-art="bunny">
				<span class="cue-art"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="watermelon">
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

	.pa-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.pa-pips .pa-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.pa-pips .pa-pip.full {
		transform: scale(1.12);
	}

	.pa-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.55rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.pa-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.pa-helper {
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

	.pa-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.pa-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared mechanics ─────────────────────────────────────────────────── */
	.pa-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.pa-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.pa-option {
		-webkit-tap-highlight-color: transparent;
	}

	.pa-option:disabled {
		cursor: default;
	}

	.pa-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.pa-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: pa-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.pa-spark:nth-child(2n) {
		background: #ffd166;
	}

	.pa-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes pa-spark-fly {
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

	.pa-chip {
		display: inline-block;
		padding: 0.12rem 0.52rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.18rem 0.4rem rgba(140, 90, 20, 0.22);
		animation: pa-chip-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes pa-chip-pop {
		from {
			opacity: 0;
			transform: translateY(0.3rem) scale(0.65);
		}
		to {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	/* CSS-drawn leaf (plant) and paw (animal) marks — no new art assets. */
	.pa-mark {
		position: relative;
		display: inline-block;
		width: 1.5rem;
		height: 1.5rem;
		flex: none;
		color: currentColor;
	}

	.pa-mark i {
		position: absolute;
		display: block;
		background: currentColor;
	}

	.pa-mark.plant i:nth-child(1) {
		left: 0.34rem;
		top: 0.06rem;
		width: 0.8rem;
		height: 1.15rem;
		border-radius: 85% 0 85% 0;
		transform: rotate(22deg);
	}

	.pa-mark.plant i:nth-child(2) {
		left: 0.66rem;
		top: 0.82rem;
		width: 0.14rem;
		height: 0.62rem;
		border-radius: 999px;
		transform: rotate(22deg);
		opacity: 0.85;
	}

	.pa-mark.plant i:nth-child(3) {
		display: none;
	}

	.pa-mark.animal i:nth-child(1) {
		left: 0.18rem;
		top: 0.2rem;
		width: 0.32rem;
		height: 0.4rem;
		border-radius: 50%;
		box-shadow:
			0.4rem -0.14rem 0 currentColor,
			0.8rem 0.08rem 0 currentColor;
	}

	.pa-mark.animal i:nth-child(2) {
		left: 0.28rem;
		top: 0.62rem;
		width: 0.94rem;
		height: 0.72rem;
		border-radius: 50% 50% 45% 45%;
	}

	.pa-mark.animal i:nth-child(3) {
		display: none;
	}

	.pa-feedback {
		margin: 0.35rem 0 0.1rem;
		min-height: 1.9rem;
		font-size: 1.25rem;
		line-height: 1.3;
	}

	/* ── Shared bunny wrappers ────────────────────────────────────────────── */
	.gg-bunny,
	.fg-bunny,
	.nw-bunny {
		position: absolute;
		z-index: 3;
	}

	.gg-bunny :global(svg),
	.fg-bunny :global(svg),
	.nw-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gg-bunny.hop,
	.fg-bunny.hop,
	.nw-bunny.hop {
		animation: pa-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes pa-bunny-hop {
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

	@keyframes pa-wobble {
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

	@keyframes pa-sun-pulse {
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

	@keyframes pa-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes pa-butterfly-flutter {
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

	@keyframes pa-leaf-sway {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(8deg);
		}
	}

	/* ── A — Garden gate sort (gg-) ───────────────────────────────────────── */
	.gg-stage {
		background: linear-gradient(180deg, #b9e0fb 0%, #dff1ff 22%, #d4ecff 40%, #c6e6fb 100%);
		padding: 0.35rem 0.55rem 0.7rem;
	}

	.gg-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.gg-sun {
		position: absolute;
		top: 0.65rem;
		right: 24%;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: pa-sun-pulse 3.6s ease-in-out infinite;
	}

	.gg-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.3rem 0.35rem 0 -0.2rem #ffffff,
			-1.1rem 0.35rem 0 -0.3rem #ffffff;
		animation: pa-cloud-drift 11s ease-in-out infinite alternate;
	}

	.gg-cloud-1 {
		top: 1.1rem;
		left: 24%;
	}

	.gg-cloud-2 {
		top: 2.2rem;
		left: 47%;
		width: 3rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.gg-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.gg-hill-1 {
		top: 3.8rem;
		left: -8%;
		width: 62%;
		height: 3.2rem;
		background: #b4dd8c;
	}

	.gg-hill-2 {
		top: 3.5rem;
		right: -10%;
		width: 68%;
		height: 3.5rem;
		background: #9fd175;
	}

	.gg-lawn {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.3rem;
		bottom: 0;
		background: linear-gradient(#8fc46e, #73ab56);
	}

	.gg-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: pa-butterfly-flutter 2.8s ease-in-out infinite;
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

	.gg-butterfly-1 {
		top: 1.45rem;
		left: 37%;
	}

	.gg-butterfly-2 {
		top: 2.65rem;
		left: 59%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.gg-fence {
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		top: 4.35rem;
		height: 2.15rem;
		display: flex;
		justify-content: space-between;
		gap: 0.3rem;
		z-index: 1;
		pointer-events: none;
	}

	.gg-fence::before,
	.gg-fence::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		height: 0.3rem;
		border-radius: 0.2rem;
		background: #f1e2c8;
		box-shadow: 0 0.08rem 0 rgba(110, 80, 40, 0.18);
		z-index: 2;
	}

	.gg-fence::before {
		top: 0.72rem;
	}

	.gg-fence::after {
		top: 1.38rem;
	}

	.gg-fence i {
		flex: 1;
		height: 100%;
		background: linear-gradient(90deg, #fffaf0, #eeddc2);
		clip-path: polygon(50% 0, 100% 24%, 100% 100%, 0 100%, 0 24%);
		box-shadow: 0 0.1rem 0 rgba(110, 80, 40, 0.14);
	}

	.gg-bunny {
		top: 1rem;
		left: 1.1rem;
		width: 4.2rem;
		height: 4.2rem;
	}

	.gg-bloom {
		position: absolute;
		z-index: 4;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.46rem 0 0 -0.14rem #ffffff,
			-0.46rem 0 0 -0.14rem #ffffff,
			0 0.46rem 0 -0.14rem #ffffff,
			0 -0.46rem 0 -0.14rem #ffffff,
			0 0 0.28rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}

	.gg-bloom-1 {
		left: 0.75rem;
		bottom: 0.45rem;
	}

	.gg-bloom-2 {
		right: 0.85rem;
		bottom: 0.5rem;
	}

	.gg-arena {
		position: relative;
		z-index: 4;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.4rem;
		padding-top: 5.5rem;
	}

	.gg-subject {
		display: grid;
		place-items: center;
		width: 5.3rem;
		height: 5.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 42%, #fffdf7 0 62%, #f3e3c8 100%);
		border: 3px solid #fffdf7;
		box-shadow:
			0 0.3rem 0.6rem rgba(60, 45, 20, 0.22),
			0 0 0 2px #e6d3b4;
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.gg-subject-art {
		display: block;
		width: 72%;
		height: 72%;
	}

	.gg-subject-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gg-subject.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: pa-subject-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gg-subject.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: pa-wobble 420ms ease-in-out 1;
	}

	@keyframes pa-subject-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.55rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.03);
		}
	}

	.gg-gates {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem;
		width: 100%;
		max-width: 26rem;
	}

	.gg-gate {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		min-height: 7.9rem;
		padding: 0 0 0.2rem;
		border: none;
		background: transparent;
		font: inherit;
		color: inherit;
		cursor: pointer;
		transition: transform 160ms ease;
	}

	.gg-gate:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.gg-gate-arch {
		position: absolute;
		inset: 0;
		border: 0.42rem solid #c58a4d;
		border-bottom: none;
		border-radius: 999px 999px 0.45rem 0.45rem;
		background: transparent;
		box-shadow:
			0 0.28rem 0 #8f5b28,
			inset 0 0.16rem 0 rgba(255, 238, 210, 0.45);
		pointer-events: none;
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.gg-gate-door {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: 0.52rem;
		bottom: 1.9rem;
		display: grid;
		place-items: center;
		border-radius: 999px 999px 0.25rem 0.25rem;
		color: #fffaf0;
		overflow: hidden;
		pointer-events: none;
		transition: filter 180ms ease;
	}

	.gg-gate[data-option='plant'] .gg-gate-door {
		background: repeating-linear-gradient(90deg, #6fb674 0 0.62rem, #5ea563 0.62rem 0.7rem);
	}

	.gg-gate[data-option='animal'] .gg-gate-door {
		background: repeating-linear-gradient(90deg, #f3b14a 0 0.62rem, #e79a2c 0.62rem 0.7rem);
	}

	.gg-gate .pa-mark {
		transform: scale(1.4);
		filter: drop-shadow(0 0.08rem 0.1rem rgba(40, 25, 10, 0.28));
	}

	.gg-gate-sign {
		position: relative;
		z-index: 3;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 1.95rem;
		padding: 0.14rem 0.8rem;
		border-radius: 0.65rem;
		background: #fffaf0;
		border: 2px solid #e6d3b4;
		box-shadow: 0 0.18rem 0.35rem rgba(80, 45, 15, 0.22);
		font-size: 1.12rem;
		font-weight: 800;
		line-height: 1.2;
		white-space: nowrap;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			color 180ms ease;
	}

	.gg-gate[data-option='plant'] .gg-gate-sign {
		color: #2f6b35;
	}

	.gg-gate[data-option='animal'] .gg-gate-sign {
		color: #9a4a22;
	}

	.gg-gate.good {
		z-index: 5;
		animation: pa-gate-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gg-gate.good .gg-gate-arch {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 1.5rem 0.35rem rgba(245, 166, 35, 0.55),
			0 0.28rem 0 #c4841a;
	}

	.gg-gate.good .gg-gate-sign {
		background: #fff3d6;
		border-color: #f5a623;
	}

	.gg-gate.wrong {
		z-index: 5;
		animation: pa-wobble 420ms ease-in-out 1;
	}

	.gg-gate.wrong .gg-gate-arch {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.26rem #e4574f,
			0 0 0 0.44rem rgba(228, 87, 79, 0.26),
			0 0.28rem 0 #b93a34;
	}

	.gg-gate.wrong .gg-gate-sign {
		background: #fdecea;
		border-color: #e4574f;
		color: #b93a34;
	}

	@keyframes pa-gate-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.06) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.03);
		}
	}

	.gg-chip {
		position: absolute;
		top: -0.62rem;
		left: 0;
		right: 0;
		margin: 0 auto;
		width: fit-content;
		z-index: 6;
		pointer-events: none;
	}

	.gg-burst {
		left: 50%;
		top: 45%;
	}

	/* ── B — Field guide tabs (fg-) ───────────────────────────────────────── */
	.fg-stage {
		background:
			radial-gradient(circle at 84% 12%, #fff3c9 0, transparent 30%),
			linear-gradient(160deg, #f7ecdb 0%, #efdcc0 55%, #e6cda8 100%);
		padding: 0.4rem 0.6rem 0.85rem;
	}

	.fg-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.fg-sun {
		position: absolute;
		top: 0.85rem;
		right: 1.2rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.65);
		animation: pa-sun-pulse 3.6s ease-in-out infinite;
	}

	.fg-sprig {
		position: absolute;
		top: 0.7rem;
		right: 5.2rem;
		width: 4.2rem;
		height: 2.6rem;
	}

	.fg-leaf {
		position: absolute;
		width: 1.5rem;
		height: 0.78rem;
		border-radius: 999px 0 999px 0;
		background: #5da85f;
		transform-origin: left center;
		animation: pa-leaf-sway 3.2s ease-in-out infinite;
	}

	.fg-leaf-1 {
		top: 0.15rem;
		left: 0;
	}

	.fg-leaf-2 {
		top: 1.05rem;
		left: 0.8rem;
		background: #6bb86c;
		animation-delay: -1.1s;
	}

	.fg-leaf-3 {
		top: 0.55rem;
		left: 2.1rem;
		background: #79c47b;
		animation-delay: -0.6s;
	}

	.fg-pencil {
		position: absolute;
		left: 1rem;
		bottom: 0.75rem;
		width: 0.55rem;
		height: 4.1rem;
		border-radius: 0.2rem 0.2rem 0.05rem 0.05rem;
		background: linear-gradient(180deg, #f5a623 0 82%, #f4d3a8 82% 92%, #4a342e 92% 100%);
		transform: rotate(-24deg);
		transform-origin: 50% 100%;
		box-shadow: 0.14rem 0.2rem 0.3rem rgba(80, 50, 20, 0.2);
		animation: pa-pencil-sway 3.8s ease-in-out infinite;
		z-index: 2;
	}

	@keyframes pa-pencil-sway {
		0%,
		100% {
			transform: rotate(-27deg);
		}
		50% {
			transform: rotate(-19deg);
		}
	}

	.fg-bunny {
		top: 0.9rem;
		left: 1rem;
		width: 4rem;
		height: 4rem;
	}

	.fg-board {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 4.9rem;
	}

	.fg-card {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.45rem;
		width: min(19.5rem, 90%);
		padding: 0.85rem 0.9rem 1.5rem;
		border-radius: 0.95rem;
		border: 2px solid #e6d3b4;
		background: linear-gradient(180deg, #fffdf8, #fff8ec);
		box-shadow: 0 0.4rem 0.9rem rgba(90, 60, 25, 0.18);
		transform: rotate(-1.2deg);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease,
			transform 200ms ease;
	}

	.fg-tape {
		position: absolute;
		top: -0.55rem;
		left: 50%;
		width: 4.6rem;
		height: 1.15rem;
		background: rgba(245, 166, 35, 0.55);
		border-left: 2px dashed rgba(255, 255, 255, 0.6);
		border-right: 2px dashed rgba(255, 255, 255, 0.6);
		transform: translateX(-50%) rotate(-2deg);
		box-shadow: 0 0.1rem 0.2rem rgba(80, 50, 20, 0.12);
	}

	.fg-lens {
		position: relative;
		display: grid;
		place-items: center;
		width: 6.6rem;
		height: 6.6rem;
		border-radius: 50%;
		border: 3px solid #c58a4d;
		background: radial-gradient(circle at 50% 40%, #fffdf7 0 60%, #f5e6cc 100%);
		box-shadow:
			inset 0 0.2rem 0.4rem rgba(120, 80, 35, 0.15),
			0 0.25rem 0.5rem rgba(80, 50, 20, 0.16);
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.fg-lens-art {
		display: block;
		width: 72%;
		height: 72%;
	}

	.fg-lens-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fg-lens-handle {
		position: absolute;
		right: -0.95rem;
		bottom: -0.5rem;
		width: 0.55rem;
		height: 1.9rem;
		border-radius: 0.35rem;
		background: linear-gradient(180deg, #c58a4d, #9a6a3a);
		transform: rotate(-42deg);
		box-shadow: 0 0.15rem 0.25rem rgba(80, 45, 15, 0.2);
		z-index: 2;
	}

	.fg-note {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.28rem;
		width: 72%;
	}

	.fg-note span {
		display: block;
		height: 0.32rem;
		border-radius: 999px;
		background: #ead9bd;
	}

	.fg-note span:nth-child(2) {
		width: 82%;
	}

	.fg-note span:nth-child(3) {
		width: 58%;
	}

	.fg-card.good {
		z-index: 4;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.28),
			0 0.6rem 1rem rgba(140, 90, 20, 0.22);
		animation: fg-card-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.fg-card.wrong {
		z-index: 4;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: pa-wobble 420ms ease-in-out 1;
	}

	.fg-card.good .fg-lens {
		border-color: #f5a623;
		box-shadow:
			inset 0 0.2rem 0.4rem rgba(120, 80, 35, 0.15),
			0 0 0 0.2rem rgba(245, 166, 35, 0.55),
			0 0 1.2rem 0.25rem rgba(245, 166, 35, 0.5);
	}

	@keyframes fg-card-hop {
		0% {
			transform: rotate(-1.2deg) translateY(0);
		}
		38% {
			transform: rotate(1deg) translateY(-0.55rem) scale(1.03);
		}
		70% {
			transform: rotate(-0.4deg) translateY(0.05rem);
		}
		100% {
			transform: rotate(0deg) translateY(-0.12rem);
		}
	}

	.fg-stamp {
		position: absolute;
		top: 0.55rem;
		right: 0.5rem;
		z-index: 6;
		padding: 0.14rem 0.55rem;
		border-radius: 0.45rem;
		border: 2px solid #f5a623;
		background: #fff6e2;
		color: #b4651a;
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1.25;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		white-space: nowrap;
		transform: rotate(-8deg);
		box-shadow: 0 0.15rem 0.3rem rgba(140, 90, 20, 0.18);
		animation: fg-stamp-thump 380ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
		pointer-events: none;
	}

	@keyframes fg-stamp-thump {
		0% {
			opacity: 0;
			transform: rotate(-8deg) scale(1.7);
		}
		60% {
			opacity: 1;
			transform: rotate(-8deg) scale(0.94);
		}
		100% {
			opacity: 1;
			transform: rotate(-8deg) scale(1);
		}
	}

	.fg-burst {
		left: 50%;
		top: 42%;
	}

	.fg-tabs {
		position: relative;
		z-index: 5;
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		width: min(17.5rem, 82%);
		margin-top: -0.55rem;
	}

	.fg-tab {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		min-height: 3.1rem;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		padding: 0.5rem 0.4rem 0.4rem;
		border: 2px solid #d9c3a1;
		border-top: none;
		border-radius: 0 0 0.9rem 0.9rem;
		color: #fffaf0;
		font: inherit;
		font-size: 1.08rem;
		font-weight: 800;
		line-height: 1.15;
		cursor: pointer;
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			filter 160ms ease;
	}

	.fg-tab:hover:not(:disabled) {
		filter: brightness(1.06);
	}

	.fg-tab[data-option='plant'] {
		background: linear-gradient(180deg, #6fbf73, #4d9753);
		box-shadow: 0 0.28rem 0 #3c7c42;
	}

	.fg-tab[data-option='animal'] {
		background: linear-gradient(180deg, #f3a63a, #cf7a16);
		box-shadow: 0 0.28rem 0 #a8620e;
	}

	.fg-tab .pa-mark {
		width: 1.35rem;
		height: 1.35rem;
		color: #fffaf0;
		filter: drop-shadow(0 0.06rem 0.08rem rgba(40, 25, 10, 0.3));
	}

	.fg-tab-label {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		text-shadow: 0 0.08rem 0.14rem rgba(40, 25, 10, 0.35);
	}

	.fg-tab.good {
		z-index: 6;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 1.1rem 0.2rem rgba(245, 166, 35, 0.55),
			0 0.28rem 0 rgba(140, 90, 20, 0.28);
		animation: pa-tab-pop 520ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.fg-tab.good[data-option='plant'] {
		background: linear-gradient(180deg, #83cf87, #5da85f);
	}

	.fg-tab.good[data-option='animal'] {
		background: linear-gradient(180deg, #ffd166, #e59a20);
	}

	.fg-tab.wrong {
		z-index: 6;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.3),
			0 0.28rem 0 #b93a34;
		animation: pa-wobble 420ms ease-in-out 1;
	}

	.fg-tab.wrong[data-option='plant'] {
		background: linear-gradient(180deg, #e98a84, #c95a53);
	}

	.fg-tab.wrong[data-option='animal'] {
		background: linear-gradient(180deg, #f09a7a, #e4574f);
	}

	@keyframes pa-tab-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		42% {
			transform: translateY(-0.35rem) scale(1.07);
		}
		72% {
			transform: translateY(0.04rem) scale(1.01);
		}
		100% {
			transform: translateY(0) scale(1);
		}
	}

	/* ── C — Nature wheel (nw-) ───────────────────────────────────────────── */
	.nw-stage {
		background: linear-gradient(180deg, #cfe7fb 0%, #e8f4ff 26%, #fff3dd 58%, #ffe6c4 100%);
		padding: 0.4rem 0.6rem 0.85rem;
	}

	.nw-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.nw-sun {
		position: absolute;
		top: 0.85rem;
		right: 1.3rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.65);
		animation: pa-sun-pulse 3.6s ease-in-out infinite;
	}

	.nw-cloud {
		position: absolute;
		top: 1.2rem;
		left: 28%;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: pa-cloud-drift 12s ease-in-out infinite alternate;
	}

	.nw-bunny {
		top: 0.9rem;
		left: 1.05rem;
		width: 4rem;
		height: 4rem;
	}

	.nw-wheel-wrap {
		position: relative;
		z-index: 3;
		width: min(18.6rem, 86%);
		aspect-ratio: 1;
		margin: 4.9rem auto 0.25rem;
	}

	.nw-halo {
		position: absolute;
		inset: -0.6rem;
		border-radius: 50%;
		border: 2px dashed rgba(197, 138, 77, 0.55);
		animation: pa-halo-spin 24s linear infinite;
		pointer-events: none;
	}

	@keyframes pa-halo-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	.nw-wheel {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		box-shadow:
			0 0 0 0.28rem #fffdf7,
			0 0 0 0.5rem #c58a4d,
			0 0.65rem 1.1rem rgba(80, 45, 15, 0.24);
	}

	.nw-halves {
		display: flex;
		flex-direction: column;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		overflow: hidden;
	}

	.nw-half {
		position: relative;
		flex: 1 1 50%;
		width: 100%;
		min-height: 44px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-start;
		gap: 0.12rem;
		padding: 0.62rem 0.8rem 0.2rem;
		border: none;
		border-radius: 0;
		color: #fffaf0;
		font: inherit;
		font-weight: 800;
		line-height: 1.15;
		cursor: pointer;
		transition: filter 180ms ease;
	}

	.nw-half[data-half='bottom'] {
		justify-content: flex-end;
		padding: 0.2rem 0.8rem 0.62rem;
	}

	.nw-half:hover:not(:disabled) {
		filter: brightness(1.05);
	}

	.nw-half[data-option='plant'] {
		background: linear-gradient(180deg, #86cd8a 0%, #5da85f 70%, #4a8f4e 100%);
	}

	.nw-half[data-option='animal'] {
		background: linear-gradient(180deg, #f5b14a 0%, #e69628 60%, #d08218 100%);
	}

	.nw-half .pa-mark {
		width: 1.3rem;
		height: 1.3rem;
		color: #fffaf0;
		filter: drop-shadow(0 0.08rem 0.1rem rgba(40, 25, 10, 0.3));
	}

	.nw-half-label {
		font-size: 1.12rem;
		letter-spacing: 0.01em;
		white-space: nowrap;
		text-shadow: 0 0.08rem 0.16rem rgba(40, 25, 10, 0.4);
	}

	.nw-half.good {
		animation: nw-half-glow 780ms ease both;
	}

	.nw-half.good[data-option='plant'] {
		background: linear-gradient(180deg, #8ad68e 0%, #5da85f 60%, #3f8444 100%);
		box-shadow:
			inset 0 0 0 0.3rem #fff3c4,
			inset 0 0 1.4rem rgba(255, 230, 150, 0.8);
	}

	.nw-half.good[data-option='animal'] {
		background: linear-gradient(180deg, #ffd166 0%, #f5a623 60%, #d98a1f 100%);
		box-shadow:
			inset 0 0 0 0.3rem #fff8e2,
			inset 0 0 1.4rem rgba(255, 244, 200, 0.85);
	}

	@keyframes nw-half-glow {
		0% {
			filter: brightness(1);
		}
		45% {
			filter: brightness(1.14);
		}
		100% {
			filter: brightness(1.04);
		}
	}

	.nw-half.wrong {
		animation: pa-wobble 420ms ease-in-out 1;
	}

	.nw-half.wrong[data-option='plant'] {
		background: linear-gradient(180deg, #e98a84 0%, #c95a53 100%);
	}

	.nw-half.wrong[data-option='animal'] {
		background: linear-gradient(180deg, #f09a7a 0%, #e4574f 100%);
	}

	.nw-needle {
		position: absolute;
		left: 50%;
		top: 50%;
		z-index: 4;
		width: 0.5rem;
		height: 36%;
		margin-left: -0.25rem;
		margin-top: -36%;
		border-radius: 999px;
		background: #fffdf7;
		box-shadow:
			0 0 0 2px #f5a623,
			0 0.15rem 0.3rem rgba(60, 40, 15, 0.25);
		transform-origin: 50% 100%;
		transform: rotate(var(--needle, 0deg));
		opacity: 0;
		transition:
			transform 260ms cubic-bezier(0.3, 1.4, 0.5, 1),
			opacity 140ms ease;
		pointer-events: none;
	}

	.nw-needle::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		transform: translateX(-50%);
		border-left: 0.42rem solid transparent;
		border-right: 0.42rem solid transparent;
		border-bottom: 0.62rem solid #f5a623;
	}

	.nw-needle.on {
		opacity: 1;
	}

	.nw-needle.wrong {
		box-shadow:
			0 0 0 2px #e4574f,
			0 0.15rem 0.3rem rgba(60, 40, 15, 0.25);
	}

	.nw-needle.wrong::before {
		border-bottom-color: #e4574f;
	}

	.nw-hub {
		position: absolute;
		left: 50%;
		top: 50%;
		z-index: 5;
		display: grid;
		place-items: center;
		width: 6.5rem;
		height: 6.5rem;
		border-radius: 50%;
		border: 3px solid #c58a4d;
		background: radial-gradient(circle at 50% 42%, #fffdf7 0 62%, #f3e3c8 100%);
		box-shadow: 0 0.35rem 0.7rem rgba(60, 40, 15, 0.28);
		transform: translate(-50%, -50%);
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease;
		pointer-events: none;
	}

	.nw-hub-art {
		display: block;
		width: 72%;
		height: 72%;
	}

	.nw-hub-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.nw-hub.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.26);
		animation: nw-hub-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes nw-hub-hop {
		0%,
		100% {
			transform: translate(-50%, -50%) scale(1);
		}
		38% {
			transform: translate(-50%, calc(-50% - 0.55rem)) scale(1.07) rotate(-2deg);
		}
		68% {
			transform: translate(-50%, calc(-50% + 0.04rem)) scale(1.01) rotate(1deg);
		}
	}

	.nw-hub.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26),
			0 0.35rem 0.7rem rgba(60, 40, 15, 0.28);
		animation: nw-hub-wobble 420ms ease-in-out 1;
	}

	@keyframes nw-hub-wobble {
		0%,
		100% {
			transform: translate(-50%, -50%) rotate(0deg);
		}
		20% {
			transform: translate(calc(-50% - 0.3rem), -50%) rotate(-4deg);
		}
		40% {
			transform: translate(calc(-50% + 0.28rem), -50%) rotate(4deg);
		}
		60% {
			transform: translate(calc(-50% - 0.22rem), -50%) rotate(-3deg);
		}
		80% {
			transform: translate(calc(-50% + 0.16rem), -50%) rotate(2deg);
		}
	}

	.nw-burst {
		left: 50%;
		top: 50%;
	}

	.nw-chip {
		position: absolute;
		right: 0.75rem;
		bottom: 0.65rem;
		z-index: 6;
		pointer-events: none;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.pa-win-art {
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

	.pa-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.pa-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pa-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.pa-win-stars span:nth-child(2) {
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

		.pa-prompt {
			font-size: 1.32rem;
		}

		.pa-hint {
			font-size: 0.82rem;
		}

		.pa-helper {
			font-size: 0.84rem;
		}

		.pa-stage {
			border-radius: 1.15rem;
		}

		.pa-chip {
			font-size: 0.64rem;
			padding: 0.1rem 0.42rem;
		}

		/* A mobile */
		.gg-stage {
			padding: 0.3rem 0.42rem 0.6rem;
		}

		.gg-arena {
			padding-top: 4.6rem;
			gap: 0.32rem;
		}

		.gg-subject {
			width: 4.4rem;
			height: 4.4rem;
		}

		.gg-gates {
			gap: 0.55rem;
		}

		.gg-gate {
			min-height: 6.8rem;
		}

		.gg-gate-arch {
			border-width: 0.32rem;
			border-bottom: none;
			box-shadow:
				0 0.22rem 0 #8f5b28,
				inset 0 0.12rem 0 rgba(255, 238, 210, 0.45);
		}

		.gg-gate-door {
			left: 0.36rem;
			right: 0.36rem;
			top: 0.38rem;
			bottom: 1.62rem;
		}

		.gg-gate .pa-mark {
			transform: scale(1.1);
		}

		.gg-gate-sign {
			font-size: 1rem;
			min-height: 1.72rem;
			padding: 0.1rem 0.55rem;
		}

		.gg-bunny {
			top: 0.8rem;
			left: 0.55rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.gg-sun {
			top: 0.65rem;
			right: 25%;
			width: 2.3rem;
			height: 2.3rem;
		}

		.gg-cloud-1 {
			top: 0.95rem;
			left: 23%;
			width: 3rem;
			height: 0.85rem;
		}

		.gg-cloud-2 {
			top: 2rem;
			left: 44%;
			width: 2.3rem;
			height: 0.7rem;
		}

		.gg-butterfly-1 {
			top: 1.45rem;
			left: 43%;
		}

		.gg-butterfly-2 {
			top: 2.4rem;
			left: 62%;
		}

		.gg-hill-1 {
			top: 2.9rem;
			height: 2.6rem;
		}

		.gg-hill-2 {
			top: 2.7rem;
			height: 2.8rem;
		}

		.gg-lawn {
			top: 4.25rem;
		}

		.gg-fence {
			top: 3.45rem;
			height: 1.9rem;
			left: 0.15rem;
			right: 0.15rem;
			gap: 0.24rem;
		}

		.gg-bloom,
		.gg-bloom-1,
		.gg-bloom-2 {
			width: 0.65rem;
			height: 0.65rem;
			box-shadow:
				0.34rem 0 0 -0.1rem #ffffff,
				-0.34rem 0 0 -0.1rem #ffffff,
				0 0.34rem 0 -0.1rem #ffffff,
				0 -0.34rem 0 -0.1rem #ffffff;
		}

		.gg-bloom-1 {
			left: 0.45rem;
			bottom: 0.35rem;
		}

		.gg-bloom-2 {
			right: 0.5rem;
			bottom: 0.4rem;
		}

		/* B mobile */
		.fg-stage {
			padding: 0.3rem 0.45rem 0.7rem;
		}

		.fg-bunny {
			top: 0.7rem;
			left: 0.55rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.fg-sun {
			top: 0.75rem;
			right: 0.9rem;
			width: 2rem;
			height: 2rem;
		}

		.fg-sprig {
			top: 0.55rem;
			right: 3.3rem;
			transform: scale(0.82);
			transform-origin: top right;
		}

		.fg-pencil {
			left: 0.6rem;
			bottom: 0.55rem;
			height: 3.3rem;
		}

		.fg-board {
			margin-top: 3.95rem;
		}

		.fg-card {
			width: 88%;
			padding: 0.7rem 0.7rem 1.3rem;
			gap: 0.35rem;
		}

		.fg-lens {
			width: 5.5rem;
			height: 5.5rem;
		}

		.fg-lens-handle {
			right: -0.8rem;
			bottom: -0.42rem;
			height: 1.6rem;
		}

		.fg-note {
			width: 80%;
		}

		.fg-stamp {
			top: 0.42rem;
			right: 0.35rem;
			font-size: 0.68rem;
			padding: 0.1rem 0.4rem;
		}

		.fg-tabs {
			width: 86%;
			gap: 0.3rem;
			margin-top: -0.5rem;
		}

		.fg-tab {
			min-height: 3rem;
			font-size: 0.96rem;
			padding: 0.42rem 0.3rem 0.34rem;
			gap: 0.25rem;
		}

		.fg-tab .pa-mark {
			width: 1.1rem;
			height: 1.1rem;
		}

		/* C mobile */
		.nw-stage {
			padding: 0.3rem 0.45rem 0.75rem;
		}

		.nw-bunny {
			top: 0.65rem;
			left: 0.55rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.nw-sun {
			top: 0.7rem;
			right: 0.9rem;
			width: 2rem;
			height: 2rem;
		}

		.nw-cloud {
			top: 1.1rem;
			left: 34%;
			width: 2.8rem;
			height: 0.8rem;
		}

		.nw-wheel-wrap {
			width: min(17.2rem, 90%);
			margin-top: 4.05rem;
		}

		.nw-halo {
			inset: -0.45rem;
		}

		.nw-hub {
			width: 5.3rem;
			height: 5.3rem;
		}

		.nw-half {
			padding: 0.45rem 0.5rem 0.15rem;
		}

		.nw-half[data-half='bottom'] {
			padding: 0.15rem 0.5rem 0.45rem;
		}

		.nw-half-label {
			font-size: 0.98rem;
		}

		.nw-half .pa-mark {
			width: 1.1rem;
			height: 1.1rem;
		}

		.nw-chip {
			right: 0.5rem;
			bottom: 0.5rem;
		}

		/* Win + shell mobile */
		.pa-win-cue {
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

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after {
			transition-duration: 0s !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.idle-bob-btn),
		.proto-shell :global(.plant-animal-art),
		.gg-sun,
		.gg-cloud,
		.gg-butterfly,
		.gg-bunny.hop,
		.gg-subject.good,
		.gg-subject.wrong,
		.gg-gate.good,
		.gg-gate.wrong,
		.gg-chip,
		.fg-sun,
		.fg-leaf,
		.fg-pencil,
		.fg-bunny.hop,
		.fg-card.good,
		.fg-card.wrong,
		.fg-stamp,
		.fg-tab.good,
		.fg-tab.wrong,
		.nw-sun,
		.nw-cloud,
		.nw-halo,
		.nw-bunny.hop,
		.nw-hub.good,
		.nw-hub.wrong,
		.nw-half.good,
		.nw-half.wrong,
		.nw-chip,
		.nw-needle,
		.pa-burst,
		.pa-spark,
		.pa-win-art,
		.pa-win-cue :global(svg) {
			animation: none !important;
		}

		.pa-burst {
			display: none !important;
		}

		.gg-bunny.hop,
		.fg-bunny.hop,
		.nw-bunny.hop {
			transform: none !important;
		}
	}
</style>
