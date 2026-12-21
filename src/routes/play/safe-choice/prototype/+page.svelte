<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Safe or not redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared SafeChoiceArt (6
	 * street scenes), BunnyFace (face.happy), FruitArt (apple + watermelon) and
	 * Confetti:
	 *   A Crossing guard signs (cg-) — kerb, zebra crossing and two road signs.
	 *   B Safety lanes (sl-) — a fork with a Safe lane and a Not safe lane.
	 *   C Traffic light verdict (tl-) — scene in a hood beside two signal lamps.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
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
		type PrototypeMechanicKey,
		type SafeChoiceDemoBoard
	} from '#lib/safe-choice-prototype.js';
	import { SAFE_CHOICE_ROUNDS, type SafeChoiceId } from '#lib/safe-choice.js';
	import { playSfx } from '#lib/sound.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import SafeChoiceArt from '#lib/components/SafeChoiceArt.svelte';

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
	const BUNTING = Array.from({ length: 5 }, (_, i) => i);

	const freshPips = () => Array.from({ length: TOTAL_HONEY_PIPS }, () => false);

	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/safe-choice', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(freshPips());
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<SafeChoiceId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');

	function labelFor(value: SafeChoiceId): string {
		return value === 'safe' ? m.safe_safe() : m.safe_unsafe();
	}

	const helperText = $derived(
		correct ? m.correctTap() : wrongActive ? active.helperWrong : active.helperIdle
	);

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
		pips = freshPips();
		done = false;
		feedback = null;
		picked = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(option: SafeChoiceId): void {
		if (!alive || done || feedback !== null) return;
		if (option === current.answer) {
			picked = option;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			picked = option;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
			});
		}
	}

	// ── Switcher + URL ──────────────────────────────────────────────────────
	let hydrated = $state(false);
	onMount(() => {
		try {
			const variant = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(variant) && variant !== iteration) {
				iteration = variant;
				start();
			}
		} catch {
			// keep default A if the URL cannot be read
		}
		hydrated = true;
	});

	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			// URL sync is a dev convenience only
		}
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
	function boardSummary(b: SafeChoiceDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} / ${b.answer} / options ${b.options.join('/')} → #${b.answerIndex + 1}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${m.safe_prompt()} → ${labelFor(current.answer)}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Picked ${labelFor(picked)} ✓`
				: wrongActive && picked !== null
					? `Picked ${labelFor(picked)} ✗`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="sc-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="sc-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done sc-done" data-variant={cfg.key}>
		<Confetti />
		<div class="sc-win-art" aria-hidden="true">
			<span class="sc-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="sc-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p>{m.cheer()}</p>
		<div class="sc-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Safe or not redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-hydrated={hydrated ? 'true' : 'false'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Safe or not — mechanics</h1>
		<p>
			Learning goal: <strong>{m.safe_desc()}</strong> Existing shape: a street scene framed by
			<code>SafeChoiceArt</code> with localized prompt <code>safe_prompt</code>
			(<strong class="proto-prompt">“{m.safe_prompt()}”</strong>), hint <code>safe_hint</code>
			(<strong class="proto-hint">“{m.safe_hint()}”</strong>) and two labels <code>safe_safe</code>
			/ <code>safe_unsafe</code> (“{m.safe_safe()}” / “{m.safe_unsafe()}”).
			<code> SAFE_CHOICE_LEVELS </code>
			sets each level's scene pool; <code>SCENE_ANSWER</code> maps each scene to safe or unsafe and
			<code>pickRounds</code> deals <code>SAFE_CHOICE_ROUNDS</code> ({SAFE_CHOICE_ROUNDS}) scenes
			with shuffled option order. This round prototypes three genuinely different mechanics over the
			same four demo boards mirroring the level ladder (levels 1, 4, 7, 10), validated against
			<code>SAFE_CHOICE_LEVELS</code>/<code>pickRounds</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Crossing guard signs</strong>
			— a sunny kerb with a zebra crossing, a crossing lamp, bunting and Bunny as crossing guard; the
			street scene sits in a photo frame and the child taps the green Safe or coral Not safe road sign
			on its post. Tap the matching sign: the sign pops with a honey ring, 6 sparks fly, Bunny hops and
			the pip fills.
			<strong>B Safety lanes</strong>
			— a sunny street that forks into a green Safe lane and a coral Not safe lane with flowing chevrons
			and Bunny watching from the kerb; the street scene is a card above the fork. Tap the matching lane:
			the card scoots down that lane, the lane pops with a honey ring, 6 sparks fly and Bunny hops.
			<strong>C Traffic light verdict</strong>
			— a street corner with a big viewing hood for the scene, a tall signal housing with two lamps and
			Bunny keeping the crossing. Tap the matching lamp: the lamp lights with a honey ring, 6 sparks fly
			and Bunny hops. Every right answer gives localized <code>correctTap</code> “{m.correctTap()}”
			(<code>.feedback.good</code>), 6 sparks, <code>playSfx('correct')</code> and a 1040 ms
			honey-pip hold (the hold pip stays empty at tap, fills after 140 ms, and the board advances
			when the hold ends); every wrong answer gives localized <code>tryAgain</code> “{m.tryAgain()}”
			(<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock (no fail state, misses
			counted). The 4th-board win card shows <code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and Play
			again (<code>replay</code> “{m.replay()}”). Shared art only: <code>SafeChoiceArt</code>
			(6 street scenes), <code>BunnyFace</code> (<code>face.happy</code>), <code>FruitArt</code>
			(apple + watermelon) and <code>Confetti</code> — existing shared components and art keys, no new
			art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Safe or not mechanics">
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
				<h2 class="proto-title">{m.safe_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips sc-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip sc-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="sc-prompt"><strong class="sc-word">{m.safe_prompt()}</strong></p>
				<p class="sc-hint">{m.safe_hint()}</p>
				<p class="sc-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Crossing guard signs ─────────────────────────────── -->
				<div
					class="sc-stage cg-stage"
					data-variant="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="cg-sky" aria-hidden="true">
							<span class="cg-sun"></span>
							<span class="cg-cloud cg-cloud-1"></span>
							<span class="cg-cloud cg-cloud-2"></span>
							<span class="cg-hill cg-hill-1"></span>
							<span class="cg-hill cg-hill-2"></span>
							<span class="cg-bunting">
								{#each BUNTING as flag (flag)}
									<i></i>
								{/each}
							</span>
						</div>
						<div class="cg-top">
							<div class="cg-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="cg-frame">
								<span class="cg-photo"><SafeChoiceArt scene={current.scene} /></span>
							</div>
							<div class="cg-lamp" aria-hidden="true">
								<span class="cg-lamp-house">
									<i class="cg-lamp-red"></i>
									<i class="cg-lamp-green"></i>
								</span>
								<span class="cg-lamp-pole"></span>
							</div>
						</div>
						<div class="cg-road" aria-hidden="true">
							<span class="cg-zebra"><i></i><i></i><i></i><i></i></span>
						</div>
						<div class="cg-signs" role="group" aria-label={m.safe_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								{@const wrong = wrongActive && picked === option}
								<button
									type="button"
									class="sc-option cg-sign cg-sign-{option}"
									class:good={chosen}
									class:wrong
									data-option={option}
									data-index={index}
									data-answer={current.answer}
									data-correct={option === current.answer ? 'true' : 'false'}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="cg-sign-board" aria-hidden="true">
										<span class="cg-sign-glyph">{option === 'safe' ? '✓' : '✕'}</span>
									</span>
									<span class="cg-sign-post" aria-hidden="true"></span>
									<span class="cg-sign-label">{labelFor(option)}</span>
									{#if chosen}{@render sparks('cg-burst')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Safety lanes ─────────────────────────────────────── -->
				<div
					class="sc-stage sl-stage"
					data-variant="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sl-sky" aria-hidden="true">
							<span class="sl-sun"></span>
							<span class="sl-cloud sl-cloud-1"></span>
							<span class="sl-hill sl-hill-1"></span>
							<span class="sl-hill sl-hill-2"></span>
						</div>
						<div class="sl-top">
							<div class="sl-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div
								class="sl-card"
								class:pick-0={correct && picked === current.options[0]}
								class:pick-1={correct && picked === current.options[1]}
							>
								<span class="sl-card-art"><SafeChoiceArt scene={current.scene} /></span>
							</div>
							<span class="sl-signpost" aria-hidden="true"></span>
						</div>
						<div class="sl-lanes" role="group" aria-label={m.safe_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								{@const wrong = wrongActive && picked === option}
								<button
									type="button"
									class="sc-option sl-lane sl-lane-{option}"
									class:good={chosen}
									class:wrong
									data-option={option}
									data-index={index}
									data-answer={current.answer}
									data-correct={option === current.answer ? 'true' : 'false'}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="sl-chevron" aria-hidden="true"><i></i><i></i><i></i></span>
									<span class="sl-lane-icon" aria-hidden="true">
										{option === 'safe' ? '✓' : '✕'}
									</span>
									<span class="sl-lane-label">{labelFor(option)}</span>
									{#if chosen}{@render sparks('sl-burst')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Traffic light verdict ────────────────────────────── -->
				<div
					class="sc-stage tl-stage"
					data-variant="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="tl-sky" aria-hidden="true">
							<span class="tl-sun"></span>
							<span class="tl-cloud tl-cloud-1"></span>
							<span class="tl-building tl-building-1"></span>
							<span class="tl-building tl-building-2"></span>
						</div>
						<div class="tl-layout">
							<div class="tl-view">
								<div class="tl-hood">
									<span class="tl-photo"><SafeChoiceArt scene={current.scene} /></span>
								</div>
								<div class="tl-bunny" class:hop={correct} aria-hidden="true">
									<BunnyFace emotion="happy" i={board} />
								</div>
							</div>
							<div class="tl-signal-wrap">
								<span class="tl-halo" aria-hidden="true"></span>
								<div class="tl-signal" role="group" aria-label={m.safe_prompt()}>
									{#each current.options as option, index (option)}
										{@const chosen = correct && picked === option}
										{@const wrong = wrongActive && picked === option}
										<button
											type="button"
											class="sc-option tl-lamp tl-lamp-{option}"
											class:good={chosen}
											class:wrong
											data-option={option}
											data-index={index}
											data-answer={current.answer}
											data-correct={option === current.answer ? 'true' : 'false'}
											disabled={feedback !== null}
											aria-label={labelFor(option)}
											onclick={() => answer(option)}
										>
											<span class="tl-lamp-glow" aria-hidden="true">
												<span class="tl-lamp-glyph">{option === 'safe' ? '✓' : '✕'}</span>
											</span>
											<span class="tl-lamp-label">{labelFor(option)}</span>
											{#if chosen}{@render sparks('tl-burst')}{/if}
										</button>
									{/each}
								</div>
							</div>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback sc-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Safe or not">
		<h2>
			Shared art reused
			<small>
				<code>SafeChoiceArt</code> renders all 6 street scenes in the three mechanics, the tray and
				the win card; <code>BunnyFace</code> (<code>face.happy</code>) is the crossing guard, lane
				watcher and signal keeper, <code>FruitArt</code> supplies the apple + watermelon win
				stickers and <code>Confetti</code> the win burst — no new art keys or messages in this mechanics
				round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SCENES as scene, index (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art"><SafeChoiceArt {scene} /></span>
					<figcaption>
						<code>scene · {scene}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-art="face.happy">
				<span class="cue-art"><BunnyFace emotion="happy" i={6} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="fruit.apple">
				<span class="cue-art"><FruitArt fruit="apple" i={7} /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="fruit.watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" i={8} /></span>
				<figcaption>
					<code>fruit.watermelon</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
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
		padding-bottom: 3.8rem;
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

	.sc-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.sc-pips .sc-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.sc-pips .sc-pip.full {
		transform: scale(1.12);
	}

	.sc-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.sc-word {
		color: #b4651a;
	}

	.sc-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.sc-helper {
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

	.sc-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.sc-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared stage + option mechanics ───────────────────────────────────── */
	.sc-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.sc-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3) !important;
		padding: 0.35rem;
	}

	.sc-option {
		position: relative;
		display: grid;
		justify-items: center;
		align-content: center;
		gap: 0.25rem;
		min-height: 4.4rem;
		padding: 0.5rem 0.5rem 0.6rem;
		border: none;
		border-radius: 1.1rem;
		background-color: transparent;
		color: inherit;
		font: inherit;
		font-weight: 800;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			background-color 180ms ease,
			color 180ms ease;
	}

	.sc-option:disabled {
		cursor: default;
	}

	.sc-option:focus-visible {
		outline: 4px solid #5aa9e6;
		outline-offset: 3px;
	}

	.sc-option.good {
		z-index: 5;
		background-image: none;
		background-color: rgb(255, 243, 214);
		color: var(--ink);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: sc-good-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sc-option.wrong {
		z-index: 5;
		background-image: none;
		background-color: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: sc-wobble 420ms ease-in-out 1;
	}

	@keyframes sc-good-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.42rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.03);
		}
	}

	@keyframes sc-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2.5deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(1.5deg);
		}
	}

	.sc-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.sc-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: sc-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.sc-spark:nth-child(2n) {
		background: #ffd166;
	}

	.sc-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes sc-spark-fly {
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

	.sc-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.cg-bunny,
	.sl-bunny,
	.tl-bunny {
		position: relative;
		z-index: 3;
	}

	.cg-bunny :global(svg),
	.sl-bunny :global(svg),
	.tl-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cg-bunny.hop,
	.sl-bunny.hop,
	.tl-bunny.hop {
		animation: sc-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes sc-bunny-hop {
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

	/* ── Shared ambient keyframes ──────────────────────────────────────────── */
	@keyframes sc-sun-pulse {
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

	@keyframes sc-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes sc-bunting-sway {
		0%,
		100% {
			transform: rotate(-5deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes sc-chevron-flow {
		0%,
		100% {
			opacity: 0.35;
			transform: translateY(-0.12rem);
		}
		50% {
			opacity: 1;
			transform: translateY(0.16rem);
		}
	}

	@keyframes sc-halo-pulse {
		0%,
		100% {
			opacity: 0.5;
			transform: scale(0.97);
		}
		50% {
			opacity: 0.9;
			transform: scale(1.04);
		}
	}

	/* ── A — Crossing guard signs (cg-) ────────────────────────────────────── */
	.cg-stage {
		background: linear-gradient(180deg, #b9e0fb 0%, #dff1ff 28%, #d4ecff 48%, #c6e6fb 100%);
		padding: 0.4rem 0.55rem 0.6rem;
	}

	.cg-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.cg-sun {
		position: absolute;
		top: 0.55rem;
		right: 27%;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.65);
		animation: sc-sun-pulse 3.6s ease-in-out infinite;
	}

	.cg-cloud {
		position: absolute;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: sc-cloud-drift 11s ease-in-out infinite alternate;
	}

	.cg-cloud-1 {
		top: 1.15rem;
		left: 28%;
	}

	.cg-cloud-2 {
		top: 2.2rem;
		left: 48%;
		width: 2.6rem;
		height: 0.75rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.cg-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.cg-hill-1 {
		top: 3.6rem;
		left: -8%;
		width: 58%;
		height: 3.2rem;
		background: #b4dd8c;
	}

	.cg-hill-2 {
		top: 3.2rem;
		right: -10%;
		width: 64%;
		height: 3.6rem;
		background: #9fd175;
	}

	.cg-bunting {
		position: absolute;
		top: 0.28rem;
		left: 8%;
		right: 8%;
		display: flex;
		justify-content: space-between;
		z-index: 1;
	}

	.cg-bunting::before {
		content: '';
		position: absolute;
		left: -2%;
		right: -2%;
		top: -0.12rem;
		height: 2px;
		background: #b98a5a;
	}

	.cg-bunting i {
		position: relative;
		width: 0.85rem;
		height: 0.95rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: 50% 0;
		animation: sc-bunting-sway 2.8s ease-in-out infinite;
	}

	.cg-bunting i:nth-child(2n) {
		background: #5aa9e6;
		animation-delay: -0.5s;
	}

	.cg-bunting i:nth-child(3n) {
		background: #6aa84f;
		animation-delay: -1.1s;
	}

	.cg-bunting i:nth-child(4n) {
		background: #e4574f;
		animation-delay: -1.6s;
	}

	.cg-top {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 0.4rem;
		padding: 1.15rem 0.35rem 0;
	}

	.cg-bunny {
		flex: none;
		width: 3.7rem;
		height: 3.7rem;
		margin-bottom: 0.25rem;
	}

	.cg-frame {
		flex: none;
		padding: 0.34rem;
		border-radius: 1rem;
		background: #fffdf7;
		border: 2px solid #e6d3b4;
		box-shadow: 0 0.35rem 0.8rem rgba(80, 50, 20, 0.22);
		transform: rotate(-1deg);
	}

	.cg-photo {
		display: block;
		width: 9rem;
		height: 9rem;
		border-radius: 0.7rem;
		overflow: hidden;
		background: #d8e8f0;
	}

	.cg-photo :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cg-lamp {
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-bottom: 0.25rem;
	}

	.cg-lamp-house {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		padding: 0.24rem;
		border-radius: 0.6rem;
		background: #3d3a36;
		box-shadow: 0 0.2rem 0.4rem rgba(40, 30, 20, 0.25);
	}

	.cg-lamp-house i {
		display: block;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
	}

	.cg-lamp-red {
		background: #e4574f;
		box-shadow: 0 0 0.45rem rgba(228, 87, 79, 0.55);
	}

	.cg-lamp-green {
		background: #6aa84f;
		box-shadow: 0 0 0.45rem rgba(106, 168, 79, 0.55);
	}

	.cg-lamp-pole {
		width: 0.32rem;
		height: 1.9rem;
		border-radius: 0 0 0.2rem 0.2rem;
		background: linear-gradient(90deg, #8a8f98, #6d727a);
	}

	.cg-road {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 7.4rem;
		z-index: 1;
		background: linear-gradient(180deg, #9a9fa6 0%, #8a9098 100%);
		border-top: 0.35rem solid #d9d3c7;
		pointer-events: none;
	}

	.cg-zebra {
		position: absolute;
		left: 6%;
		bottom: 0.35rem;
		display: flex;
		gap: 0.55rem;
	}

	.cg-zebra i {
		display: block;
		width: 1.35rem;
		height: 2.9rem;
		border-radius: 0.15rem;
		background: #fffdf7;
		transform: skewX(-16deg);
		opacity: 0.95;
	}

	.cg-signs {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.55rem;
		margin-top: 0.2rem;
	}

	.cg-sign {
		grid-template-rows: auto auto auto;
		padding: 0.35rem 0.4rem 0.45rem;
		border-radius: 1.05rem;
	}

	.cg-sign-board {
		display: grid;
		place-items: center;
		width: 5.2rem;
		height: 3.1rem;
		border: 0.18rem solid #fffdf7;
		box-shadow: 0 0.22rem 0.4rem rgba(60, 40, 20, 0.22);
	}

	.cg-sign-safe .cg-sign-board {
		border-radius: 0.7rem;
		background: linear-gradient(180deg, #6fbf73, #4e9e55);
	}

	.cg-sign-unsafe .cg-sign-board {
		border-radius: 0.85rem;
		background: linear-gradient(180deg, #e4574f, #c8433c);
		clip-path: polygon(20% 0, 80% 0, 100% 20%, 100% 80%, 80% 100%, 20% 100%, 0 80%, 0 20%);
	}

	.cg-sign-glyph {
		font-size: 1.55rem;
		font-weight: 800;
		line-height: 1;
		color: #fffdf7;
	}

	.cg-sign-post {
		display: block;
		width: 0.42rem;
		height: 1.1rem;
		border-radius: 0 0 0.2rem 0.2rem;
		background: linear-gradient(90deg, #c58a4d, #a86d34);
		box-shadow: 0 0.12rem 0.2rem rgba(60, 40, 20, 0.2);
	}

	.cg-sign-label {
		font-size: 1.05rem;
		font-weight: 800;
		line-height: 1.25;
		padding: 0.14rem 0.6rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.92);
		color: #4a342e;
		box-shadow: 0 0.12rem 0.25rem rgba(60, 40, 20, 0.16);
	}

	.cg-sign.good .cg-sign-label,
	.cg-sign.wrong .cg-sign-label {
		background: transparent;
		box-shadow: none;
		color: inherit;
	}

	.cg-sign.good .cg-sign-board {
		border-color: #f5a623;
	}

	/* ── B — Safety lanes (sl-) ────────────────────────────────────────────── */
	.sl-stage {
		background: linear-gradient(180deg, #bfe3fb 0%, #e3f3ff 30%, #d4efc0 58%, #a9d888 100%);
		padding: 0.4rem 0.6rem 0.8rem;
	}

	.sl-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.sl-sun {
		position: absolute;
		top: 0.6rem;
		right: 1.6rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: sc-sun-pulse 3.6s ease-in-out infinite;
	}

	.sl-cloud {
		position: absolute;
		top: 1.4rem;
		left: 34%;
		width: 3.4rem;
		height: 0.95rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.05rem 0.3rem 0 -0.2rem #ffffff,
			-0.85rem 0.3rem 0 -0.3rem #ffffff;
		animation: sc-cloud-drift 12s ease-in-out infinite alternate;
	}

	.sl-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		opacity: 0.75;
	}

	.sl-hill-1 {
		top: 4.6rem;
		left: -6%;
		width: 52%;
		height: 3rem;
		background: #b4dd8c;
	}

	.sl-hill-2 {
		top: 4.3rem;
		right: -8%;
		width: 56%;
		height: 3.3rem;
		background: #9fd175;
	}

	.sl-top {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		min-height: 9.6rem;
		padding-top: 0.35rem;
	}

	.sl-bunny {
		position: absolute;
		left: 0.55rem;
		bottom: 0.35rem;
		width: 3.5rem;
		height: 3.5rem;
	}

	.sl-card {
		position: relative;
		z-index: 2;
		padding: 0.32rem;
		border-radius: 1rem;
		background: #fffdf7;
		border: 2px solid #e6d3b4;
		box-shadow: 0 0.35rem 0.8rem rgba(60, 45, 25, 0.22);
		transition:
			transform 260ms ease,
			box-shadow 260ms ease;
	}

	.sl-card.pick-0 {
		transform: translateX(-1.4rem) rotate(-4deg);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0.4rem 0.9rem rgba(140, 90, 20, 0.28);
	}

	.sl-card.pick-1 {
		transform: translateX(1.4rem) rotate(4deg);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0.4rem 0.9rem rgba(140, 90, 20, 0.28);
	}

	.sl-card-art {
		display: block;
		width: 8.6rem;
		height: 8.6rem;
		border-radius: 0.7rem;
		overflow: hidden;
		background: #d8e8f0;
	}

	.sl-card-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sl-signpost {
		position: absolute;
		right: 2.6rem;
		bottom: 0.15rem;
		width: 0.42rem;
		height: 2.8rem;
		border-radius: 0.2rem;
		background: linear-gradient(90deg, #c58a4d, #a86d34);
		z-index: 1;
	}

	.sl-signpost::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.85rem;
		width: 1.25rem;
		height: 1.25rem;
		transform: translateX(-50%);
		border-radius: 0.28rem;
		background: #f5a623;
		border: 0.16rem solid #fffdf7;
		box-shadow: 0 0.14rem 0.3rem rgba(80, 50, 20, 0.22);
	}

	.sl-lanes {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.6rem;
		margin-top: 0.35rem;
	}

	.sl-lane {
		padding: 0.75rem 0.5rem 1.15rem;
		min-height: 6.8rem;
		border-radius: 1.15rem;
		color: #fffdf7;
		box-shadow: 0 0.3rem 0 rgba(50, 35, 20, 0.22);
		overflow: hidden;
	}

	.sl-lane::after {
		content: '';
		position: absolute;
		left: 0.7rem;
		right: 0.7rem;
		bottom: 0.42rem;
		height: 0.22rem;
		border-radius: 999px;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 253, 247, 0.85) 0 0.6rem,
			transparent 0.6rem 1.1rem
		);
	}

	.sl-lane-safe {
		background: linear-gradient(180deg, #6fbf73, #4e9e55);
	}

	.sl-lane-unsafe {
		background: linear-gradient(180deg, #e4574f, #c8433c);
	}

	.sl-chevron {
		display: flex;
		gap: 0.3rem;
		height: 0.75rem;
		align-items: center;
	}

	.sl-chevron i {
		display: block;
		width: 0.6rem;
		height: 0.6rem;
		border-right: 0.2rem solid rgba(255, 253, 247, 0.85);
		border-bottom: 0.2rem solid rgba(255, 253, 247, 0.85);
		transform: rotate(45deg);
		animation: sc-chevron-flow 2.4s ease-in-out infinite;
	}

	.sl-chevron i:nth-child(2) {
		animation-delay: 0.3s;
	}

	.sl-chevron i:nth-child(3) {
		animation-delay: 0.6s;
	}

	.sl-lane-icon {
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
		background: rgba(255, 253, 247, 0.24);
		border: 0.14rem solid rgba(255, 253, 247, 0.7);
		font-size: 1.15rem;
		font-weight: 800;
		line-height: 1;
	}

	.sl-lane-label {
		font-size: 1.2rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.sl-lane.good,
	.sl-lane.wrong {
		color: inherit;
	}

	.sl-lane.good .sl-lane-icon,
	.sl-lane.wrong .sl-lane-icon {
		background: rgba(255, 255, 255, 0.7);
		border-color: currentColor;
	}

	.sl-lane.good .sl-chevron i,
	.sl-lane.wrong .sl-chevron i {
		border-color: currentColor;
	}

	/* ── C — Traffic light verdict (tl-) ───────────────────────────────────── */
	.tl-stage {
		background: linear-gradient(180deg, #bfe3fb 0%, #e8f4ff 34%, #f6ead4 62%, #e6d8c2 100%);
		padding: 0.5rem 0.6rem 0.8rem;
	}

	.tl-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.tl-sun {
		position: absolute;
		top: 0.55rem;
		right: 30%;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.65);
		animation: sc-sun-pulse 3.6s ease-in-out infinite;
	}

	.tl-cloud {
		position: absolute;
		top: 1.5rem;
		left: 26%;
		width: 3.2rem;
		height: 0.9rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1rem 0.28rem 0 -0.2rem #ffffff,
			-0.8rem 0.28rem 0 -0.3rem #ffffff;
		animation: sc-cloud-drift 12s ease-in-out infinite alternate;
	}

	.tl-building {
		position: absolute;
		bottom: 0;
		border-radius: 0.4rem 0.4rem 0 0;
		opacity: 0.7;
	}

	.tl-building-1 {
		left: 0.4rem;
		width: 4.2rem;
		height: 3.4rem;
		background: repeating-linear-gradient(90deg, #f2c9a0 0 1rem, #e8b88a 1rem 1.35rem);
	}

	.tl-building-2 {
		right: 0.4rem;
		width: 3.4rem;
		height: 2.6rem;
		background: repeating-linear-gradient(90deg, #a9cbe8 0 0.85rem, #93b9d8 0.85rem 1.15rem);
	}

	.tl-layout {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: minmax(0, 1fr) 8.4rem;
		gap: 0.65rem;
		align-items: stretch;
	}

	.tl-view {
		position: relative;
		display: grid;
		place-items: center;
		padding: 0.2rem 0.1rem 0.2rem;
		min-width: 0;
	}

	.tl-hood {
		position: relative;
		padding: 0.42rem;
		border-radius: 1.6rem;
		background: linear-gradient(180deg, #6d7a86, #4f5a64);
		box-shadow:
			0 0.35rem 0.8rem rgba(40, 45, 55, 0.3),
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.22);
	}

	.tl-hood::after {
		content: '';
		position: absolute;
		left: 0.85rem;
		top: 0.75rem;
		width: 2.2rem;
		height: 0.7rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.28);
		transform: rotate(-24deg);
		pointer-events: none;
	}

	.tl-photo {
		display: block;
		width: 9rem;
		height: 9rem;
		border-radius: 1.2rem;
		overflow: hidden;
		background: #d8e8f0;
	}

	.tl-photo :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tl-bunny {
		position: absolute;
		left: 0.15rem;
		bottom: -0.1rem;
		width: 3rem;
		height: 3rem;
	}

	.tl-signal-wrap {
		position: relative;
		display: grid;
		align-items: center;
	}

	.tl-halo {
		position: absolute;
		inset: 4% -4%;
		border-radius: 2rem;
		background: radial-gradient(circle at 50% 50%, rgba(255, 210, 74, 0.55), transparent 68%);
		animation: sc-halo-pulse 3.2s ease-in-out infinite;
		pointer-events: none;
	}

	.tl-signal {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		padding: 0.5rem;
		border-radius: 1.5rem;
		background: linear-gradient(180deg, #4a4744, #2f2c29);
		box-shadow:
			0 0.35rem 0.8rem rgba(40, 30, 20, 0.32),
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.14);
	}

	.tl-lamp {
		padding: 0.45rem 0.35rem 0.5rem;
		min-height: 5.6rem;
		border-radius: 1rem;
		color: #fffdf7;
		gap: 0.3rem;
	}

	.tl-lamp-safe {
		background: radial-gradient(circle at 50% 36%, #8fd08f, #4e9e55 78%);
	}

	.tl-lamp-unsafe {
		background: radial-gradient(circle at 50% 36%, #f0827a, #c8433c 78%);
	}

	.tl-lamp-glow {
		display: grid;
		place-items: center;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: rgba(255, 253, 247, 0.2);
		border: 0.16rem solid rgba(255, 253, 247, 0.72);
		box-shadow: inset 0 0 0.5rem rgba(255, 255, 255, 0.3);
	}

	.tl-lamp-glyph {
		font-size: 1.3rem;
		font-weight: 800;
		line-height: 1;
	}

	.tl-lamp-label {
		font-size: 1rem;
		font-weight: 800;
		line-height: 1.15;
		text-align: center;
	}

	.tl-lamp.good .tl-lamp-glow,
	.tl-lamp.wrong .tl-lamp-glow {
		background: rgba(255, 255, 255, 0.72);
		border-color: currentColor;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.sc-win-art {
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

	.sc-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.sc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sc-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.sc-win-stars span:nth-child(2) {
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
		overflow-wrap: anywhere;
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

	.cue-item figcaption {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.08rem;
		font-size: 0.62rem;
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

		.sc-prompt {
			font-size: 1.32rem;
		}

		.sc-helper {
			font-size: 0.84rem;
		}

		.sc-stage {
			border-radius: 1.15rem;
		}

		.cg-stage {
			padding: 0.3rem 0.4rem 0.55rem;
		}

		.cg-top {
			padding-top: 1.05rem;
		}

		.cg-bunny {
			width: 2.9rem;
			height: 2.9rem;
		}

		.cg-photo {
			width: 7.3rem;
			height: 7.3rem;
		}

		.cg-lamp-house i {
			width: 0.6rem;
			height: 0.6rem;
		}

		.cg-lamp-pole {
			height: 1.5rem;
		}

		.cg-sun {
			right: 26%;
			width: 2.2rem;
			height: 2.2rem;
		}

		.cg-cloud-1 {
			left: 32%;
			width: 2.8rem;
		}

		.cg-cloud-2 {
			display: none;
		}

		.cg-road {
			height: 6.8rem;
		}

		.cg-zebra {
			gap: 0.4rem;
		}

		.cg-zebra i {
			width: 1rem;
			height: 2.5rem;
		}

		.cg-sign-board {
			width: 4.5rem;
			height: 2.75rem;
		}

		.cg-sign-glyph {
			font-size: 1.3rem;
		}

		.cg-sign-label {
			font-size: 0.95rem;
			padding: 0.12rem 0.45rem;
		}

		.sl-stage {
			padding: 0.3rem 0.45rem 0.7rem;
		}

		.sl-top {
			min-height: 8.3rem;
		}

		.sl-card-art {
			width: 7.3rem;
			height: 7.3rem;
		}

		.sl-bunny {
			left: 0.3rem;
			bottom: 0.3rem;
			width: 2.9rem;
			height: 2.9rem;
		}

		.sl-sun {
			right: 1rem;
			width: 2.2rem;
			height: 2.2rem;
		}

		.sl-lanes {
			gap: 0.45rem;
		}

		.sl-lane {
			padding: 0.6rem 0.35rem 1.05rem;
			min-height: 6.2rem;
		}

		.sl-lane-label {
			font-size: 1.02rem;
		}

		.sl-signpost {
			right: 1.8rem;
			height: 2.3rem;
		}

		.tl-stage {
			padding: 0.4rem 0.45rem 0.7rem;
		}

		.tl-layout {
			grid-template-columns: minmax(0, 1fr) 7.1rem;
			gap: 0.45rem;
		}

		.tl-hood {
			padding: 0.32rem;
			border-radius: 1.2rem;
		}

		.tl-photo {
			width: 6.9rem;
			height: 6.9rem;
			border-radius: 0.9rem;
		}

		.tl-bunny {
			width: 2.5rem;
			height: 2.5rem;
		}

		.tl-signal {
			padding: 0.38rem;
			gap: 0.4rem;
			border-radius: 1.2rem;
		}

		.tl-lamp {
			padding: 0.35rem 0.25rem 0.42rem;
			min-height: 5rem;
		}

		.tl-lamp-glow {
			width: 2.2rem;
			height: 2.2rem;
		}

		.tl-lamp-label {
			font-size: 0.85rem;
		}

		.sc-win-cue {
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
			gap: 0.3rem;
			padding: 0.3rem 0.35rem;
			font-size: 0.74rem;
		}

		.proto-switcher-arrow {
			width: 1.9rem;
			height: 1.9rem;
		}

		.proto-switcher-tab {
			width: 1.5rem;
			height: 1.5rem;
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
		.proto-shell :global(.idle-pulse),
		.cg-sun,
		.cg-cloud,
		.cg-bunting i,
		.cg-bunny.hop,
		.sl-sun,
		.sl-cloud,
		.sl-chevron i,
		.sl-card,
		.sl-bunny.hop,
		.tl-sun,
		.tl-cloud,
		.tl-halo,
		.tl-bunny.hop,
		.sc-option.good,
		.sc-option.wrong,
		.sc-burst,
		.sc-spark,
		.sc-win-art,
		.sc-win-cue :global(svg) {
			animation: none !important;
		}

		.sc-burst {
			display: none !important;
		}

		.sc-option.good,
		.sc-option.wrong,
		.cg-bunny.hop,
		.sl-bunny.hop,
		.tl-bunny.hop {
			transform: none !important;
		}

		.sl-card.pick-0 {
			transform: translateX(-1.4rem) rotate(-4deg) !important;
		}

		.sl-card.pick-1 {
			transform: translateX(1.4rem) rotate(4deg) !important;
		}
	}
</style>
