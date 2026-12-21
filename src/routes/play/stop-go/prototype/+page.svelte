<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Stop or go redesign, round 2 (crosswalk signal iterations).
	 * Round 1 picked A Crosswalk signal. Round 2 keeps that mechanic and iterates
	 * three interaction + sticker/UI directions over the same four demo boards
	 * mirroring the level ladder (levels 1, 4, 7, 10), reusing only shared
	 * BatchSceneArt (game="stop-go" scenes), BunnyFace (face.happy), FruitArt
	 * (apple + watermelon win stickers), Confetti and LumiSun:
	 *   A Morning tap signal (cs-)      — sunny corner; tap giant Stop/Go crossing buttons.
	 *   B Neon night drag (nn-)         — rainy neon night; drag a token onto the signal pole, or tap.
	 *   C Sunset storybook signal (ss-) — golden hour paper-cut corner; tap arched kerb cards.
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
	import LumiSun from '#lib/components/LumiSun.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const DRAG_THRESHOLD = 8;
	const DROP_PAD = 18;
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const STRIPES = [0, 1, 2, 3, 4, 5];
	const CS_BUILDINGS = [1, 2, 3, 4, 5];
	const CS_BULBS = [0, 1, 2, 3, 4, 5];
	const NN_STARS = [
		{ l: 5, t: 12, s: 0.42, d: 0 },
		{ l: 12, t: 26, s: 0.3, d: 700 },
		{ l: 21, t: 8, s: 0.5, d: 1300 },
		{ l: 29, t: 21, s: 0.34, d: 300 },
		{ l: 58, t: 9, s: 0.38, d: 1000 },
		{ l: 63, t: 27, s: 0.3, d: 1600 },
		{ l: 74, t: 13, s: 0.46, d: 450 },
		{ l: 88, t: 30, s: 0.32, d: 900 }
	];
	const NN_BUILDINGS = [1, 2, 3, 4, 5];
	const NN_RAINDROPS = [
		{ l: 6, d: 0, dur: 1.05, o: 0.5 },
		{ l: 17, d: 320, dur: 1.25, o: 0.36 },
		{ l: 28, d: 140, dur: 0.95, o: 0.44 },
		{ l: 39, d: 480, dur: 1.15, o: 0.4 },
		{ l: 50, d: 80, dur: 1.3, o: 0.32 },
		{ l: 63, d: 260, dur: 1.0, o: 0.42 },
		{ l: 76, d: 560, dur: 1.2, o: 0.36 },
		{ l: 88, d: 190, dur: 1.1, o: 0.46 },
		{ l: 96, d: 420, dur: 0.98, o: 0.34 }
	];
	const NN_FIREFLIES = [1, 2, 3];
	const SS_BIRDS = [1, 2, 3];
	const SS_BUILDINGS = [1, 2, 3, 4, 5];
	const SS_BULBS = [0, 1, 2, 3, 4, 5, 6, 7];
	const SAMPLE_SCENES = STOP_GO_SCENES.map((scene) => ({
		scene,
		answer: SCENE_ANSWER[scene],
		artKey: `batch.stop-go.${scene}`
	}));

	interface TokenDrag {
		option: StopGoId;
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

	let hydrated = $state(false);
	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/stop-go', { locale }));

	onMount(() => {
		try {
			const requested = new URL(window.location.href).searchParams.get('variant');
			if (isPrototypeKey(requested)) iteration = requested;
		} catch {
			/* keep the default variant */
		}
		hydrated = true;
	});

	// ── Shared round state (all three crossing iterations use the four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<StopGoId | null>(null);
	let wrongValue = $state<StopGoId | null>(null);
	let misses = $state(0);
	let drag = $state<TokenDrag | null>(null);
	let suppressClickUntil = 0;

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.stopgo_prompt());
	const hintText = $derived(m.stopgo_hint());
	const kickerText = $derived(`Board ${board + 1} of ${TOTAL_DEMO_BOARDS} · ${current.label}`);
	const helperText = $derived(
		correct ? m.correctTap() : wrongActive ? active.helperWrong : active.helperIdle
	);
	const guideText = $derived(
		iteration === 'B' && drag?.active
			? drag.over
				? active.guideOver
				: active.guideActive
			: active.guideIdle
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
		drag = null;
		suppressClickUntil = 0;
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
		drag = null;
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

	// ── B Neon night drag: drag a token onto the signal pole (or tap it) ─────
	function dropzoneRect(): DOMRect | null {
		if (typeof document === 'undefined') return null;
		return document.querySelector('.nn-dropzone')?.getBoundingClientRect() ?? null;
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

	function onTokenPointerDown(option: StopGoId, event: PointerEvent): void {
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

	function endDrag(): void {
		drag = null;
	}

	function onPointerUp(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		const ended = drag;
		const wasActive = ended.active;
		drag = null;
		if (!wasActive) return;
		suppressClickUntil = performance.now() + 180;
		if (isOverDropzone(event.clientX, event.clientY)) answer(ended.option);
	}

	function onPointerCancel(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		if (drag.active) suppressClickUntil = performance.now() + 180;
		drag = null;
	}

	function handleOption(option: StopGoId): void {
		if (performance.now() < suppressClickUntil) return;
		answer(option);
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
	<div class="proto-done sg-done" data-mechanic={cfg.key} data-done-variant={cfg.key}>
		<Confetti />
		<div class="sg-win-art" aria-hidden="true">
			<span class="sg-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="sg-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<p class="sg-done-kicker">{cfg.label}</p>
		<h2>{m.levelComplete()}</h2>
		<p class="sg-done-sub">{m.cheer()}</p>
		<div class="sg-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn sg-play-again" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Stop or go redesign round 2 (crosswalk signal iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-hydrated={hydrated}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Stop or go — crosswalk signal iterations</h1>
		<p>
			Round 1 picked <strong>A Crosswalk signal</strong>: a sunny street corner with a signal pole,
			zebra crossing and wooden scene board, where tapping the Stop or Go crossing button lights the
			matching lamp. Round 2 keeps that picked mechanic and iterates
			<strong>three interaction + sticker/UI takes</strong> for a dramatic quality jump. Learning
			goal: <strong>{m.stopgo_desc()}</strong> Real rules reused untouched: a scene from
			<code>BatchSceneArt</code> with <code>game="stop-go"</code>, the localized prompt
			<code>stopgo_prompt</code> (<strong class="proto-prompt">“{promptText}”</strong>), hint
			<code>stopgo_hint</code> (<strong class="proto-hint">“{hintText}”</strong>) and labels
			<code>stopgo_stop</code> / <code>stopgo_go</code>
			(<strong>“{labelFor('stop')}” / “{labelFor('go')}”</strong>). <code>STOP_GO_LEVELS</code>
			widens the scene pool across {MAX_STOP_GO_LEVEL} levels, <code>SCENE_ANSWER</code> maps every
			scene to stop or go and <code>pickRounds</code> deals <code>STOP_GO_ROUNDS</code>
			({STOP_GO_ROUNDS}) rounds. All three iterations play the same four demo boards mirroring the
			level ladder (levels 1, 4, 7, 10), dealt by the real <code>pickRounds</code> with a seeded RNG
			and validated at load against <code>STOP_GO_LEVELS</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Morning tap signal</strong> — a bright sunlit corner (glowing sun, clouds, birds,
			layered pastel skyline, trees, lamp posts, zebra crossing, three-lamp signal pole and a wooden
			framed scene board with bulbs) with Bunny at the kerb; tap the giant tactile Stop or Go
			crossing buttons. <strong>B Neon night drag</strong> — a rainy neon night (crescent moon,
			twinkling stars, lit-window skyline, neon signs, lamp halos, wet road and puddles) where the
			signal pole is a generous drop zone; drag a Stop or Go token onto the pole or tap it (8 px
			drag threshold, hover lift, drop ring, cancel when dropped outside, pointer-cancelled or
			Escape). <strong>C Sunset storybook signal</strong> — a golden-hour paper-cut corner (low sun,
			silhouetted skyline, drifting clouds, birds, hills, sagging string lights, warm zebra crossing
			and a storybook scene board) with tall arched Stop or Go kerb cards that lift on hover and hop
			when chosen. Every right answer gives localized <code>correctTap</code> “{m.correctTap()}” (<code>
				.feedback.good
			</code>), 6 sparks, a Bunny hop, the matching signal lamp and a 1040 ms hold (the current
			honey pip fills 140 ms into the hold and the board advances when the hold ends; reduced motion
			fills the pip instantly); every wrong answer gives localized <code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock on both
			options (taps synchronously ignored; misses counted, no fail state). The 4th-board win card
			shows
			<code>&lt;Confetti /&gt;</code> (skipped under reduced motion), realistic apple + watermelon
			stickers via shared <code>FruitArt</code> in a dashed frame, 3 stars and localized
			<code>replay</code> “{m.replay()}”. Shared art only: <code>BatchSceneArt</code> (6 scenes),
			<code>BunnyFace</code> (<code>face.happy</code>), <code>FruitArt</code>
			(<code>fruit.apple</code>/<code>fruit.watermelon</code>), <code>Confetti</code> and
			<code>LumiSun</code> — no new art keys or messages. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Stop or go crosswalk signal iterations">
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
				<div class="sg-question">
					<div class="pips sg-pips" aria-hidden="true">
						{#each pips as on, index (index)}
							<span class="pip sg-pip" class:full={on} data-pip={index}></span>
						{/each}
					</div>
					<p class="sg-prompt">{promptText}</p>
					<p class="sg-hint">{hintText}</p>
				</div>
				<p class="sg-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Morning tap signal (cs-) ─────────────────────────── -->
				<div
					class="sg-stage cs-stage"
					class:stage-good={correct}
					class:stage-wrong={wrongActive}
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={done ? TOTAL_DEMO_BOARDS : board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="cs-scene">
							<div class="cs-sky" aria-hidden="true">
								<span class="cs-sun"></span>
								<span class="cs-cloud cs-cloud-1"></span>
								<span class="cs-cloud cs-cloud-2"></span>
								<span class="cs-cloud cs-cloud-3"></span>
								<span class="cs-bird cs-bird-1"></span>
								<span class="cs-bird cs-bird-2"></span>
								<span class="cs-hill cs-hill-1"></span>
								<span class="cs-hill cs-hill-2"></span>
								{#each CS_BUILDINGS as b (b)}
									<span class="cs-building cs-building-{b}"></span>
								{/each}
								<span class="cs-tree cs-tree-1"></span>
								<span class="cs-tree cs-tree-2"></span>
								<span class="cs-lamppost cs-lamppost-1"></span>
								<span class="cs-lamppost cs-lamppost-2"></span>
							</div>
							<div class="cs-road" aria-hidden="true">
								<span class="cs-kerb"></span>
								<span class="cs-zebra">
									{#each STRIPES as stripe (stripe)}<i></i>{/each}
								</span>
								<span class="cs-lane"></span>
							</div>
							<div class="cs-pole" aria-hidden="true">
								<span class="cs-signal">
									<span class="cs-lamp cs-lamp-red" class:on={correct && current.answer === 'stop'}
									></span>
									<span class="cs-lamp cs-lamp-amber"></span>
									<span class="cs-lamp cs-lamp-green" class:on={correct && current.answer === 'go'}
									></span>
								</span>
								<span class="cs-pole-base"></span>
							</div>
							<div class="cs-board">
								<span class="cs-board-pin" aria-hidden="true"></span>
								<span class="cs-board-bulbs" aria-hidden="true">
									{#each CS_BULBS as bulb (bulb)}<i class="cs-bulb"></i>{/each}
								</span>
								<div class="cs-screen">
									<BatchSceneArt game="stop-go" scene={current.scene} />
								</div>
							</div>
							<span class="cs-bunny-shadow" aria-hidden="true"></span>
							<div class="cs-bunny sg-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<span class="cs-butterfly cs-butterfly-1" aria-hidden="true"></span>
							<span class="cs-butterfly cs-butterfly-2" aria-hidden="true"></span>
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
									<span class="cs-button-shine" aria-hidden="true"></span>
									{#if isGood}{@render sparks('cs-burst')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
				{#if !done}
					<p class="sg-guide" data-guide="idle">
						<span class="sg-guide-dot"></span>{guideText}
					</p>
				{/if}
			{:else if iteration === 'B'}
				<!-- ── B — Neon night drag (nn-) ────────────────────────────── -->
				<div
					class="sg-stage nn-stage"
					class:stage-good={correct}
					class:stage-wrong={wrongActive}
					class:dragging={!!drag?.active}
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={done ? TOTAL_DEMO_BOARDS : board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-dragging={drag?.active ? drag.option : ''}
					data-drag-over={drag?.active && drag.over ? 'true' : 'false'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="nn-scene">
							<div class="nn-sky" aria-hidden="true">
								<span class="nn-moon"></span>
								{#each NN_STARS as star, index (index)}
									<i
										class="nn-star"
										style={`left:${star.l}%; top:${star.t}%; --sz:${star.s}rem; --d:${star.d}ms;`}
									></i>
								{/each}
								<span class="nn-cloud nn-cloud-1"></span>
								<span class="nn-cloud nn-cloud-2"></span>
								{#each NN_BUILDINGS as b (b)}
									<span class="nn-building nn-building-{b}"></span>
								{/each}
								<span class="nn-neon nn-neon-1"></span>
								<span class="nn-neon nn-neon-2"></span>
								<span class="nn-neon nn-neon-3"></span>
								<span class="nn-lamppost nn-lamppost-1"></span>
								<span class="nn-lamppost nn-lamppost-2"></span>
							</div>
							<div class="nn-rain" aria-hidden="true">
								{#each NN_RAINDROPS as drop, index (index)}
									<i
										class="nn-drop"
										style={`left:${drop.l}%; --d:${drop.d}ms; --dur:${drop.dur}s; --o:${drop.o};`}
									></i>
								{/each}
							</div>
							<div class="nn-road" aria-hidden="true">
								<span class="nn-kerb"></span>
								<span class="nn-wet"></span>
								<span class="nn-zebra">
									{#each STRIPES as stripe (stripe)}<i></i>{/each}
								</span>
								<span class="nn-puddle nn-puddle-1"></span>
								<span class="nn-puddle nn-puddle-2"></span>
							</div>
							<div
								class="nn-dropzone"
								class:drag-ready={!!drag?.active}
								class:drag-over={!!drag?.active && drag.over}
								data-dropzone="B"
								aria-hidden="true"
							>
								<span class="nn-drop-ring"></span>
								<span class="nn-drop-halo"></span>
								<span class="nn-pole">
									<span class="nn-signal">
										<span
											class="nn-lamp nn-lamp-red"
											class:on={correct && current.answer === 'stop'}
										></span>
										<span class="nn-lamp nn-lamp-amber"></span>
										<span
											class="nn-lamp nn-lamp-green"
											class:on={correct && current.answer === 'go'}
										></span>
									</span>
									<span class="nn-pole-base"></span>
								</span>
							</div>
							<div class="nn-board">
								<span class="nn-board-tube" aria-hidden="true"></span>
								<div class="nn-screen">
									<BatchSceneArt game="stop-go" scene={current.scene} />
								</div>
							</div>
							<span class="nn-bunny-shadow" aria-hidden="true"></span>
							<div class="nn-bunny sg-bunny" class:hop={correct} aria-hidden="true">
								<span class="nn-umbrella"></span>
								<BunnyFace emotion="happy" i={board} />
							</div>
							{#each NN_FIREFLIES as fly (fly)}
								<i class="nn-firefly nn-firefly-{fly}" aria-hidden="true"></i>
							{/each}
						</div>
						<div class="sg-options nn-options" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const isGood = correct && option === current.answer}
								{@const isWrong = wrongActive && option === wrongValue}
								<button
									type="button"
									class="sg-option nn-token nn-token-{option}"
									class:good={isGood}
									class:wrong={isWrong}
									class:drag-source={!!drag?.active && drag.option === option}
									data-option={option}
									data-index={index}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onpointerdown={(event) => onTokenPointerDown(option, event)}
									onclick={() => handleOption(option)}
								>
									<span class="nn-token-art" aria-hidden="true">
										<i class="nn-token-glyph"></i>
									</span>
									<span class="nn-token-word sg-option-word">{labelFor(option)}</span>
									<span class="nn-token-grip" aria-hidden="true"><i></i><i></i><i></i></span>
									{#if isGood}{@render sparks('nn-burst')}{/if}
								</button>
							{/each}
						</div>
						{#if drag?.active}
							<div
								class="nn-drag-ghost nn-ghost-{drag.option}"
								data-ghost-option={drag.option}
								aria-hidden="true"
								style={`left:${drag.x}px; top:${drag.y}px; width:${drag.width}px; height:${drag.height}px;`}
							>
								<span class="nn-token-art"><i class="nn-token-glyph"></i></span>
								<span class="nn-ghost-word">{labelFor(drag.option)}</span>
							</div>
						{/if}
					{/if}
				</div>
				{#if !done}
					<p
						class="sg-guide nn-guide"
						data-guide={drag?.active ? (drag.over ? 'over' : 'drag') : 'idle'}
					>
						<span class="sg-guide-dot"></span>{guideText}
					</p>
				{/if}
			{:else}
				<!-- ── C — Sunset storybook signal (ss-) ────────────────────── -->
				<div
					class="sg-stage ss-stage"
					class:stage-good={correct}
					class:stage-wrong={wrongActive}
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={done ? TOTAL_DEMO_BOARDS : board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ss-scene">
							<div class="ss-sky" aria-hidden="true">
								<span class="ss-sun"></span>
								<span class="ss-cloud ss-cloud-1"></span>
								<span class="ss-cloud ss-cloud-2"></span>
								<span class="ss-cloud ss-cloud-3"></span>
								{#each SS_BIRDS as b (b)}
									<span class="ss-bird ss-bird-{b}"></span>
								{/each}
								<span class="ss-hill ss-hill-1"></span>
								<span class="ss-hill ss-hill-2"></span>
								{#each SS_BUILDINGS as b (b)}
									<span class="ss-building ss-building-{b}"></span>
								{/each}
								<span class="ss-tree ss-tree-1"></span>
								<span class="ss-tree ss-tree-2"></span>
							</div>
							<div class="ss-lights" aria-hidden="true">
								<span class="ss-wire"></span>
								{#each SS_BULBS as bulb, index (index)}
									<i
										class="ss-bulb"
										style={`--d:${index * 190}ms; --y:${[0, 3, 6, 8, 8, 6, 3, 0][index]}px;`}
									></i>
								{/each}
							</div>
							<div class="ss-road" aria-hidden="true">
								<span class="ss-kerb"></span>
								<span class="ss-glow-line"></span>
								<span class="ss-zebra">
									{#each STRIPES as stripe (stripe)}<i></i>{/each}
								</span>
							</div>
							<div class="ss-mast" aria-hidden="true">
								<span class="ss-signal">
									<span class="ss-lamp ss-lamp-red" class:on={correct && current.answer === 'stop'}
									></span>
									<span class="ss-lamp ss-lamp-amber"></span>
									<span class="ss-lamp ss-lamp-green" class:on={correct && current.answer === 'go'}
									></span>
								</span>
								<span class="ss-mast-base"></span>
							</div>
							<div class="ss-board">
								<span class="ss-board-awning" aria-hidden="true"></span>
								<span class="ss-board-tag" aria-hidden="true"><LumiSun size="1.15rem" /></span>
								<div class="ss-screen">
									<BatchSceneArt game="stop-go" scene={current.scene} />
								</div>
							</div>
							<span class="ss-bunny-shadow" aria-hidden="true"></span>
							<div class="ss-bunny sg-bunny" class:hop={correct} aria-hidden="true">
								<span class="ss-scarf"></span>
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
						<div class="sg-options ss-cards" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const isGood = correct && option === current.answer}
								{@const isWrong = wrongActive && option === wrongValue}
								<button
									type="button"
									class="sg-option ss-card ss-card-{option}"
									class:good={isGood}
									class:wrong={isWrong}
									data-option={option}
									data-index={index}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="ss-card-arch" aria-hidden="true">
										<i class="ss-card-shine"></i>
										<i class="ss-card-icon"></i>
									</span>
									<span class="ss-card-word sg-option-word">{labelFor(option)}</span>
									<span class="ss-card-foot" aria-hidden="true"></span>
									{#if isGood}{@render sparks('ss-burst')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
				{#if !done}
					<p class="sg-guide" data-guide="idle">
						<span class="sg-guide-dot"></span>{guideText}
					</p>
				{/if}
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
				<code>fruit.watermelon</code> win card stickers, <code>Confetti</code> and
				<code>LumiSun</code> — no new art keys or messages in this iteration round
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
		padding-bottom: 4rem;
	}

	.proto-banner {
		position: relative;
		margin: 1rem 0 0.85rem;
		padding: 1.1rem 1.35rem 1.15rem;
		border-radius: 1.3rem;
		border: 1px solid #efdcc0;
		background:
			radial-gradient(circle at 92% 8%, rgba(245, 166, 35, 0.16), transparent 34%),
			radial-gradient(circle at 4% 92%, rgba(90, 169, 230, 0.12), transparent 30%),
			linear-gradient(135deg, #fff8ea, #fffdf7 55%, #fff1f3);
		box-shadow: 0 0.45rem 1.1rem rgba(150, 110, 60, 0.1);
		overflow: hidden;
	}

	.proto-badge {
		display: inline-block;
		padding: 0.22rem 0.65rem;
		border-radius: 999px;
		background: #ffe6c2;
		color: #8f5a1e;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.proto-banner h1 {
		margin: 0.42rem 0 0.35rem;
		font-size: 1.7rem;
		letter-spacing: -0.01em;
	}

	.proto-banner p {
		margin: 0;
		color: var(--ink-soft);
		line-height: 1.55;
		font-size: 0.92rem;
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
		gap: 0.62rem;
		min-height: 3.5rem;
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
			border-color 150ms ease,
			background 150ms ease,
			transform 150ms ease,
			box-shadow 150ms ease;
	}

	.proto-tab:hover {
		transform: translateY(-2px);
		box-shadow: 0 0.35rem 0.8rem rgba(150, 110, 60, 0.14);
	}

	.proto-tab.active {
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow: 0 0.3rem 0.8rem rgba(245, 166, 35, 0.24);
	}

	.proto-tab-key {
		flex: none;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-weight: 800;
		box-shadow: 0 0.14rem 0 #c4841a;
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
		margin-top: 0.16rem;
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
		overflow: visible;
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
		font-size: 1.8rem;
		line-height: 1.15;
	}

	.proto-sub {
		margin: 0 auto 0.5rem;
		max-width: 35rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.86rem;
		line-height: 1.42;
	}

	.sg-question {
		margin: 0.5rem auto 0;
		max-width: 36rem;
		padding: 0.5rem 0.9rem 0.58rem;
		border-radius: 1.2rem;
		border: 2px solid #f3e2c4;
		background: linear-gradient(180deg, #fff9ee, #fff3dd);
		box-shadow: inset 0 1px 0 #ffffff;
		text-align: center;
	}

	.sg-pips {
		display: flex;
		justify-content: center;
		gap: 0.36rem;
		margin: 0 0 0.15rem;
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
		margin: 0.1rem 0 0;
		text-align: center;
		font-size: 1.62rem;
		font-weight: 900;
		color: var(--ink);
		line-height: 1.2;
	}

	.sg-hint {
		margin: 0.18rem 0 0;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
		line-height: 1.3;
	}

	.sg-helper {
		margin: 0.42rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.88rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.3rem 0.65rem;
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
		margin-top: 0.6rem;
		border-radius: 1.5rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
		box-shadow: 0 0.45rem 1rem rgba(110, 70, 30, 0.14);
	}

	.sg-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.4rem;
	}

	.sg-options [data-option] {
		-webkit-tap-highlight-color: transparent;
	}

	.sg-option {
		position: relative;
		font: inherit;
		cursor: pointer;
		transition:
			transform 170ms ease,
			box-shadow 170ms ease,
			filter 170ms ease,
			border-color 170ms ease;
	}

	.sg-option:disabled {
		cursor: default;
	}

	.sg-option.good {
		z-index: 5;
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.5rem rgba(245, 166, 35, 0.32),
			0 0.55rem 0.95rem rgba(60, 35, 15, 0.3);
		animation: sg-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sg-option.wrong {
		z-index: 5;
		box-shadow:
			0 0 0 0.26rem #e4574f,
			0 0 0 0.46rem rgba(228, 87, 79, 0.28),
			0 0.45rem 0.7rem rgba(60, 30, 20, 0.28);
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
		z-index: 8;
		pointer-events: none;
	}

	.sg-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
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

	.sg-guide {
		margin: 0.45rem auto 0;
		max-width: 34rem;
		text-align: center;
		font-size: 0.8rem;
		font-weight: 700;
		line-height: 1.35;
		color: var(--ink-soft);
		transition: color 160ms ease;
	}

	.sg-guide-dot {
		display: inline-block;
		width: 0.46rem;
		height: 0.46rem;
		margin-right: 0.36rem;
		border-radius: 50%;
		background: #f5a623;
		vertical-align: 0.08em;
	}

	.sg-guide[data-guide='drag'] {
		color: #a86b14;
	}

	.sg-guide[data-guide='over'] {
		color: #2f7a3a;
	}

	.sg-guide[data-guide='over'] .sg-guide-dot {
		background: #5da85f;
	}

	.sg-feedback {
		min-height: 2.3rem;
		margin: 0.3rem 0 0.1rem;
		font-size: 1.55rem;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.sg-bunny {
		position: absolute;
		z-index: 5;
	}

	.sg-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sg-bunny.hop {
		animation: sg-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes sg-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.85rem) rotate(-4deg);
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
	.nn-screen :global(.batch-scene-art),
	.ss-screen :global(.batch-scene-art),
	.cue-scene :global(.batch-scene-art) {
		display: block;
		margin: 0;
		width: 100%;
		height: 100%;
	}

	.cs-screen,
	.nn-screen,
	.ss-screen {
		display: grid;
		place-items: center;
	}

	/* ── Shared ambient keyframes ──────────────────────────────────────────── */
	@keyframes sg-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.06);
		}
	}

	@keyframes sg-cloud-drift {
		from {
			transform: translateX(-0.7rem);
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
			transform: translate(0.45rem, -0.34rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.24rem, -0.58rem) rotate(-3deg);
		}
	}

	@keyframes sg-bird-glide {
		0%,
		100% {
			transform: translate(0, 0) scaleY(1);
		}
		50% {
			transform: translate(0.7rem, -0.28rem) scaleY(0.82);
		}
	}

	@keyframes sg-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.82);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	@keyframes sg-neon-flicker {
		0%,
		100% {
			opacity: 0.95;
		}
		46% {
			opacity: 0.95;
		}
		50% {
			opacity: 0.55;
		}
		54% {
			opacity: 0.95;
		}
		78% {
			opacity: 0.72;
		}
	}

	@keyframes sg-rain-fall {
		0% {
			transform: translateY(-1rem) rotate(12deg);
			opacity: 0;
		}
		15% {
			opacity: var(--o, 0.4);
		}
		100% {
			transform: translateY(15rem) rotate(12deg);
			opacity: 0;
		}
	}

	@keyframes sg-firefly-float {
		0%,
		100% {
			transform: translate(0, 0);
			opacity: 0.5;
		}
		50% {
			transform: translate(0.5rem, -0.65rem);
			opacity: 1;
		}
	}

	@keyframes sg-bulb-glow {
		0%,
		100% {
			opacity: 0.62;
			box-shadow: 0 0 0.3rem 0.06rem rgba(255, 214, 130, 0.55);
		}
		50% {
			opacity: 1;
			box-shadow: 0 0 0.7rem 0.16rem rgba(255, 214, 130, 0.9);
		}
	}

	@keyframes sg-drop-ring {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.7;
		}
		50% {
			transform: scale(1.035);
			opacity: 1;
		}
	}

	@keyframes sg-drag-float {
		0%,
		100% {
			filter: brightness(1.04);
		}
		50% {
			filter: brightness(1.16);
		}
	}

	/* ── A — Morning tap signal (cs-) ──────────────────────────────────────── */
	.cs-stage {
		background: linear-gradient(180deg, #8ed0fa 0%, #b9e3ff 30%, #dff2ff 55%, #cbe9ff 100%);
	}

	.cs-scene {
		position: relative;
		height: 14.2rem;
		overflow: hidden;
		background:
			radial-gradient(circle at 32% 16%, rgba(255, 240, 170, 0.55), transparent 32%),
			linear-gradient(180deg, #86ccfa 0%, #b5e1ff 34%, #e2f4ff 64%, #d3edff 100%);
	}

	.cs-sky {
		position: absolute;
		inset: 0;
	}

	.cs-sun {
		position: absolute;
		top: 1.05rem;
		left: 29%;
		width: 3.7rem;
		height: 3.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c4, #ffd54f 58%, #f5a623);
		box-shadow:
			0 0 0 0.55rem rgba(255, 226, 130, 0.28),
			0 0 2rem 0.6rem rgba(255, 208, 90, 0.55);
		animation: sg-sun-pulse 3.8s ease-in-out infinite;
	}

	.cs-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		box-shadow:
			1.3rem 0.36rem 0 -0.2rem #ffffff,
			-1.05rem 0.34rem 0 -0.28rem #ffffff,
			0.4rem -0.4rem 0 -0.18rem #ffffff;
		animation: sg-cloud-drift 11s ease-in-out infinite alternate;
	}

	.cs-cloud-1 {
		top: 1.15rem;
		left: 8%;
	}

	.cs-cloud-2 {
		top: 2.5rem;
		left: 44%;
		width: 3.2rem;
		height: 0.86rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.cs-cloud-3 {
		top: 0.55rem;
		left: 62%;
		width: 2.6rem;
		height: 0.72rem;
		opacity: 0.82;
		animation-duration: 16s;
	}

	.cs-bird {
		position: absolute;
		width: 0.8rem;
		height: 0.42rem;
		border-top: 2px solid #5a7d9e;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		opacity: 0.75;
		animation: sg-bird-glide 4.6s ease-in-out infinite;
	}

	.cs-bird::after {
		content: '';
		position: absolute;
		left: 0.64rem;
		top: -2px;
		width: 0.8rem;
		height: 0.42rem;
		border-top: 2px solid #5a7d9e;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.cs-bird-1 {
		top: 2.1rem;
		left: 22%;
	}

	.cs-bird-2 {
		top: 3.3rem;
		left: 69%;
		transform: scale(0.82);
		animation-delay: -1.8s;
	}

	.cs-hill {
		position: absolute;
		bottom: 4rem;
		height: 4rem;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.cs-hill-1 {
		left: -6%;
		width: 46%;
		background: #b4dd8c;
	}

	.cs-hill-2 {
		right: -8%;
		width: 50%;
		height: 3.3rem;
		background: #9fd175;
	}

	.cs-building {
		position: absolute;
		bottom: 4.05rem;
		border-radius: 0.32rem 0.32rem 0 0;
		background-color: #c9b8e6;
		background-image: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.62) 0 0.4rem,
			transparent 0.4rem 0.88rem
		);
		background-size: 100% 0.46rem;
		background-position: 0.26rem 0.42rem;
		background-repeat: repeat-y;
		box-shadow:
			inset 0.16rem 0 0 rgba(255, 255, 255, 0.28),
			0 0.16rem 0 rgba(60, 50, 90, 0.16);
		opacity: 0.96;
	}

	.cs-building::before {
		content: '';
		position: absolute;
		left: 22%;
		right: 22%;
		top: -0.34rem;
		height: 0.34rem;
		border-radius: 0.16rem 0.16rem 0 0;
		background: inherit;
		background-color: rgba(60, 50, 90, 0.18);
	}

	.cs-building-1 {
		left: 12%;
		width: 3.1rem;
		height: 4.2rem;
		background-color: #c7b4e8;
	}

	.cs-building-2 {
		left: 25%;
		width: 3.6rem;
		height: 3.1rem;
		background-color: #f6c7a0;
	}

	.cs-building-3 {
		left: 38%;
		width: 3.2rem;
		height: 4.8rem;
		background-color: #b6d8f4;
	}

	.cs-building-4 {
		left: 51%;
		width: 3.9rem;
		height: 3.5rem;
		background-color: #f3b3c2;
	}

	.cs-building-5 {
		left: 65%;
		width: 3.2rem;
		height: 4.5rem;
		background-color: #f4d79e;
	}

	.cs-tree {
		position: absolute;
		bottom: 4.05rem;
		width: 0.34rem;
		height: 1.7rem;
		border-radius: 0.16rem;
		background: #9a6a3f;
	}

	.cs-tree::before,
	.cs-tree::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #66b86a;
	}

	.cs-tree::before {
		left: -0.82rem;
		top: -0.95rem;
		width: 2rem;
		height: 1.9rem;
		box-shadow: inset -0.22rem -0.2rem 0 rgba(40, 100, 50, 0.16);
	}

	.cs-tree::after {
		left: -0.32rem;
		top: -1.55rem;
		width: 1.3rem;
		height: 1.25rem;
		background: #79c97a;
	}

	.cs-tree-1 {
		left: 9%;
	}

	.cs-tree-2 {
		left: 61%;
		transform: scale(0.86);
	}

	.cs-lamppost {
		position: absolute;
		bottom: 4.05rem;
		width: 0.24rem;
		height: 5.4rem;
		border-radius: 0.12rem;
		background: linear-gradient(90deg, #6a7480, #414a55);
	}

	.cs-lamppost::before {
		content: '';
		position: absolute;
		left: -0.3rem;
		top: -0.36rem;
		width: 0.84rem;
		height: 0.48rem;
		border-radius: 0.42rem 0.42rem 0.12rem 0.12rem;
		background: #38414c;
	}

	.cs-lamppost::after {
		content: '';
		position: absolute;
		left: -0.22rem;
		top: 0.16rem;
		width: 0.68rem;
		height: 0.68rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 241, 190, 0.9), rgba(255, 241, 190, 0));
	}

	.cs-lamppost-1 {
		left: 36%;
	}

	.cs-lamppost-2 {
		left: 71%;
		transform: scale(0.9);
	}

	.cs-road {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 4.3rem;
		z-index: 2;
		background: linear-gradient(180deg, #7c838c 0%, #646a73 45%, #50565e 100%);
		box-shadow:
			inset 0 0.22rem 0 #f3ead8,
			inset 0 0.36rem 0.5rem rgba(40, 45, 55, 0.25);
		pointer-events: none;
	}

	.cs-kerb {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.42rem;
		height: 0.36rem;
		background: repeating-linear-gradient(90deg, #efe4d0 0 2.6rem, #dccdb4 2.6rem 5.2rem);
		opacity: 0.85;
	}

	.cs-zebra {
		position: absolute;
		left: 16%;
		right: 8%;
		bottom: 0.55rem;
		height: 2.75rem;
		display: flex;
		gap: 0.7rem;
		transform: perspective(20rem) rotateX(18deg);
	}

	.cs-zebra i {
		flex: 1;
		border-radius: 0.18rem;
		background: linear-gradient(180deg, rgba(255, 253, 247, 0.97), rgba(244, 238, 226, 0.9));
		transform: skewX(-16deg);
		box-shadow: 0 0.1rem 0 rgba(30, 35, 45, 0.2);
	}

	.cs-lane {
		position: absolute;
		left: 0;
		right: 0;
		top: 1.05rem;
		height: 0.14rem;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 236, 180, 0.85) 0 1.1rem,
			transparent 1.1rem 2.1rem
		);
		opacity: 0.65;
	}

	.cs-pole {
		position: absolute;
		left: 1.15rem;
		bottom: 3.55rem;
		width: 0.62rem;
		height: 10rem;
		z-index: 4;
		border-radius: 0.32rem;
		background: linear-gradient(90deg, #a3acb6 0%, #727c87 55%, #59626d 100%);
		box-shadow: 0.16rem 0.2rem 0.45rem rgba(40, 50, 60, 0.28);
	}

	.cs-pole-base {
		position: absolute;
		left: 50%;
		bottom: -0.16rem;
		width: 1.5rem;
		height: 0.46rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.12rem 0.12rem;
		background: linear-gradient(180deg, #4a525d, #343b45);
	}

	.cs-signal {
		position: absolute;
		left: 50%;
		top: 0.1rem;
		transform: translateX(-50%);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.26rem;
		width: 2.85rem;
		padding: 0.38rem 0.3rem 0.42rem;
		border-radius: 0.95rem;
		border: 2px solid #23272e;
		background: linear-gradient(180deg, #4d545f, #2c3138);
		box-shadow:
			0 0.28rem 0.55rem rgba(25, 30, 40, 0.35),
			inset 0 1px 0 rgba(255, 255, 255, 0.18);
	}

	.cs-signal::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 1.5rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0 0;
		background: #23272e;
	}

	.cs-lamp {
		position: relative;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		border: 2px solid rgba(15, 18, 24, 0.5);
		transition:
			background-color 180ms ease,
			box-shadow 180ms ease,
			transform 180ms ease;
	}

	.cs-lamp::before {
		content: '';
		position: absolute;
		left: -0.3rem;
		right: -0.3rem;
		top: -0.42rem;
		height: 0.5rem;
		border-radius: 0.5rem 0.5rem 0.08rem 0.08rem;
		background: #1d2127;
		opacity: 0.88;
	}

	.cs-lamp::after {
		content: '';
		position: absolute;
		left: 18%;
		top: 14%;
		width: 32%;
		height: 26%;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.32);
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
			0 0 0 0.18rem rgba(255, 255, 255, 0.4),
			0 0 1rem 0.28rem rgba(228, 87, 79, 0.85);
		transform: scale(1.08);
	}

	.cs-lamp-green.on {
		background: #5da85f;
		box-shadow:
			0 0 0 0.18rem rgba(255, 255, 255, 0.4),
			0 0 1rem 0.28rem rgba(93, 168, 95, 0.85);
		transform: scale(1.08);
	}

	.cs-board {
		position: absolute;
		right: 1rem;
		top: 0.95rem;
		width: 13.4rem;
		z-index: 5;
		padding: 0.52rem 0.52rem 0.6rem;
		border-radius: 1.15rem;
		border: 2px solid #b97c3e;
		background:
			repeating-linear-gradient(
				96deg,
				rgba(255, 240, 208, 0.16) 0 0.5rem,
				rgba(120, 72, 26, 0.12) 0.5rem 1rem
			),
			linear-gradient(180deg, #e9bc80, #cf9554 55%, #bb8042);
		box-shadow:
			0 0.38rem 0 #8f5b28,
			0 0.75rem 1.1rem rgba(70, 40, 15, 0.28),
			inset 0 1px 0 rgba(255, 244, 220, 0.65);
	}

	.cs-board::before,
	.cs-board::after {
		content: '';
		position: absolute;
		top: 0.32rem;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff0c4, #b97c3e);
		box-shadow: 0 0.02rem 0 rgba(80, 45, 15, 0.5);
	}

	.cs-board::before {
		left: 0.32rem;
	}

	.cs-board::after {
		right: 0.32rem;
	}

	.cs-board-pin {
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 0.92rem;
		height: 0.92rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffe7a6, #f5a623 65%, #c9841a);
		border: 2px solid #8f5b28;
		box-shadow: 0 0.12rem 0.2rem rgba(70, 40, 15, 0.35);
		z-index: 2;
	}

	.cs-board-bulbs {
		position: absolute;
		left: 0.85rem;
		right: 0.85rem;
		top: -0.3rem;
		display: flex;
		justify-content: space-between;
		pointer-events: none;
	}

	.cs-bulb {
		width: 0.4rem;
		height: 0.52rem;
		border-radius: 0.24rem 0.24rem 0.16rem 0.16rem;
		background: #fff2b8;
		box-shadow: 0 0 0.45rem 0.12rem rgba(255, 226, 130, 0.85);
	}

	.cs-screen {
		height: 9.6rem;
		padding: 0.14rem;
		border-radius: 0.78rem;
		border: 2px solid #9a6530;
		background: #fffdf7;
		overflow: hidden;
		box-shadow:
			inset 0 0 0 0.16rem rgba(255, 240, 214, 0.7),
			inset 0 0.2rem 0.5rem rgba(90, 55, 20, 0.16);
	}

	.cs-bunny-shadow {
		position: absolute;
		left: 3.3rem;
		bottom: 2.55rem;
		width: 4.2rem;
		height: 0.62rem;
		z-index: 3;
		border-radius: 50%;
		background: rgba(50, 40, 35, 0.22);
		filter: blur(2px);
		pointer-events: none;
	}

	.cs-bunny {
		left: 3.15rem;
		bottom: 2.75rem;
		width: 4.5rem;
		height: 4.5rem;
		z-index: 5;
		filter: drop-shadow(0 0.18rem 0.22rem rgba(50, 35, 25, 0.22));
	}

	.cs-butterfly {
		position: absolute;
		z-index: 6;
		width: 0.95rem;
		height: 0.7rem;
		animation: sg-butterfly-flutter 3s ease-in-out infinite;
		pointer-events: none;
	}

	.cs-butterfly::before,
	.cs-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.cs-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.cs-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.cs-butterfly-1 {
		top: 2.2rem;
		left: 33%;
	}

	.cs-butterfly-2 {
		top: 3.3rem;
		left: 62%;
		transform: scale(0.82);
		animation-delay: -1.1s;
		animation-duration: 3.5s;
	}

	.cs-options {
		position: relative;
		z-index: 6;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.9rem;
		padding: 0.85rem 1rem 0.95rem;
		border-top: 2px solid #f6eedf;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.28) 0 0.12rem,
				transparent 0.12rem 3.4rem
			),
			linear-gradient(180deg, #eadfca 0%, #d8c8ab 100%);
		box-shadow: inset 0 0.2rem 0.5rem rgba(255, 255, 255, 0.45);
	}

	.cs-button {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.62rem;
		min-height: 5rem;
		padding: 0.45rem 0.9rem 0.55rem;
		border-radius: 1.25rem;
		border: 3px solid #fff7ec;
		color: #ffffff;
		font-weight: 900;
		font-size: 1.55rem;
		letter-spacing: 0.01em;
		line-height: 1;
		text-shadow: 0 1px 0 rgba(0, 0, 0, 0.22);
		overflow: visible;
	}

	.cs-button:hover:not(:disabled) {
		transform: translateY(-3px);
		filter: brightness(1.05);
	}

	.cs-button:active:not(:disabled) {
		transform: translateY(3px);
		filter: brightness(0.98);
	}

	.cs-stop {
		background: linear-gradient(180deg, #f67e74 0%, #df5148 55%, #c73b34 100%);
		box-shadow:
			0 0.42rem 0 #8f2925,
			0 0.82rem 1rem rgba(70, 35, 25, 0.3),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.38);
	}

	.cs-stop:active:not(:disabled) {
		box-shadow:
			0 0.18rem 0 #8f2925,
			0 0.36rem 0.5rem rgba(70, 35, 25, 0.26),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.32);
	}

	.cs-go {
		background: linear-gradient(180deg, #81d283 0%, #58a65c 55%, #438a4b 100%);
		box-shadow:
			0 0.42rem 0 #286031,
			0 0.82rem 1rem rgba(25, 55, 30, 0.3),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.38);
	}

	.cs-go:active:not(:disabled) {
		box-shadow:
			0 0.18rem 0 #286031,
			0 0.36rem 0.5rem rgba(25, 55, 30, 0.26),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.32);
	}

	.cs-stop.good,
	.cs-go.good {
		border-color: #ffd76a;
	}

	.cs-button-icon {
		position: relative;
		flex: none;
		display: grid;
		place-items: center;
		width: 2.45rem;
		height: 2.45rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.22);
		border: 2px solid rgba(255, 255, 255, 0.62);
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.3);
	}

	.cs-button-icon::before {
		content: '';
		width: 1.16rem;
		height: 1.16rem;
		background: #fffdf7;
		filter: drop-shadow(0 1px 0 rgba(0, 0, 0, 0.18));
	}

	.cs-stop .cs-button-icon::before {
		clip-path: polygon(30% 0, 70% 0, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0 70%, 0 30%);
	}

	.cs-go .cs-button-icon::before {
		clip-path: polygon(0 40%, 55% 40%, 55% 0, 100% 50%, 55% 100%, 55% 60%, 0 60%);
	}

	.cs-button-shine {
		position: absolute;
		left: 0.8rem;
		right: 0.8rem;
		top: 0.3rem;
		height: 0.32rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.34);
		pointer-events: none;
	}

	/* ── B — Neon night drag (nn-) ─────────────────────────────────────────── */
	.nn-stage {
		background: linear-gradient(180deg, #0d1030 0%, #1c1852 42%, #2f2164 70%, #191436 100%);
	}

	.nn-scene {
		position: relative;
		height: 14.2rem;
		overflow: hidden;
		background:
			radial-gradient(circle at 76% 14%, rgba(255, 224, 150, 0.16), transparent 26%),
			radial-gradient(circle at 12% 30%, rgba(255, 85, 162, 0.16), transparent 32%),
			linear-gradient(180deg, #0c0f30 0%, #1b1750 40%, #332368 66%, #221a48 100%);
	}

	.nn-sky {
		position: absolute;
		inset: 0;
	}

	.nn-moon {
		position: absolute;
		top: 1.05rem;
		left: 30%;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 50%;
		background: #ffe9a8;
		box-shadow:
			inset -0.72rem -0.3rem 0 0 #1a164c,
			0 0 1.5rem rgba(255, 233, 168, 0.45);
	}

	.nn-star {
		position: absolute;
		width: var(--sz, 0.4rem);
		height: var(--sz, 0.4rem);
		border-radius: 50%;
		background: #fff7d6;
		box-shadow: 0 0 0.45rem 0.08rem rgba(255, 240, 180, 0.65);
		animation: sg-twinkle 2.8s ease-in-out infinite;
		animation-delay: var(--d, 0ms);
	}

	.nn-cloud {
		position: absolute;
		height: 0.8rem;
		border-radius: 999px;
		background: rgba(120, 114, 196, 0.36);
		filter: blur(1px);
		animation: sg-cloud-drift 15s ease-in-out infinite alternate;
	}

	.nn-cloud-1 {
		top: 3.2rem;
		left: 6%;
		width: 4rem;
	}

	.nn-cloud-2 {
		top: 4.1rem;
		left: 48%;
		width: 3.2rem;
		animation-direction: alternate-reverse;
		animation-duration: 18s;
	}

	.nn-building {
		position: absolute;
		bottom: 4.05rem;
		border-radius: 0.28rem 0.28rem 0 0;
		background-color: #171541;
		background-image:
			repeating-linear-gradient(
				90deg,
				transparent 0 0.34rem,
				rgba(255, 212, 112, 0.86) 0.34rem 0.66rem,
				transparent 0.66rem 1.02rem
			),
			repeating-linear-gradient(180deg, #171541 0 0.42rem, transparent 0.42rem 0.92rem);
		box-shadow:
			0 0 0.6rem rgba(80, 70, 180, 0.25),
			inset 0.12rem 0 0 rgba(125, 227, 255, 0.16);
	}

	.nn-building-1 {
		left: 10%;
		width: 3.3rem;
		height: 5.2rem;
		background-color: #171541;
	}

	.nn-building-2 {
		left: 24%;
		width: 4rem;
		height: 3.9rem;
		background-color: #1c194c;
		background-image:
			repeating-linear-gradient(
				90deg,
				transparent 0 0.34rem,
				rgba(125, 227, 255, 0.82) 0.34rem 0.66rem,
				transparent 0.66rem 1.02rem
			),
			repeating-linear-gradient(180deg, #1c194c 0 0.42rem, transparent 0.42rem 0.92rem);
	}

	.nn-building-3 {
		left: 39%;
		width: 3.4rem;
		height: 6rem;
		background-color: #15133b;
	}

	.nn-building-4 {
		left: 53%;
		width: 4.1rem;
		height: 4.4rem;
		background-color: #1a1747;
		background-image:
			repeating-linear-gradient(
				90deg,
				transparent 0 0.34rem,
				rgba(255, 125, 180, 0.8) 0.34rem 0.66rem,
				transparent 0.66rem 1.02rem
			),
			repeating-linear-gradient(180deg, #1a1747 0 0.42rem, transparent 0.42rem 0.92rem);
	}

	.nn-building-5 {
		left: 67%;
		width: 3.4rem;
		height: 5.1rem;
		background-color: #161440;
	}

	.nn-neon {
		position: absolute;
		z-index: 2;
		height: 0.44rem;
		border-radius: 999px;
		animation: sg-neon-flicker 3.2s linear infinite;
	}

	.nn-neon::before {
		content: '';
		position: absolute;
		inset: -0.26rem;
		border-radius: 999px;
		background: inherit;
		filter: blur(0.36rem);
		opacity: 0.7;
	}

	.nn-neon-1 {
		left: 12.2%;
		top: 7.2rem;
		width: 2.6rem;
		background: #ff5fa2;
		box-shadow: 0 0 0.7rem rgba(255, 95, 162, 0.9);
	}

	.nn-neon-2 {
		left: 41%;
		top: 6.1rem;
		width: 2.1rem;
		background: #4fd8ff;
		box-shadow: 0 0 0.7rem rgba(79, 216, 255, 0.9);
		animation-delay: -1.3s;
	}

	.nn-neon-3 {
		left: 56%;
		top: 7.8rem;
		width: 2.4rem;
		background: #ffd166;
		box-shadow: 0 0 0.7rem rgba(255, 209, 102, 0.9);
		animation-delay: -2.1s;
	}

	.nn-lamppost {
		position: absolute;
		bottom: 4.05rem;
		width: 0.24rem;
		height: 6.2rem;
		border-radius: 0.12rem;
		background: linear-gradient(90deg, #615aa0, #2d2960);
	}

	.nn-lamppost::before {
		content: '';
		position: absolute;
		left: -0.26rem;
		top: -0.32rem;
		width: 0.76rem;
		height: 0.48rem;
		border-radius: 0.42rem 0.42rem 0.1rem 0.1rem;
		background: #ffe4a3;
		box-shadow: 0 0 1rem 0.28rem rgba(255, 214, 120, 0.6);
	}

	.nn-lamppost::after {
		content: '';
		position: absolute;
		left: -1.5rem;
		top: 0.12rem;
		width: 3.3rem;
		height: 6.2rem;
		background: linear-gradient(180deg, rgba(255, 222, 140, 0.24), rgba(255, 222, 140, 0.03));
		clip-path: polygon(42% 0, 58% 0, 100% 100%, 0 100%);
		pointer-events: none;
	}

	.nn-lamppost-1 {
		left: 8%;
	}

	.nn-lamppost-2 {
		left: 66%;
		transform: scale(0.88);
		transform-origin: 50% 100%;
	}

	.nn-rain {
		position: absolute;
		inset: 0;
		z-index: 3;
		overflow: hidden;
		pointer-events: none;
	}

	.nn-drop {
		position: absolute;
		top: -1rem;
		width: 2px;
		height: 0.95rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(190, 228, 255, 0), rgba(190, 228, 255, 0.85));
		animation: sg-rain-fall var(--dur, 1.1s) linear infinite;
		animation-delay: var(--d, 0ms);
		opacity: 0;
	}

	.nn-road {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 4.3rem;
		z-index: 2;
		background:
			linear-gradient(180deg, rgba(255, 95, 162, 0.14), transparent 42%),
			linear-gradient(180deg, #2b2558 0%, #1c1840 48%, #110e29 100%);
		box-shadow:
			inset 0 0.22rem 0 #6a5cc0,
			inset 0 0.4rem 0.7rem rgba(125, 227, 255, 0.16);
		pointer-events: none;
	}

	.nn-kerb {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.36rem;
		height: 0.22rem;
		background: repeating-linear-gradient(90deg, #8a76d6 0 2.4rem, #453b82 2.4rem 4.8rem);
		opacity: 0.8;
	}

	.nn-wet {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2rem;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 95, 162, 0.12) 0 0.2rem,
			transparent 0.2rem 1.4rem,
			rgba(79, 216, 255, 0.12) 1.4rem 1.6rem,
			transparent 1.6rem 2.6rem
		);
		filter: blur(1px);
		opacity: 0.8;
	}

	.nn-zebra {
		position: absolute;
		left: 25%;
		right: 9%;
		bottom: 0.72rem;
		height: 2.5rem;
		display: flex;
		gap: 0.66rem;
		transform: perspective(20rem) rotateX(18deg);
	}

	.nn-zebra i {
		flex: 1;
		border-radius: 0.16rem;
		background: linear-gradient(180deg, rgba(255, 243, 214, 0.9), rgba(208, 196, 236, 0.82));
		transform: skewX(-16deg);
		box-shadow: 0 0 0.5rem rgba(255, 214, 130, 0.28);
	}

	.nn-puddle {
		position: absolute;
		bottom: 0.5rem;
		height: 0.6rem;
		border-radius: 50%;
		background: rgba(125, 200, 255, 0.28);
		box-shadow: 0 0 0.7rem rgba(125, 200, 255, 0.35);
		filter: blur(1px);
	}

	.nn-puddle-1 {
		left: 18%;
		width: 3.4rem;
	}

	.nn-puddle-2 {
		right: 14%;
		width: 2.6rem;
		bottom: 1.15rem;
		background: rgba(255, 125, 180, 0.26);
		box-shadow: 0 0 0.7rem rgba(255, 125, 180, 0.35);
	}

	.nn-dropzone {
		position: absolute;
		left: 1.15rem;
		bottom: 3.35rem;
		width: 7.2rem;
		height: 10.5rem;
		z-index: 5;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		border-radius: 1.5rem;
		border: 2px dashed transparent;
		transition:
			border-color 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.nn-dropzone.drag-ready {
		border-color: rgba(245, 166, 35, 0.55);
		background: rgba(245, 166, 35, 0.09);
	}

	.nn-dropzone.drag-over {
		border-color: #f5a623;
		background: rgba(245, 166, 35, 0.2);
		box-shadow:
			inset 0 0 1.4rem rgba(245, 166, 35, 0.32),
			0 0 1.8rem rgba(245, 166, 35, 0.45);
	}

	.nn-drop-ring {
		position: absolute;
		inset: -0.12rem;
		border-radius: 1.6rem;
		border: 3px dashed transparent;
		pointer-events: none;
		opacity: 0;
		transition: opacity 160ms ease;
	}

	.nn-dropzone.drag-ready .nn-drop-ring {
		opacity: 1;
		border-color: rgba(245, 166, 35, 0.6);
		animation: sg-drop-ring 1s ease-in-out infinite;
	}

	.nn-dropzone.drag-over .nn-drop-ring {
		opacity: 1;
		border-color: #ffd76a;
		box-shadow: 0 0 1rem rgba(245, 166, 35, 0.55);
		animation: none;
	}

	.nn-drop-halo {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 6.4rem;
		height: 6.4rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(circle, rgba(245, 166, 35, 0.28), transparent 68%);
		opacity: 0;
		transition: opacity 180ms ease;
		pointer-events: none;
	}

	.nn-dropzone.drag-over .nn-drop-halo {
		opacity: 1;
	}

	.nn-pole {
		position: relative;
		width: 0.62rem;
		height: 9.6rem;
		margin-bottom: 0.18rem;
		border-radius: 0.32rem;
		background: linear-gradient(90deg, #9aa2d8 0%, #6c71ab 55%, #43477d 100%);
		box-shadow:
			0 0 0.7rem rgba(110, 190, 255, 0.35),
			0.16rem 0.2rem 0.45rem rgba(8, 6, 28, 0.5);
	}

	.nn-pole-base {
		position: absolute;
		left: 50%;
		bottom: -0.16rem;
		width: 1.5rem;
		height: 0.46rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.12rem 0.12rem;
		background: linear-gradient(180deg, #3d3a78, #232152);
	}

	.nn-signal {
		position: absolute;
		left: 50%;
		top: 0.1rem;
		transform: translateX(-50%);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.26rem;
		width: 2.85rem;
		padding: 0.38rem 0.3rem 0.42rem;
		border-radius: 0.95rem;
		border: 2px solid #6e62b8;
		background: linear-gradient(180deg, #322d60, #15132f);
		box-shadow:
			0 0 0.9rem rgba(110, 98, 184, 0.55),
			inset 0 1px 0 rgba(255, 255, 255, 0.16);
	}

	.nn-signal::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.44rem;
		width: 1.6rem;
		height: 0.44rem;
		transform: translateX(-50%);
		border-radius: 0.34rem 0.34rem 0 0;
		background: #6e62b8;
	}

	.nn-lamp {
		position: relative;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		border: 2px solid rgba(8, 8, 24, 0.55);
		transition:
			background-color 180ms ease,
			box-shadow 180ms ease,
			transform 180ms ease;
	}

	.nn-lamp::before {
		content: '';
		position: absolute;
		left: -0.3rem;
		right: -0.3rem;
		top: -0.42rem;
		height: 0.5rem;
		border-radius: 0.5rem 0.5rem 0.08rem 0.08rem;
		background: #100f28;
		opacity: 0.9;
	}

	.nn-lamp::after {
		content: '';
		position: absolute;
		left: 18%;
		top: 14%;
		width: 32%;
		height: 26%;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.26);
	}

	.nn-lamp-red {
		background: #5b2f3d;
	}

	.nn-lamp-amber {
		background: #5f4a2c;
	}

	.nn-lamp-green {
		background: #2b5148;
	}

	.nn-lamp-red.on {
		background: #e4574f;
		box-shadow:
			0 0 0 0.18rem rgba(255, 220, 220, 0.36),
			0 0 1.2rem 0.34rem rgba(228, 87, 79, 0.95);
		transform: scale(1.08);
	}

	.nn-lamp-green.on {
		background: #5da85f;
		box-shadow:
			0 0 0 0.18rem rgba(220, 255, 230, 0.36),
			0 0 1.2rem 0.34rem rgba(93, 168, 95, 0.95);
		transform: scale(1.08);
	}

	.nn-board {
		position: absolute;
		right: 1rem;
		top: 0.95rem;
		width: 13.4rem;
		z-index: 5;
		padding: 0.52rem;
		border-radius: 1.2rem;
		border: 2px solid #7de3ff;
		background: linear-gradient(180deg, #3b2c72, #1d1542);
		box-shadow:
			0 0 0 1px rgba(255, 95, 162, 0.65),
			0 0 1.4rem rgba(125, 227, 255, 0.4),
			0 0.42rem 0 #120d2b,
			0 0.8rem 1.1rem rgba(4, 3, 20, 0.5);
	}

	.nn-board-tube {
		position: absolute;
		left: 1.1rem;
		right: 1.1rem;
		top: -0.36rem;
		height: 0.34rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #ff5fa2, #ffd166, #4fd8ff);
		box-shadow: 0 0 0.8rem rgba(255, 95, 162, 0.75);
		animation: sg-neon-flicker 4s linear infinite;
	}

	.nn-screen {
		height: 9.6rem;
		padding: 0.14rem;
		border-radius: 0.8rem;
		border: 2px solid #ff5fa2;
		background: #fffdf7;
		overflow: hidden;
		box-shadow:
			inset 0 0 0 0.16rem rgba(125, 227, 255, 0.28),
			0 0 0.7rem rgba(255, 95, 162, 0.35);
	}

	.nn-bunny-shadow {
		position: absolute;
		left: 3rem;
		bottom: 2.45rem;
		width: 4.3rem;
		height: 0.6rem;
		z-index: 3;
		border-radius: 50%;
		background: rgba(4, 4, 22, 0.5);
		filter: blur(2px);
		pointer-events: none;
	}

	.nn-bunny {
		left: 2.9rem;
		bottom: 2.65rem;
		width: 4.4rem;
		height: 4.4rem;
		z-index: 5;
		filter: drop-shadow(0 0 0.4rem rgba(125, 227, 255, 0.35));
	}

	.nn-umbrella {
		position: absolute;
		left: 50%;
		bottom: 86%;
		width: 4.9rem;
		height: 2.2rem;
		transform: translateX(-50%);
		border-radius: 999px 999px 0.4rem 0.4rem;
		background: linear-gradient(90deg, #ff5fa2 0 33%, #ffd166 33% 66%, #4fd8ff 66% 100%);
		border: 2px solid #fff7ec;
		box-shadow:
			0 0.2rem 0.5rem rgba(4, 4, 22, 0.45),
			0 0 0.8rem rgba(125, 227, 255, 0.3);
		pointer-events: none;
	}

	.nn-umbrella::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 0.3rem;
		height: 0.44rem;
		transform: translateX(-50%);
		border-radius: 0.16rem 0.16rem 0 0;
		background: #fff7ec;
	}

	.nn-umbrella::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 100%;
		width: 0.16rem;
		height: 1.1rem;
		transform: translateX(-50%);
		background: #e8dcc6;
		border-radius: 0.08rem;
	}

	.nn-firefly {
		position: absolute;
		z-index: 6;
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: #ffe28a;
		box-shadow: 0 0 0.6rem 0.18rem rgba(255, 214, 120, 0.7);
		animation: sg-firefly-float 3.2s ease-in-out infinite;
		pointer-events: none;
	}

	.nn-firefly-1 {
		top: 4.6rem;
		left: 24%;
	}

	.nn-firefly-2 {
		top: 7.4rem;
		left: 61%;
		animation-delay: -1.1s;
	}

	.nn-firefly-3 {
		top: 5.8rem;
		left: 73%;
		animation-delay: -2s;
		animation-duration: 3.8s;
	}

	.nn-options {
		position: relative;
		z-index: 7;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.9rem;
		padding: 0.85rem 1rem 0.95rem;
		border-top: 2px solid #5a4aa8;
		background:
			radial-gradient(circle at 18% 0%, rgba(255, 95, 162, 0.16), transparent 44%),
			radial-gradient(circle at 82% 0%, rgba(79, 216, 255, 0.16), transparent 44%),
			linear-gradient(180deg, #1d1848 0%, #0e0c26 100%);
		box-shadow: inset 0 0.2rem 0.7rem rgba(125, 227, 255, 0.12);
	}

	.nn-token {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.58rem;
		min-height: 5rem;
		padding: 0.45rem 0.75rem;
		border-radius: 1.2rem;
		border: 2px solid #ff8aa8;
		background: linear-gradient(180deg, #322c6b 0%, #1c1745 100%);
		color: #ffffff;
		font-weight: 900;
		font-size: 1.45rem;
		line-height: 1;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		cursor: grab;
		box-shadow:
			0 0.36rem 0 #0a0820,
			0 0 0.8rem rgba(255, 95, 162, 0.28),
			0 0.62rem 0.95rem rgba(0, 0, 0, 0.42),
			inset 0 1px 0 rgba(255, 255, 255, 0.16);
	}

	.nn-token-go {
		border-color: #6ff0c0;
		box-shadow:
			0 0.36rem 0 #0a0820,
			0 0 0.8rem rgba(79, 216, 255, 0.3),
			0 0.62rem 0.95rem rgba(0, 0, 0, 0.42),
			inset 0 1px 0 rgba(255, 255, 255, 0.16);
	}

	.nn-token:hover:not(:disabled) {
		transform: translateY(-3px);
		filter: brightness(1.08);
	}

	.nn-token:active:not(:disabled) {
		cursor: grabbing;
		transform: translateY(1px);
	}

	.nn-token.drag-source {
		opacity: 0.32;
		transform: scale(0.96);
	}

	.nn-token-art {
		position: relative;
		flex: none;
		display: grid;
		place-items: center;
		width: 2.45rem;
		height: 2.45rem;
		border-radius: 50%;
		border: 2px solid rgba(255, 255, 255, 0.72);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.4),
			0 0 0.7rem rgba(255, 255, 255, 0.16);
	}

	.nn-token-stop .nn-token-art {
		background: radial-gradient(circle at 38% 30%, #ff9a90, #e4574f 62%, #b93a34);
	}

	.nn-token-go .nn-token-art {
		background: radial-gradient(circle at 38% 30%, #9ce8a0, #5da85f 62%, #3f8a48);
	}

	.nn-token-glyph {
		width: 1.16rem;
		height: 1.16rem;
		background: #fffdf7;
		filter: drop-shadow(0 1px 0 rgba(0, 0, 0, 0.22));
	}

	.nn-token-stop .nn-token-glyph,
	.nn-ghost-stop .nn-token-glyph {
		clip-path: polygon(30% 0, 70% 0, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0 70%, 0 30%);
	}

	.nn-token-go .nn-token-glyph,
	.nn-ghost-go .nn-token-glyph {
		clip-path: polygon(0 40%, 55% 40%, 55% 0, 100% 50%, 55% 100%, 55% 60%, 0 60%);
	}

	.nn-token-word {
		letter-spacing: 0.01em;
		text-shadow: 0 1px 0 rgba(0, 0, 0, 0.3);
	}

	.nn-token-grip {
		display: flex;
		flex-direction: column;
		gap: 0.16rem;
		margin-left: 0.1rem;
		opacity: 0.6;
	}

	.nn-token-grip i {
		width: 0.26rem;
		height: 0.26rem;
		border-radius: 50%;
		background: #fff7ec;
	}

	.nn-drag-ghost {
		position: fixed;
		z-index: 300;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.58rem;
		pointer-events: none;
		border-radius: 1.2rem;
		border: 2px solid #ff8aa8;
		background: linear-gradient(180deg, #3a337a 0%, #1c1745 100%);
		color: #ffffff;
		font-weight: 900;
		font-size: 1.45rem;
		line-height: 1;
		transform: rotate(-3deg) scale(1.05);
		box-shadow:
			0 0 0 0.26rem rgba(245, 166, 35, 0.55),
			0 0 1.2rem rgba(245, 166, 35, 0.45),
			0 1rem 2rem rgba(0, 0, 0, 0.5);
		animation: sg-drag-float 0.9s ease-in-out infinite;
		opacity: 0.97;
	}

	.nn-ghost-go {
		border-color: #6ff0c0;
	}

	.nn-ghost-stop .nn-token-art {
		background: radial-gradient(circle at 38% 30%, #ff9a90, #e4574f 62%, #b93a34);
	}

	.nn-ghost-go .nn-token-art {
		background: radial-gradient(circle at 38% 30%, #9ce8a0, #5da85f 62%, #3f8a48);
	}

	.nn-ghost-word {
		text-shadow: 0 1px 0 rgba(0, 0, 0, 0.3);
	}

	/* ── C — Sunset storybook signal (ss-) ─────────────────────────────────── */
	.ss-stage {
		background: linear-gradient(180deg, #35245f 0%, #7c3a72 36%, #d9645e 64%, #f3a15c 100%);
	}

	.ss-scene {
		position: relative;
		height: 14.2rem;
		overflow: hidden;
		background:
			radial-gradient(circle at 32% 58%, rgba(255, 210, 120, 0.5), transparent 32%),
			linear-gradient(180deg, #38245f 0%, #7c3a72 28%, #d8615d 54%, #f39a55 76%, #ffd27a 100%);
	}

	.ss-sky {
		position: absolute;
		inset: 0;
	}

	.ss-sun {
		position: absolute;
		left: 31%;
		bottom: 3.7rem;
		width: 5rem;
		height: 5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 42%, #fff6c6 0%, #ffd463 48%, #ff9f45 100%);
		box-shadow:
			0 0 0 0.7rem rgba(255, 206, 120, 0.22),
			0 0 3rem 1.1rem rgba(255, 176, 90, 0.6);
		animation: sg-sun-pulse 4.2s ease-in-out infinite;
	}

	.ss-cloud {
		position: absolute;
		height: 0.9rem;
		border-radius: 999px;
		background: #ffd3b8;
		opacity: 0.66;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffd3b8,
			-0.9rem 0.28rem 0 -0.26rem #ffd3b8;
		animation: sg-cloud-drift 13s ease-in-out infinite alternate;
	}

	.ss-cloud-1 {
		top: 1.2rem;
		left: 9%;
		width: 3.2rem;
	}

	.ss-cloud-2 {
		top: 2.4rem;
		left: 40%;
		width: 2.6rem;
		height: 0.74rem;
		animation-direction: alternate-reverse;
		animation-duration: 16s;
	}

	.ss-cloud-3 {
		top: 0.8rem;
		left: 60%;
		width: 2.3rem;
		height: 0.66rem;
		opacity: 0.52;
		animation-duration: 18s;
	}

	.ss-bird {
		position: absolute;
		width: 0.76rem;
		height: 0.4rem;
		border-top: 2px solid #3a2350;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		opacity: 0.8;
		animation: sg-bird-glide 4.2s ease-in-out infinite;
	}

	.ss-bird::after {
		content: '';
		position: absolute;
		left: 0.6rem;
		top: -2px;
		width: 0.76rem;
		height: 0.4rem;
		border-top: 2px solid #3a2350;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.ss-bird-1 {
		top: 2rem;
		left: 23%;
	}

	.ss-bird-2 {
		top: 3.1rem;
		left: 45%;
		transform: scale(0.8);
		animation-delay: -1.4s;
	}

	.ss-bird-3 {
		top: 1.4rem;
		left: 53%;
		transform: scale(0.7);
		animation-delay: -2.6s;
	}

	.ss-hill {
		position: absolute;
		bottom: 4rem;
		height: 3.6rem;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.ss-hill-1 {
		left: -8%;
		width: 54%;
		background: #7c3a66;
	}

	.ss-hill-2 {
		right: -10%;
		width: 58%;
		height: 3rem;
		background: #9b4568;
	}

	.ss-building {
		position: absolute;
		bottom: 4.05rem;
		border-radius: 0.26rem 0.26rem 0 0;
		background-color: #4c2a5c;
		background-image: repeating-linear-gradient(
			90deg,
			rgba(255, 208, 128, 0.82) 0 0.34rem,
			transparent 0.34rem 0.88rem
		);
		background-size: 100% 0.42rem;
		background-position: 0.24rem 0.4rem;
		background-repeat: repeat-y;
		box-shadow: 0 0.16rem 0 rgba(30, 15, 40, 0.3);
	}

	.ss-building-1 {
		left: 13%;
		width: 2.9rem;
		height: 3.8rem;
		background-color: #4c2a5c;
	}

	.ss-building-2 {
		left: 25%;
		width: 3.4rem;
		height: 2.9rem;
		background-color: #5a3062;
	}

	.ss-building-3 {
		left: 38%;
		width: 3rem;
		height: 4.4rem;
		background-color: #442656;
	}

	.ss-building-4 {
		left: 51%;
		width: 3.6rem;
		height: 3.3rem;
		background-color: #572e62;
	}

	.ss-building-5 {
		left: 65%;
		width: 3.2rem;
		height: 4.1rem;
		background-color: #462857;
	}

	.ss-tree {
		position: absolute;
		bottom: 4.05rem;
		width: 0.32rem;
		height: 1.9rem;
		border-radius: 0.16rem;
		background: #3a2350;
	}

	.ss-tree::before,
	.ss-tree::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #5d3168;
	}

	.ss-tree::before {
		left: -0.86rem;
		top: -1.05rem;
		width: 2.04rem;
		height: 1.9rem;
		box-shadow: inset -0.24rem -0.18rem 0 rgba(30, 12, 45, 0.25);
	}

	.ss-tree::after {
		left: -0.36rem;
		top: -1.6rem;
		width: 1.3rem;
		height: 1.2rem;
		background: #6c3a73;
	}

	.ss-tree-1 {
		left: 9%;
	}

	.ss-tree-2 {
		left: 62%;
		transform: scale(0.86);
	}

	.ss-lights {
		position: absolute;
		left: 5%;
		right: 5%;
		top: 0.42rem;
		height: 1.7rem;
		z-index: 3;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		pointer-events: none;
	}

	.ss-wire {
		position: absolute;
		left: 0;
		right: 0;
		top: -0.12rem;
		height: 1.2rem;
		border-top: 2px solid rgba(255, 232, 200, 0.6);
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.ss-bulb {
		width: 0.42rem;
		height: 0.56rem;
		margin-top: calc(0.06rem + var(--y, 0px));
		border-radius: 0.22rem 0.22rem 0.16rem 0.16rem;
		background: #ffe9a8;
		animation: sg-bulb-glow 2.4s ease-in-out infinite;
		animation-delay: var(--d, 0ms);
	}

	.ss-road {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 4.3rem;
		z-index: 2;
		background:
			linear-gradient(180deg, rgba(255, 170, 100, 0.2), transparent 40%),
			linear-gradient(180deg, #5d3a65 0%, #3b2549 50%, #261735 100%);
		box-shadow:
			inset 0 0.22rem 0 #ffd694,
			inset 0 0.4rem 0.7rem rgba(255, 180, 100, 0.2);
		pointer-events: none;
	}

	.ss-kerb {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.36rem;
		height: 0.26rem;
		background: repeating-linear-gradient(90deg, #ffd694 0 2.4rem, #d99a62 2.4rem 4.8rem);
		opacity: 0.8;
	}

	.ss-glow-line {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.85rem;
		height: 0.2rem;
		background: linear-gradient(90deg, transparent, rgba(255, 214, 140, 0.55), transparent);
		filter: blur(2px);
	}

	.ss-zebra {
		position: absolute;
		left: 22%;
		right: 9%;
		bottom: 0.65rem;
		height: 2.55rem;
		display: flex;
		gap: 0.68rem;
		transform: perspective(20rem) rotateX(18deg);
	}

	.ss-zebra i {
		flex: 1;
		border-radius: 0.16rem;
		background: linear-gradient(180deg, rgba(255, 246, 224, 0.96), rgba(255, 214, 160, 0.86));
		transform: skewX(-16deg);
		box-shadow: 0 0 0.5rem rgba(255, 196, 120, 0.32);
	}

	.ss-mast {
		position: absolute;
		left: 1.1rem;
		bottom: 3.55rem;
		width: 0.6rem;
		height: 9.8rem;
		z-index: 4;
		border-radius: 0.3rem;
		background: linear-gradient(90deg, #a586a8 0%, #6f537a 55%, #4a345c 100%);
		box-shadow: 0.16rem 0.2rem 0.45rem rgba(25, 12, 40, 0.4);
	}

	.ss-mast-base {
		position: absolute;
		left: 50%;
		bottom: -0.16rem;
		width: 1.5rem;
		height: 0.46rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.12rem 0.12rem;
		background: linear-gradient(180deg, #4a345c, #2f2040);
	}

	.ss-signal {
		position: absolute;
		left: 50%;
		top: 0.1rem;
		transform: translateX(-50%);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.26rem;
		width: 2.8rem;
		padding: 0.36rem 0.3rem 0.4rem;
		border-radius: 0.95rem;
		border: 2px solid #ffb36b;
		background: linear-gradient(180deg, #4b3058, #221533);
		box-shadow:
			0 0 1rem rgba(255, 166, 92, 0.4),
			inset 0 1px 0 rgba(255, 236, 200, 0.18);
	}

	.ss-signal::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 1.5rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 0.34rem 0.34rem 0 0;
		background: #ffb36b;
	}

	.ss-lamp {
		position: relative;
		width: 1.46rem;
		height: 1.46rem;
		border-radius: 50%;
		border: 2px solid rgba(20, 10, 30, 0.55);
		transition:
			background-color 180ms ease,
			box-shadow 180ms ease,
			transform 180ms ease;
	}

	.ss-lamp::before {
		content: '';
		position: absolute;
		left: -0.3rem;
		right: -0.3rem;
		top: -0.42rem;
		height: 0.5rem;
		border-radius: 0.5rem 0.5rem 0.08rem 0.08rem;
		background: #1d1229;
		opacity: 0.9;
	}

	.ss-lamp::after {
		content: '';
		position: absolute;
		left: 18%;
		top: 14%;
		width: 32%;
		height: 26%;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.28);
	}

	.ss-lamp-red {
		background: #6a373c;
	}

	.ss-lamp-amber {
		background: #6b5335;
	}

	.ss-lamp-green {
		background: #3b5d45;
	}

	.ss-lamp-red.on {
		background: #e4574f;
		box-shadow:
			0 0 0 0.18rem rgba(255, 230, 200, 0.4),
			0 0 1.1rem 0.3rem rgba(228, 87, 79, 0.9);
		transform: scale(1.08);
	}

	.ss-lamp-green.on {
		background: #5da85f;
		box-shadow:
			0 0 0 0.18rem rgba(255, 244, 210, 0.4),
			0 0 1.1rem 0.3rem rgba(93, 168, 95, 0.9);
		transform: scale(1.08);
	}

	.ss-board {
		position: absolute;
		right: 1rem;
		top: 1.05rem;
		width: 13.2rem;
		z-index: 5;
		padding: 0.55rem 0.52rem 0.56rem;
		border-radius: 1.2rem;
		border: 3px solid #fff3d6;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(245, 166, 35, 0.08) 0 0.7rem,
				transparent 0.7rem 1.4rem
			),
			linear-gradient(180deg, #fff8e6, #ffe9bd);
		box-shadow:
			0 0 0 2px #f5a623,
			0 0.38rem 0 #c9841a,
			0 0.75rem 1.1rem rgba(50, 22, 50, 0.4);
	}

	.ss-board-awning {
		position: absolute;
		left: 8%;
		right: 8%;
		top: -0.62rem;
		height: 0.78rem;
		border-radius: 999px 999px 0.34rem 0.34rem;
		border: 2px solid #c9841a;
		background: repeating-linear-gradient(90deg, #f5a623 0 0.62rem, #fff3d6 0.62rem 1.24rem);
		box-shadow: 0 0.14rem 0.24rem rgba(60, 28, 20, 0.25);
	}

	.ss-board-tag {
		position: absolute;
		right: -0.5rem;
		top: -0.55rem;
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 50%;
		border: 2px solid #c9841a;
		background: #fff8e6;
		box-shadow: 0 0.14rem 0.24rem rgba(60, 28, 20, 0.25);
	}

	.ss-screen {
		height: 9.3rem;
		padding: 0.14rem;
		border-radius: 0.78rem;
		border: 2px dashed #d9a35a;
		background: #fffdf7;
		overflow: hidden;
	}

	.ss-bunny-shadow {
		position: absolute;
		left: 3.35rem;
		bottom: 2.55rem;
		width: 4.1rem;
		height: 0.58rem;
		z-index: 3;
		border-radius: 50%;
		background: rgba(30, 14, 40, 0.34);
		filter: blur(2px);
		pointer-events: none;
	}

	.ss-bunny {
		left: 3.2rem;
		bottom: 2.75rem;
		width: 4.4rem;
		height: 4.4rem;
		z-index: 5;
		filter: drop-shadow(0 0.16rem 0.24rem rgba(30, 12, 40, 0.3));
	}

	.ss-scarf {
		position: absolute;
		left: 14%;
		right: 14%;
		bottom: 3%;
		height: 0.78rem;
		z-index: 2;
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #f5a623 0 0.5rem, #fff3d6 0.5rem 1rem);
		border: 1.5px solid #b0741c;
		box-shadow: 0 0.12rem 0.2rem rgba(40, 15, 30, 0.25);
		pointer-events: none;
	}

	.ss-cards {
		position: relative;
		z-index: 7;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1rem;
		padding: 0.85rem 1rem 0.95rem;
		border-top: 2px solid #ffb36b;
		background:
			radial-gradient(circle at 50% 0%, rgba(255, 180, 100, 0.2), transparent 56%),
			linear-gradient(180deg, #6d3c61 0%, #45274d 100%);
		box-shadow: inset 0 0.2rem 0.6rem rgba(255, 190, 120, 0.16);
	}

	.ss-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		min-height: 6.1rem;
		padding: 0.55rem 0.7rem 0.55rem;
		border-radius: 1.7rem 1.7rem 1.05rem 1.05rem;
		border: 3px solid #fff0d0;
		color: #ffffff;
		font-weight: 900;
		font-size: 1.36rem;
		line-height: 1;
		text-shadow: 0 1px 0 rgba(0, 0, 0, 0.24);
		overflow: visible;
	}

	.ss-card-stop {
		background: linear-gradient(180deg, #f58466 0%, #d85348 58%, #b03b36 100%);
		box-shadow:
			0 0.4rem 0 #6e2428,
			0 0.72rem 1rem rgba(25, 10, 30, 0.42),
			inset 0 0.14rem 0 rgba(255, 226, 190, 0.42);
	}

	.ss-card-go {
		background: linear-gradient(180deg, #86cf82 0%, #55a061 58%, #3d7e50 100%);
		box-shadow:
			0 0.4rem 0 #25553a,
			0 0.72rem 1rem rgba(25, 10, 30, 0.42),
			inset 0 0.14rem 0 rgba(226, 255, 220, 0.42);
	}

	.ss-card:hover:not(:disabled) {
		transform: translateY(-4px) rotate(-1deg);
		filter: brightness(1.05);
	}

	.ss-card:active:not(:disabled) {
		transform: translateY(2px);
		filter: brightness(0.98);
	}

	.ss-card-arch {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 2.6rem;
		border-radius: 999px 999px 0.62rem 0.62rem;
		border: 2px solid rgba(255, 247, 230, 0.58);
		background: rgba(255, 247, 230, 0.18);
		overflow: hidden;
	}

	.ss-card-shine {
		position: absolute;
		left: -30%;
		top: -60%;
		width: 70%;
		height: 220%;
		transform: rotate(24deg);
		background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.24), transparent);
		pointer-events: none;
	}

	.ss-card-icon {
		width: 1.36rem;
		height: 1.36rem;
		background: #fff7e6;
		filter: drop-shadow(0 1px 0 rgba(0, 0, 0, 0.22));
	}

	.ss-card-stop .ss-card-icon {
		clip-path: polygon(30% 0, 70% 0, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0 70%, 0 30%);
	}

	.ss-card-go .ss-card-icon {
		clip-path: polygon(0 40%, 55% 40%, 55% 0, 100% 50%, 55% 100%, 55% 60%, 0 60%);
	}

	.ss-card-word {
		letter-spacing: 0.01em;
	}

	.ss-card-foot {
		width: 2.6rem;
		height: 0.26rem;
		border-radius: 999px;
		background: rgba(255, 247, 230, 0.7);
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1.05rem 0.7rem 1.25rem;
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

	.sg-done-kicker {
		margin: 0 0 0.2rem;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #b07a3a;
	}

	.sg-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.65rem;
		color: #f5a623;
		font-size: 1.35rem;
		line-height: 1;
		text-shadow: 0 0.12rem 0 #c4841a;
	}

	.sg-win-stars span:nth-child(2) {
		transform: translateY(-3px) rotate(10deg);
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.6rem;
	}

	.proto-done p {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
	}

	.proto-done .sg-done-kicker {
		margin: 0 0 0.2rem;
		color: #b07a3a;
		font-size: 0.72rem;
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
		.proto-shell {
			padding-bottom: 4.4rem;
		}

		.proto-banner {
			padding: 0.95rem 1rem 1rem;
		}

		.proto-banner h1 {
			font-size: 1.38rem;
		}

		.proto-banner p {
			font-size: 0.84rem;
			line-height: 1.5;
		}

		.proto-tabs {
			gap: 0.4rem;
		}

		.proto-tab {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.3rem;
			min-height: 5.4rem;
			padding: 0.5rem 0.55rem;
		}

		.proto-tab-key {
			width: 1.7rem;
			height: 1.7rem;
			font-size: 0.86rem;
		}

		.proto-tab-copy strong {
			font-size: 0.8rem;
		}

		.proto-tab-copy small {
			font-size: 0.66rem;
		}

		.proto-play-card {
			padding: 0.95rem 0.75rem 0.85rem;
		}

		.proto-title {
			font-size: 1.58rem;
		}

		.proto-sub {
			font-size: 0.8rem;
		}

		.sg-question {
			padding: 0.45rem 0.65rem 0.5rem;
		}

		.sg-prompt {
			font-size: 1.36rem;
		}

		.sg-hint {
			font-size: 0.82rem;
		}

		.sg-helper {
			font-size: 0.82rem;
		}

		.sg-stage {
			border-radius: 1.2rem;
		}

		.sg-guide {
			font-size: 0.76rem;
		}

		/* A mobile */
		.cs-scene {
			height: 12.2rem;
		}

		.cs-sun {
			left: 31%;
			top: 0.85rem;
			width: 2.5rem;
			height: 2.5rem;
		}

		.cs-cloud-1 {
			top: 0.95rem;
			left: 9%;
			width: 2.9rem;
			height: 0.78rem;
		}

		.cs-cloud-2 {
			top: 2.1rem;
			left: 41%;
			width: 2.2rem;
			height: 0.62rem;
		}

		.cs-cloud-3 {
			top: 0.5rem;
			left: 60%;
			width: 1.9rem;
			height: 0.54rem;
		}

		.cs-bird-1 {
			top: 1.9rem;
			left: 21%;
		}

		.cs-bird-2 {
			top: 2.9rem;
			left: 66%;
		}

		.cs-hill {
			height: 3rem;
			bottom: 3.4rem;
		}

		.cs-building {
			bottom: 3.42rem;
			background-size: 100% 0.36rem;
			background-position: 0.2rem 0.3rem;
		}

		.cs-building-1 {
			left: 14%;
			width: 2.2rem;
			height: 3rem;
		}

		.cs-building-2 {
			left: 26%;
			width: 2.5rem;
			height: 2.3rem;
		}

		.cs-building-3 {
			left: 38%;
			width: 2.3rem;
			height: 3.4rem;
		}

		.cs-building-4 {
			left: 50%;
			width: 2.7rem;
			height: 2.6rem;
		}

		.cs-building-5 {
			left: 63%;
			width: 2.3rem;
			height: 3.2rem;
		}

		.cs-tree {
			height: 1.3rem;
			bottom: 3.42rem;
		}

		.cs-tree::before {
			left: -0.62rem;
			top: -0.74rem;
			width: 1.55rem;
			height: 1.45rem;
		}

		.cs-tree::after {
			left: -0.24rem;
			top: -1.2rem;
			width: 1rem;
			height: 0.96rem;
		}

		.cs-tree-1 {
			left: 8%;
		}

		.cs-tree-2 {
			left: 60%;
		}

		.cs-lamppost {
			height: 4rem;
			bottom: 3.42rem;
		}

		.cs-lamppost-1 {
			left: 35%;
		}

		.cs-lamppost-2 {
			left: 70%;
		}

		.cs-road {
			height: 3.55rem;
		}

		.cs-zebra {
			bottom: 0.45rem;
			height: 2.2rem;
			gap: 0.45rem;
			left: 20%;
			right: 5%;
		}

		.cs-pole {
			left: 0.55rem;
			bottom: 2.95rem;
			width: 0.5rem;
			height: 8.2rem;
		}

		.cs-signal {
			width: 2.2rem;
			gap: 0.18rem;
			padding: 0.28rem 0 0.3rem;
		}

		.cs-lamp {
			width: 1.16rem;
			height: 1.16rem;
		}

		.cs-board {
			right: 0.45rem;
			top: 0.72rem;
			width: 9.7rem;
			padding: 0.36rem 0.36rem 0.42rem;
			border-radius: 0.9rem;
		}

		.cs-board-bulbs {
			left: 0.6rem;
			right: 0.6rem;
		}

		.cs-bulb {
			width: 0.3rem;
			height: 0.4rem;
		}

		.cs-screen {
			height: 6.6rem;
			padding: 0.1rem;
			border-radius: 0.6rem;
		}

		.cs-bunny-shadow {
			left: 1.95rem;
			bottom: 2.05rem;
			width: 3.2rem;
			height: 0.5rem;
		}

		.cs-bunny {
			left: 1.85rem;
			bottom: 2.25rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.cs-butterfly-1 {
			top: 1.9rem;
			left: 34%;
		}

		.cs-butterfly-2 {
			top: 2.8rem;
			left: 62%;
		}

		.cs-options {
			gap: 0.55rem;
			padding: 0.65rem 0.55rem 0.78rem;
		}

		.cs-button {
			min-height: 4.5rem;
			gap: 0.4rem;
			padding: 0.35rem 0.45rem 0.45rem;
			font-size: 1.25rem;
			border-radius: 1rem;
			border-width: 2px;
		}

		.cs-button-icon {
			width: 2rem;
			height: 2rem;
		}

		.cs-button-icon::before {
			width: 0.95rem;
			height: 0.95rem;
		}

		/* B mobile */
		.nn-scene {
			height: 12.2rem;
		}

		.nn-moon {
			top: 0.85rem;
			left: 31%;
			width: 2.1rem;
			height: 2.1rem;
			box-shadow:
				inset -0.52rem -0.22rem 0 0 #1a164c,
				0 0 1.1rem rgba(255, 233, 168, 0.45);
		}

		.nn-cloud-1 {
			top: 2.7rem;
			left: 8%;
			width: 3rem;
		}

		.nn-cloud-2 {
			top: 3.5rem;
			left: 47%;
			width: 2.4rem;
		}

		.nn-building {
			bottom: 3.4rem;
		}

		.nn-building-1 {
			left: 8%;
			width: 2.4rem;
			height: 3.8rem;
		}

		.nn-building-2 {
			left: 22%;
			width: 2.8rem;
			height: 2.9rem;
		}

		.nn-building-3 {
			left: 38%;
			width: 2.4rem;
			height: 4.4rem;
		}

		.nn-building-4 {
			left: 52%;
			width: 2.9rem;
			height: 3.3rem;
		}

		.nn-building-5 {
			left: 66%;
			width: 2.5rem;
			height: 3.7rem;
		}

		.nn-neon-1 {
			left: 10.5%;
			top: 6.2rem;
			width: 1.9rem;
		}

		.nn-neon-2 {
			left: 40%;
			top: 5.2rem;
			width: 1.6rem;
		}

		.nn-neon-3 {
			left: 55%;
			top: 6.7rem;
			width: 1.8rem;
		}

		.nn-lamppost {
			height: 4.9rem;
			bottom: 3.4rem;
		}

		.nn-lamppost-1 {
			left: 6%;
		}

		.nn-lamppost-2 {
			left: 68%;
		}

		.nn-rain {
			height: 12.2rem;
		}

		.nn-road {
			height: 3.55rem;
		}

		.nn-zebra {
			bottom: 0.55rem;
			height: 2.1rem;
			gap: 0.45rem;
			left: 27%;
			right: 6%;
		}

		.nn-puddle-1 {
			left: 20%;
			width: 2.4rem;
		}

		.nn-puddle-2 {
			right: 12%;
			width: 2rem;
		}

		.nn-dropzone {
			left: 0.35rem;
			bottom: 2.85rem;
			width: 5.7rem;
			height: 9rem;
			border-radius: 1.1rem;
		}

		.nn-pole {
			height: 8rem;
			width: 0.5rem;
		}

		.nn-signal {
			width: 2.2rem;
			gap: 0.18rem;
			padding: 0.28rem 0 0.3rem;
		}

		.nn-lamp {
			width: 1.16rem;
			height: 1.16rem;
		}

		.nn-board {
			right: 0.45rem;
			top: 0.72rem;
			width: 9.7rem;
			padding: 0.36rem;
			border-radius: 0.95rem;
		}

		.nn-board-tube {
			left: 0.8rem;
			right: 0.8rem;
		}

		.nn-screen {
			height: 6.6rem;
			padding: 0.1rem;
			border-radius: 0.62rem;
		}

		.nn-bunny-shadow {
			left: 1.75rem;
			bottom: 2.05rem;
			width: 3.1rem;
			height: 0.48rem;
		}

		.nn-bunny {
			left: 1.7rem;
			bottom: 2.25rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.nn-umbrella {
			width: 3.9rem;
			height: 1.75rem;
			bottom: 84%;
		}

		.nn-umbrella::after {
			height: 0.8rem;
		}

		.nn-firefly-1 {
			top: 4rem;
			left: 22%;
		}

		.nn-firefly-2 {
			top: 6.2rem;
			left: 60%;
		}

		.nn-firefly-3 {
			top: 5rem;
			left: 72%;
		}

		.nn-options {
			gap: 0.55rem;
			padding: 0.65rem 0.55rem 0.78rem;
		}

		.nn-token {
			min-height: 4.5rem;
			gap: 0.4rem;
			padding: 0.35rem 0.45rem;
			font-size: 1.18rem;
			border-radius: 1rem;
		}

		.nn-token-art {
			width: 2rem;
			height: 2rem;
		}

		.nn-token-glyph {
			width: 0.95rem;
			height: 0.95rem;
		}

		.nn-token-grip {
			gap: 0.1rem;
		}

		.nn-token-grip i {
			width: 0.2rem;
			height: 0.2rem;
		}

		.nn-drag-ghost {
			font-size: 1.18rem;
			gap: 0.4rem;
		}

		/* C mobile */
		.ss-scene {
			height: 12.2rem;
		}

		.ss-sun {
			left: 30%;
			bottom: 3.2rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.ss-cloud-1 {
			top: 1rem;
			left: 8%;
			width: 2.5rem;
			height: 0.72rem;
		}

		.ss-cloud-2 {
			top: 2rem;
			left: 40%;
			width: 2rem;
			height: 0.58rem;
		}

		.ss-cloud-3 {
			top: 0.65rem;
			left: 60%;
			width: 1.8rem;
			height: 0.52rem;
		}

		.ss-bird-1 {
			top: 1.8rem;
			left: 22%;
		}

		.ss-bird-2 {
			top: 2.7rem;
			left: 44%;
		}

		.ss-bird-3 {
			top: 1.3rem;
			left: 52%;
		}

		.ss-hill {
			height: 2.7rem;
			bottom: 3.4rem;
		}

		.ss-building {
			bottom: 3.42rem;
			background-size: 100% 0.34rem;
			background-position: 0.18rem 0.28rem;
		}

		.ss-building-1 {
			left: 13%;
			width: 2.1rem;
			height: 2.8rem;
		}

		.ss-building-2 {
			left: 25%;
			width: 2.5rem;
			height: 2.2rem;
		}

		.ss-building-3 {
			left: 38%;
			width: 2.2rem;
			height: 3.2rem;
		}

		.ss-building-4 {
			left: 51%;
			width: 2.6rem;
			height: 2.5rem;
		}

		.ss-building-5 {
			left: 64%;
			width: 2.4rem;
			height: 3rem;
		}

		.ss-tree {
			height: 1.4rem;
			bottom: 3.42rem;
		}

		.ss-tree::before {
			left: -0.64rem;
			top: -0.78rem;
			width: 1.55rem;
			height: 1.45rem;
		}

		.ss-tree::after {
			left: -0.26rem;
			top: -1.22rem;
			width: 1rem;
			height: 0.94rem;
		}

		.ss-tree-1 {
			left: 8%;
		}

		.ss-tree-2 {
			left: 61%;
		}

		.ss-lights {
			left: 4%;
			right: 4%;
		}

		.ss-bulb {
			width: 0.32rem;
			height: 0.44rem;
		}

		.ss-road {
			height: 3.55rem;
		}

		.ss-zebra {
			bottom: 0.45rem;
			height: 2.1rem;
			gap: 0.45rem;
			left: 24%;
			right: 6%;
		}

		.ss-mast {
			left: 0.5rem;
			bottom: 2.95rem;
			width: 0.48rem;
			height: 8.1rem;
		}

		.ss-signal {
			width: 2.15rem;
			gap: 0.18rem;
			padding: 0.27rem 0 0.29rem;
		}

		.ss-lamp {
			width: 1.14rem;
			height: 1.14rem;
		}

		.ss-board {
			right: 0.4rem;
			top: 0.95rem;
			width: 9.6rem;
			padding: 0.4rem 0.38rem 0.42rem;
			border-radius: 0.95rem;
		}

		.ss-board-awning {
			top: -0.5rem;
			height: 0.62rem;
		}

		.ss-board-tag {
			width: 1.4rem;
			height: 1.4rem;
			right: -0.35rem;
			top: -0.42rem;
		}

		.ss-screen {
			height: 6.5rem;
			padding: 0.1rem;
			border-radius: 0.6rem;
		}

		.ss-bunny-shadow {
			left: 1.8rem;
			bottom: 2.05rem;
			width: 3.1rem;
			height: 0.48rem;
		}

		.ss-bunny {
			left: 1.7rem;
			bottom: 2.25rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.ss-scarf {
			height: 0.62rem;
		}

		.ss-cards {
			gap: 0.6rem;
			padding: 0.65rem 0.55rem 0.78rem;
		}

		.ss-card {
			min-height: 5.6rem;
			gap: 0.24rem;
			padding: 0.42rem 0.45rem 0.45rem;
			font-size: 1.18rem;
			border-radius: 1.3rem 1.3rem 0.85rem 0.85rem;
			border-width: 2px;
		}

		.ss-card-arch {
			height: 2.2rem;
		}

		.ss-card-icon {
			width: 1.04rem;
			height: 1.04rem;
		}

		.ss-card-foot {
			width: 2rem;
			height: 0.22rem;
		}

		.sg-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.4rem;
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
		.proto-shell,
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after {
			animation: none !important;
			transition-duration: 0s !important;
			scroll-behavior: auto !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.idle-bob-btn),
		.proto-shell :global(.btn),
		.proto-shell :global(.pip),
		.proto-shell :global(.batch-scene-art *),
		.proto-shell .sg-bunny.hop,
		.proto-shell .sg-option.good,
		.proto-shell .sg-option.wrong,
		.proto-shell .sg-burst,
		.proto-shell .sg-spark,
		.proto-shell .sg-win-art,
		.proto-shell .sg-win-cue :global(svg) {
			animation: none !important;
		}

		.sg-burst {
			display: none !important;
		}

		.sg-option.good,
		.sg-option.wrong,
		.sg-bunny.hop,
		.nn-drag-ghost {
			transform: none !important;
		}

		.nn-token:hover:not(:disabled),
		.cs-button:hover:not(:disabled),
		.ss-card:hover:not(:disabled),
		.proto-tab:hover {
			transform: none !important;
		}
	}
</style>
