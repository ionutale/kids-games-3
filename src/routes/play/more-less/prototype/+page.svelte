<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — More or less redesign, round 2.
	 * Chosen mechanic: B — Balance scale. Three interaction + sticker/UI
	 * iterations, switchable by tabs; pure rules live in
	 * `#lib/more-less-prototype.js`. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { Ask, Side } from '#lib/more-less.js';
	import StickerFace from '#lib/components/StickerFace.svelte';
	import {
		SCALE_ROUNDS,
		sideCount,
		answerSide,
		balanceInitial,
		balancePick,
		balanceNext,
		balanceReset,
		type BalanceState,
		countScaleInitial,
		countedOn,
		tagFruit,
		countScalePick,
		countScaleNext,
		countScaleReset,
		type CountScaleState,
		seesawInitial,
		seesawPick,
		seesawNext,
		seesawReset,
		type SeesawState,
		PROTOTYPE_ITERATIONS,
		isPrototypeIterationKey,
		type PrototypeIterationKey
	} from '#lib/more-less-prototype.js';

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(
		isPrototypeIterationKey(variant) ? variant : 'A'
	);

	let classic = $state<BalanceState>(balanceInitial());
	let market = $state<CountScaleState>(countScaleInitial());
	let seesaw = $state<SeesawState>(seesawInitial());

	let wobbleA: ReturnType<typeof setTimeout> | null = null;
	let wobbleB: ReturnType<typeof setTimeout> | null = null;
	let wobbleC: ReturnType<typeof setTimeout> | null = null;
	const SIDES: readonly Side[] = ['left', 'right'];

	const active = $derived(
		PROTOTYPE_ITERATIONS.find((item) => item.key === iteration) ?? PROTOTYPE_ITERATIONS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/more-less', { locale }));

	const roundA = $derived(SCALE_ROUNDS[classic.roundIndex]);
	const roundB = $derived(SCALE_ROUNDS[market.roundIndex]);
	const roundC = $derived(SCALE_ROUNDS[seesaw.roundIndex]);

	const tipA = $derived(classic.tipped === 'left' ? -8 : classic.tipped === 'right' ? 8 : 0);
	const tipB = $derived(market.tipped === 'left' ? -8 : market.tipped === 'right' ? 8 : 0);
	const tipC = $derived(seesaw.tipped === 'left' ? -9 : seesaw.tipped === 'right' ? 9 : 0);

	function askWord(ask: Ask): string {
		return ask === 'more' ? m.more_prompt_word() : m.more_less_prompt_word();
	}

	function promptFor(ask: Ask): string {
		return ask === 'more'
			? `${m.more_prompt_lead()}${m.more_prompt_word()}${m.more_prompt_tail()}`
			: `${m.more_less_prompt_lead()}${m.more_less_prompt_word()}${m.more_less_prompt_tail()}`;
	}

	const promptA = $derived(roundA ? promptFor(roundA.ask) : '');
	const promptB = $derived(roundB ? promptFor(roundB.ask) : '');
	const promptC = $derived(roundC ? promptFor(roundC.ask) : '');

	const subA = $derived(roundA ? `Tap the pan you think has ${askWord(roundA.ask)}.` : '');
	const subB = $derived(
		roundB
			? `Tap the fruit to count them, then tap the plate with ${askWord(roundB.ask)}.`
			: ''
	);
	const subC = $derived(roundC ? `Tap the side you think has ${askWord(roundC.ask)}.` : '');

	const feedbackA = $derived.by(() => {
		if (!roundA) return '';
		if (classic.solved) {
			const side = answerSide(roundA);
			return `Yes — the ${side} pan has ${askWord(roundA.ask)}! The beam tips to the heavier side.`;
		}
		if (classic.wrongSide !== null) return 'Not quite — watch the balance wobble, then look again.';
		return '';
	});
	const feedbackB = $derived.by(() => {
		if (!roundB) return '';
		if (market.solved) {
			const side = answerSide(roundB);
			return `Yes — the ${side} plate has ${askWord(roundB.ask)}! The scale tips to the heavier side.`;
		}
		if (market.wrongSide !== null) return 'Not quite — count the fruit on each plate, then try again.';
		return '';
	});
	const feedbackC = $derived.by(() => {
		if (!roundC) return '';
		if (seesaw.solved) {
			const side = answerSide(roundC);
			return `Yes — the ${side} side has ${askWord(roundC.ask)}! Bunny loves the seesaw.`;
		}
		if (seesaw.wrongSide !== null) return 'Not quite — Bunny wobbles! Look at both baskets and tap a side again.';
		return '';
	});

	function fruitSrc(fruit: string): string {
		return `/stickers/fruits/${fruit}.webp`;
	}

	function pickClassic(side: Side): void {
		const next = balancePick(classic, side);
		classic = next;
		if (wobbleA) clearTimeout(wobbleA);
		if (next.wrongSide !== null) {
			wobbleA = setTimeout(() => {
				classic = { ...classic, wrongSide: null };
			}, 560);
		}
	}

	function pickMarket(side: Side): void {
		const next = countScalePick(market, side);
		market = next;
		if (wobbleB) clearTimeout(wobbleB);
		if (next.wrongSide !== null) {
			wobbleB = setTimeout(() => {
				market = { ...market, wrongSide: null };
			}, 560);
		}
	}

	function pickSeesaw(side: Side): void {
		const next = seesawPick(seesaw, side);
		seesaw = next;
		if (wobbleC) clearTimeout(wobbleC);
		if (next.wrongSide !== null) {
			wobbleC = setTimeout(() => {
				seesaw = { ...seesaw, wrongSide: null };
			}, 560);
		}
	}

	function resetActive(): void {
		if (iteration === 'A') classic = balanceReset();
		else if (iteration === 'B') market = countScaleReset();
		else seesaw = seesawReset();
	}

	onDestroy(() => {
		if (wobbleA) clearTimeout(wobbleA);
		if (wobbleB) clearTimeout(wobbleB);
		if (wobbleC) clearTimeout(wobbleC);
	});
</script>

<svelte:head>
	<title>Lumi — More or less redesign round 2 (Balance scale)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.more_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 2 · not shipped</span>
	<h1>3 interaction + sticker rounds for Balance scale</h1>
	<p>
		Chosen mechanic: predict which side of the balance has <em>more</em> or <em>fewer</em>; a
		right tap tips the beam toward the heavier group, a wrong tap wobbles it. All three
		iterations use the realistic fruit stickers and the same rules (3 rounds, calm retry, Next
		groups) and differ in how the predicting and the tipping are staged. Play all three, then
		choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Balance scale iterations">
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
			{#if classic.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>The balance settled!</h2>
					<p>You predicted more or fewer across all {SCALE_ROUNDS.length} rounds.</p>
					<button class="btn" type="button" onclick={() => (classic = balanceReset())}>
						Play again
					</button>
				</div>
			{:else if roundA}
				<p class="proto-kicker">Round {classic.roundIndex + 1} of {SCALE_ROUNDS.length}</p>
				<h2 class="proto-title">{promptA}</h2>
				<p class="proto-sub">{subA}</p>

				<div class="classic-scene">
					<div
						class="classic-beam"
						class:tipped={classic.tipped !== null}
						class:wobble={classic.wrongSide !== null}
						style={`--tilt: ${tipA}deg;`}
					>
						{#each SIDES as side (side)}
							{@const count = sideCount(roundA, side)}
							<button
								class="classic-hanger {side}"
								class:solved={classic.solved && answerSide(roundA) === side}
								class:wrong={classic.wrongSide === side}
								type="button"
								disabled={classic.solved}
								onclick={() => pickClassic(side)}
								aria-label={`${side} pan with ${count} fruit`}
							>
								<span class="hanger-strings" aria-hidden="true"><i></i><i></i></span>
								<span class="classic-plate">
									<span class="plate-fruits">
										{#each Array.from({ length: count }, (_, i) => i) as i (i)}
											<img
												src={fruitSrc(roundA.fruit)}
												alt=""
												aria-hidden="true"
												draggable="false"
											/>
										{/each}
									</span>
								</span>
							</button>
						{/each}
					</div>
					<span class="classic-pivot" aria-hidden="true"></span>
					<span class="classic-post" aria-hidden="true"></span>
					<span class="classic-base" aria-hidden="true"></span>
				</div>

				<p class="feedback" class:good={classic.solved} class:retry={classic.wrongSide !== null}>
					{feedbackA}
				</p>
				{#if classic.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={() => (classic = balanceNext(classic))}>
							{classic.roundIndex + 1 >= SCALE_ROUNDS.length ? 'Finish comparing' : 'Next groups'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if iteration === 'B'}
			{#if market.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>The scale settled!</h2>
					<p>You counted, predicted and weighed all {SCALE_ROUNDS.length} rounds.</p>
					<button class="btn" type="button" onclick={() => (market = countScaleReset())}>
						Play again
					</button>
				</div>
			{:else if roundB}
				<p class="proto-kicker">Round {market.roundIndex + 1} of {SCALE_ROUNDS.length}</p>
				<h2 class="proto-title">{promptB}</h2>
				<p class="proto-sub">{subB}</p>

				<div class="market-scene">
					<div
						class="market-beam"
						class:tipped={market.tipped !== null}
						class:wobble={market.wrongSide !== null}
						style={`--tilt: ${tipB}deg;`}
					>
						{#each SIDES as side (side)}
							{@const total = sideCount(roundB, side)}
							{@const counted = countedOn(market, side)}
							<div
								class="market-hanger {side}"
								class:solved={market.solved && answerSide(roundB) === side}
								class:wrong={market.wrongSide === side}
							>
								<span class="hanger-strings short" aria-hidden="true"><i></i><i></i></span>
								<div class="market-plate">
									<div class="plate-fruits">
										{#each Array.from({ length: total }, (_, i) => i) as i (i)}
											{@const tagged = i < counted}
											<button
												class="market-fruit"
												class:tagged={tagged}
												type="button"
												disabled={market.solved || tagged}
												onclick={() => (market = tagFruit(market, side))}
												aria-label={tagged ? `${side} fruit ${i + 1}` : `Count ${side} fruit`}
											>
												<img
													src={fruitSrc(roundB.fruit)}
													alt=""
													aria-hidden="true"
													draggable="false"
												/>
												{#if tagged}
													<span class="market-badge">{i + 1}</span>
												{/if}
											</button>
										{/each}
									</div>
									<button
										class="market-answer"
										type="button"
										disabled={market.solved}
										onclick={() => pickMarket(side)}
									>
										Tap this plate
									</button>
								</div>
							</div>
						{/each}
					</div>
					<span class="market-pivot" aria-hidden="true"></span>
					<span class="market-post" aria-hidden="true"></span>
					<span class="market-base" aria-hidden="true"></span>
				</div>

				<p class="feedback" class:good={market.solved} class:retry={market.wrongSide !== null}>
					{feedbackB}
				</p>
				{#if market.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={() => (market = countScaleNext(market))}>
							{market.roundIndex + 1 >= SCALE_ROUNDS.length ? 'Finish comparing' : 'Next groups'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if seesaw.finished}
			<div class="proto-done">
				<span class="proto-done-mark" aria-hidden="true">✓</span>
				<h2>Seesaw fun finished!</h2>
				<p>Bunny hopped and the seesaw tipped through all {SCALE_ROUNDS.length} rounds.</p>
				<button class="btn" type="button" onclick={() => (seesaw = seesawReset())}>
					Play again
				</button>
			</div>
		{:else if roundC}
			<p class="proto-kicker">Round {seesaw.roundIndex + 1} of {SCALE_ROUNDS.length}</p>
			<h2 class="proto-title">{promptC}</h2>
			<p class="proto-sub">{subC}</p>

			<div class="seesaw-scene">
				<div
					class="seesaw-plank"
					class:tipped={seesaw.tipped !== null}
					class:wobble={seesaw.wrongSide !== null}
					style={`--tilt: ${tipC}deg;`}
				>
					{#each SIDES as side (side)}
						{@const count = sideCount(roundC, side)}
						<div
							class="seesaw-side {side}"
							class:solved={seesaw.solved && answerSide(roundC) === side}
							class:wrong={seesaw.wrongSide === side}
						>
							{#if seesaw.bunnySide === side}
								<span class="seesaw-bunny" class:hop={seesaw.solved} class:bump={seesaw.wrongSide === side}>
									<StickerFace eyes="happy" mouth="happy" />
								</span>
							{/if}
							<span class="seesaw-basket">
								<span class="basket-fruits">
									{#each Array.from({ length: count }, (_, i) => i) as i (i)}
										<img
											src={fruitSrc(roundC.fruit)}
											alt=""
											aria-hidden="true"
											draggable="false"
										/>
									{/each}
								</span>
							</span>
							{#if seesaw.solved && answerSide(roundC) === side}
								<span class="seesaw-ribbon">✓ {askWord(roundC.ask)}!</span>
							{/if}
							<button
								class="seesaw-hot"
								type="button"
								disabled={seesaw.solved}
								onclick={() => pickSeesaw(side)}
								aria-label={`${side} basket with ${count} fruit`}
							></button>
						</div>
					{/each}
				</div>
				<span class="seesaw-pivot" aria-hidden="true"></span>
				<span class="seesaw-ground" aria-hidden="true"></span>
			</div>

			<p class="feedback" class:good={seesaw.solved} class:retry={seesaw.wrongSide !== null}>
				{feedbackC}
			</p>
			{#if seesaw.solved}
				<div class="proto-actions">
					<button class="btn" type="button" onclick={() => (seesaw = seesawNext(seesaw))}>
						{seesaw.roundIndex + 1 >= SCALE_ROUNDS.length ? 'Finish comparing' : 'Next groups'}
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
				<div><dt>Round</dt><dd>{classic.finished ? 'done' : `${classic.roundIndex + 1} of ${SCALE_ROUNDS.length}`}</dd></div>
				<div><dt>Prompt</dt><dd>{classic.finished || !roundA ? '—' : promptA}</dd></div>
				<div><dt>Left pan</dt><dd>{roundA?.left ?? '—'}</dd></div>
				<div><dt>Right pan</dt><dd>{roundA?.right ?? '—'}</dd></div>
				<div><dt>Beam tips</dt><dd>{classic.tipped ? `toward ${classic.tipped}` : 'level'}</dd></div>
				<div><dt>Wrong tap</dt><dd>{classic.wrongSide ?? '—'}</dd></div>
				<div><dt>Result</dt><dd>{classic.finished ? 'finished' : classic.solved ? 'solved' : classic.wrongSide !== null ? 'try again' : 'predict'}</dd></div>
			</dl>
		{:else if iteration === 'B'}
			<dl class="proto-state">
				<div><dt>Round</dt><dd>{market.finished ? 'done' : `${market.roundIndex + 1} of ${SCALE_ROUNDS.length}`}</dd></div>
				<div><dt>Prompt</dt><dd>{market.finished || !roundB ? '—' : promptB}</dd></div>
				<div><dt>Left plate</dt><dd>{roundB ? `${market.countedLeft} counted of ${roundB.left}` : '—'}</dd></div>
				<div><dt>Right plate</dt><dd>{roundB ? `${market.countedRight} counted of ${roundB.right}` : '—'}</dd></div>
				<div><dt>Beam tips</dt><dd>{market.tipped ? `toward ${market.tipped}` : 'level'}</dd></div>
				<div><dt>Wrong tap</dt><dd>{market.wrongSide ?? '—'}</dd></div>
				<div><dt>Result</dt><dd>{market.finished ? 'finished' : market.solved ? 'solved' : market.wrongSide !== null ? 'try again' : 'count / predict'}</dd></div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div><dt>Round</dt><dd>{seesaw.finished ? 'done' : `${seesaw.roundIndex + 1} of ${SCALE_ROUNDS.length}`}</dd></div>
				<div><dt>Prompt</dt><dd>{seesaw.finished || !roundC ? '—' : promptC}</dd></div>
				<div><dt>Left basket</dt><dd>{roundC?.left ?? '—'}</dd></div>
				<div><dt>Right basket</dt><dd>{roundC?.right ?? '—'}</dd></div>
				<div><dt>Bunny hopped to</dt><dd>{seesaw.bunnySide ?? '—'}</dd></div>
				<div><dt>Plank tips</dt><dd>{seesaw.tipped ? `toward ${seesaw.tipped}` : 'level'}</dd></div>
				<div><dt>Wrong tap</dt><dd>{seesaw.wrongSide ?? '—'}</dd></div>
				<div><dt>Result</dt><dd>{seesaw.finished ? 'finished' : seesaw.solved ? 'solved' : seesaw.wrongSide !== null ? 'try again' : 'predict'}</dd></div>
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

	.hanger-strings {
		position: relative;
		display: block;
		width: 100%;
		height: 2.3rem;
		pointer-events: none;
	}
	.hanger-strings.short {
		height: 1.6rem;
	}
	.hanger-strings i {
		position: absolute;
		top: 0;
		width: 2px;
		height: 100%;
		background: #c9a475;
	}
	.hanger-strings i:first-child {
		left: 24%;
	}
	.hanger-strings i:last-child {
		right: 24%;
	}

	/* A — Classroom balance */
	.classic-scene {
		position: relative;
		height: 22rem;
		margin: 0.4rem 0 0;
		border-radius: 1.25rem;
		border: 3px dashed #e7d3b8;
		background:
			radial-gradient(circle at 50% 100%, rgba(93, 168, 95, 0.09), transparent 58%),
			#fff7ec;
		overflow: hidden;
	}
	.classic-beam {
		position: absolute;
		left: 4%;
		right: 4%;
		top: 3.2rem;
		height: 0.9rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #e2b578, #c98f4e);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.45),
			0 3px 6px rgba(122, 84, 52, 0.18);
		transform-origin: 50% 50%;
		transform: rotate(var(--tilt, 0deg));
		transition: transform 0.65s cubic-bezier(0.34, 1.4, 0.64, 1);
	}
	.classic-beam.wobble {
		animation: scale-wobble 0.5s ease;
	}
	.classic-hanger {
		position: absolute;
		top: 0.55rem;
		width: 42%;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 0;
		border: 0;
		background: transparent;
		cursor: pointer;
		transform-origin: 50% 0;
		transform: rotate(calc(-1 * var(--tilt, 0deg)));
		transition: transform 0.65s cubic-bezier(0.34, 1.4, 0.64, 1);
	}
	.classic-hanger.left {
		left: 2%;
	}
	.classic-hanger.right {
		right: 2%;
	}
	.classic-hanger:disabled {
		cursor: default;
	}
	.classic-plate {
		display: block;
		width: 100%;
		min-height: 7.4rem;
		padding: 0.55rem 0.55rem;
		border-radius: 0.6rem 0.6rem 1.4rem 1.4rem;
		border: 3px solid #d9b98a;
		background: #fffdf7;
		box-shadow:
			inset 0 -4px 0 rgba(201, 154, 98, 0.25),
			0 5px 0 rgba(122, 84, 52, 0.12);
		transition:
			border-color 0.15s ease,
			box-shadow 0.15s ease,
			background 0.15s ease,
			transform 0.12s ease;
	}
	.classic-hanger:hover:not(:disabled) .classic-plate {
		transform: translateY(2px);
		border-color: var(--sky);
	}
	.classic-hanger.solved .classic-plate {
		border-color: var(--leaf);
		background: #e8f7e3;
		box-shadow:
			inset 0 -4px 0 rgba(93, 168, 95, 0.25),
			0 0 0 5px rgba(93, 168, 95, 0.22);
	}
	.classic-hanger.wrong .classic-plate {
		border-color: var(--coral);
		background: #fdeceb;
	}
	.plate-fruits {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.2rem;
	}
	.classic-plate .plate-fruits img {
		display: block;
		width: 2.85rem;
		height: 2.85rem;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}
	.classic-pivot {
		position: absolute;
		left: 50%;
		top: 2.85rem;
		width: 1.6rem;
		height: 1.6rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #a8733a;
		border: 3px solid #e2b578;
		box-shadow: 0 2px 4px rgba(122, 84, 52, 0.22);
	}
	.classic-post {
		position: absolute;
		left: 50%;
		top: 4rem;
		bottom: 2.5rem;
		width: 0.95rem;
		transform: translateX(-50%);
		border-radius: 0.4rem 0.4rem 0 0;
		background: linear-gradient(90deg, #d9a566, #b98244 55%, #a8733a);
		box-shadow: inset 2px 0 0 rgba(255, 255, 255, 0.35);
	}
	.classic-base {
		position: absolute;
		left: 50%;
		bottom: 1.7rem;
		width: 9.5rem;
		height: 1.1rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #c48f52, #a8733a);
		box-shadow: 0 4px 0 rgba(122, 84, 52, 0.16);
	}

	/* B — Count & weigh */
	.market-scene {
		position: relative;
		height: 23.5rem;
		margin: 0.4rem 0 0;
		border-radius: 1.25rem;
		border: 3px dashed #e7d3b8;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(90, 169, 230, 0.06) 0 22px,
				transparent 22px 44px
			),
			#fff7ec;
		overflow: hidden;
	}
	.market-beam {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 3.1rem;
		height: 0.9rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #95b8d6, #6f97bb);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.5),
			0 3px 6px rgba(60, 90, 120, 0.18);
		transform-origin: 50% 50%;
		transform: rotate(var(--tilt, 0deg));
		transition: transform 0.65s cubic-bezier(0.34, 1.4, 0.64, 1);
	}
	.market-beam.wobble {
		animation: scale-wobble 0.5s ease;
	}
	.market-hanger {
		position: absolute;
		top: 0.55rem;
		width: 45%;
		display: flex;
		flex-direction: column;
		align-items: center;
		transform-origin: 50% 0;
		transform: rotate(calc(-1 * var(--tilt, 0deg)));
		transition: transform 0.65s cubic-bezier(0.34, 1.4, 0.64, 1);
	}
	.market-hanger.left {
		left: 2%;
	}
	.market-hanger.right {
		right: 2%;
	}
	.market-plate {
		width: 100%;
		padding: 0.55rem 0.6rem 0.6rem;
		border-radius: 1.2rem;
		border: 3px solid #b9d4ea;
		background: #f4faff;
		box-shadow: 0 5px 0 rgba(90, 130, 170, 0.14);
		transition:
			border-color 0.15s ease,
			box-shadow 0.15s ease,
			background 0.15s ease;
	}
	.market-hanger.solved .market-plate {
		border-color: var(--leaf);
		background: #e8f7e3;
		box-shadow:
			0 5px 0 rgba(93, 168, 95, 0.22),
			0 0 0 5px rgba(93, 168, 95, 0.2);
	}
	.market-hanger.wrong .market-plate {
		border-color: var(--coral);
		background: #fdeceb;
	}
	.market-plate .plate-fruits {
		min-height: 6.6rem;
		align-content: center;
	}
	.market-fruit {
		position: relative;
		padding: 0.05rem;
		border: 2px solid transparent;
		border-radius: 0.85rem;
		background: transparent;
		cursor: pointer;
		transition:
			transform 0.12s ease,
			border-color 0.12s ease;
	}
	.market-fruit img {
		display: block;
		width: 2.8rem;
		height: 2.8rem;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}
	.market-fruit:hover:not(:disabled) {
		transform: translateY(-3px) scale(1.06);
		border-color: var(--sky);
	}
	.market-fruit:disabled {
		cursor: default;
	}
	.market-fruit.tagged {
		border-color: var(--sky);
		background: #eaf4fd;
		animation: tag-pop 0.25s ease;
	}
	.market-badge {
		position: absolute;
		top: -0.3rem;
		right: -0.3rem;
		display: inline-grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 999px;
		border: 2px solid #fffdf7;
		background: var(--sky);
		color: #fff;
		font-size: 0.78rem;
		font-weight: 800;
		box-shadow: 0 2px 4px rgba(0, 0, 0, 0.16);
	}
	.market-answer {
		display: block;
		width: 100%;
		margin-top: 0.45rem;
		padding: 0.55rem 0.7rem;
		border-radius: 999px;
		border: 2px solid #b9d4ea;
		background: #fffdf7;
		color: var(--ink);
		font: inherit;
		font-size: 0.9rem;
		font-weight: 800;
		cursor: pointer;
		transition:
			background 0.12s ease,
			border-color 0.12s ease,
			transform 0.12s ease;
	}
	.market-answer:hover:not(:disabled) {
		border-color: var(--sky);
		background: #eaf4fd;
		transform: translateY(-1px);
	}
	.market-answer:disabled {
		cursor: default;
		opacity: 0.85;
	}
	.market-hanger.solved .market-answer {
		border-color: var(--leaf);
		background: #e4f5df;
		color: #2f6b33;
	}
	.market-pivot {
		position: absolute;
		left: 50%;
		top: 2.75rem;
		width: 1.6rem;
		height: 1.6rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #5d86ab;
		border: 3px solid #a9c8e2;
		box-shadow: 0 2px 4px rgba(60, 90, 120, 0.22);
	}
	.market-post {
		position: absolute;
		left: 50%;
		top: 4rem;
		bottom: 2.5rem;
		width: 0.95rem;
		transform: translateX(-50%);
		border-radius: 0.4rem 0.4rem 0 0;
		background: linear-gradient(90deg, #8fb2d2, #6f97bb 55%, #5d86ab);
	}
	.market-base {
		position: absolute;
		left: 50%;
		bottom: 1.7rem;
		width: 10rem;
		height: 1.1rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #7da3c6, #5d86ab);
		box-shadow: 0 4px 0 rgba(60, 90, 120, 0.16);
	}

	/* C — Bunny seesaw */
	.seesaw-scene {
		position: relative;
		height: 23rem;
		margin: 0.4rem 0 0;
		border-radius: 1.25rem;
		border: 3px dashed #e7d3b8;
		background:
			radial-gradient(circle at 20% 18%, rgba(255, 224, 150, 0.5), transparent 32%),
			linear-gradient(180deg, #eef7ff 0%, #fff7ec 68%);
		overflow: hidden;
	}
	.seesaw-plank {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 14.4rem;
		height: 1.15rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #f0be7c, #d69a56);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.5),
			0 4px 0 rgba(122, 84, 52, 0.16);
		transform-origin: 50% 50%;
		transform: rotate(var(--tilt, 0deg));
		transition: transform 0.7s cubic-bezier(0.34, 1.5, 0.64, 1);
	}
	.seesaw-plank.wobble {
		animation: scale-wobble 0.5s ease;
	}
	.seesaw-side {
		position: absolute;
		bottom: 0.55rem;
		width: 42%;
		display: flex;
		flex-direction: column;
		align-items: center;
	}
	.seesaw-side.left {
		left: 2%;
	}
	.seesaw-side.right {
		right: 2%;
	}
	.seesaw-hot {
		position: absolute;
		inset: -0.4rem -0.3rem -0.5rem;
		z-index: 3;
		border: 0;
		border-radius: 1.2rem;
		background: transparent;
		cursor: pointer;
	}
	.seesaw-hot:hover:not(:disabled) {
		background: rgba(90, 169, 230, 0.08);
	}
	.seesaw-hot:disabled {
		cursor: default;
	}
	.seesaw-basket {
		display: block;
		width: 100%;
		min-height: 6.8rem;
		padding: 0.5rem 0.5rem;
		border-radius: 0.9rem 0.9rem 1.3rem 1.3rem;
		border: 3px solid #c99a62;
		background:
			repeating-linear-gradient(
				45deg,
				rgba(150, 97, 44, 0.09) 0 6px,
				transparent 6px 12px
			),
			#f8e8cb;
		box-shadow: 0 4px 0 rgba(122, 84, 52, 0.14);
		transition:
			border-color 0.15s ease,
			box-shadow 0.15s ease,
			background 0.15s ease;
	}
	.basket-fruits {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.18rem;
	}
	.basket-fruits img {
		display: block;
		width: 2.85rem;
		height: 2.85rem;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}
	.seesaw-side.solved .seesaw-basket {
		border-color: var(--leaf);
		background: #e8f7e3;
		box-shadow:
			0 4px 0 rgba(93, 168, 95, 0.22),
			0 0 0 5px rgba(93, 168, 95, 0.2);
	}
	.seesaw-side.wrong .seesaw-basket {
		border-color: var(--coral);
		background: #fdeceb;
	}
	.seesaw-bunny {
		position: absolute;
		top: -4rem;
		left: 50%;
		width: 3.6rem;
		transform: translateX(-50%);
		filter: drop-shadow(0 4px 6px rgba(70, 50, 30, 0.22));
		z-index: 2;
		animation: bunny-pop 0.35s cubic-bezier(0.34, 1.5, 0.64, 1);
	}
	.seesaw-bunny.hop {
		animation: bunny-hop 0.65s ease;
	}
	.seesaw-bunny.bump {
		animation: bunny-bump 0.5s ease;
	}
	.seesaw-ribbon {
		position: absolute;
		top: -6.4rem;
		left: 50%;
		transform: translateX(-50%) rotate(-4deg);
		padding: 0.25rem 0.7rem;
		border-radius: 0.5rem;
		background: #fffdf7;
		border: 2px solid var(--leaf);
		color: #2f6b33;
		font-size: 0.78rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		white-space: nowrap;
		box-shadow: 0 3px 6px rgba(122, 84, 52, 0.16);
		z-index: 4;
		animation: tag-pop 0.3s ease;
	}
	.seesaw-pivot {
		position: absolute;
		left: 50%;
		top: 15.5rem;
		width: 0;
		height: 0;
		transform: translateX(-50%);
		border-left: 2.3rem solid transparent;
		border-right: 2.3rem solid transparent;
		border-bottom: 4.5rem solid #c98f4e;
		filter: drop-shadow(0 4px 0 rgba(122, 84, 52, 0.14));
	}
	.seesaw-ground {
		position: absolute;
		left: 8%;
		right: 8%;
		bottom: 2.1rem;
		height: 1.1rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #a9d68f, #7fb665);
		box-shadow: 0 4px 0 rgba(70, 120, 60, 0.16);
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
	@keyframes scale-wobble {
		0%,
		100% {
			transform: rotate(0deg);
		}
		20% {
			transform: rotate(-3deg);
		}
		40% {
			transform: rotate(2.6deg);
		}
		60% {
			transform: rotate(-1.6deg);
		}
		80% {
			transform: rotate(1deg);
		}
	}
	@keyframes tag-pop {
		0% {
			transform: scale(0.4);
			opacity: 0;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}
	@keyframes bunny-pop {
		0% {
			transform: translateX(-50%) translateY(0.6rem) scale(0.5);
			opacity: 0;
		}
		100% {
			transform: translateX(-50%) translateY(0) scale(1);
			opacity: 1;
		}
	}
	@keyframes bunny-hop {
		0%,
		100% {
			transform: translateX(-50%) translateY(0);
		}
		45% {
			transform: translateX(-50%) translateY(-0.55rem) scale(1.06);
		}
	}
	@keyframes bunny-bump {
		0%,
		100% {
			transform: translateX(-50%) rotate(0deg);
		}
		25% {
			transform: translateX(-50%) rotate(-8deg);
		}
		75% {
			transform: translateX(-50%) rotate(8deg);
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
		.classic-beam,
		.classic-hanger,
		.market-beam,
		.market-hanger,
		.seesaw-plank {
			transition: none;
		}
		.classic-beam.wobble,
		.market-beam.wobble,
		.seesaw-plank.wobble,
		.market-fruit.tagged,
		.seesaw-bunny,
		.seesaw-ribbon {
			animation: none;
		}
	}
</style>
