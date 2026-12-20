<script lang="ts">
	/**
	 * Spell the word — Spelling garden.
	 * A sunny garden turns spelling into planting: the picture sits on a
	 * watering-can sign, empty flower pots wait in a row (one per letter) and
	 * letter seed cards lie on the grass. Tapping the next letter drops its
	 * seed into the next pot green with a little leaf; a wrong letter wobbles
	 * coral for a 900 ms lock (no fail state, misses counted, typed progress
	 * kept). A completed word blooms a flower on every pot with six sparks,
	 * holds for 1040 ms while the honey pip waits, then fills and advances.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_SPELL_LEVEL,
		getSpellLevel,
		pickRounds,
		type SpellLocale,
		type SpellRound
	} from '#lib/spell-word.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SETTLE_MS = 400;
	const SPARKS = [
		{ x: '-2.3rem', y: '-1.7rem', r: '-28deg', d: 0 },
		{ x: '2.1rem', y: '-1.8rem', r: '22deg', d: 40 },
		{ x: '-2.2rem', y: '1.4rem', r: '18deg', d: 80 },
		{ x: '2.3rem', y: '1.3rem', r: '-22deg', d: 30 },
		{ x: '0.2rem', y: '-2.4rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.2rem', r: '-12deg', d: 55 }
	] as const;
	const FLOWER_COLORS = ['#f47c8c', '#f5a623', '#9b7ed9', '#5aa9e6', '#e4574f', '#f4a3a3'];

	let rounds = $state<SpellRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let typed = $state(0);
	let usedIndices = $state<number[]>([]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongIndex = $state<number | null>(null);
	let justIndex = $state<number | null>(null);
	let justSlot = $state<number | null>(null);
	let sparkKey = $state(0);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let syncedLocale = $state<SpellLocale | null>(null);
	let reduced = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let settleTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getSpellLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const letters = $derived(current?.letters ?? []);
	const wordLen = $derived(letters.length);
	const wordDone = $derived(wordLen > 0 && typed >= wordLen);
	const nextSlot = $derived(typed);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const hintsVisible = $derived(stage >= 1 && feedback !== 'wrong' && !won && current !== null);
	const hintLetter = $derived(
		hintsVisible && stage === 2 && nextSlot < wordLen && current ? letters[nextSlot] : null
	);
	const showSparks = $derived(feedback === 'correct' && !reduced && !won);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/spell-word', { locale }));
	const nextHref = $derived(localizeHref(`/play/spell-word/${levelNumber + 1}`, { locale }));

	function clearIdleTimer(): void {
		if (idleTimer) {
			clearTimeout(idleTimer);
			idleTimer = null;
		}
	}
	function clearWrongTimer(): void {
		if (wrongTimer) {
			clearTimeout(wrongTimer);
			wrongTimer = null;
		}
	}
	function clearSettleTimer(): void {
		if (settleTimer) {
			clearTimeout(settleTimer);
			settleTimer = null;
		}
	}
	function clearHoldTimer(): void {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = null;
		}
	}
	function clearRoundTimers(): void {
		clearWrongTimer();
		clearSettleTimer();
		clearHoldTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}
	function resetMarks(): void {
		feedback = null;
		wrongIndex = null;
		justIndex = null;
		justSlot = null;
	}
	function poke(): void {
		clearIdleTimer();
		if (won) return;
		idleTimer = setTimeout(() => {
			idleTimer = null;
			if (alive && !won) idleHint = true;
		}, IDLE_MS);
	}
	function startRound(): void {
		clearRoundTimers();
		resetMarks();
		typed = 0;
		usedIndices = [];
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}
	function startLevel(): void {
		if (!config) return;
		clearTimers();
		rounds = pickRounds(config, locale as SpellLocale);
		roundIndex = 0;
		pips = Array.from({ length: rounds.length }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: 3 }, () => false);
		typed = 0;
		usedIndices = [];
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['spell-word'].cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config && (syncedLevel !== levelNumber || syncedLocale !== locale)) {
			syncedLevel = levelNumber;
			syncedLocale = locale as SpellLocale;
			syncLevel();
		}
	});

	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		return () => query.removeEventListener('change', onChange);
	});

	function askForHelp(): void {
		if (won || rounds === null || current === null) return;
		manualHints += 1;
		poke();
	}

	function pickLetter(trayIndex: number): void {
		if (!alive || won || !current || feedback === 'wrong' || wordDone) return;
		if (usedIndices.includes(trayIndex)) return;
		const ch = current.tray[trayIndex];
		if (ch === undefined) return;
		const slot = nextSlot;
		if (slot >= wordLen) return;
		poke();
		if (ch === letters[slot]) {
			clearWrongTimer();
			clearSettleTimer();
			const nextTyped = typed + 1;
			usedIndices = [...usedIndices, trayIndex];
			typed = nextTyped;
			justIndex = trayIndex;
			justSlot = slot;
			wrongIndex = null;
			feedback = 'correct';
			sparkKey += 1;
			if (nextTyped >= wordLen) {
				const snapshot = rounds;
				const roundAt = roundIndex;
				const lastRound = snapshot !== null && roundAt + 1 >= snapshot.length;
				playSfx('correct');
				holdTimer = setTimeout(() => {
					holdTimer = null;
					if (!alive) return;
					pips = pips.map((done, index) => (index === roundAt ? true : done));
					resetMarks();
					if (lastRound) {
						won = true;
						playSfx('win');
						clearIdleTimer();
						clearRoundTimers();
						const progress = loadProgress(localStorage);
						clearLevel(progress, 'spell-word', levelNumber);
						saveProgress(progress, localStorage);
					} else {
						roundIndex = roundAt + 1;
						startRound();
					}
				}, ADVANCE_MS);
			} else {
				playSfx('place');
				settleTimer = setTimeout(() => {
					settleTimer = null;
					if (!alive) return;
					if (feedback === 'correct') {
						feedback = null;
						justIndex = null;
						justSlot = null;
					}
				}, SETTLE_MS);
			}
		} else {
			clearSettleTimer();
			clearWrongTimer();
			misses += 1;
			wrongIndex = trayIndex;
			justIndex = null;
			justSlot = null;
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongIndex = null;
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

{#snippet sparks()}
	<div class="sp-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<span
				class="sp-spark"
				style={`--dx:${spark.x};--dy:${spark.y};--rot:${spark.r};--d:${spark.d}ms`}
			></span>
		{/each}
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.spell_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="sp-prompt">…</p>
	</div>
{:else if !unlocked}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card win">
		<div class="win-art" aria-hidden="true"><span style="font-size: 3.5rem;">🔒</span></div>
		<h2>{m.level({ n: levelNumber })} — {m.locked()}</h2>
		<p class="cheer">{m.lockedDetail({ n: levelNumber - 1 })}</p>
		<div class="actions">
			<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
		</div>
	</div>
{:else}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<div class="sp-wrap">
			{#if current && rounds}
				{#if !won}
					<div class="game-top">
						<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
						<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
					</div>
					<p class="sp-prompt">{m.spell_prompt()}</p>
					<p class="sp-helper">{m.spell_garden_hint()}</p>
					<p class="sp-tap">{m.spell_tap()}</p>
					<div class="sp-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="sp-pip" class:full={done}></span>
						{/each}
					</div>
				{/if}

				{#if won && !reduced}
					<Confetti />
				{/if}

				<div
					class="sp-stage sg-stage"
					class:good={feedback === 'correct'}
					data-phase={won ? 'done' : 'spell'}
					data-board={won ? rounds.length : roundIndex + 1}
					data-word={current.word}
					data-typed={typed}
					data-length={wordLen}
					data-feedback={won ? '' : (feedback ?? '')}
				>
					{#if won}
						<div class="win sg-win">
							<div class="sg-win-art" aria-hidden="true">
								<span class="sg-win-cue"><FruitArt fruit="apple" i={0} /></span>
								<span class="sg-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
							</div>
							<h2>{m.levelComplete()}</h2>
							<p class="cheer">{m.cheer()}</p>
							<div class="sg-win-stars" aria-hidden="true">
								<span>★</span><span>★</span><span>★</span>
							</div>
							{#if levelNumber >= MAX_SPELL_LEVEL}
								<p>{m.finishGame()}</p>
							{/if}
							<div class="actions">
								{#if levelNumber < MAX_SPELL_LEVEL}
									<a class="btn" href={nextHref}>{m.nextLevel()}</a>
								{/if}
								<button class="btn secondary" type="button" onclick={startLevel}>
									{m.replay()}
								</button>
								<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
							</div>
						</div>
					{:else}
						{#key roundIndex}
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
											class:filled={slot < typed}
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
												class:filled={slot < typed}
												class:just={feedback === 'correct' && justSlot === slot}
												class:shake={feedback === 'wrong' && slot === nextSlot}
												data-box
												data-slot={slot}
												data-filled={slot < typed ? 'true' : 'false'}
											>
												{slot < typed ? letters[slot] : ''}
											</span>
											{#if slot < typed}
												<span
													class="sg-sprout"
													class:just={feedback === 'correct' && justSlot === slot}
													aria-hidden="true"
												></span>
											{/if}
										</div>
									{/each}
									{#if showSparks}
										{#key sparkKey}
											{@render sparks()}
										{/key}
									{/if}
								</div>
								<div class="sg-tray" role="group" aria-label={m.spell_tap()}>
									{#each current.tray as ch, index (index)}
										{@const used = usedIndices.includes(index)}
										<button
											class="sp-tile sg-tile"
											class:used
											class:wrong={feedback === 'wrong' && wrongIndex === index}
											class:just={feedback === 'correct' && justIndex === index}
											class:hint={hintLetter !== null && !used && ch === hintLetter}
											type="button"
											data-letter={ch}
											data-index={index}
											disabled={used || feedback === 'wrong' || wordDone}
											onclick={() => pickLetter(index)}
										>
											{ch}
										</button>
									{/each}
								</div>
							</div>
						{/key}
					{/if}
				</div>

				{#if !won}
					<p
						class="feedback sp-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						data-feedback={feedback ?? ''}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					{#if hintsVisible}
						<div class="hint-box sp-hint">
							{#if stage === 1}
								{m.spell_garden_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				{/if}
			{:else}
				<p class="sp-prompt">…</p>
			{/if}
		</div>
	</div>
{/if}

<style>
	.sp-wrap {
		max-width: 46rem;
		margin: 0.25rem auto 0;
	}

	.sp-prompt {
		margin: 0.35rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.sp-helper {
		margin: 0.45rem auto 0.1rem;
		max-width: 36rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.86rem;
		font-weight: 700;
		text-align: center;
		line-height: 1.35;
	}

	.sp-tap {
		margin: 0.3rem 0 0;
		text-align: center;
		font-size: 0.95rem;
		font-weight: 700;
		color: var(--ink-soft);
	}

	.sp-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.5rem auto 0.55rem;
		padding: 0.28rem 0.55rem;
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

	.sp-feedback {
		margin: 0.55rem 0 0.1rem;
		min-height: 2rem;
		font-size: 1.35rem;
	}

	.sp-hint {
		margin-top: 0.85rem;
	}

	/* ── Stage, boxes, tiles, sparks ───────────────────────────────────────── */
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

	/* ── Spelling garden (sg-) ─────────────────────────────────────────────── */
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

	.sg-tile.hint {
		border-color: #f5a623;
		background-color: #fff6dd;
		background-image: linear-gradient(#fffdf2, #ffeec4);
		box-shadow:
			0 0.22rem 0 #c4841a,
			0 0 0 3px rgba(245, 166, 35, 0.28);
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

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.sg-win {
		position: relative;
		padding: 0.85rem 0.4rem 0.9rem;
	}

	.sg-win-art {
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

	.sg-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.sg-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sg-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.sg-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.sg-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.sp-prompt {
			font-size: 1.55rem;
		}
		.sp-helper {
			font-size: 0.8rem;
		}
		.sp-tap {
			font-size: 0.86rem;
		}
		.sp-feedback {
			font-size: 1.2rem;
		}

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

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.sp-pip,
		.sp-feedback,
		.sp-tile,
		.sp-box,
		.sp-spark,
		.sg-sun-rays,
		.sg-cloud,
		.sg-leaf,
		.sg-bunny-face,
		.sg-tile,
		.sg-box,
		.sg-flower,
		.sg-sprout {
			animation: none !important;
			transition: none !important;
		}
		.sp-burst {
			display: none;
		}
		.sp-tile:not(:disabled):hover,
		.sp-tile:not(:disabled):active {
			transform: none;
		}
	}
</style>
