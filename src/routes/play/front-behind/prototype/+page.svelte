<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Front or behind redesign, round 2 (theatre iterations).
	 * Round 1 picked A Picture-window theatre; round 2 pushes the same shared
	 * mechanic through three distinct interaction + sticker/UI directions over
	 * the same four demo boards (levels 1, 4, 7, 10), reusing only shared
	 * BatchSceneArt, BunnyFace (face.happy), FruitArt (apple + watermelon win
	 * stickers) and Confetti:
	 *   A Gilded matinee (gm-)    — sunlit gold-and-crimson opera house; tap the gilded window cards.
	 *   B Moonlit premiere (mn-)  — night gala; drag a ticket stub to the picture window, or tap it.
	 *   C Sunset storybook (ss-)  — golden-hour pop-up paper theatre; tap the tall curtain-door cards.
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
		type PrototypeMechanicKey
	} from '#lib/front-behind-prototype.js';
	import {
		FRONT_BEHIND_ROUNDS,
		type FrontBehindId,
		type FrontBehindRound
	} from '#lib/front-behind.js';
	import { playSfx } from '#lib/sound.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_FILL_MS = 140;
	const WRONG_MS = 900;
	const DRAG_THRESHOLD = 8;
	const DROP_PAD = 18;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const TRAY_ART = [
		...DEMO_SCENES.map((scene) => ({
			key: `batch.front-behind.${scene}`,
			kind: 'scene' as const,
			scene
		})),
		{ key: 'face.happy', kind: 'face' as const },
		{ key: 'fruit.apple', kind: 'apple' as const },
		{ key: 'fruit.watermelon', kind: 'watermelon' as const }
	];
	const GM_BULBS = Array.from({ length: 9 }, (_, i) => i);
	const GM_SWAGS = Array.from({ length: 5 }, (_, i) => i);
	const GM_SEATS = Array.from({ length: 5 }, (_, i) => i);
	const GM_LAMPS = Array.from({ length: 5 }, (_, i) => i);
	const GM_MOTES = Array.from({ length: 4 }, (_, i) => i);
	const MN_STARS = [
		{ l: 4, t: 16, s: 0.7, d: 0 },
		{ l: 10, t: 34, s: 0.46, d: 700 },
		{ l: 15, t: 22, s: 0.55, d: 1200 },
		{ l: 82, t: 33, s: 0.5, d: 400 },
		{ l: 88, t: 19, s: 0.72, d: 900 },
		{ l: 93, t: 38, s: 0.44, d: 1500 },
		{ l: 7, t: 46, s: 0.4, d: 200 }
	];
	const MN_BULBS = Array.from({ length: 7 }, (_, i) => i);
	const MN_SWAGS = Array.from({ length: 4 }, (_, i) => i);
	const MN_SEATS = Array.from({ length: 5 }, (_, i) => i);
	const MN_LAMPS = Array.from({ length: 5 }, (_, i) => i);
	const SS_BULBS = Array.from({ length: 9 }, (_, i) => ({
		l: 5 + i * 11.25,
		t: Math.round(6 + 25 * Math.sin((i / 8) * Math.PI)),
		tone: i % 3
	}));
	const SS_LAMPS = Array.from({ length: 5 }, (_, i) => i);

	interface TicketDrag {
		option: FrontBehindId;
		pointerId: number;
		startX: number;
		startY: number;
		x: number;
		y: number;
		offsetX: number;
		offsetY: number;
		width: number;
		height: number;
		active: boolean;
		over: boolean;
	}

	let iteration = $state<PrototypeMechanicKey>('A');
	onMount(() => {
		try {
			const requested = new URL(window.location.href).searchParams.get('variant');
			if (isPrototypeKey(requested)) iteration = requested;
		} catch {
			/* keep the default variant */
		}
	});
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/front-behind', { locale }));

	// ── Shared round state (all three theatre iterations use the four demo boards) ─
	let board = $state(0);
	let roundIdx = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<FrontBehindId | null>(null);
	let misses = $state(0);
	let drag = $state<TicketDrag | null>(null);
	let suppressClickUntil = 0;

	const currentBoard = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const current = $derived<FrontBehindRound>(
		currentBoard.rounds[roundIdx] ?? currentBoard.rounds[0]
	);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.frontbehind_prompt());
	const hintText = $derived(m.frontbehind_hint());
	const pickStepText = $derived(
		iteration === 'B'
			? 'Drag or tap Front / Behind'
			: iteration === 'C'
				? 'Tap a curtain card by the stage'
				: 'Tap the Front / Behind card'
	);

	function labelFor(value: FrontBehindId): string {
		return value === 'front' ? m.frontbehind_front() : m.frontbehind_behind();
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

	function prefersReduced(): boolean {
		return (
			typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}

	function start(): void {
		clearTimers();
		drag = null;
		suppressClickUntil = 0;
		board = 0;
		roundIdx = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(option: FrontBehindId): void {
		if (!alive || done || feedback !== null) return;
		picked = option;
		if (option === current.answer) {
			feedback = 'correct';
			playSfx('correct');
			if (prefersReduced()) fillPip(roundIdx);
			later(ADVANCE_MS, () => {
				fillPip(roundIdx);
				feedback = null;
				picked = null;
				if (roundIdx + 1 >= FRONT_BEHIND_ROUNDS) {
					if (board + 1 >= DEMO_BOARDS.length) {
						done = true;
						playSfx('win');
					} else {
						board += 1;
						roundIdx = 0;
						pips = [false, false, false];
					}
				} else {
					roundIdx += 1;
				}
			});
		} else {
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
			});
		}
	}

	// ── B Moonlit premiere: drag a ticket stub onto the picture window (or tap) ─
	function dropzoneRect(): DOMRect | null {
		if (typeof document === 'undefined') return null;
		return document.querySelector('.mn-dropzone')?.getBoundingClientRect() ?? null;
	}

	function isOverDropzone(clientX: number, clientY: number): boolean {
		const rect = dropzoneRect();
		if (!rect) return false;
		return (
			clientX >= rect.left - DROP_PAD &&
			clientX <= rect.right + DROP_PAD &&
			clientY >= rect.top - DROP_PAD &&
			clientY <= rect.bottom + DROP_PAD
		);
	}

	function onTicketPointerDown(option: FrontBehindId, event: PointerEvent): void {
		if (!alive || done || feedback !== null || iteration !== 'B') return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (event.isPrimary === false) return;
		const el = event.currentTarget as HTMLElement | null;
		if (!el) return;
		const rect = el.getBoundingClientRect();
		drag = {
			option,
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			x: rect.left,
			y: rect.top,
			offsetX: event.clientX - rect.left,
			offsetY: event.clientY - rect.top,
			width: rect.width,
			height: rect.height,
			active: false,
			over: false
		};
	}

	function onPointerMove(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		let moving = drag;
		if (!moving.active && Math.hypot(dx, dy) >= DRAG_THRESHOLD) {
			moving = { ...moving, active: true };
		}
		if (!moving.active) {
			drag = moving;
			return;
		}
		drag = {
			...moving,
			x: event.clientX - moving.offsetX,
			y: event.clientY - moving.offsetY,
			over: isOverDropzone(event.clientX, event.clientY)
		};
	}

	function onPointerUp(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		const ended = drag;
		const wasActive = ended.active;
		drag = null;
		if (!wasActive) return;
		suppressClickUntil = performance.now() + 150;
		if (isOverDropzone(event.clientX, event.clientY)) answer(ended.option);
	}

	function onPointerCancel(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		if (drag.active) suppressClickUntil = performance.now() + 150;
		drag = null;
	}

	function handleOption(option: FrontBehindId): void {
		if (performance.now() < suppressClickUntil) return;
		answer(option);
	}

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
		if (event.key === 'Escape' && drag) {
			event.preventDefault();
			drag = null;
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
		drag = null;
		clearTimers();
	});

	// ── State panel ─────────────────────────────────────────────────────────
	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${promptText} · ${labelFor(current.answer)}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice: done
			? '—'
			: correct && picked !== null
				? `Picked ${labelFor(picked)} ✓`
				: wrongActive && picked !== null
					? `Picked ${labelFor(picked)} · not ${labelFor(current.answer)}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks()}
	<span class="fb-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="fb-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet optionBody(option: FrontBehindId, chosen: boolean, prefix: 'gm' | 'mn' | 'ss')}
	{#if prefix === 'gm'}
		<span class="gm-option-art" aria-hidden="true"><i class="gm-mini-sun"></i></span>
	{:else if prefix === 'mn'}
		<span class="mn-stub-art" aria-hidden="true"><i class="mn-stub-star"></i></span>
		<span class="mn-perf" aria-hidden="true"></span>
	{:else}
		<span class="ss-option-art" aria-hidden="true">
			<i class="ss-peek"></i>
			<i class="ss-curtain ss-curtain-l"></i>
			<i class="ss-curtain ss-curtain-r"></i>
		</span>
	{/if}
	<span class="fb-option-word">{labelFor(option)}</span>
	{#if chosen}
		<span class="fb-option-check" aria-hidden="true">✓</span>
		<span class="fb-option-chip">{labelFor(option)}</span>
		{@render sparks()}
	{/if}
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done fb-done" data-done-variant={cfg.key}>
		<Confetti />
		<div class="fb-win-art" aria-hidden="true">
			<span class="fb-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="fb-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<p class="fb-done-kicker">{cfg.label}</p>
		<h2>{m.levelComplete()}</h2>
		<p class="fb-done-sub">{m.cheer()}</p>
		<div class="fb-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn fb-play-again" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Front or behind redesign round 2 (theatre iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Front or behind — theatre iterations</h1>
		<p>
			Round 1 picked <strong>A Picture-window theatre</strong>: a red-curtain storybook theatre with
			footlights, Bunny and the shared <code>BatchSceneArt</code> scene framed in a glowing picture
			window, with the child tapping the Front/Behind window cards. Round 2 keeps that picked
			mechanic and iterates <strong>three interaction + sticker/UI takes</strong> for a dramatic
			quality jump. Learning goal: <strong>{m.frontbehind_desc()}</strong> Real rules reused
			untouched: a choice round with a scene from <code>FrontBehindScene</code> and a
			<code>FrontBehindRound</code> prompt <code>frontbehind_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>), labels <code>frontbehind_front</code>
			/
			<code>frontbehind_behind</code> and hint <code>frontbehind_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>). <code>FRONT_BEHIND_LEVELS</code> sets each
			level's scene pool, <code>pickRounds</code> deals <code>FRONT_BEHIND_ROUNDS</code>
			({FRONT_BEHIND_ROUNDS}) rounds with shuffled <code>options</code>, and
			<code>SCENE_ANSWER</code>
			maps every scene to its answer. All three iterations play the same four demo boards mirroring the
			level ladder (levels 1, 4, 7, 10), dealt by the real <code>pickRounds</code> with a seeded RNG
			and validated against <code>FRONT_BEHIND_LEVELS</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{b.label}{/each}.
			<strong>A Gilded matinee</strong> — an ornate afternoon opera house (gilded proscenium,
			scalloped crimson velvet swags, marquee bulbs, sunbeams and usher Bunny in the velvet seats)
			frames a large golden picture window; tap the huge gilded Front or Behind window cards.
			<strong>B Moonlit premiere</strong> — an indigo night gala (crescent moon, twinkling stars,
			midnight-blue curtains, cool moonbeams, lanterns and candle footlights) frames a silver
			picture window that doubles as the drop zone; drag a Front or Behind ticket stub onto the
			window or tap it (8 px drag threshold, hover lift, drop-zone ring, cancel on pointer-cancel or
			Escape).
			<strong>C Sunset storybook</strong> — a golden-hour pop-up paper theatre (layered paper
			arches, low glowing sun, drifting clouds, swaying string lights, floating lanterns and Bunny
			on the apron) with tall curtain-door Front or Behind cards flanking the honey picture window;
			hover peeks the little curtains open. Every right answer gives localized
			<code>correctTap</code>
			“{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks, a character hop and a 1040 ms
			hold: the current honey pip waits empty until the hold ends, then fills (140 ms) and the round
			advances; under reduced motion the pip fills instantly. Every wrong answer gives localized
			<code>tryAgain</code> “{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and
			a 900 ms lock on both options (taps synchronously ignored; misses counted, no fail state). The
			4th board win card shows <code>&lt;Confetti /&gt;</code> (skipped under reduced motion),
			realistic apple + watermelon stickers via shared <code>FruitArt</code> in a dashed frame, 3
			stars and localized
			<code>replay</code> “{m.replay()}”. Shared art only: <code>BatchSceneArt</code>,
			<code>BunnyFace</code> (<code>face.happy</code>), <code>FruitArt</code>
			(<code>fruit.apple</code>/<code>fruit.watermelon</code>) and <code>Confetti</code> — no new art
			keys or messages. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Front or behind theatre iterations">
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
				<header class="fb-head">
					<p class="proto-kicker">
						Board {board + 1} of {TOTAL_DEMO_BOARDS} · {currentBoard.label}
					</p>
					<h2 class="proto-title">{m.frontbehind_name()}</h2>
					<p class="proto-sub">{active.subtitle}</p>
					<div class="fb-question">
						<div class="fb-pips" aria-hidden="true">
							{#each pips as on, index (index)}
								<span class="fb-pip" class:full={on} data-pip={index}></span>
							{/each}
						</div>
						<p class="fb-prompt">{promptText}</p>
						<p class="fb-hint" class:good={correct} class:retry={wrongActive}>{hintText}</p>
					</div>
					<div class="fb-steps" aria-hidden="true">
						<span class="fb-step"><b>1</b> Look at the picture</span>
						<span class="fb-step-sep">→</span>
						<span class="fb-step"><b>2</b> {pickStepText}</span>
					</div>
				</header>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Gilded matinee (gm-) ──────────────────────────────── -->
				<div
					class="fb-stage gm-stage"
					class:stage-good={correct}
					class:stage-wrong={wrongActive}
					data-variant="A"
					data-mechanic="A"
					data-board={done ? TOTAL_DEMO_BOARDS : board + 1}
					data-round={roundIdx + 1}
					data-rounds={FRONT_BEHIND_ROUNDS}
					data-phase={done ? 'done' : 'answer'}
					data-scene={current.scene}
					data-answer={current.answer}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="gm-house" aria-hidden="true">
							<span class="gm-arch"></span>
							<span class="gm-crest"></span>
							<span class="gm-valance">
								{#each GM_SWAGS as s (s)}<i class="gm-swag"></i>{/each}
							</span>
							<span class="gm-fringe"></span>
							<span class="gm-drape gm-drape-l"><i class="gm-tie"></i></span>
							<span class="gm-drape gm-drape-r"><i class="gm-tie"></i></span>
							<span class="gm-spot gm-spot-1"></span>
							<span class="gm-spot gm-spot-2"></span>
							{#each GM_MOTES as mote (mote)}<i class="gm-mote gm-mote-{mote + 1}"></i>{/each}
						</div>
						<div class="gm-flash" aria-hidden="true"></div>
						<div class="gm-stagebox">
							<div class="fb-window gm-window" class:glow={correct}>
								<span class="gm-marquee" aria-hidden="true">
									{#each GM_BULBS as b (b)}<i class="gm-bulb"></i>{/each}
								</span>
								<span class="gm-corner gm-corner-tl" aria-hidden="true"></span>
								<span class="gm-corner gm-corner-tr" aria-hidden="true"></span>
								<span class="gm-corner gm-corner-bl" aria-hidden="true"></span>
								<span class="gm-corner gm-corner-br" aria-hidden="true"></span>
								<div class="fb-art gm-art">
									<BatchSceneArt game="front-behind" scene={current.scene} />
								</div>
							</div>
						</div>
						<div class="gm-apron" aria-hidden="true">
							<div class="gm-footlights">
								{#each GM_LAMPS as lamp (lamp)}<i class="gm-lamp"></i>{/each}
							</div>
							<div class="gm-bunnyp">
								<div class="fb-bunny gm-bunny" class:hop={correct}>
									<BunnyFace emotion="happy" i={board} />
								</div>
							</div>
							<div class="gm-seats">
								{#each GM_SEATS as seat (seat)}<i class="gm-seat"></i>{/each}
							</div>
						</div>
						<div class="fb-options gm-options" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								<button
									type="button"
									class="fb-option gm-option"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									data-option={option}
									data-option-index={index}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									{@render optionBody(option, chosen, 'gm')}
								</button>
							{/each}
						</div>
					{/if}
				</div>
				{#if !done}
					<p class="fb-helper" data-guide="idle">
						<span class="fb-helper-dot"></span>Tap the big gilded card that matches the picture.
					</p>
				{/if}
			{:else if iteration === 'B'}
				<!-- ── B — Moonlit premiere (mn-) ────────────────────────────── -->
				<div
					class="fb-stage mn-stage"
					class:stage-good={correct}
					class:stage-wrong={wrongActive}
					class:dragging={!!drag?.active}
					data-variant="B"
					data-mechanic="B"
					data-board={done ? TOTAL_DEMO_BOARDS : board + 1}
					data-round={roundIdx + 1}
					data-rounds={FRONT_BEHIND_ROUNDS}
					data-phase={done ? 'done' : 'answer'}
					data-scene={current.scene}
					data-answer={current.answer}
					data-feedback={done ? '' : (feedback ?? '')}
					data-dragging={drag?.active ? drag.option : ''}
					data-drag-over={drag?.active && drag.over ? 'true' : 'false'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="mn-night" aria-hidden="true">
							<span class="mn-moon"></span>
							{#each MN_STARS as star, index (index)}
								<i
									class="mn-star"
									style={`left:${star.l}%; top:${star.t}%; --sz:${star.s}rem; --d:${star.d}ms;`}
								></i>
							{/each}
							<span class="mn-cloud mn-cloud-1"></span>
							<span class="mn-cloud mn-cloud-2"></span>
							<span class="mn-shoot"></span>
						</div>
						<div class="mn-house" aria-hidden="true">
							<span class="mn-arch"></span>
							<span class="mn-valance">
								{#each MN_SWAGS as s (s)}<i class="mn-swag"></i>{/each}
							</span>
							<span class="mn-fringe"></span>
							<span class="mn-curtain mn-curtain-l"><i class="mn-tie"></i></span>
							<span class="mn-curtain mn-curtain-r"><i class="mn-tie"></i></span>
							<span class="mn-beam mn-beam-1"></span>
							<span class="mn-beam mn-beam-2"></span>
							<span class="mn-lantern mn-lantern-1"></span>
							<span class="mn-lantern mn-lantern-2"></span>
						</div>
						<div class="mn-stagebox">
							<div
								class="fb-window mn-window mn-dropzone"
								class:glow={correct}
								class:drag-ready={!!drag?.active}
								class:drag-over={!!drag?.active && drag.over}
								data-dropzone="B"
							>
								<span class="mn-marquee" aria-hidden="true">
									{#each MN_BULBS as b (b)}<i class="mn-bulb"></i>{/each}
								</span>
								<span class="mn-drop-ring" aria-hidden="true"></span>
								<span class="mn-corner mn-corner-tl" aria-hidden="true"></span>
								<span class="mn-corner mn-corner-tr" aria-hidden="true"></span>
								<span class="mn-corner mn-corner-bl" aria-hidden="true"></span>
								<span class="mn-corner mn-corner-br" aria-hidden="true"></span>
								<div class="mn-frame">
									<div class="fb-art mn-art">
										<BatchSceneArt game="front-behind" scene={current.scene} />
									</div>
								</div>
							</div>
						</div>
						<div class="mn-orchestra" aria-hidden="true">
							<div class="mn-footlights">
								{#each MN_LAMPS as lamp (lamp)}<i class="mn-lamp"></i>{/each}
							</div>
							<div class="mn-bunnyp">
								<div class="fb-bunny mn-bunny" class:hop={correct}>
									<BunnyFace emotion="happy" i={board} />
								</div>
							</div>
							<div class="mn-seats">
								{#each MN_SEATS as seat (seat)}<i class="mn-seat"></i>{/each}
							</div>
						</div>
						<div class="fb-options mn-options" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								<button
									type="button"
									class="fb-option mn-option"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									class:drag-source={!!drag?.active && drag.option === option}
									data-option={option}
									data-option-index={index}
									disabled={feedback !== null}
									onpointerdown={(event) => onTicketPointerDown(option, event)}
									onclick={() => handleOption(option)}
								>
									{@render optionBody(option, chosen, 'mn')}
								</button>
							{/each}
						</div>
					{/if}
				</div>
				{#if !done}
					<p
						class="fb-helper mn-helper"
						data-guide={drag?.active ? (drag.over ? 'over' : 'drag') : 'idle'}
					>
						<span class="fb-helper-dot"></span>
						{drag?.active
							? drag.over
								? 'Release to drop the ticket on the picture window!'
								: 'Drag the ticket onto the picture window…'
							: 'Drag a ticket onto the picture window, or just tap it.'}
					</p>
				{/if}
				{#if drag?.active}
					<div
						class="mn-drag-ghost"
						data-ghost-option={drag.option}
						aria-hidden="true"
						style={`left:${drag.x}px; top:${drag.y}px; width:${drag.width}px; height:${drag.height}px;`}
					>
						<span class="mn-ghost-star"></span>
						<span class="mn-ghost-word">{labelFor(drag.option)}</span>
					</div>
				{/if}
			{:else}
				<!-- ── C — Sunset storybook (ss-) ────────────────────────────── -->
				<div
					class="fb-stage ss-stage"
					class:stage-good={correct}
					class:stage-wrong={wrongActive}
					data-variant="C"
					data-mechanic="C"
					data-board={done ? TOTAL_DEMO_BOARDS : board + 1}
					data-round={roundIdx + 1}
					data-rounds={FRONT_BEHIND_ROUNDS}
					data-phase={done ? 'done' : 'answer'}
					data-scene={current.scene}
					data-answer={current.answer}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ss-sky" aria-hidden="true">
							<span class="ss-arch ss-arch-1"></span>
							<span class="ss-arch ss-arch-2"></span>
							<span class="ss-sun"></span>
							<span class="ss-cloud ss-cloud-1"></span>
							<span class="ss-cloud ss-cloud-2"></span>
							<span class="ss-cloud ss-cloud-3"></span>
							<span class="ss-bird ss-bird-1"></span>
							<span class="ss-bird ss-bird-2"></span>
							<span class="ss-hill ss-hill-1"></span>
							<span class="ss-hill ss-hill-2"></span>
							<span class="ss-wire"></span>
							{#each SS_BULBS as bulb, index (index)}
								<i
									class="ss-bulb ss-bulb-{bulb.tone}"
									style={`left:${bulb.l}%; top:${bulb.t}px; --d:${index * 170}ms;`}
								></i>
							{/each}
							<span class="ss-lantern ss-lantern-1"></span>
							<span class="ss-lantern ss-lantern-2"></span>
							<span class="ss-lantern ss-lantern-3"></span>
						</div>
						<div class="fb-options ss-cards" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								{#if index === 1}
									<div class="fb-window ss-window" class:glow={correct}>
										<span class="ss-crest" aria-hidden="true"></span>
										<span class="ss-window-stitch" aria-hidden="true"></span>
										<div class="ss-mat fb-art">
											<BatchSceneArt game="front-behind" scene={current.scene} />
										</div>
									</div>
								{/if}
								<button
									type="button"
									class="fb-option ss-option"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									data-option={option}
									data-option-index={index}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									{@render optionBody(option, chosen, 'ss')}
								</button>
							{/each}
						</div>
						<div class="ss-floor" aria-hidden="true">
							<div class="ss-footlights">
								{#each SS_LAMPS as lamp (lamp)}<i class="ss-lamp"></i>{/each}
							</div>
							<i class="ss-bush ss-bush-1"></i>
							<i class="ss-bush ss-bush-2"></i>
							<div class="ss-bunnyp">
								<div class="fb-bunny ss-bunny" class:hop={correct}>
									<BunnyFace emotion="happy" i={board} />
								</div>
							</div>
						</div>
					{/if}
				</div>
				{#if !done}
					<p class="fb-helper" data-guide="idle">
						<span class="fb-helper-dot"></span>Tap the curtain-door card beside the stage — hover to
						peek inside.
					</p>
				{/if}
			{/if}

			{#if !done}
				<p
					class="feedback fb-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Front or behind">
		<h2>
			Shared art reused
			<small>
				6 <code>BatchSceneArt</code> scenes (<code>batch.front-behind.*</code>), shared
				<code>BunnyFace</code> (<code>face.happy</code>), 2 realistic <code>FruitArt</code> stickers
				(<code>fruit.apple</code> + <code>fruit.watermelon</code>) for the win card and
				<code>Confetti</code> — no new art keys or messages in this theatre round
			</small>
		</h2>
		<div class="cue-grid">
			{#each TRAY_ART as item, index (item.key)}
				<figure class="cue-item" data-art={item.key}>
					<span class="cue-art">
						{#if item.kind === 'scene'}
							<BatchSceneArt game="front-behind" scene={item.scene} />
						{:else if item.kind === 'face'}
							<BunnyFace emotion="happy" i={index} />
						{:else if item.kind === 'apple'}
							<FruitArt fruit="apple" i={index} />
						{:else}
							<FruitArt fruit="watermelon" i={index} />
						{/if}
					</span>
					<figcaption>
						<code>{item.key}</code><small class="cue-shared">shared</small>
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

<svelte:window
	onkeydown={onSwitcherKey}
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
/>

<style>
	/* ── Shell ─────────────────────────────────────────────────────────────── */
	.proto-shell {
		max-width: 66rem;
		margin: 0 auto;
		padding-bottom: 4.4rem;
	}

	.proto-banner {
		margin: 1rem 0 0.85rem;
		padding: 1.15rem 1.35rem;
		border-radius: 1.3rem;
		border: 1px solid #efd9b8;
		background:
			radial-gradient(circle at 92% 8%, rgba(244, 163, 163, 0.22), transparent 36%),
			linear-gradient(135deg, #fff6e3, #fffdf7 52%, #fff0f1);
		box-shadow: 0 0.45rem 1.2rem rgba(150, 110, 60, 0.1);
	}

	.proto-badge {
		display: inline-block;
		padding: 0.22rem 0.65rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffe6bd, #ffd79a);
		color: #804b12;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.6);
	}

	.proto-banner h1 {
		margin: 0.42rem 0 0.35rem;
		font-size: 1.7rem;
	}

	.proto-banner p {
		margin: 0;
		color: var(--ink-soft);
		line-height: 1.52;
		font-size: 0.92rem;
		overflow-wrap: anywhere;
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
		min-height: 3.6rem;
		padding: 0.62rem 0.72rem;
		border-radius: 1.05rem;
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
			transform 140ms ease,
			box-shadow 140ms ease;
	}

	.proto-tab:hover {
		transform: translateY(-2px);
		box-shadow: 0 0.35rem 0.8rem rgba(150, 110, 60, 0.14);
	}

	.proto-tab.active {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff9ec, #fff1d8);
		box-shadow: 0 0.35rem 0.9rem rgba(245, 166, 35, 0.24);
	}

	.proto-tab-key {
		flex: none;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 999px;
		background: linear-gradient(135deg, #ffd45c, #e08a2a);
		color: #ffffff;
		font-weight: 800;
		text-shadow: 0 1px 1px rgba(90, 40, 10, 0.35);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.55),
			0 0.14rem 0.3rem rgba(90, 50, 10, 0.25);
	}

	.proto-tab[data-tab='A'] .proto-tab-key {
		background: linear-gradient(135deg, #f7cf6f, #b6262f);
	}

	.proto-tab[data-tab='B'] .proto-tab-key {
		background: linear-gradient(135deg, #aab8f2, #303a8f);
	}

	.proto-tab[data-tab='C'] .proto-tab-key {
		background: linear-gradient(135deg, #ffd166, #e4574f 55%, #9c4f93);
	}

	.proto-tab-copy {
		display: flex;
		flex-direction: column;
		line-height: 1.2;
		min-width: 0;
	}

	.proto-tab-copy strong {
		font-size: 0.92rem;
	}

	.proto-tab-copy small {
		margin-top: 0.16rem;
		font-size: 0.72rem;
		color: var(--ink-soft);
		line-height: 1.28;
	}

	.proto-work {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 16.5rem;
		gap: 1rem;
		align-items: start;
	}

	.proto-play-card {
		padding: 1.05rem 1.15rem 0.7rem;
		min-width: 0;
		border: 1px solid #f2e3cd;
		box-shadow: 0 0.6rem 1.6rem rgba(122, 84, 52, 0.1);
	}

	.proto-kicker {
		margin: 0;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: #b07a3a;
		text-align: center;
		overflow-wrap: anywhere;
		line-height: 1.4;
	}

	.proto-title {
		margin: 0.16rem 0 0.12rem;
		text-align: center;
		font-size: 1.85rem;
		line-height: 1.15;
	}

	.proto-sub {
		margin: 0 auto 0.45rem;
		max-width: 39rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.82rem;
		line-height: 1.4;
	}

	.fb-question {
		margin: 0.45rem auto 0;
		max-width: 34rem;
		padding: 0.38rem 0.95rem 0.48rem;
		border-radius: 1.2rem;
		border: 2px solid #f3e0c2;
		background: linear-gradient(180deg, #fffaf0, #fff3df);
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 0.25rem 0.6rem rgba(150, 110, 60, 0.08);
		text-align: center;
	}

	.fb-pips {
		display: flex;
		justify-content: center;
		gap: 0.6rem;
		margin: 0 0 0.28rem;
	}

	.fb-pip {
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: #ead9bd;
		border: 2px solid #e6d3b4;
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.55);
		transition:
			background-color 140ms ease,
			border-color 140ms ease,
			transform 140ms ease;
	}

	.fb-pip.full {
		background: #f5a623;
		border-color: #f5a623;
		box-shadow:
			0 0 0.5rem rgba(245, 166, 35, 0.65),
			inset 0 1px 0 rgba(255, 255, 255, 0.55);
		transform: scale(1.12);
	}

	.fb-prompt {
		margin: 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.22;
	}

	.fb-hint {
		margin: 0.3rem auto 0;
		max-width: 31rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.32rem 0.7rem;
		border-radius: 0.8rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.fb-hint.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.fb-hint.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	.fb-steps {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.55rem 0 0;
		font-size: 0.72rem;
		font-weight: 700;
		color: #9a6b3f;
	}

	.fb-step {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.16rem 0.6rem 0.16rem 0.2rem;
		border-radius: 999px;
		border: 1px solid #f0dcbd;
		background: #fbf0dd;
	}

	.fb-step b {
		display: grid;
		place-items: center;
		width: 1.08rem;
		height: 1.08rem;
		border-radius: 50%;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.64rem;
		line-height: 1;
	}

	.fb-step-sep {
		color: #c9a97f;
	}

	.fb-helper {
		margin: 0.55rem auto 0.05rem;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		max-width: 32rem;
		text-align: center;
		font-size: 0.76rem;
		font-weight: 700;
		color: #8f6b46;
		line-height: 1.35;
	}

	.fb-helper-dot {
		flex: none;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0.4rem rgba(245, 166, 35, 0.7);
	}

	.fb-state,
	.proto-state {
		position: sticky;
		top: 1rem;
		padding: 1rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: linear-gradient(180deg, #fffdf8, #fff8ec);
		box-shadow: 0 0.4rem 1rem rgba(150, 110, 60, 0.09);
	}

	.proto-state h3 {
		margin: 0 0 0.55rem;
		font-size: 0.95rem;
	}

	.proto-state dl {
		margin: 0;
	}

	.proto-state dl div {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.5rem;
		padding: 0.36rem 0;
		border-bottom: 1px dashed #f0e2cc;
	}

	.proto-state dt {
		flex: none;
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: #a98562;
	}

	.proto-state dd {
		margin: 0;
		font-size: 0.78rem;
		font-weight: 700;
		text-align: right;
		overflow-wrap: anywhere;
	}

	.proto-state .proto-reset {
		margin-top: 0.75rem;
		width: 100%;
	}

	.proto-tray {
		margin-top: 1rem;
		padding: 1rem 1.1rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: #fffdf8;
		box-shadow: 0 0.4rem 1rem rgba(150, 110, 60, 0.07);
	}

	.proto-tray h2 {
		margin: 0 0 0.65rem;
		font-size: 1rem;
	}

	.proto-tray h2 small {
		display: block;
		margin-top: 0.2rem;
		font-size: 0.74rem;
		font-weight: 600;
		color: var(--ink-soft);
		line-height: 1.4;
	}

	.proto-tray code {
		font-size: 0.9em;
		background: #f7ead4;
		padding: 0.02rem 0.24rem;
		border-radius: 0.28rem;
	}

	.cue-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(5.6rem, 1fr));
		gap: 0.55rem;
	}

	.cue-item {
		margin: 0;
		padding: 0.4rem 0.3rem 0.38rem;
		border-radius: 0.85rem;
		border: 1px solid #f3e5cf;
		background: #fffaf0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.22rem;
		min-width: 0;
	}

	.cue-art {
		display: grid;
		place-items: center;
		width: 3.3rem;
		height: 3.3rem;
	}

	.cue-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cue-art :global(.batch-scene-art) {
		margin: 0;
		width: 100%;
		height: 100%;
	}

	.cue-item figcaption {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.14rem;
		max-width: 100%;
	}

	.cue-item code {
		font-size: 0.56rem;
		background: none;
		padding: 0;
		overflow-wrap: anywhere;
		text-align: center;
		line-height: 1.2;
	}

	.cue-shared {
		padding: 0 0.32rem;
		border-radius: 999px;
		background: #e9f5df;
		color: #4c7a3a;
		font-size: 0.54rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}

	.proto-switcher {
		position: fixed;
		left: 50%;
		bottom: 0.7rem;
		transform: translateX(-50%);
		z-index: 50;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		max-width: calc(100vw - 0.8rem);
		padding: 0.36rem 0.5rem;
		border-radius: 999px;
		border: 2px solid #ecd7b6;
		background: rgba(255, 253, 247, 0.96);
		box-shadow: 0 0.4rem 1.2rem rgba(90, 60, 30, 0.22);
		backdrop-filter: blur(6px);
	}

	.proto-switcher-arrow,
	.proto-switcher-tab {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 50%;
		border: 2px solid #ecd7b6;
		background: #fffaf0;
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		cursor: pointer;
		transition:
			background 140ms ease,
			border-color 140ms ease;
	}

	.proto-switcher-arrow:hover,
	.proto-switcher-tab:hover {
		border-color: #f5a623;
		background: #fff3dc;
	}

	.proto-switcher-tab {
		width: 2.75rem;
		height: 2.75rem;
		font-size: 0.8rem;
	}

	.proto-switcher-tab.active {
		background: #f5a623;
		border-color: #f5a623;
		color: #2c2420;
	}

	.proto-switcher-label {
		font-size: 0.76rem;
		font-weight: 700;
		white-space: nowrap;
	}

	.proto-switcher-label strong {
		color: #b0701b;
	}

	.proto-switcher-tabs {
		display: flex;
		gap: 0.26rem;
	}

	/* ── Shared stage, options and feedback ───────────────────────────────── */
	.fb-stage {
		position: relative;
		margin-top: 0.65rem;
		border-radius: 1.5rem;
		overflow: hidden;
		isolation: isolate;
	}

	.fb-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff0f3);
		padding: 0.5rem;
		border-color: #e6d3b4;
		box-shadow: 0 0.4rem 1rem rgba(150, 110, 60, 0.12);
		overflow: hidden;
	}

	.fb-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		min-height: 4.6rem;
		min-width: 44px;
		padding: 0.6rem 0.55rem;
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		line-height: 1.15;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		user-select: none;
		-webkit-user-select: none;
		box-sizing: border-box;
	}

	.fb-option:disabled {
		cursor: default;
	}

	.fb-option:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.fb-option-word {
		display: block;
		line-height: 1.12;
		pointer-events: none;
	}

	.fb-option-check {
		position: absolute;
		top: 0.24rem;
		right: 0.32rem;
		z-index: 9;
		display: grid;
		place-items: center;
		min-width: 1.4rem;
		height: 1.4rem;
		padding: 0 0.2rem;
		border-radius: 999px;
		background: #5da85f;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.74rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.18rem 0.35rem rgba(45, 90, 35, 0.25);
		pointer-events: none;
		animation: fb-chip-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.fb-option-chip {
		position: absolute;
		left: 50%;
		bottom: -0.7rem;
		z-index: 9;
		transform: translateX(-50%);
		padding: 0.13rem 0.5rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.66rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.18rem 0.4rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: fb-chip-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes fb-chip-pop {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(0.25rem) scale(0.6);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	.fb-burst {
		position: absolute;
		left: 50%;
		top: 44%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 8;
		pointer-events: none;
	}

	.fb-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: fb-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.fb-spark:nth-child(2n) {
		background: #ffd166;
	}

	.fb-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes fb-spark-fly {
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

	@keyframes fb-option-hop {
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
			transform: translateY(-0.16rem) scale(1.03);
		}
	}

	@keyframes fb-option-wobble {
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
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	.fb-bunny {
		z-index: 6;
	}

	.fb-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fb-bunny.hop {
		animation: fb-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes fb-bunny-hop {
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

	.fb-art {
		display: grid;
		place-items: center;
		overflow: hidden;
	}

	.fb-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.feedback {
		margin: 0.3rem auto 0;
		min-height: 1.85rem;
		text-align: center;
		font-weight: 800;
		font-size: 1.35rem;
		line-height: 1.3;
	}

	.feedback.good {
		color: rgb(93, 168, 95);
	}

	.feedback.retry {
		color: rgb(228, 87, 79);
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.fb-done {
		position: relative;
		z-index: 5;
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 0.12rem;
		padding: 1.15rem 0.9rem 1.05rem;
	}

	.fb-win-art {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.95rem;
		max-width: 100%;
		margin-bottom: 0.4rem;
		padding: 0.55rem 1.3rem;
		border-radius: 1.2rem;
		border: 2px dashed #c99a5e;
		background: #fffaf0;
		box-shadow:
			inset 0 0 0 3px #fff1da,
			0 0.3rem 0.7rem rgba(140, 90, 40, 0.14);
	}

	.fb-win-art::before,
	.fb-win-art::after {
		content: '★';
		position: absolute;
		top: -0.62rem;
		font-size: 0.85rem;
		color: #f5a623;
		text-shadow: 0 1px 0 #c97b12;
	}

	.fb-win-art::before {
		left: -0.4rem;
	}

	.fb-win-art::after {
		right: -0.4rem;
	}

	.fb-win-cue {
		display: block;
		width: 4.1rem;
		height: 4.1rem;
	}

	.fb-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fb-done-kicker {
		margin: 0.16rem 0 0;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #b07a3a;
	}

	.fb-done h2 {
		margin: 0.12rem 0 0.08rem;
		font-size: 1.7rem;
		line-height: 1.2;
	}

	.fb-done-sub {
		margin: 0;
		font-size: 1rem;
		font-weight: 700;
		color: var(--ink-soft);
	}

	.fb-win-stars {
		display: flex;
		gap: 0.38rem;
		margin: 0.28rem 0 0.38rem;
		font-size: 1.95rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 0.12rem 0 #c97b12;
	}

	.fb-win-stars span {
		display: inline-block;
		animation: fb-star-pop 520ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.fb-win-stars span:nth-child(2) {
		animation-delay: 150ms;
	}

	.fb-win-stars span:nth-child(3) {
		animation-delay: 300ms;
	}

	@keyframes fb-star-pop {
		from {
			opacity: 0;
			transform: scale(0.4) rotate(-30deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.fb-play-again {
		min-height: 3rem;
		margin: 0.1rem 0 0;
		padding: 0.55rem 1.7rem;
		font-weight: 800;
	}

	/* ══ A — Gilded matinee (gm-) ═══════════════════════════════════════════ */
	.gm-stage {
		padding: 0.4rem 0.55rem 0.95rem;
		border: 3px solid #d7a54a;
		display: flex;
		flex-direction: column;
		background:
			radial-gradient(ellipse 70% 55% at 50% 34%, rgba(255, 226, 160, 0.5), transparent 70%),
			linear-gradient(180deg, #4b1119 0%, #7d1c24 30%, #9a2a2b 58%, #5f161d 100%);
		box-shadow:
			inset 0 0 0 2px #f3d58a,
			inset 0 0 0 5px #8f5b1e,
			inset 0 0 2.6rem rgba(30, 6, 10, 0.55),
			0 0.5rem 1.1rem rgba(70, 20, 15, 0.25);
	}

	.gm-house {
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
	}

	.gm-arch {
		position: absolute;
		top: 0.3rem;
		left: 50%;
		width: 74%;
		height: 58%;
		transform: translateX(-50%);
		border: 0.42rem solid rgba(240, 200, 110, 0.46);
		border-bottom: none;
		border-radius: 50% 50% 0 0 / 42% 42% 0 0;
		box-shadow: inset 0 0 0 0.22rem rgba(255, 232, 170, 0.2);
	}

	.gm-crest {
		position: absolute;
		top: 0.05rem;
		left: 50%;
		z-index: 6;
		width: 2.05rem;
		height: 2.05rem;
		transform: translateX(-50%);
		background: radial-gradient(circle at 35% 30%, #fff3c4, #f5c451 45%, #b97c1e 90%);
		clip-path: polygon(
			50% 0%,
			61% 35%,
			98% 35%,
			68% 57%,
			79% 91%,
			50% 70%,
			21% 91%,
			32% 57%,
			2% 35%,
			39% 35%
		);
		filter: drop-shadow(0 0.14rem 0.18rem rgba(40, 10, 5, 0.55));
	}

	.gm-valance {
		position: absolute;
		top: 0;
		left: 0.15rem;
		right: 0.15rem;
		z-index: 4;
		display: flex;
		height: 2.35rem;
	}

	.gm-swag {
		flex: 1;
		height: 1.92rem;
		margin: 0 -0.04rem;
		border-radius: 0 0 55% 55% / 0 0 92% 92%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.08) 0 0.34rem,
				transparent 0.34rem 0.68rem
			),
			linear-gradient(180deg, #d83a3f 0%, #b3232b 55%, #8f1820 100%);
		box-shadow:
			inset 0 -0.28rem 0 #f0c25a,
			inset 0 0.32rem 0.45rem rgba(255, 180, 160, 0.25),
			0 0.25rem 0.4rem rgba(30, 5, 8, 0.42);
	}

	.gm-swag:nth-child(2n) {
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.05) 0 0.34rem,
				transparent 0.34rem 0.68rem
			),
			linear-gradient(180deg, #cf3339 0%, #a51f28 55%, #82151d 100%);
		filter: brightness(0.97);
	}

	.gm-fringe {
		position: absolute;
		top: 1.78rem;
		left: 0.3rem;
		right: 0.3rem;
		z-index: 5;
		height: 0.36rem;
		background: radial-gradient(circle, #f9dc8a 0 0.1rem, transparent 0.12rem) 0 0 / 0.36rem 0.36rem
			repeat-x;
		opacity: 0.95;
	}

	.gm-drape {
		position: absolute;
		top: 2rem;
		bottom: 43%;
		width: 16.5%;
		z-index: 2;
		border-bottom: 3px solid #f0c25a;
		background: repeating-linear-gradient(
			90deg,
			#c0282f 0 0.42rem,
			#8f1820 0.42rem 0.72rem,
			#e04a4a 0.72rem 0.88rem
		);
		box-shadow: 0 0.4rem 0.6rem rgba(30, 5, 8, 0.38);
		transform-origin: 50% 0;
		animation: gm-curtain-sway 5.8s ease-in-out infinite;
		opacity: 0.97;
	}

	.gm-drape-l {
		left: 0;
		border-radius: 0 0 72% 0;
	}

	.gm-drape-r {
		right: 0;
		border-radius: 0 0 0 72%;
		animation-delay: -2.7s;
	}

	.gm-tie {
		position: absolute;
		left: -8%;
		bottom: 25%;
		width: 116%;
		height: 0.42rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffe39a, #d09a36);
		box-shadow: 0 0.12rem 0.2rem rgba(40, 10, 5, 0.42);
	}

	.gm-tie::after {
		content: '';
		position: absolute;
		right: 7%;
		top: 100%;
		width: 0.4rem;
		height: 0.95rem;
		border-radius: 0 0 50% 50%;
		background: linear-gradient(180deg, #f5cf6b, #c9942c);
	}

	@keyframes gm-curtain-sway {
		0%,
		100% {
			transform: skewX(0deg);
		}
		50% {
			transform: skewX(2.2deg);
		}
	}

	.gm-spot {
		position: absolute;
		top: -1rem;
		width: 42%;
		height: 74%;
		z-index: 2;
		pointer-events: none;
		background: linear-gradient(
			180deg,
			rgba(255, 236, 180, 0.5),
			rgba(255, 220, 140, 0.12) 55%,
			transparent 85%
		);
		clip-path: polygon(42% 0, 58% 0, 100% 100%, 0 100%);
		filter: blur(2px);
		mix-blend-mode: screen;
		transform-origin: 50% 0;
		animation: gm-beam 6.5s ease-in-out infinite;
	}

	.gm-spot-1 {
		left: 12%;
		transform: rotate(10deg);
	}

	.gm-spot-2 {
		right: 12%;
		transform: rotate(-10deg);
		animation-delay: -3s;
		opacity: 0.82;
	}

	@keyframes gm-beam {
		0%,
		100% {
			opacity: 0.72;
			filter: blur(2px);
		}
		50% {
			opacity: 1;
			filter: blur(1px);
		}
	}

	.gm-mote {
		position: absolute;
		z-index: 3;
		width: 0.28rem;
		height: 0.28rem;
		border-radius: 50%;
		background: #ffe9ae;
		box-shadow: 0 0 0.4rem rgba(255, 225, 150, 0.9);
		opacity: 0.7;
		animation: gm-mote-float 5s ease-in-out infinite;
	}

	.gm-mote-1 {
		top: 36%;
		left: 22%;
	}

	.gm-mote-2 {
		top: 48%;
		left: 76%;
		animation-delay: -1.4s;
	}

	.gm-mote-3 {
		top: 28%;
		left: 68%;
		animation-delay: -2.8s;
	}

	.gm-mote-4 {
		top: 56%;
		left: 30%;
		animation-delay: -3.9s;
	}

	@keyframes gm-mote-float {
		0%,
		100% {
			transform: translate(0, 0);
			opacity: 0.35;
		}
		50% {
			transform: translate(0.35rem, -0.55rem);
			opacity: 0.85;
		}
	}

	.gm-flash {
		position: absolute;
		inset: 0;
		z-index: 5;
		pointer-events: none;
		opacity: 0;
		background: radial-gradient(
			circle at 50% 42%,
			rgba(255, 244, 200, 0.75),
			rgba(255, 214, 120, 0.25) 46%,
			transparent 70%
		);
	}

	.gm-stage.stage-good .gm-flash {
		animation: gm-flash 820ms ease-out both;
	}

	@keyframes gm-flash {
		0% {
			opacity: 0;
		}
		22% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}

	.gm-stage.stage-good .gm-drape {
		animation: gm-curtain-bow 780ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	@keyframes gm-curtain-bow {
		0%,
		100% {
			transform: skewX(0deg) scaleY(1);
		}
		35% {
			transform: skewX(4deg) scaleY(1.04);
		}
		70% {
			transform: skewX(-3deg) scaleY(0.99);
		}
	}

	.gm-stagebox {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		padding-top: 2.35rem;
	}

	.gm-window {
		position: relative;
		z-index: 3;
		width: fit-content;
		margin: 0 auto;
		padding: 0.85rem;
		border-radius: 1.6rem;
		border: 3px solid #7a4a16;
		background:
			linear-gradient(180deg, rgba(255, 255, 255, 0.5), transparent 32%),
			linear-gradient(135deg, #fbe7a6 0%, #d9ab52 28%, #a9762b 50%, #f0cf7a 72%, #b98434 100%);
		box-shadow:
			0 0 0 0.28rem #8f1d26,
			0 0 0 0.42rem #f0cf7a,
			inset 0 0.12rem 0 rgba(255, 248, 224, 0.8),
			0 0.5rem 0 #5e3510,
			0 0.8rem 1.1rem rgba(30, 8, 6, 0.45);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease,
			transform 200ms ease;
	}

	.gm-window.glow {
		border-color: #f5a623;
		transform: scale(1.02);
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.48rem rgba(245, 166, 35, 0.58),
			0 0 1.9rem 0.55rem rgba(245, 166, 35, 0.65),
			0 0 0 0.66rem rgba(255, 240, 190, 0.5),
			0 0.5rem 0 #5e3510,
			0 0.8rem 1.1rem rgba(30, 8, 6, 0.45);
	}

	.gm-marquee {
		position: absolute;
		top: -1.02rem;
		left: 50%;
		z-index: 5;
		display: flex;
		gap: 0.5rem;
		padding: 0.14rem 0.55rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #8f1d26, #5e1118);
		transform: translateX(-50%);
		box-shadow: 0 0.16rem 0.3rem rgba(20, 5, 5, 0.45);
	}

	.gm-bulb {
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #fffbe6, #ffd45c 55%, #e2961f);
		box-shadow: 0 0 0.5rem 0.1rem rgba(255, 214, 96, 0.9);
		animation: gm-twinkle 2.2s ease-in-out infinite;
	}

	.gm-bulb:nth-child(2n) {
		animation-delay: -0.7s;
	}

	.gm-bulb:nth-child(3n) {
		animation-delay: -1.4s;
	}

	@keyframes gm-twinkle {
		0%,
		100% {
			opacity: 0.72;
			transform: scale(0.94);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	.gm-corner {
		position: absolute;
		z-index: 5;
		width: 1rem;
		height: 1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 32%, #fff6cf, #e7b64d 55%, #9c6a1e);
		box-shadow:
			0 0 0 2px #7a4a16,
			0 0.1rem 0.22rem rgba(40, 15, 5, 0.45);
	}

	.gm-corner-tl {
		left: -0.3rem;
		top: -0.3rem;
	}

	.gm-corner-tr {
		right: -0.3rem;
		top: -0.3rem;
	}

	.gm-corner-bl {
		left: -0.3rem;
		bottom: -0.3rem;
	}

	.gm-corner-br {
		right: -0.3rem;
		bottom: -0.3rem;
	}

	.gm-art {
		width: 10.2rem;
		height: 10.2rem;
		padding: 0.3rem;
		border-radius: 1rem;
		border: 2px solid #e7c98e;
		background: #fffdf7;
		box-shadow:
			inset 0 0 0 3px #fff6e0,
			inset 0 0.5rem 1rem rgba(120, 80, 30, 0.16);
	}

	.gm-apron {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		height: 3.72rem;
		margin: 0.45rem 0.15rem 0;
		border-radius: 0.9rem 0.9rem 1.1rem 1.1rem;
		border-top: 3px solid #f0c25a;
		background:
			repeating-linear-gradient(90deg, rgba(70, 35, 12, 0.22) 0 2px, transparent 2px 2.4rem),
			linear-gradient(180deg, #d99a52 0%, #b87334 45%, #7d451d 100%);
		box-shadow:
			inset 0 0.2rem 0.5rem rgba(255, 230, 170, 0.28),
			inset 0 -0.4rem 0.7rem rgba(40, 15, 5, 0.4),
			0 0.35rem 0.6rem rgba(20, 5, 5, 0.35);
	}

	.gm-footlights {
		position: absolute;
		top: -0.42rem;
		left: 19%;
		right: 19%;
		z-index: 6;
		display: flex;
		justify-content: space-between;
	}

	.gm-lamp {
		width: 1.02rem;
		height: 0.72rem;
		border-radius: 0.5rem 0.5rem 0.2rem 0.2rem;
		background: radial-gradient(circle at 50% 28%, #fffbe0, #ffd45c 55%, #e2961f);
		box-shadow:
			0 0 0.7rem 0.14rem rgba(255, 214, 96, 0.85),
			0 0.18rem 0 #7a4a16;
		animation: gm-flicker 2.8s ease-in-out infinite;
	}

	.gm-lamp:nth-child(2n) {
		animation-delay: -0.9s;
	}

	.gm-lamp:nth-child(3n) {
		animation-delay: -1.7s;
	}

	@keyframes gm-flicker {
		0%,
		100% {
			opacity: 0.86;
			transform: scale(1);
		}
		50% {
			opacity: 1;
			transform: scale(1.05);
		}
	}

	.gm-bunnyp {
		position: absolute;
		left: 20%;
		bottom: 0.16rem;
		z-index: 4;
	}

	.gm-bunny {
		position: relative;
		width: 3.3rem;
		height: 3.3rem;
		filter: drop-shadow(0 0.22rem 0.4rem rgba(25, 6, 6, 0.5));
	}

	.gm-seats {
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		bottom: 0.22rem;
		z-index: 5;
		display: flex;
		justify-content: space-around;
		align-items: flex-end;
		pointer-events: none;
	}

	.gm-seat {
		width: 2.35rem;
		height: 1.55rem;
		border-radius: 0.95rem 0.95rem 0.25rem 0.25rem;
		border: 2px solid #e3a94c;
		border-bottom: none;
		background: linear-gradient(180deg, #b52a30 0%, #7c131c 65%, #5e0e15 100%);
		box-shadow:
			inset 0 0.25rem 0.35rem rgba(255, 150, 130, 0.28),
			0 -0.1rem 0.3rem rgba(20, 5, 5, 0.3);
	}

	.gm-options {
		position: relative;
		z-index: 6;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.9rem;
		max-width: 30rem;
		margin: 0.58rem auto 0.2rem;
		padding: 0 0.35rem;
	}

	.gm-option {
		min-height: 5.2rem;
		padding: 0.5rem 0.5rem 0.6rem;
		border-radius: 1.5rem 1.5rem 1rem 1rem;
		border: 3px solid #d9a94f;
		background: linear-gradient(180deg, #fffaea 0%, #fbe7bd 55%, #edc98a 100%);
		color: #4a2a12;
		font-size: 1.7rem;
		box-shadow:
			inset 0 0 0 2px #fff5d8,
			0 0.42rem 0 #9d6a2c,
			0 0.75rem 1rem rgba(30, 8, 6, 0.4);
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			border-color 160ms ease,
			background 160ms ease;
		will-change: transform;
	}

	.gm-option:hover:not(:disabled) {
		transform: translateY(-0.3rem) scale(1.02);
		border-color: #f5c451;
		box-shadow:
			inset 0 0 0 2px #fff8e4,
			0 0.62rem 0 #9d6a2c,
			0 0.95rem 1.2rem rgba(30, 8, 6, 0.45),
			0 0 1rem rgba(255, 210, 110, 0.45);
	}

	.gm-option:active:not(:disabled) {
		transform: translateY(0.14rem) scale(0.99);
		box-shadow:
			inset 0 0 0 2px #fff5d8,
			0 0.2rem 0 #9d6a2c,
			0 0.35rem 0.6rem rgba(30, 8, 6, 0.4);
	}

	.gm-option.good {
		z-index: 7;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffbe8 0%, #ffe6ad 60%, #f7c56b 100%);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.35),
			0 0 1.4rem 0.3rem rgba(245, 166, 35, 0.55),
			0 0.42rem 0 #9d6a2c;
		animation: fb-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gm-option.wrong {
		z-index: 7;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff5f1 0%, #ffe0d8 60%, #f7bfb2 100%);
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.46rem rgba(228, 87, 79, 0.28),
			0 0.42rem 0 #9d6a2c;
		animation: fb-option-wobble 420ms ease-in-out 1;
	}

	.gm-option-art {
		position: relative;
		display: block;
		width: 3rem;
		height: 2.15rem;
		border-radius: 0.7rem;
		border: 2px solid #a86f2a;
		background: linear-gradient(180deg, #bfe6ff 0 58%, #a9d77e 58% 100%);
		box-shadow:
			inset 0 0 0 2px #fff6df,
			0 0.14rem 0.25rem rgba(70, 35, 10, 0.28);
		overflow: hidden;
		pointer-events: none;
	}

	.gm-option-art::before {
		content: '';
		position: absolute;
		inset: 0;
		border-left: 0.34rem solid #c0282f;
		border-right: 0.34rem solid #c0282f;
		opacity: 0.88;
	}

	.gm-option[data-option='behind'] .gm-option-art {
		background: linear-gradient(180deg, #cfc3f0 0 58%, #8ea36c 58% 100%);
	}

	.gm-mini-sun {
		position: absolute;
		top: 0.28rem;
		right: 0.42rem;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fffbe0, #ffd45c 60%, #f5a623);
		box-shadow: 0 0 0.35rem rgba(255, 210, 90, 0.9);
	}

	.gm-option[data-option='behind'] .gm-mini-sun {
		background: radial-gradient(circle at 35% 30%, #fffbe0, #f5e6a8 60%, #d9c37a);
		box-shadow: none;
		opacity: 0.85;
	}

	/* ══ B — Moonlit premiere (mn-) ═════════════════════════════════════════ */
	.mn-stage {
		padding: 0.4rem 0.55rem 0.95rem;
		border: 3px solid #8b9ae8;
		display: flex;
		flex-direction: column;
		background:
			radial-gradient(ellipse 70% 52% at 50% 30%, rgba(120, 150, 255, 0.35), transparent 70%),
			linear-gradient(180deg, #171a45 0%, #23275f 36%, #2e2f73 62%, #13153a 100%);
		box-shadow:
			inset 0 0 0 2px #dfe6ff,
			inset 0 0 0 5px #4d58a6,
			inset 0 0 2.8rem rgba(4, 6, 26, 0.6),
			0 0.5rem 1.1rem rgba(20, 22, 70, 0.35);
	}

	.mn-night {
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
	}

	.mn-moon {
		position: absolute;
		top: 2.4rem;
		right: 16%;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		background: transparent;
		box-shadow:
			0.42rem -0.22rem 0 0 #ffe38c,
			0.42rem -0.22rem 0.7rem 0.1rem rgba(255, 227, 140, 0.55);
		transform: rotate(-18deg);
		animation: mn-moon-glow 5s ease-in-out infinite;
	}

	@keyframes mn-moon-glow {
		0%,
		100% {
			opacity: 0.86;
			filter: brightness(1);
		}
		50% {
			opacity: 1;
			filter: brightness(1.12);
		}
	}

	.mn-star {
		position: absolute;
		width: var(--sz, 0.6rem);
		height: var(--sz, 0.6rem);
		background: radial-gradient(
			circle,
			#fffbe6 0 35%,
			rgba(255, 240, 170, 0.65) 60%,
			transparent 72%
		);
		clip-path: polygon(50% 0%, 60% 40%, 100% 50%, 60% 60%, 50% 100%, 40% 60%, 0% 50%, 40% 40%);
		filter: drop-shadow(0 0 0.25rem rgba(255, 240, 170, 0.85));
		animation: mn-twinkle 2.4s ease-in-out infinite;
		animation-delay: var(--d, 0ms);
	}

	@keyframes mn-twinkle {
		0%,
		100% {
			opacity: 0.45;
			transform: scale(0.82) rotate(0deg);
		}
		50% {
			opacity: 1;
			transform: scale(1.12) rotate(12deg);
		}
	}

	.mn-cloud {
		position: absolute;
		height: 1.05rem;
		border-radius: 999px;
		background: rgba(140, 160, 230, 0.2);
		filter: blur(1px);
		animation: mn-cloud-drift 12s ease-in-out infinite alternate;
	}

	.mn-cloud::before,
	.mn-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: inherit;
	}

	.mn-cloud::before {
		width: 1.4rem;
		height: 1.4rem;
		left: 0.7rem;
		top: -0.65rem;
	}

	.mn-cloud::after {
		width: 1rem;
		height: 1rem;
		right: 0.7rem;
		top: -0.45rem;
	}

	.mn-cloud-1 {
		top: 3.4rem;
		left: 2%;
		width: 4.2rem;
	}

	.mn-cloud-2 {
		top: 5.2rem;
		right: 1%;
		width: 3.6rem;
		animation-delay: -5s;
		opacity: 0.8;
	}

	@keyframes mn-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.7rem);
		}
	}

	.mn-shoot {
		position: absolute;
		top: 2.6rem;
		left: 8%;
		width: 3.2rem;
		height: 2px;
		border-radius: 999px;
		background: linear-gradient(90deg, transparent, #fff6cf);
		opacity: 0;
		transform: rotate(-24deg);
		animation: mn-shoot 7s ease-in infinite;
		animation-delay: 1.8s;
	}

	@keyframes mn-shoot {
		0%,
		82%,
		100% {
			opacity: 0;
			translate: 0 0;
		}
		86% {
			opacity: 0.95;
		}
		94% {
			opacity: 0;
			translate: 3rem 1.6rem;
		}
	}

	.mn-house {
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
	}

	.mn-arch {
		position: absolute;
		top: 0.45rem;
		left: 50%;
		width: 72%;
		height: 60%;
		transform: translateX(-50%);
		border: 0.36rem solid rgba(196, 208, 255, 0.4);
		border-bottom: none;
		border-radius: 50% 50% 0 0 / 44% 44% 0 0;
		box-shadow: inset 0 0 0.8rem rgba(150, 180, 255, 0.22);
	}

	.mn-valance {
		position: absolute;
		top: 0;
		left: 0.15rem;
		right: 0.15rem;
		z-index: 4;
		display: flex;
		height: 1.9rem;
	}

	.mn-swag {
		flex: 1;
		height: 1.52rem;
		margin: 0 -0.04rem;
		border-radius: 0 0 55% 55% / 0 0 92% 92%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.07) 0 0.3rem,
				transparent 0.3rem 0.6rem
			),
			linear-gradient(180deg, #424cb0 0%, #2a3182 55%, #1c2264 100%);
		box-shadow:
			inset 0 -0.24rem 0 #cfd8ff,
			inset 0 0.28rem 0.4rem rgba(190, 205, 255, 0.24),
			0 0.22rem 0.35rem rgba(4, 6, 26, 0.55);
	}

	.mn-swag:nth-child(2n) {
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.05) 0 0.3rem,
				transparent 0.3rem 0.6rem
			),
			linear-gradient(180deg, #3b44a3 0%, #262d79 55%, #191e5c 100%);
		filter: brightness(0.96);
	}

	.mn-fringe {
		position: absolute;
		top: 1.44rem;
		left: 0.3rem;
		right: 0.3rem;
		z-index: 5;
		height: 0.34rem;
		background: radial-gradient(circle, #e4eaff 0 0.09rem, transparent 0.11rem) 0 0 / 0.34rem
			0.34rem repeat-x;
		opacity: 0.9;
	}

	.mn-curtain {
		position: absolute;
		top: 1.68rem;
		bottom: 43.5%;
		width: 15%;
		z-index: 2;
		border-bottom: 3px solid #cfd8ff;
		background: repeating-linear-gradient(
			90deg,
			#2b3180 0 0.42rem,
			#1c2160 0.42rem 0.72rem,
			#4752b5 0.72rem 0.88rem
		);
		box-shadow: 0 0.4rem 0.6rem rgba(4, 6, 26, 0.5);
		transform-origin: 50% 0;
		animation: mn-curtain-sway 6.2s ease-in-out infinite;
	}

	.mn-curtain-l {
		left: 0;
		border-radius: 0 0 70% 0;
	}

	.mn-curtain-r {
		right: 0;
		border-radius: 0 0 0 70%;
		animation-delay: -3s;
	}

	.mn-tie {
		position: absolute;
		left: -8%;
		bottom: 25%;
		width: 116%;
		height: 0.38rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #f4f7ff, #9aa8e8);
		box-shadow: 0 0.12rem 0.2rem rgba(4, 6, 26, 0.45);
	}

	.mn-tie::after {
		content: '';
		position: absolute;
		right: 7%;
		top: 100%;
		width: 0.38rem;
		height: 0.85rem;
		border-radius: 0 0 50% 50%;
		background: linear-gradient(180deg, #e4eaff, #8b9ae8);
	}

	@keyframes mn-curtain-sway {
		0%,
		100% {
			transform: skewX(0deg);
		}
		50% {
			transform: skewX(-2deg);
		}
	}

	.mn-beam {
		position: absolute;
		top: 1rem;
		width: 34%;
		height: 68%;
		z-index: 2;
		pointer-events: none;
		background: linear-gradient(
			180deg,
			rgba(170, 210, 255, 0.36),
			rgba(170, 210, 255, 0.08) 60%,
			transparent
		);
		clip-path: polygon(40% 0, 60% 0, 100% 100%, 0 100%);
		filter: blur(2px);
		mix-blend-mode: screen;
		transform-origin: 50% 0;
		animation: mn-beam-sweep 7s ease-in-out infinite;
	}

	.mn-beam-1 {
		left: 20%;
		transform: rotate(8deg);
	}

	.mn-beam-2 {
		right: 20%;
		transform: rotate(-8deg);
		animation-delay: -3.5s;
	}

	@keyframes mn-beam-sweep {
		0%,
		100% {
			opacity: 0.55;
		}
		50% {
			opacity: 1;
		}
	}

	.mn-lantern {
		position: absolute;
		top: 2.7rem;
		width: 1.12rem;
		height: 1.42rem;
		border-radius: 0.5rem;
		z-index: 3;
		background: radial-gradient(circle at 50% 38%, #fff6cf, #ffd166 55%, #e09a2a);
		box-shadow:
			0 0 0.9rem 0.2rem rgba(255, 214, 96, 0.55),
			0 0 0 2px #4d58a6;
		animation: mn-float 4.5s ease-in-out infinite;
	}

	.mn-lantern::before {
		content: '';
		position: absolute;
		top: -0.55rem;
		left: 50%;
		width: 2px;
		height: 0.6rem;
		background: #cfd8ff;
	}

	.mn-lantern-1 {
		left: 6.2%;
	}

	.mn-lantern-2 {
		right: 6.2%;
		animation-delay: -2.2s;
	}

	@keyframes mn-float {
		0%,
		100% {
			transform: translateY(0) rotate(-2deg);
		}
		50% {
			transform: translateY(-0.4rem) rotate(2deg);
		}
	}

	.mn-stagebox {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		padding-top: 2.05rem;
	}

	.mn-window {
		position: relative;
		z-index: 3;
		width: fit-content;
		margin: 0 auto;
		padding: 0.85rem;
		border-radius: 1.6rem;
		border: 3px solid #2a3272;
		background:
			linear-gradient(180deg, rgba(255, 255, 255, 0.55), transparent 32%),
			linear-gradient(135deg, #f4f7ff 0%, #b3c1f0 26%, #6b7ac2 50%, #e8eeff 74%, #93a2e2 100%);
		box-shadow:
			0 0 0 0.28rem #cfd8ff,
			0 0 0 0.42rem #4d58a6,
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.85),
			0 0.5rem 0 #1b2060,
			0 0.8rem 1.2rem rgba(4, 6, 26, 0.55);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease,
			transform 200ms ease;
	}

	.mn-window.glow {
		border-color: #f5a623;
		transform: scale(1.02);
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.48rem rgba(245, 166, 35, 0.55),
			0 0 1.9rem 0.55rem rgba(245, 166, 35, 0.6),
			0 0 2.6rem 0.8rem rgba(140, 180, 255, 0.55),
			0 0.5rem 0 #1b2060;
	}

	.mn-window.drag-ready {
		transform: scale(1.03);
	}

	.mn-window.drag-over {
		transform: scale(1.06);
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.5rem rgba(245, 166, 35, 0.5),
			0 0 2rem 0.6rem rgba(245, 166, 35, 0.55),
			0 0.5rem 0 #1b2060;
	}

	.mn-drop-ring {
		position: absolute;
		inset: -0.85rem;
		z-index: 5;
		border-radius: 2rem;
		border: 3px dashed rgba(245, 166, 35, 0.92);
		box-shadow: 0 0 1rem rgba(245, 166, 35, 0.35);
		opacity: 0;
		pointer-events: none;
		transform: scale(0.96);
		transition:
			opacity 160ms ease,
			transform 160ms ease;
	}

	.mn-window.drag-ready .mn-drop-ring {
		opacity: 1;
		transform: scale(1);
		animation: mn-drop-pulse 1.1s ease-in-out infinite;
	}

	.mn-window.drag-over .mn-drop-ring {
		opacity: 1;
		transform: scale(1.03);
		border-style: solid;
		border-color: #ffd166;
	}

	@keyframes mn-drop-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.75;
		}
		50% {
			transform: scale(1.04);
			opacity: 1;
		}
	}

	.mn-marquee {
		position: absolute;
		top: -1.02rem;
		left: 50%;
		z-index: 5;
		display: flex;
		gap: 0.55rem;
		padding: 0.14rem 0.58rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #3f49ab, #1b2060);
		transform: translateX(-50%);
		box-shadow:
			0 0.16rem 0.3rem rgba(4, 6, 26, 0.55),
			0 0 0 2px #8b9ae8;
	}

	.mn-bulb {
		width: 0.54rem;
		height: 0.54rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #fffbe6, #ffe08a 55%, #e0a02a);
		box-shadow: 0 0 0.55rem 0.12rem rgba(255, 224, 138, 0.9);
		animation: mn-bulb-twinkle 2.6s ease-in-out infinite;
	}

	.mn-bulb:nth-child(2n) {
		animation-delay: -0.8s;
	}

	.mn-bulb:nth-child(3n) {
		animation-delay: -1.6s;
	}

	@keyframes mn-bulb-twinkle {
		0%,
		100% {
			opacity: 0.68;
			transform: scale(0.94);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	.mn-corner {
		position: absolute;
		z-index: 5;
		width: 1rem;
		height: 1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 32%, #ffffff, #b3c1f0 55%, #5d6bb0);
		box-shadow:
			0 0 0 2px #2a3272,
			0 0 0.5rem rgba(170, 195, 255, 0.7);
	}

	.mn-corner-tl {
		left: -0.3rem;
		top: -0.3rem;
	}

	.mn-corner-tr {
		right: -0.3rem;
		top: -0.3rem;
	}

	.mn-corner-bl {
		left: -0.3rem;
		bottom: -0.3rem;
	}

	.mn-corner-br {
		right: -0.3rem;
		bottom: -0.3rem;
	}

	.mn-frame {
		padding: 0.28rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #10143c, #252c77);
		box-shadow: inset 0 0 0 2px #8b9ae8;
	}

	.mn-art {
		width: 10.2rem;
		height: 10.2rem;
		padding: 0.25rem;
		border-radius: 0.8rem;
		border: 2px solid #b3c1f0;
		background: #f6f8ff;
		box-shadow: inset 0 0.4rem 0.9rem rgba(30, 40, 110, 0.18);
	}

	.mn-orchestra {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		height: 3.5rem;
		margin: 0.42rem 0.15rem 0;
		border-radius: 0.9rem 0.9rem 1.1rem 1.1rem;
		border-top: 3px solid #cfd8ff;
		background: linear-gradient(180deg, #2b2f72 0%, #1c2054 45%, #0e1132 100%);
		box-shadow:
			inset 0 0.25rem 0.5rem rgba(180, 200, 255, 0.2),
			inset 0 -0.4rem 0.7rem rgba(2, 4, 18, 0.55),
			0 0.35rem 0.6rem rgba(4, 6, 26, 0.45);
	}

	.mn-footlights {
		position: absolute;
		top: -0.42rem;
		left: 18%;
		right: 18%;
		z-index: 6;
		display: flex;
		justify-content: space-between;
	}

	.mn-lamp {
		width: 0.88rem;
		height: 0.95rem;
		border-radius: 50% 50% 40% 40%;
		background: radial-gradient(circle at 50% 30%, #fffbe6, #ffd166 55%, #e09a2a);
		box-shadow:
			0 0 0.65rem 0.16rem rgba(255, 214, 96, 0.85),
			0 0.14rem 0 #0e1132;
		animation: mn-flicker 3s ease-in-out infinite;
	}

	.mn-lamp:nth-child(2n) {
		animation-delay: -1s;
	}

	.mn-lamp:nth-child(3n) {
		animation-delay: -1.9s;
	}

	@keyframes mn-flicker {
		0%,
		100% {
			opacity: 0.84;
			transform: scale(1);
		}
		50% {
			opacity: 1;
			transform: scale(1.06);
		}
	}

	.mn-bunnyp {
		position: absolute;
		left: 15%;
		bottom: 0.24rem;
		z-index: 4;
	}

	.mn-bunny {
		position: relative;
		width: 3.3rem;
		height: 3.3rem;
		filter: drop-shadow(0 0.25rem 0.45rem rgba(4, 6, 26, 0.6));
	}

	.mn-bunny::before {
		content: '';
		position: absolute;
		inset: -18%;
		z-index: -1;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 220, 140, 0.5), transparent 70%);
	}

	.mn-seats {
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		bottom: 0.26rem;
		z-index: 5;
		display: flex;
		justify-content: space-around;
		align-items: flex-end;
		pointer-events: none;
	}

	.mn-seat {
		width: 2.25rem;
		height: 1.4rem;
		border-radius: 0.9rem 0.9rem 0.2rem 0.2rem;
		border: 2px solid #6b7ac2;
		border-bottom: none;
		background: linear-gradient(180deg, #3b3f8e 0%, #181c4e 70%, #0f1238 100%);
		box-shadow: inset 0 0.2rem 0.3rem rgba(170, 190, 255, 0.22);
	}

	.mn-options {
		position: relative;
		z-index: 6;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1rem;
		max-width: 31rem;
		margin: 0.62rem auto 0.2rem;
		padding: 0 0.35rem;
	}

	.mn-option {
		min-height: 5.2rem;
		padding: 0.55rem 0.5rem 0.6rem 3.4rem;
		border-radius: 1rem;
		border: 3px solid #d9b25a;
		background: linear-gradient(180deg, #fffaf0 0%, #ffedc6 60%, #f6d999 100%);
		color: #3a2a12;
		font-size: 1.72rem;
		box-shadow:
			inset 0 0 0 2px #fff7e2,
			0 0.42rem 0 #8f6a24,
			0 0.75rem 1.05rem rgba(4, 6, 26, 0.55);
		transform: rotate(-1.3deg);
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			border-color 160ms ease,
			opacity 140ms ease;
		touch-action: none;
		cursor: grab;
		will-change: transform;
		justify-content: center;
	}

	.mn-option:nth-child(2) {
		transform: rotate(1.3deg);
	}

	.mn-option::before,
	.mn-option::after {
		content: '';
		position: absolute;
		top: 50%;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: #191c4e;
		transform: translateY(-50%);
		pointer-events: none;
	}

	.mn-option::before {
		left: -0.64rem;
	}

	.mn-option::after {
		right: -0.64rem;
	}

	.mn-option:hover:not(:disabled) {
		transform: translateY(-0.32rem) rotate(0deg) scale(1.03);
		border-color: #f5c451;
		box-shadow:
			inset 0 0 0 2px #fff7e2,
			0 0.66rem 0 #8f6a24,
			0 1rem 1.3rem rgba(4, 6, 26, 0.6),
			0 0 1.1rem rgba(255, 214, 110, 0.45);
	}

	.mn-option:active:not(:disabled) {
		cursor: grabbing;
		transform: translateY(0.1rem) rotate(0deg) scale(0.99);
		box-shadow:
			inset 0 0 0 2px #fff7e2,
			0 0.2rem 0 #8f6a24,
			0 0.35rem 0.7rem rgba(4, 6, 26, 0.5);
	}

	.mn-option.drag-source {
		opacity: 0.32;
		transform: scale(0.97) rotate(0deg);
		box-shadow: 0 0.15rem 0 #8f6a24;
	}

	.mn-option.good {
		z-index: 7;
		border-color: #f5a623;
		transform: rotate(0deg);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.35),
			0 0 1.5rem 0.35rem rgba(245, 166, 35, 0.55),
			0 0.42rem 0 #8f6a24;
		animation: fb-ticket-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.mn-option.wrong {
		z-index: 7;
		border-color: #e4574f;
		transform: rotate(0deg);
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.46rem rgba(228, 87, 79, 0.28),
			0 0.42rem 0 #8f6a24;
		animation: fb-option-wobble 420ms ease-in-out 1;
	}

	@keyframes fb-ticket-hop {
		0% {
			transform: translateY(0) rotate(-1.3deg) scale(1);
		}
		38% {
			transform: translateY(-0.7rem) rotate(2deg) scale(1.07);
		}
		68% {
			transform: translateY(0.04rem) rotate(-1deg) scale(1.02);
		}
		100% {
			transform: translateY(-0.14rem) rotate(0deg) scale(1.03);
		}
	}

	.mn-stub-art {
		position: absolute;
		left: 0.88rem;
		top: 50%;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff4c4, #ffd166 55%, #e09a2a);
		box-shadow:
			0 0 0 2px #b98a30,
			0 0 0.6rem rgba(255, 214, 100, 0.5);
		transform: translateY(-50%);
		pointer-events: none;
	}

	.mn-stub-star {
		width: 1.15rem;
		height: 1.15rem;
		background: #fffbe6;
		clip-path: polygon(
			50% 0%,
			61% 35%,
			98% 35%,
			68% 57%,
			79% 91%,
			50% 70%,
			21% 91%,
			32% 57%,
			2% 35%,
			39% 35%
		);
	}

	.mn-option[data-option='behind'] .mn-stub-art {
		background: radial-gradient(circle at 35% 30%, #eef2ff, #a9b8ee 55%, #5d6bb0);
		box-shadow:
			0 0 0 2px #3f4a94,
			0 0 0.6rem rgba(150, 180, 255, 0.5);
	}

	.mn-option[data-option='behind'] .mn-stub-star {
		background: #eef2ff;
	}

	.mn-perf {
		position: absolute;
		left: 3.05rem;
		top: 0.55rem;
		bottom: 0.55rem;
		width: 0;
		border-left: 2px dashed rgba(160, 110, 40, 0.5);
		pointer-events: none;
	}

	.mn-drag-ghost {
		position: fixed;
		z-index: 120;
		box-sizing: border-box;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		border-radius: 1rem;
		border: 3px solid #f5c451;
		background: linear-gradient(180deg, #fffaf0 0%, #ffe9b8 100%);
		color: #3a2a12;
		font-weight: 800;
		font-size: 1.6rem;
		line-height: 1;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.55),
			0 0.9rem 1.4rem rgba(4, 6, 26, 0.5),
			0 0 1.6rem rgba(255, 214, 110, 0.55);
		transform: rotate(-5deg) scale(1.05);
		opacity: 0.96;
		pointer-events: none;
	}

	.mn-ghost-star {
		width: 1.3rem;
		height: 1.3rem;
		background: #f5a623;
		clip-path: polygon(
			50% 0%,
			61% 35%,
			98% 35%,
			68% 57%,
			79% 91%,
			50% 70%,
			21% 91%,
			32% 57%,
			2% 35%,
			39% 35%
		);
	}

	.mn-helper[data-guide='drag'],
	.mn-helper[data-guide='over'] {
		color: #9a5a12;
	}

	.mn-helper[data-guide='over'] {
		color: #2f7a34;
	}

	.mn-helper[data-guide='over'] .fb-helper-dot {
		background: #5da85f;
		box-shadow: 0 0 0.5rem rgba(93, 168, 95, 0.7);
	}

	/* ══ C — Sunset storybook (ss-) ═════════════════════════════════════════ */
	.ss-stage {
		padding: 0.4rem 0.55rem 0.85rem;
		border: 3px solid #ffd9a8;
		display: flex;
		flex-direction: column;
		background: linear-gradient(
			180deg,
			#ffd39a 0%,
			#ffab86 26%,
			#ff8c98 48%,
			#c46aa5 72%,
			#7b4f95 100%
		);
		box-shadow:
			inset 0 0 0 2px #fff3dc,
			inset 0 0 0 5px #e08a6a,
			inset 0 0 2.4rem rgba(90, 30, 80, 0.28),
			0 0.5rem 1.1rem rgba(110, 50, 70, 0.28);
	}

	.ss-sky {
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
		overflow: hidden;
	}

	.ss-arch {
		position: absolute;
		left: 50%;
		top: 1.6rem;
		width: 66%;
		height: 64%;
		transform: translateX(-50%);
		border: 0.55rem solid rgba(255, 243, 220, 0.45);
		border-bottom: none;
		border-radius: 50% 50% 0 0 / 46% 46% 0 0;
		box-shadow: inset 0 0 0 0.28rem rgba(255, 207, 150, 0.35);
	}

	.ss-arch-2 {
		top: 1.05rem;
		width: 78%;
		height: 74%;
		border-width: 0.34rem;
		border-color: rgba(255, 214, 170, 0.26);
		box-shadow: none;
	}

	.ss-sun {
		position: absolute;
		top: 1.02rem;
		left: 5.5%;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fffbe0, #ffe08a 45%, #ffb05e 85%);
		box-shadow:
			0 0 1.6rem 0.5rem rgba(255, 214, 130, 0.65),
			0 0 3rem 1rem rgba(255, 170, 120, 0.35);
		animation: ss-sun-glow 5.5s ease-in-out infinite;
	}

	@keyframes ss-sun-glow {
		0%,
		100% {
			transform: scale(1);
			filter: brightness(1);
		}
		50% {
			transform: scale(1.06);
			filter: brightness(1.06);
		}
	}

	.ss-cloud {
		position: absolute;
		height: 1.05rem;
		border-radius: 999px;
		background: rgba(255, 246, 232, 0.84);
		box-shadow: 0 0.2rem 0.5rem rgba(150, 80, 100, 0.16);
		animation: ss-cloud-drift 11s ease-in-out infinite alternate;
	}

	.ss-cloud::before,
	.ss-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: inherit;
	}

	.ss-cloud::before {
		width: 1.45rem;
		height: 1.45rem;
		left: 0.65rem;
		top: -0.7rem;
	}

	.ss-cloud::after {
		width: 1.05rem;
		height: 1.05rem;
		right: 0.75rem;
		top: -0.5rem;
	}

	.ss-cloud-1 {
		top: 1.02rem;
		left: 27%;
		width: 3.7rem;
	}

	.ss-cloud-2 {
		top: 1.18rem;
		right: 23%;
		width: 3.1rem;
		animation-delay: -4s;
		opacity: 0.86;
	}

	.ss-cloud-3 {
		top: 54%;
		left: 2.5%;
		width: 2.9rem;
		opacity: 0.42;
		animation-delay: -7s;
	}

	@keyframes ss-cloud-drift {
		from {
			transform: translateX(-0.7rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	.ss-bird {
		position: absolute;
		width: 0.85rem;
		height: 0.5rem;
		border-top: 2px solid rgba(110, 50, 80, 0.6);
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		animation: ss-bird-drift 9s ease-in-out infinite alternate;
	}

	.ss-bird-1 {
		top: 1.6rem;
		left: 43%;
		transform: rotate(-8deg);
	}

	.ss-bird-2 {
		top: 1.25rem;
		left: 61%;
		transform: rotate(6deg) scale(0.8);
		animation-delay: -3s;
	}

	@keyframes ss-bird-drift {
		from {
			translate: 0 0;
		}
		to {
			translate: 0.7rem -0.35rem;
		}
	}

	.ss-hill {
		position: absolute;
		bottom: -1rem;
		border-radius: 50% 50% 0 0;
		opacity: 0.5;
	}

	.ss-hill-1 {
		left: -12%;
		width: 70%;
		height: 5.5rem;
		background: #9c4f93;
	}

	.ss-hill-2 {
		right: -14%;
		width: 76%;
		height: 6.5rem;
		background: #6c4a8f;
	}

	.ss-wire {
		position: absolute;
		top: 0.5rem;
		left: 4%;
		right: 4%;
		z-index: 5;
		height: 1.55rem;
		border-bottom: 2px solid rgba(122, 60, 58, 0.72);
		border-radius: 0 0 50% 50% / 0 0 100% 100%;
	}

	.ss-bulb {
		position: absolute;
		z-index: 6;
		width: 0.58rem;
		height: 0.74rem;
		border-radius: 50% 50% 45% 45%;
		background: radial-gradient(circle at 40% 30%, #fffbe6, #ffd166 55%, #f59b3a);
		box-shadow: 0 0 0.55rem 0.12rem rgba(255, 214, 110, 0.8);
		animation: ss-bulb-sway 2.8s ease-in-out infinite;
		animation-delay: var(--d, 0ms);
		transform-origin: 50% -0.4rem;
	}

	.ss-bulb::before {
		content: '';
		position: absolute;
		top: -0.2rem;
		left: 50%;
		width: 0.2rem;
		height: 0.22rem;
		border-radius: 0.1rem;
		background: #8a4a3a;
		transform: translateX(-50%);
	}

	.ss-bulb-1 {
		background: radial-gradient(circle at 40% 30%, #ffe6ea, #ff8a9a 55%, #e4574f);
	}

	.ss-bulb-2 {
		background: radial-gradient(circle at 40% 30%, #eef7ff, #b7d8ff 55%, #7ab7ee);
	}

	@keyframes ss-bulb-sway {
		0%,
		100% {
			transform: rotate(-5deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	.ss-lantern {
		position: absolute;
		z-index: 2;
		width: 1.1rem;
		height: 1.4rem;
		border-radius: 45% 45% 40% 40%;
		background: linear-gradient(180deg, #fff3c4, #ffc46b 55%, #f08a4b);
		box-shadow:
			inset 0 0 0 2px rgba(255, 246, 220, 0.7),
			0 0 1rem 0.25rem rgba(255, 196, 110, 0.55);
		animation: ss-lantern-float 5s ease-in-out infinite;
	}

	.ss-lantern::before {
		content: '';
		position: absolute;
		top: -0.24rem;
		left: 50%;
		width: 0.66rem;
		height: 0.26rem;
		border-radius: 0.2rem;
		background: #9c4f5a;
		transform: translateX(-50%);
	}

	.ss-lantern::after {
		content: '';
		position: absolute;
		bottom: -0.42rem;
		left: 50%;
		width: 0.16rem;
		height: 0.46rem;
		border-radius: 999px;
		background: #ffd166;
		transform: translateX(-50%);
	}

	.ss-lantern-1 {
		top: 1rem;
		left: 5%;
	}

	.ss-lantern-2 {
		top: 1.15rem;
		right: 5%;
		transform: scale(0.88);
		animation-delay: -2s;
	}

	.ss-lantern-3 {
		top: 4.4rem;
		right: 2.2%;
		width: 0.95rem;
		height: 1.2rem;
		animation-delay: -3.4s;
		opacity: 0.9;
	}

	@keyframes ss-lantern-float {
		0%,
		100% {
			translate: 0 0;
		}
		50% {
			translate: 0.1rem -0.42rem;
		}
	}

	.ss-cards {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: stretch;
		justify-content: center;
		gap: 0.85rem;
		padding: 2.25rem 0.45rem 0.25rem;
		margin: 0;
	}

	.ss-window {
		position: relative;
		z-index: 3;
		flex: 0 1 auto;
		align-self: center;
		width: fit-content;
		padding: 0.8rem;
		border-radius: 1.6rem;
		border: 3px solid #b8623e;
		background: linear-gradient(160deg, #fff7e6 0%, #ffe6c2 42%, #ffc79a 78%, #ffb086 100%);
		box-shadow:
			0 0 0 0.32rem #fff2dc,
			0 0 0 0.44rem #e8946a,
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.9),
			0 0.5rem 0 #9c4a3a,
			0 0.85rem 1.2rem rgba(80, 30, 70, 0.4);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease,
			transform 200ms ease;
	}

	.ss-window.glow {
		border-color: #f5a623;
		transform: scale(1.02);
		box-shadow:
			0 0 0 0.32rem #f5a623,
			0 0 0 0.5rem rgba(245, 166, 35, 0.5),
			0 0 1.9rem 0.55rem rgba(245, 166, 35, 0.6),
			0 0 0 0.68rem rgba(255, 240, 200, 0.55),
			0 0.5rem 0 #9c4a3a;
	}

	.ss-crest {
		position: absolute;
		top: -1.12rem;
		left: 50%;
		z-index: 5;
		width: 2.1rem;
		height: 2.1rem;
		transform: translateX(-50%);
		background: radial-gradient(circle at 35% 30%, #fffbe0, #ffcf5c 50%, #e08a2a 90%);
		clip-path: polygon(
			50% 0%,
			61% 35%,
			98% 35%,
			68% 57%,
			79% 91%,
			50% 70%,
			21% 91%,
			32% 57%,
			2% 35%,
			39% 35%
		);
		filter: drop-shadow(0 0.14rem 0.18rem rgba(120, 60, 30, 0.45));
	}

	.ss-window-stitch {
		position: absolute;
		inset: 0.36rem;
		z-index: 4;
		border-radius: 1.25rem;
		border: 2px dashed rgba(255, 255, 255, 0.62);
		pointer-events: none;
	}

	.ss-mat {
		position: relative;
		width: 10.4rem;
		height: 10.4rem;
		padding: 0.3rem;
		border-radius: 1.05rem;
		border: 2px solid #e7b98a;
		background: #fffdf7;
		box-shadow:
			inset 0 0 0 3px #fff3df,
			inset 0 0.45rem 0.9rem rgba(150, 80, 50, 0.16);
	}

	.ss-option {
		flex: 1 1 0;
		max-width: 11.5rem;
		min-height: 10rem;
		padding: 1.95rem 0.4rem 0.85rem;
		border-radius: 2.4rem 2.4rem 1.1rem 1.1rem;
		border: 3px solid #ffd98a;
		background:
			radial-gradient(
				circle at 50% 32%,
				rgba(255, 244, 200, 0.95),
				rgba(255, 196, 140, 0.5) 38%,
				transparent 62%
			),
			repeating-linear-gradient(
				90deg,
				#c9433f 0 0.5rem,
				#e4574f 0.5rem 0.72rem,
				#b93a3a 0.72rem 0.95rem
			);
		color: #ffffff;
		font-size: 1.5rem;
		justify-content: flex-end;
		gap: 0.42rem;
		box-shadow:
			inset 0 0 0 2px rgba(255, 240, 200, 0.4),
			0 0.42rem 0 #8f3238,
			0 0.72rem 0.95rem rgba(70, 25, 70, 0.4);
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
		will-change: transform;
	}

	.ss-option::before {
		content: '';
		position: absolute;
		top: -0.34rem;
		left: -0.28rem;
		right: -0.28rem;
		z-index: 2;
		height: 1.25rem;
		border-radius: 1.9rem 1.9rem 0.5rem 0.5rem / 1.2rem 1.2rem 0.5rem 0.5rem;
		border: 3px solid #ffd98a;
		border-bottom: 0.24rem solid #ffe6a8;
		background: repeating-linear-gradient(90deg, #a72a3a 0 0.5rem, #d84a52 0.5rem 0.85rem);
		box-shadow: 0 0.22rem 0.35rem rgba(70, 25, 60, 0.35);
		pointer-events: none;
	}

	.ss-option:hover:not(:disabled),
	.ss-option:focus-visible {
		transform: translateY(-0.34rem) scale(1.03);
		border-color: #ffe6a8;
		box-shadow:
			inset 0 0 0 2px rgba(255, 240, 200, 0.5),
			0 0.68rem 0 #8f3238,
			0 0.95rem 1.15rem rgba(70, 25, 70, 0.45),
			0 0 1.3rem rgba(255, 214, 130, 0.55);
	}

	.ss-option:active:not(:disabled) {
		transform: translateY(0.1rem) scale(0.99);
	}

	.ss-option-art {
		position: relative;
		display: block;
		width: 3.5rem;
		height: 3.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 40%, #fffbe0, #ffd166 55%, #f59b3a 100%);
		box-shadow:
			0 0 0 3px #ffe6a8,
			0 0 0.9rem rgba(255, 214, 110, 0.75);
		overflow: hidden;
		pointer-events: none;
	}

	.ss-peek {
		position: absolute;
		inset: 22%;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #d9f0ff, #a7d8f5);
		opacity: 0.92;
	}

	.ss-curtain {
		position: absolute;
		top: 0;
		bottom: 0;
		z-index: 2;
		width: 52%;
		background: repeating-linear-gradient(90deg, #b93a3a 0 0.28rem, #e4574f 0.28rem 0.46rem);
		transition: transform 180ms ease;
	}

	.ss-curtain-l {
		left: 0;
		border-radius: 0 50% 50% 0 / 0 40% 40% 0;
	}

	.ss-curtain-r {
		right: 0;
		border-radius: 50% 0 0 50% / 40% 0 0 40%;
	}

	.ss-option:hover:not(:disabled) .ss-curtain-l,
	.ss-option:focus-visible .ss-curtain-l {
		transform: translateX(-42%);
	}

	.ss-option:hover:not(:disabled) .ss-curtain-r,
	.ss-option:focus-visible .ss-curtain-r {
		transform: translateX(42%);
	}

	.ss-option[data-option='behind'] .ss-option-art {
		background: radial-gradient(circle at 50% 40%, #eef2ff, #b7c4f5 55%, #7a88d0 100%);
		box-shadow:
			0 0 0 3px #cfd8ff,
			0 0 0.9rem rgba(160, 190, 255, 0.7);
	}

	.ss-option[data-option='behind'] .ss-peek {
		background: radial-gradient(circle at 40% 35%, #2a3070, #171a45);
	}

	.ss-option .fb-option-word {
		position: relative;
		z-index: 3;
		padding: 0.16rem 0.65rem;
		border-radius: 999px;
		border: 2px solid #ffcf7a;
		background: #fff6e3;
		color: #7a3140;
		font-size: 1.32rem;
		line-height: 1.18;
		white-space: nowrap;
		box-shadow: 0 0.14rem 0 #c9743a;
	}

	.ss-option.good {
		z-index: 7;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.35),
			0 0 1.5rem 0.4rem rgba(245, 166, 35, 0.55),
			0 0.42rem 0 #8f3238;
		animation: fb-card-lift 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ss-option.wrong {
		z-index: 7;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.46rem rgba(228, 87, 79, 0.28),
			0 0.42rem 0 #8f3238;
		animation: fb-option-wobble 420ms ease-in-out 1;
	}

	@keyframes fb-card-lift {
		0% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
		35% {
			transform: translateY(-0.75rem) scale(1.06) rotate(-2deg);
		}
		65% {
			transform: translateY(0) scale(1.01) rotate(1.5deg);
		}
		100% {
			transform: translateY(-0.2rem) scale(1.03) rotate(0deg);
		}
	}

	.ss-floor {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		height: 3.6rem;
		margin: 0.35rem 0.15rem 0;
		border-radius: 0.8rem 0.8rem 1.2rem 1.2rem;
		border-top: 3px solid #ffe0b0;
		background: linear-gradient(180deg, #b65e9d 0%, #8e4f97 45%, #633f86 100%);
		box-shadow:
			inset 0 0.22rem 0.5rem rgba(255, 230, 200, 0.25),
			inset 0 -0.4rem 0.7rem rgba(50, 20, 70, 0.4),
			0 0.35rem 0.6rem rgba(90, 40, 80, 0.35);
	}

	.ss-footlights {
		position: absolute;
		top: -0.42rem;
		left: 27%;
		right: 27%;
		z-index: 6;
		display: flex;
		justify-content: space-between;
	}

	.ss-lamp {
		width: 0.92rem;
		height: 0.92rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 32%, #fffbe6, #ffd166 55%, #f08a4b);
		box-shadow:
			0 0 0.65rem 0.15rem rgba(255, 214, 110, 0.85),
			0 0.12rem 0 #8a4a3a;
		animation: ss-flicker 2.6s ease-in-out infinite;
	}

	.ss-lamp:nth-child(2n) {
		animation-delay: -0.8s;
	}

	.ss-lamp:nth-child(3n) {
		animation-delay: -1.6s;
	}

	@keyframes ss-flicker {
		0%,
		100% {
			opacity: 0.85;
			transform: scale(1);
		}
		50% {
			opacity: 1;
			transform: scale(1.06);
		}
	}

	.ss-bush {
		position: absolute;
		bottom: 0;
		border-radius: 50% 50% 0 0;
		background: #3f8f7a;
		box-shadow: inset 0.2rem 0.2rem 0 rgba(255, 230, 200, 0.16);
	}

	.ss-bush-1 {
		right: 12%;
		width: 2.4rem;
		height: 1.5rem;
		background: #3f8f7a;
	}

	.ss-bush-2 {
		right: 22%;
		width: 1.7rem;
		height: 1.05rem;
		background: #2f6f6a;
	}

	.ss-bunnyp {
		position: absolute;
		left: 11%;
		bottom: 0.2rem;
		z-index: 5;
	}

	.ss-bunny {
		position: relative;
		width: 3.1rem;
		height: 3.1rem;
		filter: drop-shadow(0 0.22rem 0.4rem rgba(50, 20, 70, 0.45));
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

	@media (max-width: 44rem) {
		.ss-cards {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.7rem;
			padding: 2.15rem 0.3rem 0.25rem;
		}

		.ss-window {
			grid-column: 1 / -1;
			grid-row: 1;
			justify-self: center;
			align-self: center;
			flex: none;
		}

		.ss-option {
			grid-row: 2;
			max-width: none;
			min-height: 5.8rem;
			padding: 1.6rem 0.4rem 0.65rem;
			border-radius: 1.7rem 1.7rem 0.95rem 0.95rem;
			font-size: 1.3rem;
		}

		.ss-option-art {
			width: 2.5rem;
			height: 2.5rem;
		}

		.ss-option::before {
			height: 1.05rem;
		}

		.ss-option .fb-option-word {
			font-size: 1.3rem;
		}
	}

	@media (max-width: 34rem) {
		.proto-banner {
			padding: 0.9rem 0.85rem;
		}

		.proto-banner h1 {
			font-size: 1.42rem;
		}

		.proto-tabs {
			gap: 0.4rem;
		}

		.proto-tab {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.3rem;
			padding: 0.5rem 0.5rem;
		}

		.proto-tab-copy strong {
			font-size: 0.8rem;
		}

		.proto-tab-copy small {
			font-size: 0.64rem;
		}

		.proto-play-card {
			padding: 0.9rem 0.65rem 0.55rem;
		}

		.proto-title {
			font-size: 1.5rem;
		}

		.proto-sub {
			font-size: 0.8rem;
		}

		.fb-question {
			padding: 0.48rem 0.6rem 0.55rem;
		}

		.fb-prompt {
			font-size: 1.32rem;
		}

		.fb-hint {
			font-size: 0.8rem;
		}

		.fb-step {
			font-size: 0.64rem;
		}

		.fb-stage {
			border-radius: 1.2rem;
		}

		.fb-option {
			min-height: 4.2rem;
		}

		.fb-option-check {
			min-width: 1.2rem;
			height: 1.2rem;
			font-size: 0.64rem;
			top: 0.16rem;
			right: 0.2rem;
		}

		.fb-option-chip {
			font-size: 0.58rem;
			padding: 0.1rem 0.36rem;
		}

		/* A mobile */
		.gm-stage {
			padding: 0.35rem 0.4rem 0.85rem;
		}

		.gm-stagebox {
			padding-top: 2.35rem;
		}

		.gm-art {
			width: 8.1rem;
			height: 8.1rem;
		}

		.gm-window {
			padding: 0.6rem;
			border-radius: 1.25rem;
		}

		.gm-marquee {
			top: -0.85rem;
			gap: 0.36rem;
			padding: 0.1rem 0.4rem;
		}

		.gm-bulb {
			width: 0.46rem;
			height: 0.46rem;
		}

		.gm-corner {
			width: 0.78rem;
			height: 0.78rem;
		}

		.gm-apron {
			height: 3.4rem;
			margin: 0.42rem 0.1rem 0;
		}

		.gm-seat {
			width: 1.75rem;
			height: 1.2rem;
		}

		.gm-bunny {
			width: 2.6rem;
			height: 2.6rem;
		}

		.gm-bunnyp {
			left: 19%;
			bottom: 0.12rem;
		}

		.gm-lamp {
			width: 0.78rem;
			height: 0.56rem;
		}

		.gm-options {
			gap: 0.65rem;
			margin-top: 0.72rem;
			padding: 0 0.15rem;
		}

		.gm-option {
			min-height: 5rem;
			padding: 0.45rem 0.35rem 0.55rem;
			border-radius: 1.2rem 1.2rem 0.85rem 0.85rem;
			font-size: 1.32rem;
		}

		.gm-option-art {
			width: 2.45rem;
			height: 1.8rem;
		}

		/* B mobile */
		.mn-stage {
			padding: 0.35rem 0.4rem 0.85rem;
		}

		.mn-stagebox {
			padding-top: 2rem;
		}

		.mn-art {
			width: 8.1rem;
			height: 8.1rem;
		}

		.mn-window {
			padding: 0.6rem;
			border-radius: 1.25rem;
		}

		.mn-marquee {
			top: -0.85rem;
			gap: 0.36rem;
			padding: 0.1rem 0.4rem;
		}

		.mn-bulb {
			width: 0.44rem;
			height: 0.44rem;
		}

		.mn-corner {
			width: 0.78rem;
			height: 0.78rem;
		}

		.mn-moon {
			top: 2.05rem;
			right: 5.5%;
			width: 1.45rem;
			height: 1.45rem;
			box-shadow:
				0.32rem -0.17rem 0 0 #ffe38c,
				0.32rem -0.17rem 0.5rem 0.08rem rgba(255, 227, 140, 0.55);
		}

		.mn-lantern {
			top: 2.2rem;
			width: 0.86rem;
			height: 1.1rem;
		}

		.mn-lantern-1 {
			left: 4.5%;
		}

		.mn-lantern-2 {
			right: 4.5%;
		}

		.mn-orchestra {
			height: 3.25rem;
			margin: 0.4rem 0.1rem 0;
		}

		.mn-seat {
			width: 1.7rem;
			height: 1.1rem;
		}

		.mn-bunny {
			width: 2.6rem;
			height: 2.6rem;
		}

		.mn-bunnyp {
			left: 14%;
			bottom: 0.16rem;
		}

		.mn-lamp {
			width: 0.7rem;
			height: 0.76rem;
		}

		.mn-options {
			gap: 0.65rem;
			margin-top: 0.78rem;
			padding: 0 0.15rem;
		}

		.mn-option {
			min-height: 5rem;
			padding: 0.45rem 0.3rem 0.55rem 2.75rem;
			font-size: 1.3rem;
		}

		.mn-stub-art {
			left: 0.6rem;
			width: 1.55rem;
			height: 1.55rem;
		}

		.mn-stub-star {
			width: 0.9rem;
			height: 0.9rem;
		}

		.mn-perf {
			left: 2.4rem;
			top: 0.5rem;
			bottom: 0.5rem;
		}

		.mn-option::before,
		.mn-option::after {
			width: 0.8rem;
			height: 0.8rem;
		}

		.mn-option::before {
			left: -0.5rem;
		}

		.mn-option::after {
			right: -0.5rem;
		}

		/* C mobile */
		.ss-stage {
			padding: 0.35rem 0.4rem 0.75rem;
		}

		.ss-mat {
			width: 8.1rem;
			height: 8.1rem;
		}

		.ss-window {
			padding: 0.6rem;
			border-radius: 1.25rem;
		}

		.ss-sun {
			top: 0.95rem;
			left: 3.5%;
			width: 2rem;
			height: 2rem;
		}

		.ss-cloud-1 {
			top: 0.95rem;
			left: 22%;
			width: 2.8rem;
		}

		.ss-cloud-2 {
			top: 1.05rem;
			right: 18%;
			width: 2.5rem;
		}

		.ss-bird-1 {
			top: 1.35rem;
			left: 48%;
		}

		.ss-bird-2 {
			top: 1.1rem;
			left: 64%;
		}

		.ss-floor {
			height: 2.9rem;
			margin: 0.3rem 0.1rem 0;
		}

		.ss-bunny {
			width: 2.5rem;
			height: 2.5rem;
		}

		.ss-bunnyp {
			left: 9%;
			bottom: 0.12rem;
		}

		.ss-bush-1 {
			right: 9%;
			width: 1.9rem;
			height: 1.2rem;
		}

		.ss-bush-2 {
			right: 21%;
			width: 1.4rem;
			height: 0.85rem;
		}

		.ss-lamp {
			width: 0.74rem;
			height: 0.74rem;
		}

		.ss-lantern-3 {
			display: none;
		}

		.fb-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.fb-done h2 {
			font-size: 1.38rem;
		}

		.cue-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.4rem;
		}

		.proto-switcher {
			gap: 0.26rem;
			padding: 0.3rem 0.34rem;
			font-size: 0.72rem;
		}

		.proto-switcher-arrow {
			width: 2.75rem;
			height: 2.75rem;
		}

		.proto-switcher-tab {
			width: 2.75rem;
			height: 2.75rem;
			font-size: 0.78rem;
		}

		.proto-switcher-label {
			max-width: 4.6rem;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after,
		.proto-switcher,
		.proto-switcher * {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.fb-burst {
			display: none !important;
		}

		.fb-option.good,
		.fb-option.wrong,
		.fb-bunny.hop,
		.fb-option-check,
		.fb-option-chip,
		.ss-option:hover .ss-curtain,
		.ss-option:focus-visible .ss-curtain {
			transform: none !important;
		}

		.ss-option:hover .ss-curtain-l,
		.ss-option:focus-visible .ss-curtain-l {
			transform: translateX(-42%) !important;
		}

		.ss-option:hover .ss-curtain-r,
		.ss-option:focus-visible .ss-curtain-r {
			transform: translateX(42%) !important;
		}

		.mn-window.drag-ready,
		.mn-window.drag-over,
		.gm-window.glow,
		.mn-window.glow,
		.ss-window.glow {
			transform: none !important;
		}
	}
</style>
