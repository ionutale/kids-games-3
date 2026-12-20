<script lang="ts">
	/**
	 * Blend sounds — Bunny's sound smoothie.
	 * A sunny juice-bar kitchen with Bunny chef, a cheerful blender, two
	 * sound-part fruit cups (onset + rime) and picture-label cards on a wooden
	 * tray. Tapping the picture that blends into the word sends the two cups
	 * flying into the blender: the purée turns green, the blender spins, the
	 * blended word + picture pops out, six sparks burst, Bunny hops and the
	 * localized Yes! shows during the 1040 ms honey-pip hold before the pip
	 * fills and the round advances (or wins). A wrong picture wobbles coral,
	 * shows Try again! and locks the cards for 900 ms (no fail state, misses
	 * counted). Hints appear after 20 s idle or with ? Help: stage 1 describes
	 * the cups and blender, stage 2 gently rings the right picture card.
	 * Reduced motion keeps holds and results, drops the ambient loops, the
	 * spark burst and the confetti canvas.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_BLEND_LEVEL,
		BLEND_ROUNDS,
		getBlendLevel,
		pickRounds,
		type BlendEntry,
		type BlendLocale,
		type BlendRound
	} from '#lib/blend-sounds.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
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

	let rounds = $state<BlendRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let pickedWord = $state<string | null>(null);
	let wrongWord = $state<string | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduceMotion = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getBlendLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const solved = $derived(feedback === 'correct');
	const stageFeedback = $derived(feedback ?? '');
	const look = $derived(stage === 1 && feedback === null && !won && current !== null);
	const hintsVisible = $derived(stage >= 1 && !won && feedback !== 'wrong' && current !== null);
	const hintWord = $derived(
		stage === 2 && feedback === null && !won && current !== null ? current.answer.word : null
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/blend-sounds', { locale }));
	const nextHref = $derived(localizeHref(`/play/blend-sounds/${levelNumber + 1}`, { locale }));

	onMount(() => {
		const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduceMotion = mq.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduceMotion = event.matches;
		};
		mq.addEventListener('change', onChange);
		return () => mq.removeEventListener('change', onChange);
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
		pickedWord = null;
		wrongWord = null;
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
		rounds = pickRounds(config, locale as BlendLocale);
		roundIndex = 0;
		pips = Array.from({ length: BLEND_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: BLEND_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['blend-sounds'].cleared, levelNumber);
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

	function answer(entry: BlendEntry): void {
		if (won || rounds === null || current === null || busy) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (entry.word === current.answer.word) {
			wrongWord = null;
			pickedWord = entry.word;
			feedback = 'correct';
			playSfx('correct');
			const lastRound = roundAtAnswer + 1 >= snapshot.length;
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, i) => (i === roundAtAnswer ? true : done));
				resetMarks();
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'blend-sounds', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtAnswer + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			pickedWord = null;
			wrongWord = entry.word;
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

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.blend_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="bs-prompt">…</p>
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
			{#if current && rounds}
				<div class="bs-wrap">
					<p class="bs-prompt">{m.blend_prompt()}</p>
					<p class="bs-help-line">{m.blend_smoothie_hint()}</p>
					<div class="bl-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="bl-pip" class:full={done}></span>
						{/each}
					</div>

					{#key roundIndex}
						<div
							class="bl-stage ss-stage"
							class:good={solved}
							class:wrong={feedback === 'wrong'}
							data-phase={solved ? 'done' : 'answer'}
							data-board={roundIndex + 1}
							data-answer={current.answer.word}
							data-feedback={stageFeedback}
							data-blended={solved ? 'true' : 'false'}
						>
							<span class="ss-wall" aria-hidden="true">
								<span class="ss-window">
									<i class="ss-window-sun"></i><i class="ss-window-cloud"></i>
								</span>
								<span class="ss-shelf"><i></i><i></i><i></i></span>
								<span class="ss-counter"></span>
							</span>
							<div class="ss-topline">
								<span class="ss-bunny" class:hop={solved} aria-hidden="true">
									<span class="ss-bunny-art"><BunnyFace emotion="happy" i={roundIndex} /></span>
									<span class="ss-chef-hat"></span>
									<span class="ss-apron"></span>
								</span>
								<p
									class="bl-helper ss-helper"
									class:good={solved}
									class:retry={feedback === 'wrong'}
								>
									{#if solved}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{:else}{m.blend_smoothie_hint()}{/if}
								</p>
							</div>
							<div class="ss-bar">
								<div class="ss-cups" class:blending={solved} class:look>
									<div class="ss-cup onset" class:blend={solved}>
										<span class="ss-cup-straw" aria-hidden="true"></span>
										<span class="ss-cup-sip" aria-hidden="true"></span>
										<span class="ss-sound">/{current.onset}/</span>
									</div>
									<div class="ss-cup rime" class:blend={solved}>
										<span class="ss-cup-straw" aria-hidden="true"></span>
										<span class="ss-cup-sip" aria-hidden="true"></span>
										<span class="ss-sound">/{current.rime}/</span>
									</div>
								</div>
								<span class="ss-plus" class:fade={solved} aria-hidden="true">+</span>
								<div class="ss-blender" class:blending={solved} aria-hidden="true">
									<span class="ss-blender-lid"></span>
									<span class="ss-blender-jar">
										<span class="ss-juice" class:green={solved}></span>
										<span class="ss-swirl"></span>
									</span>
									<span class="ss-blender-handle"></span>
									<span class="ss-blender-base"><i class="ss-blender-btn"></i></span>
								</div>
								<span class="ss-pour" aria-hidden="true">→</span>
								<div class="ss-out">
									{#if solved}
										<div
											class="ss-blended bl-blended"
											data-blended="true"
											data-word={current.answer.word}
										>
											<span class="ss-blended-pic">{current.answer.picture}</span>
											<span class="ss-blended-word">{current.answer.word}</span>
										</div>
										<span class="ss-burst bl-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="bl-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{:else}
										<span class="ss-out-empty" aria-hidden="true">?</span>
									{/if}
								</div>
							</div>
							<div class="ss-tray">
								<span class="ss-tray-dots" aria-hidden="true"><i></i><i></i><i></i></span>
								<div class="ss-options bl-options" role="group" aria-label={m.blend_prompt()}>
									{#each current.options as option (option.word)}
										<button
											class="bl-option ss-option"
											class:good={solved && pickedWord === option.word}
											class:wrong={feedback === 'wrong' && wrongWord === option.word}
											class:hint={hintWord === option.word}
											type="button"
											data-option={option.word}
											disabled={busy}
											aria-label={option.word}
											onclick={() => answer(option)}
										>
											<span class="bl-option-pic">{option.picture}</span>
											<span class="bl-option-word">{option.word}</span>
										</button>
									{/each}
								</div>
							</div>
						</div>
					{/key}

					<p
						class="feedback bs-feedback"
						class:good={solved}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if solved}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if hintsVisible}
						<div class="hint-box bs-hint">
							{#if stage === 1}
								{m.blend_smoothie_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="bs-prompt">…</p>
			{/if}
		{:else}
			{#if !reduceMotion}
				<Confetti />
			{/if}
			<div class="win">
				<div class="bl-win-art" aria-hidden="true">
					<span class="bl-win-fruit"><FruitArt fruit="apple" i={0} /></span>
					<span class="bl-win-fruit"><FruitArt fruit="watermelon" i={1} /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="bl-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_BLEND_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_BLEND_LEVEL}
						<a class="btn" href={nextHref}>{m.nextLevel()}</a>
					{/if}
					<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
					<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
				</div>
			</div>
		{/if}
	</div>
{/if}

<style>
	.bs-wrap {
		max-width: 38rem;
		margin: 0.25rem auto 0;
	}

	.bs-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.bs-help-line {
		margin: 0 auto 0.35rem;
		max-width: 30rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}

	.bl-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		margin: 0.25rem 0 0.7rem;
	}

	.bl-pip {
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: #fffaf0;
		border: 2px dashed #e0ac3e;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			transform 200ms ease;
	}

	.bl-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: inset 0 0 0 2px #fff3c9;
		transform: scale(1.08);
	}

	.bs-feedback {
		margin: 0.55rem 0 0.1rem;
		min-height: 1.8rem;
		font-size: 1.35rem;
		color: transparent;
	}

	.bs-feedback.good {
		color: #3f8f42;
	}

	.bs-feedback.retry {
		color: #d9534f;
	}

	.bs-hint {
		margin-top: 0.85rem;
	}

	/* ── Shared stage, helper, options, blended result, sparks ────────────── */
	.bl-stage {
		position: relative;
		overflow: clip;
		isolation: isolate;
		min-height: 28rem;
		display: flex;
		flex-direction: column;
		border-radius: 1.35rem;
		border: 2.5px solid #f0dfc8;
		box-shadow: inset 0 0.2rem 0 rgba(255, 255, 255, 0.45);
	}

	.ss-topline {
		position: relative;
		z-index: 5;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.6rem 0.8rem 0;
	}

	.bl-helper {
		flex: 1;
		min-width: 0;
		margin: 0;
		padding: 0.32rem 0.65rem;
		border-radius: 1rem;
		background: #fff7e6;
		border: 2px solid #f0d9b3;
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 700;
		line-height: 1.3;
		transition:
			background 140ms ease,
			border-color 140ms ease,
			color 140ms ease;
	}

	.bl-helper.good {
		background: #eef9ea;
		border-color: #a9dba4;
		color: #2d6b32;
	}

	.bl-helper.retry {
		background: #fdeceb;
		border-color: #f3aaa6;
		color: #b93a34;
	}

	.bl-options {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.6rem;
	}

	.bl-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.1rem;
		min-width: 5.4rem;
		min-height: 5.2rem;
		padding: 0.45rem 0.8rem 0.5rem;
		border-radius: 1.1rem;
		border: 2.5px solid #e6cfa8;
		background: #fffdf7;
		color: var(--ink);
		cursor: pointer;
		font: inherit;
		box-shadow: 0 0.3rem 0 rgba(122, 84, 52, 0.16);
		transition:
			transform 140ms ease,
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease,
			color 140ms ease;
	}

	.bl-option:disabled {
		cursor: default;
	}

	.bl-option-pic {
		font-size: 2.3rem;
		line-height: 1.1;
	}

	.bl-option-word {
		font-size: 1rem;
		font-weight: 800;
		letter-spacing: 0.01em;
		line-height: 1.2;
	}

	.bl-option.good {
		background: #dff5d8;
		border-color: #5fae62;
		color: #2d6b32;
		box-shadow: 0 0.3rem 0 rgba(63, 143, 66, 0.3);
	}

	.bl-option.wrong {
		background: #fde7e5;
		border-color: #e4574f;
		color: #b93a34;
		box-shadow: 0 0.3rem 0 rgba(228, 87, 79, 0.28);
		animation: bl-wobble 0.78s ease;
	}

	.bl-option.good .bl-option-pic {
		animation: bl-pic-pop 0.55s cubic-bezier(0.2, 1.5, 0.4, 1) both;
	}

	.bl-option.hint {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.35),
			0 0.28rem 0 rgba(122, 84, 52, 0.2);
		animation: bl-hint 1.1s ease-in-out infinite;
	}

	.bl-blended {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.25rem 0.7rem 0.25rem 0.45rem;
		border-radius: 1rem;
		background: #eaf9e4;
		border: 2.5px solid #5fae62;
		box-shadow: 0 0.3rem 0.7rem rgba(63, 143, 66, 0.28);
		white-space: nowrap;
		animation: bl-pop-rel 0.55s cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	.ss-blended .ss-blended-pic {
		font-size: 1.9rem;
		line-height: 1;
	}

	.ss-blended .ss-blended-word {
		font-size: 1rem;
		font-weight: 900;
		color: #2d6b32;
		line-height: 1.1;
	}

	.bl-burst {
		position: absolute;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.bl-spark {
		position: absolute;
		left: -0.24rem;
		top: -0.24rem;
		width: 0.48rem;
		height: 0.48rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 0.12rem #fff3c9;
		opacity: 0;
		animation: bl-spark 0.62s ease-out var(--delay, 0ms) forwards;
	}

	.bl-spark:nth-child(2n) {
		background: #e4574f;
		box-shadow: 0 0 0 0.12rem #ffe1df;
	}

	.bl-spark:nth-child(3n) {
		background: #5aa9e6;
		box-shadow: 0 0 0 0.12rem #dcefff;
	}

	/* ── Bunny's sound smoothie scene ─────────────────────────────────────── */
	.ss-stage {
		background: linear-gradient(180deg, #fff1d6 0%, #ffe6c2 55%, #f4d3a4 55%, #e6b983 100%);
		transition: box-shadow 160ms ease;
	}

	.ss-stage.good {
		box-shadow: inset 0 0 0 3px rgba(95, 174, 98, 0.5);
	}

	.ss-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.4);
	}

	.ss-wall {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.ss-window {
		position: absolute;
		top: 0.7rem;
		right: 0.9rem;
		width: 5.2rem;
		height: 3.5rem;
		border-radius: 0.8rem;
		background: linear-gradient(180deg, #bfe6ff, #e9f7ff);
		border: 0.28rem solid #fffdf7;
		box-shadow:
			0 0 0 2px #d9b98a,
			0 0.25rem 0.5rem rgba(122, 84, 52, 0.12);
		overflow: hidden;
	}

	.ss-window-sun {
		position: absolute;
		top: 0.35rem;
		right: 0.5rem;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff3b0, #ffc94d);
		animation: bl-pulse 3.8s ease-in-out infinite;
	}

	.ss-window-cloud {
		position: absolute;
		left: 0.4rem;
		bottom: 0.7rem;
		width: 1.9rem;
		height: 0.62rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0.5rem -0.25rem 0 -0.06rem #ffffff;
		animation: bl-drift 6s ease-in-out infinite alternate;
	}

	.ss-shelf {
		position: absolute;
		top: 4.5rem;
		left: 0.9rem;
		display: flex;
		align-items: flex-end;
		gap: 0.28rem;
		padding-bottom: 0.18rem;
		border-bottom: 0.22rem solid #c98f4d;
	}

	.ss-shelf i {
		display: block;
		width: 0.75rem;
		border-radius: 0.2rem 0.2rem 0 0;
		background: #f4a3a3;
		height: 1.25rem;
	}

	.ss-shelf i:nth-child(2) {
		background: #9b7ed9;
		height: 1rem;
	}

	.ss-shelf i:nth-child(3) {
		background: #6cc07a;
		height: 1.45rem;
	}

	.ss-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 5.4rem;
		background: repeating-linear-gradient(90deg, #e8bd8a 0 3rem, #dcae78 3rem 6rem);
		border-top: 4px solid #c98f4d;
		box-shadow: inset 0 0.3rem 0.6rem rgba(122, 84, 52, 0.12);
	}

	.ss-topline {
		padding-right: 6.4rem;
	}

	.ss-bunny {
		position: relative;
		flex: none;
		width: 3.4rem;
		height: 3.7rem;
		display: block;
	}

	.ss-bunny-art {
		display: block;
		width: 2.7rem;
		height: 2.7rem;
		margin: 0.9rem 0 0 0.35rem;
	}

	.ss-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-chef-hat {
		position: absolute;
		top: 0.05rem;
		left: 0.72rem;
		width: 1.95rem;
		height: 1.15rem;
		border-radius: 0.8rem 0.8rem 0.25rem 0.25rem;
		background: #ffffff;
		border: 2px solid #ead9bd;
		box-shadow:
			-0.3rem 0.3rem 0 -0.1rem #ffffff,
			0.3rem 0.3rem 0 -0.1rem #ffffff;
		z-index: 2;
	}

	.ss-apron {
		position: absolute;
		bottom: 0.05rem;
		left: 0.95rem;
		width: 1.45rem;
		height: 0.95rem;
		border-radius: 0.2rem 0.2rem 0.5rem 0.5rem;
		background: #fff7ec;
		border: 2px solid #e4574f;
	}

	.ss-bunny.hop {
		animation: bl-hop 0.55s ease;
	}

	.ss-bar {
		position: relative;
		z-index: 3;
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.32rem;
		padding: 0.6rem 0.4rem 0.4rem;
	}

	.ss-cups {
		display: flex;
		align-items: center;
		gap: 0.3rem;
	}

	.ss-cup {
		position: relative;
		width: 3.5rem;
		height: 4.5rem;
		display: grid;
		place-items: center;
		border-radius: 0.55rem 0.55rem 1.25rem 1.25rem;
		border: 2.5px solid #d9a85c;
		background: linear-gradient(180deg, #fff3d4, #ffd98f);
		box-shadow: 0 0.28rem 0 rgba(122, 84, 52, 0.18);
		transition:
			transform 0.44s cubic-bezier(0.5, -0.1, 0.7, 1),
			opacity 0.32s ease 0.1s,
			box-shadow 0.16s ease;
	}

	.ss-cup.rime {
		background: linear-gradient(180deg, #ffe6e6, #ffb3b3);
		border-color: #e08a8a;
	}

	.ss-cups.look .ss-cup {
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.45),
			0 0.28rem 0 rgba(122, 84, 52, 0.18);
		animation: bl-pulse 1.5s ease-in-out infinite;
	}

	.ss-cup-sip {
		position: absolute;
		left: 0.3rem;
		right: 0.3rem;
		bottom: 0.28rem;
		height: 0.55rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.55);
	}

	.ss-cup-straw {
		position: absolute;
		top: -0.62rem;
		right: 0.55rem;
		width: 0.3rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #5aa9e6;
		transform: rotate(16deg);
	}

	.ss-cup.rime .ss-cup-straw {
		background: #e4574f;
	}

	.ss-sound {
		position: relative;
		z-index: 1;
		font-size: 1.38rem;
		font-weight: 900;
		color: #4a342e;
		line-height: 1;
		text-shadow: 0 0.1rem 0 rgba(255, 255, 255, 0.7);
	}

	.ss-cups.blending .ss-cup.onset {
		transform: translate(6.7rem, 0.9rem) scale(0.5) rotate(20deg);
		opacity: 0;
	}

	.ss-cups.blending .ss-cup.rime {
		transform: translate(4.9rem, -0.2rem) scale(0.5) rotate(-16deg);
		opacity: 0;
	}

	.ss-plus {
		font-size: 1.35rem;
		font-weight: 900;
		color: #b9793d;
		width: 0.9rem;
		text-align: center;
		line-height: 1;
		transition: opacity 120ms ease;
	}

	.ss-plus.fade {
		opacity: 0;
	}

	.ss-blender {
		position: relative;
		z-index: 4;
		flex: none;
		width: 4.6rem;
		height: 7.3rem;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.ss-blender-lid {
		width: 3.5rem;
		height: 0.68rem;
		border-radius: 0.5rem 0.5rem 0.2rem 0.2rem;
		background: #4a342e;
		z-index: 2;
	}

	.ss-blender-jar {
		position: relative;
		width: 3.3rem;
		height: 4.2rem;
		border-radius: 0.55rem 0.55rem 1rem 1rem;
		border: 2.5px solid #8fb6c8;
		background: rgba(226, 243, 252, 0.8);
		overflow: hidden;
	}

	.ss-juice {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 52%;
		background: linear-gradient(180deg, #ffd36b, #ffb84d);
		transition:
			background 300ms ease,
			height 300ms ease;
	}

	.ss-juice.green {
		background: linear-gradient(180deg, #a6e08a, #5fae62);
		height: 80%;
	}

	.ss-swirl {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 2.3rem;
		height: 2.3rem;
		margin: -1.15rem 0 0 -1.15rem;
		border-radius: 50%;
		border: 3px dashed rgba(255, 255, 255, 0.9);
		opacity: 0;
	}

	.ss-blender.blending .ss-swirl {
		opacity: 1;
		animation: ss-swirl 0.55s linear infinite;
	}

	.ss-blender.blending .ss-blender-jar {
		animation: ss-shake 0.26s ease-in-out infinite;
	}

	.ss-blender-handle {
		position: absolute;
		right: 0.03rem;
		top: 1.55rem;
		width: 1.2rem;
		height: 1.9rem;
		border: 3px solid #8fb6c8;
		border-left: 0;
		border-radius: 0 0.8rem 0.8rem 0;
	}

	.ss-blender-base {
		width: 4rem;
		height: 2.2rem;
		margin-top: -0.15rem;
		border-radius: 0.5rem 0.5rem 1rem 1rem;
		background: linear-gradient(180deg, #e4574f, #c9443d);
		box-shadow: inset 0 -0.28rem 0 rgba(0, 0, 0, 0.14);
		display: grid;
		place-items: center;
	}

	.ss-blender-btn {
		display: block;
		width: 0.95rem;
		height: 0.95rem;
		border-radius: 50%;
		background: #ffe28a;
		border: 2px solid #fff7ec;
	}

	.ss-pour {
		font-size: 1.3rem;
		font-weight: 900;
		color: #b9793d;
		line-height: 1;
	}

	.ss-out {
		position: relative;
		width: 5rem;
		height: 5.4rem;
		display: grid;
		place-items: center;
	}

	.ss-out-empty {
		width: 3.5rem;
		height: 4.3rem;
		display: grid;
		place-items: center;
		border-radius: 0.55rem 0.55rem 1.25rem 1.25rem;
		border: 2.5px dashed #c9a36d;
		background: rgba(255, 253, 247, 0.5);
		color: #c9a36d;
		font-size: 1.7rem;
		font-weight: 900;
	}

	.ss-blended {
		position: relative;
		flex-direction: column;
		gap: 0;
		padding: 0.2rem 0.55rem 0.32rem;
		border-radius: 0.7rem 0.7rem 1.25rem 1.25rem;
		background: linear-gradient(180deg, #f3fcef, #cdeec2);
	}

	.ss-burst {
		z-index: 9;
	}

	.ss-tray {
		position: relative;
		z-index: 4;
		margin: 0.35rem 0.6rem 0.8rem;
		padding: 0.55rem 0.5rem 0.65rem;
		border-radius: 1.2rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(122, 84, 52, 0.08) 0 0.12rem,
				transparent 0.12rem 3.1rem
			),
			linear-gradient(180deg, #f6d6a6, #eec188);
		border: 3px solid #c98f4d;
		box-shadow:
			inset 0 0.3rem 0 rgba(255, 255, 255, 0.4),
			0 0.35rem 0 rgba(90, 55, 20, 0.18);
	}

	.ss-tray-dots {
		display: flex;
		justify-content: center;
		gap: 0.3rem;
		margin: 0 auto 0.35rem;
	}

	.ss-tray-dots i {
		display: block;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #b9793d;
		opacity: 0.65;
	}

	.ss-option {
		border-radius: 0.9rem;
		border-color: #d9b98a;
		box-shadow: 0 0.28rem 0 rgba(122, 84, 52, 0.2);
	}

	/* ── Done panel ───────────────────────────────────────────────────────── */
	.bl-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: linear-gradient(135deg, #fff4d8, #ffe9c8);
		border: 2px dashed #c9975a;
		box-shadow:
			0 0.28rem 0 #c9975a,
			0 0.5rem 0.7rem rgba(90, 55, 20, 0.16);
	}

	.bl-win-fruit {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.bl-win-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bl-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.45rem;
		line-height: 1;
	}

	.bl-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.bl-win-stars span:nth-child(3) {
		transform: rotate(-8deg);
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes bl-pop-rel {
		0% {
			transform: scale(0.45);
			opacity: 0;
		}
		45% {
			opacity: 1;
		}
		65% {
			transform: scale(1.12);
			opacity: 1;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes bl-pic-pop {
		0% {
			transform: scale(0.6) rotate(-8deg);
		}
		60% {
			transform: scale(1.22) rotate(4deg);
		}
		100% {
			transform: scale(1) rotate(0);
		}
	}

	@keyframes bl-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.28rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.2rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.14rem) rotate(1.5deg);
		}
	}

	@keyframes bl-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.5rem) scale(1.05);
		}
		65% {
			transform: translateY(0.06rem) scale(0.98);
		}
	}

	@keyframes bl-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.07);
		}
	}

	@keyframes bl-drift {
		0% {
			transform: translateX(-0.35rem);
		}
		100% {
			transform: translateX(0.45rem);
		}
	}

	@keyframes bl-spark {
		0% {
			transform: translate(0, 0) scale(0.6) rotate(0);
			opacity: 0;
		}
		25% {
			opacity: 1;
		}
		100% {
			transform: translate(var(--dx, 0), var(--dy, 0)) scale(0.35) rotate(var(--rot, 0deg));
			opacity: 0;
		}
	}

	@keyframes bl-hint {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-0.12rem) scale(1.035);
		}
	}

	@keyframes ss-swirl {
		from {
			transform: rotate(0deg) scale(0.85);
		}
		50% {
			transform: rotate(180deg) scale(1.05);
		}
		to {
			transform: rotate(360deg) scale(0.85);
		}
	}

	@keyframes ss-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.12rem) rotate(-2deg);
		}
		75% {
			transform: translateX(0.12rem) rotate(2deg);
		}
	}

	/* ── Mobile ───────────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.bs-prompt {
			font-size: 1.55rem;
		}
		.bs-help-line {
			font-size: 0.86rem;
		}
		.bs-feedback {
			font-size: 1.2rem;
			min-height: 1.7rem;
		}
		.bl-stage {
			min-height: 25.5rem;
		}
		.bl-helper {
			font-size: 0.74rem;
			padding: 0.28rem 0.55rem;
		}
		.bl-option {
			min-width: 5rem;
			min-height: 4.9rem;
			padding: 0.4rem 0.62rem 0.45rem;
		}
		.bl-option-pic {
			font-size: 2.05rem;
		}
		.bl-option-word {
			font-size: 0.92rem;
		}
		.ss-topline {
			padding: 0.5rem 4.9rem 0 0.55rem;
		}
		.ss-window {
			top: 0.5rem;
			right: 0.55rem;
			width: 4rem;
			height: 2.7rem;
			border-width: 0.22rem;
		}
		.ss-shelf {
			top: 3.5rem;
			left: 0.6rem;
		}
		.ss-bunny {
			width: 2.8rem;
			height: 3.15rem;
		}
		.ss-bunny-art {
			width: 2.25rem;
			height: 2.25rem;
			margin: 0.8rem 0 0 0.28rem;
		}
		.ss-chef-hat {
			left: 0.6rem;
			width: 1.65rem;
			height: 1rem;
		}
		.ss-apron {
			left: 0.78rem;
			width: 1.2rem;
			height: 0.8rem;
		}
		.ss-bar {
			gap: 0.2rem;
			padding: 0.45rem 0.25rem 0.3rem;
		}
		.ss-cups {
			gap: 0.22rem;
		}
		.ss-cup {
			width: 2.9rem;
			height: 3.9rem;
		}
		.ss-sound {
			font-size: 1.15rem;
		}
		.ss-cups.blending .ss-cup.onset {
			transform: translate(5.6rem, 0.8rem) scale(0.5) rotate(20deg);
		}
		.ss-cups.blending .ss-cup.rime {
			transform: translate(4.1rem, -0.2rem) scale(0.5) rotate(-16deg);
		}
		.ss-blender {
			width: 4rem;
			height: 6.4rem;
		}
		.ss-blender-lid {
			width: 3rem;
		}
		.ss-blender-jar {
			width: 2.9rem;
			height: 3.7rem;
		}
		.ss-blender-handle {
			right: -0.12rem;
			top: 1.35rem;
			width: 1rem;
			height: 1.7rem;
		}
		.ss-blender-base {
			width: 3.4rem;
			height: 1.95rem;
		}
		.ss-pour {
			font-size: 1rem;
		}
		.ss-out {
			width: 4.3rem;
			height: 4.8rem;
		}
		.ss-out-empty {
			width: 2.9rem;
			height: 3.8rem;
			font-size: 1.4rem;
		}
		.ss-blended {
			padding: 0.16rem 0.4rem 0.26rem;
		}
		.ss-blended .ss-blended-pic {
			font-size: 1.55rem;
		}
		.ss-blended .ss-blended-word {
			font-size: 0.9rem;
		}
		.ss-tray {
			margin: 0.3rem 0.45rem 0.7rem;
			padding: 0.45rem 0.35rem 0.55rem;
		}
		.ss-options {
			gap: 0.42rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.bl-pip,
		.bl-option,
		.bl-helper,
		.ss-stage,
		.ss-cup,
		.ss-juice,
		.ss-plus {
			transition: none;
		}
		.ss-window-sun,
		.ss-window-cloud,
		.ss-bunny.hop,
		.ss-cups.look .ss-cup,
		.ss-swirl,
		.ss-blender-jar,
		.bl-option.wrong,
		.bl-option.good .bl-option-pic,
		.bl-option.hint,
		.bl-blended,
		.bl-spark {
			animation: none !important;
		}
		.bl-burst {
			display: none !important;
		}
	}
</style>
