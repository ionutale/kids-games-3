<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Spell the word redesign, round 1 (mechanics).
	 * Three mechanics over the same four demo boards (levels 1, 4, 7, 10):
	 *   A Chalkboard spell (cb-) — sunny classroom easel chalkboard with a
	 *     picture card, chalk boxes, wooden letter tiles and a bunny teacher
	 *     with a pointer.
	 *   B Spelling train (st-) — sunny station platform sign, empty letter
	 *     wagons, letter tickets and a stationmaster bunny.
	 *   C Spelling garden (sg-) — sunny garden, picture on a watering-can sign,
	 *     flower-pot boxes, letter seed cards and a bunny gardener.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { SpellLocale } from '#lib/spell-word.js';
	import {
		DEMO_FRUITS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		boardSummary,
		boardsForLocale,
		fruitArtKey,
		isMechanicKey,
		mechanicConfig,
		type MechanicKey
	} from '#lib/spell-word-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const CORRECT_MS = 400;
	const MECHANIC_ORDER: MechanicKey[] = ['A', 'B', 'C'];
	const SPARKS = [
		{ x: '-2.3rem', y: '-1.7rem', r: '-28deg', d: 0 },
		{ x: '2.1rem', y: '-1.8rem', r: '22deg', d: 40 },
		{ x: '-2.2rem', y: '1.4rem', r: '18deg', d: 80 },
		{ x: '2.3rem', y: '1.3rem', r: '-22deg', d: 30 },
		{ x: '0.2rem', y: '-2.4rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.2rem', r: '-12deg', d: 55 }
	] as const;
	const FLOWER_COLORS = ['#f47c8c', '#f5a623', '#9b7ed9', '#5aa9e6', '#e4574f', '#f4a3a3'];

	const variantParam = page.url.searchParams.get('variant');
	let variant = $state<MechanicKey>(isMechanicKey(variantParam) ? variantParam : 'A');
	const active = $derived(mechanicConfig(variant));
	const locale = $derived(getLocale() as SpellLocale);
	const backHref = $derived(localizeHref('/play/spell-word', { locale }));
	const boards = $derived(boardsForLocale(locale));
	const summary = $derived(boardSummary(boards));

	let boardIndex = $state(0);
	let typedCount = $state(0);
	let usedIndices = $state<number[]>([]);
	let misses = $state(0);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongIndex = $state<number | null>(null);
	let justIndex = $state<number | null>(null);
	let justSlot = $state<number | null>(null);
	let sparkKey = $state(0);
	let roundKey = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);

	const timers = new Set<ReturnType<typeof setTimeout>>();
	let alive = true;
	let syncedLocale: SpellLocale | null = null;

	const current = $derived(boards[boardIndex] ?? boards[0]);
	const letters = $derived(current.letters);
	const wordLen = $derived(letters.length);
	const wordDone = $derived(wordLen > 0 && typedCount >= wordLen);
	const nextSlot = $derived(typedCount);

	function later(ms: number, fn: () => void): void {
		const id = setTimeout(() => {
			timers.delete(id);
			if (alive) fn();
		}, ms);
		timers.add(id);
	}

	function clearTimers(): void {
		for (const id of timers) clearTimeout(id);
		timers.clear();
	}

	function loadBoard(index: number): void {
		boardIndex = Math.max(0, Math.min(index, boards.length - 1));
		typedCount = 0;
		usedIndices = [];
		feedback = null;
		wrongIndex = null;
		justIndex = null;
		justSlot = null;
	}

	function start(): void {
		clearTimers();
		pips = [false, false, false];
		misses = 0;
		done = false;
		roundKey += 1;
		sparkKey += 1;
		loadBoard(0);
	}

	$effect(() => {
		const nextLocale = locale;
		if (syncedLocale === null) {
			syncedLocale = nextLocale;
			return;
		}
		if (nextLocale !== syncedLocale) {
			syncedLocale = nextLocale;
			start();
		}
	});

	function pickLetter(trayIndex: number): void {
		if (!alive || done || feedback !== null) return;
		if (usedIndices.includes(trayIndex)) return;
		const ch = current.tray[trayIndex];
		const slot = nextSlot;
		if (slot >= wordLen) return;
		if (ch === letters[slot]) {
			const nextTyped = typedCount + 1;
			usedIndices = [...usedIndices, trayIndex];
			typedCount = nextTyped;
			justIndex = trayIndex;
			justSlot = slot;
			wrongIndex = null;
			feedback = 'correct';
			sparkKey += 1;
			if (nextTyped >= wordLen) {
				later(ADVANCE_MS, () => {
					pips = pips.map((full, index) => (index === boardIndex ? true : full));
					feedback = null;
					justIndex = null;
					justSlot = null;
					if (boardIndex + 1 >= boards.length) {
						done = true;
					} else {
						roundKey += 1;
						loadBoard(boardIndex + 1);
					}
				});
			} else {
				later(CORRECT_MS, () => {
					if (feedback === 'correct') {
						feedback = null;
						justIndex = null;
						justSlot = null;
					}
				});
			}
		} else {
			misses += 1;
			wrongIndex = trayIndex;
			justIndex = null;
			justSlot = null;
			feedback = 'wrong';
			later(WRONG_MS, () => {
				if (feedback === 'wrong') {
					feedback = null;
					wrongIndex = null;
				}
			});
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	function goVariant(key: MechanicKey): void {
		if (key !== variant) {
			variant = key;
			start();
		}
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}

	function cycleVariant(delta: number): void {
		const index = MECHANIC_ORDER.indexOf(variant);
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

	// ── State panel ─────────────────────────────────────────────────────────
	const statePanel = $derived.by(() => {
		const len = wordLen;
		const complete = len > 0 && typedCount >= len;
		return {
			board: done ? `${boards.length} / ${boards.length}` : `${boardIndex + 1} / ${boards.length}`,
			equation: done ? '—' : `${len} letters`,
			progressLabel: 'Spelled',
			progress: done ? '—' : complete ? '1 / 1' : '0 / 1',
			choice: done
				? '—'
				: complete
					? `Spelled ${current.word} ✓`
					: typedCount > 0
						? `Typed ${typedCount}/${len}`
						: '—',
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

{#snippet pipsBar()}
	<div class="sp-pips" aria-hidden="true">
		{#each pips as full, index (index)}
			<span class="sp-pip" class:full></span>
		{/each}
	</div>
{/snippet}

{#snippet sparkBurst()}
	{#if feedback === 'correct'}
		{#key sparkKey}
			<div class="sp-burst" aria-hidden="true">
				{#each SPARKS as spark, index (index)}
					<span
						class="sp-spark"
						style={`--dx:${spark.x};--dy:${spark.y};--rot:${spark.r};--d:${spark.d}ms`}
					></span>
				{/each}
			</div>
		{/key}
	{/if}
{/snippet}

{#snippet donePanel()}
	<div class="proto-done sp-done" data-mechanic={variant}>
		<Confetti />
		<div class="sp-win-art" aria-hidden="true">
			<span class="sp-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="sp-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{active.doneTitle}</h2>
		<p>{active.doneSub}</p>
		<div class="sp-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Spell the word redesign round 1 (3 mechanics)</title>
</svelte:head>

<div class="proto-shell">
	<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Spell the word — mechanics</h1>
		<p>
			Learning goal: <code>spell_desc</code> <strong>{m.spell_desc()}</strong>
			Existing game: kind <code>spell</code> — see a picture and tap letters into the boxes to spell
			the word. Prompt <code>spell_prompt</code>
			(<strong class="proto-prompt" data-prompt="prompt">“{m.spell_prompt()}”</strong>), tap line
			<code>spell_tap</code> (<strong data-prompt="tap">“{m.spell_tap()}”</strong>) and hint
			<code>spell_hint</code> (<strong class="proto-hint" data-prompt="hint">
				“{m.spell_hint()}”
			</strong>). Game name <code>spell_name</code> ({m.spell_name()}), back link
			<code>allLevels</code> ({m.allLevels()}), praise <code>correctTap</code> ({m.correctTap()})
			and retry <code>tryAgain</code> ({m.tryAgain()}). Four demo boards mirror the level ladder
			(levels 1, 4, 7 and 10) using the locale's own
			<code>SPELL_BANK[locale]</code> words and pictures, with the rules' shuffled letter tray and
			extra decoy letters (0 / 1 / 2 / 3 decoys): {summary} — board 4 is the longest level-10 word (up
			to 6 letters, e.g. <code>floare</code> in Romanian). Three genuinely different mechanics to
			choose from:
			<strong>A Chalkboard spell</strong> — a sunny classroom with an easel chalkboard: the big
			picture card sits on the board above empty chalk boxes, wooden letter tiles wait in a tray
			below and a bunny teacher holds a pointer. Tap the next letter and the tile hops into the next
			box green with a chalk sparkle; a wrong letter wobbles coral with a bunny oops and a 900 ms
			lock. A complete word draws a chalk underline with 6 sparks, localized
			<code>correctTap</code>, a 1040 ms hold and a bunny hop.
			<strong>B Spelling train</strong> — a sunny station with the picture card on the platform
			sign; empty letter wagons are the boxes and letter tickets are the tiles. The right letter
			ticket snaps into the next wagon green with a little puff; a wrong letter wobbles coral with a
			900 ms lock. A complete word makes the train chuff one wheel-turn with 6 sparks and a
			stationmaster bunny hop.
			<strong>C Spelling garden</strong> — a sunny garden with the picture on a watering-can sign;
			empty flower pots are the boxes in a row and letter seed cards lie on the grass. The right
			letter seed drops into the next box green and sprouts a little leaf; a wrong letter turns
			coral with a 900 ms lock. A complete word blooms a flower on every box with 6 sparks and a
			bunny gardener hop. All three share 3 honey pips, Reset, a Confetti win card with realistic
			apple + watermelon art, 3 stars and Play again, and the 10-fruit sticker tray. Shared art
			only: existing
			<code>BunnyFace</code> happy and <code>FruitArt</code> stickers — no new messages or art keys; prototype
			helper copy stays English by design.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Spell the word round 1 mechanics">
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
				<p class="proto-kicker">Board {boardIndex + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.spell_name()}</h2>
				<p class="proto-sub">{active.tagline}</p>
				<div class="sp-prompts">
					<p class="sp-prompt">{m.spell_prompt()}</p>
					<p class="sp-tap">{m.spell_tap()}</p>
				</div>
				{@render pipsBar()}
			{/if}

			<div
				class="sp-stage {active.stageClass}"
				data-mechanic={variant}
				data-phase={done ? 'done' : 'spell'}
				data-board={done ? TOTAL_DEMO_BOARDS : boardIndex + 1}
				data-word={current.word}
				data-typed={typedCount}
				data-length={wordLen}
				data-feedback={feedback ?? ''}
			>
				{#if done}
					{@render donePanel()}
				{:else}
					{#key `${roundKey}:${variant}`}
						{#if variant === 'A'}
							<div class="cb-scene">
								<div class="cb-wall" aria-hidden="true">
									<span class="cb-sun-rays"></span>
									<span class="cb-sun"></span>
									<span class="cb-cloud cb-cloud-1"></span>
									<span class="cb-cloud cb-cloud-2"></span>
									<span class="cb-window"><i></i><i></i></span>
									<span class="cb-bunting"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
								</div>
								<div class="cb-floor" aria-hidden="true"></div>
								<div
									class="cb-bunny"
									class:oops={feedback === 'wrong'}
									class:cheer={wordDone}
									aria-hidden="true"
								>
									<span class="cb-pointer"></span>
									<span class="cb-bunny-face"><BunnyFace emotion="happy" i={0} /></span>
								</div>
								<div class="cb-easel">
									<span class="cb-legs" aria-hidden="true"><i></i><i></i></span>
									<div class="cb-board">
										<div class="cb-pic-card">
											<span class="cb-pic" data-picture aria-hidden="true">{current.picture}</span>
										</div>
										<div class="cb-boxes" data-boxes role="group" aria-label={m.spell_prompt()}>
											{#each letters as _letter, slot (slot)}
												<span
													class="sp-box cb-box"
													class:filled={slot < typedCount}
													class:just={feedback === 'correct' && justSlot === slot}
													class:shake={feedback === 'wrong' && slot === nextSlot}
													data-box
													data-slot={slot}
													data-filled={slot < typedCount ? 'true' : 'false'}
												>
													{slot < typedCount ? letters[slot] : ''}
												</span>
											{/each}
											{@render sparkBurst()}
										</div>
										<span class="cb-underline" class:show={wordDone} aria-hidden="true"></span>
										<span class="cb-lip" aria-hidden="true"></span>
									</div>
								</div>
								<div class="cb-tray" role="group" aria-label={m.spell_tap()}>
									{#each current.tray as ch, index (index)}
										<button
											class="sp-tile cb-tile"
											class:used={usedIndices.includes(index)}
											class:wrong={feedback === 'wrong' && wrongIndex === index}
											class:just={feedback === 'correct' && justIndex === index}
											type="button"
											data-letter={ch}
											data-index={index}
											disabled={usedIndices.includes(index) || feedback !== null}
											onclick={() => pickLetter(index)}
										>
											{ch}
										</button>
									{/each}
								</div>
							</div>
						{:else if variant === 'B'}
							<div class="st-scene">
								<div class="st-sky" aria-hidden="true">
									<span class="st-sun-rays"></span>
									<span class="st-sun"></span>
									<span class="st-cloud st-cloud-1"></span>
									<span class="st-cloud st-cloud-2"></span>
									<span class="st-hills"></span>
								</div>
								<div class="st-sign">
									<div class="st-sign-board">
										<span class="st-pic" data-picture aria-hidden="true">{current.picture}</span>
									</div>
									<span class="st-sign-post" aria-hidden="true"></span>
								</div>
								<div
									class="st-bunny"
									class:oops={feedback === 'wrong'}
									class:cheer={wordDone}
									aria-hidden="true"
								>
									<span class="st-cap"></span>
									<span class="st-flag"></span>
									<span class="st-bunny-face"><BunnyFace emotion="happy" i={1} /></span>
								</div>
								<div class="st-train" class:chuff={wordDone}>
									<div class="st-engine" aria-hidden="true">
										<span class="st-cab"></span>
										<span class="st-boiler"></span>
										<span class="st-chimney"></span>
										<span class="st-cowcatcher"></span>
										<span class="st-wheel st-wheel-a"></span>
										<span class="st-wheel st-wheel-b"></span>
									</div>
									<div class="st-wagons" data-boxes role="group" aria-label={m.spell_prompt()}>
										{#each letters as _letter, slot (slot)}
											<span
												class="st-wagon"
												class:filled={slot < typedCount}
												data-wagon
												data-slot={slot}
											>
												<span
													class="sp-box st-box"
													class:filled={slot < typedCount}
													class:just={feedback === 'correct' && justSlot === slot}
													class:shake={feedback === 'wrong' && slot === nextSlot}
													data-box
													data-slot={slot}
													data-filled={slot < typedCount ? 'true' : 'false'}
												>
													{slot < typedCount ? letters[slot] : ''}
												</span>
												<span class="st-wheels" aria-hidden="true"><i></i><i></i></span>
											</span>
										{/each}
										{@render sparkBurst()}
									</div>
									<span class="st-puff" class:show={wordDone} aria-hidden="true">
										<i></i><i></i><i></i>
									</span>
								</div>
								<div class="st-tray" role="group" aria-label={m.spell_tap()}>
									{#each current.tray as ch, index (index)}
										<button
											class="sp-tile st-tile"
											class:used={usedIndices.includes(index)}
											class:wrong={feedback === 'wrong' && wrongIndex === index}
											class:just={feedback === 'correct' && justIndex === index}
											type="button"
											data-letter={ch}
											data-index={index}
											disabled={usedIndices.includes(index) || feedback !== null}
											onclick={() => pickLetter(index)}
										>
											{ch}
										</button>
									{/each}
								</div>
							</div>
						{:else}
							<div class="sg-scene">
								<div class="sg-sky" aria-hidden="true">
									<span class="sg-sun-rays"></span>
									<span class="sg-sun"></span>
									<span class="sg-cloud sg-cloud-1"></span>
									<span class="sg-cloud sg-cloud-2"></span>
									<span class="sg-tuft sg-tuft-1"></span>
									<span class="sg-tuft sg-tuft-2"></span>
									<span class="sg-tuft sg-tuft-3"></span>
									<span class="sg-leaf sg-leaf-1"></span>
									<span class="sg-leaf sg-leaf-2"></span>
								</div>
								<div class="sg-can-wrap">
									<div class="sg-can" aria-hidden="true">
										<span class="sg-can-handle"></span>
										<span class="sg-can-spout"></span>
										<span class="sg-can-body"></span>
									</div>
									<div class="sg-sign">
										<span class="sg-pic" data-picture aria-hidden="true">{current.picture}</span>
									</div>
								</div>
								<div
									class="sg-bunny"
									class:oops={feedback === 'wrong'}
									class:cheer={wordDone}
									aria-hidden="true"
								>
									<span class="sg-hat"></span>
									<span class="sg-bunny-face"><BunnyFace emotion="happy" i={2} /></span>
								</div>
								<div class="sg-row" data-boxes role="group" aria-label={m.spell_prompt()}>
									{#each letters as _letter, slot (slot)}
										<div
											class="sg-plot"
											class:filled={slot < typedCount}
											class:bloom={wordDone}
											style={`--i:${slot}`}
										>
											<span
												class="sg-flower"
												style={`--fc:${FLOWER_COLORS[slot % FLOWER_COLORS.length]}`}
												aria-hidden="true"
											></span>
											<span
												class="sp-box sg-box"
												class:filled={slot < typedCount}
												class:just={feedback === 'correct' && justSlot === slot}
												class:shake={feedback === 'wrong' && slot === nextSlot}
												data-box
												data-slot={slot}
												data-filled={slot < typedCount ? 'true' : 'false'}
											>
												{slot < typedCount ? letters[slot] : ''}
											</span>
											{#if slot < typedCount}
												<span
													class="sg-sprout"
													class:just={feedback === 'correct' && justSlot === slot}
													aria-hidden="true"
												></span>
											{/if}
										</div>
									{/each}
									{@render sparkBurst()}
								</div>
								<div class="sg-tray" role="group" aria-label={m.spell_tap()}>
									{#each current.tray as ch, index (index)}
										<button
											class="sp-tile sg-tile"
											class:used={usedIndices.includes(index)}
											class:wrong={feedback === 'wrong' && wrongIndex === index}
											class:just={feedback === 'correct' && justIndex === index}
											type="button"
											data-letter={ch}
											data-index={index}
											disabled={usedIndices.includes(index) || feedback !== null}
											onclick={() => pickLetter(index)}
										>
											{ch}
										</button>
									{/each}
								</div>
							</div>
						{/if}
					{/key}
				{/if}
			</div>

			{#if !done}
				<p
					class="feedback"
					class:good={feedback === 'correct'}
					class:retry={feedback === 'wrong'}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
				</p>
				<div class="sp-hint-slot">
					{#if misses > 0}
						<p class="sp-hint">{m.spell_hint()}</p>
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

	<section class="proto-tray" aria-label="Fruits used across Spell the word prototypes">
		<h2>
			Shared fruit stickers reused
			<small>
				10 approved realistic <code>fruit.*</code> stickers for the win art and tray — no new art
				keys in this round; picture cards reuse the bank's own emoji and the bunny uses
				<code>BunnyFace</code>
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
			<strong>{variant}</strong> · {active.label}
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
		padding: 0.8rem 0.9rem 4.2rem;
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

	.sp-prompts {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.05rem;
		margin: 0.1rem 0 0.4rem;
	}

	.sp-prompt {
		margin: 0;
		font-size: 1.08rem;
		font-weight: 800;
		color: var(--ink);
		text-align: center;
	}

	.sp-tap {
		margin: 0;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
		text-align: center;
	}

	.feedback {
		min-height: 1.8rem;
		margin: 0.5rem 0 0.05rem;
		text-align: center;
		font-size: 1.35rem;
		font-weight: 800;
		color: transparent;
		transition: color 160ms ease;
	}

	.feedback.good {
		color: #3f8f42;
	}

	.feedback.retry {
		color: #d9534f;
	}

	.sp-hint-slot {
		min-height: 1.7rem;
		display: flex;
		justify-content: center;
		align-items: center;
	}

	.sp-hint {
		margin: 0;
		padding: 0.16rem 0.7rem;
		border-radius: 0.7rem;
		background: #fff3d6;
		border: 1.5px dashed #e9c98c;
		color: #8a5a1e;
		font-size: 0.8rem;
		font-weight: 700;
		text-align: center;
	}

	/* ── Shared pips ───────────────────────────────────────────────────────── */
	.sp-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.05rem auto 0.35rem;
		padding: 0.26rem 0.55rem;
		border-radius: 0.7rem;
		background: #f3dfbf;
		border: 1.5px dashed #d9b27c;
	}

	.sp-pip {
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		background-color: #fffaf0;
		clip-path: polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%);
		transition: background-color 180ms ease;
	}

	.sp-pip.full {
		background-color: #ffd66e;
	}

	/* ── Shared stage, boxes, tiles, sparks ────────────────────────────────── */
	.sp-stage {
		position: relative;
		margin-top: 0.3rem;
		border-radius: 1.1rem;
		overflow: hidden;
		border: 2px solid #eddcc2;
		background: #fffaf0;
		isolation: isolate;
	}

	.sp-stage[data-phase='done'] {
		border-color: transparent;
		background: transparent;
	}

	.sp-box {
		position: relative;
		display: grid;
		place-items: center;
		font-weight: 800;
		line-height: 1;
		transition:
			background-color 160ms ease,
			border-color 160ms ease,
			color 160ms ease,
			transform 160ms ease;
	}

	.sp-tile {
		position: relative;
		display: grid;
		place-items: center;
		min-width: 2.9rem;
		width: 3.05rem;
		height: 3.1rem;
		padding: 0;
		font: inherit;
		font-weight: 800;
		font-size: 1.7rem;
		line-height: 1;
		cursor: pointer;
		user-select: none;
		transition:
			transform 120ms ease,
			box-shadow 120ms ease,
			background-color 140ms ease,
			border-color 140ms ease,
			color 140ms ease,
			opacity 140ms ease;
	}

	.sp-tile:disabled {
		cursor: default;
	}

	.sp-tile.used {
		opacity: 0.3;
		transform: translateY(2px) scale(0.94);
		box-shadow: none !important;
	}

	.sp-tile:not(:disabled):hover {
		transform: translateY(-2px);
	}

	.sp-tile:not(:disabled):active {
		transform: translateY(2px);
	}

	.sp-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 6;
		pointer-events: none;
	}

	.sp-spark {
		position: absolute;
		left: -0.42rem;
		top: -0.42rem;
		width: 0.86rem;
		height: 0.86rem;
		opacity: 0;
		background: #f5a623;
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
		animation: sp-spark-fly 620ms ease-out both;
		animation-delay: var(--d, 0ms);
	}

	.sp-spark:nth-child(2n) {
		background: #ffd66e;
	}

	.sp-spark:nth-child(3n) {
		background: #f47c6e;
	}

	@keyframes sp-spark-fly {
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

	/* ── A — Chalkboard spell (cb-) ────────────────────────────────────────── */
	.cb-scene {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		min-height: 26rem;
		padding: 0.9rem 0.8rem 0.85rem;
		background: linear-gradient(180deg, #ffe9b5 0%, #ffdc96 52%, #f6c77e 100%);
		overflow: hidden;
	}

	.cb-wall {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.cb-sun-rays {
		position: absolute;
		top: -4.6rem;
		left: -4.4rem;
		width: 10.6rem;
		height: 10.6rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 208, 92, 0.55) 0deg 9deg,
			transparent 9deg 30deg
		);
		animation: cb-spin 30s linear infinite;
	}

	.cb-sun {
		position: absolute;
		top: -1.9rem;
		left: -1.7rem;
		width: 5.4rem;
		height: 5.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 45% 45%, #fff3b8, #ffd35c 60%, #f7b733);
		box-shadow: 0 0 2.2rem rgba(255, 205, 80, 0.8);
	}

	.cb-cloud {
		position: absolute;
		width: 4.4rem;
		height: 1.35rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.92);
	}

	.cb-cloud::before,
	.cb-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: inherit;
	}

	.cb-cloud::before {
		left: 0.6rem;
		top: -0.62rem;
		width: 1.7rem;
		height: 1.7rem;
	}

	.cb-cloud::after {
		left: 2rem;
		top: -0.42rem;
		width: 1.3rem;
		height: 1.3rem;
	}

	.cb-cloud-1 {
		top: 1.15rem;
		right: 8.2rem;
		animation: cb-drift 15s ease-in-out infinite alternate;
	}

	.cb-cloud-2 {
		top: 2.7rem;
		right: 1rem;
		scale: 0.72;
		opacity: 0.85;
		animation: cb-drift 19s ease-in-out -6s infinite alternate-reverse;
	}

	.cb-window {
		position: absolute;
		top: 1rem;
		right: 0.9rem;
		width: 5.4rem;
		height: 4.4rem;
		border-radius: 0.7rem;
		border: 0.34rem solid #c18a52;
		background: linear-gradient(#a6dcff, #e2f4ff);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.65),
			0 0.28rem 0 rgba(150, 100, 50, 0.25);
	}

	.cb-window i {
		position: absolute;
		background: #c18a52;
	}

	.cb-window i:first-child {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.22rem;
		margin-left: -0.11rem;
	}

	.cb-window i:last-child {
		top: 50%;
		left: 0;
		right: 0;
		height: 0.22rem;
		margin-top: -0.11rem;
	}

	.cb-bunting {
		position: absolute;
		top: 0.5rem;
		left: 5.2rem;
		display: flex;
		gap: 0.55rem;
		border-top: 2px solid #b97a45;
		padding-top: 0.05rem;
	}

	.cb-bunting i {
		display: block;
		width: 0.95rem;
		height: 1rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
	}

	.cb-bunting i:nth-child(3n + 1) {
		background: #e4574f;
	}

	.cb-bunting i:nth-child(3n + 2) {
		background: #f5a623;
	}

	.cb-bunting i:nth-child(3n) {
		background: #5aa9e6;
	}

	.cb-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 5.2rem;
		border-top: 0.26rem solid #b97a45;
		background:
			linear-gradient(180deg, rgba(120, 70, 30, 0.12), transparent 40%),
			repeating-linear-gradient(90deg, #d59a62 0 3.2rem, #c98b53 3.2rem 3.32rem);
	}

	.cb-bunny {
		position: absolute;
		left: 0.95rem;
		bottom: 5rem;
		z-index: 3;
		width: 5.8rem;
		height: 5.8rem;
		pointer-events: none;
	}

	.cb-bunny-face {
		display: block;
		width: 100%;
		height: 100%;
		transform-origin: 50% 90%;
	}

	.cb-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.cb-pointer {
		position: absolute;
		right: -1.95rem;
		top: 48%;
		width: 2.9rem;
		height: 0.32rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #a56b3a, #d9a469);
		box-shadow: 0 0.1rem 0 rgba(90, 50, 20, 0.25);
		transform-origin: left center;
		rotate: -16deg;
		z-index: 2;
	}

	.cb-bunny.oops .cb-bunny-face {
		animation: cb-bunny-oops 420ms ease 1;
	}

	.cb-bunny.cheer .cb-bunny-face {
		animation: cb-bunny-hop 520ms ease 2;
	}

	.cb-easel {
		position: relative;
		z-index: 1;
		width: min(25.5rem, 92%);
		margin-top: 0.5rem;
		padding-bottom: 2.2rem;
	}

	.cb-legs {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.6rem;
		pointer-events: none;
	}

	.cb-legs i {
		position: absolute;
		bottom: 0;
		width: 0.52rem;
		height: 2.9rem;
		border-radius: 0.2rem;
		background: linear-gradient(90deg, #d9a469, #a56b3a);
		box-shadow: 0.12rem 0.1rem 0 rgba(110, 70, 30, 0.25);
	}

	.cb-legs i:first-child {
		left: 16%;
		transform-origin: top center;
		rotate: 15deg;
	}

	.cb-legs i:last-child {
		right: 16%;
		transform-origin: top center;
		rotate: -15deg;
	}

	.cb-board {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.6rem;
		padding: 0.85rem 0.75rem 1.35rem;
		border: 0.42rem solid #c18a52;
		border-radius: 0.95rem;
		background:
			radial-gradient(circle at 22% 18%, rgba(255, 255, 255, 0.08), transparent 42%),
			radial-gradient(circle at 78% 80%, rgba(255, 255, 255, 0.06), transparent 46%),
			linear-gradient(160deg, #37695c 0%, #2b554a 58%, #24473e 100%);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.1),
			0 0.7rem 1.2rem rgba(90, 55, 20, 0.28);
	}

	.cb-pic-card {
		position: relative;
		display: grid;
		place-items: center;
		padding: 0.28rem 0.95rem 0.22rem;
		border-radius: 0.65rem;
		background: linear-gradient(#fffdf8, #fff3dd);
		border: 2px solid #e8d5b5;
		box-shadow: 0 0.25rem 0.5rem rgba(15, 40, 32, 0.32);
		rotate: -1.5deg;
	}

	.cb-pic-card::before {
		content: '';
		position: absolute;
		top: -0.34rem;
		left: 50%;
		width: 0.62rem;
		height: 0.62rem;
		margin-left: -0.31rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #ff8a7e, #d9433c);
		box-shadow: 0 0.1rem 0.15rem rgba(60, 20, 20, 0.4);
	}

	.cb-pic {
		display: block;
		font-size: 2.7rem;
		line-height: 1.15;
		filter: drop-shadow(0 0.12rem 0.14rem rgba(120, 80, 40, 0.18));
	}

	.cb-boxes {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: clamp(0.3rem, 1vw, 0.5rem);
		max-width: 100%;
	}

	.cb-box {
		width: clamp(2.75rem, 8vw, 3.1rem);
		height: clamp(2.75rem, 7vw, 3rem);
		border-radius: 0.5rem;
		border: 2px dashed rgba(255, 253, 245, 0.55);
		background-color: rgba(255, 255, 255, 0.05);
		color: #fffdf5;
		font-size: 1.7rem;
	}

	.cb-box.filled {
		background-color: #d6f3cd;
		background-image: linear-gradient(#eefbe7, #d6f3cd);
		border: 2px solid #3f8f42;
		color: #24592a;
		box-shadow: 0 0.16rem 0 rgba(20, 60, 30, 0.35);
	}

	.cb-box.filled::after {
		content: '';
		position: absolute;
		left: 14%;
		right: 14%;
		bottom: 0.22rem;
		height: 0.14rem;
		border-radius: 999px;
		background: rgba(63, 143, 66, 0.35);
	}

	.cb-box.just {
		animation: cb-fill 320ms cubic-bezier(0.2, 1.5, 0.4, 1) 1;
	}

	.cb-box.shake {
		border-color: #e4574f;
		background-color: rgba(228, 87, 79, 0.28);
		animation: cb-wobble 420ms ease 1;
	}

	.cb-underline {
		display: block;
		height: 0.3rem;
		width: 0;
		border-radius: 999px;
		background: linear-gradient(
			90deg,
			rgba(255, 253, 245, 0),
			rgba(255, 253, 245, 0.92) 12%,
			rgba(255, 253, 245, 0.6) 55%,
			rgba(255, 253, 245, 0.92) 88%,
			rgba(255, 253, 245, 0)
		);
		transition: width 240ms ease;
	}

	.cb-underline.show {
		width: 72%;
	}

	.cb-lip {
		position: absolute;
		left: -0.42rem;
		right: -0.42rem;
		bottom: -0.42rem;
		height: 0.62rem;
		border-radius: 0 0 0.6rem 0.6rem;
		background: linear-gradient(#d9a469, #a56b3a);
		box-shadow: 0 0.22rem 0 rgba(90, 55, 20, 0.3);
	}

	.cb-tray {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.42rem;
		max-width: 100%;
		margin-top: auto;
		padding: 0.5rem 0.65rem;
		border-radius: 0.9rem;
		border: 2px solid #9c6436;
		background: linear-gradient(#d9a469, #b97a45);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.28),
			0 0.32rem 0 #8f5a2e;
	}

	.cb-tile {
		border-radius: 0.5rem;
		border: 2px solid #b97a45;
		background-color: #f2cf98;
		background-image: linear-gradient(#f9dfb1, #e9b976);
		color: #5b3a1e;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.6),
			0 0.2rem 0 #a56b3a;
	}

	.cb-tile.wrong {
		background-color: #fde7e5;
		background-image: linear-gradient(#fff3f2, #fbd9d7);
		border-color: #e4574f;
		color: #b93a34;
		box-shadow: 0 0.2rem 0 #c9483f;
		animation: cb-wobble 420ms ease 1;
	}

	.cb-tile.just {
		animation: cb-hop 340ms cubic-bezier(0.3, 1.4, 0.5, 1) 1;
	}

	@keyframes cb-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes cb-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(-1.6rem);
		}
	}

	@keyframes cb-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.9rem) scale(1.08) rotate(-4deg);
		}
		100% {
			transform: translateY(0) scale(1);
		}
	}

	@keyframes cb-fill {
		0% {
			transform: scale(0.6);
		}
		60% {
			transform: scale(1.14);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes cb-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.28rem) rotate(-4deg);
		}
		45% {
			transform: translateX(0.26rem) rotate(4deg);
		}
		70% {
			transform: translateX(-0.16rem) rotate(-2deg);
		}
	}

	@keyframes cb-bunny-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.7rem) scale(1.06) rotate(-4deg);
		}
	}

	@keyframes cb-bunny-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.25rem) rotate(-7deg);
		}
		60% {
			transform: translateX(0.22rem) rotate(6deg);
		}
		85% {
			transform: translateX(-0.1rem) rotate(-3deg);
		}
	}

	/* ── B — Spelling train (st-) ──────────────────────────────────────────── */
	.st-scene {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		min-height: 26rem;
		padding: 0.8rem 0.9rem 0.85rem;
		background:
			linear-gradient(180deg, transparent 58%, #a9d47a 58%, #8bc05e 74%, #d9b382 74%, #c79a63 100%),
			linear-gradient(180deg, #a9dcff 0%, #cdeeff 40%, #e8f8ff 62%, #f3fbf1 100%);
		overflow: hidden;
	}

	.st-sky {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.st-sun-rays {
		position: absolute;
		top: -4.8rem;
		right: -4.6rem;
		width: 10.4rem;
		height: 10.4rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 216, 110, 0.6) 0deg 9deg,
			transparent 9deg 30deg
		);
		animation: st-spin 32s linear infinite;
	}

	.st-sun {
		position: absolute;
		top: -2.6rem;
		right: -2.5rem;
		width: 5.2rem;
		height: 5.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 45% 45%, #fff3b8, #ffd35c 60%, #f7b733);
		box-shadow: 0 0 2.2rem rgba(255, 205, 80, 0.85);
	}

	.st-cloud {
		position: absolute;
		width: 4.4rem;
		height: 1.35rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.94);
		box-shadow: 0 0.15rem 0 rgba(150, 190, 220, 0.25);
	}

	.st-cloud::before,
	.st-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: inherit;
	}

	.st-cloud::before {
		left: 0.6rem;
		top: -0.62rem;
		width: 1.7rem;
		height: 1.7rem;
	}

	.st-cloud::after {
		left: 2rem;
		top: -0.42rem;
		width: 1.3rem;
		height: 1.3rem;
	}

	.st-cloud-1 {
		top: 1.3rem;
		left: 1rem;
		animation: st-drift 16s ease-in-out infinite alternate;
	}

	.st-cloud-2 {
		top: 3.2rem;
		left: 7.4rem;
		scale: 0.7;
		opacity: 0.85;
		animation: st-drift 21s ease-in-out -7s infinite alternate-reverse;
	}

	.st-hills {
		position: absolute;
		left: -10%;
		right: -10%;
		bottom: 30%;
		height: 6.5rem;
		border-radius: 50% 50% 0 0;
		background: linear-gradient(#b6dd86, #9ccd6c);
		box-shadow: 0 -0.2rem 0 rgba(255, 255, 255, 0.25);
	}

	.st-sign {
		position: relative;
		z-index: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 0.1rem;
	}

	.st-sign-board {
		position: relative;
		display: grid;
		place-items: center;
		padding: 0.26rem 1rem 0.18rem;
		border: 3px solid #b97a45;
		border-radius: 0.95rem;
		background-color: #fffaf0;
		background-image: linear-gradient(#fffdf8, #fff2da);
		box-shadow:
			0 0.28rem 0 #9c6436,
			inset 0 0 0 2px rgba(255, 255, 255, 0.65);
	}

	.st-sign-board::before,
	.st-sign-board::after {
		content: '';
		position: absolute;
		top: 0.3rem;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #c9a06a;
		box-shadow: inset 0 1px 0 rgba(90, 55, 20, 0.4);
	}

	.st-sign-board::before {
		left: 0.32rem;
	}

	.st-sign-board::after {
		right: 0.32rem;
	}

	.st-sign-post {
		width: 0.5rem;
		height: 1.3rem;
		border-radius: 0 0 0.22rem 0.22rem;
		background: linear-gradient(90deg, #d9a469, #9c6436);
		box-shadow: 0 0.16rem 0 rgba(110, 70, 30, 0.25);
	}

	.st-pic {
		display: block;
		font-size: 2.6rem;
		line-height: 1.15;
		filter: drop-shadow(0 0.12rem 0.14rem rgba(120, 80, 40, 0.18));
	}

	.st-bunny {
		position: absolute;
		top: 0.55rem;
		right: 0.55rem;
		z-index: 3;
		width: 4.7rem;
		height: 4.9rem;
		pointer-events: none;
	}

	.st-bunny-face {
		display: block;
		width: 100%;
		height: 100%;
		transform-origin: 50% 90%;
	}

	.st-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.st-cap {
		position: absolute;
		left: 50%;
		top: -0.28rem;
		z-index: 2;
		width: 2.45rem;
		height: 1.12rem;
		border-radius: 0.7rem 0.7rem 0.22rem 0.22rem;
		background: linear-gradient(#3f6aa6, #2c4f85);
		box-shadow: 0 0.12rem 0 #1f3a63;
		transform: translateX(-50%) rotate(-4deg);
	}

	.st-cap::after {
		content: '';
		position: absolute;
		left: 1.35rem;
		bottom: -0.12rem;
		width: 1.15rem;
		height: 0.3rem;
		border-radius: 0 999px 999px 0;
		background: #223d66;
	}

	.st-flag {
		position: absolute;
		left: -0.95rem;
		top: 0.35rem;
		width: 0.16rem;
		height: 2.5rem;
		border-radius: 999px;
		background: #8f5a2e;
	}

	.st-flag::after {
		content: '';
		position: absolute;
		left: 0.16rem;
		top: 0.08rem;
		width: 1.05rem;
		height: 0.7rem;
		background: #e4574f;
		clip-path: polygon(0 0, 100% 50%, 0 100%);
	}

	.st-bunny.oops .st-bunny-face {
		animation: st-bunny-oops 420ms ease 1;
	}

	.st-bunny.cheer .st-bunny-face {
		animation: st-bunny-hop 520ms ease 2;
	}

	.st-train {
		position: relative;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: center;
		gap: 0.4rem 0.3rem;
		max-width: 100%;
		margin-top: 0.9rem;
	}

	.st-train.chuff {
		animation: st-chuff 520ms ease 1;
	}

	.st-engine {
		position: relative;
		flex: none;
		width: 5rem;
		height: 4.55rem;
		margin-right: 0.25rem;
		margin-bottom: 0.25rem;
	}

	.st-cab {
		position: absolute;
		right: 0;
		bottom: 0.45rem;
		width: 2.15rem;
		height: 3.15rem;
		border-radius: 0.55rem 0.55rem 0.25rem 0.25rem;
		background: linear-gradient(#4a86c6, #2f6aa6);
		box-shadow: inset 0 0.25rem 0 rgba(255, 255, 255, 0.25);
	}

	.st-cab::before {
		content: '';
		position: absolute;
		left: 0.42rem;
		top: 0.55rem;
		width: 1.25rem;
		height: 1.05rem;
		border-radius: 0.25rem;
		background: linear-gradient(#d9f1ff, #a8d8f5);
		border: 2px solid #234f83;
	}

	.st-boiler {
		position: absolute;
		left: 0;
		bottom: 0.5rem;
		width: 3.35rem;
		height: 2.15rem;
		border-radius: 0.95rem 0.4rem 0.4rem 0.95rem;
		background: linear-gradient(#e86a60, #c8433c);
		box-shadow: inset 0 0.25rem 0 rgba(255, 255, 255, 0.24);
	}

	.st-boiler::before {
		content: '';
		position: absolute;
		left: 0.75rem;
		top: 0.35rem;
		width: 0.75rem;
		height: 0.75rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6cf, #f5c24a);
		border: 2px solid #a8382f;
	}

	.st-chimney {
		position: absolute;
		left: 0.5rem;
		bottom: 2.4rem;
		width: 0.8rem;
		height: 1.4rem;
		border-radius: 0.25rem 0.25rem 0 0;
		background: linear-gradient(#3a3f55, #262a3c);
	}

	.st-chimney::before {
		content: '';
		position: absolute;
		left: -0.14rem;
		top: -0.16rem;
		width: 1.08rem;
		height: 0.36rem;
		border-radius: 999px;
		background: #f5a623;
	}

	.st-cowcatcher {
		position: absolute;
		left: -0.3rem;
		bottom: 0.05rem;
		width: 0.95rem;
		height: 0.8rem;
		background: linear-gradient(#f5b84a, #e0942a);
		clip-path: polygon(0 100%, 100% 0, 100% 100%);
	}

	.st-wheel {
		position: absolute;
		bottom: 0;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		border: 0.2rem solid #2f2a3a;
		background: radial-gradient(circle, #f5d78a 0 24%, #4a342e 26% 100%);
	}

	.st-wheel-a {
		left: 0.55rem;
	}

	.st-wheel-b {
		right: 1.35rem;
	}

	.st-train.chuff .st-wheel,
	.st-train.chuff .st-wheels i {
		animation: st-wheel 520ms linear 1;
	}

	.st-wagons {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: flex-start;
		gap: 0.55rem 0.34rem;
		max-width: 100%;
	}

	.st-wagon {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.st-wagon::before {
		content: '';
		position: absolute;
		left: -0.34rem;
		top: 40%;
		width: 0.34rem;
		height: 0.2rem;
		border-radius: 999px;
		background: #8f5a2e;
		z-index: -1;
	}

	.st-wagon:first-child::before {
		left: -0.5rem;
		width: 0.5rem;
	}

	.st-box {
		width: clamp(2.75rem, 7.5vw, 3.2rem);
		height: clamp(2.75rem, 7.5vw, 3.1rem);
		border-radius: 0.58rem;
		border: 2px solid #d9a04a;
		background-color: #fff6e6;
		background-image: linear-gradient(#fffdf8, #ffefd6);
		color: #7a4a12;
		font-size: 1.65rem;
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.55),
			0 0.22rem 0 #c98a3a;
		z-index: 1;
	}

	.st-box.filled {
		border-color: #3f8f42;
		background-color: #d6f3cd;
		background-image: linear-gradient(#eefbe7, #d6f3cd);
		color: #24592a;
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.5),
			0 0.22rem 0 #6a9f5f;
	}

	.st-box.just {
		animation: st-fill 320ms cubic-bezier(0.2, 1.5, 0.4, 1) 1;
	}

	.st-box.shake {
		border-color: #e4574f;
		background-color: #fde7e5;
		background-image: linear-gradient(#fff3f2, #fbd9d7);
		color: #b93a34;
		animation: st-wobble 420ms ease 1;
	}

	.st-wheels {
		display: flex;
		gap: 0.72rem;
		margin-top: -0.2rem;
		z-index: 0;
	}

	.st-wheels i {
		display: block;
		width: 0.82rem;
		height: 0.82rem;
		border-radius: 50%;
		border: 1.5px solid #2f2a3a;
		background: radial-gradient(circle, #f5d78a 0 26%, #4a342e 28% 100%);
	}

	.st-puff {
		position: absolute;
		left: 0.5rem;
		top: -0.9rem;
		width: 1rem;
		height: 1rem;
		opacity: 0;
		pointer-events: none;
	}

	.st-puff i {
		position: absolute;
		display: block;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.95);
		box-shadow: 0 0.1rem 0 rgba(150, 190, 220, 0.3);
	}

	.st-puff i:nth-child(1) {
		left: 0;
		top: 0;
		width: 0.8rem;
		height: 0.8rem;
	}

	.st-puff i:nth-child(2) {
		left: 0.5rem;
		top: -0.35rem;
		width: 0.62rem;
		height: 0.62rem;
	}

	.st-puff i:nth-child(3) {
		left: -0.45rem;
		top: -0.2rem;
		width: 0.5rem;
		height: 0.5rem;
	}

	.st-puff.show {
		animation: st-puff 780ms ease-out both;
	}

	.st-tray {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.42rem;
		max-width: 100%;
		margin-top: auto;
		padding: 0.5rem 0.65rem;
		border-radius: 0.9rem;
		border: 2px dashed #b97a45;
		background: rgba(255, 247, 230, 0.86);
		box-shadow: 0 0.25rem 0 rgba(110, 70, 30, 0.2);
	}

	.st-tile {
		border-radius: 0.45rem;
		border: 2px dashed #c98a3a;
		background-color: #fff6e2;
		background-image: linear-gradient(#fffdf7, #ffefd2);
		color: #7a4a12;
		box-shadow: 0 0.2rem 0 #c98a3a;
	}

	.st-tile::before {
		content: '';
		position: absolute;
		left: 0.26rem;
		top: 20%;
		bottom: 20%;
		width: 0.16rem;
		border-radius: 999px;
		background: #f0b39a;
	}

	.st-tile.wrong {
		border: 2px solid #e4574f;
		background-color: #fde7e5;
		background-image: linear-gradient(#fff3f2, #fbd9d7);
		color: #b93a34;
		box-shadow: 0 0.2rem 0 #c9483f;
		animation: st-wobble 420ms ease 1;
	}

	.st-tile.just {
		animation: st-snap 320ms cubic-bezier(0.3, 1.4, 0.5, 1) 1;
	}

	@keyframes st-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes st-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(1.8rem);
		}
	}

	@keyframes st-snap {
		0% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.55rem) scale(1.07) rotate(3deg);
		}
		100% {
			transform: translateY(0) scale(1);
		}
	}

	@keyframes st-fill {
		0% {
			transform: scale(0.6);
		}
		60% {
			transform: scale(1.14);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes st-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.28rem) rotate(-4deg);
		}
		45% {
			transform: translateX(0.26rem) rotate(4deg);
		}
		70% {
			transform: translateX(-0.16rem) rotate(-2deg);
		}
	}

	@keyframes st-wheel {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes st-chuff {
		0%,
		100% {
			transform: translateX(0);
		}
		30% {
			transform: translateX(-0.18rem) rotate(-0.6deg);
		}
		65% {
			transform: translateX(0.16rem) rotate(0.5deg);
		}
	}

	@keyframes st-puff {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.4);
		}
		25% {
			opacity: 0.95;
		}
		100% {
			opacity: 0;
			transform: translate(-2rem, -1.9rem) scale(1.5);
		}
	}

	@keyframes st-bunny-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.7rem) scale(1.06) rotate(-4deg);
		}
	}

	@keyframes st-bunny-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.25rem) rotate(-7deg);
		}
		60% {
			transform: translateX(0.22rem) rotate(6deg);
		}
		85% {
			transform: translateX(-0.1rem) rotate(-3deg);
		}
	}

	/* ── C — Spelling garden (sg-) ─────────────────────────────────────────── */
	.sg-scene {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		min-height: 26rem;
		padding: 0.8rem 0.85rem 0.85rem;
		background:
			linear-gradient(180deg, transparent 43%, #b9e08f 43%, #94ce74 80%, #7cc064 100%),
			linear-gradient(180deg, #b5e4ff 0%, #d7f1ff 46%, #eefbff 70%, #f4fce9 100%);
		overflow: hidden;
	}

	.sg-sky {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.sg-sun-rays {
		position: absolute;
		top: -4.8rem;
		left: -4.6rem;
		width: 11rem;
		height: 11rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 214, 100, 0.58) 0deg 9deg,
			transparent 9deg 30deg
		);
		animation: sg-spin 34s linear infinite;
	}

	.sg-sun {
		position: absolute;
		top: -2rem;
		left: -1.8rem;
		width: 5.5rem;
		height: 5.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 45% 45%, #fff3b8, #ffd35c 60%, #f7b733);
		box-shadow: 0 0 2.3rem rgba(255, 205, 80, 0.85);
	}

	.sg-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.3rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.93);
		box-shadow: 0 0.12rem 0 rgba(150, 190, 220, 0.22);
	}

	.sg-cloud::before,
	.sg-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: inherit;
	}

	.sg-cloud::before {
		left: 0.55rem;
		top: -0.6rem;
		width: 1.65rem;
		height: 1.65rem;
	}

	.sg-cloud::after {
		left: 1.9rem;
		top: -0.4rem;
		width: 1.25rem;
		height: 1.25rem;
	}

	.sg-cloud-1 {
		top: 1.2rem;
		right: 6.6rem;
		animation: sg-drift 17s ease-in-out infinite alternate;
	}

	.sg-cloud-2 {
		top: 2.9rem;
		left: 1.1rem;
		scale: 0.68;
		opacity: 0.85;
		animation: sg-drift 22s ease-in-out -8s infinite alternate-reverse;
	}

	.sg-tuft {
		position: absolute;
		bottom: 26%;
		width: 1.5rem;
		height: 1.1rem;
		background: #6cb254;
		clip-path: polygon(0 100%, 22% 30%, 40% 100%, 62% 0, 78% 100%, 100% 42%, 100% 100%);
		opacity: 0.85;
	}

	.sg-tuft-1 {
		left: 4%;
	}

	.sg-tuft-2 {
		right: 6%;
		scale: 0.85;
	}

	.sg-tuft-3 {
		left: 22%;
		scale: 0.7;
		opacity: 0.7;
	}

	.sg-leaf {
		position: absolute;
		width: 1.7rem;
		height: 1rem;
		border-radius: 100% 0 100% 0;
		background: linear-gradient(135deg, #8fd277, #5da85f);
		box-shadow: 0 0.1rem 0 rgba(40, 90, 40, 0.2);
		transform-origin: 0 100%;
		animation: sg-sway 3.6s ease-in-out infinite;
	}

	.sg-leaf-1 {
		top: 5.4rem;
		left: 0.6rem;
		rotate: 18deg;
	}

	.sg-leaf-2 {
		top: 4.9rem;
		right: 0.8rem;
		rotate: -160deg;
		animation-delay: -1.4s;
	}

	.sg-can-wrap {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 5.6rem;
		margin-top: 0.1rem;
	}

	.sg-can {
		position: relative;
		width: 4.6rem;
		height: 3.9rem;
		margin-top: 0.7rem;
		scale: 1.12;
		transform-origin: 50% 100%;
	}

	.sg-can-body {
		position: absolute;
		left: 0.3rem;
		bottom: 0;
		width: 3.5rem;
		height: 2.9rem;
		border: 2px solid #3f8fc4;
		border-radius: 0.8rem 0.8rem 0.95rem 0.95rem;
		background: linear-gradient(#9ed7f8, #5fb0e3);
		box-shadow:
			inset 0 0.25rem 0 rgba(255, 255, 255, 0.45),
			0 0.2rem 0 rgba(60, 120, 170, 0.35);
	}

	.sg-can-body::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 42%;
		height: 0.28rem;
		background: rgba(255, 255, 255, 0.45);
	}

	.sg-can-handle {
		position: absolute;
		right: -0.85rem;
		top: 0.3rem;
		width: 2.1rem;
		height: 2.25rem;
		border: 0.4rem solid #4a9fd4;
		border-left: none;
		border-radius: 0 1.2rem 1.2rem 0;
	}

	.sg-can-spout {
		position: absolute;
		left: -1.5rem;
		bottom: 1.05rem;
		z-index: 1;
		width: 2.05rem;
		height: 0.7rem;
		border: 2px solid #3f8fc4;
		border-radius: 0.5rem;
		background: #6fbbea;
		transform-origin: right center;
		rotate: -24deg;
	}

	.sg-can-spout::before {
		content: '';
		position: absolute;
		left: -0.5rem;
		top: -0.34rem;
		width: 0.9rem;
		height: 1.25rem;
		border: 2px solid #3f8fc4;
		border-radius: 0.45rem;
		background: #f5c24a;
	}

	.sg-sign {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: center;
		margin-left: -0.55rem;
		padding: 0.22rem 0.85rem 0.14rem;
		border: 2.5px solid #d9b06c;
		border-radius: 0.85rem;
		background-color: #fffaf0;
		background-image: linear-gradient(#fffdf8, #fff2da);
		box-shadow: 0 0.25rem 0 #c99a5a;
		rotate: -2deg;
	}

	.sg-pic {
		display: block;
		font-size: 2.5rem;
		line-height: 1.15;
		filter: drop-shadow(0 0.12rem 0.14rem rgba(120, 80, 40, 0.18));
	}

	.sg-bunny {
		position: absolute;
		top: 0.6rem;
		right: 0.6rem;
		z-index: 3;
		width: 4.9rem;
		height: 5rem;
		pointer-events: none;
	}

	.sg-bunny-face {
		display: block;
		width: 100%;
		height: 100%;
		transform-origin: 50% 90%;
	}

	.sg-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.sg-hat {
		position: absolute;
		left: 50%;
		top: -0.12rem;
		z-index: 2;
		width: 3.45rem;
		height: 1.25rem;
		border-radius: 50%;
		background: radial-gradient(ellipse at 50% 62%, #f7d98a 0 55%, #e9bd62 56% 100%);
		box-shadow: 0 0.1rem 0 #c99a4a;
		transform: translateX(-50%) rotate(-3deg);
	}

	.sg-hat::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.52rem;
		width: 1.7rem;
		height: 1rem;
		border-radius: 0.7rem 0.7rem 0.2rem 0.2rem;
		background: linear-gradient(#f7d98a, #e9bd62);
		transform: translateX(-50%);
	}

	.sg-hat::after {
		content: '';
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		bottom: 0.28rem;
		height: 0.22rem;
		border-radius: 999px;
		background: #e4574f;
	}

	.sg-bunny.oops .sg-bunny-face {
		animation: sg-bunny-oops 420ms ease 1;
	}

	.sg-bunny.cheer .sg-bunny-face {
		animation: sg-bunny-hop 520ms ease 2;
	}

	.sg-row {
		position: relative;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: flex-end;
		gap: 2.3rem 0.55rem;
		max-width: 100%;
		margin-top: 3rem;
		padding: 1.95rem 0.35rem 0.55rem;
	}

	.sg-plot {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
	}

	.sg-box {
		width: clamp(2.75rem, 7.5vw, 3.1rem);
		height: clamp(2.9rem, 7.5vw, 3.3rem);
		border: 2px solid #b5612f;
		border-radius: 0.38rem 0.38rem 1rem 1rem;
		background-color: #ec9f64;
		background-image: linear-gradient(#f6b37c, #e08d52);
		color: #fff9ef;
		font-size: 1.7rem;
		box-shadow:
			inset 0 0.3rem 0 rgba(255, 255, 255, 0.3),
			0 0.22rem 0 #a8552a;
	}

	.sg-box::before {
		content: '';
		position: absolute;
		left: -0.16rem;
		right: -0.16rem;
		top: -0.28rem;
		height: 0.58rem;
		border-radius: 0.35rem;
		background: inherit;
		border: inherit;
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.26);
		transition:
			background-color 160ms ease,
			border-color 160ms ease;
	}

	.sg-box.filled {
		border-color: #3f8f42;
		background-color: #d6f3cd;
		background-image: linear-gradient(#eefbe7, #cdecc0);
		color: #24592a;
		box-shadow:
			inset 0 0.3rem 0 rgba(255, 255, 255, 0.42),
			0 0.22rem 0 #6a9f5f;
	}

	.sg-box.just {
		animation: sg-fill 320ms cubic-bezier(0.2, 1.5, 0.4, 1) 1;
	}

	.sg-box.shake {
		border-color: #e4574f;
		background-color: #fde7e5;
		background-image: linear-gradient(#fff3f2, #fbd9d7);
		color: #b93a34;
		animation: sg-wobble 420ms ease 1;
	}

	.sg-sprout {
		position: absolute;
		right: -0.18rem;
		top: -0.5rem;
		z-index: 3;
		width: 0.85rem;
		height: 0.52rem;
		border-radius: 100% 0 100% 0;
		background: linear-gradient(135deg, #8fd277, #5da85f);
		rotate: -24deg;
		animation: sg-sprout 340ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sg-sprout.just {
		animation: sg-sprout 340ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sg-flower {
		position: absolute;
		left: 50%;
		top: -1.5rem;
		z-index: 2;
		width: 1.5rem;
		height: 1.5rem;
		margin-left: -0.75rem;
		opacity: 0;
		transform: scale(0);
		pointer-events: none;
		background:
			radial-gradient(circle at 50% 50%, #ffd66e 0 26%, transparent 27%),
			radial-gradient(circle at 50% 12%, var(--fc) 0 30%, transparent 31%),
			radial-gradient(circle at 88% 42%, var(--fc) 0 30%, transparent 31%),
			radial-gradient(circle at 72% 86%, var(--fc) 0 30%, transparent 31%),
			radial-gradient(circle at 28% 86%, var(--fc) 0 30%, transparent 31%),
			radial-gradient(circle at 12% 42%, var(--fc) 0 30%, transparent 31%);
	}

	.sg-flower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 100%;
		width: 0.16rem;
		height: 0.85rem;
		margin-left: -0.08rem;
		border-radius: 999px;
		background: #4f9a4f;
	}

	.sg-plot.bloom .sg-flower {
		opacity: 1;
		transform: scale(1);
		animation: sg-bloom 520ms cubic-bezier(0.2, 1.5, 0.4, 1) both;
		animation-delay: calc(var(--i, 0) * 70ms);
	}

	.sg-tray {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.42rem;
		max-width: 100%;
		margin-top: auto;
		padding: 0.5rem 0.65rem;
		border-radius: 1rem;
		border: 2px dashed rgba(255, 255, 255, 0.78);
		background: rgba(255, 255, 255, 0.28);
	}

	.sg-tile {
		border-radius: 0.55rem 0.55rem 0.78rem 0.78rem;
		border: 2px solid #7fb069;
		background-color: #fffaf0;
		background-image: linear-gradient(#fffefa, #fff2d8);
		color: #2f6b3a;
		box-shadow: 0 0.22rem 0 #5a8f4a;
	}

	.sg-tile::before {
		content: '';
		position: absolute;
		top: 0.22rem;
		left: 50%;
		width: 0.26rem;
		height: 0.26rem;
		margin-left: -0.13rem;
		border-radius: 50%;
		background: #b98a5a;
	}

	.sg-tile.wrong {
		border-color: #e4574f;
		background-color: #fde7e5;
		background-image: linear-gradient(#fff3f2, #fbd9d7);
		color: #b93a34;
		box-shadow: 0 0.22rem 0 #c9483f;
		animation: sg-wobble 420ms ease 1;
	}

	.sg-tile.just {
		animation: sg-drop 340ms cubic-bezier(0.3, 1.4, 0.5, 1) 1;
	}

	@keyframes sg-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes sg-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(-1.7rem);
		}
	}

	@keyframes sg-sway {
		0%,
		100% {
			rotate: 14deg;
		}
		50% {
			rotate: 26deg;
		}
	}

	@keyframes sg-drop {
		0% {
			transform: translateY(-0.5rem) scale(0.94);
		}
		50% {
			transform: translateY(0.2rem) scale(1.08);
		}
		100% {
			transform: translateY(0) scale(1);
		}
	}

	@keyframes sg-fill {
		0% {
			transform: scale(0.6);
		}
		60% {
			transform: scale(1.14);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes sg-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.28rem) rotate(-4deg);
		}
		45% {
			transform: translateX(0.26rem) rotate(4deg);
		}
		70% {
			transform: translateX(-0.16rem) rotate(-2deg);
		}
	}

	@keyframes sg-sprout {
		0% {
			transform: scale(0.2) rotate(-30deg);
			opacity: 0;
		}
		65% {
			transform: scale(1.2) rotate(0deg);
			opacity: 1;
		}
		100% {
			transform: scale(1) rotate(0deg);
			opacity: 1;
		}
	}

	@keyframes sg-bloom {
		0% {
			transform: scale(0.15);
			opacity: 0;
		}
		65% {
			transform: scale(1.18);
			opacity: 1;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes sg-bunny-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.7rem) scale(1.06) rotate(-4deg);
		}
	}

	@keyframes sg-bunny-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.25rem) rotate(-7deg);
		}
		60% {
			transform: translateX(0.22rem) rotate(6deg);
		}
		85% {
			transform: translateX(-0.1rem) rotate(-3deg);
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
	.sp-stage[data-phase='done'] {
		background: transparent;
	}

	.proto-done {
		position: relative;
		text-align: center;
		padding: 0.85rem 0.4rem 0.9rem;
	}

	.sp-win-art {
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

	.sp-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.sp-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sp-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.sp-win-stars span:nth-child(2) {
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
			padding: 0.65rem 0.55rem 4.4rem;
		}
		.proto-tabs {
			grid-template-columns: minmax(0, 1fr);
		}
		.proto-banner {
			padding: 0.95rem 0.95rem;
		}
		.proto-banner h1 {
			font-size: 1.4rem;
		}
		.proto-play-card {
			padding: 0.8rem 0.6rem 0.65rem;
		}
		.proto-title {
			font-size: 1.5rem;
		}
		.proto-sub {
			font-size: 0.8rem;
		}
		.sp-prompt {
			font-size: 1rem;
		}
		.sp-tap {
			font-size: 0.84rem;
		}
		.feedback {
			font-size: 1.2rem;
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
		.cue-grid {
			grid-template-columns: repeat(5, minmax(0, 1fr));
			gap: 0.35rem;
		}

		/* A mobile */
		.cb-scene {
			min-height: 0;
			padding: 3.95rem 0.55rem 0.7rem;
		}
		.cb-sun {
			width: 3.8rem;
			height: 3.8rem;
			top: -1.2rem;
			left: -1.1rem;
		}
		.cb-sun-rays {
			width: 7.4rem;
			height: 7.4rem;
			top: -3rem;
			left: -2.8rem;
		}
		.cb-cloud-1 {
			top: 0.55rem;
			right: 5.2rem;
			scale: 0.72;
		}
		.cb-cloud-2 {
			display: none;
		}
		.cb-window {
			top: 0.5rem;
			right: 0.45rem;
			width: 3.9rem;
			height: 3.1rem;
			border-width: 0.26rem;
		}
		.cb-bunting {
			display: none;
		}
		.cb-bunny {
			left: 0.5rem;
			top: 0.35rem;
			bottom: auto;
			width: 3.3rem;
			height: 3.3rem;
		}
		.cb-pointer {
			right: -1.25rem;
			width: 1.8rem;
			height: 0.26rem;
			rotate: -10deg;
		}
		.cb-easel {
			width: 100%;
			margin-top: 0;
			padding-bottom: 1.9rem;
		}
		.cb-legs {
			height: 2.1rem;
		}
		.cb-legs i {
			height: 2.4rem;
			width: 0.44rem;
		}
		.cb-board {
			gap: 0.45rem;
			padding: 0.7rem 0.45rem 1.15rem;
			border-width: 0.32rem;
			border-radius: 0.8rem;
		}
		.cb-pic {
			font-size: 2.2rem;
		}
		.cb-pic-card {
			padding: 0.2rem 0.8rem 0.16rem;
		}
		.cb-tray {
			margin-top: 0.35rem;
			gap: 0.36rem;
			padding: 0.42rem 0.45rem;
		}
		.sp-stage[data-length='6'] .cb-boxes {
			max-width: 9.6rem;
		}
		.cb-floor {
			height: 5rem;
		}

		/* B mobile */
		.st-scene {
			min-height: 0;
			padding: 0.65rem 0.55rem 0.7rem;
		}
		.st-sun {
			width: 3.8rem;
			height: 3.8rem;
			top: -1.1rem;
			right: -1rem;
		}
		.st-sun-rays {
			width: 7.4rem;
			height: 7.4rem;
			top: -2.9rem;
			right: -2.7rem;
		}
		.st-cloud-2 {
			display: none;
		}
		.st-cloud-1 {
			top: 0.8rem;
			left: 0.6rem;
			scale: 0.75;
		}
		.st-sign-board {
			padding: 0.2rem 0.8rem 0.14rem;
		}
		.st-pic {
			font-size: 2.2rem;
		}
		.st-sign-post {
			height: 0.85rem;
		}
		.st-bunny {
			top: 0.3rem;
			right: 0.35rem;
			width: 3.5rem;
			height: 3.8rem;
		}
		.st-cap {
			width: 1.9rem;
			height: 0.88rem;
			top: -0.22rem;
		}
		.st-cap::after {
			left: 1.05rem;
			width: 0.85rem;
			height: 0.24rem;
		}
		.st-flag {
			left: -0.6rem;
			height: 1.9rem;
		}
		.st-flag::after {
			width: 0.78rem;
			height: 0.52rem;
		}
		.st-train {
			gap: 0.9rem 0.24rem;
			margin-top: 0.55rem;
		}
		.st-engine {
			width: 3.3rem;
			height: 3.85rem;
			margin-right: 0.1rem;
			margin-bottom: 0.22rem;
			scale: 0.8;
			transform-origin: 50% 100%;
		}
		.st-wagons {
			display: contents;
		}
		.sp-stage[data-length='5'] .st-train,
		.sp-stage[data-length='6'] .st-train {
			max-width: 12.6rem;
		}
		.st-tray {
			margin-top: 0.55rem;
			gap: 0.34rem;
			padding: 0.42rem 0.45rem;
		}

		/* C mobile */
		.sg-scene {
			min-height: 0;
			padding: 0.65rem 0.55rem 0.7rem;
		}
		.sg-sun {
			width: 3.8rem;
			height: 3.8rem;
			top: -1.2rem;
			left: -1.1rem;
		}
		.sg-sun-rays {
			width: 7.6rem;
			height: 7.6rem;
			top: -3.1rem;
			left: -2.9rem;
		}
		.sg-cloud-1 {
			top: 0.6rem;
			right: 4.2rem;
			scale: 0.72;
		}
		.sg-cloud-2 {
			display: none;
		}
		.sg-leaf {
			display: none;
		}
		.sg-can-wrap {
			min-height: 4.6rem;
		}
		.sg-can {
			scale: 0.86;
			transform-origin: 100% 100%;
		}
		.sg-pic {
			font-size: 2.2rem;
		}
		.sg-sign {
			padding: 0.18rem 0.7rem 0.12rem;
		}
		.sg-bunny {
			top: 0.35rem;
			right: 0.35rem;
			width: 3.6rem;
			height: 3.8rem;
		}
		.sg-hat {
			width: 2.55rem;
			height: 0.92rem;
		}
		.sg-hat::before {
			width: 1.25rem;
			height: 0.74rem;
			top: -0.4rem;
		}
		.sg-row {
			gap: 2.2rem 0.36rem;
			margin-top: 0.4rem;
			padding: 1.85rem 0.15rem 0.5rem;
		}
		.sp-stage[data-length='6'] .sg-row {
			max-width: 10.4rem;
		}
		.sg-tray {
			margin-top: 0.55rem;
			gap: 0.34rem;
			padding: 0.42rem 0.45rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.sp-pip,
		.feedback,
		.sp-tile,
		.sp-box,
		.sg-flower,
		.sg-sprout,
		.cb-sun-rays,
		.cb-cloud,
		.cb-bunny-face,
		.cb-underline,
		.cb-tile,
		.cb-box,
		.st-sun-rays,
		.st-cloud,
		.st-bunny-face,
		.st-train,
		.st-wheel,
		.st-wheels i,
		.st-puff,
		.st-tile,
		.st-box,
		.sg-sun-rays,
		.sg-cloud,
		.sg-leaf,
		.sg-bunny-face,
		.sg-tile,
		.sg-box,
		.sp-spark {
			animation: none !important;
			transition: none !important;
		}
		.sp-burst {
			display: none;
		}
		.st-puff {
			opacity: 0;
		}
	}
</style>
