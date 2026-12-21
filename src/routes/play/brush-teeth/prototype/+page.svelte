<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Brush your teeth redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared BrushArt (6 inline
	 * step icons), BunnyFace (face.happy), FruitArt (fruit.apple, fruit.watermelon)
	 * and Confetti:
	 *   A Sink-side step shelf (bs-) — tiled bathroom, shuffled step cards on a wooden shelf.
	 *   B Brushing dial (bd-) — bubbly round dial, step buttons around the rim, toothbrush pointer.
	 *   C Routine sticker chart (bc-) — numbered chart, pick a step tile then stick it in the next slot.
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
		WEDGE_ANGLE,
		isPrototypeKey,
		mechanicConfig,
		stepMessageKey,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/brush-teeth-prototype.js';
	import type { ToothStepId } from '#lib/brush-teeth.js';
	import BrushArt from '#lib/components/BrushArt.svelte';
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
	const BUBBLES = [
		{ l: '7%', t: '30%', s: '0.9rem', d: '0s' },
		{ l: '85%', t: '24%', s: '1.2rem', d: '0.6s' },
		{ l: '11%', t: '66%', s: '0.7rem', d: '1.1s' },
		{ l: '83%', t: '60%', s: '1rem', d: '1.7s' },
		{ l: '4%', t: '84%', s: '0.6rem', d: '2.2s' },
		{ l: '90%', t: '82%', s: '0.8rem', d: '2.8s' }
	] as const;
	const TWINKLES = [
		{ l: '32%', t: '0.6rem', d: '0s' },
		{ l: '57%', t: '2.5rem', d: '0.7s' },
		{ l: '72%', t: '5.4rem', d: '1.2s' },
		{ l: '6%', t: '52%', d: '1.7s' },
		{ l: '92%', t: '44%', d: '0.4s' }
	] as const;

	let variant = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(variant));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/brush-teeth', { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	function stepWord(step: ToothStepId): string {
		return words(stepMessageKey(step));
	}

	// ── Shared round state (all three mechanics play the same four sequences) ─
	let board = $state(0);
	let placed = $state(0);
	let filled = $state(0);
	let deck = $state<ToothStepId[]>([...DEMO_BOARDS[0].deck]);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<ToothStepId | null>(null);
	let wrongStep = $state<ToothStepId | null>(null);
	let wrongSlot = $state<number | null>(null);
	let selected = $state<ToothStepId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const expected = $derived<ToothStepId | undefined>(done ? undefined : current.order[placed]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const remainingSteps = $derived(current.order.slice(placed));
	const shelfSteps = $derived(deck.filter((step) => remainingSteps.includes(step)));
	const traySteps = $derived(
		deck.filter((step) => remainingSteps.includes(step) && !(correct && step === picked))
	);
	const hintText = $derived(expected === 'wet' ? m.brush_hint_first() : m.brush_hint_next());
	const helperText = $derived(
		correct
			? 'Yes!'
			: wrongActive
				? active.helperWrong
				: selected
					? active.helperPick
					: active.helperIdle
	);
	const needleAngle = $derived(picked ? WEDGE_ANGLE[picked] + 90 : 0);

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
		filled = 0;
		deck = [...DEMO_BOARDS[0].deck];
		pips = Array.from({ length: TOTAL_HONEY_PIPS }, () => false);
		done = false;
		feedback = null;
		picked = null;
		wrongStep = null;
		wrongSlot = null;
		selected = null;
		misses = 0;
	}

	function fillStep(index: number): void {
		filled = Math.max(filled, index + 1);
		if (index + 1 >= current.order.length) {
			pips = pips.map((on, slot) => (slot === board ? true : on));
		}
	}

	function accept(step: ToothStepId): void {
		const at = placed;
		const last = at + 1 >= current.order.length;
		feedback = 'correct';
		picked = step;
		wrongStep = null;
		wrongSlot = null;
		playSfx('correct');
		if (isReduced()) fillStep(at);
		else later(PIP_DELAY_MS, () => fillStep(at));
		later(ADVANCE_MS, () => {
			feedback = null;
			picked = null;
			wrongStep = null;
			wrongSlot = null;
			selected = null;
			if (last) {
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					placed = 0;
					filled = 0;
					deck = [];
					playSfx('win');
				} else {
					board += 1;
					placed = 0;
					filled = 0;
					deck = [...DEMO_BOARDS[board].deck];
				}
			} else {
				placed = at + 1;
				deck = deck.filter((item) => item !== step);
			}
		});
	}

	function reject(step: ToothStepId | null, slot: number | null = null): void {
		feedback = 'wrong';
		picked = step;
		wrongStep = step;
		wrongSlot = slot;
		selected = null;
		misses += 1;
		playSfx('wrong');
		later(WRONG_MS, () => {
			feedback = null;
			picked = null;
			wrongStep = null;
			wrongSlot = null;
			selected = null;
		});
	}

	/** A + B: tap the next step card / dial button. */
	function answerStep(step: ToothStepId): void {
		if (!alive || done || feedback !== null || variant === 'C') return;
		if (step === expected) accept(step);
		else reject(step);
	}

	/** C: first tap — pick a step tile from the tray. */
	function chooseTile(step: ToothStepId): void {
		if (!alive || done || feedback !== null || variant !== 'C') return;
		if (step === expected) {
			selected = step;
			picked = step;
			wrongStep = null;
			wrongSlot = null;
			playSfx('tap');
		} else {
			reject(step, null);
		}
	}

	/** C: second tap — stick the picked tile into the next empty slot. */
	function placeTile(slot: number): void {
		if (!alive || done || feedback !== null || variant !== 'C') return;
		if (selected === null) return;
		if (slot === placed && selected === expected) accept(selected);
		else reject(selected, slot);
	}

	function wedgeStyle(step: ToothStepId): string {
		const radians = (WEDGE_ANGLE[step] * Math.PI) / 180;
		const left = (50 + 35 * Math.cos(radians)).toFixed(2);
		const top = (50 + 35 * Math.sin(radians)).toFixed(2);
		return `--a:${WEDGE_ANGLE[step]}deg; left:${left}%; top:${top}%;`;
	}

	// ── Switcher: ?variant=A|B|C on load, replaceState on change ────────────
	function variantFromLocation(): PrototypeMechanicKey {
		try {
			const value = new URL(window.location.href).searchParams.get('variant');
			return isPrototypeKey(value) ? value : 'A';
		} catch {
			return 'A';
		}
	}

	onMount(() => {
		try {
			document.documentElement.dataset.brushProtoReady = 'true';
		} catch {
			/* hydration marker for the prototype test harness */
		}
		const fromUrl = variantFromLocation();
		if (fromUrl !== variant) {
			variant = fromUrl;
			start();
		}
	});

	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== variant) variant = key;
		start();
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			/* dev-only URL sync */
		}
	}

	function cycleVariant(delta: number): void {
		const index = PROTOTYPE_KEYS.indexOf(variant);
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
	const statePanel = $derived.by(() => {
		const nextWord = expected ? stepWord(expected) : '—';
		const pickedWord = picked ? stepWord(picked) : '';
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			prompt: done
				? '—'
				: `${m.brush_prompt()} → ${nextWord} · ${placed + 1}/${current.order.length}`,
			completed: done ? '—' : correct && placed + 1 >= current.order.length ? '1 / 1' : '0 / 1',
			choice:
				correct && picked
					? `Picked ${pickedWord} ✓`
					: wrongActive && wrongSlot !== null
						? `Slot ${wrongSlot + 1} · not next`
						: wrongActive && picked
							? `Picked ${pickedWord} · not next`
							: variant === 'C' && selected
								? `Picked ${stepWord(selected)}`
								: '—',
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

{#snippet sparks(extra: string)}
	<span class="br-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="br-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done br-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="br-win-art" aria-hidden="true">
			<span class="br-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="br-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="br-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Brush your teeth redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Brush your teeth — mechanics</h1>
		<p>
			Learning goal: <strong>{m.brush_desc()}</strong> Existing shape: one ordered routine per level
			with a localized prompt <code>brush_prompt</code> (<strong class="proto-prompt">
				“{m.brush_prompt()}”
			</strong>), hints <code>brush_hint_first</code> / <code>brush_hint_next</code>
			(<strong class="proto-hint">“{m.brush_hint_first()}”</strong> / “{m.brush_hint_next()}”) and
			localized step labels <code>tooth_&#123;step&#125;</code> (e.g. <code>tooth_paste</code> → “{stepWord(
				'paste'
			)}”).
			<code>BRUSH_LEVELS</code> sets each level's steps from <code>BRUSH_ORDER</code> (wet → paste →
			top → bottom → tongue → rinse, 3–6 steps); <code>dealBrushSteps</code> shuffles the options
			and
			<code>isNextBrushStep</code> accepts only the next step. This round prototypes three genuinely
			different mechanics over the same four demo boards mirroring the level ladder (levels 1, 4, 7,
			10) and validated against <code>BRUSH_LEVELS</code>/<code>dealBrushSteps</code>/<code>
				isNextBrushStep
			</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{b.summary}{/each}.
			<strong>A Sink-side step shelf</strong>
			— a sunny tiled bathroom with a mirror, sink, faucet, water drops, a cup, bubbles and the shared
			Bunny at the sink; the shuffled step cards sit on a wooden shelf. Tap the next step card: a honey
			ring closes round it with a step-number badge, the card hops, 6 sparks fly, Bunny hops and the placed
			step moves to the towel rail, in order.
			<strong>B Brushing dial</strong>
			— a bubbly round brushing dial with a toothbrush pointer, floating bubbles, foam and the shared
			Bunny in the suds; each step in the round sits around the dial at its <code>BRUSH_ORDER</code>
			angle. Tap the next step button: a honey ring, step-number badge, 6 sparks, pointer swing and Bunny
			hop follow.
			<strong>C Routine sticker chart</strong>
			— a sunny wall with a window, a numbered routine chart, a bowl of shuffled step tiles and the shared
			Bunny holding the chart. Pick a step tile, then tap the next empty slot to stick it in: the tile
			snaps in with a honey ring, 6 sparks and a Bunny hop. Every right step gives localized
			<code>correctTap</code>
			“{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks and a 1040 ms hold (a 140 ms honey
			pip per step, the 3 board pips fill on the last step, and progress advances when the hold
			ends); every wrong or out-of-order tap gives localized <code>tryAgain</code> “{m.tryAgain()}”
			(<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock (no fail state, misses
			counted). The 4th-board win card shows <code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and Play
			again. Shared art only: <code>BrushArt</code> (the six step icons), <code>BunnyFace</code>
			(<code>face.happy</code>),
			<code>FruitArt</code> (<code>fruit.apple</code>, <code>fruit.watermelon</code>) and
			<code>Confetti</code> — no new art keys or messages in this mechanics round. Play all three, then
			pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Brush your teeth mechanics">
		{#each PROTOTYPE_MECHANICS as item (item.key)}
			<button
				class="proto-tab"
				class:active={variant === item.key}
				type="button"
				role="tab"
				aria-selected={variant === item.key}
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
				<h2 class="proto-title">{m.brush_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips br-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip br-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<div class="br-progress" aria-hidden="true">
					<span class="br-steps">
						{#each current.order as _, index (index)}
							<span class="br-step-dot" class:full={index < filled} data-step-dot={index}></span>
						{/each}
					</span>
					<span class="br-progress-text">
						Step {Math.min(placed + 1, current.order.length)} of {current.order.length}
					</span>
				</div>
				<p class="br-prompt">{m.brush_prompt()}</p>
				<p class="br-hint">{hintText}</p>
				<p class="br-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if variant === 'A'}
				<!-- ── A — Sink-side step shelf ─────────────────────────────────── -->
				<div
					class="br-stage bs-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-order={current.order.join('>')}
					data-answer={done ? '' : (expected ?? '')}
					data-placed={placed}
					data-feedback={done ? '' : (feedback ?? '')}
					data-selected=""
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="bs-scene" aria-hidden="true">
							<span class="bs-tilewall"></span>
							<span class="bs-mirror"><i></i></span>
							<span class="bs-sink">
								<i class="bs-faucet"></i>
								<i class="bs-drop bs-drop-1"></i>
								<i class="bs-drop bs-drop-2"></i>
								<i class="bs-drop bs-drop-3"></i>
							</span>
							<span class="bs-cup"><i></i></span>
							<span class="bs-bubble bs-bubble-1"></span>
							<span class="bs-bubble bs-bubble-2"></span>
							<span class="bs-bubble bs-bubble-3"></span>
							<span class="bs-bubble bs-bubble-4"></span>
						</div>
						<div class="bs-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="bs-done-rail" aria-hidden="true">
							{#each current.order.slice(0, placed) as step, index (step)}
								<span class="bs-done-item" data-done-step={step}>
									<i>{index + 1}</i>
									<BrushArt {step} />
								</span>
							{/each}
						</div>
						<div class="bs-shelf">
							<div class="bs-steps" role="group" aria-label={m.brush_prompt()}>
								{#each shelfSteps as step (step)}
									{@const isGood = correct && picked === step}
									{@const isBad = wrongActive && wrongStep === step}
									<button
										type="button"
										class="br-option bs-step"
										class:good={isGood}
										class:wrong={isBad}
										data-step={step}
										data-index={current.order.indexOf(step)}
										disabled={feedback !== null}
										aria-label={stepWord(step)}
										onclick={() => answerStep(step)}
									>
										<span class="br-option-art"><BrushArt {step} /></span>
										<span class="br-option-label">{stepWord(step)}</span>
										{#if isGood}
											<span class="br-badge" data-badge={placed + 1}>{placed + 1}</span>
											{@render sparks('bs-burst')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else if variant === 'B'}
				<!-- ── B — Brushing dial ─────────────────────────────────────────── -->
				<div
					class="br-stage bd-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-order={current.order.join('>')}
					data-answer={done ? '' : (expected ?? '')}
					data-placed={placed}
					data-feedback={done ? '' : (feedback ?? '')}
					data-selected=""
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="bd-scene" aria-hidden="true">
							<span class="bd-glow"></span>
							{#each BUBBLES as bubble, index (index)}
								<span
									class="bd-bubble"
									style={`left:${bubble.l}; top:${bubble.t}; width:${bubble.s}; height:${bubble.s}; animation-delay:${bubble.d};`}
								></span>
							{/each}
							<span class="bd-foam"></span>
						</div>
						<div class="bd-top">
							<div class="bd-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="bd-placed" aria-hidden="true">
								{#each current.order.slice(0, placed) as step, index (step)}
									<span class="bd-placed-item" data-done-step={step}>
										<BrushArt {step} />
										<i>{index + 1}</i>
									</span>
								{/each}
							</div>
						</div>
						<div class="bd-wheel" style={`--ptr:${needleAngle}deg`}>
							<span class="bd-ring" aria-hidden="true"></span>
							<span class="bd-hub" aria-hidden="true"><span class="bd-needle"></span></span>
							<div class="bd-wedges" role="group" aria-label={m.brush_prompt()}>
								{#each current.order as step, index (step)}
									{@const isDone = index < placed}
									{@const isGood = correct && picked === step}
									{@const isBad = wrongActive && wrongStep === step}
									<button
										type="button"
										class="br-option bd-wedge"
										class:done={isDone}
										class:good={isGood}
										class:wrong={isBad}
										data-step={step}
										data-index={index}
										data-angle={WEDGE_ANGLE[step]}
										style={wedgeStyle(step)}
										disabled={feedback !== null || isDone}
										aria-label={stepWord(step)}
										onclick={() => answerStep(step)}
									>
										<span class="br-option-art"><BrushArt {step} /></span>
										<span class="br-option-label">{stepWord(step)}</span>
										{#if isGood}
											<span class="br-badge" data-badge={placed + 1}>{placed + 1}</span>
											{@render sparks('bd-burst')}
										{/if}
										{#if isDone}
											<span class="bd-done-num" aria-hidden="true">{index + 1}</span>
										{/if}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Routine sticker chart ────────────────────────────────── -->
				<div
					class="br-stage bc-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-order={current.order.join('>')}
					data-answer={done ? '' : (expected ?? '')}
					data-placed={placed}
					data-feedback={done ? '' : (feedback ?? '')}
					data-selected={done ? '' : (selected ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="bc-scene" aria-hidden="true">
							<span class="bc-window"><i class="bc-sun"></i><i class="bc-cloud"></i></span>
							<span class="bc-pot"></span>
							<span class="bc-leaf bc-leaf-1"></span>
							<span class="bc-leaf bc-leaf-2"></span>
							{#each TWINKLES as twinkle, index (index)}
								<span
									class="bc-twinkle"
									style={`left:${twinkle.l}; top:${twinkle.t}; animation-delay:${twinkle.d};`}
								></span>
							{/each}
						</div>
						<div class="bc-top">
							<div class="bc-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
						<div class="bc-chart">
							<div
								class="bc-slots"
								role="group"
								aria-label={m.brush_prompt()}
								style={`--cols:${current.order.length}`}
							>
								{#each current.order as step, index (step)}
									{@const isDone = index < placed}
									{@const isTarget = index === placed}
									{@const isGood = isTarget && correct && picked === step}
									{@const isBad = wrongActive && wrongSlot === index}
									<button
										type="button"
										class="br-slot bc-slot"
										class:done={isDone}
										class:next={isTarget && !isGood}
										class:good={isGood}
										class:wrong={isBad}
										data-slot={index}
										data-step={step}
										disabled={feedback !== null || isDone}
										aria-label={`Slot ${index + 1}`}
										onclick={() => placeTile(index)}
									>
										<span class="bc-slot-n" aria-hidden="true">{index + 1}</span>
										{#if isDone}
											<span class="bc-slot-art"><BrushArt {step} /></span>
										{:else if isGood}
											<span class="bc-slot-art"><BrushArt {step} /></span>
											{@render sparks('bc-burst')}
										{:else}
											<span class="bc-slot-empty" aria-hidden="true">+</span>
										{/if}
									</button>
								{/each}
							</div>
						</div>
						<div class="bc-bowl">
							<div class="bc-tokens" role="group" aria-label={active.helperIdle}>
								{#each traySteps as step (step)}
									{@const isSelected = selected === step && feedback === null}
									{@const isBad = wrongActive && wrongStep === step && wrongSlot === null}
									<button
										type="button"
										class="br-option bc-token"
										class:selected={isSelected}
										class:wrong={isBad}
										data-step={step}
										disabled={feedback !== null}
										aria-label={stepWord(step)}
										aria-pressed={isSelected}
										onclick={() => chooseTile(step)}
									>
										<span class="br-option-art"><BrushArt {step} /></span>
										<span class="br-option-label">{stepWord(step)}</span>
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback br-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Brush your teeth">
		<h2>
			Shared art reused
			<small>
				BrushArt (the six shared step icons), BunnyFace (<code>face.happy</code>) as the bathroom,
				dial and chart helper, and FruitArt (<code>fruit.apple</code>,
				<code>fruit.watermelon</code>) on the win card — no new art keys or messages in this
				mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_STEPS as step (step)}
				<figure class="cue-item" data-cue={stepMessageKey(step)}>
					<span class="cue-art cue-brush"><BrushArt {step} /></span>
					<figcaption>
						<code>{stepMessageKey(step)}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-cue="face.happy">
				<span class="cue-art cue-bunny"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption><code>face.happy</code><small class="cue-shared">shared</small></figcaption>
			</figure>
			<figure class="cue-item" data-cue="fruit.apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption><code>fruit.apple</code><small class="cue-shared">shared</small></figcaption>
			</figure>
			<figure class="cue-item" data-cue="fruit.watermelon">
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
			<strong>{variant}</strong> · {active.label}
		</span>
		<span class="proto-switcher-tabs">
			{#each PROTOTYPE_MECHANICS as item (item.key)}
				<button
					class="proto-switcher-tab"
					class:active={variant === item.key}
					type="button"
					data-variant={item.key}
					aria-label={`Variant ${item.key}: ${item.label}`}
					aria-pressed={variant === item.key}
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
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #eaf6ff);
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
		grid-template-columns: minmax(0, 1fr) 18rem;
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

	/* ── Shared player ────────────────────────────────────────────────────── */
	.br-pips {
		margin: 0.45rem 0 0.2rem;
	}

	.br-pips .br-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.br-pips .br-pip.full {
		transform: scale(1.12);
	}

	.br-progress {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		margin: 0.1rem 0 0.35rem;
	}

	.br-steps {
		display: inline-flex;
		gap: 0.24rem;
		align-items: center;
	}

	.br-step-dot {
		width: 0.64rem;
		height: 0.64rem;
		border-radius: 999px;
		background: #fff7e8;
		border: 2px solid #e6cda8;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.br-step-dot.full {
		background: #f5a623;
		border-color: #f5a623;
		transform: scale(1.12);
	}

	.br-progress-text {
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #a67b4a;
	}

	.br-prompt {
		margin: 0.2rem 0 0;
		text-align: center;
		font-size: 1.45rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.br-hint {
		margin: 0.2rem 0 0;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.br-helper {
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

	.br-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.br-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	.br-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.br-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #eef8ff);
		padding: 0.35rem;
	}

	.br-option {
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

	.br-option:disabled {
		cursor: default;
	}

	.br-option-art {
		display: block;
		flex: none;
		width: 2.7rem;
		height: 2.7rem;
		pointer-events: none;
	}

	.br-option-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.br-option-label {
		display: block;
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1.1;
		text-align: center;
		color: var(--ink);
		pointer-events: none;
	}

	.br-option.good {
		z-index: 5;
		border-color: transparent;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: br-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.br-option.wrong {
		z-index: 5;
		border-color: transparent;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.26);
		animation: br-wobble 420ms ease-in-out 1;
	}

	@keyframes br-option-hop {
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

	@keyframes br-wobble {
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

	.br-badge {
		position: absolute;
		top: -0.5rem;
		right: -0.45rem;
		z-index: 7;
		display: grid;
		place-items: center;
		min-width: 1.45rem;
		height: 1.45rem;
		padding: 0 0.25rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.18rem 0.35rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: br-badge-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes br-badge-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.br-burst {
		position: absolute;
		left: 50%;
		top: 45%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.br-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: br-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.br-spark:nth-child(2n) {
		background: #ffd166;
	}

	.br-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes br-spark-fly {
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

	.br-feedback {
		margin: 0.45rem 0 0.1rem;
	}

	/* Shared bunny wrappers */
	.bs-bunny,
	.bd-bunny,
	.bc-bunny {
		position: absolute;
		z-index: 3;
	}

	.bs-bunny :global(svg),
	.bd-bunny :global(svg),
	.bc-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bs-bunny.hop,
	.bd-bunny.hop,
	.bc-bunny.hop {
		animation: br-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes br-bunny-hop {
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

	@keyframes br-bubble-rise {
		0%,
		100% {
			transform: translate(0, 0) scale(1);
			opacity: 0.72;
		}
		50% {
			transform: translate(0.3rem, -0.85rem) scale(1.08);
			opacity: 1;
		}
	}

	@keyframes br-glow-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.82;
		}
		50% {
			transform: scale(1.06);
			opacity: 1;
		}
	}

	@keyframes br-foam-wave {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-0.22rem);
		}
	}

	@keyframes br-sun-pulse {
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

	@keyframes br-leaf-sway {
		0%,
		100% {
			transform: rotate(-7deg);
		}
		50% {
			transform: rotate(9deg);
		}
	}

	@keyframes br-twinkle {
		0%,
		100% {
			transform: scale(0.8) rotate(0deg);
			opacity: 0.55;
		}
		50% {
			transform: scale(1.15) rotate(18deg);
			opacity: 1;
		}
	}

	/* ── A — Sink-side step shelf (bs-) ───────────────────────────────────── */
	.bs-stage {
		background: linear-gradient(180deg, #cfeaf9 0%, #e8f5fc 32%, #f9efe1 64%, #f1dfc8 100%);
		padding: 0.45rem 0.6rem 0.95rem;
	}

	.bs-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.bs-tilewall {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 6.1rem;
		background:
			repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.55) 0 1px, transparent 1px 1.6rem),
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.55) 0 1px, transparent 1px 1.6rem),
			linear-gradient(180deg, #c3e4f7, #dff1fb);
	}

	.bs-mirror {
		position: absolute;
		top: 0.7rem;
		right: 1.1rem;
		width: 5.6rem;
		height: 3.55rem;
		border-radius: 1rem 1rem 0.7rem 0.7rem;
		border: 0.28rem solid #f3e2cf;
		background: linear-gradient(135deg, #e8f7ff 0 40%, #ffffff 46% 54%, #dff2ff 60% 100%);
		box-shadow: 0 0.25rem 0.5rem rgba(80, 60, 40, 0.16);
		overflow: hidden;
	}

	.bs-mirror i {
		position: absolute;
		top: -70%;
		left: -50%;
		width: 46%;
		height: 240%;
		background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.9), transparent);
		transform: rotate(24deg);
		animation: br-shine 2.8s ease-in-out infinite;
	}

	@keyframes br-shine {
		0% {
			left: -50%;
		}
		55%,
		100% {
			left: 120%;
		}
	}

	.bs-sink {
		position: absolute;
		top: 3.65rem;
		right: 0.85rem;
		width: 7rem;
		height: 2.3rem;
		border-radius: 0.5rem 0.5rem 2.1rem 2.1rem;
		background: linear-gradient(180deg, #ffffff, #e1f0f8);
		border: 0.2rem solid #cde2ee;
		box-shadow:
			inset 0 0.3rem 0.4rem rgba(120, 160, 185, 0.22),
			0 0.22rem 0.4rem rgba(80, 60, 40, 0.14);
	}

	.bs-faucet {
		position: absolute;
		top: -1.05rem;
		left: 50%;
		width: 2.2rem;
		height: 1.25rem;
		transform: translateX(-50%);
		border: 0.34rem solid #b4c7d3;
		border-bottom: none;
		border-radius: 1rem 1rem 0 0;
	}

	.bs-faucet::after {
		content: '';
		position: absolute;
		right: -0.32rem;
		bottom: -0.28rem;
		width: 0.34rem;
		height: 0.42rem;
		border-radius: 999px;
		background: #b4c7d3;
	}

	.bs-drop {
		position: absolute;
		top: 0.35rem;
		width: 0.38rem;
		height: 0.62rem;
		border-radius: 60% 60% 60% 60% / 80% 80% 40% 40%;
		background: #5aa9e6;
		opacity: 0;
		animation: br-drop-fall 1.8s ease-in infinite;
	}

	.bs-drop-1 {
		left: calc(50% - 0.19rem);
	}

	.bs-drop-2 {
		left: calc(50% - 1.15rem);
		animation-delay: 0.55s;
		top: 0.55rem;
	}

	.bs-drop-3 {
		left: calc(50% + 0.8rem);
		animation-delay: 1.05s;
		top: 0.5rem;
	}

	@keyframes br-drop-fall {
		0% {
			transform: translateY(-0.4rem) scale(0.7);
			opacity: 0;
		}
		25% {
			opacity: 1;
		}
		100% {
			transform: translateY(1.35rem) scale(1);
			opacity: 0;
		}
	}

	.bs-cup {
		position: absolute;
		top: 2.8rem;
		left: 6.1rem;
		width: 1.85rem;
		height: 2.2rem;
		border-radius: 0.25rem 0.25rem 0.75rem 0.75rem;
		background: linear-gradient(180deg, #9fd2f5, #6fb6e8);
		border: 2px solid #ffffff;
		box-shadow: 0 0.2rem 0.35rem rgba(70, 110, 140, 0.22);
	}

	.bs-cup i {
		position: absolute;
		left: 50%;
		top: -1.1rem;
		width: 0.42rem;
		height: 1.5rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #fffdf7 0 58%, #e4574f 58% 100%);
		border: 1px solid #e6d3b4;
		transform: translateX(-50%) rotate(12deg);
	}

	.bs-bubble {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(
			circle at 32% 28%,
			#ffffff 0 22%,
			rgba(255, 255, 255, 0.45) 42%,
			rgba(126, 192, 240, 0.38) 100%
		);
		border: 1px solid rgba(255, 255, 255, 0.85);
		animation: br-bubble-rise 4.2s ease-in-out infinite;
	}

	.bs-bubble-1 {
		left: 2.6%;
		top: 56%;
		width: 0.85rem;
		height: 0.85rem;
	}

	.bs-bubble-2 {
		right: 3.2%;
		top: 52%;
		width: 1.05rem;
		height: 1.05rem;
		animation-delay: -1.2s;
	}

	.bs-bubble-3 {
		left: 48%;
		top: 17%;
		width: 0.62rem;
		height: 0.62rem;
		animation-delay: -2.1s;
	}

	.bs-bubble-4 {
		right: 24%;
		top: 58%;
		width: 0.55rem;
		height: 0.55rem;
		animation-delay: -3s;
	}

	.bs-bunny {
		top: 0.55rem;
		left: 0.95rem;
		width: 4.3rem;
		height: 4.3rem;
	}

	.bs-done-rail {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		gap: 0.35rem;
		flex-wrap: wrap;
		min-height: 3.1rem;
		max-width: 64%;
		margin-left: 5.4rem;
		padding-top: 0.1rem;
	}

	.bs-done-item {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.35rem;
		height: 2.35rem;
		border-radius: 0.75rem;
		background: #fffdf7;
		border: 2px solid #f5a623;
		box-shadow: 0 0.15rem 0.3rem rgba(140, 90, 20, 0.2);
		animation: br-badge-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.bs-done-item :global(svg) {
		display: block;
		width: 78%;
		height: 78%;
	}

	.bs-done-item i {
		position: absolute;
		top: -0.42rem;
		left: -0.42rem;
		display: grid;
		place-items: center;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.58rem;
		font-weight: 800;
		font-style: normal;
		line-height: 1;
	}

	.bs-shelf {
		position: relative;
		z-index: 3;
		margin: 1.4rem 0.2rem 0;
		padding: 0.7rem 0.45rem 0.55rem;
		border-radius: 0.95rem;
		background: linear-gradient(180deg, #e2b376 0%, #cf9552 18%, #b97c42 100%);
		box-shadow:
			0 0.35rem 0 #8f5b28,
			0 0.55rem 0.8rem rgba(80, 45, 15, 0.22);
	}

	.bs-steps {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(4.6rem, 1fr));
		gap: 0.45rem;
		max-width: 34rem;
		margin: 0 auto;
	}

	.bs-step {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.1rem;
		min-height: 5.2rem;
		padding: 0.38rem 0.25rem 0.32rem;
		border-radius: 0.95rem;
		border: 2px solid #f0dfc8;
		background: linear-gradient(180deg, #fffdf7, #fff3df);
		box-shadow: 0 0.2rem 0.35rem rgba(80, 45, 15, 0.2);
	}

	/* ── B — Brushing dial (bd-) ──────────────────────────────────────────── */
	.bd-stage {
		background: linear-gradient(180deg, #c9ecff 0%, #e4f6ff 30%, #eaf9f4 62%, #d5f0ea 100%);
		padding: 0.45rem 0.55rem 0.85rem;
	}

	.bd-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.bd-glow {
		position: absolute;
		left: 50%;
		top: 56%;
		width: 17rem;
		height: 17rem;
		margin: -8.5rem 0 0 -8.5rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 255, 255, 0.88) 0 30%,
			rgba(255, 255, 255, 0) 68%
		);
		animation: br-glow-pulse 3.4s ease-in-out infinite;
	}

	.bd-bubble {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(
			circle at 32% 28%,
			#ffffff 0 22%,
			rgba(255, 255, 255, 0.45) 42%,
			rgba(122, 192, 240, 0.36) 100%
		);
		border: 1px solid rgba(255, 255, 255, 0.85);
		animation: br-bubble-rise 4.4s ease-in-out infinite;
	}

	.bd-foam {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.4rem;
		background:
			radial-gradient(circle at 8% 70%, rgba(255, 255, 255, 0.92) 0 0.9rem, transparent 0.95rem),
			radial-gradient(circle at 26% 52%, rgba(255, 255, 255, 0.88) 0 1.1rem, transparent 1.15rem),
			radial-gradient(circle at 47% 74%, rgba(255, 255, 255, 0.92) 0 1.05rem, transparent 1.1rem),
			radial-gradient(circle at 68% 50%, rgba(255, 255, 255, 0.88) 0 1.2rem, transparent 1.25rem),
			radial-gradient(circle at 90% 72%, rgba(255, 255, 255, 0.92) 0 0.95rem, transparent 1rem);
		animation: br-foam-wave 3s ease-in-out infinite;
	}

	.bd-top {
		position: relative;
		z-index: 3;
		height: 4.15rem;
	}

	.bd-bunny {
		top: 0.15rem;
		left: 0.55rem;
		width: 3.9rem;
		height: 3.9rem;
	}

	.bd-placed {
		position: absolute;
		right: 0.5rem;
		top: 0.6rem;
		display: flex;
		justify-content: flex-end;
		flex-wrap: wrap;
		gap: 0.3rem;
		max-width: 70%;
	}

	.bd-placed-item {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.15rem;
		height: 2.15rem;
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid #f5a623;
		box-shadow: 0 0.15rem 0.3rem rgba(140, 90, 20, 0.2);
		animation: br-badge-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.bd-placed-item :global(svg) {
		display: block;
		width: 76%;
		height: 76%;
	}

	.bd-placed-item i {
		position: absolute;
		top: -0.38rem;
		left: -0.38rem;
		display: grid;
		place-items: center;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.54rem;
		font-weight: 800;
		font-style: normal;
		line-height: 1;
	}

	.bd-wheel {
		position: relative;
		z-index: 2;
		width: min(100%, 21rem);
		aspect-ratio: 1;
		margin: 0.1rem auto 0;
	}

	.bd-ring {
		position: absolute;
		inset: 8%;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 36%, #ffffff 0 20%, #e6f6ff 55%, #c4e8fb 100%);
		border: 0.32rem solid #f5a623;
		box-shadow:
			inset 0 0.35rem 0.8rem rgba(90, 150, 190, 0.22),
			0 0.45rem 0.9rem rgba(70, 120, 150, 0.25);
	}

	.bd-hub {
		position: absolute;
		left: 50%;
		top: 50%;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 34%;
		aspect-ratio: 1;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #ffffff, #e8f6ff 60%, #c9e9fb 100%);
		border: 2px solid #f3d6a4;
		box-shadow:
			0 0.25rem 0.5rem rgba(70, 120, 150, 0.22),
			inset 0 0.2rem 0.4rem rgba(255, 255, 255, 0.8);
	}

	.bd-hub::after {
		content: '';
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 0.18rem #fffdf7;
		z-index: 4;
	}

	.bd-needle {
		position: absolute;
		left: 50%;
		top: 50%;
		z-index: 3;
		width: 0.46rem;
		height: 40%;
		border-radius: 999px;
		background: linear-gradient(180deg, #5aa9e6 0 26%, #fffdf7 26% 100%);
		box-shadow: 0 0.1rem 0.25rem rgba(60, 110, 140, 0.3);
		transform-origin: 50% 100%;
		transform: translate(-50%, -100%) rotate(var(--ptr, 0deg));
		transition: transform 260ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.bd-needle::before {
		content: '';
		position: absolute;
		left: -0.2rem;
		top: -0.3rem;
		width: 0.86rem;
		height: 0.52rem;
		border-radius: 0.35rem;
		background: #fffdf7;
		border: 0.12rem solid #7ec0f0;
		box-shadow: inset 0 -0.1rem 0 #bfe3fa;
	}

	.bd-wedges {
		position: absolute;
		inset: 0;
		z-index: 3;
	}

	.bd-wedge {
		position: absolute;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.04rem;
		width: 28%;
		aspect-ratio: 1;
		margin-left: -14%;
		margin-top: -14%;
		padding: 0.15rem;
		border-radius: 50%;
		border: 2px solid #cfe8f6;
		background: linear-gradient(180deg, #fffdf7, #eaf7ff);
		box-shadow: 0 0.2rem 0.4rem rgba(60, 110, 140, 0.22);
	}

	.bd-wedge .br-option-art {
		width: 2.3rem;
		height: 2.3rem;
	}

	.bd-wedge .br-option-label {
		font-size: 0.65rem;
	}

	.bd-wedge.done {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff7e2, #ffe8b6);
		box-shadow: 0 0.2rem 0.4rem rgba(140, 90, 20, 0.22);
	}

	.bd-wedge.done .br-option-label {
		color: #8f5a1e;
	}

	.bd-done-num {
		position: absolute;
		top: -0.36rem;
		left: -0.32rem;
		display: grid;
		place-items: center;
		width: 1.2rem;
		height: 1.2rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.6rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.15rem 0.3rem rgba(140, 90, 20, 0.25);
	}

	/* ── C — Routine sticker chart (bc-) ──────────────────────────────────── */
	.bc-stage {
		background: linear-gradient(180deg, #fff3d6 0%, #ffe9cf 34%, #f6f1e4 70%, #e9f3e2 100%);
		padding: 0.45rem 0.55rem 0.9rem;
	}

	.bc-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.bc-window {
		position: absolute;
		top: 0.7rem;
		right: 0.9rem;
		width: 5.4rem;
		height: 4.4rem;
		border-radius: 0.9rem;
		border: 0.3rem solid #fffdf7;
		background: linear-gradient(180deg, #bfe6ff 0 58%, #d8f0c0 58% 100%);
		box-shadow: 0 0.25rem 0.5rem rgba(140, 100, 50, 0.16);
		overflow: hidden;
	}

	.bc-window::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.16rem;
		background: #fffdf7;
		transform: translateX(-50%);
	}

	.bc-window::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 50%;
		height: 0.16rem;
		background: #fffdf7;
	}

	.bc-sun {
		position: absolute;
		top: 0.45rem;
		right: 0.65rem;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1rem rgba(255, 210, 74, 0.65);
		animation: br-sun-pulse 3.6s ease-in-out infinite;
	}

	.bc-cloud {
		position: absolute;
		top: 1.3rem;
		left: 0.55rem;
		width: 2rem;
		height: 0.6rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.6rem 0.2rem 0 -0.12rem #ffffff,
			-0.5rem 0.2rem 0 -0.16rem #ffffff;
	}

	.bc-pot {
		position: absolute;
		left: 0.35rem;
		bottom: 0.55rem;
		width: 1.9rem;
		height: 1.35rem;
		border-radius: 0.3rem 0.3rem 0.7rem 0.7rem;
		background: linear-gradient(180deg, #e39b6b, #c9784a);
		box-shadow: 0 0.15rem 0.3rem rgba(110, 70, 30, 0.22);
	}

	.bc-leaf {
		position: absolute;
		width: 1.45rem;
		height: 0.78rem;
		border-radius: 999px 0 999px 0;
		background: #6bb86c;
		transform-origin: left center;
		animation: br-leaf-sway 3.2s ease-in-out infinite;
	}

	.bc-leaf-1 {
		left: 0.5rem;
		bottom: 2.45rem;
	}

	.bc-leaf-2 {
		left: 0.8rem;
		bottom: 1.95rem;
		background: #5da85f;
		animation-delay: -1.1s;
	}

	.bc-twinkle {
		position: absolute;
		width: 0.55rem;
		height: 0.55rem;
		background: #ffd166;
		clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%);
		animation: br-twinkle 2.4s ease-in-out infinite;
	}

	.bc-top {
		position: relative;
		z-index: 2;
		height: 4.55rem;
	}

	.bc-bunny {
		top: 0.35rem;
		left: 0.85rem;
		width: 4.1rem;
		height: 4.1rem;
	}

	.bc-chart {
		position: relative;
		z-index: 2;
		margin: 0.15rem 0.15rem 0;
		padding: 0.8rem 0.55rem 0.6rem;
		border-radius: 1rem;
		border: 2px dashed rgb(201, 154, 94);
		background: rgb(255, 250, 240);
		box-shadow: 0 0.35rem 0.7rem rgba(150, 110, 60, 0.16);
	}

	.bc-chart::before {
		content: '';
		position: absolute;
		top: -0.48rem;
		left: 50%;
		width: 4rem;
		height: 1rem;
		border-radius: 0.15rem;
		background: rgba(244, 163, 163, 0.78);
		transform: translateX(-50%) rotate(-2deg);
	}

	.bc-slots {
		display: grid;
		grid-template-columns: repeat(var(--cols, 3), minmax(0, 1fr));
		gap: 0.4rem;
	}

	.br-slot {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		min-width: 0;
		min-height: 4.7rem;
		padding: 0.34rem 0.2rem 0.25rem;
		border-radius: 0.85rem;
		border: 2px dashed #e6cda8;
		background: #fff7e8;
		color: inherit;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
	}

	.br-slot:disabled {
		cursor: default;
	}

	.bc-slot-n {
		position: absolute;
		top: -0.5rem;
		left: 50%;
		z-index: 2;
		display: grid;
		place-items: center;
		min-width: 1.35rem;
		height: 1.35rem;
		padding: 0 0.22rem;
		border-radius: 999px;
		background: #ead9bd;
		border: 2px solid #fffdf7;
		color: #7a5f56;
		font-size: 0.68rem;
		font-weight: 800;
		line-height: 1;
		transform: translateX(-50%);
	}

	.bc-slot-empty {
		font-size: 1.35rem;
		font-weight: 800;
		color: #d8bd97;
		line-height: 1;
	}

	.bc-slot-art {
		display: block;
		width: 2.5rem;
		height: 2.5rem;
		pointer-events: none;
	}

	.bc-slot-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bc-slot.next {
		border-style: solid;
		border-color: #f5a623;
		background: #fff3dc;
		animation: br-slot-pulse 1.6s ease-in-out infinite;
	}

	.bc-slot.next .bc-slot-n {
		background: #f5a623;
		color: #ffffff;
	}

	@keyframes br-slot-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.045);
		}
	}

	.bc-slot.done {
		border-style: solid;
		border-color: #f3d6a4;
		background: linear-gradient(180deg, #fffdf7, #fff0d2);
	}

	.bc-slot.done .bc-slot-n {
		background: #f5a623;
		color: #ffffff;
	}

	.bc-slot.good {
		border-style: solid;
		border-color: transparent;
		z-index: 5;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.4rem rgba(245, 166, 35, 0.3),
			0 0.4rem 0.7rem rgba(140, 90, 20, 0.22);
		animation: br-slot-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes br-slot-pop {
		0% {
			transform: scale(1);
		}
		38% {
			transform: scale(1.09) rotate(-1.5deg);
		}
		68% {
			transform: scale(0.99) rotate(1deg);
		}
		100% {
			transform: scale(1.03);
		}
	}

	.bc-slot.wrong {
		border-style: solid;
		border-color: transparent;
		z-index: 5;
		box-shadow:
			0 0 0 0.2rem #e4574f,
			0 0 0 0.38rem rgba(228, 87, 79, 0.25);
		animation: br-wobble 420ms ease-in-out 1;
	}

	.bc-bowl {
		position: relative;
		z-index: 2;
		margin: 0.95rem 0.1rem 0;
		padding: 0.7rem 0.5rem 0.55rem;
		border-radius: 1.1rem;
		border: 2px solid #d9b27c;
		background: linear-gradient(180deg, #f7dfc0, #e9c79b);
		box-shadow:
			inset 0 0.2rem 0.35rem rgba(255, 248, 235, 0.65),
			0 0.3rem 0.55rem rgba(120, 85, 40, 0.18);
	}

	.bc-bowl::before {
		content: '';
		position: absolute;
		left: 1rem;
		right: 1rem;
		top: 0.3rem;
		height: 0.28rem;
		border-radius: 999px;
		background: rgba(255, 250, 240, 0.65);
	}

	.bc-tokens {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(4.6rem, 1fr));
		gap: 0.45rem;
	}

	.bc-token {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.1rem;
		min-height: 4.8rem;
		padding: 0.32rem 0.22rem 0.28rem;
		border-radius: 0.95rem;
		border: 2px solid #f0dfc8;
		background: linear-gradient(180deg, #fffdf7, #fff3df);
		box-shadow: 0 0.2rem 0.35rem rgba(80, 45, 15, 0.2);
	}

	.bc-token .br-option-art {
		width: 2.4rem;
		height: 2.4rem;
	}

	.bc-token.selected {
		z-index: 5;
		border-color: transparent;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: br-token-pick 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes br-token-pick {
		from {
			transform: translateY(0) scale(1);
		}
		to {
			transform: translateY(-0.16rem) scale(1.03);
		}
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.br-win-art {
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

	.br-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.br-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.br-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.br-win-stars span:nth-child(2) {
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
		font-size: 0.77rem;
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

	.cue-brush {
		background: #eef8ff;
	}

	.cue-bunny {
		background: #fff1f3;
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

		.br-prompt {
			font-size: 1.32rem;
		}

		.br-helper {
			font-size: 0.84rem;
		}

		.br-stage {
			border-radius: 1.15rem;
		}

		.bs-stage {
			padding: 0.35rem 0.4rem 0.75rem;
		}

		.bs-bunny {
			top: 0.45rem;
			left: 0.5rem;
			width: 3.5rem;
			height: 3.5rem;
		}

		.bs-done-rail {
			min-height: 2.65rem;
			margin-left: 4.2rem;
			gap: 0.25rem;
		}

		.bs-done-item {
			width: 1.95rem;
			height: 1.95rem;
		}

		.bs-tilewall {
			height: 5.2rem;
		}

		.bs-mirror {
			top: 0.5rem;
			right: 0.55rem;
			width: 4.3rem;
			height: 2.75rem;
			border-width: 0.22rem;
		}

		.bs-sink {
			top: 2.95rem;
			right: 0.45rem;
			width: 5.5rem;
			height: 1.9rem;
		}

		.bs-faucet {
			width: 1.8rem;
			height: 1rem;
			top: -0.85rem;
		}

		.bs-cup {
			top: 2.55rem;
			left: 4.55rem;
			width: 1.55rem;
			height: 1.85rem;
		}

		.bs-cup i {
			top: -0.95rem;
			height: 1.25rem;
		}

		.bs-shelf {
			margin: 1.15rem 0.1rem 0;
			padding: 0.55rem 0.35rem 0.45rem;
		}

		.bs-steps {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.38rem;
		}

		.bs-step {
			min-height: 4.8rem;
			padding: 0.3rem 0.2rem 0.28rem;
		}

		.bs-step .br-option-art {
			width: 2.35rem;
			height: 2.35rem;
		}

		.bs-step .br-option-label,
		.bc-token .br-option-label {
			font-size: 0.66rem;
		}

		.bd-stage {
			padding: 0.35rem 0.45rem 0.75rem;
		}

		.bd-top {
			height: 3.75rem;
		}

		.bd-bunny {
			top: 0.1rem;
			left: 0.4rem;
			width: 3.35rem;
			height: 3.35rem;
		}

		.bd-wheel {
			width: min(100%, 19rem);
		}

		.bd-wedge .br-option-art {
			width: 2.05rem;
			height: 2.05rem;
		}

		.bd-wedge .br-option-label {
			font-size: 0.58rem;
		}

		.bd-placed-item {
			width: 1.9rem;
			height: 1.9rem;
		}

		.bc-stage {
			padding: 0.35rem 0.45rem 0.8rem;
		}

		.bc-top {
			height: 4.15rem;
		}

		.bc-bunny {
			top: 0.3rem;
			left: 0.6rem;
			width: 3.6rem;
			height: 3.6rem;
		}

		.bc-window {
			top: 0.55rem;
			right: 0.65rem;
			width: 4.6rem;
			height: 3.75rem;
		}

		.bc-chart {
			padding: 0.75rem 0.42rem 0.5rem;
		}

		.bc-slots {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.36rem;
		}

		.br-slot {
			min-height: 4.2rem;
		}

		.bc-slot-art {
			width: 2.25rem;
			height: 2.25rem;
		}

		.bc-bowl {
			margin-top: 0.85rem;
			padding: 0.6rem 0.4rem 0.45rem;
		}

		.bc-tokens {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.38rem;
		}

		.bc-token {
			min-height: 4.5rem;
		}

		.bc-token .br-option-art {
			width: 2.2rem;
			height: 2.2rem;
		}

		.br-win-cue {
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
		.proto-shell :global(.idle-wiggle),
		.proto-shell :global(.idle-bob-btn),
		.bs-mirror i,
		.bs-drop,
		.bs-bubble,
		.bd-glow,
		.bd-bubble,
		.bd-foam,
		.bc-sun,
		.bc-leaf,
		.bc-twinkle,
		.bc-slot.next,
		.bs-bunny.hop,
		.bd-bunny.hop,
		.bc-bunny.hop,
		.br-option.good,
		.br-option.wrong,
		.bc-token.selected,
		.bc-slot.good,
		.bc-slot.wrong,
		.br-badge,
		.br-burst,
		.br-spark,
		.bs-done-item,
		.bd-placed-item,
		.br-win-art,
		.br-win-cue :global(svg) {
			animation: none !important;
		}

		.br-burst {
			display: none !important;
		}

		.br-option.good,
		.br-option.wrong,
		.bc-token.selected,
		.bc-slot.good,
		.bc-slot.wrong,
		.bs-bunny.hop,
		.bd-bunny.hop,
		.bc-bunny.hop {
			transform: none !important;
		}
	}
</style>
