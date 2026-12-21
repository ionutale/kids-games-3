<script lang="ts">
	/**
	 * Land, water, air — Habitat landscape.
	 * A sunny panorama with sky, sun, clouds, hills, butterflies and a grassy bank,
	 * pond and open-air zones; the round's animal or vehicle sits in a framed card
	 * in the middle and Bunny cheers from the bank. Tap the zone where it goes:
	 * a right answer closes a honey ring round the zone with a ✓ badge, hops the
	 * zone and subject, flies 6 sparks, hops Bunny and holds the localized "Yes!"
	 * for 1040 ms while the current pip waits empty, then fills and advances.
	 * A wrong answer wobbles coral with the localized "Try again!" and locks the
	 * zones for 900 ms (misses counted, no fail state). Hints arrive after 20 s
	 * idle or with "? Help": stage 1 explains the scene, stage 2 highlights the
	 * answer zone in honey. The win card shows Confetti, a dashed frame with a
	 * realistic apple and watermelon, 3 stars and Next / Play again / All levels.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		LAND_WATER_AIR_ROUNDS,
		MAX_LAND_WATER_AIR_LEVEL,
		getLandWaterAirLevel,
		pickRounds,
		type HabitatId,
		type LandWaterAirRound
	} from '#lib/land-water-air.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import LandWaterAirArt from '#lib/components/LandWaterAirArt.svelte';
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

	let rounds = $state<LandWaterAirRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: LAND_WATER_AIR_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<HabitatId | null>(null);
	let wrongValue = $state<HabitatId | null>(null);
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
	const config = $derived(getLandWaterAirLevel(levelNumber));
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
	const pathHref = $derived(localizeHref('/play/land-water-air', { locale }));
	const nextHref = $derived(localizeHref(`/play/land-water-air/${levelNumber + 1}`, { locale }));

	function labelFor(value: HabitatId): string {
		if (value === 'land') return m.habitat_land();
		if (value === 'water') return m.habitat_water();
		return m.habitat_air();
	}

	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		return () => query.removeEventListener('change', onChange);
	});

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
		wrongValue = null;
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
		pips = Array.from({ length: LAND_WATER_AIR_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['land-water-air'].cleared, levelNumber);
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

	function answer(value: HabitatId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const snapshot = rounds;
		const roundAt = roundIndex;
		if (value === current.answer) {
			clearRoundTimers();
			picked = value;
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			const lastRound = roundAt + 1 >= snapshot.length;
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, slot) => (slot === roundAt ? true : done));
				resetMarks();
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'land-water-air', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
			picked = value;
			wrongValue = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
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

{#snippet sparks()}
	<span class="lwa-burst hl-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="lwa-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.habitat_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="hl-prompt">…</p>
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
		class="card hl-card"
		data-phase={phase}
		data-board={boardNumber}
		data-feedback={feedback ?? ''}
	>
		<div class="game-top">
			<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
			<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
		</div>

		{#if !won && current}
			<div class="hl-wrap">
				<p class="hl-prompt">{m.habitat_prompt()}</p>
				<p class="hl-helper">{m.habitat_scene_hint()}</p>
				<div class="pips lwa-pips hl-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span
							class="pip lwa-pip"
							class:full={done}
							data-pip={index}
							data-full={done ? 'true' : 'false'}
						></span>
					{/each}
				</div>

				{#key roundIndex}
					<div
						class="lwa-stage hl-stage"
						class:good={correct}
						class:wrong={wrongActive}
						class:reduced
						data-phase="answer"
						data-board={roundIndex + 1}
						data-level={levelNumber}
						data-subject={current.subject}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-feedback={feedback ?? ''}
						data-picked={picked ?? ''}
						data-misses={misses}
						data-stage={stage}
						data-reduced={reduced ? 'true' : 'false'}
					>
						<div class="hl-sky" aria-hidden="true">
							<span class="hl-sun"></span>
							<span class="hl-cloud hl-cloud-1"></span>
							<span class="hl-cloud hl-cloud-2"></span>
							<span class="hl-butterfly hl-butterfly-1"></span>
							<span class="hl-butterfly hl-butterfly-2"></span>
						</div>
						<div class="hl-hills" aria-hidden="true">
							<span class="hl-hill hl-hill-1"></span>
							<span class="hl-hill hl-hill-2"></span>
						</div>
						<div class="hl-bunny lwa-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={roundIndex} />
						</div>
						<div class="hl-traveller" class:hop={correct}>
							<span class="lwa-art hl-traveller-art" aria-hidden="true">
								<LandWaterAirArt subject={current.subject} />
							</span>
						</div>
						<div
							class="hl-zones"
							role="group"
							aria-label={m.habitat_prompt()}
							style={`--zones:${current.options.length}`}
						>
							{#each current.options as option (option)}
								{@const chosen = correct && picked === option}
								{@const missed = wrongActive && (wrongValue === option || picked === option)}
								{@const hinted = hintOption === option}
								<button
									type="button"
									class="lwa-option hl-zone hl-zone-{option}"
									class:good={chosen}
									class:wrong={missed}
									class:hint={hinted}
									class:dim={correct && !chosen}
									data-option={option}
									data-picked={picked === option ? 'true' : 'false'}
									disabled={busy}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="hl-zone-art" aria-hidden="true">
										{#if option === 'land'}
											<i class="hl-land-hill"></i>
											<i class="hl-land-tuft hl-land-tuft-1"></i>
											<i class="hl-land-tuft hl-land-tuft-2"></i>
											<i class="hl-land-flower hl-land-flower-1"></i>
											<i class="hl-land-flower hl-land-flower-2"></i>
										{:else if option === 'water'}
											<i class="hl-water-wave hl-water-wave-1"></i>
											<i class="hl-water-wave hl-water-wave-2"></i>
											<i class="hl-water-sparkle hl-water-sparkle-1"></i>
											<i class="hl-water-sparkle hl-water-sparkle-2"></i>
										{:else}
											<i class="hl-air-cloud hl-air-cloud-1"></i>
											<i class="hl-air-cloud hl-air-cloud-2"></i>
											<i class="hl-air-bird"></i>
										{/if}
									</span>
									<span class="hl-zone-label lwa-option-label">{labelFor(option)}</span>
									{#if chosen}
										<span class="lwa-check hl-check" aria-hidden="true">✓</span>
										{#if !reduced}
											{@render sparks()}
										{/if}
									{/if}
								</button>
							{/each}
						</div>
					</div>
				{/key}

				<p
					class="feedback hl-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box hl-hint" data-stage={stage}>
						{#if stage === 1}
							{m.habitat_scene_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won}
			<div class="hl-wrap">
				<div
					class="lwa-stage hl-stage hl-done-stage"
					class:reduced
					data-phase="done"
					data-board={rounds?.length ?? LAND_WATER_AIR_ROUNDS}
					data-level={levelNumber}
					data-feedback="correct"
					data-misses={misses}
					data-stage={stage}
					data-reduced={reduced ? 'true' : 'false'}
				>
					{#if !reduced}
						<Confetti />
					{/if}
					<div class="win hl-win" data-win>
						<div class="hl-win-art" aria-hidden="true">
							<span class="hl-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="hl-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="hl-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_LAND_WATER_AIR_LEVEL}
							<p class="hl-win-finish">{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_LAND_WATER_AIR_LEVEL}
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
		{:else}
			<p class="hl-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.hl-card {
		min-width: 0;
	}

	.hl-wrap {
		min-width: 0;
		margin-top: 0.35rem;
	}

	.hl-prompt {
		margin: 0.5rem 0 0;
		text-align: center;
		font-size: 1.45rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
		overflow-wrap: anywhere;
	}

	.hl-helper {
		width: fit-content;
		max-width: 100%;
		margin: 0.32rem auto 0;
		padding: 0.3rem 0.7rem;
		border-radius: 0.8rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.lwa-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.lwa-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.lwa-pip.full {
		background: var(--honey);
		border-color: var(--honey);
		transform: scale(1.12);
	}

	/* ── Stage ────────────────────────────────────────────────────────────── */
	.lwa-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.lwa-stage.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 4px #f5a623,
			0 0 0 9px rgba(245, 166, 35, 0.32),
			0 0.8rem 1.4rem rgba(110, 75, 35, 0.22);
	}

	.lwa-stage.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 4px #e4574f,
			0 0.8rem 1.4rem rgba(140, 40, 35, 0.22);
	}

	.hl-stage {
		background: linear-gradient(
			180deg,
			#a9dcff 0%,
			#d6efff 34%,
			#c7ebff 46%,
			#b7e29a 60%,
			#8fc46e 100%
		);
		padding: 5.7rem 0.55rem 0.7rem;
		min-height: 17.5rem;
	}

	.hl-done-stage {
		background: linear-gradient(180deg, #fff8ea, #eef8ff);
		padding: 0.6rem;
		min-height: 0;
	}

	.hl-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.hl-sun {
		position: absolute;
		top: 0.65rem;
		right: 17%;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: lwa-sun-pulse 3.6s ease-in-out infinite;
	}

	.hl-cloud {
		position: absolute;
		width: 4rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.2rem 0.32rem 0 -0.2rem #ffffff,
			-1rem 0.32rem 0 -0.28rem #ffffff;
		animation: lwa-cloud-drift 11s ease-in-out infinite alternate;
	}

	.hl-cloud-1 {
		top: 1.15rem;
		left: 19%;
	}

	.hl-cloud-2 {
		top: 2.4rem;
		left: 46%;
		width: 3rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.hl-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: lwa-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.hl-butterfly::before,
	.hl-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.hl-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.hl-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.hl-butterfly-1 {
		top: 1.5rem;
		left: 36%;
	}

	.hl-butterfly-2 {
		top: 2.8rem;
		left: 57%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.hl-hills {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.hl-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.hl-hill-1 {
		top: 3.4rem;
		left: -8%;
		width: 62%;
		height: 3.9rem;
		background: #b4dd8c;
	}

	.hl-hill-2 {
		top: 3rem;
		right: -10%;
		width: 68%;
		height: 4.3rem;
		background: #9fd175;
	}

	.hl-bunny {
		position: absolute;
		top: 1rem;
		left: 1.15rem;
		z-index: 4;
		width: 4.2rem;
		height: 4.2rem;
	}

	.lwa-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.lwa-bunny.hop {
		animation: lwa-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.hl-traveller {
		position: relative;
		z-index: 3;
		display: grid;
		place-items: center;
		width: 5.4rem;
		height: 5.4rem;
		margin: 0 auto 0.6rem;
		border-radius: 1.3rem;
		border: 2px solid #e6d3b4;
		background: #fffdf7;
		box-shadow: 0 0.45rem 0.9rem rgba(80, 55, 20, 0.22);
	}

	.hl-traveller.hop {
		animation: lwa-subject-hop 680ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.lwa-art {
		display: grid;
		place-items: center;
		overflow: hidden;
	}

	.lwa-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.lwa-art :global(.habitat-subject) {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
	}

	.hl-traveller-art {
		width: 4.4rem;
		height: 4.4rem;
	}

	.hl-zones {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(var(--zones, 2), minmax(0, 1fr));
		gap: 0.55rem;
		max-width: 34rem;
		margin: 0 auto;
		align-items: stretch;
	}

	.lwa-option {
		position: relative;
		cursor: pointer;
		font: inherit;
		color: var(--ink);
		border: 3px solid transparent;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			border-color 180ms ease,
			opacity 180ms ease,
			filter 180ms ease,
			box-shadow 180ms ease;
	}

	.lwa-option:disabled {
		cursor: default;
	}

	.lwa-option.good {
		z-index: 5;
		animation: lwa-zone-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.lwa-option.wrong {
		z-index: 5;
		animation: lwa-wobble 420ms ease-in-out 1;
	}

	.lwa-option.dim {
		opacity: 0.55;
		filter: saturate(0.75);
	}

	.hl-zone {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.25rem;
		min-width: 44px;
		min-height: 6.7rem;
		padding: 0.55rem 0.35rem 0.5rem;
		border-radius: 1.15rem;
		border-color: #fffdf7;
		box-shadow:
			0 0.3rem 0.6rem rgba(50, 70, 30, 0.22),
			inset 0 -0.35rem 0 rgba(0, 0, 0, 0.08);
	}

	.hl-zone-land {
		background: linear-gradient(180deg, #9ed672 0%, #74b854 55%, #5aa148 100%);
	}

	.hl-zone-water {
		background: linear-gradient(180deg, #8fd3ff 0%, #4fa9e6 52%, #2f7fc4 100%);
	}

	.hl-zone-air {
		background: linear-gradient(180deg, #7cc4f5 0%, #b8e3ff 60%, #eaf7ff 100%);
	}

	.hl-zone-art {
		position: absolute;
		inset: 0;
		overflow: hidden;
		border-radius: 0.85rem;
		pointer-events: none;
	}

	.hl-land-hill {
		position: absolute;
		left: 8%;
		right: 8%;
		bottom: -38%;
		height: 92%;
		border-radius: 50% 50% 0 0;
		background: #4f9a45;
		opacity: 0.72;
	}

	.hl-land-tuft {
		position: absolute;
		bottom: 0.45rem;
		width: 0.34rem;
		height: 0.8rem;
		border-radius: 999px 999px 0 0;
		background: #3c8438;
	}

	.hl-land-tuft-1 {
		left: 14%;
		transform: rotate(-14deg);
	}

	.hl-land-tuft-2 {
		right: 14%;
		transform: rotate(14deg);
	}

	.hl-land-flower {
		position: absolute;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 34%, #fffdf7 36% 100%);
		box-shadow: 0 0 0.2rem rgba(255, 255, 255, 0.5);
	}

	.hl-land-flower-1 {
		top: 0.55rem;
		left: 22%;
	}

	.hl-land-flower-2 {
		top: 0.85rem;
		right: 20%;
	}

	.hl-water-wave {
		position: absolute;
		left: -25%;
		right: -25%;
		height: 46%;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.26);
		animation: lwa-wave-drift 3.2s ease-in-out infinite alternate;
	}

	.hl-water-wave-1 {
		bottom: 18%;
	}

	.hl-water-wave-2 {
		bottom: 2%;
		opacity: 0.65;
		animation-direction: alternate-reverse;
		animation-duration: 4s;
	}

	.hl-water-sparkle {
		position: absolute;
		width: 0.9rem;
		height: 0.16rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.75);
	}

	.hl-water-sparkle-1 {
		top: 0.85rem;
		left: 22%;
		transform: rotate(-12deg);
	}

	.hl-water-sparkle-2 {
		top: 1.35rem;
		right: 20%;
		transform: rotate(10deg);
	}

	.hl-air-cloud {
		position: absolute;
		height: 0.8rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.92);
		box-shadow:
			0.75rem 0.22rem 0 -0.16rem #ffffff,
			-0.65rem 0.22rem 0 -0.2rem #ffffff;
	}

	.hl-air-cloud-1 {
		top: 0.8rem;
		left: 14%;
		width: 2.2rem;
	}

	.hl-air-cloud-2 {
		top: 1.5rem;
		right: 12%;
		width: 1.7rem;
		height: 0.65rem;
	}

	.hl-air-bird {
		position: absolute;
		top: 0.55rem;
		left: 46%;
		width: 1rem;
		height: 0.5rem;
		border-top: 2px solid #4a6f96;
		border-radius: 50% 50% 0 0;
		transform: rotate(-8deg);
	}

	.hl-zone-label {
		position: relative;
		z-index: 2;
		display: inline-flex;
		align-items: center;
		padding: 0.16rem 0.62rem;
		border-radius: 999px;
		background: #fffdf7;
		color: #4a342e;
		font-weight: 800;
		font-size: 0.95rem;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.15rem 0.3rem rgba(40, 30, 10, 0.2);
	}

	.hl-zone.good {
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.35),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.25);
	}

	.hl-zone.wrong {
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.28);
	}

	.hl-zone.hint {
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.35),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.25);
		animation: lwa-hint-pulse 1.05s ease-in-out infinite;
	}

	.lwa-check {
		position: absolute;
		top: -0.5rem;
		right: -0.42rem;
		z-index: 7;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.9rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.3);
		pointer-events: none;
		animation: lwa-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.lwa-burst {
		position: absolute;
		display: block;
		left: 50%;
		top: 45%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.lwa-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: lwa-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.lwa-spark:nth-child(2n) {
		background: #ffd166;
	}

	.lwa-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.hl-feedback {
		margin: 0.4rem 0 0.25rem;
		min-height: 2rem;
	}

	.hl-hint {
		margin-top: 0.6rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.hl-win {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.hl-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 1rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.55rem 1.4rem;
		border: 3px dashed rgb(201, 154, 94);
		border-radius: 1.4rem;
		background: rgb(255, 250, 240);
		box-shadow:
			inset 0 0 0 0.35rem rgba(255, 255, 255, 0.6),
			0 0.6rem 1.2rem rgba(110, 75, 35, 0.16);
		animation: lwa-done-pop 480ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	.hl-win-cue {
		display: grid;
		place-items: center;
		width: 4.6rem;
		height: 4.6rem;
	}

	.hl-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hl-win h2 {
		margin: 0.15rem 0 0;
		font-size: 1.9rem;
		line-height: 1.15;
		color: #3a2a22;
	}

	.hl-win .cheer {
		margin: 0.1rem auto 0;
		max-width: 28rem;
		color: #7c6454;
		font-weight: 600;
		font-size: 0.98rem;
		line-height: 1.4;
	}

	.hl-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.35rem;
		margin: 0.2rem 0 0.55rem;
		font-size: 2rem;
		line-height: 1;
		color: rgb(245, 166, 35);
		text-shadow:
			0 0.14rem 0 #c98214,
			0 0.3rem 0.5rem rgba(120, 80, 30, 0.3);
	}

	.hl-win-stars span {
		display: block;
		animation: lwa-star-pop 520ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	.hl-win-stars span:nth-child(2) {
		animation-delay: 120ms;
		transform: translateY(-2px) rotate(10deg);
	}

	.hl-win-stars span:nth-child(3) {
		animation-delay: 240ms;
	}

	.hl-win-finish {
		margin: 0.2rem auto 0;
		max-width: 28rem;
		color: #7c6454;
		font-weight: 700;
		font-size: 0.95rem;
		line-height: 1.4;
	}

	.hl-win .actions {
		display: flex;
		justify-content: center;
		gap: 1rem;
		flex-wrap: wrap;
		margin-top: 1rem;
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes lwa-sun-pulse {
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

	@keyframes lwa-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes lwa-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-4deg);
		}
		35% {
			transform: translate(0.4rem, -0.32rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.22rem, -0.55rem) rotate(-3deg);
		}
	}

	@keyframes lwa-wave-drift {
		from {
			transform: translateX(-0.55rem);
		}
		to {
			transform: translateX(0.55rem);
		}
	}

	@keyframes lwa-zone-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.55rem) scale(1.04) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.02);
		}
	}

	@keyframes lwa-subject-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.6rem) scale(1.06) rotate(-2deg);
		}
		65% {
			transform: translateY(0.05rem) scale(0.99);
		}
	}

	@keyframes lwa-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2.5deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	@keyframes lwa-pop {
		from {
			opacity: 0;
			transform: scale(0.45) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes lwa-spark-fly {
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

	@keyframes lwa-bunny-hop {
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

	@keyframes lwa-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.035);
		}
	}

	@keyframes lwa-done-pop {
		from {
			opacity: 0;
			transform: scale(0.8) translateY(0.5rem);
		}
		to {
			opacity: 1;
			transform: scale(1) translateY(0);
		}
	}

	@keyframes lwa-star-pop {
		from {
			opacity: 0;
			transform: scale(0.3) rotate(-24deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	/* ── Mobile ───────────────────────────────────────────────────────────── */
	@media (max-width: 720px) {
		.hl-prompt {
			font-size: 1.22rem;
		}

		.hl-helper {
			font-size: 0.84rem;
		}

		.lwa-stage {
			border-radius: 1.15rem;
		}

		.hl-stage {
			padding: 4.9rem 0.4rem 0.55rem;
		}

		.hl-bunny {
			top: 0.85rem;
			left: 0.6rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.hl-sun {
			top: 0.55rem;
			right: 13%;
			width: 2.3rem;
			height: 2.3rem;
		}

		.hl-cloud-1 {
			top: 1rem;
			left: 23%;
			width: 3rem;
			height: 0.85rem;
		}

		.hl-cloud-2 {
			top: 2rem;
			left: 46%;
			width: 2.2rem;
			height: 0.66rem;
		}

		.hl-butterfly-1 {
			top: 1.35rem;
			left: 44%;
			width: 0.8rem;
			height: 0.6rem;
		}

		.hl-butterfly-2 {
			top: 2.5rem;
			left: 63%;
			width: 0.8rem;
			height: 0.6rem;
		}

		.hl-hill-1 {
			top: 3rem;
			height: 3rem;
		}

		.hl-hill-2 {
			top: 2.7rem;
			height: 3.3rem;
		}

		.hl-traveller {
			width: 4.5rem;
			height: 4.5rem;
			margin-bottom: 0.5rem;
		}

		.hl-traveller-art {
			width: 3.7rem;
			height: 3.7rem;
		}

		.hl-zones {
			gap: 0.4rem;
		}

		.hl-zone {
			min-height: 5.9rem;
			padding: 0.45rem 0.2rem 0.4rem;
			border-radius: 0.95rem;
		}

		.hl-zone-label {
			font-size: 0.82rem;
			padding: 0.12rem 0.44rem;
		}

		.hl-air-bird {
			display: none;
		}

		.lwa-check {
			width: 1.4rem;
			height: 1.4rem;
			font-size: 0.8rem;
			top: -0.42rem;
			right: -0.32rem;
		}

		.hl-feedback {
			font-size: 1.15rem;
			min-height: 1.7rem;
		}

		.hl-win {
			padding: 0.8rem 0.4rem 1rem;
		}

		.hl-win-art {
			gap: 0.7rem;
			padding: 0.45rem 1rem;
		}

		.hl-win-cue {
			width: 3.9rem;
			height: 3.9rem;
		}

		.hl-win h2 {
			font-size: 1.6rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.hl-wrap *,
		.hl-wrap *::before,
		.hl-wrap *::after {
			animation: none !important;
			transition-duration: 0s !important;
			transition-delay: 0s !important;
		}

		.lwa-burst {
			display: none !important;
		}

		.lwa-option.good,
		.lwa-option.wrong,
		.lwa-option.hint,
		.lwa-bunny.hop,
		.hl-traveller.hop {
			transform: none !important;
		}

		.hl-win-art,
		.hl-win-stars span {
			opacity: 1 !important;
			transform: none !important;
		}
	}
</style>
