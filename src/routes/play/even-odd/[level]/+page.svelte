<script lang="ts">
	/**
	 * Even or odd — Cozy farmhouse porch.
	 * A sunny farmhouse porch with a sky window, wooden plank wall and floor,
	 * a swaying hanging plant, welcome mat and a little bench with tools turns
	 * even/odd into packing buddy pairs. The child taps one fruit in the wooden
	 * crate and then another (honey ring + pair flight, 240 ms guard) to pack a
	 * buddy pair into the honey-wood buddy tray; the bunny peeks beside the
	 * crate. Once 0 or 1 lonely fruit is left the greyed wooden Even / Odd
	 * porch signs wake: a right sign greens, glows the pair cards, bursts six
	 * sparks and holds 1040 ms while the honey pip waits; a wrong sign shakes
	 * coral for a 900 ms lock (no fail state, misses counted). Finishing all
	 * three rounds clears the level and saves progress. Only shared realistic
	 * fruit stickers and bunny face.happy are used.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_EVEN_ODD_LEVEL,
		EVEN_ODD_ROUNDS,
		getEvenOddLevel,
		pickRounds,
		type EvenOddId,
		type EvenOddRound
	} from '#lib/even-odd.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const PACK_MS = 240;
	const ROUND_FRUITS = ['apple', 'banana', 'watermelon'] as const;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	interface PairCard {
		id: number;
		a: number;
		b: number;
	}

	let rounds = $state<EvenOddRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: EVEN_ODD_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongChoice = $state<EvenOddId | null>(null);
	let rightChoice = $state<EvenOddId | null>(null);
	let selected = $state<number | null>(null);
	let packed = $state<number[]>([]);
	let cards = $state<PairCard[]>([]);
	let pairBusy = $state(false);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let nextCard = 0;
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let pairTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getEvenOddLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const fruit = $derived(ROUND_FRUITS[roundIndex % ROUND_FRUITS.length]);
	const left = $derived(current ? Math.max(0, current.count - packed.length) : 0);
	const ready = $derived(current !== null && left <= 1);
	const awake = $derived(ready && !pairBusy);
	const remaining = $derived(
		current
			? Array.from({ length: current.count }, (_, i) => i).filter((i) => !packed.includes(i))
			: []
	);
	const correct = $derived(feedback === 'correct' && rightChoice !== null);
	const phase = $derived(
		correct ? ('done' as const) : awake ? ('answer' as const) : ('pair' as const)
	);
	const answersLocked = $derived(won || !awake || feedback !== null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const lookCrate = $derived(
		stage === 1 && feedback === null && !won && current !== null && !ready
	);
	const hintSign = $derived(
		stage === 2 && feedback === null && !won && current !== null && awake ? current.answer : null
	);
	const stageFeedback = $derived(feedback ?? '');

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/even-odd', { locale }));
	const nextHref = $derived(localizeHref(`/play/even-odd/${levelNumber + 1}`, { locale }));

	function clearIdleTimer(): void {
		if (idleTimer) {
			clearTimeout(idleTimer);
			idleTimer = null;
		}
	}
	function clearPairTimer(): void {
		if (pairTimer) {
			clearTimeout(pairTimer);
			pairTimer = null;
		}
	}
	function clearHoldTimer(): void {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = null;
		}
	}
	function clearWrongTimer(): void {
		if (wrongTimer) {
			clearTimeout(wrongTimer);
			wrongTimer = null;
		}
	}
	function clearRoundTimers(): void {
		clearPairTimer();
		clearHoldTimer();
		clearWrongTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}
	function resetBoard(): void {
		clearRoundTimers();
		feedback = null;
		wrongChoice = null;
		rightChoice = null;
		selected = null;
		packed = [];
		cards = [];
		pairBusy = false;
		nextCard = 0;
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
		resetBoard();
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}
	function startLevel(): void {
		if (!config) return;
		clearTimers();
		rounds = pickRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: EVEN_ODD_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: EVEN_ODD_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetBoard();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['even-odd'].cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config && syncedLevel !== levelNumber) {
			syncedLevel = levelNumber;
			syncLevel();
		}
	});

	function askForHelp(): void {
		if (won || rounds === null || current === null || feedback !== null || pairBusy) return;
		manualHints += 1;
		poke();
	}

	// ── Buddy pairing: tap one fruit, then another to pack a pair ───────────
	function tapFruit(index: number): void {
		if (!alive || won || rounds === null || current === null) return;
		if (feedback !== null || pairBusy || ready) return;
		if (packed.includes(index)) return;
		poke();
		if (selected === index) {
			selected = null;
			return;
		}
		if (selected === null) {
			selected = index;
			return;
		}
		const first = selected;
		const id = nextCard;
		nextCard += 1;
		selected = null;
		cards = [...cards, { id, a: first, b: index }];
		packed = [...packed, first, index];
		pairBusy = true;
		playSfx('tap');
		clearPairTimer();
		pairTimer = setTimeout(() => {
			pairTimer = null;
			if (!alive) return;
			pairBusy = false;
		}, PACK_MS);
	}

	// ── Porch signs: only awake once pairing is complete ────────────────────
	function pickAnswer(choice: EvenOddId): void {
		if (!alive || won || rounds === null || current === null) return;
		if (feedback !== null || pairBusy || !ready) return;
		poke();
		const snapshot = rounds;
		const roundAtPick = roundIndex;
		if (choice === current.answer) {
			rightChoice = choice;
			wrongChoice = null;
			feedback = 'correct';
			selected = null;
			playSfx('correct');
			const lastRound = roundAtPick + 1 >= snapshot.length;
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAtPick ? true : done));
				resetBoard();
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'even-odd', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtPick + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			rightChoice = null;
			wrongChoice = choice;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			clearWrongTimer();
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongChoice = null;
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.evenodd_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="eo-prompt">…</p>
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
		<div class="eo-wrap">
			{#if !won}
				<div class="game-top">
					<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
					<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
				</div>
				{#if current && rounds}
					<p class="eo-prompt">{m.evenodd_prompt()}</p>
					<p class="eo-help-line">{m.evenodd_porch_hint()}</p>
					<div class="eo-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="eo-pip" class:full={done}></span>
						{/each}
					</div>

					<div
						class="eo-stage"
						class:good={correct}
						class:wrong={feedback === 'wrong'}
						data-phase={phase}
						data-feedback={stageFeedback}
						data-board={roundIndex + 1}
						data-count={current.count}
						data-answer={current.answer}
						data-paired={cards.length}
						data-left={left}
						data-selected={selected === null ? 'none' : String(selected)}
					>
						<div class="eo-scene" aria-hidden="true">
							<div class="eo-wall"></div>
							<div class="eo-window">
								<span class="eo-sun"></span>
								<span class="eo-cloud c1"></span>
								<span class="eo-cloud c2"></span>
								<span class="eo-window-bar v"></span>
								<span class="eo-window-bar h"></span>
							</div>
							<span class="eo-hanging">
								<span class="eo-hang-cord"></span>
								<span class="eo-hang-pot"></span>
								<span class="eo-hang-leaf l1"></span>
								<span class="eo-hang-leaf l2"></span>
								<span class="eo-hang-leaf l3"></span>
							</span>
							<div class="eo-floor"></div>
							<span class="eo-mat"></span>
							<span class="eo-bench">
								<span class="eo-bench-top"></span>
								<span class="eo-bench-leg l1"></span>
								<span class="eo-bench-leg l2"></span>
								<span class="eo-tool t1"></span>
								<span class="eo-tool t2"></span>
							</span>
						</div>

						<div class="eo-top">
							<div class="eo-crate-wrap">
								<span
									class="eo-bunny"
									class:hop={correct}
									class:oops={feedback === 'wrong'}
									aria-hidden="true"
								>
									<BunnyFace emotion="happy" i={0} />
								</span>
								<div class="eo-crate" class:look={lookCrate}>
									<div class="eo-fruits" role="group" aria-label={m.evenodd_prompt()}>
										{#each remaining as i (i)}
											<button
												type="button"
												class="eo-fruit"
												class:selected={selected === i}
												class:busy={pairBusy}
												class:lonely={awake && left === 1}
												class:good={correct && left === 1}
												data-fruit={i}
												data-selected={selected === i ? 'true' : 'false'}
												data-matched="false"
												aria-label={`${m.evenodd_prompt()} ${i + 1}`}
												aria-pressed={selected === i}
												onclick={() => tapFruit(i)}
											>
												<span class="eo-ring" aria-hidden="true"></span>
												<span class="eo-fruit-art" aria-hidden="true">
													<FruitArt {fruit} {i} />
												</span>
												{#if correct && left === 1}
													<span class="eo-leftover" aria-label={m.evenodd_odd()}>1</span>
												{/if}
											</button>
										{/each}
									</div>
									<div class="eo-crate-front" aria-hidden="true"></div>
								</div>
							</div>

							<div class="eo-tray" class:good={correct}>
								<span class="eo-tray-mark" aria-hidden="true"></span>
								<div class="eo-cards">
									{#each cards as card (card.id)}
										<span
											class="eo-pair-card"
											class:good={correct}
											data-pair-card={card.id}
											data-matched="true"
											role="img"
											aria-label="2"
											style={`--card-i:${card.id}`}
										>
											<span class="eo-loop" aria-hidden="true"></span>
											<span class="eo-mini" aria-hidden="true">
												<FruitArt {fruit} i={card.a} />
											</span>
											<span class="eo-mini" aria-hidden="true">
												<FruitArt {fruit} i={card.b} />
											</span>
										</span>
									{/each}
									{#if cards.length === 0}
										<span class="eo-slot" aria-hidden="true"></span>
										<span class="eo-slot" aria-hidden="true"></span>
										<span class="eo-slot" aria-hidden="true"></span>
									{/if}
								</div>
							</div>
						</div>

						<div class="eo-answers" role="group" aria-label={m.evenodd_prompt()}>
							{#each current.options as option (option)}
								<button
									type="button"
									class="eo-sign"
									class:asleep={!awake}
									class:good={correct && rightChoice === option}
									class:wrong={feedback === 'wrong' && wrongChoice === option}
									class:hint={hintSign === option}
									data-answer={option}
									disabled={answersLocked}
									onclick={() => pickAnswer(option)}
								>
									<span class="eo-nail nail-l" aria-hidden="true"></span>
									<span class="eo-nail nail-r" aria-hidden="true"></span>
									<span class="eo-word">
										{option === 'even' ? m.evenodd_even() : m.evenodd_odd()}
									</span>
								</button>
							{/each}
						</div>

						{#if correct && rightChoice !== null}
							<span class="eo-burst" aria-hidden="true">
								{#each SPARKS as spark, index (index)}
									<i
										class="eo-spark"
										style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
									></i>
								{/each}
							</span>
						{/if}
					</div>

					<p
						class="feedback eo-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if hintsVisible}
						<div class="hint-box eo-hint">
							{#if stage === 1}
								{m.evenodd_porch_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				{:else}
					<p class="eo-prompt">…</p>
				{/if}
			{:else}
				<Confetti />
				<div class="win">
					<div class="eo-win-art" aria-hidden="true">
						<span class="eo-win-cue"><FruitArt fruit="apple" /></span>
						<span class="eo-win-cue"><FruitArt fruit="watermelon" /></span>
					</div>
					<h2>{m.levelComplete()}</h2>
					<div class="eo-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					<p class="cheer">{m.cheer()}</p>
					{#if levelNumber >= MAX_EVEN_ODD_LEVEL}
						<p>{m.finishGame()}</p>
					{/if}
					<div class="actions">
						{#if levelNumber < MAX_EVEN_ODD_LEVEL}
							<a class="btn" href={nextHref}>{m.nextLevel()}</a>
						{/if}
						<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
						<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
					</div>
				</div>
			{/if}
		</div>
	</div>
{/if}

<style>
	.eo-wrap {
		max-width: 40rem;
		margin: 0.25rem auto 0;
	}

	.eo-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.eo-help-line {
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

	.eo-pips {
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 0.5rem 0 0.6rem;
	}

	.eo-pip {
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		border: 2px solid #e0ac3e;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 200ms ease,
			transform 200ms ease;
	}

	.eo-pip.full {
		background: #ffd66e;
		transform: scale(1.08);
	}

	.eo-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.3rem;
		margin: 0.15rem 0 0.55rem;
		color: #f5a623;
		font-size: 1.7rem;
		line-height: 1;
		text-shadow: 0 0.1rem 0 rgba(186, 120, 26, 0.35);
	}

	.eo-win-stars span:nth-child(2) {
		transform: translateY(-0.12rem) rotate(-6deg);
	}

	.eo-win-stars span:nth-child(3) {
		transform: translateY(0.05rem) rotate(7deg);
	}

	.eo-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.eo-hint {
		margin-top: 0.85rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.eo-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fff6e0;
		border: 2px dashed #d9a04e;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.eo-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.eo-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	/* ── Cozy farmhouse porch stage ───────────────────────────────────────── */
	.eo-stage {
		position: relative;
		overflow: clip;
		border-radius: 1.15rem;
		border: 2px solid #e7d2b0;
		background: linear-gradient(#f6dcb0, #eccb96);
		box-shadow: 0 0.4rem 0.9rem rgba(110, 75, 35, 0.14);
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.eo-stage.good {
		border-color: #8fce8f;
		box-shadow:
			0 0.4rem 0.9rem rgba(111, 191, 115, 0.3),
			inset 0 0 0 3px rgba(111, 191, 115, 0.25);
	}

	.eo-stage.wrong {
		box-shadow:
			0 0.4rem 0.9rem rgba(228, 87, 79, 0.25),
			inset 0 0 0 3px rgba(228, 87, 79, 0.22);
	}

	.eo-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		border-radius: inherit;
		pointer-events: none;
		z-index: 0;
	}

	.eo-wall {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 42%;
		background:
			repeating-linear-gradient(0deg, rgba(160, 110, 60, 0.2) 0 2px, transparent 2px 1.4rem),
			linear-gradient(#f7e3bd, #efd3a4);
	}

	.eo-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 58%;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 3.2rem,
				rgba(150, 110, 60, 0.22) 3.2rem 3.3rem
			),
			linear-gradient(#e9cfa3, #d9b784);
		border-top: 3px solid #c79b62;
	}

	.eo-window {
		position: absolute;
		top: 0.6rem;
		right: 0.9rem;
		width: 8.6rem;
		height: 3.4rem;
		border-radius: 0.7rem;
		border: 4px solid #fffdf7;
		background: linear-gradient(#bfe6ff, #eaf7ff);
		box-shadow: 0 0 0 2px #d9b98b;
		overflow: hidden;
		z-index: 1;
		box-sizing: border-box;
	}

	.eo-sun {
		position: absolute;
		top: 0.35rem;
		right: 0.55rem;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff3b0, #ffd34d 62%, #f5b328);
		box-shadow: 0 0 0 0.3rem rgba(255, 211, 77, 0.25);
		z-index: 2;
		animation: eo-sun-pulse 3.2s ease-in-out infinite;
	}

	.eo-cloud {
		position: absolute;
		z-index: 1;
		width: 2.2rem;
		height: 0.7rem;
		border-radius: 999px;
		background: #ffffff;
		animation: eo-cloud 6.5s ease-in-out infinite alternate;
	}

	.eo-cloud::before,
	.eo-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.eo-cloud::before {
		left: 0.32rem;
		top: -0.36rem;
		width: 0.95rem;
		height: 0.95rem;
	}

	.eo-cloud::after {
		left: 1rem;
		top: -0.48rem;
		width: 1.15rem;
		height: 1.15rem;
	}

	.eo-cloud.c1 {
		top: 1.3rem;
		left: 0.5rem;
	}

	.eo-cloud.c2 {
		top: 0.55rem;
		left: 2.9rem;
		animation-delay: -2.8s;
		animation-direction: alternate-reverse;
	}

	.eo-window-bar {
		position: absolute;
		background: #fffdf7;
		opacity: 0.9;
		z-index: 2;
	}

	.eo-window-bar.v {
		top: 0;
		bottom: 0;
		left: 50%;
		width: 3px;
		margin-left: -1.5px;
	}

	.eo-window-bar.h {
		left: 0;
		right: 0;
		top: 50%;
		height: 3px;
		margin-top: -1.5px;
	}

	.eo-hanging {
		position: absolute;
		top: 0;
		left: 4.3rem;
		width: 3.2rem;
		height: 4.6rem;
		z-index: 1;
		transform-origin: 50% 0;
		animation: eo-a-sway 4.2s ease-in-out infinite;
	}

	.eo-hang-cord {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 1.5rem;
		margin-left: -1px;
		background: #8a5a2c;
	}

	.eo-hang-pot {
		position: absolute;
		left: 50%;
		top: 1.4rem;
		width: 1.6rem;
		height: 1.15rem;
		margin-left: -0.8rem;
		border-radius: 0.25rem 0.25rem 0.55rem 0.55rem;
		background: linear-gradient(#d98a5f, #b9653d);
		border: 2px solid #9a4f2e;
		box-sizing: border-box;
	}

	.eo-hang-leaf {
		position: absolute;
		top: 0.35rem;
		width: 0.75rem;
		height: 1.35rem;
		border-radius: 999px;
		background: linear-gradient(#7fbb5f, #5d9b45);
		transform-origin: 50% 100%;
	}

	.eo-hang-leaf.l1 {
		left: 0.55rem;
		transform: rotate(-32deg);
	}

	.eo-hang-leaf.l2 {
		left: 1.2rem;
		top: 0.1rem;
		transform: rotate(2deg);
	}

	.eo-hang-leaf.l3 {
		left: 1.85rem;
		transform: rotate(30deg);
	}

	.eo-mat {
		position: absolute;
		left: 1.2rem;
		bottom: 0.55rem;
		width: 5.6rem;
		height: 1.3rem;
		border-radius: 0.4rem;
		background: repeating-linear-gradient(90deg, #b98155 0 0.5rem, #d9a679 0.5rem 1rem);
		border: 2px solid #9a6a45;
		box-sizing: border-box;
		opacity: 0.9;
		z-index: 1;
	}

	.eo-bench {
		position: absolute;
		right: 1rem;
		bottom: 0.55rem;
		width: 5.4rem;
		height: 2.5rem;
		z-index: 1;
	}

	.eo-bench-top {
		position: absolute;
		left: 0;
		right: 0;
		top: 1.15rem;
		height: 0.55rem;
		border-radius: 0.25rem;
		background: #c98f55;
		border: 2px solid #9a6a3a;
		box-sizing: border-box;
		z-index: 2;
	}

	.eo-bench-leg {
		position: absolute;
		top: 1.65rem;
		bottom: 0;
		width: 0.42rem;
		background: #a26d3f;
		border-radius: 0 0 0.2rem 0.2rem;
	}

	.eo-bench-leg.l1 {
		left: 0.45rem;
	}

	.eo-bench-leg.l2 {
		right: 0.45rem;
	}

	.eo-tool {
		position: absolute;
		top: 0.15rem;
		width: 0.42rem;
		height: 1.1rem;
		border-radius: 0.2rem;
		z-index: 1;
	}

	.eo-tool.t1 {
		left: 1.1rem;
		background: #7f9ab0;
		transform: rotate(-14deg);
	}

	.eo-tool.t2 {
		right: 1.3rem;
		background: #e2a23a;
		transform: rotate(16deg);
	}

	/* ── Produce area: bunny, wooden crate, honey buddy tray ──────────────── */
	.eo-top {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: minmax(0, 1.08fr) minmax(0, 1fr);
		gap: 0.7rem;
		align-items: stretch;
		padding: 3.3rem 0.7rem 0.35rem;
	}

	.eo-crate-wrap {
		position: relative;
		min-width: 0;
	}

	.eo-bunny {
		position: absolute;
		z-index: 6;
		left: 0.15rem;
		top: -3.15rem;
		width: 3.35rem;
		height: 3.35rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: rgba(255, 253, 247, 0.9);
		border: 2px solid #efd9b8;
		box-sizing: border-box;
		pointer-events: none;
		transform-origin: 50% 100%;
	}

	.eo-bunny :global(svg) {
		display: block;
		width: 3.05rem;
		height: 3.05rem;
	}

	.eo-bunny.hop {
		animation: eo-bunny-hop 560ms cubic-bezier(0.3, 0.9, 0.4, 1.2);
	}

	.eo-bunny.oops {
		animation: eo-bunny-oops 440ms ease;
	}

	.eo-crate {
		position: relative;
		height: 100%;
		padding: 1.4rem 0.45rem 0.55rem;
		border-radius: 0.95rem;
		border: 4px solid #9a6a3a;
		background: linear-gradient(180deg, #e3b97e, #c99658);
		box-shadow:
			0 5px 0 #855627,
			inset 0 2px 0 rgba(255, 255, 255, 0.35);
		box-sizing: border-box;
	}

	.eo-crate.look {
		animation: eo-hint-pulse 1.15s ease-in-out infinite;
	}

	.eo-crate-front {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		bottom: 0.2rem;
		height: 0.55rem;
		border-radius: 0 0 0.55rem 0.55rem;
		background: repeating-linear-gradient(90deg, #b98140 0 0.55rem, #a26d32 0.55rem 1.1rem);
		border-top: 2px solid #8a5a2c;
		pointer-events: none;
	}

	.eo-fruits {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 3rem));
		justify-content: center;
		align-content: center;
		gap: 0.34rem;
		padding: 0.1rem 0.05rem 0.3rem;
	}

	.eo-fruit {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		min-width: 2.9rem;
		min-height: 2.9rem;
		padding: 0.16rem;
		border: none;
		border-radius: 0.85rem;
		background: #fffaf0;
		box-shadow: 0 2px 0 #d9b98b;
		cursor: pointer;
		font: inherit;
		box-sizing: border-box;
		transition:
			transform 140ms ease,
			box-shadow 140ms ease,
			background 140ms ease;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.eo-ring {
		position: absolute;
		inset: -3px;
		border-radius: 0.95rem;
		border: 3px solid #f5a623;
		opacity: 0;
		pointer-events: none;
		transition:
			opacity 140ms ease,
			border-color 160ms ease;
		box-sizing: border-box;
	}

	.eo-fruit.selected {
		transform: translateY(-5px) scale(1.05);
		background: #fff3d6;
		box-shadow: 0 5px 0 #e2b25e;
	}

	.eo-fruit.selected .eo-ring {
		opacity: 1;
	}

	.eo-fruit.lonely .eo-ring {
		opacity: 1;
		border-style: dashed;
		border-color: #e2a23a;
		animation: eo-ring-pulse 1.1s ease-in-out infinite;
	}

	.eo-fruit.good {
		background: #eef9ea;
		box-shadow: 0 0 0 2px rgba(111, 191, 115, 0.3);
	}

	.eo-fruit.good .eo-ring {
		opacity: 1;
		border-style: solid;
		border-color: #6fbf73;
		animation: none;
	}

	.eo-fruit.busy {
		cursor: default;
	}

	.eo-fruit-art {
		display: grid;
		place-items: center;
		width: 2.35rem;
		height: 2.35rem;
		pointer-events: none;
	}

	.eo-fruit-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.eo-leftover {
		position: absolute;
		z-index: 5;
		left: calc(100% - 0.55rem);
		top: -0.45rem;
		display: grid;
		place-items: center;
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 50%;
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		color: #6b4218;
		font-size: 0.76rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.15rem 0.3rem rgba(90, 60, 20, 0.25);
		box-sizing: border-box;
		animation: eo-leftover-pulse 0.95s ease-in-out infinite;
		pointer-events: none;
	}

	.eo-tray {
		position: relative;
		display: flex;
		flex-direction: column;
		min-width: 0;
		padding: 0.45rem 0.5rem 0.55rem;
		border-radius: 0.95rem;
		border: 3px solid #b97b2e;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(185, 123, 46, 0.1) 0 0.45rem,
				transparent 0.45rem 0.9rem
			),
			linear-gradient(#fbe7bd, #f3d391);
		box-shadow:
			0 5px 0 #a26d28,
			inset 0 2px 0 rgba(255, 255, 255, 0.5);
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.eo-tray.good {
		border-color: #6fbf73;
		box-shadow:
			0 5px 0 #4f9a54,
			0 0 0 3px rgba(111, 191, 115, 0.28);
	}

	.eo-tray-mark {
		position: relative;
		align-self: center;
		width: 2.2rem;
		height: 0.85rem;
		margin-bottom: 0.34rem;
		opacity: 0.8;
	}

	.eo-tray-mark::before,
	.eo-tray-mark::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		border: 2.5px solid #b97b2e;
		box-sizing: border-box;
	}

	.eo-tray-mark::before {
		left: 0.2rem;
	}

	.eo-tray-mark::after {
		right: 0.2rem;
	}

	.eo-cards {
		position: relative;
		z-index: 2;
		flex: 1;
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.32rem;
		min-height: 4.2rem;
		padding: 0.32rem 0.25rem;
		border-radius: 0.65rem;
		border: 2px dashed rgba(160, 110, 50, 0.45);
		background: rgba(255, 252, 240, 0.55);
		box-sizing: border-box;
	}

	.eo-slot {
		flex: 0 0 auto;
		width: 3.1rem;
		height: 2.4rem;
		border-radius: 999px;
		border: 2px dashed rgba(185, 123, 46, 0.4);
		box-sizing: border-box;
	}

	.eo-pair-card {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.04rem;
		min-height: 2.65rem;
		padding: 0.18rem 0.32rem;
		box-sizing: border-box;
		animation: eo-card-in 420ms cubic-bezier(0.2, 0.9, 0.3, 1.15) both;
		transition:
			transform 160ms ease,
			filter 160ms ease;
	}

	.eo-loop {
		position: absolute;
		inset: 0;
		border-radius: 999px;
		border: 3px solid #e2a23a;
		background: rgba(255, 252, 240, 0.9);
		box-sizing: border-box;
		transition:
			border-color 180ms ease,
			background 180ms ease,
			box-shadow 180ms ease;
	}

	.eo-pair-card.good {
		filter: drop-shadow(0 0 0.32rem rgba(111, 191, 115, 0.55));
	}

	.eo-pair-card.good .eo-loop {
		border-color: #6fbf73;
		background: #eef9ea;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.25);
	}

	.eo-mini {
		position: relative;
		z-index: 1;
		width: 1.25rem;
		height: 1.25rem;
		display: grid;
		place-items: center;
		pointer-events: none;
	}

	.eo-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	/* ── Wooden Even / Odd porch signs ────────────────────────────────────── */
	.eo-answers {
		position: relative;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: flex-end;
		gap: 0.7rem;
		padding: 0.65rem 0.6rem 0.8rem;
	}

	.eo-sign {
		position: relative;
		min-width: 7.6rem;
		min-height: 3.7rem;
		padding: 0.5rem 1.2rem;
		font: inherit;
		font-size: 1.38rem;
		font-weight: 800;
		line-height: 1.1;
		cursor: pointer;
		border-radius: 0.95rem;
		border: 3px solid #9a6a3a;
		background: linear-gradient(180deg, #f7dfb1, #e9c07f);
		color: #5a3716;
		box-shadow:
			0 4px 0 #8a5a2c,
			inset 0 2px 0 rgba(255, 255, 255, 0.5);
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		box-sizing: border-box;
		transition:
			background 150ms ease,
			border-color 150ms ease,
			color 150ms ease,
			transform 140ms ease,
			box-shadow 150ms ease;
	}

	.eo-sign:active:not(:disabled) {
		transform: translateY(2px);
	}

	.eo-sign:disabled {
		cursor: default;
	}

	.eo-sign:focus-visible,
	.eo-fruit:focus-visible {
		outline: 4px solid var(--sky, #5aa9e6);
		outline-offset: 3px;
	}

	.eo-word {
		position: relative;
		display: block;
		z-index: 2;
	}

	.eo-nail {
		position: absolute;
		top: 0.4rem;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #8a5a2c;
		opacity: 0.55;
	}

	.eo-nail.nail-l {
		left: 0.45rem;
	}

	.eo-nail.nail-r {
		right: 0.45rem;
	}

	.eo-sign.asleep {
		border-color: #b9ada0;
		background: #ece6dc;
		color: #9a8f84;
		box-shadow: 0 3px 0 #c9bfb2;
		cursor: default;
	}

	.eo-sign.asleep .eo-nail {
		opacity: 0.25;
	}

	.eo-sign.good {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		box-shadow:
			0 4px 0 #4f9a54,
			0 0 0 4px rgba(111, 191, 115, 0.22);
	}

	.eo-sign.wrong {
		border-color: #e4574f;
		background: #fdecea;
		color: #b93a34;
		box-shadow: 0 4px 0 #b93a34;
		animation: eo-shake 380ms ease;
	}

	.eo-sign.hint {
		border-color: #f5a623;
		box-shadow:
			0 4px 0 #8a5a2c,
			0 0 0 4px rgba(245, 166, 35, 0.4),
			0 0 0.9rem rgba(245, 166, 35, 0.55);
		animation: eo-hint-pulse 0.95s ease-in-out infinite;
	}

	/* ── Sparks ───────────────────────────────────────────────────────────── */
	.eo-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0;
		height: 0;
		z-index: 12;
		pointer-events: none;
	}

	.eo-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		margin: -0.275rem 0 0 -0.275rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.75);
		animation: eo-spark 640ms ease-out var(--delay, 0ms) both;
		opacity: 0;
	}

	.eo-spark:nth-child(2n) {
		background: #6fbf73;
	}

	.eo-spark:nth-child(3n) {
		background: #e4574f;
	}

	.eo-spark:nth-child(4n) {
		background: #5aa9e6;
	}

	@keyframes eo-spark {
		0% {
			transform: translate(0, 0) scale(0.4) rotate(0deg);
			opacity: 1;
		}
		70% {
			opacity: 1;
		}
		100% {
			transform: translate(var(--dx, 0), var(--dy, 0)) scale(1) rotate(var(--rot, 0deg));
			opacity: 0;
		}
	}

	@keyframes eo-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-6px) rotate(-2deg);
		}
		40% {
			transform: translateX(6px) rotate(2deg);
		}
		60% {
			transform: translateX(-4px) rotate(-1.5deg);
		}
		80% {
			transform: translateX(4px) rotate(1.5deg);
		}
	}

	@keyframes eo-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		30% {
			transform: translateY(-0.85rem) rotate(-4deg);
		}
		55% {
			transform: translateY(0) rotate(0deg);
		}
		75% {
			transform: translateY(-0.38rem) rotate(3deg);
		}
	}

	@keyframes eo-bunny-oops {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		25% {
			transform: translateY(0.1rem) rotate(-7deg);
		}
		55% {
			transform: translateY(0.1rem) rotate(7deg);
		}
		80% {
			transform: translateY(0.05rem) rotate(-3deg);
		}
	}

	@keyframes eo-card-in {
		0% {
			transform: translate(-3.2rem, -2.6rem) scale(0.5) rotate(-14deg);
			opacity: 0;
		}
		45% {
			transform: translate(-1.2rem, -2.95rem) scale(0.82) rotate(7deg);
			opacity: 1;
		}
		100% {
			transform: translate(0, 0) scale(1) rotate(0deg);
			opacity: 1;
		}
	}

	@keyframes eo-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			box-shadow: 0 0 0 0.3rem rgba(255, 211, 77, 0.25);
		}
		50% {
			transform: scale(1.08);
			box-shadow:
				0 0 0 0.42rem rgba(255, 211, 77, 0.35),
				0 0 1rem rgba(255, 211, 77, 0.55);
		}
	}

	@keyframes eo-cloud {
		0% {
			transform: translateX(0);
		}
		100% {
			transform: translateX(1.1rem);
		}
	}

	@keyframes eo-a-sway {
		0%,
		100% {
			transform: rotate(-2deg);
		}
		50% {
			transform: rotate(2deg);
		}
	}

	@keyframes eo-hint-pulse {
		0%,
		100% {
			filter: drop-shadow(0 0 0.12rem rgba(245, 166, 35, 0.35));
		}
		50% {
			filter: drop-shadow(0 0 0.5rem rgba(245, 166, 35, 0.85));
		}
	}

	@keyframes eo-ring-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.06);
		}
	}

	@keyframes eo-leftover-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.18);
		}
	}

	@media (max-width: 720px) {
		.eo-prompt {
			font-size: 1.6rem;
		}
		.eo-help-line {
			font-size: 0.8rem;
			padding: 0.3rem 0.65rem;
		}
		.eo-pip {
			width: 0.95rem;
			height: 0.95rem;
		}
		.eo-top {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.55rem;
			padding: 3.3rem 0.45rem 0.3rem;
		}
		.eo-crate {
			padding: 1.35rem 0.35rem 0.45rem;
		}
		.eo-fruits {
			grid-template-columns: repeat(5, minmax(0, 2.8rem));
			gap: 0.26rem 0.22rem;
			padding: 0.1rem 0.05rem 0.2rem;
		}
		.eo-fruit {
			min-width: 2.8rem;
			min-height: 2.8rem;
			padding: 0.12rem;
			border-radius: 0.8rem;
		}
		.eo-ring {
			border-radius: 0.9rem;
		}
		.eo-fruit-art {
			width: 2.15rem;
			height: 2.15rem;
		}
		.eo-leftover {
			top: -0.4rem;
			left: calc(100% - 0.5rem);
		}
		.eo-cards {
			min-height: 3.4rem;
			padding: 0.28rem 0.2rem;
		}
		.eo-pair-card {
			min-height: 2.45rem;
		}
		.eo-slot {
			width: 2.9rem;
			height: 2.2rem;
		}
		.eo-answers {
			gap: 0.5rem;
			padding-left: 0.35rem;
			padding-right: 0.35rem;
		}
		.eo-sign {
			flex: 1;
			min-width: 0;
			max-width: 9.6rem;
			min-height: 3.35rem;
			font-size: 1.22rem;
			padding-left: 0.5rem;
			padding-right: 0.5rem;
		}
		.eo-window {
			width: 6.6rem;
			height: 2.7rem;
			right: 0.55rem;
		}
		.eo-hanging {
			left: 4.1rem;
			transform: scale(0.82);
			transform-origin: 50% 0;
		}
		.eo-bench {
			right: 0.4rem;
			transform: scale(0.8);
			transform-origin: 100% 100%;
		}
		.eo-mat {
			left: 0.5rem;
			transform: scale(0.82);
			transform-origin: 0 100%;
		}
		.eo-bunny {
			width: 3rem;
			height: 3rem;
			top: -2.85rem;
		}
		.eo-bunny :global(svg) {
			width: 2.75rem;
			height: 2.75rem;
		}
		.eo-win-art {
			width: 10rem;
		}
		.eo-win-cue {
			width: 4rem;
			height: 4rem;
		}
		.eo-feedback {
			font-size: 1.2rem;
			min-height: 1.8rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.eo-wrap :where(*),
		.eo-wrap :where(*)::before,
		.eo-wrap :where(*)::after {
			animation: none !important;
			transition: none !important;
		}
		.eo-burst {
			display: none !important;
		}
		.eo-pair-card {
			opacity: 1 !important;
			transform: none !important;
			filter: none !important;
		}
		.eo-bunny.hop,
		.eo-bunny.oops {
			transform: none !important;
		}
		.eo-hanging {
			transform: none !important;
		}
		.eo-sign:active:not(:disabled) {
			transform: none;
		}
	}
</style>
