<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Before or after redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards
	 * (mirroring BEF_LEVELS levels 1, 4, 7 and 10):
	 *   A Bunny's alphabet path (ap-) — tap the letter card that fills the stone
	 *     before or after the anchor; bunny hops to the filled neighbour stone.
	 *   B Missing-letter train (ml-) — tap the platform ticket that completes the
	 *     three-wagon letter train; the engine puffs and chugs one wheel-turn.
	 *   C Alphabet bookshelf (ab-) — tap the book-spine card that fills the gap
	 *     before or after the gold anchor book; the shelf glows.
	 * Letters are text/CSS cards; shared art only: BunnyFace happy + FruitArt
	 * (apple + watermelon win art). No new messages or art keys. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		BOOK_SPINES,
		DEMO_BOARDS,
		DEMO_FRUITS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		fruitArtKey,
		isPrototypeKey,
		letterWindow,
		mechanicConfig,
		trainWagons,
		type BeforeAfterDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/before-after-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';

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
			before: string;
			after: string;
			good: (board: BeforeAfterDemoBoard) => string;
			wrong: string;
		}
	> = {
		A: {
			before: 'Tap the letter card that comes just before the anchor stone.',
			after: 'Tap the letter card that comes just after the anchor stone.',
			good: (b) => `Yes! ${b.letter} → ${b.answer}. Bunny hopped to the ${b.side} stone!`,
			wrong: 'Oops! That is not the neighbour. Look at the alphabet and try again!'
		},
		B: {
			before: 'Tap the platform ticket for the letter just before the middle wagon.',
			after: 'Tap the platform ticket for the letter just after the middle wagon.',
			good: (b) => `Yes! ${b.letter} → ${b.answer}. The train is complete and chugs on!`,
			wrong: 'Oops! That ticket is not the neighbour. Try again!'
		},
		C: {
			before: 'Tap the book-spine card for the letter just before the gold book.',
			after: 'Tap the book-spine card for the letter just after the gold book.',
			good: (b) => `Yes! ${b.letter} → ${b.answer}. The gap book slid onto the shelf!`,
			wrong: 'Oops! That book is not the neighbour. Try again!'
		}
	};

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/before-after', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrong = $state<string | null>(null);
	let right = $state<string | null>(null);
	let misses = $state(0);
	let filled = $state<'before' | 'after' | 'none'>('none');

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(
		current.side === 'before' ? m.bef_prompt_before() : m.bef_prompt_after()
	);
	const hintText = $derived(current.side === 'before' ? m.bef_hint_before() : m.bef_hint_after());
	const slots = $derived(letterWindow(current));
	const wagons = $derived(trainWagons(current));
	const anchorSlot = $derived(slots.findIndex((slot) => slot.role === 'anchor'));
	const targetSlot = $derived(slots.findIndex((slot) => slot.role === current.side));
	const bunnySlot = $derived(correct ? targetSlot : anchorSlot);
	const bunnyLeft = $derived(`${((bunnySlot + 0.5) / slots.length) * 100}%`);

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
		wrong = null;
		right = null;
		misses = 0;
		filled = 'none';
	}

	function attempt(value: string): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			wrong = null;
			right = value;
			feedback = 'correct';
			filled = current.side;
			// Hold pip: stays empty briefly (instant under reduced motion), then fills.
			later(isReduced() ? 0 : PIP_DELAY_MS, () => {
				pips = pips.map((on, index) => (index === board ? true : on));
			});
			later(ADVANCE_MS, () => {
				pips = pips.map((on, index) => (index === board ? true : on));
				feedback = null;
				right = null;
				wrong = null;
				filled = 'none';
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
				} else {
					board += 1;
				}
			});
		} else {
			right = null;
			wrong = value;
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
		if (wrongActive) return copy.wrong;
		return current.side === 'before' ? copy.before : copy.after;
	});

	const statePanel = $derived.by(() => ({
		board: done ? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}` : `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		equation: done ? '—' : `${current.side} ${current.letter}`,
		progressLabel: 'Found',
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			right !== null
				? `Picked ${right} ✓`
				: wrong !== null
					? `Picked ${wrong} · not the neighbour`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="bef-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="bef-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done bef-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="bef-win-art" aria-hidden="true">
			<span class="bef-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="bef-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="bef-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Before or after redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Before or after — mechanics</h1>
		<p>
			Learning goal: <strong>{m.bef_desc()}</strong> Existing game: kind <code>choice</code> with
			letter cards, a localized prompt from the round's <code>side</code> — <code>bef_prompt_before</code>
			(<strong class="proto-prompt" data-prompt="before">“{m.bef_prompt_before()}”</strong>) and
			<code>bef_prompt_after</code>
			(<strong class="proto-prompt" data-prompt="after">“{m.bef_prompt_after()}”</strong>) — and hints
			<code>bef_hint_before</code>
			(<strong class="proto-hint">“{m.bef_hint_before()}”</strong>) and <code>bef_hint_after</code>
			(<strong class="proto-hint">“{m.bef_hint_after()}”</strong>). <code>BEF_LEVELS</code> sets the
			letter range, side mode, option count, upper/lower casing and tightness; <code>pickRounds</code>
			picks 3 rounds per level. This round prototypes three genuinely different mechanics over the
			same four demo boards mirroring the level ladder (levels 1, 4, 7, 10) and validated against
			<code>BEF_LEVELS</code>/<code>pickRounds</code> option rules: {#each DEMO_BOARDS as b, index (b.id)}{index >
					0
					? '; '
					: ''}Board {b.id} Level {b.level} / {b.casing} / {b.side} / anchor {b.letter} → answer
				{b.answer} / options {b.options.join(', ')}{/each}.
			<strong>A Bunny's alphabet path</strong>
			— a sunny garden stepping-stone path showing seven consecutive letters around the anchor (A..G
			window): the anchor stone is honey-highlighted with a wooden flag, both adjacent stones show
			<code>?</code> and the outer stones are labelled; the shared bunny sits on the anchor stone. Tap
			the wooden/flower letter card below and the right card fills the before/after neighbour stone
			green with the letter, the bunny hops there, a honey ribbon
			<code>letter → answer</code>, 6 sparks and a helper <code>Yes!</code> appear.
			<strong>B Missing-letter train</strong>
			— a sunny countryside station with a three-wagon letter train, stationmaster bunny, signal and
			platform: for <em>before</em> the wagons read <code>[?] [letter] [letter+1]</code>; for
			<em>after</em> they read <code>[letter−1] [letter] [?]</code>; the empty wagon is dashed with a
			<code>←</code>/<code>→</code> pennant and the options are platform tickets. The right ticket
			fills the wagon green with the answer, the engine puffs and chugs one wheel-turn, the signal
			turns green, a ribbon, 6 sparks and a bunny hop follow. <strong>C Alphabet bookshelf</strong> — a
			cozy reading room with a wooden alphabet bookshelf row of consecutive letter book spines around
			the tall gold anchor book; the adjacent gap on the asked side is an empty dashed book slot with
			<code>?</code>, outer books stay labelled and the bunny librarian peeks over the shelf. The right
			book-spine card fills the gap book green, the shelf glows, a ribbon, 6 sparks and a hop follow.
			Every right answer gives localized <code>correctTap</code> “Yes!”, 6 sparks, a green helper, a
			1040 ms honey-pip hold (the hold pip stays empty briefly, then fills; the board advances when
			the hold ends); every wrong answer gives localized <code>tryAgain</code> “Try again!” with a
			coral wobble and a 900 ms lock on options (no fail state, misses counted). The 4th-board win shows
			Confetti, realistic apple + watermelon in a dashed wooden frame, 3 stars and Play again. Shared
			art only: the shared bunny <code>face.happy</code> and the shared realistic <code>fruit.*</code>
			stickers — letters are text/CSS cards, no new art keys or messages in this mechanics round. Play
			all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Before or after mechanics">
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
				<h2 class="proto-title">{m.bef_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="bef-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="bef-pip" class:full={on}></span>
					{/each}
				</div>
				<p class="bef-prompt" data-side={current.side}>{promptText}</p>
				<p class="bef-hint">{hintText}</p>
				<p class="bef-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
				<p
					class="feedback bef-feedback"
					class:good={correct}
					class:retry={wrongActive}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Bunny's alphabet path ─────────────────────────────── -->
				<div
					class="bef-stage ap-stage"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-side={current.side}
					data-anchor={current.letter}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
					data-filled={filled}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ap-scene" aria-hidden="true">
							<span class="bef-sun ap-sun"></span>
							<span class="bef-cloud c1 ap-cloud c1"></span>
							<span class="bef-cloud c2 ap-cloud c2"></span>
							<span class="bef-hill ap-hill h1"></span>
							<span class="bef-hill ap-hill h2"></span>
							<span class="ap-flower f1"></span>
							<span class="ap-flower f2"></span>
							<span class="ap-flower f3"></span>
							<span class="ap-flower f4"></span>
						</div>
						<div class="ap-path">
							<span
								class="ap-bunny"
								class:hop={correct}
								class:on-target={correct}
								style={`--bunny-x:${bunnyLeft};`}
								aria-hidden="true"
							>
								<BunnyFace emotion="happy" i={board} />
							</span>
							{#each slots as slot (slot.index)}
								{@const isAnchor = slot.role === 'anchor'}
								{@const unknown = slot.role === 'before' || slot.role === 'after'}
								{@const target = slot.role === current.side}
								{@const showAnswer = correct && target}
								<span class="ap-slot">
									<span
										class="ap-stone"
										class:anchor={isAnchor}
										class:unknown={unknown && !showAnswer}
										class:good={showAnswer}
										data-stone={slot.index}
										data-role={slot.role}
										data-letter={slot.letter}
									>
										{#if isAnchor}
											<span class="ap-flag" aria-hidden="true"></span>
											<span class="ap-stone-letter">{slot.letter}</span>
										{:else if showAnswer}
											<span class="ap-stone-letter">{slot.letter}</span>
										{:else if unknown}
											<span class="ap-stone-q">?</span>
										{:else}
											<span class="ap-stone-letter">{slot.letter}</span>
										{/if}
									</span>
									{#if showAnswer}
										{@render sparks('ap-burst')}
									{/if}
								</span>
							{/each}
						</div>
						{#if correct}
							<span class="bef-ribbon ap-ribbon" aria-hidden="true">
								{current.letter} → {current.answer}
							</span>
						{/if}
						<div class="bef-cards ap-cards" role="group" aria-label={promptText}>
							{#each current.options as option (option)}
								<button
									type="button"
									class="bef-option ap-option"
									class:good={correct && right === option}
									class:wrong={wrongActive && wrong === option}
									data-option={option}
									disabled={feedback !== null}
									aria-label={`Letter ${option}`}
									onclick={() => attempt(option)}
								>
									<span class="bef-option-letter">{option}</span>
									{#if correct && right === option}
										<span class="bef-check" aria-hidden="true">✓</span>
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Missing-letter train ──────────────────────────────── -->
				<div
					class="bef-stage ml-stage"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-side={current.side}
					data-anchor={current.letter}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
					data-filled={filled}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ml-scene" aria-hidden="true">
							<span class="bef-sun ml-sun"></span>
							<span class="bef-cloud c1 ml-cloud c1"></span>
							<span class="bef-cloud c2 ml-cloud c2"></span>
							<span class="bef-hill ml-hill h1"></span>
							<span class="bef-hill ml-hill h2"></span>
							<span class="ml-fence"></span>
						</div>
						<div class="ml-yard">
							<div class="ml-stationmaster" class:hop={correct} aria-hidden="true">
								<span class="ml-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
								<span class="ml-cap"><i></i></span>
							</div>
							<div class="ml-train" class:chug={correct} aria-hidden="true">
								<div class="ml-engine">
									<span class="ml-cab"><i class="ml-cab-window"></i></span>
									<span class="ml-boiler">
										<i class="ml-band b1"></i>
										<i class="ml-band b2"></i>
										<i class="ml-lamp"></i>
									</span>
									<span class="ml-chimney"></span>
									<span class="ml-puffs"><i class="p1"></i><i class="p2"></i><i class="p3"></i></span>
									<span class="ml-wheel w1"></span>
									<span class="ml-wheel w2"></span>
									<span class="ml-wheel w3"></span>
								</div>
								{#each wagons as wagon (wagon.index)}
									{@const isTarget = wagon.role === current.side}
									{@const showAnswer = correct && isTarget}
									<div
										class="ml-wagon"
										class:w0={wagon.index === 0}
										class:w1={wagon.index === 1}
										class:w2={wagon.index === 2}
										class:anchor={wagon.role === 'anchor'}
										class:empty={wagon.empty && !showAnswer}
										class:good={showAnswer}
										data-wagon={wagon.index}
										data-role={wagon.role}
									>
										{#if wagon.empty && !showAnswer}
											<span class="ml-pennant" aria-hidden="true">
												{current.side === 'before' ? '←' : '→'}
											</span>
										{/if}
										<span class="ml-roof" aria-hidden="true"></span>
										<span class="ml-wagon-body">
											<span class="ml-wagon-letter">
												{showAnswer ? current.answer : wagon.text}
											</span>
										</span>
										{#if showAnswer}
											{@render sparks('ml-burst')}
										{/if}
									</div>
								{/each}
							</div>
							<div class="ml-signal" class:go={correct} aria-hidden="true">
								<span class="ml-signal-post"></span>
								<span class="ml-light red"></span>
								<span class="ml-light green"></span>
							</div>
						</div>
						<div class="ml-platform" aria-hidden="true"><span>PLATFORM 1</span></div>
						{#if correct}
							<span class="bef-ribbon ml-ribbon" aria-hidden="true">
								{current.letter} → {current.answer}
							</span>
						{/if}
						<div class="bef-cards ml-tickets" role="group" aria-label={promptText}>
							{#each current.options as option (option)}
								<button
									type="button"
									class="bef-option ml-option"
									class:good={correct && right === option}
									class:wrong={wrongActive && wrong === option}
									data-option={option}
									disabled={feedback !== null}
									aria-label={`Letter ${option}`}
									onclick={() => attempt(option)}
								>
									<span class="bef-option-letter">{option}</span>
									{#if correct && right === option}
										<span class="bef-check" aria-hidden="true">✓</span>
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Alphabet bookshelf ────────────────────────────────── -->
				<div
					class="bef-stage ab-stage"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-side={current.side}
					data-anchor={current.letter}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
					data-filled={filled}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ab-scene" aria-hidden="true">
							<span class="ab-lamp"></span>
							<span class="ab-frame"><i>ABC</i></span>
							<span class="ab-rug"></span>
						</div>
						<div class="ab-shelf-wrap">
							<div class="ab-bunny" class:hop={correct} aria-hidden="true">
								<span class="ab-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
								<span class="ab-glasses"><i></i><i></i></span>
							</div>
							<div class="ab-shelf" class:glow={correct}>
								<div class="ab-books">
									{#each slots as slot (slot.index)}
										{@const isAnchor = slot.role === 'anchor'}
										{@const target = slot.role === current.side}
										{@const showAnswer = correct && target}
										<span class="ab-slot">
											{#if target && !correct}
												<span class="ab-gap" data-slot={slot.index} data-role={slot.role}>
													<span class="ab-gap-q">?</span>
												</span>
											{:else if showAnswer}
												<span
													class="ab-book gap-fill good"
													data-slot={slot.index}
													data-role={slot.role}
												>
													<span class="ab-book-band"></span>
													<span class="ab-book-letter">{slot.letter}</span>
													{@render sparks('ab-burst')}
												</span>
											{:else}
												<span
													class="ab-book"
													class:anchor={isAnchor}
													data-slot={slot.index}
													data-role={slot.role}
													style={`--spine:${BOOK_SPINES[slot.index % BOOK_SPINES.length]};`}
												>
													<span class="ab-book-band"></span>
													<span class="ab-book-letter">{slot.letter}</span>
												</span>
											{/if}
										</span>
									{/each}
								</div>
							</div>
						</div>
						{#if correct}
							<span class="bef-ribbon ab-ribbon" aria-hidden="true">
								{current.letter} → {current.answer}
							</span>
						{/if}
						<div class="bef-cards ab-cards" role="group" aria-label={promptText}>
							{#each current.options as option (option)}
								<button
									type="button"
									class="bef-option ab-option"
									class:good={correct && right === option}
									class:wrong={wrongActive && wrong === option}
									data-option={option}
									disabled={feedback !== null}
									aria-label={`Letter ${option}`}
									onclick={() => attempt(option)}
								>
									<span class="bef-option-letter">{option}</span>
									{#if correct && right === option}
										<span class="bef-check" aria-hidden="true">✓</span>
									{/if}
								</button>
							{/each}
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
					<dt>Equation</dt>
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

	<section class="proto-tray" aria-label="Shared art in Before or after">
		<h2>
			Shared art reused
			<small>
				10 approved realistic <code>fruit.*</code> stickers fill the tray and the apple + watermelon
				win card; the shared bunny <code>face.happy</code> is the mascot — letters are text/CSS
				cards, no new art keys or messages in this mechanics round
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
	.bef-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.42rem;
		margin: 0.15rem auto 0.42rem;
	}

	.bef-pip {
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #fffaf0;
		border: 0.2rem solid #e6c48c;
		box-shadow: inset 0 0.1rem 0.15rem rgba(120, 80, 20, 0.12);
		transition:
			background 220ms ease,
			border-color 220ms ease,
			transform 220ms ease,
			box-shadow 220ms ease;
	}

	.bef-pip.full {
		background: rgb(255, 214, 110);
		border-color: #e0a12c;
		transform: scale(1.08);
		box-shadow: 0 0 0 0.18rem rgba(245, 166, 35, 0.25);
	}

	.bef-prompt {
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

	.bef-hint {
		margin: 0 auto 0.4rem;
		text-align: center;
		font-size: 0.82rem;
		font-style: italic;
		color: var(--ink-soft);
	}

	.bef-helper {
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

	.bef-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.bef-helper.retry {
		background: rgb(253, 236, 235);
		color: rgb(185, 58, 52);
	}

	.feedback.bef-feedback {
		min-height: 1.85rem;
		margin: 0.1rem 0 0.3rem;
		font-size: 1.3rem;
		line-height: 1.4;
	}

	/* ── Shared stage, scene, ribbon, sparks ───────────────────────────────── */
	.bef-stage {
		position: relative;
		overflow: hidden;
		border-radius: 1.4rem;
		border: 2px solid #e6d2b0;
		padding: 0.7rem 0.75rem 0.8rem;
		min-height: 20.5rem;
		display: flex;
		flex-direction: column;
	}

	.ap-stage[data-phase='done'],
	.ml-stage[data-phase='done'],
	.ab-stage[data-phase='done'] {
		min-height: 0;
		padding: 0.35rem 0.3rem 0.4rem;
		display: block;
		background: transparent;
		border-color: transparent;
		box-shadow: none;
	}

	.ap-scene,
	.ml-scene,
	.ab-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.bef-sun {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 70%);
		box-shadow:
			0 0 0 0.32rem rgba(255, 214, 74, 0.25),
			0 0 1.3rem rgba(255, 200, 60, 0.68);
		animation: bef-sun-pulse 3.4s ease-in-out infinite;
	}

	.bef-cloud {
		position: absolute;
		height: 1.05rem;
		border-radius: 999px;
		background: #fff;
		opacity: 0.93;
		animation: bef-cloud-drift 7s ease-in-out infinite alternate;
	}

	.bef-cloud::before,
	.bef-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #fff;
	}

	.bef-cloud.c1::before {
		width: 1.5rem;
		height: 1.5rem;
		left: 0.5rem;
		top: -0.62rem;
	}

	.bef-cloud.c1::after {
		width: 1.1rem;
		height: 1.1rem;
		right: 0.55rem;
		top: -0.45rem;
	}

	.bef-cloud.c2 {
		height: 0.85rem;
		animation-duration: 8.5s;
		animation-direction: alternate-reverse;
	}

	.bef-cloud.c2::before {
		width: 1.15rem;
		height: 1.15rem;
		left: 0.4rem;
		top: -0.5rem;
	}

	.bef-cloud.c2::after {
		width: 0.85rem;
		height: 0.85rem;
		right: 0.4rem;
		top: -0.32rem;
	}

	.bef-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.bef-ribbon {
		position: absolute;
		z-index: 8;
		top: 0.5rem;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.16rem 0.85rem 0.2rem;
		border-radius: 999px;
		background: linear-gradient(#ffd66e, #f5a623);
		color: #5a3416;
		font-weight: 800;
		font-size: 1.12rem;
		letter-spacing: 0.03em;
		line-height: 1.3;
		border: 0.14rem solid #fff7e6;
		box-shadow:
			0 0.24rem 0 #c4841a,
			0 0.45rem 0.9rem rgba(120, 70, 20, 0.25);
		white-space: nowrap;
		pointer-events: none;
		animation: bef-ribbon-pop 320ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.ap-ribbon {
		left: auto;
		right: 0.55rem;
		transform: none;
	}

	.bef-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 9;
		pointer-events: none;
	}

	.bef-spark {
		position: absolute;
		left: -0.28rem;
		top: -0.28rem;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #ffd66e;
		box-shadow: 0 0 0.35rem rgba(255, 200, 80, 0.9);
		opacity: 0;
		animation: bef-spark 640ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.bef-spark:nth-child(2n) {
		width: 0.46rem;
		height: 0.46rem;
		border-radius: 0.12rem;
		background: #fff7e6;
	}

	.bef-spark:nth-child(3n) {
		background: #f5a623;
	}

	/* ── Shared option cards ───────────────────────────────────────────────── */
	.bef-cards {
		position: relative;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.7rem;
		margin-top: auto;
		padding-top: 0.7rem;
	}

	.bef-option {
		position: relative;
		display: grid;
		place-items: center;
		cursor: pointer;
		font: inherit;
		color: inherit;
		line-height: 1;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			transform 140ms ease,
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease,
			box-shadow 160ms ease;
	}

	.bef-option:disabled {
		cursor: default;
	}

	.bef-option:not(:disabled):active {
		transform: translateY(2px) scale(0.98);
	}

	.bef-option-letter {
		position: relative;
		z-index: 1;
	}

	.bef-check {
		position: absolute;
		top: -0.55rem;
		right: -0.5rem;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: #4f9d53;
		color: #fff;
		font-size: 0.95rem;
		font-weight: 800;
		border: 2px solid #fffdf7;
		box-shadow: 0 0.12rem 0.25rem rgba(40, 80, 40, 0.3);
		animation: bef-pop 300ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	/* ── A — Bunny's alphabet path ─────────────────────────────────────────── */
	.ap-stage {
		--bunny-rest: 1.2rem;
		--bunny-target: 1.75rem;
		background: linear-gradient(#bfe8ff 0%, #e6f7ff 44%, #d7f2c0 44%, #aee27e 100%);
		border-color: #b9d99a;
	}

	.ap-sun {
		top: 1.1rem;
		right: 6.6rem;
		width: 2.8rem;
		height: 2.8rem;
	}

	.ap-cloud.c1 {
		top: 1.4rem;
		left: 8%;
		width: 3.4rem;
	}

	.ap-cloud.c2 {
		top: 3rem;
		right: 32%;
		width: 2.5rem;
	}

	.ap-hill.h1 {
		left: -10%;
		bottom: 44%;
		width: 64%;
		height: 4rem;
		background: #b6e78c;
	}

	.ap-hill.h2 {
		right: -12%;
		bottom: 44%;
		width: 68%;
		height: 4.8rem;
		background: #a3de76;
	}

	.ap-flower {
		position: absolute;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: radial-gradient(circle, #f5a623 0 26%, #fff 28% 60%, transparent 62%);
		filter: drop-shadow(0 0.08rem 0.08rem rgba(60, 100, 30, 0.3));
		animation: bef-sway 3.2s ease-in-out infinite alternate;
	}

	.ap-flower.f1 {
		left: 5%;
		top: 46%;
	}

	.ap-flower.f2 {
		left: 17%;
		top: 52%;
		animation-delay: 0.5s;
	}

	.ap-flower.f3 {
		right: 7%;
		top: 48%;
		animation-delay: 0.9s;
	}

	.ap-flower.f4 {
		right: 20%;
		top: 53%;
		animation-delay: 0.3s;
	}

	.ap-path {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		align-items: end;
		padding: 3.45rem 0 0;
		min-height: 8.2rem;
	}

	.ap-slot {
		position: relative;
		display: flex;
		justify-content: center;
		align-items: flex-end;
	}

	.ap-stone {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.4rem;
		height: 3.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 28%, #f6f2ea, #d9d2c5 72%);
		border: 0.18rem solid #b9b1a1;
		box-shadow:
			inset 0 -0.28rem 0 #b3a996,
			0 0.22rem 0 rgba(80, 60, 30, 0.24);
		color: #6c5c4d;
		font-weight: 800;
		font-size: 1.6rem;
		line-height: 1;
		transition:
			background 200ms ease,
			border-color 200ms ease,
			color 200ms ease,
			box-shadow 200ms ease;
	}

	.ap-stone.anchor {
		width: 4.55rem;
		height: 3.95rem;
		background: radial-gradient(circle at 36% 28%, #fff0c2, #ffd066 74%);
		border-color: #c9882c;
		color: #6b3f0c;
		box-shadow:
			inset 0 -0.28rem 0 #dba33c,
			0 0 0 0.22rem rgba(245, 166, 35, 0.32),
			0 0.22rem 0 rgba(110, 70, 20, 0.28);
	}

	.ap-stone.unknown {
		background: #fffaf0;
		border-style: dashed;
		border-color: #c08a45;
		color: #b9803b;
		box-shadow:
			inset 0 -0.2rem 0 rgba(210, 170, 110, 0.28),
			0 0.2rem 0 rgba(120, 80, 30, 0.16);
		animation: bef-pulse 1.8s ease-in-out infinite;
	}

	.ap-stone.good {
		background: radial-gradient(circle at 36% 28%, #e9fbe3, #b6e6ac 74%);
		border-style: solid;
		border-color: #4f9d53;
		color: #2d6b32;
		box-shadow:
			0 0 0 0.22rem rgba(95, 174, 98, 0.3),
			inset 0 -0.28rem 0 #8bc984,
			0 0.22rem 0 rgba(50, 100, 50, 0.22);
		animation: bef-pop 380ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.ap-flag {
		position: absolute;
		right: -0.1rem;
		bottom: 88%;
		width: 0.2rem;
		height: 2rem;
		border-radius: 0.1rem;
		background: linear-gradient(#a06b3a, #7a4a22);
		pointer-events: none;
	}

	.ap-flag::before {
		content: '';
		position: absolute;
		left: 0.2rem;
		top: 0.1rem;
		border-left: 0.95rem solid #e4574f;
		border-top: 0.36rem solid transparent;
		border-bottom: 0.36rem solid transparent;
		filter: drop-shadow(0 0.08rem 0.1rem rgba(80, 40, 20, 0.25));
	}

	.ap-flag::after {
		content: '';
		position: absolute;
		left: -0.11rem;
		top: -0.18rem;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fff7e8;
	}

	.ap-bunny {
		position: absolute;
		z-index: 3;
		top: var(--bunny-rest);
		left: var(--bunny-x);
		width: 3rem;
		height: 3.05rem;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.ap-bunny.on-target {
		top: var(--bunny-target);
	}

	.ap-bunny.hop {
		transition:
			left 380ms cubic-bezier(0.34, 1.56, 0.64, 1),
			top 380ms ease;
		animation: ap-hop 480ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.ap-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ap-option {
		width: 4.9rem;
		height: 4.5rem;
		border-radius: 1rem;
		border: 0.16rem solid #a56a35;
		background: linear-gradient(#e8b97b, #cf9455);
		box-shadow:
			inset 0 0 0 0.2rem #fff4df,
			0 0.28rem 0 #8a5c30;
		color: #5a3416;
		font-size: 2.3rem;
		font-weight: 800;
	}

	.ap-option::before {
		content: '';
		position: absolute;
		top: -0.5rem;
		left: -0.35rem;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(circle, #f5a623 0 26%, #fff 28% 62%, #f4a3a3 64% 100%);
		border: 2px solid #fff7e8;
		box-shadow: 0 0.12rem 0.2rem rgba(120, 70, 20, 0.25);
	}

	/* ── B — Missing-letter train ──────────────────────────────────────────── */
	.ml-stage {
		background: linear-gradient(#bfe8ff 0%, #e9f7ff 45%, #d3efb6 45%, #a9dd7c 100%);
		border-color: #b9d99a;
	}

	.ml-sun {
		top: 0.9rem;
		left: 1.3rem;
		width: 2.6rem;
		height: 2.6rem;
	}

	.ml-cloud.c1 {
		top: 1.2rem;
		left: 25%;
		width: 3rem;
	}

	.ml-cloud.c2 {
		top: 2.6rem;
		right: 11%;
		width: 2.4rem;
	}

	.ml-hill.h1 {
		left: -12%;
		bottom: 42%;
		width: 64%;
		height: 3.8rem;
		background: #b6e78c;
	}

	.ml-hill.h2 {
		right: -14%;
		bottom: 42%;
		width: 68%;
		height: 4.6rem;
		background: #a3de76;
	}

	.ml-fence {
		position: absolute;
		left: 3%;
		right: 3%;
		bottom: 43%;
		height: 1.5rem;
		background: repeating-linear-gradient(
			90deg,
			#fff7e8 0 0.32rem,
			transparent 0.32rem 0.92rem
		);
		opacity: 0.95;
	}

	.ml-fence::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 38%;
		height: 0.22rem;
		border-radius: 999px;
		background: #fff7e8;
	}

	.ml-yard {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.55rem;
		padding: 4.7rem 0.35rem 0;
	}

	.ml-stationmaster {
		position: relative;
		flex: none;
		width: 3.5rem;
		height: 4.5rem;
		margin-bottom: 0.1rem;
	}

	.ml-bunny-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ml-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ml-cap {
		position: absolute;
		left: 50%;
		top: 1.05rem;
		width: 1.75rem;
		height: 0.7rem;
		transform: translateX(-50%) rotate(-4deg);
		border-radius: 0.5rem 0.5rem 0.18rem 0.18rem;
		background: linear-gradient(#3f6fa8, #2c5486);
		border: 2px solid #224168;
		box-shadow: 0 0.1rem 0 rgba(30, 50, 80, 0.3);
		pointer-events: none;
	}

	.ml-cap i {
		position: absolute;
		left: -0.18rem;
		bottom: -0.2rem;
		width: 2rem;
		height: 0.28rem;
		border-radius: 999px;
		background: #224168;
	}

	.ml-cap::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.12rem;
		width: 0.34rem;
		height: 0.34rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #ffd66e;
		border: 1.5px solid #b9803b;
	}

	.ml-stationmaster.hop {
		animation: ml-hop 480ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.ml-train {
		position: relative;
		display: flex;
		align-items: flex-end;
		gap: 0.28rem;
		flex: none;
	}

	.ml-engine {
		position: relative;
		flex: none;
		width: 4.6rem;
		height: 4.2rem;
	}

	.ml-cab {
		position: absolute;
		left: 0;
		bottom: 0.72rem;
		width: 2.2rem;
		height: 2.75rem;
		border-radius: 0.5rem 0.5rem 0.18rem 0.18rem;
		background: linear-gradient(#e4574f, #c9423c);
		border: 0.14rem solid #a8322d;
		box-shadow: inset 0 -0.2rem 0 rgba(120, 30, 25, 0.25);
	}

	.ml-cab-window {
		position: absolute;
		left: 50%;
		top: 0.42rem;
		width: 1.05rem;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 0.28rem;
		background: linear-gradient(#e6f7ff, #bfe3ff);
		border: 0.14rem solid #8b2b26;
		box-shadow: inset 0 0 0 0.1rem #fff7e6;
	}

	.ml-boiler {
		position: absolute;
		left: 1.9rem;
		bottom: 0.78rem;
		width: 2.65rem;
		height: 1.7rem;
		border-radius: 0.35rem 1rem 0.4rem 0.35rem;
		background: linear-gradient(#5aa9e6, #3a7fbd);
		border: 0.14rem solid #2a5d92;
		box-shadow: inset 0 -0.2rem 0 rgba(30, 70, 110, 0.25);
	}

	.ml-band {
		position: absolute;
		top: -0.14rem;
		bottom: -0.14rem;
		width: 0.24rem;
		background: #ffd66e;
		border-left: 1.5px solid #c78f2a;
		border-right: 1.5px solid #c78f2a;
	}

	.ml-band.b1 {
		left: 0.5rem;
	}

	.ml-band.b2 {
		left: 1.25rem;
	}

	.ml-lamp {
		position: absolute;
		right: 0.08rem;
		top: 50%;
		width: 0.62rem;
		height: 0.62rem;
		transform: translateY(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff6c8, #ffd24a);
		border: 2px solid #c78f2a;
	}

	.ml-chimney {
		position: absolute;
		left: 2.45rem;
		bottom: 2.1rem;
		width: 0.62rem;
		height: 1.25rem;
		border-radius: 0.12rem 0.12rem 0 0;
		background: linear-gradient(#3a7fbd, #2a5d92);
		border: 2px solid #21496f;
		border-bottom: none;
	}

	.ml-chimney::before {
		content: '';
		position: absolute;
		left: -0.2rem;
		right: -0.2rem;
		top: -0.26rem;
		height: 0.34rem;
		border-radius: 0.2rem;
		background: #21496f;
	}

	.ml-puffs {
		position: absolute;
		left: 2.76rem;
		bottom: 3.25rem;
		width: 1.8rem;
		height: 1.8rem;
		pointer-events: none;
	}

	.ml-puffs i {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #ffffff, #e3eef5 75%);
		opacity: 0;
		animation: ml-puff 2.8s ease-in-out infinite;
	}

	.ml-puffs .p1 {
		left: 0;
		bottom: 0;
		width: 0.75rem;
		height: 0.75rem;
	}

	.ml-puffs .p2 {
		left: 0.35rem;
		bottom: 0.5rem;
		width: 0.95rem;
		height: 0.95rem;
		animation-delay: 0.5s;
	}

	.ml-puffs .p3 {
		left: 0.1rem;
		bottom: 1rem;
		width: 0.7rem;
		height: 0.7rem;
		animation-delay: 1s;
	}

	.ml-train.chug .ml-engine {
		animation: ml-chug 820ms ease 1;
	}

	.ml-train.chug .ml-wheel {
		animation: ml-spin 820ms cubic-bezier(0.4, 0, 0.3, 1) 1;
	}

	.ml-train.chug .ml-puffs i {
		animation: ml-puff-chug 820ms ease-out both;
	}

	.ml-train.chug .ml-puffs .p2 {
		animation-delay: 90ms;
	}

	.ml-train.chug .ml-puffs .p3 {
		animation-delay: 180ms;
	}

	.ml-wheel {
		position: absolute;
		bottom: 0;
		border-radius: 50%;
		border: 2px solid #2f201b;
		background:
			radial-gradient(circle, #f5c26b 0 24%, transparent 25%),
			repeating-conic-gradient(#f1c98f 0 12deg, transparent 12deg 45deg), #4a342e;
	}

	.ml-wheel.w1 {
		left: 0.3rem;
		width: 1.05rem;
		height: 1.05rem;
	}

	.ml-wheel.w2 {
		left: 1.45rem;
		width: 1.15rem;
		height: 1.15rem;
	}

	.ml-wheel.w3 {
		left: 2.95rem;
		width: 0.9rem;
		height: 0.9rem;
	}

	.ml-wagon {
		position: relative;
		flex: none;
		width: 4.9rem;
		height: 4rem;
	}

	.ml-wagon::before,
	.ml-wagon::after {
		content: '';
		position: absolute;
		bottom: 0;
		z-index: 2;
		width: 1.02rem;
		height: 1.02rem;
		border-radius: 50%;
		border: 2px solid #2f201b;
		background:
			radial-gradient(circle, #f5c26b 0 24%, transparent 25%),
			repeating-conic-gradient(#f1c98f 0 12deg, transparent 12deg 45deg), #4a342e;
	}

	.ml-wagon::before {
		left: 0.8rem;
	}

	.ml-wagon::after {
		right: 0.8rem;
	}

	.ml-train.chug .ml-wagon::before,
	.ml-train.chug .ml-wagon::after {
		animation: ml-spin 820ms cubic-bezier(0.4, 0, 0.3, 1) 1;
	}

	.ml-roof {
		position: absolute;
		top: 0.06rem;
		left: -0.1rem;
		right: -0.1rem;
		z-index: 2;
		height: 0.58rem;
		border-radius: 0.36rem 0.36rem 0.16rem 0.16rem;
		background: #5f9fd4;
		border: 0.14rem solid #2f5f88;
		border-bottom: none;
	}

	.ml-wagon-body {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.48rem;
		bottom: 0.58rem;
		z-index: 1;
		display: grid;
		place-items: center;
		border-radius: 0.55rem;
		border: 0.16rem solid #2f5f88;
		background: linear-gradient(#d6efff, #a9d6f7);
		color: #2f5f88;
		box-shadow:
			inset 0 0 0 0.16rem rgba(255, 255, 255, 0.7),
			inset 0 -0.25rem 0 rgba(40, 90, 130, 0.18);
		transition:
			background 180ms ease,
			border-color 180ms ease,
			color 180ms ease,
			box-shadow 180ms ease;
	}

	.ml-wagon-letter {
		font-weight: 800;
		font-size: 2.05rem;
		line-height: 1;
	}

	.ml-wagon.w1 .ml-wagon-body {
		border-color: #b9803b;
		background: linear-gradient(#fff3cf, #ffd978);
		color: #6b3f0c;
		box-shadow:
			inset 0 0 0 0.16rem rgba(255, 255, 255, 0.75),
			inset 0 -0.25rem 0 rgba(180, 120, 30, 0.22);
	}

	.ml-wagon.w1 .ml-roof {
		border-color: #b9803b;
		background: #e9a93a;
	}

	.ml-wagon.w2 .ml-wagon-body {
		border-color: #4d8a4f;
		background: linear-gradient(#e6f9dc, #bfe7ae);
		color: #2d6b32;
		box-shadow:
			inset 0 0 0 0.16rem rgba(255, 255, 255, 0.75),
			inset 0 -0.25rem 0 rgba(50, 110, 55, 0.2);
	}

	.ml-wagon.w2 .ml-roof {
		border-color: #4d8a4f;
		background: #7fb96a;
	}

	.ml-wagon.anchor .ml-wagon-body {
		box-shadow:
			inset 0 0 0 0.16rem rgba(255, 255, 255, 0.78),
			0 0 0 0.16rem rgba(245, 166, 35, 0.45);
	}

	.ml-wagon.empty .ml-wagon-body {
		background: rgba(255, 250, 240, 0.94);
		border-style: dashed;
		border-color: #c08a45;
		color: #b9803b;
		box-shadow: none;
		animation: bef-pulse 1.8s ease-in-out infinite;
	}

	.ml-wagon.good .ml-wagon-body {
		border-style: solid;
		border-color: #4f9d53;
		background: linear-gradient(#e3f7dc, #bfe9b6);
		color: #2d6b32;
		box-shadow:
			inset 0 0 0 0.16rem #f6fff2,
			0 0 0 0.2rem rgba(95, 174, 98, 0.32);
		animation: bef-pop 380ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.ml-pennant {
		position: absolute;
		left: 50%;
		top: -1.12rem;
		z-index: 4;
		transform: translateX(-50%);
		padding: 0.05rem 0.62rem 0.08rem 0.45rem;
		border-radius: 0.35rem 0.7rem 0.7rem 0.35rem;
		background: #f5a623;
		color: #5a3416;
		font-size: 0.88rem;
		font-weight: 800;
		line-height: 1.25;
		border: 0.12rem solid #fff7e6;
		box-shadow: 0 0.16rem 0 #c4841a;
		pointer-events: none;
	}

	.ml-pennant::before {
		content: '';
		position: absolute;
		left: 0.34rem;
		top: 100%;
		width: 0.14rem;
		height: 0.52rem;
		background: #8a5c30;
		border-radius: 0 0 0.08rem 0.08rem;
	}

	.ml-burst {
		top: 46%;
	}

	.ml-platform {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		height: 1.05rem;
		margin: 0.1rem 0.35rem 0;
		padding-left: 0.8rem;
		border-radius: 0.35rem;
		border-top: 0.2rem solid #f6d29a;
		background: repeating-linear-gradient(90deg, #e0aa66 0 2rem, #cf9455 2rem 2.12rem);
		box-shadow: 0 0.22rem 0 #9b6a34;
	}

	.ml-platform span {
		padding: 0.02rem 0.4rem;
		border-radius: 0.25rem;
		border: 1px solid #c99a5e;
		background: #fff7e6;
		color: #6b431c;
		font-size: 0.56rem;
		font-weight: 800;
		letter-spacing: 0.12em;
		line-height: 1.4;
	}

	.ml-signal {
		position: relative;
		flex: none;
		width: 1.35rem;
		height: 4rem;
		margin-bottom: 0.2rem;
	}

	.ml-signal-post {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.3rem;
		height: 3.2rem;
		transform: translateX(-50%);
		border-radius: 0.15rem;
		background: linear-gradient(#8a96a8, #5f6b7c);
	}

	.ml-signal-post::before {
		content: '';
		position: absolute;
		left: -0.35rem;
		top: -0.2rem;
		width: 1rem;
		height: 2.2rem;
		border-radius: 0.45rem;
		background: #3b4658;
		border: 2px solid #2a3342;
	}

	.ml-light {
		position: absolute;
		left: 50%;
		width: 0.52rem;
		height: 0.52rem;
		transform: translateX(-50%);
		border-radius: 50%;
		border: 2px solid #2a3342;
	}

	.ml-light.red {
		top: 0.8rem;
		background: #e4574f;
		box-shadow: 0 0 0.4rem rgba(228, 87, 79, 0.8);
	}

	.ml-light.green {
		top: 1.65rem;
		background: #5b6b58;
	}

	.ml-signal.go .ml-light.red {
		background: #7c5a57;
		box-shadow: none;
	}

	.ml-signal.go .ml-light.green {
		background: #59c463;
		box-shadow: 0 0 0.55rem rgba(89, 196, 99, 0.9);
		animation: ml-signal-glow 700ms ease-in-out infinite alternate;
	}

	.ml-tickets {
		margin-top: 0.15rem;
		padding-top: 0.55rem;
		gap: 0.75rem;
	}

	.ml-option {
		width: 4.7rem;
		height: 3.8rem;
		padding-left: 0.5rem;
		border-radius: 0.55rem;
		border: 0.16rem solid #d9b47a;
		background: linear-gradient(#fffaf0, #ffefd2);
		box-shadow:
			0 0.25rem 0 #b48a52,
			inset 0 0 0 0.14rem #fffdf7;
		color: #7a4a22;
		font-size: 2.05rem;
		font-weight: 800;
	}

	.ml-option::before {
		content: '';
		position: absolute;
		left: 0.62rem;
		top: 0.32rem;
		bottom: 0.32rem;
		border-left: 2px dashed #d9b47a;
	}

	.ml-option::after {
		content: '';
		position: absolute;
		left: 0.26rem;
		top: 0.42rem;
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: #f0dbb6;
		box-shadow: inset 0 0 0 2px #c9a26a;
	}

	/* ── C — Alphabet bookshelf ────────────────────────────────────────────── */
	.ab-stage {
		background:
			radial-gradient(circle at 14% 10%, rgba(255, 224, 160, 0.6), transparent 42%),
			repeating-linear-gradient(90deg, rgba(150, 100, 60, 0.07) 0 2.1rem, transparent 2.1rem 4.2rem),
			linear-gradient(#f9ead2 0%, #f2d9b5 60%, #e2bd8c 100%);
		border-color: #e2c294;
	}

	.ab-lamp {
		position: absolute;
		left: 1.3rem;
		top: 0;
		width: 2.4rem;
		height: 3rem;
	}

	.ab-lamp::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 1.1rem;
		transform: translateX(-50%);
		background: #8a5c30;
	}

	.ab-lamp::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 1rem;
		width: 2.1rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border-radius: 0.9rem 0.9rem 0.35rem 0.35rem;
		background: linear-gradient(#ffd66e, #f0a92a);
		border: 2px solid #c4841a;
		box-shadow: 0 0 1.1rem rgba(255, 200, 90, 0.75);
		animation: ab-lamp-glow 3.2s ease-in-out infinite alternate;
	}

	.ab-frame {
		position: absolute;
		right: 23%;
		top: 1.1rem;
		width: 3.1rem;
		height: 2.2rem;
		display: grid;
		place-items: center;
		transform: rotate(-2deg);
		border-radius: 0.3rem;
		border: 0.22rem solid #a56a35;
		background: #fff7e6;
		box-shadow:
			inset 0 0 0 0.12rem #e2bd8c,
			0 0.15rem 0.3rem rgba(90, 55, 20, 0.2);
	}

	.ab-frame i {
		font-style: normal;
		font-weight: 800;
		font-size: 0.8rem;
		letter-spacing: 0.12em;
		color: #c9423c;
	}

	.ab-rug {
		position: absolute;
		left: 8%;
		right: 8%;
		bottom: 0.5rem;
		height: 5.4rem;
		border-radius: 50%;
		background: radial-gradient(
			ellipse at center,
			#f6b3a8 0 46%,
			#fbe0d2 47% 58%,
			#f6b3a8 59% 70%,
			#fbe0d2 71% 80%,
			transparent 81%
		);
		opacity: 0.75;
	}

	.ab-shelf-wrap {
		position: relative;
		z-index: 1;
		padding-top: 2.3rem;
	}

	.ab-bunny {
		position: absolute;
		top: 0.02rem;
		right: 0.8rem;
		z-index: 0;
		width: 2.85rem;
		height: 2.95rem;
		pointer-events: none;
	}

	.ab-bunny-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ab-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ab-bunny.hop {
		animation: ab-hop 480ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.ab-glasses {
		position: absolute;
		left: 17%;
		right: 17%;
		top: 49%;
		height: 24%;
		display: flex;
		justify-content: space-between;
		pointer-events: none;
	}

	.ab-glasses i {
		width: 42%;
		height: 100%;
		border: 2px solid #8a5a2e;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.28);
	}

	.ab-glasses::after {
		content: '';
		position: absolute;
		left: 44%;
		top: 42%;
		width: 12%;
		height: 2px;
		background: #8a5a2e;
	}

	.ab-shelf {
		position: relative;
		z-index: 1;
		padding: 0.7rem 0.5rem 0;
		border-radius: 0.6rem 0.6rem 0.35rem 0.35rem;
		background: linear-gradient(#7d5028, #6a421f);
		border: 0.18rem solid #5f3b1b;
		box-shadow:
			inset 0 0.16rem 0 #93643a,
			0 0.34rem 0 #56351a,
			0 0.55rem 1rem rgba(70, 40, 15, 0.24);
		transition: box-shadow 220ms ease;
	}

	.ab-shelf.glow {
		box-shadow:
			inset 0 0.16rem 0 #93643a,
			0 0.34rem 0 #56351a,
			0 0 0 0.28rem rgba(245, 166, 35, 0.4),
			0 0 1.4rem rgba(255, 200, 90, 0.85);
		animation: ab-glow 700ms ease;
	}

	.ab-books {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		align-items: end;
		padding: 0 0.28rem;
		border-bottom: 0.52rem solid #b0763f;
		border-radius: 0 0 0.3rem 0.3rem;
		box-shadow: 0 0.24rem 0 #4d2f16;
	}

	.ab-slot {
		position: relative;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		height: 5.6rem;
	}

	.ab-book {
		position: relative;
		display: grid;
		place-items: center;
		width: 82%;
		height: 4.15rem;
		border-radius: 0.28rem 0.28rem 0.08rem 0.08rem;
		border: 0.14rem solid rgba(60, 35, 15, 0.35);
		background-color: var(--spine, #5aa9e6);
		background-image: linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.32),
			rgba(255, 255, 255, 0) 36%,
			rgba(0, 0, 0, 0.22)
		);
		color: #fffdf7;
		font-weight: 800;
		font-size: 1.55rem;
		line-height: 1;
		text-shadow: 0 0.08rem 0 rgba(0, 0, 0, 0.25);
		box-shadow:
			inset -0.18rem 0 0 rgba(0, 0, 0, 0.14),
			0 0.15rem 0 rgba(0, 0, 0, 0.22);
	}

	.ab-book-letter {
		position: relative;
		z-index: 1;
	}

	.ab-book-band {
		position: absolute;
		left: 10%;
		right: 10%;
		top: 12%;
		height: 0.14rem;
		border-radius: 999px;
		background: rgba(255, 247, 230, 0.75);
		box-shadow: 0 0.34rem 0 rgba(255, 247, 230, 0.55);
	}

	.ab-book.anchor {
		width: 88%;
		height: 5.25rem;
		background-color: #f2ac25;
		background-image: linear-gradient(90deg, #ffe58a, #ffd45c 38%, #e29a18);
		border-color: #a86912;
		color: #5a3416;
		text-shadow: 0 0.08rem 0 rgba(255, 255, 255, 0.4);
		box-shadow:
			inset -0.18rem 0 0 rgba(150, 90, 10, 0.3),
			0 0 0 0.14rem rgba(245, 166, 35, 0.4),
			0 0.2rem 0 rgba(90, 55, 10, 0.3);
	}

	.ab-book.anchor .ab-book-band {
		background: rgba(120, 70, 10, 0.45);
		box-shadow: 0 0.34rem 0 rgba(120, 70, 10, 0.32);
	}

	.ab-gap {
		display: grid;
		place-items: center;
		width: 82%;
		height: 4.15rem;
		border: 0.17rem dashed #f1c27d;
		border-radius: 0.28rem 0.28rem 0.08rem 0.08rem;
		background: rgba(255, 240, 215, 0.12);
		color: #ffe3b0;
		font-weight: 800;
		font-size: 1.6rem;
		line-height: 1;
		animation: bef-pulse 1.8s ease-in-out infinite;
	}

	.ab-book.good {
		width: 88%;
		height: 4.35rem;
		background-color: #5aa85c;
		background-image: linear-gradient(90deg, #dcf7d4, #a7e29e 42%, #6fbf72);
		border-color: #3f8443;
		color: #1f5524;
		text-shadow: none;
		box-shadow:
			inset -0.18rem 0 0 rgba(30, 90, 35, 0.25),
			0 0 0 0.16rem rgba(95, 174, 98, 0.32),
			0 0.15rem 0 rgba(30, 80, 35, 0.28);
		animation: bef-pop 380ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.ab-book.good .ab-book-band {
		background: rgba(31, 85, 36, 0.35);
		box-shadow: none;
	}

	.ab-ribbon {
		top: 0.42rem;
	}

	.ab-cards {
		padding-top: 0.25rem;
		gap: 0.7rem;
	}

	.ab-option {
		width: 3.7rem;
		height: 4.9rem;
		border-radius: 0.42rem 0.42rem 0.22rem 0.22rem;
		border: 0.16rem solid rgba(50, 30, 15, 0.35);
		background-color: var(--spine, #5aa9e6);
		background-image: linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.3),
			rgba(255, 255, 255, 0) 36%,
			rgba(0, 0, 0, 0.2)
		);
		color: #fffdf7;
		font-size: 2.1rem;
		font-weight: 800;
		text-shadow: 0 0.08rem 0 rgba(0, 0, 0, 0.25);
		box-shadow:
			inset 0 0 0 0.12rem rgba(255, 255, 255, 0.18),
			0 0.26rem 0 rgba(60, 35, 15, 0.45);
	}

	.ab-option:nth-child(3n + 1) {
		--spine: #5aa9e6;
	}

	.ab-option:nth-child(3n + 2) {
		--spine: #9b7ed9;
	}

	.ab-option:nth-child(3n + 3) {
		--spine: #e4574f;
	}

	.ab-option::before,
	.ab-option::after {
		content: '';
		position: absolute;
		left: 10%;
		right: 10%;
		height: 0.12rem;
		border-radius: 999px;
		background: rgba(255, 247, 230, 0.7);
	}

	.ab-option::before {
		top: 0.42rem;
	}

	.ab-option::after {
		top: 0.72rem;
	}

	/* ── Shared good / wrong option states ─────────────────────────────────── */
	.bef-option.good {
		background: linear-gradient(#e3f7dc, #bfe9b6);
		border-color: #5fae62;
		color: #2d6b32;
		text-shadow: none;
		box-shadow:
			inset 0 0 0 0.18rem #f6fff2,
			0 0.24rem 0 #4f9d53,
			0 0 0 0.18rem rgba(95, 174, 98, 0.28);
		animation: bef-pop 320ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.bef-option.wrong {
		background: linear-gradient(#fde7e5, #f8c9c5);
		border-color: #e4574f;
		color: #b93a34;
		text-shadow: none;
		box-shadow:
			inset 0 0 0 0.18rem #fff5f4,
			0 0.24rem 0 #c94841;
		animation: bef-wobble 420ms ease;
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

	/* ── Done panel ────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		text-align: center;
		padding: 0.85rem 0.4rem 0.9rem;
	}

	.bef-win-art {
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

	.bef-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.bef-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bef-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.bef-win-stars span:nth-child(2) {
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
	@keyframes bef-sun-pulse {
		0%,
		100% {
			scale: 1;
		}
		50% {
			scale: 1.07;
		}
	}

	@keyframes bef-cloud-drift {
		from {
			transform: translateX(-0.45rem);
		}
		to {
			transform: translateX(0.6rem);
		}
	}

	@keyframes bef-sway {
		from {
			rotate: -8deg;
		}
		to {
			rotate: 8deg;
		}
	}

	@keyframes bef-pulse {
		0%,
		100% {
			scale: 1;
			opacity: 1;
		}
		50% {
			scale: 1.04;
			opacity: 0.82;
		}
	}

	@keyframes bef-pop {
		0% {
			scale: 0.82;
		}
		60% {
			scale: 1.08;
		}
		100% {
			scale: 1;
		}
	}

	@keyframes bef-wobble {
		0%,
		100% {
			translate: 0 0;
		}
		20% {
			translate: -0.28rem 0;
			rotate: -2deg;
		}
		45% {
			translate: 0.26rem 0;
			rotate: 2deg;
		}
		70% {
			translate: -0.14rem 0;
			rotate: -1deg;
		}
	}

	@keyframes bef-ribbon-pop {
		from {
			opacity: 0;
			scale: 0.6;
		}
		to {
			opacity: 1;
			scale: 1;
		}
	}

	@keyframes bef-spark {
		0% {
			opacity: 1;
			translate: 0 0;
			scale: 0.4;
			rotate: 0deg;
		}
		70% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			translate: var(--dx) var(--dy);
			scale: 1.05;
			rotate: var(--rot);
		}
	}

	@keyframes ap-hop {
		0%,
		100% {
			transform: translateX(-50%) translateY(0);
		}
		40% {
			transform: translateX(-50%) translateY(-0.55rem) scale(1.06);
		}
		70% {
			transform: translateX(-50%) translateY(0.05rem);
		}
	}

	@keyframes ml-hop {
		0%,
		100% {
			translate: 0 0;
		}
		40% {
			translate: 0 -0.45rem;
		}
		70% {
			translate: 0 0.04rem;
		}
	}

	@keyframes ml-spin {
		from {
			rotate: 0deg;
		}
		to {
			rotate: 360deg;
		}
	}

	@keyframes ml-chug {
		0%,
		100% {
			translate: 0 0;
		}
		15% {
			translate: -0.07rem 0;
		}
		30% {
			translate: 0.08rem 0;
		}
		45% {
			translate: -0.06rem 0;
		}
		60% {
			translate: 0.07rem 0;
		}
		80% {
			translate: -0.03rem 0;
		}
	}

	@keyframes ml-puff {
		0% {
			opacity: 0;
			translate: 0 0.2rem;
			scale: 0.6;
		}
		35% {
			opacity: 0.85;
		}
		100% {
			opacity: 0;
			translate: 0.25rem -1.15rem;
			scale: 1.15;
		}
	}

	@keyframes ml-puff-chug {
		0% {
			opacity: 0.95;
			translate: 0 0.15rem;
			scale: 0.55;
		}
		100% {
			opacity: 0;
			translate: 0.5rem -1.35rem;
			scale: 1.35;
		}
	}

	@keyframes ml-signal-glow {
		from {
			box-shadow: 0 0 0.35rem rgba(89, 196, 99, 0.7);
		}
		to {
			box-shadow: 0 0 0.8rem rgba(89, 196, 99, 1);
		}
	}

	@keyframes ab-hop {
		0%,
		100% {
			translate: 0 0;
		}
		40% {
			translate: 0 -0.5rem;
		}
		70% {
			translate: 0 0.05rem;
		}
	}

	@keyframes ab-glow {
		0% {
			filter: brightness(1);
		}
		45% {
			filter: brightness(1.16);
		}
		100% {
			filter: brightness(1);
		}
	}

	@keyframes ab-lamp-glow {
		from {
			box-shadow: 0 0 0.7rem rgba(255, 200, 90, 0.55);
		}
		to {
			box-shadow: 0 0 1.4rem rgba(255, 200, 90, 0.95);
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
			grid-template-columns: minmax(0, 1fr);
		}

		.proto-banner {
			padding: 0.95rem 1rem;
		}

		.proto-banner h1 {
			font-size: 1.4rem;
		}

		.proto-play-card {
			padding: 0.85rem 0.7rem 0.75rem;
		}

		.proto-kicker {
			font-size: 0.62rem;
			letter-spacing: 0.04em;
		}

		.proto-title {
			font-size: 1.5rem;
		}

		.proto-sub {
			font-size: 0.78rem;
		}

		.bef-pips {
			gap: 0.32rem;
			margin: 0.1rem auto 0.3rem;
		}

		.bef-pip {
			width: 0.9rem;
			height: 0.9rem;
			border-width: 0.16rem;
		}

		.bef-prompt {
			font-size: 0.95rem;
			padding: 0.16rem 0.8rem;
			margin-bottom: 0.28rem;
		}

		.bef-hint {
			font-size: 0.72rem;
			margin-bottom: 0.3rem;
		}

		.bef-helper {
			font-size: 0.72rem;
			padding: 0.2rem 0.55rem;
		}

		.feedback.bef-feedback {
			min-height: 1.5rem;
			margin: 0.05rem 0 0.22rem;
			font-size: 1.1rem;
		}

		.bef-stage {
			padding: 0.55rem 0.45rem 0.65rem;
			min-height: 0;
			border-radius: 1.1rem;
		}

		.bef-ribbon {
			top: 0.4rem;
			padding: 0.12rem 0.65rem 0.16rem;
			font-size: 0.95rem;
		}

		.bef-cards {
			gap: 0.55rem;
			padding-top: 0.55rem;
		}

		.bef-check {
			width: 1.3rem;
			height: 1.3rem;
			font-size: 0.78rem;
			top: -0.45rem;
			right: -0.42rem;
		}

		.bef-cloud {
			height: 0.8rem;
		}

		/* A mobile */
		.ap-stage {
			--bunny-rest: 0.6rem;
			--bunny-target: 1.02rem;
		}

		.ap-sun {
			top: 0.8rem;
			right: 5.4rem;
			width: 2rem;
			height: 2rem;
		}

		.ap-cloud.c1 {
			top: 1rem;
			left: 6%;
			width: 2.4rem;
		}

		.ap-cloud.c1::before {
			width: 1.05rem;
			height: 1.05rem;
			top: -0.44rem;
			left: 0.35rem;
		}

		.ap-cloud.c1::after {
			width: 0.8rem;
			height: 0.8rem;
			top: -0.32rem;
			right: 0.4rem;
		}

		.ap-cloud.c2 {
			top: 2.4rem;
			right: 40%;
			width: 1.9rem;
		}

		.ap-cloud.c2::before {
			width: 0.8rem;
			height: 0.8rem;
			top: -0.35rem;
			left: 0.3rem;
		}

		.ap-cloud.c2::after {
			width: 0.6rem;
			height: 0.6rem;
			top: -0.24rem;
			right: 0.28rem;
		}

		.ap-hill.h1 {
			height: 2.8rem;
		}

		.ap-hill.h2 {
			height: 3.4rem;
		}

		.ap-flower {
			width: 0.75rem;
			height: 0.75rem;
		}

		.ap-path {
			padding-top: 2.5rem;
			min-height: 5.6rem;
		}

		.ap-stone {
			width: 2.35rem;
			height: 2.38rem;
			border-width: 0.14rem;
			font-size: 1.12rem;
			box-shadow:
				inset 0 -0.2rem 0 #b3a996,
				0 0.16rem 0 rgba(80, 60, 30, 0.24);
		}

		.ap-stone.anchor {
			width: 2.5rem;
			height: 2.8rem;
			font-size: 1.28rem;
			box-shadow:
				inset 0 -0.2rem 0 #dba33c,
				0 0 0 0.15rem rgba(245, 166, 35, 0.32),
				0 0.16rem 0 rgba(110, 70, 20, 0.28);
		}

		.ap-stone.unknown {
			border-width: 0.14rem;
		}

		.ap-stone.good {
			border-width: 0.14rem;
		}

		.ap-flag {
			right: -0.18rem;
			width: 0.15rem;
			height: 1.45rem;
		}

		.ap-flag::before {
			left: 0.14rem;
			top: 0.08rem;
			border-left-width: 0.62rem;
			border-top-width: 0.25rem;
			border-bottom-width: 0.25rem;
		}

		.ap-flag::after {
			left: -0.08rem;
			top: -0.13rem;
			width: 0.3rem;
			height: 0.3rem;
			border-width: 1.5px;
		}

		.ap-bunny {
			width: 2.15rem;
			height: 2.2rem;
		}

		.ap-option {
			width: 3.9rem;
			height: 3.9rem;
			border-radius: 0.85rem;
			box-shadow:
				inset 0 0 0 0.16rem #fff4df,
				0 0.22rem 0 #8a5c30;
			font-size: 1.9rem;
		}

		.ap-option::before {
			width: 0.9rem;
			height: 0.9rem;
			top: -0.4rem;
			left: -0.28rem;
		}

		/* B mobile */
		.ml-sun {
			top: 0.7rem;
			left: 0.9rem;
			width: 1.9rem;
			height: 1.9rem;
		}

		.ml-cloud.c1 {
			top: 0.95rem;
			left: 25%;
			width: 2.3rem;
		}

		.ml-cloud.c2 {
			top: 2rem;
			right: 12%;
			width: 1.8rem;
		}

		.ml-hill.h1 {
			height: 2.6rem;
		}

		.ml-hill.h2 {
			height: 3.2rem;
		}

		.ml-fence {
			height: 1rem;
			background: repeating-linear-gradient(
				90deg,
				#fff7e8 0 0.22rem,
				transparent 0.22rem 0.64rem
			);
		}

		.ml-fence::before {
			height: 0.16rem;
		}

		.ml-yard {
			gap: 0.26rem;
			padding: 3.65rem 0.05rem 0;
		}

		.ml-stationmaster {
			width: 2.5rem;
			height: 3.2rem;
			margin-bottom: 0.06rem;
		}

		.ml-cap {
			top: 0.78rem;
			width: 1.3rem;
			height: 0.52rem;
			border-width: 1.5px;
			border-radius: 0.36rem 0.36rem 0.14rem 0.14rem;
		}

		.ml-cap i {
			left: -0.12rem;
			bottom: -0.15rem;
			width: 1.5rem;
			height: 0.22rem;
		}

		.ml-cap::after {
			top: 0.09rem;
			width: 0.27rem;
			height: 0.27rem;
			border-width: 1px;
		}

		.ml-train {
			gap: 0.16rem;
		}

		.ml-engine {
			width: 3.15rem;
			height: 3.05rem;
		}

		.ml-cab {
			bottom: 0.52rem;
			width: 1.55rem;
			height: 2rem;
			border-width: 1.5px;
			border-radius: 0.36rem 0.36rem 0.14rem 0.14rem;
		}

		.ml-cab-window {
			top: 0.3rem;
			width: 0.74rem;
			height: 0.74rem;
			border-width: 1.5px;
			border-radius: 0.2rem;
			box-shadow: inset 0 0 0 0.07rem #fff7e6;
		}

		.ml-boiler {
			left: 1.35rem;
			bottom: 0.56rem;
			width: 1.8rem;
			height: 1.25rem;
			border-width: 1.5px;
			border-radius: 0.26rem 0.72rem 0.3rem 0.26rem;
		}

		.ml-band {
			top: -0.1rem;
			bottom: -0.1rem;
			width: 0.16rem;
		}

		.ml-band.b1 {
			left: 0.34rem;
		}

		.ml-band.b2 {
			left: 0.86rem;
		}

		.ml-lamp {
			right: 0.05rem;
			width: 0.42rem;
			height: 0.42rem;
			border-width: 1.5px;
		}

		.ml-chimney {
			left: 1.7rem;
			bottom: 1.52rem;
			width: 0.44rem;
			height: 0.9rem;
			border-width: 1.5px;
		}

		.ml-chimney::before {
			left: -0.14rem;
			right: -0.14rem;
			top: -0.18rem;
			height: 0.24rem;
		}

		.ml-puffs {
			left: 1.92rem;
			bottom: 2.36rem;
			width: 1.2rem;
			height: 1.2rem;
		}

		.ml-puffs .p1 {
			width: 0.5rem;
			height: 0.5rem;
		}

		.ml-puffs .p2 {
			left: 0.22rem;
			bottom: 0.32rem;
			width: 0.64rem;
			height: 0.64rem;
		}

		.ml-puffs .p3 {
			left: 0.06rem;
			bottom: 0.66rem;
			width: 0.46rem;
			height: 0.46rem;
		}

		.ml-wheel {
			border-width: 1.5px;
		}

		.ml-wheel.w1 {
			left: 0.2rem;
			width: 0.72rem;
			height: 0.72rem;
		}

		.ml-wheel.w2 {
			left: 1rem;
			width: 0.8rem;
			height: 0.8rem;
		}

		.ml-wheel.w3 {
			left: 2.1rem;
			width: 0.62rem;
			height: 0.62rem;
		}

		.ml-wagon {
			width: 3.55rem;
			height: 2.95rem;
		}

		.ml-wagon::before,
		.ml-wagon::after {
			width: 0.72rem;
			height: 0.72rem;
			border-width: 1.5px;
		}

		.ml-wagon::before {
			left: 0.42rem;
		}

		.ml-wagon::after {
			right: 0.42rem;
		}

		.ml-roof {
			top: 0.04rem;
			left: -0.07rem;
			right: -0.07rem;
			height: 0.42rem;
			border-width: 1.5px;
			border-radius: 0.26rem 0.26rem 0.12rem 0.12rem;
		}

		.ml-wagon-body {
			top: 0.38rem;
			bottom: 0.46rem;
			border-width: 1.5px;
			border-radius: 0.4rem;
			box-shadow:
				inset 0 0 0 0.1rem rgba(255, 255, 255, 0.7),
				inset 0 -0.18rem 0 rgba(40, 90, 130, 0.18);
		}

		.ml-wagon.w1 .ml-wagon-body {
			box-shadow:
				inset 0 0 0 0.1rem rgba(255, 255, 255, 0.75),
				inset 0 -0.18rem 0 rgba(180, 120, 30, 0.22);
		}

		.ml-wagon.w2 .ml-wagon-body {
			box-shadow:
				inset 0 0 0 0.1rem rgba(255, 255, 255, 0.75),
				inset 0 -0.18rem 0 rgba(50, 110, 55, 0.2);
		}

		.ml-wagon.anchor .ml-wagon-body {
			box-shadow:
				inset 0 0 0 0.1rem rgba(255, 255, 255, 0.78),
				0 0 0 0.12rem rgba(245, 166, 35, 0.45);
		}

		.ml-wagon.empty .ml-wagon-body {
			box-shadow: none;
		}

		.ml-wagon.good .ml-wagon-body {
			box-shadow:
				inset 0 0 0 0.1rem #f6fff2,
				0 0 0 0.14rem rgba(95, 174, 98, 0.32);
		}

		.ml-wagon-letter {
			font-size: 1.6rem;
		}

		.ml-pennant {
			top: -0.98rem;
			padding: 0.02rem 0.42rem 0.05rem 0.3rem;
			font-size: 0.7rem;
			border-width: 1.5px;
			box-shadow: 0 0.12rem 0 #c4841a;
		}

		.ml-pennant::before {
			left: 0.24rem;
			height: 0.44rem;
			width: 0.11rem;
		}

		.ml-platform {
			height: 0.82rem;
			margin: 0.06rem 0.2rem 0;
			padding-left: 0.5rem;
			border-top-width: 0.14rem;
			border-radius: 0.26rem;
			box-shadow: 0 0.16rem 0 #9b6a34;
		}

		.ml-platform span {
			padding: 0 0.26rem;
			font-size: 0.42rem;
			border-width: 1px;
		}

		.ml-signal {
			width: 0.95rem;
			height: 2.95rem;
			margin-bottom: 0.16rem;
		}

		.ml-signal-post {
			width: 0.22rem;
			height: 2.3rem;
		}

		.ml-signal-post::before {
			left: -0.3rem;
			top: -0.15rem;
			width: 0.82rem;
			height: 1.65rem;
			border-width: 1.5px;
			border-radius: 0.34rem;
		}

		.ml-light {
			width: 0.4rem;
			height: 0.4rem;
			border-width: 1.5px;
		}

		.ml-light.red {
			top: 0.62rem;
		}

		.ml-light.green {
			top: 1.3rem;
		}

		.ml-tickets {
			margin-top: 0.12rem;
			padding-top: 0.5rem;
			gap: 0.6rem;
		}

		.ml-option {
			width: 3.85rem;
			height: 3.3rem;
			padding-left: 0.4rem;
			border-radius: 0.45rem;
			border-width: 0.14rem;
			box-shadow:
				0 0.2rem 0 #b48a52,
				inset 0 0 0 0.1rem #fffdf7;
			font-size: 1.75rem;
		}

		.ml-option::before {
			left: 0.5rem;
			top: 0.26rem;
			bottom: 0.26rem;
			border-left-width: 1.5px;
		}

		.ml-option::after {
			left: 0.2rem;
			top: 0.34rem;
			width: 0.26rem;
			height: 0.26rem;
			box-shadow: inset 0 0 0 1.5px #c9a26a;
		}

		/* C mobile */
		.ab-lamp {
			left: 0.7rem;
			width: 1.8rem;
			height: 2.2rem;
		}

		.ab-lamp::before {
			height: 0.8rem;
		}

		.ab-lamp::after {
			top: 0.72rem;
			width: 1.55rem;
			height: 1.05rem;
			border-width: 1.5px;
			border-radius: 0.65rem 0.65rem 0.26rem 0.26rem;
		}

		.ab-frame {
			right: 21%;
			top: 0.72rem;
			width: 2.3rem;
			height: 1.62rem;
			border-width: 0.16rem;
			border-radius: 0.22rem;
		}

		.ab-frame i {
			font-size: 0.56rem;
		}

		.ab-rug {
			bottom: 0.35rem;
			height: 4rem;
		}

		.ab-shelf-wrap {
			padding-top: 1.85rem;
		}

		.ab-bunny {
			right: 0.5rem;
			width: 2.15rem;
			height: 2.25rem;
		}

		.ab-glasses i {
			border-width: 1.5px;
		}

		.ab-glasses::after {
			height: 1.5px;
		}

		.ab-shelf {
			padding: 0.5rem 0.3rem 0;
			border-width: 0.14rem;
			border-radius: 0.45rem 0.45rem 0.28rem 0.28rem;
			box-shadow:
				inset 0 0.12rem 0 #93643a,
				0 0.24rem 0 #56351a;
		}

		.ab-books {
			padding: 0 0.16rem;
			border-bottom-width: 0.4rem;
			box-shadow: 0 0.18rem 0 #4d2f16;
		}

		.ab-slot {
			height: 4.15rem;
		}

		.ab-book {
			height: 3.15rem;
			border-width: 0.11rem;
			border-radius: 0.22rem 0.22rem 0.06rem 0.06rem;
			font-size: 1.12rem;
		}

		.ab-book-band {
			height: 0.1rem;
			box-shadow: 0 0.25rem 0 rgba(255, 247, 230, 0.55);
		}

		.ab-book.anchor {
			height: 3.95rem;
			font-size: 1.32rem;
			box-shadow:
				inset -0.12rem 0 0 rgba(150, 90, 10, 0.3),
				0 0 0 0.1rem rgba(245, 166, 35, 0.4),
				0 0.15rem 0 rgba(90, 55, 10, 0.3);
		}

		.ab-gap {
			height: 3.15rem;
			border-width: 0.14rem;
			font-size: 1.25rem;
			border-radius: 0.22rem 0.22rem 0.06rem 0.06rem;
		}

		.ab-book.good {
			height: 3.3rem;
			box-shadow:
				inset -0.12rem 0 0 rgba(30, 90, 35, 0.25),
				0 0 0 0.12rem rgba(95, 174, 98, 0.32),
				0 0.12rem 0 rgba(30, 80, 35, 0.28);
		}

		.ab-ribbon {
			top: 0.36rem;
		}

		.ab-cards {
			padding-top: 0.2rem;
			gap: 0.55rem;
		}

		.ab-option {
			width: 2.95rem;
			height: 4rem;
			border-radius: 0.34rem 0.34rem 0.18rem 0.18rem;
			border-width: 0.14rem;
			box-shadow:
				inset 0 0 0 0.1rem rgba(255, 255, 255, 0.18),
				0 0.2rem 0 rgba(60, 35, 15, 0.45);
			font-size: 1.72rem;
		}

		.ab-option::before {
			top: 0.32rem;
			height: 0.1rem;
		}

		.ab-option::after {
			top: 0.58rem;
			height: 0.1rem;
		}

		/* Shared mobile shell bits */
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

		.bef-win-cue {
			width: 3.8rem;
			height: 3.8rem;
		}

		.bef-win-art {
			width: 9.8rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.bef-pip,
		.bef-helper,
		.bef-option,
		.bef-check,
		.bef-ribbon,
		.bef-spark,
		.bef-sun,
		.bef-cloud,
		.ap-flower,
		.ap-stone,
		.ap-bunny,
		.ml-puffs i,
		.ml-wheel,
		.ml-wagon::before,
		.ml-wagon::after,
		.ml-wagon-body,
		.ml-engine,
		.ml-signal .ml-light,
		.ml-stationmaster,
		.ab-bunny,
		.ab-shelf,
		.ab-book,
		.ab-gap,
		.ab-lamp::after {
			animation: none !important;
			transition: none !important;
		}

		.bef-burst {
			display: none;
		}
	}
</style>
