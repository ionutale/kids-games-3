<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Front or behind redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared BatchSceneArt,
	 * BunnyFace (face.happy), FruitArt (apple + watermelon win stickers) and
	 * Confetti:
	 *   A Picture-window theatre (pw-) — red-curtain storybook stage + window cards.
	 *   B Toy-shelf blocks (ts-) — playroom shelf + near/far wooden blocks.
	 *   C Garden peek fence (gp-) — picket-fence garden + hanging tags.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_SCENES,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/front-behind-prototype.js';
	import {
		FRONT_BEHIND_ROUNDS,
		type FrontBehindId,
		type FrontBehindRound
	} from '#lib/front-behind.js';
	import { playSfx } from '#lib/sound.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_FILL_MS = 140;
	const WRONG_MS = 900;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const TRAY_ART = [
		...DEMO_SCENES.map((scene) => ({
			key: `batch.front-behind.${scene}`,
			kind: 'scene' as const,
			scene
		})),
		{ key: 'face.happy', kind: 'face' as const },
		{ key: 'fruit.apple', kind: 'apple' as const },
		{ key: 'fruit.watermelon', kind: 'watermelon' as const }
	];

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/front-behind', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let roundIdx = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<FrontBehindId | null>(null);
	let misses = $state(0);

	const currentBoard = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const current = $derived<FrontBehindRound>(
		currentBoard.rounds[roundIdx] ?? currentBoard.rounds[0]
	);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.frontbehind_prompt());
	const hintText = $derived(m.frontbehind_hint());

	function labelFor(value: FrontBehindId): string {
		return value === 'front' ? m.frontbehind_front() : m.frontbehind_behind();
	}

	let alive = true;
	const timers = new Set<ReturnType<typeof setTimeout>>();

	function later(ms: number, fn: () => void): void {
		const timer = setTimeout(() => {
			timers.delete(timer);
			if (alive) fn();
		}, ms);
		timers.add(timer);
	}

	function clearTimers(): void {
		for (const timer of timers) clearTimeout(timer);
		timers.clear();
	}

	function prefersReduced(): boolean {
		return (
			typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}

	function start(): void {
		clearTimers();
		board = 0;
		roundIdx = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(option: FrontBehindId): void {
		if (!alive || done || feedback !== null) return;
		picked = option;
		if (option === current.answer) {
			feedback = 'correct';
			playSfx('correct');
			if (prefersReduced()) fillPip(roundIdx);
			later(ADVANCE_MS, () => {
				fillPip(roundIdx);
				feedback = null;
				picked = null;
				if (roundIdx + 1 >= FRONT_BEHIND_ROUNDS) {
					if (board + 1 >= DEMO_BOARDS.length) {
						done = true;
						playSfx('win');
					} else {
						board += 1;
						roundIdx = 0;
						pips = [false, false, false];
					}
				} else {
					roundIdx += 1;
				}
			});
		} else {
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
			});
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}

	function cycleVariant(delta: number): void {
		const index = PROTOTYPE_KEYS.indexOf(iteration);
		const next = PROTOTYPE_KEYS[(index + delta + PROTOTYPE_KEYS.length) % PROTOTYPE_KEYS.length];
		goVariant(next);
	}

	function onSwitcherKey(event: KeyboardEvent): void {
		if (!SHOW_SWITCHER) return;
		if (event.metaKey || event.ctrlKey || event.altKey) return;
		const target = event.target as HTMLElement | null;
		if (
			target &&
			(target.tagName === 'INPUT' ||
				target.tagName === 'TEXTAREA' ||
				target.tagName === 'SELECT' ||
				target.isContentEditable)
		) {
			return;
		}
		if (event.key === 'ArrowLeft') {
			event.preventDefault();
			cycleVariant(-1);
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			cycleVariant(1);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── State panel ─────────────────────────────────────────────────────────
	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${promptText} · ${labelFor(current.answer)}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice: done
			? '—'
			: correct && picked !== null
				? `Picked ${labelFor(picked)} ✓`
				: wrongActive && picked !== null
					? `Picked ${labelFor(picked)} · not ${labelFor(current.answer)}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks()}
	<span class="fb-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="fb-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet optionBody(option: FrontBehindId, chosen: boolean, prefix: string)}
	{#if prefix === 'pw'}<span class="pw-option-art" aria-hidden="true"></span>{/if}
	{#if prefix === 'ts'}<span class="ts-block-top" aria-hidden="true"></span>{/if}
	{#if prefix === 'gp'}<span class="gp-string" aria-hidden="true"></span>{/if}
	<span class="fb-option-word">{labelFor(option)}</span>
	{#if chosen}
		<span class="fb-option-check" aria-hidden="true">✓</span>
		<span class="fb-option-chip">{labelFor(option)}</span>
		{@render sparks()}
	{/if}
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done fb-done" data-done-variant={cfg.key}>
		<Confetti />
		<div class="fb-win-art" aria-hidden="true">
			<span class="fb-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="fb-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<p class="fb-done-kicker">{cfg.label}</p>
		<h2>{m.levelComplete()}</h2>
		<p class="fb-done-sub">{m.cheer()}</p>
		<div class="fb-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn fb-play-again" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Front or behind redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Front or behind — mechanics</h1>
		<p>
			Learning goal: <strong>{m.frontbehind_desc()}</strong> Existing shape: a choice round with a
			scene from <code>FrontBehindScene</code> and a
			<code>FrontBehindRound</code> prompt <code>frontbehind_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>), labels <code>frontbehind_front</code>
			/ <code>frontbehind_behind</code> and hint <code>frontbehind_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>). <code>FRONT_BEHIND_LEVELS</code>
			sets each level's scene pool, <code>pickRounds</code> deals
			<code>FRONT_BEHIND_ROUNDS</code> ({FRONT_BEHIND_ROUNDS}) rounds with shuffled
			<code>options</code>, and <code>SCENE_ANSWER</code> maps every scene to its answer. This round
			prototypes three genuinely different mechanics over the same four demo boards mirroring the
			level ladder (levels 1, 4, 7, 10), dealt by the real <code>pickRounds</code> with a seeded RNG
			and validated against <code>FRONT_BEHIND_LEVELS</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{b.label}{/each}.
			<strong>A Picture-window theatre</strong>
			— a red-curtain storybook theatre with a footlit wooden floor and Bunny in the audience frames the
			shared <code>BatchSceneArt</code> in a picture window; tap the Front or Behind window card
			below and the chosen card gets a honey ring, a localized chip, 6 sparks and a hop while Bunny
			hops and the window glows.
			<strong>B Toy-shelf blocks</strong>
			— a sunny playroom with dotted wallpaper, a toy shelf displaying the scene and Bunny as shopkeeper;
			tap Front on the near ledge or Behind on the back shelf and the chosen wooden block gets the honey
			ring, localized chip, 6 sparks and a hop while the shelf glows.
			<strong>C Garden peek fence</strong>
			— a sunny garden with a picket fence, flowers, butterflies, hanging tags and Bunny as gardener;
			tap the Front tag in the grass or the Behind tag hung on the fence and the chosen tag swings up
			with the honey ring, localized chip, 6 sparks and a hop. Every right answer gives localized
			<code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks and a 1040
			ms correct hold: the current honey pip waits empty until the hold ends, then fills (140 ms)
			and the round advances; under reduced motion the pip fills instantly. Every wrong answer gives
			localized <code>tryAgain</code> “{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral
			wobble and a 900 ms lock on both options (taps synchronously ignored; misses counted, no fail
			state). The 4th-board win card shows <code>&lt;Confetti /&gt;</code> (skipped under reduced
			motion), realistic apple + watermelon stickers via shared <code>FruitArt</code> in a dashed
			frame, 3 stars and localized <code>replay</code> “{m.replay()}”. Shared art only:
			<code>BatchSceneArt</code>, <code>BunnyFace</code> (<code>face.happy</code>),
			<code>FruitArt</code> (<code>fruit.apple</code>/<code>fruit.watermelon</code>) and
			<code>Confetti</code> — no new art keys or messages in this mechanics round. Play all three, then
			pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Front or behind mechanics">
		{#each PROTOTYPE_MECHANICS as item (item.key)}
			<button
				class="proto-tab"
				class:active={iteration === item.key}
				type="button"
				role="tab"
				aria-selected={iteration === item.key}
				data-tab={item.key}
				onclick={() => goVariant(item.key)}
			>
				<span class="proto-tab-key">{item.key}</span>
				<span class="proto-tab-copy">
					<strong>{item.label}</strong><small>{item.tagline}</small>
				</span>
			</button>
		{/each}
	</div>

	<div class="proto-work" role="tabpanel" aria-label={active.label}>
		<div class="card proto-play-card">
			{#if !done}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {currentBoard.label}</p>
				<h2 class="proto-title">{m.frontbehind_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="fb-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="fb-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="fb-prompt">{promptText}</p>
				<p class="fb-hint" class:good={correct} class:retry={wrongActive}>{hintText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Picture-window theatre ─────────────────────────────── -->
				<div
					class="fb-stage pw-stage"
					class:stage-good={correct}
					class:stage-wrong={wrongActive}
					data-variant="A"
					data-mechanic="A"
					data-board={done ? TOTAL_DEMO_BOARDS : board + 1}
					data-round={roundIdx + 1}
					data-rounds={FRONT_BEHIND_ROUNDS}
					data-phase={done ? 'done' : 'answer'}
					data-scene={current.scene}
					data-answer={current.answer}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="pw-scene" aria-hidden="true">
							<span class="pw-curtain pw-curtain-l"></span>
							<span class="pw-curtain pw-curtain-r"></span>
							<span class="pw-valance"></span>
							<span class="pw-star pw-star-1"></span>
							<span class="pw-star pw-star-2"></span>
						</div>
						<div class="pw-window" class:glow={correct}>
							<div class="pw-art">
								<BatchSceneArt game="front-behind" scene={current.scene} />
							</div>
						</div>
						<div class="pw-floor">
							<span class="pw-light pw-light-1" aria-hidden="true"></span>
							<span class="pw-light pw-light-2" aria-hidden="true"></span>
							<span class="pw-light pw-light-3" aria-hidden="true"></span>
							<div class="pw-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
						<div class="pw-windows" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								<button
									type="button"
									class="fb-option pw-option"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									data-option={option}
									data-option-index={index}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									{@render optionBody(option, chosen, 'pw')}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Toy-shelf blocks ──────────────────────────────────── -->
				<div
					class="fb-stage ts-stage"
					class:stage-good={correct}
					class:stage-wrong={wrongActive}
					data-variant="B"
					data-mechanic="B"
					data-board={done ? TOTAL_DEMO_BOARDS : board + 1}
					data-round={roundIdx + 1}
					data-rounds={FRONT_BEHIND_ROUNDS}
					data-phase={done ? 'done' : 'answer'}
					data-scene={current.scene}
					data-answer={current.answer}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ts-room" aria-hidden="true">
							<span class="ts-sun"></span>
							<span class="ts-mobile"></span>
						</div>
						<div class="ts-shelf" class:glow={correct}>
							<div class="ts-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="ts-toybox">
								<div class="ts-art">
									<BatchSceneArt game="front-behind" scene={current.scene} />
								</div>
							</div>
						</div>
						<div class="ts-blocks" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								<button
									type="button"
									class="fb-option ts-option"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									data-option={option}
									data-option-index={index}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									{@render optionBody(option, chosen, 'ts')}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Garden peek fence ─────────────────────────────────── -->
				<div
					class="fb-stage gp-stage"
					class:stage-good={correct}
					class:stage-wrong={wrongActive}
					data-variant="C"
					data-mechanic="C"
					data-board={done ? TOTAL_DEMO_BOARDS : board + 1}
					data-round={roundIdx + 1}
					data-rounds={FRONT_BEHIND_ROUNDS}
					data-phase={done ? 'done' : 'answer'}
					data-scene={current.scene}
					data-answer={current.answer}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="gp-scene" aria-hidden="true">
							<span class="gp-sun"></span>
							<span class="gp-cloud"></span>
							<span class="gp-butterfly gp-butterfly-1"></span>
							<span class="gp-butterfly gp-butterfly-2"></span>
						</div>
						<div class="gp-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="gp-fence" class:glow={correct}>
							<div class="gp-window">
								<div class="gp-art">
									<BatchSceneArt game="front-behind" scene={current.scene} />
								</div>
							</div>
						</div>
						<div class="gp-tags" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								<button
									type="button"
									class="fb-option gp-option"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									data-option={option}
									data-option-index={index}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									{@render optionBody(option, chosen, 'gp')}
								</button>
							{/each}
						</div>
						<div class="gp-ground" aria-hidden="true">
							<span class="gp-flower gp-flower-1"></span>
							<span class="gp-flower gp-flower-2"></span>
							<span class="gp-flower gp-flower-3"></span>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback fb-feedback"
					class:good={correct}
					class:retry={wrongActive}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>
			{/if}
		</div>

		<aside class="proto-state" aria-live="polite">
			<h3>Prototype state</h3>
			<dl>
				<div>
					<dt>Mechanic</dt>
					<dd data-state="mechanic">{active.label}</dd>
				</div>
				<div>
					<dt>Board</dt>
					<dd data-state="board">{statePanel.board}</dd>
				</div>
				<div>
					<dt>Prompt</dt>
					<dd data-state="prompt">{statePanel.prompt}</dd>
				</div>
				<div>
					<dt>Completed</dt>
					<dd data-state="completed">{statePanel.completed}</dd>
				</div>
				<div>
					<dt>Choice</dt>
					<dd data-state="choice">{statePanel.choice}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd data-state="result">{statePanel.result}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd data-state="misses">{statePanel.misses}</dd>
				</div>
			</dl>
			<button class="btn secondary proto-reset" type="button" onclick={start}>Reset</button>
		</aside>
	</div>

	<section class="proto-tray" aria-label="Shared art in Front or behind">
		<h2>
			Shared art reused
			<small>
				6 <code>BatchSceneArt</code> scenes (<code>batch.front-behind.*</code>), shared
				<code>BunnyFace</code> (<code>face.happy</code>) and 2 realistic <code>FruitArt</code>
				stickers (<code>fruit.apple</code> + <code>fruit.watermelon</code>) for the win card — no
				new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each TRAY_ART as item, index (item.key)}
				<figure class="cue-item" data-art={item.key}>
					<span class="cue-art">
						{#if item.kind === 'scene'}
							<BatchSceneArt game="front-behind" scene={item.scene} />
						{:else if item.kind === 'face'}
							<BunnyFace emotion="happy" i={index} />
						{:else if item.kind === 'apple'}
							<FruitArt fruit="apple" i={index} />
						{:else}
							<FruitArt fruit="watermelon" i={index} />
						{/if}
					</span>
					<figcaption>
						<code>{item.key}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
		</div>
	</section>
</div>

{#if SHOW_SWITCHER}
	<div class="proto-switcher" role="group" aria-label="Prototype variant switcher">
		<button
			class="proto-switcher-arrow"
			type="button"
			aria-label="Previous variant"
			onclick={() => cycleVariant(-1)}
		>
			←
		</button>
		<span class="proto-switcher-label">
			<strong>{iteration}</strong> · {active.label}
		</span>
		<span class="proto-switcher-tabs">
			{#each PROTOTYPE_MECHANICS as item (item.key)}
				<button
					class="proto-switcher-tab"
					class:active={iteration === item.key}
					type="button"
					data-variant={item.key}
					aria-label={`Variant ${item.key}: ${item.label}`}
					aria-pressed={iteration === item.key}
					onclick={() => goVariant(item.key)}
				>
					{item.key}
				</button>
			{/each}
		</span>
		<button
			class="proto-switcher-arrow"
			type="button"
			aria-label="Next variant"
			onclick={() => cycleVariant(1)}
		>
			→
		</button>
	</div>
{/if}

<svelte:window onkeydown={onSwitcherKey} />

<style>
	/* ── Shell ─────────────────────────────────────────────────────────────── */
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
		padding-bottom: 4.2rem;
	}

	.proto-banner {
		margin: 1rem 0 0.85rem;
		padding: 1.1rem 1.35rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #fff1f3);
		box-shadow: 0 0.4rem 1rem rgba(150, 110, 60, 0.09);
	}

	.proto-badge {
		display: inline-block;
		padding: 0.2rem 0.6rem;
		border-radius: 999px;
		background: #ffe6c2;
		color: #8f5a1e;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.proto-banner h1 {
		margin: 0.4rem 0 0.35rem;
		font-size: 1.65rem;
	}

	.proto-banner p {
		margin: 0;
		color: var(--ink-soft);
		line-height: 1.5;
		font-size: 0.93rem;
		overflow-wrap: anywhere;
	}

	.proto-banner code {
		font-size: 0.85em;
		background: #f7ead4;
		padding: 0.05rem 0.3rem;
		border-radius: 0.3rem;
		overflow-wrap: anywhere;
	}

	.proto-banner .proto-prompt,
	.proto-banner .proto-hint {
		color: var(--ink);
	}

	.proto-tabs {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.65rem;
		margin: 0.9rem 0;
	}

	.proto-tab {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		min-height: 3.4rem;
		padding: 0.62rem 0.7rem;
		border-radius: 1rem;
		border: 2px solid #ecd9bd;
		background: #fffdf7;
		text-align: left;
		cursor: pointer;
		color: var(--ink);
		font: inherit;
		min-width: 0;
		transition:
			border-color 140ms ease,
			background 140ms ease,
			transform 140ms ease;
	}

	.proto-tab:hover {
		transform: translateY(-2px);
	}

	.proto-tab.active {
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow: 0 0.3rem 0.8rem rgba(245, 166, 35, 0.22);
	}

	.proto-tab-key {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-weight: 800;
	}

	.proto-tab-copy {
		display: flex;
		flex-direction: column;
		line-height: 1.2;
		min-width: 0;
	}

	.proto-tab-copy strong {
		font-size: 0.9rem;
	}

	.proto-tab-copy small {
		margin-top: 0.15rem;
		font-size: 0.72rem;
		color: var(--ink-soft);
	}

	.proto-work {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 16.5rem;
		gap: 1rem;
		align-items: start;
	}

	.proto-play-card {
		padding: 1.05rem 1.15rem 0.6rem;
		min-width: 0;
	}

	.proto-kicker {
		margin: 0;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: #b07a3a;
		text-align: center;
		overflow-wrap: anywhere;
		line-height: 1.4;
	}

	.proto-title {
		margin: 0.2rem 0 0.15rem;
		text-align: center;
		font-size: 1.75rem;
	}

	.proto-sub {
		margin: 0 auto 0.45rem;
		max-width: 35rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.86rem;
		line-height: 1.42;
	}

	.fb-pips {
		display: flex;
		justify-content: center;
		gap: 0.6rem;
		margin: 0.5rem 0 0.35rem;
	}

	.fb-pip {
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: #ead9bd;
		border: 2px solid #e6d3b4;
		transition:
			background-color 140ms ease,
			border-color 140ms ease,
			transform 140ms ease;
	}

	.fb-pip.full {
		background: #f5a623;
		border-color: #f5a623;
		transform: scale(1.12);
	}

	.fb-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.fb-hint {
		margin: 0.35rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.32rem 0.6rem;
		border-radius: 0.8rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.fb-hint.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.fb-hint.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	.fb-feedback {
		margin-top: 0.15rem;
		margin-bottom: 0.15rem;
		min-height: 2.4rem;
		font-size: 1.35rem;
	}

	/* ── Shared stage + options ───────────────────────────────────────────── */
	.fb-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.fb-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.fb-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.25rem;
		min-height: 4.5rem;
		min-width: 44px;
		padding: 0.55rem 0.5rem;
		border-radius: 1rem;
		border: 3px solid #d9a363;
		background: linear-gradient(180deg, #fffaf0, #ffeccd);
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		font-size: 1.25rem;
		line-height: 1.15;
		cursor: pointer;
		box-shadow:
			0 0.28rem 0 #b97c42,
			0 0.45rem 0.7rem rgba(80, 45, 15, 0.18);
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.fb-option:disabled {
		cursor: default;
	}

	.fb-option.good {
		z-index: 5;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: fb-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.fb-option.wrong {
		z-index: 5;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: fb-option-wobble 420ms ease-in-out 1;
	}

	@keyframes fb-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.16rem) scale(1.03);
		}
	}

	@keyframes fb-option-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	.fb-option-word {
		display: block;
		line-height: 1.15;
		pointer-events: none;
	}

	.fb-option-check {
		position: absolute;
		top: 0.22rem;
		right: 0.3rem;
		z-index: 7;
		display: grid;
		place-items: center;
		min-width: 1.35rem;
		height: 1.35rem;
		padding: 0 0.18rem;
		border-radius: 999px;
		background: #5da85f;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.18rem 0.35rem rgba(45, 90, 35, 0.25);
		pointer-events: none;
		animation: fb-chip-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.fb-option-chip {
		position: absolute;
		left: 50%;
		bottom: -0.68rem;
		z-index: 7;
		transform: translateX(-50%);
		padding: 0.12rem 0.46rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.64rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.18rem 0.4rem rgba(140, 90, 20, 0.22);
		pointer-events: none;
		animation: fb-chip-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes fb-chip-pop {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(0.25rem) scale(0.6);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	.fb-burst {
		position: absolute;
		left: 50%;
		top: 44%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.fb-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: fb-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.fb-spark:nth-child(2n) {
		background: #ffd166;
	}

	.fb-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes fb-spark-fly {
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

	.pw-bunny,
	.ts-bunny,
	.gp-bunny {
		z-index: 3;
	}

	.pw-bunny :global(svg),
	.ts-bunny :global(svg),
	.gp-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pw-bunny.hop,
	.ts-bunny.hop,
	.gp-bunny.hop {
		animation: fb-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes fb-bunny-hop {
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

	/* ── Shared ambient keyframes ─────────────────────────────────────────── */
	@keyframes fb-sun-pulse {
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

	@keyframes fb-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes fb-butterfly-flutter {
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

	@keyframes fb-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes fb-twinkle {
		0%,
		100% {
			opacity: 0.55;
			transform: scale(0.9);
		}
		50% {
			opacity: 1;
			transform: scale(1.1);
		}
	}

	/* ── A — Picture-window theatre (pw-) ─────────────────────────────────── */
	.pw-stage {
		background:
			linear-gradient(180deg, transparent 0 72%, #d9a363 72% 80%, #b97c42 80% 100%),
			linear-gradient(180deg, #fff3df 0%, #ffe9d2 48%, #f9d7c4 72%, #e8b07e 100%);
		padding: 0.45rem 0.55rem 0.95rem;
	}

	.pw-scene {
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
	}

	.pw-curtain {
		position: absolute;
		top: 0;
		width: 26%;
		height: 62%;
		background: repeating-linear-gradient(90deg, #b93a34 0 0.42rem, #e4574f 0.42rem 0.86rem);
		border-bottom: 2px solid #f4a3a3;
		box-shadow: 0 0.35rem 0.7rem rgba(90, 30, 25, 0.2);
		transform-origin: 50% 0;
		animation: fb-curtain-sway 5.5s ease-in-out infinite;
	}

	.pw-curtain-l {
		left: 0;
		border-radius: 0 0 70% 0;
	}

	.pw-curtain-r {
		right: 0;
		border-radius: 0 0 0 70%;
		animation-delay: -2.4s;
	}

	@keyframes fb-curtain-sway {
		0%,
		100% {
			transform: skewX(0deg);
		}
		50% {
			transform: skewX(2.4deg);
		}
	}

	.pw-valance {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 1.35rem;
		z-index: 4;
		background: repeating-linear-gradient(90deg, #b93a34 0 0.7rem, #e4574f 0.7rem 1.4rem);
		border-bottom: 0.28rem solid #f4a3a3;
		box-shadow: 0 0.25rem 0.5rem rgba(90, 30, 25, 0.18);
	}

	.pw-star {
		position: absolute;
		z-index: 2;
		width: 1rem;
		height: 1rem;
		background: #ffd166;
		clip-path: polygon(
			50% 0%,
			61% 35%,
			98% 35%,
			68% 57%,
			79% 91%,
			50% 70%,
			21% 91%,
			32% 57%,
			2% 35%,
			39% 35%
		);
		animation: fb-twinkle 2.6s ease-in-out infinite;
	}

	.pw-star-1 {
		top: 1.75rem;
		left: 22%;
	}

	.pw-star-2 {
		top: 2.9rem;
		right: 21%;
		width: 0.8rem;
		height: 0.8rem;
		animation-delay: -1.2s;
	}

	.pw-window {
		position: relative;
		z-index: 3;
		width: fit-content;
		margin: 1.85rem auto 0;
		padding: 0.55rem;
		border-radius: 1.2rem;
		border: 0.3rem solid #b97c42;
		background: linear-gradient(180deg, #fff7e6, #ffe9c7);
		box-shadow:
			inset 0 0.15rem 0 rgba(255, 245, 225, 0.7),
			0 0.35rem 0 #8a5726,
			0 0.55rem 0.9rem rgba(80, 45, 15, 0.22);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.pw-window.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.55),
			0 0 1.4rem 0.3rem rgba(245, 166, 35, 0.55),
			0 0.35rem 0 #8a5726,
			0 0.55rem 0.9rem rgba(80, 45, 15, 0.22);
	}

	.pw-art {
		display: grid;
		place-items: center;
		width: 9rem;
		height: 9rem;
		padding: 0.25rem;
		border-radius: 0.85rem;
		background: #fffdf7;
		overflow: hidden;
	}

	.pw-art :global(.batch-scene-art),
	.ts-art :global(.batch-scene-art),
	.gp-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.pw-floor {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 1.1rem;
		height: 3.4rem;
		margin: 0.15rem 0.2rem 0.1rem;
		padding-bottom: 0.45rem;
	}

	.pw-light {
		display: block;
		width: 0.95rem;
		height: 0.95rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c8, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.7rem rgba(255, 210, 74, 0.85);
	}

	.pw-light-2 {
		transform: translateY(0.25rem);
	}

	.pw-bunny {
		position: absolute;
		left: 0.4rem;
		bottom: 0.25rem;
		width: 3.2rem;
		height: 3.2rem;
	}

	.pw-windows {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.85rem;
		max-width: 30rem;
		margin: 0.35rem auto 0;
		padding: 0.55rem 0.45rem 0.15rem;
	}

	.pw-option {
		background: linear-gradient(180deg, #fffaf0, #ffeccd);
		border-color: #d9a363;
	}

	.pw-option-art {
		display: block;
		width: 1.8rem;
		height: 1.25rem;
		border-radius: 0.45rem 0.45rem 0.3rem 0.3rem;
		border: 2px solid #b97c42;
		background: linear-gradient(180deg, #bfe3fb 0 58%, #9fd175 58% 100%);
		pointer-events: none;
	}

	.pw-option[data-option='behind'] .pw-option-art {
		background: linear-gradient(180deg, #cfdff5 0 58%, #9fb7d9 58% 100%);
	}

	/* ── B — Toy-shelf blocks (ts-) ───────────────────────────────────────── */
	.ts-stage {
		background: linear-gradient(180deg, #d4ecff 0%, #eef7ff 24%, #fff3dd 52%, #ffe4b8 100%);
		padding: 0.45rem 0.55rem 0.95rem;
	}

	.ts-room {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		background-image: radial-gradient(
			circle,
			rgba(255, 255, 255, 0.8) 0 0.16rem,
			transparent 0.18rem
		);
		background-size: 1.55rem 1.55rem;
		opacity: 0.85;
	}

	.ts-sun {
		position: absolute;
		top: 0.6rem;
		right: 1.2rem;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.2rem rgba(255, 210, 74, 0.7);
		animation: fb-sun-pulse 3.6s ease-in-out infinite;
	}

	.ts-mobile {
		position: absolute;
		top: 0;
		left: 1.6rem;
		width: 0.16rem;
		height: 2rem;
		background: #b98a5a;
		transform-origin: 50% 0;
		animation: fb-sway 3.2s ease-in-out infinite;
	}

	.ts-mobile::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.85rem;
		width: 1rem;
		height: 1rem;
		transform: translateX(-50%);
		background: #f5a623;
		clip-path: polygon(
			50% 0%,
			61% 35%,
			98% 35%,
			68% 57%,
			79% 91%,
			50% 70%,
			21% 91%,
			32% 57%,
			2% 35%,
			39% 35%
		);
	}

	.ts-shelf {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.65rem;
		max-width: 32rem;
		margin: 1.9rem auto 0;
		padding: 0.75rem 0.75rem 0.6rem;
		border-radius: 1rem 1rem 0.65rem 0.65rem;
		border: 3px solid #a86d34;
		background: linear-gradient(180deg, #e2b376, #c98f4d);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.45),
			0 0.45rem 0 #8a5726,
			0 0.7rem 1rem rgba(80, 45, 15, 0.22);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.ts-shelf.glow {
		border-color: #f5a623;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.45),
			0 0 0 0.22rem rgba(245, 166, 35, 0.55),
			0 0 1.4rem 0.3rem rgba(245, 166, 35, 0.55),
			0 0.45rem 0 #8a5726;
	}

	.ts-bunny {
		flex: none;
		width: 3.4rem;
		height: 3.4rem;
	}

	.ts-toybox {
		display: grid;
		place-items: center;
		max-width: 100%;
		padding: 0.45rem;
		border-radius: 0.85rem;
		border: 2px dashed #d9a363;
		background: #fffaf0;
		box-shadow: inset 0 0.15rem 0.3rem rgba(120, 80, 35, 0.14);
	}

	.ts-art {
		display: grid;
		place-items: center;
		width: 8.8rem;
		height: 8.8rem;
		border-radius: 0.65rem;
		background: #fffdf7;
		overflow: hidden;
	}

	.ts-blocks {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem;
		align-items: end;
		max-width: 30rem;
		margin: 0.9rem auto 0;
		padding: 0.1rem 0.45rem 0.35rem;
	}

	.ts-option {
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.12) 0 2px, transparent 2px 7px),
			linear-gradient(180deg, #f6dfbc 0%, #e5b87d 46%, #c88d4c 100%);
		border-color: #b07436;
		border-radius: 0.85rem;
		box-shadow:
			inset 0 0.2rem 0.35rem rgba(255, 244, 225, 0.6),
			0 0.3rem 0 #9a6a3a,
			0 0.45rem 0.55rem rgba(80, 45, 15, 0.2);
	}

	.ts-option[data-option='front'] {
		margin-top: 1.05rem;
	}

	.ts-option[data-option='behind'] {
		margin-bottom: 1.05rem;
	}

	.ts-block-top {
		display: block;
		width: 58%;
		height: 0.32rem;
		border-radius: 999px;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 245, 225, 0.85) 0 0.34rem,
			rgba(160, 110, 55, 0.35) 0.34rem 0.68rem
		);
		pointer-events: none;
	}

	/* ── C — Garden peek fence (gp-) ──────────────────────────────────────── */
	.gp-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 24%,
			#d4efc0 46%,
			#a9d888 66%,
			#8fc46e 100%
		);
		padding: 0.45rem 0.55rem 0.95rem;
	}

	.gp-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.gp-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.4rem;
		z-index: 1;
		pointer-events: none;
	}

	.gp-sun {
		position: absolute;
		top: 0.6rem;
		right: 1.4rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.65);
		animation: fb-sun-pulse 3.6s ease-in-out infinite;
	}

	.gp-cloud {
		position: absolute;
		top: 1.35rem;
		left: 36%;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: fb-cloud-drift 12s ease-in-out infinite alternate;
	}

	.gp-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: fb-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.gp-butterfly-1 {
		top: 2.3rem;
		left: 31%;
	}

	.gp-butterfly-2 {
		top: 1.15rem;
		left: 56%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.gp-butterfly::before,
	.gp-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.gp-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.gp-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.gp-bunny {
		position: absolute;
		top: 0.85rem;
		left: 0.9rem;
		width: 3.2rem;
		height: 3.2rem;
	}

	.gp-fence {
		position: relative;
		z-index: 2;
		max-width: 32rem;
		margin: 1.25rem auto 0;
		padding: 1rem 0.8rem 0.85rem;
		border-radius: 0.65rem;
		border: 3px solid #b07436;
		background: repeating-linear-gradient(
			90deg,
			#f6dfbc 0 0.72rem,
			#e7c493 0.72rem 0.96rem,
			#f6dfbc 0.96rem 1.7rem
		);
		box-shadow:
			0 0.35rem 0 #8a5726,
			0 0.55rem 0.9rem rgba(80, 45, 15, 0.2);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.gp-fence.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.55),
			0 0 1.4rem 0.3rem rgba(245, 166, 35, 0.55),
			0 0.35rem 0 #8a5726;
	}

	.gp-window {
		width: fit-content;
		margin: 0 auto;
		padding: 0.5rem;
		border-radius: 1.05rem;
		border: 0.28rem solid #b07436;
		background: linear-gradient(180deg, #fff7e6, #ffe9c7);
		box-shadow:
			inset 0 0.15rem 0 rgba(255, 245, 225, 0.7),
			0 0.28rem 0.55rem rgba(80, 45, 15, 0.22);
	}

	.gp-art {
		display: grid;
		place-items: center;
		width: 8.8rem;
		height: 8.8rem;
		padding: 0.2rem;
		border-radius: 0.75rem;
		background: #fffdf7;
		overflow: hidden;
	}

	.gp-tags {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.85rem;
		align-items: start;
		max-width: 30rem;
		margin: 0 auto;
		padding: 1.05rem 0.45rem 0.3rem;
	}

	.gp-tags::before {
		content: '';
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		top: 0.48rem;
		height: 0.14rem;
		border-radius: 999px;
		background: #b98a5a;
		opacity: 0.85;
		pointer-events: none;
	}

	.gp-option {
		padding-top: 0.9rem;
		border-color: #b07436;
		border-radius: 0.6rem 0.6rem 1.2rem 1.2rem;
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.12) 0 2px, transparent 2px 7px),
			linear-gradient(180deg, #f6dfbc 0%, #e5b87d 46%, #c88d4c 100%);
		box-shadow:
			inset 0 0.2rem 0.35rem rgba(255, 244, 225, 0.6),
			0 0.3rem 0 #9a6a3a,
			0 0.45rem 0.55rem rgba(80, 45, 15, 0.2);
		transform-origin: 50% 0;
	}

	.gp-string {
		position: absolute;
		left: 50%;
		top: -0.58rem;
		width: 2px;
		height: 0.58rem;
		background: #9a6a3a;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.gp-option.good {
		animation: fb-tag-lift 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes fb-tag-lift {
		0% {
			transform: rotate(0deg) translateY(0) scale(1);
		}
		35% {
			transform: rotate(-4deg) translateY(-0.55rem) scale(1.05);
		}
		68% {
			transform: rotate(2.5deg) translateY(0.05rem) scale(1.01);
		}
		100% {
			transform: rotate(-1.5deg) translateY(-0.14rem) scale(1.03);
		}
	}

	.gp-flower {
		position: absolute;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.46rem 0 0 -0.13rem #ffffff,
			-0.46rem 0 0 -0.13rem #ffffff,
			0 0.46rem 0 -0.13rem #ffffff,
			0 -0.46rem 0 -0.13rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
		transform-origin: 50% 100%;
		animation: fb-sway 3.4s ease-in-out infinite;
	}

	.gp-flower-1 {
		left: 1.1rem;
		bottom: 0.55rem;
	}

	.gp-flower-2 {
		left: 46%;
		bottom: 0.35rem;
		animation-delay: -1.2s;
	}

	.gp-flower-3 {
		right: 1.1rem;
		bottom: 0.55rem;
		animation-delay: -2s;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.fb-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.85rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.1rem;
		background: rgb(255, 250, 240);
	}

	.fb-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.fb-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fb-done-kicker {
		margin: 0 0 0.15rem;
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: #b07a3a;
	}

	.fb-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.fb-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.proto-done p {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
	}

	.fb-done-sub {
		font-weight: 700;
	}

	/* ── State panel ───────────────────────────────────────────────────────── */
	.proto-state {
		position: sticky;
		top: 1rem;
		padding: 0.9rem 0.95rem;
		border-radius: 1rem;
		border: 1px solid #efdcc0;
		background: #fffdf7;
		box-shadow: 0 0.35rem 0.8rem rgba(150, 110, 60, 0.08);
	}

	.proto-state h3 {
		margin: 0 0 0.55rem;
		font-size: 1rem;
	}

	.proto-state dl {
		margin: 0;
		display: grid;
		gap: 0.32rem;
	}

	.proto-state dl div {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		font-size: 0.78rem;
		border-bottom: 1px dashed #f0e2cc;
		padding-bottom: 0.22rem;
	}

	.proto-state dt {
		color: var(--ink-soft);
		flex: none;
	}

	.proto-state dd {
		margin: 0;
		font-weight: 700;
		text-align: right;
		word-break: break-word;
		min-width: 0;
	}

	.proto-reset {
		width: 100%;
		margin-top: 0.7rem;
		min-height: 44px;
		font-size: 1.05rem;
		padding: 0.55rem 1.2rem;
	}

	/* ── Shared art tray ───────────────────────────────────────────────────── */
	.proto-tray {
		margin-top: 1rem;
		padding: 1rem 1.1rem 1.05rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: #fffdf7;
		box-shadow: 0 0.35rem 0.8rem rgba(150, 110, 60, 0.08);
	}

	.proto-tray h2 {
		margin: 0 0 0.65rem;
		font-size: 1.05rem;
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.45rem;
	}

	.proto-tray h2 small {
		font-size: 0.74rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.proto-tray code {
		font-size: 0.85em;
		background: #f7ead4;
		padding: 0.03rem 0.25rem;
		border-radius: 0.25rem;
	}

	.cue-grid {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 0.55rem;
	}

	.cue-item {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		min-width: 0;
	}

	.cue-art {
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1;
		min-height: 0;
		padding: 0.35rem;
		border-radius: 0.85rem;
		background: #fff7e8;
		border: 1px solid #efdcc0;
		overflow: hidden;
	}

	.cue-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		min-width: 0;
		min-height: 0;
		pointer-events: none;
	}

	.cue-art :global(.batch-scene-art) {
		margin: 0;
	}

	.cue-item figcaption {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.08rem;
		font-size: 0.6rem;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.cue-item figcaption code {
		max-width: 100%;
		overflow-wrap: anywhere;
	}

	.cue-item figcaption .cue-shared {
		padding: 0.04rem 0.36rem;
		border-radius: 999px;
		background: #e8f3fd;
		border: 1px solid #b9d9ee;
		color: #3b6c88;
		font-size: 0.56rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}

	/* ── Dev switcher ──────────────────────────────────────────────────────── */
	.proto-switcher {
		position: fixed;
		left: 50%;
		bottom: calc(0.9rem + env(safe-area-inset-bottom));
		transform: translateX(-50%);
		z-index: 100;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		max-width: calc(100vw - 0.75rem);
		padding: 0.35rem 0.45rem;
		border-radius: 999px;
		background: #2c2420;
		color: #fff7ec;
		box-shadow:
			0 0.6rem 1.4rem rgba(40, 25, 10, 0.35),
			0 0 0 2px rgba(255, 247, 236, 0.16);
		font-size: 0.8rem;
		font-weight: 700;
		white-space: nowrap;
	}

	.proto-switcher-arrow {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.16);
		color: #fff7ec;
		font: inherit;
		font-size: 1.05rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		transition: background 140ms ease;
	}

	.proto-switcher-arrow:hover,
	.proto-switcher-arrow:focus-visible {
		background: #f5a623;
		color: #2c2420;
		outline: none;
	}

	.proto-switcher-label {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		text-align: center;
		line-height: 1.2;
	}

	.proto-switcher-tabs {
		flex: none;
		display: flex;
		gap: 0.18rem;
	}

	.proto-switcher-tab {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.14);
		color: #fff7ec;
		font: inherit;
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		transition: background 140ms ease;
	}

	.proto-switcher-tab.active {
		background: #f5a623;
		color: #2c2420;
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 52rem) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}

		.proto-state {
			position: static;
		}
	}

	@media (max-width: 34rem) {
		.proto-banner {
			padding: 0.9rem 0.85rem;
		}

		.proto-banner h1 {
			font-size: 1.4rem;
		}

		.proto-tabs {
			gap: 0.4rem;
		}

		.proto-tab {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.3rem;
			padding: 0.5rem 0.5rem;
		}

		.proto-tab-copy strong {
			font-size: 0.78rem;
		}

		.proto-tab-copy small {
			font-size: 0.64rem;
		}

		.proto-play-card {
			padding: 0.95rem 0.7rem 0.55rem;
		}

		.proto-title {
			font-size: 1.5rem;
		}

		.fb-prompt {
			font-size: 1.28rem;
		}

		.fb-hint {
			font-size: 0.82rem;
		}

		.fb-stage {
			border-radius: 1.15rem;
		}

		.fb-option {
			min-height: 4.15rem;
			font-size: 1.05rem;
			border-radius: 0.8rem;
		}

		.fb-option-check {
			min-width: 1.2rem;
			height: 1.2rem;
			font-size: 0.64rem;
			top: 0.16rem;
			right: 0.2rem;
		}

		.fb-option-chip {
			font-size: 0.58rem;
			padding: 0.1rem 0.36rem;
		}

		.pw-stage,
		.ts-stage,
		.gp-stage {
			padding: 0.35rem 0.4rem 0.85rem;
		}

		.pw-window {
			margin-top: 1.7rem;
			padding: 0.4rem;
			border-width: 0.24rem;
		}

		.pw-art {
			width: 7.6rem;
			height: 7.6rem;
		}

		.pw-floor {
			height: 2.9rem;
			gap: 0.8rem;
		}

		.pw-bunny {
			left: 0.25rem;
			bottom: 0.2rem;
			width: 2.7rem;
			height: 2.7rem;
		}

		.pw-windows {
			gap: 0.7rem;
			padding: 0.5rem 0.3rem 0.15rem;
		}

		.ts-shelf {
			margin-top: 1.7rem;
			padding: 0.55rem 0.5rem 0.45rem;
			gap: 0.45rem;
		}

		.ts-bunny {
			width: 2.7rem;
			height: 2.7rem;
		}

		.ts-art {
			width: 7.4rem;
			height: 7.4rem;
		}

		.ts-blocks {
			gap: 0.65rem;
			padding: 0.1rem 0.3rem 0.35rem;
		}

		.ts-option[data-option='front'] {
			margin-top: 0.85rem;
		}

		.ts-option[data-option='behind'] {
			margin-bottom: 0.85rem;
		}

		.gp-bunny {
			top: 0.65rem;
			left: 0.5rem;
			width: 2.7rem;
			height: 2.7rem;
		}

		.gp-sun {
			top: 0.5rem;
			right: 1rem;
			width: 2.1rem;
			height: 2.1rem;
		}

		.gp-cloud {
			top: 1.2rem;
			left: 34%;
			width: 2.6rem;
			height: 0.78rem;
		}

		.gp-butterfly-1 {
			top: 2.2rem;
			left: 36%;
		}

		.gp-butterfly-2 {
			top: 1.15rem;
			left: 62%;
		}

		.gp-fence {
			margin-top: 1.1rem;
			padding: 0.8rem 0.55rem 0.7rem;
		}

		.gp-art {
			width: 7.4rem;
			height: 7.4rem;
		}

		.gp-tags {
			gap: 0.65rem;
			padding: 1rem 0.3rem 0.25rem;
		}

		.fb-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.cue-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.4rem;
		}

		.proto-switcher {
			gap: 0.28rem;
			padding: 0.3rem 0.35rem;
			font-size: 0.72rem;
		}

		.proto-switcher-arrow {
			width: 2.75rem;
			height: 2.75rem;
		}

		.proto-switcher-tab {
			width: 2.75rem;
			height: 2.75rem;
			font-size: 0.78rem;
		}

		.proto-switcher-label {
			max-width: 4.6rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after {
			transition-duration: 0s !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.batch-scene-art *),
		.pw-curtain,
		.pw-star,
		.pw-bunny.hop,
		.ts-sun,
		.ts-mobile,
		.ts-bunny.hop,
		.gp-sun,
		.gp-cloud,
		.gp-butterfly,
		.gp-bunny.hop,
		.gp-flower,
		.fb-option.good,
		.fb-option.wrong,
		.gp-option.good,
		.fb-option-check,
		.fb-option-chip,
		.fb-burst,
		.fb-spark,
		.fb-win-cue :global(svg) {
			animation: none !important;
		}

		.fb-burst {
			display: none !important;
		}

		.fb-option.good,
		.fb-option.wrong,
		.gp-option.good,
		.pw-bunny.hop,
		.ts-bunny.hop,
		.gp-bunny.hop,
		.fb-option-check,
		.fb-option-chip {
			transform: none !important;
		}
	}
</style>
