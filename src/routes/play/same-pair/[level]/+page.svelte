<script lang="ts">
	/**
	 * Same or not — Mirror frames.
	 * A sunny room wall with two ornate wooden picture frames side by side and
	 * the shared bunny. Each frame holds a picture rendered with the real art
	 * for the round kind (fruit, shape, color or feeling). Tap Same or
	 * Different: the frames glow honey with a heart link when the pictures
	 * match (or a honey cross badge when they differ), six sparks fly and the
	 * bunny hops. A right answer shows Yes! and holds 1040 ms with the honey
	 * pip still empty before it fills and the next round fades in. A wrong
	 * answer wobbles coral, shows Try again! and locks the buttons for 900 ms
	 * (misses counted, no fail state). Hints appear after 20 s idle or with
	 * ? Help: stage 1 describes the framed pictures, stage 2 pulses the right
	 * button. Reduced motion keeps holds and locks, drops the ambient loops,
	 * spark burst and confetti canvas.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ColorId, ShapeId } from '#lib/color-shapes.js';
	import type { FruitId } from '#lib/count-fruit.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import type { EmotionId } from '#lib/feelings.js';
	import {
		MAX_SAME_LEVEL,
		SAME_ROUNDS,
		getSameLevel,
		pickSameRounds,
		type SameRound
	} from '#lib/same-pair.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import ShapeArt from '#lib/components/ShapeArt.svelte';
	import { playSfx } from '#lib/sound.js';

	type Choice = 'same' | 'different';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SPARKS = [
		{ x: '-2.1rem', y: '-1.5rem', r: '-28deg', d: 0 },
		{ x: '1.9rem', y: '-1.7rem', r: '22deg', d: 40 },
		{ x: '-2rem', y: '1.25rem', r: '16deg', d: 80 },
		{ x: '2.1rem', y: '1.15rem', r: '-22deg', d: 30 },
		{ x: '0.2rem', y: '-2.2rem', r: '12deg', d: 70 },
		{ x: '-0.3rem', y: '2rem', r: '-12deg', d: 55 }
	] as const;

	let rounds = $state<SameRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let choice = $state<Choice | null>(null);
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
	const config = $derived(getSameLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const solved = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const correctChoice = $derived(current !== null ? (current.same ? 'same' : 'different') : null);
	const stageFeedback = $derived(won ? '' : (feedback ?? ''));
	const hintsVisible = $derived(stage >= 1 && !won && current !== null);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/same-pair', { locale }));
	const nextHref = $derived(localizeHref(`/play/same-pair/${levelNumber + 1}`, { locale }));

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
		choice = null;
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
		rounds = pickSameRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: SAME_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: SAME_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		const cleared = loadProgress(localStorage)['same-pair'].cleared;
		unlocked = isLevelOpen(cleared, levelNumber);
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

	function answer(pick: Choice): void {
		if (won || rounds === null || current === null || busy) return;
		poke();
		const snapshot = rounds;
		const roundAt = roundIndex;
		choice = pick;
		if (pick === correctChoice) {
			clearWrongTimer();
			feedback = 'correct';
			playSfx('correct');
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive || !snapshot) return;
				pips = pips.map((done, index) => (index === roundAt ? true : done));
				if (roundAt + 1 >= snapshot.length) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'same-pair', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					resetMarks();
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearHoldTimer();
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			clearWrongTimer();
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

{#snippet picture(round: SameRound, side: 'left' | 'right')}
	{@const key = side === 'left' ? round.left : round.right}
	{#if round.kind === 'fruit'}
		<FruitArt fruit={key as FruitId} />
	{:else if round.kind === 'shape'}
		<ShapeArt shape={key as ShapeId} color="yellow" />
	{:else if round.kind === 'color'}
		<ShapeArt shape="circle" color={key as ColorId} />
	{:else}
		<BunnyFace emotion={key as EmotionId} />
	{/if}
{/snippet}

{#snippet pictureCard(round: SameRound, side: 'left' | 'right', key: string)}
	<figure
		class="sp-pic mf-frame"
		class:glow={solved}
		data-side={side}
		data-key={key}
		data-art={round.kind === 'fruit'
			? `fruit.${key}`
			: round.kind === 'shape'
				? `shape.yellow.${key}`
				: round.kind === 'color'
					? `shape.${key}.circle`
					: `face.${key}`}
	>
		<span class="mf-corner tl" aria-hidden="true"></span>
		<span class="mf-corner tr" aria-hidden="true"></span>
		<span class="mf-corner bl" aria-hidden="true"></span>
		<span class="mf-corner br" aria-hidden="true"></span>
		<span class="mf-carving top" aria-hidden="true"></span>
		<span class="sp-art">{@render picture(round, side)}</span>
		<span class="mf-carving bottom" aria-hidden="true"></span>
	</figure>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.same_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="sp-prompt">…</p>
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
		<div class="sp-wrap">
			{#if !won}
				<p class="sp-prompt">{m.same_prompt()}</p>
				<p class="sp-helper">{m.same_frame_hint()}</p>
				<div class="pips sp-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span class="pip sp-pip" class:full={done}></span>
					{/each}
				</div>
			{/if}
			<div
				class="sp-stage mf-stage"
				class:won
				data-phase={won ? 'done' : 'answer'}
				data-board={roundIndex + 1}
				data-kind={current?.kind ?? ''}
				data-answer={correctChoice ?? ''}
				data-feedback={stageFeedback}
				data-misses={misses}
				data-stage={stage}
				role="group"
				aria-label={won ? m.levelComplete() : m.same_prompt()}
			>
				{#if won}
					{#if !reduceMotion}
						<Confetti />
					{/if}
					<div class="win sp-win">
						<div class="sp-win-art" aria-hidden="true">
							<span class="sp-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="sp-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="sp-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_SAME_LEVEL}
							<p>{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_SAME_LEVEL}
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
						<div class="mf-scene" aria-hidden="true">
							<span class="mf-sun"></span>
							<span class="mf-cloud c1"></span>
							<span class="mf-cloud c2"></span>
							<span class="mf-picture-rail"></span>
							<span class="mf-wainscot"></span>
							<span class="mf-rug"></span>
							<span class="mf-shelf">
								<i class="mf-vase"></i>
								<i class="mf-book b1"></i>
								<i class="mf-book b2"></i>
								<i class="mf-fern"><b></b><b></b><b></b></i>
							</span>
						</div>
						<div class="mf-room">
							<div class="mf-bunny" class:hop={solved} aria-hidden="true">
								<span class="mf-bow"></span>
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
							<div class="sp-pics mf-pics" aria-hidden="true">
								{@render pictureCard(current, 'left', current.left)}
								{@render pictureCard(current, 'right', current.right)}
								{#if solved}
									{#if current.same}
										<span class="sp-link mf-link">
											<b class="sp-heart">♥</b>
										</span>
									{:else}
										<span class="sp-compare mf-diff">
											<b class="sp-cross">✕</b>
										</span>
									{/if}
									<span class="sp-burst">
										{#each SPARKS as spark, index (index)}
											<i
												class="sp-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{/if}
							</div>
							<div class="sp-options mf-options" role="group" aria-label={m.same_prompt()}>
								<button
									type="button"
									class="sp-option mf-option"
									class:good={solved && choice === 'same'}
									class:glow={stage === 2 && !busy && current.same}
									class:wrong={wrongActive && choice === 'same'}
									data-choice="same"
									disabled={busy}
									onclick={() => answer('same')}
								>
									{m.same_yes()}
								</button>
								<button
									type="button"
									class="sp-option mf-option"
									class:good={solved && choice === 'different'}
									class:glow={stage === 2 && !busy && !current.same}
									class:wrong={wrongActive && choice === 'different'}
									data-choice="different"
									disabled={busy}
									onclick={() => answer('different')}
								>
									{m.same_no()}
								</button>
							</div>
						</div>
					{/key}
				{:else}
					<p class="sp-prompt">…</p>
				{/if}
			</div>
			{#if !won}
				<p
					class="feedback sp-feedback"
					class:good={solved}
					class:retry={wrongActive}
					aria-live="polite"
				>
					{#if solved}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>
				{#if hintsVisible}
					<div class="hint-box sp-hint-box">
						{#if stage === 1}
							{m.same_frame_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			{/if}
		</div>
	</div>
{/if}

<style>
	.sp-wrap {
		max-width: 38rem;
		margin: 0 auto;
	}

	.sp-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.sp-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.sp-pip.full {
		transform: scale(1.12);
	}

	.sp-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.55rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.sp-helper {
		margin: 0.35rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.35rem 0.75rem;
		border-radius: 0.8rem;
		background: #fff7e6;
		color: #7a4a12;
		border: 2px solid #f3ddb9;
	}

	.sp-stage {
		position: relative;
		margin-top: 0.75rem;
		border-radius: 1.35rem;
		border: 2px solid #efdcc0;
		overflow: hidden;
		background: #fff9ee;
	}

	.sp-stage.won {
		border-color: #efdcc0;
	}

	.sp-feedback {
		margin-top: 0.35rem;
		min-height: 2.3rem;
		transition: color 160ms ease;
	}

	.sp-hint-box {
		margin-top: 0.75rem;
	}

	/* ── Shared pictures, verdict link/compare, sparks ─────────────────────── */
	.sp-pics {
		position: relative;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		align-items: center;
		justify-items: center;
	}

	.sp-pic {
		position: relative;
		margin: 0;
		min-width: 0;
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease,
			transform 180ms ease;
	}

	.sp-art {
		display: grid;
		place-items: center;
		width: 76%;
		aspect-ratio: 1;
		min-width: 0;
		pointer-events: none;
	}

	.sp-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.sp-pic.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.55rem rgba(245, 166, 35, 0.3),
			0 0.5rem 1rem rgba(140, 90, 20, 0.22);
	}

	.sp-link,
	.sp-compare {
		position: absolute;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%);
		z-index: 6;
		display: flex;
		align-items: center;
		justify-content: center;
		background: #f5a623;
		color: #fffdf7;
		border: 2px solid #fff8ea;
		font-weight: 800;
		line-height: 1;
		pointer-events: none;
		box-shadow:
			0 0 0 0.28rem rgba(255, 248, 234, 0.6),
			0 0.45rem 0.8rem rgba(140, 90, 20, 0.28);
	}

	.sp-link {
		min-width: 3.6rem;
		height: 2.1rem;
		padding: 0 0.7rem;
		border-radius: 999px;
		font-size: 1.05rem;
		animation: sp-link-pop 360ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	.sp-link::before,
	.sp-link::after {
		content: '';
		position: absolute;
		top: 50%;
		width: 0.85rem;
		height: 0.3rem;
		border-radius: 999px;
		background: #f5a623;
		transform: translateY(-50%);
	}

	.sp-link::before {
		right: 100%;
		margin-right: 0.1rem;
	}

	.sp-link::after {
		left: 100%;
		margin-left: 0.1rem;
	}

	.sp-heart {
		font-size: 1.1rem;
		animation: sp-heart-beat 640ms ease-in-out both;
	}

	.sp-compare {
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		animation: sp-compare-pop 360ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	.sp-cross {
		font-size: 1.25rem;
		animation: sp-cross-wiggle 460ms ease both;
	}

	.sp-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		display: block;
		pointer-events: none;
		z-index: 7;
	}

	.sp-spark {
		position: absolute;
		left: -0.24rem;
		top: -0.24rem;
		width: 0.48rem;
		height: 0.48rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 2px #fff8ea;
		animation: sp-spark-fly 640ms ease-out var(--delay, 0ms) both;
	}

	.sp-spark:nth-child(2n) {
		background: #e4574f;
	}

	.sp-spark:nth-child(3n) {
		background: #5aa9e6;
	}

	/* ── Answer options (Same / Different) ────────────────────────────────── */
	.sp-options {
		position: relative;
		z-index: 5;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.85rem;
		max-width: 24rem;
		margin: 0 auto;
		padding: 0.35rem 1rem 1.05rem;
	}

	.sp-option {
		font: inherit;
		font-weight: 800;
		font-size: 1.35rem;
		line-height: 1.2;
		color: var(--ink);
		background: #fffdf7;
		border: 3px solid #ecd7ba;
		border-radius: 1.25rem;
		min-height: 4.1rem;
		min-width: 0;
		padding: 0.55rem 0.75rem;
		cursor: pointer;
		box-shadow:
			0 0.32rem 0 #d9bd96,
			0 0.5rem 0.9rem rgba(110, 75, 35, 0.16);
		transition:
			transform 140ms ease,
			border-color 160ms ease,
			background-color 160ms ease,
			color 160ms ease,
			box-shadow 160ms ease;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.sp-option:disabled {
		cursor: default;
	}

	.mf-options .sp-option {
		background: #fff6e6;
		border-radius: 1.35rem;
		font-size: 1.5rem;
		min-height: 4.3rem;
	}

	.sp-option.good {
		border-color: #5da85f;
		background: #eef9ea;
		color: #2d6b32;
		box-shadow:
			0 0 0 0.28rem #5da85f,
			0 0 0 0.58rem rgba(93, 168, 95, 0.3),
			0 0.45rem 0 #4b8a4c,
			0 0.6rem 1rem rgba(40, 100, 50, 0.2);
		animation: sp-option-good 420ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	.sp-option.wrong {
		border-color: #e4574f;
		background: #fdecea;
		color: #b93a34;
		box-shadow:
			0 0 0 0.28rem #e4574f,
			0 0 0 0.56rem rgba(228, 87, 79, 0.26),
			0 0.45rem 0 #b93a34,
			0 0.55rem 0.9rem rgba(140, 40, 35, 0.18);
		animation: sp-wrong-shake 440ms ease both;
	}

	.sp-option.glow {
		border-color: #f5a623;
		box-shadow:
			0 0.32rem 0 #c57e10,
			0 0 0 0.28rem rgba(245, 166, 35, 0.32);
		animation: mf-hint-pulse 1.1s ease-in-out infinite;
	}

	/* ── Mirror frames ─────────────────────────────────────────────────────── */
	.mf-stage {
		background: linear-gradient(#ffe9bd 0%, #fff3d6 46%, #f3ddb4 46%, #e8c993 100%);
	}

	.mf-stage.won {
		background: linear-gradient(#fff7e4 0%, #fffdf7 58%, #fff4dc 100%);
	}

	.mf-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}

	.mf-sun {
		position: absolute;
		top: 1rem;
		right: 1.4rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #ffe88f, #f7c948);
		box-shadow: 0 0 0 0.55rem rgba(255, 224, 130, 0.4);
		animation: mf-sun-glow 4.2s ease-in-out infinite;
	}

	.mf-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.2rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.85;
		animation: mf-cloud-drift 7s ease-in-out infinite alternate;
	}

	.mf-cloud::before {
		content: '';
		position: absolute;
		width: 1.7rem;
		height: 1.7rem;
		top: -0.7rem;
		left: 0.65rem;
		border-radius: 50%;
		background: #ffffff;
	}

	.mf-cloud.c1 {
		top: 1.1rem;
		left: 22%;
	}

	.mf-cloud.c2 {
		--s: 0.78;
		top: 2rem;
		right: 27%;
		animation-delay: -2.4s;
	}

	.mf-picture-rail {
		position: absolute;
		top: 0.7rem;
		left: 8%;
		right: 8%;
		height: 0.24rem;
		border-radius: 999px;
		background: linear-gradient(#c58c54, #9a622f);
		opacity: 0.5;
	}

	.mf-wainscot {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 32%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(185, 124, 66, 0.18) 0 1.3rem,
				transparent 1.3rem 2.6rem
			),
			linear-gradient(#f1d9ad, #e4c38c);
		border-top: 0.22rem solid #d8b37c;
	}

	.mf-rug {
		position: absolute;
		left: 50%;
		bottom: 0.5rem;
		width: 62%;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(
			ellipse at center,
			#f4a3a3 0 55%,
			#fff1e6 56% 72%,
			#e08686 73% 100%
		);
		opacity: 0.85;
	}

	.mf-shelf {
		position: absolute;
		right: 1rem;
		bottom: 1.5rem;
		width: 5.1rem;
		height: 3.6rem;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.22rem;
		border-bottom: 0.26rem solid #a36a37;
	}

	.mf-vase {
		width: 1.05rem;
		height: 1.7rem;
		border-radius: 40% 40% 45% 45%;
		background: linear-gradient(#7fc2ea, #4f9dd1);
		border: 0.1rem solid #3d7fb5;
		box-shadow: inset 0.2rem 0 0 rgba(255, 255, 255, 0.24);
	}

	.mf-book {
		width: 0.55rem;
		border-radius: 0.1rem 0.1rem 0 0;
	}

	.mf-book.b1 {
		height: 1.5rem;
		background: #e4574f;
	}

	.mf-book.b2 {
		height: 1.15rem;
		background: #9b7ed9;
	}

	.mf-fern {
		position: relative;
		width: 1.5rem;
		height: 2.1rem;
	}

	.mf-fern b {
		position: absolute;
		bottom: 0;
		left: 50%;
		width: 0.42rem;
		height: 1.8rem;
		border-radius: 999px 999px 0 0;
		background: linear-gradient(#7cc26a, #4f9d55);
		transform-origin: 50% 100%;
		transform: translateX(-50%) rotate(var(--rot, 0deg));
		animation: mf-leaf-sway 3.4s ease-in-out infinite;
	}

	.mf-fern b:nth-child(1) {
		--rot: -28deg;
	}

	.mf-fern b:nth-child(2) {
		--rot: 2deg;
		height: 2.05rem;
		animation-delay: -1.1s;
	}

	.mf-fern b:nth-child(3) {
		--rot: 30deg;
		animation-delay: -1.9s;
	}

	.mf-room {
		position: relative;
		z-index: 1;
		padding: 0.5rem 0.75rem 0;
	}

	.mf-bunny {
		position: absolute;
		top: 0.4rem;
		left: 0.85rem;
		width: 3.7rem;
		height: 3.9rem;
		z-index: 4;
		transform-origin: 50% 100%;
	}

	.mf-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mf-bunny.hop {
		animation: mf-bunny-hop 640ms cubic-bezier(0.3, 1.5, 0.5, 1);
	}

	.mf-bow {
		position: absolute;
		top: 0.05rem;
		right: 0.25rem;
		width: 1.05rem;
		height: 0.72rem;
		z-index: 2;
	}

	.mf-bow::before,
	.mf-bow::after {
		content: '';
		position: absolute;
		top: 0.1rem;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
		background: #e4574f;
		border: 0.08rem solid #c8433c;
	}

	.mf-bow::before {
		left: 0;
		transform: rotate(-18deg);
	}

	.mf-bow::after {
		right: 0;
		transform: rotate(18deg);
	}

	.mf-pics {
		max-width: 29rem;
		margin: 0 auto;
		padding: 3.7rem 0.35rem 0.55rem;
		column-gap: clamp(0.9rem, 5vw, 2.5rem);
	}

	.mf-frame {
		aspect-ratio: 4 / 5;
		padding: 0.55rem 0.5rem 0.65rem;
		border: 0.32rem solid #b97c42;
		border-radius: 0.85rem 0.85rem 1.5rem 1.5rem / 0.6rem 0.6rem 1rem 1rem;
		background: linear-gradient(145deg, #d9a25f, #b97c42 55%, #9a622f);
		box-shadow:
			0 0.36rem 0 #8a5728,
			0 0.6rem 1rem rgba(90, 55, 20, 0.25),
			inset 0 0 0 0.2rem #e7bf86;
	}

	.mf-frame .sp-art {
		width: 74%;
		padding: 0.42rem;
		border-radius: 0.4rem;
		background: #fffdf7;
		border: 0.2rem solid #f0dfc8;
		box-shadow:
			inset 0 0 0 0.16rem #e8c98c,
			0 0.1rem 0.3rem rgba(90, 55, 20, 0.18);
	}

	.mf-corner {
		position: absolute;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #ffe1a8, #d9a25f 60%, #a36a37);
		border: 0.1rem solid #8a5728;
		z-index: 2;
	}

	.mf-corner.tl {
		top: 0.18rem;
		left: 0.18rem;
	}

	.mf-corner.tr {
		top: 0.18rem;
		right: 0.18rem;
	}

	.mf-corner.bl {
		bottom: 0.18rem;
		left: 0.18rem;
	}

	.mf-corner.br {
		bottom: 0.18rem;
		right: 0.18rem;
	}

	.mf-carving {
		position: absolute;
		left: 50%;
		transform: translateX(-50%);
		width: 2.3rem;
		height: 0.36rem;
		border-radius: 999px;
		background: linear-gradient(90deg, transparent, #f3d39c 20% 80%, transparent);
		z-index: 2;
		opacity: 0.9;
	}

	.mf-carving.top {
		top: 0.2rem;
	}

	.mf-carving.bottom {
		bottom: 0.24rem;
		width: 1.6rem;
	}

	.mf-frame.glow {
		animation: mf-frame-glow 640ms ease both;
	}

	.mf-link {
		min-width: 4.2rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.sp-win {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 1.5rem 1rem 1.65rem;
	}

	.sp-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 0.22rem dashed #c99a5e;
		box-shadow:
			0 0.3rem 0.6rem rgba(90, 55, 20, 0.16),
			inset 0 0 0 0.14rem #fff;
	}

	.sp-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.sp-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sp-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.7rem;
		color: #f5a623;
		font-size: 1.45rem;
		line-height: 1;
	}

	.sp-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.sp-stars span:nth-child(3) {
		transform: rotate(-8deg);
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes sp-link-pop {
		from {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.55);
		}
		to {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1);
		}
	}

	@keyframes sp-compare-pop {
		from {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.55) rotate(-14deg);
		}
		to {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1) rotate(0deg);
		}
	}

	@keyframes sp-heart-beat {
		0%,
		100% {
			transform: scale(1);
		}
		40% {
			transform: scale(1.32);
		}
		70% {
			transform: scale(0.96);
		}
	}

	@keyframes sp-cross-wiggle {
		0%,
		100% {
			transform: rotate(0deg);
		}
		30% {
			transform: rotate(-16deg) scale(1.12);
		}
		65% {
			transform: rotate(12deg);
		}
	}

	@keyframes sp-spark-fly {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.3) rotate(0deg);
		}
		20% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(1) rotate(var(--rot));
		}
	}

	@keyframes sp-option-good {
		0% {
			transform: scale(0.96);
		}
		60% {
			transform: scale(1.04);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes sp-wrong-shake {
		0%,
		100% {
			transform: translateX(0);
		}
		20% {
			transform: translateX(-0.42rem);
		}
		45% {
			transform: translateX(0.42rem);
		}
		70% {
			transform: translateX(-0.22rem);
		}
	}

	@keyframes mf-sun-glow {
		0%,
		100% {
			box-shadow: 0 0 0 0.5rem rgba(255, 224, 130, 0.35);
		}
		50% {
			box-shadow: 0 0 0 0.8rem rgba(255, 224, 130, 0.55);
		}
	}

	@keyframes mf-cloud-drift {
		from {
			transform: translateX(-0.4rem) scale(var(--s, 1));
		}
		to {
			transform: translateX(0.6rem) scale(var(--s, 1));
		}
	}

	@keyframes mf-leaf-sway {
		0%,
		100% {
			transform: translateX(-50%) rotate(calc(var(--rot, 0deg) - 5deg));
		}
		50% {
			transform: translateX(-50%) rotate(calc(var(--rot, 0deg) + 5deg));
		}
	}

	@keyframes mf-bunny-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.85rem) scale(1.04);
		}
		65% {
			transform: translateY(-0.35rem) scale(1.01);
		}
	}

	@keyframes mf-frame-glow {
		0% {
			transform: translateY(0);
			filter: brightness(1);
		}
		55% {
			transform: translateY(-0.22rem);
			filter: brightness(1.06);
		}
		100% {
			transform: translateY(0);
			filter: brightness(1.03);
		}
	}

	@keyframes mf-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.05);
		}
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.sp-prompt {
			font-size: 1.32rem;
		}

		.sp-helper {
			font-size: 0.84rem;
		}

		.sp-options {
			gap: 0.6rem;
			padding: 0.3rem 0.65rem 0.85rem;
		}

		.sp-option,
		.mf-options .sp-option {
			font-size: 1.12rem;
			min-height: 3.9rem;
			border-radius: 1rem;
		}

		.sp-link {
			min-width: 3rem;
			height: 1.9rem;
			padding: 0 0.55rem;
			font-size: 0.95rem;
		}

		.sp-link::before,
		.sp-link::after {
			width: 0.5rem;
		}

		.sp-compare {
			width: 2.15rem;
			height: 2.15rem;
		}

		.mf-room {
			padding: 0.4rem 0.5rem 0;
		}

		.mf-bunny {
			left: 0.6rem;
			top: 0.35rem;
			width: 3.1rem;
			height: 3.3rem;
		}

		.mf-pics {
			padding-top: 3.35rem;
			column-gap: 0.95rem;
		}

		.mf-frame {
			padding: 0.42rem 0.38rem 0.5rem;
		}

		.mf-frame .sp-art {
			width: 78%;
			padding: 0.28rem;
		}

		.mf-corner {
			width: 0.5rem;
			height: 0.5rem;
		}

		.mf-carving {
			width: 1.5rem;
			height: 0.28rem;
		}

		.mf-shelf {
			right: 0.45rem;
			bottom: 1.2rem;
			transform: scale(0.8);
			transform-origin: bottom right;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.sp-wrap :global(*),
		.sp-wrap :global(*::before),
		.sp-wrap :global(*::after) {
			animation-name: none !important;
			animation-duration: 0s !important;
			animation-delay: 0s !important;
			animation-iteration-count: 1 !important;
			transition-duration: 0s !important;
			transition-delay: 0s !important;
		}

		.sp-burst {
			display: none !important;
		}

		.sp-option:not(:disabled):hover {
			transform: none;
		}
	}
</style>
