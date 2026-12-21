<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Loud or quiet redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only the shared BatchSceneArt
	 * sound cues, BunnyFace (face.happy), FruitArt (fruit.apple / fruit.watermelon)
	 * and Confetti:
	 *   A Sound pads meadow (sp-) — two big meadow pads under the sound cue.
	 *   B Volume fader studio (vf-) — a vertical studio fader with two stops.
	 *   C Sound seesaw (ss-) — a garden seesaw that tips toward the chosen pan.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { LOUD_QUIET_ROUNDS, MAX_LOUD_QUIET_LEVEL, type LoudQuietId } from '#lib/loud-quiet.js';
	import {
		DEMO_BOARDS,
		DEMO_SCENES,
		LADDER_LEVELS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		optionMessageKey,
		type LoudQuietDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/loud-quiet-prototype.js';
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
	const LIGHTS = Array.from({ length: 8 }, (_, i) => i);

	let iteration = $state<PrototypeMechanicKey>('A');
	let mounted = $state(false);
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/loud-quiet', { locale }));

	onMount(() => {
		try {
			const variant = page.url.searchParams.get('variant');
			if (isPrototypeKey(variant)) iteration = variant;
		} catch {
			// keep default A
		}
		mounted = true;
	});

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<number | null>(null);
	let wrongIndex = $state<number | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const correctIndex = $derived(
		current.answer === 'loud' ? current.options.indexOf('loud') : current.options.indexOf('quiet')
	);
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	function labelFor(value: LoudQuietId): string {
		return words(optionMessageKey(value));
	}

	const promptText = $derived(m.loudquiet_prompt());
	const hintText = $derived(m.loudquiet_hint());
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
		wrongIndex = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(index: number): void {
		if (!alive || done || feedback !== null) return;
		if (current.options[index] === current.answer) {
			picked = index;
			wrongIndex = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongIndex = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
				} else {
					board += 1;
				}
			});
		} else {
			picked = index;
			wrongIndex = index;
			feedback = 'wrong';
			misses += 1;
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongIndex = null;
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
			// URL sync is best-effort in the prototype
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
	function boardSummary(b: LoudQuietDemoBoard): string {
		return `Board ${b.id} ${b.label}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done
			? '—'
			: `${current.scene} → ${current.answer} · options ${current.options.join(' / ')}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Chose ${current.options[picked]} ✓`
				: wrongActive && picked !== null
					? `Chose ${current.options[picked]} · not ${current.answer}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="lq-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="lq-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet soundIcon(value: LoudQuietId)}
	<span
		class="lq-ico"
		class:loud={value === 'loud'}
		class:quiet={value === 'quiet'}
		aria-hidden="true"
	>
		<i></i><i></i><i></i>
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done lq-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="lq-win-art" aria-hidden="true">
			<span class="lq-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="lq-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="lq-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Loud or quiet redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-ready={mounted}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Loud or quiet — mechanics</h1>
		<p>
			Learning goal: <strong>{m.loudquiet_desc()}</strong> Existing shape: a sound cue drawn by
			<code>BatchSceneArt</code> with <code>game="loud-quiet"</code> + <code>scene</code>, a
			localized prompt <code>loudquiet_prompt</code> (<strong class="proto-prompt">
				“{promptText}”
			</strong>), two answer buttons <code>loudquiet_loud</code> / <code>loudquiet_quiet</code>
			({m.loudquiet_loud()} /
			{m.loudquiet_quiet()}) and a hint <code>loudquiet_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>). <code>LOUD_QUIET_LEVELS</code> widens the
			scene set across {MAX_LOUD_QUIET_LEVEL} levels, <code>SCENE_ANSWER</code> maps each scene to
			loud or quiet, and <code>pickRounds</code> deals <code>LOUD_QUIET_ROUNDS</code>
			({LOUD_QUIET_ROUNDS}) rounds with shuffled options. This round prototypes three genuinely
			different mechanics over the same four demo boards mirroring the level ladder (levels {LADDER_LEVELS.join(
				', '
			)}) and validated against
			<code>LOUD_QUIET_LEVELS</code> / <code>SCENE_ANSWER</code> / seeded <code>pickRounds</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Sound pads meadow</strong>
			— a sunny meadow with sky, sun, clouds, hills, grass, flowers and butterflies, the shared Bunny
			as guide and the sound cue in a rounded bubble; two big pads below show the localized Loud / Quiet
			words in the round's option order. Tap the pad that matches the sound: honey ring on the pad, 6
			sparks fly and Bunny hops.
			<strong>B Volume fader studio</strong>
			— a cosy music studio with string lights, wooden floor, a speaker cabinet and the shared Bunny as
			engineer; the sound cue sits in a framed now-playing card and a tall wooden fader runs down the
			middle with a sliding knob and two stops showing the localized Loud / Quiet words in option order.
			Tap a stop: the knob slides to it, honey ring, 6 sparks and Bunny hop follow.
			<strong>C Sound seesaw</strong>
			— a sunny garden with hills, grass, clouds and the shared Bunny as playmate; the sound cue sits
			above a wooden plank balanced on a pivot, with a hanging pan at each end showing the localized Loud
			/ Quiet words in option order. Tap a pan: the beam tips toward it, honey ring, 6 sparks and Bunny
			hop follow. Every right answer gives localized <code>correctTap</code> “{m.correctTap()}” (<code>
				.feedback.good
			</code>), 6 sparks, <code>playSfx('correct')</code>, a 140 ms pip fill and a 1040 ms honey-pip
			hold (the hold pip waits empty, then fills, and the board advances when the hold ends); every
			wrong answer gives localized
			<code>tryAgain</code> “{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and
			a 900 ms lock on the options (no fail state, misses counted). The 4th-board win card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and Play
			again. Shared art only: <code>BatchSceneArt</code> (the 6 existing loud-quiet sound cues),
			<code>BunnyFace</code>
			(<code>face.happy</code>), <code>FruitArt</code> (<code>fruit.apple</code> +
			<code>fruit.watermelon</code>) and <code>Confetti</code> — existing shared components and art keys,
			no new art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Loud or quiet mechanics">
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
				<h2 class="proto-title">{m.loudquiet_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips lq-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip lq-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="lq-prompt">{promptText}</p>
				<p class="lq-hint">{hintText}</p>
				<p class="lq-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Sound pads meadow ─────────────────────────────────── -->
				<div
					class="lq-stage sp-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-feedback={done ? '' : (feedback ?? '')}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-correct-index={correctIndex}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sp-scene" aria-hidden="true">
							<span class="sp-sun"></span>
							<span class="sp-cloud sp-cloud-1"></span>
							<span class="sp-cloud sp-cloud-2"></span>
							<span class="sp-hill sp-hill-1"></span>
							<span class="sp-hill sp-hill-2"></span>
							<span class="sp-grass"></span>
							<span class="sp-butterfly sp-butterfly-1"></span>
							<span class="sp-butterfly sp-butterfly-2"></span>
							<span class="sp-flower sp-flower-1"></span>
							<span class="sp-flower sp-flower-2"></span>
						</div>
						<div class="sp-bunny lq-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="sp-cue lq-cue" class:glow={correct} aria-hidden="true">
							<span class="sp-ring sp-ring-1"></span>
							<span class="sp-ring sp-ring-2"></span>
							<span class="sp-cue-art lq-cue-art">
								<BatchSceneArt game="loud-quiet" scene={current.scene} />
							</span>
						</div>
						<div class="sp-pads" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && index === correctIndex}
								<button
									type="button"
									class="lq-option sp-option sp-pad sound-option"
									class:good={chosen}
									class:wrong={wrongActive && index === wrongIndex}
									data-value={option}
									data-index={index}
									aria-label={labelFor(option)}
									disabled={feedback !== null}
									onclick={() => answer(index)}
								>
									<span class="sp-pad-face">
										{@render soundIcon(option)}
										<span class="sp-pad-word">{labelFor(option)}</span>
									</span>
									{#if chosen}
										{@render sparks('sp-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Volume fader studio ───────────────────────────────── -->
				<div
					class="lq-stage vf-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-feedback={done ? '' : (feedback ?? '')}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-correct-index={correctIndex}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="vf-lights" aria-hidden="true">
							{#each LIGHTS as light (light)}
								<i></i>
							{/each}
						</div>
						<span class="vf-floor" aria-hidden="true"></span>
						<div class="vf-bunny lq-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="vf-speaker" aria-hidden="true">
							<i class="vf-cone"></i>
							<i class="vf-cone"></i>
						</div>
						<div class="vf-cue lq-cue" class:glow={correct} aria-hidden="true">
							<span class="vf-cue-art lq-cue-art">
								<BatchSceneArt game="loud-quiet" scene={current.scene} />
							</span>
						</div>
						<div class="vf-fader" data-knob={picked === null ? 'mid' : String(picked)}>
							<span class="vf-track" aria-hidden="true"></span>
							<span
								class="vf-knob"
								class:good={correct}
								class:wrong={wrongActive}
								aria-hidden="true"
							>
								<i></i>
							</span>
							<div class="vf-stops" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									{@const chosen = correct && index === correctIndex}
									<button
										type="button"
										class="lq-option vf-option vf-stop sound-option"
										class:good={chosen}
										class:wrong={wrongActive && index === wrongIndex}
										data-value={option}
										data-index={index}
										aria-label={labelFor(option)}
										disabled={feedback !== null}
										onclick={() => answer(index)}
									>
										{@render soundIcon(option)}
										<span class="vf-word">{labelFor(option)}</span>
										{#if chosen}
											{@render sparks('vf-burst')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Sound seesaw ─────────────────────────────────────── -->
				<div
					class="lq-stage ss-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-feedback={done ? '' : (feedback ?? '')}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-correct-index={correctIndex}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ss-sky" aria-hidden="true">
							<span class="ss-sun"></span>
							<span class="ss-cloud ss-cloud-1"></span>
							<span class="ss-cloud ss-cloud-2"></span>
							<span class="ss-hill ss-hill-1"></span>
							<span class="ss-hill ss-hill-2"></span>
							<span class="ss-grass"></span>
							<span class="ss-bloom ss-bloom-1"></span>
							<span class="ss-bloom ss-bloom-2"></span>
						</div>
						<div class="ss-bunny lq-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="ss-cue lq-cue" class:glow={correct} aria-hidden="true">
							<span class="ss-cue-art lq-cue-art">
								<BatchSceneArt game="loud-quiet" scene={current.scene} />
							</span>
						</div>
						<div class="ss-seesaw" data-tilt={picked === null ? 'mid' : String(picked)}>
							<div class="ss-tilt">
								<span class="ss-plank" aria-hidden="true"></span>
								<div class="ss-pans" role="group" aria-label={promptText}>
									{#each current.options as option, index (option)}
										{@const chosen = correct && index === correctIndex}
										<button
											type="button"
											class="lq-option ss-option ss-pan sound-option"
											class:good={chosen}
											class:wrong={wrongActive && index === wrongIndex}
											data-value={option}
											data-index={index}
											aria-label={labelFor(option)}
											disabled={feedback !== null}
											onclick={() => answer(index)}
										>
											<span class="ss-pan-body">
												{@render soundIcon(option)}
												<span class="ss-word">{labelFor(option)}</span>
												{#if chosen}
													{@render sparks('ss-burst')}
												{/if}
											</span>
										</button>
									{/each}
								</div>
							</div>
							<div class="ss-pivot" aria-hidden="true"></div>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback lq-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Loud or quiet">
		<h2>
			Shared art reused
			<small>
				{DEMO_SCENES.length} sound cues rendered by <code>BatchSceneArt</code> (<code>
					game="loud-quiet"
				</code>), the shared <code>BunnyFace</code> (<code>face.happy</code>) and the apple +
				watermelon win card — no new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SCENES as scene (scene)}
				<figure class="cue-item" data-cue={`scene-${scene}`} data-scene={scene}>
					<span class="cue-art"><BatchSceneArt game="loud-quiet" {scene} /></span>
					<figcaption>
						<code>scene {scene}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-cue="bunny">
				<span class="cue-art"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-cue="fruit-apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-cue="fruit-watermelon">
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

	.lq-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.lq-pips .pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.lq-pips .pip.full {
		transform: scale(1.12);
	}

	.lq-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.lq-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.lq-helper {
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

	.lq-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.lq-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared loud-or-quiet mechanics ────────────────────────────────────── */
	.lq-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.lq-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.lq-option {
		position: relative;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
	}

	.lq-option:disabled {
		cursor: default;
		opacity: 1;
	}

	.lq-option.good {
		z-index: 5;
		animation: lq-option-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.lq-option.wrong {
		z-index: 5;
		animation: lq-wobble 420ms ease-in-out 1;
	}

	@keyframes lq-option-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.34rem) scale(1.04);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01);
		}
		100% {
			transform: translateY(-0.08rem) scale(1.02);
		}
	}

	@keyframes lq-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(2deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(1deg);
		}
	}

	.lq-ico {
		display: inline-flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.17rem;
		height: 1.4rem;
		flex: none;
	}

	.lq-ico i {
		display: block;
		width: 0.28rem;
		border-radius: 999px;
		background: #d9731f;
	}

	.lq-ico.loud i {
		height: 0.65rem;
	}

	.lq-ico.loud i:nth-child(2) {
		height: 1.05rem;
	}

	.lq-ico.loud i:nth-child(3) {
		height: 1.4rem;
	}

	.lq-ico.quiet {
		align-items: center;
	}

	.lq-ico.quiet i {
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: #3d86c2;
	}

	.lq-ico.quiet i:nth-child(2) {
		width: 0.56rem;
		height: 0.56rem;
	}

	.lq-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.lq-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: lq-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.lq-spark:nth-child(2n) {
		background: #ffd166;
	}

	.lq-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes lq-spark-fly {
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

	.lq-feedback {
		margin-bottom: 0.1rem;
	}

	.lq-bunny {
		position: absolute;
		z-index: 3;
	}

	.lq-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.lq-bunny.hop {
		animation: lq-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes lq-bunny-hop {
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

	.lq-cue-art {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.lq-cue-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	@keyframes lq-sun-pulse {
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

	@keyframes lq-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes lq-butterfly-flutter {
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

	/* ── A — Sound pads meadow (sp-) ───────────────────────────────────────── */
	.sp-stage {
		background: linear-gradient(180deg, #b9e0fb 0%, #dff1ff 24%, #d4ecff 40%, #c6e6fb 100%);
		padding: 0.35rem 0.55rem 0.75rem;
	}

	.sp-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.sp-sun {
		position: absolute;
		top: 0.6rem;
		right: 22%;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: lq-sun-pulse 3.6s ease-in-out infinite;
	}

	.sp-cloud {
		position: absolute;
		width: 4rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.2rem 0.32rem 0 -0.2rem #ffffff,
			-1rem 0.32rem 0 -0.3rem #ffffff;
		animation: lq-cloud-drift 11s ease-in-out infinite alternate;
	}

	.sp-cloud-1 {
		top: 1.05rem;
		left: 25%;
	}

	.sp-cloud-2 {
		top: 2.2rem;
		left: 47%;
		width: 2.9rem;
		height: 0.82rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.sp-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.sp-hill-1 {
		top: 3.5rem;
		left: -8%;
		width: 62%;
		height: 4rem;
		background: #b4dd8c;
	}

	.sp-hill-2 {
		top: 3.1rem;
		right: -10%;
		width: 68%;
		height: 4.4rem;
		background: #9fd175;
	}

	.sp-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 6.2rem;
		bottom: 0;
		background: linear-gradient(#8fc46e, #79b25a);
	}

	.sp-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: lq-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.sp-butterfly-1 {
		top: 1.5rem;
		left: 36%;
	}

	.sp-butterfly-2 {
		top: 2.7rem;
		left: 58%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.sp-butterfly::before,
	.sp-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.sp-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.sp-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.sp-flower {
		position: absolute;
		z-index: 1;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.45rem 0 0 -0.13rem #ffffff,
			-0.45rem 0 0 -0.13rem #ffffff,
			0 0.45rem 0 -0.13rem #ffffff,
			0 -0.45rem 0 -0.13rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}

	.sp-flower-1 {
		left: 0.7rem;
		bottom: 0.55rem;
	}

	.sp-flower-2 {
		right: 0.8rem;
		bottom: 0.6rem;
	}

	.sp-bunny {
		top: 0.85rem;
		left: 1.05rem;
		width: 4rem;
		height: 4rem;
	}

	.sp-cue {
		position: relative;
		z-index: 2;
		width: 8.2rem;
		height: 8.2rem;
		margin: 0.35rem auto 0.15rem;
		padding: 0.3rem;
		border-radius: 1.5rem;
		background: #fffdf7;
		border: 3px solid #f3dcb4;
		box-shadow: 0 0.35rem 0.8rem rgba(80, 50, 20, 0.2);
		transition:
			box-shadow 120ms ease,
			border-color 120ms ease;
	}

	.sp-cue.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.35),
			0 0 1.5rem 0.35rem rgba(245, 166, 35, 0.5);
	}

	.sp-ring {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		border: 2px solid rgba(245, 166, 35, 0.7);
		opacity: 0;
		transform: translate(-50%, -50%) scale(0.9);
		pointer-events: none;
	}

	.sp-cue.glow .sp-ring {
		animation: sp-ring-out 1.1s ease-out infinite;
	}

	.sp-cue.glow .sp-ring-2 {
		animation-delay: 0.45s;
	}

	@keyframes sp-ring-out {
		0% {
			opacity: 0.8;
			transform: translate(-50%, -50%) scale(1);
		}
		100% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(1.55);
		}
	}

	.sp-pads {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.65rem;
		max-width: 33rem;
		margin: 0 auto;
		padding: 0 0.15rem;
	}

	.sp-pad {
		display: block;
		width: 100%;
		min-height: 6.4rem;
		padding: 0.55rem 0.6rem;
		border-radius: 1.35rem;
		border: 3px solid #ecd9bd;
		background: #fffdf7;
		text-align: center;
		box-shadow:
			0 0.25rem 0 #d9c3a0,
			0 0.4rem 0.7rem rgba(80, 55, 20, 0.16);
	}

	.sp-pad[data-value='loud'] {
		background: linear-gradient(180deg, #fff8ec, #ffe9cf);
		border-color: #f3c38a;
	}

	.sp-pad[data-value='quiet'] {
		background: linear-gradient(180deg, #f4faff, #dcefff);
		border-color: #a9d2f0;
	}

	.sp-pad-face {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
	}

	.sp-pad-word {
		font-size: 1.45rem;
		font-weight: 800;
		line-height: 1.15;
		color: var(--ink);
	}

	.sp-pad.good {
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
	}

	.sp-pad.wrong {
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
	}

	/* ── B — Volume fader studio (vf-) ─────────────────────────────────────── */
	.vf-stage {
		background: linear-gradient(180deg, #2f2a55 0%, #473a78 46%, #6d4a7a 82%, #7c4f5e 100%);
		padding: 0.45rem 0.65rem 0.85rem;
	}

	.vf-lights {
		position: absolute;
		top: 0.35rem;
		left: 7%;
		right: 7%;
		display: flex;
		justify-content: space-between;
		z-index: 1;
		pointer-events: none;
	}

	.vf-lights i {
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #ffd166;
		box-shadow: 0 0 0.55rem #ffd166;
		animation: vf-twinkle 2.4s ease-in-out infinite alternate;
	}

	.vf-lights i:nth-child(2n) {
		background: #ffb4a8;
		box-shadow: 0 0 0.55rem #ffb4a8;
		animation-delay: 0.6s;
	}

	.vf-lights i:nth-child(3n) {
		background: #9fd8ff;
		box-shadow: 0 0 0.55rem #9fd8ff;
		animation-delay: 1.1s;
	}

	@keyframes vf-twinkle {
		from {
			opacity: 0.55;
			transform: translateY(0);
		}
		to {
			opacity: 1;
			transform: translateY(0.12rem);
		}
	}

	.vf-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.3rem;
		background: repeating-linear-gradient(90deg, #8a5a3c 0 2.4rem, #7a4d33 2.4rem 4.8rem);
		border-top: 2px solid #a8704a;
		z-index: 0;
		pointer-events: none;
	}

	.vf-bunny {
		top: 1.55rem;
		left: 0.95rem;
		width: 3.8rem;
		height: 3.8rem;
	}

	.vf-speaker {
		position: absolute;
		top: 1.35rem;
		right: 0.95rem;
		width: 2.7rem;
		height: 3.8rem;
		padding: 0.32rem 0.28rem;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 0.28rem;
		border-radius: 0.6rem;
		background: linear-gradient(180deg, #463d75, #2a244c);
		border: 2px solid #8a78c4;
		box-shadow: 0 0.3rem 0.6rem rgba(15, 10, 35, 0.4);
		z-index: 2;
	}

	.vf-cone {
		display: block;
		width: 100%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: radial-gradient(
			circle at 42% 38%,
			#c3b6ee 0 18%,
			#7f6fbe 22% 46%,
			#3a3167 50% 100%
		);
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.16);
	}

	.vf-cone:last-child {
		width: 72%;
		margin: 0 auto;
	}

	.vf-stage[data-feedback='correct'] .vf-cone {
		animation: vf-thump 480ms ease-in-out infinite alternate;
	}

	@keyframes vf-thump {
		from {
			transform: scale(1);
		}
		to {
			transform: scale(1.12);
		}
	}

	.vf-cue {
		position: relative;
		z-index: 2;
		width: 7.6rem;
		height: 7.6rem;
		margin: 0.75rem auto 0.25rem;
		padding: 0.32rem;
		border-radius: 1.4rem;
		background: #fff8ea;
		border: 3px solid #f3d8a6;
		box-shadow: 0 0.45rem 1rem rgba(15, 10, 35, 0.4);
		transition:
			box-shadow 120ms ease,
			border-color 120ms ease;
	}

	.vf-cue.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.45),
			0 0 1.5rem 0.35rem rgba(245, 166, 35, 0.55);
	}

	.vf-fader {
		position: relative;
		z-index: 3;
		width: min(100%, 21rem);
		margin: 0.45rem auto 0;
		padding-left: 3rem;
	}

	.vf-stops {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		gap: 4.4rem;
	}

	.vf-track {
		position: absolute;
		left: 1.3rem;
		top: 1.8rem;
		bottom: 1.8rem;
		width: 0.52rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #f7e3c3, #d8b98c);
		box-shadow:
			inset 0 0 0 2px #a98559,
			0 0.12rem 0.25rem rgba(15, 10, 35, 0.3);
		z-index: 1;
	}

	.vf-knob {
		position: absolute;
		left: 1.3rem;
		z-index: 4;
		width: 2.6rem;
		height: 1.7rem;
		transform: translate(-50%, -50%);
		border-radius: 0.8rem;
		background: linear-gradient(180deg, #fff8ea, #f4d9a8);
		border: 2px solid #c98f4d;
		box-shadow: 0 0.25rem 0.5rem rgba(15, 10, 35, 0.4);
		display: grid;
		place-items: center;
		pointer-events: none;
		transition:
			top 140ms cubic-bezier(0.3, 1.3, 0.5, 1),
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.vf-knob i {
		display: block;
		width: 1.4rem;
		height: 0.22rem;
		border-radius: 999px;
		background: #b47a3c;
	}

	.vf-fader[data-knob='mid'] .vf-knob {
		top: 50%;
	}

	.vf-fader[data-knob='0'] .vf-knob {
		top: 1.8rem;
	}

	.vf-fader[data-knob='1'] .vf-knob {
		top: calc(100% - 1.8rem);
	}

	.vf-knob.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.5),
			0 0 1rem rgba(245, 166, 35, 0.6);
	}

	.vf-knob.wrong {
		border-color: #e4574f;
		box-shadow: 0 0 0 0.18rem rgba(228, 87, 79, 0.45);
	}

	.vf-stop {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		width: 100%;
		height: 3.6rem;
		padding: 0 0.6rem;
		border-radius: 1.1rem;
		border: 3px solid #ecd9bd;
		background: #fffdf7;
		box-shadow:
			0 0.24rem 0 #cdb693,
			0 0.35rem 0.6rem rgba(15, 10, 35, 0.25);
	}

	.vf-stop[data-value='loud'] {
		background: linear-gradient(180deg, #fff8ec, #ffe9cf);
		border-color: #f3c38a;
	}

	.vf-stop[data-value='quiet'] {
		background: linear-gradient(180deg, #f4faff, #dcefff);
		border-color: #a9d2f0;
	}

	.vf-word {
		font-size: 1.35rem;
		font-weight: 800;
		line-height: 1;
		color: var(--ink);
	}

	.vf-stop.good {
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.4rem 0.8rem rgba(20, 12, 40, 0.3);
	}

	.vf-stop.wrong {
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
	}

	/* ── C — Sound seesaw (ss-) ────────────────────────────────────────────── */
	.ss-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 24%,
			#d9f0c6 46%,
			#b7dd96 70%,
			#8fc46e 100%
		);
		padding: 0.35rem 0.55rem 0.65rem;
	}

	.ss-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.ss-sun {
		position: absolute;
		top: 0.55rem;
		right: 1.4rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.65);
		animation: lq-sun-pulse 3.6s ease-in-out infinite;
	}

	.ss-cloud {
		position: absolute;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: lq-cloud-drift 12s ease-in-out infinite alternate;
	}

	.ss-cloud-1 {
		top: 1.15rem;
		left: 33%;
	}

	.ss-cloud-2 {
		top: 2.35rem;
		left: 60%;
		width: 2.5rem;
		height: 0.72rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.ss-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.ss-hill-1 {
		bottom: 2.2rem;
		left: -10%;
		width: 60%;
		height: 3.2rem;
		background: #a6d67f;
	}

	.ss-hill-2 {
		bottom: 2.2rem;
		right: -12%;
		width: 65%;
		height: 3.6rem;
		background: #95cb6c;
	}

	.ss-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 3.4rem;
		background: linear-gradient(#8fc46e, #74ac55);
	}

	.ss-bloom {
		position: absolute;
		z-index: 1;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.36rem 0 0 -0.11rem #ffffff,
			-0.36rem 0 0 -0.11rem #ffffff,
			0 0.36rem 0 -0.11rem #ffffff,
			0 -0.36rem 0 -0.11rem #ffffff;
		pointer-events: none;
	}

	.ss-bloom-1 {
		left: 1rem;
		bottom: 0.45rem;
	}

	.ss-bloom-2 {
		right: 1.1rem;
		bottom: 0.5rem;
	}

	.ss-bunny {
		top: 0.8rem;
		left: 1rem;
		width: 3.8rem;
		height: 3.8rem;
	}

	.ss-cue {
		position: relative;
		z-index: 3;
		width: 7.2rem;
		height: 7.2rem;
		margin: 0.35rem auto 0.1rem;
		padding: 0.3rem;
		border-radius: 1.4rem;
		background: #fffdf7;
		border: 3px solid #f3dcb4;
		box-shadow: 0 0.3rem 0.7rem rgba(60, 80, 30, 0.2);
		transition:
			box-shadow 120ms ease,
			border-color 120ms ease;
	}

	.ss-cue.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.36),
			0 0 1.4rem 0.3rem rgba(245, 166, 35, 0.5);
	}

	.ss-seesaw {
		position: relative;
		z-index: 3;
		width: min(100%, 31rem);
		margin: 0.15rem auto 0;
		padding: 0 0.1rem 1.8rem;
	}

	.ss-tilt {
		position: relative;
		z-index: 2;
		transform-origin: 50% 0.55rem;
		transition: transform 140ms cubic-bezier(0.3, 1.3, 0.5, 1);
	}

	.ss-seesaw[data-tilt='mid'] .ss-tilt {
		transform: rotate(0deg);
	}

	.ss-seesaw[data-tilt='0'] .ss-tilt {
		transform: rotate(-6deg);
	}

	.ss-seesaw[data-tilt='1'] .ss-tilt {
		transform: rotate(6deg);
	}

	.ss-plank {
		position: absolute;
		top: 0.22rem;
		left: -0.25rem;
		right: -0.25rem;
		height: 0.6rem;
		border-radius: 0.4rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.16rem 0 #8a5726;
	}

	.ss-pans {
		position: relative;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.85rem;
		padding-top: 0.3rem;
	}

	.ss-pan {
		display: block;
		width: 100%;
		padding: 0.62rem 0 0;
		border: none;
		background: transparent;
		border-radius: 1rem;
	}

	.ss-pan::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.02rem;
		width: 2px;
		height: 0.78rem;
		background: #9a6a3a;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.ss-pan-body {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-height: 4.5rem;
		padding: 0.5rem 0.55rem;
		border-radius: 1.2rem;
		border: 3px solid #ecd9bd;
		background: #fffdf7;
		box-shadow:
			0 0.24rem 0 #cdb693,
			0 0.35rem 0.6rem rgba(60, 80, 30, 0.2);
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.ss-pan[data-value='loud'] .ss-pan-body {
		background: linear-gradient(180deg, #fff8ec, #ffe9cf);
		border-color: #f3c38a;
	}

	.ss-pan[data-value='quiet'] .ss-pan-body {
		background: linear-gradient(180deg, #f4faff, #dcefff);
		border-color: #a9d2f0;
	}

	.ss-pan.good .ss-pan-body {
		border-color: transparent;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.4rem 0.8rem rgba(60, 80, 30, 0.24);
	}

	.ss-pan.wrong .ss-pan-body {
		border-color: transparent;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
	}

	.ss-word {
		font-size: 1.4rem;
		font-weight: 800;
		line-height: 1.1;
		color: var(--ink);
	}

	.ss-pivot {
		position: absolute;
		left: 50%;
		top: 0.5rem;
		z-index: 1;
		width: 4.4rem;
		height: 5.4rem;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.ss-pivot::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		transform: translateX(-50%);
		border-left: 1.15rem solid transparent;
		border-right: 1.15rem solid transparent;
		border-bottom: 4.7rem solid #b07436;
		filter: drop-shadow(0 0.1rem 0 #8a5726);
	}

	.ss-pivot::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 4.2rem;
		height: 0.55rem;
		transform: translateX(-50%);
		border-radius: 0.35rem;
		background: #8a5726;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.lq-win-art {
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

	.lq-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.lq-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.lq-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.lq-win-stars span:nth-child(2) {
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

		.lq-prompt {
			font-size: 1.32rem;
		}

		.lq-helper {
			font-size: 0.84rem;
		}

		.lq-stage {
			border-radius: 1.15rem;
		}

		.sp-stage {
			padding: 0.3rem 0.45rem 0.65rem;
		}

		.sp-bunny {
			top: 0.7rem;
			left: 0.45rem;
			width: 3rem;
			height: 3rem;
		}

		.sp-sun {
			top: 0.6rem;
			right: 20%;
			width: 2.1rem;
			height: 2.1rem;
		}

		.sp-cloud-1 {
			top: 0.95rem;
			left: 24%;
			width: 3rem;
			height: 0.86rem;
		}

		.sp-cloud-2 {
			top: 2rem;
			left: 46%;
			width: 2.2rem;
			height: 0.66rem;
		}

		.sp-grass {
			top: 4.9rem;
		}

		.sp-hill-1 {
			top: 2.8rem;
			height: 3.2rem;
		}

		.sp-hill-2 {
			top: 2.5rem;
			height: 3.5rem;
		}

		.sp-butterfly-1 {
			top: 1.5rem;
			left: 41%;
		}

		.sp-butterfly-2 {
			top: 2.35rem;
			left: 62%;
		}

		.sp-cue {
			width: 6.6rem;
			height: 6.6rem;
			border-radius: 1.2rem;
			margin-top: 0.25rem;
		}

		.sp-pads {
			gap: 0.5rem;
		}

		.sp-pad {
			min-height: 5.5rem;
			padding: 0.45rem 0.35rem;
			border-radius: 1.05rem;
		}

		.sp-pad-word {
			font-size: 1.22rem;
		}

		.vf-stage {
			padding: 0.4rem 0.45rem 0.75rem;
		}

		.vf-bunny {
			top: 1.25rem;
			left: 0.5rem;
			width: 3rem;
			height: 3rem;
		}

		.vf-speaker {
			top: 1.15rem;
			right: 0.5rem;
			width: 2.3rem;
			height: 3.2rem;
		}

		.vf-cue {
			width: 6.4rem;
			height: 6.4rem;
			margin-top: 0.65rem;
			border-radius: 1.2rem;
		}

		.vf-fader {
			padding-left: 2.7rem;
			margin-top: 0.35rem;
		}

		.vf-track,
		.vf-knob {
			left: 1.15rem;
		}

		.vf-knob {
			width: 2.3rem;
			height: 1.55rem;
		}

		.vf-stops {
			gap: 4rem;
		}

		.vf-word {
			font-size: 1.2rem;
		}

		.ss-stage {
			padding: 0.3rem 0.45rem 0.55rem;
		}

		.ss-bunny {
			top: 0.65rem;
			left: 0.45rem;
			width: 3rem;
			height: 3rem;
		}

		.ss-sun {
			top: 0.55rem;
			right: 0.9rem;
			width: 2rem;
			height: 2rem;
		}

		.ss-cloud-1 {
			top: 1.05rem;
			left: 34%;
			width: 2.7rem;
			height: 0.8rem;
		}

		.ss-cloud-2 {
			top: 2.1rem;
			left: 60%;
			width: 2rem;
			height: 0.6rem;
		}

		.ss-cue {
			width: 6.2rem;
			height: 6.2rem;
			border-radius: 1.2rem;
		}

		.ss-pans {
			gap: 0.55rem;
		}

		.ss-pan-body {
			min-height: 4.1rem;
			gap: 0.3rem;
			padding: 0.45rem 0.3rem;
			border-radius: 1rem;
		}

		.ss-word {
			font-size: 1.18rem;
		}

		.lq-win-cue {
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
		.proto-shell :global(*),
		.proto-shell :global(*)::before,
		.proto-shell :global(*)::after,
		.proto-switcher :global(*),
		.proto-switcher :global(*)::before,
		.proto-switcher :global(*)::after {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.lq-burst {
			display: none !important;
		}

		.lq-option.good,
		.lq-option.wrong,
		.lq-bunny.hop {
			transform: none !important;
		}
	}
</style>
