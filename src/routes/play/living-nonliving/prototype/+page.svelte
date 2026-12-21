<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Living or not redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared BatchSceneArt
	 * (game="living-nonliving", the six existing scenes), BunnyFace (face.happy),
	 * FruitArt (apple + watermelon) and Confetti:
	 *   A Sorting baskets (sb-) — sunny meadow picnic, two woven baskets.
	 *   B Life detector (ld-) — Lumi's lab scanner, gauge and two light-up pads.
	 *   C Garden gates (gp-) — sunny garden fork with two paths to garden gates.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_SCENES,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		WIN_FRUITS,
		boardLabel,
		boardSummary,
		choiceSummary,
		isPrototypeKey,
		kickerLabel,
		mechanicConfig,
		optionPosition,
		pictureSummary,
		sceneArtKey,
		type LivingDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/living-nonliving-prototype.js';
	import { LIVING_NONLIVING_ROUNDS, type LivingId } from '#lib/living-nonliving.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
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

	// Prerender has no searchParams: fall back to A and let onMount read window.location.
	function variantFromPage(): PrototypeMechanicKey | null {
		try {
			const fromPage = page.url.searchParams.get('variant');
			return isPrototypeKey(fromPage) ? fromPage : null;
		} catch {
			return null;
		}
	}

	let iteration = $state<PrototypeMechanicKey>(variantFromPage() ?? 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/living-nonliving', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<LivingId | null>(null);
	let wrongOption = $state<LivingId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const pickedSlot = $derived(picked !== null ? optionPosition(current, picked) : -1);
	const needleTilt = $derived(feedback === null ? 0 : pickedSlot === 0 ? -28 : 28);

	function labelFor(value: LivingId): string {
		return value === 'living' ? m.living_living() : m.living_nonliving();
	}

	const promptText = $derived(m.living_prompt());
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

	function answer(value: LivingId): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			picked = value;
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
			picked = value;
			wrongOption = value;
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
		// Re-read the variant on the client (guarded so prerender never touches window).
		try {
			const fromLocation = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(fromLocation) && fromLocation !== iteration) {
				iteration = fromLocation;
				start();
			}
		} catch {
			// Restricted history / prerender: keep the variant resolved from page.url.
		}
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── State panel ─────────────────────────────────────────────────────────
	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		picture: done ? '—' : pictureSummary(current),
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			picked === null
				? '—'
				: choiceSummary(labelFor(picked), correct && !done, labelFor(current.answer)),
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="ln-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="ln-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done ln-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="ln-win-art" aria-hidden="true">
			<span class="ln-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="ln-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p class="ln-win-cheer">{m.cheer()}</p>
		<div class="ln-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>{m.replay()}</button>
		<p class="ln-win-note">{cfg.doneNote}</p>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Living or not redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Living or not — mechanics</h1>
		<p>
			Learning goal: <strong>{m.living_desc()}</strong> Existing shape: one picture from
			<code>BatchSceneArt</code> (<code>game="living-nonliving"</code>, six scenes: cat, tree, fish,
			rock, ball, car) with prompt <code>living_prompt</code>
			(<strong class="proto-prompt">“{m.living_prompt()}”</strong>) and hint
			<code>living_hint</code>
			(<strong class="proto-hint">“{m.living_hint()}”</strong>), two word buttons
			<code>living_living</code>
			/
			<code>living_nonliving</code>; <code>LIVING_NONLIVING_LEVELS</code> widens the scene pool (2 →
			4 → 6) over 10 levels and <code>pickRounds</code> deals <code>LIVING_NONLIVING_ROUNDS</code>
			({LIVING_NONLIVING_ROUNDS}) rounds with shuffled scenes and option order. This round
			prototypes three genuinely different mechanics over the same four demo boards mirroring the
			level ladder (levels 1, 4, 7, 10), derived from <code>LIVING_NONLIVING_LEVELS</code>/<code>
				pickRounds
			</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Sorting baskets</strong>
			— a sunny meadow picnic with sky, sun, clouds, hills, grass, butterflies and the shared Bunny as
			guest; the picture sits in a framed easel above two woven baskets (leafy green for living, pebbly
			brown for not living). Tap a basket: the easel picture hops, the chosen basket glows honey with
			a ✓ badge and 6 sparks fly.
			<strong>B Life detector</strong>
			— Lumi's little lab with hanging bulbs, turning gears and Bunny as lab assistant; the picture glows
			inside a round scanner window above a wooden console with a swinging gauge needle and two big light-up
			pads. Tap a pad: the needle swings to your side, the scanner lights honey and 6 sparks pop.
			<strong>C Garden gates</strong>
			— a sunny garden fork with a bubble picture on a stand, two dashed paths and Bunny as gardener;
			two arched gates (leafy green for living, rocky grey for not living) sit at the path ends. Tap a
			gate: the bubble travels down that path, the gate glows honey and 6 sparks fly. Every right answer
			gives localized
			<code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks, a 1040 ms
			honey-pip hold (the hold pip waits empty, then fills, and the board advances when the hold
			ends); every wrong answer gives localized <code>tryAgain</code> “{m.tryAgain()}” (<code>
				.feedback.retry
			</code>) with a coral wobble and a 900 ms lock on the options (no fail state, misses counted).
			The 4th-board win card shows localized <code>levelComplete</code> / <code>cheer</code> and
			<code>replay</code>
			“{m.replay()}”,
			<code>&lt;Confetti /&gt;</code> (skipped under reduced motion), realistic apple + watermelon
			in a dashed frame and 3 stars. Shared art only: <code>BatchSceneArt</code> (the 6 existing
			scenes),
			<code>BunnyFace</code> (<code>face.happy</code>), <code>FruitArt</code> (apple + watermelon)
			and
			<code>Confetti</code> — no new art keys or messages in this mechanics round. Play all three, then
			pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Living or not mechanics">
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
				<p class="proto-kicker">
					Board {board + 1} of {TOTAL_DEMO_BOARDS} · {kickerLabel(current)}
				</p>
				<h2 class="proto-title">{m.living_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips ln-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip ln-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="ln-prompt">{m.living_prompt()}</p>
				<p class="ln-hint">{m.living_hint()}</p>
				<p class="ln-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Sorting baskets ─────────────────────────────────── -->
				<div
					class="ln-stage sb-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done || picked === null ? '' : picked}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sb-scene" aria-hidden="true">
							<span class="sb-sun"></span>
							<span class="sb-cloud sb-cloud-1"></span>
							<span class="sb-cloud sb-cloud-2"></span>
							<span class="sb-hill sb-hill-1"></span>
							<span class="sb-hill sb-hill-2"></span>
							<span class="sb-grass"></span>
							<span class="sb-butterfly sb-butterfly-1"></span>
							<span class="sb-butterfly sb-butterfly-2"></span>
							<span class="sb-flower sb-flower-1"></span>
							<span class="sb-flower sb-flower-2"></span>
							<span class="sb-flower sb-flower-3"></span>
						</div>
						<div class="ln-bunny sb-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="sb-easel">
							<span class="sb-easel-leg sb-easel-leg-l" aria-hidden="true"></span>
							<span class="sb-easel-leg sb-easel-leg-r" aria-hidden="true"></span>
							<div class="sb-frame">
								<div
									class="ln-picture sb-picture"
									class:good={correct}
									class:wrong={wrongActive}
									data-scene={current.scene}
								>
									<BatchSceneArt game="living-nonliving" scene={current.scene} />
								</div>
							</div>
							<span class="sb-easel-ledge" aria-hidden="true"></span>
						</div>
						<div class="sb-baskets" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								{@const isWrong = wrongActive && option === wrongOption}
								<button
									type="button"
									class="ln-option sb-option sb-basket sb-{option}"
									class:good={chosen}
									class:wrong={isWrong}
									data-option={option}
									data-slot={index}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="sb-basket-rim" aria-hidden="true"></span>
									<span class="sb-basket-emblem" aria-hidden="true"></span>
									<span class="ln-option-label sb-option-label">{labelFor(option)}</span>
									{#if chosen}
										<span class="ln-pick" aria-hidden="true">✓</span>
										{@render sparks('sb-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Life detector ───────────────────────────────────── -->
				<div
					class="ln-stage ld-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done || picked === null ? '' : picked}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ld-scene" aria-hidden="true">
							<span class="ld-bulb ld-bulb-1"></span>
							<span class="ld-bulb ld-bulb-2"></span>
							<span class="ld-bulb ld-bulb-3"></span>
							<span class="ld-gear ld-gear-1"></span>
							<span class="ld-gear ld-gear-2"></span>
						</div>
						<div class="ln-bunny ld-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="ld-scanner" class:good={correct} class:wrong={wrongActive}>
							<span class="ld-scanline" aria-hidden="true"></span>
							<span class="ld-corner ld-corner-1" aria-hidden="true"></span>
							<span class="ld-corner ld-corner-2" aria-hidden="true"></span>
							<span class="ld-corner ld-corner-3" aria-hidden="true"></span>
							<span class="ld-corner ld-corner-4" aria-hidden="true"></span>
							<div
								class="ln-picture ld-window"
								class:good={correct}
								class:wrong={wrongActive}
								data-scene={current.scene}
							>
								<BatchSceneArt game="living-nonliving" scene={current.scene} />
							</div>
							{#if correct}
								{@render sparks('ld-burst')}
							{/if}
						</div>
						<div class="ld-console">
							<span class="ld-screw ld-screw-1" aria-hidden="true"></span>
							<span class="ld-screw ld-screw-2" aria-hidden="true"></span>
							<span class="ld-screw ld-screw-3" aria-hidden="true"></span>
							<span class="ld-screw ld-screw-4" aria-hidden="true"></span>
							<div
								class="ld-gauge"
								class:good={correct}
								class:wrong={wrongActive}
								style={`--tilt:${needleTilt}deg;`}
								aria-hidden="true"
							>
								<span class="ld-gauge-track"></span>
								<span class="ld-gauge-led ld-gauge-led-l" class:on={correct && pickedSlot === 0}
								></span>
								<span class="ld-gauge-led ld-gauge-led-r" class:on={correct && pickedSlot === 1}
								></span>
								<span class="ld-needle"></span>
								<span class="ld-gauge-hub"></span>
							</div>
							<div class="ld-options" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									{@const chosen = correct && option === current.answer}
									{@const isWrong = wrongActive && option === wrongOption}
									<button
										type="button"
										class="ln-option ld-option ld-pad ld-{option}"
										class:good={chosen}
										class:wrong={isWrong}
										data-option={option}
										data-slot={index}
										disabled={feedback !== null}
										onclick={() => answer(option)}
									>
										<span class="ld-pad-icon" aria-hidden="true"></span>
										<span class="ln-option-label ld-pad-label">{labelFor(option)}</span>
										<span class="ld-led" aria-hidden="true"></span>
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Garden gates ────────────────────────────────────── -->
				<div
					class="ln-stage gp-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done || picked === null ? '' : picked}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="gp-scene" aria-hidden="true">
							<span class="gp-sun"></span>
							<span class="gp-cloud gp-cloud-1"></span>
							<span class="gp-cloud gp-cloud-2"></span>
							<span class="gp-hill gp-hill-1"></span>
							<span class="gp-hill gp-hill-2"></span>
							<span class="gp-meadow"></span>
							<span class="gp-butterfly gp-butterfly-1"></span>
							<span class="gp-butterfly gp-butterfly-2"></span>
							<span class="gp-flower gp-flower-1"></span>
							<span class="gp-flower gp-flower-2"></span>
							<span class="gp-flower gp-flower-3"></span>
						</div>
						<div class="ln-bunny gp-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<span
							class="gp-trail gp-trail-left"
							class:lit={correct && pickedSlot === 0}
							aria-hidden="true"
						></span>
						<span
							class="gp-trail gp-trail-right"
							class:lit={correct && pickedSlot === 1}
							aria-hidden="true"
						></span>
						<div class="gp-top">
							<div class="gp-fork" class:good={correct} class:wrong={wrongActive}>
								<div
									class="ln-picture gp-bubble"
									class:good={correct}
									class:wrong={wrongActive}
									class:go-left={correct && pickedSlot === 0}
									class:go-right={correct && pickedSlot === 1}
									data-scene={current.scene}
								>
									<BatchSceneArt game="living-nonliving" scene={current.scene} />
								</div>
								<span class="gp-stand" aria-hidden="true"></span>
							</div>
							<span class="gp-leaf gp-leaf-1" aria-hidden="true"></span>
							<span class="gp-leaf gp-leaf-2" aria-hidden="true"></span>
							<span class="gp-leaf gp-leaf-3" aria-hidden="true"></span>
						</div>
						<div class="gp-gates" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								{@const isWrong = wrongActive && option === wrongOption}
								<button
									type="button"
									class="ln-option gp-option gp-gate gp-gate-{option} gp-slot-{index}"
									class:good={chosen}
									class:wrong={isWrong}
									data-option={option}
									data-slot={index}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="gp-arch" aria-hidden="true"><span class="gp-vine"></span></span>
									<span class="gp-sign">
										<span class="ln-option-label">{labelFor(option)}</span>
									</span>
									{#if chosen}
										<span class="ln-pick" aria-hidden="true">✓</span>
										{@render sparks('gp-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback ln-feedback"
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
					<dt>Picture</dt>
					<dd data-state="picture">{statePanel.picture}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Living or not">
		<h2>
			Shared art reused
			<small>
				The 6 existing <code>BatchSceneArt</code> scenes for <code>game="living-nonliving"</code>
				(legacy shared SVG art), the shared <code>BunnyFace</code> (<code>face.happy</code>) and the
				realistic
				<code>FruitArt</code> apple + watermelon stickers on the win card — no new art keys or messages
				in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SCENES as scene (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art" aria-hidden="true">
						<BatchSceneArt game="living-nonliving" {scene} />
					</span>
					<figcaption>
						<code>{sceneArtKey(scene)}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-art="face.happy">
				<span class="cue-art"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			{#each WIN_FRUITS as fruit, index (fruit)}
				<figure class="cue-item" data-fruit={fruit}>
					<span class="cue-art"><FruitArt {fruit} i={index} /></span>
					<figcaption>
						<code>fruit.{fruit}</code><small class="cue-shared">shared</small>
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

	.ln-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.ln-pips .ln-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.ln-pips .ln-pip.full {
		transform: scale(1.12);
	}

	.ln-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.55rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.ln-hint {
		margin: 0.25rem auto 0;
		max-width: 34rem;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
		line-height: 1.35;
	}

	.ln-helper {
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

	.ln-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.ln-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	.ln-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared stage, options, sparks, bunny ──────────────────────────────── */
	.ln-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.ln-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.ln-option {
		-webkit-tap-highlight-color: transparent;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		user-select: none;
	}

	.ln-option:disabled {
		cursor: default;
	}

	.ln-option-label {
		font-weight: 800;
		line-height: 1.2;
	}

	.ln-option.good {
		z-index: 6;
	}

	.ln-option.wrong {
		z-index: 6;
	}

	.ln-option.good .ln-option-label {
		background: #eaf6e6;
		border-color: #5da85f;
		color: #2d6b32;
	}

	.ln-option.wrong .ln-option-label {
		background: #fdecea;
		border-color: #e4574f;
		color: #b93a34;
	}

	.ln-picture {
		position: relative;
		z-index: 3;
		display: grid;
		place-items: center;
		overflow: hidden;
	}

	.ln-picture :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.ln-picture.good {
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.35),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
	}

	.ln-pick {
		position: absolute;
		top: 0.32rem;
		right: 0.36rem;
		z-index: 7;
		display: grid;
		place-items: center;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.86rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: ln-pick-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes ln-pick-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.ln-burst {
		position: absolute;
		left: 50%;
		top: 52%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 7;
		pointer-events: none;
	}

	.ln-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: ln-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.ln-spark:nth-child(2n) {
		background: #ffd166;
	}

	.ln-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes ln-spark-fly {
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

	.ln-bunny {
		position: absolute;
		z-index: 4;
		pointer-events: none;
	}

	.ln-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ln-bunny.hop {
		animation: ln-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes ln-bunny-hop {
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

	@keyframes ln-sun-pulse {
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

	@keyframes ln-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes ln-butterfly-flutter {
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

	@keyframes ln-leaf-sway {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(8deg);
		}
	}

	/* ── A — Sorting baskets (sb-) ─────────────────────────────────────────── */
	.sb-stage {
		background: linear-gradient(180deg, #b9e0fb 0%, #dff1ff 22%, #d4ecff 40%, #c6e6fb 100%);
		padding: 0.4rem 0.6rem 0.8rem;
	}

	.sb-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.sb-sun {
		position: absolute;
		top: 0.6rem;
		right: 16%;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: ln-sun-pulse 3.6s ease-in-out infinite;
	}

	.sb-cloud {
		position: absolute;
		width: 4rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.25rem 0.33rem 0 -0.2rem #ffffff,
			-1.05rem 0.33rem 0 -0.3rem #ffffff;
		animation: ln-cloud-drift 11s ease-in-out infinite alternate;
	}

	.sb-cloud-1 {
		top: 1.1rem;
		left: 24%;
	}

	.sb-cloud-2 {
		top: 2.45rem;
		left: 48%;
		width: 2.9rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.sb-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.sb-hill-1 {
		top: 2.5rem;
		left: -8%;
		width: 62%;
		height: 3.7rem;
		background: #b4dd8c;
	}

	.sb-hill-2 {
		top: 2.1rem;
		right: -10%;
		width: 66%;
		height: 4.1rem;
		background: #9fd175;
	}

	.sb-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 5rem;
		bottom: 0;
		background: linear-gradient(#8fc46e, #79b25a);
	}

	.sb-butterfly,
	.gp-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: ln-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.sb-butterfly::before,
	.sb-butterfly::after,
	.gp-butterfly::before,
	.gp-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.sb-butterfly::before,
	.gp-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.sb-butterfly::after,
	.gp-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.sb-butterfly-1 {
		top: 1.6rem;
		left: 34%;
	}

	.sb-butterfly-2 {
		top: 2.75rem;
		left: 58%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.sb-flower,
	.gp-flower {
		position: absolute;
		z-index: 2;
		width: 0.82rem;
		height: 0.82rem;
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

	.sb-flower-1 {
		left: 0.55rem;
		bottom: 0.45rem;
	}

	.sb-flower-2 {
		right: 0.6rem;
		bottom: 0.5rem;
	}

	.sb-flower-3 {
		top: 5.05rem;
		right: 32%;
	}

	.sb-bunny {
		top: 0.85rem;
		left: 1.05rem;
		width: 4rem;
		height: 4rem;
	}

	.sb-easel {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: fit-content;
		margin: 1rem auto 0;
		padding-bottom: 1.65rem;
	}

	.sb-frame {
		position: relative;
		z-index: 2;
		padding: 0.3rem 0.3rem 0.55rem;
		border-radius: 0.6rem;
		background: #fffdf7;
		border: 2px solid #ecd9bd;
		box-shadow: 0 0.38rem 0.75rem rgba(80, 50, 20, 0.22);
		transform: rotate(-1.6deg);
	}

	.sb-picture {
		width: 7.4rem;
		height: 7.4rem;
		border-radius: 0.42rem;
		background: #fff7e8;
		transition: box-shadow 180ms ease;
	}

	.sb-picture.good {
		animation: sb-picture-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sb-picture.wrong {
		animation: sb-picture-shake 420ms ease-in-out 1;
	}

	@keyframes sb-picture-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.07) rotate(2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(-1deg);
		}
		100% {
			transform: translateY(-0.18rem) scale(1.04);
		}
	}

	@keyframes sb-picture-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.28rem) rotate(-3deg);
		}
		55% {
			transform: translateX(0.24rem) rotate(2.5deg);
		}
		80% {
			transform: translateX(-0.14rem) rotate(-1.5deg);
		}
	}

	.sb-easel-leg {
		position: absolute;
		top: 6.4rem;
		z-index: 1;
		width: 0.36rem;
		height: 3.1rem;
		border-radius: 0.2rem;
		background: linear-gradient(90deg, #cf9552, #a86d34);
		box-shadow: 0 0.1rem 0.15rem rgba(80, 45, 15, 0.25);
	}

	.sb-easel-leg-l {
		left: 2.2rem;
		transform: rotate(18deg);
	}

	.sb-easel-leg-r {
		right: 2.2rem;
		transform: rotate(-18deg);
	}

	.sb-easel-ledge {
		position: absolute;
		bottom: 0.95rem;
		left: 50%;
		transform: translateX(-50%);
		width: 9.2rem;
		height: 0.56rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow:
			0 0.16rem 0 #8a5726,
			0 0.3rem 0.45rem rgba(80, 45, 15, 0.22);
		z-index: 1;
	}

	.sb-baskets {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem;
		width: 100%;
		max-width: 30rem;
		margin: 0.55rem auto 0;
		padding: 0 0.15rem;
	}

	.sb-basket {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 6.1rem;
		padding: 1.2rem 0.5rem 0.65rem;
		border: 3px solid #b07436;
		border-radius: 1rem 1rem 1.8rem 1.8rem;
		background: repeating-linear-gradient(0deg, #e8c187 0 0.42rem, #d2a061 0.42rem 0.58rem);
		box-shadow:
			0 0.32rem 0 #9a6a3a,
			0 0.5rem 0.8rem rgba(80, 45, 15, 0.2),
			inset 0 0.2rem 0 rgba(255, 244, 225, 0.5);
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.sb-basket-rim {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: -0.42rem;
		height: 0.72rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 238, 210, 0.5),
			0 0.12rem 0.2rem rgba(80, 45, 15, 0.25);
	}

	.sb-basket-emblem {
		position: absolute;
		top: -1rem;
		left: 50%;
		transform: translateX(-50%);
		z-index: 2;
		display: grid;
		place-items: center;
		width: 1.95rem;
		height: 1.95rem;
		border-radius: 50%;
		border: 2px solid #fffdf7;
		box-shadow: 0 0.15rem 0.3rem rgba(80, 45, 15, 0.25);
		background: #6fbf73;
	}

	.sb-basket-emblem::before {
		content: '';
		display: block;
		width: 0.72rem;
		height: 0.95rem;
		border-radius: 0 999px 0 999px;
		background: #fffdf7;
		transform: rotate(-24deg);
	}

	.sb-basket[data-option='nonliving'] .sb-basket-emblem {
		background: #9aa4ad;
	}

	.sb-basket[data-option='nonliving'] .sb-basket-emblem::before {
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 46% 54% 50% 50%;
		background: #f3f5f7;
		transform: rotate(12deg);
		box-shadow: inset -0.16rem -0.14rem 0 rgba(90, 100, 110, 0.35);
	}

	.sb-option-label {
		position: relative;
		z-index: 2;
		display: inline-block;
		padding: 0.16rem 0.62rem;
		border-radius: 999px;
		background: #fffaf0;
		border: 2px solid #e6cfa8;
		color: var(--ink);
		font-size: clamp(0.98rem, 2.1vw, 1.14rem);
		white-space: nowrap;
		box-shadow: 0 0.12rem 0 rgba(120, 80, 35, 0.18);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			color 180ms ease;
	}

	.sb-basket.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.35),
			0 0.4rem 0 #c4841a,
			0 0.6rem 1rem rgba(140, 90, 20, 0.25);
		animation: sb-basket-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sb-basket.good .sb-basket-rim {
		background: linear-gradient(180deg, #ffd166, #f5a623);
	}

	.sb-basket.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.28),
			0 0.32rem 0 #b93a34;
		animation: sb-basket-wobble 420ms ease-in-out 1;
	}

	@keyframes sb-basket-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.42rem) scale(1.045) rotate(-1deg);
		}
		70% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.1rem) scale(1.02);
		}
	}

	@keyframes sb-basket-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.28rem) rotate(2.6deg);
		}
		60% {
			transform: translateX(-0.2rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.14rem) rotate(1.2deg);
		}
	}

	/* ── B — Life detector (ld-) ───────────────────────────────────────────── */
	.ld-stage {
		background:
			radial-gradient(circle at 14% 22%, rgba(255, 255, 255, 0.75) 0 0.16rem, transparent 0.19rem) 0
				0 / 1.7rem 1.7rem,
			linear-gradient(180deg, #d7ebfb 0%, #e8f5ff 40%, #d9eef0 100%);
		padding: 0.45rem 0.65rem 0.85rem;
	}

	.ld-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.ld-bulb {
		position: absolute;
		top: 0;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff6c8, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.7rem rgba(255, 210, 74, 0.9);
		animation: ld-bulb-glow 2.8s ease-in-out infinite;
	}

	.ld-bulb::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 2px;
		height: 1.5rem;
		transform: translateX(-50%);
		background: #b98a5a;
	}

	.ld-bulb-1 {
		top: 1.9rem;
		left: 38%;
	}

	.ld-bulb-2 {
		top: 2.4rem;
		left: 50%;
		animation-delay: -0.9s;
	}

	.ld-bulb-3 {
		top: 1.9rem;
		left: 62%;
		animation-delay: -1.7s;
	}

	@keyframes ld-bulb-glow {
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

	.ld-gear {
		position: absolute;
		z-index: 1;
		border-radius: 50%;
		background:
			radial-gradient(circle at 50% 50%, #e8f4fb 0 30%, transparent 31%),
			repeating-conic-gradient(#9fb3c4 0 15deg, #c5d3de 15deg 30deg);
		box-shadow: 0 0.18rem 0.35rem rgba(60, 80, 100, 0.22);
		opacity: 0.9;
		animation: ld-gear-turn 9s linear infinite;
	}

	.ld-gear-1 {
		top: 0.85rem;
		right: 1.1rem;
		width: 2.4rem;
		height: 2.4rem;
	}

	.ld-gear-2 {
		top: 2.9rem;
		right: 2.4rem;
		width: 1.45rem;
		height: 1.45rem;
		animation-direction: reverse;
		animation-duration: 6.5s;
	}

	@keyframes ld-gear-turn {
		to {
			transform: rotate(360deg);
		}
	}

	.ld-bunny {
		top: 0.75rem;
		left: 0.95rem;
		width: 3.5rem;
		height: 3.5rem;
	}

	.ld-scanner {
		position: relative;
		z-index: 2;
		width: fit-content;
		margin: 0.45rem auto 0.55rem;
		padding: 0.52rem;
		border-radius: 1.7rem;
		background: linear-gradient(180deg, #50647a, #35465a);
		box-shadow:
			0 0.32rem 0 #263445,
			0 0.5rem 1rem rgba(40, 60, 80, 0.25),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.25);
		transition: box-shadow 200ms ease;
	}

	.ld-scanner.good {
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.35),
			0 0 1.3rem 0.3rem rgba(245, 166, 35, 0.55),
			0 0.32rem 0 #263445;
	}

	.ld-scanner.wrong {
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.28),
			0 0.32rem 0 #263445;
	}

	.ld-window {
		width: 7.7rem;
		height: 7.7rem;
		border-radius: 1.2rem;
		background: #fffdf7;
		box-shadow: inset 0 0 0 0.18rem rgba(90, 169, 230, 0.25);
		transition: box-shadow 200ms ease;
	}

	.ld-window.good {
		animation: ld-window-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ld-window.wrong {
		animation: ld-window-shake 420ms ease-in-out 1;
	}

	@keyframes ld-window-pop {
		0% {
			transform: scale(1);
		}
		40% {
			transform: scale(1.07) rotate(-1.4deg);
		}
		70% {
			transform: scale(1.01) rotate(0.8deg);
		}
		100% {
			transform: scale(1.03);
		}
	}

	@keyframes ld-window-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.22rem) rotate(-2deg);
		}
		55% {
			transform: translateX(0.2rem) rotate(2deg);
		}
		80% {
			transform: translateX(-0.12rem) rotate(-1deg);
		}
	}

	.ld-scanline {
		position: absolute;
		left: 0.95rem;
		right: 0.95rem;
		top: 1.3rem;
		z-index: 4;
		height: 0.16rem;
		border-radius: 999px;
		background: linear-gradient(90deg, transparent, #f5a623, transparent);
		opacity: 0.85;
		pointer-events: none;
		animation: ld-scan 2.3s ease-in-out infinite alternate;
	}

	@keyframes ld-scan {
		from {
			transform: translateY(0);
		}
		to {
			transform: translateY(5.9rem);
		}
	}

	.ld-corner {
		position: absolute;
		z-index: 5;
		width: 0.85rem;
		height: 0.85rem;
		border: 0 solid rgba(245, 166, 35, 0.95);
		pointer-events: none;
	}

	.ld-corner-1 {
		top: 0.86rem;
		left: 0.86rem;
		border-top-width: 3px;
		border-left-width: 3px;
		border-top-left-radius: 0.35rem;
	}

	.ld-corner-2 {
		top: 0.86rem;
		right: 0.86rem;
		border-top-width: 3px;
		border-right-width: 3px;
		border-top-right-radius: 0.35rem;
	}

	.ld-corner-3 {
		bottom: 0.86rem;
		left: 0.86rem;
		border-bottom-width: 3px;
		border-left-width: 3px;
		border-bottom-left-radius: 0.35rem;
	}

	.ld-corner-4 {
		bottom: 0.86rem;
		right: 0.86rem;
		border-bottom-width: 3px;
		border-right-width: 3px;
		border-bottom-right-radius: 0.35rem;
	}

	.ld-burst {
		top: 50%;
		left: 50%;
	}

	.ld-console {
		position: relative;
		z-index: 2;
		max-width: 32rem;
		margin: 0 auto;
		padding: 0.5rem 0.7rem 0.8rem;
		border-radius: 1.1rem;
		border: 2px solid #c79a68;
		background: linear-gradient(180deg, #f3e3cd 0%, #e6c9a2 55%, #d4ad7c 100%);
		box-shadow:
			0 0.4rem 0 #a57b4d,
			0 0.65rem 1.1rem rgba(80, 45, 15, 0.22),
			inset 0 0.15rem 0 rgba(255, 250, 240, 0.6);
	}

	.ld-screw {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff3d6, #b98a5a 70%, #8a6238);
		box-shadow: inset 0 0 0 1px rgba(80, 50, 20, 0.35);
	}

	.ld-screw-1 {
		top: 0.35rem;
		left: 0.4rem;
	}

	.ld-screw-2 {
		top: 0.35rem;
		right: 0.4rem;
	}

	.ld-screw-3 {
		bottom: 0.35rem;
		left: 0.4rem;
	}

	.ld-screw-4 {
		bottom: 0.35rem;
		right: 0.4rem;
	}

	.ld-gauge {
		position: relative;
		height: 2rem;
		max-width: 22rem;
		margin: 0.15rem auto 0.55rem;
	}

	.ld-gauge-track {
		position: absolute;
		left: 0.4rem;
		right: 0.4rem;
		bottom: 0.35rem;
		height: 0.95rem;
		border-radius: 999px;
		border: 2px solid #b98a5a;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 1.02rem,
				rgba(122, 90, 60, 0.28) 1.02rem 1.08rem
			),
			linear-gradient(90deg, rgba(93, 168, 95, 0.32), #fffaf0 44% 56%, rgba(120, 138, 156, 0.34));
		box-shadow: inset 0 0.14rem 0.28rem rgba(80, 45, 15, 0.2);
	}

	.ld-gauge-led {
		position: absolute;
		bottom: 0.58rem;
		z-index: 2;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		border: 2px solid #fff7ec;
		background: #b9c3cc;
		transition:
			background-color 160ms ease,
			box-shadow 160ms ease;
	}

	.ld-gauge-led-l {
		left: 0.75rem;
	}

	.ld-gauge-led-r {
		right: 0.75rem;
	}

	.ld-gauge-led.on {
		background: #f5a623;
		box-shadow: 0 0 0.5rem rgba(245, 166, 35, 0.95);
	}

	.ld-gauge.good .ld-gauge-led.on {
		background: #5da85f;
		box-shadow: 0 0 0.5rem rgba(93, 168, 95, 0.95);
	}

	.ld-needle {
		position: absolute;
		left: 50%;
		bottom: 0.85rem;
		z-index: 3;
		width: 0.24rem;
		height: 1.8rem;
		margin-left: -0.12rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #e4574f 0 34%, #4a342e 34% 100%);
		transform-origin: 50% 100%;
		transform: rotate(var(--tilt, 0deg));
		transition: transform 220ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.ld-gauge.good .ld-needle {
		background: linear-gradient(180deg, #f5a623 0 38%, #8a5726 38% 100%);
	}

	.ld-gauge.wrong .ld-needle {
		background: linear-gradient(180deg, #e4574f 0 40%, #7a2f2a 40% 100%);
	}

	.ld-gauge.wrong {
		animation: ld-gauge-shake 420ms ease-in-out 1;
	}

	@keyframes ld-gauge-shake {
		0%,
		100% {
			transform: translateX(0);
		}
		25% {
			transform: translateX(-0.18rem);
		}
		55% {
			transform: translateX(0.16rem);
		}
		80% {
			transform: translateX(-0.1rem);
		}
	}

	.ld-gauge-hub {
		position: absolute;
		left: 50%;
		bottom: 0.58rem;
		z-index: 4;
		width: 0.62rem;
		height: 0.62rem;
		margin-left: -0.31rem;
		border-radius: 50%;
		border: 2px solid #8a5726;
		background: radial-gradient(circle at 35% 35%, #fff3d6, #c58a4d);
	}

	.ld-options {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.65rem;
	}

	.ld-pad {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-height: 4.6rem;
		padding: 0.65rem 1.25rem 0.65rem 0.6rem;
		border: 3px solid #c9a678;
		border-radius: 1rem;
		background: linear-gradient(180deg, #fffaf0, #f7e6c8);
		color: var(--ink);
		font-weight: 800;
		box-shadow:
			0 0.3rem 0 #c79a68,
			0 0.45rem 0.8rem rgba(80, 45, 15, 0.16);
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			border-color 160ms ease,
			background 160ms ease;
	}

	.ld-pad-icon {
		flex: none;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		background: #dff0d8;
		border: 2px solid #5da85f;
	}

	.ld-pad-icon::before {
		content: '';
		display: block;
		width: 0.72rem;
		height: 0.95rem;
		border-radius: 0 999px 0 999px;
		background: #5da85f;
		transform: rotate(-26deg);
	}

	.ld-pad[data-option='nonliving'] .ld-pad-icon {
		background: #e6ebf0;
		border-color: #7d8fa1;
	}

	.ld-pad[data-option='nonliving'] .ld-pad-icon::before {
		width: 0.88rem;
		height: 0.88rem;
		border-radius: 46% 54% 50% 50%;
		background: radial-gradient(circle at 35% 30%, #c3ced9, #7d8fa1 70%, #62758a);
		transform: rotate(10deg);
	}

	.ld-pad-label {
		font-size: clamp(1rem, 2vw, 1.18rem);
		white-space: nowrap;
		transition: color 160ms ease;
	}

	.ld-led {
		position: absolute;
		top: 0.4rem;
		right: 0.5rem;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #d9c9b2;
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.6);
		transition:
			background-color 160ms ease,
			box-shadow 160ms ease;
	}

	.ld-pad.good {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff8e6, #ffe9bd);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.4rem rgba(245, 166, 35, 0.35),
			0 0.3rem 0 #c4841a,
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.2);
		animation: ld-pad-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ld-pad.good .ld-led {
		background: #f5a623;
		box-shadow: 0 0 0.55rem rgba(245, 166, 35, 0.95);
	}

	.ld-pad.good .ld-pad-label {
		color: #8a5210;
	}

	.ld-pad.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff3f1, #fbdcd9);
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.38rem rgba(228, 87, 79, 0.26),
			0 0.3rem 0 #b93a34;
		animation: ld-pad-wobble 420ms ease-in-out 1;
	}

	.ld-pad.wrong .ld-led {
		background: #e4574f;
		box-shadow: 0 0 0.45rem rgba(228, 87, 79, 0.8);
	}

	@keyframes ld-pad-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.32rem) scale(1.04);
		}
		70% {
			transform: translateY(0.04rem) scale(1.01);
		}
		100% {
			transform: translateY(-0.06rem) scale(1.02);
		}
	}

	@keyframes ld-pad-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.28rem) rotate(-2.4deg);
		}
		40% {
			transform: translateX(0.26rem) rotate(2.2deg);
		}
		60% {
			transform: translateX(-0.18rem) rotate(-1.6deg);
		}
		80% {
			transform: translateX(0.12rem) rotate(1deg);
		}
	}

	/* ── C — Garden gates (gp-) ────────────────────────────────────────────── */
	.gp-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 24%,
			#d4efc0 46%,
			#a9d888 66%,
			#8fc46e 100%
		);
		padding: 0.4rem 0.6rem 0.85rem;
	}

	.gp-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.gp-sun {
		position: absolute;
		top: 0.55rem;
		right: 2rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.65);
		animation: ln-sun-pulse 3.6s ease-in-out infinite;
	}

	.gp-cloud {
		position: absolute;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: ln-cloud-drift 12s ease-in-out infinite alternate;
	}

	.gp-cloud-1 {
		top: 1.2rem;
		left: 38%;
	}

	.gp-cloud-2 {
		top: 2.5rem;
		left: 55%;
		width: 2.5rem;
		height: 0.75rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.gp-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.gp-hill-1 {
		top: 3.2rem;
		left: -8%;
		width: 64%;
		height: 3.6rem;
		background: #b4dd8c;
	}

	.gp-hill-2 {
		top: 2.8rem;
		right: -10%;
		width: 66%;
		height: 4rem;
		background: #9fd175;
	}

	.gp-meadow {
		position: absolute;
		left: 0;
		right: 0;
		top: 6.1rem;
		bottom: 0;
		background: linear-gradient(#8fc46e, #74ab55);
	}

	.gp-butterfly-1 {
		top: 2.1rem;
		left: 31%;
	}

	.gp-butterfly-2 {
		top: 1.2rem;
		left: 56%;
		animation-delay: -1.2s;
		animation-duration: 3.3s;
	}

	.gp-flower-1 {
		left: 0.6rem;
		bottom: 0.4rem;
	}

	.gp-flower-2 {
		right: 0.65rem;
		bottom: 0.45rem;
	}

	.gp-flower-3 {
		top: 6.5rem;
		left: 1.4rem;
	}

	.gp-bunny {
		top: 0.55rem;
		left: 0.8rem;
		width: 3.4rem;
		height: 3.4rem;
	}

	.gp-top {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		height: 8.3rem;
		margin-top: 0.25rem;
	}

	.gp-fork {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: fit-content;
		height: fit-content;
		margin-top: 0.3rem;
	}

	.gp-bubble {
		--travel-x: 5.2rem;
		--travel-y: 1.9rem;
		width: 7.1rem;
		height: 7.1rem;
		border-radius: 50%;
		border: 0.3rem solid #fffdf7;
		background: radial-gradient(circle at 38% 30%, #ffffff, #fff4e0 70%, #f6e3c4);
		box-shadow:
			0 0 0 0.18rem #e6cfa8,
			0 0.45rem 0.9rem rgba(80, 45, 15, 0.2),
			inset 0 -0.25rem 0.5rem rgba(200, 160, 100, 0.18);
		transition: box-shadow 180ms ease;
	}

	.gp-bubble.good {
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.35),
			0 0.45rem 0.9rem rgba(140, 90, 20, 0.25);
	}

	.gp-bubble.good.go-left {
		animation: gp-travel-left 760ms cubic-bezier(0.4, 0.1, 0.3, 1) both;
	}

	.gp-bubble.good.go-right {
		animation: gp-travel-right 760ms cubic-bezier(0.4, 0.1, 0.3, 1) both;
	}

	.gp-bubble.wrong {
		animation: gp-bubble-shake 420ms ease-in-out 1;
	}

	@keyframes gp-travel-left {
		0% {
			transform: translate(0, 0) scale(1) rotate(0deg);
		}
		55% {
			transform: translate(calc(-0.6 * var(--travel-x)), -1.1rem) scale(0.86) rotate(-6deg);
		}
		100% {
			transform: translate(calc(-1 * var(--travel-x)), var(--travel-y)) scale(0.6) rotate(4deg);
		}
	}

	@keyframes gp-travel-right {
		0% {
			transform: translate(0, 0) scale(1) rotate(0deg);
		}
		55% {
			transform: translate(calc(0.6 * var(--travel-x)), -1.1rem) scale(0.86) rotate(6deg);
		}
		100% {
			transform: translate(var(--travel-x), var(--travel-y)) scale(0.6) rotate(-4deg);
		}
	}

	@keyframes gp-bubble-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.2rem) rotate(-2deg);
		}
		55% {
			transform: translateX(0.18rem) rotate(2deg);
		}
		80% {
			transform: translateX(-0.1rem) rotate(-1deg);
		}
	}

	.gp-stand {
		position: relative;
		z-index: 1;
		width: 0.62rem;
		height: 1.15rem;
		margin-top: -0.15rem;
		border-radius: 0 0 0.3rem 0.3rem;
		background: linear-gradient(90deg, #c58a4d, #a86d34);
		box-shadow: 0 0.12rem 0.2rem rgba(80, 45, 15, 0.22);
	}

	.gp-stand::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.28rem;
		width: 2.4rem;
		height: 0.5rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: rgba(60, 90, 40, 0.28);
	}

	.gp-leaf {
		position: absolute;
		z-index: 2;
		width: 1.15rem;
		height: 0.62rem;
		border-radius: 999px 0 999px 0;
		background: #5da85f;
		transform-origin: left center;
		pointer-events: none;
		animation: ln-leaf-sway 3.2s ease-in-out infinite;
	}

	.gp-leaf-1 {
		top: 0.45rem;
		left: 27%;
	}

	.gp-leaf-2 {
		top: 0.9rem;
		right: 25%;
		background: #6bb86c;
		animation-delay: -1.1s;
	}

	.gp-leaf-3 {
		top: 5.75rem;
		right: 19%;
		background: #6bb86c;
		animation-delay: -0.5s;
	}

	.gp-trail {
		position: absolute;
		z-index: 1;
		top: 6.9rem;
		width: 34%;
		height: 3rem;
		border-top: 0.22rem dashed rgba(255, 255, 255, 0.82);
		border-radius: 50%;
		opacity: 0.85;
		pointer-events: none;
		transition:
			border-color 200ms ease,
			opacity 200ms ease;
	}

	.gp-trail-left {
		left: 17%;
		transform: rotate(-17deg);
	}

	.gp-trail-right {
		right: 17%;
		transform: rotate(17deg);
	}

	.gp-trail.lit {
		border-color: #f5a623;
		opacity: 1;
	}

	.gp-gates {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem;
		width: 100%;
		max-width: 30rem;
		margin: 0.35rem auto 0;
		padding: 0 0.15rem;
	}

	.gp-gate {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		min-height: 6.3rem;
		padding: 3.45rem 0.45rem 0.55rem;
		border: 3px solid #6da84f;
		border-radius: 5.5rem 5.5rem 0.95rem 0.95rem;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.3) 0 2px, transparent 2px 1.05rem),
			linear-gradient(180deg, #dff0cf 0%, #b9dd9a 55%, #a2d083 100%);
		box-shadow:
			0 0.32rem 0 #5c8f42,
			0 0.5rem 0.8rem rgba(50, 80, 30, 0.22),
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.5);
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.gp-gate[data-option='nonliving'] {
		border-color: #8a97a3;
		background:
			radial-gradient(circle at 24% 34%, rgba(255, 255, 255, 0.55) 0 0.26rem, transparent 0.29rem) 0
				0 / 1.55rem 1.35rem,
			linear-gradient(180deg, #e2e8ed 0%, #bcc7d1 55%, #a7b4c0 100%);
		box-shadow:
			0 0.32rem 0 #78848f,
			0 0.5rem 0.8rem rgba(60, 74, 88, 0.24),
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.55);
	}

	.gp-arch {
		position: absolute;
		top: 0.5rem;
		left: 50%;
		transform: translateX(-50%);
		display: grid;
		place-items: center;
		width: 2.85rem;
		height: 2.85rem;
		border-radius: 50% 50% 0.75rem 0.75rem;
		border: 3px solid #6da84f;
		background: #f1f9e8;
		box-shadow: inset 0 0.14rem 0.3rem rgba(60, 100, 40, 0.18);
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.gp-gate[data-option='nonliving'] .gp-arch {
		border-color: #8a97a3;
		background: #eef1f4;
		box-shadow: inset 0 0.14rem 0.3rem rgba(60, 74, 88, 0.2);
	}

	.gp-vine {
		display: block;
		width: 0.9rem;
		height: 1.2rem;
		border-radius: 0 999px 0 999px;
		background: #5da85f;
		transform: rotate(-22deg);
		box-shadow: 0.55rem 0.42rem 0 -0.18rem #7cc079;
	}

	.gp-gate[data-option='nonliving'] .gp-vine {
		width: 1.15rem;
		height: 1.05rem;
		border-radius: 46% 54% 50% 50%;
		background: radial-gradient(circle at 35% 30%, #c9d3dc, #8294a6 70%, #687b8f);
		transform: rotate(8deg);
		box-shadow: -0.55rem 0.3rem 0 -0.22rem #98a8b7;
	}

	.gp-sign {
		display: inline-block;
		padding: 0.16rem 0.58rem;
		border-radius: 0.55rem;
		border: 2px solid #d9b98a;
		background: #fffaf0;
		box-shadow: 0 0.14rem 0 rgba(120, 80, 35, 0.2);
		transition:
			background-color 180ms ease,
			border-color 180ms ease;
	}

	.gp-gate .ln-option-label {
		font-size: clamp(0.98rem, 2.1vw, 1.12rem);
		white-space: nowrap;
	}

	.gp-gate.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.35),
			0 0.4rem 0 #c4841a,
			0 0.6rem 1rem rgba(140, 90, 20, 0.25);
		animation: gp-gate-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gp-gate.good .gp-arch {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.16rem rgba(245, 166, 35, 0.35),
			inset 0 0.14rem 0.3rem rgba(140, 90, 20, 0.2);
	}

	.gp-gate.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.28),
			0 0.32rem 0 #b93a34;
		animation: gp-gate-wobble 420ms ease-in-out 1;
	}

	.gp-gate.wrong .gp-arch {
		border-color: #e4574f;
	}

	@keyframes gp-gate-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.38rem) scale(1.045) rotate(-1deg);
		}
		70% {
			transform: translateY(0.04rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.08rem) scale(1.02);
		}
	}

	@keyframes gp-gate-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.28rem) rotate(-2.4deg);
		}
		40% {
			transform: translateX(0.26rem) rotate(2.2deg);
		}
		60% {
			transform: translateX(-0.18rem) rotate(-1.6deg);
		}
		80% {
			transform: translateX(0.12rem) rotate(1deg);
		}
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.ln-win-art {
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

	.ln-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.ln-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ln-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.ln-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.ln-win-cheer {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
	}

	.ln-win-note {
		margin: 0.7rem 0 0;
		font-size: 0.8rem;
		font-weight: 700;
		color: #b07a3a;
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

		.ln-prompt {
			font-size: 1.32rem;
		}

		.ln-hint {
			font-size: 0.82rem;
		}

		.ln-helper {
			font-size: 0.82rem;
		}

		.ln-feedback {
			min-height: 2rem;
			font-size: 1.3rem;
		}

		.ln-stage {
			border-radius: 1.15rem;
		}

		.ln-option-label {
			font-size: 0.95rem;
		}

		/* A — mobile */
		.sb-stage {
			padding: 0.3rem 0.45rem 0.65rem;
		}

		.sb-bunny {
			top: 0.6rem;
			left: 0.5rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.sb-sun {
			top: 0.55rem;
			right: 10%;
			width: 2.2rem;
			height: 2.2rem;
		}

		.sb-cloud-1 {
			top: 0.95rem;
			left: 25%;
			width: 3rem;
			height: 0.85rem;
		}

		.sb-cloud-2 {
			top: 2.1rem;
			left: 46%;
			width: 2.2rem;
			height: 0.65rem;
		}

		.sb-butterfly-1 {
			top: 1.5rem;
			left: 42%;
		}

		.sb-butterfly-2 {
			top: 2.45rem;
			left: 64%;
		}

		.sb-grass {
			top: 4.1rem;
		}

		.sb-hill-1 {
			top: 2.2rem;
			height: 3rem;
		}

		.sb-hill-2 {
			top: 1.9rem;
			height: 3.3rem;
		}

		.sb-flower-3 {
			top: 4.25rem;
			right: 33%;
		}

		.sb-easel {
			margin-top: 0.55rem;
			padding-bottom: 1.35rem;
		}

		.sb-frame {
			padding: 0.22rem 0.22rem 0.42rem;
		}

		.sb-picture {
			width: 5.5rem;
			height: 5.5rem;
		}

		.sb-easel-leg {
			top: 4.75rem;
			height: 2.5rem;
		}

		.sb-easel-leg-l {
			left: 1.65rem;
		}

		.sb-easel-leg-r {
			right: 1.65rem;
		}

		.sb-easel-ledge {
			bottom: 0.72rem;
			width: 7.2rem;
			height: 0.46rem;
		}

		.sb-baskets {
			gap: 0.55rem;
			margin-top: 0.45rem;
			padding: 0;
		}

		.sb-basket {
			min-height: 5.2rem;
			padding: 1.05rem 0.3rem 0.5rem;
			border-radius: 0.85rem 0.85rem 1.5rem 1.5rem;
		}

		.sb-basket-emblem {
			width: 1.65rem;
			height: 1.65rem;
		}

		.sb-option-label {
			padding: 0.12rem 0.42rem;
		}

		/* B — mobile */
		.ld-stage {
			padding: 0.35rem 0.45rem 0.65rem;
		}

		.ld-bunny {
			top: 0.5rem;
			left: 0.5rem;
			width: 2.8rem;
			height: 2.8rem;
		}

		.ld-bulb-1 {
			top: 1.3rem;
			left: 40%;
		}

		.ld-bulb-2 {
			top: 1.7rem;
			left: 52%;
		}

		.ld-bulb-3 {
			top: 1.3rem;
			left: 64%;
		}

		.ld-gear-1 {
			top: 0.6rem;
			right: 0.55rem;
			width: 1.9rem;
			height: 1.9rem;
		}

		.ld-gear-2 {
			top: 2.2rem;
			right: 1.15rem;
			width: 1.15rem;
			height: 1.15rem;
		}

		.ld-scanner {
			margin-top: 0.2rem;
			padding: 0.4rem;
			border-radius: 1.35rem;
		}

		.ld-window {
			width: 5.9rem;
			height: 5.9rem;
			border-radius: 0.95rem;
		}

		.ld-scanline {
			left: 0.75rem;
			right: 0.75rem;
			top: 1rem;
		}

		@keyframes ld-scan {
			from {
				transform: translateY(0);
			}
			to {
				transform: translateY(4.5rem);
			}
		}

		.ld-corner {
			width: 0.62rem;
			height: 0.62rem;
		}

		.ld-corner-1 {
			top: 0.65rem;
			left: 0.65rem;
		}

		.ld-corner-2 {
			top: 0.65rem;
			right: 0.65rem;
		}

		.ld-corner-3 {
			bottom: 0.65rem;
			left: 0.65rem;
		}

		.ld-corner-4 {
			bottom: 0.65rem;
			right: 0.65rem;
		}

		.ld-console {
			padding: 0.4rem 0.45rem 0.65rem;
			border-radius: 0.95rem;
		}

		.ld-gauge {
			height: 1.75rem;
			max-width: 16rem;
			margin-bottom: 0.45rem;
		}

		.ld-gauge-track {
			height: 0.85rem;
		}

		.ld-needle {
			height: 1.5rem;
		}

		.ld-options {
			gap: 0.5rem;
		}

		.ld-pad {
			flex-direction: column;
			gap: 0.12rem;
			min-height: 5.1rem;
			padding: 0.5rem 0.35rem 0.45rem;
			border-radius: 0.85rem;
		}

		.ld-pad-icon {
			width: 1.55rem;
			height: 1.55rem;
		}

		.ld-pad-icon::before {
			width: 0.56rem;
			height: 0.74rem;
		}

		.ld-pad[data-option='nonliving'] .ld-pad-icon::before {
			width: 0.68rem;
			height: 0.68rem;
		}

		.ld-pad-label {
			font-size: 0.9rem;
			text-align: center;
			white-space: normal;
		}

		.ld-led {
			top: 0.3rem;
			right: 0.35rem;
			width: 0.5rem;
			height: 0.5rem;
		}

		/* C — mobile */
		.gp-stage {
			padding: 0.3rem 0.45rem 0.65rem;
		}

		.gp-bunny {
			top: 0.4rem;
			left: 0.45rem;
			width: 2.7rem;
			height: 2.7rem;
		}

		.gp-sun {
			top: 0.5rem;
			right: 1.1rem;
			width: 2.1rem;
			height: 2.1rem;
		}

		.gp-cloud-1 {
			top: 1rem;
			left: 37%;
			width: 2.8rem;
			height: 0.8rem;
		}

		.gp-cloud-2 {
			top: 2.1rem;
			left: 56%;
			width: 2rem;
			height: 0.6rem;
		}

		.gp-hill-1 {
			top: 2.6rem;
			height: 2.9rem;
		}

		.gp-hill-2 {
			top: 2.3rem;
			height: 3.2rem;
		}

		.gp-meadow {
			top: 5.1rem;
		}

		.gp-butterfly-1 {
			top: 1.8rem;
			left: 29%;
		}

		.gp-butterfly-2 {
			top: 1rem;
			left: 57%;
		}

		.gp-flower-3 {
			top: 5.5rem;
			left: 1.2rem;
		}

		.gp-top {
			height: 6.7rem;
		}

		.gp-bubble {
			--travel-x: 3.5rem;
			--travel-y: 1.5rem;
			width: 5.6rem;
			height: 5.6rem;
			border-width: 0.24rem;
		}

		.gp-leaf {
			width: 0.9rem;
			height: 0.5rem;
		}

		.gp-leaf-1 {
			top: 0.25rem;
			left: 27%;
		}

		.gp-leaf-2 {
			top: 0.6rem;
			right: 25%;
		}

		.gp-leaf-3 {
			top: 4.5rem;
			right: 17%;
		}

		.gp-trail {
			top: 5.5rem;
			height: 2.5rem;
		}

		.gp-gates {
			gap: 0.55rem;
			margin-top: 0.25rem;
			padding: 0;
		}

		.gp-gate {
			min-height: 5.4rem;
			padding: 3rem 0.25rem 0.5rem;
			border-radius: 4.6rem 4.6rem 0.85rem 0.85rem;
		}

		.gp-arch {
			top: 0.4rem;
			width: 2.4rem;
			height: 2.4rem;
		}

		.gp-vine {
			width: 0.74rem;
			height: 1rem;
		}

		.gp-sign {
			padding: 0.12rem 0.4rem;
		}

		.gp-gate .ln-option-label {
			font-size: 0.92rem;
		}

		/* Win card + tray */
		.ln-win-cue {
			width: 3.6rem;
			height: 3.6rem;
		}

		.cue-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell,
		.proto-shell * {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.ln-burst {
			display: none !important;
		}

		.ln-pick {
			opacity: 1;
			transform: none;
		}
	}
</style>
