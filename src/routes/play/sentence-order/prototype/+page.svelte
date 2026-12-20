<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Sentence order redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards
	 * (mirroring SENTENCE_ORDER_LEVELS levels 1, 4, 7 and 10):
	 *   A Storybook table (st-) — cozy sunny tabletop; three picture cards on a
	 *     wooden storyboard are the tap targets; order medals pop 1 → 2 → 3.
	 *   B Story train (str-) — sunny station with three picture wagons in the
	 *     shuffled display order; order pennants pop 1 → 2 → 3 and the train
	 *     chugs one wheel-turn.
	 *   C Photo line (pl-) — sunny garden clothesline with three pegged
	 *     polaroids; order medals pop 1 → 2 → 3 above the photos.
	 * Existing SentenceOrderArt pictures are the card art; shared art only:
	 * BunnyFace happy + FruitArt (apple + watermelon win art). No new messages
	 * or art keys. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey,
		type SentenceOrderDemoBoard
	} from '#lib/sentence-order-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import SentenceOrderArt from '#lib/components/SentenceOrderArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 110;
	const WRONG_MS = 900;
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	const HELPER: Record<
		PrototypeMechanicKey,
		{
			idle: (board: SentenceOrderDemoBoard) => string;
			good: (board: SentenceOrderDemoBoard) => string;
			wrong: (board: SentenceOrderDemoBoard) => string;
		}
	> = {
		A: {
			idle: (b) => `Tap the picture card that shows the ${b.ask} part of the ${b.story} story.`,
			good: (b) =>
				`Yes! Step ${b.answer + 1} shows the ${b.ask} part — the storybook is in order 1 → 2 → 3!`,
			wrong: (b) =>
				`Oops! That picture is not the ${b.ask} part. Read the story again and try another card!`
		},
		B: {
			idle: (b) => `Tap the wagon that shows the ${b.ask} part of the ${b.story} story.`,
			good: (b) =>
				`All aboard! Step ${b.answer + 1} shows the ${b.ask} part — the story train is in order 1 → 2 → 3!`,
			wrong: (b) =>
				`Oops! That wagon is not the ${b.ask} part. Check the story again and try another wagon!`
		},
		C: {
			idle: (b) => `Tap the polaroid that shows the ${b.ask} part of the ${b.story} story.`,
			good: (b) =>
				`Say cheese! Step ${b.answer + 1} shows the ${b.ask} part — the photo story is in order 1 → 2 → 3!`,
			wrong: (b) =>
				`Oops! That polaroid is not the ${b.ask} part. Look at the story again and try another photo!`
		}
	};

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/sentence-order', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let right = $state<number | null>(null);
	let wrong = $state<number | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(
		current.ask === 'first'
			? m.sentord_ask_first()
			: current.ask === 'next'
				? m.sentord_ask_next()
				: m.sentord_ask_last()
	);
	const hintText = $derived(m.sentord_hint());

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
		right = null;
		wrong = null;
		misses = 0;
	}

	/** Tap a card; `step` is its story step index (0 = first, 1 = next, 2 = last). */
	function attempt(step: number): void {
		if (!alive || done || feedback !== null) return;
		if (step === current.answer) {
			wrong = null;
			right = step;
			feedback = 'correct';
			// Hold pip: stays empty briefly (instant under reduced motion), then fills.
			later(isReduced() ? 0 : PIP_DELAY_MS, () => {
				pips = pips.map((on, index) => (index === board ? true : on));
			});
			later(ADVANCE_MS, () => {
				pips = pips.map((on, index) => (index === board ? true : on));
				feedback = null;
				right = null;
				wrong = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
				} else {
					board += 1;
				}
			});
		} else {
			right = null;
			wrong = step;
			feedback = 'wrong';
			misses += 1;
			later(WRONG_MS, () => {
				feedback = null;
				wrong = null;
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
		const index = MECHANIC_ORDER.indexOf(iteration);
		const next = MECHANIC_ORDER[(index + delta + MECHANIC_ORDER.length) % MECHANIC_ORDER.length];
		goVariant(next);
	}

	function onSwitcherKey(event: KeyboardEvent): void {
		if (!SHOW_SWITCHER) return;
		if (event.metaKey || event.ctrlKey || event.altKey) return;
		const target = event.target as HTMLElement | null;
		if (
			target &&
			(target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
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
	const helperText = $derived.by(() => {
		const copy = HELPER[iteration];
		if (correct) return copy.good(current);
		if (wrongActive) return copy.wrong(current);
		return copy.idle(current);
	});

	const statePanel = $derived.by(() => ({
		board: done ? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}` : `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		equation: done ? '—' : `${current.story} · ${current.ask}`,
		progressLabel: 'Ordered',
		progress: done || correct ? '1 / 1' : '0 / 1',
		choice:
			right !== null
				? `Picked step ${right + 1} ✓`
				: wrong !== null
					? `Picked step ${wrong + 1} · not ${current.ask}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="so-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="so-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done so-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="so-win-art" aria-hidden="true">
			<span class="so-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="so-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="so-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Sentence order redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Sentence order — mechanics</h1>
		<p>
			Learning goal: <strong>{m.sentord_desc()}</strong> Existing game: three shuffled picture
			cards from the shared <code>SentenceOrderArt</code> (stories <code>wash</code>,
			<code>plant</code>, <code>snack</code>) and a localized prompt from the round's
			<code>ask</code> — <code>sentord_ask_first</code>
			(<strong class="proto-prompt" data-prompt="first">“{m.sentord_ask_first()}”</strong>),
			<code>sentord_ask_next</code>
			(<strong class="proto-prompt" data-prompt="next">“{m.sentord_ask_next()}”</strong>),
			<code>sentord_ask_last</code>
			(<strong class="proto-prompt" data-prompt="last">“{m.sentord_ask_last()}”</strong>) — with
			<code>sentord_hint</code>
			(<strong class="proto-hint">“{m.sentord_hint()}”</strong>). <code>sentence-order.ts</code> sets
			<code>SENTENCE_ORDER_LEVELS</code> (stories + asks per level) and <code>pickRounds</code> picks 3
			rounds per level; the right card is the one whose story step matches the asked slot
			(<code>first</code> = step 0, <code>next</code> = step 1, <code>last</code> = step 2). This
			round prototypes three genuinely different mechanics over the same four demo boards mirroring
			the level ladder (levels 1, 4, 7, 10) and validated against
			<code>SENTENCE_ORDER_LEVELS</code>/<code>pickRounds</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}Board {b.id} Level {b.level} /
				{b.story} / {b.ask} / answer step {b.answer + 1} / display [{b.display.join(', ')}] /
				options {b.options.join(', ')}{/each}.
			<strong>A Storybook table</strong>
			— a cozy sunny tabletop with arched window, swaying plant, stacked books and the shared bunny
			reader; three picture cards rest on a wooden storyboard and are the tap targets themselves.
			Tap the card whose story step is first, next or last: the tapped card greens with a ring, honey
			story-order medals 1 → 2 → 3 pop over all three cards in temporal order, 6 sparks fly and Bunny
			hops. <strong>B Story train</strong>
			— a sunny station with sign, sun, clouds, hills, picket fence, platform and the bunny
			stationmaster in a cap; an engine pulls three picture wagons laid out in the shuffled
			<code>display</code> order. Tap the right wagon: it glows green, order pennants 1 → 2 → 3 pop
			above the wagons in temporal order, the engine and wheels chug one turn with puffs, 6 sparks
			fly and Bunny hops. <strong>C Photo line</strong>
			— a sunny garden with a sagging clothesline between two wooden posts, bushes and swaying
			flowers; three pegged polaroid photos hang in <code>display</code> order and the bunny
			photographer (beret and camera) watches. Tap the right polaroid: it straightens green with a
			ring, honey story-order medals 1 → 2 → 3 pop above the photos in temporal order, 6 sparks fly
			and Bunny hops. Every right answer gives localized <code>correctTap</code> “Yes!”, 6 sparks, a
			1040 ms honey-pip hold (the hold pip stays empty briefly, then fills; the board advances when
			the hold ends) and the numbered honey story-order medals; every wrong answer gives localized
			<code>tryAgain</code> “Try again!” with a coral wobble and a 900 ms lock on the cards (no fail
			state, misses counted). The 4th-board win shows Confetti, realistic apple + watermelon in a
			dashed wooden frame, 3 stars and Play again. Shared art only: the existing
			<code>SentenceOrderArt</code> pictures, the shared bunny <code>face.happy</code> and the shared
			realistic <code>fruit.*</code> stickers — no new art keys or messages in this mechanics round.
			Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Sentence order mechanics">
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
				<h2 class="proto-title">{m.sentord_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="so-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="so-pip" class:full={on}></span>
					{/each}
				</div>
				<p class="so-prompt" data-ask={current.ask}>{promptText}</p>
				<p class="so-hint">{hintText}</p>
				<p class="so-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
				<p class="feedback so-feedback" class:good={correct} class:retry={wrongActive} aria-live="polite">
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Storybook table ───────────────────────────────────── -->
				<div
					class="so-stage st-stage"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-story={current.story}
					data-ask={current.ask}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="st-scene" aria-hidden="true">
							<span class="st-table"></span>
							<span class="st-window">
								<i class="st-window-sky"></i>
								<i class="st-window-sun"></i>
								<i class="st-window-cloud c1"></i>
								<i class="st-window-cloud c2"></i>
								<i class="st-window-hill"></i>
								<i class="st-window-bar v"></i>
								<i class="st-window-bar h"></i>
							</span>
							<span class="st-plant">
								<i class="st-pot"></i>
								<i class="st-leaf l1"></i>
								<i class="st-leaf l2"></i>
								<i class="st-leaf l3"></i>
							</span>
							<span class="st-books"><i class="b1"></i><i class="b2"></i><i class="b3"></i></span>
						</div>
						<div class="st-room">
							<div class="st-bunny" class:hop={correct} aria-hidden="true">
								<span class="st-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
								<span class="st-book"><i></i></span>
							</div>
						</div>
						<div class="st-board">
							<div class="st-cards" role="group" aria-label={promptText}>
								{#each current.display as step, i (`${board}-${i}`)}
									{@const good = correct && step === current.answer}
									{@const bad = wrongActive && step === wrong}
									<div class="st-slot">
										{#if correct}
											<span
												class="so-medal st-medal"
												data-medal={step + 1}
												data-step={step}
												style={`--order:${step};`}
												aria-hidden="true">{step + 1}</span
											>
										{/if}
										<button
											type="button"
											class="st-card so-card"
											class:good
											class:wrong={bad}
											data-step={step}
											data-pos={i}
											disabled={feedback !== null}
											aria-label={`Story picture showing step ${step + 1}`}
											onclick={() => attempt(step)}
										>
											<span class="st-card-art">
												<SentenceOrderArt story={current.story} {step} i={i} />
											</span>
										</button>
										{#if good}
											{@render sparks('st-burst')}
										{/if}
									</div>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Story train ───────────────────────────────────────── -->
				<div
					class="so-stage str-stage"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-story={current.story}
					data-ask={current.ask}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="str-scene" aria-hidden="true">
							<span class="str-sun"></span>
							<span class="str-cloud c1"></span>
							<span class="str-cloud c2"></span>
							<span class="str-hill h1"></span>
							<span class="str-hill h2"></span>
							<span class="str-fence"></span>
							<span class="str-sign"><b>STORY STATION</b></span>
						</div>
						<div class="str-stationmaster" class:hop={correct} aria-hidden="true">
							<span class="str-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
							<span class="str-cap"><i></i></span>
						</div>
						<div class="str-train" class:chug={correct} role="group" aria-label={promptText}>
							<div class="str-engine" aria-hidden="true">
								<span class="str-cab"><i class="str-cab-window"></i></span>
								<span class="str-boiler">
									<i class="str-band b1"></i>
									<i class="str-band b2"></i>
									<i class="str-lamp"></i>
								</span>
								<span class="str-chimney"></span>
								<span class="str-puffs"><i class="p1"></i><i class="p2"></i><i class="p3"></i></span>
								<span class="str-wheel w1"></span>
								<span class="str-wheel w2"></span>
								<span class="str-wheel w3"></span>
							</div>
							{#each current.display as step, i (`${board}-${i}`)}
								{@const good = correct && step === current.answer}
								{@const bad = wrongActive && step === wrong}
								<div class="str-slot">
									<button
										type="button"
										class="str-wagon so-card"
										class:good
										class:wrong={bad}
										data-step={step}
										data-pos={i}
										disabled={feedback !== null}
										aria-label={`Story wagon showing step ${step + 1}`}
										onclick={() => attempt(step)}
									>
										<span class="str-wagon-roof" aria-hidden="true"></span>
										<span class="str-wagon-body">
											<span class="str-wagon-art">
												<SentenceOrderArt story={current.story} {step} i={i} />
											</span>
										</span>
										<span class="str-wheels" aria-hidden="true"><i></i><i></i></span>
										{#if correct}
											<span
												class="so-medal str-pennant"
												data-medal={step + 1}
												data-step={step}
												style={`--order:${step};`}
												aria-hidden="true"><b>{step + 1}</b></span
											>
										{/if}
									</button>
									{#if good}
										{@render sparks('str-burst')}
									{/if}
								</div>
							{/each}
						</div>
						<div class="str-platform" aria-hidden="true"></div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Photo line ────────────────────────────────────────── -->
				<div
					class="so-stage pl-stage"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-story={current.story}
					data-ask={current.ask}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="pl-scene" aria-hidden="true">
							<span class="pl-sun"></span>
							<span class="pl-cloud c1"></span>
							<span class="pl-cloud c2"></span>
							<span class="pl-hill h1"></span>
							<span class="pl-hill h2"></span>
							<span class="pl-bush b1"></span>
							<span class="pl-bush b2"></span>
							<span class="pl-flower f1"><i></i></span>
							<span class="pl-flower f2"><i></i></span>
							<span class="pl-flower f3"><i></i></span>
							<span class="pl-flower f4"><i></i></span>
							<span class="pl-butterfly bf1"><i></i></span>
							<span class="pl-butterfly bf2"><i></i></span>
						</div>
						<div class="pl-top">
							<div class="pl-bunny" class:hop={correct} aria-hidden="true">
								<span class="pl-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
								<span class="pl-beret"></span>
								<span class="pl-camera"><i></i></span>
							</div>
						</div>
						<div class="pl-line-wrap">
							<span class="pl-post l" aria-hidden="true"></span>
							<span class="pl-post r" aria-hidden="true"></span>
							<svg
								class="pl-rope"
								viewBox="0 0 400 28"
								preserveAspectRatio="none"
								aria-hidden="true"
							>
								<path
									d="M0,4 Q200,27 400,4"
									fill="none"
									stroke="#b98548"
									stroke-width="5"
									stroke-linecap="round"
								/>
							</svg>
							<div class="pl-photos" role="group" aria-label={promptText}>
								{#each current.display as step, i (`${board}-${i}`)}
									{@const good = correct && step === current.answer}
									{@const bad = wrongActive && step === wrong}
									<div class="pl-slot">
										{#if correct}
											<span
												class="so-medal pl-medal"
												data-medal={step + 1}
												data-step={step}
												style={`--order:${step};`}
												aria-hidden="true">{step + 1}</span
											>
										{/if}
										<button
											type="button"
											class="pl-photo so-card"
											class:good
											class:wrong={bad}
											data-step={step}
											data-pos={i}
											disabled={feedback !== null}
											aria-label={`Story polaroid showing step ${step + 1}`}
											onclick={() => attempt(step)}
										>
											<span class="pl-peg" aria-hidden="true"><i></i></span>
											<span class="pl-photo-frame">
												<span class="pl-photo-art">
													<SentenceOrderArt story={current.story} {step} i={i} />
												</span>
											</span>
										</button>
										{#if good}
											{@render sparks('pl-burst')}
										{/if}
									</div>
								{/each}
							</div>
						</div>
					{/if}
				</div>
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
					<dt>Story · ask</dt>
					<dd data-state="equation">{statePanel.equation}</dd>
				</div>
				<div>
					<dt>{statePanel.progressLabel}</dt>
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

	<section class="proto-tray" aria-label="Shared art in Sentence order">
		<h2>
			Shared art reused
			<small>
				10 approved realistic <code>fruit.*</code> stickers fill the tray and the apple + watermelon
				win card; the shared bunny <code>face.happy</code> is the mascot and the existing
				<code>SentenceOrderArt</code> pictures are the cards — no new art keys or messages in this
				mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_FRUITS as fruit, index (fruit)}
				<figure class="cue-item" data-fruit={fruit}>
					<span class="cue-art"><FruitArt {fruit} i={index} /></span>
					<figcaption>
						<code>{fruitArtKey(fruit)}</code><small class="cue-shared">shared</small>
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
		margin: 0 auto 0.4rem;
		max-width: 35rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.86rem;
		line-height: 1.38;
	}

	/* ── Shared pips, prompt, hint, helper ─────────────────────────────────── */
	.so-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.42rem;
		margin: 0.15rem auto 0.42rem;
	}

	.so-pip {
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 999px;
		background: rgb(255, 250, 240);
		border: 0.2rem solid #e6c48c;
		box-shadow: inset 0 0.1rem 0.15rem rgba(120, 80, 20, 0.12);
		transition:
			background 220ms ease,
			border-color 220ms ease,
			transform 220ms ease,
			box-shadow 220ms ease;
	}

	.so-pip.full {
		background: rgb(255, 214, 110);
		border-color: rgb(224, 172, 62);
		transform: scale(1.08);
		box-shadow: 0 0 0 0.18rem rgba(245, 166, 35, 0.25);
	}

	.so-prompt {
		width: fit-content;
		max-width: 100%;
		margin: 0.1rem auto 0.35rem;
		padding: 0.22rem 1.05rem;
		border-radius: 999px;
		background: #fff3d6;
		border: 2px solid #f2d59e;
		color: #6b431c;
		font-weight: 800;
		font-size: 1.12rem;
		line-height: 1.35;
		text-align: center;
	}

	.so-hint {
		margin: 0 auto 0.4rem;
		text-align: center;
		font-size: 0.82rem;
		font-style: italic;
		color: var(--ink-soft);
	}

	.so-helper {
		width: fit-content;
		max-width: 32rem;
		margin: 0 auto 0.15rem;
		padding: 0.22rem 0.8rem;
		border-radius: 999px;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		font-size: 0.84rem;
		font-weight: 700;
		line-height: 1.35;
		text-align: center;
		transition:
			background 180ms ease,
			color 180ms ease;
	}

	.so-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.so-helper.retry {
		background: rgb(253, 236, 235);
		color: rgb(185, 58, 52);
	}

	.feedback.so-feedback {
		min-height: 1.85rem;
		margin: 0.1rem 0 0.3rem;
		font-size: 1.3rem;
		line-height: 1.4;
	}

	/* ── Shared stage, cards, medals, sparks ───────────────────────────────── */
	.so-stage {
		position: relative;
		overflow: hidden;
		border-radius: 1.4rem;
		border: 2px solid #e6d2b0;
		padding: 0.7rem 0.75rem 0.8rem;
		min-height: 20.5rem;
		display: flex;
		flex-direction: column;
	}

	.so-stage[data-phase='done'] {
		min-height: 0;
		padding: 0.35rem 0.3rem 0.4rem;
		display: block;
		background: transparent;
		border-color: transparent;
		box-shadow: none;
	}

	.so-card {
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.so-card:disabled {
		cursor: default;
		color: inherit;
		opacity: 1;
	}

	.so-medal {
		position: absolute;
		left: 50%;
		z-index: 7;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		transform: translateX(-50%);
		border-radius: 50%;
		border: 0.14rem solid #fff7e6;
		background: radial-gradient(circle at 36% 30%, #ffe9a8, #f7b02e 62%, #ee961a 100%);
		color: #5a3416;
		font-size: 1.05rem;
		font-weight: 900;
		line-height: 1;
		box-shadow:
			0 0.2rem 0 #c4841a,
			0 0.32rem 0.6rem rgba(120, 70, 20, 0.3);
		pointer-events: none;
		animation: so-medal-pop 360ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
		animation-delay: calc(var(--order, 0) * 130ms);
	}

	.so-burst {
		position: absolute;
		left: 50%;
		top: 44%;
		width: 0;
		height: 0;
		z-index: 9;
		pointer-events: none;
	}

	.so-spark {
		position: absolute;
		left: -0.28rem;
		top: -0.28rem;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #ffd66e;
		box-shadow: 0 0 0.35rem rgba(255, 200, 80, 0.9);
		opacity: 0;
		animation: so-spark 640ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.so-spark:nth-child(2n) {
		width: 0.46rem;
		height: 0.46rem;
		border-radius: 0.12rem;
		background: #fff7e6;
	}

	.so-spark:nth-child(3n) {
		background: #f5a623;
	}

	/* ── A — Storybook table ───────────────────────────────────────────────── */
	.st-stage {
		background: linear-gradient(180deg, #ffe9c2 0%, #ffdca3 100%);
		border-color: #dbb781;
		justify-content: flex-start;
	}

	.st-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		border-radius: inherit;
		pointer-events: none;
	}

	.st-table {
		position: absolute;
		left: 0;
		right: 0;
		top: 7.5rem;
		bottom: 0;
		background:
			repeating-linear-gradient(90deg, rgba(255, 244, 220, 0.09) 0 2px, transparent 2px 3.4rem),
			linear-gradient(#d59b5d, #b97a3f);
		border-top: 0.32rem solid #ac6e37;
		box-shadow: inset 0 0.24rem 0 rgba(255, 240, 214, 0.45);
	}

	.st-window {
		position: absolute;
		left: 1rem;
		top: 0.75rem;
		width: 4.2rem;
		height: 4.7rem;
		border-radius: 2.1rem 2.1rem 0.55rem 0.55rem;
		border: 0.2rem solid #c98f55;
		background: #bfe8ff;
		overflow: hidden;
		box-shadow:
			inset 0 0 0 0.18rem #fff3da,
			0 0.22rem 0 rgba(120, 70, 20, 0.22);
	}

	.st-window-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(#9fd9ff 0%, #d9f2ff 62%, #c9efa4 62%);
	}

	.st-window-sun {
		position: absolute;
		right: 0.45rem;
		top: 0.5rem;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c2, #ffd24a 72%);
		box-shadow: 0 0 0.5rem rgba(255, 210, 74, 0.85);
		animation: so-sun-pulse 3.2s ease-in-out infinite;
	}

	.st-window-cloud {
		position: absolute;
		top: 1.5rem;
		left: 0.4rem;
		width: 1.3rem;
		height: 0.55rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.95;
		animation: so-cloud-drift 6.5s ease-in-out infinite alternate;
	}

	.st-window-cloud::before {
		content: '';
		position: absolute;
		left: 0.22rem;
		top: -0.32rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: #ffffff;
	}

	.st-window-cloud.c2 {
		top: 2.45rem;
		left: 1.7rem;
		width: 0.95rem;
		height: 0.42rem;
		animation-direction: alternate-reverse;
	}

	.st-window-cloud.c2::before {
		left: 0.16rem;
		top: -0.24rem;
		width: 0.55rem;
		height: 0.55rem;
	}

	.st-window-hill {
		position: absolute;
		left: -14%;
		right: -14%;
		bottom: 0;
		height: 1.15rem;
		border-radius: 50% 50% 0 0;
		background: #8fd46c;
	}

	.st-window-bar {
		position: absolute;
		background: #fff3da;
		box-shadow: 0 0 0 1px rgba(201, 143, 85, 0.45);
	}

	.st-window-bar.v {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.16rem;
		margin-left: -0.08rem;
	}

	.st-window-bar.h {
		left: 0;
		right: 0;
		top: 2.35rem;
		height: 0.16rem;
	}

	.st-plant {
		position: absolute;
		right: 2.3rem;
		top: 3.5rem;
		width: 2.6rem;
		height: 3.9rem;
	}

	.st-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.9rem;
		height: 1.3rem;
		transform: translateX(-50%);
		border-radius: 0.2rem 0.2rem 0.55rem 0.55rem;
		background: linear-gradient(#e07070, #c4534d);
		border: 0.14rem solid #a9443f;
		box-shadow: 0 0.14rem 0 rgba(90, 45, 30, 0.25);
	}

	.st-pot::before {
		content: '';
		position: absolute;
		left: -0.14rem;
		right: -0.14rem;
		top: -0.32rem;
		height: 0.42rem;
		border-radius: 0.22rem;
		background: #e8847d;
		border: 0.14rem solid #a9443f;
	}

	.st-leaf {
		position: absolute;
		left: 50%;
		bottom: 1.3rem;
		width: 0.78rem;
		height: 2.25rem;
		border-radius: 999px 999px 0.3rem 0.3rem;
		background: linear-gradient(#8fd46c, #5da85f);
		border: 0.1rem solid #4c8f4e;
		transform-origin: 50% 100%;
		animation: so-sway 3.1s ease-in-out infinite;
	}

	.st-leaf.l1 {
		margin-left: -0.85rem;
		rotate: -26deg;
	}

	.st-leaf.l2 {
		margin-left: -0.35rem;
		height: 2.75rem;
		rotate: 2deg;
		animation-delay: 0.35s;
	}

	.st-leaf.l3 {
		margin-left: 0.14rem;
		rotate: 27deg;
		animation-delay: 0.7s;
	}

	.st-books {
		position: absolute;
		right: 5.6rem;
		top: 5.88rem;
		width: 3.4rem;
		height: 1.55rem;
	}

	.st-books i {
		position: absolute;
		height: 0.48rem;
		border-radius: 0.16rem;
		border: 0.1rem solid rgba(90, 50, 20, 0.35);
		box-shadow: 0 0.08rem 0 rgba(90, 50, 20, 0.18);
	}

	.st-books .b1 {
		left: 0.25rem;
		bottom: 0;
		width: 2.6rem;
		background: #5aa9e6;
	}

	.st-books .b2 {
		left: 0.45rem;
		bottom: 0.56rem;
		width: 2.3rem;
		background: #f5a623;
	}

	.st-books .b3 {
		left: 0.3rem;
		bottom: 1.12rem;
		width: 2.05rem;
		background: #9b7ed9;
	}

	.st-room {
		position: relative;
		z-index: 2;
		height: 6.9rem;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		pointer-events: none;
	}

	.st-bunny {
		position: relative;
		font-size: 1rem;
		width: 4.5em;
		height: 4.7em;
		margin-bottom: 0.15rem;
	}

	.st-bunny-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.st-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.st-bunny.hop {
		animation: so-hop 560ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.st-book {
		position: absolute;
		left: -0.95em;
		bottom: 0.35em;
		width: 2.5em;
		height: 1.05em;
		transform: rotate(-8deg);
		border-radius: 0.22em 0.22em 0.34em 0.34em;
		background: linear-gradient(#fffaf0, #f5e6cf);
		border: 0.12em solid #c9935a;
		box-shadow: 0 0.14em 0 rgba(110, 70, 30, 0.25);
	}

	.st-book i {
		position: absolute;
		left: 50%;
		top: 0;
		bottom: 0;
		width: 1px;
		background: #c9935a;
	}

	.st-board {
		position: relative;
		z-index: 3;
		margin-top: 0.3rem;
		padding: 1.75rem 0.65rem 0.6rem;
		border-radius: 1rem;
		background:
			repeating-linear-gradient(90deg, rgba(255, 240, 214, 0.1) 0 2px, transparent 2px 2.6rem),
			linear-gradient(#c98a4f, #b4743a);
		border: 0.24rem solid #9a5e2e;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 236, 205, 0.35),
			0 0.36rem 0 #844e24,
			0 0.7rem 1rem rgba(80, 45, 15, 0.25);
	}

	.st-board::before,
	.st-board::after {
		content: '';
		position: absolute;
		top: 0.42rem;
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffe6b0, #d9a05a 72%);
		box-shadow: inset 0 0 0 1px rgba(120, 70, 25, 0.45);
	}

	.st-board::before {
		left: 0.45rem;
	}

	.st-board::after {
		right: 0.45rem;
	}

	.st-cards {
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.7rem;
	}

	.st-slot {
		position: relative;
		flex: 1 1 0;
		max-width: 9rem;
		min-width: 0;
		display: flex;
		justify-content: center;
	}

	.st-card {
		position: relative;
		display: block;
		width: 100%;
		padding: 0.28rem;
		border-radius: 0.9rem;
		border: 0.2rem solid #e7b877;
		background: #fffdf6;
		box-shadow:
			inset 0 0 0 0.12rem #fff,
			0 0.24rem 0 #a9713c;
		cursor: pointer;
		font: inherit;
		line-height: 0;
		transition:
			transform 140ms ease,
			border-color 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.st-card:not(:disabled):hover {
		transform: translateY(-0.2rem);
	}

	.st-card:not(:disabled):active {
		transform: translateY(0.08rem) scale(0.98);
	}

	.st-card-art {
		display: block;
		border-radius: 0.55rem;
		overflow: hidden;
		background: #f5efe4;
	}

	.st-card-art :global(svg) {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 1;
	}

	.st-card.good {
		border-color: rgb(111, 191, 115);
		background: rgb(238, 249, 234);
		box-shadow:
			0 0 0 0.26rem rgba(111, 191, 115, 0.5),
			0 0.24rem 0 #4f9d53;
		animation: so-pop-good 340ms ease;
	}

	.st-card.wrong {
		border-color: rgb(228, 87, 79);
		background: rgb(255, 233, 231);
		box-shadow: 0 0.24rem 0 #b93a34;
		animation: so-wobble 420ms ease;
	}

	.st-medal {
		top: -1.6rem;
	}

	/* ── B — Story train ───────────────────────────────────────────────────── */
	.str-stage {
		background: linear-gradient(180deg, #b7e4ff 0%, #e6f7ff 46%, #c9ee9f 46.5%, #9ed96f 100%);
		border-color: #b3d59a;
		min-height: 20rem;
		justify-content: flex-end;
	}

	.str-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		border-radius: inherit;
		pointer-events: none;
	}

	.str-sun {
		position: absolute;
		top: 0.85rem;
		right: 5.4rem;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 70%);
		box-shadow:
			0 0 0 0.3rem rgba(255, 214, 74, 0.25),
			0 0 1.2rem rgba(255, 200, 60, 0.65);
		animation: so-sun-pulse 3.4s ease-in-out infinite;
	}

	.str-cloud {
		position: absolute;
		height: 0.95rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.93;
		animation: so-cloud-drift 7s ease-in-out infinite alternate;
	}

	.str-cloud::before,
	.str-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.str-cloud.c1 {
		top: 1.25rem;
		left: 32%;
		width: 3.1rem;
	}

	.str-cloud.c1::before {
		width: 1.4rem;
		height: 1.4rem;
		left: 0.45rem;
		top: -0.58rem;
	}

	.str-cloud.c1::after {
		width: 1rem;
		height: 1rem;
		right: 0.5rem;
		top: -0.42rem;
	}

	.str-cloud.c2 {
		top: 2.7rem;
		right: 25%;
		width: 2.3rem;
		height: 0.78rem;
		animation-direction: alternate-reverse;
	}

	.str-cloud.c2::before {
		width: 1.05rem;
		height: 1.05rem;
		left: 0.36rem;
		top: -0.46rem;
	}

	.str-cloud.c2::after {
		width: 0.78rem;
		height: 0.78rem;
		right: 0.36rem;
		top: -0.3rem;
	}

	.str-hill {
		position: absolute;
		bottom: 2.4rem;
		border-radius: 50% 50% 0 0;
	}

	.str-hill.h1 {
		left: -10%;
		width: 62%;
		height: 4.2rem;
		background: #b6e78c;
	}

	.str-hill.h2 {
		right: -12%;
		width: 56%;
		height: 3.1rem;
		background: #a4dc79;
	}

	.str-fence {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 2.9rem;
		height: 1.4rem;
		background: repeating-linear-gradient(90deg, #fff7e8 0 0.4rem, transparent 0.4rem 0.9rem);
		opacity: 0.92;
	}

	.str-fence::before,
	.str-fence::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		height: 0.16rem;
		background: #fff7e8;
	}

	.str-fence::before {
		top: 0.32rem;
	}

	.str-fence::after {
		top: 0.9rem;
	}

	.str-sign {
		position: absolute;
		z-index: 4;
		top: 0.55rem;
		left: 0.85rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		pointer-events: none;
	}

	.str-sign b {
		padding: 0.1rem 0.45rem;
		border-radius: 0.35rem;
		background: #fff3d9;
		border: 0.14rem solid #a9713c;
		box-shadow: 0 0.14rem 0 #8a5a30;
		color: #7a4a1e;
		font-size: 0.58rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		line-height: 1.3;
		white-space: nowrap;
	}

	.str-sign::after {
		content: '';
		width: 0.32rem;
		height: 1.3rem;
		border-radius: 0 0 0.15rem 0.15rem;
		background: linear-gradient(90deg, #c98a4f, #a9713c);
		box-shadow: 0 0.14rem 0 rgba(80, 50, 20, 0.2);
	}

	.str-stationmaster {
		position: absolute;
		z-index: 5;
		top: 0.35rem;
		right: 0.85rem;
		font-size: 1rem;
		width: 4em;
		height: 4.7em;
		pointer-events: none;
	}

	.str-bunny-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.str-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.str-cap {
		position: absolute;
		left: 50%;
		top: 1.06em;
		width: 1.8em;
		height: 0.72em;
		transform: translateX(-50%) rotate(-4deg);
		border-radius: 0.5em 0.5em 0.18em 0.18em;
		background: linear-gradient(#3f6fa8, #2c5486);
		border: 0.1em solid #224168;
		box-shadow: 0 0.1em 0 rgba(30, 50, 80, 0.3);
		pointer-events: none;
	}

	.str-cap i {
		position: absolute;
		left: -0.18em;
		bottom: -0.2em;
		width: 2.05em;
		height: 0.28em;
		border-radius: 999px;
		background: #224168;
	}

	.str-cap::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.13em;
		width: 0.34em;
		height: 0.34em;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #ffd66e;
		border: 0.08em solid #b9803b;
	}

	.str-stationmaster.hop {
		animation: so-hop 560ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.str-train {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.32rem;
		margin-top: auto;
		padding: 0.25rem 0.1rem 0;
		transform-origin: 50% 100%;
	}

	.str-engine {
		position: relative;
		flex: none;
		font-size: 0.76rem;
		width: 5.6em;
		height: 10.4em;
		margin-right: 0.1rem;
		transform-origin: 50% 100%;
	}

	.str-cab {
		position: absolute;
		left: 0.15em;
		bottom: 1.6em;
		z-index: 1;
		width: 3.2em;
		height: 4.9em;
		border-radius: 0.6em 0.6em 0.25em 0.25em;
		background: linear-gradient(#e07070, #c9554f);
		border: 0.24em solid #a9443f;
	}

	.str-cab::before {
		content: '';
		position: absolute;
		left: -0.34em;
		right: -0.34em;
		top: -0.42em;
		height: 0.55em;
		border-radius: 0.4em;
		background: #b94a45;
		border: 0.16em solid #963a36;
	}

	.str-cab-window {
		position: absolute;
		left: 50%;
		top: 0.95em;
		width: 1.4em;
		height: 1.4em;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #effaff, #a9dcff 70%);
		border: 0.2em solid #a9443f;
	}

	.str-boiler {
		position: absolute;
		left: 3.25em;
		bottom: 1.65em;
		z-index: 2;
		width: 2.3em;
		height: 3.1em;
		border-radius: 0.35em 1em 1em 0.35em;
		background: linear-gradient(#f7b347, #e08a18);
		border: 0.24em solid #b86f10;
	}

	.str-band {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 0.26em;
		background: #b86f10;
		opacity: 0.8;
	}

	.str-band.b1 {
		left: 0.55em;
	}

	.str-band.b2 {
		left: 1.35em;
	}

	.str-lamp {
		position: absolute;
		right: -0.28em;
		top: 0.55em;
		width: 0.75em;
		height: 0.75em;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff6c2, #ffd24a 70%);
		border: 0.14em solid #b86f10;
		box-shadow: 0 0 0.5em rgba(255, 214, 74, 0.8);
	}

	.str-chimney {
		position: absolute;
		left: 3.7em;
		bottom: 4.75em;
		z-index: 1;
		width: 1.25em;
		height: 1.55em;
		border-radius: 0.2em 0.2em 0 0;
		background: linear-gradient(#d95f58, #b94a45);
		border: 0.2em solid #963a36;
	}

	.str-chimney::before {
		content: '';
		position: absolute;
		left: -0.26em;
		right: -0.26em;
		top: -0.32em;
		height: 0.45em;
		border-radius: 0.3em;
		background: #b94a45;
		border: 0.14em solid #963a36;
	}

	.str-wheel {
		position: absolute;
		bottom: 0;
		border-radius: 50%;
		border: 0.16em solid #4a2e1c;
		background: conic-gradient(#f7d488 0 25%, #8a5a3b 0 50%, #f7d488 0 75%, #8a5a3b 0);
		box-shadow: inset 0 0 0 0.12em rgba(255, 255, 255, 0.25);
	}

	.str-wheel.w1 {
		left: 0.25em;
		width: 1.8em;
		height: 1.8em;
	}

	.str-wheel.w2 {
		left: 2.15em;
		width: 2.05em;
		height: 2.05em;
	}

	.str-wheel.w3 {
		left: 4.35em;
		width: 1.25em;
		height: 1.25em;
	}

	.str-puffs {
		position: absolute;
		left: 3.95em;
		bottom: 6.25em;
		z-index: 3;
		width: 0;
		height: 0;
	}

	.str-puffs i {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #ffffff, #e6eef5);
		opacity: 0;
		animation: str-puff-drift 2.8s ease-out infinite;
	}

	.str-puffs .p1 {
		left: -0.3em;
		bottom: 0;
		width: 0.8em;
		height: 0.8em;
	}

	.str-puffs .p2 {
		left: 0.1em;
		bottom: 0.7em;
		width: 1.05em;
		height: 1.05em;
		animation-delay: 0.7s;
	}

	.str-puffs .p3 {
		left: -0.35em;
		bottom: 1.4em;
		width: 0.85em;
		height: 0.85em;
		animation-delay: 1.4s;
	}

	.str-train.chug .str-engine {
		animation: str-chug 620ms ease 1;
	}

	.str-train.chug .str-wheel,
	.str-train.chug .str-wheels i {
		animation: str-spin 620ms cubic-bezier(0.4, 0, 0.3, 1) 1;
	}

	.str-train.chug .str-puffs i {
		animation: str-puff-chug 640ms ease-out both;
	}

	.str-train.chug .str-puffs .p2 {
		animation-delay: 80ms;
	}

	.str-train.chug .str-puffs .p3 {
		animation-delay: 160ms;
	}

	.str-slot {
		position: relative;
		flex: 1 1 0;
		max-width: 8.4rem;
		min-width: 0;
	}

	.str-wagon {
		position: relative;
		display: block;
		width: 100%;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		cursor: pointer;
		line-height: 0;
	}

	.str-wagon-roof {
		display: block;
		position: relative;
		z-index: 1;
		height: 0.62rem;
		margin: 0 0.3rem -0.08rem;
		border-radius: 0.5rem 0.5rem 0.16rem 0.16rem;
		background: linear-gradient(#e07070, #c9554f);
		border: 0.15rem solid #a9443f;
	}

	.str-wagon-body {
		display: block;
		position: relative;
		padding: 0.26rem;
		border-radius: 0.8rem 0.8rem 0.55rem 0.55rem;
		border: 0.2rem solid #e2b06c;
		background: #fffaf0;
		box-shadow:
			inset 0 0 0 0.12rem #fff,
			0 0.22rem 0 #a9713c;
		transition:
			transform 140ms ease,
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.str-wagon:not(:disabled):hover .str-wagon-body {
		transform: translateY(-0.16rem);
	}

	.str-wagon-art {
		display: block;
		border-radius: 0.5rem;
		overflow: hidden;
		background: #f5efe4;
	}

	.str-wagon-art :global(svg) {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 1;
	}

	.str-wheels {
		position: relative;
		z-index: 0;
		display: flex;
		justify-content: space-between;
		padding: 0 0.85rem;
		margin-top: -0.14rem;
	}

	.str-wheels i {
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		border: 0.15rem solid #4a2e1c;
		background: conic-gradient(#f7d488 0 25%, #8a5a3b 0 50%, #f7d488 0 75%, #8a5a3b 0);
		box-shadow: inset 0 0 0 0.1rem rgba(255, 255, 255, 0.25);
	}

	.str-wagon.good .str-wagon-body {
		border-color: rgb(111, 191, 115);
		background: rgb(238, 249, 234);
		box-shadow:
			0 0 0 0.26rem rgba(111, 191, 115, 0.5),
			0 0.22rem 0 #4f9d53;
	}

	.str-wagon.good .str-wagon-roof {
		background: linear-gradient(#7ec881, #4f9d53);
		border-color: #3f8545;
	}

	.str-wagon.good {
		animation: so-pop-good 340ms ease;
	}

	.str-wagon.wrong .str-wagon-body {
		border-color: rgb(228, 87, 79);
		background: rgb(255, 233, 231);
		box-shadow: 0 0.22rem 0 #b93a34;
	}

	.str-wagon.wrong .str-wagon-roof {
		background: linear-gradient(#f08d86, #d95f58);
		border-color: #b93a34;
	}

	.str-wagon.wrong {
		animation: so-wobble 420ms ease;
	}

	.str-pennant {
		top: -1.85rem;
		width: 1.9rem;
		height: 1.55rem;
		border: 0;
		border-radius: 0;
		background: transparent;
		box-shadow: none;
	}

	.str-pennant::before {
		content: '';
		position: absolute;
		left: 0.12rem;
		top: 0;
		bottom: -0.28rem;
		width: 0.16rem;
		border-radius: 999px;
		background: #8a5a3b;
	}

	.str-pennant b {
		position: absolute;
		left: 0.22rem;
		top: 0;
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.12rem;
		padding-left: 0.12rem;
		background: linear-gradient(#ffe08a, #f5a623);
		color: #5a3416;
		font-size: 0.82rem;
		font-weight: 900;
		line-height: 1;
		clip-path: polygon(0 0, 100% 0, 76% 50%, 100% 100%, 0 100%);
		filter: drop-shadow(0 0.1rem 0 rgba(140, 90, 20, 0.45));
	}

	.str-platform {
		position: relative;
		z-index: 2;
		height: 3rem;
		margin: 0 -0.75rem -0.8rem;
		background: linear-gradient(#eccb97, #d5a869);
		border-top: 0.26rem solid #b98548;
		box-shadow: inset 0 0.22rem 0 rgba(255, 244, 220, 0.5);
	}

	.str-platform::before {
		content: '';
		position: absolute;
		top: 0.5rem;
		left: 0;
		right: 0;
		height: 0.22rem;
		background: repeating-linear-gradient(90deg, #ffd66e 0 0.85rem, transparent 0.85rem 1.55rem);
		opacity: 0.95;
	}

	/* ── C — Photo line ────────────────────────────────────────────────────── */
	.pl-stage {
		background: linear-gradient(180deg, #b9e6ff 0%, #e9f8ff 40%, #d5f1b3 40.5%, #9fd96e 100%);
		border-color: #b2d69a;
		min-height: 20rem;
		justify-content: flex-start;
	}

	.pl-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		border-radius: inherit;
		pointer-events: none;
	}

	.pl-sun {
		position: absolute;
		top: 0.9rem;
		right: 1.05rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 70%);
		box-shadow:
			0 0 0 0.32rem rgba(255, 214, 74, 0.25),
			0 0 1.3rem rgba(255, 200, 60, 0.68);
		animation: so-sun-pulse 3.4s ease-in-out infinite;
	}

	.pl-cloud {
		position: absolute;
		height: 0.95rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.93;
		animation: so-cloud-drift 7.4s ease-in-out infinite alternate;
	}

	.pl-cloud::before,
	.pl-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.pl-cloud.c1 {
		top: 1.3rem;
		left: 31%;
		width: 3.1rem;
	}

	.pl-cloud.c1::before {
		width: 1.4rem;
		height: 1.4rem;
		left: 0.45rem;
		top: -0.58rem;
	}

	.pl-cloud.c1::after {
		width: 1rem;
		height: 1rem;
		right: 0.5rem;
		top: -0.42rem;
	}

	.pl-cloud.c2 {
		top: 2.8rem;
		right: 26%;
		width: 2.2rem;
		height: 0.75rem;
		animation-direction: alternate-reverse;
	}

	.pl-cloud.c2::before {
		width: 1rem;
		height: 1rem;
		left: 0.34rem;
		top: -0.44rem;
	}

	.pl-cloud.c2::after {
		width: 0.72rem;
		height: 0.72rem;
		right: 0.34rem;
		top: -0.28rem;
	}

	.pl-hill {
		position: absolute;
		bottom: 0;
		border-radius: 50% 50% 0 0;
	}

	.pl-hill.h1 {
		left: -12%;
		width: 68%;
		height: 6.4rem;
		background: #b6e78c;
	}

	.pl-hill.h2 {
		right: -14%;
		width: 62%;
		height: 4.6rem;
		background: #a4dc79;
	}

	.pl-bush {
		position: absolute;
		bottom: 1.2rem;
		border-radius: 50% 50% 0 0;
		background: #7cc45e;
		opacity: 0.92;
	}

	.pl-bush.b1 {
		left: 5%;
		width: 4rem;
		height: 2.1rem;
	}

	.pl-bush.b2 {
		right: 7%;
		width: 3rem;
		height: 1.7rem;
	}

	.pl-flower {
		position: absolute;
		bottom: 0.75rem;
		width: 0.9rem;
		height: 1.7rem;
		transform-origin: 50% 100%;
		animation: so-sway 3.3s ease-in-out infinite;
	}

	.pl-flower::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.13rem;
		height: 1.05rem;
		margin-left: -0.065rem;
		border-radius: 999px;
		background: #4f9a52;
	}

	.pl-flower i {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.72rem;
		height: 0.72rem;
		margin-left: -0.36rem;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 50%, #ffe08a 0 30%, var(--petal, #f4a3a3) 33%);
		box-shadow: 0 0.08rem 0 rgba(90, 50, 20, 0.18);
	}

	.pl-flower.f1 {
		left: 8%;
		bottom: 0.6rem;
	}

	.pl-flower.f2 {
		left: 22%;
		bottom: 0.35rem;
		--petal: #ffd66e;
		animation-delay: 0.5s;
	}

	.pl-flower.f3 {
		right: 16%;
		bottom: 0.55rem;
		--petal: #e7a6e8;
		animation-delay: 0.9s;
	}

	.pl-flower.f4 {
		right: 5%;
		bottom: 0.4rem;
		--petal: #f4a3a3;
		animation-delay: 1.3s;
	}

	.pl-butterfly {
		position: absolute;
		width: 0.8rem;
		height: 0.62rem;
		animation: pl-flutter 4.6s ease-in-out infinite alternate;
	}

	.pl-butterfly::before,
	.pl-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.42rem;
		height: 0.56rem;
		border-radius: 60% 60% 50% 50%;
		background: #ffd66e;
		box-shadow: inset 0 0 0 1px rgba(180, 120, 30, 0.4);
	}

	.pl-butterfly::before {
		left: 0;
		transform: rotate(-14deg);
	}

	.pl-butterfly::after {
		right: 0;
		transform: rotate(14deg);
	}

	.pl-butterfly i {
		position: absolute;
		left: 50%;
		top: 0.12rem;
		width: 0.1rem;
		height: 0.44rem;
		margin-left: -0.05rem;
		border-radius: 999px;
		background: #6b4a34;
	}

	.pl-butterfly.bf1 {
		left: 27%;
		top: 4.6rem;
	}

	.pl-butterfly.bf2 {
		right: 27%;
		top: 3.4rem;
		animation-delay: 1.4s;
		scale: 0.82;
	}

	.pl-top {
		position: relative;
		z-index: 2;
		height: 5.1rem;
		display: flex;
		align-items: flex-end;
		padding-left: 0.45rem;
		pointer-events: none;
	}

	.pl-bunny {
		position: relative;
		font-size: 1rem;
		width: 4em;
		height: 4.6em;
		margin-bottom: 0.15rem;
	}

	.pl-bunny-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pl-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pl-bunny.hop {
		animation: so-hop 560ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.pl-beret {
		position: absolute;
		left: 50%;
		top: 1.12em;
		width: 2.05em;
		height: 0.72em;
		transform: translateX(-50%) rotate(-7deg);
		border-radius: 50% 50% 34% 34%;
		background: linear-gradient(#e0606c, #c94452);
		border: 0.1em solid #a93845;
		box-shadow: 0 0.08em 0 rgba(120, 40, 40, 0.3);
		pointer-events: none;
	}

	.pl-beret::after {
		content: '';
		position: absolute;
		right: 0.32em;
		top: -0.2em;
		width: 0.22em;
		height: 0.22em;
		border-radius: 50%;
		background: #a93845;
	}

	.pl-camera {
		position: absolute;
		right: -0.6em;
		bottom: 0.35em;
		width: 1.7em;
		height: 1.15em;
		border-radius: 0.25em;
		background: linear-gradient(#5b4a42, #3d322d);
		border: 0.1em solid #2c2420;
		box-shadow: 0 0.12em 0 rgba(40, 25, 10, 0.3);
	}

	.pl-camera::before {
		content: '';
		position: absolute;
		left: 0.18em;
		top: -0.28em;
		width: 0.62em;
		height: 0.3em;
		border-radius: 0.14em 0.14em 0 0;
		background: #3d322d;
		border: 0.08em solid #2c2420;
	}

	.pl-camera i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.66em;
		height: 0.66em;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 32%, #d6efff, #5a9fc6 55%, #2e5d7d);
		border: 0.1em solid #dfe9f0;
	}

	.pl-line-wrap {
		position: relative;
		z-index: 2;
		margin-top: 0.25rem;
		padding: 0 0.4rem;
	}

	.pl-rope {
		position: absolute;
		top: 0.15rem;
		left: 0;
		width: 100%;
		height: 2.1rem;
		z-index: 1;
		pointer-events: none;
	}

	.pl-post {
		position: absolute;
		top: 0.05rem;
		z-index: 0;
		width: 0.5rem;
		height: 5.3rem;
		border-radius: 0.28rem 0.28rem 0.1rem 0.1rem;
		background: linear-gradient(90deg, #d9a468, #b47a41 60%, #96602f);
		border: 0.12rem solid #8a5626;
		box-shadow: 0 0.2rem 0 rgba(80, 50, 20, 0.2);
	}

	.pl-post::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.44rem;
		width: 0.8rem;
		height: 0.8rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #e8bb84, #b47a41 75%);
		border: 0.12rem solid #8a5626;
	}

	.pl-post.l {
		left: -0.4rem;
	}

	.pl-post.r {
		right: -0.4rem;
	}

	.pl-photos {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-start;
		justify-content: center;
		gap: 0.55rem;
		padding: 1.55rem 0.1rem 0.2rem;
	}

	.pl-slot {
		position: relative;
		flex: 1 1 0;
		max-width: 8.4rem;
		min-width: 0;
		display: flex;
		justify-content: center;
	}

	.pl-slot:nth-child(1) {
		--tilt: -2.2deg;
	}

	.pl-slot:nth-child(2) {
		--tilt: 1.5deg;
	}

	.pl-slot:nth-child(3) {
		--tilt: -1.2deg;
	}

	.pl-photo {
		position: relative;
		display: block;
		width: 100%;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		cursor: pointer;
		line-height: 0;
		transform: rotate(var(--tilt, 0deg));
		transform-origin: 50% 0%;
		transition: transform 160ms ease;
	}

	.pl-photo:not(:disabled):hover {
		transform: rotate(0deg) translateY(-0.15rem);
	}

	.pl-photo.good {
		transform: rotate(0deg);
		animation: so-pop-good 340ms ease;
	}

	.pl-photo.wrong {
		animation: so-wobble 420ms ease;
	}

	.pl-peg {
		position: absolute;
		top: -0.62rem;
		left: 50%;
		z-index: 3;
		display: block;
		width: 0.46rem;
		height: 1.15rem;
		margin-left: -0.23rem;
		border-radius: 0.24rem;
		background: linear-gradient(90deg, #e2b071, #b97a3c 55%, #9a622e);
		border: 0.1rem solid #8a5626;
		box-shadow: 0 0.1rem 0.2rem rgba(70, 40, 10, 0.3);
	}

	.pl-peg i {
		position: absolute;
		left: 50%;
		top: 0.12rem;
		bottom: 0.12rem;
		width: 1px;
		margin-left: -0.5px;
		background: rgba(90, 50, 15, 0.55);
	}

	.pl-photo-frame {
		display: block;
		position: relative;
		padding: 0.32rem 0.32rem 1.2rem;
		border-radius: 0.55rem;
		border: 0.16rem solid #e7d4b6;
		background: #fffdf7;
		box-shadow:
			0 0.26rem 0 #c9a877,
			0 0.42rem 0.8rem rgba(80, 60, 20, 0.18);
		transition:
			border-color 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.pl-photo-frame::after {
		content: '';
		position: absolute;
		left: 22%;
		right: 22%;
		bottom: 0.48rem;
		height: 0.16rem;
		border-radius: 999px;
		background: #e3cfae;
	}

	.pl-photo-art {
		display: block;
		border-radius: 0.28rem;
		overflow: hidden;
		background: #f5efe4;
	}

	.pl-photo-art :global(svg) {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 1;
	}

	.pl-photo.good .pl-photo-frame {
		border-color: rgb(111, 191, 115);
		background: rgb(238, 249, 234);
		box-shadow:
			0 0 0 0.28rem rgba(111, 191, 115, 0.5),
			0 0.26rem 0 #4f9d53,
			0 0.5rem 1rem rgba(60, 110, 50, 0.22);
	}

	.pl-photo.wrong .pl-photo-frame {
		border-color: rgb(228, 87, 79);
		background: rgb(255, 233, 231);
		box-shadow: 0 0.26rem 0 #b93a34;
	}

	.pl-medal {
		top: -2.05rem;
	}

	/* ── Done panel ────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		text-align: center;
		padding: 0.85rem 0.4rem 0.9rem;
	}

	.so-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 0.22rem dashed #c99a5e;
		box-shadow:
			0 0.3rem 0.6rem rgba(90, 55, 20, 0.16),
			inset 0 0 0 0.14rem #fff;
	}

	.so-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.so-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.so-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.so-win-stars span:nth-child(2) {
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
		gap: 0.5rem;
		padding: 0.35rem 0.45rem;
		border-radius: 999px;
		background: #2c2420;
		color: #fff7ec;
		box-shadow:
			0 0.6rem 1.4rem rgba(40, 25, 10, 0.35),
			0 0 0 2px rgba(255, 247, 236, 0.16);
		font-size: 0.85rem;
		font-weight: 700;
		white-space: nowrap;
	}

	.proto-switcher-arrow {
		display: grid;
		place-items: center;
		width: 2.15rem;
		height: 2.15rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.16);
		color: #fff7ec;
		font: inherit;
		font-size: 1.1rem;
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
		min-width: 12rem;
		text-align: center;
		line-height: 1.2;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes so-sun-pulse {
		0%,
		100% {
			scale: 1;
		}
		50% {
			scale: 1.08;
		}
	}

	@keyframes so-cloud-drift {
		from {
			transform: translateX(-0.4rem);
		}
		to {
			transform: translateX(0.55rem);
		}
	}

	@keyframes so-sway {
		0%,
		100% {
			rotate: -4deg;
		}
		50% {
			rotate: 5deg;
		}
	}

	@keyframes so-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.85rem) scale(1.04);
		}
		65% {
			transform: translateY(-0.2rem) scale(0.98);
		}
	}

	@keyframes so-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		18% {
			transform: translateX(-0.4rem) rotate(-3deg);
		}
		38% {
			transform: translateX(0.36rem) rotate(3deg);
		}
		58% {
			transform: translateX(-0.28rem) rotate(-2deg);
		}
		78% {
			transform: translateX(0.18rem) rotate(1.5deg);
		}
	}

	@keyframes so-pop-good {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.06);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes so-medal-pop {
		0% {
			transform: translateX(-50%) scale(0.2);
			opacity: 0;
		}
		70% {
			transform: translateX(-50%) scale(1.12);
			opacity: 1;
		}
		100% {
			transform: translateX(-50%) scale(1);
			opacity: 1;
		}
	}

	@keyframes so-spark {
		0% {
			transform: translate(-50%, -50%) scale(0.4);
			opacity: 1;
		}
		70% {
			opacity: 1;
		}
		100% {
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) rotate(var(--rot))
				scale(1);
			opacity: 0;
		}
	}

	@keyframes str-chug {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		25% {
			transform: translateX(-0.18rem) rotate(-1.2deg);
		}
		50% {
			transform: translateX(0.16rem) rotate(1deg);
		}
		75% {
			transform: translateX(-0.1rem) rotate(-0.6deg);
		}
	}

	@keyframes str-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes str-puff-drift {
		0% {
			transform: translate(0, 0) scale(0.6);
			opacity: 0;
		}
		25% {
			opacity: 0.9;
		}
		100% {
			transform: translate(0.35rem, -1.5rem) scale(1.15);
			opacity: 0;
		}
	}

	@keyframes str-puff-chug {
		0% {
			transform: translate(0, 0) scale(0.6);
			opacity: 0.95;
		}
		100% {
			transform: translate(0.9rem, -2.1rem) scale(1.35);
			opacity: 0;
		}
	}

	@keyframes pl-flutter {
		from {
			transform: translate(-0.5rem, 0.2rem) rotate(-6deg);
		}
		to {
			transform: translate(0.6rem, -0.5rem) rotate(7deg);
		}
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 920px) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}

		.proto-state {
			position: static;
		}
	}

	@media (max-width: 640px) {
		.proto-tabs {
			gap: 0.35rem;
		}

		.proto-tab {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.3rem;
			padding: 0.5rem 0.5rem;
		}

		.proto-tab-key {
			width: 1.5rem;
			height: 1.5rem;
			font-size: 0.8rem;
		}

		.proto-tab-copy strong {
			font-size: 0.78rem;
		}

		.proto-tab-copy small {
			font-size: 0.6rem;
		}

		.proto-banner {
			padding: 0.85rem 0.9rem;
		}

		.proto-banner h1 {
			font-size: 1.35rem;
		}

		.proto-play-card {
			padding: 0.65rem 0.55rem 0.6rem;
		}

		.proto-kicker {
			font-size: 0.64rem;
		}

		.proto-title {
			font-size: 1.45rem;
		}

		.proto-sub {
			font-size: 0.78rem;
		}

		.so-prompt {
			font-size: 0.98rem;
			padding: 0.18rem 0.75rem;
		}

		.so-helper {
			font-size: 0.74rem;
		}

		.feedback.so-feedback {
			font-size: 1.12rem;
			min-height: 1.6rem;
		}

		.so-stage {
			padding: 0.55rem 0.5rem 0.6rem;
			border-radius: 1.15rem;
			min-height: 0;
		}

		/* A mobile */
		.st-stage {
			min-height: 16.5rem;
		}

		.st-table {
			top: 5.9rem;
		}

		.st-window {
			left: 0.55rem;
			top: 0.5rem;
			width: 3.05rem;
			height: 3.5rem;
			border-width: 0.16rem;
		}

		.st-window-sun {
			right: 0.32rem;
			top: 0.36rem;
			width: 0.78rem;
			height: 0.78rem;
		}

		.st-window-cloud {
			top: 1.1rem;
			left: 0.28rem;
			width: 1rem;
			height: 0.42rem;
		}

		.st-window-cloud.c2 {
			top: 1.85rem;
			left: 1.3rem;
			width: 0.75rem;
			height: 0.32rem;
		}

		.st-window-bar.h {
			top: 1.75rem;
		}

		.st-plant {
			right: 1.15rem;
			top: 2.68rem;
			width: 2.6rem;
			height: 3.9rem;
			transform: scale(0.82);
			transform-origin: 50% 100%;
		}

		.st-books {
			right: 3.95rem;
			top: 4.62rem;
			transform: scale(0.8);
			transform-origin: 100% 100%;
		}

		.st-room {
			height: 5.4rem;
		}

		.st-bunny {
			font-size: 0.76rem;
		}

		.st-board {
			margin-top: 0.2rem;
			padding: 1.5rem 0.42rem 0.45rem;
			border-radius: 0.85rem;
		}

		.st-cards {
			gap: 0.4rem;
		}

		.st-card {
			padding: 0.2rem;
			border-width: 0.16rem;
			border-radius: 0.72rem;
		}

		.st-medal {
			top: -1.4rem;
			width: 1.7rem;
			height: 1.7rem;
			font-size: 0.9rem;
		}

		/* B mobile */
		.str-stage {
			min-height: 16.5rem;
		}

		.str-sun {
			top: 0.55rem;
			right: 4.15rem;
			width: 1.75rem;
			height: 1.75rem;
		}

		.str-cloud.c1 {
			top: 1rem;
			left: 34%;
			width: 2.3rem;
			height: 0.72rem;
		}

		.str-cloud.c1::before {
			width: 1.05rem;
			height: 1.05rem;
			left: 0.34rem;
			top: -0.44rem;
		}

		.str-cloud.c1::after {
			width: 0.75rem;
			height: 0.75rem;
			right: 0.36rem;
			top: -0.3rem;
		}

		.str-cloud.c2 {
			top: 2.15rem;
			right: 26%;
			width: 1.8rem;
			height: 0.6rem;
		}

		.str-hill {
			bottom: 2.2rem;
		}

		.str-hill.h1 {
			height: 2.8rem;
		}

		.str-hill.h2 {
			height: 2.1rem;
		}

		.str-fence {
			bottom: 2.55rem;
			height: 1rem;
			background: repeating-linear-gradient(90deg, #fff7e8 0 0.26rem, transparent 0.26rem 0.64rem);
		}

		.str-sign {
			top: 0.4rem;
			left: 0.5rem;
		}

		.str-sign b {
			font-size: 0.46rem;
			padding: 0.08rem 0.32rem;
		}

		.str-sign::after {
			height: 0.95rem;
		}

		.str-stationmaster {
			top: 0.25rem;
			right: 0.45rem;
			font-size: 0.72rem;
		}

		.str-train {
			gap: 0.15rem;
			padding: 0.2rem 0 0;
		}

		.str-engine {
			font-size: 0.56rem;
			margin-right: 0.02rem;
		}

		.str-slot {
			max-width: 5.4rem;
		}

		.str-wagon-roof {
			height: 0.46rem;
			margin: 0 0.18rem -0.06rem;
			border-width: 0.12rem;
		}

		.str-wagon-body {
			padding: 0.16rem;
			border-width: 0.15rem;
			border-radius: 0.6rem 0.6rem 0.42rem 0.42rem;
		}

		.str-wheels {
			padding: 0 0.55rem;
			margin-top: -0.1rem;
		}

		.str-wheels i {
			width: 0.85rem;
			height: 0.85rem;
			border-width: 0.12rem;
		}

		.str-pennant {
			top: -1.55rem;
			width: 1.6rem;
			height: 1.3rem;
		}

		.str-pennant b {
			width: 1.45rem;
			height: 0.92rem;
			font-size: 0.68rem;
		}

		.str-pennant::before {
			bottom: -0.22rem;
		}

		.str-platform {
			height: 2.4rem;
			margin: 0 -0.5rem -0.6rem;
			border-top-width: 0.2rem;
		}

		.str-platform::before {
			top: 0.4rem;
			height: 0.18rem;
			background: repeating-linear-gradient(90deg, #ffd66e 0 0.65rem, transparent 0.65rem 1.2rem);
		}

		/* C mobile */
		.pl-stage {
			min-height: 16.5rem;
		}

		.pl-sun {
			top: 0.55rem;
			right: 0.65rem;
			width: 1.85rem;
			height: 1.85rem;
		}

		.pl-cloud.c1 {
			top: 1rem;
			left: 35%;
			width: 2.3rem;
			height: 0.72rem;
		}

		.pl-cloud.c1::before {
			width: 1.05rem;
			height: 1.05rem;
			left: 0.34rem;
			top: -0.44rem;
		}

		.pl-cloud.c1::after {
			width: 0.75rem;
			height: 0.75rem;
			right: 0.36rem;
			top: -0.3rem;
		}

		.pl-cloud.c2 {
			top: 2.2rem;
			right: 30%;
			width: 1.7rem;
			height: 0.58rem;
		}

		.pl-hill.h1 {
			height: 4.6rem;
		}

		.pl-hill.h2 {
			height: 3.3rem;
		}

		.pl-bush.b1 {
			left: 3%;
			width: 2.8rem;
			height: 1.5rem;
		}

		.pl-bush.b2 {
			right: 5%;
			width: 2.2rem;
			height: 1.2rem;
		}

		.pl-flower {
			scale: 0.8;
			transform-origin: 50% 100%;
		}

		.pl-flower.f1 {
			left: 5%;
		}

		.pl-flower.f2 {
			left: 20%;
		}

		.pl-flower.f3 {
			right: 15%;
		}

		.pl-flower.f4 {
			right: 4%;
		}

		.pl-butterfly.bf1 {
			left: 30%;
			top: 3.6rem;
			scale: 0.8;
		}

		.pl-butterfly.bf2 {
			right: 30%;
			top: 2.8rem;
			scale: 0.68;
		}

		.pl-top {
			height: 4.1rem;
			padding-left: 0.25rem;
		}

		.pl-bunny {
			font-size: 0.74rem;
		}

		.pl-line-wrap {
			margin-top: 0.15rem;
			padding: 0 0.26rem;
		}

		.pl-post {
			width: 0.4rem;
			height: 4.4rem;
		}

		.pl-post.l {
			left: -0.3rem;
		}

		.pl-post.r {
			right: -0.3rem;
		}

		.pl-photos {
			gap: 0.4rem;
			padding: 1.25rem 0.05rem 0.15rem;
		}

		.pl-slot {
			max-width: 5.6rem;
		}

		.pl-peg {
			top: -0.52rem;
			width: 0.38rem;
			height: 0.95rem;
			margin-left: -0.19rem;
			border-width: 0.08rem;
		}

		.pl-photo-frame {
			padding: 0.22rem 0.22rem 0.86rem;
			border-width: 0.13rem;
			border-radius: 0.45rem;
		}

		.pl-photo-frame::after {
			bottom: 0.34rem;
			height: 0.12rem;
		}

		.pl-medal {
			top: -1.78rem;
			width: 1.7rem;
			height: 1.7rem;
			font-size: 0.9rem;
		}

		/* Done + tray + switcher mobile */
		.so-win-cue {
			width: 3.8rem;
			height: 3.8rem;
		}

		.so-win-art {
			width: 9.8rem;
		}

		.proto-done h2 {
			font-size: 1.3rem;
		}

		.proto-switcher {
			font-size: 0.72rem;
			gap: 0.35rem;
			padding: 0.28rem 0.35rem;
			max-width: calc(100vw - 0.6rem);
		}

		.proto-switcher-label {
			min-width: 0;
			overflow: hidden;
			text-overflow: ellipsis;
		}

		.proto-switcher-arrow {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1rem;
		}

		.proto-tray {
			padding: 0.8rem 0.75rem 0.85rem;
		}

		.cue-grid {
			gap: 0.3rem;
		}

		.cue-art {
			padding: 0.22rem;
			border-radius: 0.6rem;
		}

		.cue-item figcaption {
			font-size: 0.5rem;
		}

		.cue-item figcaption .cue-shared {
			font-size: 0.46rem;
			padding: 0.02rem 0.26rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.so-pip,
		.so-helper,
		.feedback.so-feedback {
			animation: none !important;
			transition: none !important;
		}

		.so-stage *,
		.so-stage *::before,
		.so-stage *::after {
			animation: none !important;
			transition: none !important;
		}

		.so-burst {
			display: none !important;
		}
	}
</style>
