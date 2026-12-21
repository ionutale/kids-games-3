<script lang="ts">
	/**
	 * Loud or quiet — Volume fader studio.
	 * A cosy night music studio with 8 string lights, a wooden floor, a speaker
	 * cabinet, Bunny as engineer and the round's sound cue framed above a tall
	 * wooden volume fader. The two stops show the localized Loud / Quiet words in
	 * the round's option order (top then bottom). Tap a stop: the knob slides to
	 * it, the correct stop turns honey + green with a ✓, 6 sparks fly, Bunny hops,
	 * the speaker thumps and localized "Yes!" holds for 1040 ms while the current
	 * pip waits empty, then fills and the round advances (or the win card shows).
	 * A wrong stop wobbles coral, the knob slides there and returns to the middle
	 * after a 900 ms lock with localized "Try again!" (misses counted, no fail
	 * state). Hints arrive after 20 s idle or "? Help": stage 1 explains the
	 * sound cue, stage 2 honey-highlights the answer stop.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_LOUD_QUIET_LEVEL,
		LOUD_QUIET_ROUNDS,
		getLoudQuietLevel,
		pickRounds,
		type LoudQuietId,
		type LoudQuietRound
	} from '#lib/loud-quiet.js';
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
	const LIGHTS = Array.from({ length: 8 }, (_, index) => index);

	let rounds = $state<LoudQuietRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: LOUD_QUIET_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let pickedIndex = $state<number | null>(null);
	let wrongValue = $state<LoudQuietId | null>(null);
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
	const config = $derived(getLoudQuietLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const lastRound = $derived(
		rounds !== null && rounds.length > 0 ? (rounds[rounds.length - 1] ?? null) : null
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);
	const hintValue = $derived(
		hintsVisible && stage === 2 && current !== null ? current.answer : null
	);
	const knob = $derived(pickedIndex === null ? 'mid' : String(pickedIndex));
	const chosenValue = $derived(
		pickedIndex !== null && current !== null ? (current.options[pickedIndex] ?? null) : null
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/loud-quiet', { locale }));
	const nextHref = $derived(localizeHref(`/play/loud-quiet/${levelNumber + 1}`, { locale }));

	function labelFor(value: LoudQuietId): string {
		return value === 'loud' ? m.loudquiet_loud() : m.loudquiet_quiet();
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
		pickedIndex = null;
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
		pips = Array.from({ length: LOUD_QUIET_ROUNDS }, () => false);
		won = false;
		feedback = null;
		pickedIndex = null;
		wrongValue = null;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: LOUD_QUIET_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		pickedIndex = null;
		wrongValue = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['loud-quiet'].cleared, levelNumber);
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
		if (won || rounds === null || current === null || feedback !== null) return;
		manualHints += 1;
		poke();
	}

	function answer(option: LoudQuietId, index: number): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const roundAt = roundIndex;
		const last = roundAt + 1 >= LOUD_QUIET_ROUNDS;
		if (option === current.answer) {
			clearRoundTimers();
			pickedIndex = index;
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, slot) => (slot === roundAt ? true : done));
				if (last) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'loud-quiet', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
			misses += 1;
			pickedIndex = index;
			wrongValue = option;
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				pickedIndex = null;
				wrongValue = null;
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.loudquiet_name()}</title>
</svelte:head>

{#snippet sparks()}
	<span class="vf-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="vf-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet soundIcon(value: LoudQuietId)}
	<span
		class="vf-ico"
		class:loud={value === 'loud'}
		class:quiet={value === 'quiet'}
		aria-hidden="true"
	>
		<i></i><i></i><i></i>
	</span>
{/snippet}

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="vf-prompt">…</p>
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
		{#if !won}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
		{/if}

		{#if !won && current}
			<div class="vf-wrap" class:reduced>
				<p class="vf-prompt">{m.loudquiet_prompt()}</p>
				<p class="vf-helper">{m.loudquiet_fader_hint()}</p>
				<div class="pips vf-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span
							class="pip vf-pip"
							class:full={done}
							data-pip={index}
							data-full={done ? 'true' : 'false'}
						></span>
					{/each}
				</div>

				{#key roundIndex}
					<div
						class="vf-stage"
						class:good={correct}
						class:wrong={wrongActive}
						data-variant="B"
						data-phase="answer"
						data-board={roundIndex + 1}
						data-scene={current.scene}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-choice={chosenValue ?? ''}
						data-knob={knob}
						data-feedback={feedback ?? ''}
						data-stage={stage}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
					>
						<div class="vf-lights" aria-hidden="true">
							{#each LIGHTS as light (light)}
								<i></i>
							{/each}
						</div>
						<span class="vf-floor" aria-hidden="true"></span>
						<div class="vf-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={roundIndex} />
						</div>
						<div class="vf-speaker" aria-hidden="true">
							<i class="vf-cone"></i>
							<i class="vf-cone"></i>
						</div>
						<div class="vf-cue" class:glow={correct} aria-hidden="true">
							<span class="vf-cue-art">
								<BatchSceneArt game="loud-quiet" scene={current.scene} />
							</span>
						</div>
						<div class="vf-fader" data-knob={knob}>
							<span class="vf-track" aria-hidden="true"></span>
							<span
								class="vf-knob"
								class:good={correct}
								class:wrong={wrongActive}
								aria-hidden="true"
							>
								<i></i>
							</span>
							<div class="vf-stops" role="group" aria-label={m.loudquiet_prompt()}>
								{#each current.options as option, index (option)}
									{@const chosen = correct && option === current.answer}
									{@const wrongPick = wrongActive && option === wrongValue}
									{@const hinted = hintValue === option}
									<button
										type="button"
										class="vf-option vf-stop sound-option"
										class:good={chosen}
										class:wrong={wrongPick}
										class:hint={hinted}
										data-value={option}
										data-index={index}
										data-correct={option === current.answer ? 'true' : 'false'}
										aria-label={labelFor(option)}
										disabled={feedback !== null}
										onclick={() => answer(option, index)}
									>
										{@render soundIcon(option)}
										<span class="vf-word">{labelFor(option)}</span>
										{#if chosen}
											<span class="vf-check" aria-hidden="true">✓</span>
											{@render sparks()}
										{/if}
									</button>
								{/each}
							</div>
						</div>
					</div>
				{/key}

				<p
					class="feedback vf-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box vf-hint" data-hint-stage={stage}>
						{#if stage === 1}
							{m.loudquiet_fader_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won && lastRound}
			<div class="vf-wrap" class:reduced>
				<div
					class="vf-stage vf-done"
					data-variant="B"
					data-phase="done"
					data-board={LOUD_QUIET_ROUNDS}
					data-scene={lastRound.scene}
					data-answer={lastRound.answer}
					data-options={lastRound.options.join(',')}
					data-feedback="correct"
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					<Confetti />
					<div class="win">
						<div class="vf-win-art" aria-hidden="true">
							<span class="vf-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="vf-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="vf-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_LOUD_QUIET_LEVEL}
							<p>{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_LOUD_QUIET_LEVEL}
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
			<p class="vf-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.vf-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.vf-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.vf-helper {
		margin: 0.45rem auto 0.1rem;
		max-width: 36rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 700;
		text-align: center;
		line-height: 135%;
		box-sizing: border-box;
	}

	.vf-pips {
		margin: 0.5rem 0 0.55rem;
		gap: 0.5rem;
	}

	.vf-pips .vf-pip {
		width: 1.15rem;
		height: 1.15rem;
		background: #ead9bd;
		border: 2px solid var(--line);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.vf-pips .vf-pip.full {
		background: var(--honey);
		border-color: var(--honey);
		transform: scale(1.12);
	}

	.vf-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.vf-hint {
		margin-top: 0.85rem;
	}

	/* ── Volume fader studio stage ─────────────────────────────────────────── */
	.vf-stage {
		position: relative;
		margin-top: 0.35rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
		background: linear-gradient(180deg, #2f2a55 0%, #473a78 46%, #6d4a7a 82%, #7c4f5e 100%);
		padding: 0.45rem 0.65rem 0.85rem;
	}

	.vf-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.vf-lights {
		position: absolute;
		top: 0.35rem;
		left: 7%;
		right: 7%;
		display: flex;
		justify-content: space-between;
		z-index: 1;
		pointer-events: none;
	}

	.vf-lights i {
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #ffd166;
		box-shadow: 0 0 0.55rem #ffd166;
		animation: vf-twinkle 2.4s ease-in-out infinite alternate;
	}

	.vf-lights i:nth-child(2n) {
		background: #ffb4a8;
		box-shadow: 0 0 0.55rem #ffb4a8;
		animation-delay: 0.6s;
	}

	.vf-lights i:nth-child(3n) {
		background: #9fd8ff;
		box-shadow: 0 0 0.55rem #9fd8ff;
		animation-delay: 1.1s;
	}

	@keyframes vf-twinkle {
		from {
			opacity: 0.55;
			transform: translateY(0);
		}
		to {
			opacity: 1;
			transform: translateY(0.12rem);
		}
	}

	.vf-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.3rem;
		background: repeating-linear-gradient(90deg, #8a5a3c 0 2.4rem, #7a4d33 2.4rem 4.8rem);
		border-top: 2px solid #a8704a;
		z-index: 0;
		pointer-events: none;
	}

	.vf-bunny {
		position: absolute;
		top: 1.55rem;
		left: 0.95rem;
		width: 3.8rem;
		height: 3.8rem;
		z-index: 3;
	}

	.vf-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.vf-bunny.hop {
		animation: vf-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes vf-bunny-hop {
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

	.vf-speaker {
		position: absolute;
		top: 1.35rem;
		right: 0.95rem;
		width: 2.7rem;
		height: 3.8rem;
		padding: 0.32rem 0.28rem;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 0.28rem;
		border-radius: 0.6rem;
		background: linear-gradient(180deg, #463d75, #2a244c);
		border: 2px solid #8a78c4;
		box-shadow: 0 0.3rem 0.6rem rgba(15, 10, 35, 0.4);
		z-index: 2;
	}

	.vf-cone {
		display: block;
		width: 100%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: radial-gradient(
			circle at 42% 38%,
			#c3b6ee 0 18%,
			#7f6fbe 22% 46%,
			#3a3167 50% 100%
		);
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.16);
	}

	.vf-cone:last-child {
		width: 72%;
		margin: 0 auto;
	}

	.vf-stage[data-feedback='correct'] .vf-cone {
		animation: vf-thump 480ms ease-in-out infinite alternate;
	}

	@keyframes vf-thump {
		from {
			transform: scale(1);
		}
		to {
			transform: scale(1.12);
		}
	}

	.vf-cue {
		position: relative;
		z-index: 2;
		width: 7.6rem;
		height: 7.6rem;
		margin: 0.75rem auto 0.25rem;
		padding: 0.32rem;
		border-radius: 1.4rem;
		background: #fff8ea;
		border: 3px solid #f3d8a6;
		box-shadow: 0 0.45rem 1rem rgba(15, 10, 35, 0.4);
		transition:
			box-shadow 120ms ease,
			border-color 120ms ease;
	}

	.vf-cue.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.45),
			0 0 1.5rem 0.35rem rgba(245, 166, 35, 0.55);
	}

	.vf-cue-art {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.vf-cue-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.vf-fader {
		position: relative;
		z-index: 3;
		width: min(100%, 21rem);
		margin: 0.45rem auto 0;
		padding-left: 3rem;
	}

	.vf-stops {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		gap: 4.4rem;
	}

	.vf-track {
		position: absolute;
		left: 1.3rem;
		top: 1.8rem;
		bottom: 1.8rem;
		width: 0.52rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #f7e3c3, #d8b98c);
		box-shadow:
			inset 0 0 0 2px #a98559,
			0 0.12rem 0.25rem rgba(15, 10, 35, 0.3);
		z-index: 1;
	}

	.vf-knob {
		position: absolute;
		left: 1.3rem;
		z-index: 4;
		width: 2.6rem;
		height: 1.7rem;
		transform: translate(-50%, -50%);
		border-radius: 0.8rem;
		background: linear-gradient(180deg, #fff8ea, #f4d9a8);
		border: 2px solid #c98f4d;
		box-shadow: 0 0.25rem 0.5rem rgba(15, 10, 35, 0.4);
		display: grid;
		place-items: center;
		pointer-events: none;
		transition:
			top 140ms cubic-bezier(0.3, 1.3, 0.5, 1),
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.vf-knob i {
		display: block;
		width: 1.4rem;
		height: 0.22rem;
		border-radius: 999px;
		background: #b47a3c;
	}

	.vf-fader[data-knob='mid'] .vf-knob {
		top: 50%;
	}

	.vf-fader[data-knob='0'] .vf-knob {
		top: 1.8rem;
	}

	.vf-fader[data-knob='1'] .vf-knob {
		top: calc(100% - 1.8rem);
	}

	.vf-knob.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.5),
			0 0 1rem rgba(245, 166, 35, 0.6);
	}

	.vf-knob.wrong {
		border-color: #e4574f;
		box-shadow: 0 0 0 0.18rem rgba(228, 87, 79, 0.45);
	}

	.vf-option {
		position: relative;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
	}

	.vf-option:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.vf-option:disabled {
		cursor: default;
		opacity: 1;
	}

	.vf-stop {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		width: 100%;
		height: 3.6rem;
		min-height: 3.6rem;
		padding: 0 0.6rem;
		border-radius: 1.1rem;
		border: 3px solid #ecd9bd;
		background: #fffdf7;
		box-shadow:
			0 0.24rem 0 #cdb693,
			0 0.35rem 0.6rem rgba(15, 10, 35, 0.25);
	}

	.vf-stop[data-value='loud'] {
		background: linear-gradient(180deg, #fff8ec, #ffe9cf);
		border-color: #f3c38a;
	}

	.vf-stop[data-value='quiet'] {
		background: linear-gradient(180deg, #f4faff, #dcefff);
		border-color: #a9d2f0;
	}

	.vf-ico {
		display: inline-flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.17rem;
		height: 1.4rem;
		flex: none;
	}

	.vf-ico i {
		display: block;
		width: 0.28rem;
		border-radius: 999px;
		background: #d9731f;
	}

	.vf-ico.loud i {
		height: 0.65rem;
	}

	.vf-ico.loud i:nth-child(2) {
		height: 1.05rem;
	}

	.vf-ico.loud i:nth-child(3) {
		height: 1.4rem;
	}

	.vf-ico.quiet {
		align-items: center;
	}

	.vf-ico.quiet i {
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: #3d86c2;
	}

	.vf-ico.quiet i:nth-child(2) {
		width: 0.56rem;
		height: 0.56rem;
	}

	.vf-word {
		font-size: 1.35rem;
		font-weight: 800;
		line-height: 1;
		color: var(--ink);
	}

	.vf-stop.good {
		z-index: 5;
		border-color: #5fae62;
		background: linear-gradient(180deg, #f3fbef, #dff2d6);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.4rem 0.8rem rgba(20, 12, 40, 0.3);
		animation: vf-option-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.vf-stop.good .vf-word {
		color: #2d6b32;
	}

	.vf-stop.wrong {
		z-index: 5;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff1ef, #fde1de);
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26),
			0 0.35rem 0.6rem rgba(15, 10, 35, 0.25);
		animation: vf-wobble 420ms ease-in-out 1;
	}

	.vf-stop.wrong .vf-word {
		color: #b93a34;
	}

	.vf-stop.hint {
		z-index: 5;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.1rem rgba(245, 166, 35, 0.5),
			0 0.35rem 0.6rem rgba(15, 10, 35, 0.25);
		animation: vf-hint-pulse 1s ease-in-out infinite;
	}

	@keyframes vf-option-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.34rem) scale(1.04);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01);
		}
		100% {
			transform: translateY(-0.08rem) scale(1.02);
		}
	}

	@keyframes vf-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(2deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(1deg);
		}
	}

	@keyframes vf-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.025);
		}
	}

	.vf-check {
		position: absolute;
		top: 50%;
		right: 0.6rem;
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: #5fae62;
		color: #ffffff;
		font-size: 1.05rem;
		font-weight: 900;
		line-height: 1;
		transform: translateY(-50%);
		box-shadow: 0 0 0 2px #fffdf7;
	}

	.vf-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.vf-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.72);
		animation: vf-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.vf-spark:nth-child(2n) {
		background: #ffd166;
	}

	.vf-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes vf-spark-fly {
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

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.vf-win-art {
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

	.vf-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.vf-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.vf-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.vf-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.vf-done .win h2 {
		margin: 0 0 0.3rem;
	}

	.vf-done .win p {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.vf-prompt {
			font-size: 1.45rem;
		}

		.vf-helper {
			font-size: 0.8rem;
			border-radius: 0.9rem;
		}

		.vf-stage {
			border-radius: 1.15rem;
			padding: 0.4rem 0.45rem 0.75rem;
		}

		.vf-bunny {
			top: 1.25rem;
			left: 0.5rem;
			width: 3rem;
			height: 3rem;
		}

		.vf-speaker {
			top: 1.15rem;
			right: 0.5rem;
			width: 2.3rem;
			height: 3.2rem;
		}

		.vf-cue {
			width: 6rem;
			height: 6rem;
			margin-top: 0.65rem;
			border-radius: 1.2rem;
		}

		.vf-fader {
			padding-left: 2.7rem;
			margin-top: 0.3rem;
		}

		.vf-track,
		.vf-knob {
			left: 1.15rem;
		}

		.vf-knob {
			width: 2.3rem;
			height: 1.55rem;
		}

		.vf-stops {
			gap: 3.7rem;
		}

		.vf-word {
			font-size: 1.2rem;
		}

		.vf-check {
			right: 0.4rem;
			width: 1.5rem;
			height: 1.5rem;
			font-size: 0.95rem;
		}

		.vf-win-cue {
			width: 3.6rem;
			height: 3.6rem;
		}

		.vf-done .win h2 {
			font-size: 1.7rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	.vf-wrap.reduced :global(*),
	.vf-wrap.reduced :global(*::before),
	.vf-wrap.reduced :global(*::after) {
		animation: none !important;
		transition-duration: 0s !important;
	}

	.vf-wrap.reduced .vf-burst {
		display: none !important;
	}

	.vf-wrap.reduced .vf-stop.good,
	.vf-wrap.reduced .vf-stop.wrong,
	.vf-wrap.reduced .vf-stop.hint,
	.vf-wrap.reduced .vf-bunny.hop {
		transform: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.vf-burst {
			display: none !important;
		}

		.vf-stop.good,
		.vf-stop.wrong,
		.vf-stop.hint,
		.vf-bunny.hop {
			animation: none !important;
			transform: none !important;
		}
	}
</style>
