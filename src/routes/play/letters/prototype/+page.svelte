<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — First letters redesign, round 1.
	 * Three candidate mechanics, switchable by tabs; pure rules live in
	 * `#lib/letters-prototype.js`. Never merged.
	 */
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { WordLocale } from '#lib/letters.js';
	import type { FruitId } from '#lib/count-fruit.js';
	import {
		SORT_ROUNDS,
		STAMP_ROUNDS,
		HUNT_ROUNDS,
		initialOf,
		wordOf,
		splitWord,
		sortBaskets,
		sortInitial,
		sortRound,
		sortComplete,
		sortSelect,
		sortToBasket,
		sortPlacedIn,
		sortNext,
		sortReset,
		type SortState,
		stampOptions,
		stampInitial,
		stampPick,
		stampNext,
		stampReset,
		type StampState,
		huntBoard,
		huntInitial,
		huntPick,
		huntNext,
		huntReset,
		type HuntState,
		PROTOTYPE_MECHANICS,
		isPrototypeMechanicKey,
		type PrototypeMechanicKey
	} from '#lib/letters-prototype.js';

	const variant = page.url.searchParams.get('variant');
	let mechanic = $state<PrototypeMechanicKey>(
		isPrototypeMechanicKey(variant) ? variant : 'A'
	);

	let sort = $state<SortState>(sortInitial());
	let stamp = $state<StampState>(stampInitial());
	let hunt = $state<HuntState>(huntInitial());

	const active = $derived(
		PROTOTYPE_MECHANICS.find((item) => item.key === mechanic) ?? PROTOTYPE_MECHANICS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const wl = $derived(locale as WordLocale);
	const backHref = $derived(localizeHref('/play/letters', { locale }));

	// A — sort
	const sortRoundFruits = $derived(sortRound(sort));
	const sortRoundDone = $derived(sortComplete(sort));
	const sortBasketLetters = $derived(
		sortRoundFruits ? sortBaskets(wl, sortRoundFruits) : []
	);
	const sortCrateFruits = $derived(
		sortRoundFruits ? sortRoundFruits.filter((fruit) => !sort.placed.includes(fruit)) : []
	);
	const sortTitle = $derived.by(() => {
		if (sort.finished || !sortRoundFruits) return '';
		if (sort.selectedFruit) return m.letters_prompt({ word: wordOf(wl, sort.selectedFruit) });
		return 'Sort the fruit by first letter';
	});
	const sortSub = $derived.by(() => {
		if (sort.finished) return '';
		if (sort.selectedFruit) return `Tap the basket with the first letter of ${wordOf(wl, sort.selectedFruit)}.`;
		if (sortRoundDone) return 'All sorted! Every fruit is in its letter basket.';
		return 'Tap a fruit, then tap the basket with its first letter.';
	});
	const sortFeedback = $derived.by(() => {
		if (sort.finished || !sortRoundFruits) return '';
		if (sort.wrongKey !== null) {
			const fruit = sort.selectedFruit;
			return fruit
				? `Not quite — try another basket for ${wordOf(wl, fruit)}.`
				: 'Not quite — try another basket.';
		}
		if (sortRoundDone) return 'Yes — every fruit is sorted!';
		return '';
	});

	// B — stamps
	const stampTarget = $derived(STAMP_ROUNDS[stamp.roundIndex]);
	const stampOptionList = $derived(stampTarget ? stampOptions(wl, stampTarget) : []);
	const stampSplit = $derived(stampTarget ? splitWord(wl, stampTarget) : null);
	const stampFeedback = $derived.by(() => {
		if (stamp.finished || !stampTarget) return '';
		if (stamp.solved) {
			return `Yes — ${wordOf(wl, stampTarget)} starts with ${initialOf(wl, stampTarget)}!`;
		}
		if (stamp.wrongKey !== null) return 'Not quite — try another letter stamp.';
		return '';
	});

	// C — hunt
	const huntRoundData = $derived(huntBoard(wl, hunt.roundIndex));
	const huntFruit = $derived(huntRoundData?.fruit ?? null);
	const huntCorrect = $derived(huntFruit ? initialOf(wl, huntFruit) : '');
	const huntTitle = $derived(
		huntFruit ? m.letters_prompt({ word: wordOf(wl, huntFruit) }) : ''
	);
	const huntFeedback = $derived.by(() => {
		if (hunt.finished || !huntFruit) return '';
		if (hunt.solved) return `Yes — ${wordOf(wl, huntFruit)} starts with ${huntCorrect}!`;
		if (hunt.wrongLetter !== null) return 'Not quite — look for the letter that starts the word.';
		return '';
	});

	function fruitSrc(fruit: FruitId): string {
		return `/stickers/fruits/${fruit}.webp`;
	}

	function resetActive(): void {
		if (mechanic === 'A') sort = sortReset();
		else if (mechanic === 'B') stamp = stampReset();
		else hunt = huntReset();
	}
</script>

<svelte:head>
	<title>Lumi — First letters redesign prototype</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.letters_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 1 · not shipped</span>
	<h1>3 redesign mechanics for First letters</h1>
	<p>
		The current game shows a fruit and its printed word (“Apple starts with…?”) and the child
		taps one of three letters. These three mechanics keep the learning goal — find the first
		letter of the fruit word — and the title, but change how the child finds and shows that
		letter. Play all three, then choose one.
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
			{#if sort.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>All fruit sorted!</h2>
					<p>You sorted every fruit into its first-letter basket across all {SORT_ROUNDS.length} rounds.</p>
					<button class="btn" type="button" onclick={() => (sort = sortReset())}>
						Play again
					</button>
				</div>
			{:else if sortRoundFruits}
				<p class="proto-kicker">Round {sort.roundIndex + 1} of {SORT_ROUNDS.length}</p>
				<h2 class="proto-title">{sortTitle}</h2>
				<p class="proto-sub">{sortSub}</p>

				<div class="sort-layout">
					<div class="sort-crate" class:done={sortRoundDone}>
						<span class="zone-label">Fruit crate</span>
						<div class="sort-fruits">
							{#each sortCrateFruits as fruit (fruit)}
								<button
									class="sort-fruit"
									class:selected={sort.selectedFruit === fruit}
									type="button"
									disabled={sortRoundDone}
									onclick={() => (sort = sortSelect(sort, fruit))}
									aria-label={`Pick ${wordOf(wl, fruit)}`}
									aria-pressed={sort.selectedFruit === fruit}
								>
									<img src={fruitSrc(fruit)} alt="" aria-hidden="true" draggable="false" />
									<span class="fruit-word">{wordOf(wl, fruit)}</span>
								</button>
							{/each}
							{#if sortCrateFruits.length === 0}
								<span class="crate-empty">Crate is empty — all sorted!</span>
							{/if}
						</div>
					</div>

					<div class="sort-baskets">
						{#each sortBasketLetters as letter (letter)}
							{@const contents = sortPlacedIn(wl, sortRoundFruits, sort.placed, letter)}
							<button
								class="letter-basket"
								class:ready={sort.selectedFruit !== null && !sortRoundDone}
								class:wrong={sort.wrongKey?.startsWith(`${letter}:`) ?? false}
								class:filled={contents.length > 0}
								type="button"
								disabled={sort.selectedFruit === null || sortRoundDone}
								onclick={() => (sort = sortToBasket(sort, wl, letter))}
								aria-label={`${letter} basket`}
							>
								<span class="basket-letter">{letter}</span>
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
				</div>

				<p class="feedback" class:good={sortRoundDone} class:retry={sort.wrongKey !== null}>
					{sortFeedback}
				</p>
				{#if sortRoundDone}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={() => (sort = sortNext(sort))}>
							{sort.roundIndex + 1 >= SORT_ROUNDS.length ? 'Finish sorting' : 'Next fruit'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if mechanic === 'B'}
			{#if stamp.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Words complete!</h2>
					<p>You stamped every missing first letter across all {STAMP_ROUNDS.length} words.</p>
					<button class="btn" type="button" onclick={() => (stamp = stampReset())}>
						Play again
					</button>
				</div>
			{:else if stampTarget && stampSplit}
				<p class="proto-kicker">Word {stamp.roundIndex + 1} of {STAMP_ROUNDS.length}</p>
				<h2 class="proto-title">Which letter is missing?</h2>
				<p class="proto-sub">
					Tap the letter stamp that completes the word {wordOf(wl, stampTarget)}.
				</p>

				<div class="word-card" class:solved={stamp.solved}>
					<img
						class="word-fruit"
						src={fruitSrc(stampTarget)}
						alt=""
						aria-hidden="true"
						draggable="false"
					/>
					<p class="word-line" aria-label={wordOf(wl, stampTarget)}>
						<span class="word-part">{stampSplit.before}</span>
						<span
							class="cloze-blank"
							class:stamped={stamp.solved}
							class:shake={stamp.wrongKey !== null}
						>
							{#if stamp.solved}{initialOf(wl, stampTarget)}{/if}
						</span>
						<span class="word-part">{stampSplit.after}</span>
					</p>
				</div>

				<div class="stamp-row" role="group" aria-label="Letter stamps">
					{#each stampOptionList as option (option.key)}
						<button
							class="letter-stamp"
							class:glow={stamp.solved && option.key === initialOf(wl, stampTarget)}
							class:shake={stamp.wrongKey === option.key}
							type="button"
							disabled={stamp.solved}
							onclick={() => (stamp = stampPick(stamp, wl, option))}
							aria-label={`Letter stamp ${option.show}`}
						>
							{option.show}
						</button>
					{/each}
				</div>

				<p class="feedback" class:good={stamp.solved} class:retry={stamp.wrongKey !== null}>
					{stampFeedback}
				</p>
				{#if stamp.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={() => (stamp = stampNext(stamp))}>
							{stamp.roundIndex + 1 >= STAMP_ROUNDS.length ? 'Finish words' : 'Next word'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if hunt.finished}
			<div class="proto-done">
				<span class="proto-done-mark" aria-hidden="true">✓</span>
				<h2>You found every letter!</h2>
				<p>You spotted every first letter hiding in the picnic scene across all {HUNT_ROUNDS.length} rounds.</p>
				<button class="btn" type="button" onclick={() => (hunt = huntReset())}>
					Play again
				</button>
			</div>
		{:else if huntFruit && huntRoundData}
			<p class="proto-kicker">Round {hunt.roundIndex + 1} of {HUNT_ROUNDS.length}</p>
			<h2 class="proto-title">{huntTitle}</h2>
			<p class="proto-sub">Find that letter sticker hiding in the picnic scene.</p>

			<div class="hunt-cue">
				<img src={fruitSrc(huntFruit)} alt="" aria-hidden="true" draggable="false" />
				<span>{wordOf(wl, huntFruit)}</span>
			</div>
			<div class="hunt-scene" class:found={hunt.solved}>
				{#each huntRoundData.cells as cell (cell.letter)}
					<button
						class="hunt-letter"
						class:correct={hunt.solved && cell.letter === huntCorrect}
						class:wrong={!hunt.solved && hunt.wrongLetter === cell.letter}
						class:dim={hunt.solved && cell.letter !== huntCorrect}
						style={`left: ${cell.x}%; top: ${cell.y}%; --tilt: ${cell.tilt}deg;`}
						type="button"
						disabled={hunt.solved}
						onclick={() => (hunt = huntPick(hunt, wl, cell.letter))}
						aria-label={`Letter ${cell.letter}`}
					>
						{cell.letter}
					</button>
				{/each}
			</div>

			<p class="feedback" class:good={hunt.solved} class:retry={hunt.wrongLetter !== null}>
				{huntFeedback}
			</p>
			{#if hunt.solved}
				<div class="proto-actions">
					<button class="btn" type="button" onclick={() => (hunt = huntNext(hunt))}>
						{hunt.roundIndex + 1 >= HUNT_ROUNDS.length ? 'Finish letters' : 'Next fruit'}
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
				<div><dt>Round</dt><dd>{sort.finished ? 'done' : `${sort.roundIndex + 1} of ${SORT_ROUNDS.length}`}</dd></div>
				<div><dt>Fruits</dt><dd>{sortRoundFruits ? sortRoundFruits.join(', ') : '—'}</dd></div>
				<div><dt>Selected</dt><dd>{sort.selectedFruit ?? '—'}</dd></div>
				<div><dt>Placed</dt><dd>{sort.placed.length ? sort.placed.join(', ') : '—'}</dd></div>
				<div><dt>Baskets</dt><dd>{sortBasketLetters.join(', ') || '—'}</dd></div>
				<div><dt>Wrong basket</dt><dd>{sort.wrongKey ? sort.wrongKey.split(':')[0] : '—'}</dd></div>
				<div><dt>Result</dt><dd>{sort.finished ? 'finished' : sortRoundDone ? 'sorted' : sort.wrongKey !== null ? 'try again' : sort.selectedFruit ? 'pick a basket' : 'pick a fruit'}</dd></div>
			</dl>
		{:else if mechanic === 'B'}
			<dl class="proto-state">
				<div><dt>Round</dt><dd>{stamp.finished ? 'done' : `${stamp.roundIndex + 1} of ${STAMP_ROUNDS.length}`}</dd></div>
				<div><dt>Fruit</dt><dd>{stampTarget ?? '—'}</dd></div>
				<div><dt>Word</dt><dd>{stampTarget ? wordOf(wl, stampTarget) : '—'}</dd></div>
				<div><dt>Missing letter</dt><dd>{stampTarget ? initialOf(wl, stampTarget) : '—'}</dd></div>
				<div><dt>Stamps</dt><dd>{stampOptionList.map((option) => option.show).join(', ') || '—'}</dd></div>
				<div><dt>Wrong stamp</dt><dd>{stamp.wrongKey ?? '—'}</dd></div>
				<div><dt>Result</dt><dd>{stamp.finished ? 'finished' : stamp.solved ? 'solved' : stamp.wrongKey !== null ? 'try again' : 'playing'}</dd></div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div><dt>Round</dt><dd>{hunt.finished ? 'done' : `${hunt.roundIndex + 1} of ${HUNT_ROUNDS.length}`}</dd></div>
				<div><dt>Prompt</dt><dd>{hunt.finished || !huntFruit ? '—' : huntTitle}</dd></div>
				<div><dt>Fruit</dt><dd>{huntFruit ?? '—'}</dd></div>
				<div><dt>Correct letter</dt><dd>{huntCorrect || '—'}</dd></div>
				<div><dt>Board letters</dt><dd>{huntRoundData ? huntRoundData.cells.map((cell) => cell.letter).join(' ') : '—'}</dd></div>
				<div><dt>Wrong tap</dt><dd>{hunt.wrongLetter ?? '—'}</dd></div>
				<div><dt>Result</dt><dd>{hunt.finished ? 'finished' : hunt.solved ? 'solved' : hunt.wrongLetter !== null ? 'try again' : 'playing'}</dd></div>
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

	/* A — Letter baskets */
	.sort-layout {
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
		margin-top: 0.4rem;
	}
	.sort-crate {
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
	.sort-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: flex-start;
		gap: 0.7rem;
		min-height: 6.2rem;
	}
	.sort-fruit {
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
	.sort-fruit img {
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
	.sort-fruit:hover:not(:disabled) {
		transform: translateY(-3px);
		border-color: var(--sky);
	}
	.sort-fruit.selected {
		border-color: var(--sky);
		background: #eaf4fd;
		box-shadow: 0 0 0 4px rgba(90, 169, 230, 0.22);
		transform: translateY(-4px) scale(1.03);
	}
	.sort-fruit:disabled {
		cursor: default;
	}
	.crate-empty {
		align-self: center;
		font-size: 0.92rem;
		font-weight: 700;
		color: var(--ink-soft);
		padding: 0.6rem;
	}
	.sort-baskets {
		display: flex;
		justify-content: center;
		gap: 0.8rem;
		flex-wrap: wrap;
	}
	.letter-basket {
		flex: 1 1 9rem;
		max-width: 13rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		padding: 0.35rem 0.45rem 0.45rem;
		border: 3px solid transparent;
		border-radius: 1.2rem;
		background: transparent;
		cursor: pointer;
		transition:
			transform 0.12s ease,
			border-color 0.12s ease,
			box-shadow 0.12s ease;
	}
	.letter-basket:disabled {
		cursor: default;
		opacity: 0.72;
	}
	.letter-basket.ready {
		opacity: 1;
	}
	.letter-basket.ready:hover {
		transform: translateY(-3px);
		border-color: var(--sky);
		background: #f4faff;
	}
	.letter-basket.wrong {
		border-color: var(--coral);
		background: #fdeceb;
		animation: basket-shake 0.45s ease;
	}
	.letter-basket.filled:not(.wrong) {
		border-color: rgba(93, 168, 95, 0.4);
	}
	.basket-letter {
		display: grid;
		place-items: center;
		width: 3.5rem;
		height: 3.5rem;
		border-radius: 1rem;
		border: 3px solid #fffdf7;
		background: var(--honey);
		color: #4a342e;
		font-size: 2rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			0 0 0 2px #e3b36a,
			0 4px 0 rgba(122, 84, 52, 0.18);
	}
	.basket-body {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-height: 4.8rem;
		padding: 0.35rem 0.4rem;
		border-radius: 0.7rem 0.7rem 1.2rem 1.2rem;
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
		animation: fruit-drop 0.32s cubic-bezier(0.34, 1.5, 0.64, 1);
	}
	.basket-empty {
		font-size: 0.8rem;
		font-weight: 700;
		color: rgba(90, 58, 31, 0.6);
	}

	/* B — Missing-letter stamps */
	.word-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.4rem;
		margin: 0.4rem auto 0;
		max-width: 26rem;
		padding: 1.1rem 1rem 1rem;
		border-radius: 1.3rem;
		border: 3px dashed #e7d3b8;
		background: #fff7ec;
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.word-card.solved {
		border-style: solid;
		border-color: var(--leaf);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.18);
	}
	.word-fruit {
		display: block;
		width: 5.2rem;
		height: 5.2rem;
		object-fit: contain;
	}
	.word-line {
		display: flex;
		align-items: center;
		justify-content: center;
		margin: 0;
		font-size: 2.5rem;
		font-weight: 800;
		letter-spacing: 0.02em;
		color: var(--ink);
		line-height: 1.1;
	}
	.word-part {
		white-space: pre;
	}
	.cloze-blank {
		display: inline-grid;
		place-items: center;
		min-width: 2.2rem;
		height: 2.9rem;
		margin: 0 0.15rem;
		border-radius: 0.6rem;
		border: 3px dashed var(--sky);
		background: rgba(255, 253, 247, 0.85);
		color: var(--sky);
		font-size: 2.2rem;
		line-height: 1;
	}
	.cloze-blank.shake {
		border-color: var(--coral);
		background: #fdeceb;
		animation: basket-shake 0.45s ease;
	}
	.cloze-blank.stamped {
		border-style: solid;
		border-color: var(--leaf);
		background: #e4f5df;
		color: #2f6b33;
		animation: stamp-pop 0.32s cubic-bezier(0.34, 1.5, 0.64, 1);
	}
	.stamp-row {
		display: flex;
		justify-content: center;
		gap: 1rem;
		margin-top: 1rem;
		flex-wrap: wrap;
	}
	.letter-stamp {
		position: relative;
		width: 5.2rem;
		height: 5.2rem;
		border-radius: 1.2rem;
		border: 4px dashed var(--sky);
		background: #fffdf7;
		color: var(--ink);
		font: inherit;
		font-size: 2.5rem;
		font-weight: 800;
		cursor: pointer;
		box-shadow:
			0 5px 0 rgba(90, 169, 230, 0.28),
			0 10px 16px rgba(122, 84, 52, 0.1);
		transform: rotate(-2deg);
		transition:
			transform 0.12s ease,
			box-shadow 0.12s ease;
	}
	.letter-stamp:nth-child(2n) {
		transform: rotate(2deg);
		border-color: var(--honey);
		box-shadow:
			0 5px 0 rgba(245, 166, 35, 0.3),
			0 10px 16px rgba(122, 84, 52, 0.1);
	}
	.letter-stamp:nth-child(3n) {
		border-color: var(--lilac);
		box-shadow:
			0 5px 0 rgba(155, 126, 217, 0.3),
			0 10px 16px rgba(122, 84, 52, 0.1);
	}
	.letter-stamp:hover:not(:disabled) {
		transform: translateY(-3px) rotate(0deg);
	}
	.letter-stamp:disabled {
		cursor: default;
	}
	.letter-stamp.glow {
		border-style: solid;
		border-color: var(--leaf);
		background: #e4f5df;
		color: #2f6b33;
		box-shadow:
			0 0 0 4px rgba(93, 168, 95, 0.24),
			0 5px 0 rgba(93, 168, 95, 0.35);
		animation: stamp-pop 0.35s ease;
	}
	.letter-stamp.shake {
		border-color: var(--coral);
		background: #fdeceb;
		animation: basket-shake 0.45s ease;
	}

	/* C — Letter hunt */
	.hunt-cue {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		margin: 0 0 0.6rem;
		padding: 0.3rem 0.85rem 0.3rem 0.45rem;
		border-radius: 999px;
		border: 2px solid var(--line);
		background: #fff7ec;
		font-size: 1rem;
		font-weight: 800;
		color: var(--ink);
	}
	.hunt-cue img {
		display: block;
		width: 2.5rem;
		height: 2.5rem;
		object-fit: contain;
	}
	.hunt-scene {
		position: relative;
		height: 18.5rem;
		margin-top: 0.2rem;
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
	.hunt-scene.found {
		border-color: var(--leaf);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.18);
	}
	.hunt-letter {
		position: absolute;
		display: grid;
		place-items: center;
		width: 3.5rem;
		height: 3.5rem;
		border-radius: 1rem;
		border: 3px solid #fffdf7;
		background: var(--card);
		color: var(--ink);
		font: inherit;
		font-size: 1.8rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		box-shadow:
			0 0 0 2px #ead9bd,
			0 5px 0 rgba(122, 84, 52, 0.16),
			0 8px 14px rgba(122, 84, 52, 0.1);
		transform: translate(-50%, -50%) rotate(var(--tilt, 0deg));
		transition:
			opacity 0.2s ease,
			filter 0.2s ease;
	}
	.hunt-letter:hover:not(:disabled) {
		z-index: 2;
		box-shadow:
			0 0 0 3px var(--sky),
			0 5px 0 rgba(90, 169, 230, 0.3);
	}
	.hunt-letter:disabled {
		cursor: default;
	}
	.hunt-letter.correct {
		border-color: var(--leaf);
		background: #e4f5df;
		color: #2f6b33;
		box-shadow:
			0 0 0 4px rgba(93, 168, 95, 0.32),
			0 5px 0 rgba(93, 168, 95, 0.4);
		z-index: 3;
		animation: hunt-found 0.42s cubic-bezier(0.34, 1.5, 0.64, 1);
	}
	.hunt-letter.wrong {
		border-color: var(--coral);
		background: #fdeceb;
		animation: basket-shake 0.45s ease;
	}
	.hunt-letter.dim {
		opacity: 0.38;
		filter: saturate(0.6);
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
	@keyframes fruit-drop {
		0% {
			transform: translateY(-0.8rem) scale(0.4);
			opacity: 0;
		}
		100% {
			transform: translateY(0) scale(1);
			opacity: 1;
		}
	}
	@keyframes stamp-pop {
		0% {
			transform: scale(0.4);
			opacity: 0;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}
	@keyframes hunt-found {
		0% {
			transform: translate(-50%, -50%) rotate(var(--tilt, 0deg)) scale(1);
		}
		50% {
			transform: translate(-50%, -50%) rotate(0deg) scale(1.22);
		}
		100% {
			transform: translate(-50%, -50%) rotate(0deg) scale(1.08);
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
		.letter-basket.wrong,
		.basket-fruits img,
		.cloze-blank.stamped,
		.cloze-blank.shake,
		.letter-stamp.glow,
		.letter-stamp.shake,
		.hunt-letter.correct,
		.hunt-letter.wrong {
			animation: none;
		}
	}
</style>
