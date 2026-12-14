<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Count the fruit redesign, round 2.
	 * Chosen mechanic: A — Tap & pack. Three interaction + sticker/UI
	 * iterations, switchable by tabs; pure rules live in
	 * `#lib/count-fruit-prototype.js`. Never merged.
	 */
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		COUNT_ROUNDS,
		FRUIT_PLURAL,
		howManyPrompt,
		packInitial,
		packOne,
		packAnswer,
		packNext,
		packReset,
		PROTOTYPE_ITERATIONS,
		isPrototypeIterationKey,
		type PackState,
		type PrototypeIterationKey
	} from '#lib/count-fruit-prototype.js';

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(
		isPrototypeIterationKey(variant) ? variant : 'A'
	);

	let packA = $state<PackState>(packInitial());
	let packB = $state<PackState>(packInitial());
	let packC = $state<PackState>(packInitial());

	const active = $derived(
		PROTOTYPE_ITERATIONS.find((item) => item.key === iteration) ?? PROTOTYPE_ITERATIONS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/count-fruit', { locale }));

	const roundA = $derived(COUNT_ROUNDS[packA.roundIndex]);
	const roundB = $derived(COUNT_ROUNDS[packB.roundIndex]);
	const roundC = $derived(COUNT_ROUNDS[packC.roundIndex]);

	const promptA = $derived(roundA ? howManyPrompt(roundA.fruit) : '');
	const promptB = $derived(roundB ? howManyPrompt(roundB.fruit) : '');
	const promptC = $derived(roundC ? howManyPrompt(roundC.fruit) : '');

	function singular(fruit: string, plural: string): string {
		return plural.slice(0, -1) || fruit;
	}

	function fruitSrc(fruit: string): string {
		return `/prototype/count-fruit/round-2/${fruit}.webp`;
	}

	function resetActive(): void {
		if (iteration === 'A') packA = packReset();
		else if (iteration === 'B') packB = packReset();
		else packC = packReset();
	}
</script>

<svelte:head>
	<title>Lumi — Count the fruit redesign round 2 (Tap &amp; pack)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.game_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 2 · not shipped</span>
	<h1>3 interaction + sticker rounds for Tap &amp; pack</h1>
	<p>
		Chosen mechanic: tap each fruit to pack it — counting one by one with a numbered 1:1
		badge — then tap the right number, using the locked <strong>Realistic 3D film</strong> sticker
		style. All three iterations share the same learning goal and rules and differ in how the
		packing and the number picking are staged. Play all three, then choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Tap and pack iterations">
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
			{#if packA.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Baskets packed!</h2>
					<p>You packed and counted every fruit in all {COUNT_ROUNDS.length} rounds.</p>
					<button class="btn" type="button" onclick={() => (packA = packReset())}>
						Play again
					</button>
				</div>
			{:else if roundA}
				<p class="proto-kicker">Round {packA.roundIndex + 1} of {COUNT_ROUNDS.length}</p>
				<h2 class="proto-title">{promptA}</h2>
				<p class="proto-sub">
					{#if packA.packed < roundA.count}
						Tap each {singular(roundA.fruit, FRUIT_PLURAL[roundA.fruit])} to pack the basket.
					{:else}
						All packed! Now tap how many {FRUIT_PLURAL[roundA.fruit]} there are.
					{/if}
				</p>

				<div class="basket-layout">
					<div class="crate-card" class:hint-pulse={packA.packed < roundA.count && !packA.solved}>
						<span class="zone-label">Crate</span>
						<div class="crate-grid">
							{#each Array.from({ length: roundA.count - packA.packed }, (_, i) => i) as i (i)}
								<button
									class="fruit-btn"
									type="button"
									disabled={packA.solved}
									onclick={() => (packA = packOne(packA))}
									aria-label={`Pack one ${singular(roundA.fruit, FRUIT_PLURAL[roundA.fruit])}`}
								>
									<img src={fruitSrc(roundA.fruit)} alt="" aria-hidden="true" draggable="false" />
								</button>
							{/each}
							{#if packA.packed === roundA.count}
								<span class="crate-empty">Crate is empty!</span>
							{/if}
						</div>
					</div>

					<div class="basket-card" class:solved={packA.solved}>
						<span class="zone-label">Basket</span>
						<div class="basket-row">
							{#each Array.from({ length: roundA.count }, (_, i) => i) as slot (slot)}
								{#if slot < packA.packed}
									<div class="packed-fruit">
										<img src={fruitSrc(roundA.fruit)} alt="" aria-hidden="true" draggable="false" />
										<span class="pack-badge">{slot + 1}</span>
									</div>
								{:else}
									<div class="basket-slot" aria-hidden="true"></div>
								{/if}
							{/each}
						</div>
					</div>
				</div>

				{#if packA.packed === roundA.count}
					<div class="tile-row wooden">
						{#each packA.options as option (option)}
							<button
								class="number-tile"
								class:glow={packA.solved && option === roundA.count}
								class:shake={packA.wrong === option}
								type="button"
								disabled={packA.solved}
								onclick={() => (packA = packAnswer(packA, option))}
							>
								{option}
							</button>
						{/each}
					</div>
				{/if}

				<p class="feedback" class:good={packA.solved} class:retry={packA.wrong !== null}>
					{#if packA.solved}
						Yes — {roundA.count} {FRUIT_PLURAL[roundA.fruit]}!
					{:else if packA.wrong !== null}
						Not quite — count the numbered fruit in the basket again.
					{:else if packA.packed === 0}
						Tap a fruit to start packing.
					{:else if packA.packed < roundA.count}
						Keep going — pack every fruit.
					{:else}
						Now tap the number that matches.
					{/if}
				</p>
				{#if packA.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={() => (packA = packNext(packA))}>
							{packA.roundIndex + 1 >= COUNT_ROUNDS.length ? 'Finish counting' : 'Next fruit'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if iteration === 'B'}
			{#if packB.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Ten-frame complete!</h2>
					<p>You filled and counted every ten-frame across all {COUNT_ROUNDS.length} rounds.</p>
					<button class="btn" type="button" onclick={() => (packB = packReset())}>
						Play again
					</button>
				</div>
			{:else if roundB}
				<p class="proto-kicker">Round {packB.roundIndex + 1} of {COUNT_ROUNDS.length}</p>
				<h2 class="proto-title">{promptB}</h2>
				<p class="proto-sub">
					{#if packB.packed < roundB.count}
						Tap each {singular(roundB.fruit, FRUIT_PLURAL[roundB.fruit])} to fill the next numbered slot.
					{:else}
						Ten-frame filled! Now tap the number card that matches.
					{/if}
				</p>

				<div class="tray-layout">
					<div class="fruit-pile" class:hint-pulse={packB.packed < roundB.count && !packB.solved}>
						<span class="zone-label">Fruit pile</span>
						<div class="pile-row">
							{#each Array.from({ length: roundB.count - packB.packed }, (_, i) => i) as i (i)}
								<button
									class="fruit-btn"
									type="button"
									disabled={packB.solved}
									onclick={() => (packB = packOne(packB))}
									aria-label={`Put one ${singular(roundB.fruit, FRUIT_PLURAL[roundB.fruit])} in the ten-frame`}
								>
									<img src={fruitSrc(roundB.fruit)} alt="" aria-hidden="true" draggable="false" />
								</button>
							{/each}
							{#if packB.packed === roundB.count}
								<span class="crate-empty">Pile is empty!</span>
							{/if}
						</div>
					</div>

					<div class="ten-frame" class:solved={packB.solved} aria-label="Ten-frame tray">
						{#each Array.from({ length: 10 }, (_, i) => i + 1) as slot (slot)}
							{@const isNext = slot === packB.packed + 1 && packB.packed < roundB.count && !packB.solved}
							<div class="frame-slot" class:filled={slot <= packB.packed} class:next={isNext}>
								<span class="slot-num">{slot}</span>
								{#if slot <= packB.packed}
									<img
										class="slot-fruit"
										src={fruitSrc(roundB.fruit)}
										alt=""
										aria-hidden="true"
										draggable="false"
									/>
								{/if}
							</div>
						{/each}
					</div>
				</div>

				{#if packB.packed === roundB.count}
					<div class="tile-row stickers">
						{#each packB.options as option (option)}
							<button
								class="number-sticker"
								class:glow={packB.solved && option === roundB.count}
								class:shake={packB.wrong === option}
								type="button"
								disabled={packB.solved}
								onclick={() => (packB = packAnswer(packB, option))}
							>
								{option}
							</button>
						{/each}
					</div>
				{/if}

				<p class="feedback" class:good={packB.solved} class:retry={packB.wrong !== null}>
					{#if packB.solved}
						Yes — {roundB.count} {FRUIT_PLURAL[roundB.fruit]}!
					{:else if packB.wrong !== null}
						Not quite — count the filled slots in the ten-frame again.
					{:else if packB.packed === 0}
						Tap a fruit to fill slot 1.
					{:else if packB.packed < roundB.count}
						Keep going — fill every slot up to the last fruit.
					{:else}
						Now tap the number card that matches.
					{/if}
				</p>
				{#if packB.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={() => (packB = packNext(packB))}>
							{packB.roundIndex + 1 >= COUNT_ROUNDS.length ? 'Finish counting' : 'Next fruit'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if packC.finished}
			<div class="proto-done">
				<span class="proto-done-mark" aria-hidden="true">✓</span>
				<h2>Picnic packed!</h2>
				<p>You packed every bag and stuck the right number sticker on all {COUNT_ROUNDS.length} tags.</p>
				<button class="btn" type="button" onclick={() => (packC = packReset())}>
					Play again
				</button>
			</div>
		{:else if roundC}
			<p class="proto-kicker">Round {packC.roundIndex + 1} of {COUNT_ROUNDS.length}</p>
			<h2 class="proto-title">{promptC}</h2>
			<p class="proto-sub">
				{#if packC.packed < roundC.count}
					Pack every {singular(roundC.fruit, FRUIT_PLURAL[roundC.fruit])} into the picnic bag.
				{:else}
					Now stick the matching number sticker on the bag tag!
				{/if}
			</p>

			<div class="bag-layout">
				<div class="crate-card" class:hint-pulse={packC.packed < roundC.count && !packC.solved}>
					<span class="zone-label">Crate</span>
					<div class="crate-grid">
						{#each Array.from({ length: roundC.count - packC.packed }, (_, i) => i) as i (i)}
							<button
								class="fruit-btn"
								type="button"
								disabled={packC.solved}
								onclick={() => (packC = packOne(packC))}
								aria-label={`Pack one ${singular(roundC.fruit, FRUIT_PLURAL[roundC.fruit])} in the bag`}
							>
								<img src={fruitSrc(roundC.fruit)} alt="" aria-hidden="true" draggable="false" />
							</button>
						{/each}
						{#if packC.packed === roundC.count}
							<span class="crate-empty">Crate is empty!</span>
						{/if}
					</div>
				</div>

				<div class="bag-wrap">
					<div class="paper-bag" class:solved={packC.solved}>
						<div class="bag-fold" aria-hidden="true"></div>
						<div class="bag-tag" class:ready={packC.packed === roundC.count && !packC.solved} class:stamped={packC.solved}>
							{#if packC.solved}
								<span class="tag-number">{roundC.count}</span>
								<span class="tag-check" aria-hidden="true">✓</span>
							{:else if packC.packed === roundC.count}
								<span class="tag-empty">?</span>
							{:else}
								<span class="tag-empty">…</span>
							{/if}
						</div>
						<div class="bag-fruits">
							{#each Array.from({ length: packC.packed }, (_, i) => i) as i (i)}
								<img class="bag-fruit" src={fruitSrc(roundC.fruit)} alt="" aria-hidden="true" draggable="false" />
							{/each}
							{#if packC.packed === 0}
								<span class="bag-hint">Bag is empty</span>
							{/if}
						</div>
					</div>
					<span class="zone-label bag-caption">Picnic bag</span>
				</div>
			</div>

			{#if packC.packed === roundC.count}
				<div class="sticker-strip" role="group" aria-label="Number stickers">
					<span class="strip-label">Number stickers</span>
					<div class="tile-row stickers">
						{#each packC.options as option (option)}
							<button
								class="number-sticker"
								class:glow={packC.solved && option === roundC.count}
								class:shake={packC.wrong === option}
								type="button"
								disabled={packC.solved}
								onclick={() => (packC = packAnswer(packC, option))}
							>
								{option}
							</button>
						{/each}
					</div>
				</div>
			{/if}

			<p class="feedback" class:good={packC.solved} class:retry={packC.wrong !== null}>
				{#if packC.solved}
					Yes — {roundC.count} {FRUIT_PLURAL[roundC.fruit]} for the picnic!
				{:else if packC.wrong !== null}
					Not quite — count the fruit in the bag again.
				{:else if packC.packed === 0}
					Tap a fruit to start packing the bag.
				{:else if packC.packed < roundC.count}
					Keep packing — the crate still has fruit.
				{:else}
					Pick a number sticker for the tag.
				{/if}
			</p>
			{#if packC.solved}
				<div class="proto-actions">
					<button class="btn" type="button" onclick={() => (packC = packNext(packC))}>
						{packC.roundIndex + 1 >= COUNT_ROUNDS.length ? 'Finish counting' : 'Next fruit'}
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

		{#snippet statePanel(state: PackState, prompt: string, round: (typeof COUNT_ROUNDS)[number] | undefined)}
			<dl class="proto-state">
				<div>
					<dt>Round</dt>
					<dd>{state.finished ? 'done' : `${state.roundIndex + 1} of ${COUNT_ROUNDS.length}`}</dd>
				</div>
				<div><dt>Prompt</dt><dd>{state.finished || !round ? '—' : prompt}</dd></div>
				<div><dt>Fruit count</dt><dd>{round ? round.count : '—'}</dd></div>
				<div>
					<dt>Packed</dt>
					<dd>{state.finished ? '—' : `${state.packed} / ${round?.count ?? 0}`}</dd>
				</div>
				<div>
					<dt>Number cards</dt>
					<dd>
						{state.packed === round?.count && !state.finished
							? state.options.join(', ')
							: 'hidden until packed'}
					</dd>
				</div>
				<div><dt>Wrong tap</dt><dd>{state.wrong ?? '—'}</dd></div>
				<div>
					<dt>Result</dt>
					<dd>
						{state.finished
							? 'finished'
							: state.solved
								? 'solved'
								: state.wrong !== null
									? 'try again'
									: state.packed < (round?.count ?? 0)
										? 'packing'
										: 'choose the number'}
					</dd>
				</div>
			</dl>
		{/snippet}

		{#if iteration === 'A'}
			{@render statePanel(packA, promptA, roundA)}
		{:else if iteration === 'B'}
			{@render statePanel(packB, promptB, roundB)}
		{:else}
			{@render statePanel(packC, promptC, roundC)}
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
		padding: 1.1rem 1.25rem 1rem;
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
	.fruit-btn {
		padding: 0.1rem;
		border: 2px solid transparent;
		border-radius: 1rem;
		background: transparent;
		cursor: pointer;
		transition: transform 0.12s ease;
	}
	.fruit-btn img {
		display: block;
		width: 4.2rem;
		height: 4.2rem;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}
	.fruit-btn:hover:not(:disabled) {
		transform: translateY(-3px) scale(1.06);
		border-color: var(--honey);
		background: rgba(255, 253, 247, 0.85);
	}
	.fruit-btn:disabled {
		cursor: default;
	}
	.crate-empty {
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--ink-soft);
		padding: 0.5rem;
	}

	/* A — Sticker basket */
	.basket-layout {
		display: flex;
		flex-wrap: wrap;
		align-items: stretch;
		justify-content: center;
		gap: 1rem;
		margin-top: 0.4rem;
	}
	.crate-card,
	.basket-card {
		flex: 1 1 15rem;
		min-width: 0;
		padding: 0.75rem 0.85rem 0.9rem;
		border-radius: 1.1rem;
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.crate-card {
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
	.crate-card.hint-pulse {
		animation: crate-pulse 1.6s ease-in-out infinite;
	}
	.basket-card {
		border: 3px solid #c99a62;
		background:
			repeating-linear-gradient(
				45deg,
				rgba(150, 97, 44, 0.1) 0 6px,
				transparent 6px 12px
			),
			repeating-linear-gradient(
				-45deg,
				rgba(150, 97, 44, 0.1) 0 6px,
				transparent 6px 12px
			),
			#f3ddb8;
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.45),
			0 4px 0 rgba(122, 84, 52, 0.14);
	}
	.basket-card.solved {
		border-color: var(--leaf);
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.45),
			0 0 0 5px rgba(93, 168, 95, 0.22);
	}
	.crate-grid {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.45rem;
		min-height: 5.6rem;
	}
	.basket-row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.45rem;
		min-height: 5.6rem;
		align-items: center;
	}
	.basket-slot {
		width: 4.4rem;
		height: 4.4rem;
		border-radius: 1rem;
		border: 2px dashed rgba(122, 84, 52, 0.35);
		background: rgba(255, 253, 247, 0.42);
	}
	.packed-fruit {
		position: relative;
		padding: 0.1rem;
	}
	.packed-fruit img {
		display: block;
		width: 4.2rem;
		height: 4.2rem;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}
	.pack-badge {
		position: absolute;
		top: -0.35rem;
		right: -0.35rem;
		display: inline-grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 999px;
		border: 2px solid #fffdf7;
		background: var(--sky);
		color: #fff;
		font-size: 0.88rem;
		font-weight: 800;
		box-shadow: 0 2px 5px rgba(0, 0, 0, 0.18);
	}
	.tile-row {
		display: flex;
		justify-content: center;
		gap: 0.8rem;
		margin-top: 1rem;
		flex-wrap: wrap;
	}
	.number-tile {
		width: 5.4rem;
		height: 5.4rem;
		border-radius: 1.2rem;
		border: 3px solid #b9813f;
		background: linear-gradient(180deg, #f9ddb0, #edc07c);
		color: #5a3a1f;
		font: inherit;
		font-size: 2.4rem;
		font-weight: 800;
		cursor: pointer;
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.55),
			0 5px 0 #a56f31;
		transition:
			transform 0.12s ease,
			box-shadow 0.12s ease;
	}
	.number-tile:hover:not(:disabled) {
		transform: translateY(-2px);
	}
	.number-tile:active:not(:disabled) {
		transform: translateY(2px);
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.55),
			0 2px 0 #a56f31;
	}
	.number-tile:disabled {
		cursor: default;
	}
	.number-tile.glow {
		border-color: var(--leaf);
		background: #d8f0d0;
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.55),
			0 0 0 5px rgba(93, 168, 95, 0.3),
			0 5px 0 #4c8a4f;
		animation: tile-pop 0.4s ease;
	}
	.number-tile.shake {
		border-color: var(--coral);
		background: #fde3df;
		animation: tile-shake 0.45s ease;
	}

	/* B — Ten-frame tray */
	.tray-layout {
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
		margin-top: 0.4rem;
	}
	.fruit-pile {
		padding: 0.65rem 0.8rem 0.75rem;
		border-radius: 1.1rem;
		border: 3px dashed #e7d3b8;
		background: #fff7ec;
	}
	.fruit-pile.hint-pulse {
		animation: crate-pulse 1.6s ease-in-out infinite;
	}
	.pile-row {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.55rem;
		min-height: 4.8rem;
	}
	.ten-frame {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 0.5rem;
		padding: 0.65rem;
		border-radius: 1.2rem;
		border: 3px solid #b9d4ea;
		background: #eef6fd;
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.ten-frame.solved {
		border-color: var(--leaf);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.2);
	}
	.frame-slot {
		position: relative;
		display: grid;
		place-items: center;
		aspect-ratio: 1;
		border-radius: 0.9rem;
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
	}
	.frame-slot.filled {
		border-style: solid;
		border-color: #d7b98a;
		background: #fff7ec;
	}
	.slot-num {
		position: absolute;
		top: 0.18rem;
		left: 0.42rem;
		font-size: 0.72rem;
		font-weight: 800;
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
	}

	/* Shared number sticker look (B and C) */
	.tile-row.stickers {
		gap: 0.9rem;
	}
	.number-sticker {
		position: relative;
		width: 5rem;
		height: 5rem;
		border-radius: 1.4rem;
		border: 3px solid #fffdf7;
		background: #fff7ec;
		color: var(--ink);
		font: inherit;
		font-size: 2.4rem;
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

	/* C — Picnic bag + number sticker */
	.bag-layout {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		justify-content: center;
		gap: 1rem;
		margin-top: 0.4rem;
	}
	.bag-layout .crate-card {
		flex: 1 1 13rem;
	}
	.bag-wrap {
		flex: 0 1 15rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.35rem;
	}
	.bag-caption {
		margin-bottom: 0;
	}
	.paper-bag {
		position: relative;
		width: 100%;
		min-height: 13rem;
		padding: 2.4rem 0.8rem 0.9rem;
		border-radius: 0.4rem 0.4rem 0.9rem 0.9rem;
		background: linear-gradient(180deg, #ecd0a6, #dfb885);
		border: 2px solid #cfa46f;
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.35),
			0 8px 16px rgba(122, 84, 52, 0.16);
		transition:
			box-shadow 0.2s ease,
			border-color 0.2s ease;
	}
	.paper-bag.solved {
		border-color: var(--leaf);
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.35),
			0 0 0 5px rgba(93, 168, 95, 0.22),
			0 8px 16px rgba(122, 84, 52, 0.16);
	}
	.bag-fold {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 1.35rem;
		border-radius: 0.3rem 0.3rem 0 0;
		background: linear-gradient(180deg, #d8b07a, #cba06a);
		border-bottom: 2px dashed rgba(122, 84, 52, 0.25);
	}
	.bag-tag {
		position: absolute;
		top: 0.55rem;
		right: 0.7rem;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.15rem;
		min-width: 2.5rem;
		height: 2.2rem;
		padding: 0 0.45rem;
		border-radius: 0.55rem;
		border: 2px dashed rgba(122, 84, 52, 0.4);
		background: #fffdf7;
		color: var(--ink-soft);
		font-weight: 800;
		font-size: 1.15rem;
		box-shadow: 0 2px 4px rgba(122, 84, 52, 0.14);
		transform: rotate(2deg);
	}
	.bag-tag.ready {
		border-style: solid;
		border-color: var(--honey);
		color: var(--honey);
		animation: tag-wiggle 1.4s ease-in-out infinite;
	}
	.bag-tag.stamped {
		border-style: solid;
		border-color: var(--leaf);
		background: #e4f5df;
		color: #2f6b33;
		font-size: 1.4rem;
		transform: rotate(-2deg);
		animation: tag-stamp 0.4s ease;
	}
	.tag-empty {
		line-height: 1;
	}
	.tag-number {
		line-height: 1;
	}
	.tag-check {
		display: inline-grid;
		place-items: center;
		width: 1.2rem;
		height: 1.2rem;
		border-radius: 999px;
		background: var(--leaf);
		color: #fff;
		font-size: 0.7rem;
	}
	.bag-fruits {
		display: flex;
		flex-wrap: wrap;
		align-content: flex-start;
		justify-content: center;
		gap: 0.25rem;
		min-height: 8.4rem;
	}
	.bag-fruit {
		display: block;
		width: 3.3rem;
		height: 3.3rem;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}
	.bag-hint {
		align-self: center;
		font-size: 0.88rem;
		font-weight: 700;
		color: rgba(90, 58, 31, 0.65);
	}
	.sticker-strip {
		margin-top: 1rem;
		padding: 0.65rem 0.8rem 0.75rem;
		border-radius: 1.1rem;
		border: 2px dashed var(--line);
		background: rgba(255, 253, 247, 0.78);
	}
	.sticker-strip .tile-row {
		margin-top: 0.35rem;
	}
	.strip-label {
		display: block;
		text-align: center;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-soft);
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
	@keyframes crate-pulse {
		0%,
		100% {
			border-color: #d9b98a;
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
			transform: translateX(-5px);
		}
		75% {
			transform: translateX(5px);
		}
	}
	@keyframes tag-wiggle {
		0%,
		100% {
			transform: rotate(2deg);
		}
		50% {
			transform: rotate(-2deg);
		}
	}
	@keyframes tag-stamp {
		0% {
			transform: scale(1.4) rotate(-2deg);
			opacity: 0.5;
		}
		100% {
			transform: scale(1) rotate(-2deg);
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
		.crate-card.hint-pulse,
		.fruit-pile.hint-pulse,
		.number-tile.glow,
		.number-tile.shake,
		.number-sticker.glow,
		.number-sticker.shake,
		.bag-tag.ready,
		.bag-tag.stamped {
			animation: none;
		}
	}
</style>
