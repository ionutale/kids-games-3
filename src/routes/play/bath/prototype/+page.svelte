<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Take a bath redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared BathArt (step),
	 * BunnyFace (face.happy), Confetti and FruitArt (apple + watermelon win card):
	 *   A Tub-side caddy (bs-) — step cards in a row on a wooden caddy over the tub.
	 *   B Bubble cloud (bb-) — step bubbles floating in a cloud around the foamy tub.
	 *   C Tiled wall grid (bc-) — step tiles in a grid on the bathroom wall.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_STEPS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		stepWordKey,
		type BathDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/bath-prototype.js';
	import { isNextBathStep, type BathStepId } from '#lib/bath.js';
	import BathArt from '#lib/components/BathArt.svelte';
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

	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/bath', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let placed = $state(0);
	let deck = $state<BathStepId[]>([...DEMO_BOARDS[0].deck]);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<BathStepId | null>(null);
	let wrongStep = $state<BathStepId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const expected = $derived<BathStepId | null>(done ? null : (current.steps[placed] ?? null));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const isLastStep = $derived(placed + 1 >= current.steps.length);
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	function stepWord(step: BathStepId | null): string {
		return step ? words(stepWordKey(step)) : '';
	}

	const promptText = $derived(m.bath_prompt());
	const hintText = $derived(placed === 0 ? m.bath_hint_first() : m.bath_hint_next());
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
		placed = 0;
		deck = [...DEMO_BOARDS[0].deck];
		pips = Array.from({ length: TOTAL_HONEY_PIPS }, () => false);
		done = false;
		feedback = null;
		picked = null;
		wrongStep = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		if (index < 0 || index >= pips.length) return;
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(step: BathStepId): void {
		if (!alive || done || feedback !== null) return;
		const order = current.steps;
		if (isNextBathStep(order, placed, step)) {
			const last = placed + 1 >= order.length;
			picked = step;
			wrongStep = null;
			feedback = 'correct';
			playSfx('correct');
			if (last) {
				if (isReduced()) fillPip(board);
				else later(PIP_DELAY_MS, () => fillPip(board));
			}
			later(ADVANCE_MS, () => {
				feedback = null;
				picked = null;
				wrongStep = null;
				if (last) {
					if (board + 1 >= DEMO_BOARDS.length) {
						placed = order.length;
						done = true;
					} else {
						board += 1;
						placed = 0;
						deck = [...DEMO_BOARDS[board].deck];
					}
				} else {
					placed += 1;
					deck = deck.filter((item) => item !== step);
				}
			});
		} else {
			picked = step;
			wrongStep = step;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongStep = null;
			});
		}
	}

	onMount(() => {
		try {
			const initial = new URL(window.location.href).searchParams.get('variant');
			if (isPrototypeKey(initial) && initial !== iteration) {
				iteration = initial;
				start();
			}
		} catch {
			// ignore malformed URLs (e.g. during prerender)
		}
		(window as unknown as { __bathProtoReady?: boolean }).__bathProtoReady = true;
	});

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

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: BathDemoBoard): string {
		return b.summary;
	}

	const statePanel = $derived.by(() => {
		const last = placed + 1 >= current.steps.length;
		const completed = !done && correct && last ? 1 : 0;
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			prompt: done
				? '—'
				: `${promptText} → ${stepWord(expected)} (${placed + 1}/${current.steps.length})`,
			completed: done ? '—' : `${completed} / 1`,
			choice:
				correct && picked !== null
					? `Picked ${stepWord(picked)} ✓`
					: wrongActive && picked !== null
						? `Picked ${stepWord(picked)} · not ${stepWord(expected)}`
						: '—',
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

{#snippet sparks(extra: string)}
	<span class="bath-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="bath-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet seqStrip(prefix: string)}
	<ol
		class="bath-seq {prefix}-seq"
		aria-label="Bath step order"
		style={`--len:${current.steps.length}`}
	>
		{#each current.steps as step, index (step)}
			<li
				class="seq-slot {prefix}-slot"
				class:full={index < placed}
				data-index={index}
				data-step={step}
				data-filled={index < placed ? 'true' : 'false'}
			>
				{#if index < placed}
					<span class="seq-art {prefix}-slot-art"><BathArt {step} /></span>
				{:else}
					<span class="seq-n">{index + 1}</span>
				{/if}
			</li>
		{/each}
	</ol>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done bath-done" data-mechanic={cfg.key} data-variant={cfg.key}>
		<Confetti />
		<div class="bath-win-art" aria-hidden="true">
			<span class="bath-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="bath-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p class="bath-done-sub">{m.cheer()}</p>
		<p class="bath-done-note">{cfg.doneTitle}</p>
		<div class="bath-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Take a bath redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Take a bath — mechanics</h1>
		<p>
			Learning goal: <strong>{m.bath_desc()}</strong> Existing shape: a level is one ordered
			sequence of bath steps (<code>water → undress → soap → hair → rinse → dry</code>); the page
			shows localized <code>bath_prompt</code> (<strong class="proto-prompt">
				“{promptText}”
			</strong>), <code>bath_hint_first</code>/<code>bath_hint_next</code> (<strong
				class="proto-hint"
			>
				“{hintText}”
			</strong>), step buttons labelled <code>bath_&#123;step&#125;</code> ({DEMO_STEPS.map((s) =>
				stepWord(s)
			).join(' · ')}) and a win card. <code>BATH_LEVELS</code> lists the steps per level;
			<code>keepsBathOrder</code>
			checks the real order, <code>dealBathSteps</code> shuffles the options and
			<code>isNextBathStep</code> accepts only the next step (wrong-order tap → coral wobble + 900
			ms lock). This round prototypes three genuinely different mechanics over the same four demo
			boards mirroring the level ladder (levels 1, 4, 7, 10) and validated against
			<code>BATH_LEVELS</code>/<code>getBathLevel</code>/<code>dealBathSteps</code>/<code>
				isNextBathStep
			</code>: {#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(
					b
				)}{/each}.
			<strong>A Tub-side caddy</strong>
			— a tiled bathroom with a round mirror, shelf bottles, a window, a plant, a claw-foot tub, steam,
			foam, a rubber duck and the shared Bunny on the mat; the remaining bath steps sit in a row as porcelain
			cards on a wooden caddy across the tub. Tap the next step: the card hops with a honey ring and 6
			sparks, the placed steps collect in the caddy tray, and Bunny hops.
			<strong>B Bubble cloud</strong>
			— a foamy bubble bath with a porthole, steam, a rubber duck and the shared Bunny peeking over the
			foam; the remaining steps float as soap bubbles in a cloud around the tub and pop into a row of
			bubble slots when chosen. Tap the next bubble: honey ring, 6 sparks and Bunny hop.
			<strong>C Tiled wall grid</strong>
			— a bright tiled wall with a sunny window, swaying striped towel, plant, Bunny and a tub along the
			bottom; the remaining steps are big wall tiles in a grid, while placed steps fill numbered tokens
			on the tub rim. Tap the next tile: honey ring, 6 sparks and Bunny hop. Every board is a whole sequence
			(3, 4, 5 and 6 steps): each right step gives localized <code>correctTap</code>
			“{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks, <code>playSfx('correct')</code>
			and a 1040 ms honey hold before the step is placed (on the last step the next honey pip fills mid-hold
			and the board advances when the hold ends); each wrong step gives localized
			<code>tryAgain</code> “{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and
			a 900 ms lock (no fail state, misses counted). Three honey pips track the four boards (the 4th
			board finishes with all three full). The win card shows <code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon <code>FruitArt</code> in a dashed
			frame, 3 stars and Play again. Shared art only: <code>BathArt</code> (step),
			<code>BunnyFace</code>
			(<code>face.happy</code>), <code>Confetti</code> and <code>FruitArt</code> — existing shared components
			and art keys, no new art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Take a bath mechanics">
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
				<h2 class="proto-title">{m.bath_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips bath-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip bath-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="bath-prompt">
					<span class="bath-prompt-q">{promptText}</span>
					<span class="bath-step-count">{placed + 1} / {current.steps.length}</span>
				</p>
				<p class="bath-hint">{hintText}</p>
				<p class="bath-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Tub-side caddy ───────────────────────────────────── -->
				<div
					class="bath-stage bs-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-answer={expected ?? ''}
					data-order={current.steps.join(',')}
					data-placed={placed}
					data-step-index={placed}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="bs-scene" aria-hidden="true">
							<span class="bs-window"><i></i></span>
							<span class="bs-mirror"><i></i></span>
							<span class="bs-shelf"><i></i><i></i><i></i></span>
							<span class="bs-plant"><i></i><i></i><i></i><b></b></span>
							<span class="bs-tub">
								<span class="bs-tub-rim"></span>
								<span class="bs-tub-water"></span>
								<span class="bs-tub-body"></span>
								<span class="bs-tub-foot bs-tub-foot-l"></span>
								<span class="bs-tub-foot bs-tub-foot-r"></span>
							</span>
							<span class="bs-foam bs-foam-1"></span>
							<span class="bs-foam bs-foam-2"></span>
							<span class="bs-foam bs-foam-3"></span>
							<span class="bs-steam bs-steam-1"></span>
							<span class="bs-steam bs-steam-2"></span>
							<span class="bs-steam bs-steam-3"></span>
							<span class="bs-duck"><i></i></span>
							<span class="bs-mat"></span>
						</div>
						<div class="bs-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						{@render seqStrip('bs')}
						<div class="bs-caddy">
							<div class="bath-options bs-options" role="group" aria-label={promptText}>
								{#each deck as step (step)}
									{@const chosen = correct && step === picked}
									{@const bad = wrongActive && step === wrongStep}
									<button
										type="button"
										class="bath-option bs-card"
										class:good={chosen}
										class:wrong={bad}
										data-step={step}
										data-expected={expected === step ? 'true' : 'false'}
										disabled={feedback !== null}
										aria-label={stepWord(step)}
										onclick={() => answer(step)}
									>
										<span class="bath-option-art bs-card-art"><BathArt {step} /></span>
										<span class="bath-option-word">{stepWord(step)}</span>
										{#if chosen}
											{@render sparks('bs-burst')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Bubble cloud ─────────────────────────────────────── -->
				<div
					class="bath-stage bb-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-answer={expected ?? ''}
					data-order={current.steps.join(',')}
					data-placed={placed}
					data-step-index={placed}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="bb-porthole" aria-hidden="true">
							<span class="bb-sun"></span>
							<span class="bb-cloud bb-cloud-1"></span>
							<span class="bb-cloud bb-cloud-2"></span>
						</div>
						<span class="bb-steam bb-steam-1" aria-hidden="true"></span>
						<span class="bb-steam bb-steam-2" aria-hidden="true"></span>
						<span class="bb-deco bb-deco-1" aria-hidden="true"></span>
						<span class="bb-deco bb-deco-2" aria-hidden="true"></span>
						<span class="bb-deco bb-deco-3" aria-hidden="true"></span>
						<div class="bb-tub" aria-hidden="true">
							<span class="bb-foam"></span>
							<span class="bb-tub-rim"></span>
							<span class="bb-tub-body"></span>
							<span class="bb-tub-foot bb-tub-foot-l"></span>
							<span class="bb-tub-foot bb-tub-foot-r"></span>
						</div>
						<div class="bb-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<span class="bb-duck" aria-hidden="true"><i></i></span>
						<div class="bb-content">
							{@render seqStrip('bb')}
							<div class="bath-options bb-bubbles" role="group" aria-label={promptText}>
								{#each deck as step (step)}
									{@const chosen = correct && step === picked}
									{@const bad = wrongActive && step === wrongStep}
									<button
										type="button"
										class="bath-option bb-bubble"
										class:good={chosen}
										class:wrong={bad}
										data-step={step}
										data-expected={expected === step ? 'true' : 'false'}
										disabled={feedback !== null}
										aria-label={stepWord(step)}
										onclick={() => answer(step)}
									>
										<span class="bb-bubble-art">
											<span class="bath-option-art bb-bubble-glyph"><BathArt {step} /></span>
											{#if chosen}
												{@render sparks('bb-burst')}
											{/if}
										</span>
										<span class="bath-option-word bb-bubble-word">{stepWord(step)}</span>
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Tiled wall grid ──────────────────────────────────── -->
				<div
					class="bath-stage bc-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-answer={expected ?? ''}
					data-order={current.steps.join(',')}
					data-placed={placed}
					data-step-index={placed}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="bc-scene" aria-hidden="true">
							<span class="bc-window"><i class="bc-sun"></i><i class="bc-cloud"></i></span>
							<span class="bc-rail"><i class="bc-towel"><b></b><b></b><b></b></i></span>
							<span class="bc-plant"><i></i><i></i><i></i><b></b></span>
						</div>
						<div class="bc-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						{@render seqStrip('bc')}
						<div class="bath-options bc-grid" role="group" aria-label={promptText}>
							{#each deck as step (step)}
								{@const chosen = correct && step === picked}
								{@const bad = wrongActive && step === wrongStep}
								<button
									type="button"
									class="bath-option bc-tile"
									class:good={chosen}
									class:wrong={bad}
									data-step={step}
									data-expected={expected === step ? 'true' : 'false'}
									disabled={feedback !== null}
									aria-label={stepWord(step)}
									onclick={() => answer(step)}
								>
									<span class="bath-option-art bc-tile-art"><BathArt {step} /></span>
									<span class="bath-option-word bc-tile-word">{stepWord(step)}</span>
									{#if chosen}
										{@render sparks('bc-burst')}
									{/if}
								</button>
							{/each}
						</div>
						<div class="bc-tub" aria-hidden="true">
							<span class="bc-steam bc-steam-1"></span>
							<span class="bc-steam bc-steam-2"></span>
							<span class="bc-tub-rim"></span>
							<span class="bc-tub-water"></span>
							<span class="bc-tub-body"></span>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback bath-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Take a bath">
		<h2>
			Shared art reused
			<small>
				<code>BathArt</code> draws all six bath steps in the trays, cards, bubbles and tiles; the
				shared <code>BunnyFace</code>
				(<code>face.happy</code>) is the bath-time guest and the win card uses the realistic apple +
				watermelon <code>FruitArt</code> stickers with <code>Confetti</code> — no new art keys or messages
				in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_STEPS as step, index (step)}
				<figure class="cue-item" data-step={step}>
					<span class="cue-art"><BathArt {step} /></span>
					<figcaption>
						<code>{stepWordKey(step)}</code><span class="cue-word">{stepWord(step)}</span><small
							class="cue-shared"
						>
							shared
						</small>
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

	.bath-pips {
		margin: 0.45rem 0 0.3rem;
	}

	.bath-pips .bath-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.bath-pips .bath-pip.full {
		transform: scale(1.12);
	}

	.bath-prompt {
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: 0.35rem 0.55rem;
		margin: 0.5rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.bath-step-count {
		padding: 0.1rem 0.55rem;
		border-radius: 999px;
		background: #e8f3fd;
		border: 1px solid #b9d9ee;
		color: #3b6c88;
		font-size: 0.78rem;
		font-weight: 800;
		white-space: nowrap;
	}

	.bath-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.bath-helper {
		margin: 0.35rem auto 0;
		max-width: 34rem;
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

	.bath-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.bath-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared bath gameplay ──────────────────────────────────────────────── */
	.bath-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #cfe2ea;
		overflow: hidden;
		isolation: isolate;
	}

	.bath-stage[data-phase='done'] {
		background: linear-gradient(180deg, #eef8ff, #fff8ea 55%, #fff1f3);
		padding: 0.35rem;
	}

	.bath-seq {
		position: relative;
		z-index: 4;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.32rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.seq-slot {
		position: relative;
		display: grid;
		place-items: center;
		flex: none;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
		border: 2px dashed #a9c6d6;
		background: rgba(255, 255, 255, 0.72);
		color: #6b8fa5;
		font-size: 0.74rem;
		font-weight: 800;
		line-height: 1;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.seq-slot.full {
		border-style: solid;
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.25);
		animation: bath-slot-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.seq-art {
		display: block;
		width: 76%;
		height: 76%;
		pointer-events: none;
	}

	.seq-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	@keyframes bath-slot-pop {
		from {
			transform: scale(0.6);
		}
		to {
			transform: scale(1);
		}
	}

	.bath-options {
		position: relative;
		z-index: 5;
	}

	.bath-option {
		position: relative;
		color: inherit;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
	}

	.bath-option:disabled {
		cursor: default;
	}

	.bath-option-art {
		display: block;
		pointer-events: none;
	}

	.bath-option-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bath-option-word {
		display: block;
		font-weight: 800;
		line-height: 1.12;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.bath-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 8;
		pointer-events: none;
	}

	.bath-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: bath-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.bath-spark:nth-child(2n) {
		background: #ffd166;
	}

	.bath-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes bath-spark-fly {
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

	.bath-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.bs-bunny,
	.bb-bunny,
	.bc-bunny {
		position: absolute;
		z-index: 3;
		pointer-events: none;
	}

	.bs-bunny :global(svg),
	.bb-bunny :global(svg),
	.bc-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bs-bunny.hop,
	.bb-bunny.hop,
	.bc-bunny.hop {
		animation: bath-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes bath-bunny-hop {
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
	@keyframes bath-sun-pulse {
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

	@keyframes bath-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.6rem) scale(0.85);
		}
		35% {
			opacity: 0.85;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.6rem) scale(1.15);
		}
	}

	@keyframes bath-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-2deg);
		}
		50% {
			transform: translateY(-0.24rem) rotate(3deg);
		}
	}

	@keyframes bath-bubble-float {
		0%,
		100% {
			transform: translateY(0) rotate(-1deg);
		}
		50% {
			transform: translateY(-0.32rem) rotate(2deg);
		}
	}

	@keyframes bath-sway {
		0%,
		100% {
			transform: rotate(-3deg);
		}
		50% {
			transform: rotate(4deg);
		}
	}

	/* ── A — Tub-side caddy (bs-) ──────────────────────────────────────────── */
	.bs-stage {
		background:
			repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.55) 0 2px, transparent 2px 2.4rem),
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.55) 0 2px, transparent 2px 2.4rem),
			linear-gradient(180deg, #d9f0fb 0%, #eaf7fe 46%, #fdf3e2 100%);
		padding: 0.4rem 0.55rem 0.85rem;
	}

	.bs-scene {
		position: relative;
		height: 8.6rem;
		z-index: 1;
		pointer-events: none;
	}

	.bs-window {
		position: absolute;
		top: 0.5rem;
		left: 19%;
		width: 3.2rem;
		height: 2.7rem;
		border-radius: 0.6rem;
		border: 0.22rem solid #fffdf7;
		background: linear-gradient(180deg, #bfe3fb, #e6f5ff);
		box-shadow: 0 0.2rem 0.45rem rgba(90, 130, 150, 0.2);
		overflow: hidden;
	}

	.bs-window i {
		position: absolute;
		top: 0.4rem;
		right: 0.45rem;
		width: 0.95rem;
		height: 0.95rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
	}

	.bs-mirror {
		position: absolute;
		top: 0.3rem;
		left: 38%;
		width: 3.6rem;
		height: 3.6rem;
		border-radius: 50%;
		border: 0.28rem solid #f5a623;
		background: radial-gradient(circle at 35% 30%, #ffffff, #dff1ff 55%, #b9dcf0 100%);
		box-shadow: 0 0.22rem 0.5rem rgba(120, 80, 35, 0.2);
	}

	.bs-mirror i {
		position: absolute;
		top: 0.55rem;
		left: 0.7rem;
		width: 1.1rem;
		height: 0.45rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.85);
		transform: rotate(-32deg);
	}

	.bs-shelf {
		position: absolute;
		top: 1.95rem;
		left: 54%;
		display: flex;
		align-items: flex-end;
		gap: 0.28rem;
		width: 5.2rem;
		height: 0.32rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.15rem 0.3rem rgba(80, 45, 15, 0.22);
	}

	.bs-shelf i {
		display: block;
		border-radius: 0.3rem 0.3rem 0.15rem 0.15rem;
	}

	.bs-shelf i:nth-child(1) {
		width: 0.8rem;
		height: 1.5rem;
		margin-bottom: 0.28rem;
		background: linear-gradient(180deg, #8fd0f0, #5aa9e6);
	}

	.bs-shelf i:nth-child(2) {
		width: 0.95rem;
		height: 1.15rem;
		margin-bottom: 0.28rem;
		background: linear-gradient(180deg, #f7c7cf, #ee94a8);
	}

	.bs-shelf i:nth-child(3) {
		width: 0.7rem;
		height: 1.85rem;
		margin-bottom: 0.28rem;
		background: linear-gradient(180deg, #ffe6a8, #f5a623);
	}

	.bs-plant {
		position: absolute;
		top: 2.2rem;
		right: 2.2rem;
		width: 2.4rem;
		height: 3.4rem;
	}

	.bs-plant b {
		position: absolute;
		left: 0.45rem;
		bottom: 0;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 0.3rem 0.3rem 0.7rem 0.7rem;
		background: linear-gradient(180deg, #e58b5a, #c2603a);
		box-shadow: 0 0.18rem 0.3rem rgba(80, 45, 15, 0.2);
	}

	.bs-plant i {
		position: absolute;
		left: 1.05rem;
		bottom: 1.25rem;
		width: 0.55rem;
		height: 1.7rem;
		border-radius: 999px 999px 0 0;
		background: #5da85f;
		transform-origin: 50% 100%;
		animation: bath-sway 3s ease-in-out infinite;
	}

	.bs-plant i:nth-child(1) {
		transform: rotate(-32deg);
	}

	.bs-plant i:nth-child(3) {
		transform: rotate(30deg);
		animation-delay: -1.2s;
	}

	.bs-tub {
		position: absolute;
		left: 50%;
		bottom: 0.2rem;
		width: 11.6rem;
		height: 4.3rem;
		transform: translateX(-50%);
	}

	.bs-tub-rim {
		position: absolute;
		top: 0.3rem;
		left: 0;
		right: 0;
		height: 1.05rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffffff, #e6eef2);
		border: 2px solid #b8cfd9;
		box-shadow: 0 0.2rem 0.4rem rgba(60, 100, 120, 0.2);
		z-index: 3;
	}

	.bs-tub-water {
		position: absolute;
		top: 0.62rem;
		left: 0.55rem;
		right: 0.55rem;
		height: 0.6rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #cdeeff, #8fd0f0);
		z-index: 2;
	}

	.bs-tub-body {
		position: absolute;
		top: 0.85rem;
		left: 0.35rem;
		right: 0.35rem;
		bottom: 0.55rem;
		border-radius: 0.5rem 0.5rem 2.4rem 2.4rem;
		background: linear-gradient(180deg, #ffffff 0%, #eef5f8 55%, #d5e3e9 100%);
		border: 2px solid #b8cfd9;
		box-shadow:
			inset 0 -0.45rem 0.6rem rgba(120, 150, 165, 0.22),
			0 0.3rem 0.55rem rgba(60, 100, 120, 0.2);
	}

	.bs-tub-foot {
		position: absolute;
		bottom: 0;
		width: 0.7rem;
		height: 0.85rem;
		border-radius: 0.2rem 0.2rem 0.45rem 0.45rem;
		background: linear-gradient(180deg, #e0b25e, #b9802f);
	}

	.bs-tub-foot-l {
		left: 1.4rem;
	}

	.bs-tub-foot-r {
		right: 1.4rem;
	}

	.bs-foam {
		position: absolute;
		z-index: 4;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffffff, #e6f5ff 70%, #bfe2f4);
		border: 1.5px solid #a9d6ee;
	}

	.bs-foam-1 {
		bottom: 3.5rem;
		left: calc(50% - 4.1rem);
		width: 1.15rem;
		height: 1.15rem;
	}

	.bs-foam-2 {
		bottom: 3.85rem;
		left: calc(50% - 3rem);
		width: 0.8rem;
		height: 0.8rem;
	}

	.bs-foam-3 {
		bottom: 3.55rem;
		left: calc(50% + 2.5rem);
		width: 1rem;
		height: 1rem;
	}

	.bs-steam {
		position: absolute;
		z-index: 2;
		width: 0.75rem;
		height: 1.7rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.9));
		animation: bath-steam-rise 3.2s ease-in-out infinite;
	}

	.bs-steam-1 {
		bottom: 3.9rem;
		left: calc(50% - 1.7rem);
	}

	.bs-steam-2 {
		bottom: 4.1rem;
		left: calc(50% + 0.1rem);
		animation-delay: -1.1s;
		height: 2rem;
	}

	.bs-steam-3 {
		bottom: 3.8rem;
		left: calc(50% + 1.7rem);
		animation-delay: -2.1s;
	}

	.bs-duck {
		position: absolute;
		left: calc(50% - 4.4rem);
		bottom: 3.4rem;
		z-index: 5;
		width: 1.8rem;
		height: 1.35rem;
		border-radius: 50% 50% 46% 46%;
		background: radial-gradient(circle at 36% 30%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0.15rem 0.3rem rgba(140, 90, 20, 0.25);
		animation: bath-bob 2.8s ease-in-out infinite;
	}

	.bs-duck i {
		position: absolute;
		top: 0.12rem;
		right: -0.28rem;
		width: 0.62rem;
		height: 0.4rem;
		border-radius: 0 999px 999px 0;
		background: #f08a3c;
	}

	.bs-mat {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 15rem;
		height: 0.62rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #f7c7cf 0 0.7rem, #fff7ec 0.7rem 1.4rem);
		border: 1.5px solid #e9b3be;
	}

	.bs-bunny {
		top: 1.15rem;
		left: 1.1rem;
		width: 4.4rem;
		height: 4.4rem;
	}

	.bs-seq {
		margin: 0.35rem auto 0.5rem;
		width: fit-content;
		max-width: 100%;
		padding: 0.28rem 0.55rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #e2b376, #c98f4d);
		border: 2px solid #a86d34;
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 240, 215, 0.45),
			0 0.2rem 0.4rem rgba(80, 45, 15, 0.2);
	}

	.bs-caddy {
		position: relative;
		padding: 0.5rem 0.55rem 0.55rem;
		border-radius: 1.05rem;
		background: linear-gradient(180deg, #d9a363, #b97c42 55%, #a56a34 100%);
		box-shadow:
			0 0.4rem 0 #8a5726,
			0 0.6rem 0.8rem rgba(80, 45, 15, 0.22),
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.4);
	}

	.bs-options {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.45rem;
		max-width: 38rem;
		margin: 0 auto;
	}

	.bs-card {
		flex: 1 1 4.8rem;
		max-width: 8.2rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.16rem;
		min-height: 5.3rem;
		padding: 0.32rem 0.25rem 0.35rem;
		border-radius: 0.9rem;
		border: 2px solid #e6d3b4;
		background: linear-gradient(180deg, #fffdf7, #fff3df);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.9),
			0 0.18rem 0.35rem rgba(80, 45, 15, 0.2);
	}

	.bs-card-art {
		width: 3.1rem;
		height: 3.1rem;
	}

	.bs-card .bath-option-word {
		font-size: 0.66rem;
		color: #6d4526;
	}

	.bs-card.good {
		z-index: 6;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffdf7, #ffe9be);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.4rem rgba(245, 166, 35, 0.32),
			0 0.4rem 0.8rem rgba(140, 90, 20, 0.26);
		animation: bath-option-hop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.bs-card.wrong {
		z-index: 6;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fffdf7, #ffe3e0);
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.38rem rgba(228, 87, 79, 0.26);
		animation: bath-option-wobble 420ms ease-in-out 1;
	}

	@keyframes bath-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.05) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.03);
		}
	}

	@keyframes bath-option-wobble {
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

	/* ── B — Bubble cloud (bb-) ────────────────────────────────────────────── */
	.bb-stage {
		background:
			radial-gradient(circle at 12% 16%, rgba(255, 255, 255, 0.75) 0 0.4rem, transparent 0.45rem),
			radial-gradient(circle at 88% 30%, rgba(255, 255, 255, 0.6) 0 0.55rem, transparent 0.6rem),
			linear-gradient(180deg, #cdeeff 0%, #e7f7ff 40%, #f4fbff 66%, #d9f0fb 100%);
		padding: 0.5rem 0.55rem 7.6rem;
	}

	.bb-porthole {
		position: absolute;
		top: 0.7rem;
		right: 1rem;
		width: 4rem;
		height: 4rem;
		border-radius: 50%;
		border: 0.32rem solid #fffdf7;
		background: linear-gradient(180deg, #a9dcfb, #e6f5ff);
		box-shadow:
			0 0 0 0.16rem #a9c6d6,
			0 0.25rem 0.5rem rgba(60, 100, 120, 0.2);
		overflow: hidden;
		z-index: 1;
	}

	.bb-sun {
		position: absolute;
		top: 0.55rem;
		right: 0.6rem;
		width: 1.2rem;
		height: 1.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		animation: bath-sun-pulse 3.6s ease-in-out infinite;
	}

	.bb-cloud {
		position: absolute;
		height: 0.55rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
	}

	.bb-cloud-1 {
		top: 1.9rem;
		left: 0.5rem;
		width: 1.7rem;
		box-shadow: 0.5rem 0.2rem 0 -0.1rem #ffffff;
	}

	.bb-cloud-2 {
		top: 2.9rem;
		left: 1.9rem;
		width: 1.2rem;
		box-shadow: 0.4rem 0.16rem 0 -0.08rem #ffffff;
	}

	.bb-steam {
		position: absolute;
		z-index: 2;
		width: 0.8rem;
		height: 1.9rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.92));
		animation: bath-steam-rise 3.4s ease-in-out infinite;
	}

	.bb-steam-1 {
		top: 1.2rem;
		left: 1.4rem;
	}

	.bb-steam-2 {
		top: 2rem;
		left: 2.6rem;
		height: 1.6rem;
		animation-delay: -1.6s;
	}

	.bb-deco {
		position: absolute;
		z-index: 1;
		border-radius: 50%;
		background: radial-gradient(
			circle at 32% 28%,
			#ffffff,
			rgba(215, 238, 248, 0.55) 45%,
			rgba(169, 217, 245, 0.75)
		);
		border: 1.5px solid #9fd3ee;
		animation: bath-bubble-float 3.4s ease-in-out infinite;
		pointer-events: none;
	}

	.bb-deco-1 {
		top: 0.9rem;
		left: 44%;
		width: 1.1rem;
		height: 1.1rem;
	}

	.bb-deco-2 {
		top: 3.1rem;
		left: 14%;
		width: 0.8rem;
		height: 0.8rem;
		animation-delay: -1.2s;
	}

	.bb-deco-3 {
		top: 4.4rem;
		right: 22%;
		width: 0.95rem;
		height: 0.95rem;
		animation-delay: -2.1s;
	}

	.bb-tub {
		position: absolute;
		left: 0.45rem;
		right: 0.45rem;
		bottom: 0;
		height: 6.9rem;
		z-index: 1;
		pointer-events: none;
	}

	.bb-tub-body {
		position: absolute;
		left: 0.4rem;
		right: 0.4rem;
		top: 1.6rem;
		bottom: 0.55rem;
		border-radius: 0.9rem 0.9rem 2.4rem 2.4rem;
		background: linear-gradient(180deg, #ffffff 0%, #eef5f8 55%, #cfe1e8 100%);
		border: 2px solid #a9c6d6;
		box-shadow:
			inset 0 -0.5rem 0.7rem rgba(120, 150, 165, 0.24),
			0 0.25rem 0.5rem rgba(60, 100, 120, 0.2);
	}

	.bb-tub-rim {
		position: absolute;
		left: 0;
		right: 0;
		top: 1.15rem;
		height: 0.9rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffffff, #e6eef2);
		border: 2px solid #a9c6d6;
		z-index: 3;
		box-shadow: 0 0.16rem 0.3rem rgba(60, 100, 120, 0.18);
	}

	.bb-foam {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: 0.35rem;
		height: 1.3rem;
		z-index: 4;
		border-radius: 999px;
		background:
			radial-gradient(circle at 12% 70%, #ffffff 0 0.55rem, transparent 0.58rem),
			radial-gradient(circle at 30% 45%, #ffffff 0 0.7rem, transparent 0.73rem),
			radial-gradient(circle at 50% 68%, #ffffff 0 0.62rem, transparent 0.65rem),
			radial-gradient(circle at 70% 44%, #ffffff 0 0.72rem, transparent 0.75rem),
			radial-gradient(circle at 88% 68%, #ffffff 0 0.56rem, transparent 0.59rem),
			linear-gradient(180deg, #ffffff, #e3f4fd);
		box-shadow: 0 0.2rem 0.4rem rgba(90, 140, 165, 0.2);
	}

	.bb-tub-foot {
		position: absolute;
		bottom: 0;
		width: 0.7rem;
		height: 0.8rem;
		border-radius: 0.2rem 0.2rem 0.45rem 0.45rem;
		background: linear-gradient(180deg, #e0b25e, #b9802f);
	}

	.bb-tub-foot-l {
		left: 1.7rem;
	}

	.bb-tub-foot-r {
		right: 1.7rem;
	}

	.bb-bunny {
		right: 1.5rem;
		bottom: 3.55rem;
		width: 3.9rem;
		height: 3.9rem;
		z-index: 3;
	}

	.bb-duck {
		position: absolute;
		left: 1.6rem;
		bottom: 4.1rem;
		z-index: 4;
		width: 2rem;
		height: 1.5rem;
		border-radius: 50% 50% 46% 46%;
		background: radial-gradient(circle at 36% 30%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0.15rem 0.3rem rgba(140, 90, 20, 0.25);
		animation: bath-bob 2.8s ease-in-out infinite;
		pointer-events: none;
	}

	.bb-duck i {
		position: absolute;
		top: 0.14rem;
		right: -0.3rem;
		width: 0.68rem;
		height: 0.42rem;
		border-radius: 0 999px 999px 0;
		background: #f08a3c;
	}

	.bb-content {
		position: relative;
		z-index: 5;
	}

	.bb-seq {
		margin: 2.8rem auto 0.55rem;
		width: fit-content;
		max-width: 100%;
	}

	.bb-seq .seq-slot {
		width: 2.35rem;
		height: 2.35rem;
		border-color: #7fb9db;
		background: radial-gradient(
			circle at 32% 28%,
			#ffffff,
			rgba(223, 243, 254, 0.85) 55%,
			rgba(169, 217, 245, 0.9)
		);
		box-shadow: inset 0 0.1rem 0.2rem rgba(255, 255, 255, 0.8);
	}

	.bb-seq .seq-slot.full {
		border-style: solid;
		border-color: #f5a623;
		background: #fff6e2;
	}

	.bb-bubbles {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: flex-start;
		gap: 0.45rem 0.7rem;
		max-width: 36rem;
		margin: 0 auto;
		padding: 0.15rem 0.2rem 0.2rem;
	}

	.bb-bubble {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.18rem;
		width: 5.1rem;
		padding: 0;
		border: none;
		background: transparent;
		box-shadow: none;
		border-radius: 999px;
	}

	.bb-bubble-art {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.15rem;
		height: 4.15rem;
		border-radius: 50%;
		border: 2px solid #7fb9db;
		background: radial-gradient(circle at 32% 27%, #ffffff 0%, #dff3fe 45%, #a9d9f5 100%);
		box-shadow:
			inset 0.2rem 0.25rem 0.35rem rgba(255, 255, 255, 0.85),
			inset -0.2rem -0.3rem 0.5rem rgba(90, 160, 200, 0.28),
			0 0.3rem 0.55rem rgba(60, 110, 140, 0.22);
		animation: bath-bubble-float 3.6s ease-in-out infinite;
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.bb-bubble:nth-child(2n) .bb-bubble-art {
		animation-delay: -1.1s;
		animation-duration: 4.1s;
	}

	.bb-bubble:nth-child(3n) .bb-bubble-art {
		animation-delay: -2.2s;
		animation-duration: 3.2s;
	}

	.bb-bubble-glyph {
		width: 68%;
		height: 68%;
	}

	.bb-bubble-word {
		padding: 0.1rem 0.45rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.92);
		border: 1px solid #b9d9ee;
		color: #2f5f7a;
		font-size: 0.66rem;
	}

	.bb-bubble.good .bb-bubble-art {
		animation: bath-option-hop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.4rem rgba(245, 166, 35, 0.32),
			0 0.4rem 0.8rem rgba(140, 90, 20, 0.26);
	}

	.bb-bubble.good .bb-bubble-word {
		background: #f5a623;
		border-color: #f5a623;
		color: #ffffff;
	}

	.bb-bubble.wrong .bb-bubble-art {
		animation: bath-option-wobble 420ms ease-in-out 1;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.38rem rgba(228, 87, 79, 0.26);
	}

	.bb-bubble.wrong .bb-bubble-word {
		background: #ffe3e0;
		border-color: #e4574f;
		color: #a8342e;
	}

	/* ── C — Tiled wall grid (bc-) ─────────────────────────────────────────── */
	.bc-stage {
		background:
			repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.6) 0 2px, transparent 2px 3.2rem),
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.6) 0 2px, transparent 2px 3.2rem),
			linear-gradient(180deg, #d4f0fb 0%, #e9f8ff 52%, #d3eef9 100%);
		padding: 0.45rem 0.55rem 0.8rem;
	}

	.bc-scene {
		position: relative;
		height: 5.6rem;
		z-index: 1;
		pointer-events: none;
	}

	.bc-window {
		position: absolute;
		top: 0.3rem;
		left: 0.7rem;
		width: 5rem;
		height: 3.9rem;
		border-radius: 0.7rem;
		border: 0.26rem solid #fffdf7;
		background: linear-gradient(180deg, #a9dcfb, #e6f5ff);
		box-shadow:
			0 0 0 1px #b9d9ee,
			0 0.25rem 0.5rem rgba(60, 100, 120, 0.2);
		overflow: hidden;
	}

	.bc-window::before,
	.bc-window::after {
		content: '';
		position: absolute;
		background: #fffdf7;
	}

	.bc-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.18rem;
		transform: translateX(-50%);
	}

	.bc-window::after {
		top: 50%;
		left: 0;
		right: 0;
		height: 0.18rem;
		transform: translateY(-50%);
	}

	.bc-sun {
		position: absolute;
		top: 0.4rem;
		right: 0.45rem;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		animation: bath-sun-pulse 3.6s ease-in-out infinite;
	}

	.bc-cloud {
		position: absolute;
		top: 1.35rem;
		left: 0.5rem;
		width: 1.5rem;
		height: 0.5rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0.45rem 0.16rem 0 -0.08rem #ffffff;
	}

	.bc-rail {
		position: absolute;
		top: 0.55rem;
		right: 0.8rem;
		width: 5.4rem;
		height: 4.4rem;
	}

	.bc-rail::before {
		content: '';
		position: absolute;
		top: 0.25rem;
		left: 0;
		right: 0;
		height: 0.26rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #e0b25e, #b9802f);
		box-shadow: 0 0.12rem 0.25rem rgba(80, 45, 15, 0.22);
	}

	.bc-towel {
		position: absolute;
		top: 0.2rem;
		left: 1.3rem;
		width: 2.8rem;
		height: 4rem;
		border-radius: 0.25rem 0.25rem 0.5rem 0.5rem;
		background: repeating-linear-gradient(90deg, #8fd0f0 0 0.55rem, #fffdf7 0.55rem 1.1rem);
		border: 2px solid #7fb9db;
		box-shadow: 0 0.22rem 0.4rem rgba(60, 100, 120, 0.2);
		transform-origin: 50% 0;
		animation: bath-sway 3.4s ease-in-out infinite;
		overflow: hidden;
	}

	.bc-towel b {
		position: absolute;
		left: 0;
		right: 0;
		height: 0.3rem;
		background: #f5a623;
	}

	.bc-towel b:nth-child(1) {
		top: 0.5rem;
	}

	.bc-towel b:nth-child(2) {
		top: 1.6rem;
		background: #e4574f;
	}

	.bc-towel b:nth-child(3) {
		bottom: 0.45rem;
	}

	.bc-plant {
		position: absolute;
		right: 7.1rem;
		bottom: 0;
		width: 2.6rem;
		height: 3.2rem;
	}

	.bc-plant b {
		position: absolute;
		left: 0.5rem;
		bottom: 0;
		width: 1.6rem;
		height: 1.45rem;
		border-radius: 0.3rem 0.3rem 0.7rem 0.7rem;
		background: linear-gradient(180deg, #8fd0f0, #5aa9e6);
		box-shadow: 0 0.18rem 0.3rem rgba(60, 100, 120, 0.22);
	}

	.bc-plant i {
		position: absolute;
		left: 1.15rem;
		bottom: 1.2rem;
		width: 0.55rem;
		height: 1.65rem;
		border-radius: 999px 999px 0 0;
		background: #5da85f;
		transform-origin: 50% 100%;
		animation: bath-sway 3s ease-in-out infinite;
	}

	.bc-plant i:nth-child(1) {
		transform: rotate(-34deg);
	}

	.bc-plant i:nth-child(3) {
		transform: rotate(32deg);
		animation-delay: -1.3s;
	}

	.bc-bunny {
		top: 1rem;
		left: 28%;
		width: 4.1rem;
		height: 4.1rem;
	}

	.bc-seq {
		margin: 0.35rem auto 0.6rem;
		width: fit-content;
		max-width: 100%;
		padding: 0.25rem 0.6rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.88);
		border: 2px solid #b9d9ee;
		box-shadow: 0 0.2rem 0.4rem rgba(60, 100, 120, 0.14);
	}

	.bc-seq .seq-slot {
		width: 2rem;
		height: 2rem;
		border-color: #8ec1dd;
		background: #f2fbff;
		color: #4a7d99;
	}

	.bc-seq .seq-slot.full {
		border-color: #f5a623;
		background: #fff6e2;
	}

	.bc-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.55rem;
		max-width: 30rem;
		margin: 0 auto;
	}

	.bc-tile {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.14rem;
		min-height: 5.6rem;
		padding: 0.35rem 0.3rem 0.4rem;
		border-radius: 0.95rem;
		border: 2px solid #8ec1dd;
		background:
			linear-gradient(140deg, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0) 42%),
			linear-gradient(160deg, #e9f7fe 0%, #bfe2f4 62%, #9fd0ea 100%);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.8),
			inset 0 -0.2rem 0 rgba(80, 145, 180, 0.25),
			0 0.24rem 0.45rem rgba(60, 110, 140, 0.2);
	}

	.bc-tile-art {
		width: 2.9rem;
		height: 2.9rem;
	}

	.bc-tile-word {
		font-size: 0.66rem;
		color: #2f5f7a;
	}

	.bc-tile.good {
		z-index: 6;
		border-color: #f5a623;
		background:
			linear-gradient(140deg, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0) 42%),
			linear-gradient(160deg, #fffdf7 0%, #ffe9be 70%, #ffd98a 100%);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.4rem rgba(245, 166, 35, 0.32),
			0 0.4rem 0.8rem rgba(140, 90, 20, 0.26);
		animation: bath-option-hop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.bc-tile.good .bc-tile-word {
		color: #8f5a1e;
	}

	.bc-tile.wrong {
		z-index: 6;
		border-color: #e4574f;
		background:
			linear-gradient(140deg, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0) 42%),
			linear-gradient(160deg, #fffdf7 0%, #ffd9d5 70%, #ffb9b3 100%);
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.38rem rgba(228, 87, 79, 0.26);
		animation: bath-option-wobble 420ms ease-in-out 1;
	}

	.bc-tile.wrong .bc-tile-word {
		color: #a8342e;
	}

	.bc-tub {
		position: relative;
		height: 3.1rem;
		margin: 0.65rem 0.9rem 0;
		z-index: 2;
	}

	.bc-tub-rim {
		position: absolute;
		top: 0.25rem;
		left: 0;
		right: 0;
		height: 0.8rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffffff, #e6eef2);
		border: 2px solid #a9c6d6;
		z-index: 3;
		box-shadow: 0 0.16rem 0.3rem rgba(60, 100, 120, 0.18);
	}

	.bc-tub-water {
		position: absolute;
		top: 0.5rem;
		left: 0.5rem;
		right: 0.5rem;
		height: 0.42rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #cdeeff, #8fd0f0);
		z-index: 2;
	}

	.bc-tub-body {
		position: absolute;
		top: 0.68rem;
		left: 0.3rem;
		right: 0.3rem;
		bottom: 0;
		border-radius: 0.4rem 0.4rem 1.5rem 1.5rem;
		background: linear-gradient(180deg, #ffffff 0%, #eef5f8 55%, #d5e3e9 100%);
		border: 2px solid #a9c6d6;
		box-shadow: inset 0 -0.35rem 0.5rem rgba(120, 150, 165, 0.22);
	}

	.bc-steam {
		position: absolute;
		top: -0.55rem;
		z-index: 4;
		width: 0.65rem;
		height: 1.5rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.95));
		animation: bath-steam-rise 3.2s ease-in-out infinite;
	}

	.bc-steam-1 {
		left: 30%;
	}

	.bc-steam-2 {
		left: 58%;
		animation-delay: -1.5s;
		height: 1.8rem;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.bath-win-art {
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

	.bath-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.bath-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bath-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.bath-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.proto-done p {
		margin: 0 0 0.45rem;
		color: var(--ink-soft);
	}

	.proto-done .bath-done-note {
		margin: 0 0 0.35rem;
		font-size: 0.78rem;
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
		background: #eef8fd;
		border: 1px solid #cfe2ea;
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

	.cue-word {
		color: var(--ink-soft);
		font-weight: 600;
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

		.bath-prompt {
			font-size: 1.32rem;
		}

		.bath-helper {
			font-size: 0.84rem;
		}

		.bath-stage {
			border-radius: 1.15rem;
		}

		.seq-slot {
			width: 1.85rem;
			height: 1.85rem;
			font-size: 0.68rem;
		}

		.bath-option-word {
			font-size: 0.6rem;
		}

		/* A */
		.bs-stage {
			padding: 0.3rem 0.4rem 0.65rem;
		}

		.bs-scene {
			height: 7rem;
		}

		.bs-bunny {
			top: 0.75rem;
			left: 0.55rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.bs-window {
			top: 0.25rem;
			left: 21%;
			width: 2.7rem;
			height: 2.2rem;
		}

		.bs-mirror {
			top: 0.2rem;
			left: 38%;
			width: 3rem;
			height: 3rem;
		}

		.bs-shelf {
			top: 1.85rem;
			left: 53%;
			width: 4.4rem;
		}

		.bs-plant {
			top: 2.05rem;
			right: 0.7rem;
			width: 2rem;
			height: 2.6rem;
		}

		.bs-tub {
			width: 10.4rem;
			height: 3.6rem;
			bottom: 0.1rem;
		}

		.bs-foam-1 {
			bottom: 2.8rem;
			left: calc(50% - 3.6rem);
		}

		.bs-foam-2 {
			bottom: 3.1rem;
			left: calc(50% - 2.6rem);
		}

		.bs-foam-3 {
			bottom: 2.85rem;
			left: calc(50% + 2.1rem);
		}

		.bs-steam-1 {
			bottom: 3.2rem;
		}

		.bs-steam-2 {
			bottom: 3.4rem;
		}

		.bs-steam-3 {
			bottom: 3.1rem;
		}

		.bs-duck {
			left: calc(50% - 3.9rem);
			bottom: 2.7rem;
			width: 1.5rem;
			height: 1.12rem;
		}

		.bs-mat {
			width: 12.5rem;
			height: 0.55rem;
		}

		.bs-seq {
			margin: 0.3rem auto 0.45rem;
			padding: 0.22rem 0.4rem;
			gap: 0.24rem;
		}

		.bs-caddy {
			padding: 0.4rem 0.4rem 0.45rem;
		}

		.bs-options {
			gap: 0.38rem;
		}

		.bs-card {
			flex: 1 1 4.6rem;
			min-height: 4.9rem;
			padding: 0.28rem 0.2rem 0.3rem;
		}

		.bs-card-art {
			width: 2.7rem;
			height: 2.7rem;
		}

		/* B */
		.bb-stage {
			padding: 0.4rem 0.4rem 6.4rem;
		}

		.bb-porthole {
			top: 0.55rem;
			right: 0.65rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.bb-seq {
			margin: 2.3rem auto 0.45rem;
		}

		.bb-seq .seq-slot {
			width: 2.05rem;
			height: 2.05rem;
		}

		.bb-bubbles {
			gap: 0.4rem 0.5rem;
			padding: 0.1rem 0.1rem 0.15rem;
		}

		.bb-bubble {
			width: 4.85rem;
			gap: 0.12rem;
		}

		.bb-bubble-art {
			width: 3.8rem;
			height: 3.8rem;
		}

		.bb-bubble-word {
			font-size: 0.6rem;
			padding: 0.08rem 0.36rem;
		}

		.bb-tub {
			left: 0.3rem;
			right: 0.3rem;
			height: 5.9rem;
		}

		.bb-bunny {
			right: 0.9rem;
			bottom: 3.05rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.bb-duck {
			left: 1rem;
			bottom: 3.5rem;
			width: 1.7rem;
			height: 1.28rem;
		}

		/* C */
		.bc-stage {
			padding: 0.35rem 0.4rem 0.65rem;
		}

		.bc-scene {
			height: 4.7rem;
		}

		.bc-window {
			top: 0.25rem;
			left: 0.3rem;
			width: 4rem;
			height: 3.1rem;
		}

		.bc-rail {
			top: 0.35rem;
			right: 0.35rem;
			width: 4.4rem;
			height: 3.6rem;
		}

		.bc-towel {
			left: 1rem;
			width: 2.3rem;
			height: 3.2rem;
		}

		.bc-plant {
			right: 5.1rem;
			width: 2rem;
			height: 2.5rem;
		}

		.bc-plant b {
			left: 0.3rem;
			width: 1.4rem;
			height: 1.15rem;
		}

		.bc-plant i {
			left: 0.85rem;
			bottom: 0.95rem;
			height: 1.3rem;
		}

		.bc-bunny {
			top: 0.85rem;
			left: 35%;
			width: 3.3rem;
			height: 3.3rem;
		}

		.bc-seq {
			margin: 0.3rem auto 0.5rem;
			padding: 0.22rem 0.45rem;
			gap: 0.24rem;
		}

		.bc-seq .seq-slot {
			width: 1.8rem;
			height: 1.8rem;
		}

		.bc-grid {
			gap: 0.4rem;
		}

		.bc-tile {
			min-height: 5.2rem;
			padding: 0.3rem 0.2rem 0.35rem;
			border-radius: 0.8rem;
		}

		.bc-tile-art {
			width: 2.5rem;
			height: 2.5rem;
		}

		.bc-tub {
			height: 2.6rem;
			margin: 0.55rem 0.4rem 0;
		}

		.bath-win-cue {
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
		.proto-shell :global(.idle-pip),
		.bs-plant i,
		.bs-steam,
		.bs-duck,
		.bs-bunny.hop,
		.bb-sun,
		.bb-steam,
		.bb-deco,
		.bb-duck,
		.bb-bunny.hop,
		.bb-bubble-art,
		.bc-sun,
		.bc-towel,
		.bc-plant i,
		.bc-steam,
		.bc-bunny.hop,
		.bath-option,
		.bs-card.good,
		.bs-card.wrong,
		.bb-bubble.good .bb-bubble-art,
		.bb-bubble.wrong .bb-bubble-art,
		.bc-tile.good,
		.bc-tile.wrong,
		.seq-slot.full,
		.bath-burst,
		.bath-spark,
		.bath-win-art,
		.bath-win-cue :global(svg) {
			animation: none !important;
		}

		.bath-burst {
			display: none !important;
		}

		.bs-card.good,
		.bs-card.wrong,
		.bb-bubble.good .bb-bubble-art,
		.bb-bubble.wrong .bb-bubble-art,
		.bc-tile.good,
		.bc-tile.wrong,
		.bs-bunny.hop,
		.bb-bunny.hop,
		.bc-bunny.hop,
		.seq-slot.full {
			transform: none !important;
		}
	}
</style>
