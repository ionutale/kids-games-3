<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Land, water, air redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards
	 * mirroring the level ladder (levels 1, 4, 7, 10), reusing only shared
	 * LandWaterAirArt (real page art), BunnyFace (face.happy), FruitArt
	 * (apple + watermelon win card) and Confetti:
	 *   A Habitat landscape (hl-) — grassy bank, pond and sky zones in one scene.
	 *   B Bunny's sorting gates (sg-) — arched gates at a sorting station.
	 *   C Bunny's postcards (pp-) — picture postcards on the post-office desk.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { LAND_WATER_AIR_ROUNDS, type HabitatId } from '#lib/land-water-air.js';
	import {
		DEMO_BOARDS,
		HABITAT_SUBJECTS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		habitatLabelKey,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/land-water-air-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import LandWaterAirArt from '#lib/components/LandWaterAirArt.svelte';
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
	const FLAGS = Array.from({ length: 6 }, (_, i) => i);

	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/land-water-air', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: LAND_WATER_AIR_ROUNDS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<HabitatId | null>(null);
	let wrongValue = $state<HabitatId | null>(null);
	let misses = $state(0);
	let ready = $state(false);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
	);

	function labelFor(value: HabitatId): string {
		return m[habitatLabelKey(value)]();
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
		pips = Array.from({ length: LAND_WATER_AIR_ROUNDS }, () => false);
		done = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: HabitatId): void {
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
			// History API can be unavailable in embedded webviews; the switcher still works.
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
			if (isPrototypeKey(variant)) iteration = variant;
		} catch {
			// Ignore malformed URLs; variant A stays active.
		}
		ready = true;
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: (typeof DEMO_BOARDS)[number]): string {
		return `Board ${b.id} Level ${b.level} / ${b.subject} → ${b.answer} / ${b.options.length} options: ${b.options.map((option) => labelFor(option)).join(' / ')}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done
			? '—'
			: `Level ${current.level} · ${current.subject} → ${labelFor(current.answer)}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Picked ${labelFor(picked)} ✓`
				: wrongActive && picked !== null
					? `Picked ${labelFor(picked)}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="lwa-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="lwa-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done lwa-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="lwa-win-art" aria-hidden="true">
			<span class="lwa-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="lwa-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="lwa-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Land, water, air redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Land, water, air — mechanics</h1>
		<p>
			Learning goal: <strong>{m.habitat_desc()}</strong> Existing shape: an animal or vehicle is
			shown and the child taps where it goes with the localized prompt <code>habitat_prompt</code>
			(<strong class="proto-prompt">“{m.habitat_prompt()}”</strong>) and hint
			<code>habitat_hint</code>
			(<strong class="proto-hint">“{m.habitat_hint()}”</strong>). <code>LAND_WATER_AIR_LEVELS</code>
			sets the allowed <code>subjects</code> and <code>habitats</code> per level,
			<code>SUBJECT_ANSWER</code> maps each subject to land, water or air and
			<code>pickRounds</code>
			deals <code>LAND_WATER_AIR_ROUNDS</code> ({LAND_WATER_AIR_ROUNDS}) rounds with shuffled
			habitat
			<code>options</code>. This round prototypes three genuinely different mechanics over the same
			four demo boards mirroring the level ladder (levels 1, 4, 7, 10) and validated against
			<code>LAND_WATER_AIR_LEVELS</code>/<code>SUBJECT_ANSWER</code>/seeded <code>pickRounds</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Habitat landscape</strong>
			— a sunny panorama with sky, sun, clouds, hills, a grassy bank, a pond with drifting waves, flowers,
			butterflies and the shared Bunny as explorer; the animal or vehicle sits in a frame in the middle.
			Tap the named zone (land, water or air): a honey ring closes round the zone, a ✓ pops in, 6 sparks
			fly, the zone hops and Bunny hops.
			<strong>B Bunny's sorting gates</strong>
			— a cosy sorting station with a striped awning, bunting, a lamp, a conveyor belt carrying the animal
			or vehicle in a little cart and the shared Bunny as gatekeeper; one tall arched gate per habitat.
			Tap the named gate: the doors slide open, a honey ring closes round it, a ✓ pops in, 6 sparks fly
			and Bunny hops.
			<strong>C Bunny's postcards</strong>
			— a sunny post-office desk with airmail stripes, a desk lamp, a pen, a taped snapshot of the animal
			or vehicle and the shared Bunny as postie; one picture postcard per habitat with a mini scene and
			stamp. Tap the named postcard: a honey ring closes round it, a ✓ pops in, 6 sparks fly and Bunny
			hops. Every right answer gives localized <code>correctTap</code> “{m.correctTap()}” (<code>
				.feedback.good
			</code>), fills the honey pip after 140 ms and holds for 1040 ms (the pip waits empty until
			its fill and the board advances only when the hold ends); every wrong answer gives localized
			<code>tryAgain</code> “{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and
			a 900 ms lock on the options (no fail state, misses counted). The 4th-board win card shows
			<code>&lt;Confetti /&gt;</code> (skipped under reduced motion), realistic apple + watermelon
			in a dashed frame, 3 stars and {m.replay()}. Shared art only: <code>LandWaterAirArt</code>
			(the real page art for all 9 subjects), <code>BunnyFace</code> (<code>face.happy</code>),
			<code>FruitArt</code>
			(apple + watermelon) and <code>Confetti</code> — existing shared components and art keys, no new
			art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Land, water, air mechanics">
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
				<h2 class="proto-title">{m.habitat_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips lwa-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip lwa-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="lwa-prompt">{m.habitat_prompt()}</p>
				<p class="lwa-hint">{m.habitat_hint()}</p>
				<p class="lwa-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Habitat landscape (hl-) ───────────────────────────── -->
				<div
					class="lwa-stage hl-stage"
					data-mechanic="A"
					data-variant="A"
					data-ready={ready}
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-subject={current.subject}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done ? '' : (picked ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="hl-sky" aria-hidden="true">
							<span class="hl-sun"></span>
							<span class="hl-cloud hl-cloud-1"></span>
							<span class="hl-cloud hl-cloud-2"></span>
							<span class="hl-butterfly hl-butterfly-1"></span>
							<span class="hl-butterfly hl-butterfly-2"></span>
						</div>
						<div class="hl-hills" aria-hidden="true">
							<span class="hl-hill hl-hill-1"></span>
							<span class="hl-hill hl-hill-2"></span>
						</div>
						<div class="hl-bunny lwa-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="hl-traveller">
							<span class="lwa-art hl-traveller-art" aria-hidden="true">
								<LandWaterAirArt subject={current.subject} />
							</span>
						</div>
						<div
							class="hl-zones"
							role="group"
							aria-label={m.habitat_prompt()}
							style={`--zones:${current.options.length}`}
						>
							{#each current.options as option (option)}
								{@const chosen = correct && picked === option}
								<button
									type="button"
									class="lwa-option hl-zone hl-zone-{option}"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									class:dim={correct && !chosen}
									data-option={option}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="hl-zone-art" aria-hidden="true">
										{#if option === 'land'}
											<i class="hl-land-hill"></i>
											<i class="hl-land-tuft hl-land-tuft-1"></i>
											<i class="hl-land-tuft hl-land-tuft-2"></i>
											<i class="hl-land-flower hl-land-flower-1"></i>
											<i class="hl-land-flower hl-land-flower-2"></i>
										{:else if option === 'water'}
											<i class="hl-water-wave hl-water-wave-1"></i>
											<i class="hl-water-wave hl-water-wave-2"></i>
											<i class="hl-water-sparkle hl-water-sparkle-1"></i>
											<i class="hl-water-sparkle hl-water-sparkle-2"></i>
										{:else}
											<i class="hl-air-cloud hl-air-cloud-1"></i>
											<i class="hl-air-cloud hl-air-cloud-2"></i>
											<i class="hl-air-bird"></i>
										{/if}
									</span>
									<span class="hl-zone-label lwa-option-label">{labelFor(option)}</span>
									{#if chosen}
										<span class="lwa-check hl-check" aria-hidden="true">✓</span>
										{@render sparks('hl-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Bunny's sorting gates (sg-) ───────────────────────── -->
				<div
					class="lwa-stage sg-stage"
					data-mechanic="B"
					data-variant="B"
					data-ready={ready}
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-subject={current.subject}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done ? '' : (picked ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sg-hall" aria-hidden="true">
							<span class="sg-awning"></span>
							<span class="sg-lamp"></span>
							<span class="sg-bunting">
								{#each FLAGS as flag (flag)}
									<i></i>
								{/each}
							</span>
						</div>
						<div class="sg-top">
							<div class="sg-bunny lwa-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="sg-belt">
								<span class="sg-belt-track" aria-hidden="true"></span>
								<div class="sg-cart">
									<span class="lwa-art sg-cart-art" aria-hidden="true">
										<LandWaterAirArt subject={current.subject} />
									</span>
								</div>
							</div>
						</div>
						<div
							class="sg-gates"
							role="group"
							aria-label={m.habitat_prompt()}
							style={`--zones:${current.options.length}`}
						>
							{#each current.options as option (option)}
								{@const chosen = correct && picked === option}
								<button
									type="button"
									class="lwa-option sg-gate sg-gate-{option}"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									class:dim={correct && !chosen}
									data-option={option}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="sg-gate-arch" aria-hidden="true">
										<span class="sg-gate-interior"></span>
										<span class="sg-gate-door sg-gate-door-l"></span>
										<span class="sg-gate-door sg-gate-door-r"></span>
										<span class="sg-gate-icon"></span>
									</span>
									<span class="sg-gate-label lwa-option-label">{labelFor(option)}</span>
									{#if chosen}
										<span class="lwa-check sg-check" aria-hidden="true">✓</span>
										{@render sparks('sg-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Bunny's postcards (pp-) ───────────────────────────── -->
				<div
					class="lwa-stage pp-stage"
					data-mechanic="C"
					data-variant="C"
					data-ready={ready}
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-subject={current.subject}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done ? '' : (picked ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="pp-desk" aria-hidden="true">
							<span class="pp-airmail"></span>
							<span class="pp-lamp"></span>
							<span class="pp-pen"></span>
						</div>
						<div class="pp-top">
							<div class="pp-photo">
								<span class="pp-photo-tape" aria-hidden="true"></span>
								<span class="lwa-art pp-photo-art" aria-hidden="true">
									<LandWaterAirArt subject={current.subject} />
								</span>
							</div>
							<div class="pp-bunny lwa-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
						<div
							class="pp-cards"
							role="group"
							aria-label={m.habitat_prompt()}
							style={`--zones:${current.options.length}`}
						>
							{#each current.options as option (option)}
								{@const chosen = correct && picked === option}
								<button
									type="button"
									class="lwa-option pp-card pp-card-{option}"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									class:dim={correct && !chosen}
									data-option={option}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="pp-card-pic" aria-hidden="true">
										<span class="pp-card-scene"></span>
										<span class="pp-stamp"></span>
									</span>
									<span class="pp-card-label lwa-option-label">{labelFor(option)}</span>
									<span class="pp-card-lines" aria-hidden="true"></span>
									{#if chosen}
										<span class="lwa-check pp-mark" aria-hidden="true">✓</span>
										{@render sparks('pp-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback lwa-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Land, water, air">
		<h2>
			Shared art reused
			<small>
				All 9 <code>LandWaterAirArt</code> subjects, <code>BunnyFace</code> (<code>
					face.happy
				</code>),
				<code>FruitArt</code> apple + watermelon and <code>Confetti</code> — no new art keys or messages
				in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each HABITAT_SUBJECTS as subject, index (subject)}
				<figure class="cue-item" data-art={`subject:${subject}`}>
					<span class="cue-art"><LandWaterAirArt {subject} /></span>
					<figcaption>
						<code>subject: {subject}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-art="fruit:apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="fruit:watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" i={2} /></span>
				<figcaption>
					<code>fruit.watermelon</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="face:happy">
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
		padding-bottom: 4.2rem;
	}

	.proto-banner {
		margin: 1rem 0 0.85rem;
		padding: 1.1rem 1.35rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #eef8ff);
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
		padding: 1.05rem 1.15rem 0.7rem;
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

	.lwa-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.lwa-pips .lwa-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.lwa-pips .lwa-pip.full {
		transform: scale(1.12);
	}

	.lwa-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.45rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.lwa-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.lwa-helper {
		margin: 0.4rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.32rem 0.6rem;
		border-radius: 0.8rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
	}

	.lwa-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.lwa-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared mechanics ─────────────────────────────────────────────────── */
	.lwa-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.lwa-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #eef8ff);
		padding: 0.35rem;
	}

	.lwa-art {
		display: grid;
		place-items: center;
		overflow: hidden;
	}

	.lwa-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.lwa-art :global(.habitat-subject) {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
	}

	.lwa-option {
		position: relative;
		cursor: pointer;
		font: inherit;
		color: var(--ink);
		border: 3px solid transparent;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			border-color 180ms ease,
			opacity 180ms ease,
			filter 180ms ease;
	}

	.lwa-option:disabled {
		cursor: default;
	}

	.lwa-option.good {
		z-index: 5;
		animation: lwa-zone-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.lwa-option.wrong {
		z-index: 5;
		animation: lwa-wobble 420ms ease-in-out 1;
	}

	.lwa-option.dim {
		opacity: 0.55;
		filter: saturate(0.75);
	}

	.lwa-check {
		position: absolute;
		top: -0.5rem;
		right: -0.42rem;
		z-index: 7;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.9rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.3);
		pointer-events: none;
		animation: lwa-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.lwa-burst {
		position: absolute;
		display: block;
		left: 50%;
		top: 45%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.lwa-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: lwa-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.lwa-spark:nth-child(2n) {
		background: #ffd166;
	}

	.lwa-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.lwa-feedback {
		margin-bottom: 0.25rem;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.lwa-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.lwa-bunny.hop {
		animation: lwa-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── Shared keyframes ──────────────────────────────────────────────────── */
	@keyframes lwa-sun-pulse {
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

	@keyframes lwa-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes lwa-butterfly-flutter {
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

	@keyframes lwa-wave-drift {
		from {
			transform: translateX(-0.55rem);
		}
		to {
			transform: translateX(0.55rem);
		}
	}

	@keyframes lwa-flag-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes lwa-lamp-blink {
		0%,
		100% {
			opacity: 0.65;
			transform: scale(0.96);
		}
		50% {
			opacity: 1;
			transform: scale(1.05);
		}
	}

	@keyframes lwa-belt-scroll {
		from {
			background-position: 0 0;
		}
		to {
			background-position: 1.4rem 0;
		}
	}

	@keyframes lwa-zone-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.55rem) scale(1.04) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.02);
		}
	}

	@keyframes lwa-wobble {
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
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	@keyframes lwa-pop {
		from {
			opacity: 0;
			transform: scale(0.45) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes lwa-spark-fly {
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

	@keyframes lwa-bunny-hop {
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

	/* ── A — Habitat landscape (hl-) ──────────────────────────────────────── */
	.hl-stage {
		background: linear-gradient(
			180deg,
			#a9dcff 0%,
			#d6efff 34%,
			#c7ebff 46%,
			#b7e29a 60%,
			#8fc46e 100%
		);
		padding: 5.7rem 0.55rem 0.7rem;
	}

	.hl-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.hl-sun {
		position: absolute;
		top: 0.65rem;
		right: 17%;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: lwa-sun-pulse 3.6s ease-in-out infinite;
	}

	.hl-cloud {
		position: absolute;
		width: 4rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.2rem 0.32rem 0 -0.2rem #ffffff,
			-1rem 0.32rem 0 -0.28rem #ffffff;
		animation: lwa-cloud-drift 11s ease-in-out infinite alternate;
	}

	.hl-cloud-1 {
		top: 1.15rem;
		left: 19%;
	}

	.hl-cloud-2 {
		top: 2.4rem;
		left: 46%;
		width: 3rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.hl-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: lwa-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.hl-butterfly::before,
	.hl-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.hl-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.hl-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.hl-butterfly-1 {
		top: 1.5rem;
		left: 36%;
	}

	.hl-butterfly-2 {
		top: 2.8rem;
		left: 57%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.hl-hills {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.hl-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.hl-hill-1 {
		top: 3.4rem;
		left: -8%;
		width: 62%;
		height: 3.9rem;
		background: #b4dd8c;
	}

	.hl-hill-2 {
		top: 3rem;
		right: -10%;
		width: 68%;
		height: 4.3rem;
		background: #9fd175;
	}

	.hl-bunny {
		position: absolute;
		top: 1rem;
		left: 1.15rem;
		z-index: 4;
		width: 4.2rem;
		height: 4.2rem;
	}

	.hl-traveller {
		position: relative;
		z-index: 3;
		display: grid;
		place-items: center;
		width: 5.4rem;
		height: 5.4rem;
		margin: 0 auto 0.6rem;
		border-radius: 1.3rem;
		border: 2px solid #e6d3b4;
		background: #fffdf7;
		box-shadow: 0 0.45rem 0.9rem rgba(80, 55, 20, 0.22);
	}

	.hl-traveller-art {
		width: 4.4rem;
		height: 4.4rem;
	}

	.hl-zones {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(var(--zones, 2), minmax(0, 1fr));
		gap: 0.55rem;
		max-width: 34rem;
		margin: 0 auto;
		align-items: stretch;
	}

	.hl-zone {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.25rem;
		min-width: 44px;
		min-height: 6.7rem;
		padding: 0.55rem 0.35rem 0.5rem;
		border-radius: 1.15rem;
		border-color: #fffdf7;
		box-shadow:
			0 0.3rem 0.6rem rgba(50, 70, 30, 0.22),
			inset 0 -0.35rem 0 rgba(0, 0, 0, 0.08);
	}

	.hl-zone-land {
		background: linear-gradient(180deg, #9ed672 0%, #74b854 55%, #5aa148 100%);
	}

	.hl-zone-water {
		background: linear-gradient(180deg, #8fd3ff 0%, #4fa9e6 52%, #2f7fc4 100%);
	}

	.hl-zone-air {
		background: linear-gradient(180deg, #7cc4f5 0%, #b8e3ff 60%, #eaf7ff 100%);
	}

	.hl-zone-art {
		position: absolute;
		inset: 0;
		overflow: hidden;
		border-radius: 0.85rem;
		pointer-events: none;
	}

	.hl-land-hill {
		position: absolute;
		left: 8%;
		right: 8%;
		bottom: -38%;
		height: 92%;
		border-radius: 50% 50% 0 0;
		background: #4f9a45;
		opacity: 0.72;
	}

	.hl-land-tuft {
		position: absolute;
		bottom: 0.45rem;
		width: 0.34rem;
		height: 0.8rem;
		border-radius: 999px 999px 0 0;
		background: #3c8438;
	}

	.hl-land-tuft-1 {
		left: 14%;
		transform: rotate(-14deg);
	}

	.hl-land-tuft-2 {
		right: 14%;
		transform: rotate(14deg);
	}

	.hl-land-flower {
		position: absolute;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 34%, #fffdf7 36% 100%);
		box-shadow: 0 0 0.2rem rgba(255, 255, 255, 0.5);
	}

	.hl-land-flower-1 {
		top: 0.55rem;
		left: 22%;
	}

	.hl-land-flower-2 {
		top: 0.85rem;
		right: 20%;
	}

	.hl-water-wave {
		position: absolute;
		left: -25%;
		right: -25%;
		height: 46%;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.26);
		animation: lwa-wave-drift 3.2s ease-in-out infinite alternate;
	}

	.hl-water-wave-1 {
		bottom: 18%;
	}

	.hl-water-wave-2 {
		bottom: 2%;
		opacity: 0.65;
		animation-direction: alternate-reverse;
		animation-duration: 4s;
	}

	.hl-water-sparkle {
		position: absolute;
		width: 0.9rem;
		height: 0.16rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.75);
	}

	.hl-water-sparkle-1 {
		top: 0.85rem;
		left: 22%;
		transform: rotate(-12deg);
	}

	.hl-water-sparkle-2 {
		top: 1.35rem;
		right: 20%;
		transform: rotate(10deg);
	}

	.hl-air-cloud {
		position: absolute;
		height: 0.8rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.92);
		box-shadow:
			0.75rem 0.22rem 0 -0.16rem #ffffff,
			-0.65rem 0.22rem 0 -0.2rem #ffffff;
	}

	.hl-air-cloud-1 {
		top: 0.8rem;
		left: 14%;
		width: 2.2rem;
	}

	.hl-air-cloud-2 {
		top: 1.5rem;
		right: 12%;
		width: 1.7rem;
		height: 0.65rem;
	}

	.hl-air-bird {
		position: absolute;
		top: 0.55rem;
		left: 46%;
		width: 1rem;
		height: 0.5rem;
		border-top: 2px solid #4a6f96;
		border-radius: 50% 50% 0 0;
		transform: rotate(-8deg);
	}

	.hl-zone-label {
		position: relative;
		z-index: 2;
		display: inline-flex;
		align-items: center;
		padding: 0.16rem 0.62rem;
		border-radius: 999px;
		background: #fffdf7;
		color: #4a342e;
		font-weight: 800;
		font-size: 0.95rem;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.15rem 0.3rem rgba(40, 30, 10, 0.2);
	}

	.hl-zone.good {
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.35),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.25);
	}

	.hl-zone.wrong {
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.28);
	}

	/* ── B — Bunny's sorting gates (sg-) ──────────────────────────────────── */
	.sg-stage {
		background: linear-gradient(180deg, #ffe8c4 0%, #fff3dd 34%, #f2d3a8 62%, #d9a363 100%);
		padding: 0.75rem 0.55rem 0.8rem;
	}

	.sg-hall {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.sg-awning {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 1.05rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 1.7rem, #fff7ec 1.7rem 3.4rem);
		border-bottom: 2px solid rgba(140, 60, 30, 0.18);
		box-shadow: 0 0.2rem 0.4rem rgba(80, 40, 20, 0.14);
	}

	.sg-lamp {
		position: absolute;
		top: 1.55rem;
		left: 50%;
		width: 2.6rem;
		height: 2.6rem;
		margin-left: -1.3rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 236, 160, 0.9) 0 24%,
			rgba(255, 222, 120, 0.4) 42%,
			transparent 70%
		);
		animation: lwa-lamp-blink 2.4s ease-in-out infinite;
	}

	.sg-bunting {
		position: absolute;
		top: 1.25rem;
		left: 5%;
		right: 5%;
		display: flex;
		justify-content: space-between;
		z-index: 2;
	}

	.sg-bunting::before {
		content: '';
		position: absolute;
		left: -1%;
		right: -1%;
		top: -0.1rem;
		height: 2px;
		background: #b98a5a;
	}

	.sg-bunting i {
		position: relative;
		width: 1rem;
		height: 1.05rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: 50% 0;
		animation: lwa-flag-sway 2.8s ease-in-out infinite;
	}

	.sg-bunting i:nth-child(2n) {
		background: #5aa9e6;
		animation-delay: -0.5s;
	}

	.sg-bunting i:nth-child(3n) {
		background: #6aa84f;
		animation-delay: -1.1s;
	}

	.sg-bunting i:nth-child(4n) {
		background: #9b7ed9;
		animation-delay: -1.7s;
	}

	.sg-top {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-end;
		gap: 0.4rem;
		padding: 1.75rem 0.3rem 0;
	}

	.sg-bunny {
		flex: none;
		width: 3.7rem;
		height: 3.7rem;
		margin-bottom: 0.3rem;
	}

	.sg-belt {
		position: relative;
		flex: 1;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		min-width: 0;
		height: 4.6rem;
	}

	.sg-belt-track {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1.25rem;
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #6b4a35 0 0.7rem, #8a6247 0.7rem 1.4rem);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.22),
			0 0.2rem 0.35rem rgba(60, 35, 15, 0.25);
		animation: lwa-belt-scroll 2s linear infinite;
	}

	.sg-cart {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
		margin-bottom: 0.95rem;
		border-radius: 1rem;
		border: 2px solid #e6d3b4;
		background: #fffdf7;
		box-shadow: 0 0.3rem 0.6rem rgba(80, 50, 20, 0.25);
	}

	.sg-cart-art {
		width: 3.5rem;
		height: 3.5rem;
	}

	.sg-gates {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(var(--zones, 2), minmax(0, 1fr));
		gap: 0.55rem;
		max-width: 32rem;
		margin: 0.55rem auto 0;
		align-items: stretch;
	}

	.sg-gate {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		min-width: 44px;
		min-height: 9.2rem;
		padding: 0.5rem 0.3rem 0.55rem;
		border-radius: 1.1rem 1.1rem 0.6rem 0.6rem;
		border-color: #b07436;
		background: linear-gradient(180deg, #f6e3c6, #e0b77e);
		box-shadow:
			0 0.3rem 0 #9a6a3a,
			0 0.5rem 0.8rem rgba(80, 50, 20, 0.22);
	}

	.sg-gate-arch {
		position: relative;
		display: block;
		width: 100%;
		height: 4.7rem;
		border-radius: 999px 999px 0.5rem 0.5rem;
		overflow: hidden;
		border: 2px solid rgba(74, 52, 46, 0.28);
		box-shadow: inset 0 0.25rem 0.4rem rgba(0, 0, 0, 0.14);
	}

	.sg-gate-land .sg-gate-arch {
		background: linear-gradient(180deg, #a8dc84, #6fb552);
	}

	.sg-gate-water .sg-gate-arch {
		background: linear-gradient(180deg, #9bd8ff, #3f97d8);
	}

	.sg-gate-air .sg-gate-arch {
		background: linear-gradient(180deg, #bfe6ff, #ffe08a);
	}

	.sg-gate-interior {
		position: absolute;
		inset: 0;
		background: radial-gradient(
			circle at 50% 46%,
			rgba(255, 250, 225, 0.95) 0 34%,
			rgba(255, 250, 225, 0.25) 62%,
			transparent 78%
		);
	}

	.sg-gate-door {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 50%;
		background: rgba(255, 253, 247, 0.34);
		transition: transform 240ms ease;
		z-index: 2;
	}

	.sg-gate-door-l {
		left: 0;
		border-right: 2px dashed rgba(74, 52, 46, 0.24);
		transform-origin: left bottom;
	}

	.sg-gate-door-r {
		right: 0;
		border-left: 2px dashed rgba(74, 52, 46, 0.24);
		transform-origin: right bottom;
	}

	.sg-gate.good .sg-gate-door-l {
		transform: translateX(-38%) rotate(-10deg);
	}

	.sg-gate.good .sg-gate-door-r {
		transform: translateX(38%) rotate(10deg);
	}

	.sg-gate-icon {
		position: absolute;
		left: 50%;
		top: 50%;
		z-index: 3;
		width: 2rem;
		height: 2rem;
		margin: -1rem 0 0 -1rem;
		border-radius: 999px;
		background: #fffdf7;
		box-shadow: 0 0.15rem 0.3rem rgba(60, 35, 15, 0.25);
	}

	.sg-gate-icon::before,
	.sg-gate-icon::after {
		content: '';
		position: absolute;
	}

	/* land icon: little hill */
	.sg-gate-land .sg-gate-icon::before {
		left: 0.35rem;
		right: 0.35rem;
		bottom: 0.42rem;
		height: 0.72rem;
		border-radius: 999px 999px 0.2rem 0.2rem;
		background: #6fb552;
	}

	/* water icon: two waves */
	.sg-gate-water .sg-gate-icon::before {
		left: 0.3rem;
		right: 0.3rem;
		top: 0.55rem;
		height: 0.28rem;
		border-radius: 999px;
		background: #3f97d8;
		box-shadow: 0 0.42rem 0 #7cc4f5;
	}

	/* air icon: cloud */
	.sg-gate-air .sg-gate-icon::before {
		left: 0.32rem;
		top: 0.68rem;
		width: 1.1rem;
		height: 0.55rem;
		border-radius: 999px;
		background: #7cc4f5;
	}

	.sg-gate-air .sg-gate-icon::after {
		left: 0.6rem;
		top: 0.46rem;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #7cc4f5;
	}

	.sg-gate-label {
		position: relative;
		z-index: 2;
		display: inline-flex;
		align-items: center;
		padding: 0.14rem 0.6rem;
		border-radius: 999px;
		background: #fffdf7;
		color: #4a342e;
		font-weight: 800;
		font-size: 0.95rem;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.12rem 0.25rem rgba(60, 40, 20, 0.2);
	}

	.sg-gate.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.35),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.28);
	}

	.sg-gate.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.28);
	}

	/* ── C — Bunny's postcards (pp-) ──────────────────────────────────────── */
	.pp-stage {
		background: linear-gradient(180deg, #fff3dd 0%, #ffe8c4 40%, #e9c693 100%);
		padding: 0.7rem 0.55rem 0.85rem;
	}

	.pp-desk {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.pp-airmail {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 0.7rem;
		background: repeating-linear-gradient(
			135deg,
			#e4574f 0 0.65rem,
			#fffdf7 0.65rem 1.05rem,
			#5aa9e6 1.05rem 1.7rem,
			#fffdf7 1.7rem 2.1rem
		);
		box-shadow: 0 0.16rem 0.3rem rgba(80, 50, 20, 0.15);
	}

	.pp-lamp {
		position: absolute;
		top: 1.1rem;
		right: 1rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 245, 190, 0.95) 0 22%,
			rgba(255, 224, 138, 0.42) 46%,
			transparent 72%
		);
		animation: lwa-sun-pulse 3.6s ease-in-out infinite;
	}

	.pp-pen {
		position: absolute;
		right: 1.15rem;
		bottom: 0.9rem;
		width: 0.42rem;
		height: 3.2rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #5aa9e6 0 62%, #4a342e 62% 74%, #f5a623 74% 100%);
		transform: rotate(24deg);
		box-shadow: 0 0.2rem 0.35rem rgba(80, 50, 20, 0.22);
	}

	.pp-top {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
		padding: 0.55rem 0.2rem 0.2rem;
	}

	.pp-photo {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 5.4rem;
		height: 6rem;
		padding: 0.35rem 0.35rem 1rem;
		border-radius: 0.35rem;
		background: #fffdf7;
		box-shadow: 0 0.4rem 0.8rem rgba(80, 50, 20, 0.25);
		transform: rotate(-2deg);
	}

	.pp-photo-tape {
		position: absolute;
		top: -0.45rem;
		left: 50%;
		width: 2.2rem;
		height: 0.7rem;
		margin-left: -1.1rem;
		border-radius: 2px;
		background: rgba(245, 166, 35, 0.72);
		transform: rotate(3deg);
		box-shadow: 0 0.1rem 0.2rem rgba(80, 50, 20, 0.18);
	}

	.pp-photo-art {
		width: 4.55rem;
		height: 4.55rem;
		border-radius: 0.25rem;
		background: linear-gradient(160deg, #d8f0ff, #fff3d6);
	}

	.pp-bunny {
		width: 4.2rem;
		height: 4.2rem;
	}

	.pp-cards {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(var(--zones, 2), minmax(0, 1fr));
		gap: 0.55rem;
		max-width: 32rem;
		margin: 0.45rem auto 0;
		align-items: stretch;
	}

	.pp-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
		min-width: 44px;
		min-height: 8.7rem;
		padding: 0.4rem 0.35rem 0.55rem;
		border-radius: 0.85rem;
		border-color: #fffdf7;
		background: #fffdf7;
		box-shadow: 0 0.3rem 0.6rem rgba(80, 50, 20, 0.22);
	}

	.pp-card-pic {
		position: relative;
		display: block;
		width: 100%;
		height: 4.1rem;
		border-radius: 0.5rem;
		overflow: hidden;
		border: 1px solid rgba(74, 52, 46, 0.15);
	}

	.pp-card-scene {
		position: absolute;
		inset: 0;
	}

	.pp-card-land .pp-card-scene {
		background:
			radial-gradient(70% 95% at 50% 104%, #5aa148 0 62%, transparent 63%),
			radial-gradient(46% 70% at 84% 104%, #74b854 0 60%, transparent 61%),
			linear-gradient(180deg, #c6eaff 0 48%, #9ed672 48% 100%);
	}

	.pp-card-water .pp-card-scene {
		background:
			radial-gradient(28% 16% at 30% 42%, rgba(255, 255, 255, 0.7) 0 70%, transparent 72%),
			radial-gradient(34% 18% at 72% 64%, rgba(255, 255, 255, 0.55) 0 70%, transparent 72%),
			repeating-linear-gradient(180deg, #8fd3ff 0 0.42rem, #59b0e8 0.42rem 0.84rem);
	}

	.pp-card-air .pp-card-scene {
		background:
			radial-gradient(circle at 78% 28%, #ffe08a 0 14%, transparent 15%),
			radial-gradient(50% 30% at 30% 44%, #ffffff 0 70%, transparent 71%),
			radial-gradient(42% 26% at 64% 68%, #ffffff 0 70%, transparent 71%),
			linear-gradient(180deg, #8fd0fa, #d9f0ff);
	}

	.pp-stamp {
		position: absolute;
		top: 0.25rem;
		right: 0.25rem;
		width: 1.1rem;
		height: 1.3rem;
		border-radius: 0.15rem;
		border: 2px dashed #e4574f;
		background: #fffdf7;
		box-shadow: 0 0.1rem 0.2rem rgba(80, 50, 20, 0.2);
	}

	.pp-card-label {
		display: inline-flex;
		align-items: center;
		padding: 0.08rem 0.5rem;
		border-radius: 999px;
		background: #fff7e8;
		border: 1px solid #efd9b8;
		color: #4a342e;
		font-weight: 800;
		font-size: 0.95rem;
		line-height: 1.3;
		white-space: nowrap;
	}

	.pp-card-lines {
		display: block;
		width: 70%;
		height: 0.5rem;
		background: repeating-linear-gradient(180deg, #d9c7ab 0 1.5px, transparent 1.5px 0.25rem);
		opacity: 0.8;
	}

	.pp-card.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.35),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.25);
	}

	.pp-card.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.28);
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.lwa-win-art {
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

	.lwa-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.lwa-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.lwa-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.lwa-win-stars span:nth-child(2) {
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
		flex: none;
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
		grid-template-columns: repeat(auto-fit, minmax(4.4rem, 1fr));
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
		.proto-banner {
			padding: 0.9rem 0.85rem;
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
			font-size: 0.78rem;
		}

		.proto-tab-copy small {
			font-size: 0.66rem;
		}

		.proto-play-card {
			padding: 0.95rem 0.8rem 0.8rem;
		}

		.proto-title {
			font-size: 1.5rem;
		}

		.lwa-prompt {
			font-size: 1.22rem;
		}

		.lwa-hint {
			font-size: 0.8rem;
		}

		.lwa-helper {
			font-size: 0.84rem;
		}

		.lwa-stage {
			border-radius: 1.15rem;
		}

		/* A */
		.hl-stage {
			padding: 4.9rem 0.4rem 0.55rem;
		}

		.hl-bunny {
			top: 0.85rem;
			left: 0.6rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.hl-sun {
			top: 0.55rem;
			right: 13%;
			width: 2.3rem;
			height: 2.3rem;
		}

		.hl-cloud-1 {
			top: 1rem;
			left: 23%;
			width: 3rem;
			height: 0.85rem;
		}

		.hl-cloud-2 {
			top: 2rem;
			left: 46%;
			width: 2.2rem;
			height: 0.66rem;
		}

		.hl-butterfly-1 {
			top: 1.35rem;
			left: 44%;
			width: 0.8rem;
			height: 0.6rem;
		}

		.hl-butterfly-2 {
			top: 2.5rem;
			left: 63%;
			width: 0.8rem;
			height: 0.6rem;
		}

		.hl-hill-1 {
			top: 3rem;
			height: 3rem;
		}

		.hl-hill-2 {
			top: 2.7rem;
			height: 3.3rem;
		}

		.hl-traveller {
			width: 4.5rem;
			height: 4.5rem;
			margin-bottom: 0.5rem;
		}

		.hl-traveller-art {
			width: 3.7rem;
			height: 3.7rem;
		}

		.hl-zones {
			gap: 0.4rem;
		}

		.hl-zone {
			min-height: 5.9rem;
			padding: 0.45rem 0.2rem 0.4rem;
			border-radius: 0.95rem;
		}

		.hl-zone-label {
			font-size: 0.82rem;
			padding: 0.12rem 0.44rem;
		}

		.hl-air-bird {
			display: none;
		}

		/* B */
		.sg-stage {
			padding: 0.65rem 0.4rem 0.7rem;
		}

		.sg-bunting i {
			width: 0.8rem;
			height: 0.9rem;
		}

		.sg-top {
			padding: 1.55rem 0.2rem 0;
			gap: 0.3rem;
		}

		.sg-bunny {
			width: 3.1rem;
			height: 3.1rem;
		}

		.sg-cart {
			width: 3.7rem;
			height: 3.7rem;
		}

		.sg-cart-art {
			width: 3rem;
			height: 3rem;
		}

		.sg-gates {
			gap: 0.4rem;
			margin-top: 0.45rem;
		}

		.sg-gate {
			min-height: 8.2rem;
			padding: 0.4rem 0.2rem 0.45rem;
			border-radius: 0.95rem 0.95rem 0.5rem 0.5rem;
		}

		.sg-gate-arch {
			height: 4.15rem;
		}

		.sg-gate-label {
			font-size: 0.82rem;
			padding: 0.1rem 0.44rem;
		}

		/* C */
		.pp-stage {
			padding: 0.6rem 0.4rem 0.7rem;
		}

		.pp-top {
			gap: 0.5rem;
			padding: 0.45rem 0.1rem 0.15rem;
		}

		.pp-photo {
			width: 4.7rem;
			height: 5.25rem;
		}

		.pp-photo-art {
			width: 4rem;
			height: 4rem;
		}

		.pp-bunny {
			width: 3.5rem;
			height: 3.5rem;
		}

		.pp-cards {
			gap: 0.4rem;
			margin-top: 0.35rem;
		}

		.pp-card {
			min-height: 7.8rem;
			padding: 0.32rem 0.25rem 0.45rem;
		}

		.pp-card-pic {
			height: 3.6rem;
		}

		.pp-card-label {
			font-size: 0.82rem;
			padding: 0.06rem 0.4rem;
		}

		.pp-pen {
			display: none;
		}

		.lwa-check {
			width: 1.4rem;
			height: 1.4rem;
			font-size: 0.8rem;
			top: -0.42rem;
			right: -0.32rem;
		}

		.lwa-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.cue-grid {
			grid-template-columns: repeat(auto-fit, minmax(3.7rem, 1fr));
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
		.hl-sun,
		.hl-cloud,
		.hl-butterfly,
		.hl-water-wave,
		.sg-lamp,
		.sg-belt-track,
		.sg-bunting i,
		.pp-lamp,
		.lwa-bunny.hop,
		.lwa-option.good,
		.lwa-option.wrong,
		.lwa-check,
		.lwa-burst,
		.lwa-spark,
		.lwa-win-cue :global(svg) {
			animation: none !important;
		}

		.lwa-burst {
			display: none !important;
		}

		.lwa-option.good,
		.lwa-option.wrong,
		.lwa-bunny.hop {
			transform: none !important;
		}

		.sg-gate.good .sg-gate-door-l,
		.sg-gate.good .sg-gate-door-r {
			transform: none !important;
		}
	}
</style>
