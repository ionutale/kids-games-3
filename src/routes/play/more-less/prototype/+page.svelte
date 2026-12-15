<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — More or less redesign, round 1.
	 * Three candidate mechanics, switchable by tabs; pure rules live in
	 * `#lib/more-less-prototype.js`. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { Ask, Side } from '#lib/more-less.js';
	import {
		PAIR_ROUNDS,
		PLATE_ROUNDS,
		sideCount,
		pairAnswerSide,
		pairTarget,
		correctPlate,
		matchInitial,
		matchTapFruit,
		matchAnswer,
		matchNext,
		matchReset,
		type MatchState,
		scaleInitial,
		scalePick,
		scaleNext,
		scaleReset,
		type ScaleState,
		plateInitial,
		platePick,
		plateNext,
		plateReset,
		type PlateState,
		PROTOTYPE_MECHANICS,
		isPrototypeMechanicKey,
		type PrototypeMechanicKey
	} from '#lib/more-less-prototype.js';

	const variant = page.url.searchParams.get('variant');
	let mechanic = $state<PrototypeMechanicKey>(
		isPrototypeMechanicKey(variant) ? variant : 'A'
	);

	let match = $state<MatchState>(matchInitial());
	let scale = $state<ScaleState>(scaleInitial());
	let plates = $state<PlateState>(plateInitial());
	let wobbleTimer: ReturnType<typeof setTimeout> | null = null;
	const SIDES: readonly Side[] = ['left', 'right'];

	const active = $derived(
		PROTOTYPE_MECHANICS.find((item) => item.key === mechanic) ?? PROTOTYPE_MECHANICS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/more-less', { locale }));

	const pairRoundA = $derived(PAIR_ROUNDS[match.roundIndex]);
	const pairRoundB = $derived(PAIR_ROUNDS[scale.roundIndex]);
	const plateRound = $derived(PLATE_ROUNDS[plates.roundIndex]);

	const pairAComplete = $derived(pairRoundA ? match.paired >= pairTarget(pairRoundA) : false);
	const tipDeg = $derived(scale.tipped === 'left' ? -8 : scale.tipped === 'right' ? 8 : 0);

	function askWord(ask: Ask): string {
		return ask === 'more' ? m.more_prompt_word() : m.more_less_prompt_word();
	}

	function promptFor(ask: Ask): string {
		return ask === 'more'
			? `${m.more_prompt_lead()}${m.more_prompt_word()}${m.more_prompt_tail()}`
			: `${m.more_less_prompt_lead()}${m.more_less_prompt_word()}${m.more_less_prompt_tail()}`;
	}

	const promptA = $derived(pairRoundA ? promptFor(pairRoundA.ask) : '');
	const promptB = $derived(pairRoundB ? promptFor(pairRoundB.ask) : '');
	const promptC = $derived(plateRound ? `Which plate has the ${plateRound.ask}?` : '');

	const subA = $derived.by(() => {
		if (!pairRoundA) return '';
		if (!pairAComplete) return 'Tap one fruit from each group to make a pair.';
		return `All paired! Now tap the group with ${askWord(pairRoundA.ask)}.`;
	});
	const subB = $derived.by(() => {
		if (!pairRoundB) return '';
		return `Tap the pan you think has ${askWord(pairRoundB.ask)}.`;
	});
	const subC = $derived(plateRound ? `Tap the plate with the ${plateRound.ask} fruit.` : '');

	const feedbackA = $derived.by(() => {
		if (!pairRoundA) return '';
		if (match.solved) {
			return `Yes — the ${pairAnswerSide(pairRoundA)} group has ${askWord(pairRoundA.ask)}!`;
		}
		if (match.wrongSide !== null) {
			return 'Not quite — pair the fruit one to one, then tap the group with more or fewer.';
		}
		return '';
	});
	const feedbackB = $derived.by(() => {
		if (!pairRoundB) return '';
		if (scale.solved) {
			const side = pairAnswerSide(pairRoundB);
			return `Yes — the ${side} pan has ${askWord(pairRoundB.ask)}! The beam tips to the heavier side.`;
		}
		if (scale.wrongSide !== null) return 'Not quite — watch the scale wobble, then look again.';
		return '';
	});
	const feedbackC = $derived.by(() => {
		if (!plateRound) return '';
		if (plates.solved) {
			return `Yes — plate ${correctPlate(plateRound) + 1} has the ${plateRound.ask}!`;
		}
		if (plates.wrongIndex !== null) return 'Not quite — count each plate and compare all three.';
		return '';
	});

	function fruitSrc(fruit: string): string {
		return `/stickers/fruits/${fruit}.webp`;
	}

	function pickScale(side: Side): void {
		const next = scalePick(scale, side);
		scale = next;
		if (wobbleTimer) clearTimeout(wobbleTimer);
		if (next.wrongSide !== null) {
			wobbleTimer = setTimeout(() => {
				scale = { ...scale, wrongSide: null };
			}, 520);
		}
	}

	function resetActive(): void {
		if (mechanic === 'A') match = matchReset();
		else if (mechanic === 'B') scale = scaleReset();
		else plates = plateReset();
	}

	onDestroy(() => {
		if (wobbleTimer) clearTimeout(wobbleTimer);
	});
</script>

<svelte:head>
	<title>Lumi — More or less redesign prototype</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.more_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 1 · not shipped</span>
	<h1>3 redesign mechanics for More or less</h1>
	<p>
		The current game shows two piles of fruit and asks “Which group has more?” (later “fewer?”);
		the child taps one of the two piles — a 50/50 guess. These three mechanics keep the learning
		goal — compare quantities and find the group with more or fewer — and the title, but change
		how the child compares. Play all three, then choose one.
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
			{#if match.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>All paired up!</h2>
					<p>You paired the groups and compared them across all {PAIR_ROUNDS.length} rounds.</p>
					<button class="btn" type="button" onclick={() => (match = matchReset())}>
						Play again
					</button>
				</div>
			{:else if pairRoundA}
				<p class="proto-kicker">Round {match.roundIndex + 1} of {PAIR_ROUNDS.length}</p>
				<h2 class="proto-title">{promptA}</h2>
				<p class="proto-sub">{subA}</p>

				<div class="match-layout">
					{#each SIDES as side (side)}
						{@const remaining = sideCount(pairRoundA, side) - match.paired}
						<div
							class="match-card"
							class:selected={match.selected === side}
							class:solved={match.solved && pairAnswerSide(pairRoundA) === side}
							class:wrong={match.wrongSide === side}
						>
							<span class="zone-label">{side === 'left' ? 'Left group' : 'Right group'}</span>
							<div class="match-fruits">
								{#each Array.from({ length: remaining }, (_, i) => i) as i (i)}
									<button
										class="match-fruit"
										class:leftover={pairAComplete && !match.solved}
										type="button"
										disabled={match.solved || pairAComplete}
										onclick={() => (match = matchTapFruit(match, side))}
										aria-label={`Pick ${side} fruit ${i + 1}`}
									>
										<img
											src={fruitSrc(pairRoundA.fruit)}
											alt=""
											aria-hidden="true"
											draggable="false"
										/>
									</button>
								{/each}
								{#if remaining === 0}
									<span class="match-empty">All paired</span>
								{/if}
							</div>
							<button
								class="group-answer"
								class:ready={pairAComplete && !match.solved}
								type="button"
								disabled={match.solved}
								onclick={() => (match = matchAnswer(match, side))}
							>
								Tap this group
							</button>
						</div>
					{/each}
				</div>

				<div class="pairs-tray" class:empty={match.paired === 0}>
					<span class="zone-label">Pairs made: {match.paired}</span>
					<div class="pairs-row">
						{#each Array.from({ length: match.paired }, (_, i) => i) as i (i)}
							<span class="pair-chip">
								<img src={fruitSrc(pairRoundA.fruit)} alt="" draggable="false" />
								<img src={fruitSrc(pairRoundA.fruit)} alt="" draggable="false" />
							</span>
						{/each}
						{#if match.paired === 0}
							<span class="pairs-hint">No pairs yet — tap a fruit in each group.</span>
						{/if}
					</div>
				</div>

				<p class="feedback" class:good={match.solved} class:retry={match.wrongSide !== null}>
					{feedbackA}
				</p>
				{#if match.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={() => (match = matchNext(match))}>
							{match.roundIndex + 1 >= PAIR_ROUNDS.length ? 'Finish comparing' : 'Next groups'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if mechanic === 'B'}
			{#if scale.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>The scale settled!</h2>
					<p>You predicted more or fewer and tipped the balance across all {PAIR_ROUNDS.length} rounds.</p>
					<button class="btn" type="button" onclick={() => (scale = scaleReset())}>
						Play again
					</button>
				</div>
			{:else if pairRoundB}
				<p class="proto-kicker">Round {scale.roundIndex + 1} of {PAIR_ROUNDS.length}</p>
				<h2 class="proto-title">{promptB}</h2>
				<p class="proto-sub">{subB}</p>

				<div class="scale-scene">
					<div
						class="scale-beam"
						class:tipped={scale.tipped !== null}
						class:wobble={scale.wrongSide !== null}
						style={`--tilt: ${tipDeg}deg;`}
					>
						{#each SIDES as side (side)}
							{@const count = sideCount(pairRoundB, side)}
							<button
								class="scale-pan"
								class:left={side === 'left'}
								class:right={side === 'right'}
								class:solved={scale.solved && pairAnswerSide(pairRoundB) === side}
								class:wrong={scale.wrongSide === side}
								type="button"
								disabled={scale.solved}
								onclick={() => pickScale(side)}
								aria-label={`${side} pan with ${count} fruit`}
							>
								<span class="pan-fruits">
									{#each Array.from({ length: count }, (_, i) => i) as i (i)}
										<img
											class="pan-fruit"
											src={fruitSrc(pairRoundB.fruit)}
											alt=""
											aria-hidden="true"
											draggable="false"
										/>
									{/each}
								</span>
								<span class="pan-tray" aria-hidden="true"></span>
							</button>
						{/each}
					</div>
					<span class="scale-post" aria-hidden="true"></span>
					<span class="scale-base" aria-hidden="true"></span>
				</div>

				<p class="feedback" class:good={scale.solved} class:retry={scale.wrongSide !== null}>
					{feedbackB}
				</p>
				{#if scale.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={() => (scale = scaleNext(scale))}>
							{scale.roundIndex + 1 >= PAIR_ROUNDS.length ? 'Finish comparing' : 'Next groups'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if plates.finished}
			<div class="proto-done">
				<span class="proto-done-mark" aria-hidden="true">✓</span>
				<h2>All plates compared!</h2>
				<p>You found the plate with the most or the fewest across all {PLATE_ROUNDS.length} rounds.</p>
				<button class="btn" type="button" onclick={() => (plates = plateReset())}>
					Play again
				</button>
			</div>
		{:else if plateRound}
			<p class="proto-kicker">Round {plates.roundIndex + 1} of {PLATE_ROUNDS.length}</p>
			<h2 class="proto-title">{promptC}</h2>
			<p class="proto-sub">{subC}</p>

			<div class="plates-row">
				{#each plateRound.counts as count, index (index)}
					<button
						class="plate-card"
						class:solved={plates.solved && correctPlate(plateRound) === index}
						class:wrong={plates.wrongIndex === index}
						type="button"
						disabled={plates.solved}
						onclick={() => (plates = platePick(plates, index))}
						aria-label={`Plate ${index + 1} with ${count} fruit`}
					>
						<span class="plate">
							<span class="plate-fruits">
								{#each Array.from({ length: count }, (_, i) => i) as i (i)}
									<img
										src={fruitSrc(plateRound.fruit)}
										alt=""
										aria-hidden="true"
										draggable="false"
									/>
								{/each}
							</span>
						</span>
						<span class="plate-label">Plate {index + 1}</span>
					</button>
				{/each}
			</div>

			<p class="feedback" class:good={plates.solved} class:retry={plates.wrongIndex !== null}>
				{feedbackC}
			</p>
			{#if plates.solved}
				<div class="proto-actions">
					<button class="btn" type="button" onclick={() => (plates = plateNext(plates))}>
						{plates.roundIndex + 1 >= PLATE_ROUNDS.length ? 'Finish comparing' : 'Next plates'}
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
				<div><dt>Round</dt><dd>{match.finished ? 'done' : `${match.roundIndex + 1} of ${PAIR_ROUNDS.length}`}</dd></div>
				<div><dt>Prompt</dt><dd>{match.finished || !pairRoundA ? '—' : promptA}</dd></div>
				<div><dt>Left</dt><dd>{pairRoundA ? `${pairRoundA.left - match.paired} left of ${pairRoundA.left}` : '—'}</dd></div>
				<div><dt>Right</dt><dd>{pairRoundA ? `${pairRoundA.right - match.paired} left of ${pairRoundA.right}` : '—'}</dd></div>
				<div><dt>Paired</dt><dd>{pairRoundA ? `${match.paired} / ${pairTarget(pairRoundA)}` : '—'}</dd></div>
				<div><dt>Picked side</dt><dd>{match.selected ?? '—'}</dd></div>
				<div><dt>Wrong tap</dt><dd>{match.wrongSide ?? '—'}</dd></div>
				<div><dt>Result</dt><dd>{match.finished ? 'finished' : match.solved ? 'solved' : match.wrongSide !== null ? 'try again' : pairAComplete ? 'tap the group' : 'pairing'}</dd></div>
			</dl>
		{:else if mechanic === 'B'}
			<dl class="proto-state">
				<div><dt>Round</dt><dd>{scale.finished ? 'done' : `${scale.roundIndex + 1} of ${PAIR_ROUNDS.length}`}</dd></div>
				<div><dt>Prompt</dt><dd>{scale.finished || !pairRoundB ? '—' : promptB}</dd></div>
				<div><dt>Left pan</dt><dd>{pairRoundB?.left ?? '—'}</dd></div>
				<div><dt>Right pan</dt><dd>{pairRoundB?.right ?? '—'}</dd></div>
				<div><dt>Beam tips</dt><dd>{scale.tipped ? `toward ${scale.tipped}` : 'level'}</dd></div>
				<div><dt>Wrong tap</dt><dd>{scale.wrongSide ?? '—'}</dd></div>
				<div><dt>Result</dt><dd>{scale.finished ? 'finished' : scale.solved ? 'solved' : scale.wrongSide !== null ? 'try again' : 'predict'}</dd></div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div><dt>Round</dt><dd>{plates.finished ? 'done' : `${plates.roundIndex + 1} of ${PLATE_ROUNDS.length}`}</dd></div>
				<div><dt>Prompt</dt><dd>{plates.finished || !plateRound ? '—' : promptC}</dd></div>
				<div><dt>Plates</dt><dd>{plateRound ? plateRound.counts.join(', ') : '—'}</dd></div>
				<div><dt>Correct plate</dt><dd>{plateRound ? `Plate ${correctPlate(plateRound) + 1}` : '—'}</dd></div>
				<div><dt>Wrong tap</dt><dd>{plates.wrongIndex !== null ? `Plate ${plates.wrongIndex + 1}` : '—'}</dd></div>
				<div><dt>Result</dt><dd>{plates.finished ? 'finished' : plates.solved ? 'solved' : plates.wrongIndex !== null ? 'try again' : 'playing'}</dd></div>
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

	/* A — Pair up */
	.match-layout {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 1rem;
		margin-top: 0.4rem;
	}
	.match-card {
		flex: 1 1 13.5rem;
		min-width: 0;
		padding: 0.7rem 0.75rem 0.8rem;
		border-radius: 1.25rem;
		border: 3px dashed #e7d3b8;
		background: #fff7ec;
		transition:
			border-color 0.15s ease,
			box-shadow 0.15s ease;
	}
	.match-card.selected {
		border-style: solid;
		border-color: var(--sky);
		box-shadow: 0 0 0 4px rgba(90, 169, 230, 0.2);
	}
	.match-card.solved {
		border-style: solid;
		border-color: var(--leaf);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.2);
		animation: card-pop 0.4s ease;
	}
	.match-card.wrong {
		border-color: var(--coral);
		animation: card-shake 0.45s ease;
	}
	.match-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		min-height: 6.2rem;
	}
	.match-fruit {
		padding: 0.1rem;
		border: 2px solid transparent;
		border-radius: 0.9rem;
		background: transparent;
		cursor: pointer;
		transition:
			transform 0.12s ease,
			border-color 0.12s ease;
	}
	.match-fruit img {
		display: block;
		width: 3.7rem;
		height: 3.7rem;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}
	.match-fruit:hover:not(:disabled) {
		transform: translateY(-3px) scale(1.06);
		border-color: var(--sky);
	}
	.match-fruit:disabled {
		cursor: default;
	}
	.match-fruit.leftover {
		animation: leftover-pulse 1.2s ease-in-out infinite;
		border-color: var(--honey);
	}
	.match-empty {
		font-size: 0.88rem;
		font-weight: 700;
		color: var(--ink-soft);
	}
	.group-answer {
		display: block;
		width: 100%;
		margin-top: 0.45rem;
		padding: 0.55rem 0.7rem;
		border-radius: 999px;
		border: 2px solid var(--line);
		background: var(--card);
		color: var(--ink);
		font: inherit;
		font-size: 0.88rem;
		font-weight: 800;
		cursor: pointer;
		transition:
			border-color 0.12s ease,
			background 0.12s ease,
			transform 0.12s ease;
	}
	.group-answer:hover:not(:disabled) {
		border-color: var(--honey);
		transform: translateY(-1px);
	}
	.group-answer.ready {
		border-color: var(--honey);
		background: #fff3d6;
		animation: answer-ready 1.4s ease-in-out infinite;
	}
	.group-answer:disabled {
		cursor: default;
		opacity: 0.85;
	}
	.match-card.solved .group-answer {
		border-color: var(--leaf);
		background: #e4f5df;
		color: #2f6b33;
	}
	.pairs-tray {
		margin-top: 0.9rem;
		padding: 0.55rem 0.8rem 0.65rem;
		border-radius: 1.1rem;
		border: 2px dashed var(--line);
		background: rgba(255, 253, 247, 0.75);
	}
	.pairs-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.45rem;
		min-height: 2.6rem;
	}
	.pair-chip {
		display: inline-flex;
		align-items: center;
		gap: 0.05rem;
		padding: 0.1rem 0.25rem;
		border-radius: 999px;
		background: #fff7ec;
		border: 2px solid #ead9bd;
		animation: pair-pop 0.28s ease;
	}
	.pair-chip img {
		width: 2.1rem;
		height: 2.1rem;
		object-fit: contain;
	}
	.pairs-hint {
		font-size: 0.86rem;
		color: var(--ink-soft);
		font-weight: 600;
	}

	/* B — Balance scale */
	.scale-scene {
		position: relative;
		height: 21rem;
		margin: 0.4rem 0 0;
		border-radius: 1.25rem;
		border: 3px dashed #e7d3b8;
		background:
			radial-gradient(circle at 50% 100%, rgba(228, 87, 79, 0.06), transparent 60%),
			#fff7ec;
		overflow: hidden;
	}
	.scale-beam {
		position: absolute;
		left: 4%;
		right: 4%;
		top: 3.4rem;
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
	.scale-beam.wobble {
		animation: scale-wobble 0.5s ease;
	}
	.scale-pan {
		position: absolute;
		top: 1.05rem;
		width: 44%;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0;
		padding: 0;
		border: 0;
		border-radius: 1.1rem;
		background: transparent;
		cursor: pointer;
		transition: transform 0.12s ease;
	}
	.scale-pan.left {
		left: 2%;
	}
	.scale-pan.right {
		right: 2%;
	}
	.scale-pan:hover:not(:disabled) {
		transform: translateY(-2px);
	}
	.scale-pan:disabled {
		cursor: default;
	}
	.pan-fruits {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: center;
		gap: 0.15rem;
		min-height: 6.4rem;
		width: 100%;
		padding: 0.25rem 0.35rem 0.1rem;
		border-radius: 1rem 1rem 0.2rem 0.2rem;
		background: rgba(255, 253, 247, 0.8);
		border: 2px dashed #e7d3b8;
		border-bottom: 0;
		transition:
			border-color 0.15s ease,
			background 0.15s ease,
			box-shadow 0.15s ease;
	}
	.pan-fruit {
		display: block;
		width: 2.9rem;
		height: 2.9rem;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}
	.pan-tray {
		display: block;
		width: 100%;
		height: 1.05rem;
		border-radius: 0 0 999px 999px;
		background: linear-gradient(180deg, #e7bd82, #c98f4e);
		box-shadow: 0 4px 0 rgba(122, 84, 52, 0.12);
	}
	.scale-pan.solved .pan-fruits {
		border-style: solid;
		border-color: var(--leaf);
		background: #e8f7e3;
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.22);
	}
	.scale-pan.wrong .pan-fruits {
		border-color: var(--coral);
		background: #fdeceb;
		animation: card-shake 0.45s ease;
	}
	.scale-post {
		position: absolute;
		left: 50%;
		bottom: 3.1rem;
		width: 1rem;
		height: 10.6rem;
		transform: translateX(-50%);
		border-radius: 0.5rem 0.5rem 0 0;
		background: linear-gradient(90deg, #d9a566, #b98244 55%, #a8733a);
		box-shadow: inset 2px 0 0 rgba(255, 255, 255, 0.35);
	}
	.scale-base {
		position: absolute;
		left: 50%;
		bottom: 2.4rem;
		width: 9rem;
		height: 1.1rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #c48f52, #a8733a);
		box-shadow: 0 4px 0 rgba(122, 84, 52, 0.16);
	}

	/* C — Three plates */
	.plates-row {
		display: flex;
		justify-content: center;
		align-items: stretch;
		gap: 1rem;
		margin-top: 0.4rem;
		flex-wrap: wrap;
	}
	.plate-card {
		flex: 1 1 10rem;
		max-width: 12rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.35rem;
		padding: 0.35rem;
		border: 3px solid transparent;
		border-radius: 1.4rem;
		background: transparent;
		cursor: pointer;
		transition:
			transform 0.12s ease,
			border-color 0.15s ease,
			box-shadow 0.15s ease;
	}
	.plate-card:hover:not(:disabled) {
		transform: translateY(-3px);
		border-color: var(--sky);
	}
	.plate-card:disabled {
		cursor: default;
	}
	.plate-card.solved {
		border-color: var(--leaf);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.2);
		animation: card-pop 0.4s ease;
	}
	.plate-card.wrong {
		border-color: var(--coral);
		animation: card-shake 0.45s ease;
	}
	.plate {
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1;
		padding: 13%;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 45%, #fffdf7 55%, #efe1cc 100%);
		box-shadow:
			inset 0 0 0 7px rgba(255, 255, 255, 0.7),
			0 6px 14px rgba(122, 84, 52, 0.14);
	}
	.plate-fruits {
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.1rem;
		width: 100%;
		height: 100%;
	}
	.plate-fruits img {
		display: block;
		width: 2.55rem;
		height: 2.55rem;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}
	.plate-label {
		font-size: 0.82rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.05em;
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
	@keyframes leftover-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.1);
		}
	}
	@keyframes answer-ready {
		0%,
		100% {
			box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.18);
		}
		50% {
			box-shadow: 0 0 0 6px rgba(245, 166, 35, 0.34);
		}
	}
	@keyframes pair-pop {
		0% {
			transform: scale(0.4);
			opacity: 0;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}
	@keyframes card-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.03);
		}
		100% {
			transform: scale(1);
		}
	}
	@keyframes card-shake {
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
	@media (max-width: 760px) {
		.proto-tabs {
			grid-template-columns: 1fr;
		}
		.proto-work {
			grid-template-columns: 1fr;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.match-card.solved,
		.match-card.wrong,
		.match-fruit.leftover,
		.group-answer.ready,
		.pair-chip,
		.scale-beam.wobble,
		.scale-pan.wrong .pan-fruits,
		.plate-card.solved,
		.plate-card.wrong {
			animation: none;
		}
		.scale-beam {
			transition: none;
		}
	}
</style>
