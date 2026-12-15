<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — First letters redesign, round 2.
	 * Chosen mechanic: A — Letter baskets. Three interaction + sticker/UI
	 * iterations, switchable by tabs; pure rules live in
	 * `#lib/letters-prototype.js`. Never merged.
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
		sortCurrent,
		sortUnplaced,
		sortSelect,
		sortToBasket,
		sortSpotlightBasket,
		sortDrop,
		sortPlacedIn,
		sortNext,
		sortReset,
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

	let drag = $state<{ fruit: FruitId; x: number; y: number } | null>(null);
	let hoverLetter = $state<string | null>(null);
	const flying: HTMLImageElement[] = [];

	const active = $derived(
		PROTOTYPE_ITERATIONS.find((item) => item.key === iteration) ?? PROTOTYPE_ITERATIONS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const wl = $derived(locale as WordLocale);
	const backHref = $derived(localizeHref('/play/letters', { locale }));

	// A — classroom baskets
	const roundA = $derived(sortRound(sortA));
	const basketsA = $derived(sortBaskets(wl, roundA ?? []));
	const crateA = $derived(sortUnplaced(sortA));
	const completeA = $derived(sortComplete(sortA));
	const titleA = $derived.by(() => {
		if (sortA.finished || !roundA) return '';
		if (sortA.selectedFruit) return m.letters_prompt({ word: wordOf(wl, sortA.selectedFruit) });
		return 'Sort the fruit by first letter';
	});
	const subA = $derived.by(() => {
		if (sortA.finished) return '';
		if (sortA.selectedFruit) {
			return `Tap the basket with the first letter of ${wordOf(wl, sortA.selectedFruit)}.`;
		}
		if (completeA) return 'All sorted! Every fruit is in its letter basket.';
		return 'Tap a fruit in the crate, then tap its letter basket.';
	});
	const feedbackA = $derived.by(() => {
		if (sortA.finished || !roundA) return '';
		if (sortA.wrongKey !== null) {
			const fruit = sortA.selectedFruit;
			return fruit
				? `Not quite — try another basket for ${wordOf(wl, fruit)}.`
				: 'Not quite — try another basket.';
		}
		if (completeA) return 'Yes — every fruit is sorted!';
		return '';
	});

	// B — spotlight baskets
	const roundB = $derived(sortRound(sortB));
	const basketsB = $derived(sortBaskets(wl, roundB ?? []));
	const currentB = $derived(sortCurrent(sortB));
	const completeB = $derived(sortComplete(sortB));
	const titleB = $derived.by(() => {
		if (sortB.finished || !roundB) return '';
		if (completeB) return 'Crate sorted!';
		return currentB ? m.letters_prompt({ word: wordOf(wl, currentB) }) : '';
	});
	const subB = $derived.by(() => {
		if (sortB.finished) return '';
		if (completeB) return 'All three fruits are in their letter baskets.';
		return 'Tap the basket with its first letter.';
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

	// C — drag & drop market
	const roundC = $derived(sortRound(sortC));
	const basketsC = $derived(sortBaskets(wl, roundC ?? []));
	const crateC = $derived(sortUnplaced(sortC));
	const completeC = $derived(sortComplete(sortC));
	const titleC = $derived.by(() => {
		if (sortC.finished || !roundC) return '';
		if (completeC) return 'Crate sorted!';
		return 'Sort the fruit by first letter';
	});
	const subC = $derived.by(() => {
		if (sortC.finished) return '';
		if (completeC) return 'All fruit are in their letter crates — tap Next.';
		return 'Drag each fruit sticker onto its first-letter crate.';
	});
	const feedbackC = $derived.by(() => {
		if (sortC.finished || !roundC) return '';
		if (sortC.wrongKey !== null) {
			const fruit = sortC.wrongKey.split(':')[1] as FruitId;
			return `Not quite — try another crate for ${wordOf(wl, fruit)}.`;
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

	function flyFruit(from: DOMRect, to: DOMRect, fruit: FruitId): void {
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
		const midY = dy * 0.55 - Math.max(30, Math.min(64, Math.abs(dy) * 0.16));
		const animation = img.animate(
			[
				{ transform: 'translate(0px, 0px) scale(1) rotate(0deg)', opacity: 1 },
				{
					transform: `translate(${midX}px, ${midY}px) scale(${(1 + scale) / 2}) rotate(10deg)`,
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

	// A — tap fruit, then tap a basket
	function pickBasketA(letter: string): void {
		if (sortA.finished || completeA || sortA.selectedFruit === null) return;
		const fruit = sortA.selectedFruit;
		const correct = initialOf(wl, fruit) === letter;
		let from: DOMRect | null = null;
		let to: DOMRect | null = null;
		if (correct && typeof document !== 'undefined') {
			from = document.querySelector(`[data-a-fruit="${fruit}"]`)?.getBoundingClientRect() ?? null;
			to =
				document.querySelector(`[data-a-body="${letter}"]`)?.getBoundingClientRect() ?? null;
		}
		sortA = sortToBasket(sortA, wl, letter);
		if (correct && from && to && !prefersReducedMotion()) flyFruit(from, to, fruit);
	}

	// B — spotlight: tap a basket for the current fruit
	function pickBasketB(letter: string): void {
		if (sortB.finished || completeB) return;
		sortB = sortSpotlightBasket(sortB, wl, letter);
	}

	// C — drag a fruit sticker onto a crate
	function letterUnder(x: number, y: number): string | null {
		if (typeof document === 'undefined') return null;
		const nodes = document.querySelectorAll<HTMLElement>('[data-c-basket]');
		for (const node of nodes) {
			const rect = node.getBoundingClientRect();
			if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
				return node.dataset.cBasket ?? null;
			}
		}
		return null;
	}

	function startDrag(event: PointerEvent, fruit: FruitId): void {
		if (sortC.finished || completeC || event.button > 0) return;
		event.preventDefault();
		const target = event.currentTarget as HTMLElement;
		try {
			target.setPointerCapture(event.pointerId);
		} catch {
			// prototype: pointer capture is best-effort
		}
		if (sortC.wrongKey !== null) sortC = { ...sortC, wrongKey: null };
		drag = { fruit, x: event.clientX, y: event.clientY };
		hoverLetter = null;
	}

	function moveDrag(event: PointerEvent): void {
		if (!drag) return;
		drag = { ...drag, x: event.clientX, y: event.clientY };
		hoverLetter = letterUnder(event.clientX, event.clientY);
	}

	function endDrag(event: PointerEvent): void {
		if (!drag) return;
		const { fruit } = drag;
		const letter = letterUnder(event.clientX, event.clientY) ?? hoverLetter;
		drag = null;
		hoverLetter = null;
		if (letter !== null) sortC = sortDrop(sortC, wl, fruit, letter);
	}

	function cancelDrag(): void {
		drag = null;
		hoverLetter = null;
	}

	function resetActive(): void {
		if (iteration === 'A') sortA = sortReset();
		else if (iteration === 'B') sortB = sortReset();
		else {
			sortC = sortReset();
			drag = null;
			hoverLetter = null;
		}
	}

	onDestroy(() => {
		for (const img of flying.splice(0)) img.remove();
	});
</script>

<svelte:head>
	<title>Lumi — First letters redesign round 2 (Letter baskets)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.letters_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 2 · not shipped</span>
	<h1>3 interaction + sticker rounds for Letter baskets</h1>
	<p>
		Chosen mechanic: sort each fruit into the basket labelled with its first letter. All three
		iterations use the realistic fruit stickers and the same rules (3 crates of 3 fruits, calm
		retry, Next crate) and differ in how the fruit gets to its basket. Play all three, then
		choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Letter basket iterations">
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
					<button class="btn" type="button" onclick={() => (sortA = sortReset())}>
						Play again
					</button>
				</div>
			{:else if roundA}
				<p class="proto-kicker">Crate {sortA.roundIndex + 1} of {SORT_ROUNDS.length}</p>
				<h2 class="proto-title">{titleA}</h2>
				<p class="proto-sub">{subA}</p>

				<div class="crate-card" class:empty={crateA.length === 0}>
					<span class="zone-label">Fruit crate</span>
					<div class="crate-row">
						{#each crateA as fruit (fruit)}
							<button
								class="crate-fruit"
								class:selected={sortA.selectedFruit === fruit}
								data-a-fruit={fruit}
								type="button"
								onclick={() => (sortA = sortSelect(sortA, fruit))}
								aria-label={`Pick ${wordOf(wl, fruit)}`}
								aria-pressed={sortA.selectedFruit === fruit}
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
							class:ready={sortA.selectedFruit !== null && !completeA}
							class:wrong={sortA.wrongKey?.startsWith(`${letter}:`) ?? false}
							class:filled={contents.length > 0}
							type="button"
							data-a-basket={letter}
							disabled={sortA.selectedFruit === null || completeA}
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
					<button class="btn" type="button" onclick={() => (sortB = sortReset())}>
						Play again
					</button>
				</div>
			{:else if roundB}
				<p class="proto-kicker">Crate {sortB.roundIndex + 1} of {SORT_ROUNDS.length}</p>
				<h2 class="proto-title">{titleB}</h2>
				<p class="proto-sub">{subB}</p>

				<div class="spot-progress" aria-hidden="true">
					{#each roundB as fruit (fruit)}
						{@const placed = sortB.placed.includes(fruit)}
						{@const current = !completeB && currentB === fruit}
						<span class="spot-pip" class:placed={placed} class:current={current}>
							<img src={fruitSrc(fruit)} alt="" draggable="false" />
							{#if placed}<span class="spot-check">✓</span>{/if}
						</span>
					{/each}
				</div>

				{#if !completeB && currentB}
					<div class="spot-card" class:solved={completeB}>
						<img
							class="spot-fruit"
							src={fruitSrc(currentB)}
							alt=""
							aria-hidden="true"
							draggable="false"
						/>
						<span class="spot-word">{wordOf(wl, currentB)}</span>
					</div>
				{:else}
					<div class="spot-card done">
						<span class="spot-done-mark" aria-hidden="true">✓</span>
						<span class="spot-word">All fruit sorted!</span>
					</div>
				{/if}

				<div class="basket-row">
					{#each basketsB as letter (letter)}
						{@const contents = sortPlacedIn(wl, roundB, sortB.placed, letter)}
						<button
							class="wicker-basket"
							class:ready={!completeB}
							class:wrong={sortB.wrongKey?.startsWith(`${letter}:`) ?? false}
							class:filled={contents.length > 0}
							type="button"
							disabled={completeB}
							onclick={() => pickBasketB(letter)}
							aria-label={`${letter} basket`}
						>
							<span class="basket-tag">{letter}</span>
							<span class="basket-body">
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
			{/if}
		{:else if sortC.finished}
			<div class="proto-done">
				<span class="proto-done-mark" aria-hidden="true">✓</span>
				<h2>Market sorted!</h2>
				<p>You dragged every fruit into its first-letter crate across all {SORT_ROUNDS.length} crates.</p>
				<button class="btn" type="button" onclick={() => (sortC = sortReset())}>
					Play again
				</button>
			</div>
		{:else if roundC}
			<p class="proto-kicker">Crate {sortC.roundIndex + 1} of {SORT_ROUNDS.length}</p>
			<h2 class="proto-title">{titleC}</h2>
			<p class="proto-sub">{subC}</p>

			<div class="market-board" class:empty={crateC.length === 0}>
				<span class="zone-label">Fruit board</span>
				<div class="crate-row">
					{#each crateC as fruit (fruit)}
						<button
							class="crate-fruit market-fruit"
							class:dragging={drag?.fruit === fruit}
							type="button"
							onpointerdown={(event) => startDrag(event, fruit)}
							onpointermove={moveDrag}
							onpointerup={endDrag}
							onpointercancel={cancelDrag}
							aria-label={`Drag ${wordOf(wl, fruit)}`}
						>
							<img src={fruitSrc(fruit)} alt="" aria-hidden="true" draggable="false" />
							<span class="fruit-word">{wordOf(wl, fruit)}</span>
						</button>
					{/each}
					{#if crateC.length === 0}
						<span class="crate-empty">Board is empty — all sorted!</span>
					{/if}
				</div>
			</div>

			<div class="crate-baskets">
				{#each basketsC as letter (letter)}
					{@const contents = sortPlacedIn(wl, roundC, sortC.placed, letter)}
					<div
						class="market-crate"
						class:hover={hoverLetter === letter && drag !== null}
						class:wrong={sortC.wrongKey?.startsWith(`${letter}:`) ?? false}
						class:filled={contents.length > 0}
						data-c-basket={letter}
					>
						<span class="crate-plaque">{letter}</span>
						<span class="crate-body">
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
					</div>
				{/each}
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

			{#if drag}
				<img
					class="drag-ghost"
					src={fruitSrc(drag.fruit)}
					alt=""
					aria-hidden="true"
					style={`left: ${drag.x}px; top: ${drag.y}px;`}
				/>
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
				<div><dt>Selected</dt><dd>{sortA.selectedFruit ? wordOf(wl, sortA.selectedFruit) : '—'}</dd></div>
				<div><dt>Placed</dt><dd>{sortA.placed.length ? sortA.placed.map((f) => `${wordOf(wl, f)}→${initialOf(wl, f)}`).join(', ') : '—'}</dd></div>
				<div><dt>Baskets</dt><dd>{basketsA.join(', ') || '—'}</dd></div>
				<div><dt>Wrong basket</dt><dd>{sortA.wrongKey ? sortA.wrongKey.split(':')[0] : '—'}</dd></div>
				<div><dt>Result</dt><dd>{sortA.finished ? 'finished' : completeA ? 'sorted' : sortA.wrongKey !== null ? 'try again' : sortA.selectedFruit ? 'pick a basket' : 'pick a fruit'}</dd></div>
			</dl>
		{:else if iteration === 'B'}
			<dl class="proto-state">
				<div><dt>Crate</dt><dd>{sortB.finished ? 'done' : `${sortB.roundIndex + 1} of ${SORT_ROUNDS.length}`}</dd></div>
				<div><dt>On stage</dt><dd>{currentB ? wordOf(wl, currentB) : '—'}</dd></div>
				<div><dt>Placed</dt><dd>{sortB.placed.length ? sortB.placed.map((f) => `${wordOf(wl, f)}→${initialOf(wl, f)}`).join(', ') : '—'}</dd></div>
				<div><dt>Baskets</dt><dd>{basketsB.join(', ') || '—'}</dd></div>
				<div><dt>Wrong basket</dt><dd>{sortB.wrongKey ? sortB.wrongKey.split(':')[0] : '—'}</dd></div>
				<div><dt>Result</dt><dd>{sortB.finished ? 'finished' : completeB ? 'sorted' : sortB.wrongKey !== null ? 'try again' : 'pick a basket'}</dd></div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div><dt>Crate</dt><dd>{sortC.finished ? 'done' : `${sortC.roundIndex + 1} of ${SORT_ROUNDS.length}`}</dd></div>
				<div><dt>Dragging</dt><dd>{drag ? wordOf(wl, drag.fruit) : '—'}</dd></div>
				<div><dt>Hover crate</dt><dd>{hoverLetter ?? '—'}</dd></div>
				<div><dt>Placed</dt><dd>{sortC.placed.length ? sortC.placed.map((f) => `${wordOf(wl, f)}→${initialOf(wl, f)}`).join(', ') : '—'}</dd></div>
				<div><dt>Crates</dt><dd>{basketsC.join(', ') || '—'}</dd></div>
				<div><dt>Wrong crate</dt><dd>{sortC.wrongKey ? sortC.wrongKey.split(':')[0] : '—'}</dd></div>
				<div><dt>Result</dt><dd>{sortC.finished ? 'finished' : completeC ? 'sorted' : sortC.wrongKey !== null ? 'try again' : drag ? 'dragging' : 'drag a fruit'}</dd></div>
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
	.crate-card,
	.market-board {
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

	/* Shared wicker baskets */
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
	.wicker-basket.ready:hover {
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

	/* B — Spotlight baskets */
	.spot-progress {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.9rem;
		margin: 0.1rem 0 0.75rem;
	}
	.spot-pip {
		position: relative;
		display: grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		border-radius: 999px;
		border: 3px solid var(--line);
		background: #fff7ec;
		opacity: 0.6;
		transition:
			opacity 0.2s ease,
			border-color 0.2s ease,
			box-shadow 0.2s ease,
			transform 0.2s ease;
	}
	.spot-pip img {
		display: block;
		width: 2.2rem;
		height: 2.2rem;
		object-fit: contain;
	}
	.spot-pip.current {
		opacity: 1;
		border-color: var(--sky);
		box-shadow: 0 0 0 4px rgba(90, 169, 230, 0.22);
		transform: scale(1.12);
	}
	.spot-pip.placed {
		opacity: 1;
		border-color: var(--leaf);
		background: #e4f5df;
	}
	.spot-check {
		position: absolute;
		top: -0.35rem;
		right: -0.35rem;
		display: inline-grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 999px;
		border: 2px solid #fffdf7;
		background: var(--leaf);
		color: #fff;
		font-size: 0.72rem;
		font-weight: 800;
	}
	.spot-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
		margin: 0 auto;
		max-width: 22rem;
		padding: 0.9rem 1rem 0.8rem;
		border-radius: 1.4rem;
		border: 3px dashed #e7d3b8;
		background: #fff7ec;
		transition:
			border-color 0.2s ease,
			background 0.2s ease,
			box-shadow 0.2s ease;
	}
	.spot-card.done {
		border-style: solid;
		border-color: var(--leaf);
		background: #e8f7e3;
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.18);
	}
	.spot-fruit {
		display: block;
		width: 6rem;
		height: 6rem;
		object-fit: contain;
		animation: spot-pop 0.32s cubic-bezier(0.34, 1.5, 0.64, 1);
	}
	.spot-word {
		padding: 0.2rem 0.9rem;
		border-radius: 999px;
		border: 2px solid #ead9bd;
		background: var(--card);
		font-size: 1.4rem;
		font-weight: 800;
		color: var(--ink);
	}
	.spot-done-mark {
		display: inline-grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		border-radius: 999px;
		background: var(--leaf);
		color: #fff;
		font-size: 1.5rem;
		font-weight: 800;
		margin: 0.4rem 0;
	}

	/* C — Drag & drop market */
	.market-board {
		margin-top: 0.1rem;
	}
	.market-fruit {
		touch-action: none;
		cursor: grab;
	}
	.market-fruit.dragging {
		opacity: 0.35;
		border-color: var(--sky);
		border-style: dashed;
		transform: none;
	}
	.crate-baskets {
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.8rem;
		flex-wrap: wrap;
		margin-top: 1rem;
	}
	.market-crate {
		flex: 1 1 9rem;
		max-width: 13rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		padding: 0.3rem 0.45rem 0.45rem;
		border: 3px solid transparent;
		border-radius: 1.2rem;
		transition:
			transform 0.12s ease,
			border-color 0.12s ease,
			background 0.12s ease;
	}
	.market-crate.hover {
		border-color: var(--sky);
		background: #eaf4fd;
		transform: translateY(-3px) scale(1.02);
	}
	.market-crate.hover .crate-plaque {
		box-shadow:
			0 0 0 2px var(--sky),
			0 4px 0 rgba(90, 169, 230, 0.32);
	}
	.market-crate.wrong {
		border-color: var(--coral);
		background: #fdeceb;
		animation: basket-shake 0.45s ease;
	}
	.market-crate.filled:not(.wrong) {
		border-color: rgba(93, 168, 95, 0.38);
	}
	.crate-plaque {
		display: grid;
		place-items: center;
		width: 3.5rem;
		height: 2.9rem;
		border-radius: 0.5rem;
		border: 3px solid #fffdf7;
		background: var(--leaf);
		color: #fff;
		font-size: 1.85rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			0 0 0 2px #7dbb7f,
			0 4px 0 rgba(60, 110, 62, 0.3);
		position: relative;
		z-index: 1;
		transition: box-shadow 0.12s ease;
	}
	.crate-body {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-height: 4.9rem;
		margin-top: -0.2rem;
		padding: 0.45rem 0.4rem 0.35rem;
		border-radius: 0.5rem 0.5rem 0.8rem 0.8rem;
		border: 3px solid #c99a62;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(154, 106, 52, 0.08) 0 10px,
				rgba(255, 255, 255, 0.16) 10px 12px
			),
			#edc78e;
		box-shadow: inset 0 3px 0 rgba(255, 255, 255, 0.4);
	}
	.drag-ghost {
		position: fixed;
		z-index: 2000;
		width: 4.4rem;
		height: 4.4rem;
		object-fit: contain;
		pointer-events: none;
		transform: translate(-50%, -50%) scale(1.08) rotate(-4deg);
		filter: drop-shadow(0 8px 10px rgba(70, 50, 30, 0.28));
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
	@keyframes spot-pop {
		0% {
			transform: scale(0.5) translateY(0.5rem);
			opacity: 0;
		}
		100% {
			transform: scale(1) translateY(0);
			opacity: 1;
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
		.basket-fruits img,
		.spot-fruit,
		.market-crate.wrong {
			animation: none;
		}
		.basket-fruits img {
			opacity: 1;
			transform: none;
		}
	}
</style>
