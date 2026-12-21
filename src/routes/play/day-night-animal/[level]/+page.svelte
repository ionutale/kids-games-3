<script lang="ts">
	/**
	 * Day or night animal — Habitat trail.
	 * A split landscape: a sunny valley on one side and a moonlit pine forest on the
	 * other, in the round's option order. The animal waits on a round trail token
	 * between them while Bunny cheers. Tap a habitat and the token flies down the
	 * dotted trail into it while the other habitat dims: honey ring + ✓, 6 sparks,
	 * a Bunny hop and the localized "Yes!" hold for 1040 ms (the pip waits empty,
	 * then fills and the round advances). A wrong answer turns coral, wobbles,
	 * shows the localized "Try again!" and locks the habitats for 900 ms (misses
	 * counted, no fail state). Hints arrive after 20 s idle or "? Help": stage 1
	 * explains the trail, stage 2 highlights the right habitat in honey. The win
	 * card shows Confetti (skipped under reduced motion), realistic apple and
	 * watermelon in a dashed frame, 3 stars, Next / Play again / All levels.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_DAY_NIGHT_ANIMAL_LEVEL,
		DAY_NIGHT_ANIMAL_ROUNDS,
		getDayNightAnimalLevel,
		pickRounds,
		type DnaId,
		type DayNightAnimalRound
	} from '#lib/day-night-animal.js';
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

	let rounds = $state<DayNightAnimalRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: DAY_NIGHT_ANIMAL_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<DnaId | null>(null);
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
	const config = $derived(getDayNightAnimalLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const lastRound = $derived(
		rounds !== null && rounds.length > 0 ? (rounds[rounds.length - 1] ?? null) : null
	);
	const answerIndex = $derived(current ? current.options.indexOf(current.answer) : 0);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/day-night-animal', { locale }));
	const nextHref = $derived(localizeHref(`/play/day-night-animal/${levelNumber + 1}`, { locale }));

	function labelFor(value: DnaId): string {
		return value === 'day' ? m.dna_day() : m.dna_night();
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
		feedback = null;
		wrongValue = null;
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
		pips = Array.from({ length: DAY_NIGHT_ANIMAL_ROUNDS }, () => false);
		won = false;
		feedback = null;
		wrongValue = null;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: DAY_NIGHT_ANIMAL_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongValue = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['day-night-animal'].cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config && syncedLevel !== levelNumber) {
			syncedLevel = levelNumber;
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

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	function askForHelp(): void {
		if (won || rounds === null || current === null || feedback !== null) return;
		manualHints += 1;
		poke();
	}

	function answer(value: DnaId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		const roundAt = roundIndex;
		const total = rounds.length;
		poke();
		if (value === current.answer) {
			clearRoundTimers();
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			if (reduced) {
				pips = pips.map((done, index) => (index === roundAt ? true : done));
			}
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAt ? true : done));
				feedback = null;
				if (roundAt + 1 >= total) {
					won = true;
					playSfx('win');
					clearTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'day-night-animal', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
			misses += 1;
			wrongValue = value;
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongValue = null;
			}, WRONG_MS);
		}
	}
</script>

{#snippet sparks()}
	<span class="dna-burst tr-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="dna-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet checker()}
	<span class="dna-check tr-check" aria-hidden="true">✓</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.dna_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="prompt">…</p>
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
		<div class="game-top">
			<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
			{#if !won}
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			{/if}
		</div>

		{#if !won && current}
			<div class="dna-wrap">
				<p class="dna-prompt">{m.dna_prompt()}</p>
				<p class="dna-helper">{m.dna_trail_hint()}</p>
				<div class="dna-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span
							class="dna-pip"
							class:full={done}
							data-pip={index}
							data-full={done ? 'true' : 'false'}
						></span>
					{/each}
				</div>

				{#key roundIndex}
					<div
						class="dna-stage tr-stage"
						data-variant="C"
						data-phase="answer"
						data-board={roundIndex + 1}
						data-rounds={DAY_NIGHT_ANIMAL_ROUNDS}
						data-scene={current.scene}
						data-answer={current.answer}
						data-answer-index={answerIndex}
						data-options={current.options.join(',')}
						data-feedback={feedback ?? ''}
						data-stage={stage}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
					>
						<div class="tr-head" aria-hidden="true">
							<div class="tr-bunny" class:hop={correct}>
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
							<span class="tr-trail">
								<span></span><span></span><span></span><span></span><span></span>
							</span>
							<div
								class="tr-token"
								class:good={correct}
								class:fly-left={correct && answerIndex === 0}
								class:fly-right={correct && answerIndex === 1}
								data-token="animal"
							>
								<div class="tr-token-art">
									<BatchSceneArt game="day-night-animal" scene={current.scene} />
								</div>
							</div>
						</div>

						<div class="tr-panels" role="group" aria-label={m.dna_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								<button
									type="button"
									class="dna-option tr-panel"
									class:tr-panel-day={option === 'day'}
									class:tr-panel-night={option === 'night'}
									class:is-good={chosen}
									class:is-wrong={wrongActive && option === wrongValue}
									class:is-dim={correct && !chosen}
									class:hint={stage === 2 && option === current.answer && !correct && !wrongActive}
									data-option={option}
									data-index={index}
									data-side={index === 0 ? 'left' : 'right'}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="tr-biome" aria-hidden="true">
										{#if option === 'day'}
											<span class="tr-sun"></span>
											<span class="tr-cloud"></span>
											<span class="tr-hill tr-hill-day"></span>
											<span class="tr-tree"></span>
											<span class="tr-flower tr-flower-1"></span>
											<span class="tr-flower tr-flower-2"></span>
										{:else}
											<span class="tr-moon"></span>
											<span class="tr-star tr-star-1"></span>
											<span class="tr-star tr-star-2"></span>
											<span class="tr-star tr-star-3"></span>
											<span class="tr-star tr-star-4"></span>
											<span class="tr-hill tr-hill-night"></span>
											<span class="tr-pine tr-pine-1"></span>
											<span class="tr-pine tr-pine-2"></span>
											<span class="tr-firefly tr-firefly-1"></span>
											<span class="tr-firefly tr-firefly-2"></span>
										{/if}
									</span>
									<span class="dna-option-label tr-label">{labelFor(option)}</span>
									{#if chosen}
										{@render checker()}
										{@render sparks()}
									{/if}
								</button>
							{/each}
						</div>
					</div>
				{/key}

				<p
					class="feedback dna-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box dna-hint" data-stage={stage}>
						{#if stage === 1}
							{m.dna_trail_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won && lastRound}
			<div class="dna-wrap">
				<div
					class="dna-stage tr-done"
					data-variant="C"
					data-phase="done"
					data-board={DAY_NIGHT_ANIMAL_ROUNDS}
					data-rounds={DAY_NIGHT_ANIMAL_ROUNDS}
					data-scene={lastRound.scene}
					data-answer={lastRound.answer}
					data-feedback="correct"
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					<Confetti />
					<div class="win dna-win tr-win">
						<div class="dna-win-art" aria-hidden="true">
							<span class="dna-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="dna-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="dna-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_DAY_NIGHT_ANIMAL_LEVEL}
							<p class="dna-finish">{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_DAY_NIGHT_ANIMAL_LEVEL}
								<a class="btn" href={nextHref}>{m.nextLevel()}</a>
							{/if}
							<button class="btn secondary" type="button" onclick={startLevel}>
								{m.replay()}
							</button>
							<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
						</div>
					</div>
				</div>
			</div>
		{/if}
	</div>
{/if}

<style>
	.dna-wrap {
		position: relative;
	}

	.dna-prompt {
		margin: 0.65rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.dna-helper {
		margin: 0.3rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.34rem 0.7rem;
		border-radius: 0.85rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
	}

	.dna-pips {
		display: flex;
		justify-content: center;
		gap: 0.6rem;
		margin: 0.5rem 0 0.4rem;
	}

	.dna-pip {
		display: block;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: #ead9bd;
		border: 2px solid #e0c9a6;
		box-sizing: border-box;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.dna-pip.full {
		background: var(--honey);
		border-color: #d28c17;
		transform: scale(1.12);
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.22),
			inset 0 2px 0 rgba(255, 255, 255, 0.45);
	}

	.dna-feedback {
		margin: 0.55rem 0 0.1rem;
		min-height: 2.1rem;
		font-size: 1.5rem;
	}

	.dna-feedback.good {
		color: rgb(63, 143, 66);
	}

	.dna-feedback.retry {
		color: var(--coral);
	}

	.dna-hint {
		margin-top: 0.85rem;
	}

	/* ── Habitat trail stage ─────────────────────────────────────────────── */
	.dna-stage {
		position: relative;
		margin-top: 0.35rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.tr-stage {
		background: linear-gradient(180deg, #ffe8c4 0%, #fff5e3 30%, #e9dcc6 100%);
		padding: 0.35rem 0.55rem 0.7rem;
	}

	.tr-head {
		position: relative;
		z-index: 4;
		height: 5.2rem;
		pointer-events: none;
	}

	.tr-bunny {
		position: absolute;
		left: 0.9rem;
		top: 0.7rem;
		width: 4rem;
		height: 4rem;
		z-index: 4;
	}

	.tr-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tr-bunny.hop {
		animation: dna-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.tr-trail {
		position: absolute;
		left: 9%;
		right: 9%;
		top: 4rem;
		height: 1.5rem;
		border-bottom: 0.24rem dotted #c9a06a;
		border-radius: 50%;
		z-index: 1;
	}

	.tr-trail span {
		display: none;
	}

	.tr-token {
		position: absolute;
		left: 50%;
		top: 0.15rem;
		z-index: 5;
		width: 4.9rem;
		height: 4.9rem;
		padding: 0.32rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #fffdf7, #f3e3c8);
		border: 3px solid #e6d3b4;
		box-shadow:
			0 0.35rem 0.7rem rgba(80, 50, 20, 0.25),
			inset 0 0 0 0.12rem #fff7ec;
		transform: translateX(-50%);
		box-sizing: border-box;
	}

	.tr-token-art {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		overflow: hidden;
		background: radial-gradient(circle at 50% 35%, #fff7e2, #ffe9bd 55%, #f3d49a 100%);
	}

	.tr-token-art :global(.batch-scene-art) {
		display: block;
		width: 84%;
		height: 84%;
		margin: 0;
	}

	.tr-token.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.4rem rgba(245, 166, 35, 0.3),
			0 0.35rem 0.8rem rgba(140, 90, 20, 0.25);
	}

	.tr-token.fly-left {
		animation: tr-fly-left 640ms cubic-bezier(0.3, 1.25, 0.5, 1) both;
	}

	.tr-token.fly-right {
		animation: tr-fly-right 640ms cubic-bezier(0.3, 1.25, 0.5, 1) both;
	}

	@keyframes tr-fly-left {
		0% {
			left: 50%;
			top: 0.15rem;
			transform: translateX(-50%) scale(1);
		}
		55% {
			left: 37%;
			top: -0.25rem;
			transform: translateX(-50%) scale(1.06) rotate(-5deg);
		}
		100% {
			left: 25%;
			top: 5.4rem;
			transform: translateX(-50%) scale(0.84) rotate(-4deg);
		}
	}

	@keyframes tr-fly-right {
		0% {
			left: 50%;
			top: 0.15rem;
			transform: translateX(-50%) scale(1);
		}
		55% {
			left: 63%;
			top: -0.25rem;
			transform: translateX(-50%) scale(1.06) rotate(5deg);
		}
		100% {
			left: 75%;
			top: 5.4rem;
			transform: translateX(-50%) scale(0.84) rotate(4deg);
		}
	}

	.tr-panels {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.65rem;
		margin-top: 0.15rem;
	}

	.dna-option {
		-webkit-appearance: none;
		appearance: none;
		-webkit-tap-highlight-color: transparent;
		font: inherit;
		color: inherit;
		cursor: pointer;
	}

	.dna-option:disabled {
		cursor: default;
	}

	.dna-option-label {
		display: inline-block;
		font-weight: 800;
		line-height: 1.2;
		white-space: nowrap;
	}

	.dna-check {
		position: absolute;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: #f5a623;
		color: #ffffff;
		border: 2px solid #fffdf7;
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: dna-check-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.dna-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 7;
		pointer-events: none;
	}

	.dna-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: dna-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.dna-spark:nth-child(2n) {
		background: #ffd166;
	}

	.dna-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes dna-spark-fly {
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

	@keyframes dna-check-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes dna-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.025);
		}
	}

	@keyframes dna-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(3.5deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	@keyframes dna-bunny-hop {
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

	.tr-panel {
		position: relative;
		display: block;
		width: 100%;
		height: 13.8rem;
		padding: 0;
		border-radius: 1.15rem;
		border: 3px solid #e6d3b4;
		overflow: hidden;
		background: #fffdf7;
		box-shadow: 0 0.3rem 0.6rem rgba(80, 50, 20, 0.16);
		transition: transform 150ms ease;
	}

	@media (hover: hover) {
		.tr-panel:hover:not(:disabled) {
			transform: translateY(-2px);
		}
	}

	.tr-panel:focus-visible {
		outline: 3px solid rgb(245, 166, 35);
		outline-offset: 3px;
	}

	.tr-panel-day {
		border-color: #b9d9ee;
	}

	.tr-panel-night {
		border-color: #9aa1e8;
	}

	.tr-panel.is-dim {
		opacity: 0.55;
		filter: saturate(0.8);
	}

	.tr-biome {
		position: absolute;
		inset: 0;
		display: block;
		overflow: hidden;
		pointer-events: none;
	}

	.tr-panel-day .tr-biome {
		background: linear-gradient(180deg, #7cc4f7 0%, #bfe4ff 46%, #a6d885 47%, #7fbb5f 100%);
	}

	.tr-panel-night .tr-biome {
		background: linear-gradient(180deg, #1c2552 0%, #343f80 52%, #2c4a44 53%, #223a34 100%);
	}

	.tr-sun {
		position: absolute;
		top: 0.7rem;
		right: 0.8rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.2rem rgba(255, 210, 74, 0.7);
		animation: tr-sun-pulse 3.4s ease-in-out infinite;
	}

	.tr-cloud {
		position: absolute;
		top: 0.9rem;
		left: 0.7rem;
		width: 2.4rem;
		height: 0.7rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.9;
		box-shadow:
			0.7rem 0.2rem 0 -0.1rem #ffffff,
			-0.5rem 0.15rem 0 -0.12rem #ffffff;
		animation: tr-cloud-drift 10s ease-in-out infinite alternate;
	}

	.tr-hill {
		position: absolute;
		left: -12%;
		right: -12%;
		bottom: 0;
		height: 4.6rem;
		border-radius: 50% 50% 0 0;
	}

	.tr-hill-day {
		background: #8fc46e;
		box-shadow: inset 0 0.3rem 0 rgba(255, 255, 255, 0.18);
	}

	.tr-hill-night {
		background: #2f5348;
	}

	.tr-tree {
		position: absolute;
		left: 24%;
		bottom: 3.9rem;
		width: 0.5rem;
		height: 1.5rem;
		border-radius: 0.15rem;
		background: #8a5a3b;
	}

	.tr-tree::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -1.55rem;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 50%;
		background: #5da85f;
		box-shadow: inset -0.3rem -0.3rem 0 rgba(40, 90, 40, 0.22);
		transform: translateX(-50%);
	}

	.tr-flower {
		position: absolute;
		width: 0.66rem;
		height: 0.66rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.34rem 0 0 -0.1rem #ffffff,
			-0.34rem 0 0 -0.1rem #ffffff,
			0 0.34rem 0 -0.1rem #ffffff,
			0 -0.34rem 0 -0.1rem #ffffff;
	}

	.tr-flower-1 {
		left: 0.85rem;
		bottom: 2.6rem;
	}

	.tr-flower-2 {
		right: 0.9rem;
		bottom: 1.9rem;
	}

	.tr-moon {
		position: absolute;
		top: 0.7rem;
		left: 0.8rem;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		box-shadow: inset -0.52rem 0.15rem 0 0 #f8e9b4;
		filter: drop-shadow(0 0 0.45rem rgba(255, 240, 170, 0.6));
	}

	.tr-star {
		position: absolute;
		width: 0.28rem;
		height: 0.28rem;
		border-radius: 50%;
		background: #fff3c4;
		box-shadow: 0 0 0.32rem rgba(255, 243, 196, 0.9);
		animation: tr-star-twinkle 2.4s ease-in-out infinite;
	}

	.tr-star-1 {
		top: 0.7rem;
		right: 1rem;
	}

	.tr-star-2 {
		top: 1.5rem;
		right: 2.4rem;
		animation-delay: -0.7s;
	}

	.tr-star-3 {
		top: 1.1rem;
		right: 0.55rem;
		animation-delay: -1.3s;
	}

	.tr-star-4 {
		top: 2.4rem;
		left: 2.5rem;
		animation-delay: -0.4s;
	}

	.tr-pine {
		position: absolute;
		bottom: 3.3rem;
		background: linear-gradient(180deg, #3f8068, #2f6b58);
		clip-path: polygon(50% 0, 86% 44%, 70% 44%, 100% 100%, 0 100%, 30% 44%, 14% 44%);
	}

	.tr-pine-1 {
		left: 0.6rem;
		width: 2.2rem;
		height: 3.8rem;
	}

	.tr-pine-2 {
		right: 0.7rem;
		width: 1.8rem;
		height: 3.1rem;
		bottom: 3.6rem;
	}

	.tr-firefly {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #ffe97a;
		box-shadow: 0 0 0.55rem 0.18rem rgba(255, 233, 122, 0.75);
		animation: tr-firefly-float 3s ease-in-out infinite;
	}

	.tr-firefly-1 {
		top: 3.3rem;
		left: 32%;
	}

	.tr-firefly-2 {
		top: 4.5rem;
		right: 30%;
		animation-delay: -1.3s;
	}

	.tr-label {
		position: absolute;
		left: 50%;
		bottom: 0.5rem;
		transform: translateX(-50%);
		z-index: 3;
		padding: 0.16rem 0.85rem;
		border-radius: 999px;
		background: #fff7ec;
		color: var(--ink);
		font-size: 1rem;
		box-shadow: 0 0.2rem 0.4rem rgba(30, 20, 10, 0.3);
		pointer-events: none;
	}

	.tr-panel .tr-check {
		top: auto;
		bottom: 0.55rem;
		right: 0.5rem;
		z-index: 6;
	}

	.tr-panel.is-good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.4rem rgba(245, 166, 35, 0.3),
			0 0.45rem 0.8rem rgba(140, 90, 20, 0.22);
		animation: dna-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
		z-index: 5;
	}

	.tr-panel.is-good .tr-label {
		background: #f5a623;
		color: #ffffff;
	}

	.tr-panel.is-wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.2rem #e4574f,
			0 0 0 0.36rem rgba(228, 87, 79, 0.26);
		animation: dna-wobble 420ms ease-in-out 1;
		z-index: 5;
	}

	.tr-panel.is-wrong .tr-label {
		background: #e4574f;
		color: #ffffff;
	}

	.tr-panel.hint:not(.is-good):not(.is-wrong) {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.34),
			0 0.45rem 0.8rem rgba(140, 90, 20, 0.22);
		animation: tr-hint-pulse 1.2s ease-in-out infinite;
	}

	@keyframes tr-hint-pulse {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-0.2rem) scale(1.015);
		}
	}

	@keyframes tr-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.92;
		}
		50% {
			transform: scale(1.08);
			opacity: 1;
		}
	}

	@keyframes tr-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.7rem);
		}
	}

	@keyframes tr-star-twinkle {
		0%,
		100% {
			transform: scale(0.85);
			opacity: 0.55;
		}
		50% {
			transform: scale(1.25);
			opacity: 1;
		}
	}

	@keyframes tr-firefly-float {
		0%,
		100% {
			transform: translate(0, 0);
			opacity: 0.65;
		}
		35% {
			transform: translate(0.4rem, -0.34rem);
			opacity: 1;
		}
		70% {
			transform: translate(-0.24rem, -0.55rem);
			opacity: 0.8;
		}
	}

	/* ── Win card ────────────────────────────────────────────────────────── */
	.tr-done {
		display: block;
		margin-top: 0.55rem;
		border: 0;
		border-radius: 1.3rem;
		overflow: visible;
		background: none;
	}

	.dna-win {
		position: relative;
		z-index: 3;
		padding: 1rem 0.7rem 1.2rem;
	}

	.dna-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.85rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.1rem;
		background: rgb(255, 250, 240);
	}

	.dna-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.dna-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dna-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.7rem;
		line-height: 1;
	}

	.dna-win-stars span {
		display: block;
		animation: dna-star-pop 520ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	.dna-win-stars span:nth-child(2) {
		animation-delay: 120ms;
	}

	.dna-win-stars span:nth-child(3) {
		animation-delay: 240ms;
	}

	@keyframes dna-star-pop {
		from {
			opacity: 0;
			transform: scale(0.4) rotate(-18deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.dna-finish {
		margin: 0.2rem auto 0;
		max-width: 30rem;
		color: var(--ink-soft);
		font-weight: 700;
		font-size: 1rem;
		line-height: 1.4;
	}

	/* ── Mobile ──────────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.dna-prompt {
			font-size: 1.32rem;
		}

		.dna-helper {
			font-size: 0.82rem;
		}

		.dna-pips {
			margin: 0.4rem 0 0.3rem;
		}

		.dna-feedback {
			font-size: 1.25rem;
			min-height: 1.7rem;
			margin-top: 0.45rem;
		}

		.dna-hint {
			margin-top: 0.7rem;
			padding: 0.65rem 0.85rem;
			font-size: 1rem;
			border-radius: 1rem;
		}

		.dna-stage {
			border-radius: 1.15rem;
		}

		.tr-stage {
			padding: 0.3rem 0.44rem 0.6rem;
		}

		.tr-head {
			height: 4.6rem;
		}

		.tr-bunny {
			left: 0.5rem;
			top: 0.65rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.tr-trail {
			top: 3.55rem;
		}

		.tr-token {
			width: 4.3rem;
			height: 4.3rem;
			padding: 0.28rem;
		}

		.tr-panels {
			gap: 0.5rem;
			margin-top: 0.1rem;
		}

		.tr-panel {
			height: 12.4rem;
			border-radius: 0.95rem;
		}

		.tr-sun {
			top: 0.55rem;
			right: 0.55rem;
			width: 2rem;
			height: 2rem;
		}

		.tr-cloud {
			top: 0.7rem;
			left: 0.5rem;
			width: 1.9rem;
			height: 0.58rem;
		}

		.tr-moon {
			top: 0.55rem;
			left: 0.55rem;
			width: 1.9rem;
			height: 1.9rem;
			box-shadow: inset -0.44rem 0.13rem 0 0 #f8e9b4;
		}

		.tr-hill {
			height: 4.1rem;
		}

		.tr-pine-1 {
			left: 0.35rem;
			width: 1.8rem;
			height: 3.2rem;
			bottom: 3.1rem;
		}

		.tr-pine-2 {
			right: 0.4rem;
			width: 1.5rem;
			height: 2.7rem;
			bottom: 3.4rem;
		}

		.tr-tree {
			left: 22%;
			bottom: 3.5rem;
			width: 0.42rem;
			height: 1.25rem;
		}

		.tr-tree::before {
			width: 2rem;
			height: 2rem;
			top: -1.3rem;
		}

		.tr-flower-1 {
			left: 0.55rem;
			bottom: 2.3rem;
		}

		.tr-flower-2 {
			right: 0.55rem;
			bottom: 1.9rem;
		}

		.tr-firefly-1 {
			top: 3.1rem;
			left: 34%;
		}

		.tr-firefly-2 {
			top: 4.2rem;
			right: 30%;
		}

		.tr-label {
			font-size: 0.92rem;
			padding: 0.13rem 0.7rem;
		}

		.tr-panel .tr-check {
			bottom: 0.45rem;
			right: 0.35rem;
		}

		.dna-check {
			width: 1.35rem;
			height: 1.35rem;
			font-size: 0.74rem;
		}

		.dna-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.tr-win h2 {
			font-size: 1.9rem;
		}
	}

	/* ── Reduced motion ──────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.dna-wrap *,
		.dna-wrap *::before,
		.dna-wrap *::after {
			animation: none !important;
			transition-duration: 0s !important;
			transition-delay: 0s !important;
		}

		.dna-wrap :global(.batch-scene-art),
		.dna-wrap :global(.batch-scene-art *),
		.dna-wrap :global(.idle-bob),
		.dna-wrap :global(.idle-sway) {
			animation: none !important;
		}

		.dna-wrap .dna-burst {
			display: none !important;
		}

		.dna-wrap .tr-panel.is-good,
		.dna-wrap .tr-panel.is-wrong,
		.dna-wrap .tr-panel.hint,
		.dna-wrap .tr-bunny.hop {
			transform: none !important;
		}

		.dna-wrap .tr-token {
			left: 50% !important;
			top: 0.15rem !important;
			transform: translateX(-50%) !important;
		}

		.dna-wrap .dna-win-stars span,
		.dna-wrap .dna-win-art {
			opacity: 1 !important;
			transform: none !important;
		}
	}
</style>
