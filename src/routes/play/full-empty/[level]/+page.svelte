<script lang="ts">
	/**
	 * Full or empty — Picnic answer cards.
	 * A sunny gingham picnic blanket with sky, sun, clouds, hills, grass, a hamper,
	 * flowers, butterflies and Bunny as guest. The round's container
	 * (BatchSceneArt game="full-empty") sits on a wooden board and two answer cards on
	 * the cloth read Full / Empty in the round's option order. A right answer rings
	 * honey and green, pops a check, sends 6 sparks, hops Bunny and holds the
	 * localized "Yes!" for 1040 ms while the pip waits empty, then fills and advances.
	 * A wrong answer turns coral, wobbles, shows the localized "Try again!" and locks
	 * the cards for 900 ms (misses counted, no fail state). Hints arrive after 20 s
	 * idle or "? Help": stage 1 explains full/empty, stage 2 highlights the answer.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_FULL_EMPTY_LEVEL,
		FULL_EMPTY_ROUNDS,
		getFullEmptyLevel,
		pickRounds,
		type FullEmptyId,
		type FullEmptyRound
	} from '#lib/full-empty.js';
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

	let rounds = $state<FullEmptyRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: FULL_EMPTY_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<FullEmptyId | null>(null);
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
	const config = $derived(getFullEmptyLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/full-empty', { locale }));
	const nextHref = $derived(localizeHref(`/play/full-empty/${levelNumber + 1}`, { locale }));

	function labelFor(value: FullEmptyId): string {
		return value === 'full' ? m.fullempty_full() : m.fullempty_empty();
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
		pips = Array.from({ length: FULL_EMPTY_ROUNDS }, () => false);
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
		pips = Array.from({ length: FULL_EMPTY_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongValue = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['full-empty'].cleared, levelNumber);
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

	function answer(value: FullEmptyId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const roundAt = roundIndex;
		const last = roundAt + 1 >= rounds.length;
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
				wrongValue = null;
				if (last) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'full-empty', levelNumber);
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
	<span class="pk-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="pk-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.fullempty_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="pk-prompt">…</p>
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
	<div class="card pk-game">
		<div class="game-top">
			<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
			<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
		</div>

		{#if won && current}
			{#key roundIndex}
				<div
					class="pk-stage pk-done"
					class:reduced
					data-phase="done"
					data-board={roundIndex + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.options.indexOf(current.answer)}
					data-options={current.options.join(',')}
					data-feedback="correct"
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					<Confetti />
					<div class="win pk-win">
						<div class="pk-win-art" aria-hidden="true">
							<span class="pk-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="pk-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="pk-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_FULL_EMPTY_LEVEL}
							<p class="pk-finish">{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_FULL_EMPTY_LEVEL}
								<a class="btn" href={nextHref}>{m.nextLevel()}</a>
							{/if}
							<button class="btn secondary" type="button" onclick={startLevel}>
								{m.replay()}
							</button>
							<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
						</div>
					</div>
				</div>
			{/key}
		{:else if current}
			<p class="pk-prompt">{m.fullempty_prompt()}</p>
			<p class="pk-helper">{m.fullempty_picnic_hint()}</p>
			<div class="pips pk-pips" aria-hidden="true">
				{#each pips as done, index (index)}
					<span
						class="pip pk-pip"
						class:full={done}
						data-pip={index}
						data-full={done ? 'true' : 'false'}
					></span>
				{/each}
			</div>

			{#key roundIndex}
				<div
					class="pk-stage"
					class:good={correct}
					class:wrong={wrongActive}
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
					<div class="pk-scene" aria-hidden="true">
						<span class="pk-sun"></span>
						<span class="pk-cloud pk-cloud-1"></span>
						<span class="pk-cloud pk-cloud-2"></span>
						<span class="pk-grass"></span>
						<span class="pk-hill pk-hill-1"></span>
						<span class="pk-hill pk-hill-2"></span>
						<span class="pk-butterfly pk-butterfly-1"></span>
						<span class="pk-butterfly pk-butterfly-2"></span>
					</div>

					<div class="pk-bunny" class:hop={correct} aria-hidden="true">
						<BunnyFace emotion="happy" i={roundIndex} />
					</div>

					<div class="pk-hamper" aria-hidden="true">
						<span class="pk-hamper-handle"></span>
						<span class="pk-hamper-cloth"></span>
						<span class="pk-hamper-body"></span>
					</div>

					<div class="pk-blanket">
						<div class="pk-board">
							<div class="pk-scene-art" aria-hidden="true">
								<BatchSceneArt game="full-empty" scene={current.scene} />
							</div>
						</div>

						<div class="pk-options" role="group" aria-label={m.fullempty_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								<button
									type="button"
									class="pk-option"
									class:good={chosen}
									class:wrong={wrongActive && option === wrongValue}
									class:hint={stage === 2 && option === current.answer && feedback === null}
									data-option={option}
									data-value={option}
									data-index={index}
									data-answer={option === current.answer}
									aria-label={labelFor(option)}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="pk-card-dot" class:filled={option === 'full'} aria-hidden="true"
									></span>
									<span class="pk-card-label">{labelFor(option)}</span>
									{#if chosen}
										<span class="pk-check" aria-hidden="true">✓</span>
										{@render sparks()}
									{/if}
								</button>
							{/each}
						</div>
					</div>

					<span class="pk-flower pk-flower-1" aria-hidden="true"></span>
					<span class="pk-flower pk-flower-2" aria-hidden="true"></span>
					<span class="pk-flower pk-flower-3" aria-hidden="true"></span>
				</div>
			{/key}

			<p
				class="feedback pk-feedback"
				class:good={correct}
				class:retry={wrongActive}
				data-feedback={feedback ?? ''}
				aria-live="polite"
			>
				{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
			</p>

			{#if hintsVisible}
				<div class="hint-box pk-hint">
					{#if stage === 1}
						{m.fullempty_picnic_help()}
					{:else}
						{m.shapes_hint_this()}
					{/if}
				</div>
			{/if}
		{:else}
			<p class="pk-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.pk-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.pk-helper {
		margin: 0.4rem auto 0.1rem;
		max-width: 36rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: rgb(255, 247, 230);
		border: 1.5px solid rgb(240, 220, 184);
		color: rgb(122, 74, 18);
		font-size: 0.86rem;
		font-weight: 700;
		text-align: center;
		line-height: 135%;
		box-sizing: border-box;
	}

	.pk-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		margin: 0.45rem 0 0.55rem;
	}

	.pk-pip {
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

	.pk-pip.full {
		background: rgb(245, 166, 35);
		border-color: #d28c17;
		transform: scale(1.1);
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.22),
			inset 0 2px 0 rgba(255, 255, 255, 0.45);
	}

	.pk-feedback {
		margin: 0.55rem 0 0.1rem;
		min-height: 2rem;
		font-size: 1.4rem;
	}

	.pk-feedback.good {
		color: rgb(63, 143, 66);
	}

	.pk-feedback.retry {
		color: rgb(228, 87, 79);
	}

	.pk-hint {
		margin-top: 0.85rem;
	}

	/* ── Stage ───────────────────────────────────────────────────────────── */
	.pk-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
		background: linear-gradient(180deg, #b9e0fb 0%, #dff1ff 22%, #d4ecff 38%, #c6e6fb 100%);
		padding: 0.4rem 0.55rem 0.7rem;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.pk-stage.good {
		border-color: rgb(111, 191, 115);
		box-shadow:
			0 0 0 4px rgb(111, 191, 115),
			0 0 0 9px rgba(245, 166, 35, 0.32),
			0 0.8rem 1.4rem rgba(110, 75, 35, 0.25);
	}

	.pk-stage.wrong {
		border-color: rgb(228, 87, 79);
		box-shadow:
			0 0 0 4px rgb(228, 87, 79),
			0 0.8rem 1.4rem rgba(140, 40, 35, 0.25);
	}

	.pk-stage.pk-done {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
		border-color: #e6d3b4;
		box-shadow: none;
	}

	/* ── Picnic scene ────────────────────────────────────────────────────── */
	.pk-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.pk-sun {
		position: absolute;
		top: 0.65rem;
		right: 26%;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: pk-sun-pulse 3.6s ease-in-out infinite;
	}

	.pk-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.3rem 0.35rem 0 -0.2rem #ffffff,
			-1.1rem 0.35rem 0 -0.3rem #ffffff;
		animation: pk-cloud-drift 11s ease-in-out infinite alternate;
	}

	.pk-cloud-1 {
		top: 1.15rem;
		left: 22%;
	}

	.pk-cloud-2 {
		top: 2.4rem;
		left: 44%;
		width: 3rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.pk-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.1rem;
		bottom: 0;
		background: linear-gradient(#8fc46e, #79b25a);
	}

	.pk-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.pk-hill-1 {
		top: 2.5rem;
		left: -8%;
		width: 62%;
		height: 3.9rem;
		background: #b4dd8c;
	}

	.pk-hill-2 {
		top: 2.1rem;
		right: -10%;
		width: 68%;
		height: 4.3rem;
		background: #9fd175;
	}

	.pk-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: pk-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.pk-butterfly-1 {
		top: 1.5rem;
		left: 34%;
	}

	.pk-butterfly-2 {
		top: 2.7rem;
		left: 56%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.pk-butterfly::before,
	.pk-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.pk-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.pk-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.pk-flower {
		position: absolute;
		z-index: 4;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.48rem 0 0 -0.14rem #ffffff,
			-0.48rem 0 0 -0.14rem #ffffff,
			0 0.48rem 0 -0.14rem #ffffff,
			0 -0.48rem 0 -0.14rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}

	.pk-flower-1 {
		left: 0.6rem;
		bottom: 0.5rem;
	}

	.pk-flower-2 {
		right: 0.7rem;
		bottom: 0.55rem;
	}

	.pk-flower-3 {
		top: 5.15rem;
		right: 31%;
	}

	.pk-bunny {
		position: absolute;
		z-index: 3;
		top: 1.05rem;
		left: 1.35rem;
		width: 4.6rem;
		height: 4.6rem;
	}

	.pk-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pk-bunny.hop {
		animation: pk-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pk-hamper {
		position: absolute;
		top: 1.7rem;
		right: 1.4rem;
		width: 5rem;
		height: 4.3rem;
		z-index: 3;
		pointer-events: none;
	}

	.pk-hamper-handle {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2.6rem;
		height: 2.3rem;
		transform: translateX(-50%);
		border: 0.32rem solid #c58a4d;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}

	.pk-hamper-cloth {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: 1.3rem;
		height: 0.85rem;
		border-radius: 0.5rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.5rem, #fff7ec 0.5rem 1rem);
		box-shadow: 0 0.15rem 0.25rem rgba(80, 45, 15, 0.2);
		z-index: 2;
	}

	.pk-hamper-body {
		position: absolute;
		left: 0.15rem;
		right: 0.15rem;
		top: 1.85rem;
		bottom: 0;
		border-radius: 0.4rem 0.4rem 0.85rem 0.85rem;
		background: repeating-linear-gradient(0deg, #cf9552 0 0.44rem, #ad7236 0.44rem 0.62rem);
		box-shadow: 0 0.25rem 0.5rem rgba(80, 45, 15, 0.25);
	}

	.pk-blanket {
		position: relative;
		z-index: 2;
		margin: 6.6rem 0.9rem 0;
		padding: 0.55rem 0.55rem 0.6rem;
		border-radius: 1.1rem;
		border: 2px solid #f3dcc2;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(228, 87, 79, 0.22) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			repeating-linear-gradient(
				90deg,
				rgba(228, 87, 79, 0.22) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			#fff7e6;
		box-shadow: 0 0.35rem 0.8rem rgba(80, 50, 20, 0.16);
	}

	.pk-board {
		position: relative;
		max-width: 19rem;
		margin: 0 auto;
		padding: 0.42rem 0.9rem;
		border-radius: 1.25rem;
		background: linear-gradient(180deg, #d9a363, #b97c42);
		box-shadow:
			0 0.34rem 0 #8f5b28,
			inset 0 0.16rem 0 rgba(255, 238, 210, 0.45);
		display: grid;
		place-items: center;
	}

	.pk-scene-art {
		display: grid;
		place-items: center;
		width: 8.8rem;
		height: 8.8rem;
		overflow: hidden;
	}

	.pk-scene-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.pk-options {
		position: relative;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem;
		width: 100%;
		min-width: 0;
		max-width: 26rem;
		margin: 0.7rem auto 0;
	}

	.pk-option {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		min-width: 0;
		min-height: 3.7rem;
		padding: 0.55rem 0.65rem;
		border-radius: 1.1rem;
		border: 3px solid #ecd9bd;
		background: #fffdf7;
		box-shadow:
			0 0.25rem 0 #e3cba6,
			0 0.35rem 0.6rem rgba(90, 55, 20, 0.15);
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		font-size: 1.35rem;
		line-height: 1.1;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
	}

	.pk-option:disabled {
		cursor: default;
	}

	.pk-option:focus-visible {
		outline: 3px solid rgb(245, 166, 35);
		outline-offset: 3px;
	}

	@media (hover: hover) {
		.pk-option:hover:not(:disabled) {
			transform: translateY(-3px);
			border-color: rgb(245, 166, 35);
			box-shadow:
				0 0.4rem 0 #e3cba6,
				0 0.55rem 0.8rem rgba(90, 55, 20, 0.2),
				0 0 0 4px rgba(245, 166, 35, 0.28);
		}
	}

	.pk-option.hint:not(.good):not(.wrong) {
		border-color: rgb(245, 166, 35);
		box-shadow:
			0 0 0 4px rgb(245, 166, 35),
			0 0.3rem 0 #d39a2d,
			0 0.55rem 0.85rem rgba(150, 100, 20, 0.28);
		animation: pk-hint-pulse 1.2s ease-in-out infinite;
	}

	.pk-option.good {
		z-index: 6;
		border-color: rgb(245, 166, 35);
		box-shadow:
			0 0 0 4px rgb(245, 166, 35),
			0 0 0 8px rgba(245, 166, 35, 0.3),
			0 0.4rem 0 #d39a2d,
			0 0.65rem 0.95rem rgba(140, 90, 20, 0.24);
		animation: pk-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pk-option.wrong {
		z-index: 6;
		border-color: rgb(228, 87, 79);
		box-shadow:
			0 0 0 4px rgb(228, 87, 79),
			0 0 0 8px rgba(228, 87, 79, 0.24),
			0 0.4rem 0 #b3403a;
		animation: pk-wobble 420ms ease-in-out 1;
	}

	.pk-card-dot {
		flex: none;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		border: 3px solid #d9a35f;
		background: transparent;
	}

	.pk-card-dot.filled {
		border-color: #d98a1f;
		background: radial-gradient(circle at 35% 30%, #ffe08a, #f5a623 62%, #d98a1f);
		box-shadow: inset 0 -0.1rem 0 rgba(140, 90, 20, 0.25);
	}

	.pk-card-label {
		min-width: 0;
	}

	.pk-check {
		position: absolute;
		top: -0.6rem;
		right: -0.45rem;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 1.65rem;
		height: 1.65rem;
		border-radius: 50%;
		background: rgb(63, 143, 66);
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 1rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.18rem 0.35rem rgba(40, 90, 40, 0.3);
		animation: pk-check-pop 360ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	/* ── Sparks ──────────────────────────────────────────────────────────── */
	.pk-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 7;
		pointer-events: none;
	}

	.pk-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: pk-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.pk-spark:nth-child(2n) {
		background: #ffd166;
	}

	.pk-spark:nth-child(3n) {
		background: #fff3c4;
	}

	/* ── Win card ────────────────────────────────────────────────────────── */
	.pk-win {
		position: relative;
		z-index: 3;
		padding: 1rem 0.7rem 1.2rem;
	}

	.pk-win-art {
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

	.pk-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.pk-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pk-win-stars {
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

	.pk-win-stars span {
		display: block;
		animation: pk-star-pop 520ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	.pk-win-stars span:nth-child(2) {
		animation-delay: 120ms;
	}

	.pk-win-stars span:nth-child(3) {
		animation-delay: 240ms;
	}

	.pk-win h2 {
		margin: 0 0 0.3rem;
	}

	.pk-finish {
		margin: 0 0 0.55rem;
		font-weight: 700;
		color: var(--ink-soft);
	}

	/* ── Keyframes ───────────────────────────────────────────────────────── */
	@keyframes pk-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.55rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.03);
		}
	}

	@keyframes pk-wobble {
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
			transform: translateX(0.18rem) rotate(1.5deg);
		}
	}

	@keyframes pk-hint-pulse {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-0.2rem) scale(1.015);
		}
	}

	@keyframes pk-check-pop {
		0% {
			transform: scale(0.2) rotate(-18deg);
		}
		70% {
			transform: scale(1.15) rotate(6deg);
		}
		100% {
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes pk-spark-fly {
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

	@keyframes pk-bunny-hop {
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

	@keyframes pk-sun-pulse {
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

	@keyframes pk-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes pk-butterfly-flutter {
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

	@keyframes pk-star-pop {
		0% {
			opacity: 0;
			transform: scale(0.3) translateY(0.6rem);
		}
		70% {
			opacity: 1;
			transform: scale(1.15) translateY(-0.1rem);
		}
		100% {
			opacity: 1;
			transform: scale(1) translateY(0);
		}
	}

	/* ── Mobile ──────────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.pk-prompt {
			font-size: 1.6rem;
		}

		.pk-helper {
			font-size: 0.82rem;
		}

		.pk-feedback {
			font-size: 1.25rem;
		}

		.pk-stage {
			border-radius: 1.15rem;
			padding: 0.3rem 0.45rem 0.6rem;
		}

		.pk-bunny {
			top: 0.9rem;
			left: 0.55rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.pk-hamper {
			top: 1.45rem;
			right: 0.7rem;
			width: 4.1rem;
			height: 3.5rem;
		}

		.pk-hamper-handle {
			width: 2.1rem;
			height: 1.9rem;
			border-width: 0.26rem;
		}

		.pk-hamper-cloth {
			top: 1.05rem;
			height: 0.7rem;
		}

		.pk-hamper-body {
			top: 1.5rem;
		}

		.pk-sun {
			top: 0.65rem;
			right: 26%;
			width: 2.4rem;
			height: 2.4rem;
		}

		.pk-cloud-1 {
			top: 1rem;
			left: 23%;
			width: 3.1rem;
			height: 0.9rem;
		}

		.pk-cloud-2 {
			top: 2.1rem;
			left: 43%;
			width: 2.3rem;
			height: 0.7rem;
		}

		.pk-butterfly-1 {
			top: 1.5rem;
			left: 43%;
		}

		.pk-butterfly-2 {
			top: 2.5rem;
			left: 62%;
		}

		.pk-grass {
			top: 4.3rem;
		}

		.pk-hill-1 {
			top: 2.3rem;
			height: 3.1rem;
		}

		.pk-hill-2 {
			top: 2rem;
			height: 3.4rem;
		}

		.pk-blanket {
			margin: 5.35rem 0.3rem 0;
			padding: 0.35rem 0.3rem 0.4rem;
			border-radius: 0.95rem;
		}

		.pk-board {
			padding: 0.3rem 0.55rem;
			border-radius: 1rem;
		}

		.pk-scene-art {
			width: 7rem;
			height: 7rem;
		}

		.pk-options {
			gap: 0.5rem;
			margin-top: 0.55rem;
		}

		.pk-option {
			min-height: 3.4rem;
			padding: 0.45rem 0.4rem;
			gap: 0.35rem;
			border-radius: 0.9rem;
			font-size: 1.15rem;
		}

		.pk-card-dot {
			width: 0.95rem;
			height: 0.95rem;
			border-width: 2.5px;
		}

		.pk-check {
			width: 1.4rem;
			height: 1.4rem;
			font-size: 0.85rem;
			top: -0.5rem;
			right: -0.35rem;
		}

		.pk-flower-3 {
			top: 4.65rem;
			right: 34%;
		}

		.pk-flower {
			width: 0.7rem;
			height: 0.7rem;
			box-shadow:
				0.36rem 0 0 -0.11rem #ffffff,
				-0.36rem 0 0 -0.11rem #ffffff,
				0 0.36rem 0 -0.11rem #ffffff,
				0 -0.36rem 0 -0.11rem #ffffff;
		}

		.pk-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}
	}

	/* ── Reduced motion ──────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.pk-game :global(.idle-bob),
		.pk-game :global(.idle-sway),
		.pk-game :global(.batch-scene-art),
		.pk-game :global(.batch-scene-art *) {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.pk-game *,
		.pk-game *::before,
		.pk-game *::after {
			animation: none !important;
			transition-duration: 0s !important;
			transition-delay: 0s !important;
			scroll-behavior: auto !important;
		}

		.pk-burst {
			display: none !important;
		}

		.pk-sun,
		.pk-cloud,
		.pk-butterfly,
		.pk-bunny.hop,
		.pk-option.good,
		.pk-option.wrong,
		.pk-option.hint,
		.pk-win-cue :global(svg),
		.pk-win-stars span,
		.pk-check {
			animation: none !important;
		}

		.pk-option.good,
		.pk-option.wrong,
		.pk-option.hint,
		.pk-bunny.hop,
		.pk-check,
		.pk-win-art,
		.pk-win-stars span {
			transform: none !important;
		}
	}
</style>
