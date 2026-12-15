<script lang="ts">
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		INITIALS,
		LETTER_ROUNDS_PER_LEVEL,
		MAX_LETTER_LEVEL,
		WORDS,
		basketFruits,
		crateBaskets,
		crateDropFruit,
		crateSelectFruit,
		crateSortInitial,
		getLetterLevel,
		isCrateComplete,
		pickCrates,
		sortedPairs,
		type CrateSortState,
		type FruitId,
		type WordLocale
	} from '#lib/letters.js';
	import { fruitStickerSrc } from '#lib/fruit-stickers.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const DRAG_THRESHOLD = 8;

	let crates = $state<FruitId[][] | null>(null);
	let roundIndex = $state(0);
	let sort = $state<CrateSortState>(crateSortInitial());
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let drag = $state<{ fruit: FruitId; x: number; y: number } | null>(null);
	let hoverKey = $state<string | null>(null);
	let alive = true;
	let dragCleanup: (() => void) | null = null;
	let suppressClickUntil = 0;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	const flying: HTMLImageElement[] = [];

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getLetterLevel(levelNumber));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const wl = $derived(locale as WordLocale);
	const pathHref = $derived(localizeHref('/play/letters', { locale }));
	const nextHref = $derived(localizeHref(`/play/letters/${levelNumber + 1}`, { locale }));

	const crateFruits = $derived(crates !== null ? (crates[roundIndex] ?? null) : null);
	const baskets = $derived(
		config && crateFruits ? crateBaskets(wl, config, crateFruits) : []
	);
	const crateDone = $derived(crateFruits !== null && isCrateComplete(sort, crateFruits));
	const crateRemaining = $derived(
		crateFruits ? crateFruits.filter((fruit) => !sort.placed.includes(fruit)) : []
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const hintOn = $derived(misses > 0 || manualHints > 0 || idleHint);
	const firstUnplaced = $derived(crateRemaining[0] ?? null);
	const hintFruit = $derived.by(() => {
		if (won || crateDone || !crateFruits || !hintOn) return null;
		return sort.selected ?? firstUnplaced;
	});
	const hintKey = $derived(hintFruit ? INITIALS[wl][hintFruit] : null);
	const hintShow = $derived(
		baskets.find((basket) => basket.key === hintKey)?.show ?? hintKey ?? ''
	);
	const recap = $derived(
		crateFruits
			? sortedPairs(wl, crateFruits, sort.placed).map((pair) => ({
					...pair,
					show: baskets.find((basket) => basket.key === pair.letter)?.show ?? pair.letter
				}))
			: []
	);
	const feedbackText = $derived.by(() => {
		if (won || !crateFruits) return '';
		if (sort.wrongKey !== null && sort.selected) {
			return m.letters_wrong({ word: WORDS[wl][sort.selected] });
		}
		if (crateDone) return m.letters_sorted();
		return '';
	});
	const winFruits = $derived.by(() => {
		if (!crates) return [] as FruitId[];
		return crates[crates.length - 1] ?? [];
	});

	function prefersReducedMotion(): boolean {
		return (
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}

	function flyFruit(from: DOMRect, to: DOMRect, fruit: FruitId): void {
		if (typeof document === 'undefined') return;
		const img = document.createElement('img');
		img.src = fruitStickerSrc(fruit);
		img.alt = '';
		img.setAttribute('aria-hidden', 'true');
		img.dataset.flyingFruit = 'true';
		const startSize = Math.max(28, Math.min(from.width, from.height) * 0.8);
		const endSize = Math.max(24, Math.min(to.width, to.height) * 0.58);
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
		const midY = dy * 0.55 - Math.max(34, Math.min(72, Math.abs(dy) * 0.2));
		const animation = img.animate(
			[
				{ transform: 'translate(0px, 0px) scale(1) rotate(0deg)', opacity: 1 },
				{
					transform: `translate(${midX}px, ${midY}px) scale(${(1 + scale) / 2}) rotate(12deg)`,
					opacity: 1,
					offset: 0.55
				},
				{ transform: `translate(${dx}px, ${dy}px) scale(${scale}) rotate(0deg)`, opacity: 1 }
			],
			{ duration: 340, easing: 'cubic-bezier(0.22, 0.8, 0.3, 1)', fill: 'forwards' }
		);
		const cleanup = () => {
			img.remove();
			const index = flying.indexOf(img);
			if (index >= 0) flying.splice(index, 1);
		};
		animation.addEventListener('finish', cleanup);
		animation.addEventListener('cancel', cleanup);
	}

	function poke(): void {
		if (idleTimer) clearTimeout(idleTimer);
		if (won) return;
		idleTimer = setTimeout(() => {
			if (alive) idleHint = true;
		}, IDLE_MS);
	}

	function resetHints(): void {
		misses = 0;
		manualHints = 0;
		idleHint = false;
	}

	function startLevel(): void {
		if (!config) return;
		crates = pickCrates(config);
		roundIndex = 0;
		pips = Array.from({ length: LETTER_ROUNDS_PER_LEVEL }, () => false);
		sort = crateSortInitial();
		resetHints();
		won = false;
		drag = null;
		hoverKey = null;
		if (idleTimer) clearTimeout(idleTimer);
		poke();
	}

	function syncLevel(): void {
		if (!config) return;
		if (idleTimer) clearTimeout(idleTimer);
		alive = true;
		crates = null;
		roundIndex = 0;
		pips = [false, false, false];
		sort = crateSortInitial();
		resetHints();
		won = false;
		drag = null;
		hoverKey = null;
		const cleared = loadProgress(localStorage)['letters'].cleared;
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
		if (won || crates === null || crateDone) return;
		manualHints += 1;
		poke();
	}

	function pickFruit(fruit: FruitId): void {
		if (won || !crateFruits || crateDone) return;
		if (Date.now() < suppressClickUntil) return;
		poke();
		const previous = sort.selected;
		sort = crateSelectFruit(sort, crateFruits, fruit);
		if (sort.selected !== previous) resetHints();
	}

	function selectForDrag(fruit: FruitId): void {
		if (!crateFruits || crateDone) return;
		if (sort.selected !== fruit) {
			sort = { ...sort, selected: fruit, wrongKey: null };
			resetHints();
		}
	}

	function dropFruit(fruit: FruitId, basketKey: string, fromRect: DOMRect | null = null): void {
		if (won || !crateFruits || crateDone) return;
		const correct = INITIALS[wl][fruit] === basketKey;
		let toRect: DOMRect | null = null;
		if (correct && typeof document !== 'undefined') {
			toRect =
				document.querySelector(`[data-basket-body="${basketKey}"]`)?.getBoundingClientRect() ??
				null;
		}
		sort = crateDropFruit(sort, wl, crateFruits, fruit, basketKey);
		if (correct) {
			resetHints();
			const complete = isCrateComplete(sort, crateFruits);
			playSfx(complete ? 'correct' : 'place');
			if (fromRect && toRect && !prefersReducedMotion()) flyFruit(fromRect, toRect, fruit);
			if (complete) {
				pips = pips.map((done, index) => (index === roundIndex ? true : done));
				if (idleTimer) clearTimeout(idleTimer);
			} else {
				poke();
			}
		} else {
			misses += 1;
			playSfx('wrong');
			poke();
		}
	}

	function tapBasket(basketKey: string): void {
		if (won || crateDone || sort.selected === null || Date.now() < suppressClickUntil) return;
		const fruit = sort.selected;
		const source = document.querySelector(`[data-fruit="${fruit}"]`);
		const fromRect = source ? source.getBoundingClientRect() : null;
		dropFruit(fruit, basketKey, fromRect);
	}

	function nextCrate(): void {
		if (!crateDone || crates === null) return;
		const nextIndex = roundIndex + 1;
		if (nextIndex >= crates.length) {
			won = true;
			playSfx('win');
			if (idleTimer) clearTimeout(idleTimer);
			const progress = loadProgress(localStorage);
			clearLevel(progress, 'letters', levelNumber);
			saveProgress(progress, localStorage);
			return;
		}
		roundIndex = nextIndex;
		sort = crateSortInitial();
		resetHints();
		drag = null;
		hoverKey = null;
		poke();
	}

	function basketAtPoint(x: number, y: number): string | null {
		if (typeof document === 'undefined') return null;
		const nodes = document.querySelectorAll<HTMLElement>('[data-basket-key]');
		for (const node of nodes) {
			const rect = node.getBoundingClientRect();
			if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
				return node.dataset.basketKey ?? null;
			}
		}
		return null;
	}

	function cancelDrag(): void {
		if (dragCleanup) {
			dragCleanup();
			dragCleanup = null;
		}
		drag = null;
		hoverKey = null;
	}

	function beginDrag(event: PointerEvent, fruit: FruitId): void {
		if (won || !crateFruits || crateDone) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (dragCleanup) cancelDrag();
		const pointerId = event.pointerId;
		const startX = event.clientX;
		const startY = event.clientY;
		let moved = false;

		const finish = () => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onCancel);
			dragCleanup = null;
		};

		const onMove = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			if (!moved) {
				if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < DRAG_THRESHOLD) return;
				moved = true;
				selectForDrag(fruit);
				poke();
			}
			if (ev.cancelable) ev.preventDefault();
			drag = { fruit, x: ev.clientX, y: ev.clientY };
			hoverKey = basketAtPoint(ev.clientX, ev.clientY);
		};

		const onUp = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			if (!moved) return;
			const key = basketAtPoint(ev.clientX, ev.clientY);
			drag = null;
			hoverKey = null;
			suppressClickUntil = Date.now() + 350;
			if (key) {
				const from = new DOMRect(ev.clientX - 28, ev.clientY - 28, 56, 56);
				dropFruit(fruit, key, from);
			}
		};

		const onCancel = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			drag = null;
			hoverKey = null;
		};

		dragCleanup = finish;
		window.addEventListener('pointermove', onMove, { passive: false });
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onCancel);
	}

	onDestroy(() => {
		alive = false;
		if (idleTimer) clearTimeout(idleTimer);
		cancelDrag();
		for (const img of flying.splice(0)) img.remove();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.letters_name()}</title>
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

	<div class="card letters-card">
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

			{#if crateFruits && config}
				<div class="play-area">
					<div class="chalkboard" class:hint={hintOn && hintKey !== null} class:done={crateDone}>
						<div class="chalk-frame">
							<div class="chalk-face">
								{#if crateDone}
									<p class="chalk-title">{m.letters_sorted()}</p>
									<ul class="chalk-recap">
										{#each recap as pair (pair.fruit)}
											<li>
												<span class="chalk-letter-tile">{pair.show}</span>
												<span class="chalk-word">{pair.word}</span>
											</li>
										{/each}
									</ul>
								{:else if sort.selected}
									<p class="chalk-prompt">
										{m.letters_prompt({ word: WORDS[wl][sort.selected] })}
									</p>
									{#if hintOn && hintKey !== null}
										<p class="chalk-hint">
											{m.letters_hint_look()}
											<span class="chalk-blank">{hintShow}</span>
										</p>
									{:else}
										<p class="chalk-sub">{m.letters_tap_basket()}</p>
									{/if}
									{#if recap.length > 0}
										<ul class="chalk-recap small">
											{#each recap as pair (pair.fruit)}
												<li>
													<span class="chalk-letter-tile">{pair.show}</span>
													<span class="chalk-word">{pair.word}</span>
												</li>
											{/each}
										</ul>
									{/if}
								{:else if hintOn && hintFruit !== null && hintKey !== null}
									<p class="chalk-prompt">
										{m.letters_prompt({ word: WORDS[wl][hintFruit] })}
									</p>
									<p class="chalk-hint">
										{m.letters_hint_look()}
										<span class="chalk-blank">{hintShow}</span>
									</p>
									{#if recap.length > 0}
										<ul class="chalk-recap small">
											{#each recap as pair (pair.fruit)}
												<li>
													<span class="chalk-letter-tile">{pair.show}</span>
													<span class="chalk-word">{pair.word}</span>
												</li>
											{/each}
										</ul>
									{/if}
								{:else}
									<p class="chalk-prompt idle">{m.letters_tap_sort()}</p>
									{#if recap.length > 0}
										<ul class="chalk-recap">
											{#each recap as pair (pair.fruit)}
												<li>
													<span class="chalk-letter-tile">{pair.show}</span>
													<span class="chalk-word">{pair.word}</span>
												</li>
											{/each}
										</ul>
									{/if}
								{/if}
							</div>
							<div class="chalk-tray" aria-hidden="true">
								<span class="chalk-piece white"></span>
								<span class="chalk-piece honey"></span>
								<span class="chalk-piece sky"></span>
							</div>
						</div>
					</div>

					<div class="crate-card">
						<span class="zone-label">{m.letters_crate()}</span>
						<div class="crate-row">
							{#each crateRemaining as fruit (fruit)}
								<button
									class="crate-fruit"
									class:selected={sort.selected === fruit}
									class:dragging={drag?.fruit === fruit}
									class:hint={hintOn && sort.selected === null && hintFruit === fruit}
									data-fruit={fruit}
									type="button"
									onpointerdown={(event) => beginDrag(event, fruit)}
									onclick={() => pickFruit(fruit)}
									aria-label={m.letters_pick({ word: WORDS[wl][fruit] })}
									aria-pressed={sort.selected === fruit}
								>
									<img src={fruitStickerSrc(fruit)} alt="" aria-hidden="true" draggable="false" />
									<span class="fruit-word">{WORDS[wl][fruit]}</span>
								</button>
							{/each}
							{#if crateRemaining.length === 0}
								<span class="crate-empty" aria-hidden="true">✓</span>
							{/if}
						</div>
					</div>

					<div class="basket-row">
						{#each baskets as basket (basket.key)}
							{@const contents = basketFruits(wl, crateFruits, sort.placed, basket.key)}
							<button
								class="wicker-basket"
								class:ready={sort.selected !== null && !crateDone}
								class:wrong={sort.wrongKey?.startsWith(`${basket.key}:`) ?? false}
								class:hint={hintOn && hintKey === basket.key && !crateDone}
								class:hint-strong={stage === 2 && hintKey === basket.key && !crateDone}
								class:hovered={drag !== null && hoverKey === basket.key}
								class:filled={contents.length > 0}
								type="button"
								data-basket-key={basket.key}
								aria-label={m.letters_basket({ letter: basket.show })}
								aria-disabled={sort.selected === null || crateDone}
								onclick={() => tapBasket(basket.key)}
							>
								<span class="basket-tag">{basket.show}</span>
								<span class="basket-body" data-basket-body={basket.key}>
									{#if contents.length > 0}
										<span class="basket-fruits">
											{#each contents as fruit (fruit)}
												<img
													src={fruitStickerSrc(fruit)}
													alt=""
													aria-hidden="true"
													draggable="false"
												/>
											{/each}
										</span>
									{:else}
										<span class="basket-empty">{m.letters_drop_here()}</span>
									{/if}
								</span>
							</button>
						{/each}
					</div>

					<p class="feedback" class:good={crateDone} class:retry={sort.wrongKey !== null} aria-live="polite">
						{feedbackText}
					</p>

					{#if crateDone}
						<div class="crate-actions">
							<button class="btn" type="button" onclick={nextCrate}>
								{roundIndex + 1 >= (crates?.length ?? 0) ? m.letters_finish() : m.letters_next()}
							</button>
						</div>
					{/if}

					{#if stage === 2}
						<div class="hint-box">{m.shapes_hint_this()}</div>
					{/if}
				</div>
			{/if}
		{:else}
			<Confetti />
			<div class="win">
				<div class="win-fruits" aria-hidden="true">
					{#each winFruits as fruit (fruit)}
						<img src={fruitStickerSrc(fruit)} alt="" draggable="false" />
					{/each}
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				{#if levelNumber >= MAX_LETTER_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_LETTER_LEVEL}
						<a class="btn" href={nextHref}>{m.nextLevel()}</a>
					{/if}
					<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
					<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
				</div>
			</div>
		{/if}
	</div>

	{#if drag}
		<img
			class="drag-ghost"
			src={fruitStickerSrc(drag.fruit)}
			alt=""
			aria-hidden="true"
			draggable="false"
			style={`left: ${drag.x}px; top: ${drag.y}px;`}
		/>
	{/if}
{/if}

<style>
	.play-area {
		max-width: 44rem;
		margin: 0 auto;
	}

	/* Chalkboard */
	.chalkboard {
		margin-top: 0.25rem;
		border-radius: 1.1rem;
		padding: 0.45rem;
		background: linear-gradient(180deg, #c9975c, #a9743d);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.3),
			0 4px 0 rgba(96, 62, 30, 0.24);
	}
	.chalk-frame {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
	.chalk-face {
		min-height: 6.6rem;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
		gap: 0.2rem;
		padding: 0.7rem 1rem 0.6rem;
		border-radius: 0.75rem;
		border: 4px solid #8a5a30;
		background:
			repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.025) 0 1px, transparent 1px 22px),
			radial-gradient(circle at 30% 20%, rgba(255, 255, 255, 0.08), transparent 60%), #2f4a3f;
		color: #f7f2e4;
		text-align: center;
		box-shadow: inset 0 4px 10px rgba(0, 0, 0, 0.28);
		transition: box-shadow 0.2s ease;
	}
	.chalkboard.done .chalk-face {
		box-shadow:
			inset 0 4px 10px rgba(0, 0, 0, 0.28),
			0 0 0 3px rgba(93, 168, 95, 0.5);
	}
	.chalk-prompt {
		margin: 0;
		font-size: 1.5rem;
		font-weight: 800;
		line-height: 1.2;
		color: #fffdf7;
		font-family: 'Chalkboard SE', 'Comic Sans MS', 'Trebuchet MS', sans-serif;
	}
	.chalk-prompt.idle {
		font-size: 1.28rem;
		max-width: 34rem;
	}
	.chalk-title {
		margin: 0;
		font-size: 1.3rem;
		font-weight: 800;
		line-height: 1.2;
		color: #fffdf7;
		font-family: 'Chalkboard SE', 'Comic Sans MS', 'Trebuchet MS', sans-serif;
	}
	.chalk-sub {
		margin: 0;
		font-size: 0.95rem;
		font-weight: 600;
		line-height: 1.35;
		color: #dfe9e2;
	}
	.chalk-hint {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		margin: 0.1rem 0 0;
		padding: 0.2rem 0.65rem 0.2rem 0.45rem;
		border-radius: 999px;
		background: rgba(247, 242, 228, 0.14);
		font-size: 0.98rem;
		font-weight: 700;
		color: #fffdf7;
	}
	.chalk-blank {
		display: inline-grid;
		place-items: center;
		min-width: 2rem;
		height: 2rem;
		padding: 0 0.35rem;
		border-radius: 0.45rem;
		border: 2px dashed #f2d99f;
		color: #f2d99f;
		font-size: 1.35rem;
		font-weight: 800;
		line-height: 1;
		animation: chalk-pop 0.32s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.chalk-recap {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.45rem 0.75rem;
		margin: 0.15rem 0 0;
		padding: 0;
		list-style: none;
	}
	.chalk-recap.small {
		margin-top: 0.25rem;
	}
	.chalk-recap li {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		animation: chalk-pop 0.3s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.chalk-letter-tile {
		display: inline-grid;
		place-items: center;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 0.4rem;
		background: var(--honey);
		color: #4a342e;
		font-size: 1rem;
		font-weight: 800;
		line-height: 1;
	}
	.chalk-word {
		font-size: 1.05rem;
		font-weight: 700;
		color: #fffdf7;
		font-family: 'Chalkboard SE', 'Comic Sans MS', 'Trebuchet MS', sans-serif;
	}
	.chalk-tray {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.1rem 0.45rem 0.05rem;
		min-height: 0.85rem;
	}
	.chalk-piece {
		display: inline-block;
		width: 1.5rem;
		height: 0.32rem;
		border-radius: 999px;
		box-shadow: 0 2px 0 rgba(80, 50, 25, 0.28);
	}
	.chalk-piece.white {
		background: #f7f2e4;
	}
	.chalk-piece.honey {
		background: #f5a623;
	}
	.chalk-piece.sky {
		background: #8ec5ef;
	}

	/* Fruit crate */
	.zone-label {
		display: block;
		margin-bottom: 0.35rem;
		font-size: 0.74rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	.crate-card {
		margin-top: 0.85rem;
		padding: 0.65rem 0.8rem 0.75rem;
		border-radius: 1.1rem;
		border: 3px solid #d9b98a;
		background:
			repeating-linear-gradient(90deg, rgba(154, 106, 52, 0.05) 0 2px, transparent 2px 16px),
			linear-gradient(180deg, #f8e7c9, #f0d8b1);
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.55),
			0 4px 0 rgba(122, 84, 52, 0.12);
	}
	.crate-row {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: flex-start;
		gap: 0.7rem;
		min-height: 5.8rem;
	}
	.crate-fruit {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.1rem;
		padding: 0.35rem 0.65rem 0.4rem;
		border-radius: 1rem;
		border: 2px solid transparent;
		background: rgba(255, 253, 247, 0.55);
		cursor: grab;
		touch-action: none;
		transition:
			transform 0.12s ease,
			border-color 0.12s ease,
			box-shadow 0.12s ease,
			opacity 0.12s ease;
	}
	.crate-fruit img {
		display: block;
		width: 3.8rem;
		height: 3.8rem;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
		-webkit-user-drag: none;
	}
	.fruit-word {
		font-size: 0.88rem;
		font-weight: 800;
		color: var(--ink);
		white-space: nowrap;
		pointer-events: none;
	}
	.crate-fruit:hover:not(.dragging) {
		transform: translateY(-3px);
		border-color: var(--sky);
	}
	.crate-fruit.selected {
		border-color: var(--sky);
		background: #eaf4fd;
		box-shadow: 0 0 0 4px rgba(90, 169, 230, 0.22);
		transform: translateY(-4px) scale(1.03);
	}
	.crate-fruit.dragging {
		opacity: 0.32;
		border-color: var(--sky);
		border-style: dashed;
		transform: none;
	}
	.crate-fruit.hint:not(.selected) {
		border-color: var(--honey);
		background: #fff6e0;
		animation: hint-pulse 0.95s ease-in-out infinite;
	}
	.crate-empty {
		align-self: center;
		display: inline-grid;
		place-items: center;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 999px;
		background: #e4f5df;
		color: #2f6b33;
		font-size: 1.6rem;
		font-weight: 800;
		margin: 0.9rem 0;
	}

	/* Wicker baskets */
	.basket-row {
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.75rem;
		flex-wrap: wrap;
		margin-top: 0.9rem;
	}
	.wicker-basket {
		flex: 1 1 6.5rem;
		max-width: 12.5rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		padding: 0.3rem 0.4rem 0.45rem;
		border: 3px solid transparent;
		border-radius: 1.2rem;
		background: transparent;
		font: inherit;
		cursor: default;
		opacity: 0.82;
		transition:
			transform 0.12s ease,
			border-color 0.12s ease,
			background 0.12s ease,
			opacity 0.12s ease;
	}
	.wicker-basket.ready {
		opacity: 1;
		cursor: pointer;
	}
	.wicker-basket.ready:hover:not(.wrong):not(.hint) {
		transform: translateY(-3px);
		border-color: var(--sky);
		background: #f4faff;
	}
	.wicker-basket.filled:not(.wrong) {
		border-color: rgba(93, 168, 95, 0.38);
	}
	.wicker-basket.wrong {
		opacity: 1;
		border-color: var(--coral);
		background: #fdeceb;
		animation: basket-shake 0.45s ease;
	}
	.wicker-basket.hint:not(.wrong) {
		opacity: 1;
		border-color: var(--honey);
		background: #fff6e0;
	}
	.wicker-basket.hint .basket-tag {
		animation: hint-pulse 0.95s ease-in-out infinite;
	}
	.wicker-basket.hint-strong:not(.wrong) {
		box-shadow: 0 0 0 5px rgba(245, 166, 35, 0.28);
	}
	.wicker-basket.hovered {
		transform: translateY(-4px) scale(1.03);
		border-color: var(--sky);
		background: #eaf4fd;
		box-shadow: 0 0 0 5px rgba(90, 169, 230, 0.25);
	}
	.basket-tag {
		display: grid;
		place-items: center;
		width: 3.5rem;
		height: 2.9rem;
		border-radius: 0.8rem 0.8rem 0.4rem 0.4rem;
		border: 3px solid #fffdf7;
		background: var(--honey);
		color: #4a342e;
		font-size: 1.85rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			0 0 0 2px #e3b36a,
			0 4px 0 rgba(122, 84, 52, 0.18);
		position: relative;
		z-index: 1;
	}
	.basket-body {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-height: 4.7rem;
		margin-top: -0.2rem;
		padding: 0.45rem 0.35rem 0.35rem;
		border-radius: 0.6rem 0.6rem 1.3rem 1.3rem;
		border: 3px solid #c99a62;
		background:
			repeating-linear-gradient(45deg, rgba(150, 97, 44, 0.1) 0 6px, transparent 6px 12px),
			#f3ddb8;
		box-shadow: inset 0 3px 0 rgba(255, 255, 255, 0.4);
	}
	.basket-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.15rem;
	}
	.basket-fruits img {
		display: block;
		width: 2.7rem;
		height: 2.7rem;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
		-webkit-user-drag: none;
		animation: fruit-land 0.34s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.basket-empty {
		font-size: 0.82rem;
		font-weight: 700;
		color: rgba(90, 58, 31, 0.62);
		text-align: center;
		padding: 0 0.15rem;
	}

	/* Feedback + actions */
	.feedback {
		margin: 0.65rem 0 0;
		min-height: 2rem;
		text-align: center;
		font-size: 1.15rem;
		font-weight: 800;
		line-height: 1.35;
	}
	.feedback.good {
		color: #2f6b33;
	}
	.feedback.retry {
		color: #a0483e;
	}
	.crate-actions {
		margin-top: 0.65rem;
		display: flex;
		justify-content: center;
	}

	/* Drag ghost */
	.drag-ghost {
		position: fixed;
		z-index: 2000;
		width: 4.6rem;
		height: 4.6rem;
		object-fit: contain;
		pointer-events: none;
		transform: translate(-50%, -58%) scale(1.1) rotate(-4deg);
		filter: drop-shadow(0 8px 10px rgba(70, 50, 30, 0.28));
		-webkit-user-drag: none;
	}

	/* Win view */
	.win-fruits {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		margin: 0.25rem 0 0.35rem;
	}
	.win-fruits img {
		display: block;
		width: 3.4rem;
		height: 3.4rem;
		object-fit: contain;
		animation: fruit-land 0.45s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.win-fruits img:nth-child(2) {
		animation-delay: 90ms;
	}
	.win-fruits img:nth-child(3) {
		animation-delay: 180ms;
	}

	@keyframes basket-shake {
		0%,
		100% {
			transform: translateX(0);
		}
		25% {
			transform: translateX(-5px);
		}
		75% {
			transform: translateX(5px);
		}
	}
	@keyframes hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.09);
		}
	}
	@keyframes fruit-land {
		0%,
		58% {
			opacity: 0;
			transform: translateY(-1.1rem) scale(0.4);
		}
		80% {
			opacity: 1;
			transform: translateY(0.1rem) scale(1.12);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}
	@keyframes chalk-pop {
		0% {
			opacity: 0;
			transform: scale(0.6) translateY(0.2rem);
		}
		100% {
			opacity: 1;
			transform: scale(1) translateY(0);
		}
	}
	@media (max-width: 40rem) {
		.crate-fruit img {
			width: 3.2rem;
			height: 3.2rem;
		}
		.fruit-word {
			font-size: 0.8rem;
		}
		.basket-row {
			flex-wrap: nowrap;
			gap: 0.4rem;
		}
		.wicker-basket {
			flex: 1 1 0;
			min-width: 0;
			max-width: none;
			padding: 0.25rem 0.2rem 0.35rem;
		}
		.basket-tag {
			width: 2.8rem;
			height: 2.4rem;
			font-size: 1.5rem;
		}
		.basket-body {
			min-height: 4rem;
			padding: 0.35rem 0.2rem 0.3rem;
		}
		.basket-fruits img {
			width: 2.2rem;
			height: 2.2rem;
		}
		.basket-empty {
			font-size: 0.72rem;
		}
		.chalk-prompt {
			font-size: 1.3rem;
		}
		.chalk-prompt.idle {
			font-size: 1.12rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.wicker-basket.wrong,
		.wicker-basket.hint .basket-tag,
		.crate-fruit.hint,
		.basket-fruits img,
		.chalk-blank,
		.chalk-recap li,
		.win-fruits img {
			animation: none;
		}
		.crate-fruit,
		.wicker-basket,
		.chalk-face {
			transition: none;
		}
		.basket-fruits img,
		.win-fruits img {
			opacity: 1;
			transform: none;
		}
	}
</style>
