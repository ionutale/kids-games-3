<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Magnet or not redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared BatchSceneArt
	 * (game="magnet-or-not"), BunnyFace (face.happy), FruitArt (apple + watermelon
	 * win card) and Confetti:
	 *   A Magnet lab (ml-) — sunny lab bench, object on a glass dish under a horseshoe magnet.
	 *   B Sorting bins (sb-) — cosy garden shed, object between two wooden sorting bins.
	 *   C Magnet crane (mc-) — building site, crane magnet hook above a crate, two levers.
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
		optionSummary,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/magnet-or-not-prototype.js';
	import type { MagnetId } from '#lib/magnet-or-not.js';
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
	const HERBS = [0, 1, 2];
	const JARS = [0, 1, 2];
	const TUBES = [0, 1];
	const POTS = [0, 1, 2];

	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/magnet-or-not', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<MagnetId | null>(null);
	let wrongOption = $state<MagnetId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.magnet_prompt());
	const hintText = $derived(m.magnet_hint());
	const liftCrate = $derived(correct && current.answer === 'magnet');

	function labelFor(value: MagnetId): string {
		return value === 'magnet' ? m.magnet_yes() : m.magnet_no();
	}

	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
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
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		wrongOption = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: MagnetId): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			picked = value;
			wrongOption = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongOption = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
				} else {
					board += 1;
				}
			});
		} else {
			picked = value;
			wrongOption = value;
			feedback = 'wrong';
			misses += 1;
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongOption = null;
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
			/* URL sync is best-effort in dev */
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
			/* keep default A */
		}
		window.addEventListener('keydown', onSwitcherKey);
		document.documentElement.dataset.protoReady = '1';
		return () => window.removeEventListener('keydown', onSwitcherKey);
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: (typeof DEMO_BOARDS)[number]): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} / ${b.answer} / options ${b.options.join(' → ')} · seed ${b.seed}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${current.scene} · ${current.answer}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Picked ${optionSummary(picked)} ✓`
				: wrongActive && picked !== null
					? `Picked ${optionSummary(picked)} · not ${optionSummary(current.answer)}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="mag-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="mag-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet optionsRow(prefix: string)}
	<div class="mag-options {prefix}-options" role="group" aria-label={promptText}>
		{#each current.options as option, index (option)}
			{@const chosen = correct && option === current.answer}
			<button
				type="button"
				class="mag-opt {prefix}-opt"
				class:good={chosen}
				class:wrong={wrongActive && option === wrongOption}
				data-option={option}
				data-index={index}
				data-kind={option}
				disabled={feedback !== null}
				onclick={() => answer(option)}
			>
				{#if prefix === 'ml'}
					<span class="ml-icon" aria-hidden="true"></span>
				{:else if prefix === 'sb'}
					<span class="sb-lid" aria-hidden="true"></span>
					<span class="sb-emblem" aria-hidden="true"></span>
				{:else}
					<span class="mc-arm" aria-hidden="true"><i class="mc-knob"></i></span>
				{/if}
				<span class="mag-opt-text">{labelFor(option)}</span>
				{#if chosen}
					<span class="mag-check" aria-hidden="true">✓</span>
					{@render sparks(`${prefix}-burst`)}
				{/if}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done mag-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="mag-win-art" aria-hidden="true">
			<span class="mag-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="mag-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p>{m.cheer()}</p>
		<div class="mag-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Magnet or not redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Magnet or not — mechanics</h1>
		<p>
			Learning goal: <strong>{m.magnet_desc()}</strong> Existing shape: a scene object with a
			localized prompt <code>magnet_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>), two word answers
			<code>magnet_yes</code>/<code>magnet_no</code>
			(<strong class="proto-label-yes">“{m.magnet_yes()}”</strong> /
			<strong class="proto-label-no">“{m.magnet_no()}”</strong>) and a hint <code>magnet_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>). <code>MAGNET_OR_NOT_LEVELS</code> sets the
			allowed scenes per level, <code>SCENE_ANSWER</code> maps each scene to <code>magnet</code>
			(paperclip, key, nail) or <code>not</code> (wood, plastic, paper) and <code>pickRounds</code>
			deals <code>MAGNET_OR_NOT_ROUNDS</code> (3) rounds with shuffled option order. This round
			prototypes three genuinely different mechanics over the same four demo boards mirroring the
			level ladder (levels 1, 4, 7, 10) and validated against
			<code>MAGNET_OR_NOT_LEVELS</code>/<code>pickRounds</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Magnet lab</strong>
			— a sunny science lab with a window, shelf of jars, test tubes, floating bubbles and Bunny as lab
			assistant; a big horseshoe magnet hangs on a stand above the object on a glass dish and two workbench
			answer pads say Magnet / Not magnet. Tap the right pad: the pad gets a honey ring and ✓ badge, the
			magnet swings, the object hops, 6 sparks fly and Bunny hops.
			<strong>B Sorting bins</strong>
			— a cosy garden shed with a round window, shelf of pots, hanging herbs and Bunny as sorter; the
			object sits on the wooden table between two big wooden sorting bins (Magnet / Not magnet). Tap the
			right bin: the bin glows honey with a ✓ badge, the object hops, 6 sparks fly and Bunny hops.
			<strong>C Magnet crane</strong>
			— a bright building site with a crane mast, jib, flag, cable and big magnet hook above a wooden
			crate holding the object, Bunny as crane operator in a hard hat; two chunky control levers say Magnet
			/ Not magnet. Pull the right lever: the lever gets a honey ring and ✓ badge, 6 sparks fly, the crate
			lifts on a Magnetic answer, and Bunny hops. Every right answer gives localized
			<code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks, a 1040 ms
			honey-pip hold (the hold pip waits empty, then fills after 140 ms, and the board advances when
			the hold ends) and shared <code>playSfx('correct')</code>; every wrong answer gives localized
			<code>tryAgain</code> “{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and
			a 900 ms lock on the options (no fail state, misses counted). The 4th-board win card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and localized
			<code>levelComplete</code>/<code>cheer</code>/<code>replay</code>. Shared art only:
			<code>BatchSceneArt</code> with <code>game="magnet-or-not"</code> (its six existing scenes),
			<code>BunnyFace</code>
			(<code>face.happy</code>), <code>FruitArt</code> (<code>fruit.apple</code>,
			<code>fruit.watermelon</code>) and <code>Confetti</code> — existing shared components and art keys,
			no new art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Magnet or not mechanics">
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
				<h2 class="proto-title">{m.magnet_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips mag-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip mag-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="mag-prompt">
					<strong class="mag-prompt-text">{promptText}</strong>
				</p>
				<p class="mag-hint">{hintText}</p>
				<p class="mag-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Magnet lab ─────────────────────────────────────────── -->
				<div
					class="mag-stage ml-stage"
					class:swing={correct}
					data-variant="A"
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
						<div class="ml-scene" aria-hidden="true">
							<span class="ml-window"><i class="ml-sun"></i><i class="ml-cloud"></i></span>
							<span class="ml-shelf">
								{#each JARS as jar (jar)}
									<i class="ml-jar ml-jar-{jar + 1}"></i>
								{/each}
							</span>
							<span class="ml-tubes">
								{#each TUBES as tube (tube)}
									<i class="ml-tube ml-tube-{tube + 1}"></i>
								{/each}
							</span>
							<i class="ml-bubble ml-bubble-1"></i>
							<i class="ml-bubble ml-bubble-2"></i>
						</div>
						<div class="ml-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="ml-rig" class:swing={correct} aria-hidden="true">
							<span class="ml-rig-stand"></span>
							<span class="ml-rig-magnet">
								<i class="ml-rig-tip ml-rig-tip-l"></i>
								<i class="ml-rig-tip ml-rig-tip-r"></i>
							</span>
						</div>
						<div class="ml-bench">
							<div class="ml-dish">
								<span class="ml-object" class:hop={correct} aria-hidden="true">
									<BatchSceneArt game="magnet-or-not" scene={current.scene} />
								</span>
							</div>
							{@render optionsRow('ml')}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Sorting bins ───────────────────────────────────────── -->
				<div
					class="mag-stage sb-stage"
					data-variant="B"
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
						<div class="sb-scene" aria-hidden="true">
							<span class="sb-window"><i class="sb-sun"></i><i class="sb-cloud"></i></span>
							<span class="sb-garland">
								{#each HERBS as herb (herb)}
									<i class="sb-herb sb-herb-{herb + 1}"></i>
								{/each}
							</span>
							<span class="sb-shelf">
								{#each POTS as pot (pot)}
									<i class="sb-pot sb-pot-{pot + 1}"></i>
								{/each}
							</span>
							<span class="sb-leg sb-leg-l"></span>
							<span class="sb-leg sb-leg-r"></span>
						</div>
						<div class="sb-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="sb-table">
							<div class="sb-card">
								<span class="sb-object" class:hop={correct} aria-hidden="true">
									<BatchSceneArt game="magnet-or-not" scene={current.scene} />
								</span>
							</div>
							{@render optionsRow('sb')}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Magnet crane ───────────────────────────────────────── -->
				<div
					class="mag-stage mc-stage"
					class:lift={liftCrate}
					data-variant="C"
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
						<div class="mc-scene" aria-hidden="true">
							<i class="mc-sun"></i>
							<i class="mc-cloud mc-cloud-1"></i>
							<i class="mc-cloud mc-cloud-2"></i>
							<span class="mc-ground"></span>
							<span class="mc-mast"><i class="mc-flag"></i></span>
							<span class="mc-jib"></span>
							<span class="mc-brace"></span>
						</div>
						<div class="mc-bunny" class:hop={correct} aria-hidden="true">
							<span class="mc-hat"></span>
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="mc-stack">
							<div class="mc-hook" aria-hidden="true">
								<span class="mc-cable"></span>
								<span class="mc-magnet">
									<i class="mc-pole mc-pole-l"></i>
									<i class="mc-pole mc-pole-r"></i>
								</span>
							</div>
							<div class="mc-crate">
								<span class="mc-object" class:hop={correct} aria-hidden="true">
									<BatchSceneArt game="magnet-or-not" scene={current.scene} />
								</span>
							</div>
						</div>
						{@render optionsRow('mc')}
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback mag-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Magnet or not">
		<h2>
			Shared art reused
			<small>
				Shared <code>BatchSceneArt</code> (<code>game="magnet-or-not"</code>) renders all six
				existing scenes, plus <code>Confetti</code>, <code>BunnyFace</code> (<code>
					face.happy
				</code>) and
				<code>FruitArt</code> (<code>fruit.apple</code>, <code>fruit.watermelon</code>) on the win
				card — no new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SCENES as scene, index (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art"><BatchSceneArt game="magnet-or-not" {scene} /></span>
					<figcaption>
						<code>scene.{scene}</code><small class="cue-shared">shared</small>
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
	.proto-banner .proto-hint,
	.proto-banner .proto-label-yes,
	.proto-banner .proto-label-no {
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

	.mag-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.mag-pips .mag-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.mag-pip.full {
		transform: scale(1.12);
	}

	.mag-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.mag-prompt-text {
		color: #b4651a;
	}

	.mag-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.mag-helper {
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

	.mag-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.mag-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared stage, options, sparks, bunny ──────────────────────────────── */
	.mag-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.mag-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.mag-options {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.6rem;
		width: 100%;
		max-width: 31rem;
		margin: 0.6rem auto 0;
	}

	.mag-opt {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-width: 0;
		min-height: 3.4rem;
		padding: 0.5rem 0.65rem;
		border: 2px solid #b98a5a;
		border-radius: 1rem;
		background: linear-gradient(180deg, #fffaf0, #f7e6c8);
		box-shadow: 0 0.22rem 0 #b98a5a;
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		cursor: pointer;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
		-webkit-tap-highlight-color: transparent;
	}

	.mag-opt:disabled {
		cursor: default;
	}

	.mag-opt-text {
		position: relative;
		z-index: 2;
		line-height: 1.15;
		text-align: center;
	}

	.mag-opt.good {
		z-index: 5;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: mag-opt-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.mag-opt.wrong {
		z-index: 5;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: mag-opt-wobble 420ms ease-in-out 1;
	}

	@keyframes mag-opt-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.42rem) scale(1.06) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(0.8deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.03);
		}
	}

	@keyframes mag-opt-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(3.5deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2.5deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(1.5deg);
		}
	}

	.mag-check {
		position: absolute;
		top: -0.55rem;
		right: -0.25rem;
		z-index: 7;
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
		animation: mag-check-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes mag-check-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.mag-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.mag-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: mag-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.mag-spark:nth-child(2n) {
		background: #ffd166;
	}

	.mag-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes mag-spark-fly {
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

	.ml-object,
	.sb-object,
	.mc-object {
		display: block;
		position: relative;
		width: 4.8rem;
		height: 4.8rem;
		transition:
			box-shadow 180ms ease,
			transform 180ms ease;
	}

	.ml-object :global(svg),
	.sb-object :global(svg),
	.mc-object :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.ml-object.hop,
	.sb-object.hop,
	.mc-object.hop {
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.4rem rgba(245, 166, 35, 0.3);
		border-radius: 1rem;
		animation: mag-object-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes mag-object-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.55rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.03);
		}
	}

	.mag-feedback {
		margin-bottom: 0.1rem;
	}

	.ml-bunny,
	.sb-bunny,
	.mc-bunny {
		position: absolute;
		z-index: 3;
	}

	.ml-bunny :global(svg),
	.sb-bunny :global(svg),
	.mc-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ml-bunny.hop,
	.sb-bunny.hop,
	.mc-bunny.hop {
		animation: mag-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes mag-bunny-hop {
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
	@keyframes mag-sun-pulse {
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

	@keyframes mag-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.7rem);
		}
	}

	@keyframes mag-bubble-float {
		0%,
		100% {
			transform: translateY(0) scale(1);
			opacity: 0.75;
		}
		50% {
			transform: translateY(-0.5rem) scale(1.08);
			opacity: 1;
		}
	}

	@keyframes mag-herb-sway {
		0%,
		100% {
			transform: rotate(-7deg);
		}
		50% {
			transform: rotate(8deg);
		}
	}

	@keyframes mag-hook-sway {
		0%,
		100% {
			transform: rotate(-2.5deg);
		}
		50% {
			transform: rotate(2.5deg);
		}
	}

	@keyframes mag-flag-sway {
		0%,
		100% {
			transform: skewY(-4deg);
		}
		50% {
			transform: skewY(5deg);
		}
	}

	/* ── A — Magnet lab (ml-) ──────────────────────────────────────────────── */
	.ml-stage {
		background: linear-gradient(180deg, #d9eefc 0%, #f2faff 42%, #e1f1e7 100%);
		padding: 0.4rem 0.55rem 0.75rem;
	}

	.ml-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.ml-window {
		position: absolute;
		top: 0.85rem;
		right: 1.1rem;
		width: 4.6rem;
		height: 3.5rem;
		border-radius: 1.1rem;
		border: 0.28rem solid #fffdf7;
		background: linear-gradient(180deg, #9fd4fb, #e4f4ff);
		box-shadow: 0 0.2rem 0.5rem rgba(70, 110, 150, 0.16);
		overflow: hidden;
	}

	.ml-sun {
		position: absolute;
		top: 0.35rem;
		left: 0.45rem;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.9rem rgba(255, 210, 74, 0.7);
		animation: mag-sun-pulse 3.6s ease-in-out infinite;
	}

	.ml-cloud {
		position: absolute;
		top: 1.6rem;
		right: 0.35rem;
		width: 1.9rem;
		height: 0.55rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow: 0.45rem 0.16rem 0 -0.08rem #ffffff;
		animation: mag-cloud-drift 10s ease-in-out infinite alternate;
	}

	.ml-shelf {
		position: absolute;
		top: 0.95rem;
		left: 24%;
		display: flex;
		align-items: flex-end;
		gap: 0.22rem;
		padding: 0 0.28rem 0.2rem;
		border-bottom: 0.26rem solid #c58a4d;
		border-radius: 0 0 0.2rem 0.2rem;
	}

	.ml-jar {
		display: block;
		position: relative;
		width: 0.95rem;
		height: 1.55rem;
		border-radius: 0.2rem 0.2rem 0.4rem 0.4rem;
		border: 2px solid #b9d9ee;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.75) 0 35%, #7fc4e8 36% 100%);
		box-shadow: inset 0.14rem 0.1rem 0 rgba(255, 255, 255, 0.55);
	}

	.ml-jar::before {
		content: '';
		position: absolute;
		top: -0.22rem;
		left: 0.12rem;
		right: 0.12rem;
		height: 0.22rem;
		border-radius: 0.14rem;
		background: #d9a363;
	}

	.ml-jar-2 {
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.75) 0 35%, #ffd166 36% 100%);
	}

	.ml-jar-3 {
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.75) 0 35%, #f4a3a3 36% 100%);
	}

	.ml-tubes {
		position: absolute;
		top: 1.05rem;
		right: 23.5%;
		display: flex;
		align-items: flex-end;
		gap: 0.3rem;
	}

	.ml-tube {
		display: block;
		position: relative;
		width: 0.62rem;
		height: 1.8rem;
		border-radius: 0 0 999px 999px;
		border: 2px solid #c3dced;
		border-top: none;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.65) 0 42%, #9b7ed9 43% 100%);
	}

	.ml-tube-2 {
		height: 1.45rem;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.65) 0 30%, #6aa84f 31% 100%);
	}

	.ml-bubble {
		position: absolute;
		z-index: 1;
		border-radius: 50%;
		border: 2px solid rgba(255, 255, 255, 0.85);
		background: radial-gradient(
			circle at 35% 30%,
			rgba(255, 255, 255, 0.85),
			rgba(185, 217, 238, 0.35)
		);
		animation: mag-bubble-float 3.2s ease-in-out infinite;
	}

	.ml-bubble-1 {
		top: 4.7rem;
		left: 19%;
		width: 0.8rem;
		height: 0.8rem;
	}

	.ml-bubble-2 {
		top: 5.5rem;
		right: 17%;
		width: 0.55rem;
		height: 0.55rem;
		animation-delay: -1.3s;
	}

	.ml-bunny {
		top: 0.9rem;
		left: 1.05rem;
		width: 4rem;
		height: 4rem;
	}

	.ml-rig {
		position: absolute;
		top: 0.35rem;
		left: 50%;
		width: 5.6rem;
		height: 6.3rem;
		margin-left: -2.8rem;
		z-index: 3;
		pointer-events: none;
	}

	.ml-rig-stand {
		position: absolute;
		top: 0;
		left: 50%;
		width: 0.34rem;
		height: 2.1rem;
		margin-left: -0.17rem;
		border-radius: 0.2rem;
		background: linear-gradient(90deg, #9aa0a8, #6f767e);
	}

	.ml-rig-stand::before {
		content: '';
		position: absolute;
		top: 0;
		left: -1.4rem;
		width: 3.14rem;
		height: 0.34rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #9aa0a8, #6f767e);
	}

	.ml-rig-magnet {
		position: absolute;
		left: 50%;
		top: 1.85rem;
		width: 3.9rem;
		height: 3rem;
		margin-left: -1.95rem;
		border: 0.66rem solid #e4574f;
		border-top: none;
		border-radius: 0 0 2rem 2rem;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.22), transparent 55%);
		box-shadow: 0 0.3rem 0.55rem rgba(120, 50, 30, 0.22);
		transform-origin: 50% -0.5rem;
	}

	.ml-rig-tip {
		position: absolute;
		top: -0.04rem;
		width: 0.66rem;
		height: 0.72rem;
		background: linear-gradient(180deg, #eef1f5, #b9c0c9);
		border-radius: 0.15rem 0.15rem 0 0;
	}

	.ml-rig-tip-l {
		left: -0.66rem;
	}

	.ml-rig-tip-r {
		right: -0.66rem;
	}

	.ml-rig.swing .ml-rig-magnet {
		animation: mag-magnet-pull 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes mag-magnet-pull {
		0% {
			transform: rotate(0deg) translateY(0);
		}
		30% {
			transform: rotate(-7deg) translateY(0.28rem);
		}
		58% {
			transform: rotate(5deg) translateY(0.12rem);
		}
		80% {
			transform: rotate(-3deg) translateY(0.04rem);
		}
		100% {
			transform: rotate(0deg) translateY(0);
		}
	}

	.ml-bench {
		position: relative;
		z-index: 2;
		margin: 7rem 0.55rem 0;
		padding: 0.6rem 0.55rem 0.62rem;
		border-radius: 0.95rem 0.95rem 1.1rem 1.1rem;
		background: linear-gradient(180deg, #d9a363, #b97c42 42%, #a56a34 100%);
		box-shadow:
			0 0.42rem 0 #8a5726,
			0 0.65rem 0.9rem rgba(80, 45, 15, 0.2);
	}

	.ml-dish {
		position: relative;
		display: grid;
		place-items: center;
		width: fit-content;
		margin: 0 auto;
		padding: 0.22rem 0.7rem;
		border-radius: 999px;
		border: 2px solid #b9d9ee;
		background: radial-gradient(circle at 50% 35%, #ffffff 0 55%, #e3f2fb 100%);
		box-shadow:
			inset 0 -0.16rem 0.3rem rgba(120, 160, 190, 0.25),
			0 0.25rem 0.45rem rgba(80, 45, 15, 0.2);
	}

	.ml-options {
		margin-top: 0.5rem;
	}

	.ml-opt {
		justify-content: center;
		gap: 0.5rem;
		min-height: 3.5rem;
		border-radius: 999px;
		border-color: #8a5726;
		background: linear-gradient(180deg, #fffaf0, #f7e6c8);
		box-shadow: 0 0.22rem 0 #8a5726;
		font-size: 1.12rem;
	}

	.ml-icon {
		position: relative;
		flex: none;
		width: 1.45rem;
		height: 1.45rem;
		border: 0.32rem solid #e4574f;
		border-top: none;
		border-radius: 0 0 0.85rem 0.85rem;
		box-sizing: border-box;
	}

	.ml-icon::before,
	.ml-icon::after {
		content: '';
		position: absolute;
		top: -0.05rem;
		width: 0.32rem;
		height: 0.36rem;
		background: #b9c0c9;
		border-radius: 0.08rem 0.08rem 0 0;
	}

	.ml-icon::before {
		left: -0.32rem;
	}

	.ml-icon::after {
		right: -0.32rem;
	}

	.ml-opt[data-kind='not'] .ml-icon {
		border-color: #a79a90;
	}

	.ml-opt[data-kind='not'] .ml-icon::before {
		left: 50%;
		top: -0.42rem;
		width: 0.2rem;
		height: 2.15rem;
		margin-left: -0.1rem;
		border-radius: 999px;
		background: #e4574f;
		transform: rotate(38deg);
	}

	.ml-opt[data-kind='not'] .ml-icon::after {
		display: none;
	}

	/* ── B — Sorting bins (sb-) ────────────────────────────────────────────── */
	.sb-stage {
		background: linear-gradient(180deg, #fff2d9 0%, #ffe7c4 46%, #f1d4a8 100%);
		padding: 0.4rem 0.6rem 0.85rem;
	}

	.sb-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.sb-window {
		position: absolute;
		top: 0.95rem;
		right: 1.15rem;
		width: 4.4rem;
		height: 4.4rem;
		border-radius: 50%;
		border: 0.32rem solid #fffdf7;
		background: linear-gradient(180deg, #9fd4fb, #e4f4ff);
		box-shadow: 0 0.22rem 0.55rem rgba(110, 80, 40, 0.18);
		overflow: hidden;
	}

	.sb-sun {
		position: absolute;
		top: 0.55rem;
		left: 0.55rem;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.9rem rgba(255, 210, 74, 0.7);
		animation: mag-sun-pulse 3.6s ease-in-out infinite;
	}

	.sb-cloud {
		position: absolute;
		top: 2.1rem;
		right: 0.3rem;
		width: 1.8rem;
		height: 0.52rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow: 0.42rem 0.14rem 0 -0.08rem #ffffff;
		animation: mag-cloud-drift 11s ease-in-out infinite alternate;
	}

	.sb-garland {
		position: absolute;
		top: 0.45rem;
		left: 38%;
		width: 5.4rem;
		height: 4rem;
		transform-origin: 50% 0;
	}

	.sb-garland::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0.25rem;
		height: 0.16rem;
		border-radius: 999px;
		background: #b98a5a;
	}

	.sb-herb {
		position: absolute;
		top: 0.32rem;
		width: 0.9rem;
		height: 2.3rem;
		border-radius: 0.3rem 0.3rem 999px 999px;
		background: linear-gradient(180deg, #7fbf73, #5da85f);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.28);
		transform-origin: 50% 0;
		animation: mag-herb-sway 3s ease-in-out infinite;
	}

	.sb-herb-1 {
		left: 0.55rem;
	}

	.sb-herb-2 {
		left: 2.25rem;
		height: 2.75rem;
		background: linear-gradient(180deg, #8fca7f, #6aa84f);
		animation-delay: -1s;
	}

	.sb-herb-3 {
		right: 0.55rem;
		height: 2.1rem;
		animation-delay: -1.8s;
	}

	.sb-shelf {
		position: absolute;
		top: 4.45rem;
		left: 24%;
		display: flex;
		align-items: flex-end;
		gap: 0.3rem;
		padding: 0 0.3rem 0.18rem;
		border-bottom: 0.3rem solid #c58a4d;
		border-radius: 0 0 0.2rem 0.2rem;
	}

	.sb-pot {
		display: block;
		position: relative;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 0.2rem 0.2rem 0.45rem 0.45rem;
		background: linear-gradient(180deg, #e08a5c, #c56a3d);
		box-shadow: 0 0.14rem 0.25rem rgba(90, 50, 20, 0.2);
	}

	.sb-pot::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.7rem;
		width: 0.7rem;
		height: 0.8rem;
		margin-left: -0.35rem;
		border-radius: 999px 0 999px 0;
		background: #6aa84f;
		transform: rotate(-14deg);
	}

	.sb-pot-2 {
		height: 1.35rem;
	}

	.sb-pot-2::before {
		top: -0.85rem;
		height: 0.95rem;
		transform: rotate(18deg);
		background: #5da85f;
	}

	.sb-pot-3::before {
		height: 0.65rem;
		background: #8fca7f;
	}

	.sb-leg {
		position: absolute;
		top: 6.4rem;
		bottom: 0.7rem;
		width: 0.6rem;
		border-radius: 0 0 0.25rem 0.25rem;
		background: linear-gradient(90deg, #c58a4d, #a86d34);
		z-index: 1;
	}

	.sb-leg-l {
		left: 1.45rem;
	}

	.sb-leg-r {
		right: 1.45rem;
	}

	.sb-bunny {
		top: 0.95rem;
		left: 1.15rem;
		width: 3.9rem;
		height: 3.9rem;
	}

	.sb-table {
		position: relative;
		z-index: 2;
		margin: 6.35rem 0.85rem 0;
		padding: 0.62rem 0.55rem 0.68rem;
		border-radius: 0.95rem 0.95rem 1.1rem 1.1rem;
		background: linear-gradient(180deg, #d9a363, #b97c42 42%, #a56a34 100%);
		box-shadow:
			0 0.42rem 0 #8a5726,
			0 0.65rem 0.9rem rgba(80, 45, 15, 0.2);
	}

	.sb-card {
		display: grid;
		place-items: center;
		width: fit-content;
		margin: 0 auto;
		padding: 0.28rem 0.7rem;
		border-radius: 1rem;
		border: 2px dashed rgb(201, 154, 94);
		background: rgb(255, 250, 240);
		box-shadow: 0 0.22rem 0.4rem rgba(80, 45, 15, 0.16);
	}

	.sb-options {
		margin-top: 0.85rem;
		gap: 0.75rem;
	}

	.sb-opt {
		flex-direction: column;
		gap: 0.28rem;
		min-height: 5.2rem;
		padding: 0.78rem 0.5rem 0.52rem;
		border-radius: 0.6rem 0.6rem 0.95rem 0.95rem;
		border: 2px solid #a86d34;
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.17) 0 3px, transparent 3px 9px),
			linear-gradient(180deg, #f6dfbc 0%, #e5b87d 48%, #c88d4c 100%);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 244, 225, 0.55),
			0 0.25rem 0 #8a5726;
	}

	.sb-lid {
		position: absolute;
		top: -0.5rem;
		left: -0.22rem;
		right: -0.22rem;
		height: 0.55rem;
		border-radius: 0.35rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.12rem 0 #8a5726;
		pointer-events: none;
	}

	.sb-emblem {
		position: relative;
		display: block;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		border: 2px solid #b07436;
		background: #fff7ec;
		box-shadow: inset 0 0.12rem 0.2rem rgba(120, 80, 35, 0.16);
	}

	.sb-emblem::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.9rem;
		height: 0.82rem;
		margin-left: -0.45rem;
		margin-top: -0.35rem;
		border: 0.2rem solid #e4574f;
		border-top: none;
		border-radius: 0 0 0.55rem 0.55rem;
		box-sizing: border-box;
	}

	.sb-emblem::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.14rem;
		height: 1.35rem;
		margin-left: -0.07rem;
		margin-top: -0.68rem;
		border-radius: 999px;
		background: #e4574f;
		transform: rotate(38deg);
		opacity: 0;
	}

	.sb-opt[data-kind='not'] .sb-emblem::before {
		border-color: #a79a90;
	}

	.sb-opt[data-kind='not'] .sb-emblem::after {
		opacity: 1;
	}

	.sb-opt .mag-opt-text {
		padding: 0.1rem 0.45rem;
		border-radius: 999px;
		background: rgba(255, 250, 240, 0.88);
		border: 1px solid #d9b98c;
		font-size: 0.88rem;
		white-space: nowrap;
	}

	/* ── C — Magnet crane (mc-) ────────────────────────────────────────────── */
	.mc-stage {
		background: linear-gradient(180deg, #bfe3fb 0%, #e6f4ff 34%, #fff3da 72%, #f7deb4 100%);
		padding: 0.4rem 0.6rem 0.85rem;
	}

	.mc-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.mc-sun {
		position: absolute;
		top: 0.85rem;
		right: 2rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.65);
		animation: mag-sun-pulse 3.6s ease-in-out infinite;
	}

	.mc-cloud {
		position: absolute;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: mag-cloud-drift 12s ease-in-out infinite alternate;
	}

	.mc-cloud-1 {
		top: 1.2rem;
		left: 30%;
	}

	.mc-cloud-2 {
		top: 3.3rem;
		left: 52%;
		width: 2.6rem;
		height: 0.78rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.mc-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.9rem;
		background: linear-gradient(180deg, #b7d98f, #8fc46e);
		border-top: 0.2rem solid #a4cc7a;
	}

	.mc-mast {
		position: absolute;
		top: 0.3rem;
		right: 1.05rem;
		width: 0.92rem;
		height: 11.6rem;
		border-radius: 0.2rem;
		background:
			repeating-linear-gradient(45deg, transparent 0 0.42rem, #b07436 0.42rem 0.56rem),
			repeating-linear-gradient(-45deg, transparent 0 0.42rem, #cf9552 0.42rem 0.56rem), #d9a363;
		box-shadow: 0 0.2rem 0.4rem rgba(80, 45, 15, 0.22);
		z-index: 1;
	}

	.mc-flag {
		position: absolute;
		top: 0.1rem;
		right: 0.86rem;
		width: 1.9rem;
		height: 1.05rem;
		clip-path: polygon(0 0, 100% 50%, 0 100%);
		background: #e4574f;
		transform-origin: 100% 50%;
		animation: mag-flag-sway 2.8s ease-in-out infinite;
	}

	.mc-jib {
		position: absolute;
		top: 1.05rem;
		left: 50%;
		right: 1.05rem;
		height: 0.55rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow:
			0 0.16rem 0 #8a5726,
			0 0.28rem 0.4rem rgba(80, 45, 15, 0.18);
		z-index: 2;
	}

	.mc-brace {
		position: absolute;
		top: 1.45rem;
		left: 51%;
		right: 1.85rem;
		height: 0.2rem;
		border-radius: 999px;
		background: #c58a4d;
		transform-origin: 100% 50%;
		transform: rotate(15deg);
		z-index: 1;
	}

	.mc-bunny {
		top: 1.1rem;
		left: 1.1rem;
		width: 3.7rem;
		height: 3.7rem;
	}

	.mc-hat {
		position: absolute;
		top: -0.28rem;
		left: 50%;
		z-index: 4;
		width: 2.2rem;
		height: 1rem;
		margin-left: -1.1rem;
		border-radius: 999px 999px 0.28rem 0.28rem;
		background: linear-gradient(180deg, #ffd166, #f5a623);
		border: 2px solid #c9821a;
		box-shadow: 0 0.12rem 0.2rem rgba(120, 70, 10, 0.25);
	}

	.mc-stack {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: fit-content;
		margin: 1.45rem auto 0;
	}

	.mc-hook {
		display: flex;
		flex-direction: column;
		align-items: center;
		transform-origin: 50% 0;
		animation: mag-hook-sway 3.4s ease-in-out infinite;
	}

	.mc-cable {
		display: block;
		width: 0.2rem;
		height: 2.05rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #9aa0a8, #6f767e);
	}

	.mc-magnet {
		position: relative;
		display: block;
		width: 3.3rem;
		height: 2.1rem;
		border: 0.54rem solid #e4574f;
		border-top: none;
		border-radius: 0 0 1.6rem 1.6rem;
		box-sizing: border-box;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.22), transparent 55%);
		box-shadow: 0 0.22rem 0.45rem rgba(120, 50, 30, 0.22);
	}

	.mc-pole {
		position: absolute;
		top: -0.04rem;
		width: 0.54rem;
		height: 0.6rem;
		border-radius: 0.14rem 0.14rem 0 0;
		background: linear-gradient(180deg, #eef1f5, #b9c0c9);
	}

	.mc-pole-l {
		left: -0.54rem;
	}

	.mc-pole-r {
		right: -0.54rem;
	}

	.mc-crate {
		position: relative;
		margin-top: 0.35rem;
		padding: 0.32rem 0.7rem;
		border-radius: 0.65rem;
		border: 2px solid #a86d34;
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.18) 0 3px, transparent 3px 11px),
			linear-gradient(180deg, #e2b376, #c98f4d);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.4),
			0 0.25rem 0 #8a5726,
			0 0.42rem 0.6rem rgba(80, 45, 15, 0.2);
	}

	.mc-stage.lift .mc-hook {
		animation: mag-hoist 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.mc-stage.lift .mc-crate {
		animation: mag-crate-lift 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes mag-hoist {
		0% {
			transform: translateY(0) rotate(0deg);
		}
		40% {
			transform: translateY(-0.5rem) rotate(-3deg);
		}
		70% {
			transform: translateY(-0.34rem) rotate(2deg);
		}
		100% {
			transform: translateY(-0.42rem) rotate(0deg);
		}
	}

	@keyframes mag-crate-lift {
		0% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.5rem) scale(1.03) rotate(-1.5deg);
		}
		70% {
			transform: translateY(-0.36rem) scale(1) rotate(1deg);
		}
		100% {
			transform: translateY(-0.42rem) scale(1.02) rotate(0deg);
		}
	}

	.mc-options {
		margin-top: 0.55rem;
	}

	.mc-opt {
		flex-direction: column;
		gap: 0.18rem;
		justify-content: flex-end;
		min-height: 4.9rem;
		padding: 0.45rem 0.5rem 0.5rem;
		border-radius: 0.95rem;
		border-color: #b98a5a;
		background: linear-gradient(180deg, #fff6e4, #f1dcb8);
		box-shadow: 0 0.22rem 0 #b98a5a;
		font-size: 1rem;
	}

	.mc-arm {
		display: block;
		position: relative;
		width: 0.42rem;
		height: 1.55rem;
		margin-bottom: 0.08rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #9aa0a8, #6f767e);
		transform-origin: 50% 100%;
		transform: rotate(-14deg);
		transition: transform 180ms ease;
	}

	.mc-opt[data-kind='not'] .mc-arm {
		transform: rotate(14deg);
	}

	.mc-knob {
		position: absolute;
		top: -0.58rem;
		left: 50%;
		width: 1.1rem;
		height: 1.1rem;
		margin-left: -0.55rem;
		border-radius: 50%;
		border: 2px solid #c9821a;
		background: radial-gradient(circle at 35% 30%, #ffe7a8, #f5a623 60%, #d98a1f);
		box-shadow: 0 0.14rem 0.28rem rgba(120, 70, 10, 0.3);
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.mag-win-art {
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

	.mag-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.mag-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mag-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.mag-win-stars span:nth-child(2) {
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
		grid-template-columns: repeat(6, minmax(0, 1fr));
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

		.mag-prompt {
			font-size: 1.32rem;
		}

		.mag-helper {
			font-size: 0.84rem;
		}

		.mag-stage {
			border-radius: 1.15rem;
		}

		.mag-options {
			gap: 0.45rem;
		}

		.mag-opt {
			font-size: 0.98rem;
			padding: 0.45rem 0.45rem;
		}

		.ml-object,
		.sb-object,
		.mc-object {
			width: 4rem;
			height: 4rem;
		}

		.mag-check {
			width: 1.4rem;
			height: 1.4rem;
			font-size: 0.78rem;
		}

		/* A mobile */
		.ml-stage {
			padding: 0.3rem 0.45rem 0.65rem;
		}

		.ml-bunny {
			top: 0.8rem;
			left: 0.5rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.ml-window {
			top: 0.75rem;
			right: 0.55rem;
			width: 3.8rem;
			height: 3rem;
		}

		.ml-sun {
			top: 0.28rem;
			left: 0.32rem;
			width: 1.2rem;
			height: 1.2rem;
		}

		.ml-cloud {
			top: 1.35rem;
			right: 0.2rem;
			width: 1.5rem;
			height: 0.46rem;
		}

		.ml-shelf {
			top: 0.85rem;
			left: 20%;
			gap: 0.16rem;
		}

		.ml-jar {
			width: 0.78rem;
			height: 1.3rem;
		}

		.ml-tubes {
			top: 0.9rem;
			right: 21%;
			gap: 0.22rem;
		}

		.ml-tube {
			width: 0.5rem;
			height: 1.5rem;
		}

		.ml-tube-2 {
			height: 1.2rem;
		}

		.ml-bubble-1 {
			top: 4.1rem;
			left: 15%;
		}

		.ml-bubble-2 {
			top: 4.9rem;
			right: 14%;
		}

		.ml-rig {
			top: 0.25rem;
			width: 4.7rem;
			height: 5.5rem;
			margin-left: -2.35rem;
		}

		.ml-rig-stand {
			height: 1.8rem;
		}

		.ml-rig-magnet {
			top: 1.6rem;
			width: 3.3rem;
			height: 2.55rem;
			margin-left: -1.65rem;
			border-width: 0.56rem;
			border-radius: 0 0 1.7rem 1.7rem;
		}

		.ml-rig-tip {
			width: 0.56rem;
			height: 0.62rem;
		}

		.ml-rig-tip-l {
			left: -0.56rem;
		}

		.ml-rig-tip-r {
			right: -0.56rem;
		}

		.ml-bench {
			margin: 6rem 0.3rem 0;
			padding: 0.5rem 0.4rem 0.52rem;
		}

		.ml-dish {
			padding: 0.16rem 0.5rem;
		}

		.ml-opt {
			justify-content: center;
			gap: 0.35rem;
			min-height: 3.35rem;
			font-size: 0.96rem;
		}

		.ml-icon {
			width: 1.2rem;
			height: 1.2rem;
			border-width: 0.26rem;
		}

		.ml-icon::before,
		.ml-icon::after {
			width: 0.26rem;
			height: 0.3rem;
		}

		.ml-icon::before {
			left: -0.26rem;
		}

		.ml-icon::after {
			right: -0.26rem;
		}

		.ml-opt[data-kind='not'] .ml-icon::before {
			top: -0.34rem;
			height: 1.7rem;
			width: 0.16rem;
			margin-left: -0.08rem;
		}

		/* B mobile */
		.sb-stage {
			padding: 0.3rem 0.45rem 0.7rem;
		}

		.sb-bunny {
			top: 0.8rem;
			left: 0.55rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.sb-window {
			top: 0.75rem;
			right: 0.6rem;
			width: 3.5rem;
			height: 3.5rem;
		}

		.sb-sun {
			top: 0.4rem;
			left: 0.4rem;
			width: 1.25rem;
			height: 1.25rem;
		}

		.sb-cloud {
			top: 1.65rem;
			right: 0.2rem;
			width: 1.4rem;
			height: 0.42rem;
		}

		.sb-garland {
			top: 0.45rem;
			left: 34%;
			width: 4.4rem;
			height: 3.4rem;
		}

		.sb-herb {
			width: 0.72rem;
			height: 1.85rem;
		}

		.sb-herb-2 {
			left: 1.85rem;
			height: 2.2rem;
		}

		.sb-herb-1 {
			left: 0.45rem;
		}

		.sb-herb-3 {
			right: 0.45rem;
			height: 1.7rem;
		}

		.sb-shelf {
			top: 3.75rem;
			left: 22%;
			gap: 0.2rem;
		}

		.sb-pot {
			width: 0.95rem;
			height: 0.95rem;
		}

		.sb-pot-2 {
			height: 1.12rem;
		}

		.sb-leg {
			top: 5.7rem;
			bottom: 0.6rem;
			width: 0.5rem;
		}

		.sb-leg-l {
			left: 1rem;
		}

		.sb-leg-r {
			right: 1rem;
		}

		.sb-table {
			margin: 5.65rem 0.3rem 0;
			padding: 0.5rem 0.4rem 0.55rem;
		}

		.sb-card {
			padding: 0.2rem 0.5rem;
		}

		.sb-options {
			gap: 0.55rem;
			margin-top: 0.8rem;
		}

		.sb-opt {
			min-height: 4.9rem;
			padding: 0.72rem 0.35rem 0.45rem;
		}

		.sb-emblem {
			width: 1.75rem;
			height: 1.75rem;
		}

		.sb-emblem::before {
			width: 0.8rem;
			height: 0.72rem;
			margin-left: -0.4rem;
			border-width: 0.18rem;
		}

		.sb-opt .mag-opt-text {
			font-size: 0.78rem;
			padding: 0.08rem 0.36rem;
		}

		/* C mobile */
		.mc-stage {
			padding: 0.3rem 0.45rem 0.7rem;
		}

		.mc-bunny {
			top: 1rem;
			left: 0.55rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.mc-hat {
			width: 1.85rem;
			height: 0.85rem;
			margin-left: -0.92rem;
		}

		.mc-sun {
			top: 0.7rem;
			right: 1.4rem;
			width: 2rem;
			height: 2rem;
		}

		.mc-cloud-1 {
			top: 1.1rem;
			left: 28%;
			width: 2.8rem;
			height: 0.82rem;
		}

		.mc-cloud-2 {
			top: 2.9rem;
			left: 54%;
			width: 2.1rem;
		}

		.mc-ground {
			height: 2.4rem;
		}

		.mc-mast {
			right: 0.65rem;
			width: 0.75rem;
			height: 10.3rem;
		}

		.mc-flag {
			right: 0.7rem;
			width: 1.5rem;
			height: 0.85rem;
		}

		.mc-jib {
			left: 50%;
			right: 0.65rem;
			height: 0.48rem;
		}

		.mc-brace {
			right: 1.3rem;
		}

		.mc-stack {
			margin-top: 1.3rem;
		}

		.mc-cable {
			height: 1.75rem;
		}

		.mc-magnet {
			width: 2.9rem;
			height: 1.9rem;
			border-width: 0.48rem;
			border-radius: 0 0 1.4rem 1.4rem;
		}

		.mc-pole {
			width: 0.48rem;
			height: 0.54rem;
		}

		.mc-pole-l {
			left: -0.48rem;
		}

		.mc-pole-r {
			right: -0.48rem;
		}

		.mc-crate {
			padding: 0.25rem 0.55rem;
		}

		.mc-options {
			margin-top: 0.5rem;
			gap: 0.55rem;
		}

		.mc-opt {
			min-height: 4.6rem;
			font-size: 0.9rem;
		}

		.mc-arm {
			height: 1.35rem;
		}

		.mag-win-cue {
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
		.proto-shell :global(.batch-scene-art),
		.proto-shell :global(.batch-scene-art *),
		.ml-sun,
		.ml-cloud,
		.ml-bubble,
		.ml-bunny.hop,
		.ml-rig.swing .ml-rig-magnet,
		.sb-sun,
		.sb-cloud,
		.sb-herb,
		.sb-bunny.hop,
		.mc-sun,
		.mc-cloud,
		.mc-flag,
		.mc-hook,
		.mc-stage.lift .mc-hook,
		.mc-stage.lift .mc-crate,
		.mc-bunny.hop,
		.ml-object.hop,
		.sb-object.hop,
		.mc-object.hop,
		.mag-opt.good,
		.mag-opt.wrong,
		.mag-check,
		.mag-burst,
		.mag-spark,
		.mag-win-art,
		.mag-win-cue :global(svg) {
			animation: none !important;
		}

		.mag-burst {
			display: none !important;
		}

		.ml-bunny.hop,
		.sb-bunny.hop,
		.mc-bunny.hop,
		.ml-object.hop,
		.sb-object.hop,
		.mc-object.hop,
		.mag-opt.good,
		.mag-opt.wrong {
			transform: none !important;
		}
	}
</style>
