<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Day or night animal redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared BatchSceneArt
	 * (day-night-animal scenes), BunnyFace (face.happy), FruitArt (apple +
	 * watermelon) and Confetti:
	 *   A Peekaboo sky (sky-) — round porthole with the animal, two sky tiles; the
	 *     window changes to day or night.
	 *   B Puppet doors (pdp-) — wooden puppet theatre with curtain doors; the
	 *     chosen curtain swings open in a burst of light.
	 *   C Habitat trail (tr-) — split sunny valley / moonlit forest panels; the
	 *     animal token flies down the trail into the chosen habitat.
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
		boardSummary,
		isPrototypeKey,
		mechanicConfig,
		optionSide,
		sceneArtKey,
		type DayNightDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/day-night-animal-prototype.js';
	import { DAY_NIGHT_ANIMAL_ROUNDS, type DnaId } from '#lib/day-night-animal.js';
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
	const SKY_STARS = [
		{ x: '31%', y: '0.65rem', d: 0 },
		{ x: '43%', y: '1.85rem', d: 300 },
		{ x: '52%', y: '0.75rem', d: 520 },
		{ x: '61%', y: '2.05rem', d: 160 },
		{ x: '71%', y: '0.95rem', d: 640 },
		{ x: '24%', y: '2.35rem', d: 420 }
	] as const;
	const FRILLS = Array.from({ length: 8 }, (_, i) => i);
	const FLOOR_BOARDS = [0, 1, 2];

	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/day-night-animal', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<DnaId | null>(null);
	let wrongValue = $state<DnaId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.dna_prompt());
	const hintText = $derived(m.dna_hint());
	const answerLabel = $derived(labelFor(current.answer));
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
	);

	function labelFor(value: DnaId): string {
		return value === 'day' ? m.dna_day() : m.dna_night();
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

	function answer(option: DnaId): void {
		if (!alive || done || feedback !== null) return;
		if (option === current.answer) {
			picked = option;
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
			picked = option;
			wrongValue = option;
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

	// ── Variant boot from ?variant=A|B|C + switcher ──────────────────────────
	let mounted = $state(false);
	onMount(() => {
		try {
			const variant = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(variant) && variant !== iteration) {
				iteration = variant;
				start();
			}
		} catch {
			// Ignore unreadable URLs; variant A stays active.
		}
		mounted = true;
	});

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

	// ── Copy + state panel ──────────────────────────────────────────────────
	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${promptText} → ${answerLabel}`,
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Picked ${labelFor(picked)} ✓`
				: wrongActive && picked !== null
					? `Picked ${labelFor(picked)} · not ${answerLabel}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));

	// ── Shared art tray cues ───────────────────────────────────────────────
	type Cue = {
		kind: 'scene' | 'face' | 'fruit';
		scene?: (typeof DEMO_SCENES)[number];
		emotion?: 'happy';
		fruit?: 'apple' | 'watermelon';
		label: string;
	};
	const CUES: Cue[] = [
		...DEMO_SCENES.map((scene) => ({ kind: 'scene' as const, scene, label: sceneArtKey(scene) })),
		{ kind: 'face', emotion: 'happy', label: 'face.happy' },
		{ kind: 'fruit', fruit: 'apple', label: 'fruit.apple' },
		{ kind: 'fruit', fruit: 'watermelon', label: 'fruit.watermelon' }
	];
</script>

{#snippet sparks(extra: string)}
	<span class="dna-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="dna-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet checker(extra: string)}
	<span class="dna-check {extra}" aria-hidden="true">✓</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done dna-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="dna-win-art" aria-hidden="true">
			<span class="dna-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="dna-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="dna-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Day or night animal redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-ready={mounted ? '1' : undefined}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Day or night animal — mechanics</h1>
		<p>
			Learning goal: <strong>{m.dna_desc()}</strong> Existing shape: one animal scene from
			<code>BatchSceneArt</code> (<code>game="day-night-animal"</code> +
			<code>scene=&#123;scene&#125;</code>) with the localized prompt <code>dna_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>), two replies <code>dna_day</code> /
			<code>dna_night</code> (<strong>{m.dna_day()}</strong> / <strong>{m.dna_night()}</strong>)
			whose order is shuffled each round, and hint <code>dna_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>). <code>DAY_NIGHT_ANIMAL_LEVELS</code> grows
			the scene set from <code>rooster</code>/<code>owl</code> to all six scenes;
			<code>pickRounds</code> deals <code>DAY_NIGHT_ANIMAL_ROUNDS</code> ({DAY_NIGHT_ANIMAL_ROUNDS})
			rounds from <code>SCENE_ANSWER</code>. This round prototypes three genuinely different
			mechanics over the same four demo boards mirroring the level ladder (levels 1, 4, 7, 10) and
			derived from
			<code>DAY_NIGHT_ANIMAL_LEVELS</code>/<code>pickRounds</code>/<code>SCENE_ANSWER</code> with
			seeded rounds:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Peekaboo sky</strong>
			— a round porthole holds the animal over a grassy hill with sun, moon, clouds, stars and shared
			Bunny as guest; two big sky tiles — sunny day and starry night in the option order — sit below.
			Tap one: the whole window changes to that time of day, a honey ring closes round the tile (✓), 6
			sparks fly, a 140 ms honey pip fills and Bunny hops.
			<strong>B Puppet doors</strong>
			— a little wooden puppet theatre with a velvet valance, fringe, tassels, footlights and Bunny watching
			from the stalls; the animal peeks from a golden arch while a sunny curtain door and an indigo moon
			door stand in option order. Tap a door: the right curtain swings open in a burst of light, honey
			ring (✓), 6 sparks and a Bunny hop follow.
			<strong>C Habitat trail</strong>
			— a split landscape with a sunny valley and a moonlit pine forest in option order; the animal waits
			on a round trail token between them while Bunny cheers. Tap a habitat: the token flies down the
			dotted trail into it, the habitat glows honey (✓) while the other dims, 6 sparks pop and Bunny hops.
			Every right answer plays <code>playSfx('correct')</code> and gives localized
			<code>correctTap</code>
			“{m.correctTap()}” (<code>.feedback.good</code>) with a 1040 ms honey-pip hold (the hold pip
			waits empty, then fills, and the board advances when the hold ends); every wrong answer gives
			localized
			<code>tryAgain</code> “{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and
			a 900 ms lock on the options (no fail state, misses counted). The 4th-board win card shows
			<code>&lt;Confetti /&gt;</code> (skipped under reduced motion), realistic apple + watermelon
			in a dashed frame, 3 stars and Play again. Shared art only: <code>BatchSceneArt</code>
			(<code>batch.day-night-animal.*</code> scenes), <code>BunnyFace</code> (<code>
				face.happy
			</code>),
			<code>FruitArt</code> (apple + watermelon) and <code>Confetti</code> — existing shared components
			and art keys, no new art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Day or night animal mechanics">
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
				<h2 class="proto-title">{m.dna_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips dna-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip dna-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="dna-prompt">
					<span class="dna-prompt-text">{promptText}</span>
				</p>
				<p class="dna-hint">{hintText}</p>
				<p class="dna-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Peekaboo sky ─────────────────────────────────────── -->
				<div
					class="dna-stage sky-stage"
					class:sky-day={correct && current.answer === 'day'}
					class:sky-night={correct && current.answer === 'night'}
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sky-scene" aria-hidden="true">
							<span class="sky-sun"></span>
							<span class="sky-moon"></span>
							<span class="sky-cloud sky-cloud-1"></span>
							<span class="sky-cloud sky-cloud-2"></span>
							<span class="sky-cloud sky-cloud-3"></span>
							{#each SKY_STARS as star, index (index)}
								<span class="sky-star" style={`--sx:${star.x}; --sy:${star.y}; --sd:${star.d}ms;`}
								></span>
							{/each}
							<span class="sky-hill sky-hill-1"></span>
							<span class="sky-hill sky-hill-2"></span>
							<span class="sky-ground"></span>
						</div>
						<div class="sky-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="sky-port" class:good={correct} aria-hidden="true">
							<div class="sky-port-inner">
								<BatchSceneArt game="day-night-animal" scene={current.scene} />
							</div>
						</div>
						<div class="sky-tiles" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								<button
									type="button"
									class="dna-option sky-tile sky-tile-{option}"
									class:is-good={chosen}
									class:is-wrong={wrongActive && picked === option}
									data-option={option}
									data-index={index}
									data-side={optionSide(index)}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="sky-tile-art" aria-hidden="true">
										{#if option === 'day'}
											<span class="tile-sun"></span>
											<span class="tile-cloud"></span>
											<span class="tile-hill"></span>
										{:else}
											<span class="tile-moon"></span>
											<span class="tile-star tile-star-1"></span>
											<span class="tile-star tile-star-2"></span>
											<span class="tile-star tile-star-3"></span>
											<span class="tile-hill tile-hill-night"></span>
										{/if}
									</span>
									<span class="dna-option-label sky-tile-label">{labelFor(option)}</span>
									{#if chosen}
										{@render checker('sky-check')}
										{@render sparks('sky-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Puppet doors ─────────────────────────────────────── -->
				<div
					class="dna-stage pdp-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="pdp-valance" aria-hidden="true">
							<span class="pdp-valance-top"></span>
							<span class="pdp-fringe">
								{#each FRILLS as frill (frill)}
									<i></i>
								{/each}
							</span>
						</div>
						<span class="pdp-tassel pdp-tassel-l" aria-hidden="true"></span>
						<span class="pdp-tassel pdp-tassel-r" aria-hidden="true"></span>
						<span class="pdp-post pdp-post-l" aria-hidden="true"></span>
						<span class="pdp-post pdp-post-r" aria-hidden="true"></span>
						<div class="pdp-top">
							<div class="pdp-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="pdp-arch" class:good={correct} aria-hidden="true">
								<div class="pdp-animal">
									<BatchSceneArt game="day-night-animal" scene={current.scene} />
								</div>
							</div>
							<span class="pdp-lamp pdp-lamp-l" aria-hidden="true"></span>
							<span class="pdp-lamp pdp-lamp-r" aria-hidden="true"></span>
						</div>
						<div class="pdp-doors" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								<button
									type="button"
									class="dna-option pdp-door pdp-door-{option}"
									class:is-good={chosen}
									class:is-wrong={wrongActive && picked === option}
									data-option={option}
									data-index={index}
									data-side={optionSide(index)}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="pdp-door-back" aria-hidden="true">
										{#if option === 'day'}
											<span class="pdp-glow pdp-glow-day"></span>
											<span class="pdp-sun"></span>
										{:else}
											<span class="pdp-glow pdp-glow-night"></span>
											<span class="pdp-moon"></span>
											<span class="pdp-star pdp-star-1"></span>
											<span class="pdp-star pdp-star-2"></span>
										{/if}
									</span>
									<span class="pdp-flap" aria-hidden="true">
										<span class="pdp-curtain"></span>
										{#if option === 'day'}
											<span class="pdp-emblem pdp-emblem-sun"></span>
										{:else}
											<span class="pdp-emblem pdp-emblem-moon"></span>
										{/if}
									</span>
									<span class="dna-option-label pdp-label">{labelFor(option)}</span>
									{#if chosen}
										{@render checker('pdp-check')}
										{@render sparks('pdp-burst')}
									{/if}
								</button>
							{/each}
						</div>
						<div class="pdp-floor" aria-hidden="true">
							{#each FLOOR_BOARDS as floorBoard (floorBoard)}
								<span></span>
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Habitat trail ────────────────────────────────────── -->
				<div
					class="dna-stage tr-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="tr-head" aria-hidden="true">
							<div class="tr-bunny" class:hop={correct}>
								<BunnyFace emotion="happy" i={board} />
							</div>
							<span class="tr-trail">
								<span></span><span></span><span></span><span></span><span></span>
							</span>
							<div
								class="tr-token"
								class:good={correct}
								class:fly-left={correct && current.answerIndex === 0}
								class:fly-right={correct && current.answerIndex === 1}
							>
								<div class="tr-token-art">
									<BatchSceneArt game="day-night-animal" scene={current.scene} />
								</div>
							</div>
						</div>
						<div class="tr-panels" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								<button
									type="button"
									class="dna-option tr-panel tr-panel-{option}"
									class:is-good={chosen}
									class:is-wrong={wrongActive && picked === option}
									class:is-dim={correct && !chosen}
									data-option={option}
									data-index={index}
									data-side={optionSide(index)}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="tr-biome" aria-hidden="true">
										{#if option === 'day'}
											<span class="tr-sun"></span>
											<span class="tr-cloud"></span>
											<span class="tr-hill tr-hill-day"></span>
											<span class="tr-tree"></span>
											<span class="tr-flower tr-flower-1"></span>
											<span class="tr-flower tr-flower-2"></span>
										{:else}
											<span class="tr-moon"></span>
											<span class="tr-star tr-star-1"></span>
											<span class="tr-star tr-star-2"></span>
											<span class="tr-star tr-star-3"></span>
											<span class="tr-star tr-star-4"></span>
											<span class="tr-hill tr-hill-night"></span>
											<span class="tr-pine tr-pine-1"></span>
											<span class="tr-pine tr-pine-2"></span>
											<span class="tr-firefly tr-firefly-1"></span>
											<span class="tr-firefly tr-firefly-2"></span>
										{/if}
									</span>
									<span class="dna-option-label tr-label">{labelFor(option)}</span>
									{#if chosen}
										{@render checker('tr-check')}
										{@render sparks('tr-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback dna-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Day or night animal">
		<h2>
			Shared art reused
			<small>
				<code>BatchSceneArt</code> renders the six existing <code>batch.day-night-animal.*</code>
				scenes (the animal porthole, puppet arch and trail token) and the shared
				<code>BunnyFace</code>
				(<code>face.happy</code>) is the guest, audience and cheerleader; <code>FruitArt</code> brings
				the realistic apple + watermelon to the win card — no new art keys or messages in this mechanics
				round
			</small>
		</h2>
		<div class="cue-grid">
			{#each CUES as cue, index (cue.label)}
				<figure class="cue-item" data-cue={cue.label} data-kind={cue.kind}>
					<span class="cue-art">
						{#if cue.kind === 'scene' && cue.scene}
							<BatchSceneArt game="day-night-animal" scene={cue.scene} />
						{:else if cue.kind === 'face'}
							<BunnyFace emotion="happy" i={index} />
						{:else if cue.fruit}
							<FruitArt fruit={cue.fruit} i={index} />
						{/if}
					</span>
					<figcaption>
						<code>{cue.label}</code><small class="cue-shared">shared</small>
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
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #eef5ff);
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

	.dna-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.dna-pips .dna-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.dna-pips .dna-pip.full {
		transform: scale(1.12);
	}

	.dna-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.dna-prompt-text {
		color: #b4651a;
	}

	.dna-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.dna-helper {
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
			background-color 100ms ease,
			color 100ms ease;
	}

	.dna-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.dna-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared mechanics ──────────────────────────────────────────────────── */
	.dna-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.dna-option {
		-webkit-tap-highlight-color: transparent;
		font: inherit;
		color: inherit;
		cursor: pointer;
	}

	.dna-option:disabled {
		cursor: default;
	}

	.dna-option-label {
		display: inline-block;
		font-weight: 800;
		line-height: 1.2;
		white-space: nowrap;
	}

	.dna-check {
		position: absolute;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: #f5a623;
		color: #ffffff;
		border: 2px solid #fffdf7;
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: dna-check-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.dna-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 7;
		pointer-events: none;
	}

	.dna-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: dna-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.dna-spark:nth-child(2n) {
		background: #ffd166;
	}

	.dna-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes dna-spark-fly {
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

	@keyframes dna-check-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes dna-option-hop {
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
			transform: translateY(-0.14rem) scale(1.025);
		}
	}

	@keyframes dna-wobble {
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
			transform: translateX(-0.24rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	@keyframes dna-bunny-hop {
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

	.dna-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── A — Peekaboo sky (sky-) ───────────────────────────────────────────── */
	.sky-stage {
		background: linear-gradient(180deg, #ffe7bf 0%, #fff3dd 34%, #dcefff 60%, #cdeccf 100%);
		padding: 0.5rem 0.6rem 0.75rem;
		transition: background 420ms ease;
	}

	.sky-stage.sky-day {
		background: linear-gradient(
			180deg,
			#6fc0f5 0%,
			#a9dcff 40%,
			#dff4ff 62%,
			#bfe6a4 63%,
			#8fc46e 100%
		);
	}

	.sky-stage.sky-night {
		background: linear-gradient(
			180deg,
			#171f45 0%,
			#2a3470 46%,
			#444f93 66%,
			#2f4a55 67%,
			#22384a 100%
		);
	}

	.sky-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.sky-sun {
		position: absolute;
		top: 4.55rem;
		right: 1.3rem;
		width: 3.5rem;
		height: 3.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		opacity: 0.6;
		transition:
			opacity 260ms ease,
			transform 260ms ease;
		animation: sky-sun-pulse 3.6s ease-in-out infinite;
	}

	.sky-day .sky-sun {
		opacity: 1;
		transform: scale(1.12);
	}

	.sky-night .sky-sun {
		opacity: 0;
	}

	.sky-moon {
		position: absolute;
		top: 4.65rem;
		left: 1.35rem;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		box-shadow: inset -0.64rem 0.18rem 0 0 #f8e9b4;
		filter: drop-shadow(0 0 0.5rem rgba(255, 240, 170, 0.55));
		opacity: 0.45;
		transition:
			opacity 260ms ease,
			transform 260ms ease;
	}

	.sky-night .sky-moon {
		opacity: 1;
		transform: rotate(-12deg) scale(1.12);
	}

	.sky-day .sky-moon {
		opacity: 0;
	}

	.sky-cloud {
		position: absolute;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.35;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.95rem 0.3rem 0 -0.28rem #ffffff;
		transition: opacity 280ms ease;
		animation: sky-cloud-drift 11s ease-in-out infinite alternate;
	}

	.sky-day .sky-cloud {
		opacity: 0.95;
	}

	.sky-night .sky-cloud {
		opacity: 0;
	}

	.sky-cloud-1 {
		top: 1rem;
		left: 24%;
	}

	.sky-cloud-2 {
		top: 2.1rem;
		right: 22%;
		width: 2.7rem;
		height: 0.8rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.sky-cloud-3 {
		top: 0.85rem;
		left: 50%;
		width: 2.2rem;
		height: 0.68rem;
		animation-duration: 12.5s;
	}

	.sky-star {
		position: absolute;
		left: var(--sx);
		top: var(--sy);
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: #fff3c4;
		box-shadow: 0 0 0.35rem rgba(255, 243, 196, 0.9);
		opacity: 0;
		transition: opacity 280ms ease;
		animation: sky-star-twinkle 2.3s ease-in-out infinite;
		animation-delay: var(--sd, 0ms);
	}

	.sky-night .sky-star {
		opacity: 1;
	}

	.sky-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		bottom: 5.6rem;
		transition: background-color 280ms ease;
	}

	.sky-hill-1 {
		left: -10%;
		width: 58%;
		height: 4.4rem;
		background: #b4dd8c;
	}

	.sky-hill-2 {
		right: -12%;
		width: 64%;
		height: 4.8rem;
		background: #9fd175;
	}

	.sky-night .sky-hill-1 {
		background: #3a5f5a;
	}

	.sky-night .sky-hill-2 {
		background: #2f5250;
	}

	.sky-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 6.4rem;
		background: linear-gradient(#8fc46e, #79b25a);
		transition: background 280ms ease;
	}

	.sky-night .sky-ground {
		background: linear-gradient(#2f5250, #22383a);
	}

	.sky-bunny {
		position: absolute;
		top: 1.25rem;
		left: 1rem;
		width: 4rem;
		height: 4rem;
		z-index: 2;
	}

	.sky-bunny :global(svg),
	.pdp-bunny :global(svg),
	.tr-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sky-bunny.hop,
	.pdp-bunny.hop,
	.tr-bunny.hop {
		animation: dna-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sky-port {
		position: relative;
		z-index: 2;
		width: 9.2rem;
		height: 9.2rem;
		margin: 5rem auto 0;
		padding: 0.42rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #fffdf7, #f3e3c8);
		border: 3px solid #e6d3b4;
		box-shadow:
			0 0.45rem 0.9rem rgba(80, 50, 20, 0.25),
			inset 0 0 0 0.16rem #fff7ec;
	}

	.sky-port.good,
	.pdp-arch.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.3),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.25);
		animation: dna-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sky-port-inner,
	.pdp-animal,
	.tr-token-art {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		overflow: hidden;
		background: radial-gradient(circle at 50% 35%, #fff7e2, #ffe9bd 55%, #f3d49a 100%);
	}

	.sky-port-inner :global(.batch-scene-art),
	.pdp-animal :global(.batch-scene-art) {
		display: block;
		width: 82%;
		height: 82%;
		margin: 0;
	}

	.sky-tiles {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.65rem;
		max-width: 24rem;
		margin: 1.15rem auto 0;
	}

	.sky-tile {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.35rem;
		width: 100%;
		min-height: 6.3rem;
		padding: 0.4rem 0.45rem 0.5rem;
		border-radius: 1.1rem;
		border: 3px solid #fff7ec;
		background: #fffdf7;
		box-shadow: 0 0.3rem 0.6rem rgba(80, 50, 20, 0.18);
		transition: transform 150ms ease;
	}

	.sky-tile:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.sky-tile-art {
		position: relative;
		display: block;
		width: 100%;
		height: 3.6rem;
		border-radius: 0.8rem;
		overflow: hidden;
		pointer-events: none;
	}

	.sky-tile-day .sky-tile-art {
		background: linear-gradient(180deg, #7cc4f7 0%, #bfe4ff 55%, #9ed47c 56%, #7fbb5f 100%);
	}

	.sky-tile-night .sky-tile-art {
		background: linear-gradient(180deg, #1c2552 0%, #3a4586 62%, #2c4a44 63%, #223a34 100%);
	}

	.tile-sun {
		position: absolute;
		top: 0.45rem;
		right: 1rem;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.8rem rgba(255, 210, 74, 0.7);
	}

	.tile-cloud {
		position: absolute;
		top: 0.55rem;
		left: 0.9rem;
		width: 1.6rem;
		height: 0.5rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.5rem 0.15rem 0 -0.08rem #ffffff,
			-0.4rem 0.12rem 0 -0.1rem #ffffff;
		opacity: 0.92;
	}

	.tile-hill {
		position: absolute;
		left: -10%;
		right: -10%;
		bottom: 0;
		height: 1.3rem;
		border-radius: 50% 50% 0 0;
		background: #7fbb5f;
	}

	.tile-hill-night {
		background: #2f5348;
	}

	.tile-moon {
		position: absolute;
		top: 0.5rem;
		left: 0.9rem;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		box-shadow: inset -0.34rem 0.1rem 0 0 #f8e9b4;
		filter: drop-shadow(0 0 0.35rem rgba(255, 240, 170, 0.55));
	}

	.tile-star {
		position: absolute;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #fff3c4;
		box-shadow: 0 0 0.3rem rgba(255, 243, 196, 0.9);
	}

	.tile-star-1 {
		top: 0.55rem;
		right: 1.2rem;
	}

	.tile-star-2 {
		top: 1.25rem;
		right: 2.2rem;
	}

	.tile-star-3 {
		top: 0.95rem;
		right: 0.5rem;
	}

	.sky-tile-label {
		padding: 0.14rem 0.8rem;
		border-radius: 999px;
		background: #fff3dd;
		color: var(--ink);
		font-size: 0.98rem;
	}

	.sky-tile.is-good,
	.pdp-door.is-good,
	.tr-panel.is-good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.4rem rgba(245, 166, 35, 0.3),
			0 0.45rem 0.8rem rgba(140, 90, 20, 0.22);
		animation: dna-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
		z-index: 5;
	}

	.sky-tile.is-good .dna-option-label,
	.pdp-door.is-good .dna-option-label,
	.tr-panel.is-good .dna-option-label {
		background: #f5a623;
		color: #ffffff;
	}

	.sky-tile.is-wrong,
	.pdp-door.is-wrong,
	.tr-panel.is-wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.2rem #e4574f,
			0 0 0 0.36rem rgba(228, 87, 79, 0.26);
		animation: dna-wobble 420ms ease-in-out 1;
		z-index: 5;
	}

	.sky-tile.is-wrong .dna-option-label,
	.pdp-door.is-wrong .dna-option-label,
	.tr-panel.is-wrong .dna-option-label {
		background: #e4574f;
		color: #ffffff;
	}

	.sky-tile .sky-check {
		top: -0.55rem;
		right: -0.3rem;
	}

	@keyframes sky-sun-pulse {
		0%,
		100% {
			opacity: 0.86;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes sky-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes sky-star-twinkle {
		0%,
		100% {
			transform: scale(0.85);
			opacity: 0.55;
		}
		50% {
			transform: scale(1.25);
			opacity: 1;
		}
	}

	/* ── B — Puppet doors (pdp-) ───────────────────────────────────────────── */
	.pdp-stage {
		background: linear-gradient(180deg, #3a1f2b 0%, #56283a 26%, #6b3340 55%, #3f2228 100%);
		padding: 3.35rem 0.6rem 0.75rem;
	}

	.pdp-valance {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 3.2rem;
		z-index: 4;
		pointer-events: none;
	}

	.pdp-valance-top {
		display: block;
		height: 2.1rem;
		background: repeating-linear-gradient(
			90deg,
			#b7352f 0 0.9rem,
			#d24b42 0.9rem 1.5rem,
			#9c2a27 1.5rem 2.1rem
		);
		border-bottom: 0.16rem solid #e7b24a;
		box-shadow: 0 0.25rem 0.5rem rgba(20, 8, 10, 0.4);
	}

	.pdp-fringe {
		display: flex;
		height: 0.8rem;
	}

	.pdp-fringe i {
		flex: 1;
		height: 0.8rem;
		border-radius: 0 0 999px 999px;
		background: #e7b24a;
		box-shadow: 0 0.1rem 0.18rem rgba(20, 8, 10, 0.25);
	}

	.pdp-fringe i:nth-child(2n) {
		background: #f4cf7a;
	}

	.pdp-tassel {
		position: absolute;
		top: 1.95rem;
		width: 0.55rem;
		height: 1.6rem;
		border-radius: 0.2rem 0.2rem 0.32rem 0.32rem;
		background: linear-gradient(180deg, #f4cf7a, #c9922e);
		box-shadow: 0 0.15rem 0.3rem rgba(20, 8, 10, 0.35);
		transform-origin: top center;
		z-index: 5;
		pointer-events: none;
		animation: pdp-tassel-sway 3s ease-in-out infinite;
	}

	.pdp-tassel::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.3rem;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: #f4cf7a;
		transform: translateX(-50%);
	}

	.pdp-tassel-l {
		left: 1.55rem;
	}

	.pdp-tassel-r {
		right: 1.55rem;
		animation-delay: -1.2s;
	}

	.pdp-post {
		position: absolute;
		top: 3rem;
		bottom: 0.55rem;
		width: 0.55rem;
		z-index: 2;
		border-radius: 0.25rem;
		background: linear-gradient(90deg, #c58a4d, #8f5b28);
		pointer-events: none;
	}

	.pdp-post-l {
		left: 0.5rem;
	}

	.pdp-post-r {
		right: 0.5rem;
	}

	.pdp-top {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.6rem;
		height: 7.3rem;
	}

	.pdp-bunny {
		width: 3.7rem;
		height: 3.7rem;
		margin-bottom: 0.15rem;
	}

	.pdp-arch {
		width: 6.6rem;
		height: 6.6rem;
		padding: 0.36rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #ffe6b8, #e7b24a);
		border: 3px solid #f4cf7a;
		box-shadow: 0 0.4rem 0.8rem rgba(10, 5, 8, 0.4);
	}

	.pdp-lamp {
		position: absolute;
		bottom: 0.25rem;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 38%, #fff6cf, #ffd24a 55%, #f5a623);
		box-shadow: 0 0 1rem rgba(255, 210, 74, 0.7);
		pointer-events: none;
		animation: pdp-lamp-glow 2.8s ease-in-out infinite;
	}

	.pdp-lamp-l {
		left: 1.5rem;
	}

	.pdp-lamp-r {
		right: 1.5rem;
		animation-delay: -1.1s;
	}

	.pdp-doors {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem;
		max-width: 22rem;
		margin: 0.45rem auto 0;
	}

	.pdp-door {
		position: relative;
		display: block;
		width: 100%;
		height: 7.4rem;
		padding: 0;
		border-radius: 2.6rem 2.6rem 0.8rem 0.8rem;
		border: 3px solid #e7b24a;
		background: #24131f;
		overflow: hidden;
		perspective: 520px;
		box-shadow:
			0 0.35rem 0 #7a2020,
			0 0.55rem 0.8rem rgba(10, 5, 8, 0.4);
		transition: transform 150ms ease;
	}

	.pdp-door:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.pdp-door-back {
		position: absolute;
		inset: 0;
		z-index: 1;
		display: grid;
		place-items: center;
		overflow: hidden;
	}

	.pdp-door-day .pdp-door-back {
		background: radial-gradient(
			circle at 50% 42%,
			#fff8d6 0%,
			#ffe08a 34%,
			#f7b53d 68%,
			#d98a1f 100%
		);
	}

	.pdp-door-night .pdp-door-back {
		background: radial-gradient(
			circle at 50% 42%,
			#e9e4ff 0%,
			#9aa1e8 26%,
			#454f9b 62%,
			#1c2450 100%
		);
	}

	.pdp-glow {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 5rem;
		height: 5rem;
		border-radius: 50%;
		transform: translate(-50%, -50%);
		filter: blur(0.4rem);
		opacity: 0.85;
	}

	.pdp-glow-day {
		background: rgba(255, 240, 170, 0.9);
	}

	.pdp-glow-night {
		background: rgba(180, 190, 255, 0.75);
	}

	.pdp-sun {
		position: relative;
		z-index: 2;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fffbe0, #ffd24a 58%, #f5a623);
		box-shadow: 0 0 1.1rem rgba(255, 220, 110, 0.9);
	}

	.pdp-moon {
		position: relative;
		z-index: 2;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 50%;
		box-shadow: inset -0.62rem 0.18rem 0 0 #fff6cf;
		filter: drop-shadow(0 0 0.5rem rgba(220, 225, 255, 0.8));
	}

	.pdp-star {
		position: absolute;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #fff3c4;
		box-shadow: 0 0 0.3rem rgba(255, 243, 196, 0.9);
	}

	.pdp-star-1 {
		top: 1.2rem;
		left: 1.2rem;
	}

	.pdp-star-2 {
		top: 1.7rem;
		right: 1.3rem;
	}

	.pdp-flap {
		position: absolute;
		inset: 0;
		z-index: 2;
		display: grid;
		place-items: center;
		transform-origin: left center;
		pointer-events: none;
	}

	.pdp-curtain {
		position: absolute;
		inset: 0;
		border-radius: inherit;
		background: repeating-linear-gradient(
			90deg,
			#e4574f 0 1.1rem,
			#c9413b 1.1rem 1.65rem,
			#f08a5d 1.65rem 2.1rem
		);
		box-shadow: inset 0 0 0 0.16rem rgba(255, 255, 255, 0.18);
	}

	.pdp-door-night .pdp-curtain {
		background: repeating-linear-gradient(
			90deg,
			#33428a 0 1.1rem,
			#1d2759 1.1rem 1.65rem,
			#4b5aa6 1.65rem 2.1rem
		);
	}

	.pdp-emblem {
		position: relative;
		z-index: 3;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
	}

	.pdp-emblem-sun {
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.6rem rgba(255, 220, 110, 0.8);
	}

	.pdp-emblem-moon {
		background: transparent;
		box-shadow: inset -0.45rem 0.14rem 0 0 #fff3c4;
		filter: drop-shadow(0 0 0.4rem rgba(255, 243, 196, 0.7));
	}

	.pdp-door.is-good .pdp-flap {
		transform: rotateY(-76deg);
		transition: transform 340ms cubic-bezier(0.3, 0.9, 0.4, 1);
	}

	.pdp-label {
		position: absolute;
		left: 50%;
		bottom: 0.45rem;
		transform: translateX(-50%);
		z-index: 4;
		padding: 0.14rem 0.8rem;
		border-radius: 999px;
		background: #fff7ec;
		color: var(--ink);
		font-size: 0.95rem;
		box-shadow: 0 0.18rem 0.35rem rgba(20, 8, 10, 0.35);
		pointer-events: none;
	}

	.pdp-door .pdp-check {
		top: 0.35rem;
		right: 0.35rem;
		z-index: 6;
	}

	.pdp-floor {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 1.1rem;
		margin: 0.5rem 0.75rem 0;
		padding: 0 0.7rem;
		border-radius: 0.35rem;
		background: repeating-linear-gradient(90deg, #b97c42 0 2.2rem, #a56a34 2.2rem 2.5rem);
		box-shadow: 0 0.25rem 0.45rem rgba(10, 5, 8, 0.4);
	}

	.pdp-floor span {
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 50%;
		background: rgba(60, 30, 10, 0.42);
	}

	@keyframes pdp-tassel-sway {
		0%,
		100% {
			transform: rotate(-5deg);
		}
		50% {
			transform: rotate(6deg);
		}
	}

	@keyframes pdp-lamp-glow {
		0%,
		100% {
			opacity: 0.72;
			transform: scale(0.94);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	/* ── C — Habitat trail (tr-) ───────────────────────────────────────────── */
	.tr-stage {
		background: linear-gradient(180deg, #ffe8c4 0%, #fff5e3 30%, #e9dcc6 100%);
		padding: 0.35rem 0.55rem 0.7rem;
	}

	.tr-head {
		position: relative;
		z-index: 4;
		height: 5.2rem;
		pointer-events: none;
	}

	.tr-bunny {
		position: absolute;
		left: 0.9rem;
		top: 0.7rem;
		width: 4rem;
		height: 4rem;
		z-index: 4;
	}

	.tr-trail {
		position: absolute;
		left: 9%;
		right: 9%;
		top: 4rem;
		height: 1.5rem;
		border-bottom: 0.24rem dotted #c9a06a;
		border-radius: 50%;
		z-index: 1;
	}

	.tr-trail span {
		display: none;
	}

	.tr-token {
		position: absolute;
		left: 50%;
		top: 0.15rem;
		z-index: 5;
		width: 4.9rem;
		height: 4.9rem;
		padding: 0.32rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #fffdf7, #f3e3c8);
		border: 3px solid #e6d3b4;
		box-shadow:
			0 0.35rem 0.7rem rgba(80, 50, 20, 0.25),
			inset 0 0 0 0.12rem #fff7ec;
		transform: translateX(-50%);
	}

	.tr-token-art :global(.batch-scene-art) {
		display: block;
		width: 84%;
		height: 84%;
		margin: 0;
	}

	.tr-token.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.4rem rgba(245, 166, 35, 0.3),
			0 0.35rem 0.8rem rgba(140, 90, 20, 0.25);
	}

	.tr-token.fly-left {
		animation: tr-fly-left 640ms cubic-bezier(0.3, 1.25, 0.5, 1) both;
	}

	.tr-token.fly-right {
		animation: tr-fly-right 640ms cubic-bezier(0.3, 1.25, 0.5, 1) both;
	}

	@keyframes tr-fly-left {
		0% {
			left: 50%;
			top: 0.15rem;
			transform: translateX(-50%) scale(1);
		}
		55% {
			left: 37%;
			top: -0.25rem;
			transform: translateX(-50%) scale(1.06) rotate(-5deg);
		}
		100% {
			left: 25%;
			top: 5.4rem;
			transform: translateX(-50%) scale(0.84) rotate(-4deg);
		}
	}

	@keyframes tr-fly-right {
		0% {
			left: 50%;
			top: 0.15rem;
			transform: translateX(-50%) scale(1);
		}
		55% {
			left: 63%;
			top: -0.25rem;
			transform: translateX(-50%) scale(1.06) rotate(5deg);
		}
		100% {
			left: 75%;
			top: 5.4rem;
			transform: translateX(-50%) scale(0.84) rotate(4deg);
		}
	}

	.tr-panels {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.65rem;
		margin-top: 0.15rem;
	}

	.tr-panel {
		position: relative;
		display: block;
		width: 100%;
		height: 13.8rem;
		padding: 0;
		border-radius: 1.15rem;
		border: 3px solid #e6d3b4;
		overflow: hidden;
		background: #fffdf7;
		box-shadow: 0 0.3rem 0.6rem rgba(80, 50, 20, 0.16);
		transition: transform 150ms ease;
	}

	.tr-panel:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.tr-panel-day {
		border-color: #b9d9ee;
	}

	.tr-panel-night {
		border-color: #9aa1e8;
	}

	.tr-panel.is-dim {
		opacity: 0.55;
		filter: saturate(0.8);
	}

	.tr-biome {
		position: absolute;
		inset: 0;
		display: block;
		overflow: hidden;
		pointer-events: none;
	}

	.tr-panel-day .tr-biome {
		background: linear-gradient(180deg, #7cc4f7 0%, #bfe4ff 46%, #a6d885 47%, #7fbb5f 100%);
	}

	.tr-panel-night .tr-biome {
		background: linear-gradient(180deg, #1c2552 0%, #343f80 52%, #2c4a44 53%, #223a34 100%);
	}

	.tr-sun {
		position: absolute;
		top: 0.7rem;
		right: 0.8rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.2rem rgba(255, 210, 74, 0.7);
		animation: tr-sun-pulse 3.4s ease-in-out infinite;
	}

	.tr-cloud {
		position: absolute;
		top: 0.9rem;
		left: 0.7rem;
		width: 2.4rem;
		height: 0.7rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.9;
		box-shadow:
			0.7rem 0.2rem 0 -0.1rem #ffffff,
			-0.5rem 0.15rem 0 -0.12rem #ffffff;
		animation: tr-cloud-drift 10s ease-in-out infinite alternate;
	}

	.tr-hill {
		position: absolute;
		left: -12%;
		right: -12%;
		bottom: 0;
		height: 4.6rem;
		border-radius: 50% 50% 0 0;
	}

	.tr-hill-day {
		background: #8fc46e;
		box-shadow: inset 0 0.3rem 0 rgba(255, 255, 255, 0.18);
	}

	.tr-hill-night {
		background: #2f5348;
	}

	.tr-tree {
		position: absolute;
		left: 24%;
		bottom: 3.9rem;
		width: 0.5rem;
		height: 1.5rem;
		border-radius: 0.15rem;
		background: #8a5a3b;
	}

	.tr-tree::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -1.55rem;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 50%;
		background: #5da85f;
		box-shadow: inset -0.3rem -0.3rem 0 rgba(40, 90, 40, 0.22);
		transform: translateX(-50%);
	}

	.tr-flower {
		position: absolute;
		width: 0.66rem;
		height: 0.66rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.34rem 0 0 -0.1rem #ffffff,
			-0.34rem 0 0 -0.1rem #ffffff,
			0 0.34rem 0 -0.1rem #ffffff,
			0 -0.34rem 0 -0.1rem #ffffff;
	}

	.tr-flower-1 {
		left: 0.85rem;
		bottom: 2.6rem;
	}

	.tr-flower-2 {
		right: 0.9rem;
		bottom: 1.9rem;
	}

	.tr-moon {
		position: absolute;
		top: 0.7rem;
		left: 0.8rem;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		box-shadow: inset -0.52rem 0.15rem 0 0 #f8e9b4;
		filter: drop-shadow(0 0 0.45rem rgba(255, 240, 170, 0.6));
	}

	.tr-star {
		position: absolute;
		width: 0.28rem;
		height: 0.28rem;
		border-radius: 50%;
		background: #fff3c4;
		box-shadow: 0 0 0.32rem rgba(255, 243, 196, 0.9);
		animation: tr-star-twinkle 2.4s ease-in-out infinite;
	}

	.tr-star-1 {
		top: 0.7rem;
		right: 1rem;
	}

	.tr-star-2 {
		top: 1.5rem;
		right: 2.4rem;
		animation-delay: -0.7s;
	}

	.tr-star-3 {
		top: 1.1rem;
		right: 0.55rem;
		animation-delay: -1.3s;
	}

	.tr-star-4 {
		top: 2.4rem;
		left: 2.5rem;
		animation-delay: -0.4s;
	}

	.tr-pine {
		position: absolute;
		bottom: 3.3rem;
		background: linear-gradient(180deg, #3f8068, #2f6b58);
		clip-path: polygon(50% 0, 86% 44%, 70% 44%, 100% 100%, 0 100%, 30% 44%, 14% 44%);
	}

	.tr-pine-1 {
		left: 0.6rem;
		width: 2.2rem;
		height: 3.8rem;
	}

	.tr-pine-2 {
		right: 0.7rem;
		width: 1.8rem;
		height: 3.1rem;
		bottom: 3.6rem;
	}

	.tr-firefly {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #ffe97a;
		box-shadow: 0 0 0.55rem 0.18rem rgba(255, 233, 122, 0.75);
		animation: tr-firefly-float 3s ease-in-out infinite;
	}

	.tr-firefly-1 {
		top: 3.3rem;
		left: 32%;
	}

	.tr-firefly-2 {
		top: 4.5rem;
		right: 30%;
		animation-delay: -1.3s;
	}

	.tr-label {
		position: absolute;
		left: 50%;
		bottom: 0.5rem;
		transform: translateX(-50%);
		z-index: 3;
		padding: 0.16rem 0.85rem;
		border-radius: 999px;
		background: #fff7ec;
		color: var(--ink);
		font-size: 1rem;
		box-shadow: 0 0.2rem 0.4rem rgba(30, 20, 10, 0.3);
		pointer-events: none;
	}

	.tr-panel .tr-check {
		top: auto;
		bottom: 0.55rem;
		right: 0.5rem;
		z-index: 6;
	}

	@keyframes tr-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.92;
		}
		50% {
			transform: scale(1.08);
			opacity: 1;
		}
	}

	@keyframes tr-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.7rem);
		}
	}

	@keyframes tr-star-twinkle {
		0%,
		100% {
			transform: scale(0.85);
			opacity: 0.55;
		}
		50% {
			transform: scale(1.25);
			opacity: 1;
		}
	}

	@keyframes tr-firefly-float {
		0%,
		100% {
			transform: translate(0, 0);
			opacity: 0.65;
		}
		35% {
			transform: translate(0.4rem, -0.34rem);
			opacity: 1;
		}
		70% {
			transform: translate(-0.24rem, -0.55rem);
			opacity: 0.8;
		}
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.dna-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.dna-win-art {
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

	.dna-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.dna-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dna-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.dna-win-stars span:nth-child(2) {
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
		min-width: 0;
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
		overflow-wrap: anywhere;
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
		margin: 0;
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

		.dna-prompt {
			font-size: 1.32rem;
		}

		.dna-helper {
			font-size: 0.84rem;
		}

		.dna-stage {
			border-radius: 1.15rem;
		}

		.sky-stage {
			padding: 0.35rem 0.45rem 0.6rem;
		}

		.sky-bunny {
			top: 1rem;
			left: 0.55rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.sky-sun {
			top: 4.1rem;
			right: 0.85rem;
			width: 2.7rem;
			height: 2.7rem;
		}

		.sky-moon {
			top: 4.2rem;
			left: 0.85rem;
			width: 2.3rem;
			height: 2.3rem;
			box-shadow: inset -0.52rem 0.15rem 0 0 #f8e9b4;
		}

		.sky-cloud-1 {
			top: 0.9rem;
			left: 30%;
			width: 2.9rem;
			height: 0.82rem;
		}

		.sky-cloud-2 {
			top: 1.9rem;
			right: 22%;
			width: 2.2rem;
			height: 0.66rem;
		}

		.sky-cloud-3 {
			top: 0.8rem;
			left: 56%;
			width: 1.8rem;
			height: 0.56rem;
		}

		.sky-port {
			width: 7.7rem;
			height: 7.7rem;
			margin-top: 4.35rem;
			padding: 0.34rem;
		}

		.sky-hill {
			bottom: 5.2rem;
		}

		.sky-hill-1 {
			height: 3.5rem;
		}

		.sky-hill-2 {
			height: 3.9rem;
		}

		.sky-ground {
			height: 5.9rem;
		}

		.sky-tiles {
			gap: 0.5rem;
			margin-top: 0.95rem;
		}

		.sky-tile {
			min-height: 5.9rem;
			padding: 0.32rem 0.36rem 0.42rem;
			border-radius: 0.95rem;
		}

		.sky-tile-art {
			height: 3.2rem;
		}

		.sky-tile-label {
			font-size: 0.92rem;
		}

		.pdp-stage {
			padding: 2.95rem 0.45rem 0.65rem;
		}

		.pdp-valance {
			height: 2.8rem;
		}

		.pdp-valance-top {
			height: 1.85rem;
		}

		.pdp-fringe,
		.pdp-fringe i {
			height: 0.7rem;
		}

		.pdp-tassel {
			top: 1.7rem;
			left: 1.1rem;
			right: auto;
			height: 1.35rem;
		}

		.pdp-tassel-r {
			left: auto;
			right: 1.1rem;
		}

		.pdp-post {
			top: 2.65rem;
			width: 0.48rem;
		}

		.pdp-post-l {
			left: 0.35rem;
		}

		.pdp-post-r {
			right: 0.35rem;
		}

		.pdp-top {
			height: 6.5rem;
			gap: 0.4rem;
		}

		.pdp-bunny {
			width: 3rem;
			height: 3rem;
		}

		.pdp-arch {
			width: 5.7rem;
			height: 5.7rem;
			padding: 0.3rem;
		}

		.pdp-lamp {
			width: 1.15rem;
			height: 1.15rem;
		}

		.pdp-lamp-l {
			left: 1.1rem;
		}

		.pdp-lamp-r {
			right: 1.1rem;
		}

		.pdp-doors {
			gap: 0.55rem;
			margin-top: 0.3rem;
		}

		.pdp-door {
			height: 6.9rem;
			border-radius: 2.2rem 2.2rem 0.7rem 0.7rem;
		}

		.pdp-curtain {
			background: repeating-linear-gradient(
				90deg,
				#e4574f 0 0.8rem,
				#c9413b 0.8rem 1.2rem,
				#f08a5d 1.2rem 1.55rem
			);
		}

		.pdp-door-night .pdp-curtain {
			background: repeating-linear-gradient(
				90deg,
				#33428a 0 0.8rem,
				#1d2759 0.8rem 1.2rem,
				#4b5aa6 1.2rem 1.55rem
			);
		}

		.pdp-label {
			font-size: 0.9rem;
			padding: 0.12rem 0.7rem;
		}

		.pdp-floor {
			margin: 0.45rem 0.5rem 0;
		}

		.tr-stage {
			padding: 0.3rem 0.44rem 0.6rem;
		}

		.tr-head {
			height: 4.6rem;
		}

		.tr-bunny {
			left: 0.5rem;
			top: 0.65rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.tr-trail {
			top: 3.55rem;
		}

		.tr-token {
			width: 4.3rem;
			height: 4.3rem;
			padding: 0.28rem;
		}

		.tr-panels {
			gap: 0.5rem;
			margin-top: 0.1rem;
		}

		.tr-panel {
			height: 12.4rem;
			border-radius: 0.95rem;
		}

		.tr-sun {
			top: 0.55rem;
			right: 0.55rem;
			width: 2rem;
			height: 2rem;
		}

		.tr-cloud {
			top: 0.7rem;
			left: 0.5rem;
			width: 1.9rem;
			height: 0.58rem;
		}

		.tr-moon {
			top: 0.55rem;
			left: 0.55rem;
			width: 1.9rem;
			height: 1.9rem;
			box-shadow: inset -0.44rem 0.13rem 0 0 #f8e9b4;
		}

		.tr-hill {
			height: 4.1rem;
		}

		.tr-pine-1 {
			left: 0.35rem;
			width: 1.8rem;
			height: 3.2rem;
			bottom: 3.1rem;
		}

		.tr-pine-2 {
			right: 0.4rem;
			width: 1.5rem;
			height: 2.7rem;
			bottom: 3.4rem;
		}

		.tr-tree {
			left: 22%;
			bottom: 3.5rem;
			width: 0.42rem;
			height: 1.25rem;
		}

		.tr-tree::before {
			width: 2rem;
			height: 2rem;
			top: -1.3rem;
		}

		.tr-flower-1 {
			left: 0.55rem;
			bottom: 2.3rem;
		}

		.tr-flower-2 {
			right: 0.55rem;
			bottom: 1.9rem;
		}

		.tr-firefly-1 {
			top: 3.1rem;
			left: 34%;
		}

		.tr-firefly-2 {
			top: 4.2rem;
			right: 30%;
		}

		.tr-label {
			font-size: 0.92rem;
			padding: 0.13rem 0.7rem;
		}

		.tr-panel .tr-check {
			bottom: 0.45rem;
			right: 0.35rem;
		}

		.dna-check {
			width: 1.35rem;
			height: 1.35rem;
			font-size: 0.74rem;
		}

		.dna-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.cue-grid {
			gap: 0.4rem;
		}

		.cue-item figcaption {
			font-size: 0.52rem;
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
		.proto-shell :global(.batch-scene-art),
		.proto-shell :global(.batch-scene-art *),
		.proto-shell :global(.idle-bob-btn),
		.dna-pip,
		.dna-option,
		.dna-check,
		.dna-burst,
		.dna-spark,
		.sky-sun,
		.sky-moon,
		.sky-cloud,
		.sky-star,
		.sky-bunny.hop,
		.sky-port.good,
		.pdp-tassel,
		.pdp-lamp,
		.pdp-bunny.hop,
		.pdp-arch.good,
		.tr-bunny.hop,
		.tr-sun,
		.tr-cloud,
		.tr-star,
		.tr-firefly,
		.tr-token.fly-left,
		.tr-token.fly-right,
		.sky-tile.is-good,
		.sky-tile.is-wrong,
		.pdp-door.is-good,
		.pdp-door.is-wrong,
		.tr-panel.is-good,
		.tr-panel.is-wrong,
		.dna-win-cue :global(svg) {
			animation: none !important;
		}

		.dna-burst {
			display: none !important;
		}

		.sky-tile.is-good,
		.sky-tile.is-wrong,
		.pdp-door.is-good,
		.pdp-door.is-wrong,
		.tr-panel.is-good,
		.tr-panel.is-wrong,
		.sky-bunny.hop,
		.pdp-bunny.hop,
		.tr-bunny.hop,
		.sky-port.good,
		.pdp-arch.good {
			transform: none !important;
		}

		.tr-token {
			left: 50% !important;
			top: 0.15rem !important;
			transform: translateX(-50%) !important;
		}
	}
</style>
