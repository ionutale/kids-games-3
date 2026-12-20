<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — A, B, C redesign, round 1 (3 mechanics).
	 * One shared rule set (abc-order.ts): a row of letters is shown and the child
	 * taps the letter that comes next. Three genuinely different scenes over the
	 * same four demo boards mirroring levels 1 / 4 / 7 / 10 of ABC_LEVELS:
	 *   A Alphabet train (at-)        — sunny station platform, CSS letter train with
	 *                                   colorful wagons + dashed empty wagon, perforated tickets.
	 *   B Bunny's chalkboard row (cb-) — sunny classroom, easel chalkboard with chalk row +
	 *                                   dashed chalk gap, bunny teacher with star pointer, wooden
	 *                                   tray of chalk cards.
	 *   C Alphabet caterpillar (ac-)  — garden meadow, segmented CSS caterpillar with letters
	 *                                   on body segments + dotted next segment, leaf cards on grass.
	 * Letters are pure CSS tiles; only shared BunnyFace (happy) and FruitArt (fruit.*)
	 * stickers are reused. No new art or message keys. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		HOLD_MS,
		PROTOTYPE_MECHANICS,
		PROTOTYPE_ORDER,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		WRONG_MS,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanicKey
	} from '#lib/abc-order-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const BUNTING_COLORS = [
		'#e4574f',
		'#f5a623',
		'#5aa9e6',
		'#6aa84f',
		'#9b7ed9',
		'#f4a3a3',
		'#ffd66e'
	];
	const BUNTING = [0, 1, 2, 3, 4, 5, 6, 7, 8];
	const FLOWERS = [0, 1, 2, 3, 4, 5];

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/abc-order', { locale }));

	// ── Reduced motion ──────────────────────────────────────────────────────
	let reduced = $state(false);
	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		return () => query.removeEventListener('change', onChange);
	});

	// ── Tracked timers + alive flag (cleared on reset / switch / destroy) ───
	let alive = true;
	function makeTimers() {
		const timers = new Set<ReturnType<typeof setTimeout>>();
		return {
			later(ms: number, fn: () => void): void {
				const timer = setTimeout(() => {
					timers.delete(timer);
					if (!alive) return;
					fn();
				}, ms);
				timers.add(timer);
			},
			clear(): void {
				for (const timer of timers) clearTimeout(timer);
				timers.clear();
			}
		};
	}
	const timers = makeTimers();

	// ── Shared game state (all three mechanics play the same rule) ──────────
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let misses = $state(0);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<string | null>(null);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const phase = $derived<'answer' | 'done'>(done ? 'done' : 'answer');
	const locked = $derived(feedback !== null);
	const prefix = $derived(iteration === 'A' ? 'at' : iteration === 'B' ? 'cb' : 'ac');

	function start(): void {
		timers.clear();
		board = 0;
		pips = Array.from({ length: TOTAL_HONEY_PIPS }, () => false);
		done = false;
		misses = 0;
		feedback = null;
		picked = null;
	}
	function advance(): void {
		pips = pips.map((full, index) => (index === board ? true : full));
		feedback = null;
		picked = null;
		if (board + 1 >= TOTAL_DEMO_BOARDS) {
			done = true;
		} else {
			board += 1;
		}
	}
	function answer(value: string): void {
		if (!alive || done || feedback !== null) return;
		picked = value;
		if (value === current.answer) {
			feedback = 'correct';
			timers.later(HOLD_MS, advance);
		} else {
			feedback = 'wrong';
			misses += 1;
			timers.later(WRONG_MS, () => {
				if (feedback !== 'wrong') return;
				feedback = null;
				picked = null;
			});
		}
	}

	// ── Switcher / tabs ─────────────────────────────────────────────────────
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			timers.clear();
			iteration = key;
			start();
		}
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}
	function cycleVariant(delta: number): void {
		const index = PROTOTYPE_ORDER.indexOf(iteration);
		const next = PROTOTYPE_ORDER[(index + delta + PROTOTYPE_ORDER.length) % PROTOTYPE_ORDER.length];
		goVariant(next);
	}
	function onSwitcherKey(event: KeyboardEvent): void {
		if (!SHOW_SWITCHER) return;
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
	function resetActive(): void {
		start();
	}
	onDestroy(() => {
		alive = false;
		timers.clear();
	});

	// ── Derived copy ────────────────────────────────────────────────────────
	const helper = $derived.by(() => {
		if (done) return '';
		if (feedback === 'correct') return 'Yes!';
		if (feedback === 'wrong') {
			if (iteration === 'A') return 'Not next — try another ticket.';
			if (iteration === 'B') return 'Not next — try another chalk card.';
			return 'Not next — try another leaf card.';
		}
		if (iteration === 'A')
			return 'Read the letter row on the train. Tap the ticket that finishes the train.';
		if (iteration === 'B')
			return 'Read the chalk row on the board. Tap the chalk card that comes next.';
		return 'Read the letter row on the caterpillar. Tap the leaf card that comes next.';
	});

	const statePanel = $derived.by(() => {
		let choice = '—';
		let result: 'idle' | 'correct' | 'wrong' | 'done' = 'idle';
		if (done) {
			result = 'done';
		} else if (feedback === 'correct' && picked !== null) {
			result = 'correct';
			choice = `Picked ${picked} ✓`;
		} else if (feedback === 'wrong' && picked !== null) {
			result = 'wrong';
			choice = `Picked ${picked} · not next`;
		}
		const progress = done ? '—' : result === 'correct' ? '1 / 1' : '0 / 1';
		return {
			board: `${Math.min(board + 1, TOTAL_DEMO_BOARDS)} / ${TOTAL_DEMO_BOARDS}`,
			equation: done ? '—' : `${current.shown.join(' ')} ?`,
			progress,
			choice,
			result,
			misses
		};
	});

	const promptText = $derived(m.abc_prompt());
	const hintText = $derived(m.abc_hint());
	const descText = $derived(m.abc_desc());
	const nameText = $derived(m.abc_name());
	const allLevelsText = $derived(m.allLevels());
	const correctText = $derived(m.correctTap());
	const tryAgainText = $derived(m.tryAgain());
</script>

<svelte:head>
	<title>Lumi — A, B, C redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {allLevelsText}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>A, B, C — mechanics</h1>
		<p>
			Learning goal: <strong>{descText}</strong> Existing shape: one <code>choice</code> round type
			(<code>AbcRound</code>) — a row of <code>shown</code> letters, the next-letter
			<code>answer</code>
			and shuffled <code>options</code> built by <code>pickRounds(config)</code> from
			<code>ABC_LEVELS</code>
			— with the prompt <strong class="proto-prompt">“{promptText}”</strong> (<code>
				abc_prompt
			</code>) and hint <strong class="proto-hint">“{hintText}”</strong> (<code>abc_hint</code>).
			Round 1 prototypes three mechanics over the same four demo boards that mirror the level
			ladder: Board 1 Level 1 / upper / shown A B → answer C (options C, E — a far distractor,
			because level 1 is loose); Board 2 Level 4 / upper / shown G H I → answer J (options J, E, M);
			Board 3 Level 7 / lower / shown p q r → answer s (options s, k, u); Board 4 Level 10 / upper /
			shown Q R S T → answer U (options U, M, V, W — tight, so near distractor V is included) —
			using <code>abc_name</code>
			({nameText}), <code>abc_prompt</code> ({promptText}), <code>correctTap</code> ({correctText})
			and <code>tryAgain</code> ({tryAgainText}).
			<strong>A Alphabet train</strong> pulls into a sunny station platform: the shown letters ride
			on colourful wagons, a dashed empty wagon shows <code>?</code>, and the choices are perforated
			tickets on the platform; the right ticket fills the last wagon green with the answer, the
			engine puffs smoke and chugs one wheel-turn with 6 sparks, helper “Yes!” and a hop from the
			bunny stationmaster.
			<strong>B Bunny’s chalkboard row</strong> sets a sunny classroom with a wooden easel
			chalkboard, the letter row written in chalk plus a dashed chalk <code>?</code> box, and a
			bunny teacher holding a star pointer; the right chalk card snaps green into the chalk gap with
			chalk dust, a pointer wiggle and 6 sparks.
			<strong>C Alphabet caterpillar</strong> wanders a garden meadow with letters on coloured body
			segments and a dotted <code>?</code> next segment; the right leaf card pops a green new
			segment with the answer, wiggles and parades the caterpillar a little, with 6 sparks. Wrong
			choices wobble coral with <code>tryAgain</code> “{tryAgainText}” and a 900 ms lock (misses
			counted, options ignored, no fail state); right choices show <code>correctTap</code>
			“{correctText}” with a 1040 ms hold while the current honey pip waits empty, then fills and
			advances. Every run ends on a dashed wooden frame win card with realistic apple + watermelon
			art, 3 honey stars, Confetti and Play again, above the 10 shared realistic
			<code>fruit.*</code>
			stickers in the tray. No new art or message keys: letters are pure CSS tiles, art is limited to
			shared <code>BunnyFace</code> (happy) and <code>FruitArt</code>, and prototype helper, banner
			and state-panel copy is plain English by design. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="A, B, C round 1 mechanics">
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
		<div
			class="card proto-play-card"
			data-phase={phase}
			data-board={board + 1}
			data-feedback={feedback ?? ''}
		>
			{#if done}
				<div class="proto-done" data-iteration={iteration}>
					<Confetti />
					<div class="abc-win-art {prefix}-win-art" aria-hidden="true">
						<span class="abc-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="abc-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{active.doneTitle}</h2>
					<p>{active.doneSubtitle}</p>
					<div class="abc-win-stars {prefix}-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					<button class="btn" type="button" onclick={start}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{nameText}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<p class="abc-prompt" data-prompt="abc">{promptText}</p>
				<p
					class="abc-helper {prefix}-helper"
					class:good={feedback === 'correct'}
					class:retry={feedback === 'wrong'}
				>
					{helper}
				</p>
				<div class="abc-pips" aria-hidden="true">
					{#each pips as full, index (index)}
						<span class="abc-pip" class:full></span>
					{/each}
				</div>

				{#if iteration === 'A'}
					<!-- ── A — Alphabet train (at-) ───────────────────────────── -->
					<div
						class="abc-stage at-stage"
						class:reduced
						data-mechanic="A"
						data-board={board + 1}
						data-phase={phase}
						data-shown={current.shown.join('')}
						data-answer={current.answer}
						data-feedback={feedback ?? ''}
					>
						<span class="at-sky" aria-hidden="true"></span>
						<span class="at-sun" aria-hidden="true"></span>
						<span class="at-cloud c1" aria-hidden="true"></span>
						<span class="at-cloud c2" aria-hidden="true"></span>
						<span class="at-hill back" aria-hidden="true"></span>
						<span class="at-hill front" aria-hidden="true"></span>
						<span class="at-canopy" aria-hidden="true"></span>
						<span class="at-sign" aria-hidden="true">LETTER STATION</span>

						<div class="at-train" class:chug={feedback === 'correct'} aria-hidden="true">
							<span class="at-engine">
								<span class="at-chimney">
									<i class="at-smoke s1"></i><i class="at-smoke s2"></i><i class="at-smoke s3"></i>
								</span>
								<span class="at-boiler">
									<i class="at-boiler-band"></i>
									<i class="at-boiler-shine"></i>
									<i class="at-headlight"></i>
								</span>
								<span class="at-cab"><i class="at-cab-window"></i></span>
								<span class="at-cowcatcher"></span>
								<span class="at-wheel ey1"></span>
								<span class="at-wheel ey2"></span>
							</span>
							<span class="at-wagons">
								{#each current.shown as letter, index (index)}
									<span
										class="at-wagon at-c{index % 4}"
										data-wagon={index}
										data-letter={letter}
										data-filled="false"
									>
										<span class="at-wagon-body">{letter}</span>
										<span class="at-wheel w1"></span>
										<span class="at-wheel w2"></span>
									</span>
								{/each}
								<span
									class="at-wagon at-answer"
									class:good={feedback === 'correct'}
									data-wagon="answer"
									data-filled={feedback === 'correct' ? 'true' : 'false'}
								>
									<span class="at-wagon-body">
										{#if feedback === 'correct'}{current.answer}{:else}?{/if}
									</span>
									<span class="at-wheel w1"></span>
									<span class="at-wheel w2"></span>
									{#if feedback === 'correct' && !reduced}
										<span class="abc-burst at-burst">
											{#each SPARKS as spark, index (index)}
												<i
													class="abc-spark at-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</span>
							</span>
						</div>

						<div class="at-platform" aria-hidden="true">
							<span class="at-lamp"></span>
						</div>

						<span class="at-bunny" class:hop={feedback === 'correct'} aria-hidden="true">
							<BunnyFace emotion="happy" i={0} />
							<i class="at-cap"></i>
						</span>

						<div class="at-tickets-wrap">
							<span class="at-ticket-label" aria-hidden="true">Tickets</span>
							<div class="at-tickets" role="group" aria-label="Choose the next letter">
								{#each current.options as option (option)}
									<button
										class="abc-option at-ticket"
										class:good={feedback === 'correct' && picked === option}
										class:wrong={feedback === 'wrong' && picked === option}
										data-option={option}
										type="button"
										disabled={locked}
										aria-label={`Ticket ${option}`}
										onclick={() => answer(option)}
									>
										<span class="at-ticket-letter">{option}</span>
										<span class="at-ticket-stub" aria-hidden="true"></span>
									</button>
								{/each}
							</div>
						</div>
					</div>
				{:else if iteration === 'B'}
					<!-- ── B — Bunny's chalkboard row (cb-) ───────────────────── -->
					<div
						class="abc-stage cb-stage"
						class:reduced
						data-mechanic="B"
						data-board={board + 1}
						data-phase={phase}
						data-shown={current.shown.join('')}
						data-answer={current.answer}
						data-feedback={feedback ?? ''}
						data-filled={feedback === 'correct' ? 'true' : 'false'}
					>
						<span class="cb-wall" aria-hidden="true"></span>
						<span class="cb-window" aria-hidden="true">
							<i class="cb-win-sun"></i>
							<i class="cb-win-cloud"></i>
							<i class="cb-win-bars"></i>
						</span>
						<span class="cb-bunting" aria-hidden="true">
							{#each BUNTING as i (i)}
								<i class="cb-tri" style={`--c:${BUNTING_COLORS[i % BUNTING_COLORS.length]}`}></i>
							{/each}
						</span>

						<div class="cb-easel">
							<span class="cb-leg l" aria-hidden="true"></span>
							<span class="cb-leg r" aria-hidden="true"></span>
							<div class="cb-board" class:good={feedback === 'correct'}>
								<div class="cb-chalk-row" aria-hidden="true">
									{#each current.shown as letter, index (index)}
										<span class="cb-chalk" data-chalk={index}>{letter}</span>
									{/each}
									<span
										class="cb-gap"
										class:good={feedback === 'correct'}
										data-gap="answer"
										data-filled={feedback === 'correct' ? 'true' : 'false'}
									>
										{#if feedback === 'correct'}
											<span class="cb-gap-letter">{current.answer}</span>
											<i class="cb-dust p1"></i><i class="cb-dust p2"></i><i class="cb-dust p3"></i>
											{#if !reduced}
												<span class="abc-burst cb-burst">
													{#each SPARKS as spark, index (index)}
														<i
															class="abc-spark cb-spark"
															style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
														></i>
													{/each}
												</span>
											{/if}
										{:else}
											?
										{/if}
									</span>
								</div>
								<span class="cb-ledge" aria-hidden="true">
									<i class="cb-chalkstick w"></i><i class="cb-chalkstick y"></i><i
										class="cb-chalkstick p"
									></i>
								</span>
							</div>
						</div>

						<span class="cb-bunny" class:hop={feedback === 'correct'} aria-hidden="true">
							<BunnyFace emotion="happy" i={1} />
							<i class="cb-pointer" class:wiggle={feedback === 'correct'}>
								<i class="cb-star">★</i>
							</i>
						</span>

						<span class="cb-floor" aria-hidden="true"></span>
						<span class="cb-plant" aria-hidden="true">
							<i class="cb-pot"></i>
							<i class="cb-leaf l1"></i><i class="cb-leaf l2"></i><i class="cb-leaf l3"></i>
						</span>

						<div class="cb-tray" role="group" aria-label="Choose the next letter">
							{#each current.options as option (option)}
								<button
									class="abc-option cb-card"
									class:good={feedback === 'correct' && picked === option}
									class:wrong={feedback === 'wrong' && picked === option}
									data-option={option}
									type="button"
									disabled={locked}
									aria-label={`Chalk card ${option}`}
									onclick={() => answer(option)}
								>
									{option}
								</button>
							{/each}
						</div>
					</div>
				{:else}
					<!-- ── C — Alphabet caterpillar (ac-) ─────────────────────── -->
					<div
						class="abc-stage ac-stage"
						class:reduced
						data-mechanic="C"
						data-board={board + 1}
						data-phase={phase}
						data-shown={current.shown.join('')}
						data-answer={current.answer}
						data-feedback={feedback ?? ''}
						data-filled={feedback === 'correct' ? 'true' : 'false'}
					>
						<span class="ac-sky" aria-hidden="true"></span>
						<span class="ac-sun" aria-hidden="true"></span>
						<span class="ac-cloud c1" aria-hidden="true"></span>
						<span class="ac-cloud c2" aria-hidden="true"></span>
						<span class="ac-hill back" aria-hidden="true"></span>
						<span class="ac-hill front" aria-hidden="true"></span>
						<span class="ac-meadow" aria-hidden="true"></span>
						<span class="ac-flowers" aria-hidden="true">
							{#each FLOWERS as i (i)}
								<i class="ac-flower f{i + 1}"><b></b></i>
							{/each}
						</span>
						<span class="ac-butterfly" aria-hidden="true"><i></i><i></i></span>

						<div class="ac-critter" class:good={feedback === 'correct'}>
							<span class="ac-head" aria-hidden="true">
								<i class="ac-antenna a1"><b></b></i>
								<i class="ac-antenna a2"><b></b></i>
								<i class="ac-eye e1"><b></b></i>
								<i class="ac-eye e2"><b></b></i>
								<i class="ac-cheek c1"></i>
								<i class="ac-cheek c2"></i>
								<i class="ac-smile"></i>
							</span>
							{#each current.shown as letter, index (index)}
								<span
									class="ac-seg ac-c{index % 4}"
									data-segment={index}
									data-letter={letter}
									aria-hidden="true"
								>
									{letter}
								</span>
							{/each}
							<span
								class="ac-seg ac-next"
								class:good={feedback === 'correct'}
								data-segment="answer"
								data-filled={feedback === 'correct' ? 'true' : 'false'}
								aria-hidden="true"
							>
								{#if feedback === 'correct'}
									{current.answer}
									{#if !reduced}
										<span class="abc-burst ac-burst">
											{#each SPARKS as spark, index (index)}
												<i
													class="abc-spark ac-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								{:else}
									?
								{/if}
							</span>
						</div>

						<span class="ac-bunny" class:hop={feedback === 'correct'} aria-hidden="true">
							<BunnyFace emotion="happy" i={2} />
						</span>

						<div class="ac-cards-wrap">
							<div class="ac-cards" role="group" aria-label="Choose the next letter">
								{#each current.options as option (option)}
									<button
										class="abc-option ac-card"
										class:good={feedback === 'correct' && picked === option}
										class:wrong={feedback === 'wrong' && picked === option}
										data-option={option}
										type="button"
										disabled={locked}
										aria-label={`Leaf card ${option}`}
										onclick={() => answer(option)}
									>
										<span class="ac-card-letter">{option}</span>
									</button>
								{/each}
							</div>
						</div>
					</div>
				{/if}

				<p
					class="feedback {prefix}-feedback"
					class:good={feedback === 'correct'}
					class:retry={feedback === 'wrong'}
					aria-live="polite"
				>
					{#if feedback === 'correct'}{correctText}{:else if feedback === 'wrong'}{tryAgainText}{/if}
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
					<dt>Equation</dt>
					<dd data-state="equation">{statePanel.equation}</dd>
				</div>
				<div>
					<dt>Found</dt>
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
			<button class="btn secondary proto-reset" type="button" onclick={resetActive}>Reset</button>
		</aside>
	</div>

	<section class="proto-tray" aria-label="Fruits in A, B, C">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused in the tray and on the win card — no
				new stickers, art keys or messages in this round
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
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
		padding-bottom: 4.4rem;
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
		color: #7a4a12;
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
		padding: 1.15rem 1.2rem 1.05rem;
		min-width: 0;
		overflow: clip;
	}

	.proto-kicker {
		margin: 0;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #b07a3a;
		text-align: center;
	}

	.proto-title {
		margin: 0.25rem 0 0.2rem;
		text-align: center;
		font-size: 1.8rem;
	}

	.proto-sub {
		margin: 0 auto 0.55rem;
		max-width: 34rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.86rem;
		line-height: 1.4;
	}

	.abc-prompt {
		width: fit-content;
		max-width: 100%;
		margin: 0.1rem auto 0.4rem;
		padding: 0.26rem 0.95rem;
		border-radius: 999px;
		background: #fff3dc;
		border: 1.5px solid #f0d9ae;
		color: #7a4a12;
		font-weight: 800;
		font-size: 1rem;
		line-height: 1.3;
		text-align: center;
	}

	.abc-helper {
		width: fit-content;
		max-width: 100%;
		margin: 0 auto 0.45rem;
		padding: 0.24rem 0.75rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0d9ae;
		color: #7a4a12;
		font-size: 0.8rem;
		font-weight: 700;
		line-height: 1.3;
		text-align: center;
		transition:
			background 160ms ease,
			color 160ms ease,
			border-color 160ms ease;
	}

	.abc-helper.good {
		background: #eef9ea;
		border-color: #b9e0b4;
		color: #2d6b32;
	}

	.abc-helper.retry {
		background: #fdecea;
		border-color: #f2b8b3;
		color: #b93a34;
	}

	.feedback {
		min-height: 1.8rem;
		margin: 0.55rem 0 0.15rem;
		text-align: center;
		font-size: 1.35rem;
		font-weight: 800;
		color: transparent;
	}

	.feedback.good {
		color: #3f8f42;
	}

	.feedback.retry {
		color: #d9534f;
	}

	/* ── Shared pips, stages, options, sparks ─────────────────────────────── */
	.abc-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		width: fit-content;
		margin: 0.1rem auto 0.6rem;
		padding: 0.3rem 0.55rem;
		border-radius: 0.7rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.abc-pip {
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.abc-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: scale(1.05);
	}

	.abc-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.86rem;
		font-weight: 900;
	}

	.abc-stage {
		position: relative;
		width: 100%;
		border-radius: 1.35rem;
		overflow: clip;
		isolation: isolate;
		border: 2.5px solid #efdcc0;
		user-select: none;
	}

	.abc-option {
		font: inherit;
		font-weight: 900;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 140ms ease,
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease,
			color 140ms ease;
	}

	.abc-option:not(:disabled):hover {
		transform: translateY(-2px);
	}

	.abc-option:disabled {
		cursor: default;
		opacity: 1;
	}

	.abc-option:focus-visible {
		outline: 3px solid #f5a623;
		outline-offset: 3px;
	}

	.abc-burst {
		position: absolute;
		left: 50%;
		top: 45%;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 9;
	}

	.abc-spark {
		position: absolute;
		left: -0.31rem;
		top: -0.31rem;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #ffd66e;
		box-shadow: 0 0 0 2px #fff6dc;
		animation: abc-spark 640ms ease-out var(--delay, 0ms) both;
	}

	.abc-spark:nth-child(2n) {
		background: #ff9f68;
		border-radius: 0.18rem;
	}

	.abc-spark:nth-child(3n) {
		background: #8fd18b;
	}

	.abc-spark:nth-child(5) {
		background: #7cc4f0;
	}

	@keyframes abc-spark {
		0% {
			opacity: 1;
			transform: translate(0, 0) scale(0.45) rotate(0deg);
		}
		65% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(1.2) rotate(var(--rot));
		}
	}

	@keyframes abc-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.34rem) rotate(-5deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.22rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.16rem) rotate(2deg);
		}
	}

	@keyframes abc-pop {
		0% {
			transform: scale(0.55);
		}
		60% {
			transform: scale(1.12);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes abc-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		30% {
			transform: translateY(-0.75rem) rotate(-4deg);
		}
		60% {
			transform: translateY(-0.22rem) rotate(3deg);
		}
		80% {
			transform: translateY(-0.08rem) rotate(-1deg);
		}
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		text-align: center;
		padding: 1rem 0.5rem 1rem;
	}

	.abc-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 11rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 3px dashed #d9a66c;
		box-shadow:
			inset 0 0 0 4px #fffdf7,
			0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.abc-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.abc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.abc-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.abc-win-stars span:nth-child(2) {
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

	/* ── State panel + tray ───────────────────────────────────────────────── */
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
		box-sizing: border-box;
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

	/* ══ A — Alphabet train (at-) ═══════════════════════════════════════════ */
	.at-stage {
		height: 23rem;
		background: #bfe6ff;
		border-color: #c3e2f6;
	}

	.at-sky {
		position: absolute;
		inset: 0 0 9.55rem 0;
		z-index: 0;
		background: linear-gradient(#8fd0ff, #d6f0ff 70%, #eefaff);
	}

	.at-sun {
		position: absolute;
		right: 1.6rem;
		top: 2.3rem;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		z-index: 1;
		background: radial-gradient(circle at 38% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow:
			0 0 0 0.4rem rgba(255, 224, 130, 0.35),
			0 0 1.6rem rgba(255, 200, 80, 0.65);
		animation: at-sun-pulse 4s ease-in-out infinite;
	}

	@keyframes at-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.06);
		}
	}

	.at-cloud {
		position: absolute;
		height: 1.5rem;
		width: 4rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		z-index: 1;
		box-shadow: 0 0.2rem 0.5rem rgba(90, 140, 190, 0.12);
	}

	.at-cloud::before,
	.at-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.at-cloud::before {
		width: 2rem;
		height: 2rem;
		left: 0.6rem;
		top: -0.85rem;
	}

	.at-cloud::after {
		width: 1.5rem;
		height: 1.5rem;
		right: 0.55rem;
		top: -0.6rem;
	}

	.at-cloud.c1 {
		left: 7%;
		top: 2.9rem;
		animation: at-drift 18s ease-in-out infinite alternate;
	}

	.at-cloud.c2 {
		right: 12%;
		top: 4.7rem;
		transform: scale(0.78);
		opacity: 0.85;
		animation: at-drift 22s ease-in-out -6s infinite alternate-reverse;
	}

	@keyframes at-drift {
		from {
			margin-left: -0.6rem;
		}
		to {
			margin-left: 0.9rem;
		}
	}

	.at-hill {
		position: absolute;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		z-index: 1;
	}

	.at-hill.back {
		left: -12%;
		width: 70%;
		top: 6.3rem;
		height: 4.4rem;
		background: #9fd6a5;
	}

	.at-hill.front {
		right: -14%;
		width: 74%;
		top: 7rem;
		height: 3.7rem;
		background: #7cc487;
	}

	.at-canopy {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1.55rem;
		z-index: 3;
		background: repeating-linear-gradient(90deg, #e4574f 0 1.5rem, #fff4e2 1.5rem 3rem);
		border-bottom: 2.5px solid #c94640;
		box-shadow: 0 0.25rem 0.5rem rgba(90, 55, 30, 0.18);
	}

	.at-canopy::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.55rem;
		background:
			radial-gradient(circle at 0.75rem 0, #e4574f 0 0.52rem, transparent 0.53rem) 0 0 / 3rem
				0.55rem repeat-x,
			radial-gradient(circle at 0.75rem 0, #fff4e2 0 0.52rem, transparent 0.53rem) 1.5rem 0 / 3rem
				0.55rem repeat-x;
	}

	.at-sign {
		position: absolute;
		left: 1rem;
		top: 2.15rem;
		z-index: 2;
		padding: 0.18rem 0.5rem;
		border-radius: 0.45rem;
		background: #fff7e6;
		border: 2px solid #c4841a;
		color: #a2621a;
		font-size: 0.6rem;
		font-weight: 900;
		letter-spacing: 0.08em;
		transform: rotate(-2deg);
		box-shadow: 0 0.2rem 0 rgba(120, 80, 30, 0.2);
	}

	.at-platform {
		position: absolute;
		left: 0;
		right: 0;
		top: 9.55rem;
		bottom: 0;
		z-index: 2;
		background:
			repeating-linear-gradient(
				0deg,
				transparent 0 2.1rem,
				rgba(190, 130, 60, 0.16) 2.1rem 2.16rem
			),
			repeating-linear-gradient(
				90deg,
				transparent 0 3.2rem,
				rgba(190, 130, 60, 0.12) 3.2rem 3.26rem
			),
			linear-gradient(#f3d5a0, #ecc78c);
		border-top: 3px solid #d9a45c;
	}

	.at-platform::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 0.55rem;
		background: repeating-linear-gradient(90deg, #ffd66e 0 1rem, #f5b942 1rem 2rem);
		border-bottom: 2px solid #d99b2e;
	}

	.at-lamp {
		position: absolute;
		left: 1.1rem;
		bottom: 0.55rem;
		width: 1.6rem;
		height: 5rem;
		z-index: 5;
	}

	.at-lamp::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.28rem;
		height: 4rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: linear-gradient(#5c6f8c, #3c4a61);
	}

	.at-lamp::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 1.5rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fffbe0, #ffd66e 60%, #f5a623);
		border: 2.5px solid #c4841a;
		box-shadow: 0 0 0 0.35rem rgba(255, 224, 130, 0.28);
	}

	.at-train {
		position: absolute;
		left: 50%;
		top: 2rem;
		transform: translateX(-50%);
		z-index: 4;
		display: flex;
		align-items: flex-end;
		max-width: calc(100% - 0.8rem);
	}

	.at-train.chug {
		animation: at-chug 640ms ease-in-out;
	}

	@keyframes at-chug {
		0%,
		100% {
			transform: translateX(-50%) rotate(0deg);
		}
		12% {
			transform: translateX(calc(-50% - 0.3rem)) rotate(-1.2deg);
		}
		42% {
			transform: translateX(calc(-50% + 0.55rem)) rotate(0.8deg);
		}
		68% {
			transform: translateX(calc(-50% + 0.22rem)) rotate(-0.5deg);
		}
		86% {
			transform: translateX(calc(-50% - 0.12rem)) rotate(0.3deg);
		}
	}

	.at-engine {
		position: relative;
		flex: none;
		width: 4.8rem;
		height: 7.4rem;
		margin-right: 0.42rem;
	}

	.at-cab {
		position: absolute;
		right: 0;
		bottom: 1.45rem;
		width: 3.35rem;
		height: 5.35rem;
		border-radius: 0.85rem 0.85rem 0.45rem 0.45rem;
		background: linear-gradient(#f07067, #d84f47);
		border: 2.5px solid #a83a35;
		box-shadow: inset 0 0.4rem 0 rgba(255, 255, 255, 0.22);
	}

	.at-cab::before {
		content: '';
		position: absolute;
		left: -0.28rem;
		right: -0.28rem;
		top: -0.42rem;
		height: 0.72rem;
		border-radius: 0.45rem;
		background: linear-gradient(#ff8a80, #d84f47);
		border: 2.5px solid #a83a35;
	}

	.at-cab-window {
		position: absolute;
		left: 0.62rem;
		top: 1.05rem;
		width: 1.6rem;
		height: 1.55rem;
		border-radius: 0.45rem;
		background: linear-gradient(160deg, #e6f6ff, #a7d8f7);
		border: 2px solid #a83a35;
	}

	.at-boiler {
		position: absolute;
		left: 0;
		bottom: 1.45rem;
		width: 3.4rem;
		height: 3.15rem;
		border-radius: 1.6rem 0.45rem 0.45rem 1.6rem;
		background: linear-gradient(#ffd978, #f5a623);
		border: 2.5px solid #c4841a;
		box-shadow: inset 0 0.35rem 0 rgba(255, 255, 255, 0.32);
		overflow: hidden;
	}

	.at-boiler-band {
		position: absolute;
		right: 0.55rem;
		top: 0;
		bottom: 0;
		width: 0.42rem;
		background: #e4574f;
		opacity: 0.85;
	}

	.at-boiler-shine {
		position: absolute;
		left: 0.6rem;
		top: 0.5rem;
		width: 1.1rem;
		height: 0.38rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.55);
	}

	.at-headlight {
		position: absolute;
		left: 0.12rem;
		top: 50%;
		width: 0.72rem;
		height: 0.72rem;
		transform: translateY(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fffbe0, #ffd66e 60%, #f5a623);
		border: 2px solid #c4841a;
	}

	.at-chimney {
		position: absolute;
		left: 0.55rem;
		bottom: 4.45rem;
		width: 1.15rem;
		height: 1.8rem;
		border-radius: 0.3rem 0.3rem 0.12rem 0.12rem;
		background: linear-gradient(#5c6f8c, #3c4a61);
		border: 2px solid #2e3a4d;
		z-index: 2;
	}

	.at-chimney::before {
		content: '';
		position: absolute;
		left: -0.3rem;
		right: -0.3rem;
		top: -0.46rem;
		height: 0.56rem;
		border-radius: 0.3rem;
		background: linear-gradient(#ffd66e, #f5a623);
		border: 2px solid #c4841a;
	}

	.at-smoke {
		position: absolute;
		left: 50%;
		top: -0.6rem;
		width: 0.9rem;
		height: 0.9rem;
		margin-left: -0.45rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.95);
		box-shadow: 0 0 0 2px rgba(200, 225, 245, 0.5);
		opacity: 0;
	}

	.at-train.chug .at-smoke {
		animation: at-puff 780ms ease-out both;
	}

	.at-train.chug .s2 {
		animation-delay: 90ms;
		--sx: 0.7rem;
	}

	.at-train.chug .s3 {
		animation-delay: 190ms;
		--sx: -0.35rem;
	}

	@keyframes at-puff {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.35);
		}
		22% {
			opacity: 0.95;
		}
		100% {
			opacity: 0;
			transform: translate(var(--sx, 0.25rem), -3.1rem) scale(1.65);
		}
	}

	.at-wheel {
		position: absolute;
		bottom: 0;
		border-radius: 50%;
		background: radial-gradient(
			circle at 50% 50%,
			#ffd66e 0 18%,
			#4a342e 19% 54%,
			#2f2320 55% 100%
		);
		border: 2.5px solid #2f2320;
		z-index: 2;
	}

	.at-wheel::after {
		content: '';
		position: absolute;
		inset: 24%;
		border-radius: 50%;
		border-top: 2px solid #ffd66e;
		border-bottom: 2px solid #ffd66e;
		transform: rotate(35deg);
	}

	.at-engine .ey1 {
		left: 0.45rem;
		width: 1.65rem;
		height: 1.65rem;
	}

	.at-engine .ey2 {
		left: 2.05rem;
		width: 2.2rem;
		height: 2.2rem;
	}

	.at-cowcatcher {
		position: absolute;
		left: -0.42rem;
		bottom: 0;
		width: 0.85rem;
		height: 0.9rem;
		background: #3c4a61;
		clip-path: polygon(100% 0, 100% 100%, 0 100%);
		border-radius: 0 0 0 0.25rem;
		z-index: 1;
	}

	.at-train.chug .at-wheel {
		animation: at-roll 640ms cubic-bezier(0.4, 0, 0.2, 1);
	}

	@keyframes at-roll {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	.at-wagons {
		position: relative;
		display: flex;
		align-items: flex-end;
		gap: 0.42rem;
	}

	.at-wagons::before {
		content: '';
		position: absolute;
		left: -0.42rem;
		top: 2.25rem;
		width: 0.42rem;
		height: 0.24rem;
		border-radius: 0.1rem;
		background: #5a4a44;
	}

	.at-wagon {
		position: relative;
		width: 3.05rem;
		height: 4.6rem;
		margin-bottom: 1.05rem;
	}

	.at-wagon::before {
		content: '';
		position: absolute;
		left: -0.42rem;
		top: 2.25rem;
		width: 0.42rem;
		height: 0.24rem;
		border-radius: 0.1rem;
		background: #5a4a44;
	}

	.at-wagon-body {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border-radius: 0.85rem 0.85rem 0.55rem 0.55rem;
		border: 2.5px solid rgba(60, 35, 20, 0.2);
		color: #ffffff;
		font-size: 1.95rem;
		font-weight: 900;
		line-height: 1;
		text-shadow: 0 2px 0 rgba(0, 0, 0, 0.18);
		box-shadow:
			inset 0 0.42rem 0 rgba(255, 255, 255, 0.25),
			inset 0 -0.35rem 0 rgba(0, 0, 0, 0.1),
			0 0.2rem 0 rgba(60, 35, 20, 0.16);
	}

	.at-c0 .at-wagon-body {
		background: linear-gradient(#7cc4f0, #4a95d6);
		border-color: #3579b5;
	}

	.at-c1 .at-wagon-body {
		background: linear-gradient(#8fd18b, #5da85f);
		border-color: #3f8f42;
	}

	.at-c2 .at-wagon-body {
		background: linear-gradient(#f79a90, #e4574f);
		border-color: #b93a34;
	}

	.at-c3 .at-wagon-body {
		background: linear-gradient(#c2abf5, #9b7ed9);
		border-color: #7559b8;
	}

	.at-answer .at-wagon-body {
		background: #fffaf0;
		border: 2.5px dashed #e0a445;
		color: #c4841a;
		text-shadow: none;
		box-shadow: inset 0 0 0 2px #fffdf7;
	}

	.at-answer.good .at-wagon-body {
		background: linear-gradient(#8fd18b, #4fae61);
		border: 2.5px solid #3f8f42;
		color: #ffffff;
		text-shadow: 0 2px 0 rgba(0, 0, 0, 0.18);
		box-shadow:
			0 0 0 4px rgba(143, 209, 139, 0.35),
			0 0.35rem 0.8rem rgba(63, 143, 66, 0.35);
		animation: abc-pop 380ms ease-out;
	}

	.at-wagon .at-wheel {
		width: 1.1rem;
		height: 1.1rem;
		bottom: -0.32rem;
		border-width: 2px;
	}

	.at-wagon .at-wheel::after {
		inset: 22%;
		border-width: 1.5px;
	}

	.at-wagon .w1 {
		left: 0.3rem;
	}

	.at-wagon .w2 {
		right: 0.3rem;
	}

	.at-burst {
		left: 50%;
		top: 44%;
	}

	.at-tickets-wrap {
		position: absolute;
		left: 0;
		right: 0;
		top: 12.75rem;
		z-index: 6;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.32rem;
	}

	.at-ticket-label {
		padding: 0.1rem 0.65rem;
		border-radius: 999px;
		background: #fff5de;
		border: 1.5px solid #e0b06a;
		color: #8a5a1e;
		font-size: 0.6rem;
		font-weight: 900;
		letter-spacing: 0.09em;
		text-transform: uppercase;
		line-height: 1.4;
	}

	.at-tickets {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.7rem;
	}

	.at-ticket {
		position: relative;
		display: grid;
		grid-template-columns: 1fr 0.8rem;
		align-items: center;
		width: 4.1rem;
		height: 4.15rem;
		padding: 0;
		border-radius: 0.6rem;
		border: 2.5px solid #e0aa54;
		background: #fff8e6;
		color: #8a4f14;
		box-shadow:
			0 0.24rem 0 #c98f3a,
			0 0.4rem 0.7rem rgba(90, 55, 10, 0.18);
	}

	.at-ticket-letter {
		font-size: 2rem;
		font-weight: 900;
		line-height: 1;
	}

	.at-ticket-stub {
		width: 100%;
		height: 100%;
		border-left: 2px dashed #e0aa54;
		border-radius: 0 0.35rem 0.35rem 0;
		background:
			radial-gradient(circle at 50% 0.5rem, #ffe1a8 0 0.16rem, transparent 0.17rem),
			radial-gradient(circle at 50% 50%, #ffe1a8 0 0.16rem, transparent 0.17rem),
			radial-gradient(circle at 50% calc(100% - 0.5rem), #ffe1a8 0 0.16rem, transparent 0.17rem);
	}

	.at-ticket.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			0 0.24rem 0 #4f9a53,
			0 0.4rem 0.7rem rgba(63, 143, 66, 0.28);
		animation: abc-pop 380ms ease-out;
	}

	.at-ticket.good .at-ticket-stub {
		border-left-color: #6fbf73;
		background: none;
	}

	.at-ticket.wrong {
		background: #fdecea;
		border-color: #e4574f;
		color: #b93a34;
		box-shadow: 0 0.24rem 0 #b93a34;
		animation: abc-wobble 420ms ease-in-out;
	}

	.at-ticket.wrong .at-ticket-stub {
		border-left-color: #e4574f;
		background: none;
	}

	.at-bunny {
		position: absolute;
		right: 0.85rem;
		bottom: 0.7rem;
		width: 4.3rem;
		height: 4.5rem;
		z-index: 6;
	}

	.at-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.at-bunny.hop {
		animation: abc-hop 560ms ease-in-out;
	}

	.at-cap {
		position: absolute;
		left: 50%;
		top: 1.05rem;
		width: 2.05rem;
		height: 0.78rem;
		transform: translateX(-50%) rotate(-4deg);
		border-radius: 0.45rem 0.45rem 0.2rem 0.2rem;
		background: linear-gradient(#4a74b8, #35599a);
		border: 2px solid #284570;
		z-index: 3;
	}

	.at-cap::after {
		content: '';
		position: absolute;
		left: -0.25rem;
		right: -0.25rem;
		bottom: -0.34rem;
		height: 0.36rem;
		border-radius: 999px;
		background: #284570;
	}

	/* ══ B — Bunny's chalkboard row (cb-) ═══════════════════════════════════ */
	.cb-stage {
		height: 22.5rem;
		background: #ffe9c2;
		border-color: #f0d9ae;
	}

	.cb-wall {
		position: absolute;
		inset: 0;
		z-index: 0;
		background:
			radial-gradient(rgba(230, 190, 120, 0.3) 1.2px, transparent 1.3px) 0 0 / 1.3rem 1.3rem,
			linear-gradient(#fff4d8, #ffe9c4 55%, #f9ddb4);
	}

	.cb-window {
		position: absolute;
		left: 1.1rem;
		top: 2.6rem;
		width: 5.2rem;
		height: 5.6rem;
		border-radius: 0.6rem;
		border: 0.42rem solid #c98f52;
		background: linear-gradient(#8fd0ff, #d9f1ff 75%, #eafaff);
		box-shadow:
			inset 0 0 0 2px #8f5a2b,
			0 0.3rem 0.6rem rgba(120, 80, 30, 0.18);
		overflow: hidden;
		z-index: 1;
	}

	.cb-win-sun {
		position: absolute;
		right: 0.5rem;
		top: 0.5rem;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff3b0, #ffd24a 62%, #f5a623);
		box-shadow: 0 0 0 0.25rem rgba(255, 224, 130, 0.35);
	}

	.cb-win-cloud {
		position: absolute;
		left: 0.45rem;
		bottom: 1.2rem;
		width: 2.3rem;
		height: 0.85rem;
		border-radius: 999px;
		background: #ffffff;
	}

	.cb-win-cloud::before {
		content: '';
		position: absolute;
		left: 0.35rem;
		top: -0.45rem;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: #ffffff;
	}

	.cb-win-bars {
		position: absolute;
		inset: 0;
		background:
			linear-gradient(
				90deg,
				transparent calc(50% - 0.14rem),
				#c98f52 calc(50% - 0.14rem) calc(50% + 0.14rem),
				transparent calc(50% + 0.14rem)
			),
			linear-gradient(
				0deg,
				transparent calc(50% - 0.14rem),
				#c98f52 calc(50% - 0.14rem) calc(50% + 0.14rem),
				transparent calc(50% + 0.14rem)
			);
	}

	.cb-bunting {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1.2rem;
		z-index: 3;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		padding: 0.15rem 0.6rem 0;
		pointer-events: none;
	}

	.cb-bunting::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0.16rem;
		height: 2px;
		background: rgba(140, 95, 40, 0.45);
	}

	.cb-tri {
		width: 1.2rem;
		height: 1.02rem;
		background: var(--c);
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		opacity: 0.94;
	}

	.cb-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 5.4rem;
		z-index: 7;
		background: repeating-linear-gradient(90deg, #d9a66c 0 2.2rem, #cf9a5f 2.2rem 4.4rem);
		border-top: 0.3rem solid #b9793f;
		box-shadow: inset 0 0.35rem 0 rgba(255, 255, 255, 0.18);
	}

	.cb-floor::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0.45rem;
		height: 0.16rem;
		background: rgba(120, 70, 30, 0.22);
	}

	.cb-plant {
		position: absolute;
		left: 1rem;
		bottom: 5.4rem;
		width: 3rem;
		height: 3.9rem;
		z-index: 8;
	}

	.cb-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.9rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border-radius: 0.25rem 0.25rem 0.6rem 0.6rem;
		background: linear-gradient(#f07067, #d84f47);
		border: 2px solid #a83a35;
		box-shadow: inset 0 0.25rem 0 rgba(255, 255, 255, 0.22);
	}

	.cb-pot::before {
		content: '';
		position: absolute;
		left: -0.18rem;
		right: -0.18rem;
		top: -0.4rem;
		height: 0.48rem;
		border-radius: 0.25rem;
		background: #e4574f;
		border: 2px solid #a83a35;
	}

	.cb-leaf {
		position: absolute;
		bottom: 1.35rem;
		left: 50%;
		width: 1.35rem;
		height: 2.1rem;
		border-radius: 60% 60% 50% 50% / 70% 70% 30% 30%;
		background: linear-gradient(#8fd18b, #5da85f);
		border: 2px solid #3f8f42;
		transform-origin: 50% 100%;
	}

	.cb-leaf.l1 {
		transform: translateX(-50%) rotate(-28deg);
	}

	.cb-leaf.l2 {
		transform: translateX(-50%) scale(1.08);
	}

	.cb-leaf.l3 {
		transform: translateX(-50%) rotate(28deg);
	}

	.cb-easel {
		position: absolute;
		left: 50%;
		top: 2.05rem;
		width: min(25rem, calc(100% - 2rem));
		transform: translateX(-50%);
		z-index: 5;
	}

	.cb-board {
		position: relative;
		padding: 0.6rem 0.55rem 0.7rem;
		border-radius: 0.9rem;
		border: 0.55rem solid #b9793f;
		background:
			radial-gradient(ellipse at 25% 20%, rgba(255, 255, 255, 0.09) 0 35%, transparent 36%),
			radial-gradient(ellipse at 78% 75%, rgba(255, 255, 255, 0.07) 0 30%, transparent 31%),
			linear-gradient(160deg, #3a6152, #27473b 70%, #223f34);
		box-shadow:
			inset 0 0 0 2px #8f5a2b,
			inset 0 0 1.7rem rgba(0, 0, 0, 0.3),
			0 0.35rem 0 #8f5a2b,
			0 0.7rem 1.1rem rgba(90, 55, 20, 0.24);
	}

	.cb-board.good {
		box-shadow:
			inset 0 0 0 2px #8f5a2b,
			inset 0 0 1.7rem rgba(0, 0, 0, 0.3),
			0 0 0 4px rgba(143, 209, 139, 0.4),
			0 0.35rem 0 #8f5a2b,
			0 0.6rem 1.2rem rgba(63, 143, 66, 0.3);
	}

	.cb-chalk-row {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.32rem;
		min-height: 5.4rem;
	}

	.cb-chalk {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 3.75rem;
		font-family: 'Chalkboard SE', 'Comic Sans MS', 'Marker Felt', ui-rounded, sans-serif;
		font-size: 2.25rem;
		font-weight: 800;
		line-height: 1;
		color: #fff8e7;
		text-shadow: 0 0 0.4rem rgba(255, 248, 231, 0.5);
		border-bottom: 3px dashed rgba(255, 248, 231, 0.3);
		border-radius: 0 0 45% 45%;
	}

	.cb-gap {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.35rem;
		margin-left: 0.2rem;
		border-radius: 0.75rem;
		border: 2.5px dashed rgba(255, 248, 231, 0.75);
		color: rgba(255, 248, 231, 0.88);
		font-family: 'Chalkboard SE', 'Comic Sans MS', 'Marker Felt', ui-rounded, sans-serif;
		font-size: 2.3rem;
		font-weight: 800;
		line-height: 1;
	}

	.cb-gap.good {
		border: 2.5px solid #8fd18b;
		background: rgba(143, 209, 139, 0.22);
		color: #e2ffdc;
		text-shadow: 0 0 0.45rem rgba(180, 255, 170, 0.7);
		box-shadow:
			0 0 0 3px rgba(143, 209, 139, 0.3),
			0 0 1.5rem rgba(143, 209, 139, 0.55);
		animation: cb-snap 420ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	@keyframes cb-snap {
		0% {
			opacity: 0;
			transform: translateY(-1.6rem) rotate(-12deg) scale(1.35);
		}
		55% {
			opacity: 1;
			transform: translateY(0.12rem) rotate(2deg) scale(0.96);
		}
		100% {
			opacity: 1;
			transform: translateY(0) rotate(0deg) scale(1);
		}
	}

	.cb-gap-letter {
		display: block;
	}

	.cb-dust {
		position: absolute;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.9);
		pointer-events: none;
		animation: cb-dust 720ms ease-out both;
	}

	.cb-dust.p1 {
		left: -0.35rem;
		top: 0.35rem;
		width: 0.5rem;
		height: 0.5rem;
		--dx: -0.9rem;
		--dy: -0.6rem;
	}

	.cb-dust.p2 {
		right: -0.3rem;
		top: 0.6rem;
		width: 0.38rem;
		height: 0.38rem;
		--dx: 0.85rem;
		--dy: -0.75rem;
		animation-delay: 50ms;
	}

	.cb-dust.p3 {
		left: 45%;
		bottom: -0.25rem;
		width: 0.44rem;
		height: 0.44rem;
		--dx: 0.2rem;
		--dy: 0.85rem;
		animation-delay: 90ms;
	}

	@keyframes cb-dust {
		0% {
			opacity: 0.95;
			transform: translate(0, 0) scale(0.5);
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(1.5);
		}
	}

	.cb-burst {
		left: 50%;
		top: 46%;
	}

	.cb-ledge {
		position: absolute;
		left: 9%;
		right: 9%;
		bottom: -0.95rem;
		height: 0.6rem;
		display: flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0 0.6rem;
		border-radius: 0.3rem;
		background: linear-gradient(#d69a58, #a86f38);
		border: 2px solid #8f5a2b;
		box-shadow: 0 0.18rem 0 #6f4520;
	}

	.cb-chalkstick {
		height: 0.26rem;
		border-radius: 999px;
	}

	.cb-chalkstick.w {
		width: 1.1rem;
		background: #fff8e7;
	}

	.cb-chalkstick.y {
		width: 0.8rem;
		background: #ffd66e;
	}

	.cb-chalkstick.p {
		width: 0.7rem;
		background: #f4a3a3;
	}

	.cb-leg {
		position: absolute;
		bottom: -2.6rem;
		width: 0.45rem;
		height: 2.9rem;
		border-radius: 0.22rem;
		background: linear-gradient(#b9793f, #8f5a2b);
		transform-origin: top center;
		z-index: -1;
	}

	.cb-leg.l {
		left: 14%;
		transform: rotate(12deg);
	}

	.cb-leg.r {
		right: 14%;
		transform: rotate(-12deg);
	}

	.cb-bunny {
		position: absolute;
		right: 0.75rem;
		bottom: 3.5rem;
		width: 6.4rem;
		height: 7.6rem;
		z-index: 6;
	}

	.cb-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cb-bunny.hop {
		animation: abc-hop 560ms ease-in-out;
	}

	.cb-pointer {
		position: absolute;
		left: -9rem;
		top: 2.6rem;
		width: 10rem;
		height: 0.3rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #d9a66c, #a86f38);
		box-shadow: 0 1px 0 rgba(60, 35, 20, 0.25);
		transform-origin: right center;
		transform: rotate(48deg);
		z-index: -1;
	}

	.cb-pointer.wiggle {
		animation: cb-point 540ms ease-in-out;
	}

	@keyframes cb-point {
		0%,
		100% {
			transform: rotate(48deg);
		}
		25% {
			transform: rotate(36deg);
		}
		50% {
			transform: rotate(58deg);
		}
		75% {
			transform: rotate(42deg);
		}
	}

	.cb-star {
		position: absolute;
		left: -0.55rem;
		top: 50%;
		transform: translateY(-50%);
		font-style: normal;
		font-size: 1.3rem;
		line-height: 1;
		color: #ffd66e;
		text-shadow: 0 2px 0 #c4841a;
	}

	.cb-tray {
		position: absolute;
		left: 50%;
		bottom: 0.72rem;
		transform: translateX(-50%);
		z-index: 8;
		display: flex;
		align-items: center;
		gap: 0.55rem;
		padding: 0.72rem 0.65rem 0.38rem;
		border-radius: 0.85rem;
		background: linear-gradient(#b9793f, #9a6230);
		border: 2px solid #7c4f25;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.2),
			0 0.28rem 0 #6f4520;
	}

	.cb-card {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.5rem;
		height: 4.05rem;
		padding: 0;
		border-radius: 0.55rem;
		border: 2.5px solid #e9d8b8;
		background: linear-gradient(#3f6355, #2b493e);
		color: #fff8e7;
		font-family: 'Chalkboard SE', 'Comic Sans MS', 'Marker Felt', ui-rounded, sans-serif;
		font-size: 2.05rem;
		font-weight: 800;
		line-height: 1;
		text-shadow: 0 0 0.35rem rgba(255, 248, 231, 0.45);
		box-shadow:
			0 0.25rem 0 #1d332b,
			0 0.45rem 0.6rem rgba(40, 25, 10, 0.28);
	}

	.cb-card::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.62rem;
		width: 1.05rem;
		height: 0.62rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.12rem 0.12rem;
		background: linear-gradient(#e0aa54, #c4841a);
		border: 2px solid #9a6418;
	}

	.cb-card.good {
		background: linear-gradient(#6fbf73, #3f8f42);
		border-color: #eef9ea;
		color: #ffffff;
		text-shadow: 0 1px 0 rgba(0, 0, 0, 0.18);
		box-shadow:
			0 0.25rem 0 #2d6b32,
			0 0.45rem 0.7rem rgba(63, 143, 66, 0.35);
		animation: abc-pop 380ms ease-out;
	}

	.cb-card.wrong {
		background: linear-gradient(#f58a80, #e4574f);
		border-color: #fdecea;
		color: #ffffff;
		text-shadow: 0 1px 0 rgba(0, 0, 0, 0.18);
		box-shadow: 0 0.25rem 0 #b93a34;
		animation: abc-wobble 420ms ease-in-out;
	}

	/* ══ C — Alphabet caterpillar (ac-) ═════════════════════════════════════ */
	.ac-stage {
		height: 23rem;
		background: #a6dcff;
		border-color: #cfe8c8;
	}

	.ac-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		background: linear-gradient(#9fd8ff, #dff4ff 48%, #f1fbe9 62%);
	}

	.ac-sun {
		position: absolute;
		left: 1.5rem;
		top: 1.1rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		z-index: 1;
		background: radial-gradient(circle at 38% 35%, #fff5b8, #ffd24a 62%, #f5a623);
		box-shadow:
			0 0 0 0.4rem rgba(255, 224, 130, 0.32),
			0 0 1.5rem rgba(255, 200, 80, 0.55);
		animation: ac-sun-pulse 4.5s ease-in-out infinite;
	}

	@keyframes ac-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.06);
		}
	}

	.ac-cloud {
		position: absolute;
		height: 1.3rem;
		width: 3.6rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		z-index: 1;
	}

	.ac-cloud::before,
	.ac-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.ac-cloud::before {
		width: 1.8rem;
		height: 1.8rem;
		left: 0.5rem;
		top: -0.75rem;
	}

	.ac-cloud::after {
		width: 1.3rem;
		height: 1.3rem;
		right: 0.5rem;
		top: -0.5rem;
	}

	.ac-cloud.c1 {
		left: 30%;
		top: 2.1rem;
		animation: ac-drift 20s ease-in-out infinite alternate;
	}

	.ac-cloud.c2 {
		right: 16%;
		top: 3.6rem;
		transform: scale(0.75);
		opacity: 0.86;
		animation: ac-drift 24s ease-in-out -5s infinite alternate-reverse;
	}

	@keyframes ac-drift {
		from {
			margin-left: -0.7rem;
		}
		to {
			margin-left: 0.8rem;
		}
	}

	.ac-hill {
		position: absolute;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		z-index: 1;
	}

	.ac-hill.back {
		left: -14%;
		width: 68%;
		top: 6.6rem;
		height: 4.4rem;
		background: #b6e3a4;
	}

	.ac-hill.front {
		right: -16%;
		width: 72%;
		top: 7.4rem;
		height: 4rem;
		background: #96d68c;
	}

	.ac-meadow {
		position: absolute;
		left: 0;
		right: 0;
		top: 8.6rem;
		bottom: 0;
		z-index: 2;
		background: linear-gradient(#8fd18b, #76c579 42%, #62b46a);
	}

	.ac-meadow::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: -0.45rem;
		height: 0.5rem;
		background: radial-gradient(circle at 0.5rem 0.5rem, #8fd18b 0 0.48rem, transparent 0.49rem)
			repeat-x;
		background-size: 1rem 0.5rem;
	}

	.ac-meadow::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.8rem;
		background:
			radial-gradient(ellipse at 15% 100%, rgba(50, 120, 60, 0.22) 0 30%, transparent 31%),
			radial-gradient(ellipse at 55% 100%, rgba(50, 120, 60, 0.16) 0 34%, transparent 35%),
			radial-gradient(ellipse at 90% 100%, rgba(50, 120, 60, 0.2) 0 30%, transparent 31%);
	}

	.ac-flower {
		position: absolute;
		width: 1.4rem;
		height: 2.2rem;
		z-index: 3;
		transform-origin: 50% 100%;
		transform: scale(var(--s, 1));
		animation: ac-sway 3.2s ease-in-out infinite;
	}

	.ac-flower::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.16rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #3f8f42;
	}

	.ac-flower b {
		position: absolute;
		left: 50%;
		top: 0.42rem;
		width: 0.5rem;
		height: 0.5rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #ffd66e;
		box-shadow:
			0 -0.34rem 0 var(--fc, #ffe0ec),
			0 0.34rem 0 var(--fc, #ffe0ec),
			-0.34rem 0 0 var(--fc, #ffe0ec),
			0.34rem 0 0 var(--fc, #ffe0ec);
		z-index: 1;
	}

	@keyframes ac-sway {
		0%,
		100% {
			transform: scale(var(--s, 1)) rotate(-4deg);
		}
		50% {
			transform: scale(var(--s, 1)) rotate(4deg);
		}
	}

	.ac-flower.f1 {
		left: 6%;
		top: 12.4rem;
		--fc: #ffe0ec;
		animation-delay: -0.4s;
	}

	.ac-flower.f2 {
		left: 17%;
		top: 14.6rem;
		--s: 0.82;
		--fc: #fff2b0;
		animation-delay: -1.3s;
	}

	.ac-flower.f3 {
		right: 8%;
		top: 13.2rem;
		--fc: #e6d6ff;
		animation-delay: -0.9s;
	}

	.ac-flower.f4 {
		right: 20%;
		top: 15.4rem;
		--s: 0.8;
		--fc: #ffe0ec;
		animation-delay: -2s;
	}

	.ac-flower.f5 {
		left: 3%;
		top: 17rem;
		--s: 0.72;
		--fc: #fff2b0;
		animation-delay: -1.7s;
	}

	.ac-flower.f6 {
		right: 4%;
		top: 17.6rem;
		--s: 0.74;
		--fc: #e6d6ff;
		animation-delay: -0.6s;
	}

	.ac-butterfly {
		position: absolute;
		right: 9rem;
		top: 3.3rem;
		width: 1.9rem;
		height: 1.5rem;
		z-index: 3;
		animation: ac-flutter 5s ease-in-out infinite;
	}

	.ac-butterfly i {
		position: absolute;
		top: 0;
		width: 0.9rem;
		height: 1.3rem;
		border-radius: 80% 80% 60% 60%;
		background: linear-gradient(#ffd66e, #f5a623);
		border: 1.5px solid #c4841a;
	}

	.ac-butterfly i:first-child {
		left: 0;
		transform-origin: right center;
		transform: rotate(-18deg);
	}

	.ac-butterfly i:last-child {
		right: 0;
		transform-origin: left center;
		transform: rotate(18deg);
	}

	@keyframes ac-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-4deg);
		}
		50% {
			transform: translate(0.7rem, -0.5rem) rotate(5deg);
		}
	}

	.ac-critter {
		position: absolute;
		left: 50%;
		top: 5.6rem;
		transform: translateX(-50%);
		z-index: 5;
		display: flex;
		align-items: center;
		gap: 0.14rem;
		max-width: calc(100% - 0.8rem);
	}

	.ac-critter.good {
		animation: ac-parade 760ms ease-in-out;
	}

	@keyframes ac-parade {
		0%,
		100% {
			transform: translateX(-50%) rotate(0deg);
		}
		18% {
			transform: translateX(calc(-50% - 0.45rem)) rotate(-2deg);
		}
		42% {
			transform: translateX(calc(-50% + 0.6rem)) rotate(2deg);
		}
		66% {
			transform: translateX(calc(-50% + 0.2rem)) rotate(-1deg);
		}
		84% {
			transform: translateX(calc(-50% - 0.12rem)) rotate(0.6deg);
		}
	}

	.ac-head {
		position: relative;
		flex: none;
		width: 4.2rem;
		height: 4.2rem;
		margin-right: -0.35rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 28%, #b9ec9a, #6fbf73 68%, #4f9f57);
		border: 2.5px solid #3f8f42;
		box-shadow:
			inset 0 -0.4rem 0 rgba(0, 0, 0, 0.08),
			inset 0 0.35rem 0 rgba(255, 255, 255, 0.25);
		z-index: 2;
	}

	.ac-head::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.42rem;
		width: 0.9rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #3f7a44;
		z-index: -1;
	}

	.ac-antenna {
		position: absolute;
		top: -0.95rem;
		width: 0.16rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #3f8f42;
		transform-origin: 50% 100%;
	}

	.ac-antenna.a1 {
		left: 0.85rem;
		transform: rotate(-24deg);
	}

	.ac-antenna.a2 {
		left: 2.05rem;
		transform: rotate(16deg);
	}

	.ac-antenna b {
		position: absolute;
		left: 50%;
		top: -0.34rem;
		width: 0.56rem;
		height: 0.56rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		border: 2px solid #c4841a;
	}

	.ac-eye {
		position: absolute;
		top: 1.2rem;
		width: 0.82rem;
		height: 0.86rem;
		border-radius: 50%;
		background: #ffffff;
		border: 1.5px solid #2d5c33;
	}

	.ac-eye.e1 {
		left: 0.82rem;
	}

	.ac-eye.e2 {
		left: 2rem;
	}

	.ac-eye b {
		position: absolute;
		left: 0.08rem;
		top: 50%;
		width: 0.36rem;
		height: 0.36rem;
		transform: translateY(-50%);
		border-radius: 50%;
		background: #2f2320;
	}

	.ac-cheek {
		position: absolute;
		top: 2.15rem;
		width: 0.56rem;
		height: 0.36rem;
		border-radius: 50%;
		background: rgba(244, 163, 163, 0.85);
	}

	.ac-cheek.c1 {
		left: 0.35rem;
	}

	.ac-cheek.c2 {
		left: 2.75rem;
	}

	.ac-smile {
		position: absolute;
		left: 1.25rem;
		top: 2.1rem;
		width: 1.25rem;
		height: 0.72rem;
		border-bottom: 3px solid #2d5c33;
		border-radius: 0 0 60% 60%;
	}

	.ac-seg {
		position: relative;
		flex: none;
		display: grid;
		place-items: center;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		border: 2.5px solid rgba(40, 70, 40, 0.32);
		color: #ffffff;
		font-size: 1.95rem;
		font-weight: 900;
		line-height: 1;
		text-shadow: 0 2px 0 rgba(0, 0, 0, 0.16);
		box-shadow:
			inset 0 0.36rem 0 rgba(255, 255, 255, 0.28),
			inset 0 -0.32rem 0 rgba(0, 0, 0, 0.1);
	}

	.ac-seg::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.44rem;
		width: 0.86rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: rgba(45, 92, 51, 0.65);
		z-index: -1;
	}

	.ac-seg.ac-c0 {
		background: radial-gradient(circle at 35% 28%, #a7e08f, #5da85f);
		border-color: #3f8f42;
	}

	.ac-seg.ac-c1 {
		background: radial-gradient(circle at 35% 28%, #a9e0f7, #5aa9e6);
		border-color: #3d7fb5;
	}

	.ac-seg.ac-c2 {
		background: radial-gradient(circle at 35% 28%, #ffe08a, #f5a623);
		border-color: #c4841a;
	}

	.ac-seg.ac-c3 {
		background: radial-gradient(circle at 35% 28%, #cbb7f7, #9b7ed9);
		border-color: #7559b8;
	}

	.ac-next {
		width: 3.5rem;
		height: 3.5rem;
		background: #f3faee;
		border: 2.5px dashed #6b9f62;
		color: #5d8f55;
		text-shadow: none;
		box-shadow: inset 0 0 0 3px #fffdf7;
	}

	.ac-next.good {
		background: radial-gradient(circle at 35% 28%, #b9ec9a, #5fb85f);
		border: 2.5px solid #3f8f42;
		color: #ffffff;
		text-shadow: 0 2px 0 rgba(0, 0, 0, 0.16);
		box-shadow:
			0 0 0 4px rgba(143, 209, 139, 0.38),
			0 0.35rem 0.8rem rgba(63, 143, 66, 0.35);
		animation: abc-pop 380ms ease-out;
	}

	.ac-burst {
		left: 50%;
		top: 46%;
	}

	.ac-cards-wrap {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 1.5rem;
		z-index: 7;
		display: flex;
		justify-content: center;
	}

	.ac-cards {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.75rem;
	}

	.ac-card {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.9rem;
		height: 4.2rem;
		padding: 0;
		border-radius: 0.55rem 1.7rem 0.55rem 1.7rem;
		border: 2.5px solid #3f8f42;
		background: linear-gradient(135deg, #b2e69c, #6cbf6c 55%, #5da85f);
		color: #234d26;
		box-shadow:
			0 0.24rem 0 #3f7a44,
			0 0.42rem 0.7rem rgba(40, 80, 30, 0.24),
			inset 0 0.3rem 0 rgba(255, 255, 255, 0.28);
	}

	.ac-card::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 62%;
		height: 2px;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.38);
		transform: translate(-50%, -50%) rotate(-45deg);
	}

	.ac-card-letter {
		position: relative;
		z-index: 1;
		font-size: 2.05rem;
		font-weight: 900;
		line-height: 1;
		text-shadow: 0 1px 0 rgba(255, 255, 255, 0.35);
	}

	.ac-card.good {
		background: linear-gradient(135deg, #8fd18b, #3f8f42);
		border-color: #2d6b32;
		color: #ffffff;
		box-shadow:
			0 0.24rem 0 #2d6b32,
			0 0.42rem 0.7rem rgba(63, 143, 66, 0.35);
		animation: abc-pop 380ms ease-out;
	}

	.ac-card.good .ac-card-letter {
		text-shadow: 0 2px 0 rgba(0, 0, 0, 0.16);
	}

	.ac-card.wrong {
		background: linear-gradient(135deg, #f7a59c, #e4574f);
		border-color: #b93a34;
		color: #ffffff;
		box-shadow: 0 0.24rem 0 #b93a34;
		animation: abc-wobble 420ms ease-in-out;
	}

	.ac-card.wrong .ac-card-letter {
		text-shadow: 0 2px 0 rgba(0, 0, 0, 0.16);
	}

	.ac-bunny {
		position: absolute;
		right: 0.85rem;
		bottom: 0.65rem;
		width: 3.9rem;
		height: 4.1rem;
		z-index: 6;
	}

	.ac-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ac-bunny.hop {
		animation: abc-hop 560ms ease-in-out;
	}

	/* ── Floating prototype switcher (dev only) ───────────────────────────── */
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
		min-width: 13.4rem;
		text-align: center;
		line-height: 1.2;
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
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
			padding: 0.95rem 0.8rem 0.85rem;
		}
		.proto-kicker {
			font-size: 0.64rem;
			letter-spacing: 0.04em;
		}
		.proto-title {
			font-size: 1.5rem;
		}
		.proto-sub {
			font-size: 0.8rem;
		}
		.abc-prompt {
			font-size: 0.92rem;
			padding: 0.24rem 0.8rem;
		}
		.abc-helper {
			font-size: 0.74rem;
			padding: 0.2rem 0.55rem;
		}
		.feedback {
			font-size: 1.2rem;
		}
		.proto-switcher {
			font-size: 0.74rem;
			gap: 0.35rem;
			padding: 0.28rem 0.35rem;
		}
		.proto-switcher-label {
			min-width: 11.4rem;
		}
		.proto-switcher-arrow {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1rem;
		}
		.cue-grid {
			grid-template-columns: repeat(5, minmax(0, 1fr));
			gap: 0.35rem;
		}

		/* A mobile */
		.at-stage {
			height: 21.8rem;
		}
		.at-sky {
			inset: 0 0 8.05rem 0;
		}
		.at-platform {
			top: 8.05rem;
		}
		.at-canopy {
			height: 1.25rem;
			background: repeating-linear-gradient(90deg, #e4574f 0 1.1rem, #fff4e2 1.1rem 2.2rem);
		}
		.at-canopy::after {
			height: 0.45rem;
			background:
				radial-gradient(circle at 0.55rem 0, #e4574f 0 0.4rem, transparent 0.41rem) 0 0 / 2.2rem
					0.45rem repeat-x,
				radial-gradient(circle at 0.55rem 0, #fff4e2 0 0.4rem, transparent 0.41rem) 1.1rem 0 /
					2.2rem 0.45rem repeat-x;
		}
		.at-sun {
			width: 2.1rem;
			height: 2.1rem;
			right: 0.7rem;
			top: 1.75rem;
		}
		.at-cloud.c1 {
			left: 4%;
			top: 2.1rem;
			transform: scale(0.7);
		}
		.at-cloud.c2 {
			display: none;
		}
		.at-hill.back {
			top: 5.3rem;
			height: 3.2rem;
		}
		.at-hill.front {
			top: 5.8rem;
			height: 2.8rem;
		}
		.at-sign {
			display: none;
		}
		.at-lamp {
			display: none;
		}
		.at-train {
			top: 1.95rem;
		}
		.at-engine {
			width: 3.7rem;
			height: 6.2rem;
			margin-right: 0.3rem;
		}
		.at-cab {
			width: 2.65rem;
			height: 4.45rem;
			bottom: 1.12rem;
			border-radius: 0.65rem 0.65rem 0.35rem 0.35rem;
			border-width: 2px;
		}
		.at-cab::before {
			height: 0.58rem;
			top: -0.34rem;
			border-width: 2px;
		}
		.at-cab-window {
			left: 0.5rem;
			top: 0.85rem;
			width: 1.25rem;
			height: 1.3rem;
			border-width: 2px;
		}
		.at-boiler {
			width: 2.7rem;
			height: 2.55rem;
			bottom: 1.12rem;
			border-width: 2px;
		}
		.at-headlight {
			width: 0.58rem;
			height: 0.58rem;
			border-width: 1.5px;
		}
		.at-chimney {
			left: 0.42rem;
			bottom: 3.55rem;
			width: 0.95rem;
			height: 1.5rem;
			border-width: 2px;
		}
		.at-chimney::before {
			height: 0.46rem;
			top: -0.38rem;
			left: -0.22rem;
			right: -0.22rem;
			border-width: 2px;
		}
		.at-smoke {
			width: 0.7rem;
			height: 0.7rem;
			margin-left: -0.35rem;
		}
		.at-engine .ey1 {
			left: 0.35rem;
			width: 1.32rem;
			height: 1.32rem;
			border-width: 2px;
		}
		.at-engine .ey2 {
			left: 1.62rem;
			width: 1.78rem;
			height: 1.78rem;
			border-width: 2px;
		}
		.at-cowcatcher {
			width: 0.68rem;
			height: 0.72rem;
			left: -0.32rem;
		}
		.at-wagons {
			gap: 0.24rem;
		}
		.at-wagons::before {
			left: -0.3rem;
			top: 1.85rem;
			width: 0.3rem;
			height: 0.2rem;
		}
		.at-wagon {
			width: 2.35rem;
			height: 3.6rem;
			margin-bottom: 0.82rem;
		}
		.at-wagon::before {
			left: -0.24rem;
			top: 1.85rem;
			width: 0.24rem;
			height: 0.2rem;
		}
		.at-wagon-body {
			border-width: 2px;
			border-radius: 0.65rem 0.65rem 0.4rem 0.4rem;
			font-size: 1.45rem;
		}
		.at-answer .at-wagon-body {
			border-width: 2px;
		}
		.at-answer.good .at-wagon-body {
			border-width: 2px;
		}
		.at-wagon .at-wheel {
			width: 0.88rem;
			height: 0.88rem;
			bottom: -0.26rem;
			border-width: 1.5px;
		}
		.at-wagon .w1 {
			left: 0.2rem;
		}
		.at-wagon .w2 {
			right: 0.2rem;
		}
		.at-tickets-wrap {
			top: 10.25rem;
			gap: 0.25rem;
		}
		.at-ticket-label {
			font-size: 0.53rem;
			padding: 0.06rem 0.5rem;
		}
		.at-tickets {
			gap: 0.5rem;
		}
		.at-ticket {
			width: 3.5rem;
			height: 3.8rem;
			grid-template-columns: 1fr 0.68rem;
			border-width: 2px;
			border-radius: 0.5rem;
		}
		.at-ticket-letter {
			font-size: 1.7rem;
		}
		.at-ticket-stub {
			border-left-width: 1.5px;
		}
		.at-bunny {
			width: 3.2rem;
			height: 3.35rem;
			right: 0.45rem;
			bottom: 0.35rem;
		}
		.at-cap {
			width: 1.55rem;
			height: 0.58rem;
			top: 0.82rem;
			border-width: 1.5px;
		}
		.at-cap::after {
			bottom: -0.26rem;
			height: 0.28rem;
		}

		/* B mobile */
		.cb-stage {
			height: 22rem;
		}
		.cb-window {
			display: none;
		}
		.cb-bunting {
			padding: 0.15rem 0.3rem 0;
		}
		.cb-tri {
			width: 0.92rem;
			height: 0.78rem;
		}
		.cb-easel {
			top: 1.7rem;
			width: calc(100% - 1.2rem);
		}
		.cb-board {
			padding: 0.5rem 0.35rem 0.55rem;
			border-width: 0.42rem;
			border-radius: 0.75rem;
		}
		.cb-chalk-row {
			gap: 0.2rem;
			min-height: 4.5rem;
		}
		.cb-chalk {
			width: 2.1rem;
			height: 3.2rem;
			font-size: 1.8rem;
		}
		.cb-gap {
			width: 3.1rem;
			height: 3.5rem;
			font-size: 1.8rem;
			margin-left: 0.1rem;
			border-width: 2px;
		}
		.cb-gap.good {
			border-width: 2px;
		}
		.cb-ledge {
			bottom: -0.8rem;
			height: 0.5rem;
		}
		.cb-leg {
			bottom: -2.1rem;
			height: 2.3rem;
			width: 0.38rem;
		}
		.cb-floor {
			height: 5.2rem;
		}
		.cb-plant {
			display: none;
		}
		.cb-bunny {
			width: 3.7rem;
			height: 4.3rem;
			right: 0.3rem;
			bottom: 4.15rem;
		}
		.cb-pointer {
			left: -1.7rem;
			top: 1.15rem;
			width: 2.7rem;
			height: 0.22rem;
		}
		.cb-star {
			font-size: 0.85rem;
			left: -0.38rem;
		}
		.cb-tray {
			bottom: 0.62rem;
			gap: 0.5rem;
			padding: 0.64rem 0.5rem 0.34rem;
		}
		.cb-card {
			width: 3.3rem;
			height: 3.85rem;
			font-size: 1.82rem;
		}
		.cb-card::before {
			top: -0.52rem;
			width: 0.9rem;
			height: 0.52rem;
		}

		/* C mobile */
		.ac-stage {
			height: 21.5rem;
		}
		.ac-sun {
			width: 2.1rem;
			height: 2.1rem;
			left: 0.8rem;
			top: 0.8rem;
		}
		.ac-cloud.c1 {
			left: 26%;
			top: 1.5rem;
			transform: scale(0.7);
		}
		.ac-cloud.c2 {
			display: none;
		}
		.ac-hill.back {
			top: 5.4rem;
			height: 3.4rem;
		}
		.ac-hill.front {
			top: 6.1rem;
			height: 3rem;
		}
		.ac-meadow {
			top: 7.2rem;
		}
		.ac-butterfly {
			display: none;
		}
		.ac-flower.f1 {
			left: 5%;
			top: 11.4rem;
			--s: 0.78;
		}
		.ac-flower.f2 {
			left: 15%;
			top: 13.3rem;
			--s: 0.64;
		}
		.ac-flower.f3 {
			right: 7%;
			top: 12.2rem;
			--s: 0.78;
		}
		.ac-flower.f4 {
			right: 17%;
			top: 14rem;
			--s: 0.62;
		}
		.ac-flower.f5,
		.ac-flower.f6 {
			display: none;
		}
		.ac-critter {
			top: 5.5rem;
			gap: 0.1rem;
		}
		.ac-head {
			width: 3.15rem;
			height: 3.15rem;
			border-width: 2px;
			margin-right: -0.28rem;
		}
		.ac-head::after {
			bottom: -0.32rem;
			width: 0.68rem;
			height: 0.32rem;
		}
		.ac-antenna {
			top: -0.72rem;
			height: 0.88rem;
			width: 0.14rem;
		}
		.ac-antenna.a1 {
			left: 0.62rem;
		}
		.ac-antenna.a2 {
			left: 1.56rem;
		}
		.ac-antenna b {
			width: 0.44rem;
			height: 0.44rem;
			top: -0.26rem;
			border-width: 1.5px;
		}
		.ac-eye {
			top: 0.9rem;
			width: 0.62rem;
			height: 0.66rem;
			border-width: 1px;
		}
		.ac-eye.e1 {
			left: 0.6rem;
		}
		.ac-eye.e2 {
			left: 1.48rem;
		}
		.ac-eye b {
			width: 0.28rem;
			height: 0.28rem;
			left: 0.05rem;
		}
		.ac-cheek {
			top: 1.62rem;
			width: 0.42rem;
			height: 0.28rem;
		}
		.ac-cheek.c1 {
			left: 0.26rem;
		}
		.ac-cheek.c2 {
			left: 2.05rem;
		}
		.ac-smile {
			left: 0.92rem;
			top: 1.58rem;
			width: 0.95rem;
			height: 0.55rem;
			border-bottom-width: 2.5px;
		}
		.ac-seg {
			width: 2.5rem;
			height: 2.5rem;
			font-size: 1.42rem;
			border-width: 2px;
		}
		.ac-seg::after {
			bottom: -0.34rem;
			width: 0.66rem;
			height: 0.32rem;
		}
		.ac-next {
			width: 2.7rem;
			height: 2.7rem;
			border-width: 2px;
		}
		.ac-next.good {
			border-width: 2px;
		}
		.ac-cards-wrap {
			bottom: 1.15rem;
		}
		.ac-cards {
			gap: 0.5rem;
		}
		.ac-card {
			width: 3.35rem;
			height: 3.85rem;
			border-width: 2px;
		}
		.ac-card-letter {
			font-size: 1.75rem;
		}
		.ac-bunny {
			top: 0.5rem;
			right: 0.5rem;
			bottom: auto;
			width: 2.85rem;
			height: 3.05rem;
		}
	}

	/* ── Reduced motion: ambient off, transitions 0s, static results ──────── */
	@media (prefers-reduced-motion: reduce) {
		.abc-stage *,
		.abc-stage *::before,
		.abc-stage *::after,
		.proto-done *,
		.proto-done *::before,
		.proto-done *::after {
			animation: none !important;
			transition: none !important;
		}
		.abc-burst {
			display: none !important;
		}
		.proto-tab,
		.proto-switcher-arrow,
		.abc-pip,
		.abc-helper,
		.abc-prompt {
			transition: none !important;
		}
		.proto-shell :global(.idle-bob),
		.proto-shell :global(.btn),
		:global(a.back-link) {
			animation: none !important;
		}
	}
</style>
