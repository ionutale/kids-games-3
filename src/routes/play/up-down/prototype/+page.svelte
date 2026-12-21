<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Up or down redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards
	 * mirroring the level ladder (levels 1, 4, 7, 10), reusing only the shared
	 * UpDownArt (6 scenes), BunnyFace (face.happy), Confetti and the approved
	 * apple + watermelon stickers in the win card:
	 *   A Sky Lift (sl-) — tap the Up / Down call buttons to send the lift car
	 *     carrying the moving scene up or down its glass tower.
	 *   B Sorting Garden (sg-) — drag the scene card to the matching Up / Down
	 *     basket, or just tap a basket.
	 *   C Direction Dial (dd-) — tap the Up / Down pad to swing the dial needle
	 *     the way the scene is moving.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DIRECTION_ARROW,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		levelSceneUnion,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey,
		type UpDownDemoBoard
	} from '#lib/up-down-prototype.js';
	import { SCENE_ANSWER, UP_DOWN_ROUNDS, type UpDownId, type UpDownScene } from '#lib/up-down.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import UpDownArt from '#lib/components/UpDownArt.svelte';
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
	const TICKS = Array.from({ length: 12 }, (_, i) => i);
	const SCENES = levelSceneUnion();

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/up-down', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<UpDownId | null>(null);
	let wrongValue = $state<UpDownId | null>(null);
	let misses = $state(0);

	// Sorting Garden pointer drag state
	let dragging = $state(false);
	let dragX = $state(0);
	let dragY = $state(0);
	let dragHover = $state<UpDownId | null>(null);

	const current = $derived<UpDownDemoBoard>(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const helperText = $derived(
		correct ? m.correctTap() : wrongActive ? active.helperWrong : active.helperIdle
	);

	function labelFor(value: UpDownId): string {
		return value === 'up' ? m.updown_up() : m.updown_down();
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

	interface DragInfo {
		pointerId: number;
		startX: number;
		startY: number;
		rects: Array<{ option: UpDownId; rect: DOMRect }>;
	}
	let drag: DragInfo | null = null;

	function resetDrag(): void {
		drag = null;
		dragging = false;
		dragX = 0;
		dragY = 0;
		dragHover = null;
	}

	function start(): void {
		clearTimers();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		misses = 0;
		resetDrag();
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: UpDownId): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			picked = value;
			wrongValue = null;
			feedback = 'correct';
			resetDrag();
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
			resetDrag();
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongValue = null;
			});
		}
	}

	// ── Sorting Garden drag-or-tap ────────────────────────────────────────
	function basketRects(): Array<{ option: UpDownId; rect: DOMRect }> {
		return Array.from(document.querySelectorAll<HTMLElement>('.sg-basket')).map((el) => ({
			option: el.getAttribute('data-option') as UpDownId,
			rect: el.getBoundingClientRect()
		}));
	}

	function basketAt(
		x: number,
		y: number,
		rects: Array<{ option: UpDownId; rect: DOMRect }>
	): UpDownId | null {
		for (const { option, rect } of rects) {
			if (
				x >= rect.left - 14 &&
				x <= rect.right + 14 &&
				y >= rect.top - 18 &&
				y <= rect.bottom + 18
			) {
				return option;
			}
		}
		return null;
	}

	function onCardPointerDown(event: PointerEvent): void {
		if (iteration !== 'B' || done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		const card = event.currentTarget as HTMLElement;
		drag = {
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			rects: basketRects()
		};
		dragX = 0;
		dragY = 0;
		dragHover = null;
		try {
			card.setPointerCapture(event.pointerId);
		} catch {
			/* pointer capture is best-effort */
		}
	}

	function onCardPointerMove(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		event.preventDefault();
		dragX = event.clientX - drag.startX;
		dragY = event.clientY - drag.startY;
		if (Math.hypot(dragX, dragY) > 5) dragging = true;
		dragHover = basketAt(event.clientX, event.clientY, drag.rects);
	}

	function endDrag(event: PointerEvent, commit: boolean): void {
		const activeDrag = drag;
		if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;
		const card = event.currentTarget as HTMLElement;
		try {
			card.releasePointerCapture(event.pointerId);
		} catch {
			/* already released */
		}
		const target = commit ? basketAt(event.clientX, event.clientY, activeDrag.rects) : null;
		resetDrag();
		if (target) answer(target);
	}

	function onCardPointerUp(event: PointerEvent): void {
		endDrag(event, true);
	}

	function onCardPointerCancel(event: PointerEvent): void {
		endDrag(event, false);
	}

	function onCardLostCapture(): void {
		if (!drag) return;
		resetDrag();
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
		drag = null;
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: UpDownDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} / ${b.answer} / options ${b.options.join(',')}`;
	}

	const statePanel = $derived({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		round: done
			? '—'
			: `${current.scene} → ${current.answer} · options ${current.options.join('/')}`,
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Picked ${labelFor(picked)} ✓`
				: wrongActive && picked !== null
					? `Picked ${labelFor(picked)} · not ${labelFor(current.answer)}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	});
</script>

{#snippet sparks(extra: string)}
	<span class="ud-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="ud-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done ud-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="ud-win-scene" aria-hidden="true">
			<span><UpDownArt scene="balloon" /></span>
			<span><UpDownArt scene="slide" /></span>
		</div>
		<div class="ud-win-art" aria-label="Apple and watermelon stickers">
			<span class="ud-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="ud-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2 class="ud-done-title">{cfg.doneTitle}</h2>
		<p class="ud-done-cheer">{m.cheer()}</p>
		<p class="ud-done-sub">{cfg.doneSubtitle}</p>
		<div class="ud-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn ud-replay" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Up or down redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Up or down — mechanics</h1>
		<p>
			Learning goal: <strong>{m.updown_desc()}</strong> Existing shape: a moving scene from
			<code>SCENE_ANSWER</code> with a localized prompt <code>updown_prompt</code>
			(<strong class="proto-prompt">“{m.updown_prompt()}”</strong>), hint <code>updown_hint</code>
			(<strong class="proto-hint">“{m.updown_hint()}”</strong>) and two options
			<code>updown_up</code>
			/
			<code>updown_down</code>
			(<strong>“{m.updown_up()}” / “{m.updown_down()}”</strong>). <code>UP_DOWN_LEVELS</code> sets
			the allowed scenes per level (1–3: balloon + slide; 4–6: + bird-up + rain; 7–10: all six),
			<code>SCENE_ANSWER</code> maps each scene to up or down and <code>pickRounds</code> deals
			<code>UP_DOWN_ROUNDS</code>
			({UP_DOWN_ROUNDS}) rounds with shuffled options. This round prototypes three genuinely
			different mechanics over the same four demo boards mirroring the level ladder (levels 1, 4, 7,
			10) and drawn from <code>UP_DOWN_LEVELS</code>/<code>pickRounds</code> with seeded RNG, then
			validated:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Sky Lift</strong>
			— a tall glass lift tower with sky, sun, drifting clouds, hills, a spinning pulley, cable, three
			floors, Bunny as lift operator and a glass lift car carrying the shared <code>UpDownArt</code>
			scene. Tap the Up or Down call button in the round's option order: the button gets a honey ring,
			an arrow label chip and 6 sparks, Bunny hops and the lift car travels up or down the shaft.
			<strong>B Sorting Garden</strong>
			— a sunny garden with sun, clouds, butterflies, grass, swaying flowers, a wooden signpost and Bunny
			as gardener. The scene hangs as a draggable picture card; drag it to the matching Up (cloud basket)
			or Down (pond basket) basket — or just tap a basket. The tapped basket gets the honey ring, label
			chip and 6 sparks, the card pops and Bunny hops.
			<strong>C Direction Dial</strong>
			— a round brass direction dial with tick marks, a round window showing the shared
			<code>UpDownArt</code> scene, a swaying weather-vane needle, Bunny as dial keeper, and two big
			Up / Down pads in the round's option order. Tap a pad: honey ring, label chip, 6 sparks, Bunny
			hops and the needle swings to point up or down. Every right answer gives localized
			<code>correctTap</code>
			“{m.correctTap()}” (<code>.feedback.good</code>), 3 honey pips (the current pip fills 140 ms
			after the tap) and a 1040 ms hold before the board advances; every wrong answer gives
			localized
			<code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock on the
			options (no fail state, misses counted). The 4th-board win card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), apple + watermelon stickers in a dashed frame, 3 stars and localized
			Play again. Shared art only: <code>UpDownArt</code>
			(six existing scenes), <code>BunnyFace</code> (<code>face.happy</code>), <code>Confetti</code> and
			the approved apple + watermelon stickers in the win card — no new art keys or messages in this mechanics
			round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Up or down mechanics">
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
				<h2 class="proto-title">{m.updown_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips ud-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip ud-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="ud-prompt">
					<span class="ud-prompt-label">{m.updown_prompt()}</span>
				</p>
				<p class="ud-hint">{m.updown_hint()}</p>
				<p class="ud-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Sky Lift ─────────────────────────────────────────── -->
				<div
					class="ud-stage sl-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-label={labelFor(current.answer)}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ud-scene sl-scene">
							<span class="sl-sun" aria-hidden="true"></span>
							<span class="sl-cloud sl-cloud-1" aria-hidden="true"></span>
							<span class="sl-cloud sl-cloud-2" aria-hidden="true"></span>
							<span class="sl-cloud sl-cloud-3" aria-hidden="true"></span>
							<span class="sl-hill sl-hill-1" aria-hidden="true"></span>
							<span class="sl-hill sl-hill-2" aria-hidden="true"></span>
							<div class="sl-tower" aria-hidden="true">
								<span class="sl-roof"></span>
								<span class="sl-shaft">
									<span class="sl-cable"></span>
									<span class="sl-pulley"><i></i></span>
									<span class="sl-rail sl-rail-l"></span>
									<span class="sl-rail sl-rail-r"></span>
									<span class="sl-floor sl-floor-1"></span>
									<span class="sl-floor sl-floor-2"></span>
									<span class="sl-floor sl-floor-3"></span>
								</span>
								<span class="sl-base"></span>
							</div>
							<div
								class="sl-car"
								class:good={correct}
								class:wrong={wrongActive}
								class:go-up={correct && picked === 'up'}
								class:go-down={correct && picked === 'down'}
								aria-hidden="true"
							>
								<span class="sl-car-glass">
									<span class="sl-car-art"><UpDownArt scene={current.scene} /></span>
								</span>
							</div>
							<div class="sl-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
						<div class="ud-controls sl-controls" role="group" aria-label={m.updown_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								{@const isWrong = wrongActive && wrongValue === option}
								<button
									type="button"
									class="ud-option sl-call"
									class:good={chosen}
									class:wrong={isWrong}
									data-option={option}
									data-index={index}
									data-correct={option === current.answer}
									disabled={feedback !== null}
									aria-label={`${DIRECTION_ARROW[option]} ${labelFor(option)}`}
									onclick={() => answer(option)}
								>
									<span class="ud-option-arrow" aria-hidden="true">{DIRECTION_ARROW[option]}</span>
									<span class="ud-option-label">{labelFor(option)}</span>
									{#if chosen}
										<span class="ud-chip sl-chip" data-option={option}>
											{DIRECTION_ARROW[option]}
											{labelFor(option)}
										</span>
										{@render sparks('sl')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Sorting Garden ───────────────────────────────────── -->
				<div
					class="ud-stage sg-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-label={labelFor(current.answer)}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ud-scene sg-scene">
							<span class="sg-sun" aria-hidden="true"></span>
							<span class="sg-cloud sg-cloud-1" aria-hidden="true"></span>
							<span class="sg-cloud sg-cloud-2" aria-hidden="true"></span>
							<span class="sg-butterfly sg-butterfly-1" aria-hidden="true"></span>
							<span class="sg-butterfly sg-butterfly-2" aria-hidden="true"></span>
							<span class="sg-grass" aria-hidden="true"></span>
							<div class="sg-post" aria-hidden="true">
								<span class="sg-post-cap"></span>
								<span class="sg-post-wood"></span>
							</div>
							<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
							<div
								class="sg-card"
								class:good={correct}
								class:dragging
								class:hover={dragHover !== null}
								data-hover={dragHover ?? ''}
								data-dragging={dragging ? 'true' : 'false'}
								style={`--dx:${dragX}px; --dy:${dragY}px;`}
								role="img"
								aria-label={`${m.updown_prompt()} ${labelFor(current.answer)}`}
								onpointerdown={onCardPointerDown}
								onpointermove={onCardPointerMove}
								onpointerup={onCardPointerUp}
								onpointercancel={onCardPointerCancel}
								onlostpointercapture={onCardLostCapture}
							>
								<span class="sg-card-art"><UpDownArt scene={current.scene} /></span>
							</div>
							<div class="sg-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<span class="sg-flower sg-flower-1" aria-hidden="true"></span>
							<span class="sg-flower sg-flower-2" aria-hidden="true"></span>
							<span class="sg-flower sg-flower-3" aria-hidden="true"></span>
						</div>
						<div class="ud-controls sg-controls" role="group" aria-label={m.updown_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								{@const isWrong = wrongActive && wrongValue === option}
								<button
									type="button"
									class="ud-option sg-option sg-basket sg-basket-{option}"
									class:good={chosen}
									class:wrong={isWrong}
									class:drag-over={dragging && dragHover === option}
									data-option={option}
									data-index={index}
									data-correct={option === current.answer}
									disabled={feedback !== null}
									aria-label={`${DIRECTION_ARROW[option]} ${labelFor(option)}`}
									onclick={() => answer(option)}
								>
									<span class="sg-basket-rim" aria-hidden="true"></span>
									<span class="sg-basket-arrow ud-option-arrow" aria-hidden="true">
										{DIRECTION_ARROW[option]}
									</span>
									<span class="sg-basket-label ud-option-label">{labelFor(option)}</span>
									<span class="sg-basket-weave" aria-hidden="true"></span>
									{#if chosen}
										<span class="ud-chip sg-chip" data-option={option}>
											{DIRECTION_ARROW[option]}
											{labelFor(option)}
										</span>
										{@render sparks('sg')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Direction Dial ───────────────────────────────────── -->
				<div
					class="ud-stage dd-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-label={labelFor(current.answer)}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ud-scene dd-scene">
							<span class="dd-glow" aria-hidden="true"></span>
							<span class="dd-sparkle dd-sparkle-1" aria-hidden="true"></span>
							<span class="dd-sparkle dd-sparkle-2" aria-hidden="true"></span>
							<div class="dd-dial" aria-hidden="true">
								<span class="dd-ticks">
									{#each TICKS as tick (tick)}
										<i style={`--a:${tick * 30}deg`}></i>
									{/each}
								</span>
								<span class="dd-ring"></span>
								<span class="dd-window">
									<span class="dd-window-art"><UpDownArt scene={current.scene} /></span>
								</span>
								<span class="dd-needle-wrap">
									<span
										class="dd-needle"
										class:point-up={correct && picked === 'up'}
										class:point-down={correct && picked === 'down'}
									></span>
								</span>
								<span class="dd-hub"></span>
								<span class="dd-mark dd-mark-up">▲</span>
								<span class="dd-mark dd-mark-down">▼</span>
							</div>
							<div class="dd-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
						<div class="ud-controls dd-controls" role="group" aria-label={m.updown_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								{@const isWrong = wrongActive && wrongValue === option}
								<button
									type="button"
									class="ud-option dd-pad"
									class:good={chosen}
									class:wrong={isWrong}
									data-option={option}
									data-index={index}
									data-correct={option === current.answer}
									disabled={feedback !== null}
									aria-label={`${DIRECTION_ARROW[option]} ${labelFor(option)}`}
									onclick={() => answer(option)}
								>
									<span class="ud-option-arrow dd-pad-arrow" aria-hidden="true">
										{DIRECTION_ARROW[option]}
									</span>
									<span class="ud-option-label">{labelFor(option)}</span>
									{#if chosen}
										<span class="ud-chip dd-chip" data-option={option}>
											{DIRECTION_ARROW[option]}
											{labelFor(option)}
										</span>
										{@render sparks('dd')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback ud-feedback"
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
					<dt>Prompt</dt>
					<dd data-state="prompt">{m.updown_prompt()}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Up or down">
		<h2>
			Shared art reused
			<small>
				Six existing <code>UpDownArt</code> scenes, shared <code>BunnyFace</code> (<code>
					face.happy
				</code>),
				<code>Confetti</code> and the approved apple + watermelon stickers in the win card — no new art
				keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each SCENES as scene, index (scene)}
				<figure class="cue-item" data-kind="scene" data-scene={scene}>
					<span class="cue-art cue-art-scene"><UpDownArt {scene} /></span>
					<figcaption>
						<code>{scene}</code>
						<small class="cue-dir">{SCENE_ANSWER[scene]}</small>
						<small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-kind="bunny">
				<span class="cue-art cue-art-bunny"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption>
					<code>bunny.face-happy</code>
					<small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-kind="sticker" data-sticker="apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption>
					<code>fruit.apple</code>
					<small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-kind="sticker" data-sticker="watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" i={2} /></span>
				<figcaption>
					<code>fruit.watermelon</code>
					<small class="cue-shared">shared</small>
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

	.ud-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.ud-pips .ud-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.ud-pips .ud-pip.full {
		transform: scale(1.12);
	}

	.ud-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.55rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.ud-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.ud-helper {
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

	.ud-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.ud-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared stage + options ───────────────────────────────────────────── */
	.ud-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
		background: #fffaf0;
	}

	.ud-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.ud-scene {
		position: relative;
		height: 17.5rem;
		overflow: hidden;
	}

	.ud-controls {
		position: relative;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: clamp(0.45rem, 1.6vw, 0.85rem);
		align-items: stretch;
		padding: 0.8rem 0.85rem 0.95rem;
	}

	.ud-option {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		min-height: 3.4rem;
		padding: 0.55rem 0.8rem;
		border-radius: 1.15rem;
		border: 2px solid #ecd9bd;
		background: #fffdf7;
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
	}

	.ud-option:disabled {
		cursor: default;
	}

	.ud-option-arrow {
		display: grid;
		place-items: center;
		flex: none;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 999px;
		background: #f7ead4;
		color: #b4651a;
		font-size: 1.3rem;
		font-weight: 800;
		line-height: 1;
		transition:
			background-color 160ms ease,
			color 160ms ease;
	}

	.ud-option-label {
		font-size: 1.25rem;
		font-weight: 800;
		line-height: 1.1;
	}

	.ud-option.good {
		z-index: 5;
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.5rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: ud-option-pop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ud-option.good .ud-option-arrow {
		background: #f5a623;
		color: #ffffff;
	}

	.ud-option.wrong {
		z-index: 5;
		border-color: #e4574f;
		background: #fdeceb;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: ud-wobble 420ms ease-in-out 1;
	}

	.ud-option.wrong .ud-option-arrow {
		background: #e4574f;
		color: #ffffff;
	}

	@keyframes ud-option-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.35rem) scale(1.05);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01);
		}
		100% {
			transform: translateY(-0.08rem) scale(1.03);
		}
	}

	@keyframes ud-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(1.5deg);
		}
	}

	.ud-chip {
		position: absolute;
		left: 50%;
		bottom: calc(100% + 0.3rem);
		transform: translateX(-50%);
		z-index: 7;
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
		padding: 0.16rem 0.56rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.74rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow:
			0 0.18rem 0.4rem rgba(140, 90, 20, 0.24),
			0 0 0 2px #fffdf7;
		pointer-events: none;
		animation: ud-chip-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes ud-chip-pop {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(0.3rem) scale(0.65);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	.ud-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.ud-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: ud-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.ud-spark:nth-child(2n) {
		background: #ffd166;
	}

	.ud-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes ud-spark-fly {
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

	.ud-feedback {
		margin-bottom: 0.1rem;
	}

	.sl-bunny :global(svg),
	.sg-bunny :global(svg),
	.dd-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	@keyframes ud-bunny-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		36% {
			transform: translateY(-0.7rem) scale(1.06);
		}
		68% {
			transform: translateY(0.05rem) scale(0.99);
		}
		100% {
			transform: translateY(-0.08rem) scale(1.02);
		}
	}

	/* ── A — Sky Lift ─────────────────────────────────────────────────────── */
	.sl-scene {
		background: linear-gradient(180deg, #b9e2f8 0%, #e9f7ff 54%, #fdf6e6 70%, #d8efc8 100%);
	}

	.sl-sun {
		position: absolute;
		top: 0.9rem;
		right: 1.5rem;
		width: 3.4rem;
		height: 3.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff3b0, #f7c948 68%, #f0b429);
		box-shadow: 0 0 1.4rem rgba(247, 201, 72, 0.6);
		animation: sl-sun-pulse 4.2s ease-in-out infinite;
	}

	.sl-cloud {
		position: absolute;
		height: 1.5rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.92);
		animation: sl-cloud-drift 7s ease-in-out infinite;
	}

	.sl-cloud::before,
	.sl-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.95);
	}

	.sl-cloud-1 {
		top: 1.5rem;
		left: 8%;
		width: 4.6rem;
	}

	.sl-cloud-2 {
		top: 3.4rem;
		right: 12%;
		width: 3.6rem;
		animation-delay: -2.4s;
	}

	.sl-cloud-3 {
		top: 1.1rem;
		left: 58%;
		width: 3rem;
		opacity: 0.8;
		animation-delay: -4.1s;
	}

	.sl-cloud::before {
		width: 1.9rem;
		height: 1.9rem;
		top: -0.7rem;
		left: 0.7rem;
	}

	.sl-cloud::after {
		width: 1.3rem;
		height: 1.3rem;
		top: -0.45rem;
		right: 0.7rem;
	}

	.sl-hill {
		position: absolute;
		bottom: -2.6rem;
		border-radius: 50%;
		background: #9fd58f;
	}

	.sl-hill-1 {
		left: -3rem;
		width: 14rem;
		height: 6.5rem;
	}

	.sl-hill-2 {
		right: -3.5rem;
		width: 16rem;
		height: 7rem;
		background: #8cc97f;
	}

	.sl-tower {
		position: absolute;
		left: 50%;
		bottom: 0;
		transform: translateX(-50%);
		width: 9.2rem;
		height: 15.2rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		z-index: 2;
	}

	.sl-roof {
		position: relative;
		flex: none;
		width: 6.4rem;
		height: 1.15rem;
		border-radius: 1rem 1rem 0.3rem 0.3rem;
		background: linear-gradient(180deg, #ee6a61, #d54b43);
		border: 2px solid #b93a34;
		z-index: 3;
	}

	.sl-roof::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.85rem;
		width: 0.2rem;
		height: 0.8rem;
		background: #b93a34;
		transform: translateX(-50%);
	}

	.sl-roof::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -1.05rem;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #f5a623;
		transform: translateX(-50%);
		box-shadow: 0 0 0 2px #b93a34;
	}

	.sl-shaft {
		position: relative;
		flex: 1;
		width: 7.4rem;
		border-radius: 0.85rem 0.85rem 0.35rem 0.35rem;
		border: 3px solid #c9a06a;
		border-top: none;
		background: linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.62),
			rgba(206, 233, 247, 0.5) 32%,
			rgba(255, 255, 255, 0.6) 64%,
			rgba(206, 233, 247, 0.45)
		);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.5),
			0 0.4rem 0.8rem rgba(90, 120, 140, 0.18);
		overflow: hidden;
	}

	.sl-cable {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 72%;
		background: #8a6a4a;
		transform: translateX(-50%);
		z-index: 1;
	}

	.sl-pulley {
		position: absolute;
		left: 50%;
		top: 0.55rem;
		width: 2.15rem;
		height: 2.15rem;
		margin-left: -1.075rem;
		border-radius: 50%;
		border: 2px solid #8a5a2a;
		background: conic-gradient(#f5a623 0 25%, #c4841a 0 50%, #f5a623 0 75%, #c4841a 0);
		display: grid;
		place-items: center;
		z-index: 4;
		animation: sl-pulley-spin 4.6s linear infinite;
	}

	.sl-pulley i {
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: #fff7ec;
		border: 2px solid #8a5a2a;
	}

	.sl-rail {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 3px;
		background: repeating-linear-gradient(180deg, #b98a54 0 0.5rem, transparent 0.5rem 1rem);
		opacity: 0.8;
		z-index: 2;
	}

	.sl-rail-l {
		left: 0.55rem;
	}

	.sl-rail-r {
		right: 0.55rem;
	}

	.sl-floor {
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		height: 2px;
		background: rgba(122, 90, 50, 0.38);
		z-index: 2;
	}

	.sl-floor-1 {
		top: 30%;
	}

	.sl-floor-2 {
		top: 55%;
	}

	.sl-floor-3 {
		top: 80%;
	}

	.sl-base {
		flex: none;
		width: 8.8rem;
		height: 0.95rem;
		margin-top: -2px;
		border-radius: 0.3rem 0.3rem 0.85rem 0.85rem;
		background: linear-gradient(180deg, #c9a06a, #a57a45);
		border: 2px solid #8a5a2a;
		z-index: 3;
	}

	.sl-car {
		position: absolute;
		left: 50%;
		top: 43%;
		width: 5.4rem;
		height: 5.4rem;
		margin-left: -2.7rem;
		margin-top: -2.7rem;
		z-index: 5;
		padding: 0.24rem;
		border-radius: 1.1rem;
		border: 3px solid #f5a623;
		background: #fffdf7;
		box-shadow: 0 0.35rem 0.8rem rgba(80, 60, 20, 0.26);
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.sl-car-glass {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 0.7rem;
		overflow: hidden;
	}

	.sl-car-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sl-car-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sl-car.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.34),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.24);
		animation: sl-car-pop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sl-car.good.go-up {
		animation: sl-car-up 920ms cubic-bezier(0.3, 1.15, 0.5, 1) both;
	}

	.sl-car.good.go-down {
		animation: sl-car-down 920ms cubic-bezier(0.3, 1.15, 0.5, 1) both;
	}

	.sl-car.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.28);
		animation: sl-wobble 420ms ease-in-out 1;
	}

	@keyframes sl-car-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.3rem) scale(1.05);
		}
		100% {
			transform: translateY(0) scale(1.03);
		}
	}

	@keyframes sl-car-up {
		0% {
			transform: translateY(0) scale(1);
		}
		28% {
			transform: translateY(-0.4rem) scale(1.05);
		}
		100% {
			transform: translateY(-4.4rem) scale(1);
		}
	}

	@keyframes sl-car-down {
		0% {
			transform: translateY(0) scale(1);
		}
		28% {
			transform: translateY(0.4rem) scale(1.05);
		}
		100% {
			transform: translateY(4.2rem) scale(1);
		}
	}

	@keyframes sl-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-5deg);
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

	.sl-bunny {
		position: absolute;
		left: calc(50% + 5rem);
		bottom: 0.7rem;
		width: 4.4rem;
		height: 4.4rem;
		z-index: 6;
		filter: drop-shadow(0 0.2rem 0.25rem rgba(80, 50, 20, 0.22));
	}

	.sl-bunny.hop,
	.sg-bunny.hop,
	.dd-bunny.hop {
		animation: ud-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes sl-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			box-shadow: 0 0 1.4rem rgba(247, 201, 72, 0.55);
		}
		50% {
			transform: scale(1.07);
			box-shadow: 0 0 2rem rgba(247, 201, 72, 0.8);
		}
	}

	@keyframes sl-cloud-drift {
		0%,
		100% {
			transform: translateX(0);
		}
		50% {
			transform: translateX(1.1rem);
		}
	}

	@keyframes sl-pulley-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	.sl-call {
		background: linear-gradient(180deg, #fffdf7, #fff4df);
		border-color: #e3c99f;
		box-shadow: 0 0.25rem 0 #e3c99f;
	}

	.sl-call .ud-option-arrow {
		background: #fff1d6;
		border: 2px solid #ecd3a8;
	}

	.sl-call[data-option='up'] .ud-option-arrow {
		background: #e3f2fd;
		border-color: #b9d9ee;
		color: #2f6f9e;
	}

	.sl-call.good {
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.5rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
	}

	.sl-call.good .ud-option-arrow {
		background: #f5a623;
		border-color: #f5a623;
		color: #ffffff;
	}

	/* ── B — Sorting Garden ───────────────────────────────────────────────── */
	.sg-scene {
		background: linear-gradient(180deg, #c5e9fb 0%, #eff9ff 48%, #cdeec6 64%, #a9dd9c 100%);
	}

	.sg-sun {
		position: absolute;
		top: 0.9rem;
		right: 1.3rem;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff3b0, #f7c948 68%, #f0b429);
		box-shadow: 0 0 1.4rem rgba(247, 201, 72, 0.6);
		animation: sg-sun-pulse 4.4s ease-in-out infinite;
	}

	.sg-cloud {
		position: absolute;
		height: 1.4rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.92);
		animation: sg-cloud-drift 7.6s ease-in-out infinite;
	}

	.sg-cloud::before,
	.sg-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.95);
	}

	.sg-cloud-1 {
		top: 1.4rem;
		left: 7%;
		width: 4.3rem;
	}

	.sg-cloud-2 {
		top: 3.7rem;
		right: 16%;
		width: 3.4rem;
		animation-delay: -2.8s;
	}

	.sg-cloud::before {
		width: 1.8rem;
		height: 1.8rem;
		top: -0.65rem;
		left: 0.65rem;
	}

	.sg-cloud::after {
		width: 1.2rem;
		height: 1.2rem;
		top: -0.4rem;
		right: 0.65rem;
	}

	.sg-butterfly,
	.sl-cloud,
	.sg-cloud {
		pointer-events: none;
	}

	.sg-butterfly {
		position: absolute;
		width: 0.95rem;
		height: 0.8rem;
		z-index: 3;
		animation: sg-butterfly-flutter 2.6s ease-in-out infinite;
	}

	.sg-butterfly::before,
	.sg-butterfly::after {
		content: '';
		position: absolute;
		width: 0.56rem;
		height: 0.66rem;
		border-radius: 60% 60% 55% 55%;
		background: #f4a3a3;
	}

	.sg-butterfly::before {
		left: -0.08rem;
		transform-origin: 100% 50%;
		animation: sg-wing-left 0.42s ease-in-out infinite alternate;
	}

	.sg-butterfly::after {
		right: -0.08rem;
		transform-origin: 0 50%;
		background: #f7c948;
		animation: sg-wing-right 0.42s ease-in-out infinite alternate;
	}

	.sg-butterfly-1 {
		top: 2.5rem;
		left: 16%;
	}

	.sg-butterfly-2 {
		top: 5.2rem;
		right: 14%;
		animation-delay: -1.3s;
	}

	.sg-butterfly-2::before {
		background: #9fd0f0;
	}

	.sg-butterfly-2::after {
		background: #f4a3a3;
	}

	.sg-grass {
		position: absolute;
		left: -8%;
		right: -8%;
		bottom: -1.8rem;
		height: 3.6rem;
		border-radius: 50%;
		background: #93d186;
		box-shadow: 0 -0.25rem 0 #a9dd9c inset;
		z-index: 1;
	}

	.sg-post {
		position: absolute;
		left: 50%;
		bottom: 1.5rem;
		transform: translateX(-50%);
		width: 5.6rem;
		height: 10.4rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		z-index: 2;
	}

	.sg-post-cap {
		flex: none;
		width: 5.9rem;
		height: 0.95rem;
		margin-bottom: -0.25rem;
		border-radius: 0.75rem;
		background: linear-gradient(180deg, #d4ad78, #bb8f57);
		border: 2px solid #8a5a2a;
		z-index: 2;
	}

	.sg-post-wood {
		flex: 1;
		width: 1rem;
		border-radius: 0 0 0.4rem 0.4rem;
		border: 2px solid #8a5a2a;
		border-top: none;
		background: repeating-linear-gradient(180deg, #b98a54 0 1.1rem, #a97a45 1.1rem 1.28rem);
	}

	.sg-card {
		position: absolute;
		left: 50%;
		top: 2.3rem;
		width: 8.1rem;
		height: 8.1rem;
		padding: 0.42rem;
		border-radius: 1.2rem;
		border: 3px solid #c9a06a;
		background: #fffdf7;
		box-shadow: 0 0.5rem 1rem rgba(90, 60, 20, 0.24);
		transform: translate(calc(-50% + var(--dx, 0px)), var(--dy, 0px));
		z-index: 4;
		cursor: grab;
		touch-action: none;
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease;
		will-change: transform;
	}

	.sg-card::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.5rem;
		width: 2.5rem;
		height: 0.8rem;
		border-radius: 0.22rem;
		background: rgba(245, 200, 120, 0.9);
		border: 1px solid rgba(180, 130, 60, 0.45);
		transform: translateX(-50%) rotate(-2deg);
		box-shadow: 0 0.1rem 0.2rem rgba(90, 60, 20, 0.18);
		pointer-events: none;
	}

	.sg-card.dragging {
		cursor: grabbing;
		z-index: 8;
		box-shadow: 0 0.9rem 1.5rem rgba(90, 60, 20, 0.32);
	}

	.sg-card.hover {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.3),
			0 0.6rem 1rem rgba(140, 90, 20, 0.24);
	}

	.sg-card.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 1rem rgba(140, 90, 20, 0.22);
		animation: sg-card-pop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes sg-card-pop {
		0% {
			transform: translate(-50%, 0) scale(1) rotate(0deg);
		}
		38% {
			transform: translate(-50%, -0.45rem) scale(1.06) rotate(-2deg);
		}
		100% {
			transform: translate(-50%, -0.1rem) scale(1.03) rotate(0deg);
		}
	}

	.sg-card-art {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 0.85rem;
		overflow: hidden;
		pointer-events: none;
	}

	.sg-card-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sg-bunny {
		position: absolute;
		right: 1rem;
		bottom: 0.55rem;
		width: 4.4rem;
		height: 4.4rem;
		z-index: 5;
		filter: drop-shadow(0 0.2rem 0.25rem rgba(80, 50, 20, 0.22));
	}

	.sg-flower {
		position: absolute;
		bottom: 1.1rem;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: #f4a3a3;
		border: 2px solid #fffdf7;
		box-shadow:
			0.32rem 0.12rem 0 -0.05rem #f4a3a3,
			-0.3rem 0.12rem 0 -0.05rem #f4a3a3;
		z-index: 3;
		transform-origin: 50% 150%;
		animation: sg-flower-sway 3.2s ease-in-out infinite;
	}

	.sg-flower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 100%;
		width: 2px;
		height: 1.25rem;
		margin-left: -1px;
		background: #4f9a55;
		z-index: -1;
	}

	.sg-flower-1 {
		left: 8%;
	}

	.sg-flower-2 {
		left: 23%;
		bottom: 0.8rem;
		background: #f7c948;
		box-shadow:
			0.32rem 0.12rem 0 -0.05rem #f7c948,
			-0.3rem 0.12rem 0 -0.05rem #f7c948;
		animation-delay: -1.1s;
	}

	.sg-flower-3 {
		right: 20%;
		bottom: 0.9rem;
		background: #fffdf7;
		box-shadow:
			0.32rem 0.12rem 0 -0.05rem #fffdf7,
			-0.3rem 0.12rem 0 -0.05rem #fffdf7;
		animation-delay: -2.2s;
	}

	@keyframes sg-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			box-shadow: 0 0 1.4rem rgba(247, 201, 72, 0.55);
		}
		50% {
			transform: scale(1.07);
			box-shadow: 0 0 2rem rgba(247, 201, 72, 0.8);
		}
	}

	@keyframes sg-cloud-drift {
		0%,
		100% {
			transform: translateX(0);
		}
		50% {
			transform: translateX(-1.2rem);
		}
	}

	@keyframes sg-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-4deg);
		}
		35% {
			transform: translate(0.7rem, -0.6rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.4rem, -0.9rem) rotate(-3deg);
		}
	}

	@keyframes sg-wing-left {
		from {
			transform: scaleY(1) rotate(0deg);
		}
		to {
			transform: scaleY(0.55) rotate(-12deg);
		}
	}

	@keyframes sg-wing-right {
		from {
			transform: scaleY(1) rotate(0deg);
		}
		to {
			transform: scaleY(0.55) rotate(12deg);
		}
	}

	@keyframes sg-flower-sway {
		0%,
		100% {
			transform: rotate(-5deg);
		}
		50% {
			transform: rotate(6deg);
		}
	}

	.sg-basket {
		flex-direction: column;
		gap: 0.14rem;
		padding: 0.58rem 0.7rem 1.18rem;
		border-radius: 1rem 1rem 1.5rem 1.5rem;
		border-color: #d9bb8f;
		background: linear-gradient(180deg, #fffaf0, #fff1d8);
		box-shadow: 0 0.25rem 0 #d9bb8f;
	}

	.sg-basket-down {
		border-color: #a9cfa0;
		background: linear-gradient(180deg, #f6fcf2, #e2f3dc);
		box-shadow: 0 0.25rem 0 #a9cfa0;
	}

	.sg-basket-rim {
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		top: -0.34rem;
		height: 0.5rem;
		border-radius: 999px;
		background: #c9a06a;
		box-shadow: 0 0.12rem 0 rgba(120, 80, 30, 0.3);
		pointer-events: none;
	}

	.sg-basket-down .sg-basket-rim {
		background: #86b97a;
	}

	.sg-basket .sg-basket-arrow {
		width: 2.1rem;
		height: 2.1rem;
	}

	.sg-basket-down .sg-basket-arrow {
		background: #e4f3df;
		border-color: #b7d8ae;
		color: #3f7a3b;
	}

	.sg-basket-weave {
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		bottom: 0.26rem;
		height: 0.44rem;
		border-radius: 0.35rem 0.35rem 0.9rem 0.9rem;
		background: repeating-linear-gradient(90deg, #c9a06a 0 0.5rem, #b18a55 0.5rem 1rem);
		opacity: 0.85;
		pointer-events: none;
	}

	.sg-basket-down .sg-basket-weave {
		background: repeating-linear-gradient(90deg, #86b97a 0 0.5rem, #6ea364 0.5rem 1rem);
	}

	.sg-basket.drag-over {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.2rem #f5a623,
			0 0 0 0.4rem rgba(245, 166, 35, 0.28);
		transform: translateY(-0.14rem);
	}

	.sg-basket.good {
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.5rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
	}

	.sg-basket.good .ud-option-arrow {
		background: #f5a623;
		border-color: #f5a623;
		color: #ffffff;
	}

	/* ── C — Direction Dial ──────────────────────────────────────────────── */
	.dd-scene {
		--dial-r: 4.9rem;
		background:
			radial-gradient(circle at 50% 48%, #fffdf4 0 30%, transparent 62%),
			linear-gradient(180deg, #d7efe6 0%, #eef9f2 55%, #f6ecd6 100%);
	}

	.dd-glow {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 15rem;
		height: 15rem;
		margin-left: -7.5rem;
		margin-top: -7.5rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(245, 166, 35, 0.26), rgba(245, 166, 35, 0) 68%);
		animation: dd-glow-pulse 4.2s ease-in-out infinite;
	}

	.dd-sparkle {
		position: absolute;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: #f7c948;
		box-shadow: 0 0 0 0.22rem rgba(247, 201, 72, 0.28);
		z-index: 2;
		animation: dd-sparkle-twinkle 2.6s ease-in-out infinite;
	}

	.dd-sparkle-1 {
		top: 2.2rem;
		left: 22%;
	}

	.dd-sparkle-2 {
		top: 4.1rem;
		right: 20%;
		width: 0.5rem;
		height: 0.5rem;
		background: #9fd0f0;
		box-shadow: 0 0 0 0.18rem rgba(159, 208, 240, 0.3);
		animation-delay: -1.3s;
	}

	.dd-dial {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 11rem;
		height: 11rem;
		margin-left: -5.5rem;
		margin-top: -5.5rem;
		z-index: 3;
	}

	.dd-ticks {
		position: absolute;
		inset: 0;
	}

	.dd-ticks i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.2rem;
		height: 0.55rem;
		border-radius: 999px;
		background: #c9a06a;
		transform: translate(-50%, -50%) rotate(var(--a)) translateY(calc(var(--dial-r) * -1));
	}

	.dd-ticks i:nth-child(3n + 1) {
		background: #b4651a;
	}

	.dd-ring {
		position: absolute;
		inset: 0.62rem;
		border-radius: 50%;
		border: 3px solid #c9a06a;
		background:
			conic-gradient(
				from 0deg,
				rgba(245, 166, 35, 0.14),
				rgba(255, 255, 255, 0.5),
				rgba(245, 166, 35, 0.14)
			),
			#fffdf7;
		box-shadow:
			inset 0 0 0 0.38rem #f6e7cd,
			inset 0 0 0 0.46rem #e0c08a,
			0 0.5rem 1rem rgba(90, 70, 20, 0.2);
	}

	.dd-window {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 6.1rem;
		height: 6.1rem;
		margin-left: -3.05rem;
		margin-top: -3.05rem;
		border-radius: 50%;
		border: 3px solid #b98a54;
		background: #b8dcf0;
		overflow: hidden;
		box-shadow: 0 0.2rem 0.5rem rgba(90, 60, 20, 0.24);
		z-index: 2;
	}

	.dd-window-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dd-window-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dd-needle-wrap {
		position: absolute;
		inset: 0;
		z-index: 4;
		transform-origin: 50% 50%;
		animation: dd-needle-sway 3.6s ease-in-out infinite;
	}

	.dd-needle {
		position: absolute;
		left: 50%;
		top: 0.95rem;
		width: 0.34rem;
		height: 4.55rem;
		margin-left: -0.17rem;
		border-radius: 999px 999px 0.2rem 0.2rem;
		background: linear-gradient(180deg, #e4574f, #c43e37);
		box-shadow: 0 0 0 2px #fffdf7;
		transform-origin: 50% 100%;
		transform: rotate(0deg);
		transition: transform 380ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.dd-needle::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.5rem;
		margin-left: -0.34rem;
		border-left: 0.34rem solid transparent;
		border-right: 0.34rem solid transparent;
		border-bottom: 0.6rem solid #e4574f;
	}

	.dd-needle.point-up {
		transform: rotate(0deg);
	}

	.dd-needle.point-down {
		transform: rotate(180deg);
	}

	.dd-hub {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 1.25rem;
		height: 1.25rem;
		margin-left: -0.625rem;
		margin-top: -0.625rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #ffe08a, #f5a623 62%, #c4841a);
		border: 2px solid #8a5a2a;
		z-index: 5;
	}

	.dd-mark {
		position: absolute;
		left: 50%;
		font-size: 0.62rem;
		line-height: 1;
		color: #b4651a;
		z-index: 5;
	}

	.dd-mark-up {
		top: -0.2rem;
		transform: translateX(-50%);
	}

	.dd-mark-down {
		bottom: -0.2rem;
		transform: translateX(-50%) rotate(180deg);
	}

	.dd-bunny {
		position: absolute;
		right: 0.9rem;
		bottom: 0.5rem;
		width: 4.4rem;
		height: 4.4rem;
		z-index: 5;
		filter: drop-shadow(0 0.2rem 0.25rem rgba(80, 50, 20, 0.22));
	}

	@keyframes dd-glow-pulse {
		0%,
		100% {
			opacity: 0.7;
			transform: scale(0.96);
		}
		50% {
			opacity: 1;
			transform: scale(1.05);
		}
	}

	@keyframes dd-sparkle-twinkle {
		0%,
		100% {
			opacity: 0.45;
			transform: scale(0.8);
		}
		50% {
			opacity: 1;
			transform: scale(1.15);
		}
	}

	@keyframes dd-needle-sway {
		0%,
		100% {
			transform: rotate(-5deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	.dd-pad {
		background: linear-gradient(180deg, #fffaf0, #f9ecd4);
		border-color: #d9bb8f;
		box-shadow: 0 0.25rem 0 #d9bb8f;
		min-height: 3.6rem;
	}

	.dd-pad .ud-option-arrow {
		width: 2.2rem;
		height: 2.2rem;
		background: #fff1d6;
		border: 2px solid #ecd3a8;
	}

	.dd-pad[data-option='up'] .ud-option-arrow {
		background: #e3f2fd;
		border-color: #b9d9ee;
		color: #2f6f9e;
	}

	.dd-pad.good .ud-option-arrow {
		background: #f5a623;
		border-color: #f5a623;
		color: #ffffff;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.ud-win-scene {
		display: flex;
		justify-content: center;
		gap: 0.5rem;
		margin-bottom: 0.5rem;
	}

	.ud-win-scene span {
		display: block;
		width: 3.6rem;
		height: 3.6rem;
		border-radius: 0.9rem;
		overflow: hidden;
		box-shadow: 0 0.25rem 0.5rem rgba(140, 90, 20, 0.18);
	}

	.ud-win-scene :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ud-win-art {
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

	.ud-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.ud-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ud-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.ud-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.ud-done-title {
		margin: 0 0 0.2rem;
		font-size: 1.55rem;
	}

	.ud-done-cheer {
		margin: 0 0 0.12rem;
		font-weight: 800;
		color: #b4651a;
	}

	.ud-done-sub {
		margin: 0 0 0.55rem;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}

	.ud-replay {
		margin-top: 0.15rem;
	}

	/* ── State panel ──────────────────────────────────────────────────────── */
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
		flex: none;
		color: var(--ink-soft);
	}

	.proto-state dd {
		margin: 0;
		font-weight: 700;
		text-align: right;
		word-break: break-word;
		min-width: 0;
	}

	.proto-reset {
		width: 100%;
		margin-top: 0.7rem;
	}

	/* ── Shared art tray ──────────────────────────────────────────────────── */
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

	.cue-art-bunny {
		background: #eef7ee;
	}

	.cue-item figcaption {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.15rem 0.25rem;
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

	.cue-item figcaption .cue-dir {
		padding: 0.04rem 0.32rem;
		border-radius: 999px;
		background: #fff1d6;
		border: 1px solid #ecd3a8;
		color: #8f5a1e;
		font-size: 0.56rem;
		font-weight: 800;
		text-transform: uppercase;
	}

	/* ── Dev switcher ─────────────────────────────────────────────────────── */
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

	/* ── Responsive ───────────────────────────────────────────────────────── */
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

		.ud-prompt {
			font-size: 1.32rem;
		}

		.ud-helper {
			font-size: 0.84rem;
		}

		.ud-stage {
			border-radius: 1.15rem;
		}

		.ud-scene {
			height: 15.4rem;
		}

		.ud-controls {
			padding: 0.7rem 0.6rem 0.8rem;
			gap: 0.45rem;
		}

		.ud-option {
			padding: 0.5rem 0.45rem;
			gap: 0.35rem;
			min-height: 3.3rem;
		}

		.ud-option-arrow {
			width: 1.9rem;
			height: 1.9rem;
			font-size: 1.15rem;
		}

		.ud-option-label {
			font-size: 1.1rem;
		}

		.ud-chip {
			font-size: 0.66rem;
			padding: 0.12rem 0.4rem;
		}

		.sl-tower {
			width: 8.2rem;
			height: 13.4rem;
		}

		.sl-shaft {
			width: 6.6rem;
		}

		.sl-base {
			width: 7.8rem;
		}

		.sl-car {
			width: 4.9rem;
			height: 4.9rem;
			margin-left: -2.45rem;
			margin-top: -2.45rem;
		}

		.sl-bunny {
			left: auto;
			right: 0.5rem;
			bottom: 0.5rem;
			width: 3.6rem;
			height: 3.6rem;
		}

		.sl-cloud-1 {
			left: 3%;
		}

		.sl-sun {
			top: 0.6rem;
			right: 0.8rem;
			width: 2.8rem;
			height: 2.8rem;
		}

		.sg-post {
			height: 9.4rem;
			bottom: 1.3rem;
		}

		.sg-card {
			top: 1.9rem;
			width: 7rem;
			height: 7rem;
			border-radius: 1rem;
		}

		.sg-card-art {
			border-radius: 0.7rem;
		}

		.sg-bunny {
			right: 0.45rem;
			bottom: 0.45rem;
			width: 3.5rem;
			height: 3.5rem;
		}

		.sg-sun {
			top: 0.6rem;
			right: 0.8rem;
			width: 2.7rem;
			height: 2.7rem;
		}

		.sg-flower-2 {
			left: 14%;
		}

		.dd-scene {
			--dial-r: 4.25rem;
		}

		.dd-glow {
			width: 12.5rem;
			height: 12.5rem;
			margin-left: -6.25rem;
			margin-top: -6.25rem;
		}

		.dd-dial {
			width: 9.4rem;
			height: 9.4rem;
			margin-left: -4.7rem;
			margin-top: -4.7rem;
		}

		.dd-ring {
			inset: 0.52rem;
		}

		.dd-window {
			width: 5.2rem;
			height: 5.2rem;
			margin-left: -2.6rem;
			margin-top: -2.6rem;
		}

		.dd-needle {
			top: 0.8rem;
			height: 3.9rem;
		}

		.dd-bunny {
			right: 0.45rem;
			bottom: 0.4rem;
			width: 3.5rem;
			height: 3.5rem;
		}

		.ud-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.ud-win-scene span {
			width: 3rem;
			height: 3rem;
		}

		.ud-done-title {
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

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after {
			transition-duration: 0s !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.up-down-art .mover),
		.proto-shell :global(.up-down-art .flame),
		.sl-sun,
		.sl-cloud,
		.sl-pulley,
		.sl-car,
		.sl-car.good,
		.sl-car.wrong,
		.sl-bunny.hop,
		.sg-sun,
		.sg-cloud,
		.sg-butterfly,
		.sg-butterfly::before,
		.sg-butterfly::after,
		.sg-flower,
		.sg-card.good,
		.sg-bunny.hop,
		.dd-glow,
		.dd-sparkle,
		.dd-needle-wrap,
		.dd-bunny.hop,
		.ud-option,
		.ud-option.good,
		.ud-option.wrong,
		.ud-chip,
		.ud-burst,
		.ud-spark,
		.ud-win-art,
		.ud-win-cue :global(svg),
		.ud-win-scene :global(svg) {
			animation: none !important;
		}

		.ud-burst {
			display: none !important;
		}

		.ud-option.good,
		.ud-option.wrong,
		.sl-bunny.hop,
		.sg-bunny.hop,
		.dd-bunny.hop,
		.sl-car.good,
		.sl-car.wrong,
		.sg-card.good {
			transform: none !important;
		}

		.dd-needle {
			transition: none !important;
		}
	}
</style>
