<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Short or long word redesign, round 1 (mechanics).
	 *
	 * Three genuinely different mechanics over the same four demo boards (levels 1, 4, 7, 10):
	 *   A Word worms (ww-) — sunny garden with sun, clouds, hills, grass, flowers, butterflies and
	 *     the shared bunny. Two chunky letter-segment word worms; tap the longer / shorter worm.
	 *     Right wiggles + stretches the longer worm while a honey measuring tape with tick marks
	 *     runs under its letters, 6 sparks and a bunny hop; wrong gives coral wobble + 900 ms lock.
	 *   B Word-length train (wt-) — sunny station with station building, clock, sign, platform and
	 *     the shared bunny stationmaster. Two word trains of engine + letter wagons; tap the
	 *     longer / shorter train. Right makes the longer train glow green, stretches honey ruler
	 *     marks along its cars and puffs steam, 6 sparks; wrong gives coral wobble + lock.
	 *   C Measuring bench (mb-) — cozy carpenter bench with pegboard, wall ruler, hanging saw and
	 *     hammer, paint pots, tape coil and the shared bunny in a measuring cap. Two word planks
	 *     with one carved letter per cell; tap the longer / shorter plank. Right unrolls a honey
	 *     tape measure along the longer plank to mark every letter, 6 sparks and a bunny hop;
	 *     wrong gives coral wobble + lock.
	 * Uses only existing localized wordlen_* / allLevels / correctTap / tryAgain messages and the
	 * shared BunnyFace + FruitArt art — no new art keys or messages. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { LengthWord } from '#lib/word-length.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		boardMaxLetters,
		fruitArtKey,
		isMechanicKey,
		lettersOf,
		longerOf,
		mechanicConfig,
		wordLetters,
		type MechanicConfig,
		type MechanicKey
	} from '#lib/word-length-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const HOLD_MS = 1040;
	const WRONG_MS = 900;
	const MECHANIC_ORDER: MechanicKey[] = ['A', 'B', 'C'];
	const SPARKS = [
		{ x: '-2.3rem', y: '-1.7rem', r: '-25deg', d: 0 },
		{ x: '2.1rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2.2rem', y: '1.4rem', r: '15deg', d: 80 },
		{ x: '2.3rem', y: '1.3rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.4rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.2rem', r: '-10deg', d: 55 }
	] as const;
	const WORM_COLORS = ['#94d46c', '#7fc95b', '#86cd5f', '#74bf52'];
	const WAGON_COLORS = ['#ef8c6b', '#f5c04a', '#7cc0e8', '#94d46c', '#b79be6', '#5fc2b4'];
	const range = (n: number) => Array.from({ length: n }, (_, i) => i);
	const letters = (word: LengthWord) => lettersOf(word);

	const variant = page.url.searchParams.get('variant');
	let mechanic = $state<MechanicKey>(isMechanicKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(mechanic));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/word-length', { locale }));

	/** Same localization as the real page: lowercase wordlen_<word> labels. */
	function wordLabel(word: LengthWord): string {
		if (word === 'cat') return m.wordlen_cat();
		if (word === 'dog') return m.wordlen_dog();
		if (word === 'sun') return m.wordlen_sun();
		if (word === 'butterfly') return m.wordlen_butterfly();
		if (word === 'elephant') return m.wordlen_elephant();
		return m.wordlen_helicopter();
	}

	const boardSummary = DEMO_BOARDS.map(
		(b) =>
			`Board ${b.id} Level ${b.level} · ask ${b.ask} · ${b.left} vs ${b.right} → ${b.answer} · options ${b.options.join(', ')}`
	).join('; ');

	// ── Shared round state ─────────────────────────────────────────────────
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrong = $state<LengthWord | null>(null);
	let right = $state<LengthWord | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const longer = $derived(longerOf(current));
	const maxLetters = $derived(boardMaxLetters(current));
	const askText = $derived(
		current.ask === 'longer' ? m.wordlen_ask_longer() : m.wordlen_ask_shorter()
	);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const locked = $derived(done || feedback !== null);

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

	function start(): void {
		clearTimers();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		wrong = null;
		right = null;
		misses = 0;
	}

	function attempt(word: LengthWord): void {
		if (!alive || done || feedback !== null) return;
		if (word === current.answer) {
			wrong = null;
			right = word;
			feedback = 'correct';
			later(HOLD_MS, () => {
				pips = pips.map((filled, index) => (index === board ? true : filled));
				feedback = null;
				right = null;
				wrong = null;
				if (board + 1 >= DEMO_BOARDS.length) done = true;
				else board += 1;
			});
		} else {
			right = null;
			wrong = word;
			feedback = 'wrong';
			misses += 1;
			later(WRONG_MS, () => {
				feedback = null;
				wrong = null;
			});
		}
	}

	// ── Dev switcher ───────────────────────────────────────────────────────
	function goVariant(key: MechanicKey): void {
		if (key !== mechanic) {
			mechanic = key;
			start();
		}
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}

	function cycleVariant(delta: number): void {
		const index = MECHANIC_ORDER.indexOf(mechanic);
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

	// ── State panel ────────────────────────────────────────────────────────
	const statePanel = $derived.by(() => {
		const pickedRight = right !== null ? wordLabel(right) : null;
		const pickedWrong = wrong !== null ? wordLabel(wrong) : null;
		return {
			mechanic: active.label,
			board: `${done ? TOTAL_DEMO_BOARDS : board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done ? '—' : `${wordLabel(current.left)} / ${wordLabel(current.right)}`,
			progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
			choice: done
				? '—'
				: pickedRight !== null
					? `Picked ${pickedRight} ✓`
					: pickedWrong !== null
						? `Picked ${pickedWrong} · not ${current.ask}`
						: '—',
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

{#snippet sparks(extra: string)}
	<span class="wl-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="wl-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet winPanel(cfg: MechanicConfig)}
	<div class="proto-done wl-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="wl-win-art" aria-hidden="true">
			<span class="wl-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="wl-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="wl-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Short or long word redesign round 1 (3 mechanics)</title>
</svelte:head>

<div class="proto-shell">
	<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Short or long word — mechanics</h1>
		<p>
			Learning goal: <code>wordlen_desc</code>
			<strong data-prompt="desc">{m.wordlen_desc()}</strong>. Existing shape: prompt
			<code>wordlen_ask_longer</code>
			(<strong data-prompt="longer">“{m.wordlen_ask_longer()}”</strong>) or
			<code>wordlen_ask_shorter</code>
			(<strong data-prompt="shorter">“{m.wordlen_ask_shorter()}”</strong>), hint
			<code>wordlen_hint</code>
			(<strong data-prompt="hint">“{m.wordlen_hint()}”</strong>), title
			<code>wordlen_name</code>
			(<strong data-prompt="name">“{m.wordlen_name()}”</strong>) — two word cards as the options,
			tap the one that answers, 3 honey pips, <code>correctTap</code> “{m.correctTap()}” with 6
			sparks and a 1040 ms hold while the pip waits empty, <code>tryAgain</code> “{m.tryAgain()}”
			with a coral wobble and a 900 ms lock (misses counted, no fail state), Reset, and a Confetti
			win card with realistic apple + watermelon in a dashed frame, 3 stars and Play again. Words
			show the localized <code>wordlen_&lt;word&gt;</code> labels, lowercase exactly like the real
			page. Four demo boards mirror the level ladder and every pickRounds rule (one short + one long
			word, the ask from the level, answer = longer / shorter, options = the two words shuffled): {boardSummary}.
			Three genuinely different mechanics over the same boards:
			<strong>A Word worms</strong> — sunny garden with sun, clouds, hills, grass, flowers,
			butterflies and the shared bunny; two chunky letter-segment word worms with letter bodies and
			a face head; right wiggles and stretches the longer worm while a honey measuring tape with
			tick marks runs under its letters, 6 sparks and a bunny hop; wrong wobbles coral and locks.
			<strong>B Word-length train</strong>
			— sunny station with station building, clock, sign, platform and the shared bunny stationmaster;
			two word trains of engine + one letter wagon per letter; right makes the longer train glow green,
			stretches honey ruler marks along its cars and puffs steam, 6 sparks; wrong wobbles coral and locks.
			<strong>C Measuring bench</strong> — cozy carpenter bench with pegboard, wall ruler, hanging
			saw and hammer, paint pots, tape coil and the shared bunny in a measuring cap; two word planks
			with one carved letter per cell; right unrolls a honey tape measure along the longer plank to
			mark every letter, 6 sparks and a bunny hop; wrong wobbles coral and locks. Only existing
			messages (<code>wordlen_*</code>, <code>allLevels</code>,
			<code>correctTap</code>, <code>tryAgain</code>) and existing shared art (<code>FruitArt</code>
			fruit.* stickers and <code>BunnyFace</code>) are reused — no new art keys or messages; every
			worm, train, plank and scene prop is pure CSS/HTML.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Short or long word round 1 mechanics">
		{#each MECHANICS as item (item.key)}
			<button
				class="proto-tab"
				class:active={mechanic === item.key}
				type="button"
				role="tab"
				aria-selected={mechanic === item.key}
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
				<h2 class="proto-title">{m.wordlen_name()}</h2>
				<p class="wl-prompt" data-ask={current.ask}>{askText}</p>
				<p class="wl-hint">{m.wordlen_hint()}</p>
				<div class="wl-pips" aria-hidden="true">
					{#each pips as filled, index (index)}
						<span class="wl-pip" class:full={filled}></span>
					{/each}
				</div>
			{/if}

			{#if mechanic === 'A'}
				<!-- ── A — Word worms ─────────────────────────────────────────────── -->
				<div
					class="wl-stage ww-stage"
					class:good={correct}
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={done ? String(TOTAL_DEMO_BOARDS) : String(board + 1)}
					data-ask={current.ask}
					data-words={`${current.left} / ${current.right}`}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
				>
					{#if done}
						{@render winPanel(active)}
					{:else}
						<div class="ww-scene" aria-hidden="true">
							<span class="ww-sun"></span>
							<span class="ww-cloud c1"></span>
							<span class="ww-cloud c2"></span>
							<span class="ww-hill h1"></span>
							<span class="ww-hill h2"></span>
							<span class="ww-grass"></span>
							{#each range(5) as f (f)}
								<span class="ww-flower f{f + 1}"><i></i></span>
							{/each}
							{#each range(3) as b (b)}
								<span class="ww-butterfly b{b + 1}"><i class="w1"></i><i class="w2"></i></span>
							{/each}
						</div>
						<div class="ww-garden">
							<div class="ww-sky-row">
								<span
									class="ww-bunny"
									class:hop={correct}
									class:oops={wrongActive}
									aria-hidden="true"
								>
									<span class="ww-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
								</span>
							</div>
							<div class="ww-lane" style={`--cap:${maxLetters}`}>
								<div class="ww-options" role="group" aria-label={askText}>
									{#each current.options as word (word)}
										{@const count = wordLetters(word)}
										{@const isLonger = word === longer}
										<button
											class="wl-option ww-opt"
											class:good={right === word}
											class:wrong={wrong === word}
											class:measure={correct && isLonger}
											type="button"
											data-word={word}
											data-letters={count}
											data-longer={isLonger ? 'true' : 'false'}
											disabled={locked}
											aria-label={wordLabel(word)}
											onclick={() => attempt(word)}
										>
											<span class="ww-track" style={`--len:${count}`}>
												<span class="ww-worm" aria-hidden="true">
													<span class="ww-body">
														{#each letters(word) as ch, li (li)}
															<span
																class="ww-seg"
																style={`--c:${WORM_COLORS[li % WORM_COLORS.length]};`}
															>
																{ch}
															</span>
														{/each}
													</span>
													<span class="ww-head">
														<span class="ww-ant a1"></span>
														<span class="ww-ant a2"></span>
														<span class="ww-eye e1"><i></i></span>
														<span class="ww-eye e2"><i></i></span>
														<span class="ww-smile"></span>
														<span class="ww-cheek c1"></span>
														<span class="ww-cheek c2"></span>
													</span>
												</span>
												{#if correct && isLonger}
													<span class="ww-tape" aria-hidden="true" data-ticks={count}>
														{#each letters(word) as _, ti (ti)}
															<i class="ww-tick"></i>
														{/each}
													</span>
												{/if}
											</span>
										</button>
									{/each}
								</div>
							</div>
						</div>
						{#if correct}
							{@render sparks('ww-burst')}
						{/if}
					{/if}
				</div>
			{:else if mechanic === 'B'}
				<!-- ── B — Word-length train ──────────────────────────────────────── -->
				<div
					class="wl-stage wt-stage"
					class:good={correct}
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={done ? String(TOTAL_DEMO_BOARDS) : String(board + 1)}
					data-ask={current.ask}
					data-words={`${current.left} / ${current.right}`}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
				>
					{#if done}
						{@render winPanel(active)}
					{:else}
						<div class="wt-scene" aria-hidden="true">
							<span class="wt-sun"></span>
							<span class="wt-cloud c1"></span>
							<span class="wt-cloud c2"></span>
							<span class="wt-hill h1"></span>
							<span class="wt-hill h2"></span>
							<span class="wt-station">
								<span class="wt-roof"></span>
								<span class="wt-wall"></span>
								<span class="wt-sign">SUNNY STATION</span>
								<span class="wt-clock"><i class="h"></i><i class="m"></i></span>
							</span>
							<span class="wt-platform"></span>
						</div>
						<div
							class="wt-stationmaster"
							class:hop={correct}
							class:oops={wrongActive}
							aria-hidden="true"
						>
							<span class="wt-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
							<span class="wt-cap"></span>
							<span class="wt-flag"><i></i></span>
						</div>
						<div class="wt-yard" style={`--cap:${maxLetters}`}>
							<div class="wt-options" role="group" aria-label={askText}>
								{#each current.options as word (word)}
									{@const count = wordLetters(word)}
									{@const isLonger = word === longer}
									<button
										class="wl-option wt-train"
										class:good={right === word}
										class:wrong={wrong === word}
										class:measure={correct && isLonger}
										type="button"
										data-word={word}
										data-letters={count}
										data-longer={isLonger ? 'true' : 'false'}
										disabled={locked}
										aria-label={wordLabel(word)}
										onclick={() => attempt(word)}
									>
										<span class="wt-frame" style={`--len:${count}`}>
											{#if correct && isLonger}
												<span class="wt-puffs" aria-hidden="true">
													<i class="wt-puff p1"></i><i class="wt-puff p2"></i><i class="wt-puff p3"
													></i>
												</span>
											{/if}
											<span class="wt-body">
												<span class="wt-loco" aria-hidden="true">
													<span class="wt-chimney"></span>
													<span class="wt-cab"><i></i></span>
													<span class="wt-boiler"></span>
													<span class="wt-buffer"></span>
													<span class="wt-wheel w1"></span>
													<span class="wt-wheel w2"></span>
												</span>
												<span class="wt-cars">
													<span class="wt-wagons" aria-hidden="true">
														{#each letters(word) as ch, li (li)}
															<span
																class="wt-wagon"
																style={`--c:${WAGON_COLORS[li % WAGON_COLORS.length]};`}
															>
																<span class="wt-window">{ch}</span>
																<i class="wt-wheel"></i>
															</span>
														{/each}
													</span>
													{#if correct && isLonger}
														<span class="wt-ruler" aria-hidden="true" data-ticks={count}>
															{#each letters(word) as _, ti (ti)}
																<i class="wt-mark"></i>
															{/each}
														</span>
													{/if}
												</span>
											</span>
											<span class="wt-rail" aria-hidden="true"></span>
										</span>
									</button>
								{/each}
							</div>
						</div>
						{#if correct}
							{@render sparks('wt-burst')}
						{/if}
					{/if}
				</div>
			{:else}
				<!-- ── C — Measuring bench ─────────────────────────────────────────── -->
				<div
					class="wl-stage mb-stage"
					class:good={correct}
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={done ? String(TOTAL_DEMO_BOARDS) : String(board + 1)}
					data-ask={current.ask}
					data-words={`${current.left} / ${current.right}`}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
				>
					{#if done}
						{@render winPanel(active)}
					{:else}
						<div class="mb-scene" aria-hidden="true">
							<span class="mb-wall"></span>
							<span class="mb-pegboard"></span>
							<span class="mb-wall-ruler"></span>
							<span class="mb-saw"><i></i></span>
							<span class="mb-hammer"></span>
							<span class="mb-shelf">
								<i class="mb-paint p1"></i><i class="mb-paint p2"></i><i class="mb-paint p3"></i><i
									class="mb-paint p4"
								></i>
							</span>
							<span class="mb-coil"></span>
							<span class="mb-bench-top"></span>
						</div>
						<div class="mb-bench">
							<div class="mb-top">
								<div
									class="mb-bunny"
									class:hop={correct}
									class:oops={wrongActive}
									aria-hidden="true"
								>
									<span class="mb-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
									<span class="mb-cap"></span>
								</div>
							</div>
							<div class="mb-rack" style={`--cap:${maxLetters}`}>
								<div class="mb-planks" role="group" aria-label={askText}>
									{#each current.options as word (word)}
										{@const count = wordLetters(word)}
										{@const isLonger = word === longer}
										<button
											class="wl-option mb-plank"
											class:good={right === word}
											class:wrong={wrong === word}
											class:measure={correct && isLonger}
											type="button"
											data-word={word}
											data-letters={count}
											data-longer={isLonger ? 'true' : 'false'}
											disabled={locked}
											aria-label={wordLabel(word)}
											onclick={() => attempt(word)}
										>
											<span class="mb-face" style={`--len:${count}`}>
												<span class="mb-letters" aria-hidden="true">
													{#each letters(word) as ch, li (li)}
														<span class="mb-letter">{ch}</span>
													{/each}
												</span>
												{#if correct && isLonger}
													<span class="mb-tape" aria-hidden="true" data-ticks={count}>
														{#each letters(word) as _, ti (ti)}
															<i class="mb-tick"></i>
														{/each}
													</span>
												{/if}
											</span>
											<span class="mb-nail n1" aria-hidden="true"></span>
											<span class="mb-nail n2" aria-hidden="true"></span>
										</button>
									{/each}
								</div>
							</div>
						</div>
						{#if correct}
							{@render sparks('mb-burst')}
						{/if}
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback wl-feedback"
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
					<dt>Equation</dt>
					<dd data-state="equation">{statePanel.equation}</dd>
				</div>
				<div>
					<dt data-state="progress-label">Measured</dt>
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

	<section class="proto-tray" aria-label="Shared fruit stickers reused in Short or long word">
		<h2>
			Shared fruit stickers reused
			<small>
				10 approved realistic <code>fruit.*</code> stickers for the win frame + tray — no new art
				keys in this mechanics round; bunny and win art reuse <code>BunnyFace</code> and
				<code>FruitArt</code>, and every worm, train, plank and scene prop is pure CSS/HTML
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
	<div class="proto-switcher" role="group" aria-label="Prototype mechanic switcher">
		<button
			class="proto-switcher-arrow"
			type="button"
			aria-label="Previous mechanic"
			onclick={() => cycleVariant(-1)}
		>
			←
		</button>
		<span class="proto-switcher-label">
			<strong>{mechanic}</strong> · {active.label}
		</span>
		<button
			class="proto-switcher-arrow"
			type="button"
			aria-label="Next mechanic"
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
		padding: 0.8rem 0.9rem 4.6rem;
	}

	.proto-shell > .btn.back-link {
		margin-bottom: 0.2rem;
	}

	.proto-banner {
		margin: 0.6rem 0 0.85rem;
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

	.proto-banner strong {
		color: var(--ink);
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
			background-color 140ms ease,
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
		padding: 1.05rem 1.15rem 0.85rem;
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

	.wl-prompt {
		margin: 0.1rem 0 0.25rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 900;
		line-height: 1.18;
		letter-spacing: 0.01em;
		color: #5a3a1e;
	}

	.wl-hint {
		display: flex;
		align-items: center;
		justify-content: center;
		width: fit-content;
		max-width: 100%;
		margin: 0 auto 0.4rem;
		padding: 0.24rem 0.8rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a5f56;
		font-size: 0.82rem;
		font-weight: 700;
		text-align: center;
	}

	.wl-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.1rem auto 0.55rem;
		padding: 0.26rem 0.55rem;
		border-radius: 0.7rem;
		background: #f3dfbf;
		border: 1.5px dashed #d9b27c;
	}

	.wl-pip {
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		background-color: #fffaf0;
		clip-path: polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%);
		transition: background-color 180ms ease;
	}

	.wl-pip.full {
		background-color: #ffd66e;
	}

	.feedback.wl-feedback {
		min-height: 1.9rem;
		margin: 0.45rem 0 0.05rem;
		text-align: center;
		font-size: 1.35rem;
		font-weight: 800;
		color: transparent;
		transition: color 160ms ease;
	}

	.feedback.wl-feedback.good {
		color: #3f8f42;
	}

	.feedback.wl-feedback.retry {
		color: #d9534f;
	}

	/* ── Shared stage + options + sparks ──────────────────────────────────── */
	.wl-stage {
		position: relative;
		overflow: clip;
		border-radius: 1.3rem;
		isolation: isolate;
	}

	.wl-stage[data-phase='done'] {
		min-height: 0;
		padding: 0.3rem;
		background: transparent !important;
		border-color: transparent !important;
		box-shadow: none !important;
		overflow: visible;
	}

	.wl-option {
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		cursor: pointer;
		font: inherit;
		transition:
			transform 140ms ease,
			background-color 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.wl-option:disabled {
		cursor: default;
	}

	.wl-burst {
		position: absolute;
		left: 50%;
		top: 58%;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 9;
	}

	.wl-burst.wt-burst {
		top: 56%;
	}

	.wl-burst.mb-burst {
		top: 54%;
	}

	.wl-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.68rem;
		height: 0.68rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff6c9, #f5a623 62%, #d98a1f);
		box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.55);
		animation: wl-spark-fly 0.72s ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	@keyframes wl-spark-fly {
		0% {
			transform: translate(0, 0) scale(0.3) rotate(0deg);
			opacity: 0;
		}
		20% {
			opacity: 1;
		}
		100% {
			transform: translate(var(--dx), var(--dy)) scale(1) rotate(var(--rot));
			opacity: 0;
		}
	}

	@keyframes wl-good-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.045) translateY(-0.14rem);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes wl-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		18% {
			transform: translateX(-0.36rem) rotate(-2.6deg);
		}
		40% {
			transform: translateX(0.32rem) rotate(2.6deg);
		}
		64% {
			transform: translateX(-0.2rem) rotate(-1.6deg);
		}
		82% {
			transform: translateX(0.12rem) rotate(1deg);
		}
	}

	@keyframes wl-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.06, 0.96) rotate(-3deg);
		}
		68% {
			transform: translateY(0.05rem) scale(0.98, 1.02);
		}
	}

	@keyframes wl-oops {
		0%,
		100% {
			transform: rotate(0);
		}
		25% {
			transform: rotate(-7deg) translateY(0.08rem);
		}
		55% {
			transform: rotate(6deg);
		}
		80% {
			transform: rotate(-3deg);
		}
	}

	.ww-bunny.hop,
	.wt-stationmaster.hop,
	.mb-bunny.hop {
		animation: wl-hop 0.6s ease;
	}

	.ww-bunny.oops,
	.wt-stationmaster.oops,
	.mb-bunny.oops {
		animation: wl-oops 0.5s ease;
	}

	/* ══ A — Word worms ═══════════════════════════════════════════════════ */
	.ww-stage {
		padding: 0.55rem;
		border: 2px solid #cfe7c0;
		background: linear-gradient(
			180deg,
			#b5e3ff 0%,
			#d6f0ff 40%,
			#eef9e2 58%,
			#c3e79b 74%,
			#9fd37a 100%
		);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.65);
	}

	.ww-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
		overflow: hidden;
		z-index: 0;
	}

	.ww-sun {
		position: absolute;
		top: 0.8rem;
		left: 0.95rem;
		width: clamp(2.5rem, 6.5vw, 3.4rem);
		height: clamp(2.5rem, 6.5vw, 3.4rem);
		border-radius: 50%;
		background: radial-gradient(circle at 40% 36%, #fff5c8, #ffd772 58%, #f6b94a 100%);
		box-shadow:
			0 0 0 0.45rem rgba(255, 224, 138, 0.36),
			0 0 1.5rem rgba(255, 200, 90, 0.6);
		animation: ww-sun-glow 4.5s ease-in-out infinite alternate;
	}

	@keyframes ww-sun-glow {
		from {
			box-shadow:
				0 0 0 0.36rem rgba(255, 224, 138, 0.32),
				0 0 1.1rem rgba(255, 200, 90, 0.5);
		}
		to {
			box-shadow:
				0 0 0 0.62rem rgba(255, 224, 138, 0.26),
				0 0 2.1rem rgba(255, 200, 90, 0.82);
		}
	}

	.ww-cloud {
		position: absolute;
		width: 4.4rem;
		height: 1.5rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		animation: ww-cloud-drift 7s ease-in-out infinite alternate;
	}

	.ww-cloud::before,
	.ww-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.ww-cloud::before {
		left: 18%;
		top: -58%;
		width: 46%;
		height: 130%;
	}

	.ww-cloud::after {
		right: 14%;
		top: -38%;
		width: 38%;
		height: 104%;
	}

	.ww-cloud.c1 {
		top: 12%;
		left: 27%;
	}

	.ww-cloud.c2 {
		top: 7%;
		right: 24%;
		width: 3.6rem;
		height: 1.25rem;
		animation-duration: 9s;
		animation-delay: -2.5s;
	}

	@keyframes ww-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	.ww-hill {
		position: absolute;
		bottom: 1.4rem;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.ww-hill.h1 {
		left: -12%;
		width: 66%;
		height: 31%;
		background: linear-gradient(180deg, #a9dc86, #8ccb68);
	}

	.ww-hill.h2 {
		right: -16%;
		width: 62%;
		height: 25%;
		background: linear-gradient(180deg, #b5e390, #93cf70);
	}

	.ww-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 20%;
		background:
			repeating-linear-gradient(
				100deg,
				transparent 0 0.55rem,
				rgba(255, 255, 255, 0.14) 0.55rem 0.62rem
			),
			linear-gradient(180deg, #9bd877 0%, #7cc45c 45%, #63ad49 100%);
		border-top: 2px solid rgba(255, 255, 255, 0.4);
	}

	.ww-flower {
		position: absolute;
		bottom: 0.2rem;
		width: 1.6rem;
		height: 2rem;
		transform-origin: bottom center;
		animation: ww-flower-sway 3.4s ease-in-out infinite alternate;
	}

	.ww-flower::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 2px;
		height: 72%;
		background: #4e9a3c;
		transform: translateX(-50%);
	}

	.ww-flower i {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		transform: translateX(-50%);
		background: #ffd45e;
		box-shadow:
			0 0 0 0.2rem var(--petal, #ffb3c1),
			0 0 0 0.26rem rgba(255, 255, 255, 0.4);
	}

	.ww-flower.f1 {
		--petal: #ffb3c1;
		left: 8%;
	}

	.ww-flower.f2 {
		--petal: #ffffff;
		left: 31%;
		bottom: 0.2rem;
		transform: scale(0.86);
		animation-delay: -1.2s;
	}

	.ww-flower.f3 {
		--petal: #c9b6f2;
		left: 55%;
		bottom: 0.4rem;
		animation-delay: -0.6s;
	}

	.ww-flower.f4 {
		--petal: #ffd08a;
		left: 74%;
		bottom: 0.2rem;
		transform: scale(0.82);
		animation-delay: -2s;
	}

	.ww-flower.f5 {
		--petal: #ff9d8f;
		left: 91%;
		bottom: 0.45rem;
		animation-delay: -1.6s;
	}

	@keyframes ww-flower-sway {
		from {
			rotate: -4deg;
		}
		to {
			rotate: 4deg;
		}
	}

	.ww-butterfly {
		position: absolute;
		width: 1.1rem;
		height: 0.95rem;
		animation: ww-butterfly-flutter 3.6s ease-in-out infinite;
	}

	.ww-butterfly.b1 {
		top: 15%;
		left: 43%;
	}

	.ww-butterfly.b2 {
		top: 11%;
		left: 61%;
		animation-delay: -1.4s;
	}

	.ww-butterfly.b3 {
		top: 19%;
		left: 19%;
		animation-delay: -2.4s;
	}

	.ww-butterfly i {
		position: absolute;
		top: 0;
		width: 52%;
		height: 100%;
		border-radius: 60% 40% 50% 50%;
		background: radial-gradient(circle at 40% 40%, #ffe08a, #f5a623 75%);
		border: 1.5px solid #b9791c;
		animation: ww-wing-flap 0.34s ease-in-out infinite alternate;
	}

	.ww-butterfly i.w1 {
		left: 0;
		transform-origin: right center;
	}

	.ww-butterfly i.w2 {
		right: 0;
		transform-origin: left center;
		border-radius: 40% 60% 50% 50%;
	}

	.ww-butterfly.b2 i {
		background: radial-gradient(circle at 40% 40%, #d8efff, #6fb7e8 75%);
		border-color: #3f86b8;
	}

	.ww-butterfly.b3 i {
		background: radial-gradient(circle at 40% 40%, #ffd9e2, #f490aa 75%);
		border-color: #c96884;
	}

	@keyframes ww-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-5deg);
		}
		50% {
			transform: translate(0.65rem, -0.5rem) rotate(5deg);
		}
	}

	@keyframes ww-wing-flap {
		from {
			scale: 1 1;
		}
		to {
			scale: 1 0.5;
		}
	}

	.ww-garden {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		padding: 0.3rem 0.4rem 1.45rem;
	}

	.ww-sky-row {
		display: flex;
		justify-content: flex-end;
		align-items: flex-start;
		height: clamp(2.5rem, 7vw, 3.9rem);
	}

	.ww-bunny {
		width: clamp(2.8rem, 7.5vw, 4.1rem);
		height: clamp(2.8rem, 7.5vw, 4.1rem);
		transform-origin: center bottom;
	}

	.ww-bunny-art,
	.wt-bunny-art,
	.mb-bunny-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ww-bunny-art :global(svg),
	.wt-bunny-art :global(svg),
	.mb-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ww-lane {
		container-type: inline-size;
		width: 100%;
	}

	.ww-options {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.5rem;
	}

	.ww-opt {
		--head: clamp(2.2rem, 9.5cqw, 3.35rem);
		--seg: min(3.1rem, calc((100cqw - var(--head) - 1.25rem) / var(--cap)));
		position: relative;
		display: inline-flex;
		align-items: center;
		max-width: 100%;
		padding: 0.28rem 0.42rem 0.32rem;
		border-radius: 1.05rem;
		border: 2px solid rgba(255, 255, 255, 0.9);
		background: rgba(255, 253, 247, 0.88);
		box-shadow:
			0 0.22rem 0 rgba(95, 140, 70, 0.3),
			0 0.32rem 0.7rem rgba(60, 110, 50, 0.16);
	}

	.ww-track {
		position: relative;
		display: flex;
		flex-direction: column;
		padding-bottom: 1.05rem;
	}

	.ww-worm {
		display: flex;
		align-items: center;
	}

	.ww-body {
		display: flex;
		align-items: center;
	}

	.ww-seg {
		display: grid;
		place-items: center;
		width: var(--seg);
		height: clamp(2.25rem, calc(var(--seg) * 1.02), 3.3rem);
		background-color: var(--c);
		background-image: linear-gradient(180deg, rgba(255, 255, 255, 0.36), rgba(0, 0, 0, 0.1));
		border-right: 2px solid rgba(255, 255, 255, 0.52);
		color: #ffffff;
		font-weight: 900;
		font-size: clamp(0.98rem, calc(var(--seg) * 0.64), 1.75rem);
		line-height: 1;
		text-shadow: 0 2px 0 rgba(40, 90, 30, 0.35);
	}

	.ww-seg:first-child {
		border-radius: 999px 0 0 999px;
	}

	.ww-head {
		position: relative;
		flex: none;
		width: var(--head);
		height: clamp(2.85rem, calc(var(--seg) * 1.32), 4.15rem);
		margin-left: -0.35rem;
		border-radius: 46% 54% 52% 48% / 48% 50% 50% 52%;
		background: radial-gradient(circle at 36% 30%, #bfe897, #7fc95b 62%, #5ba342 100%);
		box-shadow: inset 0 -3px 0 rgba(40, 90, 30, 0.2);
		z-index: 2;
	}

	.ww-eye {
		position: absolute;
		top: 28%;
		width: 28%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: #ffffff;
		border: 1.5px solid #3f6b2c;
		display: grid;
		place-items: center;
	}

	.ww-eye.e1 {
		left: 15%;
	}

	.ww-eye.e2 {
		right: 10%;
	}

	.ww-eye i {
		width: 48%;
		height: 48%;
		border-radius: 50%;
		background: #3a2a22;
		transform: translate(14%, 8%);
		box-shadow: 0.12rem -0.1rem 0 -0.02rem #ffffff;
	}

	.ww-smile {
		position: absolute;
		left: 34%;
		top: 62%;
		width: 38%;
		height: 17%;
		border-bottom: 2.5px solid #3a5a26;
		border-radius: 0 0 999px 999px;
	}

	.ww-cheek {
		position: absolute;
		top: 58%;
		width: 16%;
		height: 11%;
		border-radius: 50%;
		background: rgba(255, 150, 150, 0.65);
	}

	.ww-cheek.c1 {
		left: 8%;
	}

	.ww-cheek.c2 {
		right: 6%;
	}

	.ww-ant {
		position: absolute;
		top: -0.42rem;
		width: 2px;
		height: 0.62rem;
		border-radius: 999px;
		background: #5ba342;
		transform-origin: bottom center;
	}

	.ww-ant::after {
		content: '';
		position: absolute;
		top: -0.16rem;
		left: 50%;
		width: 0.28rem;
		height: 0.28rem;
		border-radius: 50%;
		background: #f5a623;
		transform: translateX(-50%);
	}

	.ww-ant.a1 {
		left: 34%;
		rotate: -20deg;
	}

	.ww-ant.a2 {
		left: 62%;
		rotate: 16deg;
	}

	.ww-tape {
		position: absolute;
		left: 0;
		bottom: 0;
		width: calc(var(--seg) * var(--len));
		height: 0.92rem;
		display: flex;
		border-radius: 0.32rem;
		border: 1.5px solid #c98822;
		background: linear-gradient(180deg, #ffe08a 0%, #ffd061 55%, #f7b93e 100%);
		box-shadow:
			0 0.16rem 0 #c98822,
			0 0.26rem 0.5rem rgba(150, 100, 20, 0.25);
		overflow: hidden;
		transform-origin: left center;
		animation: ww-tape-roll 0.55s ease-out both;
	}

	.ww-tick,
	.wt-mark,
	.mb-tick {
		flex: 1;
		border-right: 2px solid #a86a1e;
	}

	.ww-tick:last-child,
	.wt-mark:last-child,
	.mb-tick:last-child {
		border-right: none;
	}

	@keyframes ww-tape-roll {
		from {
			transform: scaleX(0.05);
			opacity: 0.4;
		}
		to {
			transform: scaleX(1);
			opacity: 1;
		}
	}

	.ww-opt.good {
		border-color: #5fae62;
		background: #e6f7df;
		box-shadow:
			0 0 0 3px #ffd66e,
			0 0.4rem 1rem rgba(245, 166, 35, 0.45);
		animation: wl-good-pop 0.5s ease;
	}

	.ww-opt.measure {
		box-shadow:
			0 0 0 3px #f5a623,
			0 0 1.2rem rgba(245, 166, 35, 0.6);
		animation: ww-measure 0.7s ease;
	}

	.ww-opt.good.measure {
		animation: ww-measure 0.7s ease;
	}

	.ww-opt.wrong {
		border-color: #e4574f;
		background: #fde8e6;
		box-shadow: 0 0.22rem 0 #c9463f;
		animation: wl-wobble 0.45s ease;
	}

	@keyframes ww-measure {
		0%,
		100% {
			transform: translateY(0) rotate(0) scale(1, 1);
		}
		22% {
			transform: translateY(-0.2rem) rotate(-1.4deg) scale(1.045, 0.962);
		}
		46% {
			transform: translateY(-0.06rem) rotate(1.2deg) scale(1.02, 0.985);
		}
		70% {
			transform: translateY(-0.1rem) rotate(-0.6deg) scale(1.015, 0.99);
		}
	}

	/* ══ B — Word-length train ════════════════════════════════════════════ */
	.wt-stage {
		padding: 0.55rem;
		border: 2px solid #c7e0ef;
		background: linear-gradient(
			180deg,
			#b3e2ff 0%,
			#d9f1ff 40%,
			#eff9ee 54%,
			#f6e7c8 70%,
			#ecd2a4 100%
		);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.65);
	}

	.wt-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
		overflow: hidden;
		z-index: 0;
	}

	.wt-sun {
		position: absolute;
		top: 0.75rem;
		right: 27%;
		width: clamp(2.3rem, 6vw, 3.1rem);
		height: clamp(2.3rem, 6vw, 3.1rem);
		border-radius: 50%;
		background: radial-gradient(circle at 40% 36%, #fff5c8, #ffd772 58%, #f6b94a 100%);
		box-shadow:
			0 0 0 0.4rem rgba(255, 224, 138, 0.34),
			0 0 1.4rem rgba(255, 200, 90, 0.58);
		animation: wt-sun-glow 4.2s ease-in-out infinite alternate;
	}

	@keyframes wt-sun-glow {
		from {
			box-shadow:
				0 0 0 0.32rem rgba(255, 224, 138, 0.3),
				0 0 1rem rgba(255, 200, 90, 0.48);
		}
		to {
			box-shadow:
				0 0 0 0.56rem rgba(255, 224, 138, 0.24),
				0 0 1.9rem rgba(255, 200, 90, 0.8);
		}
	}

	.wt-cloud {
		position: absolute;
		width: 3.9rem;
		height: 1.3rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		animation: wt-cloud-drift 8s ease-in-out infinite alternate;
	}

	.wt-cloud::before,
	.wt-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.wt-cloud::before {
		left: 20%;
		top: -58%;
		width: 44%;
		height: 130%;
	}

	.wt-cloud::after {
		right: 16%;
		top: -36%;
		width: 36%;
		height: 104%;
	}

	.wt-cloud.c1 {
		top: 8%;
		left: 36%;
	}

	.wt-cloud.c2 {
		top: 23%;
		right: 33%;
		width: 3.1rem;
		height: 1.05rem;
		animation-duration: 10s;
		animation-delay: -3s;
	}

	@keyframes wt-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.85rem);
		}
	}

	.wt-hill {
		position: absolute;
		bottom: 30%;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.wt-hill.h1 {
		right: -8%;
		width: 54%;
		height: 24%;
		background: linear-gradient(180deg, #b2e08e, #94d070);
	}

	.wt-hill.h2 {
		right: 24%;
		width: 36%;
		height: 17%;
		background: linear-gradient(180deg, #c1e7a2, #a3d883);
	}

	.wt-station {
		position: absolute;
		top: 0.65rem;
		left: 0.95rem;
		width: clamp(6.8rem, 22vw, 9.8rem);
		height: clamp(3.7rem, 10.5vw, 5.3rem);
	}

	.wt-roof {
		position: absolute;
		top: 0;
		left: -5%;
		right: -5%;
		height: 44%;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.52rem, #f28a7c 0.52rem 1.04rem);
		clip-path: polygon(10% 100%, 22% 0, 78% 0, 90% 100%);
		border-radius: 0.3rem 0.3rem 0 0;
	}

	.wt-wall {
		position: absolute;
		left: 4%;
		right: 4%;
		top: 42%;
		bottom: 0;
		background: linear-gradient(180deg, #fff7e6, #f1dfbd);
		border: 2px solid #d8b98a;
		border-radius: 0.35rem;
		box-shadow: 0 0.2rem 0 rgba(150, 110, 60, 0.28);
	}

	.wt-sign {
		position: absolute;
		left: 9%;
		right: 9%;
		top: 57%;
		padding: 0.06rem 0.15rem;
		text-align: center;
		background: linear-gradient(180deg, #ffe9a8, #ffd66e);
		border: 1.5px solid #b98446;
		border-radius: 0.25rem;
		color: #6b4316;
		font-size: clamp(0.38rem, 1.25vw, 0.54rem);
		font-weight: 900;
		letter-spacing: 0.06em;
		line-height: 1.25;
		white-space: nowrap;
	}

	.wt-clock {
		position: absolute;
		top: 2%;
		left: 50%;
		width: 22%;
		aspect-ratio: 1;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #fffdf7;
		border: 2.5px solid #8a5a3b;
		box-shadow: 0 0.12rem 0 rgba(90, 55, 20, 0.3);
		z-index: 2;
	}

	.wt-clock i {
		position: absolute;
		left: 50%;
		bottom: 50%;
		width: 2px;
		height: 32%;
		background: #4a2c2a;
		border-radius: 999px;
		transform-origin: bottom center;
	}

	.wt-clock i.h {
		transform: translateX(-50%) rotate(-52deg);
	}

	.wt-clock i.m {
		height: 40%;
		transform: translateX(-50%) rotate(48deg);
	}

	.wt-platform {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 20%;
		background:
			repeating-linear-gradient(90deg, transparent 0 2.6rem, rgba(120, 80, 40, 0.16) 2.6rem 2.7rem),
			linear-gradient(180deg, #f2dcb1 0%, #e7cc9b 100%);
		border-top: 3px solid #fff2da;
	}

	.wt-platform::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0.28rem;
		height: 0.2rem;
		background: repeating-linear-gradient(90deg, #ffd45e 0 0.9rem, transparent 0.9rem 1.35rem);
		opacity: 0.9;
	}

	.wt-stationmaster {
		position: absolute;
		top: clamp(0.45rem, 2vw, 0.75rem);
		right: clamp(0.65rem, 2.4vw, 1rem);
		width: clamp(2.9rem, 7.8vw, 4.1rem);
		height: clamp(2.9rem, 7.8vw, 4.1rem);
		z-index: 4;
		transform-origin: center bottom;
	}

	.wt-cap {
		position: absolute;
		top: 7%;
		left: 50%;
		width: 46%;
		height: 20%;
		transform: translateX(-50%);
		border-radius: 999px 999px 0.24rem 0.24rem;
		background: linear-gradient(180deg, #4f84b8, #34618f);
		border: 1.5px solid #2a4f75;
		z-index: 2;
	}

	.wt-cap::before {
		content: '';
		position: absolute;
		left: 18%;
		right: 18%;
		bottom: 16%;
		height: 32%;
		border-radius: 999px;
		background: #ffd66e;
	}

	.wt-cap::after {
		content: '';
		position: absolute;
		left: 42%;
		bottom: -34%;
		width: 70%;
		height: 40%;
		border-radius: 999px;
		background: #2a4f75;
	}

	.wt-flag {
		position: absolute;
		right: -11%;
		bottom: 6%;
		width: 2.5px;
		height: 58%;
		background: #8a5a3b;
		border-radius: 999px;
		transform-origin: bottom center;
		rotate: 10deg;
		z-index: 1;
	}

	.wt-flag i {
		position: absolute;
		right: 2px;
		top: 0;
		width: 1.05rem;
		height: 0.66rem;
		background: linear-gradient(135deg, #f0786c, #e4574f);
		border-radius: 0.2rem 0 0 0.2rem;
		clip-path: polygon(100% 0, 0 50%, 100% 100%);
		animation: wt-flag-wave 1.8s ease-in-out infinite alternate;
		transform-origin: right center;
		z-index: 1;
	}

	@keyframes wt-flag-wave {
		from {
			transform: skewY(-6deg) scaleX(0.9);
		}
		to {
			transform: skewY(8deg) scaleX(1.06);
		}
	}

	.wt-yard {
		position: relative;
		z-index: 2;
		container-type: inline-size;
		width: 100%;
		padding: clamp(4.4rem, 13vw, 5.9rem) 0.35rem 0.3rem;
	}

	.wt-options {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.55rem;
	}

	.wt-train {
		--loco: clamp(2.2rem, 11cqw, 3.4rem);
		--wagon: min(2.9rem, calc((100cqw - var(--loco) - 1.3rem) / var(--cap)));
		position: relative;
		display: inline-flex;
		align-items: flex-end;
		max-width: 100%;
		padding: 0.4rem 0.48rem 0.3rem;
		border-radius: 1rem;
		border: 2px solid rgba(255, 255, 255, 0.86);
		background: rgba(255, 253, 247, 0.72);
		box-shadow:
			0 0.22rem 0 rgba(150, 110, 60, 0.26),
			0 0.32rem 0.7rem rgba(120, 80, 30, 0.15);
	}

	.wt-frame {
		position: relative;
		display: flex;
		flex-direction: column;
		padding-bottom: 0.44rem;
	}

	.wt-body {
		display: flex;
		align-items: flex-end;
	}

	.wt-loco {
		position: relative;
		flex: none;
		width: var(--loco);
		height: clamp(2.2rem, 9cqw, 3.2rem);
		margin-right: 0.18rem;
	}

	.wt-cab {
		position: absolute;
		left: 0;
		bottom: 0.44rem;
		width: 46%;
		height: 80%;
		background: linear-gradient(180deg, #f0786c, #d9534f);
		border: 1.5px solid #a83a34;
		border-radius: 0.28rem 0.42rem 0 0;
	}

	.wt-cab i {
		position: absolute;
		left: 20%;
		top: 18%;
		width: 58%;
		height: 44%;
		border-radius: 0.18rem;
		background: linear-gradient(180deg, #d8f1ff, #9bd3f2);
		border: 1.5px solid #8a5a3b;
	}

	.wt-boiler {
		position: absolute;
		left: 42%;
		bottom: 0.44rem;
		width: 58%;
		height: 52%;
		background: linear-gradient(180deg, #f5a623, #e48f1c);
		border: 1.5px solid #a86a1e;
		border-radius: 0.2rem 0.6rem 0.6rem 0.2rem;
	}

	.wt-chimney {
		position: absolute;
		left: 58%;
		bottom: 48%;
		width: 15%;
		height: 34%;
		background: linear-gradient(180deg, #4f84b8, #34618f);
		border-radius: 0.16rem 0.16rem 0 0;
		z-index: 1;
	}

	.wt-chimney::before {
		content: '';
		position: absolute;
		left: -22%;
		top: -16%;
		width: 144%;
		height: 30%;
		border-radius: 0.14rem;
		background: #2a4f75;
	}

	.wt-buffer {
		position: absolute;
		right: -0.12rem;
		bottom: 0.72rem;
		width: 0.2rem;
		height: 0.32rem;
		border-radius: 0.1rem;
		background: #f5c04a;
		border: 1px solid #a86a1e;
	}

	.wt-wheel {
		position: absolute;
		bottom: 0;
		width: clamp(0.72rem, 2.9cqw, 0.95rem);
		aspect-ratio: 1;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd66e 0 30%, #4a3a30 33% 100%);
		border: 2px solid #33261f;
		z-index: 2;
	}

	.wt-loco .wt-wheel.w1 {
		left: 12%;
	}

	.wt-loco .wt-wheel.w2 {
		right: 6%;
		width: clamp(0.62rem, 2.5cqw, 0.82rem);
	}

	.wt-cars {
		position: relative;
		display: flex;
		flex-direction: column;
		padding-bottom: 1.02rem;
	}

	.wt-wagons {
		display: flex;
		align-items: flex-end;
	}

	.wt-wagon {
		position: relative;
		width: var(--wagon);
		height: clamp(2.15rem, 8.4cqw, 3rem);
		display: flex;
		align-items: flex-start;
		justify-content: center;
		padding-top: 0.2rem;
		background-color: var(--c);
		background-image: linear-gradient(180deg, rgba(255, 255, 255, 0.38), rgba(0, 0, 0, 0.08));
		border: 1.5px solid rgba(90, 50, 20, 0.3);
		border-radius: 0.28rem;
	}

	.wt-window {
		display: grid;
		place-items: center;
		width: 82%;
		height: 56%;
		border-radius: 0.22rem;
		background: #fffaf0;
		border: 1.5px solid rgba(90, 50, 20, 0.36);
		color: #4a2c2a;
		font-weight: 900;
		font-size: clamp(0.9rem, calc(var(--wagon) * 0.62), 1.5rem);
		line-height: 1;
	}

	.wt-wagon .wt-wheel {
		left: 50%;
		bottom: -0.36rem;
		width: clamp(0.56rem, 2.4cqw, 0.76rem);
		transform: translateX(-50%);
	}

	.wt-ruler {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 0.68rem;
		display: flex;
		border-radius: 0.28rem;
		border: 1.5px solid #c98822;
		background: linear-gradient(180deg, #ffe08a 0%, #ffd061 55%, #f7b93e 100%);
		box-shadow: 0 0.15rem 0 #c98822;
		overflow: hidden;
		transform-origin: left center;
		animation: wt-ruler-stretch 0.55s ease-out both;
	}

	@keyframes wt-ruler-stretch {
		from {
			transform: scaleX(0.05);
			opacity: 0.4;
		}
		to {
			transform: scaleX(1);
			opacity: 1;
		}
	}

	.wt-rail {
		position: absolute;
		left: -0.1rem;
		right: -0.1rem;
		bottom: 0;
		height: 0.44rem;
		border-radius: 0.15rem;
		background:
			linear-gradient(180deg, transparent 0 30%, #8d6b49 30% 55%, transparent 55%),
			repeating-linear-gradient(90deg, #a9835c 0 0.3rem, transparent 0.3rem 0.55rem);
		opacity: 0.86;
	}

	.wt-puffs {
		position: absolute;
		left: calc(var(--loco) * 0.6);
		top: 0.02rem;
		width: 0;
		height: 0;
		z-index: 5;
		pointer-events: none;
	}

	.wt-puff {
		position: absolute;
		left: 0;
		bottom: 0;
		width: 0.76rem;
		height: 0.76rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #ffffff, #e3edf4 62%, #bccdd9);
		border: 1.5px solid rgba(255, 255, 255, 0.9);
		box-shadow: 0 1px 4px rgba(70, 105, 130, 0.3);
		opacity: 0;
		animation: wt-puff-rise 1s ease-out both;
	}

	.wt-puff.p1 {
		--px: -0.85rem;
	}

	.wt-puff.p2 {
		--px: 0.55rem;
		width: 0.95rem;
		height: 0.95rem;
		animation-delay: 0.12s;
	}

	.wt-puff.p3 {
		--px: 1.75rem;
		width: 0.82rem;
		height: 0.82rem;
		animation-delay: 0.24s;
	}

	@keyframes wt-puff-rise {
		0% {
			transform: translate(0, 0.3rem) scale(0.45);
			opacity: 0;
		}
		16% {
			opacity: 1;
		}
		65% {
			opacity: 0.9;
		}
		100% {
			transform: translate(var(--px, 1rem), -3rem) scale(1.45);
			opacity: 0;
		}
	}

	.wt-train.good {
		border-color: #5fae62;
		background: #e6f7df;
		box-shadow:
			0 0 0 3px #ffd66e,
			0 0.4rem 1rem rgba(245, 166, 35, 0.45);
		animation: wl-good-pop 0.5s ease;
	}

	.wt-train.measure {
		border-color: #5fae62;
		background: #e9f9e2;
		box-shadow:
			0 0 0 3px #6fbf73,
			0 0 1.35rem rgba(111, 191, 115, 0.75);
		animation: wt-chug 0.7s ease;
	}

	.wt-train.good.measure {
		animation: wt-chug 0.7s ease;
	}

	.wt-train.wrong {
		border-color: #e4574f;
		background: #fde8e6;
		box-shadow: 0 0.22rem 0 #c9463f;
		animation: wl-wobble 0.45s ease;
	}

	@keyframes wt-chug {
		0%,
		100% {
			transform: translate(0, 0) rotate(0);
		}
		18% {
			transform: translate(-0.16rem, -0.1rem) rotate(-0.8deg);
		}
		36% {
			transform: translate(0.2rem, 0) rotate(0.7deg);
		}
		58% {
			transform: translate(-0.1rem, 0.04rem) rotate(-0.4deg);
		}
		78% {
			transform: translate(0.08rem, 0) rotate(0.2deg);
		}
	}

	/* ══ C — Measuring bench ══════════════════════════════════════════════ */
	.mb-stage {
		padding: 0.55rem;
		border: 2px solid #e6cda6;
		background: linear-gradient(180deg, #fff2dd 0%, #fbe6c8 55%, #f1d3a7 100%);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.65);
	}

	.mb-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
		overflow: hidden;
		z-index: 0;
	}

	.mb-wall {
		position: absolute;
		inset: 0;
		background:
			repeating-linear-gradient(90deg, rgba(185, 132, 70, 0.1) 0 2px, transparent 2px 3.6rem),
			linear-gradient(180deg, #fff4e2 0%, #fbe7cb 60%, #f3d7ae 100%);
	}

	.mb-pegboard {
		position: absolute;
		top: 0.7rem;
		left: 0.8rem;
		width: 46%;
		height: 42%;
		border-radius: 0.6rem;
		border: 2px solid #dcbf92;
		background:
			radial-gradient(circle, rgba(150, 100, 50, 0.34) 0 1.2px, transparent 1.7px) 0 0 / 0.8rem
				0.8rem,
			linear-gradient(180deg, #ffedcf, #f7dfb8);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.6);
	}

	.mb-wall-ruler {
		position: absolute;
		top: 0.7rem;
		right: 0.9rem;
		bottom: 24%;
		width: clamp(0.95rem, 2.2vw, 1.3rem);
		border-radius: 0.35rem;
		border: 2px solid #c98822;
		background: linear-gradient(180deg, #ffe08a, #f5bf55);
		box-shadow: 0 0.18rem 0 #b57c22;
		overflow: hidden;
	}

	.mb-wall-ruler::before {
		content: '';
		position: absolute;
		top: 0.2rem;
		bottom: 0.2rem;
		right: 0;
		width: 58%;
		background: repeating-linear-gradient(180deg, #a86a1e 0 2px, transparent 2px 0.62rem);
	}

	.mb-saw {
		position: absolute;
		top: 24%;
		left: 1.6rem;
		width: clamp(2.6rem, 7vw, 3.7rem);
		height: 1.15rem;
		transform-origin: 80% 0;
		animation: mb-tool-sway 3.4s ease-in-out infinite alternate;
	}

	.mb-saw::before {
		content: '';
		position: absolute;
		right: 0;
		top: 8%;
		width: 42%;
		height: 92%;
		border-radius: 0.4rem 0.5rem 0.5rem 0.4rem;
		background: linear-gradient(180deg, #d3915a, #a86a3a);
		border: 1.5px solid #7d4e28;
	}

	.mb-saw i {
		position: absolute;
		left: 0;
		top: 16%;
		width: 64%;
		height: 62%;
		background: linear-gradient(180deg, #f3f6f8, #b9c6cf);
		border: 1.5px solid #8a99a4;
		clip-path: polygon(0 12%, 100% 0, 100% 100%, 0 88%);
	}

	.mb-hammer {
		position: absolute;
		top: 21%;
		left: 34%;
		width: 0.4rem;
		height: clamp(1.9rem, 5vw, 2.6rem);
		border-radius: 0.2rem;
		background: linear-gradient(90deg, #d3915a, #a86a3a);
		border: 1.5px solid #7d4e28;
		transform-origin: top center;
		animation: mb-tool-sway 3.9s ease-in-out infinite alternate;
		animation-delay: -1.2s;
	}

	.mb-hammer::before {
		content: '';
		position: absolute;
		top: -0.1rem;
		left: 50%;
		width: 1.5rem;
		height: 0.58rem;
		transform: translateX(-50%);
		border-radius: 0.22rem;
		background: linear-gradient(180deg, #8b98a3, #5f6d78);
		border: 1.5px solid #4c5862;
	}

	@keyframes mb-tool-sway {
		from {
			rotate: -2.6deg;
		}
		to {
			rotate: 2.6deg;
		}
	}

	.mb-shelf {
		position: absolute;
		top: 23%;
		left: 46%;
		display: flex;
		align-items: flex-end;
		gap: clamp(0.22rem, 1vw, 0.38rem);
		padding: 0 0.3rem 0.3rem;
		border-bottom: 0.38rem solid #c99a5c;
		border-radius: 0 0 0.2rem 0.2rem;
		box-shadow: 0 0.18rem 0 rgba(130, 85, 35, 0.25);
	}

	.mb-paint {
		position: relative;
		display: block;
		width: clamp(0.95rem, 2.9vw, 1.45rem);
		aspect-ratio: 0.86;
		border-radius: 0.28rem 0.28rem 0.42rem 0.42rem;
		border: 1.5px solid rgba(70, 40, 15, 0.35);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.4);
	}

	.mb-paint::before {
		content: '';
		position: absolute;
		top: -24%;
		left: -8%;
		width: 116%;
		height: 30%;
		border-radius: 0.2rem;
		background: #8a5a3b;
	}

	.mb-paint::after {
		content: '';
		position: absolute;
		left: 24%;
		top: 38%;
		width: 52%;
		height: 28%;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.62);
	}

	.mb-paint.p1 {
		background: #e4574f;
	}

	.mb-paint.p2 {
		background: #5aa9e6;
	}

	.mb-paint.p3 {
		background: #6aa84f;
	}

	.mb-paint.p4 {
		background: #f5a623;
	}

	.mb-coil {
		position: absolute;
		right: clamp(1.9rem, 5.5vw, 3rem);
		top: 31%;
		width: clamp(2.1rem, 5.6vw, 3rem);
		aspect-ratio: 1;
		border-radius: 50%;
		border: 2px solid #b57c22;
		background: radial-gradient(
			circle,
			#fff3d6 0 18%,
			#c98822 20% 25%,
			#ffd061 26% 58%,
			#f5b93e 60% 100%
		);
		box-shadow: 0 0.2rem 0.5rem rgba(150, 100, 20, 0.25);
	}

	.mb-coil::after {
		content: '';
		position: absolute;
		left: -0.34rem;
		bottom: -0.62rem;
		width: 0.42rem;
		height: 0.95rem;
		border-radius: 0.15rem;
		background: linear-gradient(180deg, #ffd061, #f5b93e);
		border: 1.5px solid #c98822;
		transform: rotate(18deg);
	}

	.mb-bench-top {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 18%;
		border-top: 3px solid #f2d3a4;
		background:
			repeating-linear-gradient(
				175deg,
				transparent 0 1.1rem,
				rgba(110, 65, 25, 0.16) 1.1rem 1.18rem
			),
			linear-gradient(180deg, #dfb074 0%, #cf9a5a 28%, #b98446 32%, #a8743a 100%);
	}

	.mb-bench {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		min-height: clamp(15.5rem, 36vw, 18.5rem);
		padding: 0.3rem 0.4rem 0.75rem;
	}

	.mb-top {
		display: flex;
		justify-content: flex-end;
		height: clamp(2.7rem, 8vw, 4.1rem);
	}

	.mb-bunny {
		position: relative;
		width: clamp(2.8rem, 7.5vw, 4.1rem);
		height: clamp(2.8rem, 7.5vw, 4.1rem);
		margin-right: clamp(1.3rem, 4vw, 2.1rem);
		transform-origin: center bottom;
	}

	.mb-cap {
		position: absolute;
		top: 3%;
		left: 50%;
		width: 50%;
		height: 22%;
		transform: translateX(-50%);
		border-radius: 999px 999px 0.24rem 0.24rem;
		border: 1.5px solid #b57c22;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 0.26rem,
				rgba(120, 72, 15, 0.55) 0.26rem 0.3rem
			),
			linear-gradient(180deg, #ffe08a, #f5a623);
		z-index: 2;
	}

	.mb-cap::after {
		content: '';
		position: absolute;
		left: 16%;
		right: 16%;
		bottom: 12%;
		height: 26%;
		border-radius: 999px;
		background: #fff7e6;
	}

	.mb-rack {
		container-type: inline-size;
		width: 100%;
		margin-top: auto;
	}

	.mb-planks {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.6rem;
	}

	.mb-plank {
		--cell: min(2.9rem, calc((100cqw - 2.05rem) / var(--cap)));
		position: relative;
		display: inline-flex;
		align-items: center;
		max-width: 100%;
		padding: 0.32rem 0.6rem 0.38rem;
		border-radius: 0.7rem;
		border: 2px solid #b98446;
		background-color: #e2b074;
		background-image:
			linear-gradient(180deg, rgba(255, 255, 255, 0.4), rgba(120, 70, 20, 0.12)),
			repeating-linear-gradient(92deg, rgba(120, 70, 20, 0.14) 0 2px, transparent 2px 1.4rem);
		box-shadow:
			0 0.26rem 0 #9a6a34,
			0 0.4rem 0.7rem rgba(90, 55, 20, 0.25);
	}

	.mb-face {
		position: relative;
		display: flex;
		flex-direction: column;
		padding-bottom: 0.98rem;
	}

	.mb-letters {
		display: flex;
	}

	.mb-letter {
		display: grid;
		place-items: center;
		width: var(--cell);
		height: clamp(2.1rem, calc(var(--cell) * 1.05), 3.05rem);
		border-right: 1.5px dashed rgba(122, 78, 34, 0.42);
		color: #5a3a1e;
		font-weight: 900;
		font-size: clamp(0.98rem, calc(var(--cell) * 0.62), 1.7rem);
		line-height: 1;
		text-shadow: 0 1px 0 rgba(255, 255, 255, 0.45);
	}

	.mb-letter:last-child {
		border-right: none;
	}

	.mb-tape {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 0.8rem;
		display: flex;
		border-radius: 0.28rem;
		border: 1.5px solid #c98822;
		background: linear-gradient(180deg, #ffe08a 0%, #ffd061 55%, #f7b93e 100%);
		box-shadow: 0 0.14rem 0 #c98822;
		overflow: hidden;
		transform-origin: left center;
		animation: mb-tape-unroll 0.55s ease-out both;
	}

	@keyframes mb-tape-unroll {
		from {
			transform: scaleX(0.05);
			opacity: 0.4;
		}
		to {
			transform: scaleX(1);
			opacity: 1;
		}
	}

	.mb-nail {
		position: absolute;
		top: 50%;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff7e6, #a4825f 68%, #7d6146);
		box-shadow: 0 1px 1px rgba(60, 35, 10, 0.35);
	}

	.mb-nail.n1 {
		left: 0.12rem;
	}

	.mb-nail.n2 {
		right: 0.12rem;
	}

	.mb-plank.good {
		border-color: #5fae62;
		background-color: #cfe9c0;
		box-shadow:
			0 0 0 3px #ffd66e,
			0 0.4rem 1rem rgba(245, 166, 35, 0.45);
		animation: wl-good-pop 0.5s ease;
	}

	.mb-plank.measure {
		box-shadow:
			0 0 0 3px #f5a623,
			0 0 0.4rem 0.6rem rgba(245, 166, 35, 0.5);
		animation: mb-slide 0.7s ease;
	}

	.mb-plank.good.measure {
		animation: mb-slide 0.7s ease;
	}

	.mb-plank.wrong {
		border-color: #e4574f;
		background-color: #f7c7c2;
		background-image: linear-gradient(180deg, rgba(255, 255, 255, 0.32), rgba(160, 40, 30, 0.14));
		box-shadow: 0 0.24rem 0 #c9463f;
		animation: wl-wobble 0.45s ease;
	}

	.mb-plank.wrong .mb-letter {
		color: #8a2a26;
	}

	@keyframes mb-slide {
		0%,
		100% {
			transform: translate(0, 0) rotate(0);
		}
		25% {
			transform: translate(0.18rem, -0.12rem) rotate(0.6deg);
		}
		50% {
			transform: translate(-0.08rem, 0.04rem) rotate(-0.4deg);
		}
		75% {
			transform: translate(0.06rem, 0) rotate(0.2deg);
		}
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

	.wl-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.wl-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.wl-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.wl-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.wl-win-stars span:nth-child(2) {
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

	/* ── Shared fruit tray ─────────────────────────────────────────────────── */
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
		.proto-shell {
			padding: 0.65rem 0.6rem 4.6rem;
		}

		.proto-banner {
			padding: 0.9rem 0.95rem;
		}

		.proto-banner h1 {
			font-size: 1.4rem;
		}

		.proto-tabs {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.45rem;
			margin: 0.7rem 0;
		}

		.proto-tab {
			padding: 0.5rem 0.6rem;
		}

		.proto-play-card {
			padding: 0.85rem 0.62rem 0.75rem;
			border-width: 2px;
		}

		.proto-title {
			font-size: 1.45rem;
		}

		.wl-prompt {
			font-size: 1.5rem;
		}

		.wl-hint {
			font-size: 0.74rem;
			padding: 0.22rem 0.62rem;
		}

		.wl-pips {
			margin-bottom: 0.45rem;
		}

		.wl-pip {
			width: 1.25rem;
			height: 1.25rem;
		}

		.feedback.wl-feedback {
			font-size: 1.2rem;
			min-height: 1.7rem;
		}

		.wl-stage {
			border-radius: 1.1rem;
		}

		.ww-stage,
		.wt-stage,
		.mb-stage {
			padding: 0.36rem;
		}

		.ww-garden {
			padding: 0.2rem 0.15rem 1.2rem;
		}

		.ww-lane {
			padding: 0 0.1rem;
		}

		.ww-opt {
			padding: 0.22rem 0.32rem 0.26rem;
		}

		.wt-yard {
			padding-left: 0.1rem;
			padding-right: 0.1rem;
		}

		.wt-train {
			padding: 0.32rem 0.34rem 0.26rem;
		}

		.mb-bench {
			padding: 0.2rem 0.1rem 0.6rem;
			min-height: 14.5rem;
		}

		.mb-plank {
			padding: 0.28rem 0.42rem 0.34rem;
		}

		.cue-grid {
			grid-template-columns: repeat(5, minmax(0, 1fr));
			gap: 0.35rem;
		}

		.proto-switcher {
			font-size: 0.78rem;
			gap: 0.35rem;
		}

		.proto-switcher-label {
			min-width: 10.4rem;
		}
	}

	/* Reduced motion: ambient off, transitions 0s, static results, hidden sparks. */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell :global(*),
		.proto-shell :global(*::before),
		.proto-shell :global(*::after) {
			animation-name: none !important;
			animation-duration: 0s !important;
			animation-delay: 0s !important;
			animation-iteration-count: 1 !important;
			transition-duration: 0s !important;
			transition-delay: 0s !important;
		}

		.proto-switcher,
		.proto-switcher-arrow {
			animation: none !important;
			transition: none !important;
		}

		.wl-burst {
			display: none;
		}

		.wt-puff {
			display: none;
		}

		.wl-option:not(:disabled):hover,
		.proto-tab:hover {
			transform: none;
		}
	}
</style>
