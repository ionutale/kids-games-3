<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Heavy or light redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared WeightArt (10
	 * objects), ScaleArt, BunnyFace (face.happy), FruitArt (apple/watermelon win
	 * card) and Confetti:
	 *   A Bunny's balance meadow (bm-) — tap the object beside a balance scale; the scale tips.
	 *   B Seesaw park (sw-) — tap a seesaw seat; the plank tips toward the heavier side.
	 *   C Parcel sorting dock (pd-) — tap an object to pick it up, then tap the heavier/lighter crate.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_OBJECTS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey,
		type WeightDemoBoard
	} from '#lib/heavy-light-prototype.js';
	import {
		MAX_WEIGHT_LEVEL,
		WEIGHT_RANK,
		type WeightAsk,
		type WeightObjectId,
		type WeightSide
	} from '#lib/heavy-light.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import ScaleArt from '#lib/components/ScaleArt.svelte';
	import WeightArt from '#lib/components/WeightArt.svelte';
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
	const SIDES: WeightSide[] = ['left', 'right'];
	const CRATES: WeightAsk[] = ['heavy', 'light'];

	let iteration = $state<PrototypeMechanicKey>('A');
	let mounted = $state(false);
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/heavy-light', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<WeightSide | null>(null);
	let pickedCrate = $state<WeightAsk | null>(null);
	let wrongSide = $state<WeightSide | null>(null);
	let wrongCrate = $state<WeightAsk | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');

	const promptLead = $derived(
		current.ask === 'heavy' ? m.heavy_prompt_lead() : m.heavy_light_prompt_lead()
	);
	const promptWord = $derived(
		current.ask === 'heavy' ? m.heavy_prompt_word() : m.heavy_light_prompt_word()
	);
	const promptTail = $derived(
		current.ask === 'heavy' ? m.heavy_prompt_tail() : m.heavy_light_prompt_tail()
	);
	const promptText = $derived(`${promptLead}${promptWord}${promptTail}`);
	const seesawTilt = $derived(correct ? (current.heavySide === 'left' ? -9 : 9) : 0);
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
	);

	function labelFor(object: WeightObjectId): string {
		if (object === 'feather') return m.heavy_feather();
		if (object === 'balloon') return m.heavy_balloon();
		if (object === 'leaf') return m.heavy_leaf();
		if (object === 'cotton') return m.heavy_cotton();
		if (object === 'apple') return m.heavy_apple();
		if (object === 'book') return m.heavy_book();
		if (object === 'shoe') return m.heavy_shoe();
		if (object === 'rock') return m.heavy_rock();
		if (object === 'brick') return m.heavy_brick();
		return m.heavy_weight();
	}

	function crateWord(ask: WeightAsk): string {
		return ask === 'heavy' ? m.heavy_prompt_word() : m.heavy_light_prompt_word();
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
		pickedCrate = null;
		wrongSide = null;
		wrongCrate = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function resolveRight(side: WeightSide, crate: WeightAsk | null): void {
		picked = side;
		pickedCrate = crate;
		wrongSide = null;
		wrongCrate = null;
		feedback = 'correct';
		playSfx('correct');
		if (isReduced()) fillPip(board);
		else later(PIP_DELAY_MS, () => fillPip(board));
		later(ADVANCE_MS, () => {
			fillPip(board);
			feedback = null;
			picked = null;
			pickedCrate = null;
			wrongSide = null;
			wrongCrate = null;
			if (board + 1 >= DEMO_BOARDS.length) {
				done = true;
				playSfx('win');
			} else {
				board += 1;
			}
		});
	}

	function resolveWrong(side: WeightSide | null, crate: WeightAsk | null): void {
		picked = side;
		pickedCrate = crate;
		wrongSide = side !== null && side !== current.answer ? side : null;
		wrongCrate = crate !== null && crate !== current.ask ? crate : null;
		feedback = 'wrong';
		misses += 1;
		playSfx('wrong');
		later(WRONG_MS, () => {
			feedback = null;
			picked = null;
			pickedCrate = null;
			wrongSide = null;
			wrongCrate = null;
		});
	}

	/** A and B answer in one tap; C uses the first tap to pick an object. */
	function chooseSide(side: WeightSide): void {
		if (!alive || done || feedback !== null) return;
		if (iteration === 'C') {
			if (picked === side) return;
			picked = side;
			pickedCrate = null;
			playSfx('tap');
			return;
		}
		if (side === current.answer) resolveRight(side, null);
		else resolveWrong(side, null);
	}

	/** C second step: drop the picked object into one of the two labeled crates. */
	function chooseCrate(crate: WeightAsk): void {
		if (!alive || done || feedback !== null) return;
		if (iteration !== 'C' || picked === null) return;
		if (picked === current.answer && crate === current.ask) resolveRight(picked, crate);
		else resolveWrong(picked, crate);
	}

	// ── Variant on load + switcher ──────────────────────────────────────────
	onMount(() => {
		try {
			const requested = new URL(window.location.href).searchParams.get('variant');
			if (isPrototypeKey(requested) && requested !== iteration) {
				iteration = requested;
				start();
			}
		} catch {
			/* keep default variant A if the URL cannot be read */
		}
		mounted = true;
	});

	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			/* history unavailable */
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
	function boardSummary(b: WeightDemoBoard): string {
		return b.summary;
	}

	const statePanel = $derived.by(() => {
		let choice = '—';
		if (!done) {
			if (correct) {
				choice =
					iteration === 'C' ? `Picked ${picked} → ${pickedCrate} crate ✓` : `Picked ${picked} ✓`;
			} else if (wrongActive) {
				choice =
					iteration === 'C'
						? `Picked ${picked} → ${pickedCrate} crate ✗`
						: `Picked ${picked} · not ${current.ask}`;
			} else if (iteration === 'C' && picked !== null) {
				choice = `Picked ${picked} · now tap a crate`;
			}
		}
		return {
			mechanic: active.label,
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			round: done ? '—' : `${current.ask} · ${current.left} vs ${current.right}`,
			completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
			choice,
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

{#snippet sparks(extra: string)}
	<span class="hl-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="hl-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done hl-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="hl-win-art" aria-hidden="true">
			<span class="hl-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="hl-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="hl-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Heavy or light redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-ready={mounted ? 'yes' : 'no'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Heavy or light — mechanics</h1>
		<p>
			Learning goal: <strong>{m.heavy_desc()}</strong> Existing shape: two objects on a balance with
			a localized prompt <code>heavy_prompt_lead</code> + <code>heavy_prompt_word</code> +
			<code>heavy_prompt_tail</code> (or <code>heavy_light_prompt_*</code> for the light ask) (<strong
				class="proto-prompt"
			>
				“{promptText}”
			</strong>) and hint <code>heavy_hint</code>
			(<strong class="proto-hint">“{m.heavy_hint()}”</strong>). <code>WEIGHT_LEVELS</code> sets the
			<code>pool</code>, minimum rank gap <code>minGap</code> and <code>ask</code> (heavy at levels
			1–7, light at levels 8–10); <code>pickRounds</code> deals <code>WEIGHT_ROUNDS</code>
			({TOTAL_HONEY_PIPS}) unequal pairs, <code>correctSide</code> picks the heavier or lighter side
			using <code>WEIGHT_RANK</code>, and <code>MAX_WEIGHT_LEVEL</code> is {MAX_WEIGHT_LEVEL}. This
			round prototypes three genuinely different mechanics over the same four demo boards mirroring
			the level ladder (levels 1, 4, 7, 10) and validated against <code>WEIGHT_LEVELS</code>/seeded
			<code>pickRounds</code>/<code>correctSide</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Bunny's balance meadow</strong>
			— a sunny meadow with sky, sun, clouds, hills, grass, flowers, butterflies and the shared Bunny
			as helper; a big wooden balance scale stands over two tappable object tiles (the shared WeightArt
			objects with their localized <code>heavy_&#123;object&#125;</code> names). Tap the object that
			matches the question (<code>.bm-pick</code>): the chosen tile gets a honey ring, hops, 6
			sparks fly, Bunny hops and the scale tips toward the heavier side.
			<strong>B Seesaw park</strong>
			— a sunny playground with a wooden seesaw on a log pivot, a tree, bushes, a kite, clouds, butterflies
			and the shared Bunny as playmate. Tap the seesaw seat carrying the object you choose (<code>
				.sw-seat
			</code>): the plank tips so the heavier side sinks (the lighter side rises on a light ask),
			with the same honey ring, 6 sparks and Bunny hop. <strong>C Parcel sorting dock</strong>
			— Bunny's parcel dock with a window, a hanging lamp, a wooden bench and two wooden crates labeled
			with the localized <code>heavy_prompt_word</code> (“{m.heavy_prompt_word()}”) and
			<code>heavy_light_prompt_word</code> (“{m.heavy_light_prompt_word()}”). Tap an object on the
			bench (<code>.pd-pick</code>) to pick it up, then tap the matching crate (<code>
				.pd-crate
			</code>): the picked object rings honey, 6 sparks fly, the crate pops and shows the parcel,
			and Bunny hops. Every right answer gives localized <code>correctTap</code>
			“{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks, <code>playSfx('correct')</code>, a
			140 ms honey pip fill and a 1040 ms honey-pip hold (the hold pip waits empty, then fills, and
			the board advances when the hold ends); every wrong answer gives localized
			<code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock (no fail
			state, misses counted). The 4th-board win card shows <code>&lt;Confetti /&gt;</code> (skipped
			under reduced motion), <code>FruitArt</code> apple + watermelon in a dashed frame, 3 stars and
			Play again. Shared art only: <code>WeightArt</code>
			(10 objects), <code>ScaleArt</code>, <code>BunnyFace</code> (<code>face.happy</code>),
			<code>FruitArt</code> (apple + watermelon on the win card) and <code>Confetti</code> — existing
			shared components and art keys, no new art keys or messages in this mechanics round. Play all three,
			then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Heavy or light mechanics">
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
				<h2 class="proto-title">{m.heavy_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips hl-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip hl-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="hl-prompt">
					{promptLead}<strong class="hl-prompt-word">{promptWord}</strong>{promptTail}
				</p>
				<p class="hl-hint">{m.heavy_hint()}</p>
				<p class="hl-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Bunny's balance meadow ─────────────────────────────── -->
				<div
					class="hl-stage bm-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-ask={current.ask}
					data-answer={current.answer}
					data-left={current.left}
					data-right={current.right}
					data-heavy={current.heavySide}
					data-picked={picked ?? ''}
					data-crate={pickedCrate ?? ''}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="bm-scene" aria-hidden="true">
							<span class="bm-sun"></span>
							<span class="bm-cloud bm-cloud-1"></span>
							<span class="bm-cloud bm-cloud-2"></span>
							<span class="bm-hill bm-hill-1"></span>
							<span class="bm-hill bm-hill-2"></span>
							<span class="bm-grass"></span>
							<span class="bm-butterfly bm-butterfly-1"></span>
							<span class="bm-butterfly bm-butterfly-2"></span>
						</div>
						<div class="bm-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div
							class="bm-scale"
							class:tipped={correct}
							data-tip={correct ? current.heavySide : 'none'}
							aria-hidden="true"
						>
							<ScaleArt tip={correct ? current.heavySide : 'none'} />
						</div>
						<div class="bm-picks hl-choices" role="group" aria-label={promptText}>
							{#each SIDES as side, i (side)}
								{@const object = side === 'left' ? current.left : current.right}
								{@const chosen = correct && side === current.answer}
								<button
									type="button"
									class="bm-pick hl-choice"
									class:good={chosen}
									class:wrong={wrongActive && side === wrongSide}
									data-side={side}
									data-object={object}
									disabled={feedback !== null}
									aria-label={labelFor(object)}
									onclick={() => chooseSide(side)}
								>
									<span class="weight-thumb big hl-thumb" aria-hidden="true">
										<WeightArt {object} {i} />
									</span>
									<span class="hl-label">{labelFor(object)}</span>
									{#if chosen}
										{@render sparks('bm-burst')}
									{/if}
								</button>
							{/each}
						</div>
						<span class="bm-flower bm-flower-1" aria-hidden="true"></span>
						<span class="bm-flower bm-flower-2" aria-hidden="true"></span>
						<span class="bm-flower bm-flower-3" aria-hidden="true"></span>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Seesaw park ──────────────────────────────────────────── -->
				<div
					class="hl-stage sw-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-ask={current.ask}
					data-answer={current.answer}
					data-left={current.left}
					data-right={current.right}
					data-heavy={current.heavySide}
					data-picked={picked ?? ''}
					data-crate={pickedCrate ?? ''}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sw-scene" aria-hidden="true">
							<span class="sw-sun"></span>
							<span class="sw-cloud sw-cloud-1"></span>
							<span class="sw-cloud sw-cloud-2"></span>
							<span class="sw-kite"></span>
							<span class="sw-butterfly sw-butterfly-1"></span>
							<span class="sw-butterfly sw-butterfly-2"></span>
						</div>
						<div class="sw-tree" aria-hidden="true">
							<span class="sw-trunk"></span>
							<span class="sw-canopy sw-canopy-1"></span>
							<span class="sw-canopy sw-canopy-2"></span>
							<span class="sw-canopy sw-canopy-3"></span>
						</div>
						<span class="sw-bush sw-bush-1" aria-hidden="true"></span>
						<span class="sw-bush sw-bush-2" aria-hidden="true"></span>
						<div class="sw-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="sw-seesaw hl-choices" role="group" aria-label={promptText}>
							<span class="sw-ground" aria-hidden="true"></span>
							<span class="sw-shadow" aria-hidden="true"></span>
							<span class="sw-pivot" aria-hidden="true"></span>
							<div
								class="sw-plank"
								class:tipped={correct}
								data-tilt={seesawTilt}
								style={`--tilt:${seesawTilt}deg`}
							>
								{#each SIDES as side, i (side)}
									{@const object = side === 'left' ? current.left : current.right}
									{@const chosen = correct && side === current.answer}
									<button
										type="button"
										class="sw-seat hl-choice"
										class:good={chosen}
										class:wrong={wrongActive && side === wrongSide}
										data-side={side}
										data-object={object}
										disabled={feedback !== null}
										aria-label={labelFor(object)}
										onclick={() => chooseSide(side)}
									>
										<span class="weight-thumb big hl-thumb" aria-hidden="true">
											<WeightArt {object} {i} />
										</span>
										<span class="hl-label">{labelFor(object)}</span>
										{#if chosen}
											{@render sparks('sw-burst')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
						<span class="sw-flower sw-flower-1" aria-hidden="true"></span>
						<span class="sw-flower sw-flower-2" aria-hidden="true"></span>
					{/if}
				</div>
			{:else}
				<!-- ── C — Parcel sorting dock ──────────────────────────────────── -->
				<div
					class="hl-stage pd-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-ask={current.ask}
					data-answer={current.answer}
					data-left={current.left}
					data-right={current.right}
					data-heavy={current.heavySide}
					data-picked={picked ?? ''}
					data-crate={pickedCrate ?? ''}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="pd-scene" aria-hidden="true">
							<span class="pd-window">
								<span class="pd-sun"></span>
								<span class="pd-cloud"></span>
							</span>
							<span class="pd-lamp"></span>
							<span class="pd-shelf"></span>
							<span class="pd-box pd-box-1"></span>
							<span class="pd-box pd-box-2"></span>
							<span class="pd-floor"></span>
						</div>
						<div class="pd-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="pd-bench">
							<div class="pd-picks hl-choices" role="group" aria-label={promptText}>
								{#each SIDES as side, i (side)}
									{@const object = side === 'left' ? current.left : current.right}
									{@const chosen = correct && side === current.answer}
									{@const wrongPick = wrongActive && wrongSide === side}
									<button
										type="button"
										class="pd-pick hl-choice"
										class:picked={picked === side && !chosen && !wrongPick}
										class:good={chosen}
										class:wrong={wrongPick}
										data-side={side}
										data-object={object}
										disabled={feedback !== null}
										aria-label={labelFor(object)}
										onclick={() => chooseSide(side)}
									>
										<span class="weight-thumb hl-thumb" aria-hidden="true">
											<WeightArt {object} {i} />
										</span>
										<span class="hl-label">{labelFor(object)}</span>
										{#if chosen}
											{@render sparks('pd-burst')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
						<div
							class="pd-crates"
							role="group"
							aria-label={`${crateWord('heavy')} / ${crateWord('light')}`}
						>
							{#each CRATES as ask (ask)}
								{@const crateChosen = correct && pickedCrate === ask}
								{@const crateWrong = wrongActive && wrongCrate === ask}
								{@const crateReady = picked !== null && feedback === null}
								<button
									type="button"
									class="pd-crate pd-crate-{ask}"
									class:good={crateChosen}
									class:wrong={crateWrong}
									class:ready={crateReady}
									data-crate={ask}
									disabled={feedback !== null}
									onclick={() => chooseCrate(ask)}
								>
									<span class="pd-crate-body">
										<span class="pd-crate-tag">{crateWord(ask)}</span>
										<span class="pd-crate-drop" aria-hidden="true">
											{#if crateChosen}
												<span class="pd-crate-art">
													<WeightArt
														object={current.answer === 'left' ? current.left : current.right}
														i={0}
													/>
												</span>
											{/if}
										</span>
									</span>
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback hl-feedback"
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
					<dd data-state="mechanic">{statePanel.mechanic}</dd>
				</div>
				<div>
					<dt>Board</dt>
					<dd data-state="board">{statePanel.board}</dd>
				</div>
				<div>
					<dt>Round</dt>
					<dd data-state="round">{statePanel.round}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Heavy or light">
		<h2>
			Shared art reused
			<small>
				10 shared <code>WeightArt</code> objects fill the tray and every round;
				<code>ScaleArt</code>
				is the balance in A and the prompt icon, <code>BunnyFace</code> (<code>face.happy</code>) is
				the meadow helper, seesaw playmate and parcel clerk, <code>FruitArt</code> apple +
				watermelon are the win card and <code>Confetti</code> celebrates — no new art keys or messages
				in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_OBJECTS as object, index (object)}
				<figure class="cue-item" data-object={object} data-rank={WEIGHT_RANK[object]}>
					<span class="cue-art"><WeightArt {object} i={index} /></span>
					<figcaption>
						<code>heavy_{object}</code><small class="cue-shared">shared</small>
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

	.hl-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.hl-pips .hl-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.hl-pips .hl-pip.full {
		transform: scale(1.12);
	}

	.hl-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.hl-prompt-word {
		color: #b4651a;
	}

	.hl-hint {
		margin: 0.25rem auto 0;
		max-width: 34rem;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.hl-helper {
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

	.hl-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.hl-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared mechanics ──────────────────────────────────────────────────── */
	.hl-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.hl-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.hl-thumb {
		display: block;
		flex: none;
	}

	.hl-thumb :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hl-choice {
		position: relative;
		color: inherit;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.hl-choice:disabled {
		cursor: default;
	}

	.hl-label {
		display: inline-block;
		padding: 0.1rem 0.55rem;
		border-radius: 999px;
		border: 1.5px solid #eed9b4;
		background: #fff7e6;
		color: var(--ink);
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1.3;
		white-space: nowrap;
		pointer-events: none;
	}

	.bm-pick.good,
	.sw-seat.good,
	.pd-pick.good {
		z-index: 6;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: hl-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.bm-pick.wrong,
	.sw-seat.wrong,
	.pd-pick.wrong {
		z-index: 6;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: hl-wobble 420ms ease-in-out 1;
	}

	@keyframes hl-hop {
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

	@keyframes hl-wobble {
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

	.hl-burst {
		position: absolute;
		left: 50%;
		top: 44%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 8;
		pointer-events: none;
	}

	.hl-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: hl-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.hl-spark:nth-child(2n) {
		background: #ffd166;
	}

	.hl-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes hl-spark-fly {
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

	.hl-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.bm-bunny,
	.sw-bunny,
	.pd-bunny {
		position: absolute;
		z-index: 4;
	}

	.bm-bunny :global(svg),
	.sw-bunny :global(svg),
	.pd-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bm-bunny.hop,
	.sw-bunny.hop,
	.pd-bunny.hop {
		animation: hl-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes hl-bunny-hop {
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
	@keyframes hl-sun-pulse {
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

	@keyframes hl-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes hl-butterfly-flutter {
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

	@keyframes hl-kite-sway {
		0%,
		100% {
			transform: translate(0, 0) rotate(-7deg);
		}
		50% {
			transform: translate(0.25rem, -0.28rem) rotate(8deg);
		}
	}

	@keyframes hl-flower-sway {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(7deg);
		}
	}

	/* ── A — Bunny's balance meadow (bm-) ──────────────────────────────────── */
	.bm-stage {
		background: linear-gradient(
			180deg,
			#b9e0fb 0%,
			#dff1ff 22%,
			#d4ecff 38%,
			#9fd175 54%,
			#7fb85e 100%
		);
		padding: 0.4rem 0.55rem 0.8rem;
		min-height: 20.5rem;
	}

	.bm-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.bm-sun {
		position: absolute;
		top: 0.65rem;
		right: 24%;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: hl-sun-pulse 3.6s ease-in-out infinite;
	}

	.bm-cloud {
		position: absolute;
		width: 4.1rem;
		height: 1.12rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.3rem 0.35rem 0 -0.2rem #ffffff,
			-1.1rem 0.35rem 0 -0.3rem #ffffff;
		animation: hl-cloud-drift 11s ease-in-out infinite alternate;
	}

	.bm-cloud-1 {
		top: 1.1rem;
		left: 26%;
	}

	.bm-cloud-2 {
		top: 2.25rem;
		left: 48%;
		width: 2.9rem;
		height: 0.82rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.bm-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.bm-hill-1 {
		top: 5.7rem;
		left: -8%;
		width: 62%;
		height: 3.9rem;
		background: #b4dd8c;
	}

	.bm-hill-2 {
		top: 5.2rem;
		right: -10%;
		width: 68%;
		height: 4.3rem;
		background: #9fd175;
	}

	.bm-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 60%;
		bottom: 0;
		background: linear-gradient(#8fc46e, #79b25a);
	}

	.bm-butterfly,
	.sw-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: hl-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.bm-butterfly-1 {
		top: 1.5rem;
		left: 36%;
	}

	.bm-butterfly-2 {
		top: 3rem;
		left: 58%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.bm-butterfly::before,
	.bm-butterfly::after,
	.sw-butterfly::before,
	.sw-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.bm-butterfly::before,
	.sw-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.bm-butterfly::after,
	.sw-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.bm-bunny {
		top: 1rem;
		left: 1.15rem;
		width: 4.2rem;
		height: 4.2rem;
	}

	.bm-scale {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		padding-top: 0.35rem;
		filter: drop-shadow(0 0.35rem 0.45rem rgba(80, 55, 20, 0.22));
	}

	.bm-scale :global(svg) {
		display: block;
		width: min(100%, 14.5rem);
		height: auto;
	}

	.bm-picks {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: clamp(0.8rem, 6vw, 2.8rem);
		margin-top: 0.15rem;
		padding-bottom: 0.35rem;
	}

	.bm-pick {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.35rem;
		min-width: 7.4rem;
		min-height: 6.5rem;
		padding: 0.55rem 0.7rem 0.6rem;
		border-radius: 1.2rem;
		border: 2px solid #f0dcb8;
		background: linear-gradient(180deg, #fffdf7, #fff4dc);
		box-shadow:
			0 0.3rem 0 #d9b982,
			0 0.5rem 0.8rem rgba(80, 55, 20, 0.18);
	}

	.bm-pick:not(:disabled):hover {
		transform: translateY(-2px);
	}

	.bm-flower,
	.sw-flower {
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

	.bm-flower-1 {
		left: 0.65rem;
		bottom: 0.55rem;
		animation: hl-flower-sway 3.4s ease-in-out infinite;
	}

	.bm-flower-2 {
		right: 0.7rem;
		bottom: 0.55rem;
		animation: hl-flower-sway 3.4s ease-in-out infinite -1.3s;
	}

	.bm-flower-3 {
		top: 6.35rem;
		right: 13%;
		animation: hl-flower-sway 3.4s ease-in-out infinite -0.6s;
	}

	/* ── B — Seesaw park (sw-) ─────────────────────────────────────────────── */
	.sw-stage {
		background: linear-gradient(
			180deg,
			#b9e0fb 0%,
			#dff1ff 24%,
			#d9f0ff 42%,
			#a9d888 58%,
			#7fb85e 100%
		);
		padding: 0.4rem 0.55rem 0.75rem;
		min-height: 20.5rem;
	}

	.sw-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.sw-sun {
		position: absolute;
		top: 0.65rem;
		right: 1.4rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: hl-sun-pulse 3.6s ease-in-out infinite;
	}

	.sw-cloud {
		position: absolute;
		width: 3.8rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.2rem 0.32rem 0 -0.2rem #ffffff,
			-1rem 0.32rem 0 -0.3rem #ffffff;
		animation: hl-cloud-drift 11s ease-in-out infinite alternate;
	}

	.sw-cloud-1 {
		top: 1.05rem;
		left: 24%;
	}

	.sw-cloud-2 {
		top: 2.2rem;
		left: 46%;
		width: 2.7rem;
		height: 0.78rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.sw-kite {
		position: absolute;
		top: 1.1rem;
		left: 62%;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 0.2rem 0.2rem 0.5rem 0.5rem;
		background: linear-gradient(135deg, #f5a623 0 50%, #e4574f 50% 100%);
		border: 2px solid #fff7ec;
		box-shadow: 0 0.2rem 0.4rem rgba(80, 50, 20, 0.2);
		transform-origin: 50% 100%;
		animation: hl-kite-sway 3.2s ease-in-out infinite;
	}

	.sw-kite::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 100%;
		width: 2px;
		height: 1.5rem;
		background: #c58a4d;
		transform: translateX(-50%) rotate(12deg);
		transform-origin: top center;
	}

	.sw-butterfly-1 {
		top: 2.9rem;
		left: 33%;
	}

	.sw-butterfly-2 {
		top: 1.5rem;
		left: 49%;
		animation-delay: -1.2s;
		animation-duration: 3.3s;
	}

	.sw-ground {
		position: absolute;
		left: -0.55rem;
		right: -0.55rem;
		bottom: 0;
		height: 3.1rem;
		background: linear-gradient(#8fc46e, #79b25a);
		z-index: 1;
		pointer-events: none;
	}

	.sw-tree {
		position: absolute;
		right: 0.6rem;
		bottom: 2.4rem;
		width: 4.8rem;
		height: 6.2rem;
		z-index: 1;
		pointer-events: none;
	}

	.sw-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.8rem;
		height: 2.7rem;
		transform: translateX(-50%);
		border-radius: 0.3rem;
		background: linear-gradient(90deg, #b07436, #8a5726);
	}

	.sw-canopy {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #8fd07a, #5da85f 72%);
		box-shadow: inset 0 -0.2rem 0.3rem rgba(45, 90, 45, 0.25);
	}

	.sw-canopy-1 {
		left: 0.35rem;
		top: 0.9rem;
		width: 2.5rem;
		height: 2.4rem;
	}

	.sw-canopy-2 {
		right: 0.25rem;
		top: 0.65rem;
		width: 2.7rem;
		height: 2.6rem;
	}

	.sw-canopy-3 {
		left: 1.2rem;
		top: 0;
		width: 2.5rem;
		height: 2.3rem;
	}

	.sw-bush {
		position: absolute;
		bottom: 2.35rem;
		width: 4.4rem;
		height: 1.8rem;
		border-radius: 999px 999px 0.6rem 0.6rem;
		background: radial-gradient(circle at 35% 30%, #8fd07a, #64aa5c 75%);
		z-index: 1;
		pointer-events: none;
	}

	.sw-bush-1 {
		left: 0.4rem;
	}

	.sw-bush-2 {
		right: 5.6rem;
		width: 3.2rem;
		height: 1.4rem;
		background: radial-gradient(circle at 35% 30%, #9edb88, #6bb262 75%);
	}

	.sw-bunny {
		top: 0.8rem;
		left: 1rem;
		width: 3.9rem;
		height: 3.9rem;
	}

	.sw-seesaw {
		position: relative;
		z-index: 3;
		max-width: 32rem;
		height: 14.8rem;
		margin: 1.7rem auto 0;
	}

	.sw-seesaw .sw-ground {
		z-index: 0;
	}

	.sw-shadow {
		position: absolute;
		left: 50%;
		bottom: 2.65rem;
		width: 11rem;
		height: 1.1rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: rgba(45, 80, 35, 0.24);
		pointer-events: none;
	}

	.sw-pivot {
		position: absolute;
		left: 50%;
		bottom: 2.95rem;
		width: 2.7rem;
		height: 2.2rem;
		transform: translateX(-50%);
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		background: linear-gradient(90deg, #c58a4d, #9a6330);
		z-index: 2;
	}

	.sw-plank {
		position: absolute;
		left: 4%;
		right: 4%;
		bottom: 4.6rem;
		height: 1.5rem;
		border-radius: 0.75rem;
		background: linear-gradient(180deg, #e2b376, #b97c42);
		box-shadow:
			0 0.25rem 0 #8a5726,
			0 0.45rem 0.7rem rgba(80, 45, 15, 0.25);
		transform-origin: 50% 50%;
		transform: rotate(var(--tilt, 0deg));
		animation: sw-rock 3.2s ease-in-out infinite;
		transition: transform 340ms cubic-bezier(0.3, 1.4, 0.5, 1);
		z-index: 2;
	}

	.sw-plank.tipped {
		animation: none;
		transform: rotate(var(--tilt, 0deg));
	}

	@keyframes sw-rock {
		0%,
		100% {
			transform: rotate(-2.4deg);
		}
		50% {
			transform: rotate(2.4deg);
		}
	}

	.sw-seat {
		position: absolute;
		bottom: calc(100% - 0.3rem);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
		min-width: 7.2rem;
		min-height: 5.8rem;
		padding: 0.4rem 0.6rem 0.5rem;
		border-radius: 1.15rem;
		border: 2px solid #f0dcb8;
		background: linear-gradient(180deg, #fffdf7, #fff4dc);
		box-shadow:
			0 0.28rem 0 #d9b982,
			0 0.45rem 0.7rem rgba(80, 55, 20, 0.2);
		z-index: 3;
	}

	.sw-seat[data-side='left'] {
		left: -0.3rem;
	}

	.sw-seat[data-side='right'] {
		right: -0.3rem;
	}

	.sw-seat:not(:disabled):hover {
		transform: translateY(-2px);
	}

	.sw-seat::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 100%;
		width: 0.42rem;
		height: 1.15rem;
		transform: translateX(-50%);
		background: linear-gradient(90deg, #c58a4d, #9a6330);
		border-radius: 0 0 0.2rem 0.2rem;
		z-index: -1;
	}

	.sw-seat.good,
	.sw-seat.wrong {
		transform: none;
	}

	.sw-flower-1 {
		left: 1rem;
		bottom: 0.5rem;
		animation: hl-flower-sway 3.4s ease-in-out infinite;
	}

	.sw-flower-2 {
		right: 6.4rem;
		bottom: 0.55rem;
		animation: hl-flower-sway 3.4s ease-in-out infinite -1.2s;
	}

	/* ── C — Parcel sorting dock (pd-) ─────────────────────────────────────── */
	.pd-stage {
		background: linear-gradient(180deg, #fdf2dc 0%, #f8e6c8 44%, #edcf9f 62%, #dcb27a 100%);
		padding: 0.4rem 0.55rem 0.8rem;
		min-height: 21rem;
	}

	.pd-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.pd-window {
		position: absolute;
		top: 0.75rem;
		right: 0.95rem;
		width: 4.2rem;
		height: 3.3rem;
		border-radius: 0.6rem;
		border: 0.3rem solid #b07436;
		background: linear-gradient(180deg, #b9e0fb, #e3f3ff 70%, #cfe8c0 100%);
		box-shadow: inset 0 0.1rem 0.3rem rgba(80, 60, 30, 0.18);
		overflow: hidden;
	}

	.pd-sun {
		position: absolute;
		top: 0.35rem;
		right: 0.45rem;
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		animation: hl-sun-pulse 3.6s ease-in-out infinite;
	}

	.pd-cloud {
		position: absolute;
		top: 1.35rem;
		left: 0.3rem;
		width: 1.7rem;
		height: 0.55rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0.5rem 0.15rem 0 -0.1rem #ffffff;
		animation: hl-cloud-drift 9s ease-in-out infinite alternate;
	}

	.pd-lamp {
		position: absolute;
		top: 0;
		left: 44%;
		width: 0.16rem;
		height: 1.25rem;
		background: #8a6a48;
		transform-origin: 50% 0;
		animation: pd-lamp-sway 3.6s ease-in-out infinite;
	}

	.pd-lamp::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 100%;
		width: 2.1rem;
		height: 1.1rem;
		transform: translateX(-50%);
		border-radius: 999px 999px 0.5rem 0.5rem;
		background: linear-gradient(180deg, #f5a623, #e08a1f);
		box-shadow: 0 0.35rem 0.6rem rgba(245, 166, 35, 0.35);
	}

	@keyframes pd-lamp-sway {
		0%,
		100% {
			transform: rotate(-3deg);
		}
		50% {
			transform: rotate(3.5deg);
		}
	}

	.pd-shelf {
		position: absolute;
		top: 2.35rem;
		left: 1.1rem;
		width: 9.5rem;
		height: 0.42rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #cf9552, #a86d34);
		box-shadow: 0 0.14rem 0.25rem rgba(80, 45, 15, 0.25);
	}

	.pd-box {
		position: absolute;
		top: 1.45rem;
		height: 0.9rem;
		border-radius: 0.18rem;
		border: 1.5px solid #b07436;
		background: repeating-linear-gradient(0deg, #e2b376 0 0.3rem, #c9914f 0.3rem 0.42rem);
	}

	.pd-box-1 {
		left: 1.45rem;
		width: 1.5rem;
	}

	.pd-box-2 {
		left: 3.2rem;
		top: 1.2rem;
		width: 2.1rem;
		height: 1.15rem;
		background: repeating-linear-gradient(0deg, #f5d6a8 0 0.3rem, #dcae70 0.3rem 0.42rem);
	}

	.pd-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.7rem;
		background: linear-gradient(180deg, #d5a466 0%, #b97c42 30%, #a56a34 100%);
	}

	.pd-bunny {
		top: 0.85rem;
		left: 1.05rem;
		width: 3.9rem;
		height: 3.9rem;
	}

	.pd-bench {
		position: relative;
		z-index: 3;
		max-width: 32rem;
		margin: 3.4rem auto 0;
		padding: 0.5rem 0.6rem 0.55rem;
		border-radius: 0.9rem 0.9rem 1rem 1rem;
		background: linear-gradient(180deg, #d9a363, #b97c42 42%, #a56a34 100%);
		box-shadow:
			0 0.38rem 0 #8a5726,
			0 0.6rem 0.85rem rgba(80, 45, 15, 0.24);
	}

	.pd-bench::after {
		content: '';
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		bottom: 0.26rem;
		height: 0.36rem;
		border-radius: 999px;
		background: rgba(90, 52, 20, 0.28);
	}

	.pd-picks {
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: clamp(0.7rem, 5vw, 2.2rem);
	}

	.pd-pick {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		min-width: 7rem;
		min-height: 6rem;
		padding: 0.45rem 0.6rem 0.5rem;
		border-radius: 1rem;
		border: 2px solid #f0dcb8;
		background: linear-gradient(180deg, #fffdf7, #fff4dc);
		box-shadow:
			0 0.26rem 0 #d9b982,
			0 0.42rem 0.65rem rgba(80, 55, 20, 0.2);
	}

	.pd-pick .hl-thumb {
		width: 4rem;
		height: 4rem;
		border-radius: 0.9rem;
	}

	.pd-pick .hl-thumb :global(svg) {
		width: 3rem;
	}

	.pd-pick:not(:disabled):hover {
		transform: translateY(-2px);
	}

	.pd-pick.picked {
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.55),
			0 0.45rem 0.7rem rgba(140, 90, 20, 0.2);
		transform: translateY(-0.28rem);
	}

	.pd-crates {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: clamp(0.8rem, 7vw, 2.6rem);
		margin: 0.95rem auto 0.2rem;
		max-width: 30rem;
	}

	.pd-crate {
		display: flex;
		align-items: flex-end;
		justify-content: center;
		padding: 0;
		border: none;
		background: transparent;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition: transform 180ms ease;
		min-width: 7.2rem;
		min-height: 4.6rem;
	}

	.pd-crate:disabled {
		cursor: default;
	}

	.pd-crate-body {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.28rem;
		border-radius: 0.55rem 0.55rem 0.85rem 0.85rem;
		border: 2px solid #b07436;
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.24) 0 3px, transparent 3px 9px),
			linear-gradient(180deg, #e8b97b 0%, #cf9552 48%, #b07436 100%);
		box-shadow:
			inset 0 0.18rem 0.3rem rgba(255, 244, 225, 0.55),
			0 0.28rem 0 #7c4c20,
			0 0.45rem 0.7rem rgba(80, 45, 15, 0.24);
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.pd-crate-heavy .pd-crate-body {
		width: 9.4rem;
		height: 6rem;
	}

	.pd-crate-light .pd-crate-body {
		width: 7.4rem;
		height: 4.9rem;
	}

	.pd-crate-heavy {
		min-width: 9.4rem;
		min-height: 6rem;
	}

	.pd-crate-light {
		min-width: 7.4rem;
		min-height: 4.9rem;
	}

	.pd-crate-tag {
		display: inline-block;
		padding: 0.08rem 0.5rem;
		border-radius: 0.5rem;
		border: 1.5px solid #e2c492;
		background: #fff7e6;
		color: #6b4520;
		font-size: 0.92rem;
		font-weight: 800;
		line-height: 1.3;
		white-space: nowrap;
		pointer-events: none;
	}

	.pd-crate-drop {
		display: grid;
		place-items: center;
		width: 2.7rem;
		height: 2.1rem;
		border-radius: 0.5rem;
		border: 2px dashed rgba(255, 247, 230, 0.72);
		background: rgba(90, 52, 20, 0.14);
		pointer-events: none;
		transition:
			background 180ms ease,
			border-color 180ms ease;
	}

	.pd-crate-light .pd-crate-drop {
		width: 2.2rem;
		height: 1.8rem;
	}

	.pd-crate-art {
		display: block;
		width: 1.9rem;
		height: 1.9rem;
	}

	.pd-crate-light .pd-crate-art {
		width: 1.5rem;
		height: 1.5rem;
	}

	.pd-crate-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pd-crate:not(:disabled):hover .pd-crate-body {
		border-color: #f0b34a;
	}

	.pd-crate.ready .pd-crate-body {
		border-color: #f5a623;
		box-shadow:
			inset 0 0.18rem 0.3rem rgba(255, 244, 225, 0.55),
			0 0 0 0.2rem rgba(245, 166, 35, 0.42),
			0 0.28rem 0 #7c4c20,
			0 0.45rem 0.7rem rgba(80, 45, 15, 0.24);
	}

	.pd-crate.ready .pd-crate-drop {
		border-color: #f5a623;
		background: rgba(245, 166, 35, 0.22);
		animation: pd-ready-pulse 1.5s ease-in-out infinite;
	}

	@keyframes pd-ready-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.06);
		}
	}

	.pd-crate.good .pd-crate-body {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.45rem 0.85rem rgba(140, 90, 20, 0.26);
		animation: pd-crate-pop 620ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pd-crate.good .pd-crate-drop {
		border-style: solid;
		border-color: #f5a623;
		background: #fff6e2;
	}

	.pd-crate.wrong .pd-crate-body {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
	}

	.pd-crate.wrong {
		animation: hl-wobble 420ms ease-in-out 1;
	}

	@keyframes pd-crate-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.45rem) scale(1.06) rotate(-2deg);
		}
		75% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.1rem) scale(1.02);
		}
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.hl-win-art {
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

	.hl-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.hl-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hl-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.hl-win-stars span:nth-child(2) {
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

		.hl-prompt {
			font-size: 1.32rem;
		}

		.hl-helper {
			font-size: 0.84rem;
		}

		.hl-stage {
			border-radius: 1.15rem;
		}

		.hl-label {
			font-size: 0.74rem;
			padding: 0.08rem 0.42rem;
		}

		.hl-thumb :global(svg) {
			width: 3.2rem;
		}

		/* A mobile */
		.bm-stage {
			min-height: 18.2rem;
			padding: 0.3rem 0.45rem 0.7rem;
		}

		.bm-bunny {
			top: 0.85rem;
			left: 0.55rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.bm-sun {
			top: 0.65rem;
			right: 25%;
			width: 2.3rem;
			height: 2.3rem;
		}

		.bm-cloud-1 {
			top: 1rem;
			left: 23%;
			width: 3rem;
			height: 0.88rem;
		}

		.bm-cloud-2 {
			top: 2rem;
			left: 42%;
			width: 2.2rem;
			height: 0.66rem;
		}

		.bm-butterfly-1 {
			top: 1.5rem;
			left: 43%;
		}

		.bm-butterfly-2 {
			top: 2.5rem;
			left: 61%;
		}

		.bm-hill-1 {
			top: 4.8rem;
			height: 3rem;
		}

		.bm-hill-2 {
			top: 4.4rem;
			height: 3.4rem;
		}

		.bm-scale {
			padding-top: 0.55rem;
		}

		.bm-scale :global(svg) {
			width: 12.4rem;
		}

		.bm-picks {
			gap: 0.7rem;
			margin-top: 0.1rem;
		}

		.bm-pick {
			min-width: 6.4rem;
			min-height: 5.8rem;
			gap: 0.25rem;
			padding: 0.45rem 0.45rem 0.5rem;
			border-radius: 1rem;
		}

		.bm-flower-3 {
			top: 5.4rem;
			right: 12%;
		}

		.bm-flower,
		.sw-flower {
			width: 0.7rem;
			height: 0.7rem;
			box-shadow:
				0.36rem 0 0 -0.11rem #ffffff,
				-0.36rem 0 0 -0.11rem #ffffff,
				0 0.36rem 0 -0.11rem #ffffff,
				0 -0.36rem 0 -0.11rem #ffffff;
		}

		.bm-flower-1 {
			left: 0.5rem;
			bottom: 0.45rem;
		}

		.bm-flower-2 {
			right: 0.5rem;
			bottom: 0.45rem;
		}

		/* B mobile */
		.sw-stage {
			min-height: 18.6rem;
			padding: 0.3rem 0.45rem 0.65rem;
		}

		.sw-sun {
			top: 0.6rem;
			right: 1rem;
			width: 2.1rem;
			height: 2.1rem;
		}

		.sw-cloud-1 {
			top: 0.95rem;
			left: 25%;
			width: 2.9rem;
			height: 0.85rem;
		}

		.sw-cloud-2 {
			top: 2rem;
			left: 45%;
			width: 2.1rem;
			height: 0.65rem;
		}

		.sw-kite {
			top: 1rem;
			left: 61%;
			width: 1.15rem;
			height: 1.15rem;
		}

		.sw-butterfly-1 {
			top: 2.7rem;
			left: 36%;
		}

		.sw-butterfly-2 {
			top: 1.4rem;
			left: 52%;
		}

		.sw-bunny {
			top: 0.75rem;
			left: 0.55rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.sw-tree {
			right: 0.25rem;
			bottom: 2.2rem;
			width: 3.9rem;
			height: 5.1rem;
		}

		.sw-canopy-1 {
			left: 0.25rem;
			top: 0.75rem;
			width: 2rem;
			height: 1.9rem;
		}

		.sw-canopy-2 {
			right: 0.15rem;
			top: 0.5rem;
			width: 2.2rem;
			height: 2.1rem;
		}

		.sw-canopy-3 {
			left: 1rem;
			top: 0;
			width: 2rem;
			height: 1.9rem;
		}

		.sw-trunk {
			width: 0.65rem;
			height: 2.2rem;
		}

		.sw-bush-1 {
			left: 0.25rem;
			bottom: 2.15rem;
			width: 3.4rem;
			height: 1.4rem;
		}

		.sw-bush-2 {
			right: 4.4rem;
			bottom: 2.15rem;
			width: 2.6rem;
			height: 1.15rem;
		}

		.sw-seesaw {
			height: 13.2rem;
			margin-top: 1.25rem;
		}

		.sw-pivot {
			bottom: 2.65rem;
			width: 2.2rem;
			height: 1.85rem;
		}

		.sw-plank {
			bottom: 4.15rem;
			height: 1.35rem;
		}

		.sw-shadow {
			bottom: 2.35rem;
			width: 9rem;
		}

		.sw-seat {
			min-width: 6.1rem;
			min-height: 5.2rem;
			gap: 0.2rem;
			padding: 0.32rem 0.4rem 0.42rem;
			border-radius: 1rem;
		}

		.sw-seat[data-side='left'] {
			left: -0.15rem;
		}

		.sw-seat[data-side='right'] {
			right: -0.15rem;
		}

		.sw-seat::after {
			height: 0.9rem;
		}

		.sw-flower-1 {
			left: 0.5rem;
			bottom: 0.45rem;
		}

		.sw-flower-2 {
			right: 4.9rem;
			bottom: 0.45rem;
		}

		/* C mobile */
		.pd-stage {
			min-height: 18.8rem;
			padding: 0.3rem 0.45rem 0.7rem;
		}

		.pd-window {
			top: 0.6rem;
			right: 0.65rem;
			width: 3.4rem;
			height: 2.7rem;
			border-width: 0.24rem;
		}

		.pd-sun {
			width: 1.05rem;
			height: 1.05rem;
			top: 0.3rem;
			right: 0.35rem;
		}

		.pd-cloud {
			top: 1.1rem;
			width: 1.35rem;
			height: 0.45rem;
		}

		.pd-lamp {
			left: 45%;
			height: 1rem;
		}

		.pd-lamp::after {
			width: 1.7rem;
			height: 0.9rem;
		}

		.pd-shelf {
			top: 2rem;
			left: 0.8rem;
			width: 7.2rem;
			height: 0.36rem;
		}

		.pd-box {
			top: 1.25rem;
			height: 0.75rem;
		}

		.pd-box-1 {
			left: 1.1rem;
			width: 1.2rem;
		}

		.pd-box-2 {
			left: 2.55rem;
			top: 1.02rem;
			width: 1.65rem;
			height: 0.98rem;
		}

		.pd-bunny {
			top: 0.75rem;
			left: 0.3rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.pd-floor {
			height: 2.35rem;
		}

		.pd-bench {
			margin-top: 3rem;
			padding: 0.4rem 0.4rem 0.5rem;
		}

		.pd-picks {
			gap: 0.55rem;
		}

		.pd-pick {
			min-width: 6rem;
			min-height: 5.4rem;
			gap: 0.22rem;
			padding: 0.35rem 0.4rem 0.42rem;
		}

		.pd-pick .hl-thumb {
			width: 3.4rem;
			height: 3.4rem;
		}

		.pd-pick .hl-thumb :global(svg) {
			width: 2.5rem;
		}

		.pd-crates {
			margin-top: 0.8rem;
			gap: 0.9rem;
		}

		.pd-crate-heavy {
			min-width: 8.6rem;
			min-height: 5.4rem;
		}

		.pd-crate-heavy .pd-crate-body {
			width: 8.6rem;
			height: 5.4rem;
			gap: 0.2rem;
		}

		.pd-crate-light {
			min-width: 6.6rem;
			min-height: 4.5rem;
		}

		.pd-crate-light .pd-crate-body {
			width: 6.6rem;
			height: 4.5rem;
			gap: 0.18rem;
		}

		.pd-crate-tag {
			font-size: 0.8rem;
			padding: 0.06rem 0.42rem;
		}

		.pd-crate-drop {
			width: 2.3rem;
			height: 1.8rem;
		}

		.pd-crate-light .pd-crate-drop {
			width: 1.9rem;
			height: 1.55rem;
		}

		.pd-crate-art {
			width: 1.6rem;
			height: 1.6rem;
		}

		.pd-crate-light .pd-crate-art {
			width: 1.25rem;
			height: 1.25rem;
		}

		.hl-win-cue {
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
		.proto-shell :global(.scale-art .beam),
		.proto-shell :global(.scale-art .pan),
		.bm-sun,
		.bm-cloud,
		.bm-butterfly,
		.bm-flower,
		.bm-bunny.hop,
		.sw-sun,
		.sw-cloud,
		.sw-kite,
		.sw-butterfly,
		.sw-flower,
		.sw-plank,
		.sw-plank.tipped,
		.sw-bunny.hop,
		.pd-sun,
		.pd-cloud,
		.pd-lamp,
		.pd-bunny.hop,
		.pd-crate.ready .pd-crate-drop,
		.pd-crate.good .pd-crate-body,
		.pd-crate.wrong,
		.bm-pick.good,
		.bm-pick.wrong,
		.sw-seat.good,
		.sw-seat.wrong,
		.pd-pick.good,
		.pd-pick.wrong,
		.hl-burst,
		.hl-spark,
		.hl-win-art,
		.hl-win-cue :global(svg) {
			animation: none !important;
		}

		.hl-burst {
			display: none !important;
		}

		.bm-pick.good,
		.bm-pick.wrong,
		.sw-seat.good,
		.sw-seat.wrong,
		.pd-pick.good,
		.pd-pick.wrong,
		.bm-bunny.hop,
		.sw-bunny.hop,
		.pd-bunny.hop {
			transform: none !important;
		}
	}
</style>
