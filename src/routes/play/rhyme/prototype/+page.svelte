<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Rhyming pair redesign, round 1 (three mechanics).
	 * Pure board rules live in `#lib/rhyme-prototype.js`. Never merged.
	 */
	import { onDestroy, tick } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { RhymeLocale, RhymeWord } from '#lib/rhyme.js';
	import {
		DEMO_FRUITS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		buildDemoBoards,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		splitWordEnding,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/rhyme-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const TONES = 4;
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	const SPARKS = [
		{ x: '-2rem', y: '-1.55rem', r: '-28deg', d: 0 },
		{ x: '1.85rem', y: '-1.7rem', r: '22deg', d: 40 },
		{ x: '-1.95rem', y: '1.2rem', r: '16deg', d: 80 },
		{ x: '2.05rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.2rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2rem', r: '-12deg', d: 55 }
	] as const;
	const ARC_GLYPHS = ['♪', '♫', '♥', '♫', '♪'] as const;

	const cfgA = mechanicConfig('A');
	const cfgB = mechanicConfig('B');
	const cfgC = mechanicConfig('C');

	interface Choice {
		word: string;
		correct: boolean;
	}
	interface ArcPoint {
		x: number;
		y: number;
		glyph: string;
	}
	interface ArcLink {
		w: number;
		h: number;
		d: string;
		mx: number;
		my: number;
		notes: ArcPoint[];
	}

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const bankLocale = $derived(locale as RhymeLocale);
	const backHref = $derived(localizeHref('/play/rhyme', { locale }));
	let alive = true;

	function makeTimers() {
		const timers = new Set<ReturnType<typeof setTimeout>>();
		return {
			later(ms: number, fn: () => void): void {
				const timer = setTimeout(() => {
					timers.delete(timer);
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
	const rpTimers = makeTimers();
	const rsTimers = makeTimers();
	const rbTimers = makeTimers();

	function prefersReduced(): boolean {
		return (
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}
	function headOf(word: string, other: string): string {
		return splitWordEnding(word, other).head;
	}
	function tailOf(word: string, other: string): string {
		return splitWordEnding(word, other).tail;
	}
	function measureArc(
		stage: HTMLElement,
		fromSel: string,
		toSel: string,
		withNotes: boolean
	): ArcLink | null {
		const sr = stage.getBoundingClientRect();
		const from = stage.querySelector<HTMLElement>(fromSel);
		const to = stage.querySelector<HTMLElement>(toSel);
		if (!from || !to || sr.width < 2 || sr.height < 2) return null;
		const a = from.getBoundingClientRect();
		const b = to.getBoundingClientRect();
		const x1 = a.left + a.width / 2 - sr.left;
		const y1 = a.top + a.height / 2 - sr.top;
		const x2 = b.left + b.width / 2 - sr.left;
		const y2 = b.top + b.height / 2 - sr.top;
		const dx = x2 - x1;
		const lift = Math.min(126, Math.max(42, Math.hypot(dx, y2 - y1) * 0.34));
		const cx = Math.max(
			8,
			Math.min(
				sr.width - 8,
				(x1 + x2) / 2 + (dx >= 0 ? -1 : 1) * Math.min(30, Math.abs(dx) * 0.14)
			)
		);
		const cy = Math.max(16, Math.min(y1, y2) - lift);
		const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
		const quad = (t: number) => ({
			x: (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * cx + t * t * x2,
			y: (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * cy + t * t * y2
		});
		const mid = quad(0.5);
		const notes: ArcPoint[] = withNotes
			? ARC_GLYPHS.map((glyph, i) => ({ ...quad((i + 0.5) / ARC_GLYPHS.length), glyph }))
			: [];
		return { w: Math.max(1, sr.width), h: Math.max(1, sr.height), d, mx: mid.x, my: mid.y, notes };
	}

	// ── A — Rhyme picnic plates ───────────────────────────────────────────────
	let rpBoard = $state(0);
	let rpPips = $state<boolean[]>([false, false, false]);
	let rpDone = $state(false);
	let rpFeedback = $state<'correct' | 'wrong' | null>(null);
	let rpChoice = $state<Choice | null>(null);
	let rpMisses = $state(0);
	let rpStage = $state<HTMLDivElement | undefined>();
	let rpLink = $state<ArcLink | null>(null);
	let rpGen = 0;

	const rpBoards = $derived(buildDemoBoards(bankLocale));
	const rpCurrent = $derived(rpBoards[rpBoard] ?? rpBoards[0]);
	const rpGood = $derived(rpFeedback === 'correct');
	const rpWrong = $derived(rpFeedback === 'wrong');
	const rpHelper = $derived(
		rpFeedback === 'correct'
			? m.correctTap()
			: rpFeedback === 'wrong'
				? cfgA.helperWrong
				: cfgA.helperIdle
	);

	function startRp(): void {
		rpTimers.clear();
		rpGen += 1;
		rpBoard = 0;
		rpPips = [false, false, false];
		rpDone = false;
		rpFeedback = null;
		rpChoice = null;
		rpMisses = 0;
		rpLink = null;
	}
	function rpAnswer(option: RhymeWord): void {
		if (rpDone || rpFeedback !== null) return;
		const current = rpCurrent;
		if (option.word === current.answer.word) {
			rpFeedback = 'correct';
			rpChoice = { word: option.word, correct: true };
			const gen = rpGen;
			void tick().then(() => {
				if (!alive || gen !== rpGen || !rpStage) return;
				rpLink = measureArc(
					rpStage,
					'.rp-prompt-end',
					`.rp-option[data-option="${CSS.escape(option.word)}"] .rp-end`,
					false
				);
			});
			rpTimers.later(ADVANCE_MS, () => {
				rpGen += 1;
				rpPips = rpPips.map((done, index) => (index === rpBoard ? true : done));
				rpLink = null;
				if (rpBoard + 1 >= TOTAL_DEMO_BOARDS) {
					rpDone = true;
					rpFeedback = null;
				} else {
					rpBoard += 1;
					rpFeedback = null;
					rpChoice = null;
				}
			});
		} else {
			rpFeedback = 'wrong';
			rpChoice = { word: option.word, correct: false };
			rpMisses += 1;
			rpTimers.later(WRONG_MS, () => {
				rpGen += 1;
				rpFeedback = null;
				rpChoice = null;
			});
		}
	}

	// ── B — Bunny's rhyme stage ───────────────────────────────────────────────
	let rsBoard = $state(0);
	let rsPips = $state<boolean[]>([false, false, false]);
	let rsDone = $state(false);
	let rsFeedback = $state<'correct' | 'wrong' | null>(null);
	let rsChoice = $state<Choice | null>(null);
	let rsMisses = $state(0);
	let rsStage = $state<HTMLDivElement | undefined>();
	let rsLink = $state<ArcLink | null>(null);
	let rsGen = 0;

	const rsBoards = $derived(buildDemoBoards(bankLocale));
	const rsCurrent = $derived(rsBoards[rsBoard] ?? rsBoards[0]);
	const rsGood = $derived(rsFeedback === 'correct');
	const rsWrong = $derived(rsFeedback === 'wrong');
	const rsHelper = $derived(
		rsFeedback === 'correct'
			? m.correctTap()
			: rsFeedback === 'wrong'
				? cfgB.helperWrong
				: cfgB.helperIdle
	);

	function startRs(): void {
		rsTimers.clear();
		rsGen += 1;
		rsBoard = 0;
		rsPips = [false, false, false];
		rsDone = false;
		rsFeedback = null;
		rsChoice = null;
		rsMisses = 0;
		rsLink = null;
	}
	function rsAnswer(option: RhymeWord): void {
		if (rsDone || rsFeedback !== null) return;
		const current = rsCurrent;
		if (option.word === current.answer.word) {
			rsFeedback = 'correct';
			rsChoice = { word: option.word, correct: true };
			const gen = rsGen;
			void tick().then(() => {
				if (!alive || gen !== rsGen || !rsStage) return;
				rsLink = measureArc(
					rsStage,
					'.rs-song-end',
					`.rs-option[data-option="${CSS.escape(option.word)}"] .rs-end`,
					true
				);
			});
			rsTimers.later(ADVANCE_MS, () => {
				rsGen += 1;
				rsPips = rsPips.map((done, index) => (index === rsBoard ? true : done));
				rsLink = null;
				if (rsBoard + 1 >= TOTAL_DEMO_BOARDS) {
					rsDone = true;
					rsFeedback = null;
				} else {
					rsBoard += 1;
					rsFeedback = null;
					rsChoice = null;
				}
			});
		} else {
			rsFeedback = 'wrong';
			rsChoice = { word: option.word, correct: false };
			rsMisses += 1;
			rsTimers.later(WRONG_MS, () => {
				rsGen += 1;
				rsFeedback = null;
				rsChoice = null;
			});
		}
	}

	// ── C — Rhyme bookshelf ───────────────────────────────────────────────────
	let rbBoard = $state(0);
	let rbPips = $state<boolean[]>([false, false, false]);
	let rbDone = $state(false);
	let rbFeedback = $state<'correct' | 'wrong' | null>(null);
	let rbChoice = $state<Choice | null>(null);
	let rbMisses = $state(0);
	let rbStage = $state<HTMLDivElement | undefined>();
	let rbGhost = $state<{
		id: number;
		left: number;
		top: number;
		dx: number;
		dy: number;
		picture: string;
	} | null>(null);
	let rbGhostSeq = 0;
	let rbGen = 0;

	const rbBoards = $derived(buildDemoBoards(bankLocale));
	const rbCurrent = $derived(rbBoards[rbBoard] ?? rbBoards[0]);
	const rbGood = $derived(rbFeedback === 'correct');
	const rbWrong = $derived(rbFeedback === 'wrong');
	const rbFilled = $derived(rbFeedback === 'correct');
	const rbHelper = $derived(
		rbFeedback === 'correct'
			? m.correctTap()
			: rbFeedback === 'wrong'
				? cfgC.helperWrong
				: cfgC.helperIdle
	);

	function startRb(): void {
		rbTimers.clear();
		rbGen += 1;
		rbBoard = 0;
		rbPips = [false, false, false];
		rbDone = false;
		rbFeedback = null;
		rbChoice = null;
		rbMisses = 0;
		rbGhost = null;
	}
	function rbAnswer(option: RhymeWord): void {
		if (rbDone || rbFeedback !== null) return;
		const current = rbCurrent;
		if (option.word === current.answer.word) {
			rbFeedback = 'correct';
			rbChoice = { word: option.word, correct: true };
			if (rbStage && !prefersReduced()) {
				const sr = rbStage.getBoundingClientRect();
				const from = rbStage.querySelector<HTMLElement>(
					`.rb-option[data-option="${CSS.escape(option.word)}"] .rb-spine`
				);
				const book = rbStage.querySelector<HTMLElement>('.rb-book');
				if (from && book) {
					const fr = from.getBoundingClientRect();
					const br = book.getBoundingClientRect();
					const left = fr.left + fr.width / 2 - sr.left;
					const top = fr.top + fr.height / 2 - sr.top;
					rbGhost = {
						id: ++rbGhostSeq,
						left,
						top,
						dx: br.left + br.width / 2 - sr.left - left,
						dy: br.top + br.height / 2 - sr.top - top,
						picture: option.picture
					};
					rbTimers.later(780, () => {
						rbGhost = null;
					});
				}
			}
			rbTimers.later(ADVANCE_MS, () => {
				rbGen += 1;
				rbPips = rbPips.map((done, index) => (index === rbBoard ? true : done));
				rbGhost = null;
				if (rbBoard + 1 >= TOTAL_DEMO_BOARDS) {
					rbDone = true;
					rbFeedback = null;
				} else {
					rbBoard += 1;
					rbFeedback = null;
					rbChoice = null;
				}
			});
		} else {
			rbFeedback = 'wrong';
			rbChoice = { word: option.word, correct: false };
			rbMisses += 1;
			rbTimers.later(WRONG_MS, () => {
				rbGen += 1;
				rbFeedback = null;
				rbChoice = null;
			});
		}
	}

	// ── Switcher + shared controls ─────────────────────────────────────────────
	function startMechanic(key: PrototypeMechanicKey): void {
		if (key === 'A') startRp();
		else if (key === 'B') startRs();
		else startRb();
	}
	function clearAllTimers(): void {
		rpTimers.clear();
		rsTimers.clear();
		rbTimers.clear();
	}
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			iteration = key;
			clearAllTimers();
			startMechanic(key);
		}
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
		startMechanic(iteration);
	}
	onDestroy(() => {
		alive = false;
		clearAllTimers();
	});

	const statePanel = $derived.by(() => {
		const pack =
			iteration === 'A'
				? {
						done: rpDone,
						board: rpBoard,
						current: rpCurrent,
						feedback: rpFeedback,
						choice: rpChoice,
						misses: rpMisses
					}
				: iteration === 'B'
					? {
							done: rsDone,
							board: rsBoard,
							current: rsCurrent,
							feedback: rsFeedback,
							choice: rsChoice,
							misses: rsMisses
						}
					: {
							done: rbDone,
							board: rbBoard,
							current: rbCurrent,
							feedback: rbFeedback,
							choice: rbChoice,
							misses: rbMisses
						};
		return {
			board: pack.done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${pack.board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: pack.done ? '—' : `${pack.current.prompt.word} ?`,
			progressLabel: 'Rhymed',
			progress: pack.done || pack.feedback === 'correct' ? '1 / 1' : '0 / 1',
			choice: pack.choice
				? pack.choice.correct
					? `Picked ${pack.choice.word} ✓`
					: `Picked ${pack.choice.word} · not a rhyme`
				: '—',
			result: pack.done ? 'done' : (pack.feedback ?? 'idle'),
			misses: pack.misses
		};
	});
</script>

{#snippet pipsRow(prefix: string, list: boolean[])}
	<div class="{prefix}-pips proto-pips" aria-hidden="true">
		{#each list as done, index (index)}
			<span class="proto-pip {prefix}-pip" class:full={done}></span>
		{/each}
	</div>
{/snippet}

{#snippet winCard(item: PrototypeMechanic, prefix: string)}
	<div class="proto-done" data-phase="done" data-board={TOTAL_DEMO_BOARDS}>
		<Confetti />
		<div class="{prefix}-win-art win-art" aria-hidden="true">
			<span class="win-cue"><FruitArt fruit="apple" /></span>
			<span class="win-cue"><FruitArt fruit="watermelon" /></span>
		</div>
		<h2>{item.doneTitle}</h2>
		<p>{item.doneSubtitle}</p>
		<div class="{prefix}-win-stars win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={() => startMechanic(item.key)}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Rhyming pair redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Rhyming pair — mechanics</h1>
		<p>
			Learning goal: <strong>{m.rhyme_desc()}</strong> Game: <strong>{m.rhyme_name()}</strong>
			(<code>rhyme_name</code>). The existing game shape stays: show one word with its picture and ask
			<code>rhyme_prompt</code> (“{m.rhyme_prompt()}”), with <code>rhyme_hint</code>
			(“{m.rhyme_hint()}”) as the hint. This round tries three genuinely different mechanics over the same
			four demo boards: <strong>A Rhyme picnic plates</strong> (sunny meadow picnic, prompt on the hamper lid,
			wooden plates as options, a honey arc links the rhyming endings), <strong>B Bunny's rhyme stage</strong>
			(sunny little music stage, prompt on a song card by the microphone, lyric-sheet options, musical notes
			dance between the endings) and <strong>C Rhyme bookshelf</strong> (cozy reading room, prompt on an open
			book/easel, book-spine options, the right spine slides into the book). The four demo boards mirror Levels
			1, 4, 7 and 10 — 2 options, 3 options, tight same-initial distractors and the full 12-pair pool — and are
			built from each locale’s <code>bankFor(locale)</code> rhyming pairs, so every prompt and option localizes in
			en / it / ro / de. Shared art note: word cards reuse the existing bank words + emoji pictures, with the
			shared <code>BunnyFace</code> (happy) and <code>FruitArt</code> (10-fruit tray + apple and watermelon win
			frame); no new art keys or messages. Play all three, then choose one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Rhyming pair mechanics">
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
			{#if iteration === 'A'}
				{#if !rpDone}
					<p class="proto-kicker">Board {rpBoard + 1} of {TOTAL_DEMO_BOARDS} · {rpCurrent.label}</p>
					<h2 class="proto-title">{m.rhyme_prompt()}</h2>
					<p class="proto-sub">{m.rhyme_hint()}</p>
					<p class="rp-helper helper-pill" class:good={rpGood} class:retry={rpWrong}>{rpHelper}</p>
					{@render pipsRow('rp', rpPips)}
				{/if}
				<div
					class="rp-stage"
					bind:this={rpStage}
					data-phase={rpDone ? 'done' : 'answer'}
					data-board={rpDone ? TOTAL_DEMO_BOARDS : rpBoard + 1}
					data-prompt={rpCurrent.prompt.word}
					data-answer={rpCurrent.answer.word}
					data-feedback={rpDone ? '' : (rpFeedback ?? '')}
				>
					{#if rpDone}
						{@render winCard(cfgA, 'rp')}
					{:else}
						<div class="rp-scene">
							<span class="rp-sun" aria-hidden="true"></span>
							<span class="rp-cloud c1" aria-hidden="true"></span>
							<span class="rp-cloud c2" aria-hidden="true"></span>
							<span class="rp-hills" aria-hidden="true"></span>
							<span class="rp-grass" aria-hidden="true"></span>
							<span class="rp-flower f1" aria-hidden="true">✿</span>
							<span class="rp-flower f2" aria-hidden="true">✿</span>
							<span class="rp-flower f3" aria-hidden="true">✿</span>
							<span class="rp-butterfly b1" aria-hidden="true">🦋</span>
							<span class="rp-butterfly b2" aria-hidden="true">🦋</span>
							<div class="rp-top">
								<div
									class="rp-bunny"
									class:hop={rpGood}
									class:oops={rpWrong}
									aria-hidden="true"
								>
									<BunnyFace emotion="happy" />
									{#if rpWrong}<span class="rp-oops">oops!</span>{/if}
								</div>
								<div class="rp-prompt-wrap">
									<div class="rp-prompt-card" class:good={rpGood}>
										<span class="rp-prompt-pic" aria-hidden="true">{rpCurrent.prompt.picture}</span>
										<span class="rp-prompt-word">
											<span>{headOf(rpCurrent.prompt.word, rpCurrent.answer.word)}</span><span
												class="rp-prompt-end">{tailOf(rpCurrent.prompt.word, rpCurrent.answer.word)}</span
											>
										</span>
									</div>
									<div class="rp-hamper" aria-hidden="true">
										<i class="rp-hamper-lid"></i>
										<i class="rp-hamper-body"></i>
										<i class="rp-hamper-clasp"></i>
									</div>
								</div>
								<div class="rp-side" aria-hidden="true">
									<span class="rp-pinwheel"></span>
								</div>
							</div>
							<span class="rp-blanket" aria-hidden="true"></span>
							<div
								class="rp-options"
								style={`--cols:${rpCurrent.options.length}`}
								role="group"
								aria-label={m.rhyme_prompt()}
							>
								{#each rpCurrent.options as option (rpBoard * 10 + option.word)}
									{@const isGood = rpGood && rpChoice?.word === option.word}
									{@const isWrong = rpWrong && rpChoice?.word === option.word}
									<button
										class="rh-option rp-option"
										class:good={isGood}
										class:wrong={isWrong}
										type="button"
										data-option={option.word}
										aria-label={option.word}
										aria-disabled={rpFeedback !== null}
										onclick={() => rpAnswer(option)}
									>
										<span class="rp-plate">
											<span class="rp-plate-pic" aria-hidden="true">{option.picture}</span>
											{#if isGood}
												<span class="rp-plate-word">
													<span>{headOf(option.word, rpCurrent.prompt.word)}</span><span class="rp-end"
														>{tailOf(option.word, rpCurrent.prompt.word)}</span
													>
												</span>
											{:else}
												<span class="rp-plate-word">{option.word}</span>
											{/if}
											{#if isGood}
												<span class="rp-burst" aria-hidden="true">
													{#each SPARKS as spark, si (si)}
														<i
															class="rp-spark"
															style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
															>★</i
														>
													{/each}
												</span>
											{/if}
										</span>
									</button>
								{/each}
							</div>
						</div>
						{#if rpLink}
							<svg
								class="rp-arc"
								data-rhyme-link
								viewBox={`0 0 ${rpLink.w} ${rpLink.h}`}
								preserveAspectRatio="none"
								aria-hidden="true"
							>
								<path class="rp-arc-glow" d={rpLink.d}></path>
								<path class="rp-arc-line" d={rpLink.d}></path>
							</svg>
							<span
								class="rp-love"
								style={`left:${rpLink.mx}px; top:${rpLink.my}px;`}
								aria-hidden="true">♥</span
							>
							<span
								class="rp-note"
								style={`left:${rpLink.mx}px; top:${rpLink.my}px;`}
								aria-hidden="true">♪</span
							>
						{/if}
					{/if}
				</div>
				{#if !rpDone}
					<p
						class="feedback rp-feedback"
						class:good={rpGood}
						class:retry={rpWrong}
						data-feedback={rpFeedback ?? ''}
						aria-live="polite"
					>
						{#if rpGood}{m.correctTap()}{:else if rpWrong}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if !rsDone}
					<p class="proto-kicker">Board {rsBoard + 1} of {TOTAL_DEMO_BOARDS} · {rsCurrent.label}</p>
					<h2 class="proto-title">{m.rhyme_prompt()}</h2>
					<p class="proto-sub">{m.rhyme_hint()}</p>
					<p class="rs-helper helper-pill" class:good={rsGood} class:retry={rsWrong}>{rsHelper}</p>
					{@render pipsRow('rs', rsPips)}
				{/if}
				<div
					class="rs-stage"
					bind:this={rsStage}
					data-phase={rsDone ? 'done' : 'answer'}
					data-board={rsDone ? TOTAL_DEMO_BOARDS : rsBoard + 1}
					data-prompt={rsCurrent.prompt.word}
					data-feedback={rsDone ? '' : (rsFeedback ?? '')}
				>
					{#if rsDone}
						{@render winCard(cfgB, 'rs')}
					{:else}
						<div class="rs-scene">
							<span class="rs-curtain left" aria-hidden="true"></span>
							<span class="rs-curtain right" aria-hidden="true"></span>
							<span class="rs-bunting" aria-hidden="true">
								<i></i><i></i><i></i><i></i><i></i><i></i><i></i>
							</span>
							<span class="rs-beam left" aria-hidden="true"></span>
							<span class="rs-beam right" aria-hidden="true"></span>
							<span class="rs-floor" aria-hidden="true"></span>
							<span class="rs-float-note n1" aria-hidden="true">♪</span>
							<span class="rs-float-note n2" aria-hidden="true">♫</span>
							<span class="rs-float-note n3" aria-hidden="true">♪</span>
							<div class="rs-speaker left" class:wiggle={rsGood} aria-hidden="true">
								<i></i><i></i>
							</div>
							<div class="rs-speaker right" class:wiggle={rsGood} aria-hidden="true">
								<i></i><i></i>
							</div>
							<div class="rs-top">
								<div
									class="rs-singer"
									class:dance={rsGood}
									class:oops={rsWrong}
									aria-hidden="true"
								>
									<span class="rs-bow"></span>
									<BunnyFace emotion="happy" />
									{#if rsWrong}<span class="rs-oops">oops!</span>{/if}
								</div>
								<span class="rs-mic" aria-hidden="true"><i></i></span>
							</div>
							<div class="rs-song-card" class:good={rsGood}>
								<span class="rs-song-pic" aria-hidden="true">{rsCurrent.prompt.picture}</span>
								<span class="rs-song-word">
									<span>{headOf(rsCurrent.prompt.word, rsCurrent.answer.word)}</span><span
										class="rs-song-end">{tailOf(rsCurrent.prompt.word, rsCurrent.answer.word)}</span
									>
								</span>
							</div>
							<div
								class="rs-options"
								style={`--cols:${rsCurrent.options.length}`}
								role="group"
								aria-label={m.rhyme_prompt()}
							>
								{#each rsCurrent.options as option (rsBoard * 10 + option.word)}
									{@const isGood = rsGood && rsChoice?.word === option.word}
									{@const isWrong = rsWrong && rsChoice?.word === option.word}
									<button
										class="rh-option rs-option"
										class:good={isGood}
										class:wrong={isWrong}
										type="button"
										data-option={option.word}
										aria-label={option.word}
										aria-disabled={rsFeedback !== null}
										onclick={() => rsAnswer(option)}
									>
										<span class="rs-lyric">
											<i class="rs-tape" aria-hidden="true"></i>
											<span class="rs-lyric-pic" aria-hidden="true">{option.picture}</span>
											{#if isGood}
												<span class="rs-lyric-word">
													<span>{headOf(option.word, rsCurrent.prompt.word)}</span><span class="rs-end"
														>{tailOf(option.word, rsCurrent.prompt.word)}</span
													>
												</span>
											{:else}
												<span class="rs-lyric-word">{option.word}</span>
											{/if}
											{#if isGood}
												<span class="rs-burst" aria-hidden="true">
													{#each SPARKS as spark, si (si)}
														<i
															class="rs-spark"
															style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
															>★</i
														>
													{/each}
												</span>
											{/if}
										</span>
									</button>
								{/each}
							</div>
						</div>
						{#if rsLink}
							<svg
								class="rs-arc"
								data-notes-link
								viewBox={`0 0 ${rsLink.w} ${rsLink.h}`}
								preserveAspectRatio="none"
								aria-hidden="true"
							>
								<path class="rs-arc-line" d={rsLink.d}></path>
							</svg>
							{#each rsLink.notes as note, ni (ni)}
								<span
									class="rs-arc-note"
									style={`left:${note.x}px; top:${note.y}px; animation-delay:${ni * 90}ms;`}
									aria-hidden="true">{note.glyph}</span
								>
							{/each}
						{/if}
					{/if}
				</div>
				{#if !rsDone}
					<p
						class="feedback rs-feedback"
						class:good={rsGood}
						class:retry={rsWrong}
						data-feedback={rsFeedback ?? ''}
						aria-live="polite"
					>
						{#if rsGood}{m.correctTap()}{:else if rsWrong}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if !rbDone}
					<p class="proto-kicker">Board {rbBoard + 1} of {TOTAL_DEMO_BOARDS} · {rbCurrent.label}</p>
					<h2 class="proto-title">{m.rhyme_prompt()}</h2>
					<p class="proto-sub">{m.rhyme_hint()}</p>
					<p class="rb-helper helper-pill" class:good={rbGood} class:retry={rbWrong}>{rbHelper}</p>
					{@render pipsRow('rb', rbPips)}
				{/if}
				<div
					class="rb-stage"
					bind:this={rbStage}
					data-phase={rbDone ? 'done' : 'answer'}
					data-board={rbDone ? TOTAL_DEMO_BOARDS : rbBoard + 1}
					data-prompt={rbCurrent.prompt.word}
					data-feedback={rbDone ? '' : (rbFeedback ?? '')}
					data-filled={rbDone || rbFilled ? 'true' : 'false'}
				>
					{#if rbDone}
						{@render winCard(cfgC, 'rb')}
					{:else}
						<div class="rb-scene">
							<span class="rb-window" aria-hidden="true">
								<i class="rb-window-bar v"></i>
								<i class="rb-window-bar h"></i>
								<i class="rb-window-sill"></i>
							</span>
							<span class="rb-bookcase" aria-hidden="true">
								<i class="rb-case-row"><b></b><b></b><b></b><b></b><b></b><b></b></i>
								<i class="rb-case-row"><b></b><b></b><b></b><b></b><b></b><b></b></i>
								<i class="rb-case-row"><b></b><b></b><b></b><b></b><b></b><b></b></i>
							</span>
							<span class="rb-plant" aria-hidden="true">
								<i class="rb-leaf l1"></i><i class="rb-leaf l2"></i><i class="rb-leaf l3"></i>
								<i class="rb-pot"></i>
							</span>
							<span class="rb-rug" aria-hidden="true"></span>
							<div class="rb-top">
								<div class="rb-bunny" class:hop={rbGood} class:oops={rbWrong} aria-hidden="true">
									<BunnyFace emotion="happy" />
									{#if rbWrong}<span class="rb-oops">oops!</span>{/if}
								</div>
								<div class="rb-easel">
									<div class="rb-book" class:good={rbGood} data-filled={rbFilled ? 'true' : 'false'}>
										<span class="rb-page left" aria-hidden="true">
											<span class="rb-book-pic">{rbCurrent.prompt.picture}</span>
										</span>
										<span class="rb-spine-mid" aria-hidden="true"></span>
										<span class="rb-page right">
											<span class="rb-book-word" class:glow={rbGood}>
												<span>{headOf(rbCurrent.prompt.word, rbCurrent.answer.word)}</span><span
													class="rb-end rb-book-end"
													>{tailOf(rbCurrent.prompt.word, rbCurrent.answer.word)}</span
												>
											</span>
											{#if rbGood}
												<span class="rb-ribbon" aria-hidden="true">
													<i>{tailOf(rbChoice?.word ?? '', rbCurrent.prompt.word)}</i>
												</span>
											{/if}
										</span>
									</div>
									<span class="rb-easel-stand" aria-hidden="true"></span>
								</div>
								<span class="rb-lamp" aria-hidden="true"><i class="rb-lamp-glow"></i></span>
							</div>
							<div class="rb-shelf-row">
								<div
									class="rb-spines"
									style={`--cols:${rbCurrent.options.length}`}
									role="group"
									aria-label={m.rhyme_prompt()}
								>
									{#each rbCurrent.options as option, index (rbBoard * 10 + option.word)}
										{@const isGood = rbGood && rbChoice?.word === option.word}
										{@const isWrong = rbWrong && rbChoice?.word === option.word}
										<button
											class="rh-option rb-option"
											class:good={isGood}
											class:wrong={isWrong}
											data-tone={index % TONES}
											type="button"
											data-option={option.word}
											aria-label={option.word}
											aria-disabled={rbFeedback !== null}
											onclick={() => rbAnswer(option)}
										>
											<span class="rb-spine">
												<i class="rb-spine-band top" aria-hidden="true"></i>
												<i class="rb-spine-band bottom" aria-hidden="true"></i>
												<span class="rb-spine-pic" aria-hidden="true">{option.picture}</span>
												{#if isGood}
													<span class="rb-spine-word">
														<span>{headOf(option.word, rbCurrent.prompt.word)}</span><span class="rb-end"
															>{tailOf(option.word, rbCurrent.prompt.word)}</span
														>
													</span>
												{:else}
													<span class="rb-spine-word">{option.word}</span>
												{/if}
												{#if isGood}
													<span class="rb-burst" aria-hidden="true">
														{#each SPARKS as spark, si (si)}
															<i
																class="rb-spark"
																style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
																>★</i
															>
														{/each}
													</span>
												{/if}
											</span>
										</button>
									{/each}
								</div>
								<span class="rb-shelf-plank" aria-hidden="true"></span>
							</div>
						</div>
						{#if rbGhost}
							<span
								class="rb-ghost"
								style={`left:${rbGhost.left}px; top:${rbGhost.top}px; --dx:${rbGhost.dx}px; --dy:${rbGhost.dy}px;`}
								aria-hidden="true"
							>
								<span>{rbGhost.picture}</span>
							</span>
						{/if}
					{/if}
				</div>
				{#if !rbDone}
					<p
						class="feedback rb-feedback"
						class:good={rbGood}
						class:retry={rbWrong}
						data-feedback={rbFeedback ?? ''}
						aria-live="polite"
					>
						{#if rbGood}{m.correctTap()}{:else if rbWrong}{m.tryAgain()}{/if}
					</p>
				{/if}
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
			<button class="btn secondary proto-reset" type="button" onclick={resetActive}>Reset</button>
		</aside>
	</div>

	<section class="proto-tray" aria-label="Fruits in Rhyming pair">
		<h2>
			Fruits in this game
			<small>
				10 approved shared realistic <code>fruit.*</code> stickers reused for the tray and the win frame — no
				new art keys; <code>BunnyFace</code> stays shared too
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_FRUITS as fruit, index (fruit)}
				<figure class="cue-item" data-fruit={fruit}>
					<span class="cue-art"><FruitArt {fruit} i={index} /></span>
					<figcaption>
						<span class="cue-name">{fruit}</span>
						<small class="cue-shared">{fruitArtKey(fruit)}</small>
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
		padding-bottom: 4rem;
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

	.proto-tab.active .proto-tab-copy small {
		color: #8f5a1e;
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
		margin: 0.25rem 0 0.2rem;
		text-align: center;
		font-size: 1.8rem;
	}

	.proto-sub {
		margin: 0 auto 0.55rem;
		max-width: 34rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.88rem;
		line-height: 1.4;
	}

	.helper-pill {
		margin: 0 auto 0.35rem;
		max-width: 32rem;
		text-align: center;
		font-size: 0.86rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.28rem 0.75rem;
		border-radius: 999px;
		transition:
			background 180ms ease,
			color 180ms ease;
	}

	.rp-helper,
	.rs-helper,
	.rb-helper {
		background: #fff7e6;
		color: #7a4a12;
	}

	.rp-helper.good,
	.rs-helper.good,
	.rb-helper.good {
		background: #eef9ea;
		color: #2d6b32;
	}

	.rp-helper.retry,
	.rs-helper.retry,
	.rb-helper.retry {
		background: #fdeceb;
		color: #b93a34;
	}

	.proto-pips {
		display: flex;
		justify-content: center;
		gap: 0.55rem;
		margin: 0.35rem 0 0.55rem;
	}

	.proto-pip {
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		background: #fffaf0;
		border: 2px solid #e2c69b;
		transition:
			background 200ms ease,
			border-color 200ms ease,
			box-shadow 200ms ease;
	}

	.proto-pip.full {
		background: #f5a623;
		border-color: #e08e0b;
		box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.25);
	}

	.feedback {
		min-height: 1.9rem;
		margin: 0.5rem 0 0.1rem;
		text-align: center;
		font-size: 1.4rem;
		font-weight: 800;
		color: transparent;
	}

	.feedback.good {
		color: #3f8f42;
	}

	.feedback.retry {
		color: #d9534f;
	}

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

	.proto-done {
		position: relative;
		text-align: center;
		padding: 1.2rem 0.5rem 1.2rem;
	}

	.win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.6rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #c99a5b;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.65rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.win-stars span:nth-child(2) {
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

	/* ── Scene tray ─────────────────────────────────────────────────────────── */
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
		gap: 0.2rem;
		min-width: 0;
	}

	.cue-art {
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1;
		border-radius: 0.85rem;
		background: radial-gradient(circle at 50% 45%, #fff8ea, #fbeed8);
		border: 1px solid #f0e2cc;
	}

	.cue-art :global(svg) {
		width: 76%;
		height: 76%;
		display: block;
	}

	.cue-item figcaption {
		display: flex;
		flex-direction: column;
		line-height: 1.15;
		min-width: 0;
	}

	.cue-name {
		font-size: 0.76rem;
		font-weight: 700;
		text-transform: capitalize;
	}

	.cue-shared {
		font-size: 0.62rem;
		color: var(--ink-soft);
		overflow-wrap: anywhere;
	}

	/* ── A — Rhyme picnic plates ────────────────────────────────────────────── */
	.rp-stage,
	.rs-stage,
	.rb-stage {
		position: relative;
	}

	.rp-scene {
		position: relative;
		overflow: hidden;
		border-radius: 1.25rem;
		border: 3px solid #e8c58c;
		background: linear-gradient(
			180deg,
			#a9dcff 0%,
			#cdeeff 36%,
			#e9f8c8 37%,
			#cdeba0 60%,
			#8fc95f 61%,
			#74bb4e 100%
		);
		padding: 1.1rem 0.9rem 1.6rem;
		min-height: 30rem;
		display: flex;
		flex-direction: column;
		isolation: isolate;
	}

	.rp-sun {
		position: absolute;
		top: 0.9rem;
		left: 1rem;
		width: 3.3rem;
		height: 3.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 34%, #fff5b8, #ffd54f 62%, #f5a623);
		box-shadow:
			0 0 0 0.5rem rgba(255, 222, 110, 0.35),
			0 0 2rem rgba(255, 210, 80, 0.7);
		animation: rp-pulse 3.2s ease-in-out infinite;
		z-index: 0;
	}

	.rp-cloud {
		position: absolute;
		height: 1.5rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.94);
		box-shadow:
			0 -0.55rem 0 -0.05rem rgba(255, 255, 255, 0.94),
			1.1rem -0.35rem 0 -0.15rem rgba(255, 255, 255, 0.94);
		animation: rp-drift 9s ease-in-out infinite alternate;
		z-index: 0;
	}

	.rp-cloud.c1 {
		top: 1.25rem;
		left: 31%;
		width: 4.2rem;
	}

	.rp-cloud.c2 {
		top: 2.6rem;
		right: 7%;
		width: 3.2rem;
		animation-delay: -3.5s;
	}

	.rp-hills {
		position: absolute;
		left: -6%;
		right: -6%;
		bottom: 33%;
		height: 8rem;
		background:
			radial-gradient(60% 100% at 24% 100%, #8ccf63 0 99%, transparent 100%),
			radial-gradient(62% 100% at 76% 100%, #7cc257 0 99%, transparent 100%);
		z-index: 0;
	}

	.rp-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 40%;
		background:
			repeating-linear-gradient(100deg, rgba(255, 255, 255, 0.09) 0 3px, transparent 3px 26px),
			linear-gradient(#84c95b, #6ab548);
		z-index: 0;
	}

	.rp-flower {
		position: absolute;
		bottom: 0.45rem;
		z-index: 1;
		color: #fff6d8;
		font-size: 1.35rem;
		line-height: 1;
		text-shadow: 0 0 2px rgba(80, 60, 20, 0.25);
		animation: rp-sway 2.8s ease-in-out infinite;
		pointer-events: none;
	}

	.rp-flower.f1 {
		left: 5%;
	}

	.rp-flower.f2 {
		right: 7%;
		color: #ffe08a;
		animation-delay: -1s;
	}

	.rp-flower.f3 {
		left: 44%;
		bottom: 0.2rem;
		font-size: 1.1rem;
		color: #ffd0d8;
		animation-delay: -1.8s;
	}

	.rp-butterfly {
		position: absolute;
		z-index: 1;
		font-size: 1.2rem;
		line-height: 1;
		animation: rp-flutter 5s ease-in-out infinite;
		pointer-events: none;
	}

	.rp-butterfly.b1 {
		top: 34%;
		left: 10%;
	}

	.rp-butterfly.b2 {
		top: 22%;
		right: 12%;
		animation-delay: -2.2s;
	}

	.rp-top {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: start;
		gap: 0.4rem;
		margin-top: 1rem;
	}

	.rp-bunny {
		position: relative;
		justify-self: center;
		width: 5.4rem;
		margin-top: 2.5rem;
	}

	.rp-bunny :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}

	.rp-bunny.hop {
		animation: p-hop 0.72s ease;
	}

	.rp-bunny.oops {
		animation: p-shake 0.45s ease;
	}

	.rp-bunny.oops :global(svg) {
		rotate: -7deg;
	}

	.rp-oops,
	.rs-oops,
	.rb-oops {
		position: absolute;
		top: -0.5rem;
		right: -0.9rem;
		z-index: 3;
		padding: 0.05rem 0.42rem;
		border-radius: 999px;
		background: #fdeceb;
		border: 2px solid #f0b6b2;
		color: #b93a34;
		font-size: 0.68rem;
		font-weight: 800;
		white-space: nowrap;
	}

	.rp-prompt-wrap {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.rp-prompt-card {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.6rem;
		min-width: 9.8rem;
		padding: 0.55rem 1.25rem 0.6rem;
		border-radius: 1.3rem;
		background: #fffdf7;
		border: 3px solid #e2b06a;
		box-shadow:
			0 0.45rem 0 #c89255,
			0 0.8rem 1.4rem rgba(90, 55, 20, 0.18);
		transition:
			transform 180ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease,
			background 180ms ease;
	}

	.rp-prompt-card.good {
		border-color: #5fae62;
		background: #f6fdf1;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.45),
			0 0 1.6rem rgba(95, 174, 98, 0.55),
			0 0.45rem 0 #c89255;
		transform: translateY(-3px) scale(1.03);
	}

	.rp-prompt-pic {
		font-size: 2.9rem;
		line-height: 1;
		filter: drop-shadow(0 3px 2px rgba(0, 0, 0, 0.12));
	}

	.rp-prompt-word {
		font-size: 1.9rem;
		font-weight: 800;
		color: #4a342e;
		letter-spacing: 0.01em;
		line-height: 1.05;
		overflow-wrap: anywhere;
		text-align: center;
	}

	.rp-prompt-end {
		border-radius: 0.35rem;
		padding: 0 0.08rem;
		transition:
			background 180ms ease,
			color 180ms ease,
			box-shadow 180ms ease;
	}

	.rp-prompt-card.good .rp-prompt-end {
		background: #ffe08a;
		color: #2d5f24;
		box-shadow: 0 0 0 2px rgba(245, 166, 35, 0.35);
	}

	.rp-hamper {
		position: relative;
		z-index: 1;
		width: 12rem;
		height: 4.1rem;
		margin-top: -0.55rem;
	}

	.rp-hamper-lid {
		position: absolute;
		top: 0;
		left: -0.35rem;
		right: -0.35rem;
		height: 1.05rem;
		border-radius: 0.6rem;
		background: linear-gradient(#d9a462, #c08a4a);
		border: 2px solid #a9703a;
		box-shadow: 0 2px 0 #9b6532;
	}

	.rp-hamper-body {
		position: absolute;
		top: 0.95rem;
		left: 0.15rem;
		right: 0.15rem;
		bottom: 0;
		border-radius: 0.4rem 0.4rem 1rem 1rem;
		background:
			repeating-linear-gradient(45deg, rgba(255, 255, 255, 0.18) 0 6px, transparent 6px 12px),
			repeating-linear-gradient(-45deg, rgba(90, 50, 20, 0.18) 0 6px, transparent 6px 12px),
			linear-gradient(#d29a5a, #b57a3e);
		border: 2px solid #a9703a;
		box-shadow:
			inset 0 6px 10px rgba(255, 255, 255, 0.15),
			0 0.4rem 0.8rem rgba(80, 50, 20, 0.25);
	}

	.rp-hamper-clasp {
		position: absolute;
		top: 1.25rem;
		left: 50%;
		width: 1.5rem;
		height: 1.1rem;
		transform: translateX(-50%);
		background: linear-gradient(#f7d27a, #e2a938);
		border: 2px solid #a9703a;
		border-radius: 0.3rem;
		z-index: 1;
	}

	.rp-side {
		justify-self: center;
		margin-top: 3.2rem;
		width: 4.4rem;
		height: 4.6rem;
		position: relative;
	}

	.rp-pinwheel {
		position: absolute;
		left: 50%;
		top: 0.2rem;
		width: 3.1rem;
		height: 3.1rem;
		margin-left: -1.55rem;
		border-radius: 50%;
		background: conic-gradient(#f5a623 0 25%, #e4574f 0 50%, #5aa9e6 0 75%, #6aa84f 0);
		box-shadow: 0 0.2rem 0.4rem rgba(60, 40, 20, 0.25);
		animation: rp-spin 7s linear infinite;
	}

	.rp-pinwheel::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 100%;
		width: 0.22rem;
		height: 2.4rem;
		margin-left: -0.11rem;
		background: #8a5a2b;
		border-radius: 999px;
	}

	.rp-blanket {
		position: absolute;
		left: 2.5%;
		right: 2.5%;
		bottom: 0.55rem;
		height: 11.2rem;
		border-radius: 1.4rem;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.42) 0 14px, transparent 14px 28px),
			repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.42) 0 14px, transparent 14px 28px),
			#e4685f;
		border: 3px solid #fff3e0;
		box-shadow: 0 0.6rem 1rem rgba(80, 40, 20, 0.22);
		transform: rotate(-1deg);
		z-index: 1;
	}

	.rp-options {
		position: relative;
		z-index: 3;
		width: 100%;
		max-width: 35rem;
		margin: 2.3rem auto 0.4rem;
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 0.9rem;
		align-items: end;
	}

	.rp-option,
	.rs-option,
	.rb-option {
		appearance: none;
		display: block;
		background: none;
		border: none;
		padding: 0;
		margin: 0;
		font: inherit;
		color: inherit;
		cursor: pointer;
		text-align: center;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.rp-option {
		min-height: 7.4rem;
	}

	.rp-plate {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.15rem;
		width: 100%;
		min-height: 7.4rem;
		padding: 0.55rem 0.45rem 0.7rem;
		border-radius: 1.8rem;
		background: radial-gradient(
			circle at 50% 42%,
			#f6ddb4 0 46%,
			#e8c48f 47% 66%,
			#d9ae75 67% 100%
		);
		border: 4px solid #c48f55;
		box-shadow:
			inset 0 0 0 4px rgba(255, 255, 255, 0.25),
			0 0.4rem 0 #a9703a,
			0 0.7rem 1rem rgba(60, 35, 10, 0.22);
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.rp-option:hover .rp-plate {
		transform: translateY(-3px) rotate(-1deg);
	}

	.rp-plate-pic {
		font-size: 2.35rem;
		line-height: 1;
		filter: drop-shadow(0 2px 1px rgba(60, 35, 10, 0.18));
	}

	.rp-plate-word {
		font-size: clamp(0.98rem, 1.4vw, 1.22rem);
		font-weight: 800;
		color: #4a342e;
		line-height: 1.1;
		max-width: 100%;
		overflow-wrap: anywhere;
		word-break: break-word;
	}

	.rp-option.good .rp-plate {
		background: radial-gradient(
			circle at 50% 42%,
			#fff3c9 0 46%,
			#ffe08a 47% 66%,
			#f5c65c 67% 100%
		);
		border-color: #5fae62;
		box-shadow:
			inset 0 0 0 4px rgba(255, 255, 255, 0.4),
			0 0 0 4px rgba(245, 166, 35, 0.45),
			0 0 1.5rem rgba(95, 174, 98, 0.6),
			0 0.4rem 0 #3f8f42;
		transform: translateY(-5px) scale(1.04);
		animation: p-glow 1.1s ease-in-out infinite;
	}

	.rp-option.wrong .rp-plate {
		background: radial-gradient(
			circle at 50% 42%,
			#ffe9e7 0 46%,
			#fbd3d0 47% 66%,
			#f4b8b4 67% 100%
		);
		border-color: #e4574f;
		box-shadow:
			inset 0 0 0 4px rgba(255, 255, 255, 0.35),
			0 0 0 4px rgba(228, 87, 79, 0.25),
			0 0.4rem 0 #b93a34;
		animation: p-wobble 0.45s ease;
	}

	.rp-end,
	.rs-end,
	.rb-end {
		border-radius: 0.3rem;
		padding: 0 0.1rem;
	}

	.rp-option.good .rp-end,
	.rs-option.good .rs-end,
	.rb-option.good .rb-end {
		background: #b7e6a8;
		color: #1f5a24;
		box-shadow: 0 0 0 2px rgba(95, 174, 98, 0.35);
	}

	.rp-burst,
	.rs-burst,
	.rb-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 4;
	}

	.rp-spark,
	.rs-spark,
	.rb-spark {
		position: absolute;
		left: 0;
		top: 0;
		font-style: normal;
		font-size: 1.15rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 0 4px rgba(255, 255, 255, 0.95);
		opacity: 0;
		animation: p-spark 0.85s ease-out forwards;
		animation-delay: var(--delay);
	}

	.rp-arc {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		z-index: 4;
		overflow: visible;
		pointer-events: none;
	}

	.rp-arc-glow {
		fill: none;
		stroke: rgba(245, 166, 35, 0.32);
		stroke-width: 13;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}

	.rp-arc-line {
		fill: none;
		stroke: #f5a623;
		stroke-width: 5;
		stroke-linecap: round;
		stroke-dasharray: 2 12;
		vector-effect: non-scaling-stroke;
		animation: p-dash 0.9s linear infinite;
	}

	.rp-love,
	.rp-note {
		position: absolute;
		z-index: 5;
		pointer-events: none;
		width: 2rem;
		height: 2rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		font-size: 1.05rem;
		font-weight: 800;
		box-shadow: 0 0.2rem 0.5rem rgba(90, 50, 20, 0.22);
		transform: translate(-50%, -50%);
		animation: p-pulse-soft 1.1s ease-in-out infinite;
	}

	.rp-love {
		background: #ffe3e3;
		color: #e4574f;
		margin-left: -1.8rem;
		margin-top: -0.4rem;
	}

	.rp-note {
		background: #fff3c9;
		color: #b07a3a;
		margin-left: 1.4rem;
		margin-top: 0.4rem;
		border: 2px solid #f5c66a;
	}

	/* ── B — Bunny's rhyme stage ────────────────────────────────────────────── */
	.rs-scene {
		position: relative;
		overflow: hidden;
		border-radius: 1.25rem;
		border: 3px solid #e8b86a;
		background: linear-gradient(180deg, #fff3d6 0%, #ffe4c4 42%, #ffd0d6 72%, #f7c98b 100%);
		padding: 1.4rem 1.4rem 1.4rem;
		isolation: isolate;
	}

	.rs-curtain {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 15%;
		z-index: 1;
		background: repeating-linear-gradient(90deg, #d94b4b 0 15px, #c23c3c 15px 30px);
		box-shadow: 0 0.5rem 0.9rem rgba(90, 30, 30, 0.25);
		pointer-events: none;
	}

	.rs-curtain.left {
		left: 0;
		border-radius: 0 0 70% 0 / 0 0 32% 0;
	}

	.rs-curtain.right {
		right: 0;
		border-radius: 0 0 0 70% / 0 0 0 32%;
	}

	.rs-bunting {
		position: absolute;
		top: 0;
		left: 8%;
		right: 8%;
		height: 1.9rem;
		z-index: 3;
		display: flex;
		justify-content: space-between;
		pointer-events: none;
	}

	.rs-bunting::before {
		content: '';
		position: absolute;
		top: 0.1rem;
		left: -2%;
		right: -2%;
		height: 0.18rem;
		border-radius: 999px;
		background: #9b6a3a;
	}

	.rs-bunting i {
		width: 0;
		height: 0;
		margin-top: 0.15rem;
		border-left: 0.55rem solid transparent;
		border-right: 0.55rem solid transparent;
		border-top: 1.15rem solid #f5a623;
		filter: drop-shadow(0 2px 1px rgba(90, 50, 20, 0.2));
		transform-origin: top center;
		animation: rs-flag 3.2s ease-in-out infinite;
	}

	.rs-bunting i:nth-child(2) {
		border-top-color: #5aa9e6;
		animation-delay: -0.4s;
	}

	.rs-bunting i:nth-child(3) {
		border-top-color: #e4574f;
		animation-delay: -0.8s;
	}

	.rs-bunting i:nth-child(4) {
		border-top-color: #6aa84f;
		animation-delay: -1.2s;
	}

	.rs-bunting i:nth-child(5) {
		border-top-color: #9b7ed9;
		animation-delay: -1.6s;
	}

	.rs-bunting i:nth-child(6) {
		border-top-color: #f4a3a3;
		animation-delay: -2s;
	}

	.rs-bunting i:nth-child(7) {
		border-top-color: #f5a623;
		animation-delay: -2.4s;
	}

	.rs-beam {
		position: absolute;
		top: 0;
		width: 38%;
		height: 86%;
		z-index: 0;
		pointer-events: none;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.78), rgba(255, 246, 200, 0.08));
		clip-path: polygon(42% 0, 58% 0, 100% 100%, 0 100%);
		transform-origin: top center;
		animation: rs-sway 5s ease-in-out infinite alternate;
		opacity: 0.75;
	}

	.rs-beam.left {
		left: 5%;
	}

	.rs-beam.right {
		right: 5%;
		animation-delay: -2.5s;
	}

	.rs-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 31%;
		z-index: 0;
		background:
			repeating-linear-gradient(90deg, #d99a5b 0 44px, #c98a4d 44px 46px),
			linear-gradient(#d99a5b, #c4894c);
		border-top: 4px solid #a9703a;
	}

	.rs-float-note {
		position: absolute;
		z-index: 2;
		font-weight: 800;
		font-size: 1.3rem;
		line-height: 1;
		color: #b07a3a;
		text-shadow: 0 1px 0 #fff;
		pointer-events: none;
		animation: rs-float 4.2s ease-in-out infinite;
	}

	.rs-float-note.n1 {
		top: 27%;
		left: 20%;
	}

	.rs-float-note.n2 {
		top: 19%;
		right: 21%;
		color: #e4574f;
		animation-delay: -1.2s;
	}

	.rs-float-note.n3 {
		top: 46%;
		right: 17%;
		color: #3d7fb5;
		animation-delay: -2.4s;
	}

	.rs-speaker {
		position: absolute;
		bottom: 21%;
		width: 3.4rem;
		height: 5.4rem;
		z-index: 2;
		padding: 0.35rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		border-radius: 0.8rem;
		background: linear-gradient(#4a4158, #2f293b);
		border: 2px solid #241f30;
		box-shadow:
			0 0.35rem 0 #1d1926,
			0 0.6rem 0.8rem rgba(30, 20, 40, 0.3);
	}

	.rs-speaker.left {
		left: 3%;
	}

	.rs-speaker.right {
		right: 3%;
	}

	.rs-speaker i {
		display: block;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 40%, #8a7fa3, #3a3348 65%);
		border: 2px solid #1d1926;
	}

	.rs-speaker i:first-child {
		width: 1.95rem;
		height: 1.95rem;
	}

	.rs-speaker i:last-child {
		width: 1.05rem;
		height: 1.05rem;
	}

	.rs-speaker.wiggle {
		animation: rs-speaker 0.32s ease-in-out 3;
	}

	.rs-speaker.right.wiggle {
		animation-delay: 80ms;
	}

	.rs-top {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.4rem;
		margin-top: 1.5rem;
		min-height: 6rem;
	}

	.rs-singer {
		position: relative;
		width: 5.5rem;
	}

	.rs-singer :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}

	.rs-bow {
		position: absolute;
		top: -0.15rem;
		left: 50%;
		z-index: 2;
		width: 2.2rem;
		height: 1.25rem;
		transform: translateX(-50%) rotate(-6deg);
		background: #f48fb1;
		clip-path: polygon(50% 50%, 0 8%, 8% 100%, 50% 60%, 92% 100%, 100% 8%);
		filter: drop-shadow(0 2px 1px rgba(120, 50, 80, 0.3));
	}

	.rs-singer.dance {
		animation: rs-dance 0.55s ease-in-out 2;
	}

	.rs-singer.oops {
		animation: p-shake 0.45s ease;
	}

	.rs-singer.oops :global(svg) {
		rotate: -7deg;
	}

	.rs-mic {
		position: relative;
		display: block;
		width: 2rem;
		height: 4.3rem;
		margin-bottom: 0.2rem;
		z-index: 2;
	}

	.rs-mic::before {
		content: '';
		position: absolute;
		top: 0;
		left: 50%;
		width: 1.55rem;
		height: 2.05rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: radial-gradient(circle at 35% 30%, #d7dbe6, #7f889e 70%, #5b6378);
		border: 2px solid #4a5166;
		box-shadow: inset 0 0 0 3px rgba(255, 255, 255, 0.18);
	}

	.rs-mic::after {
		content: '';
		position: absolute;
		bottom: 0;
		left: 50%;
		width: 0.46rem;
		height: 2.35rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: linear-gradient(#4a4158, #262132);
	}

	.rs-mic i {
		position: absolute;
		bottom: -0.15rem;
		left: 50%;
		width: 1.7rem;
		height: 0.38rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #3a3348;
	}

	.rs-song-card {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.7rem;
		width: min(21rem, 88%);
		margin: -0.4rem auto 0;
		padding: 0.55rem 1.1rem 0.6rem;
		border-radius: 1.2rem;
		background: linear-gradient(#fffdf7, #fff4dd);
		border: 3px solid #f5a623;
		box-shadow:
			0 0.4rem 0 #d98a16,
			0 0.8rem 1.2rem rgba(120, 70, 20, 0.18);
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background 180ms ease;
	}

	.rs-song-card.good {
		border-color: #5fae62;
		background: linear-gradient(#f6fdf1, #e2f5d8);
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.4),
			0 0 1.6rem rgba(95, 174, 98, 0.6),
			0 0.4rem 0 #3f8f42;
		transform: scale(1.04);
		animation: p-glow 1.1s ease-in-out infinite;
	}

	.rs-song-pic {
		font-size: 2.35rem;
		line-height: 1;
		filter: drop-shadow(0 2px 1px rgba(60, 35, 10, 0.16));
	}

	.rs-song-word {
		font-size: 1.85rem;
		font-weight: 800;
		line-height: 1.05;
		color: #4a342e;
		overflow-wrap: anywhere;
		text-align: center;
	}

	.rs-song-end {
		border-radius: 0.35rem;
		padding: 0 0.08rem;
		transition:
			background 180ms ease,
			color 180ms ease,
			box-shadow 180ms ease;
	}

	.rs-song-card.good .rs-song-end {
		background: #b7e6a8;
		color: #1f5a24;
		box-shadow: 0 0 0 2px rgba(95, 174, 98, 0.35);
	}

	.rs-options {
		position: relative;
		z-index: 2;
		width: 100%;
		max-width: 34rem;
		margin: 1.25rem auto 0.2rem;
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 0.85rem;
		align-items: stretch;
	}

	.rs-option {
		min-height: 7.6rem;
	}

	.rs-lyric {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.2rem;
		width: 100%;
		min-height: 7.6rem;
		padding: 0.75rem 0.45rem 0.75rem;
		border-radius: 0.95rem;
		background:
			repeating-linear-gradient(180deg, #fffdf7 0 1.35rem, #d9ecf8 1.35rem 1.42rem), #fffdf7;
		border: 2.5px solid #d9c7a8;
		box-shadow:
			0 0.35rem 0 #c9b28e,
			0 0.6rem 0.9rem rgba(80, 50, 20, 0.16);
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.rs-option:hover .rs-lyric {
		transform: translateY(-3px) rotate(0.8deg);
	}

	.rs-tape {
		position: absolute;
		top: -0.55rem;
		left: 50%;
		width: 2.4rem;
		height: 0.8rem;
		transform: translateX(-50%) rotate(-2deg);
		border-radius: 0.15rem;
		background: rgba(245, 166, 35, 0.72);
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);
	}

	.rs-lyric-pic {
		position: relative;
		font-size: 2.25rem;
		line-height: 1;
		filter: drop-shadow(0 2px 1px rgba(60, 35, 10, 0.16));
	}

	.rs-lyric-word {
		position: relative;
		font-size: clamp(0.98rem, 1.4vw, 1.2rem);
		font-weight: 800;
		line-height: 1.1;
		color: #4a342e;
		max-width: 100%;
		overflow-wrap: anywhere;
		word-break: break-word;
		background: rgba(255, 253, 247, 0.86);
		padding: 0 0.15rem;
		border-radius: 0.25rem;
	}

	.rs-option.good .rs-lyric {
		border-color: #5fae62;
		background:
			repeating-linear-gradient(180deg, #f8fef4 0 1.35rem, #cdecc0 1.35rem 1.42rem), #f8fef4;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.45),
			0 0 1.5rem rgba(95, 174, 98, 0.6),
			0 0.35rem 0 #3f8f42;
		transform: translateY(-4px) scale(1.03);
		animation: p-glow 1.1s ease-in-out infinite;
	}

	.rs-option.wrong .rs-lyric {
		border-color: #e4574f;
		background:
			repeating-linear-gradient(180deg, #fff0ee 0 1.35rem, #f9c9c5 1.35rem 1.42rem), #fff0ee;
		box-shadow:
			0 0 0 4px rgba(228, 87, 79, 0.25),
			0 0.35rem 0 #b93a34;
		animation: p-wobble 0.45s ease;
	}

	.rs-arc {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		z-index: 4;
		overflow: visible;
		pointer-events: none;
	}

	.rs-arc-line {
		fill: none;
		stroke: #f5a623;
		stroke-width: 4;
		stroke-linecap: round;
		stroke-dasharray: 3 11;
		vector-effect: non-scaling-stroke;
		animation: p-dash 0.8s linear infinite;
	}

	.rs-arc-note {
		position: absolute;
		z-index: 5;
		width: 1.75rem;
		height: 1.75rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid #f5c66a;
		color: #b07a3a;
		font-size: 1rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.5rem rgba(90, 50, 20, 0.22);
		transform: translate(-50%, -50%);
		pointer-events: none;
		animation: p-pulse-soft 1.05s ease-in-out infinite;
	}

	.rs-arc-note:nth-of-type(2n) {
		color: #e4574f;
		border-color: #f2a5a0;
		background: #fff5f4;
	}

	.rs-arc-note:nth-of-type(3n) {
		color: #3d7fb5;
		border-color: #a9cfe9;
		background: #f2f9ff;
	}

	/* ── C — Rhyme bookshelf ────────────────────────────────────────────────── */
	.rb-scene {
		position: relative;
		overflow: hidden;
		border-radius: 1.25rem;
		border: 3px solid #c99a6b;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.13) 0 2px, transparent 2px 46px),
			linear-gradient(180deg, #f9ead0 0%, #f3dcb8 58%, #e7c79b 100%);
		padding: 1rem 0.9rem 1.1rem;
		isolation: isolate;
	}

	.rb-window {
		position: absolute;
		top: 1rem;
		right: 1.1rem;
		width: 6.2rem;
		height: 7.4rem;
		z-index: 0;
		border-radius: 0.8rem 0.8rem 0.4rem 0.4rem;
		border: 5px solid #b07a4a;
		background: linear-gradient(#9ed7ff 0%, #cdeeff 55%, #9fd37a 56%, #7fc257 100%);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.4),
			0 0.35rem 0.7rem rgba(90, 55, 25, 0.2);
		pointer-events: none;
	}

	.rb-window-bar.v {
		position: absolute;
		left: 50%;
		top: 0;
		bottom: 0;
		width: 4px;
		transform: translateX(-50%);
		background: #b07a4a;
	}

	.rb-window-bar.h {
		position: absolute;
		top: 50%;
		left: 0;
		right: 0;
		height: 4px;
		transform: translateY(-50%);
		background: #b07a4a;
	}

	.rb-window-sill {
		position: absolute;
		left: -0.6rem;
		right: -0.6rem;
		bottom: -0.55rem;
		height: 0.65rem;
		border-radius: 0.35rem;
		background: linear-gradient(#d29a5a, #b07a4a);
		box-shadow: 0 2px 0 #946236;
	}

	.rb-bookcase {
		position: absolute;
		top: 0.9rem;
		left: 0.9rem;
		width: 8.4rem;
		height: 12.6rem;
		z-index: 0;
		padding: 0.5rem;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 0.35rem;
		border-radius: 0.6rem;
		border: 3px solid #8a5a2e;
		background: linear-gradient(#b07a4a, #9b6532);
		box-shadow: 0 0.35rem 0.7rem rgba(70, 40, 15, 0.22);
		pointer-events: none;
	}

	.rb-case-row {
		display: flex;
		align-items: flex-end;
		gap: 0.18rem;
		height: 3.2rem;
		padding: 0 0.25rem 0.2rem;
		border-bottom: 0.38rem solid #7a4c24;
		border-radius: 0.15rem;
		background: rgba(60, 30, 10, 0.18);
	}

	.rb-case-row b {
		display: block;
		flex: 1;
		height: 2.4rem;
		border-radius: 0.18rem 0.18rem 0 0;
		background: #e4574f;
	}

	.rb-case-row b:nth-child(2n) {
		height: 2.05rem;
		background: #5aa9e6;
	}

	.rb-case-row b:nth-child(3n) {
		height: 2.55rem;
		background: #f5a623;
	}

	.rb-case-row b:nth-child(4n) {
		height: 2.15rem;
		background: #6aa84f;
	}

	.rb-case-row b:nth-child(5n) {
		height: 2.35rem;
		background: #9b7ed9;
	}

	.rb-case-row b:nth-child(6n) {
		height: 2rem;
		background: #f48fb1;
	}

	.rb-plant {
		position: absolute;
		right: 1.2rem;
		bottom: 9.6rem;
		width: 4.2rem;
		height: 6rem;
		z-index: 1;
		pointer-events: none;
	}

	.rb-leaf {
		position: absolute;
		bottom: 1.8rem;
		left: 50%;
		width: 1.25rem;
		height: 3rem;
		border-radius: 999px 999px 999px 999px / 70% 70% 30% 30%;
		border: 2px solid #3e8132;
		background: linear-gradient(#76bd50, #4f9a3e);
		transform-origin: bottom center;
		animation: rb-sway 3.4s ease-in-out infinite;
	}

	.rb-leaf.l1 {
		transform: translateX(-50%) rotate(-32deg);
	}

	.rb-leaf.l2 {
		height: 3.7rem;
		background: linear-gradient(#86c95d, #5da85f);
		transform: translateX(-50%) rotate(2deg);
		animation-delay: -1.1s;
	}

	.rb-leaf.l3 {
		transform: translateX(-50%) rotate(34deg);
		animation-delay: -2.1s;
	}

	.rb-pot {
		position: absolute;
		bottom: 0;
		left: 50%;
		width: 2.7rem;
		height: 2rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.9rem 0.9rem;
		border: 2px solid #9c4835;
		background: linear-gradient(#d97a5f, #b85a44);
		box-shadow: inset 0 4px 0 rgba(255, 255, 255, 0.15);
	}

	.rb-rug {
		position: absolute;
		left: 8%;
		right: 8%;
		bottom: 0.5rem;
		height: 3.6rem;
		z-index: 0;
		border-radius: 50%;
		border: 3px solid #9b5b45;
		background: repeating-radial-gradient(
			ellipse at 50% 50%,
			#e79b6f 0 12px,
			#f3c69f 12px 24px,
			#b96e58 24px 34px
		);
		opacity: 0.85;
		pointer-events: none;
	}

	.rb-top {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: start;
		gap: 0.4rem;
		padding-top: 1rem;
	}

	.rb-bunny {
		position: relative;
		justify-self: center;
		width: 5.2rem;
		margin-top: 6rem;
	}

	.rb-bunny :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}

	.rb-bunny.hop {
		animation: p-hop 0.72s ease;
	}

	.rb-bunny.oops {
		animation: p-shake 0.45s ease;
	}

	.rb-bunny.oops :global(svg) {
		rotate: -7deg;
	}

	.rb-easel {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-self: center;
	}

	.rb-book {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr) 0.16rem minmax(0, 1fr);
		width: 19rem;
		max-width: 100%;
		min-height: 9.2rem;
		padding: 0.55rem 0.65rem;
		border-radius: 0.9rem;
		border: 5px solid #9b6532;
		background: linear-gradient(#f9e7c8, #f1d8ae);
		box-shadow:
			0 0.5rem 0 #7a4c24,
			0 0.9rem 1.4rem rgba(70, 40, 15, 0.25);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease,
			background 200ms ease;
	}

	.rb-book.good {
		border-color: #5fae62;
		background: linear-gradient(#f6fdf1, #e3f4d8);
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.45),
			0 0 1.7rem rgba(95, 174, 98, 0.6),
			0 0.5rem 0 #3f8f42;
		animation: p-glow 1.1s ease-in-out infinite;
	}

	.rb-page {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.15rem;
		min-width: 0;
		padding: 0.25rem;
		background: rgba(255, 253, 247, 0.55);
	}

	.rb-page.left {
		border-radius: 0.5rem 0 0 0.5rem;
	}

	.rb-page.right {
		position: relative;
		border-radius: 0 0.5rem 0.5rem 0;
	}

	.rb-spine-mid {
		border-radius: 999px;
		background: linear-gradient(
			90deg,
			rgba(120, 80, 40, 0.28),
			rgba(255, 255, 255, 0.5),
			rgba(120, 80, 40, 0.28)
		);
	}

	.rb-book-pic {
		font-size: 3.1rem;
		line-height: 1;
		filter: drop-shadow(0 2px 1px rgba(60, 35, 10, 0.16));
	}

	.rb-book-word {
		font-size: 1.8rem;
		font-weight: 800;
		line-height: 1.08;
		color: #4a342e;
		text-align: center;
		max-width: 100%;
		overflow-wrap: anywhere;
	}

	.rb-book-end {
		transition:
			background 180ms ease,
			color 180ms ease,
			box-shadow 180ms ease;
	}

	.rb-book.good .rb-book-end {
		background: #b7e6a8;
		color: #1f5a24;
		box-shadow: 0 0 0 2px rgba(95, 174, 98, 0.4);
	}

	.rb-ribbon {
		position: absolute;
		top: -0.45rem;
		right: 0.35rem;
		width: 2.15rem;
		padding: 0.2rem 0 0.6rem;
		background: linear-gradient(#f5a623, #e08e0b);
		border-radius: 0.25rem 0.25rem 0.35rem 0.35rem;
		box-shadow: 0 0.25rem 0.5rem rgba(90, 50, 10, 0.25);
		clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%);
		animation: p-pulse-soft 1s ease-in-out infinite;
	}

	.rb-ribbon i {
		display: block;
		margin: 0 0.25rem;
		padding: 0.1rem 0;
		border-radius: 0.25rem;
		background: #b7e6a8;
		color: #1f5a24;
		font-style: normal;
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1.1;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.rb-easel-stand {
		position: relative;
		display: block;
		width: 7rem;
		height: 1.8rem;
	}

	.rb-easel-stand::before,
	.rb-easel-stand::after {
		content: '';
		position: absolute;
		top: 0;
		left: 50%;
		width: 0.5rem;
		height: 1.9rem;
		border-radius: 999px;
		background: #9b6532;
		transform-origin: top center;
	}

	.rb-easel-stand::before {
		transform: translateX(-50%) rotate(13deg);
	}

	.rb-easel-stand::after {
		transform: translateX(-50%) rotate(-13deg);
		background: #8a5a2e;
	}

	.rb-lamp {
		position: relative;
		justify-self: center;
		width: 3rem;
		height: 4rem;
		margin-top: 2.6rem;
	}

	.rb-lamp::before {
		content: '';
		position: absolute;
		top: 0;
		left: 50%;
		width: 2.6rem;
		height: 1.7rem;
		transform: translateX(-50%);
		border-radius: 0.3rem;
		background: linear-gradient(#f7c66f, #f5a623);
		clip-path: polygon(25% 0, 75% 0, 100% 100%, 0 100%);
	}

	.rb-lamp::after {
		content: '';
		position: absolute;
		bottom: 0;
		left: 50%;
		width: 0.32rem;
		height: 2.3rem;
		transform: translateX(-50%);
		background: #9b6532;
		border-radius: 999px;
	}

	.rb-lamp-glow {
		position: absolute;
		top: 0.4rem;
		left: 50%;
		z-index: -1;
		width: 4.4rem;
		height: 4.4rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 224, 138, 0.78), rgba(255, 224, 138, 0) 70%);
		animation: rb-lamp 3.4s ease-in-out infinite;
	}

	.rb-shelf-row {
		position: relative;
		z-index: 2;
		margin-top: 2.1rem;
		padding-bottom: 1.1rem;
	}

	.rb-spines {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 0.85rem;
		align-items: end;
		width: 100%;
		max-width: 33rem;
		margin: 0 auto;
		padding: 0 0.6rem;
	}

	.rb-option {
		min-height: 8.6rem;
	}

	.rb-spine {
		--c1: #24807d;
		--c2: #1b6361;
		--c3: #144b49;
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.25rem;
		width: 100%;
		min-height: 8.6rem;
		padding: 0.9rem 0.4rem 0.95rem;
		border-radius: 0.7rem 0.7rem 0.45rem 0.45rem;
		border: 2.5px solid var(--c3);
		background: linear-gradient(90deg, var(--c2) 0, var(--c1) 18%, var(--c1) 82%, var(--c2) 100%);
		box-shadow:
			inset 0 0.25rem 0 rgba(255, 255, 255, 0.25),
			inset 0 -0.3rem 0 rgba(0, 0, 0, 0.12),
			0 0.4rem 0 var(--c3),
			0 0.65rem 0.9rem rgba(60, 35, 15, 0.22);
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.rb-option[data-tone='1'] .rb-spine {
		--c1: #c07a16;
		--c2: #9c6110;
		--c3: #7a4b0c;
	}

	.rb-option[data-tone='2'] .rb-spine {
		--c1: #6e57b0;
		--c2: #574390;
		--c3: #423275;
	}

	.rb-option[data-tone='3'] .rb-spine {
		--c1: #c94f48;
		--c2: #a53b35;
		--c3: #822c27;
	}

	.rb-option:hover .rb-spine {
		transform: translateY(-3px) rotate(-1deg);
	}

	.rb-spine-band {
		position: absolute;
		left: 0;
		right: 0;
		height: 0.42rem;
		background: rgba(255, 240, 200, 0.55);
		box-shadow: 0 2px 0 rgba(0, 0, 0, 0.12);
	}

	.rb-spine-band.top {
		top: 1.05rem;
	}

	.rb-spine-band.bottom {
		bottom: 1.05rem;
	}

	.rb-spine-pic {
		position: relative;
		font-size: 2.3rem;
		line-height: 1;
		filter: drop-shadow(0 2px 1px rgba(0, 0, 0, 0.2));
	}

	.rb-spine-word {
		position: relative;
		font-size: clamp(0.98rem, 1.4vw, 1.2rem);
		font-weight: 800;
		line-height: 1.12;
		color: #fffdf7;
		text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
		max-width: 100%;
		overflow-wrap: anywhere;
		word-break: break-word;
	}

	.rb-option.good .rb-spine {
		border-color: #f5a623;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.55),
			0 0 1.6rem rgba(95, 174, 98, 0.65),
			inset 0 0.25rem 0 rgba(255, 255, 255, 0.25),
			0 0.4rem 0 #3f8f42;
		transform: translateY(-7px) scale(1.04);
		animation: p-glow 1.1s ease-in-out infinite;
	}

	.rb-option.good .rb-end {
		background: #b7e6a8;
		color: #1f5a24;
		text-shadow: none;
		box-shadow: 0 0 0 2px rgba(255, 253, 247, 0.55);
	}

	.rb-option.wrong .rb-spine {
		border-color: #e4574f;
		background: linear-gradient(90deg, #e88a83 0, #f2a29c 18%, #f2a29c 82%, #e88a83 100%);
		box-shadow:
			0 0 0 4px rgba(228, 87, 79, 0.3),
			0 0.4rem 0 #b93a34;
		animation: p-wobble 0.45s ease;
	}

	.rb-shelf-plank {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 1;
		height: 1.2rem;
		border-radius: 0.5rem;
		background: linear-gradient(#b07a4a, #8a5a2e);
		box-shadow:
			0 0.35rem 0 #6f4520,
			0 0.6rem 0.9rem rgba(60, 35, 15, 0.25);
	}

	.rb-ghost {
		position: absolute;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 2.8rem;
		height: 3.4rem;
		border-radius: 0.5rem;
		border: 2px solid #7a4b0c;
		background: linear-gradient(90deg, #9c6110, #f0b33c 22%, #f0b33c 78%, #9c6110);
		box-shadow: 0 0.4rem 0.8rem rgba(60, 35, 15, 0.3);
		font-size: 1.5rem;
		line-height: 1;
		pointer-events: none;
		transform: translate(-50%, -50%);
		animation: rb-slide 0.7s cubic-bezier(0.3, 0.7, 0.3, 1) forwards;
	}

	/* ── Shared scene motion ────────────────────────────────────────────────── */
	@keyframes p-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.75rem) scale(1.06) rotate(-4deg);
		}
		65% {
			transform: translateY(-0.25rem) scale(1.02) rotate(3deg);
		}
	}

	@keyframes p-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		25% {
			transform: translateX(-0.28rem) rotate(-4deg);
		}
		55% {
			transform: translateX(0.25rem) rotate(4deg);
		}
		80% {
			transform: translateX(-0.14rem) rotate(-2deg);
		}
	}

	@keyframes p-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.42rem) rotate(-2.5deg);
		}
		45% {
			transform: translateX(0.36rem) rotate(2.5deg);
		}
		70% {
			transform: translateX(-0.24rem) rotate(-1.5deg);
		}
		88% {
			transform: translateX(0.14rem) rotate(1deg);
		}
	}

	@keyframes p-glow {
		0%,
		100% {
			filter: brightness(1);
		}
		50% {
			filter: brightness(1.06);
		}
	}

	@keyframes p-spark {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.4) rotate(0deg);
		}
		15% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(1.25) rotate(var(--rot));
		}
	}

	@keyframes p-dash {
		to {
			stroke-dashoffset: -14;
		}
	}

	@keyframes p-pulse-soft {
		0%,
		100% {
			scale: 1;
		}
		50% {
			scale: 1.13;
		}
	}

	@keyframes rp-pulse {
		0%,
		100% {
			transform: scale(1);
			filter: brightness(1);
		}
		50% {
			transform: scale(1.08);
			filter: brightness(1.08);
		}
	}

	@keyframes rp-drift {
		from {
			transform: translateX(-0.8rem);
		}
		to {
			transform: translateX(1rem);
		}
	}

	@keyframes rp-flower-sway {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(7deg);
		}
	}

	@keyframes rp-sway {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(7deg);
		}
	}

	@keyframes rp-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-6deg);
		}
		30% {
			transform: translate(0.9rem, -0.7rem) rotate(8deg);
		}
		60% {
			transform: translate(-0.4rem, -1.2rem) rotate(-4deg);
		}
		80% {
			transform: translate(0.5rem, 0.3rem) rotate(6deg);
		}
	}

	@keyframes rp-spin {
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes rs-flag {
		0%,
		100% {
			transform: rotate(-3deg);
		}
		50% {
			transform: rotate(3deg);
		}
	}

	@keyframes rs-sway {
		from {
			transform: rotate(-5deg);
		}
		to {
			transform: rotate(5deg);
		}
	}

	@keyframes rs-float {
		0%,
		100% {
			transform: translateY(0) rotate(-6deg);
			opacity: 0.85;
		}
		50% {
			transform: translateY(-0.85rem) rotate(6deg);
			opacity: 1;
		}
	}

	@keyframes rs-speaker {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		50% {
			transform: translateY(-0.3rem) rotate(-3deg) scale(1.04);
		}
	}

	@keyframes rs-dance {
		0%,
		100% {
			transform: translateY(0) rotate(0deg) scale(1);
		}
		25% {
			transform: translateY(-0.45rem) rotate(-8deg) scale(1.04);
		}
		50% {
			transform: translateY(0) rotate(0deg) scale(1);
		}
		75% {
			transform: translateY(-0.45rem) rotate(8deg) scale(1.04);
		}
	}

	@keyframes rb-sway {
		0%,
		100% {
			transform: translateX(-50%) rotate(-4deg);
		}
		50% {
			transform: translateX(-50%) rotate(4deg);
		}
	}

	@keyframes rb-lamp {
		0%,
		100% {
			opacity: 0.65;
			scale: 0.94;
		}
		50% {
			opacity: 1;
			scale: 1.06;
		}
	}

	@keyframes rb-slide {
		0% {
			transform: translate(-50%, -50%) scale(1) rotate(0deg);
			opacity: 1;
		}
		72% {
			opacity: 1;
		}
		100% {
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.45)
				rotate(-10deg);
			opacity: 0;
		}
	}

	/* ── Floating prototype switcher (dev only) ─────────────────────────────── */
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

	/* ── Responsive ─────────────────────────────────────────────────────────── */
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

		.proto-title {
			font-size: 1.55rem;
		}

		.proto-sub {
			font-size: 0.8rem;
		}

		.helper-pill {
			font-size: 0.76rem;
			border-radius: 0.9rem;
			padding: 0.28rem 0.55rem;
		}

		.feedback {
			font-size: 1.25rem;
		}

		.proto-switcher {
			font-size: 0.74rem;
			gap: 0.35rem;
			padding: 0.28rem 0.35rem;
		}

		.proto-switcher-label {
			min-width: 10.6rem;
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

		.cue-name {
			font-size: 0.64rem;
		}

		.cue-shared {
			font-size: 0.55rem;
		}

		/* A mobile */
		.rp-scene {
			padding: 0.8rem 0.55rem 1.15rem;
			min-height: 27rem;
			border-radius: 1rem;
		}

		.rp-sun {
			width: 2.4rem;
			height: 2.4rem;
			top: 0.6rem;
			left: 0.7rem;
		}

		.rp-cloud.c1 {
			top: 0.9rem;
			left: 33%;
			width: 3rem;
			height: 1.15rem;
		}

		.rp-cloud.c2 {
			top: 2.1rem;
			right: 5%;
			width: 2.4rem;
			height: 1.05rem;
		}

		.rp-top {
			grid-template-columns: 3.4rem minmax(0, 1fr) 2.4rem;
			gap: 0.2rem;
			margin-top: 1.2rem;
		}

		.rp-bunny {
			width: 3.8rem;
			margin-top: 2.1rem;
		}

		.rp-prompt-card {
			min-width: 0;
			gap: 0.4rem;
			padding: 0.42rem 0.7rem 0.48rem;
			border-radius: 1rem;
			border-width: 2.5px;
		}

		.rp-prompt-pic {
			font-size: 2.15rem;
		}

		.rp-prompt-word {
			font-size: 1.5rem;
		}

		.rp-hamper {
			width: 9rem;
			height: 3.4rem;
		}

		.rp-hamper-clasp {
			top: 1.1rem;
			width: 1.2rem;
			height: 0.9rem;
		}

		.rp-side {
			width: 2.4rem;
			margin-top: 2.8rem;
		}

		.rp-pinwheel {
			width: 2.1rem;
			height: 2.1rem;
			margin-left: -1.05rem;
		}

		.rp-pinwheel::after {
			height: 1.7rem;
			width: 0.18rem;
			margin-left: -0.09rem;
		}

		.rp-blanket {
			left: 1.5%;
			right: 1.5%;
			height: 9.9rem;
			bottom: 0.45rem;
		}

		.rp-options {
			margin-top: 2.1rem;
			gap: 0.5rem;
		}

		.rp-option {
			min-height: 6.3rem;
		}

		.rp-plate {
			min-height: 6.3rem;
			padding: 0.4rem 0.3rem 0.52rem;
			border-radius: 1.3rem;
			border-width: 3px;
		}

		.rp-plate-pic {
			font-size: 1.9rem;
		}

		.rp-plate-word {
			font-size: 0.98rem;
		}

		.rp-flower {
			font-size: 1.05rem;
		}

		.rp-butterfly {
			font-size: 0.95rem;
		}

		/* B mobile */
		.rs-scene {
			padding: 1.25rem 0.5rem 0.95rem;
			border-radius: 1rem;
		}

		.rs-curtain {
			width: 10%;
			background: repeating-linear-gradient(90deg, #d94b4b 0 11px, #c23c3c 11px 22px);
		}

		.rs-bunting {
			left: 6%;
			right: 6%;
		}

		.rs-bunting i {
			border-left-width: 0.42rem;
			border-right-width: 0.42rem;
			border-top-width: 0.95rem;
		}

		.rs-speaker {
			width: 2.3rem;
			height: 4rem;
			padding: 0.2rem;
			gap: 0.22rem;
			bottom: 27%;
		}

		.rs-speaker.left {
			left: 2%;
		}

		.rs-speaker.right {
			right: 2%;
		}

		.rs-speaker i:first-child {
			width: 1.35rem;
			height: 1.35rem;
		}

		.rs-speaker i:last-child {
			width: 0.75rem;
			height: 0.75rem;
		}

		.rs-top {
			margin-top: 1.35rem;
			min-height: 4.8rem;
		}

		.rs-singer {
			width: 4.5rem;
		}

		.rs-bow {
			width: 1.8rem;
			height: 1.05rem;
		}

		.rs-mic {
			width: 1.6rem;
			height: 3.4rem;
		}

		.rs-mic::before {
			width: 1.25rem;
			height: 1.65rem;
		}

		.rs-mic::after {
			width: 0.4rem;
			height: 1.85rem;
		}

		.rs-song-card {
			width: 92%;
			gap: 0.45rem;
			padding: 0.45rem 0.7rem 0.5rem;
			border-radius: 1rem;
		}

		.rs-song-pic {
			font-size: 1.95rem;
		}

		.rs-song-word {
			font-size: 1.5rem;
		}

		.rs-float-note {
			font-size: 1rem;
		}

		.rs-float-note.n1 {
			top: 25%;
			left: 17%;
		}

		.rs-float-note.n2 {
			top: 16%;
			right: 17%;
		}

		.rs-float-note.n3 {
			top: 48%;
			right: 13%;
		}

		.rs-options {
			margin-top: 1.05rem;
			gap: 0.5rem;
		}

		.rs-option {
			min-height: 6.7rem;
		}

		.rs-lyric {
			min-height: 6.7rem;
			padding: 0.55rem 0.3rem 0.6rem;
			border-radius: 0.8rem;
		}

		.rs-lyric-pic {
			font-size: 1.9rem;
		}

		.rs-lyric-word {
			font-size: 0.98rem;
		}

		.rs-arc-note {
			width: 1.45rem;
			height: 1.45rem;
			font-size: 0.82rem;
		}

		/* C mobile */
		.rb-scene {
			padding: 0.75rem 0.5rem 0.95rem;
			border-radius: 1rem;
		}

		.rb-window {
			top: 0.65rem;
			right: 0.65rem;
			width: 4rem;
			height: 4.9rem;
			border-width: 4px;
		}

		.rb-bookcase {
			top: 0.65rem;
			left: 0.65rem;
			width: 5.1rem;
			height: 8rem;
			padding: 0.32rem;
			border-width: 2px;
		}

		.rb-case-row {
			height: 2rem;
			padding: 0 0.18rem 0.12rem;
			border-bottom-width: 0.26rem;
		}

		.rb-case-row b {
			height: 1.5rem;
		}

		.rb-case-row b:nth-child(2n) {
			height: 1.25rem;
		}

		.rb-case-row b:nth-child(3n) {
			height: 1.6rem;
		}

		.rb-case-row b:nth-child(4n) {
			height: 1.35rem;
		}

		.rb-case-row b:nth-child(5n) {
			height: 1.5rem;
		}

		.rb-case-row b:nth-child(6n) {
			height: 1.25rem;
		}

		.rb-top {
			grid-template-columns: 3rem minmax(0, 1fr);
			gap: 0.25rem;
			padding-top: 0.8rem;
		}

		.rb-bunny {
			width: 3.6rem;
			margin-top: 4.6rem;
		}

		.rb-book {
			width: 100%;
			min-height: 7.4rem;
			padding: 0.4rem 0.45rem;
			border-width: 4px;
			border-radius: 0.75rem;
		}

		.rb-book-pic {
			font-size: 2.25rem;
		}

		.rb-book-word {
			font-size: 1.4rem;
		}

		.rb-ribbon {
			width: 1.8rem;
			right: 0.2rem;
			top: -0.4rem;
		}

		.rb-ribbon i {
			font-size: 0.72rem;
		}

		.rb-easel-stand {
			height: 1.5rem;
		}

		.rb-easel-stand::before,
		.rb-easel-stand::after {
			height: 1.6rem;
			width: 0.42rem;
		}

		.rb-lamp {
			display: none;
		}

		.rb-plant {
			right: 0.35rem;
			bottom: 8.3rem;
			scale: 0.78;
			transform-origin: bottom right;
		}

		.rb-shelf-row {
			margin-top: 1.7rem;
		}

		.rb-spines {
			gap: 0.45rem;
			padding: 0 0.15rem;
		}

		.rb-option,
		.rb-spine {
			min-height: 7.6rem;
		}

		.rb-spine {
			padding: 0.7rem 0.25rem 0.8rem;
			border-radius: 0.55rem 0.55rem 0.4rem 0.4rem;
		}

		.rb-spine-band {
			height: 0.3rem;
		}

		.rb-spine-band.top {
			top: 0.82rem;
		}

		.rb-spine-band.bottom {
			bottom: 0.82rem;
		}

		.rb-spine-pic {
			font-size: 1.9rem;
		}

		.rb-spine-word {
			font-size: 0.98rem;
		}

		.rb-shelf-plank {
			height: 0.95rem;
		}
	}

	/* ── Reduced motion ─────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell :global(*),
		.proto-shell :global(*::before),
		.proto-shell :global(*::after),
		.proto-switcher :global(*),
		.proto-switcher :global(*::before),
		.proto-switcher :global(*::after) {
			animation: none !important;
			transition-duration: 0s !important;
			transition-delay: 0s !important;
		}

		.rp-burst,
		.rs-burst,
		.rb-burst,
		.rb-ghost {
			display: none !important;
		}
	}
</style>
