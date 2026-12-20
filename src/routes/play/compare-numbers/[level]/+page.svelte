<script lang="ts">
	/**
	 * Compare numbers — Garden derby.
	 * A sunny garden racetrack turns comparing two numbers into a snail speed race:
	 * each snail carries a honey speed plate with its number. The child taps the snail
	 * they think is bigger (or smaller); three start lamps light honey → honey → green
	 * and both snails race. The bigger number always runs faster (1300 ms; the smaller
	 * number takes min(2800 ms, 1300 ms × bigger ÷ smaller)) and crosses the finish
	 * first. Only after the race is over does the verdict land: a right pick greens and
	 * hops with six sparks and holds 1040 ms while the honey pip waits, then fills and
	 * advances; a wrong pick corals and wobbles for a 900 ms lock (misses counted, no
	 * fail state), then the snails reset to the start line for the same round.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_COMPARE_LEVEL,
		COMPARE_ROUNDS,
		getCompareLevel,
		pickRounds,
		type CompareRound
	} from '#lib/compare-numbers.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const LAMP_2_MS = 140;
	const LAMP_3_MS = 290;
	const LAMPS_MS = 450;
	const RACE_FAST_MS = 1300;
	const RACE_MAX_MS = 2800;
	const SETTLE_MS = 160;
	const REDUCED_MS = 120;

	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const FLOWERS = [0, 1, 2, 3, 4, 5];
	const BUTTERFLIES = [0, 1];
	const SIDES = ['left', 'right'] as const;
	type Side = (typeof SIDES)[number];
	type Phase = 'pick' | 'racing' | 'verdict' | 'done';

	let rounds = $state<CompareRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let phase = $state<Phase>('pick');
	let selected = $state<Side | null>(null);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let winnerShown = $state<Side | null>(null);
	let travelStarted = $state(false);
	let finished = $state<{ left: boolean; right: boolean }>({ left: false, right: false });
	let lampsLit = $state(0);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let raceTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let lampTimers: ReturnType<typeof setTimeout>[] = [];

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getCompareLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const bigger = $derived(current ? Math.max(current.left, current.right) : 0);
	const smaller = $derived(current ? Math.min(current.left, current.right) : 1);
	const biggerSide = $derived<Side>(
		current && current.right > current.left ? 'right' : current ? 'left' : 'left'
	);
	const slowMs = $derived(
		Math.min(RACE_MAX_MS, Math.round(RACE_FAST_MS * (bigger / Math.max(1, smaller))))
	);
	const promptText = $derived(
		m.cmp_prompt_lead() +
			(current?.ask === 'smaller' ? m.cmp_prompt_smaller() : m.cmp_prompt_bigger()) +
			m.cmp_prompt_tail()
	);
	const hintsVisible = $derived(
		stage >= 1 && !won && current !== null && phase === 'pick' && feedback === null
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/compare-numbers', { locale }));
	const nextHref = $derived(localizeHref(`/play/compare-numbers/${levelNumber + 1}`, { locale }));

	function clearIdleTimer(): void {
		if (idleTimer) {
			clearTimeout(idleTimer);
			idleTimer = null;
		}
	}
	function clearLampTimers(): void {
		for (const timer of lampTimers) clearTimeout(timer);
		lampTimers = [];
	}
	function clearRaceTimer(): void {
		if (raceTimer) {
			clearTimeout(raceTimer);
			raceTimer = null;
		}
	}
	function clearHoldTimer(): void {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = null;
		}
	}
	function clearWrongTimer(): void {
		if (wrongTimer) {
			clearTimeout(wrongTimer);
			wrongTimer = null;
		}
	}
	function clearRoundTimers(): void {
		clearLampTimers();
		clearRaceTimer();
		clearHoldTimer();
		clearWrongTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}
	function resetRace(): void {
		phase = 'pick';
		selected = null;
		feedback = null;
		winnerShown = null;
		travelStarted = false;
		finished = { left: false, right: false };
		lampsLit = 0;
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
		resetRace();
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
		pips = Array.from({ length: COMPARE_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: COMPARE_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetRace();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['compare-numbers'].cleared, levelNumber);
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
		if (won || rounds === null || current === null || phase !== 'pick') return;
		manualHints += 1;
		poke();
	}

	function resolveRace(): void {
		if (!alive || current === null || selected === null || phase !== 'racing') return;
		const roundAt = roundIndex;
		const picked = selected === 'left' ? current.left : current.right;
		phase = 'verdict';
		lampsLit = 0;
		finished = { left: true, right: true };
		winnerShown = biggerSide;
		if (picked === current.answer) {
			feedback = 'correct';
			playSfx('correct');
			const lastRound = roundAt + 1 >= COMPARE_ROUNDS;
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAt ? true : done));
				if (lastRound) {
					phase = 'done';
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'compare-numbers', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				resetRace();
			}, WRONG_MS);
		}
	}

	function pickSnail(side: Side): void {
		if (!alive || won || rounds === null || current === null) return;
		if (phase !== 'pick' || feedback !== null) return;
		poke();
		clearRoundTimers();
		selected = side;
		feedback = null;
		winnerShown = null;
		travelStarted = false;
		finished = { left: false, right: false };
		lampsLit = 0;
		phase = 'racing';
		if (reduced) {
			lampsLit = 3;
			travelStarted = true;
			raceTimer = setTimeout(() => {
				raceTimer = null;
				if (!alive) return;
				resolveRace();
			}, REDUCED_MS);
			return;
		}
		const startTravel = () => {
			if (!alive) return;
			travelStarted = true;
			raceTimer = setTimeout(() => {
				raceTimer = null;
				if (!alive) return;
				resolveRace();
			}, slowMs + SETTLE_MS);
		};
		lampTimers = [
			setTimeout(() => {
				if (alive) lampsLit = Math.max(lampsLit, 1);
			}, LAMP_2_MS),
			setTimeout(() => {
				if (alive) lampsLit = Math.max(lampsLit, 2);
			}, LAMP_3_MS),
			setTimeout(() => {
				if (alive) {
					lampsLit = 3;
					startTravel();
				}
			}, LAMPS_MS)
		];
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.cmp_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="gd-prompt">…</p>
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
				<div class="gd-wrap">
					<p class="gd-prompt">
						<span>{m.cmp_prompt_lead()}</span><strong>
							{current.ask === 'bigger' ? m.cmp_prompt_bigger() : m.cmp_prompt_smaller()}
						</strong><span>{m.cmp_prompt_tail()}</span>
					</p>
					<p class="gd-help-line">{m.cmp_derby_hint()}</p>
					<div class="gd-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="gd-pip" class:full={done}></span>
						{/each}
					</div>

					<div
						class="gd-stage"
						class:reduced
						data-phase={phase}
						data-selected={selected ?? 'none'}
						data-winner={winnerShown ?? 'none'}
						data-feedback={feedback ?? ''}
						data-board={roundIndex + 1}
						data-ask={current.ask}
						data-lamps={lampsLit}
						data-misses={misses}
						data-stage={stage}
						data-fast-ms={RACE_FAST_MS}
						data-slow-ms={slowMs}
						data-reduced={reduced ? 'true' : 'false'}
					>
						<span class="gd-sky" aria-hidden="true"></span>
						<span class="gd-grass" aria-hidden="true"></span>
						<span class="gd-hill back" aria-hidden="true"></span>
						<span class="gd-hill front" aria-hidden="true"></span>
						<span class="gd-sun" aria-hidden="true"></span>
						<span class="gd-cloud c1" aria-hidden="true"></span>
						<span class="gd-cloud c2" aria-hidden="true"></span>
						<span class="gd-flowers" aria-hidden="true">
							{#each FLOWERS as i (i)}<i class="gd-flower f{i + 1}"></i>{/each}
						</span>
						<span class="gd-butterflies" aria-hidden="true">
							{#each BUTTERFLIES as i (i)}<i class="gd-butterfly b{i + 1}"></i>{/each}
						</span>
						<span class="gd-gantry" aria-hidden="true"></span>
						<span
							class="gd-lamps"
							class:lit-1={lampsLit >= 1}
							class:lit-2={lampsLit >= 2}
							class:lit-3={lampsLit >= 3}
							data-lamps={lampsLit}
							aria-hidden="true"
						>
							<i class="gd-lamp l1"></i><i class="gd-lamp l2"></i><i class="gd-lamp l3"></i>
						</span>
						{#if phase === 'verdict'}
							<span class="gd-compare" aria-hidden="true">{smaller} &lt; {bigger}</span>
						{/if}
						{#key roundIndex}
							<div class="gd-lanes">
								{#each SIDES as side (side)}
									{@const value = side === 'left' ? current.left : current.right}
									<div class="gd-lane {side}" data-lane={side}>
										<span class="gd-start" aria-hidden="true"></span>
										<span class="gd-finish" aria-hidden="true">
											<i class="gd-finish-check"></i>
											<i class="gd-finish-pole"></i>
											<i class="gd-finish-flag"></i>
											<i class="gd-finish-flower"></i>
										</span>
										<button
											class="gd-snail {side}"
											class:behind={side !== biggerSide}
											class:chosen={selected === side}
											class:racing={phase === 'racing'}
											class:travel={travelStarted}
											class:finished={finished[side]}
											class:winner={winnerShown === side}
											class:good={feedback === 'correct' && selected === side}
											class:wrong={feedback === 'wrong' && selected === side}
											data-snail={side}
											data-side={side}
											data-value={value}
											data-speed={value}
											data-chosen={selected === side ? 'true' : 'false'}
											data-winner={winnerShown === side ? 'true' : 'false'}
											data-finished={finished[side] ? 'true' : 'false'}
											style={`--travel-ms:${side === biggerSide ? RACE_FAST_MS : slowMs}ms;`}
											type="button"
											disabled={phase !== 'pick'}
											aria-pressed={selected === side}
											aria-label={`${promptText} ${value}`}
											onclick={() => pickSnail(side)}
										>
											<span class="gd-bob">
												<span class="gd-body" aria-hidden="true">
													<span class="gd-foot"></span>
													<span class="gd-head">
														<span class="gd-stalk s1"><i class="gd-eye"></i></span>
														<span class="gd-stalk s2"><i class="gd-eye"></i></span>
														<span class="gd-smile"></span>
													</span>
												</span>
												<span class="gd-shell" aria-hidden="true">
													<span class="gd-swirl"></span>
													<span class="gd-plate">
														<span class="gd-plate-tag">⚡</span>
														<span class="gd-plate-num" class:two={value > 9}>{value}</span>
														<span class="gd-gauge"><i></i><i></i><i></i> </span>
													</span>
												</span>
											</span>
											{#if feedback === 'correct' && selected === side}
												<span class="gd-burst" aria-hidden="true">
													{#each SPARKS as spark, index (index)}
														<i
															class="gd-spark"
															style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
														></i>
													{/each}
												</span>
											{/if}
										</button>
										{#if phase === 'verdict' && feedback !== null && selected === side}
											<span class="gd-verdict {feedback}" data-verdict={feedback}>
												<b aria-hidden="true">{feedback === 'correct' ? '✓' : '✗'}</b>
												<span>{feedback === 'correct' ? m.correctTap() : m.tryAgain()}</span>
											</span>
										{/if}
									</div>
								{/each}
							</div>
						{/key}
					</div>

					<p
						class="feedback gd-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if hintsVisible}
						<div class="hint-box gd-hint">
							{#if stage === 1}
								{m.cmp_derby_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="gd-prompt">…</p>
			{/if}
		{:else}
			<Confetti />
			<div class="win">
				<div class="gd-win-art" aria-hidden="true">
					<span class="gd-win-cue"><FruitArt fruit="apple" /></span>
					<span class="gd-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="gd-pips gd-win-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span class="gd-pip" class:full={done}></span>
					{/each}
				</div>
				<div class="gd-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_COMPARE_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_COMPARE_LEVEL}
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
	.gd-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.gd-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.gd-help-line {
		margin: 0.45rem auto 0.1rem;
		max-width: 36rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.86rem;
		font-weight: 700;
		text-align: center;
		line-height: 135%;
		box-sizing: border-box;
	}

	.gd-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		margin: 0.5rem 0 0.6rem;
	}

	.gd-pip {
		display: block;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		border: 2px solid #e0ac3e;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 200ms ease,
			transform 200ms ease;
	}

	.gd-pip.full {
		background: #ffd66e;
		transform: scale(1.08);
	}

	.gd-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.gd-hint {
		margin-top: 0.85rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.gd-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fff9e8;
		border: 2px dashed #d9b478;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.gd-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.gd-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gd-win-pips {
		margin: 0.15rem 0 0.35rem;
	}

	.gd-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.gd-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.gd-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Garden derby stage ───────────────────────────────────────────────── */
	.gd-stage {
		position: relative;
		overflow: clip;
		isolation: isolate;
		user-select: none;
		-webkit-user-select: none;
		height: 25rem;
		border-radius: 1.15rem;
		border: 2px solid #efdcc0;
		--ring: #3d7fb5;
		--blush: #f4a3a3;
		--snail-line: #5d8f47;
		--snail-skin: linear-gradient(180deg, #dcf2c8 0%, #b7de9c 100%);
		--shell-line: #a8621c;
		--shell-bg: radial-gradient(circle at 35% 30%, #ffe7a8 0%, #f8bd50 55%, #e2912b 100%);
		--swirl: rgba(138, 78, 22, 0.5);
		--plate-bg: linear-gradient(180deg, #fffaf0 0%, #ffeac6 100%);
		--plate-line: #c98a2b;
		--plate-tag: #a8621c;
		--plate-num: #5a3412;
		--gauge: #d99427;
		background: linear-gradient(180deg, #bfe4fb 0%, #e6f5ff 34%, #cdecc0 34%, #9cd486 100%);
	}

	.gd-sky {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 34%;
		background: linear-gradient(180deg, #b4dffb 0%, #dff2ff 62%, #fff6df 100%);
	}

	.gd-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 25%;
		bottom: 0;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 1.5rem,
				rgba(255, 255, 255, 0.08) 1.5rem 1.62rem
			),
			linear-gradient(180deg, #a9da8f 0%, #86c76f 45%, #69b158 100%);
		z-index: 0;
	}

	.gd-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 1;
	}

	.gd-hill.back {
		left: -8%;
		width: 62%;
		height: 4.6rem;
		top: 3.3rem;
		background: linear-gradient(180deg, #b9e2a0, #8fcb7c);
	}

	.gd-hill.front {
		right: -10%;
		width: 66%;
		height: 4rem;
		top: 4.3rem;
		background: linear-gradient(180deg, #a6d88c, #7fc06c);
	}

	.gd-sun {
		position: absolute;
		top: 2.35rem;
		right: 1.2rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff8c9 0%, #ffd95e 50%, #f8b93c 100%);
		box-shadow:
			0 0 0 0.5rem rgba(255, 224, 130, 0.32),
			0 0 1.6rem rgba(255, 208, 90, 0.6);
		z-index: 2;
		animation: gd-sun-pulse 3.4s ease-in-out infinite;
	}

	@keyframes gd-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			box-shadow:
				0 0 0 0.5rem rgba(255, 224, 130, 0.32),
				0 0 1.6rem rgba(255, 208, 90, 0.6);
		}
		50% {
			transform: scale(1.07);
			box-shadow:
				0 0 0 0.78rem rgba(255, 224, 130, 0.42),
				0 0 2.2rem rgba(255, 208, 90, 0.8);
		}
	}

	.gd-cloud {
		position: absolute;
		width: 4.6rem;
		height: 1.45rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0 0.25rem 0.5rem rgba(120, 165, 200, 0.18);
		z-index: 2;
		animation: gd-cloud-drift 9.5s ease-in-out infinite alternate;
	}

	.gd-cloud::before,
	.gd-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.gd-cloud::before {
		left: 0.68rem;
		top: -0.5rem;
		width: 1.85rem;
		height: 1.85rem;
	}

	.gd-cloud::after {
		left: 2.1rem;
		top: -0.78rem;
		width: 2.25rem;
		height: 2.25rem;
	}

	.gd-cloud.c1 {
		left: 5%;
		top: 3.15rem;
	}

	.gd-cloud.c2 {
		right: 25%;
		top: 4.05rem;
		width: 3.5rem;
		height: 1.15rem;
		animation-duration: 11.5s;
		animation-delay: 0.7s;
	}

	.gd-cloud.c2::before {
		left: 0.48rem;
		top: -0.4rem;
		width: 1.4rem;
		height: 1.4rem;
	}

	.gd-cloud.c2::after {
		left: 1.7rem;
		top: -0.58rem;
		width: 1.65rem;
		height: 1.65rem;
	}

	@keyframes gd-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(1.8rem);
		}
	}

	.gd-flowers {
		position: absolute;
		inset: 0;
		z-index: 3;
		pointer-events: none;
	}

	.gd-flower {
		position: absolute;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd34d 0 28%, var(--petal, #ffffff) 29% 100%);
		box-shadow:
			0 0 0 2px rgba(255, 255, 255, 0.35),
			0 0.15rem 0.25rem rgba(60, 60, 20, 0.25);
		animation: gd-sway 3.2s ease-in-out infinite alternate;
		transform-origin: 50% 100%;
	}

	.gd-flower.f1 {
		left: 2.2%;
		top: 5.5rem;
		--petal: #ffffff;
	}

	.gd-flower.f2 {
		left: 11%;
		top: 5.95rem;
		--petal: #ffd9e2;
		animation-delay: -0.8s;
	}

	.gd-flower.f3 {
		left: 44%;
		top: 6.02rem;
		--petal: #fff3b0;
		animation-delay: -1.5s;
	}

	.gd-flower.f4 {
		right: 31%;
		top: 5.7rem;
		--petal: #ffffff;
		animation-delay: -2.1s;
	}

	.gd-flower.f5 {
		right: 10.5%;
		top: 5.95rem;
		--petal: #ffd9e2;
		animation-delay: -0.4s;
	}

	.gd-flower.f6 {
		right: 2%;
		top: 5.5rem;
		--petal: #fff3b0;
		animation-delay: -1.2s;
	}

	@keyframes gd-sway {
		from {
			transform: rotate(-8deg);
		}
		to {
			transform: rotate(8deg);
		}
	}

	.gd-butterflies {
		position: absolute;
		inset: 0;
		z-index: 3;
		pointer-events: none;
	}

	.gd-butterfly {
		position: absolute;
		width: 1.05rem;
		height: 0.76rem;
		animation: gd-flutter 5.4s ease-in-out infinite;
	}

	.gd-butterfly::before,
	.gd-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.56rem;
		height: 0.72rem;
		border-radius: 70% 70% 60% 60%;
		border: 1.5px solid #b97614;
		background: linear-gradient(180deg, #ffe27a, #ffb84d);
	}

	.gd-butterfly::before {
		left: 0;
		transform-origin: 100% 50%;
		transform: rotate(-18deg);
	}

	.gd-butterfly::after {
		right: 0;
		transform-origin: 0 50%;
		transform: rotate(18deg);
		border-color: #c65d7a;
		background: linear-gradient(180deg, #ffd0dc, #ff9fb6);
	}

	.gd-butterfly.b1 {
		left: 32%;
		top: 2.9rem;
	}

	.gd-butterfly.b2 {
		left: 56%;
		top: 2.35rem;
		animation-delay: -2.6s;
		animation-duration: 6.2s;
	}

	@keyframes gd-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-6deg);
		}
		25% {
			transform: translate(1.3rem, -0.5rem) rotate(7deg);
		}
		50% {
			transform: translate(2.1rem, 0.25rem) rotate(-4deg);
		}
		75% {
			transform: translate(0.8rem, 0.65rem) rotate(6deg);
		}
	}

	.gd-gantry {
		position: absolute;
		left: 0.7rem;
		right: 0.7rem;
		top: 0.55rem;
		height: 0.46rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d9a35c, #b17733);
		box-shadow:
			0 0.15rem 0 #8e5a22,
			0 0.3rem 0.5rem rgba(90, 55, 20, 0.25);
		z-index: 4;
	}

	.gd-gantry::before,
	.gd-gantry::after {
		content: '';
		position: absolute;
		top: 0.2rem;
		width: 0.42rem;
		height: 0.78rem;
		border-radius: 0 0 0.2rem 0.2rem;
		background: #9c6628;
	}

	.gd-gantry::before {
		left: 0.9rem;
	}

	.gd-gantry::after {
		right: 0.9rem;
	}

	.gd-lamps {
		position: absolute;
		left: 50%;
		top: 0.48rem;
		transform: translateX(-50%);
		z-index: 6;
		display: flex;
		gap: 0.42rem;
		padding: 0.3rem 0.55rem;
		border-radius: 999px;
		background: #3d2c2a;
		border: 2.5px solid #5f463a;
		box-shadow:
			0 0.25rem 0.5rem rgba(40, 25, 15, 0.3),
			inset 0 2px 3px rgba(255, 255, 255, 0.12);
	}

	.gd-lamp {
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: #6a5551;
		box-shadow: inset 0 2px 2px rgba(0, 0, 0, 0.35);
		transition:
			background 120ms ease,
			box-shadow 120ms ease;
	}

	.gd-lamp.l1,
	.gd-lamp.l2 {
		--lamp-on: radial-gradient(circle at 35% 32%, #fff6c8 0%, #ffd35e 48%, #f5a623 100%);
		--lamp-glow: 0 0 0.65rem 0.15rem rgba(255, 196, 70, 0.85);
	}

	.gd-lamp.l3 {
		--lamp-on: radial-gradient(circle at 35% 32%, #e9ffdc 0%, #7fdd76 48%, #3fae4a 100%);
		--lamp-glow: 0 0 0.7rem 0.18rem rgba(94, 220, 110, 0.9);
	}

	.gd-lamps.lit-1 .gd-lamp.l1,
	.gd-lamps.lit-2 .gd-lamp.l1,
	.gd-lamps.lit-2 .gd-lamp.l2,
	.gd-lamps.lit-3 .gd-lamp {
		background: var(--lamp-on);
		box-shadow: var(--lamp-glow);
	}

	.gd-compare {
		position: absolute;
		left: 50%;
		top: 5.45rem;
		transform: translateX(-50%);
		z-index: 7;
		padding: 0.08rem 0.62rem;
		border-radius: 999px;
		background: rgba(255, 249, 236, 0.94);
		border: 2px solid #e0ac3e;
		color: #7a4a12;
		font-size: 0.86rem;
		font-weight: 900;
		line-height: 1.25;
		white-space: nowrap;
		pointer-events: none;
		box-shadow: 0 0.16rem 0.4rem rgba(90, 55, 20, 0.16);
	}

	.gd-lanes {
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		top: 6.4rem;
		bottom: 0.55rem;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		z-index: 5;
	}

	.gd-lane {
		position: relative;
		flex: 1 1 0;
		min-height: 0;
		border-radius: 1rem;
		border: 3px solid #d7a45c;
		background:
			repeating-linear-gradient(90deg, transparent 0 2rem, rgba(190, 128, 52, 0.14) 2rem 2.14rem),
			linear-gradient(180deg, #fbeccd 0%, #f0d59f 100%);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.55),
			inset 0 -0.3rem 0 rgba(160, 105, 40, 0.18),
			0 0.2rem 0.5rem rgba(70, 50, 20, 0.14);
		container-type: inline-size;
		--snail-w: 7.4rem;
		--snail-h: 6.1rem;
		--start-x: 1.8rem;
		--snail-bottom: 0.28rem;
		--finish-pad: 2.6rem;
	}

	.gd-start {
		position: absolute;
		left: 0.5rem;
		top: 0.42rem;
		bottom: 0.42rem;
		width: 0.52rem;
		border-radius: 0.2rem;
		background: repeating-linear-gradient(180deg, #4a342e 0 0.36rem, #fffdf7 0.36rem 0.72rem);
		box-shadow: 0 0 0 1.5px #c99555;
		z-index: 1;
	}

	.gd-finish {
		position: absolute;
		right: 0.5rem;
		top: 0.3rem;
		bottom: 0.3rem;
		width: 1.95rem;
		z-index: 1;
		pointer-events: none;
	}

	.gd-finish-check {
		position: absolute;
		right: 0.25rem;
		top: 0.2rem;
		bottom: 0.2rem;
		width: 0.62rem;
		border-radius: 0.2rem;
		background: repeating-conic-gradient(#4a342e 0 25%, #fffdf7 0 50%) 0 0 / 0.62rem 0.62rem;
		box-shadow: 0 0 0 1.5px #c99555;
	}

	.gd-finish-pole {
		position: absolute;
		right: 1.05rem;
		top: -0.1rem;
		bottom: 0.35rem;
		width: 0.2rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #c98a2b, #8a531a);
	}

	.gd-finish-flag {
		position: absolute;
		right: 0.08rem;
		top: -0.08rem;
		width: 1.15rem;
		height: 0.8rem;
		background: linear-gradient(180deg, #ffd66e, #f5a623);
		clip-path: polygon(0 0, 100% 50%, 0 100%);
		filter: drop-shadow(0 1.5px 0 #8a531a);
	}

	.gd-finish-flower {
		position: absolute;
		right: 1.48rem;
		bottom: 0.12rem;
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd34d 0 28%, #ffffff 29% 100%);
		box-shadow:
			0.6rem 0.08rem 0 -0.14rem #f7a8b8,
			-0.46rem 0.16rem 0 -0.18rem #fff3b0;
	}

	/* ── Snails ────────────────────────────────────────────────────────────── */
	.gd-snail {
		position: absolute;
		left: var(--start-x);
		bottom: var(--snail-bottom);
		width: var(--snail-w);
		height: var(--snail-h);
		margin: 0;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		color: inherit;
		cursor: pointer;
		z-index: 4;
		transform: translateX(0);
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		--finish-x: calc(100cqw - var(--start-x) - var(--snail-w) - var(--finish-pad));
		--travel-ms: 1300ms;
	}

	.gd-snail:disabled {
		cursor: default;
	}

	.gd-snail.travel {
		transform: translateX(var(--finish-x));
		transition: transform var(--travel-ms) linear;
		z-index: 6;
	}

	.gd-stage.reduced .gd-snail.travel {
		transition: none !important;
	}

	.gd-stage.reduced .gd-snail.travel.behind {
		transform: translateX(calc(var(--finish-x) * 0.8));
	}

	.gd-snail:focus-visible {
		outline: 4px solid var(--ring);
		outline-offset: 4px;
		border-radius: 1.2rem;
	}

	.gd-bob {
		position: relative;
		display: block;
		width: 100%;
		height: 100%;
		animation: gd-snail-bob 2.6s ease-in-out infinite;
	}

	.gd-lane.right .gd-bob {
		animation-delay: -1.2s;
	}

	.gd-snail.travel:not(.finished) .gd-bob {
		animation: gd-race-bob 280ms ease-in-out infinite alternate;
	}

	.gd-snail.good .gd-bob {
		animation: gd-good-hop 560ms ease-in-out 1 both;
	}

	.gd-snail.wrong .gd-bob {
		animation: gd-shake 420ms ease-in-out 2 both;
	}

	.gd-snail.winner .gd-bob::after {
		content: '★';
		position: absolute;
		left: 0.1rem;
		top: 0.05rem;
		z-index: 8;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
		text-shadow: 0 1px 0 #ffffff;
		pointer-events: none;
	}

	.gd-body {
		position: absolute;
		inset: 0;
		display: block;
		pointer-events: none;
	}

	.gd-foot {
		position: absolute;
		left: 0.05rem;
		right: 0.1rem;
		bottom: 0.1rem;
		height: 1.5rem;
		border-radius: 999px;
		border: 3px solid var(--snail-line);
		background: var(--snail-skin);
		box-shadow: 0 0.16rem 0 rgba(40, 30, 20, 0.18);
		z-index: 1;
	}

	.gd-head {
		position: absolute;
		right: 0.12rem;
		bottom: 0.85rem;
		width: 2.25rem;
		height: 2.2rem;
		border-radius: 48% 52% 46% 54%;
		border: 3px solid var(--snail-line);
		background: var(--snail-skin);
		z-index: 2;
	}

	.gd-stalk {
		position: absolute;
		bottom: calc(100% - 0.32rem);
		width: 0.26rem;
		height: 1.02rem;
		border-radius: 999px;
		background: var(--snail-line);
		transform-origin: 50% 100%;
	}

	.gd-stalk.s1 {
		right: 0.9rem;
		transform: rotate(-12deg);
	}

	.gd-stalk.s2 {
		right: 0.22rem;
		transform: rotate(12deg);
	}

	.gd-eye {
		position: absolute;
		left: 50%;
		top: -0.34rem;
		width: 0.58rem;
		height: 0.58rem;
		margin-left: -0.29rem;
		border-radius: 50%;
		border: 2.5px solid #3b2a3f;
		background: #fffdf7;
	}

	.gd-eye::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.2rem;
		height: 0.24rem;
		margin: -0.12rem 0 0 -0.1rem;
		border-radius: 50%;
		background: #3b2a3f;
	}

	.gd-smile {
		position: absolute;
		right: 0.22rem;
		bottom: 0.52rem;
		width: 0.7rem;
		height: 0.38rem;
		border-bottom: 2.5px solid #3b2a3f;
		border-radius: 0 0 50% 50%;
	}

	.gd-smile::before {
		content: '';
		position: absolute;
		left: -0.32rem;
		top: 0.02rem;
		width: 0.32rem;
		height: 0.2rem;
		border-radius: 50%;
		background: var(--blush);
	}

	.gd-shell {
		position: absolute;
		left: 0.42rem;
		bottom: 1.15rem;
		width: 4.55rem;
		height: 4.55rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		border: 4px solid var(--shell-line);
		background: var(--shell-bg);
		box-shadow:
			inset -0.25rem -0.3rem 0 rgba(40, 20, 10, 0.2),
			0 0.25rem 0.45rem rgba(30, 20, 10, 0.28);
		z-index: 3;
		transition: filter 160ms ease;
	}

	.gd-swirl {
		position: absolute;
		inset: 0.2rem;
		border-radius: 50%;
		border: 3px dashed var(--swirl);
		pointer-events: none;
	}

	.gd-plate {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		width: 3.9rem;
		padding: 0.2rem 0.14rem 0.22rem;
		border-radius: 0.72rem;
		border: 2.5px solid var(--plate-line);
		background: var(--plate-bg);
		box-shadow:
			0 0.14rem 0 rgba(70, 40, 10, 0.3),
			inset 0 1px 0 rgba(255, 255, 255, 0.7);
		transform: rotate(-3deg);
	}

	.gd-plate-tag {
		font-size: 0.62rem;
		font-weight: 900;
		line-height: 1;
		color: var(--plate-tag);
	}

	.gd-plate-num {
		font-size: 2.05rem;
		font-weight: 900;
		line-height: 1.02;
		letter-spacing: -0.03em;
		color: var(--plate-num);
		text-shadow: 0 1px 0 rgba(255, 255, 255, 0.5);
	}

	.gd-plate-num.two {
		font-size: 1.66rem;
		letter-spacing: -0.05em;
	}

	.gd-gauge {
		display: flex;
		align-items: flex-end;
		gap: 0.12rem;
		height: 0.26rem;
		margin-top: 0.08rem;
	}

	.gd-gauge i {
		display: block;
		width: 0.3rem;
		border-radius: 999px;
		background: var(--gauge);
	}

	.gd-gauge i:nth-child(1) {
		height: 0.12rem;
		opacity: 0.65;
	}

	.gd-gauge i:nth-child(2) {
		height: 0.19rem;
		opacity: 0.82;
	}

	.gd-gauge i:nth-child(3) {
		height: 0.26rem;
	}

	.gd-snail:not(:disabled):hover .gd-shell {
		filter: brightness(1.08);
	}

	.gd-snail.chosen .gd-shell {
		box-shadow:
			inset -0.25rem -0.3rem 0 rgba(40, 20, 10, 0.2),
			0 0 0 4px rgba(245, 166, 35, 0.62),
			0 0 1rem rgba(245, 166, 35, 0.55),
			0 0.25rem 0.45rem rgba(30, 20, 10, 0.25);
	}

	.gd-snail.good {
		--snail-line: #5f9f58;
		--snail-skin: linear-gradient(180deg, #eefae4, #c8e9b8);
		--shell-line: #4f9f4a;
		--shell-bg: radial-gradient(circle at 35% 30%, #f2fbe9 0%, #bde6a9 55%, #8bcb7e 100%);
		--swirl: rgba(47, 107, 52, 0.45);
		--plate-bg: linear-gradient(180deg, #f4fded, #c9ecb8);
		--plate-line: #4f9f4a;
		--plate-tag: #2f6b34;
		--plate-num: #23592a;
		--gauge: #3f8f42;
	}

	.gd-stage .gd-snail.good .gd-shell {
		box-shadow:
			inset -0.25rem -0.3rem 0 rgba(63, 140, 70, 0.2),
			0 0 0 5px rgba(111, 191, 115, 0.5),
			0 0 1.5rem rgba(111, 191, 115, 0.72),
			0 0.25rem 0.45rem rgba(40, 60, 30, 0.22);
	}

	.gd-stage .gd-snail.good .gd-plate {
		box-shadow:
			0 0 0.95rem rgba(111, 191, 115, 0.65),
			0 0.14rem 0 rgba(40, 90, 45, 0.3);
	}

	.gd-snail.wrong {
		--snail-line: #cf5a52;
		--snail-skin: linear-gradient(180deg, #fff0ec, #f7c7c0);
		--shell-line: #c9453e;
		--shell-bg: radial-gradient(circle at 35% 30%, #fff0ec 0%, #f7b6ad 55%, #e78c82 100%);
		--swirl: rgba(160, 55, 48, 0.45);
		--plate-bg: linear-gradient(180deg, #fff3ef, #f9c9c1);
		--plate-line: #d9534f;
		--plate-tag: #a3352f;
		--plate-num: #8c2a25;
		--gauge: #d9534f;
	}

	.gd-stage .gd-snail.wrong .gd-shell {
		box-shadow:
			inset -0.25rem -0.3rem 0 rgba(160, 60, 50, 0.2),
			0 0 0 5px rgba(228, 87, 79, 0.42),
			0 0 1.2rem rgba(228, 87, 79, 0.55),
			0 0.25rem 0.45rem rgba(60, 30, 25, 0.22);
	}

	.gd-stage .gd-snail.wrong .gd-plate {
		box-shadow:
			0 0 0.8rem rgba(228, 87, 79, 0.5),
			0 0.14rem 0 rgba(120, 45, 40, 0.3);
	}

	.gd-snail.winner:not(.good):not(.wrong) .gd-shell {
		box-shadow:
			inset -0.25rem -0.3rem 0 rgba(40, 20, 10, 0.2),
			0 0 0 4px rgba(245, 166, 35, 0.72),
			0 0 1.25rem rgba(245, 166, 35, 0.7),
			0 0.25rem 0.45rem rgba(30, 20, 10, 0.25);
	}

	@keyframes gd-snail-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-1deg);
		}
		50% {
			transform: translateY(-0.14rem) rotate(1deg);
		}
	}

	@keyframes gd-race-bob {
		from {
			transform: translateY(0) rotate(-1.6deg);
		}
		to {
			transform: translateY(-0.13rem) rotate(1.6deg);
		}
	}

	@keyframes gd-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.6rem) scale(1.06);
		}
		62% {
			transform: translateY(0.08rem) scale(0.97);
		}
		82% {
			transform: translateY(-0.22rem) scale(1.02);
		}
	}

	@keyframes gd-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.34rem) rotate(-4deg);
		}
		45% {
			transform: translateX(0.32rem) rotate(4deg);
		}
		70% {
			transform: translateX(-0.2rem) rotate(-2deg);
		}
		88% {
			transform: translateX(0.12rem) rotate(1deg);
		}
	}

	/* ── Verdict ribbon + sparks ──────────────────────────────────────────── */
	.gd-verdict {
		position: absolute;
		right: 2.2rem;
		top: 0.28rem;
		z-index: 8;
		display: inline-flex;
		align-items: center;
		gap: 0.32rem;
		padding: 0.18rem 0.72rem 0.18rem 0.28rem;
		border-radius: 999px;
		border: 2.5px solid #ffffff;
		background: linear-gradient(180deg, #56b25a, #3f8f42);
		color: #ffffff;
		font-weight: 900;
		font-size: 0.86rem;
		line-height: 1.15;
		white-space: nowrap;
		box-shadow:
			0 0.25rem 0.6rem rgba(40, 80, 40, 0.3),
			0.55rem 0.5rem 0 -0.2rem #2f7233,
			-0.55rem 0.5rem 0 -0.2rem #2f7233;
		animation: gd-badge-pop 360ms cubic-bezier(0.2, 1.4, 0.45, 1) both;
		pointer-events: none;
	}

	.gd-verdict b {
		display: grid;
		place-items: center;
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 50%;
		background: #ffffff;
		color: #3f8f42;
		font-size: 0.95rem;
		line-height: 1;
	}

	.gd-verdict.wrong {
		background: linear-gradient(180deg, #ec6d66, #d9534f);
		box-shadow:
			0 0.25rem 0.6rem rgba(110, 40, 35, 0.3),
			0.55rem 0.5rem 0 -0.2rem #b93a34,
			-0.55rem 0.5rem 0 -0.2rem #b93a34;
	}

	.gd-verdict.wrong b {
		color: #d9534f;
	}

	@keyframes gd-badge-pop {
		0% {
			opacity: 0;
			transform: scale(0.5) translateY(0.4rem) rotate(-4deg);
		}
		100% {
			opacity: 1;
			transform: scale(1) translateY(0) rotate(0deg);
		}
	}

	.gd-burst {
		position: absolute;
		left: 42%;
		top: 40%;
		width: 0;
		height: 0;
		display: block;
		z-index: 9;
		pointer-events: none;
	}

	.gd-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.72rem;
		height: 0.72rem;
		margin: -0.36rem 0 0 -0.36rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff8cf, #ffd34d 55%, #f5a623);
		box-shadow: 0 0 0 2px #fff6d8;
		animation: gd-spark-burst 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	@keyframes gd-spark-burst {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.3) rotate(var(--rot, 0deg));
		}
		14% {
			opacity: 1;
		}
		70% {
			opacity: 0.95;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx, 0), var(--dy, 0)) scale(1.05) rotate(var(--rot, 0deg));
		}
	}

	@media (max-width: 640px) {
		.gd-prompt {
			font-size: 1.6rem;
		}
		.gd-help-line {
			font-size: 0.8rem;
			padding: 0.3rem 0.65rem;
		}
		.gd-pip {
			width: 0.95rem;
			height: 0.95rem;
		}
		.gd-stage {
			height: 22.4rem;
		}
		.gd-gantry {
			left: 0.5rem;
			right: 0.5rem;
			top: 0.45rem;
			height: 0.38rem;
		}
		.gd-gantry::before,
		.gd-gantry::after {
			top: 0.16rem;
			width: 0.34rem;
			height: 0.6rem;
		}
		.gd-lamps {
			top: 0.4rem;
			gap: 0.3rem;
			padding: 0.22rem 0.4rem;
			border-width: 2px;
		}
		.gd-lamp {
			width: 0.78rem;
			height: 0.78rem;
		}
		.gd-compare {
			top: 5.25rem;
			font-size: 0.74rem;
			padding: 0.06rem 0.5rem;
		}
		.gd-sun {
			top: 2.1rem;
			right: 0.65rem;
			width: 2.2rem;
			height: 2.2rem;
		}
		.gd-cloud {
			width: 3.4rem;
			height: 1.05rem;
		}
		.gd-cloud::before {
			left: 0.5rem;
			top: -0.38rem;
			width: 1.36rem;
			height: 1.36rem;
		}
		.gd-cloud::after {
			left: 1.55rem;
			top: -0.58rem;
			width: 1.66rem;
			height: 1.66rem;
		}
		.gd-cloud.c1 {
			left: 4%;
			top: 2.7rem;
		}
		.gd-cloud.c2 {
			right: 22%;
			top: 3.35rem;
			width: 2.7rem;
			height: 0.9rem;
		}
		.gd-cloud.c2::before {
			left: 0.38rem;
			top: -0.3rem;
			width: 1.06rem;
			height: 1.06rem;
		}
		.gd-cloud.c2::after {
			left: 1.28rem;
			top: -0.45rem;
			width: 1.26rem;
			height: 1.26rem;
		}
		.gd-hill.back {
			top: 3.5rem;
			height: 3.4rem;
		}
		.gd-hill.front {
			top: 4.2rem;
			height: 3rem;
		}
		.gd-grass {
			top: 26%;
		}
		.gd-butterfly.b1 {
			left: 31%;
			top: 2.55rem;
		}
		.gd-butterfly.b2 {
			left: 54%;
			top: 2.15rem;
		}
		.gd-flower {
			width: 0.66rem;
			height: 0.66rem;
		}
		.gd-flower.f1 {
			top: 5.2rem;
			left: 3%;
		}
		.gd-flower.f2 {
			top: 5.5rem;
			left: 12%;
		}
		.gd-flower.f3 {
			top: 5.55rem;
			left: 45%;
		}
		.gd-flower.f4 {
			top: 5.3rem;
			right: 32%;
		}
		.gd-flower.f5 {
			top: 5.5rem;
			right: 11%;
		}
		.gd-flower.f6 {
			top: 5.2rem;
			right: 2.5%;
		}
		.gd-lanes {
			left: 0.42rem;
			right: 0.42rem;
			top: 6rem;
			bottom: 0.45rem;
			gap: 0.42rem;
		}
		.gd-lane {
			border-width: 2.5px;
			border-radius: 0.85rem;
			--snail-w: 5.6rem;
			--snail-h: 4.75rem;
			--start-x: 1.25rem;
			--snail-bottom: 0.2rem;
			--finish-pad: 2.15rem;
		}
		.gd-start {
			left: 0.35rem;
			top: 0.32rem;
			bottom: 0.32rem;
			width: 0.4rem;
			background: repeating-linear-gradient(180deg, #4a342e 0 0.26rem, #fffdf7 0.26rem 0.52rem);
		}
		.gd-finish {
			right: 0.35rem;
			top: 0.22rem;
			bottom: 0.22rem;
			width: 1.6rem;
		}
		.gd-finish-check {
			right: 0.18rem;
			width: 0.5rem;
			background-size: 0.5rem 0.5rem;
		}
		.gd-finish-pole {
			right: 0.86rem;
			width: 0.16rem;
		}
		.gd-finish-flag {
			right: 0.02rem;
			width: 0.95rem;
			height: 0.64rem;
		}
		.gd-finish-flower {
			right: 1.2rem;
			bottom: 0.08rem;
			width: 0.62rem;
			height: 0.62rem;
		}
		/* Smaller snails on phones (still ≥ 44 px tap targets: 5.6 × 4.75 rem). */
		.gd-foot {
			right: 0.06rem;
			bottom: 0.08rem;
			height: 1.12rem;
			border-width: 2.5px;
		}
		.gd-head {
			right: 0.08rem;
			bottom: 0.62rem;
			width: 1.72rem;
			height: 1.7rem;
			border-width: 2.5px;
		}
		.gd-stalk {
			bottom: calc(100% - 0.26rem);
			width: 0.2rem;
			height: 0.8rem;
		}
		.gd-stalk.s1 {
			right: 0.68rem;
		}
		.gd-stalk.s2 {
			right: 0.16rem;
		}
		.gd-eye {
			top: -0.26rem;
			width: 0.44rem;
			height: 0.44rem;
			margin-left: -0.22rem;
			border-width: 2px;
		}
		.gd-eye::after {
			width: 0.16rem;
			height: 0.19rem;
			margin: -0.095rem 0 0 -0.08rem;
		}
		.gd-smile {
			right: 0.16rem;
			bottom: 0.38rem;
			width: 0.54rem;
			height: 0.3rem;
			border-bottom-width: 2px;
		}
		.gd-smile::before {
			left: -0.24rem;
			width: 0.24rem;
			height: 0.15rem;
		}
		.gd-shell {
			left: 0.3rem;
			bottom: 0.86rem;
			width: 3.42rem;
			height: 3.42rem;
			border-width: 3px;
		}
		.gd-swirl {
			inset: 0.15rem;
			border-width: 2px;
		}
		.gd-plate {
			width: 2.98rem;
			padding: 0.13rem 0.1rem 0.15rem;
			border-radius: 0.56rem;
			border-width: 2px;
		}
		.gd-plate-tag {
			font-size: 0.5rem;
		}
		.gd-plate-num {
			font-size: 1.58rem;
		}
		.gd-plate-num.two {
			font-size: 1.28rem;
		}
		.gd-gauge {
			height: 0.2rem;
			gap: 0.09rem;
			margin-top: 0.05rem;
		}
		.gd-gauge i {
			width: 0.24rem;
		}
		.gd-gauge i:nth-child(1) {
			height: 0.09rem;
		}
		.gd-gauge i:nth-child(2) {
			height: 0.145rem;
		}
		.gd-gauge i:nth-child(3) {
			height: 0.2rem;
		}
		.gd-snail.winner .gd-bob::after {
			font-size: 0.9rem;
		}
		.gd-spark {
			width: 0.56rem;
			height: 0.56rem;
			margin: -0.28rem 0 0 -0.28rem;
		}
		.gd-verdict {
			right: 1.75rem;
			top: 0.16rem;
			gap: 0.24rem;
			padding: 0.12rem 0.52rem 0.12rem 0.2rem;
			border-width: 2px;
			font-size: 0.7rem;
			box-shadow:
				0 0.18rem 0.4rem rgba(40, 80, 40, 0.3),
				0.38rem 0.36rem 0 -0.14rem #2f7233,
				-0.38rem 0.36rem 0 -0.14rem #2f7233;
		}
		.gd-verdict.wrong {
			box-shadow:
				0 0.18rem 0.4rem rgba(110, 40, 35, 0.3),
				0.38rem 0.36rem 0 -0.14rem #b93a34,
				-0.38rem 0.36rem 0 -0.14rem #b93a34;
		}
		.gd-verdict b {
			width: 1.05rem;
			height: 1.05rem;
			font-size: 0.74rem;
		}
		.gd-win-art {
			width: 10rem;
		}
		.gd-win-cue {
			width: 4rem;
			height: 4rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.gd-wrap :where(*),
		.gd-wrap :where(*)::before,
		.gd-wrap :where(*)::after,
		.gd-win-art,
		.gd-win-cue :global(svg) {
			animation: none !important;
			transition: none !important;
		}
		.gd-burst,
		.gd-spark {
			display: none !important;
		}
		.gd-stage.reduced .gd-snail.travel {
			transition: none !important;
		}
		.gd-stage.reduced .gd-snail.travel.behind {
			transform: translateX(calc(var(--finish-x) * 0.8));
		}
		.gd-snail:not(:disabled):hover .gd-shell {
			filter: none;
		}
	}
</style>
