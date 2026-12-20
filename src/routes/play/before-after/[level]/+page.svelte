<script lang="ts">
	/**
	 * Before or after — Missing-letter train.
	 * A sunny countryside station turns "what comes before or after?" into a
	 * three-wagon letter train: for a before question the wagons read
	 * [?] [letter] [letter+1]; for an after question they read
	 * [letter−1] [letter] [?]. The empty wagon is dashed with a ←/→ pennant,
	 * the stationmaster bunny waits on the platform and the platform tickets
	 * (option letters) are the answers. Tapping the right ticket fills the
	 * empty wagon green with the answer, chugs the engine with puffs, turns
	 * the signal green, pops a honey ribbon (letter → answer), six sparks and
	 * the cheer, then holds 1040 ms while the pip waits empty before filling
	 * and advancing. A wrong ticket wobbles coral for a 900 ms lock (no fail
	 * state, misses counted). Hints arrive after 20 s idle or with ? Help:
	 * stage 1 shows the detailed train hint, stage 2 glows the right ticket.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		BEF_ROUNDS,
		MAX_BEF_LEVEL,
		getBefLevel,
		letterAt,
		pickRounds,
		type BefCasing,
		type BefRound,
		type BefSide
	} from '#lib/before-after.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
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

	interface Wagon {
		index: number;
		text: string;
		role: BefSide | 'anchor';
		empty: boolean;
		/** True when the context neighbour falls outside A..Z (after with A/a). */
		out: boolean;
	}

	let rounds = $state<BefRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let rightValue = $state<string | null>(null);
	let wrongValue = $state<string | null>(null);
	let filled = $state<'before' | 'after' | 'none'>('none');
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getBefLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const correct = $derived(feedback === 'correct' && rightValue !== null);
	const promptText = $derived(
		current ? (current.side === 'before' ? m.bef_prompt_before() : m.bef_prompt_after()) : ''
	);
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const hintOption = $derived(
		stage === 2 && feedback === null && !won && current !== null ? current.answer : null
	);

	const wagons = $derived.by<Wagon[]>(() => {
		if (!current || !config) return [];
		const focus = current.letter.toUpperCase().charCodeAt(0) - 65;
		const casing: BefCasing = config.casing;
		const neighbour = (index: number): { text: string; out: boolean } => {
			if (index < 0 || index > 25) return { text: '★', out: true };
			return { text: letterAt(index, casing), out: false };
		};
		if (current.side === 'before') {
			const after = neighbour(focus + 1);
			return [
				{ index: 0, text: '?', role: 'before', empty: true, out: false },
				{ index: 1, text: current.letter, role: 'anchor', empty: false, out: false },
				{ index: 2, text: after.text, role: 'after', empty: false, out: after.out }
			];
		}
		const before = neighbour(focus - 1);
		return [
			{ index: 0, text: before.text, role: 'before', empty: false, out: before.out },
			{ index: 1, text: current.letter, role: 'anchor', empty: false, out: false },
			{ index: 2, text: '?', role: 'after', empty: true, out: false }
		];
	});

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/before-after', { locale }));
	const nextHref = $derived(localizeHref(`/play/before-after/${levelNumber + 1}`, { locale }));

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
		rightValue = null;
		wrongValue = null;
		filled = 'none';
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
		rounds = pickRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: BEF_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: BEF_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['before-after'].cleared, levelNumber);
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

	function answer(value: string): void {
		if (!alive || won || rounds === null || current === null || busy) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (value === current.answer) {
			wrongValue = null;
			rightValue = value;
			feedback = 'correct';
			filled = current.side;
			playSfx('correct');
			const lastRound = roundAtAnswer + 1 >= snapshot.length;
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAtAnswer ? true : done));
				resetMarks();
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'before-after', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtAnswer + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			rightValue = null;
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

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.bef_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="ml-prompt">…</p>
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
		{#if current && rounds}
			<div class="ml-wrap">
				{#if !won}
					<p class="ml-prompt">{promptText}</p>
					<p class="ml-help-line">{m.bef_train_hint()}</p>
					<div class="ml-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="ml-pip" class:full={done}></span>
						{/each}
					</div>
				{/if}

				<div
					class="ml-stage"
					class:done={won}
					data-phase={won ? 'done' : 'answer'}
					data-board={won ? BEF_ROUNDS : roundIndex + 1}
					data-ask={current.side}
					data-letter={current.letter}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
					data-filled={filled}
				>
					{#if won}
						<Confetti />
						<div class="win">
							<div class="ml-win-art" aria-hidden="true">
								<span class="ml-win-cue"><FruitArt fruit="apple" i={0} /></span>
								<span class="ml-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
							</div>
							<h2>{m.levelComplete()}</h2>
							<p class="cheer">{m.cheer()}</p>
							<div class="ml-win-stars" aria-hidden="true">
								<span>★</span><span>★</span><span>★</span>
							</div>
							{#if levelNumber >= MAX_BEF_LEVEL}
								<p>{m.finishGame()}</p>
							{/if}
							<div class="actions">
								{#if levelNumber < MAX_BEF_LEVEL}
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
							<div class="ml-scene" aria-hidden="true">
								<span class="ml-sun"></span>
								<span class="ml-cloud c1"></span>
								<span class="ml-cloud c2"></span>
								<span class="ml-hill h1"></span>
								<span class="ml-hill h2"></span>
								<span class="ml-fence"></span>
							</div>
							<div class="ml-yard">
								<div class="ml-stationmaster" class:hop={correct} aria-hidden="true">
									<span class="ml-bunny-art"><BunnyFace emotion="happy" i={roundIndex} /></span>
									<span class="ml-cap"><i></i></span>
								</div>
								<div class="ml-train" class:chug={correct} aria-hidden="true">
									<div class="ml-engine">
										<span class="ml-cab"><i class="ml-cab-window"></i></span>
										<span class="ml-boiler">
											<i class="ml-band b1"></i>
											<i class="ml-band b2"></i>
											<i class="ml-lamp"></i>
										</span>
										<span class="ml-chimney"></span>
										<span class="ml-puffs">
											<i class="p1"></i><i class="p2"></i><i class="p3"></i>
										</span>
										<span class="ml-wheel w1"></span>
										<span class="ml-wheel w2"></span>
										<span class="ml-wheel w3"></span>
									</div>
									{#each wagons as wagon (wagon.index)}
										{@const isTarget = wagon.role === current.side}
										{@const showAnswer = correct && isTarget}
										{@const showEmpty = wagon.empty && !showAnswer}
										<div
											class="ml-wagon"
											class:w0={wagon.index === 0}
											class:w1={wagon.index === 1}
											class:w2={wagon.index === 2}
											class:anchor={wagon.role === 'anchor'}
											class:empty={showEmpty}
											class:good={showAnswer}
											class:out={wagon.out}
											data-wagon={wagon.index}
											data-role={wagon.role}
											data-empty={wagon.empty}
										>
											{#if showEmpty}
												<span class="ml-pennant">
													{current.side === 'before' ? '←' : '→'}
												</span>
											{/if}
											<span class="ml-roof"></span>
											<span class="ml-wagon-body">
												<span class="ml-wagon-letter">
													{showAnswer ? current.answer : wagon.text}
												</span>
											</span>
											{#if showAnswer}
												<span class="ml-burst">
													{#each SPARKS as spark, index (index)}
														<i
															class="ml-spark"
															style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
														></i>
													{/each}
												</span>
											{/if}
										</div>
									{/each}
								</div>
								<div class="ml-signal" class:go={correct} aria-hidden="true">
									<span class="ml-signal-post"></span>
									<span class="ml-light red"></span>
									<span class="ml-light green"></span>
								</div>
							</div>
							<div class="ml-platform" aria-hidden="true"><span>1</span></div>
							{#if correct}
								<span class="ml-ribbon" aria-hidden="true">
									{current.letter} → {current.answer}
								</span>
							{/if}
							<div class="ml-tickets" role="group" aria-label={promptText}>
								{#each current.options as option (option)}
									<button
										type="button"
										class="ml-option"
										class:good={correct && rightValue === option}
										class:wrong={feedback === 'wrong' && wrongValue === option}
										class:hint={hintOption === option}
										data-option={option}
										disabled={busy}
										aria-label={option}
										onclick={() => answer(option)}
									>
										<span class="ml-option-letter">{option}</span>
										{#if correct && rightValue === option}
											<span class="ml-check" aria-hidden="true">✓</span>
										{/if}
									</button>
								{/each}
							</div>
						{/key}
					{/if}
				</div>

				{#if !won}
					<p
						class="feedback ml-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					{#if hintsVisible}
						<div class="hint-box ml-hint">
							{#if stage === 1}
								{m.bef_train_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				{/if}
			</div>
		{:else}
			<p class="ml-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.ml-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.ml-prompt {
		width: fit-content;
		max-width: 100%;
		margin: 0.55rem auto 0.35rem;
		padding: 0.22rem 1.05rem;
		border-radius: 1.25rem;
		background: #fff3d6;
		border: 2px solid #f2d59e;
		color: #6b431c;
		font-weight: 800;
		font-size: 1.4rem;
		line-height: 1.3;
		text-align: center;
		box-sizing: border-box;
	}

	.ml-help-line {
		width: fit-content;
		max-width: 36rem;
		margin: 0 auto 0.1rem;
		padding: 0.28rem 0.9rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.86rem;
		font-weight: 700;
		line-height: 1.35;
		text-align: center;
	}

	.ml-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		margin: 0.55rem auto 0.6rem;
	}

	.ml-pip {
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #fffaf0;
		border: 0.2rem solid #e6c48c;
		box-sizing: border-box;
		box-shadow: inset 0 0.1rem 0.15rem rgba(120, 80, 20, 0.12);
		transition:
			background 220ms ease,
			border-color 220ms ease,
			transform 220ms ease,
			box-shadow 220ms ease;
	}

	.ml-pip.full {
		background: rgb(255, 214, 110);
		border-color: #e0a12c;
		transform: scale(1.08);
		box-shadow: 0 0 0 0.18rem rgba(245, 166, 35, 0.25);
	}

	.ml-feedback {
		min-height: 1.85rem;
		margin: 0.45rem 0 0.1rem;
		font-size: 1.3rem;
		line-height: 1.4;
	}

	.ml-hint {
		margin-top: 0.85rem;
	}

	/* ── Stage + scene ────────────────────────────────────────────────────── */
	.ml-stage {
		position: relative;
		overflow: hidden;
		border-radius: 1.4rem;
		border: 2px solid #b9d99a;
		box-sizing: border-box;
		padding: 0.7rem 0.75rem 0.8rem;
		min-height: 20.5rem;
		display: flex;
		flex-direction: column;
		background: linear-gradient(#bfe8ff 0%, #e9f7ff 45%, #d3efb6 45%, #a9dd7c 100%);
	}

	.ml-stage.done {
		min-height: 0;
		padding: 0.35rem 0.3rem 0.4rem;
		display: block;
		background: transparent;
		border-color: transparent;
		box-shadow: none;
	}

	.ml-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.ml-sun {
		position: absolute;
		top: 0.9rem;
		left: 1.3rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 70%);
		box-shadow:
			0 0 0 0.32rem rgba(255, 214, 74, 0.25),
			0 0 1.3rem rgba(255, 200, 60, 0.68);
		animation: ml-sun-pulse 3.4s ease-in-out infinite;
	}

	.ml-cloud {
		position: absolute;
		height: 1.05rem;
		border-radius: 999px;
		background: #fff;
		opacity: 0.93;
		animation: ml-cloud-drift 7s ease-in-out infinite alternate;
	}

	.ml-cloud::before,
	.ml-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #fff;
	}

	.ml-cloud.c1 {
		top: 1.2rem;
		left: 25%;
		width: 3rem;
	}

	.ml-cloud.c1::before {
		width: 1.5rem;
		height: 1.5rem;
		left: 0.5rem;
		top: -0.62rem;
	}

	.ml-cloud.c1::after {
		width: 1.1rem;
		height: 1.1rem;
		right: 0.55rem;
		top: -0.45rem;
	}

	.ml-cloud.c2 {
		top: 2.6rem;
		right: 11%;
		width: 2.4rem;
		height: 0.85rem;
		animation-duration: 8.5s;
		animation-direction: alternate-reverse;
	}

	.ml-cloud.c2::before {
		width: 1.15rem;
		height: 1.15rem;
		left: 0.4rem;
		top: -0.5rem;
	}

	.ml-cloud.c2::after {
		width: 0.85rem;
		height: 0.85rem;
		right: 0.4rem;
		top: -0.32rem;
	}

	.ml-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.ml-hill.h1 {
		left: -12%;
		bottom: 42%;
		width: 64%;
		height: 3.8rem;
		background: #b6e78c;
	}

	.ml-hill.h2 {
		right: -14%;
		bottom: 42%;
		width: 68%;
		height: 4.6rem;
		background: #a3de76;
	}

	.ml-fence {
		position: absolute;
		left: 3%;
		right: 3%;
		bottom: 43%;
		height: 1.5rem;
		background: repeating-linear-gradient(90deg, #fff7e8 0 0.32rem, transparent 0.32rem 0.92rem);
		opacity: 0.95;
	}

	.ml-fence::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 38%;
		height: 0.22rem;
		border-radius: 999px;
		background: #fff7e8;
	}

	/* ── Station yard: bunny, train, signal ───────────────────────────────── */
	.ml-yard {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.55rem;
		padding: 4.7rem 0.35rem 0;
	}

	.ml-stationmaster {
		position: relative;
		flex: none;
		width: 3.5rem;
		height: 4.5rem;
		margin-bottom: 0.1rem;
	}

	.ml-bunny-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ml-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ml-cap {
		position: absolute;
		left: 50%;
		top: 1.05rem;
		width: 1.75rem;
		height: 0.7rem;
		transform: translateX(-50%) rotate(-4deg);
		border-radius: 0.5rem 0.5rem 0.18rem 0.18rem;
		background: linear-gradient(#3f6fa8, #2c5486);
		border: 2px solid #224168;
		box-shadow: 0 0.1rem 0 rgba(30, 50, 80, 0.3);
		pointer-events: none;
	}

	.ml-cap i {
		position: absolute;
		left: -0.18rem;
		bottom: -0.2rem;
		width: 2rem;
		height: 0.28rem;
		border-radius: 999px;
		background: #224168;
	}

	.ml-cap::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.12rem;
		width: 0.34rem;
		height: 0.34rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #ffd66e;
		border: 1.5px solid #b9803b;
	}

	.ml-stationmaster.hop {
		animation: ml-hop 480ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.ml-train {
		position: relative;
		display: flex;
		align-items: flex-end;
		gap: 0.28rem;
		flex: none;
	}

	.ml-engine {
		position: relative;
		flex: none;
		width: 4.6rem;
		height: 4.2rem;
	}

	.ml-cab {
		position: absolute;
		left: 0;
		bottom: 0.72rem;
		width: 2.2rem;
		height: 2.75rem;
		border-radius: 0.5rem 0.5rem 0.18rem 0.18rem;
		background: linear-gradient(#e4574f, #c9423c);
		border: 0.14rem solid #a8322d;
		box-shadow: inset 0 -0.2rem 0 rgba(120, 30, 25, 0.25);
	}

	.ml-cab-window {
		position: absolute;
		left: 50%;
		top: 0.42rem;
		width: 1.05rem;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 0.28rem;
		background: linear-gradient(#e6f7ff, #bfe3ff);
		border: 0.14rem solid #8b2b26;
		box-shadow: inset 0 0 0 0.1rem #fff7e6;
	}

	.ml-boiler {
		position: absolute;
		left: 1.9rem;
		bottom: 0.78rem;
		width: 2.65rem;
		height: 1.7rem;
		border-radius: 0.35rem 1rem 0.4rem 0.35rem;
		background: linear-gradient(#5aa9e6, #3a7fbd);
		border: 0.14rem solid #2a5d92;
		box-shadow: inset 0 -0.2rem 0 rgba(30, 70, 110, 0.25);
	}

	.ml-band {
		position: absolute;
		top: -0.14rem;
		bottom: -0.14rem;
		width: 0.24rem;
		background: #ffd66e;
		border-left: 1.5px solid #c78f2a;
		border-right: 1.5px solid #c78f2a;
	}

	.ml-band.b1 {
		left: 0.5rem;
	}

	.ml-band.b2 {
		left: 1.25rem;
	}

	.ml-lamp {
		position: absolute;
		right: 0.08rem;
		top: 50%;
		width: 0.62rem;
		height: 0.62rem;
		transform: translateY(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff6c8, #ffd24a);
		border: 2px solid #c78f2a;
	}

	.ml-chimney {
		position: absolute;
		left: 2.45rem;
		bottom: 2.1rem;
		width: 0.62rem;
		height: 1.25rem;
		border-radius: 0.12rem 0.12rem 0 0;
		background: linear-gradient(#3a7fbd, #2a5d92);
		border: 2px solid #21496f;
		border-bottom: none;
	}

	.ml-chimney::before {
		content: '';
		position: absolute;
		left: -0.2rem;
		right: -0.2rem;
		top: -0.26rem;
		height: 0.34rem;
		border-radius: 0.2rem;
		background: #21496f;
	}

	.ml-puffs {
		position: absolute;
		left: 2.76rem;
		bottom: 3.25rem;
		width: 1.8rem;
		height: 1.8rem;
		pointer-events: none;
	}

	.ml-puffs i {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #ffffff, #e3eef5 75%);
		opacity: 0;
		animation: ml-puff 2.8s ease-in-out infinite;
	}

	.ml-puffs .p1 {
		left: 0;
		bottom: 0;
		width: 0.75rem;
		height: 0.75rem;
	}

	.ml-puffs .p2 {
		left: 0.35rem;
		bottom: 0.5rem;
		width: 0.95rem;
		height: 0.95rem;
		animation-delay: 0.5s;
	}

	.ml-puffs .p3 {
		left: 0.1rem;
		bottom: 1rem;
		width: 0.7rem;
		height: 0.7rem;
		animation-delay: 1s;
	}

	.ml-train.chug .ml-engine {
		animation: ml-chug 820ms ease 1;
	}

	.ml-train.chug .ml-wheel {
		animation: ml-spin 820ms cubic-bezier(0.4, 0, 0.3, 1) 1;
	}

	.ml-train.chug .ml-puffs i {
		animation: ml-puff-chug 820ms ease-out both;
	}

	.ml-train.chug .ml-puffs .p2 {
		animation-delay: 90ms;
	}

	.ml-train.chug .ml-puffs .p3 {
		animation-delay: 180ms;
	}

	.ml-wheel {
		position: absolute;
		bottom: 0;
		border-radius: 50%;
		border: 2px solid #2f201b;
		background:
			radial-gradient(circle, #f5c26b 0 24%, transparent 25%),
			repeating-conic-gradient(#f1c98f 0 12deg, transparent 12deg 45deg), #4a342e;
	}

	.ml-wheel.w1 {
		left: 0.3rem;
		width: 1.05rem;
		height: 1.05rem;
	}

	.ml-wheel.w2 {
		left: 1.45rem;
		width: 1.15rem;
		height: 1.15rem;
	}

	.ml-wheel.w3 {
		left: 2.95rem;
		width: 0.9rem;
		height: 0.9rem;
	}

	.ml-wagon {
		position: relative;
		flex: none;
		width: 4.9rem;
		height: 4rem;
	}

	.ml-wagon::before,
	.ml-wagon::after {
		content: '';
		position: absolute;
		bottom: 0;
		z-index: 2;
		width: 1.02rem;
		height: 1.02rem;
		border-radius: 50%;
		border: 2px solid #2f201b;
		background:
			radial-gradient(circle, #f5c26b 0 24%, transparent 25%),
			repeating-conic-gradient(#f1c98f 0 12deg, transparent 12deg 45deg), #4a342e;
	}

	.ml-wagon::before {
		left: 0.8rem;
	}

	.ml-wagon::after {
		right: 0.8rem;
	}

	.ml-train.chug .ml-wagon::before,
	.ml-train.chug .ml-wagon::after {
		animation: ml-spin 820ms cubic-bezier(0.4, 0, 0.3, 1) 1;
	}

	.ml-roof {
		position: absolute;
		top: 0.06rem;
		left: -0.1rem;
		right: -0.1rem;
		z-index: 2;
		height: 0.58rem;
		border-radius: 0.36rem 0.36rem 0.16rem 0.16rem;
		background: #5f9fd4;
		border: 0.14rem solid #2f5f88;
		border-bottom: none;
	}

	.ml-wagon-body {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.48rem;
		bottom: 0.58rem;
		z-index: 1;
		display: grid;
		place-items: center;
		border-radius: 0.55rem;
		border: 0.16rem solid #2f5f88;
		background: linear-gradient(#d6efff, #a9d6f7);
		color: #2f5f88;
		box-shadow:
			inset 0 0 0 0.16rem rgba(255, 255, 255, 0.7),
			inset 0 -0.25rem 0 rgba(40, 90, 130, 0.18);
		transition:
			background 180ms ease,
			border-color 180ms ease,
			color 180ms ease,
			box-shadow 180ms ease;
	}

	.ml-wagon-letter {
		font-weight: 800;
		font-size: 2.05rem;
		line-height: 1;
	}

	.ml-wagon.out .ml-wagon-letter {
		opacity: 0.55;
		font-size: 1.5rem;
	}

	.ml-wagon.w1 .ml-wagon-body {
		border-color: #b9803b;
		background: linear-gradient(#fff3cf, #ffd978);
		color: #6b3f0c;
		box-shadow:
			inset 0 0 0 0.16rem rgba(255, 255, 255, 0.75),
			inset 0 -0.25rem 0 rgba(180, 120, 30, 0.22);
	}

	.ml-wagon.w1 .ml-roof {
		border-color: #b9803b;
		background: #e9a93a;
	}

	.ml-wagon.w2 .ml-wagon-body {
		border-color: #4d8a4f;
		background: linear-gradient(#e6f9dc, #bfe7ae);
		color: #2d6b32;
		box-shadow:
			inset 0 0 0 0.16rem rgba(255, 255, 255, 0.75),
			inset 0 -0.25rem 0 rgba(50, 110, 55, 0.2);
	}

	.ml-wagon.w2 .ml-roof {
		border-color: #4d8a4f;
		background: #7fb96a;
	}

	.ml-wagon.anchor .ml-wagon-body {
		box-shadow:
			inset 0 0 0 0.16rem rgba(255, 255, 255, 0.78),
			0 0 0 0.16rem rgba(245, 166, 35, 0.45);
	}

	.ml-wagon.empty .ml-wagon-body {
		background: rgba(255, 250, 240, 0.94);
		border-style: dashed;
		border-color: #c08a45;
		color: #b9803b;
		box-shadow: none;
		animation: ml-pulse 1.8s ease-in-out infinite;
	}

	.ml-wagon.good .ml-wagon-body {
		border-style: solid;
		border-color: #4f9d53;
		background: linear-gradient(#e3f7dc, #bfe9b6);
		color: #2d6b32;
		box-shadow:
			inset 0 0 0 0.16rem #f6fff2,
			0 0 0 0.2rem rgba(95, 174, 98, 0.32);
		animation: ml-pop 380ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.ml-pennant {
		position: absolute;
		left: 50%;
		top: -1.12rem;
		z-index: 4;
		transform: translateX(-50%);
		padding: 0.05rem 0.62rem 0.08rem 0.45rem;
		border-radius: 0.35rem 0.7rem 0.7rem 0.35rem;
		background: #f5a623;
		color: #5a3416;
		font-size: 0.88rem;
		font-weight: 800;
		line-height: 1.25;
		border: 0.12rem solid #fff7e6;
		box-shadow: 0 0.16rem 0 #c4841a;
		pointer-events: none;
	}

	.ml-pennant::before {
		content: '';
		position: absolute;
		left: 0.34rem;
		top: 100%;
		width: 0.14rem;
		height: 0.52rem;
		background: #8a5c30;
		border-radius: 0 0 0.08rem 0.08rem;
	}

	/* ── Ribbon, sparks, platform, signal ─────────────────────────────────── */
	.ml-ribbon {
		position: absolute;
		z-index: 8;
		top: 0.5rem;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.16rem 0.85rem 0.2rem;
		border-radius: 999px;
		background: linear-gradient(#ffd66e, #f5a623);
		color: #5a3416;
		font-weight: 800;
		font-size: 1.12rem;
		letter-spacing: 0.03em;
		line-height: 1.3;
		border: 0.14rem solid #fff7e6;
		box-shadow:
			0 0.24rem 0 #c4841a,
			0 0.45rem 0.9rem rgba(120, 70, 20, 0.25);
		white-space: nowrap;
		pointer-events: none;
		animation: ml-ribbon-pop 320ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.ml-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0;
		height: 0;
		z-index: 9;
		pointer-events: none;
	}

	.ml-spark {
		position: absolute;
		left: -0.28rem;
		top: -0.28rem;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #ffd66e;
		box-shadow: 0 0 0.35rem rgba(255, 200, 80, 0.9);
		opacity: 0;
		animation: ml-spark 640ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.ml-spark:nth-child(2n) {
		width: 0.46rem;
		height: 0.46rem;
		border-radius: 0.12rem;
		background: #fff7e6;
	}

	.ml-spark:nth-child(3n) {
		background: #f5a623;
	}

	.ml-platform {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		height: 1.05rem;
		margin: 0.1rem 0.35rem 0;
		padding-left: 0.8rem;
		border-radius: 0.35rem;
		border-top: 0.2rem solid #f6d29a;
		background: repeating-linear-gradient(90deg, #e0aa66 0 2rem, #cf9455 2rem 2.12rem);
		box-shadow: 0 0.22rem 0 #9b6a34;
	}

	.ml-platform span {
		padding: 0.02rem 0.4rem;
		border-radius: 0.25rem;
		border: 1px solid #c99a5e;
		background: #fff7e6;
		color: #6b431c;
		font-size: 0.56rem;
		font-weight: 800;
		letter-spacing: 0.12em;
		line-height: 1.4;
	}

	.ml-signal {
		position: relative;
		flex: none;
		width: 1.35rem;
		height: 4rem;
		margin-bottom: 0.2rem;
	}

	.ml-signal-post {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.3rem;
		height: 3.2rem;
		transform: translateX(-50%);
		border-radius: 0.15rem;
		background: linear-gradient(#8a96a8, #5f6b7c);
	}

	.ml-signal-post::before {
		content: '';
		position: absolute;
		left: -0.35rem;
		top: -0.2rem;
		width: 1rem;
		height: 2.2rem;
		border-radius: 0.45rem;
		background: #3b4658;
		border: 2px solid #2a3342;
	}

	.ml-light {
		position: absolute;
		left: 50%;
		width: 0.52rem;
		height: 0.52rem;
		transform: translateX(-50%);
		border-radius: 50%;
		border: 2px solid #2a3342;
	}

	.ml-light.red {
		top: 0.8rem;
		background: #e4574f;
		box-shadow: 0 0 0.4rem rgba(228, 87, 79, 0.8);
	}

	.ml-light.green {
		top: 1.65rem;
		background: #5b6b58;
	}

	.ml-signal.go .ml-light.red {
		background: #7c5a57;
		box-shadow: none;
	}

	.ml-signal.go .ml-light.green {
		background: #59c463;
		box-shadow: 0 0 0.55rem rgba(89, 196, 99, 0.9);
		animation: ml-signal-glow 700ms ease-in-out infinite alternate;
	}

	/* ── Platform tickets ─────────────────────────────────────────────────── */
	.ml-tickets {
		position: relative;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.75rem;
		margin-top: 0.15rem;
		padding-top: 0.55rem;
	}

	.ml-option {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.7rem;
		height: 3.8rem;
		padding-left: 0.5rem;
		border-radius: 0.55rem;
		border: 0.16rem solid #d9b47a;
		background: linear-gradient(#fffaf0, #ffefd2);
		box-shadow:
			0 0.25rem 0 #b48a52,
			inset 0 0 0 0.14rem #fffdf7;
		color: #7a4a22;
		font: inherit;
		font-size: 2.05rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			transform 140ms ease,
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease,
			box-shadow 160ms ease;
	}

	.ml-option::before {
		content: '';
		position: absolute;
		left: 0.62rem;
		top: 0.32rem;
		bottom: 0.32rem;
		border-left: 2px dashed #d9b47a;
	}

	.ml-option::after {
		content: '';
		position: absolute;
		left: 0.26rem;
		top: 0.42rem;
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: #f0dbb6;
		box-shadow: inset 0 0 0 2px #c9a26a;
	}

	.ml-option:disabled {
		cursor: default;
	}

	.ml-option:not(:disabled):active {
		transform: translateY(2px) scale(0.98);
	}

	.ml-option:focus-visible {
		outline: 4px solid var(--sky, #5aa9e6);
		outline-offset: 3px;
	}

	.ml-option-letter {
		position: relative;
		z-index: 1;
	}

	.ml-option.good {
		background: linear-gradient(#e3f7dc, #bfe9b6);
		border-color: #5fae62;
		color: #2d6b32;
		box-shadow:
			inset 0 0 0 0.18rem #f6fff2,
			0 0.24rem 0 #4f9d53,
			0 0 0 0.18rem rgba(95, 174, 98, 0.28);
		animation: ml-pop 320ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.ml-option.wrong {
		background: linear-gradient(#fde7e5, #f8c9c5);
		border-color: #e4574f;
		color: #b93a34;
		box-shadow:
			inset 0 0 0 0.18rem #fff5f4,
			0 0.24rem 0 #c94841;
		animation: ml-wobble 420ms ease;
	}

	.ml-option.hint {
		border-color: #f5a623;
		background: linear-gradient(#fff4d8, #ffe1a8);
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.5),
			0 0 0.9rem rgba(245, 166, 35, 0.7),
			0 0.25rem 0 #b48a52;
		animation: ml-hint-pulse 0.95s ease-in-out infinite;
	}

	.ml-check {
		position: absolute;
		top: -0.55rem;
		right: -0.5rem;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: #4f9d53;
		color: #fff;
		font-size: 0.95rem;
		font-weight: 800;
		border: 2px solid #fffdf7;
		box-shadow: 0 0.12rem 0.25rem rgba(40, 80, 40, 0.3);
		animation: ml-pop 300ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.ml-win-art {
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

	.ml-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.ml-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ml-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.ml-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.ml-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes ml-sun-pulse {
		0%,
		100% {
			scale: 1;
		}
		50% {
			scale: 1.07;
		}
	}

	@keyframes ml-cloud-drift {
		from {
			transform: translateX(-0.45rem);
		}
		to {
			transform: translateX(0.6rem);
		}
	}

	@keyframes ml-pulse {
		0%,
		100% {
			scale: 1;
			opacity: 1;
		}
		50% {
			scale: 1.04;
			opacity: 0.82;
		}
	}

	@keyframes ml-pop {
		0% {
			scale: 0.82;
		}
		60% {
			scale: 1.08;
		}
		100% {
			scale: 1;
		}
	}

	@keyframes ml-wobble {
		0%,
		100% {
			translate: 0 0;
		}
		20% {
			translate: -0.28rem 0;
			rotate: -2deg;
		}
		45% {
			translate: 0.26rem 0;
			rotate: 2deg;
		}
		70% {
			translate: -0.14rem 0;
			rotate: -1deg;
		}
	}

	@keyframes ml-ribbon-pop {
		from {
			opacity: 0;
			scale: 0.6;
		}
		to {
			opacity: 1;
			scale: 1;
		}
	}

	@keyframes ml-spark {
		0% {
			opacity: 1;
			translate: 0 0;
			scale: 0.4;
			rotate: 0deg;
		}
		70% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			translate: var(--dx) var(--dy);
			scale: 1.05;
			rotate: var(--rot);
		}
	}

	@keyframes ml-hop {
		0%,
		100% {
			translate: 0 0;
		}
		40% {
			translate: 0 -0.45rem;
		}
		70% {
			translate: 0 0.04rem;
		}
	}

	@keyframes ml-spin {
		from {
			rotate: 0deg;
		}
		to {
			rotate: 360deg;
		}
	}

	@keyframes ml-chug {
		0%,
		100% {
			translate: 0 0;
		}
		15% {
			translate: -0.07rem 0;
		}
		30% {
			translate: 0.08rem 0;
		}
		45% {
			translate: -0.06rem 0;
		}
		60% {
			translate: 0.07rem 0;
		}
		80% {
			translate: -0.03rem 0;
		}
	}

	@keyframes ml-puff {
		0% {
			opacity: 0;
			translate: 0 0.2rem;
			scale: 0.6;
		}
		35% {
			opacity: 0.85;
		}
		100% {
			opacity: 0;
			translate: 0.25rem -1.15rem;
			scale: 1.15;
		}
	}

	@keyframes ml-puff-chug {
		0% {
			opacity: 0.95;
			translate: 0 0.15rem;
			scale: 0.55;
		}
		100% {
			opacity: 0;
			translate: 0.5rem -1.35rem;
			scale: 1.35;
		}
	}

	@keyframes ml-signal-glow {
		from {
			box-shadow: 0 0 0.35rem rgba(89, 196, 99, 0.7);
		}
		to {
			box-shadow: 0 0 0.8rem rgba(89, 196, 99, 1);
		}
	}

	@keyframes ml-hint-pulse {
		0%,
		100% {
			opacity: 0.78;
		}
		50% {
			opacity: 1;
		}
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.ml-prompt {
			font-size: 1rem;
			padding: 0.18rem 0.8rem;
			margin-top: 0.45rem;
			margin-bottom: 0.28rem;
		}

		.ml-help-line {
			font-size: 0.74rem;
			padding: 0.24rem 0.62rem;
		}

		.ml-pips {
			gap: 0.32rem;
			margin: 0.42rem auto 0.45rem;
		}

		.ml-pip {
			width: 0.9rem;
			height: 0.9rem;
			border-width: 0.16rem;
		}

		.ml-feedback {
			min-height: 1.5rem;
			margin: 0.4rem 0 0.05rem;
			font-size: 1.1rem;
		}

		.ml-stage {
			padding: 0.55rem 0.45rem 0.65rem;
			min-height: 0;
			border-radius: 1.1rem;
		}

		.ml-ribbon {
			top: 0.4rem;
			padding: 0.12rem 0.65rem 0.16rem;
			font-size: 0.95rem;
		}

		.ml-sun {
			top: 0.7rem;
			left: 0.9rem;
			width: 1.9rem;
			height: 1.9rem;
		}

		.ml-cloud.c1 {
			top: 0.95rem;
			left: 25%;
			width: 2.3rem;
		}

		.ml-cloud.c1::before {
			width: 1.05rem;
			height: 1.05rem;
			top: -0.44rem;
			left: 0.35rem;
		}

		.ml-cloud.c1::after {
			width: 0.8rem;
			height: 0.8rem;
			top: -0.32rem;
			right: 0.4rem;
		}

		.ml-cloud.c2 {
			top: 2rem;
			right: 12%;
			width: 1.8rem;
		}

		.ml-cloud.c2::before {
			width: 0.8rem;
			height: 0.8rem;
			top: -0.35rem;
			left: 0.3rem;
		}

		.ml-cloud.c2::after {
			width: 0.6rem;
			height: 0.6rem;
			top: -0.24rem;
			right: 0.28rem;
		}

		.ml-hill.h1 {
			height: 2.6rem;
		}

		.ml-hill.h2 {
			height: 3.2rem;
		}

		.ml-fence {
			height: 0.8rem;
			background: repeating-linear-gradient(90deg, #fff7e8 0 0.22rem, transparent 0.22rem 0.64rem);
		}

		.ml-fence::before {
			height: 0.16rem;
		}

		.ml-yard {
			gap: 0.24rem;
			padding: 3.65rem 0.05rem 0;
		}

		.ml-stationmaster {
			width: 2.4rem;
			height: 3.15rem;
			margin-bottom: 0.06rem;
		}

		.ml-cap {
			top: 0.76rem;
			width: 1.28rem;
			height: 0.5rem;
			border-width: 1.5px;
			border-radius: 0.36rem 0.36rem 0.14rem 0.14rem;
		}

		.ml-cap i {
			left: -0.12rem;
			bottom: -0.15rem;
			width: 1.46rem;
			height: 0.22rem;
		}

		.ml-cap::after {
			top: 0.09rem;
			width: 0.26rem;
			height: 0.26rem;
			border-width: 1px;
		}

		.ml-train {
			gap: 0.14rem;
		}

		.ml-engine {
			width: 3rem;
			height: 3.05rem;
		}

		.ml-cab {
			bottom: 0.52rem;
			width: 1.5rem;
			height: 1.95rem;
			border-width: 1.5px;
			border-radius: 0.36rem 0.36rem 0.14rem 0.14rem;
		}

		.ml-cab-window {
			top: 0.3rem;
			width: 0.72rem;
			height: 0.72rem;
			border-width: 1.5px;
			border-radius: 0.2rem;
			box-shadow: inset 0 0 0 0.07rem #fff7e6;
		}

		.ml-boiler {
			left: 1.25rem;
			bottom: 0.56rem;
			width: 1.68rem;
			height: 1.25rem;
			border-width: 1.5px;
			border-radius: 0.26rem 0.66rem 0.3rem 0.26rem;
		}

		.ml-band {
			top: -0.1rem;
			bottom: -0.1rem;
			width: 0.14rem;
		}

		.ml-band.b1 {
			left: 0.32rem;
		}

		.ml-band.b2 {
			left: 0.8rem;
		}

		.ml-lamp {
			right: 0.04rem;
			width: 0.4rem;
			height: 0.4rem;
			border-width: 1.5px;
		}

		.ml-chimney {
			left: 1.62rem;
			bottom: 1.5rem;
			width: 0.42rem;
			height: 0.88rem;
			border-width: 1.5px;
		}

		.ml-chimney::before {
			left: -0.14rem;
			right: -0.14rem;
			top: -0.18rem;
			height: 0.22rem;
		}

		.ml-puffs {
			left: 1.82rem;
			bottom: 2.34rem;
			width: 1.15rem;
			height: 1.15rem;
		}

		.ml-puffs .p1 {
			width: 0.48rem;
			height: 0.48rem;
		}

		.ml-puffs .p2 {
			left: 0.2rem;
			bottom: 0.3rem;
			width: 0.6rem;
			height: 0.6rem;
		}

		.ml-puffs .p3 {
			left: 0.05rem;
			bottom: 0.62rem;
			width: 0.44rem;
			height: 0.44rem;
		}

		.ml-wheel {
			border-width: 1.5px;
		}

		.ml-wheel.w1 {
			left: 0.18rem;
			width: 0.68rem;
			height: 0.68rem;
		}

		.ml-wheel.w2 {
			left: 0.95rem;
			width: 0.76rem;
			height: 0.76rem;
		}

		.ml-wheel.w3 {
			left: 2rem;
			width: 0.6rem;
			height: 0.6rem;
		}

		.ml-wagon {
			width: 3.3rem;
			height: 2.95rem;
		}

		.ml-wagon::before,
		.ml-wagon::after {
			width: 0.68rem;
			height: 0.68rem;
			border-width: 1.5px;
		}

		.ml-wagon::before {
			left: 0.4rem;
		}

		.ml-wagon::after {
			right: 0.4rem;
		}

		.ml-roof {
			top: 0.04rem;
			left: -0.06rem;
			right: -0.06rem;
			height: 0.4rem;
			border-width: 1.5px;
			border-radius: 0.26rem 0.26rem 0.12rem 0.12rem;
		}

		.ml-wagon-body {
			top: 0.36rem;
			bottom: 0.44rem;
			border-width: 1.5px;
			border-radius: 0.4rem;
			box-shadow:
				inset 0 0 0 0.1rem rgba(255, 255, 255, 0.7),
				inset 0 -0.18rem 0 rgba(40, 90, 130, 0.18);
		}

		.ml-wagon.w1 .ml-wagon-body {
			box-shadow:
				inset 0 0 0 0.1rem rgba(255, 255, 255, 0.75),
				inset 0 -0.18rem 0 rgba(180, 120, 30, 0.22);
		}

		.ml-wagon.w2 .ml-wagon-body {
			box-shadow:
				inset 0 0 0 0.1rem rgba(255, 255, 255, 0.75),
				inset 0 -0.18rem 0 rgba(50, 110, 55, 0.2);
		}

		.ml-wagon.anchor .ml-wagon-body {
			box-shadow:
				inset 0 0 0 0.1rem rgba(255, 255, 255, 0.78),
				0 0 0 0.12rem rgba(245, 166, 35, 0.45);
		}

		.ml-wagon.empty .ml-wagon-body {
			box-shadow: none;
		}

		.ml-wagon.good .ml-wagon-body {
			box-shadow:
				inset 0 0 0 0.1rem #f6fff2,
				0 0 0 0.14rem rgba(95, 174, 98, 0.32);
		}

		.ml-wagon-letter {
			font-size: 1.55rem;
		}

		.ml-wagon.out .ml-wagon-letter {
			font-size: 1.15rem;
		}

		.ml-pennant {
			top: -0.98rem;
			padding: 0.02rem 0.42rem 0.05rem 0.3rem;
			font-size: 0.7rem;
			border-width: 1.5px;
			box-shadow: 0 0.12rem 0 #c4841a;
		}

		.ml-pennant::before {
			left: 0.24rem;
			height: 0.44rem;
			width: 0.11rem;
		}

		.ml-platform {
			height: 0.82rem;
			margin: 0.06rem 0.2rem 0;
			padding-left: 0.5rem;
			border-top-width: 0.14rem;
			border-radius: 0.26rem;
			box-shadow: 0 0.16rem 0 #9b6a34;
		}

		.ml-platform span {
			padding: 0 0.26rem;
			font-size: 0.42rem;
			border-width: 1px;
		}

		.ml-signal {
			width: 0.9rem;
			height: 2.95rem;
			margin-bottom: 0.16rem;
		}

		.ml-signal-post {
			width: 0.2rem;
			height: 2.3rem;
		}

		.ml-signal-post::before {
			left: -0.3rem;
			top: -0.15rem;
			width: 0.8rem;
			height: 1.65rem;
			border-width: 1.5px;
			border-radius: 0.34rem;
		}

		.ml-light {
			width: 0.4rem;
			height: 0.4rem;
			border-width: 1.5px;
		}

		.ml-light.red {
			top: 0.62rem;
		}

		.ml-light.green {
			top: 1.3rem;
		}

		.ml-tickets {
			margin-top: 0.12rem;
			padding-top: 0.5rem;
			gap: 0.6rem;
		}

		.ml-option {
			width: 3.85rem;
			height: 3.3rem;
			padding-left: 0.4rem;
			border-radius: 0.45rem;
			border-width: 0.14rem;
			box-shadow:
				0 0.2rem 0 #b48a52,
				inset 0 0 0 0.1rem #fffdf7;
			font-size: 1.75rem;
		}

		.ml-option::before {
			left: 0.5rem;
			top: 0.26rem;
			bottom: 0.26rem;
			border-left-width: 1.5px;
		}

		.ml-option::after {
			left: 0.2rem;
			top: 0.34rem;
			width: 0.26rem;
			height: 0.26rem;
			box-shadow: inset 0 0 0 1.5px #c9a26a;
		}

		.ml-check {
			width: 1.3rem;
			height: 1.3rem;
			font-size: 0.78rem;
			top: -0.45rem;
			right: -0.42rem;
		}

		.ml-win-art {
			width: 9.8rem;
		}

		.ml-win-cue {
			width: 3.8rem;
			height: 3.8rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.ml-stage :where(*),
		.ml-stage :where(*)::before,
		.ml-stage :where(*)::after,
		.ml-pip,
		.ml-win-art,
		.ml-win-cue :global(svg) {
			animation: none !important;
			transition: none !important;
		}

		.ml-burst {
			display: none !important;
		}

		.ml-option:not(:disabled):active {
			transform: none;
		}
	}
</style>
