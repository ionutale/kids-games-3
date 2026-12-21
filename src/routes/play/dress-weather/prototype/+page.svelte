<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Dress for weather redesign, round 2
	 * (interaction + sticker/UI iterations).
	 *
	 * Round 1 picked "A Bunny's dressing room". Round 2 keeps the real rules and
	 * the same four demo boards mirroring the level ladder (levels 1, 4, 7, 10),
	 * with three concrete dressing-room iterations:
	 *   A Sunbeam dressing room (dr-) — morning room, drag or tap an outfit onto
	 *     Bunny's try-on mat.
	 *   B Twilight boutique mirror (bt-) — dusk boutique, drag a hanger outfit to
	 *     the lit mirror or tap it.
	 *   C Snow-day attic trunk (at-) — snowy attic nook, drag an outfit into the
	 *     open wooden trunk or tap it.
	 * Shared art only: WeatherArt, ClothesArt, BunnyFace (face.happy), FruitArt
	 * (apple + watermelon) and Confetti. No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { DRESS_ROUNDS, type ClothesId } from '#lib/dress-weather.js';
	import type { WeatherId } from '#lib/weather.js';
	import {
		DEMO_BOARDS,
		DEMO_CLOTHES,
		DEMO_WEATHERS,
		DRAG_THRESHOLD_PX,
		PROTOTYPE_ITERATIONS,
		PROTOTYPE_KEYS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		boardSummary,
		isPrototypeKey,
		iterationConfig,
		type PrototypeIteration,
		type PrototypeIterationKey
	} from '#lib/dress-weather-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import ClothesArt from '#lib/components/ClothesArt.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import WeatherArt from '#lib/components/WeatherArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const SPARKS = [
		{ x: '-2.1rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.9rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.1rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.2rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2rem', r: '-10deg', d: 55 }
	] as const;
	const BUNTING = Array.from({ length: 6 }, (_, i) => i);
	const LIGHTS = Array.from({ length: 9 }, (_, i) => i);
	const BULBS = Array.from({ length: 8 }, (_, i) => i);
	const MOTES = Array.from({ length: 6 }, (_, i) => i);
	const FLAKES = Array.from({ length: 5 }, (_, i) => i);
	const RAIN = Array.from({ length: 5 }, (_, i) => i);
	const BOKEH = Array.from({ length: 4 }, (_, i) => i);

	let iteration = $state<PrototypeIterationKey>('A');
	let ready = $state(false);
	const active = $derived(iterationConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/dress-weather', { locale }));

	// ── Shared round state (all three iterations use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<ClothesId | null>(null);
	let wrongPick = $state<ClothesId | null>(null);
	let misses = $state(0);

	// ── Shared drag state (threshold, hover, drop, cancel) ───────────────────
	let dragOption = $state<ClothesId | null>(null);
	let dragActive = $state(false);
	let dragHover = $state(false);
	let dragX = $state(0);
	let dragY = $state(0);
	let dragPointerId = -1;
	let dragStartX = 0;
	let dragStartY = 0;
	let suppressClickUntil = 0;

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const dropSelector = $derived(
		iteration === 'A' ? '.dr-tryon' : iteration === 'B' ? '.bt-mirror-stage' : '.at-trunk'
	);

	function weatherLabel(weather: WeatherId): string {
		if (weather === 'sunny') return m.weather_sunny();
		if (weather === 'cloudy') return m.weather_cloudy();
		if (weather === 'rainy') return m.weather_rainy();
		return m.weather_snowy();
	}

	function clothesLabel(clothes: ClothesId): string {
		if (clothes === 'hat') return m.dress_hat();
		if (clothes === 'coat') return m.dress_coat();
		if (clothes === 'raincoat') return m.dress_raincoat();
		if (clothes === 'boots') return m.dress_boots();
		if (clothes === 'scarf') return m.dress_scarf();
		return m.dress_sunglasses();
	}

	const promptText = $derived(m.dress_prompt({ weather: weatherLabel(current.weather) }));
	const hintText = $derived(m.dress_hint());
	const helperText = $derived(
		correct
			? m.correctTap()
			: wrongActive
				? m.tryAgain()
				: dragActive
					? active.helperDrag
					: active.helperIdle
	);

	function isChosen(option: ClothesId): boolean {
		return correct && option === current.answer;
	}

	function isWrong(option: ClothesId): boolean {
		return wrongActive && option === wrongPick;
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

	function resetDrag(): void {
		dragOption = null;
		dragActive = false;
		dragHover = false;
		dragPointerId = -1;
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
		suppressClickUntil = 0;
		resetDrag();
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function choose(option: ClothesId): void {
		if (!alive || done || feedback !== null) return;
		if (!current.options.includes(option)) return;
		resetDrag();
		if (option === current.answer) {
			picked = option;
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
			picked = option;
			wrongPick = option;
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

	// ── Drag: pointerdown on an option, move past threshold, drop on target ──
	function overDropTarget(x: number, y: number): boolean {
		if (typeof document === 'undefined') return false;
		const el = document.querySelector(dropSelector) as HTMLElement | null;
		if (!el) return false;
		const r = el.getBoundingClientRect();
		return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
	}

	function onOptionPointerDown(event: PointerEvent, option: ClothesId): void {
		if (!alive || done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (!current.options.includes(option)) return;
		dragPointerId = event.pointerId;
		dragStartX = event.clientX;
		dragStartY = event.clientY;
		dragX = event.clientX;
		dragY = event.clientY;
		dragOption = option;
		dragActive = false;
		dragHover = false;
	}

	function onWindowPointerMove(event: PointerEvent): void {
		if (dragOption === null || event.pointerId !== dragPointerId) return;
		if (!dragActive) {
			const dx = event.clientX - dragStartX;
			const dy = event.clientY - dragStartY;
			if (Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) dragActive = true;
		}
		if (!dragActive) return;
		dragX = event.clientX;
		dragY = event.clientY;
		dragHover = overDropTarget(event.clientX, event.clientY);
		if (event.cancelable) event.preventDefault();
	}

	function onWindowPointerUp(event: PointerEvent): void {
		if (dragOption === null || event.pointerId !== dragPointerId) return;
		const option = dragOption;
		const wasActive = dragActive;
		const hit = wasActive && (dragHover || overDropTarget(event.clientX, event.clientY));
		resetDrag();
		if (wasActive) suppressClickUntil = performance.now() + 400;
		if (hit) choose(option);
	}

	function onWindowPointerCancel(event: PointerEvent): void {
		if (dragOption === null || event.pointerId !== dragPointerId) return;
		resetDrag();
	}

	function optionClick(option: ClothesId): void {
		if (performance.now() < suppressClickUntil) return;
		choose(option);
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	function goVariant(key: PrototypeIterationKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			/* dev-only URL sync — ignore History API quirks */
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
			/* keep default variant A */
		}
		ready = true;
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${current.weather} → ${current.answer}`,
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
	<span class="dw-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="dw-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet optionButton(option: ClothesId, i: number, prefix: string)}
	<button
		type="button"
		class="dw-option {prefix}-option"
		class:good={isChosen(option)}
		class:wrong={isWrong(option)}
		class:dragging={dragActive && dragOption === option}
		data-clothes={option}
		data-index={i}
		disabled={feedback !== null}
		aria-label={clothesLabel(option)}
		onpointerdown={(event) => onOptionPointerDown(event, option)}
		onclick={() => optionClick(option)}
	>
		<span class="dw-hook" aria-hidden="true"></span>
		<span class="dw-option-art" aria-hidden="true"><ClothesArt clothes={option} {i} /></span>
		<span class="dw-option-label">{clothesLabel(option)}</span>
		{#if isChosen(option)}
			<span class="dw-good-mark" aria-hidden="true">✓</span>
			{@render sparks(`${prefix}-burst`)}
		{/if}
	</button>
{/snippet}

{#snippet donePanel(cfg: PrototypeIteration)}
	<div class="proto-done dw-done" data-variant={cfg.key}>
		<Confetti />
		<span class="dw-done-kicker">Round 2 · {cfg.label}</span>
		<div class="dw-win-art" aria-hidden="true">
			<span class="dw-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="dw-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p>{m.cheer()}</p>
		<div class="dw-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn dw-play-again" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Dress for weather redesign round 2 (dressing room iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-ready={ready ? 'true' : 'false'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Dress for weather — dressing room iterations</h1>
		<p>
			Round 1 picked <strong>A Bunny's dressing room</strong>. Round 2 keeps the same real rules and
			the same four demo boards mirroring the level ladder (levels 1, 4, 7, 10), derived from
			<code>DRESS_LEVELS</code> + seeded <code>pickRounds</code> and validated against
			<code>CLOTHES_FOR</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}. The
			localized
			<code>dress_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>) and hint
			<code>dress_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>) stay verbatim, as do the weather and
			clothing labels. Three concrete interaction + sticker/UI takes iterate the dressing room —
			same learning goal (<strong>{m.dress_desc()}</strong>), same gameplay:
			<strong>A Sunbeam dressing room</strong>
			— a bright morning room with sunbeams, dust motes, curtains, bunting, pendant lamp, dresser, oval
			mirror, plant and Bunny on a try-on mat; drag an outfit onto Bunny’s mat or tap it.
			<strong>B Twilight boutique mirror</strong>
			— a dusk boutique with velvet drapes, a gilded mirror ringed with glowing bulbs, a brass rack, hat
			boxes, rain on the window and Bunny at the pedestal; drag a hanger outfit to the lit mirror or tap
			it. <strong>C Snow-day attic trunk</strong>
			— a snowy attic nook with sloped beams, a frosted dormer window, twinkling string lights, a lantern,
			steaming cocoa and an open wooden trunk; drag an outfit into the trunk or tap it. Every right answer
			gives localized <code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>),
			<code>playSfx('correct')</code>, 6 sparks, a Bunny hop, a honey glow and a 1040 ms honey-pip
			hold (the pip waits 140 ms empty, fills, then the board advances when the hold ends); every
			wrong answer gives localized <code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock (no fail
			state, misses counted). The win card shows <code>&lt;Confetti /&gt;</code> (skipped under
			reduced motion), realistic apple + watermelon <code>FruitArt</code> in a dashed frame, 3 stars
			and
			<code>replay</code> “{m.replay()}”. Shared art only: <code>WeatherArt</code>,
			<code>ClothesArt</code>, <code>BunnyFace</code> (<code>face.happy</code>),
			<code>FruitArt</code>
			and <code>Confetti</code> — no new art keys, no sticker generation and no new or mutated messages.
			Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Dress for weather dressing room iterations">
		{#each PROTOTYPE_ITERATIONS as item (item.key)}
			<button
				class="proto-tab proto-tab-{item.key}"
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
				<span class="proto-tab-swatch proto-tab-swatch-{item.key}" aria-hidden="true">
					<i></i><i></i><i></i>
				</span>
				<span class="proto-tab-meta">{item.timeOfDay} · {item.interaction}</span>
			</button>
		{/each}
	</div>

	<div class="proto-work" role="tabpanel" aria-label={active.label}>
		<div class="card proto-play-card">
			{#if !done}
				<div class="dw-head">
					<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
					<h2 class="proto-title">{m.dress_name()}</h2>
					<p class="proto-sub">{active.subtitle}</p>
					<div class="dw-hud">
						<div class="dw-hud-top">
							<div class="pips dw-pips" aria-hidden="true">
								{#each pips as on, index (index)}
									<span class="pip dw-pip" class:full={on} data-pip={index}></span>
								{/each}
							</div>
							<span class="dw-hud-chip">{active.timeOfDay} · {active.interaction}</span>
						</div>
						<div class="dw-prompt-row">
							<span class="dw-prompt-chip" aria-hidden="true">
								<WeatherArt weather={current.weather} />
							</span>
							<p class="dw-prompt">{promptText}</p>
						</div>
						<p class="dw-hint">{hintText}</p>
						<p class="dw-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
					</div>
				</div>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Sunbeam dressing room ─────────────────────────────── -->
				<div
					class="dw-stage dr-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-weather={current.weather}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-option-count={current.options.length}
					data-feedback={done ? '' : (feedback ?? '')}
					data-drag-active={dragActive ? 'true' : 'false'}
					data-drag-hover={dragHover ? 'true' : 'false'}
					data-dragging={dragActive ? (dragOption ?? '') : ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="dr-room" aria-hidden="true">
							<span class="dr-floor"></span>
							<span class="dr-skirt"></span>
							<span class="dr-sunbeam dr-sunbeam-1"></span>
							<span class="dr-sunbeam dr-sunbeam-2"></span>
							<span class="dr-motes">
								{#each MOTES as mote (mote)}<i class="dr-mote"></i>{/each}
							</span>
							<span class="dr-bunting">
								{#each BUNTING as flag (flag)}<i class="dr-bunting-flag"></i>{/each}
							</span>
							<span class="dr-frame dr-frame-1"></span>
							<span class="dr-frame dr-frame-2"></span>
							<div class="dr-window">
								<span class="dr-window-rod"></span>
								<span class="dr-window-frame">
									<span class="dr-window-sky"><WeatherArt weather={current.weather} /></span>
									<span class="dr-mullion-v"></span>
									<span class="dr-mullion-h"></span>
								</span>
								<span class="dr-curtain dr-curtain-l"></span>
								<span class="dr-curtain dr-curtain-r"></span>
								<span class="dr-sill"><i class="dr-sill-plant"></i></span>
							</div>
							<div class="dr-lamp">
								<span class="dr-lamp-cord"></span>
								<span class="dr-lamp-shade"></span>
								<span class="dr-lamp-glow"></span>
							</div>
							<div class="dr-mirror" class:glow={correct}>
								<span class="dr-mirror-glass"></span>
								<span class="dr-mirror-shine"></span>
							</div>
							<div class="dr-dresser">
								<span class="dr-dresser-top"></span>
								<i></i><i></i><i></i>
								<span class="dr-perfume dr-perfume-1"></span>
								<span class="dr-perfume dr-perfume-2"></span>
							</div>
							<span class="dr-plant">
								<i class="dr-leaf dr-leaf-1"></i>
								<i class="dr-leaf dr-leaf-2"></i>
								<i class="dr-leaf dr-leaf-3"></i>
								<span class="dr-pot"></span>
							</span>
							<span class="dr-rug"></span>
						</div>
						<div
							class="dr-tryon"
							class:hot={dragActive && dragHover}
							class:glow={correct}
							data-drop="tryon"
							aria-hidden="true"
						>
							<span class="dr-tryon-ring"></span>
							<span class="dr-tryon-spot"></span>
							<span class="dr-tryon-arrow">↓</span>
						</div>
						<div class="dr-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="dr-rail">
							<span class="dr-rail-frame" aria-hidden="true"></span>
							<span class="dr-rail-bar" aria-hidden="true"></span>
							<span class="dr-rail-finial dr-rail-finial-l" aria-hidden="true"></span>
							<span class="dr-rail-finial dr-rail-finial-r" aria-hidden="true"></span>
							<div
								class="dw-options dr-options"
								role="group"
								aria-label={promptText}
								style={`--opt:${current.options.length}`}
							>
								{#each current.options as option, i (option)}
									{@render optionButton(option, i, 'dr')}
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Twilight boutique mirror ──────────────────────────── -->
				<div
					class="dw-stage bt-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-weather={current.weather}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-option-count={current.options.length}
					data-feedback={done ? '' : (feedback ?? '')}
					data-drag-active={dragActive ? 'true' : 'false'}
					data-drag-hover={dragHover ? 'true' : 'false'}
					data-dragging={dragActive ? (dragOption ?? '') : ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="bt-room" aria-hidden="true">
							<span class="bt-wallpaper"></span>
							<span class="bt-floor"></span>
							<span class="bt-pool"></span>
							<span class="bt-bokeh">
								{#each BOKEH as b (b)}<i class="bt-bokeh-dot"></i>{/each}
							</span>
							<div class="bt-window">
								<span class="bt-window-frame">
									<span class="bt-window-sky"><WeatherArt weather={current.weather} /></span>
									<span class="bt-mullion-v"></span>
									<span class="bt-mullion-h"></span>
									<span class="bt-rain">
										{#each RAIN as drop (drop)}<i class="bt-raindrop"></i>{/each}
									</span>
								</span>
								<span class="bt-sill"></span>
								<span class="bt-curtain"></span>
								<span class="bt-tassel"></span>
							</div>
							<div class="bt-lamp">
								<span class="bt-lamp-arm"></span>
								<span class="bt-lamp-shade"></span>
								<span class="bt-lamp-glow"></span>
							</div>
							<span class="bt-shelf">
								<i class="bt-shelf-box"></i>
								<i class="bt-shelf-vase"></i>
							</span>
							<span class="bt-rug"></span>
							<span class="bt-boxes">
								<i class="bt-box bt-box-1"></i>
								<i class="bt-box bt-box-2"></i>
							</span>
							<span class="bt-plant">
								<i class="bt-leaf bt-leaf-1"></i>
								<i class="bt-leaf bt-leaf-2"></i>
								<i class="bt-leaf bt-leaf-3"></i>
								<span class="bt-pot"></span>
							</span>
						</div>
						<div
							class="bt-mirror-stage"
							class:hot={dragActive && dragHover}
							class:glow={correct}
							data-drop="mirror"
							aria-hidden="true"
						>
							<span class="bt-mirror">
								<span class="bt-mirror-glass"></span>
								<span class="bt-mirror-shine"></span>
								{#each BULBS as bulb (bulb)}<i class="bt-bulb"></i>{/each}
							</span>
							<span class="bt-pedestal"></span>
							<span class="bt-stage-ring"></span>
							<span class="bt-drop-arrow">↓</span>
							<div class="bt-bunny" class:hop={correct}>
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
						<div class="bt-rack">
							<span class="bt-rack-post bt-rack-post-l" aria-hidden="true"></span>
							<span class="bt-rack-post bt-rack-post-r" aria-hidden="true"></span>
							<span class="bt-rack-bar" aria-hidden="true"></span>
							<span class="bt-rack-tag" aria-hidden="true"></span>
							<div
								class="dw-options bt-options"
								role="group"
								aria-label={promptText}
								style={`--opt:${current.options.length}`}
							>
								{#each current.options as option, i (option)}
									{@render optionButton(option, i, 'bt')}
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Snow-day attic trunk ──────────────────────────────── -->
				<div
					class="dw-stage at-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-weather={current.weather}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-option-count={current.options.length}
					data-feedback={done ? '' : (feedback ?? '')}
					data-drag-active={dragActive ? 'true' : 'false'}
					data-drag-hover={dragHover ? 'true' : 'false'}
					data-dragging={dragActive ? (dragOption ?? '') : ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="at-room" aria-hidden="true">
							<span class="at-roof at-roof-l"></span>
							<span class="at-roof at-roof-r"></span>
							<span class="at-planks"></span>
							<span class="at-beam at-beam-l"></span>
							<span class="at-beam at-beam-r"></span>
							<span class="at-floor"></span>
							<span class="at-lights">
								{#each LIGHTS as light (light)}<i class="at-light"></i>{/each}
							</span>
							<span class="at-garland"></span>
							<div class="at-window">
								<span class="at-window-frame">
									<span class="at-window-sky"><WeatherArt weather={current.weather} /></span>
									<span class="at-mullion-v"></span>
									<span class="at-mullion-h"></span>
									<span class="at-frost at-frost-1"></span>
									<span class="at-frost at-frost-2"></span>
									<span class="at-snow">
										{#each FLAKES as flake (flake)}<i class="at-flake"></i>{/each}
									</span>
								</span>
								<span class="at-sill"></span>
							</div>
							<span class="at-shelf">
								<span class="at-cocoa">
									<span class="at-steam at-steam-1"></span>
									<span class="at-steam at-steam-2"></span>
								</span>
								<i class="at-book at-book-1"></i>
								<i class="at-book at-book-2"></i>
							</span>
							<span class="at-rug"></span>
							<span class="at-lantern">
								<span class="at-lantern-handle"></span>
								<span class="at-lantern-body"></span>
								<span class="at-lantern-glow"></span>
							</span>
							<span class="at-plant">
								<i class="at-leaf at-leaf-1"></i>
								<i class="at-leaf at-leaf-2"></i>
								<i class="at-leaf at-leaf-3"></i>
								<span class="at-pot"></span>
							</span>
						</div>
						<div
							class="at-trunk"
							class:hot={dragActive && dragHover}
							class:glow={correct}
							data-drop="trunk"
							aria-hidden="true"
						>
							<span class="at-trunk-lid"></span>
							<span class="at-trunk-body">
								<span class="at-trunk-mouth">
									<span class="at-trunk-ring"></span>
									<span class="at-trunk-arrow">↓</span>
								</span>
							</span>
							<span class="at-trunk-strap at-trunk-strap-1"></span>
							<span class="at-trunk-strap at-trunk-strap-2"></span>
							<span class="at-trunk-latch"></span>
						</div>
						<div class="at-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="at-rail">
							<span class="at-rail-rope at-rail-rope-l" aria-hidden="true"></span>
							<span class="at-rail-rope at-rail-rope-r" aria-hidden="true"></span>
							<span class="at-rail-bar" aria-hidden="true"></span>
							<div
								class="dw-options at-options"
								role="group"
								aria-label={promptText}
								style={`--opt:${current.options.length}`}
							>
								{#each current.options as option, i (option)}
									{@render optionButton(option, i, 'at')}
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback dw-feedback"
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
			<span class="proto-state-variant proto-state-variant-{iteration}">
				{iteration} · {active.timeOfDay}
			</span>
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

	<section class="proto-tray" aria-label="Shared art in Dress for weather">
		<h2>
			Shared art reused
			<small>
				Shared <code>WeatherArt</code> (4 approved realistic <code>weather.*</code> stickers) and
				<code>ClothesArt</code> (6 legacy SVG garments), plus <code>BunnyFace</code>
				(<code>face.happy</code>), realistic apple + watermelon <code>FruitArt</code> on the win
				card and
				<code>Confetti</code> — no new art keys, no sticker generation and no new or mutated messages
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_WEATHERS as weather, index (weather)}
				<figure class="cue-item" data-item={`weather.${weather}`}>
					<span class="cue-art cue-weather"><WeatherArt {weather} /></span>
					<figcaption>
						<code>weather.{weather}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			{#each DEMO_CLOTHES as clothes, index (clothes)}
				<figure class="cue-item" data-item={`clothes.${clothes}`}>
					<span class="cue-art cue-clothes"><ClothesArt {clothes} i={index} /></span>
					<figcaption>
						<code>dress_{clothes}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
		</div>
	</section>

	{#if dragActive && dragOption}
		<div
			class="dw-ghost"
			data-variant={iteration}
			data-clothes={dragOption}
			style={`left:${dragX}px; top:${dragY}px;`}
			aria-hidden="true"
		>
			<span class="dw-ghost-art"><ClothesArt clothes={dragOption} i={1} /></span>
			<span class="dw-ghost-label">{clothesLabel(dragOption)}</span>
		</div>
	{/if}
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
			{#each PROTOTYPE_ITERATIONS as item (item.key)}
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

<svelte:window
	onkeydown={onSwitcherKey}
	onpointermove={onWindowPointerMove}
	onpointerup={onWindowPointerUp}
	onpointercancel={onWindowPointerCancel}
/>

<style>
	/* ── Shell ─────────────────────────────────────────────────────────────── */
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
		padding-bottom: 4.4rem;
	}

	.proto-banner {
		position: relative;
		margin: 1rem 0 0.85rem;
		padding: 1.15rem 1.4rem 1.2rem;
		border-radius: 1.35rem;
		border: 1px solid #efdcc0;
		background:
			radial-gradient(circle at 92% 8%, rgba(255, 209, 102, 0.28), transparent 30%),
			radial-gradient(circle at 4% 96%, rgba(155, 126, 217, 0.16), transparent 34%),
			linear-gradient(135deg, #fff8ea, #fffdf7 55%, #fff1f3);
		box-shadow: 0 0.45rem 1.2rem rgba(150, 110, 60, 0.1);
	}

	.proto-badge {
		display: inline-block;
		padding: 0.22rem 0.65rem;
		border-radius: 999px;
		background: linear-gradient(135deg, #ffe6c2, #ffd7a1);
		border: 1px solid #f2c88e;
		color: #8f5a1e;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.proto-banner h1 {
		margin: 0.42rem 0 0.38rem;
		font-size: 1.7rem;
		letter-spacing: -0.01em;
	}

	.proto-banner p {
		margin: 0;
		color: var(--ink-soft);
		line-height: 1.52;
		font-size: 0.92rem;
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
		position: relative;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		grid-template-areas:
			'key copy'
			'swatch swatch'
			'meta meta';
		align-items: center;
		gap: 0.42rem 0.6rem;
		padding: 0.68rem 0.75rem 0.62rem;
		border-radius: 1.05rem;
		border: 2px solid #ecd9bd;
		background: linear-gradient(180deg, #fffdf7, #fff8ec);
		text-align: left;
		cursor: pointer;
		color: var(--ink);
		font: inherit;
		min-width: 0;
		overflow: hidden;
		transition:
			border-color 140ms ease,
			background 140ms ease,
			transform 140ms ease,
			box-shadow 140ms ease;
	}

	.proto-tab:hover {
		transform: translateY(-2px);
	}

	.proto-tab.active {
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow: 0 0.35rem 0.9rem rgba(245, 166, 35, 0.22);
	}

	.proto-tab-B.active {
		border-color: #9b7ed9;
		background: #f6f1ff;
		box-shadow: 0 0.35rem 0.9rem rgba(155, 126, 217, 0.24);
	}

	.proto-tab-C.active {
		border-color: #5f8f5a;
		background: #eff6ec;
		box-shadow: 0 0.35rem 0.9rem rgba(95, 143, 90, 0.24);
	}

	.proto-tab-key {
		grid-area: key;
		flex: none;
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 999px;
		background: linear-gradient(135deg, #ffd166, #f5a623);
		color: #ffffff;
		font-weight: 800;
		box-shadow: 0 0.12rem 0 rgba(160, 105, 15, 0.45);
	}

	.proto-tab-B .proto-tab-key {
		background: linear-gradient(135deg, #b79bea, #7c5fc4);
		box-shadow: 0 0.12rem 0 rgba(80, 55, 140, 0.45);
	}

	.proto-tab-C .proto-tab-key {
		background: linear-gradient(135deg, #8fbf8a, #4f8a58);
		box-shadow: 0 0.12rem 0 rgba(45, 85, 50, 0.45);
	}

	.proto-tab-copy {
		grid-area: copy;
		display: flex;
		flex-direction: column;
		line-height: 1.2;
		min-width: 0;
	}

	.proto-tab-copy strong {
		font-size: 0.92rem;
	}

	.proto-tab-copy small {
		margin-top: 0.15rem;
		font-size: 0.72rem;
		color: var(--ink-soft);
	}

	.proto-tab-swatch {
		grid-area: swatch;
		display: flex;
		gap: 0.16rem;
		height: 0.34rem;
		pointer-events: none;
	}

	.proto-tab-swatch i {
		flex: 1;
		border-radius: 999px;
	}

	.proto-tab-swatch-A i:nth-child(1) {
		background: #fdf3e1;
	}
	.proto-tab-swatch-A i:nth-child(2) {
		background: #e98b8b;
	}
	.proto-tab-swatch-A i:nth-child(3) {
		background: #f5a623;
	}
	.proto-tab-swatch-B i:nth-child(1) {
		background: #3d2f5c;
	}
	.proto-tab-swatch-B i:nth-child(2) {
		background: #e8bf6a;
	}
	.proto-tab-swatch-B i:nth-child(3) {
		background: #9b5a86;
	}
	.proto-tab-swatch-C i:nth-child(1) {
		background: #523629;
	}
	.proto-tab-swatch-C i:nth-child(2) {
		background: #f3e2cf;
	}
	.proto-tab-swatch-C i:nth-child(3) {
		background: #5f8f6a;
	}

	.proto-tab-meta {
		grid-area: meta;
		font-size: 0.66rem;
		font-weight: 700;
		letter-spacing: 0.02em;
		color: #9a7a5a;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.proto-work {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 16.5rem;
		gap: 1rem;
		align-items: start;
	}

	.proto-play-card {
		padding: 1rem 1.1rem 0.85rem;
		min-width: 0;
	}

	.dw-head {
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.proto-kicker {
		margin: 0;
		display: inline-block;
		padding: 0.14rem 0.62rem;
		border-radius: 999px;
		background: #fff4e2;
		border: 1px solid #f2dfc2;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #b07a3a;
		text-align: center;
	}

	.proto-title {
		margin: 0.35rem 0 0.12rem;
		text-align: center;
		font-size: 1.82rem;
		letter-spacing: -0.01em;
	}

	.proto-sub {
		margin: 0 auto 0.45rem;
		max-width: 35rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.83rem;
		line-height: 1.42;
	}

	.dw-hud {
		width: 100%;
		max-width: 36rem;
		margin: 0.1rem auto 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.24rem;
		padding: 0.5rem 0.75rem 0.5rem;
		border-radius: 1.15rem;
		border: 1px solid #f1e0c8;
		background: linear-gradient(180deg, rgba(255, 247, 230, 0.9), rgba(255, 252, 246, 0.7));
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.85);
	}

	.dw-hud-top {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.6rem;
		flex-wrap: wrap;
	}

	.dw-hud-chip {
		padding: 0.08rem 0.52rem;
		border-radius: 999px;
		background: #ffffff;
		border: 1px solid #efdcc0;
		font-size: 0.64rem;
		font-weight: 800;
		letter-spacing: 0.03em;
		color: #9a7a5a;
		white-space: nowrap;
	}

	.dw-pips {
		margin: 0;
		gap: 0.5rem;
	}

	.dw-pips .dw-pip {
		width: 1.1rem;
		height: 1.1rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.dw-pips .dw-pip.full {
		transform: scale(1.1);
	}

	.dw-prompt-row {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
		min-width: 0;
	}

	.dw-prompt-chip {
		flex: none;
		width: 2.65rem;
		height: 2.65rem;
		border-radius: 0.85rem;
		border: 2px solid #ffffff;
		background: #e6f3ff;
		box-shadow:
			0 0.16rem 0.4rem rgba(90, 60, 30, 0.18),
			0 0 0 1px #e6d3b4;
		overflow: hidden;
	}

	.dw-prompt-chip :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dw-prompt {
		margin: 0;
		text-align: left;
		font-size: 1.42rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.2;
		min-width: 0;
	}

	.dw-hint {
		margin: 0;
		text-align: center;
		font-size: 0.82rem;
		font-weight: 600;
		color: var(--ink-soft);
		line-height: 1.3;
	}

	.dw-helper {
		margin: 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.86rem;
		font-weight: 700;
		line-height: 1.32;
		padding: 0.28rem 0.65rem;
		border-radius: 0.85rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.dw-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.dw-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	.dw-feedback {
		margin: 0.55rem 0 0.05rem;
		min-height: 2.2rem;
		line-height: 1.2;
	}

	/* ── Shared stage + options ────────────────────────────────────────────── */
	.dw-stage {
		position: relative;
		margin-top: 0.6rem;
		border-radius: 1.4rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
		min-width: 0;
	}

	.dw-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.dw-options {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--opt, 3), minmax(0, 1fr));
		gap: clamp(0.3rem, 1.1vw, 0.58rem);
		align-items: stretch;
		width: 100%;
		max-width: calc(var(--opt, 3) * 8.8rem);
		margin: 0 auto;
	}

	.dw-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.14rem;
		width: 100%;
		min-width: 0;
		min-height: 6.4rem;
		padding: 0.6rem 0.32rem 0.42rem;
		border: 2px solid transparent;
		border-radius: 1.05rem;
		background: transparent;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
		touch-action: none;
		-webkit-tap-highlight-color: transparent;
		user-select: none;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease,
			opacity 180ms ease;
	}

	.dw-option:disabled {
		cursor: default;
	}

	.dw-option-art {
		display: block;
		width: 100%;
		max-width: 4.1rem;
		aspect-ratio: 1;
		pointer-events: none;
	}

	.dw-option-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dw-option-label {
		display: block;
		max-width: 100%;
		font-size: 0.8rem;
		font-weight: 800;
		line-height: 1.15;
		text-align: center;
		overflow-wrap: anywhere;
		pointer-events: none;
	}

	.dw-option.dragging {
		opacity: 0.42;
	}

	.dw-option.good {
		z-index: 6;
		border-color: transparent;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.95rem rgba(140, 90, 20, 0.24);
		animation: dm-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.dw-option.wrong {
		z-index: 6;
		border-color: transparent;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: dm-wobble 420ms ease-in-out 1;
	}

	@keyframes dm-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.66rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.18rem) scale(1.03);
		}
	}

	@keyframes dm-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.34rem) rotate(-5deg);
		}
		40% {
			transform: translateX(0.32rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	.dw-good-mark {
		position: absolute;
		top: -0.42rem;
		right: -0.3rem;
		z-index: 7;
		display: grid;
		place-items: center;
		width: 1.65rem;
		height: 1.65rem;
		border-radius: 999px;
		background: #5da85f;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.92rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(45, 107, 50, 0.28);
		pointer-events: none;
		animation: dm-badge-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes dm-badge-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.dw-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 7;
		pointer-events: none;
	}

	.dw-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: dm-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.dw-spark:nth-child(2n) {
		background: #ffd166;
	}

	.dw-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes dm-spark-fly {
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

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.dr-bunny,
	.bt-bunny,
	.at-bunny {
		position: absolute;
		z-index: 4;
	}

	.dr-bunny :global(svg),
	.bt-bunny :global(svg),
	.at-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dr-bunny.hop,
	.bt-bunny.hop,
	.at-bunny.hop {
		animation: dm-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes dm-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.82rem) rotate(-4deg);
		}
		65% {
			transform: translateY(0) rotate(3deg);
		}
		82% {
			transform: translateY(-0.3rem) rotate(-1deg);
		}
	}

	/* ── Shared ambient keyframes ──────────────────────────────────────────── */
	@keyframes dm-curtain-sway {
		0%,
		100% {
			transform: rotate(-2.5deg);
		}
		50% {
			transform: rotate(2.5deg);
		}
	}

	@keyframes dm-lamp-pulse {
		0%,
		100% {
			opacity: 0.72;
			transform: scale(1);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	@keyframes dm-leaf-sway {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(8deg);
		}
	}

	@keyframes dm-flag-flutter {
		0%,
		100% {
			transform: skewY(-3deg) scaleX(1);
		}
		50% {
			transform: skewY(3deg) scaleX(0.94);
		}
	}

	@keyframes dm-mote-float {
		0%,
		100% {
			transform: translate(0, 0);
			opacity: 0.35;
		}
		50% {
			transform: translate(0.5rem, -0.95rem);
			opacity: 0.9;
		}
	}

	@keyframes dm-sunbeam {
		0%,
		100% {
			opacity: 0.5;
			scale: 1 1;
		}
		50% {
			opacity: 0.86;
			scale: 1.06 1;
		}
	}

	@keyframes dm-bulb-glow {
		0%,
		100% {
			opacity: 0.72;
			filter: brightness(0.95);
		}
		50% {
			opacity: 1;
			filter: brightness(1.2);
		}
	}

	@keyframes dm-rain-fall {
		from {
			transform: translateY(0);
			opacity: 0;
		}
		20% {
			opacity: 0.8;
		}
		to {
			transform: translateY(9rem);
			opacity: 0;
		}
	}

	@keyframes dm-twinkle {
		0%,
		100% {
			opacity: 0.55;
			filter: brightness(0.9);
		}
		50% {
			opacity: 1;
			filter: brightness(1.25);
		}
	}

	@keyframes dm-lantern-pulse {
		0%,
		100% {
			filter: brightness(0.96);
		}
		50% {
			filter: brightness(1.14);
		}
	}

	@keyframes dm-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.2rem) scaleY(0.8);
		}
		40% {
			opacity: 0.85;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.1rem) scaleY(1.15);
		}
	}

	@keyframes dm-snow-fall {
		from {
			transform: translate(0, 0);
			opacity: 0;
		}
		20% {
			opacity: 0.9;
		}
		to {
			transform: translate(0.6rem, 7.4rem);
			opacity: 0;
		}
	}

	@keyframes dm-target-pulse {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(0.16rem) scale(1.08);
		}
	}

	/* ── Drag ghost ────────────────────────────────────────────────────────── */
	.dw-ghost {
		position: fixed;
		z-index: 130;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.08rem;
		width: 6.4rem;
		padding: 0.42rem 0.35rem 0.34rem;
		border-radius: 1.05rem;
		background: #fffdf7;
		border: 2px solid #f5a623;
		box-shadow:
			0 0.7rem 1.3rem rgba(90, 55, 20, 0.3),
			0 0 0 0.24rem rgba(245, 166, 35, 0.26);
		pointer-events: none;
		transform: translate(-50%, -58%) rotate(-5deg) scale(1.06);
	}

	.dw-ghost[data-variant='B'] {
		border-color: #9b7ed9;
		box-shadow:
			0 0.7rem 1.3rem rgba(40, 20, 70, 0.4),
			0 0 0 0.24rem rgba(155, 126, 217, 0.32);
	}

	.dw-ghost[data-variant='C'] {
		border-color: #5f8f5a;
		box-shadow:
			0 0.7rem 1.3rem rgba(50, 30, 15, 0.36),
			0 0 0 0.24rem rgba(95, 143, 90, 0.3);
	}

	.dw-ghost-art {
		display: block;
		width: 3.5rem;
		height: 3.5rem;
	}

	.dw-ghost-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dw-ghost-label {
		font-size: 0.72rem;
		font-weight: 800;
		color: var(--ink);
		text-align: center;
		line-height: 1.1;
	}

	/* ── A — Sunbeam dressing room (dr-) ───────────────────────────────────── */
	.dr-stage {
		background: linear-gradient(180deg, #fdf3e1 0%, #f7e2c4 61%, #f2d5ae 100%);
		padding: 0.6rem 0.7rem 0.85rem;
		min-height: 27.6rem;
	}

	.dr-room {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.dr-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 10.6rem;
		background:
			repeating-linear-gradient(0deg, rgba(120, 76, 36, 0.14) 0 2px, transparent 2px 1.35rem),
			linear-gradient(180deg, #e9c093, #d6a271);
	}

	.dr-skirt {
		position: absolute;
		left: 0;
		right: 0;
		top: 16.5rem;
		height: 0.48rem;
		background: linear-gradient(180deg, #fffaf0, #ecd9bc);
		box-shadow: 0 0.14rem 0 rgba(120, 80, 40, 0.18);
	}

	.dr-sunbeam {
		position: absolute;
		top: 1rem;
		left: 11%;
		width: 18%;
		height: 21rem;
		background: linear-gradient(180deg, rgba(255, 236, 170, 0.55), rgba(255, 236, 170, 0));
		border-radius: 40% 40% 50% 50%;
		filter: blur(0.28rem);
		transform-origin: 50% 0;
		transform: rotate(24deg);
		animation: dm-sunbeam 5.5s ease-in-out infinite;
	}

	.dr-sunbeam-2 {
		left: 20%;
		width: 10%;
		transform: rotate(28deg);
		opacity: 0.65;
		animation-delay: -2.2s;
	}

	.dr-motes {
		position: absolute;
		inset: 0;
	}

	.dr-mote {
		position: absolute;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: rgba(255, 246, 205, 0.95);
		box-shadow: 0 0 0.45rem rgba(255, 226, 150, 0.85);
		animation: dm-mote-float 7s ease-in-out infinite;
	}

	.dr-mote:nth-child(1) {
		left: 16%;
		top: 24%;
	}
	.dr-mote:nth-child(2) {
		left: 24%;
		top: 44%;
		animation-delay: -1.6s;
	}
	.dr-mote:nth-child(3) {
		left: 36%;
		top: 19%;
		width: 0.22rem;
		height: 0.22rem;
		animation-delay: -3s;
	}
	.dr-mote:nth-child(4) {
		left: 47%;
		top: 37%;
		animation-delay: -4.4s;
	}
	.dr-mote:nth-child(5) {
		left: 61%;
		top: 16%;
		animation-delay: -2.2s;
	}
	.dr-mote:nth-child(6) {
		left: 69%;
		top: 41%;
		width: 0.24rem;
		height: 0.24rem;
		animation-delay: -5.2s;
	}

	.dr-bunting {
		position: absolute;
		top: 0.1rem;
		left: 32%;
		width: 31%;
		height: 1.6rem;
		display: flex;
		justify-content: space-around;
		align-items: flex-start;
		padding-top: 0.2rem;
		border-top: 2px solid #b07436;
		border-radius: 50% 50% 0 0 / 0.7rem 0.7rem 0 0;
	}

	.dr-bunting-flag {
		width: 0;
		height: 0;
		border-left: 0.42rem solid transparent;
		border-right: 0.42rem solid transparent;
		border-top: 0.72rem solid #e98b8b;
		transform-origin: 50% 0;
		animation: dm-flag-flutter 2.8s ease-in-out infinite;
	}

	.dr-bunting-flag:nth-child(2n) {
		border-top-color: #ffd166;
		animation-delay: -0.6s;
	}
	.dr-bunting-flag:nth-child(3n) {
		border-top-color: #8cc9f0;
		animation-delay: -1.2s;
	}
	.dr-bunting-flag:nth-child(4n) {
		border-top-color: #8fbf8a;
		animation-delay: -1.8s;
	}

	.dr-frame {
		position: absolute;
		border: 0.22rem solid #c58a4d;
		border-radius: 0.35rem;
		background: #fff6e6;
		box-shadow: 0 0.2rem 0.4rem rgba(90, 55, 20, 0.16);
	}

	.dr-frame::after {
		content: '';
		position: absolute;
		inset: 16%;
		border-radius: 0.2rem;
		background: linear-gradient(160deg, #bfe3fb, #e8f3f2 60%, #b8d8a8);
	}

	.dr-frame-1 {
		top: 1.5rem;
		left: 34%;
		width: 2.6rem;
		height: 3rem;
		transform: rotate(-2deg);
	}

	.dr-frame-2 {
		top: 1.75rem;
		left: 38.8%;
		width: 1.9rem;
		height: 2.2rem;
		transform: rotate(2.5deg);
	}

	.dr-window {
		position: absolute;
		top: 1rem;
		left: 3.5%;
		width: 27%;
		max-width: 11.4rem;
		height: 9.2rem;
		z-index: 1;
	}

	.dr-window-rod {
		position: absolute;
		top: -0.35rem;
		left: -0.8rem;
		right: -0.8rem;
		height: 0.26rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d9a363, #9a6a3a);
		box-shadow: 0 0.08rem 0 #7a4f28;
	}

	.dr-window-frame {
		position: absolute;
		inset: 0;
		border-radius: 0.95rem;
		border: 0.4rem solid #fffaf0;
		background: #bfe3fb;
		box-shadow:
			0 0.35rem 0.7rem rgba(110, 70, 35, 0.2),
			0 0 0 2px #d9c2a2,
			inset 0 0 0 2px rgba(150, 110, 70, 0.18);
		overflow: hidden;
	}

	.dr-window-sky {
		position: absolute;
		inset: 0;
		border-radius: 0.5rem;
		overflow: hidden;
	}

	.dr-window-sky :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dr-mullion-v {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 50%;
		width: 0.2rem;
		background: #fffaf0;
		transform: translateX(-50%);
		box-shadow: 0 0 0 1px rgba(150, 110, 70, 0.15);
	}

	.dr-mullion-h {
		position: absolute;
		left: 0;
		right: 0;
		top: 48%;
		height: 0.2rem;
		background: #fffaf0;
		box-shadow: 0 0 0 1px rgba(150, 110, 70, 0.15);
	}

	.dr-curtain {
		position: absolute;
		top: -0.42rem;
		width: 1.75rem;
		height: 10.2rem;
		z-index: 2;
		border-radius: 0.85rem 0.85rem 0.55rem 0.55rem;
		background: repeating-linear-gradient(90deg, #e98b8b 0 0.36rem, #f4a3a3 0.36rem 0.72rem);
		box-shadow: 0 0.22rem 0.42rem rgba(120, 60, 40, 0.18);
		transform-origin: 50% 0;
		animation: dm-curtain-sway 4.4s ease-in-out infinite;
		pointer-events: none;
	}

	.dr-curtain::after {
		content: '';
		position: absolute;
		left: -0.05rem;
		right: -0.05rem;
		top: 55%;
		height: 0.28rem;
		border-radius: 999px;
		background: #f5c84c;
		box-shadow: 0 0.06rem 0 rgba(160, 110, 20, 0.4);
	}

	.dr-curtain-l {
		left: -0.9rem;
	}

	.dr-curtain-r {
		right: -0.9rem;
		animation-delay: -2.2s;
	}

	.dr-sill {
		position: absolute;
		left: -0.6rem;
		right: -0.6rem;
		bottom: -0.5rem;
		height: 0.44rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #e2b376, #c58a4d);
		box-shadow: 0 0.14rem 0 #9a6a3a;
	}

	.dr-sill-plant {
		position: absolute;
		right: 0.7rem;
		bottom: 0.34rem;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 0.5rem 0.5rem 0.3rem 0.3rem;
		background: radial-gradient(circle at 35% 30%, #7cc47e, #4f9a55 70%);
		box-shadow: inset 0 -0.15rem 0 rgba(40, 90, 45, 0.35);
	}

	.dr-lamp {
		position: absolute;
		top: 0.05rem;
		right: 4.5%;
		width: 4rem;
		height: 5.2rem;
		z-index: 2;
		pointer-events: none;
	}

	.dr-lamp-cord {
		position: absolute;
		top: 0;
		left: 50%;
		width: 2px;
		height: 1.3rem;
		background: #8a5726;
		transform: translateX(-50%);
	}

	.dr-lamp-shade {
		position: absolute;
		top: 1.15rem;
		left: 50%;
		width: 3.3rem;
		height: 1.75rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #ffe08a, #f5a623 72%, #e08f12);
		clip-path: polygon(20% 0, 80% 0, 100% 100%, 0 100%);
		border-radius: 0.3rem;
		box-shadow: 0 0.22rem 0.4rem rgba(120, 80, 20, 0.22);
	}

	.dr-lamp-shade::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.2rem;
		width: 0.5rem;
		height: 0.4rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #fff6cf;
		box-shadow: 0 0 0.5rem rgba(255, 240, 180, 0.9);
	}

	.dr-lamp-glow {
		position: absolute;
		top: 2.4rem;
		left: 50%;
		width: 3.4rem;
		height: 3rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(
			ellipse at 50% 20%,
			rgba(255, 222, 128, 0.85),
			rgba(255, 222, 128, 0) 72%
		);
		animation: dm-lamp-pulse 3.2s ease-in-out infinite;
	}

	.dr-mirror {
		position: absolute;
		top: 6.35rem;
		right: 9%;
		width: 4.1rem;
		height: 5.7rem;
		z-index: 2;
		border-radius: 50% 50% 0.7rem 0.7rem / 42% 42% 0.7rem 0.7rem;
		border: 0.32rem solid #c58a4d;
		background: linear-gradient(160deg, #d8f0ff, #f8fcff 45%, #cfe7f7);
		box-shadow:
			0 0.25rem 0.5rem rgba(90, 55, 20, 0.2),
			inset 0 0 0 0.18rem rgba(255, 255, 255, 0.65);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease,
			transform 200ms ease;
	}

	.dr-mirror.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.6),
			0 0 1.6rem 0.35rem rgba(245, 166, 35, 0.6),
			inset 0 0 0 0.18rem rgba(255, 255, 255, 0.8);
		transform: translateY(-0.1rem) scale(1.03);
	}

	.dr-mirror-glass {
		position: absolute;
		inset: 0.28rem;
		border-radius: inherit;
		background: linear-gradient(130deg, rgba(255, 255, 255, 0.8), transparent 46%);
		pointer-events: none;
	}

	.dr-mirror-shine {
		position: absolute;
		top: 0.7rem;
		left: 0.6rem;
		width: 0.36rem;
		height: 1.7rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.75);
		transform: rotate(18deg);
	}

	.dr-dresser {
		position: absolute;
		top: 12.15rem;
		right: 5%;
		width: 6.4rem;
		height: 4.15rem;
		z-index: 3;
		display: flex;
		flex-direction: column;
		justify-content: space-evenly;
		padding: 0.3rem 0.42rem;
		border-radius: 0.55rem 0.55rem 0.35rem 0.35rem;
		background: linear-gradient(180deg, #d9a363, #b97c42);
		box-shadow:
			0 0.3rem 0.55rem rgba(90, 55, 20, 0.25),
			inset 0 0.14rem 0 rgba(255, 235, 205, 0.55);
	}

	.dr-dresser-top {
		position: absolute;
		top: -0.26rem;
		left: -0.22rem;
		right: -0.22rem;
		height: 0.34rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #f0c78e, #cf9355);
		box-shadow: 0 0.08rem 0 rgba(120, 75, 30, 0.35);
	}

	.dr-dresser i {
		position: relative;
		display: block;
		height: 0.46rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #f8e6c8, #efd4ad);
		box-shadow: inset 0 0 0 1px rgba(140, 90, 40, 0.22);
	}

	.dr-dresser i::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		transform: translate(-50%, -50%);
		background: #b07436;
		box-shadow: inset 0 0.05rem 0 rgba(255, 235, 200, 0.5);
	}

	.dr-perfume {
		position: absolute;
		top: -0.85rem;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 0.18rem 0.18rem 0.24rem 0.24rem;
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.4);
	}

	.dr-perfume::before {
		content: '';
		position: absolute;
		top: -0.2rem;
		left: 50%;
		width: 0.24rem;
		height: 0.22rem;
		transform: translateX(-50%);
		border-radius: 0.1rem 0.1rem 0 0;
		background: #f5c84c;
	}

	.dr-perfume-1 {
		left: 0.9rem;
		background: linear-gradient(180deg, #f4a3a3, #e07070);
	}

	.dr-perfume-2 {
		left: 1.75rem;
		top: -0.7rem;
		height: 0.48rem;
		background: linear-gradient(180deg, #a9dcff, #5aa9e6);
	}

	.dr-plant {
		position: absolute;
		top: 11.25rem;
		left: 29.5%;
		width: 3.2rem;
		height: 5.1rem;
		z-index: 2;
		pointer-events: none;
	}

	.dr-leaf {
		position: absolute;
		width: 1.5rem;
		height: 0.72rem;
		border-radius: 999px 0 999px 0;
		background: #5da85f;
		transform-origin: left center;
		animation: dm-leaf-sway 3.2s ease-in-out infinite;
	}

	.dr-leaf-1 {
		top: 0.25rem;
		left: 1.45rem;
		transform: rotate(-38deg);
	}

	.dr-leaf-2 {
		top: 0.85rem;
		left: 1.55rem;
		background: #6bb86c;
		transform: rotate(16deg) scaleX(-1);
		animation-delay: -1.1s;
	}

	.dr-leaf-3 {
		top: 1.45rem;
		left: 1.4rem;
		background: #4f9a55;
		transform: rotate(-12deg) scale(0.9);
		animation-delay: -2.1s;
	}

	.dr-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.8rem;
		height: 1.55rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.65rem 0.65rem;
		background: linear-gradient(180deg, #e98b8b, #c96a6a);
		box-shadow:
			0 0.18rem 0.32rem rgba(100, 50, 40, 0.22),
			inset 0 0.14rem 0 rgba(255, 220, 220, 0.45);
	}

	.dr-pot::before {
		content: '';
		position: absolute;
		top: -0.18rem;
		left: -0.12rem;
		right: -0.12rem;
		height: 0.32rem;
		border-radius: 0.2rem;
		background: #f4a3a3;
	}

	.dr-rug {
		position: absolute;
		top: 15.35rem;
		left: 17%;
		width: 27%;
		height: 2.3rem;
		z-index: 1;
		border-radius: 50%;
		background: repeating-radial-gradient(
			ellipse at center,
			#f4a3a3 0 0.34rem,
			#fff3dd 0.34rem 0.6rem,
			#e98b8b 0.6rem 0.9rem
		);
		opacity: 0.92;
		box-shadow: 0 0.18rem 0.35rem rgba(120, 70, 40, 0.18);
	}

	.dr-tryon {
		position: absolute;
		top: 6.35rem;
		left: 50%;
		width: 11.6rem;
		height: 6.8rem;
		z-index: 2;
		transform: translateX(-50%);
		display: flex;
		align-items: flex-end;
		justify-content: center;
		pointer-events: none;
		transition:
			transform 200ms ease,
			filter 200ms ease;
	}

	.dr-tryon-ring {
		position: absolute;
		bottom: 0.1rem;
		left: 50%;
		width: 9.8rem;
		height: 2.7rem;
		transform: translateX(-50%);
		border-radius: 50%;
		border: 0.22rem dashed rgba(224, 143, 18, 0.55);
		background: radial-gradient(
			ellipse at center,
			rgba(255, 236, 180, 0.82) 0 52%,
			rgba(245, 166, 35, 0.2) 54% 100%
		);
		box-shadow: inset 0 0 0 0.18rem rgba(255, 248, 225, 0.65);
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease,
			background 200ms ease;
	}

	.dr-tryon-spot {
		position: absolute;
		bottom: 0.55rem;
		left: 50%;
		width: 7.2rem;
		height: 1.9rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(ellipse at center, rgba(255, 255, 255, 0.55), transparent 70%);
	}

	.dr-tryon-arrow {
		position: absolute;
		bottom: 0.45rem;
		right: 0.35rem;
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: #fff7e6;
		border: 2px solid #f5a623;
		color: #b9740f;
		font-size: 1rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.4rem rgba(120, 80, 20, 0.2);
		animation: dm-target-pulse 1.6s ease-in-out infinite;
	}

	.dr-tryon.hot {
		filter: brightness(1.04);
		transform: translateX(-50%) scale(1.04);
	}

	.dr-tryon.hot .dr-tryon-ring,
	.dr-tryon.glow .dr-tryon-ring {
		border-style: solid;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.35),
			0 0 1.4rem rgba(245, 166, 35, 0.55);
		background: radial-gradient(
			ellipse at center,
			rgba(255, 236, 180, 0.95) 0 56%,
			rgba(245, 166, 35, 0.34) 58% 100%
		);
	}

	.dr-tryon.glow .dr-tryon-arrow {
		background: #f5a623;
		color: #ffffff;
	}

	.dr-bunny {
		top: 5.1rem;
		left: 50%;
		margin-left: -2.7rem;
		width: 5.4rem;
		height: 5.4rem;
	}

	.dr-rail {
		position: relative;
		z-index: 5;
		margin-top: 17.15rem;
		padding: 1.3rem 0.55rem 0.5rem;
		border-radius: 1.15rem;
		background: linear-gradient(180deg, #fffaf0, #f7e8d2);
		box-shadow:
			0 0.38rem 0.85rem rgba(90, 55, 20, 0.2),
			inset 0 0 0 1px #efdcc0,
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.7);
	}

	.dr-rail-frame {
		position: absolute;
		top: 0.26rem;
		bottom: 0.3rem;
		left: 0.22rem;
		right: 0.22rem;
		border-radius: 0.95rem;
		border: 0.16rem solid rgba(196, 148, 92, 0.45);
		border-top: none;
		pointer-events: none;
	}

	.dr-rail-bar {
		position: absolute;
		top: 0.46rem;
		left: 0.6rem;
		right: 0.6rem;
		height: 0.36rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d9a363, #a86d34);
		box-shadow: 0 0.12rem 0 #7a4f28;
	}

	.dr-rail-finial {
		position: absolute;
		top: 0.26rem;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffe08a, #d9a363 60%, #a86d34);
		box-shadow: 0 0.12rem 0.2rem rgba(80, 50, 20, 0.3);
	}

	.dr-rail-finial-l {
		left: 0.05rem;
	}

	.dr-rail-finial-r {
		right: 0.05rem;
	}

	.dr-option {
		background: linear-gradient(180deg, #fffdf7, #f8ecd8);
		border-color: #ecd9bd;
		box-shadow:
			0 0.2rem 0.36rem rgba(90, 55, 20, 0.16),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.8);
	}

	.dr-option:hover:not(:disabled) {
		transform: translateY(-0.42rem) rotate(-1.2deg);
		box-shadow:
			0 0.5rem 0.7rem rgba(90, 55, 20, 0.2),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.85);
	}

	.dr-option .dw-hook {
		position: absolute;
		top: -0.92rem;
		left: 50%;
		width: 0.5rem;
		height: 0.92rem;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.dr-option .dw-hook::before {
		content: '';
		position: absolute;
		top: 0;
		left: 50%;
		width: 0.2rem;
		height: 0.62rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #c58a4d;
	}

	.dr-option .dw-hook::after {
		content: '';
		position: absolute;
		top: 0.02rem;
		left: 50%;
		width: 0.34rem;
		height: 0.34rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #f5c84c;
		box-shadow: 0 0.05rem 0 rgba(140, 95, 20, 0.5);
	}

	/* ── B — Twilight boutique mirror (bt-) ────────────────────────────────── */
	.bt-stage {
		background: linear-gradient(
			180deg,
			#2f2748 0%,
			#3d2f5c 40%,
			#4a3766 62%,
			#4a2f45 63%,
			#3a2538 100%
		);
		padding: 0.6rem 0.7rem 0.85rem;
		min-height: 28rem;
	}

	.bt-room {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.bt-wallpaper {
		position: absolute;
		inset: 0 0 10.5rem 0;
		background:
			radial-gradient(circle at 25% 25%, rgba(255, 214, 150, 0.13) 0 0.16rem, transparent 0.18rem) 0
				0 / 1.6rem 1.6rem,
			radial-gradient(circle at 75% 75%, rgba(255, 214, 150, 0.08) 0 0.12rem, transparent 0.14rem) 0
				0 / 1.6rem 1.6rem;
	}

	.bt-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 10.6rem;
		background:
			repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.18) 0 2px, transparent 2px 1.4rem),
			linear-gradient(180deg, #5a3b45, #3c2632);
	}

	.bt-pool {
		position: absolute;
		left: 4%;
		top: 11.5rem;
		width: 34%;
		height: 6rem;
		border-radius: 50%;
		background: radial-gradient(ellipse at center, rgba(255, 196, 110, 0.35), transparent 70%);
		filter: blur(0.3rem);
		animation: dm-lamp-pulse 4.2s ease-in-out infinite;
	}

	.bt-bokeh {
		position: absolute;
		inset: 0;
	}

	.bt-bokeh-dot {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 224, 150, 0.75), rgba(255, 224, 150, 0));
		animation: dm-mote-float 8s ease-in-out infinite;
	}

	.bt-bokeh-dot:nth-child(1) {
		left: 40%;
		top: 14%;
	}
	.bt-bokeh-dot:nth-child(2) {
		left: 58%;
		top: 32%;
		animation-delay: -2.4s;
	}
	.bt-bokeh-dot:nth-child(3) {
		left: 36%;
		top: 44%;
		width: 0.3rem;
		height: 0.3rem;
		animation-delay: -4.6s;
	}
	.bt-bokeh-dot:nth-child(4) {
		left: 64%;
		top: 22%;
		width: 0.34rem;
		height: 0.34rem;
		animation-delay: -6.2s;
	}

	.bt-window {
		position: absolute;
		top: 0.9rem;
		right: 3.5%;
		width: 26%;
		max-width: 10.4rem;
		height: 8.8rem;
		z-index: 2;
	}

	.bt-window-frame {
		position: absolute;
		inset: 0;
		border-radius: 0.75rem;
		border: 0.36rem solid #2a1f3d;
		background: #121026;
		box-shadow:
			0 0.35rem 0.7rem rgba(0, 0, 0, 0.35),
			0 0 0 2px #e8bf6a;
		overflow: hidden;
	}

	.bt-window-sky {
		position: absolute;
		inset: 0;
		border-radius: 0.4rem;
		overflow: hidden;
	}

	.bt-window-sky :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		filter: saturate(0.82) brightness(0.86);
	}

	.bt-mullion-v {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 50%;
		width: 0.2rem;
		background: #2a1f3d;
		transform: translateX(-50%);
	}

	.bt-mullion-h {
		position: absolute;
		left: 0;
		right: 0;
		top: 47%;
		height: 0.2rem;
		background: #2a1f3d;
	}

	.bt-rain {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}

	.bt-raindrop {
		position: absolute;
		top: -1rem;
		width: 0.12rem;
		height: 0.85rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(200, 225, 255, 0), rgba(210, 232, 255, 0.75));
		animation: dm-rain-fall 1.4s linear infinite;
	}

	.bt-raindrop:nth-child(1) {
		left: 14%;
		animation-delay: -0.2s;
	}
	.bt-raindrop:nth-child(2) {
		left: 32%;
		animation-delay: -0.75s;
	}
	.bt-raindrop:nth-child(3) {
		left: 52%;
		animation-delay: -0.45s;
	}
	.bt-raindrop:nth-child(4) {
		left: 70%;
		animation-delay: -1.05s;
	}
	.bt-raindrop:nth-child(5) {
		left: 86%;
		animation-delay: -0.6s;
	}

	.bt-sill {
		position: absolute;
		left: -0.5rem;
		right: -0.5rem;
		bottom: -0.42rem;
		height: 0.4rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #e8bf6a, #a8773a);
		box-shadow: 0 0.14rem 0 #6a4620;
	}

	.bt-curtain {
		position: absolute;
		top: -0.4rem;
		left: -0.95rem;
		width: 2.4rem;
		height: 9.9rem;
		z-index: 2;
		border-radius: 0.9rem 0.4rem 1.6rem 0.5rem;
		background: repeating-linear-gradient(
			90deg,
			#7c3f6b 0 0.34rem,
			#9b5a86 0.34rem 0.68rem,
			#6a315b 0.68rem 1.02rem
		);
		box-shadow: 0 0.26rem 0.5rem rgba(0, 0, 0, 0.3);
		transform-origin: 50% 0;
		animation: dm-curtain-sway 5s ease-in-out infinite;
	}

	.bt-tassel {
		position: absolute;
		left: 1.15rem;
		top: 4.8rem;
		z-index: 3;
		width: 0.36rem;
		height: 1.5rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffe08a, #e8bf6a 60%, #a8773a);
		box-shadow: 0 0.1rem 0.2rem rgba(0, 0, 0, 0.3);
	}

	.bt-tassel::before {
		content: '';
		position: absolute;
		top: -0.22rem;
		left: 50%;
		width: 0.56rem;
		height: 0.4rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #ffe08a;
	}

	.bt-lamp {
		position: absolute;
		top: 0.6rem;
		left: 46%;
		width: 3.6rem;
		height: 5.4rem;
		z-index: 2;
		pointer-events: none;
	}

	.bt-lamp-arm {
		position: absolute;
		top: 0;
		left: 50%;
		width: 0.22rem;
		height: 1rem;
		background: #a8773a;
		transform: translateX(-50%);
	}

	.bt-lamp-arm::before {
		content: '';
		position: absolute;
		top: -0.1rem;
		left: 50%;
		width: 0.7rem;
		height: 0.3rem;
		transform: translateX(-50%);
		border-radius: 0.2rem;
		background: #e8bf6a;
	}

	.bt-lamp-shade {
		position: absolute;
		top: 0.9rem;
		left: 50%;
		width: 2.7rem;
		height: 1.55rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #ffe4a0, #f0b64a 70%, #c9882a);
		clip-path: polygon(22% 0, 78% 0, 100% 100%, 0 100%);
		border-radius: 0.25rem;
		box-shadow: 0 0.2rem 0.4rem rgba(0, 0, 0, 0.3);
	}

	.bt-lamp-glow {
		position: absolute;
		top: 2rem;
		left: 50%;
		width: 3.6rem;
		height: 3.2rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(
			ellipse at 50% 15%,
			rgba(255, 214, 120, 0.8),
			rgba(255, 214, 120, 0) 72%
		);
		animation: dm-lamp-pulse 3.4s ease-in-out infinite;
	}

	.bt-shelf {
		position: absolute;
		top: 7.9rem;
		left: 48%;
		width: 7.4rem;
		height: 0.44rem;
		z-index: 2;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #e8bf6a, #8a5a3c);
		box-shadow: 0 0.22rem 0.4rem rgba(0, 0, 0, 0.3);
	}

	.bt-shelf-box {
		position: absolute;
		left: 0.6rem;
		bottom: 0.4rem;
		width: 1.5rem;
		height: 1.2rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #f4a3a3, #c96a6a);
		box-shadow: inset 0 0.12rem 0 rgba(255, 230, 230, 0.4);
	}

	.bt-shelf-box::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.2rem;
		width: 0.5rem;
		height: 0.14rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #fff3dd;
		opacity: 0.8;
	}

	.bt-shelf-vase {
		position: absolute;
		right: 0.9rem;
		bottom: 0.4rem;
		width: 1.1rem;
		height: 1.7rem;
		border-radius: 45% 45% 40% 40% / 55% 55% 30% 30%;
		background: linear-gradient(180deg, #bfe3fb, #5aa9e6);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.45);
	}

	.bt-rug {
		position: absolute;
		top: 15.9rem;
		left: 24%;
		width: 44%;
		height: 2.7rem;
		z-index: 1;
		border-radius: 50%;
		background: repeating-radial-gradient(
			ellipse at center,
			#b5597e 0 0.4rem,
			#f4a3a3 0.4rem 0.62rem,
			#6f3b6a 0.62rem 0.95rem
		);
		opacity: 0.9;
		box-shadow: 0 0.2rem 0.4rem rgba(0, 0, 0, 0.3);
	}

	.bt-boxes {
		position: absolute;
		top: 12.9rem;
		right: 5%;
		width: 5rem;
		height: 4.2rem;
		z-index: 2;
	}

	.bt-box {
		position: absolute;
		border-radius: 0.25rem;
		box-shadow:
			0 0.25rem 0.4rem rgba(0, 0, 0, 0.3),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.25);
	}

	.bt-box::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.34rem;
		transform: translateX(-50%);
		background: rgba(255, 240, 210, 0.55);
	}

	.bt-box-1 {
		left: 0;
		bottom: 0;
		width: 3.4rem;
		height: 2.5rem;
		background: linear-gradient(180deg, #d88aa8, #a4537a);
	}

	.bt-box-2 {
		left: 1.1rem;
		bottom: 2.35rem;
		width: 2.4rem;
		height: 1.6rem;
		background: linear-gradient(180deg, #8fb6e8, #5878b8);
	}

	.bt-plant {
		position: absolute;
		top: 11.9rem;
		right: 30%;
		width: 3.4rem;
		height: 5rem;
		z-index: 2;
		pointer-events: none;
	}

	.bt-leaf {
		position: absolute;
		width: 1.45rem;
		height: 0.7rem;
		border-radius: 999px 0 999px 0;
		background: #4f8a72;
		transform-origin: left center;
		animation: dm-leaf-sway 3.4s ease-in-out infinite;
	}

	.bt-leaf-1 {
		top: 0.2rem;
		left: 1.45rem;
		transform: rotate(-36deg);
	}

	.bt-leaf-2 {
		top: 0.8rem;
		left: 1.55rem;
		background: #63a58a;
		transform: rotate(18deg) scaleX(-1);
		animation-delay: -1.2s;
	}

	.bt-leaf-3 {
		top: 1.4rem;
		left: 1.4rem;
		background: #3f7560;
		transform: rotate(-10deg) scale(0.9);
		animation-delay: -2.3s;
	}

	.bt-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.8rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.65rem 0.65rem;
		background: linear-gradient(180deg, #e8bf6a, #a8773a);
		box-shadow: 0 0.18rem 0.32rem rgba(0, 0, 0, 0.3);
	}

	.bt-mirror-stage {
		position: absolute;
		top: 2.7rem;
		left: 4.5%;
		width: 13.6rem;
		height: 14.6rem;
		z-index: 3;
		pointer-events: none;
		border-radius: 2rem;
		border: 2px solid transparent;
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease,
			transform 200ms ease,
			filter 200ms ease;
	}

	.bt-mirror {
		position: absolute;
		top: 0.2rem;
		left: 50%;
		width: 7.8rem;
		height: 10.3rem;
		transform: translateX(-50%);
		border-radius: 50%;
		border: 0.42rem solid #e8bf6a;
		background: radial-gradient(circle at 38% 28%, #fdf7ff, #d9ecff 44%, #b9c9ee 72%, #8fa2d6 100%);
		box-shadow:
			0 0.4rem 0.8rem rgba(0, 0, 0, 0.35),
			inset 0 0 0 0.18rem rgba(255, 255, 255, 0.6);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.bt-mirror-glass {
		position: absolute;
		inset: 0.2rem;
		border-radius: 50%;
		background: linear-gradient(135deg, rgba(255, 255, 255, 0.78), transparent 42%);
		pointer-events: none;
	}

	.bt-mirror-shine {
		position: absolute;
		top: 1.2rem;
		left: 1rem;
		width: 0.4rem;
		height: 2.4rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.7);
		transform: rotate(20deg);
	}

	.bt-bulb {
		position: absolute;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #fffbe6, #ffd166 58%, #f5a623);
		box-shadow: 0 0 0.7rem 0.18rem rgba(255, 209, 102, 0.75);
		animation: dm-bulb-glow 2.4s ease-in-out infinite;
	}

	.bt-bulb:nth-of-type(1) {
		top: -0.55rem;
		left: 50%;
		margin-left: -0.36rem;
	}
	.bt-bulb:nth-of-type(2) {
		top: 11%;
		right: -0.72rem;
		animation-delay: -0.6s;
	}
	.bt-bulb:nth-of-type(3) {
		top: 43%;
		right: -0.95rem;
		animation-delay: -1.1s;
	}
	.bt-bulb:nth-of-type(4) {
		bottom: 9%;
		right: -0.62rem;
		animation-delay: -1.7s;
	}
	.bt-bulb:nth-of-type(5) {
		bottom: -0.62rem;
		left: 50%;
		margin-left: -0.36rem;
		animation-delay: -0.35s;
	}
	.bt-bulb:nth-of-type(6) {
		bottom: 9%;
		left: -0.62rem;
		animation-delay: -0.9s;
	}
	.bt-bulb:nth-of-type(7) {
		top: 43%;
		left: -0.95rem;
		animation-delay: -1.4s;
	}
	.bt-bulb:nth-of-type(8) {
		top: 11%;
		left: -0.72rem;
		animation-delay: -2s;
	}

	.bt-pedestal {
		position: absolute;
		left: 50%;
		bottom: 0.2rem;
		width: 8.6rem;
		height: 2.2rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(ellipse at center, #6d4a7a 0 58%, #3e2a52 60% 100%);
		box-shadow:
			0 0.3rem 0.6rem rgba(0, 0, 0, 0.4),
			inset 0 0.16rem 0 rgba(255, 220, 255, 0.18);
	}

	.bt-stage-ring {
		position: absolute;
		left: 50%;
		bottom: 0.5rem;
		width: 7.2rem;
		height: 1.6rem;
		transform: translateX(-50%);
		border-radius: 50%;
		border: 0.2rem dashed rgba(255, 214, 120, 0.7);
		box-shadow: 0 0 0.9rem rgba(255, 209, 102, 0.35);
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease;
	}

	.bt-drop-arrow {
		position: absolute;
		right: 0.2rem;
		bottom: 0.85rem;
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: #fff7e6;
		border: 2px solid #9b7ed9;
		color: #6d4a9a;
		font-size: 1rem;
		font-weight: 800;
		box-shadow: 0 0.2rem 0.4rem rgba(0, 0, 0, 0.3);
		animation: dm-target-pulse 1.6s ease-in-out infinite;
	}

	.bt-bunny {
		top: 6.1rem;
		left: 50%;
		margin-left: -2.55rem;
		width: 5.1rem;
		height: 5.1rem;
	}

	.bt-mirror-stage.hot {
		filter: brightness(1.08);
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.55),
			0 0 1.6rem 0.3rem rgba(255, 209, 102, 0.55);
		transform: scale(1.015);
	}

	.bt-mirror-stage.hot .bt-stage-ring {
		border-style: solid;
		border-color: #ffd166;
		box-shadow: 0 0 1.2rem 0.3rem rgba(255, 209, 102, 0.7);
	}

	.bt-mirror-stage.glow {
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.65),
			0 0 2rem 0.45rem rgba(255, 209, 102, 0.65);
		transform: scale(1.02);
	}

	.bt-mirror-stage.glow .bt-mirror {
		border-color: #ffd166;
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.55),
			0 0 1.8rem 0.4rem rgba(255, 209, 102, 0.75);
	}

	.bt-mirror-stage.glow .bt-stage-ring {
		border-style: solid;
		border-color: #f5a623;
	}

	.bt-rack {
		position: relative;
		z-index: 5;
		margin-top: 17.4rem;
		padding: 1.5rem 0.6rem 0.5rem;
		border-radius: 1.1rem;
		background: linear-gradient(180deg, #3a2c56, #2b2042);
		box-shadow:
			0 0.4rem 0.9rem rgba(0, 0, 0, 0.4),
			inset 0 0 0 1px rgba(232, 191, 106, 0.32),
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.08);
	}

	.bt-rack-bar {
		position: absolute;
		top: 0.52rem;
		left: 0.75rem;
		right: 0.75rem;
		height: 0.32rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffe59a, #d9a94a 55%, #9a7028);
		box-shadow: 0 0.12rem 0 #6a4a18;
	}

	.bt-rack-post {
		position: absolute;
		top: 0.3rem;
		width: 0.36rem;
		height: 1.9rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #ffe59a, #a8773a);
		box-shadow: 0 0.1rem 0 rgba(0, 0, 0, 0.35);
	}

	.bt-rack-post-l {
		left: 0.28rem;
	}

	.bt-rack-post-r {
		right: 0.28rem;
	}

	.bt-rack-tag {
		position: absolute;
		top: 0.5rem;
		right: 1.2rem;
		width: 1.4rem;
		height: 1.9rem;
		background: linear-gradient(180deg, #fff7e6, #f4e3c4);
		clip-path: polygon(50% 0, 100% 28%, 100% 100%, 0 100%, 0 28%);
		box-shadow: 0 0.15rem 0.3rem rgba(0, 0, 0, 0.3);
		transform: rotate(8deg);
	}

	.bt-rack-tag::before {
		content: '';
		position: absolute;
		top: 0.44rem;
		left: 50%;
		width: 0.3rem;
		height: 0.3rem;
		margin-left: -0.15rem;
		border-radius: 50%;
		background: #c96a6a;
	}

	.bt-option {
		background: linear-gradient(180deg, #fffaf2, #f3e6fb);
		border-color: #c9b4e8;
		box-shadow:
			0 0.22rem 0.42rem rgba(0, 0, 0, 0.35),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.8);
	}

	.bt-option:hover:not(:disabled) {
		transform: translateY(-0.36rem) translateX(0.14rem) rotate(1.2deg);
		box-shadow:
			0 0.55rem 0.8rem rgba(0, 0, 0, 0.4),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.85);
	}

	.bt-option .dw-hook {
		position: absolute;
		top: -1.28rem;
		left: 50%;
		width: 2.5rem;
		height: 1.3rem;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.bt-option .dw-hook::before {
		content: '';
		position: absolute;
		top: 0;
		left: 50%;
		width: 0.66rem;
		height: 0.72rem;
		margin-left: -0.4rem;
		border: 0.15rem solid #e8bf6a;
		border-bottom-color: transparent;
		border-left-color: transparent;
		border-radius: 50%;
		transform: rotate(-38deg);
	}

	.bt-option .dw-hook::after {
		content: '';
		position: absolute;
		bottom: 0;
		left: 0;
		width: 100%;
		height: 0.6rem;
		background: linear-gradient(180deg, #ffe59a, #c9963a);
		clip-path: polygon(50% 100%, 0 6%, 8% 0, 50% 82%, 92% 0, 100% 6%);
	}

	/* ── C — Snow-day attic trunk (at-) ────────────────────────────────────── */
	.at-stage {
		background: linear-gradient(
			180deg,
			#3b2a22 0%,
			#523629 38%,
			#5f3f2e 62%,
			#6a4229 63%,
			#4a2d1e 100%
		);
		padding: 0.6rem 0.7rem 0.85rem;
		min-height: 27.8rem;
	}

	.at-room {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.at-roof {
		position: absolute;
		top: 0;
		width: 56%;
		height: 6rem;
		background: linear-gradient(180deg, #2e201a, #3b2720);
	}

	.at-roof-l {
		left: 0;
		clip-path: polygon(0 0, 100% 0, 0 100%);
	}

	.at-roof-r {
		right: 0;
		clip-path: polygon(0 0, 100% 0, 100% 100%);
	}

	.at-planks {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		bottom: 10.6rem;
		background: repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.16) 0 2px, transparent 2px 1.5rem);
	}

	.at-beam {
		position: absolute;
		top: -0.6rem;
		width: 0.46rem;
		height: 11rem;
		border-radius: 0.2rem;
		background: linear-gradient(90deg, #7a4a2c, #4a2a18);
		box-shadow: 0.14rem 0 0 rgba(0, 0, 0, 0.25);
		transform-origin: 50% 0;
	}

	.at-beam-l {
		left: 23%;
		transform: rotate(36deg);
	}

	.at-beam-r {
		right: 23%;
		transform: rotate(-36deg);
	}

	.at-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 10.6rem;
		background:
			repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.2) 0 2px, transparent 2px 1.4rem),
			linear-gradient(180deg, #6a4229, #3f2618);
	}

	.at-lights {
		position: absolute;
		top: 0.35rem;
		left: 4%;
		right: 4%;
		height: 2.4rem;
		z-index: 3;
	}

	.at-lights::before {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 0 0 50% 50% / 0 0 100% 100%;
		border-bottom: 2px solid rgba(232, 191, 106, 0.55);
	}

	.at-light {
		position: absolute;
		width: 0.42rem;
		height: 0.58rem;
		border-radius: 45% 45% 50% 50%;
		background: radial-gradient(circle at 40% 32%, #fffbe6, #ffd166 55%, #f5a623);
		box-shadow: 0 0 0.55rem 0.14rem rgba(255, 209, 102, 0.65);
		animation: dm-twinkle 2.6s ease-in-out infinite;
	}

	.at-light:nth-child(1) {
		left: 5%;
		top: 0.5rem;
	}
	.at-light:nth-child(2) {
		left: 16%;
		top: 0.92rem;
		animation-delay: -0.9s;
	}
	.at-light:nth-child(3) {
		left: 27%;
		top: 1.18rem;
		animation-delay: -1.6s;
	}
	.at-light:nth-child(4) {
		left: 38%;
		top: 1.32rem;
		animation-delay: -0.4s;
	}
	.at-light:nth-child(5) {
		left: 50%;
		top: 1.38rem;
		margin-left: -0.21rem;
		animation-delay: -2.1s;
	}
	.at-light:nth-child(6) {
		left: 61%;
		top: 1.32rem;
		animation-delay: -1.2s;
	}
	.at-light:nth-child(7) {
		left: 72%;
		top: 1.18rem;
		animation-delay: -0.7s;
	}
	.at-light:nth-child(8) {
		left: 83%;
		top: 0.92rem;
		animation-delay: -1.8s;
	}
	.at-light:nth-child(9) {
		left: 94%;
		top: 0.5rem;
		animation-delay: -0.2s;
	}

	.at-garland {
		position: absolute;
		top: 0.7rem;
		left: 50%;
		width: 10.8rem;
		height: 0.9rem;
		transform: translateX(-50%);
		z-index: 3;
	}

	.at-garland::before,
	.at-garland::after {
		content: '';
		position: absolute;
		top: 0;
		width: 1.7rem;
		height: 0.75rem;
		border-radius: 999px;
		background: radial-gradient(circle at 30% 40%, #5f8f6a, #2f5a3f 70%);
		box-shadow:
			0.5rem 0.2rem 0 -0.1rem #3f7560,
			-0.4rem 0.22rem 0 -0.12rem #4f8a58;
	}

	.at-garland::before {
		left: 0;
		transform: rotate(-16deg);
	}

	.at-garland::after {
		right: 0;
		transform: rotate(16deg) scaleX(-1);
	}

	.at-window {
		position: absolute;
		top: 0.95rem;
		left: 50%;
		width: 24%;
		max-width: 9.6rem;
		height: 7.2rem;
		transform: translateX(-50%);
		z-index: 2;
	}

	.at-window-frame {
		position: absolute;
		inset: 0;
		border-radius: 0.8rem 0.8rem 0.5rem 0.5rem;
		border: 0.38rem solid #f3e2cf;
		background: #cfe4f5;
		box-shadow:
			0 0.35rem 0.7rem rgba(0, 0, 0, 0.35),
			0 0 0 2px #a8773a,
			inset 0 0 0 2px rgba(120, 90, 60, 0.18);
		overflow: hidden;
	}

	.at-window-sky {
		position: absolute;
		inset: 0;
		border-radius: 0.4rem;
		overflow: hidden;
	}

	.at-window-sky :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		filter: saturate(0.9) brightness(1.03);
	}

	.at-mullion-v {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 50%;
		width: 0.2rem;
		background: #f3e2cf;
		transform: translateX(-50%);
	}

	.at-mullion-h {
		position: absolute;
		left: 0;
		right: 0;
		top: 48%;
		height: 0.2rem;
		background: #f3e2cf;
	}

	.at-frost {
		position: absolute;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 255, 255, 0.85), rgba(255, 255, 255, 0) 70%);
	}

	.at-frost-1 {
		top: -0.6rem;
		left: -0.6rem;
	}

	.at-frost-2 {
		bottom: -0.6rem;
		right: -0.6rem;
	}

	.at-snow {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}

	.at-flake {
		position: absolute;
		top: -0.5rem;
		width: 0.22rem;
		height: 0.22rem;
		border-radius: 50%;
		background: #ffffff;
		opacity: 0.85;
		animation: dm-snow-fall 3.4s linear infinite;
	}

	.at-flake:nth-child(1) {
		left: 14%;
		animation-delay: -0.4s;
	}
	.at-flake:nth-child(2) {
		left: 32%;
		animation-delay: -1.5s;
	}
	.at-flake:nth-child(3) {
		left: 52%;
		animation-delay: -2.6s;
	}
	.at-flake:nth-child(4) {
		left: 70%;
		animation-delay: -0.9s;
	}
	.at-flake:nth-child(5) {
		left: 86%;
		animation-delay: -2.1s;
	}

	.at-sill {
		position: absolute;
		left: -0.55rem;
		right: -0.55rem;
		bottom: -0.46rem;
		height: 0.42rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #e2b376, #a8773a);
		box-shadow: 0 0.14rem 0 #6a461f;
	}

	.at-shelf {
		position: absolute;
		top: 8.5rem;
		right: 13%;
		width: 7rem;
		height: 0.44rem;
		z-index: 2;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #d9a363, #8a5726);
		box-shadow: 0 0.22rem 0.4rem rgba(0, 0, 0, 0.35);
	}

	.at-shelf::before,
	.at-shelf::after {
		content: '';
		position: absolute;
		top: 0.36rem;
		width: 0.3rem;
		height: 0.7rem;
		background: #6a4020;
		border-radius: 0 0 0.15rem 0.15rem;
	}

	.at-shelf::before {
		left: 0.5rem;
	}

	.at-shelf::after {
		right: 0.5rem;
	}

	.at-cocoa {
		position: absolute;
		left: 0.8rem;
		bottom: 0.4rem;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 0.25rem 0.25rem 0.6rem 0.6rem;
		background: linear-gradient(180deg, #f4a3a3, #d96a6a);
		box-shadow: inset 0 0.14rem 0 rgba(255, 230, 230, 0.5);
	}

	.at-cocoa::before {
		content: '';
		position: absolute;
		top: -0.12rem;
		left: -0.08rem;
		right: -0.08rem;
		height: 0.3rem;
		border-radius: 999px;
		background: #6a3f2a;
	}

	.at-cocoa::after {
		content: '';
		position: absolute;
		right: -0.42rem;
		top: 0.3rem;
		width: 0.6rem;
		height: 0.7rem;
		border: 0.16rem solid #f4a3a3;
		border-left: none;
		border-radius: 0 0.5rem 0.5rem 0;
	}

	.at-steam {
		position: absolute;
		bottom: 1.4rem;
		width: 0.22rem;
		height: 1.1rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.75));
		animation: dm-steam-rise 2.6s ease-in-out infinite;
	}

	.at-steam-1 {
		left: 0.4rem;
	}

	.at-steam-2 {
		left: 0.9rem;
		animation-delay: -1.3s;
	}

	.at-book {
		position: absolute;
		bottom: 0.4rem;
		height: 1.1rem;
		border-radius: 0.12rem;
		box-shadow: inset 0 -0.16rem 0 rgba(0, 0, 0, 0.18);
	}

	.at-book-1 {
		right: 1.1rem;
		width: 0.5rem;
		background: #5f8f6a;
	}

	.at-book-2 {
		right: 1.65rem;
		width: 0.58rem;
		height: 1.3rem;
		background: #c96a5a;
	}

	.at-rug {
		position: absolute;
		top: 15.35rem;
		left: 9%;
		width: 32%;
		height: 2.3rem;
		z-index: 1;
		border-radius: 50%;
		background: repeating-radial-gradient(
			ellipse at center,
			#c96a5a 0 0.36rem,
			#f3e2cf 0.36rem 0.58rem,
			#5f8f6a 0.58rem 0.9rem
		);
		opacity: 0.9;
		box-shadow: 0 0.18rem 0.35rem rgba(0, 0, 0, 0.3);
	}

	.at-lantern {
		position: absolute;
		top: 11.4rem;
		right: 6.5%;
		width: 2.8rem;
		height: 4.7rem;
		z-index: 3;
	}

	.at-lantern-handle {
		position: absolute;
		top: 0;
		left: 50%;
		width: 1.5rem;
		height: 1rem;
		transform: translateX(-50%);
		border: 0.16rem solid #c9963a;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}

	.at-lantern-body {
		position: absolute;
		top: 0.85rem;
		left: 50%;
		width: 2rem;
		height: 2.6rem;
		transform: translateX(-50%);
		border-radius: 0.55rem;
		border: 0.2rem solid #7a4f28;
		background: radial-gradient(circle at 50% 45%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1rem rgba(255, 210, 74, 0.6);
		animation: dm-lantern-pulse 3s ease-in-out infinite;
	}

	.at-lantern-body::before {
		content: '';
		position: absolute;
		top: -0.55rem;
		left: 50%;
		width: 2.1rem;
		height: 0.52rem;
		transform: translateX(-50%);
		border-radius: 999px 999px 0.2rem 0.2rem;
		background: #8b5a3c;
	}

	.at-lantern-body::after {
		content: '';
		position: absolute;
		bottom: -0.44rem;
		left: 50%;
		width: 2.2rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 0.2rem 0.2rem 999px 999px;
		background: #8b5a3c;
	}

	.at-lantern-glow {
		position: absolute;
		top: 1.1rem;
		left: 50%;
		width: 4.2rem;
		height: 4.2rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 214, 110, 0.4), transparent 70%);
		animation: dm-lamp-pulse 3.6s ease-in-out infinite;
		z-index: -1;
	}

	.at-plant {
		position: absolute;
		top: 12.4rem;
		left: 2.6%;
		width: 3.1rem;
		height: 4.6rem;
		z-index: 2;
		pointer-events: none;
	}

	.at-leaf {
		position: absolute;
		width: 1.4rem;
		height: 0.68rem;
		border-radius: 999px 0 999px 0;
		background: #5da85f;
		transform-origin: left center;
		animation: dm-leaf-sway 3.3s ease-in-out infinite;
	}

	.at-leaf-1 {
		top: 0.2rem;
		left: 1.35rem;
		transform: rotate(-34deg);
	}

	.at-leaf-2 {
		top: 0.75rem;
		left: 1.45rem;
		background: #6bb86c;
		transform: rotate(20deg) scaleX(-1);
		animation-delay: -1.2s;
	}

	.at-leaf-3 {
		top: 1.35rem;
		left: 1.3rem;
		background: #4f9a55;
		transform: rotate(-8deg) scale(0.9);
		animation-delay: -2.2s;
	}

	.at-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.7rem;
		height: 1.45rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.6rem 0.6rem;
		background: linear-gradient(180deg, #d9a363, #9a6a3a);
		box-shadow: 0 0.18rem 0.32rem rgba(0, 0, 0, 0.3);
	}

	.at-bunny {
		top: 7.6rem;
		left: 13%;
		width: 5.4rem;
		height: 5.4rem;
	}

	.at-trunk {
		position: absolute;
		top: 8.55rem;
		left: 52%;
		width: 12.2rem;
		height: 8.9rem;
		z-index: 3;
		transform: translateX(-50%);
		pointer-events: none;
		border-radius: 1.1rem;
		border: 2px solid transparent;
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease,
			transform 200ms ease,
			filter 200ms ease;
	}

	.at-trunk-lid {
		position: absolute;
		top: 0;
		left: 50%;
		width: 11rem;
		height: 3.1rem;
		transform: translateX(-50%) rotate(-3deg);
		transform-origin: 50% 100%;
		border-radius: 1.4rem 1.4rem 0.5rem 0.5rem;
		background: linear-gradient(180deg, #a86a3d, #7d4a26);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 225, 190, 0.35),
			0 0.2rem 0.45rem rgba(0, 0, 0, 0.3);
	}

	.at-trunk-lid::before {
		content: '';
		position: absolute;
		inset: 0.34rem 0.42rem;
		border-radius: 0.9rem 0.9rem 0.3rem 0.3rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(60, 32, 16, 0.28) 0 0.24rem,
				transparent 0.24rem 1.5rem
			),
			linear-gradient(180deg, #c58a55, #9a6234);
		box-shadow: inset 0 0.12rem 0 rgba(255, 235, 205, 0.35);
	}

	.at-trunk-body {
		position: absolute;
		bottom: 0;
		left: 50%;
		width: 11.8rem;
		height: 5.9rem;
		transform: translateX(-50%);
		border-radius: 0.5rem 0.5rem 0.8rem 0.8rem;
		background: linear-gradient(180deg, #b0743f, #8a5726 55%, #6e441f);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 229, 196, 0.35),
			0 0.4rem 0 #573516,
			0 0.7rem 0.9rem rgba(0, 0, 0, 0.35);
	}

	.at-trunk-body::before {
		content: '';
		position: absolute;
		inset: 0.4rem 0.5rem 0.4rem;
		border-radius: 0.4rem;
		background: repeating-linear-gradient(
			0deg,
			rgba(50, 28, 12, 0.25) 0 0.14rem,
			transparent 0.14rem 1.5rem
		);
	}

	.at-trunk-mouth {
		position: absolute;
		top: 0.5rem;
		left: 50%;
		width: 10.2rem;
		height: 4.2rem;
		transform: translateX(-50%);
		border-radius: 0.7rem;
		background: radial-gradient(ellipse at 50% 35%, #2a1a12 0 60%, #3c261a 100%);
		box-shadow:
			inset 0 0.3rem 0.5rem rgba(0, 0, 0, 0.6),
			0 0 0 0.16rem rgba(232, 191, 106, 0.45);
		overflow: hidden;
		display: grid;
		place-items: center;
		transition:
			box-shadow 200ms ease,
			background 200ms ease;
	}

	.at-trunk-ring {
		position: absolute;
		inset: 0.28rem;
		border-radius: 0.5rem;
		border: 0.18rem dashed rgba(255, 214, 120, 0.6);
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease;
	}

	.at-trunk-arrow {
		position: relative;
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 50%;
		background: #fff7e6;
		border: 2px solid #f5a623;
		color: #b9740f;
		font-size: 1.05rem;
		font-weight: 800;
		box-shadow: 0 0.2rem 0.45rem rgba(0, 0, 0, 0.35);
		animation: dm-target-pulse 1.6s ease-in-out infinite;
	}

	.at-trunk-strap {
		position: absolute;
		bottom: 0;
		width: 0.62rem;
		height: 5.9rem;
		z-index: 2;
		background: linear-gradient(180deg, #e8bf6a, #a8773a);
		box-shadow: inset 0 0 0 1px rgba(90, 55, 20, 0.35);
	}

	.at-trunk-strap-1 {
		left: 1.65rem;
	}

	.at-trunk-strap-2 {
		right: 1.65rem;
	}

	.at-trunk-latch {
		position: absolute;
		bottom: 5rem;
		left: 50%;
		width: 1.3rem;
		height: 1rem;
		transform: translateX(-50%);
		z-index: 3;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #ffe59a, #c9963a);
		box-shadow: 0 0.1rem 0.2rem rgba(0, 0, 0, 0.35);
	}

	.at-trunk.hot {
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.55),
			0 0 1.6rem 0.3rem rgba(255, 209, 102, 0.5);
		transform: translateX(-50%) scale(1.03);
	}

	.at-trunk.hot .at-trunk-ring {
		border-style: solid;
		border-color: #ffd166;
		box-shadow: inset 0 0 1rem rgba(255, 209, 102, 0.45);
	}

	.at-trunk.hot .at-trunk-mouth {
		box-shadow:
			inset 0 0.3rem 0.5rem rgba(0, 0, 0, 0.55),
			0 0 0 0.2rem rgba(255, 209, 102, 0.7),
			0 0 1.4rem rgba(255, 209, 102, 0.55);
	}

	.at-trunk.glow {
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.65),
			0 0 1.8rem 0.4rem rgba(255, 209, 102, 0.6);
		transform: translateX(-50%) scale(1.025);
	}

	.at-trunk.glow .at-trunk-body {
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 229, 196, 0.4),
			0 0.4rem 0 #573516,
			0 0 0 0.2rem rgba(245, 166, 35, 0.6),
			0 0 1.6rem rgba(245, 166, 35, 0.5);
	}

	.at-trunk.glow .at-trunk-ring {
		border-style: solid;
		border-color: #f5a623;
	}

	.at-rail {
		position: relative;
		z-index: 5;
		margin-top: 17.25rem;
		padding: 1.35rem 0.55rem 0.5rem;
		border-radius: 1.15rem;
		background: linear-gradient(180deg, #f6ead8, #e7d3b8);
		box-shadow:
			0 0.4rem 0.85rem rgba(0, 0, 0, 0.35),
			inset 0 0 0 1px #d9c2a2,
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.55);
	}

	.at-rail-bar {
		position: absolute;
		top: 0.5rem;
		left: 0.65rem;
		right: 0.65rem;
		height: 0.34rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffe59a, #c9963a 55%, #8a5f22);
		box-shadow: 0 0.12rem 0 #5e3f16;
	}

	.at-rail-rope {
		position: absolute;
		top: -0.1rem;
		width: 0.18rem;
		height: 0.9rem;
		background: repeating-linear-gradient(180deg, #d9a363 0 0.16rem, #8a5726 0.16rem 0.3rem);
	}

	.at-rail-rope-l {
		left: 1rem;
	}

	.at-rail-rope-r {
		right: 1rem;
	}

	.at-option {
		background: linear-gradient(180deg, #fffaf0, #f1e2cd);
		border-color: #d9c2a2;
		box-shadow:
			0 0.2rem 0.36rem rgba(0, 0, 0, 0.28),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.75);
	}

	.at-option:hover:not(:disabled) {
		transform: translateY(-0.4rem) rotate(0.9deg);
		box-shadow:
			0 0.5rem 0.72rem rgba(0, 0, 0, 0.32),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.8);
	}

	.at-option .dw-hook {
		position: absolute;
		top: -0.98rem;
		left: 50%;
		width: 1.2rem;
		height: 0.98rem;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.at-option .dw-hook::before {
		content: '';
		position: absolute;
		top: 0;
		left: 50%;
		width: 0.8rem;
		height: 0.78rem;
		margin-left: -0.4rem;
		border: 0.16rem solid #8a5a3b;
		border-bottom: none;
		border-radius: 0.5rem 0.5rem 0 0;
	}

	.at-option .dw-hook::after {
		content: '';
		position: absolute;
		bottom: 0;
		left: 50%;
		width: 0.36rem;
		height: 0.36rem;
		margin-left: -0.18rem;
		border-radius: 50%;
		background: #e8bf6a;
		box-shadow: inset 0 0 0 0.08rem #9a6a3a;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 0.95rem 0.7rem 1.15rem;
	}

	.dw-done-kicker {
		display: inline-block;
		margin-bottom: 0.5rem;
		padding: 0.14rem 0.58rem;
		border-radius: 999px;
		background: #fff4e2;
		border: 1px solid #f2dfc2;
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #b07a3a;
	}

	.dw-win-art {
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

	.dw-win-cue {
		display: block;
		width: 4.4rem;
		height: 4.4rem;
	}

	.dw-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dw-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.25rem;
		line-height: 1;
	}

	.dw-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.proto-done p {
		margin: 0 0 0.5rem;
		color: var(--ink-soft);
	}

	/* ── State panel ───────────────────────────────────────────────────────── */
	.proto-state {
		position: sticky;
		top: 1rem;
		padding: 0.9rem 0.95rem;
		border-radius: 1.05rem;
		border: 1px solid #efdcc0;
		background: linear-gradient(180deg, #fffdf7, #fff9ee);
		box-shadow: 0 0.35rem 0.8rem rgba(150, 110, 60, 0.09);
	}

	.proto-state h3 {
		margin: 0 0 0.35rem;
		font-size: 1rem;
	}

	.proto-state-variant {
		display: inline-block;
		margin-bottom: 0.55rem;
		padding: 0.1rem 0.5rem;
		border-radius: 999px;
		background: #fff1d6;
		border: 1px solid #f2d9b0;
		color: #8f5a1e;
		font-size: 0.64rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}

	.proto-state-variant-B {
		background: #f1eaff;
		border-color: #d8c8f2;
		color: #644a9a;
	}

	.proto-state-variant-C {
		background: #e9f3e6;
		border-color: #c8dfc2;
		color: #3f6b45;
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
		.proto-banner {
			padding: 0.95rem 0.95rem 1rem;
		}

		.proto-banner h1 {
			font-size: 1.42rem;
		}

		.proto-banner p {
			font-size: 0.86rem;
		}

		.proto-tabs {
			gap: 0.4rem;
		}

		.proto-tab {
			grid-template-columns: minmax(0, 1fr);
			grid-template-areas:
				'key'
				'copy';
			align-content: start;
			justify-items: start;
			gap: 0.3rem;
			padding: 0.52rem 0.5rem 0.56rem;
			border-radius: 0.9rem;
		}

		.proto-tab-key {
			width: 1.6rem;
			height: 1.6rem;
			font-size: 0.82rem;
		}

		.proto-tab-copy strong {
			font-size: 0.78rem;
		}

		.proto-tab-copy small {
			font-size: 0.64rem;
			display: -webkit-box;
			-webkit-line-clamp: 3;
			-webkit-box-orient: vertical;
			overflow: hidden;
		}

		.proto-tab-swatch,
		.proto-tab-meta {
			display: none;
		}

		.proto-play-card {
			padding: 0.85rem 0.72rem 0.75rem;
			border-width: 2px;
			border-radius: 1.1rem;
		}

		.proto-title {
			font-size: 1.5rem;
		}

		.proto-sub {
			font-size: 0.78rem;
		}

		.dw-hud {
			padding: 0.42rem 0.45rem 0.42rem;
		}

		.dw-hud-chip {
			font-size: 0.58rem;
		}

		.dw-prompt-chip {
			width: 2.1rem;
			height: 2.1rem;
			border-radius: 0.65rem;
		}

		.dw-prompt {
			font-size: 1.12rem;
		}

		.dw-hint {
			font-size: 0.74rem;
		}

		.dw-helper {
			font-size: 0.78rem;
			padding: 0.24rem 0.5rem;
		}

		.dw-feedback {
			font-size: 1.3rem;
			min-height: 1.9rem;
			margin-top: 0.42rem;
		}

		.dw-stage {
			border-radius: 1.15rem;
			margin-top: 0.5rem;
		}

		.dw-options {
			gap: 0.3rem;
		}

		.dw-option {
			min-height: 5.2rem;
			padding: 0.46rem 0.14rem 0.28rem;
			border-radius: 0.8rem;
		}

		.dw-option-art {
			max-width: 3rem;
		}

		.dw-option-label {
			font-size: 0.65rem;
			line-height: 1.12;
		}

		.dw-good-mark {
			width: 1.45rem;
			height: 1.45rem;
			font-size: 0.8rem;
			top: -0.32rem;
			right: -0.22rem;
		}

		.dw-win-cue {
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

		/* A mobile */
		.dr-stage {
			padding: 0.36rem 0.42rem 0.62rem;
			min-height: 22.4rem;
		}

		.dr-floor {
			height: 8.2rem;
		}

		.dr-skirt {
			top: 13.55rem;
			height: 0.36rem;
		}

		.dr-skirt + .dr-sunbeam {
			display: none;
		}

		.dr-sunbeam {
			top: 0.7rem;
			left: 9%;
			width: 22%;
			height: 15rem;
		}

		.dr-sunbeam-2 {
			left: 22%;
			width: 12%;
		}

		.dr-window {
			top: 0.62rem;
			left: 2.6%;
			width: 31%;
			max-width: none;
			height: 6.5rem;
		}

		.dr-window-frame {
			border-width: 0.26rem;
			border-radius: 0.7rem;
		}

		.dr-curtain {
			width: 1.05rem;
			height: 7.2rem;
			top: -0.35rem;
		}

		.dr-curtain-l {
			left: -0.62rem;
		}

		.dr-curtain-r {
			right: -0.62rem;
		}

		.dr-sill {
			left: -0.4rem;
			right: -0.4rem;
			bottom: -0.36rem;
			height: 0.32rem;
		}

		.dr-sill-plant {
			width: 0.8rem;
			height: 0.8rem;
			right: 0.4rem;
			bottom: 0.24rem;
		}

		.dr-lamp {
			top: 0.1rem;
			right: 3%;
			width: 2.9rem;
			height: 3.9rem;
		}

		.dr-lamp-cord {
			height: 0.8rem;
		}

		.dr-lamp-shade {
			top: 0.72rem;
			width: 2.35rem;
			height: 1.25rem;
		}

		.dr-lamp-glow {
			top: 1.65rem;
			width: 2.4rem;
			height: 2rem;
		}

		.dr-frame-1 {
			top: 1.1rem;
			left: 35%;
			width: 1.8rem;
			height: 2.1rem;
			border-width: 0.16rem;
		}

		.dr-frame-2 {
			top: 1.25rem;
			left: 42%;
			width: 1.3rem;
			height: 1.5rem;
			border-width: 0.14rem;
		}

		.dr-bunting {
			left: 36%;
			width: 26%;
			height: 1.1rem;
		}

		.dr-bunting-flag {
			border-left-width: 0.28rem;
			border-right-width: 0.28rem;
			border-top-width: 0.5rem;
		}

		.dr-mirror {
			top: 5.2rem;
			right: 7%;
			width: 2.9rem;
			height: 4rem;
			border-width: 0.24rem;
		}

		.dr-dresser {
			top: 9.8rem;
			right: 4%;
			width: 4.8rem;
			height: 3.1rem;
			padding: 0.22rem 0.3rem;
		}

		.dr-dresser i {
			height: 0.34rem;
		}

		.dr-perfume {
			display: none;
		}

		.dr-plant {
			top: 9.05rem;
			left: 28.5%;
			width: 2.4rem;
			height: 3.85rem;
		}

		.dr-leaf {
			width: 1.1rem;
			height: 0.54rem;
		}

		.dr-leaf-1 {
			top: 0.18rem;
			left: 1.05rem;
		}

		.dr-leaf-2 {
			top: 0.62rem;
			left: 1.14rem;
		}

		.dr-leaf-3 {
			top: 1.05rem;
			left: 1.02rem;
		}

		.dr-pot {
			width: 1.35rem;
			height: 1.15rem;
		}

		.dr-rug {
			top: 12.35rem;
			left: 14%;
			width: 29%;
			height: 1.75rem;
		}

		.dr-tryon {
			top: 5.05rem;
			width: 9.4rem;
			height: 5.35rem;
		}

		.dr-tryon-ring {
			width: 8rem;
			height: 2.15rem;
			bottom: 0.05rem;
			border-width: 0.18rem;
		}

		.dr-tryon-spot {
			width: 5.8rem;
			height: 1.5rem;
			bottom: 0.4rem;
		}

		.dr-tryon-arrow {
			width: 1.35rem;
			height: 1.35rem;
			font-size: 0.8rem;
			right: 0.1rem;
			bottom: 0.35rem;
		}

		.dr-bunny {
			top: 4.05rem;
			width: 4.15rem;
			height: 4.15rem;
			margin-left: -2.08rem;
		}

		.dr-rail {
			margin-top: 13.55rem;
			padding: 1.12rem 0.28rem 0.34rem;
			border-radius: 0.95rem;
		}

		.dr-rail-bar {
			top: 0.36rem;
			height: 0.3rem;
			left: 0.45rem;
			right: 0.45rem;
		}

		.dr-rail-finial {
			width: 0.52rem;
			height: 0.52rem;
			top: 0.22rem;
		}

		.dr-option .dw-hook {
			top: -0.8rem;
			height: 0.8rem;
		}

		/* B mobile */
		.bt-stage {
			padding: 0.36rem 0.42rem 0.62rem;
			min-height: 22.6rem;
		}

		.bt-wallpaper {
			inset: 0 0 8.4rem 0;
		}

		.bt-floor {
			height: 8.5rem;
		}

		.bt-pool {
			top: 9.3rem;
			left: 2%;
			width: 42%;
			height: 4.6rem;
		}

		.bt-window {
			top: 0.6rem;
			right: 2.6%;
			width: 30%;
			height: 6.1rem;
			max-width: none;
		}

		.bt-window-frame {
			border-width: 0.24rem;
			border-radius: 0.6rem;
		}

		.bt-curtain {
			width: 1.45rem;
			height: 7rem;
			top: -0.3rem;
			left: -0.6rem;
		}

		.bt-tassel {
			left: 0.72rem;
			top: 3.4rem;
			height: 1.1rem;
			width: 0.3rem;
		}

		.bt-sill {
			left: -0.34rem;
			right: -0.34rem;
			bottom: -0.3rem;
			height: 0.3rem;
		}

		.bt-lamp {
			top: 0.4rem;
			left: 45%;
			width: 2.7rem;
			height: 4.2rem;
		}

		.bt-lamp-arm {
			height: 0.7rem;
		}

		.bt-lamp-shade {
			top: 0.6rem;
			width: 2.05rem;
			height: 1.15rem;
		}

		.bt-lamp-glow {
			top: 1.5rem;
			width: 2.6rem;
			height: 2.3rem;
		}

		.bt-shelf {
			top: 6.5rem;
			left: 47%;
			width: 5.2rem;
			height: 0.34rem;
		}

		.bt-shelf-box {
			left: 0.4rem;
			width: 1.1rem;
			height: 0.9rem;
			bottom: 0.3rem;
		}

		.bt-shelf-vase {
			right: 0.6rem;
			width: 0.8rem;
			height: 1.25rem;
			bottom: 0.3rem;
		}

		.bt-rug {
			top: 12.45rem;
			left: 12%;
			width: 54%;
			height: 2rem;
		}

		.bt-boxes {
			top: 10.5rem;
			right: 4%;
			width: 3.6rem;
			height: 3.1rem;
		}

		.bt-box-1 {
			width: 2.5rem;
			height: 1.85rem;
		}

		.bt-box-2 {
			left: 0.8rem;
			bottom: 1.72rem;
			width: 1.75rem;
			height: 1.2rem;
		}

		.bt-plant {
			top: 9.3rem;
			right: 29%;
			width: 2.5rem;
			height: 3.8rem;
		}

		.bt-leaf {
			width: 1.05rem;
			height: 0.52rem;
		}

		.bt-leaf-1 {
			top: 0.15rem;
			left: 1.08rem;
		}

		.bt-leaf-2 {
			top: 0.6rem;
			left: 1.16rem;
		}

		.bt-leaf-3 {
			top: 1.02rem;
			left: 1.05rem;
		}

		.bt-pot {
			width: 1.35rem;
			height: 1.15rem;
		}

		.bt-mirror-stage {
			top: 2.55rem;
			left: 2.5%;
			width: 9.8rem;
			height: 10.9rem;
		}

		.bt-mirror {
			width: 5.4rem;
			height: 7.5rem;
			border-width: 0.3rem;
			top: 0.1rem;
		}

		.bt-mirror-shine {
			top: 0.8rem;
			left: 0.7rem;
			width: 0.3rem;
			height: 1.7rem;
		}

		.bt-bulb {
			width: 0.52rem;
			height: 0.52rem;
			box-shadow: 0 0 0.5rem 0.12rem rgba(255, 209, 102, 0.75);
		}

		.bt-bulb:nth-of-type(1) {
			top: -0.4rem;
			margin-left: -0.26rem;
		}

		.bt-bulb:nth-of-type(2) {
			right: -0.5rem;
		}

		.bt-bulb:nth-of-type(3) {
			right: -0.66rem;
		}

		.bt-bulb:nth-of-type(4) {
			right: -0.44rem;
		}

		.bt-bulb:nth-of-type(5) {
			bottom: -0.44rem;
			margin-left: -0.26rem;
		}

		.bt-bulb:nth-of-type(6) {
			left: -0.44rem;
		}

		.bt-bulb:nth-of-type(7) {
			left: -0.66rem;
		}

		.bt-bulb:nth-of-type(8) {
			left: -0.5rem;
		}

		.bt-pedestal {
			width: 6.4rem;
			height: 1.65rem;
			bottom: 0.15rem;
		}

		.bt-stage-ring {
			width: 5.2rem;
			height: 1.2rem;
			bottom: 0.38rem;
			border-width: 0.16rem;
		}

		.bt-drop-arrow {
			width: 1.35rem;
			height: 1.35rem;
			font-size: 0.8rem;
			right: -0.1rem;
			bottom: 0.7rem;
		}

		.bt-bunny {
			top: 4.95rem;
			width: 3.85rem;
			height: 3.85rem;
			margin-left: -1.92rem;
		}

		.bt-rack {
			margin-top: 13.3rem;
			padding: 1.3rem 0.3rem 0.34rem;
			border-radius: 0.95rem;
		}

		.bt-rack-bar {
			top: 0.42rem;
			height: 0.26rem;
			left: 0.5rem;
			right: 0.5rem;
		}

		.bt-rack-post {
			height: 1.6rem;
			width: 0.28rem;
		}

		.bt-rack-tag {
			width: 1rem;
			height: 1.35rem;
			right: 0.9rem;
			top: 0.38rem;
		}

		.bt-option .dw-hook {
			top: -1.05rem;
			height: 1.05rem;
			width: 2rem;
		}

		.bt-option .dw-hook::before {
			width: 0.54rem;
			height: 0.58rem;
			margin-left: -0.32rem;
			border-width: 0.12rem;
		}

		.bt-option .dw-hook::after {
			height: 0.48rem;
		}

		/* C mobile */
		.at-stage {
			padding: 0.36rem 0.42rem 0.62rem;
			min-height: 22.8rem;
		}

		.at-roof {
			height: 5.2rem;
			width: 58%;
		}

		.at-beam {
			height: 8rem;
			width: 0.34rem;
		}

		.at-planks {
			bottom: 8.4rem;
		}

		.at-floor {
			height: 8.5rem;
		}

		.at-lights {
			top: 0.2rem;
			left: 2%;
			right: 2%;
			height: 1.7rem;
		}

		.at-light {
			width: 0.32rem;
			height: 0.44rem;
		}

		.at-light:nth-child(1) {
			left: 8%;
			top: 0.32rem;
			margin-left: 0;
		}

		.at-light:nth-child(2) {
			left: 20%;
			top: 0.6rem;
		}

		.at-light:nth-child(3) {
			left: 31%;
			top: 0.82rem;
		}

		.at-light:nth-child(4) {
			left: 42%;
			top: 0.92rem;
		}

		.at-light:nth-child(5) {
			left: 50%;
			top: 0.96rem;
			margin-left: -0.16rem;
		}

		.at-light:nth-child(6) {
			left: 58%;
			top: 0.92rem;
			margin-left: 0;
		}

		.at-light:nth-child(7) {
			left: 69%;
			top: 0.82rem;
		}

		.at-light:nth-child(8) {
			left: 80%;
			top: 0.6rem;
		}

		.at-light:nth-child(9) {
			left: 92%;
			top: 0.32rem;
		}

		.at-garland {
			top: 0.6rem;
			width: 9rem;
			height: 0.6rem;
		}

		.at-window {
			top: 1.3rem;
			width: 31%;
			height: 5.7rem;
		}

		.at-window-frame {
			border-width: 0.26rem;
			border-radius: 0.6rem;
		}

		.at-frost {
			width: 1.4rem;
			height: 1.4rem;
		}

		.at-sill {
			left: -0.35rem;
			right: -0.35rem;
			bottom: -0.32rem;
			height: 0.32rem;
		}

		.at-shelf {
			top: 7.2rem;
			right: 10%;
			width: 5.4rem;
			height: 0.34rem;
		}

		.at-cocoa {
			left: 0.55rem;
			width: 1.15rem;
			height: 1.15rem;
		}

		.at-steam {
			bottom: 1.1rem;
			height: 0.9rem;
		}

		.at-steam-1 {
			left: 0.3rem;
		}

		.at-steam-2 {
			left: 0.68rem;
		}

		.at-book-1 {
			right: 0.8rem;
			height: 0.85rem;
			width: 0.4rem;
		}

		.at-book-2 {
			right: 1.24rem;
			height: 1rem;
			width: 0.46rem;
		}

		.at-rug {
			top: 12.4rem;
			left: 7%;
			width: 36%;
			height: 1.75rem;
		}

		.at-lantern {
			top: 9.7rem;
			right: 5%;
			width: 2.1rem;
			height: 3.6rem;
		}

		.at-lantern-handle {
			width: 1.1rem;
			height: 0.75rem;
		}

		.at-lantern-body {
			width: 1.5rem;
			height: 2rem;
			top: 0.65rem;
			border-width: 0.16rem;
		}

		.at-lantern-body::before {
			width: 1.6rem;
			height: 0.4rem;
			top: -0.45rem;
		}

		.at-lantern-body::after {
			width: 1.7rem;
			height: 0.32rem;
			bottom: -0.36rem;
		}

		.at-lantern-glow {
			width: 3rem;
			height: 3rem;
		}

		.at-plant {
			top: 9.8rem;
			left: 2.4%;
			width: 2.3rem;
			height: 3.6rem;
		}

		.at-leaf {
			width: 1.05rem;
			height: 0.52rem;
		}

		.at-leaf-1 {
			top: 0.15rem;
			left: 1.02rem;
		}

		.at-leaf-2 {
			top: 0.58rem;
			left: 1.1rem;
		}

		.at-leaf-3 {
			top: 1rem;
			left: 0.98rem;
		}

		.at-pot {
			width: 1.3rem;
			height: 1.1rem;
		}

		.at-bunny {
			top: 7.25rem;
			left: 13.5%;
			width: 4.15rem;
			height: 4.15rem;
		}

		.at-trunk {
			top: 7.15rem;
			left: 56%;
			width: 9.8rem;
			height: 6.6rem;
		}

		.at-trunk-lid {
			width: 8.9rem;
			height: 2.35rem;
		}

		.at-trunk-lid::before {
			inset: 0.24rem 0.32rem;
		}

		.at-trunk-body {
			width: 9.4rem;
			height: 4.3rem;
		}

		.at-trunk-body::before {
			inset: 0.32rem 0.38rem 0.28rem;
		}

		.at-trunk-mouth {
			top: 0.38rem;
			width: 8.1rem;
			height: 3rem;
		}

		.at-trunk-strap {
			width: 0.48rem;
			height: 4.3rem;
		}

		.at-trunk-strap-1 {
			left: 1.3rem;
		}

		.at-trunk-strap-2 {
			right: 1.3rem;
		}

		.at-trunk-latch {
			bottom: 3.65rem;
			width: 1rem;
			height: 0.8rem;
		}

		.at-trunk-arrow {
			width: 1.4rem;
			height: 1.4rem;
			font-size: 0.82rem;
		}

		.at-rail {
			margin-top: 13.6rem;
			padding: 1.15rem 0.28rem 0.34rem;
			border-radius: 0.95rem;
		}

		.at-rail-bar {
			top: 0.38rem;
			height: 0.28rem;
			left: 0.5rem;
			right: 0.5rem;
		}

		.at-rail-rope {
			height: 0.8rem;
		}

		.at-option .dw-hook {
			top: -0.86rem;
			height: 0.86rem;
			width: 1rem;
		}

		.at-option .dw-hook::before {
			width: 0.66rem;
			height: 0.64rem;
			margin-left: -0.33rem;
			border-width: 0.13rem;
		}

		.at-option .dw-hook::after {
			width: 0.3rem;
			height: 0.3rem;
			margin-left: -0.15rem;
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
		.dr-sunbeam,
		.dr-mote,
		.dr-bunting-flag,
		.dr-curtain,
		.dr-lamp-glow,
		.dr-leaf,
		.dr-tryon-arrow,
		.bt-pool,
		.bt-bokeh-dot,
		.bt-curtain,
		.bt-lamp-glow,
		.bt-bulb,
		.bt-raindrop,
		.bt-leaf,
		.bt-drop-arrow,
		.at-light,
		.at-flake,
		.at-steam,
		.at-lantern-body,
		.at-lantern-glow,
		.at-leaf,
		.at-trunk-arrow,
		.dw-option.good,
		.dw-option.wrong,
		.dw-good-mark,
		.dw-burst,
		.dw-spark,
		.dr-bunny.hop,
		.bt-bunny.hop,
		.at-bunny.hop,
		.dw-win-art,
		.dw-win-cue :global(svg) {
			animation: none !important;
		}

		.dw-burst {
			display: none !important;
		}

		.dw-option.good,
		.dw-option.wrong,
		.dr-bunny.hop,
		.bt-bunny.hop,
		.at-bunny.hop {
			transform: none !important;
		}
	}
</style>
