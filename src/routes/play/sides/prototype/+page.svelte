<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — How many sides? redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards,
	 * using only existing shared art (SidesArt shapes, BunnyFace happy bunny,
	 * FruitArt fruit.* stickers, Confetti):
	 *   A Shape garden — sunny garden, wooden flower sign growing the shape, numbered flower pot
	 *     options; right pot reveals honey side ticks one by one.
	 *   B Geoboard workshop — cozy carpenter workbench, shape card on an easel, chunky wooden
	 *     number blocks; right block reveals honey pegs around each edge.
	 *   C Shape-bot scanner — toy factory with a friendly boxy shape-bot, conveyor tray carrying
	 *     the shape card and number console keys; the bot scans and highlights each side.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { FruitId } from '#lib/count-fruit.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		equationFor,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		sideMarkerGeometry,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/sides-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import SidesArt from '#lib/components/SidesArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const SCAN_MS = 420;
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	const PETAL_COLORS = ['#f4a3a3', '#9b7ed9', '#f5a623'];
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const BLOOMS = [
		{ x: '5%', c: '#f4a3a3', d: '0s' },
		{ x: '15%', c: '#f5a623', d: '-1.2s' },
		{ x: '79%', c: '#9b7ed9', d: '-2s' },
		{ x: '91%', c: '#5aa9e6', d: '-0.7s' }
	] as const;

	const range = (n: number) => Array.from({ length: n }, (_, i) => i);

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/sides', { locale }));

	const boardSummary = DEMO_BOARDS.map(
		(b) =>
			`Board ${b.id} Level ${b.level} · ${b.shape} → ${b.answer} [${b.options.join(', ')}]${b.level === 7 || b.level === 10 ? ' (tight)' : ''}`
	).join('; ');

	// ── Shared round state (all three mechanics share the four demo boards) ──
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let right = $state<number | null>(null);
	let wrong = $state<number | null>(null);
	let misses = $state(0);
	/** C: scanner beam finished and the bot turned green. */
	let scanned = $state(false);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const markers = $derived(sideMarkerGeometry(current.shape));

	let alive = true;
	function makeTimers() {
		const timers = new Set<ReturnType<typeof setTimeout>>();
		return {
			later(ms: number, fn: () => void): void {
				const timer = setTimeout(() => {
					timers.delete(timer);
					if (alive) fn();
				}, ms);
				timers.add(timer);
			},
			clear(): void {
				for (const timer of timers) clearTimeout(timer);
				timers.clear();
			}
		};
	}
	const timers = makeTimers();

	function start(): void {
		timers.clear();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		right = null;
		wrong = null;
		misses = 0;
		scanned = false;
	}

	function attempt(value: number): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			right = value;
			wrong = null;
			feedback = 'correct';
			scanned = false;
			if (iteration === 'C') {
				timers.later(SCAN_MS, () => {
					if (feedback === 'correct' && !done) scanned = true;
				});
			}
			timers.later(ADVANCE_MS, () => {
				if (feedback !== 'correct') return;
				pips = pips.map((filled, index) => (index === board ? true : filled));
				feedback = null;
				right = null;
				wrong = null;
				scanned = false;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
				} else {
					board += 1;
				}
			});
		} else {
			right = null;
			wrong = value;
			feedback = 'wrong';
			scanned = false;
			misses += 1;
			timers.later(WRONG_MS, () => {
				if (feedback === 'wrong') {
					feedback = null;
					wrong = null;
				}
			});
		}
	}

	// ── Switcher / URL / history ────────────────────────────────────────────
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			iteration = key;
			start();
		}
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}

	function cycleVariant(delta: number): void {
		const index = MECHANIC_ORDER.indexOf(iteration);
		const next = MECHANIC_ORDER[(index + delta + MECHANIC_ORDER.length) % MECHANIC_ORDER.length];
		goVariant(next);
	}

	function onSwitcherKey(event: KeyboardEvent): void {
		if (!SHOW_SWITCHER) return;
		if (event.metaKey || event.ctrlKey || event.altKey) return;
		const target = event.target as HTMLElement | null;
		if (
			target &&
			(target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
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
		timers.clear();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	const helperText = $derived.by(() => {
		if (correct) {
			if (iteration === 'A') return 'Yes! The honey ticks counted every side.';
			if (iteration === 'B') return 'Yes! The honey pegs mark every side.';
			return scanned ? 'Yes! Shape-bot scanned every side.' : 'Scanning the shape…';
		}
		if (wrongActive) {
			if (iteration === 'A') return 'Count the straight sides again and tap another flower pot.';
			if (iteration === 'B') return 'That block is not the side count. Try another block.';
			return 'Beep! That number is not the sides. Try another button.';
		}
		if (iteration === 'A') {
			return "Count the shape's sides on the garden sign, then tap the matching number flower pot.";
		}
		if (iteration === 'B') {
			return "Count the shape's sides on the easel, then tap the matching number block.";
		}
		return "Count the shape's sides on the conveyor, then press the matching number button.";
	});

	const screenNumber = $derived(
		correct ? current.answer : wrongActive && wrong !== null ? wrong : '?'
	);

	const botState = $derived(
		done ? 'idle' : correct ? (scanned ? 'green' : 'scanning') : wrongActive ? 'oops' : 'idle'
	);

	const statePanel = $derived.by(() => ({
		mechanic: active.label,
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		equation: done ? '—' : equationFor(current.shape),
		progressLabel: 'Counted',
		progress: done || correct ? '1 / 1' : '0 / 1',
		choice:
			right !== null
				? `Picked ${right} ✓`
				: wrong !== null
					? `Picked ${wrong} · not the sides`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sideMarks(kind: 'sd' | 'gb' | 'sb')}
	{#if correct}
		<span class="side-marks {kind}-marks" aria-hidden="true">
			{#each markers as mark, i (i)}
				<span
					class="side-mark {kind}-mark"
					data-side-mark
					data-side-index={i}
					style={`left:${((mark.x / 64) * 100).toFixed(2)}%; top:${((mark.y / 64) * 100).toFixed(2)}%; --i:${i}; --rot:${(mark.angle + 90).toFixed(1)}deg;`}
				>
					<i></i>
				</span>
			{/each}
		</span>
	{/if}
{/snippet}

{#snippet sparks(extra: string)}
	<span class="side-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="side-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="win-art" aria-hidden="true">
			<span class="win-fruit"><FruitArt fruit="apple" i={0} /></span>
			<span class="win-fruit"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn proto-again" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — How many sides? redesign round 1 (3 mechanics)</title>
</svelte:head>

<div class="proto-shell">
	<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>How many sides? — mechanics</h1>
		<p>
			Learning goal: <code>sides_desc</code> <strong>{m.sides_desc()}</strong> Existing game
			<code>sides_name</code> (<strong data-prompt="name">{m.sides_name()}</strong>) shows a shape
			and asks <code>sides_prompt</code>
			(<strong class="proto-prompt" data-prompt="prompt">“{m.sides_prompt()}”</strong>) with hint
			<code>sides_hint</code>
			(<strong class="proto-hint" data-prompt="hint">“{m.sides_hint()}”</strong>). Four demo boards
			mirror the level ladder (levels 1, 4, 7, 10) and every level's allowed shapes, answers and
			near options: {boardSummary} — tight levels 7 and 10 must offer the two neighbouring numbers beside
			the answer.
			<strong>A Shape garden</strong>
			— a sunny garden (sky, sun, drifting clouds, hills, picket fence, grass, swaying flowers, butterflies
			and the bunny gardener in a straw hat) with the shape growing on a wooden flower sign; the options
			are big numbered terracotta flower pots. Tapping the right pot makes honey ticks appear around each
			side one by one, the shape glows green, six sparks fly and the bunny hops.
			<strong>B Geoboard workshop</strong>
			— a cozy carpenter's workshop (pegboard wall, window, shelf with paint pots, hanging lamp, wooden
			bench, ruler and wood shavings) with the shape on an easel board and the options as chunky wooden
			number blocks. Tapping the right block pops honey pegs around each edge one by one, the shape glows
			green, six sparks fly and the bunny with a pencil hops.
			<strong>C Shape-bot scanner</strong>
			— a toy factory with a friendly boxy CSS shape-bot (screen face, blinking antenna, arms and a body
			screen) above a conveyor tray carrying the shape card and a console of number keys. Tapping the
			right key sweeps a scanner beam over the outline, highlights each side in turn, turns the bot screen's
			number green, raises the robot's arms and flies six sparks. Every right answer shows localized
			<code>correctTap</code>
			“{m.correctTap()}”, 6 sparks, a 1040 ms honey-pip hold (the current pip waits empty, then
			fills and advances); every wrong answer shows localized <code>tryAgain</code> “{m.tryAgain()}”
			with a coral wobble, a 900 ms lock on the options, misses counted and no fail state. The
			fourth board win shows
			<code>Confetti</code> (skipped in reduced motion), realistic apple + watermelon in a dashed
			frame, three stars and <code>Play again</code>. Shared art only: existing
			<code>SidesArt</code> shapes, <code>BunnyFace</code> happy bunny and <code>FruitArt</code>
			<code>fruit.*</code> stickers for the tray and win art — no new art keys or messages in this mechanics
			round.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="How many sides? round 1 mechanics">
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
				<h2 class="proto-title">{m.sides_prompt()}</h2>
				<p class="proto-hint-line">{m.sides_hint()}</p>
				<div class="side-pips" aria-hidden="true">
					{#each pips as filled, index (index)}
						<span class="side-pip" class:full={filled}></span>
					{/each}
				</div>
				<p class="side-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Shape garden ────────────────────────────────────────── -->
				<div
					class="stage sd-stage"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-shape={current.shape}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sd-scene" aria-hidden="true">
							<span class="sd-sun"></span>
							<span class="sd-cloud c1"></span>
							<span class="sd-cloud c2"></span>
							<span class="sd-hill h1"></span>
							<span class="sd-hill h2"></span>
							<span class="sd-fence"></span>
							<span class="sd-grass"></span>
							{#each BLOOMS as bloom (bloom.x)}
								<span class="sd-bloom" style={`--x:${bloom.x}; --c:${bloom.c}; --d:${bloom.d};`}>
									<i></i><b></b>
								</span>
							{/each}
							<span class="sd-butterfly b1"><i></i><i></i></span>
							<span class="sd-butterfly b2"><i></i><i></i></span>
						</div>
						<div class="sd-garden">
							<div class="sd-bunny" class:hop={correct} class:oops={wrongActive} aria-hidden="true">
								<span class="sd-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
								<span class="sd-bunny-hat"></span>
								<span class="sd-bunny-can"><i></i></span>
							</div>
							<div class="sd-sign-wrap">
								<span class="sd-post" aria-hidden="true"></span>
								<div class="shape-card sd-card" class:good={correct}>
									<div class="shape-frame">
										<SidesArt shape={current.shape} happy={correct} i={board} />
										{@render sideMarks('sd')}
										{#if correct}{@render sparks('sd-burst')}{/if}
									</div>
								</div>
							</div>
						</div>
						<div class="sd-pots" role="group" aria-label={m.sides_prompt()}>
							{#each current.options as option, index (option)}
								<button
									type="button"
									class="sd-option"
									class:good={correct && right === option}
									class:wrong={wrongActive && wrong === option}
									data-value={option}
									disabled={feedback !== null}
									onclick={() => attempt(option)}
								>
									<span
										class="sd-pot-bloom"
										aria-hidden="true"
										style={`--petal:${PETAL_COLORS[index % PETAL_COLORS.length]};`}
									>
										<i></i>
									</span>
									<b>{option}</b>
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Geoboard workshop ──────────────────────────────────── -->
				<div
					class="stage gb-stage"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-shape={current.shape}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="gb-scene" aria-hidden="true">
							<span class="gb-pegboard"></span>
							<span class="gb-window">
								<i class="gb-window-sun"></i><i class="gb-window-cloud"></i>
							</span>
							<span class="gb-shelf">
								<i class="gb-can c1"></i><i class="gb-can c2"></i><i class="gb-can c3"></i>
							</span>
							<span class="gb-lamp"><i></i></span>
							<span class="gb-bench"></span>
							<span class="gb-ruler"></span>
							<span class="gb-shaving s1"></span>
							<span class="gb-shaving s2"></span>
						</div>
						<div class="gb-top">
							<div class="gb-bunny" class:hop={correct} class:oops={wrongActive} aria-hidden="true">
								<span class="gb-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
								<span class="gb-pencil"><i></i></span>
							</div>
							<div class="gb-easel">
								<span class="gb-leg l" aria-hidden="true"></span>
								<span class="gb-leg r" aria-hidden="true"></span>
								<div class="shape-card gb-card" class:good={correct}>
									<div class="shape-frame">
										<SidesArt shape={current.shape} happy={correct} i={board} />
										{@render sideMarks('gb')}
										{#if correct}{@render sparks('gb-burst')}{/if}
									</div>
								</div>
							</div>
						</div>
						<div class="gb-blocks" role="group" aria-label={m.sides_prompt()}>
							{#each current.options as option (option)}
								<button
									type="button"
									class="gb-option"
									class:good={correct && right === option}
									class:wrong={wrongActive && wrong === option}
									data-value={option}
									disabled={feedback !== null}
									onclick={() => attempt(option)}
								>
									<b>{option}</b>
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Shape-bot scanner ─────────────────────────────────── -->
				<div
					class="stage sb-stage"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-shape={current.shape}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
					data-scanned={scanned ? 'true' : 'false'}
					data-bot-state={botState}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sb-scene" aria-hidden="true">
							<span class="sb-floor"></span>
							<span class="sb-pipe p1"></span>
							<span class="sb-pipe p2"></span>
							<span class="sb-lamp l1"></span>
							<span class="sb-lamp l2"></span>
							<span class="sb-lamp l3"></span>
							<span class="sb-gear g1">⚙</span>
							<span class="sb-gear g2">⚙</span>
						</div>
						<div class="sb-factory">
							<div
								class="sb-bot"
								class:scanning={correct && !scanned}
								class:green={correct && scanned}
								class:oops={wrongActive}
								aria-hidden="true"
							>
								<span class="sb-antenna"><i></i></span>
								<div class="sb-bot-head">
									<span class="sb-ear l"></span><span class="sb-ear r"></span>
									<span class="sb-bot-face">
										<i class="sb-eye l"></i><i class="sb-eye r"></i>
										<i class="sb-mouth"></i>
									</span>
								</div>
								<div class="sb-bot-body">
									<span class="sb-arm l"></span>
									<span class="sb-arm r"></span>
									<div class="sb-screen" data-bot-screen>
										<b class="sb-screen-num" data-bot-number>{screenNumber}</b>
									</div>
									<span class="sb-dots"><i></i><i></i><i></i></span>
								</div>
							</div>
							<div class="sb-conveyor" class:paused={correct} class:oops={wrongActive}>
								<div class="sb-tray">
									<div class="shape-card sb-card" class:good={correct}>
										<div class="shape-frame">
											<SidesArt shape={current.shape} happy={correct} i={board} />
											{@render sideMarks('sb')}
											{#if correct && !scanned}
												<span class="sb-beam" data-scan-beam aria-hidden="true"></span>
											{/if}
											{#if correct}{@render sparks('sb-burst')}{/if}
										</div>
									</div>
								</div>
								<div class="sb-belt" aria-hidden="true"></div>
								<div class="sb-legs" aria-hidden="true"><i></i><i></i></div>
							</div>
						</div>
						<div class="sb-console" role="group" aria-label={m.sides_prompt()}>
							{#each current.options as option (option)}
								<button
									type="button"
									class="sb-option"
									class:good={correct && right === option}
									class:wrong={wrongActive && wrong === option}
									data-value={option}
									disabled={feedback !== null}
									onclick={() => attempt(option)}
								>
									<span class="sb-key-light" aria-hidden="true"></span>
									<b>{option}</b>
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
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
					<dt>Equation</dt>
					<dd data-state="equation">{statePanel.equation}</dd>
				</div>
				<div>
					<dt>{statePanel.progressLabel}</dt>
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

	<section class="proto-tray" aria-label="Fruits used across How many sides? prototypes">
		<h2>
			Shared fruit stickers reused
			<small>
				10 approved realistic <code>fruit.*</code> stickers for the garden, workshop, factory and
				win art — no new art keys in this mechanics round; the shapes reuse <code>SidesArt</code>
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_FRUITS as fruit, index (fruit)}
				<figure class="cue-item" data-fruit={fruit}>
					<span class="cue-art"><FruitArt {fruit} i={index} /></span>
					<figcaption>
						<code>{fruitArtKey(fruit)}</code><small class="cue-shared">shared</small>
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
		<span class="proto-switcher-tabs" role="group" aria-label="Mechanic tabs">
			{#each PROTOTYPE_MECHANICS as item (item.key)}
				<button
					class="proto-switcher-tab"
					class:active={iteration === item.key}
					type="button"
					aria-label={`Show mechanic ${item.key}: ${item.label}`}
					aria-pressed={iteration === item.key}
					data-switch-tab={item.key}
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
		padding: 0.8rem 0.9rem 4.2rem;
	}

	.proto-shell > .btn.back-link {
		margin-bottom: 0.2rem;
	}

	.proto-banner {
		margin: 0.6rem 0 0.85rem;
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
		transition:
			border-color 100ms ease,
			background 100ms ease,
			transform 100ms ease;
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
		margin: 0.2rem 0 0.1rem;
		text-align: center;
		font-size: 1.75rem;
	}

	.proto-hint-line {
		margin: 0 auto 0.4rem;
		max-width: 35rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.86rem;
		line-height: 1.35;
	}

	.feedback {
		min-height: 1.8rem;
		margin: 0.45rem 0 0.1rem;
		text-align: center;
		font-size: 1.35rem;
		font-weight: 800;
		color: transparent;
		transition: color 100ms ease;
	}

	.feedback.good {
		color: #3f8f42;
	}

	.feedback.retry {
		color: #d9534f;
	}

	/* ── Shared pips, helper ───────────────────────────────────────────────── */
	.side-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		width: fit-content;
		margin: 0.05rem auto 0.45rem;
		padding: 0.25rem 0.55rem;
		border-radius: 0.7rem;
		background: #f3dfbf;
		border: 1.5px dashed #d9b27c;
	}

	.side-pip {
		display: block;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 50%;
		background-color: #fffaf0;
		border: 2px solid #d9b27c;
		transition:
			background-color 100ms ease,
			border-color 100ms ease,
			transform 100ms ease;
	}

	.side-pip.full {
		background-color: #ffd66e;
		border-color: #f5a623;
		transform: scale(1.06);
	}

	.side-pip:not(.full) {
		animation: side-pip-idle 2.4s ease-in-out infinite;
	}

	@keyframes side-pip-idle {
		0%,
		100% {
			opacity: 0.72;
		}
		50% {
			opacity: 1;
		}
	}

	.side-helper {
		margin: 0 auto 0.55rem;
		max-width: 35rem;
		min-height: 2.4rem;
		display: flex;
		align-items: center;
		justify-content: center;
		text-align: center;
		font-size: 0.84rem;
		font-weight: 700;
		line-height: 1.3;
		padding: 0.28rem 0.75rem;
		border-radius: 0.85rem;
		background-color: #fff7e6;
		color: #7a4a12;
		border: 1.5px solid #f0dcb4;
		transition:
			background-color 100ms ease,
			color 100ms ease,
			border-color 100ms ease;
	}

	.side-helper.good {
		background-color: #eef9ea;
		color: #2d6b32;
		border-color: #b9dfb3;
	}

	.side-helper.retry {
		background-color: #fdeceb;
		color: #b93a34;
		border-color: #f2bdb9;
	}

	/* ── Shared stage, shape card, marks, sparks ───────────────────────────── */
	.stage {
		position: relative;
		overflow: hidden;
		border-radius: 1.25rem;
		isolation: isolate;
	}

	.shape-card {
		position: relative;
		z-index: 1;
	}

	.shape-frame {
		position: relative;
		display: grid;
		place-items: center;
		overflow: visible;
	}

	.shape-frame :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.side-marks {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 3;
	}

	.side-mark {
		position: absolute;
		width: 1.05rem;
		height: 1.05rem;
		transform: translate(-50%, -50%);
	}

	.side-mark i {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sd-mark i {
		border-radius: 50%;
		background: radial-gradient(circle at 50% 45%, #fff7ec 0 20%, #ffd66e 24% 56%, #f5a623 62%);
		border: 2px solid #a86412;
		box-shadow: 0 0 0.4rem rgba(245, 166, 35, 0.75);
	}

	.sd-mark {
		animation: sd-mark-in 360ms ease both;
		animation-delay: calc(var(--i) * 120ms);
	}

	@keyframes sd-mark-in {
		0% {
			transform: translate(-50%, -50%) scale(0.2);
			opacity: 0;
		}
		60% {
			transform: translate(-50%, -50%) scale(1.25);
			opacity: 1;
		}
		100% {
			transform: translate(-50%, -50%) scale(1);
			opacity: 1;
		}
	}

	.gb-mark i {
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #ffe9ad, #ffd66e 46%, #e29a22 86%);
		border: 2px solid #8a5a2b;
		box-shadow:
			0 0.12rem 0 #9b6a3a,
			0 0 0.45rem rgba(245, 166, 35, 0.7);
	}

	.gb-mark {
		animation: gb-peg-in 360ms ease both;
		animation-delay: calc(var(--i) * 120ms);
	}

	@keyframes gb-peg-in {
		0% {
			transform: translate(-50%, -50%) scale(0.2);
			opacity: 0;
		}
		60% {
			transform: translate(-50%, -50%) scale(1.25);
			opacity: 1;
		}
		100% {
			transform: translate(-50%, -50%) scale(1);
			opacity: 1;
		}
	}

	.sb-mark {
		width: 1.65rem;
		height: 0.46rem;
		animation: sb-mark-in 360ms ease both;
		animation-delay: calc(var(--i) * 120ms);
	}

	.sb-mark i {
		border-radius: 999px;
		background: #ffd66e;
		border: 2px solid #e08c10;
		box-shadow: 0 0 0.5rem rgba(245, 166, 35, 0.9);
		transform: rotate(var(--rot));
	}

	@keyframes sb-mark-in {
		0% {
			transform: translate(-50%, -50%) scale(0.2);
			opacity: 0;
		}
		60% {
			transform: translate(-50%, -50%) scale(1.25);
			opacity: 1;
		}
		100% {
			transform: translate(-50%, -50%) scale(1);
			opacity: 1;
		}
	}

	.side-burst {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 4;
	}

	.side-spark {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background-color: #f5a623;
		box-shadow: 0 0 0 2px #fff7ec;
		opacity: 0;
		animation: side-spark-fly 680ms ease-out both;
		animation-delay: var(--delay);
	}

	.side-spark:nth-child(2n) {
		background-color: #ffd66e;
	}

	.side-spark:nth-child(3n) {
		background-color: #5fae62;
	}

	@keyframes side-spark-fly {
		0% {
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
			opacity: 0;
		}
		20% {
			opacity: 1;
		}
		100% {
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1)
				rotate(var(--rot));
			opacity: 0;
		}
	}

	/* ── A — Shape garden ──────────────────────────────────────────────────── */
	.sd-stage {
		position: relative;
		min-height: 20.5rem;
		padding: 1.15rem 0.9rem 1.2rem;
		border: 3px solid #bfe0ae;
		background-color: #d7efff;
		background-image: linear-gradient(
			#bfe9ff 0%,
			#e9f8ff 40%,
			#d9f2c6 41%,
			#a8da86 76%,
			#83c669 100%
		);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.55rem;
	}

	.sd-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 0;
	}

	.sd-sun {
		position: absolute;
		top: 0.65rem;
		right: 1.1rem;
		width: 3.4rem;
		height: 3.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c8, #ffd45c 62%, #f5a623);
		box-shadow: 0 0 1.7rem rgba(255, 206, 84, 0.8);
		animation: sd-sun-pulse 4s ease-in-out infinite alternate;
	}

	@keyframes sd-sun-pulse {
		0% {
			transform: scale(0.94);
			box-shadow: 0 0 1.2rem rgba(255, 206, 84, 0.65);
		}
		100% {
			transform: scale(1.06);
			box-shadow: 0 0 2rem rgba(255, 206, 84, 0.9);
		}
	}

	.sd-cloud {
		position: absolute;
		width: 4.4rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		animation: sd-cloud-drift 14s ease-in-out infinite alternate;
	}

	.sd-cloud::before,
	.sd-cloud::after {
		content: '';
		position: absolute;
		background: #ffffff;
		border-radius: 50%;
	}

	.sd-cloud::before {
		width: 2rem;
		height: 2rem;
		top: -0.95rem;
		left: 0.65rem;
	}

	.sd-cloud::after {
		width: 1.45rem;
		height: 1.45rem;
		top: -0.65rem;
		right: 0.55rem;
	}

	.sd-cloud.c1 {
		top: 1.2rem;
		left: 7%;
	}

	.sd-cloud.c2 {
		top: 2.2rem;
		right: 24%;
		transform: scale(0.82);
		animation-duration: 18s;
		animation-direction: alternate-reverse;
	}

	@keyframes sd-cloud-drift {
		from {
			translate: -0.8rem 0;
		}
		to {
			translate: 0.9rem 0;
		}
	}

	.sd-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.sd-hill.h1 {
		left: -10%;
		bottom: 22%;
		width: 70%;
		height: 19%;
		background: #8ccf73;
	}

	.sd-hill.h2 {
		right: -12%;
		bottom: 22%;
		width: 66%;
		height: 16%;
		background: #79c161;
	}

	.sd-fence {
		position: absolute;
		left: -2%;
		right: -2%;
		bottom: 21%;
		height: 2.3rem;
		background-image: repeating-linear-gradient(
			90deg,
			#fff8e8 0 0.52rem,
			rgba(255, 248, 232, 0) 0.52rem 1.22rem
		);
		opacity: 0.88;
	}

	.sd-fence::before,
	.sd-fence::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		height: 0.3rem;
		border-radius: 999px;
		background: #f1dfc0;
	}

	.sd-fence::before {
		top: 0.42rem;
	}

	.sd-fence::after {
		top: 1.35rem;
	}

	.sd-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 23%;
		background-color: #79c161;
		background-image: linear-gradient(#8ed075, #63b258);
		border-top: 3px solid #a9dd8f;
	}

	.sd-bloom {
		position: absolute;
		left: var(--x);
		bottom: 3%;
		width: 1.5rem;
		height: 2.7rem;
	}

	.sd-bloom i {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.18rem;
		height: 1.7rem;
		transform: translateX(-50%);
		background: #3f8f42;
	}

	.sd-bloom b {
		position: absolute;
		top: 0;
		left: 50%;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #ffd66e;
		box-shadow:
			0 -0.52rem 0 var(--c),
			0.5rem -0.16rem 0 var(--c),
			0.31rem 0.45rem 0 var(--c),
			-0.31rem 0.45rem 0 var(--c),
			-0.5rem -0.16rem 0 var(--c);
		transform: translateX(-50%);
		animation: sd-bloom-sway 3.2s ease-in-out infinite alternate;
		animation-delay: var(--d);
		transform-origin: 50% 2rem;
	}

	@keyframes sd-bloom-sway {
		from {
			rotate: -7deg;
		}
		to {
			rotate: 7deg;
		}
	}

	.sd-butterfly {
		position: absolute;
		width: 1.5rem;
		height: 1.1rem;
		animation: sd-butterfly-flit 5s ease-in-out infinite;
	}

	.sd-butterfly i {
		position: absolute;
		top: 0;
		width: 0.66rem;
		height: 0.95rem;
		border-radius: 65% 65% 50% 50%;
		background: #f7c948;
		border: 1.5px solid #c9932a;
		animation: sd-wing-flap 0.5s ease-in-out infinite alternate;
	}

	.sd-butterfly i:last-child {
		right: 0;
		background: #b79bea;
		border-color: #7e62b8;
	}

	.sd-butterfly i:first-child {
		left: 0;
		transform-origin: right center;
	}

	.sd-butterfly i:last-child {
		transform-origin: left center;
	}

	.sd-butterfly.b1 {
		top: 27%;
		left: 11%;
	}

	.sd-butterfly.b2 {
		top: 34%;
		right: 9%;
		animation-delay: -2.2s;
	}

	@keyframes sd-butterfly-flit {
		0%,
		100% {
			translate: 0 0;
			rotate: -6deg;
		}
		30% {
			translate: 0.5rem -0.55rem;
			rotate: 5deg;
		}
		65% {
			translate: -0.35rem -0.25rem;
			rotate: -3deg;
		}
	}

	@keyframes sd-wing-flap {
		from {
			transform: scaleX(1);
		}
		to {
			transform: scaleX(0.45);
		}
	}

	.sd-garden {
		position: relative;
		z-index: 1;
		width: 100%;
		min-height: 12.6rem;
		display: flex;
		align-items: flex-end;
		justify-content: center;
	}

	.sd-bunny {
		position: absolute;
		left: 6%;
		bottom: 0.35rem;
		width: 4.9rem;
		height: 5.7rem;
	}

	.sd-bunny-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sd-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.sd-bunny-hat {
		position: absolute;
		top: -0.42rem;
		left: 50%;
		width: 3.2rem;
		height: 0.48rem;
		transform: translateX(-50%) rotate(-6deg);
		border-radius: 999px;
		background: #e8c06a;
		border: 2px solid #b98d3a;
	}

	.sd-bunny-hat::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.92rem;
		width: 1.7rem;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 999px 999px 0 0;
		background: #e8c06a;
		border: 2px solid #b98d3a;
		border-bottom: 0;
	}

	.sd-bunny-can {
		position: absolute;
		right: -1.25rem;
		bottom: 0.25rem;
		width: 1.55rem;
		height: 1.35rem;
		border-radius: 0.35rem 0.35rem 0.5rem 0.5rem;
		background: #5aa9e6;
		border: 2px solid #3479b5;
	}

	.sd-bunny-can i {
		position: absolute;
		left: -0.85rem;
		top: 0.3rem;
		width: 0.95rem;
		height: 0.28rem;
		border-radius: 999px;
		background: #5aa9e6;
		border: 2px solid #3479b5;
		transform: rotate(-24deg);
	}

	.sd-bunny.hop {
		animation: sd-bunny-hop 560ms ease;
	}

	.sd-bunny.oops {
		animation: sd-bunny-oops 460ms ease;
	}

	@keyframes sd-bunny-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.85rem) scale(1.05);
		}
		65% {
			transform: translateY(0.08rem) scale(0.98);
		}
	}

	@keyframes sd-bunny-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.35rem) rotate(-5deg);
		}
		55% {
			transform: translateX(0.3rem) rotate(4deg);
		}
		80% {
			transform: translateX(-0.15rem) rotate(-2deg);
		}
	}

	.sd-sign-wrap {
		position: relative;
		padding-bottom: 1.9rem;
		margin-bottom: -1.9rem;
	}

	.sd-post {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.8rem;
		height: 2.3rem;
		transform: translateX(-50%);
		background: linear-gradient(#b3753d, #8d5225);
		border: 2px solid #7a4520;
		border-radius: 0.2rem 0.2rem 0.4rem 0.4rem;
		z-index: 0;
	}

	.sd-card {
		width: 12.2rem;
		padding: 0.55rem;
		border: 4px solid #a8642e;
		border-radius: 1.1rem;
		background-color: #dfa15b;
		background-image: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.14) 0 0.5rem,
			rgba(120, 70, 25, 0.12) 0.5rem 1rem
		);
		box-shadow:
			0 0.45rem 0 #8d5225,
			0 0.7rem 1rem rgba(80, 50, 20, 0.22);
		transition:
			box-shadow 100ms ease,
			border-color 100ms ease,
			background-color 100ms ease;
	}

	.sd-card .shape-frame {
		width: 10.4rem;
		height: 10.4rem;
		border: 3px solid #f0dfc8;
		border-radius: 0.85rem;
		background-color: #fffaf0;
		transition:
			background-color 100ms ease,
			border-color 100ms ease;
	}

	.sd-card.good {
		border-color: #5fae62;
		box-shadow:
			0 0 0 0.25rem rgba(95, 174, 98, 0.35),
			0 0 1.5rem rgba(95, 174, 98, 0.75),
			0 0.45rem 0 #3f8f42;
	}

	.sd-card.good .shape-frame {
		background-color: #f0faea;
		border-color: #5fae62;
	}

	.sd-pots {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 1.35rem;
		padding-top: 1.85rem;
	}

	.sd-option {
		position: relative;
		width: 5.6rem;
		height: 5rem;
		padding: 0;
		display: grid;
		place-items: center;
		border: 3px solid #9b4a1f;
		border-radius: 0.55rem 0.55rem 1.3rem 1.3rem;
		background-color: #d9793f;
		background-image: linear-gradient(rgba(255, 255, 255, 0.18), rgba(0, 0, 0, 0.12));
		color: #fff7ec;
		box-shadow:
			0 0.4rem 0 #a8552a,
			0 0.65rem 0.9rem rgba(80, 45, 20, 0.25);
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 100ms ease,
			box-shadow 100ms ease,
			background-color 100ms ease,
			border-color 100ms ease,
			color 100ms ease;
	}

	.sd-option b {
		font-size: 2.45rem;
		font-weight: 900;
		line-height: 1;
		text-shadow: 0 0.12rem 0 rgba(90, 40, 10, 0.5);
	}

	.sd-pot-bloom {
		position: absolute;
		top: -1.65rem;
		left: 50%;
		width: 1.5rem;
		height: 1.5rem;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.sd-pot-bloom::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 1.25rem;
		width: 0.18rem;
		height: 0.95rem;
		transform: translateX(-50%);
		background: #3f8f42;
		border-radius: 999px;
	}

	.sd-pot-bloom i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #ffd66e;
		box-shadow:
			0 -0.5rem 0 var(--petal),
			0.48rem -0.15rem 0 var(--petal),
			0.3rem 0.42rem 0 var(--petal),
			-0.3rem 0.42rem 0 var(--petal),
			-0.48rem -0.15rem 0 var(--petal);
		transform: translate(-50%, -50%);
	}

	.sd-option.good {
		background-color: #e6f7df;
		border-color: #5fae62;
		color: #2d6b32;
		box-shadow:
			0 0.4rem 0 #3f8f42,
			0 0 0 0.25rem rgba(95, 174, 98, 0.3);
		animation: sd-pot-hop 460ms ease;
	}

	.sd-option.good b {
		text-shadow: none;
	}

	.sd-option.wrong {
		background-color: #fde7e5;
		border-color: #e4574f;
		color: #b93a34;
		box-shadow:
			0 0.4rem 0 #c94a44,
			0 0 0 0.25rem rgba(228, 87, 79, 0.25);
		animation: sd-pot-shake 460ms ease;
	}

	.sd-option.wrong b {
		text-shadow: none;
	}

	.sd-option:disabled {
		cursor: default;
	}

	.sd-option:disabled:not(.good):not(.wrong) {
		opacity: 0.58;
	}

	@keyframes sd-pot-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.45rem) scale(1.07);
		}
		100% {
			transform: translateY(0) scale(1);
		}
	}

	@keyframes sd-pot-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-3deg);
		}
		45% {
			transform: translateX(0.3rem) rotate(3deg);
		}
		70% {
			transform: translateX(-0.18rem) rotate(-2deg);
		}
	}

	/* ── B — Geoboard workshop ─────────────────────────────────────────────── */
	.gb-stage {
		position: relative;
		min-height: 20.5rem;
		padding: 1.15rem 0.9rem 1.2rem;
		border: 3px solid #d9b784;
		background-color: #ecdcc0;
		background-image: linear-gradient(#f3e6cf 0%, #e7d2b0 56%, #c98f52 57%, #b4783e 100%);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.6rem;
	}

	.gb-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 0;
	}

	.gb-pegboard {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 55%;
		background-color: #ecdcc0;
		background-image: radial-gradient(#c8ab82 1.9px, transparent 2.2px);
		background-size: 1rem 1rem;
		border-bottom: 4px solid #b98d5a;
		box-shadow: inset 0 -0.3rem 0 rgba(255, 255, 255, 0.3);
	}

	.gb-window {
		position: absolute;
		top: 0.85rem;
		left: 5%;
		width: 5rem;
		height: 4.4rem;
		border: 5px solid #b98d5a;
		border-radius: 0.5rem;
		background: linear-gradient(#bfe6ff, #e9f8ff);
		box-shadow: 0 0.25rem 0 #8d6637;
		overflow: hidden;
	}

	.gb-window::before,
	.gb-window::after {
		content: '';
		position: absolute;
		background: #b98d5a;
	}

	.gb-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.28rem;
		transform: translateX(-50%);
	}

	.gb-window::after {
		top: 50%;
		left: 0;
		right: 0;
		height: 0.28rem;
		transform: translateY(-50%);
	}

	.gb-window-sun {
		position: absolute;
		top: 0.42rem;
		right: 0.45rem;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: #ffd45c;
		box-shadow: 0 0 0.6rem rgba(255, 206, 84, 0.85);
	}

	.gb-window-cloud {
		position: absolute;
		left: 0.35rem;
		bottom: 0.75rem;
		width: 1.7rem;
		height: 0.55rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.9;
	}

	.gb-shelf {
		position: absolute;
		top: 2.9rem;
		right: 4%;
		width: 7rem;
		height: 0.55rem;
		border-radius: 0.3rem;
		background: #b98d5a;
		box-shadow: 0 0.25rem 0 #8d6637;
	}

	.gb-can {
		position: absolute;
		bottom: 0.55rem;
		width: 1.35rem;
		height: 1.6rem;
		border: 2px solid #6b5233;
		border-radius: 0.3rem 0.3rem 0.45rem 0.45rem;
	}

	.gb-can::before {
		content: '';
		position: absolute;
		top: -0.38rem;
		left: 15%;
		right: 15%;
		height: 0.42rem;
		border-radius: 999px 999px 0 0;
		border: 2px solid #6b5233;
		border-bottom: 0;
		background: #f7ecd9;
	}

	.gb-can.c1 {
		left: 0.65rem;
		background-color: #e4574f;
	}

	.gb-can.c2 {
		left: 2.65rem;
		background-color: #5aa9e6;
	}

	.gb-can.c3 {
		left: 4.65rem;
		background-color: #f5a623;
	}

	.gb-lamp {
		position: absolute;
		top: 2.05rem;
		left: 27%;
		width: 2.4rem;
		height: 1.5rem;
		transform-origin: top center;
		animation: gb-lamp-sway 3.4s ease-in-out infinite alternate;
	}

	.gb-lamp::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -1.75rem;
		width: 2px;
		height: 1.8rem;
		transform: translateX(-50%);
		background: #8d6637;
	}

	.gb-lamp i {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 1rem 1rem 0.3rem 0.3rem;
		background: #e4574f;
		border: 2px solid #b93a34;
		box-shadow: 0 0 1.4rem rgba(255, 214, 110, 0.7);
	}

	@keyframes gb-lamp-sway {
		from {
			transform: rotate(-5deg);
		}
		to {
			transform: rotate(5deg);
		}
	}

	.gb-bench {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 26%;
		background-color: #c98f52;
		background-image:
			repeating-linear-gradient(
				90deg,
				rgba(120, 70, 25, 0.16) 0 0.15rem,
				transparent 0.15rem 4.2rem
			),
			linear-gradient(rgba(255, 255, 255, 0.16), rgba(0, 0, 0, 0.08));
		border-top: 4px solid #a86a36;
		box-shadow: inset 0 0.3rem 0 #dba568;
	}

	.gb-ruler {
		position: absolute;
		left: 4%;
		bottom: 5%;
		width: 6.2rem;
		height: 1.05rem;
		transform: rotate(-7deg);
		border: 2px solid #c99b2f;
		border-radius: 0.25rem;
		background-color: #f7d66e;
		background-image: repeating-linear-gradient(90deg, #8a6a1f 0 2px, transparent 2px 0.55rem);
		background-size: 100% 42%;
		background-position: left top;
		background-repeat: no-repeat;
		opacity: 0.92;
	}

	.gb-shaving {
		position: absolute;
		width: 1.35rem;
		height: 0.7rem;
		border: 3px solid transparent;
		border-bottom-color: #e3b071;
		border-left-color: #e3b071;
		border-radius: 50%;
	}

	.gb-shaving.s1 {
		right: 9%;
		bottom: 8%;
		transform: rotate(-18deg);
	}

	.gb-shaving.s2 {
		right: 15%;
		bottom: 5%;
		width: 1rem;
		transform: rotate(32deg);
		opacity: 0.85;
	}

	.gb-top {
		position: relative;
		z-index: 1;
		width: 100%;
		min-height: 12.6rem;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 1.15rem;
	}

	.gb-bunny {
		position: relative;
		width: 5rem;
		height: 5.8rem;
		margin-bottom: 0.35rem;
		flex: none;
	}

	.gb-bunny-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gb-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.gb-pencil {
		position: absolute;
		right: -0.9rem;
		bottom: 1.3rem;
		width: 0.42rem;
		height: 3.1rem;
		transform: rotate(28deg);
		border: 2px solid #b9862a;
		border-radius: 0.2rem;
		background: #f5c542;
	}

	.gb-pencil i {
		position: absolute;
		left: 50%;
		bottom: -0.55rem;
		width: 0;
		height: 0;
		transform: translateX(-50%);
		border-left: 0.28rem solid transparent;
		border-right: 0.28rem solid transparent;
		border-top: 0.52rem solid #e8c9a0;
	}

	.gb-bunny.hop {
		animation: gb-bunny-hop 560ms ease;
	}

	.gb-bunny.oops {
		animation: gb-bunny-oops 460ms ease;
	}

	@keyframes gb-bunny-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.85rem) scale(1.05);
		}
		65% {
			transform: translateY(0.08rem) scale(0.98);
		}
	}

	@keyframes gb-bunny-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.35rem) rotate(-5deg);
		}
		55% {
			transform: translateX(0.3rem) rotate(4deg);
		}
		80% {
			transform: translateX(-0.15rem) rotate(-2deg);
		}
	}

	.gb-easel {
		position: relative;
		padding-bottom: 1.9rem;
		margin-bottom: -1.9rem;
	}

	.gb-leg {
		position: absolute;
		bottom: 0;
		width: 0.55rem;
		height: 2.3rem;
		background: #a86a36;
		border: 2px solid #7f4a20;
		border-radius: 0.2rem;
		z-index: 0;
	}

	.gb-leg.l {
		left: 1.5rem;
		transform: rotate(13deg);
		transform-origin: top center;
	}

	.gb-leg.r {
		right: 1.5rem;
		transform: rotate(-13deg);
		transform-origin: top center;
	}

	.gb-card {
		width: 12.6rem;
		padding: 0.5rem 0.5rem 0.55rem;
		border: 4px solid #a86a36;
		border-radius: 0.9rem;
		background-color: #d9a05b;
		background-image: linear-gradient(rgba(255, 255, 255, 0.18), rgba(0, 0, 0, 0.08));
		box-shadow:
			0 0.4rem 0 #8a5228,
			0 0.7rem 1rem rgba(80, 50, 20, 0.25);
		transition:
			box-shadow 100ms ease,
			border-color 100ms ease;
	}

	.gb-card .shape-frame {
		width: 11rem;
		height: 11rem;
		border: 3px solid #f0dfc8;
		border-radius: 0.55rem;
		background-color: #fffaf0;
		transition:
			background-color 100ms ease,
			border-color 100ms ease;
	}

	.gb-card.good {
		border-color: #5fae62;
		box-shadow:
			0 0 0 0.25rem rgba(95, 174, 98, 0.35),
			0 0 1.5rem rgba(95, 174, 98, 0.75),
			0 0.4rem 0 #3f8f42;
	}

	.gb-card.good .shape-frame {
		background-color: #f0faea;
		border-color: #5fae62;
	}

	.gb-blocks {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 1.25rem;
		padding-top: 0.25rem;
	}

	.gb-option {
		position: relative;
		width: 5.2rem;
		height: 5.2rem;
		padding: 0;
		display: grid;
		place-items: center;
		border: 3px solid #a86a36;
		border-radius: 0.8rem;
		background-color: #e9b96e;
		background-image: linear-gradient(rgba(255, 255, 255, 0.28), rgba(120, 70, 25, 0.12));
		color: #5b3415;
		box-shadow:
			0 0.42rem 0 #8a5228,
			0 0.7rem 0.9rem rgba(80, 50, 20, 0.25);
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 100ms ease,
			box-shadow 100ms ease,
			background-color 100ms ease,
			border-color 100ms ease,
			color 100ms ease;
	}

	.gb-option::before {
		content: '';
		position: absolute;
		inset: 0.32rem;
		border: 2px solid rgba(138, 82, 40, 0.32);
		border-radius: 0.45rem;
		pointer-events: none;
	}

	.gb-option::after {
		content: '';
		position: absolute;
		inset: 0.6rem;
		border-radius: 0.3rem;
		background-image: repeating-linear-gradient(
			0deg,
			rgba(138, 82, 40, 0.14) 0 1px,
			transparent 1px 0.35rem
		);
		pointer-events: none;
	}

	.gb-option b {
		position: relative;
		z-index: 1;
		font-size: 2.3rem;
		font-weight: 900;
		line-height: 1;
		text-shadow: 0 0.08rem 0 rgba(255, 255, 255, 0.5);
	}

	.gb-option.good {
		background-color: #e6f7df;
		border-color: #5fae62;
		color: #2d6b32;
		box-shadow:
			0 0.42rem 0 #3f8f42,
			0 0 0 0.25rem rgba(95, 174, 98, 0.3);
		animation: gb-block-hop 460ms ease;
	}

	.gb-option.good b {
		text-shadow: none;
	}

	.gb-option.wrong {
		background-color: #fde7e5;
		border-color: #e4574f;
		color: #b93a34;
		box-shadow:
			0 0.42rem 0 #c94a44,
			0 0 0 0.25rem rgba(228, 87, 79, 0.25);
		animation: gb-block-shake 460ms ease;
	}

	.gb-option.wrong b {
		text-shadow: none;
	}

	.gb-option.good::after,
	.gb-option.wrong::after {
		opacity: 0.25;
	}

	.gb-option:disabled {
		cursor: default;
	}

	.gb-option:disabled:not(.good):not(.wrong) {
		opacity: 0.58;
	}

	@keyframes gb-block-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.45rem) scale(1.07);
		}
		70% {
			transform: translateY(0.1rem) scale(0.98);
		}
		100% {
			transform: translateY(0) scale(1);
		}
	}

	@keyframes gb-block-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-3deg);
		}
		45% {
			transform: translateX(0.3rem) rotate(3deg);
		}
		70% {
			transform: translateX(-0.18rem) rotate(-2deg);
		}
	}

	/* ── C — Shape-bot scanner ─────────────────────────────────────────────── */
	.sb-stage {
		position: relative;
		min-height: 20.5rem;
		padding: 1.15rem 0.9rem 1.2rem;
		border: 3px solid #b7cde6;
		background-color: #dbe8f7;
		background-image:
			linear-gradient(rgba(255, 255, 255, 0.35) 1px, transparent 1px),
			linear-gradient(90deg, rgba(255, 255, 255, 0.35) 1px, transparent 1px),
			linear-gradient(#e9f2fc 0%, #d2e2f4 72%, #aabed8 73%, #93aac9 100%);
		background-size:
			2.2rem 2.2rem,
			2.2rem 2.2rem,
			100% 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
	}

	.sb-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 0;
	}

	.sb-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 17%;
		border-top: 3px solid #7f97b6;
		background-color: #aabed8;
		background-image:
			repeating-linear-gradient(90deg, rgba(80, 100, 130, 0.18) 0 2px, transparent 2px 2.4rem),
			linear-gradient(#b9cbe2, #95accb);
	}

	.sb-pipe {
		position: absolute;
		background: #b7c6db;
		border: 2px solid #8a9db8;
		opacity: 0.75;
	}

	.sb-pipe.p1 {
		top: 0.85rem;
		left: 0;
		right: 0;
		height: 0.55rem;
		border-left: 0;
		border-right: 0;
	}

	.sb-pipe.p2 {
		top: 0.85rem;
		right: 7%;
		width: 0.55rem;
		height: 42%;
		border-top: 0;
	}

	.sb-lamp {
		position: absolute;
		top: 1.4rem;
		width: 2.5rem;
		height: 1.25rem;
		border: 2px solid #c99b2f;
		border-radius: 0 0 0.8rem 0.8rem;
		background: #ffd66e;
		box-shadow: 0 0.5rem 1.3rem rgba(255, 214, 110, 0.6);
		animation: sb-lamp-glow 3s ease-in-out infinite alternate;
	}

	.sb-lamp::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -1.1rem;
		width: 2px;
		height: 1rem;
		transform: translateX(-50%);
		background: #7f8fa8;
	}

	.sb-lamp.l1 {
		left: 8%;
	}

	.sb-lamp.l2 {
		left: 47%;
		animation-delay: -1s;
	}

	.sb-lamp.l3 {
		right: 8%;
		animation-delay: -2s;
	}

	@keyframes sb-lamp-glow {
		from {
			opacity: 0.72;
			box-shadow: 0 0.5rem 0.9rem rgba(255, 214, 110, 0.45);
		}
		to {
			opacity: 1;
			box-shadow: 0 0.5rem 1.6rem rgba(255, 214, 110, 0.8);
		}
	}

	.sb-gear {
		position: absolute;
		top: 3.4rem;
		right: 13%;
		font-size: 1.9rem;
		line-height: 1;
		color: #95aac8;
		animation: sb-gear-spin 9s linear infinite;
	}

	.sb-gear.g2 {
		top: 5.2rem;
		right: 20%;
		font-size: 1.25rem;
		animation-direction: reverse;
		animation-duration: 6s;
	}

	@keyframes sb-gear-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	.sb-factory {
		position: relative;
		z-index: 1;
		width: 100%;
		min-height: 12.4rem;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 1rem;
		padding-top: 0.6rem;
	}

	.sb-bot {
		position: relative;
		font-size: 1rem;
		width: 8.4em;
		height: 10.6em;
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
	}

	.sb-antenna {
		position: absolute;
		top: 0;
		left: 50%;
		width: 0.3em;
		height: 1.4em;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #8698b4;
	}

	.sb-antenna i {
		position: absolute;
		top: -0.55em;
		left: 50%;
		width: 0.85em;
		height: 0.85em;
		transform: translateX(-50%);
		border-radius: 50%;
		background-color: #ffd66e;
		border: 0.16em solid #b9862a;
		animation: sb-antenna-blink 1.9s ease-in-out infinite;
		transition:
			background-color 100ms ease,
			border-color 100ms ease,
			box-shadow 100ms ease;
	}

	@keyframes sb-antenna-blink {
		0%,
		100% {
			opacity: 1;
			box-shadow: 0 0 0.5em rgba(255, 214, 110, 0.85);
		}
		50% {
			opacity: 0.4;
			box-shadow: 0 0 0 rgba(255, 214, 110, 0);
		}
	}

	.sb-bot-head {
		position: relative;
		z-index: 1;
		width: 7em;
		height: 4.9em;
		display: grid;
		place-items: center;
		border: 3px solid #52627e;
		border-radius: 1.2em;
		background-color: #7f93b0;
		background-image: linear-gradient(rgba(255, 255, 255, 0.18), rgba(0, 0, 0, 0.1));
	}

	.sb-ear {
		position: absolute;
		top: 50%;
		width: 0.8em;
		height: 2em;
		margin-top: -1em;
		border: 2px solid #b93a34;
		border-radius: 0.35em;
		background: #e4574f;
	}

	.sb-ear.l {
		left: -1em;
	}

	.sb-ear.r {
		right: -1em;
	}

	.sb-bot-face {
		position: relative;
		width: 5.3em;
		height: 3em;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.9em;
		border: 2px solid #1d2438;
		border-radius: 0.9em;
		background-color: #2b3550;
		transition: background-color 100ms ease;
	}

	.sb-eye {
		width: 0.7em;
		height: 0.8em;
		border-radius: 50%;
		background-color: #9fe3ff;
		box-shadow: 0 0 0.5em rgba(159, 227, 255, 0.8);
		animation: sb-eye-blink 4s ease-in-out infinite;
		transition: background-color 100ms ease;
	}

	.sb-eye.l {
		margin-right: -0.3em;
	}

	.sb-eye.r {
		margin-left: -0.3em;
	}

	@keyframes sb-eye-blink {
		0%,
		44%,
		48%,
		100% {
			transform: scaleY(1);
		}
		46% {
			transform: scaleY(0.15);
		}
	}

	.sb-mouth {
		position: absolute;
		left: 50%;
		bottom: 0.5em;
		width: 1.6em;
		height: 0.28em;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #9fe3ff;
		opacity: 0.85;
		transition:
			background-color 100ms ease,
			border-color 100ms ease,
			height 100ms ease,
			width 100ms ease;
	}

	.sb-bot-body {
		position: relative;
		width: 6em;
		height: 5.5em;
		margin-top: -0.25em;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.28em;
		border: 3px solid #52627e;
		border-radius: 0.9em 0.9em 1.15em 1.15em;
		background-color: #9fb2cc;
		background-image: linear-gradient(rgba(255, 255, 255, 0.2), rgba(0, 0, 0, 0.1));
	}

	.sb-arm {
		position: absolute;
		top: 0.5em;
		width: 1.25em;
		height: 3.1em;
		border: 3px solid #52627e;
		border-radius: 0.6em;
		background: #7f93b0;
		transform-origin: top center;
		transition: transform 100ms ease;
	}

	.sb-arm::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.55em;
		width: 1.15em;
		height: 1.15em;
		transform: translateX(-50%);
		border: 2px solid #52627e;
		border-radius: 50%;
		background: #e4574f;
	}

	.sb-arm.l {
		left: -1.35em;
		transform: rotate(8deg);
	}

	.sb-arm.r {
		right: -1.35em;
		transform: rotate(-8deg);
	}

	.sb-screen {
		width: 4.3em;
		height: 2.75em;
		display: grid;
		place-items: center;
		border: 2px solid #e0b264;
		border-radius: 0.55em;
		background-color: #fff4d6;
		transition:
			background-color 100ms ease,
			border-color 100ms ease;
	}

	.sb-screen-num {
		font-size: 1.75em;
		font-weight: 900;
		line-height: 1;
		color: #4a342e;
		transition: color 100ms ease;
	}

	.sb-dots {
		display: flex;
		gap: 0.35em;
	}

	.sb-dots i {
		width: 0.36em;
		height: 0.36em;
		border-radius: 50%;
		background: #52627e;
		opacity: 0.7;
	}

	.sb-bot.scanning .sb-bot-head {
		animation: sb-bot-scan 420ms ease-in-out infinite alternate;
	}

	.sb-bot.scanning .sb-antenna i {
		animation-duration: 0.42s;
	}

	.sb-bot.green {
		animation: sb-bot-cheer 520ms ease;
	}

	.sb-bot.green .sb-bot-face {
		background-color: #1f4a2c;
		border-color: #14351c;
	}

	.sb-bot.green .sb-eye {
		background-color: #b9ffb0;
		box-shadow: 0 0 0.5em rgba(185, 255, 176, 0.9);
	}

	.sb-bot.green .sb-mouth {
		width: 1.5em;
		height: 0.62em;
		border-radius: 0 0 999px 999px;
		background: transparent;
		border-bottom: 0.26em solid #b9ffb0;
		opacity: 1;
	}

	.sb-bot.green .sb-screen {
		background-color: #dff5d8;
		border-color: #5fae62;
	}

	.sb-bot.green .sb-screen-num {
		color: #2d6b32;
	}

	.sb-bot.green .sb-arm.l {
		transform: rotate(152deg);
	}

	.sb-bot.green .sb-arm.r {
		transform: rotate(-152deg);
	}

	.sb-bot.green .sb-arm::after {
		background: #8bd98a;
		border-color: #3f8f42;
	}

	.sb-bot.green .sb-antenna i {
		background-color: #8bd98a;
		border-color: #3f8f42;
		box-shadow: 0 0 0.6em rgba(139, 217, 138, 0.9);
		animation: none;
	}

	.sb-bot.oops {
		animation: sb-bot-oops 460ms ease;
	}

	.sb-bot.oops .sb-bot-face {
		background-color: #6b1f22;
		border-color: #3f1416;
	}

	.sb-bot.oops .sb-eye {
		background-color: #ffd6d0;
		box-shadow: none;
	}

	.sb-bot.oops .sb-mouth {
		width: 1.05em;
		height: 1.05em;
		bottom: 0.36em;
		border-radius: 50%;
		background: transparent;
		border: 0.26em solid #ffd6d0;
		opacity: 1;
	}

	.sb-bot.oops .sb-screen {
		background-color: #fde7e5;
		border-color: #e4574f;
	}

	.sb-bot.oops .sb-screen-num {
		color: #b93a34;
	}

	@keyframes sb-bot-scan {
		from {
			transform: rotate(-2.5deg);
		}
		to {
			transform: rotate(2.5deg);
		}
	}

	@keyframes sb-bot-cheer {
		0% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.5rem) scale(1.04);
		}
		100% {
			transform: translateY(0) scale(1);
		}
	}

	@keyframes sb-bot-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.35rem) rotate(-3deg);
		}
		45% {
			transform: translateX(0.32rem) rotate(3deg);
		}
		70% {
			transform: translateX(-0.18rem) rotate(-2deg);
		}
	}

	.sb-conveyor {
		position: relative;
		width: 15rem;
		padding-bottom: 1.5rem;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.sb-tray {
		position: relative;
		z-index: 1;
		padding-bottom: 0.25rem;
	}

	.sb-card {
		width: 10.4rem;
		padding: 0.45rem;
		border: 4px solid #9fb2cc;
		border-radius: 1rem;
		background-color: #f4f8ff;
		background-image: linear-gradient(rgba(255, 255, 255, 0.6), rgba(170, 190, 215, 0.25));
		box-shadow:
			0 0.4rem 0 #879bb8,
			0 0.6rem 0.9rem rgba(50, 70, 100, 0.22);
		transition:
			box-shadow 100ms ease,
			border-color 100ms ease,
			background-color 100ms ease;
	}

	.sb-card .shape-frame {
		width: 9rem;
		height: 9rem;
		border: 3px solid #d5e0ef;
		border-radius: 0.7rem;
		background-color: #fffaf0;
		transition:
			background-color 100ms ease,
			border-color 100ms ease;
	}

	.sb-card.good {
		border-color: #5fae62;
		box-shadow:
			0 0 0 0.25rem rgba(95, 174, 98, 0.35),
			0 0 1.5rem rgba(95, 174, 98, 0.75),
			0 0.4rem 0 #3f8f42;
	}

	.sb-card.good .shape-frame {
		background-color: #f0faea;
		border-color: #5fae62;
	}

	.sb-belt {
		position: relative;
		z-index: 2;
		width: 100%;
		height: 1.15rem;
		border: 3px solid #4f6482;
		border-radius: 999px;
		background-color: #6f86a6;
		background-image: repeating-linear-gradient(90deg, #94a9c6 0 0.7rem, #6f86a6 0.7rem 1.4rem);
		background-size: 1.4rem 100%;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.25),
			0 0.25rem 0 #3f526e;
		animation: sb-belt-roll 0.75s linear infinite;
	}

	.sb-conveyor.paused .sb-belt {
		animation-play-state: paused;
	}

	.sb-legs {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1.2rem;
		pointer-events: none;
	}

	.sb-legs i {
		position: absolute;
		top: 0;
		width: 0.5rem;
		height: 1.2rem;
		border: 2px solid #4f6482;
		border-radius: 0.2rem;
		background: #6f86a6;
	}

	.sb-legs i:first-child {
		left: 1.5rem;
	}

	.sb-legs i:last-child {
		right: 1.5rem;
	}

	@keyframes sb-belt-roll {
		from {
			background-position: 0 0;
		}
		to {
			background-position: 1.4rem 0;
		}
	}

	.sb-conveyor.oops .sb-belt {
		animation-play-state: paused;
	}

	.sb-conveyor.oops .sb-card {
		border-color: #e4574f;
		background-color: #fde7e5;
		animation: sb-card-wobble 460ms ease;
	}

	@keyframes sb-card-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.3rem) rotate(-2deg);
		}
		55% {
			transform: translateX(0.28rem) rotate(2deg);
		}
		80% {
			transform: translateX(-0.15rem) rotate(-1deg);
		}
	}

	.sb-beam {
		position: absolute;
		top: 7%;
		bottom: 7%;
		left: 8%;
		width: 20%;
		z-index: 3;
		pointer-events: none;
		border-left: 2px solid #f5a623;
		border-right: 2px solid #f5a623;
		border-radius: 0.5rem;
		background: linear-gradient(
			90deg,
			rgba(255, 214, 110, 0),
			rgba(255, 214, 110, 0.8),
			rgba(255, 214, 110, 0)
		);
		box-shadow: 0 0 1rem rgba(245, 166, 35, 0.7);
		animation: sb-beam-sweep 420ms linear both;
	}

	@keyframes sb-beam-sweep {
		0% {
			left: 8%;
			opacity: 0.35;
		}
		20% {
			opacity: 1;
		}
		100% {
			left: 72%;
			opacity: 0.9;
		}
	}

	.sb-console {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		gap: 1rem;
	}

	.sb-option {
		position: relative;
		width: 5.2rem;
		height: 4.6rem;
		padding: 0.5rem 0 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.12rem;
		border: 3px solid #c9a36c;
		border-radius: 1rem;
		background-color: #fdf1dc;
		background-image: linear-gradient(rgba(255, 255, 255, 0.5), rgba(180, 140, 90, 0.1));
		color: #5b3415;
		box-shadow:
			0 0.42rem 0 #b08850,
			0 0.65rem 0.9rem rgba(80, 55, 25, 0.2);
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 100ms ease,
			box-shadow 100ms ease,
			background-color 100ms ease,
			border-color 100ms ease,
			color 100ms ease;
	}

	.sb-key-light {
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #ffd66e;
		border: 2px solid #c99b2f;
		box-shadow: 0 0 0.35rem rgba(255, 214, 110, 0.8);
		transition:
			background-color 100ms ease,
			border-color 100ms ease;
	}

	.sb-option b {
		font-size: 2.1rem;
		font-weight: 900;
		line-height: 1;
	}

	.sb-option.good {
		background-color: #e6f7df;
		border-color: #5fae62;
		color: #2d6b32;
		box-shadow:
			0 0.42rem 0 #3f8f42,
			0 0 0 0.25rem rgba(95, 174, 98, 0.3);
		animation: sb-key-pop 460ms ease;
	}

	.sb-option.good .sb-key-light {
		background: #8bd98a;
		border-color: #3f8f42;
	}

	.sb-option.wrong {
		background-color: #fde7e5;
		border-color: #e4574f;
		color: #b93a34;
		box-shadow:
			0 0.42rem 0 #c94a44,
			0 0 0 0.25rem rgba(228, 87, 79, 0.25);
		animation: sb-key-shake 460ms ease;
	}

	.sb-option.wrong .sb-key-light {
		background: #f4a3a3;
		border-color: #b93a34;
	}

	.sb-option:disabled {
		cursor: default;
	}

	.sb-option:disabled:not(.good):not(.wrong) {
		opacity: 0.58;
	}

	@keyframes sb-key-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(0.14rem) scale(0.95);
		}
		100% {
			transform: translateY(0) scale(1);
		}
	}

	@keyframes sb-key-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-3deg);
		}
		45% {
			transform: translateX(0.3rem) rotate(3deg);
		}
		70% {
			transform: translateX(-0.18rem) rotate(-2deg);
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

	/* ── Done panel ────────────────────────────────────────────────────────── */
	.stage[data-phase='done'] {
		min-height: 0;
		padding: 0.4rem 0.4rem 0.6rem;
		display: block;
		background: transparent;
		background-image: none;
		border-color: transparent;
	}

	.proto-done {
		position: relative;
		text-align: center;
		padding: 0.85rem 0.4rem 0.9rem;
	}

	.win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background-color: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.win-fruit {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.win-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.proto-done > p {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
	}

	/* ── Shared fruit tray ─────────────────────────────────────────────────── */
	.proto-tray {
		margin-top: 1rem;
		padding: 1rem 1.1rem 1.05rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: #fffdf7;
		box-shadow: 0 0.35rem 0.8rem rgba(150, 110, 60, 0.08);
	}

	.proto-tray h2 {
		margin: 0 0 0.6rem;
		font-size: 1rem;
	}

	.proto-tray h2 small {
		display: block;
		margin-top: 0.15rem;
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
		gap: 0.45rem;
		padding: 0.35rem 0.45rem;
		border-radius: 999px;
		background: #2c2420;
		color: #fff7ec;
		box-shadow:
			0 0.6rem 1.4rem rgba(40, 25, 10, 0.35),
			0 0 0 2px rgba(255, 247, 236, 0.16);
		font-size: 0.85rem;
		font-weight: 700;
		white-space: nowrap;
	}

	.proto-switcher-arrow {
		display: grid;
		place-items: center;
		width: 2.15rem;
		height: 2.15rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.16);
		color: #fff7ec;
		font: inherit;
		font-size: 1.1rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		transition: background 100ms ease;
	}

	.proto-switcher-arrow:hover,
	.proto-switcher-arrow:focus-visible {
		background: #f5a623;
		color: #2c2420;
		outline: none;
	}

	.proto-switcher-label {
		min-width: 9.5rem;
		max-width: 14rem;
		text-align: center;
		line-height: 1.2;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.proto-switcher-tabs {
		display: flex;
		gap: 0.25rem;
	}

	.proto-switcher-tab {
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.16);
		color: #fff7ec;
		font: inherit;
		font-size: 0.78rem;
		font-weight: 800;
		cursor: pointer;
		transition: background 100ms ease;
	}

	.proto-switcher-tab.active {
		background: #f5a623;
		color: #2c2420;
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 920px) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}
		.proto-state {
			position: static;
		}
	}

	@media (max-width: 640px) {
		.proto-shell {
			padding: 0.65rem 0.55rem 4.4rem;
		}
		.proto-tabs {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.45rem;
		}
		.proto-tab {
			padding: 0.5rem 0.6rem;
		}
		.proto-banner {
			padding: 0.95rem 0.95rem;
		}
		.proto-banner h1 {
			font-size: 1.4rem;
		}
		.proto-play-card {
			padding: 0.8rem 0.6rem 0.65rem;
		}
		.proto-title {
			font-size: 1.5rem;
		}
		.proto-hint-line {
			font-size: 0.8rem;
		}
		.side-helper {
			font-size: 0.78rem;
		}
		.proto-switcher {
			font-size: 0.72rem;
			gap: 0.3rem;
			padding: 0.28rem 0.35rem;
			max-width: calc(100vw - 0.6rem);
		}
		.proto-switcher-label {
			min-width: 0;
			max-width: 6.4rem;
			overflow: hidden;
			text-overflow: ellipsis;
		}
		.proto-switcher-arrow {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1rem;
		}
		.proto-switcher-tab {
			width: 1.55rem;
			height: 1.55rem;
			font-size: 0.7rem;
		}
		.cue-grid {
			grid-template-columns: repeat(5, minmax(0, 1fr));
			gap: 0.35rem;
		}

		/* A mobile */
		.sd-stage {
			min-height: 18.5rem;
			padding: 0.85rem 0.5rem 1rem;
			gap: 0.45rem;
		}
		.sd-sun {
			top: 0.5rem;
			right: 0.65rem;
			width: 2.8rem;
			height: 2.8rem;
		}
		.sd-cloud.c2 {
			right: 28%;
		}
		.sd-garden {
			min-height: 10.6rem;
		}
		.sd-bunny {
			left: 1%;
			bottom: 0.4rem;
			width: 4rem;
			height: 4.7rem;
		}
		.sd-bunny-hat {
			width: 2.7rem;
		}
		.sd-bunny-hat::before {
			width: 1.45rem;
			height: 0.9rem;
			top: -0.78rem;
		}
		.sd-bunny-can {
			display: none;
		}
		.sd-sign-wrap {
			padding-bottom: 1.6rem;
			margin-bottom: -1.6rem;
		}
		.sd-post {
			height: 1.9rem;
			width: 0.7rem;
		}
		.sd-card {
			width: 10.6rem;
			padding: 0.42rem;
			border-width: 3px;
		}
		.sd-card .shape-frame {
			width: 9.1rem;
			height: 9.1rem;
		}
		.sd-pots {
			gap: 0.85rem;
			padding-top: 1.6rem;
		}
		.sd-option {
			width: 4.7rem;
			height: 4.5rem;
		}
		.sd-option b {
			font-size: 2.1rem;
		}
		.sd-pot-bloom {
			top: -1.45rem;
			width: 1.3rem;
			height: 1.3rem;
		}
		.sd-pot-bloom i {
			box-shadow:
				0 -0.42rem 0 var(--petal),
				0.4rem -0.13rem 0 var(--petal),
				0.25rem 0.35rem 0 var(--petal),
				-0.25rem 0.35rem 0 var(--petal),
				-0.4rem -0.13rem 0 var(--petal);
		}
		.sd-pot-bloom::after {
			height: 0.7rem;
			top: 1.05rem;
		}

		/* B mobile */
		.gb-stage {
			min-height: 18.5rem;
			padding: 0.85rem 0.5rem 1rem;
			gap: 0.45rem;
		}
		.gb-window {
			left: 3%;
			top: 0.6rem;
			width: 4.1rem;
			height: 3.6rem;
			border-width: 4px;
		}
		.gb-shelf {
			top: 2.3rem;
			right: 3%;
			width: 5.6rem;
		}
		.gb-can {
			width: 1.1rem;
			height: 1.25rem;
		}
		.gb-can.c1 {
			left: 0.35rem;
		}
		.gb-can.c2 {
			left: 1.95rem;
		}
		.gb-can.c3 {
			left: 3.55rem;
		}
		.gb-lamp {
			left: 23%;
			top: 1.8rem;
			width: 2rem;
			height: 1.25rem;
		}
		.gb-ruler {
			left: 2%;
			bottom: 4%;
			width: 4.8rem;
		}
		.gb-top {
			min-height: 10.6rem;
			gap: 0.55rem;
		}
		.gb-bunny {
			width: 4.1rem;
			height: 4.8rem;
			margin-bottom: 0.25rem;
		}
		.gb-pencil {
			right: -0.65rem;
			bottom: 1rem;
			height: 2.5rem;
			width: 0.36rem;
		}
		.gb-easel {
			padding-bottom: 1.6rem;
			margin-bottom: -1.6rem;
		}
		.gb-leg {
			height: 1.9rem;
			width: 0.48rem;
		}
		.gb-leg.l {
			left: 1.2rem;
		}
		.gb-leg.r {
			right: 1.2rem;
		}
		.gb-card {
			width: 10.8rem;
			padding: 0.42rem;
			border-width: 3px;
		}
		.gb-card .shape-frame {
			width: 9.3rem;
			height: 9.3rem;
		}
		.gb-blocks {
			gap: 0.85rem;
		}
		.gb-option {
			width: 4.6rem;
			height: 4.6rem;
		}
		.gb-option b {
			font-size: 2rem;
		}

		/* C mobile */
		.sb-stage {
			min-height: 18.5rem;
			padding: 0.85rem 0.5rem 1rem;
			gap: 0.5rem;
		}
		.sb-lamp {
			top: 1.1rem;
			width: 1.9rem;
			height: 1rem;
		}
		.sb-lamp.l1 {
			left: 6%;
		}
		.sb-lamp.l3 {
			right: 6%;
		}
		.sb-gear {
			top: 2.6rem;
			right: 7%;
			font-size: 1.4rem;
		}
		.sb-gear.g2 {
			top: 4rem;
			right: 15%;
			font-size: 1rem;
		}
		.sb-pipe.p2 {
			display: none;
		}
		.sb-factory {
			min-height: 10.4rem;
			gap: 0.45rem;
			padding-top: 0.4rem;
		}
		.sb-bot {
			font-size: 0.76rem;
		}
		.sb-conveyor {
			width: 11rem;
			padding-bottom: 1.35rem;
		}
		.sb-card {
			width: 8.5rem;
			padding: 0.38rem;
			border-width: 3px;
		}
		.sb-card .shape-frame {
			width: 7.2rem;
			height: 7.2rem;
		}
		.sb-belt {
			height: 1rem;
		}
		.sb-console {
			gap: 0.85rem;
		}
		.sb-option {
			width: 4.6rem;
			height: 4.3rem;
		}
		.sb-option b {
			font-size: 1.85rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.proto-switcher-tab,
		.side-pip,
		.side-helper,
		.feedback,
		.stage,
		.stage *,
		.stage *::before,
		.stage *::after {
			animation: none !important;
			transition: none !important;
		}
		.side-burst,
		.side-spark {
			display: none;
		}
		.side-mark {
			opacity: 1 !important;
			transform: translate(-50%, -50%) !important;
		}
		.sb-beam {
			left: 42%;
			opacity: 0.85;
		}
	}
</style>
