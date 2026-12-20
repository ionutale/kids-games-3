<script lang="ts">
	/**
	 * Syllable clap — Bunny's clapping circle.
	 * A sunny playroom-and-garden circle (sky, wall, sun, drifting clouds, round
	 * rug, flowers and toy blocks) frames a happy clapping bunny beside a wooden
	 * word card with the round's bank emoji and word. Big wooden number clap-pads
	 * sit under the circle. Tapping the right number cracks the word into its
	 * chunks one "clap!" beat at a time (~180 ms stagger), pops a matching beat
	 * capsule per part, unfurls a honey ribbon, bursts six sparks and makes the
	 * bunny hop with Yes! before the 1040 ms hold fills the honey pip and
	 * advances (or wins). A wrong pad wobbles coral, shows Try again! and locks
	 * every pad for 900 ms (pads ignored, misses counted, no fail state). Hints
	 * appear after 20 s idle or with ? Help: stage 1 describes the clapping
	 * circle, stage 2 gently rings the right pad. Reduced motion reveals the
	 * chunks at once, drops the sparks and ambient loops, skips Confetti and
	 * keeps the holds and locks.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_SYL_LEVEL,
		SYL_ROUNDS,
		getSylLevel,
		joinChunks,
		pickRounds,
		type SylLocale,
		type SylRound
	} from '#lib/syllable.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const STAGGER_MS = 180;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	let rounds = $state<SylRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let pickedValue = $state<number | null>(null);
	let wrongValue = $state<number | null>(null);
	let reveal = $state(0);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let syncedLocale = $state('');
	let reduceMotion = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let revealTimers: ReturnType<typeof setTimeout>[] = [];

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getSylLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const solved = $derived(feedback === 'correct');
	const phase = $derived(solved ? ('done' as const) : ('answer' as const));
	const look = $derived(stage === 1 && feedback === null && !won && current !== null);
	const hintsVisible = $derived(stage >= 1 && !won && feedback !== 'wrong' && current !== null);
	const hintPad = $derived.by(() => {
		if (stage !== 2 || feedback !== null || won || current === null) return -1;
		return current.options.find((option) => option === current.answer) ?? -1;
	});

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/syllable', { locale }));
	const nextHref = $derived(localizeHref(`/play/syllable/${levelNumber + 1}`, { locale }));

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
	function clearRevealTimers(): void {
		for (const timer of revealTimers) clearTimeout(timer);
		revealTimers = [];
	}
	function clearRoundTimers(): void {
		clearWrongTimer();
		clearHoldTimer();
		clearRevealTimers();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}
	function resetMarks(): void {
		feedback = null;
		pickedValue = null;
		wrongValue = null;
		reveal = 0;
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
		rounds = pickRounds(locale as SylLocale, config);
		roundIndex = 0;
		pips = Array.from({ length: SYL_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: SYL_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		const cleared = loadProgress(localStorage).syllable.cleared;
		unlocked = isLevelOpen(cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config && (syncedLevel !== levelNumber || syncedLocale !== locale)) {
			syncedLevel = levelNumber;
			syncedLocale = locale;
			syncLevel();
		}
	});

	function askForHelp(): void {
		if (won || rounds === null || current === null || busy) return;
		manualHints += 1;
		poke();
	}

	function answer(value: number): void {
		if (won || rounds === null || current === null || busy) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (value === current.answer) {
			wrongValue = null;
			pickedValue = value;
			feedback = 'correct';
			playSfx('correct');
			const chunks = current.prompt.chunks;
			clearRevealTimers();
			if (reduceMotion) {
				reveal = chunks.length;
			} else {
				reveal = Math.min(1, chunks.length);
				for (let index = 1; index < chunks.length; index++) {
					const timer = setTimeout(() => {
						revealTimers = revealTimers.filter((entry) => entry !== timer);
						if (!alive) return;
						reveal = index + 1;
					}, index * STAGGER_MS);
					revealTimers.push(timer);
				}
			}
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
					clearLevel(progress, 'syllable', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtAnswer + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			pickedValue = null;
			wrongValue = value;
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

{#snippet clapHands()}
	<svg class="sy-hands" viewBox="0 0 64 48" aria-hidden="true" focusable="false">
		<g class="hand hand-l">
			<ellipse
				cx="24"
				cy="27"
				rx="10"
				ry="14"
				transform="rotate(-24 24 27)"
				fill="#fffdf7"
				stroke="#e3cfb0"
				stroke-width="2.4"
			/>
			<circle cx="18" cy="20" r="3.4" fill="#f4a3a3" opacity="0.75" />
		</g>
		<g class="hand hand-r">
			<ellipse
				cx="40"
				cy="27"
				rx="10"
				ry="14"
				transform="rotate(24 40 27)"
				fill="#fffdf7"
				stroke="#e3cfb0"
				stroke-width="2.4"
			/>
			<circle cx="46" cy="20" r="3.4" fill="#f4a3a3" opacity="0.75" />
		</g>
		<g class="clap-lines" stroke="#f5a623" stroke-width="2.6" stroke-linecap="round">
			<path d="M32 4 v6" />
			<path d="M13 9 l4 4" />
			<path d="M51 9 l-4 4" />
		</g>
	</svg>
{/snippet}

{#snippet flower(petal: string)}
	<svg class="sy-flower" viewBox="0 0 40 56" aria-hidden="true" focusable="false">
		<path
			d="M20 30 Q20 42 20 54"
			stroke="#4f9a52"
			stroke-width="3.4"
			stroke-linecap="round"
			fill="none"
		/>
		<path d="M20 44 Q10 40 8 46 Q14 50 20 46" fill="#6bbf6e" />
		<circle cx="20" cy="8" r="6" fill={petal} />
		<circle cx="31" cy="16" r="6" fill={petal} />
		<circle cx="27" cy="28" r="6" fill={petal} />
		<circle cx="13" cy="28" r="6" fill={petal} />
		<circle cx="9" cy="16" r="6" fill={petal} />
		<circle cx="20" cy="18" r="5.2" fill="#ffd45e" />
	</svg>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.syl_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="sy-prompt">…</p>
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
				<div class="sy-wrap">
					<p class="sy-prompt">{m.syl_prompt()}</p>
					<p class="sy-help-line">{m.syl_clap_hint()}</p>
					<div class="sy-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="sy-pip" class:full={done}></span>
						{/each}
					</div>

					{#key roundIndex}
						<div
							class="cc-stage"
							class:good={solved}
							class:wrong={feedback === 'wrong'}
							data-phase={phase}
							data-board={roundIndex + 1}
							data-word={current.prompt.word}
							data-answer={current.answer}
							data-feedback={feedback ?? ''}
							role="group"
							aria-label={m.syl_prompt()}
						>
							<span class="cc-sky" aria-hidden="true"></span>
							<span class="cc-wall" aria-hidden="true"></span>
							<span class="cc-sun" aria-hidden="true"></span>
							<span class="cc-cloud cc-cloud-1" aria-hidden="true"></span>
							<span class="cc-cloud cc-cloud-2" aria-hidden="true"></span>
							<span class="cc-rug" aria-hidden="true"></span>
							<span class="cc-flower f1" aria-hidden="true">{@render flower('#ff9db5')}</span>
							<span class="cc-flower f2" aria-hidden="true">{@render flower('#ffd66e')}</span>
							<span class="cc-flower f3" aria-hidden="true">{@render flower('#c7b0f5')}</span>
							<span class="cc-block b1" aria-hidden="true"></span>
							<span class="cc-block b2" aria-hidden="true"></span>
							<span class="cc-block b3" aria-hidden="true"></span>

							<div class="cc-play">
								<div class="cc-top">
									<div
										class="cc-bunny"
										class:hop={feedback === 'correct'}
										class:oops={feedback === 'wrong'}
										aria-hidden="true"
									>
										<span class="cc-bunny-face"><BunnyFace emotion="happy" i={0} /></span>
										<span class="cc-bunny-hands">{@render clapHands()}</span>
									</div>
									<div class="cc-word-card" class:look>
										<span class="cc-emoji" aria-hidden="true">{current.prompt.picture}</span>
										<div class="cc-word-chunks">
											{#if reveal > 0}
												{#each current.prompt.chunks.slice(0, reveal) as chunk, index (index)}
													{#if index > 0}<span class="cc-dot" aria-hidden="true">·</span>{/if}
													<span class="cc-chunk" data-chunk={chunk}>{chunk}</span>
												{/each}
											{:else}
												<span class="cc-word">{current.prompt.word}</span>
											{/if}
										</div>
										<span class="cc-card-tag">{m.syl_prompt()}</span>
									</div>
								</div>

								<div class="cc-beats" aria-hidden="true">
									{#if reveal > 0}
										{#each current.prompt.chunks.slice(0, reveal) as chunk, index (index)}
											<span class="cc-beat">
												<span class="cc-beat-hands">{@render clapHands()}</span>
												<span class="cc-beat-word">{chunk}</span>
											</span>
										{/each}
									{:else}
										<span class="cc-beats-idle">
											<span class="cc-beats-hands">{@render clapHands()}</span>
											<span>{m.syl_clap_hint()}</span>
										</span>
									{/if}
								</div>

								{#if feedback === 'correct'}
									<div class="cc-ribbon" aria-hidden="true">
										{joinChunks(current.prompt.chunks, ' · ')}
									</div>
									{#if !reduceMotion}
										<span class="sy-burst cc-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="sy-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								{/if}

								<div class="cc-pads" role="group" aria-label={m.syl_prompt()}>
									{#each current.options as option (option)}
										<button
											class="sy-option cc-pad"
											class:good={feedback === 'correct' && pickedValue === option}
											class:wrong={feedback === 'wrong' && wrongValue === option}
											class:hint={hintPad === option}
											type="button"
											data-value={option}
											disabled={busy}
											onclick={() => answer(option)}
										>
											<span class="cc-pad-rim" aria-hidden="true"></span>
											<span class="cc-pad-num">{option}</span>
										</button>
									{/each}
								</div>
							</div>
						</div>
					{/key}

					<p
						class="feedback sy-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if hintsVisible}
						<div class="hint-box sy-hint">
							{#if stage === 1}
								{m.syl_clap_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="sy-prompt">…</p>
			{/if}
		{:else}
			{#if !reduceMotion}
				<Confetti />
			{/if}
			<div class="win">
				<div class="cc-win-art" aria-hidden="true">
					<span class="cc-win-cue"><FruitArt fruit="apple" i={0} /></span>
					<span class="cc-win-cue"><FruitArt fruit="watermelon" i={1} /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="cc-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_SYL_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_SYL_LEVEL}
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
	.sy-wrap {
		max-width: 40rem;
		margin: 0.25rem auto 0;
	}

	.sy-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.sy-help-line {
		margin: 0 auto 0.2rem;
		max-width: 30rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.92rem;
		font-weight: 600;
	}

	.sy-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		margin: 0.3rem auto 0.65rem;
	}

	.sy-pip {
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
	}

	.sy-pip.full {
		background: #ffd66e;
		border-color: #e0ac3e;
		border-style: solid;
		transform: scale(1.06);
	}

	.sy-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.92rem;
		font-weight: 900;
	}

	.sy-feedback {
		margin: 0.55rem 0 0.1rem;
		min-height: 1.9rem;
		font-size: 1.4rem;
	}

	.sy-hint {
		margin-top: 0.85rem;
	}

	/* ── Stage base ────────────────────────────────────────────────────────── */
	.cc-stage {
		position: relative;
		min-height: 30rem;
		border-radius: 1.5rem;
		border: 3px solid #e8d4b3;
		overflow: hidden;
		isolation: isolate;
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.45),
			0 0.45rem 1rem rgba(120, 85, 45, 0.12);
	}

	.cc-stage.good {
		border-color: #8fd18b;
	}

	.cc-stage.wrong {
		border-color: #f0a59f;
	}

	.cc-play {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
		min-height: inherit;
		padding: 1rem 1rem 1.15rem;
		box-sizing: border-box;
	}

	.cc-cloud {
		position: absolute;
		width: 4.4rem;
		height: 1.45rem;
		border-radius: 999px;
		background: #fff;
		opacity: 0.9;
		z-index: 0;
	}

	.cc-cloud::before,
	.cc-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #fff;
	}

	.cc-cloud::before {
		width: 1.9rem;
		height: 1.9rem;
		left: 0.6rem;
		top: -0.85rem;
	}

	.cc-cloud::after {
		width: 1.45rem;
		height: 1.45rem;
		right: 0.65rem;
		top: -0.6rem;
	}

	.cc-cloud-1 {
		top: 1.7rem;
		left: 1.3rem;
		animation: sy-drift 15s ease-in-out infinite alternate;
	}

	.cc-cloud-2 {
		top: 3.7rem;
		left: 34%;
		transform: scale(0.72);
		opacity: 0.75;
		animation: sy-drift 19s ease-in-out infinite alternate-reverse;
	}

	@keyframes sy-drift {
		from {
			margin-left: -0.5rem;
		}
		to {
			margin-left: 0.9rem;
		}
	}

	/* ── Sunny playroom / garden circle ────────────────────────────────────── */
	.cc-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #a9dcff 0%, #d4f0ff 44%, #f8efd2 44.5%, #ecd9ab 100%);
	}

	.cc-wall {
		position: absolute;
		left: 0;
		right: 0;
		top: 44%;
		height: 1.25rem;
		background: linear-gradient(180deg, #fff6e6, #f2e2c4);
		border-top: 3px solid #e2cba6;
		border-bottom: 3px solid #e2cba6;
		z-index: 1;
	}

	.cc-sun {
		position: absolute;
		top: 1.1rem;
		right: 1.4rem;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff0a8, #f8b83a 62%, #ee9a1f);
		box-shadow:
			0 0 0 0.45rem rgba(255, 214, 110, 0.35),
			0 0 1.5rem rgba(247, 183, 51, 0.55);
		animation: sy-sun-pulse 3.2s ease-in-out infinite;
		z-index: 0;
	}

	.cc-sun::before {
		content: '';
		position: absolute;
		inset: -0.95rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 199, 77, 0.65) 0 7deg,
			transparent 7deg 22.5deg
		);
		-webkit-mask: radial-gradient(circle, transparent 0 56%, #000 57%);
		mask: radial-gradient(circle, transparent 0 56%, #000 57%);
		animation: sy-sun-spin 22s linear infinite;
	}

	@keyframes sy-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.06);
		}
	}

	@keyframes sy-sun-spin {
		to {
			transform: rotate(360deg);
		}
	}

	.cc-rug {
		position: absolute;
		left: 50%;
		bottom: 0.5rem;
		width: 76%;
		height: 37%;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(
			ellipse at center,
			#ffe7cf 0 34%,
			#f6b69d 34% 56%,
			#ffe7cf 56% 74%,
			#f6b69d 74% 100%
		);
		border: 0.28rem solid #e39b80;
		box-shadow: 0 0.4rem 0.8rem rgba(120, 85, 45, 0.15);
		z-index: 1;
	}

	.cc-flower {
		position: absolute;
		display: block;
		z-index: 2;
		pointer-events: none;
	}

	.cc-flower.f1 {
		left: 2.5%;
		top: 46%;
		width: 2.1rem;
	}

	.cc-flower.f2 {
		right: 3%;
		top: 49%;
		width: 1.9rem;
	}

	.cc-flower.f3 {
		left: 2.5%;
		bottom: 16%;
		width: 2.1rem;
	}

	.cc-block {
		position: absolute;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 0.35rem;
		z-index: 2;
		box-shadow:
			0 0.2rem 0 rgba(90, 55, 20, 0.18),
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.5);
	}

	.cc-block.b1 {
		left: 5%;
		bottom: 6%;
		background: #f5a623;
		transform: rotate(-8deg);
	}

	.cc-block.b2 {
		left: 11.5%;
		bottom: 5%;
		background: #5aa9e6;
		transform: rotate(6deg);
	}

	.cc-block.b3 {
		right: 6%;
		bottom: 7%;
		background: #e4574f;
		transform: rotate(-5deg);
	}

	/* ── Bunny, word card, beats ───────────────────────────────────────────── */
	.cc-top {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: clamp(0.6rem, 3vw, 1.4rem);
		padding: 0.4rem 0.2rem 0;
	}

	.cc-bunny {
		position: relative;
		flex: none;
		width: clamp(4.2rem, 16vw, 6rem);
	}

	.cc-bunny-face {
		display: block;
		width: 100%;
	}

	.cc-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}

	.cc-bunny-hands {
		position: absolute;
		right: -38%;
		bottom: -6%;
		width: 68%;
		transform: rotate(-8deg);
	}

	.cc-bunny.hop {
		animation: sy-hop 560ms ease;
	}

	.cc-bunny.oops {
		animation: sy-wobble 420ms ease;
	}

	.cc-word-card {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.1rem;
		min-width: 0;
		padding: 0.7rem 1.3rem 0.65rem;
		border-radius: 1.35rem;
		border: 3px solid #f0d9b3;
		background: linear-gradient(180deg, #fffdf7, #fff4e0);
		box-shadow:
			0 0.45rem 0 rgba(201, 160, 96, 0.35),
			0 0.7rem 1.2rem rgba(120, 85, 45, 0.12);
	}

	.cc-word-card.look {
		animation: cc-card-look 1.4s ease-in-out infinite;
	}

	@keyframes cc-card-look {
		0%,
		100% {
			box-shadow:
				0 0.45rem 0 rgba(201, 160, 96, 0.35),
				0 0.7rem 1.2rem rgba(120, 85, 45, 0.12);
		}
		50% {
			box-shadow:
				0 0.45rem 0 rgba(201, 160, 96, 0.35),
				0 0 0 5px rgba(90, 169, 230, 0.4),
				0 0.7rem 1.2rem rgba(120, 85, 45, 0.12);
		}
	}

	.cc-emoji {
		font-size: clamp(2.6rem, 8vw, 3.5rem);
		line-height: 1.08;
	}

	.cc-word-chunks {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: center;
		gap: 0.05rem 0.28rem;
		min-height: 2.5rem;
	}

	.cc-word {
		font-size: clamp(1.5rem, 5vw, 2.15rem);
		font-weight: 800;
		color: var(--ink);
		line-height: 1.15;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.cc-chunk {
		font-size: clamp(1.5rem, 5vw, 2.15rem);
		font-weight: 900;
		color: #b4631b;
		line-height: 1.15;
		animation: sy-pop 260ms cubic-bezier(0.2, 1.5, 0.4, 1) both;
	}

	.cc-dot {
		font-size: 1.6rem;
		font-weight: 900;
		color: #f5a623;
	}

	.cc-card-tag {
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #b07a3a;
	}

	.cc-beats {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-height: 3.3rem;
		padding: 0 0.2rem;
	}

	.cc-beat {
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.05rem;
		min-width: 3.1rem;
		padding: 0.18rem 0.4rem 0.2rem;
		border-radius: 0.85rem;
		border: 2px solid #ffd98a;
		background: rgba(255, 253, 247, 0.95);
		box-shadow: 0 3px 0 rgba(224, 172, 62, 0.55);
		animation: cc-beat-pop 280ms cubic-bezier(0.2, 1.5, 0.4, 1) both;
	}

	.cc-beat-hands {
		display: block;
		width: 1.9rem;
	}

	.cc-beat-word {
		font-size: 0.78rem;
		font-weight: 900;
		color: #b4631b;
		line-height: 1.1;
	}

	.cc-beats-idle {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.82rem;
		font-weight: 700;
		color: rgba(122, 74, 18, 0.78);
		text-align: center;
	}

	.cc-beats-hands {
		display: block;
		flex: none;
		width: 1.7rem;
		opacity: 0.85;
	}

	@keyframes cc-beat-pop {
		from {
			transform: scale(0.3) translateY(0.6rem);
			opacity: 0;
		}
		70% {
			transform: scale(1.12);
			opacity: 1;
		}
		to {
			transform: scale(1) translateY(0);
			opacity: 1;
		}
	}

	.cc-ribbon {
		align-self: center;
		max-width: 100%;
		padding: 0.22rem 1rem;
		border-radius: 999px;
		background: linear-gradient(135deg, #ffe3a3, #ffcf6b);
		border: 2px solid #d99a2b;
		color: #6b3f0a;
		font-size: clamp(1rem, 3.6vw, 1.2rem);
		font-weight: 900;
		letter-spacing: 0.02em;
		line-height: 1.25;
		text-align: center;
		overflow-wrap: anywhere;
		box-shadow: 0 0.18rem 0 rgba(160, 100, 22, 0.35);
		animation: cc-ribbon-pop 320ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	@keyframes cc-ribbon-pop {
		from {
			opacity: 0;
			transform: translateY(-0.35rem) scale(0.8);
		}
		to {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	/* ── Sparks, hands, flowers, motion ────────────────────────────────────── */
	.sy-burst {
		position: absolute;
		width: 0;
		height: 0;
		z-index: 9;
		pointer-events: none;
	}

	.cc-burst {
		left: 58%;
		top: 33%;
	}

	.sy-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: sy-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.sy-spark:nth-child(even) {
		background: #f08a4b;
		box-shadow: 0 0 0 2px #ffe1c7;
	}

	.sy-spark:nth-child(3n) {
		background: #67b96a;
		box-shadow: 0 0 0 2px #dff3dd;
	}

	@keyframes sy-spark {
		0% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(0.5);
		}
		70% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) rotate(var(--rot))
				scale(1.1);
		}
	}

	.sy-hands {
		display: block;
		width: 100%;
		height: auto;
		overflow: visible;
	}

	.sy-hands .hand {
		transform-box: fill-box;
		transform-origin: 50% 100%;
	}

	.sy-hands .hand-l {
		animation: sy-clap-l 520ms ease-in-out infinite;
	}

	.sy-hands .hand-r {
		animation: sy-clap-r 520ms ease-in-out infinite;
	}

	.sy-hands .clap-lines {
		transform-box: fill-box;
		transform-origin: 50% 50%;
		animation: sy-clap-lines 520ms ease-in-out infinite;
	}

	@keyframes sy-clap-l {
		0%,
		100% {
			transform: rotate(-12deg) translateX(-1px);
		}
		45% {
			transform: rotate(10deg) translateX(2px);
		}
	}

	@keyframes sy-clap-r {
		0%,
		100% {
			transform: rotate(12deg) translateX(1px);
		}
		45% {
			transform: rotate(-10deg) translateX(-2px);
		}
	}

	@keyframes sy-clap-lines {
		0%,
		100% {
			opacity: 0.25;
			transform: scale(0.7);
		}
		45% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	.sy-flower {
		display: block;
		width: 100%;
		height: auto;
	}

	@keyframes sy-pop {
		from {
			transform: scale(0.4) translateY(0.4rem);
			opacity: 0;
		}
		to {
			transform: scale(1) translateY(0);
			opacity: 1;
		}
	}

	@keyframes sy-wobble {
		0%,
		100% {
			transform: rotate(0deg);
		}
		25% {
			transform: rotate(-5deg);
		}
		55% {
			transform: rotate(4deg);
		}
		80% {
			transform: rotate(-2.5deg);
		}
	}

	@keyframes sy-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.85rem) scale(1.04);
		}
		60% {
			transform: translateY(0) scale(0.97);
		}
		78% {
			transform: translateY(-0.3rem) scale(1.01);
		}
	}

	/* ── Wooden number clap-pads ───────────────────────────────────────────── */
	.cc-pads {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.85rem;
		margin-top: auto;
		padding-top: 0.2rem;
	}

	.sy-option {
		position: relative;
		display: grid;
		place-items: center;
		font: inherit;
		font-weight: 900;
		cursor: pointer;
		user-select: none;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		transition: transform 140ms ease;
	}

	.sy-option:disabled {
		cursor: default;
	}

	.sy-option:focus-visible {
		outline: 4px solid var(--sky);
		outline-offset: 3px;
	}

	.sy-option:not(:disabled):hover {
		transform: translateY(-2px);
	}

	.cc-pad {
		width: 5.5rem;
		height: 5rem;
		border-radius: 1.15rem;
		border: 3px solid #b97f36;
		background: linear-gradient(180deg, #f8d79c 0%, #e9b569 55%, #d79b4e 100%);
		box-shadow:
			0 6px 0 #a86f2a,
			inset 0 2px 0 rgba(255, 255, 255, 0.55);
		color: #5b3410;
		font-size: 2.25rem;
	}

	.cc-pad-rim {
		position: absolute;
		inset: 0.36rem;
		border-radius: 0.8rem;
		border: 2px dashed rgba(122, 74, 18, 0.34);
		pointer-events: none;
	}

	.cc-pad-num {
		position: relative;
		line-height: 1;
	}

	.cc-pad:not(:disabled):active {
		transform: translateY(3px);
		box-shadow:
			0 3px 0 #a86f2a,
			inset 0 2px 0 rgba(255, 255, 255, 0.55);
	}

	.cc-pad.good {
		border-color: #4f9f4a;
		background: linear-gradient(180deg, #d9f5c8 0%, #a4dc98 55%, #8fd18b 100%);
		box-shadow:
			0 6px 0 #4f9f4a,
			0 0 0 4px rgba(143, 209, 139, 0.38),
			inset 0 2px 0 rgba(255, 255, 255, 0.6);
		color: #2c5b2a;
	}

	.cc-pad.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #ffd0c9 0%, #f6a39b 55%, #ef8b82 100%);
		box-shadow:
			0 6px 0 #b93a34,
			0 0 0 4px rgba(228, 87, 79, 0.28),
			inset 0 2px 0 rgba(255, 255, 255, 0.55);
		color: #7a231e;
		animation: sy-wobble 380ms ease;
	}

	.cc-pad.hint {
		border-color: #4f9f4a;
		box-shadow:
			0 6px 0 #4f9f4a,
			0 0 0 5px rgba(143, 209, 139, 0.42),
			inset 0 2px 0 rgba(255, 255, 255, 0.55);
		animation: cc-hint-pulse 1.1s ease-in-out infinite;
	}

	@keyframes cc-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.05);
		}
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.cc-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 11.5rem;
		margin: 0 auto 0.4rem;
		padding: 0.4rem 0.5rem;
		border-radius: 1rem;
		border: 3px dashed #c9975a;
		background:
			repeating-linear-gradient(90deg, rgba(201, 151, 90, 0.12) 0 6px, transparent 6px 14px),
			linear-gradient(180deg, #f9e7c6, #edcf9c);
		box-shadow:
			0 0.3rem 0.55rem rgba(90, 55, 20, 0.16),
			inset 0 0 0 2px rgba(255, 255, 255, 0.5);
	}

	.cc-win-cue {
		display: grid;
		place-items: center;
		width: 4.5rem;
		height: 4.5rem;
		min-width: 0;
		overflow: hidden;
	}

	.cc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.cc-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.3rem;
		margin: 0.1rem 0 0.65rem;
		font-size: 2rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 2px 0 #c47c12;
	}

	@media (max-width: 680px) {
		.sy-prompt {
			font-size: 1.55rem;
		}

		.sy-help-line {
			font-size: 0.86rem;
		}

		.sy-feedback {
			font-size: 1.2rem;
			min-height: 1.7rem;
		}

		.cc-stage {
			min-height: 26.5rem;
			border-radius: 1.2rem;
		}

		.cc-play {
			gap: 0.6rem;
			padding: 0.75rem 0.5rem 0.85rem;
		}

		.cc-word-card {
			padding: 0.5rem 0.85rem;
			border-radius: 1.1rem;
		}

		.cc-bunny {
			width: clamp(3.4rem, 15vw, 4.6rem);
		}

		.cc-bunny-hands {
			right: -30%;
			bottom: -10%;
			width: 62%;
		}

		.cc-beats {
			min-height: 2.9rem;
			gap: 0.32rem;
		}

		.cc-beat {
			min-width: 2.55rem;
			padding: 0.12rem 0.28rem 0.15rem;
		}

		.cc-beat-hands {
			width: 1.5rem;
		}

		.cc-beat-word {
			font-size: 0.68rem;
		}

		.cc-pads {
			gap: 0.35rem;
		}

		.cc-pad {
			width: clamp(2.9rem, 13vw, 4.4rem);
			height: clamp(2.9rem, 13vw, 4.2rem);
			font-size: 1.9rem;
			border-radius: 1rem;
		}

		.cc-win-art {
			width: 9.8rem;
			padding: 0.3rem 0.4rem;
		}

		.cc-win-cue {
			width: 3.7rem;
			height: 3.7rem;
		}

		.cc-win-stars {
			font-size: 1.8rem;
			margin-bottom: 0.55rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.cc-cloud,
		.cc-sun,
		.cc-sun::before,
		.sy-hands .hand,
		.sy-hands .clap-lines,
		.cc-beat,
		.cc-chunk,
		.cc-ribbon,
		.cc-bunny.hop,
		.cc-bunny.oops,
		.cc-pad.wrong,
		.cc-word-card.look,
		.cc-pad.hint {
			animation: none !important;
			transition: none !important;
		}

		.sy-burst,
		.sy-spark {
			display: none !important;
		}

		.sy-option:not(:disabled):hover {
			transform: none !important;
		}
	}
</style>
