<script lang="ts">
	/**
	 * First or last — Bunny's fruit row.
	 * A sunny garden with a wooden trellis, hanging baskets of fruit and Bunny
	 * as gardener. A row of the level's fruit hangs in wicker baskets; the child
	 * taps the fruit in the named place (first, second, middle or last). A right
	 * tap adds the honey ring, arrow badge, place label, hop, six sparks and a
	 * bunny hop, holds 1040 ms with the pip still waiting, then fills the pip
	 * and advances. A wrong tap wobbles coral, locks the row for 900 ms and
	 * counts a miss (no fail state). Hints arrive after 20 s idle or Help.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_POSITION_LEVEL,
		POSITION_ROUNDS,
		getPositionLevel,
		pickRounds,
		type PositionRound,
		type Spot
	} from '#lib/position.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SPOT_ARROW: Record<Spot, string> = {
		first: '←',
		last: '→',
		middle: '↓',
		second: '••'
	};
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	let rounds = $state<PositionRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongIndex = $state<number | null>(null);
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
	const config = $derived(getPositionLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const promptText = $derived(current ? `${m.pos_tap()} ${placeWord(current.ask)}` : '');

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/position', { locale }));
	const nextHref = $derived(localizeHref(`/play/position/${levelNumber + 1}`, { locale }));

	function placeWord(ask: Spot): string {
		if (ask === 'first') return m.pos_first();
		if (ask === 'second') return m.pos_second();
		if (ask === 'middle') return m.pos_middle();
		return m.pos_last();
	}

	function placeHint(ask: Spot): string {
		if (ask === 'first') return m.pos_hint_first();
		if (ask === 'second') return m.pos_hint_second();
		if (ask === 'middle') return m.pos_hint_middle();
		return m.pos_hint_last();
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
	function clearTimers(): void {
		clearIdleTimer();
		clearWrongTimer();
		clearHoldTimer();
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
		clearWrongTimer();
		clearHoldTimer();
		feedback = null;
		wrongIndex = null;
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
		pips = Array.from({ length: POSITION_ROUNDS }, () => false);
		feedback = null;
		wrongIndex = null;
		won = false;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: POSITION_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongIndex = null;
		won = false;
		const cleared = loadProgress(localStorage)['position'].cleared;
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

	function answer(index: number): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const snapshot = rounds;
		const roundAt = roundIndex;
		const lastRound = roundAt + 1 >= snapshot.length;
		if (index === current.answerIndex) {
			clearWrongTimer();
			clearHoldTimer();
			wrongIndex = null;
			feedback = 'correct';
			playSfx('correct');
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, slot) => (slot === roundAt ? true : done));
				feedback = null;
				wrongIndex = null;
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'position', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearWrongTimer();
			clearHoldTimer();
			misses += 1;
			wrongIndex = index;
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongIndex = null;
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.pos_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="pos-prompt">…</p>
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
		{#if current}
			<div class="pos-wrap">
				{#if !won}
					<div class="game-top">
						<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
						<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
					</div>
					<p class="pos-prompt">
						<span class="pos-tap">{m.pos_tap()}</span>
						<strong class="pos-word">{placeWord(current.ask)}</strong>
					</p>
					<p class="pos-hint">{placeHint(current.ask)}</p>
					<p class="pos-helper">{m.pos_row_hint()}</p>
					<div class="pips pos-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="pip pos-pip" class:full={done} data-pip={index}></span>
						{/each}
					</div>
				{/if}

				<div
					class="pos-stage vr-stage"
					data-mechanic="C"
					data-phase={won ? 'done' : 'answer'}
					data-board={roundIndex + 1}
					data-ask={current.ask}
					data-length={current.length}
					data-answer={current.answerIndex}
					data-feedback={won ? '' : (feedback ?? '')}
				>
					{#if won}
						{#if !reduced}
							<Confetti />
						{/if}
						<div class="win pos-done">
							<div class="pos-win-art" aria-hidden="true">
								<span class="pos-win-cue"><FruitArt fruit="apple" i={0} /></span>
								<span class="pos-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
							</div>
							<h2>{m.levelComplete()}</h2>
							<p class="cheer">{m.cheer()}</p>
							<div class="pos-win-stars" aria-hidden="true">
								<span>★</span><span>★</span><span>★</span>
							</div>
							{#if levelNumber >= MAX_POSITION_LEVEL}
								<p>{m.finishGame()}</p>
							{/if}
							<div class="actions">
								{#if levelNumber < MAX_POSITION_LEVEL}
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
							<div class="vr-scene" aria-hidden="true">
								<span class="vr-sun"></span>
								<span class="vr-cloud"></span>
								<span class="vr-butterfly vr-butterfly-1"></span>
								<span class="vr-butterfly vr-butterfly-2"></span>
							</div>
							<div class="vr-trellis" aria-hidden="true">
								<span class="vr-cross vr-cross-top"></span>
								<span class="vr-cross vr-cross-bottom"></span>
								<span class="vr-lattice vr-lattice-1"></span>
								<span class="vr-lattice vr-lattice-2"></span>
								<span class="vr-lattice vr-lattice-3"></span>
							</div>
							<span class="vr-post vr-post-l" aria-hidden="true"></span>
							<span class="vr-post vr-post-r" aria-hidden="true"></span>
							<div class="vr-top">
								<div class="vr-bunny" class:hop={feedback === 'correct'} aria-hidden="true">
									<span class="vr-hat"></span>
									<span class="vr-bunny-face"><BunnyFace emotion="happy" i={roundIndex} /></span>
								</div>
								<span class="vr-leaf vr-leaf-1" aria-hidden="true"></span>
								<span class="vr-leaf vr-leaf-2" aria-hidden="true"></span>
								<span class="vr-leaf vr-leaf-3" aria-hidden="true"></span>
							</div>
							<div class="vr-row">
								<div class="vr-baskets">
									<span class="vr-beam" aria-hidden="true"></span>
									<div
										class="pos-fruits vr-fruits"
										role="group"
										aria-label={promptText}
										style={`--len:${current.length}`}
									>
										{#each Array.from({ length: current.length }, (_, i) => i) as index (index)}
											{@const chosen = feedback === 'correct' && index === current.answerIndex}
											<button
												type="button"
												class="pos-fruit vr-fruit"
												class:good={chosen}
												class:wrong={feedback === 'wrong' && index === wrongIndex}
												class:glow={stage === 2 &&
													feedback === null &&
													index === current.answerIndex}
												data-index={index}
												data-ask={current.ask}
												disabled={feedback !== null}
												aria-label={String(index + 1)}
												onclick={() => answer(index)}
											>
												<span class="pos-fruit-art">
													<FruitArt fruit={config.fruit} happy={chosen} i={index} />
												</span>
												{#if chosen}
													<span
														class="pos-arrow"
														data-arrow={SPOT_ARROW[current.ask]}
														aria-hidden="true"
													>
														{SPOT_ARROW[current.ask]}
													</span>
													<span class="pos-label" data-ask={current.ask}>
														{placeWord(current.ask)}
													</span>
													{#if !reduced}
														<span class="pos-burst" aria-hidden="true">
															{#each SPARKS as spark, sparkIndex (sparkIndex)}
																<i
																	class="pos-spark"
																	style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
																></i>
															{/each}
														</span>
													{/if}
												{/if}
											</button>
										{/each}
									</div>
								</div>
							</div>
							<div class="vr-ground" aria-hidden="true">
								<span class="vr-bloom vr-bloom-1"></span>
								<span class="vr-bloom vr-bloom-2"></span>
							</div>
						{/key}
					{/if}
				</div>

				{#if !won}
					<p
						class="feedback pos-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					{#if stage >= 1}
						<div class="hint-box pos-hint-box">
							{#if stage === 1}
								{m.pos_row_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				{/if}
			</div>
		{:else}
			<p class="pos-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.pos-wrap {
		max-width: 46rem;
		margin: 0.25rem auto 0;
	}

	.pos-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.pos-word {
		color: #b4651a;
	}

	.pos-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.pos-helper {
		margin: 0.35rem auto 0;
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

	.pos-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.pos-pips .pos-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.pos-pips .pos-pip.full {
		transform: scale(1.12);
	}

	/* ── Shared position mechanics ─────────────────────────────────────────── */
	.pos-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.pos-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.pos-fruits {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--len, 3), minmax(0, 1fr));
		gap: clamp(0.22rem, 1.2vw, 0.5rem);
		align-items: end;
		width: 100%;
		padding: 0.2rem 0 1.85rem;
	}

	.pos-fruit {
		position: relative;
		display: grid;
		place-items: center;
		justify-self: center;
		width: 100%;
		max-width: 5.4rem;
		min-height: 2.85rem;
		aspect-ratio: 1;
		padding: 0.1rem;
		border: none;
		border-radius: 1rem;
		background: transparent;
		color: inherit;
		font: inherit;
		cursor: pointer;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.pos-fruit:disabled {
		cursor: default;
	}

	.pos-fruit-art {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.pos-fruit-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pos-fruit.glow {
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.4rem rgba(245, 166, 35, 0.28);
		animation: pos-glow-pulse 1s ease-in-out infinite;
	}

	@keyframes pos-glow-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.06);
		}
	}

	.pos-fruit.good {
		z-index: 5;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: pos-fruit-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pos-fruit.wrong {
		z-index: 5;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: pos-wobble 420ms ease-in-out 1;
	}

	@keyframes pos-fruit-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.18rem) scale(1.03);
		}
	}

	@keyframes pos-wobble {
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

	.pos-arrow {
		position: absolute;
		top: -0.42rem;
		right: -0.42rem;
		z-index: 6;
		display: grid;
		place-items: center;
		min-width: 1.6rem;
		height: 1.6rem;
		padding: 0 0.3rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.95rem;
		font-weight: 800;
		line-height: 1;
		letter-spacing: 0.04em;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: pos-arrow-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pos-fruit[data-ask='first'] .pos-arrow {
		left: 0;
		right: auto;
	}

	.pos-fruit[data-ask='last'] .pos-arrow {
		right: 0;
	}

	@keyframes pos-arrow-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.pos-label {
		position: absolute;
		left: 50%;
		top: calc(100% + 0.18rem);
		--lx: -50%;
		transform: translateX(var(--lx));
		z-index: 6;
		padding: 0.14rem 0.48rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.66rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.18rem 0.4rem rgba(140, 90, 20, 0.22);
		pointer-events: none;
		animation: pos-label-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pos-fruit[data-ask='first'] .pos-label {
		left: 0;
		--lx: 0%;
	}

	.pos-fruit[data-ask='last'] .pos-label {
		left: auto;
		right: 0;
		--lx: 0%;
	}

	@keyframes pos-label-pop {
		from {
			opacity: 0;
			transform: translateX(var(--lx)) translateY(0.3rem) scale(0.65);
		}
		to {
			opacity: 1;
			transform: translateX(var(--lx)) translateY(0) scale(1);
		}
	}

	.pos-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.pos-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: pos-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.pos-spark:nth-child(2n) {
		background: #ffd166;
	}

	.pos-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes pos-spark-fly {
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

	.pos-feedback {
		margin-bottom: 0.1rem;
	}

	.pos-hint-box {
		margin-top: 0.85rem;
	}

	.pos-fruits [data-index] {
		-webkit-tap-highlight-color: transparent;
	}

	/* ── C — Bunny's fruit row (vr-) ───────────────────────────────────────── */
	.vr-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 24%,
			#d4efc0 46%,
			#a9d888 66%,
			#8fc46e 100%
		);
		padding: 0.4rem 0.65rem 0.85rem;
	}

	.vr-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.vr-sun {
		position: absolute;
		top: 0.55rem;
		right: 2.1rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: pos-sun-pulse 3.6s ease-in-out infinite;
	}

	@keyframes pos-sun-pulse {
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

	.vr-cloud {
		position: absolute;
		top: 1.35rem;
		left: 38%;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: pos-cloud-drift 12s ease-in-out infinite alternate;
	}

	@keyframes pos-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	.vr-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: pos-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.vr-butterfly::before,
	.vr-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.vr-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.vr-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	@keyframes pos-butterfly-flutter {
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

	.vr-butterfly-1 {
		top: 2.1rem;
		left: 31%;
	}

	.vr-butterfly-2 {
		top: 1.1rem;
		left: 55%;
		animation-delay: -1.2s;
		animation-duration: 3.3s;
	}

	.vr-trellis {
		position: absolute;
		top: 0.3rem;
		left: 0.3rem;
		right: 0.3rem;
		height: 5.3rem;
		z-index: 1;
		pointer-events: none;
	}

	.vr-cross {
		position: absolute;
		left: 0.2rem;
		right: 0.2rem;
		height: 0.3rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #cf9552, #b07436);
		box-shadow: 0 0.1rem 0 rgba(120, 76, 32, 0.35);
	}

	.vr-cross-top {
		top: 0.85rem;
	}

	.vr-cross-bottom {
		top: 4.8rem;
	}

	.vr-lattice {
		position: absolute;
		top: 1.1rem;
		height: 4rem;
		width: 0.28rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #cf9552, #b07436);
		box-shadow: 0.08rem 0 0 rgba(120, 76, 32, 0.28);
	}

	.vr-lattice-1 {
		left: 28%;
		transform: rotate(24deg);
	}

	.vr-lattice-2 {
		left: 50%;
		transform: rotate(-24deg);
	}

	.vr-lattice-3 {
		left: 72%;
		transform: rotate(24deg);
	}

	.vr-post {
		position: absolute;
		top: 0.3rem;
		bottom: 0.7rem;
		width: 0.5rem;
		z-index: 2;
		background: linear-gradient(90deg, #cf9552, #a86d34);
		border-radius: 0.25rem;
		box-shadow: 0 0.15rem 0.3rem rgba(80, 45, 15, 0.2);
	}

	.vr-post-l {
		left: 0.35rem;
	}

	.vr-post-r {
		right: 0.35rem;
	}

	.vr-top {
		position: relative;
		height: 5.35rem;
		z-index: 3;
	}

	.vr-bunny {
		position: absolute;
		z-index: 3;
		top: 0.15rem;
		left: 1.2rem;
		width: 4.6rem;
		height: 4.6rem;
	}

	.vr-bunny-face {
		display: block;
		width: 100%;
		height: 100%;
	}

	.vr-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.vr-hat {
		position: absolute;
		left: 50%;
		top: -0.08rem;
		z-index: 2;
		width: 3.2rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(ellipse at 50% 62%, #f7d98a 0 55%, #e9bd62 56% 100%);
		box-shadow: 0 0.1rem 0 #c99a4a;
		transform: translateX(-50%) rotate(-3deg);
		pointer-events: none;
	}

	.vr-hat::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.48rem;
		width: 1.6rem;
		height: 0.95rem;
		border-radius: 0.7rem 0.7rem 0.2rem 0.2rem;
		background: linear-gradient(#f7d98a, #e9bd62);
		transform: translateX(-50%);
	}

	.vr-hat::after {
		content: '';
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		bottom: 0.26rem;
		height: 0.2rem;
		border-radius: 999px;
		background: #e4574f;
	}

	.vr-bunny.hop {
		animation: pos-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes pos-bunny-hop {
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

	.vr-leaf {
		position: absolute;
		z-index: 4;
		width: 1.1rem;
		height: 0.6rem;
		border-radius: 999px 0 999px 0;
		background: #5da85f;
		transform-origin: left center;
		animation: pos-leaf-sway 3.2s ease-in-out infinite;
		pointer-events: none;
	}

	.vr-leaf-1 {
		top: 0.55rem;
		left: 27%;
	}

	.vr-leaf-2 {
		top: 4.55rem;
		left: 46%;
		background: #6bb86c;
		animation-delay: -1.1s;
	}

	.vr-leaf-3 {
		top: 0.9rem;
		right: 23%;
		background: #6bb86c;
		animation-delay: -0.6s;
	}

	@keyframes pos-leaf-sway {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(8deg);
		}
	}

	.vr-row {
		position: relative;
		z-index: 3;
		margin-top: 0.3rem;
	}

	.vr-baskets {
		position: relative;
		padding-top: 0.8rem;
	}

	.vr-beam {
		position: absolute;
		top: 0;
		left: -0.3rem;
		right: -0.3rem;
		height: 0.62rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow:
			0 0.18rem 0 #8a5726,
			0 0.3rem 0.45rem rgba(80, 45, 15, 0.2);
	}

	.vr-fruits {
		max-width: 34rem;
		margin: 0 auto;
	}

	.vr-fruit {
		border-radius: 0.95rem 0.95rem 1.7rem 1.7rem;
		border: 2px solid #b07436;
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.2) 0 3px, transparent 3px 8px),
			linear-gradient(180deg, #f6dfbc 0%, #e5b87d 46%, #c88d4c 100%);
		box-shadow:
			inset 0 0.2rem 0.35rem rgba(255, 244, 225, 0.6),
			0 0.25rem 0.45rem rgba(80, 45, 15, 0.2);
	}

	.vr-fruit::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.74rem;
		width: 2px;
		height: 0.74rem;
		background: #9a6a3a;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.vr-fruit .pos-fruit-art {
		width: 88%;
		height: 86%;
	}

	.vr-fruit.good,
	.vr-fruit.wrong {
		border-color: transparent;
	}

	.vr-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.6rem;
		z-index: 4;
		pointer-events: none;
	}

	.vr-bloom {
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

	.vr-bloom-1 {
		left: 1.1rem;
		bottom: 0.35rem;
	}

	.vr-bloom-2 {
		right: 1.1rem;
		bottom: 0.35rem;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.pos-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.pos-win-art {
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

	.pos-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.pos-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pos-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.pos-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.pos-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.pos-prompt {
			font-size: 1.32rem;
		}

		.pos-helper {
			font-size: 0.84rem;
		}

		.pos-stage {
			border-radius: 1.15rem;
		}

		.pos-fruit {
			border-radius: 0.75rem;
		}

		.pos-label {
			font-size: 0.6rem;
			padding: 0.12rem 0.36rem;
		}

		.pos-arrow {
			min-width: 1.4rem;
			height: 1.4rem;
			font-size: 0.82rem;
		}

		.vr-stage {
			padding: 0.3rem 0.45rem 0.75rem;
		}

		.vr-top {
			height: 4.45rem;
		}

		.vr-bunny {
			top: 0.25rem;
			left: 0.5rem;
			width: 3.5rem;
			height: 3.5rem;
		}

		.vr-hat {
			width: 2.4rem;
			height: 0.88rem;
		}

		.vr-hat::before {
			width: 1.2rem;
			height: 0.72rem;
			top: -0.38rem;
		}

		.vr-sun {
			top: 0.5rem;
			right: 1.15rem;
			width: 2.15rem;
			height: 2.15rem;
		}

		.vr-cloud {
			top: 1.2rem;
			left: 36%;
			width: 2.6rem;
			height: 0.78rem;
		}

		.vr-butterfly-1 {
			top: 2.4rem;
			left: 37%;
		}

		.vr-butterfly-2 {
			top: 1.2rem;
			left: 63%;
		}

		.vr-trellis {
			height: 4.4rem;
		}

		.vr-cross-top {
			top: 0.7rem;
		}

		.vr-cross-bottom {
			top: 3.95rem;
		}

		.vr-lattice {
			top: 0.95rem;
			height: 3.3rem;
			width: 0.24rem;
		}

		.vr-leaf {
			width: 0.9rem;
			height: 0.5rem;
		}

		.vr-leaf-1 {
			top: 0.5rem;
			left: 32%;
		}

		.vr-leaf-2 {
			top: 3.65rem;
			left: 48%;
		}

		.vr-leaf-3 {
			top: 0.8rem;
			right: 27%;
		}

		.vr-baskets {
			padding-top: 0.72rem;
		}

		.vr-fruit {
			border-radius: 0.7rem 0.7rem 1.3rem 1.3rem;
		}

		.vr-fruit::before {
			top: -0.66rem;
			height: 0.66rem;
		}

		.vr-bloom {
			width: 0.7rem;
			height: 0.7rem;
			box-shadow:
				0.36rem 0 0 -0.11rem #ffffff,
				-0.36rem 0 0 -0.11rem #ffffff,
				0 0.36rem 0 -0.11rem #ffffff,
				0 -0.36rem 0 -0.11rem #ffffff;
		}

		.pos-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.pos-wrap *,
		.pos-wrap *::before,
		.pos-wrap *::after {
			transition-duration: 0s !important;
		}

		.vr-sun,
		.vr-cloud,
		.vr-butterfly,
		.vr-leaf,
		.vr-bunny.hop,
		.pos-fruit.good,
		.pos-fruit.wrong,
		.pos-fruit.glow,
		.pos-arrow,
		.pos-label,
		.pos-burst,
		.pos-spark,
		.pos-win-art,
		.pos-win-cue :global(svg) {
			animation: none !important;
		}

		.pos-burst {
			display: none !important;
		}

		.pos-fruit.good,
		.pos-fruit.wrong,
		.vr-bunny.hop {
			transform: none !important;
		}
	}
</style>
