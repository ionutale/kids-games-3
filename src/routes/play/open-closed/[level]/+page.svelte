<script lang="ts">
	/**
	 * Open or closed — Golden-hour hinge doors.
	 * A warm golden-hour porch with a shingled roof, scalloped awning, chimney
	 * smoke, round curtained window, flower box, wall lanterns, picket fence,
	 * flowers, butterflies and Bunny. Each round's shared OpenClosedArt subject
	 * sits in the window; tap the oversized hinged door that names the picture.
	 * Hovering or focusing a door peeks it ajar; the right door turns honey,
	 * swings open into golden light with six sparks and a Bunny hop, and holds
	 * for 1040 ms while the current pip waits empty, then fills and advances
	 * (or shows the win card). A wrong door wobbles coral for a 900 ms lock
	 * (misses counted, no fail state, taps ignored while locked). Hints arrive
	 * after 20 s idle or "? Help": stage 1 explains the window picture, stage 2
	 * honey/green-highlights the answer door.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_OPEN_CLOSED_LEVEL,
		OPEN_CLOSED_ROUNDS,
		getOpenClosedLevel,
		pickRounds,
		type OpenClosedId,
		type OpenClosedRound
	} from '#lib/open-closed.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import OpenClosedArt from '#lib/components/OpenClosedArt.svelte';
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
	const PICKETS = Array.from({ length: 11 }, (_, i) => i);
	const FLOWERBOX = Array.from({ length: 6 }, (_, i) => i);

	let rounds = $state<OpenClosedRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: OPEN_CLOSED_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<OpenClosedId | null>(null);
	let wrongValue = $state<OpenClosedId | null>(null);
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
	const config = $derived(getOpenClosedLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const lastRound = $derived(
		rounds !== null && rounds.length > 0 ? (rounds[rounds.length - 1] ?? null) : null
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);
	const hintValue = $derived(
		hintsVisible && stage === 2 && current !== null ? current.answer : null
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/open-closed', { locale }));
	const nextHref = $derived(localizeHref(`/play/open-closed/${levelNumber + 1}`, { locale }));

	function labelFor(value: OpenClosedId): string {
		return value === 'open' ? m.openclosed_open() : m.openclosed_closed();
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
		wrongValue = null;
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
		pips = Array.from({ length: OPEN_CLOSED_ROUNDS }, () => false);
		won = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: OPEN_CLOSED_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['open-closed'].cleared, levelNumber);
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
		if (won || rounds === null || current === null || feedback !== null) return;
		manualHints += 1;
		poke();
	}

	function answer(option: OpenClosedId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const roundAt = roundIndex;
		const last = roundAt + 1 >= rounds.length;
		if (option === current.answer) {
			clearRoundTimers();
			picked = option;
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, slot) => (slot === roundAt ? true : done));
				if (last) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'open-closed', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
			misses += 1;
			picked = option;
			wrongValue = option;
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				picked = null;
				wrongValue = null;
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.openclosed_name()}</title>
</svelte:head>

{#snippet sparks()}
	<span class="oc-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="oc-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet subjectArt(subject: OpenClosedRound['subject'])}
	<div class="oc-subject-art" aria-hidden="true">
		<OpenClosedArt {subject} />
	</div>
{/snippet}

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="oc-prompt">…</p>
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

		{#if !won && current}
			<div class="oc-wrap" class:reduced>
				<p class="oc-prompt">{m.openclosed_prompt()}</p>
				<p class="oc-helper">{m.openclosed_porch_hint()}</p>
				<div class="pips oc-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span
							class="pip oc-pip"
							class:full={done}
							data-pip={index}
							data-full={done ? 'true' : 'false'}
						>
							<i></i>
						</span>
					{/each}
				</div>

				{#key roundIndex}
					<div
						class="oc-stage oc-a-stage"
						class:good={correct}
						class:wrong={wrongActive}
						data-variant="A"
						data-phase="answer"
						data-board={roundIndex + 1}
						data-total={OPEN_CLOSED_ROUNDS}
						data-level={levelNumber}
						data-subject={current.subject}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-choice={picked ?? ''}
						data-feedback={feedback ?? ''}
						data-stage={stage}
						data-hint={hintsVisible ? stage : 0}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
					>
						<div class="oc-a-scene" aria-hidden="true">
							<span class="oc-a-sky-glow"></span>
							<span class="oc-a-sun"></span>
							<span class="oc-a-cloud oc-a-cloud-1"></span>
							<span class="oc-a-cloud oc-a-cloud-2"></span>
							<span class="oc-a-cloud oc-a-cloud-3"></span>
							<span class="oc-a-hills">
								<i class="oc-a-hill oc-a-hill-1"></i>
								<i class="oc-a-hill oc-a-hill-2"></i>
								<i class="oc-a-hill oc-a-hill-3"></i>
							</span>
							<span class="oc-a-bushes"></span>
							<span class="oc-a-grass"></span>
							<span class="oc-a-path"></span>
							<span class="oc-a-fence">
								{#each PICKETS as picket (picket)}<i></i>{/each}
							</span>
							<span class="oc-a-butterfly oc-a-butterfly-1"></span>
							<span class="oc-a-butterfly oc-a-butterfly-2"></span>
							<span class="oc-a-flower oc-a-flower-1"></span>
							<span class="oc-a-flower oc-a-flower-2"></span>
							<span class="oc-a-flower oc-a-flower-3"></span>
							<span class="oc-a-flower oc-a-flower-4"></span>
							<span class="oc-a-flower oc-a-flower-5"></span>
							<span class="oc-a-flower oc-a-flower-6"></span>
						</div>
						<div class="oc-a-bunny" class:hop={correct} aria-hidden="true">
							<span class="oc-a-bunny-shadow"></span>
							<BunnyFace emotion="happy" i={roundIndex} />
						</div>
						<div class="oc-a-house">
							<span class="oc-a-chimney" aria-hidden="true">
								<i class="oc-a-smoke oc-a-smoke-1"></i>
								<i class="oc-a-smoke oc-a-smoke-2"></i>
								<i class="oc-a-smoke oc-a-smoke-3"></i>
							</span>
							<span class="oc-a-roof" aria-hidden="true"></span>
							<span class="oc-a-awning" aria-hidden="true"></span>
							<div class="oc-a-wall">
								<span class="oc-a-lantern oc-a-lantern-l" aria-hidden="true"></span>
								<span class="oc-a-lantern oc-a-lantern-r" aria-hidden="true"></span>
								<div class="oc-a-window">
									<span class="oc-a-curtain oc-a-curtain-l" aria-hidden="true"></span>
									<span class="oc-a-curtain oc-a-curtain-r" aria-hidden="true"></span>
									<span class="oc-a-window-shine" aria-hidden="true"></span>
									{@render subjectArt(current.subject)}
								</div>
								<span class="oc-a-flowerbox" aria-hidden="true">
									{#each FLOWERBOX as f (f)}<i></i>{/each}
								</span>
							</div>
							<span class="oc-a-porch" aria-hidden="true"></span>
							<span class="oc-a-step oc-a-step-1" aria-hidden="true"></span>
							<span class="oc-a-step oc-a-step-2" aria-hidden="true"></span>
							<span class="oc-a-mat" aria-hidden="true"></span>
						</div>
						<div class="oc-options oc-a-options" role="group" aria-label={m.openclosed_prompt()}>
							{#each current.options as value, index (value)}
								{@const chosen = correct && value === current.answer}
								{@const bad = wrongActive && value === wrongValue}
								{@const hinted = hintValue === value}
								<button
									type="button"
									class="oc-option oc-a-option oc-a-door"
									class:good={chosen}
									class:wrong={bad}
									class:hint={hinted}
									data-value={value}
									data-index={index}
									data-option={value}
									data-door={value}
									data-correct={value === current.answer ? 'true' : 'false'}
									disabled={feedback !== null}
									aria-label={labelFor(value)}
									onclick={() => answer(value)}
								>
									<span class="oc-a-door-frame" aria-hidden="true">
										<span class="oc-a-door-light"></span>
										<span class="oc-a-door-face">
											<span class="oc-a-door-panel oc-a-door-panel-1"></span>
											<span class="oc-a-door-panel oc-a-door-panel-2"></span>
											<span class="oc-a-door-glass"></span>
											<span class="oc-a-knob"></span>
											<span class="oc-a-hinge oc-a-hinge-1"></span>
											<span class="oc-a-hinge oc-a-hinge-2"></span>
										</span>
									</span>
									<span class="oc-option-label">{labelFor(value)}</span>
									{#if chosen}{@render sparks()}{/if}
								</button>
							{/each}
						</div>
					</div>
				{/key}

				<p
					class="feedback oc-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box oc-hint" data-hint-stage={stage}>
						{#if stage === 1}
							{m.openclosed_porch_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won && lastRound}
			<div class="oc-wrap" class:reduced>
				<div
					class="oc-stage oc-done"
					data-variant="A"
					data-phase="done"
					data-board={OPEN_CLOSED_ROUNDS}
					data-total={OPEN_CLOSED_ROUNDS}
					data-level={levelNumber}
					data-subject={lastRound.subject}
					data-answer={lastRound.answer}
					data-options={lastRound.options.join(',')}
					data-choice={lastRound.answer}
					data-feedback="correct"
					data-stage={stage}
					data-hint="0"
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					{#if !reduced}
						<Confetti />
					{/if}
					<div class="win oc-win">
						<div class="oc-win-rays" aria-hidden="true"></div>
						<div class="oc-win-art" aria-hidden="true">
							<span class="oc-win-cue oc-win-cue-1"><FruitArt fruit="apple" i={0} /></span>
							<span class="oc-win-cue oc-win-cue-2"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="oc-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_OPEN_CLOSED_LEVEL}
							<p>{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_OPEN_CLOSED_LEVEL}
								<a class="btn" href={nextHref}>{m.nextLevel()}</a>
							{/if}
							<button class="btn secondary" type="button" onclick={startLevel}>
								{m.replay()}
							</button>
							<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
						</div>
					</div>
				</div>
			</div>
		{:else}
			<p class="oc-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	/* ── Shell / prompt / helper / pips ────────────────────────────────────── */
	.oc-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.oc-prompt {
		position: relative;
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
		color: var(--ink);
	}

	.oc-prompt::before,
	.oc-prompt::after {
		content: '✦';
		display: inline-block;
		margin: 0 0.45rem;
		color: #f5a623;
		font-size: 0.72em;
		vertical-align: 0.12em;
		animation: oc-sparkle 2.8s ease-in-out infinite;
	}

	.oc-prompt::after {
		animation-delay: -1.4s;
	}

	.oc-helper {
		margin: 0.45rem auto 0.1rem;
		max-width: 36rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 700;
		text-align: center;
		line-height: 135%;
		box-sizing: border-box;
		transition:
			background-color 180ms ease,
			border-color 180ms ease;
	}

	.oc-pips {
		margin: 0.5rem 0 0.55rem;
		gap: 0.5rem;
	}

	.oc-pips .oc-pip {
		position: relative;
		display: block;
		width: 1.15rem;
		height: 1.15rem;
		background: #ead9bd;
		border: 2px solid var(--line);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.oc-pips .oc-pip i {
		position: absolute;
		left: 24%;
		top: 16%;
		width: 30%;
		height: 26%;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.5);
		opacity: 0.55;
	}

	.oc-pips .oc-pip.full {
		background: var(--honey);
		border-color: #d9921a;
		transform: scale(1.12);
		box-shadow: 0 0 0.55rem rgba(245, 166, 35, 0.5);
	}

	.oc-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.oc-hint {
		margin-top: 0.85rem;
	}

	/* ── Shared stage + options ────────────────────────────────────────────── */
	.oc-stage {
		position: relative;
		margin-top: 0.35rem;
		border-radius: 1.55rem;
		border: 3px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.oc-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.4rem;
	}

	.oc-subject-art {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.oc-subject-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: inherit;
	}

	.oc-options {
		position: relative;
		z-index: 5;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.85rem;
		width: 100%;
		max-width: 27.5rem;
		margin-left: auto;
		margin-right: auto;
	}

	.oc-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.42rem;
		width: 100%;
		min-width: 44px;
		min-height: 44px;
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease,
			filter 180ms ease;
	}

	.oc-option:disabled {
		cursor: default;
	}

	.oc-option:focus-visible {
		outline: 4px solid var(--sky);
		outline-offset: 3px;
	}

	.oc-option.good {
		z-index: 6;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.55rem 1rem rgba(140, 90, 20, 0.26) !important;
		animation: oc-good-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.oc-option.wrong {
		z-index: 6;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.28),
			0 0.5rem 0.9rem rgba(140, 50, 40, 0.24) !important;
		animation: oc-wobble 420ms ease-in-out 1;
	}

	.oc-option-label {
		display: inline-block;
		padding: 0.12rem 0.62rem;
		border-radius: 999px;
		background: #fff7ec;
		color: #7a3a12;
		font-size: 0.98rem;
		font-weight: 800;
		line-height: 1.3;
		white-space: nowrap;
		box-shadow: 0 0.15rem 0.3rem rgba(90, 55, 20, 0.18);
		pointer-events: none;
		transition: transform 180ms ease;
	}

	.oc-option:hover:not(:disabled) .oc-option-label,
	.oc-option:focus-visible .oc-option-label {
		transform: translateY(-1px) scale(1.04);
	}

	@keyframes oc-good-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.66rem) scale(1.055) rotate(-1.6deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.2rem) scale(1.03);
		}
	}

	@keyframes oc-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		18% {
			transform: translateX(-0.34rem) rotate(-4.5deg);
		}
		38% {
			transform: translateX(0.32rem) rotate(4deg);
		}
		58% {
			transform: translateX(-0.25rem) rotate(-3deg);
		}
		78% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	.oc-burst {
		position: absolute;
		left: 50%;
		top: 44%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 7;
		pointer-events: none;
	}

	.oc-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow:
			0 0 0 2px rgba(255, 255, 255, 0.75),
			0 0 0.5rem rgba(255, 200, 90, 0.8);
		animation: oc-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.oc-spark:nth-child(2n) {
		background: #ffd166;
	}

	.oc-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.oc-spark:nth-child(4n) {
		width: 0.44rem;
		height: 0.44rem;
	}

	@keyframes oc-spark-fly {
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

	@keyframes oc-sparkle {
		0%,
		100% {
			opacity: 0.45;
			transform: scale(0.85) rotate(0deg);
		}
		50% {
			opacity: 1;
			transform: scale(1.15) rotate(18deg);
		}
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.oc-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1.25rem 0.7rem 1.3rem;
		overflow: hidden;
		border-radius: 1.3rem;
	}

	.oc-win-rays {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 26rem;
		height: 26rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 205, 110, 0.22) 0 9deg,
			transparent 9deg 24deg
		);
		-webkit-mask-image: radial-gradient(circle, transparent 0 30%, #000 32% 60%, transparent 62%);
		mask-image: radial-gradient(circle, transparent 0 30%, #000 32% 60%, transparent 62%);
		animation: oc-sun-rays 36s linear infinite;
		pointer-events: none;
	}

	.oc-win-art {
		position: relative;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.55rem;
		width: fit-content;
		margin: 0 auto 0.6rem;
		padding: 0.5rem 0.95rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.25rem;
		background: rgb(255, 250, 240);
		box-shadow: 0 0.35rem 0.8rem rgba(150, 105, 50, 0.14);
	}

	.oc-win-cue {
		display: block;
		width: 4.6rem;
		height: 4.6rem;
	}

	.oc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.oc-win-cue-1 :global(svg) {
		animation: oc-win-bob 2.4s ease-in-out infinite;
	}

	.oc-win-cue-2 :global(svg) {
		animation: oc-win-bob 2.4s ease-in-out -1.2s infinite;
	}

	@keyframes oc-win-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-2deg);
		}
		50% {
			transform: translateY(-0.28rem) rotate(2deg);
		}
	}

	.oc-win-stars {
		position: relative;
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 0.15rem 0 0.65rem;
		color: #f5a623;
		font-size: 1.5rem;
		line-height: 1;
		text-shadow: 0 0.12rem 0 #c4841a;
	}

	.oc-win-stars span:nth-child(1) {
		transform: rotate(-10deg);
	}

	.oc-win-stars span:nth-child(2) {
		transform: translateY(-3px) scale(1.12);
	}

	.oc-win-stars span:nth-child(3) {
		transform: rotate(10deg);
	}

	.oc-win h2 {
		position: relative;
		margin: 0 0 0.3rem;
		font-size: 1.7rem;
	}

	.oc-win p {
		position: relative;
		margin: 0 0 0.75rem;
	}

	/* ── Shared bunny + ambient keyframes ──────────────────────────────────── */
	/* ── Shared bunny ──────────────────────────────────────────────────────── */
	.oc-a-bunny {
		position: absolute;
		z-index: 4;
	}

	.oc-a-bunny :global(svg) {
		position: relative;
		z-index: 1;
		display: block;
		width: 100%;
		height: 100%;
		filter: drop-shadow(0 0.28rem 0.32rem rgba(70, 45, 20, 0.28));
	}

	.oc-a-bunny-shadow {
		position: absolute;
		left: 16%;
		right: 16%;
		bottom: -0.18rem;
		height: 0.5rem;
		border-radius: 50%;
		background: rgba(60, 40, 20, 0.22);
		filter: blur(1px);
	}

	.oc-a-bunny.hop {
		animation: oc-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes oc-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		34% {
			transform: translateY(-0.9rem) rotate(-5deg);
		}
		64% {
			transform: translateY(0) rotate(3.5deg);
		}
		82% {
			transform: translateY(-0.32rem) rotate(-1.5deg);
		}
	}

	@keyframes oc-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			filter: brightness(1);
		}
		50% {
			transform: scale(1.06);
			filter: brightness(1.07);
		}
	}

	@keyframes oc-sun-rays {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes oc-cloud-drift {
		from {
			transform: translateX(-0.8rem);
		}
		to {
			transform: translateX(1rem);
		}
	}

	@keyframes oc-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-5deg);
		}
		35% {
			transform: translate(0.45rem, -0.34rem) rotate(6deg);
		}
		70% {
			transform: translate(-0.24rem, -0.58rem) rotate(-3deg);
		}
	}

	@keyframes oc-lamp-flicker {
		0%,
		100% {
			opacity: 0.82;
		}
		45% {
			opacity: 1;
		}
		62% {
			opacity: 0.9;
		}
	}

	@keyframes oc-smoke-rise {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.5);
		}
		22% {
			opacity: 0.75;
		}
		100% {
			opacity: 0;
			transform: translate(var(--smoke-x, -0.5rem), -2.4rem) scale(1.55);
		}
	}

	/* ── Golden-hour hinge doors ───────────────────────────────────────────── */
	/* ── A — Golden-hour hinge doors (gh-) ─────────────────────────────────── */
	.oc-a-stage {
		background: linear-gradient(
			180deg,
			#ffd9a0 0%,
			#ffe9c4 22%,
			#fff3da 40%,
			#f8dcaa 58%,
			#cfe1a0 58.2%,
			#b9d486 100%
		);
		padding: 0.55rem 0.75rem 0.85rem;
		border-color: #e7c898;
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.32),
			0 0.7rem 1.5rem rgba(150, 98, 40, 0.18);
	}

	.oc-a-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.oc-a-sky-glow {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(ellipse 70% 42% at 76% 12%, rgba(255, 224, 130, 0.72), transparent 72%),
			radial-gradient(ellipse 46% 28% at 10% 28%, rgba(255, 184, 140, 0.32), transparent 72%);
	}

	.oc-a-sun {
		position: absolute;
		top: 1.05rem;
		right: 10%;
		width: 4.1rem;
		height: 4.1rem;
		border-radius: 50%;
		background: radial-gradient(
			circle at 38% 32%,
			#fffbe0 0 18%,
			#ffe27a 42%,
			#ffb93e 78%,
			#f59a23 100%
		);
		box-shadow:
			0 0 0 0.5rem rgba(255, 226, 130, 0.3),
			0 0 2.6rem 0.9rem rgba(255, 200, 90, 0.55);
		animation: oc-sun-pulse 4.2s ease-in-out infinite;
		z-index: 1;
	}

	.oc-a-sun::before {
		content: '';
		position: absolute;
		inset: -1.25rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 232, 150, 0.62) 0 5deg,
			transparent 5deg 30deg
		);
		-webkit-mask-image: radial-gradient(circle, transparent 53%, #000 55% 68%, transparent 70%);
		mask-image: radial-gradient(circle, transparent 53%, #000 55% 68%, transparent 70%);
		animation: oc-sun-rays 28s linear infinite;
	}

	.oc-a-cloud {
		position: absolute;
		width: 5.8rem;
		height: 2.2rem;
		background:
			radial-gradient(circle 0.85rem at 22% 64%, #fff 0 97%, transparent 100%),
			radial-gradient(circle 1.12rem at 48% 44%, #fff 0 97%, transparent 100%),
			radial-gradient(circle 0.78rem at 76% 68%, #fff 0 97%, transparent 100%),
			radial-gradient(ellipse 1.85rem 0.5rem at 50% 78%, #fff 0 97%, transparent 100%);
		opacity: 0.92;
		filter: drop-shadow(0 0.3rem 0.4rem rgba(230, 150, 80, 0.16));
		animation: oc-cloud-drift 12s ease-in-out infinite alternate;
		z-index: 1;
	}

	.oc-a-cloud-1 {
		top: 1.1rem;
		left: 12%;
	}

	.oc-a-cloud-2 {
		top: 2.4rem;
		left: 42%;
		scale: 0.72;
		opacity: 0.8;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.oc-a-cloud-3 {
		top: 0.5rem;
		right: 25%;
		scale: 0.56;
		opacity: 0.7;
		animation-duration: 17s;
	}

	.oc-a-hills {
		position: absolute;
		left: 0;
		right: 0;
		top: 3.2rem;
		height: 6.2rem;
		z-index: 1;
	}

	.oc-a-hill {
		position: absolute;
		bottom: 0;
		border-radius: 50% 50% 0 0;
	}

	.oc-a-hill-1 {
		left: -10%;
		width: 62%;
		height: 4.8rem;
		background: linear-gradient(180deg, #e9c987, #d8b168);
		box-shadow: inset 0 0.3rem 0 rgba(255, 255, 255, 0.22);
	}

	.oc-a-hill-2 {
		right: -12%;
		width: 66%;
		height: 5.4rem;
		background: linear-gradient(180deg, #dcb872, #c9a15c);
		box-shadow: inset 0 0.3rem 0 rgba(255, 255, 255, 0.18);
	}

	.oc-a-hill-3 {
		left: 28%;
		width: 48%;
		height: 3.5rem;
		background: #e7ca8e;
		opacity: 0.85;
	}

	.oc-a-bushes {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.9rem;
		height: 2.2rem;
		z-index: 1;
		background:
			radial-gradient(circle at 5% 100%, #8bbd61 0 1.65rem, transparent 1.7rem),
			radial-gradient(circle at 17% 100%, #9bcb6f 0 1.2rem, transparent 1.25rem),
			radial-gradient(circle at 86% 100%, #8bbd61 0 1.7rem, transparent 1.75rem),
			radial-gradient(circle at 96% 100%, #a3d076 0 1.15rem, transparent 1.2rem);
	}

	.oc-a-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 8.4rem;
		bottom: 0;
		background:
			radial-gradient(ellipse 54% 40% at 76% 0%, rgba(255, 236, 160, 0.5), transparent 72%),
			repeating-linear-gradient(
				180deg,
				rgba(255, 255, 255, 0.09) 0 1.2rem,
				transparent 1.2rem 2.4rem
			),
			linear-gradient(180deg, #cfe3a2 0%, #b6d484 45%, #9cc56e 100%);
	}

	.oc-a-path {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 46%;
		height: 9rem;
		transform: translateX(-50%);
		background: radial-gradient(ellipse at 50% 100%, rgba(255, 240, 205, 0.62), transparent 72%);
	}

	.oc-a-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 7.95rem;
		display: flex;
		justify-content: space-between;
		padding: 0 0.4rem;
		height: 1.9rem;
		z-index: 1;
	}

	.oc-a-fence::before,
	.oc-a-fence::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		height: 0.24rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #fffaef, #ecdcbe);
		box-shadow: 0 0.12rem 0.2rem rgba(120, 80, 35, 0.16);
	}

	.oc-a-fence::before {
		top: 0.55rem;
	}

	.oc-a-fence::after {
		top: 1.3rem;
	}

	.oc-a-fence i {
		display: block;
		width: 0.72rem;
		height: 2.25rem;
		margin-top: -0.15rem;
		background: linear-gradient(90deg, #fffaf0, #f1e2c8);
		clip-path: polygon(0 16%, 50% 0, 100% 16%, 100% 100%, 0 100%);
		box-shadow: 0 0.15rem 0.22rem rgba(120, 80, 35, 0.14);
	}

	.oc-a-butterfly {
		position: absolute;
		z-index: 2;
		width: 1.05rem;
		height: 0.78rem;
		animation: oc-butterfly-flutter 3s ease-in-out infinite;
	}

	.oc-a-butterfly-1 {
		top: 2.1rem;
		left: 31%;
	}

	.oc-a-butterfly-2 {
		top: 4.35rem;
		left: 21%;
		animation-delay: -1.3s;
		animation-duration: 3.6s;
		transform: scale(0.82);
	}

	.oc-a-butterfly::before,
	.oc-a-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.6rem;
		height: 0.72rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.13rem rgba(255, 255, 255, 0.38);
	}

	.oc-a-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.oc-a-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.oc-a-flower {
		position: absolute;
		z-index: 3;
		width: 0.95rem;
		height: 1.75rem;
	}

	.oc-a-flower::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.95rem;
		height: 0.95rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 28%, #fff7ec 30% 100%);
		box-shadow:
			0.48rem 0 0 -0.15rem #ffffff,
			-0.48rem 0 0 -0.15rem #ffffff,
			0 0.48rem 0 -0.15rem #ffffff,
			0 -0.48rem 0 -0.15rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
	}

	.oc-a-flower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.82rem;
		width: 0.16rem;
		height: 0.95rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #6aa84f, #4d8a3d);
	}

	.oc-a-flower-1 {
		left: 1rem;
		top: 8.15rem;
	}

	.oc-a-flower-2 {
		left: 3.3rem;
		top: 8.95rem;
		transform: scale(0.82);
	}

	.oc-a-flower-2::before {
		background: radial-gradient(circle, #ffd24a 0 28%, #ffd9e2 30% 100%);
	}

	.oc-a-flower-3 {
		right: 1.1rem;
		top: 8.2rem;
	}

	.oc-a-flower-3::before {
		background: radial-gradient(circle, #ffd24a 0 28%, #ffe6b8 30% 100%);
	}

	.oc-a-flower-4 {
		right: 3.4rem;
		top: 9rem;
		transform: scale(0.8);
	}

	.oc-a-flower-5 {
		left: 1.8rem;
		bottom: 1.5rem;
	}

	.oc-a-flower-6 {
		right: 1.9rem;
		bottom: 1.6rem;
	}

	.oc-a-bunny {
		top: 5.95rem;
		left: 3.2%;
		width: 4.7rem;
		height: 4.7rem;
	}

	.oc-a-house {
		position: relative;
		z-index: 2;
		width: min(88%, 23rem);
		margin: 8.35rem auto 0;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.oc-a-chimney {
		position: absolute;
		top: -1.45rem;
		right: 2.5rem;
		width: 1.4rem;
		height: 2.5rem;
		border-radius: 0.22rem 0.22rem 0 0;
		background: repeating-linear-gradient(180deg, #c9755a 0 0.4rem, #b5634c 0.4rem 0.48rem);
		box-shadow:
			inset -0.22rem 0 0 rgba(90, 40, 25, 0.18),
			0 0.15rem 0.2rem rgba(90, 50, 25, 0.2);
		z-index: 0;
	}

	.oc-a-chimney::before {
		content: '';
		position: absolute;
		top: -0.22rem;
		left: -0.18rem;
		right: -0.18rem;
		height: 0.34rem;
		border-radius: 0.16rem;
		background: #8f4a3a;
	}

	.oc-a-smoke {
		position: absolute;
		left: 50%;
		top: -0.55rem;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.82);
		animation: oc-smoke-rise 4.4s ease-out infinite;
	}

	.oc-a-smoke-2 {
		animation-delay: -1.5s;
		--smoke-x: 0.55rem;
	}

	.oc-a-smoke-3 {
		animation-delay: -2.9s;
		--smoke-x: -0.2rem;
	}

	.oc-a-roof {
		position: relative;
		z-index: 1;
		display: block;
		width: 106%;
		height: 1.9rem;
		border-radius: 0.95rem 0.95rem 0.3rem 0.3rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.12) 0 1.1rem,
				transparent 1.1rem 2.2rem
			),
			repeating-linear-gradient(
				180deg,
				transparent 0 0.5rem,
				rgba(90, 40, 25, 0.22) 0.5rem 0.56rem
			),
			linear-gradient(180deg, #b85c45 0%, #964634 100%);
		box-shadow:
			inset 0 0.24rem 0 rgba(255, 220, 190, 0.35),
			0 0.25rem 0.45rem rgba(90, 45, 25, 0.26);
	}

	.oc-a-awning {
		position: relative;
		z-index: 3;
		display: block;
		width: 98%;
		height: 1.55rem;
		margin-top: 0.26rem;
		border-radius: 0.55rem 0.55rem 0.2rem 0.2rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 1.25rem, #fff7ec 1.25rem 2.5rem);
		box-shadow:
			0 0.28rem 0.5rem rgba(120, 60, 25, 0.25),
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.4);
	}

	.oc-a-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.62rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 1.25rem, #fff7ec 1.25rem 2.5rem);
		-webkit-mask-image: radial-gradient(circle at 0.625rem 0, #000 0 0.55rem, transparent 0.57rem);
		mask-image: radial-gradient(circle at 0.625rem 0, #000 0 0.55rem, transparent 0.57rem);
		-webkit-mask-size: 1.25rem 100%;
		mask-size: 1.25rem 100%;
		-webkit-mask-repeat: repeat-x;
		mask-repeat: repeat-x;
		filter: drop-shadow(0 0.18rem 0.16rem rgba(120, 60, 25, 0.22));
	}

	.oc-a-wall {
		position: relative;
		z-index: 1;
		width: 90%;
		margin-top: -0.1rem;
		padding: 0.85rem 0.8rem 1rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		border-radius: 0 0 0.9rem 0.9rem;
		background:
			repeating-linear-gradient(
				180deg,
				transparent 0 0.95rem,
				rgba(185, 130, 80, 0.16) 1rem 1.06rem
			),
			linear-gradient(180deg, #fff5e2 0%, #f8e4c5 100%);
		box-shadow:
			inset 0.22rem 0 0 rgba(255, 255, 255, 0.5),
			inset -0.35rem 0 0 rgba(150, 90, 40, 0.12),
			0 0.5rem 0.8rem rgba(100, 60, 25, 0.22);
	}

	.oc-a-lantern {
		position: absolute;
		top: 1.15rem;
		width: 1.15rem;
		height: 1.75rem;
		border-radius: 0.3rem 0.3rem 0.55rem 0.55rem;
		border: 2px solid #7c5327;
		background: radial-gradient(circle at 50% 45%, #fff6c2 0 24%, #ffcf5e 56%, #d98f2a 100%);
		box-shadow:
			0 0 0.9rem rgba(255, 205, 90, 0.78),
			inset 0 0 0.25rem rgba(140, 80, 20, 0.4);
		animation: oc-lamp-flicker 3.6s ease-in-out infinite;
	}

	.oc-a-lantern::before {
		content: '';
		position: absolute;
		top: -0.42rem;
		left: 50%;
		width: 0.5rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 0.18rem 0.18rem 0 0;
		background: #7c5327;
	}

	.oc-a-lantern-l {
		left: 0.95rem;
	}

	.oc-a-lantern-r {
		right: 0.95rem;
		animation-delay: -1.8s;
	}

	.oc-a-window {
		position: relative;
		z-index: 2;
		width: 9.6rem;
		height: 9.6rem;
		border-radius: 50%;
		border: 0.4rem solid #c58a4d;
		background: linear-gradient(180deg, #fffdf5 0%, #f7e7ca 100%);
		box-shadow:
			0 0 0 0.26rem #8a5726,
			inset 0 0 1.3rem rgba(255, 190, 90, 0.58),
			0 0.45rem 0.8rem rgba(90, 50, 20, 0.28);
		display: grid;
		place-items: center;
		overflow: hidden;
	}

	.oc-a-window::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 50%;
		box-shadow: inset 0 0.3rem 0.7rem rgba(120, 70, 25, 0.25);
		pointer-events: none;
		z-index: 4;
	}

	.oc-a-window .oc-subject-art {
		width: 7.2rem;
		height: 7.2rem;
		border-radius: 50%;
		overflow: hidden;
	}

	.oc-a-window .oc-subject-art :global(svg) {
		border-radius: 50%;
	}

	.oc-a-window-shine {
		position: absolute;
		left: 12%;
		top: 10%;
		width: 2.6rem;
		height: 1.3rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.45);
		transform: rotate(-32deg);
		filter: blur(1px);
		z-index: 3;
		pointer-events: none;
	}

	.oc-a-curtain {
		position: absolute;
		top: -0.2rem;
		width: 3.1rem;
		height: 4.5rem;
		background: repeating-linear-gradient(90deg, #f4a3a3 0 0.4rem, #ffe1e1 0.4rem 0.8rem);
		opacity: 0.96;
		z-index: 3;
		pointer-events: none;
		box-shadow: 0 0.25rem 0.4rem rgba(120, 60, 40, 0.18);
	}

	.oc-a-curtain::after {
		content: '';
		position: absolute;
		bottom: 0.4rem;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: inset 0 0.08rem 0.1rem rgba(255, 255, 255, 0.5);
	}

	.oc-a-curtain-l {
		left: -0.35rem;
		border-radius: 0 0 100% 0;
		transform: rotate(-4deg);
	}

	.oc-a-curtain-l::after {
		right: 0.38rem;
	}

	.oc-a-curtain-r {
		right: -0.35rem;
		border-radius: 0 0 0 100%;
		transform: rotate(4deg);
	}

	.oc-a-curtain-r::after {
		left: 0.38rem;
	}

	.oc-a-flowerbox {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.32rem;
		width: 8rem;
		height: 1.35rem;
		margin-top: -0.55rem;
		padding: 0 0.6rem 0.24rem;
		border-radius: 0.22rem 0.22rem 0.65rem 0.65rem;
		border: 2px solid #7c4722;
		background: linear-gradient(180deg, #bd7a43 0%, #9c5d2e 100%);
		box-shadow:
			0 0.25rem 0.4rem rgba(80, 45, 20, 0.28),
			inset 0 0.16rem 0 rgba(255, 220, 170, 0.35);
	}

	.oc-a-flowerbox::before {
		content: '';
		position: absolute;
		left: 0.45rem;
		right: 0.45rem;
		top: -0.3rem;
		height: 0.42rem;
		border-radius: 999px;
		background:
			radial-gradient(circle at 10% 60%, #6aa84f 0 0.24rem, transparent 0.26rem),
			radial-gradient(circle at 30% 50%, #7ab85c 0 0.26rem, transparent 0.28rem),
			radial-gradient(circle at 50% 60%, #6aa84f 0 0.24rem, transparent 0.26rem),
			radial-gradient(circle at 70% 50%, #7ab85c 0 0.26rem, transparent 0.28rem),
			radial-gradient(circle at 90% 60%, #6aa84f 0 0.24rem, transparent 0.26rem);
	}

	.oc-a-flowerbox i {
		display: block;
		width: 0.9rem;
		height: 0.9rem;
		margin-bottom: 0.28rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 26%, #fff7ec 28% 60%, #f4a3a3 62% 100%);
		box-shadow: 0 0.1rem 0.2rem rgba(80, 45, 20, 0.25);
	}

	.oc-a-flowerbox i:nth-child(2n) {
		background: radial-gradient(circle, #ffd24a 0 26%, #fff7ec 28% 60%, #ffd166 62% 100%);
	}

	.oc-a-flowerbox i:nth-child(3n) {
		background: radial-gradient(circle, #ffd24a 0 26%, #fff7ec 28% 60%, #ffb3c1 62% 100%);
	}

	.oc-a-porch {
		position: relative;
		z-index: 3;
		display: block;
		width: 100%;
		height: 0.95rem;
		border-radius: 0.4rem;
		background:
			repeating-linear-gradient(90deg, transparent 0 2.4rem, rgba(70, 38, 12, 0.35) 2.4rem 2.5rem),
			linear-gradient(180deg, #c98a4e, #a86d34);
		box-shadow:
			0 0.24rem 0 #855222,
			0 0.5rem 0.6rem rgba(70, 40, 15, 0.25);
	}

	.oc-a-step {
		display: block;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #c98a4e, #a66b33);
		box-shadow: 0 0.16rem 0 #855222;
	}

	.oc-a-step-1 {
		width: 72%;
		height: 0.55rem;
		margin-top: 0.32rem;
	}

	.oc-a-step-2 {
		width: 50%;
		height: 0.45rem;
		margin-top: 0.28rem;
	}

	.oc-a-mat {
		position: absolute;
		left: 50%;
		bottom: 0.95rem;
		width: 5rem;
		height: 0.55rem;
		transform: translateX(-50%);
		border-radius: 999px;
		border: 2px solid #d98a8a;
		background: repeating-linear-gradient(90deg, #f4a3a3 0 0.45rem, #fff7ec 0.45rem 0.9rem);
		box-shadow: 0 0.12rem 0.25rem rgba(80, 45, 20, 0.2);
		z-index: 4;
	}

	.oc-a-options {
		margin-top: 0.8rem;
		gap: 0.85rem;
	}

	.oc-a-door {
		min-height: 6.95rem;
		padding: 0.42rem 0.42rem 0.5rem;
		border-radius: 1.1rem 1.1rem 0.65rem 0.65rem;
		border: 0.24rem solid #8a5726;
		background: linear-gradient(180deg, #c98a4e 0%, #a86d34 100%);
		box-shadow:
			0 0.34rem 0 #6f4620,
			0 0.55rem 0.8rem rgba(70, 40, 15, 0.28),
			inset 0 0.12rem 0 rgba(255, 225, 180, 0.35);
	}

	.oc-a-door:hover:not(:disabled) {
		transform: translateY(-0.28rem);
		box-shadow:
			0 0.44rem 0 #6f4620,
			0 0.8rem 1rem rgba(70, 40, 15, 0.3),
			0 0 0 0.18rem rgba(255, 205, 110, 0.55);
	}

	.oc-a-door:active:not(:disabled) {
		transform: translateY(0.06rem) scale(0.985);
	}

	.oc-a-door-frame {
		position: relative;
		display: block;
		width: 100%;
		height: 4.35rem;
		border-radius: 0.72rem 0.72rem 0.42rem 0.42rem;
		background: linear-gradient(180deg, #3b2414 0%, #5a3a20 60%, #7a5228 100%);
		overflow: hidden;
		perspective: 380px;
		box-shadow: inset 0 0.18rem 0.4rem rgba(0, 0, 0, 0.45);
	}

	.oc-a-door-light {
		position: absolute;
		inset: 0;
		background: radial-gradient(ellipse at 30% 50%, #fff0b8 0%, #ffc95c 45%, #e9962e 100%);
		opacity: 0;
		transition: opacity 240ms ease;
	}

	.oc-a-door-face {
		position: absolute;
		inset: 0;
		display: block;
		border-radius: 0.6rem 0.6rem 0.32rem 0.32rem;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 1.5rem,
				rgba(120, 70, 20, 0.18) 1.5rem 1.56rem
			),
			linear-gradient(180deg, #f6d38c 0%, #e0a850 100%);
		box-shadow:
			inset 0.14rem 0 0 rgba(255, 255, 255, 0.35),
			inset -0.2rem 0 0.3rem rgba(120, 70, 20, 0.25),
			0 0.2rem 0.4rem rgba(40, 20, 10, 0.35);
		transform-origin: left center;
		transition:
			transform 260ms cubic-bezier(0.3, 1.2, 0.5, 1),
			filter 200ms ease;
		will-change: transform;
	}

	.oc-a-door:hover:not(:disabled) .oc-a-door-face,
	.oc-a-door:focus-visible .oc-a-door-face {
		transform: perspective(420px) rotateY(-18deg);
	}

	.oc-a-door-panel {
		position: absolute;
		left: 17%;
		right: 30%;
		border-radius: 0.28rem;
		border: 2px solid rgba(140, 90, 35, 0.5);
		background: linear-gradient(180deg, rgba(255, 242, 205, 0.45), rgba(200, 140, 70, 0.24));
		box-shadow: inset 0 0.1rem 0.2rem rgba(100, 60, 20, 0.22);
	}

	.oc-a-door-panel-1 {
		top: 14%;
		height: 32%;
	}

	.oc-a-door-panel-2 {
		top: 54%;
		height: 34%;
	}

	.oc-a-door-glass {
		position: absolute;
		top: 18%;
		right: 13%;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		border: 2px solid #a86d34;
		background: radial-gradient(circle at 38% 32%, #fffbe0 0 20%, #ffca5c 62%, #d98f2a 100%);
		box-shadow:
			inset 0 0.1rem 0.2rem rgba(255, 255, 255, 0.5),
			0 0.12rem 0.2rem rgba(80, 45, 15, 0.25);
	}

	.oc-a-knob {
		position: absolute;
		right: 0.72rem;
		top: 54%;
		width: 0.64rem;
		height: 0.64rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff6c2, #ffd166 45%, #c4841a 100%);
		border: 1.5px solid #8a5726;
		box-shadow: 0 0.12rem 0.2rem rgba(60, 35, 10, 0.35);
	}

	.oc-a-hinge {
		position: absolute;
		left: 0.1rem;
		width: 0.26rem;
		height: 0.78rem;
		border-radius: 0.12rem;
		background: linear-gradient(180deg, #8a5726, #5f3a18);
		box-shadow: inset 0.06rem 0 0 rgba(255, 220, 170, 0.3);
	}

	.oc-a-hinge-1 {
		top: 18%;
	}

	.oc-a-hinge-2 {
		bottom: 18%;
	}

	.oc-a-door .oc-option-label {
		background: #fff7ec;
		color: #7a3a12;
		border: 1px solid rgba(138, 87, 38, 0.35);
	}

	.oc-a-door.good {
		border-color: #f5a623;
	}

	.oc-a-door.good .oc-a-door-face {
		transform: perspective(520px) rotateY(-62deg);
		background: linear-gradient(180deg, #ffe7a8 0%, #f5a623 100%);
	}

	.oc-a-door.good .oc-a-door-light {
		opacity: 1;
	}

	.oc-a-door.wrong {
		border-color: #e4574f;
	}

	.oc-a-door.wrong .oc-a-door-face {
		filter: saturate(0.62) brightness(0.92);
	}

	.oc-a-door.hint:not(.good):not(.wrong) {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem rgba(245, 166, 35, 0.65),
			0 0 0 0.46rem rgba(245, 166, 35, 0.28),
			0 0.34rem 0 #6f4620,
			0 0 1rem rgba(245, 166, 35, 0.45);
		animation: oc-hint-pulse 1s ease-in-out infinite;
	}

	.oc-a-door.hint .oc-option-label {
		background: #eef9ea;
		color: #2d6b32;
		border-color: #5fae62;
		box-shadow: 0 0 0 2px rgba(95, 174, 98, 0.35);
	}

	.oc-a-door.hint:not(:disabled) .oc-a-door-face {
		transform: perspective(420px) rotateY(-10deg);
	}

	@keyframes oc-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.025);
		}
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.oc-prompt {
			font-size: 1.45rem;
		}

		.oc-prompt::before,
		.oc-prompt::after {
			margin: 0 0.25rem;
		}

		.oc-helper {
			font-size: 0.8rem;
			padding: 0.3rem 0.7rem;
			border-radius: 0.9rem;
		}

		.oc-pips {
			margin: 0.4rem 0 0.45rem;
		}

		.oc-pips .oc-pip {
			width: 1.02rem;
			height: 1.02rem;
		}

		.oc-stage {
			border-radius: 1.2rem;
			border-width: 2.5px;
		}

		.oc-option {
			gap: 0.32rem;
		}

		.oc-option-label {
			font-size: 0.83rem;
			padding: 0.1rem 0.46rem;
		}

		.oc-feedback {
			min-height: 2.35rem;
			font-size: 1.35rem;
		}

		.oc-burst {
			top: 42%;
		}

		.oc-a-stage {
			padding: 0.42rem 0.45rem 0.7rem;
		}

		.oc-a-sun {
			top: 0.7rem;
			right: 12%;
			width: 2.5rem;
			height: 2.5rem;
		}

		.oc-a-sun::before {
			inset: -0.8rem;
		}

		.oc-a-cloud-1 {
			top: 0.85rem;
			left: 21%;
			scale: 0.62;
		}

		.oc-a-cloud-2 {
			top: 1.85rem;
			left: 46%;
			scale: 0.46;
		}

		.oc-a-cloud-3 {
			display: none;
		}

		.oc-a-hills {
			top: 2.15rem;
			height: 4.2rem;
		}

		.oc-a-hill-1 {
			height: 3.1rem;
		}

		.oc-a-hill-2 {
			height: 3.5rem;
		}

		.oc-a-hill-3 {
			height: 2.3rem;
		}

		.oc-a-bushes {
			top: 3.95rem;
			height: 1.5rem;
			background:
				radial-gradient(circle at 5% 100%, #8bbd61 0 1.15rem, transparent 1.2rem),
				radial-gradient(circle at 17% 100%, #9bcb6f 0 0.85rem, transparent 0.9rem),
				radial-gradient(circle at 86% 100%, #8bbd61 0 1.2rem, transparent 1.25rem),
				radial-gradient(circle at 96% 100%, #a3d076 0 0.82rem, transparent 0.87rem);
		}

		.oc-a-grass {
			top: 5.65rem;
		}

		.oc-a-fence {
			top: 5.35rem;
			height: 1.35rem;
			padding: 0 0.25rem;
		}

		.oc-a-fence::before {
			top: 0.38rem;
			height: 0.18rem;
		}

		.oc-a-fence::after {
			top: 0.92rem;
			height: 0.18rem;
		}

		.oc-a-fence i {
			width: 0.46rem;
			height: 1.55rem;
			margin-top: -0.1rem;
		}

		.oc-a-butterfly-1 {
			top: 1.35rem;
			left: 34%;
			scale: 0.85;
		}

		.oc-a-butterfly-2 {
			top: 3.15rem;
			left: 21%;
			scale: 0.68;
		}

		.oc-a-flower {
			scale: 0.8;
		}

		.oc-a-flower-1 {
			left: 0.02rem;
			top: 5.72rem;
		}

		.oc-a-flower-2,
		.oc-a-flower-4,
		.oc-a-flower-5,
		.oc-a-flower-6 {
			display: none;
		}

		.oc-a-flower-3 {
			right: 0.02rem;
			top: 5.78rem;
		}

		.oc-a-bunny {
			top: 3.75rem;
			left: 0.35rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.oc-a-house {
			margin-top: 5.15rem;
		}

		.oc-a-chimney {
			top: -1rem;
			right: 1.7rem;
			width: 1rem;
			height: 1.85rem;
		}

		.oc-a-roof {
			height: 1.15rem;
			border-radius: 0.7rem 0.7rem 0.22rem 0.22rem;
		}

		.oc-a-awning {
			height: 1rem;
			margin-top: 0.18rem;
			border-radius: 0.4rem 0.4rem 0.15rem 0.15rem;
			background: repeating-linear-gradient(90deg, #e4574f 0 0.95rem, #fff7ec 0.95rem 1.9rem);
		}

		.oc-a-awning::after {
			height: 0.46rem;
			background: repeating-linear-gradient(90deg, #e4574f 0 0.95rem, #fff7ec 0.95rem 1.9rem);
			-webkit-mask-image: radial-gradient(
				circle at 0.475rem 0,
				#000 0 0.41rem,
				transparent 0.43rem
			);
			mask-image: radial-gradient(circle at 0.475rem 0, #000 0 0.41rem, transparent 0.43rem);
			-webkit-mask-size: 0.95rem 100%;
			mask-size: 0.95rem 100%;
		}

		.oc-a-wall {
			padding: 0.45rem 0.5rem 0.55rem;
			border-radius: 0 0 0.7rem 0.7rem;
		}

		.oc-a-lantern {
			top: 0.78rem;
			width: 0.85rem;
			height: 1.3rem;
		}

		.oc-a-lantern-l {
			left: 0.5rem;
		}

		.oc-a-lantern-r {
			right: 0.5rem;
		}

		.oc-a-window {
			width: 5.9rem;
			height: 5.9rem;
			border-width: 0.3rem;
			box-shadow:
				0 0 0 0.2rem #8a5726,
				inset 0 0 0.9rem rgba(255, 190, 90, 0.55),
				0 0.34rem 0.6rem rgba(90, 50, 20, 0.26);
		}

		.oc-a-window .oc-subject-art {
			width: 4.4rem;
			height: 4.4rem;
		}

		.oc-a-curtain {
			width: 1.95rem;
			height: 2.9rem;
		}

		.oc-a-curtain::after {
			width: 0.38rem;
			height: 0.38rem;
		}

		.oc-a-flowerbox {
			width: 5.2rem;
			height: 1rem;
			margin-top: -0.38rem;
			padding: 0 0.4rem 0.16rem;
			gap: 0.22rem;
			border-radius: 0.18rem 0.18rem 0.5rem 0.5rem;
		}

		.oc-a-flowerbox i {
			width: 0.72rem;
			height: 0.72rem;
			margin-bottom: 0.2rem;
		}

		.oc-a-porch {
			height: 0.72rem;
		}

		.oc-a-step-1 {
			height: 0.42rem;
			margin-top: 0.26rem;
		}

		.oc-a-step-2 {
			height: 0.36rem;
			margin-top: 0.22rem;
		}

		.oc-a-mat {
			width: 3.7rem;
			height: 0.44rem;
			bottom: 0.72rem;
		}

		.oc-a-options {
			margin-top: 0.45rem;
			gap: 0.5rem;
		}

		.oc-a-door {
			min-height: 5.35rem;
			padding: 0.3rem 0.3rem 0.36rem;
			border-width: 0.18rem;
			border-radius: 0.85rem 0.85rem 0.5rem 0.5rem;
		}

		.oc-a-door-frame {
			height: 3.15rem;
			border-radius: 0.55rem 0.55rem 0.32rem 0.32rem;
		}

		.oc-a-door-panel {
			left: 14%;
			right: 32%;
			border-width: 1.5px;
		}

		.oc-a-door-glass {
			width: 1.1rem;
			height: 1.1rem;
			top: 16%;
		}

		.oc-a-knob {
			right: 0.5rem;
			width: 0.52rem;
			height: 0.52rem;
		}

		.oc-done {
			padding: 0.95rem 0.45rem 1.05rem;
		}

		.oc-win-cue {
			width: 3.6rem;
			height: 3.6rem;
		}

		.oc-win h2 {
			font-size: 1.35rem;
		}

		.oc-win-stars {
			font-size: 1.3rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	.oc-wrap.reduced :global(*),
	.oc-wrap.reduced :global(*::before),
	.oc-wrap.reduced :global(*::after) {
		animation: none !important;
		transition-duration: 0s !important;
	}

	.oc-wrap.reduced .oc-burst {
		display: none !important;
	}

	.oc-wrap.reduced .oc-option.good,
	.oc-wrap.reduced .oc-option.wrong,
	.oc-wrap.reduced .oc-option.hint,
	.oc-wrap.reduced .oc-a-bunny.hop {
		transform: none !important;
	}

	.oc-wrap.reduced .oc-a-door-face {
		transition-duration: 0s !important;
	}

	.oc-wrap.reduced .oc-a-door:hover:not(:disabled) .oc-a-door-face {
		transform: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.oc-a-sun,
		.oc-a-sun::before,
		.oc-a-cloud,
		.oc-a-smoke,
		.oc-a-butterfly,
		.oc-a-lantern,
		.oc-prompt::before,
		.oc-prompt::after,
		.oc-win-rays,
		.oc-win-cue-1 :global(svg),
		.oc-win-cue-2 :global(svg) {
			animation: none !important;
		}

		.oc-burst {
			display: none !important;
		}

		.oc-option.good,
		.oc-option.wrong,
		.oc-option.hint,
		.oc-a-bunny.hop {
			animation: none !important;
			transform: none !important;
		}

		.oc-win-art,
		.oc-win-stars span {
			animation: none !important;
		}
	}
</style>
