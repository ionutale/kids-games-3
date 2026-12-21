<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — In, on, under redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards
	 * mirroring the level ladder (levels 1, 4, 7, 10), reusing only shared
	 * BatchSceneArt (existing in-on-under scenes), BunnyFace (face.happy),
	 * FruitArt (apple + watermelon win frame) and Confetti:
	 *   A Playroom word cards (pw-) — framed picture on a playroom wall, tap a word card.
	 *   B Bunny's kitchen places (ks-) — tap the place spot (pot / table / under stool).
	 *   C Bunny's bubble pond (bp-) — pop the floating word bubble over the pond.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_SCENES,
		PLACE_ARROW,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		sceneArtKey,
		type InOnUnderDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/in-on-under-prototype.js';
	import type { InOnUnderId, InOnUnderScene } from '#lib/in-on-under.js';
	import { playSfx } from '#lib/sound.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/in-on-under', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<InOnUnderId | null>(null);
	let wrongValue = $state<InOnUnderId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.inonunder_prompt());
	const hintText = $derived(m.inonunder_hint());
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
	);

	function placeLabel(value: InOnUnderId): string {
		if (value === 'in') return m.inonunder_in();
		if (value === 'on') return m.inonunder_on();
		return m.inonunder_under();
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

	function isReduced(): boolean {
		return (
			typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}

	function start(): void {
		clearTimers();
		board = 0;
		pips = Array.from({ length: TOTAL_HONEY_PIPS }, () => false);
		done = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: InOnUnderId): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			picked = value;
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongValue = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			picked = value;
			wrongValue = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongValue = null;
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

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: InOnUnderDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} → ${b.answer} / ${b.options.length} options [${b.options.join(', ')}]`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		scene: done ? '—' : `${current.scene} · ${current.answer}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Picked ${picked} ✓`
				: wrongActive && picked !== null
					? `Picked ${picked} · not ${current.answer}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));

	const PLACE_ORDER: InOnUnderId[] = ['in', 'on', 'under'];
	const TRAY_SCENES: InOnUnderScene[] = DEMO_SCENES;
	const TRAY_FRUITS = ['apple', 'watermelon'] as const;
</script>

{#snippet sparks(extra: string)}
	<span class="iou-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="iou-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet chosenBits(value: InOnUnderId, prefix: string)}
	<span class="iou-arrow" data-arrow={PLACE_ARROW[value]} aria-hidden="true">
		{PLACE_ARROW[value]}
	</span>
	<span class="iou-label" data-place={value} aria-hidden="true">{placeLabel(value)}</span>
	{@render sparks(`${prefix}-burst`)}
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done iou-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="iou-win-art" aria-hidden="true">
			<span class="iou-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="iou-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="iou-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — In, on, under redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>In, on, under — mechanics</h1>
		<p>
			Learning goal: <strong>{m.inonunder_desc()}</strong> Existing shape: a round scene from
			<code>BatchSceneArt game="in-on-under" scene=&#123;scene&#125;</code>, the localized prompt
			<code>inonunder_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>), the hint
			<code>inonunder_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>) and the three localized place words
			<code>inonunder_in</code>, <code>inonunder_on</code>, <code>inonunder_under</code>
			(“{placeLabel('in')}”, “{placeLabel('on')}”, “{placeLabel('under')}”).
			<code> IN_ON_UNDER_LEVELS </code>
			sets each level's <code>scenes</code> and <code>options</code>; <code>pickRounds</code>
			deals <code>IN_ON_UNDER_ROUNDS</code> ({TOTAL_HONEY_PIPS}) rounds with shuffled options. This
			round prototypes three genuinely different mechanics over the same four demo boards mirroring
			the level ladder (levels 1, 4, 7, 10) and validated against
			<code> IN_ON_UNDER_LEVELS </code>/<code>pickRounds</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Playroom word cards</strong>
			— a sunny playroom with a window, curtains, a shelf of books, a hanging mobile, a plant, a patterned
			rug and Bunny as playmate; the round picture hangs in a wooden frame. Tap the word card that tells
			where it is: a honey ring closes round the card with an arrow badge ({PLACE_ARROW.in} in, {PLACE_ARROW.on}
			on, {PLACE_ARROW.under} under), a honey word tag pops, the card hops, 6 sparks fly and Bunny hops.
			<strong>B Bunny's kitchen places</strong>
			— a tiled kitchen with a sunny window, a shelf of jars, hanging pans, a wooden counter and Bunny
			as chef; the round picture sits on a recipe card. Instead of a word list, tap the place spot that
			says it (pot for in, table for on, under the stool for under — only the round's options appear):
			honey ring, arrow badge, word tag, 6 sparks and Bunny hop.
			<strong>C Bunny's bubble pond</strong>
			— a sunny pond garden with hills, clouds, lily pads, reeds and Bunny as pond keeper; the round picture
			floats on a lily-pad board. Tap a floating word bubble to pop it: honey ring, arrow badge, word
			tag, 6 sparks and Bunny hop. Every right answer plays localized
			<code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks and
			<code>playSfx('correct')</code>, then a 1040 ms honey-pip hold (the hold pip waits empty,
			fills after 140 ms, and the board advances when the hold ends); every wrong answer plays
			localized <code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock on the
			options (no fail state, misses counted). The 4th-board win card shows
			<code> &lt;Confetti /&gt; </code>
			(skipped under reduced motion), realistic apple + watermelon stickers in a dashed frame, 3 stars
			and Play again. Shared art only: <code>BatchSceneArt</code> (the 6 existing in-on-under
			scenes), <code>BunnyFace</code> (<code>face.happy</code>), <code>FruitArt</code>
			(apple + watermelon in the win frame) and <code>Confetti</code> — existing shared components and
			art keys, no new art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="In, on, under mechanics">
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
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.inonunder_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips iou-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip iou-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="iou-prompt">
					<span class="iou-prompt-text">{promptText}</span>
				</p>
				<p class="iou-hint">{hintText}</p>
				<p class="iou-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Playroom word cards ──────────────────────────────── -->
				<div
					class="iou-stage pw-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="pw-scene" aria-hidden="true">
							<span class="pw-floor"></span>
							<span class="pw-window">
								<i class="pw-sun"></i>
								<i class="pw-cloud pw-cloud-1"></i>
								<i class="pw-cloud pw-cloud-2"></i>
							</span>
							<span class="pw-curtain pw-curtain-l"></span>
							<span class="pw-curtain pw-curtain-r"></span>
							<span class="pw-mobile">
								<i class="pw-mobile-string"></i>
								<i class="pw-mobile-star pw-mobile-star-1"></i>
								<i class="pw-mobile-star pw-mobile-star-2"></i>
							</span>
							<span class="pw-shelf"></span>
							<span class="pw-books"><i></i><i></i><i></i></span>
							<span class="pw-plant">
								<i class="pw-pot"></i>
								<i class="pw-leaf pw-leaf-1"></i>
								<i class="pw-leaf pw-leaf-2"></i>
							</span>
							<span class="pw-rug"></span>
						</div>
						<div class="pw-bunny iou-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="pw-frame">
							<div class="pw-picture">
								<BatchSceneArt game="in-on-under" scene={current.scene} />
							</div>
						</div>
						<div
							class="pw-cards iou-options"
							role="group"
							aria-label={promptText}
							style={`--n:${current.options.length}`}
						>
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								<button
									type="button"
									class="iou-option pw-card"
									class:good={chosen}
									class:wrong={wrongActive && option === wrongValue}
									data-option={option}
									data-index={index}
									aria-label={placeLabel(option)}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="pw-card-word">{placeLabel(option)}</span>
									{#if chosen}
										{@render chosenBits(option, 'pw')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Bunny's kitchen places ───────────────────────────── -->
				<div
					class="iou-stage ks-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ks-scene" aria-hidden="true">
							<span class="ks-floor"></span>
							<span class="ks-window">
								<i class="ks-sun"></i>
								<i class="ks-cloud ks-cloud-1"></i>
							</span>
							<span class="ks-rail"></span>
							<span class="ks-pans">
								<i class="ks-pan ks-pan-1"></i><i class="ks-pan ks-pan-2"></i>
							</span>
							<span class="ks-shelf"></span>
							<span class="ks-jars"><i></i><i></i><i></i></span>
						</div>
						<div class="ks-bunny iou-bunny" class:hop={correct} aria-hidden="true">
							<span class="ks-hat"></span>
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="ks-frame">
							<div class="ks-picture">
								<BatchSceneArt game="in-on-under" scene={current.scene} />
							</div>
						</div>
						<div class="ks-counter">
							<div
								class="ks-spots iou-options"
								role="group"
								aria-label={promptText}
								style={`--n:${current.options.length}`}
							>
								{#each PLACE_ORDER as option (option)}
									{#if current.options.includes(option)}
										{@const chosen = correct && option === current.answer}
										<button
											type="button"
											class="iou-option ks-spot ks-spot-{option}"
											class:good={chosen}
											class:wrong={wrongActive && option === wrongValue}
											data-option={option}
											aria-label={placeLabel(option)}
											disabled={feedback !== null}
											onclick={() => answer(option)}
										>
											<span class="ks-icon ks-icon-{option}" aria-hidden="true"><i></i></span>
											<span class="ks-word">{placeLabel(option)}</span>
											{#if chosen}
												{@render chosenBits(option, 'ks')}
											{/if}
										</button>
									{/if}
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Bunny's bubble pond ──────────────────────────────── -->
				<div
					class="iou-stage bp-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="bp-scene" aria-hidden="true">
							<span class="bp-sun"></span>
							<span class="bp-cloud bp-cloud-1"></span>
							<span class="bp-cloud bp-cloud-2"></span>
							<span class="bp-hill bp-hill-1"></span>
							<span class="bp-hill bp-hill-2"></span>
							<span class="bp-water"></span>
							<span class="bp-lily bp-lily-1"></span>
							<span class="bp-lily bp-lily-2"></span>
							<span class="bp-lily bp-lily-3"></span>
							<span class="bp-reed bp-reed-1"></span>
							<span class="bp-reed bp-reed-2"></span>
						</div>
						<div class="bp-bunny iou-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="bp-board">
							<span class="bp-pad" aria-hidden="true"></span>
							<div class="bp-frame">
								<div class="bp-picture">
									<BatchSceneArt game="in-on-under" scene={current.scene} />
								</div>
							</div>
						</div>
						<div
							class="bp-bubbles iou-options"
							role="group"
							aria-label={promptText}
							style={`--n:${current.options.length}`}
						>
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								<button
									type="button"
									class="iou-option bp-bubble"
									class:good={chosen}
									class:wrong={wrongActive && option === wrongValue}
									data-option={option}
									data-index={index}
									aria-label={placeLabel(option)}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="bp-bubble-word">{placeLabel(option)}</span>
									{#if chosen}
										{@render chosenBits(option, 'bp')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback iou-feedback"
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
					<dt>Scene</dt>
					<dd data-state="scene">{statePanel.scene}</dd>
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

	<section class="proto-tray" aria-label="Shared art in In, on, under">
		<h2>
			Shared art reused
			<small>
				6 existing <code>batch.in-on-under.*</code> scenes via <code>BatchSceneArt</code>, the
				shared
				<code>BunnyFace</code>
				(<code>face.happy</code>) as playmate, chef and pond keeper, and the realistic apple +
				watermelon <code>FruitArt</code> stickers in the win frame — no new art keys or messages in this
				mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each TRAY_SCENES as scene, index (scene)}
				<figure class="cue-item" data-cue={scene} data-scene={scene}>
					<span class="cue-art cue-scene">
						<BatchSceneArt game="in-on-under" {scene} />
					</span>
					<figcaption>
						<code>{sceneArtKey(scene)}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-cue="face.happy">
				<span class="cue-art"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			{#each TRAY_FRUITS as fruit, index (fruit)}
				<figure class="cue-item" data-cue={`fruit.${fruit}`}>
					<span class="cue-art"><FruitArt {fruit} i={index} /></span>
					<figcaption>
						<code>fruit.{fruit}</code><small class="cue-shared">shared</small>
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
		padding-bottom: 4.6rem;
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
		padding: 1.05rem 1.15rem 0.9rem;
		min-width: 0;
	}

	.proto-kicker {
		margin: 0;
		font-size: 0.74rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: #b07a3a;
		text-align: center;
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

	.iou-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.iou-pips .iou-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.iou-pips .iou-pip.full {
		transform: scale(1.12);
	}

	.iou-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.iou-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.iou-helper {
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

	.iou-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.iou-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared mechanics ─────────────────────────────────────────────────── */
	.iou-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.iou-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.iou-options {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(var(--n, 3), minmax(0, 1fr));
		gap: clamp(0.35rem, 1.4vw, 0.7rem);
		align-items: center;
		justify-items: center;
		width: 100%;
	}

	.iou-option {
		position: relative;
		display: grid;
		place-items: center;
		min-width: 0;
		min-height: 3rem;
		padding: 0;
		border: none;
		background: transparent;
		color: inherit;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.iou-option:disabled {
		cursor: default;
	}

	.iou-option.good {
		z-index: 5;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: iou-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.iou-option.wrong {
		z-index: 5;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: iou-wobble 420ms ease-in-out 1;
	}

	@keyframes iou-option-hop {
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
			transform: translateY(-0.18rem) scale(1.03);
		}
	}

	@keyframes iou-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-5deg);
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

	.iou-arrow {
		position: absolute;
		top: -0.42rem;
		right: -0.42rem;
		z-index: 6;
		display: grid;
		place-items: center;
		min-width: 1.6rem;
		height: 1.6rem;
		padding: 0 0.3rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.95rem;
		font-weight: 800;
		line-height: 1;
		letter-spacing: 0.04em;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: iou-arrow-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes iou-arrow-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.iou-label {
		position: absolute;
		left: 50%;
		top: calc(100% + 0.18rem);
		z-index: 6;
		transform: translateX(-50%);
		padding: 0.14rem 0.48rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.66rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.18rem 0.4rem rgba(140, 90, 20, 0.22);
		pointer-events: none;
		animation: iou-label-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes iou-label-pop {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(0.3rem) scale(0.65);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	.iou-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.iou-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: iou-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.iou-spark:nth-child(2n) {
		background: #ffd166;
	}

	.iou-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes iou-spark-fly {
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

	.iou-feedback {
		margin: 0.35rem 0 0.1rem;
		font-size: 1.3rem;
		line-height: 1.3;
	}

	.iou-bunny {
		position: absolute;
		z-index: 3;
	}

	.iou-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pw-bunny.hop,
	.ks-bunny.hop,
	.bp-bunny.hop {
		animation: iou-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes iou-bunny-hop {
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
	@keyframes iou-sun-pulse {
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

	@keyframes iou-cloud-drift {
		from {
			transform: translateX(-0.45rem);
		}
		to {
			transform: translateX(0.55rem);
		}
	}

	@keyframes iou-mobile-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(4deg);
		}
	}

	@keyframes iou-pan-sway {
		0%,
		100% {
			transform: rotate(-3deg);
		}
		50% {
			transform: rotate(3deg);
		}
	}

	@keyframes iou-bubble-float {
		from {
			transform: translateY(0.16rem);
		}
		to {
			transform: translateY(-0.2rem);
		}
	}

	@keyframes iou-reed-sway {
		0%,
		100% {
			transform: rotate(-3deg);
		}
		50% {
			transform: rotate(4deg);
		}
	}

	/* ── A — Playroom word cards (pw-) ────────────────────────────────────── */
	.pw-stage {
		background:
			repeating-linear-gradient(
				90deg,
				rgba(245, 166, 35, 0.08) 0 1.4rem,
				transparent 1.4rem 2.8rem
			),
			linear-gradient(180deg, #fff4e2 0%, #ffe9cf 100%);
		padding: 0.45rem 0.55rem 0.6rem;
	}

	.pw-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.pw-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 6.8rem;
		background:
			repeating-linear-gradient(90deg, rgba(120, 72, 28, 0.14) 0 2px, transparent 2px 4.6rem),
			linear-gradient(180deg, #e2b077, #cf9757);
		box-shadow: inset 0 0.22rem 0 rgba(255, 240, 220, 0.55);
	}

	.pw-window {
		position: absolute;
		top: 0.95rem;
		left: 1.05rem;
		width: 4.4rem;
		height: 4.4rem;
		border-radius: 0.75rem;
		border: 0.3rem solid #fffdf7;
		background: linear-gradient(180deg, #9fd4fb 0%, #d9f0ff 70%, #eaf8e1 100%);
		box-shadow:
			0 0.25rem 0.5rem rgba(80, 120, 160, 0.22),
			inset 0 0 0 2px rgba(120, 190, 235, 0.35);
		overflow: hidden;
	}

	.pw-window::before,
	.pw-window::after {
		content: '';
		position: absolute;
		background: #fffdf7;
		z-index: 3;
	}

	.pw-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.2rem;
		transform: translateX(-50%);
	}

	.pw-window::after {
		top: 50%;
		left: 0;
		right: 0;
		height: 0.2rem;
		transform: translateY(-50%);
	}

	.pw-sun {
		position: absolute;
		top: 0.34rem;
		right: 0.42rem;
		z-index: 1;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.7rem rgba(255, 210, 74, 0.75);
		animation: iou-sun-pulse 3.6s ease-in-out infinite;
	}

	.pw-cloud {
		position: absolute;
		z-index: 2;
		width: 1.7rem;
		height: 0.55rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		box-shadow:
			0.5rem 0.15rem 0 -0.08rem #ffffff,
			-0.45rem 0.15rem 0 -0.1rem #ffffff;
		animation: iou-cloud-drift 9s ease-in-out infinite alternate;
	}

	.pw-cloud-1 {
		top: 1.1rem;
		left: 0.35rem;
	}

	.pw-cloud-2 {
		top: 2.55rem;
		left: 1.75rem;
		width: 1.25rem;
		height: 0.42rem;
		animation-duration: 12s;
		animation-direction: alternate-reverse;
	}

	.pw-curtain {
		position: absolute;
		top: 0.72rem;
		width: 0.92rem;
		height: 4.85rem;
		z-index: 2;
		background: linear-gradient(90deg, #f28b7f, #e4574f);
		clip-path: polygon(0 0, 100% 0, 82% 100%, 18% 100%);
		border-radius: 0.45rem 0.45rem 0.9rem 0.9rem;
		opacity: 0.95;
	}

	.pw-curtain::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0.5rem;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #ffd24a;
		transform: translateX(-50%);
		box-shadow: 0 0.32rem 0 #ffd24a;
	}

	.pw-curtain-l {
		left: 0.78rem;
	}

	.pw-curtain-r {
		left: 4.94rem;
	}

	.pw-mobile {
		position: absolute;
		top: 0.15rem;
		left: calc(50% + 0.2rem);
		width: 3.4rem;
		height: 2.1rem;
		z-index: 2;
		transform-origin: 50% 0;
		animation: iou-mobile-sway 4.2s ease-in-out infinite;
	}

	.pw-mobile-string {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 0.95rem;
		background: #b98a5a;
		transform: translateX(-50%);
	}

	.pw-mobile-star {
		position: absolute;
		top: 0.82rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 0.18rem;
		background: #f5a623;
		transform: rotate(45deg);
		box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.45);
	}

	.pw-mobile-star-1 {
		left: 0.12rem;
		margin-top: 0.55rem;
		background: #5aa9e6;
	}

	.pw-mobile-star-2 {
		right: 0.12rem;
		background: #e4574f;
	}

	.pw-shelf {
		position: absolute;
		top: 2.6rem;
		right: 1.05rem;
		width: 5.4rem;
		height: 0.46rem;
		border-radius: 0.22rem;
		z-index: 2;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.16rem 0 #8a5726;
	}

	.pw-shelf::before,
	.pw-shelf::after {
		content: '';
		position: absolute;
		top: 0.42rem;
		width: 0.34rem;
		height: 0.85rem;
		border-radius: 0 0 0.26rem 0.26rem;
		background: #a86d34;
	}

	.pw-shelf::before {
		left: 0.5rem;
	}

	.pw-shelf::after {
		right: 0.5rem;
	}

	.pw-books {
		position: absolute;
		top: 1.5rem;
		right: 1.55rem;
		z-index: 3;
		display: flex;
		align-items: flex-end;
		gap: 0.18rem;
	}

	.pw-books i {
		display: block;
		width: 0.66rem;
		border-radius: 0.16rem 0.16rem 0 0;
		box-shadow: inset -0.12rem 0 0 rgba(0, 0, 0, 0.12);
	}

	.pw-books i:nth-child(1) {
		height: 1.05rem;
		background: #e4574f;
	}

	.pw-books i:nth-child(2) {
		height: 0.8rem;
		background: #5aa9e6;
		width: 0.54rem;
	}

	.pw-books i:nth-child(3) {
		height: 1.18rem;
		background: #6aa84f;
		width: 0.74rem;
	}

	.pw-plant {
		position: absolute;
		top: 6.15rem;
		right: 1.25rem;
		width: 2.7rem;
		height: 3.85rem;
		z-index: 2;
		display: block;
	}

	.pw-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.65rem;
		height: 1.35rem;
		transform: translateX(-50%);
		border-radius: 0.2rem 0.2rem 0.7rem 0.7rem;
		background: linear-gradient(180deg, #e08a5b, #c26a44);
		box-shadow: inset 0 0.2rem 0 rgba(255, 230, 210, 0.45);
	}

	.pw-leaf {
		position: absolute;
		bottom: 1.22rem;
		width: 1.15rem;
		height: 1.9rem;
		border-radius: 999px 0 999px 0;
		background: linear-gradient(140deg, #8fcf7d, #5da85f);
		transform-origin: 50% 100%;
	}

	.pw-leaf-1 {
		left: 0.25rem;
		transform: rotate(-24deg);
	}

	.pw-leaf-2 {
		right: 0.25rem;
		transform: rotate(24deg) scaleX(-1);
		background: linear-gradient(220deg, #8fcf7d, #6bb86c);
	}

	.pw-rug {
		position: absolute;
		left: 0.75rem;
		right: 0.75rem;
		bottom: 0.32rem;
		height: 5.3rem;
		border-radius: 1.6rem;
		z-index: 0;
		background:
			repeating-linear-gradient(90deg, #f0b0a5 0 0.75rem, #fff3e0 0.75rem 1.5rem), #fff3e0;
		opacity: 0.9;
		box-shadow:
			inset 0 0 0 0.28rem #e7a99d,
			0 0.2rem 0.45rem rgba(120, 80, 40, 0.18);
	}

	.pw-bunny {
		top: 8.45rem;
		left: calc(50% - 8.35rem);
		width: 3.8rem;
		height: 3.8rem;
		z-index: 4;
	}

	.pw-frame {
		position: relative;
		z-index: 3;
		width: 12.6rem;
		margin: 0.35rem auto 0;
		padding: 0.45rem;
		border-radius: 1rem;
		border: 0.28rem solid #c58a4d;
		background: #fffdf7;
		box-shadow:
			0 0 0 0.14rem #8a5726,
			0 0.45rem 0.8rem rgba(80, 50, 20, 0.26);
	}

	.pw-frame::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.85rem;
		width: 0.4rem;
		height: 0.6rem;
		border-radius: 50%;
		background: #8a5726;
		transform: translateX(-50%);
		box-shadow: 0 0 0 0.12rem rgba(255, 253, 247, 0.65);
	}

	.pw-picture {
		position: relative;
		border-radius: 0.6rem;
		overflow: hidden;
		background: #f4f9ff;
		aspect-ratio: 1;
	}

	.pw-picture :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.pw-cards {
		max-width: 31rem;
		margin: 0.2rem auto 0;
		padding: 0.55rem 0.15rem 1.95rem;
	}

	.pw-card {
		width: 100%;
		min-height: 3.8rem;
		border-radius: 0.9rem;
		border: 0.16rem solid #e3b877;
		background: linear-gradient(180deg, #fffdf7 0%, #ffedcf 100%);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.85),
			0 0.26rem 0 #d19a55,
			0 0.42rem 0.6rem rgba(120, 80, 30, 0.18);
	}

	.pw-card-word {
		display: block;
		padding: 0.2rem 0.25rem;
		font-size: clamp(0.98rem, 2.4vw, 1.24rem);
		font-weight: 800;
		line-height: 1.15;
		color: #7a4b16;
		letter-spacing: 0.01em;
	}

	/* ── B — Bunny's kitchen places (ks-) ─────────────────────────────────── */
	.ks-stage {
		background:
			radial-gradient(circle at 84% 8%, rgba(255, 233, 170, 0.6), transparent 32%),
			repeating-linear-gradient(0deg, rgba(90, 169, 230, 0.13) 0 2px, transparent 2px 2.1rem),
			repeating-linear-gradient(90deg, rgba(90, 169, 230, 0.13) 0 2px, transparent 2px 2.1rem),
			linear-gradient(180deg, #eef9ff 0%, #e4f4ff 58%, #f6d7a8 58%, #e7b97c 100%);
		padding: 0.45rem 0.55rem 0.6rem;
	}

	.ks-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.ks-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 5.4rem;
		background:
			repeating-linear-gradient(90deg, rgba(120, 72, 28, 0.14) 0 2px, transparent 2px 4.2rem),
			linear-gradient(180deg, #e7b97c, #d4a062);
		box-shadow: inset 0 0.2rem 0 rgba(255, 240, 220, 0.5);
	}

	.ks-window {
		position: absolute;
		top: 0.85rem;
		left: 0.95rem;
		width: 4.1rem;
		height: 3.75rem;
		border-radius: 2rem 2rem 0.6rem 0.6rem;
		border: 0.28rem solid #fffdf7;
		background: linear-gradient(180deg, #a6d8fb 0%, #e2f4ff 72%, #e7f7da 100%);
		box-shadow:
			0 0.25rem 0.5rem rgba(80, 120, 160, 0.2),
			inset 0 0 0 2px rgba(120, 190, 235, 0.32);
		overflow: hidden;
	}

	.ks-window::before,
	.ks-window::after {
		content: '';
		position: absolute;
		background: #fffdf7;
		z-index: 3;
	}

	.ks-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.18rem;
		transform: translateX(-50%);
	}

	.ks-window::after {
		top: 54%;
		left: 0;
		right: 0;
		height: 0.18rem;
		transform: translateY(-50%);
	}

	.ks-sun {
		position: absolute;
		top: 0.45rem;
		right: 0.42rem;
		z-index: 1;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.7rem rgba(255, 210, 74, 0.75);
		animation: iou-sun-pulse 3.6s ease-in-out infinite;
	}

	.ks-cloud {
		position: absolute;
		z-index: 2;
		width: 1.5rem;
		height: 0.5rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		box-shadow:
			0.42rem 0.14rem 0 -0.07rem #ffffff,
			-0.38rem 0.14rem 0 -0.09rem #ffffff;
		animation: iou-cloud-drift 10s ease-in-out infinite alternate;
	}

	.ks-cloud-1 {
		top: 1.55rem;
		left: 0.3rem;
	}

	.ks-rail {
		position: absolute;
		top: 0.62rem;
		right: 0.95rem;
		width: 5.4rem;
		height: 0.2rem;
		border-radius: 999px;
		z-index: 2;
		background: linear-gradient(180deg, #b98a5a, #8a6340);
	}

	.ks-pans {
		position: absolute;
		top: 0.72rem;
		right: 1.55rem;
		z-index: 2;
		display: flex;
		gap: 1.05rem;
		transform-origin: 50% 0;
		animation: iou-pan-sway 3.8s ease-in-out infinite;
	}

	.ks-pan {
		position: relative;
		display: block;
		width: 1.35rem;
		height: 1.45rem;
		border-radius: 0.2rem 0.2rem 0.75rem 0.75rem;
		background: linear-gradient(180deg, #6d7f8f, #4b5a68);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.35);
	}

	.ks-pan::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 0.16rem;
		height: 0.42rem;
		background: #7c654b;
		transform: translateX(-50%);
	}

	.ks-pan-2 {
		width: 1.05rem;
		height: 1.15rem;
		background: linear-gradient(180deg, #d98b6a, #b56244);
	}

	.ks-shelf {
		position: absolute;
		top: 4.5rem;
		right: 0.95rem;
		width: 5.4rem;
		height: 0.42rem;
		border-radius: 0.2rem;
		z-index: 2;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.14rem 0 #8a5726;
	}

	.ks-jars {
		position: absolute;
		top: 3.2rem;
		right: 1.25rem;
		z-index: 3;
		display: flex;
		align-items: flex-end;
		gap: 0.34rem;
	}

	.ks-jars i {
		display: block;
		width: 1rem;
		height: 1.3rem;
		border-radius: 0.28rem 0.28rem 0.4rem 0.4rem;
		background: linear-gradient(180deg, #fffdf7 0 22%, #f5b06c 22% 100%);
		border: 1.5px solid rgba(140, 90, 40, 0.35);
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.6);
	}

	.ks-jars i:nth-child(2) {
		height: 1.1rem;
		background: linear-gradient(180deg, #fffdf7 0 22%, #e7827a 22% 100%);
	}

	.ks-jars i:nth-child(3) {
		height: 1.42rem;
		background: linear-gradient(180deg, #fffdf7 0 22%, #8fbf7d 22% 100%);
	}

	.ks-bunny {
		top: 7.9rem;
		right: calc(50% - 8.95rem);
		width: 3.9rem;
		height: 3.9rem;
		z-index: 4;
	}

	.ks-hat {
		position: absolute;
		left: 50%;
		top: -0.62rem;
		z-index: 2;
		width: 1.65rem;
		height: 1.15rem;
		border-radius: 0.8rem 0.8rem 0.3rem 0.3rem;
		background: #fffdf7;
		transform: translateX(-50%) rotate(-4deg);
		box-shadow:
			-0.32rem 0.12rem 0 -0.04rem #fffdf7,
			0.32rem 0.12rem 0 -0.04rem #fffdf7,
			0 0.2rem 0 rgba(150, 110, 60, 0.24);
	}

	.ks-frame {
		position: relative;
		z-index: 3;
		width: 12.6rem;
		margin: 0.6rem auto 0;
		padding: 0.45rem 0.45rem 0.3rem;
		border-radius: 1rem;
		border: 2px solid #e3b877;
		background: #fffdf7;
		box-shadow:
			0 0.32rem 0 #d19a55,
			0 0.55rem 0.8rem rgba(100, 65, 25, 0.2);
	}

	.ks-frame::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.55rem;
		width: 1.7rem;
		height: 0.52rem;
		border-radius: 0.26rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		transform: translateX(-50%);
		box-shadow: 0 0.12rem 0 #8a5726;
	}

	.ks-picture {
		position: relative;
		border-radius: 0.6rem;
		overflow: hidden;
		background: #f7fbff;
		aspect-ratio: 1;
	}

	.ks-picture :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.ks-counter {
		position: relative;
		z-index: 3;
		max-width: 34rem;
		margin: 0.7rem auto 0;
		padding: 0.5rem 0.4rem 0.15rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #e2ad6d 0%, #cf9658 60%, #bd8245 100%);
		box-shadow:
			0 0.36rem 0 #94623a,
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.55);
	}

	.ks-spots {
		padding: 0.1rem 0 1.85rem;
		align-items: stretch;
	}

	.ks-spot {
		width: 100%;
		min-height: 5.35rem;
		padding: 0.36rem 0.2rem 0.32rem;
		grid-template-rows: 1fr auto;
		gap: 0.18rem;
		border-radius: 0.9rem;
		border: 2px solid #f1d9b4;
		background: linear-gradient(180deg, #fffdf7 0%, #fff2dd 100%);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.9),
			0 0.22rem 0.35rem rgba(80, 45, 15, 0.22);
	}

	.ks-icon {
		position: relative;
		display: block;
		width: 2.8rem;
		height: 2.45rem;
	}

	.ks-icon i {
		position: absolute;
		display: block;
	}

	.ks-icon-in::before {
		content: '';
		position: absolute;
		left: 12%;
		right: 12%;
		bottom: 6%;
		height: 56%;
		border-radius: 0.3rem 0.3rem 0.9rem 0.9rem;
		background: linear-gradient(180deg, #8fc7c2, #5aa39e);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.45);
	}

	.ks-icon-in::after {
		content: '';
		position: absolute;
		left: 4%;
		right: 4%;
		top: 34%;
		height: 18%;
		border-radius: 0.3rem;
		background: #468f8a;
		box-shadow:
			-0.16rem 0 0 0.04rem #468f8a,
			0.16rem 0 0 0.04rem #468f8a;
	}

	.ks-icon-in i {
		left: 22%;
		top: 10%;
		width: 42%;
		height: 16%;
		border-radius: 0.2rem;
		background: #e3b877;
		transform: rotate(-18deg);
	}

	.ks-icon-on::before {
		content: '';
		position: absolute;
		left: 4%;
		right: 4%;
		top: 40%;
		height: 16%;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.12rem 0 #8a5726;
	}

	.ks-icon-on::after {
		content: '';
		position: absolute;
		left: 20%;
		right: 20%;
		top: 58%;
		bottom: 6%;
		border-left: 0.24rem solid #a86d34;
		border-right: 0.24rem solid #a86d34;
		box-sizing: border-box;
	}

	.ks-icon-on i {
		left: 34%;
		top: 28%;
		width: 32%;
		height: 14%;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: inset 0 0.08rem 0 rgba(255, 255, 255, 0.5);
	}

	.ks-icon-under::before {
		content: '';
		position: absolute;
		left: 4%;
		right: 4%;
		top: 24%;
		height: 15%;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.12rem 0 #8a5726;
	}

	.ks-icon-under::after {
		content: '';
		position: absolute;
		left: 20%;
		right: 20%;
		top: 41%;
		bottom: 6%;
		border-left: 0.24rem solid #a86d34;
		border-right: 0.24rem solid #a86d34;
		box-sizing: border-box;
	}

	.ks-icon-under i {
		left: 50%;
		bottom: 9%;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 30%, #ffd0d0, #e4574f 68%, #b93a34);
		transform: translateX(-50%);
	}

	.ks-word {
		display: block;
		padding: 0 0.12rem;
		font-size: clamp(0.96rem, 2.3vw, 1.18rem);
		font-weight: 800;
		line-height: 1.1;
		color: #7a4b16;
	}

	/* ── C — Bunny's bubble pond (bp-) ────────────────────────────────────── */
	.bp-stage {
		background:
			radial-gradient(circle at 82% 9%, rgba(255, 235, 160, 0.75), transparent 30%),
			linear-gradient(
				180deg,
				#bfe6ff 0%,
				#e1f4ff 26%,
				#cdeccb 40%,
				#93cf7f 52%,
				#5db4d9 62%,
				#3f9bc6 100%
			);
		padding: 0.45rem 0.55rem 0.6rem;
	}

	.bp-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.bp-sun {
		position: absolute;
		top: 0.7rem;
		right: 2.4rem;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.2rem rgba(255, 210, 74, 0.75);
		animation: iou-sun-pulse 3.6s ease-in-out infinite;
	}

	.bp-cloud {
		position: absolute;
		width: 3.1rem;
		height: 0.85rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			0.95rem 0.26rem 0 -0.14rem #ffffff,
			-0.8rem 0.26rem 0 -0.2rem #ffffff;
		animation: iou-cloud-drift 11s ease-in-out infinite alternate;
	}

	.bp-cloud-1 {
		top: 0.85rem;
		left: 12%;
	}

	.bp-cloud-2 {
		top: 1.9rem;
		left: 38%;
		width: 2.1rem;
		height: 0.62rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.bp-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.bp-hill-1 {
		top: 2.55rem;
		left: -10%;
		width: 60%;
		height: 4.2rem;
		background: #a6d98f;
	}

	.bp-hill-2 {
		top: 2.2rem;
		right: -12%;
		width: 66%;
		height: 4.6rem;
		background: #8fcd7c;
	}

	.bp-water {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 6.4rem;
		background:
			repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.16) 0 2px, transparent 2px 1.15rem),
			linear-gradient(180deg, rgba(93, 180, 217, 0.2), rgba(40, 130, 175, 0.35));
	}

	.bp-lily {
		position: absolute;
		width: 2.5rem;
		height: 0.78rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #9fd688, #63ac62 72%, #4a8f52);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.35),
			0 0.16rem 0.25rem rgba(20, 80, 100, 0.22);
		z-index: 1;
	}

	.bp-lily::after {
		content: '';
		position: absolute;
		right: 0.55rem;
		top: 50%;
		width: 0.75rem;
		height: 0.16rem;
		background: #57b3d6;
		border-radius: 999px;
		transform: translateY(-50%) rotate(18deg);
	}

	.bp-lily-1 {
		left: 6%;
		bottom: 1.5rem;
	}

	.bp-lily-2 {
		right: 7%;
		bottom: 3.4rem;
		width: 2rem;
		height: 0.64rem;
	}

	.bp-lily-3 {
		left: 42%;
		bottom: 0.85rem;
		width: 1.8rem;
		height: 0.58rem;
	}

	.bp-reed {
		position: absolute;
		bottom: 5.6rem;
		width: 0.3rem;
		height: 3.5rem;
		border-radius: 999px;
		z-index: 2;
		background: linear-gradient(180deg, #5b9a55, #3f7c48);
		transform-origin: 50% 100%;
		animation: iou-reed-sway 3.4s ease-in-out infinite;
	}

	.bp-reed::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.15rem;
		width: 0.62rem;
		height: 1.25rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #a86d3e, #7c4b25);
		transform: translateX(-50%);
	}

	.bp-reed::after {
		content: '';
		position: absolute;
		left: 0.2rem;
		top: 1.3rem;
		width: 1.2rem;
		height: 0.34rem;
		border-radius: 999px 0 999px 0;
		background: #6fb367;
		transform: rotate(-24deg);
		transform-origin: 0 50%;
	}

	.bp-reed-1 {
		right: 1.05rem;
	}

	.bp-reed-2 {
		right: 1.85rem;
		height: 2.9rem;
		bottom: 5.9rem;
		animation-delay: -1.4s;
	}

	.bp-bunny {
		top: 5.55rem;
		left: calc(50% - 9.55rem);
		width: 3.9rem;
		height: 3.9rem;
		z-index: 4;
	}

	.bp-board {
		position: relative;
		z-index: 3;
		width: fit-content;
		margin: 2.45rem auto 0;
	}

	.bp-pad {
		position: absolute;
		left: -1.35rem;
		right: -1.35rem;
		bottom: -0.85rem;
		height: 2.5rem;
		border-radius: 50%;
		z-index: -1;
		background: radial-gradient(circle at 42% 34%, #9fd688, #63ac62 70%, #4a8f52);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.35),
			0 0.3rem 0.5rem rgba(20, 80, 100, 0.22);
	}

	.bp-frame {
		position: relative;
		width: 12.6rem;
		padding: 0.45rem;
		border-radius: 1.1rem;
		border: 2px solid #cfe7bd;
		background: #fffdf7;
		box-shadow:
			0 0.35rem 0 rgba(63, 130, 70, 0.35),
			0 0.6rem 0.9rem rgba(30, 90, 110, 0.2);
	}

	.bp-picture {
		position: relative;
		border-radius: 0.65rem;
		overflow: hidden;
		background: #f4f9ff;
		aspect-ratio: 1;
	}

	.bp-picture :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.bp-bubbles {
		margin-top: 0.45rem;
		padding: 0.7rem 0.35rem 1.95rem;
		align-items: center;
	}

	.bp-bubble {
		width: 100%;
		max-width: 5.8rem;
		aspect-ratio: 1;
		justify-self: center;
		border-radius: 50%;
		border: 0.16rem solid rgba(255, 255, 255, 0.88);
		background: radial-gradient(
			circle at 32% 28%,
			rgba(255, 255, 255, 0.96) 0%,
			rgba(214, 240, 255, 0.86) 44%,
			rgba(140, 204, 238, 0.78) 100%
		);
		box-shadow:
			inset -0.35rem -0.45rem 0 rgba(90, 169, 230, 0.2),
			inset 0.3rem 0.35rem 0.5rem rgba(255, 255, 255, 0.75),
			0 0.3rem 0.6rem rgba(20, 90, 120, 0.24);
		animation: iou-bubble-float 3.2s ease-in-out infinite alternate;
	}

	.bp-bubble:nth-child(2) {
		animation-delay: -1.1s;
		animation-duration: 3.6s;
	}

	.bp-bubble:nth-child(3) {
		animation-delay: -2s;
		animation-duration: 3s;
	}

	.bp-bubble-word {
		display: block;
		padding: 0 0.2rem;
		font-size: clamp(0.94rem, 2.3vw, 1.14rem);
		font-weight: 800;
		line-height: 1.1;
		color: #1f5f7d;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.iou-win-art {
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

	.iou-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.iou-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.iou-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.iou-win-stars span:nth-child(2) {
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
		font-size: 0.8rem;
		border-bottom: 1px dashed #f0e2cc;
		padding-bottom: 0.22rem;
	}

	.proto-state dt {
		color: var(--ink-soft);
	}

	.proto-state dd {
		margin: 0;
		font-weight: 700;
		text-align: right;
		word-break: break-word;
	}

	.proto-reset {
		width: 100%;
		margin-top: 0.7rem;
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
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.6rem;
		max-width: 30rem;
		margin: 0 auto;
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

	.cue-scene :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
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
		width: 2.1rem;
		height: 2.1rem;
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
		width: 1.65rem;
		height: 1.65rem;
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
		.proto-tabs {
			gap: 0.4rem;
		}

		.proto-tab {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.3rem;
			padding: 0.5rem 0.55rem;
			min-height: 2.75rem;
		}

		.proto-tab-copy strong {
			font-size: 0.8rem;
		}

		.proto-tab-copy small {
			font-size: 0.66rem;
		}

		.proto-play-card {
			padding: 0.95rem 0.8rem 0.85rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.iou-prompt {
			font-size: 1.32rem;
		}

		.iou-helper {
			font-size: 0.84rem;
		}

		.iou-stage {
			border-radius: 1.15rem;
		}

		.pw-stage,
		.ks-stage,
		.bp-stage {
			padding: 0.3rem 0.45rem 0.6rem;
		}

		.pw-card {
			border-radius: 0.75rem;
		}

		.iou-label {
			font-size: 0.6rem;
			padding: 0.12rem 0.36rem;
		}

		.iou-arrow {
			min-width: 1.4rem;
			height: 1.4rem;
			font-size: 0.82rem;
		}

		.pw-window {
			top: 0.75rem;
			left: 0.55rem;
			width: 3.5rem;
			height: 3.6rem;
		}

		.pw-curtain {
			top: 0.55rem;
			width: 0.72rem;
			height: 4rem;
		}

		.pw-curtain-l {
			left: 0.32rem;
		}

		.pw-curtain-r {
			left: 3.6rem;
		}

		.pw-mobile {
			left: calc(50% - 0.1rem);
			width: 2.7rem;
		}

		.pw-shelf {
			right: 0.6rem;
			width: 4.5rem;
			top: 2.35rem;
		}

		.pw-books {
			right: 1rem;
			top: 1.3rem;
		}

		.pw-plant {
			right: 0.65rem;
			top: 6.1rem;
			transform: scale(0.86);
			transform-origin: 50% 100%;
		}

		.pw-floor {
			height: 6.5rem;
		}

		.pw-rug {
			left: 0.45rem;
			right: 0.45rem;
		}

		.pw-frame,
		.ks-frame,
		.bp-frame {
			width: 8.6rem;
		}

		.pw-picture :global(.batch-scene-art),
		.ks-picture :global(.batch-scene-art),
		.bp-picture :global(.batch-scene-art) {
			width: 100%;
			height: 100%;
		}

		.pw-bunny {
			top: 6rem;
			left: calc(50% - 6.25rem);
			width: 3.2rem;
			height: 3.2rem;
		}

		.pw-cards {
			padding: 0.5rem 0.05rem 1.85rem;
		}

		.pw-card {
			min-height: 3.5rem;
		}

		.ks-window {
			top: 0.7rem;
			left: 0.5rem;
			width: 3.4rem;
			height: 3.3rem;
		}

		.ks-rail {
			right: 0.5rem;
			width: 4.6rem;
		}

		.ks-pans {
			right: 0.95rem;
			gap: 0.8rem;
		}

		.ks-shelf {
			right: 0.5rem;
			width: 4.6rem;
			top: 4.1rem;
		}

		.ks-jars {
			right: 0.75rem;
			top: 2.85rem;
		}

		.ks-frame {
			margin-top: 0.55rem;
		}

		.ks-bunny {
			top: 5.6rem;
			right: calc(50% - 6.55rem);
			width: 3.3rem;
			height: 3.3rem;
		}

		.ks-counter {
			margin-top: 0.6rem;
			padding: 0.42rem 0.32rem 0.12rem;
		}

		.ks-spot {
			min-height: 5rem;
			padding: 0.3rem 0.12rem 0.28rem;
		}

		.ks-icon {
			transform: scale(0.9);
		}

		.bp-sun {
			top: 0.6rem;
			right: 1.4rem;
			width: 1.8rem;
			height: 1.8rem;
		}

		.bp-cloud-1 {
			left: 9%;
		}

		.bp-cloud-2 {
			left: 38%;
		}

		.bp-board {
			margin-top: 2.2rem;
		}

		.bp-bunny {
			top: 5.45rem;
			left: calc(50% - 7.05rem);
			width: 3.2rem;
			height: 3.2rem;
		}

		.bp-reed-1 {
			right: 0.7rem;
		}

		.bp-reed-2 {
			right: 1.35rem;
		}

		.bp-pad {
			left: -1rem;
			right: -1rem;
			height: 2.1rem;
		}

		.bp-bubbles {
			margin-top: 0.35rem;
			padding: 0.65rem 0.15rem 1.85rem;
		}

		.bp-bubble {
			max-width: 4.9rem;
		}

		.iou-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.cue-grid {
			gap: 0.4rem;
		}

		.proto-switcher {
			gap: 0.25rem;
			padding: 0.3rem 0.35rem;
			font-size: 0.74rem;
		}

		.proto-switcher-arrow,
		.proto-switcher-tab {
			width: 2.75rem;
			height: 2.75rem;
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
		.proto-shell :global(.idle-bob-btn),
		.proto-shell :global(.batch-scene-art),
		.proto-shell :global(.batch-scene-art *),
		.pw-sun,
		.pw-cloud,
		.pw-mobile,
		.pw-bunny.hop,
		.ks-sun,
		.ks-cloud,
		.ks-pans,
		.ks-bunny.hop,
		.bp-sun,
		.bp-cloud,
		.bp-reed,
		.bp-bubble,
		.bp-bunny.hop,
		.iou-option.good,
		.iou-option.wrong,
		.iou-arrow,
		.iou-label,
		.iou-burst,
		.iou-spark,
		.iou-win-art,
		.iou-win-cue :global(svg) {
			animation: none !important;
		}

		.iou-burst {
			display: none !important;
		}

		.iou-option.good,
		.iou-option.wrong,
		.pw-bunny.hop,
		.ks-bunny.hop,
		.bp-bunny.hop {
			transform: none !important;
		}
	}
</style>
