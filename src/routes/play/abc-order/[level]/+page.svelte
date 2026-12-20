<script lang="ts">
	/**
	 * A, B, C — Bunny's chalkboard row.
	 * A sunny classroom wall with a window and sunbeam, books, a plant and a bunny
	 * teacher holding a star pointer. The wooden easel chalkboard shows the letter
	 * row in chalk plus a dashed chalk "?" box; the choices are chalk letter cards
	 * on a wooden tray. Tapping the right card snaps it green into the chalk slot
	 * with chalk dust, a pointer wiggle and six sparks; the helper turns green
	 * ("Yes!") and the cheer plays while the current pip waits empty through the
	 * 1040 ms hold, then fills and advances the round or wins. A wrong card wobbles
	 * coral with "Try again!" and locks the tray for 900 ms (misses counted, no
	 * fail state). Hints arrive after 20 s idle or with "? Help": stage 1 shows the
	 * chalkboard hint, stage 2 highlights the right card.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import { MAX_ABC_LEVEL, getAbcLevel, pickRounds, type AbcRound } from '#lib/abc-order.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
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
	const BUNTING_COLORS = [
		'#e4574f',
		'#f5a623',
		'#5aa9e6',
		'#6aa84f',
		'#9b7ed9',
		'#f4a3a3',
		'#ffd66e'
	];
	const BUNTING = [0, 1, 2, 3, 4, 5, 6, 7, 8];

	let rounds = $state<AbcRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let pickedValue = $state<string | null>(null);
	let wrongValue = $state<string | null>(null);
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
	const config = $derived(getAbcLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const correct = $derived(feedback === 'correct' && pickedValue !== null);
	const phase = $derived<'answer' | 'done'>(won ? 'done' : 'answer');
	const boardNumber = $derived(rounds !== null ? Math.min(roundIndex + 1, rounds.length) : 1);
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const hintOption = $derived.by(() => {
		if (stage !== 2 || feedback !== null || won || current === null) return null;
		return current.options.includes(current.answer) ? current.answer : null;
	});

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/abc-order', { locale }));
	const nextHref = $derived(localizeHref(`/play/abc-order/${levelNumber + 1}`, { locale }));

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
		pickedValue = null;
		wrongValue = null;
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
		pips = Array.from({ length: config.rounds }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['abc-order'].cleared, levelNumber);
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
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (value === current.answer) {
			wrongValue = null;
			pickedValue = value;
			feedback = 'correct';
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
					clearLevel(progress, 'abc-order', levelNumber);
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

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.abc_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="ab-prompt">…</p>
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
		class="card ab-card"
		data-phase={phase}
		data-board={boardNumber}
		data-feedback={feedback ?? ''}
	>
		{#if !won}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			{#if current && rounds}
				<div class="ab-wrap">
					<p class="ab-prompt">{m.abc_prompt()}</p>
					<p
						class="ab-helper feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}
							{m.correctTap()}
						{:else if feedback === 'wrong'}
							{m.tryAgain()}
						{:else}
							{m.abc_chalk_hint()}
						{/if}
					</p>
					<div class="ab-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span
								class="ab-pip"
								class:full={done}
								data-pip={index}
								data-full={done ? 'true' : 'false'}
							></span>
						{/each}
					</div>

					<div
						class="ab-stage"
						class:good={correct}
						class:wrong={feedback === 'wrong'}
						data-phase={phase}
						data-board={boardNumber}
						data-round={roundIndex + 1}
						data-total={rounds.length}
						data-shown={current.shown.join('')}
						data-answer={current.answer}
						data-feedback={feedback ?? ''}
						data-filled={feedback === 'correct' ? 'true' : 'false'}
						data-misses={misses}
						data-stage={stage}
					>
						<span class="ab-wall" aria-hidden="true"></span>
						<span class="ab-window" aria-hidden="true">
							<i class="ab-win-sun"></i>
							<i class="ab-win-cloud"></i>
							<i class="ab-win-bars"></i>
						</span>
						<span class="ab-sunbeam" aria-hidden="true"></span>
						<span class="ab-bunting" aria-hidden="true">
							{#each BUNTING as i (i)}
								<i class="ab-tri" style={`--c:${BUNTING_COLORS[i % BUNTING_COLORS.length]}`}></i>
							{/each}
						</span>

						<div class="ab-easel">
							<span class="ab-leg l" aria-hidden="true"></span>
							<span class="ab-leg r" aria-hidden="true"></span>
							<div class="ab-board" class:good={correct}>
								<div class="ab-chalk-row" aria-hidden="true">
									{#each current.shown as letter, index (index)}
										<span class="ab-chalk" data-chalk={index}>{letter}</span>
									{/each}
									<span
										class="ab-gap"
										class:good={correct}
										data-gap="answer"
										data-filled={correct ? 'true' : 'false'}
									>
										{#if correct}
											<span class="ab-gap-letter">{current.answer}</span>
											<i class="ab-dust p1"></i><i class="ab-dust p2"></i><i class="ab-dust p3"></i>
											{#if !reduced}
												<span class="ab-burst">
													{#each SPARKS as spark, index (index)}
														<i
															class="ab-spark"
															style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
														></i>
													{/each}
												</span>
											{/if}
										{:else}
											?
										{/if}
									</span>
								</div>
								<span class="ab-ledge" aria-hidden="true">
									<i class="ab-chalkstick w"></i><i class="ab-chalkstick y"></i><i
										class="ab-chalkstick p"
									></i>
								</span>
							</div>
						</div>

						<span class="ab-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={1} />
							<i class="ab-pointer" class:wiggle={correct}>
								<i class="ab-star">★</i>
							</i>
						</span>

						<span class="ab-floor" aria-hidden="true"></span>
						<span class="ab-plant" aria-hidden="true">
							<i class="ab-pot"></i>
							<i class="ab-leaf l1"></i><i class="ab-leaf l2"></i><i class="ab-leaf l3"></i>
						</span>
						<span class="ab-books" aria-hidden="true">
							<i class="ab-book b1"></i><i class="ab-book b2"></i><i class="ab-book b3"></i>
						</span>

						<div class="ab-tray" role="group" aria-label={m.abc_prompt()}>
							{#each current.options as option (option)}
								<button
									class="ab-option"
									class:good={correct && pickedValue === option}
									class:wrong={feedback === 'wrong' && wrongValue === option}
									class:hint={hintOption === option}
									data-option={option}
									type="button"
									disabled={busy}
									aria-label={option}
									onclick={() => answer(option)}
								>
									{option}
								</button>
							{/each}
						</div>
					</div>

					{#if hintsVisible}
						<div class="hint-box ab-hint">
							{#if stage === 1}
								{m.abc_chalk_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="ab-prompt">…</p>
			{/if}
		{:else}
			<Confetti />
			<div class="win ab-win">
				<div class="ab-win-art" aria-hidden="true">
					<span class="ab-win-cue"><FruitArt fruit="apple" /></span>
					<span class="ab-win-cue"><FruitArt fruit="watermelon" /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="ab-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_ABC_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_ABC_LEVEL}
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
	.ab-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.ab-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.ab-helper {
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

	.ab-helper.good {
		background: #eef9ea;
		border-color: #b9e0b4;
		color: #2d6b32;
	}

	.ab-helper.retry {
		background: #fdecea;
		border-color: #f2b8b3;
		color: #b93a34;
	}

	.ab-pips {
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

	.ab-pip {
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

	.ab-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: scale(1.05);
	}

	.ab-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.86rem;
		font-weight: 900;
	}

	.ab-hint {
		margin-top: 0.85rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.ab-win-art {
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

	.ab-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.ab-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ab-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.ab-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.ab-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Bunny's chalkboard row stage ─────────────────────────────────────── */
	.ab-stage {
		position: relative;
		width: 100%;
		height: 22.5rem;
		border-radius: 1.35rem;
		overflow: clip;
		isolation: isolate;
		border: 2.5px solid #f0d9ae;
		background: #ffe9c2;
		user-select: none;
		transition: box-shadow 160ms ease;
	}

	.ab-stage.good {
		box-shadow: inset 0 0 0 3px rgba(111, 191, 115, 0.5);
	}

	.ab-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.4);
	}

	.ab-wall {
		position: absolute;
		inset: 0;
		z-index: 0;
		background:
			radial-gradient(rgba(230, 190, 120, 0.3) 1.2px, transparent 1.3px) 0 0 / 1.3rem 1.3rem,
			linear-gradient(#fff4d8, #ffe9c4 55%, #f9ddb4);
		pointer-events: none;
	}

	.ab-window {
		position: absolute;
		left: 1.1rem;
		top: 2.6rem;
		width: 5.2rem;
		height: 5.6rem;
		border-radius: 0.6rem;
		border: 0.42rem solid #c98f52;
		background: linear-gradient(#8fd0ff, #d9f1ff 75%, #eafaff);
		box-shadow:
			inset 0 0 0 2px #8f5a2b,
			0 0.3rem 0.6rem rgba(120, 80, 30, 0.18);
		overflow: hidden;
		z-index: 1;
		pointer-events: none;
	}

	.ab-win-sun {
		position: absolute;
		right: 0.5rem;
		top: 0.5rem;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff3b0, #ffd24a 62%, #f5a623);
		box-shadow: 0 0 0 0.25rem rgba(255, 224, 130, 0.35);
		animation: ab-sun-glow 4.5s ease-in-out infinite alternate;
	}

	.ab-win-cloud {
		position: absolute;
		left: 0.45rem;
		bottom: 1.2rem;
		width: 2.3rem;
		height: 0.85rem;
		border-radius: 999px;
		background: #ffffff;
		animation: ab-cloud-drift 7s ease-in-out infinite alternate;
	}

	.ab-win-cloud::before {
		content: '';
		position: absolute;
		left: 0.35rem;
		top: -0.45rem;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: #ffffff;
	}

	.ab-win-bars {
		position: absolute;
		inset: 0;
		background:
			linear-gradient(
				90deg,
				transparent calc(50% - 0.14rem),
				#c98f52 calc(50% - 0.14rem) calc(50% + 0.14rem),
				transparent calc(50% + 0.14rem)
			),
			linear-gradient(
				0deg,
				transparent calc(50% - 0.14rem),
				#c98f52 calc(50% - 0.14rem) calc(50% + 0.14rem),
				transparent calc(50% + 0.14rem)
			);
	}

	.ab-sunbeam {
		position: absolute;
		left: 1.2rem;
		top: 2.4rem;
		width: 16rem;
		height: 8rem;
		background: linear-gradient(100deg, rgba(255, 246, 196, 0.55), rgba(255, 246, 196, 0));
		clip-path: polygon(0 0, 34% 0, 100% 100%, 42% 100%);
		transform: rotate(14deg);
		transform-origin: 0 0;
		z-index: 1;
		pointer-events: none;
		animation: ab-sunbeam 6s ease-in-out infinite alternate;
	}

	.ab-bunting {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1.2rem;
		z-index: 3;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		padding: 0.15rem 0.6rem 0;
		pointer-events: none;
	}

	.ab-bunting::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0.16rem;
		height: 2px;
		background: rgba(140, 95, 40, 0.45);
	}

	.ab-tri {
		width: 1.2rem;
		height: 1.02rem;
		background: var(--c);
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		opacity: 0.94;
		transform-origin: 50% 0;
		animation: ab-tri-sway 3.6s ease-in-out infinite alternate;
	}

	.ab-tri:nth-child(2n) {
		animation-delay: -1.1s;
	}

	.ab-tri:nth-child(3n) {
		animation-delay: -2.3s;
	}

	.ab-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 5.4rem;
		z-index: 7;
		background: repeating-linear-gradient(90deg, #d9a66c 0 2.2rem, #cf9a5f 2.2rem 4.4rem);
		border-top: 0.3rem solid #b9793f;
		box-shadow: inset 0 0.35rem 0 rgba(255, 255, 255, 0.18);
		pointer-events: none;
	}

	.ab-floor::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0.45rem;
		height: 0.16rem;
		background: rgba(120, 70, 30, 0.22);
	}

	.ab-plant {
		position: absolute;
		left: 1rem;
		bottom: 5.4rem;
		width: 3rem;
		height: 3.9rem;
		z-index: 8;
		pointer-events: none;
	}

	.ab-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.9rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border-radius: 0.25rem 0.25rem 0.6rem 0.6rem;
		background: linear-gradient(#f07067, #d84f47);
		border: 2px solid #a83a35;
		box-shadow: inset 0 0.25rem 0 rgba(255, 255, 255, 0.22);
	}

	.ab-pot::before {
		content: '';
		position: absolute;
		left: -0.18rem;
		right: -0.18rem;
		top: -0.4rem;
		height: 0.48rem;
		border-radius: 0.25rem;
		background: #e4574f;
		border: 2px solid #a83a35;
	}

	.ab-leaf {
		position: absolute;
		bottom: 1.35rem;
		left: 50%;
		width: 1.35rem;
		height: 2.1rem;
		border-radius: 60% 60% 50% 50% / 70% 70% 30% 30%;
		background: linear-gradient(#8fd18b, #5da85f);
		border: 2px solid #3f8f42;
		transform-origin: 50% 100%;
	}

	.ab-leaf.l1 {
		transform: translateX(-50%) rotate(-28deg);
	}

	.ab-leaf.l2 {
		transform: translateX(-50%) scale(1.08);
	}

	.ab-leaf.l3 {
		transform: translateX(-50%) rotate(28deg);
	}

	.ab-books {
		position: absolute;
		left: 4.9rem;
		bottom: 5.4rem;
		width: 3.6rem;
		height: 2.2rem;
		z-index: 8;
		pointer-events: none;
	}

	.ab-book {
		position: absolute;
		border-radius: 0.18rem 0.32rem 0.32rem 0.18rem;
		border: 2px solid rgba(60, 35, 20, 0.35);
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.25);
		box-sizing: border-box;
	}

	.ab-book::after {
		content: '';
		position: absolute;
		left: 0.24rem;
		top: 0.12rem;
		bottom: 0.12rem;
		width: 2px;
		background: rgba(255, 255, 255, 0.65);
	}

	.ab-book.b1 {
		left: 0;
		bottom: 0;
		width: 3.1rem;
		height: 0.62rem;
		background: linear-gradient(#7cc4f0, #4f9fd6);
	}

	.ab-book.b2 {
		left: 0.18rem;
		bottom: 0.62rem;
		width: 2.8rem;
		height: 0.58rem;
		background: linear-gradient(#ffd66e, #f0b23c);
	}

	.ab-book.b3 {
		left: 0.05rem;
		bottom: 1.2rem;
		width: 2.45rem;
		height: 0.56rem;
		background: linear-gradient(#f4a3a3, #e57c7c);
	}

	.ab-easel {
		position: absolute;
		left: 50%;
		top: 2.05rem;
		width: min(25rem, calc(100% - 2rem));
		transform: translateX(-50%);
		z-index: 5;
	}

	.ab-board {
		position: relative;
		padding: 0.6rem 0.55rem 0.7rem;
		border-radius: 0.9rem;
		border: 0.55rem solid #b9793f;
		background:
			radial-gradient(ellipse at 25% 20%, rgba(255, 255, 255, 0.09) 0 35%, transparent 36%),
			radial-gradient(ellipse at 78% 75%, rgba(255, 255, 255, 0.07) 0 30%, transparent 31%),
			linear-gradient(160deg, #3a6152, #27473b 70%, #223f34);
		box-shadow:
			inset 0 0 0 2px #8f5a2b,
			inset 0 0 1.7rem rgba(0, 0, 0, 0.3),
			0 0.35rem 0 #8f5a2b,
			0 0.7rem 1.1rem rgba(90, 55, 20, 0.24);
		box-sizing: border-box;
		transition: box-shadow 160ms ease;
	}

	.ab-board.good {
		box-shadow:
			inset 0 0 0 2px #8f5a2b,
			inset 0 0 1.7rem rgba(0, 0, 0, 0.3),
			0 0 0 4px rgba(143, 209, 139, 0.4),
			0 0.35rem 0 #8f5a2b,
			0 0.6rem 1.2rem rgba(63, 143, 66, 0.3);
	}

	.ab-chalk-row {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.32rem;
		min-height: 5.4rem;
	}

	.ab-chalk {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 3.75rem;
		font-family: 'Chalkboard SE', 'Comic Sans MS', 'Marker Felt', ui-rounded, sans-serif;
		font-size: 2.25rem;
		font-weight: 800;
		line-height: 1;
		color: #fff8e7;
		text-shadow: 0 0 0.4rem rgba(255, 248, 231, 0.5);
		border-bottom: 3px dashed rgba(255, 248, 231, 0.3);
		border-radius: 0 0 45% 45%;
	}

	.ab-gap {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.35rem;
		margin-left: 0.2rem;
		border-radius: 0.75rem;
		border: 2.5px dashed rgba(255, 248, 231, 0.75);
		color: rgba(255, 248, 231, 0.88);
		font-family: 'Chalkboard SE', 'Comic Sans MS', 'Marker Felt', ui-rounded, sans-serif;
		font-size: 2.3rem;
		font-weight: 800;
		line-height: 1;
		box-sizing: border-box;
	}

	.ab-gap.good {
		border: 2.5px solid #8fd18b;
		background: rgba(143, 209, 139, 0.22);
		color: #e2ffdc;
		text-shadow: 0 0 0.45rem rgba(180, 255, 170, 0.7);
		box-shadow:
			0 0 0 3px rgba(143, 209, 139, 0.3),
			0 0 1.5rem rgba(143, 209, 139, 0.55);
		animation: ab-snap 420ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	.ab-gap-letter {
		display: block;
	}

	.ab-dust {
		position: absolute;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.9);
		pointer-events: none;
		animation: ab-dust 720ms ease-out both;
	}

	.ab-dust.p1 {
		left: -0.35rem;
		top: 0.35rem;
		width: 0.5rem;
		height: 0.5rem;
		--dx: -0.9rem;
		--dy: -0.6rem;
	}

	.ab-dust.p2 {
		right: -0.3rem;
		top: 0.6rem;
		width: 0.38rem;
		height: 0.38rem;
		--dx: 0.85rem;
		--dy: -0.75rem;
		animation-delay: 50ms;
	}

	.ab-dust.p3 {
		left: 45%;
		bottom: -0.25rem;
		width: 0.44rem;
		height: 0.44rem;
		--dx: 0.2rem;
		--dy: 0.85rem;
		animation-delay: 90ms;
	}

	.ab-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 9;
	}

	.ab-spark {
		position: absolute;
		left: -0.31rem;
		top: -0.31rem;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #ffd66e;
		box-shadow: 0 0 0 2px #fff6dc;
		animation: ab-spark 640ms ease-out var(--delay, 0ms) both;
	}

	.ab-spark:nth-child(2n) {
		background: #ff9f68;
		border-radius: 0.18rem;
	}

	.ab-spark:nth-child(3n) {
		background: #8fd18b;
	}

	.ab-spark:nth-child(5) {
		background: #7cc4f0;
	}

	.ab-ledge {
		position: absolute;
		left: 9%;
		right: 9%;
		bottom: -0.95rem;
		height: 0.6rem;
		display: flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0 0.6rem;
		border-radius: 0.3rem;
		background: linear-gradient(#d69a58, #a86f38);
		border: 2px solid #8f5a2b;
		box-shadow: 0 0.18rem 0 #6f4520;
		box-sizing: border-box;
	}

	.ab-chalkstick {
		height: 0.26rem;
		border-radius: 999px;
	}

	.ab-chalkstick.w {
		width: 1.1rem;
		background: #fff8e7;
	}

	.ab-chalkstick.y {
		width: 0.8rem;
		background: #ffd66e;
	}

	.ab-chalkstick.p {
		width: 0.7rem;
		background: #f4a3a3;
	}

	.ab-leg {
		position: absolute;
		bottom: -2.6rem;
		width: 0.45rem;
		height: 2.9rem;
		border-radius: 0.22rem;
		background: linear-gradient(#b9793f, #8f5a2b);
		transform-origin: top center;
		z-index: -1;
	}

	.ab-leg.l {
		left: 14%;
		transform: rotate(12deg);
	}

	.ab-leg.r {
		right: 14%;
		transform: rotate(-12deg);
	}

	.ab-bunny {
		position: absolute;
		right: 0.75rem;
		bottom: 3.5rem;
		width: 6.4rem;
		height: 7.6rem;
		z-index: 6;
		pointer-events: none;
	}

	.ab-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ab-bunny.hop {
		animation: ab-hop 560ms ease-in-out;
	}

	.ab-pointer {
		position: absolute;
		left: -9rem;
		top: 2.6rem;
		width: 10rem;
		height: 0.3rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #d9a66c, #a86f38);
		box-shadow: 0 1px 0 rgba(60, 35, 20, 0.25);
		transform-origin: right center;
		transform: rotate(48deg);
		z-index: -1;
	}

	.ab-pointer.wiggle {
		animation: ab-point 540ms ease-in-out;
	}

	.ab-star {
		position: absolute;
		left: -0.55rem;
		top: 50%;
		transform: translateY(-50%);
		font-style: normal;
		font-size: 1.3rem;
		line-height: 1;
		color: #ffd66e;
		text-shadow: 0 2px 0 #c4841a;
	}

	.ab-tray {
		position: absolute;
		left: 50%;
		bottom: 0.72rem;
		transform: translateX(-50%);
		z-index: 8;
		display: flex;
		align-items: center;
		gap: 0.55rem;
		padding: 0.72rem 0.65rem 0.38rem;
		border-radius: 0.85rem;
		background: linear-gradient(#b9793f, #9a6230);
		border: 2px solid #7c4f25;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.2),
			0 0.28rem 0 #6f4520;
		box-sizing: border-box;
		max-width: calc(100% - 0.75rem);
	}

	.ab-option {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.5rem;
		height: 4.05rem;
		padding: 0;
		border-radius: 0.55rem;
		border: 2.5px solid #e9d8b8;
		background: linear-gradient(#3f6355, #2b493e);
		color: #fff8e7;
		font-family: 'Chalkboard SE', 'Comic Sans MS', 'Marker Felt', ui-rounded, sans-serif;
		font-size: 2.05rem;
		font-weight: 800;
		line-height: 1;
		text-shadow: 0 0 0.35rem rgba(255, 248, 231, 0.45);
		box-shadow:
			0 0.25rem 0 #1d332b,
			0 0.45rem 0.6rem rgba(40, 25, 10, 0.28);
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			transform 140ms ease,
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease,
			color 140ms ease;
	}

	.ab-option::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.62rem;
		width: 1.05rem;
		height: 0.62rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.12rem 0.12rem;
		background: linear-gradient(#e0aa54, #c4841a);
		border: 2px solid #9a6418;
		box-sizing: border-box;
	}

	.ab-option:not(:disabled):hover {
		transform: translateY(-2px);
	}

	.ab-option:disabled {
		cursor: default;
		opacity: 1;
	}

	.ab-option:focus-visible {
		outline: 3px solid #f5a623;
		outline-offset: 3px;
	}

	.ab-option.hint {
		border-color: #f5a623;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.5),
			0 0 0.9rem rgba(245, 166, 35, 0.75),
			0 0.25rem 0 #1d332b;
		animation: ab-hint-pulse 0.95s ease-in-out infinite;
	}

	.ab-option.good {
		background: linear-gradient(#6fbf73, #3f8f42);
		border-color: #eef9ea;
		color: #ffffff;
		text-shadow: 0 1px 0 rgba(0, 0, 0, 0.18);
		box-shadow:
			0 0.25rem 0 #2d6b32,
			0 0.45rem 0.7rem rgba(63, 143, 66, 0.35);
		animation: ab-pop 380ms ease-out;
	}

	.ab-option.wrong {
		background: linear-gradient(#f58a80, #e4574f);
		border-color: #fdecea;
		color: #ffffff;
		text-shadow: 0 1px 0 rgba(0, 0, 0, 0.18);
		box-shadow: 0 0.25rem 0 #b93a34;
		animation: ab-wobble 420ms ease-in-out;
	}

	@keyframes ab-snap {
		0% {
			opacity: 0;
			transform: translateY(-1.6rem) rotate(-12deg) scale(1.35);
		}
		55% {
			opacity: 1;
			transform: translateY(0.12rem) rotate(2deg) scale(0.96);
		}
		100% {
			opacity: 1;
			transform: translateY(0) rotate(0deg) scale(1);
		}
	}

	@keyframes ab-dust {
		0% {
			opacity: 0.95;
			transform: translate(0, 0) scale(0.5);
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(1.5);
		}
	}

	@keyframes ab-point {
		0%,
		100% {
			transform: rotate(48deg);
		}
		25% {
			transform: rotate(36deg);
		}
		50% {
			transform: rotate(58deg);
		}
		75% {
			transform: rotate(42deg);
		}
	}

	@keyframes ab-spark {
		0% {
			opacity: 1;
			transform: translate(0, 0) scale(0.45) rotate(0deg);
		}
		65% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(1.2) rotate(var(--rot));
		}
	}

	@keyframes ab-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.34rem) rotate(-5deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.22rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.16rem) rotate(2deg);
		}
	}

	@keyframes ab-pop {
		0% {
			transform: scale(0.55);
		}
		60% {
			transform: scale(1.12);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes ab-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		30% {
			transform: translateY(-0.75rem) rotate(-4deg);
		}
		60% {
			transform: translateY(-0.22rem) rotate(3deg);
		}
		80% {
			transform: translateY(-0.08rem) rotate(-1deg);
		}
	}

	@keyframes ab-sun-glow {
		from {
			opacity: 0.85;
			transform: scale(0.96);
		}
		to {
			opacity: 1;
			transform: scale(1.04);
		}
	}

	@keyframes ab-cloud-drift {
		from {
			transform: translateX(-0.25rem);
		}
		to {
			transform: translateX(0.35rem);
		}
	}

	@keyframes ab-sunbeam {
		from {
			opacity: 0.65;
		}
		to {
			opacity: 0.95;
		}
	}

	@keyframes ab-tri-sway {
		from {
			transform: rotate(-2.5deg);
		}
		to {
			transform: rotate(2.5deg);
		}
	}

	@keyframes ab-hint-pulse {
		0%,
		100% {
			opacity: 0.78;
		}
		50% {
			opacity: 1;
		}
	}

	@media (max-width: 640px) {
		.ab-prompt {
			font-size: 1.6rem;
		}
		.ab-helper {
			font-size: 0.8rem;
			padding: 0.3rem 0.65rem;
		}
		.ab-pip {
			width: 1.3rem;
			height: 1.3rem;
		}
		.ab-stage {
			height: 22rem;
		}
		.ab-window,
		.ab-sunbeam,
		.ab-plant,
		.ab-books {
			display: none;
		}
		.ab-bunting {
			padding: 0.15rem 0.3rem 0;
		}
		.ab-tri {
			width: 0.92rem;
			height: 0.78rem;
		}
		.ab-easel {
			top: 1.7rem;
			width: calc(100% - 1.2rem);
		}
		.ab-board {
			padding: 0.5rem 0.35rem 0.55rem;
			border-width: 0.42rem;
			border-radius: 0.75rem;
		}
		.ab-chalk-row {
			gap: 0.2rem;
			min-height: 4.5rem;
		}
		.ab-chalk {
			width: 2.1rem;
			height: 3.2rem;
			font-size: 1.8rem;
		}
		.ab-gap {
			width: 3.1rem;
			height: 3.5rem;
			font-size: 1.8rem;
			margin-left: 0.1rem;
			border-width: 2px;
		}
		.ab-gap.good {
			border-width: 2px;
		}
		.ab-ledge {
			bottom: -0.8rem;
			height: 0.5rem;
		}
		.ab-leg {
			bottom: -2.1rem;
			height: 2.3rem;
			width: 0.38rem;
		}
		.ab-floor {
			height: 5.2rem;
		}
		.ab-bunny {
			width: 3.7rem;
			height: 4.3rem;
			right: 0.3rem;
			bottom: 4.15rem;
		}
		.ab-pointer {
			left: -1.7rem;
			top: 1.15rem;
			width: 2.7rem;
			height: 0.22rem;
		}
		.ab-star {
			font-size: 0.85rem;
			left: -0.38rem;
		}
		.ab-tray {
			bottom: 0.62rem;
			gap: 0.5rem;
			padding: 0.64rem 0.5rem 0.34rem;
		}
		.ab-option {
			width: 3.3rem;
			height: 3.85rem;
			font-size: 1.82rem;
		}
		.ab-option::before {
			top: -0.52rem;
			width: 0.9rem;
			height: 0.52rem;
		}
		.ab-win-art {
			width: 10rem;
		}
		.ab-win-cue {
			width: 4rem;
			height: 4rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.ab-stage,
		.ab-stage *,
		.ab-stage *::before,
		.ab-stage *::after,
		.ab-win *,
		.ab-win *::before,
		.ab-win *::after,
		.ab-pip,
		.ab-helper,
		.ab-prompt,
		.ab-win-art,
		.ab-win-cue :global(svg) {
			animation: none !important;
			transition: none !important;
		}
		.ab-burst {
			display: none !important;
		}
		.ab-option:not(:disabled):hover {
			transform: none;
		}
	}
</style>
