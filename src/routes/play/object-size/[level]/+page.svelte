<script lang="ts">
	/**
	 * Big or small — Size-lane doors.
	 * A sunny garden: sun, drifting clouds, hills, a bush, flowers and butterflies,
	 * with Bunny as gatekeeper beside a wooden sign showing the round's BatchSceneArt
	 * scene. Two doors stand on the grass — a tall arched Big door and a tiny round
	 * Small door. Tap the door that fits: the sign glows honey, the door rings and
	 * swings open, 6 sparks fly, Bunny hops and the localized "Yes!" holds for
	 * 1040 ms while the pip waits empty, then fills and advances. A wrong door turns
	 * coral, wobbles, shows the localized "Try again!" and locks both doors for
	 * 900 ms (misses counted, no fail state). Hints arrive after 20 s idle or
	 * "? Help": stage 1 explains the doors, stage 2 highlights the answer.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_OBJECT_SIZE_LEVEL,
		OBJECT_SIZE_ROUNDS,
		getObjectSizeLevel,
		pickRounds,
		type ObjectSizeId,
		type ObjectSizeRound
	} from '#lib/object-size.js';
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

	let rounds = $state<ObjectSizeRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: OBJECT_SIZE_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<ObjectSizeId | null>(null);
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
	const config = $derived(getObjectSizeLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const lastRound = $derived(
		rounds !== null && rounds.length > 0 ? (rounds[rounds.length - 1] ?? null) : null
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/object-size', { locale }));
	const nextHref = $derived(localizeHref(`/play/object-size/${levelNumber + 1}`, { locale }));

	function labelFor(value: ObjectSizeId): string {
		return value === 'big' ? m.objsize_big() : m.objsize_small();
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
		pips = Array.from({ length: OBJECT_SIZE_ROUNDS }, () => false);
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
		pips = Array.from({ length: OBJECT_SIZE_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongValue = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['object-size'].cleared, levelNumber);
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

	function answer(value: ObjectSizeId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const roundAt = roundIndex;
		const last = roundAt + 1 >= OBJECT_SIZE_ROUNDS;
		if (value === current.answer) {
			clearRoundTimers();
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			poke();
			if (reduced) pips = pips.map((done, index) => (index === roundAt ? true : done));
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAt ? true : done));
				feedback = null;
				if (last) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'object-size', levelNumber);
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
			poke();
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
	<span class="ld-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="ld-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.objsize_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="ld-prompt">…</p>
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
			<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
		</div>

		{#if !won && current}
			<div class="ld-wrap">
				<p class="ld-prompt">{m.objsize_prompt()}</p>
				<p class="ld-helper">{m.objsize_doors_hint()}</p>
				<div class="ld-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span
							class="ld-pip"
							class:full={done}
							data-pip={index}
							data-full={done ? 'true' : 'false'}
						></span>
					{/each}
				</div>

				{#key roundIndex}
					<div
						class="ld-stage"
						class:reduced
						data-phase="answer"
						data-board={roundIndex + 1}
						data-scene={current.scene}
						data-answer={current.answer}
						data-answer-index={current.options.indexOf(current.answer)}
						data-options={current.options.join(',')}
						data-feedback={feedback ?? ''}
						data-stage={stage}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
					>
						<div class="ld-scene" aria-hidden="true">
							<span class="ld-sun"></span>
							<span class="ld-cloud ld-cloud-1"></span>
							<span class="ld-cloud ld-cloud-2"></span>
							<span class="ld-hill ld-hill-1"></span>
							<span class="ld-hill ld-hill-2"></span>
							<span class="ld-butterfly ld-butterfly-1"></span>
							<span class="ld-butterfly ld-butterfly-2"></span>
						</div>
						<div class="ld-top">
							<div class="ld-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
							<div class="ld-sign" class:glow={correct} aria-hidden="true">
								<div class="ld-art">
									<BatchSceneArt game="object-size" scene={current.scene} />
								</div>
							</div>
							<span class="ld-bush" aria-hidden="true"></span>
						</div>
						<div class="ld-ground">
							<div class="ld-doors" role="group" aria-label={m.objsize_prompt()}>
								{#each current.options as option, index (option)}
									{@const chosen = correct && option === current.answer}
									<button
										type="button"
										class="ld-option"
										class:good={chosen}
										class:wrong={wrongActive && option === wrongValue}
										class:hint={stage === 2 &&
											option === current.answer &&
											!correct &&
											!wrongActive}
										data-option={option}
										data-index={index}
										aria-label={labelFor(option)}
										disabled={feedback !== null}
										onclick={() => answer(option)}
									>
										<span class="ld-door-window" aria-hidden="true"><i></i></span>
										<span class="ld-knob" aria-hidden="true"></span>
										<span class="ld-plate">{labelFor(option)}</span>
										{#if chosen}
											{@render sparks()}
										{/if}
									</button>
								{/each}
							</div>
							<span class="ld-flower ld-flower-1" aria-hidden="true"></span>
							<span class="ld-flower ld-flower-2" aria-hidden="true"></span>
						</div>
					</div>
				{/key}

				<p
					class="feedback ld-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box ld-hint">
						{#if stage === 1}
							{m.objsize_doors_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won && lastRound}
			<div class="ld-wrap">
				<div
					class="ld-stage ld-done"
					class:reduced
					data-phase="done"
					data-board={OBJECT_SIZE_ROUNDS}
					data-scene={lastRound.scene}
					data-answer={lastRound.answer}
					data-feedback="correct"
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					{#if !reduced}
						<Confetti />
					{/if}
					<div class="win ld-win">
						<div class="ld-win-art" aria-hidden="true">
							<span class="ld-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="ld-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="ld-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_OBJECT_SIZE_LEVEL}
							<p class="ld-finish">{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_OBJECT_SIZE_LEVEL}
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
			<p class="ld-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.ld-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.ld-prompt {
		margin: 0.5rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.ld-helper {
		margin: 0.3rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.32rem 0.6rem;
		border-radius: 0.8rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
	}

	.ld-pips {
		display: flex;
		justify-content: center;
		gap: 0.6rem;
		margin: 0.65rem 0 0.2rem;
	}

	.ld-pip {
		display: block;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		border: 2px solid #dcc39b;
		background: rgb(234, 217, 189);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.5);
		box-sizing: border-box;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.ld-pip.full {
		background: rgb(245, 166, 35);
		border-color: #d28c17;
		transform: scale(1.12);
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.22),
			inset 0 2px 0 rgba(255, 255, 255, 0.45);
	}

	.ld-feedback {
		margin: 0.55rem 0 0.1rem;
		min-height: 2rem;
		font-size: 1.4rem;
	}

	.ld-feedback.good {
		color: rgb(63, 143, 66);
	}

	.ld-feedback.retry {
		color: rgb(228, 87, 79);
	}

	.ld-hint {
		margin-top: 0.85rem;
	}

	/* ── Sunny garden stage ──────────────────────────────────────────────── */
	.ld-stage {
		position: relative;
		margin-top: 0.55rem;
		padding: 0.45rem 0.6rem 0.85rem;
		border-radius: 1.3rem;
		border: 2px solid #cfe3b4;
		overflow: hidden;
		isolation: isolate;
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 26%,
			#d4efc0 48%,
			#a9d888 66%,
			#8fc46e 100%
		);
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.ld-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.ld-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.ld-sun {
		position: absolute;
		top: 0.75rem;
		right: 2rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: ld-sun-pulse 3.6s ease-in-out infinite;
	}

	.ld-cloud {
		position: absolute;
		width: 3.8rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: ld-cloud-drift 12s ease-in-out infinite alternate;
	}

	.ld-cloud-1 {
		top: 1.2rem;
		left: 28%;
	}

	.ld-cloud-2 {
		top: 2.3rem;
		left: 54%;
		width: 2.6rem;
		height: 0.78rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.ld-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.ld-hill-1 {
		top: 3.2rem;
		left: -8%;
		width: 62%;
		height: 3.6rem;
		background: #b4dd8c;
	}

	.ld-hill-2 {
		top: 2.9rem;
		right: -10%;
		width: 66%;
		height: 4rem;
		background: #9fd175;
	}

	.ld-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: ld-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.ld-butterfly::before,
	.ld-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.ld-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.ld-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.ld-butterfly-1 {
		top: 2.4rem;
		left: 30%;
	}

	.ld-butterfly-2 {
		top: 1.4rem;
		left: 64%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	/* ── Bunny + wooden scene sign ───────────────────────────────────────── */
	.ld-top {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		height: 8.6rem;
	}

	.ld-bunny {
		position: absolute;
		z-index: 3;
		left: 0.95rem;
		top: 0.5rem;
		width: 3.9rem;
		height: 3.9rem;
	}

	.ld-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ld-bunny.hop {
		animation: ld-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ld-sign {
		position: relative;
		margin-top: 0.15rem;
		padding: 0.32rem;
		border-radius: 0.9rem;
		border: 2px solid #a86d34;
		background: linear-gradient(180deg, #f6dfbc, #e5b87d);
		box-shadow:
			0 0.28rem 0 #8a5726,
			0 0.45rem 0.8rem rgba(80, 45, 15, 0.22);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.ld-sign.glow {
		border-color: #f5a623;
		box-shadow:
			0 0.28rem 0 #8a5726,
			0 0 0 0.2rem rgba(245, 166, 35, 0.7),
			0 0 1.3rem 0.3rem rgba(245, 166, 35, 0.55);
	}

	.ld-art {
		width: 6.2rem;
		height: 6.2rem;
		border-radius: 0.55rem;
		overflow: hidden;
		background: rgba(255, 250, 240, 0.6);
		box-shadow: inset 0 0.1rem 0.3rem rgba(120, 80, 35, 0.2);
	}

	.ld-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.ld-bush {
		position: absolute;
		right: 0.85rem;
		bottom: 0.35rem;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 50%;
		background: #66b168;
		box-shadow:
			1.15rem 0.25rem 0 -0.1rem #58a35c,
			-1rem 0.3rem 0 -0.25rem #74bd73;
	}

	/* ── Doors on the grass ──────────────────────────────────────────────── */
	.ld-ground {
		position: relative;
		z-index: 3;
		margin-top: 0.35rem;
	}

	.ld-doors {
		position: relative;
		z-index: 4;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		flex-wrap: wrap;
		gap: 1.7rem;
		padding: 0.25rem 0.3rem 0.4rem;
	}

	.ld-option {
		position: relative;
		flex: none;
		padding: 0;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		border: 3px solid #9d6630;
		box-shadow: 0 0.35rem 0.7rem rgba(60, 40, 15, 0.28);
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			filter 160ms ease;
		transform-origin: 50% 100%;
	}

	.ld-option:disabled {
		cursor: default;
	}

	.ld-option[data-option='big'] {
		width: 8.6rem;
		height: 11rem;
		border-radius: 4.4rem 4.4rem 0.55rem 0.55rem;
		background:
			linear-gradient(90deg, transparent 0 47%, rgba(120, 76, 32, 0.28) 47% 53%, transparent 53%),
			linear-gradient(180deg, #e2b376, #c98f4d 55%, #b97c42);
	}

	.ld-option[data-option='small'] {
		width: 5.6rem;
		height: 6.9rem;
		border-radius: 2.8rem 2.8rem 0.5rem 0.5rem;
		border-color: #3d7fb5;
		background:
			linear-gradient(90deg, transparent 0 47%, rgba(40, 90, 130, 0.25) 47% 53%, transparent 53%),
			linear-gradient(180deg, #9fd0f2, #6fb3e2 55%, #5aa0d6);
	}

	.ld-door-window {
		position: absolute;
		left: 50%;
		top: 0.95rem;
		display: grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		transform: translateX(-50%);
		border-radius: 50%;
		border: 0.24rem solid #8a5726;
		background: radial-gradient(circle at 35% 30%, #fff7c2, #ffd166 65%, #f5a623);
		box-shadow: inset 0 0 0.5rem rgba(140, 90, 20, 0.35);
	}

	.ld-door-window i {
		display: block;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.55);
	}

	.ld-option[data-option='small'] .ld-door-window {
		top: 0.7rem;
		width: 1.7rem;
		height: 1.7rem;
		border-color: #3d7fb5;
		background: radial-gradient(circle at 35% 30%, #ffffff, #d8eefc 65%, #b3dcf5);
		box-shadow: inset 0 0 0.35rem rgba(40, 90, 130, 0.25);
	}

	.ld-option[data-option='small'] .ld-door-window i {
		width: 0.55rem;
		height: 0.55rem;
	}

	.ld-knob {
		position: absolute;
		right: 1.05rem;
		top: 55%;
		width: 0.66rem;
		height: 0.66rem;
		border-radius: 50%;
		border: 0.12rem solid #8a5726;
		background: radial-gradient(circle at 35% 30%, #fff3b0, #f5a623 65%, #c4841a);
		box-shadow: 0 0.12rem 0.25rem rgba(60, 40, 15, 0.3);
	}

	.ld-option[data-option='small'] .ld-knob {
		right: 0.55rem;
		width: 0.52rem;
		height: 0.52rem;
	}

	.ld-plate {
		position: absolute;
		left: 50%;
		bottom: 0.65rem;
		transform: translateX(-50%);
		padding: 0.16rem 0.62rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 2px solid #e2cba8;
		color: var(--ink);
		font-size: 0.88rem;
		font-weight: 800;
		line-height: 1.2;
		white-space: nowrap;
		box-shadow: 0 0.16rem 0.35rem rgba(80, 45, 15, 0.18);
		pointer-events: none;
	}

	.ld-option[data-option='small'] .ld-plate {
		bottom: 0.42rem;
		padding: 0.12rem 0.45rem;
		font-size: 0.76rem;
	}

	.ld-option.good {
		z-index: 5;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.5rem 0.3rem rgba(245, 166, 35, 0.6);
		filter: brightness(1.05);
		animation: ld-door-open 720ms cubic-bezier(0.3, 1.3, 0.5, 1) both;
	}

	.ld-option.wrong {
		z-index: 5;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26),
			0 0.35rem 0.7rem rgba(60, 40, 15, 0.28);
		animation: ld-option-wobble 420ms ease-in-out 1;
	}

	.ld-option.hint {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.3),
			0 0 1.4rem 0.25rem rgba(245, 166, 35, 0.55),
			0 0.35rem 0.7rem rgba(60, 40, 15, 0.28);
		animation: ld-hint-pulse 1s ease-in-out infinite;
	}

	@keyframes ld-door-open {
		0% {
			transform: perspective(34rem) rotateY(0deg) scale(1);
		}
		45% {
			transform: perspective(34rem) rotateY(-22deg) scale(1.04);
		}
		100% {
			transform: perspective(34rem) rotateY(-10deg) scale(1.03);
		}
	}

	@keyframes ld-option-wobble {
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

	@keyframes ld-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.045);
		}
	}

	.ld-burst {
		position: absolute;
		left: 50%;
		top: 40%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.ld-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: ld-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.ld-spark:nth-child(2n) {
		background: #ffd166;
	}

	.ld-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes ld-spark-fly {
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

	.ld-flower {
		position: absolute;
		bottom: 0.1rem;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.44rem 0 0 -0.13rem #ffffff,
			-0.44rem 0 0 -0.13rem #ffffff,
			0 0.44rem 0 -0.13rem #ffffff,
			0 -0.44rem 0 -0.13rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}

	.ld-flower-1 {
		left: 1.1rem;
	}

	.ld-flower-2 {
		right: 1.2rem;
	}

	/* ── Idle garden motion ──────────────────────────────────────────────── */
	@keyframes ld-sun-pulse {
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

	@keyframes ld-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes ld-butterfly-flutter {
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

	@keyframes ld-bunny-hop {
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

	/* ── Win card ────────────────────────────────────────────────────────── */
	.ld-done {
		display: grid;
		place-items: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.ld-win {
		text-align: center;
		width: 100%;
	}

	.ld-win-art {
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
		animation: ld-win-pop 480ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	.ld-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.ld-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ld-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.5rem;
		line-height: 1;
	}

	.ld-win-stars span {
		display: block;
		animation: ld-star-pop 420ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	.ld-win-stars span:nth-child(2) {
		transform: rotate(10deg);
		animation-delay: 110ms;
	}

	.ld-win-stars span:nth-child(3) {
		animation-delay: 220ms;
	}

	@keyframes ld-win-pop {
		from {
			opacity: 0;
			transform: scale(0.8) translateY(0.4rem);
		}
		to {
			opacity: 1;
			transform: scale(1) translateY(0);
		}
	}

	@keyframes ld-star-pop {
		from {
			opacity: 0;
			transform: scale(0.4);
		}
		to {
			opacity: 1;
			transform: scale(1);
		}
	}

	.ld-win h2 {
		margin: 0.15rem 0 0.3rem;
		font-size: 1.75rem;
		line-height: 1.15;
		color: #3a2a22;
	}

	.ld-win .cheer {
		margin: 0 0 0.6rem;
		color: var(--ink-soft);
	}

	.ld-finish {
		margin: 0.2rem auto 0.7rem;
		max-width: 30rem;
		font-weight: 800;
		font-size: 1.15rem;
		color: #8f5a1e;
		background: #fff1d6;
		border: 2px solid #f5c26b;
		border-radius: 1rem;
		padding: 0.55rem 0.85rem;
	}

	.ld-win .actions {
		margin-top: 0.6rem;
		gap: 0.65rem;
	}

	/* ── Mobile ──────────────────────────────────────────────────────────── */
	@media (max-width: 720px) {
		.ld-prompt {
			font-size: 1.45rem;
		}

		.ld-helper {
			font-size: 0.78rem;
			border-radius: 0.9rem;
		}

		.ld-feedback {
			font-size: 1.15rem;
			min-height: 1.7rem;
		}

		.ld-stage {
			padding: 0.35rem 0.45rem 0.75rem;
			border-radius: 1.15rem;
		}

		.ld-stage[data-phase='done'] {
			padding: 0.3rem;
		}

		.ld-top {
			height: 7.2rem;
		}

		.ld-bunny {
			left: 0.45rem;
			top: 0.4rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.ld-sign {
			padding: 0.26rem;
		}

		.ld-art {
			width: 5.4rem;
			height: 5.4rem;
		}

		.ld-bush {
			right: 0.5rem;
			bottom: 0.2rem;
			width: 1.5rem;
			height: 1.5rem;
		}

		.ld-sun {
			top: 0.55rem;
			right: 1.1rem;
			width: 2.1rem;
			height: 2.1rem;
		}

		.ld-cloud-1 {
			top: 1rem;
			left: 30%;
			width: 2.8rem;
			height: 0.8rem;
		}

		.ld-cloud-2 {
			top: 2rem;
			left: 55%;
			width: 2.1rem;
			height: 0.65rem;
		}

		.ld-butterfly-1 {
			top: 2.2rem;
			left: 34%;
		}

		.ld-butterfly-2 {
			top: 1.3rem;
			left: 66%;
		}

		.ld-hill-1 {
			top: 2.8rem;
			height: 3rem;
		}

		.ld-hill-2 {
			top: 2.5rem;
			height: 3.3rem;
		}

		.ld-doors {
			gap: 1.15rem;
			padding: 0.2rem 0.15rem 0.35rem;
		}

		.ld-option[data-option='big'] {
			width: 7.3rem;
			height: 9.3rem;
			border-radius: 3.8rem 3.8rem 0.5rem 0.5rem;
		}

		.ld-option[data-option='small'] {
			width: 4.9rem;
			height: 6rem;
			border-radius: 2.5rem 2.5rem 0.45rem 0.45rem;
		}

		.ld-door-window {
			top: 0.8rem;
			width: 2.5rem;
			height: 2.5rem;
		}

		.ld-option[data-option='small'] .ld-door-window {
			top: 0.6rem;
			width: 1.5rem;
			height: 1.5rem;
		}

		.ld-knob {
			right: 0.85rem;
		}

		.ld-plate {
			bottom: 0.55rem;
			padding: 0.13rem 0.5rem;
			font-size: 0.8rem;
		}

		.ld-option[data-option='small'] .ld-plate {
			bottom: 0.38rem;
			padding: 0.1rem 0.36rem;
			font-size: 0.68rem;
		}

		.ld-flower {
			width: 0.68rem;
			height: 0.68rem;
			box-shadow:
				0.35rem 0 0 -0.1rem #ffffff,
				-0.35rem 0 0 -0.1rem #ffffff,
				0 0.35rem 0 -0.1rem #ffffff,
				0 -0.35rem 0 -0.1rem #ffffff;
		}

		.ld-flower-1 {
			left: 0.55rem;
		}

		.ld-flower-2 {
			right: 0.6rem;
		}

		.ld-win-art {
			gap: 0.4rem;
			padding: 0.4rem 0.7rem;
		}

		.ld-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.ld-win h2 {
			font-size: 1.45rem;
		}

		.ld-win .cheer {
			font-size: 1.15rem;
		}

		.ld-finish {
			font-size: 1rem;
		}
	}

	/* ── Reduced motion ──────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.ld-wrap :global(.batch-scene-art),
		.ld-wrap :global(.batch-scene-art *),
		.ld-wrap :global(.idle-bob),
		.ld-wrap :global(.idle-sway) {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.ld-wrap *,
		.ld-wrap *::before,
		.ld-wrap *::after {
			animation: none !important;
			transition-duration: 0s !important;
			transition-delay: 0s !important;
			scroll-behavior: auto !important;
		}

		.ld-wrap .ld-burst {
			display: none !important;
		}

		.ld-wrap .ld-option.good,
		.ld-wrap .ld-option.wrong,
		.ld-wrap .ld-option.hint,
		.ld-wrap .ld-bunny.hop {
			transform: none !important;
		}

		.ld-wrap .ld-win-art,
		.ld-wrap .ld-win-stars span {
			opacity: 1 !important;
			transform: none !important;
		}
	}
</style>
