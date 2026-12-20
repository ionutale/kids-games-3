<script lang="ts">
	/**
	 * Rhyming pair — Rhyme bookshelf.
	 * A cozy reading room: window, bookcase, potted plant, rug and a bunny
	 * librarian beside an open book on an easel. The prompt word and its bank
	 * emoji picture sit on the open book; the options are colourful book spines
	 * on a wooden shelf. Tapping the right spine slides it into the book, greens
	 * the shared rhyme ending, bursts six honey sparks and hops the bunny during
	 * a 1040 ms hold while the honey pip waits empty; a wrong spine wobbles
	 * coral for a 900 ms lock (no fail state, misses counted). Finishing all
	 * three rounds clears the level and saves progress. Shared art only:
	 * bank emoji, BunnyFace (happy) and FruitArt (apple + watermelon win frame).
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_RHYME_LEVEL,
		RHYME_ROUNDS,
		getRhymeLevel,
		pickRounds,
		type RhymeLocale,
		type RhymeRound,
		type RhymeWord
	} from '#lib/rhyme.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SLIDE_MS = 780;
	const TONES = 4;
	const SPARKS = [
		{ x: '-2rem', y: '-1.55rem', r: '-28deg', d: 0 },
		{ x: '1.85rem', y: '-1.7rem', r: '22deg', d: 40 },
		{ x: '-1.95rem', y: '1.2rem', r: '16deg', d: 80 },
		{ x: '2.05rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.2rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2rem', r: '-12deg', d: 55 }
	] as const;

	interface Ghost {
		id: number;
		left: number;
		top: number;
		dx: number;
		dy: number;
		picture: string;
	}

	/** Length of the shared ending (longest common suffix, at least one letter). */
	function rhymeEndingLength(a: string, b: string): number {
		if (!a || !b) return 0;
		const x = a.toLocaleLowerCase();
		const y = b.toLocaleLowerCase();
		let n = 0;
		while (n < x.length && n < y.length && x[x.length - 1 - n] === y[y.length - 1 - n]) n += 1;
		return Math.max(1, Math.min(n, Math.min(a.length, b.length)));
	}

	/** Splits a word into the part before the shared rhyme ending and the ending. */
	function splitWordEnding(word: string, other: string): { head: string; tail: string } {
		const len = rhymeEndingLength(word, other);
		if (len <= 0) return { head: word, tail: '' };
		return { head: word.slice(0, word.length - len), tail: word.slice(word.length - len) };
	}

	let rounds = $state<RhymeRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: RHYME_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let rightWord = $state<string | null>(null);
	let wrongWord = $state<string | null>(null);
	let ghost = $state<Ghost | null>(null);
	let ghostSeq = 0;
	let reducedMotion = $state(false);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let syncedLocale = $state('');
	let alive = true;
	let stageEl = $state<HTMLDivElement | undefined>();

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let slideTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getRhymeLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const good = $derived(feedback === 'correct');
	const wrong = $derived(feedback === 'wrong');
	const busy = $derived(feedback !== null);
	const filled = $derived(feedback === 'correct');
	const hintsVisible = $derived(
		stage >= 1 && !won && feedback === null && current !== null && rounds !== null
	);
	const helperText = $derived(good ? m.correctTap() : wrong ? m.tryAgain() : m.rhyme_shelf_hint());
	const bookParts = $derived(
		current ? splitWordEnding(current.prompt.word, current.answer.word) : { head: '', tail: '' }
	);
	const ribbonText = $derived(
		current && rightWord ? splitWordEnding(rightWord, current.prompt.word).tail : ''
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/rhyme', { locale }));
	const nextHref = $derived(localizeHref(`/play/rhyme/${levelNumber + 1}`, { locale }));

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
	function clearSlideTimer(): void {
		if (slideTimer) {
			clearTimeout(slideTimer);
			slideTimer = null;
		}
	}
	function clearRoundTimers(): void {
		clearWrongTimer();
		clearHoldTimer();
		clearSlideTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}
	function resetMarks(): void {
		feedback = null;
		rightWord = null;
		wrongWord = null;
		ghost = null;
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
		rounds = pickRounds(locale as RhymeLocale, config);
		roundIndex = 0;
		pips = Array.from({ length: RHYME_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: RHYME_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		reducedMotion =
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const cleared = loadProgress(localStorage).rhyme.cleared;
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

	function launchGhost(word: RhymeWord): void {
		if (reducedMotion || !stageEl) return;
		const sr = stageEl.getBoundingClientRect();
		const from = stageEl.querySelector<HTMLElement>(
			`.rh-option[data-option="${CSS.escape(word.word)}"] .rb-spine`
		);
		const book = stageEl.querySelector<HTMLElement>('.rb-book');
		if (!from || !book || sr.width < 2) return;
		const fr = from.getBoundingClientRect();
		const br = book.getBoundingClientRect();
		const left = fr.left + fr.width / 2 - sr.left;
		const top = fr.top + fr.height / 2 - sr.top;
		ghost = {
			id: ++ghostSeq,
			left,
			top,
			dx: br.left + br.width / 2 - sr.left - left,
			dy: br.top + br.height / 2 - sr.top - top,
			picture: word.picture
		};
		clearSlideTimer();
		slideTimer = setTimeout(() => {
			slideTimer = null;
			if (alive) ghost = null;
		}, SLIDE_MS);
	}

	function answer(option: RhymeWord): void {
		if (won || rounds === null || current === null || busy) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (option.word === current.answer.word) {
			wrongWord = null;
			rightWord = option.word;
			feedback = 'correct';
			playSfx('correct');
			launchGhost(option);
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAtAnswer ? true : done));
				ghost = null;
				if (roundAtAnswer + 1 >= snapshot.length) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'rhyme', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex += 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			misses += 1;
			wrongWord = option.word;
			feedback = 'wrong';
			playSfx('wrong');
			clearWrongTimer();
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongWord = null;
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.rhyme_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="rb-prompt">…</p>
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
				{#key roundIndex}
					<div class="rb-wrap">
						<p class="rb-prompt">{m.rhyme_prompt()}</p>
						<p class="rb-helper helper-pill" class:good class:retry={wrong}>
							{helperText}
						</p>
						<div class="rb-pips" aria-hidden="true">
							{#each pips as done, index (index)}
								<span class="rb-pip" class:full={done}></span>
							{/each}
						</div>

						<div
							class="rb-stage"
							bind:this={stageEl}
							data-phase="answer"
							data-board={roundIndex + 1}
							data-prompt={current.prompt.word}
							data-answer={current.answer.word}
							data-feedback={feedback ?? ''}
							data-filled={filled ? 'true' : 'false'}
						>
							<div class="rb-scene">
								<span class="rb-window" aria-hidden="true">
									<i class="rb-window-bar v"></i>
									<i class="rb-window-bar h"></i>
									<i class="rb-window-sill"></i>
								</span>
								<span class="rb-bookcase" aria-hidden="true">
									<i class="rb-case-row"><b></b><b></b><b></b><b></b><b></b><b></b></i>
									<i class="rb-case-row"><b></b><b></b><b></b><b></b><b></b><b></b></i>
									<i class="rb-case-row"><b></b><b></b><b></b><b></b><b></b><b></b></i>
								</span>
								<span class="rb-plant" aria-hidden="true">
									<i class="rb-leaf l1"></i><i class="rb-leaf l2"></i><i class="rb-leaf l3"></i>
									<i class="rb-pot"></i>
								</span>
								<span class="rb-rug" aria-hidden="true"></span>
								<div class="rb-top">
									<div class="rb-bunny" class:hop={good} class:oops={wrong} aria-hidden="true">
										<BunnyFace emotion="happy" />
									</div>
									<div class="rb-easel">
										<div class="rb-book" class:good data-filled={filled ? 'true' : 'false'}>
											<span class="rb-page left" aria-hidden="true">
												<span class="rb-book-pic">{current.prompt.picture}</span>
											</span>
											<span class="rb-spine-mid" aria-hidden="true"></span>
											<span class="rb-page right">
												<span class="rb-book-word" class:glow={good} aria-hidden="true">
													<span>{bookParts.head}</span><span class="rb-end rb-book-end">
														{bookParts.tail}
													</span>
												</span>
												<span class="sr-only">{current.prompt.word}</span>
												{#if good}
													<span class="rb-ribbon" aria-hidden="true">
														<i>{ribbonText}</i>
													</span>
												{/if}
											</span>
										</div>
										<span class="rb-easel-stand" aria-hidden="true"></span>
									</div>
									<span class="rb-lamp" aria-hidden="true"><i class="rb-lamp-glow"></i></span>
								</div>
								<div class="rb-shelf-row">
									<div
										class="rb-spines"
										style={`--cols:${current.options.length}`}
										role="group"
										aria-label={m.rhyme_prompt()}
									>
										{#each current.options as option, index (option.word)}
											{@const isGood = good && rightWord === option.word}
											{@const isWrong = wrong && wrongWord === option.word}
											{@const isHint =
												stage === 2 && feedback === null && option.word === current.answer.word}
											<button
												class="rh-option rb-option"
												class:good={isGood}
												class:wrong={isWrong}
												class:hint={isHint}
												data-tone={index % TONES}
												data-option={option.word}
												type="button"
												disabled={busy}
												aria-label={option.word}
												onclick={() => answer(option)}
											>
												<span class="rb-spine">
													<i class="rb-spine-band top" aria-hidden="true"></i>
													<i class="rb-spine-band bottom" aria-hidden="true"></i>
													<span class="rb-spine-pic" aria-hidden="true">{option.picture}</span>
													{#if isGood}
														{@const parts = splitWordEnding(option.word, current.prompt.word)}
														<span class="rb-spine-word">
															<span>{parts.head}</span><span class="rb-end">{parts.tail}</span>
														</span>
													{:else}
														<span class="rb-spine-word">{option.word}</span>
													{/if}
													{#if isGood}
														<span class="rb-burst" aria-hidden="true">
															{#each SPARKS as spark, si (si)}
																<i
																	class="rb-spark"
																	style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
																>
																	★
																</i>
															{/each}
														</span>
													{/if}
												</span>
											</button>
										{/each}
									</div>
									<span class="rb-shelf-plank" aria-hidden="true"></span>
								</div>
							</div>
							{#if ghost}
								{@const g = ghost}
								{#key g.id}
									<span
										class="rb-ghost"
										style={`left:${g.left}px; top:${g.top}px; --dx:${g.dx}px; --dy:${g.dy}px;`}
										aria-hidden="true"
									>
										<span>{g.picture}</span>
									</span>
								{/key}
							{/if}
						</div>

						<p
							class="feedback rb-feedback"
							class:good
							class:retry={wrong}
							data-feedback={feedback ?? ''}
							aria-live="polite"
						>
							{#if good}{m.correctTap()}{:else if wrong}{m.tryAgain()}{/if}
						</p>

						{#if hintsVisible}
							<div class="hint-box rb-hint">
								{#if stage === 1}
									{m.rhyme_shelf_help()}
								{:else}
									{m.shapes_hint_this()}
								{/if}
							</div>
						{/if}
					</div>
				{/key}
			{:else}
				<p class="rb-prompt">…</p>
			{/if}
		{:else}
			<div
				class="rb-stage rb-stage-win"
				data-phase="done"
				data-board={RHYME_ROUNDS}
				data-prompt={current?.prompt.word ?? ''}
				data-answer={current?.answer.word ?? ''}
				data-feedback=""
				data-filled="true"
			>
				{#if !reducedMotion}
					<Confetti />
				{/if}
				<div class="win">
					<div class="rb-win-art" aria-hidden="true">
						<span class="rb-win-cue"><FruitArt fruit="apple" /></span>
						<span class="rb-win-cue"><FruitArt fruit="watermelon" /></span>
					</div>
					<h2>{m.levelComplete()}</h2>
					<p class="cheer">{m.cheer()}</p>
					<div class="rb-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					{#if levelNumber >= MAX_RHYME_LEVEL}
						<p>{m.finishGame()}</p>
					{/if}
					<div class="actions">
						{#if levelNumber < MAX_RHYME_LEVEL}
							<a class="btn" href={nextHref}>{m.nextLevel()}</a>
						{/if}
						<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
						<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
					</div>
				</div>
			</div>
		{/if}
	</div>
{/if}

<style>
	/* ── Play shell ───────────────────────────────────────────────────────── */
	.rb-wrap {
		max-width: 36rem;
		margin: 0.25rem auto 0;
	}

	.rb-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: clamp(1.55rem, 5vw, 1.9rem);
		font-weight: 800;
		line-height: 1.2;
	}

	.helper-pill {
		margin: 0.45rem auto 0.35rem;
		max-width: 32rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.32rem 0.85rem;
		border-radius: 999px;
		transition:
			background 180ms ease,
			color 180ms ease;
	}

	.rb-helper {
		background: #fff7e6;
		color: #7a4a12;
	}

	.rb-helper.good {
		background: #eef9ea;
		color: #2d6b32;
	}

	.rb-helper.retry {
		background: #fdeceb;
		color: #b93a34;
	}

	.rb-pips {
		display: flex;
		justify-content: center;
		gap: 0.55rem;
		margin: 0.35rem 0 0.65rem;
	}

	.rb-pip {
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		background: #fffaf0;
		border: 2px solid #e2c69b;
		transition:
			background 200ms ease,
			border-color 200ms ease,
			box-shadow 200ms ease;
	}

	.rb-pip.full {
		background: #f5a623;
		border-color: #e08e0b;
		box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.25);
	}

	.rb-feedback {
		min-height: 1.9rem;
		margin: 0.5rem 0 0.1rem;
		text-align: center;
		font-size: 1.4rem;
		font-weight: 800;
		color: transparent;
	}

	.rb-feedback.good {
		color: #3f8f42;
	}

	.rb-feedback.retry {
		color: #d9534f;
	}

	.rb-hint {
		margin-top: 0.85rem;
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.rb-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: linear-gradient(135deg, #fff4dc, #eef9f0);
		border: 2px dashed #3f8f62;
		box-shadow:
			0 0.28rem 0 #3f8f62,
			0 0.5rem 0.7rem rgba(50, 110, 70, 0.2);
	}

	.rb-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.rb-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.rb-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.rb-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.rb-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Rhyme bookshelf scene ────────────────────────────────────────────── */
	.rb-stage {
		position: relative;
	}

	.rb-scene {
		position: relative;
		overflow: hidden;
		border-radius: 1.25rem;
		border: 3px solid #c99a6b;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.13) 0 2px, transparent 2px 46px),
			linear-gradient(180deg, #f9ead0 0%, #f3dcb8 58%, #e7c79b 100%);
		padding: 1rem 0.9rem 1.1rem;
		isolation: isolate;
	}

	.rb-window {
		position: absolute;
		top: 1rem;
		right: 1.1rem;
		width: 6.2rem;
		height: 7.4rem;
		z-index: 0;
		border-radius: 0.8rem 0.8rem 0.4rem 0.4rem;
		border: 5px solid #b07a4a;
		background: linear-gradient(#9ed7ff 0%, #cdeeff 55%, #9fd37a 56%, #7fc257 100%);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.4),
			0 0.35rem 0.7rem rgba(90, 55, 25, 0.2);
		pointer-events: none;
	}

	.rb-window-bar.v {
		position: absolute;
		left: 50%;
		top: 0;
		bottom: 0;
		width: 4px;
		transform: translateX(-50%);
		background: #b07a4a;
	}

	.rb-window-bar.h {
		position: absolute;
		top: 50%;
		left: 0;
		right: 0;
		height: 4px;
		transform: translateY(-50%);
		background: #b07a4a;
	}

	.rb-window-sill {
		position: absolute;
		left: -0.6rem;
		right: -0.6rem;
		bottom: -0.55rem;
		height: 0.65rem;
		border-radius: 0.35rem;
		background: linear-gradient(#d29a5a, #b07a4a);
		box-shadow: 0 2px 0 #946236;
	}

	.rb-bookcase {
		position: absolute;
		top: 0.9rem;
		left: 0.9rem;
		width: 8.4rem;
		height: 12.6rem;
		z-index: 0;
		padding: 0.5rem;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 0.35rem;
		border-radius: 0.6rem;
		border: 3px solid #8a5a2e;
		background: linear-gradient(#b07a4a, #9b6532);
		box-shadow: 0 0.35rem 0.7rem rgba(70, 40, 15, 0.22);
		pointer-events: none;
	}

	.rb-case-row {
		display: flex;
		align-items: flex-end;
		gap: 0.18rem;
		height: 3.2rem;
		padding: 0 0.25rem 0.2rem;
		border-bottom: 0.38rem solid #7a4c24;
		border-radius: 0.15rem;
		background: rgba(60, 30, 10, 0.18);
	}

	.rb-case-row b {
		display: block;
		flex: 1;
		height: 2.4rem;
		border-radius: 0.18rem 0.18rem 0 0;
		background: #e4574f;
	}

	.rb-case-row b:nth-child(2n) {
		height: 2.05rem;
		background: #5aa9e6;
	}

	.rb-case-row b:nth-child(3n) {
		height: 2.55rem;
		background: #f5a623;
	}

	.rb-case-row b:nth-child(4n) {
		height: 2.15rem;
		background: #6aa84f;
	}

	.rb-case-row b:nth-child(5n) {
		height: 2.35rem;
		background: #9b7ed9;
	}

	.rb-case-row b:nth-child(6n) {
		height: 2rem;
		background: #f48fb1;
	}

	.rb-plant {
		position: absolute;
		right: 1.2rem;
		bottom: 9.6rem;
		width: 4.2rem;
		height: 6rem;
		z-index: 1;
		pointer-events: none;
	}

	.rb-leaf {
		position: absolute;
		bottom: 1.8rem;
		left: 50%;
		width: 1.25rem;
		height: 3rem;
		border-radius: 999px 999px 999px 999px / 70% 70% 30% 30%;
		border: 2px solid #3e8132;
		background: linear-gradient(#76bd50, #4f9a3e);
		transform-origin: bottom center;
		animation: rb-sway 3.4s ease-in-out infinite;
	}

	.rb-leaf.l1 {
		transform: translateX(-50%) rotate(-32deg);
	}

	.rb-leaf.l2 {
		height: 3.7rem;
		background: linear-gradient(#86c95d, #5da85f);
		transform: translateX(-50%) rotate(2deg);
		animation-delay: -1.1s;
	}

	.rb-leaf.l3 {
		transform: translateX(-50%) rotate(34deg);
		animation-delay: -2.1s;
	}

	.rb-pot {
		position: absolute;
		bottom: 0;
		left: 50%;
		width: 2.7rem;
		height: 2rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.9rem 0.9rem;
		border: 2px solid #9c4835;
		background: linear-gradient(#d97a5f, #b85a44);
		box-shadow: inset 0 4px 0 rgba(255, 255, 255, 0.15);
	}

	.rb-rug {
		position: absolute;
		left: 8%;
		right: 8%;
		bottom: 0.5rem;
		height: 3.6rem;
		z-index: 0;
		border-radius: 50%;
		border: 3px solid #9b5b45;
		background: repeating-radial-gradient(
			ellipse at 50% 50%,
			#e79b6f 0 12px,
			#f3c69f 12px 24px,
			#b96e58 24px 34px
		);
		opacity: 0.85;
		pointer-events: none;
	}

	.rb-top {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: start;
		gap: 0.4rem;
		padding-top: 1rem;
	}

	.rb-bunny {
		position: relative;
		justify-self: center;
		width: 5.2rem;
		margin-top: 6rem;
	}

	.rb-bunny :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}

	.rb-bunny.hop {
		animation: rb-hop 0.72s ease;
	}

	.rb-bunny.oops {
		animation: rb-shake 0.45s ease;
	}

	.rb-bunny.oops :global(svg) {
		rotate: -7deg;
	}

	.rb-easel {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-self: center;
	}

	.rb-book {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr) 0.16rem minmax(0, 1fr);
		width: 19rem;
		max-width: 100%;
		min-height: 9.2rem;
		padding: 0.55rem 0.65rem;
		border-radius: 0.9rem;
		border: 5px solid #9b6532;
		background: linear-gradient(#f9e7c8, #f1d8ae);
		box-shadow:
			0 0.5rem 0 #7a4c24,
			0 0.9rem 1.4rem rgba(70, 40, 15, 0.25);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease,
			background 200ms ease;
	}

	.rb-book.good {
		border-color: #5fae62;
		background: linear-gradient(#f6fdf1, #e3f4d8);
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.45),
			0 0 1.7rem rgba(95, 174, 98, 0.6),
			0 0.5rem 0 #3f8f42;
		animation: rb-glow 1.1s ease-in-out infinite;
	}

	.rb-page {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.15rem;
		min-width: 0;
		padding: 0.25rem;
		background: rgba(255, 253, 247, 0.55);
	}

	.rb-page.left {
		border-radius: 0.5rem 0 0 0.5rem;
	}

	.rb-page.right {
		position: relative;
		border-radius: 0 0.5rem 0.5rem 0;
	}

	.rb-spine-mid {
		border-radius: 999px;
		background: linear-gradient(
			90deg,
			rgba(120, 80, 40, 0.28),
			rgba(255, 255, 255, 0.5),
			rgba(120, 80, 40, 0.28)
		);
	}

	.rb-book-pic {
		font-size: 3.1rem;
		line-height: 1;
		filter: drop-shadow(0 2px 1px rgba(60, 35, 10, 0.16));
	}

	.rb-book-word {
		font-size: 1.8rem;
		font-weight: 800;
		line-height: 1.08;
		color: #4a342e;
		text-align: center;
		max-width: 100%;
		overflow-wrap: anywhere;
	}

	.rb-book-end {
		transition:
			background 180ms ease,
			color 180ms ease,
			box-shadow 180ms ease;
	}

	.rb-book.good .rb-book-end {
		background: #b7e6a8;
		color: #1f5a24;
		box-shadow: 0 0 0 2px rgba(95, 174, 98, 0.4);
	}

	.rb-ribbon {
		position: absolute;
		top: -0.45rem;
		right: 0.35rem;
		width: 2.15rem;
		padding: 0.2rem 0 0.6rem;
		background: linear-gradient(#f5a623, #e08e0b);
		border-radius: 0.25rem 0.25rem 0.35rem 0.35rem;
		box-shadow: 0 0.25rem 0.5rem rgba(90, 50, 10, 0.25);
		clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%);
		animation: rb-pulse-soft 1s ease-in-out infinite;
	}

	.rb-ribbon i {
		display: block;
		margin: 0 0.25rem;
		padding: 0.1rem 0;
		border-radius: 0.25rem;
		background: #b7e6a8;
		color: #1f5a24;
		font-style: normal;
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1.1;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.rb-easel-stand {
		position: relative;
		display: block;
		width: 7rem;
		height: 1.8rem;
	}

	.rb-easel-stand::before,
	.rb-easel-stand::after {
		content: '';
		position: absolute;
		top: 0;
		left: 50%;
		width: 0.5rem;
		height: 1.9rem;
		border-radius: 999px;
		background: #9b6532;
		transform-origin: top center;
	}

	.rb-easel-stand::before {
		transform: translateX(-50%) rotate(13deg);
	}

	.rb-easel-stand::after {
		transform: translateX(-50%) rotate(-13deg);
		background: #8a5a2e;
	}

	.rb-lamp {
		position: relative;
		justify-self: center;
		width: 3rem;
		height: 4rem;
		margin-top: 2.6rem;
	}

	.rb-lamp::before {
		content: '';
		position: absolute;
		top: 0;
		left: 50%;
		width: 2.6rem;
		height: 1.7rem;
		transform: translateX(-50%);
		border-radius: 0.3rem;
		background: linear-gradient(#f7c66f, #f5a623);
		clip-path: polygon(25% 0, 75% 0, 100% 100%, 0 100%);
	}

	.rb-lamp::after {
		content: '';
		position: absolute;
		bottom: 0;
		left: 50%;
		width: 0.32rem;
		height: 2.3rem;
		transform: translateX(-50%);
		background: #9b6532;
		border-radius: 999px;
	}

	.rb-lamp-glow {
		position: absolute;
		top: 0.4rem;
		left: 50%;
		z-index: -1;
		width: 4.4rem;
		height: 4.4rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 224, 138, 0.78), rgba(255, 224, 138, 0) 70%);
		animation: rb-lamp 3.4s ease-in-out infinite;
	}

	.rb-shelf-row {
		position: relative;
		z-index: 2;
		margin-top: 2.1rem;
		padding-bottom: 1.1rem;
	}

	.rb-spines {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 0.85rem;
		align-items: end;
		width: 100%;
		max-width: 33rem;
		margin: 0 auto;
		padding: 0 0.6rem;
	}

	.rh-option,
	.rb-option {
		appearance: none;
		display: block;
		background: none;
		border: none;
		padding: 0;
		margin: 0;
		font: inherit;
		color: inherit;
		cursor: pointer;
		text-align: center;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		min-height: 8.6rem;
	}

	.rh-option:disabled {
		cursor: default;
	}

	.rb-spine {
		--c1: #24807d;
		--c2: #1b6361;
		--c3: #144b49;
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.25rem;
		width: 100%;
		min-height: 8.6rem;
		padding: 0.9rem 0.4rem 0.95rem;
		border-radius: 0.7rem 0.7rem 0.45rem 0.45rem;
		border: 2.5px solid var(--c3);
		background: linear-gradient(90deg, var(--c2) 0, var(--c1) 18%, var(--c1) 82%, var(--c2) 100%);
		box-shadow:
			inset 0 0.25rem 0 rgba(255, 255, 255, 0.25),
			inset 0 -0.3rem 0 rgba(0, 0, 0, 0.12),
			0 0.4rem 0 var(--c3),
			0 0.65rem 0.9rem rgba(60, 35, 15, 0.22);
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.rb-option[data-tone='1'] .rb-spine {
		--c1: #c07a16;
		--c2: #9c6110;
		--c3: #7a4b0c;
	}

	.rb-option[data-tone='2'] .rb-spine {
		--c1: #6e57b0;
		--c2: #574390;
		--c3: #423275;
	}

	.rb-option[data-tone='3'] .rb-spine {
		--c1: #c94f48;
		--c2: #a53b35;
		--c3: #822c27;
	}

	.rb-option:hover:not(:disabled) .rb-spine {
		transform: translateY(-3px) rotate(-1deg);
	}

	.rb-spine-band {
		position: absolute;
		left: 0;
		right: 0;
		height: 0.42rem;
		background: rgba(255, 240, 200, 0.55);
		box-shadow: 0 2px 0 rgba(0, 0, 0, 0.12);
	}

	.rb-spine-band.top {
		top: 1.05rem;
	}

	.rb-spine-band.bottom {
		bottom: 1.05rem;
	}

	.rb-spine-pic {
		position: relative;
		font-size: 2.3rem;
		line-height: 1;
		filter: drop-shadow(0 2px 1px rgba(0, 0, 0, 0.2));
	}

	.rb-spine-word {
		position: relative;
		font-size: clamp(0.98rem, 1.4vw, 1.2rem);
		font-weight: 800;
		line-height: 1.12;
		color: #fffdf7;
		text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
		max-width: 100%;
		overflow-wrap: anywhere;
		word-break: break-word;
	}

	.rb-option.hint .rb-spine {
		border-color: #ffd66e;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.55),
			0 0 1.4rem rgba(245, 166, 35, 0.75),
			inset 0 0.25rem 0 rgba(255, 255, 255, 0.25),
			0 0.4rem 0 var(--c3);
		animation: rb-pulse-soft 1s ease-in-out infinite;
	}

	.rb-option.good .rb-spine {
		border-color: #f5a623;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.55),
			0 0 1.6rem rgba(95, 174, 98, 0.65),
			inset 0 0.25rem 0 rgba(255, 255, 255, 0.25),
			0 0.4rem 0 #3f8f42;
		transform: translateY(-7px) scale(1.04);
		animation: rb-glow 1.1s ease-in-out infinite;
	}

	.rb-end {
		border-radius: 0.3rem;
		padding: 0 0.1rem;
	}

	.rb-option.good .rb-end {
		background: #b7e6a8;
		color: #1f5a24;
		text-shadow: none;
		box-shadow: 0 0 0 2px rgba(255, 253, 247, 0.55);
	}

	.rb-option.wrong .rb-spine {
		border-color: #e4574f;
		background: linear-gradient(90deg, #e88a83 0, #f2a29c 18%, #f2a29c 82%, #e88a83 100%);
		box-shadow:
			0 0 0 4px rgba(228, 87, 79, 0.3),
			0 0.4rem 0 #b93a34;
		animation: rb-wobble 0.45s ease;
	}

	.rb-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 4;
	}

	.rb-spark {
		position: absolute;
		left: 0;
		top: 0;
		font-style: normal;
		font-size: 1.15rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 0 4px rgba(255, 255, 255, 0.95);
		opacity: 0;
		animation: rb-spark 0.85s ease-out forwards;
		animation-delay: var(--delay);
	}

	.rb-shelf-plank {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 1;
		height: 1.2rem;
		border-radius: 0.5rem;
		background: linear-gradient(#b07a4a, #8a5a2e);
		box-shadow:
			0 0.35rem 0 #6f4520,
			0 0.6rem 0.9rem rgba(60, 35, 15, 0.25);
	}

	.rb-ghost {
		position: absolute;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 2.8rem;
		height: 3.4rem;
		border-radius: 0.5rem;
		border: 2px solid #7a4b0c;
		background: linear-gradient(90deg, #9c6110, #f0b33c 22%, #f0b33c 78%, #9c6110);
		box-shadow: 0 0.4rem 0.8rem rgba(60, 35, 15, 0.3);
		font-size: 1.5rem;
		line-height: 1;
		pointer-events: none;
		transform: translate(-50%, -50%);
		animation: rb-slide 0.7s cubic-bezier(0.3, 0.7, 0.3, 1) forwards;
	}

	@keyframes rb-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.75rem) scale(1.06) rotate(-4deg);
		}
		65% {
			transform: translateY(-0.25rem) scale(1.02) rotate(3deg);
		}
	}

	@keyframes rb-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		25% {
			transform: translateX(-0.28rem) rotate(-4deg);
		}
		55% {
			transform: translateX(0.25rem) rotate(4deg);
		}
		80% {
			transform: translateX(-0.14rem) rotate(-2deg);
		}
	}

	@keyframes rb-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.42rem) rotate(-2.5deg);
		}
		45% {
			transform: translateX(0.36rem) rotate(2.5deg);
		}
		70% {
			transform: translateX(-0.24rem) rotate(-1.5deg);
		}
		88% {
			transform: translateX(0.14rem) rotate(1deg);
		}
	}

	@keyframes rb-glow {
		0%,
		100% {
			filter: brightness(1);
		}
		50% {
			filter: brightness(1.06);
		}
	}

	@keyframes rb-spark {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.4) rotate(0deg);
		}
		15% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(1.25) rotate(var(--rot));
		}
	}

	@keyframes rb-pulse-soft {
		0%,
		100% {
			scale: 1;
		}
		50% {
			scale: 1.03;
		}
	}

	@keyframes rb-sway {
		0%,
		100% {
			transform: translateX(-50%) rotate(-4deg);
		}
		50% {
			transform: translateX(-50%) rotate(4deg);
		}
	}

	@keyframes rb-lamp {
		0%,
		100% {
			opacity: 0.65;
			scale: 0.94;
		}
		50% {
			opacity: 1;
			scale: 1.06;
		}
	}

	@keyframes rb-slide {
		0% {
			transform: translate(-50%, -50%) scale(1) rotate(0deg);
			opacity: 1;
		}
		72% {
			opacity: 1;
		}
		100% {
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.45)
				rotate(-10deg);
			opacity: 0;
		}
	}

	@media (max-width: 640px) {
		.rb-prompt {
			font-size: 1.45rem;
		}

		.helper-pill {
			font-size: 0.82rem;
		}

		.rb-scene {
			padding: 0.75rem 0.5rem 0.95rem;
			border-radius: 1rem;
		}

		.rb-window {
			top: 0.65rem;
			right: 0.65rem;
			width: 4rem;
			height: 4.9rem;
			border-width: 4px;
		}

		.rb-bookcase {
			top: 0.65rem;
			left: 0.65rem;
			width: 5.1rem;
			height: 8rem;
			padding: 0.32rem;
			border-width: 2px;
		}

		.rb-case-row {
			height: 2rem;
			padding: 0 0.18rem 0.12rem;
			border-bottom-width: 0.26rem;
		}

		.rb-case-row b {
			height: 1.5rem;
		}

		.rb-case-row b:nth-child(2n) {
			height: 1.25rem;
		}

		.rb-case-row b:nth-child(3n) {
			height: 1.6rem;
		}

		.rb-case-row b:nth-child(4n) {
			height: 1.35rem;
		}

		.rb-case-row b:nth-child(5n) {
			height: 1.5rem;
		}

		.rb-case-row b:nth-child(6n) {
			height: 1.25rem;
		}

		.rb-top {
			grid-template-columns: 3rem minmax(0, 1fr);
			gap: 0.25rem;
			padding-top: 0.8rem;
		}

		.rb-bunny {
			width: 3.6rem;
			margin-top: 4.6rem;
		}

		.rb-easel {
			width: 100%;
			justify-self: stretch;
		}

		.rb-book {
			width: 100%;
			min-height: 7.4rem;
			padding: 0.4rem 0.45rem;
			border-width: 4px;
			border-radius: 0.75rem;
		}

		.rb-book-pic {
			font-size: 2.25rem;
		}

		.rb-book-word {
			font-size: 1.4rem;
		}

		.rb-ribbon {
			width: 1.8rem;
			right: 0.2rem;
			top: -0.4rem;
		}

		.rb-ribbon i {
			font-size: 0.72rem;
		}

		.rb-easel-stand {
			height: 1.5rem;
		}

		.rb-easel-stand::before,
		.rb-easel-stand::after {
			height: 1.6rem;
			width: 0.42rem;
		}

		.rb-lamp {
			display: none;
		}

		.rb-plant {
			right: 0.35rem;
			bottom: 8.3rem;
			scale: 0.78;
			transform-origin: bottom right;
		}

		.rb-shelf-row {
			margin-top: 1.7rem;
		}

		.rb-spines {
			gap: 0.45rem;
			padding: 0 0.15rem;
		}

		.rh-option,
		.rb-option,
		.rb-spine {
			min-height: 7.6rem;
		}

		.rb-spine {
			padding: 0.7rem 0.25rem 0.8rem;
			border-radius: 0.55rem 0.55rem 0.4rem 0.4rem;
		}

		.rb-spine-band {
			height: 0.3rem;
		}

		.rb-spine-band.top {
			top: 0.82rem;
		}

		.rb-spine-band.bottom {
			bottom: 0.82rem;
		}

		.rb-spine-pic {
			font-size: 1.9rem;
		}

		.rb-spine-word {
			font-size: 0.98rem;
		}

		.rb-shelf-plank {
			height: 0.95rem;
		}

		.rb-win-art {
			width: 10rem;
		}

		.rb-win-cue {
			width: 4rem;
			height: 4rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.rb-pip,
		.rb-spine,
		.rb-book,
		.rb-book-end,
		.rb-helper {
			transition: none;
		}

		.rb-leaf,
		.rb-lamp-glow,
		.rb-bunny.hop,
		.rb-bunny.oops,
		.rb-bunny :global(svg),
		.rb-book.good,
		.rb-ribbon,
		.rb-option.good .rb-spine,
		.rb-option.wrong .rb-spine,
		.rb-option.hint .rb-spine,
		.rb-spark,
		.rb-ghost,
		.rb-win-cue :global(svg) {
			animation: none !important;
		}

		.rb-burst {
			display: none !important;
		}

		.rb-option:hover:not(:disabled) .rb-spine {
			transform: none;
		}
	}
</style>
