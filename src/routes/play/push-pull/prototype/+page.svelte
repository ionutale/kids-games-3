<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Push or pull redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared BatchSceneArt
	 * (game="push-pull" scenes), BunnyFace (face.happy), FruitArt (apple +
	 * watermelon) and Confetti:
	 *   A Doorway signs (dr-) — sunny porch, magic doorway, wooden Push / Pull plates.
	 *   B Workshop lever (lv-) — mint toy workshop, projector screen, two-ended lever.
	 *   C Away-or-closer lane (ln-) — starry lane, card that slides away or closer.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		LANE_GLYPH,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		SHARED_SCENES,
		SIGN_GLYPH,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey,
		type PushPullDemoBoard
	} from '#lib/push-pull-prototype.js';
	import { PUSH_PULL_ROUNDS, SCENE_ANSWER, type PushPullId } from '#lib/push-pull.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import { playSfx } from '#lib/sound.js';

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
	const BUNTING = Array.from({ length: 7 }, (_, i) => i);
	const STARS = [0, 1, 2, 3];
	const JARS = [0, 1, 2];

	let iteration = $state<PrototypeMechanicKey>('A');
	let mounted = $state(false);
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/push-pull', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<PushPullId | null>(null);
	let wrongPick = $state<PushPullId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.pushpull_prompt());
	const hintText = $derived(m.pushpull_hint());
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
	);
	const laneMotion = $derived(
		correct && picked !== null ? (picked === 'push' ? 'away' : 'closer') : 'idle'
	);

	function labelFor(value: PushPullId): string {
		return value === 'push' ? m.pushpull_push() : m.pushpull_pull();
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
		wrongPick = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: PushPullId): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			picked = value;
			wrongPick = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongPick = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			picked = value;
			wrongPick = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongPick = null;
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
			// ignore history failures; the variant still switched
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
		mounted = true;
		try {
			const query = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(query) && query !== iteration) {
				iteration = query;
				start();
			}
		} catch {
			// ignore malformed URL; stay on variant A
		}
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: PushPullDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} → ${b.answer} · options ${b.options.join('/')}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${promptText} → ${current.answer}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice: done
			? '—'
			: correct && picked
				? `Picked ${picked} ✓`
				: wrongActive && picked
					? `Picked ${picked} · not ${current.answer}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="pp-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="pp-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done pp-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="pp-win-art" aria-hidden="true">
			<span class="pp-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="pp-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p class="pp-done-cheer">{m.cheer()}</p>
		<div class="pp-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn pp-play-again" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Push or pull redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-ready={mounted ? 'true' : 'false'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Push or pull — mechanics</h1>
		<p>
			Learning goal: <strong>{m.pushpull_desc()}</strong> Existing shape: a push/pull scene from
			shared <code>BatchSceneArt</code> (<code>game="push-pull"</code> + <code>scene</code>) with a
			localized prompt <code>pushpull_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>) and hint <code>pushpull_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>), and two options
			<code>pushpull_push</code> / <code>pushpull_pull</code>
			(<strong>“{m.pushpull_push()}” / “{m.pushpull_pull()}”</strong>).
			<code>PUSH_PULL_LEVELS</code>
			sets the allowed scenes per level, <code>SCENE_ANSWER</code> maps each scene to push or pull
			and
			<code>pickRounds</code> deals <code>PUSH_PULL_ROUNDS</code> ({PUSH_PULL_ROUNDS}) rounds. This
			round prototypes three genuinely different mechanics over the same four demo boards mirroring
			the level ladder (levels 1, 4, 7, 10), each derived from seeded <code>pickRounds</code> and
			validated against <code>PUSH_PULL_LEVELS</code> / <code>SCENE_ANSWER</code> (a mismatch
			throws):
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Doorway signs</strong>
			— a sunny porch with sky, sun, clouds, a wooden door arch, a potted plant, flowers, a magic doorway
			frame showing the motion and the shared Bunny as greeter; two chunky wooden plates arrow away/toward
			(<code>{SIGN_GLYPH.push}</code> Push, <code>{SIGN_GLYPH.pull}</code> Pull) sit on the porch
			rail. Tap a plate: it glows green and honey, the frame glows, 6 sparks fly and Bunny hops.
			<strong>B Workshop lever</strong>
			— a mint toy workshop with bunting, spinning gears, jars on a shelf, a big wooden screen showing
			the motion and the shared Bunny as helper; one chunky two-ended lever sits on the workbench. Flip
			the lever toward Push or Pull: the knob slides to the chosen end, the half and screen glow green
			and honey, 6 sparks fly and Bunny hops.
			<strong>C Away-or-closer lane</strong>
			— a starry lavender lane with a glowing moon, twinkling stars, rails and the shared Bunny waiting
			at the bottom as you; the picture card shows the motion. Tap the arrow pad: the card physically
			moves away (<code>{LANE_GLYPH.push}</code> Push) or closer to Bunny (<code>
				{LANE_GLYPH.pull}
			</code>
			Pull), glows green and honey, 6 sparks fly and Bunny hops. Every right answer gives localized
			<code>correctTap</code>
			“{m.correctTap()}” (
			<code>.feedback.good</code>), a green/honey highlight, 6 sparks, a 1040 ms honey-pip hold (the
			hold pip waits empty 140 ms, then fills, and the board advances when the hold ends); every
			wrong answer gives localized <code>tryAgain</code> “{m.tryAgain()}” (
			<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock on the options (no fail
			state, misses counted). The 4th-board win card shows <code>&lt;Confetti /&gt;</code> (skipped
			under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and Play again.
			Shared art only: <code>BatchSceneArt</code> (existing <code>push-pull</code> scenes),
			<code>BunnyFace</code>
			(<code>face.happy</code>), <code>FruitArt</code> (apple + watermelon) and
			<code>Confetti</code>
			— existing shared components and art keys, no new art keys or messages in this mechanics round.
			Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Push or pull mechanics">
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
				<h2 class="proto-title">{m.pushpull_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips pp-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip pp-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="pp-prompt">{promptText}</p>
				<p class="pp-hint">{hintText}</p>
				<p class="pp-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Doorway signs ─────────────────────────────────────── -->
				<div
					class="pp-stage dr-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-round={current.id}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-picked={done ? '' : (picked ?? '')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-pips={pips.filter(Boolean).length}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="dr-backdrop" aria-hidden="true">
							<span class="dr-sun"></span>
							<span class="dr-cloud dr-cloud-1"></span>
							<span class="dr-cloud dr-cloud-2"></span>
							<span class="dr-hill dr-hill-1"></span>
							<span class="dr-hill dr-hill-2"></span>
							<span class="dr-grass"></span>
							<span class="dr-fence"></span>
						</div>
						<div class="dr-row">
							<div class="dr-left">
								<div class="dr-bunny" class:hop={correct} aria-hidden="true">
									<BunnyFace emotion="happy" i={board} />
								</div>
								<div class="dr-plant" aria-hidden="true">
									<span class="dr-pot"></span>
									<span class="dr-leaf dr-leaf-1"></span>
									<span class="dr-leaf dr-leaf-2"></span>
									<span class="dr-leaf dr-leaf-3"></span>
								</div>
							</div>
							<div class="dr-frame" class:glow={correct} aria-hidden="true">
								<span class="dr-frame-nail dr-frame-nail-l"></span>
								<span class="dr-frame-nail dr-frame-nail-r"></span>
								<div class="dr-scene">
									<BatchSceneArt game="push-pull" scene={current.scene} />
								</div>
							</div>
							<div class="dr-arch" aria-hidden="true">
								<span class="dr-arch-top"></span>
								<span class="dr-door">
									<span class="dr-door-panel dr-door-panel-1"></span>
									<span class="dr-door-panel dr-door-panel-2"></span>
									<span class="dr-knob"></span>
								</span>
								<span class="dr-step"></span>
							</div>
						</div>
						<span class="dr-flower dr-flower-1" aria-hidden="true"></span>
						<span class="dr-flower dr-flower-2" aria-hidden="true"></span>
						<div class="dr-signs" role="group" aria-label={promptText}>
							{#each current.options as option (option)}
								{@const chosen = correct && picked === option}
								<button
									type="button"
									class="pp-opt dr-sign"
									class:good={chosen}
									class:wrong={wrongActive && wrongPick === option}
									data-option={option}
									data-dir={SIGN_GLYPH[option]}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="pp-opt-glyph dr-sign-arrow" aria-hidden="true">
										{SIGN_GLYPH[option]}
									</span>
									<span class="pp-opt-word dr-sign-word">{labelFor(option)}</span>
									{#if chosen}{@render sparks('dr-burst')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Workshop lever ────────────────────────────────────── -->
				<div
					class="pp-stage lv-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-round={current.id}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-picked={done ? '' : (picked ?? '')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-pips={pips.filter(Boolean).length}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="lv-backdrop" aria-hidden="true">
							<span class="lv-sun"></span>
							<span class="lv-bunting">
								{#each BUNTING as flag (flag)}
									<i></i>
								{/each}
							</span>
							<span class="lv-shelf"></span>
							<span class="lv-jars">
								{#each JARS as jar (jar)}
									<i class="lv-jar"></i>
								{/each}
							</span>
							<span class="lv-gear lv-gear-1"></span>
							<span class="lv-gear lv-gear-2"></span>
							<span class="lv-bench"></span>
						</div>
						<div class="lv-row">
							<div class="lv-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="lv-screen" class:glow={correct} aria-hidden="true">
								<span class="lv-screen-bolt lv-screen-bolt-1"></span>
								<span class="lv-screen-bolt lv-screen-bolt-2"></span>
								<div class="lv-scene-art">
									<BatchSceneArt game="push-pull" scene={current.scene} />
								</div>
							</div>
						</div>
						<div class="lv-lever" role="group" aria-label={promptText}>
							<div class="lv-track">
								<span class="lv-groove" aria-hidden="true"></span>
								{#each current.options as option, oi (option)}
									{@const chosen = correct && picked === option}
									<button
										type="button"
										class="pp-opt lv-half"
										class:good={chosen}
										class:wrong={wrongActive && wrongPick === option}
										data-option={option}
										data-side={oi === 0 ? 'left' : 'right'}
										data-dir={SIGN_GLYPH[option]}
										disabled={feedback !== null}
										aria-label={labelFor(option)}
										onclick={() => answer(option)}
									>
										<span class="pp-opt-glyph lv-half-arrow" aria-hidden="true">
											{SIGN_GLYPH[option]}
										</span>
										<span class="pp-opt-word lv-half-word">{labelFor(option)}</span>
										{#if chosen}{@render sparks('lv-burst')}{/if}
									</button>
								{/each}
								<span
									class="lv-knob"
									class:left={picked !== null && current.options[0] === picked}
									class:right={picked !== null && current.options[1] === picked}
									class:good={correct}
									class:wrong={wrongActive}
									data-side={picked === null
										? 'center'
										: current.options[0] === picked
											? 'left'
											: 'right'}
									aria-hidden="true"
								>
									<span class="lv-knob-grip"></span>
								</span>
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Away-or-closer lane ───────────────────────────────── -->
				<div
					class="pp-stage ln-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-round={current.id}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-picked={done ? '' : (picked ?? '')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-pips={pips.filter(Boolean).length}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ln-sky" aria-hidden="true">
							<span class="ln-moon"></span>
							{#each STARS as star (star)}
								<i class="ln-star ln-star-{star + 1}"></i>
							{/each}
							<span class="ln-cloud ln-cloud-1"></span>
						</div>
						<div class="ln-lane">
							<span class="ln-rail ln-rail-l" aria-hidden="true"></span>
							<span class="ln-rail ln-rail-r" aria-hidden="true"></span>
							<span class="ln-dash" aria-hidden="true"></span>
							<div
								class="ln-card"
								class:away={correct && picked === 'push'}
								class:closer={correct && picked === 'pull'}
								class:glow={correct}
								data-motion={laneMotion}
								aria-hidden="true"
							>
								<div class="ln-scene">
									<BatchSceneArt game="push-pull" scene={current.scene} />
								</div>
								{#if correct}
									<span class="ln-trail">
										<i></i><i></i><i></i>
									</span>
								{/if}
							</div>
							<div class="ln-you" class:hop={correct} aria-hidden="true">
								<span class="ln-mat"></span>
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
						<div class="ln-pads" role="group" aria-label={promptText}>
							{#each current.options as option (option)}
								{@const chosen = correct && picked === option}
								<button
									type="button"
									class="pp-opt ln-arrow"
									class:good={chosen}
									class:wrong={wrongActive && wrongPick === option}
									data-option={option}
									data-dir={LANE_GLYPH[option]}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="pp-opt-glyph ln-arrow-glyph" aria-hidden="true">
										{LANE_GLYPH[option]}
									</span>
									<span class="pp-opt-word ln-arrow-word">{labelFor(option)}</span>
									{#if chosen}{@render sparks('ln-burst')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback pp-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Push or pull">
		<h2>
			Shared art reused
			<small>
				<code>BatchSceneArt</code> (6 existing <code>push-pull</code> scenes),
				<code>BunnyFace</code>
				(<code>face.happy</code>) and <code>FruitArt</code> (apple + watermelon) — existing shared components,
				no new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each SHARED_SCENES as scene, index (scene)}
				<figure class="cue-item" data-art={`scene:${scene}`}>
					<span class="cue-art"><BatchSceneArt game="push-pull" {scene} /></span>
					<figcaption>
						<code>push-pull / {scene}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-art="face:happy">
				<span class="cue-art"><BunnyFace emotion="happy" i={3} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="fruit:apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="fruit:watermelon">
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
		padding-bottom: 4.4rem;
	}

	.proto-banner {
		margin: 1rem 0 0.85rem;
		padding: 1.1rem 1.35rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #eef8ff);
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
		min-height: 44px;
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

	.pp-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.pp-pips .pp-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.pp-pips .pp-pip.full {
		transform: scale(1.12);
	}

	.pp-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.pp-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.pp-helper {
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
			background-color 120ms ease,
			color 120ms ease;
	}

	.pp-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.pp-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared push-pull stage + option mechanics ─────────────────────────── */
	.pp-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.pp-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #eef8ff);
		padding: 0.35rem;
	}

	.pp-opt {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		min-width: 0;
		min-height: 3.9rem;
		padding: 0.45rem 0.7rem;
		border: 3px solid transparent;
		background: transparent;
		color: inherit;
		font: inherit;
		font-weight: 800;
		font-size: 1.3rem;
		line-height: 1.15;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		transition:
			border-color 160ms ease,
			background-color 160ms ease,
			transform 160ms ease;
	}

	.pp-opt:disabled {
		cursor: default;
	}

	.pp-opt.good {
		z-index: 5;
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.22rem #5da85f,
			0 0 0 0.44rem #f5a623,
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.24);
		animation: pp-opt-pop 560ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pp-opt.wrong {
		z-index: 5;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: pp-wobble 420ms ease-in-out 1;
	}

	.pp-opt-word {
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.pp-opt-glyph {
		flex: none;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 999px;
		font-size: 1.15rem;
		font-weight: 800;
		line-height: 1;
		pointer-events: none;
		animation: pp-sign-bob 2.8s ease-in-out infinite;
	}

	.pp-opt:nth-of-type(2n) .pp-opt-glyph {
		animation-delay: -1.4s;
	}

	@keyframes pp-sign-bob {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-3px);
		}
	}

	@keyframes pp-opt-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.4rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.02);
		}
	}

	@keyframes pp-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(2.5deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.16rem) rotate(1deg);
		}
	}

	@keyframes pp-bunny-hop {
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

	.pp-burst {
		position: absolute;
		left: 50%;
		top: 44%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.pp-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: pp-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.pp-spark:nth-child(2n) {
		background: #ffd166;
	}

	.pp-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes pp-spark-fly {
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

	.pp-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.dr-bunny,
	.lv-bunny,
	.ln-you {
		position: relative;
		z-index: 3;
	}

	.dr-bunny :global(svg),
	.lv-bunny :global(svg),
	.ln-you :global(svg),
	.pp-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dr-bunny.hop,
	.lv-bunny.hop,
	.ln-you.hop {
		animation: pp-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── A — Doorway signs (dr-) ───────────────────────────────────────────── */
	.dr-stage {
		background: linear-gradient(180deg, #b9e0fb 0%, #dff1ff 26%, #d7efc0 54%, #9ed17f 100%);
		padding: 0.5rem 0.7rem 0.8rem;
	}

	.dr-backdrop {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.dr-sun {
		position: absolute;
		top: 0.75rem;
		left: 22%;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: pp-sun-pulse 3.6s ease-in-out infinite;
	}

	.dr-cloud {
		position: absolute;
		width: 3.9rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.2rem 0.3rem 0 -0.2rem #ffffff,
			-1rem 0.3rem 0 -0.3rem #ffffff;
		animation: pp-cloud-drift 11s ease-in-out infinite alternate;
	}

	.dr-cloud-1 {
		top: 1.35rem;
		left: 38%;
	}

	.dr-cloud-2 {
		top: 2.5rem;
		left: 58%;
		width: 2.8rem;
		height: 0.8rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.dr-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.dr-hill-1 {
		top: 4.2rem;
		left: -8%;
		width: 58%;
		height: 3.6rem;
		background: #b4dd8c;
	}

	.dr-hill-2 {
		top: 3.8rem;
		right: -10%;
		width: 64%;
		height: 4rem;
		background: #9fd175;
	}

	.dr-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 6.4rem;
		bottom: 0;
		background: linear-gradient(#8fc46e, #79b25a);
	}

	.dr-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 6.1rem;
		height: 0.65rem;
		background: repeating-linear-gradient(90deg, #fff7e8 0 0.55rem, transparent 0.55rem 1.1rem);
		opacity: 0.75;
		border-top: 2px solid #ead9bd;
	}

	.dr-row {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
	}

	.dr-left {
		position: relative;
		flex: 0 0 4.6rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.15rem;
		min-height: 10.8rem;
	}

	.dr-bunny {
		width: 4.4rem;
		height: 4.4rem;
	}

	.dr-plant {
		position: absolute;
		left: 0.15rem;
		bottom: 0.2rem;
		width: 3.1rem;
		height: 3rem;
		z-index: 2;
	}

	.dr-pot {
		position: absolute;
		left: 0.55rem;
		bottom: 0;
		width: 2rem;
		height: 1.25rem;
		border-radius: 0.25rem 0.25rem 0.65rem 0.65rem;
		background: linear-gradient(180deg, #d98a5a, #b96a3e);
		box-shadow: 0 0.18rem 0.35rem rgba(80, 45, 15, 0.22);
	}

	.dr-leaf {
		position: absolute;
		width: 1.15rem;
		height: 0.55rem;
		border-radius: 999px 0 999px 0;
		background: #5da85f;
		transform-origin: 0 50%;
		animation: pp-leaf-sway 3.2s ease-in-out infinite;
	}

	.dr-leaf-1 {
		left: 1.55rem;
		bottom: 1.15rem;
		transform: rotate(-40deg);
	}

	.dr-leaf-2 {
		left: 1.45rem;
		bottom: 1.15rem;
		background: #6bb86c;
		animation-delay: -1.1s;
		transform: rotate(-128deg);
		transform-origin: 100% 50%;
	}

	.dr-leaf-3 {
		left: 1.6rem;
		bottom: 1.25rem;
		width: 0.95rem;
		background: #74c076;
		animation-delay: -0.6s;
		transform: rotate(-86deg);
	}

	.dr-frame {
		position: relative;
		flex: 1 1 auto;
		max-width: 15.5rem;
		padding: 0.5rem 0.5rem 0.55rem;
		border-radius: 1.15rem;
		border: 3px solid #c58a4d;
		background: linear-gradient(180deg, #fffaf0, #f7e6c8);
		box-shadow:
			0 0.4rem 0 #8f5b28,
			0 0.7rem 1rem rgba(80, 45, 15, 0.22);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.dr-frame.glow {
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.2rem #5da85f,
			0 0 0 0.38rem #f5a623,
			0 0.4rem 0 #8f5b28,
			0 0.7rem 1.2rem rgba(245, 166, 35, 0.45);
	}

	.dr-frame-nail {
		position: absolute;
		top: 0.28rem;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: #8f5b28;
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.4);
	}

	.dr-frame-nail-l {
		left: 0.45rem;
	}

	.dr-frame-nail-r {
		right: 0.45rem;
	}

	.dr-scene {
		width: 9.6rem;
		height: 9.6rem;
		max-width: 100%;
		margin: 0 auto;
		display: grid;
		place-items: center;
		border-radius: 0.75rem;
		background: #fff7e8;
		overflow: hidden;
	}

	.dr-scene :global(.batch-scene-art) {
		display: block;
		width: 9.2rem;
		height: 9.2rem;
		max-width: 100%;
		margin: 0;
	}

	.dr-arch {
		position: relative;
		flex: 0 0 4.6rem;
		height: 10.6rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
	}

	.dr-arch-top {
		position: absolute;
		top: 0;
		left: 50%;
		width: 4.6rem;
		height: 4.6rem;
		transform: translateX(-50%);
		border-radius: 50% 50% 0 0;
		background: #e8d2b0;
		box-shadow: inset 0 0.2rem 0 rgba(255, 255, 255, 0.55);
	}

	.dr-door {
		position: relative;
		z-index: 1;
		display: block;
		width: 3.6rem;
		height: 7.1rem;
		margin-bottom: 0.5rem;
		border-radius: 1.7rem 1.7rem 0.25rem 0.25rem;
		border: 3px solid #a86d34;
		background: linear-gradient(180deg, #d9a363, #b97c42);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 238, 210, 0.45),
			0 0.25rem 0.5rem rgba(80, 45, 15, 0.22);
	}

	.dr-door-panel {
		position: absolute;
		left: 0.45rem;
		right: 0.45rem;
		border-radius: 0.5rem;
		background: rgba(143, 91, 40, 0.32);
		box-shadow: inset 0 0 0 2px rgba(255, 238, 210, 0.3);
	}

	.dr-door-panel-1 {
		top: 1.1rem;
		height: 2.1rem;
	}

	.dr-door-panel-2 {
		top: 3.7rem;
		height: 2.6rem;
	}

	.dr-knob {
		position: absolute;
		right: 0.32rem;
		top: 3.9rem;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #ffd166;
		border: 2px solid #8f5a1e;
	}

	.dr-step {
		position: absolute;
		bottom: 0;
		left: 50%;
		width: 4.6rem;
		height: 0.55rem;
		transform: translateX(-50%);
		border-radius: 0.3rem;
		background: #d2c1a4;
		box-shadow: 0 0.15rem 0.25rem rgba(80, 45, 15, 0.2);
	}

	.dr-flower {
		position: absolute;
		z-index: 3;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.44rem 0 0 -0.13rem #ffffff,
			-0.44rem 0 0 -0.13rem #ffffff,
			0 0.44rem 0 -0.13rem #ffffff,
			0 -0.44rem 0 -0.13rem #ffffff;
		pointer-events: none;
	}

	.dr-flower-1 {
		left: 0.75rem;
		bottom: 6rem;
	}

	.dr-flower-2 {
		right: 0.85rem;
		bottom: 5.65rem;
	}

	.dr-signs {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem;
		margin-top: 0.75rem;
		padding: 0 0.15rem;
	}

	.dr-sign {
		border-radius: 1.1rem;
		border: 3px solid #a86d34;
		background: linear-gradient(180deg, #edc086, #c98f4d);
		color: #3f2a1c;
		box-shadow:
			0 0.32rem 0 #8a5726,
			0 0.45rem 0.7rem rgba(80, 45, 15, 0.22),
			inset 0 0.14rem 0 rgba(255, 240, 215, 0.5);
	}

	.dr-sign-arrow {
		background: #fff7e8;
		color: #8f5a1e;
		border: 2px solid #a86d34;
	}

	.dr-sign.good {
		border-color: #5da85f;
		background: linear-gradient(180deg, #f4fbf0, #dff2d9);
		color: #2d6b32;
	}

	.dr-sign.good .dr-sign-arrow {
		background: #f5a623;
		border-color: #c4841a;
		color: #ffffff;
	}

	.dr-sign.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff4f3, #fbe0de);
		color: #a83b35;
	}

	/* ── B — Workshop lever (lv-) ──────────────────────────────────────────── */
	.lv-stage {
		background: linear-gradient(180deg, #cdeee6 0%, #e8f8f1 32%, #d7efe6 58%, #b7dccd 100%);
		padding: 0.5rem 0.7rem 0.85rem;
	}

	.lv-backdrop {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.lv-sun {
		position: absolute;
		top: 0.95rem;
		right: 18%;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.6);
		animation: pp-sun-pulse 3.6s ease-in-out infinite;
	}

	.lv-bunting {
		position: absolute;
		top: 0.35rem;
		left: 4%;
		right: 4%;
		display: flex;
		justify-content: space-between;
	}

	.lv-bunting::before {
		content: '';
		position: absolute;
		left: -1%;
		right: -1%;
		top: -0.1rem;
		height: 2px;
		background: #8a6a4a;
	}

	.lv-bunting i {
		position: relative;
		width: 1rem;
		height: 1.1rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: 50% 0;
		animation: pp-bunting-sway 2.8s ease-in-out infinite;
	}

	.lv-bunting i:nth-child(2n) {
		background: #5aa9e6;
		animation-delay: -0.5s;
	}

	.lv-bunting i:nth-child(3n) {
		background: #5da85f;
		animation-delay: -1.1s;
	}

	.lv-bunting i:nth-child(4n) {
		background: #9b7ed9;
		animation-delay: -1.7s;
	}

	.lv-shelf {
		position: absolute;
		top: 3.5rem;
		left: 1.2rem;
		width: 5.6rem;
		height: 0.4rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.15rem 0.3rem rgba(80, 45, 15, 0.2);
	}

	.lv-jars {
		position: absolute;
		top: 2.45rem;
		left: 1.45rem;
		display: flex;
		align-items: flex-end;
		gap: 0.3rem;
	}

	.lv-jar {
		display: block;
		width: 0.85rem;
		height: 1.05rem;
		border-radius: 0.25rem 0.25rem 0.4rem 0.4rem;
		border: 2px solid rgba(90, 70, 50, 0.35);
		background: linear-gradient(180deg, #ffd166, #f5a623);
	}

	.lv-jar:nth-child(2n) {
		height: 0.85rem;
		background: linear-gradient(180deg, #bfe3fb, #5aa9e6);
	}

	.lv-jar:nth-child(3n) {
		height: 1.15rem;
		background: linear-gradient(180deg, #ffd0d0, #f4a3a3);
	}

	.lv-gear {
		position: absolute;
		border-radius: 50%;
		background:
			radial-gradient(circle, #f7e6c8 0 28%, transparent 30%),
			repeating-conic-gradient(#c58a4d 0 14deg, #a86d34 14deg 28deg);
		box-shadow: inset 0 0 0 0.22rem #b97c42;
		animation: pp-gear-spin 8s linear infinite;
	}

	.lv-gear-1 {
		top: 2.35rem;
		right: 1.25rem;
		width: 2.4rem;
		height: 2.4rem;
	}

	.lv-gear-2 {
		top: 2.75rem;
		right: 3.5rem;
		width: 1.6rem;
		height: 1.6rem;
		animation-direction: reverse;
		animation-duration: 6s;
	}

	.lv-bench {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.5rem;
		background: linear-gradient(180deg, rgba(217, 163, 99, 0.6), rgba(165, 106, 52, 0.5));
		border-top: 2px solid rgba(143, 91, 40, 0.35);
	}

	.lv-row {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.6rem;
		min-height: 10.4rem;
	}

	.lv-bunny {
		flex: 0 0 4rem;
		width: 4rem;
		height: 4rem;
		align-self: flex-end;
		margin-bottom: 0.4rem;
	}

	.lv-screen {
		position: relative;
		flex: 1 1 auto;
		max-width: 15.5rem;
		padding: 0.5rem 0.5rem 0.55rem;
		border-radius: 1.1rem;
		border: 3px solid #c58a4d;
		background: linear-gradient(180deg, #fffaf0, #f2e2c4);
		box-shadow:
			0 0.4rem 0 #8f5b28,
			0 0.7rem 1rem rgba(80, 45, 15, 0.2);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.lv-screen.glow {
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.2rem #5da85f,
			0 0 0 0.38rem #f5a623,
			0 0.4rem 0 #8f5b28,
			0 0.7rem 1.2rem rgba(245, 166, 35, 0.45);
	}

	.lv-screen-bolt {
		position: absolute;
		top: 0.3rem;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: #8f5b28;
	}

	.lv-screen-bolt-1 {
		left: 0.45rem;
	}

	.lv-screen-bolt-2 {
		right: 0.45rem;
	}

	.lv-scene-art {
		width: 9.4rem;
		height: 9.4rem;
		max-width: 100%;
		margin: 0 auto;
		display: grid;
		place-items: center;
		border-radius: 0.7rem;
		background: #fff7e8;
		overflow: hidden;
	}

	.lv-scene-art :global(.batch-scene-art) {
		display: block;
		width: 9rem;
		height: 9rem;
		max-width: 100%;
		margin: 0;
	}

	.lv-lever {
		position: relative;
		z-index: 3;
		max-width: 32rem;
		margin: 0.55rem auto 0;
		padding: 0.45rem 0.55rem 0.6rem;
		border-radius: 1.25rem;
		border: 2px solid #9fc2b3;
		background: linear-gradient(180deg, #eef8f3, #cfe3da);
		box-shadow:
			0 0.3rem 0.6rem rgba(50, 90, 75, 0.18),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.65);
	}

	.lv-track {
		position: relative;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.55rem;
		padding-top: 1.65rem;
	}

	.lv-groove {
		position: absolute;
		top: 0.35rem;
		left: 8%;
		right: 8%;
		height: 0.7rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #7fa696, #a9c9bc);
		box-shadow: inset 0 0.12rem 0.2rem rgba(30, 60, 50, 0.35);
		pointer-events: none;
	}

	.lv-half {
		border-radius: 999px;
		border: 3px solid #c58a4d;
		background: linear-gradient(180deg, #fffaf0, #f3e2c4);
		color: #5a3a20;
		box-shadow:
			0 0.28rem 0 #b07436,
			0 0.4rem 0.6rem rgba(80, 45, 15, 0.18);
	}

	.lv-half-arrow {
		background: #f5a623;
		color: #ffffff;
		border: 2px solid #c4841a;
	}

	.lv-half.good {
		border-color: #5da85f;
		background: linear-gradient(180deg, #f4fbf0, #dff2d9);
		color: #2d6b32;
	}

	.lv-half.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff4f3, #fbe0de);
		color: #a83b35;
	}

	.lv-knob {
		position: absolute;
		top: 0;
		left: 50%;
		display: grid;
		place-items: center;
		width: 3rem;
		height: 2.25rem;
		border-radius: 999px;
		border: 3px solid #8f5a1e;
		background: linear-gradient(180deg, #ffd08a, #f5a623);
		box-shadow:
			0 0.25rem 0 #c4841a,
			0 0.35rem 0.55rem rgba(80, 45, 15, 0.28);
		z-index: 6;
		transform: translateX(-50%);
		pointer-events: none;
		transition:
			left 180ms ease,
			background 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.lv-knob.left {
		left: 25%;
	}

	.lv-knob.right {
		left: 75%;
	}

	.lv-knob-grip {
		width: 1.25rem;
		height: 0.5rem;
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #8f5a1e 0 2px, transparent 2px 0.34rem);
		opacity: 0.75;
	}

	.lv-knob.good {
		border-color: #5da85f;
		background: linear-gradient(180deg, #ffe3a6, #f5a623);
		box-shadow:
			0 0 0 0.16rem #5da85f,
			0 0 0 0.3rem #f5a623,
			0 0.35rem 0.55rem rgba(80, 45, 15, 0.28);
	}

	.lv-knob.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #ffc2bd, #e4574f);
		box-shadow:
			0 0 0 0.18rem #e4574f,
			0 0 0 0.32rem rgba(228, 87, 79, 0.28),
			0 0.35rem 0.55rem rgba(80, 45, 15, 0.28);
	}

	/* ── C — Away-or-closer lane (ln-) ─────────────────────────────────────── */
	.ln-stage {
		background: linear-gradient(180deg, #c8b3ee 0%, #e3d7fb 30%, #f3e9ff 54%, #ffe8d4 100%);
		padding: 0.5rem 0.7rem 0.85rem;
	}

	.ln-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.ln-moon {
		position: absolute;
		top: 0.7rem;
		right: 1.35rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fffbe0, #ffe08a 62%, #f5c84c);
		box-shadow: 0 0 1.5rem rgba(255, 224, 138, 0.75);
		animation: pp-moon-glow 3.8s ease-in-out infinite;
	}

	.ln-star {
		position: absolute;
		width: 0.5rem;
		height: 0.5rem;
		background: #fffbe8;
		clip-path: polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%);
		animation: pp-star-twinkle 2.2s ease-in-out infinite;
	}

	.ln-star-1 {
		top: 1.1rem;
		left: 12%;
	}

	.ln-star-2 {
		top: 2.4rem;
		left: 26%;
		width: 0.38rem;
		height: 0.38rem;
		animation-delay: -0.6s;
	}

	.ln-star-3 {
		top: 1.6rem;
		left: 68%;
		width: 0.42rem;
		height: 0.42rem;
		animation-delay: -1.2s;
	}

	.ln-star-4 {
		top: 3.6rem;
		right: 8%;
		width: 0.34rem;
		height: 0.34rem;
		animation-delay: -1.7s;
	}

	.ln-cloud {
		position: absolute;
		top: 4.1rem;
		left: 8%;
		width: 3.2rem;
		height: 0.85rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.55;
		box-shadow:
			0.9rem 0.26rem 0 -0.16rem #ffffff,
			-0.8rem 0.26rem 0 -0.24rem #ffffff;
		animation: pp-cloud-drift 12s ease-in-out infinite alternate;
	}

	.ln-lane {
		position: relative;
		z-index: 2;
		width: 100%;
		max-width: 19rem;
		height: 14.4rem;
		margin: 0.15rem auto 0.25rem;
	}

	.ln-rail {
		position: absolute;
		top: 0.3rem;
		bottom: 0.4rem;
		width: 0.3rem;
		border-radius: 999px;
		background: repeating-linear-gradient(180deg, #b79bd8 0 0.7rem, transparent 0.7rem 1.15rem);
		opacity: 0.75;
	}

	.ln-rail-l {
		left: 12%;
	}

	.ln-rail-r {
		right: 12%;
	}

	.ln-dash {
		position: absolute;
		left: 50%;
		top: 0.3rem;
		bottom: 0.5rem;
		width: 0.22rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: repeating-linear-gradient(
			180deg,
			rgba(124, 92, 196, 0.35) 0 0.55rem,
			transparent 0.55rem 1rem
		);
	}

	.ln-card {
		position: absolute;
		top: 0.35rem;
		left: 50%;
		z-index: 2;
		width: 10.4rem;
		padding: 0.42rem 0.42rem 0.46rem;
		border-radius: 1.15rem;
		border: 3px solid #c58a4d;
		background: linear-gradient(180deg, #fffaf0, #f3e2c4);
		box-shadow:
			0 0.4rem 0 #8f5b28,
			0 0.65rem 0.95rem rgba(60, 35, 95, 0.25);
		transform: translate(-50%, 0);
		transition:
			transform 280ms cubic-bezier(0.3, 1.3, 0.5, 1),
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.ln-card.away {
		transform: translate(-50%, -0.4rem) scale(0.94);
	}

	.ln-card.closer {
		transform: translate(-50%, 1.35rem) scale(1.04);
	}

	.ln-card.glow {
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.2rem #5da85f,
			0 0 0 0.38rem #f5a623,
			0 0.4rem 0 #8f5b28,
			0 0.65rem 1.2rem rgba(245, 166, 35, 0.45);
	}

	.ln-scene {
		width: 8.7rem;
		height: 8.7rem;
		max-width: 100%;
		margin: 0 auto;
		display: grid;
		place-items: center;
		border-radius: 0.7rem;
		background: #fff7e8;
		overflow: hidden;
	}

	.ln-scene :global(.batch-scene-art) {
		display: block;
		width: 8.3rem;
		height: 8.3rem;
		max-width: 100%;
		margin: 0;
	}

	.ln-trail {
		position: absolute;
		top: 50%;
		left: -1.05rem;
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		transform: translateY(-50%);
		pointer-events: none;
	}

	.ln-trail i {
		display: block;
		width: 0.7rem;
		height: 0.22rem;
		border-radius: 999px;
		background: #f5a623;
		animation: pp-trail 520ms ease-out both;
	}

	.ln-trail i:nth-child(2) {
		width: 0.95rem;
		animation-delay: 60ms;
	}

	.ln-trail i:nth-child(3) {
		width: 0.55rem;
		animation-delay: 120ms;
	}

	.ln-you {
		position: absolute;
		left: 50%;
		bottom: 0.15rem;
		z-index: 3;
		width: 4.1rem;
		height: 4.1rem;
		transform: translateX(-50%);
	}

	.ln-you.hop {
		animation: pp-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ln-mat {
		position: absolute;
		left: 50%;
		bottom: -0.15rem;
		z-index: -1;
		width: 5.1rem;
		height: 1.15rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle, #f5a623 0 40%, #f7d9a4 100%);
		opacity: 0.6;
	}

	.ln-pads {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem;
		max-width: 32rem;
		margin: 0 auto;
		padding: 0 0.15rem;
	}

	.ln-arrow {
		border-radius: 1.3rem;
		border: 3px solid #a98bd0;
		background: linear-gradient(180deg, #f4ebff, #dcc8f7);
		color: #3f2a5c;
		box-shadow:
			0 0.32rem 0 #8a6bb5,
			0 0.45rem 0.7rem rgba(60, 35, 95, 0.2);
	}

	.ln-arrow-glyph {
		background: #7c5cc4;
		color: #ffffff;
		border: 2px solid #6346a8;
	}

	.ln-arrow.good {
		border-color: #5da85f;
		background: linear-gradient(180deg, #f4fbf0, #dff2d9);
		color: #2d6b32;
	}

	.ln-arrow.good .ln-arrow-glyph {
		background: #f5a623;
		border-color: #c4841a;
	}

	.ln-arrow.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff4f3, #fbe0de);
		color: #a83b35;
	}

	/* ── Shared ambient keyframes ──────────────────────────────────────────── */
	@keyframes pp-sun-pulse {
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

	@keyframes pp-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes pp-leaf-sway {
		0%,
		100% {
			rotate: -6deg;
		}
		50% {
			rotate: 8deg;
		}
	}

	@keyframes pp-bunting-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes pp-gear-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes pp-moon-glow {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.9;
		}
		50% {
			transform: scale(1.08);
			opacity: 1;
		}
	}

	@keyframes pp-star-twinkle {
		0%,
		100% {
			opacity: 0.45;
			transform: scale(0.85);
		}
		50% {
			opacity: 1;
			transform: scale(1.15);
		}
	}

	@keyframes pp-trail {
		from {
			opacity: 0;
			transform: translateX(0.5rem);
		}
		to {
			opacity: 1;
			transform: translateX(0);
		}
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.pp-win-art {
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

	.pp-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.pp-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.pp-win-stars span:nth-child(2) {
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
		margin: 0;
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
		max-width: 11rem;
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
		font-size: 0.78rem;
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

		.pp-prompt {
			font-size: 1.32rem;
		}

		.pp-helper {
			font-size: 0.84rem;
		}

		.pp-stage {
			border-radius: 1.15rem;
		}

		.pp-opt {
			font-size: 1.08rem;
			min-height: 3.6rem;
			padding: 0.4rem 0.5rem;
			gap: 0.36rem;
		}

		.pp-opt-glyph {
			width: 1.7rem;
			height: 1.7rem;
			font-size: 0.98rem;
		}

		.dr-stage {
			padding: 0.4rem 0.45rem 0.65rem;
		}

		.dr-row {
			gap: 0.3rem;
		}

		.dr-left {
			flex-basis: 3.15rem;
			min-height: 8.6rem;
		}

		.dr-bunny {
			width: 3.2rem;
			height: 3.2rem;
		}

		.dr-plant {
			left: -0.05rem;
			bottom: 0.1rem;
			transform: scale(0.82);
			transform-origin: left bottom;
		}

		.dr-frame {
			padding: 0.34rem 0.34rem 0.38rem;
			border-radius: 0.95rem;
		}

		.dr-scene {
			width: 7.4rem;
			height: 7.4rem;
		}

		.dr-scene :global(.batch-scene-art) {
			width: 7rem;
			height: 7rem;
		}

		.dr-arch {
			flex-basis: 3.3rem;
			height: 8.4rem;
		}

		.dr-arch-top {
			width: 3.3rem;
			height: 3.3rem;
		}

		.dr-door {
			width: 2.55rem;
			height: 5.6rem;
			border-width: 2px;
			margin-bottom: 0.4rem;
		}

		.dr-knob {
			right: 0.18rem;
			top: 3rem;
			width: 0.4rem;
			height: 0.4rem;
		}

		.dr-step {
			width: 3.3rem;
			height: 0.45rem;
		}

		.dr-sun {
			top: 0.6rem;
			left: 20%;
			width: 2.1rem;
			height: 2.1rem;
		}

		.dr-cloud-1 {
			top: 1.05rem;
			left: 35%;
			width: 2.9rem;
			height: 0.82rem;
		}

		.dr-cloud-2 {
			top: 2rem;
			left: 58%;
			width: 2.1rem;
			height: 0.65rem;
		}

		.dr-grass {
			top: 5.1rem;
		}

		.dr-fence {
			top: 4.85rem;
			height: 0.55rem;
		}

		.dr-hill-1 {
			top: 3.4rem;
			height: 2.7rem;
		}

		.dr-hill-2 {
			top: 3.05rem;
			height: 3rem;
		}

		.dr-flower-1 {
			display: none;
		}

		.dr-flower-2 {
			right: 0.5rem;
			bottom: 4.65rem;
		}

		.dr-signs {
			gap: 0.45rem;
			margin-top: 0.55rem;
		}

		.dr-sign {
			border-radius: 0.9rem;
		}

		.lv-stage {
			padding: 0.4rem 0.45rem 0.7rem;
		}

		.lv-bunting {
			left: 5%;
			right: 5%;
		}

		.lv-bunting i {
			width: 0.78rem;
			height: 0.86rem;
		}

		.lv-sun {
			top: 0.95rem;
			right: 15%;
			width: 1.8rem;
			height: 1.8rem;
		}

		.lv-shelf {
			top: 3.15rem;
			left: 0.85rem;
			width: 4.4rem;
		}

		.lv-jars {
			top: 2.25rem;
			left: 1.05rem;
		}

		.lv-gear-1 {
			top: 2.25rem;
			right: 0.85rem;
			width: 2rem;
			height: 2rem;
		}

		.lv-gear-2 {
			top: 2.55rem;
			right: 2.75rem;
			width: 1.35rem;
			height: 1.35rem;
		}

		.lv-row {
			gap: 0.35rem;
			min-height: 8.6rem;
		}

		.lv-bunny {
			flex-basis: 3.1rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.lv-screen {
			padding: 0.32rem 0.32rem 0.36rem;
			border-radius: 0.9rem;
		}

		.lv-scene-art {
			width: 7.3rem;
			height: 7.3rem;
		}

		.lv-scene-art :global(.batch-scene-art) {
			width: 6.9rem;
			height: 6.9rem;
		}

		.lv-lever {
			margin-top: 0.45rem;
			padding: 0.38rem 0.4rem 0.5rem;
			border-radius: 1rem;
		}

		.lv-track {
			gap: 0.4rem;
			padding-top: 1.5rem;
		}

		.lv-knob {
			width: 2.6rem;
			height: 2rem;
		}

		.ln-stage {
			padding: 0.4rem 0.45rem 0.7rem;
		}

		.ln-moon {
			top: 0.55rem;
			right: 0.9rem;
			width: 2rem;
			height: 2rem;
		}

		.ln-cloud {
			top: 3.5rem;
			left: 6%;
			width: 2.6rem;
			height: 0.7rem;
		}

		.ln-lane {
			height: 12.6rem;
		}

		.ln-card {
			width: 9.2rem;
			padding: 0.32rem 0.32rem 0.36rem;
		}

		.ln-scene {
			width: 7.8rem;
			height: 7.8rem;
		}

		.ln-scene :global(.batch-scene-art) {
			width: 7.4rem;
			height: 7.4rem;
		}

		.ln-card.closer {
			transform: translate(-50%, 1.15rem) scale(1.03);
		}

		.ln-you {
			width: 3.4rem;
			height: 3.4rem;
		}

		.ln-mat {
			width: 4.2rem;
			height: 0.95rem;
		}

		.ln-pads {
			gap: 0.45rem;
		}

		.ln-arrow {
			border-radius: 1rem;
		}

		.pp-win-cue {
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
			padding: 0.28rem 0.32rem;
			font-size: 0.72rem;
		}

		.proto-switcher-label {
			max-width: 5.6rem;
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
		.dr-sun,
		.dr-cloud,
		.dr-leaf,
		.dr-bunny.hop,
		.lv-sun,
		.lv-bunting i,
		.lv-gear,
		.lv-bunny.hop,
		.ln-moon,
		.ln-star,
		.ln-cloud,
		.ln-you.hop,
		.ln-trail,
		.ln-trail i,
		.pp-opt,
		.pp-opt.good,
		.pp-opt.wrong,
		.pp-opt-glyph,
		.pp-burst,
		.pp-spark,
		.pp-pip,
		.lv-knob,
		.pp-win-art,
		.pp-win-cue :global(svg) {
			animation: none !important;
		}

		.pp-burst,
		.ln-trail {
			display: none !important;
		}

		.pp-opt,
		.pp-opt.good,
		.pp-opt.wrong,
		.dr-bunny.hop,
		.lv-bunny.hop {
			transform: none !important;
		}

		.ln-card {
			transform: translate(-50%, 0) !important;
		}

		.ln-card.away {
			transform: translate(-50%, -0.4rem) scale(0.94) !important;
		}

		.ln-card.closer {
			transform: translate(-50%, 1.35rem) scale(1.04) !important;
		}
	}
</style>
