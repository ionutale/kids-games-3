<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Complete the set redesign, round 1 (3 mechanics).
	 * One shared rule set (complete-set.ts): two matching pictures are shown and
	 * the child taps the missing third of a kind. Three genuinely different
	 * scenes over the same four demo boards mirroring levels 1 / 4 / 7 / 10 of
	 * SET_LEVELS (optionCount 2 / 3 / 4 / 5):
	 *   A Picnic trio plates (tp-)     — sunny gingham picnic, two matching
	 *                                    pictures on wooden plates + empty dashed
	 *                                    plate, option cards in a picnic tray.
	 *   B Bunny's market shelf (ms-)   — sunny market stall (awning, bunting,
	 *                                    crates, counter, bunny shopkeeper), two
	 *                                    matching items on the shelf + dashed shelf
	 *                                    slot, option cards in a crate.
	 *   C Toy-box workshop (tw-)       — cozy workshop (pegboard, workbench,
	 *                                    paint pots, bunny maker), two matching
	 *                                    toys on three pegs + empty third peg,
	 *                                    option toy tiles in a wooden box.
	 * Art is limited to the existing SetFaceArt, shared BunnyFace (happy) and
	 * FruitArt. No new art or message keys. Never merged.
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
	} from '#lib/complete-set-prototype.js';
	import type { SetFaceId } from '#lib/complete-set.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import SetFaceArt from '#lib/components/SetFaceArt.svelte';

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
	const FLOWERS = [0, 1, 2, 3, 4];
	const PAINT_POTS = ['#e4574f', '#5aa9e6', '#f5c84c', '#6aa84f'];

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/complete-set', { locale }));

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
	let picked = $state<SetFaceId | null>(null);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const phase = $derived<'answer' | 'done'>(done ? 'done' : 'answer');
	const locked = $derived(feedback !== null);
	const prefix = $derived(active.prefix);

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
	function answer(face: SetFaceId): void {
		if (!alive || done || feedback !== null) return;
		picked = face;
		if (face === current.answer) {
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
		if (feedback === 'wrong') return active.wrong;
		return active.idle;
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
			choice = `Picked ${picked} · not the match`;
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

	const promptText = $derived(m.set_prompt());
	const hintText = $derived(m.set_hint());
	const descText = $derived(m.set_desc());
	const nameText = $derived(m.set_name());
	const allLevelsText = $derived(m.allLevels());
	const correctText = $derived(m.correctTap());
	const tryAgainText = $derived(m.tryAgain());
</script>

<svelte:head>
	<title>Lumi — Complete the set redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {allLevelsText}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Complete the set — mechanics</h1>
		<p>
			Learning goal: <strong>{descText}</strong> Existing shape: one <code>CompleteSetRound</code>
			— three-of-a-kind <code>shown</code> faces (<code>[match, match]</code>), the matching
			<code>answer</code>
			and shuffled <code>options</code> built by <code>pickRounds(config)</code> from
			<code>SET_LEVELS</code>
			(pool / <code>optionCount</code> 2→5 / <code>shownCount</code> 2, <code>SET_ROUNDS = 3</code>)
			— with prompt <strong class="proto-prompt">“{promptText}”</strong> (<code>set_prompt</code>)
			and hint <strong class="proto-hint">“{hintText}”</strong> (<code>set_hint</code>). Round 1
			prototypes three mechanics over the same four demo boards that mirror the level ladder: Board
			1 Level 1 · EARLY pool · shown apple apple → answer apple (options apple, star); Board 2 Level
			4 · MID pool · shown banana banana → answer banana (options heart, banana, ball); Board 3
			Level 7 · ALL pool · shown star star → answer star (options apple, banana, star, orange);
			Board 4 Level 10 · ALL pool · shown block block → answer block (options heart, banana, apple,
			block, pear) — using <code>set_name</code>
			({nameText}), <code>set_prompt</code> ({promptText}), <code>correctTap</code> ({correctText})
			and <code>tryAgain</code> ({tryAgainText}).
			<strong>A Picnic trio plates</strong> lays a sunny gingham picnic (sky, sun, clouds, hills,
			grass, hamper, flowers, butterflies, shared bunny): two matching pictures sit on wooden
			plates, a third empty dashed plate waits with <code>?</code>, and option cards sit in a picnic
			tray; the right card snaps onto the third plate green, the pair and trio glow with a honey
			loop and ✓, 6 sparks and a bunny hop.
			<strong>B Bunny’s market shelf</strong> opens a sunny market stall (striped awning, bunting,
			crates, counter, shared bunny shopkeeper): two matching items sit on the shelf beside an empty
			dashed shelf slot <code>?</code>, and option cards sit in a crate; the right card slides into
			the shelf slot green with a honey glow and 6 sparks.
			<strong>C Toy-box workshop</strong> enters a cozy toy workshop (pegboard, workbench, paint
			pots, shared bunny maker): two matching toys hang on the three workshop pegs beside an empty
			dashed peg <code>?</code>, and option toy tiles sit in a wooden box; the right tile pops onto
			the third peg green with a honey trio arc and 6 sparks. Wrong choices wobble coral with
			<code>tryAgain</code>
			“{tryAgainText}” and a 900 ms lock (misses counted, options ignored, no fail state); right
			choices show <code>correctTap</code>
			“{correctText}” with a 1040 ms hold while the current honey pip waits empty, then fills and
			advances. Every run ends on a dashed wooden frame win card with realistic apple + watermelon
			art, 3 stars, Confetti and Play again, above the 10 shared realistic
			<code>fruit.*</code> stickers in the tray. No new art or message keys: faces reuse existing
			<code>SetFaceArt</code>, scenes are pure CSS, art is limited to shared <code>BunnyFace</code>
			(happy) and <code>FruitArt</code>, and prototype helper, banner and state-panel copy is plain
			English by design. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Complete the set round 1 mechanics">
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
					<div class="cs-win-art {prefix}-win-art" aria-hidden="true">
						<span class="cs-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="cs-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{active.doneTitle}</h2>
					<p>{active.doneSubtitle}</p>
					<div class="cs-win-stars {prefix}-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					<button class="btn" type="button" onclick={start}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{nameText}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<p class="cs-prompt" data-prompt="set">{promptText}</p>
				<p
					class="cs-helper {prefix}-helper"
					class:good={feedback === 'correct'}
					class:retry={feedback === 'wrong'}
				>
					{helper}
				</p>
				<div class="cs-pips" aria-hidden="true">
					{#each pips as full, index (index)}
						<span class="cs-pip" class:full></span>
					{/each}
				</div>

				{#if iteration === 'A'}
					<!-- ── A — Picnic trio plates (tp-) ─────────────────────────── -->
					<div
						class="cs-stage tp-stage"
						class:reduced
						data-mechanic="A"
						data-kind="A"
						data-board={board + 1}
						data-phase={phase}
						data-shown={current.shown.join(' ')}
						data-answer={current.answer}
						data-feedback={feedback ?? ''}
					>
						<span class="tp-sky" aria-hidden="true"></span>
						<span class="tp-sun" aria-hidden="true"></span>
						<span class="tp-cloud tp-cloud-1" aria-hidden="true"></span>
						<span class="tp-cloud tp-cloud-2" aria-hidden="true"></span>
						<span class="tp-hill tp-hill-1" aria-hidden="true"></span>
						<span class="tp-hill tp-hill-2" aria-hidden="true"></span>
						<span class="tp-grass" aria-hidden="true"></span>
						{#each FLOWERS as f (f)}
							<span class="tp-flower tp-flower-{f + 1}" aria-hidden="true"></span>
						{/each}
						<span class="tp-butterfly tp-butterfly-1" aria-hidden="true"></span>
						<span class="tp-butterfly tp-butterfly-2" aria-hidden="true"></span>
						<span class="tp-blanket" aria-hidden="true"></span>
						<span class="tp-hamper" aria-hidden="true">
							<span class="tp-hamper-lid"></span>
							<span class="tp-hamper-handle"></span>
						</span>
						<div class="tp-bunny cs-bunny" class:hop={feedback === 'correct'} aria-hidden="true">
							<BunnyFace emotion="happy" i={0} />
						</div>

						<div class="tp-plates-wrap">
							<div class="tp-plates cs-slots" aria-hidden="true">
								{#each current.shown as face, i (face + String(i))}
									<div
										class="tp-plate"
										class:good={feedback === 'correct'}
										data-slot={String(i)}
										data-face={face}
									>
										<span class="tp-plate-rim"></span>
										<span class="tp-plate-face"><SetFaceArt {face} {i} /></span>
									</div>
								{/each}
								<div
									class="tp-plate tp-plate-answer"
									class:good={feedback === 'correct'}
									class:empty={feedback !== 'correct'}
									data-slot="answer"
									data-face={feedback === 'correct' ? (picked ?? '') : ''}
								>
									<span class="tp-plate-rim"></span>
									{#if feedback === 'correct' && picked}
										<span class="tp-plate-face tp-answer-face">
											<SetFaceArt face={picked} i={2} />
										</span>
									{:else}
										<span class="tp-question">?</span>
									{/if}
								</div>
							</div>
							{#if feedback === 'correct'}
								<div class="cs-fx" aria-hidden="true">
									<span class="cs-glow tp-loop"></span>
									<span class="cs-check">✓</span>
									{#if !reduced}
										<div class="cs-burst">
											{#each SPARKS as sp (sp.d)}
												<span
													class="cs-spark"
													style="--sx:{sp.x};--sy:{sp.y};--sr:{sp.r};--sd:{sp.d}ms"
												></span>
											{/each}
										</div>
									{/if}
								</div>
							{/if}
						</div>

						<div class="tp-tray" role="group" aria-label="Picnic picture cards">
							{#each current.options as option, i (option)}
								<button
									class="cs-option tp-option"
									class:good={feedback === 'correct' && picked === option}
									class:wrong={feedback === 'wrong' && picked === option}
									data-option={option}
									type="button"
									aria-label={option}
									disabled={locked}
									onclick={() => answer(option)}
								>
									<span class="tp-card-face" aria-hidden="true">
										<SetFaceArt face={option} {i} />
									</span>
								</button>
							{/each}
						</div>
					</div>
				{:else if iteration === 'B'}
					<!-- ── B — Bunny's market shelf (ms-) ───────────────────────── -->
					<div
						class="cs-stage ms-stage"
						class:reduced
						data-mechanic="B"
						data-kind="B"
						data-board={board + 1}
						data-phase={phase}
						data-shown={current.shown.join(' ')}
						data-answer={current.answer}
						data-feedback={feedback ?? ''}
					>
						<span class="ms-sun" aria-hidden="true"></span>
						<span class="ms-cloud" aria-hidden="true"></span>
						<div class="ms-awning" aria-hidden="true">
							<span class="ms-awning-stripes"></span>
							<span class="ms-scallops">
								{#each [0, 1, 2, 3, 4, 5, 6] as s (s)}
									<span class="ms-scallop"></span>
								{/each}
							</span>
						</div>
						<div class="ms-bunting" aria-hidden="true">
							{#each BUNTING as b (b)}
								<span
									class="ms-flag"
									style="--fc:{BUNTING_COLORS[b % BUNTING_COLORS.length]};--fd:{b * 130}ms"
								></span>
							{/each}
						</div>
						<span class="ms-wall" aria-hidden="true"></span>
						<span class="ms-shelf" aria-hidden="true"></span>
						<span class="ms-post ms-post-l" aria-hidden="true"></span>
						<span class="ms-post ms-post-r" aria-hidden="true"></span>
						<span class="ms-counter" aria-hidden="true"></span>

						<div class="ms-bunny cs-bunny" class:hop={feedback === 'correct'} aria-hidden="true">
							<span class="ms-hat"></span>
							<span class="ms-bunny-face"><BunnyFace emotion="happy" i={1} /></span>
						</div>
						<div class="ms-side-crate" aria-hidden="true">
							<span class="ms-side-slat"></span>
							<span class="ms-side-slat"></span>
						</div>

						<div class="ms-shelf-wrap">
							<div class="ms-shelf-row cs-slots" aria-hidden="true">
								{#each current.shown as face, i (face + String(i))}
									<div
										class="ms-item"
										class:good={feedback === 'correct'}
										data-slot={String(i)}
										data-face={face}
									>
										<span class="ms-item-face"><SetFaceArt {face} {i} /></span>
									</div>
								{/each}
								<div
									class="ms-item ms-item-answer"
									class:good={feedback === 'correct'}
									class:empty={feedback !== 'correct'}
									data-slot="answer"
									data-face={feedback === 'correct' ? (picked ?? '') : ''}
								>
									{#if feedback === 'correct' && picked}
										<span class="ms-item-face ms-answer-face">
											<SetFaceArt face={picked} i={2} />
										</span>
									{:else}
										<span class="ms-question">?</span>
									{/if}
								</div>
							</div>
							{#if feedback === 'correct'}
								<div class="cs-fx" aria-hidden="true">
									<span class="cs-glow ms-glow"></span>
									<span class="cs-check">✓</span>
									{#if !reduced}
										<div class="cs-burst">
											{#each SPARKS as sp (sp.d)}
												<span
													class="cs-spark"
													style="--sx:{sp.x};--sy:{sp.y};--sr:{sp.r};--sd:{sp.d}ms"
												></span>
											{/each}
										</div>
									{/if}
								</div>
							{/if}
						</div>

						<div class="ms-crate" role="group" aria-label="Market crate items">
							{#each current.options as option, i (option)}
								<button
									class="cs-option ms-option"
									class:good={feedback === 'correct' && picked === option}
									class:wrong={feedback === 'wrong' && picked === option}
									data-option={option}
									type="button"
									aria-label={option}
									disabled={locked}
									onclick={() => answer(option)}
								>
									<span class="ms-card-face" aria-hidden="true">
										<SetFaceArt face={option} {i} />
									</span>
								</button>
							{/each}
						</div>
					</div>
				{:else}
					<!-- ── C — Toy-box workshop (tw-) ───────────────────────────── -->
					<div
						class="cs-stage tw-stage"
						class:reduced
						data-mechanic="C"
						data-kind="C"
						data-board={board + 1}
						data-phase={phase}
						data-shown={current.shown.join(' ')}
						data-answer={current.answer}
						data-feedback={feedback ?? ''}
					>
						<span class="tw-pegboard" aria-hidden="true"></span>
						<span class="tw-lamp" aria-hidden="true">
							<span class="tw-lamp-cord"></span>
							<span class="tw-lamp-shade"></span>
							<span class="tw-lamp-glow"></span>
						</span>
						<span class="tw-gear" aria-hidden="true"></span>
						<span class="tw-hooks" aria-hidden="true"></span>
						<span class="tw-bench" aria-hidden="true"></span>
						<span class="tw-bench-top" aria-hidden="true"></span>

						<div class="tw-bunny cs-bunny" class:hop={feedback === 'correct'} aria-hidden="true">
							<span class="tw-scarf"></span>
							<span class="tw-bunny-face"><BunnyFace emotion="happy" i={2} /></span>
						</div>
						<div class="tw-pots" aria-hidden="true">
							{#each PAINT_POTS as color, p (p)}
								<span class="tw-pot" style="--pc:{color};--pd:{p * 120}ms">
									<span class="tw-pot-rim"></span>
									<span class="tw-brush"></span>
								</span>
							{/each}
						</div>

						<div class="tw-pegs-wrap">
							<div class="tw-pegs cs-slots" aria-hidden="true">
								{#each current.shown as face, i (face + String(i))}
									<div
										class="tw-peg"
										class:good={feedback === 'correct'}
										data-slot={String(i)}
										data-face={face}
									>
										<span class="tw-peg-knob"></span>
										<span class="tw-toy"><SetFaceArt {face} {i} /></span>
									</div>
								{/each}
								<div
									class="tw-peg tw-peg-answer"
									class:good={feedback === 'correct'}
									class:empty={feedback !== 'correct'}
									data-slot="answer"
									data-face={feedback === 'correct' ? (picked ?? '') : ''}
								>
									<span class="tw-peg-knob"></span>
									<span class="tw-toy tw-toy-answer" class:empty={feedback !== 'correct'}>
										{#if feedback === 'correct' && picked}
											<span class="tw-toy-face tw-answer-face">
												<SetFaceArt face={picked} i={2} />
											</span>
										{:else}
											<span class="tw-question">?</span>
										{/if}
									</span>
								</div>
							</div>
							{#if feedback === 'correct'}
								<div class="cs-fx" aria-hidden="true">
									<span class="cs-glow tw-arc"></span>
									<span class="cs-check">✓</span>
									{#if !reduced}
										<div class="cs-burst">
											{#each SPARKS as sp (sp.d)}
												<span
													class="cs-spark"
													style="--sx:{sp.x};--sy:{sp.y};--sr:{sp.r};--sd:{sp.d}ms"
												></span>
											{/each}
										</div>
									{/if}
								</div>
							{/if}
						</div>

						<div class="tw-box" role="group" aria-label="Wooden toy box tiles">
							{#each current.options as option, i (option)}
								<button
									class="cs-option tw-option"
									class:good={feedback === 'correct' && picked === option}
									class:wrong={feedback === 'wrong' && picked === option}
									data-option={option}
									type="button"
									aria-label={option}
									disabled={locked}
									onclick={() => answer(option)}
								>
									<span class="tw-tile-face" aria-hidden="true">
										<SetFaceArt face={option} {i} />
									</span>
								</button>
							{/each}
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
			<button class="btn secondary proto-reset" type="button" onclick={resetActive}>Reset</button>
		</aside>
	</div>

	<section class="proto-tray" aria-label="Fruits in Complete the set">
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
	:global(a.back-link) {
		margin: 0.8rem 0 0 0.9rem;
	}

	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
		padding: 0 0.8rem 4.4rem;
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

	.cs-prompt {
		width: fit-content;
		max-width: 100%;
		margin: 0.1rem auto 0.4rem;
		padding: 0.26rem 0.95rem;
		border-radius: 999px;
		background: #fff3dc;
		border: 1.5px solid #f0d9ae;
		color: #7a4a12;
		font-weight: 800;
		font-size: 1.05rem;
		text-align: center;
		transition:
			background-color 160ms ease,
			color 160ms ease;
	}

	.cs-helper {
		width: fit-content;
		max-width: 100%;
		margin: 0 auto 0.45rem;
		padding: 0.24rem 0.75rem;
		border-radius: 999px;
		background: #fff8ea;
		border: 1px solid #efdcc0;
		color: #7a5f56;
		font-size: 0.8rem;
		font-weight: 700;
		text-align: center;
		transition:
			background-color 160ms ease,
			color 160ms ease;
	}

	.cs-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
		border-color: #bfe3b3;
	}

	.cs-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
		border-color: #f0b8b2;
	}

	.cs-pips {
		display: flex;
		justify-content: center;
		gap: 0.5rem;
		margin: 0 0 0.55rem;
	}

	.cs-pip {
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: rgb(255, 250, 240);
		border: 2px dashed rgb(217, 178, 124);
		transition:
			background-color 200ms ease,
			border-color 200ms ease,
			transform 200ms ease;
	}

	.cs-pip.full {
		background: rgb(255, 214, 110);
		border: 2px solid #f5a623;
		box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.2);
		transform: scale(1.08);
	}

	.feedback {
		margin: 0.45rem 0 0;
		min-height: 1.9rem;
		text-align: center;
		font-size: 1.35rem;
		font-weight: 800;
		color: var(--ink-soft);
	}

	.feedback.good {
		color: rgb(63, 143, 66);
	}

	.feedback.retry {
		color: rgb(217, 83, 79);
	}

	/* ── Shared stage + slots + effects ───────────────────────────────────── */
	.cs-stage {
		position: relative;
		height: 23.2rem;
		border-radius: 1.35rem;
		overflow: clip;
		isolation: isolate;
		border: 2px solid #ecd9bd;
		box-shadow: inset 0 0.25rem 0.9rem rgba(80, 50, 20, 0.08);
	}

	.cs-slots-wrap {
		position: relative;
	}

	.cs-fx {
		position: absolute;
		inset: -0.85rem -0.95rem;
		pointer-events: none;
		z-index: 8;
	}

	.cs-glow {
		position: absolute;
		inset: 0;
		border: 3px solid #f5a623;
		border-radius: 999px;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.22),
			0 0 1.2rem rgba(245, 166, 35, 0.55);
		animation: cs-glow 760ms ease-out both;
	}

	.cs-check {
		position: absolute;
		top: -0.7rem;
		right: -0.65rem;
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: #f5a623;
		color: #ffffff;
		font-size: 1rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 2px 0 #c4841a;
		animation: cs-check-pop 440ms cubic-bezier(0.16, 1, 0.3, 1) both;
	}

	.cs-burst {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		pointer-events: none;
	}

	.cs-spark {
		position: absolute;
		width: 0.95rem;
		height: 0.95rem;
		background: #f5c84c;
		clip-path: polygon(
			50% 0,
			61% 35%,
			98% 35%,
			68% 57%,
			79% 91%,
			50% 70%,
			21% 91%,
			32% 57%,
			2% 35%,
			39% 35%
		);
		animation: cs-spark 620ms ease-out both;
		animation-delay: var(--sd, 0ms);
	}

	.cs-bunny.hop {
		animation: cs-hop 640ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	.cs-option {
		display: grid;
		place-items: center;
		flex: none;
		padding: 0.3rem;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition: transform 140ms ease;
	}

	.cs-option:disabled {
		cursor: default;
	}

	.cs-option > span {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.cs-option :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cs-option.good {
		border-color: rgb(111, 191, 115) !important;
		background: rgb(238, 249, 234) !important;
		animation: cs-pop 420ms cubic-bezier(0.16, 1, 0.3, 1) both;
	}

	.cs-option.wrong {
		border-color: rgb(228, 87, 79) !important;
		background: rgb(253, 236, 234) !important;
		animation: cs-wobble 420ms ease-in-out both;
	}

	.cs-option.wrong :global(svg) {
		filter: saturate(0.7);
	}

	@keyframes cs-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.12) rotate(-2deg);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes cs-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-6px) rotate(-3deg);
		}
		40% {
			transform: translateX(6px) rotate(3deg);
		}
		60% {
			transform: translateX(-4px) rotate(-2deg);
		}
		80% {
			transform: translateX(4px) rotate(2deg);
		}
	}

	@keyframes cs-glow {
		0% {
			opacity: 0;
			transform: scale(0.88);
		}
		55% {
			opacity: 1;
			transform: scale(1.03);
		}
		100% {
			opacity: 1;
			transform: scale(1);
		}
	}

	@keyframes cs-check-pop {
		0% {
			opacity: 0;
			transform: scale(0.4) rotate(-30deg);
		}
		100% {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes cs-spark {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.4) rotate(0deg);
		}
		25% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--sx), var(--sy)) scale(1.05) rotate(var(--sr));
		}
	}

	@keyframes cs-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		30% {
			transform: translateY(-16px) rotate(-5deg) scale(1.05);
		}
		60% {
			transform: translateY(-4px) rotate(3deg);
		}
	}

	@keyframes cs-snap {
		0% {
			transform: scale(0.55) translateY(-0.8rem) rotate(-8deg);
			opacity: 0.4;
		}
		60% {
			transform: scale(1.08) translateY(0.1rem) rotate(2deg);
			opacity: 1;
		}
		100% {
			transform: scale(1) translateY(0) rotate(0deg);
			opacity: 1;
		}
	}

	/* ══ A — Picnic trio plates (tp-) ═══════════════════════════════════════ */
	.tp-stage {
		background: linear-gradient(#a9dcff 0%, #dff3ff 44%, #8ccf78 44%, #6fbf6a 100%);
	}

	.tp-sky {
		position: absolute;
		inset: 0 0 56% 0;
		background: linear-gradient(#9fd6ff, #e3f4ff);
		z-index: 0;
	}

	.tp-sun {
		position: absolute;
		top: 0.9rem;
		left: 1.3rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 38%, #fff8d2, #ffd66e 58%, #f5c84c);
		box-shadow:
			0 0 0 0.5rem rgba(255, 224, 130, 0.35),
			0 0 1.6rem rgba(255, 214, 110, 0.8);
		z-index: 1;
		animation: tp-glow 3.6s ease-in-out infinite;
	}

	.tp-cloud {
		position: absolute;
		height: 1.35rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.94);
		box-shadow:
			1rem -0.45rem 0 -0.1rem rgba(255, 255, 255, 0.94),
			2rem 0.05rem 0 -0.2rem rgba(255, 255, 255, 0.9);
		z-index: 1;
		animation: tp-drift 9s ease-in-out infinite alternate;
	}

	.tp-cloud-1 {
		top: 1.2rem;
		left: 38%;
		width: 4rem;
	}

	.tp-cloud-2 {
		top: 2.1rem;
		right: 12%;
		width: 3.2rem;
		animation-delay: -3.5s;
		animation-duration: 11s;
	}

	.tp-hill {
		position: absolute;
		bottom: 50%;
		border-radius: 50% 50% 0 0;
		z-index: 1;
	}

	.tp-hill-1 {
		left: -8%;
		width: 62%;
		height: 5.2rem;
		background: #86c96f;
	}

	.tp-hill-2 {
		right: -10%;
		width: 58%;
		height: 4.2rem;
		background: #77bd63;
	}

	.tp-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 56%;
		background:
			radial-gradient(circle at 8% 18%, #97d67d 0 0.5rem, transparent 0.55rem),
			radial-gradient(circle at 92% 26%, #97d67d 0 0.6rem, transparent 0.65rem),
			linear-gradient(#8ccf78 0%, #6fbf6a 55%, #5fae5c 100%);
		z-index: 1;
	}

	.tp-flower {
		position: absolute;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		background:
			radial-gradient(circle at 50% 50%, #ffd66e 0 26%, transparent 28%),
			conic-gradient(#ffffff 0 25%, transparent 0 50%, #ffffff 0 75%, transparent 0) padding-box;
		box-shadow: 0 0 0 0.12rem #ffffff66;
		z-index: 3;
		animation: tp-sway 2.8s ease-in-out infinite;
	}

	.tp-flower-1 {
		left: 4%;
		top: 12rem;
	}
	.tp-flower-2 {
		left: 12%;
		top: 14.4rem;
		background:
			radial-gradient(circle at 50% 50%, #ffd66e 0 26%, transparent 28%),
			conic-gradient(#f4a3a3 0 25%, transparent 0 50%, #f4a3a3 0 75%, transparent 0) padding-box;
		animation-delay: -0.7s;
	}
	.tp-flower-3 {
		right: 5%;
		top: 12.4rem;
		background:
			radial-gradient(circle at 50% 50%, #ffd66e 0 26%, transparent 28%),
			conic-gradient(#c9b3f5 0 25%, transparent 0 50%, #c9b3f5 0 75%, transparent 0) padding-box;
		animation-delay: -1.3s;
	}
	.tp-flower-4 {
		right: 13%;
		top: 15rem;
		animation-delay: -1.9s;
	}
	.tp-flower-5 {
		left: 26%;
		top: 16.6rem;
		background:
			radial-gradient(circle at 50% 50%, #ffd66e 0 26%, transparent 28%),
			conic-gradient(#f4a3a3 0 25%, transparent 0 50%, #f4a3a3 0 75%, transparent 0) padding-box;
		animation-delay: -0.4s;
	}

	.tp-butterfly {
		position: absolute;
		width: 1.25rem;
		height: 0.95rem;
		z-index: 4;
		animation: tp-flutter 3.4s ease-in-out infinite;
	}

	.tp-butterfly::before,
	.tp-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.58rem;
		height: 0.82rem;
		border-radius: 70% 70% 50% 50%;
		background: #f5a623;
	}

	.tp-butterfly::before {
		left: 0;
		transform-origin: right center;
		transform: rotate(-14deg);
	}

	.tp-butterfly::after {
		right: 0;
		transform-origin: left center;
		transform: rotate(14deg);
		background: #f7c05a;
	}

	.tp-butterfly-1 {
		top: 5.6rem;
		left: 19%;
	}

	.tp-butterfly-2 {
		top: 6.6rem;
		right: 17%;
		animation-delay: -1.7s;
		scale: 0.85;
	}

	.tp-blanket {
		position: absolute;
		top: 6.55rem;
		left: 5%;
		right: 5%;
		height: 10.4rem;
		border-radius: 1.3rem;
		border: 3px solid #f2d8bc;
		background-color: #fff8ea;
		background-image:
			repeating-linear-gradient(0deg, rgba(228, 87, 79, 0.24) 0 18px, transparent 18px 36px),
			repeating-linear-gradient(90deg, rgba(228, 87, 79, 0.24) 0 18px, transparent 18px 36px);
		box-shadow: 0 0.5rem 1rem rgba(60, 80, 30, 0.18);
		transform: rotate(-0.8deg);
		z-index: 2;
	}

	.tp-hamper {
		position: absolute;
		top: 11.6rem;
		right: 1.4rem;
		width: 4.6rem;
		height: 3rem;
		border-radius: 0.5rem 0.5rem 1rem 1rem;
		background:
			repeating-linear-gradient(90deg, rgba(140, 86, 40, 0.4) 0 2px, transparent 2px 9px),
			repeating-linear-gradient(0deg, rgba(140, 86, 40, 0.4) 0 2px, transparent 2px 8px),
			linear-gradient(#d9a66c, #b57c43);
		border: 2px solid #8a5a3b;
		z-index: 4;
	}

	.tp-hamper-lid {
		position: absolute;
		top: -0.55rem;
		left: -0.25rem;
		right: -0.25rem;
		height: 0.9rem;
		border-radius: 999px;
		background: linear-gradient(#e0b27a, #c98f52);
		border: 2px solid #8a5a3b;
	}

	.tp-hamper-handle {
		position: absolute;
		top: -1.85rem;
		left: 50%;
		width: 2.4rem;
		height: 1.7rem;
		transform: translateX(-50%);
		border: 3px solid #8a5a3b;
		border-bottom: 0;
		border-radius: 999px 999px 0 0;
	}

	.tp-bunny {
		position: absolute;
		top: 10.5rem;
		left: 1.2rem;
		width: 4.3rem;
		height: 4.6rem;
		z-index: 4;
	}

	.tp-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tp-plates-wrap {
		position: absolute;
		top: 7.15rem;
		left: 50%;
		transform: translateX(-50%);
		z-index: 5;
	}

	.tp-plates {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}

	.tp-plate {
		position: relative;
		display: grid;
		place-items: center;
		width: 5.4rem;
		height: 5.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 46%, #fffdf7 0 54%, #f3e2c7 72%, #e4cba3 100%);
		border: 5px solid #c98f52;
		box-shadow:
			0 0.35rem 0 #a86e3a,
			0 0.6rem 0.9rem rgba(60, 40, 20, 0.22);
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.tp-plate-rim {
		position: absolute;
		inset: 0.22rem;
		border-radius: 50%;
		border: 2px dashed rgba(201, 143, 82, 0.35);
		pointer-events: none;
	}

	.tp-plate-face {
		position: relative;
		z-index: 1;
		display: grid;
		place-items: center;
		width: 3.5rem;
		height: 3.5rem;
	}

	.tp-plate-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tp-plate-answer.empty {
		background: rgba(255, 253, 247, 0.62);
		border: 4px dashed #c98f52;
		box-shadow: 0 0.35rem 0 rgba(168, 110, 58, 0.45);
	}

	.tp-plate-answer.empty .tp-plate-rim {
		display: none;
	}

	.tp-question {
		font-size: 2.2rem;
		font-weight: 900;
		line-height: 1;
		color: #b07a3a;
	}

	.tp-plate.good {
		border-color: #f5a623;
		box-shadow:
			0 0.35rem 0 #c4841a,
			0 0 0 4px rgba(245, 166, 35, 0.25),
			0 0 1.1rem rgba(245, 166, 35, 0.6);
	}

	.tp-plate-answer.good {
		background: radial-gradient(circle at 50% 46%, #f4fbf0 0 54%, #dff0d6 78%, #c4e4b8 100%);
		border-style: solid;
		animation: cs-snap 460ms cubic-bezier(0.16, 1, 0.3, 1) both;
	}

	.tp-tray {
		position: absolute;
		left: 50%;
		bottom: 0.75rem;
		transform: translateX(-50%);
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
		max-width: calc(100% - 1rem);
		padding: 0.5rem 0.7rem;
		border-radius: 1.1rem;
		background:
			repeating-linear-gradient(90deg, rgba(120, 72, 30, 0.16) 0 2px, transparent 2px 1.6rem),
			linear-gradient(#d9a66c, #c98f52);
		border: 3px solid #a86e3a;
		box-shadow:
			inset 0 0.25rem 0.5rem rgba(255, 240, 210, 0.35),
			0 0.4rem 0.7rem rgba(60, 40, 20, 0.22);
		z-index: 6;
	}

	.tp-option {
		width: 4.1rem;
		height: 4.3rem;
		border-radius: 0.9rem;
		border: 2px solid #e8cfa8;
		background: #fffdf7;
		box-shadow: 0 0.2rem 0 #d9b98a;
	}

	.tp-option :global(svg) {
		width: 3.2rem;
		height: 3.2rem;
	}

	/* ══ B — Bunny's market shelf (ms-) ═════════════════════════════════════ */
	.ms-stage {
		background: linear-gradient(#a9dcff 0%, #e6f6ff 36%, #f7e8cf 36%, #f1d6ab 100%);
	}

	.ms-sun {
		position: absolute;
		top: 0.55rem;
		right: 1.1rem;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 38%, #fff8d2, #ffd66e 58%, #f5c84c);
		box-shadow:
			0 0 0 0.45rem rgba(255, 224, 130, 0.35),
			0 0 1.5rem rgba(255, 214, 110, 0.8);
		z-index: 1;
		animation: ms-glow 3.8s ease-in-out infinite;
	}

	.ms-cloud {
		position: absolute;
		top: 0.6rem;
		right: 4.6rem;
		width: 3.4rem;
		height: 1.15rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.94);
		box-shadow:
			0.9rem -0.35rem 0 -0.1rem rgba(255, 255, 255, 0.94),
			1.8rem 0.05rem 0 -0.2rem rgba(255, 255, 255, 0.9);
		z-index: 1;
		animation: ms-drift 10s ease-in-out infinite alternate;
	}

	.ms-awning {
		position: absolute;
		top: 0.35rem;
		left: 0.7rem;
		width: 62%;
		height: 3.2rem;
		z-index: 3;
	}

	.ms-awning-stripes {
		position: absolute;
		inset: 0;
		border-radius: 0.8rem 0.8rem 0.3rem 0.3rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 1.5rem, #fff8ea 1.5rem 3rem);
		border: 2px solid #c98f52;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.2);
	}

	.ms-scallops {
		position: absolute;
		left: 0;
		right: 0;
		bottom: -0.72rem;
		display: flex;
		gap: 0;
	}

	.ms-scallop {
		flex: 1;
		height: 0.82rem;
		border-radius: 0 0 999px 999px;
		border: 2px solid #c98f52;
		border-top: 0;
	}

	.ms-scallop:nth-child(odd) {
		background: #e4574f;
	}

	.ms-scallop:nth-child(even) {
		background: #fff8ea;
	}

	.ms-bunting {
		position: absolute;
		top: 4.55rem;
		left: 0;
		right: 0;
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		height: 1.7rem;
		padding: 0 1.2rem;
		z-index: 3;
	}

	.ms-bunting::before {
		content: '';
		position: absolute;
		top: 0;
		left: 0.8rem;
		right: 0.8rem;
		height: 2px;
		border-radius: 999px;
		background: #b98a5a;
	}

	.ms-flag {
		width: 1.1rem;
		height: 1.35rem;
		background: var(--fc, #e4574f);
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		transform-origin: 50% 0;
		animation: ms-sway 3s ease-in-out infinite;
		animation-delay: var(--fd, 0ms);
	}

	.ms-wall {
		position: absolute;
		top: 6.3rem;
		left: 0.85rem;
		right: 0.85rem;
		bottom: 8.3rem;
		border-radius: 0.8rem;
		background:
			repeating-linear-gradient(90deg, rgba(190, 140, 90, 0.1) 0 2px, transparent 2px 2.4rem),
			linear-gradient(#fdf1dc, #f6e2c2);
		border: 2px solid #e0c29a;
		z-index: 2;
	}

	.ms-post {
		position: absolute;
		top: 6.2rem;
		width: 0.7rem;
		height: 9rem;
		border-radius: 0.25rem;
		background: linear-gradient(90deg, #b57c43, #d9a66c 45%, #a86e3a);
		border: 2px solid #8a5a3b;
		z-index: 4;
	}

	.ms-post-l {
		left: 0.55rem;
	}

	.ms-post-r {
		right: 0.55rem;
	}

	.ms-shelf {
		position: absolute;
		top: 12.45rem;
		left: 8%;
		right: 8%;
		height: 0.9rem;
		border-radius: 0.4rem;
		background: linear-gradient(#d9a66c 0%, #c98f52 55%, #a86e3a 100%);
		border: 2px solid #8a5a3b;
		box-shadow: 0 0.35rem 0.6rem rgba(70, 45, 20, 0.25);
		z-index: 5;
	}

	.ms-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 8.3rem;
		background:
			repeating-linear-gradient(90deg, rgba(120, 72, 30, 0.18) 0 3px, transparent 3px 5.2rem),
			linear-gradient(#d9a66c 0%, #c98f52 24%, #b57c43 100%);
		border-top: 0.35rem solid #e0b27a;
		box-shadow: inset 0 -0.5rem 1rem rgba(80, 45, 15, 0.18);
		z-index: 2;
	}

	.ms-bunny {
		position: absolute;
		left: 1.2rem;
		bottom: 8.7rem;
		width: 4rem;
		height: 4.3rem;
		z-index: 4;
		filter: drop-shadow(0 0.25rem 0.3rem rgba(70, 45, 20, 0.22));
	}

	.ms-bunny-face {
		position: absolute;
		inset: 0;
		display: block;
	}

	.ms-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ms-hat {
		position: absolute;
		top: 0.05rem;
		left: 50%;
		z-index: 2;
		width: 2.3rem;
		height: 1rem;
		transform: translateX(-50%) rotate(-3deg);
		border-radius: 999px 999px 0.3rem 0.3rem;
		background: #fffdf7;
		border: 2px solid #e0c29a;
		box-shadow: 0 0.15rem 0 rgba(150, 110, 60, 0.25);
	}

	.ms-side-crate {
		position: absolute;
		right: 1.2rem;
		bottom: 8.9rem;
		width: 3.3rem;
		height: 2.5rem;
		z-index: 4;
		display: flex;
		flex-direction: column;
		justify-content: space-evenly;
		padding: 0 0.2rem;
		border-radius: 0.35rem;
		background: linear-gradient(#c98f52, #b57c43);
		border: 2px solid #8a5a3b;
		box-shadow: 0 0.25rem 0.4rem rgba(70, 45, 20, 0.22);
	}

	.ms-side-slat {
		height: 0.4rem;
		border-radius: 0.15rem;
		background: #e0b27a;
		border: 1px solid #8a5a3b;
	}

	.ms-shelf-wrap {
		position: absolute;
		top: 7.55rem;
		left: 50%;
		transform: translateX(-50%);
		z-index: 6;
	}

	.ms-shelf-row {
		display: flex;
		align-items: flex-end;
		gap: 0.75rem;
	}

	.ms-item {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.95rem;
		height: 4.95rem;
		border-radius: 0.9rem;
		background: #fffdf7;
		border: 3px solid #d9b98a;
		box-shadow:
			0 0.25rem 0 #c9a26c,
			0 0.45rem 0.6rem rgba(70, 45, 20, 0.18);
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.ms-item::before {
		content: '';
		position: absolute;
		top: 0.32rem;
		left: 50%;
		width: 0.4rem;
		height: 0.4rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #e8cfa8;
		box-shadow: inset 0 1px 1px rgba(120, 80, 40, 0.4);
	}

	.ms-item-face {
		display: grid;
		place-items: center;
		width: 3.3rem;
		height: 3.3rem;
	}

	.ms-item-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ms-item-answer.empty {
		background: rgba(255, 253, 247, 0.66);
		border: 3px dashed #c98f52;
		box-shadow: 0 0.25rem 0 rgba(168, 110, 58, 0.4);
	}

	.ms-item-answer.empty::before {
		display: none;
	}

	.ms-question {
		font-size: 2rem;
		font-weight: 900;
		line-height: 1;
		color: #b07a3a;
	}

	.ms-item.good {
		border-color: #f5a623;
		box-shadow:
			0 0.25rem 0 #c4841a,
			0 0 0 4px rgba(245, 166, 35, 0.25),
			0 0 1.1rem rgba(245, 166, 35, 0.6);
	}

	.ms-item-answer.good {
		background: #eef9ea;
		border-style: solid;
		border-color: #6fb06a;
	}

	.ms-answer-face {
		animation: cs-snap 460ms cubic-bezier(0.16, 1, 0.3, 1) both;
	}

	.ms-crate {
		position: absolute;
		left: 50%;
		bottom: 0.75rem;
		transform: translateX(-50%);
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
		max-width: calc(100% - 1rem);
		padding: 0.55rem 0.7rem;
		border-radius: 0.85rem;
		background:
			repeating-linear-gradient(90deg, rgba(90, 55, 20, 0.22) 0 3px, transparent 3px 2.1rem),
			linear-gradient(#c98f52, #b57c43);
		border: 3px solid #8a5a3b;
		box-shadow:
			inset 0 0.3rem 0.5rem rgba(255, 235, 200, 0.25),
			0 0.45rem 0.8rem rgba(60, 40, 20, 0.25);
		z-index: 6;
	}

	.ms-crate::before,
	.ms-crate::after {
		content: '';
		position: absolute;
		top: -0.3rem;
		bottom: -0.3rem;
		width: 0.65rem;
		border-radius: 0.25rem;
		background: linear-gradient(#d9a66c, #a86e3a);
		border: 2px solid #8a5a3b;
		box-shadow: 0 0.2rem 0.3rem rgba(60, 40, 20, 0.2);
	}

	.ms-crate::before {
		left: 0.5rem;
	}

	.ms-crate::after {
		right: 0.5rem;
	}

	.ms-option {
		position: relative;
		width: 4.05rem;
		height: 4.25rem;
		border-radius: 0.7rem;
		border: 2px solid #fffaf0;
		background: linear-gradient(#fffdf7, #fff2d8);
		box-shadow: 0 0.2rem 0 #d9b98a;
	}

	.ms-option::before {
		content: '';
		position: absolute;
		top: 0.28rem;
		left: 50%;
		width: 0.32rem;
		height: 0.32rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #d9b98a;
		pointer-events: none;
	}

	.ms-option :global(svg) {
		width: 3.05rem;
		height: 3.05rem;
	}

	/* ══ C — Toy-box workshop (tw-) ═════════════════════════════════════════ */
	.tw-stage {
		background: linear-gradient(#f1d6ae 0%, #e9c898 56%, #c98f52 56%, #b57c43 100%);
	}

	.tw-pegboard {
		position: absolute;
		top: 0.55rem;
		left: 0.6rem;
		right: 0.6rem;
		height: 10.6rem;
		border-radius: 0.9rem;
		background-color: #f3ddb9;
		background-image: radial-gradient(#d3ab78 1.6px, transparent 1.8px);
		background-size: 1.15rem 1.15rem;
		border: 3px solid #c98f52;
		box-shadow: inset 0 0.25rem 0.7rem rgba(90, 55, 20, 0.14);
		z-index: 1;
	}

	.tw-lamp {
		position: absolute;
		top: 0;
		left: 1.5rem;
		width: 2.3rem;
		height: 5rem;
		z-index: 3;
		pointer-events: none;
	}

	.tw-lamp-cord {
		position: absolute;
		top: 0.55rem;
		left: 50%;
		width: 2px;
		height: 1.5rem;
		transform: translateX(-50%);
		background: #8a5a3b;
	}

	.tw-lamp-shade {
		position: absolute;
		top: 1.95rem;
		left: 50%;
		width: 2rem;
		height: 1.25rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.7rem 0.7rem;
		background: linear-gradient(#f5c84c, #e0a820);
		border: 2px solid #b98a5a;
		box-shadow: 0 0.2rem 0.3rem rgba(90, 55, 20, 0.22);
	}

	.tw-lamp-glow {
		position: absolute;
		top: 2.7rem;
		left: 50%;
		width: 4.6rem;
		height: 4.6rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 236, 170, 0.75), rgba(255, 236, 170, 0) 68%);
		animation: tw-flicker 3.2s ease-in-out infinite;
	}

	.tw-gear {
		position: absolute;
		top: 1.35rem;
		right: 1.2rem;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		border: 0.42rem dashed #c98f52;
		background: radial-gradient(
			circle,
			#f3ddb9 0 0.42rem,
			#e0b27a 0.45rem 0.62rem,
			transparent 0.65rem
		);
		z-index: 3;
		animation: tw-spin 9s linear infinite;
	}

	.tw-hooks {
		position: absolute;
		top: 8.9rem;
		right: 2.1rem;
		width: 0.35rem;
		height: 1.6rem;
		border-radius: 999px;
		background: #a86e3a;
		box-shadow:
			1.1rem 0.35rem 0 -0.02rem #a86e3a,
			2.2rem -0.1rem 0 -0.02rem #a86e3a;
		z-index: 3;
	}

	.tw-bench {
		position: absolute;
		left: 0;
		right: 0;
		top: 11.15rem;
		bottom: 0;
		background:
			repeating-linear-gradient(90deg, rgba(120, 72, 30, 0.18) 0 3px, transparent 3px 6rem),
			linear-gradient(#c98f52 0%, #b57c43 60%, #a86e3a 100%);
		z-index: 2;
	}

	.tw-bench-top {
		position: absolute;
		left: 0;
		right: 0;
		top: 11.15rem;
		height: 0.55rem;
		background: linear-gradient(#e8c18e, #d9a66c);
		border-top: 2px solid #f3ddb9;
		border-bottom: 2px solid #8a5a3b;
		z-index: 3;
	}

	.tw-bunny {
		position: absolute;
		left: 1.3rem;
		bottom: 8.9rem;
		width: 4rem;
		height: 4.3rem;
		z-index: 4;
		filter: drop-shadow(0 0.25rem 0.3rem rgba(70, 45, 20, 0.25));
	}

	.tw-bunny-face {
		position: absolute;
		inset: 0;
		display: block;
	}

	.tw-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tw-scarf {
		position: absolute;
		left: 50%;
		bottom: 0.15rem;
		z-index: 2;
		width: 2.3rem;
		height: 0.8rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #5aa9e6;
		border: 2px solid #3d7fb5;
		box-shadow: 0 0.15rem 0 rgba(60, 90, 120, 0.25);
	}

	.tw-pots {
		position: absolute;
		right: 1.15rem;
		bottom: 8.7rem;
		display: flex;
		align-items: flex-end;
		gap: 0.4rem;
		z-index: 4;
	}

	.tw-pot {
		position: relative;
		width: 1.45rem;
		height: 1.5rem;
		border-radius: 0.25rem 0.25rem 0.55rem 0.55rem;
		background: linear-gradient(var(--pc), color-mix(in srgb, var(--pc), #000 22%));
		border: 2px solid #8a5a3b;
		box-shadow: 0 0.2rem 0.3rem rgba(70, 45, 20, 0.25);
	}

	.tw-pot-rim {
		position: absolute;
		top: -0.4rem;
		left: -0.18rem;
		right: -0.18rem;
		height: 0.45rem;
		border-radius: 999px;
		background: #fff3d9;
		border: 2px solid #8a5a3b;
	}

	.tw-brush {
		position: absolute;
		top: -1.35rem;
		right: 0.1rem;
		width: 0.22rem;
		height: 1.1rem;
		transform: rotate(18deg);
		border-radius: 999px;
		background: #d9a66c;
		box-shadow: 0 -0.12rem 0 0.08rem #4a342e;
		animation: tw-wiggle 2.6s ease-in-out infinite;
		animation-delay: var(--pd, 0ms);
	}

	.tw-pegs-wrap {
		position: absolute;
		top: 3.6rem;
		left: 50%;
		transform: translateX(-50%);
		z-index: 6;
	}

	.tw-pegs {
		position: relative;
		display: flex;
		align-items: flex-start;
		gap: 1.3rem;
		padding-top: 1.65rem;
	}

	.tw-pegs::before {
		content: '';
		position: absolute;
		top: 0.55rem;
		left: -1.6rem;
		right: -1.6rem;
		height: 0.5rem;
		border-radius: 999px;
		background: linear-gradient(#d9a66c, #a86e3a);
		border: 2px solid #8a5a3b;
		box-shadow: 0 0.25rem 0.4rem rgba(60, 40, 20, 0.22);
		z-index: 0;
	}

	.tw-peg {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.35rem;
		width: 5rem;
	}

	.tw-peg-knob {
		position: relative;
		z-index: 1;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #f0c794, #c98f52 60%, #a86e3a);
		border: 2px solid #8a5a3b;
		box-shadow: 0 0.15rem 0.25rem rgba(60, 40, 20, 0.28);
	}

	.tw-toy {
		display: grid;
		place-items: center;
		width: 5rem;
		height: 5rem;
		border-radius: 1.1rem;
		background: linear-gradient(#fff9ec, #ffeccd);
		border: 3px solid #c98f52;
		box-shadow:
			0 0.3rem 0 #a86e3a,
			0 0.55rem 0.8rem rgba(70, 45, 20, 0.22);
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.tw-toy > :global(svg),
	.tw-toy > span {
		display: block;
		width: 3.4rem;
		height: 3.4rem;
	}

	.tw-toy :global(svg) {
		width: 100%;
		height: 100%;
	}

	.tw-toy-answer.empty {
		background: rgba(255, 249, 236, 0.62);
		border: 3px dashed #c98f52;
		box-shadow: 0 0.3rem 0 rgba(168, 110, 58, 0.42);
	}

	.tw-question {
		display: grid !important;
		place-items: center;
		font-size: 2rem;
		font-weight: 900;
		line-height: 1;
		color: #b07a3a;
	}

	.tw-peg.good .tw-toy {
		border-color: #f5a623;
		box-shadow:
			0 0.3rem 0 #c4841a,
			0 0 0 4px rgba(245, 166, 35, 0.25),
			0 0 1.1rem rgba(245, 166, 35, 0.6);
	}

	.tw-peg-answer.good .tw-toy {
		background: #eef9ea;
		border-style: solid;
		border-color: #6fb06a;
		animation: cs-snap 460ms cubic-bezier(0.16, 1, 0.3, 1) both;
	}

	.tw-box {
		position: absolute;
		left: 50%;
		bottom: 0.7rem;
		transform: translateX(-50%);
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
		max-width: calc(100% - 1rem);
		padding: 0.55rem 0.7rem;
		border-radius: 0.7rem;
		background:
			repeating-linear-gradient(90deg, rgba(90, 55, 20, 0.22) 0 3px, transparent 3px 2.4rem),
			linear-gradient(#c98f52, #a86e3a);
		border: 3px solid #8a5a3b;
		box-shadow:
			inset 0 0.3rem 0.5rem rgba(255, 235, 200, 0.25),
			0 0.45rem 0.8rem rgba(60, 40, 20, 0.28);
		z-index: 6;
	}

	.tw-option {
		width: 4.15rem;
		height: 4.15rem;
		border-radius: 0.85rem;
		border: 2px solid #c98f52;
		background: linear-gradient(#fff6e2, #ffe9c2);
		box-shadow: 0 0.2rem 0 #a86e3a;
	}

	.tw-option :global(svg) {
		width: 3.1rem;
		height: 3.1rem;
	}

	@keyframes tp-glow {
		0%,
		100% {
			transform: scale(1);
			filter: brightness(1);
		}
		50% {
			transform: scale(1.06);
			filter: brightness(1.08);
		}
	}

	@keyframes tp-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.7rem);
		}
	}

	@keyframes tp-sway {
		0%,
		100% {
			transform: rotate(-5deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes tp-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-6deg);
		}
		50% {
			transform: translate(0.45rem, -0.55rem) rotate(6deg);
		}
	}

	@keyframes ms-glow {
		0%,
		100% {
			transform: scale(1);
			filter: brightness(1);
		}
		50% {
			transform: scale(1.06);
			filter: brightness(1.08);
		}
	}

	@keyframes ms-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.6rem);
		}
	}

	@keyframes ms-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(4deg);
		}
	}

	@keyframes tw-flicker {
		0%,
		100% {
			opacity: 0.85;
			transform: translateX(-50%) scale(1);
		}
		50% {
			opacity: 1;
			transform: translateX(-50%) scale(1.05);
		}
	}

	@keyframes tw-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes tw-wiggle {
		0%,
		100% {
			transform: rotate(18deg);
		}
		50% {
			transform: rotate(26deg);
		}
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		text-align: center;
		padding: 1rem 0.5rem 1rem;
	}

	.cs-win-art {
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

	.cs-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.cs-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cs-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.cs-win-stars span:nth-child(2) {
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

	/* ── Dev switcher ─────────────────────────────────────────────────────── */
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
		min-width: 14rem;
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
		.cs-prompt {
			font-size: 0.92rem;
			padding: 0.24rem 0.8rem;
		}
		.cs-helper {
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
		.cs-stage {
			height: 21.4rem;
		}
		.tp-sun {
			top: 0.6rem;
			left: 0.8rem;
			width: 2.2rem;
			height: 2.2rem;
		}
		.tp-cloud-1 {
			top: 0.9rem;
			left: 34%;
			width: 3rem;
		}
		.tp-cloud-2 {
			top: 1.9rem;
			right: 8%;
			width: 2.5rem;
		}
		.tp-blanket {
			top: 6.1rem;
			left: 4%;
			right: 4%;
			height: 9.2rem;
		}
		.tp-bunny {
			top: 9.9rem;
			left: 0.6rem;
			width: 3.1rem;
			height: 3.35rem;
		}
		.tp-hamper {
			top: 11.35rem;
			right: 0.7rem;
			width: 3.3rem;
			height: 2.3rem;
		}
		.tp-hamper-handle {
			top: -1.45rem;
			width: 1.9rem;
			height: 1.3rem;
			border-width: 2px;
		}
		.tp-plates-wrap {
			top: 6.65rem;
		}
		.tp-plates {
			gap: 0.5rem;
		}
		.tp-plate {
			width: 4.45rem;
			height: 4.45rem;
			border-width: 4px;
		}
		.tp-plate-face {
			width: 2.9rem;
			height: 2.9rem;
		}
		.tp-question {
			font-size: 1.8rem;
		}
		.tp-flower-1 {
			left: 3%;
			top: 12.4rem;
		}
		.tp-flower-2 {
			left: 13%;
			top: 14rem;
		}
		.tp-flower-3 {
			right: 4%;
			top: 12.8rem;
		}
		.tp-flower-4 {
			right: 15%;
			top: 14.6rem;
		}
		.tp-flower-5 {
			left: 30%;
			top: 15.2rem;
		}
		.tp-butterfly-1 {
			top: 5rem;
			left: 14%;
		}
		.tp-butterfly-2 {
			top: 5.4rem;
			right: 11%;
		}
		.tp-tray {
			bottom: 0.6rem;
			gap: 0.35rem;
			padding: 0.4rem 0.5rem;
			border-radius: 0.9rem;
		}
		.tp-option {
			width: 3.55rem;
			height: 3.75rem;
			border-radius: 0.8rem;
		}
		.tp-option :global(svg) {
			width: 2.65rem;
			height: 2.65rem;
		}

		/* B mobile */
		.ms-awning {
			left: 0.5rem;
			width: 62%;
			height: 2.8rem;
		}
		.ms-awning-stripes {
			background: repeating-linear-gradient(90deg, #e4574f 0 1.05rem, #fff8ea 1.05rem 2.1rem);
		}
		.ms-scallops {
			bottom: -0.6rem;
		}
		.ms-scallop {
			height: 0.68rem;
		}
		.ms-sun {
			top: 0.45rem;
			right: 0.7rem;
			width: 2.1rem;
			height: 2.1rem;
		}
		.ms-cloud {
			top: 0.55rem;
			right: 3.3rem;
			width: 2.6rem;
			height: 0.95rem;
		}
		.ms-bunting {
			top: 4rem;
			gap: 0.22rem;
			height: 1.4rem;
		}
		.ms-flag {
			width: 0.85rem;
			height: 1.1rem;
		}
		.ms-wall {
			top: 5.5rem;
			left: 0.55rem;
			right: 0.55rem;
			bottom: 7.8rem;
		}
		.ms-post {
			top: 5.4rem;
			width: 0.55rem;
			height: 8.2rem;
		}
		.ms-post-l {
			left: 0.3rem;
		}
		.ms-post-r {
			right: 0.3rem;
		}
		.ms-shelf {
			top: 11.5rem;
			left: 5%;
			right: 5%;
			height: 0.75rem;
		}
		.ms-counter {
			height: 7.8rem;
		}
		.ms-bunny {
			left: 0.4rem;
			bottom: 8.35rem;
			width: 2.95rem;
			height: 3.2rem;
		}
		.ms-hat {
			width: 1.8rem;
			height: 0.8rem;
		}
		.ms-side-crate {
			right: 0.6rem;
			bottom: 8.3rem;
			width: 2.6rem;
			height: 2.1rem;
		}
		.ms-shelf-wrap {
			top: 6.95rem;
		}
		.ms-shelf-row {
			gap: 0.5rem;
		}
		.ms-item {
			width: 4.1rem;
			height: 4.1rem;
			border-radius: 0.8rem;
		}
		.ms-item-face {
			width: 2.75rem;
			height: 2.75rem;
		}
		.ms-question {
			font-size: 1.7rem;
		}
		.ms-crate {
			bottom: 0.6rem;
			gap: 0.35rem;
			padding: 0.45rem 0.55rem;
		}
		.ms-crate::before {
			left: 0.35rem;
		}
		.ms-crate::after {
			right: 0.35rem;
		}
		.ms-option {
			width: 3.5rem;
			height: 3.7rem;
		}
		.ms-option :global(svg) {
			width: 2.65rem;
			height: 2.65rem;
		}

		/* C mobile */
		.tw-pegboard {
			top: 0.45rem;
			left: 0.45rem;
			right: 0.45rem;
			height: 9.8rem;
		}
		.tw-lamp {
			left: 0.5rem;
			scale: 0.85;
			transform-origin: top left;
		}
		.tw-gear {
			top: 1rem;
			right: 0.6rem;
			width: 1.8rem;
			height: 1.8rem;
			border-width: 0.32rem;
		}
		.tw-hooks {
			display: none;
		}
		.tw-bench {
			top: 10.3rem;
		}
		.tw-bench-top {
			top: 10.3rem;
			height: 0.45rem;
		}
		.tw-bunny {
			left: 0.55rem;
			bottom: 8.25rem;
			width: 3rem;
			height: 3.25rem;
		}
		.tw-scarf {
			width: 1.8rem;
			height: 0.65rem;
		}
		.tw-pots {
			right: 0.55rem;
			bottom: 8.15rem;
			gap: 0.25rem;
		}
		.tw-pot {
			width: 1.1rem;
			height: 1.2rem;
		}
		.tw-pegs-wrap {
			top: 3.35rem;
		}
		.tw-pegs {
			gap: 0.8rem;
			padding-top: 1.45rem;
		}
		.tw-pegs::before {
			top: 0.45rem;
			left: -0.9rem;
			right: -0.9rem;
			height: 0.42rem;
		}
		.tw-peg {
			width: 4.15rem;
			gap: 0.28rem;
		}
		.tw-peg-knob {
			width: 0.95rem;
			height: 0.95rem;
		}
		.tw-toy {
			width: 4.15rem;
			height: 4.15rem;
			border-radius: 0.95rem;
		}
		.tw-toy > :global(svg),
		.tw-toy > span {
			width: 2.75rem;
			height: 2.75rem;
		}
		.tw-question {
			font-size: 1.7rem;
		}
		.tw-box {
			bottom: 0.6rem;
			gap: 0.35rem;
			padding: 0.45rem 0.55rem;
		}
		.tw-option {
			width: 3.5rem;
			height: 3.5rem;
			border-radius: 0.75rem;
		}
		.tw-option :global(svg) {
			width: 2.6rem;
			height: 2.6rem;
		}
	}

	/* ── Reduced motion: ambient off, transitions 0s, static results ──────── */
	@media (prefers-reduced-motion: reduce) {
		.cs-stage *,
		.cs-stage *::before,
		.cs-stage *::after,
		.proto-done *,
		.proto-done *::before,
		.proto-done *::after {
			animation: none !important;
			transition: none !important;
		}
		.cs-burst {
			display: none !important;
		}
		.proto-tab,
		.proto-switcher-arrow,
		.cs-pip,
		.cs-helper,
		.cs-prompt,
		.cs-option {
			transition: none !important;
		}
		.proto-shell :global(.idle-bob),
		.proto-shell :global(.btn),
		:global(a.back-link) {
			animation: none !important;
		}
	}
</style>
