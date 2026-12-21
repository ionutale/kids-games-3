<script lang="ts">
	/**
	 * Sort by kind — Bunny's picnic basket sort.
	 * A sunny gingham picnic blanket with a hamper, hills, flowers, butterflies and
	 * Bunny as guest. The loose pictures sit on the blanket; tap one to pick it up
	 * (the baskets stay locked until then), then tap its Animals, Food or Toys
	 * basket. A right basket gets a honey ring, six sparks, a Bunny hop, localized
	 * "Yes!" and a 1040 ms hold: the picture lands in the tray, the current pip
	 * waits empty through the hold, then fills and the round advances (or the
	 * loose picture clears for the next one). A wrong basket wobbles coral with
	 * "Try again!" and locks taps for 900 ms (misses counted, no fail state).
	 * Hints arrive after 20 s idle or with "? Help": stage 1 shows the sorting
	 * hint, stage 2 highlights the matching basket in honey.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		KIND_ROUNDS,
		MAX_KIND_LEVEL,
		getKindLevel,
		pickRounds,
		type KindFaceId,
		type KindId,
		type KindItem,
		type KindRound
	} from '#lib/sort-kind.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import KindArt from '#lib/components/KindArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const GROUP_EMBLEM: Record<KindId, KindFaceId> = {
		animal: 'cat',
		food: 'apple',
		toy: 'ball'
	};

	let rounds = $state<KindRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: KIND_ROUNDS }, () => false));
	let placed = $state<Record<string, boolean>>({});
	let selectedId = $state<string | null>(null);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let correctKind = $state<KindId | null>(null);
	let wrongKind = $state<KindId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getKindLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const loose = $derived(current?.items.filter((item) => !placed[item.id]) ?? []);
	const selected = $derived(
		current?.items.find((item) => item.id === selectedId && !placed[item.id]) ?? null
	);
	const busy = $derived(feedback !== null);
	const correct = $derived(feedback === 'correct' && correctKind !== null);
	const phase = $derived<'answer' | 'done'>(won ? 'done' : 'answer');
	const boardNumber = $derived(
		rounds !== null ? (won ? rounds.length : Math.min(roundIndex + 1, rounds.length)) : 1
	);
	const placedCount = $derived(
		current !== null ? current.items.filter((item) => placed[item.id]).length : 0
	);
	const hintsVisible = $derived(
		stage >= 1 &&
			feedback === null &&
			!won &&
			current !== null &&
			(stage === 1 || selected !== null)
	);
	const hintKind = $derived(
		stage === 2 && feedback === null && !won && selected !== null ? selected.kind : null
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/sort-kind', { locale }));
	const nextHref = $derived(localizeHref(`/play/sort-kind/${levelNumber + 1}`, { locale }));

	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		return () => query.removeEventListener('change', onChange);
	});

	function bucketLabel(kind: KindId): string {
		if (kind === 'animal') return m.kind_animal();
		if (kind === 'food') return m.kind_food();
		return m.kind_toy();
	}

	function faceLabel(face: KindFaceId): string {
		if (face === 'cat') return m.kind_face_cat();
		if (face === 'dog') return m.kind_face_dog();
		if (face === 'bird') return m.kind_face_bird();
		if (face === 'fish') return m.kind_face_fish();
		if (face === 'bunny') return m.kind_face_bunny();
		if (face === 'bear') return m.kind_face_bear();
		if (face === 'apple') return m.kind_face_apple();
		if (face === 'banana') return m.kind_face_banana();
		if (face === 'carrot') return m.kind_face_carrot();
		if (face === 'bread') return m.kind_face_bread();
		if (face === 'cookie') return m.kind_face_cookie();
		if (face === 'cheese') return m.kind_face_cheese();
		if (face === 'ball') return m.kind_face_ball();
		if (face === 'block') return m.kind_face_block();
		if (face === 'car') return m.kind_face_car();
		if (face === 'doll') return m.kind_face_doll();
		if (face === 'kite') return m.kind_face_kite();
		return m.kind_face_drum();
	}

	function clearIdleTimer(): void {
		if (idleTimer) {
			clearTimeout(idleTimer);
			idleTimer = null;
		}
	}
	function clearWrongTimer(): void {
		if (wrongTimer) {
			clearTimeout(wrongTimer);
			wrongTimer = null;
		}
	}
	function clearHoldTimer(): void {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = null;
		}
	}
	function clearRoundTimers(): void {
		clearWrongTimer();
		clearHoldTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}
	function resetMarks(): void {
		feedback = null;
		correctKind = null;
		wrongKind = null;
	}
	function poke(): void {
		clearIdleTimer();
		if (won) return;
		idleTimer = setTimeout(() => {
			idleTimer = null;
			if (alive && !won) idleHint = true;
		}, IDLE_MS);
	}
	function startRound(): void {
		clearRoundTimers();
		resetMarks();
		placed = {};
		selectedId = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}
	function startLevel(): void {
		if (!config) return;
		clearTimers();
		const picked = pickRounds(config);
		rounds = picked;
		roundIndex = 0;
		pips = Array.from({ length: picked.length }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: KIND_ROUNDS }, () => false);
		placed = {};
		selectedId = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['sort-kind'].cleared, levelNumber);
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
		if (won || rounds === null || current === null || busy) return;
		manualHints += 1;
		if (!selected && loose.length > 0) selectedId = loose[0].id;
		poke();
	}

	function pickItem(item: KindItem): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		if (placed[item.id]) return;
		poke();
		selectedId = item.id;
	}

	function inBucket(kind: KindId): KindItem[] {
		if (!current) return [];
		return current.items.filter((item) => placed[item.id] && item.kind === kind);
	}

	function dropInBasket(kind: KindId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		if (!current.buckets.includes(kind)) return;
		const target = selected;
		if (!target) return;
		poke();
		const snapshot = rounds;
		const roundAt = roundIndex;
		if (target.kind === kind) {
			const roundDone = current.items.every((entry) => entry.id === target.id || placed[entry.id]);
			wrongKind = null;
			correctKind = kind;
			feedback = 'correct';
			playSfx('correct');
			placed = { ...placed, [target.id]: true };
			selectedId = null;
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				feedback = null;
				correctKind = null;
				if (roundDone) {
					pips = pips.map((done, index) => (index === roundAt ? true : done));
					if (roundAt + 1 >= snapshot.length) {
						won = true;
						playSfx('win');
						clearIdleTimer();
						clearRoundTimers();
						const progress = loadProgress(localStorage);
						clearLevel(progress, 'sort-kind', levelNumber);
						saveProgress(progress, localStorage);
					} else {
						roundIndex = roundAt + 1;
						startRound();
					}
				} else {
					poke();
				}
			}, ADVANCE_MS);
		} else {
			correctKind = null;
			wrongKind = kind;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			clearWrongTimer();
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongKind = null;
				poke();
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

{#snippet sparks(extra: string)}
	<span class="sk-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="sk-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.kind_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="pk-prompt">…</p>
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
	<div
		class="card pk-card"
		data-phase={phase}
		data-board={boardNumber}
		data-feedback={won ? '' : (feedback ?? '')}
	>
		{#if !won}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
		{/if}
		{#if current && rounds}
			<div class="pk-wrap">
				{#if !won}
					<p class="pk-prompt">{m.kind_prompt()}</p>
					<p
						class="pk-helper feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}
							{m.correctTap()}
						{:else if feedback === 'wrong'}
							{m.tryAgain()}
						{:else}
							{m.kind_picnic_hint()}
						{/if}
					</p>
					<div class="pk-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span
								class="pk-pip"
								class:full={done}
								data-pip={index}
								data-full={done ? 'true' : 'false'}
							></span>
						{/each}
					</div>
				{/if}

				<div
					class="pk-stage sk-stage"
					class:good={correct}
					class:wrong={feedback === 'wrong'}
					data-phase={phase}
					data-board={boardNumber}
					data-round={roundIndex + 1}
					data-total={rounds.length}
					data-level={levelNumber}
					data-feedback={won ? '' : (feedback ?? '')}
					data-feedback-kind={won ? '' : (correctKind ?? wrongKind ?? '')}
					data-face={selected?.face ?? loose[0]?.face ?? ''}
					data-answer={selected?.kind ?? loose[0]?.kind ?? ''}
					data-selected={selected?.id ?? ''}
					data-picked={selected ? 'true' : 'false'}
					data-items-left={loose.length}
					data-items-total={current.items.length}
					data-placed={placedCount}
					data-misses={misses}
					data-stage={stage}
				>
					{#if won}
						{#if !reduced}
							<Confetti />
						{/if}
						<div class="win pk-win">
							<div class="pk-win-art" aria-hidden="true">
								<span class="pk-win-cue"><FruitArt fruit="apple" /></span>
								<span class="pk-win-cue"><FruitArt fruit="watermelon" /></span>
							</div>
							<h2>{m.levelComplete()}</h2>
							<p class="cheer">{m.cheer()}</p>
							<div class="pk-win-stars" aria-hidden="true">
								<span>★</span><span>★</span><span>★</span>
							</div>
							{#if levelNumber >= MAX_KIND_LEVEL}
								<p class="pk-finish">{m.finishGame()}</p>
							{/if}
							<div class="actions">
								{#if levelNumber < MAX_KIND_LEVEL}
									<a class="btn" href={nextHref}>{m.nextLevel()}</a>
								{/if}
								<button class="btn secondary" type="button" onclick={startLevel}>
									{m.replay()}
								</button>
								<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
							</div>
						</div>
					{:else}
						<div class="pk-scene" aria-hidden="true">
							<span class="pk-sun"></span>
							<span class="pk-cloud pk-cloud-1"></span>
							<span class="pk-cloud pk-cloud-2"></span>
							<span class="pk-hill pk-hill-1"></span>
							<span class="pk-hill pk-hill-2"></span>
							<span class="pk-butterfly pk-butterfly-1"></span>
							<span class="pk-butterfly pk-butterfly-2"></span>
							<span class="pk-grass"></span>
						</div>
						<div class="pk-bunny sk-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={roundIndex} />
						</div>
						<div class="pk-hamper" aria-hidden="true">
							<span class="pk-hamper-handle"></span>
							<span class="pk-hamper-cloth"></span>
							<span class="pk-hamper-body"></span>
						</div>
						<div class="pk-blanket">
							<div class="pk-loose-spot" role="group" aria-label={m.kind_prompt()}>
								{#each loose as item, i (item.id)}
									<button
										type="button"
										class="pk-loose sk-loose"
										class:selected={selectedId === item.id}
										data-item={item.id}
										data-kind={item.kind}
										data-face={item.face}
										aria-label={faceLabel(item.face)}
										aria-pressed={selectedId === item.id}
										disabled={busy}
										onclick={() => pickItem(item)}
									>
										<span class="sk-loose-art">
											<KindArt
												face={item.face}
												happy={selectedId === item.id && stage === 2}
												label={faceLabel(item.face)}
												{i}
											/>
										</span>
										<span class="sk-loose-tag">{faceLabel(item.face)}</span>
									</button>
								{/each}
							</div>
							<div
								class="pk-baskets sk-options"
								role="group"
								aria-label={m.kind_prompt()}
								style={`--groups:${current.buckets.length}`}
							>
								{#each current.buckets as kind, index (kind)}
									{@const chosen = correct && kind === correctKind}
									{@const basketItems = inBucket(kind)}
									<button
										type="button"
										class="pk-basket sk-option"
										class:good={chosen}
										class:wrong={feedback === 'wrong' && kind === wrongKind}
										class:hint={hintKind === kind}
										data-kind={kind}
										data-option={kind}
										aria-label={bucketLabel(kind)}
										disabled={!selected || busy}
										onclick={() => dropInBasket(kind)}
									>
										<span class="pk-basket-handle" aria-hidden="true"></span>
										<span class="sk-emblem pk-basket-emblem" aria-hidden="true">
											<KindArt face={GROUP_EMBLEM[kind]} i={index} />
										</span>
										<span class="sk-option-label">{bucketLabel(kind)}</span>
										<span class="pk-basket-tray sk-tray">
											{#each basketItems as item, i (item.id)}
												<span class="sk-placed">
													<KindArt face={item.face} happy={true} {i} />
												</span>
											{/each}
										</span>
										{#if chosen && !reduced}
											{@render sparks('pk-burst')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
						<span class="pk-flower pk-flower-1" aria-hidden="true"></span>
						<span class="pk-flower pk-flower-2" aria-hidden="true"></span>
						<span class="pk-flower pk-flower-3" aria-hidden="true"></span>
					{/if}
				</div>

				{#if hintsVisible}
					<div class="hint-box pk-hint">
						{#if stage === 1}
							{m.kind_picnic_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else}
			<p class="pk-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.pk-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.pk-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.pk-helper {
		width: fit-content;
		max-width: 100%;
		min-height: 0;
		margin: 0.45rem auto 0.1rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.92rem;
		font-weight: 700;
		line-height: 1.35;
		text-align: center;
		transition:
			background 160ms ease,
			color 160ms ease,
			border-color 160ms ease;
	}

	.pk-helper.good {
		background: #eef9ea;
		border-color: #b9e0b4;
		color: #2d6b32;
	}

	.pk-helper.retry {
		background: #fdecea;
		border-color: #f2b8b3;
		color: #b93a34;
	}

	.pk-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		width: fit-content;
		margin: 0.5rem auto 0.65rem;
		padding: 0.3rem 0.55rem;
		border-radius: 0.7rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.pk-pip {
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.pk-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: scale(1.05);
	}

	.pk-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.86rem;
		font-weight: 900;
	}

	.pk-hint {
		margin-top: 0.85rem;
	}

	/* ── Shared sort-mechanic primitives ──────────────────────────────────── */
	.sk-stage {
		position: relative;
		margin-top: 0.2rem;
		border-radius: 1.35rem;
		border: 2.5px solid #e6d3b4;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
		transition: box-shadow 160ms ease;
	}

	.sk-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.sk-stage.good {
		box-shadow: inset 0 0 0 3px rgba(111, 191, 115, 0.52);
	}

	.sk-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.42);
	}

	.sk-loose {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.08rem;
		width: 100%;
		height: 100%;
		padding: 0.18rem 0.2rem 0.22rem;
		border: none;
		border-radius: 1.1rem;
		background: transparent;
		color: inherit;
		font: inherit;
		cursor: pointer;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			background-color 180ms ease;
	}

	.sk-loose:disabled {
		cursor: default;
	}

	.sk-loose-art {
		display: flex;
		align-items: center;
		justify-content: center;
		flex: 1;
		width: 100%;
		min-height: 0;
		pointer-events: none;
	}

	.sk-loose-art :global(svg) {
		display: block;
		width: auto;
		height: 100%;
		max-width: 100%;
	}

	.sk-loose-tag {
		flex: none;
		display: inline-block;
		max-width: 100%;
		padding: 0.06rem 0.46rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #efdcc0;
		color: #7a4a12;
		font-size: 0.66rem;
		font-weight: 800;
		line-height: 1.35;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.sk-loose.selected {
		background: #fffdf7;
		box-shadow:
			0 0 0 0.22rem #5aa9e6,
			0 0 0 0.4rem rgba(90, 169, 230, 0.3);
		transform: translateY(-0.14rem);
	}

	.sk-loose.selected .sk-loose-tag {
		background: #e8f3fd;
		border-color: #9ecbe9;
		color: #2d5d7c;
	}

	.sk-options {
		display: grid;
		grid-template-columns: repeat(var(--groups, 3), minmax(0, 1fr));
		gap: 0.55rem;
		align-items: stretch;
	}

	.sk-option {
		--swatch: #d9b98a;
		--edge: #d9b98a;
		--face: #fffdf7;
		--base: #c9a979;
		--tint: #fff3da;
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-start;
		gap: 0.18rem;
		min-width: 0;
		min-height: 7.4rem;
		padding: 0.5rem 0.38rem 0.5rem;
		border-radius: 1.05rem;
		border: 2.5px solid var(--edge);
		background: var(--face);
		color: var(--ink);
		font: inherit;
		cursor: pointer;
		box-shadow:
			0 0.28rem 0 var(--base),
			0 0.42rem 0.85rem rgba(80, 50, 20, 0.16);
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease,
			opacity 180ms ease;
	}

	.sk-option[data-kind='animal'] {
		--swatch: #5da85f;
		--edge: #6aaa5c;
		--face: #f2faee;
		--base: #4c8a4c;
		--tint: #def0d8;
	}

	.sk-option[data-kind='food'] {
		--swatch: #ef8c3b;
		--edge: #e3a05b;
		--face: #fff7ea;
		--base: #c47a30;
		--tint: #fbe3c6;
	}

	.sk-option[data-kind='toy'] {
		--swatch: #9b7ed9;
		--edge: #a58bdc;
		--face: #f7f3ff;
		--base: #7d63ba;
		--tint: #e6dcf8;
	}

	.sk-option:disabled {
		cursor: default;
	}

	.sk-option.good {
		z-index: 5;
		border-color: #f5a623;
		background: var(--tint);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.3),
			0 0.45rem 0.9rem rgba(140, 90, 20, 0.24);
		animation: sk-option-pop 360ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sk-option.wrong {
		z-index: 5;
		border-color: #e4574f;
		background: #fff1ef;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.24);
		animation: sk-option-wobble 420ms ease-in-out 1;
	}

	.sk-option.hint {
		z-index: 4;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.6),
			0 0 0 0.42rem rgba(245, 166, 35, 0.26),
			0 0.28rem 0 var(--base);
		animation: pk-hint-pulse 1.1s ease-in-out infinite alternate;
	}

	.sk-emblem {
		display: block;
		flex: none;
		width: 2.35rem;
		height: 2.35rem;
		pointer-events: none;
	}

	.sk-emblem :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sk-option-label {
		display: block;
		max-width: 100%;
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1.15;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.sk-tray {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-height: 2.3rem;
		margin-top: auto;
		border-radius: 0.55rem;
		background: rgba(255, 255, 255, 0.5);
		box-shadow: inset 0 0.12rem 0.28rem rgba(90, 60, 30, 0.14);
	}

	.sk-placed {
		display: block;
		width: 2rem;
		height: 2rem;
		animation: sk-placed-in 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sk-placed :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sk-burst {
		position: absolute;
		left: 50%;
		top: 34%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.sk-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: sk-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.sk-spark:nth-child(2n) {
		background: #ffd166;
	}

	.sk-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.sk-bunny {
		position: absolute;
		z-index: 3;
	}

	.sk-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sk-bunny.hop {
		animation: sk-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── Picnic basket sort stage ─────────────────────────────────────────── */
	.pk-stage {
		background: linear-gradient(180deg, #b9e0fb 0%, #dff1ff 22%, #d4ecff 38%, #c6e6fb 100%);
		padding: 0.4rem 0.55rem 0.7rem;
	}

	.pk-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.pk-sun {
		position: absolute;
		top: 0.65rem;
		right: 26%;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: pk-sun-pulse 3.6s ease-in-out infinite;
	}

	.pk-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.3rem 0.35rem 0 -0.2rem #ffffff,
			-1.1rem 0.35rem 0 -0.3rem #ffffff;
		animation: pk-cloud-drift 11s ease-in-out infinite alternate;
	}

	.pk-cloud-1 {
		top: 1.15rem;
		left: 22%;
	}

	.pk-cloud-2 {
		top: 2.4rem;
		left: 44%;
		width: 3rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.pk-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.pk-hill-1 {
		top: 2.5rem;
		left: -8%;
		width: 62%;
		height: 3.9rem;
		background: #b4dd8c;
	}

	.pk-hill-2 {
		top: 2.1rem;
		right: -10%;
		width: 68%;
		height: 4.3rem;
		background: #9fd175;
	}

	.pk-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.1rem;
		bottom: 0;
		background: linear-gradient(#8fc46e, #79b25a);
	}

	.pk-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: pk-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.pk-butterfly-1 {
		top: 1.5rem;
		left: 34%;
	}

	.pk-butterfly-2 {
		top: 2.7rem;
		left: 56%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.pk-butterfly::before,
	.pk-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.pk-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.pk-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.pk-bunny {
		top: 1.05rem;
		left: 1.35rem;
		width: 4.6rem;
		height: 4.6rem;
	}

	.pk-hamper {
		position: absolute;
		top: 1.7rem;
		right: 1.4rem;
		width: 5rem;
		height: 4.3rem;
		z-index: 3;
		pointer-events: none;
	}

	.pk-hamper-handle {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2.6rem;
		height: 2.3rem;
		transform: translateX(-50%);
		border: 0.32rem solid #c58a4d;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}

	.pk-hamper-cloth {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: 1.3rem;
		height: 0.85rem;
		border-radius: 0.5rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.5rem, #fff7ec 0.5rem 1rem);
		box-shadow: 0 0.15rem 0.25rem rgba(80, 45, 15, 0.2);
		z-index: 2;
	}

	.pk-hamper-body {
		position: absolute;
		left: 0.15rem;
		right: 0.15rem;
		top: 1.85rem;
		bottom: 0;
		border-radius: 0.4rem 0.4rem 0.85rem 0.85rem;
		background: repeating-linear-gradient(0deg, #cf9552 0 0.44rem, #ad7236 0.44rem 0.62rem);
		box-shadow: 0 0.25rem 0.5rem rgba(80, 45, 15, 0.25);
	}

	.pk-blanket {
		position: relative;
		z-index: 2;
		margin: 6.6rem 0.9rem 0;
		padding: 1.05rem 0.6rem 0.5rem;
		border-radius: 1.1rem;
		border: 2px solid #f3dcc2;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(228, 87, 79, 0.22) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			repeating-linear-gradient(
				90deg,
				rgba(228, 87, 79, 0.22) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			#fff7e6;
		box-shadow: 0 0.35rem 0.8rem rgba(80, 50, 20, 0.16);
	}

	.pk-loose-spot {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.4rem 0.5rem;
		max-width: calc(4 * 5.2rem + 3 * 0.5rem);
		margin: 0 auto 0.5rem;
	}

	.pk-loose {
		flex: none;
		width: 5.2rem;
		height: 5.6rem;
		border-radius: 1.2rem;
		background: radial-gradient(circle at 50% 44%, #fffdf7 0 58%, #f3e3c8 100%);
		box-shadow:
			0 0.2rem 0.35rem rgba(90, 55, 20, 0.2),
			inset 0 -0.12rem 0 rgba(160, 120, 70, 0.25);
	}

	.pk-baskets {
		max-width: 32rem;
		margin: 0 auto;
		gap: clamp(0.35rem, 1.4vw, 0.6rem);
	}

	.pk-basket {
		min-height: 7.2rem;
		padding: 0.5rem 0.38rem 0.42rem;
		border-radius: 0.95rem 0.95rem 1.5rem 1.5rem;
		border-color: var(--edge);
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.13) 0 3px, transparent 3px 8px),
			linear-gradient(180deg, var(--face) 0%, #f1d7b0 46%, var(--tint) 100%);
	}

	.pk-basket:disabled:not(.good):not(.wrong) {
		opacity: 0.86;
	}

	.pk-basket-handle {
		position: absolute;
		left: 50%;
		top: -0.78rem;
		width: 3rem;
		height: 1.3rem;
		transform: translateX(-50%);
		border: 0.28rem solid #b07436;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
		pointer-events: none;
	}

	.pk-basket-tray {
		flex-wrap: wrap;
		gap: 0.06rem;
		padding: 0.1rem 0.12rem;
		background: rgba(120, 72, 28, 0.14);
	}

	.pk-flower {
		position: absolute;
		z-index: 4;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.48rem 0 0 -0.14rem #ffffff,
			-0.48rem 0 0 -0.14rem #ffffff,
			0 0.48rem 0 -0.14rem #ffffff,
			0 -0.48rem 0 -0.14rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}

	.pk-flower-1 {
		left: 0.6rem;
		bottom: 0.5rem;
	}

	.pk-flower-2 {
		right: 0.7rem;
		bottom: 0.55rem;
	}

	.pk-flower-3 {
		top: 5.15rem;
		right: 31%;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.pk-win {
		position: relative;
		z-index: 3;
		padding: 1rem 0.7rem 1.2rem;
	}

	.pk-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 11rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 3px dashed #d9a66c;
		box-shadow:
			inset 0 0 0 4px #fffdf7,
			0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.pk-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.pk-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pk-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.pk-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.pk-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	.pk-win h2 {
		margin: 0 0 0.3rem;
		font-size: 1.9rem;
	}

	.pk-win .cheer {
		margin: 0 0 0.6rem;
	}

	.pk-finish {
		margin: 0 0 0.5rem;
		font-weight: 700;
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes sk-option-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.06) translateY(-0.16rem);
		}
		100% {
			transform: scale(1.02) translateY(-0.06rem);
		}
	}

	@keyframes sk-option-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.28rem) rotate(2.5deg);
		}
		60% {
			transform: translateX(-0.2rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.16rem) rotate(1.5deg);
		}
	}

	@keyframes sk-placed-in {
		from {
			opacity: 0;
			transform: scale(0.5) translateY(-0.4rem);
		}
		to {
			opacity: 1;
			transform: scale(1) translateY(0);
		}
	}

	@keyframes sk-spark-fly {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
		}
		20% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1)
				rotate(var(--rot));
		}
	}

	@keyframes sk-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.8rem) rotate(-4deg);
		}
		65% {
			transform: translateY(0) rotate(3deg);
		}
		82% {
			transform: translateY(-0.3rem) rotate(-1deg);
		}
	}

	@keyframes pk-hint-pulse {
		from {
			box-shadow:
				0 0 0 0.2rem rgba(245, 166, 35, 0.55),
				0 0 0 0.38rem rgba(245, 166, 35, 0.22),
				0 0.28rem 0 var(--base);
		}
		to {
			box-shadow:
				0 0 0 0.28rem #f5a623,
				0 0 0 0.5rem rgba(245, 166, 35, 0.32),
				0 0.28rem 0 var(--base);
		}
	}

	@keyframes pk-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.92;
		}
		50% {
			transform: scale(1.07);
			opacity: 1;
		}
	}

	@keyframes pk-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes pk-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-4deg);
		}
		35% {
			transform: translate(0.4rem, -0.32rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.22rem, -0.55rem) rotate(-3deg);
		}
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.pk-prompt {
			font-size: 1.35rem;
		}

		.pk-helper {
			font-size: 0.84rem;
		}

		.pk-pips {
			margin: 0.4rem auto 0.5rem;
		}

		.pk-pip {
			width: 1.3rem;
			height: 1.3rem;
		}

		.sk-stage {
			border-radius: 1.15rem;
		}

		.sk-option {
			min-height: 6.6rem;
			padding: 0.4rem 0.22rem 0.4rem;
			border-radius: 0.85rem;
		}

		.sk-emblem {
			width: 1.9rem;
			height: 1.9rem;
		}

		.sk-option-label {
			font-size: 0.68rem;
		}

		.sk-tray {
			min-height: 1.95rem;
		}

		.sk-placed {
			width: 1.7rem;
			height: 1.7rem;
		}

		.sk-loose-tag {
			font-size: 0.58rem;
			padding: 0.05rem 0.3rem;
		}

		.sk-options {
			gap: 0.32rem;
		}

		.pk-stage {
			padding: 0.3rem 0.45rem 0.6rem;
		}

		.pk-bunny {
			top: 0.9rem;
			left: 0.55rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.pk-hamper {
			top: 1.45rem;
			right: 0.7rem;
			width: 4.1rem;
			height: 3.5rem;
		}

		.pk-hamper-handle {
			width: 2.1rem;
			height: 1.9rem;
			border-width: 0.26rem;
		}

		.pk-hamper-cloth {
			top: 1.05rem;
			height: 0.7rem;
		}

		.pk-hamper-body {
			top: 1.5rem;
		}

		.pk-sun {
			top: 0.65rem;
			right: 26%;
			width: 2.4rem;
			height: 2.4rem;
		}

		.pk-cloud-1 {
			top: 1rem;
			left: 23%;
			width: 3.1rem;
			height: 0.9rem;
		}

		.pk-cloud-2 {
			top: 2.1rem;
			left: 43%;
			width: 2.3rem;
			height: 0.7rem;
		}

		.pk-butterfly-1 {
			top: 1.5rem;
			left: 43%;
		}

		.pk-butterfly-2 {
			top: 2.5rem;
			left: 62%;
		}

		.pk-grass {
			top: 4.3rem;
		}

		.pk-hill-1 {
			top: 2.3rem;
			height: 3.1rem;
		}

		.pk-hill-2 {
			top: 2rem;
			height: 3.4rem;
		}

		.pk-blanket {
			margin: 5.35rem 0.1rem 0;
			padding: 0.95rem 0.22rem 0.3rem;
			border-radius: 0.95rem;
		}

		.pk-loose-spot {
			gap: 0.32rem 0.22rem;
			max-width: 100%;
			margin-bottom: 0.5rem;
		}

		.pk-loose {
			width: 4rem;
			height: 4.55rem;
			border-radius: 1rem;
		}

		.pk-basket {
			min-height: 6.6rem;
			padding-top: 0.42rem;
		}

		.pk-basket-handle {
			top: -0.68rem;
			width: 2.4rem;
			height: 1.2rem;
			border-width: 0.24rem;
		}

		.pk-flower {
			width: 0.7rem;
			height: 0.7rem;
			box-shadow:
				0.36rem 0 0 -0.11rem #ffffff,
				-0.36rem 0 0 -0.11rem #ffffff,
				0 0.36rem 0 -0.11rem #ffffff,
				0 -0.36rem 0 -0.11rem #ffffff;
		}

		.pk-flower-3 {
			top: 4.65rem;
			right: 33%;
		}

		.pk-win-art {
			width: 9.6rem;
		}

		.pk-win-cue {
			width: 3.6rem;
			height: 3.6rem;
		}

		.pk-win h2 {
			font-size: 1.55rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.pk-card *,
		.pk-card *::before,
		.pk-card *::after {
			transition-duration: 0s !important;
		}

		.pk-card :global(.idle-bob),
		.pk-card :global(.idle-bob-btn),
		.pk-sun,
		.pk-cloud,
		.pk-butterfly,
		.sk-bunny.hop,
		.sk-option.good,
		.sk-option.wrong,
		.sk-option.hint,
		.sk-placed,
		.sk-burst,
		.sk-spark,
		.pk-win-stars span {
			animation: none !important;
		}

		.sk-burst {
			display: none !important;
		}

		.sk-option.good,
		.sk-option.wrong,
		.sk-option.hint,
		.sk-bunny.hop,
		.sk-loose.selected,
		.sk-placed {
			transform: none !important;
		}
	}
</style>
