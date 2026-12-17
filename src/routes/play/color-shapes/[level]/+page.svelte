<script lang="ts">
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		CRANE_SPOTS,
		MAX_SHAPE_LEVEL,
		SHAPE_ROUNDS_PER_LEVEL,
		craneNearestSpot,
		figurePhrase,
		getShapeLevel,
		makeFigureOptions,
		pickFigures,
		type Figure,
		type WordLocale
	} from '#lib/color-shapes.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import ShapeArt from '#lib/components/ShapeArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const SPARKS = [
		{ x: '-6rem', y: '-3.5rem', r: '-40deg' },
		{ x: '-4rem', y: '-5.5rem', r: '20deg' },
		{ x: '-1rem', y: '-6.5rem', r: '-15deg' },
		{ x: '2.5rem', y: '-6rem', r: '35deg' },
		{ x: '5.5rem', y: '-4.5rem', r: '-30deg' },
		{ x: '6.5rem', y: '-1rem', r: '20deg' },
		{ x: '-6rem', y: '0rem', r: '10deg' },
		{ x: '5rem', y: '2rem', r: '-20deg' }
	] as const;

	let figures = $state<Figure[] | null>(null);
	let options = $state<Figure[]>([]);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let caught = $state<Figure[]>([]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let won = $state(false);
	let alive = true;

	// Toy crane truck
	let cursor = $state(0);
	let dragging = $state(false);
	let attempts = $state(0);
	let solved = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongIndex = $state<number | null>(null);
	let scene = $state<HTMLElement | null>(null);
	let dragCleanup: (() => void) | null = null;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getShapeLevel(levelNumber));
	const current = $derived(figures !== null ? (figures[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/color-shapes', { locale }));
	const nextHref = $derived(localizeHref(`/play/color-shapes/${levelNumber + 1}`, { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);
	const phrase = $derived(
		config && current ? figurePhrase(words, locale as WordLocale, current, config.fullPrompt) : ''
	);
	const prompt = $derived(
		!config || !current
			? ''
			: config.fullPrompt
				? m.shapes_prompt_full({ phrase })
				: m.shapes_prompt_color({ phrase })
	);

	function sameFigure(a: Figure | null, b: Figure | null): boolean {
		return !!a && !!b && a.color === b.color && a.shape === b.shape;
	}

	function labelFor(figure: Figure): string {
		return figurePhrase(words, locale as WordLocale, figure, true);
	}

	function clearWrongTimer(): void {
		if (wrongTimer) {
			clearTimeout(wrongTimer);
			wrongTimer = null;
		}
	}

	function clearWrongState(): void {
		clearWrongTimer();
		if (feedback === 'wrong') {
			feedback = null;
			wrongIndex = null;
		}
	}

	function clearDrag(): void {
		if (dragCleanup) {
			dragCleanup();
			dragCleanup = null;
		}
		dragging = false;
	}

	function poke(): void {
		if (idleTimer) clearTimeout(idleTimer);
		if (won || solved) return;
		idleTimer = setTimeout(() => {
			idleHint = true;
		}, IDLE_MS);
	}

	function startRound(): void {
		if (!config || figures === null || current === null) return;
		options = makeFigureOptions(config, current);
		clearDrag();
		clearWrongTimer();
		cursor = 0;
		dragging = false;
		attempts = 0;
		solved = false;
		feedback = null;
		wrongIndex = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}

	function startLevel(): void {
		if (!config) return;
		clearDrag();
		clearWrongTimer();
		figures = pickFigures(config);
		roundIndex = 0;
		pips = Array.from({ length: SHAPE_ROUNDS_PER_LEVEL }, () => false);
		caught = [];
		won = false;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		if (idleTimer) clearTimeout(idleTimer);
		clearDrag();
		clearWrongTimer();
		alive = true;
		figures = null;
		options = [];
		roundIndex = 0;
		pips = [false, false, false];
		caught = [];
		misses = 0;
		manualHints = 0;
		idleHint = false;
		won = false;
		decided = false;
		solved = false;
		feedback = null;
		wrongIndex = null;
		cursor = 0;
		attempts = 0;
		const cleared = loadProgress(localStorage)['color-shapes'].cleared;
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
		if (won || figures === null) return;
		manualHints += 1;
		poke();
	}

	function beginDrag(event: PointerEvent): void {
		if (!config || !current || figures === null || solved || won) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		event.preventDefault();
		if (dragCleanup) clearDrag();
		const el = scene;
		if (!el) return;
		const rect = el.getBoundingClientRect();
		const pointerId = event.pointerId;
		clearWrongState();
		dragging = true;
		poke();

		const aim = (clientX: number) => {
			const fraction = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
			cursor = craneNearestSpot(fraction);
		};
		const finish = () => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onCancel);
			dragCleanup = null;
		};
		const onMove = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			if (ev.cancelable) ev.preventDefault();
			aim(ev.clientX);
		};
		const onUp = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			dragging = false;
		};
		const onCancel = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			dragging = false;
		};

		dragCleanup = finish;
		window.addEventListener('pointermove', onMove, { passive: false });
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onCancel);
	}

	function selectBlock(index: number): void {
		if (!config || !current || figures === null || solved || won) return;
		clearWrongState();
		cursor = index;
		poke();
	}

	function liftBlock(): void {
		if (!config || !current || figures === null || solved || won) return;
		const chosen = options[cursor];
		if (!chosen) return;
		clearDrag();
		clearWrongTimer();
		poke();
		attempts += 1;
		if (sameFigure(chosen, current)) {
			feedback = 'correct';
			wrongIndex = null;
			solved = true;
			playSfx('correct');
			pips = pips.map((done, index) => (index === roundIndex ? true : done));
			caught = [...caught, current];
			if (idleTimer) {
				clearTimeout(idleTimer);
				idleTimer = null;
			}
		} else {
			misses += 1;
			feedback = 'wrong';
			wrongIndex = cursor;
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				if (feedback === 'wrong') {
					feedback = null;
					wrongIndex = null;
				}
			}, WRONG_MS);
		}
	}

	function nextShape(): void {
		if (!config || !solved || won || figures === null) return;
		clearDrag();
		clearWrongTimer();
		if (roundIndex + 1 >= SHAPE_ROUNDS_PER_LEVEL) {
			won = true;
			playSfx('win');
			if (idleTimer) {
				clearTimeout(idleTimer);
				idleTimer = null;
			}
			const progress = loadProgress(localStorage);
			clearLevel(progress, 'color-shapes', levelNumber);
			saveProgress(progress, localStorage);
		} else {
			roundIndex += 1;
			startRound();
		}
	}

	onDestroy(() => {
		alive = false;
		if (idleTimer) clearTimeout(idleTimer);
		clearWrongTimer();
		clearDrag();
	});
</script>

{#snippet sparkles()}
	<span class="sparkle-layer" aria-hidden="true">
		{#each SPARKS as spot, index (index)}
			<i
				class="spark"
				style={`--dx:${spot.x}; --dy:${spot.y}; --rot:${spot.r}; animation-delay:${index * 30}ms;`}
			>
				★
			</i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.shapes_name()}</title>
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
			<div class="pips" aria-hidden="true">
				{#each pips as done, index (index)}
					<span class="pip" class:full={done}></span>
				{/each}
			</div>

			{#if current}
				<div class="crane-stage">
					<p class="crane-prompt">{prompt}</p>
					<p class="crane-help">{m.shapes_crane_help()}</p>

					<div class="crane-scene" class:solved class:dragging bind:this={scene}>
						<span class="crane-sun" aria-hidden="true"></span>
						<span class="crane-cloud c1" aria-hidden="true"></span>
						<span class="crane-cloud c2" aria-hidden="true"></span>
						<span class="crane-sand" aria-hidden="true"></span>
						<span class="crane-bucket" aria-hidden="true"></span>
						<span class="crane-spade" aria-hidden="true"></span>
						<span class="crane-beam" aria-hidden="true"></span>
						{#key attempts}
							<button
								class="crane-hook"
								class:dragging
								class:wrong={feedback === 'wrong'}
								class:solved
								class:hint-pulse={stage === 1 && !solved}
								style={`--hook-x: ${CRANE_SPOTS[cursor]}%;`}
								type="button"
								tabindex="-1"
								aria-label={m.shapes_crane_hook()}
								disabled={solved}
								onpointerdown={beginDrag}
							>
								<span class="crane-trolley" aria-hidden="true"><i></i><i></i></span>
								<span class="crane-cable" aria-hidden="true"></span>
								<span class="crane-grabber" aria-hidden="true"><i></i><i></i></span>
								{#if solved}
									<span class="crane-held" aria-hidden="true">
										<ShapeArt shape={current.shape} color={current.color} happy={true} />
									</span>
								{/if}
							</button>
						{/key}
						<div class="crane-blocks">
							{#each options as option, index (option.color + '-' + option.shape)}
								<button
									class="crane-block"
									class:cursor={cursor === index && !solved}
									class:wrong={feedback === 'wrong' && wrongIndex === index}
									class:grabbed={solved && sameFigure(option, current)}
									class:dim={solved && !sameFigure(option, current)}
									class:hint={stage === 2 && !solved && sameFigure(option, current)}
									type="button"
									disabled={solved}
									aria-label={labelFor(option)}
									aria-pressed={cursor === index}
									onclick={() => selectBlock(index)}
								>
									<ShapeArt
										shape={option.shape}
										color={option.color}
										happy={solved && sameFigure(option, current)}
										i={index}
									/>
								</button>
							{/each}
						</div>
						{#if solved}
							{@render sparkles()}
						{/if}
					</div>

					<div class="crane-controls">
						<button class="btn crane-lift" type="button" disabled={solved} onclick={liftBlock}>
							{m.shapes_crane_lift()}
						</button>
					</div>

					<div class="crane-truck" aria-hidden="true">
						<span class="crane-cab"><i class="crane-window"></i></span>
						<span class="crane-bed">
							{#each Array.from({ length: SHAPE_ROUNDS_PER_LEVEL }) as _, index (index)}
								<span class="crane-slot" class:filled={index < caught.length}>
									{#if index < caught.length}
										<span class="crane-slot-sticker">
											<ShapeArt
												shape={caught[index].shape}
												color={caught[index].color}
												happy={index === caught.length - 1 && solved}
											/>
										</span>
									{/if}
								</span>
							{/each}
						</span>
						<span class="crane-wheel crane-wheel-a"></span>
						<span class="crane-wheel crane-wheel-b"></span>
					</div>

					<p
						class="feedback"
						class:good={solved}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if solved}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if solved}
						<div class="crane-actions">
							<button class="btn" type="button" onclick={nextShape}>
								{roundIndex + 1 >= SHAPE_ROUNDS_PER_LEVEL ? m.shapes_finish() : m.shapes_next()}
							</button>
						</div>
					{/if}

					{#if !solved && stage >= 1}
						<div class="hint-box">
							{#if stage === 1}
								{m.shapes_hint_look()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{/if}
		{:else}
			<Confetti />
			<div class="win">
				<div class="win-shapes" aria-hidden="true">
					{#each caught as figure (figure.color + '-' + figure.shape)}
						<span class="win-shape">
							<ShapeArt shape={figure.shape} color={figure.color} happy={true} />
						</span>
					{/each}
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				{#if levelNumber >= MAX_SHAPE_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_SHAPE_LEVEL}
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
	.crane-stage {
		max-width: 28rem;
		margin: 0.25rem auto 0;
	}
	.crane-prompt {
		margin: 0.45rem 0 0.15rem;
		text-align: center;
		font-size: 2rem;
		font-weight: 800;
		line-height: 1.2;
	}
	.crane-help {
		margin: 0 auto 0.55rem;
		max-width: 27rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.95rem;
	}
	.crane-scene {
		position: relative;
		width: min(100%, 26rem);
		aspect-ratio: 4 / 3;
		margin: 0 auto;
		border-radius: 1.4rem;
		border: 3px solid #d8b482;
		overflow: hidden;
		background: linear-gradient(180deg, #bfe5fb 0 44%, #e8f6ff 44% 62%, #e9c48d 62% 100%);
		box-shadow:
			inset 0 6px 14px rgba(255, 255, 255, 0.55),
			0 6px 0 rgba(96, 62, 30, 0.14),
			0 10px 18px rgba(96, 62, 30, 0.12);
		touch-action: none;
		transition:
			border-color 0.18s ease,
			box-shadow 0.18s ease;
	}
	.crane-scene.solved {
		border-color: #6cab6f;
		box-shadow:
			inset 0 6px 14px rgba(255, 255, 255, 0.55),
			0 0 0 5px rgba(93, 168, 95, 0.2),
			0 6px 0 rgba(96, 62, 30, 0.14);
	}
	.crane-sun {
		position: absolute;
		left: 7%;
		top: 9%;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff7c2, #f7c948);
		box-shadow: 0 0 0 0.5rem rgba(255, 238, 160, 0.35);
	}
	.crane-cloud {
		position: absolute;
		height: 1.15rem;
		border-radius: 999px;
		background: #fffdf7;
		box-shadow:
			0.9rem -0.5rem 0 0.1rem #fffdf7,
			1.9rem -0.1rem 0 0 #fffdf7;
		opacity: 0.92;
	}
	.crane-cloud.c1 {
		left: 28%;
		top: 12%;
		width: 3.4rem;
	}
	.crane-cloud.c2 {
		right: 8%;
		top: 22%;
		width: 2.5rem;
		transform: scale(0.82);
	}
	.crane-sand {
		position: absolute;
		left: -4%;
		right: -4%;
		bottom: -8%;
		height: 44%;
		border-radius: 50% 50% 0 0 / 26% 26% 0 0;
		background:
			radial-gradient(circle, rgba(160, 112, 58, 0.22) 0 1.5px, transparent 2px) 0 0 / 1.1rem 0.9rem,
			linear-gradient(180deg, #f2d29b, #dfb270);
		box-shadow: inset 0 5px 0 rgba(255, 250, 235, 0.5);
		z-index: 1;
	}
	.crane-bucket {
		position: absolute;
		left: 4%;
		bottom: 7%;
		width: 1.9rem;
		height: 1.5rem;
		background: linear-gradient(180deg, #ffd66b, #f2b23a);
		border: 2px solid #b97c16;
		border-radius: 0.25rem 0.25rem 0.55rem 0.55rem;
		transform: rotate(-8deg);
		z-index: 1;
		opacity: 0.9;
	}
	.crane-bucket::before {
		content: '';
		position: absolute;
		left: 18%;
		right: 18%;
		top: -0.6rem;
		height: 0.7rem;
		border: 2px solid #b97c16;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}
	.crane-spade {
		position: absolute;
		right: 4%;
		bottom: 6%;
		width: 0.42rem;
		height: 1.8rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #e4574f, #c94a43);
		transform: rotate(22deg);
		z-index: 1;
		opacity: 0.9;
	}
	.crane-spade::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.95rem;
		width: 1rem;
		height: 1.15rem;
		transform: translateX(-50%);
		border-radius: 0.2rem 0.2rem 0.6rem 0.6rem;
		background: linear-gradient(180deg, #ffd66b, #f2b23a);
		border: 2px solid #b97c16;
	}
	.crane-beam {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 1.55rem;
		height: 1.05rem;
		border-radius: 0.45rem;
		border: 2px solid #a9743d;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(122, 82, 40, 0.16) 0 0.45rem,
				transparent 0.45rem 1.5rem
			),
			linear-gradient(180deg, #f0c184, #d29a56);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.4),
			0 4px 0 rgba(96, 62, 30, 0.2);
		z-index: 3;
	}
	.crane-hook {
		position: absolute;
		top: 0;
		left: var(--hook-x);
		transform: translateX(-50%);
		width: 4.2rem;
		padding: 0;
		border: none;
		background: transparent;
		display: flex;
		flex-direction: column;
		align-items: center;
		z-index: 4;
		cursor: grab;
		touch-action: none;
		transition: left 0.22s cubic-bezier(0.34, 1.3, 0.64, 1);
	}
	.crane-hook.dragging {
		cursor: grabbing;
	}
	.crane-hook.wrong {
		animation: proto-shake 0.45s ease;
	}
	.crane-hook.hint-pulse .crane-trolley {
		animation: crane-hint-bob 0.9s ease-in-out infinite alternate;
	}
	.crane-hook:disabled {
		cursor: default;
	}
	.crane-hook.solved {
		animation: crane-lift 0.66s cubic-bezier(0.3, 1.1, 0.5, 1) both;
	}
	.crane-trolley {
		position: relative;
		width: 2.8rem;
		height: 1.25rem;
		margin-top: 1.35rem;
		border-radius: 0.4rem;
		border: 2px solid #b96a1e;
		background: linear-gradient(180deg, #ffc84d, #f2a52a);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.4);
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.55rem;
		z-index: 2;
	}
	.crane-trolley i {
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: #5b3a12;
		opacity: 0.55;
	}
	.crane-cable {
		width: 0.22rem;
		height: 2.5rem;
		margin-top: -0.1rem;
		background: repeating-linear-gradient(180deg, #5e6a73 0 0.28rem, #aab7c0 0.28rem 0.4rem);
		border-radius: 999px;
	}
	.crane-grabber {
		position: relative;
		width: 2.7rem;
		height: 1.8rem;
	}
	.crane-grabber::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 1.35rem;
		height: 0.75rem;
		transform: translateX(-50%);
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #ffc84d, #e89a22);
		border: 2px solid #b96a1e;
	}
	.crane-grabber i {
		position: absolute;
		top: 0.6rem;
		width: 0.4rem;
		height: 1.35rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #9ba9b2, #68757e);
		transform-origin: top center;
	}
	.crane-grabber i:first-child {
		left: 0.46rem;
		transform: rotate(26deg);
	}
	.crane-grabber i:last-child {
		right: 0.46rem;
		transform: rotate(-26deg);
	}
	.crane-held {
		width: 3.5rem;
		height: 3.5rem;
		margin-top: -0.25rem;
	}
	.crane-held :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
		animation: proto-pop 0.4s cubic-bezier(0.34, 1.5, 0.64, 1) 0.34s both;
	}
	.crane-blocks {
		position: absolute;
		left: 5%;
		right: 5%;
		bottom: 7%;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.3rem;
		z-index: 2;
	}
	.crane-block {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 5.6rem;
		padding: 0.08rem;
		border: 3px solid transparent;
		border-radius: 1rem;
		background: transparent;
		cursor: pointer;
		touch-action: manipulation;
		transition:
			scale 0.14s ease,
			border-color 0.14s ease,
			background 0.14s ease,
			opacity 0.2s ease,
			filter 0.2s ease;
	}
	.crane-block::before {
		content: '';
		position: absolute;
		left: 8%;
		right: 8%;
		bottom: 2%;
		height: 26%;
		border-radius: 50%;
		background: rgba(163, 112, 55, 0.35);
		z-index: -1;
	}
	.crane-block :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.crane-block:hover:not(:disabled) {
		scale: 1.05;
		border-color: rgba(191, 224, 251, 0.9);
	}
	.crane-block.cursor {
		border-color: var(--honey);
		background: rgba(255, 253, 247, 0.35);
		box-shadow: 3px 3px 0 rgba(245, 166, 35, 0.45);
		scale: 1.04;
	}
	.crane-block.hint {
		border-color: var(--honey);
		background: rgba(255, 253, 247, 0.42);
		animation: crane-hint-block 1s ease-in-out infinite;
	}
	.crane-block.wrong {
		border-color: var(--coral);
		background: rgba(255, 240, 238, 0.6);
		animation: proto-shake 0.45s ease;
	}
	.crane-block.grabbed {
		animation: prize-up 0.36s ease-in both;
	}
	.crane-block.dim {
		opacity: 0.42;
		filter: saturate(0.55);
		scale: 0.92;
	}
	.crane-block:disabled {
		cursor: default;
	}
	.crane-controls {
		display: flex;
		justify-content: center;
		margin-top: 0.7rem;
	}
	.crane-lift {
		min-width: 9.5rem;
		padding: 0.8rem 1.4rem;
		font-size: 1.3rem;
	}
	.crane-lift:disabled {
		opacity: 0.5;
		cursor: default;
		box-shadow: none;
		animation: none;
	}
	.crane-truck {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.25rem;
		width: fit-content;
		margin: 0.85rem auto 0;
		padding-bottom: 0.55rem;
	}
	.crane-cab {
		position: relative;
		width: 2.9rem;
		height: 2.4rem;
		border-radius: 0.8rem 0.5rem 0.4rem 0.4rem;
		border: 2px solid #b97c16;
		background: linear-gradient(180deg, #ffd66b, #f2b23a);
		box-shadow: 0 3px 0 rgba(96, 62, 30, 0.18);
	}
	.crane-window {
		position: absolute;
		right: 0.28rem;
		top: 0.35rem;
		width: 1.2rem;
		height: 0.85rem;
		border-radius: 0.35rem;
		border: 2px solid #fffdf7;
		background: #cdeeff;
	}
	.crane-bed {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.3rem;
		padding: 0.32rem 0.5rem;
		border-radius: 0.5rem;
		border: 2px solid #4f7389;
		background: linear-gradient(180deg, #8fb6c9, #6f97ab);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.35),
			0 3px 0 rgba(96, 62, 30, 0.15);
	}
	.crane-slot {
		display: grid;
		place-items: center;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 0.55rem;
		border: 2px dashed rgba(255, 255, 255, 0.55);
		background: rgba(255, 253, 247, 0.18);
	}
	.crane-slot.filled {
		border-style: solid;
		border-color: #fffdf7;
		background: #fffdf7;
	}
	.crane-slot-sticker {
		display: block;
		width: 86%;
		height: 86%;
	}
	.crane-slot-sticker :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
		animation: proto-pop 0.42s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.crane-wheel {
		position: absolute;
		bottom: 0;
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 50%;
		border: 2px solid #2f2b29;
		background: radial-gradient(circle at 50% 50%, #d9dee2 0 28%, #3e3a38 30% 100%);
	}
	.crane-wheel-a {
		left: 0.4rem;
	}
	.crane-wheel-b {
		right: 0.9rem;
	}
	.feedback {
		margin: 0.4rem 0 0;
		min-height: 2.3rem;
	}
	.crane-actions {
		display: flex;
		justify-content: center;
		margin-top: 0.25rem;
	}

	/* Sparkles */
	.sparkle-layer {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 9;
	}
	.spark {
		position: absolute;
		left: 50%;
		top: 50%;
		font-style: normal;
		font-size: 1.25rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 1px 0 rgba(255, 255, 255, 0.6);
		opacity: 0;
		animation: sparkle-burst 0.85s ease-out both;
	}
	.spark:nth-child(3n) {
		color: #f2d24b;
	}
	.spark:nth-child(3n + 1) {
		color: #6aa9e0;
	}
	.spark:nth-child(4n) {
		font-size: 0.95rem;
	}

	/* Win screen caught shapes */
	.win-shapes {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.55rem;
		margin: 0.25rem 0 0.35rem;
	}
	.win-shape {
		display: block;
		width: 4.6rem;
		height: 4.6rem;
	}
	.win-shape :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
		animation: win-pop 0.45s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.win-shape:nth-child(2) {
		animation-delay: 90ms;
	}
	.win-shape:nth-child(3) {
		animation-delay: 180ms;
	}

	@keyframes proto-shake {
		0%,
		100% {
			translate: 0 0;
		}
		25% {
			translate: -5px 0;
		}
		75% {
			translate: 5px 0;
		}
	}
	@keyframes proto-pop {
		0% {
			scale: 0.3;
			opacity: 0;
		}
		60% {
			scale: 1.12;
			opacity: 1;
		}
		100% {
			scale: 1;
			opacity: 1;
		}
	}
	@keyframes win-pop {
		0% {
			scale: 0.3;
			opacity: 0;
		}
		60% {
			scale: 1.12;
			opacity: 1;
		}
		100% {
			scale: 1;
			opacity: 1;
		}
	}
	@keyframes crane-lift {
		0% {
			translate: 0 0;
		}
		35% {
			translate: 0 5.2rem;
		}
		55% {
			translate: 0 5.2rem;
		}
		100% {
			translate: 0 0.8rem;
		}
	}
	@keyframes crane-hint-bob {
		from {
			scale: 1;
		}
		to {
			scale: 1.16;
		}
	}
	@keyframes crane-hint-block {
		0%,
		100% {
			box-shadow:
				0 0 0 4px rgba(245, 166, 35, 0.28),
				3px 3px 0 rgba(245, 166, 35, 0.45);
		}
		50% {
			box-shadow:
				0 0 0 9px rgba(245, 166, 35, 0.42),
				3px 3px 0 rgba(245, 166, 35, 0.45);
		}
	}
	@keyframes prize-up {
		0% {
			translate: 0 0;
			scale: 1;
			opacity: 1;
		}
		100% {
			translate: 0 -3.6rem;
			scale: 0.35;
			opacity: 0;
		}
	}
	@keyframes sparkle-burst {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
		}
		22% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1) rotate(20deg);
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.05)
				rotate(var(--rot));
		}
	}

	@media (max-width: 760px) {
		.crane-prompt {
			font-size: 1.7rem;
		}
		.crane-block {
			height: 4.8rem;
			padding: 0.06rem;
		}
		.crane-hook {
			width: 3.6rem;
		}
		.crane-trolley {
			width: 2.4rem;
			margin-top: 1.15rem;
		}
		.crane-cable {
			height: 2.1rem;
		}
		.crane-held {
			width: 3rem;
			height: 3rem;
		}
		.crane-slot {
			width: 2rem;
			height: 2rem;
		}
		.crane-cab {
			width: 2.5rem;
			height: 2.15rem;
		}
		.crane-lift {
			min-width: 8.2rem;
			padding: 0.7rem 1.1rem;
			font-size: 1.2rem;
		}
		.win-shape {
			width: 3.9rem;
			height: 3.9rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.crane-hook.wrong,
		.crane-hook.solved,
		.crane-hook.hint-pulse .crane-trolley,
		.crane-held :global(svg),
		.crane-block.wrong,
		.crane-block.grabbed,
		.crane-block.hint,
		.crane-slot-sticker :global(svg),
		.win-shape :global(svg),
		.spark {
			animation: none;
		}
		.crane-scene,
		.crane-hook,
		.crane-block,
		.crane-lift {
			transition: none;
		}
		.sparkle-layer {
			display: none;
		}
	}
</style>
