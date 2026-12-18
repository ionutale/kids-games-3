<script lang="ts">
	/**
	 * Animal homes — Golden morning garden.
	 * A sunny golden-hour garden holds a wooden hub plaque with the prompt
	 * sticker and 2–5 wooden signpost tokens at the ends of honey-dashed trails.
	 * Tap a signpost: the sticker hops along the trail with a glowing gold trace,
	 * the right match gets a green ring, a partner badge, a dozen sparkles and a
	 * blooming sunflower pip; a wrong one wobbles coral and locks briefly.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		HOME_ROUNDS,
		MAX_HOME_LEVEL,
		getHomeLevel,
		isHomeId,
		pickRounds,
		type AnimalHomeRound,
		type HomeAnimalId,
		type HomeId
	} from '#lib/animal-homes.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import HomeArt from '#lib/components/HomeArt.svelte';
	import HomeAnimalArt from '#lib/components/HomeAnimalArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const TRAVEL_MS = 560;
	const ADVANCE_MS = 1040;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	/** Stage positions (% of stage) for the hub and 2–5 destination signposts. */
	const TRAIL_HUB = { x: 50, y: 22 };
	const TRAIL_LAYOUTS: Record<number, Array<{ x: number; y: number }>> = {
		2: [
			{ x: 18, y: 66 },
			{ x: 82, y: 66 }
		],
		3: [
			{ x: 16, y: 57 },
			{ x: 50, y: 84 },
			{ x: 84, y: 57 }
		],
		4: [
			{ x: 13, y: 48 },
			{ x: 37, y: 82 },
			{ x: 63, y: 82 },
			{ x: 87, y: 48 }
		],
		5: [
			{ x: 12, y: 43 },
			{ x: 30, y: 77 },
			{ x: 50, y: 88 },
			{ x: 70, y: 77 },
			{ x: 88, y: 43 }
		]
	};

	function trailSpots(count: number): Array<{ x: number; y: number }> {
		return (TRAIL_LAYOUTS[count] ?? TRAIL_LAYOUTS[5]).slice(0, count);
	}

	function trailPath(x: number, y: number): string {
		const cx = (TRAIL_HUB.x + x) / 2 + (x < 48 ? -5 : x > 52 ? 5 : 0);
		const cy = (TRAIL_HUB.y + y) / 2 + 3;
		return `M ${TRAIL_HUB.x} ${TRAIL_HUB.y} Q ${cx} ${cy} ${x} ${y}`;
	}

	type Choice = HomeAnimalId | HomeId;

	interface TrailFlight {
		x: number;
		y: number;
		dx: number;
		dy: number;
		hx: number;
		hy: number;
		size: number;
		choice: Choice;
	}

	let rounds = $state<AnimalHomeRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<Choice | null>(null);
	let rightValue = $state<Choice | null>(null);
	let paired = $state(false);
	let travel = $state<TrailFlight | null>(null);
	let stageEl = $state<HTMLDivElement | undefined>(undefined);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let pairTimer: ReturnType<typeof setTimeout> | null = null;
	let advanceTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getHomeLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const spots = $derived(current ? trailSpots(current.options.length) : []);
	const rightSpot = $derived(
		rightValue && current ? (spots[current.options.indexOf(rightValue)] ?? null) : null
	);
	const look = $derived(stage === 1 && feedback === null && !won && current !== null);
	const promptText = $derived(
		current
			? current.mode === 'animal-to-home'
				? m.homes_prompt_home({ animal: animalLabel(current.animal) })
				: m.homes_prompt_animal({ home: homeLabel(current.home) })
			: ''
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/animal-homes', { locale }));
	const nextHref = $derived(localizeHref(`/play/animal-homes/${levelNumber + 1}`, { locale }));

	function animalLabel(animal: HomeAnimalId): string {
		if (animal === 'bird') return m.homes_bird();
		if (animal === 'fish') return m.homes_fish();
		if (animal === 'bunny') return m.homes_bunny();
		if (animal === 'dog') return m.homes_dog();
		if (animal === 'bear') return m.homes_bear();
		if (animal === 'bee') return m.homes_bee();
		return m.homes_cat();
	}

	function homeLabel(home: HomeId): string {
		if (home === 'nest') return m.homes_nest();
		if (home === 'water') return m.homes_water();
		if (home === 'burrow') return m.homes_burrow();
		if (home === 'kennel') return m.homes_kennel();
		if (home === 'cave') return m.homes_cave();
		if (home === 'hive') return m.homes_hive();
		return m.homes_cushion();
	}

	function choiceLabel(choice: Choice): string {
		return isHomeId(choice) ? homeLabel(choice) : animalLabel(choice);
	}

	function reducedMotion(): boolean {
		return (
			typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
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
	function clearPairTimer(): void {
		if (pairTimer) {
			clearTimeout(pairTimer);
			pairTimer = null;
		}
	}
	function clearAdvanceTimer(): void {
		if (advanceTimer) {
			clearTimeout(advanceTimer);
			advanceTimer = null;
		}
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearWrongTimer();
		clearPairTimer();
		clearAdvanceTimer();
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
		clearPairTimer();
		clearAdvanceTimer();
		feedback = null;
		wrongValue = null;
		rightValue = null;
		paired = false;
		travel = null;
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
		pips = Array.from({ length: HOME_ROUNDS }, () => false);
		won = false;
		feedback = null;
		wrongValue = null;
		rightValue = null;
		paired = false;
		travel = null;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: HOME_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		won = false;
		feedback = null;
		wrongValue = null;
		rightValue = null;
		paired = false;
		travel = null;
		const cleared = loadProgress(localStorage)['animal-homes'].cleared;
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
		if (won || rounds === null || busy) return;
		manualHints += 1;
		poke();
	}

	function answer(choice: Choice): void {
		if (won || rounds === null || current === null || busy) return;
		poke();
		const snapshot = rounds;
		if (choice === current.answer) {
			wrongValue = null;
			rightValue = choice;
			feedback = 'correct';
			paired = false;
			playSfx('correct');
			const animate = !reducedMotion() && stageEl;
			if (animate && stageEl) {
				const hubEl = stageEl.querySelector<HTMLElement>('.hm-hub .hm-token');
				const destEl = stageEl.querySelector<HTMLElement>(
					`.hm-dest[data-choice="${choice}"] .hm-token`
				);
				if (hubEl && destEl) {
					const sr = stageEl.getBoundingClientRect();
					const animalToHome = current.mode === 'animal-to-home';
					const from = (animalToHome ? hubEl : destEl).getBoundingClientRect();
					const to = (animalToHome ? destEl : hubEl).getBoundingClientRect();
					const dx = to.left - from.left;
					const dy = to.top - from.top;
					travel = {
						x: from.left - sr.left + from.width / 2,
						y: from.top - sr.top + from.height / 2,
						dx,
						dy,
						hx: dx / 2,
						hy: dy / 2 - 34,
						size: from.width,
						choice: animalToHome ? current.animal : choice
					};
					clearPairTimer();
					pairTimer = setTimeout(() => {
						pairTimer = null;
						if (!alive) return;
						paired = true;
						travel = null;
					}, TRAVEL_MS);
				} else {
					paired = true;
				}
			} else {
				paired = true;
			}
			clearAdvanceTimer();
			advanceTimer = setTimeout(() => {
				advanceTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundIndex ? true : done));
				feedback = null;
				wrongValue = null;
				rightValue = null;
				paired = false;
				travel = null;
				if (!snapshot) return;
				if (roundIndex + 1 >= snapshot.length) {
					won = true;
					playSfx('win');
					clearTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'animal-homes', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex += 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			rightValue = null;
			paired = false;
			travel = null;
			wrongValue = choice;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			clearWrongTimer();
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongValue = null;
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

{#snippet burst(x: number, y: number)}
	<span class="hm-burst" style={`left:${x}%; top:${y}%;`} aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="hm-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.homes_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="prompt">…</p>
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
			{#if current}
				{@const animalToHome = current.mode === 'animal-to-home'}
				{@const hubChoice = animalToHome ? current.animal : current.home}
				<div class="hm-wrap">
					<p class="hm-prompt">{promptText}</p>
					<p class="hm-help-line">{m.homes_garden_help()}</p>
					<div class="hm-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="hm-pip" class:full={done}></span>
						{/each}
					</div>

					<div
						class="hm-stage"
						class:hm-look={look}
						data-feedback={feedback ?? ''}
						data-round={roundIndex + 1}
						bind:this={stageEl}
					>
						<span class="hm-glow" aria-hidden="true"></span>
						<span class="hm-sun" aria-hidden="true"><span class="hm-rays"></span></span>
						<span class="hm-cloud c1" aria-hidden="true"></span>
						<span class="hm-cloud c2" aria-hidden="true"></span>
						<span class="hm-cloud c3" aria-hidden="true"></span>
						<span class="hm-hill h1" aria-hidden="true"></span>
						<span class="hm-hill h2" aria-hidden="true"></span>
						<span class="hm-fence" aria-hidden="true"></span>
						<span class="hm-sunflower s1" aria-hidden="true"></span>
						<span class="hm-sunflower s2" aria-hidden="true"></span>
						<span class="hm-sunflower s3" aria-hidden="true"></span>
						<span class="hm-sunflower s4" aria-hidden="true"></span>
						<span class="hm-flower f1" aria-hidden="true"></span>
						<span class="hm-flower f2" aria-hidden="true"></span>
						<span class="hm-flower f3" aria-hidden="true"></span>
						<span class="hm-butterfly b1" aria-hidden="true"></span>
						<span class="hm-butterfly b2" aria-hidden="true"></span>

						<svg
							class="hm-paths"
							viewBox="0 0 100 100"
							preserveAspectRatio="none"
							aria-hidden="true"
						>
							{#each spots as spot, index (index)}
								{@const option = current.options[index]}
								<path
									class="hm-path"
									class:wrong={feedback === 'wrong' && wrongValue === option}
									class:good={feedback === 'correct' && rightValue === option}
									class:hint={stage === 2 && feedback === null && !won && option === current.answer}
									d={trailPath(spot.x, spot.y)}
									vector-effect="non-scaling-stroke"
								/>
							{/each}
							{#if rightValue && rightSpot}
								<path
									class="hm-trace"
									d={trailPath(rightSpot.x, rightSpot.y)}
									pathLength="1"
									vector-effect="non-scaling-stroke"
								/>
							{/if}
						</svg>

						<div
							class="hm-hub"
							class:good={feedback === 'correct' && current.mode === 'home-to-animal'}
							class:hint={look}
						>
							<span class="hm-leaf l1" aria-hidden="true"></span>
							<span class="hm-leaf l2" aria-hidden="true"></span>
							<span
								class="hm-token big"
								class:gone={feedback === 'correct' && current.mode === 'animal-to-home'}
							>
								{#if isHomeId(hubChoice)}
									<HomeArt home={hubChoice} label={choiceLabel(hubChoice)} />
								{:else}
									<HomeAnimalArt animal={hubChoice} label={choiceLabel(hubChoice)} />
								{/if}
								{#if paired && feedback === 'correct' && current.mode === 'home-to-animal'}
									<span class="hm-badge">
										<HomeAnimalArt animal={current.animal} />
									</span>
								{/if}
							</span>
						</div>

						{#each spots as spot, index (index)}
							{@const option = current.options[index]}
							{@const isRight = feedback === 'correct' && rightValue === option}
							<button
								class="hm-dest"
								class:wrong={feedback === 'wrong' && wrongValue === option}
								class:good={isRight}
								class:hint={stage === 2 && feedback === null && !won && option === current.answer}
								data-choice={option}
								style={`left:${spot.x}%; top:${spot.y}%;`}
								type="button"
								aria-label={choiceLabel(option)}
								disabled={feedback !== null || won}
								onclick={() => answer(option)}
							>
								<span
									class="hm-token"
									class:hide={isRight && animalToHome && !paired}
									class:left={isRight && !animalToHome}
								>
									{#if isHomeId(option)}
										<HomeArt home={option} label={choiceLabel(option)} />
									{:else}
										<HomeAnimalArt animal={option} label={choiceLabel(option)} i={index} />
									{/if}
									{#if isRight && animalToHome && paired}
										<span class="hm-badge">
											<HomeAnimalArt animal={current.animal} />
										</span>
									{/if}
								</span>
								<span class="hm-label">{choiceLabel(option)}</span>
							</button>
						{/each}

						{#if travel}
							<span
								class="hm-travel"
								style={`left:${travel.x}px; top:${travel.y}px; width:${travel.size}px; height:${travel.size}px; --gt-dx:${travel.dx}px; --gt-dy:${travel.dy}px; --gt-hx:${travel.hx}px; --gt-hy:${travel.hy}px;`}
								aria-hidden="true"
							>
								<span class="hm-token">
									{#if isHomeId(travel.choice)}
										<HomeArt home={travel.choice} />
									{:else}
										<HomeAnimalArt animal={travel.choice} />
									{/if}
								</span>
							</span>
						{/if}

						{#if feedback === 'correct' && paired && rightSpot}
							{@render burst(rightSpot.x, rightSpot.y)}
						{/if}
					</div>

					<p
						class="feedback hm-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if stage >= 1}
						<div class="hint-box hm-hint">
							{#if stage === 1}
								{m.homes_hint()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="hm-prompt">…</p>
			{/if}
		{:else}
			<Confetti />
			<div class="win">
				<div class="hm-win-art" aria-hidden="true">
					<HomeAnimalArt animal="bird" />
					<HomeArt home="nest" />
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="hm-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_HOME_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_HOME_LEVEL}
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
	.hm-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.hm-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.hm-help-line {
		margin: 0 auto 0.35rem;
		max-width: 34rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}

	.hm-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		width: fit-content;
		margin: 0.3rem auto 0.65rem;
		padding: 0.28rem 0.5rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.hm-pip {
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.hm-pip.full {
		border: 0;
		background:
			radial-gradient(circle at 50% 50%, #7a4a1c 0 24%, #a86a2a 26% 34%, transparent 36%),
			repeating-conic-gradient(#f7b52c 0 18deg, #ffd35c 18deg 36deg);
		box-shadow: 0 0.12rem 0.25rem rgba(120, 70, 15, 0.25);
		transform: scale(1.1) rotate(12deg);
	}

	.hm-stage {
		position: relative;
		height: 31rem;
		border-radius: 1.35rem;
		overflow: hidden;
		box-sizing: border-box;
		border: 1px solid #c9a86b;
		background: linear-gradient(
			180deg,
			#f9d7a4 0%,
			#fde6bd 14%,
			#cfeafa 38%,
			#e9f6ff 44%,
			#d9f0bd 44%,
			#a9d98f 100%
		);
	}

	.hm-glow {
		position: absolute;
		inset: 0 0 56% 0;
		background:
			radial-gradient(circle at 16% 18%, rgba(255, 236, 170, 0.85), transparent 42%),
			radial-gradient(circle at 82% 30%, rgba(255, 255, 255, 0.35), transparent 45%);
		pointer-events: none;
	}

	.hm-sun {
		position: absolute;
		left: 1.25rem;
		top: 0.95rem;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff6c8, #ffd66e 55%, #f6b23a);
		box-shadow:
			0 0 0 0.6rem rgba(255, 214, 110, 0.3),
			0 0 2.2rem rgba(255, 200, 90, 0.6);
		pointer-events: none;
	}

	.hm-rays {
		position: absolute;
		inset: -1.4rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 222, 130, 0.55) 0 6deg,
			transparent 6deg 22deg
		);
		-webkit-mask: radial-gradient(circle, transparent 0 54%, #000 62%);
		mask: radial-gradient(circle, transparent 0 54%, #000 62%);
		pointer-events: none;
	}

	.hm-cloud {
		position: absolute;
		height: 1.1rem;
		border-radius: 999px;
		background: #fffaf0;
		opacity: 0.9;
		pointer-events: none;
	}

	.hm-cloud::before,
	.hm-cloud::after {
		content: '';
		position: absolute;
		bottom: 0.24rem;
		border-radius: 50%;
		background: #fffaf0;
	}

	.hm-cloud::before {
		left: 18%;
		width: 1.45rem;
		height: 1.45rem;
	}

	.hm-cloud::after {
		left: 46%;
		width: 1.8rem;
		height: 1.8rem;
	}

	.hm-cloud.c1 {
		left: 28%;
		top: 1.3rem;
		width: 4rem;
	}

	.hm-cloud.c2 {
		right: 22%;
		top: 2.6rem;
		width: 3rem;
		height: 0.9rem;
		opacity: 0.78;
	}

	.hm-cloud.c3 {
		right: 5%;
		top: 1rem;
		width: 2.4rem;
		height: 0.75rem;
		opacity: 0.68;
	}

	.hm-hill {
		position: absolute;
		border-radius: 50%;
		pointer-events: none;
	}

	.hm-hill.h1 {
		left: -18%;
		bottom: 14%;
		width: 70%;
		height: 32%;
		background: radial-gradient(circle at 50% 30%, #c6e8ac, #b4dd98);
	}

	.hm-hill.h2 {
		right: -20%;
		bottom: 8%;
		width: 78%;
		height: 34%;
		background: radial-gradient(circle at 50% 30%, #a8d98e, #96cc7e);
	}

	.hm-fence {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 55.5%;
		height: 0.62rem;
		background:
			linear-gradient(#fff9ec, #fff9ec) center / 100% 0.16rem no-repeat,
			repeating-linear-gradient(90deg, #fffdf7 0 0.4rem, transparent 0.4rem 0.82rem);
		opacity: 0.9;
		pointer-events: none;
	}

	.hm-sunflower {
		position: absolute;
		bottom: 55.5%;
		width: 1.45rem;
		height: 2.1rem;
		pointer-events: none;
		transform-origin: bottom center;
	}

	.hm-sunflower::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.14rem;
		height: 1.3rem;
		background: linear-gradient(#6aa84f, #4f8f3a);
		transform: translateX(-50%);
		border-radius: 999px;
	}

	.hm-sunflower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 1.15rem;
		height: 1.15rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background:
			radial-gradient(circle at 50% 50%, #7a4a1c 0 24%, #a86a2a 26% 34%, transparent 36%),
			repeating-conic-gradient(#f7b52c 0 18deg, #ffd35c 18deg 36deg);
		box-shadow: 0 0.12rem 0.2rem rgba(100, 65, 20, 0.2);
	}

	.hm-sunflower.s1 {
		left: 5%;
		transform: scale(0.92);
	}

	.hm-sunflower.s2 {
		left: 63%;
		transform: scale(1.06);
	}

	.hm-sunflower.s3 {
		right: 9%;
		transform: scale(0.86);
	}

	.hm-sunflower.s4 {
		left: 31%;
		transform: scale(0.76);
	}

	.hm-flower {
		position: absolute;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: #fff6a8;
		box-shadow: 0 0 0 0.18rem rgba(255, 255, 255, 0.65);
		pointer-events: none;
	}

	.hm-flower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.2rem;
		height: 0.2rem;
		border-radius: 50%;
		background: #f5a623;
		transform: translate(-50%, -50%);
	}

	.hm-flower.f1 {
		left: 8%;
		bottom: 8%;
		background: #f4a3c0;
	}

	.hm-flower.f2 {
		left: 56%;
		bottom: 6%;
	}

	.hm-flower.f3 {
		right: 8%;
		bottom: 30%;
		background: #fffdf7;
	}

	.hm-butterfly {
		position: absolute;
		width: 0.6rem;
		height: 0.42rem;
		pointer-events: none;
		animation: hm-flutter 2.4s ease-in-out infinite alternate;
	}

	.hm-butterfly::before,
	.hm-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.3rem;
		height: 0.42rem;
		border-radius: 60% 60% 50% 50%;
		background: #f6a3c0;
	}

	.hm-butterfly::before {
		left: 0;
		transform: rotate(-24deg);
	}

	.hm-butterfly::after {
		right: 0;
		transform: rotate(24deg);
		background: #f8c04b;
	}

	.hm-butterfly.b1 {
		left: 22%;
		top: 19%;
	}

	.hm-butterfly.b2 {
		right: 25%;
		top: 26%;
		animation-delay: 600ms;
		transform: scale(0.85);
	}

	@keyframes hm-flutter {
		0% {
			transform: translate(0, 0) rotate(-6deg);
		}
		100% {
			transform: translate(0.35rem, -0.3rem) rotate(8deg);
		}
	}

	.hm-leaf {
		position: absolute;
		width: 1.5rem;
		height: 0.8rem;
		background: linear-gradient(135deg, #8fd07f, #5da85f);
		border-radius: 100% 0 100% 0;
		box-shadow: inset 0 0.08rem 0.15rem rgba(255, 255, 255, 0.35);
		pointer-events: none;
		z-index: 0;
	}

	.hm-leaf.l1 {
		left: -1.15rem;
		top: 0.55rem;
		transform: rotate(-24deg);
	}

	.hm-leaf.l2 {
		right: -1.15rem;
		top: 0.45rem;
		transform: scaleX(-1) rotate(-24deg);
	}

	.hm-paths {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
		z-index: 1;
	}

	.hm-path {
		fill: none;
		stroke: #e4b06a;
		stroke-width: 3;
		stroke-dasharray: 5 6;
		stroke-linecap: round;
		transition: stroke 180ms ease;
	}

	.hm-path.wrong {
		stroke: #e4574f;
		stroke-dasharray: none;
		animation: hm-path-shake 420ms ease;
	}

	.hm-path.good {
		stroke: #4f9f4a;
		stroke-dasharray: none;
		stroke-width: 4;
	}

	.hm-path.hint {
		stroke: #f5a623;
		stroke-dasharray: 6 5;
		stroke-width: 4;
		filter: drop-shadow(0 0 3px rgba(245, 166, 35, 0.6));
		animation: hm-hint-pulse 1.1s ease-in-out infinite;
	}

	.hm-trace {
		fill: none;
		stroke: #fff2a8;
		stroke-width: 6;
		stroke-linecap: round;
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		animation: hm-trace 520ms ease-out forwards;
		filter: drop-shadow(0 0 4px rgba(255, 220, 120, 0.9));
		pointer-events: none;
	}

	@keyframes hm-trace {
		to {
			stroke-dashoffset: 0;
		}
	}

	@keyframes hm-path-shake {
		0%,
		100% {
			stroke-width: 3;
		}
		50% {
			stroke-width: 6;
		}
	}

	@keyframes hm-hint-pulse {
		0%,
		100% {
			opacity: 0.65;
		}
		50% {
			opacity: 1;
		}
	}

	.hm-hub {
		position: absolute;
		left: 50%;
		top: 22%;
		transform: translate(-50%, -50%);
		z-index: 3;
	}

	.hm-token {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.5rem;
		height: 4.5rem;
		padding: 0.5rem;
		box-sizing: border-box;
		border-radius: 50%;
		border: 4px solid #c98f4e;
		background: radial-gradient(circle at 50% 38%, #fffdf7 0%, #fff5e1 75%, #f7e4c2 100%);
		box-shadow:
			inset 0 0 0 2px #fff3da,
			inset 0 0 0 4px rgba(201, 143, 78, 0.3),
			0 0.3rem 0 #a06a36,
			0 0.5rem 0.85rem rgba(70, 45, 20, 0.24);
		transition:
			transform 160ms ease,
			opacity 160ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background 180ms ease;
	}

	.hm-token.big {
		width: 6.2rem;
		height: 6.2rem;
		padding: 0.65rem;
		border-color: #d99a3c;
		box-shadow:
			inset 0 0 0 2px #fff3da,
			inset 0 0 0 4px rgba(217, 154, 60, 0.36),
			0 0 0 0.42rem rgba(255, 214, 110, 0.4),
			0 0.35rem 0 #b0742e,
			0 0.6rem 1rem rgba(70, 45, 20, 0.26);
	}

	.hm-hub .hm-token {
		z-index: 1;
	}

	.hm-token :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		animation: none;
		pointer-events: none;
		user-select: none;
	}

	.hm-token :global(.home-animal-wrap) {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
	}

	.hm-token.gone {
		opacity: 0;
		transform: scale(0.7);
	}

	.hm-token.hide {
		opacity: 0.25;
	}

	.hm-token.left {
		opacity: 0.32;
	}

	.hm-badge {
		position: absolute;
		right: -0.55rem;
		bottom: -0.55rem;
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		padding: 0.22rem;
		border-radius: 50%;
		border: 2.5px solid #fffdf7;
		background: #fff2d6;
		box-shadow: 0 0.2rem 0.4rem rgba(60, 40, 20, 0.25);
		animation: hm-badge-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
		z-index: 4;
		box-sizing: border-box;
	}

	.hm-badge :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		animation: none;
	}

	@keyframes hm-badge-pop {
		0% {
			transform: scale(0.3);
			opacity: 0;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	.hm-dest {
		position: absolute;
		transform: translate(-50%, -50%);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		z-index: 4;
	}

	.hm-dest:disabled {
		cursor: default;
	}

	.hm-dest:focus-visible .hm-token {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.hm-label {
		padding: 0.14rem 0.55rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 1.5px solid #d9b889;
		color: #5a3b24;
		box-shadow: 0 0.15rem 0 rgba(90, 60, 25, 0.18);
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
	}

	.hm-hub.good .hm-token {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.35),
			0 0.35rem 0 rgba(60, 120, 60, 0.3);
		animation: hm-hop 420ms ease;
	}

	.hm-dest.good .hm-token {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.38),
			0 0.3rem 0 rgba(60, 120, 60, 0.3);
		animation: hm-hop 420ms ease;
	}

	.hm-dest.wrong .hm-token {
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow:
			0 0 0 0.28rem rgba(228, 87, 79, 0.32),
			0 0.3rem 0 rgba(150, 50, 45, 0.25);
		animation: hm-shake 420ms ease;
	}

	.hm-dest.wrong .hm-label {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.hm-hub.hint .hm-token {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.36rem rgba(245, 166, 35, 0.32),
			0 0 0 0.52rem rgba(255, 255, 255, 0.5),
			0 0.35rem 0 #b0742e;
		animation: hm-hint-pulse 1.1s ease-in-out infinite;
	}

	.hm-dest.hint .hm-token {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.34rem rgba(245, 166, 35, 0.4),
			0 0 1.1rem rgba(245, 166, 35, 0.5),
			0 0.3rem 0 #b0742e;
		animation: hm-hint-pulse 1.1s ease-in-out infinite;
	}

	.hm-dest.hint .hm-label {
		background: #fff3d6;
		border-color: #f5a623;
	}

	@keyframes hm-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.4rem) scale(1.06);
		}
	}

	@keyframes hm-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-5px) rotate(-2deg);
		}
		40% {
			transform: translateX(5px) rotate(2deg);
		}
		60% {
			transform: translateX(-4px) rotate(-1.5deg);
		}
		80% {
			transform: translateX(3px) rotate(1deg);
		}
	}

	.hm-travel {
		position: absolute;
		z-index: 7;
		pointer-events: none;
		transform: translate(-50%, -50%);
		animation: hm-fly 560ms cubic-bezier(0.3, 0.7, 0.3, 1) forwards;
	}

	.hm-travel .hm-token {
		width: 100%;
		height: 100%;
		background: radial-gradient(circle at 50% 38%, #fffdf7 0%, #fff5e1 75%, #f7e4c2 100%);
		box-shadow:
			0 0 0 0.24rem rgba(255, 253, 247, 0.85),
			0 0.65rem 1.1rem rgba(50, 35, 15, 0.28);
	}

	@keyframes hm-fly {
		0% {
			transform: translate(-50%, -50%) scale(1) rotate(0deg);
		}
		50% {
			transform: translate(calc(-50% + var(--gt-hx)), calc(-50% + var(--gt-hy) - 4px)) scale(1.14)
				rotate(6deg);
		}
		100% {
			transform: translate(calc(-50% + var(--gt-dx)), calc(-50% + var(--gt-dy))) scale(1)
				rotate(0deg);
		}
	}

	.hm-burst {
		position: absolute;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.hm-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: hm-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.hm-spark:nth-child(even) {
		background: #f08a4b;
		box-shadow: 0 0 0 2px #ffe1c7;
	}

	.hm-spark:nth-child(3n) {
		background: #67b96a;
		box-shadow: 0 0 0 2px #dff3dd;
	}

	@keyframes hm-spark {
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

	.hm-feedback {
		margin: 0.55rem 0 0;
	}

	.hm-hint {
		margin-top: 0.85rem;
	}

	.hm-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.1rem;
		width: 11rem;
		margin: 0 auto 0.55rem;
		padding: 0.5rem 0.6rem 0.45rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.35rem 0.7rem rgba(90, 55, 20, 0.16);
	}

	.hm-win-art :global(svg) {
		display: block;
		width: auto;
		height: 4.4rem;
	}

	.hm-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.55rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.hm-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	@media (max-width: 640px) {
		.hm-prompt {
			font-size: 1.6rem;
		}
		.hm-help-line {
			font-size: 0.86rem;
		}
		.hm-stage {
			height: 27rem;
		}
		.hm-token {
			width: 3.7rem;
			height: 3.7rem;
			padding: 0.42rem;
			border-width: 3.5px;
		}
		.hm-token.big {
			width: 5rem;
			height: 5rem;
			padding: 0.52rem;
		}
		.hm-badge {
			width: 2rem;
			height: 2rem;
			right: -0.45rem;
			bottom: -0.45rem;
		}
		.hm-label {
			font-size: 0.7rem;
			padding: 0.1rem 0.42rem;
		}
		.hm-sun {
			width: 2.5rem;
			height: 2.5rem;
			left: 0.85rem;
			top: 0.7rem;
		}
		.hm-sunflower {
			width: 1.15rem;
			height: 1.7rem;
		}
		.hm-sunflower::before {
			height: 1.05rem;
		}
		.hm-sunflower::after {
			width: 0.95rem;
			height: 0.95rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.hm-pip,
		.hm-token,
		.hm-path {
			transition: none;
		}
		.hm-spark,
		.hm-travel,
		.hm-trace,
		.hm-path.wrong,
		.hm-path.hint,
		.hm-dest.wrong .hm-token,
		.hm-dest.good .hm-token,
		.hm-hub.good .hm-token,
		.hm-hub.hint .hm-token,
		.hm-dest.hint .hm-token,
		.hm-badge,
		.hm-butterfly {
			animation: none;
		}
		.hm-burst,
		.hm-trace {
			display: none;
		}
	}
</style>
