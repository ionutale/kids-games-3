<script lang="ts">
	/**
	 * Up or down — Sky Lift tower.
	 * A tall glass lift tower with a pulley, cable, drifting clouds, hills and
	 * Bunny as lift operator. Each round's shared UpDownArt scene rides inside
	 * the glass lift car; tap the Up or Down call button that matches the way
	 * the scene is moving. On a right call the button gets a honey ring, an
	 * arrow label chip and six sparks, Bunny hops and the car glides up or down
	 * the shaft; the honey pip waits through the 1040 ms hold, then fills and
	 * advances the round or wins the level. A wrong call wobbles the car and
	 * the tapped button coral for a 900 ms lock (no fail state, misses are
	 * counted, taps are ignored while locked).
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_UP_DOWN_LEVEL,
		UP_DOWN_ROUNDS,
		getUpDownLevel,
		pickRounds,
		type UpDownId,
		type UpDownRound
	} from '#lib/up-down.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import UpDownArt from '#lib/components/UpDownArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const DIRECTION_ARROW: Record<UpDownId, string> = { up: '↑', down: '↓' };
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	let rounds = $state<UpDownRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: UP_DOWN_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<UpDownId | null>(null);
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
	const config = $derived(getUpDownLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const phase = $derived(won ? 'done' : 'answer');
	const boardNumber = $derived(won ? UP_DOWN_ROUNDS : roundIndex + 1);
	const answerId = $derived(won || !current ? '' : current.answer);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/up-down', { locale }));
	const nextHref = $derived(localizeHref(`/play/up-down/${levelNumber + 1}`, { locale }));

	function labelFor(value: UpDownId): string {
		return value === 'up' ? m.updown_up() : m.updown_down();
	}

	// ── Timers ───────────────────────────────────────────────────────────────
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
		picked = null;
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
		pips = Array.from({ length: UP_DOWN_ROUNDS }, () => false);
		won = false;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: UP_DOWN_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		picked = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['up-down'].cleared, levelNumber);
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

	function askForHelp(): void {
		if (won || rounds === null || current === null) return;
		manualHints += 1;
		poke();
	}

	function answer(value: UpDownId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		if (value === current.answer) {
			clearRoundTimers();
			const snapshot = rounds;
			const roundAt = roundIndex;
			const lastRound = roundAt + 1 >= snapshot.length;
			picked = value;
			feedback = 'correct';
			playSfx('correct');
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAt ? true : done));
				picked = null;
				feedback = null;
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'up-down', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
			misses += 1;
			picked = value;
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				picked = null;
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.updown_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="sl-prompt">…</p>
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
		<div class="sl-wrap">
			{#if current && rounds}
				{#if !won}
					<div class="game-top">
						<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
						<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
					</div>
					<p class="sl-prompt">{m.updown_prompt()}</p>
					<p class="sl-helper">{m.updown_lift_hint()}</p>
					<div class="sl-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="sl-pip" class:full={done}></span>
						{/each}
					</div>
				{/if}

				{#if won && !reduced}
					<Confetti />
				{/if}

				<div
					class="sl-stage"
					class:good={feedback === 'correct'}
					class:wrong={feedback === 'wrong'}
					class:reduced
					data-phase={phase}
					data-board={boardNumber}
					data-scene={won ? '' : (current.scene ?? '')}
					data-answer={answerId}
					data-options={won ? '' : current.options.join(',')}
					data-feedback={won ? '' : (feedback ?? '')}
					data-level={levelNumber}
					data-misses={misses}
					data-hint={hintsVisible ? stage : 0}
				>
					{#if won}
						<div class="win sl-win">
							<div class="sl-win-art" aria-hidden="true">
								<span class="sl-win-cue"><FruitArt fruit="apple" i={0} /></span>
								<span class="sl-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
							</div>
							<h2>{m.levelComplete()}</h2>
							<p class="cheer">{m.cheer()}</p>
							<div class="sl-win-stars" aria-hidden="true">
								<span>★</span><span>★</span><span>★</span>
							</div>
							{#if levelNumber >= MAX_UP_DOWN_LEVEL}
								<p>{m.finishGame()}</p>
							{/if}
							<div class="actions">
								{#if levelNumber < MAX_UP_DOWN_LEVEL}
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
							<div class="sl-scene" class:hint-pulse={hintsVisible && stage === 1}>
								<span class="sl-sun" aria-hidden="true"></span>
								<span class="sl-cloud sl-cloud-1" aria-hidden="true"></span>
								<span class="sl-cloud sl-cloud-2" aria-hidden="true"></span>
								<span class="sl-cloud sl-cloud-3" aria-hidden="true"></span>
								<span class="sl-hill sl-hill-1" aria-hidden="true"></span>
								<span class="sl-hill sl-hill-2" aria-hidden="true"></span>
								<div class="sl-tower" aria-hidden="true">
									<span class="sl-roof"></span>
									<span class="sl-shaft">
										<span class="sl-cable"></span>
										<span class="sl-pulley"><i></i></span>
										<span class="sl-rail sl-rail-l"></span>
										<span class="sl-rail sl-rail-r"></span>
										<span class="sl-floor sl-floor-1"></span>
										<span class="sl-floor sl-floor-2"></span>
										<span class="sl-floor sl-floor-3"></span>
									</span>
									<span class="sl-base"></span>
								</div>
								<div
									class="sl-car"
									class:good={feedback === 'correct'}
									class:wrong={feedback === 'wrong'}
									class:go-up={feedback === 'correct' && picked === 'up'}
									class:go-down={feedback === 'correct' && picked === 'down'}
									aria-hidden="true"
								>
									<span class="sl-car-glass">
										<span class="sl-car-art"><UpDownArt scene={current.scene} /></span>
									</span>
								</div>
								<div class="sl-bunny" class:hop={feedback === 'correct'} aria-hidden="true">
									<BunnyFace emotion="happy" i={roundIndex} />
								</div>
							</div>

							<div class="sl-controls" role="group" aria-label={m.updown_prompt()}>
								{#each current.options as option, index (option)}
									{@const chosen = feedback === 'correct' && picked === option}
									{@const isWrong = feedback === 'wrong' && picked === option}
									<button
										type="button"
										class="sl-call"
										class:good={chosen}
										class:wrong={isWrong}
										class:hint={hintsVisible && stage === 2 && option === current.answer}
										data-option={option}
										data-index={index}
										data-correct={option === current.answer}
										disabled={feedback !== null}
										aria-label={`${DIRECTION_ARROW[option]} ${labelFor(option)}`}
										onclick={() => answer(option)}
									>
										<span class="sl-arrow" aria-hidden="true">{DIRECTION_ARROW[option]}</span>
										<span class="sl-label">{labelFor(option)}</span>
										{#if chosen}
											<span class="sl-chip" aria-hidden="true">
												{DIRECTION_ARROW[option]}
												{labelFor(option)}
											</span>
											{#if !reduced}
												<span class="sl-burst" aria-hidden="true">
													{#each SPARKS as spark, sparkIndex (sparkIndex)}
														<i
															class="sl-spark"
															style={`--dx:${spark.x};--dy:${spark.y};--rot:${spark.r};--delay:${spark.d}ms`}
														></i>
													{/each}
												</span>
											{/if}
										{/if}
									</button>
								{/each}
							</div>
						{/key}
					{/if}
				</div>

				{#if !won}
					<p
						class="feedback sl-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					{#if hintsVisible}
						<div class="hint-box sl-hint">
							{#if stage === 1}
								{m.updown_lift_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				{/if}
			{:else}
				<p class="sl-prompt">…</p>
			{/if}
		</div>
	</div>
{/if}

<style>
	.sl-wrap {
		max-width: 44rem;
		margin: 0.25rem auto 0;
	}

	.sl-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}

	.sl-helper {
		margin: 0.45rem auto 0.1rem;
		max-width: 36rem;
		padding: 0.34rem 0.9rem;
		border-radius: 1rem;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.86rem;
		font-weight: 700;
		text-align: center;
		line-height: 1.35;
	}

	.sl-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.55rem auto;
		padding: 0.26rem 0.48rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.sl-pip {
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 0.42rem;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.sl-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.sl-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.sl-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.sl-hint {
		margin-top: 0.85rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.sl-win-art {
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

	.sl-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.sl-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sl-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.sl-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.sl-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Glass tower stage ────────────────────────────────────────────────── */
	.sl-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
		background: #fffaf0;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.sl-stage.good {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0 0 2px rgba(111, 191, 115, 0.4),
			0 0.3rem 0.7rem rgba(70, 100, 50, 0.12);
	}

	.sl-stage.wrong {
		border-color: #e4574f;
		box-shadow:
			inset 0 0 0 2px rgba(228, 87, 79, 0.3),
			0 0.3rem 0.7rem rgba(120, 50, 40, 0.12);
	}

	.sl-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.sl-scene {
		position: relative;
		height: 17.5rem;
		overflow: hidden;
		background: linear-gradient(180deg, #b9e2f8 0%, #e9f7ff 54%, #fdf6e6 70%, #d8efc8 100%);
	}

	.sl-scene.hint-pulse {
		box-shadow: inset 0 0 0 4px rgba(245, 166, 35, 0.6);
		animation: sl-hint-glow 1.4s ease-in-out infinite alternate;
	}

	.sl-sun {
		position: absolute;
		top: 0.9rem;
		right: 1.5rem;
		width: 3.4rem;
		height: 3.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff3b0, #f7c948 68%, #f0b429);
		box-shadow: 0 0 1.4rem rgba(247, 201, 72, 0.6);
		animation: sl-sun-pulse 4.2s ease-in-out infinite;
		pointer-events: none;
	}

	.sl-cloud {
		position: absolute;
		height: 1.5rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.92);
		animation: sl-cloud-drift 7s ease-in-out infinite;
		pointer-events: none;
	}

	.sl-cloud::before,
	.sl-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.95);
	}

	.sl-cloud-1 {
		top: 1.5rem;
		left: 8%;
		width: 4.6rem;
	}

	.sl-cloud-2 {
		top: 3.4rem;
		right: 12%;
		width: 3.6rem;
		animation-delay: -2.4s;
	}

	.sl-cloud-3 {
		top: 1.1rem;
		left: 58%;
		width: 3rem;
		opacity: 0.8;
		animation-delay: -4.1s;
	}

	.sl-cloud::before {
		width: 1.9rem;
		height: 1.9rem;
		top: -0.7rem;
		left: 0.7rem;
	}

	.sl-cloud::after {
		width: 1.3rem;
		height: 1.3rem;
		top: -0.45rem;
		right: 0.7rem;
	}

	.sl-hill {
		position: absolute;
		bottom: -2.6rem;
		border-radius: 50%;
		background: #9fd58f;
		pointer-events: none;
	}

	.sl-hill-1 {
		left: -3rem;
		width: 14rem;
		height: 6.5rem;
	}

	.sl-hill-2 {
		right: -3.5rem;
		width: 16rem;
		height: 7rem;
		background: #8cc97f;
	}

	.sl-tower {
		position: absolute;
		left: 50%;
		bottom: 0;
		transform: translateX(-50%);
		width: 9.2rem;
		height: 15.2rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		z-index: 2;
		pointer-events: none;
	}

	.sl-tower::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.3rem;
		width: 11.2rem;
		height: 0.95rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: rgba(70, 100, 50, 0.22);
		z-index: -1;
	}

	.sl-roof {
		position: relative;
		flex: none;
		width: 6.4rem;
		height: 1.15rem;
		border-radius: 1rem 1rem 0.3rem 0.3rem;
		background: linear-gradient(180deg, #ee6a61, #d54b43);
		border: 2px solid #b93a34;
		z-index: 3;
	}

	.sl-roof::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.85rem;
		width: 0.2rem;
		height: 0.8rem;
		background: #b93a34;
		transform: translateX(-50%);
	}

	.sl-roof::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -1.05rem;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #f5a623;
		transform: translateX(-50%);
		box-shadow: 0 0 0 2px #b93a34;
	}

	.sl-shaft {
		position: relative;
		flex: 1;
		width: 7.4rem;
		border-radius: 0.85rem 0.85rem 0.35rem 0.35rem;
		border: 3px solid #c9a06a;
		border-top: none;
		background: linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.62),
			rgba(206, 233, 247, 0.5) 32%,
			rgba(255, 255, 255, 0.6) 64%,
			rgba(206, 233, 247, 0.45)
		);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.5),
			0 0.4rem 0.8rem rgba(90, 120, 140, 0.18);
		overflow: hidden;
	}

	.sl-shaft::before {
		content: '';
		position: absolute;
		left: 0.72rem;
		top: 0;
		bottom: 0;
		width: 1rem;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.66), rgba(255, 255, 255, 0.06));
		transform: skewX(-9deg);
		pointer-events: none;
		z-index: 2;
	}

	.sl-cable {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 72%;
		background: #8a6a4a;
		transform: translateX(-50%);
		z-index: 1;
	}

	.sl-pulley {
		position: absolute;
		left: 50%;
		top: 0.55rem;
		width: 2.15rem;
		height: 2.15rem;
		margin-left: -1.075rem;
		border-radius: 50%;
		border: 2px solid #8a5a2a;
		background: conic-gradient(#f5a623 0 25%, #c4841a 0 50%, #f5a623 0 75%, #c4841a 0);
		display: grid;
		place-items: center;
		z-index: 4;
		animation: sl-pulley-spin 4.6s linear infinite;
	}

	.sl-pulley i {
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: #fff7ec;
		border: 2px solid #8a5a2a;
	}

	.sl-rail {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 3px;
		background: repeating-linear-gradient(180deg, #b98a54 0 0.5rem, transparent 0.5rem 1rem);
		opacity: 0.8;
		z-index: 2;
	}

	.sl-rail-l {
		left: 0.55rem;
	}

	.sl-rail-r {
		right: 0.55rem;
	}

	.sl-floor {
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		height: 2px;
		background: rgba(122, 90, 50, 0.38);
		z-index: 2;
	}

	.sl-floor-1 {
		top: 30%;
	}

	.sl-floor-2 {
		top: 55%;
	}

	.sl-floor-3 {
		top: 80%;
	}

	.sl-base {
		flex: none;
		width: 8.8rem;
		height: 0.95rem;
		margin-top: -2px;
		border-radius: 0.3rem 0.3rem 0.85rem 0.85rem;
		background: linear-gradient(180deg, #c9a06a, #a57a45);
		border: 2px solid #8a5a2a;
		z-index: 3;
	}

	.sl-car {
		position: absolute;
		left: 50%;
		top: 43%;
		width: 5.4rem;
		height: 5.4rem;
		margin-left: -2.7rem;
		margin-top: -2.7rem;
		z-index: 5;
		padding: 0.24rem;
		border-radius: 1.1rem;
		border: 3px solid #f5a623;
		background: #fffdf7;
		box-shadow: 0 0.35rem 0.8rem rgba(80, 60, 20, 0.26);
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease;
		pointer-events: none;
	}

	.sl-car-glass {
		position: relative;
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 0.7rem;
		overflow: hidden;
	}

	.sl-car-glass::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 0.7rem;
		background: linear-gradient(135deg, rgba(255, 255, 255, 0.32) 0 22%, transparent 23% 100%);
		pointer-events: none;
	}

	.sl-car-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sl-car-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sl-car.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.34),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.24);
		animation: sl-car-pop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sl-car.good.go-up {
		animation: sl-car-up 920ms cubic-bezier(0.3, 1.15, 0.5, 1) both;
	}

	.sl-car.good.go-down {
		animation: sl-car-down 920ms cubic-bezier(0.3, 1.15, 0.5, 1) both;
	}

	.sl-car.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.28);
		animation: sl-wobble 420ms ease-in-out 1;
	}

	@keyframes sl-car-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.3rem) scale(1.05);
		}
		100% {
			transform: translateY(0) scale(1.03);
		}
	}

	@keyframes sl-car-up {
		0% {
			transform: translateY(0) scale(1);
		}
		28% {
			transform: translateY(-0.4rem) scale(1.05);
		}
		100% {
			transform: translateY(-4.4rem) scale(1);
		}
	}

	@keyframes sl-car-down {
		0% {
			transform: translateY(0) scale(1);
		}
		28% {
			transform: translateY(0.4rem) scale(1.05);
		}
		100% {
			transform: translateY(4.2rem) scale(1);
		}
	}

	@keyframes sl-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-5deg);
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

	.sl-bunny {
		position: absolute;
		left: calc(50% + 5rem);
		bottom: 0.7rem;
		width: 4.4rem;
		height: 4.4rem;
		z-index: 6;
		filter: drop-shadow(0 0.2rem 0.25rem rgba(80, 50, 20, 0.22));
		pointer-events: none;
	}

	.sl-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sl-bunny.hop {
		animation: sl-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes sl-bunny-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		36% {
			transform: translateY(-0.7rem) scale(1.06);
		}
		68% {
			transform: translateY(0.05rem) scale(0.99);
		}
		100% {
			transform: translateY(-0.08rem) scale(1.02);
		}
	}

	@keyframes sl-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			box-shadow: 0 0 1.4rem rgba(247, 201, 72, 0.55);
		}
		50% {
			transform: scale(1.07);
			box-shadow: 0 0 2rem rgba(247, 201, 72, 0.8);
		}
	}

	@keyframes sl-cloud-drift {
		0%,
		100% {
			transform: translateX(0);
		}
		50% {
			transform: translateX(1.1rem);
		}
	}

	@keyframes sl-pulley-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes sl-hint-glow {
		from {
			box-shadow: inset 0 0 0 4px rgba(245, 166, 35, 0.38);
		}
		to {
			box-shadow: inset 0 0 0 4px rgba(245, 166, 35, 0.78);
		}
	}

	/* ── Call buttons ─────────────────────────────────────────────────────── */
	.sl-controls {
		position: relative;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: clamp(0.45rem, 1.6vw, 0.85rem);
		align-items: stretch;
		padding: 0.8rem 0.85rem 0.95rem;
	}

	.sl-call {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		min-height: 3.4rem;
		padding: 0.55rem 0.8rem;
		border-radius: 1.15rem;
		border: 2px solid #e3c99f;
		background: linear-gradient(180deg, #fffdf7, #fff4df);
		box-shadow: 0 0.25rem 0 #e3c99f;
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
	}

	.sl-call:disabled {
		cursor: default;
	}

	.sl-call:not(:disabled):active {
		transform: translateY(0.12rem);
	}

	.sl-arrow {
		display: grid;
		place-items: center;
		flex: none;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 999px;
		background: #fff1d6;
		border: 2px solid #ecd3a8;
		color: #b4651a;
		font-size: 1.3rem;
		font-weight: 800;
		line-height: 1;
		transition:
			background-color 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.sl-call[data-option='up'] .sl-arrow {
		background: #e3f2fd;
		border-color: #b9d9ee;
		color: #2f6f9e;
	}

	.sl-label {
		font-size: 1.25rem;
		font-weight: 800;
		line-height: 1.1;
	}

	.sl-call.good {
		z-index: 5;
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.5rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: sl-option-pop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sl-call.good .sl-arrow {
		background: #f5a623;
		border-color: #f5a623;
		color: #ffffff;
	}

	.sl-call.wrong {
		z-index: 5;
		border-color: #e4574f;
		background: #fdeceb;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: sl-wobble 420ms ease-in-out 1;
	}

	.sl-call.wrong .sl-arrow {
		background: #e4574f;
		border-color: #e4574f;
		color: #ffffff;
	}

	.sl-call.hint {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.55),
			0 0.25rem 0 #e3c99f;
		animation: sl-hint-ring 1.3s ease-in-out infinite alternate;
	}

	@keyframes sl-option-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.35rem) scale(1.05);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01);
		}
		100% {
			transform: translateY(-0.08rem) scale(1.03);
		}
	}

	@keyframes sl-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(1.5deg);
		}
	}

	@keyframes sl-hint-ring {
		from {
			box-shadow:
				0 0 0 0.18rem rgba(245, 166, 35, 0.32),
				0 0.25rem 0 #e3c99f;
		}
		to {
			box-shadow:
				0 0 0 0.32rem rgba(245, 166, 35, 0.72),
				0 0.25rem 0 #e3c99f;
		}
	}

	.sl-chip {
		position: absolute;
		left: 50%;
		bottom: calc(100% + 0.3rem);
		transform: translateX(-50%);
		z-index: 7;
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
		padding: 0.16rem 0.56rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.74rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow:
			0 0.18rem 0.4rem rgba(140, 90, 20, 0.24),
			0 0 0 2px #fffdf7;
		pointer-events: none;
		animation: sl-chip-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes sl-chip-pop {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(0.3rem) scale(0.65);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	.sl-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.sl-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: sl-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.sl-spark:nth-child(2n) {
		background: #ffd166;
	}

	.sl-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes sl-spark-fly {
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

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.sl-prompt {
			font-size: 1.45rem;
		}

		.sl-helper {
			font-size: 0.84rem;
			padding: 0.3rem 0.7rem;
		}

		.sl-stage {
			border-radius: 1.15rem;
		}

		.sl-scene {
			height: 15.4rem;
		}

		.sl-controls {
			padding: 0.7rem 0.6rem 0.8rem;
			gap: 0.45rem;
		}

		.sl-call {
			padding: 0.5rem 0.45rem;
			gap: 0.35rem;
			min-height: 3.3rem;
		}

		.sl-arrow {
			width: 1.9rem;
			height: 1.9rem;
			font-size: 1.15rem;
		}

		.sl-label {
			font-size: 1.1rem;
		}

		.sl-chip {
			font-size: 0.66rem;
			padding: 0.12rem 0.4rem;
		}

		.sl-tower {
			width: 8.2rem;
			height: 13.4rem;
		}

		.sl-shaft {
			width: 6.6rem;
		}

		.sl-base {
			width: 7.8rem;
		}

		.sl-car {
			width: 4.9rem;
			height: 4.9rem;
			margin-left: -2.45rem;
			margin-top: -2.45rem;
		}

		.sl-bunny {
			left: auto;
			right: 0.5rem;
			bottom: 0.5rem;
			width: 3.6rem;
			height: 3.6rem;
		}

		.sl-cloud-1 {
			left: 3%;
		}

		.sl-sun {
			top: 0.6rem;
			right: 0.8rem;
			width: 2.8rem;
			height: 2.8rem;
		}

		.sl-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.sl-wrap :global(*),
		.sl-wrap :global(*::before),
		.sl-wrap :global(*::after) {
			transition-duration: 0s !important;
			animation-duration: 0s !important;
		}

		.sl-stage :global(.idle-bob),
		.sl-stage :global(.up-down-art .mover),
		.sl-stage :global(.up-down-art .flame),
		.sl-sun,
		.sl-cloud,
		.sl-pulley,
		.sl-scene.hint-pulse,
		.sl-car,
		.sl-car.good,
		.sl-car.wrong,
		.sl-bunny,
		.sl-bunny.hop,
		.sl-call,
		.sl-call.good,
		.sl-call.wrong,
		.sl-call.hint,
		.sl-chip,
		.sl-burst,
		.sl-spark,
		.sl-win-art,
		.sl-win-cue :global(svg) {
			animation: none !important;
		}

		.sl-burst {
			display: none !important;
		}

		.sl-call.good,
		.sl-call.wrong,
		.sl-call.hint,
		.sl-car.good,
		.sl-car.wrong,
		.sl-bunny.hop {
			transform: none !important;
		}
	}
</style>
