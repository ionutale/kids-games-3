<script lang="ts">
	/**
	 * Front or behind — Gilded matinee.
	 * A sunlit gold-and-crimson opera house: gilded proscenium arch with crest,
	 * scalloped velvet swags with gold fringe and beaded trim, swaying drapes
	 * with tie-backs, twinkling marquee bulbs, sunbeams and floating dust motes,
	 * a wooden apron with glowing footlights, velvet seat rows and usher Bunny
	 * with a bow tie. The round's shared BatchSceneArt scene sits in a gilded
	 * picture window above two huge gilded Front / Behind window cards.
	 * Tapping the right card draws a honey ring, a honey label chip and a ✓,
	 * flashes the window, bows the curtains, flies six sparks and hops Bunny
	 * while the helper turns green ("Yes!"). The current pip waits empty
	 * through the 1040 ms hold, then fills and the round advances, or fills and
	 * wins. A wrong card wobbles coral with "Try again!" and locks both cards
	 * for 900 ms (misses counted, no fail state). Hints arrive after 20 s idle
	 * or with "? Help": stage 1 shows the theatre hint, stage 2 highlights the
	 * answer card in honey.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		FRONT_BEHIND_ROUNDS,
		MAX_FRONT_BEHIND_LEVEL,
		getFrontBehindLevel,
		pickRounds,
		type FrontBehindId,
		type FrontBehindRound
	} from '#lib/front-behind.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const GM_BULBS = Array.from({ length: 9 }, (_, i) => i);
	const GM_SWAGS = Array.from({ length: 5 }, (_, i) => i);
	const GM_SEATS = Array.from({ length: 5 }, (_, i) => i);
	const GM_LAMPS = Array.from({ length: 5 }, (_, i) => i);
	const GM_MOTES = Array.from({ length: 4 }, (_, i) => i);

	let rounds = $state<FrontBehindRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<FrontBehindId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getFrontBehindLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const phase = $derived<'answer' | 'done'>(won ? 'done' : 'answer');
	const boardNumber = $derived(
		rounds !== null ? (won ? rounds.length : Math.min(roundIndex + 1, rounds.length)) : 1
	);
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const hintOption = $derived(
		stage === 2 && feedback === null && !won && current !== null ? current.answer : null
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/front-behind', { locale }));
	const nextHref = $derived(localizeHref(`/play/front-behind/${levelNumber + 1}`, { locale }));
	const promptText = $derived(m.frontbehind_prompt());

	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		return () => query.removeEventListener('change', onChange);
	});

	function labelFor(value: FrontBehindId): string {
		return value === 'front' ? m.frontbehind_front() : m.frontbehind_behind();
	}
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
	function clearHoldTimer(): void {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = null;
		}
	}
	function clearRoundTimers(): void {
		clearWrongTimer();
		clearHoldTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}
	function resetMarks(): void {
		feedback = null;
		picked = null;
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
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}
	function startLevel(): void {
		if (!config) return;
		clearTimers();
		const dealt = pickRounds(config);
		rounds = dealt;
		roundIndex = 0;
		pips = Array.from({ length: dealt.length }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: FRONT_BEHIND_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['front-behind'].cleared, levelNumber);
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
		if (won || rounds === null || current === null || busy) return;
		manualHints += 1;
		poke();
	}

	function answer(option: FrontBehindId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (option === current.answer) {
			picked = option;
			feedback = 'correct';
			playSfx('correct');
			if (reduced) pips = pips.map((done, slot) => (slot === roundAtAnswer ? true : done));
			const lastRound = roundAtAnswer + 1 >= snapshot.length;
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, slot) => (slot === roundAtAnswer ? true : done));
				resetMarks();
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'front-behind', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtAnswer + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			picked = option;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			clearWrongTimer();
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				resetMarks();
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.frontbehind_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="fb-prompt">…</p>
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
	<div
		class="card fb-card"
		data-phase={phase}
		data-board={boardNumber}
		data-feedback={feedback ?? ''}
	>
		{#if won}
			<div
				class="fb-stage gm-stage fb-done-stage"
				data-variant="A"
				data-mechanic="A"
				data-phase="done"
				data-board={rounds?.length ?? FRONT_BEHIND_ROUNDS}
				data-answer=""
				data-scene=""
				data-feedback=""
				data-misses={misses}
				data-stage={stage}
				data-reduced={reduced ? 'true' : 'false'}
			>
				<Confetti />
				<div class="win fb-win" data-win>
					<div class="fb-win-art" aria-hidden="true">
						<span class="fb-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="fb-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{m.levelComplete()}</h2>
					<p class="cheer">{m.cheer()}</p>
					<div class="fb-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					{#if levelNumber >= MAX_FRONT_BEHIND_LEVEL}
						<p class="fb-win-finish">{m.finishGame()}</p>
					{/if}
					<div class="actions">
						{#if levelNumber < MAX_FRONT_BEHIND_LEVEL}
							<a class="btn" href={nextHref}>{m.nextLevel()}</a>
						{/if}
						<button class="btn secondary" type="button" onclick={startLevel}>
							{m.replay()}
						</button>
						<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
					</div>
				</div>
			</div>
		{:else}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			{#if current && rounds}
				<div class="fb-wrap">
					<div class="fb-question">
						<div class="fb-pips" aria-hidden="true">
							{#each pips as done, index (index)}
								<span
									class="fb-pip"
									class:full={done}
									data-pip={index}
									data-full={done ? 'true' : 'false'}
								></span>
							{/each}
						</div>
						<p class="fb-prompt">{promptText}</p>
						<p
							class="fb-helper feedback"
							class:good={correct}
							class:retry={wrongActive}
							aria-live="polite"
						>
							{#if correct}
								{m.correctTap()}
							{:else if wrongActive}
								{m.tryAgain()}
							{:else}
								{m.fb_theatre_hint()}
							{/if}
						</p>
					</div>

					<div
						class="fb-stage gm-stage"
						class:stage-good={correct}
						class:stage-wrong={wrongActive}
						data-variant="A"
						data-mechanic="A"
						data-phase={phase}
						data-board={boardNumber}
						data-round={roundIndex + 1}
						data-rounds={FRONT_BEHIND_ROUNDS}
						data-scene={current.scene}
						data-answer={current.answer}
						data-feedback={feedback ?? ''}
						data-misses={misses}
						data-stage={stage}
						data-reduced={reduced ? 'true' : 'false'}
					>
						{#key roundIndex}
							<div class="gm-house" aria-hidden="true">
								<span class="gm-arch"></span>
								<span class="gm-crest"></span>
								<span class="gm-valance">
									{#each GM_SWAGS as swag (swag)}<i class="gm-swag"></i>{/each}
								</span>
								<span class="gm-fringe"></span>
								<span class="gm-drape gm-drape-l"><i class="gm-tie"></i></span>
								<span class="gm-drape gm-drape-r"><i class="gm-tie"></i></span>
								<span class="gm-spot gm-spot-1"></span>
								<span class="gm-spot gm-spot-2"></span>
								{#each GM_MOTES as mote (mote)}
									<i class="gm-mote gm-mote-{mote + 1}"></i>
								{/each}
							</div>
							<div class="gm-flash" aria-hidden="true"></div>
							<div class="gm-stagebox">
								<div class="fb-window gm-window" class:glow={correct}>
									<span class="gm-marquee" aria-hidden="true">
										{#each GM_BULBS as bulb (bulb)}<i class="gm-bulb"></i>{/each}
									</span>
									<span class="gm-corner gm-corner-tl" aria-hidden="true"></span>
									<span class="gm-corner gm-corner-tr" aria-hidden="true"></span>
									<span class="gm-corner gm-corner-bl" aria-hidden="true"></span>
									<span class="gm-corner gm-corner-br" aria-hidden="true"></span>
									<div class="fb-art gm-art">
										<BatchSceneArt game="front-behind" scene={current.scene} />
									</div>
								</div>
							</div>
							<div class="gm-apron" aria-hidden="true">
								<div class="gm-footlights">
									{#each GM_LAMPS as lamp (lamp)}<i class="gm-lamp"></i>{/each}
								</div>
								<div class="gm-bunnyp">
									<div class="fb-bunny gm-bunny" class:hop={correct}>
										<BunnyFace emotion="happy" i={roundIndex} />
									</div>
								</div>
								<div class="gm-seats">
									{#each GM_SEATS as seat (seat)}<i class="gm-seat"></i>{/each}
								</div>
							</div>
							<div class="fb-options gm-options" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									{@const chosen = correct && picked === option}
									{@const missed = wrongActive && picked === option}
									{@const hinted = hintOption === option}
									<button
										type="button"
										class="fb-option gm-option"
										class:good={chosen}
										class:wrong={missed}
										class:hint={hinted}
										data-option={option}
										data-option-index={index}
										data-picked={chosen || missed ? 'true' : 'false'}
										disabled={busy}
										onclick={() => answer(option)}
									>
										<span class="gm-option-art" aria-hidden="true">
											<i class="gm-mini-sun"></i>
										</span>
										<span class="fb-option-word">{labelFor(option)}</span>
										{#if chosen}
											<span class="fb-option-check" aria-hidden="true">✓</span>
											<span class="fb-option-chip">{labelFor(option)}</span>
											{#if !reduced}
												<span class="fb-burst" aria-hidden="true">
													{#each SPARKS as spark, sparkIndex (sparkIndex)}
														<i
															class="fb-spark"
															style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
														></i>
													{/each}
												</span>
											{/if}
										{/if}
									</button>
								{/each}
							</div>
						{/key}
					</div>

					{#if hintsVisible}
						<div class="hint-box fb-hint-box">
							{#if stage === 1}
								{m.fb_theatre_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="fb-prompt">…</p>
			{/if}
		{/if}
	</div>
{/if}

<style>
	.fb-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.fb-question {
		margin: 0.55rem auto 0;
		max-width: 34rem;
		padding: 0.42rem 0.95rem 0.52rem;
		border-radius: 1.2rem;
		border: 2px solid #f3e0c2;
		background: linear-gradient(180deg, #fffaf0, #fff3df);
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 0.25rem 0.6rem rgba(150, 110, 60, 0.08);
		text-align: center;
	}

	.fb-pips {
		display: flex;
		justify-content: center;
		gap: 0.6rem;
		margin: 0 0 0.32rem;
	}

	.fb-pip {
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: rgb(234, 217, 189);
		border: 2px solid #e6d3b4;
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.55);
		transition:
			background-color 140ms ease,
			border-color 140ms ease,
			transform 140ms ease;
	}

	.fb-pip.full {
		background: #f5a623;
		border-color: #f5a623;
		box-shadow:
			0 0 0.5rem rgba(245, 166, 35, 0.65),
			inset 0 1px 0 rgba(255, 255, 255, 0.55);
		transform: scale(1.12);
	}

	.fb-prompt {
		margin: 0;
		text-align: center;
		font-size: 1.55rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.22;
	}

	.fb-helper {
		width: fit-content;
		max-width: 100%;
		min-height: 0;
		margin: 0.34rem auto 0;
		padding: 0.32rem 0.8rem;
		border-radius: 999px;
		background: rgb(255, 247, 230);
		border: 1.5px solid #f0dcb8;
		color: rgb(122, 74, 18);
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		text-align: center;
		transition:
			background 160ms ease,
			color 160ms ease,
			border-color 160ms ease;
	}

	.fb-helper.good {
		background: rgb(238, 249, 234);
		border-color: #b9e0b4;
		color: rgb(45, 107, 50);
	}

	.fb-helper.retry {
		background: rgb(253, 236, 234);
		border-color: #f2b8b3;
		color: rgb(185, 58, 52);
	}

	.fb-hint-box {
		margin-top: 0.85rem;
	}

	/* ── Shared stage, options and feedback ───────────────────────────────── */
	.fb-stage {
		position: relative;
		margin-top: 0.65rem;
		border-radius: 1.5rem;
		overflow: hidden;
		isolation: isolate;
		transition: box-shadow 160ms ease;
	}

	.fb-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff0f3);
		padding: 0.5rem;
		border-color: #e6d3b4;
		box-shadow: 0 0.4rem 1rem rgba(150, 110, 60, 0.12);
		overflow: hidden;
	}

	.fb-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		min-height: 4.6rem;
		min-width: 44px;
		padding: 0.6rem 0.55rem;
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		line-height: 1.15;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		user-select: none;
		-webkit-user-select: none;
		box-sizing: border-box;
	}

	.fb-option:disabled {
		cursor: default;
	}

	.fb-option:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.fb-option-word {
		display: block;
		line-height: 1.12;
		pointer-events: none;
	}

	.fb-option-check {
		position: absolute;
		top: 0.24rem;
		right: 0.32rem;
		z-index: 9;
		display: grid;
		place-items: center;
		min-width: 1.4rem;
		height: 1.4rem;
		padding: 0 0.2rem;
		border-radius: 999px;
		background: #5da85f;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.74rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.18rem 0.35rem rgba(45, 90, 35, 0.25);
		pointer-events: none;
		animation: fb-chip-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.fb-option-chip {
		position: absolute;
		left: 50%;
		bottom: -0.7rem;
		z-index: 9;
		transform: translateX(-50%);
		padding: 0.13rem 0.5rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.66rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.18rem 0.4rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: fb-chip-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes fb-chip-pop {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(0.25rem) scale(0.6);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	.fb-burst {
		position: absolute;
		left: 50%;
		top: 44%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 8;
		pointer-events: none;
	}

	.fb-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: fb-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.fb-spark:nth-child(2n) {
		background: #ffd166;
	}

	.fb-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes fb-spark-fly {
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

	@keyframes fb-option-hop {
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
			transform: translateY(-0.16rem) scale(1.03);
		}
	}

	@keyframes fb-option-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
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

	.fb-bunny {
		z-index: 6;
	}

	.fb-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fb-bunny.hop {
		animation: fb-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes fb-bunny-hop {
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

	.fb-art {
		display: grid;
		place-items: center;
		overflow: hidden;
	}

	.fb-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.fb-win {
		position: relative;
		z-index: 5;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.12rem;
		padding: 1.05rem 0.9rem 1.05rem;
	}

	.fb-win-art {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.95rem;
		max-width: 100%;
		margin-bottom: 0.4rem;
		padding: 0.55rem 1.3rem;
		border-radius: 1.2rem;
		border: 2px dashed #c99a5e;
		background: #fffaf0;
		box-shadow:
			inset 0 0 0 3px #fff1da,
			0 0.3rem 0.7rem rgba(140, 90, 40, 0.14);
	}

	.fb-win-art::before,
	.fb-win-art::after {
		content: '★';
		position: absolute;
		top: -0.62rem;
		font-size: 0.85rem;
		color: #f5a623;
		text-shadow: 0 1px 0 #c97b12;
	}

	.fb-win-art::before {
		left: -0.4rem;
	}

	.fb-win-art::after {
		right: -0.4rem;
	}

	.fb-win-cue {
		display: block;
		width: 4.1rem;
		height: 4.1rem;
	}

	.fb-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fb-win h2 {
		margin: 0.25rem 0 0.1rem;
		font-size: 2rem;
		line-height: 1.2;
	}

	.fb-win .cheer {
		margin: 0;
		font-size: 1.25rem;
	}

	.fb-win-stars {
		display: flex;
		gap: 0.38rem;
		margin: 0.28rem 0 0.38rem;
		font-size: 1.95rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 0.12rem 0 #c97b12;
	}

	.fb-win-stars span {
		display: inline-block;
		animation: fb-star-pop 520ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.fb-win-stars span:nth-child(2) {
		animation-delay: 150ms;
	}

	.fb-win-stars span:nth-child(3) {
		animation-delay: 300ms;
	}

	@keyframes fb-star-pop {
		from {
			opacity: 0;
			transform: scale(0.4) rotate(-30deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.fb-win-finish {
		margin: 0.25rem 0 0;
		font-weight: 700;
	}

	.fb-win .actions {
		margin-top: 1rem;
	}

	/* ── A — Gilded matinee (gm-) ─────────────────────────────────────────── */
	.gm-stage {
		padding: 0.4rem 0.55rem 0.95rem;
		border: 3px solid #d7a54a;
		display: flex;
		flex-direction: column;
		background:
			radial-gradient(ellipse 70% 55% at 50% 34%, rgba(255, 226, 160, 0.5), transparent 70%),
			linear-gradient(180deg, #4b1119 0%, #7d1c24 30%, #9a2a2b 58%, #5f161d 100%);
		box-shadow:
			inset 0 0 0 2px #f3d58a,
			inset 0 0 0 5px #8f5b1e,
			inset 0 0 2.6rem rgba(30, 6, 10, 0.55),
			0 0.5rem 1.1rem rgba(70, 20, 15, 0.25);
		transition: box-shadow 160ms ease;
	}

	.gm-stage.stage-good {
		box-shadow:
			inset 0 0 0 3px rgba(245, 166, 35, 0.5),
			0 0.5rem 1.1rem rgba(70, 20, 15, 0.25);
	}

	.gm-stage.stage-wrong {
		box-shadow:
			inset 0 0 0 3px rgba(228, 87, 79, 0.5),
			0 0.5rem 1.1rem rgba(70, 20, 15, 0.25);
	}

	.gm-house {
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
	}

	.gm-arch {
		position: absolute;
		top: 0.3rem;
		left: 50%;
		width: 74%;
		height: 58%;
		transform: translateX(-50%);
		border: 0.42rem solid rgba(240, 200, 110, 0.46);
		border-bottom: none;
		border-radius: 50% 50% 0 0 / 42% 42% 0 0;
		box-shadow: inset 0 0 0 0.22rem rgba(255, 232, 170, 0.2);
	}

	.gm-crest {
		position: absolute;
		top: 0.05rem;
		left: 50%;
		z-index: 6;
		width: 2.05rem;
		height: 2.05rem;
		transform: translateX(-50%);
		background: radial-gradient(circle at 35% 30%, #fff3c4, #f5c451 45%, #b97c1e 90%);
		clip-path: polygon(
			50% 0%,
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
		filter: drop-shadow(0 0.14rem 0.18rem rgba(40, 10, 5, 0.55));
	}

	.gm-valance {
		position: absolute;
		top: 0;
		left: 0.15rem;
		right: 0.15rem;
		z-index: 4;
		display: flex;
		height: 2.35rem;
	}

	.gm-swag {
		flex: 1;
		height: 1.92rem;
		margin: 0 -0.04rem;
		border-radius: 0 0 55% 55% / 0 0 92% 92%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.08) 0 0.34rem,
				transparent 0.34rem 0.68rem
			),
			linear-gradient(180deg, #d83a3f 0%, #b3232b 55%, #8f1820 100%);
		box-shadow:
			inset 0 -0.28rem 0 #f0c25a,
			inset 0 0.32rem 0.45rem rgba(255, 180, 160, 0.25),
			0 0.25rem 0.4rem rgba(30, 5, 8, 0.42);
	}

	.gm-swag:nth-child(2n) {
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.05) 0 0.34rem,
				transparent 0.34rem 0.68rem
			),
			linear-gradient(180deg, #cf3339 0%, #a51f28 55%, #82151d 100%);
		filter: brightness(0.97);
	}

	.gm-fringe {
		position: absolute;
		top: 1.78rem;
		left: 0.3rem;
		right: 0.3rem;
		z-index: 5;
		height: 0.36rem;
		background: radial-gradient(circle, #f9dc8a 0 0.1rem, transparent 0.12rem) 0 0 / 0.36rem 0.36rem
			repeat-x;
		opacity: 0.95;
	}

	.gm-drape {
		position: absolute;
		top: 2rem;
		bottom: 43%;
		width: 16.5%;
		z-index: 2;
		border-bottom: 3px solid #f0c25a;
		background: repeating-linear-gradient(
			90deg,
			#c0282f 0 0.42rem,
			#8f1820 0.42rem 0.72rem,
			#e04a4a 0.72rem 0.88rem
		);
		box-shadow: 0 0.4rem 0.6rem rgba(30, 5, 8, 0.38);
		transform-origin: 50% 0;
		animation: gm-curtain-sway 5.8s ease-in-out infinite;
		opacity: 0.97;
	}

	.gm-drape-l {
		left: 0;
		border-radius: 0 0 72% 0;
	}

	.gm-drape-r {
		right: 0;
		border-radius: 0 0 0 72%;
		animation-delay: -2.7s;
	}

	.gm-tie {
		position: absolute;
		left: -8%;
		bottom: 25%;
		width: 116%;
		height: 0.42rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffe39a, #d09a36);
		box-shadow: 0 0.12rem 0.2rem rgba(40, 10, 5, 0.42);
	}

	.gm-tie::after {
		content: '';
		position: absolute;
		right: 7%;
		top: 100%;
		width: 0.4rem;
		height: 0.95rem;
		border-radius: 0 0 50% 50%;
		background: linear-gradient(180deg, #f5cf6b, #c9942c);
	}

	@keyframes gm-curtain-sway {
		0%,
		100% {
			transform: skewX(0deg);
		}
		50% {
			transform: skewX(2.2deg);
		}
	}

	.gm-spot {
		position: absolute;
		top: -1rem;
		width: 42%;
		height: 74%;
		z-index: 2;
		pointer-events: none;
		background: linear-gradient(
			180deg,
			rgba(255, 236, 180, 0.5),
			rgba(255, 220, 140, 0.12) 55%,
			transparent 85%
		);
		clip-path: polygon(42% 0, 58% 0, 100% 100%, 0 100%);
		filter: blur(2px);
		mix-blend-mode: screen;
		transform-origin: 50% 0;
		animation: gm-beam 6.5s ease-in-out infinite;
	}

	.gm-spot-1 {
		left: 12%;
		transform: rotate(10deg);
	}

	.gm-spot-2 {
		right: 12%;
		transform: rotate(-10deg);
		animation-delay: -3s;
		opacity: 0.82;
	}

	@keyframes gm-beam {
		0%,
		100% {
			opacity: 0.72;
			filter: blur(2px);
		}
		50% {
			opacity: 1;
			filter: blur(1px);
		}
	}

	.gm-mote {
		position: absolute;
		z-index: 3;
		width: 0.28rem;
		height: 0.28rem;
		border-radius: 50%;
		background: #ffe9ae;
		box-shadow: 0 0 0.4rem rgba(255, 225, 150, 0.9);
		opacity: 0.7;
		animation: gm-mote-float 5s ease-in-out infinite;
	}

	.gm-mote-1 {
		top: 36%;
		left: 22%;
	}

	.gm-mote-2 {
		top: 48%;
		left: 76%;
		animation-delay: -1.4s;
	}

	.gm-mote-3 {
		top: 28%;
		left: 68%;
		animation-delay: -2.8s;
	}

	.gm-mote-4 {
		top: 56%;
		left: 30%;
		animation-delay: -3.9s;
	}

	@keyframes gm-mote-float {
		0%,
		100% {
			transform: translate(0, 0);
			opacity: 0.35;
		}
		50% {
			transform: translate(0.35rem, -0.55rem);
			opacity: 0.85;
		}
	}

	.gm-flash {
		position: absolute;
		inset: 0;
		z-index: 5;
		pointer-events: none;
		opacity: 0;
		background: radial-gradient(
			circle at 50% 42%,
			rgba(255, 244, 200, 0.75),
			rgba(255, 214, 120, 0.25) 46%,
			transparent 70%
		);
	}

	.gm-stage.stage-good .gm-flash {
		animation: gm-flash 820ms ease-out both;
	}

	@keyframes gm-flash {
		0% {
			opacity: 0;
		}
		22% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}

	.gm-stage.stage-good .gm-drape {
		animation: gm-curtain-bow 780ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	@keyframes gm-curtain-bow {
		0%,
		100% {
			transform: skewX(0deg) scaleY(1);
		}
		35% {
			transform: skewX(4deg) scaleY(1.04);
		}
		70% {
			transform: skewX(-3deg) scaleY(0.99);
		}
	}

	.gm-stagebox {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		padding-top: 2.35rem;
	}

	.gm-window {
		position: relative;
		z-index: 3;
		width: fit-content;
		margin: 0 auto;
		padding: 0.85rem;
		border-radius: 1.6rem;
		border: 3px solid #7a4a16;
		background:
			linear-gradient(180deg, rgba(255, 255, 255, 0.5), transparent 32%),
			linear-gradient(135deg, #fbe7a6 0%, #d9ab52 28%, #a9762b 50%, #f0cf7a 72%, #b98434 100%);
		box-shadow:
			0 0 0 0.28rem #8f1d26,
			0 0 0 0.42rem #f0cf7a,
			inset 0 0.12rem 0 rgba(255, 248, 224, 0.8),
			0 0.5rem 0 #5e3510,
			0 0.8rem 1.1rem rgba(30, 8, 6, 0.45);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease,
			transform 200ms ease;
	}

	.gm-window.glow {
		border-color: #f5a623;
		transform: scale(1.02);
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.48rem rgba(245, 166, 35, 0.58),
			0 0 1.9rem 0.55rem rgba(245, 166, 35, 0.65),
			0 0 0 0.66rem rgba(255, 240, 190, 0.5),
			0 0.5rem 0 #5e3510,
			0 0.8rem 1.1rem rgba(30, 8, 6, 0.45);
	}

	.gm-marquee {
		position: absolute;
		top: -1.02rem;
		left: 50%;
		z-index: 5;
		display: flex;
		gap: 0.5rem;
		padding: 0.14rem 0.55rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #8f1d26, #5e1118);
		transform: translateX(-50%);
		box-shadow: 0 0.16rem 0.3rem rgba(20, 5, 5, 0.45);
	}

	.gm-bulb {
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #fffbe6, #ffd45c 55%, #e2961f);
		box-shadow: 0 0 0.5rem 0.1rem rgba(255, 214, 96, 0.9);
		animation: gm-twinkle 2.2s ease-in-out infinite;
	}

	.gm-bulb:nth-child(2n) {
		animation-delay: -0.7s;
	}

	.gm-bulb:nth-child(3n) {
		animation-delay: -1.4s;
	}

	@keyframes gm-twinkle {
		0%,
		100% {
			opacity: 0.72;
			transform: scale(0.94);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	.gm-corner {
		position: absolute;
		z-index: 5;
		width: 1rem;
		height: 1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 32%, #fff6cf, #e7b64d 55%, #9c6a1e);
		box-shadow:
			0 0 0 2px #7a4a16,
			0 0.1rem 0.22rem rgba(40, 15, 5, 0.45);
	}

	.gm-corner-tl {
		left: -0.3rem;
		top: -0.3rem;
	}

	.gm-corner-tr {
		right: -0.3rem;
		top: -0.3rem;
	}

	.gm-corner-bl {
		left: -0.3rem;
		bottom: -0.3rem;
	}

	.gm-corner-br {
		right: -0.3rem;
		bottom: -0.3rem;
	}

	.gm-art {
		width: 10.2rem;
		height: 10.2rem;
		padding: 0.3rem;
		border-radius: 1rem;
		border: 2px solid #e7c98e;
		background: #fffdf7;
		box-shadow:
			inset 0 0 0 3px #fff6e0,
			inset 0 0.5rem 1rem rgba(120, 80, 30, 0.16);
	}

	.gm-apron {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		height: 3.72rem;
		margin: 0.45rem 0.15rem 0;
		border-radius: 0.9rem 0.9rem 1.1rem 1.1rem;
		border-top: 3px solid #f0c25a;
		background:
			repeating-linear-gradient(90deg, rgba(70, 35, 12, 0.22) 0 2px, transparent 2px 2.4rem),
			linear-gradient(180deg, #d99a52 0%, #b87334 45%, #7d451d 100%);
		box-shadow:
			inset 0 0.2rem 0.5rem rgba(255, 230, 170, 0.28),
			inset 0 -0.4rem 0.7rem rgba(40, 15, 5, 0.4),
			0 0.35rem 0.6rem rgba(20, 5, 5, 0.35);
	}

	.gm-footlights {
		position: absolute;
		top: -0.42rem;
		left: 19%;
		right: 19%;
		z-index: 6;
		display: flex;
		justify-content: space-between;
	}

	.gm-lamp {
		width: 1.02rem;
		height: 0.72rem;
		border-radius: 0.5rem 0.5rem 0.2rem 0.2rem;
		background: radial-gradient(circle at 50% 28%, #fffbe0, #ffd45c 55%, #e2961f);
		box-shadow:
			0 0 0.7rem 0.14rem rgba(255, 214, 96, 0.85),
			0 0.18rem 0 #7a4a16;
		animation: gm-flicker 2.8s ease-in-out infinite;
	}

	.gm-lamp:nth-child(2n) {
		animation-delay: -0.9s;
	}

	.gm-lamp:nth-child(3n) {
		animation-delay: -1.7s;
	}

	@keyframes gm-flicker {
		0%,
		100% {
			opacity: 0.86;
			transform: scale(1);
		}
		50% {
			opacity: 1;
			transform: scale(1.05);
		}
	}

	.gm-bunnyp {
		position: absolute;
		left: 20%;
		bottom: 0.16rem;
		z-index: 4;
	}

	.gm-bunny {
		position: relative;
		width: 3.3rem;
		height: 3.3rem;
		filter: drop-shadow(0 0.22rem 0.4rem rgba(25, 6, 6, 0.5));
	}

	.gm-seats {
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		bottom: 0.22rem;
		z-index: 5;
		display: flex;
		justify-content: space-around;
		align-items: flex-end;
		pointer-events: none;
	}

	.gm-seat {
		width: 2.35rem;
		height: 1.55rem;
		border-radius: 0.95rem 0.95rem 0.25rem 0.25rem;
		border: 2px solid #e3a94c;
		border-bottom: none;
		background: linear-gradient(180deg, #b52a30 0%, #7c131c 65%, #5e0e15 100%);
		box-shadow:
			inset 0 0.25rem 0.35rem rgba(255, 150, 130, 0.28),
			0 -0.1rem 0.3rem rgba(20, 5, 5, 0.3);
	}

	.gm-options {
		position: relative;
		z-index: 6;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.9rem;
		max-width: 30rem;
		width: 100%;
		margin: 0.58rem auto 0.2rem;
		padding: 0 0.35rem;
	}

	.gm-option {
		min-height: 5.2rem;
		padding: 0.5rem 0.5rem 0.6rem;
		border-radius: 1.5rem 1.5rem 1rem 1rem;
		border: 3px solid #d9a94f;
		background: linear-gradient(180deg, #fffaea 0%, #fbe7bd 55%, #edc98a 100%);
		color: #4a2a12;
		font-size: 1.7rem;
		box-shadow:
			inset 0 0 0 2px #fff5d8,
			0 0.42rem 0 #9d6a2c,
			0 0.75rem 1rem rgba(30, 8, 6, 0.4);
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			border-color 160ms ease,
			background 160ms ease;
		will-change: transform;
	}

	.gm-option:hover:not(:disabled) {
		transform: translateY(-0.3rem) scale(1.02);
		border-color: #f5c451;
		box-shadow:
			inset 0 0 0 2px #fff8e4,
			0 0.62rem 0 #9d6a2c,
			0 0.95rem 1.2rem rgba(30, 8, 6, 0.45),
			0 0 1rem rgba(255, 210, 110, 0.45);
	}

	.gm-option:active:not(:disabled) {
		transform: translateY(0.14rem) scale(0.99);
		box-shadow:
			inset 0 0 0 2px #fff5d8,
			0 0.2rem 0 #9d6a2c,
			0 0.35rem 0.6rem rgba(30, 8, 6, 0.4);
	}

	.gm-option.good {
		z-index: 7;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffbe8 0%, #ffe6ad 60%, #f7c56b 100%);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.35),
			0 0 1.4rem 0.3rem rgba(245, 166, 35, 0.55),
			0 0.42rem 0 #9d6a2c;
		animation: fb-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gm-option.wrong {
		z-index: 7;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff5f1 0%, #ffe0d8 60%, #f7bfb2 100%);
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.46rem rgba(228, 87, 79, 0.28),
			0 0.42rem 0 #9d6a2c;
		animation: fb-option-wobble 420ms ease-in-out 1;
	}

	.gm-option.hint {
		z-index: 7;
		border-color: #f5a623;
		animation: fb-hint-pulse 1.15s ease-in-out infinite alternate;
	}

	@keyframes fb-hint-pulse {
		from {
			box-shadow:
				0 0 0 0.24rem #f5a623,
				0 0 0 0.44rem rgba(245, 166, 35, 0.3),
				0 0 0.8rem rgba(245, 166, 35, 0.35),
				0 0.42rem 0 #9d6a2c;
		}
		to {
			box-shadow:
				0 0 0 0.26rem #f5a623,
				0 0 0 0.5rem rgba(245, 166, 35, 0.42),
				0 0 1.4rem rgba(245, 166, 35, 0.6),
				0 0.42rem 0 #9d6a2c;
		}
	}

	.gm-option-art {
		position: relative;
		display: block;
		width: 3rem;
		height: 2.15rem;
		border-radius: 0.7rem;
		border: 2px solid #a86f2a;
		background: linear-gradient(180deg, #bfe6ff 0 58%, #a9d77e 58% 100%);
		box-shadow:
			inset 0 0 0 2px #fff6df,
			0 0.14rem 0.25rem rgba(70, 35, 10, 0.28);
		overflow: hidden;
		pointer-events: none;
	}

	.gm-option-art::before {
		content: '';
		position: absolute;
		inset: 0;
		border-left: 0.34rem solid #c0282f;
		border-right: 0.34rem solid #c0282f;
		opacity: 0.88;
	}

	.gm-option[data-option='behind'] .gm-option-art {
		background: linear-gradient(180deg, #cfc3f0 0 58%, #8ea36c 58% 100%);
	}

	.gm-mini-sun {
		position: absolute;
		top: 0.28rem;
		right: 0.42rem;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fffbe0, #ffd45c 60%, #f5a623);
		box-shadow: 0 0 0.35rem rgba(255, 210, 90, 0.9);
	}

	.gm-option[data-option='behind'] .gm-mini-sun {
		background: radial-gradient(circle at 35% 30%, #fffbe0, #f5e6a8 60%, #d9c37a);
		box-shadow: none;
		opacity: 0.85;
	}

	/* ── Mobile ───────────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.fb-question {
			padding: 0.48rem 0.6rem 0.55rem;
		}

		.fb-prompt {
			font-size: 1.32rem;
		}

		.fb-helper {
			font-size: 0.82rem;
			padding: 0.3rem 0.68rem;
			border-radius: 1rem;
		}

		.fb-stage {
			border-radius: 1.2rem;
		}

		.fb-option {
			min-height: 4.2rem;
		}

		.fb-option-check {
			min-width: 1.2rem;
			height: 1.2rem;
			font-size: 0.64rem;
			top: 0.16rem;
			right: 0.2rem;
		}

		.fb-option-chip {
			font-size: 0.58rem;
			padding: 0.1rem 0.36rem;
		}

		.gm-stage {
			padding: 0.35rem 0.4rem 0.85rem;
		}

		.gm-stagebox {
			padding-top: 2.35rem;
		}

		.gm-art {
			width: 8.1rem;
			height: 8.1rem;
		}

		.gm-window {
			padding: 0.6rem;
			border-radius: 1.25rem;
		}

		.gm-marquee {
			top: -0.85rem;
			gap: 0.36rem;
			padding: 0.1rem 0.4rem;
		}

		.gm-bulb {
			width: 0.46rem;
			height: 0.46rem;
		}

		.gm-corner {
			width: 0.78rem;
			height: 0.78rem;
		}

		.gm-apron {
			height: 3.4rem;
			margin: 0.42rem 0.1rem 0;
		}

		.gm-seat {
			width: 1.75rem;
			height: 1.2rem;
		}

		.gm-bunny {
			width: 2.6rem;
			height: 2.6rem;
		}

		.gm-bunnyp {
			left: 19%;
			bottom: 0.12rem;
		}

		.gm-lamp {
			width: 0.78rem;
			height: 0.56rem;
		}

		.gm-options {
			gap: 0.65rem;
			margin-top: 0.72rem;
			padding: 0 0.15rem;
		}

		.gm-option {
			min-height: 5rem;
			padding: 0.45rem 0.35rem 0.55rem;
			border-radius: 1.2rem 1.2rem 0.85rem 0.85rem;
			font-size: 1.32rem;
		}

		.gm-option-art {
			width: 2.45rem;
			height: 1.8rem;
		}

		.fb-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.fb-win h2 {
			font-size: 1.65rem;
		}

		.fb-win .actions .btn {
			padding: 0.8rem 1.5rem;
			font-size: 1.2rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.fb-card :where(*),
		.fb-card :where(*)::before,
		.fb-card :where(*)::after {
			animation: none !important;
			transition: none !important;
		}

		.fb-burst {
			display: none !important;
		}

		.fb-option.good,
		.fb-option.wrong,
		.fb-option.hint,
		.fb-bunny.hop,
		.fb-option-check,
		.fb-option-chip,
		.gm-window.glow {
			transform: none !important;
		}

		.gm-option:hover:not(:disabled),
		.gm-option:active:not(:disabled) {
			transform: none;
		}
	}
</style>
