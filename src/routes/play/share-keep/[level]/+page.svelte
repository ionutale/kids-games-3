<script lang="ts">
	/**
	 * Share or keep — Sunny playroom.
	 * A sunlit playroom holds the realistic scene sticker on a wooden easel card
	 * above a woven Share basket and a wooden Keep chest. Drag the card into the
	 * right container (or just tap a container): the container hops, the mini
	 * sticker collects inside it, six sparks burst and a honey pip fills after
	 * the hold. A wrong container wobbles coral, shows “Try again!” and locks
	 * for 900 ms; dropping on empty floor returns calmly with no penalty.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_SHARE_KEEP_LEVEL,
		SHARE_KEEP_ROUNDS,
		getShareKeepLevel,
		pickRounds,
		type ShareKeepId,
		type ShareKeepRound,
		type ShareKeepScene
	} from '#lib/share-keep.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import { playSfx } from '#lib/sound.js';
	import ShareKeepIcon from '../ShareKeepIcon.svelte';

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

	let rounds = $state<ShareKeepRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let collected = $state<Record<ShareKeepId, ShareKeepScene[]>>({ share: [], keep: [] });
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<ShareKeepId | null>(null);
	let rightValue = $state<ShareKeepId | null>(null);
	let dragActive = $state(false);
	let hoverBin = $state<ShareKeepId | null>(null);
	let ghost = $state<{ x: number; y: number } | null>(null);
	let pointerId = -1;
	let startX = 0;
	let startY = 0;
	let moved = false;
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let advanceTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getShareKeepLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const look = $derived(stage === 1 && feedback === null && !won && current !== null);
	const hintChoice = $derived(
		stage === 2 && feedback === null && !won && current !== null ? current.answer : null
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/share-keep', { locale }));
	const nextHref = $derived(localizeHref(`/play/share-keep/${levelNumber + 1}`, { locale }));

	function labelFor(value: ShareKeepId): string {
		return value === 'share' ? m.sharekeep_share() : m.sharekeep_keep();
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
		hoverBin = null;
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
		pips = Array.from({ length: SHARE_KEEP_ROUNDS }, () => false);
		collected = { share: [], keep: [] };
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongValue = null;
		rightValue = null;
		won = false;
		resetDrag();
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = [false, false, false];
		collected = { share: [], keep: [] };
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongValue = null;
		rightValue = null;
		won = false;
		resetDrag();
		unlocked = isLevelOpen(loadProgress(localStorage)['share-keep'].cleared, levelNumber);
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

	function answer(value: ShareKeepId): void {
		if (won || rounds === null || current === null || busy) return;
		poke();
		resetDrag();
		const round = current;
		if (value === round.answer) {
			wrongValue = null;
			rightValue = value;
			feedback = 'correct';
			playSfx('correct');
			collected = { ...collected, [value]: [...collected[value], round.scene] };
			clearAdvanceTimer();
			const snapshot = rounds;
			advanceTimer = setTimeout(() => {
				advanceTimer = null;
				if (!alive || !snapshot) return;
				pips = pips.map((done, index) => (index === roundIndex ? true : done));
				feedback = null;
				rightValue = null;
				if (roundIndex + 1 >= snapshot.length) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'share-keep', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex += 1;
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

	function onSceneDown(event: PointerEvent): void {
		if (won || rounds === null || current === null || busy) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		poke();
		pointerId = event.pointerId;
		startX = event.clientX;
		startY = event.clientY;
		moved = false;
		dragActive = false;
		hoverBin = null;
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
		const bin = under?.closest?.('.sk-bin') as HTMLElement | null;
		hoverBin = bin ? (bin.getAttribute('data-choice') as ShareKeepId) : null;
	}
	function onPointerUp(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		const wasMoved = moved;
		const over = hoverBin;
		resetDrag();
		if (wasMoved && over && !busy) answer(over);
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

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.sharekeep_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="sk-prompt">…</p>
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
				<div class="sk-wrap">
					<p class="sk-prompt">{m.sharekeep_prompt()}</p>
					<p class="sk-help-line">{m.sharekeep_play_help()}</p>
					<div class="sk-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="sk-pip" class:full={done}></span>
						{/each}
					</div>

					<div class="sk-stage" class:look data-feedback={feedback ?? ''}>
						<span class="sk-wall" aria-hidden="true"></span>
						<span class="sk-beam" aria-hidden="true"></span>
						<span class="sk-floor" aria-hidden="true"></span>
						<span class="sk-window" aria-hidden="true">
							<i class="sk-sky"></i>
							<i class="sk-sun"></i>
							<i class="sk-cloud c1"></i>
							<i class="sk-cloud c2"></i>
							<i class="sk-frame"></i>
						</span>
						<span class="sk-shelf" aria-hidden="true">
							<i class="sk-block b1"></i>
							<i class="sk-block b2"></i>
							<i class="sk-block b3"></i>
						</span>
						<span class="sk-plant" aria-hidden="true">
							<i class="sk-pot"></i>
							<i class="sk-leaf l1"></i>
							<i class="sk-leaf l2"></i>
							<i class="sk-leaf l3"></i>
						</span>
						<span class="sk-rug" aria-hidden="true"></span>

						<div class="sk-scene-wrap">
							<div
								class="sk-scene-card"
								class:lifted={dragActive}
								data-scene={current.scene}
								aria-hidden="true"
								onpointerdown={onSceneDown}
							>
								<span class="sk-scene-art">
									<BatchSceneArt game="share-keep" scene={current.scene} />
								</span>
								<span class="sk-scene-q">?</span>
							</div>
						</div>

						<div class="sk-bins">
							{#each current.options as option (option)}
								<button
									class="sk-bin"
									class:hot={dragActive && hoverBin === option}
									class:good={feedback === 'correct' && rightValue === option}
									class:wrong={feedback === 'wrong' && wrongValue === option}
									class:hint={hintChoice === option}
									data-choice={option}
									type="button"
									disabled={busy}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="sk-bin-viz viz-{option}" aria-hidden="true">
										{#if option === 'share'}
											<i class="sk-handle l"></i>
											<i class="sk-handle r"></i>
											<i class="sk-basket"></i>
											<i class="sk-cloth"></i>
										{:else}
											<i class="sk-chest"></i>
											<i class="sk-lid"></i>
											<i class="sk-lock"><ShareKeepIcon kind="keep" /></i>
										{/if}
										<span class="sk-collection">
											{#each collected[option] as scene, index (index)}
												<span
													class="sk-mini"
													class:good={feedback === 'correct' &&
														rightValue === option &&
														index === collected[option].length - 1}
												>
													<BatchSceneArt game="share-keep" {scene} />
												</span>
											{/each}
										</span>
									</span>
									<span class="sk-label">
										<span class="sk-label-icon"><ShareKeepIcon kind={option} /></span>
										{labelFor(option)}
									</span>
									{#if feedback === 'correct' && rightValue === option}
										<span class="sk-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="sk-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</button>
							{/each}
						</div>
					</div>

					<p
						class="feedback sk-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if stage >= 1 && feedback !== 'correct'}
						<div class="hint-box sk-hint">
							{#if stage === 1}
								{m.sharekeep_hint()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="sk-prompt">…</p>
			{/if}
		{:else}
			<Confetti />
			<div class="win">
				<div class="sk-win-art" aria-hidden="true">
					<span class="sk-win-cue"><BatchSceneArt game="share-keep" scene="two-kids-toy" /></span>
					<span class="sk-win-cue"><BatchSceneArt game="share-keep" scene="hug-teddy" /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="sk-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_SHARE_KEEP_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_SHARE_KEEP_LEVEL}
						<a class="btn" href={nextHref}>{m.nextLevel()}</a>
					{/if}
					<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
					<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
				</div>
			</div>
		{/if}
	</div>
{/if}

{#if ghost && dragActive && current && !won && rounds !== null}
	<span class="sk-ghost" style={`left:${ghost.x}px; top:${ghost.y}px;`} aria-hidden="true">
		<span class="sk-ghost-art"><BatchSceneArt game="share-keep" scene={current.scene} /></span>
	</span>
{/if}

<svelte:window
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
/>

<style>
	.sk-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.sk-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.sk-help-line {
		margin: 0 auto 0.35rem;
		max-width: 34rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}

	.sk-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.3rem auto 0.65rem;
		padding: 0.28rem 0.5rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.sk-pip {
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

	.sk-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.sk-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 900;
	}

	/* ── Sunny playroom stage ─────────────────────────────────────────────── */
	.sk-stage {
		position: relative;
		min-height: 29rem;
		padding: 1rem 0.9rem 0.85rem;
		border-radius: 1.35rem;
		border: 1px solid #e6c9a4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #fff7ea;
	}

	.sk-stage.look::after {
		content: '';
		position: absolute;
		inset: 0.45rem;
		border-radius: 1.05rem;
		border: 3px solid #f5a623;
		box-shadow: 0 0 0 0.28rem rgba(245, 166, 35, 0.26);
		pointer-events: none;
		z-index: 9;
		opacity: 0.85;
		animation: sk-look-pulse 1.2s ease-in-out infinite;
	}

	.sk-wall {
		position: absolute;
		inset: 0 0 24% 0;
		background:
			radial-gradient(circle at 14% 26%, rgba(255, 255, 255, 0.65) 0 0.28rem, transparent 0.34rem) 0
				0 / 3.2rem 3.2rem,
			repeating-linear-gradient(
				90deg,
				rgba(240, 205, 165, 0.28) 0 1.1rem,
				transparent 1.1rem 2.2rem
			),
			linear-gradient(180deg, #fffaf0 0%, #ffeedd 100%);
		pointer-events: none;
		z-index: 0;
	}

	.sk-beam {
		position: absolute;
		top: -16%;
		left: 6%;
		width: 44%;
		height: 108%;
		background: linear-gradient(122deg, rgba(255, 248, 205, 0.7), transparent 64%);
		transform: rotate(15deg);
		pointer-events: none;
		z-index: 0;
	}

	.sk-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 24%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(150, 105, 55, 0.14) 0 0.12rem,
				transparent 0.12rem 3.8rem
			),
			linear-gradient(180deg, #f5ddb5, #e7c58e);
		box-shadow: inset 0 0.2rem 0 #fff3dc;
		pointer-events: none;
		z-index: 0;
	}

	.sk-window {
		position: absolute;
		left: 1rem;
		top: 1rem;
		width: 4.8rem;
		height: 5.4rem;
		border-radius: 2.4rem 2.4rem 0.55rem 0.55rem;
		overflow: hidden;
		border: 0.4rem solid #c98f4e;
		box-shadow:
			inset 0 0 0 2px #f6dfb9,
			0 0.25rem 0.5rem rgba(80, 90, 70, 0.22);
		box-sizing: border-box;
		z-index: 1;
	}

	.sk-sky {
		position: absolute;
		inset: 0;
		display: block;
		background: linear-gradient(180deg, #9bd6f2 0%, #d5f0ff 68%, #eefaff 100%);
	}

	.sk-sun {
		position: absolute;
		right: 0.5rem;
		top: 0.45rem;
		display: block;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c8 0 30%, #ffd35c 70%);
		box-shadow: 0 0 0.4rem rgba(255, 211, 92, 0.8);
	}

	.sk-cloud {
		position: absolute;
		display: block;
		height: 0.7rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0.45rem -0.2rem 0 -0.06rem #ffffff;
		opacity: 0.92;
		animation: sk-cloud-drift 5.6s ease-in-out infinite;
	}

	.sk-cloud.c1 {
		left: 0.35rem;
		top: 2.1rem;
		width: 1.55rem;
	}

	.sk-cloud.c2 {
		left: 1.75rem;
		top: 3.25rem;
		width: 1.15rem;
		height: 0.6rem;
		animation-delay: 1.4s;
	}

	.sk-frame {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.26rem;
		height: 100%;
		transform: translateX(-50%);
		display: block;
		background: #c98f4e;
		opacity: 0.8;
	}

	.sk-frame::after {
		content: '';
		position: absolute;
		left: -2.3rem;
		top: 55%;
		width: 4.85rem;
		height: 0.26rem;
		background: #c98f4e;
	}

	.sk-shelf {
		position: absolute;
		right: 0.95rem;
		top: 3.05rem;
		width: 6.4rem;
		height: 0.48rem;
		border-radius: 0.3rem;
		background: linear-gradient(#dba56a, #b87a40);
		box-shadow: 0 0.2rem 0 rgba(90, 55, 20, 0.22);
		pointer-events: none;
		z-index: 1;
	}

	.sk-block {
		position: absolute;
		bottom: 0.4rem;
		display: block;
		border-radius: 0.26rem;
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.45);
	}

	.sk-block.b1 {
		left: 0.5rem;
		width: 1.4rem;
		height: 1.7rem;
		background: #f4a3a3;
	}

	.sk-block.b2 {
		left: 2.15rem;
		width: 1.1rem;
		height: 1.25rem;
		background: #8ec9ec;
	}

	.sk-block.b3 {
		left: 3.5rem;
		width: 1.25rem;
		height: 2rem;
		background: #ffd66e;
	}

	.sk-plant {
		position: absolute;
		left: 1.1rem;
		bottom: 0.95rem;
		width: 3.4rem;
		height: 4rem;
		pointer-events: none;
		z-index: 1;
	}

	.sk-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		display: block;
		width: 2rem;
		height: 1.45rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.65rem 0.65rem;
		background: linear-gradient(180deg, #e09367, #bb6640);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.28);
	}

	.sk-leaf {
		position: absolute;
		left: 50%;
		bottom: 1.15rem;
		display: block;
		width: 0.92rem;
		height: 2.1rem;
		border-radius: 999px 999px 0.36rem 0.36rem;
		background: linear-gradient(180deg, #8ed27a, #4f9a4a);
		transform-origin: bottom center;
	}

	.sk-leaf.l1 {
		transform: translateX(-50%) rotate(-36deg);
	}

	.sk-leaf.l2 {
		height: 2.4rem;
		transform: translateX(-50%) rotate(0deg);
	}

	.sk-leaf.l3 {
		transform: translateX(-50%) rotate(36deg);
	}

	.sk-rug {
		position: absolute;
		left: 50%;
		bottom: 0.7rem;
		width: min(27rem, 84%);
		height: 5.3rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background:
			radial-gradient(
				ellipse at 50% 50%,
				transparent 0 44%,
				rgba(242, 138, 122, 0.3) 44% 52%,
				transparent 52% 64%,
				rgba(63, 154, 168, 0.28) 64% 70%,
				transparent 70%
			),
			repeating-conic-gradient(
				from 0deg,
				rgba(255, 255, 255, 0.25) 0 12deg,
				transparent 12deg 24deg
			),
			#f8d9b0;
		box-shadow: 0 0.24rem 0.45rem rgba(90, 60, 25, 0.16);
		pointer-events: none;
		z-index: 0;
	}

	.sk-scene-wrap {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
	}

	.sk-scene-card {
		position: relative;
		z-index: 3;
		display: grid;
		place-items: center;
		width: 8.6rem;
		height: 8.4rem;
		margin-top: 3.2rem;
		border-radius: 1.1rem;
		border: 3px solid #c98f4e;
		background: radial-gradient(circle at 50% 36%, #fffdf7 0%, #fff5e1 78%, #f7e4c2 100%);
		box-shadow:
			inset 0 0 0 2px #fff3da,
			0 0.3rem 0 #a06a36,
			0 0.55rem 0.85rem rgba(70, 45, 20, 0.2);
		box-sizing: border-box;
		cursor: grab;
		touch-action: none;
		user-select: none;
		transition:
			transform 160ms ease,
			opacity 160ms ease,
			box-shadow 180ms ease;
	}

	.sk-scene-card.lifted {
		opacity: 0.36;
		transform: scale(0.95);
	}

	.sk-scene-art {
		display: grid;
		place-items: center;
		width: 6.6rem;
		height: 6.4rem;
		padding: 0.1rem;
		box-sizing: border-box;
	}

	.sk-scene-art :global(.batch-scene-art),
	.sk-mini :global(.batch-scene-art),
	.sk-ghost-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
		pointer-events: none;
	}

	.sk-scene-q {
		position: absolute;
		right: -0.55rem;
		top: -0.55rem;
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

	.sk-bins {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 2.6rem;
		width: 100%;
		margin-top: auto;
		padding-bottom: 0.4rem;
	}

	.sk-bin {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		padding: 0.2rem 0.35rem;
		border: 0;
		background: transparent;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		border-radius: 1.1rem;
		transition:
			transform 160ms ease,
			background 160ms ease;
	}

	.sk-bin:disabled {
		cursor: default;
	}

	.sk-bin:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.sk-bin.hot {
		transform: translateY(-0.3rem);
	}

	.sk-bin-viz {
		position: relative;
		display: block;
		width: 8.6rem;
		height: 5.8rem;
		transition:
			transform 160ms ease,
			filter 180ms ease;
	}

	.sk-bin.hot .sk-bin-viz {
		filter: drop-shadow(0 0 0.55rem rgba(245, 166, 35, 0.85));
		transform: translateY(-0.2rem);
	}

	.sk-bin.good .sk-bin-viz {
		filter: drop-shadow(0 0 0.45rem rgba(79, 159, 74, 0.7));
		animation: sk-hop 420ms ease;
	}

	.sk-bin.wrong .sk-bin-viz {
		filter: drop-shadow(0 0 0.45rem rgba(228, 87, 79, 0.75));
		animation: sk-shake 420ms ease;
	}

	.sk-bin.hint .sk-bin-viz {
		filter: drop-shadow(0 0 0.5rem rgba(245, 166, 35, 0.85));
	}

	.sk-basket {
		position: absolute;
		left: 50%;
		bottom: 0;
		display: block;
		width: 7.2rem;
		height: 4rem;
		transform: translateX(-50%);
		border-radius: 0.7rem 0.7rem 2.2rem 2.2rem / 0.5rem 0.5rem 2.4rem 2.4rem;
		border: 3px solid #b9803f;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.3) 0 0.22rem,
				transparent 0.22rem 0.75rem
			),
			repeating-linear-gradient(0deg, rgba(120, 75, 30, 0.22) 0 0.2rem, transparent 0.2rem 0.62rem),
			linear-gradient(180deg, #f3d3a1, #dfa968);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 242, 215, 0.55),
			0 0.25rem 0 rgba(120, 75, 30, 0.24);
		box-sizing: border-box;
	}

	.sk-handle {
		position: absolute;
		top: 0.25rem;
		display: block;
		width: 2.1rem;
		height: 2.5rem;
		border: 0.4rem solid #3f9aa8;
		border-bottom: 0;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		box-sizing: border-box;
	}

	.sk-handle.l {
		left: 0.35rem;
		transform: rotate(-16deg);
	}

	.sk-handle.r {
		right: 0.35rem;
		transform: rotate(16deg);
	}

	.sk-cloth {
		position: absolute;
		left: 50%;
		bottom: 2.6rem;
		display: block;
		width: 5.2rem;
		height: 2rem;
		transform: translateX(-50%);
		border-radius: 1rem 1rem 0.4rem 0.4rem;
		background: repeating-linear-gradient(90deg, #7fd0d8 0 0.7rem, #b9e8ec 0.7rem 1.4rem);
		border: 2px solid #3f9aa8;
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.65);
		box-sizing: border-box;
		z-index: 1;
	}

	.sk-chest {
		position: absolute;
		left: 50%;
		bottom: 0;
		display: block;
		width: 7.6rem;
		height: 3.6rem;
		transform: translateX(-50%);
		border-radius: 0.5rem 0.5rem 0.7rem 0.7rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.16) 0 0.14rem,
				transparent 0.14rem 2.5rem
			),
			linear-gradient(180deg, #dfa968, #c98f4e);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 242, 215, 0.5),
			0 0.25rem 0 rgba(120, 75, 30, 0.24);
		box-sizing: border-box;
		z-index: 2;
	}

	.sk-lid {
		position: absolute;
		left: 50%;
		bottom: 2.9rem;
		display: block;
		width: 7.9rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border-radius: 1.4rem 1.4rem 0.35rem 0.35rem;
		border: 3px solid #a66f38;
		background: linear-gradient(180deg, #f0c283, #d49a5b);
		box-shadow: inset 0 0.16rem 0 rgba(255, 246, 225, 0.6);
		box-sizing: border-box;
		transition: transform 180ms ease;
		z-index: 3;
	}

	.sk-bin.hot .sk-lid {
		transform: translateX(-50%) translateY(-0.45rem) rotate(-3deg);
	}

	.sk-bin.good .sk-lid {
		transform: translateX(-50%) translateY(-0.6rem) rotate(-4deg);
	}

	.sk-lock {
		position: absolute;
		left: 50%;
		bottom: 1.5rem;
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		transform: translateX(-50%);
		z-index: 4;
	}

	.sk-collection {
		position: absolute;
		left: 50%;
		bottom: 2.2rem;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.08rem;
		width: 5.2rem;
		height: 1.75rem;
		transform: translateX(-50%);
		pointer-events: none;
		z-index: 5;
	}

	.viz-keep .sk-collection {
		bottom: 2.7rem;
		z-index: 2;
	}

	.sk-mini {
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		padding: 0.06rem;
		border-radius: 0.42rem;
		border: 2px solid #fffdf7;
		background: #fff7e8;
		box-shadow: 0 0.12rem 0.22rem rgba(70, 45, 20, 0.22);
		box-sizing: border-box;
		flex: none;
	}

	.sk-mini.good {
		border-color: #4f9f4a;
		animation: wash-mini-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
	}

	.sk-label {
		display: inline-flex;
		align-items: center;
		gap: 0.28rem;
		padding: 0.18rem 0.65rem 0.18rem 0.32rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 2px solid #d9b889;
		color: #5a3b24;
		font-size: 0.95rem;
		font-weight: 800;
		line-height: 1.15;
		box-shadow: 0 0.15rem 0 rgba(90, 60, 25, 0.18);
		transition:
			border-color 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.sk-label-icon {
		display: grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
	}

	.sk-bin.hint .sk-label {
		background: #fff3d6;
		border-color: #f5a623;
		box-shadow: 0 0 0 0.3rem rgba(245, 166, 35, 0.38);
		animation: sk-hint-pulse 0.95s ease-in-out infinite;
	}

	.sk-bin.hot .sk-label {
		background: #fff3d6;
		border-color: #f5a623;
		box-shadow: 0 0 0 0.28rem rgba(245, 166, 35, 0.34);
	}

	.sk-bin.good .sk-label {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow: 0 0 0 0.26rem rgba(111, 191, 115, 0.34);
	}

	.sk-bin.wrong .sk-label {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.sk-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.sk-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: wash-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.sk-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.sk-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.sk-ghost {
		position: fixed;
		z-index: 95;
		display: grid;
		place-items: center;
		width: 5.4rem;
		height: 5.4rem;
		padding: 0.42rem;
		border-radius: 1rem;
		border: 3px solid #c98f4e;
		background: #fffdf7;
		box-shadow: 0 0.7rem 1.2rem rgba(50, 35, 15, 0.32);
		transform: translate(-50%, -50%) rotate(-5deg) scale(1.05);
		pointer-events: none;
		box-sizing: border-box;
	}

	.sk-ghost-art {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
	}

	.sk-feedback {
		margin: 0.55rem 0 0.15rem;
	}

	.sk-hint {
		margin-top: 0.85rem;
	}

	.sk-win-art {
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

	.sk-win-cue {
		display: grid;
		place-items: center;
		width: 4.4rem;
		height: 4.4rem;
	}

	.sk-win-cue :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.sk-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.55rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.sk-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	@keyframes wash-spark {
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

	@keyframes wash-mini-pop {
		0% {
			transform: scale(0.4);
			opacity: 0.4;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes sk-cloud-drift {
		0%,
		100% {
			transform: translateX(0);
		}
		50% {
			transform: translateX(5px);
		}
	}

	@keyframes sk-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.42rem) scale(1.07);
		}
	}

	@keyframes sk-shake {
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

	@keyframes sk-look-pulse {
		0%,
		100% {
			opacity: 0.7;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes sk-hint-pulse {
		0%,
		100% {
			opacity: 0.7;
		}
		50% {
			opacity: 1;
		}
	}

	@media (max-width: 640px) {
		.sk-prompt {
			font-size: 1.6rem;
		}
		.sk-help-line {
			font-size: 0.86rem;
		}
		.sk-stage {
			min-height: 26rem;
			padding: 0.9rem 0.45rem 0.75rem;
		}
		.sk-window {
			left: 0.5rem;
			top: 0.6rem;
			width: 3.4rem;
			height: 4rem;
			border-width: 0.32rem;
		}
		.sk-sun {
			right: 0.3rem;
			top: 0.3rem;
			width: 0.95rem;
			height: 0.95rem;
		}
		.sk-cloud.c1 {
			left: 0.2rem;
			top: 1.45rem;
			width: 1.15rem;
			height: 0.52rem;
		}
		.sk-cloud.c2 {
			left: 1.1rem;
			top: 2.3rem;
			width: 0.9rem;
			height: 0.46rem;
		}
		.sk-frame::after {
			left: -1.75rem;
			width: 3.75rem;
		}
		.sk-shelf {
			right: 0.45rem;
			top: 1.8rem;
			width: 6.4rem;
			transform: scale(0.82);
			transform-origin: right top;
		}
		.sk-plant {
			left: 0.55rem;
			bottom: 0.65rem;
			transform: scale(0.74);
			transform-origin: bottom left;
		}
		.sk-rug {
			bottom: 0.4rem;
			height: 3.8rem;
		}
		.sk-scene-card {
			margin-top: 2.7rem;
			width: 7rem;
			height: 6.8rem;
		}
		.sk-scene-art {
			width: 5.4rem;
			height: 5.2rem;
		}
		.sk-bins {
			gap: 0.8rem;
			margin-top: auto;
			padding-bottom: 0.25rem;
		}
		.sk-bin {
			padding: 0.15rem 0.15rem;
		}
		.sk-bin-viz {
			width: 6.7rem;
			height: 4.9rem;
			transform: scale(0.88);
			transform-origin: bottom center;
		}
		.sk-basket {
			width: 6.1rem;
			height: 3.5rem;
		}
		.sk-chest {
			width: 6.4rem;
			height: 3.15rem;
		}
		.sk-lid {
			width: 6.7rem;
			bottom: 2.55rem;
			height: 1.3rem;
		}
		.sk-lock {
			bottom: 1.25rem;
		}
		.sk-collection {
			bottom: 1.95rem;
			width: 4.6rem;
			height: 1.5rem;
		}
		.viz-keep .sk-collection {
			bottom: 2.35rem;
		}
		.sk-mini {
			width: 1.5rem;
			height: 1.5rem;
		}
		.sk-cloth {
			width: 4.4rem;
			height: 1.7rem;
			bottom: 2.3rem;
		}
		.sk-handle {
			width: 1.8rem;
			height: 2.1rem;
		}
		.sk-label {
			font-size: 0.82rem;
			padding: 0.14rem 0.5rem 0.14rem 0.26rem;
		}
		.sk-label-icon {
			width: 1.25rem;
			height: 1.25rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.sk-pip,
		.sk-bin,
		.sk-bin-viz,
		.sk-lid,
		.sk-scene-card,
		.sk-label {
			transition: none;
		}
		.sk-spark,
		.sk-cloud,
		.sk-mini.good,
		.sk-bin.good .sk-bin-viz,
		.sk-bin.wrong .sk-bin-viz,
		.sk-bin.hint .sk-label,
		.sk-stage.look::after {
			animation: none;
		}
		.sk-burst {
			display: none;
		}
		.sk-ghost {
			transform: translate(-50%, -50%);
		}
	}
</style>
