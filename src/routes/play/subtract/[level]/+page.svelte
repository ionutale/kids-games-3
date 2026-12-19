<script lang="ts">
	/**
	 * Take some away — Golden orchard basket.
	 * A golden storybook orchard turns subtraction into a take-away picnic: fruit
	 * sits in a wooden tray and a wicker basket waits beside it, with a hanging
	 * "Take away N" sign. Drag or tap fruit into the basket until it is full —
	 * the woven lid swings shut with a honey ✓ ribbon — then tap the wooden price
	 * tag for how many fruit are left. A wrong tag wobbles coral and locks for
	 * 900 ms; the right tag hops green, the basket cheers, six sparks burst and
	 * the honey pip fills after the hold.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		MAX_SUBTRACT_LEVEL,
		SUBTRACT_ROUNDS_PER_LEVEL,
		getSubtractLevel,
		makeRemainOptions,
		pickDifferences,
		remainOf,
		type Difference
	} from '#lib/subtract.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const BOUNCE_MS = 330;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	let problems = $state<Difference[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let options = $state<number[]>([]);
	let taken = $state<string[]>([]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<number | null>(null);
	let rightValue = $state<number | null>(null);
	let bounce = $state(false);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	let dragToken = $state<string | null>(null);
	let dragActive = $state(false);
	let hover = $state(false);
	let ghost = $state<{ x: number; y: number } | null>(null);
	let pointerId = -1;
	let startX = 0;
	let startY = 0;
	let moved = false;
	let suppressClick = false;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let advanceTimer: ReturnType<typeof setTimeout> | null = null;
	let bounceTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getSubtractLevel(levelNumber));
	const current = $derived(problems !== null ? (problems[roundIndex] ?? null) : null);
	const remain = $derived(current ? remainOf(current) : 0);
	const takenCount = $derived(taken.length);
	const ready = $derived(current !== null && takenCount >= current.taken);
	const busy = $derived(feedback !== null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const look = $derived(stage === 1 && feedback === null && !won && current !== null);
	const hintChoice = $derived(
		stage === 2 && feedback === null && !won && current !== null ? remain : null
	);
	const available = $derived(
		current ? tokensOf(current.start).filter((token) => !taken.includes(token)) : []
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/subtract', { locale }));
	const nextHref = $derived(localizeHref(`/play/subtract/${levelNumber + 1}`, { locale }));

	function tokensOf(count: number): string[] {
		return Array.from({ length: count }, (_, i) => `F${i}`);
	}
	function tokenIndex(token: string): number {
		return Number(token.slice(1));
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
	function clearBounceTimer(): void {
		if (bounceTimer) {
			clearTimeout(bounceTimer);
			bounceTimer = null;
		}
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearWrongTimer();
		clearAdvanceTimer();
		clearBounceTimer();
	}
	function resetDrag(): void {
		pointerId = -1;
		moved = false;
		dragActive = false;
		dragToken = null;
		hover = false;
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
		if (!config || problems === null || current === null) return;
		clearBounceTimer();
		bounce = false;
		resetDrag();
		options = makeRemainOptions(config, current);
		taken = [];
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}
	function startLevel(): void {
		if (!config) return;
		clearTimers();
		problems = pickDifferences(config);
		roundIndex = 0;
		pips = Array.from({ length: SUBTRACT_ROUNDS_PER_LEVEL }, () => false);
		feedback = null;
		wrongValue = null;
		rightValue = null;
		bounce = false;
		won = false;
		resetDrag();
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		problems = null;
		roundIndex = 0;
		pips = [false, false, false];
		options = [];
		taken = [];
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongValue = null;
		rightValue = null;
		bounce = false;
		won = false;
		resetDrag();
		unlocked = isLevelOpen(loadProgress(localStorage)['subtract'].cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config && syncedLevel !== levelNumber) {
			syncedLevel = levelNumber;
			decide();
		}
	});

	function decide(): void {
		syncLevel();
	}

	function askForHelp(): void {
		if (won || problems === null || current === null || busy) return;
		manualHints += 1;
		poke();
	}

	function takeFruit(token: string): void {
		if (won || problems === null || current === null || busy || ready || taken.includes(token)) {
			return;
		}
		poke();
		taken = [...taken, token];
		clearBounceTimer();
		bounce = true;
		bounceTimer = setTimeout(() => {
			bounceTimer = null;
			if (alive) bounce = false;
		}, BOUNCE_MS);
	}
	function onFruitDown(event: PointerEvent, token: string): void {
		if (won || problems === null || current === null || busy || ready || taken.includes(token)) {
			return;
		}
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		pointerId = event.pointerId;
		startX = event.clientX;
		startY = event.clientY;
		dragToken = token;
		moved = false;
		dragActive = false;
		hover = false;
		ghost = null;
	}
	function onPointerMove(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId || !dragToken) return;
		if (!moved) {
			if (Math.hypot(event.clientX - startX, event.clientY - startY) < 8) return;
			moved = true;
			dragActive = true;
		}
		ghost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		hover = !!under?.closest?.('.go-basket');
	}
	function onPointerUp(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		const token = dragToken;
		const wasMoved = moved;
		const over = hover;
		resetDrag();
		if (wasMoved) {
			suppressClick = true;
			setTimeout(() => {
				suppressClick = false;
			}, 0);
			if (over && token) takeFruit(token);
		}
	}
	function onPointerCancel(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		resetDrag();
	}
	function onFruitClick(token: string): void {
		if (suppressClick) return;
		takeFruit(token);
	}

	function answer(value: number): void {
		if (won || problems === null || current === null || busy || !ready) return;
		poke();
		const snapshot = problems;
		if (value === remain) {
			wrongValue = null;
			rightValue = value;
			feedback = 'correct';
			playSfx('correct');
			clearAdvanceTimer();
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
					clearBounceTimer();
					bounce = false;
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'subtract', levelNumber);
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

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.subtract_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="go-prompt">…</p>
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
			{#if current && problems}
				<div class="go-wrap">
					<p class="go-prompt">{m.subtract_name()}</p>
					<p class="go-help-line">{m.subtract_orchard_help()}</p>
					<div class="go-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="go-pip" class:full={done}></span>
						{/each}
					</div>

					<div class="go-stage" data-feedback={feedback ?? ''} data-round={roundIndex + 1}>
						<span class="go-sky" aria-hidden="true"></span>
						<span class="go-sun" aria-hidden="true"></span>
						<span class="go-cloud c1" aria-hidden="true"></span>
						<span class="go-cloud c2" aria-hidden="true"></span>
						<span class="go-hill back" aria-hidden="true"></span>
						<span class="go-hill front" aria-hidden="true"></span>
						<span class="go-grass" aria-hidden="true"></span>
						<span class="go-tree left" aria-hidden="true">
							<i class="go-trunk"></i><i class="go-canopy c1"></i><i class="go-canopy c2"></i><i
								class="go-canopy c3"
							></i><i class="go-apple a1"></i><i class="go-apple a2"></i><i class="go-apple a3"></i>
						</span>
						<span class="go-tree right" aria-hidden="true">
							<i class="go-trunk"></i><i class="go-canopy c1"></i><i class="go-canopy c2"></i><i
								class="go-canopy c3"
							></i><i class="go-apple a1"></i><i class="go-apple a2"></i><i class="go-apple a3"></i>
						</span>
						<span class="go-fence" aria-hidden="true"></span>
						<span class="go-tuft t1" aria-hidden="true"></span>
						<span class="go-tuft t2" aria-hidden="true"></span>
						<span class="go-tuft t3" aria-hidden="true"></span>
						<span class="go-tuft t4" aria-hidden="true"></span>
						<i class="go-flower f1" aria-hidden="true"></i>
						<i class="go-flower f2" aria-hidden="true"></i>
						<i class="go-flower f3" aria-hidden="true"></i>
						<i class="go-flower f4" aria-hidden="true"></i>
						<i class="go-flower f5" aria-hidden="true"></i>
						<span class="go-leaf l1" aria-hidden="true"></span>
						<span class="go-leaf l2" aria-hidden="true"></span>
						<span class="go-blanket" aria-hidden="true"></span>

						<div class="go-order">
							<span class="go-order-label">{m.subtract_order_label()}</span>
							<strong class="go-order-num">{current.taken}</strong>
							<span class="go-order-dots" aria-hidden="true">
								{#each Array.from({ length: current.taken }, (_, i) => i) as i (i)}
									<i class="go-order-dot" class:full={i < takenCount}></i>
								{/each}
							</span>
						</div>

						<div class="go-play">
							<div class="go-tray">
								<div class="go-fruits">
									{#each available as token (token)}
										{@const idx = tokenIndex(token)}
										<button
											class="go-fruit"
											class:dim={dragActive && dragToken === token}
											data-token={token}
											type="button"
											disabled={ready || busy}
											aria-label={m.subtract_name()}
											onpointerdown={(event) => onFruitDown(event, token)}
											onclick={() => onFruitClick(token)}
										>
											<FruitArt fruit={config.fruit} i={idx} />
										</button>
									{/each}
								</div>
							</div>
							<div
								class="go-basket"
								class:hot={dragActive && hover}
								class:bounce
								class:full={ready}
								class:good={feedback === 'correct' && rightValue !== null}
								class:look
							>
								<span class="go-basket-handle" aria-hidden="true"></span>
								<span class="go-basket-body" aria-hidden="true"></span>
								<span class="go-basket-fruits" aria-hidden="true">
									{#each taken as token, index (token)}
										<span class="go-mini" style={`--d:${index * 45}ms`}>
											<FruitArt fruit={config.fruit} i={tokenIndex(token)} />
										</span>
									{/each}
								</span>
								<span class="go-basket-rim" aria-hidden="true"></span>
								<span class="go-lid" class:open={!ready} aria-hidden="true"></span>
								{#if ready}
									<span class="go-ribbon" aria-hidden="true">✓</span>
								{/if}
								<span class="go-basket-count">{takenCount} / {current.taken}</span>
								{#if feedback === 'correct' && rightValue !== null}
									<span class="go-burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="go-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{/if}
							</div>
						</div>

						<div class="go-tags" role="group" aria-label={m.subtract_prompt()}>
							{#each options as option (option)}
								<button
									class="go-tag"
									class:good={feedback === 'correct' && rightValue === option}
									class:wrong={feedback === 'wrong' && wrongValue === option}
									class:hint={hintChoice === option}
									data-value={option}
									type="button"
									disabled={!ready || busy}
									aria-label={String(option)}
									onclick={() => answer(option)}
								>
									<span class="go-tag-hole" aria-hidden="true"></span>
									<span class="go-tag-num">{option}</span>
								</button>
							{/each}
						</div>
					</div>

					<p
						class="feedback go-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if stage >= 1 && feedback !== 'correct'}
						<div class="hint-box go-hint">
							{#if stage === 1}
								{m.subtract_orchard_hint()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="go-prompt">…</p>
			{/if}
		{:else}
			<Confetti />
			<div class="win">
				<div class="go-win-art" aria-hidden="true">
					<span class="go-win-cue"><FruitArt fruit="apple" /></span>
					<span class="go-win-cue"><FruitArt fruit="watermelon" /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="go-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_SUBTRACT_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_SUBTRACT_LEVEL}
						<a class="btn" href={nextHref}>{m.nextLevel()}</a>
					{/if}
					<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
					<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
				</div>
			</div>
		{/if}
	</div>
{/if}

{#if ghost && dragActive && dragToken && config}
	<span class="go-ghost" style={`left:${ghost.x}px; top:${ghost.y}px;`} aria-hidden="true">
		<FruitArt fruit={config.fruit} i={tokenIndex(dragToken)} />
	</span>
{/if}

<svelte:window
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
/>

<style>
	.go-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.go-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.go-help-line {
		margin: 0 auto 0.35rem;
		max-width: 35rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}

	.go-pips {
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

	.go-pip {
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

	.go-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.go-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 900;
	}

	/* ── Golden orchard basket stage ───────────────────────────────────────── */
	.go-stage {
		position: relative;
		min-height: 30rem;
		padding: 0.75rem 0.8rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #dff0fb;
	}

	.go-sky {
		position: absolute;
		inset: 0 0 48% 0;
		background: linear-gradient(180deg, #cbe9fc 0%, #fff2dd 92%);
		pointer-events: none;
		z-index: 0;
	}

	.go-sun {
		position: absolute;
		right: 1.35rem;
		top: 0.8rem;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
		box-shadow:
			0 0 0 0.45rem rgba(255, 226, 130, 0.4),
			0 0 0 0.95rem rgba(255, 226, 130, 0.18);
		z-index: 1;
		pointer-events: none;
	}

	.go-cloud {
		position: absolute;
		width: 3.3rem;
		height: 1.3rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			1rem 0.15rem 0 -0.08rem #ffffff,
			-0.8rem 0.2rem 0 -0.18rem #ffffff;
		opacity: 0.92;
		animation: go-cloud-drift 9s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.go-cloud.c1 {
		left: 1.2rem;
		top: 3.2rem;
	}

	.go-cloud.c2 {
		right: 5.6rem;
		top: 2.1rem;
		width: 2.6rem;
		height: 1.05rem;
		animation-duration: 11s;
		animation-direction: alternate-reverse;
	}

	.go-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.go-hill.back {
		top: 31%;
		height: 27%;
		background: linear-gradient(180deg, #b9e29c, #96d47e);
		z-index: 0;
	}

	.go-hill.front {
		top: 37%;
		height: 24%;
		background: linear-gradient(180deg, #98d77f, #7cc96a);
		z-index: 0;
	}

	.go-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 48%;
		background: linear-gradient(180deg, #8ed27a, #66b55a);
		z-index: 0;
		pointer-events: none;
	}

	.go-tree {
		position: absolute;
		width: 4.6rem;
		height: 7.2rem;
		z-index: 1;
		pointer-events: none;
	}

	.go-tree.left {
		left: 0.35rem;
		top: 3.9rem;
	}

	.go-tree.right {
		right: 0.35rem;
		top: 4.1rem;
		transform: scaleX(-1);
	}

	.go-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.72rem;
		height: 2.7rem;
		margin-left: -0.36rem;
		border-radius: 0.3rem;
		background: linear-gradient(90deg, #b07a45, #8a5a2b 60%, #6f451f);
	}

	.go-canopy {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 32%, #a9e08d 0 35%, #6fc45f 70%, #56aa4c 100%);
		box-shadow: inset -0.2rem -0.25rem 0 rgba(50, 120, 45, 0.18);
	}

	.go-canopy.c1 {
		left: 0.35rem;
		top: 0.2rem;
		width: 3.2rem;
		height: 3rem;
	}

	.go-canopy.c2 {
		right: 0.15rem;
		top: 0.9rem;
		width: 2.6rem;
		height: 2.5rem;
	}

	.go-canopy.c3 {
		left: 1.15rem;
		top: 2.2rem;
		width: 2.6rem;
		height: 2.3rem;
	}

	.go-apple {
		position: absolute;
		width: 0.44rem;
		height: 0.44rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ff8a7c, #e4574f 70%);
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.55);
	}

	.go-apple.a1 {
		left: 1.1rem;
		top: 1.1rem;
	}

	.go-apple.a2 {
		right: 1.15rem;
		top: 1.9rem;
	}

	.go-apple.a3 {
		left: 2.2rem;
		top: 3.15rem;
	}

	.go-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 46%;
		height: 2.2rem;
		background:
			repeating-linear-gradient(90deg, #fff8ea 0 0.56rem, transparent 0.56rem 1.14rem),
			linear-gradient(180deg, transparent 0 0.42rem, #ecd5af 0.42rem 0.66rem, transparent 0.66rem);
		opacity: 0.94;
		z-index: 1;
		pointer-events: none;
	}

	.go-blanket {
		position: absolute;
		left: 7%;
		right: 7%;
		top: 40%;
		bottom: 22%;
		border-radius: 1.2rem;
		background: repeating-conic-gradient(#f4cfc7 0% 25%, #fff6ee 0% 50%) 0 0 / 1.9rem 1.9rem;
		border: 3px solid #fff1e4;
		box-shadow: 0 0.4rem 0.9rem rgba(60, 80, 40, 0.18);
		transform: rotate(-1.2deg);
		opacity: 0.97;
		z-index: 1;
		pointer-events: none;
	}

	.go-tuft {
		position: absolute;
		width: 1.25rem;
		height: 0.72rem;
		background:
			radial-gradient(circle at 24% 100%, #4f9f4a 0 46%, transparent 47%),
			radial-gradient(circle at 55% 100%, #5fb158 0 56%, transparent 57%),
			radial-gradient(circle at 82% 100%, #4f9f4a 0 42%, transparent 43%);
		z-index: 2;
		pointer-events: none;
	}

	.go-tuft.t1 {
		left: 0.9rem;
		bottom: 1.1rem;
	}

	.go-tuft.t2 {
		right: 1.1rem;
		bottom: 1.6rem;
	}

	.go-tuft.t3 {
		left: 3.4rem;
		bottom: 4.3rem;
	}

	.go-tuft.t4 {
		right: 3.6rem;
		bottom: 4.8rem;
	}

	.go-flower {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow: 0 0 0 2px #ffd66e;
		z-index: 2;
		pointer-events: none;
	}

	.go-flower.f1 {
		left: 2.2rem;
		bottom: 2.6rem;
	}

	.go-flower.f2 {
		right: 2.6rem;
		bottom: 3.2rem;
	}

	.go-flower.f3 {
		left: 5.4rem;
		bottom: 1.5rem;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.go-flower.f4 {
		right: 5.8rem;
		bottom: 1.8rem;
		box-shadow: 0 0 0 2px #a9d3e6;
	}

	.go-flower.f5 {
		left: 1.6rem;
		bottom: 5.4rem;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.go-leaf {
		position: absolute;
		width: 1.05rem;
		height: 0.52rem;
		border-radius: 0 100% 0 100%;
		background: linear-gradient(135deg, #ffd06a, #e6962d);
		opacity: 0.9;
		animation: go-leaf-sway 3.6s ease-in-out infinite alternate;
		z-index: 2;
		pointer-events: none;
	}

	.go-leaf.l1 {
		right: 6.4rem;
		top: 6.4rem;
		transform: rotate(24deg);
	}

	.go-leaf.l2 {
		left: 6.2rem;
		top: 10.4rem;
		transform: rotate(-32deg);
		animation-duration: 4.4s;
		animation-direction: alternate-reverse;
	}

	.go-order {
		position: relative;
		z-index: 5;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		margin-top: 0.1rem;
		padding: 0.24rem 0.7rem 0.24rem 0.8rem;
		border-radius: 999px;
		background: #fffaf0;
		border: 2px solid #c89355;
		box-shadow:
			0 0.2rem 0 #a66f38,
			0 0.3rem 0.5rem rgba(90, 55, 20, 0.18);
		color: #6b4726;
		font-size: 0.8rem;
		font-weight: 800;
		line-height: 1;
	}

	.go-order::before,
	.go-order::after {
		content: '';
		position: absolute;
		top: -0.7rem;
		width: 2px;
		height: 0.7rem;
		background: #b07a3a;
	}

	.go-order::before {
		left: 22%;
		transform: rotate(16deg);
	}

	.go-order::after {
		right: 22%;
		transform: rotate(-16deg);
	}

	.go-order-num {
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: #f5a623;
		color: #ffffff;
		font-size: 1.05rem;
		line-height: 1;
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.4);
	}

	.go-order-dots {
		display: flex;
		gap: 0.22rem;
	}

	.go-order-dot {
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		border: 2px dashed #d9a35c;
		background: #fffaf0;
		box-sizing: border-box;
	}

	.go-order-dot.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
	}

	.go-play {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.95rem;
		width: 100%;
		margin-top: 3.1rem;
	}

	.go-tray {
		position: relative;
		flex: none;
		min-width: 8.8rem;
		max-width: 14.5rem;
		min-height: 7rem;
		padding: 0.7rem 0.6rem 0.6rem;
		border-radius: 1rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.14) 0 0.13rem,
				transparent 0.13rem 2.1rem
			),
			linear-gradient(180deg, #efbd7c, #d59a55);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 210, 0.5),
			0 0.28rem 0 rgba(90, 55, 20, 0.24);
		box-sizing: border-box;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.go-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.16rem;
		max-width: 12.4rem;
		min-height: 4.6rem;
	}

	.go-fruit {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.35rem;
		height: 2.35rem;
		padding: 0;
		border: 0;
		border-radius: 0.6rem;
		background: transparent;
		cursor: pointer;
		touch-action: none;
		transition:
			transform 130ms ease,
			background 130ms ease,
			opacity 130ms ease;
	}

	.go-fruit:hover:not(:disabled) {
		transform: translateY(-0.16rem) scale(1.06);
		background: rgba(255, 253, 247, 0.35);
	}

	.go-fruit:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.go-fruit:disabled {
		cursor: default;
	}

	.go-fruit.dim {
		opacity: 0.28;
	}

	.go-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.go-basket {
		position: relative;
		z-index: 4;
		flex: none;
		width: 11.2rem;
		height: 8.5rem;
		transition:
			transform 160ms ease,
			filter 160ms ease;
	}

	.go-basket.look {
		animation: go-look-pulse 1.2s ease-in-out infinite;
	}

	.go-basket.hot {
		transform: translateY(-0.2rem) scale(1.04);
		filter: drop-shadow(0 0 0.45rem rgba(245, 166, 35, 0.65));
	}

	.go-basket.hot .go-basket-rim {
		border-color: #f5a623;
		box-shadow: 0 0 0 0.22rem rgba(245, 166, 35, 0.42);
	}

	.go-basket.bounce {
		animation: go-basket-bounce 330ms ease;
	}

	.go-basket.full .go-basket-rim {
		border-color: #4f9f4a;
		background: linear-gradient(180deg, #cdeec6, #9cd694);
	}

	.go-basket.good {
		filter: drop-shadow(0 0 0.4rem rgba(111, 191, 115, 0.6));
	}

	.go-basket.good .go-basket-rim {
		border-color: #4f9f4a;
		background: linear-gradient(180deg, #cdeec6, #9cd694);
	}

	.go-basket-handle {
		position: absolute;
		left: 24%;
		right: 24%;
		top: 1%;
		height: 3.6rem;
		border: 0.32rem solid #9c642f;
		border-bottom: 0;
		border-radius: 999px 999px 0 0;
		z-index: 1;
		box-sizing: border-box;
	}

	.go-basket-body {
		position: absolute;
		left: 6%;
		right: 6%;
		top: 25%;
		bottom: 3%;
		border-radius: 0.7rem 0.7rem 1.6rem 1.6rem;
		background:
			repeating-linear-gradient(90deg, rgba(120, 75, 30, 0.25) 0 0.16rem, transparent 0.16rem 1rem),
			repeating-linear-gradient(
				0deg,
				rgba(120, 75, 30, 0.2) 0 0.14rem,
				transparent 0.14rem 0.82rem
			),
			linear-gradient(180deg, #e9b26d, #bc7f3f);
		border: 3px solid #8f5a2b;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 238, 205, 0.55),
			0 0.35rem 0 rgba(80, 48, 18, 0.25);
		box-sizing: border-box;
		z-index: 0;
	}

	.go-basket-rim {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 21%;
		height: 1.05rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #f2c589, #cf9653);
		border: 3px solid #8f5a2b;
		box-shadow: 0 0.12rem 0 rgba(90, 55, 20, 0.25);
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease,
			background 160ms ease;
		z-index: 2;
	}

	.go-basket-fruits {
		position: absolute;
		left: 10%;
		right: 10%;
		top: 3%;
		height: 50%;
		display: flex;
		flex-wrap: wrap;
		align-content: flex-end;
		justify-content: center;
		gap: 0.04rem;
		z-index: 3;
		pointer-events: none;
	}

	.go-mini {
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		animation: go-pop 280ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
		animation-delay: var(--d, 0ms);
	}

	.go-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.go-lid {
		position: absolute;
		left: 11%;
		right: 11%;
		top: 12%;
		height: 1.55rem;
		z-index: 4;
		border-radius: 50%;
		border: 3px solid #8f5a2b;
		background: repeating-linear-gradient(90deg, #efc386 0 0.38rem, #cf9653 0.38rem 0.76rem);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 240, 210, 0.5),
			0 0.14rem 0 rgba(80, 48, 18, 0.2);
		transform-origin: 50% 85%;
		transition:
			transform 220ms cubic-bezier(0.3, 1.35, 0.55, 1),
			opacity 160ms ease;
		box-sizing: border-box;
		pointer-events: none;
	}

	.go-lid.open {
		opacity: 0;
		transform: translateY(-1.15rem) scale(0.7);
	}

	.go-basket.hot .go-lid.open {
		opacity: 0;
		transform: translateY(-1.3rem) scale(0.72) rotate(-8deg);
	}

	.go-ribbon {
		position: absolute;
		left: 50%;
		top: 2%;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 50%;
		background: #ffd66e;
		border: 2.5px solid #e0ac3e;
		color: #7a4a12;
		font-size: 1rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.16rem 0 rgba(120, 70, 15, 0.25);
		animation: go-pop 280ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
		pointer-events: none;
	}

	.go-basket-count {
		position: absolute;
		left: 50%;
		bottom: 0.55rem;
		transform: translateX(-50%);
		z-index: 5;
		padding: 0.1rem 0.55rem;
		border-radius: 999px;
		background: #fff7ea;
		border: 2px solid #8f5a2b;
		color: #6b411c;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1.2;
		white-space: nowrap;
	}

	.go-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.go-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: go-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.go-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.go-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.go-tags {
		position: relative;
		z-index: 4;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.85rem;
		margin-top: auto;
		padding-bottom: 0.1rem;
	}

	.go-tag {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.75rem;
		height: 3.6rem;
		padding: 0.2rem 0 0;
		border-radius: 46% 46% 42% 42% / 38% 38% 56% 56%;
		border: 3px solid #b98548;
		background: linear-gradient(180deg, #f6cf98, #e2aa66);
		color: #5a3b24;
		font: inherit;
		font-size: 1.85rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 246, 230, 0.7),
			0 0.26rem 0 #9c642f,
			0 0.4rem 0.55rem rgba(70, 45, 20, 0.2);
		cursor: pointer;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.go-tag:disabled {
		cursor: default;
		opacity: 0.55;
	}

	.go-tag:not(:disabled):hover {
		transform: translateY(-0.14rem);
	}

	.go-tag:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.go-tag.hint {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff8ea, #ffe9bf);
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.28rem rgba(245, 166, 35, 0.38),
			0 0.26rem 0 #b97b3c;
		animation: go-hint-pulse 0.95s ease-in-out infinite;
	}

	.go-tag.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.32),
			0 0.26rem 0 #4f9f4a;
		animation: go-good-hop 420ms ease;
	}

	.go-tag.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.26rem 0 #c0453e;
		animation: go-shake 420ms ease;
	}

	.go-tag-hole {
		position: absolute;
		top: 0.34rem;
		left: 50%;
		transform: translateX(-50%);
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 50%;
		background: #9c642f;
		box-shadow: inset 0 0.08rem 0.12rem rgba(60, 35, 10, 0.5);
	}

	.go-tag-num {
		margin-top: 0.3rem;
	}

	.go-ghost {
		position: fixed;
		z-index: 96;
		display: grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		padding: 0.22rem;
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid #e2c79b;
		box-shadow: 0 0.3rem 0.4rem rgba(60, 45, 20, 0.28);
		transform: translate(-50%, -50%) rotate(-4deg);
		pointer-events: none;
		box-sizing: border-box;
	}

	.go-ghost :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		animation: none;
	}

	.go-feedback {
		margin: 0.55rem 0 0.15rem;
	}

	.go-hint {
		margin-top: 0.85rem;
	}

	.go-win-art {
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

	.go-win-cue {
		display: grid;
		place-items: center;
		width: 4.4rem;
		height: 4.4rem;
	}

	.go-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.go-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.55rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.go-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	@keyframes go-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.6rem);
		}
	}

	@keyframes go-leaf-sway {
		from {
			translate: 0 0;
		}
		to {
			translate: 0.45rem 0.55rem;
			rotate: 18deg;
		}
	}

	@keyframes go-spark {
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

	@keyframes go-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.32rem) scale(1.08);
		}
	}

	@keyframes go-shake {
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

	@keyframes go-pop {
		0% {
			opacity: 0;
			transform: translateY(-0.45rem) scale(0.4);
		}
		65% {
			opacity: 1;
			transform: translateY(0.04rem) scale(1.12);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	@keyframes go-basket-bounce {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.25rem) scale(1.06);
		}
		70% {
			transform: translateY(0.04rem) scale(0.98);
		}
	}

	@keyframes go-look-pulse {
		0%,
		100% {
			filter: drop-shadow(0 0 0.12rem rgba(245, 166, 35, 0.35));
		}
		50% {
			filter: drop-shadow(0 0 0.5rem rgba(245, 166, 35, 0.85));
		}
	}

	@keyframes go-hint-pulse {
		0%,
		100% {
			opacity: 0.75;
		}
		50% {
			opacity: 1;
		}
	}

	@media (max-width: 640px) {
		.go-prompt {
			font-size: 1.6rem;
		}
		.go-help-line {
			font-size: 0.86rem;
		}
		.go-stage {
			min-height: 28rem;
			padding: 0.65rem 0.3rem 0.55rem;
		}
		.go-sun {
			right: 0.9rem;
			top: 0.75rem;
			width: 2.1rem;
			height: 2.1rem;
		}
		.go-cloud.c1 {
			left: 0.8rem;
			top: 2.5rem;
			width: 2.4rem;
			height: 0.95rem;
		}
		.go-cloud.c2 {
			right: 3.9rem;
			top: 2rem;
			width: 2rem;
			height: 0.82rem;
		}
		.go-tree {
			width: 3.2rem;
			height: 5.1rem;
		}
		.go-tree.left {
			left: 0.1rem;
			top: 3.6rem;
		}
		.go-tree.right {
			right: 0.1rem;
			top: 3.8rem;
		}
		.go-trunk {
			width: 0.5rem;
			height: 1.9rem;
			margin-left: -0.25rem;
		}
		.go-canopy.c1 {
			left: 0.2rem;
			top: 0.1rem;
			width: 2.25rem;
			height: 2.1rem;
		}
		.go-canopy.c2 {
			right: 0.1rem;
			top: 0.65rem;
			width: 1.8rem;
			height: 1.75rem;
		}
		.go-canopy.c3 {
			left: 0.8rem;
			top: 1.55rem;
			width: 1.8rem;
			height: 1.6rem;
		}
		.go-apple {
			width: 0.32rem;
			height: 0.32rem;
		}
		.go-apple.a1 {
			left: 0.75rem;
			top: 0.75rem;
		}
		.go-apple.a2 {
			right: 0.8rem;
			top: 1.3rem;
		}
		.go-apple.a3 {
			left: 1.5rem;
			top: 2.2rem;
		}
		.go-fence {
			top: 45%;
			height: 1.7rem;
			background:
				repeating-linear-gradient(90deg, #fff8ea 0 0.44rem, transparent 0.44rem 0.9rem),
				linear-gradient(180deg, transparent 0 0.32rem, #ecd5af 0.32rem 0.52rem, transparent 0.52rem);
		}
		.go-blanket {
			left: 3%;
			right: 3%;
			top: 41%;
			bottom: 22%;
			background-size: 1.45rem 1.45rem;
		}
		.go-leaf.l1 {
			right: 4.4rem;
			top: 5.4rem;
			width: 0.8rem;
			height: 0.4rem;
		}
		.go-leaf.l2 {
			left: 4.2rem;
			top: 8.8rem;
			width: 0.8rem;
			height: 0.4rem;
		}
		.go-order {
			font-size: 0.72rem;
			padding: 0.18rem 0.55rem;
			gap: 0.3rem;
		}
		.go-order-num {
			width: 1.45rem;
			height: 1.45rem;
			font-size: 0.9rem;
		}
		.go-order-dot {
			width: 0.6rem;
			height: 0.6rem;
		}
		.go-play {
			gap: 0.4rem;
			margin-top: 2.75rem;
		}
		.go-tray {
			min-width: 7rem;
			max-width: 10.1rem;
			min-height: 6rem;
			padding: 0.5rem 0.3rem 0.45rem;
			border-width: 2.5px;
		}
		.go-fruits {
			max-width: 9rem;
			min-height: 4rem;
			gap: 0.1rem;
		}
		.go-fruit {
			width: 1.95rem;
			height: 1.95rem;
		}
		.go-basket {
			width: 8.7rem;
			height: 6.9rem;
		}
		.go-basket-body,
		.go-basket-rim,
		.go-lid {
			border-width: 2.5px;
		}
		.go-mini {
			width: 1.6rem;
			height: 1.6rem;
		}
		.go-basket-count {
			font-size: 0.68rem;
			bottom: 0.4rem;
			border-width: 1.5px;
		}
		.go-ribbon {
			width: 1.65rem;
			height: 1.65rem;
			font-size: 0.9rem;
		}
		.go-tags {
			gap: 0.55rem;
		}
		.go-tag {
			width: 3.3rem;
			height: 3.15rem;
			font-size: 1.55rem;
			border-width: 2.5px;
		}
		.go-tag-hole {
			top: 0.26rem;
			width: 0.38rem;
			height: 0.38rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.go-pip,
		.go-fruit,
		.go-basket,
		.go-basket-rim,
		.go-lid,
		.go-tag {
			transition: none;
		}
		.go-spark,
		.go-cloud,
		.go-leaf,
		.go-basket.bounce,
		.go-basket.look,
		.go-mini,
		.go-ribbon,
		.go-tag.hint,
		.go-tag.good,
		.go-tag.wrong {
			animation: none;
		}
		.go-burst {
			display: none;
		}
		.go-ghost {
			transform: translate(-50%, -50%);
		}
	}
</style>
