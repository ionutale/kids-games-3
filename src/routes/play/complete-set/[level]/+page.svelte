<script lang="ts">
	/**
	 * Complete the set — Picnic trio plates.
	 * A sunny gingham picnic lays two matching pictures on wooden plates and a
	 * dashed third plate with `?`; picture option cards sit in a wooden picnic
	 * tray. Tapping the right card snaps it onto the third plate green with a
	 * honey loop, check mark, six sparks and a bunny hop, then holds for 1040 ms
	 * while the current honey pip waits empty before filling and advancing.
	 * Wrong cards wobble coral for a 900 ms lock (misses counted, options
	 * ignored, no fail state). Rules stay in `complete-set.ts`.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_SET_LEVEL,
		SET_ROUNDS,
		getSetLevel,
		pickRounds,
		type CompleteSetRound,
		type SetFaceId
	} from '#lib/complete-set.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import SetFaceArt from '#lib/components/SetFaceArt.svelte';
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
	const FLOWERS = [0, 1, 2, 3, 4];

	let rounds = $state<CompleteSetRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<SetFaceId | null>(null);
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
	const config = $derived(getSetLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const phase = $derived(won ? 'done' : 'answer');
	const boardNumber = $derived(won ? SET_ROUNDS : roundIndex + 1);
	const matchFace = $derived(won ? '' : (current?.answer ?? ''));

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/complete-set', { locale }));
	const nextHref = $derived(localizeHref(`/play/complete-set/${levelNumber + 1}`, { locale }));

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
		pips = Array.from({ length: SET_ROUNDS }, () => false);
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
		unlocked = isLevelOpen(loadProgress(localStorage)['complete-set'].cleared, levelNumber);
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

	function answer(face: SetFaceId): void {
		if (!alive || won || current === null || feedback !== null) return;
		poke();
		if (face === current.answer) {
			clearRoundTimers();
			const snapshot = rounds;
			const roundAt = roundIndex;
			const lastRound = snapshot !== null && roundAt + 1 >= snapshot.length;
			picked = face;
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
					clearLevel(progress, 'complete-set', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
			misses += 1;
			picked = face;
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
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.set_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="cs-prompt">…</p>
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
		<div class="cs-wrap">
			{#if current && rounds}
				{#if !won}
					<div class="game-top">
						<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
						<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
					</div>
					<p class="cs-prompt tp-prompt" data-prompt="set">{m.set_prompt()}</p>
					<p class="cs-helper tp-helper">{m.set_picnic_hint()}</p>
					<div class="cs-pips" aria-hidden="true">
						{#each pips as full, index (index)}
							<span class="cs-pip" class:full></span>
						{/each}
					</div>
				{/if}

				{#if won && !reduced}
					<Confetti />
				{/if}

				<div
					class="cs-stage tp-stage"
					class:reduced
					data-kind="A"
					data-phase={phase}
					data-board={boardNumber}
					data-match={matchFace}
					data-feedback={feedback ?? ''}
				>
					{#if won}
						<div class="win cs-win">
							<div class="cs-win-art tp-win-art" aria-hidden="true">
								<span class="cs-win-cue"><FruitArt fruit="apple" i={0} /></span>
								<span class="cs-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
							</div>
							<h2>{m.levelComplete()}</h2>
							<p class="cheer">{m.cheer()}</p>
							<div class="cs-win-stars tp-win-stars" aria-hidden="true">
								<span>★</span><span>★</span><span>★</span>
							</div>
							{#if levelNumber >= MAX_SET_LEVEL}
								<p>{m.finishGame()}</p>
							{/if}
							<div class="actions">
								{#if levelNumber < MAX_SET_LEVEL}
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
							<span class="tp-sky" aria-hidden="true"></span>
							<span class="tp-sun" aria-hidden="true"></span>
							<span class="tp-cloud tp-cloud-1" aria-hidden="true"></span>
							<span class="tp-cloud tp-cloud-2" aria-hidden="true"></span>
							<span class="tp-hill tp-hill-1" aria-hidden="true"></span>
							<span class="tp-hill tp-hill-2" aria-hidden="true"></span>
							<span class="tp-grass" aria-hidden="true"></span>
							{#each FLOWERS as f (f)}
								<span class="tp-flower tp-flower-{f + 1}" aria-hidden="true"></span>
							{/each}
							<span class="tp-butterfly tp-butterfly-1" aria-hidden="true"></span>
							<span class="tp-butterfly tp-butterfly-2" aria-hidden="true"></span>
							<span class="tp-blanket" aria-hidden="true"></span>
							<span class="tp-hamper" aria-hidden="true">
								<span class="tp-hamper-lid"></span>
								<span class="tp-hamper-handle"></span>
							</span>
							<div class="tp-bunny cs-bunny" class:hop={feedback === 'correct'} aria-hidden="true">
								<BunnyFace emotion="happy" i={0} />
							</div>

							<div class="tp-plates-wrap">
								<div
									class="tp-plates cs-slots"
									class:hint-pulse={hintsVisible && stage === 1}
									aria-hidden="true"
								>
									{#each current.shown as face, i (face + String(i))}
										<div
											class="tp-plate"
											class:good={feedback === 'correct'}
											data-slot={String(i)}
											data-face={face}
										>
											<span class="tp-plate-rim"></span>
											<span class="tp-plate-face"><SetFaceArt {face} {i} /></span>
										</div>
									{/each}
									<div
										class="tp-plate tp-plate-answer"
										class:good={feedback === 'correct'}
										class:empty={feedback !== 'correct'}
										data-slot="answer"
										data-face={feedback === 'correct' ? (picked ?? '') : ''}
									>
										<span class="tp-plate-rim"></span>
										{#if feedback === 'correct' && picked}
											<span class="tp-plate-face tp-answer-face">
												<SetFaceArt face={picked} i={2} />
											</span>
										{:else}
											<span class="tp-question">?</span>
										{/if}
									</div>
								</div>
								{#if feedback === 'correct'}
									<div class="cs-fx" aria-hidden="true">
										<span class="cs-glow tp-loop"></span>
										<span class="cs-check">✓</span>
										{#if !reduced}
											<div class="cs-burst">
												{#each SPARKS as sp (sp.d)}
													<span
														class="cs-spark"
														style="--sx:{sp.x};--sy:{sp.y};--sr:{sp.r};--sd:{sp.d}ms"
													></span>
												{/each}
											</div>
										{/if}
									</div>
								{/if}
							</div>

							<div class="tp-tray" role="group" aria-label={m.set_prompt()}>
								{#each current.options as option, i (option)}
									<button
										class="cs-option tp-option"
										class:good={feedback === 'correct' && picked === option}
										class:wrong={feedback === 'wrong' && picked === option}
										class:hint={hintsVisible && stage === 2 && option === current.answer}
										data-option={option}
										type="button"
										aria-label={option}
										disabled={feedback !== null}
										onclick={() => answer(option)}
									>
										<span class="tp-card-face" aria-hidden="true">
											<SetFaceArt face={option} {i} />
										</span>
									</button>
								{/each}
							</div>
						{/key}
					{/if}
				</div>

				{#if !won}
					<p
						class="feedback tp-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					{#if hintsVisible}
						<div class="hint-box tp-hint">
							{#if stage === 1}
								{m.set_picnic_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				{/if}
			{:else}
				<p class="cs-prompt">…</p>
			{/if}
		</div>
	</div>
{/if}

<style>
	.cs-wrap {
		max-width: 46rem;
		margin: 0.25rem auto 0;
	}

	.cs-prompt {
		width: fit-content;
		max-width: 100%;
		margin: 0.45rem auto 0.4rem;
		padding: 0.26rem 0.95rem;
		border-radius: 999px;
		background: #fff3dc;
		border: 1.5px solid #f0d9ae;
		color: #7a4a12;
		font-weight: 800;
		font-size: 1.05rem;
		text-align: center;
		transition:
			background-color 160ms ease,
			color 160ms ease;
	}

	.cs-helper {
		width: fit-content;
		max-width: 100%;
		margin: 0 auto 0.45rem;
		padding: 0.24rem 0.75rem;
		border-radius: 999px;
		background: #fff8ea;
		border: 1px solid #efdcc0;
		color: #7a5f56;
		font-size: 0.8rem;
		font-weight: 700;
		text-align: center;
		transition:
			background-color 160ms ease,
			color 160ms ease;
	}

	.cs-pips {
		display: flex;
		justify-content: center;
		gap: 0.5rem;
		margin: 0 0 0.55rem;
	}

	.cs-pip {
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

	.cs-pip.full {
		background: rgb(255, 214, 110);
		border: 2px solid #f5a623;
		box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.2);
		transform: scale(1.08);
	}

	.tp-feedback {
		margin: 0.55rem 0 0.1rem;
		min-height: 2rem;
		font-size: 1.35rem;
	}

	.tp-hint {
		margin-top: 0.85rem;
	}

	/* ── Shared stage + slots + effects ───────────────────────────────────── */
	.cs-stage {
		position: relative;
		height: 23.2rem;
		border-radius: 1.35rem;
		overflow: clip;
		isolation: isolate;
		border: 2px solid #ecd9bd;
		box-shadow: inset 0 0.25rem 0.9rem rgba(80, 50, 20, 0.08);
	}

	.cs-stage[data-phase='done'] {
		height: auto;
		overflow: visible;
		border-color: transparent;
		background: transparent;
		box-shadow: none;
	}

	.cs-fx {
		position: absolute;
		inset: -0.85rem -0.95rem;
		pointer-events: none;
		z-index: 8;
	}

	.cs-glow {
		position: absolute;
		inset: 0;
		border: 3px solid #f5a623;
		border-radius: 999px;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.22),
			0 0 1.2rem rgba(245, 166, 35, 0.55);
		animation: cs-glow 760ms ease-out both;
	}

	.cs-check {
		position: absolute;
		top: -0.7rem;
		right: -0.65rem;
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: #f5a623;
		color: #ffffff;
		font-size: 1rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 2px 0 #c4841a;
		animation: cs-check-pop 440ms cubic-bezier(0.16, 1, 0.3, 1) both;
	}

	.cs-burst {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		pointer-events: none;
	}

	.cs-spark {
		position: absolute;
		width: 0.95rem;
		height: 0.95rem;
		background: #f5c84c;
		clip-path: polygon(
			50% 0,
			61% 35%,
			98% 35%,
			68% 57%,
			79% 91%,
			50% 70%,
			21% 91%,
			32% 57%,
			2% 35%,
			39% 35%
		);
		animation: cs-spark 620ms ease-out both;
		animation-delay: var(--sd, 0ms);
	}

	.cs-spark:nth-child(2n) {
		background: #f5a623;
	}

	.cs-spark:nth-child(3n) {
		background: #f47c6e;
	}

	.cs-bunny.hop {
		animation: cs-hop 640ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	.cs-option {
		display: grid;
		place-items: center;
		flex: none;
		padding: 0.3rem;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition: transform 140ms ease;
	}

	.cs-option:disabled {
		cursor: default;
	}

	.cs-option > span {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.cs-option :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cs-option.good {
		border-color: rgb(111, 191, 115) !important;
		background: rgb(238, 249, 234) !important;
		animation: cs-pop 420ms cubic-bezier(0.16, 1, 0.3, 1) both;
	}

	.cs-option.wrong {
		border-color: rgb(228, 87, 79) !important;
		background: rgb(253, 236, 234) !important;
		animation: cs-wobble 420ms ease-in-out both;
	}

	.cs-option.wrong :global(svg) {
		filter: saturate(0.7);
	}

	.cs-option.hint {
		border-color: #f5a623;
		box-shadow:
			0 0.2rem 0 #c4841a,
			0 0 0 4px rgba(245, 166, 35, 0.25),
			0 0 1rem rgba(245, 166, 35, 0.5);
		animation: tp-hint 1.2s ease-in-out infinite;
	}

	@keyframes cs-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.12) rotate(-2deg);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes cs-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-6px) rotate(-3deg);
		}
		40% {
			transform: translateX(6px) rotate(3deg);
		}
		60% {
			transform: translateX(-4px) rotate(-2deg);
		}
		80% {
			transform: translateX(4px) rotate(2deg);
		}
	}

	@keyframes cs-glow {
		0% {
			opacity: 0;
			transform: scale(0.88);
		}
		55% {
			opacity: 1;
			transform: scale(1.03);
		}
		100% {
			opacity: 1;
			transform: scale(1);
		}
	}

	@keyframes cs-check-pop {
		0% {
			opacity: 0;
			transform: scale(0.4) rotate(-30deg);
		}
		100% {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes cs-spark {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.4) rotate(0deg);
		}
		25% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--sx), var(--sy)) scale(1.05) rotate(var(--sr));
		}
	}

	@keyframes cs-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		30% {
			transform: translateY(-16px) rotate(-5deg) scale(1.05);
		}
		60% {
			transform: translateY(-4px) rotate(3deg);
		}
	}

	@keyframes cs-snap {
		0% {
			transform: scale(0.55) translateY(-0.8rem) rotate(-8deg);
			opacity: 0.4;
		}
		60% {
			transform: scale(1.08) translateY(0.1rem) rotate(2deg);
			opacity: 1;
		}
		100% {
			transform: scale(1) translateY(0) rotate(0deg);
			opacity: 1;
		}
	}

	/* ── Picnic trio plates (tp-) ─────────────────────────────────────────── */
	.tp-stage {
		background: linear-gradient(#a9dcff 0%, #dff3ff 44%, #8ccf78 44%, #6fbf6a 100%);
	}

	.tp-sky {
		position: absolute;
		inset: 0 0 56% 0;
		background: linear-gradient(#9fd6ff, #e3f4ff);
		z-index: 0;
	}

	.tp-sun {
		position: absolute;
		top: 0.9rem;
		left: 1.3rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 38%, #fff8d2, #ffd66e 58%, #f5c84c);
		box-shadow:
			0 0 0 0.5rem rgba(255, 224, 130, 0.35),
			0 0 1.6rem rgba(255, 214, 110, 0.8);
		z-index: 1;
		animation: tp-glow 3.6s ease-in-out infinite;
	}

	.tp-cloud {
		position: absolute;
		height: 1.35rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.94);
		box-shadow:
			1rem -0.45rem 0 -0.1rem rgba(255, 255, 255, 0.94),
			2rem 0.05rem 0 -0.2rem rgba(255, 255, 255, 0.9);
		z-index: 1;
		animation: tp-drift 9s ease-in-out infinite alternate;
	}

	.tp-cloud-1 {
		top: 1.2rem;
		left: 38%;
		width: 4rem;
	}

	.tp-cloud-2 {
		top: 2.1rem;
		right: 12%;
		width: 3.2rem;
		animation-delay: -3.5s;
		animation-duration: 11s;
	}

	.tp-hill {
		position: absolute;
		bottom: 50%;
		border-radius: 50% 50% 0 0;
		z-index: 1;
	}

	.tp-hill-1 {
		left: -8%;
		width: 62%;
		height: 5.2rem;
		background: #86c96f;
	}

	.tp-hill-2 {
		right: -10%;
		width: 58%;
		height: 4.2rem;
		background: #77bd63;
	}

	.tp-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 56%;
		background:
			radial-gradient(circle at 8% 18%, #97d67d 0 0.5rem, transparent 0.55rem),
			radial-gradient(circle at 92% 26%, #97d67d 0 0.6rem, transparent 0.65rem),
			linear-gradient(#8ccf78 0%, #6fbf6a 55%, #5fae5c 100%);
		z-index: 1;
	}

	.tp-flower {
		position: absolute;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		background:
			radial-gradient(circle at 50% 50%, #ffd66e 0 26%, transparent 28%),
			conic-gradient(#ffffff 0 25%, transparent 0 50%, #ffffff 0 75%, transparent 0) padding-box;
		box-shadow: 0 0 0 0.12rem #ffffff66;
		z-index: 3;
		animation: tp-sway 2.8s ease-in-out infinite;
	}

	.tp-flower-1 {
		left: 4%;
		top: 12rem;
	}

	.tp-flower-2 {
		left: 12%;
		top: 14.4rem;
		background:
			radial-gradient(circle at 50% 50%, #ffd66e 0 26%, transparent 28%),
			conic-gradient(#f4a3a3 0 25%, transparent 0 50%, #f4a3a3 0 75%, transparent 0) padding-box;
		animation-delay: -0.7s;
	}

	.tp-flower-3 {
		right: 5%;
		top: 12.4rem;
		background:
			radial-gradient(circle at 50% 50%, #ffd66e 0 26%, transparent 28%),
			conic-gradient(#c9b3f5 0 25%, transparent 0 50%, #c9b3f5 0 75%, transparent 0) padding-box;
		animation-delay: -1.3s;
	}

	.tp-flower-4 {
		right: 13%;
		top: 15rem;
		animation-delay: -1.9s;
	}

	.tp-flower-5 {
		left: 26%;
		top: 16.6rem;
		background:
			radial-gradient(circle at 50% 50%, #ffd66e 0 26%, transparent 28%),
			conic-gradient(#f4a3a3 0 25%, transparent 0 50%, #f4a3a3 0 75%, transparent 0) padding-box;
		animation-delay: -0.4s;
	}

	.tp-butterfly {
		position: absolute;
		width: 1.25rem;
		height: 0.95rem;
		z-index: 4;
		animation: tp-flutter 3.4s ease-in-out infinite;
	}

	.tp-butterfly::before,
	.tp-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.58rem;
		height: 0.82rem;
		border-radius: 70% 70% 50% 50%;
		background: #f5a623;
	}

	.tp-butterfly::before {
		left: 0;
		transform-origin: right center;
		transform: rotate(-14deg);
	}

	.tp-butterfly::after {
		right: 0;
		transform-origin: left center;
		transform: rotate(14deg);
		background: #f7c05a;
	}

	.tp-butterfly-1 {
		top: 5.6rem;
		left: 19%;
	}

	.tp-butterfly-2 {
		top: 6.6rem;
		right: 17%;
		animation-delay: -1.7s;
		scale: 0.85;
	}

	.tp-blanket {
		position: absolute;
		top: 6.55rem;
		left: 5%;
		right: 5%;
		height: 10.4rem;
		border-radius: 1.3rem;
		border: 3px solid #f2d8bc;
		background-color: #fff8ea;
		background-image:
			repeating-linear-gradient(0deg, rgba(228, 87, 79, 0.24) 0 18px, transparent 18px 36px),
			repeating-linear-gradient(90deg, rgba(228, 87, 79, 0.24) 0 18px, transparent 18px 36px);
		box-shadow: 0 0.5rem 1rem rgba(60, 80, 30, 0.18);
		transform: rotate(-0.8deg);
		z-index: 2;
	}

	.tp-hamper {
		position: absolute;
		top: 11.6rem;
		right: 1.4rem;
		width: 4.6rem;
		height: 3rem;
		border-radius: 0.5rem 0.5rem 1rem 1rem;
		background:
			repeating-linear-gradient(90deg, rgba(140, 86, 40, 0.4) 0 2px, transparent 2px 9px),
			repeating-linear-gradient(0deg, rgba(140, 86, 40, 0.4) 0 2px, transparent 2px 8px),
			linear-gradient(#d9a66c, #b57c43);
		border: 2px solid #8a5a3b;
		z-index: 4;
	}

	.tp-hamper-lid {
		position: absolute;
		top: -0.55rem;
		left: -0.25rem;
		right: -0.25rem;
		height: 0.9rem;
		border-radius: 999px;
		background: linear-gradient(#e0b27a, #c98f52);
		border: 2px solid #8a5a3b;
	}

	.tp-hamper-handle {
		position: absolute;
		top: -1.85rem;
		left: 50%;
		width: 2.4rem;
		height: 1.7rem;
		transform: translateX(-50%);
		border: 3px solid #8a5a3b;
		border-bottom: 0;
		border-radius: 999px 999px 0 0;
	}

	.tp-bunny {
		position: absolute;
		top: 10.5rem;
		left: 1.2rem;
		width: 4.3rem;
		height: 4.6rem;
		z-index: 4;
	}

	.tp-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tp-plates-wrap {
		position: absolute;
		top: 7.15rem;
		left: 50%;
		transform: translateX(-50%);
		z-index: 5;
	}

	.tp-plates {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}

	.tp-plates.hint-pulse {
		animation: tp-glow 1.4s ease-in-out infinite;
	}

	.tp-plate {
		position: relative;
		display: grid;
		place-items: center;
		width: 5.4rem;
		height: 5.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 46%, #fffdf7 0 54%, #f3e2c7 72%, #e4cba3 100%);
		border: 5px solid #c98f52;
		box-shadow:
			0 0.35rem 0 #a86e3a,
			0 0.6rem 0.9rem rgba(60, 40, 20, 0.22);
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.tp-plate-rim {
		position: absolute;
		inset: 0.22rem;
		border-radius: 50%;
		border: 2px dashed rgba(201, 143, 82, 0.35);
		pointer-events: none;
	}

	.tp-plate-face {
		position: relative;
		z-index: 1;
		display: grid;
		place-items: center;
		width: 3.5rem;
		height: 3.5rem;
	}

	.tp-plate-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tp-plate-answer.empty {
		background: rgba(255, 253, 247, 0.62);
		border: 4px dashed #c98f52;
		box-shadow: 0 0.35rem 0 rgba(168, 110, 58, 0.45);
	}

	.tp-plate-answer.empty .tp-plate-rim {
		display: none;
	}

	.tp-question {
		font-size: 2.2rem;
		font-weight: 900;
		line-height: 1;
		color: #b07a3a;
	}

	.tp-plate.good {
		border-color: #f5a623;
		box-shadow:
			0 0.35rem 0 #c4841a,
			0 0 0 4px rgba(245, 166, 35, 0.25),
			0 0 1.1rem rgba(245, 166, 35, 0.6);
	}

	.tp-plate-answer.good {
		background: radial-gradient(circle at 50% 46%, #f4fbf0 0 54%, #dff0d6 78%, #c4e4b8 100%);
		border-style: solid;
		animation: cs-snap 460ms cubic-bezier(0.16, 1, 0.3, 1) both;
	}

	.tp-tray {
		position: absolute;
		left: 50%;
		bottom: 0.75rem;
		transform: translateX(-50%);
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
		width: max-content;
		max-width: calc(100% - 1rem);
		box-sizing: border-box;
		padding: 0.5rem 0.7rem;
		border-radius: 1.1rem;
		background:
			repeating-linear-gradient(90deg, rgba(120, 72, 30, 0.16) 0 2px, transparent 2px 1.6rem),
			linear-gradient(#d9a66c, #c98f52);
		border: 3px solid #a86e3a;
		box-shadow:
			inset 0 0.25rem 0.5rem rgba(255, 240, 210, 0.35),
			0 0.4rem 0.7rem rgba(60, 40, 20, 0.22);
		z-index: 6;
	}

	.tp-option {
		width: 4.1rem;
		height: 4.3rem;
		border-radius: 0.9rem;
		border: 2px solid #e8cfa8;
		background: #fffdf7;
		box-shadow: 0 0.2rem 0 #d9b98a;
	}

	.tp-option :global(svg) {
		width: 3.2rem;
		height: 3.2rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.cs-win {
		position: relative;
		padding: 1rem 0.5rem 1rem;
	}

	.cs-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 11rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 3px dashed #d9a66c;
		box-shadow:
			inset 0 0 0 4px #fffdf7,
			0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.cs-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.cs-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cs-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.cs-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.cs-win h2 {
		margin: 0 0 0.3rem;
		font-size: 1.9rem;
	}

	.cs-win .cheer {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
		font-size: 1.25rem;
	}

	.cs-win .actions {
		margin-top: 0.5rem;
	}

	@keyframes tp-glow {
		0%,
		100% {
			transform: scale(1);
			filter: brightness(1);
		}
		50% {
			transform: scale(1.06);
			filter: brightness(1.08);
		}
	}

	@keyframes tp-hint {
		0%,
		100% {
			box-shadow:
				0 0.2rem 0 #c4841a,
				0 0 0 4px rgba(245, 166, 35, 0.25),
				0 0 1rem rgba(245, 166, 35, 0.5);
		}
		50% {
			box-shadow:
				0 0.2rem 0 #c4841a,
				0 0 0 7px rgba(245, 166, 35, 0.38),
				0 0 1.5rem rgba(245, 166, 35, 0.75);
		}
	}

	@keyframes tp-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.7rem);
		}
	}

	@keyframes tp-sway {
		0%,
		100% {
			transform: rotate(-5deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes tp-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-6deg);
		}
		50% {
			transform: translate(0.45rem, -0.55rem) rotate(6deg);
		}
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.cs-prompt {
			font-size: 0.92rem;
			padding: 0.24rem 0.8rem;
		}
		.cs-helper {
			font-size: 0.74rem;
			padding: 0.2rem 0.55rem;
		}
		.tp-feedback {
			font-size: 1.2rem;
		}
		.cs-win h2 {
			font-size: 1.55rem;
		}

		.cs-stage {
			height: 21.4rem;
		}
		.tp-sun {
			top: 0.6rem;
			left: 0.8rem;
			width: 2.2rem;
			height: 2.2rem;
		}
		.tp-cloud-1 {
			top: 0.9rem;
			left: 34%;
			width: 3rem;
		}
		.tp-cloud-2 {
			top: 1.9rem;
			right: 8%;
			width: 2.5rem;
		}
		.tp-blanket {
			top: 6.1rem;
			left: 4%;
			right: 4%;
			height: 9.2rem;
		}
		.tp-bunny {
			top: 9.9rem;
			left: 0.6rem;
			width: 3.1rem;
			height: 3.35rem;
		}
		.tp-hamper {
			top: 11.35rem;
			right: 0.7rem;
			width: 3.3rem;
			height: 2.3rem;
		}
		.tp-hamper-handle {
			top: -1.45rem;
			width: 1.9rem;
			height: 1.3rem;
			border-width: 2px;
		}
		.tp-plates-wrap {
			top: 6.65rem;
		}
		.tp-plates {
			gap: 0.5rem;
		}
		.tp-plate {
			width: 4.45rem;
			height: 4.45rem;
			border-width: 4px;
		}
		.tp-plate-face {
			width: 2.9rem;
			height: 2.9rem;
		}
		.tp-question {
			font-size: 1.8rem;
		}
		.tp-flower-1 {
			left: 3%;
			top: 12.4rem;
		}
		.tp-flower-2 {
			left: 13%;
			top: 14rem;
		}
		.tp-flower-3 {
			right: 4%;
			top: 12.8rem;
		}
		.tp-flower-4 {
			right: 15%;
			top: 14.6rem;
		}
		.tp-flower-5 {
			left: 30%;
			top: 15.2rem;
		}
		.tp-butterfly-1 {
			top: 5rem;
			left: 14%;
		}
		.tp-butterfly-2 {
			top: 5.4rem;
			right: 11%;
		}
		.tp-tray {
			bottom: 0.6rem;
			gap: 0.3rem;
			padding: 0.35rem 0.45rem;
			border-radius: 0.9rem;
			max-width: calc(100% - 0.8rem);
		}
		.tp-option {
			width: 3.15rem;
			height: 3.35rem;
			border-radius: 0.75rem;
		}
		.tp-option :global(svg) {
			width: 2.35rem;
			height: 2.35rem;
		}
	}

	/* ── Reduced motion: ambient off, transitions 0s, static results ──────── */
	@media (prefers-reduced-motion: reduce) {
		.cs-stage *,
		.cs-stage *::before,
		.cs-stage *::after,
		.cs-win *,
		.cs-win *::before,
		.cs-win *::after {
			animation: none !important;
			transition: none !important;
		}
		.cs-burst {
			display: none !important;
		}
		.cs-pip,
		.cs-helper,
		.cs-prompt,
		.cs-option {
			transition: none !important;
		}
		.cs-stage :global(.idle-bob),
		.cs-win :global(.idle-bob) {
			animation: none !important;
		}
	}
</style>
