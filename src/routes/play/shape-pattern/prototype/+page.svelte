<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Shape pattern redesign, round 1 (mechanics).
	 *
	 * Three genuinely different mechanics over the same four demo boards
	 * (levels 1, 4, 7, 10):
	 *   A Pattern train (pt-) — sunny station platform with a colourful train. Shown shapes
	 *     ride in carriages, an empty `?` carriage waits next, option shape tiles sit on the
	 *     platform. Tap the right shape: it fills the empty carriage green, the train puffs
	 *     and chugs one wheel-turn, 6 sparks, happy helper; wrong gives coral wobble + lock.
	 *   B Shape caterpillar (sc-) — sunny garden with a friendly segmented caterpillar. Shown
	 *     shapes ride on its body segments, the next segment is dotted `?`, option shape cards
	 *     sit on leaf tiles. Right fills the next segment green, the caterpillar wiggles and
	 *     parades, 6 sparks, bunny hop; wrong gives coral wobble + lock.
	 *   C Pattern bead string (pb-) — sunny craft table with a curved bead string, spool and
	 *     the shared bunny in a craft apron. Shown shapes are strung in a row, one empty bead
	 *     outline with `?`, option shape beads sit in a bowl. Right snaps onto the string
	 *     green, the string glows, 6 sparks, bunny hop; wrong gives coral wobble + lock.
	 *
	 * Uses only existing shp_* / shape_* / allLevels / correctTap / tryAgain messages and the
	 * shared ShapeArt + BunnyFace + Confetti + FruitArt art — no new art keys or messages.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ShapeId } from '#lib/color-shapes.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		fruitArtKey,
		isShapeMechanicKey,
		mechanicConfig,
		type ShapeMechanicConfig,
		type ShapeMechanicKey
	} from '#lib/shape-pattern-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import ShapeArt from '#lib/components/ShapeArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const HOLD_MS = 1040;
	const WRONG_MS = 900;
	const MECHANIC_ORDER: ShapeMechanicKey[] = ['A', 'B', 'C'];
	const SPARKS = [
		{ x: '-2.3rem', y: '-1.7rem', r: '-25deg', d: 0 },
		{ x: '2.1rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2.2rem', y: '1.4rem', r: '15deg', d: 80 },
		{ x: '2.3rem', y: '1.3rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.4rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.2rem', r: '-10deg', d: 55 }
	] as const;
	const SEG_COLORS = ['#8fcd63', '#7fc45a', '#99d66d', '#74bd52', '#a4dc7a'];
	const range = (n: number) => Array.from({ length: n }, (_, i) => i);

	const variant = page.url.searchParams.get('variant');
	let mechanic = $state<ShapeMechanicKey>(isShapeMechanicKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(mechanic));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/shape-pattern', { locale }));

	/** Same localization as the real page: shape_<shape> labels for buttons. */
	function shapeLabel(shape: ShapeId): string {
		if (shape === 'circle') return m.shape_circle();
		if (shape === 'square') return m.shape_square();
		if (shape === 'triangle') return m.shape_triangle();
		if (shape === 'star') return m.shape_star();
		return m.shape_heart();
	}

	const boardSummary = DEMO_BOARDS.map(
		(b) =>
			`Board ${b.id} Level ${b.level} · ${b.kind} · ${b.shown.join(' ')} ? → ${b.answer} · options ${b.options.join(', ')}`
	).join('; ');

	// ── Shared round state ─────────────────────────────────────────────────
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrong = $state<ShapeId | null>(null);
	let right = $state<ShapeId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const locked = $derived(done || feedback !== null);
	const promptText = $derived(m.shp_prompt());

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

	function start(): void {
		clearTimers();
		board = 0;
		pips = Array.from({ length: TOTAL_HONEY_PIPS }, () => false);
		done = false;
		feedback = null;
		wrong = null;
		right = null;
		misses = 0;
	}

	function attempt(shape: ShapeId): void {
		if (!alive || done || feedback !== null) return;
		if (shape === current.answer) {
			wrong = null;
			right = shape;
			feedback = 'correct';
			later(HOLD_MS, () => {
				pips = pips.map((filled, index) => (index === board ? true : filled));
				feedback = null;
				right = null;
				wrong = null;
				if (board + 1 >= DEMO_BOARDS.length) done = true;
				else board += 1;
			});
		} else {
			right = null;
			wrong = shape;
			feedback = 'wrong';
			misses += 1;
			later(WRONG_MS, () => {
				feedback = null;
				wrong = null;
			});
		}
	}

	// ── Dev switcher ───────────────────────────────────────────────────────
	function goVariant(key: ShapeMechanicKey): void {
		if (key !== mechanic) {
			mechanic = key;
			start();
		}
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}

	function cycleVariant(delta: number): void {
		const index = MECHANIC_ORDER.indexOf(mechanic);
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
		clearTimers();
	});

	// ── State panel ────────────────────────────────────────────────────────
	const statePanel = $derived.by(() => {
		const pickedRight = right !== null ? shapeLabel(right) : null;
		const pickedWrong = wrong !== null ? shapeLabel(wrong) : null;
		return {
			mechanic: active.label,
			board: `${done ? TOTAL_DEMO_BOARDS : board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done ? '—' : `${current.shown.join(' ')} ?`,
			progress: done || correct ? '1 / 1' : '0 / 1',
			choice: done
				? '—'
				: pickedRight !== null
					? `Picked ${pickedRight} ✓`
					: pickedWrong !== null
						? `Picked ${pickedWrong} · not next`
						: '—',
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

{#snippet sparks(extra: string)}
	<span class="sp-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="sp-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet winPanel(cfg: ShapeMechanicConfig)}
	<div class="proto-done sp-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="sp-win-art" aria-hidden="true">
			<span class="sp-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="sp-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="sp-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Shape pattern redesign round 1 (3 mechanics)</title>
</svelte:head>

<div class="proto-shell">
	<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Shape pattern — mechanics</h1>
		<p>
			Learning goal: <code>shp_desc</code>
			<strong data-prompt="desc">{m.shp_desc()}</strong>. Existing shape: prompt
			<code>shp_prompt</code>
			(<strong data-prompt="prompt">“{m.shp_prompt()}”</strong>), hint
			<code>shp_hint</code>
			(<strong data-prompt="hint">“{m.shp_hint()}”</strong>), title
			<code>shp_name</code>
			(<strong data-prompt="name">“{m.shp_name()}”</strong>) — a pattern row of shown shape stickers
			(<code>ShapeArt</code> yellow) plus an empty <code>?</code> slot, shape options, 3 honey
			pips, <code>correctTap</code> “{m.correctTap()}” with 6 sparks and a 1040 ms hold while the
			pip waits empty then fills, <code>tryAgain</code> “{m.tryAgain()}” with a coral wobble and a
			900 ms lock (misses counted, no fail state), Reset, and a Confetti win card with realistic
			apple + watermelon in a dashed wooden frame, 3 stars and Play again. 4 demo boards
			mirror the level ladder and every <code>pickShapeRounds</code> rule: {boardSummary}. Three
			genuinely different mechanics over the same boards:
			<strong>A Pattern train</strong> — sunny station platform with a colourful train; the shown
			shapes ride in carriages, an empty <code>?</code> carriage waits next and option shape tiles
			sit on the platform; tapping the right shape fills the empty carriage green, puffs and
			chugs one wheel-turn, 6 sparks and a happy helper; wrong wobbles coral and locks.
			<strong>B Shape caterpillar</strong> — sunny garden with a friendly segmented caterpillar;
			the shown shapes ride on its body segments, a dotted <code>?</code> segment waits next and
			option shape cards sit on leaf tiles; tapping the right shape fills the next segment green,
			the caterpillar wiggles and parades, 6 sparks and a bunny hop; wrong wobbles coral and
			locks.
			<strong>C Pattern bead string</strong> — sunny craft table with a curved bead string, spool
			and the shared bunny in a craft apron; the shown shapes are strung in a row, one empty bead
			outline with <code>?</code> waits next and option shape beads sit in a bowl; tapping the
			right bead snaps onto the string green, the string glows, 6 sparks and a bunny hop; wrong
			wobbles coral and locks. Only existing messages (<code>shp_*</code>, <code>shape_*</code>,
			<code>allLevels</code>, <code>correctTap</code>, <code>tryAgain</code>) and existing shared
			art (<code>ShapeArt</code> yellow shape stickers, <code>BunnyFace</code> happy,
			<code>Confetti</code> and <code>FruitArt</code> fruit.* stickers) are reused — no new art
			keys or messages; every carriage, caterpillar segment, bead, bowl and scene prop is pure
			CSS/HTML.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Shape pattern round 1 mechanics">
		{#each MECHANICS as item (item.key)}
			<button
				class="proto-tab"
				class:active={mechanic === item.key}
				type="button"
				role="tab"
				aria-selected={mechanic === item.key}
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
				<h2 class="proto-title">{m.shp_name()}</h2>
				<p class="sp-prompt">{promptText}</p>
				<p class="sp-hint">{m.shp_hint()}</p>
				<div class="sp-pips" aria-hidden="true">
					{#each pips as filled, index (index)}
						<span class="sp-pip" class:full={filled}></span>
					{/each}
				</div>
			{/if}

			{#if mechanic === 'A'}
				<!-- ── A — Pattern train ─────────────────────────────────────── -->
				<div
					class="sp-stage pt-stage"
					class:good={correct}
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={done ? String(TOTAL_DEMO_BOARDS) : String(board + 1)}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
					data-filled={correct ? 'true' : 'false'}
					data-level={current.level}
					data-kind={current.kind}
					data-shown={current.shown.join(' ')}
				>
					{#if done}
						{@render winPanel(active)}
					{:else}
						<div class="pt-scene" aria-hidden="true">
							<span class="pt-sun"></span>
							<span class="pt-cloud c1"></span>
							<span class="pt-cloud c2"></span>
							<span class="pt-hill h1"></span>
							<span class="pt-hill h2"></span>
							<span class="pt-station">
								<span class="pt-roof"></span>
								<span class="pt-wall"></span>
								<span class="pt-station-sign">SHAPE STATION</span>
								<span class="pt-station-window"></span>
							</span>
							<span class="pt-platform"></span>
						</div>
						<div
							class="pt-helper"
							class:hop={correct}
							class:oops={wrongActive}
							aria-hidden="true"
						>
							<span class="pt-helper-art"><BunnyFace emotion="happy" i={board} /></span>
							<span class="pt-cap"></span>
							<span class="pt-flag"><i></i></span>
						</div>
						<div class="pt-yard">
							<div class="pt-train" class:chug={correct} class:good={correct}>
								<span class="pt-loco" aria-hidden="true">
									<span class="pt-boiler"></span>
									<span class="pt-chimney"></span>
									<span class="pt-cab"><i></i></span>
									<span class="pt-buffer"></span>
									<i class="pt-wheel w1"></i>
									<i class="pt-wheel w2"></i>
									{#if correct}
										<span class="pt-puffs">
											<i class="pt-puff p1"></i>
											<i class="pt-puff p2"></i>
											<i class="pt-puff p3"></i>
										</span>
									{/if}
								</span>
								<div class="pt-carriages">
									{#each current.shown as shape, index (index)}
										<span
											class="pt-carriage"
											data-slot={index}
											data-shape={shape}
											aria-hidden="true"
										>
											<span class="pt-window"><ShapeArt {shape} color="yellow" i={index} /></span>
											<i class="pt-wheel wl"></i>
											<i class="pt-wheel wr"></i>
										</span>
									{/each}
									<span
										class="pt-carriage pt-next sp-next"
										class:filled={correct}
										data-slot={current.shown.length}
										data-filled={correct ? 'true' : 'false'}
										aria-hidden="true"
									>
										<span class="pt-window">
											{#if correct && right}
												<span class="sp-filled"
													><ShapeArt shape={right} color="yellow" i={current.shown.length} /></span
												>
											{:else}
												<span class="pt-q">?</span>
											{/if}
										</span>
										<i class="pt-wheel wl"></i>
										<i class="pt-wheel wr"></i>
									</span>
								</div>
							</div>
						</div>
						<div class="pt-options sp-options" role="group" aria-label={promptText}>
							{#each current.options as shape, index (shape)}
								<button
									class="shp-option pt-tile sp-option"
									class:good={right === shape}
									class:wrong={wrong === shape}
									type="button"
									data-option={shape}
									disabled={locked}
									aria-label={shapeLabel(shape)}
									onclick={() => attempt(shape)}
								>
									<span class="pt-tile-art"><ShapeArt {shape} color="yellow" i={index + 1} /></span>
									<span class="pt-tile-peg" aria-hidden="true"></span>
								</button>
							{/each}
						</div>
						{#if correct}
							{@render sparks('pt-burst')}
						{/if}
					{/if}
				</div>
			{:else if mechanic === 'B'}
				<!-- ── B — Shape caterpillar ─────────────────────────────────── -->
				<div
					class="sp-stage sc-stage"
					class:good={correct}
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={done ? String(TOTAL_DEMO_BOARDS) : String(board + 1)}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
					data-filled={correct ? 'true' : 'false'}
					data-level={current.level}
					data-kind={current.kind}
					data-shown={current.shown.join(' ')}
				>
					{#if done}
						{@render winPanel(active)}
					{:else}
						<div class="sc-scene" aria-hidden="true">
							<span class="sc-sun"></span>
							<span class="sc-cloud c1"></span>
							<span class="sc-cloud c2"></span>
							<span class="sc-hill h1"></span>
							<span class="sc-hill h2"></span>
							<span class="sc-grass"></span>
							{#each range(5) as f (f)}
								<span class="sc-flower f{f + 1}"><i></i></span>
							{/each}
							{#each range(3) as b (b)}
								<span class="sc-butterfly b{b + 1}"><i class="w1"></i><i class="w2"></i></span>
							{/each}
						</div>
						<div class="sc-garden">
							<div
								class="sc-bunny"
								class:hop={correct}
								class:oops={wrongActive}
								aria-hidden="true"
							>
								<span class="sc-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
							</div>
							<div
								class="sc-caterpillar"
								class:wiggle={correct}
								class:parade={correct}
								aria-hidden="true"
							>
								<span class="sc-head">
									<span class="sc-ant a1"></span>
									<span class="sc-ant a2"></span>
									<span class="sc-eye e1"><i></i></span>
									<span class="sc-eye e2"><i></i></span>
									<span class="sc-smile"></span>
									<span class="sc-cheek c1"></span>
									<span class="sc-cheek c2"></span>
								</span>
								<div class="sc-body">
									{#each current.shown as shape, index (index)}
										<span
											class="sc-seg"
											data-slot={index}
											data-shape={shape}
											style={`--c:${SEG_COLORS[index % SEG_COLORS.length]}`}
										>
											<span class="sc-seg-art"><ShapeArt {shape} color="yellow" i={index} /></span>
											<i class="sc-foot f1"></i>
											<i class="sc-foot f2"></i>
										</span>
									{/each}
									<span
										class="sc-seg sc-next sp-next"
										class:filled={correct}
										data-slot={current.shown.length}
										data-filled={correct ? 'true' : 'false'}
										style={`--c:${SEG_COLORS[current.shown.length % SEG_COLORS.length]}`}
									>
										<span class="sc-seg-art">
											{#if correct && right}
												<span class="sp-filled"
													><ShapeArt shape={right} color="yellow" i={current.shown.length} /></span
												>
											{:else}
												<span class="sc-q">?</span>
											{/if}
										</span>
										<i class="sc-foot f1"></i>
										<i class="sc-foot f2"></i>
									</span>
								</div>
							</div>
						</div>
						<div class="sc-options sp-options" role="group" aria-label={promptText}>
							{#each current.options as shape, index (shape)}
								<button
									class="shp-option sc-card sp-option"
									class:good={right === shape}
									class:wrong={wrong === shape}
									type="button"
									data-option={shape}
									disabled={locked}
									aria-label={shapeLabel(shape)}
									onclick={() => attempt(shape)}
								>
									<span class="sc-leaf" aria-hidden="true"></span>
									<span class="sc-card-art"><ShapeArt {shape} color="yellow" i={index + 1} /></span>
								</button>
							{/each}
						</div>
						{#if correct}
							{@render sparks('sc-burst')}
						{/if}
					{/if}
				</div>
			{:else}
				<!-- ── C — Pattern bead string ───────────────────────────────── -->
				<div
					class="sp-stage pb-stage"
					class:good={correct}
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={done ? String(TOTAL_DEMO_BOARDS) : String(board + 1)}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
					data-filled={correct ? 'true' : 'false'}
					data-level={current.level}
					data-kind={current.kind}
					data-shown={current.shown.join(' ')}
				>
					{#if done}
						{@render winPanel(active)}
					{:else}
						<div class="pb-scene" aria-hidden="true">
							<span class="pb-window"></span>
							<span class="pb-sun"></span>
							<span class="pb-table"></span>
							<span class="pb-shelf"><i class="pb-jar j1"></i><i class="pb-jar j2"></i></span>
							<span class="pb-scissors"></span>
							<span class="pb-spool"><i></i></span>
						</div>
						<div class="pb-room">
							<div
								class="pb-bunny"
								class:hop={correct}
								class:oops={wrongActive}
								aria-hidden="true"
							>
								<span class="pb-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
								<span class="pb-apron"></span>
							</div>
							<div class="pb-string" class:good={correct} class:glow={correct}>
								<svg
									class="pb-thread"
									viewBox="0 0 400 60"
									preserveAspectRatio="none"
									aria-hidden="true"
								>
									<path
										d="M4,34 Q60,10 130,30 T260,30 T396,24"
										fill="none"
										stroke="#c99a5b"
										stroke-width="3.2"
										stroke-linecap="round"
										stroke-dasharray="1 7"
									/>
								</svg>
								<div class="pb-beads">
									{#each current.shown as shape, index (index)}
										<span
											class="pb-bead"
											data-slot={index}
											data-shape={shape}
											aria-hidden="true"
										>
											<ShapeArt {shape} color="yellow" i={index} />
										</span>
									{/each}
									<span
										class="pb-bead pb-next sp-next"
										class:filled={correct}
										class:snap={correct}
										data-slot={current.shown.length}
										data-filled={correct ? 'true' : 'false'}
										aria-hidden="true"
									>
										{#if correct && right}
											<span class="sp-filled"
												><ShapeArt shape={right} color="yellow" i={current.shown.length} /></span
											>
										{:else}
											<span class="pb-q">?</span>
										{/if}
									</span>
								</div>
							</div>
							<div class="pb-bowl">
								<div class="pb-options sp-options" role="group" aria-label={promptText}>
									{#each current.options as shape, index (shape)}
										<button
											class="shp-option pb-bead-btn sp-option"
											class:good={right === shape}
											class:wrong={wrong === shape}
											type="button"
											data-option={shape}
											disabled={locked}
											aria-label={shapeLabel(shape)}
											onclick={() => attempt(shape)}
										>
											<span class="pb-bead-art"
												><ShapeArt {shape} color="yellow" i={index + 1} /></span
											>
										</button>
									{/each}
								</div>
							</div>
						</div>
						{#if correct}
							{@render sparks('pb-burst')}
						{/if}
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback sp-feedback"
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
					<dt>Equation</dt>
					<dd data-state="equation">{statePanel.equation}</dd>
				</div>
				<div>
					<dt data-state="progress-label">Continued</dt>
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

	<section class="proto-tray" aria-label="Shared fruit stickers reused in Shape pattern">
		<h2>
			Shared fruit stickers reused
			<small>
				10 approved realistic <code>fruit.*</code> stickers for the win frame + tray — no new art
				keys in this mechanics round; shapes reuse <code>ShapeArt</code> yellow stickers, the
				happy helper and bunny reuse <code>BunnyFace</code>, and every carriage, caterpillar
				segment, bead, bowl and scene prop is pure CSS/HTML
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
	<div class="proto-switcher" role="group" aria-label="Prototype mechanic switcher">
		<button
			class="proto-switcher-arrow"
			type="button"
			aria-label="Previous mechanic"
			onclick={() => cycleVariant(-1)}
		>
			←
		</button>
		<span class="proto-switcher-label">
			<strong>{mechanic}</strong> · {active.label}
		</span>
		<button
			class="proto-switcher-arrow"
			type="button"
			aria-label="Next mechanic"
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
		padding: 0.8rem 0.9rem 4.6rem;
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

	.proto-banner strong {
		color: var(--ink);
	}

	.proto-banner code {
		font-size: 0.85em;
		background: #f7ead4;
		padding: 0.05rem 0.3rem;
		border-radius: 0.3rem;
		overflow-wrap: anywhere;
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
			border-color 140ms ease,
			background-color 140ms ease,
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
		padding: 1.05rem 1.15rem 0.85rem;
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

	.sp-prompt {
		margin: 0.1rem 0 0.25rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 900;
		line-height: 1.18;
		letter-spacing: 0.01em;
		color: #5a3a1e;
	}

	.sp-hint {
		display: flex;
		align-items: center;
		justify-content: center;
		width: fit-content;
		max-width: 100%;
		margin: 0 auto 0.4rem;
		padding: 0.24rem 0.8rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a5f56;
		font-size: 0.82rem;
		font-weight: 700;
		text-align: center;
	}

	.sp-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.1rem auto 0.55rem;
		padding: 0.26rem 0.55rem;
		border-radius: 0.7rem;
		background: #f3dfbf;
		border: 1.5px dashed #d9b27c;
	}

	.sp-pip {
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		background-color: #fffaf0;
		clip-path: polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%);
		transition: background-color 180ms ease;
	}

	.sp-pip.full {
		background-color: #ffd66e;
	}

	.feedback.sp-feedback {
		min-height: 1.9rem;
		margin: 0.45rem 0 0.05rem;
		text-align: center;
		font-size: 1.35rem;
		font-weight: 800;
		color: transparent;
		transition: color 160ms ease;
	}

	.feedback.sp-feedback.good {
		color: #3f8f42;
	}

	.feedback.sp-feedback.retry {
		color: #d9534f;
	}

	/* ── Shared stage + options + sparks ──────────────────────────────────── */
	.sp-stage {
		position: relative;
		overflow: clip;
		border-radius: 1.3rem;
		isolation: isolate;
	}

	.sp-stage[data-phase='done'] {
		min-height: 0;
		padding: 0.3rem;
		background: transparent !important;
		border-color: transparent !important;
		box-shadow: none !important;
		overflow: visible;
	}

	.sp-options {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: flex-end;
	}

	.shp-option {
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		cursor: pointer;
		font: inherit;
		padding: 0;
		appearance: none;
		transition:
			transform 140ms ease,
			background-color 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.shp-option:disabled {
		cursor: default;
	}

	.shp-option.pt-tile.good,
	.shp-option.sc-card.good,
	.shp-option.pb-bead-btn.good,
	.shp-option.good {
		border-color: #5fae62;
		background-color: #e6f7df;
		background-image: none;
		box-shadow:
			0 0 0 3px #ffd66e,
			0 0.4rem 1rem rgba(245, 166, 35, 0.42);
		animation: sp-good-pop 0.5s ease;
	}

	.shp-option.pt-tile.wrong,
	.shp-option.sc-card.wrong,
	.shp-option.pb-bead-btn.wrong,
	.shp-option.wrong {
		border-color: #e4574f;
		background-color: #fde8e6;
		background-image: none;
		box-shadow: 0 0.22rem 0 #c9463f;
		animation: sp-wobble 0.45s ease;
	}

	@keyframes sp-good-pop {
		0% {
			transform: scale(0.94);
		}
		55% {
			transform: scale(1.07) rotate(-1.5deg);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes sp-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		18% {
			transform: translateX(-0.36rem) rotate(-2.6deg);
		}
		40% {
			transform: translateX(0.32rem) rotate(2.6deg);
		}
		64% {
			transform: translateX(-0.2rem) rotate(-1.6deg);
		}
		82% {
			transform: translateX(0.12rem) rotate(1deg);
		}
	}

	@keyframes sp-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.06, 0.96) rotate(-3deg);
		}
		68% {
			transform: translateY(0.05rem) scale(0.98, 1.02);
		}
	}

	@keyframes sp-oops {
		0%,
		100% {
			transform: rotate(0);
		}
		25% {
			transform: rotate(-7deg) translateY(0.08rem);
		}
		55% {
			transform: rotate(6deg);
		}
		80% {
			transform: rotate(-3deg);
		}
	}

	.pt-helper.hop,
	.sc-bunny.hop,
	.pb-bunny.hop {
		animation: sp-hop 0.6s ease;
	}

	.pt-helper.oops,
	.sc-bunny.oops,
	.pb-bunny.oops {
		animation: sp-oops 0.5s ease;
	}

	.sp-burst {
		position: absolute;
		left: 50%;
		top: 58%;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 9;
	}

	.sp-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 0.14rem;
		background: linear-gradient(135deg, #ffe38a, #f5a623);
		box-shadow: 0 0 0.35rem rgba(245, 166, 35, 0.85);
		opacity: 0;
		animation: sp-spark-fly 0.72s ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	@keyframes sp-spark-fly {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.4) rotate(0);
		}
		20% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(1.05) rotate(var(--rot));
		}
	}

	.sp-filled {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border-radius: inherit;
		background-color: #dff3d6;
	}

	.sp-filled :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		min-width: 0;
		min-height: 0;
	}

	.sp-next {
		border-style: dashed;
		background-color: #fffaf0;
	}

	.sp-next.filled {
		border-style: solid;
		border-color: #5fae62;
		background-color: #e6f7df;
		box-shadow:
			0 0 0 3px #ffd66e,
			0 0 0.75rem rgba(93, 168, 95, 0.65);
		animation: sp-fill-pop 0.45s ease;
	}

	@keyframes sp-fill-pop {
		0% {
			transform: scale(0.82);
		}
		60% {
			transform: scale(1.06);
		}
		100% {
			transform: scale(1);
		}
	}

	/* ══ A — Pattern train ══════════════════════════════════════════════════ */
	.pt-stage {
		padding: 0.55rem;
		border: 2px solid #b9d9ee;
		background: linear-gradient(
			180deg,
			#b5e3ff 0%,
			#d9f0ff 34%,
			#eef8e1 56%,
			#ecd9b6 74%,
			#e2c79b 100%
		);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.65);
	}

	.pt-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 0;
	}

	.pt-sun {
		position: absolute;
		top: 0.9rem;
		left: 7.7rem;
		width: clamp(2.3rem, 6vw, 3.1rem);
		aspect-ratio: 1;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 36%, #fff5c8, #ffd772 58%, #f6b94a 100%);
		box-shadow:
			0 0 0 0.45rem rgba(255, 224, 138, 0.36),
			0 0 1.5rem rgba(255, 200, 90, 0.6);
		animation: sp-sun-glow 4.5s ease-in-out infinite alternate;
	}

	@keyframes sp-sun-glow {
		from {
			box-shadow:
				0 0 0 0.36rem rgba(255, 224, 138, 0.32),
				0 0 1.1rem rgba(255, 200, 90, 0.5);
		}
		to {
			box-shadow:
				0 0 0 0.62rem rgba(255, 224, 138, 0.26),
				0 0 2.1rem rgba(255, 200, 90, 0.82);
		}
	}

	.pt-cloud,
	.sc-cloud {
		position: absolute;
		width: 4rem;
		height: 1.35rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		animation: sp-cloud-drift 7s ease-in-out infinite alternate;
	}

	.pt-cloud::before,
	.pt-cloud::after,
	.sc-cloud::before,
	.sc-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.pt-cloud::before,
	.sc-cloud::before {
		width: 1.8rem;
		height: 1.8rem;
		left: 0.5rem;
		top: -0.65rem;
	}

	.pt-cloud::after,
	.sc-cloud::after {
		width: 1.3rem;
		height: 1.3rem;
		right: 0.6rem;
		top: -0.45rem;
	}

	.pt-cloud.c1 {
		top: 1.1rem;
		left: 52%;
	}

	.pt-cloud.c2 {
		top: 2.9rem;
		right: 22%;
		width: 3.2rem;
		height: 1.1rem;
		animation-duration: 8.5s;
	}

	@keyframes sp-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.7rem);
		}
	}

	.pt-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		background: linear-gradient(180deg, #b7de8c, #8fc76a);
	}

	.pt-hill.h1 {
		width: 55%;
		height: 4.6rem;
		left: -8%;
		top: 5.2rem;
		transform: rotate(3deg);
	}

	.pt-hill.h2 {
		width: 48%;
		height: 3.8rem;
		right: -6%;
		top: 5.9rem;
		transform: rotate(-4deg);
		background: linear-gradient(180deg, #c4e59b, #96cc72);
	}

	.pt-station {
		position: absolute;
		top: 0.55rem;
		left: 0.7rem;
		width: 6.3rem;
		height: 3.3rem;
	}

	.pt-roof {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1.25rem;
		background: #e2695a;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
	}

	.pt-wall {
		position: absolute;
		left: 0.45rem;
		right: 0.45rem;
		top: 1.15rem;
		bottom: 0;
		background: #fff4dd;
		border: 1.5px solid #d9b27c;
		border-radius: 0.2rem 0.2rem 0.35rem 0.35rem;
	}

	.pt-station-sign {
		position: absolute;
		left: 50%;
		top: 1.02rem;
		transform: translateX(-50%);
		padding: 0.05rem 0.3rem;
		border-radius: 0.3rem;
		background: #5a3a1e;
		color: #fff6e2;
		font-size: 0.44rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		white-space: nowrap;
	}

	.pt-station-window {
		position: absolute;
		right: 0.85rem;
		bottom: 0.35rem;
		width: 0.75rem;
		height: 0.75rem;
		border-radius: 0.18rem;
		background: #bfe4ff;
		border: 1.5px solid #c99a5b;
	}

	.pt-platform {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 8.4rem;
		background: repeating-linear-gradient(
			180deg,
			#f0debc 0 0.5rem,
			#e6d0a6 0.5rem 0.62rem
		);
		border-top: 3px solid #d8b98a;
	}

	.pt-yard {
		position: relative;
		z-index: 1;
		padding: 3.35rem 0.3rem 0.25rem;
	}

	.pt-helper {
		position: absolute;
		top: 0.55rem;
		right: 0.75rem;
		width: 3.4rem;
		height: 3.4rem;
		z-index: 2;
	}

	.pt-helper-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pt-helper-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pt-cap {
		position: absolute;
		left: 50%;
		top: 0.12rem;
		transform: translateX(-50%);
		width: 1.9rem;
		height: 0.62rem;
		border-radius: 0.5rem 0.5rem 0.15rem 0.15rem;
		background: #3f6fb5;
		border: 1.5px solid #2c4f86;
	}

	.pt-cap::before {
		content: '';
		position: absolute;
		left: 0.2rem;
		right: 0.2rem;
		bottom: -0.26rem;
		height: 0.24rem;
		border-radius: 999px;
		background: #2c4f86;
	}

	.pt-flag {
		position: absolute;
		right: -0.35rem;
		bottom: 0.25rem;
		width: 0.15rem;
		height: 1.5rem;
		background: #8a6a4a;
		border-radius: 999px;
	}

	.pt-flag i {
		position: absolute;
		left: 0.12rem;
		top: 0.05rem;
		width: 1.05rem;
		height: 0.62rem;
		border-radius: 0.1rem 0.35rem 0.35rem 0.1rem;
		background: #f5a623;
		transform-origin: left center;
		animation: sp-flag-wave 1.8s ease-in-out infinite alternate;
	}

	@keyframes sp-flag-wave {
		from {
			transform: skewY(-4deg) rotate(-2deg);
		}
		to {
			transform: skewY(5deg) rotate(3deg);
		}
	}

	.pt-train {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.28rem;
		padding: 0 0.15rem 0.6rem;
	}

	.pt-train::after {
		content: '';
		position: absolute;
		left: 0.2rem;
		right: 0.2rem;
		bottom: 0.42rem;
		height: 0.28rem;
		border-radius: 999px;
		background: repeating-linear-gradient(
			90deg,
			#8a6a4a 0 0.55rem,
			#b99670 0.55rem 0.8rem
		);
	}

	.pt-train.chug {
		animation: sp-chug 0.55s ease;
	}

	@keyframes sp-chug {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.18rem) rotate(-0.4deg);
		}
		50% {
			transform: translateX(0.16rem) rotate(0.35deg);
		}
		75% {
			transform: translateX(-0.08rem);
		}
	}

	.pt-loco {
		position: relative;
		flex: 0 0 3.1rem;
		width: 3.1rem;
		height: 4.1rem;
	}

	.pt-boiler {
		position: absolute;
		left: 0;
		right: 0.35rem;
		bottom: 0.75rem;
		height: 1.75rem;
		border-radius: 0.55rem 0.4rem 0.35rem 0.35rem;
		background: linear-gradient(180deg, #ef8c3b, #d96f27);
		border: 2px solid #8a4420;
	}

	.pt-boiler::after {
		content: '';
		position: absolute;
		left: 0.3rem;
		top: 0.3rem;
		right: 0.4rem;
		height: 0.35rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.35);
	}

	.pt-cab {
		position: absolute;
		right: 0;
		bottom: 0.75rem;
		width: 1.55rem;
		height: 2.35rem;
		border-radius: 0.35rem 0.45rem 0.2rem 0.2rem;
		background: linear-gradient(180deg, #5aa9e6, #3f86c4);
		border: 2px solid #2c5f8f;
	}

	.pt-cab i {
		position: absolute;
		left: 0.28rem;
		top: 0.32rem;
		width: 0.68rem;
		height: 0.62rem;
		border-radius: 0.18rem;
		background: #d8f0ff;
		border: 1.5px solid #2c5f8f;
	}

	.pt-chimney {
		position: absolute;
		left: 0.55rem;
		bottom: 2.25rem;
		width: 0.62rem;
		height: 0.95rem;
		border-radius: 0.2rem 0.2rem 0.1rem 0.1rem;
		background: #4a342e;
	}

	.pt-chimney::before {
		content: '';
		position: absolute;
		left: -0.14rem;
		top: -0.16rem;
		right: -0.14rem;
		height: 0.3rem;
		border-radius: 0.25rem;
		background: #5a4038;
	}

	.pt-buffer {
		position: absolute;
		right: -0.12rem;
		bottom: 1.15rem;
		width: 0.28rem;
		height: 0.72rem;
		border-radius: 999px;
		background: #8a6a4a;
	}

	.pt-wheel {
		position: absolute;
		bottom: 0;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #f6d68f 0 28%, #b8863e 30% 62%, #6d4a22 64%);
		border: 2px solid #5a3a1e;
		z-index: 2;
	}

	.pt-wheel::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 18%;
		bottom: 18%;
		width: 2px;
		transform: translateX(-50%);
		background: #5a3a1e;
	}

	.pt-wheel::after {
		content: '';
		position: absolute;
		top: 50%;
		left: 18%;
		right: 18%;
		height: 2px;
		transform: translateY(-50%);
		background: #5a3a1e;
	}

	.pt-loco .pt-wheel.w1 {
		left: 0.3rem;
	}

	.pt-loco .pt-wheel.w2 {
		right: 0.35rem;
	}

	.pt-stage.good .pt-wheel {
		animation: sp-wheel-turn 0.72s linear;
	}

	@keyframes sp-wheel-turn {
		to {
			transform: rotate(360deg);
		}
	}

	.pt-puffs {
		position: absolute;
		left: 0.15rem;
		bottom: 3.1rem;
		width: 2.6rem;
		height: 2.2rem;
		pointer-events: none;
		z-index: 5;
	}

	.pt-puff {
		position: absolute;
		bottom: 0;
		left: 0.45rem;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #ffffff;
		opacity: 0;
		box-shadow: 0 0 0.2rem rgba(255, 255, 255, 0.85);
		animation: sp-puff-rise 0.85s ease-out both;
	}

	.pt-puff.p2 {
		left: 0.05rem;
		animation-delay: 0.08s;
		width: 0.5rem;
		height: 0.5rem;
	}

	.pt-puff.p3 {
		left: 0.8rem;
		animation-delay: 0.16s;
		width: 0.42rem;
		height: 0.42rem;
	}

	@keyframes sp-puff-rise {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.4);
		}
		25% {
			opacity: 0.95;
		}
		100% {
			opacity: 0;
			transform: translate(0.7rem, -2.1rem) scale(1.3);
		}
	}

	.pt-carriages {
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.26rem;
		flex: 1 1 auto;
		min-width: 0;
		max-width: 21.8rem;
	}

	.pt-carriage {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		max-width: 4.1rem;
		aspect-ratio: 0.92;
		background-color: #fffdf7;
		background-image: linear-gradient(180deg, #fffdf7, #f7e7c8);
		border: 2px solid #c99a5b;
		border-radius: 0.55rem 0.55rem 0.45rem 0.45rem;
		box-shadow: 0 0.22rem 0 #c99a5b;
		padding: 0.28rem;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.pt-carriage:nth-child(3n + 1) {
		background-image: linear-gradient(180deg, #fffdf7, #ffe6d6);
		border-color: #e0977e;
	}

	.pt-carriage:nth-child(3n + 2) {
		background-image: linear-gradient(180deg, #fffdf7, #e0f0fb);
		border-color: #8fbfe0;
	}

	.pt-carriage:nth-child(3n) {
		background-image: linear-gradient(180deg, #fffdf7, #e4f3d9);
		border-color: #94c47e;
	}

	.pt-window {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border-radius: 0.35rem;
		background-color: #fffaf0;
		border: 1.5px solid rgba(150, 110, 60, 0.35);
		overflow: hidden;
	}

	.pt-window :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		min-width: 0;
		min-height: 0;
	}

	.pt-q,
	.sc-q,
	.pb-q {
		font-size: 1.7rem;
		font-weight: 900;
		color: #b07a3a;
		line-height: 1;
	}

	.pt-next,
	.sc-next,
	.pb-next {
		border-style: dashed;
		border-color: #b98e5a;
		background-color: #fffaf0;
		background-image: none;
	}

	.pt-next {
		box-shadow: none;
	}

	.pt-carriage.pt-next {
		border-style: dashed;
		border-color: #b98e5a;
		background-color: #fffaf0;
		background-image: none;
		box-shadow: none;
	}

	.pt-carriage.pt-next.filled {
		border-style: solid;
		border-color: #5fae62;
		background-color: #e6f7df;
		box-shadow:
			0 0 0 3px #ffd66e,
			0 0 0.75rem rgba(93, 168, 95, 0.65);
		animation: sp-fill-pop 0.45s ease;
	}

	.pt-carriage .pt-wheel {
		width: 0.72rem;
		height: 0.72rem;
		bottom: -0.42rem;
		border-width: 1.5px;
	}

	.pt-carriage .pt-wheel.wl {
		left: 14%;
	}

	.pt-carriage .pt-wheel.wr {
		right: 14%;
	}

	.pt-next.filled .pt-window {
		background-color: #dff3d6;
		border-color: #5fae62;
	}

	.pt-tile {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.1rem;
		height: 4.1rem;
		padding: 0.38rem;
		border-radius: 0.9rem;
		border: 2px solid #c99a5b;
		background-color: #fffdf7;
		background-image: linear-gradient(180deg, #fffdf7, #f7e7c8);
		box-shadow: 0 0.24rem 0 #c99a5b;
	}

	.pt-tile-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pt-tile-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pt-tile-peg {
		position: absolute;
		bottom: 0.18rem;
		left: 50%;
		transform: translateX(-50%);
		width: 0.5rem;
		height: 0.12rem;
		border-radius: 999px;
		background: rgba(150, 110, 60, 0.4);
	}

	.pt-options {
		gap: 0.75rem;
		padding: 0.55rem 0.4rem 0.35rem;
	}

	/* ══ B — Shape caterpillar ══════════════════════════════════════════════ */
	.sc-stage {
		padding: 0.55rem;
		border: 2px solid #cfe7c0;
		background: linear-gradient(
			180deg,
			#b5e3ff 0%,
			#d6f0ff 38%,
			#eef9e2 56%,
			#c3e79b 74%,
			#9fd37a 100%
		);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.65);
	}

	.sc-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 0;
	}

	.sc-sun {
		position: absolute;
		top: 0.8rem;
		left: 0.95rem;
		width: clamp(2.4rem, 6.2vw, 3.3rem);
		aspect-ratio: 1;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 36%, #fff5c8, #ffd772 58%, #f6b94a 100%);
		box-shadow:
			0 0 0 0.45rem rgba(255, 224, 138, 0.36),
			0 0 1.5rem rgba(255, 200, 90, 0.6);
		animation: sp-sun-glow 4.5s ease-in-out infinite alternate;
	}

	.sc-cloud.c1 {
		top: 1.3rem;
		left: 30%;
	}

	.sc-cloud.c2 {
		top: 2.8rem;
		right: 20%;
		width: 3.1rem;
		height: 1.1rem;
		animation-duration: 8.2s;
	}

	.sc-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		background: linear-gradient(180deg, #b7de8c, #8fc76a);
	}

	.sc-hill.h1 {
		width: 56%;
		height: 4.8rem;
		left: -8%;
		top: 5rem;
		transform: rotate(3deg);
	}

	.sc-hill.h2 {
		width: 48%;
		height: 4rem;
		right: -6%;
		top: 5.7rem;
		transform: rotate(-4deg);
		background: linear-gradient(180deg, #c4e59b, #96cc72);
	}

	.sc-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 8rem;
		background: linear-gradient(180deg, #a8d97e, #86c45f);
		border-radius: 50% 50% 0 0 / 1.1rem 1.1rem 0 0;
		border-top: 2px solid #93ce6c;
	}

	.sc-flower {
		position: absolute;
		width: 0.9rem;
		height: 0.9rem;
	}

	.sc-flower i {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd66e 0 28%, #f08aa0 30% 68%, transparent 70%);
		transform-origin: center bottom;
		animation: sp-flower-sway 2.8s ease-in-out infinite alternate;
	}

	.sc-flower.f1 {
		left: 6%;
		bottom: 5.6rem;
	}

	.sc-flower.f2 {
		left: 22%;
		bottom: 2.4rem;
		width: 0.72rem;
		height: 0.72rem;
	}

	.sc-flower.f3 {
		right: 8%;
		bottom: 5rem;
	}

	.sc-flower.f4 {
		right: 24%;
		bottom: 2rem;
		width: 0.75rem;
		height: 0.75rem;
	}

	.sc-flower.f5 {
		left: 48%;
		bottom: 1.4rem;
		width: 0.68rem;
		height: 0.68rem;
	}

	@keyframes sp-flower-sway {
		from {
			transform: rotate(-8deg);
		}
		to {
			transform: rotate(9deg);
		}
	}

	.sc-butterfly {
		position: absolute;
		width: 1.05rem;
		height: 0.85rem;
		animation: sp-butterfly-flutter 5s ease-in-out infinite alternate;
	}

	.sc-butterfly i {
		position: absolute;
		top: 0;
		width: 0.5rem;
		height: 0.72rem;
		border-radius: 60% 60% 50% 50%;
		background: #f5a623;
		transform-origin: 100% 60%;
		animation: sp-wing-flap 0.55s ease-in-out infinite alternate;
	}

	.sc-butterfly i.w1 {
		left: 0;
	}

	.sc-butterfly i.w2 {
		right: 0;
		transform-origin: 0 60%;
		background: #f08aa0;
	}

	.sc-butterfly.b1 {
		left: 18%;
		top: 4.7rem;
	}

	.sc-butterfly.b2 {
		right: 12%;
		top: 5.6rem;
		animation-duration: 6.2s;
		animation-delay: -1.5s;
	}

	.sc-butterfly.b3 {
		left: 52%;
		top: 3.4rem;
		animation-duration: 4.4s;
		animation-delay: -0.8s;
	}

	@keyframes sp-butterfly-flutter {
		from {
			transform: translate(0, 0);
		}
		to {
			transform: translate(0.7rem, -0.5rem);
		}
	}

	@keyframes sp-wing-flap {
		from {
			transform: scaleX(1);
		}
		to {
			transform: scaleX(0.45);
		}
	}

	.sc-garden {
		position: relative;
		z-index: 1;
		padding: 2.7rem 0.2rem 0.25rem;
	}

	.sc-bunny {
		position: absolute;
		top: 0.25rem;
		right: 0.75rem;
		width: 3.2rem;
		height: 3.2rem;
		z-index: 2;
	}

	.sc-bunny-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sc-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sc-caterpillar {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.16rem;
		padding: 0.2rem 0.15rem 0.55rem;
	}

	.sc-caterpillar.wiggle {
		animation: sp-wiggle 0.7s ease;
	}

	@keyframes sp-wiggle {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-1.2deg);
		}
		40% {
			transform: translateX(0.26rem) rotate(1deg);
		}
		60% {
			transform: translateX(-0.18rem) rotate(-0.7deg);
		}
		80% {
			transform: translateX(0.12rem) rotate(0.4deg);
		}
	}

	.sc-head {
		position: relative;
		flex: 0 0 3.1rem;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #b7e38a, #7fbf58 72%);
		border: 2px solid #5c9440;
		box-shadow: inset -0.2rem -0.25rem 0 rgba(50, 100, 30, 0.18);
		align-self: center;
	}

	.sc-ant {
		position: absolute;
		top: -0.75rem;
		width: 0.16rem;
		height: 1rem;
		border-radius: 999px;
		background: #5c9440;
	}

	.sc-ant.a1 {
		left: 0.8rem;
		transform: rotate(-22deg);
	}

	.sc-ant.a2 {
		right: 0.8rem;
		transform: rotate(22deg);
	}

	.sc-eye {
		position: absolute;
		top: 0.95rem;
		width: 0.55rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #ffffff;
		border: 1.5px solid #4a342e;
	}

	.sc-eye.e1 {
		left: 0.68rem;
	}

	.sc-eye.e2 {
		right: 0.68rem;
	}

	.sc-eye i {
		position: absolute;
		left: 50%;
		top: 52%;
		width: 0.24rem;
		height: 0.24rem;
		border-radius: 50%;
		background: #4a342e;
		transform: translate(-50%, -50%);
	}

	.sc-smile {
		position: absolute;
		left: 50%;
		bottom: 0.62rem;
		width: 0.92rem;
		height: 0.46rem;
		transform: translateX(-50%);
		border-bottom: 0.16rem solid #4a342e;
		border-radius: 0 0 50% 50%;
	}

	.sc-cheek {
		position: absolute;
		top: 1.62rem;
		width: 0.42rem;
		height: 0.28rem;
		border-radius: 50%;
		background: rgba(244, 163, 163, 0.8);
	}

	.sc-cheek.c1 {
		left: 0.35rem;
	}

	.sc-cheek.c2 {
		right: 0.35rem;
	}

	.sc-body {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.18rem;
		flex: 1 1 auto;
		min-width: 0;
	}

	.sc-seg {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		max-width: 4rem;
		aspect-ratio: 1;
		border-radius: 50%;
		background-color: var(--c, #8fcd63);
		border: 2px solid #5c9440;
		box-shadow:
			inset -0.18rem -0.22rem 0 rgba(50, 100, 30, 0.16),
			0 0.2rem 0 rgba(60, 110, 40, 0.28);
		display: grid;
		place-items: center;
		padding: 0.25rem;
	}

	.sc-seg-art {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		background-color: #fffaf0;
		border: 1.5px solid rgba(150, 110, 60, 0.28);
		overflow: hidden;
	}

	.sc-seg-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		min-width: 0;
		min-height: 0;
	}

	.sc-next {
		border-style: dashed;
		border-color: #b98e5a;
		background-color: #fffaf0;
		box-shadow: none;
	}

	.sc-next.filled .sc-seg-art {
		background-color: #dff3d6;
		border-color: #5fae62;
	}

	.sc-foot {
		position: absolute;
		bottom: -0.36rem;
		width: 0.55rem;
		height: 0.38rem;
		border-radius: 50%;
		background: #5c9440;
	}

	.sc-foot.f1 {
		left: 22%;
	}

	.sc-foot.f2 {
		right: 22%;
	}

	.sc-card {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.1rem;
		height: 4.1rem;
		padding: 0.36rem;
		border-radius: 0.95rem;
		border: 2px solid #c99a5b;
		background-color: #fffdf7;
		background-image: linear-gradient(180deg, #fffdf7, #f7e7c8);
		box-shadow: 0 0.24rem 0 #c99a5b;
	}

	.sc-card-art {
		position: relative;
		z-index: 1;
		display: block;
		width: 100%;
		height: 100%;
	}

	.sc-card-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sc-leaf {
		position: absolute;
		left: 50%;
		bottom: -0.38rem;
		width: 2.3rem;
		height: 0.95rem;
		transform: translateX(-50%) rotate(-4deg);
		border-radius: 0 70% 0 70%;
		background: linear-gradient(135deg, #8fd06a, #63a84a);
		border: 1.5px solid #4c8a39;
		z-index: 0;
	}

	.sc-options {
		gap: 0.85rem;
		padding: 0.9rem 0.4rem 0.45rem;
	}

	/* ══ C — Pattern bead string ════════════════════════════════════════════ */
	.pb-stage {
		padding: 0.55rem;
		border: 2px solid #f0d7b4;
		background: linear-gradient(
			180deg,
			#bfe6ff 0%,
			#e6f4ff 30%,
			#fff4dd 46%,
			#f6e3bf 70%,
			#e7c99b 100%
		);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.65);
	}

	.pb-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 0;
	}

	.pb-window {
		position: absolute;
		top: 0.5rem;
		left: 0.45rem;
		width: 6rem;
		height: 3.1rem;
		border-radius: 0.6rem;
		border: 3px solid #c99a5b;
		background: linear-gradient(180deg, #c9ecff, #eaf8ff 65%, #d8f0c4);
		box-shadow: inset 0 0 0 0.2rem #fff7e6;
	}

	.pb-window::before,
	.pb-window::after {
		content: '';
		position: absolute;
		background: #c99a5b;
		opacity: 0.75;
	}

	.pb-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 2px;
		transform: translateX(-50%);
	}

	.pb-window::after {
		top: 50%;
		left: 0;
		right: 0;
		height: 2px;
		transform: translateY(-50%);
	}

	.pb-sun {
		position: absolute;
		top: 1.15rem;
		left: 1.35rem;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 36%, #fff5c8, #ffd772 58%, #f6b94a 100%);
		box-shadow: 0 0 1.1rem rgba(255, 200, 90, 0.6);
		animation: sp-sun-glow 4.5s ease-in-out infinite alternate;
	}

	.pb-table {
		position: absolute;
		left: 0;
		right: 0;
		top: 3.3rem;
		bottom: 0;
		background: repeating-linear-gradient(
			180deg,
			#e9c894 0 0.6rem,
			#dfb97f 0.6rem 0.72rem
		);
		border-top: 3px solid #c99a5b;
	}

	.pb-shelf {
		position: absolute;
		top: 0.6rem;
		right: 0.7rem;
		width: 4.3rem;
		height: 0.35rem;
		border-radius: 999px;
		background: #c99a5b;
		box-shadow: 0 0.16rem 0 rgba(150, 100, 50, 0.3);
	}

	.pb-jar {
		position: absolute;
		bottom: 0.3rem;
		width: 0.7rem;
		height: 0.9rem;
		border-radius: 0.2rem 0.2rem 0.35rem 0.35rem;
		border: 1.5px solid rgba(90, 60, 30, 0.35);
		background: #f08aa0;
	}

	.pb-jar.j1 {
		left: 0.3rem;
		background: #8fd0a4;
	}

	.pb-jar.j2 {
		right: 0.45rem;
		background: #8fbfe6;
	}

	.pb-spool {
		position: absolute;
		top: 1.5rem;
		right: 0.9rem;
		width: 2.2rem;
		height: 2.2rem;
		z-index: 1;
	}

	.pb-spool::before,
	.pb-spool::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		height: 0.42rem;
		border-radius: 0.22rem;
		background: #c99a5b;
		border: 1.5px solid #9a6f3a;
	}

	.pb-spool::before {
		top: 0;
	}

	.pb-spool::after {
		bottom: 0;
	}

	.pb-spool i {
		position: absolute;
		left: 0.32rem;
		right: 0.32rem;
		top: 0.4rem;
		bottom: 0.4rem;
		border-radius: 0.3rem;
		background: repeating-linear-gradient(90deg, #f5a623 0 0.14rem, #ffd66e 0.14rem 0.28rem);
		animation: sp-spool-turn 3.6s ease-in-out infinite alternate;
	}

	@keyframes sp-spool-turn {
		from {
			transform: translateX(-0.12rem);
		}
		to {
			transform: translateX(0.12rem);
		}
	}

	.pb-scissors {
		position: absolute;
		top: 2.85rem;
		left: 1.15rem;
		width: 2.1rem;
		height: 0.85rem;
		z-index: 1;
		animation: sp-tool-sway 3.2s ease-in-out infinite alternate;
	}

	.pb-scissors::before,
	.pb-scissors::after {
		content: '';
		position: absolute;
		top: 0;
		width: 1.05rem;
		height: 0.34rem;
		border-radius: 999px;
		background: #9aa7b5;
		border: 1.5px solid #6c7885;
	}

	.pb-scissors::before {
		left: 0;
		transform: rotate(-16deg);
	}

	.pb-scissors::after {
		right: 0;
		transform: rotate(16deg);
	}

	@keyframes sp-tool-sway {
		from {
			transform: rotate(-4deg);
		}
		to {
			transform: rotate(4deg);
		}
	}

	.pb-room {
		position: relative;
		z-index: 1;
		padding: 3.55rem 0.2rem 0.3rem;
	}

	.pb-bunny {
		position: absolute;
		top: 0.35rem;
		left: 6.95rem;
		width: 3.2rem;
		height: 3.2rem;
		z-index: 2;
	}

	.pb-bunny-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pb-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pb-apron {
		position: absolute;
		left: 50%;
		bottom: 0.12rem;
		width: 1.8rem;
		height: 1.25rem;
		transform: translateX(-50%);
		border-radius: 0.35rem 0.35rem 0.65rem 0.65rem;
		background: linear-gradient(180deg, #f08aa0, #e26986);
		border: 1.5px solid #b94f6b;
		box-shadow: inset 0 0.22rem 0 rgba(255, 255, 255, 0.35);
	}

	.pb-apron::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.42rem;
		width: 0.55rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 0 0 0.3rem 0.3rem;
		background: #fff4e2;
		border: 1px solid #b94f6b;
		border-top: 0;
	}

	.pb-string {
		position: relative;
		padding: 0.35rem 0.35rem 0.4rem;
		margin: 0 0.2rem 0.2rem;
		border-radius: 1rem;
		transition: box-shadow 110ms ease;
	}

	.pb-string.glow,
	.pb-stage.good .pb-string {
		box-shadow:
			0 0 0 2px rgba(255, 214, 110, 0.75),
			0 0 1.1rem rgba(255, 200, 90, 0.55);
	}

	.pb-thread {
		position: absolute;
		left: 0.2rem;
		top: 0.35rem;
		width: calc(100% - 0.4rem);
		height: calc(100% - 0.4rem);
		overflow: visible;
		pointer-events: none;
	}

	.pb-stage.good .pb-thread {
		animation: sp-string-glow 0.75s ease;
	}

	.pb-stage.good .pb-thread path {
		stroke: #ffd66e;
		stroke-width: 4;
		filter: drop-shadow(0 0 4px rgba(255, 200, 90, 0.95));
	}

	@keyframes sp-string-glow {
		0% {
			filter: drop-shadow(0 0 0 rgba(255, 200, 90, 0));
		}
		40% {
			filter: drop-shadow(0 0 8px rgba(255, 200, 90, 0.95));
		}
		100% {
			filter: drop-shadow(0 0 4px rgba(255, 200, 90, 0.6));
		}
	}

	.pb-beads {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.42rem;
		padding: 0.15rem 0;
	}

	.pb-bead {
		flex: 1 1 0;
		min-width: 0;
		max-width: 3.5rem;
		aspect-ratio: 1;
		border-radius: 50%;
		display: grid;
		place-items: center;
		padding: 0.3rem;
		background-color: #fffaf0;
		border: 2px solid #c99a5b;
		box-shadow: 0 0.2rem 0 #c99a5b;
	}

	.pb-bead :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		min-width: 0;
		min-height: 0;
	}

	.pb-next {
		border-style: dashed;
		box-shadow: none;
	}

	.pb-next.filled {
		background-color: #e6f7df;
		animation: sp-snap 0.45s ease;
	}

	@keyframes sp-snap {
		0% {
			transform: scale(0.7);
		}
		55% {
			transform: scale(1.09);
		}
		100% {
			transform: scale(1);
		}
	}

	.pb-bowl {
		position: relative;
		margin: 0.1rem auto 0;
		width: fit-content;
		max-width: 100%;
		padding: 0.55rem 0.8rem 0.5rem;
		border-radius: 0.9rem 0.9rem 2.1rem 2.1rem;
		background: linear-gradient(180deg, #fffdf7, #f3e0bc);
		border: 2px solid #c99a5b;
		box-shadow:
			inset 0 -0.35rem 0 rgba(160, 110, 60, 0.14),
			0 0.25rem 0 #c99a5b;
	}

	.pb-options {
		gap: 0.65rem;
	}

	.pb-bead-btn {
		display: grid;
		place-items: center;
		width: 4rem;
		height: 4rem;
		padding: 0.4rem;
		border-radius: 50%;
		border: 2px solid #c99a5b;
		background-color: #fffaf0;
		background-image: radial-gradient(circle at 35% 30%, #fffdf7, #f7e7c8);
		box-shadow: 0 0.22rem 0 #c99a5b;
	}

	.pb-bead-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pb-bead-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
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
	.proto-done {
		position: relative;
		text-align: center;
		padding: 0.85rem 0.4rem 0.9rem;
	}

	.sp-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.sp-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.sp-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sp-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.sp-win-stars span:nth-child(2) {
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
		gap: 0.5rem;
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
		transition: background 140ms ease;
	}

	.proto-switcher-arrow:hover,
	.proto-switcher-arrow:focus-visible {
		background: #f5a623;
		color: #2c2420;
		outline: none;
	}

	.proto-switcher-label {
		min-width: 12rem;
		text-align: center;
		line-height: 1.2;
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
			padding: 0.65rem 0.6rem 4.6rem;
		}

		.proto-banner {
			padding: 0.9rem 0.95rem;
		}

		.proto-banner h1 {
			font-size: 1.4rem;
		}

		.proto-tabs {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.45rem;
			margin: 0.7rem 0;
		}

		.proto-tab {
			padding: 0.5rem 0.6rem;
		}

		.proto-play-card {
			padding: 0.85rem 0.62rem 0.75rem;
			border-width: 2px;
		}

		.proto-title {
			font-size: 1.45rem;
		}

		.sp-prompt {
			font-size: 1.5rem;
		}

		.sp-hint {
			font-size: 0.74rem;
			padding: 0.22rem 0.62rem;
		}

		.sp-pips {
			margin-bottom: 0.45rem;
		}

		.sp-pip {
			width: 1.25rem;
			height: 1.25rem;
		}

		.feedback.sp-feedback {
			font-size: 1.2rem;
			min-height: 1.7rem;
		}

		.sp-stage {
			border-radius: 1.1rem;
		}

		.pt-tile,
		.sc-card,
		.pb-bead-btn {
			width: 3.7rem;
			height: 3.7rem;
		}

		.pt-options {
			gap: 0.55rem;
			padding: 0.45rem 0.25rem 0.3rem;
		}

		.sc-options {
			gap: 0.65rem;
			padding: 0.8rem 0.25rem 0.4rem;
		}

		.pt-yard {
			padding: 3.05rem 0.15rem 0.2rem;
		}

		.pt-sun {
			left: 6.2rem;
			top: 0.75rem;
		}

		.pt-cloud.c1 {
			left: 54%;
			top: 0.95rem;
		}

		.pt-helper {
			top: 0.45rem;
			right: 0.55rem;
			width: 2.75rem;
			height: 2.75rem;
		}

		.pt-cap {
			width: 1.55rem;
			height: 0.52rem;
		}

		.pt-flag {
			height: 1.25rem;
			right: -0.2rem;
		}

		.pt-flag i {
			width: 0.85rem;
			height: 0.5rem;
		}

		.pt-station {
			width: 5rem;
			height: 2.8rem;
		}

		.pt-station-sign {
			font-size: 0.37rem;
		}

		.sc-garden {
			padding: 2.45rem 0.1rem 0.2rem;
		}

		.sc-bunny {
			top: 0.15rem;
			right: 0.5rem;
			width: 2.75rem;
			height: 2.75rem;
		}

		.sc-caterpillar {
			gap: 0.1rem;
			padding: 0.15rem 0.05rem 0.45rem;
		}

		.sc-head {
			flex-basis: 2.55rem;
			width: 2.55rem;
			height: 2.55rem;
		}

		.sc-body {
			gap: 0.12rem;
		}

		.sc-seg {
			padding: 0.18rem;
		}

		.pt-q,
		.sc-q,
		.pb-q {
			font-size: 1.35rem;
		}

		.pb-room {
			padding: 3.3rem 0.1rem 0.25rem;
		}

		.pb-window {
			width: 4.9rem;
			height: 2.75rem;
		}

		.pb-sun {
			top: 1rem;
			left: 1.1rem;
			width: 1.8rem;
			height: 1.8rem;
		}

		.pb-bunny {
			left: 5.55rem;
			width: 2.75rem;
			height: 2.75rem;
		}

		.pb-apron {
			width: 1.55rem;
			height: 1.08rem;
		}

		.pb-shelf {
			right: 0.5rem;
			width: 3.5rem;
		}

		.pb-string {
			margin: 0 0.05rem 0.15rem;
			padding: 0.3rem 0.2rem 0.35rem;
		}

		.pb-beads {
			gap: 0.3rem;
		}

		.pb-bead {
			padding: 0.22rem;
		}

		.pb-bowl {
			padding: 0.45rem 0.6rem 0.45rem;
		}

		.pb-options {
			gap: 0.5rem;
		}

		.cue-grid {
			grid-template-columns: repeat(5, minmax(0, 1fr));
			gap: 0.35rem;
		}

		.proto-switcher {
			font-size: 0.78rem;
			gap: 0.35rem;
		}

		.proto-switcher-label {
			min-width: 10.4rem;
		}
	}

	/* Reduced motion: ambient off, transitions 0s, static results, hidden sparks. */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell :global(*),
		.proto-shell :global(*::before),
		.proto-shell :global(*::after) {
			animation-name: none !important;
			animation-duration: 0s !important;
			animation-delay: 0s !important;
			animation-iteration-count: 1 !important;
			transition-duration: 0s !important;
			transition-delay: 0s !important;
		}

		.proto-switcher,
		.proto-switcher-arrow {
			animation: none !important;
			transition: none !important;
		}

		.sp-burst {
			display: none;
		}

		.pt-puff {
			display: none;
		}

		.shp-option:not(:disabled):hover,
		.proto-tab:hover {
			transform: none;
		}
	}
</style>
