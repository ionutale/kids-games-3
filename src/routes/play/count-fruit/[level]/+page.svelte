<script lang="ts">
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		MAX_LEVEL,
		ROUNDS_PER_LEVEL,
		evaluateTenFrame,
		getLevel,
		hintStage,
		isLevelOpen,
		makeOptions,
		pickCounts,
		tenFrameSlots
	} from '#lib/count-fruit.js';
	import { fruitStickerSrc } from '#lib/fruit-stickers.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;

	let counts = $state<number[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let options = $state<number[]>([]);
	let packed = $state(0);
	let solved = $state(false);
	let wrongValue = $state<number | null>(null);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let shakeTimer: ReturnType<typeof setTimeout> | null = null;
	const flying: HTMLImageElement[] = [];

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getLevel(levelNumber));
	const current = $derived(counts !== null ? (counts[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const slots = $derived(current !== null ? tenFrameSlots(packed, current, solved) : []);
	const remaining = $derived(current !== null ? Math.max(0, current - packed) : 0);
	const trayFull = $derived(current !== null && packed >= current);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/count-fruit', { locale }));
	const nextHref = $derived(localizeHref(`/play/count-fruit/${levelNumber + 1}`, { locale }));

	const prompts = {
		apple: () => m.prompt_apple(),
		pear: () => m.prompt_pear(),
		orange: () => m.prompt_orange(),
		banana: () => m.prompt_banana(),
		grapes: () => m.prompt_grapes(),
		strawberry: () => m.prompt_strawberry(),
		lemon: () => m.prompt_lemon(),
		cherry: () => m.prompt_cherry(),
		peach: () => m.prompt_peach(),
		watermelon: () => m.prompt_watermelon()
	};
	const prompt = $derived(config ? prompts[config.fruit]() : '');
	const traySub = $derived(
		current === null ? '' : packed < current ? m.count_fruit_tap() : m.count_fruit_full()
	);
	const feedbackText = $derived.by(() => {
		if (current === null) return '';
		if (solved) return m.count_fruit_yes({ count: current });
		if (wrongValue !== null) return m.count_fruit_wrong();
		return '';
	});

	function prefersReducedMotion(): boolean {
		return (
			typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}

	function poke(): void {
		if (idleTimer) clearTimeout(idleTimer);
		if (won) return;
		idleTimer = setTimeout(() => {
			idleHint = true;
		}, IDLE_MS);
	}

	function prepareRound(count: number): void {
		if (!config) return;
		options = makeOptions(config, count);
		packed = 0;
		solved = false;
		wrongValue = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}

	function startLevel(): void {
		if (!config) return;
		const picked = pickCounts(config);
		counts = picked;
		roundIndex = 0;
		pips = Array.from({ length: ROUNDS_PER_LEVEL }, () => false);
		won = false;
		solved = false;
		wrongValue = null;
		packed = 0;
		if (idleTimer) clearTimeout(idleTimer);
		if (shakeTimer) clearTimeout(shakeTimer);
		const first = picked[0];
		if (first !== undefined) prepareRound(first);
	}

	function syncLevel(): void {
		if (!config) return;
		if (idleTimer) clearTimeout(idleTimer);
		if (shakeTimer) clearTimeout(shakeTimer);
		alive = true;
		counts = null;
		roundIndex = 0;
		pips = [false, false, false];
		options = [];
		packed = 0;
		solved = false;
		wrongValue = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		won = false;
		const cleared = loadProgress(localStorage)['count-fruit'].cleared;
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
		if (won || counts === null) return;
		manualHints += 1;
		poke();
	}

	/** Fruit flight from the tapped pile button into the next ten-frame slot. */
	function flyFruit(from: DOMRect, to: DOMRect): void {
		if (!config) return;
		const img = document.createElement('img');
		img.src = fruitStickerSrc(config.fruit);
		img.alt = '';
		img.setAttribute('aria-hidden', 'true');
		img.dataset.flyingFruit = 'true';
		const startSize = Math.max(24, Math.min(from.width, from.height));
		const endSize = Math.max(24, Math.min(to.width, to.height) * 0.74);
		Object.assign(img.style, {
			position: 'fixed',
			left: `${from.left + (from.width - startSize) / 2}px`,
			top: `${from.top + (from.height - startSize) / 2}px`,
			width: `${startSize}px`,
			height: `${startSize}px`,
			objectFit: 'contain',
			zIndex: '1000',
			pointerEvents: 'none',
			transformOrigin: 'center center',
			willChange: 'transform'
		});
		document.body.appendChild(img);
		flying.push(img);
		const dx = to.left + to.width / 2 - (from.left + from.width / 2);
		const dy = to.top + to.height / 2 - (from.top + from.height / 2);
		const scale = endSize / startSize;
		const midX = dx * 0.55;
		const midY = dy * 0.55 - Math.max(34, Math.min(72, Math.abs(dy) * 0.18));
		const animation = img.animate(
			[
				{ transform: 'translate(0px, 0px) scale(1) rotate(0deg)', opacity: 1 },
				{
					transform: `translate(${midX}px, ${midY}px) scale(${(1 + scale) / 2}) rotate(9deg)`,
					opacity: 1,
					offset: 0.55
				},
				{ transform: `translate(${dx}px, ${dy}px) scale(${scale}) rotate(0deg)`, opacity: 1 }
			],
			{ duration: 360, easing: 'cubic-bezier(0.22, 0.8, 0.3, 1)', fill: 'forwards' }
		);
		const cleanup = () => {
			img.remove();
			const index = flying.indexOf(img);
			if (index >= 0) flying.splice(index, 1);
		};
		animation.addEventListener('finish', cleanup);
		animation.addEventListener('cancel', cleanup);
	}

	function packFruit(event: MouseEvent): void {
		if (won || solved || current === null || packed >= current) return;
		poke();
		const button = event.currentTarget as HTMLElement | null;
		const fruitImg = button?.querySelector('img') ?? button;
		const from = fruitImg?.getBoundingClientRect() ?? null;
		const slotNumber = packed + 1;
		const slotEl = document.querySelector<HTMLElement>(`[data-slot="${slotNumber}"]`);
		const to = slotEl?.getBoundingClientRect() ?? null;
		packed = slotNumber;
		wrongValue = null;
		if (shakeTimer) clearTimeout(shakeTimer);
		playSfx('place');
		if (from && to && !prefersReducedMotion() && typeof document !== 'undefined') {
			flyFruit(from, to);
		}
	}

	function answer(value: number): void {
		if (won || solved || current === null) return;
		const outcome = evaluateTenFrame(current, packed, value);
		if (outcome === 'incomplete') return;
		poke();
		if (outcome === 'correct') {
			solved = true;
			wrongValue = null;
			if (shakeTimer) clearTimeout(shakeTimer);
			playSfx('correct');
			pips = pips.map((done, index) => (index === roundIndex ? true : done));
			return;
		}
		misses += 1;
		wrongValue = value;
		playSfx('wrong');
		if (shakeTimer) clearTimeout(shakeTimer);
		shakeTimer = setTimeout(() => {
			if (alive) wrongValue = null;
		}, 550);
	}

	function nextFruit(): void {
		if (!solved || counts === null || current === null) return;
		const nextIndex = roundIndex + 1;
		if (nextIndex >= counts.length) {
			won = true;
			playSfx('win');
			if (idleTimer) clearTimeout(idleTimer);
			const progress = loadProgress(localStorage);
			clearLevel(progress, 'count-fruit', levelNumber);
			saveProgress(progress, localStorage);
			return;
		}
		roundIndex = nextIndex;
		const nextCount = counts[nextIndex];
		if (nextCount !== undefined) prepareRound(nextCount);
	}

	onDestroy(() => {
		alive = false;
		if (idleTimer) clearTimeout(idleTimer);
		if (shakeTimer) clearTimeout(shakeTimer);
		for (const img of flying.splice(0)) img.remove();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.game_name()}</title>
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
		<div class="fruit-board" aria-hidden="true"></div>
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

			<p class="prompt">{prompt}</p>
			<div class="pips" aria-hidden="true">
				{#each pips as done, index (index)}
					<span class="pip" class:full={done}></span>
				{/each}
			</div>

			{#if counts !== null && current !== null && config}
				<p class="tray-sub" class:full={trayFull}>{traySub}</p>

				<div class="tray-layout">
					<div class="fruit-pile" class:hint-pulse={packed < current && !solved}>
						<span class="zone-label">{m.count_fruit_pile()}</span>
						<div class="pile-row">
							{#each Array.from({ length: remaining }, (_, i) => i) as i (i)}
								<button
									class="fruit-btn"
									type="button"
									disabled={solved}
									onclick={packFruit}
									aria-label={`${m.count_fruit_pile()} ${i + 1}`}
								>
									<img
										src={fruitStickerSrc(config.fruit)}
										alt=""
										aria-hidden="true"
										draggable="false"
									/>
								</button>
							{/each}
						</div>
					</div>

					<div class="ten-frame" class:solved role="group" aria-label={m.count_fruit_tray()}>
						{#each slots as slot (slot.n)}
							<div
								class="frame-slot"
								class:filled={slot.filled}
								class:next={slot.next}
								data-slot={slot.n}
								aria-hidden="true"
							>
								<span class="slot-num">{slot.n}</span>
								{#if slot.filled}
									<img
										class="slot-fruit"
										src={fruitStickerSrc(config.fruit)}
										alt=""
										draggable="false"
									/>
								{/if}
							</div>
						{/each}
					</div>
				</div>

				{#if trayFull}
					<div class="tile-row" role="group" aria-label={m.count_fruit_tray()}>
						{#each options as option (option)}
							<button
								class="number-sticker"
								class:glow={solved && option === current}
								class:shake={wrongValue === option}
								class:hinted={stage === 2 && option === current && !solved}
								type="button"
								disabled={solved}
								onclick={() => answer(option)}
							>
								{option}
							</button>
						{/each}
					</div>
				{/if}

				<p
					class="feedback"
					class:good={solved}
					class:retry={wrongValue !== null}
					aria-live="polite"
				>
					{feedbackText}
				</p>

				{#if solved}
					<div class="tray-actions">
						<button class="btn" type="button" onclick={nextFruit}>
							{roundIndex + 1 >= (counts?.length ?? 0)
								? m.count_fruit_finish()
								: m.count_fruit_next()}
						</button>
					</div>
				{/if}

				{#if stage >= 1}
					<div class="hint-box">
						{#if stage === 1}
							{m.hint1()}
						{:else}
							{m.hint2({ count: current })}
						{/if}
					</div>
				{/if}
			{/if}
		{:else}
			<Confetti />
			<div class="win">
				<div class="win-art">
					<img
						class="win-fruit"
						src={fruitStickerSrc(config.fruit)}
						alt=""
						aria-hidden="true"
						draggable="false"
					/>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				{#if levelNumber >= MAX_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_LEVEL}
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
	.tray-sub {
		margin: 0.5rem 0 0;
		text-align: center;
		font-size: 1.05rem;
		font-weight: 600;
		color: var(--ink-soft);
	}
	.tray-sub.full {
		color: var(--ink);
		font-weight: 700;
	}
	.tray-layout {
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
		margin-top: 0.75rem;
	}
	.zone-label {
		display: block;
		margin-bottom: 0.3rem;
		font-size: 0.78rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	.fruit-pile {
		padding: 0.65rem 0.85rem 0.75rem;
		border-radius: 1.25rem;
		border: 3px dashed #e7d3b8;
		background: #fff7ec;
	}
	.fruit-pile.hint-pulse {
		animation: pile-pulse 1.6s ease-in-out infinite;
	}
	.pile-row {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.6rem;
		min-height: 5.2rem;
	}
	.fruit-btn {
		padding: 0.12rem;
		border: 2px solid transparent;
		border-radius: 1rem;
		background: transparent;
		cursor: pointer;
		transition:
			transform 0.12s ease,
			background 0.12s ease,
			border-color 0.12s ease;
	}
	.fruit-btn img {
		display: block;
		width: 4.5rem;
		height: 4.5rem;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}
	.fruit-btn:hover:not(:disabled) {
		transform: translateY(-3px) scale(1.06);
		border-color: var(--honey);
		background: var(--card);
	}
	.fruit-btn:active:not(:disabled) {
		transform: translateY(0) scale(0.94);
	}
	.fruit-btn:disabled {
		cursor: default;
	}
	.ten-frame {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 0.55rem;
		padding: 0.7rem;
		border-radius: 1.3rem;
		border: 3px solid #b9d4ea;
		background: #eef6fd;
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.ten-frame.solved {
		border-color: var(--leaf);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.2);
		animation: tray-pop 0.4s ease;
	}
	.frame-slot {
		position: relative;
		display: grid;
		place-items: center;
		aspect-ratio: 1;
		border-radius: 1rem;
		border: 2px dashed #b9d4ea;
		background: rgba(255, 253, 247, 0.75);
		transition:
			border-color 0.15s ease,
			background 0.15s ease;
	}
	.frame-slot.next {
		border-style: solid;
		border-color: var(--sky);
		background: #fffdf7;
		box-shadow: 0 0 0 3px rgba(90, 169, 230, 0.18);
		animation: next-pulse 1.6s ease-in-out infinite;
	}
	.frame-slot.filled {
		border-style: solid;
		border-color: #d7b98a;
		background: #fff7ec;
	}
	.slot-num {
		position: absolute;
		top: 0.2rem;
		left: 0.5rem;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1;
		color: var(--ink-soft);
		opacity: 0.8;
	}
	.slot-fruit {
		display: block;
		width: 78%;
		height: 78%;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
		animation: slot-land 0.38s cubic-bezier(0.22, 0.8, 0.3, 1) both;
	}
	.tile-row {
		display: flex;
		justify-content: center;
		gap: 1rem;
		margin-top: 1rem;
		flex-wrap: wrap;
	}
	.number-sticker {
		position: relative;
		width: 5.2rem;
		height: 5.2rem;
		border-radius: 1.5rem;
		border: 3px solid #fffdf7;
		background: #fff7ec;
		color: var(--ink);
		font: inherit;
		font-size: 2.5rem;
		font-weight: 800;
		cursor: pointer;
		box-shadow:
			0 0 0 2px #ead9bd,
			0 6px 0 rgba(122, 84, 52, 0.18),
			0 10px 16px rgba(122, 84, 52, 0.12);
		transform: rotate(-1.5deg);
		transition:
			transform 0.12s ease,
			box-shadow 0.12s ease;
	}
	.number-sticker:nth-child(2n) {
		transform: rotate(1.5deg);
	}
	.number-sticker:hover:not(:disabled) {
		transform: translateY(-3px) rotate(0deg);
	}
	.number-sticker:disabled {
		cursor: default;
	}
	.number-sticker.glow {
		background: #d8f0d0;
		box-shadow:
			0 0 0 3px var(--leaf),
			0 0 0 7px rgba(93, 168, 95, 0.24),
			0 6px 0 rgba(93, 168, 95, 0.4);
		animation: tile-pop 0.4s ease;
	}
	.number-sticker.shake {
		background: #fde3df;
		box-shadow:
			0 0 0 3px var(--coral),
			0 6px 0 rgba(228, 87, 79, 0.35);
		animation: tile-shake 0.45s ease;
	}
	.number-sticker.hinted {
		box-shadow:
			0 0 0 3px var(--leaf),
			0 0 0 7px rgba(93, 168, 95, 0.28),
			0 6px 0 rgba(93, 168, 95, 0.35);
		animation: sticker-pulse 1s ease-in-out infinite;
	}
	.tray-actions {
		display: flex;
		justify-content: center;
		margin-top: 0.8rem;
	}
	.win-art {
		width: 8rem;
		height: auto;
	}
	.win-fruit {
		display: block;
		width: 100%;
		height: auto;
	}
	@keyframes slot-land {
		0% {
			opacity: 0;
			transform: scale(0.35);
		}
		56% {
			opacity: 0;
			transform: scale(0.35);
		}
		78% {
			opacity: 1;
			transform: scale(1.12);
		}
		100% {
			opacity: 1;
			transform: scale(1);
		}
	}
	@keyframes next-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 3px rgba(90, 169, 230, 0.16);
		}
		50% {
			box-shadow: 0 0 0 6px rgba(90, 169, 230, 0.3);
		}
	}
	@keyframes pile-pulse {
		0%,
		100% {
			border-color: #e7d3b8;
		}
		50% {
			border-color: var(--honey);
		}
	}
	@keyframes tile-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.08);
		}
		100% {
			transform: scale(1);
		}
	}
	@keyframes tile-shake {
		0%,
		100% {
			transform: translateX(0);
		}
		25% {
			transform: translateX(-6px);
		}
		75% {
			transform: translateX(6px);
		}
	}
	@keyframes sticker-pulse {
		0%,
		100% {
			transform: scale(1) rotate(0deg);
		}
		50% {
			transform: scale(1.06) rotate(0deg);
		}
	}
	@keyframes tray-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.02);
		}
		100% {
			transform: scale(1);
		}
	}
	@media (max-width: 520px) {
		.fruit-btn img {
			width: 3.9rem;
			height: 3.9rem;
		}
		.number-sticker {
			width: 4.6rem;
			height: 4.6rem;
			font-size: 2.2rem;
		}
		.ten-frame {
			gap: 0.4rem;
			padding: 0.5rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.slot-fruit,
		.frame-slot.next,
		.fruit-pile.hint-pulse,
		.ten-frame.solved,
		.number-sticker.glow,
		.number-sticker.shake,
		.number-sticker.hinted {
			animation: none;
		}
		.slot-fruit {
			opacity: 1;
			transform: none;
		}
	}
</style>
