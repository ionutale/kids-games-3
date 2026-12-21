<script lang="ts">
	/**
	 * Magnet or not — Magnet crane (variant C).
	 * A bright building site with a lattice crane mast, jib, brace, flag, cable and a
	 * big magnet hook above a wooden crate holding the object, Bunny as crane operator
	 * in a hard hat. Two chunky control levers say Magnet / Not magnet. Pull the right
	 * lever: the lever gets a honey ring + ✓, six sparks fly, Bunny hops, the hook and
	 * crate hoist on a Magnet answer, localized "Yes!" shows and a 1040 ms hold keeps
	 * the current pip empty until the round advances. A wrong lever wobbles coral with
	 * localized "Try again!" and locks the levers for 900 ms (misses counted, no fail
	 * state). Hints arrive after 20 s idle or with "? Help": stage 1 shows the crane
	 * help, stage 2 highlights the right lever in honey.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAGNET_OR_NOT_ROUNDS,
		MAX_MAGNET_OR_NOT_LEVEL,
		getMagnetOrNotLevel,
		pickRounds,
		type MagnetId,
		type MagnetOrNotRound
	} from '#lib/magnet-or-not.js';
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

	let rounds = $state<MagnetOrNotRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: MAGNET_OR_NOT_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<MagnetId | null>(null);
	let wrongOption = $state<MagnetId | null>(null);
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
	const config = $derived(getMagnetOrNotLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct' && picked === current?.answer);
	const wrongActive = $derived(feedback === 'wrong');
	const liftCrate = $derived(correct && current?.answer === 'magnet');
	const phase = $derived<'answer' | 'done'>(won ? 'done' : 'answer');
	const boardNumber = $derived(
		rounds !== null ? (won ? rounds.length : Math.min(roundIndex + 1, rounds.length)) : 1
	);
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const hintOption = $derived(
		stage === 2 && feedback === null && !won && current !== null ? current.answer : null
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/magnet-or-not', { locale }));
	const nextHref = $derived(localizeHref(`/play/magnet-or-not/${levelNumber + 1}`, { locale }));

	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		return () => query.removeEventListener('change', onChange);
	});

	function labelFor(value: MagnetId): string {
		return value === 'magnet' ? m.magnet_yes() : m.magnet_no();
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
		wrongOption = null;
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
		pips = Array.from({ length: MAGNET_OR_NOT_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['magnet-or-not'].cleared, levelNumber);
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

	function answer(value: MagnetId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const snapshot = rounds;
		const roundAt = roundIndex;
		if (value === current.answer) {
			picked = value;
			wrongOption = null;
			feedback = 'correct';
			playSfx('correct');
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				feedback = null;
				picked = null;
				wrongOption = null;
				pips = pips.map((done, index) => (index === roundAt ? true : done));
				if (roundAt + 1 >= snapshot.length) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'magnet-or-not', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			picked = value;
			wrongOption = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			clearWrongTimer();
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				picked = null;
				wrongOption = null;
				poke();
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

{#snippet sparks()}
	<span class="mc-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="mc-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.magnet_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="mc-prompt">…</p>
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
		class="card mc-card"
		data-phase={phase}
		data-board={boardNumber}
		data-feedback={won ? '' : (feedback ?? '')}
	>
		{#if !won}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
		{/if}
		{#if current && rounds}
			<div class="mc-wrap">
				{#if !won}
					<p class="mc-prompt">{m.magnet_prompt()}</p>
					<p
						class="mc-helper feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}
							{m.correctTap()}
						{:else if feedback === 'wrong'}
							{m.tryAgain()}
						{:else}
							{m.magnet_crane_hint()}
						{/if}
					</p>
					<div class="mc-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span
								class="mc-pip"
								class:full={done}
								data-pip={index}
								data-full={done ? 'true' : 'false'}
							></span>
						{/each}
					</div>
				{/if}

				{#key roundIndex}
					<div
						class="mc-stage"
						class:lift={liftCrate}
						class:good={correct}
						class:wrong={wrongActive}
						data-phase={phase}
						data-board={boardNumber}
						data-round={roundIndex + 1}
						data-total={rounds.length}
						data-level={levelNumber}
						data-scene={current.scene}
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
							<div class="win mc-win">
								<div class="mc-win-art" aria-hidden="true">
									<span class="mc-win-cue"><FruitArt fruit="apple" i={0} /></span>
									<span class="mc-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
								</div>
								<h2>{m.levelComplete()}</h2>
								<p class="cheer">{m.cheer()}</p>
								<div class="mc-win-stars" aria-hidden="true">
									<span>★</span><span>★</span><span>★</span>
								</div>
								{#if levelNumber >= MAX_MAGNET_OR_NOT_LEVEL}
									<p class="mc-finish">{m.finishGame()}</p>
								{/if}
								<div class="actions">
									{#if levelNumber < MAX_MAGNET_OR_NOT_LEVEL}
										<a class="btn" href={nextHref}>{m.nextLevel()}</a>
									{/if}
									<button class="btn secondary" type="button" onclick={startLevel}>
										{m.replay()}
									</button>
									<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
								</div>
							</div>
						{:else}
							<div class="mc-scene" aria-hidden="true">
								<i class="mc-sun"></i>
								<i class="mc-cloud mc-cloud-1"></i>
								<i class="mc-cloud mc-cloud-2"></i>
								<span class="mc-ground"></span>
								<span class="mc-mast"><i class="mc-flag"></i></span>
								<span class="mc-jib"></span>
								<span class="mc-brace"></span>
							</div>
							<div class="mc-bunny" class:hop={correct} aria-hidden="true">
								<span class="mc-hat"></span>
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
							<div class="mc-stack">
								<div class="mc-hook" aria-hidden="true">
									<span class="mc-cable"></span>
									<span class="mc-magnet">
										<i class="mc-pole mc-pole-l"></i>
										<i class="mc-pole mc-pole-r"></i>
									</span>
								</div>
								<div class="mc-crate">
									<span class="mc-object" class:hop={correct} aria-hidden="true">
										<BatchSceneArt game="magnet-or-not" scene={current.scene} />
									</span>
								</div>
							</div>
							<div class="mc-options" role="group" aria-label={m.magnet_prompt()}>
								{#each current.options as option, index (option)}
									{@const chosen = correct && option === current.answer}
									<button
										type="button"
										class="mc-opt"
										class:good={chosen}
										class:wrong={wrongActive && option === wrongOption}
										class:hint={hintOption === option}
										data-option={option}
										data-index={index}
										data-kind={option}
										disabled={feedback !== null}
										onclick={() => answer(option)}
									>
										<span class="mc-arm" aria-hidden="true"><i class="mc-knob"></i></span>
										<span class="mc-opt-text">{labelFor(option)}</span>
										{#if chosen}
											<span class="mc-check" aria-hidden="true">✓</span>
											{#if !reduced}
												{@render sparks()}
											{/if}
										{/if}
									</button>
								{/each}
							</div>
						{/if}
					</div>
				{/key}

				{#if hintsVisible}
					<div class="hint-box mc-hint">
						{#if stage === 1}
							{m.magnet_crane_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else}
			<p class="mc-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.mc-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.mc-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.mc-helper {
		width: fit-content;
		max-width: 100%;
		min-height: 0;
		margin: 0.45rem auto 0.1rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.92rem;
		font-weight: 700;
		line-height: 1.35;
		text-align: center;
		transition:
			background 160ms ease,
			color 160ms ease,
			border-color 160ms ease;
	}

	.mc-helper.good {
		background: #eef9ea;
		border-color: #b9e0b4;
		color: #2d6b32;
	}

	.mc-helper.retry {
		background: #fdecea;
		border-color: #f2b8b3;
		color: #b93a34;
	}

	.mc-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		width: fit-content;
		margin: 0.5rem auto 0.65rem;
		padding: 0.3rem 0.55rem;
		border-radius: 0.7rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.mc-pip {
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.mc-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: scale(1.05);
	}

	.mc-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.86rem;
		font-weight: 900;
	}

	.mc-hint {
		margin-top: 0.85rem;
	}

	/* ── Stage ────────────────────────────────────────────────────────────── */
	.mc-stage {
		position: relative;
		margin-top: 0.2rem;
		border-radius: 1.35rem;
		border: 2.5px solid #e6d3b4;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
		background: linear-gradient(180deg, #bfe3fb 0%, #e6f4ff 34%, #fff3da 72%, #f7deb4 100%);
		padding: 0.4rem 0.6rem 0.85rem;
		transition: box-shadow 160ms ease;
	}

	.mc-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.mc-stage.good {
		box-shadow: inset 0 0 0 3px rgba(111, 191, 115, 0.52);
	}

	.mc-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.42);
	}

	/* ── Building site scene ──────────────────────────────────────────────── */
	.mc-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.mc-sun {
		position: absolute;
		top: 0.85rem;
		right: 2rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.65);
		animation: mc-sun-pulse 3.6s ease-in-out infinite;
	}

	.mc-cloud {
		position: absolute;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: mc-cloud-drift 12s ease-in-out infinite alternate;
	}

	.mc-cloud-1 {
		top: 1.2rem;
		left: 30%;
	}

	.mc-cloud-2 {
		top: 3.3rem;
		left: 52%;
		width: 2.6rem;
		height: 0.78rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.mc-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.9rem;
		background: linear-gradient(180deg, #b7d98f, #8fc46e);
		border-top: 0.2rem solid #a4cc7a;
	}

	.mc-mast {
		position: absolute;
		top: 0.3rem;
		right: 1.05rem;
		width: 0.92rem;
		height: 11.6rem;
		border-radius: 0.2rem;
		background:
			repeating-linear-gradient(45deg, transparent 0 0.42rem, #b07436 0.42rem 0.56rem),
			repeating-linear-gradient(-45deg, transparent 0 0.42rem, #cf9552 0.42rem 0.56rem), #d9a363;
		box-shadow: 0 0.2rem 0.4rem rgba(80, 45, 15, 0.22);
		z-index: 1;
	}

	.mc-flag {
		position: absolute;
		top: 0.1rem;
		right: 0.86rem;
		width: 1.9rem;
		height: 1.05rem;
		clip-path: polygon(0 0, 100% 50%, 0 100%);
		background: #e4574f;
		transform-origin: 100% 50%;
		animation: mc-flag-sway 2.8s ease-in-out infinite;
	}

	.mc-jib {
		position: absolute;
		top: 1.05rem;
		left: 50%;
		right: 1.05rem;
		height: 0.55rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow:
			0 0.16rem 0 #8a5726,
			0 0.28rem 0.4rem rgba(80, 45, 15, 0.18);
		z-index: 2;
	}

	.mc-brace {
		position: absolute;
		top: 1.45rem;
		left: 51%;
		right: 1.85rem;
		height: 0.2rem;
		border-radius: 999px;
		background: #c58a4d;
		transform-origin: 100% 50%;
		transform: rotate(15deg);
		z-index: 1;
	}

	.mc-bunny {
		position: absolute;
		z-index: 3;
		top: 1.1rem;
		left: 1.1rem;
		width: 3.7rem;
		height: 3.7rem;
	}

	.mc-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mc-bunny.hop {
		animation: mc-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.mc-hat {
		position: absolute;
		top: -0.28rem;
		left: 50%;
		z-index: 4;
		width: 2.2rem;
		height: 1rem;
		margin-left: -1.1rem;
		border-radius: 999px 999px 0.28rem 0.28rem;
		background: linear-gradient(180deg, #ffd166, #f5a623);
		border: 2px solid #c9821a;
		box-shadow: 0 0.12rem 0.2rem rgba(120, 70, 10, 0.25);
	}

	.mc-stack {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: fit-content;
		margin: 1.45rem auto 0;
	}

	.mc-hook {
		display: flex;
		flex-direction: column;
		align-items: center;
		transform-origin: 50% 0;
		animation: mc-hook-sway 3.4s ease-in-out infinite;
	}

	.mc-cable {
		display: block;
		width: 0.2rem;
		height: 2.05rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #9aa0a8, #6f767e);
	}

	.mc-magnet {
		position: relative;
		display: block;
		width: 3.3rem;
		height: 2.1rem;
		border: 0.54rem solid #e4574f;
		border-top: none;
		border-radius: 0 0 1.6rem 1.6rem;
		box-sizing: border-box;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.22), transparent 55%);
		box-shadow: 0 0.22rem 0.45rem rgba(120, 50, 30, 0.22);
	}

	.mc-pole {
		position: absolute;
		top: -0.04rem;
		width: 0.54rem;
		height: 0.6rem;
		border-radius: 0.14rem 0.14rem 0 0;
		background: linear-gradient(180deg, #eef1f5, #b9c0c9);
	}

	.mc-pole-l {
		left: -0.54rem;
	}

	.mc-pole-r {
		right: -0.54rem;
	}

	.mc-crate {
		position: relative;
		margin-top: 0.35rem;
		padding: 0.32rem 0.7rem;
		border-radius: 0.65rem;
		border: 2px solid #a86d34;
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.18) 0 3px, transparent 3px 11px),
			linear-gradient(180deg, #e2b376, #c98f4d);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.4),
			0 0.25rem 0 #8a5726,
			0 0.42rem 0.6rem rgba(80, 45, 15, 0.2);
	}

	.mc-object {
		display: block;
		position: relative;
		width: 4.8rem;
		height: 4.8rem;
		transition:
			box-shadow 180ms ease,
			transform 180ms ease;
	}

	.mc-object :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.mc-object.hop {
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.4rem rgba(245, 166, 35, 0.3);
		border-radius: 1rem;
		animation: mc-object-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.mc-stage.lift .mc-hook {
		animation: mc-hoist 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.mc-stage.lift .mc-crate {
		animation: mc-crate-lift 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes mc-hoist {
		0% {
			transform: translateY(0) rotate(0deg);
		}
		40% {
			transform: translateY(-0.5rem) rotate(-3deg);
		}
		70% {
			transform: translateY(-0.34rem) rotate(2deg);
		}
		100% {
			transform: translateY(-0.42rem) rotate(0deg);
		}
	}

	@keyframes mc-crate-lift {
		0% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.5rem) scale(1.03) rotate(-1.5deg);
		}
		70% {
			transform: translateY(-0.36rem) scale(1) rotate(1deg);
		}
		100% {
			transform: translateY(-0.42rem) scale(1.02) rotate(0deg);
		}
	}

	@keyframes mc-object-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.55rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.03);
		}
	}

	@keyframes mc-bunny-hop {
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

	@keyframes mc-sun-pulse {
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

	@keyframes mc-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.7rem);
		}
	}

	@keyframes mc-hook-sway {
		0%,
		100% {
			transform: rotate(-2.5deg);
		}
		50% {
			transform: rotate(2.5deg);
		}
	}

	@keyframes mc-flag-sway {
		0%,
		100% {
			transform: skewY(-4deg);
		}
		50% {
			transform: skewY(5deg);
		}
	}

	/* ── Control levers ───────────────────────────────────────────────────── */
	.mc-options {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.6rem;
		width: 100%;
		max-width: 31rem;
		margin: 0.55rem auto 0;
	}

	.mc-opt {
		--base: #b98a5a;
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.18rem;
		width: 100%;
		min-width: 0;
		min-height: 4.9rem;
		padding: 0.45rem 0.5rem 0.5rem;
		border: 2px solid #b98a5a;
		border-radius: 0.95rem;
		background: linear-gradient(180deg, #fff6e4, #f1dcb8);
		box-shadow: 0 0.22rem 0 #b98a5a;
		color: var(--ink);
		font: inherit;
		font-size: 1rem;
		font-weight: 800;
		cursor: pointer;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
		-webkit-tap-highlight-color: transparent;
	}

	.mc-opt:disabled {
		cursor: default;
	}

	.mc-opt-text {
		position: relative;
		z-index: 2;
		line-height: 1.15;
		text-align: center;
	}

	.mc-arm {
		display: block;
		position: relative;
		width: 0.42rem;
		height: 1.55rem;
		margin-bottom: 0.08rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #9aa0a8, #6f767e);
		transform-origin: 50% 100%;
		transform: rotate(-14deg);
		transition: transform 180ms ease;
	}

	.mc-opt[data-kind='not'] .mc-arm {
		transform: rotate(14deg);
	}

	.mc-knob {
		position: absolute;
		top: -0.58rem;
		left: 50%;
		width: 1.1rem;
		height: 1.1rem;
		margin-left: -0.55rem;
		border-radius: 50%;
		border: 2px solid #c9821a;
		background: radial-gradient(circle at 35% 30%, #ffe7a8, #f5a623 60%, #d98a1f);
		box-shadow: 0 0.14rem 0.28rem rgba(120, 70, 10, 0.3);
	}

	.mc-opt.good {
		z-index: 5;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: mc-opt-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.mc-opt.wrong {
		z-index: 5;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: mc-opt-wobble 420ms ease-in-out 1;
	}

	.mc-opt.hint {
		z-index: 4;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.6),
			0 0 0 0.42rem rgba(245, 166, 35, 0.26),
			0 0.28rem 0 var(--base);
		animation: mc-hint-pulse 1.1s ease-in-out infinite alternate;
	}

	@keyframes mc-hint-pulse {
		from {
			box-shadow:
				0 0 0 0.2rem rgba(245, 166, 35, 0.55),
				0 0 0 0.38rem rgba(245, 166, 35, 0.22),
				0 0.28rem 0 var(--base);
		}
		to {
			box-shadow:
				0 0 0 0.28rem #f5a623,
				0 0 0 0.5rem rgba(245, 166, 35, 0.32),
				0 0.28rem 0 var(--base);
		}
	}

	@keyframes mc-opt-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.42rem) scale(1.06) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(0.8deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.03);
		}
	}

	@keyframes mc-opt-wobble {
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
			transform: translateX(-0.24rem) rotate(-2.5deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(1.5deg);
		}
	}

	.mc-check {
		position: absolute;
		top: -0.55rem;
		right: -0.25rem;
		z-index: 7;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.88rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: mc-check-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes mc-check-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.mc-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.mc-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: mc-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.mc-spark:nth-child(2n) {
		background: #ffd166;
	}

	.mc-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes mc-spark-fly {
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

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.mc-win {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.mc-win-art {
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

	.mc-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.mc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mc-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.mc-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.mc-win h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.mc-win .cheer {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
		font-size: 1.1rem;
		font-weight: 700;
	}

	.mc-finish {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
		font-weight: 700;
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.mc-prompt {
			margin-top: 0.35rem;
			font-size: 1.45rem;
		}

		.mc-helper {
			font-size: 0.84rem;
			margin-top: 0.4rem;
		}

		.mc-pips {
			margin: 0.4rem auto 0.5rem;
		}

		.mc-pip {
			width: 1.3rem;
			height: 1.3rem;
		}

		.mc-stage {
			border-radius: 1.15rem;
			padding: 0.3rem 0.45rem 0.7rem;
		}

		.mc-bunny {
			top: 1rem;
			left: 0.55rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.mc-hat {
			width: 1.85rem;
			height: 0.85rem;
			margin-left: -0.92rem;
		}

		.mc-sun {
			top: 0.7rem;
			right: 1.4rem;
			width: 2rem;
			height: 2rem;
		}

		.mc-cloud-1 {
			top: 1.1rem;
			left: 28%;
			width: 2.8rem;
			height: 0.82rem;
		}

		.mc-cloud-2 {
			top: 2.9rem;
			left: 54%;
			width: 2.1rem;
		}

		.mc-ground {
			height: 2.4rem;
		}

		.mc-mast {
			right: 0.65rem;
			width: 0.75rem;
			height: 10.3rem;
		}

		.mc-flag {
			right: 0.7rem;
			width: 1.5rem;
			height: 0.85rem;
		}

		.mc-jib {
			left: 50%;
			right: 0.65rem;
			height: 0.48rem;
		}

		.mc-brace {
			right: 1.3rem;
		}

		.mc-stack {
			margin-top: 1.3rem;
		}

		.mc-cable {
			height: 1.75rem;
		}

		.mc-magnet {
			width: 2.9rem;
			height: 1.9rem;
			border-width: 0.48rem;
			border-radius: 0 0 1.4rem 1.4rem;
		}

		.mc-pole {
			width: 0.48rem;
			height: 0.54rem;
		}

		.mc-pole-l {
			left: -0.48rem;
		}

		.mc-pole-r {
			right: -0.48rem;
		}

		.mc-crate {
			padding: 0.25rem 0.55rem;
		}

		.mc-object {
			width: 4rem;
			height: 4rem;
		}

		.mc-options {
			margin-top: 0.5rem;
			gap: 0.55rem;
		}

		.mc-opt {
			min-height: 4.6rem;
			font-size: 0.9rem;
		}

		.mc-arm {
			height: 1.35rem;
		}

		.mc-check {
			width: 1.4rem;
			height: 1.4rem;
			font-size: 0.78rem;
		}

		.mc-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.mc-win h2 {
			font-size: 1.35rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.mc-card *,
		.mc-card *::before,
		.mc-card *::after {
			transition-duration: 0s !important;
		}

		.mc-card :global(.idle-bob),
		.mc-card :global(.idle-bob-btn),
		.mc-card :global(.batch-scene-art),
		.mc-card :global(.batch-scene-art *),
		.mc-sun,
		.mc-cloud,
		.mc-flag,
		.mc-hook,
		.mc-stage.lift .mc-hook,
		.mc-stage.lift .mc-crate,
		.mc-bunny.hop,
		.mc-object.hop,
		.mc-opt.good,
		.mc-opt.wrong,
		.mc-opt.hint,
		.mc-check,
		.mc-burst,
		.mc-spark,
		.mc-win-art,
		.mc-win-cue :global(svg),
		.mc-win-stars span {
			animation: none !important;
		}

		.mc-burst {
			display: none !important;
		}

		.mc-bunny.hop,
		.mc-object.hop,
		.mc-opt.good,
		.mc-opt.wrong,
		.mc-opt.hint {
			transform: none !important;
		}
	}
</style>
