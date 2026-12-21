<script lang="ts">
	/**
	 * Day or night — Sky window.
	 * A cosy room wall with a round sky window between swaying coral curtains,
	 * a sun-and-moon mobile, a sill plant and Bunny as guest. Below sit two big
	 * shutters: a sunlit Day shutter and a moonlit Night shutter. Look at the
	 * sky in the window, then tap the matching shutter: the window glows, the
	 * shutter pops with a honey ring, a soft green ✓ badge, six sparks and a
	 * bunny hop, then holds for 1040 ms while the current pip waits empty before
	 * filling and advancing. Wrong shutters wobble coral for a 900 ms lock
	 * (misses counted, options ignored, no fail state). Rules stay in
	 * `day-night.ts`.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		DAY_NIGHT_ROUNDS,
		MAX_DAY_NIGHT_LEVEL,
		getDayNightLevel,
		pickRounds,
		type DayNightId,
		type DayNightRound,
		type DayNightScene
	} from '#lib/day-night.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import DayNightArt from '#lib/components/DayNightArt.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const OPTION_ICON: Record<DayNightId, DayNightScene> = {
		day: 'sunny',
		night: 'moon'
	};
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	let rounds = $state<DayNightRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<DayNightId | null>(null);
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
	const config = $derived(getDayNightLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const phase = $derived(won ? 'done' : 'answer');
	const roundCount = $derived(rounds?.length ?? DAY_NIGHT_ROUNDS);
	const boardNumber = $derived(won ? roundCount : roundIndex + 1);
	const answerValue = $derived(won ? '' : (current?.answer ?? ''));

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/day-night', { locale }));
	const nextHref = $derived(localizeHref(`/play/day-night/${levelNumber + 1}`, { locale }));

	function labelFor(value: DayNightId): string {
		return value === 'day' ? m.daynight_day() : m.daynight_night();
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
		picked = null;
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
		pips = [false, false, false];
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		picked = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['day-night'].cleared, levelNumber);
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

	function answer(value: DayNightId): void {
		if (!alive || won || current === null || feedback !== null) return;
		poke();
		if (value === current.answer) {
			clearRoundTimers();
			const snapshot = rounds;
			const roundAt = roundIndex;
			const lastRound = snapshot !== null && roundAt + 1 >= snapshot.length;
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
					clearLevel(progress, 'day-night', levelNumber);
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
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.daynight_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="dn-prompt">…</p>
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
		<div class="sw-wrap" class:reduced>
			{#if current && rounds}
				{#if !won}
					<div class="game-top">
						<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
						<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
					</div>
					<p class="dn-prompt">{m.daynight_prompt()}</p>
					<p class="dn-helper">{m.daynight_window_hint()}</p>
					<div class="dn-pips" aria-hidden="true">
						{#each pips as full, index (index)}
							<span class="dn-pip" class:full></span>
						{/each}
					</div>
				{/if}

				{#if won && !reduced}
					<Confetti />
				{/if}

				<div
					class="dn-stage sw-stage"
					data-mechanic="A"
					data-phase={phase}
					data-board={boardNumber}
					data-scene={won ? '' : (current?.scene ?? '')}
					data-answer={answerValue}
					data-options={won ? '' : (current?.options.join(',') ?? '')}
					data-feedback={feedback ?? ''}
				>
					{#if won}
						<div class="win sw-win">
							<div class="sw-win-art" aria-hidden="true">
								<span class="sw-win-cue"><FruitArt fruit="apple" i={0} /></span>
								<span class="sw-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
							</div>
							<h2>{m.levelComplete()}</h2>
							<p class="cheer">{m.cheer()}</p>
							<div class="sw-win-stars" aria-hidden="true">
								<span>★</span><span>★</span><span>★</span>
							</div>
							{#if levelNumber >= MAX_DAY_NIGHT_LEVEL}
								<p class="sw-finish">{m.finishGame()}</p>
							{/if}
							<div class="actions">
								{#if levelNumber < MAX_DAY_NIGHT_LEVEL}
									<a class="btn" href={nextHref}>{m.nextLevel()}</a>
								{/if}
								<button class="btn secondary" type="button" onclick={startLevel}>
									{m.replay()}
								</button>
								<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
							</div>
						</div>
					{:else if current}
						{#key roundIndex}
							<div class="sw-view" aria-hidden="true">
								<span class="sw-mobile">
									<i class="sw-mobile-string"></i>
									<i class="sw-mobile-sun"></i>
									<i class="sw-mobile-moon"></i>
								</span>
								<span class="sw-curtain sw-curtain-l"></span>
								<span class="sw-curtain sw-curtain-r"></span>
								<div
									class="sw-window"
									class:good={feedback === 'correct'}
									class:wrong={feedback === 'wrong'}
								>
									<span class="sw-sky"><DayNightArt scene={current.scene} /></span>
									<span class="sw-pane"></span>
									<span class="sw-glass"></span>
								</div>
								<span class="sw-sill"></span>
								<span class="sw-plant">
									<i class="sw-plant-leaf sw-plant-leaf-1"></i>
									<i class="sw-plant-leaf sw-plant-leaf-2"></i>
									<i class="sw-plant-pot"></i>
								</span>
								<div class="sw-bunny dn-bunny" class:hop={feedback === 'correct'}>
									<BunnyFace emotion="happy" i={roundIndex} />
								</div>
							</div>
							<div class="sw-options dn-options" role="group" aria-label={m.daynight_prompt()}>
								{#each current.options as option (option)}
									{@const chosen = feedback === 'correct' && option === picked}
									{@const bad = feedback === 'wrong' && option === picked}
									{@const hinted = hintsVisible && stage === 2 && option === current.answer}
									<button
										type="button"
										class="dn-option sw-shutter"
										class:good={chosen}
										class:wrong={bad}
										class:hint={hinted}
										data-choice={option}
										disabled={feedback !== null}
										aria-label={labelFor(option)}
										onclick={() => answer(option)}
									>
										<span
											class="dn-option-art sw-shutter-art"
											data-scene={OPTION_ICON[option]}
											aria-hidden="true"
										>
											<DayNightArt scene={OPTION_ICON[option]} />
										</span>
										<span class="dn-option-label sw-shutter-label">{labelFor(option)}</span>
										{#if chosen && !reduced}
											<span class="sw-sparks" aria-hidden="true">
												{#each SPARKS as spark (spark.d)}
													<i
														class="sw-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
									</button>
								{/each}
							</div>
						{/key}
					{/if}
				</div>

				{#if !won}
					<p
						class="feedback dn-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					{#if hintsVisible}
						<div class="hint-box dn-hintbox">
							{#if stage === 1}
								{m.daynight_window_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				{/if}
			{:else}
				<p class="dn-prompt">…</p>
			{/if}
		</div>
	</div>
{/if}

<style>
	.sw-wrap {
		max-width: 46rem;
		margin: 0.25rem auto 0;
	}

	.dn-prompt {
		width: fit-content;
		max-width: 100%;
		margin: 0.5rem auto 0;
		padding: 0.26rem 1rem;
		border-radius: 999px;
		background: #fff3dc;
		border: 1.5px solid #f0d9ae;
		color: #7a4a12;
		font-weight: 800;
		font-size: 1.5rem;
		line-height: 1.25;
		text-align: center;
	}

	.dn-helper {
		width: fit-content;
		max-width: 100%;
		margin: 0.4rem auto 0;
		padding: 0.24rem 0.85rem;
		border-radius: 999px;
		background: #fff8ea;
		border: 1px solid #efdcc0;
		color: #7a5f56;
		font-size: 0.86rem;
		font-weight: 700;
		line-height: 1.35;
		text-align: center;
	}

	.dn-pips {
		display: flex;
		justify-content: center;
		gap: 0.55rem;
		margin: 0.55rem 0 0.55rem;
	}

	.dn-pip {
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: rgb(255, 250, 240);
		border: 2px dashed rgb(217, 178, 124);
		transition:
			background-color 200ms ease,
			border-color 200ms ease,
			transform 200ms ease;
	}

	.dn-pip.full {
		background: rgb(255, 214, 110);
		border: 2px solid #f5a623;
		box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.2);
		transform: scale(1.08);
	}

	.dn-feedback {
		margin: 0.55rem 0 0.1rem;
		min-height: 2.2rem;
		font-size: 1.4rem;
	}

	.dn-hintbox {
		margin-top: 0.85rem;
	}

	/* ── Shared stage + options + effects ─────────────────────────────────── */
	.dn-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
		box-shadow: inset 0 0.25rem 0.9rem rgba(80, 50, 20, 0.08);
	}

	.dn-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #eef5ff);
		padding: 0.35rem;
	}

	.dn-options {
		position: relative;
		z-index: 5;
		display: flex;
		justify-content: center;
		align-items: stretch;
	}

	.dn-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		cursor: pointer;
		font: inherit;
		color: var(--ink);
		min-height: 2.85rem;
		-webkit-tap-highlight-color: transparent;
		transition: transform 180ms ease;
	}

	.dn-option:disabled {
		cursor: default;
	}

	.dn-option-art {
		display: block;
		overflow: hidden;
		pointer-events: none;
	}

	.dn-option-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.dn-option-label {
		display: block;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
		color: inherit;
		pointer-events: none;
	}

	.dn-bunny {
		position: absolute;
		z-index: 4;
		pointer-events: none;
	}

	.dn-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dn-bunny.hop {
		animation: sw-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── A — Sky window (sw-) ─────────────────────────────────────────────── */
	.sw-stage {
		background:
			linear-gradient(180deg, rgba(255, 255, 255, 0.22), transparent 38%),
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.34) 0 0.5rem,
				transparent 0.5rem 2.4rem
			),
			linear-gradient(180deg, #f9e8cd 0%, #f3dabb 62%, #e8c79e 100%);
		padding: 0.7rem 0.75rem 0.95rem;
	}

	.sw-view {
		position: relative;
		width: 100%;
		max-width: 26rem;
		height: 12.2rem;
		margin: 0 auto;
	}

	.sw-window {
		position: absolute;
		top: 0.5rem;
		left: 50%;
		transform: translateX(-50%);
		width: 10.5rem;
		height: 10.5rem;
		padding: 0;
		border-radius: 50%;
		border: 0.6rem solid #b97c42;
		background: #1a2744;
		box-shadow:
			0 0 0 0.22rem #8f5b28,
			0 0.55rem 1rem rgba(80, 45, 15, 0.28),
			inset 0 0 0 0.16rem rgba(255, 240, 215, 0.35);
		overflow: hidden;
		z-index: 2;
	}

	.sw-window.good {
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.48rem rgba(245, 166, 35, 0.32),
			0 0 1.6rem 0.4rem rgba(245, 166, 35, 0.55),
			0 0.55rem 1rem rgba(80, 45, 15, 0.28);
	}

	.sw-window.wrong {
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.44rem rgba(228, 87, 79, 0.28),
			0 0.55rem 1rem rgba(80, 45, 15, 0.28);
	}

	.sw-sky {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		overflow: hidden;
	}

	.sw-sky :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sw-pane {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.sw-pane::before,
	.sw-pane::after {
		content: '';
		position: absolute;
		background: rgba(185, 124, 66, 0.85);
		box-shadow: 0 0 0.2rem rgba(80, 45, 15, 0.25);
	}

	.sw-pane::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.32rem;
		transform: translateX(-50%);
	}

	.sw-pane::after {
		top: 50%;
		left: 0;
		right: 0;
		height: 0.32rem;
		transform: translateY(-50%);
	}

	.sw-glass {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background: linear-gradient(
			135deg,
			rgba(255, 255, 255, 0.34) 0 16%,
			rgba(255, 255, 255, 0.08) 16.5% 23%,
			transparent 23.5%
		);
		pointer-events: none;
	}

	.sw-curtain {
		position: absolute;
		z-index: 3;
		top: 0.15rem;
		width: 2.3rem;
		height: 9.4rem;
		background: linear-gradient(180deg, #ef6a61, #d2493f);
		box-shadow: 0 0.3rem 0.5rem rgba(80, 40, 20, 0.18);
		pointer-events: none;
		transform-origin: 50% 0%;
		animation: sw-curtain-sway 4.4s ease-in-out infinite;
	}

	.sw-curtain-l {
		left: calc(50% - 8rem);
		border-radius: 1.1rem 0.2rem 0.4rem 1.6rem;
		clip-path: polygon(0 0, 100% 0, 100% 100%, 0 82%);
	}

	.sw-curtain-r {
		right: calc(50% - 8rem);
		border-radius: 0.2rem 1.1rem 1.6rem 0.4rem;
		clip-path: polygon(0 0, 100% 0, 100% 82%, 0 100%);
		animation-delay: -2.1s;
	}

	.sw-curtain::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0.5rem;
		height: 0.26rem;
		background: rgba(255, 225, 200, 0.45);
		border-radius: 999px;
	}

	.sw-mobile {
		position: absolute;
		top: 0;
		left: 8%;
		width: 4.6rem;
		height: 4.2rem;
		z-index: 4;
		transform-origin: 50% 0%;
		animation: sw-mobile-sway 3.8s ease-in-out infinite;
		pointer-events: none;
	}

	.sw-mobile-string {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 1.9rem;
		background: #b07436;
		transform: translateX(-50%);
	}

	.sw-mobile-string::after {
		content: '';
		position: absolute;
		left: -1.15rem;
		top: 1.9rem;
		width: 2.3rem;
		height: 0.2rem;
		border-radius: 999px;
		background: #b07436;
	}

	.sw-mobile-sun {
		position: absolute;
		left: 0.3rem;
		top: 2.15rem;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.4rem rgba(245, 166, 35, 0.55);
	}

	.sw-mobile-moon {
		position: absolute;
		right: 0.25rem;
		top: 2.3rem;
		width: 1.2rem;
		height: 1.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 62% 40%, #f8f2dc 0 52%, #1a2744 54%);
		box-shadow: 0 0 0 1px #8fa2c9;
	}

	.sw-sill {
		position: absolute;
		top: 10.42rem;
		left: 50%;
		transform: translateX(-50%);
		width: 13.8rem;
		max-width: 94%;
		height: 0.62rem;
		border-radius: 0.4rem;
		background: linear-gradient(180deg, #dcab6e, #b97c42);
		box-shadow:
			0 0.28rem 0 #8f5b28,
			0 0.5rem 0.7rem rgba(80, 45, 15, 0.2);
		z-index: 3;
	}

	.sw-bunny {
		top: 6.95rem;
		left: calc(50% + 3.55rem);
		width: 3.7rem;
		height: 3.7rem;
	}

	.sw-plant {
		position: absolute;
		top: 7.35rem;
		right: calc(50% + 3.7rem);
		width: 2.7rem;
		height: 3.3rem;
		z-index: 4;
		pointer-events: none;
	}

	.sw-plant-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.75rem;
		height: 1.2rem;
		transform: translateX(-50%);
		border-radius: 0.25rem 0.25rem 0.7rem 0.7rem;
		background: linear-gradient(180deg, #e98a5f, #c7623c);
		box-shadow: inset 0 0.16rem 0 rgba(255, 235, 215, 0.5);
	}

	.sw-plant-leaf {
		position: absolute;
		display: block;
		width: 1.05rem;
		height: 1.75rem;
		border-radius: 999px 999px 999px 999px / 70% 70% 30% 30%;
		background: linear-gradient(180deg, #7cc47f, #4f9a52);
		transform-origin: 50% 100%;
	}

	.sw-plant-leaf-1 {
		left: 0.3rem;
		bottom: 1.05rem;
		transform: rotate(-26deg);
	}

	.sw-plant-leaf-2 {
		right: 0.3rem;
		bottom: 1.05rem;
		transform: rotate(24deg);
		background: linear-gradient(180deg, #8fd192, #5da85f);
	}

	.sw-options {
		gap: clamp(0.7rem, 5vw, 2.6rem);
		margin-top: 0.75rem;
	}

	.sw-shutter {
		width: clamp(7.4rem, 34%, 10.2rem);
		padding: 0.55rem 0.5rem 0.6rem;
		border-radius: 1.15rem;
		border: 3px solid #e0bf92;
		background: linear-gradient(180deg, #fffaf0, #f5e2c2);
		box-shadow:
			0 0.3rem 0 #c99a62,
			0 0.5rem 0.8rem rgba(90, 55, 20, 0.18);
	}

	.sw-shutter[data-choice='night'] {
		background: linear-gradient(180deg, #f8fbff, #dfe8fb);
		border-color: #b8c5e4;
		box-shadow:
			0 0.3rem 0 #93a6cc,
			0 0.5rem 0.8rem rgba(50, 65, 110, 0.18);
	}

	.sw-shutter-art {
		position: relative;
		width: 4.2rem;
		height: 4.2rem;
		border-radius: 0.85rem;
		box-shadow:
			0 0.16rem 0.3rem rgba(80, 50, 20, 0.24),
			inset 0 0 0 2px rgba(255, 255, 255, 0.5);
	}

	.sw-shutter-label {
		font-size: 1.35rem;
		color: #6a4318;
	}

	.sw-shutter[data-choice='night'] .sw-shutter-label {
		color: #34467a;
	}

	.sw-shutter.good {
		z-index: 6;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.3),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: sw-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sw-shutter.good .sw-shutter-art {
		overflow: visible;
	}

	.sw-shutter.good .sw-shutter-art::after {
		content: '✓';
		position: absolute;
		top: -0.4rem;
		right: -0.4rem;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 50%;
		background: #5da85f;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.15rem 0.3rem rgba(45, 107, 50, 0.3);
	}

	.sw-shutter.good .sw-shutter-art :global(svg) {
		border-radius: inherit;
		overflow: hidden;
	}

	.sw-shutter.wrong {
		z-index: 6;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: sw-wobble 420ms ease-in-out 1;
	}

	.sw-shutter.wrong .sw-shutter-label {
		color: #b93a34;
	}

	.sw-shutter.hint {
		border-color: #f5a623;
		box-shadow:
			0 0.3rem 0 #c4841a,
			0 0 0 0.26rem rgba(245, 166, 35, 0.32),
			0 0 1rem rgba(245, 166, 35, 0.5);
		animation: sw-hint 1.2s ease-in-out infinite;
	}

	.sw-sparks {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 7;
		display: block;
		pointer-events: none;
	}

	.sw-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: sw-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.sw-spark:nth-child(2n) {
		background: #ffd166;
	}

	.sw-spark:nth-child(3n) {
		background: #fff3c4;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.sw-win {
		position: relative;
		padding: 1rem 0.5rem 1rem;
	}

	.sw-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.75rem;
		border-radius: 1.1rem;
		background: #fffaf0;
		border: 3px dashed #c98f5e;
		box-shadow:
			inset 0 0 0 4px #fffdf7,
			0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.sw-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.sw-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sw-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.4rem;
		line-height: 1;
	}

	.sw-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.sw-finish {
		margin: 0.4rem 0 0;
		font-weight: 800;
		color: #7a4a12;
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes sw-curtain-sway {
		0%,
		100% {
			transform: translateX(-0.16rem) skewX(-2deg);
		}
		50% {
			transform: translateX(0.16rem) skewX(2deg);
		}
	}

	@keyframes sw-mobile-sway {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(6deg);
		}
	}

	@keyframes sw-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.06) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.03);
		}
	}

	@keyframes sw-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.34rem) rotate(-5deg);
		}
		40% {
			transform: translateX(0.32rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	@keyframes sw-hint {
		0%,
		100% {
			box-shadow:
				0 0.3rem 0 #c4841a,
				0 0 0 0.26rem rgba(245, 166, 35, 0.32),
				0 0 1rem rgba(245, 166, 35, 0.5);
		}
		50% {
			box-shadow:
				0 0.3rem 0 #c4841a,
				0 0 0 0.42rem rgba(245, 166, 35, 0.46),
				0 0 1.5rem rgba(245, 166, 35, 0.78);
		}
	}

	@keyframes sw-bunny-hop {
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

	@keyframes sw-spark-fly {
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
		.btn.back-link {
			margin-bottom: 0.4rem;
		}

		.card {
			padding: 0.85rem 0.9rem 0.75rem;
		}

		.dn-prompt {
			margin-top: 0.4rem;
			font-size: 1.28rem;
		}

		.dn-helper {
			margin-top: 0.3rem;
			font-size: 0.79rem;
		}

		.dn-pips {
			margin: 0.35rem 0;
		}

		.dn-stage {
			border-radius: 1.15rem;
		}

		.sw-stage {
			padding: 0.4rem 0.45rem 0.55rem;
		}

		.sw-view {
			height: 9rem;
		}

		.sw-window {
			top: 0.15rem;
			width: 8rem;
			height: 8rem;
			border-width: 0.46rem;
		}

		.sw-sill {
			top: 7.85rem;
			width: 11rem;
			height: 0.5rem;
		}

		.sw-bunny {
			top: 5.05rem;
			left: calc(50% + 2.55rem);
			width: 3rem;
			height: 3rem;
		}

		.sw-plant {
			top: 5.53rem;
			right: calc(50% + 2.75rem);
			width: 2.1rem;
			height: 2.55rem;
		}

		.sw-plant-leaf {
			width: 0.8rem;
			height: 1.3rem;
		}

		.sw-plant-leaf-1 {
			left: 0.22rem;
			bottom: 0.85rem;
		}

		.sw-plant-leaf-2 {
			right: 0.22rem;
			bottom: 0.85rem;
		}

		.sw-plant-pot {
			width: 1.35rem;
			height: 0.95rem;
		}

		.sw-curtain {
			top: 0.1rem;
			width: 1.6rem;
			height: 6.8rem;
		}

		.sw-curtain-l {
			left: calc(50% - 5.85rem);
		}

		.sw-curtain-r {
			right: calc(50% - 5.85rem);
		}

		.sw-mobile {
			left: 2%;
			width: 3.6rem;
			height: 3.4rem;
		}

		.sw-mobile-string {
			height: 1.4rem;
		}

		.sw-mobile-string::after {
			top: 1.4rem;
		}

		.sw-mobile-sun {
			top: 1.65rem;
			left: 0.1rem;
			width: 1rem;
			height: 1rem;
		}

		.sw-mobile-moon {
			top: 1.8rem;
			right: 0.05rem;
			width: 0.95rem;
			height: 0.95rem;
		}

		.sw-options {
			gap: 0.55rem;
			margin-top: 0.6rem;
		}

		.sw-shutter {
			padding: 0.45rem 0.4rem 0.5rem;
			border-radius: 0.95rem;
		}

		.sw-shutter-art {
			width: 3.2rem;
			height: 3.2rem;
		}

		.sw-shutter-label {
			font-size: 1.1rem;
		}

		.dn-feedback {
			margin-top: 0.4rem;
			font-size: 1.25rem;
			min-height: 1.9rem;
		}

		.dn-hintbox {
			font-size: 1.05rem;
			padding: 0.7rem 0.9rem;
			margin-top: 0.65rem;
		}

		.sw-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.sw-win h2 {
			font-size: 1.8rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	.sw-wrap.reduced .sw-curtain,
	.sw-wrap.reduced .sw-mobile,
	.sw-wrap.reduced .sw-window,
	.sw-wrap.reduced .sw-bunny.hop,
	.sw-wrap.reduced .dn-option,
	.sw-wrap.reduced .dn-pip,
	.sw-wrap.reduced .sw-spark,
	.sw-wrap.reduced :global(.idle-bob),
	.sw-wrap.reduced :global(.idle-pulse),
	.sw-wrap.reduced :global(.idle-drift) {
		animation: none !important;
		transition: none !important;
	}

	.sw-wrap.reduced .sw-sparks {
		display: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.sw-wrap .sw-curtain,
		.sw-wrap .sw-mobile,
		.sw-wrap .sw-window,
		.sw-wrap .sw-bunny.hop,
		.sw-wrap .sw-shutter,
		.sw-wrap .dn-pip,
		.sw-wrap .sw-spark,
		.sw-wrap :global(.idle-bob),
		.sw-wrap :global(.idle-pulse),
		.sw-wrap :global(.idle-drift) {
			animation: none !important;
			transition: none !important;
		}

		.sw-wrap .sw-sparks {
			display: none !important;
		}
	}
</style>
