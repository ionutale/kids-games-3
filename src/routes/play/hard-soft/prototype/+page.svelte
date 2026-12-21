<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Hard or soft redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only the shared BatchSceneArt
	 * (game="hard-soft"), BunnyFace (face.happy), Confetti and FruitArt
	 * (fruit.apple + fruit.watermelon):
	 *   A Test mat (tm-) — framed object on a striped test mat, two chunky word pads.
	 *   B Sorting baskets (sb-) — garden stall, stone crate for Hard, plush basket for Soft.
	 *   C Feel-o-meter lever (fm-) — workshop pedestal, two-ended lever + Check button.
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
		SCENE_LABEL,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		sceneArtKey,
		type HardSoftDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/hard-soft-prototype.js';
	import type { HardSoftId } from '#lib/hard-soft.js';
	import { playSfx } from '#lib/sound.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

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
	const BUNTING = Array.from({ length: 7 }, (_, i) => i);

	// Read ?variant=A|B|C on mount (inside try/catch so prerender / vite build is safe).
	let iteration = $state<PrototypeMechanicKey>('A');
	onMount(() => {
		try {
			const variant = page.url.searchParams.get('variant');
			if (isPrototypeKey(variant)) iteration = variant;
		} catch {
			// Static prerender has no query string — stay on A.
		}
	});

	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/hard-soft', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<HardSoftId | null>(null);
	let wrongValue = $state<HardSoftId | null>(null);
	let selected = $state<HardSoftId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.hardsoft_prompt());

	function labelFor(value: HardSoftId): string {
		return value === 'hard' ? m.hardsoft_hard() : m.hardsoft_soft();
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
		selected = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: HardSoftId): void {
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
				selected = null;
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
				selected = null;
			});
		}
	}

	// ── C — Feel-o-meter lever: choose an end, then press Check ─────────────
	function selectEnd(value: HardSoftId): void {
		if (!alive || done || feedback !== null) return;
		selected = value;
	}

	function checkLever(): void {
		if (!alive || done || feedback !== null || selected === null) return;
		answer(selected);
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
			// ignore history restrictions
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
	function boardSummary(b: HardSoftDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} / ${b.answer} / [${b.options.join(', ')}] → #${b.answerIndex + 1}`;
	}

	const statePanel = $derived.by(() => {
		let choice = '—';
		if (!done) {
			if (correct && picked !== null) {
				choice = iteration === 'C' ? `Lever ${labelFor(picked)} ✓` : `Picked ${labelFor(picked)} ✓`;
			} else if (wrongActive && picked !== null) {
				const pickedLabel = labelFor(picked);
				const answerLabel = labelFor(current.answer);
				choice =
					iteration === 'C'
						? `Lever ${pickedLabel} · not ${answerLabel}`
						: `Picked ${pickedLabel} · not ${answerLabel}`;
			} else if (iteration === 'C' && selected !== null) {
				choice = `Lever ${labelFor(selected)} · press Check`;
			}
		}
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			prompt: done
				? '—'
				: `${current.scene} → ${current.answer} · [${current.options.join(' | ')}]`,
			progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
			choice,
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

{#snippet sparks(extra: string)}
	<span class="hs-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="hs-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done hs-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="hs-win-art" aria-hidden="true">
			<span class="hs-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="hs-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="hs-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Hard or soft redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Hard or soft — mechanics</h1>
		<p>
			Learning goal: <strong>{m.hardsoft_desc()}</strong> Existing shape: one object scene from
			<code>BatchSceneArt</code> (<code>game="hard-soft"</code> +
			<code>scene=&#123;current.scene&#125;</code>) with the localized prompt
			<code>hardsoft_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>), hint <code>hardsoft_hint</code>
			(<strong class="proto-hint">“{m.hardsoft_hint()}”</strong>) and the two word answers
			<code>hardsoft_hard</code> / <code>hardsoft_soft</code> (<strong>{labelFor('hard')}</strong> /
			<strong>{labelFor('soft')}</strong>). <code>HARD_SOFT_LEVELS</code> sets the allowed
			<code>scenes</code> per level, <code>SCENE_ANSWER</code> maps each scene to <code>hard</code>
			or
			<code>soft</code>, and <code>pickRounds</code> deals <code>HARD_SOFT_ROUNDS</code>
			({TOTAL_HONEY_PIPS}) rounds with shuffled <code>options</code>. This round prototypes three
			genuinely different mechanics over the same four demo boards mirroring the level ladder
			(levels 1, 4, 7, 10), each derived from a seeded <code>pickRounds</code> deal and validated
			against
			<code>HARD_SOFT_LEVELS</code>/<code>pickRounds</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Test mat</strong>
			— a sunny testing table with sky, sun, clouds, bubbles and the shared Bunny as lab helper; the object
			sits in a framed card on a blue-striped test mat above two chunky word pads (a slate Hard pad and
			a blush Soft pad, in the round's option order). Tap the matching pad: the pad and frame glow honey,
			the card hops, 6 sparks fly and Bunny hops.
			<strong>B Sorting baskets</strong>
			— a sunny garden stall with bunting, butterflies, a wooden shelf and two big sorting baskets (a
			stone crate for Hard and a plush basket for Soft, in the round's option order). Tap the right basket:
			the object drops toward it, the basket glows honey, its tag turns honey, 6 sparks fly and Bunny
			hops.
			<strong>C Feel-o-meter lever</strong>
			— a cozy workshop with a hanging lamp, shelves of jars, gears, a round dial and a pedestal. Tap
			a lever end to tilt the knob to Hard or Soft, then press the big <em>Check</em> button: the
			knob and end glow honey, the pedestal frame hops, 6 sparks fly and Bunny hops. Every right
			answer gives localized <code>correctTap</code> “{m.correctTap()}” (<code>
				.feedback.good
			</code>), 6 sparks, a 1040 ms honey-pip hold (the pip waits empty, then fills 140 ms after the
			tap, and the board advances when the hold ends) and <code>playSfx('correct')</code>; every
			wrong answer gives localized <code>tryAgain</code> “{m.tryAgain()}” (<code>
				.feedback.retry
			</code>) with a coral wobble and a 900 ms lock (no fail state, misses counted). The 4th-board
			win card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and Play
			again. Shared art only: <code>BatchSceneArt</code> (shared hard-soft scene art, no new art
			keys),
			<code>BunnyFace</code> (<code>face.happy</code>), <code>FruitArt</code> (<code>
				fruit.apple
			</code>
			+
			<code>fruit.watermelon</code>) and <code>Confetti</code> — no new art keys or messages in this mechanics
			round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Hard or soft mechanics">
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
				<h2 class="proto-title">{m.hardsoft_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips hs-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip hs-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="hs-prompt">{promptText}</p>
				<p class="hs-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Test mat ───────────────────────────────────────────── -->
				<div
					class="hs-stage tm-stage"
					data-variant="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done ? '' : (picked ?? '')}
					data-selected={done ? '' : (selected ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="tm-scene" aria-hidden="true">
							<span class="tm-sun"></span>
							<span class="tm-cloud tm-cloud-1"></span>
							<span class="tm-cloud tm-cloud-2"></span>
							<span class="tm-table"></span>
							<span class="tm-bubble tm-bubble-1"></span>
							<span class="tm-bubble tm-bubble-2"></span>
							<span class="tm-bubble tm-bubble-3"></span>
						</div>
						<div class="tm-bunny hs-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="tm-bench">
							<div class="tm-card" class:good={correct} class:wrong={wrongActive}>
								<div class="tm-object hs-object" class:good={correct} class:wrong={wrongActive}>
									<BatchSceneArt game="hard-soft" scene={current.scene} />
								</div>
							</div>
							<div class="tm-mat" aria-hidden="true"></div>
						</div>
						<div class="tm-options hs-options" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								{@const missed = wrongActive && wrongValue === option}
								<button
									type="button"
									class="hs-option tm-option tm-option-{option}"
									class:good={chosen}
									class:wrong={missed}
									data-option={option}
									data-index={index}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="tm-icon tm-icon-{option}" aria-hidden="true"></span>
									<span class="tm-option-label">{labelFor(option)}</span>
									{#if chosen}{@render sparks('tm-burst')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Sorting baskets ────────────────────────────────────── -->
				<div
					class="hs-stage sb-stage"
					data-variant="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done ? '' : (picked ?? '')}
					data-selected={done ? '' : (selected ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sb-scene" aria-hidden="true">
							<span class="sb-sun"></span>
							<span class="sb-cloud sb-cloud-1"></span>
							<span class="sb-cloud sb-cloud-2"></span>
							<span class="sb-grass"></span>
							<span class="sb-bunting">
								{#each BUNTING as flag (flag)}
									<i></i>
								{/each}
							</span>
							<span class="sb-butterfly sb-butterfly-1"></span>
							<span class="sb-butterfly sb-butterfly-2"></span>
						</div>
						<div class="sb-bunny hs-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="sb-shelf">
							<span class="sb-post sb-post-l" aria-hidden="true"></span>
							<span class="sb-post sb-post-r" aria-hidden="true"></span>
							<span class="sb-plank" aria-hidden="true"></span>
							<div
								class="sb-object hs-object"
								class:good={correct}
								class:wrong={wrongActive}
								class:drop-left={correct && picked === current.options[0]}
								class:drop-right={correct && picked === current.options[1]}
							>
								<BatchSceneArt game="hard-soft" scene={current.scene} />
							</div>
						</div>
						<div class="sb-baskets hs-options" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								{@const missed = wrongActive && wrongValue === option}
								<button
									type="button"
									class="hs-option sb-basket sb-basket-{option} {index === 0
										? 'sb-left'
										: 'sb-right'}"
									class:good={chosen}
									class:wrong={missed}
									data-option={option}
									data-index={index}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="sb-basket-art" aria-hidden="true">
										<span class="sb-rim"></span>
										<span class="sb-weave"></span>
									</span>
									<span class="sb-tag">{labelFor(option)}</span>
									{#if chosen}{@render sparks('sb-burst')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Feel-o-meter lever ─────────────────────────────────── -->
				<div
					class="hs-stage fm-stage"
					data-variant="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done ? '' : (picked ?? '')}
					data-selected={done ? '' : (selected ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="fm-scene" aria-hidden="true">
							<span class="fm-lamp"><i></i></span>
							<span class="fm-shelf fm-shelf-1"><i></i><i></i><i></i></span>
							<span class="fm-shelf fm-shelf-2"><i></i><i></i></span>
							<span class="fm-gear fm-gear-1"></span>
							<span class="fm-gear fm-gear-2"></span>
							<span class="fm-dial"></span>
							<span class="fm-floor"></span>
						</div>
						<div class="fm-bunny hs-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="fm-pedestal">
							<div class="fm-object hs-object" class:good={correct} class:wrong={wrongActive}>
								<BatchSceneArt game="hard-soft" scene={current.scene} />
							</div>
							<span class="fm-plinth" aria-hidden="true"></span>
						</div>
						<div class="fm-meter">
							<div class="fm-lever hs-options" role="group" aria-label={promptText}>
								<span class="fm-track" aria-hidden="true">
									<span
										class="fm-knob"
										class:left={selected === current.options[0]}
										class:right={selected === current.options[1]}
										class:good={correct}
										class:wrong={wrongActive}
									></span>
								</span>
								{#each current.options as option, index (option)}
									{@const chosen = correct && picked === option}
									{@const missed = wrongActive && wrongValue === option}
									<button
										type="button"
										class="hs-option fm-end fm-end-{option} {index === 0 ? 'fm-left' : 'fm-right'}"
										class:good={chosen}
										class:wrong={missed}
										class:active={selected === option && !correct && !wrongActive}
										data-option={option}
										data-index={index}
										disabled={feedback !== null}
										aria-pressed={selected === option}
										aria-label={labelFor(option)}
										onclick={() => selectEnd(option)}
									>
										<span class="fm-end-dot" aria-hidden="true"></span>
										<span class="fm-end-label">{labelFor(option)}</span>
										{#if chosen}{@render sparks('fm-burst')}{/if}
									</button>
								{/each}
							</div>
							<button
								type="button"
								class="fm-check"
								class:ready={selected !== null && feedback === null}
								disabled={selected === null || feedback !== null}
								onclick={checkLever}
							>
								Check
							</button>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback hs-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Hard or soft">
		<h2>
			Shared art reused
			<small>
				Shared <code>BatchSceneArt</code> (<code>game="hard-soft"</code>) scenes for the six
				objects, the shared <code>BunnyFace</code> (<code>face.happy</code>) guest, and the
				realistic
				<code>fruit.apple</code> + <code>fruit.watermelon</code> win-card stickers — no new art keys or
				messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SCENES as scene (scene)}
				<figure class="cue-item" data-art={sceneArtKey(scene)} data-kind="scene">
					<span class="cue-art"><BatchSceneArt game="hard-soft" {scene} /></span>
					<figcaption>
						<code>{sceneArtKey(scene)}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-art="face.happy" data-kind="bunny">
				<span class="cue-art"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="fruit.apple" data-kind="fruit">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="fruit.watermelon" data-kind="fruit">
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

	.hs-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.hs-pips .hs-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.hs-pips .hs-pip.full {
		transform: scale(1.12);
	}

	.hs-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.hs-helper {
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

	.hs-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.hs-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared hard-soft mechanics ────────────────────────────────────────── */
	.hs-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.hs-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.hs-options {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem;
		width: 100%;
		max-width: 30rem;
		margin-inline: auto;
	}

	.hs-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		min-width: 0;
		min-height: 4.6rem;
		padding: 0.5rem 0.6rem;
		border: 3px solid transparent;
		border-radius: 1.25rem;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		animation: hs-option-idle 2.6s ease-in-out infinite;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			filter 180ms ease;
	}

	.hs-option:nth-child(2n) {
		animation-delay: -1.1s;
	}

	.hs-option:disabled {
		cursor: default;
	}

	.hs-option.good {
		z-index: 5;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: hs-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.hs-option.wrong {
		z-index: 5;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: hs-wobble 420ms ease-in-out 1;
	}

	@keyframes hs-option-idle {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-3px);
		}
	}

	@keyframes hs-option-hop {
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

	@keyframes hs-wobble {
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

	.hs-object {
		display: grid;
		place-items: center;
	}

	.hs-object :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.hs-object.good {
		animation: hs-object-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.hs-object.wrong {
		animation: hs-wobble 420ms ease-in-out 1;
	}

	@keyframes hs-object-hop {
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

	.hs-burst {
		position: absolute;
		left: 50%;
		top: 45%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.hs-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: hs-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.hs-spark:nth-child(2n) {
		background: #ffd166;
	}

	.hs-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes hs-spark-fly {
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

	.hs-feedback {
		margin-bottom: 0.1rem;
	}

	.hs-bunny {
		position: absolute;
		z-index: 3;
	}

	.hs-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hs-bunny.hop {
		animation: hs-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes hs-bunny-hop {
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

	@keyframes hs-sun-pulse {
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

	@keyframes hs-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes hs-bubble-rise {
		0%,
		100% {
			transform: translateY(0) scale(1);
			opacity: 0.5;
		}
		50% {
			transform: translateY(-0.7rem) scale(1.08);
			opacity: 0.9;
		}
	}

	@keyframes hs-bunting-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes hs-butterfly-flutter {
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

	@keyframes hs-lamp-glow {
		0%,
		100% {
			filter: brightness(1);
			box-shadow: 0 0.6rem 1.1rem rgba(255, 220, 130, 0.45);
		}
		50% {
			filter: brightness(1.14);
			box-shadow: 0 0.8rem 1.9rem rgba(255, 220, 130, 0.85);
		}
	}

	@keyframes hs-gear-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes hs-drop-left {
		0% {
			transform: translate(-50%, 0) scale(1) rotate(0deg);
		}
		45% {
			transform: translate(calc(-50% - 2.4rem), -0.6rem) scale(1.02) rotate(-4deg);
		}
		100% {
			transform: translate(calc(-50% - 4.2rem), 0.35rem) scale(0.9) rotate(-2deg);
		}
	}

	@keyframes hs-drop-right {
		0% {
			transform: translate(-50%, 0) scale(1) rotate(0deg);
		}
		45% {
			transform: translate(calc(-50% + 2.4rem), -0.6rem) scale(1.02) rotate(4deg);
		}
		100% {
			transform: translate(calc(-50% + 4.2rem), 0.35rem) scale(0.9) rotate(2deg);
		}
	}

	/* ── A — Test mat (tm-) ────────────────────────────────────────────────── */
	.tm-stage {
		background: linear-gradient(180deg, #bfe6fb 0%, #e4f5ff 30%, #fdf1dc 58%, #f6ddb6 100%);
		padding: 0.4rem 0.7rem 0.95rem;
	}

	.tm-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.tm-sun {
		position: absolute;
		top: 0.65rem;
		right: 23%;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: hs-sun-pulse 3.6s ease-in-out infinite;
	}

	.tm-cloud {
		position: absolute;
		width: 4rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.25rem 0.32rem 0 -0.2rem #ffffff,
			-1.05rem 0.32rem 0 -0.3rem #ffffff;
		animation: hs-cloud-drift 11s ease-in-out infinite alternate;
	}

	.tm-cloud-1 {
		top: 1.15rem;
		left: 27%;
	}

	.tm-cloud-2 {
		top: 2.45rem;
		left: 51%;
		width: 2.9rem;
		height: 0.82rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.tm-table {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.6rem;
		bottom: 0;
		background:
			repeating-linear-gradient(90deg, rgba(120, 78, 34, 0.12) 0 2px, transparent 2px 3.4rem),
			linear-gradient(180deg, #dba96b, #b97c42);
		box-shadow: inset 0 0.22rem 0 rgba(255, 240, 215, 0.55);
	}

	.tm-bubble {
		position: absolute;
		z-index: 2;
		border-radius: 50%;
		border: 2px solid rgba(255, 255, 255, 0.85);
		background: radial-gradient(
			circle at 35% 30%,
			rgba(255, 255, 255, 0.85),
			rgba(160, 214, 240, 0.35)
		);
		box-shadow: inset 0 0 0.3rem rgba(255, 255, 255, 0.6);
		animation: hs-bubble-rise 3.2s ease-in-out infinite;
	}

	.tm-bubble-1 {
		top: 1.9rem;
		left: 31%;
		width: 0.75rem;
		height: 0.75rem;
	}

	.tm-bubble-2 {
		top: 0.95rem;
		right: 35%;
		width: 0.55rem;
		height: 0.55rem;
		animation-delay: -1.1s;
		animation-duration: 3.8s;
	}

	.tm-bubble-3 {
		top: 3.1rem;
		left: 63%;
		width: 0.9rem;
		height: 0.9rem;
		animation-delay: -2s;
		animation-duration: 4.2s;
	}

	.tm-bunny {
		top: 0.75rem;
		left: 1.2rem;
		width: 4.3rem;
		height: 4.3rem;
	}

	.tm-bench {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 4.7rem;
	}

	.tm-card {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 8.6rem;
		height: 8.6rem;
		padding: 0.3rem;
		border-radius: 1.5rem;
		border: 3px solid #f0dfc8;
		background: #fffdf7;
		box-shadow: 0 0.45rem 0.9rem rgba(80, 50, 20, 0.2);
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.tm-card.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 1rem rgba(140, 90, 20, 0.25);
	}

	.tm-card.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: hs-wobble 420ms ease-in-out 1;
	}

	.tm-object {
		width: 100%;
		height: 100%;
	}

	.tm-mat {
		position: relative;
		z-index: 1;
		width: min(21rem, 92%);
		height: 1rem;
		margin-top: 0.24rem;
		border-radius: 0.6rem;
		border: 2px solid #3d7fb5;
		background: repeating-linear-gradient(90deg, #5aa9e6 0 1.05rem, #eaf6ff 1.05rem 2.1rem);
		box-shadow: 0 0.26rem 0 #3d7fb5;
	}

	.tm-options {
		margin-top: 1.05rem;
	}

	.tm-option {
		min-height: 4.8rem;
		border-radius: 1.3rem;
		color: var(--ink);
	}

	.tm-option-hard {
		background: linear-gradient(180deg, #dfe6ee, #b9c6d6);
		border-color: #8fa1b6;
		box-shadow: 0 0.34rem 0 #8fa1b6;
	}

	.tm-option-soft {
		background: linear-gradient(180deg, #ffe1e7, #ffc4d2);
		border-color: #f29bb0;
		box-shadow: 0 0.34rem 0 #e58aa1;
	}

	.tm-option-hard.good,
	.tm-option-soft.good {
		border-color: transparent;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
	}

	.tm-option-hard.wrong,
	.tm-option-soft.wrong {
		border-color: transparent;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
	}

	.tm-icon {
		display: block;
		width: 1.9rem;
		height: 1.35rem;
		pointer-events: none;
	}

	.tm-icon-hard {
		background: linear-gradient(180deg, #a7b6c7, #6f8197);
		border-radius: 46% 54% 42% 58% / 58% 44% 56% 42%;
		box-shadow:
			inset 0.2rem 0.22rem 0 rgba(255, 255, 255, 0.35),
			0 0.16rem 0.22rem rgba(50, 65, 85, 0.3);
	}

	.tm-icon-soft {
		background: #fff3f6;
		border-radius: 999px;
		box-shadow:
			inset 0 0 0 2px #f29bb0,
			0.5rem 0.16rem 0 -0.12rem #fff3f6,
			-0.5rem 0.16rem 0 -0.12rem #fff3f6,
			0 0.16rem 0.22rem rgba(180, 90, 110, 0.25);
	}

	.tm-option-label {
		font-size: 1.35rem;
		font-weight: 800;
		line-height: 1.15;
		pointer-events: none;
	}

	/* ── B — Sorting baskets (sb-) ─────────────────────────────────────────── */
	.sb-stage {
		background: linear-gradient(
			180deg,
			#b9e0fb 0%,
			#dff1ff 24%,
			#d4efc0 50%,
			#a9d888 72%,
			#8fc46e 100%
		);
		padding: 0.4rem 0.6rem 0.95rem;
	}

	.sb-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.sb-sun {
		position: absolute;
		top: 0.65rem;
		right: 2.2rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: hs-sun-pulse 3.6s ease-in-out infinite;
	}

	.sb-cloud {
		position: absolute;
		width: 3.8rem;
		height: 1.02rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.15rem 0.3rem 0 -0.2rem #ffffff,
			-0.95rem 0.3rem 0 -0.3rem #ffffff;
		animation: hs-cloud-drift 12s ease-in-out infinite alternate;
	}

	.sb-cloud-1 {
		top: 1.5rem;
		left: 29%;
	}

	.sb-cloud-2 {
		top: 0.75rem;
		left: 54%;
		width: 2.7rem;
		height: 0.78rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.sb-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.4rem;
		bottom: 0;
		background: linear-gradient(#8fc46e, #79b25a);
		box-shadow: inset 0 0.2rem 0 rgba(255, 255, 255, 0.25);
	}

	.sb-bunting {
		position: absolute;
		top: 2.6rem;
		left: 23%;
		right: 23%;
		display: flex;
		justify-content: space-between;
		z-index: 4;
	}

	.sb-bunting::before {
		content: '';
		position: absolute;
		left: -4%;
		right: -4%;
		top: -0.08rem;
		height: 2px;
		background: #b98a5a;
	}

	.sb-bunting i {
		position: relative;
		width: 0.9rem;
		height: 1rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: 50% 0;
		animation: hs-bunting-sway 2.8s ease-in-out infinite;
	}

	.sb-bunting i:nth-child(2n) {
		background: #5aa9e6;
		animation-delay: -0.5s;
	}

	.sb-bunting i:nth-child(3n) {
		background: #6aa84f;
		animation-delay: -1.1s;
	}

	.sb-bunting i:nth-child(4n) {
		background: #9b7ed9;
		animation-delay: -1.7s;
	}

	.sb-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.9rem;
		height: 0.66rem;
		animation: hs-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.sb-butterfly-1 {
		top: 3.5rem;
		left: 30%;
	}

	.sb-butterfly-2 {
		top: 4.1rem;
		left: 62%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.sb-butterfly::before,
	.sb-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.52rem;
		height: 0.64rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.sb-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.sb-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.sb-bunny {
		top: 1.05rem;
		left: 1.2rem;
		width: 4.2rem;
		height: 4.2rem;
	}

	.sb-shelf {
		position: relative;
		z-index: 2;
		height: 9.3rem;
		margin-top: 4.6rem;
	}

	.sb-plank {
		position: absolute;
		left: 9%;
		right: 9%;
		bottom: 1.1rem;
		height: 0.7rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow:
			0 0.2rem 0 #8a5726,
			0 0.32rem 0.45rem rgba(80, 45, 15, 0.2);
	}

	.sb-post {
		position: absolute;
		bottom: 0;
		width: 0.6rem;
		height: 2.2rem;
		border-radius: 0 0 0.25rem 0.25rem;
		background: linear-gradient(90deg, #c58a4d, #a86d34);
		box-shadow: 0 0.15rem 0.3rem rgba(80, 45, 15, 0.2);
	}

	.sb-post-l {
		left: 13%;
	}

	.sb-post-r {
		right: 13%;
	}

	.sb-object {
		position: absolute;
		left: 50%;
		bottom: 1.75rem;
		transform: translateX(-50%);
		width: 7.6rem;
		height: 7.6rem;
		padding: 0.3rem;
		border-radius: 1.4rem;
		border: 3px solid #f0dfc8;
		background: #fffdf7;
		box-shadow: 0 0.4rem 0.8rem rgba(60, 40, 15, 0.2);
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.sb-object.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 1rem rgba(140, 90, 20, 0.25);
		animation: hs-object-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sb-object.drop-left {
		animation: hs-drop-left 780ms cubic-bezier(0.3, 1.35, 0.5, 1) both;
	}

	.sb-object.drop-right {
		animation: hs-drop-right 780ms cubic-bezier(0.3, 1.35, 0.5, 1) both;
	}

	.sb-object.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: hs-wobble 420ms ease-in-out 1;
	}

	.sb-baskets {
		margin-top: 0.55rem;
		align-items: end;
	}

	.sb-basket {
		min-height: 6.2rem;
		padding: 0.4rem 0.45rem 0.55rem;
		justify-content: flex-end;
		gap: 0.25rem;
		border-radius: 1.2rem;
		background: transparent;
		border: 3px solid transparent;
		color: var(--ink);
	}

	.sb-basket.good {
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: hs-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sb-basket.wrong {
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: hs-wobble 420ms ease-in-out 1;
	}

	.sb-basket-art {
		position: relative;
		display: block;
		width: 100%;
		max-width: 9.4rem;
		height: 3.5rem;
	}

	.sb-rim {
		position: absolute;
		top: -0.26rem;
		left: -0.2rem;
		right: -0.2rem;
		height: 0.72rem;
		border-radius: 0.5rem;
		z-index: 2;
	}

	.sb-weave {
		position: absolute;
		inset: 0.45rem 0.25rem 0.2rem;
		border-radius: 0.4rem;
		pointer-events: none;
	}

	.sb-basket-hard .sb-basket-art {
		background:
			repeating-linear-gradient(0deg, #9aa3ad 0 0.55rem, #7b8692 0.55rem 0.7rem),
			linear-gradient(180deg, #b7c0ca, #838e9b);
		border-radius: 0.5rem 0.5rem 0.8rem 0.8rem;
		border: 3px solid #68737f;
		box-shadow:
			0 0.3rem 0 #5b6570,
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.35);
	}

	.sb-basket-hard .sb-rim {
		background: linear-gradient(180deg, #cfd7df, #9ba6b2);
		border: 2px solid #68737f;
	}

	.sb-basket-hard .sb-weave {
		background: repeating-linear-gradient(
			90deg,
			rgba(60, 72, 86, 0.22) 0 2px,
			transparent 2px 0.75rem
		);
	}

	.sb-basket-soft .sb-basket-art {
		background:
			repeating-linear-gradient(90deg, #f7c3cf 0 0.55rem, #f0a8ba 0.55rem 0.7rem),
			linear-gradient(180deg, #ffd9e2, #f29bb0);
		border-radius: 0.8rem 0.8rem 1.6rem 1.6rem;
		border: 3px solid #e58aa1;
		box-shadow:
			0 0.3rem 0 #cc7289,
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.5);
	}

	.sb-basket-soft .sb-rim {
		top: -0.4rem;
		height: 0.9rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #fff1f4, #ffd3dd);
		border: 2px solid #e58aa1;
	}

	.sb-basket-soft .sb-weave {
		background: repeating-linear-gradient(
			0deg,
			rgba(160, 82, 104, 0.16) 0 2px,
			transparent 2px 0.5rem
		);
	}

	.sb-tag {
		display: inline-block;
		padding: 0.1rem 0.8rem;
		border-radius: 999px;
		border: 2px solid #f0dfc8;
		background: #fffdf7;
		font-size: 1.2rem;
		font-weight: 800;
		line-height: 1.25;
		box-shadow: 0 0.15rem 0 rgba(120, 90, 50, 0.18);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			color 180ms ease;
		pointer-events: none;
	}

	.sb-basket.good .sb-tag {
		background: #f5a623;
		border-color: #f5a623;
		color: #ffffff;
	}

	.sb-basket.wrong .sb-tag {
		background: #e4574f;
		border-color: #e4574f;
		color: #ffffff;
	}

	/* ── C — Feel-o-meter lever (fm-) ──────────────────────────────────────── */
	.fm-stage {
		background: linear-gradient(180deg, #f9e3c4 0%, #f6d6ae 42%, #e9bd8c 72%, #d9a877 100%);
		padding: 0.4rem 0.65rem 0.95rem;
	}

	.fm-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.fm-lamp {
		position: absolute;
		top: 0;
		left: 50%;
		width: 2px;
		height: 0.7rem;
		margin-left: -1px;
		background: #8a5726;
		z-index: 2;
	}

	.fm-lamp i {
		position: absolute;
		top: 0.62rem;
		left: 50%;
		width: 2.5rem;
		height: 1.15rem;
		margin-left: -1.25rem;
		clip-path: polygon(16% 0, 84% 0, 100% 100%, 0 100%);
		background: linear-gradient(180deg, #f5a623, #d98a1f);
		border-radius: 0 0 0.4rem 0.4rem;
		animation: hs-lamp-glow 3s ease-in-out infinite;
	}

	.fm-shelf {
		position: absolute;
		height: 0.4rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #c58a4d, #a86d34);
		box-shadow: 0 0.16rem 0 rgba(90, 52, 20, 0.3);
		z-index: 1;
	}

	.fm-shelf-1 {
		top: 5.15rem;
		left: 0.75rem;
		width: 4.2rem;
	}

	.fm-shelf-2 {
		top: 3.6rem;
		right: 0.9rem;
		width: 4.2rem;
	}

	.fm-shelf i {
		position: absolute;
		bottom: 0.4rem;
		width: 0.7rem;
		height: 0.9rem;
		border-radius: 0.22rem 0.22rem 0.36rem 0.36rem;
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.45);
	}

	.fm-shelf-1 i:nth-child(1) {
		left: 0.35rem;
		background: #9b7ed9;
	}

	.fm-shelf-1 i:nth-child(2) {
		left: 1.3rem;
		background: #5aa9e6;
	}

	.fm-shelf-1 i:nth-child(3) {
		left: 2.25rem;
		background: #f5a623;
	}

	.fm-shelf-2 i:nth-child(1) {
		left: 0.45rem;
		background: #6aa84f;
	}

	.fm-shelf-2 i:nth-child(2) {
		left: 1.4rem;
		background: #e4574f;
	}

	.fm-gear {
		position: absolute;
		border-radius: 50%;
		background: repeating-conic-gradient(#b07436 0 15deg, transparent 15deg 30deg);
		z-index: 1;
		animation: hs-gear-spin 9s linear infinite;
	}

	.fm-gear::after {
		content: '';
		position: absolute;
		inset: 22%;
		border-radius: 50%;
		background: radial-gradient(circle, #7a5a3a 0 32%, #c58a4d 34% 100%);
	}

	.fm-gear-1 {
		top: 1.15rem;
		right: 6.4rem;
		width: 1.7rem;
		height: 1.7rem;
	}

	.fm-gear-2 {
		top: 4.2rem;
		left: 5.6rem;
		width: 1.3rem;
		height: 1.3rem;
		animation-direction: reverse;
		animation-duration: 7s;
	}

	.fm-dial {
		position: absolute;
		top: 2.25rem;
		left: 50%;
		width: 9.6rem;
		height: 9.6rem;
		margin-left: -4.8rem;
		border-radius: 50%;
		border: 0.36rem solid #c58a4d;
		background: radial-gradient(circle at 50% 45%, #fff7e8 0 55%, #f6e2c4 100%);
		box-shadow:
			inset 0 0 0 0.2rem rgba(168, 109, 52, 0.25),
			0 0.3rem 0.7rem rgba(90, 52, 20, 0.18);
	}

	.fm-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 3.4rem;
		background: repeating-linear-gradient(90deg, #c58a4d 0 2.4rem, #b97c42 2.4rem 4.8rem);
		border-top: 0.18rem solid #8a5726;
	}

	.fm-bunny {
		top: 1.35rem;
		left: 1.1rem;
		width: 4rem;
		height: 4rem;
	}

	.fm-pedestal {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		height: 9.4rem;
		margin-top: 2.25rem;
	}

	.fm-object {
		width: 8rem;
		height: 8rem;
		padding: 0.3rem;
		border-radius: 1.4rem;
		border: 3px solid #f0dfc8;
		background: #fffdf7;
		box-shadow: 0 0.4rem 0.8rem rgba(70, 45, 20, 0.22);
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.fm-object.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 1rem rgba(140, 90, 20, 0.25);
		animation: hs-object-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.fm-object.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: hs-wobble 420ms ease-in-out 1;
	}

	.fm-plinth {
		display: block;
		width: 6.4rem;
		height: 1.35rem;
		border-radius: 0 0 0.7rem 0.7rem;
		background: linear-gradient(180deg, #d9a363, #a86d34);
		box-shadow:
			0 0.25rem 0 #7a4c22,
			inset 0 0.18rem 0 rgba(255, 240, 215, 0.5);
	}

	.fm-meter {
		position: relative;
		z-index: 4;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.65rem;
		margin-top: 0.65rem;
	}

	.fm-lever {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		width: 100%;
		max-width: 30rem;
		height: 4.5rem;
		padding: 0.4rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #6b7a8c, #4d5b6d);
		box-shadow:
			0 0.3rem 0 #394657,
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.22);
	}

	.fm-track {
		position: absolute;
		left: 2.6rem;
		right: 2.6rem;
		top: 50%;
		height: 0.45rem;
		margin-top: -0.225rem;
		border-radius: 999px;
		background: #2f3b4a;
		box-shadow: inset 0 0.1rem 0.2rem rgba(0, 0, 0, 0.4);
	}

	.fm-knob {
		position: absolute;
		top: 50%;
		left: 50%;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
		border: 3px solid #fffdf7;
		background: radial-gradient(circle at 38% 32%, #ffe9a8, #f5a623 62%, #cf8616);
		box-shadow: 0 0.2rem 0.45rem rgba(20, 25, 35, 0.4);
		opacity: 0.82;
		transform: translate(-50%, -50%);
		transition:
			left 200ms ease,
			opacity 180ms ease,
			box-shadow 180ms ease;
	}

	.fm-knob.left {
		left: 0;
		opacity: 1;
	}

	.fm-knob.right {
		left: 100%;
		opacity: 1;
	}

	.fm-knob.good {
		opacity: 1;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.45),
			0 0.2rem 0.45rem rgba(20, 25, 35, 0.4);
	}

	.fm-knob.wrong {
		background: radial-gradient(circle at 38% 32%, #ffc9c4, #e4574f 62%, #b93a34);
	}

	.fm-end {
		flex: 0 0 auto;
		display: inline-flex;
		flex-direction: row;
		align-items: center;
		gap: 0.4rem;
		min-width: 6.1rem;
		min-height: 3.5rem;
		padding: 0.4rem 0.95rem;
		border-radius: 999px;
		border: 3px solid #fffdf7;
		background: linear-gradient(180deg, #f3f6fa, #dbe3ec);
		color: #2f3b4a;
		font-size: 1.2rem;
		font-weight: 800;
		line-height: 1.1;
		box-shadow: 0 0.24rem 0 rgba(20, 25, 35, 0.28);
	}

	.fm-end-dot {
		display: block;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: #9fb0c4;
		box-shadow: inset 0 0.08rem 0.12rem rgba(0, 0, 0, 0.25);
		pointer-events: none;
	}

	.fm-end-label {
		pointer-events: none;
	}

	.fm-end.active {
		background: linear-gradient(180deg, #fff3d6, #ffe0a8);
		box-shadow:
			0 0 0 0.2rem #f5a623,
			0 0.25rem 0.5rem rgba(140, 90, 20, 0.25);
	}

	.fm-end.active .fm-end-dot {
		background: #f5a623;
	}

	.fm-end.good {
		background: linear-gradient(180deg, #fff3d6, #ffd98f);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: hs-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.fm-end.good .fm-end-dot {
		background: #f5a623;
	}

	.fm-end.wrong {
		background: linear-gradient(180deg, #ffeceb, #ffd5d2);
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: hs-wobble 420ms ease-in-out 1;
	}

	.fm-end.wrong .fm-end-dot {
		background: #e4574f;
	}

	.fm-check {
		min-width: 9.5rem;
		min-height: 3.4rem;
		padding: 0.45rem 1.8rem;
		border: none;
		border-radius: 999px;
		background: #c9b9a4;
		color: #ffffff;
		font: inherit;
		font-size: 1.3rem;
		font-weight: 800;
		line-height: 1.1;
		cursor: pointer;
		box-shadow: 0 0.3rem 0 #a99a85;
		transition:
			background-color 180ms ease,
			box-shadow 180ms ease,
			transform 140ms ease;
	}

	.fm-check.ready {
		background: var(--coral);
		box-shadow: 0 0.3rem 0 #b93a34;
	}

	.fm-check:disabled {
		cursor: default;
	}

	.fm-check:active:not(:disabled) {
		transform: translateY(2px);
		box-shadow: 0 0.12rem 0 #b93a34;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.hs-win-art {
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

	.hs-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.hs-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hs-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.hs-win-stars span:nth-child(2) {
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

		.hs-prompt {
			font-size: 1.32rem;
		}

		.hs-helper {
			font-size: 0.84rem;
		}

		.hs-stage {
			border-radius: 1.15rem;
		}

		.hs-options {
			gap: 0.5rem;
		}

		.tm-stage {
			padding: 0.3rem 0.45rem 0.75rem;
		}

		.tm-sun {
			top: 0.6rem;
			right: 22%;
			width: 2.2rem;
			height: 2.2rem;
		}

		.tm-cloud-1 {
			top: 1.05rem;
			left: 28%;
			width: 3rem;
			height: 0.88rem;
		}

		.tm-cloud-2 {
			top: 2.15rem;
			left: 50%;
			width: 2.2rem;
			height: 0.68rem;
		}

		.tm-bubble-1 {
			top: 1.8rem;
			left: 32%;
			width: 0.6rem;
			height: 0.6rem;
		}

		.tm-bubble-2 {
			top: 0.9rem;
			right: 35%;
			width: 0.45rem;
			height: 0.45rem;
		}

		.tm-bubble-3 {
			top: 2.9rem;
			left: 63%;
			width: 0.72rem;
			height: 0.72rem;
		}

		.tm-bunny {
			top: 0.65rem;
			left: 0.55rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.tm-table {
			top: 4.3rem;
		}

		.tm-bench {
			margin-top: 3.65rem;
		}

		.tm-card {
			width: 7.2rem;
			height: 7.2rem;
			border-radius: 1.25rem;
		}

		.tm-mat {
			height: 0.85rem;
			background: repeating-linear-gradient(90deg, #5aa9e6 0 0.85rem, #eaf6ff 0.85rem 1.7rem);
		}

		.tm-options {
			margin-top: 0.85rem;
		}

		.tm-option {
			min-height: 4.5rem;
			border-radius: 1.1rem;
		}

		.tm-option-label {
			font-size: 1.15rem;
		}

		.tm-icon {
			width: 1.6rem;
			height: 1.15rem;
		}

		.sb-stage {
			padding: 0.3rem 0.45rem 0.75rem;
		}

		.sb-sun {
			top: 0.55rem;
			right: 1.1rem;
			width: 2rem;
			height: 2rem;
		}

		.sb-cloud-1 {
			top: 1.35rem;
			left: 29%;
			width: 2.8rem;
			height: 0.8rem;
		}

		.sb-cloud-2 {
			top: 0.7rem;
			left: 54%;
			width: 2.1rem;
			height: 0.62rem;
		}

		.sb-grass {
			top: 4.45rem;
		}

		.sb-bunting {
			top: 2.25rem;
			left: 25%;
			right: 25%;
		}

		.sb-bunting i {
			width: 0.72rem;
			height: 0.82rem;
		}

		.sb-butterfly-1 {
			top: 2.95rem;
			left: 29%;
		}

		.sb-butterfly-2 {
			top: 3.4rem;
			left: 64%;
		}

		.sb-bunny {
			top: 0.95rem;
			left: 0.55rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.sb-shelf {
			height: 8rem;
			margin-top: 3.75rem;
		}

		.sb-object {
			bottom: 1.55rem;
			width: 6.6rem;
			height: 6.6rem;
			border-radius: 1.2rem;
		}

		.sb-plank {
			bottom: 0.95rem;
			left: 7%;
			right: 7%;
		}

		.sb-post {
			height: 1.95rem;
		}

		.sb-baskets {
			margin-top: 0.4rem;
		}

		.sb-basket {
			min-height: 5.7rem;
			padding: 0.35rem 0.3rem 0.45rem;
			border-radius: 1rem;
		}

		.sb-basket-art {
			height: 3rem;
		}

		.sb-tag {
			font-size: 1.02rem;
			padding: 0.08rem 0.62rem;
		}

		.fm-stage {
			padding: 0.3rem 0.45rem 0.75rem;
		}

		.fm-lamp i {
			width: 2.1rem;
			height: 1rem;
			margin-left: -1.05rem;
		}

		.fm-shelf-1 {
			top: 4.5rem;
			left: 0.5rem;
			width: 3.3rem;
		}

		.fm-shelf-2 {
			top: 3.15rem;
			right: 0.55rem;
			width: 3.3rem;
		}

		.fm-shelf i {
			width: 0.58rem;
			height: 0.76rem;
		}

		.fm-shelf-1 i:nth-child(2) {
			left: 1.05rem;
		}

		.fm-shelf-1 i:nth-child(3) {
			left: 1.8rem;
		}

		.fm-shelf-2 i:nth-child(1) {
			left: 0.4rem;
		}

		.fm-shelf-2 i:nth-child(2) {
			left: 1.15rem;
		}

		.fm-gear-1 {
			top: 1rem;
			right: 4.2rem;
			width: 1.3rem;
			height: 1.3rem;
		}

		.fm-gear-2 {
			top: 3.6rem;
			left: 3.9rem;
			width: 1.05rem;
			height: 1.05rem;
		}

		.fm-dial {
			top: 1.95rem;
			width: 8rem;
			height: 8rem;
			margin-left: -4rem;
		}

		.fm-floor {
			height: 3rem;
		}

		.fm-bunny {
			top: 1.2rem;
			left: 0.55rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.fm-pedestal {
			height: 8rem;
			margin-top: 1.95rem;
		}

		.fm-object {
			width: 6.8rem;
			height: 6.8rem;
			border-radius: 1.2rem;
		}

		.fm-plinth {
			width: 5.4rem;
			height: 1.15rem;
		}

		.fm-meter {
			gap: 0.55rem;
			margin-top: 0.5rem;
		}

		.fm-lever {
			height: 4.1rem;
			padding: 0.35rem;
			gap: 0.3rem;
		}

		.fm-track {
			left: 2.2rem;
			right: 2.2rem;
		}

		.fm-knob {
			width: 1.85rem;
			height: 1.85rem;
		}

		.fm-end {
			min-width: 5.3rem;
			min-height: 3.25rem;
			padding: 0.35rem 0.65rem;
			font-size: 1.02rem;
			gap: 0.3rem;
		}

		.fm-end-dot {
			width: 0.6rem;
			height: 0.6rem;
		}

		.fm-check {
			min-width: 8.5rem;
			min-height: 3.2rem;
			font-size: 1.15rem;
			padding: 0.4rem 1.5rem;
		}

		.hs-win-cue {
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
		.tm-sun,
		.tm-cloud,
		.tm-bubble,
		.tm-card.wrong,
		.sb-sun,
		.sb-cloud,
		.sb-bunting i,
		.sb-butterfly,
		.sb-object.wrong,
		.sb-object.drop-left,
		.sb-object.drop-right,
		.fm-lamp i,
		.fm-gear,
		.fm-object.wrong,
		.hs-bunny.hop,
		.hs-option,
		.hs-option.good,
		.hs-option.wrong,
		.hs-object.good,
		.hs-object.wrong,
		.hs-burst,
		.hs-spark,
		.hs-win-art,
		.hs-win-cue :global(svg) {
			animation: none !important;
		}

		.hs-burst {
			display: none !important;
		}

		.hs-option.good,
		.hs-option.wrong,
		.hs-bunny.hop,
		.hs-object,
		.tm-card.wrong,
		.sb-object,
		.fm-object {
			transform: none !important;
		}

		.sb-object {
			transform: translateX(-50%) !important;
		}
	}
</style>
