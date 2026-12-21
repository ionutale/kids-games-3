<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Healthy choice redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared FoodArt (16 foods),
	 * BunnyFace (face.happy), FruitArt (fruit.apple + fruit.watermelon) and Confetti:
	 *   A Picnic plate pick (pp-) — gingham picnic blanket, wicker basket, plates.
	 *   B Lunchbox pack (lb-) — sunny kitchen, open lunchbox: pick a snack, then pack it.
	 *   C Garden grow plot (gp-) — fenced garden, soil plots under each snack, grow chart.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		PROTOTYPE_FOODS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		boardSummary,
		isPrototypeKey,
		mechanicConfig,
		type FoodId,
		type HealthyDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/healthy-choice-prototype.js';
	import { HEALTHY_ROUNDS } from '#lib/healthy-choice.js';
	import { playSfx } from '#lib/sound.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FoodArt from '#lib/components/FoodArt.svelte';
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
	const FENCE = Array.from({ length: 12 }, (_, i) => i);

	let iteration = $state<PrototypeMechanicKey>('A');
	let ready = $state(false);
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/healthy-choice', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<number | null>(null);
	let selected = $state<number | null>(null);
	let wrongIndex = $state<number | null>(null);
	let misses = $state(0);
	let growth = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.healthy_prompt());
	const hintText = $derived(m.healthy_hint());
	const helperText = $derived(
		correct
			? 'Yes!'
			: wrongActive
				? active.helperWrong
				: iteration === 'B' && selected !== null
					? active.helperReady
					: active.helperIdle
	);

	function labelFor(food: FoodId): string {
		if (food === 'apple') return m.healthy_apple();
		if (food === 'banana') return m.healthy_banana();
		if (food === 'carrot') return m.healthy_carrot();
		if (food === 'water') return m.healthy_water();
		if (food === 'milk') return m.healthy_milk();
		if (food === 'broccoli') return m.healthy_broccoli();
		if (food === 'grapes') return m.healthy_grapes();
		if (food === 'pear') return m.healthy_pear();
		if (food === 'candy') return m.healthy_candy();
		if (food === 'cookie') return m.healthy_cookie();
		if (food === 'soda') return m.healthy_soda();
		if (food === 'chips') return m.healthy_chips();
		if (food === 'donut') return m.healthy_donut();
		if (food === 'ice-cream') return m.healthy_icecream();
		if (food === 'cake') return m.healthy_cake();
		return m.healthy_lollipop();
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
		selected = null;
		wrongIndex = null;
		misses = 0;
		growth = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function resolveCorrect(index: number): void {
		picked = index;
		selected = null;
		wrongIndex = null;
		feedback = 'correct';
		playSfx('correct');
		const reveal = () => {
			fillPip(board);
			growth = Math.min(board + 1, TOTAL_DEMO_BOARDS);
		};
		if (isReduced()) reveal();
		else later(PIP_DELAY_MS, reveal);
		later(ADVANCE_MS, () => {
			reveal();
			feedback = null;
			picked = null;
			selected = null;
			wrongIndex = null;
			if (board + 1 >= DEMO_BOARDS.length) {
				done = true;
				playSfx('win');
			} else {
				board += 1;
			}
		});
	}

	function resolveWrong(index: number): void {
		picked = index;
		selected = null;
		wrongIndex = index;
		feedback = 'wrong';
		misses += 1;
		playSfx('wrong');
		later(WRONG_MS, () => {
			feedback = null;
			picked = null;
			selected = null;
			wrongIndex = null;
		});
	}

	/** A / C: one tap on the snack plate or its garden plot. */
	function answer(index: number): void {
		if (!alive || done || feedback !== null) return;
		if (index === current.answerIndex) resolveCorrect(index);
		else resolveWrong(index);
	}

	/** B: lift a snack off the board. */
	function pickOption(index: number): void {
		if (!alive || done || feedback !== null) return;
		selected = selected === index ? null : index;
	}

	/** B: pack the held snack into the lunchbox. */
	function packLunchbox(): void {
		if (!alive || done || feedback !== null) return;
		if (selected === null) return;
		const index = selected;
		if (index === current.answerIndex) resolveCorrect(index);
		else resolveWrong(index);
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
			/* dev history conflicts are harmless */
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
			const initial = new URL(window.location.href).searchParams.get('variant');
			if (isPrototypeKey(initial)) iteration = initial;
		} catch {
			/* keep default A */
		}
		ready = true;
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── State panel ─────────────────────────────────────────────────────────
	function boardSummaryLine(b: HealthyDemoBoard): string {
		return boardSummary(b);
	}

	const statePanel = $derived.by(() => {
		const requested = current.options[picked ?? -1] as FoodId | undefined;
		const held = iteration === 'B' && selected !== null ? current.options[selected] : undefined;
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			prompt: done ? '—' : `L${current.level} · ${current.healthy} / ${current.treat}`,
			completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
			choice: done
				? '—'
				: correct && requested
					? `${active.doneVerb} ${requested} ✓`
					: wrongActive && requested
						? `${active.doneVerb} ${requested} · not ${current.answer}`
						: held
							? `${active.holdVerb} ${held}`
							: '—',
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

{#snippet sparks(extra: string)}
	<span class="hc-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="hc-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done hc-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="hc-win-art" aria-hidden="true">
			<span class="hc-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="hc-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="hc-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Healthy choice redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-ready={ready ? 'true' : 'false'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Healthy choice — mechanics</h1>
		<p>
			Learning goal: <strong>{m.healthy_desc()}</strong> Existing shape: two food cards side by side
			with a localized prompt <code>healthy_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>), hint <code>healthy_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>) and food labels
			<code>healthy_&lt;food&gt;</code>.
			<code>HEALTHY_LEVELS</code> sets the allowed healthy foods and treats for each level (levels
			1–5: 4 early healthy + 4 early treats; levels 6–10: all 8 + 8); <code>pickRounds</code> deals
			<code>HEALTHY_ROUNDS</code> ({HEALTHY_ROUNDS}) healthy + treat pairs with the options shuffled
			and the healthy food as the answer. This round prototypes three genuinely different mechanics
			over the same four demo boards mirroring the level ladder (levels 1, 4, 7, 10), each derived
			from
			<code>HEALTHY_LEVELS</code> + seeded <code>pickRounds</code> and validated in
			<code>healthy-choice-prototype.ts</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummaryLine(b)}{/each}.
			<strong>A Picnic plate pick</strong>
			— a sunny gingham picnic blanket under sky, sun, clouds, hills and grass with a wicker basket, flowers,
			butterflies and the shared Bunny as picnic guest; two snacks sit on plates. Tap the snack that helps
			your body grow: a honey ring closes round its plate, the snack hops, 6 sparks fly, the snack appears
			in the basket and Bunny hops. <strong>B Lunchbox pack</strong>
			— a sunny kitchen with a window, pendant lamp, wooden counter and the shared Bunny as chef; the
			two snacks sit on a board under an open lunchbox. Pick up a snack (honey lift), then tap the lunchbox
			to pack it: the right snack lands inside with a honey ring, 6 sparks and a Bunny hop; packing the
			treat gets a coral wobble. <strong>C Garden grow plot</strong>
			— a sunny garden with a wooden fence, watering can, grow chart and the shared Bunny as gardener;
			two snacks stand above two soil plots. Tap the plot under the snack that helps your body grow: the
			plot glows honey, a sprout pops up, 6 sparks fly, Bunny hops and the grow chart climbs one stage.
			Every right answer gives localized <code>correctTap</code> “{m.correctTap()}” (<code>
				.feedback.good
			</code>), 6 sparks, <code>playSfx('correct')</code>, a 140 ms honey-pip fill (instant under
			reduced motion) and a 1040 ms correct hold (the board advances when the hold ends); every
			wrong answer gives localized
			<code>tryAgain</code> “{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and
			a 900 ms lock (no fail state, misses counted). The 4th-board win card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon <code>FruitArt</code> in a dashed
			frame, 3 stars and Play again. Shared art only: <code>FoodArt</code>, <code>BunnyFace</code>
			(<code>face.happy</code>), <code>FruitArt</code> (<code>fruit.apple</code>,
			<code>fruit.watermelon</code>) and <code>Confetti</code> — existing shared components and art keys,
			no new art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Healthy choice mechanics">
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
				<h2 class="proto-title">{m.healthy_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips hc-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip hc-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="hc-prompt">{promptText}</p>
				<p class="hc-hint">{hintText}</p>
				<p class="hc-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Picnic plate pick ────────────────────────────────── -->
				<div
					class="hc-stage pp-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-feedback={done ? '' : (feedback ?? '')}
					data-selected={selected !== null ? current.options[selected] : ''}
					data-growth={growth}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="pp-sky" aria-hidden="true">
							<span class="pp-sun"></span>
							<span class="pp-cloud pp-cloud-1"></span>
							<span class="pp-cloud pp-cloud-2"></span>
							<span class="pp-hill pp-hill-1"></span>
							<span class="pp-hill pp-hill-2"></span>
							<span class="pp-grass"></span>
							<span class="pp-butterfly pp-butterfly-1"></span>
							<span class="pp-butterfly pp-butterfly-2"></span>
						</div>
						<div class="pp-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="pp-basket" class:packed={correct} aria-hidden="true">
							<span class="pp-basket-handle"></span>
							<span class="pp-basket-cloth"></span>
							<span class="pp-basket-body"></span>
							<span class="pp-basket-treat">
								{#if correct}<FoodArt food={current.answer} i={board} />{/if}
							</span>
							<span class="pp-basket-check">✓</span>
						</div>
						<div class="pp-blanket">
							<div class="pp-plates" role="group" aria-label={promptText}>
								{#each current.options as option, i (option)}
									{@const chosen = correct && i === current.answerIndex}
									{@const hitWrong = wrongActive && i === wrongIndex}
									<button
										type="button"
										class="pp-option pp-plate"
										class:good={chosen}
										class:wrong={hitWrong}
										data-index={i}
										data-food={option}
										disabled={feedback !== null}
										aria-label={labelFor(option)}
										onclick={() => answer(i)}
									>
										<span class="pp-plate-rim" aria-hidden="true"></span>
										<span class="pp-food"><FoodArt food={option} {i} /></span>
										<span class="pp-label">{labelFor(option)}</span>
										{#if chosen}
											{@render sparks('pp-burst')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
						<span class="pp-flower pp-flower-1" aria-hidden="true"></span>
						<span class="pp-flower pp-flower-2" aria-hidden="true"></span>
						<span class="pp-flower pp-flower-3" aria-hidden="true"></span>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Lunchbox pack ────────────────────────────────────── -->
				<div
					class="hc-stage lb-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-feedback={done ? '' : (feedback ?? '')}
					data-selected={selected !== null ? current.options[selected] : ''}
					data-growth={growth}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="lb-scene" aria-hidden="true">
							<span class="lb-window">
								<span class="lb-sun"></span>
								<span class="lb-cloud"></span>
								<span class="lb-mullion lb-mullion-v"></span>
								<span class="lb-mullion lb-mullion-h"></span>
							</span>
							<span class="lb-lamp">
								<span class="lb-lamp-cord"></span>
								<span class="lb-lamp-shade"></span>
							</span>
						</div>
						<div class="lb-top">
							<div class="lb-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
						<div class="lb-counter">
							<div class="lb-lunch-wrap">
								<button
									type="button"
									class="lb-lunchbox"
									class:ready={selected !== null && feedback === null}
									class:good={correct}
									class:wrong={wrongActive}
									disabled={feedback !== null}
									aria-label="Lunchbox"
									onclick={packLunchbox}
								>
									<span class="lb-handle" aria-hidden="true"></span>
									<span class="lb-lid" aria-hidden="true"></span>
									<span class="lb-box" aria-hidden="true">
										<span class="lb-comp lb-comp-1"></span>
										<span class="lb-comp lb-comp-2"></span>
										<span class="lb-packed">
											{#if correct}<FoodArt food={current.answer} i={board} />{/if}
										</span>
									</span>
									<span class="lb-badge" aria-hidden="true">
										{#if correct}✓{:else if selected !== null}↑{/if}
									</span>
									{#if correct}
										{@render sparks('lb-burst')}
									{/if}
								</button>
							</div>
							<div class="lb-options" role="group" aria-label={promptText}>
								{#each current.options as option, i (option)}
									{@const chosen = correct && i === current.answerIndex}
									{@const hitWrong = wrongActive && i === wrongIndex}
									{@const isSelected = selected === i && feedback === null}
									<button
										type="button"
										class="lb-option"
										class:selected={isSelected}
										class:good={chosen}
										class:wrong={hitWrong}
										data-index={i}
										data-food={option}
										disabled={feedback !== null}
										aria-label={labelFor(option)}
										aria-pressed={isSelected}
										onclick={() => pickOption(i)}
									>
										<span class="lb-option-art"><FoodArt food={option} {i} /></span>
										<span class="lb-label">{labelFor(option)}</span>
										{#if isSelected}
											<span class="lb-picked-dot" aria-hidden="true">↑</span>
										{/if}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Garden grow plot ─────────────────────────────────── -->
				<div
					class="hc-stage gp-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-feedback={done ? '' : (feedback ?? '')}
					data-selected={selected !== null ? current.options[selected] : ''}
					data-growth={growth}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="gp-sky" aria-hidden="true">
							<span class="gp-sun"></span>
							<span class="gp-cloud gp-cloud-1"></span>
							<span class="gp-butterfly gp-butterfly-1"></span>
							<span class="gp-butterfly gp-butterfly-2"></span>
						</div>
						<div class="gp-fence" aria-hidden="true">
							{#each FENCE as picket (picket)}
								<i></i>
							{/each}
						</div>
						<div class="gp-top">
							<div class="gp-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
								<span class="gp-can">
									<span class="gp-can-spout"></span>
									<span class="gp-can-handle"></span>
								</span>
							</div>
							<div class="gp-chart" data-growth={growth} aria-hidden="true">
								<span class="gp-chart-plant">
									<span class="gp-stem"></span>
									<span class="gp-leaf gp-leaf-l"></span>
									<span class="gp-leaf gp-leaf-r"></span>
									<span class="gp-bloom"></span>
								</span>
								<span class="gp-chart-soil"></span>
							</div>
						</div>
						<div class="gp-plots" role="group" aria-label={promptText}>
							{#each current.options as option, i (option)}
								{@const chosen = correct && i === current.answerIndex}
								{@const hitWrong = wrongActive && i === wrongIndex}
								<div class="gp-col" class:good={chosen} class:wrong={hitWrong}>
									<div class="gp-snack">
										<span class="gp-food"><FoodArt food={option} {i} /></span>
										<span class="gp-label">{labelFor(option)}</span>
									</div>
									<button
										type="button"
										class="gp-plot"
										class:good={chosen}
										class:wrong={hitWrong}
										data-index={i}
										data-food={option}
										disabled={feedback !== null}
										aria-label={labelFor(option)}
										onclick={() => answer(i)}
									>
										<span class="gp-sprout" aria-hidden="true">
											<i class="gp-sprout-stem"></i>
											<i class="gp-sprout-leaf gp-sprout-leaf-l"></i>
											<i class="gp-sprout-leaf gp-sprout-leaf-r"></i>
										</span>
										{#if chosen}
											{@render sparks('gp-burst')}
										{/if}
									</button>
								</div>
							{/each}
						</div>
						<span class="gp-bloom-deco gp-bloom-deco-1" aria-hidden="true"></span>
						<span class="gp-bloom-deco gp-bloom-deco-2" aria-hidden="true"></span>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback hc-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Healthy choice">
		<h2>
			Shared art reused
			<small>
				16 <code>FoodArt</code> foods fill the plates, plots, lunchbox and snack cards; the shared
				<code>BunnyFace</code>
				(<code>face.happy</code>) is the picnic guest, kitchen chef and gardener; the win card uses
				<code>FruitArt</code> (<code>fruit.apple</code>, <code>fruit.watermelon</code>) and
				<code>Confetti</code> — no new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each PROTOTYPE_FOODS as food, index (food)}
				<figure class="cue-item" data-food={food}>
					<span class="cue-art"><FoodArt {food} i={index} /></span>
					<figcaption>
						<code>FoodArt · {food}</code><small class="cue-shared">shared</small>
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

	.hc-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.hc-pips .hc-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.hc-pips .hc-pip.full {
		transform: scale(1.12);
	}

	.hc-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.hc-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.hc-helper {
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

	.hc-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.hc-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared mechanics chrome ───────────────────────────────────────────── */
	.hc-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.hc-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.hc-option,
	.hc-stage button {
		-webkit-tap-highlight-color: transparent;
	}

	.hc-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 8;
		pointer-events: none;
	}

	.hc-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: hc-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.hc-spark:nth-child(2n) {
		background: #ffd166;
	}

	.hc-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes hc-spark-fly {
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

	.hc-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.pp-bunny,
	.lb-bunny,
	.gp-bunny {
		position: absolute;
		z-index: 3;
	}

	.pp-bunny :global(svg),
	.lb-bunny :global(svg),
	.gp-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pp-bunny.hop,
	.lb-bunny.hop,
	.gp-bunny.hop {
		animation: hc-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes hc-bunny-hop {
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
	@keyframes hc-sun-pulse {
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

	@keyframes hc-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes hc-butterfly-flutter {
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

	@keyframes hc-lamp-sway {
		0%,
		100% {
			transform: translateX(-50%) rotate(-4deg);
		}
		50% {
			transform: translateX(-50%) rotate(4deg);
		}
	}

	@keyframes hc-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.05) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.16rem) scale(1.02);
		}
	}

	@keyframes hc-lunch-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		36% {
			transform: translateY(-0.5rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.02);
		}
	}

	@keyframes hc-plot-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.42rem) scale(1.04);
		}
		70% {
			transform: translateY(0.04rem) scale(1.01);
		}
		100% {
			transform: translateY(-0.1rem) scale(1.015);
		}
	}

	@keyframes hc-wobble {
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

	@keyframes hc-basket-pop {
		0% {
			transform: scale(1) rotate(0);
		}
		35% {
			transform: scale(1.08) rotate(-4deg);
		}
		65% {
			transform: scale(1.03) rotate(3deg);
		}
		100% {
			transform: scale(1.04) rotate(0);
		}
	}

	@keyframes hc-sprout-pop {
		0% {
			opacity: 0;
			transform: translateX(-50%) translateY(0.45rem) scale(0.3);
		}
		60% {
			opacity: 1;
			transform: translateX(-50%) translateY(-0.08rem) scale(1.12);
		}
		100% {
			opacity: 1;
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	/* ── A — Picnic plate pick (pp-) ───────────────────────────────────────── */
	.pp-stage {
		background: linear-gradient(
			180deg,
			#b9e0fb 0%,
			#dff1ff 20%,
			#cfeaff 34%,
			#a6d585 34%,
			#7fb760 100%
		);
		padding: 0.4rem 0.55rem 0.75rem;
	}

	.pp-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.pp-sun {
		position: absolute;
		top: 0.65rem;
		right: 27%;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: hc-sun-pulse 3.6s ease-in-out infinite;
	}

	.pp-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.3rem 0.35rem 0 -0.2rem #ffffff,
			-1.1rem 0.35rem 0 -0.3rem #ffffff;
		animation: hc-cloud-drift 11s ease-in-out infinite alternate;
	}

	.pp-cloud-1 {
		top: 1.15rem;
		left: 23%;
	}

	.pp-cloud-2 {
		top: 2.45rem;
		left: 45%;
		width: 3rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.pp-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.1rem;
		bottom: 0;
		background: linear-gradient(#8fc46e, #79b25a);
	}

	.pp-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.pp-hill-1 {
		top: 2.55rem;
		left: -8%;
		width: 62%;
		height: 3.9rem;
		background: #b4dd8c;
	}

	.pp-hill-2 {
		top: 2.15rem;
		right: -10%;
		width: 68%;
		height: 4.3rem;
		background: #9fd175;
	}

	.pp-butterfly,
	.gp-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: hc-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.pp-butterfly::before,
	.pp-butterfly::after,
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

	.pp-butterfly::before,
	.gp-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.pp-butterfly::after,
	.gp-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.pp-butterfly-1 {
		top: 1.55rem;
		left: 35%;
	}

	.pp-butterfly-2 {
		top: 2.7rem;
		left: 57%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.pp-bunny {
		top: 1.05rem;
		left: 1.35rem;
		width: 4.6rem;
		height: 4.6rem;
	}

	.pp-basket {
		position: absolute;
		top: 1.65rem;
		right: 1.4rem;
		width: 5.2rem;
		height: 4.3rem;
		z-index: 3;
		pointer-events: none;
		transform-origin: 50% 100%;
	}

	.pp-basket-handle {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2.7rem;
		height: 2.35rem;
		transform: translateX(-50%);
		border: 0.32rem solid #c58a4d;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}

	.pp-basket-cloth {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: 1.35rem;
		height: 0.85rem;
		border-radius: 0.5rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.5rem, #fff7ec 0.5rem 1rem);
		box-shadow: 0 0.15rem 0.25rem rgba(80, 45, 15, 0.2);
		z-index: 2;
	}

	.pp-basket-body {
		position: absolute;
		left: 0.1rem;
		right: 0.1rem;
		top: 1.9rem;
		bottom: 0;
		border-radius: 0.4rem 0.4rem 0.95rem 0.95rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 70, 25, 0.16) 0 0.42rem,
				transparent 0.42rem 0.84rem
			),
			repeating-linear-gradient(0deg, #cf9552 0 0.44rem, #ad7236 0.44rem 0.62rem);
		box-shadow: 0 0.28rem 0.5rem rgba(80, 45, 15, 0.25);
	}

	.pp-basket-treat {
		position: absolute;
		left: 50%;
		top: 0.15rem;
		width: 2.7rem;
		height: 2.7rem;
		transform: translateX(-50%);
		z-index: 3;
		opacity: 0;
		pointer-events: none;
		transition: opacity 160ms ease;
	}

	.pp-basket-treat :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pp-basket.packed {
		animation: hc-basket-pop 620ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pp-basket.packed .pp-basket-treat {
		opacity: 1;
	}

	.pp-basket-check {
		position: absolute;
		right: -0.35rem;
		bottom: -0.3rem;
		z-index: 4;
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.9rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		opacity: 0;
		transform: scale(0.5);
		transition:
			opacity 160ms ease,
			transform 160ms ease;
	}

	.pp-basket.packed .pp-basket-check {
		opacity: 1;
		transform: scale(1);
	}

	.pp-blanket {
		position: relative;
		z-index: 2;
		margin: 6.6rem 0.9rem 0;
		padding: 0.55rem 0.55rem 0.45rem;
		border-radius: 1.1rem;
		border: 2px solid #f3dcc2;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(228, 87, 79, 0.22) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			repeating-linear-gradient(
				90deg,
				rgba(228, 87, 79, 0.22) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			#fff7e6;
		box-shadow: 0 0.35rem 0.8rem rgba(80, 50, 20, 0.16);
	}

	.pp-plates {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: clamp(0.5rem, 2vw, 0.9rem);
		max-width: 30rem;
		margin: 0 auto;
	}

	.pp-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		width: 100%;
		min-height: 8.2rem;
		padding: 0.55rem 0.4rem 0.45rem;
		border: 3px solid #ead9bd;
		border-radius: 1.25rem;
		background: radial-gradient(circle at 50% 40%, #fffdf7 0 58%, #f3e3c8 100%);
		box-shadow:
			0 0.28rem 0 #d9c2a0,
			0 0.45rem 0.6rem rgba(90, 55, 20, 0.18);
		color: inherit;
		font: inherit;
		cursor: pointer;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.pp-option:disabled {
		cursor: default;
	}

	.pp-plate-rim {
		position: absolute;
		inset: 0.36rem;
		border-radius: 0.95rem;
		border: 2px solid #f2e4cf;
		pointer-events: none;
	}

	.pp-food {
		display: block;
		width: 4.7rem;
		height: 4.7rem;
		pointer-events: none;
	}

	.pp-food :global(svg),
	.lb-option-art :global(svg),
	.gp-food :global(svg),
	.lb-packed :global(svg),
	.pp-basket-treat :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pp-label,
	.lb-label,
	.gp-label {
		position: relative;
		z-index: 2;
		padding: 0.1rem 0.55rem;
		border-radius: 999px;
		background: #fff3dd;
		border: 2px solid #f0dfc8;
		color: var(--ink);
		font-size: 1.02rem;
		font-weight: 800;
		line-height: 1.3;
		text-align: center;
		transition:
			background-color 160ms ease,
			color 160ms ease,
			border-color 160ms ease;
	}

	.pp-option.good,
	.lb-option.good {
		z-index: 5;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: hc-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pp-option.good {
		border-color: #f5a623;
	}

	.pp-option.good .pp-label,
	.lb-option.good .lb-label {
		background: #f5a623;
		border-color: #f5a623;
		color: #ffffff;
	}

	.pp-option.wrong,
	.lb-option.wrong {
		z-index: 5;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: hc-wobble 420ms ease-in-out 1;
	}

	.pp-flower,
	.gp-bloom-deco {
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

	.pp-flower-1 {
		left: 0.6rem;
		bottom: 0.5rem;
	}

	.pp-flower-2 {
		right: 0.7rem;
		bottom: 0.55rem;
	}

	.pp-flower-3 {
		top: 5.15rem;
		right: 31%;
	}

	/* ── B — Lunchbox pack (lb-) ───────────────────────────────────────────── */
	.lb-stage {
		background:
			radial-gradient(circle at 20% 20%, rgba(255, 255, 255, 0.6) 0 0.14rem, transparent 0.16rem) 0
				0 / 1.4rem 1.4rem,
			linear-gradient(180deg, #fff3dd 0%, #ffedcc 46%, #f2d5aa 100%);
		padding: 0.5rem 0.55rem 0.75rem;
	}

	.lb-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.lb-window {
		position: absolute;
		top: 0.55rem;
		right: 0.9rem;
		width: 5.1rem;
		height: 3.5rem;
		border-radius: 0.55rem;
		border: 0.3rem solid #fffdf7;
		background: linear-gradient(180deg, #a9d9fb, #dff1ff);
		box-shadow:
			0 0 0 2px #e2c9a4,
			0 0.25rem 0.45rem rgba(120, 80, 35, 0.18);
		overflow: hidden;
	}

	.lb-sun {
		position: absolute;
		top: 0.35rem;
		right: 0.42rem;
		width: 1.2rem;
		height: 1.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 62%, #f5a623);
		box-shadow: 0 0 0.6rem rgba(255, 210, 74, 0.7);
		animation: hc-sun-pulse 3.6s ease-in-out infinite;
	}

	.lb-cloud {
		position: absolute;
		top: 1.3rem;
		left: 0.4rem;
		width: 1.9rem;
		height: 0.55rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0.6rem 0.18rem 0 -0.1rem #ffffff;
		animation: hc-cloud-drift 12s ease-in-out infinite alternate;
	}

	.lb-mullion {
		position: absolute;
		background: #fffdf7;
	}

	.lb-mullion-v {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.2rem;
		transform: translateX(-50%);
	}

	.lb-mullion-h {
		left: 0;
		right: 0;
		top: 50%;
		height: 0.2rem;
		transform: translateY(-50%);
	}

	.lb-lamp {
		position: absolute;
		top: 0;
		left: 50%;
		width: 2.6rem;
		height: 2.2rem;
		transform: translateX(-50%);
		transform-origin: 50% 0;
		animation: hc-lamp-sway 3.4s ease-in-out infinite;
	}

	.lb-lamp-cord {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 0.85rem;
		background: #b98a5a;
		transform: translateX(-50%);
	}

	.lb-lamp-shade {
		position: absolute;
		left: 50%;
		top: 0.8rem;
		width: 2.3rem;
		height: 1.15rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 999px 999px;
		background: linear-gradient(180deg, #f27b72, #e4574f);
		box-shadow:
			0 0.22rem 0 rgba(160, 50, 40, 0.35),
			0 0.45rem 0.7rem rgba(255, 210, 90, 0.55);
	}

	.lb-top {
		position: relative;
		height: 4.7rem;
		z-index: 2;
	}

	.lb-bunny {
		top: 0.1rem;
		left: 1.05rem;
		width: 4.15rem;
		height: 4.15rem;
	}

	.lb-counter {
		position: relative;
		z-index: 2;
		padding: 0.55rem 0.55rem 0.65rem;
		border-radius: 1rem 1rem 1.15rem 1.15rem;
		background:
			repeating-linear-gradient(90deg, rgba(120, 70, 25, 0.12) 0 1.4rem, transparent 1.4rem 2.8rem),
			linear-gradient(180deg, #e2b376, #c98f4d 45%, #b97c42 100%);
		box-shadow:
			0 0.4rem 0 #8a5726,
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.5);
	}

	.lb-lunch-wrap {
		display: flex;
		justify-content: center;
	}

	.lb-lunchbox {
		position: relative;
		display: block;
		width: 9.4rem;
		height: 5.6rem;
		margin: 0.25rem auto 0.55rem;
		padding: 0;
		border: none;
		border-radius: 1rem;
		background: transparent;
		color: inherit;
		font: inherit;
		cursor: pointer;
		transition: transform 180ms ease;
	}

	.lb-lunchbox:disabled {
		cursor: default;
	}

	.lb-handle {
		position: absolute;
		left: 50%;
		top: -0.15rem;
		width: 3rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border: 0.32rem solid #e4574f;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
		z-index: 1;
	}

	.lb-lid {
		position: absolute;
		left: 0.18rem;
		right: 0.18rem;
		top: 0.6rem;
		height: 1.2rem;
		border-radius: 0.65rem 0.65rem 0.35rem 0.35rem;
		background: linear-gradient(180deg, #f27b72, #e4574f);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.35);
		z-index: 3;
		transform-origin: 8% 100%;
		transition: transform 200ms ease;
	}

	.lb-box {
		position: absolute;
		left: 0.15rem;
		right: 0.15rem;
		bottom: 0.08rem;
		height: 4.15rem;
		border-radius: 0.55rem 0.55rem 0.95rem 0.95rem;
		border: 3px solid #fff7ec;
		background: linear-gradient(180deg, #6bb6ea, #4a94d4);
		box-shadow:
			0 0.34rem 0 #2f6da3,
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.3);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.lb-comp {
		position: absolute;
		bottom: 0.42rem;
		height: 2.3rem;
		border-radius: 0.45rem;
		background: linear-gradient(180deg, #fffaf0, #f7e6c8);
		box-shadow: inset 0 0.1rem 0.22rem rgba(120, 80, 35, 0.2);
	}

	.lb-comp-1 {
		left: 0.42rem;
		width: 2.7rem;
	}

	.lb-comp-2 {
		left: 3.5rem;
		right: 0.42rem;
	}

	.lb-packed {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 3rem;
		height: 3rem;
		transform: translate(-50%, -46%);
		z-index: 4;
		pointer-events: none;
	}

	.lb-badge {
		position: absolute;
		right: -0.25rem;
		bottom: -0.2rem;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.9rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		opacity: 0;
		transform: scale(0.5);
		transition:
			opacity 160ms ease,
			transform 160ms ease;
	}

	.lb-lunchbox.ready .lb-badge,
	.lb-lunchbox.good .lb-badge {
		opacity: 1;
		transform: scale(1);
	}

	.lb-lunchbox.ready .lb-lid,
	.lb-lunchbox.good .lb-lid {
		transform: rotate(-16deg) translateY(-0.12rem);
	}

	.lb-lunchbox.ready .lb-box {
		border-color: #f5a623;
		box-shadow:
			0 0.34rem 0 #2f6da3,
			0 0 0 0.22rem rgba(245, 166, 35, 0.6),
			0 0 1.35rem 0.25rem rgba(245, 166, 35, 0.55);
	}

	.lb-lunchbox.good {
		z-index: 6;
		animation: hc-lunch-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.lb-lunchbox.good .lb-box {
		border-color: #f5a623;
		box-shadow:
			0 0.34rem 0 #2f6da3,
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.32),
			0 0.45rem 0.8rem rgba(140, 90, 20, 0.22);
	}

	.lb-lunchbox.wrong {
		z-index: 6;
		animation: hc-wobble 420ms ease-in-out 1;
	}

	.lb-lunchbox.wrong .lb-lid {
		transform: rotate(10deg);
	}

	.lb-lunchbox.wrong .lb-box {
		border-color: #e4574f;
		box-shadow:
			0 0.34rem 0 #2f6da3,
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
	}

	.lb-lunchbox .hc-burst {
		top: 52%;
	}

	.lb-options {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: clamp(0.5rem, 2vw, 0.85rem);
		max-width: 27rem;
		margin: 0 auto;
	}

	.lb-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.25rem;
		width: 100%;
		min-height: 7.2rem;
		padding: 0.45rem 0.4rem 0.4rem;
		border: 3px solid #e8d2b0;
		border-radius: 1.15rem;
		background: linear-gradient(180deg, #fffdf7, #fff3dd);
		box-shadow:
			0 0.28rem 0 #d9c2a0,
			0 0.4rem 0.6rem rgba(90, 55, 20, 0.16);
		color: inherit;
		font: inherit;
		cursor: pointer;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background 180ms ease;
	}

	.lb-option:disabled {
		cursor: default;
	}

	.lb-option-art {
		display: block;
		width: 4.2rem;
		height: 4.2rem;
		pointer-events: none;
	}

	.lb-option.selected {
		z-index: 5;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffaf0, #ffeccd);
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.55),
			0 0.42rem 0.7rem rgba(140, 90, 20, 0.24);
		transform: translateY(-0.28rem) scale(1.03);
	}

	.lb-option.selected .lb-label {
		background: #f5a623;
		border-color: #f5a623;
		color: #ffffff;
	}

	.lb-picked-dot {
		position: absolute;
		top: -0.6rem;
		right: -0.35rem;
		display: grid;
		place-items: center;
		width: 1.65rem;
		height: 1.65rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.95rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		animation: hc-dot-pop 260ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes hc-dot-pop {
		from {
			opacity: 0;
			transform: scale(0.5);
		}
		to {
			opacity: 1;
			transform: scale(1);
		}
	}

	/* ── C — Garden grow plot (gp-) ────────────────────────────────────────── */
	.gp-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 24%,
			#d4efc0 46%,
			#a9d888 66%,
			#8fc46e 100%
		);
		padding: 0.4rem 0.55rem 0.8rem;
	}

	.gp-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.gp-sun {
		position: absolute;
		top: 0.55rem;
		right: 2.1rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: hc-sun-pulse 3.6s ease-in-out infinite;
	}

	.gp-cloud {
		position: absolute;
		top: 1.35rem;
		left: 37%;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: hc-cloud-drift 12s ease-in-out infinite alternate;
	}

	.gp-butterfly-1 {
		top: 2.15rem;
		left: 31%;
	}

	.gp-butterfly-2 {
		top: 1.1rem;
		left: 55%;
		animation-delay: -1.2s;
		animation-duration: 3.3s;
	}

	.gp-fence {
		position: absolute;
		top: 3.5rem;
		left: 0.4rem;
		right: 0.4rem;
		height: 2.2rem;
		z-index: 1;
		display: flex;
		justify-content: space-between;
		pointer-events: none;
	}

	.gp-fence::before,
	.gp-fence::after {
		content: '';
		position: absolute;
		left: -0.2rem;
		right: -0.2rem;
		height: 0.28rem;
		border-radius: 0.2rem;
		background: #cf9552;
		box-shadow: 0 0.1rem 0 rgba(120, 76, 32, 0.28);
	}

	.gp-fence::before {
		top: 0.52rem;
	}

	.gp-fence::after {
		top: 1.42rem;
	}

	.gp-fence i {
		position: relative;
		z-index: 1;
		display: block;
		width: 0.62rem;
		height: 2.2rem;
		border-radius: 0.3rem 0.3rem 0.12rem 0.12rem;
		background: linear-gradient(180deg, #f6dfbc, #dfb477);
		box-shadow: 0 0.12rem 0.2rem rgba(80, 45, 15, 0.18);
	}

	.gp-top {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		height: 5.9rem;
		padding: 0 0.35rem;
	}

	.gp-bunny {
		position: relative;
		top: 0.05rem;
		left: 0.3rem;
		width: 4.3rem;
		height: 4.3rem;
	}

	.gp-can {
		position: absolute;
		right: -1.55rem;
		bottom: 0.1rem;
		width: 1.9rem;
		height: 1.4rem;
		border-radius: 0.35rem 0.85rem 0.85rem 0.35rem;
		background: linear-gradient(180deg, #8fd0ef, #5aa9e6);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.45),
			0 0.14rem 0.25rem rgba(60, 110, 150, 0.25);
	}

	.gp-can-spout {
		position: absolute;
		left: -0.95rem;
		top: -0.1rem;
		width: 1.25rem;
		height: 0.34rem;
		border-radius: 999px;
		background: #5aa9e6;
		transform: rotate(-18deg);
		transform-origin: right center;
	}

	.gp-can-handle {
		position: absolute;
		right: -0.55rem;
		top: 0.2rem;
		width: 1.1rem;
		height: 0.95rem;
		border: 0.22rem solid #4a94d4;
		border-left: none;
		border-radius: 0 999px 999px 0;
	}

	.gp-chart {
		--stem: 0rem;
		position: relative;
		width: 5.5rem;
		height: 5.5rem;
		margin-right: 0.55rem;
		border-radius: 1rem;
		border: 2px solid #e6d3b4;
		background: linear-gradient(180deg, #fffdf7 0%, #f2fbf0 100%);
		box-shadow:
			0 0.25rem 0 #dcc6a4,
			0 0.35rem 0.5rem rgba(120, 80, 35, 0.14);
		overflow: hidden;
	}

	.gp-chart[data-growth='1'] {
		--stem: 1.2rem;
	}

	.gp-chart[data-growth='2'] {
		--stem: 2.1rem;
	}

	.gp-chart[data-growth='3'] {
		--stem: 2.8rem;
	}

	.gp-chart[data-growth='4'] {
		--stem: 3.1rem;
	}

	.gp-chart-plant {
		position: absolute;
		left: 50%;
		bottom: 0.95rem;
		width: 2.2rem;
		height: 4.2rem;
		transform: translateX(-50%);
	}

	.gp-stem {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.36rem;
		height: var(--stem);
		transform: translateX(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #7fd18a, #5da85f);
		transition: height 420ms ease;
	}

	.gp-leaf {
		position: absolute;
		bottom: calc(var(--stem) * 0.45);
		width: 1.1rem;
		height: 0.62rem;
		background: #5da85f;
		opacity: 0;
		transition:
			opacity 300ms ease,
			bottom 420ms ease;
	}

	.gp-leaf-l {
		right: 50%;
		border-radius: 999px 0 999px 0;
		transform: rotate(16deg);
	}

	.gp-leaf-r {
		left: 50%;
		border-radius: 0 999px 0 999px;
		background: #6bb86c;
		transform: rotate(-16deg);
	}

	.gp-chart[data-growth='2'] .gp-leaf,
	.gp-chart[data-growth='3'] .gp-leaf,
	.gp-chart[data-growth='4'] .gp-leaf {
		opacity: 1;
	}

	.gp-bloom {
		position: absolute;
		left: 50%;
		bottom: var(--stem);
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 32%, #ff9ec2 36% 100%);
		box-shadow:
			0.62rem 0 0 -0.2rem #ff9ec2,
			-0.62rem 0 0 -0.2rem #ff9ec2,
			0 0.62rem 0 -0.2rem #ff9ec2,
			0 -0.62rem 0 -0.2rem #ff9ec2;
		opacity: 0;
		transform: translate(-50%, 50%) scale(0.4);
		transition:
			opacity 300ms ease,
			bottom 420ms ease,
			transform 300ms cubic-bezier(0.3, 1.5, 0.5, 1);
	}

	.gp-chart[data-growth='3'] .gp-bloom {
		opacity: 0.85;
		transform: translate(-50%, 50%) scale(0.58);
	}

	.gp-chart[data-growth='4'] .gp-bloom {
		opacity: 1;
		transform: translate(-50%, 50%) scale(1);
	}

	.gp-chart-soil {
		position: absolute;
		left: 50%;
		bottom: 0.35rem;
		width: 4.3rem;
		height: 1.1rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: linear-gradient(180deg, #a86d34, #7d4c22);
		box-shadow: inset 0 0.12rem 0.2rem rgba(255, 235, 205, 0.25);
	}

	.gp-plots {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: clamp(0.5rem, 2vw, 0.85rem);
		max-width: 30rem;
		margin: 0.2rem auto 0;
	}

	.gp-col {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.35rem;
		min-width: 0;
	}

	.gp-snack {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.15rem;
		width: 100%;
		box-sizing: border-box;
		padding: 0.35rem 0.4rem 0.3rem;
		border-radius: 1rem;
		border: 2px solid #efdcc0;
		background: rgba(255, 253, 247, 0.94);
		box-shadow: 0 0.22rem 0.45rem rgba(80, 45, 15, 0.13);
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.gp-col.good .gp-snack {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.36),
			0 0.32rem 0.55rem rgba(140, 90, 20, 0.2);
	}

	.gp-col.good .gp-food {
		animation: hc-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gp-col.good .gp-label {
		background: #f5a623;
		border-color: #f5a623;
		color: #ffffff;
	}

	.gp-col.wrong .gp-snack {
		border-color: #e4574f;
		box-shadow: 0 0 0 0.2rem rgba(228, 87, 79, 0.28);
	}

	.gp-food {
		display: block;
		width: 3.9rem;
		height: 3.9rem;
		pointer-events: none;
	}

	.gp-plot {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		min-height: 4.8rem;
		padding: 0.2rem 0.4rem 0.35rem;
		border: 3px solid #c58a4d;
		border-radius: 0.95rem 0.95rem 1.2rem 1.2rem;
		background:
			repeating-linear-gradient(90deg, rgba(60, 35, 10, 0.16) 0 0.4rem, transparent 0.4rem 0.8rem),
			linear-gradient(180deg, #9a6330 0%, #7d4c22 60%, #633a18 100%);
		box-shadow:
			0 0.32rem 0 #8a5726,
			inset 0 0.2rem 0.35rem rgba(0, 0, 0, 0.22);
		color: inherit;
		font: inherit;
		cursor: pointer;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.gp-plot:disabled {
		cursor: default;
	}

	.gp-plot::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0.45rem;
		width: 1.2rem;
		height: 0.42rem;
		border-radius: 50%;
		background: rgba(50, 28, 8, 0.42);
		transform: translateX(-50%);
		pointer-events: none;
	}

	.gp-sprout {
		position: absolute;
		left: 50%;
		bottom: 0.5rem;
		width: 2.4rem;
		height: 2.6rem;
		transform: translateX(-50%);
		opacity: 0;
		pointer-events: none;
	}

	.gp-sprout-stem {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.32rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #9be59b, #6fc172);
	}

	.gp-sprout-leaf {
		position: absolute;
		bottom: 1.05rem;
		width: 1.1rem;
		height: 0.62rem;
		background: #8fe08f;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.25);
	}

	.gp-sprout-leaf-l {
		right: 50%;
		border-radius: 999px 0 999px 0;
		transform: rotate(18deg);
	}

	.gp-sprout-leaf-r {
		left: 50%;
		bottom: 1.35rem;
		border-radius: 0 999px 0 999px;
		background: #a8ec98;
		transform: rotate(-18deg);
	}

	.gp-plot.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.32),
			0 0.42rem 0.75rem rgba(80, 45, 15, 0.25);
		animation: hc-plot-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gp-plot.good .gp-sprout {
		opacity: 1;
		animation: hc-sprout-pop 520ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gp-plot.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: hc-wobble 420ms ease-in-out 1;
	}

	.gp-plot .hc-burst {
		top: 34%;
	}

	.gp-bloom-deco-1 {
		left: 0.7rem;
		bottom: 0.45rem;
	}

	.gp-bloom-deco-2 {
		right: 0.7rem;
		bottom: 0.45rem;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.hc-win-art {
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

	.hc-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.hc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hc-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.hc-win-stars span:nth-child(2) {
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
		grid-template-columns: repeat(8, minmax(0, 1fr));
		gap: 0.5rem;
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
		padding: 0.3rem;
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
		font-size: 0.58rem;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.cue-item figcaption .cue-shared {
		padding: 0.04rem 0.36rem;
		border-radius: 999px;
		background: #e8f3fd;
		border: 1px solid #b9d9ee;
		color: #3b6c88;
		font-size: 0.54rem;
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

		.hc-prompt {
			font-size: 1.32rem;
		}

		.hc-helper {
			font-size: 0.84rem;
		}

		.hc-stage {
			border-radius: 1.15rem;
		}

		.pp-stage {
			padding: 0.3rem 0.45rem 0.65rem;
		}

		.pp-bunny {
			top: 0.9rem;
			left: 0.55rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.pp-basket {
			top: 1.45rem;
			right: 0.7rem;
			width: 4.2rem;
			height: 3.5rem;
		}

		.pp-basket-handle {
			width: 2.2rem;
			height: 1.9rem;
			border-width: 0.26rem;
		}

		.pp-basket-cloth {
			top: 1.05rem;
			height: 0.7rem;
		}

		.pp-basket-body {
			top: 1.5rem;
		}

		.pp-basket-treat {
			width: 2.2rem;
			height: 2.2rem;
		}

		.pp-sun {
			top: 0.65rem;
			right: 26%;
			width: 2.4rem;
			height: 2.4rem;
		}

		.pp-cloud-1 {
			top: 1rem;
			left: 23%;
			width: 3.1rem;
			height: 0.9rem;
		}

		.pp-cloud-2 {
			top: 2.1rem;
			left: 43%;
			width: 2.3rem;
			height: 0.7rem;
		}

		.pp-butterfly-1 {
			top: 1.5rem;
			left: 43%;
		}

		.pp-butterfly-2 {
			top: 2.5rem;
			left: 62%;
		}

		.pp-grass {
			top: 4.3rem;
		}

		.pp-hill-1 {
			top: 2.3rem;
			height: 3.1rem;
		}

		.pp-hill-2 {
			top: 2rem;
			height: 3.4rem;
		}

		.pp-blanket {
			margin: 5.35rem 0.3rem 0;
			padding: 0.35rem 0.32rem 0.3rem;
			border-radius: 0.95rem;
		}

		.pp-plates {
			gap: 0.45rem;
		}

		.pp-option {
			min-height: 7.3rem;
			padding: 0.45rem 0.3rem 0.4rem;
			border-radius: 1.05rem;
		}

		.pp-plate-rim {
			inset: 0.28rem;
			border-radius: 0.8rem;
		}

		.pp-food {
			width: 4rem;
			height: 4rem;
		}

		.pp-label,
		.lb-label,
		.gp-label {
			font-size: 0.94rem;
			padding: 0.08rem 0.45rem;
		}

		.pp-flower-3 {
			top: 4.65rem;
			right: 34%;
		}

		.pp-flower,
		.gp-bloom-deco {
			width: 0.7rem;
			height: 0.7rem;
			box-shadow:
				0.36rem 0 0 -0.11rem #ffffff,
				-0.36rem 0 0 -0.11rem #ffffff,
				0 0.36rem 0 -0.11rem #ffffff,
				0 -0.36rem 0 -0.11rem #ffffff;
		}

		.lb-stage {
			padding: 0.4rem 0.45rem 0.65rem;
		}

		.lb-window {
			top: 0.45rem;
			right: 0.6rem;
			width: 4.2rem;
			height: 2.95rem;
		}

		.lb-top {
			height: 4rem;
		}

		.lb-bunny {
			top: 0.1rem;
			left: 0.65rem;
			width: 3.5rem;
			height: 3.5rem;
		}

		.lb-lamp {
			width: 2.2rem;
		}

		.lb-lamp-shade {
			width: 1.9rem;
			height: 0.95rem;
		}

		.lb-counter {
			padding: 0.45rem 0.4rem 0.55rem;
		}

		.lb-lunchbox {
			width: 8.4rem;
			height: 5.1rem;
			margin-bottom: 0.5rem;
		}

		.lb-box {
			height: 3.7rem;
		}

		.lb-comp {
			height: 2rem;
		}

		.lb-comp-1 {
			width: 2.35rem;
		}

		.lb-comp-2 {
			left: 3.05rem;
		}

		.lb-packed {
			width: 2.6rem;
			height: 2.6rem;
		}

		.lb-options {
			gap: 0.45rem;
		}

		.lb-option {
			min-height: 6.5rem;
			padding: 0.4rem 0.3rem 0.35rem;
			border-radius: 1rem;
		}

		.lb-option-art {
			width: 3.6rem;
			height: 3.6rem;
		}

		.gp-stage {
			padding: 0.3rem 0.45rem 0.7rem;
		}

		.gp-top {
			height: 5.05rem;
			padding: 0 0.15rem;
		}

		.gp-bunny {
			left: 0.15rem;
			width: 3.5rem;
			height: 3.5rem;
		}

		.gp-can {
			right: -1.25rem;
			width: 1.55rem;
			height: 1.15rem;
		}

		.gp-can-spout {
			left: -0.78rem;
			width: 1rem;
		}

		.gp-can-handle {
			right: -0.45rem;
			width: 0.9rem;
			height: 0.78rem;
		}

		.gp-chart {
			--stem: 0rem;
			width: 4.7rem;
			height: 4.7rem;
			margin-right: 0.3rem;
		}

		.gp-chart[data-growth='1'] {
			--stem: 0.95rem;
		}

		.gp-chart[data-growth='2'] {
			--stem: 1.75rem;
		}

		.gp-chart[data-growth='3'] {
			--stem: 2.35rem;
		}

		.gp-chart[data-growth='4'] {
			--stem: 2.6rem;
		}

		.gp-chart-plant {
			bottom: 0.85rem;
			height: 3.5rem;
		}

		.gp-chart-soil {
			width: 3.7rem;
			height: 0.95rem;
		}

		.gp-sun {
			top: 0.5rem;
			right: 1.15rem;
			width: 2.15rem;
			height: 2.15rem;
		}

		.gp-cloud {
			top: 1.2rem;
			left: 36%;
			width: 2.6rem;
			height: 0.78rem;
		}

		.gp-butterfly-1 {
			top: 2.4rem;
			left: 37%;
		}

		.gp-butterfly-2 {
			top: 1.2rem;
			left: 63%;
		}

		.gp-fence {
			top: 3.1rem;
			left: 0.3rem;
			right: 0.3rem;
			height: 1.85rem;
		}

		.gp-fence i {
			width: 0.48rem;
			height: 1.85rem;
		}

		.gp-fence::after {
			top: 1.15rem;
		}

		.gp-fence i:nth-child(n + 10) {
			display: none;
		}

		.gp-plots {
			gap: 0.45rem;
			margin-top: 0.15rem;
		}

		.gp-snack {
			padding: 0.3rem 0.3rem 0.25rem;
		}

		.gp-food {
			width: 3.35rem;
			height: 3.35rem;
		}

		.gp-plot {
			min-height: 4.4rem;
		}

		.gp-sprout {
			height: 2.3rem;
		}

		.hc-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.cue-grid {
			grid-template-columns: repeat(4, minmax(0, 1fr));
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
		.proto-shell :global(.idle-bob-btn),
		.pp-sun,
		.pp-cloud,
		.pp-butterfly,
		.pp-bunny.hop,
		.pp-basket.packed,
		.lb-sun,
		.lb-cloud,
		.lb-lamp,
		.lb-bunny.hop,
		.lb-lunchbox.good,
		.lb-lunchbox.wrong,
		.lb-picked-dot,
		.gp-sun,
		.gp-cloud,
		.gp-butterfly,
		.gp-bunny.hop,
		.gp-col.good .gp-food,
		.gp-chart .gp-leaf,
		.pp-option.good,
		.pp-option.wrong,
		.lb-option.good,
		.lb-option.wrong,
		.gp-plot.good,
		.gp-plot.wrong,
		.gp-sprout,
		.hc-burst,
		.hc-spark,
		.hc-win-cue :global(svg) {
			animation: none !important;
		}

		.hc-burst {
			display: none !important;
		}

		.pp-option.good,
		.pp-option.wrong,
		.lb-option.good,
		.lb-option.wrong,
		.gp-plot.good,
		.gp-plot.wrong,
		.pp-bunny.hop,
		.lb-bunny.hop,
		.gp-bunny.hop,
		.pp-basket.packed,
		.lb-lunchbox.good,
		.lb-lunchbox.wrong,
		.gp-col.good .gp-food {
			transform: none !important;
		}
	}
</style>
