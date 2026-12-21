<script lang="ts">
	/**
	 * Heavy or light — Seesaw park.
	 * A sunny playground with sun, clouds, a kite, butterflies, a leafy tree,
	 * bushes, flowers and Bunny as playmate. A wooden seesaw rocks on a log pivot
	 * and its two seats hold the round's two objects (left and right). Tap the
	 * seat that matches the question (heavier or lighter): the plank tips so the
	 * heavier side sinks (the lighter side rises on a light ask), the chosen seat
	 * gets a honey ring, six sparks fly and Bunny hops. The helper turns green
	 * ("Yes!"), the cheer plays and the current pip waits empty through the
	 * 1040 ms hold, then fills with a check and advances the round or wins. A
	 * wrong seat wobbles coral with "Try again!" and locks the seesaw for 900 ms
	 * (misses counted, no fail state). Hints arrive after 20 s idle or with
	 * "? Help": stage 1 shows the seesaw hint, stage 2 highlights the answer
	 * seat in honey.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_WEIGHT_LEVEL,
		WEIGHT_ROUNDS,
		correctSide,
		getWeightLevel,
		pickRounds,
		type WeightObjectId,
		type WeightRound,
		type WeightSide
	} from '#lib/heavy-light.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import WeightArt from '#lib/components/WeightArt.svelte';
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
	const SIDES: WeightSide[] = ['left', 'right'];

	let rounds = $state<WeightRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let pickedSide = $state<WeightSide | null>(null);
	let wrongSide = $state<WeightSide | null>(null);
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
	const config = $derived(getWeightLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const phase = $derived<'answer' | 'done'>(won ? 'done' : 'answer');
	const boardNumber = $derived(
		rounds !== null ? (won ? rounds.length : Math.min(roundIndex + 1, rounds.length)) : 1
	);
	const answerSide = $derived(current && config ? correctSide(current, config.ask) : null);
	const heavySide = $derived(current ? correctSide(current, 'heavy') : null);
	const seesawTilt = $derived(correct && heavySide ? (heavySide === 'left' ? -9 : 9) : 0);
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const hintSide = $derived(
		stage === 2 && feedback === null && !won && current !== null ? answerSide : null
	);
	const promptLead = $derived(
		config?.ask === 'light' ? m.heavy_light_prompt_lead() : m.heavy_prompt_lead()
	);
	const promptWord = $derived(
		config?.ask === 'light' ? m.heavy_light_prompt_word() : m.heavy_prompt_word()
	);
	const promptTail = $derived(
		config?.ask === 'light' ? m.heavy_light_prompt_tail() : m.heavy_prompt_tail()
	);
	const promptText = $derived(`${promptLead}${promptWord}${promptTail}`);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/heavy-light', { locale }));
	const nextHref = $derived(localizeHref(`/play/heavy-light/${levelNumber + 1}`, { locale }));

	function labelFor(object: WeightObjectId): string {
		if (object === 'feather') return m.heavy_feather();
		if (object === 'balloon') return m.heavy_balloon();
		if (object === 'leaf') return m.heavy_leaf();
		if (object === 'cotton') return m.heavy_cotton();
		if (object === 'apple') return m.heavy_apple();
		if (object === 'book') return m.heavy_book();
		if (object === 'shoe') return m.heavy_shoe();
		if (object === 'rock') return m.heavy_rock();
		if (object === 'brick') return m.heavy_brick();
		return m.heavy_weight();
	}

	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		return () => query.removeEventListener('change', onChange);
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
		pickedSide = null;
		wrongSide = null;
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
		const picked = pickRounds(config);
		rounds = picked;
		roundIndex = 0;
		pips = Array.from({ length: picked.length }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: WEIGHT_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['heavy-light'].cleared, levelNumber);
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

	function answer(side: WeightSide): void {
		if (!alive || won || rounds === null || current === null || !config || feedback !== null)
			return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (side === correctSide(current, config.ask)) {
			clearWrongTimer();
			wrongSide = null;
			pickedSide = side;
			feedback = 'correct';
			playSfx('correct');
			const lastRound = roundAtAnswer + 1 >= snapshot.length;
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, slot) => (slot === roundAtAnswer ? true : done));
				resetMarks();
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'heavy-light', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtAnswer + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			pickedSide = null;
			wrongSide = side;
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

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.heavy_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="sw-prompt">…</p>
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
	<div
		class="card sw-card"
		data-phase={phase}
		data-board={boardNumber}
		data-feedback={feedback ?? ''}
	>
		{#if won}
			<div
				class="sw-stage sw-done-stage"
				data-phase="done"
				data-board={rounds?.length ?? WEIGHT_ROUNDS}
				data-ask=""
				data-answer=""
				data-left=""
				data-right=""
				data-heavy=""
				data-feedback=""
				data-misses={misses}
				data-stage={stage}
				data-reduced={reduced ? 'true' : 'false'}
			>
				<Confetti />
				<div class="win sw-win" data-win>
					<div class="sw-win-art" aria-hidden="true">
						<span class="sw-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="sw-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{m.levelComplete()}</h2>
					<p class="cheer">{m.cheer()}</p>
					<div class="sw-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					{#if levelNumber >= MAX_WEIGHT_LEVEL}
						<p class="sw-win-finish">{m.finishGame()}</p>
					{/if}
					<div class="actions">
						{#if levelNumber < MAX_WEIGHT_LEVEL}
							<a class="btn" href={nextHref}>{m.nextLevel()}</a>
						{/if}
						<button class="btn secondary" type="button" onclick={startLevel}>
							{m.replay()}
						</button>
						<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
					</div>
				</div>
			</div>
		{:else}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			{#if current && rounds}
				<div class="sw-wrap">
					<p class="sw-prompt">
						{promptLead}<strong class="sw-prompt-word">{promptWord}</strong>{promptTail}
					</p>
					<p
						class="sw-helper feedback"
						class:good={correct}
						class:retry={wrongActive}
						aria-live="polite"
					>
						{#if correct}
							{m.correctTap()}
						{:else if wrongActive}
							{m.tryAgain()}
						{:else}
							{m.heavy_seesaw_hint()}
						{/if}
					</p>
					<div class="sw-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span
								class="sw-pip"
								class:full={done}
								data-pip={index}
								data-full={done ? 'true' : 'false'}
							></span>
						{/each}
					</div>

					<div
						class="sw-stage"
						class:good={correct}
						class:wrong={wrongActive}
						data-phase={phase}
						data-board={boardNumber}
						data-ask={config.ask}
						data-answer={answerSide ?? ''}
						data-left={current.left}
						data-right={current.right}
						data-heavy={heavySide ?? ''}
						data-feedback={feedback ?? ''}
						data-filled={correct ? 'true' : 'false'}
						data-misses={misses}
						data-stage={stage}
						data-reduced={reduced ? 'true' : 'false'}
					>
						{#key roundIndex}
							<div class="sw-scene" aria-hidden="true">
								<span class="sw-sun"></span>
								<span class="sw-cloud sw-cloud-1"></span>
								<span class="sw-cloud sw-cloud-2"></span>
								<span class="sw-kite"></span>
								<span class="sw-butterfly sw-butterfly-1"></span>
								<span class="sw-butterfly sw-butterfly-2"></span>
							</div>
							<div class="sw-tree" aria-hidden="true">
								<span class="sw-trunk"></span>
								<span class="sw-canopy sw-canopy-1"></span>
								<span class="sw-canopy sw-canopy-2"></span>
								<span class="sw-canopy sw-canopy-3"></span>
							</div>
							<span class="sw-bush sw-bush-1" aria-hidden="true"></span>
							<span class="sw-bush sw-bush-2" aria-hidden="true"></span>
							<div class="sw-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
							<div class="sw-seesaw" role="group" aria-label={promptText}>
								<span class="sw-ground" aria-hidden="true"></span>
								<span class="sw-shadow" aria-hidden="true"></span>
								<span class="sw-pivot" aria-hidden="true"></span>
								<div
									class="sw-plank"
									class:tipped={correct}
									data-tilt={seesawTilt}
									style={`--tilt:${seesawTilt}deg`}
								>
									{#each SIDES as side, i (side)}
										{@const object = side === 'left' ? current.left : current.right}
										{@const chosen = correct && side === answerSide}
										{@const missed = wrongActive && side === wrongSide}
										{@const hinted = hintSide === side}
										<button
											type="button"
											class="sw-seat"
											class:good={chosen}
											class:wrong={missed}
											class:hint={hinted}
											data-side={side}
											data-object={object}
											disabled={busy}
											aria-label={labelFor(object)}
											onclick={() => answer(side)}
										>
											<span class="weight-thumb big sw-thumb" aria-hidden="true">
												<WeightArt {object} {i} />
											</span>
											<span class="sw-label">{labelFor(object)}</span>
											{#if chosen && !reduced}
												<span class="sw-burst" aria-hidden="true">
													{#each SPARKS as spark, sparkIndex (sparkIndex)}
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
							</div>
							<span class="sw-flower sw-flower-1" aria-hidden="true"></span>
							<span class="sw-flower sw-flower-2" aria-hidden="true"></span>
						{/key}
					</div>

					{#if hintsVisible}
						<div class="hint-box sw-hint">
							{#if stage === 1}
								{m.heavy_seesaw_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="sw-prompt">…</p>
			{/if}
		{/if}
	</div>
{/if}

<style>
	.sw-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.sw-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.sw-prompt-word {
		color: #b4651a;
	}

	.sw-helper {
		width: fit-content;
		max-width: 100%;
		min-height: 0;
		margin: 0.45rem auto 0.1rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.92rem;
		font-weight: 700;
		line-height: 1.35;
		text-align: center;
		transition:
			background 160ms ease,
			color 160ms ease,
			border-color 160ms ease;
	}

	.sw-helper.good {
		background: #eef9ea;
		border-color: #b9e0b4;
		color: #2d6b32;
	}

	.sw-helper.retry {
		background: #fdecea;
		border-color: #f2b8b3;
		color: #b93a34;
	}

	.sw-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		width: fit-content;
		margin: 0.5rem auto 0.65rem;
		padding: 0.3rem 0.55rem;
		border-radius: 0.7rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.sw-pip {
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.sw-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: scale(1.05);
	}

	.sw-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.86rem;
		font-weight: 900;
	}

	.sw-hint {
		margin-top: 0.85rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.sw-stage.sw-done-stage {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.4rem;
	}

	.sw-win {
		padding: 0.6rem 0.7rem 1rem;
	}

	.sw-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 11rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 3px dashed #c99a5e;
		box-shadow:
			inset 0 0 0 4px #fffdf7,
			0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.sw-win-cue {
		display: grid;
		place-items: center;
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
		font-size: 1.15rem;
		line-height: 1;
	}

	.sw-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.sw-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	.sw-win h2 {
		margin: 0 0 0.35rem;
		font-size: 2rem;
	}

	.sw-win-finish {
		margin: 0.25rem 0 0;
		font-weight: 700;
	}

	/* ── Seesaw park stage ────────────────────────────────────────────────── */
	.sw-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		overflow: clip;
		isolation: isolate;
		border: 2.5px solid #e6d3b4;
		user-select: none;
		transition: box-shadow 160ms ease;
		background: linear-gradient(
			180deg,
			#b9e0fb 0%,
			#dff1ff 24%,
			#d9f0ff 42%,
			#a9d888 58%,
			#7fb85e 100%
		);
		padding: 0.4rem 0.55rem 0.75rem;
		min-height: 20.5rem;
	}

	.sw-stage.good {
		box-shadow: inset 0 0 0 3px rgba(111, 191, 115, 0.5);
	}

	.sw-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.42);
	}

	.sw-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.sw-sun {
		position: absolute;
		top: 0.65rem;
		right: 1.4rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: sw-sun-pulse 3.6s ease-in-out infinite;
	}

	.sw-cloud {
		position: absolute;
		width: 3.8rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.2rem 0.32rem 0 -0.2rem #ffffff,
			-1rem 0.32rem 0 -0.3rem #ffffff;
		animation: sw-cloud-drift 11s ease-in-out infinite alternate;
	}

	.sw-cloud-1 {
		top: 1.05rem;
		left: 24%;
	}

	.sw-cloud-2 {
		top: 2.2rem;
		left: 46%;
		width: 2.7rem;
		height: 0.78rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.sw-kite {
		position: absolute;
		top: 1.1rem;
		left: 62%;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 0.2rem 0.2rem 0.5rem 0.5rem;
		background: linear-gradient(135deg, #f5a623 0 50%, #e4574f 50% 100%);
		border: 2px solid #fff7ec;
		box-shadow: 0 0.2rem 0.4rem rgba(80, 50, 20, 0.2);
		transform-origin: 50% 100%;
		animation: sw-kite-sway 3.2s ease-in-out infinite;
	}

	.sw-kite::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 100%;
		width: 2px;
		height: 1.5rem;
		background: #c58a4d;
		transform: translateX(-50%) rotate(12deg);
		transform-origin: top center;
	}

	.sw-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: sw-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.sw-butterfly::before,
	.sw-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.sw-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.sw-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.sw-butterfly-1 {
		top: 2.9rem;
		left: 33%;
	}

	.sw-butterfly-2 {
		top: 1.5rem;
		left: 49%;
		animation-delay: -1.2s;
		animation-duration: 3.3s;
	}

	.sw-ground {
		position: absolute;
		left: -0.55rem;
		right: -0.55rem;
		bottom: 0;
		height: 3.1rem;
		background: linear-gradient(#8fc46e, #79b25a);
		z-index: 1;
		pointer-events: none;
	}

	.sw-tree {
		position: absolute;
		right: 0.6rem;
		bottom: 2.4rem;
		width: 4.8rem;
		height: 6.2rem;
		z-index: 1;
		pointer-events: none;
	}

	.sw-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.8rem;
		height: 2.7rem;
		transform: translateX(-50%);
		border-radius: 0.3rem;
		background: linear-gradient(90deg, #b07436, #8a5726);
	}

	.sw-canopy {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #8fd07a, #5da85f 72%);
		box-shadow: inset 0 -0.2rem 0.3rem rgba(45, 90, 45, 0.25);
	}

	.sw-canopy-1 {
		left: 0.35rem;
		top: 0.9rem;
		width: 2.5rem;
		height: 2.4rem;
	}

	.sw-canopy-2 {
		right: 0.25rem;
		top: 0.65rem;
		width: 2.7rem;
		height: 2.6rem;
	}

	.sw-canopy-3 {
		left: 1.2rem;
		top: 0;
		width: 2.5rem;
		height: 2.3rem;
	}

	.sw-bush {
		position: absolute;
		bottom: 2.35rem;
		width: 4.4rem;
		height: 1.8rem;
		border-radius: 999px 999px 0.6rem 0.6rem;
		background: radial-gradient(circle at 35% 30%, #8fd07a, #64aa5c 75%);
		z-index: 1;
		pointer-events: none;
	}

	.sw-bush-1 {
		left: 0.4rem;
	}

	.sw-bush-2 {
		right: 5.6rem;
		width: 3.2rem;
		height: 1.4rem;
		background: radial-gradient(circle at 35% 30%, #9edb88, #6bb262 75%);
	}

	.sw-bunny {
		position: absolute;
		top: 0.8rem;
		left: 1rem;
		width: 3.9rem;
		height: 3.9rem;
		z-index: 4;
	}

	.sw-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sw-bunny.hop {
		animation: sw-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sw-seesaw {
		position: relative;
		z-index: 3;
		max-width: 32rem;
		height: 14.8rem;
		margin: 1.7rem auto 0;
	}

	.sw-seesaw .sw-ground {
		z-index: 0;
	}

	.sw-shadow {
		position: absolute;
		left: 50%;
		bottom: 2.65rem;
		width: 11rem;
		height: 1.1rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: rgba(45, 80, 35, 0.24);
		pointer-events: none;
	}

	.sw-pivot {
		position: absolute;
		left: 50%;
		bottom: 2.95rem;
		width: 2.7rem;
		height: 2.2rem;
		transform: translateX(-50%);
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		background: linear-gradient(90deg, #c58a4d, #9a6330);
		z-index: 2;
	}

	.sw-plank {
		position: absolute;
		left: 4%;
		right: 4%;
		bottom: 4.6rem;
		height: 1.5rem;
		border-radius: 0.75rem;
		background: linear-gradient(180deg, #e2b376, #b97c42);
		box-shadow:
			0 0.25rem 0 #8a5726,
			0 0.45rem 0.7rem rgba(80, 45, 15, 0.25);
		transform-origin: 50% 50%;
		transform: rotate(var(--tilt, 0deg));
		animation: sw-rock 3.2s ease-in-out infinite;
		transition: transform 340ms cubic-bezier(0.3, 1.4, 0.5, 1);
		z-index: 2;
	}

	.sw-plank.tipped {
		animation: none;
		transform: rotate(var(--tilt, 0deg));
	}

	.sw-seat {
		position: absolute;
		bottom: calc(100% - 0.3rem);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
		min-width: 7.2rem;
		min-height: 5.8rem;
		padding: 0.4rem 0.6rem 0.5rem;
		border-radius: 1.15rem;
		border: 2px solid #f0dcb8;
		background: linear-gradient(180deg, #fffdf7, #fff4dc);
		box-shadow:
			0 0.28rem 0 #d9b982,
			0 0.45rem 0.7rem rgba(80, 55, 20, 0.2);
		color: inherit;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
		z-index: 3;
	}

	.sw-seat[data-side='left'] {
		left: -0.3rem;
	}

	.sw-seat[data-side='right'] {
		right: -0.3rem;
	}

	.sw-seat:not(:disabled):hover {
		transform: translateY(-2px);
	}

	.sw-seat:disabled {
		cursor: default;
	}

	.sw-seat::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 100%;
		width: 0.42rem;
		height: 1.15rem;
		transform: translateX(-50%);
		background: linear-gradient(90deg, #c58a4d, #9a6330);
		border-radius: 0 0 0.2rem 0.2rem;
		z-index: -1;
	}

	.sw-seat .sw-thumb {
		display: block;
		flex: none;
	}

	.sw-seat .sw-thumb :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sw-label {
		display: inline-block;
		padding: 0.1rem 0.55rem;
		border-radius: 999px;
		border: 1.5px solid #eed9b4;
		background: #fff7e6;
		color: var(--ink);
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1.3;
		white-space: nowrap;
		pointer-events: none;
	}

	.sw-seat.good {
		z-index: 6;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: sw-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sw-seat.wrong {
		z-index: 6;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: sw-wobble 420ms ease-in-out 1;
	}

	.sw-seat.good,
	.sw-seat.wrong {
		transform: none;
	}

	.sw-seat.hint {
		z-index: 4;
		border-color: #c9861a;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.34),
			0 0 1.2rem rgba(245, 166, 35, 0.5);
		animation: sw-hint-pulse 1.15s ease-in-out infinite alternate;
	}

	.sw-burst {
		position: absolute;
		left: 50%;
		top: 44%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 8;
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

	.sw-flower {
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

	.sw-flower-1 {
		left: 1rem;
		bottom: 0.5rem;
		animation: sw-flower-sway 3.4s ease-in-out infinite;
	}

	.sw-flower-2 {
		right: 6.4rem;
		bottom: 0.55rem;
		animation: sw-flower-sway 3.4s ease-in-out infinite -1.2s;
	}

	@keyframes sw-sun-pulse {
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

	@keyframes sw-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes sw-kite-sway {
		0%,
		100% {
			transform: translate(0, 0) rotate(-7deg);
		}
		50% {
			transform: translate(0.25rem, -0.28rem) rotate(8deg);
		}
	}

	@keyframes sw-butterfly-flutter {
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

	@keyframes sw-flower-sway {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(7deg);
		}
	}

	@keyframes sw-rock {
		0%,
		100% {
			transform: rotate(-2.4deg);
		}
		50% {
			transform: rotate(2.4deg);
		}
	}

	@keyframes sw-hop {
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

	@keyframes sw-wobble {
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

	@keyframes sw-hint-pulse {
		from {
			box-shadow:
				0 0 0 0.24rem #f5a623,
				0 0 0 0.44rem rgba(245, 166, 35, 0.3),
				0 0 0.8rem rgba(245, 166, 35, 0.35);
		}
		to {
			box-shadow:
				0 0 0 0.26rem #f5a623,
				0 0 0 0.5rem rgba(245, 166, 35, 0.42),
				0 0 1.4rem rgba(245, 166, 35, 0.6);
		}
	}

	/* ── Mobile ───────────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.sw-prompt {
			font-size: 1.48rem;
		}

		.sw-helper {
			font-size: 0.85rem;
			padding: 0.32rem 0.7rem;
		}

		.sw-stage {
			min-height: 18.6rem;
			padding: 0.3rem 0.45rem 0.65rem;
			border-radius: 1.15rem;
		}

		.sw-sun {
			top: 0.6rem;
			right: 1rem;
			width: 2.1rem;
			height: 2.1rem;
		}

		.sw-cloud-1 {
			top: 0.95rem;
			left: 25%;
			width: 2.9rem;
			height: 0.85rem;
		}

		.sw-cloud-2 {
			top: 2rem;
			left: 45%;
			width: 2.1rem;
			height: 0.65rem;
		}

		.sw-kite {
			top: 1rem;
			left: 61%;
			width: 1.15rem;
			height: 1.15rem;
		}

		.sw-butterfly-1 {
			top: 2.7rem;
			left: 36%;
		}

		.sw-butterfly-2 {
			top: 1.4rem;
			left: 52%;
		}

		.sw-bunny {
			top: 0.75rem;
			left: 0.55rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.sw-tree {
			right: 0.25rem;
			bottom: 2.2rem;
			width: 3.9rem;
			height: 5.1rem;
		}

		.sw-canopy-1 {
			left: 0.25rem;
			top: 0.75rem;
			width: 2rem;
			height: 1.9rem;
		}

		.sw-canopy-2 {
			right: 0.15rem;
			top: 0.5rem;
			width: 2.2rem;
			height: 2.1rem;
		}

		.sw-canopy-3 {
			left: 1rem;
			top: 0;
			width: 2rem;
			height: 1.9rem;
		}

		.sw-trunk {
			width: 0.65rem;
			height: 2.2rem;
		}

		.sw-bush-1 {
			left: 0.25rem;
			bottom: 2.15rem;
			width: 3.4rem;
			height: 1.4rem;
		}

		.sw-bush-2 {
			right: 4.4rem;
			bottom: 2.15rem;
			width: 2.6rem;
			height: 1.15rem;
		}

		.sw-seesaw {
			height: 13.2rem;
			margin-top: 1.25rem;
		}

		.sw-pivot {
			bottom: 2.65rem;
			width: 2.2rem;
			height: 1.85rem;
		}

		.sw-plank {
			bottom: 4.15rem;
			height: 1.35rem;
		}

		.sw-shadow {
			bottom: 2.35rem;
			width: 9rem;
		}

		.sw-seat {
			min-width: 6.1rem;
			min-height: 5.2rem;
			gap: 0.2rem;
			padding: 0.32rem 0.4rem 0.42rem;
			border-radius: 1rem;
		}

		.sw-seat .sw-thumb {
			width: 4.1rem;
			height: 4.1rem;
		}

		.sw-seat[data-side='left'] {
			left: -0.15rem;
		}

		.sw-seat[data-side='right'] {
			right: -0.15rem;
		}

		.sw-seat::after {
			height: 0.9rem;
		}

		.sw-flower {
			width: 0.7rem;
			height: 0.7rem;
			box-shadow:
				0.36rem 0 0 -0.11rem #ffffff,
				-0.36rem 0 0 -0.11rem #ffffff,
				0 0.36rem 0 -0.11rem #ffffff,
				0 -0.36rem 0 -0.11rem #ffffff;
		}

		.sw-flower-1 {
			left: 0.5rem;
			bottom: 0.45rem;
		}

		.sw-flower-2 {
			right: 4.9rem;
			bottom: 0.45rem;
		}

		.sw-label {
			font-size: 0.74rem;
			padding: 0.08rem 0.42rem;
		}

		.sw-win-art {
			width: 10rem;
		}

		.sw-win-cue {
			width: 4rem;
			height: 4rem;
		}

		.sw-win h2 {
			font-size: 1.65rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.sw-card :where(*),
		.sw-card :where(*)::before,
		.sw-card :where(*)::after,
		.sw-pip,
		.sw-win-art,
		.sw-win-cue :global(svg) {
			animation: none !important;
			transition: none !important;
		}

		.sw-burst {
			display: none !important;
		}

		.sw-seat:not(:disabled):hover,
		.sw-seat:not(:disabled):active {
			transform: none;
		}
	}
</style>
