<script lang="ts">
	/**
	 * Five senses — Golden playroom.
	 * A sunlit playroom holds the cue sticker on a wooden easel above 2–5 sense
	 * buddies with name pills and wooden bowls. Drag the sticker onto the buddy
	 * that can sense it (or its bowl), or simply tap a buddy: the right buddy
	 * cheers, the cue sticker lands in its bowl, six sparks burst and a honey
	 * check pip fills; a wrong buddy wobbles coral and locks briefly.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		FIVE_SENSES_ROUNDS,
		MAX_FIVE_SENSES_LEVEL,
		getFiveSensesLevel,
		pickRounds,
		type FiveSensesRound,
		type SenseCue,
		type SenseId
	} from '#lib/five-senses.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FiveSensesArt from '#lib/components/FiveSensesArt.svelte';
	import { playSfx } from '#lib/sound.js';
	import SenseIcon from './SenseIcon.svelte';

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

	/** Sense buddy palette shared with the inline sense icons. */
	const SENSE_META: Record<SenseId, { color: string; soft: string; ring: string }> = {
		see: { color: '#4a9fe0', soft: '#dbeeff', ring: '#8cc6f0' },
		hear: { color: '#e0961a', soft: '#fff0cf', ring: '#f7c873' },
		smell: { color: '#d9739a', soft: '#fde3ec', ring: '#f2a8bd' },
		taste: { color: '#d9534f', soft: '#ffe1de', ring: '#f09088' },
		touch: { color: '#3f9a5f', soft: '#dff3dd', ring: '#93cf96' }
	};

	let rounds = $state<FiveSensesRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<SenseId | null>(null);
	let rightValue = $state<SenseId | null>(null);
	let collected = $state<Record<SenseId, SenseCue[]>>({
		see: [],
		hear: [],
		smell: [],
		taste: [],
		touch: []
	});
	let dragActive = $state(false);
	let hover = $state<SenseId | null>(null);
	let ghost = $state<{ x: number; y: number } | null>(null);
	let pointerId = -1;
	let startX = 0;
	let startY = 0;
	let moved = false;
	let stageEl = $state<HTMLDivElement | undefined>(undefined);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let advanceTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getFiveSensesLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const look = $derived(stage === 1 && feedback === null && !won && current !== null);
	const hintSense = $derived(
		stage === 2 && feedback === null && !won && current !== null ? current.answer : null
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/five-senses', { locale }));
	const nextHref = $derived(localizeHref(`/play/five-senses/${levelNumber + 1}`, { locale }));

	function labelFor(sense: SenseId): string {
		if (sense === 'see') return m.senses_see();
		if (sense === 'hear') return m.senses_hear();
		if (sense === 'smell') return m.senses_smell();
		if (sense === 'taste') return m.senses_taste();
		return m.senses_touch();
	}

	function cueSticker(cue: SenseCue): string {
		return `/stickers/senses/${cue}.webp`;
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
	function clearAdvanceTimer(): void {
		if (advanceTimer) {
			clearTimeout(advanceTimer);
			advanceTimer = null;
		}
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearWrongTimer();
		clearAdvanceTimer();
	}
	function resetDrag(): void {
		pointerId = -1;
		moved = false;
		dragActive = false;
		hover = null;
		ghost = null;
	}
	function emptyCollected(): Record<SenseId, SenseCue[]> {
		return { see: [], hear: [], smell: [], taste: [], touch: [] };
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
		clearAdvanceTimer();
		feedback = null;
		wrongValue = null;
		rightValue = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetDrag();
		poke();
	}

	function startLevel(): void {
		if (!config) return;
		clearTimers();
		rounds = pickRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: FIVE_SENSES_ROUNDS }, () => false);
		collected = emptyCollected();
		won = false;
		feedback = null;
		wrongValue = null;
		rightValue = null;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: FIVE_SENSES_ROUNDS }, () => false);
		collected = emptyCollected();
		misses = 0;
		manualHints = 0;
		idleHint = false;
		won = false;
		feedback = null;
		wrongValue = null;
		rightValue = null;
		resetDrag();
		const cleared = loadProgress(localStorage)['five-senses'].cleared;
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

	function answer(sense: SenseId): void {
		if (won || rounds === null || current === null || busy) return;
		poke();
		resetDrag();
		if (sense === current.answer) {
			wrongValue = null;
			rightValue = sense;
			feedback = 'correct';
			collected = { ...collected, [sense]: [...collected[sense], current.cue] };
			playSfx('correct');
			clearAdvanceTimer();
			const snapshot = rounds;
			advanceTimer = setTimeout(() => {
				advanceTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundIndex ? true : done));
				feedback = null;
				wrongValue = null;
				rightValue = null;
				if (!snapshot) return;
				if (roundIndex + 1 >= snapshot.length) {
					won = true;
					playSfx('win');
					clearTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'five-senses', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex += 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			rightValue = null;
			wrongValue = sense;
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

	function onPointerDown(event: PointerEvent): void {
		if (won || rounds === null || current === null || busy) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		pointerId = event.pointerId;
		startX = event.clientX;
		startY = event.clientY;
		moved = false;
		dragActive = false;
		hover = null;
		ghost = null;
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}
	function onPointerMove(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		if (!moved) {
			if (Math.hypot(event.clientX - startX, event.clientY - startY) < 8) return;
			moved = true;
			dragActive = true;
		}
		ghost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		const target = under?.closest?.('[data-drop-sense]') as HTMLElement | null;
		hover = target ? (target.getAttribute('data-drop-sense') as SenseId) : null;
	}
	function onPointerUp(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		const wasMoved = moved;
		const over = hover;
		resetDrag();
		if (wasMoved && over) answer(over);
	}
	function onPointerCancel(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		resetDrag();
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

{#snippet burstAt(x: number, y: number)}
	<span class="fs-burst" style={`left:${x}%; top:${y}%;`} aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="fs-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.senses_name()}</title>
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
				<div class="fs-wrap">
					<p class="fs-prompt">{m.senses_prompt()}</p>
					<p class="fs-help-line">{m.senses_playroom_help()}</p>
					<div class="fs-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="fs-pip" class:full={done}></span>
						{/each}
					</div>

					<div
						class="fs-stage"
						data-feedback={feedback ?? ''}
						data-round={roundIndex + 1}
						bind:this={stageEl}
					>
						<span class="fs-beam" aria-hidden="true"></span>
						<span class="fs-wallpaper" aria-hidden="true"></span>
						<span class="fs-bunting" aria-hidden="true">
							{#each [0, 1, 2, 3, 4, 5] as flag (flag)}<i></i>{/each}
						</span>
						<span class="fs-floor" aria-hidden="true"></span>
						<span class="fs-rug" aria-hidden="true"></span>
						<span class="fs-plant" aria-hidden="true">
							<i class="pot"></i><i class="leaf l1"></i><i class="leaf l2"></i><i class="leaf l3"
							></i>
						</span>
						<span class="fs-toys" aria-hidden="true"><i></i><i></i><i></i></span>

						<div class="fs-easel" class:hint={look}>
							<div
								class="fs-cue-card"
								class:lifted={dragActive}
								class:gone={feedback === 'correct' && rightValue !== null}
								role="img"
								aria-label={m.senses_prompt()}
								onpointerdown={onPointerDown}
							>
								<span class="fs-cue-art" aria-hidden="true">
									<FiveSensesArt cue={current.cue} />
								</span>
								<span class="fs-cue-q" aria-hidden="true">?</span>
							</div>
							<span class="fs-easel-shelf" aria-hidden="true"></span>
							<span class="fs-easel-leg l" aria-hidden="true"></span>
							<span class="fs-easel-leg r" aria-hidden="true"></span>
						</div>

						<div class="fs-squad cols-{current.options.length}">
							{#each current.options as sense, index (sense)}
								<div class="fs-seat-wrap" data-drop-sense={sense}>
									<button
										class="fs-seat"
										class:hot={dragActive && hover === sense}
										class:good={feedback === 'correct' && rightValue === sense}
										class:wrong={feedback === 'wrong' && wrongValue === sense}
										class:hint={hintSense === sense}
										data-sense={sense}
										type="button"
										disabled={feedback === 'correct'}
										aria-label={labelFor(sense)}
										onclick={() => answer(sense)}
									>
										<span
											class="fs-buddy"
											style={`--sense:${SENSE_META[sense].color}; --soft:${SENSE_META[sense].soft}; --ring:${SENSE_META[sense].ring};`}
										>
											<SenseIcon {sense} />
											{#if feedback === 'correct' && rightValue === sense}
												{@render burstAt(50, 50)}
											{/if}
										</span>
										<span class="fs-label">{labelFor(sense)}</span>
									</button>
									<div
										class="fs-tray"
										class:glow={dragActive && hover === sense}
										aria-hidden="true"
									>
										<span class="fs-tray-bowl"></span>
										{#each collected[sense] as collectedCue, hi (hi)}
											<span class="fs-mini">
												<img src={cueSticker(collectedCue)} alt="" draggable="false" />
											</span>
										{/each}
									</div>
								</div>
							{/each}
						</div>
					</div>

					<p
						class="feedback fs-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if stage >= 1 && feedback !== 'correct'}
						<div class="hint-box fs-hint">
							{#if stage === 1}
								{m.senses_hint()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="fs-prompt">…</p>
			{/if}
		{:else}
			<Confetti />
			<div class="win">
				<div class="fs-win-art" aria-hidden="true">
					<span class="fs-win-cue"><FiveSensesArt cue="rainbow" /></span>
					<span class="fs-win-cue"><FiveSensesArt cue="drum" /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="fs-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_FIVE_SENSES_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_FIVE_SENSES_LEVEL}
						<a class="btn" href={nextHref}>{m.nextLevel()}</a>
					{/if}
					<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
					<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
				</div>
			</div>
		{/if}
	</div>
{/if}

{#if ghost && dragActive && current}
	<span class="fs-ghost" style={`left:${ghost.x}px; top:${ghost.y}px;`} aria-hidden="true">
		<img src={cueSticker(current.cue)} alt="" draggable="false" />
	</span>
{/if}

<svelte:window
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
/>

<style>
	.fs-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.fs-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.fs-help-line {
		margin: 0 auto 0.35rem;
		max-width: 34rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}

	.fs-pips {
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

	.fs-pip {
		display: grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 0.45rem;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.fs-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.fs-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 900;
	}

	.fs-stage {
		position: relative;
		min-height: 30rem;
		padding: 1.4rem 1rem 1.2rem;
		border-radius: 1.35rem;
		border: 1px solid #d9b280;
		background: linear-gradient(180deg, #fff4e0 0%, #ffe7c2 60%, #e8c48c 60%, #dcb277 100%);
		display: flex;
		flex-direction: column;
		align-items: center;
		overflow: hidden;
		box-sizing: border-box;
	}

	.fs-beam {
		position: absolute;
		top: -18%;
		right: 4%;
		width: 46%;
		height: 110%;
		background: linear-gradient(120deg, rgba(255, 249, 220, 0.65), transparent 64%);
		transform: rotate(16deg);
		pointer-events: none;
		z-index: 0;
	}

	.fs-wallpaper {
		position: absolute;
		inset: 0 0 40% 0;
		background:
			radial-gradient(circle at 12% 24%, rgba(255, 255, 255, 0.55) 0 0.34rem, transparent 0.4rem),
			radial-gradient(circle at 64% 58%, rgba(255, 255, 255, 0.45) 0 0.3rem, transparent 0.36rem),
			repeating-linear-gradient(
				90deg,
				rgba(217, 178, 128, 0.16) 0 1.6rem,
				transparent 1.6rem 3.2rem
			);
		pointer-events: none;
		z-index: 0;
	}

	.fs-bunting {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.3rem;
		display: flex;
		justify-content: center;
		gap: 1.5rem;
		padding-top: 0.12rem;
		pointer-events: none;
		z-index: 0;
	}

	.fs-bunting::before {
		content: '';
		position: absolute;
		left: 3%;
		right: 3%;
		top: 0;
		height: 0.12rem;
		border-radius: 999px;
		background: #c9a26b;
	}

	.fs-bunting i {
		display: block;
		width: 1.05rem;
		height: 1.25rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f4a3c0;
	}

	.fs-bunting i:nth-child(2) {
		background: #ffd66e;
	}

	.fs-bunting i:nth-child(3) {
		background: #a9dff0;
	}

	.fs-bunting i:nth-child(4) {
		background: #a8d98e;
	}

	.fs-bunting i:nth-child(5) {
		background: #d9b0e8;
	}

	.fs-bunting i:nth-child(6) {
		background: #f5b48a;
	}

	.fs-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 40%;
		background:
			repeating-linear-gradient(90deg, rgba(120, 75, 30, 0.12) 0 0.14rem, transparent 0.14rem 5rem),
			linear-gradient(180deg, rgba(255, 244, 224, 0.25), transparent 40%);
		pointer-events: none;
		z-index: 0;
	}

	.fs-rug {
		position: absolute;
		left: 50%;
		bottom: 2.4rem;
		width: min(30rem, 90%);
		height: 8.2rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background:
			radial-gradient(
				ellipse at 50% 50%,
				transparent 0 42%,
				rgba(245, 166, 35, 0.28) 42% 50%,
				transparent 50% 62%,
				rgba(90, 159, 138, 0.3) 62% 68%,
				transparent 68%
			),
			repeating-conic-gradient(
				from 0deg,
				rgba(255, 255, 255, 0.2) 0 12deg,
				transparent 12deg 24deg
			),
			#f7d6a4;
		box-shadow: 0 0.28rem 0.5rem rgba(90, 60, 25, 0.18);
		pointer-events: none;
		z-index: 0;
	}

	.fs-plant {
		position: absolute;
		left: 1.1rem;
		bottom: 1.5rem;
		width: 3.6rem;
		height: 4.2rem;
		pointer-events: none;
		z-index: 1;
	}

	.fs-plant .pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 2.1rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.65rem 0.65rem;
		background: linear-gradient(180deg, #d9875e, #b9633f);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.25);
	}

	.fs-plant .leaf {
		position: absolute;
		left: 50%;
		bottom: 1.2rem;
		width: 0.95rem;
		height: 2.1rem;
		border-radius: 999px 999px 0.36rem 0.36rem;
		background: linear-gradient(180deg, #7fbf6a, #4f9a4a);
		transform-origin: bottom center;
	}

	.fs-plant .l1 {
		transform: translateX(-50%) rotate(-34deg);
	}

	.fs-plant .l2 {
		height: 2.45rem;
		transform: translateX(-50%) rotate(0deg);
	}

	.fs-plant .l3 {
		transform: translateX(-50%) rotate(34deg);
	}

	.fs-toys {
		position: absolute;
		right: 1.2rem;
		bottom: 1.6rem;
		width: 4rem;
		height: 2.1rem;
		display: flex;
		align-items: flex-end;
		gap: 0.24rem;
		border-bottom: 0.22rem solid #b9814b;
		padding: 0 0.2rem;
		box-sizing: border-box;
		pointer-events: none;
		z-index: 1;
	}

	.fs-toys i {
		display: block;
		border-radius: 0.22rem 0.22rem 0 0;
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.4);
	}

	.fs-toys i:nth-child(1) {
		width: 0.95rem;
		height: 1.4rem;
		background: #f4a3a3;
	}

	.fs-toys i:nth-child(2) {
		width: 1.15rem;
		height: 1rem;
		background: #8ec9ec;
	}

	.fs-toys i:nth-child(3) {
		width: 0.85rem;
		height: 1.65rem;
		background: #ffd66e;
	}

	.fs-easel {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin: 0.95rem auto 0.4rem;
	}

	.fs-cue-card {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 8.2rem;
		height: 8.2rem;
		padding: 0.95rem;
		border-radius: 1.2rem;
		border: 3px solid #c98f4e;
		background: radial-gradient(circle at 50% 36%, #fffdf7 0%, #fff5e1 78%, #f7e4c2 100%);
		box-shadow:
			inset 0 0 0 2px #fff3da,
			0 0.35rem 0 #a06a36,
			0 0.6rem 0.9rem rgba(70, 45, 20, 0.22);
		box-sizing: border-box;
		cursor: grab;
		touch-action: none;
		user-select: none;
		transition:
			transform 160ms ease,
			opacity 160ms ease,
			box-shadow 180ms ease;
	}

	.fs-cue-card.lifted {
		opacity: 0.36;
		transform: scale(0.95);
	}

	.fs-cue-card.gone {
		opacity: 0;
		transform: scale(0.72);
	}

	.fs-easel.hint .fs-cue-card {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.36rem rgba(245, 166, 35, 0.32),
			0 0 0 0.52rem rgba(255, 255, 255, 0.5),
			0 0.35rem 0 #a06a36;
		animation: fs-hint-pulse 1.1s ease-in-out infinite;
	}

	.fs-cue-art {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
	}

	.fs-cue-art :global(.senses-art) {
		width: 100%;
		height: 100%;
	}

	.fs-cue-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		animation: none;
		pointer-events: none;
	}

	.fs-cue-q {
		position: absolute;
		right: -0.6rem;
		top: -0.6rem;
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #fffdf7;
		font-size: 1.05rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.18rem 0.35rem rgba(90, 55, 15, 0.25);
	}

	.fs-easel-shelf {
		position: relative;
		z-index: 3;
		width: 9.6rem;
		height: 0.5rem;
		margin-top: -0.05rem;
		border-radius: 0.3rem;
		background: linear-gradient(#dba56a, #b87a40);
		box-shadow: 0 0.2rem 0 rgba(90, 55, 20, 0.22);
	}

	.fs-easel-leg {
		position: absolute;
		top: 100%;
		width: 0.45rem;
		height: 3.2rem;
		border-radius: 0.22rem;
		background: linear-gradient(#b87a40, #9a6434);
		z-index: 1;
	}

	.fs-easel-leg.l {
		left: 24%;
		transform: rotate(9deg);
		transform-origin: top center;
	}

	.fs-easel-leg.r {
		right: 24%;
		transform: rotate(-9deg);
		transform-origin: top center;
	}

	.fs-squad {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: flex-start;
		gap: clamp(0.35rem, 1.9vw, 1.1rem);
		width: 100%;
		margin-top: 2.7rem;
	}

	.fs-seat-wrap {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
		width: 5.2rem;
	}

	.fs-seat {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.22rem;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
	}

	.fs-seat:disabled {
		cursor: default;
	}

	.fs-seat:focus-visible .fs-buddy {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.fs-buddy {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.2rem;
		height: 4.2rem;
		padding: 0.55rem;
		border-radius: 50% 50% 46% 46% / 56% 56% 44% 44%;
		border: 3px solid var(--ring);
		background: radial-gradient(circle at 50% 32%, #fffdf7, var(--soft));
		box-shadow:
			inset 0 0 0 2px #ffffff,
			0 0.28rem 0 rgba(90, 60, 30, 0.22),
			0 0.45rem 0.7rem rgba(70, 45, 20, 0.16);
		box-sizing: border-box;
		transition:
			transform 160ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background 180ms ease;
	}

	.fs-buddy :global(svg) {
		width: 100%;
		height: 100%;
	}

	.fs-label {
		padding: 0.12rem 0.55rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 1.5px solid #d9b889;
		color: #5a3b24;
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
		box-shadow: 0 0.13rem 0 rgba(90, 60, 25, 0.18);
	}

	.fs-seat.hot .fs-buddy {
		border-color: #f5a623;
		transform: translateY(-0.28rem) scale(1.07);
		box-shadow:
			0 0 0 0.34rem rgba(245, 166, 35, 0.38),
			0 0.4rem 0.9rem rgba(245, 166, 35, 0.35);
	}

	.fs-seat.hot .fs-label {
		background: #fff3d6;
		border-color: #f5a623;
	}

	.fs-seat.good .fs-buddy {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.38),
			0 0.3rem 0 rgba(60, 120, 60, 0.28);
		animation: fs-hop 420ms ease;
	}

	.fs-seat.good .fs-label {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.fs-seat.wrong .fs-buddy {
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow:
			0 0 0 0.28rem rgba(228, 87, 79, 0.32),
			0 0.28rem 0 rgba(150, 50, 45, 0.25);
		animation: fs-shake 420ms ease;
	}

	.fs-seat.wrong .fs-label {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.fs-seat.hint .fs-buddy {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.34rem rgba(245, 166, 35, 0.4),
			0 0 1.1rem rgba(245, 166, 35, 0.5),
			0 0.3rem 0 #b0742e;
		animation: fs-hint-pulse 1.1s ease-in-out infinite;
	}

	.fs-seat.hint .fs-label {
		background: #fff3d6;
		border-color: #f5a623;
	}

	.fs-tray {
		position: relative;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.12rem;
		width: 4.9rem;
		min-height: 1.85rem;
		padding: 0 0.25rem 0.28rem;
	}

	.fs-tray-bowl {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1rem;
		border-radius: 0.22rem 0.22rem 0.9rem 0.9rem;
		border: 2px solid #a06a36;
		background: linear-gradient(#e2b57a, #c98f4e);
		box-shadow: inset 0 0.12rem 0 rgba(255, 240, 210, 0.45);
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			box-shadow 180ms ease;
	}

	.fs-tray.glow .fs-tray-bowl {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.28rem rgba(245, 166, 35, 0.36),
			inset 0 0.12rem 0 rgba(255, 240, 210, 0.45);
	}

	.fs-mini {
		position: relative;
		z-index: 1;
		display: grid;
		place-items: center;
		width: 1.65rem;
		height: 1.65rem;
		padding: 0.12rem;
		border-radius: 50%;
		background: #fffdf7;
		border: 1.5px solid #d9b889;
		box-shadow: 0 0.12rem 0.2rem rgba(90, 60, 25, 0.22);
		animation: fs-mini-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
		box-sizing: border-box;
	}

	.fs-mini img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}

	.fs-burst {
		position: absolute;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.fs-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: fs-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.fs-spark:nth-child(even) {
		background: #f08a4b;
		box-shadow: 0 0 0 2px #ffe1c7;
	}

	.fs-spark:nth-child(3n) {
		background: #67b96a;
		box-shadow: 0 0 0 2px #dff3dd;
	}

	@keyframes fs-spark {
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

	@keyframes fs-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.42rem) scale(1.07);
		}
	}

	@keyframes fs-shake {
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

	@keyframes fs-hint-pulse {
		0%,
		100% {
			opacity: 0.65;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes fs-mini-pop {
		0% {
			transform: scale(0.3);
			opacity: 0;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	.fs-ghost {
		position: fixed;
		z-index: 95;
		display: grid;
		place-items: center;
		width: 5.2rem;
		height: 5.2rem;
		padding: 0.55rem;
		border-radius: 1rem;
		border: 3px solid #c98f4e;
		background: #fffdf7;
		box-shadow: 0 0.7rem 1.2rem rgba(50, 35, 15, 0.32);
		transform: translate(-50%, -50%) rotate(-5deg) scale(1.05);
		pointer-events: none;
		box-sizing: border-box;
	}

	.fs-ghost img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
	}

	.fs-feedback {
		margin: 0.55rem 0 0;
	}

	.fs-hint {
		margin-top: 0.85rem;
	}

	.fs-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 11rem;
		margin: 0 auto 0.55rem;
		padding: 0.5rem 0.6rem 0.45rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.35rem 0.7rem rgba(90, 55, 20, 0.16);
	}

	.fs-win-cue {
		display: grid;
		place-items: center;
		width: 4.4rem;
		height: 4.4rem;
	}

	.fs-win-cue :global(.senses-art) {
		width: 100%;
		height: 100%;
	}

	.fs-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		animation: none;
	}

	.fs-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.55rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.fs-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	@media (max-width: 640px) {
		.fs-prompt {
			font-size: 1.6rem;
		}
		.fs-help-line {
			font-size: 0.86rem;
		}
		.fs-stage {
			min-height: 26rem;
			padding: 1.2rem 0.45rem 1rem;
		}
		.fs-plant,
		.fs-toys {
			transform: scale(0.8);
		}
		.fs-plant {
			transform-origin: bottom left;
		}
		.fs-toys {
			transform-origin: bottom right;
		}
		.fs-bunting {
			gap: 0.9rem;
		}
		.fs-cue-card {
			width: 6.8rem;
			height: 6.8rem;
			padding: 0.75rem;
		}
		.fs-easel-shelf {
			width: 7.9rem;
		}
		.fs-easel-leg {
			height: 2.5rem;
		}
		.fs-squad {
			gap: 0.28rem;
			margin-top: 2.2rem;
		}
		.fs-seat-wrap {
			width: 4.1rem;
		}
		.fs-buddy {
			width: 3.35rem;
			height: 3.35rem;
			padding: 0.42rem;
		}
		.fs-label {
			font-size: 0.68rem;
			padding: 0.1rem 0.38rem;
		}
		.fs-squad.cols-5 {
			gap: 0.16rem;
		}
		.fs-squad.cols-5 .fs-seat-wrap {
			width: min(3.45rem, calc((100% - 0.64rem) / 5));
		}
		.fs-squad.cols-5 .fs-buddy {
			width: 3.1rem;
			height: 3.1rem;
			padding: 0.4rem;
		}
		.fs-squad.cols-5 .fs-label {
			font-size: 0.62rem;
			padding: 0.1rem 0.3rem;
		}
		.fs-squad.cols-5 .fs-tray {
			width: 100%;
		}
		.fs-squad.cols-5 .fs-mini {
			width: 1.15rem;
			height: 1.15rem;
		}
		.fs-tray {
			width: 3.9rem;
			min-height: 1.5rem;
		}
		.fs-mini {
			width: 1.3rem;
			height: 1.3rem;
		}
		.fs-ghost {
			width: 4.2rem;
			height: 4.2rem;
			padding: 0.45rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.fs-pip,
		.fs-buddy,
		.fs-cue-card,
		.fs-tray-bowl {
			transition: none;
		}
		.fs-spark,
		.fs-seat.good .fs-buddy,
		.fs-seat.wrong .fs-buddy,
		.fs-seat.hint .fs-buddy,
		.fs-easel.hint .fs-cue-card,
		.fs-mini {
			animation: none;
		}
		.fs-burst {
			display: none;
		}
	}
</style>
