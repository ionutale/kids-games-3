<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Feelings faces redesign, round 2.
	 * Chosen mechanic: B — Face builder. Three interaction + sticker/UI
	 * iterations, switchable by tabs; pure rules live in
	 * `#lib/feelings-prototype.js`. Never merged to main.
	 */
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { EmotionId } from '#lib/feelings.js';
	import FaceBoard from '#lib/components/FaceBoard.svelte';
	import StickerTray from '#lib/components/StickerTray.svelte';
	import {
		BUILDER_ROUNDS,
		builderInitial,
		builderSelect,
		builderCycle,
		builderNext,
		builderReset,
		PROTOTYPE_ITERATIONS,
		isPrototypeIterationKey,
		type BuilderPart,
		type BuilderState,
		type PrototypeIterationKey
	} from '#lib/feelings-prototype.js';

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(
		isPrototypeIterationKey(variant) ? variant : 'A'
	);

	let tray = $state<BuilderState>(builderInitial());
	let tap = $state<BuilderState>(builderInitial());
	let album = $state<BuilderState>(builderInitial());

	const active = $derived(
		PROTOTYPE_ITERATIONS.find((item) => item.key === iteration) ?? PROTOTYPE_ITERATIONS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/feelings', { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);
	const emotionWord = (emotion: EmotionId): string => words(`emotion_${emotion}`);
	const partWord = (part: BuilderPart | null): string => (part ? emotionWord(part) : '—');
	const withArticle = (word: string): string => `${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`;

	function resultLabel(state: BuilderState): string {
		if (state.finished) return 'finished';
		if (state.solved) return 'solved';
		if (state.lastAttempt === 'wrong') return 'try again';
		if (state.lastAttempt === 'incomplete') return 'choose the other part';
		return 'playing';
	}

	function resetActive(): void {
		if (iteration === 'A') tray = builderReset();
		else if (iteration === 'B') tap = builderReset();
		else album = builderReset();
	}
</script>

<svelte:head>
	<title>Lumi — Feelings redesign round 2 (Face builder)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.feelings_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 2 · not shipped</span>
	<h1>3 interaction + sticker rounds for Face builder</h1>
	<p>
		Chosen mechanic: build the named feeling from eyes + mouth stickers, using the locked
		<strong>Realistic 3D film</strong> sticker style. All three iterations share the same
		learning goal and rules — make Bunny feel <em>happy</em>, <em>sad</em> or <em>angry</em> —
		and differ in how the child picks the parts and how the stickers and UI are staged. Play
		all three, then choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Face builder iterations">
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
			{#if tray.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Faces finished!</h2>
					<p>You built all {BUILDER_ROUNDS.length} bunny faces from eyes and mouth stickers.</p>
					<div class="done-faces">
						{#each BUILDER_ROUNDS as round (round.target)}
							<figure>
								<FaceBoard eyes={round.target} mouth={round.target} />
								<figcaption>{emotionWord(round.target)}</figcaption>
							</figure>
						{/each}
					</div>
					<button class="btn" type="button" onclick={() => (tray = builderReset())}>
						Play again
					</button>
				</div>
			{:else}
				<div class="face-head">
					<div>
						<p class="proto-kicker">Face {tray.roundIndex + 1} of {BUILDER_ROUNDS.length}</p>
						<h2 class="proto-title">
							Make Bunny feel
							<span class="target-chip target-{tray.target}">{emotionWord(tray.target)}</span>
						</h2>
					</div>
					<div class="pips" aria-hidden="true">
						{#each BUILDER_ROUNDS as round, index (round.target)}
							<span
								class="pip"
								class:done={tray.collected.includes(round.target)}
								class:current={index === tray.roundIndex && !tray.solved}
							></span>
						{/each}
					</div>
				</div>
				<div class="tray-layout">
					<div class="face-mat" class:solved={tray.solved}>
						<FaceBoard
							eyes={tray.eyes}
							mouth={tray.mouth}
							eyesHint={true}
							mouthHint={true}
						/>
					</div>
					<StickerTray
						eyes={tray.eyes}
						mouth={tray.mouth}
						solved={tray.solved}
						onpick={(slot, part) => (tray = builderSelect(tray, slot, part))}
					/>
				</div>
				<p
					class="feedback"
					class:good={tray.solved}
					class:retry={tray.lastAttempt === 'wrong'}
				>
					{#if tray.solved}
						Yes — that's {withArticle(emotionWord(tray.target))} bunny!
					{:else if tray.lastAttempt === 'wrong'}
						Not quite yet — change the eyes or the mouth.
					{:else if tray.lastAttempt === 'incomplete'}
						Now pick the {tray.eyes ? 'mouth' : 'eyes'}.
					{:else}
						Pick an eye sticker and a mouth sticker.
					{/if}
				</p>
				{#if tray.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={() => (tray = builderNext(tray))}>
							{tray.roundIndex + 1 >= BUILDER_ROUNDS.length ? 'Finish faces' : 'Next face'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if iteration === 'B'}
			{#if tap.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Faces finished!</h2>
					<p>You built all {BUILDER_ROUNDS.length} bunny faces by tapping the face itself.</p>
					<div class="done-faces">
						{#each BUILDER_ROUNDS as round (round.target)}
							<figure>
								<FaceBoard eyes={round.target} mouth={round.target} />
								<figcaption>{emotionWord(round.target)}</figcaption>
							</figure>
						{/each}
					</div>
					<button class="btn" type="button" onclick={() => (tap = builderReset())}>
						Play again
					</button>
				</div>
			{:else}
				<div class="face-head">
					<div>
						<p class="proto-kicker">Face {tap.roundIndex + 1} of {BUILDER_ROUNDS.length}</p>
						<h2 class="proto-title">
							Make Bunny feel
							<span class="target-chip target-{tap.target}">{emotionWord(tap.target)}</span>
						</h2>
					</div>
					<div class="pips" aria-hidden="true">
						{#each BUILDER_ROUNDS as round, index (round.target)}
							<span
								class="pip"
								class:done={tap.collected.includes(round.target)}
								class:current={index === tap.roundIndex && !tap.solved}
							></span>
						{/each}
					</div>
				</div>
				<div class="tap-stage" class:solved={tap.solved}>
					<FaceBoard
						eyes={tap.eyes}
						mouth={tap.mouth}
						eyesHint={true}
						mouthHint={true}
						onpick={(slot) => (tap = builderCycle(tap, slot))}
					/>
				</div>
				<div class="tap-legend">
					<button
						class="tap-chip"
						type="button"
						disabled={tap.solved}
						onclick={() => (tap = builderCycle(tap, 'eyes'))}
					>
						<strong>Eyes</strong> {partWord(tap.eyes)}
					</button>
					<button
						class="tap-chip"
						type="button"
						disabled={tap.solved}
						onclick={() => (tap = builderCycle(tap, 'mouth'))}
					>
						<strong>Mouth</strong> {partWord(tap.mouth)}
					</button>
				</div>
				<p class="tap-hint">Tap the eyes or the mouth on Bunny to change them.</p>
				<p class="feedback" class:good={tap.solved} class:retry={tap.lastAttempt === 'wrong'}>
					{#if tap.solved}
						Yes — that's {withArticle(emotionWord(tap.target))} bunny!
					{:else if tap.lastAttempt === 'wrong'}
						Not quite yet — tap the eyes or mouth to change them.
					{:else if tap.lastAttempt === 'incomplete'}
						Now tap the {tap.eyes ? 'mouth' : 'eyes'} on Bunny.
					{:else}
						Tap the eyes and the mouth on Bunny to build the feeling.
					{/if}
				</p>
				{#if tap.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={() => (tap = builderNext(tap))}>
							{tap.roundIndex + 1 >= BUILDER_ROUNDS.length ? 'Finish faces' : 'Next face'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if album.finished}
			<div class="proto-done">
				<span class="proto-done-mark" aria-hidden="true">✓</span>
				<h2>The album is full!</h2>
				<p>You built and snapped all {BUILDER_ROUNDS.length} feelings into the album.</p>
				<div class="done-album">
					{#each BUILDER_ROUNDS as round (round.target)}
						<div class="mini-polaroid">
							<div class="mini-photo">
								<FaceBoard eyes={round.target} mouth={round.target} />
							</div>
							<span>{emotionWord(round.target)}</span>
						</div>
					{/each}
				</div>
				<button class="btn" type="button" onclick={() => (album = builderReset())}>
					Play again
				</button>
			</div>
		{:else}
			<div class="album-layout">
				<div class="album-build">
					<p class="proto-kicker">Photo {album.roundIndex + 1} of {BUILDER_ROUNDS.length}</p>
					<h2 class="proto-title">
						Make Bunny feel
						<span class="target-chip target-{album.target}">{emotionWord(album.target)}</span>
					</h2>
					<div class="album-reason">
						<span class="album-reason-tag">Little story</span>
						<p>{BUILDER_ROUNDS[album.roundIndex].scenario}</p>
					</div>
					<div class="polaroid" class:solved={album.solved}>
						<div class="polaroid-photo">
							<FaceBoard
								eyes={album.eyes}
								mouth={album.mouth}
								eyesHint={true}
								mouthHint={true}
							/>
						</div>
						<div class="polaroid-caption">
							{album.solved
								? `That's ${withArticle(emotionWord(album.target))} bunny!`
								: 'Build the face for the photo…'}
						</div>
					</div>
					<p
						class="feedback"
						class:good={album.solved}
						class:retry={album.lastAttempt === 'wrong'}
					>
						{#if album.solved}
							Perfect — press “Snap photo” to add it to the album.
						{:else if album.lastAttempt === 'wrong'}
							Not quite yet — change the eyes or the mouth.
						{:else if album.lastAttempt === 'incomplete'}
							Now pick the {album.eyes ? 'mouth' : 'eyes'}.
						{:else}
							Pick stickers to show how Bunny feels.
						{/if}
					</p>
					{#if album.solved}
						<div class="proto-actions album-actions">
							<button class="btn snap-btn" type="button" onclick={() => (album = builderNext(album))}>
								Snap photo
							</button>
						</div>
					{/if}
				</div>
				<div class="album-tray">
					<StickerTray
						eyes={album.eyes}
						mouth={album.mouth}
						solved={album.solved}
						onpick={(slot, part) => (album = builderSelect(album, slot, part))}
					/>
				</div>
			</div>
			<div class="album-strip" aria-label="Feelings album">
				<span class="album-strip-title">Feelings album</span>
				<div class="album-slots">
					{#each BUILDER_ROUNDS as _round, index (_round.target)}
						{@const got = album.collected[index]}
						{#if got}
							<div class="mini-polaroid">
								<div class="mini-photo">
									<FaceBoard eyes={got} mouth={got} />
								</div>
								<span>{emotionWord(got)}</span>
							</div>
						{:else}
							<div class="album-empty">
								<span aria-hidden="true">{index + 1}</span>
								<small>photo</small>
							</div>
						{/if}
					{/each}
				</div>
			</div>
		{/if}
	</div>

	<aside class="card proto-state-card" aria-label="Current state">
		<div class="proto-state-head">
			<h2>Current state</h2>
			<span class="proto-state-mechanic">{active.key} · {active.label}</span>
		</div>

		{#snippet statePanel(state: BuilderState)}
			<dl class="proto-state">
				<div>
					<dt>Round</dt>
					<dd>
						{state.finished ? 'done' : `${state.roundIndex + 1} of ${BUILDER_ROUNDS.length}`}
					</dd>
				</div>
				<div>
					<dt>Target</dt>
					<dd>{partWord(state.target)}</dd>
				</div>
				<div>
					<dt>Eyes</dt>
					<dd>{partWord(state.eyes)}</dd>
				</div>
				<div>
					<dt>Mouth</dt>
					<dd>{partWord(state.mouth)}</dd>
				</div>
				<div>
					<dt>Last attempt</dt>
					<dd>{state.lastAttempt}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>{resultLabel(state)}</dd>
				</div>
				<div>
					<dt>Album</dt>
					<dd>
						{state.collected.length
							? state.collected.map((item) => emotionWord(item)).join(', ')
							: '—'}
					</dd>
				</div>
			</dl>
		{/snippet}

		{#if iteration === 'A'}
			{@render statePanel(tray)}
		{:else if iteration === 'B'}
			{@render statePanel(tap)}
		{:else}
			{@render statePanel(album)}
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
		margin: 0.15rem 0 0.75rem;
		font-size: 1.65rem;
		line-height: 1.15;
	}
	.face-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.8rem;
	}
	.target-chip {
		display: inline-block;
		padding: 0.05em 0.45em;
		border-radius: 999px;
		border: 2px solid transparent;
		text-transform: capitalize;
	}
	.target-happy {
		background: #fff0c9;
		border-color: #f5c25b;
		color: #7a5320;
	}
	.target-sad {
		background: #e3f1fd;
		border-color: #9cc9ee;
		color: #2c5f88;
	}
	.target-angry {
		background: #fde5e1;
		border-color: #efa59d;
		color: #8d3a33;
	}
	.pips {
		display: flex;
		gap: 0.35rem;
		padding-top: 0.35rem;
	}
	.pip {
		width: 0.95rem;
		height: 0.95rem;
		border-radius: 999px;
		border: 2px solid var(--line);
		background: var(--card);
	}
	.pip.current {
		border-color: var(--honey);
		background: #fff0c9;
	}
	.pip.done {
		border-color: var(--leaf);
		background: var(--leaf);
	}
	.tray-layout {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 1.2rem;
		margin-top: 0.2rem;
	}
	.face-mat {
		flex: 0 0 auto;
		width: 15rem;
		max-width: 100%;
		padding: 0.5rem;
		border-radius: 1.5rem;
		border: 3px dashed #e7d3b8;
		background: #fff7ec;
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.face-mat.solved {
		border-color: var(--leaf);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.2);
	}
	.tap-stage {
		width: min(25rem, 100%);
		margin: 0.2rem auto 0;
		padding: 0.7rem;
		border-radius: 1.6rem;
		border: 3px dashed #e7d3b8;
		background: #fff7ec;
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.tap-stage.solved {
		border-color: var(--leaf);
		box-shadow: 0 0 0 6px rgba(93, 168, 95, 0.18);
		animation: face-pop 0.42s ease;
	}
	.tap-legend {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
		margin-top: 0.75rem;
	}
	.tap-chip {
		padding: 0.42rem 0.85rem;
		border-radius: 999px;
		border: 2px solid var(--line);
		background: var(--card);
		color: var(--ink);
		font: inherit;
		font-size: 0.85rem;
		font-weight: 700;
		text-transform: capitalize;
		cursor: pointer;
	}
	.tap-chip:hover:not(:disabled) {
		border-color: var(--sky);
		background: #eaf4fd;
	}
	.tap-chip:focus-visible {
		outline: 3px solid var(--sky);
		outline-offset: 2px;
	}
	.tap-chip:disabled {
		opacity: 0.75;
		cursor: default;
	}
	.tap-chip strong {
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ink-soft);
		margin-right: 0.25rem;
	}
	.tap-hint {
		margin: 0.45rem 0 0;
		text-align: center;
		font-size: 0.82rem;
		color: var(--ink-soft);
	}
	.album-layout {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		justify-content: center;
		gap: 1.2rem;
	}
	.album-build {
		flex: 1 1 15.5rem;
		min-width: 0;
		max-width: 16.5rem;
	}
	.album-build .proto-title {
		margin-bottom: 0.5rem;
	}
	.album-reason {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		margin-bottom: 0.75rem;
		padding: 0.55rem 0.75rem;
		border-radius: 1rem;
		border: 2px solid var(--line);
		background: #fff7ec;
	}
	.album-reason-tag {
		flex: 0 0 auto;
		padding: 0.2rem 0.5rem;
		border-radius: 999px;
		background: #1f1b18;
		color: #fffdf7;
		font-size: 0.64rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}
	.album-reason p {
		margin: 0;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.3;
	}
	.polaroid {
		width: min(14rem, 100%);
		margin: 0 auto;
		padding: 0.6rem 0.6rem 0.7rem;
		border-radius: 0.6rem;
		background: #fffdf7;
		border: 1px solid #eadfcd;
		box-shadow:
			0 8px 18px rgba(70, 50, 30, 0.16),
			0 2px 4px rgba(70, 50, 30, 0.1);
		transform: rotate(-1.2deg);
		transition:
			transform 0.2s ease,
			box-shadow 0.2s ease;
	}
	.polaroid.solved {
		transform: rotate(0deg) translateY(-3px);
		box-shadow:
			0 12px 24px rgba(70, 50, 30, 0.18),
			0 0 0 4px rgba(93, 168, 95, 0.25);
	}
	.polaroid-photo {
		padding: 0.3rem;
		border-radius: 0.35rem;
		background: #fff7ec;
	}
	.polaroid-caption {
		padding-top: 0.5rem;
		text-align: center;
		font-size: 0.86rem;
		font-weight: 700;
		font-style: italic;
		color: var(--ink-soft);
	}
	.album-tray {
		flex: 0 0 auto;
		padding-top: 0;
	}
	.album-actions {
		justify-content: center;
	}
	.snap-btn {
		background: var(--honey);
	}
	.album-strip {
		margin-top: 1rem;
		padding: 0.65rem 0.8rem 0.75rem;
		border-radius: 1.2rem;
		border: 2px dashed var(--line);
		background: rgba(255, 247, 236, 0.85);
	}
	.album-strip-title {
		display: block;
		margin-bottom: 0.4rem;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	.album-slots {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.8rem;
	}
	.mini-polaroid {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.15rem;
		width: 6.4rem;
		padding: 0.35rem 0.35rem 0.4rem;
		border-radius: 0.4rem;
		background: #fffdf7;
		border: 1px solid #eadfcd;
		box-shadow: 0 4px 10px rgba(70, 50, 30, 0.14);
	}
	.mini-photo {
		width: 100%;
		padding: 0.15rem;
		border-radius: 0.25rem;
		background: #fff7ec;
	}
	.mini-polaroid span {
		font-size: 0.74rem;
		font-weight: 700;
		font-style: italic;
		text-transform: capitalize;
		color: var(--ink-soft);
	}
	.album-empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		width: 6.4rem;
		height: 6.4rem;
		border-radius: 0.5rem;
		border: 2px dashed #e0cbb0;
		background: rgba(255, 253, 247, 0.65);
		color: var(--ink-soft);
		font-size: 1.15rem;
		font-weight: 800;
		line-height: 1;
	}
	.album-empty small {
		margin-top: 0.18rem;
		font-size: 0.62rem;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}
	.feedback {
		margin: 0.85rem 0 0;
		text-align: center;
		font-size: 0.95rem;
		font-weight: 600;
		color: var(--ink-soft);
	}
	.feedback.good {
		color: #2f6b33;
	}
	.feedback.retry {
		color: #a0483e;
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
		padding: 1.6rem 0.5rem;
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
	.done-faces,
	.done-album {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 1rem;
		margin: 0.3rem 0 0.7rem;
	}
	.done-faces figure {
		margin: 0;
		width: 6.2rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.15rem;
	}
	.done-faces figcaption {
		font-size: 0.8rem;
		font-weight: 700;
		text-transform: capitalize;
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
	@keyframes face-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.025);
		}
		100% {
			transform: scale(1);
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
		.tap-stage.solved {
			animation: none;
		}
	}
</style>
