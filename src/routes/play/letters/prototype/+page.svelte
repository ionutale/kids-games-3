<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — First letters redesign, round 3.
	 * Chosen mechanic: A — Letter baskets (iteration A Classroom baskets).
	 * Three interaction + sticker/UI iterations, switchable by tabs; pure
	 * rules live in `#lib/letters-prototype.js`. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { WordLocale } from '#lib/letters.js';
	import type { FruitId } from '#lib/count-fruit.js';
	import {
		SORT_ROUNDS,
		initialOf,
		wordOf,
		sortBaskets,
		sortInitial,
		sortRound,
		sortComplete,
		sortUnplaced,
		sortSelect,
		sortToBasket,
		sortPlacedIn,
		sortNext,
		sortReset,
		sortedPairs,
		hintLetterFor,
		type SortState,
		PROTOTYPE_ITERATIONS,
		isPrototypeIterationKey,
		type PrototypeIterationKey
	} from '#lib/letters-prototype.js';

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(
		isPrototypeIterationKey(variant) ? variant : 'A'
	);

	let sortA = $state<SortState>(sortInitial());
	let sortB = $state<SortState>(sortInitial());
	let sortC = $state<SortState>(sortInitial());

	// A — chalkboard helper
	let hintsA = $state(0);
	// B — lidded wicker baskets
	let lidB = $state<string | null>(null);
	let burstB = $state(0);
	// C — cubby shelf
	let openC = $state<string | null>(null);

	let lidTimer: ReturnType<typeof setTimeout> | null = null;
	let burstTimer: ReturnType<typeof setTimeout> | null = null;
	let trayTimer: ReturnType<typeof setTimeout> | null = null;
	let alive = true;
	const flying: HTMLImageElement[] = [];

	const SPARKLES = [
		{ x: '-11rem', y: '-5rem', r: '-40deg' },
		{ x: '-7rem', y: '-8.5rem', r: '25deg' },
		{ x: '-1.5rem', y: '-9.5rem', r: '-15deg' },
		{ x: '4rem', y: '-9rem', r: '35deg' },
		{ x: '9rem', y: '-7rem', r: '-30deg' },
		{ x: '11.5rem', y: '-2.5rem', r: '20deg' },
		{ x: '-10rem', y: '-0.5rem', r: '10deg' },
		{ x: '8rem', y: '1.5rem', r: '-20deg' }
	] as const;

	const active = $derived(
		PROTOTYPE_ITERATIONS.find((item) => item.key === iteration) ?? PROTOTYPE_ITERATIONS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const wl = $derived(locale as WordLocale);
	const backHref = $derived(localizeHref('/play/letters', { locale }));

	// ── A — Chalkboard helper ───────────────────────────────────────────────
	const roundA = $derived(sortRound(sortA));
	const basketsA = $derived(sortBaskets(wl, roundA ?? []));
	const crateA = $derived(sortUnplaced(sortA));
	const selectedA = $derived(sortA.selectedFruit);
	const completeA = $derived(sortComplete(sortA));
	const hintLetterA = $derived(
		completeA ? null : hintLetterFor(wl, selectedA, hintsA)
	);
	const recapA = $derived(roundA ? sortedPairs(wl, roundA, sortA.placed) : []);
	const subA = $derived.by(() => {
		if (sortA.finished) return '';
		if (completeA) return 'All sorted! Every fruit is in its letter basket.';
		if (selectedA) return 'Tap the basket with its first letter.';
		return 'Tap a fruit in the crate, then tap its letter basket.';
	});
	const feedbackA = $derived.by(() => {
		if (sortA.finished || !roundA) return '';
		if (sortA.wrongKey !== null && selectedA) {
			return `Not quite — try another basket for ${wordOf(wl, selectedA)}.`;
		}
		if (completeA) return 'Yes — every fruit is sorted!';
		return '';
	});

	// ── B — Lidded wicker baskets ───────────────────────────────────────────
	const roundB = $derived(sortRound(sortB));
	const basketsB = $derived(sortBaskets(wl, roundB ?? []));
	const crateB = $derived(sortUnplaced(sortB));
	const selectedB = $derived(sortB.selectedFruit);
	const completeB = $derived(sortComplete(sortB));
	const titleB = $derived.by(() => {
		if (sortB.finished || !roundB) return '';
		if (completeB) return 'Crate sorted!';
		return selectedB ? m.letters_prompt({ word: wordOf(wl, selectedB) }) : 'Sort the fruit by first letter';
	});
	const subB = $derived.by(() => {
		if (sortB.finished) return '';
		if (completeB) return 'All three fruits are in their letter baskets.';
		if (selectedB) return 'Tap the basket with its first letter.';
		return 'Tap a fruit in the crate, then tap its lidded basket.';
	});
	const feedbackB = $derived.by(() => {
		if (sortB.finished || !roundB) return '';
		if (sortB.wrongKey !== null) {
			const fruit = sortB.wrongKey.split(':')[1] as FruitId;
			return `Not quite — try another basket for ${wordOf(wl, fruit)}.`;
		}
		if (completeB) return 'Yes — every fruit is sorted!';
		return '';
	});

	// ── C — Cubby shelf ─────────────────────────────────────────────────────
	const roundC = $derived(sortRound(sortC));
	const basketsC = $derived(sortBaskets(wl, roundC ?? []));
	const crateC = $derived(sortUnplaced(sortC));
	const selectedC = $derived(sortC.selectedFruit);
	const completeC = $derived(sortComplete(sortC));
	const titleC = $derived.by(() => {
		if (sortC.finished || !roundC) return '';
		if (completeC) return 'Cubby shelf sorted!';
		return selectedC ? m.letters_prompt({ word: wordOf(wl, selectedC) }) : 'Sort the fruit by first letter';
	});
	const subC = $derived.by(() => {
		if (sortC.finished) return '';
		if (completeC) return 'All three fruits are in their letter cubbies.';
		if (selectedC) return 'Tap the cubby with its first letter.';
		return 'Tap a fruit in the crate, then tap its letter cubby.';
	});
	const feedbackC = $derived.by(() => {
		if (sortC.finished || !roundC) return '';
		if (sortC.wrongKey !== null) {
			const fruit = sortC.wrongKey.split(':')[1] as FruitId;
			return `Not quite — try another cubby for ${wordOf(wl, fruit)}.`;
		}
		if (completeC) return 'Yes — every fruit is sorted!';
		return '';
	});

	function fruitSrc(fruit: FruitId): string {
		return `/stickers/fruits/${fruit}.webp`;
	}

	function prefersReducedMotion(): boolean {
		return (
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}

	function flyFruit(from: DOMRect, to: DOMRect, fruit: FruitId, duration = 340): void {
		if (typeof document === 'undefined') return;
		const img = document.createElement('img');
		img.src = fruitSrc(fruit);
		img.alt = '';
		img.setAttribute('aria-hidden', 'true');
		img.dataset.flyingFruit = 'true';
		const startSize = Math.max(28, Math.min(from.width, from.height) * 0.86);
		const endSize = Math.max(24, Math.min(to.width, to.height) * 0.62);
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
			{ duration, easing: 'cubic-bezier(0.22, 0.8, 0.3, 1)', fill: 'forwards' }
		);
		const cleanup = () => {
			img.remove();
			const index = flying.indexOf(img);
			if (index >= 0) flying.splice(index, 1);
		};
		animation.addEventListener('finish', cleanup);
		animation.addEventListener('cancel', cleanup);
	}

	// A — tap fruit, then tap a basket; wrong tap or hint chip reveals the letter
	function selectFruitA(fruit: FruitId): void {
		if (sortA.finished || completeA) return;
		const next = sortSelect(sortA, fruit);
		if (next.selectedFruit !== sortA.selectedFruit) hintsA = 0;
		sortA = next;
	}

	function pickBasketA(letter: string): void {
		if (sortA.finished || completeA || selectedA === null) return;
		const fruit = selectedA;
		const correct = initialOf(wl, fruit) === letter;
		let from: DOMRect | null = null;
		let to: DOMRect | null = null;
		if (correct && typeof document !== 'undefined') {
			from = document.querySelector(`[data-a-fruit="${fruit}"]`)?.getBoundingClientRect() ?? null;
			to = document.querySelector(`[data-a-body="${letter}"]`)?.getBoundingClientRect() ?? null;
		}
		if (!correct) hintsA += 1;
		sortA = sortToBasket(sortA, wl, letter);
		if (correct) hintsA = 0;
		if (correct && from && to && !prefersReducedMotion()) flyFruit(from, to, fruit);
	}

	function askHintA(): void {
		if (sortA.finished || completeA || selectedA === null) return;
		hintsA += 1;
	}

	// B — tap fruit, then tap a lidded basket; lid flips open as the fruit hops in
	function selectFruitB(fruit: FruitId): void {
		if (sortB.finished || completeB) return;
		sortB = sortSelect(sortB, fruit);
	}

	function pickBasketB(letter: string): void {
		if (sortB.finished || completeB || selectedB === null) return;
		const fruit = selectedB;
		const correct = initialOf(wl, fruit) === letter;
		let from: DOMRect | null = null;
		let to: DOMRect | null = null;
		if (correct && typeof document !== 'undefined') {
			from = document.querySelector(`[data-b-fruit="${fruit}"]`)?.getBoundingClientRect() ?? null;
			to = document.querySelector(`[data-b-body="${letter}"]`)?.getBoundingClientRect() ?? null;
		}
		if (correct) {
			if (lidTimer) clearTimeout(lidTimer);
			lidB = letter;
			lidTimer = setTimeout(() => {
				if (alive) lidB = null;
			}, 460);
		}
		const next = sortToBasket(sortB, wl, letter);
		sortB = next;
		if (correct && from && to && !prefersReducedMotion()) flyFruit(from, to, fruit, 380);
		if (correct && sortComplete(next)) {
			burstB += 1;
			if (burstTimer) clearTimeout(burstTimer);
			burstTimer = setTimeout(() => {
				if (alive) burstB = 0;
			}, 1050);
		}
	}

	// C — tap fruit, then tap a letter cubby; its tray slides out and the fruit drops in
	function selectFruitC(fruit: FruitId): void {
		if (sortC.finished || completeC) return;
		sortC = sortSelect(sortC, fruit);
	}

	function pickCubbyC(letter: string): void {
		if (sortC.finished || completeC || selectedC === null) return;
		const fruit = selectedC;
		const correct = initialOf(wl, fruit) === letter;
		if (correct) {
			if (trayTimer) clearTimeout(trayTimer);
			openC = letter;
			trayTimer = setTimeout(() => {
				if (alive) openC = null;
			}, 640);
		}
		sortC = sortToBasket(sortC, wl, letter);
	}

	function resetActive(): void {
		if (iteration === 'A') {
			sortA = sortReset();
			hintsA = 0;
		} else if (iteration === 'B') {
			sortB = sortReset();
			lidB = null;
			burstB = 0;
			if (lidTimer) clearTimeout(lidTimer);
			if (burstTimer) clearTimeout(burstTimer);
		} else {
			sortC = sortReset();
			openC = null;
			if (trayTimer) clearTimeout(trayTimer);
		}
	}

	onDestroy(() => {
		alive = false;
		if (lidTimer) clearTimeout(lidTimer);
		if (burstTimer) clearTimeout(burstTimer);
		if (trayTimer) clearTimeout(trayTimer);
		for (const img of flying.splice(0)) img.remove();
	});
</script>

<svelte:head>
	<title>Lumi — First letters redesign round 3 (Classroom baskets)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.letters_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 3 · not shipped</span>
	<h1>3 interaction + sticker rounds for Classroom baskets</h1>
	<p>
		Chosen so far: Letter baskets, iteration A Classroom baskets — tap a fruit in the crate, then
		tap the wicker basket labelled with its first letter. All three round-3 iterations keep those
		rules (3 crates of 3 fruits, calm retry, Next crate) and the realistic fruit stickers, and
		explore teaching + hints (A), motion + basket art (B), and a different classroom container (C).
		Play all three, then choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Classroom basket iterations">
	{#each PROTOTYPE_ITERATIONS as item (item.key)}
		<button
			class="proto-tab"
			class:active={iteration === item.key}
			type="button"
			role="tab"
			aria-selected={iteration === item.key}
			onclick={() => (iteration = item.key)}
		>
			<span class="proto-tab-key">{item.key}</span>
			<span class="proto-tab-copy">
				<strong>{item.label}</strong>
				<small>{item.tagline}</small>
			</span>
		</button>
	{/each}
</div>

<div class="proto-work" role="tabpanel" aria-label={active.label}>
	<div class="card proto-play-card">
		{#if iteration === 'A'}
			{#if sortA.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>All baskets filled!</h2>
					<p>You sorted every fruit into its first-letter basket across all {SORT_ROUNDS.length} crates.</p>
					<button class="btn" type="button" onclick={() => resetActive()}>Play again</button>
				</div>
			{:else if roundA}
				<p class="proto-kicker">Crate {sortA.roundIndex + 1} of {SORT_ROUNDS.length}</p>
				<h2 class="proto-title">Sort the fruit by first letter</h2>
				<p class="proto-sub">{subA}</p>

				<div class="chalkboard" class:hint={hintLetterA !== null} class:done={completeA}>
					<div class="chalk-frame">
						<div class="chalk-face">
							{#if completeA}
								<p class="chalk-kicker">Well sorted!</p>
								<ul class="chalk-recap">
									{#each recapA as pair (pair.fruit)}
										<li>
											<span class="chalk-letter-tile">{pair.letter}</span>
											<span class="chalk-word">{pair.word}</span>
										</li>
									{/each}
								</ul>
							{:else if selectedA}
								<p class="chalk-prompt">{m.letters_prompt({ word: wordOf(wl, selectedA) })}</p>
								{#if hintLetterA}
									<p class="chalk-hint">
										Look at the first letter: <span class="chalk-blank">{hintLetterA}</span>
									</p>
								{:else}
									<p class="chalk-sub">Tap the basket with its first letter.</p>
								{/if}
								{#if recapA.length > 0}
									<ul class="chalk-recap small">
										{#each recapA as pair (pair.fruit)}
											<li>
												<span class="chalk-letter-tile">{pair.letter}</span>
												<span class="chalk-word">{pair.word}</span>
											</li>
										{/each}
									</ul>
								{/if}
							{:else}
								<p class="chalk-kicker">Classroom sorting</p>
								<p class="chalk-sub">
									Tap a fruit in the crate, then tap the letter basket it belongs in.
								</p>
								{#if recapA.length > 0}
									<ul class="chalk-recap">
										{#each recapA as pair (pair.fruit)}
											<li>
												<span class="chalk-letter-tile">{pair.letter}</span>
												<span class="chalk-word">{pair.word}</span>
											</li>
										{/each}
									</ul>
								{/if}
							{/if}
						</div>
						<div class="chalk-tray">
							<span class="chalk-piece white" aria-hidden="true"></span>
							<span class="chalk-piece honey" aria-hidden="true"></span>
							<span class="chalk-piece sky" aria-hidden="true"></span>
							<button
								class="hint-chip"
								type="button"
								onclick={askHintA}
								disabled={selectedA === null || completeA}
							>
								? Hint
							</button>
						</div>
					</div>
				</div>

				<div class="crate-card">
					<span class="zone-label">Fruit crate</span>
					<div class="crate-row">
						{#each crateA as fruit (fruit)}
							<button
								class="crate-fruit"
								class:selected={selectedA === fruit}
								data-a-fruit={fruit}
								type="button"
								onclick={() => selectFruitA(fruit)}
								aria-label={`Pick ${wordOf(wl, fruit)}`}
								aria-pressed={selectedA === fruit}
							>
								<img src={fruitSrc(fruit)} alt="" aria-hidden="true" draggable="false" />
								<span class="fruit-word">{wordOf(wl, fruit)}</span>
							</button>
						{/each}
						{#if crateA.length === 0}
							<span class="crate-empty">Crate is empty — all sorted!</span>
						{/if}
					</div>
				</div>

				<div class="basket-row">
					{#each basketsA as letter (letter)}
						{@const contents = sortPlacedIn(wl, roundA, sortA.placed, letter)}
						<button
							class="wicker-basket"
							class:ready={selectedA !== null && !completeA}
							class:wrong={sortA.wrongKey?.startsWith(`${letter}:`) ?? false}
							class:hint={hintLetterA === letter && selectedA !== null && !completeA}
							class:filled={contents.length > 0}
							type="button"
							data-a-basket={letter}
							disabled={selectedA === null || completeA}
							onclick={() => pickBasketA(letter)}
							aria-label={`${letter} basket`}
						>
							<span class="basket-tag">{letter}</span>
							<span class="basket-body" data-a-body={letter}>
								{#if contents.length > 0}
									<span class="basket-fruits">
										{#each contents as fruit (fruit)}
											<img src={fruitSrc(fruit)} alt="" aria-hidden="true" draggable="false" />
										{/each}
									</span>
								{:else}
									<span class="basket-empty">Drop here</span>
								{/if}
							</span>
						</button>
					{/each}
				</div>

				<p class="feedback" class:good={completeA} class:retry={sortA.wrongKey !== null}>
					{feedbackA}
				</p>
				{#if completeA}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={() => (sortA = sortNext(sortA))}>
							{sortA.roundIndex + 1 >= SORT_ROUNDS.length ? 'Finish sorting' : 'Next crate'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if iteration === 'B'}
			{#if sortB.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>All baskets filled!</h2>
					<p>You sorted every fruit into its first-letter basket across all {SORT_ROUNDS.length} crates.</p>
					<button class="btn" type="button" onclick={() => resetActive()}>Play again</button>
				</div>
			{:else if roundB}
				<p class="proto-kicker">Crate {sortB.roundIndex + 1} of {SORT_ROUNDS.length}</p>
				<h2 class="proto-title">{titleB}</h2>
				<p class="proto-sub">{subB}</p>

				<div class="crate-card">
					<span class="zone-label">Fruit crate</span>
					<div class="crate-row">
						{#each crateB as fruit (fruit)}
							<button
								class="crate-fruit"
								class:selected={selectedB === fruit}
								data-b-fruit={fruit}
								type="button"
								onclick={() => selectFruitB(fruit)}
								aria-label={`Pick ${wordOf(wl, fruit)}`}
								aria-pressed={selectedB === fruit}
							>
								<img src={fruitSrc(fruit)} alt="" aria-hidden="true" draggable="false" />
								<span class="fruit-word">{wordOf(wl, fruit)}</span>
							</button>
						{/each}
						{#if crateB.length === 0}
							<span class="crate-empty">Crate is empty — all sorted!</span>
						{/if}
					</div>
				</div>

				<div class="basket-row lidded-row">
					{#each basketsB as letter (letter)}
						{@const contents = sortPlacedIn(wl, roundB, sortB.placed, letter)}
						<button
							class="lidded-basket"
							class:ready={selectedB !== null && !completeB}
							class:wrong={sortB.wrongKey?.startsWith(`${letter}:`) ?? false}
							class:filled={contents.length > 0}
							class:open={lidB === letter}
							type="button"
							data-b-basket={letter}
							disabled={selectedB === null || completeB}
							onclick={() => pickBasketB(letter)}
							aria-label={`${letter} basket`}
						>
							<span class="lid" aria-hidden="true"><span class="lid-knob"></span></span>
							<span class="lidded-tag">{letter}</span>
							<span class="lidded-body" data-b-body={letter}>
								{#if contents.length > 0}
									<span class="basket-fruits">
										{#each contents as fruit (fruit)}
											<img src={fruitSrc(fruit)} alt="" aria-hidden="true" draggable="false" />
										{/each}
									</span>
								{:else}
									<span class="basket-empty">Drop here</span>
								{/if}
								{#if contents.length > 0}
									<span class="seal" aria-hidden="true">✓</span>
								{/if}
							</span>
						</button>
					{/each}
				</div>

				<p class="feedback" class:good={completeB} class:retry={sortB.wrongKey !== null}>
					{feedbackB}
				</p>
				{#if completeB}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={() => (sortB = sortNext(sortB))}>
							{sortB.roundIndex + 1 >= SORT_ROUNDS.length ? 'Finish sorting' : 'Next crate'}
						</button>
					</div>
				{/if}

				{#if burstB > 0}
					{#key burstB}
						<span class="sparkle-layer" aria-hidden="true">
							{#each SPARKLES as spot, index (index)}
								<i
									class="spark"
									style={`--dx:${spot.x}; --dy:${spot.y}; --rot:${spot.r}; animation-delay:${index * 30}ms;`}
								>
									★
								</i>
							{/each}
						</span>
					{/key}
				{/if}
			{/if}
		{:else if sortC.finished}
			<div class="proto-done">
				<span class="proto-done-mark" aria-hidden="true">✓</span>
				<h2>All cubbies filled!</h2>
				<p>You sorted every fruit into its first-letter cubby across all {SORT_ROUNDS.length} crates.</p>
				<button class="btn" type="button" onclick={() => resetActive()}>Play again</button>
			</div>
		{:else if roundC}
			<p class="proto-kicker">Crate {sortC.roundIndex + 1} of {SORT_ROUNDS.length}</p>
			<h2 class="proto-title">{titleC}</h2>
			<p class="proto-sub">{subC}</p>

			<div class="crate-card">
				<span class="zone-label">Fruit crate</span>
				<div class="crate-row">
					{#each crateC as fruit (fruit)}
						<button
							class="crate-fruit"
							class:selected={selectedC === fruit}
							data-c-fruit={fruit}
							type="button"
							onclick={() => selectFruitC(fruit)}
							aria-label={`Pick ${wordOf(wl, fruit)}`}
							aria-pressed={selectedC === fruit}
						>
							<img src={fruitSrc(fruit)} alt="" aria-hidden="true" draggable="false" />
							<span class="fruit-word">{wordOf(wl, fruit)}</span>
						</button>
					{/each}
					{#if crateC.length === 0}
						<span class="crate-empty">Crate is empty — all sorted!</span>
					{/if}
				</div>
			</div>

			<div class="cubby-shelf" class:complete={completeC}>
				<div class="shelf-top" aria-hidden="true">
					<span class="shelf-title">Letter cubbies</span>
					{#if completeC}
						<span class="shelf-stamp">★</span>
					{/if}
				</div>
				<div class="cubby-row">
					{#each basketsC as letter (letter)}
						{@const contents = sortPlacedIn(wl, roundC, sortC.placed, letter)}
						<button
							class="cubby"
							class:ready={selectedC !== null && !completeC}
							class:wrong={sortC.wrongKey?.startsWith(`${letter}:`) ?? false}
							class:filled={contents.length > 0}
							class:open={openC === letter}
							type="button"
							data-c-cubby={letter}
							disabled={selectedC === null || completeC}
							onclick={() => pickCubbyC(letter)}
							aria-label={`${letter} cubby`}
						>
							<span class="cubby-letter">{letter}</span>
							<span class="cubby-tray">
								{#if contents.length > 0}
									<span class="basket-fruits">
										{#each contents as fruit (fruit)}
											<img src={fruitSrc(fruit)} alt="" aria-hidden="true" draggable="false" />
										{/each}
									</span>
								{:else}
									<span class="basket-empty">Drop here</span>
								{/if}
								{#if contents.length > 0}
									<span class="seal" aria-hidden="true">✓</span>
								{/if}
							</span>
						</button>
					{/each}
				</div>
				<div class="shelf-base" aria-hidden="true"></div>
			</div>

			<p class="feedback" class:good={completeC} class:retry={sortC.wrongKey !== null}>
				{feedbackC}
			</p>
			{#if completeC}
				<div class="proto-actions">
					<button class="btn" type="button" onclick={() => (sortC = sortNext(sortC))}>
						{sortC.roundIndex + 1 >= SORT_ROUNDS.length ? 'Finish sorting' : 'Next crate'}
					</button>
				</div>
			{/if}
		{/if}
	</div>

	<aside class="card proto-state-card" aria-label="Current state">
		<div class="proto-state-head">
			<h2>Current state</h2>
			<span class="proto-state-mechanic">{active.key} · {active.label}</span>
		</div>

		{#if iteration === 'A'}
			<dl class="proto-state">
				<div><dt>Crate</dt><dd>{sortA.finished ? 'done' : `${sortA.roundIndex + 1} of ${SORT_ROUNDS.length}`}</dd></div>
				<div><dt>Selected</dt><dd>{selectedA ? wordOf(wl, selectedA) : '—'}</dd></div>
				<div><dt>Placed</dt><dd>{sortA.placed.length ? sortA.placed.map((f) => `${wordOf(wl, f)}→${initialOf(wl, f)}`).join(', ') : '—'}</dd></div>
				<div><dt>Baskets</dt><dd>{basketsA.join(', ') || '—'}</dd></div>
				<div><dt>Hint letter</dt><dd>{hintLetterA ?? '—'}</dd></div>
				<div><dt>Wrong basket</dt><dd>{sortA.wrongKey ? sortA.wrongKey.split(':')[0] : '—'}</dd></div>
				<div><dt>Result</dt><dd>{sortA.finished ? 'finished' : completeA ? 'sorted' : sortA.wrongKey !== null ? 'try again' : selectedA ? (hintLetterA ? 'hint shown' : 'pick a basket') : 'pick a fruit'}</dd></div>
			</dl>
		{:else if iteration === 'B'}
			<dl class="proto-state">
				<div><dt>Crate</dt><dd>{sortB.finished ? 'done' : `${sortB.roundIndex + 1} of ${SORT_ROUNDS.length}`}</dd></div>
				<div><dt>Selected</dt><dd>{selectedB ? wordOf(wl, selectedB) : '—'}</dd></div>
				<div><dt>Placed</dt><dd>{sortB.placed.length ? sortB.placed.map((f) => `${wordOf(wl, f)}→${initialOf(wl, f)}`).join(', ') : '—'}</dd></div>
				<div><dt>Baskets</dt><dd>{basketsB.join(', ') || '—'}</dd></div>
				<div><dt>Lid open</dt><dd>{lidB ?? '—'}</dd></div>
				<div><dt>Wrong basket</dt><dd>{sortB.wrongKey ? sortB.wrongKey.split(':')[0] : '—'}</dd></div>
				<div><dt>Result</dt><dd>{sortB.finished ? 'finished' : completeB ? 'sorted' : sortB.wrongKey !== null ? 'try again' : selectedB ? 'pick a basket' : 'pick a fruit'}</dd></div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div><dt>Crate</dt><dd>{sortC.finished ? 'done' : `${sortC.roundIndex + 1} of ${SORT_ROUNDS.length}`}</dd></div>
				<div><dt>Selected</dt><dd>{selectedC ? wordOf(wl, selectedC) : '—'}</dd></div>
				<div><dt>Placed</dt><dd>{sortC.placed.length ? sortC.placed.map((f) => `${wordOf(wl, f)}→${initialOf(wl, f)}`).join(', ') : '—'}</dd></div>
				<div><dt>Cubbies</dt><dd>{basketsC.join(', ') || '—'}</dd></div>
				<div><dt>Open tray</dt><dd>{openC ?? '—'}</dd></div>
				<div><dt>Wrong cubby</dt><dd>{sortC.wrongKey ? sortC.wrongKey.split(':')[0] : '—'}</dd></div>
				<div><dt>Result</dt><dd>{sortC.finished ? 'finished' : completeC ? 'sorted' : sortC.wrongKey !== null ? 'try again' : selectedC ? 'pick a cubby' : 'pick a fruit'}</dd></div>
			</dl>
		{/if}

		<button class="btn secondary proto-reset" type="button" onclick={resetActive}>
			Reset this iteration
		</button>
	</aside>
</div>

<div class="proto-try">
	<strong>What to try:</strong>
	{active.tryThis}
</div>

<style>
	.proto-banner {
		margin: 0.5rem 0 1rem;
		padding: 1.2rem 1.25rem 1rem;
		border-radius: var(--radius);
		border: 2px dashed var(--line);
		background: rgba(255, 253, 247, 0.84);
	}
	.proto-badge {
		display: inline-block;
		padding: 0.28rem 0.62rem;
		border-radius: 999px;
		background: #1f1b18;
		color: #fffdf7;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.proto-banner h1 {
		margin: 0.45rem 0 0.25rem;
		font-size: 1.85rem;
		line-height: 1.15;
	}
	.proto-banner p {
		margin: 0;
		max-width: 56rem;
		color: var(--ink-soft);
		font-size: 0.98rem;
	}
	.proto-tabs {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.6rem;
		margin-bottom: 1rem;
	}
	.proto-tab {
		display: flex;
		align-items: flex-start;
		gap: 0.55rem;
		padding: 0.7rem 0.8rem;
		border: 2px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		color: var(--ink);
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.proto-tab:hover {
		border-color: var(--sky);
	}
	.proto-tab.active {
		border-color: var(--honey);
		background: var(--honey);
		color: #3d281f;
		box-shadow: 0 4px 0 rgba(122, 84, 52, 0.18);
	}
	.proto-tab-key {
		display: inline-grid;
		place-items: center;
		flex: 0 0 auto;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 999px;
		background: #1f1b18;
		color: #fffdf7;
		font-size: 0.82rem;
		font-weight: 800;
	}
	.proto-tab-copy {
		display: flex;
		flex-direction: column;
		gap: 0.12rem;
		min-width: 0;
	}
	.proto-tab-copy strong {
		font-size: 1rem;
		line-height: 1.2;
	}
	.proto-tab-copy small {
		font-size: 0.76rem;
		line-height: 1.3;
		color: var(--ink-soft);
	}
	.proto-tab.active .proto-tab-copy small {
		color: #5b4033;
	}
	.proto-work {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 19.5rem;
		gap: 1rem;
		align-items: start;
	}
	.proto-play-card {
		position: relative;
		min-height: 30rem;
	}
	.proto-kicker {
		margin: 0;
		font-size: 0.78rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	.proto-title {
		margin: 0.15rem 0 0.3rem;
		font-size: 1.75rem;
		line-height: 1.15;
	}
	.proto-sub {
		margin: 0 0 0.8rem;
		color: var(--ink-soft);
		font-size: 0.95rem;
	}
	.zone-label {
		display: block;
		margin-bottom: 0.35rem;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}

	/* Shared crate + fruit buttons */
	.crate-card {
		padding: 0.65rem 0.8rem 0.75rem;
		border-radius: 1.1rem;
		border: 3px solid #d9b98a;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(154, 106, 52, 0.05) 0 2px,
				transparent 2px 16px
			),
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
		min-height: 6.2rem;
	}
	.crate-fruit {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.1rem;
		padding: 0.35rem 0.6rem 0.4rem;
		border-radius: 1rem;
		border: 2px solid transparent;
		background: rgba(255, 253, 247, 0.55);
		cursor: pointer;
		transition:
			transform 0.12s ease,
			border-color 0.12s ease,
			box-shadow 0.12s ease;
	}
	.crate-fruit img {
		display: block;
		width: 3.8rem;
		height: 3.8rem;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}
	.fruit-word {
		font-size: 0.86rem;
		font-weight: 800;
		color: var(--ink);
		white-space: nowrap;
	}
	.crate-fruit:hover:not(:disabled) {
		transform: translateY(-3px);
		border-color: var(--sky);
	}
	.crate-fruit.selected {
		border-color: var(--sky);
		background: #eaf4fd;
		box-shadow: 0 0 0 4px rgba(90, 169, 230, 0.22);
		transform: translateY(-4px) scale(1.03);
	}
	.crate-fruit:disabled {
		cursor: default;
	}
	.crate-empty {
		align-self: center;
		font-size: 0.92rem;
		font-weight: 700;
		color: var(--ink-soft);
		padding: 0.6rem;
	}

	/* Shared wicker basket pieces */
	.basket-row {
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.8rem;
		flex-wrap: wrap;
		margin-top: 0.9rem;
	}
	.wicker-basket {
		flex: 1 1 9rem;
		max-width: 13rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		padding: 0.3rem 0.45rem 0.45rem;
		border: 3px solid transparent;
		border-radius: 1.2rem;
		background: transparent;
		cursor: pointer;
		transition:
			transform 0.12s ease,
			border-color 0.12s ease,
			background 0.12s ease;
	}
	.wicker-basket:disabled {
		cursor: default;
		opacity: 0.78;
	}
	.wicker-basket.ready {
		opacity: 1;
	}
	.wicker-basket.ready:hover:not(.wrong):not(.hint) {
		transform: translateY(-3px);
		border-color: var(--sky);
		background: #f4faff;
	}
	.wicker-basket.wrong {
		border-color: var(--coral);
		background: #fdeceb;
		animation: basket-shake 0.45s ease;
	}
	.wicker-basket.filled:not(.wrong) {
		border-color: rgba(93, 168, 95, 0.38);
	}
	.wicker-basket.hint:not(.wrong) {
		border-color: var(--honey);
		background: #fff6e0;
	}
	.wicker-basket.hint .basket-tag {
		animation: hint-pulse 0.95s ease-in-out infinite;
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
		min-height: 4.9rem;
		margin-top: -0.2rem;
		padding: 0.45rem 0.4rem 0.35rem;
		border-radius: 0.6rem 0.6rem 1.3rem 1.3rem;
		border: 3px solid #c99a62;
		background:
			repeating-linear-gradient(
				45deg,
				rgba(150, 97, 44, 0.1) 0 6px,
				transparent 6px 12px
			),
			#f3ddb8;
		box-shadow: inset 0 3px 0 rgba(255, 255, 255, 0.4);
		position: relative;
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
		width: 2.8rem;
		height: 2.8rem;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
		animation: fruit-land 0.34s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.basket-empty {
		font-size: 0.8rem;
		font-weight: 700;
		color: rgba(90, 58, 31, 0.6);
	}
	.seal {
		position: absolute;
		top: -0.7rem;
		right: -0.45rem;
		display: inline-grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 999px;
		border: 2px solid #fffdf7;
		background: var(--leaf);
		color: #fff;
		font-size: 0.95rem;
		font-weight: 800;
		box-shadow: 0 2px 0 rgba(60, 110, 62, 0.3);
		animation: stamp-pop 0.34s cubic-bezier(0.34, 1.5, 0.64, 1) both;
		z-index: 2;
	}

	/* A — Chalkboard helper */
	.chalkboard {
		margin-bottom: 0.75rem;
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
		min-height: 6.4rem;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
		gap: 0.2rem;
		padding: 0.65rem 0.85rem 0.55rem;
		border-radius: 0.75rem;
		border: 4px solid #8a5a30;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(255, 255, 255, 0.025) 0 1px,
				transparent 1px 22px
			),
			radial-gradient(circle at 30% 20%, rgba(255, 255, 255, 0.08), transparent 60%),
			#2f4a3f;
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
	.chalk-kicker {
		margin: 0;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: #f2d99f;
	}
	.chalk-prompt {
		margin: 0;
		font-size: 1.5rem;
		font-weight: 800;
		line-height: 1.15;
		color: #fffdf7;
		font-family: 'Chalkboard SE', 'Comic Sans MS', 'Trebuchet MS', sans-serif;
	}
	.chalk-sub {
		margin: 0;
		font-size: 0.92rem;
		font-weight: 600;
		line-height: 1.35;
		color: #dfe9e2;
	}
	.chalk-hint {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		margin: 0.1rem 0 0;
		padding: 0.2rem 0.65rem 0.2rem 0.4rem;
		border-radius: 999px;
		background: rgba(247, 242, 228, 0.14);
		font-size: 0.95rem;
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
		gap: 0.45rem 0.7rem;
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
		font-size: 0.98rem;
		font-weight: 700;
		color: #fffdf7;
		font-family: 'Chalkboard SE', 'Comic Sans MS', 'Trebuchet MS', sans-serif;
	}
	.chalk-tray {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.1rem 0.35rem 0.05rem;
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
	.hint-chip {
		margin-left: auto;
		padding: 0.24rem 0.7rem;
		border-radius: 999px;
		border: 2px solid #fffdf7;
		background: #fff7e6;
		color: #4a342e;
		font: inherit;
		font-size: 0.8rem;
		font-weight: 800;
		cursor: pointer;
		box-shadow: 0 2px 0 rgba(80, 50, 25, 0.25);
	}
	.hint-chip:hover:not(:disabled) {
		background: #ffedc4;
	}
	.hint-chip:disabled {
		opacity: 0.45;
		cursor: default;
	}

	/* B — Lidded wicker baskets */
	.lidded-row {
		gap: 1.1rem;
		margin-top: 1.25rem;
	}
	.lidded-basket {
		position: relative;
		flex: 1 1 9rem;
		max-width: 13rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.15rem;
		padding: 0.55rem 0.45rem 0.45rem;
		border: 3px solid transparent;
		border-radius: 1.2rem;
		background: transparent;
		cursor: pointer;
		transition:
			transform 0.12s ease,
			border-color 0.12s ease,
			background 0.12s ease;
	}
	.lidded-basket:disabled {
		cursor: default;
		opacity: 0.78;
	}
	.lidded-basket.ready {
		opacity: 1;
	}
	.lidded-basket.ready:hover:not(.wrong) {
		transform: translateY(-3px);
		border-color: var(--sky);
		background: #f4faff;
	}
	.lidded-basket.wrong {
		border-color: var(--coral);
		background: #fdeceb;
		animation: basket-shake 0.45s ease;
	}
	.lidded-basket.filled:not(.wrong) {
		border-color: rgba(93, 168, 95, 0.38);
	}
	.lid {
		position: relative;
		display: block;
		width: 3.9rem;
		height: 1.15rem;
		margin-bottom: 0.35rem;
		border-radius: 999px 999px 0.35rem 0.35rem;
		border: 3px solid #b78149;
		border-bottom-color: #9c6b3a;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(122, 82, 40, 0.28) 0 3px,
				transparent 3px 8px
			),
			linear-gradient(180deg, #ecc58d, #d6a468);
		box-shadow: 0 3px 0 rgba(122, 84, 52, 0.18);
		transform-origin: 50% 100%;
		transform: perspective(260px) rotateX(0deg);
		transition: transform 0.2s cubic-bezier(0.34, 1.4, 0.64, 1);
		z-index: 3;
	}
	.lid-knob {
		position: absolute;
		left: 50%;
		top: -0.55rem;
		width: 1.25rem;
		height: 0.55rem;
		transform: translateX(-50%);
		border-radius: 999px 999px 0 0;
		border: 2px solid #b78149;
		border-bottom: none;
		background: #f3d7a6;
	}
	.lidded-basket.open .lid {
		transform: perspective(260px) rotateX(-62deg);
	}
	.lidded-tag {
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
		z-index: 2;
	}
	.lidded-body {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-height: 5.2rem;
		margin-top: -0.2rem;
		padding: 0.5rem 0.4rem 0.4rem;
		border-radius: 0.6rem 0.6rem 1.4rem 1.4rem;
		border: 3px solid #b78149;
		background:
			repeating-linear-gradient(
				45deg,
				rgba(140, 88, 38, 0.16) 0 6px,
				rgba(255, 255, 255, 0.08) 6px 9px,
				transparent 9px 15px
			),
			linear-gradient(180deg, #e5b87c, #c99357);
		box-shadow:
			inset 0 5px 10px rgba(96, 62, 30, 0.22),
			0 4px 0 rgba(122, 84, 52, 0.16);
	}
	.lidded-basket.open .lidded-body {
		box-shadow:
			inset 0 9px 14px rgba(60, 38, 18, 0.38),
			0 4px 0 rgba(122, 84, 52, 0.16);
	}
	.lidded-body .basket-fruits img {
		width: 2.9rem;
		height: 2.9rem;
		animation: fruit-land-lid 0.4s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.sparkle-layer {
		position: absolute;
		inset: 0;
		pointer-events: none;
		overflow: hidden;
		border-radius: var(--radius);
		z-index: 5;
	}
	.spark {
		position: absolute;
		left: 50%;
		top: 72%;
		font-style: normal;
		font-size: 1.3rem;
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
		font-size: 1rem;
	}

	/* C — Cubby shelf */
	.cubby-shelf {
		margin-top: 0.9rem;
		padding: 0.5rem 0.7rem 0.7rem;
		border-radius: 1.1rem;
		border: 3px solid #b07a44;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(122, 82, 40, 0.12) 0 2px,
				transparent 2px 18px
			),
			linear-gradient(180deg, #e2b77e, #cd9a5d);
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.35),
			0 5px 0 rgba(96, 62, 30, 0.22);
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.cubby-shelf.complete {
		border-color: #6cab6f;
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.35),
			0 0 0 4px rgba(93, 168, 95, 0.22),
			0 5px 0 rgba(96, 62, 30, 0.22);
	}
	.shelf-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 0.25rem 0.35rem;
	}
	.shelf-title {
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #6b4926;
	}
	.shelf-stamp {
		display: inline-grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 999px;
		border: 2px solid #fffdf7;
		background: var(--honey);
		color: #7a4a00;
		font-size: 0.9rem;
		line-height: 1;
		box-shadow: 0 2px 0 rgba(96, 62, 30, 0.28);
		animation: stamp-pop 0.38s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.cubby-row {
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.7rem;
		flex-wrap: wrap;
	}
	.cubby {
		position: relative;
		flex: 1 1 8.5rem;
		max-width: 13rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		padding: 0.45rem 0.4rem 0.45rem;
		border-radius: 0.6rem 0.6rem 0.9rem 0.9rem;
		border: 3px solid #9c6b3a;
		background:
			linear-gradient(180deg, rgba(52, 32, 16, 0.55), rgba(84, 52, 26, 0.35)),
			#6f4a27;
		box-shadow:
			inset 0 6px 12px rgba(30, 18, 8, 0.42),
			0 3px 0 rgba(70, 44, 20, 0.28);
		cursor: pointer;
		transition:
			border-color 0.12s ease,
			box-shadow 0.12s ease;
	}
	.cubby:disabled {
		cursor: default;
		opacity: 0.86;
	}
	.cubby.ready {
		opacity: 1;
	}
	.cubby.ready:hover:not(.wrong) {
		border-color: var(--sky);
		box-shadow:
			inset 0 6px 12px rgba(30, 18, 8, 0.42),
			0 0 0 3px rgba(90, 169, 230, 0.28);
	}
	.cubby.wrong {
		border-color: var(--coral);
		animation: basket-shake 0.45s ease;
	}
	.cubby.complete {
		border-color: rgba(93, 168, 95, 0.55);
	}
	.cubby-letter {
		display: grid;
		place-items: center;
		width: 3.2rem;
		height: 2.7rem;
		border-radius: 0.5rem;
		border: 3px solid #fffdf7;
		background: #fff7e6;
		color: #4a342e;
		font-size: 1.8rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			0 0 0 2px #d9b98a,
			0 3px 0 rgba(30, 18, 8, 0.28);
		transform: rotate(-1.5deg);
	}
	.cubby:nth-child(2n) .cubby-letter {
		background: #fdeccb;
		transform: rotate(1.5deg);
	}
	.cubby-tray {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-height: 4.9rem;
		padding: 0.4rem 0.35rem 0.35rem;
		border-radius: 0.45rem 0.45rem 0.75rem 0.75rem;
		border: 3px solid #c99a62;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(154, 106, 52, 0.09) 0 12px,
				rgba(255, 255, 255, 0.14) 12px 14px
			),
			linear-gradient(180deg, #f6e2c2, #e8cda4);
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.45),
			0 3px 0 rgba(70, 44, 20, 0.26);
		transition:
			transform 0.24s cubic-bezier(0.34, 1.35, 0.64, 1),
			box-shadow 0.24s ease,
			border-color 0.12s ease;
	}
	.cubby.ready:hover:not(.wrong) .cubby-tray {
		transform: translateY(-0.18rem);
		border-color: var(--sky);
	}
	.cubby.open .cubby-tray,
	.cubby.filled .cubby-tray {
		transform: translateY(0.35rem) scale(1.035);
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.45),
			0 6px 0 rgba(70, 44, 20, 0.24),
			0 9px 14px rgba(60, 38, 18, 0.2);
	}
	.cubby.wrong .cubby-tray {
		border-color: var(--coral);
		background: #fdeceb;
	}
	.cubby-tray .basket-fruits img {
		width: 2.7rem;
		height: 2.7rem;
		animation: fruit-drop-tray 0.34s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.cubby .seal {
		top: -0.65rem;
		right: -0.4rem;
	}
	.shelf-base {
		height: 0.5rem;
		margin: 0.45rem -0.25rem 0;
		border-radius: 0.4rem;
		background: linear-gradient(180deg, #b9834b, #96642f);
		box-shadow: 0 3px 0 rgba(70, 44, 20, 0.24);
	}

	.feedback {
		margin: 0.75rem 0 0;
		text-align: center;
		font-size: 1.05rem;
		font-weight: 700;
		color: var(--ink-soft);
	}
	.feedback.good {
		color: #2f6b33;
	}
	.feedback.retry {
		color: #a0483e;
	}
	.proto-actions {
		margin-top: 0.8rem;
		display: flex;
		justify-content: center;
	}
	.proto-done {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 0.4rem;
		padding: 2rem 0.5rem;
	}
	.proto-done-mark {
		display: inline-grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		border-radius: 999px;
		background: var(--leaf);
		color: white;
		font-size: 1.5rem;
		font-weight: 800;
	}
	.proto-done h2 {
		margin: 0.3rem 0 0;
	}
	.proto-done p {
		margin: 0 0 0.4rem;
		max-width: 26rem;
		color: var(--ink-soft);
	}
	.proto-state-card {
		padding: 1.1rem 1.15rem;
	}
	.proto-state-head {
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
		margin-bottom: 0.5rem;
	}
	.proto-state-head h2 {
		margin: 0;
		font-size: 1rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--ink-soft);
	}
	.proto-state-mechanic {
		font-size: 0.86rem;
		font-weight: 800;
	}
	.proto-state {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}
	.proto-state > div {
		display: grid;
		grid-template-columns: 6.2rem minmax(0, 1fr);
		gap: 0.5rem;
		padding: 0.3rem 0;
		border-bottom: 1px solid var(--line);
	}
	.proto-state dt {
		font-size: 0.74rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.03em;
		color: var(--ink-soft);
		padding-top: 0.12rem;
	}
	.proto-state dd {
		margin: 0;
		font-size: 0.84rem;
		line-height: 1.35;
		overflow-wrap: anywhere;
	}
	.proto-reset {
		margin-top: 0.8rem;
		width: 100%;
		font-size: 0.85rem;
		padding: 0.55rem 0.7rem;
	}
	.proto-try {
		margin-top: 1rem;
		padding: 0.85rem 1rem;
		border-radius: 1rem;
		border: 1px dashed var(--line);
		background: rgba(255, 253, 247, 0.7);
		font-size: 0.9rem;
		line-height: 1.45;
		color: var(--ink-soft);
	}
	.proto-try strong {
		color: var(--ink);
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
			box-shadow:
				0 0 0 2px #e3b36a,
				0 4px 0 rgba(122, 84, 52, 0.18);
		}
		50% {
			transform: scale(1.1);
			box-shadow:
				0 0 0 5px rgba(245, 166, 35, 0.45),
				0 4px 0 rgba(122, 84, 52, 0.18);
		}
	}
	@keyframes fruit-land {
		0% {
			opacity: 0;
			transform: translateY(-1.1rem) scale(0.4);
		}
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
	@keyframes fruit-land-lid {
		0%,
		52% {
			opacity: 0;
			transform: translateY(-1.2rem) scale(0.4);
		}
		78% {
			opacity: 1;
			transform: translateY(0.12rem) scale(1.14);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}
	@keyframes fruit-drop-tray {
		0% {
			opacity: 0;
			transform: translateY(-1rem) scale(0.5);
		}
		70% {
			opacity: 1;
			transform: translateY(0.12rem) scale(1.12);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}
	@keyframes stamp-pop {
		0% {
			transform: scale(0.3) rotate(-12deg);
			opacity: 0;
		}
		70% {
			transform: scale(1.18) rotate(4deg);
			opacity: 1;
		}
		100% {
			transform: scale(1) rotate(0deg);
			opacity: 1;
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
		.proto-tabs {
			grid-template-columns: 1fr;
		}
		.proto-work {
			grid-template-columns: 1fr;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.wicker-basket.wrong,
		.wicker-basket.hint .basket-tag,
		.basket-fruits img,
		.lidded-basket.wrong,
		.lid,
		.lidded-body .basket-fruits img,
		.cubby.wrong,
		.cubby-tray,
		.cubby-tray .basket-fruits img,
		.seal,
		.shelf-stamp,
		.chalk-blank,
		.chalk-recap li,
		.spark {
			animation: none;
			transition: none;
		}
		.basket-fruits img,
		.lidded-body .basket-fruits img,
		.cubby-tray .basket-fruits img {
			opacity: 1;
			transform: none;
		}
		.sparkle-layer {
			display: none;
		}
	}
</style>
