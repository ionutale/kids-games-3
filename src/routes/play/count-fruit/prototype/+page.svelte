<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Count the fruit redesign, round 1.
	 * Three candidate mechanics, switchable by tabs; the pure rules live in
	 * `#lib/count-fruit-prototype.js`. Never merged.
	 */
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import {
		COUNT_ROUNDS,
		MIXED_ROUNDS,
		PATH_MAX,
		FRUIT_PLURAL,
		howManyPrompt,
		packInitial,
		packOne,
		packAnswer,
		packNext,
		packReset,
		type PackState,
		hopInitial,
		hopPick,
		hopNext,
		hopReset,
		type HopState,
		mixedInitial,
		mixedAnswer,
		mixedNext,
		mixedReset,
		type MixedState,
		PROTOTYPE_MECHANICS,
		isPrototypeMechanicKey,
		type PrototypeMechanicKey
	} from '#lib/count-fruit-prototype.js';

	const variant = page.url.searchParams.get('variant');
	let mechanic = $state<PrototypeMechanicKey>(
		isPrototypeMechanicKey(variant) ? variant : 'A'
	);

	let pack = $state<PackState>(packInitial());
	let hop = $state<HopState>(hopInitial());
	let mixed = $state<MixedState>(mixedInitial());

	const active = $derived(
		PROTOTYPE_MECHANICS.find((item) => item.key === mechanic) ?? PROTOTYPE_MECHANICS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/count-fruit', { locale }));

	const packRound = $derived(COUNT_ROUNDS[pack.roundIndex]);
	const hopRound = $derived(COUNT_ROUNDS[hop.roundIndex]);
	const mixedRound = $derived(MIXED_ROUNDS[mixed.roundIndex]);

	const packPrompt = $derived(packRound ? howManyPrompt(packRound.fruit) : '');
	const hopPrompt = $derived(hopRound ? howManyPrompt(hopRound.fruit) : '');
	const mixedPrompt = $derived(mixedRound ? howManyPrompt(mixedRound.target) : '');

	function resetActive(): void {
		if (mechanic === 'A') pack = packReset();
		else if (mechanic === 'B') hop = hopReset();
		else mixed = mixedReset();
	}
</script>

<svelte:head>
	<title>Lumi — Count the fruit redesign prototype</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.game_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 1 · not shipped</span>
	<h1>3 redesign mechanics for Count the fruit</h1>
	<p>
		The current game shows one pile of fruit, asks “How many apples?” and the child taps one of
		three numbers. These three mechanics keep the learning goal — count the fruit and find the
		matching number — and the title, but change how the child counts. Play all three, then
		choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Redesign mechanics">
	{#each PROTOTYPE_MECHANICS as item (item.key)}
		<button
			class="proto-tab"
			class:active={mechanic === item.key}
			type="button"
			role="tab"
			aria-selected={mechanic === item.key}
			onclick={() => (mechanic = item.key)}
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
		{#if mechanic === 'A'}
			{#if pack.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>All baskets packed!</h2>
					<p>You packed and counted every fruit in all {COUNT_ROUNDS.length} rounds.</p>
					<button class="btn" type="button" onclick={() => (pack = packReset())}>
						Play again
					</button>
				</div>
			{:else if packRound}
				<p class="proto-kicker">Round {pack.roundIndex + 1} of {COUNT_ROUNDS.length}</p>
				<h2 class="proto-title">{packPrompt}</h2>
				<p class="proto-sub">
					{#if pack.packed < packRound.count}
						Tap each {FRUIT_PLURAL[packRound.fruit].slice(0, -1)} to pack the basket.
					{:else}
						All packed! Now tap how many {FRUIT_PLURAL[packRound.fruit]} there are.
					{/if}
				</p>

				<div class="pack-layout">
					<div class="pack-crate" class:hint-pulse={pack.packed < packRound.count && !pack.solved}>
						<span class="zone-label">Crate</span>
						<div class="crate-fruits">
							{#each Array.from({ length: packRound.count - pack.packed }, (_, i) => i) as i (i)}
								<button
									class="crate-fruit"
									type="button"
									disabled={pack.solved}
									onclick={() => (pack = packOne(pack))}
									aria-label={`Pack one ${FRUIT_PLURAL[packRound.fruit].slice(0, -1)}`}
								>
									<FruitArt fruit={packRound.fruit} i={i} />
								</button>
							{/each}
							{#if pack.packed === packRound.count}
								<span class="crate-empty">Crate is empty!</span>
							{/if}
						</div>
					</div>

					<div class="pack-basket" class:solved={pack.solved}>
						<span class="zone-label">Basket</span>
						<div class="basket-row">
							{#each Array.from({ length: packRound.count }, (_, i) => i) as slot (slot)}
								{#if slot < pack.packed}
									<div class="packed-fruit">
										<FruitArt fruit={packRound.fruit} i={slot} />
										<span class="pack-badge">{slot + 1}</span>
									</div>
								{:else}
									<div class="basket-slot" aria-hidden="true"></div>
								{/if}
							{/each}
						</div>
					</div>
				</div>

				{#if pack.packed === packRound.count}
					<div class="answers">
						{#each pack.options as option (option)}
							<button
								class="answer-btn"
								class:glow={pack.solved && option === packRound.count}
								class:shake={pack.wrong === option}
								type="button"
								disabled={pack.solved}
								onclick={() => (pack = packAnswer(pack, option))}
							>
								{option}
							</button>
						{/each}
					</div>
				{/if}

				<p class="feedback" class:good={pack.solved} class:retry={pack.wrong !== null}>
					{#if pack.solved}
						Yes — {packRound.count} {FRUIT_PLURAL[packRound.fruit]}!
					{:else if pack.wrong !== null}
						Not quite — count the numbered fruit in the basket again.
					{:else if pack.packed === 0}
						Tap a fruit to start packing.
					{:else if pack.packed < packRound.count}
						Keep going — pack every fruit.
					{:else}
						Now tap the number that matches.
					{/if}
				</p>
				{#if pack.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={() => (pack = packNext(pack))}>
							{pack.roundIndex + 1 >= COUNT_ROUNDS.length ? 'Finish counting' : 'Next fruit'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if mechanic === 'B'}
			{#if hop.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Every hop landed!</h2>
					<p>Bunny hopped to the right number on the path for all {COUNT_ROUNDS.length} rounds.</p>
					<button class="btn" type="button" onclick={() => (hop = hopReset())}>
						Play again
					</button>
				</div>
			{:else if hopRound}
				<p class="proto-kicker">Round {hop.roundIndex + 1} of {COUNT_ROUNDS.length}</p>
				<h2 class="proto-title">{hopPrompt}</h2>
				<p class="proto-sub">
					Count the {FRUIT_PLURAL[hopRound.fruit]}, then tap the stone with that number.
				</p>

				<div class="hop-scene">
					<div class="hop-fruits">
						{#each Array.from({ length: hopRound.count }, (_, i) => i) as i (i)}
							<FruitArt fruit={hopRound.fruit} happy={hop.solved} i={i} />
						{/each}
					</div>

					<div class="hop-path" role="group" aria-label="Number path from 1 to 10">
						{#each Array.from({ length: PATH_MAX }, (_, i) => i + 1) as stone (stone)}
							<button
								class="hop-stone"
								class:chosen={hop.chosen === stone}
								class:correct={hop.solved && hop.chosen === stone}
								class:wrong={hop.wrong === stone}
								type="button"
								disabled={hop.solved}
								onclick={() => (hop = hopPick(hop, stone))}
								aria-label={`Stone ${stone}`}
							>
								{#if hop.chosen === stone}
									<span class="hop-bunny"><BunnyFace emotion="happy" /></span>
								{/if}
								<span class="hop-num">{stone}</span>
							</button>
						{/each}
					</div>
				</div>

				<p class="feedback" class:good={hop.solved} class:retry={hop.wrong !== null}>
					{#if hop.solved}
						Yes — {hopRound.count} {FRUIT_PLURAL[hopRound.fruit]}! Hop hop!
					{:else if hop.wrong !== null}
						Not quite — hop Bunny to another stone.
					{:else}
						Count first, then tap a stone.
					{/if}
				</p>
				{#if hop.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={() => (hop = hopNext(hop))}>
							{hop.roundIndex + 1 >= COUNT_ROUNDS.length ? 'Finish counting' : 'Next fruit'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if mixed.finished}
			<div class="proto-done">
				<span class="proto-done-mark" aria-hidden="true">✓</span>
				<h2>Picnic counted!</h2>
				<p>You found the right fruit and the right count in all {MIXED_ROUNDS.length} scenes.</p>
				<button class="btn" type="button" onclick={() => (mixed = mixedReset())}>
					Play again
				</button>
			</div>
		{:else if mixedRound}
			<p class="proto-kicker">Round {mixed.roundIndex + 1} of {MIXED_ROUNDS.length}</p>
			<h2 class="proto-title">{mixedPrompt}</h2>
			<p class="proto-sub">
				Count only the {FRUIT_PLURAL[mixedRound.target]} — the {FRUIT_PLURAL[mixedRound.otherFruit]} are just visiting!
			</p>

			<div class="picnic-scene" class:solved={mixed.solved}>
				{#each mixedRound.spots as spot, i (i)}
					<span
						class="picnic-fruit"
						class:target={spot.fruit === mixedRound.target}
						style={`left: ${spot.x}%; top: ${spot.y}%; --size: ${spot.size}; --tilt: ${spot.tilt}deg;`}
					>
						<FruitArt fruit={spot.fruit} i={i} />
					</span>
				{/each}
			</div>

			<div class="answers">
				{#each mixedRound.options as option (option)}
					<button
						class="answer-btn"
						class:glow={mixed.solved && option === mixedRound.count}
						class:shake={mixed.wrong === option}
						type="button"
						disabled={mixed.solved}
						onclick={() => (mixed = mixedAnswer(mixed, option))}
					>
						{option}
					</button>
				{/each}
			</div>

			<p class="feedback" class:good={mixed.solved} class:retry={mixed.wrong !== null}>
				{#if mixed.solved}
					Yes — {mixedRound.count} {FRUIT_PLURAL[mixedRound.target]}!
				{:else if mixed.wrong !== null}
					Not quite — count only the {FRUIT_PLURAL[mixedRound.target]}.
				{:else}
					Count the {FRUIT_PLURAL[mixedRound.target]}, then tap the number.
				{/if}
			</p>
			{#if mixed.solved}
				<div class="proto-actions">
					<button class="btn" type="button" onclick={() => (mixed = mixedNext(mixed))}>
						{mixed.roundIndex + 1 >= MIXED_ROUNDS.length ? 'Finish counting' : 'Next fruit'}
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

		{#if mechanic === 'A'}
			<dl class="proto-state">
				<div><dt>Round</dt><dd>{pack.finished ? 'done' : `${pack.roundIndex + 1} of ${COUNT_ROUNDS.length}`}</dd></div>
				<div><dt>Prompt</dt><dd>{pack.finished || !packRound ? '—' : packPrompt}</dd></div>
				<div><dt>Fruit count</dt><dd>{packRound ? packRound.count : '—'}</dd></div>
				<div><dt>Packed</dt><dd>{pack.finished ? '—' : `${pack.packed} / ${packRound?.count ?? 0}`}</dd></div>
				<div><dt>Number cards</dt><dd>{pack.packed === packRound?.count && !pack.finished ? pack.options.join(', ') : 'hidden until packed'}</dd></div>
				<div><dt>Wrong tap</dt><dd>{pack.wrong ?? '—'}</dd></div>
				<div><dt>Result</dt><dd>{pack.finished ? 'finished' : pack.solved ? 'solved' : pack.wrong !== null ? 'try again' : pack.packed < (packRound?.count ?? 0) ? 'packing' : 'choose the number'}</dd></div>
			</dl>
		{:else if mechanic === 'B'}
			<dl class="proto-state">
				<div><dt>Round</dt><dd>{hop.finished ? 'done' : `${hop.roundIndex + 1} of ${COUNT_ROUNDS.length}`}</dd></div>
				<div><dt>Prompt</dt><dd>{hop.finished || !hopRound ? '—' : hopPrompt}</dd></div>
				<div><dt>Fruit count</dt><dd>{hopRound ? hopRound.count : '—'}</dd></div>
				<div><dt>Path</dt><dd>1 to {PATH_MAX}</dd></div>
				<div><dt>Bunny on stone</dt><dd>{hop.chosen ?? '—'}</dd></div>
				<div><dt>Wrong stone</dt><dd>{hop.wrong ?? '—'}</dd></div>
				<div><dt>Result</dt><dd>{hop.finished ? 'finished' : hop.solved ? 'solved' : hop.wrong !== null ? 'try again' : 'counting / choosing'}</dd></div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div><dt>Round</dt><dd>{mixed.finished ? 'done' : `${mixed.roundIndex + 1} of ${MIXED_ROUNDS.length}`}</dd></div>
				<div><dt>Prompt</dt><dd>{mixed.finished || !mixedRound ? '—' : mixedPrompt}</dd></div>
				<div><dt>Target</dt><dd>{mixedRound ? `${mixedRound.count} ${FRUIT_PLURAL[mixedRound.target]}` : '—'}</dd></div>
				<div><dt>Other fruit</dt><dd>{mixedRound ? `${mixedRound.otherCount} ${FRUIT_PLURAL[mixedRound.otherFruit]}` : '—'}</dd></div>
				<div><dt>Options</dt><dd>{mixedRound ? mixedRound.options.join(', ') : '—'}</dd></div>
				<div><dt>Wrong tap</dt><dd>{mixed.wrong ?? '—'}</dd></div>
				<div><dt>Result</dt><dd>{mixed.finished ? 'finished' : mixed.solved ? 'solved' : mixed.wrong !== null ? 'try again' : 'playing'}</dd></div>
			</dl>
		{/if}

		<button class="btn secondary proto-reset" type="button" onclick={resetActive}>
			Reset this mechanic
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
		min-height: 27rem;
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
	.pack-layout {
		display: flex;
		flex-wrap: wrap;
		align-items: stretch;
		justify-content: center;
		gap: 1rem;
		margin-top: 0.4rem;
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
	.pack-crate,
	.pack-basket {
		flex: 1 1 15rem;
		min-width: 0;
		padding: 0.75rem 0.85rem 0.9rem;
		border-radius: 1.25rem;
		border: 3px dashed #e7d3b8;
		background: #fff7ec;
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.pack-crate.hint-pulse {
		animation: crate-pulse 1.6s ease-in-out infinite;
	}
	.pack-basket.solved {
		border-color: var(--leaf);
		border-style: solid;
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.18);
	}
	.crate-fruits {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		min-height: 5.5rem;
	}
	.crate-fruit {
		padding: 0.15rem;
		border: 2px solid transparent;
		border-radius: 1rem;
		background: transparent;
		cursor: pointer;
		transition: transform 0.12s ease;
	}
	.crate-fruit:hover:not(:disabled) {
		transform: translateY(-3px) scale(1.06);
		border-color: var(--honey);
		background: #fff;
	}
	.crate-fruit:disabled {
		cursor: default;
	}
	.crate-fruit :global(svg) {
		display: block;
		width: 4rem;
		height: 4rem;
	}
	.crate-empty {
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--ink-soft);
		padding: 0.5rem;
	}
	.basket-row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		min-height: 5.5rem;
		align-items: center;
	}
	.basket-slot {
		width: 4.4rem;
		height: 4.4rem;
		border-radius: 1rem;
		border: 2px dashed #e0cbb0;
		background: rgba(255, 253, 247, 0.6);
	}
	.packed-fruit {
		position: relative;
		padding: 0.15rem;
	}
	.packed-fruit :global(svg) {
		display: block;
		width: 4.1rem;
		height: 4.1rem;
	}
	.pack-badge {
		position: absolute;
		top: -0.35rem;
		right: -0.35rem;
		display: inline-grid;
		place-items: center;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 999px;
		background: var(--sky);
		color: #fff;
		font-size: 0.85rem;
		font-weight: 800;
		box-shadow: 0 2px 4px rgba(0, 0, 0, 0.16);
	}
	.hop-scene {
		margin-top: 0.4rem;
		padding: 0.9rem 0.85rem 0.95rem;
		border-radius: 1.25rem;
		border: 3px dashed #e7d3b8;
		background: #fff7ec;
	}
	.hop-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.55rem;
		min-height: 5.5rem;
		padding-bottom: 0.6rem;
	}
	.hop-fruits :global(svg) {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}
	.hop-path {
		display: grid;
		grid-template-columns: repeat(10, minmax(0, 1fr));
		gap: 0.35rem;
		margin-top: 0.35rem;
	}
	.hop-stone {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		min-height: 5rem;
		padding: 0.2rem 0.1rem 0.35rem;
		border-radius: 1rem;
		border: 2px solid var(--line);
		background: #fffdf7;
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		font-size: 1.15rem;
		cursor: pointer;
		box-shadow: 0 3px 0 rgba(122, 84, 52, 0.08);
		transition:
			transform 0.12s ease,
			border-color 0.12s ease,
			background 0.12s ease;
	}
	.hop-stone:hover:not(:disabled) {
		border-color: var(--sky);
		transform: translateY(-2px);
	}
	.hop-stone:disabled {
		cursor: default;
	}
	.hop-stone.chosen {
		border-color: var(--sky);
		background: #eaf4fd;
		transform: translateY(-3px);
	}
	.hop-stone.correct {
		border-color: var(--leaf);
		background: rgba(93, 168, 95, 0.16);
		box-shadow: 0 0 0 4px rgba(93, 168, 95, 0.24);
		animation: hop-land 0.4s ease;
	}
	.hop-stone.wrong {
		border-color: var(--coral);
		background: #fdeceb;
		animation: hop-shake 0.45s ease;
	}
	.hop-bunny {
		display: block;
		width: 2.3rem;
		margin-bottom: -0.1rem;
	}
	.hop-bunny :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}
	.picnic-scene {
		position: relative;
		height: 15.5rem;
		margin-top: 0.4rem;
		border-radius: 1.25rem;
		border: 3px solid var(--line);
		background:
			repeating-linear-gradient(
				0deg,
				rgba(228, 87, 79, 0.07) 0 14px,
				transparent 14px 28px
			),
			repeating-linear-gradient(
				90deg,
				rgba(228, 87, 79, 0.07) 0 14px,
				transparent 14px 28px
			),
			#fffdf7;
		overflow: hidden;
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.picnic-scene.solved {
		border-color: var(--leaf);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.18);
	}
	.picnic-fruit {
		position: absolute;
		width: 4.4rem;
		transform: translate(-50%, -50%) scale(var(--size, 1)) rotate(var(--tilt, 0deg));
	}
	.picnic-fruit :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}
	.picnic-fruit.target {
		filter: drop-shadow(0 4px 6px rgba(122, 84, 52, 0.18));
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
			border-color: #e7d3b8;
		}
		50% {
			border-color: var(--honey);
		}
	}
	@keyframes hop-land {
		0% {
			transform: translateY(-3px) scale(1);
		}
		50% {
			transform: translateY(-8px) scale(1.06);
		}
		100% {
			transform: translateY(-3px) scale(1);
		}
	}
	@keyframes hop-shake {
		0%,
		100% {
			transform: translateX(0);
		}
		25% {
			transform: translateX(-4px);
		}
		75% {
			transform: translateX(4px);
		}
	}
	@media (max-width: 760px) {
		.proto-tabs {
			grid-template-columns: 1fr;
		}
		.proto-work {
			grid-template-columns: 1fr;
		}
		.hop-path {
			grid-template-columns: repeat(5, minmax(0, 1fr));
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.pack-crate.hint-pulse,
		.hop-stone.correct,
		.hop-stone.wrong {
			animation: none;
		}
	}
</style>
