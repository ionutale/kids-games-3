<script lang="ts">
	/**
	 * In, on, under — Sunny breakfast kitchen.
	 * A sunny morning kitchen: blue gingham valance and drapes, a sky window with sun,
	 * clouds and daisies, hanging copper pans, shelf jars with a herb pot, a steaming
	 * kettle and Bunny as chef. The round's picture sits on a recipe card; the round's
	 * allowed places are place mats (pot = in, table = on, under the stool = under).
	 * Drag the dish plate onto a mat — or just tap a mat. A right answer glows honey
	 * and green, moves the dish, sends 6 sparks, hops Bunny and holds the localized
	 * "Yes!" for 1040 ms while the pip waits empty, then fills and advances. A wrong
	 * answer turns coral, wobbles, shows the localized "Try again!" and locks the mats
	 * for 900 ms (misses counted, no fail state). Hints arrive after 20 s idle or
	 * "? Help": stage 1 explains the places, stage 2 highlights the answer.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_IN_ON_UNDER_LEVEL,
		IN_ON_UNDER_ROUNDS,
		getInOnUnderLevel,
		pickRounds,
		type InOnUnderId,
		type InOnUnderRound
	} from '#lib/in-on-under.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import LumiSun from '#lib/components/LumiSun.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const DRAG_START_PX = 6;

	const PLACE_ORDER: InOnUnderId[] = ['in', 'on', 'under'];
	const PLACE_ARROW: Record<InOnUnderId, string> = {
		in: '↘',
		on: '↑',
		under: '↓'
	};
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	interface DragState {
		startX: number;
		startY: number;
		x: number;
		y: number;
		moved: boolean;
		over: InOnUnderId | null;
	}

	/** Kitchen options for a round: only its allowed places, in pot/table/stool order. */
	function kitchenOptions(options: InOnUnderId[]): InOnUnderId[] {
		return PLACE_ORDER.filter((place) => options.includes(place));
	}

	let rounds = $state<InOnUnderRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: IN_ON_UNDER_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<InOnUnderId | null>(null);
	let dishMove = $state<{ dx: number; dy: number } | null>(null);
	let drag = $state<DragState | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getInOnUnderLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const lastRound = $derived(
		rounds !== null && rounds.length > 0 ? (rounds[rounds.length - 1] ?? null) : null
	);
	const spots = $derived(current ? kitchenOptions(current.options) : []);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);
	const activeDrop = $derived(drag?.over ?? null);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/in-on-under', { locale }));
	const nextHref = $derived(localizeHref(`/play/in-on-under/${levelNumber + 1}`, { locale }));

	function labelFor(value: InOnUnderId): string {
		if (value === 'in') return m.inonunder_in();
		if (value === 'on') return m.inonunder_on();
		return m.inonunder_under();
	}

	function clearIdleTimer(): void {
		if (idleTimer) {
			clearTimeout(idleTimer);
			idleTimer = null;
		}
	}
	function clearWrongTimer(): void {
		if (wrongTimer) {
			clearTimeout(wrongTimer);
			wrongTimer = null;
		}
	}
	function clearHoldTimer(): void {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = null;
		}
	}
	function clearRoundTimers(): void {
		clearWrongTimer();
		clearHoldTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}

	function poke(): void {
		clearIdleTimer();
		if (won) return;
		idleTimer = setTimeout(() => {
			idleTimer = null;
			if (alive && !won) idleHint = true;
		}, IDLE_MS);
	}

	function startRound(): void {
		clearRoundTimers();
		feedback = null;
		wrongValue = null;
		dishMove = null;
		drag = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}

	function startLevel(): void {
		if (!config) return;
		clearTimers();
		rounds = pickRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: IN_ON_UNDER_ROUNDS }, () => false);
		won = false;
		feedback = null;
		wrongValue = null;
		dishMove = null;
		drag = null;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: IN_ON_UNDER_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongValue = null;
		dishMove = null;
		drag = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['in-on-under'].cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config && syncedLevel !== levelNumber) {
			syncedLevel = levelNumber;
			syncLevel();
		}
	});

	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		window.addEventListener('pointermove', onWindowPointerMove);
		window.addEventListener('pointerup', onWindowPointerUp);
		window.addEventListener('pointercancel', onWindowPointerCancel);
		window.addEventListener('keydown', onWindowKeydown);
		return () => {
			query.removeEventListener('change', onChange);
			window.removeEventListener('pointermove', onWindowPointerMove);
			window.removeEventListener('pointerup', onWindowPointerUp);
			window.removeEventListener('pointercancel', onWindowPointerCancel);
			window.removeEventListener('keydown', onWindowKeydown);
		};
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	function askForHelp(): void {
		if (won || rounds === null || current === null || feedback !== null) return;
		manualHints += 1;
		poke();
	}

	/** Where the dish plate should land on the chosen mat (null under reduced motion). */
	function computeDishMove(value: InOnUnderId): { dx: number; dy: number } | null {
		if (reduced || typeof document === 'undefined') return null;
		const dish = document.querySelector('.iou-dish');
		const mat = document.querySelector(`.iou-mat[data-option="${value}"]`);
		if (!dish || !mat) return null;
		const d = dish.getBoundingClientRect();
		const t = mat.getBoundingClientRect();
		if (!d.width || !t.width) return null;
		return {
			dx: Math.round(t.left + t.width / 2 - (d.left + d.width / 2)),
			dy: Math.round(t.top + t.height * 0.36 - (d.top + d.height / 2))
		};
	}

	function answer(value: InOnUnderId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const roundAt = roundIndex;
		const last = roundAt + 1 >= IN_ON_UNDER_ROUNDS;
		drag = null;
		if (value === current.answer) {
			clearRoundTimers();
			wrongValue = null;
			dishMove = computeDishMove(value);
			feedback = 'correct';
			playSfx('correct');
			poke();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAt ? true : done));
				if (last) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'in-on-under', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
			misses += 1;
			wrongValue = value;
			feedback = 'wrong';
			playSfx('wrong');
			poke();
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongValue = null;
			}, WRONG_MS);
		}
	}

	// ── Dish drag → place mat ─────────────────────────────────────────────────
	function startDishDrag(event: PointerEvent): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		event.preventDefault();
		drag = {
			startX: event.clientX,
			startY: event.clientY,
			x: event.clientX,
			y: event.clientY,
			moved: false,
			over: null
		};
	}

	function dishSource(node: HTMLElement) {
		const down = (event: PointerEvent) => startDishDrag(event);
		node.addEventListener('pointerdown', down);
		return { destroy: () => node.removeEventListener('pointerdown', down) };
	}

	function onWindowPointerMove(event: PointerEvent): void {
		if (!drag || !current) return;
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		const moved = drag.moved || Math.hypot(dx, dy) >= DRAG_START_PX;
		if (!moved) return;
		const hit =
			typeof document !== 'undefined'
				? document.elementFromPoint(event.clientX, event.clientY)
				: null;
		const place = hit?.closest('[data-drop="place"]')?.getAttribute('data-option') ?? null;
		const over =
			place && current.options.includes(place as InOnUnderId) ? (place as InOnUnderId) : null;
		drag = { ...drag, x: event.clientX, y: event.clientY, moved: true, over };
	}

	function endDrag(cancelled: boolean): void {
		if (!drag) return;
		const finished = drag;
		drag = null;
		if (!cancelled && finished.moved && finished.over) answer(finished.over);
	}

	function onWindowPointerUp(): void {
		endDrag(false);
	}
	function onWindowPointerCancel(): void {
		endDrag(true);
	}
	function onWindowKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && drag) {
			drag = null;
		}
	}
</script>

{#snippet placeIcon(place: InOnUnderId)}
	{#if place === 'in'}
		<span class="k-icon k-icon-in" aria-hidden="true">
			<i class="k-pot-steam"></i>
			<i class="k-pot-knob"></i>
			<i class="k-pot-lid"></i>
			<i class="k-pot-handle k-pot-handle-l"></i>
			<i class="k-pot-handle k-pot-handle-r"></i>
			<i class="k-pot-body"></i>
		</span>
	{:else if place === 'on'}
		<span class="k-icon k-icon-on" aria-hidden="true">
			<i class="k-table-bun"></i>
			<i class="k-table-top"></i>
			<i class="k-table-leg k-table-leg-l"></i>
			<i class="k-table-leg k-table-leg-r"></i>
		</span>
	{:else}
		<span class="k-icon k-icon-under" aria-hidden="true">
			<i class="k-stool-seat"></i>
			<i class="k-stool-leg k-stool-leg-l"></i>
			<i class="k-stool-leg k-stool-leg-r"></i>
			<i class="k-stool-ball"></i>
		</span>
	{/if}
{/snippet}

{#snippet sparks()}
	<span class="iou-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="iou-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet chosenBits(value: InOnUnderId)}
	<span class="iou-arrow" data-arrow={PLACE_ARROW[value]} aria-hidden="true">
		{PLACE_ARROW[value]}
	</span>
	<span class="iou-label" data-place={value} aria-hidden="true">{labelFor(value)}</span>
	{@render sparks()}
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.inonunder_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="iou-prompt">…</p>
	</div>
{:else if !unlocked}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card win">
		<div class="win-art" aria-hidden="true"><span style="font-size: 3.5rem;">🔒</span></div>
		<h2>{m.level({ n: levelNumber })} — {m.locked()}</h2>
		<p class="cheer">{m.lockedDetail({ n: levelNumber - 1 })}</p>
		<div class="actions">
			<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
		</div>
	</div>
{:else}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<div class="game-top">
			<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
			<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
		</div>

		{#if !won && current}
			<div class="iou-wrap">
				<p class="iou-prompt">{m.inonunder_prompt()}</p>
				<p class="iou-helper">{m.inou_kitchen_hint()}</p>
				<div class="iou-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span
							class="iou-pip"
							class:full={done}
							data-pip={index}
							data-full={done ? 'true' : 'false'}
						></span>
					{/each}
				</div>

				{#key roundIndex}
					<div
						class="iou-stage"
						class:good={correct}
						class:wrong={wrongActive}
						class:reduced
						data-phase="answer"
						data-board={roundIndex + 1}
						data-scene={current.scene}
						data-answer={current.answer}
						data-options={spots.join(',')}
						data-feedback={feedback ?? ''}
						data-drag-kind={drag ? 'dish' : ''}
						data-dragging={drag ? 'true' : 'false'}
						data-drag-over={activeDrop ?? ''}
						data-dish-moved={correct && dishMove !== null ? 'true' : 'false'}
						data-stage={stage}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
					>
						<div class="ka-scene" aria-hidden="true">
							<span class="ka-tiles"></span>
							<span class="ka-beam"></span>
							<span class="ka-lower"></span>
							<span class="ka-counter"></span>
							<span class="ka-floor"></span>
							<span class="ka-window">
								<i class="ka-sun"></i>
								<i class="ka-cloud ka-cloud-1"></i>
								<i class="ka-cloud ka-cloud-2"></i>
								<i class="ka-hills"></i>
								<i class="ka-drape ka-drape-l"></i>
								<i class="ka-drape ka-drape-r"></i>
								<i class="ka-sill"></i>
								<i class="ka-daisy ka-daisy-1"></i>
								<i class="ka-daisy ka-daisy-2"></i>
								<i class="ka-daisy ka-daisy-3"></i>
							</span>
							<span class="ka-valance"></span>
							<span class="ka-rail"></span>
							<span class="ka-pans">
								<i class="ka-pan ka-pan-1"></i>
								<i class="ka-pan ka-pan-2"></i>
								<i class="ka-pan ka-pan-3"></i>
							</span>
							<span class="ka-shelf">
								<i class="ka-jar ka-jar-1"></i>
								<i class="ka-jar ka-jar-2"></i>
								<i class="ka-jar ka-jar-3"></i>
								<i class="ka-jar ka-jar-4"></i>
								<i class="ka-herb"><i></i><i></i><i></i></i>
							</span>
							<span class="ka-kettle">
								<i class="ka-steam ka-steam-1"></i>
								<i class="ka-steam ka-steam-2"></i>
							</span>
						</div>

						<div class="ka-bunny iou-bunny" class:hop={correct} aria-hidden="true">
							<span class="ka-toque"></span>
							<span class="ka-bandana"></span>
							<BunnyFace emotion="happy" i={roundIndex} />
						</div>

						<div class="ka-card" class:moving={correct && dishMove !== null}>
							<i class="ka-tape ka-tape-a"></i>
							<i class="ka-tape ka-tape-b"></i>
							<div class="ka-frame">
								<div class="ka-picture">
									<BatchSceneArt game="in-on-under" scene={current.scene} />
								</div>
							</div>
							<div class="ka-doodle" aria-hidden="true"><i></i><i></i><i></i></div>
							<div
								class="ka-dish iou-dish"
								class:moving={correct && dishMove !== null}
								style={dishMove ? `--dx:${dishMove.dx}px; --dy:${dishMove.dy}px;` : undefined}
								use:dishSource
								data-drag-source="dish"
								aria-hidden="true"
							>
								<span class="ka-dish-thumb">
									<BatchSceneArt game="in-on-under" scene={current.scene} />
								</span>
								<span class="ka-dish-grip"></span>
							</div>
						</div>

						<p class="iou-howto">{m.inou_kitchen_hint()}</p>

						<div
							class="iou-mats"
							role="group"
							aria-label={m.inonunder_prompt()}
							style={`--n:${spots.length}`}
						>
							{#each spots as option, index (option)}
								{@const chosen = correct && option === current.answer}
								<button
									type="button"
									class="iou-mat"
									class:good={chosen}
									class:wrong={wrongActive && option === wrongValue}
									class:drag-over={activeDrop === option}
									class:hint={stage === 2 && option === current.answer && !correct && !wrongActive}
									class:place-in={option === 'in'}
									class:place-on={option === 'on'}
									class:place-under={option === 'under'}
									data-option={option}
									data-place={option}
									data-index={index}
									data-drop="place"
									aria-label={labelFor(option)}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="iou-icon">{@render placeIcon(option)}</span>
									<span class="iou-word">{labelFor(option)}</span>
									{#if chosen}
										{@render chosenBits(option)}
									{/if}
								</button>
							{/each}
						</div>
					</div>
				{/key}

				<p
					class="feedback iou-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box iou-hint">
						{#if stage === 1}
							{m.inou_kitchen_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won && lastRound}
			<div class="iou-wrap">
				<div
					class="iou-stage iou-done"
					class:reduced
					data-phase="done"
					data-board={IN_ON_UNDER_ROUNDS}
					data-scene={lastRound.scene}
					data-answer={lastRound.answer}
					data-feedback="correct"
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					<Confetti />
					<div class="win iou-win">
						<LumiSun size="2.3rem" class="iou-done-sun" />
						<div class="iou-win-art" aria-hidden="true">
							<span class="iou-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="iou-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="iou-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_IN_ON_UNDER_LEVEL}
							<p class="iou-finish">{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_IN_ON_UNDER_LEVEL}
								<a class="btn" href={nextHref}>{m.nextLevel()}</a>
							{/if}
							<button class="btn secondary" type="button" onclick={startLevel}>
								{m.replay()}
							</button>
							<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
						</div>
					</div>
				</div>
			</div>
		{:else}
			<p class="iou-prompt">…</p>
		{/if}
	</div>
{/if}

{#if drag && current && !won}
	<div
		class="iou-ghost"
		data-drag-ghost
		style={`left:${drag.x}px; top:${drag.y}px;`}
		aria-hidden="true"
	>
		<span class="iou-ghost-inner">
			<BatchSceneArt game="in-on-under" scene={current.scene} />
		</span>
		{#if drag.over}
			<span class="iou-ghost-tag">{labelFor(drag.over)}</span>
		{/if}
	</div>
{/if}

<style>
	.iou-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.iou-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.iou-helper {
		margin: 0.4rem auto 0.1rem;
		max-width: 36rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: rgb(255, 247, 230);
		border: 1.5px solid rgb(240, 220, 184);
		color: rgb(122, 74, 18);
		font-size: 0.86rem;
		font-weight: 700;
		text-align: center;
		line-height: 135%;
		box-sizing: border-box;
	}

	.iou-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		margin: 0.45rem 0 0.55rem;
	}

	.iou-pip {
		display: block;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		border: 2px solid #dcc39b;
		background: rgb(234, 217, 189);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.5);
		box-sizing: border-box;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.iou-pip.full {
		background: rgb(245, 166, 35);
		border-color: #d28c17;
		transform: scale(1.1);
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.22),
			inset 0 2px 0 rgba(255, 255, 255, 0.45);
	}

	.iou-feedback {
		margin: 0.55rem 0 0.1rem;
		min-height: 2rem;
		font-size: 1.4rem;
	}

	.iou-feedback.good {
		color: rgb(63, 143, 66);
	}

	.iou-feedback.retry {
		color: rgb(228, 87, 79);
	}

	.iou-hint {
		margin-top: 0.85rem;
	}

	/* ── Stage ───────────────────────────────────────────────────────────── */
	.iou-stage {
		position: relative;
		display: flex;
		flex-direction: column;
		margin-top: 0.55rem;
		min-height: 37.5rem;
		border-radius: 1.3rem;
		border: 2px solid #dfeaf0;
		overflow: hidden;
		isolation: isolate;
		background: linear-gradient(180deg, #d9f1ff 0%, #eaf7ff 40%, #fdf6e6 60%, #e9c690 100%);
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.iou-stage.good {
		border-color: rgb(111, 191, 115);
		box-shadow:
			0 0 0 4px rgb(111, 191, 115),
			0 0 0 9px rgba(245, 166, 35, 0.32),
			0 0.8rem 1.4rem rgba(110, 75, 35, 0.25);
	}

	.iou-stage.wrong {
		border-color: rgb(228, 87, 79);
		box-shadow:
			0 0 0 4px rgb(228, 87, 79),
			0 0.8rem 1.4rem rgba(140, 40, 35, 0.25);
	}

	.iou-done {
		display: block;
		min-height: 0;
		margin-top: 0.55rem;
		border: 0;
		border-radius: 1.3rem;
		overflow: visible;
		background: none;
	}

	/* ── Sunny breakfast kitchen scene ───────────────────────────────────── */
	.ka-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
		border-radius: inherit;
	}

	.ka-tiles {
		position: absolute;
		inset: 0 0 38% 0;
		background:
			radial-gradient(90% 75% at 15% 0%, rgba(255, 247, 214, 0.85), transparent 60%),
			repeating-linear-gradient(90deg, rgba(125, 180, 215, 0.22) 0 2px, transparent 2px 4.4rem),
			repeating-linear-gradient(0deg, rgba(125, 180, 215, 0.22) 0 2px, transparent 2px 2.2rem),
			linear-gradient(180deg, #d9f1ff 0%, #eef9ff 46%, #fdf7e9 100%);
	}

	.ka-beam {
		position: absolute;
		z-index: 1;
		top: 12%;
		left: 12%;
		width: 30%;
		height: 64%;
		transform-origin: top left;
		transform: rotate(24deg) skewX(-14deg);
		background: linear-gradient(180deg, rgba(255, 244, 186, 0.7), rgba(255, 244, 186, 0) 78%);
		filter: blur(7px);
		opacity: 0.75;
		animation: ka-beam-breathe 7s ease-in-out infinite;
	}

	.ka-lower {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 38%;
		background: linear-gradient(180deg, #fbf0d8 0%, #f3ddb4 12%, #e4b97f 30%, #d7a468 100%);
		box-shadow: inset 0 0.5rem 0.9rem rgba(255, 255, 255, 0.45);
	}

	.ka-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 17%;
		height: 17%;
		z-index: 1;
		background: linear-gradient(180deg, #fff2d8 0%, #f2d09c 18%, #deac69 58%, #c28d50 100%);
		box-shadow:
			0 0.35rem 0 #a8733c,
			0 0.8rem 1.1rem rgba(90, 55, 25, 0.35);
	}

	.ka-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 17%;
		background: repeating-conic-gradient(#f4ead7 0% 25%, #b7d8ea 0% 50%) 50% / 2.6rem 2.6rem;
		box-shadow: inset 0 0.5rem 0.8rem rgba(90, 55, 25, 0.25);
		opacity: 0.95;
	}

	.ka-window {
		position: absolute;
		z-index: 1;
		left: 4%;
		top: 5.5%;
		width: 29%;
		height: 44%;
		max-width: 16.5rem;
		min-width: 11rem;
		border: 0.5rem solid #fffdf7;
		border-radius: 46% 46% 0.9rem 0.9rem / 34% 34% 0.9rem 0.9rem;
		overflow: hidden;
		background: linear-gradient(
			180deg,
			#8fd2ff 0%,
			#c3e9ff 48%,
			#e9f8ff 68%,
			#a6dc8c 69%,
			#7ec470 100%
		);
		box-shadow:
			0 0.55rem 1rem rgba(80, 120, 150, 0.3),
			inset 0 0 0 0.16rem rgba(131, 190, 225, 0.35),
			inset 0 0.5rem 1.2rem rgba(255, 255, 255, 0.5);
	}

	.ka-window::before,
	.ka-window::after {
		content: '';
		position: absolute;
		z-index: 5;
		background: #fffdf7;
		box-shadow: 0 0 0.2rem rgba(120, 90, 50, 0.18);
	}

	.ka-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.32rem;
		transform: translateX(-50%);
	}

	.ka-window::after {
		top: 52%;
		left: 0;
		right: 0;
		height: 0.32rem;
		transform: translateY(-50%);
	}

	.ka-sun {
		position: absolute;
		z-index: 1;
		top: 12%;
		right: 14%;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		background: radial-gradient(
			circle at 40% 36%,
			#fffbe0 0%,
			#ffe680 42%,
			#ffc83d 78%,
			#f5a623 100%
		);
		box-shadow:
			0 0 0 0.5rem rgba(255, 230, 128, 0.28),
			0 0 1.8rem rgba(255, 204, 70, 0.9);
		animation: ka-sun-glow 4.2s ease-in-out infinite;
	}

	.ka-cloud {
		position: absolute;
		z-index: 2;
		height: 0.95rem;
		border-radius: 999px;
		background: #fff;
		box-shadow: 0 0.18rem 0.35rem rgba(100, 160, 195, 0.2);
	}

	.ka-cloud::before {
		content: '';
		position: absolute;
		left: 20%;
		top: -62%;
		width: 46%;
		height: 130%;
		border-radius: 50%;
		background: #fff;
	}

	.ka-cloud-1 {
		top: 24%;
		left: 10%;
		width: 3rem;
		animation: ka-cloud-drift 9s ease-in-out infinite alternate;
	}

	.ka-cloud-2 {
		top: 40%;
		right: 6%;
		width: 2.3rem;
		opacity: 0.9;
		animation: ka-cloud-drift 11s ease-in-out -3s infinite alternate-reverse;
	}

	.ka-hills {
		position: absolute;
		z-index: 1;
		left: -6%;
		right: -6%;
		bottom: 0;
		height: 35%;
		background:
			radial-gradient(ellipse 58% 100% at 28% 100%, #8ccf7a 0 70%, transparent 71%),
			radial-gradient(ellipse 66% 100% at 76% 100%, #79bf6e 0 70%, transparent 71%);
	}

	.ka-drape {
		position: absolute;
		z-index: 4;
		top: 0;
		width: 1.15rem;
		height: 58%;
		background:
			repeating-linear-gradient(90deg, rgba(74, 151, 212, 0.55) 0 7px, transparent 7px 14px),
			repeating-linear-gradient(0deg, rgba(74, 151, 212, 0.45) 0 7px, transparent 7px 14px), #ffffff;
	}

	.ka-drape-l {
		left: 0;
		border-radius: 0 0 64% 12% / 0 0 28% 8%;
		box-shadow: inset -0.2rem 0 0.3rem rgba(60, 110, 150, 0.18);
	}

	.ka-drape-r {
		right: 0;
		border-radius: 0 0 12% 64% / 0 0 8% 28%;
		box-shadow: inset 0.2rem 0 0.3rem rgba(60, 110, 150, 0.18);
	}

	.ka-drape::after {
		content: '';
		position: absolute;
		left: -0.1rem;
		right: -0.1rem;
		bottom: 26%;
		height: 0.32rem;
		background: #f5a623;
		border-radius: 999px;
		box-shadow: 0 0.1rem 0.15rem rgba(120, 70, 10, 0.3);
	}

	.ka-sill {
		position: absolute;
		z-index: 4;
		left: -4%;
		right: -4%;
		bottom: 0;
		height: 0.85rem;
		background: linear-gradient(180deg, #fff6e3, #e6c089 55%, #bb854c);
		border-radius: 0.35rem 0.35rem 0.2rem 0.2rem;
		box-shadow: 0 0.25rem 0.35rem rgba(90, 55, 25, 0.28);
	}

	.ka-daisy {
		position: absolute;
		z-index: 5;
		bottom: 0.7rem;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd75e 0 32%, #fff 34% 100%);
		box-shadow: 0 0 0 0.06rem rgba(190, 170, 130, 0.45);
	}

	.ka-daisy-1 {
		left: 24%;
	}

	.ka-daisy-2 {
		left: 46%;
		bottom: 0.52rem;
	}

	.ka-daisy-3 {
		left: 68%;
	}

	.ka-valance {
		position: absolute;
		z-index: 4;
		left: 2.5%;
		top: 4.2%;
		width: 32%;
		height: 2.05rem;
		background:
			repeating-linear-gradient(90deg, rgba(74, 151, 212, 0.5) 0 8px, transparent 8px 16px),
			repeating-linear-gradient(0deg, rgba(74, 151, 212, 0.4) 0 8px, transparent 8px 16px), #ffffff;
		border-radius: 0 0 2.2rem 2.2rem;
		box-shadow: 0 0.3rem 0.5rem rgba(70, 110, 140, 0.25);
	}

	.ka-rail {
		position: absolute;
		z-index: 2;
		top: 9%;
		left: 36%;
		width: 26%;
		height: 0.42rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d9a15f, #9c6a35);
		box-shadow: 0 0.2rem 0.3rem rgba(90, 55, 25, 0.3);
	}

	.ka-pans {
		position: absolute;
		z-index: 2;
		top: 9%;
		left: 36%;
		width: 26%;
		height: 5.6rem;
		pointer-events: none;
	}

	.ka-pan {
		position: absolute;
		top: 0.35rem;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 50%;
		background: radial-gradient(
			circle at 34% 30%,
			#ffe2b8 0 10%,
			#e8a45a 28%,
			#b86b32 62%,
			#7c4320 100%
		);
		box-shadow:
			inset -0.2rem -0.25rem 0.35rem rgba(60, 25, 5, 0.4),
			0 0.25rem 0.4rem rgba(60, 35, 15, 0.35);
		transform-origin: 50% -0.35rem;
		animation: ka-pan-sway 5.2s ease-in-out infinite alternate;
	}

	.ka-pan::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 0.28rem;
		height: 1.5rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #b98a52, #7d5a33);
		border-radius: 999px;
	}

	.ka-pan-1 {
		left: 6%;
		width: 2.9rem;
		height: 2.9rem;
		animation-delay: -1.2s;
	}

	.ka-pan-2 {
		left: 41%;
		top: 0.5rem;
		animation-delay: -2.6s;
		background: radial-gradient(
			circle at 34% 30%,
			#ffe9c8 0 10%,
			#f0b877 30%,
			#c47b3a 62%,
			#85481f 100%
		);
	}

	.ka-pan-3 {
		left: 73%;
		width: 1.9rem;
		height: 1.9rem;
		animation-delay: -0.6s;
	}

	.ka-shelf {
		position: absolute;
		z-index: 2;
		top: 6%;
		right: 4%;
		width: 30%;
		height: 6.2rem;
	}

	.ka-shelf::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 1.1rem;
		height: 0.55rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #fff0d2, #e2b273 55%, #bd8548);
		box-shadow:
			0 0.32rem 0 #99672f,
			0 0.6rem 0.7rem rgba(90, 55, 25, 0.28);
	}

	.ka-jar {
		position: absolute;
		bottom: 1.62rem;
		width: 2.2rem;
		border-radius: 0.45rem 0.45rem 0.55rem 0.55rem;
		border: 2px solid rgba(255, 255, 255, 0.75);
		background: linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.55),
			rgba(255, 255, 255, 0.12) 40%,
			rgba(255, 255, 255, 0.3)
		);
		box-shadow:
			0 0.25rem 0.35rem rgba(90, 55, 25, 0.25),
			inset 0 -0.9rem 0 var(--fill, #f5a623);
	}

	.ka-jar::before {
		content: '';
		position: absolute;
		left: -0.12rem;
		right: -0.12rem;
		top: -0.42rem;
		height: 0.46rem;
		border-radius: 0.25rem 0.25rem 0.1rem 0.1rem;
		background: linear-gradient(180deg, #f6c37a, #b97c3e);
		box-shadow: 0 0.12rem 0.15rem rgba(90, 55, 25, 0.3);
	}

	.ka-jar::after {
		content: '';
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		top: 0.35rem;
		height: 0.32rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.55);
	}

	.ka-jar-1 {
		left: 4%;
		height: 2.9rem;
		--fill: #f5a623;
	}

	.ka-jar-2 {
		left: 29%;
		height: 2.3rem;
		--fill: #e4574f;
	}

	.ka-jar-3 {
		left: 53%;
		height: 3.2rem;
		--fill: #7ec8e8;
	}

	.ka-jar-4 {
		left: 74%;
		width: 1.9rem;
		height: 2.6rem;
		--fill: #c99a5e;
	}

	.ka-herb {
		position: absolute;
		right: -3%;
		bottom: 1.62rem;
		width: 2rem;
		height: 2.4rem;
	}

	.ka-herb::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.3rem;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 0.25rem 0.25rem 0.45rem 0.45rem;
		background: linear-gradient(180deg, #f0a26a, #b9673c);
		box-shadow: 0 0.2rem 0.3rem rgba(90, 55, 25, 0.3);
	}

	.ka-herb i {
		position: absolute;
		display: block;
		width: 0.95rem;
		height: 0.62rem;
		border-radius: 50% 50% 50% 50% / 70% 70% 30% 30%;
		background: linear-gradient(180deg, #9fdc8e, #5fa85b);
		box-shadow: inset 0 -0.1rem 0 rgba(30, 80, 40, 0.25);
	}

	.ka-herb i:nth-child(1) {
		left: 0.15rem;
		top: 0.5rem;
		transform: rotate(-28deg);
	}

	.ka-herb i:nth-child(2) {
		right: 0.1rem;
		top: 0.38rem;
		transform: rotate(26deg);
	}

	.ka-herb i:nth-child(3) {
		left: 50%;
		top: 0.06rem;
		transform: translateX(-50%);
	}

	.ka-kettle {
		position: absolute;
		z-index: 2;
		left: 5%;
		bottom: 34%;
		width: 4.4rem;
		height: 3.6rem;
		border-radius: 44% 44% 46% 46% / 38% 38% 54% 54%;
		background: radial-gradient(
			circle at 34% 28%,
			#ffffff 0 8%,
			#a8d8f6 22%,
			#5ea9de 58%,
			#3476ad 100%
		);
		box-shadow:
			inset -0.3rem -0.35rem 0.5rem rgba(20, 60, 100, 0.35),
			0 0.35rem 0.5rem rgba(50, 70, 90, 0.3);
	}

	.ka-kettle::before {
		content: '';
		position: absolute;
		right: 86%;
		top: 26%;
		width: 1.5rem;
		height: 0.75rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #8cc7ee, #3c7db5);
		transform: rotate(-18deg);
		transform-origin: right center;
	}

	.ka-kettle::after {
		content: '';
		position: absolute;
		left: 16%;
		right: 16%;
		bottom: 88%;
		height: 1.5rem;
		border: 0.34rem solid #4a8cc4;
		border-bottom: none;
		border-radius: 1.2rem 1.2rem 0 0;
	}

	.ka-steam {
		position: absolute;
		z-index: 3;
		bottom: 84%;
		left: 58%;
		width: 0.7rem;
		height: 1.4rem;
		border-radius: 50%;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0));
		filter: blur(1px);
		opacity: 0;
		animation: ka-steam-rise 3.6s ease-out infinite;
	}

	.ka-steam-2 {
		left: 74%;
		animation-delay: 1.4s;
	}

	.ka-bunny {
		position: absolute;
		z-index: 2;
		right: 5%;
		top: 24%;
		width: 9.4rem;
		height: 9.4rem;
		pointer-events: none;
	}

	.ka-bunny.hop {
		animation: iou-bunny-hop 620ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.ka-bunny > :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
		filter: drop-shadow(0 0.5rem 0.6rem rgba(120, 80, 40, 0.25));
	}

	.ka-toque {
		position: absolute;
		z-index: 2;
		left: 50%;
		top: -16%;
		width: 64%;
		height: 44%;
		transform: translateX(-50%);
		border-radius: 46% 46% 36% 36% / 62% 62% 38% 38%;
		background: radial-gradient(circle at 30% 32%, #ffffff 0 18%, #fff7ea 42%, #f1e2cd 100%);
		box-shadow:
			0 0.25rem 0 #dcc8ab,
			0 0.5rem 0.7rem rgba(120, 80, 40, 0.22);
	}

	.ka-toque::before {
		content: '';
		position: absolute;
		left: -16%;
		right: -16%;
		bottom: -12%;
		height: 36%;
		border-radius: 0.5rem 0.5rem 0.9rem 0.9rem;
		background: linear-gradient(180deg, #fffdf7, #efe0c9);
		box-shadow: 0 0.18rem 0 #d9c4a4;
	}

	.ka-bandana {
		position: absolute;
		z-index: 3;
		left: 50%;
		bottom: -5%;
		width: 50%;
		height: 25%;
		transform: translateX(-50%);
		background:
			repeating-linear-gradient(90deg, rgba(74, 151, 212, 0.45) 0 6px, transparent 6px 12px),
			repeating-linear-gradient(0deg, rgba(74, 151, 212, 0.35) 0 6px, transparent 6px 12px), #ffffff;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		filter: drop-shadow(0 0.12rem 0.18rem rgba(80, 50, 20, 0.28));
	}

	.ka-card {
		position: relative;
		z-index: 2;
		width: 15.2rem;
		margin: 3.5rem auto 0;
		padding: 0.62rem 0.62rem 0.5rem;
		border-radius: 1.1rem;
		background: linear-gradient(180deg, #fffdf7, #fff3df);
		border: 2px solid #efd9b8;
		box-shadow:
			0 0.9rem 1.5rem rgba(110, 75, 40, 0.28),
			0 0.18rem 0 #e7cfae,
			0 0 0 0.35rem rgba(255, 255, 255, 0.55);
		transform: rotate(-1.5deg);
		isolation: isolate;
	}

	.ka-card.moving {
		z-index: 6;
	}

	.ka-frame {
		position: relative;
		border-radius: 0.85rem;
		padding: 0.3rem;
		background: linear-gradient(145deg, #e0ac68 0%, #c58c4c 45%, #a56d34 100%);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.45),
			inset 0 -0.12rem 0 rgba(80, 45, 15, 0.35),
			0 0.25rem 0.45rem rgba(80, 50, 20, 0.22);
	}

	.ka-picture {
		aspect-ratio: 1 / 1;
		border-radius: 0.55rem;
		overflow: hidden;
		background: #fffaf0;
		box-shadow: inset 0 0 0 2px rgba(120, 80, 40, 0.18);
	}

	.ka-picture :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ka-tape {
		position: absolute;
		z-index: 4;
		width: 3.4rem;
		height: 1rem;
		background: repeating-linear-gradient(
			90deg,
			rgba(245, 166, 35, 0.75) 0 8px,
			rgba(255, 224, 150, 0.75) 8px 16px
		);
		opacity: 0.9;
		box-shadow: 0 0.15rem 0.25rem rgba(100, 70, 30, 0.2);
	}

	.ka-tape-a {
		top: -0.5rem;
		left: -0.75rem;
		transform: rotate(-34deg);
	}

	.ka-tape-b {
		right: -0.8rem;
		bottom: -0.45rem;
		transform: rotate(-34deg);
	}

	.ka-doodle {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		height: 0.85rem;
		padding-top: 0.38rem;
	}

	.ka-doodle i {
		display: block;
		height: 0.26rem;
		border-radius: 999px;
		background: #e5c99e;
	}

	.ka-doodle i:nth-child(1) {
		width: 2.4rem;
	}

	.ka-doodle i:nth-child(2) {
		width: 0.9rem;
		background: #f5a623;
	}

	.ka-doodle i:nth-child(3) {
		width: 1.6rem;
	}

	.ka-dish {
		position: absolute;
		z-index: 5;
		left: -1.7rem;
		bottom: -1.55rem;
		width: 3.7rem;
		height: 3.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 34% 30%, #ffffff, #fff7e8 52%, #f7dfb6 100%);
		border: 3px solid #f5a623;
		box-shadow:
			0 0.3rem 0 #c98214,
			0 0.55rem 0.8rem rgba(90, 55, 20, 0.32),
			0 0 0 0.25rem #fffdf7;
		cursor: grab;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		animation: ka-dish-wiggle 2.8s ease-in-out infinite;
	}

	.ka-dish:active {
		cursor: grabbing;
	}

	.iou-dish.moving {
		z-index: 6;
		animation: iou-dish-fly 420ms cubic-bezier(0.34, 1.2, 0.64, 1) forwards;
	}

	.ka-dish-thumb {
		position: absolute;
		inset: 0.42rem;
		border-radius: 50%;
		overflow: hidden;
		background: #fffaf0;
		pointer-events: none;
	}

	.ka-dish-thumb :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		display: block;
	}

	.ka-dish-grip {
		position: absolute;
		right: -0.42rem;
		top: -0.42rem;
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: rgb(245, 166, 35);
		color: #fff;
		font-size: 0.72rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0 0 2px #fff;
		pointer-events: none;
	}

	.ka-dish-grip::before {
		content: '↝';
	}

	.iou-howto {
		position: absolute;
		z-index: 7;
		top: 0.55rem;
		left: 50%;
		transform: translateX(-50%);
		margin: 0;
		max-width: 94%;
		padding: 0.22rem 0.7rem 0.24rem;
		border-radius: 999px;
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.01em;
		line-height: 1.25;
		text-align: center;
		pointer-events: none;
		background: rgba(255, 253, 246, 0.92);
		color: #7a5420;
		border: 1.5px dashed #e3b26a;
		box-shadow: 0 0.25rem 0.5rem rgba(120, 80, 40, 0.14);
	}

	/* ── Place colors + CSS icons ────────────────────────────────────────── */
	.place-in {
		--place: #4a97d4;
		--place-deep: #2c6ea8;
		--place-soft: #e0f2ff;
		--ico-hi: #a6dcff;
		--ico-main: #4a97d4;
		--ico-deep: #2c6ea8;
	}

	.place-on {
		--place: #f0a63a;
		--place-deep: #a96314;
		--place-soft: #fff0cf;
		--ico-hi: #ffe0a6;
		--ico-main: #f0a63a;
		--ico-deep: #a96314;
	}

	.place-under {
		--place: #8b6fd6;
		--place-deep: #5b43a3;
		--place-soft: #ece4ff;
		--ico-hi: #d2c0ff;
		--ico-main: #8b6fd6;
		--ico-deep: #5b43a3;
	}

	.k-icon {
		position: relative;
		display: inline-block;
		width: 3.5rem;
		height: 3.1rem;
		flex: none;
		vertical-align: middle;
	}

	.k-icon i {
		position: absolute;
		display: block;
	}

	/* pot = in */
	.k-pot-body {
		left: 14%;
		right: 14%;
		bottom: 8%;
		height: 44%;
		border-radius: 12% 12% 38% 38% / 18% 18% 52% 52%;
		background: linear-gradient(
			180deg,
			var(--ico-hi, #a6dcff),
			var(--ico-main, #4a97d4) 55%,
			var(--ico-deep, #2c6ea8)
		);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.3),
			0 0.16rem 0 rgba(0, 0, 0, 0.16);
	}

	.k-pot-lid {
		left: 9%;
		right: 9%;
		top: 42%;
		height: 11%;
		border-radius: 999px;
		background: linear-gradient(180deg, var(--ico-hi, #a6dcff), var(--ico-main, #4a97d4));
		box-shadow: 0 0.12rem 0 var(--ico-deep, #2c6ea8);
	}

	.k-pot-knob {
		left: 50%;
		top: 30%;
		width: 13%;
		height: 13%;
		transform: translateX(-50%);
		border-radius: 50%;
		background: var(--ico-deep, #2c6ea8);
	}

	.k-pot-handle {
		top: 52%;
		width: 17%;
		height: 19%;
		border: 0.24rem solid var(--ico-deep, #2c6ea8);
	}

	.k-pot-handle-l {
		left: -3%;
		border-right: none;
		border-radius: 999px 0 0 999px;
	}

	.k-pot-handle-r {
		right: -3%;
		border-left: none;
		border-radius: 0 999px 999px 0;
	}

	.k-pot-steam {
		left: 50%;
		top: 3%;
		width: 9%;
		height: 25%;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.9), rgba(255, 255, 255, 0));
		transform: translateX(-50%) rotate(-8deg);
		opacity: 0;
	}

	.iou-mat.good .k-pot-steam {
		opacity: 0.9;
		animation: iou-steam-wisp 2.4s ease-in-out infinite;
	}

	@media (hover: hover) {
		.iou-mat:hover .k-pot-steam {
			opacity: 0.9;
			animation: iou-steam-wisp 2.4s ease-in-out infinite;
		}
	}

	/* table = on */
	.k-table-top {
		left: 5%;
		right: 5%;
		top: 44%;
		height: 15%;
		border-radius: 999px / 45%;
		background: linear-gradient(
			180deg,
			var(--ico-hi, #ffe0a6),
			var(--ico-main, #f0a63a) 55%,
			var(--ico-deep, #a96314)
		);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.4),
			0 0.14rem 0 rgba(0, 0, 0, 0.14);
	}

	.k-table-leg {
		top: 56%;
		width: 10%;
		height: 37%;
		border-radius: 999px;
		background: linear-gradient(180deg, var(--ico-main, #f0a63a), var(--ico-deep, #a96314));
		transform-origin: top center;
	}

	.k-table-leg-l {
		left: 18%;
		transform: rotate(7deg);
	}

	.k-table-leg-r {
		right: 18%;
		transform: rotate(-7deg);
	}

	.k-table-bun {
		left: 50%;
		top: 10%;
		width: 44%;
		height: 34%;
		transform: translateX(-50%);
		border-radius: 50% 50% 34% 34% / 72% 72% 30% 30%;
		background: radial-gradient(circle at 36% 30%, #fff0cf, #f0b25e 55%, #c07a38);
		box-shadow: inset 0 -0.16rem 0 rgba(120, 60, 20, 0.25);
	}

	.k-table-bun::before {
		content: '';
		position: absolute;
		left: 34%;
		top: 22%;
		width: 14%;
		height: 16%;
		border-radius: 50%;
		background: rgba(255, 250, 230, 0.75);
	}

	/* stool + ball = under */
	.k-stool-seat {
		left: 11%;
		right: 11%;
		top: 24%;
		height: 14%;
		border-radius: 999px;
		background: linear-gradient(
			180deg,
			var(--ico-hi, #d2c0ff),
			var(--ico-main, #8b6fd6) 55%,
			var(--ico-deep, #5b43a3)
		);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.4),
			0 0.14rem 0 rgba(0, 0, 0, 0.14);
	}

	.k-stool-leg {
		top: 37%;
		width: 9%;
		height: 25%;
		border-radius: 999px;
		background: linear-gradient(180deg, var(--ico-main, #8b6fd6), var(--ico-deep, #5b43a3));
		transform-origin: top center;
	}

	.k-stool-leg-l {
		left: 24%;
		transform: rotate(14deg);
	}

	.k-stool-leg-r {
		right: 24%;
		transform: rotate(-14deg);
	}

	.k-stool-ball {
		left: 50%;
		bottom: 3%;
		width: 35%;
		height: 38%;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 36% 30%, #fff4c8, #ffd166 46%, #e59a2e 80%, #b06c1c);
		box-shadow:
			0 0.14rem 0 rgba(0, 0, 0, 0.18),
			inset -0.14rem -0.14rem 0 rgba(160, 90, 20, 0.25);
	}

	.k-stool-ball::before {
		content: '';
		position: absolute;
		left: 14%;
		right: 14%;
		top: 44%;
		height: 14%;
		border-radius: 999px;
		background: rgba(255, 248, 220, 0.7);
		transform: rotate(-14deg);
	}

	/* ── Place mats ──────────────────────────────────────────────────────── */
	.iou-mats {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(var(--n, 3), minmax(0, 1fr));
		gap: 0.85rem;
		width: 100%;
		margin-top: auto;
		margin-bottom: 1.15rem;
		padding: 0 0.85rem;
		align-items: stretch;
		box-sizing: border-box;
	}

	.iou-mat {
		position: relative;
		isolation: isolate;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.32rem;
		font: inherit;
		color: inherit;
		cursor: pointer;
		text-align: center;
		padding: 0.62rem 0.5rem 0.56rem;
		min-height: 8.6rem;
		border-radius: 1.2rem;
		border: 2px solid #ecd6b0;
		background:
			radial-gradient(circle at 50% 36%, var(--place-soft) 0 34%, rgba(255, 255, 255, 0) 64%),
			linear-gradient(180deg, #fffdf7, #fff2da);
		box-shadow:
			0 0.42rem 0 #d7b481,
			0 0.85rem 1.15rem rgba(110, 75, 35, 0.24),
			inset 0 0 0 3px #fffdf8;
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			border-color 160ms ease;
		-webkit-tap-highlight-color: transparent;
	}

	.iou-mat::before {
		content: '';
		position: absolute;
		inset: 0.38rem;
		border-radius: 0.86rem;
		border: 2px dashed rgba(190, 150, 95, 0.5);
		pointer-events: none;
	}

	.iou-mat:disabled {
		cursor: default;
	}

	.iou-mat:focus-visible {
		outline: 3px solid rgb(245, 166, 35);
		outline-offset: 3px;
	}

	@media (hover: hover) {
		.iou-mat:hover:not(:disabled) {
			transform: translateY(-5px) scale(1.02);
			border-color: var(--place);
			box-shadow:
				0 0.62rem 0 #d7b481,
				0 1.1rem 1.5rem rgba(110, 75, 35, 0.28),
				0 0 0 4px rgba(245, 166, 35, 0.4),
				inset 0 0 0 3px #fffdf8;
		}
	}

	.iou-icon {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: center;
	}

	.iou-word {
		position: relative;
		z-index: 2;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		white-space: nowrap;
		line-height: 1.15;
		font-weight: 900;
		margin-top: 0.05rem;
		padding: 0.14rem 0.85rem 0.18rem;
		border-radius: 999px;
		background: #fffdf8;
		border: 2px solid var(--place);
		color: var(--place-deep);
		font-size: 1.04rem;
		box-shadow: 0 0.16rem 0 rgba(120, 80, 30, 0.16);
	}

	.iou-mat.hint:not(.good):not(.wrong) {
		border-color: rgb(245, 166, 35);
		box-shadow:
			0 0 0 4px rgb(245, 166, 35),
			0 0.42rem 0 #d39a2d,
			0 0.85rem 1.15rem rgba(150, 100, 20, 0.28),
			inset 0 0 0 3px #fffdf8;
		animation: iou-hint-pulse 1.2s ease-in-out infinite;
	}

	.iou-mat.good {
		border-color: rgb(245, 166, 35);
		box-shadow:
			0 0 0 4px rgb(245, 166, 35),
			0 0.42rem 0 #d39a2d,
			0 0.95rem 1.4rem rgba(150, 100, 20, 0.32),
			inset 0 0 0 3px #fffdf8;
		animation: iou-option-hop 540ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.iou-mat.wrong {
		border-color: rgb(228, 87, 79);
		box-shadow:
			0 0 0 4px rgb(228, 87, 79),
			0 0.42rem 0 #b3403a,
			0 0.95rem 1.4rem rgba(140, 40, 35, 0.3),
			inset 0 0 0 3px #fffdf8;
		animation: iou-wobble 440ms ease;
	}

	.iou-mat.drag-over:not(:disabled) {
		transform: translateY(-7px) scale(1.035);
		border-color: rgb(245, 166, 35);
		box-shadow:
			0 0 0 4px rgb(245, 166, 35),
			0 0.7rem 0 #d39a2d,
			0 0 0 9px rgba(245, 166, 35, 0.25),
			0 1.1rem 1.5rem rgba(110, 75, 35, 0.3);
	}

	.iou-mat.drag-over:not(:disabled)::before {
		border-color: rgb(245, 166, 35);
		background: rgba(255, 240, 200, 0.35);
	}

	/* ── Chosen bits: arrow + label + sparks ─────────────────────────────── */
	.iou-arrow {
		position: absolute;
		z-index: 6;
		top: -0.65rem;
		right: -0.45rem;
		width: 1.95rem;
		height: 1.95rem;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: rgb(245, 166, 35);
		color: rgb(255, 255, 255);
		font-size: 1.1rem;
		font-weight: 900;
		line-height: 1;
		box-shadow:
			0 0.18rem 0 #c98214,
			0 0.35rem 0.6rem rgba(90, 50, 10, 0.28),
			0 0 0 2px #fff;
		animation: iou-arrow-pop 420ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
		pointer-events: none;
	}

	.iou-label {
		position: absolute;
		z-index: 6;
		left: 50%;
		bottom: -0.95rem;
		transform: translateX(-50%);
		background: rgb(245, 166, 35);
		color: rgb(255, 255, 255);
		font-weight: 800;
		font-size: 0.82rem;
		line-height: 1.15;
		padding: 0.22rem 0.7rem 0.26rem;
		border-radius: 999px;
		white-space: nowrap;
		box-shadow:
			0 0.16rem 0 #c98214,
			0 0.3rem 0.5rem rgba(90, 50, 10, 0.25),
			0 0 0 2px #fff;
		animation: iou-label-pop 420ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
		pointer-events: none;
	}

	.iou-burst {
		position: absolute;
		z-index: 5;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		display: block;
		pointer-events: none;
	}

	.iou-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		margin: -0.275rem 0 0 -0.275rem;
		border-radius: 50% 50% 50% 0.12rem;
		background: radial-gradient(circle at 35% 30%, #fff3c4, #f5a623 60%, #e07d12);
		box-shadow: 0 0 0.4rem rgba(245, 166, 35, 0.75);
		opacity: 0;
		animation: iou-spark-fly 640ms ease-out var(--delay) forwards;
	}

	/* ── Drag ghost ──────────────────────────────────────────────────────── */
	.iou-ghost {
		position: fixed;
		z-index: 90;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.22rem;
		transform: translate(-50%, -128%) rotate(-5deg);
		pointer-events: none;
		will-change: left, top;
	}

	.iou-ghost-inner {
		display: block;
		width: 5rem;
		height: 5rem;
		padding: 0.28rem;
		border-radius: 1.1rem;
		background: #fffdf7;
		border: 3px solid rgb(245, 166, 35);
		box-shadow:
			0 0.9rem 1.4rem rgba(70, 40, 10, 0.4),
			0 0 0 0.3rem rgba(245, 166, 35, 0.3),
			0 0 0 0.55rem #fffdf7;
		animation: iou-ghost-bob 700ms ease-in-out infinite alternate;
	}

	.iou-ghost-inner :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 0.6rem;
	}

	.iou-ghost-tag {
		display: inline-block;
		padding: 0.14rem 0.62rem 0.18rem;
		border-radius: 999px;
		background: rgb(245, 166, 35);
		color: #fff;
		font-size: 0.78rem;
		font-weight: 900;
		line-height: 1.15;
		box-shadow:
			0 0.16rem 0 #c98214,
			0 0 0 2px #fff;
		white-space: nowrap;
	}

	/* ── Win card ────────────────────────────────────────────────────────── */
	.iou-win {
		position: relative;
		z-index: 5;
		margin: 0.55rem;
		padding: 1.1rem 1rem 1.1rem;
		border-radius: 1.05rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		text-align: center;
		background: radial-gradient(
			circle at 50% 22%,
			rgba(255, 253, 246, 0.97),
			rgba(255, 247, 232, 0.94) 62%,
			rgba(255, 241, 218, 0.9)
		);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.65),
			0 0.8rem 1.6rem rgba(40, 20, 10, 0.25);
	}

	.iou-win :global(.iou-done-sun) {
		margin-bottom: 0.1rem;
	}

	.iou-win-art {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1.1rem;
		padding: 0.6rem 1.5rem;
		border: 3px dashed rgb(201, 154, 94);
		border-radius: 1.4rem;
		background: rgb(255, 250, 240);
		box-shadow:
			inset 0 0 0 0.35rem rgba(255, 255, 255, 0.6),
			0 0.6rem 1.2rem rgba(110, 75, 35, 0.16);
		margin-bottom: 0.35rem;
		animation: iou-done-pop 480ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	.iou-win-cue {
		display: grid;
		place-items: center;
		width: 4.6rem;
		height: 4.6rem;
	}

	.iou-win-cue :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}

	.iou-win h2 {
		margin: 0.15rem 0 0;
		font-size: 1.75rem;
		line-height: 1.15;
		color: #3a2a22;
	}

	.iou-win .cheer {
		margin: 0;
		max-width: 28rem;
		color: #7c6454;
		font-weight: 600;
		font-size: 0.92rem;
		line-height: 1.4;
	}

	.iou-finish {
		margin: 0.2rem 0 0;
		max-width: 28rem;
		color: #7c6454;
		font-weight: 700;
		font-size: 0.92rem;
		line-height: 1.4;
	}

	.iou-win-stars {
		display: flex;
		gap: 0.35rem;
		margin: 0.2rem 0 0.55rem;
		font-size: 2rem;
		line-height: 1;
		color: rgb(245, 166, 35);
		text-shadow:
			0 0.14rem 0 #c98214,
			0 0.3rem 0.5rem rgba(120, 80, 30, 0.3);
	}

	.iou-win-stars span {
		display: block;
		animation: iou-star-pop 520ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	.iou-win-stars span:nth-child(2) {
		animation-delay: 120ms;
	}

	.iou-win-stars span:nth-child(3) {
		animation-delay: 240ms;
	}

	/* ── Keyframes ───────────────────────────────────────────────────────── */
	@keyframes iou-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.55rem) scale(1.06);
		}
		65% {
			transform: translateY(0.08rem) scale(0.99);
		}
		100% {
			transform: translateY(0) scale(1);
		}
	}

	@keyframes iou-hint-pulse {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-0.2rem) scale(1.015);
		}
	}

	@keyframes iou-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.35rem) rotate(-2.2deg);
		}
		40% {
			transform: translateX(0.35rem) rotate(2.2deg);
		}
		60% {
			transform: translateX(-0.25rem) rotate(-1.4deg);
		}
		80% {
			transform: translateX(0.2rem) rotate(1deg);
		}
	}

	@keyframes iou-arrow-pop {
		0% {
			transform: scale(0) rotate(-25deg);
		}
		100% {
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes iou-label-pop {
		0% {
			transform: translateX(-50%) translateY(8px) scale(0.6);
			opacity: 0;
		}
		100% {
			transform: translateX(-50%) translateY(0) scale(1);
			opacity: 1;
		}
	}

	@keyframes iou-spark-fly {
		0% {
			opacity: 1;
			transform: translate(0, 0) scale(0.4) rotate(0deg);
		}
		70% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(1.05) rotate(var(--rot));
		}
	}

	@keyframes iou-bunny-hop {
		0% {
			transform: translateY(0) rotate(0);
		}
		30% {
			transform: translateY(-1.1rem) rotate(-4deg) scale(1.04);
		}
		55% {
			transform: translateY(0.12rem) rotate(2deg) scale(0.98);
		}
		75% {
			transform: translateY(-0.35rem) rotate(-1deg);
		}
		100% {
			transform: translateY(0) rotate(0);
		}
	}

	@keyframes iou-dish-fly {
		0% {
			transform: translate(0, 0) rotate(-4deg) scale(1);
		}
		100% {
			transform: translate(var(--dx, 0px), var(--dy, 0px)) rotate(0deg) scale(0.94);
		}
	}

	@keyframes iou-done-pop {
		0% {
			transform: scale(0.72);
			opacity: 0;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes iou-star-pop {
		0% {
			transform: scale(0) rotate(-30deg);
			opacity: 0;
		}
		100% {
			transform: scale(1) rotate(0deg);
			opacity: 1;
		}
	}

	@keyframes iou-ghost-bob {
		0% {
			transform: translateY(0) rotate(-3deg);
		}
		100% {
			transform: translateY(-0.3rem) rotate(3deg);
		}
	}

	@keyframes iou-steam-wisp {
		0% {
			transform: translateX(-50%) translateY(0.2rem) scale(0.8) rotate(-8deg);
			opacity: 0.2;
		}
		50% {
			transform: translateX(-50%) translateY(-0.15rem) scale(1.05) rotate(4deg);
			opacity: 0.9;
		}
		100% {
			transform: translateX(-50%) translateY(-0.5rem) scale(0.85) rotate(-4deg);
			opacity: 0;
		}
	}

	@keyframes ka-beam-breathe {
		0%,
		100% {
			opacity: 0.55;
		}
		50% {
			opacity: 0.9;
		}
	}

	@keyframes ka-sun-glow {
		0%,
		100% {
			transform: scale(1);
			box-shadow:
				0 0 0 0.5rem rgba(255, 230, 128, 0.28),
				0 0 1.6rem rgba(255, 204, 70, 0.8);
		}
		50% {
			transform: scale(1.06);
			box-shadow:
				0 0 0 0.65rem rgba(255, 230, 128, 0.35),
				0 0 2.2rem rgba(255, 204, 70, 1);
		}
	}

	@keyframes ka-cloud-drift {
		0% {
			transform: translateX(-0.4rem);
		}
		100% {
			transform: translateX(0.6rem);
		}
	}

	@keyframes ka-pan-sway {
		0% {
			transform: rotate(-3deg);
		}
		100% {
			transform: rotate(3deg);
		}
	}

	@keyframes ka-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.3rem) scale(0.7) rotate(-6deg);
		}
		30% {
			opacity: 0.85;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.5rem) scale(1.25) rotate(10deg);
		}
	}

	@keyframes ka-dish-wiggle {
		0%,
		100% {
			transform: rotate(-4deg) translateY(0);
		}
		50% {
			transform: rotate(4deg) translateY(-0.14rem);
		}
	}

	/* ── Mobile ──────────────────────────────────────────────────────────── */
	@media (max-width: 720px) {
		.iou-prompt {
			font-size: 1.45rem;
		}

		.iou-helper {
			font-size: 0.78rem;
			border-radius: 0.9rem;
		}

		.iou-feedback {
			font-size: 1.15rem;
			min-height: 1.7rem;
		}

		.iou-stage {
			min-height: 33rem;
		}

		.iou-howto {
			top: 0.38rem;
			max-width: 94%;
			padding: 0.16rem 0.5rem 0.18rem;
			font-size: 0.6rem;
		}

		.k-icon {
			width: 2.5rem;
			height: 2.2rem;
		}

		.iou-arrow {
			top: -0.5rem;
			right: -0.35rem;
			width: 1.5rem;
			height: 1.5rem;
			font-size: 0.82rem;
		}

		.iou-label {
			bottom: -0.72rem;
			padding: 0.14rem 0.5rem 0.18rem;
			font-size: 0.7rem;
		}

		.iou-spark {
			width: 0.4rem;
			height: 0.4rem;
			margin: -0.2rem 0 0 -0.2rem;
		}

		.ka-window {
			left: 3%;
			top: 5%;
			width: 37%;
			height: 23%;
			min-width: 0;
			max-width: none;
			border-width: 0.34rem;
		}

		.ka-window::before {
			width: 0.2rem;
		}

		.ka-window::after {
			height: 0.2rem;
		}

		.ka-sun {
			width: 1.9rem;
			height: 1.9rem;
		}

		.ka-cloud {
			height: 0.6rem;
		}

		.ka-cloud-1 {
			width: 1.9rem;
		}

		.ka-cloud-2 {
			width: 1.4rem;
		}

		.ka-valance {
			left: 1.2%;
			top: 3.4%;
			width: 41%;
			height: 1.2rem;
			border-radius: 0 0 1.1rem 1.1rem;
		}

		.ka-drape {
			width: 0.62rem;
		}

		.ka-sill {
			height: 0.5rem;
		}

		.ka-daisy {
			width: 0.4rem;
			height: 0.4rem;
			bottom: 0.42rem;
		}

		.ka-daisy-1 {
			left: 26%;
		}

		.ka-daisy-2 {
			left: 48%;
			bottom: 0.34rem;
		}

		.ka-daisy-3 {
			left: 70%;
		}

		.ka-rail {
			left: 42%;
			top: 8%;
			width: 22%;
			height: 0.3rem;
		}

		.ka-pans {
			left: 42%;
			top: 8%;
			width: 22%;
			height: 3.4rem;
		}

		.ka-pan {
			width: 1.6rem;
			height: 1.6rem;
		}

		.ka-pan::before {
			height: 0.8rem;
			width: 0.2rem;
		}

		.ka-pan-1 {
			width: 1.8rem;
			height: 1.8rem;
		}

		.ka-pan-2 {
			width: 1.5rem;
			height: 1.5rem;
		}

		.ka-pan-3 {
			width: 1.2rem;
			height: 1.2rem;
		}

		.ka-shelf {
			right: 3%;
			top: 5.4%;
			width: 38%;
			height: 4.3rem;
		}

		.ka-shelf::before {
			bottom: 0.72rem;
			height: 0.4rem;
		}

		.ka-jar {
			bottom: 1.08rem;
			width: 1.35rem;
			border-width: 1.5px;
			box-shadow:
				0 0.18rem 0.25rem rgba(90, 55, 25, 0.25),
				inset 0 -0.6rem 0 var(--fill, #f5a623);
		}

		.ka-jar::before {
			top: -0.3rem;
			height: 0.32rem;
		}

		.ka-jar::after {
			left: 0.15rem;
			right: 0.15rem;
			top: 0.22rem;
			height: 0.2rem;
		}

		.ka-jar-1 {
			left: 2%;
			height: 1.85rem;
		}

		.ka-jar-2 {
			left: 27%;
			height: 1.5rem;
		}

		.ka-jar-3 {
			left: 51%;
			height: 2.05rem;
		}

		.ka-jar-4 {
			left: 75%;
			width: 1.25rem;
			height: 1.65rem;
		}

		.ka-herb {
			display: none;
		}

		.ka-kettle {
			left: 3%;
			bottom: 31%;
			width: 2.7rem;
			height: 2.2rem;
		}

		.ka-kettle::before {
			width: 0.9rem;
			height: 0.45rem;
		}

		.ka-kettle::after {
			height: 1rem;
			border-width: 0.24rem;
		}

		.ka-steam {
			width: 0.45rem;
			height: 0.9rem;
		}

		.ka-bunny {
			right: 3%;
			top: 24%;
			width: 5.1rem;
			height: 5.1rem;
		}

		.ka-card {
			width: 9.6rem;
			margin: 3.45rem auto 0;
			padding: 0.4rem 0.4rem 0.32rem;
			border-radius: 0.85rem;
		}

		.ka-frame {
			padding: 0.2rem;
			border-radius: 0.62rem;
		}

		.ka-picture {
			border-radius: 0.42rem;
		}

		.ka-tape {
			width: 2.1rem;
			height: 0.66rem;
		}

		.ka-tape-a {
			top: -0.35rem;
			left: -0.5rem;
		}

		.ka-tape-b {
			right: -0.5rem;
			bottom: -0.3rem;
		}

		.ka-doodle {
			height: 0.6rem;
			padding-top: 0.22rem;
		}

		.ka-doodle i {
			height: 0.18rem;
		}

		.ka-doodle i:nth-child(1) {
			width: 1.5rem;
		}

		.ka-doodle i:nth-child(2) {
			width: 0.6rem;
		}

		.ka-doodle i:nth-child(3) {
			width: 1rem;
		}

		.ka-dish {
			left: -1.05rem;
			bottom: -1rem;
			width: 2.7rem;
			height: 2.7rem;
			border-width: 2.5px;
			box-shadow:
				0 0.2rem 0 #c98214,
				0 0.4rem 0.6rem rgba(90, 55, 20, 0.32),
				0 0 0 0.18rem #fffdf7;
		}

		.ka-dish-thumb {
			inset: 0.3rem;
		}

		.ka-dish-grip {
			width: 0.95rem;
			height: 0.95rem;
			right: -0.3rem;
			top: -0.3rem;
			font-size: 0.55rem;
		}

		.iou-mats {
			gap: 0.42rem;
			padding: 0 0.42rem;
			margin-bottom: 0.9rem;
		}

		.iou-mat {
			gap: 0.2rem;
			min-height: 6.5rem;
			padding: 0.42rem 0.2rem 0.36rem;
			border-radius: 0.95rem;
			border-width: 1.5px;
			box-shadow:
				0 0.3rem 0 #d7b481,
				0 0.6rem 0.8rem rgba(110, 75, 35, 0.22),
				inset 0 0 0 2px #fffdf8;
		}

		.iou-mat::before {
			inset: 0.24rem;
			border-radius: 0.68rem;
			border-width: 1.5px;
		}

		.iou-word {
			font-size: 0.86rem;
			padding: 0.08rem 0.5rem 0.12rem;
			border-width: 1.5px;
		}

		.iou-win {
			margin: 0.25rem;
			padding: 0.9rem 0.6rem;
		}

		.iou-win-art {
			gap: 0.7rem;
			padding: 0.45rem 1rem;
		}

		.iou-win-cue {
			width: 3.9rem;
			height: 3.9rem;
		}
	}

	/* ── Reduced motion ──────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.iou-wrap :global(.batch-scene-art),
		.iou-wrap :global(.batch-scene-art *),
		.iou-wrap :global(.idle-bob),
		.iou-wrap :global(.idle-sway),
		.iou-wrap :global(.lumi-sun-rays) {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.iou-wrap *,
		.iou-wrap *::before,
		.iou-wrap *::after,
		.iou-ghost,
		.iou-ghost *,
		.iou-ghost *::before,
		.iou-ghost *::after {
			animation: none !important;
			transition-duration: 0s !important;
			transition-delay: 0s !important;
			scroll-behavior: auto !important;
		}

		.iou-wrap .iou-burst {
			display: none !important;
		}

		.iou-wrap .iou-win-art,
		.iou-wrap .iou-win-stars span {
			opacity: 1 !important;
			transform: none !important;
		}

		.iou-wrap .ka-steam {
			opacity: 0.45;
		}

		.iou-wrap .ka-beam {
			opacity: 0.5;
		}
	}
</style>
