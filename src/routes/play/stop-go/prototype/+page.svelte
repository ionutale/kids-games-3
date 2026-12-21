<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Stop or go redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared BatchSceneArt
	 * (game="stop-go" scenes), BunnyFace (face.happy), FruitArt (apple +
	 * watermelon) and Confetti:
	 *   A Crosswalk signal (cs-) — sunny street corner, signal pole, crossing buttons.
	 *   B Gate control booth (gb-) — rail-crossing booth, monitor, levers, barrier.
	 *   C Bunny's crossing paddles (gp-) — school crossing, lollipop sign, paddles.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		STOP_GO_SCENES,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/stop-go-prototype.js';
	import { MAX_STOP_GO_LEVEL, SCENE_ANSWER, STOP_GO_ROUNDS, type StopGoId } from '#lib/stop-go.js';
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
	const STRIPES = [0, 1, 2, 3, 4, 5];
	const PENNANTS = [0, 1, 2, 3, 4, 5, 6];
	const MONITOR_DOTS = [0, 1, 2];
	const SAMPLE_SCENES = STOP_GO_SCENES.map((scene) => ({
		scene,
		answer: SCENE_ANSWER[scene],
		artKey: `batch.stop-go.${scene}`
	}));

	let hydrated = $state(false);
	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/stop-go', { locale }));

	onMount(() => {
		try {
			const requested = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(requested)) iteration = requested;
		} catch {
			/* keep the default variant */
		}
		hydrated = true;
	});

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<StopGoId | null>(null);
	let wrongValue = $state<StopGoId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.stopgo_prompt());
	const hintText = $derived(m.stopgo_hint());
	const kickerText = $derived(`Board ${board + 1} of ${TOTAL_DEMO_BOARDS} · ${current.label}`);
	const helperText = $derived(
		correct ? m.correctTap() : wrongActive ? active.helperWrong : active.helperIdle
	);

	function labelFor(value: StopGoId): string {
		return value === 'stop' ? m.stopgo_stop() : m.stopgo_go();
	}

	function boardSummary(b: (typeof DEMO_BOARDS)[number]): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} · options ${b.options.join('/')} → ${b.answer}`;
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
		if (index < 0 || index >= TOTAL_HONEY_PIPS) return;
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: StopGoId): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			picked = value;
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced() || board >= TOTAL_HONEY_PIPS) {
				fillPip(board);
			} else {
				later(PIP_DELAY_MS, () => fillPip(board));
			}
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
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			/* history unavailable */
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

	// ── State panel ─────────────────────────────────────────────────────────
	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		round: done ? '—' : `${current.scene} → ${current.answer}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked
				? `Picked ${picked} ✓`
				: wrongActive && picked
					? `Picked ${picked} · not ${current.answer}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="sg-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="sg-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done sg-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="sg-win-art" aria-hidden="true">
			<span class="sg-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="sg-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="sg-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Stop or go redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-hydrated={hydrated}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Stop or go — mechanics</h1>
		<p>
			Learning goal: <strong>{m.stopgo_desc()}</strong> Existing shape: a scene from
			<code>BatchSceneArt</code> with <code>game="stop-go"</code> and the localized prompt
			<code>stopgo_prompt</code> (<strong class="proto-prompt">“{promptText}”</strong>), hint
			<code>stopgo_hint</code> (<strong class="proto-hint">“{hintText}”</strong>) and the two labels
			<code>stopgo_stop</code> / <code>stopgo_go</code>
			(<strong>“{labelFor('stop')}” / “{labelFor('go')}”</strong>). <code>STOP_GO_LEVELS</code>
			widens the scene pool across {MAX_STOP_GO_LEVEL} levels, <code>SCENE_ANSWER</code> maps each
			scene to stop or go and <code>pickRounds</code> deals <code>STOP_GO_ROUNDS</code>
			({STOP_GO_ROUNDS}) rounds. This round prototypes three genuinely different mechanics over the
			same four demo boards mirroring the level ladder (levels 1, 4, 7, 10) and validated against
			<code>STOP_GO_LEVELS</code>/<code>pickRounds</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Crosswalk signal</strong>
			— a sunny street corner with sky, sun, clouds, skyline, road and zebra crossing; the shared scene
			board sits in a wooden frame beside the three-lamp signal post while Bunny waits at the curb. Tap
			the Stop or Go crossing button: the matching lamp lights, a honey ring closes round the button,
			6 sparks fly and Bunny hops.
			<strong>B Gate control booth</strong>
			— a rail-crossing booth with a wall lamp, a window onto a striped barrier arm, a monitor playing
			the shared scene and Bunny as operator. Flip the Stop or Go lever: its knob slides home, the pilot
			lamp lights, the barrier opens for go, a honey ring, 6 sparks and Bunny hop follow.
			<strong>C Bunny's crossing paddles</strong>
			— a sunny school crossing with sun, cloud, hills, pennants and zebra stripes; Bunny is crossing
			guard beside a lollipop sign and the shared scene board. Raise the Stop or Go paddle: the crossing
			beacon glows, the paddle lifts inside a honey ring with 6 sparks and Bunny hops. Every right answer
			also gives localized <code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>),
			6 sparks and a 1040 ms honey-pip hold (the hold pip waits empty, fills after 140 ms, and the
			board advances when the 1040 ms hold ends); every wrong answer gives localized
			<code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock on both
			choices (no fail state, misses counted). The 4th-board win card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and Play
			again. Shared art only:
			<code>BatchSceneArt</code> (game="stop-go", the 6 scenes), <code>BunnyFace</code> (<code>
				face.happy
			</code>), <code>FruitArt</code> (apple + watermelon) and <code>Confetti</code> — existing shared
			components and art keys, no new art keys or messages in this mechanics round. Play all three, then
			pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Stop or go mechanics">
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
				<p class="proto-kicker">{kickerText}</p>
				<h2 class="proto-title">{m.stopgo_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips sg-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip sg-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="sg-prompt">{promptText}</p>
				<p class="sg-hint">{hintText}</p>
				<p class="sg-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Crosswalk signal ─────────────────────────────────── -->
				<div
					class="sg-stage cs-stage"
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
						<div class="cs-road" aria-hidden="true">
							<span class="cs-zebra">
								{#each STRIPES as stripe (stripe)}<i></i>{/each}
							</span>
						</div>
						<div class="cs-scene">
							<div class="cs-sky" aria-hidden="true">
								<span class="cs-sun"></span>
								<span class="cs-cloud cs-cloud-1"></span>
								<span class="cs-cloud cs-cloud-2"></span>
								<span class="cs-building cs-building-1"></span>
								<span class="cs-building cs-building-2"></span>
								<span class="cs-building cs-building-3"></span>
								<span class="cs-butterfly cs-butterfly-1"></span>
								<span class="cs-butterfly cs-butterfly-2"></span>
							</div>
							<div class="cs-pole" aria-hidden="true">
								<span class="cs-signal">
									<span class="cs-lamp cs-lamp-red" class:on={correct && current.answer === 'stop'}
									></span>
									<span class="cs-lamp cs-lamp-amber"></span>
									<span class="cs-lamp cs-lamp-green" class:on={correct && current.answer === 'go'}
									></span>
								</span>
							</div>
							<div class="cs-bunny sg-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="cs-board">
								<span class="cs-board-pin" aria-hidden="true"></span>
								<div class="cs-screen">
									<BatchSceneArt game="stop-go" scene={current.scene} />
								</div>
							</div>
						</div>
						<div class="sg-options cs-options" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const isGood = correct && option === current.answer}
								{@const isWrong = wrongActive && option === wrongValue}
								<button
									type="button"
									class="sg-option cs-button cs-{option}"
									class:good={isGood}
									class:wrong={isWrong}
									data-option={option}
									data-index={index}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="cs-button-icon" aria-hidden="true"></span>
									<span class="cs-button-word sg-option-word">{labelFor(option)}</span>
									{#if isGood}{@render sparks('cs-burst')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Gate control booth ───────────────────────────────── -->
				<div
					class="sg-stage gb-stage"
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
						<div class="gb-booth" aria-hidden="true">
							<span class="gb-wall-lamp"></span>
							<span class="gb-wall-panel gb-wall-panel-1"></span>
							<span class="gb-wall-panel gb-wall-panel-2"></span>
						</div>
						<div class="gb-scene">
							<div class="gb-window" aria-hidden="true">
								<span class="gb-window-sun"></span>
								<span class="gb-window-hill"></span>
								<span class="gb-window-road"></span>
								<span class="gb-gate-post"></span>
								<span class="gb-arm" class:open={correct && current.answer === 'go'}></span>
							</div>
							<div class="gb-monitor-wrap">
								<div class="gb-monitor">
									<div class="gb-monitor-top" aria-hidden="true">
										{#each MONITOR_DOTS as dot (dot)}<i></i>{/each}
									</div>
									<div class="gb-screen">
										<BatchSceneArt game="stop-go" scene={current.scene} />
										<span class="gb-scan" aria-hidden="true"></span>
									</div>
									<div class="gb-pilots" aria-hidden="true">
										<span class="gb-led gb-led-stop" class:on={correct && current.answer === 'stop'}
										></span>
										<span class="gb-led gb-led-go" class:on={correct && current.answer === 'go'}
										></span>
									</div>
								</div>
								<span class="gb-stand" aria-hidden="true"></span>
							</div>
							<div class="gb-bunny sg-bunny" class:hop={correct} aria-hidden="true">
								<span class="gb-headset"></span>
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
						<div class="gb-desk">
							<span class="gb-hazard" aria-hidden="true"></span>
							<div class="sg-options gb-levers" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									{@const isGood = correct && option === current.answer}
									{@const isWrong = wrongActive && option === wrongValue}
									<button
										type="button"
										class="sg-option gb-lever gb-lever-{option}"
										class:good={isGood}
										class:wrong={isWrong}
										data-option={option}
										data-index={index}
										disabled={feedback !== null}
										aria-label={labelFor(option)}
										onclick={() => answer(option)}
									>
										<span class="gb-lever-track" aria-hidden="true">
											<i class="gb-lever-knob"></i>
										</span>
										<span class="gb-lever-word sg-option-word">{labelFor(option)}</span>
										{#if isGood}{@render sparks('gb-burst')}{/if}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Bunny's crossing paddles ─────────────────────────── -->
				<div
					class="sg-stage gp-stage"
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
						<div class="gp-sky" aria-hidden="true">
							<span class="gp-sun"></span>
							<span class="gp-cloud"></span>
							<span class="gp-hill gp-hill-1"></span>
							<span class="gp-hill gp-hill-2"></span>
							<span class="gp-butterfly gp-butterfly-1"></span>
							<span class="gp-butterfly gp-butterfly-2"></span>
						</div>
						<div class="gp-bunting" aria-hidden="true">
							{#each PENNANTS as flag (flag)}<i class="gp-pennant"></i>{/each}
						</div>
						<div class="gp-road" aria-hidden="true">
							<span class="gp-zebra">
								{#each STRIPES as stripe (stripe)}<i></i>{/each}
							</span>
						</div>
						<div class="gp-scene">
							<div class="gp-lollipop" aria-hidden="true">
								<span class="gp-lollipop-pole"></span>
								<span class="gp-lollipop-face"><i></i></span>
								<span class="gp-beacon" class:on={correct}></span>
							</div>
							<div class="gp-bunny sg-bunny" class:hop={correct} aria-hidden="true">
								<span class="gp-cap"></span>
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="gp-board">
								<div class="gp-screen">
									<BatchSceneArt game="stop-go" scene={current.scene} />
								</div>
							</div>
						</div>
						<div class="sg-options gp-paddles" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const isGood = correct && option === current.answer}
								{@const isWrong = wrongActive && option === wrongValue}
								<button
									type="button"
									class="sg-option gp-paddle gp-paddle-{option}"
									class:good={isGood}
									class:wrong={isWrong}
									data-option={option}
									data-index={index}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="gp-paddle-face" aria-hidden="true">
										<i class="gp-paddle-glyph"></i>
									</span>
									<span class="gp-paddle-word sg-option-word">{labelFor(option)}</span>
									{#if isGood}{@render sparks('gp-burst')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback sg-feedback"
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
					<dt>Round</dt>
					<dd data-state="round">{statePanel.round}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Stop or go">
		<h2>
			Shared art reused
			<small>
				6 <code>batch.stop-go.*</code> scenes through the original <code>BatchSceneArt</code>,
				<code>BunnyFace</code> (<code>face.happy</code>), the realistic <code>fruit.apple</code> +
				<code>fruit.watermelon</code> win card stickers and <code>Confetti</code> — no new art keys or
				messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each SAMPLE_SCENES as item (item.scene)}
				<figure class="cue-item" data-cue={`scene:${item.scene}`}>
					<span class="cue-art cue-scene"><BatchSceneArt game="stop-go" scene={item.scene} /></span>
					<figcaption>
						<code>{item.artKey}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-cue="face:happy">
				<span class="cue-art cue-face"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-cue="fruit:apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-cue="fruit:watermelon">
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

	.sg-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.sg-pips .sg-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.sg-pips .sg-pip.full {
		transform: scale(1.12);
	}

	.sg-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.sg-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.sg-helper {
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

	.sg-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.sg-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared stage + option chrome ─────────────────────────────────────── */
	.sg-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.sg-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.sg-options [data-option] {
		-webkit-tap-highlight-color: transparent;
	}

	.sg-option {
		position: relative;
		font: inherit;
		cursor: pointer;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			filter 180ms ease;
	}

	.sg-option:disabled {
		cursor: default;
	}

	.sg-option.good {
		z-index: 5;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.34),
			0 0.5rem 0.9rem rgba(80, 45, 20, 0.3);
		animation: sg-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sg-option.wrong {
		z-index: 5;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.28),
			0 0.4rem 0.6rem rgba(80, 45, 20, 0.25);
		animation: sg-option-wobble 420ms ease-in-out 1 both;
	}

	@keyframes sg-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.02);
		}
	}

	@keyframes sg-option-wobble {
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

	.sg-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.sg-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: sg-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.sg-spark:nth-child(2n) {
		background: #ffd166;
	}

	.sg-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes sg-spark-fly {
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

	.sg-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.cs-bunny,
	.gb-bunny,
	.gp-bunny {
		position: absolute;
		z-index: 3;
	}

	.cs-bunny :global(svg),
	.gb-bunny :global(svg),
	.gp-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cs-bunny.hop,
	.gb-bunny.hop,
	.gp-bunny.hop {
		animation: sg-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes sg-bunny-hop {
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

	/* ── Shared scene art sizing ──────────────────────────────────────────── */
	.cs-screen :global(.batch-scene-art),
	.gb-screen :global(.batch-scene-art),
	.gp-screen :global(.batch-scene-art),
	.cue-scene :global(.batch-scene-art) {
		display: block;
		margin: 0;
		width: 100%;
		height: 100%;
	}

	.cs-screen,
	.gp-screen {
		display: grid;
		place-items: center;
	}

	/* ── Shared ambient keyframes ──────────────────────────────────────────── */
	@keyframes sg-sun-pulse {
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

	@keyframes sg-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes sg-butterfly-flutter {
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

	@keyframes sg-pennant-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes sg-scan-sweep {
		from {
			transform: translateY(-1.4rem);
		}
		to {
			transform: translateY(8.6rem);
		}
	}

	/* ── A — Crosswalk signal (cs-) ────────────────────────────────────────── */
	.cs-stage {
		background: linear-gradient(180deg, #b9e0fb 0%, #dff1ff 26%, #d4ecff 46%, #c6e6fb 100%);
	}

	.cs-road {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 7.6rem;
		z-index: 1;
		background: linear-gradient(180deg, #7b8088, #5b6068);
		box-shadow: inset 0 0.24rem 0 #e7ddcc;
		pointer-events: none;
	}

	.cs-zebra {
		position: absolute;
		left: 6%;
		right: 6%;
		bottom: 0.6rem;
		height: 3.6rem;
		display: flex;
		gap: 0.55rem;
		opacity: 0.9;
	}

	.cs-zebra i {
		flex: 1;
		border-radius: 0.18rem;
		background: rgba(255, 253, 247, 0.92);
		transform: skewX(-10deg);
	}

	.cs-scene {
		position: relative;
		z-index: 2;
		height: 11.4rem;
	}

	.cs-sun {
		position: absolute;
		top: 0.55rem;
		left: 42%;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: sg-sun-pulse 3.6s ease-in-out infinite;
	}

	.cs-cloud {
		position: absolute;
		width: 3.9rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.2rem 0.32rem 0 -0.2rem #ffffff,
			-1rem 0.32rem 0 -0.28rem #ffffff;
		animation: sg-cloud-drift 11s ease-in-out infinite alternate;
	}

	.cs-cloud-1 {
		top: 1.2rem;
		left: 19%;
	}

	.cs-cloud-2 {
		top: 2.5rem;
		left: 47%;
		width: 2.8rem;
		height: 0.8rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.cs-building {
		position: absolute;
		bottom: 2.4rem;
		border-radius: 0.35rem 0.35rem 0 0;
		background-color: #c9b8e6;
		background-image: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.55) 0 0.42rem,
			transparent 0.42rem 0.95rem
		);
		background-size: 100% 0.5rem;
		background-position: 0.3rem 0.45rem;
		background-repeat: repeat-y;
		box-shadow: 0 0.16rem 0 rgba(60, 50, 90, 0.18);
		opacity: 0.95;
	}

	.cs-building-1 {
		left: 15%;
		width: 3.2rem;
		height: 4rem;
	}

	.cs-building-2 {
		left: 33%;
		width: 3.9rem;
		height: 3rem;
		background-color: #f4c7a1;
	}

	.cs-building-3 {
		left: 52%;
		width: 3.3rem;
		height: 4.5rem;
		background-color: #b9d7f2;
	}

	.cs-butterfly,
	.gp-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: sg-butterfly-flutter 2.9s ease-in-out infinite;
	}

	.cs-butterfly-1 {
		top: 1.6rem;
		left: 34%;
	}

	.cs-butterfly-2 {
		top: 2.7rem;
		left: 57%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.cs-butterfly::before,
	.cs-butterfly::after,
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

	.cs-butterfly::before,
	.gp-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.cs-butterfly::after,
	.gp-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.cs-pole {
		position: absolute;
		left: 1.25rem;
		top: 0.5rem;
		width: 0.55rem;
		height: 8.8rem;
		z-index: 3;
		border-radius: 0.3rem;
		background: linear-gradient(90deg, #8d96a0, #5d6670);
		box-shadow: 0 0.2rem 0.4rem rgba(40, 50, 60, 0.25);
	}

	.cs-signal {
		position: absolute;
		left: 50%;
		top: 0;
		transform: translateX(-50%);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.22rem;
		width: 2.5rem;
		padding: 0.34rem 0;
		border-radius: 0.8rem;
		border: 2px solid #2b3038;
		background: linear-gradient(180deg, #454b55, #2f343c);
		box-shadow: 0 0.25rem 0.5rem rgba(30, 35, 45, 0.3);
	}

	.cs-lamp {
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 50%;
		background: #55504c;
		transition:
			background-color 180ms ease,
			box-shadow 180ms ease,
			transform 180ms ease;
	}

	.cs-lamp-red {
		background: #6e3b38;
	}

	.cs-lamp-amber {
		background: #6e5c36;
	}

	.cs-lamp-green {
		background: #3d6247;
	}

	.cs-lamp-red.on {
		background: #e4574f;
		box-shadow:
			0 0 0 0.18rem rgba(255, 255, 255, 0.35),
			0 0 0.9rem 0.25rem rgba(228, 87, 79, 0.85);
		transform: scale(1.06);
	}

	.cs-lamp-green.on {
		background: #5da85f;
		box-shadow:
			0 0 0 0.18rem rgba(255, 255, 255, 0.35),
			0 0 0.9rem 0.25rem rgba(93, 168, 95, 0.85);
		transform: scale(1.06);
	}

	.cs-bunny {
		left: 2.5rem;
		bottom: 1.9rem;
		width: 4.1rem;
		height: 4.1rem;
	}

	.cs-board {
		position: absolute;
		right: 0.85rem;
		top: 0.55rem;
		width: 11.4rem;
		padding: 0.5rem;
		border-radius: 1rem;
		border: 2px solid #c58a4d;
		background: linear-gradient(180deg, #e2b376, #c98f4d);
		box-shadow:
			0 0.35rem 0 #8f5b28,
			0 0.6rem 0.9rem rgba(80, 45, 15, 0.25);
	}

	.cs-board-pin {
		position: absolute;
		left: 50%;
		top: -0.5rem;
		width: 0.9rem;
		height: 0.9rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffe7a6, #f5a623 65%, #c9841a);
		border: 2px solid #8f5b28;
	}

	.cs-screen {
		height: 8.8rem;
		padding: 0.1rem;
		border-radius: 0.7rem;
		border: 2px solid #a86d34;
		background: #fffdf7;
		overflow: hidden;
	}

	.cs-options {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.85rem;
		max-width: 25rem;
		margin: 0.25rem auto 0;
		padding: 0 0.85rem 1rem;
	}

	.cs-button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
		min-height: 3.8rem;
		padding: 0.45rem 0.8rem;
		border-radius: 999px;
		border: 3px solid #fff7ec;
		color: #ffffff;
		font-weight: 800;
		font-size: 1.3rem;
		line-height: 1;
	}

	.cs-stop {
		background: linear-gradient(180deg, #ef6a61, #d8483f);
		box-shadow:
			0 0.32rem 0 #9c2f2a,
			0 0.55rem 0.8rem rgba(40, 20, 15, 0.28);
	}

	.cs-go {
		background: linear-gradient(180deg, #6cbb6f, #468f4f);
		box-shadow:
			0 0.32rem 0 #2c6533,
			0 0.55rem 0.8rem rgba(20, 40, 20, 0.28);
	}

	.cs-stop.good,
	.cs-go.good {
		border-color: #f5a623;
	}

	.cs-button-icon {
		flex: none;
		width: 1.2rem;
		height: 1.2rem;
		background: #fffdf7;
	}

	.cs-stop .cs-button-icon {
		clip-path: polygon(30% 0, 70% 0, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0 70%, 0 30%);
	}

	.cs-go .cs-button-icon {
		clip-path: polygon(0 40%, 55% 40%, 55% 0, 100% 50%, 55% 100%, 55% 60%, 0 60%);
	}

	/* ── B — Gate control booth (gb-) ──────────────────────────────────────── */
	.gb-stage {
		background: linear-gradient(180deg, #4a4678 0%, #5d5480 42%, #6d5a76 62%, #8a6448 100%);
		padding-top: 0.1rem;
	}

	.gb-booth {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		background-image: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.045) 0 0.1rem,
			transparent 0.1rem 5.2rem
		);
	}

	.gb-wall-lamp {
		position: absolute;
		top: 0.42rem;
		left: 50%;
		width: 3.6rem;
		height: 0.5rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #ffe3a8;
		box-shadow: 0 0 1.5rem 0.55rem rgba(255, 214, 120, 0.7);
		animation: sg-sun-pulse 3.4s ease-in-out infinite;
	}

	.gb-wall-panel {
		position: absolute;
		top: 1.2rem;
		bottom: 6.4rem;
		width: 2.2rem;
		border-radius: 0.6rem;
		border: 1px solid rgba(255, 255, 255, 0.09);
		background: rgba(255, 255, 255, 0.04);
	}

	.gb-wall-panel-1 {
		left: 1.4%;
	}

	.gb-wall-panel-2 {
		right: 1.4%;
	}

	.gb-scene {
		position: relative;
		z-index: 2;
		height: 12.1rem;
	}

	.gb-window {
		position: absolute;
		left: 0.75rem;
		top: 0.85rem;
		width: 10.6rem;
		height: 7.5rem;
		border-radius: 0.9rem;
		border: 3px solid #2f2a4d;
		background: linear-gradient(180deg, #bfe3fb 0%, #e3f3ff 55%, #a9d888 100%);
		box-shadow:
			inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35),
			0 0.3rem 0.6rem rgba(20, 15, 40, 0.35);
		overflow: hidden;
	}

	.gb-window-sun {
		position: absolute;
		top: 0.55rem;
		right: 0.85rem;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1rem rgba(255, 210, 74, 0.65);
	}

	.gb-window-hill {
		position: absolute;
		left: -10%;
		right: -10%;
		bottom: 1.6rem;
		height: 2.5rem;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		background: #8fc46e;
	}

	.gb-window-road {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2rem;
		background: linear-gradient(180deg, #757a82, #5b6068);
		border-top: 0.18rem solid #e7ddcc;
	}

	.gb-window-road::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 50%;
		height: 0.16rem;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 253, 247, 0.85) 0 0.9rem,
			transparent 0.9rem 1.7rem
		);
	}

	.gb-gate-post {
		position: absolute;
		left: 1rem;
		bottom: 1.4rem;
		width: 0.55rem;
		height: 3.4rem;
		z-index: 2;
		border-radius: 0.25rem;
		background: linear-gradient(90deg, #8d96a0, #5d6670);
	}

	.gb-arm {
		position: absolute;
		left: 1.3rem;
		bottom: 3.85rem;
		width: 7.4rem;
		height: 0.52rem;
		z-index: 1;
		border-radius: 0.26rem;
		background: repeating-linear-gradient(45deg, #e4574f 0 0.55rem, #fff7ec 0.55rem 1.1rem);
		transform-origin: 0.25rem 50%;
		transform: rotate(0deg);
		box-shadow: 0 0.15rem 0.3rem rgba(30, 20, 15, 0.3);
		transition: transform 360ms ease;
	}

	.gb-arm.open {
		transform: rotate(-40deg);
	}

	.gb-monitor-wrap {
		position: absolute;
		left: 50%;
		top: 0.5rem;
		transform: translateX(-50%);
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.gb-monitor {
		width: 12.4rem;
		padding: 0.35rem 0.4rem 0.45rem;
		border-radius: 0.95rem;
		border: 3px solid #1f1c33;
		background: linear-gradient(180deg, #3a3550, #2a2640);
		box-shadow:
			0 0.35rem 0.7rem rgba(15, 10, 30, 0.4),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.12);
	}

	.gb-monitor-top {
		display: flex;
		gap: 0.22rem;
		padding: 0 0.15rem 0.28rem;
	}

	.gb-monitor-top i {
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: #6a638f;
	}

	.gb-monitor-top i:first-child {
		background: #f5a623;
	}

	.gb-screen {
		position: relative;
		height: 8.4rem;
		border-radius: 0.55rem;
		border: 2px solid #141226;
		background: #fffdf7;
		overflow: hidden;
		padding: 0.1rem;
	}

	.gb-scan {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1.4rem;
		background: linear-gradient(180deg, rgba(90, 169, 230, 0), rgba(140, 200, 255, 0.35));
		animation: sg-scan-sweep 2.8s linear infinite;
		pointer-events: none;
	}

	.gb-pilots {
		display: flex;
		justify-content: center;
		gap: 0.5rem;
		padding-top: 0.32rem;
	}

	.gb-led {
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		transition:
			background-color 180ms ease,
			box-shadow 180ms ease;
	}

	.gb-led-stop {
		background: #6e3b38;
	}

	.gb-led-go {
		background: #3d6247;
	}

	.gb-led-stop.on {
		background: #e4574f;
		box-shadow: 0 0 0.55rem 0.12rem rgba(228, 87, 79, 0.9);
	}

	.gb-led-go.on {
		background: #5da85f;
		box-shadow: 0 0 0.55rem 0.12rem rgba(93, 168, 95, 0.9);
	}

	.gb-stand {
		width: 2.4rem;
		height: 0.7rem;
		border-radius: 0 0 0.3rem 0.3rem;
		background: linear-gradient(#2a2640, #1f1c33);
	}

	.gb-bunny {
		right: 1.1rem;
		top: 2.3rem;
		width: 4.2rem;
		height: 4.2rem;
	}

	.gb-headset {
		position: absolute;
		top: -0.28rem;
		left: 15%;
		right: 15%;
		height: 1.5rem;
		z-index: 2;
		border: 0.26rem solid #2c2420;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
		pointer-events: none;
	}

	.gb-desk {
		position: relative;
		z-index: 4;
		margin-top: 0.1rem;
		padding: 0.95rem 0.9rem 0.95rem;
		border-radius: 0.9rem 1.1rem 1.15rem 1.15rem;
		border-top: 3px solid #e0b57c;
		background: linear-gradient(180deg, #c58a4d 0%, #a86d34 46%, #8a5726 100%);
		box-shadow: inset 0 0.15rem 0 rgba(255, 238, 210, 0.35);
	}

	.gb-hazard {
		position: absolute;
		left: 0.8rem;
		right: 0.8rem;
		top: 0.26rem;
		height: 0.42rem;
		border-radius: 999px;
		background: repeating-linear-gradient(45deg, #f5a623 0 0.55rem, #2c2420 0.55rem 1.1rem);
		opacity: 0.9;
		pointer-events: none;
	}

	.gb-levers {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.85rem;
		max-width: 25rem;
		margin: 0.4rem auto 0;
	}

	.gb-lever {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.32rem;
		min-height: 4.4rem;
		padding: 0.55rem 0.6rem 0.5rem;
		border-radius: 1rem;
		border: 2px solid #4a2f1c;
		background: linear-gradient(180deg, #fff8ea, #efd9b9);
		color: #4a2c2a;
		box-shadow:
			inset 0 0.15rem 0 rgba(255, 255, 255, 0.75),
			0 0.28rem 0 #6b4526,
			0 0.45rem 0.6rem rgba(30, 15, 5, 0.3);
	}

	.gb-lever-track {
		position: relative;
		display: block;
		width: 3.1rem;
		height: 1.35rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #3a2a20, #5c4636);
		box-shadow:
			inset 0 0.12rem 0.22rem rgba(0, 0, 0, 0.55),
			0 0.08rem 0 rgba(255, 255, 255, 0.25);
	}

	.gb-lever-knob {
		position: absolute;
		top: 0.15rem;
		left: 0.16rem;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffe7a6, #f5a623 62%, #c9841a);
		box-shadow: 0 0.1rem 0.18rem rgba(0, 0, 0, 0.35);
		transition:
			left 200ms ease,
			transform 200ms ease;
	}

	.gb-lever.good .gb-lever-knob {
		left: calc(100% - 1.21rem);
		transform: scale(1.08);
	}

	.gb-lever-word {
		font-weight: 800;
		font-size: 1.2rem;
		line-height: 1;
	}

	.gb-lever-stop .gb-lever-word {
		color: #c9433c;
	}

	.gb-lever-go .gb-lever-word {
		color: #3f8a48;
	}

	/* ── C — Bunny's crossing paddles (gp-) ────────────────────────────────── */
	.gp-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 24%,
			#d4efc0 46%,
			#a9d888 66%,
			#8fc46e 100%
		);
	}

	.gp-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.gp-sun {
		position: absolute;
		top: 0.7rem;
		right: 30%;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: sg-sun-pulse 3.8s ease-in-out infinite;
	}

	.gp-cloud {
		position: absolute;
		top: 1.5rem;
		left: 23%;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: sg-cloud-drift 12s ease-in-out infinite alternate;
	}

	.gp-hill {
		position: absolute;
		top: 4.5rem;
		height: 3.3rem;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.gp-hill-1 {
		left: -8%;
		width: 62%;
		background: #b4dd8c;
	}

	.gp-hill-2 {
		right: -10%;
		width: 66%;
		background: #9fd175;
	}

	.gp-butterfly-1 {
		top: 2.3rem;
		left: 34%;
	}

	.gp-butterfly-2 {
		top: 1.2rem;
		left: 58%;
		animation-delay: -1.2s;
		animation-duration: 3.3s;
	}

	.gp-bunting {
		position: absolute;
		top: 0.35rem;
		left: 7%;
		right: 7%;
		display: flex;
		justify-content: space-between;
		z-index: 2;
		pointer-events: none;
	}

	.gp-bunting::before {
		content: '';
		position: absolute;
		left: -1%;
		right: -1%;
		top: -0.1rem;
		height: 2px;
		background: #b98a5a;
	}

	.gp-pennant {
		position: relative;
		width: 0.85rem;
		height: 0.95rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: 50% 0;
		animation: sg-pennant-sway 2.8s ease-in-out infinite;
	}

	.gp-pennant:nth-child(2n) {
		background: #e4574f;
		animation-delay: -0.5s;
	}

	.gp-pennant:nth-child(3n) {
		background: #5aa9e6;
		animation-delay: -1.1s;
	}

	.gp-pennant:nth-child(4n) {
		background: #6aa84f;
		animation-delay: -1.7s;
	}

	.gp-pennant:nth-child(5n) {
		background: #9b7ed9;
		animation-delay: -2.1s;
	}

	.gp-road {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 8.6rem;
		z-index: 1;
		background: linear-gradient(180deg, #7b8088, #5b6068);
		box-shadow: inset 0 0.26rem 0 #efe3cf;
		pointer-events: none;
	}

	.gp-zebra {
		position: absolute;
		left: 7%;
		right: 7%;
		top: 0.55rem;
		height: 2.2rem;
		display: flex;
		gap: 0.42rem;
	}

	.gp-zebra i {
		flex: 1;
		border-radius: 0.16rem;
		background: rgba(255, 253, 247, 0.92);
		transform: skewX(-10deg);
	}

	.gp-scene {
		position: relative;
		z-index: 2;
		height: 11.4rem;
	}

	.gp-lollipop {
		position: absolute;
		left: 1.2rem;
		top: 0.5rem;
		width: 3.6rem;
		height: 8.8rem;
	}

	.gp-lollipop-pole {
		position: absolute;
		left: 50%;
		top: 3.1rem;
		bottom: 0;
		width: 0.42rem;
		transform: translateX(-50%);
		border-radius: 0.2rem;
		background: linear-gradient(90deg, #cf9552, #a86d34);
	}

	.gp-lollipop-face {
		position: absolute;
		left: 0;
		top: 0.45rem;
		display: grid;
		place-items: center;
		width: 3.5rem;
		height: 3.5rem;
		border-radius: 50%;
		border: 3px solid #fffdf7;
		background: radial-gradient(circle at 40% 35%, #ffd166, #f5a623 70%, #d98a1f);
		box-shadow:
			0 0.25rem 0 #b07436,
			0 0.35rem 0.5rem rgba(80, 45, 15, 0.25);
	}

	.gp-lollipop-face i {
		width: 1.7rem;
		height: 0.46rem;
		border-radius: 999px;
		background: #fffdf7;
		transform: rotate(-32deg);
		box-shadow: 0 0.58rem 0 -0.06rem rgba(255, 253, 247, 0.85);
	}

	.gp-beacon {
		position: absolute;
		left: 50%;
		top: 0.05rem;
		width: 1.15rem;
		height: 0.62rem;
		transform: translateX(-50%);
		border-radius: 999px 999px 0 0;
		background: #6b5b52;
		transition:
			background-color 180ms ease,
			box-shadow 180ms ease;
	}

	.gp-beacon.on {
		background: #f5a623;
		box-shadow: 0 0 0.7rem 0.22rem rgba(245, 166, 35, 0.9);
	}

	.gp-bunny {
		left: 4.8rem;
		bottom: 2.4rem;
		width: 4.2rem;
		height: 4.2rem;
	}

	.gp-cap {
		position: absolute;
		top: -0.32rem;
		left: 17%;
		right: 17%;
		height: 1rem;
		z-index: 2;
		border-radius: 999px 999px 0.3rem 0.3rem;
		background: linear-gradient(180deg, #5aa9e6, #3d7fb5);
		box-shadow: 0 0.12rem 0 rgba(30, 50, 80, 0.3);
		pointer-events: none;
	}

	.gp-board {
		position: absolute;
		right: 0.75rem;
		top: 0.55rem;
		width: 11.2rem;
		padding: 0.38rem;
		border-radius: 1rem;
		border: 3px solid #f5a623;
		background: linear-gradient(180deg, #fff3d6, #ffe3ac);
		box-shadow:
			0 0.35rem 0 #c4841a,
			0 0.55rem 0.8rem rgba(80, 60, 20, 0.22);
	}

	.gp-screen {
		height: 8.3rem;
		padding: 0.12rem;
		border-radius: 0.65rem;
		border: 2px dashed #e0b57c;
		background: #fffdf7;
		overflow: hidden;
	}

	.gp-paddles {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 2.4rem;
		padding: 0.35rem 0.8rem 0.95rem;
	}

	.gp-paddle {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
		min-width: 6.2rem;
		min-height: 6.2rem;
		padding: 0.5rem 0.6rem 0.45rem;
		border-radius: 1.25rem;
		border: 2px solid transparent;
		background: rgba(255, 253, 247, 0.93);
		color: #4a342e;
		box-shadow: 0 0.28rem 0.5rem rgba(30, 20, 10, 0.25);
	}

	.gp-paddle-face {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.5rem;
		height: 3.5rem;
		border-radius: 50%;
		border: 3px solid #fffdf7;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.gp-paddle-stop .gp-paddle-face {
		background: radial-gradient(circle at 40% 32%, #f0776f, #e4574f 58%, #c9433c);
		box-shadow: 0 0.22rem 0 #9c2f2a;
	}

	.gp-paddle-go .gp-paddle-face {
		background: radial-gradient(circle at 40% 32%, #74c378, #5da85f 58%, #3f8a48);
		box-shadow: 0 0.22rem 0 #2c6533;
	}

	.gp-paddle-glyph {
		width: 1.35rem;
		height: 1.35rem;
		background: #fffdf7;
	}

	.gp-paddle-stop .gp-paddle-glyph {
		clip-path: polygon(30% 0, 70% 0, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0 70%, 0 30%);
	}

	.gp-paddle-go .gp-paddle-glyph {
		clip-path: polygon(0 40%, 55% 40%, 55% 0, 100% 50%, 55% 100%, 55% 60%, 0 60%);
	}

	.gp-paddle.good .gp-paddle-face {
		transform: translateY(-0.2rem) rotate(-6deg) scale(1.06);
		box-shadow:
			0 0 0 0.2rem #f5a623,
			0 0.3rem 0.6rem rgba(80, 45, 15, 0.3);
	}

	.gp-paddle-word {
		font-weight: 800;
		font-size: 1.1rem;
		line-height: 1;
	}

	.gp-paddle-stop .gp-paddle-word {
		color: #c9433c;
	}

	.gp-paddle-go .gp-paddle-word {
		color: #3f8a48;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.sg-win-art {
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

	.sg-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.sg-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sg-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.sg-win-stars span:nth-child(2) {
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

	.cue-scene {
		padding: 0.2rem;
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

		.sg-prompt {
			font-size: 1.32rem;
		}

		.sg-helper {
			font-size: 0.84rem;
		}

		.sg-stage {
			border-radius: 1.15rem;
		}

		.cs-scene {
			height: 10.6rem;
		}

		.cs-sun {
			left: 33%;
			top: 0.5rem;
			width: 2.2rem;
			height: 2.2rem;
		}

		.cs-cloud-1 {
			top: 1rem;
			left: 15%;
			width: 2.8rem;
			height: 0.8rem;
		}

		.cs-cloud-2 {
			top: 2.1rem;
			left: 42%;
			width: 2.1rem;
			height: 0.62rem;
		}

		.cs-building-1 {
			left: 22%;
			width: 2.3rem;
			height: 2.9rem;
		}

		.cs-building-2 {
			left: 39%;
			width: 2.8rem;
			height: 2.3rem;
		}

		.cs-building-3 {
			left: 57%;
			width: 2.4rem;
			height: 3.2rem;
		}

		.cs-butterfly-1 {
			top: 1.6rem;
			left: 36%;
		}

		.cs-butterfly-2 {
			top: 2.7rem;
			left: 58%;
		}

		.cs-pole {
			left: 0.7rem;
			top: 0.45rem;
			width: 0.46rem;
			height: 8.3rem;
		}

		.cs-signal {
			width: 2.1rem;
			gap: 0.18rem;
			padding: 0.28rem 0;
		}

		.cs-lamp {
			width: 1.12rem;
			height: 1.12rem;
		}

		.cs-bunny {
			left: 1.75rem;
			bottom: 1.4rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.cs-board {
			right: 0.45rem;
			top: 0.55rem;
			width: 8.9rem;
			padding: 0.38rem;
		}

		.cs-screen {
			height: 6.5rem;
		}

		.cs-options {
			gap: 0.6rem;
			padding: 0.2rem 0.55rem 0.85rem;
		}

		.cs-button {
			min-height: 3.6rem;
			gap: 0.4rem;
			padding: 0.35rem 0.5rem;
			font-size: 1.12rem;
			border-width: 2px;
		}

		.cs-button-icon {
			width: 1rem;
			height: 1rem;
		}

		.cs-zebra {
			bottom: 0.5rem;
			height: 3.2rem;
			gap: 0.4rem;
		}

		.gb-scene {
			height: 11.4rem;
		}

		.gb-window {
			left: 0.4rem;
			top: 0.7rem;
			width: 4.7rem;
			height: 5.2rem;
			border-width: 2px;
			border-radius: 0.65rem;
		}

		.gb-window-sun {
			top: 0.4rem;
			right: 0.5rem;
			width: 1rem;
			height: 1rem;
		}

		.gb-window-hill {
			bottom: 1.2rem;
			height: 1.7rem;
		}

		.gb-window-road {
			height: 1.45rem;
		}

		.gb-gate-post {
			left: 0.55rem;
			bottom: 1rem;
			width: 0.42rem;
			height: 2.3rem;
		}

		.gb-arm {
			left: 0.75rem;
			bottom: 2.9rem;
			width: 3.4rem;
			height: 0.4rem;
			background: repeating-linear-gradient(45deg, #e4574f 0 0.34rem, #fff7ec 0.34rem 0.68rem);
		}

		.gb-wall-lamp {
			width: 2.8rem;
			height: 0.42rem;
		}

		.gb-wall-panel {
			display: none;
		}

		.gb-monitor-wrap {
			top: 0.35rem;
		}

		.gb-monitor {
			width: 9.9rem;
			padding: 0.28rem 0.3rem 0.35rem;
			border-width: 2px;
			border-radius: 0.75rem;
		}

		.gb-monitor-top {
			padding-bottom: 0.2rem;
		}

		.gb-screen {
			height: 6.35rem;
		}

		.gb-pilots {
			padding-top: 0.24rem;
		}

		.gb-stand {
			width: 1.9rem;
			height: 0.55rem;
		}

		.gb-bunny {
			right: 0.35rem;
			top: 2.55rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.gb-headset {
			border-width: 0.2rem;
			height: 1.15rem;
		}

		.gb-desk {
			padding: 0.8rem 0.45rem 0.8rem;
		}

		.gb-hazard {
			left: 0.45rem;
			right: 0.45rem;
			top: 0.22rem;
			height: 0.36rem;
		}

		.gb-levers {
			gap: 0.55rem;
			margin-top: 0.45rem;
		}

		.gb-lever {
			min-height: 4.2rem;
			padding: 0.45rem 0.35rem;
		}

		.gb-lever-track {
			width: 2.7rem;
			height: 1.2rem;
		}

		.gb-lever-knob {
			width: 0.92rem;
			height: 0.92rem;
			top: 0.14rem;
			left: 0.15rem;
		}

		.gb-lever.good .gb-lever-knob {
			left: calc(100% - 1.07rem);
		}

		.gb-lever-word {
			font-size: 1.08rem;
		}

		.gp-scene {
			height: 10.6rem;
		}

		.gp-sun {
			right: 29%;
			top: 0.75rem;
			width: 2.1rem;
			height: 2.1rem;
		}

		.gp-cloud {
			left: 19%;
			top: 1.35rem;
			width: 2.8rem;
			height: 0.78rem;
		}

		.gp-hill {
			top: 4.2rem;
			height: 2.6rem;
		}

		.gp-bunting {
			left: 4%;
			right: 4%;
		}

		.gp-pennant {
			width: 0.68rem;
			height: 0.78rem;
		}

		.gp-lollipop {
			left: 0.55rem;
			top: 0.55rem;
			width: 2.9rem;
			height: 8.2rem;
		}

		.gp-lollipop-face {
			top: 0.45rem;
			width: 2.8rem;
			height: 2.8rem;
		}

		.gp-lollipop-pole {
			top: 2.85rem;
			width: 0.36rem;
		}

		.gp-lollipop-face i {
			width: 1.35rem;
			height: 0.38rem;
		}

		.gp-beacon {
			top: 0.12rem;
			width: 0.95rem;
			height: 0.5rem;
		}

		.gp-bunny {
			left: 3.35rem;
			bottom: 2.35rem;
			width: 3.5rem;
			height: 3.5rem;
		}

		.gp-board {
			right: 0.35rem;
			top: 0.55rem;
			width: 9.5rem;
			padding: 0.3rem;
		}

		.gp-screen {
			height: 6.55rem;
		}

		.gp-paddles {
			gap: 1.4rem;
			padding: 0.3rem 0.5rem 0.85rem;
		}

		.gp-paddle {
			min-width: 5.8rem;
			min-height: 5.9rem;
			padding: 0.42rem 0.5rem 0.4rem;
			border-radius: 1.1rem;
		}

		.gp-paddle-face {
			width: 3.1rem;
			height: 3.1rem;
		}

		.gp-paddle-glyph {
			width: 1.18rem;
			height: 1.18rem;
		}

		.gp-paddle-word {
			font-size: 1rem;
		}

		.sg-win-cue {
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
		.proto-shell :global(.btn),
		.proto-shell :global(.pip),
		.proto-shell :global(.batch-scene-art *),
		.cs-sun,
		.cs-cloud,
		.cs-butterfly,
		.cs-bunny.hop,
		.cs-lamp.on,
		.gb-wall-lamp,
		.gb-scan,
		.gb-bunny.hop,
		.gb-arm,
		.gb-lever-knob,
		.gb-led.on,
		.gp-sun,
		.gp-cloud,
		.gp-butterfly,
		.gp-pennant,
		.gp-bunny.hop,
		.gp-beacon.on,
		.gp-paddle-face,
		.sg-pip,
		.sg-option.good,
		.sg-option.wrong,
		.sg-burst,
		.sg-spark,
		.sg-win-art,
		.sg-win-cue :global(svg) {
			animation: none !important;
		}

		.sg-burst {
			display: none !important;
		}

		.sg-option.good,
		.sg-option.wrong,
		.cs-bunny.hop,
		.gb-bunny.hop,
		.gp-bunny.hop,
		.gp-paddle.good .gp-paddle-face {
			transform: none !important;
		}
	}
</style>
