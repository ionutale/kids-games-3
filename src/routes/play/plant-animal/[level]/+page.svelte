<script lang="ts">
	/**
	 * Plant or animal — Nature wheel.
	 * A round explorer's wheel with a dashed tick halo, two halves (Plant green
	 * / Animal honey in the round's option order), the living thing on the
	 * centre hub, a pointer needle and Bunny as guide. Tap a half: the matching
	 * half glows honey, the needle swings to it, the hub hops, 6 sparks fly,
	 * Bunny hops, localized "Yes!" and a 1040 ms hold — the current pip waits
	 * empty through the hold, then fills and the round advances. A wrong half
	 * gets a coral wobble, "Try again!" and a 900 ms lock (misses counted, no
	 * fail state). Hints arrive after 20 s idle or with "? Help": stage 1 shows
	 * the wheel hint, stage 2 highlights the matching half in honey.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_PLANT_ANIMAL_LEVEL,
		PLANT_ANIMAL_ROUNDS,
		getPlantAnimalLevel,
		pickRounds,
		type PlantAnimalId,
		type PlantAnimalRound
	} from '#lib/plant-animal.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import PlantAnimalArt from '#lib/components/PlantAnimalArt.svelte';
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

	let rounds = $state<PlantAnimalRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: PLANT_ANIMAL_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<PlantAnimalId | null>(null);
	let wrongValue = $state<PlantAnimalId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let pauseTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getPlantAnimalLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const hintAnswer = $derived(
		stage === 2 && feedback === null && !won && current !== null ? current.answer : null
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/plant-animal', { locale }));
	const nextHref = $derived(localizeHref(`/play/plant-animal/${levelNumber + 1}`, { locale }));

	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		return () => query.removeEventListener('change', onChange);
	});

	function labelFor(value: PlantAnimalId): string {
		return value === 'plant' ? m.plantani_plant() : m.plantani_animal();
	}

	function clearIdleTimer(): void {
		if (idleTimer) {
			clearTimeout(idleTimer);
			idleTimer = null;
		}
	}

	function clearPauseTimer(): void {
		if (pauseTimer) {
			clearTimeout(pauseTimer);
			pauseTimer = null;
		}
	}

	function clearTimers(): void {
		clearIdleTimer();
		clearPauseTimer();
	}

	function poke(): void {
		clearIdleTimer();
		if (won) return;
		idleTimer = setTimeout(() => {
			idleTimer = null;
			if (alive && !won) idleHint = true;
		}, IDLE_MS);
	}

	function fillPip(index: number): void {
		if (index < 0 || index >= pips.length) return;
		pips = pips.map((done, slot) => (slot === index ? true : done));
	}

	function startRound(): void {
		clearPauseTimer();
		feedback = null;
		picked = null;
		wrongValue = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}

	function startLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		const pickedRounds = pickRounds(config);
		rounds = pickedRounds;
		roundIndex = 0;
		pips = Array.from({ length: pickedRounds.length }, () => false);
		won = false;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: PLANT_ANIMAL_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['plant-animal'].cleared, levelNumber);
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
		if (won || rounds === null || current === null || feedback !== null) return;
		manualHints += 1;
		poke();
	}

	function answer(value: PlantAnimalId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		const snapshot = rounds;
		const roundAt = roundIndex;
		poke();
		if (value === current.answer) {
			picked = value;
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			clearPauseTimer();
			pauseTimer = setTimeout(() => {
				pauseTimer = null;
				if (!alive) return;
				feedback = null;
				picked = null;
				wrongValue = null;
				fillPip(roundAt);
				if (roundAt + 1 >= snapshot.length) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'plant-animal', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			picked = value;
			wrongValue = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			clearPauseTimer();
			pauseTimer = setTimeout(() => {
				pauseTimer = null;
				if (!alive) return;
				feedback = null;
				picked = null;
				wrongValue = null;
				poke();
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

{#snippet sparks(extra: string)}
	<span class="pa-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="pa-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet mark(value: PlantAnimalId)}
	<span class="pa-mark {value}" aria-hidden="true"><i></i><i></i><i></i></span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.plantani_name()}</title>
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
	<div
		class="card pa-card"
		class:reduced
		data-phase={won ? 'done' : 'answer'}
		data-board={won ? rounds?.length : roundIndex + 1}
		data-feedback={won ? '' : (feedback ?? '')}
	>
		{#if !won}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
		{/if}
		{#if current && rounds}
			{#if !won}
				<p class="prompt pa-prompt">{m.plantani_prompt()}</p>
				<p class="pa-wheel-hint">{m.plantani_wheel_hint()}</p>
				<div class="pips pa-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span
							class="pip pa-pip"
							class:full={done}
							data-pip={index}
							data-full={done ? 'true' : 'false'}
						></span>
					{/each}
				</div>
			{/if}
			{#key `${levelNumber}-${roundIndex}-${won ? 'done' : 'play'}`}
				<div
					class="pa-stage nw-stage"
					class:good={correct}
					class:wrong={wrongActive}
					data-phase={won ? 'done' : 'answer'}
					data-board={won ? rounds.length : roundIndex + 1}
					data-round={roundIndex + 1}
					data-total={rounds.length}
					data-level={levelNumber}
					data-subject={current.subject}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={won ? '' : (feedback ?? '')}
					data-picked={picked ?? ''}
					data-misses={misses}
					data-stage={stage}
					data-reduced={reduced ? 'true' : 'false'}
				>
					{#if won}
						{#if !reduced}
							<Confetti />
						{/if}
						<div class="win pa-win">
							<div class="pa-win-art" aria-hidden="true">
								<span class="pa-win-cue"><FruitArt fruit="apple" i={0} /></span>
								<span class="pa-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
							</div>
							<h2>{m.levelComplete()}</h2>
							<p class="cheer">{m.cheer()}</p>
							<div class="pa-win-stars" aria-hidden="true">
								<span>★</span><span>★</span><span>★</span>
							</div>
							{#if levelNumber >= MAX_PLANT_ANIMAL_LEVEL}
								<p class="pa-finish">{m.finishGame()}</p>
							{/if}
							<div class="actions">
								{#if levelNumber < MAX_PLANT_ANIMAL_LEVEL}
									<a class="btn" href={nextHref}>{m.nextLevel()}</a>
								{/if}
								<button class="btn secondary" type="button" onclick={startLevel}>
									{m.replay()}
								</button>
								<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
							</div>
						</div>
					{:else}
						<div class="nw-scene" aria-hidden="true">
							<span class="nw-sun"></span>
							<span class="nw-cloud"></span>
						</div>
						<div class="nw-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={roundIndex} />
						</div>
						<div class="nw-wheel-wrap">
							<span class="nw-halo" aria-hidden="true"></span>
							<div class="nw-wheel">
								<div class="nw-halves" role="group" aria-label={m.plantani_prompt()}>
									{#each current.options as option, index (option)}
										{@const chosen = correct && picked === option}
										{@const missed = wrongActive && option === wrongValue}
										{@const hinted = hintAnswer === option}
										<button
											class="nw-half"
											class:good={chosen}
											class:wrong={missed}
											class:hint={hinted}
											type="button"
											data-option={option}
											data-half={index === 0 ? 'top' : 'bottom'}
											disabled={feedback !== null}
											onclick={() => answer(option)}
										>
											{@render mark(option)}
											<span class="nw-half-label">{labelFor(option)}</span>
										</button>
									{/each}
								</div>
								<span
									class="nw-needle"
									class:on={feedback !== null && picked !== null}
									class:good={correct}
									class:wrong={wrongActive}
									style={`--needle:${picked === null || picked === current.options[0] ? '0deg' : '180deg'}`}
									aria-hidden="true"
								></span>
								<div
									class="nw-hub"
									class:good={correct}
									class:wrong={wrongActive}
									aria-hidden="true"
								>
									<span class="nw-hub-art"><PlantAnimalArt subject={current.subject} /></span>
									{#if correct && !reduced}
										{@render sparks('nw-burst')}
									{/if}
								</div>
							</div>
						</div>
						{#if correct && picked}
							<span class="pa-chip nw-chip">{labelFor(picked)}</span>
						{/if}
					{/if}
				</div>
			{/key}
			{#if !won}
				<p
					class="feedback pa-feedback"
					class:good={correct}
					class:retry={wrongActive}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>
				{#if hintsVisible}
					<div class="hint-box pa-hint">
						{#if stage === 1}
							{m.plantani_wheel_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			{/if}
		{:else}
			<p class="prompt pa-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.pa-prompt {
		margin: 0.4rem 0 0.1rem;
		font-size: 1.9rem;
		line-height: 1.2;
	}

	.pa-wheel-hint {
		margin: 0.2rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.95rem;
		font-weight: 700;
		line-height: 1.35;
		color: var(--ink-soft);
	}

	.pa-pips {
		margin: 0.55rem 0 0.25rem;
	}

	.pa-pips .pa-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.pa-pips .pa-pip.full {
		transform: scale(1.12);
	}

	.pa-feedback {
		margin: 0.35rem 0 0.1rem;
		min-height: 2rem;
		font-size: 1.5rem;
		line-height: 1.3;
	}

	.pa-hint {
		margin-top: 0.85rem;
	}

	/* ── Stage + shared wheel primitives ─────────────────────────────────── */
	.pa-stage {
		position: relative;
		margin-top: 0.45rem;
		border-radius: 1.35rem;
		border: 2.5px solid #e6d3b4;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
		transition: box-shadow 160ms ease;
	}

	.pa-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.pa-stage.good {
		box-shadow: inset 0 0 0 3px rgba(111, 191, 115, 0.52);
	}

	.pa-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.42);
	}

	.pa-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.pa-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: pa-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.pa-spark:nth-child(2n) {
		background: #ffd166;
	}

	.pa-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes pa-spark-fly {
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

	.pa-chip {
		display: inline-block;
		padding: 0.12rem 0.52rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.18rem 0.4rem rgba(140, 90, 20, 0.22);
		animation: pa-chip-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes pa-chip-pop {
		from {
			opacity: 0;
			transform: translateY(0.3rem) scale(0.65);
		}
		to {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	/* CSS-drawn leaf (plant) and paw (animal) marks — no new art assets. */
	.pa-mark {
		position: relative;
		display: inline-block;
		width: 1.5rem;
		height: 1.5rem;
		flex: none;
		color: currentColor;
	}

	.pa-mark i {
		position: absolute;
		display: block;
		background: currentColor;
	}

	.pa-mark.plant i:nth-child(1) {
		left: 0.34rem;
		top: 0.06rem;
		width: 0.8rem;
		height: 1.15rem;
		border-radius: 85% 0 85% 0;
		transform: rotate(22deg);
	}

	.pa-mark.plant i:nth-child(2) {
		left: 0.66rem;
		top: 0.82rem;
		width: 0.14rem;
		height: 0.62rem;
		border-radius: 999px;
		transform: rotate(22deg);
		opacity: 0.85;
	}

	.pa-mark.plant i:nth-child(3) {
		display: none;
	}

	.pa-mark.animal i:nth-child(1) {
		left: 0.18rem;
		top: 0.2rem;
		width: 0.32rem;
		height: 0.4rem;
		border-radius: 50%;
		box-shadow:
			0.4rem -0.14rem 0 currentColor,
			0.8rem 0.08rem 0 currentColor;
	}

	.pa-mark.animal i:nth-child(2) {
		left: 0.28rem;
		top: 0.62rem;
		width: 0.94rem;
		height: 0.72rem;
		border-radius: 50% 50% 45% 45%;
	}

	.pa-mark.animal i:nth-child(3) {
		display: none;
	}

	/* ── Nature wheel (nw-) ──────────────────────────────────────────────── */
	.nw-stage {
		background: linear-gradient(180deg, #cfe7fb 0%, #e8f4ff 26%, #fff3dd 58%, #ffe6c4 100%);
		padding: 0.4rem 0.6rem 0.85rem;
	}

	.nw-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.nw-sun {
		position: absolute;
		top: 0.85rem;
		right: 1.3rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.65);
		animation: pa-sun-pulse 3.6s ease-in-out infinite;
	}

	.nw-cloud {
		position: absolute;
		top: 1.2rem;
		left: 28%;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: pa-cloud-drift 12s ease-in-out infinite alternate;
	}

	.nw-bunny {
		position: absolute;
		z-index: 3;
		top: 0.9rem;
		left: 1.05rem;
		width: 4rem;
		height: 4rem;
	}

	.nw-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.nw-bunny.hop {
		animation: pa-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.nw-wheel-wrap {
		position: relative;
		z-index: 3;
		width: min(18.6rem, 86%);
		aspect-ratio: 1;
		margin: 4.9rem auto 0.25rem;
	}

	.nw-halo {
		position: absolute;
		inset: -0.6rem;
		border-radius: 50%;
		border: 2px dashed rgba(197, 138, 77, 0.55);
		animation: pa-halo-spin 24s linear infinite;
		pointer-events: none;
	}

	@keyframes pa-halo-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	.nw-wheel {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		box-shadow:
			0 0 0 0.28rem #fffdf7,
			0 0 0 0.5rem #c58a4d,
			0 0.65rem 1.1rem rgba(80, 45, 15, 0.24);
	}

	.nw-halves {
		display: flex;
		flex-direction: column;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		overflow: hidden;
	}

	.nw-half {
		position: relative;
		flex: 1 1 50%;
		width: 100%;
		min-height: 44px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-start;
		gap: 0.12rem;
		padding: 0.62rem 0.8rem 0.2rem;
		border: none;
		border-radius: 0;
		color: #fffaf0;
		font: inherit;
		font-weight: 800;
		line-height: 1.15;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition: filter 180ms ease;
	}

	.nw-half[data-half='bottom'] {
		justify-content: flex-end;
		padding: 0.2rem 0.8rem 0.62rem;
	}

	.nw-half:hover:not(:disabled) {
		filter: brightness(1.05);
	}

	.nw-half:disabled {
		cursor: default;
	}

	.nw-half[data-option='plant'] {
		background: linear-gradient(180deg, #86cd8a 0%, #5da85f 70%, #4a8f4e 100%);
	}

	.nw-half[data-option='animal'] {
		background: linear-gradient(180deg, #f5b14a 0%, #e69628 60%, #d08218 100%);
	}

	.nw-half .pa-mark {
		width: 1.3rem;
		height: 1.3rem;
		color: #fffaf0;
		filter: drop-shadow(0 0.08rem 0.1rem rgba(40, 25, 10, 0.3));
	}

	.nw-half-label {
		font-size: 1.12rem;
		letter-spacing: 0.01em;
		white-space: nowrap;
		text-shadow: 0 0.08rem 0.16rem rgba(40, 25, 10, 0.4);
	}

	.nw-half.good {
		animation: nw-half-glow 780ms ease both;
	}

	.nw-half.good[data-option='plant'] {
		background: linear-gradient(180deg, #8ad68e 0%, #5da85f 60%, #3f8444 100%);
		box-shadow:
			inset 0 0 0 0.3rem #fff3c4,
			inset 0 0 1.4rem rgba(255, 230, 150, 0.8);
	}

	.nw-half.good[data-option='animal'] {
		background: linear-gradient(180deg, #ffd166 0%, #f5a623 60%, #d98a1f 100%);
		box-shadow:
			inset 0 0 0 0.3rem #fff8e2,
			inset 0 0 1.4rem rgba(255, 244, 200, 0.85);
	}

	@keyframes nw-half-glow {
		0% {
			filter: brightness(1);
		}
		45% {
			filter: brightness(1.14);
		}
		100% {
			filter: brightness(1.04);
		}
	}

	.nw-half.wrong {
		animation: pa-wobble 420ms ease-in-out 1;
	}

	.nw-half.wrong[data-option='plant'] {
		background: linear-gradient(180deg, #e98a84 0%, #c95a53 100%);
	}

	.nw-half.wrong[data-option='animal'] {
		background: linear-gradient(180deg, #f09a7a 0%, #e4574f 100%);
	}

	.nw-half.hint {
		box-shadow:
			inset 0 0 0 0.3rem #f5a623,
			inset 0 0 1.3rem rgba(255, 243, 196, 0.9);
		animation: nw-half-hint 1s ease-in-out infinite;
	}

	@keyframes nw-half-hint {
		0%,
		100% {
			filter: brightness(1);
		}
		50% {
			filter: brightness(1.12);
		}
	}

	.nw-needle {
		position: absolute;
		left: 50%;
		top: 50%;
		z-index: 4;
		width: 0.5rem;
		height: 36%;
		margin-left: -0.25rem;
		margin-top: -36%;
		border-radius: 999px;
		background: #fffdf7;
		box-shadow:
			0 0 0 2px #f5a623,
			0 0.15rem 0.3rem rgba(60, 40, 15, 0.25);
		transform-origin: 50% 100%;
		transform: rotate(var(--needle, 0deg));
		opacity: 0;
		transition:
			transform 260ms cubic-bezier(0.3, 1.4, 0.5, 1),
			opacity 140ms ease;
		pointer-events: none;
	}

	.nw-needle::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		transform: translateX(-50%);
		border-left: 0.42rem solid transparent;
		border-right: 0.42rem solid transparent;
		border-bottom: 0.62rem solid #f5a623;
	}

	.nw-needle.on {
		opacity: 1;
	}

	.nw-needle.wrong {
		box-shadow:
			0 0 0 2px #e4574f,
			0 0.15rem 0.3rem rgba(60, 40, 15, 0.25);
	}

	.nw-needle.wrong::before {
		border-bottom-color: #e4574f;
	}

	.nw-hub {
		position: absolute;
		left: 50%;
		top: 50%;
		z-index: 5;
		display: grid;
		place-items: center;
		width: 6.5rem;
		height: 6.5rem;
		border-radius: 50%;
		border: 3px solid #c58a4d;
		background: radial-gradient(circle at 50% 42%, #fffdf7 0 62%, #f3e3c8 100%);
		box-shadow: 0 0.35rem 0.7rem rgba(60, 40, 15, 0.28);
		transform: translate(-50%, -50%);
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease;
		pointer-events: none;
	}

	.nw-hub-art {
		display: block;
		width: 72%;
		height: 72%;
	}

	.nw-hub-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.nw-hub.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.26);
		animation: nw-hub-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes nw-hub-hop {
		0%,
		100% {
			transform: translate(-50%, -50%) scale(1);
		}
		38% {
			transform: translate(-50%, calc(-50% - 0.55rem)) scale(1.07) rotate(-2deg);
		}
		68% {
			transform: translate(-50%, calc(-50% + 0.04rem)) scale(1.01) rotate(1deg);
		}
	}

	.nw-hub.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26),
			0 0.35rem 0.7rem rgba(60, 40, 15, 0.28);
		animation: nw-hub-wobble 420ms ease-in-out 1;
	}

	@keyframes nw-hub-wobble {
		0%,
		100% {
			transform: translate(-50%, -50%) rotate(0deg);
		}
		20% {
			transform: translate(calc(-50% - 0.3rem), -50%) rotate(-4deg);
		}
		40% {
			transform: translate(calc(-50% + 0.28rem), -50%) rotate(4deg);
		}
		60% {
			transform: translate(calc(-50% - 0.22rem), -50%) rotate(-3deg);
		}
		80% {
			transform: translate(calc(-50% + 0.16rem), -50%) rotate(2deg);
		}
	}

	.nw-burst {
		left: 50%;
		top: 50%;
	}

	.nw-chip {
		position: absolute;
		right: 0.75rem;
		bottom: 0.65rem;
		z-index: 6;
		pointer-events: none;
	}

	@keyframes pa-bunny-hop {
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

	@keyframes pa-wobble {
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

	@keyframes pa-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.92;
		}
		50% {
			transform: scale(1.07);
			opacity: 1;
		}
	}

	@keyframes pa-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	/* ── Win card ────────────────────────────────────────────────────────── */
	.pa-win {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.pa-win-art {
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

	.pa-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.pa-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pa-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.35rem;
		line-height: 1;
	}

	.pa-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.pa-win h2 {
		margin: 0 0 0.3rem;
		font-size: 1.85rem;
	}

	.pa-win .cheer {
		margin: 0 0 0.6rem;
	}

	.pa-finish {
		margin: 0 0 0.75rem;
		font-weight: 700;
		color: var(--ink-soft);
	}

	/* ── Responsive ──────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.pa-prompt {
			font-size: 1.4rem;
		}

		.pa-wheel-hint {
			font-size: 0.84rem;
		}

		.pa-pips {
			margin: 0.45rem 0 0.2rem;
		}

		.pa-feedback {
			font-size: 1.25rem;
		}

		.nw-stage {
			padding: 0.3rem 0.45rem 0.75rem;
		}

		.nw-bunny {
			top: 0.65rem;
			left: 0.55rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.nw-sun {
			top: 0.7rem;
			right: 0.9rem;
			width: 2rem;
			height: 2rem;
		}

		.nw-cloud {
			top: 1.1rem;
			left: 34%;
			width: 2.8rem;
			height: 0.8rem;
		}

		.nw-wheel-wrap {
			width: min(17.2rem, 90%);
			margin-top: 4.05rem;
		}

		.nw-halo {
			inset: -0.45rem;
		}

		.nw-hub {
			width: 5.3rem;
			height: 5.3rem;
		}

		.nw-half {
			padding: 0.45rem 0.5rem 0.15rem;
		}

		.nw-half[data-half='bottom'] {
			padding: 0.15rem 0.5rem 0.45rem;
		}

		.nw-half-label {
			font-size: 0.98rem;
		}

		.nw-half .pa-mark {
			width: 1.1rem;
			height: 1.1rem;
		}

		.nw-chip {
			right: 0.5rem;
			bottom: 0.5rem;
		}

		.pa-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.pa-win h2 {
			font-size: 1.55rem;
		}
	}

	/* ── Reduced motion ──────────────────────────────────────────────────── */
	.pa-card.reduced *,
	.pa-card.reduced *::before,
	.pa-card.reduced *::after {
		transition-duration: 0s !important;
	}

	.pa-card.reduced :global(.idle-bob),
	.pa-card.reduced :global(.idle-bob-btn),
	.pa-card.reduced :global(.plant-animal-art),
	.pa-card.reduced .nw-sun,
	.pa-card.reduced .nw-cloud,
	.pa-card.reduced .nw-halo,
	.pa-card.reduced .nw-bunny.hop,
	.pa-card.reduced .nw-hub.good,
	.pa-card.reduced .nw-hub.wrong,
	.pa-card.reduced .nw-half.good,
	.pa-card.reduced .nw-half.wrong,
	.pa-card.reduced .nw-half.hint,
	.pa-card.reduced .nw-chip,
	.pa-card.reduced .nw-needle,
	.pa-card.reduced .pa-burst,
	.pa-card.reduced .pa-spark,
	.pa-card.reduced .pa-win-art,
	.pa-card.reduced .pa-win-cue :global(svg),
	.pa-card.reduced .pa-win-stars span {
		animation: none !important;
	}

	.pa-card.reduced .pa-burst {
		display: none !important;
	}

	.pa-card.reduced .nw-bunny.hop {
		transform: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.pa-card *,
		.pa-card *::before,
		.pa-card *::after {
			transition-duration: 0s !important;
		}

		.pa-card :global(.idle-bob),
		.pa-card :global(.idle-bob-btn),
		.pa-card :global(.plant-animal-art),
		.nw-sun,
		.nw-cloud,
		.nw-halo,
		.nw-bunny.hop,
		.nw-hub.good,
		.nw-hub.wrong,
		.nw-half.good,
		.nw-half.wrong,
		.nw-half.hint,
		.nw-chip,
		.nw-needle,
		.pa-burst,
		.pa-spark,
		.pa-win-art,
		.pa-win-cue :global(svg),
		.pa-win-stars span {
			animation: none !important;
		}

		.pa-burst {
			display: none !important;
		}

		.nw-bunny.hop {
			transform: none !important;
		}
	}
</style>
