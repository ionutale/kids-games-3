<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Feelings faces redesign, round 1.
	 * Three candidate mechanics, switchable by tabs; the pure rules live in
	 * `#lib/feelings-prototype.js`. Never merged to main.
	 */
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { EmotionId } from '#lib/feelings.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import BuilderBunny from '#lib/components/BuilderBunny.svelte';
	import {
		STORY_ROUNDS,
		storyInitial,
		storyAnswer,
		storyNext,
		storyReset,
		type StoryState,
		BUILDER_PARTS,
		BUILDER_ROUNDS,
		faceBuilderInitial,
		selectBuilderEyes,
		selectBuilderMouth,
		faceBuilderNext,
		faceBuilderReset,
		type FaceBuilderState,
		type BuilderPart,
		PAIRS_ROUNDS,
		pairsInitial,
		pairsTap,
		pairsNext,
		pairsReset,
		type PairsState
	} from '#lib/feelings-prototype.js';

	type MechanicKey = 'A' | 'B' | 'C';

	const MECHANICS: {
		key: MechanicKey;
		label: string;
		tagline: string;
		tryThis: string;
	}[] = [
		{
			key: 'A',
			label: 'Story faces',
			tagline: 'Read a tiny story, then choose how Bunny feels.',
			tryThis:
				'Notice the prompt no longer names the feeling — the little scene carries the clue. Try one wrong face first, then the right one and read the "why". Ask: is the story clear enough for a 5-year-old when it is read aloud?'
		},
		{
			key: 'B',
			label: 'Face builder',
			tagline: 'Build the named feeling by choosing eyes and a mouth.',
			tryThis:
				'Pick the happy eyes and the happy mouth; then mix happy eyes with a sad mouth to see the feedback. Ask: does building the face teach recognition, or does it become a guessing puzzle without labels?'
		},
		{
			key: 'C',
			label: 'Feelings pairs',
			tagline: 'Find two face-up bunnies that feel the same way.',
			tryThis:
				'No words, no prompt — just compare faces and match pairs. Board 2 adds a third pair. Ask: does comparing faces feel clearer and more playful than naming them?'
		}
	];

	const variant = page.url.searchParams.get('variant');
	let mechanic = $state<MechanicKey>(variant === 'B' || variant === 'C' ? variant : 'A');

	let story = $state<StoryState>(storyInitial());
	let builder = $state<FaceBuilderState>(faceBuilderInitial());
	let pairs = $state<PairsState>(pairsInitial());

	const active = $derived(MECHANICS.find((item) => item.key === mechanic) ?? MECHANICS[0]);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/feelings', { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);
	const emotionWord = (emotion: EmotionId): string => words(`emotion_${emotion}`);
	const partWord = (part: BuilderPart | null): string => (part ? emotionWord(part) : '—');

	const storyRound = $derived(STORY_ROUNDS[story.roundIndex]);
	const builderTarget = $derived(emotionWord(builder.target));
	const pairsMatchedCount = $derived(pairs.matched.length / 2);
	const pairsTotalPairs = $derived(pairs.cards.length / 2);
	const pairsSelectedWords = $derived(
		pairs.selected
			.map((id) => pairs.cards.find((card) => card.id === id)?.emotion)
			.filter((emotion): emotion is EmotionId => Boolean(emotion))
			.map((emotion) => emotionWord(emotion))
	);
	const pairsWrongWords = $derived(
		pairs.wrong
			.map((id) => pairs.cards.find((card) => card.id === id)?.emotion)
			.filter((emotion): emotion is EmotionId => Boolean(emotion))
			.map((emotion) => emotionWord(emotion))
	);

	function resetActive(): void {
		if (mechanic === 'A') story = storyReset();
		else if (mechanic === 'B') builder = faceBuilderReset();
		else pairs = pairsReset();
	}
</script>

<svelte:head>
	<title>Lumi — Feelings redesign prototype</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.feelings_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 1 · not shipped</span>
	<h1>3 redesign mechanics for Feelings faces</h1>
	<p>
		The current game asks “Who is happy?” and the child matches a word to one of three faces. These
		three mechanics keep the learning goal — recognise how Bunny feels — and the title, but change how
		the child thinks. Play all three, then choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Redesign mechanics">
	{#each MECHANICS as item (item.key)}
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
			{#if story.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Stories finished!</h2>
					<p>
						You named how Bunny felt in all {STORY_ROUNDS.length} situations — with no feeling word in the prompt.
					</p>
					<button class="btn" type="button" onclick={() => (story = storyReset())}>Play again</button>
				</div>
			{:else if storyRound}
				<p class="proto-kicker">Story {story.roundIndex + 1} of {STORY_ROUNDS.length}</p>
				<h2 class="proto-title">How does Bunny feel?</h2>
				<div class="proto-story">{storyRound.scenario}</div>
				<div class="answers">
					{#each storyRound.options as option (option)}
						<button
							class="figure-btn"
							class:glow={story.solved && option === storyRound.answer}
							class:shake={story.lastCorrect === false && option === story.lastAnswer}
							type="button"
							disabled={story.solved}
							onclick={() => (story = storyAnswer(story, option))}
							aria-label={emotionWord(option)}
						>
							<BunnyFace emotion={option} />
						</button>
					{/each}
				</div>
				<p
					class="feedback"
					class:good={story.solved}
					class:retry={story.lastCorrect === false}
				>
					{#if story.solved}
						{storyRound.why}
					{:else if story.lastCorrect === false}
						Try again — which face matches the story?
					{:else}
						Choose the face that matches the story.
					{/if}
				</p>
				{#if story.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={() => (story = storyNext(story))}>
							{story.roundIndex + 1 >= STORY_ROUNDS.length ? 'Finish stories' : 'Next story'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if mechanic === 'B'}
			{#if builder.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Faces finished!</h2>
					<p>You built {BUILDER_ROUNDS.length} bunny faces from eyes and a mouth.</p>
					<button class="btn" type="button" onclick={() => (builder = faceBuilderReset())}>
						Play again
					</button>
				</div>
			{:else}
				<p class="proto-kicker">Face {builder.roundIndex + 1} of {BUILDER_ROUNDS.length}</p>
				<h2 class="proto-title">Make Bunny feel {builderTarget}</h2>
				<div class="builder-layout">
					<div
						class="builder-preview"
						class:solved={builder.solved}
						aria-label="Bunny face preview"
					>
						<BuilderBunny mode="full" eyes={builder.eyes} mouth={builder.mouth} />
					</div>
					<div class="builder-choices">
						<div class="builder-row">
							<span class="builder-label">Eyes</span>
							<div class="builder-parts">
								{#each BUILDER_PARTS as part, index (part)}
									<button
										class="builder-part"
										class:selected={builder.eyes === part}
										class:glow={builder.solved && builder.eyes === part}
										type="button"
										disabled={builder.solved}
										onclick={() => (builder = selectBuilderEyes(builder, part))}
										aria-label={`Eyes option ${index + 1}`}
										aria-pressed={builder.eyes === part}
									>
										<BuilderBunny mode="eyes" part={part} />
									</button>
								{/each}
							</div>
						</div>
						<div class="builder-row">
							<span class="builder-label">Mouth</span>
							<div class="builder-parts">
								{#each BUILDER_PARTS as part, index (part)}
									<button
										class="builder-part"
										class:selected={builder.mouth === part}
										class:glow={builder.solved && builder.mouth === part}
										type="button"
										disabled={builder.solved}
										onclick={() => (builder = selectBuilderMouth(builder, part))}
										aria-label={`Mouth option ${index + 1}`}
										aria-pressed={builder.mouth === part}
									>
										<BuilderBunny mode="mouth" part={part} />
									</button>
								{/each}
							</div>
						</div>
					</div>
				</div>
				<p
					class="feedback"
					class:good={builder.solved}
					class:retry={builder.lastAttempt === 'wrong'}
				>
					{#if builder.solved}
						Yes — that's a {builderTarget} bunny!
					{:else if builder.lastAttempt === 'wrong'}
						Not quite yet — change the eyes or the mouth.
					{:else if builder.lastAttempt === 'incomplete'}
						Now pick the {builder.eyes ? 'mouth' : 'eyes'}.
					{:else}
						Choose eyes and a mouth to build the feeling.
					{/if}
				</p>
				{#if builder.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={() => (builder = faceBuilderNext(builder))}>
							{builder.roundIndex + 1 >= BUILDER_ROUNDS.length ? 'Finish faces' : 'Next face'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if pairs.finished}
			<div class="proto-done">
				<span class="proto-done-mark" aria-hidden="true">✓</span>
				<h2>Pairs finished!</h2>
				<p>You matched every pair of bunnies across both boards — no feeling words needed.</p>
				<button class="btn" type="button" onclick={() => (pairs = pairsReset())}>Play again</button>
			</div>
		{:else}
			<p class="proto-kicker">Board {pairs.roundIndex + 1} of {PAIRS_ROUNDS.length}</p>
			<h2 class="proto-title">Find two bunnies that feel the same</h2>
			<div class="pairs-grid" class:three={pairs.cards.length > 4}>
				{#each pairs.cards as card (card.id)}
					{@const isMatched = pairs.matched.includes(card.id)}
					{@const isSelected = pairs.selected.includes(card.id)}
					{@const isWrong = pairs.wrong.includes(card.id)}
					<button
						class="pair-card"
						class:matched={isMatched}
						class:selected={isSelected}
						class:shake={isWrong}
						type="button"
						disabled={isMatched}
						onclick={() => (pairs = pairsTap(pairs, card.id))}
						aria-label={isMatched ? 'Matched bunny' : 'Bunny face card'}
						aria-pressed={isSelected}
					>
						<BunnyFace emotion={card.emotion} />
						{#if isMatched}
							<span class="pair-check" aria-hidden="true">✓</span>
						{/if}
					</button>
				{/each}
			</div>
			<p class="feedback" class:good={pairs.solved} class:retry={pairs.wrong.length > 0}>
				{#if pairs.solved}
					All pairs matched!
				{:else if pairs.wrong.length > 0}
					Those bunnies feel different — try again.
				{:else}
					Tap two bunnies that feel the same.
				{/if}
			</p>
			{#if pairs.solved}
				<div class="proto-actions">
					<button class="btn" type="button" onclick={() => (pairs = pairsNext(pairs))}>
						{pairs.roundIndex + 1 >= PAIRS_ROUNDS.length ? 'Finish pairs' : 'Next board'}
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
				<div>
					<dt>Round</dt>
					<dd>{story.finished ? 'done' : `${story.roundIndex + 1} of ${STORY_ROUNDS.length}`}</dd>
				</div>
				<div>
					<dt>Scenario</dt>
					<dd>{story.finished || !storyRound ? '—' : storyRound.scenario}</dd>
				</div>
				<div>
					<dt>Correct feeling</dt>
					<dd>{story.finished || !storyRound ? '—' : emotionWord(storyRound.answer)}</dd>
				</div>
				<div>
					<dt>Last tap</dt>
					<dd>
						{story.lastAnswer
							? `${emotionWord(story.lastAnswer)} (${story.lastCorrect ? 'right' : 'wrong'})`
							: '—'}
					</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{story.finished
							? 'finished'
							: story.solved
								? 'solved'
								: story.lastCorrect === false
									? 'try again'
									: 'playing'}
					</dd>
				</div>
				<div>
					<dt>Score</dt>
					<dd>{story.score} / {STORY_ROUNDS.length}</dd>
				</div>
			</dl>
		{:else if mechanic === 'B'}
			<dl class="proto-state">
				<div>
					<dt>Round</dt>
					<dd>
						{builder.finished ? 'done' : `${builder.roundIndex + 1} of ${BUILDER_ROUNDS.length}`}
					</dd>
				</div>
				<div>
					<dt>Target</dt>
					<dd>{builderTarget}</dd>
				</div>
				<div>
					<dt>Eyes</dt>
					<dd>{partWord(builder.eyes)}</dd>
				</div>
				<div>
					<dt>Mouth</dt>
					<dd>{partWord(builder.mouth)}</dd>
				</div>
				<div>
					<dt>Last attempt</dt>
					<dd>{builder.lastAttempt}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{builder.finished
							? 'finished'
							: builder.solved
								? 'solved'
								: builder.lastAttempt === 'wrong'
									? 'try again'
									: builder.lastAttempt === 'incomplete'
										? 'choose the other part'
										: 'playing'}
					</dd>
				</div>
				<div>
					<dt>Score</dt>
					<dd>{builder.score} / {BUILDER_ROUNDS.length}</dd>
				</div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div>
					<dt>Board</dt>
					<dd>{pairs.finished ? 'done' : `${pairs.roundIndex + 1} of ${PAIRS_ROUNDS.length}`}</dd>
				</div>
				<div>
					<dt>Cards</dt>
					<dd>{pairs.cards.length} ({pairsTotalPairs} pairs)</dd>
				</div>
				<div>
					<dt>Matched</dt>
					<dd>{pairsMatchedCount} / {pairsTotalPairs}</dd>
				</div>
				<div>
					<dt>Selected</dt>
					<dd>{pairsSelectedWords.length ? pairsSelectedWords.join(', ') : '—'}</dd>
				</div>
				<div>
					<dt>Last mismatch</dt>
					<dd>{pairsWrongWords.length ? pairsWrongWords.join(' + ') : '—'}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{pairs.finished
							? 'finished'
							: pairs.solved
								? 'solved'
								: pairs.wrong.length
									? 'try again'
									: 'playing'}
					</dd>
				</div>
				<div>
					<dt>Score</dt>
					<dd>{pairs.score} / {PAIRS_ROUNDS.length}</dd>
				</div>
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
		max-width: 52rem;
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
		min-height: 24rem;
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
		margin: 0.15rem 0 0.75rem;
		font-size: 1.65rem;
		line-height: 1.15;
	}
	.proto-story {
		margin: 0 0 0.5rem;
		padding: 1rem 1.15rem;
		border-radius: 1.2rem;
		border: 2px solid var(--line);
		background: #fff7ec;
		font-size: 1.3rem;
		font-weight: 700;
		line-height: 1.35;
	}
	.proto-actions {
		margin-top: 0.9rem;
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
	.builder-layout {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 1.25rem;
		margin-top: 0.4rem;
	}
	.builder-preview {
		width: 11rem;
		height: 11rem;
		padding: 0.5rem;
		border-radius: 1.4rem;
		border: 3px solid var(--line);
		background: #fff7ec;
		display: grid;
		place-items: center;
	}
	.builder-preview.solved {
		border-color: var(--leaf);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.24);
	}
	.builder-choices {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}
	.builder-row {
		display: flex;
		align-items: center;
		gap: 0.55rem;
	}
	.builder-label {
		width: 3.2rem;
		font-size: 0.78rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--ink-soft);
	}
	.builder-parts {
		display: flex;
		gap: 0.45rem;
	}
	.builder-part {
		width: 4.2rem;
		height: 4.2rem;
		padding: 0.35rem;
		border-radius: 1rem;
		border: 2px solid var(--line);
		background: var(--card);
		cursor: pointer;
		box-shadow: 0 3px 0 rgba(122, 84, 52, 0.08);
	}
	.builder-part:hover:not(:disabled) {
		border-color: var(--sky);
	}
	.builder-part.selected {
		border-color: var(--sky);
		background: #eaf4fd;
	}
	.builder-part.glow {
		border-color: var(--leaf);
		box-shadow: 0 0 0 4px rgba(93, 168, 95, 0.28);
	}
	.pairs-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
		max-width: 25rem;
		margin: 0.4rem auto 0;
	}
	.pairs-grid.three {
		grid-template-columns: repeat(3, minmax(0, 1fr));
		max-width: 34rem;
	}
	.pair-card {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 7.5rem;
		padding: 0.5rem;
		border-radius: 1.3rem;
		border: 3px solid var(--line);
		background: var(--card);
		cursor: pointer;
		box-shadow: var(--shadow);
	}
	.pair-card :global(svg) {
		display: block;
		width: 5.4rem;
		height: 5.4rem;
	}
	.pair-card:hover:not(:disabled) {
		border-color: var(--sky);
	}
	.pair-card.selected {
		border-color: var(--sky);
		background: #eaf4fd;
		transform: translateY(-2px);
	}
	.pair-card.matched {
		border-color: var(--leaf);
		background: rgba(93, 168, 95, 0.14);
	}
	.pair-card.matched :global(svg) {
		opacity: 0.78;
	}
	.pair-card.shake {
		border-color: var(--coral);
		animation: proto-shake 0.4s ease;
	}
	.pair-check {
		position: absolute;
		top: 0.4rem;
		right: 0.5rem;
		display: inline-grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 999px;
		background: var(--leaf);
		color: white;
		font-size: 0.85rem;
		font-weight: 800;
	}
	@keyframes proto-shake {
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
	@media (max-width: 760px) {
		.proto-tabs {
			grid-template-columns: 1fr;
		}
		.proto-work {
			grid-template-columns: 1fr;
		}
		.builder-row {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.3rem;
		}
		.builder-label {
			width: auto;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.pair-card.shake {
			animation: none;
		}
	}
</style>
