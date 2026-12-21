<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Morning or evening redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared BatchSceneArt
	 * (the six existing morning-evening scenes), BunnyFace (face.happy), FruitArt
	 * (apple + watermelon win stickers) and Confetti:
	 *   A Sorting trays (st-) — sunny kitchen table, the routine card drops into a felt tray.
	 *   B Routine clock dial (ck-) — playroom wall clock, tap the 9 or 3 o'clock hour button.
	 *   C Day path (dp-) — sunny meadow signpost, send Bunny along the path to a stop.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_SCENES,
		DEMO_WIN_FRUITS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		sceneArtKey,
		type MorningEveningDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/morning-evening-prototype.js';
	import type { MorningEveningId, MorningEveningScene } from '#lib/morning-evening.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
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
	const TICKS = Array.from({ length: 12 }, (_, index) => index);

	function initialVariant(): PrototypeMechanicKey {
		try {
			const variant = page.url.searchParams.get('variant');
			return isPrototypeKey(variant) ? variant : 'A';
		} catch {
			return 'A';
		}
	}

	let iteration = $state<PrototypeMechanicKey>(initialVariant());
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/morning-evening', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let hydrated = $state(false);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<MorningEveningId | null>(null);
	let wrongValue = $state<MorningEveningId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const handDeg = $derived(correct ? (current.answer === 'morning' ? -90 : 90) : 0);
	const walk = $derived(correct ? (current.answer === 'morning' ? '-5rem' : '5rem') : '0rem');
	const lean = $derived(correct ? (current.answer === 'morning' ? '-0.75rem' : '0.75rem') : '0rem');
	const promptText = $derived(m.morneve_prompt());
	const hintText = $derived(m.morneve_hint());
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
	);

	function word(value: MorningEveningId): string {
		return value === 'morning' ? m.morneve_morning() : m.morneve_evening();
	}

	function optionScene(value: MorningEveningId): MorningEveningScene {
		return value === 'morning' ? 'sunrise' : 'sunset';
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

	function answer(value: MorningEveningId): void {
		if (!alive || done || feedback !== null) return;
		if (!current.options.includes(value)) return;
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

	onMount(() => {
		hydrated = true;
		if (typeof window === 'undefined') return;
		try {
			const variant = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(variant) && variant !== iteration) {
				iteration = variant;
				start();
			}
		} catch {
			// keep the server-rendered variant when the URL cannot be read
		}
	});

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
	function boardSummary(b: MorningEveningDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} / ${b.answer} / options ${b.options.join('/')} → #${b.answerIndex + 1}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		routine: done ? '—' : `${current.scene} → ${current.answer} (#${current.answerIndex + 1})`,
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Picked ${word(picked)} ✓`
				: wrongActive && picked !== null
					? `Picked ${word(picked)} · not ${word(current.answer)}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="me-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="me-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done me-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="me-win-art" aria-hidden="true">
			{#each DEMO_WIN_FRUITS as item (item.fruit)}
				<span class="me-win-cue"><FruitArt fruit={item.fruit} i={item.i} /></span>
			{/each}
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="me-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Morning or evening redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-hydrated={hydrated}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Morning or evening — mechanics</h1>
		<p>
			Learning goal: <strong>{m.morneve_desc()}</strong> Existing shape: a routine scene card (<code>
				BatchSceneArt game="morning-evening" scene=&#123;scene&#125;
			</code>) with a localized prompt <code>morneve_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>), localized option labels
			<code>morneve_morning</code>/<code>morneve_evening</code>
			(<strong class="proto-options">“{word('morning')} / {word('evening')}”</strong>), a hint
			<code>morneve_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>) and <code>correctTap</code>
			“{m.correctTap()}” / <code>tryAgain</code> “{m.tryAgain()}”.
			<code>MORNING_EVENING_LEVELS</code>
			sets the allowed
			<code>scenes</code>; <code>SCENE_ANSWER</code> maps each scene to morning or evening and
			<code>pickRounds</code> deals <code>MORNING_EVENING_ROUNDS</code> ({TOTAL_HONEY_PIPS}) rounds
			with shuffled <code>options</code>. This round prototypes three genuinely different mechanics
			over the same four demo boards mirroring the level ladder (levels 1, 4, 7, 10) and validated
			against
			<code>MORNING_EVENING_LEVELS</code>/<code>pickRounds</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Sorting trays</strong>
			— a sunny kitchen table with a window, clouds, shelf, lamp, mug, plant and the shared Bunny as helper;
			the routine card stands on an easel above two felt sorting trays: a warm sunrise tray (Morning)
			and a twilight moon tray (Evening). Tap the tray the routine belongs to: the card tucks toward it,
			a honey ring closes round the tray, 6 sparks fly and Bunny hops.
			<strong>B Routine clock dial</strong>
			— a sunny playroom wall with a big round wooden clock, 12 tick marks, a hanging mobile and Bunny;
			the routine shows in the clock's centre window and two round hour buttons sit at 9 o'clock (sunrise,
			Morning) and 3 o'clock (sunset, Evening). Tap the hour the routine belongs to: the clock hand swings
			to that hour, the window pops, the hour button gets a honey ring, 6 sparks fly and Bunny hops.
			<strong>C Day path</strong>
			— a sunny meadow with hills, clouds, butterflies, flowers, a winding path and Bunny; the routine
			hangs on a wooden signpost above a path that runs from a sunrise hill stop (Morning) on the left
			to a twilight moon stop (Evening) on the right. Tap the stop the routine belongs to: the sign leans
			that way, Bunny walks along the path, the stop gets a honey ring and 6 sparks fly. Every right answer
			gives localized <code>correctTap</code> “{m.correctTap()}” (<code> .feedback.good </code>), 6
			sparks, a 140 ms pip fill and a 1040 ms hold; the hold pip waits empty, then fills, and the
			board advances when the hold ends. Every wrong answer gives localized <code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock on the
			options (no fail state, misses counted). Each board shows 3 honey pips. The 4th-board win card
			shows <code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and Play
			again. Shared art only: <code>BatchSceneArt</code> (the six existing
			<code>batch.morning-evening.*</code> scenes), <code>BunnyFace</code> (<code>
				face.happy
			</code>),
			<code>FruitArt</code> (apple + watermelon) and <code>Confetti</code> — existing shared components
			and art keys, no new art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Morning or evening mechanics">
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
				<h2 class="proto-title">{m.morneve_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips me-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip me-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="me-prompt"><span class="me-ask">{promptText}</span></p>
				<p class="me-hint">{hintText}</p>
				<p class="me-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Sorting trays (st-) ──────────────────────────────── -->
				<div
					class="me-stage st-stage"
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
						<div class="st-room" aria-hidden="true">
							<span class="st-window">
								<span class="st-cloud"></span>
								<span class="st-sun"></span>
							</span>
							<span class="st-shelf"><i></i><i></i><i></i></span>
							<span class="st-lamp"><i class="st-lamp-cord"></i><i class="st-lamp-shade"></i></span>
							<span class="st-steam"><i></i><i></i><i></i></span>
						</div>
						<div class="st-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="st-table" aria-hidden="true">
							<span class="st-mug"></span>
							<span class="st-plant"><i></i><i></i><i></i></span>
						</div>
						<div class="st-card" class:good={correct} aria-hidden="true">
							<span class="st-card-art">
								<BatchSceneArt game="morning-evening" scene={current.scene} />
							</span>
							<span class="st-card-pin"></span>
						</div>
						<div class="st-trays" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								{@const bad = wrongActive && option === picked}
								<button
									type="button"
									class="st-tray"
									class:good={chosen}
									class:wrong={bad}
									data-option={option}
									data-index={index}
									data-side={option}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="st-tray-art" aria-hidden="true">
										<BatchSceneArt game="morning-evening" scene={optionScene(option)} />
									</span>
									<span class="st-label">{word(option)}</span>
									{#if chosen}{@render sparks('st-burst')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Routine clock dial (ck-) ─────────────────────────── -->
				<div
					class="me-stage ck-stage"
					data-mechanic="B"
					data-variant="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-hand={handDeg}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ck-wall" aria-hidden="true">
							<span class="ck-wallpaper"></span>
							<span class="ck-sun"></span>
							<span class="ck-mobile">
								<i class="ck-mobile-string"></i>
								<i class="ck-mobile-star"></i>
								<i class="ck-mobile-moon"></i>
							</span>
							<span class="ck-shelf"><i></i><i></i><i></i></span>
						</div>
						<div class="ck-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="ck-clock-wrap" role="group" aria-label={promptText}>
							<div
								class="ck-clock"
								class:good={correct}
								class:wrong={wrongActive}
								style={`--hand:${handDeg}deg`}
							>
								<span class="ck-rim" aria-hidden="true"></span>
								{#each TICKS as tick (tick)}
									<span
										class="ck-tick"
										class:major={tick % 3 === 0}
										style={`--tick:${tick * 30}deg`}
										aria-hidden="true"
									></span>
								{/each}
								<span class="ck-hand" aria-hidden="true"><i class="ck-hand-hub"></i></span>
								<div class="ck-window" class:good={correct} aria-hidden="true">
									<BatchSceneArt game="morning-evening" scene={current.scene} />
								</div>
							</div>
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								{@const bad = wrongActive && option === picked}
								<button
									type="button"
									class="ck-hour ck-{option === 'morning' ? 'am' : 'pm'}"
									class:good={chosen}
									class:wrong={bad}
									data-option={option}
									data-index={index}
									data-side={option === 'morning' ? 'am' : 'pm'}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="ck-hour-art" aria-hidden="true">
										<BatchSceneArt game="morning-evening" scene={optionScene(option)} />
									</span>
									<span class="ck-label">{word(option)}</span>
									{#if chosen}{@render sparks('ck-burst')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Day path (dp-) ───────────────────────────────────── -->
				<div
					class="me-stage dp-stage"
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
						<div class="dp-scene" aria-hidden="true">
							<span class="dp-sun"></span>
							<span class="dp-cloud dp-cloud-1"></span>
							<span class="dp-cloud dp-cloud-2"></span>
							<span class="dp-hill dp-hill-1"></span>
							<span class="dp-hill dp-hill-2"></span>
							<span class="dp-butterfly dp-butterfly-1"></span>
							<span class="dp-butterfly dp-butterfly-2"></span>
							<span class="dp-flower dp-flower-1"></span>
							<span class="dp-flower dp-flower-2"></span>
						</div>
						<div class="dp-sign" class:good={correct} style={`--lean:${lean}`} aria-hidden="true">
							<span class="dp-sign-post"></span>
							<span class="dp-sign-board">
								<span class="dp-card-art">
									<BatchSceneArt game="morning-evening" scene={current.scene} />
								</span>
							</span>
						</div>
						<div class="dp-walk" aria-hidden="true">
							<span class="dp-trail"></span>
							<div class="dp-bunny" class:hop={correct} style={`--walk:${walk}`}>
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
						<div class="dp-stops" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								{@const bad = wrongActive && option === picked}
								<button
									type="button"
									class="dp-stop dp-{option === 'morning' ? 'am' : 'pm'}"
									class:good={chosen}
									class:wrong={bad}
									data-option={option}
									data-index={index}
									data-side={option === 'morning' ? 'am' : 'pm'}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="dp-stop-art" aria-hidden="true">
										<BatchSceneArt game="morning-evening" scene={optionScene(option)} />
									</span>
									<span class="dp-label">{word(option)}</span>
									{#if chosen}{@render sparks('dp-burst')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback me-feedback"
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
					<dt>Routine</dt>
					<dd data-state="routine">{statePanel.routine}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Morning or evening">
		<h2>
			Shared art reused
			<small>
				The six existing <code>batch.morning-evening.*</code> scenes through
				<code>BatchSceneArt</code>, the shared <code>BunnyFace</code> (<code>face.happy</code>) as
				helper, and realistic
				<code>FruitArt</code> apple + watermelon on the win card — no new art keys or messages in this
				mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SCENES as scene, index (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art cue-art-scene">
						<BatchSceneArt game="morning-evening" {scene} />
					</span>
					<figcaption>
						<code>{sceneArtKey(scene)}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-face="happy">
				<span class="cue-art cue-art-face"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			{#each DEMO_WIN_FRUITS as item, index (item.fruit)}
				<figure class="cue-item" data-fruit={item.fruit}>
					<span class="cue-art"><FruitArt fruit={item.fruit} i={index} /></span>
					<figcaption>
						<code>fruit.{item.fruit}</code><small class="cue-shared">shared</small>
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
	.proto-banner .proto-options,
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
		min-height: 2.9rem;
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
		letter-spacing: 0.05em;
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

	.me-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.me-pips .me-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.me-pips .me-pip.full {
		transform: scale(1.12);
	}

	.me-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.55rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.me-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.me-helper {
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

	.me-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.me-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared stage + options ────────────────────────────────────────────── */
	.me-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.me-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.st-tray,
	.ck-hour,
	.dp-stop {
		position: relative;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.st-tray:disabled,
	.ck-hour:disabled,
	.dp-stop:disabled {
		cursor: default;
	}

	.st-stage .st-tray.good,
	.ck-stage .ck-hour.good,
	.dp-stage .dp-stop.good {
		z-index: 6;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
	}

	.st-stage .st-tray.wrong,
	.ck-stage .ck-hour.wrong,
	.dp-stage .dp-stop.wrong {
		z-index: 6;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
	}

	.st-tray.good {
		animation: st-tray-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.st-tray.wrong {
		animation: st-tray-wobble 420ms ease-in-out 1;
	}

	.ck-hour.good {
		animation: ck-hour-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ck-hour.wrong {
		animation: ck-hour-wobble 420ms ease-in-out 1;
	}

	.dp-stop.good {
		animation: dp-stop-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.dp-stop.wrong {
		animation: dp-stop-wobble 420ms ease-in-out 1;
	}

	@keyframes st-tray-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.42rem) scale(1.04) rotate(-1deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.02);
		}
	}

	@keyframes ck-hour-hop {
		0% {
			transform: translateY(-50%) scale(1);
		}
		38% {
			transform: translateY(calc(-50% - 0.42rem)) scale(1.06);
		}
		68% {
			transform: translateY(-50%) scale(1.02);
		}
		100% {
			transform: translateY(calc(-50% - 0.12rem)) scale(1.03);
		}
	}

	@keyframes dp-stop-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.42rem) scale(1.05);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.02);
		}
	}

	@keyframes st-tray-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.28rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.22rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.16rem) rotate(1.5deg);
		}
	}

	@keyframes ck-hour-wobble {
		0%,
		100% {
			transform: translateY(-50%) translateX(0) rotate(0);
		}
		20% {
			transform: translateY(-50%) translateX(-0.26rem) rotate(-5deg);
		}
		40% {
			transform: translateY(-50%) translateX(0.24rem) rotate(4deg);
		}
		60% {
			transform: translateY(-50%) translateX(-0.2rem) rotate(-3deg);
		}
		80% {
			transform: translateY(-50%) translateX(0.14rem) rotate(2deg);
		}
	}

	@keyframes dp-stop-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.28rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.22rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.16rem) rotate(1.5deg);
		}
	}

	.me-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.me-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: me-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.me-spark:nth-child(2n) {
		background: #ffd166;
	}

	.me-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes me-spark-fly {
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

	.me-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.st-bunny,
	.ck-bunny,
	.dp-bunny {
		position: absolute;
		z-index: 3;
	}

	.st-bunny :global(svg),
	.ck-bunny :global(svg),
	.dp-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.st-bunny.hop,
	.ck-bunny.hop {
		animation: me-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.dp-bunny.hop {
		animation: dp-bunny-walk 760ms cubic-bezier(0.3, 1.3, 0.5, 1) both;
	}

	@keyframes me-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.7rem) rotate(-4deg);
		}
		65% {
			transform: translateY(0) rotate(3deg);
		}
		82% {
			transform: translateY(-0.3rem) rotate(-1deg);
		}
	}

	@keyframes dp-bunny-walk {
		0% {
			transform: translate(0, 0) rotate(0deg);
		}
		35% {
			transform: translate(calc(var(--walk, 0rem) * 0.45), -0.85rem) rotate(-5deg);
		}
		72% {
			transform: translate(calc(var(--walk, 0rem) * 0.9), -0.1rem) rotate(3deg);
		}
		100% {
			transform: translate(var(--walk, 0rem), -0.2rem) rotate(0deg);
		}
	}

	/* ── Shared ambient keyframes ──────────────────────────────────────────── */
	@keyframes me-sun-pulse {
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

	@keyframes me-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.8rem);
		}
	}

	@keyframes me-butterfly-flutter {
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

	@keyframes me-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.35rem) scaleX(0.8);
		}
		40% {
			opacity: 0.9;
		}
		100% {
			opacity: 0;
			transform: translateY(-0.9rem) scaleX(1.15);
		}
	}

	@keyframes me-mobile-sway {
		0%,
		100% {
			transform: rotate(-5deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes me-flower-sway {
		0%,
		100% {
			transform: rotate(-8deg);
		}
		50% {
			transform: rotate(8deg);
		}
	}

	/* ── A — Sorting trays (st-) ──────────────────────────────────────────── */
	.st-stage {
		background: linear-gradient(180deg, #ffe9c8 0%, #fff4df 38%, #d9a363 38%, #b97c42 100%);
		padding: 0.45rem 0.6rem 0.8rem;
	}

	.st-room {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.st-window {
		position: absolute;
		top: 0.8rem;
		right: 1.1rem;
		width: 5.4rem;
		height: 4.2rem;
		border-radius: 0.7rem;
		border: 0.32rem solid #c58a4d;
		background: linear-gradient(180deg, #a9dcfb 0%, #dff1ff 70%, #c9e8b4 70%);
		overflow: hidden;
		box-shadow: inset 0 0 0 0.14rem rgba(255, 255, 255, 0.55);
	}

	.st-window::before,
	.st-window::after {
		content: '';
		position: absolute;
		background: #c58a4d;
		z-index: 2;
	}

	.st-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.2rem;
		transform: translateX(-50%);
	}

	.st-window::after {
		top: 50%;
		left: 0;
		right: 0;
		height: 0.2rem;
		transform: translateY(-50%);
	}

	.st-sun {
		position: absolute;
		top: 0.35rem;
		left: 0.55rem;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.9rem rgba(255, 210, 74, 0.65);
		animation: me-sun-pulse 3.6s ease-in-out infinite;
	}

	.st-cloud {
		position: absolute;
		top: 0.65rem;
		right: 0.3rem;
		width: 1.8rem;
		height: 0.55rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			0.5rem 0.16rem 0 -0.1rem #ffffff,
			-0.45rem 0.16rem 0 -0.12rem #ffffff;
		animation: me-cloud-drift 9s ease-in-out infinite alternate;
	}

	.st-shelf {
		position: absolute;
		top: 1.55rem;
		left: 1.1rem;
		display: flex;
		align-items: flex-end;
		gap: 0.22rem;
		width: 4.4rem;
		height: 2.1rem;
		padding: 0 0.35rem 0.28rem;
		border-bottom: 0.3rem solid #b97c42;
		box-sizing: content-box;
	}

	.st-shelf i {
		display: block;
		width: 0.85rem;
		border-radius: 0.18rem 0.18rem 0.08rem 0.08rem;
		background: #e4574f;
		height: 1.35rem;
	}

	.st-shelf i:nth-child(2) {
		background: #5aa9e6;
		height: 1.7rem;
	}

	.st-shelf i:nth-child(3) {
		background: #f5a623;
		height: 1.15rem;
	}

	.st-lamp {
		position: absolute;
		top: 0;
		left: 46%;
		width: 2.4rem;
		height: 2.6rem;
	}

	.st-lamp-cord {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.14rem;
		height: 1.05rem;
		background: #8f5a1e;
		transform: translateX(-50%);
	}

	.st-lamp-shade {
		position: absolute;
		left: 50%;
		top: 1rem;
		width: 2.4rem;
		height: 1.25rem;
		background: linear-gradient(180deg, #ffd166, #f5a623);
		border-radius: 1rem 1rem 0.3rem 0.3rem;
		transform: translateX(-50%);
		clip-path: polygon(22% 0, 78% 0, 100% 100%, 0 100%);
	}

	.st-bunny {
		top: 1.2rem;
		right: 7.2rem;
		width: 3.9rem;
		height: 3.9rem;
	}

	.st-table {
		position: absolute;
		left: 0;
		right: 0;
		top: 58%;
		bottom: 0;
		z-index: 1;
		pointer-events: none;
	}

	.st-mug {
		position: absolute;
		left: 1.1rem;
		top: -1.6rem;
		width: 1.9rem;
		height: 2rem;
		border-radius: 0.3rem 0.3rem 0.5rem 0.5rem;
		background: linear-gradient(180deg, #fffdf7, #f3e3c8);
		border: 0.18rem solid #c58a4d;
	}

	.st-mug::after {
		content: '';
		position: absolute;
		right: -0.68rem;
		top: 0.35rem;
		width: 0.72rem;
		height: 0.9rem;
		border: 0.18rem solid #c58a4d;
		border-left: none;
		border-radius: 0 999px 999px 0;
	}

	.st-steam {
		position: absolute;
		left: 1.85rem;
		top: 1.9rem;
		width: 1.1rem;
		height: 1.5rem;
		z-index: 2;
		pointer-events: none;
	}

	.st-steam i {
		position: absolute;
		bottom: 0;
		width: 0.16rem;
		height: 0.8rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.85);
		animation: me-steam-rise 2.6s ease-in-out infinite;
	}

	.st-steam i:nth-child(1) {
		left: 0.05rem;
	}

	.st-steam i:nth-child(2) {
		left: 0.45rem;
		animation-delay: -0.8s;
		height: 1rem;
	}

	.st-steam i:nth-child(3) {
		left: 0.82rem;
		animation-delay: -1.5s;
	}

	.st-plant {
		position: absolute;
		right: 1.2rem;
		top: -2rem;
		width: 2.2rem;
		height: 2.4rem;
	}

	.st-plant::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.45rem;
		height: 1.1rem;
		border-radius: 0.25rem 0.25rem 0.6rem 0.6rem;
		background: linear-gradient(180deg, #e4574f, #b93a34);
		transform: translateX(-50%);
	}

	.st-plant i {
		position: absolute;
		left: 50%;
		bottom: 1rem;
		width: 0.9rem;
		height: 1.3rem;
		border-radius: 999px 0 999px 0;
		background: #5da85f;
		transform-origin: 0 100%;
	}

	.st-plant i:nth-child(1) {
		transform: translateX(-95%) rotate(-18deg);
	}

	.st-plant i:nth-child(2) {
		background: #6bb86c;
		transform: translateX(-10%) rotate(-70deg);
	}

	.st-plant i:nth-child(3) {
		transform: translateX(-105%) rotate(14deg);
		background: #6bb86c;
	}

	.st-card {
		position: relative;
		z-index: 3;
		display: grid;
		place-items: center;
		width: fit-content;
		margin: 2.5rem auto 0.55rem;
		padding: 0.3rem;
		border-radius: 1.1rem;
		background: #fffdf7;
		border: 2px solid #e6d3b4;
		box-shadow:
			0 0.32rem 0 #c9a36e,
			0 0.55rem 0.8rem rgba(80, 45, 15, 0.22);
		transition:
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.st-card.good {
		animation: st-card-tuck 780ms cubic-bezier(0.3, 1.2, 0.5, 1) both;
	}

	@keyframes st-card-tuck {
		0% {
			transform: translateY(0) scale(1) rotate(0);
		}
		45% {
			transform: translateY(1.1rem) scale(0.93) rotate(-3deg);
		}
		75% {
			transform: translateY(0.7rem) scale(0.96) rotate(2deg);
		}
		100% {
			transform: translateY(0.85rem) scale(0.94) rotate(0);
		}
	}

	.st-card-art {
		display: block;
		width: 4.6rem;
		height: 4.6rem;
		overflow: hidden;
		border-radius: 0.8rem;
	}

	.st-card-art :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
		display: block;
	}

	.st-card-pin {
		position: absolute;
		top: -0.34rem;
		left: 50%;
		width: 0.68rem;
		height: 0.68rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffe08a, #f5a623);
		border: 2px solid #fffdf7;
		transform: translateX(-50%);
		box-shadow: 0 0.1rem 0.2rem rgba(80, 45, 15, 0.28);
	}

	.st-trays {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem;
		max-width: 30rem;
		margin: 0.4rem auto 0;
		align-items: stretch;
	}

	.st-tray {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.1rem;
		min-height: 5.1rem;
		min-width: 0;
		padding: 0.35rem 0.55rem 0.45rem;
		border-radius: 1.2rem;
		border: 2px dashed #c58a4d;
		background:
			radial-gradient(circle at 50% 0%, rgba(255, 255, 255, 0.55), transparent 62%),
			linear-gradient(180deg, #fff6e2, #f5e0bd);
		box-shadow:
			inset 0 0.16rem 0.3rem rgba(140, 90, 30, 0.16),
			0 0.28rem 0 rgba(140, 90, 30, 0.22);
	}

	.st-tray[data-side='evening'] {
		border-color: #7f7bb8;
		background:
			radial-gradient(circle at 50% 0%, rgba(255, 255, 255, 0.4), transparent 62%),
			linear-gradient(180deg, #eef0fb, #d6d8f0);
		box-shadow:
			inset 0 0.16rem 0.3rem rgba(70, 70, 130, 0.18),
			0 0.28rem 0 rgba(70, 70, 130, 0.24);
	}

	.st-tray-art {
		display: block;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		overflow: hidden;
		border: 2px solid #fffdf7;
		box-shadow: 0 0.12rem 0.28rem rgba(80, 45, 15, 0.22);
	}

	.st-tray-art :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
		display: block;
	}

	.st-label {
		font-size: 1.12rem;
		font-weight: 800;
		line-height: 1.15;
		color: var(--ink);
		text-align: center;
	}

	/* ── B — Routine clock dial (ck-) ─────────────────────────────────────── */
	.ck-stage {
		background:
			radial-gradient(circle at 18% 12%, #fff6e0 0, transparent 34%),
			linear-gradient(180deg, #cfe8fb 0%, #eaf4ff 46%, #ffe9cc 100%);
		padding: 0.4rem 0.55rem 0.75rem;
	}

	.ck-wall {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.ck-wallpaper {
		position: absolute;
		inset: 0 0 38% 0;
		opacity: 0.45;
		background-image: radial-gradient(circle, #ffffff 0 0.16rem, transparent 0.18rem);
		background-size: 1.5rem 1.5rem;
	}

	.ck-sun {
		position: absolute;
		top: 0.7rem;
		right: 1.1rem;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.2rem rgba(255, 210, 74, 0.65);
		animation: me-sun-pulse 3.6s ease-in-out infinite;
	}

	.ck-mobile {
		position: absolute;
		top: 0;
		left: 34%;
		width: 4.2rem;
		height: 3.1rem;
		transform-origin: 50% 0;
		animation: me-mobile-sway 4.2s ease-in-out infinite;
	}

	.ck-mobile-string {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 1.25rem;
		background: #b98a5a;
		transform: translateX(-50%);
	}

	.ck-mobile-string::before,
	.ck-mobile-string::after {
		content: '';
		position: absolute;
		top: 0.8rem;
		width: 0.12rem;
		height: 1.2rem;
		background: #b98a5a;
		transform-origin: 50% 0;
	}

	.ck-mobile-string::before {
		left: 0;
		transform: rotate(38deg);
	}

	.ck-mobile-string::after {
		left: 0;
		transform: rotate(-38deg);
	}

	.ck-mobile-star,
	.ck-mobile-moon {
		position: absolute;
		top: 1.7rem;
		width: 0.75rem;
		height: 0.75rem;
		border-radius: 50%;
		background: #f5a623;
	}

	.ck-mobile-star {
		left: 0.15rem;
	}

	.ck-mobile-moon {
		right: 0.15rem;
		background: #9b7ed9;
		box-shadow: inset -0.2rem 0.05rem 0 #fff3dd;
	}

	.ck-shelf {
		position: absolute;
		top: 1.35rem;
		left: 1.1rem;
		display: flex;
		align-items: flex-end;
		gap: 0.2rem;
		width: 3.1rem;
		height: 1.6rem;
		padding: 0 0.3rem 0.24rem;
		border-bottom: 0.28rem solid #b97c42;
		box-sizing: content-box;
	}

	.ck-shelf i {
		display: block;
		width: 0.7rem;
		height: 1.2rem;
		border-radius: 0.15rem 0.15rem 0.05rem 0.05rem;
		background: #5da85f;
	}

	.ck-shelf i:nth-child(2) {
		background: #f5a623;
		height: 1.45rem;
	}

	.ck-shelf i:nth-child(3) {
		background: #9b7ed9;
		height: 1rem;
	}

	.ck-bunny {
		top: 0.6rem;
		left: 0.9rem;
		width: 3.6rem;
		height: 3.6rem;
	}

	.ck-clock-wrap {
		position: relative;
		z-index: 3;
		width: 100%;
		max-width: 25rem;
		margin: 3.1rem auto 0.35rem;
		padding: 0 2.45rem;
	}

	.ck-clock {
		position: relative;
		width: 100%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 38%, #fffdf7 0 58%, #f7e6c8 100%);
		border: 0.5rem solid #c58a4d;
		box-shadow:
			0 0.4rem 0 #8f5b28,
			0 0.7rem 1rem rgba(80, 45, 15, 0.25);
		--hand: 0deg;
	}

	.ck-clock.good {
		animation: ck-clock-glow 780ms ease both;
	}

	.ck-clock.wrong {
		animation: ck-clock-wobble 420ms ease-in-out 1;
	}

	@keyframes ck-clock-glow {
		0%,
		100% {
			box-shadow:
				0 0.4rem 0 #8f5b28,
				0 0.7rem 1rem rgba(80, 45, 15, 0.25);
		}
		45% {
			box-shadow:
				0 0.4rem 0 #8f5b28,
				0 0 0 0.3rem rgba(245, 166, 35, 0.45),
				0 0.7rem 1.2rem rgba(245, 166, 35, 0.4);
		}
	}

	@keyframes ck-clock-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.24rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.22rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.18rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.12rem) rotate(1.5deg);
		}
	}

	.ck-rim {
		position: absolute;
		inset: 0.35rem;
		border-radius: 50%;
		border: 2px dashed #ecd9bd;
		pointer-events: none;
	}

	.ck-tick {
		position: absolute;
		inset: 0.55rem;
		border-radius: 50%;
		pointer-events: none;
		transform: rotate(var(--tick));
	}

	.ck-tick::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.22rem;
		width: 0.12rem;
		height: 0.42rem;
		border-radius: 999px;
		background: #d8b98f;
		transform: translateX(-50%);
	}

	.ck-tick.major::before {
		height: 0.62rem;
		width: 0.18rem;
		background: #b07a3a;
	}

	.ck-hand {
		position: absolute;
		left: 50%;
		bottom: 50%;
		width: 0.34rem;
		height: 39%;
		margin-left: -0.17rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #f5a623, #d98a1f);
		transform-origin: 50% 100%;
		transform: rotate(var(--hand));
		transition: transform 420ms cubic-bezier(0.3, 1.3, 0.5, 1);
		z-index: 1;
		pointer-events: none;
	}

	.ck-hand-hub {
		position: absolute;
		left: 50%;
		bottom: -0.42rem;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #ffe08a, #f5a623 62%, #c4841a);
		border: 2px solid #fffdf7;
		transform: translateX(-50%);
		box-shadow: 0 0.12rem 0.25rem rgba(80, 45, 15, 0.25);
	}

	.ck-window {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 41%;
		aspect-ratio: 1;
		border-radius: 1.1rem;
		border: 0.24rem solid #e6d3b4;
		background: #fffdf7;
		overflow: hidden;
		z-index: 2;
		box-shadow: inset 0 0.16rem 0.35rem rgba(120, 80, 35, 0.16);
		transition:
			transform 180ms ease,
			box-shadow 180ms ease;
		/* keep the window centred over the hand hub while the hand pivots behind it */
		transform: translate(-50%, -50%) translateY(0);
	}

	.ck-window.good {
		box-shadow:
			inset 0 0.16rem 0.35rem rgba(120, 80, 35, 0.16),
			0 0 0 0.22rem rgba(245, 166, 35, 0.55);
		animation: ck-window-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes ck-window-pop {
		0% {
			transform: translate(-50%, -50%) scale(1);
		}
		40% {
			transform: translate(-50%, -50%) scale(1.08) rotate(-1.5deg);
		}
		70% {
			transform: translate(-50%, -50%) scale(1.02) rotate(1deg);
		}
		100% {
			transform: translate(-50%, -50%) scale(1.04);
		}
	}

	.ck-window :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
		display: block;
	}

	.ck-hour {
		position: absolute;
		top: 50%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.05rem;
		width: 4.9rem;
		height: 4.9rem;
		padding: 0.2rem;
		border-radius: 50%;
		border: 3px solid #e6d3b4;
		background: #fffdf7;
		box-shadow:
			0 0.28rem 0 rgba(140, 90, 30, 0.22),
			0 0.45rem 0.7rem rgba(80, 45, 15, 0.18);
		transform: translateY(-50%);
	}

	.ck-hour.ck-am {
		left: 0;
	}

	.ck-hour.ck-pm {
		right: 0;
		border-color: #b9b6de;
		background: #f6f5ff;
		box-shadow:
			0 0.28rem 0 rgba(80, 80, 140, 0.26),
			0 0.45rem 0.7rem rgba(60, 60, 120, 0.18);
	}

	.ck-hour-art {
		display: block;
		width: 2.15rem;
		height: 2.15rem;
		border-radius: 50%;
		overflow: hidden;
		border: 2px solid #fffdf7;
		box-shadow: 0 0.1rem 0.22rem rgba(80, 45, 15, 0.22);
	}

	.ck-hour-art :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
		display: block;
	}

	.ck-label {
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1.1;
		text-align: center;
		color: var(--ink);
	}

	/* ── C — Day path (dp-) ───────────────────────────────────────────────── */
	.dp-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 22%,
			#d8eec6 48%,
			#a9d888 70%,
			#8fc46e 100%
		);
		padding: 0.45rem 0.6rem 0.8rem;
	}

	.dp-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.dp-sun {
		position: absolute;
		top: 0.7rem;
		right: 1.3rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.65);
		animation: me-sun-pulse 3.6s ease-in-out infinite;
	}

	.dp-cloud {
		position: absolute;
		width: 3.5rem;
		height: 0.95rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1rem 0.3rem 0 -0.18rem #ffffff,
			-0.9rem 0.3rem 0 -0.24rem #ffffff;
		animation: me-cloud-drift 11s ease-in-out infinite alternate;
	}

	.dp-cloud-1 {
		top: 1.7rem;
		left: 24%;
	}

	.dp-cloud-2 {
		top: 3rem;
		left: 56%;
		width: 2.5rem;
		height: 0.72rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.dp-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.dp-hill-1 {
		top: 4.7rem;
		left: -8%;
		width: 60%;
		height: 3.9rem;
		background: #b4dd8c;
	}

	.dp-hill-2 {
		top: 4.3rem;
		right: -10%;
		width: 64%;
		height: 4.3rem;
		background: #9fd175;
	}

	.dp-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: me-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.dp-butterfly::before,
	.dp-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.dp-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.dp-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.dp-butterfly-1 {
		top: 1.9rem;
		left: 32%;
	}

	.dp-butterfly-2 {
		top: 3.1rem;
		left: 58%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.dp-flower {
		position: absolute;
		z-index: 2;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.44rem 0 0 -0.13rem #ffffff,
			-0.44rem 0 0 -0.13rem #ffffff,
			0 0.44rem 0 -0.13rem #ffffff,
			0 -0.44rem 0 -0.13rem #ffffff,
			0 0 0.28rem rgba(255, 255, 255, 0.6);
		animation: me-flower-sway 3.4s ease-in-out infinite;
	}

	.dp-flower-1 {
		left: 0.7rem;
		bottom: 0.55rem;
	}

	.dp-flower-2 {
		right: 0.75rem;
		bottom: 0.6rem;
		animation-delay: -1.4s;
	}

	.dp-sign {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: fit-content;
		margin: 0.1rem auto 0;
		--lean: 0rem;
	}

	.dp-sign.good {
		animation: dp-sign-lean 780ms cubic-bezier(0.3, 1.3, 0.5, 1) both;
	}

	@keyframes dp-sign-lean {
		0% {
			transform: translateX(0) rotate(0);
		}
		45% {
			transform: translateX(var(--lean)) rotate(-3deg);
		}
		72% {
			transform: translateX(calc(var(--lean) * 0.85)) rotate(2.5deg);
		}
		100% {
			transform: translateX(var(--lean)) rotate(0);
		}
	}

	.dp-sign-board {
		position: relative;
		display: grid;
		place-items: center;
		padding: 0.28rem;
		border-radius: 0.95rem;
		background: linear-gradient(180deg, #f6dfbc, #d9a363);
		border: 2px solid #a86d34;
		box-shadow:
			0 0.28rem 0 #8f5b28,
			0 0.45rem 0.7rem rgba(80, 45, 15, 0.22);
	}

	.dp-sign-board::before,
	.dp-sign-board::after {
		content: '';
		position: absolute;
		top: 50%;
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: #8f5b28;
		transform: translateY(-50%);
	}

	.dp-sign-board::before {
		left: 0.3rem;
	}

	.dp-sign-board::after {
		right: 0.3rem;
	}

	.dp-card-art {
		display: block;
		width: 4.1rem;
		height: 4.1rem;
		border-radius: 0.65rem;
		overflow: hidden;
		border: 2px solid #fffdf7;
	}

	.dp-card-art :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
		display: block;
	}

	.dp-sign-post {
		width: 0.5rem;
		height: 1.15rem;
		background: linear-gradient(90deg, #cf9552, #a86d34);
		border-radius: 0 0 0.2rem 0.2rem;
		box-shadow: 0 0.12rem 0.22rem rgba(80, 45, 15, 0.2);
	}

	.dp-walk {
		position: relative;
		z-index: 3;
		height: 4.2rem;
		margin-top: 0.1rem;
	}

	.dp-trail {
		position: absolute;
		left: 1.3rem;
		right: 1.3rem;
		bottom: 0.35rem;
		height: 1.4rem;
		border-radius: 999px;
		background:
			repeating-linear-gradient(
					90deg,
					transparent 0 0.62rem,
					rgba(255, 253, 247, 0.8) 0.62rem 1.05rem
				)
				center / 100% 0.16rem no-repeat,
			linear-gradient(180deg, #f0d3a5, #d7ab72);
		box-shadow:
			inset 0 0.12rem 0.25rem rgba(120, 80, 35, 0.2),
			0 0.2rem 0.35rem rgba(80, 45, 15, 0.18);
	}

	.dp-bunny {
		left: 50%;
		bottom: 1.4rem;
		width: 2.9rem;
		height: 2.9rem;
		margin-left: -1.45rem;
		z-index: 4;
		--walk: 0rem;
	}

	.dp-stops {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem;
		max-width: 32rem;
		margin: 0.15rem auto 0;
		align-items: stretch;
	}

	.dp-stop {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.08rem;
		min-height: 5.1rem;
		min-width: 0;
		padding: 0.36rem 0.5rem 0.44rem;
		border-radius: 1.15rem;
		border: 2px solid #e2b56a;
		background:
			radial-gradient(circle at 50% 0%, rgba(255, 255, 255, 0.6), transparent 62%),
			linear-gradient(180deg, #fff8e8, #ffe9c2);
		box-shadow:
			0 0.28rem 0 #c99a54,
			0 0.45rem 0.65rem rgba(80, 45, 15, 0.16);
	}

	.dp-stop[data-side='am'] {
		order: 0;
	}

	.dp-stop[data-side='pm'] {
		order: 1;
	}

	.dp-stop.dp-pm {
		border-color: #8d8ac9;
		background:
			radial-gradient(circle at 50% 0%, rgba(255, 255, 255, 0.45), transparent 62%),
			linear-gradient(180deg, #f1f1fd, #d9daf4);
		box-shadow:
			0 0.28rem 0 #7470b0,
			0 0.45rem 0.65rem rgba(60, 60, 120, 0.18);
	}

	.dp-stop-art {
		display: block;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 0.7rem;
		overflow: hidden;
		border: 2px solid #fffdf7;
		box-shadow: 0 0.12rem 0.26rem rgba(80, 45, 15, 0.2);
	}

	.dp-stop-art :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
		display: block;
	}

	.dp-label {
		font-size: 1.12rem;
		font-weight: 800;
		line-height: 1.15;
		text-align: center;
		color: var(--ink);
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.me-win-art {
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

	.me-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.me-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.me-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.me-win-stars span:nth-child(2) {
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
		pointer-events: none;
	}

	.cue-art :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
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

		.me-prompt {
			font-size: 1.32rem;
		}

		.me-helper {
			font-size: 0.84rem;
		}

		.me-stage {
			border-radius: 1.15rem;
		}

		.st-stage {
			padding: 0.35rem 0.45rem 0.7rem;
		}

		.st-window {
			top: 0.65rem;
			right: 0.65rem;
			width: 4.3rem;
			height: 3.35rem;
			border-width: 0.26rem;
		}

		.st-sun {
			width: 1.15rem;
			height: 1.15rem;
			top: 0.3rem;
			left: 0.42rem;
		}

		.st-cloud {
			top: 0.5rem;
			right: 0.25rem;
			width: 1.4rem;
			height: 0.45rem;
		}

		.st-shelf {
			top: 1.25rem;
			left: 0.8rem;
			width: 3.3rem;
			height: 1.65rem;
			padding: 0 0.25rem 0.22rem;
		}

		.st-shelf i {
			width: 0.66rem;
			height: 1.05rem;
		}

		.st-shelf i:nth-child(2) {
			height: 1.3rem;
		}

		.st-shelf i:nth-child(3) {
			height: 0.9rem;
		}

		.st-lamp {
			display: none;
		}

		.st-bunny {
			top: 0.85rem;
			right: 5.3rem;
			width: 3rem;
			height: 3rem;
		}

		.st-card {
			margin-top: 2.05rem;
			margin-bottom: 0.5rem;
			padding: 0.24rem;
			border-radius: 0.95rem;
		}

		.st-card-art {
			width: 3.7rem;
			height: 3.7rem;
		}

		.st-trays {
			gap: 0.55rem;
			margin-top: 0.35rem;
		}

		.st-tray {
			min-height: 4.6rem;
			padding: 0.3rem 0.35rem 0.4rem;
			border-radius: 1rem;
		}

		.st-tray-art {
			width: 2.2rem;
			height: 2.2rem;
		}

		.st-label {
			font-size: 1rem;
		}

		.st-mug {
			left: 0.7rem;
			top: -1.3rem;
			width: 1.5rem;
			height: 1.6rem;
		}

		.st-steam {
			left: 1.3rem;
			top: 1.55rem;
		}

		.st-plant {
			right: 0.75rem;
			top: -1.7rem;
			width: 1.8rem;
			height: 2.1rem;
		}

		.ck-stage {
			padding: 0.35rem 0.45rem 0.7rem;
		}

		.ck-sun {
			top: 0.45rem;
			right: 0.7rem;
			width: 1.7rem;
			height: 1.7rem;
		}

		.ck-mobile {
			display: none;
		}

		.ck-shelf {
			top: 1rem;
			left: 0.7rem;
			width: 2.5rem;
			height: 1.3rem;
		}

		.ck-shelf i {
			width: 0.55rem;
			height: 1rem;
		}

		.ck-shelf i:nth-child(2) {
			height: 1.2rem;
		}

		.ck-bunny {
			top: 0.5rem;
			left: 0.75rem;
			width: 3rem;
			height: 3rem;
		}

		.ck-clock-wrap {
			margin-top: 2.65rem;
			padding: 0 2.3rem;
		}

		.ck-clock {
			border-width: 0.4rem;
		}

		.ck-tick {
			display: none;
		}

		.ck-hour {
			width: 4.6rem;
			height: 4.6rem;
			border-width: 2px;
		}

		.ck-hour-art {
			width: 1.95rem;
			height: 1.95rem;
		}

		.ck-label {
			font-size: 0.72rem;
		}

		.ck-window {
			border-width: 0.2rem;
			border-radius: 0.9rem;
		}

		.dp-stage {
			padding: 0.35rem 0.45rem 0.7rem;
		}

		.dp-sun {
			top: 0.5rem;
			right: 0.85rem;
			width: 1.9rem;
			height: 1.9rem;
		}

		.dp-cloud-1 {
			top: 1.4rem;
			left: 26%;
			width: 2.7rem;
		}

		.dp-cloud-2 {
			top: 2.5rem;
			left: 54%;
			width: 2rem;
		}

		.dp-butterfly-1 {
			top: 1.7rem;
			left: 38%;
		}

		.dp-butterfly-2 {
			top: 2.9rem;
			left: 66%;
		}

		.dp-hill-1 {
			top: 4.1rem;
			height: 3.3rem;
		}

		.dp-hill-2 {
			top: 3.8rem;
			height: 3.6rem;
		}

		.dp-sign-board {
			padding: 0.22rem;
		}

		.dp-card-art {
			width: 3.5rem;
			height: 3.5rem;
		}

		.dp-sign-post {
			height: 1rem;
		}

		.dp-walk {
			height: 3.85rem;
		}

		.dp-trail {
			left: 1rem;
			right: 1rem;
		}

		.dp-bunny {
			width: 2.6rem;
			height: 2.6rem;
			margin-left: -1.3rem;
			bottom: 1.25rem;
		}

		.dp-stops {
			gap: 0.55rem;
		}

		.dp-stop {
			min-height: 4.6rem;
			padding: 0.3rem 0.35rem 0.4rem;
			border-radius: 1rem;
		}

		.dp-stop-art {
			width: 2.2rem;
			height: 2.2rem;
		}

		.dp-label {
			font-size: 1rem;
		}

		.dp-flower {
			width: 0.68rem;
			height: 0.68rem;
		}

		.dp-flower-1 {
			left: 0.5rem;
			bottom: 0.45rem;
		}

		.dp-flower-2 {
			right: 0.55rem;
			bottom: 0.5rem;
		}

		.me-win-cue {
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
		.proto-shell :global(.batch-scene-art .core),
		.me-pips .me-pip,
		.st-sun,
		.st-cloud,
		.st-steam i,
		.st-bunny.hop,
		.st-card.good,
		.st-tray.good,
		.st-tray.wrong,
		.ck-sun,
		.ck-mobile,
		.ck-bunny.hop,
		.ck-clock.good,
		.ck-clock.wrong,
		.ck-hand,
		.ck-window.good,
		.ck-hour.good,
		.ck-hour.wrong,
		.dp-sun,
		.dp-cloud,
		.dp-butterfly,
		.dp-flower,
		.dp-sign.good,
		.dp-bunny.hop,
		.dp-stop.good,
		.dp-stop.wrong,
		.me-burst,
		.me-spark,
		.me-win-art,
		.me-win-cue :global(svg) {
			animation: none !important;
		}

		.me-burst {
			display: none !important;
		}

		.st-tray.good,
		.st-tray.wrong,
		.ck-hour.good,
		.ck-hour.wrong,
		.ck-clock,
		.ck-window,
		.ck-hand,
		.dp-stop.good,
		.dp-stop.wrong,
		.dp-sign.good,
		.dp-sign,
		.st-card,
		.st-bunny.hop,
		.ck-bunny.hop,
		.dp-bunny.hop {
			transform: none !important;
		}

		.st-card.good {
			transform: none !important;
		}

		.ck-hour.good,
		.ck-hour.wrong {
			transform: translateY(-50%) !important;
		}

		.ck-window,
		.ck-window.good {
			transform: translate(-50%, -50%) !important;
		}

		.ck-hand {
			transform: rotate(var(--hand)) !important;
		}
	}
</style>
