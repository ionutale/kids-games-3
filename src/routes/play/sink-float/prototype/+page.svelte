<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Sink or float redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only the shared SinkFloatTank,
	 * FruitArt (apple + watermelon), BunnyFace (face.happy) and Confetti:
	 *   A Pond dock (pd-) — wooden pond dock, shared tank on the dock, Sink / Float signs.
	 *   B Poolside dial (pl-) — poolside cabana, shared tank beside a two-half prediction dial.
	 *   C Tap the tank (wt-) — Bunny's water lab, tap the waterline (Float) or seabed (Sink).
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_OBJECTS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey,
		type SinkFloatDemoBoard
	} from '#lib/sink-float-prototype.js';
	import { MAX_SINK_FLOAT_LEVEL, SINK_FLOAT_ROUNDS, type SinkFloatId } from '#lib/sink-float.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import SinkFloatTank from '#lib/components/SinkFloatTank.svelte';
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

	let iteration = $state<PrototypeMechanicKey>('A');
	let mounted = $state(false);
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/sink-float', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<SinkFloatId | null>(null);
	let wrongPick = $state<SinkFloatId | null>(null);
	let misses = $state(0);
	let tankHost = $state<HTMLElement | null>(null);

	/**
	 * Baseline art-component workaround (SinkFloatTank.svelte is not modified):
	 * its `class:splash-on` shorthand reads an undefined `splash`, so passing a
	 * non-null `result` throws `ReferenceError: splash is not defined` at runtime
	 * (the real [level] page hits this too). The shared tank is therefore kept at
	 * its default `result={null}`, and on a correct answer we toggle the tank's
	 * own state classes (.active / .dropping / .sunk / .floating) so its real
	 * drop, sink, float and wave animations still play.
	 */
	$effect(() => {
		const host = tankHost;
		const on = correct && !done;
		const answer = current.answer;
		if (!host) return;
		const tank = host.querySelector<HTMLElement>('.sf-tank');
		const obj = host.querySelector<HTMLElement>('.sf-object');
		if (!tank || !obj) return;
		tank.classList.toggle('active', on);
		obj.classList.toggle('dropping', on);
		obj.classList.toggle('sunk', on && answer === 'sink');
		obj.classList.toggle('floating', on && answer === 'float');
	});

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.sinkfloat_prompt());
	const hintText = $derived(m.sinkfloat_hint());
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
	);
	const pointerAngle = $derived(
		picked === null ? '0deg' : picked === current.options[0] ? '-6deg' : '186deg'
	);

	function labelFor(value: SinkFloatId): string {
		return value === 'sink' ? m.sinkfloat_sink() : m.sinkfloat_float();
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

	function answer(value: SinkFloatId): void {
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

	// ── Variant from URL (?variant=A|B|C), read on mount so prerender is safe ─
	onMount(() => {
		try {
			const variant = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(variant) && variant !== iteration) {
				iteration = variant;
				start();
			}
		} catch {
			// Ignore unreadable URLs; stay on the default mechanic.
		}
		mounted = true;
	});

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
			// History sync is best-effort in the prototype.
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
	function boardSummary(b: SinkFloatDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.object} / options ${b.options.join(' + ')} · ${b.answer}`;
	}

	const statePanel = $derived.by(() => ({
		mechanic: active.label,
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${promptText} · ${current.object} → ${current.answer}`,
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Picked ${picked} ✓`
				: wrongActive && picked !== null
					? `Picked ${picked} · not ${current.answer}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="sf-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="sf-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done sf-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="sf-win-art" aria-hidden="true">
			<span class="sf-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="sf-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="sf-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Sink or float redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-mounted={mounted ? 'true' : 'false'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Sink or float — mechanics</h1>
		<p>
			Learning goal: <strong>{m.sinkfloat_desc()}</strong> Existing shape: an object drops into the
			shared <code>SinkFloatTank</code> with a localized prompt <code>sinkfloat_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>), two answer buttons
			<code>sinkfloat_sink</code>/<code>sinkfloat_float</code>
			(<strong class="proto-labels">{m.sinkfloat_sink()} / {m.sinkfloat_float()}</strong>) and a
			hint
			<code>sinkfloat_hint</code> (<strong class="proto-hint">“{hintText}”</strong>).
			<code>SINK_FLOAT_LEVELS</code> grows the object pool across 10 levels and
			<code>pickRounds</code>
			deals <code>SINK_FLOAT_ROUNDS</code> ({SINK_FLOAT_ROUNDS}) rounds with shuffled
			<code>sink</code>/<code>float</code> options. This round prototypes three genuinely different
			mechanics over the same four demo boards mirroring the level ladder (levels 1, 4, 7, 10) and
			validated against <code>SINK_FLOAT_LEVELS</code>/<code>pickRounds</code>/<code>
				OBJECT_ANSWER
			</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Pond dock</strong>
			— a sunny pond with a wooden dock, lily pads, reeds, hills, clouds, sun and the shared Bunny as
			helper; the shared tank sits on the dock and two wooden signs under it show the localized Sink and
			Float picks; tap a sign.
			<strong>B Poolside dial</strong>
			— a sunny poolside with a striped cabana awning, life ring, beach ball, pool water and Bunny; the
			shared tank stands beside a big round two-half prediction dial (top and bottom halves in the round's
			shuffled option order); tap a half, the pointer swings to it and the knob confirms.
			<strong>C Tap the tank</strong>
			— Bunny's sunny water lab with a window, a shelf of three jars, a leafy plant and the big shared
			tank; answer by tapping the tank itself — the waterline band above for Float, the seabed band below
			for Sink. Every right answer gives localized <code>correctTap</code> “{m.correctTap()}” (<code>
				.feedback.good
			</code>), a honey/green highlight, 6 sparks, a Bunny hop and a 1040 ms honey-pip hold (the
			hold pip waits empty until the hold ends, then fills, and the board advances when the hold
			ends); every wrong answer gives localized <code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock on the
			options (taps ignored while locked, no fail state, misses counted). The 4th-board win card
			shows
			<code>&lt;Confetti /&gt;</code> (skipped under reduced motion), realistic apple + watermelon
			in a dashed frame, 3 stars and Play again. Shared art only: <code>SinkFloatTank</code> (tank +
			6 objects), <code>FruitArt</code> (<code>fruit.apple</code> + <code>fruit.watermelon</code>),
			<code>BunnyFace</code> (<code>face.happy</code>) and <code>Confetti</code> — no new art keys or
			messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Sink or float mechanics">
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
				<h2 class="proto-title">{m.sinkfloat_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips sf-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip sf-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="sf-prompt">{promptText}</p>
				<p class="sf-hint">{hintText}</p>
				<p class="sf-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Pond dock ─────────────────────────────────────────── -->
				<div
					class="sf-stage pd-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-object={current.object}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="pd-scene" aria-hidden="true">
							<span class="pd-sun"></span>
							<span class="pd-cloud pd-cloud-1"></span>
							<span class="pd-cloud pd-cloud-2"></span>
							<span class="pd-hill pd-hill-1"></span>
							<span class="pd-hill pd-hill-2"></span>
							<span class="pd-pond"></span>
							<span class="pd-lily pd-lily-1"></span>
							<span class="pd-lily pd-lily-2"></span>
							<span class="pd-reed pd-reed-1"></span>
							<span class="pd-reed pd-reed-2"></span>
							<span class="pd-reed pd-reed-3"></span>
						</div>
						<div class="pd-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="pd-dock">
							<div class="pd-tank" class:glow={correct} bind:this={tankHost}>
								<SinkFloatTank object={current.object} />
							</div>
						</div>
						<div class="pd-signs" role="group" aria-label={promptText}>
							{#each current.options as option (option)}
								{@const chosen = correct && picked === option}
								{@const bad = wrongActive && wrongPick === option}
								<button
									type="button"
									class="pd-sign pd-sign-{option}"
									class:good={chosen}
									class:wrong={bad}
									data-option={option}
									data-correct={option === current.answer ? 'true' : 'false'}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="pd-sign-icon" aria-hidden="true">
										{option === 'sink' ? '⬇' : '⬆'}
									</span>
									<span class="pd-sign-label">{labelFor(option)}</span>
									{#if chosen}
										{@render sparks('pd-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Poolside dial ────────────────────────────────────── -->
				<div
					class="sf-stage pl-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-object={current.object}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="pl-scene" aria-hidden="true">
							<span class="pl-sun"></span>
							<span class="pl-awning"></span>
							<span class="pl-pool"></span>
							<span class="pl-floatie"></span>
							<span class="pl-ball"></span>
						</div>
						<div class="pl-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="pl-bench">
							<div class="pl-tank" class:glow={correct} bind:this={tankHost}>
								<SinkFloatTank object={current.object} />
							</div>
							<div class="pl-dial-wrap">
								<div
									class="pl-dial"
									role="group"
									aria-label={promptText}
									style={`--angle:${pointerAngle}`}
								>
									<span class="pl-pointer" class:set={picked !== null} aria-hidden="true"></span>
									<span class="pl-knob" aria-hidden="true">
										{correct ? '✓' : wrongActive ? '↺' : '?'}
									</span>
									{#each current.options as option, slot (option)}
										{@const chosen = correct && picked === option}
										{@const bad = wrongActive && wrongPick === option}
										<button
											type="button"
											class="pl-half pl-half-{slot === 0 ? 'top' : 'bottom'} pl-half-{option}"
											class:good={chosen}
											class:wrong={bad}
											data-option={option}
											data-slot={slot}
											data-correct={option === current.answer ? 'true' : 'false'}
											disabled={feedback !== null}
											onclick={() => answer(option)}
										>
											<span class="pl-half-icon" aria-hidden="true">
												{option === 'sink' ? '⬇' : '⬆'}
											</span>
											<span class="pl-half-label">{labelFor(option)}</span>
											{#if chosen}
												{@render sparks('pl-burst')}
											{/if}
										</button>
									{/each}
								</div>
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Tap the tank ─────────────────────────────────────── -->
				<div
					class="sf-stage wt-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-object={current.object}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="wt-scene" aria-hidden="true">
							<span class="wt-window">
								<i class="wt-sun"></i>
								<i class="wt-cloud wt-cloud-1"></i>
							</span>
							<span class="wt-shelf"></span>
							<span class="wt-jar wt-jar-1"></span>
							<span class="wt-jar wt-jar-2"></span>
							<span class="wt-jar wt-jar-3"></span>
							<span class="wt-plant"><i></i><i></i><i></i></span>
							<span class="wt-floor"></span>
						</div>
						<div class="wt-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="wt-lab">
							<div class="wt-tank-wrap" role="group" aria-label={promptText} bind:this={tankHost}>
								<SinkFloatTank object={current.object} />
								<button
									type="button"
									class="wt-zone wt-zone-float"
									class:good={correct && picked === 'float'}
									class:wrong={wrongActive && wrongPick === 'float'}
									data-option="float"
									data-correct={current.answer === 'float' ? 'true' : 'false'}
									disabled={feedback !== null}
									onclick={() => answer('float')}
								>
									<span class="wt-zone-label">
										<span class="wt-zone-icon" aria-hidden="true">⬆</span>
										<span class="wt-zone-text">{labelFor('float')}</span>
									</span>
									{#if correct && picked === 'float'}
										{@render sparks('wt-burst')}
									{/if}
								</button>
								<button
									type="button"
									class="wt-zone wt-zone-sink"
									class:good={correct && picked === 'sink'}
									class:wrong={wrongActive && wrongPick === 'sink'}
									data-option="sink"
									data-correct={current.answer === 'sink' ? 'true' : 'false'}
									disabled={feedback !== null}
									onclick={() => answer('sink')}
								>
									<span class="wt-zone-label">
										<span class="wt-zone-icon" aria-hidden="true">⬇</span>
										<span class="wt-zone-text">{labelFor('sink')}</span>
									</span>
									{#if correct && picked === 'sink'}
										{@render sparks('wt-burst')}
									{/if}
								</button>
							</div>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback sf-feedback"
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
					<dd data-state="mechanic">{statePanel.mechanic}</dd>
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
					<dd data-state="progress">{statePanel.progress}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Sink or float">
		<h2>
			Shared art reused
			<small>
				<code>SinkFloatTank</code> supplies the tank and its 6 object drawings;
				<code>FruitArt</code>
				renders the realistic apple + watermelon win stickers and the shared <code>BunnyFace</code>
				(<code>face.happy</code>) is the pond helper, poolside guest and lab bunny — no new art keys
				or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			<figure class="cue-item" data-shared="apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-shared="watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" i={2} /></span>
				<figcaption>
					<code>fruit.watermelon</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-shared="bunny">
				<span class="cue-art"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
		</div>
		<p class="sf-tray-note">
			<code>SinkFloatTank</code> shared object drawings:
			{#each DEMO_OBJECTS as obj, index (obj)}{index > 0 ? ' · ' : ''}<span
					class="sf-obj-chip"
					data-object={obj}
				>
					{obj}
				</span>{/each}
		</p>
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
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #eef7ff);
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
	.proto-banner .proto-labels,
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
		background: #5aa9e6;
		color: #ffffff;
		font-weight: 800;
	}

	.proto-tab.active .proto-tab-key {
		background: #f5a623;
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
		color: #2f6f95;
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

	.sf-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.sf-pips .sf-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.sf-pips .sf-pip.full {
		transform: scale(1.12);
	}

	.sf-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.sf-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.sf-helper {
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

	.sf-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.sf-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared stage + option feedback ────────────────────────────────────── */
	.sf-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.sf-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #eef7ff);
		padding: 0.35rem;
	}

	.sf-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.sf-win-art {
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

	.sf-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.sf-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sf-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.sf-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.sf-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.sf-done p {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
	}

	.sf-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.sf-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: sf-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.sf-spark:nth-child(2n) {
		background: #ffd166;
	}

	.sf-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes sf-spark-fly {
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

	@keyframes sf-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.04rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.03);
		}
	}

	@keyframes sf-wobble {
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
			transform: translateX(0.16rem) rotate(2deg);
		}
	}

	@keyframes sf-bunny-hop {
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

	@keyframes sf-sun-pulse {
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

	@keyframes sf-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes sf-sway {
		0%,
		100% {
			transform: rotate(-5deg);
		}
		50% {
			transform: rotate(6deg);
		}
	}

	@keyframes sf-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-3deg);
		}
		50% {
			transform: translateY(-0.28rem) rotate(3deg);
		}
	}

	.sf-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.pd-bunny,
	.pl-bunny,
	.wt-bunny {
		position: absolute;
		z-index: 3;
	}

	.pd-bunny :global(svg),
	.pl-bunny :global(svg),
	.wt-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pd-bunny.hop,
	.pl-bunny.hop,
	.wt-bunny.hop {
		animation: sf-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── A — Pond dock (pd-) ───────────────────────────────────────────────── */
	.pd-stage {
		background: linear-gradient(180deg, #b9e0fb 0%, #dff1ff 24%, #cfeaf8 40%, #8ccfe8 100%);
		padding: 0.4rem 0.55rem 0.75rem;
	}

	.pd-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.pd-sun {
		position: absolute;
		top: 0.6rem;
		right: 24%;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: sf-sun-pulse 3.6s ease-in-out infinite;
	}

	.pd-cloud {
		position: absolute;
		width: 4rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.2rem 0.32rem 0 -0.2rem #ffffff,
			-1rem 0.32rem 0 -0.3rem #ffffff;
		animation: sf-cloud-drift 11s ease-in-out infinite alternate;
	}

	.pd-cloud-1 {
		top: 1rem;
		left: 31%;
	}

	.pd-cloud-2 {
		top: 2.2rem;
		left: 54%;
		width: 2.9rem;
		height: 0.82rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.pd-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.pd-hill-1 {
		top: 2.5rem;
		left: -8%;
		width: 58%;
		height: 3.3rem;
		background: #b4dd8c;
	}

	.pd-hill-2 {
		top: 2.1rem;
		right: -10%;
		width: 62%;
		height: 3.7rem;
		background: #9fd175;
	}

	.pd-pond {
		position: absolute;
		left: 0;
		right: 0;
		top: 4.1rem;
		bottom: 0;
		background:
			repeating-linear-gradient(180deg, rgba(255, 255, 255, 0.2) 0 2px, transparent 2px 1.15rem),
			linear-gradient(180deg, #8fd0ea 0%, #5fb3d9 55%, #4a9fc9 100%);
	}

	.pd-lily {
		position: absolute;
		z-index: 4;
		width: 2.1rem;
		height: 0.78rem;
		border-radius: 50%;
		background: radial-gradient(circle at 45% 35%, #9bd47f, #5f9f52 75%);
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.28);
		animation: sf-bob 3.4s ease-in-out infinite;
	}

	.pd-lily::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.16rem;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		transform: translateX(-50%);
		background: radial-gradient(circle, #ffe08a 0 35%, #f4a3a3 40% 100%);
	}

	.pd-lily-1 {
		left: 0.45rem;
		top: 6rem;
	}

	.pd-lily-2 {
		right: 0.45rem;
		top: 7.1rem;
		animation-delay: -1.4s;
	}

	.pd-reed {
		position: absolute;
		top: 3.6rem;
		z-index: 1;
		width: 0.3rem;
		height: 3.2rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #8cc463, #5b8f33);
		transform-origin: 50% 100%;
		animation: sf-sway 3.2s ease-in-out infinite;
	}

	.pd-reed::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.3rem;
		width: 0.52rem;
		height: 1.15rem;
		border-radius: 999px;
		transform: translateX(-50%);
		background: #9b6b3c;
	}

	.pd-reed-1 {
		left: 0.7rem;
	}

	.pd-reed-2 {
		left: 2rem;
		height: 2.5rem;
		top: 4.3rem;
		animation-delay: -1s;
	}

	.pd-reed-3 {
		right: 1.4rem;
		top: 3.9rem;
		height: 2.8rem;
		animation-delay: -0.5s;
	}

	.pd-bunny {
		top: 0.85rem;
		left: 1rem;
		width: 4.2rem;
		height: 4.2rem;
	}

	.pd-dock {
		position: relative;
		z-index: 2;
		width: fit-content;
		max-width: calc(100% - 1.2rem);
		margin: 4.3rem auto 0;
		padding: 0.4rem 1rem 0.55rem;
		border-radius: 1rem 1rem 1.2rem 1.2rem;
		border: 2px solid #a86d34;
		background: repeating-linear-gradient(0deg, #d9a363 0 0.62rem, #bd8042 0.62rem 0.72rem);
		box-shadow:
			0 0.34rem 0 #8a5726,
			0 0.55rem 0.9rem rgba(40, 70, 90, 0.28);
	}

	.pd-tank {
		width: fit-content;
		border-radius: 1.15rem;
		padding: 0.25rem;
		transition:
			box-shadow 200ms ease,
			background 200ms ease;
	}

	.pd-tank :global(.sf-tank) {
		margin: 0 auto;
	}

	.pd-tank.glow {
		background: rgba(255, 247, 230, 0.55);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 1.4rem 0.35rem rgba(245, 166, 35, 0.6);
	}

	.pd-signs {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.6rem;
		max-width: 27rem;
		margin: 0.7rem auto 0;
	}

	.pd-sign {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-height: 3.6rem;
		padding: 0.45rem 0.6rem;
		border: 3px solid #a86d34;
		border-radius: 1rem;
		background: linear-gradient(180deg, #f6dfbc, #e5b87d 46%, #d09a58);
		box-shadow:
			0 0.26rem 0 #8a5726,
			0 0.4rem 0.6rem rgba(80, 45, 15, 0.22);
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		font-size: 1.12rem;
		line-height: 1.15;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			border-color 160ms ease,
			background 160ms ease;
	}

	.pd-sign:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.pd-sign:disabled {
		cursor: default;
	}

	.pd-sign-icon {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.8rem;
		height: 1.8rem;
		border-radius: 50%;
		background: #fff7ec;
		color: #2f6f95;
		font-size: 1rem;
		line-height: 1;
		box-shadow: inset 0 0 0 1px rgba(168, 109, 52, 0.35);
	}

	.pd-sign-sink .pd-sign-icon {
		color: #b4651a;
	}

	.pd-sign.good {
		z-index: 5;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff3cf, #ffd97a 55%, #f5b83d);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.3),
			0 0.4rem 0.7rem rgba(140, 90, 20, 0.25);
		animation: sf-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pd-sign.good .pd-sign-icon {
		background: #f5a623;
		color: #ffffff;
	}

	.pd-sign.wrong {
		z-index: 5;
		border-color: #e4574f;
		background: linear-gradient(180deg, #ffe1de, #f7b4ae 55%, #ec8f88);
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.25);
		animation: sf-wobble 420ms ease-in-out 1;
	}

	/* ── B — Poolside dial (pl-) ───────────────────────────────────────────── */
	.pl-stage {
		background: linear-gradient(180deg, #cfeaff 0%, #eef8ff 22%, #ffeccf 48%, #ffdfb8 100%);
		padding: 0.4rem 0.6rem 0.85rem;
	}

	.pl-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.pl-sun {
		position: absolute;
		top: 0.6rem;
		right: 22%;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: sf-sun-pulse 3.6s ease-in-out infinite;
	}

	.pl-awning {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 1.9rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 1.8rem, #fff7ec 1.8rem 3.6rem);
		border-bottom: 0.16rem solid rgba(140, 60, 30, 0.18);
		box-shadow: 0 0.25rem 0.5rem rgba(80, 40, 20, 0.14);
	}

	.pl-pool {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 5rem;
		border-top: 0.3rem solid #fff7ec;
		background:
			repeating-linear-gradient(180deg, rgba(255, 255, 255, 0.22) 0 2px, transparent 2px 1rem),
			linear-gradient(180deg, #7fd0ec, #3f9ecb);
	}

	.pl-floatie {
		position: absolute;
		z-index: 1;
		left: 4%;
		bottom: 0.7rem;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			transparent 0 34%,
			#e4574f 35% 62%,
			#fff7ec 63% 78%,
			#e4574f 79% 100%
		);
		box-shadow: 0 0.25rem 0.45rem rgba(30, 80, 110, 0.28);
		animation: sf-bob 3.2s ease-in-out infinite;
	}

	.pl-ball {
		position: absolute;
		z-index: 1;
		right: 4%;
		bottom: 1.2rem;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 50%;
		background: conic-gradient(#e4574f 0 25%, #fff7ec 0 50%, #5aa9e6 0 75%, #ffd166 0 100%);
		box-shadow:
			inset -0.3rem -0.3rem 0.5rem rgba(60, 40, 20, 0.16),
			0 0.25rem 0.45rem rgba(30, 80, 110, 0.26);
		animation: sf-bob 3.6s ease-in-out infinite reverse;
	}

	.pl-bunny {
		top: 0.85rem;
		left: 1.1rem;
		width: 4.2rem;
		height: 4.2rem;
	}

	.pl-bench {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 1rem;
		max-width: 35rem;
		margin: 4.4rem auto 0;
		padding: 0 0.5rem;
	}

	.pl-tank {
		display: grid;
		place-items: center;
		justify-self: center;
		width: fit-content;
		border-radius: 1.15rem;
		padding: 0.25rem;
		transition:
			box-shadow 200ms ease,
			background 200ms ease;
	}

	.pl-tank :global(.sf-tank) {
		margin: 0 auto;
	}

	.pl-tank.glow {
		background: rgba(255, 247, 230, 0.5);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 1.4rem 0.35rem rgba(245, 166, 35, 0.6);
	}

	.pl-dial-wrap {
		display: grid;
		place-items: center;
	}

	.pl-dial {
		position: relative;
		display: grid;
		grid-template-rows: 1fr 1fr;
		gap: 0.32rem;
		width: 11.2rem;
		height: 11.2rem;
		padding: 0.32rem;
		border-radius: 50%;
		border: 4px solid #c58a4d;
		background: #fff7e6;
		box-shadow:
			0 0.34rem 0 #9a6a3a,
			0 0.55rem 0.8rem rgba(80, 45, 15, 0.22);
	}

	.pl-half {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		min-height: 44px;
		padding: 0.2rem 0.5rem;
		border: none;
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		font-size: 1.05rem;
		line-height: 1.1;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			background 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease,
			color 160ms ease;
	}

	.pl-half-top {
		border-radius: 999px 999px 0.7rem 0.7rem;
	}

	.pl-half-bottom {
		border-radius: 0.7rem 0.7rem 999px 999px;
	}

	.pl-half-float {
		background: linear-gradient(180deg, #e8f6ff, #b9e0fb);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.75);
	}

	.pl-half-sink {
		background: linear-gradient(180deg, #a9d8ee, #5fa9d2);
		color: #173f58;
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.45);
	}

	.pl-half:hover:not(:disabled) {
		filter: brightness(1.04);
	}

	.pl-half:disabled {
		cursor: default;
	}

	.pl-half-icon {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.78);
		color: #2f6f95;
		font-size: 0.95rem;
		line-height: 1;
	}

	.pl-half-sink .pl-half-icon {
		color: #b4651a;
	}

	.pl-half.good {
		z-index: 5;
		background: linear-gradient(180deg, #fff3cf, #ffd166);
		color: #5a3a10;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.3);
		animation: sf-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pl-half.good .pl-half-icon {
		background: #f5a623;
		color: #ffffff;
	}

	.pl-half.wrong {
		z-index: 5;
		background: linear-gradient(180deg, #ffe1de, #f7b4ae);
		color: #6d2420;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.25);
		animation: sf-wobble 420ms ease-in-out 1;
	}

	.pl-pointer {
		position: absolute;
		left: 50%;
		bottom: 50%;
		z-index: 6;
		width: 0.34rem;
		height: 3.9rem;
		border-radius: 999px;
		background: #e4574f;
		box-shadow: 0 0 0 2px #fff7ec;
		transform-origin: 50% 100%;
		transform: translateX(-50%) rotate(var(--angle, 0deg));
		transition:
			transform 220ms ease,
			opacity 140ms ease;
		opacity: 0;
		pointer-events: none;
	}

	.pl-pointer::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.34rem;
		transform: translateX(-50%);
		border-left: 0.32rem solid transparent;
		border-right: 0.32rem solid transparent;
		border-bottom: 0.5rem solid #e4574f;
	}

	.pl-pointer.set {
		opacity: 1;
	}

	.pl-knob {
		position: absolute;
		left: 50%;
		top: 50%;
		z-index: 7;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		border: 3px solid #c58a4d;
		transform: translate(-50%, -50%);
		background: #fffdf7;
		color: #b4651a;
		font-weight: 800;
		font-size: 0.95rem;
		line-height: 1;
		box-shadow: 0 0.15rem 0.35rem rgba(80, 45, 15, 0.25);
		pointer-events: none;
	}

	/* ── C — Tap the tank (wt-) ────────────────────────────────────────────── */
	.wt-stage {
		background: linear-gradient(180deg, #fdf3dd 0%, #ffeccf 32%, #f7e2bd 70%, #e9cfa1 100%);
		padding: 0.4rem 0.6rem 0.85rem;
	}

	.wt-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.wt-window {
		position: absolute;
		top: 0.45rem;
		right: 1.1rem;
		width: 5rem;
		height: 2.1rem;
		border-radius: 0.5rem;
		border: 0.28rem solid #c58a4d;
		background: linear-gradient(180deg, #bfe3fb, #e3f3ff 70%, #cfecc0);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.55),
			0 0.2rem 0.4rem rgba(120, 80, 40, 0.16);
		overflow: hidden;
	}

	.wt-sun {
		position: absolute;
		top: 0.22rem;
		right: 0.45rem;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.7rem rgba(255, 210, 74, 0.65);
		animation: sf-sun-pulse 3.6s ease-in-out infinite;
	}

	.wt-cloud {
		position: absolute;
		top: 0.55rem;
		left: 0.45rem;
		width: 1.7rem;
		height: 0.5rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			0.6rem 0.16rem 0 -0.1rem #ffffff,
			-0.45rem 0.16rem 0 -0.14rem #ffffff;
		animation: sf-cloud-drift 9s ease-in-out infinite alternate;
	}

	.wt-shelf {
		position: absolute;
		top: 3.1rem;
		right: 0.9rem;
		width: 5.6rem;
		height: 0.42rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow:
			0 0.16rem 0 #8a5726,
			0 0.25rem 0.4rem rgba(80, 45, 15, 0.2);
	}

	.wt-jar {
		position: absolute;
		width: 1.05rem;
		border-radius: 0.2rem 0.2rem 0.35rem 0.35rem;
		border: 2px solid #8fb6c9;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.65) 0 22%, #8fd0ea 23% 100%);
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.4);
		transform-origin: 50% 100%;
		animation: sf-sway 3.6s ease-in-out infinite;
	}

	.wt-jar::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.24rem;
		width: 0.72rem;
		height: 0.22rem;
		border-radius: 0.15rem;
		transform: translateX(-50%);
		background: #c58a4d;
	}

	.wt-jar-1 {
		right: 4.8rem;
		top: 1.95rem;
		height: 1.15rem;
	}

	.wt-jar-2 {
		right: 3.55rem;
		top: 2.15rem;
		height: 0.95rem;
		animation-delay: -1.2s;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.65) 0 22%, #a9d888 23% 100%);
	}

	.wt-jar-3 {
		right: 2.35rem;
		top: 1.78rem;
		height: 1.32rem;
		animation-delay: -0.6s;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.65) 0 22%, #ffd166 23% 100%);
	}

	.wt-plant {
		position: absolute;
		left: 0.7rem;
		bottom: 1.2rem;
		width: 1.7rem;
		height: 3rem;
		z-index: 1;
	}

	.wt-plant::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.5rem;
		height: 1.05rem;
		border-radius: 0.2rem 0.2rem 0.55rem 0.55rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #d98a5f, #b6683f);
		box-shadow: 0 0.18rem 0.3rem rgba(80, 45, 15, 0.2);
	}

	.wt-plant i {
		position: absolute;
		left: 50%;
		bottom: 0.95rem;
		width: 0.62rem;
		height: 1.8rem;
		border-radius: 999px 999px 0.2rem 0.2rem;
		background: linear-gradient(180deg, #8cc463, #5b8f33);
		transform-origin: 50% 100%;
		animation: sf-sway 3.4s ease-in-out infinite;
	}

	.wt-plant i:nth-child(1) {
		transform: translateX(-50%) translateX(-0.42rem) rotate(-24deg);
	}

	.wt-plant i:nth-child(2) {
		transform: translateX(-50%);
		height: 2.1rem;
		animation-delay: -1.1s;
	}

	.wt-plant i:nth-child(3) {
		transform: translateX(-50%) translateX(0.42rem) rotate(24deg);
		animation-delay: -0.5s;
	}

	.wt-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.8rem;
		border-top: 0.18rem solid #c58a4d;
		background: linear-gradient(180deg, #e9cfa1, #d9b47d);
	}

	.wt-bunny {
		top: 0.8rem;
		left: 1rem;
		width: 4.1rem;
		height: 4.1rem;
	}

	.wt-lab {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: center;
		margin-top: 4.3rem;
	}

	.wt-tank-wrap {
		position: relative;
		width: 12rem;
	}

	.wt-tank-wrap :global(.sf-tank) {
		margin: 0 auto;
	}

	.wt-zone {
		position: absolute;
		left: 4px;
		right: 4px;
		z-index: 8;
		height: calc(50% - 5px);
		padding: 0;
		border: none;
		background: transparent;
		color: inherit;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.wt-zone-float {
		top: 4px;
		border-radius: 0.8rem 0.8rem 0.3rem 0.3rem;
	}

	.wt-zone-sink {
		bottom: 4px;
		border-radius: 0.3rem 0.3rem 0.8rem 0.8rem;
	}

	.wt-zone:hover:not(:disabled) {
		background: rgba(255, 255, 255, 0.18);
		box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.7);
	}

	.wt-zone:disabled {
		cursor: default;
	}

	.wt-zone-label {
		position: absolute;
		display: inline-flex;
		align-items: center;
		gap: 0.22rem;
		padding: 0.1rem 0.5rem;
		border-radius: 999px;
		background: #fffdf7;
		color: #2f5d7a;
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1.3;
		white-space: nowrap;
		box-shadow: 0 0.15rem 0.35rem rgba(40, 60, 80, 0.25);
		pointer-events: none;
		transition:
			background 160ms ease,
			color 160ms ease;
	}

	.wt-zone-icon {
		font-size: 0.72rem;
		line-height: 1;
	}

	.wt-zone-float .wt-zone-label {
		left: 0.4rem;
		bottom: 0.35rem;
	}

	.wt-zone-sink .wt-zone-label {
		right: 0.4rem;
		top: 0.35rem;
		color: #b4651a;
	}

	.wt-zone.good {
		background: rgba(245, 166, 35, 0.16);
		box-shadow:
			inset 0 0 0 0.24rem #f5a623,
			inset 0 0 1.1rem rgba(245, 166, 35, 0.45);
		animation: sf-zone-pop 460ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.wt-zone.good .wt-zone-label {
		background: #f5a623;
		color: #ffffff;
	}

	.wt-zone.wrong {
		background: rgba(228, 87, 79, 0.14);
		box-shadow:
			inset 0 0 0 0.24rem #e4574f,
			inset 0 0 0.9rem rgba(228, 87, 79, 0.35);
		animation: sf-wobble 420ms ease-in-out 1;
	}

	.wt-zone.wrong .wt-zone-label {
		background: #e4574f;
		color: #ffffff;
	}

	@keyframes sf-zone-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.03);
		}
		100% {
			transform: scale(1);
		}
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
		gap: 0.55rem;
		max-width: 24rem;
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
		background: #eef7ff;
		border: 1px solid #cfe3f3;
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

	.sf-tray-note {
		margin: 0.7rem 0 0;
		font-size: 0.78rem;
		color: var(--ink-soft);
		line-height: 1.5;
	}

	.sf-obj-chip {
		display: inline-block;
		padding: 0.02rem 0.4rem;
		border-radius: 999px;
		background: #e8f3fd;
		border: 1px solid #b9d9ee;
		color: #2f5d7a;
		font-size: 0.72rem;
		font-weight: 700;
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

		.sf-prompt {
			font-size: 1.32rem;
		}

		.sf-hint {
			font-size: 0.84rem;
		}

		.sf-helper {
			font-size: 0.84rem;
		}

		.sf-stage {
			border-radius: 1.15rem;
		}

		/* A — Pond dock */
		.pd-stage {
			padding: 0.3rem 0.45rem 0.65rem;
		}

		.pd-bunny {
			top: 0.7rem;
			left: 0.6rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.pd-sun {
			top: 0.6rem;
			right: 24%;
			width: 2.2rem;
			height: 2.2rem;
		}

		.pd-cloud-1 {
			top: 0.9rem;
			left: 32%;
			width: 3rem;
			height: 0.85rem;
		}

		.pd-cloud-2 {
			top: 1.9rem;
			left: 55%;
			width: 2.2rem;
			height: 0.68rem;
		}

		.pd-hill-1 {
			top: 2.2rem;
			height: 2.9rem;
		}

		.pd-hill-2 {
			top: 1.9rem;
			height: 3.2rem;
		}

		.pd-pond {
			top: 3.8rem;
		}

		.pd-reed {
			top: 3.4rem;
			height: 2.6rem;
		}

		.pd-reed-2 {
			top: 3.9rem;
			height: 2.1rem;
		}

		.pd-reed-3 {
			top: 3.6rem;
			height: 2.3rem;
		}

		.pd-lily-1 {
			top: 5.3rem;
			width: 1.7rem;
			height: 0.65rem;
		}

		.pd-lily-2 {
			top: 6.2rem;
			width: 1.7rem;
			height: 0.65rem;
		}

		.pd-dock {
			margin-top: 3.9rem;
			padding: 0.3rem 0.7rem 0.45rem;
		}

		.pd-signs {
			gap: 0.45rem;
			margin-top: 0.6rem;
		}

		.pd-sign {
			min-height: 3.4rem;
			padding: 0.4rem 0.35rem;
			gap: 0.3rem;
			font-size: 0.98rem;
			border-width: 2px;
			border-radius: 0.85rem;
		}

		.pd-sign-icon {
			width: 1.5rem;
			height: 1.5rem;
			font-size: 0.85rem;
		}

		/* B — Poolside dial */
		.pl-stage {
			padding: 0.3rem 0.45rem 0.7rem;
		}

		.pl-awning {
			height: 1.6rem;
			background: repeating-linear-gradient(90deg, #e4574f 0 1.4rem, #fff7ec 1.4rem 2.8rem);
		}

		.pl-bunny {
			top: 0.7rem;
			left: 0.7rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.pl-sun {
			top: 0.6rem;
			right: 22%;
			width: 2rem;
			height: 2rem;
		}

		.pl-bench {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.55rem;
			margin-top: 3.9rem;
			padding: 0;
		}

		.pl-dial {
			width: 9.8rem;
			height: 9.8rem;
			padding: 0.28rem;
			gap: 0.28rem;
		}

		.pl-half {
			font-size: 0.95rem;
			gap: 0.28rem;
		}

		.pl-half-icon {
			width: 1.45rem;
			height: 1.45rem;
			font-size: 0.82rem;
		}

		.pl-pointer {
			height: 3.3rem;
		}

		.pl-knob {
			width: 1.8rem;
			height: 1.8rem;
			font-size: 0.85rem;
		}

		.pl-floatie {
			width: 2.4rem;
			height: 2.4rem;
			left: 0.3rem;
		}

		.pl-ball {
			width: 1.9rem;
			height: 1.9rem;
			right: 0.3rem;
		}

		/* C — Tap the tank */
		.wt-stage {
			padding: 0.3rem 0.45rem 0.7rem;
		}

		.wt-bunny {
			top: 0.7rem;
			left: 0.6rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.wt-window {
			right: 0.7rem;
			width: 4.4rem;
			height: 1.9rem;
		}

		.wt-shelf {
			right: 0.6rem;
			width: 4.9rem;
		}

		.wt-jar-1 {
			right: 4.2rem;
		}

		.wt-jar-2 {
			right: 3.05rem;
		}

		.wt-jar-3 {
			right: 1.95rem;
		}

		.wt-lab {
			margin-top: 3.9rem;
		}

		.wt-zone-label {
			font-size: 0.66rem;
			padding: 0.08rem 0.4rem;
		}

		.sf-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.sf-done h2 {
			font-size: 1.35rem;
		}

		.cue-grid {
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
		.proto-shell :global(.sf-tank .sf-wave),
		.proto-shell :global(.sf-bubble),
		.proto-shell :global(.sf-object.dropping.floating),
		.pd-sun,
		.pd-cloud,
		.pd-reed,
		.pd-lily,
		.pd-bunny.hop,
		.pl-sun,
		.pl-floatie,
		.pl-ball,
		.pl-bunny.hop,
		.pl-pointer,
		.wt-sun,
		.wt-cloud,
		.wt-jar,
		.wt-plant i,
		.wt-bunny.hop,
		.pd-sign.good,
		.pd-sign.wrong,
		.pl-half.good,
		.pl-half.wrong,
		.wt-zone.good,
		.wt-zone.wrong,
		.sf-burst,
		.sf-spark,
		.sf-win-art,
		.sf-win-cue :global(svg) {
			animation: none !important;
		}

		.sf-burst {
			display: none !important;
		}

		.pd-sign.good,
		.pd-sign.wrong,
		.pl-half.good,
		.pl-half.wrong,
		.wt-zone.good,
		.wt-zone.wrong,
		.pd-bunny.hop,
		.pl-bunny.hop,
		.wt-bunny.hop {
			transform: none !important;
		}
	}
</style>
