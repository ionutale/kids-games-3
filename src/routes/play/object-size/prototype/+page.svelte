<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Big or small redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared BatchSceneArt
	 * (game="object-size", 6 scenes), BunnyFace (face.happy), FruitArt
	 * (apple + watermelon win card) and Confetti:
	 *   A Picture frame pick (pf-) — playroom wall, framed picture, Big / Small words.
	 *   B Size-lane doors (ld-) — sunny garden, scene sign, big arched door vs small round door.
	 *   C Postcard stamps (ps-) — wooden desk, postcard of the scene, Big / Small ink stamps.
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
		sceneArtKey,
		type ObjectSizeDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/object-size-prototype.js';
	import { OBJECT_SIZE_ROUNDS, SCENE_ANSWER, type ObjectSizeId } from '#lib/object-size.js';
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

	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/object-size', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<number | null>(null);
	let wrongIndex = $state<number | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.objsize_prompt());
	const hintText = $derived(m.objsize_hint());
	const helperText = $derived(
		correct ? m.correctTap() : wrongActive ? active.helperWrong : active.helperIdle
	);

	function labelFor(value: ObjectSizeId): string {
		return value === 'big' ? m.objsize_big() : m.objsize_small();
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
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		wrongIndex = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(index: number): void {
		if (!alive || done || feedback !== null) return;
		const option = current.options[index];
		if (option === undefined) return;
		if (option === current.answer) {
			picked = index;
			wrongIndex = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongIndex = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			picked = index;
			wrongIndex = index;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongIndex = null;
			});
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			/* ignore history / URL restrictions (dev-only switcher) */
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

	onMount(() => {
		try {
			const variant = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(variant) && variant !== iteration) {
				iteration = variant;
				start();
			}
		} catch {
			/* ignore malformed URLs; fall back to variant A */
		}
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: ObjectSizeDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} / ${b.answer} (${b.options.join(' / ')}) → slot ${b.answerIndex + 1}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${current.scene} · ${m.objsize_prompt()}`,
		answer: done
			? '—'
			: `${labelFor(current.answer)} (${current.answer}) · slot ${current.answerIndex + 1}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `${labelFor(current.options[picked])} ✓`
				: wrongActive && picked !== null
					? `${labelFor(current.options[picked])} · not ${current.answer}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="os-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="os-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done os-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="os-win-art" aria-hidden="true">
			<span class="os-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="os-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="os-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Big or small redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Big or small — mechanics</h1>
		<p>
			Learning goal: <strong>{m.objsize_desc()}</strong> Existing shape: one scene art from
			<code>BatchSceneArt</code> <code>game="object-size"</code> with the localized prompt
			<code>objsize_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>) and hint <code>objsize_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>), two word buttons <code>objsize_big</code>
			“{m.objsize_big()}” / <code>objsize_small</code> “{m.objsize_small()}”, and
			<code>SCENE_ANSWER</code>
			mapping each scene to big or small. <code>OBJECT_SIZE_LEVELS</code> widens the scene pool
			every three levels (levels 1, 4, 7, 10) and <code>pickRounds</code> deals
			<code>OBJECT_SIZE_ROUNDS</code>
			({OBJECT_SIZE_ROUNDS}) rounds with shuffled options. This round prototypes three genuinely
			different mechanics over the same four demo boards mirroring the level ladder (levels 1, 4, 7,
			10) and validated against <code>OBJECT_SIZE_LEVELS</code>/<code>pickRounds</code>/<code>
				SCENE_ANSWER
			</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Picture frame pick</strong>
			— a cozy playroom wall with wallpaper, a wall lamp, a potted plant and the shared Bunny as picture
			guide; the scene sits in a wooden framed picture. Tap the word under the frame that matches the
			picture: the frame glows, the chosen word gets a honey ring and tick, 6 sparks fly and Bunny hops.
			<strong>B Size-lane doors</strong>
			— a sunny garden with sky, sun, clouds, hills, bushes, flowers and butterflies; the scene hangs
			on a wooden sign and the shared Bunny is gatekeeper. Two doors stand on the grass — a tall arched
			Big door and a tiny round Small door. Tap the door that fits: it glows honey and swings open, 6
			sparks fly and Bunny hops. <strong>C Postcard stamps</strong>
			— a wooden desk with an ink pad, a pencil, a postcard of the scene and the shared Bunny as postmaster.
			Tap the Big or Small ink stamp: the postcard glows, a honey seal with the word appears on the card,
			6 sparks fly and Bunny hops. Every right answer gives localized <code>correctTap</code>
			“{m.correctTap()}” (<code>.feedback.good</code>), <code>playSfx('correct')</code>, 6 sparks, a
			1040 ms honey-pip hold (the hold pip waits empty, then fills, and the board advances when the
			hold ends); every wrong answer gives localized <code>tryAgain</code> “{m.tryAgain()}” (<code>
				.feedback.retry
			</code>) with a coral wobble and a 900 ms lock on the options (no fail state, misses counted).
			The 4th-board win card shows <code>&lt;Confetti /&gt;</code> (skipped under reduced motion),
			realistic apple + watermelon in a dashed frame, 3 stars and Play again. Shared art only:
			<code>BatchSceneArt</code>
			(<code>game="object-size"</code> over the 6 scenes), <code>BunnyFace</code> (<code>
				face.happy
			</code>),
			<code>FruitArt</code> (apple + watermelon win card) and <code>Confetti</code> — existing shared
			components and art keys, no new art keys or messages in this mechanics round. Play all three, then
			pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Big or small mechanics">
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
				<h2 class="proto-title">{m.objsize_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips os-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip os-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="os-prompt">{promptText}</p>
				<p class="os-hint">{hintText}</p>
				<p class="os-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Picture frame pick ───────────────────────────────── -->
				<div
					class="os-stage pf-stage"
					data-mechanic="A"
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
						<div class="pf-wall" aria-hidden="true">
							<span class="pf-lamp">
								<i class="pf-lamp-cord"></i>
								<i class="pf-lamp-shade"></i>
								<i class="pf-lamp-glow"></i>
							</span>
							<span class="pf-wainscot"></span>
						</div>
						<div class="pf-top">
							<div class="pf-bunny os-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="pf-frame" class:glow={correct}>
								<div class="pf-mat">
									<div class="pf-art os-scene-art" aria-hidden="true">
										<BatchSceneArt game="object-size" scene={current.scene} />
									</div>
								</div>
							</div>
							<div class="pf-plant" aria-hidden="true">
								<span class="pf-leaf pf-leaf-1"></span>
								<span class="pf-leaf pf-leaf-2"></span>
								<span class="pf-leaf pf-leaf-3"></span>
								<span class="pf-pot"></span>
							</div>
						</div>
						<div class="os-options pf-options" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && index === picked}
								<button
									type="button"
									class="os-option pf-option"
									class:good={chosen}
									class:wrong={wrongActive && index === wrongIndex}
									data-index={index}
									data-option={option}
									disabled={feedback !== null}
									onclick={() => answer(index)}
								>
									<span class="os-option-label">{labelFor(option)}</span>
									{#if chosen}
										<span class="os-tick" aria-hidden="true">✓</span>
										{@render sparks('pf-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Size-lane doors ──────────────────────────────────── -->
				<div
					class="os-stage ld-stage"
					data-mechanic="B"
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
						<div class="ld-scene" aria-hidden="true">
							<span class="ld-sun"></span>
							<span class="ld-cloud ld-cloud-1"></span>
							<span class="ld-cloud ld-cloud-2"></span>
							<span class="ld-hill ld-hill-1"></span>
							<span class="ld-hill ld-hill-2"></span>
							<span class="ld-butterfly ld-butterfly-1"></span>
							<span class="ld-butterfly ld-butterfly-2"></span>
						</div>
						<div class="ld-top">
							<div class="ld-bunny os-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="ld-sign" class:glow={correct} aria-hidden="true">
								<div class="ld-art os-scene-art">
									<BatchSceneArt game="object-size" scene={current.scene} />
								</div>
							</div>
							<span class="ld-bush" aria-hidden="true"></span>
						</div>
						<div class="ld-ground">
							<div class="os-options ld-doors" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									{@const chosen = correct && index === picked}
									<button
										type="button"
										class="os-option ld-option"
										class:good={chosen}
										class:wrong={wrongActive && index === wrongIndex}
										data-index={index}
										data-option={option}
										disabled={feedback !== null}
										onclick={() => answer(index)}
									>
										<span class="ld-door-window" aria-hidden="true"><i></i></span>
										<span class="ld-knob" aria-hidden="true"></span>
										<span class="ld-plate os-option-label">{labelFor(option)}</span>
										{#if chosen}
											{@render sparks('ld-burst')}
										{/if}
									</button>
								{/each}
							</div>
							<span class="ld-flower ld-flower-1" aria-hidden="true"></span>
							<span class="ld-flower ld-flower-2" aria-hidden="true"></span>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Postcard stamps ──────────────────────────────────── -->
				<div
					class="os-stage ps-stage"
					data-mechanic="C"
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
						<div class="ps-desk" aria-hidden="true">
							<span class="ps-pad"></span>
							<span class="ps-pencil"></span>
						</div>
						<div class="ps-top">
							<div class="ps-bunny os-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="ps-card" class:glow={correct}>
								<div class="ps-art os-scene-art" aria-hidden="true">
									<BatchSceneArt game="object-size" scene={current.scene} />
								</div>
								<div class="ps-card-head" aria-hidden="true">
									<span class="ps-postmark">LUMI</span>
									<span class="ps-stamp-blank"></span>
								</div>
								<div class="ps-lines" aria-hidden="true"><i></i><i></i><i></i></div>
								{#if correct && picked !== null}
									<span class="ps-seal" data-seal={current.options[picked]}>
										{labelFor(current.options[picked])}
									</span>
								{/if}
							</div>
						</div>
						<div class="os-options ps-options" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && index === picked}
								<button
									type="button"
									class="os-option ps-option"
									class:good={chosen}
									class:wrong={wrongActive && index === wrongIndex}
									data-index={index}
									data-option={option}
									disabled={feedback !== null}
									onclick={() => answer(index)}
								>
									<span class="ps-handle" aria-hidden="true"></span>
									<span class="ps-base os-option-label">{labelFor(option)}</span>
									{#if chosen}
										{@render sparks('ps-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback os-feedback"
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
					<dt>Answer</dt>
					<dd data-state="answer">{statePanel.answer}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Big or small">
		<h2>
			Shared art reused
			<small>
				6 shared <code>BatchSceneArt</code> scenes (<code>game="object-size"</code>) fill the framed
				picture, garden sign and postcard; the shared <code>BunnyFace</code> (<code>
					face.happy
				</code>) is picture guide, gatekeeper and postmaster and <code>FruitArt</code> apple + watermelon
				fill the win card — no new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SCENES as scene (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art"><BatchSceneArt game="object-size" {scene} /></span>
					<figcaption>
						<code>{sceneArtKey(scene)}</code>
						<small class="cue-shared">shared · {SCENE_ANSWER[scene]}</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-art="face.happy">
				<span class="cue-art"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="fruit.apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="fruit.watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" i={2} /></span>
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

	.os-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.os-pips .os-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.os-pips .os-pip.full {
		transform: scale(1.12);
	}

	.os-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.os-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.os-helper {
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

	.os-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.os-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared stage + option mechanics ───────────────────────────────────── */
	.os-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.os-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.os-scene-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.os-options {
		position: relative;
		z-index: 4;
		display: flex;
		justify-content: center;
		align-items: center;
		flex-wrap: wrap;
	}

	.os-option {
		position: relative;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
	}

	.os-option:disabled {
		cursor: default;
	}

	.os-burst {
		position: absolute;
		left: 50%;
		top: 44%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.os-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: os-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.os-spark:nth-child(2n) {
		background: #ffd166;
	}

	.os-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes os-spark-fly {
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

	.os-tick {
		position: absolute;
		top: -0.55rem;
		right: -0.45rem;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.88rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: os-tick-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes os-tick-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes os-option-hop {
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

	@keyframes os-option-wobble {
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

	.os-bunny {
		position: absolute;
		z-index: 3;
	}

	.os-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.os-bunny.hop {
		animation: os-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes os-bunny-hop {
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

	@keyframes os-sun-pulse {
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

	@keyframes os-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes os-butterfly-flutter {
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

	@keyframes os-leaf-sway {
		0%,
		100% {
			transform: rotate(var(--leaf-rot, 0deg)) rotate(-6deg);
		}
		50% {
			transform: rotate(var(--leaf-rot, 0deg)) rotate(8deg);
		}
	}

	@keyframes os-lamp-pulse {
		0%,
		100% {
			opacity: 0.55;
			transform: scale(1);
		}
		50% {
			opacity: 0.9;
			transform: scale(1.08);
		}
	}

	.os-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── A — Picture frame pick (pf-) ──────────────────────────────────────── */
	.pf-stage {
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.34) 0 0.55rem,
				transparent 0.55rem 1.7rem
			),
			linear-gradient(180deg, #f9ead2 0%, #f4e0c4 66%, #ecd3ad 100%);
		padding: 0.45rem 0.65rem 1rem;
	}

	.pf-wall {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.pf-wainscot {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.2rem;
		border-top: 0.22rem solid #cf9a62;
		background:
			repeating-linear-gradient(90deg, rgba(150, 100, 50, 0.18) 0 2px, transparent 2px 3.4rem),
			linear-gradient(180deg, #f1d9b8, #e2bd92);
		box-shadow: 0 -0.2rem 0.5rem rgba(120, 80, 35, 0.12);
	}

	.pf-lamp {
		position: absolute;
		top: 0;
		right: 1.5rem;
		width: 3rem;
		height: 4.2rem;
	}

	.pf-lamp-cord {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 1.25rem;
		background: #a86d34;
		transform: translateX(-50%);
	}

	.pf-lamp-shade {
		position: absolute;
		left: 50%;
		top: 1.15rem;
		width: 2.9rem;
		height: 1.55rem;
		transform: translateX(-50%);
		clip-path: polygon(22% 0, 78% 0, 100% 100%, 0 100%);
		background: linear-gradient(180deg, #ffd166, #f5a623);
		filter: drop-shadow(0 0.15rem 0.2rem rgba(140, 90, 20, 0.3));
	}

	.pf-lamp-glow {
		position: absolute;
		left: 50%;
		top: 2.55rem;
		width: 3.6rem;
		height: 3.6rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 214, 110, 0.68) 0%, rgba(255, 214, 110, 0) 68%);
		animation: os-lamp-pulse 3.4s ease-in-out infinite;
	}

	.pf-top {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		min-height: 14.2rem;
		padding-top: 0.2rem;
	}

	.pf-bunny {
		left: 1.05rem;
		bottom: 0.45rem;
		width: 4.3rem;
		height: 4.3rem;
	}

	.pf-frame {
		position: relative;
		z-index: 2;
		width: min(54%, 12.8rem);
		padding: 0.55rem;
		border-radius: 1rem;
		background: linear-gradient(135deg, #d29a5c, #b07436 55%, #9d6630);
		box-shadow:
			0 0.45rem 0 #8a5726,
			0 0.8rem 1.1rem rgba(80, 45, 15, 0.28),
			inset 0 0.12rem 0 rgba(255, 235, 205, 0.5);
		transition:
			box-shadow 200ms ease,
			transform 200ms ease;
	}

	.pf-frame.glow {
		box-shadow:
			0 0.45rem 0 #8a5726,
			0 0 0 0.26rem rgba(245, 166, 35, 0.78),
			0 0 1.7rem 0.35rem rgba(245, 166, 35, 0.6);
	}

	.pf-mat {
		padding: 0.4rem;
		border-radius: 0.6rem;
		background: #fffaf0;
		box-shadow: inset 0 0.1rem 0.3rem rgba(120, 80, 35, 0.22);
	}

	.pf-art {
		aspect-ratio: 1;
		width: 100%;
		border-radius: 0.45rem;
		overflow: hidden;
	}

	.pf-plant {
		position: absolute;
		right: 1rem;
		bottom: 0.35rem;
		width: 4rem;
		height: 4.9rem;
		z-index: 2;
	}

	.pf-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 2.3rem;
		height: 1.65rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.7rem 0.7rem;
		background: linear-gradient(180deg, #e08a63, #c56543);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.25),
			0 0.2rem 0.35rem rgba(90, 55, 20, 0.2);
	}

	.pf-leaf {
		position: absolute;
		bottom: 1.55rem;
		left: 50%;
		width: 1.15rem;
		height: 2.4rem;
		border-radius: 999px 999px 999px 999px / 62% 62% 38% 38%;
		background: #5da85f;
		transform-origin: 50% 100%;
		transform: rotate(var(--leaf-rot, 0deg));
		animation: os-leaf-sway 3.4s ease-in-out infinite;
	}

	.pf-leaf-1 {
		--leaf-rot: -26deg;
		margin-left: -1.15rem;
	}

	.pf-leaf-2 {
		--leaf-rot: 2deg;
		height: 2.9rem;
		margin-left: -0.475rem;
		background: #6bb86c;
		animation-delay: -0.9s;
	}

	.pf-leaf-3 {
		--leaf-rot: 26deg;
		margin-left: 0.2rem;
		animation-delay: -1.6s;
	}

	.pf-options {
		gap: 0.9rem;
		padding: 0 0.2rem;
	}

	.pf-option {
		min-width: 8.2rem;
		min-height: 5rem;
		padding: 0.55rem 1.5rem;
		border-radius: 1.3rem;
		border: 3px solid #ecd9bd;
		background: #fffdf7;
		font-size: 1.5rem;
		font-weight: 800;
		line-height: 1.15;
		box-shadow:
			0 0.32rem 0 #e2cba8,
			0 0.45rem 0.8rem rgba(120, 80, 35, 0.14);
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			border-color 160ms ease,
			background-color 160ms ease;
	}

	.pf-option.good {
		z-index: 5;
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: os-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pf-option.wrong {
		z-index: 5;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.26);
		animation: os-option-wobble 420ms ease-in-out 1;
	}

	/* ── B — Size-lane doors (ld-) ─────────────────────────────────────────── */
	.ld-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 26%,
			#d4efc0 48%,
			#a9d888 66%,
			#8fc46e 100%
		);
		padding: 0.45rem 0.6rem 0.85rem;
	}

	.ld-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.ld-sun {
		position: absolute;
		top: 0.75rem;
		right: 2rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: os-sun-pulse 3.6s ease-in-out infinite;
	}

	.ld-cloud {
		position: absolute;
		width: 3.8rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: os-cloud-drift 12s ease-in-out infinite alternate;
	}

	.ld-cloud-1 {
		top: 1.2rem;
		left: 28%;
	}

	.ld-cloud-2 {
		top: 2.3rem;
		left: 54%;
		width: 2.6rem;
		height: 0.78rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.ld-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.ld-hill-1 {
		top: 3.2rem;
		left: -8%;
		width: 62%;
		height: 3.6rem;
		background: #b4dd8c;
	}

	.ld-hill-2 {
		top: 2.9rem;
		right: -10%;
		width: 66%;
		height: 4rem;
		background: #9fd175;
	}

	.ld-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: os-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.ld-butterfly::before,
	.ld-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.ld-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.ld-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.ld-butterfly-1 {
		top: 2.4rem;
		left: 30%;
	}

	.ld-butterfly-2 {
		top: 1.4rem;
		left: 64%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.ld-top {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		height: 8.6rem;
	}

	.ld-bunny {
		left: 0.95rem;
		top: 0.5rem;
		width: 3.9rem;
		height: 3.9rem;
	}

	.ld-sign {
		position: relative;
		margin-top: 0.15rem;
		padding: 0.32rem;
		border-radius: 0.9rem;
		border: 2px solid #a86d34;
		background: linear-gradient(180deg, #f6dfbc, #e5b87d);
		box-shadow:
			0 0.28rem 0 #8a5726,
			0 0.45rem 0.8rem rgba(80, 45, 15, 0.22);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.ld-sign.glow {
		border-color: #f5a623;
		box-shadow:
			0 0.28rem 0 #8a5726,
			0 0 0 0.2rem rgba(245, 166, 35, 0.7),
			0 0 1.3rem 0.3rem rgba(245, 166, 35, 0.55);
	}

	.ld-art {
		width: 6.2rem;
		height: 6.2rem;
		border-radius: 0.55rem;
		overflow: hidden;
		background: rgba(255, 250, 240, 0.6);
		box-shadow: inset 0 0.1rem 0.3rem rgba(120, 80, 35, 0.2);
	}

	.ld-bush {
		position: absolute;
		right: 0.85rem;
		bottom: 0.35rem;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 50%;
		background: #66b168;
		box-shadow:
			1.15rem 0.25rem 0 -0.1rem #58a35c,
			-1rem 0.3rem 0 -0.25rem #74bd73;
	}

	.ld-ground {
		position: relative;
		z-index: 3;
		margin-top: 0.35rem;
	}

	.ld-doors {
		align-items: flex-end;
		gap: 1.7rem;
		padding: 0.25rem 0.3rem 0.4rem;
	}

	.ld-option {
		flex: none;
		padding: 0;
		border: 3px solid #9d6630;
		box-shadow: 0 0.35rem 0.7rem rgba(60, 40, 15, 0.28);
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			filter 160ms ease;
		transform-origin: 50% 100%;
	}

	.ld-option[data-option='big'] {
		width: 8.6rem;
		height: 11rem;
		border-radius: 4.4rem 4.4rem 0.55rem 0.55rem;
		background:
			linear-gradient(90deg, transparent 0 47%, rgba(120, 76, 32, 0.28) 47% 53%, transparent 53%),
			linear-gradient(180deg, #e2b376, #c98f4d 55%, #b97c42);
	}

	.ld-option[data-option='small'] {
		width: 5.6rem;
		height: 6.9rem;
		border-radius: 2.8rem 2.8rem 0.5rem 0.5rem;
		border-color: #3d7fb5;
		background:
			linear-gradient(90deg, transparent 0 47%, rgba(40, 90, 130, 0.25) 47% 53%, transparent 53%),
			linear-gradient(180deg, #9fd0f2, #6fb3e2 55%, #5aa0d6);
	}

	.ld-door-window {
		position: absolute;
		left: 50%;
		top: 0.95rem;
		display: grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		transform: translateX(-50%);
		border-radius: 50%;
		border: 0.24rem solid #8a5726;
		background: radial-gradient(circle at 35% 30%, #fff7c2, #ffd166 65%, #f5a623);
		box-shadow: inset 0 0 0.5rem rgba(140, 90, 20, 0.35);
	}

	.ld-door-window i {
		display: block;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.55);
	}

	.ld-option[data-option='small'] .ld-door-window {
		top: 0.7rem;
		width: 1.7rem;
		height: 1.7rem;
		border-color: #3d7fb5;
		background: radial-gradient(circle at 35% 30%, #ffffff, #d8eefc 65%, #b3dcf5);
		box-shadow: inset 0 0 0.35rem rgba(40, 90, 130, 0.25);
	}

	.ld-option[data-option='small'] .ld-door-window i {
		width: 0.55rem;
		height: 0.55rem;
	}

	.ld-knob {
		position: absolute;
		right: 1.05rem;
		top: 55%;
		width: 0.66rem;
		height: 0.66rem;
		border-radius: 50%;
		border: 0.12rem solid #8a5726;
		background: radial-gradient(circle at 35% 30%, #fff3b0, #f5a623 65%, #c4841a);
		box-shadow: 0 0.12rem 0.25rem rgba(60, 40, 15, 0.3);
	}

	.ld-option[data-option='small'] .ld-knob {
		right: 0.55rem;
		width: 0.52rem;
		height: 0.52rem;
	}

	.ld-plate {
		position: absolute;
		left: 50%;
		bottom: 0.65rem;
		transform: translateX(-50%);
		padding: 0.16rem 0.62rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 2px solid #e2cba8;
		color: var(--ink);
		font-size: 0.88rem;
		font-weight: 800;
		line-height: 1.2;
		white-space: nowrap;
		box-shadow: 0 0.16rem 0.35rem rgba(80, 45, 15, 0.18);
		pointer-events: none;
	}

	.ld-option[data-option='small'] .ld-plate {
		bottom: 0.42rem;
		padding: 0.12rem 0.45rem;
		font-size: 0.76rem;
	}

	.ld-option.good {
		z-index: 5;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.5rem 0.3rem rgba(245, 166, 35, 0.6);
		filter: brightness(1.05);
		animation: os-door-open 720ms cubic-bezier(0.3, 1.3, 0.5, 1) both;
	}

	.ld-option.wrong {
		z-index: 5;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26),
			0 0.35rem 0.7rem rgba(60, 40, 15, 0.28);
		animation: os-option-wobble 420ms ease-in-out 1;
	}

	@keyframes os-door-open {
		0% {
			transform: perspective(34rem) rotateY(0deg) scale(1);
		}
		45% {
			transform: perspective(34rem) rotateY(-22deg) scale(1.04);
		}
		100% {
			transform: perspective(34rem) rotateY(-10deg) scale(1.03);
		}
	}

	.ld-burst {
		top: 40%;
	}

	.ld-flower {
		position: absolute;
		bottom: 0.1rem;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.44rem 0 0 -0.13rem #ffffff,
			-0.44rem 0 0 -0.13rem #ffffff,
			0 0.44rem 0 -0.13rem #ffffff,
			0 -0.44rem 0 -0.13rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}

	.ld-flower-1 {
		left: 1.1rem;
	}

	.ld-flower-2 {
		right: 1.2rem;
	}

	/* ── C — Postcard stamps (ps-) ─────────────────────────────────────────── */
	.ps-stage {
		background:
			repeating-linear-gradient(180deg, rgba(120, 72, 28, 0.16) 0 2px, transparent 2px 3.1rem),
			linear-gradient(180deg, #d9a363 0%, #c98f4d 48%, #b07436 100%);
		padding: 0.5rem 0.6rem 0.95rem;
	}

	.ps-desk {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.ps-pad {
		position: absolute;
		left: 1rem;
		top: 0.75rem;
		width: 3.3rem;
		height: 2.3rem;
		border-radius: 0.55rem;
		border: 0.2rem solid #f3dcc2;
		background: linear-gradient(180deg, #4a5a94, #33406e);
		box-shadow: 0 0.22rem 0.4rem rgba(40, 25, 10, 0.3);
		transform: rotate(-6deg);
	}

	.ps-pad::before {
		content: '';
		position: absolute;
		inset: 0.32rem;
		border-radius: 0.28rem;
		background: #5f74b8;
	}

	.ps-pencil {
		position: absolute;
		right: 5rem;
		top: 1.55rem;
		width: 4rem;
		height: 0.55rem;
		border-radius: 0.3rem;
		background: linear-gradient(90deg, #f5a623 0 80%, #f3dcc2 80% 93%, #4a342e 93% 100%);
		box-shadow: 0 0.12rem 0.25rem rgba(40, 25, 10, 0.28);
		transform: rotate(18deg);
		animation: os-pencil-wiggle 3.8s ease-in-out infinite;
	}

	@keyframes os-pencil-wiggle {
		0%,
		100% {
			transform: rotate(18deg) translateY(0);
		}
		50% {
			transform: rotate(22deg) translateY(-0.14rem);
		}
	}

	.ps-top {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: center;
		min-height: 10.8rem;
		padding: 0.35rem 0 0.25rem;
	}

	.ps-bunny {
		right: 0.75rem;
		top: 0.45rem;
		width: 3.8rem;
		height: 3.8rem;
	}

	.ps-card {
		position: relative;
		display: grid;
		grid-template-columns: 8.2rem minmax(0, 1fr);
		grid-template-rows: auto 1fr;
		align-items: center;
		gap: 0.4rem 0.7rem;
		width: min(84%, 22rem);
		padding: 0.55rem 0.65rem 0.6rem;
		border-radius: 0.7rem;
		border: 2px solid #e6d3b4;
		background: linear-gradient(180deg, #fffdf7, #fff7e8);
		box-shadow:
			0 0.35rem 0.7rem rgba(40, 25, 10, 0.3),
			inset 0 0 0 0.2rem #fffdf7;
		transform: rotate(-1.2deg);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.ps-card.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.32),
			0 0.35rem 0.8rem rgba(40, 25, 10, 0.3);
	}

	.ps-art {
		grid-row: 1 / span 2;
		width: 8.2rem;
		height: 8.2rem;
		border-radius: 0.45rem;
		overflow: hidden;
		box-shadow: inset 0 0 0 2px rgba(214, 180, 130, 0.4);
	}

	.ps-card-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.4rem;
		align-self: end;
	}

	.ps-postmark {
		display: grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		border: 2px dashed #c9a06a;
		color: #b98a5a;
		font-size: 0.48rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		transform: rotate(-10deg);
	}

	.ps-stamp-blank {
		width: 2.1rem;
		height: 2.5rem;
		border-radius: 0.2rem;
		border: 2px dashed #d8bfa0;
		background: repeating-linear-gradient(45deg, #fdf3e2 0 0.28rem, #ffffff 0.28rem 0.56rem);
		transform: rotate(3deg);
	}

	.ps-lines {
		display: grid;
		gap: 0.5rem;
		padding-top: 0.15rem;
		align-self: start;
	}

	.ps-lines i {
		display: block;
		width: 100%;
		height: 2px;
		border-radius: 999px;
		background: #e2cba8;
	}

	.ps-lines i:nth-child(2) {
		width: 76%;
	}

	.ps-lines i:nth-child(3) {
		width: 88%;
	}

	.ps-seal {
		position: absolute;
		right: 0.45rem;
		top: -0.8rem;
		z-index: 5;
		display: inline-flex;
		align-items: center;
		gap: 0.22rem;
		padding: 0.2rem 0.7rem;
		border-radius: 999px;
		border: 2px solid #fffdf7;
		background: radial-gradient(circle at 35% 30%, #ffd166, #f5a623 65%, #d98a1f);
		color: #ffffff;
		font-size: 0.82rem;
		font-weight: 800;
		letter-spacing: 0.02em;
		white-space: nowrap;
		box-shadow: 0 0.2rem 0.5rem rgba(140, 90, 20, 0.35);
		transform: rotate(6deg);
		pointer-events: none;
		animation: os-seal-pop 340ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ps-seal::before {
		content: '★';
		font-size: 0.72rem;
	}

	@keyframes os-seal-pop {
		from {
			opacity: 0;
			transform: rotate(6deg) scale(0.5);
		}
		to {
			opacity: 1;
			transform: rotate(6deg) scale(1);
		}
	}

	.ps-options {
		align-items: flex-end;
		gap: 1.5rem;
		padding: 0.55rem 0.3rem 0;
	}

	.ps-option {
		min-width: 8.4rem;
		padding: 1.05rem 1.1rem 0.55rem;
		border-radius: 0.7rem 0.7rem 0.9rem 0.9rem;
		border: 3px solid #8a5726;
		background: linear-gradient(180deg, #fff7e8, #f3dcc2);
		box-shadow:
			0 0.32rem 0 #8a5726,
			0 0.5rem 0.8rem rgba(40, 25, 10, 0.28);
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			border-color 160ms ease,
			background-color 160ms ease;
	}

	.ps-handle {
		position: absolute;
		left: 50%;
		top: -0.62rem;
		width: 3.6rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border-radius: 999px 999px 0.55rem 0.55rem;
		border: 2px solid #8a5726;
		background: linear-gradient(180deg, #d9a363, #a86d34);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 235, 205, 0.45),
			0 0.18rem 0.3rem rgba(40, 25, 10, 0.25);
		pointer-events: none;
	}

	.ps-base.os-option-label {
		display: block;
		font-size: 1.35rem;
		font-weight: 800;
		line-height: 1.2;
		pointer-events: none;
	}

	.ps-option.good {
		z-index: 5;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff6e2, #ffe6bf);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: os-stamp-thump 640ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	.ps-option.wrong {
		z-index: 5;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.26),
			0 0.32rem 0 #8a5726;
		animation: os-option-wobble 420ms ease-in-out 1;
	}

	@keyframes os-stamp-thump {
		0% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.55rem) scale(1.03);
		}
		55% {
			transform: translateY(0.18rem) scale(0.98);
		}
		75% {
			transform: translateY(-0.12rem) scale(1.01);
		}
		100% {
			transform: translateY(0) scale(1);
		}
	}

	.ps-burst {
		top: 32%;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.os-win-art {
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

	.os-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.os-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.os-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.os-win-stars span:nth-child(2) {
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
		flex: none;
		color: var(--ink-soft);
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

		.os-prompt {
			font-size: 1.32rem;
		}

		.os-helper {
			font-size: 0.84rem;
		}

		.os-stage {
			border-radius: 1.15rem;
		}

		.os-burst {
			left: 50%;
		}

		.pf-stage {
			padding: 0.35rem 0.45rem 0.85rem;
		}

		.pf-top {
			min-height: 12.4rem;
		}

		.pf-frame {
			width: min(54%, 11rem);
			padding: 0.45rem;
		}

		.pf-mat {
			padding: 0.32rem;
		}

		.pf-bunny {
			left: 0.4rem;
			bottom: 0.35rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.pf-plant {
			right: 0.4rem;
			bottom: 0.3rem;
			width: 3.1rem;
			height: 3.9rem;
		}

		.pf-pot {
			width: 1.85rem;
			height: 1.35rem;
		}

		.pf-leaf {
			bottom: 1.25rem;
			width: 0.9rem;
			height: 1.95rem;
		}

		.pf-leaf-1 {
			margin-left: -0.9rem;
		}

		.pf-leaf-2 {
			height: 2.3rem;
			margin-left: -0.375rem;
		}

		.pf-leaf-3 {
			margin-left: 0.15rem;
		}

		.pf-lamp {
			right: 0.7rem;
			width: 2.4rem;
		}

		.pf-lamp-shade {
			width: 2.3rem;
			height: 1.3rem;
		}

		.pf-lamp-glow {
			width: 2.9rem;
			height: 2.9rem;
		}

		.pf-wainscot {
			height: 1.7rem;
		}

		.pf-options {
			gap: 0.65rem;
		}

		.pf-option {
			min-width: 7rem;
			min-height: 4.4rem;
			padding: 0.45rem 1.1rem;
			border-radius: 1.1rem;
			font-size: 1.32rem;
		}

		.ld-stage {
			padding: 0.35rem 0.45rem 0.75rem;
		}

		.ld-top {
			height: 7.2rem;
		}

		.ld-bunny {
			left: 0.45rem;
			top: 0.4rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.ld-sign {
			padding: 0.26rem;
		}

		.ld-art {
			width: 5.4rem;
			height: 5.4rem;
		}

		.ld-bush {
			right: 0.5rem;
			bottom: 0.2rem;
			width: 1.5rem;
			height: 1.5rem;
		}

		.ld-sun {
			top: 0.55rem;
			right: 1.1rem;
			width: 2.1rem;
			height: 2.1rem;
		}

		.ld-cloud-1 {
			top: 1rem;
			left: 30%;
			width: 2.8rem;
			height: 0.8rem;
		}

		.ld-cloud-2 {
			top: 2rem;
			left: 55%;
			width: 2.1rem;
			height: 0.65rem;
		}

		.ld-butterfly-1 {
			top: 2.2rem;
			left: 34%;
		}

		.ld-butterfly-2 {
			top: 1.3rem;
			left: 66%;
		}

		.ld-hill-1 {
			top: 2.8rem;
			height: 3rem;
		}

		.ld-hill-2 {
			top: 2.5rem;
			height: 3.3rem;
		}

		.ld-doors {
			gap: 1.15rem;
			padding: 0.2rem 0.15rem 0.35rem;
		}

		.ld-option[data-option='big'] {
			width: 7.3rem;
			height: 9.3rem;
			border-radius: 3.8rem 3.8rem 0.5rem 0.5rem;
		}

		.ld-option[data-option='small'] {
			width: 4.9rem;
			height: 6rem;
			border-radius: 2.5rem 2.5rem 0.45rem 0.45rem;
		}

		.ld-door-window {
			top: 0.8rem;
			width: 2.5rem;
			height: 2.5rem;
		}

		.ld-option[data-option='small'] .ld-door-window {
			top: 0.6rem;
			width: 1.5rem;
			height: 1.5rem;
		}

		.ld-knob {
			right: 0.85rem;
		}

		.ld-plate {
			bottom: 0.55rem;
			padding: 0.13rem 0.5rem;
			font-size: 0.8rem;
		}

		.ld-option[data-option='small'] .ld-plate {
			bottom: 0.38rem;
			padding: 0.1rem 0.36rem;
			font-size: 0.68rem;
		}

		.ld-flower {
			width: 0.68rem;
			height: 0.68rem;
			box-shadow:
				0.35rem 0 0 -0.1rem #ffffff,
				-0.35rem 0 0 -0.1rem #ffffff,
				0 0.35rem 0 -0.1rem #ffffff,
				0 -0.35rem 0 -0.1rem #ffffff;
		}

		.ld-flower-1 {
			left: 0.55rem;
		}

		.ld-flower-2 {
			right: 0.6rem;
		}

		.ps-stage {
			padding: 0.4rem 0.45rem 0.85rem;
		}

		.ps-pad {
			left: 0.45rem;
			top: 0.45rem;
			width: 2.4rem;
			height: 1.7rem;
		}

		.ps-pencil {
			right: 3.9rem;
			top: 1.25rem;
			width: 2.9rem;
			height: 0.45rem;
		}

		.ps-top {
			min-height: 8.9rem;
		}

		.ps-bunny {
			right: 0.4rem;
			top: 0.35rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.ps-card {
			grid-template-columns: 6.6rem minmax(0, 1fr);
			gap: 0.3rem 0.5rem;
			width: 86%;
			padding: 0.4rem 0.45rem 0.45rem;
		}

		.ps-art {
			width: 6.6rem;
			height: 6.6rem;
		}

		.ps-postmark {
			width: 2.3rem;
			height: 2.3rem;
			font-size: 0.4rem;
		}

		.ps-stamp-blank {
			width: 1.6rem;
			height: 1.95rem;
		}

		.ps-lines {
			gap: 0.38rem;
		}

		.ps-seal {
			font-size: 0.72rem;
			padding: 0.16rem 0.55rem;
			top: -0.7rem;
			right: 0.3rem;
		}

		.ps-options {
			gap: 1.05rem;
			padding: 0.5rem 0.1rem 0;
		}

		.ps-option {
			min-width: 7.2rem;
			padding: 0.95rem 0.8rem 0.48rem;
		}

		.ps-handle {
			width: 3.1rem;
			height: 1.3rem;
		}

		.ps-base.os-option-label {
			font-size: 1.24rem;
		}

		.os-win-cue {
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
		.proto-shell :global(.batch-scene-art *),
		.pf-lamp-glow,
		.pf-leaf,
		.pf-option.good,
		.pf-option.wrong,
		.ld-sun,
		.ld-cloud,
		.ld-butterfly,
		.ld-option.good,
		.ld-option.wrong,
		.ps-pencil,
		.ps-option.good,
		.ps-option.wrong,
		.ps-seal,
		.os-tick,
		.os-bunny.hop,
		.os-burst,
		.os-spark,
		.os-win-art,
		.os-win-cue :global(svg) {
			animation: none !important;
		}

		.os-burst {
			display: none !important;
		}

		.pf-option.good,
		.pf-option.wrong,
		.ld-option.good,
		.ld-option.wrong,
		.ps-option.good,
		.ps-option.wrong,
		.ps-seal,
		.os-tick,
		.os-bunny.hop {
			transform: none !important;
		}
	}
</style>
