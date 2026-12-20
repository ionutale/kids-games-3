<script lang="ts">
	/**
	 * Half and share — Picnic two-plate deal.
	 * A sunny picnic blanket under a bright sky turns halving into a fair-share
	 * picnic. The wooden fruit platter holds the whole even pile; tapping the
	 * platter deals a staggered pair — one fruit arcs to the left plate and one
	 * to the right plate — until the platter is empty. The wooden numeral tags
	 * start greyed/asleep and wake once the platter is empty; tapping the tag
	 * that shows how many are on each plate makes both plates hop green, bursts
	 * six sparks, plays the cheer and holds for 1040 ms while the honey pip
	 * waits, then fills and advances the round. A wrong tag wobbles coral for a
	 * 900 ms lock (no fail state, misses counted).
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_HALF_LEVEL,
		HALF_ROUNDS,
		getHalfLevel,
		pickRounds,
		type HalfRound
	} from '#lib/half-share.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const DEAL_MS = 280;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const FLOWERS = [0, 1, 2, 3];
	const BUTTERFLIES = [0, 1];

	let rounds = $state<HalfRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<number | null>(null);
	let rightValue = $state<number | null>(null);
	let dealt = $state(0);
	let dealBusy = $state(false);
	let flying = $state(false);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let dealTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getHalfLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const phase = $derived(
		current !== null && dealt >= current.shown && !dealBusy ? ('tags' as const) : ('deal' as const)
	);
	const dealtTags = $derived(phase === 'tags');
	const left = $derived(current ? Math.max(0, current.shown - dealt) : 0);
	const each = $derived(Math.floor(dealt / 2));
	const platterIndices = $derived(
		current ? Array.from({ length: Math.max(0, current.shown - dealt) }, (_, i) => dealt + i) : []
	);
	const plateIndices = $derived(Array.from({ length: each }, (_, i) => i));
	const correct = $derived(feedback === 'correct' && rightValue !== null);
	const busy = $derived(feedback !== null || dealBusy);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const lookPlatter = $derived(
		!won &&
			current !== null &&
			feedback === null &&
			(stage === 1 || (stage === 2 && phase === 'deal'))
	);
	const hintTag = $derived(
		stage === 2 && feedback === null && !won && current !== null && phase === 'tags'
			? current.answer
			: null
	);
	const stageHint = $derived(hintTag !== null ? 'tag' : lookPlatter ? 'platter' : 'none');
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/half-share', { locale }));
	const nextHref = $derived(localizeHref(`/play/half-share/${levelNumber + 1}`, { locale }));

	function clearIdleTimer(): void {
		if (idleTimer) {
			clearTimeout(idleTimer);
			idleTimer = null;
		}
	}
	function clearDealTimer(): void {
		if (dealTimer) {
			clearTimeout(dealTimer);
			dealTimer = null;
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
		clearDealTimer();
		clearHoldTimer();
		clearWrongTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}
	function resetBoard(): void {
		clearDealTimer();
		clearHoldTimer();
		clearWrongTimer();
		feedback = null;
		wrongValue = null;
		rightValue = null;
		dealt = 0;
		dealBusy = false;
		flying = false;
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
		resetBoard();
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
		pips = Array.from({ length: HALF_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: HALF_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetBoard();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['half-share'].cleared, levelNumber);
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

	function dealPair(): void {
		if (!alive || won || rounds === null || current === null) return;
		if (feedback !== null || dealBusy || phase !== 'deal') return;
		if (dealt + 2 > current.shown) return;
		poke();
		dealt += 2;
		dealBusy = true;
		flying = true;
		playSfx('tap');
		clearDealTimer();
		dealTimer = setTimeout(() => {
			dealTimer = null;
			if (!alive) return;
			dealBusy = false;
			flying = false;
		}, DEAL_MS);
	}

	function pickTag(value: number): void {
		if (!alive || won || rounds === null || current === null) return;
		if (feedback !== null || dealBusy || phase !== 'tags') return;
		poke();
		const snapshot = rounds;
		const roundAtResolve = roundIndex;
		if (value === current.answer) {
			wrongValue = null;
			rightValue = value;
			feedback = 'correct';
			playSfx('correct');
			const lastRound = roundAtResolve + 1 >= snapshot.length;
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAtResolve ? true : done));
				resetBoard();
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'half-share', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtResolve + 1;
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

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.half_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="hh-prompt">…</p>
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
				<div class="hh-wrap">
					<p class="hh-prompt">
						{m.half_prompt_lead()}<strong>{m.half_prompt_word()}</strong>{m.half_prompt_tail()}
					</p>
					<p class="hh-help-line">{m.half_picnic_hint()}</p>
					<div class="hh-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="hh-pip" class:full={done}></span>
						{/each}
					</div>

					<div
						class="pn-stage"
						class:dealt={dealtTags}
						data-phase={phase}
						data-feedback={feedback ?? ''}
						data-busy={dealBusy ? 'true' : 'false'}
						data-dealt={dealt}
						data-left={left}
						data-each={each}
						data-shown={current.shown}
						data-answer={current.answer}
						data-round={roundIndex + 1}
						data-misses={misses}
						data-stage={stage}
						data-hint={stageHint}
					>
						<span class="pn-sky" aria-hidden="true"></span>
						<span class="pn-sun" aria-hidden="true"></span>
						<span class="pn-cloud c1" aria-hidden="true"></span>
						<span class="pn-cloud c2" aria-hidden="true"></span>
						<span class="pn-hill back" aria-hidden="true"></span>
						<span class="pn-hill front" aria-hidden="true"></span>
						<span class="pn-meadow" aria-hidden="true"></span>
						<span class="pn-flowers" aria-hidden="true">
							{#each FLOWERS as i (i)}<i class="pn-flower f{i + 1}"></i>{/each}
						</span>
						{#each BUTTERFLIES as i (i)}
							<i class="pn-butterfly b{i + 1}" aria-hidden="true"></i>
						{/each}
						<span class="pn-blanket" aria-hidden="true"></span>
						<span class="pn-hamper" aria-hidden="true">
							<i class="pn-hamper-handle"></i>
							<i class="pn-hamper-body"></i>
							<i class="pn-hamper-lid"></i>
						</span>
						<span class="pn-note" aria-hidden="true">{roundIndex + 1} / {HALF_ROUNDS}</span>

						<div class="pn-play">
							<div class="pn-plate left" class:good={correct} role="group" aria-label="1">
								<span class="pn-plate-label" aria-hidden="true">1</span>
								<div class="pn-plate-fruits" aria-hidden="true">
									{#each plateIndices as idx (idx)}
										<span class="pn-mini left" data-fruit-index={idx}>
											<FruitArt fruit={config.fruit} i={idx} happy={correct} />
										</span>
									{/each}
								</div>
							</div>
							<button
								class="pn-platter"
								class:look={lookPlatter}
								type="button"
								disabled={won || phase !== 'deal' || dealBusy || left < 2 || feedback !== null}
								aria-label={`${m.half_name()} ${left}`}
								onclick={dealPair}
							>
								<div class="pn-platter-fruits" aria-hidden="true">
									{#each platterIndices as idx (idx)}
										<span class="pn-platter-fruit" data-fruit-index={idx}>
											<FruitArt fruit={config.fruit} i={idx} />
										</span>
									{/each}
								</div>
								<span class="pn-platter-label" aria-hidden="true">{left}</span>
							</button>
							<div class="pn-plate right" class:good={correct} role="group" aria-label="2">
								<span class="pn-plate-label" aria-hidden="true">2</span>
								<div class="pn-plate-fruits" aria-hidden="true">
									{#each plateIndices as idx (idx)}
										<span class="pn-mini right" data-fruit-index={idx}>
											<FruitArt fruit={config.fruit} i={idx} happy={correct} />
										</span>
									{/each}
								</div>
							</div>
						</div>

						{#if flying}
							<span class="pn-fly left" aria-hidden="true">
								<FruitArt fruit={config.fruit} i={1} />
							</span>
							<span class="pn-fly right" aria-hidden="true">
								<FruitArt fruit={config.fruit} i={2} />
							</span>
						{/if}

						{#if correct && rightValue !== null}
							<span class="pn-burst" aria-hidden="true">
								{#each SPARKS as spark, index (index)}
									<i
										class="pn-spark"
										style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
									></i>
								{/each}
							</span>
						{/if}

						<div
							class="half-tags"
							class:dealt={dealtTags}
							role="group"
							aria-label={m.half_prompt_word()}
						>
							{#each current.options as option (option)}
								<button
									class="half-tag"
									class:dealt={dealtTags}
									class:asleep={!dealtTags}
									class:good={correct && rightValue === option}
									class:wrong={feedback === 'wrong' && wrongValue === option}
									class:hint={hintTag === option}
									data-value={option}
									type="button"
									disabled={won || !dealtTags || feedback !== null || dealBusy}
									aria-label={String(option)}
									onclick={() => pickTag(option)}
								>
									<span class="half-tag-hole" aria-hidden="true"></span>
									<span class="half-tag-num">{option}</span>
								</button>
							{/each}
						</div>
					</div>

					<p
						class="feedback hh-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if hintsVisible}
						<div class="hint-box hh-hint">
							{#if stage === 1}
								{m.half_picnic_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="hh-prompt">…</p>
			{/if}
		{:else}
			<Confetti />
			<div class="win">
				<div class="hh-win-art" aria-hidden="true">
					<span class="hh-win-cue"><FruitArt fruit="apple" /></span>
					<span class="hh-win-cue"><FruitArt fruit="watermelon" /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="hh-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_HALF_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_HALF_LEVEL}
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
	.hh-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.hh-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.hh-help-line {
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
		line-height: 1.35;
	}

	.hh-pips {
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 0.5rem 0 0.6rem;
	}

	.hh-pip {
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

	.hh-pip.full {
		background: #ffd66e;
		transform: scale(1.08);
	}

	.hh-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.hh-hint {
		margin-top: 0.85rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.hh-win-art {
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

	.hh-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.hh-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hh-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.hh-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.hh-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Wooden numeral tags ──────────────────────────────────────────────── */
	.half-tags {
		position: relative;
		z-index: 6;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
		width: fit-content;
		max-width: 100%;
		margin: 0 auto;
		padding: 0.42rem 0.6rem;
		border-radius: 1rem;
		background: rgba(255, 249, 236, 0.92);
		border: 2px solid #d9b98b;
		box-shadow: 0 0.25rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.half-tag {
		position: relative;
		display: grid;
		place-items: center;
		min-width: 3.05rem;
		min-height: 3.05rem;
		padding: 0.25rem 0.6rem;
		border-radius: 0.85rem;
		border: 2.5px solid #b7854e;
		background: linear-gradient(180deg, #f7dfb8, #e2bc86);
		color: #5b3a1e;
		font: inherit;
		font-size: 1.65rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		touch-action: manipulation;
		transition:
			border-color 160ms ease,
			background 160ms ease,
			transform 160ms ease,
			opacity 160ms ease,
			box-shadow 160ms ease,
			filter 160ms ease;
	}

	.half-tag:focus-visible,
	.pn-platter:focus-visible {
		outline: 4px solid var(--sky, #5aa9e6);
		outline-offset: 3px;
	}

	.half-tag.asleep {
		opacity: 0.42;
		filter: grayscale(0.85);
		cursor: default;
	}

	.half-tag:disabled {
		cursor: default;
	}

	.half-tag.hint {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff4d8, #ffe1a8);
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.5),
			0 0 0.9rem rgba(245, 166, 35, 0.7);
		animation: hh-hint-pulse 0.95s ease-in-out infinite;
	}

	.half-tag.good {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.3);
		animation: half-good-hop 520ms ease;
	}

	.half-tag.wrong {
		border-color: #e4574f;
		background: #fff0ee;
		color: #b93a34;
		animation: half-shake 420ms ease;
	}

	.half-tag-hole {
		position: absolute;
		top: 0.22rem;
		left: 50%;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #fff9ec;
		border: 1px solid #c9a26f;
		transform: translateX(-50%);
		box-sizing: border-box;
	}

	.half-tag-num {
		margin-top: 0.16rem;
	}

	/* ── Sparks ───────────────────────────────────────────────────────────── */
	.pn-burst {
		position: absolute;
		inset: 0;
		z-index: 9;
		pointer-events: none;
	}

	.pn-spark {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 2px;
		background: linear-gradient(135deg, #ffe38a, #f5a623);
		box-shadow: 0 0 0.35rem rgba(245, 166, 35, 0.65);
		opacity: 0;
		animation: half-spark-burst 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	/* ── Picnic two-plate stage ───────────────────────────────────────────── */
	.pn-stage {
		position: relative;
		overflow: hidden;
		border-radius: 1.3rem;
		border: 2px solid #e9cfa6;
		box-sizing: border-box;
		width: 100%;
		min-height: 27.5rem;
		padding: 0.8rem 0.75rem 0.7rem;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 0.55rem;
		background: linear-gradient(180deg, #bfe6ff 0%, #e6f6ff 38%, #cfe9a8 38%, #a8d87c 100%);
	}

	.pn-sky {
		position: absolute;
		inset: 0 0 55% 0;
		background: linear-gradient(180deg, #a9dcff 0%, #e4f5ff 100%);
	}

	.pn-sun {
		position: absolute;
		top: 0.9rem;
		right: 1.3rem;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 38%, #fff3b0 0 30%, #ffd66e 55%, #f5a623 100%);
		box-shadow: 0 0 1.4rem rgba(255, 214, 110, 0.85);
		z-index: 1;
		pointer-events: none;
	}

	.pn-cloud {
		position: absolute;
		width: 4.6rem;
		height: 1.55rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow: 0 0.15rem 0.35rem rgba(120, 170, 200, 0.2);
		animation: half-cloud-drift 9s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.pn-cloud::before,
	.pn-cloud::after {
		content: '';
		position: absolute;
		background: #ffffff;
		border-radius: 50%;
	}

	.pn-cloud::before {
		left: 0.7rem;
		top: -0.62rem;
		width: 1.8rem;
		height: 1.8rem;
	}

	.pn-cloud::after {
		right: 0.75rem;
		top: -0.42rem;
		width: 1.35rem;
		height: 1.35rem;
	}

	.pn-cloud.c1 {
		left: 8%;
		top: 1.25rem;
	}

	.pn-cloud.c2 {
		right: 26%;
		top: 2.55rem;
		transform: scale(0.8);
		animation-delay: 1.6s;
	}

	.pn-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 1;
		pointer-events: none;
	}

	.pn-hill.back {
		left: -12%;
		right: 34%;
		bottom: 42%;
		height: 5.4rem;
		background: #9ed07a;
	}

	.pn-hill.front {
		right: -14%;
		left: 42%;
		bottom: 40%;
		height: 4.4rem;
		background: #8ac467;
	}

	.pn-meadow {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 46%;
		background: linear-gradient(180deg, #b6df8b 0%, #8cc766 100%);
		z-index: 1;
		pointer-events: none;
	}

	.pn-blanket {
		position: absolute;
		left: 3%;
		right: 3%;
		bottom: 3.3rem;
		height: 12.2rem;
		border-radius: 1.4rem;
		background-color: #e4574f;
		background-image:
			linear-gradient(90deg, rgba(255, 255, 255, 0.32) 50%, transparent 50%),
			linear-gradient(rgba(255, 255, 255, 0.32) 50%, transparent 50%);
		background-size: 2.4rem 2.4rem;
		border: 3px solid #c9433c;
		box-shadow: 0 0.45rem 0.8rem rgba(90, 45, 30, 0.2);
		transform: rotate(-1.2deg);
		z-index: 2;
		pointer-events: none;
	}

	.pn-hamper {
		position: absolute;
		left: 4.4rem;
		bottom: 16.4rem;
		width: 5.2rem;
		height: 4.4rem;
		z-index: 2;
		pointer-events: none;
		transform: scale(0.9);
		transform-origin: 50% 100%;
	}

	.pn-hamper-body {
		position: absolute;
		left: 0;
		bottom: 0;
		width: 4.6rem;
		height: 2.5rem;
		border-radius: 0.4rem 0.4rem 0.85rem 0.85rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(122, 82, 37, 0.34) 0 0.18rem,
				transparent 0.18rem 0.58rem
			),
			repeating-linear-gradient(
				0deg,
				rgba(122, 82, 37, 0.28) 0 0.18rem,
				transparent 0.18rem 0.58rem
			),
			linear-gradient(180deg, #e7c084, #c99355);
		border: 2px solid #9a6a3a;
		box-sizing: border-box;
	}

	.pn-hamper-lid {
		position: absolute;
		left: -0.15rem;
		bottom: 2.25rem;
		width: 4.9rem;
		height: 0.95rem;
		border-radius: 0.55rem;
		background: linear-gradient(180deg, #f0cf99, #d6a367);
		border: 2px solid #9a6a3a;
		box-sizing: border-box;
	}

	.pn-hamper-handle {
		position: absolute;
		left: 0.85rem;
		bottom: 2.8rem;
		width: 2.9rem;
		height: 1.7rem;
		border: 3px solid #9a6a3a;
		border-bottom-color: transparent;
		border-radius: 1.6rem 1.6rem 0 0;
		box-sizing: border-box;
	}

	.pn-flowers {
		position: absolute;
		inset: 0;
		z-index: 2;
		pointer-events: none;
	}

	.pn-flower {
		position: absolute;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd66e 0 32%, #fff 34% 60%, #f4a3a3 62% 100%);
		box-shadow: 0 0 0 0.16rem rgba(255, 255, 255, 0.35);
	}

	.pn-flower.f1 {
		left: 5%;
		bottom: 2.2rem;
	}

	.pn-flower.f2 {
		left: 13%;
		bottom: 1.2rem;
	}

	.pn-flower.f3 {
		right: 8%;
		bottom: 2.4rem;
	}

	.pn-flower.f4 {
		right: 18%;
		bottom: 1rem;
	}

	.pn-butterfly {
		position: absolute;
		width: 1.05rem;
		height: 1.05rem;
		z-index: 3;
		pointer-events: none;
		background:
			radial-gradient(ellipse at 26% 50%, #ffb3c8 0 48%, transparent 52%),
			radial-gradient(ellipse at 74% 50%, #b9a2ea 0 48%, transparent 52%);
		animation: half-flutter 4.6s ease-in-out infinite alternate;
	}

	.pn-butterfly.b1 {
		left: 30%;
		top: 5.2rem;
	}

	.pn-butterfly.b2 {
		right: 24%;
		top: 6.2rem;
		animation-delay: 1.2s;
	}

	.pn-note {
		position: absolute;
		top: 0.7rem;
		left: 50%;
		transform: translateX(-50%);
		z-index: 5;
		padding: 0.14rem 0.7rem;
		border-radius: 999px;
		background: rgba(255, 249, 236, 0.92);
		border: 1.5px solid #e8c98d;
		color: #8f5a1e;
		font-size: 0.74rem;
		font-weight: 800;
		white-space: nowrap;
		pointer-events: none;
	}

	.pn-play {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: minmax(0, 0.94fr) minmax(0, 1.24fr) minmax(0, 0.94fr);
		gap: 0.5rem;
		align-items: center;
		justify-items: center;
		width: 100%;
	}

	.pn-plate {
		position: relative;
		width: 100%;
		max-width: 10rem;
		min-width: 0;
		min-height: 8.8rem;
		padding: 0.8rem 0.4rem 1.35rem;
		box-sizing: border-box;
		border-radius: 50%;
		border: 4px solid #d9c3a2;
		background: radial-gradient(circle at 50% 42%, #fffdf7 0 56%, #f1e2c8 60% 100%);
		box-shadow:
			inset 0 0.2rem 0.4rem rgba(255, 255, 255, 0.8),
			0 0.35rem 0.6rem rgba(90, 55, 20, 0.2);
		display: grid;
		place-items: center;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.pn-plate::before {
		content: '';
		position: absolute;
		inset: 12% -4% -8% 8%;
		z-index: -1;
		border-radius: 0.7rem;
		background-color: #f4a3a3;
		background-image:
			linear-gradient(90deg, rgba(255, 255, 255, 0.55) 50%, transparent 50%),
			linear-gradient(rgba(255, 255, 255, 0.55) 50%, transparent 50%);
		background-size: 0.7rem 0.7rem;
		border: 2px solid #e08a8a;
		transform: rotate(-4deg);
	}

	.pn-plate.right::before {
		inset: 12% 8% -8% -4%;
		transform: rotate(4deg);
	}

	.pn-plate.good {
		border-color: #6fbf73;
		box-shadow:
			0 0 0 3px rgba(111, 191, 115, 0.32),
			0 0 1.2rem rgba(111, 191, 115, 0.55);
	}

	.pn-plate-fruits {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.08rem;
		place-items: center;
		justify-content: center;
		width: 100%;
		max-width: 6.3rem;
		min-height: 2.1rem;
	}

	.pn-mini {
		display: grid;
		place-items: center;
		width: clamp(1.35rem, 4.6vw, 1.72rem);
		aspect-ratio: 1;
		animation: half-mini-pop 420ms cubic-bezier(0.3, 1.3, 0.5, 1) both;
	}

	.pn-mini :global(svg),
	.pn-platter-fruit :global(svg),
	.pn-fly :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.pn-plate-label {
		position: absolute;
		bottom: 0.2rem;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.05rem 0.45rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.9);
		border: 1px solid #e3cfae;
		font-size: 0.58rem;
		font-weight: 800;
		letter-spacing: 0.03em;
		color: #8a6a44;
		white-space: nowrap;
		pointer-events: none;
	}

	.pn-platter {
		position: relative;
		width: 100%;
		max-width: 15.5rem;
		min-width: 0;
		min-height: 10.8rem;
		padding: 1rem 0.65rem 1.35rem;
		border-radius: 50% / 44%;
		border: 4px solid #b7854e;
		background: radial-gradient(ellipse at 50% 36%, #f8e2bd 0 54%, #e4bf8a 56% 100%);
		box-shadow:
			inset 0 0.35rem 0.6rem rgba(255, 255, 255, 0.4),
			0 0.55rem 0.85rem rgba(90, 55, 20, 0.28);
		color: var(--ink);
		font: inherit;
		cursor: pointer;
		display: grid;
		place-items: center;
		gap: 0.2rem;
		touch-action: manipulation;
		transition:
			transform 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			filter 160ms ease;
	}

	.pn-platter.look {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.28rem rgba(245, 166, 35, 0.38),
			0 0 1.1rem rgba(245, 166, 35, 0.55),
			inset 0 0.35rem 0.6rem rgba(255, 255, 255, 0.4),
			0 0.55rem 0.85rem rgba(90, 55, 20, 0.28);
		animation: hh-look-pulse 1.2s ease-in-out infinite;
	}

	.pn-platter:active:not(:disabled) {
		transform: scale(0.975);
	}

	.pn-platter:disabled {
		cursor: default;
	}

	.pn-platter-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.12rem;
		width: 100%;
		max-width: 9rem;
		min-height: 2.1rem;
	}

	.pn-platter-fruit {
		display: grid;
		place-items: center;
		width: clamp(1.3rem, 4.4vw, 1.95rem);
		aspect-ratio: 1;
		animation: half-mini-pop 380ms cubic-bezier(0.3, 1.3, 0.5, 1) both;
	}

	.pn-platter-label {
		position: absolute;
		bottom: 0.28rem;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.05rem 0.5rem;
		border-radius: 999px;
		background: rgba(255, 249, 236, 0.85);
		font-size: 0.6rem;
		font-weight: 800;
		color: #8a5a2a;
		white-space: nowrap;
		pointer-events: none;
	}

	.pn-fly {
		position: absolute;
		top: 44%;
		left: 50%;
		z-index: 7;
		width: 1.8rem;
		height: 1.8rem;
		margin: -0.9rem 0 0 -0.9rem;
		pointer-events: none;
	}

	.pn-fly.left {
		animation: half-flight-left 280ms ease-in both;
	}

	.pn-fly.right {
		animation: half-flight-right 280ms ease-in both;
	}

	@keyframes half-flight-left {
		from {
			opacity: 0.9;
			transform: translate(0, -0.6rem) scale(0.8) rotate(0deg);
		}
		to {
			opacity: 1;
			transform: translate(-7.2rem, 0.9rem) scale(1) rotate(-18deg);
		}
	}

	@keyframes half-flight-right {
		from {
			opacity: 0.9;
			transform: translate(0, -0.6rem) scale(0.8) rotate(0deg);
		}
		to {
			opacity: 1;
			transform: translate(7.2rem, 0.9rem) scale(1) rotate(18deg);
		}
	}

	@keyframes half-mini-pop {
		0% {
			opacity: 0;
			transform: scale(0.35);
		}
		70% {
			opacity: 1;
			transform: scale(1.1);
		}
		100% {
			opacity: 1;
			transform: scale(1);
		}
	}

	@keyframes half-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.6rem);
		}
	}

	@keyframes half-flutter {
		from {
			transform: translate(0, 0) rotate(-8deg);
		}
		to {
			transform: translate(0.7rem, -0.45rem) rotate(8deg);
		}
	}

	@keyframes half-good-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.55rem) scale(1.1);
		}
		70% {
			transform: translateY(0.08rem) scale(1.03);
		}
		100% {
			transform: translateY(0) scale(1);
		}
	}

	@keyframes half-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.28rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.26rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.18rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.12rem) rotate(1deg);
		}
	}

	@keyframes half-spark-burst {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.4) rotate(0deg);
		}
		22% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.1)
				rotate(var(--rot));
		}
	}

	@keyframes hh-look-pulse {
		0%,
		100% {
			filter: drop-shadow(0 0 0.12rem rgba(245, 166, 35, 0.35));
		}
		50% {
			filter: drop-shadow(0 0 0.5rem rgba(245, 166, 35, 0.85));
		}
	}

	@keyframes hh-hint-pulse {
		0%,
		100% {
			opacity: 0.78;
		}
		50% {
			opacity: 1;
		}
	}

	@media (max-width: 640px) {
		.hh-prompt {
			font-size: 1.6rem;
		}
		.hh-help-line {
			font-size: 0.8rem;
			padding: 0.3rem 0.65rem;
		}
		.hh-pip {
			width: 0.95rem;
			height: 0.95rem;
		}
		.half-tag {
			min-width: 2.85rem;
			min-height: 2.85rem;
			font-size: 1.5rem;
			padding: 0.2rem 0.5rem;
		}
		.half-tags {
			gap: 0.4rem;
			padding: 0.35rem 0.5rem;
		}
		.pn-stage {
			min-height: 25.5rem;
			padding: 0.55rem 0.45rem 0.55rem;
			gap: 0.45rem;
		}
		.pn-play {
			grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.2fr) minmax(0, 0.92fr);
			gap: 0.3rem;
		}
		.pn-plate {
			min-height: 7.6rem;
			padding: 0.55rem 0.2rem 1.2rem;
			border-width: 3px;
		}
		.pn-plate::before {
			inset: 12% -2% -6% 4%;
		}
		.pn-plate.right::before {
			inset: 12% 4% -6% -2%;
		}
		.pn-plate-fruits {
			max-width: 4.9rem;
			gap: 0.04rem;
		}
		.pn-mini {
			width: clamp(1.2rem, 6.4vw, 1.55rem);
		}
		.pn-plate-label {
			font-size: 0.5rem;
			padding: 0.03rem 0.32rem;
			bottom: 0.15rem;
		}
		.pn-platter {
			min-height: 8.9rem;
			padding: 0.65rem 0.3rem 1.2rem;
			border-width: 3px;
		}
		.pn-platter-fruits {
			max-width: 5.9rem;
			gap: 0.06rem;
		}
		.pn-platter-fruit {
			width: clamp(1.12rem, 6vw, 1.4rem);
		}
		.pn-platter-label {
			font-size: 0.5rem;
			padding: 0.03rem 0.34rem;
			bottom: 0.15rem;
		}
		.pn-blanket {
			bottom: 3.2rem;
			height: 11rem;
		}
		.pn-hamper {
			left: 1.2rem;
			bottom: 15.2rem;
			transform: scale(0.72);
			transform-origin: 50% 100%;
		}
		.pn-flowers {
			display: none;
		}
		.pn-fly {
			width: 1.35rem;
			height: 1.35rem;
			margin: -0.68rem 0 0 -0.68rem;
		}
		.pn-fly.left {
			animation-name: half-flight-left-m;
		}
		.pn-fly.right {
			animation-name: half-flight-right-m;
		}
		@keyframes half-flight-left-m {
			from {
				opacity: 0.9;
				transform: translate(0, -0.5rem) scale(0.8) rotate(0deg);
			}
			to {
				opacity: 1;
				transform: translate(-5.4rem, 0.75rem) scale(1) rotate(-18deg);
			}
		}
		@keyframes half-flight-right-m {
			from {
				opacity: 0.9;
				transform: translate(0, -0.5rem) scale(0.8) rotate(0deg);
			}
			to {
				opacity: 1;
				transform: translate(5.4rem, 0.75rem) scale(1) rotate(18deg);
			}
		}
		.pn-sun {
			width: 2.4rem;
			height: 2.4rem;
			right: 0.85rem;
			top: 0.7rem;
		}
		.pn-note {
			top: 0.45rem;
			font-size: 0.66rem;
		}
		.pn-cloud.c1 {
			left: 4%;
			top: 1rem;
			transform: scale(0.8);
		}
		.pn-cloud.c2 {
			right: 22%;
			top: 2.1rem;
			transform: scale(0.62);
		}
		.hh-win-art {
			width: 10rem;
		}
		.hh-win-cue {
			width: 4rem;
			height: 4rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.pn-stage :where(*),
		.pn-stage :where(*)::before,
		.pn-stage :where(*)::after,
		.hh-pip,
		.hh-win-art,
		.hh-win-cue :global(svg) {
			animation: none !important;
			transition: none !important;
		}
		.pn-burst,
		.pn-fly {
			display: none !important;
		}
		.pn-platter:active:not(:disabled) {
			transform: none;
		}
	}
</style>
