<script lang="ts">
	/**
	 * Hungry or thirsty — Golden lakeside picnic (Round-2 pick A).
	 * A golden-hour lake picnic: low amber sun, sailboat, lily pads, cattails, 6 glowing
	 * lantern bulbs, butterflies, red gingham, hamper, honey jar and ceramic plates.
	 * The cue sits on the middle plate in real option order; tap the matching hungry /
	 * thirsty plate OR drag the cue plate onto it (pointer/touch ghost, hover glow, Esc
	 * cancels). Correct plates hold honey + green with 6 sparks for 1040 ms while the
	 * current pip waits empty, then the pip fills and the round advances (or the win
	 * card shows). A wrong plate wobbles coral with a 900 ms lock that ignores taps.
	 * Hints arrive after 20 s idle or "? Help": stage 1 explains the rule, stage 2
	 * honey-highlights the right plate.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		CUE_ANSWER,
		MAX_HUNGRY_THIRSTY_LEVEL,
		HUNGRY_THIRSTY_ROUNDS,
		getHungryThirstyLevel,
		pickRounds,
		type HungryThirstyId,
		type HungryThirstyRound
	} from '#lib/hungry-thirsty.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import HungryThirstyArt from '#lib/components/HungryThirstyArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const DRAG_START_PX = 6;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const LANTERNS = Array.from({ length: 6 }, (_, i) => i);
	const LILY_PADS = Array.from({ length: 3 }, (_, i) => i);
	const REEDS = Array.from({ length: 5 }, (_, i) => i);

	interface DragState {
		pointerId: number;
		startX: number;
		startY: number;
		x: number;
		y: number;
		moved: boolean;
		over: HungryThirstyId | null;
	}

	let rounds = $state<HungryThirstyRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: HUNGRY_THIRSTY_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<HungryThirstyId | null>(null);
	let wrongPick = $state<HungryThirstyId | null>(null);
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
	let suppressClickUntil = 0;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getHungryThirstyLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const lastRound = $derived(
		rounds !== null && rounds.length > 0 ? (rounds[rounds.length - 1] ?? null) : null
	);
	const answerValue = $derived(current ? (CUE_ANSWER[current.cue] ?? current.answer) : null);
	const answerIndex = $derived(current && answerValue ? current.options.indexOf(answerValue) : -1);
	const lastAnswer = $derived(lastRound ? (CUE_ANSWER[lastRound.cue] ?? lastRound.answer) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);
	const hintValue = $derived(hintsVisible && stage === 2 ? answerValue : null);
	const dragging = $derived(!!drag && drag.moved);
	const dragOver = $derived(drag?.moved ? drag.over : null);
	const cueStyle = $derived(
		dragging && drag
			? `transform: translate(${drag.x - drag.startX}px, ${drag.y - drag.startY}px) scale(1.05) rotate(-2deg);`
			: ''
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/hungry-thirsty', { locale }));
	const nextHref = $derived(localizeHref(`/play/hungry-thirsty/${levelNumber + 1}`, { locale }));

	function labelFor(value: HungryThirstyId): string {
		return value === 'hungry' ? m.hunger_hungry() : m.hunger_thirsty();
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
		picked = null;
		wrongPick = null;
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
		pips = Array.from({ length: HUNGRY_THIRSTY_ROUNDS }, () => false);
		won = false;
		feedback = null;
		picked = null;
		wrongPick = null;
		drag = null;
		suppressClickUntil = 0;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: HUNGRY_THIRSTY_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		picked = null;
		wrongPick = null;
		drag = null;
		suppressClickUntil = 0;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['hungry-thirsty'].cleared, levelNumber);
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
		return () => query.removeEventListener('change', onChange);
	});

	function askForHelp(): void {
		if (won || rounds === null || current === null || feedback !== null) return;
		manualHints += 1;
		poke();
	}

	function answer(value: HungryThirstyId): void {
		if (
			!alive ||
			won ||
			rounds === null ||
			current === null ||
			answerValue === null ||
			feedback !== null
		) {
			return;
		}
		poke();
		const roundAt = roundIndex;
		const last = roundAt + 1 >= HUNGRY_THIRSTY_ROUNDS;
		drag = null;
		if (value === answerValue) {
			clearRoundTimers();
			picked = value;
			wrongPick = null;
			feedback = 'correct';
			playSfx('correct');
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, slot) => (slot === roundAt ? true : done));
				if (last) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'hungry-thirsty', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					feedback = null;
					picked = null;
					wrongPick = null;
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
			misses += 1;
			picked = value;
			wrongPick = value;
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				picked = null;
				wrongPick = null;
			}, WRONG_MS);
		}
	}

	// ── Pointer drag (cue plate → answer plate) ────────────────────────────
	function plateAt(x: number, y: number): HungryThirstyId | null {
		if (typeof document === 'undefined' || current === null) return null;
		const hit = document.elementFromPoint(x, y);
		const zone = hit?.closest<HTMLElement>('[data-drop="plate"]');
		const option = zone?.getAttribute('data-option') as HungryThirstyId | null;
		return option && current.options.includes(option) ? option : null;
	}

	function startDrag(event: PointerEvent): void {
		if (
			!alive ||
			won ||
			rounds === null ||
			current === null ||
			feedback !== null ||
			drag ||
			(event.pointerType === 'mouse' && event.button !== 0)
		) {
			return;
		}
		event.preventDefault();
		suppressClickUntil = 0;
		drag = {
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			x: event.clientX,
			y: event.clientY,
			moved: false,
			over: null
		};
	}

	function cueSource(node: HTMLElement) {
		const down = (event: PointerEvent) => startDrag(event);
		node.addEventListener('pointerdown', down);
		return { destroy: () => node.removeEventListener('pointerdown', down) };
	}

	function onWindowPointerMove(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		if (event.cancelable) event.preventDefault();
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		const moved = drag.moved || Math.hypot(dx, dy) >= DRAG_START_PX;
		drag = {
			...drag,
			x: event.clientX,
			y: event.clientY,
			moved,
			over: moved ? plateAt(event.clientX, event.clientY) : null
		};
	}

	function finishDrag(cancelled: boolean): void {
		if (!drag) return;
		const finished = drag;
		drag = null;
		if (finished.moved) suppressClickUntil = performance.now() + 320;
		if (!cancelled && finished.moved && finished.over) answer(finished.over);
	}

	function onWindowPointerUp(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		finishDrag(false);
	}

	function onWindowPointerCancel(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		finishDrag(true);
	}

	function onWindowBlur(): void {
		if (drag) finishDrag(true);
	}

	function onKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && drag) {
			event.preventDefault();
			finishDrag(true);
		}
	}

	function tapOption(option: HungryThirstyId): void {
		if (performance.now() < suppressClickUntil) return;
		answer(option);
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
		drag = null;
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.hunger_name()}</title>
</svelte:head>

<svelte:window
	onpointermove={onWindowPointerMove}
	onpointerup={onWindowPointerUp}
	onpointercancel={onWindowPointerCancel}
	onblur={onWindowBlur}
	onkeydown={onKeydown}
/>

{#snippet answerIcon(option: HungryThirstyId)}
	<span class="ht-icon-wrap" aria-hidden="true">
		<span
			class="ht-icon"
			class:ht-icon-food={option === 'hungry'}
			class:ht-icon-drink={option === 'thirsty'}
		></span>
	</span>
{/snippet}

{#snippet sparks()}
	<span class="gp-burst ht-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="gp-spark ht-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="ht-prompt">…</p>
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
	<div class="card ht-card">
		{#if !won && current && answerValue}
			<div class="game-top">
				<h2 class="ht-level-title">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>

			<div class="ht-wrap" class:reduced>
				<div class="ht-ask">
					<div class="ht-ask-icon" aria-hidden="true">
						<span class="ht-icon ht-icon-food"></span>
						<span class="ht-ask-or">·</span>
						<span class="ht-icon ht-icon-drink"></span>
					</div>
					<div class="ht-ask-copy">
						<p class="ht-prompt"><span class="ht-prompt-text">{m.hunger_prompt()}</span></p>
						<p class="ht-hint">{m.hunger_hint()}</p>
					</div>
				</div>

				<div class="ht-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span
							class="pip ht-pip"
							class:full={done}
							data-pip={index}
							data-full={done ? 'true' : 'false'}
						></span>
					{/each}
				</div>

				<p class="ht-helper" aria-live="polite">{m.hunger_plate_hint()}</p>

				{#key roundIndex}
					<div
						class="ht-stage gp-stage"
						class:good={correct}
						class:wrong={wrongActive}
						data-variant="A"
						data-mechanic="A"
						data-level={levelNumber}
						data-phase="answer"
						data-board={roundIndex + 1}
						data-cue={current.cue}
						data-answer={answerValue}
						data-answer-index={answerIndex}
						data-options={current.options.join(',')}
						data-feedback={feedback ?? ''}
						data-picked={picked ?? ''}
						data-dragging={drag ? 'true' : 'false'}
						data-drag-moved={dragging ? 'true' : 'false'}
						data-drag-over={dragOver ?? ''}
						data-stage={stage}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
					>
						<div class="gp-scene" aria-hidden="true">
							<span class="gp-glow"></span>
							<span class="gp-sun"></span>
							<span class="gp-cloud gp-cloud-1"></span>
							<span class="gp-cloud gp-cloud-2"></span>
							<span class="gp-cloud gp-cloud-3"></span>
							<span class="gp-hill gp-hill-1"></span>
							<span class="gp-hill gp-hill-2"></span>
							<span class="gp-lake"><i class="gp-lake-shine"></i></span>
							<span class="gp-boat">
								<i class="gp-boat-hull"></i>
								<i class="gp-boat-mast"></i>
								<i class="gp-boat-sail gp-sail-main"></i>
								<i class="gp-boat-sail gp-sail-jib"></i>
							</span>
							{#each LILY_PADS as pad (pad)}
								<i class="gp-pad gp-pad-{pad + 1}"></i>
							{/each}
							{#each REEDS as reed (reed)}
								<i class="gp-reed gp-reed-{reed + 1}"><b></b></i>
							{/each}
							<span class="gp-bank"></span>
							<span class="gp-lights">
								{#each LANTERNS as lantern (lantern)}
									<i class="gp-bulb gp-bulb-{lantern + 1}"></i>
								{/each}
							</span>
							<i class="gp-flower gp-flower-1"></i>
							<i class="gp-flower gp-flower-2"></i>
							<i class="gp-flower gp-flower-3"></i>
							<i class="gp-flower gp-flower-4"></i>
							<i class="gp-butterfly gp-butterfly-1"></i>
							<i class="gp-butterfly gp-butterfly-2"></i>
						</div>
						<div class="gp-bunny ht-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={roundIndex} />
						</div>
						<div class="gp-hamper" aria-hidden="true">
							<i class="gp-hamper-handle"></i>
							<i class="gp-hamper-cloth"></i>
							<i class="gp-hamper-lid"></i>
							<i class="gp-hamper-body"></i>
							<i class="gp-hamper-buckle"></i>
						</div>
						<div class="gp-jar" aria-hidden="true">
							<i class="gp-jar-lid"></i>
							<i class="gp-jar-body"></i>
							<i class="gp-jar-label"></i>
						</div>
						<div class="gp-blanket">
							<div
								class="gp-cue ht-cue"
								class:good={correct}
								class:dragging
								class:over={!!dragOver}
								use:cueSource
								data-drag-source="cue"
								data-cue={current.cue}
								role="img"
								aria-label={m.hunger_prompt()}
								style={cueStyle}
							>
								<span class="gp-plate">
									<span class="gp-plate-ring"></span>
									<span class="gp-cue-art"><HungryThirstyArt cue={current.cue} /></span>
								</span>
							</div>
							<div class="gp-answers ht-options" role="group" aria-label={m.hunger_prompt()}>
								{#each current.options as option, index (option)}
									{@const chosen = correct && option === answerValue}
									{@const bad = wrongActive && option === picked}
									{@const hinted = hintValue === option}
									<button
										type="button"
										class="gp-answer ht-option"
										class:good={chosen}
										class:wrong={bad}
										class:hint={hinted}
										class:drag-over={dragOver === option && dragging}
										data-option={option}
										data-index={index}
										data-note={option === 'hungry' ? 'food' : 'drink'}
										data-drop="plate"
										data-correct={option === answerValue ? 'true' : 'false'}
										data-hinted={hinted ? 'true' : 'false'}
										aria-label={labelFor(option)}
										disabled={feedback !== null}
										onclick={() => tapOption(option)}
									>
										{@render answerIcon(option)}
										<span class="gp-word ht-word">{labelFor(option)}</span>
										{#if chosen}
											{@render sparks()}
										{/if}
									</button>
								{/each}
							</div>
						</div>
					</div>
				{/key}

				<p
					class="feedback ht-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box ht-hintbox" data-hint-stage={stage} aria-live="polite">
						{#if stage === 1}
							{m.hunger_plate_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won && lastRound && lastAnswer}
			<div class="ht-wrap" class:reduced>
				<div
					class="ht-stage gp-stage gp-done"
					data-variant="A"
					data-mechanic="A"
					data-level={levelNumber}
					data-phase="done"
					data-board={HUNGRY_THIRSTY_ROUNDS}
					data-cue={lastRound.cue}
					data-answer={lastAnswer}
					data-answer-index={lastRound.options.indexOf(lastAnswer)}
					data-options={lastRound.options.join(',')}
					data-feedback="correct"
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					<Confetti />
					<div class="ht-done win">
						<div class="ht-win-art" aria-hidden="true">
							<span class="ht-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="ht-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="ht-done-sub">{m.cheer()}</p>
						<div class="ht-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_HUNGRY_THIRSTY_LEVEL}
							<p class="ht-finish">{m.finishGame()}</p>
						{/if}
						<div class="actions ht-actions">
							{#if levelNumber < MAX_HUNGRY_THIRSTY_LEVEL}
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
			<p class="ht-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.ht-card {
		max-width: 46rem;
		margin: 0 auto;
		padding: 1.25rem 1.35rem 1.1rem;
	}

	.ht-level-title {
		margin: 0;
		font-size: 1.75rem;
		line-height: 1.15;
	}

	.ht-wrap {
		max-width: 41rem;
		margin: 0.35rem auto 0;
	}

	/* ── Shared hungry-or-thirsty chrome (ht-) ────────────────────────────── */
	.ht-pips {
		display: flex;
		justify-content: center;
		gap: 0.55rem;
		margin: 0.5rem 0 0.3rem;
	}

	.ht-pips .pip {
		width: 1.2rem;
		height: 1.2rem;
		background: #ead9bd;
		border: 2px solid var(--line);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.ht-pips .pip.full {
		background: var(--honey);
		border-color: var(--honey);
		transform: scale(1.12);
	}

	.ht-ask {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
		margin: 0.55rem auto 0.4rem;
		max-width: 35rem;
		padding: 0.5rem 0.85rem;
		border-radius: 1.15rem;
		border: 2px solid #f1dcb9;
		background: #fffaf0;
		box-shadow: 0 0.25rem 0.6rem rgba(120, 80, 30, 0.08);
	}

	.ht-ask-icon {
		flex: none;
		display: flex;
		align-items: center;
		gap: 0.28rem;
		padding: 0.3rem 0.42rem;
		border-radius: 999px;
		background: #ffffff;
		border: 2px solid #f3e3c8;
	}

	.ht-ask-or {
		font-size: 0.8rem;
		font-weight: 800;
		color: #b07a3a;
	}

	.ht-ask-copy {
		min-width: 0;
		text-align: left;
	}

	.ht-prompt {
		margin: 0;
		font-size: clamp(1.3rem, 2.8vw, 1.65rem);
		font-weight: 800;
		line-height: 1.12;
		color: var(--ink);
	}

	.ht-hint {
		margin: 0.12rem 0 0;
		font-size: 0.82rem;
		font-weight: 600;
		line-height: 1.3;
		color: var(--ink-soft);
	}

	.ht-helper {
		margin: 0.3rem auto 0.5rem;
		max-width: 36rem;
		text-align: center;
		font-size: 0.88rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.36rem 0.7rem;
		border-radius: 0.85rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
	}

	.ht-feedback {
		margin: 0.45rem 0 0;
		font-size: 1.5rem;
		font-weight: 800;
	}

	.ht-hintbox {
		margin-top: 0.8rem;
		padding: 0.7rem 1rem;
		font-size: 1.05rem;
	}

	/* ── Shared icons ─────────────────────────────────────────────────────── */
	.ht-icon-wrap {
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 999px;
		flex: none;
	}

	.ht-icon {
		position: relative;
		display: block;
	}

	.ht-icon-food {
		width: 1.4rem;
		height: 0.98rem;
		border-radius: 0.56rem 0.56rem 0.3rem 0.3rem;
		background:
			linear-gradient(
				115deg,
				transparent 40%,
				rgba(255, 248, 230, 0.85) 40% 50%,
				transparent 50% 68%,
				rgba(255, 248, 230, 0.85) 68% 78%,
				transparent 78%
			),
			linear-gradient(180deg, #f8c873, #e09a44 62%, #c47c2c);
		box-shadow: inset 0 -0.14rem 0 rgba(140, 82, 24, 0.35);
	}

	.ht-icon-drink {
		width: 0.95rem;
		height: 0.95rem;
		border-radius: 0 50% 50% 50%;
		transform: rotate(45deg);
		background: linear-gradient(135deg, #9fd6f5, #4d9fd8 70%);
		box-shadow: inset 0.16rem 0.16rem 0 rgba(255, 255, 255, 0.55);
	}

	.ht-ask-icon .ht-icon-food {
		width: 1.2rem;
		height: 0.84rem;
	}

	.ht-ask-icon .ht-icon-drink {
		width: 0.8rem;
		height: 0.8rem;
	}

	.ht-option {
		-webkit-tap-highlight-color: transparent;
	}

	.ht-option:disabled {
		cursor: default;
		opacity: 1;
	}

	.ht-option .ht-icon-wrap {
		width: 2.15rem;
		height: 2.15rem;
	}

	.ht-option[data-option='hungry'] .ht-icon-wrap {
		background: #ffe9c2;
		box-shadow: inset 0 0 0 2px #f3c274;
	}

	.ht-option[data-option='thirsty'] .ht-icon-wrap {
		background: #dff0fc;
		box-shadow: inset 0 0 0 2px #9dcdee;
	}

	.ht-option[data-option='hungry'] .ht-icon-food {
		width: 1.38rem;
		height: 0.96rem;
	}

	.ht-option[data-option='thirsty'] .ht-icon-drink {
		width: 0.94rem;
		height: 0.94rem;
	}

	.ht-word {
		font-weight: 800;
		font-size: clamp(1.02rem, 2.2vw, 1.22rem);
		line-height: 1.05;
		white-space: nowrap;
	}

	/* ── Stage base, sparks, bunny hop, win card ──────────────────────────── */
	.ht-stage {
		position: relative;
		margin-top: 0.35rem;
		border-radius: 1.5rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
		box-shadow:
			inset 0 0 0 1px rgba(255, 255, 255, 0.35),
			0 0.45rem 1.1rem rgba(90, 55, 20, 0.14);
	}

	.ht-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.4rem;
	}

	.ht-cue {
		touch-action: none;
		-webkit-user-select: none;
		user-select: none;
	}

	.ht-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 7;
		pointer-events: none;
	}

	.ht-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
		animation-duration: 700ms;
		animation-timing-function: ease-out;
		animation-fill-mode: both;
		animation-delay: var(--delay, 0ms);
	}

	.ht-bunny {
		position: absolute;
		z-index: 4;
	}

	.ht-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ht-bunny.hop {
		animation: ht-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes ht-bunny-hop {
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

	/* Win card */
	.ht-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 0.95rem 0.7rem 1.15rem;
	}

	.ht-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		width: fit-content;
		margin: 0.2rem auto 0.55rem;
		padding: 0.45rem 0.85rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.1rem;
		background: rgb(255, 250, 240);
	}

	.ht-win-cue {
		display: block;
		width: 4.4rem;
		height: 4.4rem;
	}

	.ht-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ht-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.1rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.25rem;
		line-height: 1;
	}

	.ht-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.ht-done h2 {
		margin: 0 0 0.15rem;
		font-size: 1.7rem;
	}

	.ht-done-sub {
		margin: 0 0 0.25rem;
		color: var(--ink-soft);
		font-weight: 600;
	}

	.ht-finish {
		margin: 0.4rem 0 0.2rem;
		font-weight: 700;
		color: var(--ink-soft);
	}

	.ht-actions {
		margin-top: 0.85rem;
	}

	/* ══════════════════════════════════════════════════════════════════════
   A — Golden lakeside picnic (gp-)
   ══════════════════════════════════════════════════════════════════════ */
	.gp-stage {
		padding: 0.3rem 0.55rem 0.75rem;
		background: linear-gradient(
			180deg,
			#5a6bb5 0%,
			#8a7fc0 18%,
			#d59aa8 34%,
			#f7b488 48%,
			#ffd58e 58%,
			#8fae66 58%,
			#6d9550 100%
		);
	}

	.gp-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.gp-glow {
		position: absolute;
		top: -2rem;
		left: 18%;
		right: 30%;
		height: 9rem;
		background: radial-gradient(
			ellipse at 50% 45%,
			rgba(255, 216, 128, 0.75),
			rgba(255, 180, 110, 0.25) 45%,
			transparent 72%
		);
	}

	.gp-sun {
		position: absolute;
		top: 0.95rem;
		left: 30%;
		width: 3.9rem;
		height: 3.9rem;
		margin-left: -1.95rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 36%, #fff8cf, #ffd96b 55%, #f79f3e 100%);
		box-shadow: 0 0 1.8rem 0.4rem rgba(255, 200, 96, 0.65);
		animation: gp-sun-pulse 5s ease-in-out infinite;
	}

	.gp-cloud {
		position: absolute;
		height: 1.05rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #fff7ee, #ffe6d6);
		opacity: 0.92;
		box-shadow:
			1.3rem 0.32rem 0 -0.2rem #ffe9da,
			-1.1rem 0.34rem 0 -0.26rem #fff2e8;
		animation: gp-cloud-drift 12s ease-in-out infinite alternate;
	}

	.gp-cloud-1 {
		top: 1rem;
		left: 7%;
		width: 4rem;
	}

	.gp-cloud-2 {
		top: 0.6rem;
		right: 11%;
		width: 3.4rem;
		height: 0.92rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.gp-cloud-3 {
		top: 2.35rem;
		left: 29%;
		width: 2.6rem;
		height: 0.78rem;
		opacity: 0.8;
		animation-duration: 10s;
		animation-delay: -3s;
	}

	.gp-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.gp-hill-1 {
		top: 3.3rem;
		left: -8%;
		width: 62%;
		height: 3.6rem;
		background: linear-gradient(180deg, #b78a7a, #9c7480);
	}

	.gp-hill-2 {
		top: 2.9rem;
		right: -10%;
		width: 68%;
		height: 3.9rem;
		background: linear-gradient(180deg, #a37d7e, #8a6a82);
	}

	.gp-lake {
		position: absolute;
		top: 4.75rem;
		left: 0;
		right: 0;
		height: 2.3rem;
		background: linear-gradient(180deg, #ffbf8f 0%, #e79a99 28%, #b98bb8 62%, #8c8fc8 100%);
		box-shadow: inset 0 1px 0 rgba(255, 240, 200, 0.6);
	}

	.gp-lake-shine {
		position: absolute;
		left: 36%;
		right: 36%;
		top: 0.15rem;
		height: 1.8rem;
		background: radial-gradient(
			ellipse at 50% 30%,
			rgba(255, 242, 178, 0.9),
			rgba(255, 214, 140, 0.35) 45%,
			transparent 72%
		);
		animation: gp-shine 3.4s ease-in-out infinite alternate;
	}

	.gp-boat {
		position: absolute;
		top: 4.55rem;
		left: 61%;
		width: 3.2rem;
		height: 2.4rem;
		animation: gp-boat-bob 4.6s ease-in-out infinite;
	}

	.gp-boat-hull {
		position: absolute;
		bottom: 0.32rem;
		left: 0.25rem;
		width: 2.7rem;
		height: 0.66rem;
		border-radius: 0.2rem 0.2rem 0.9rem 0.9rem;
		background: linear-gradient(180deg, #a06a44, #7c4d2c);
		transform: skewX(-8deg);
	}

	.gp-boat-mast {
		position: absolute;
		left: 50%;
		bottom: 0.9rem;
		width: 0.14rem;
		height: 1.7rem;
		background: #6d4429;
	}

	.gp-boat-sail {
		position: absolute;
		bottom: 1rem;
		width: 0;
		height: 0;
		border-style: solid;
	}

	.gp-sail-main {
		left: 52%;
		border-width: 0 0 1.45rem 1.2rem;
		border-color: transparent transparent #fff4e2 transparent;
		filter: drop-shadow(0 0.08rem 0.08rem rgba(80, 40, 20, 0.25));
	}

	.gp-sail-jib {
		right: 52%;
		border-width: 0 0.95rem 1.1rem 0;
		border-color: transparent #ffe0bf transparent transparent;
	}

	.gp-pad {
		position: absolute;
		z-index: 1;
		width: 1.15rem;
		height: 0.46rem;
		border-radius: 50%;
		background: #6fa15c;
		box-shadow: inset 0 -0.1rem 0 rgba(40, 80, 40, 0.35);
	}

	.gp-pad-1 {
		left: 10%;
		top: 6.15rem;
	}

	.gp-pad-2 {
		left: 22%;
		top: 6.45rem;
		width: 0.85rem;
	}

	.gp-pad-3 {
		right: 13%;
		top: 6.2rem;
	}

	.gp-reed {
		position: absolute;
		z-index: 2;
		top: 4.15rem;
		width: 0.16rem;
		height: 2.35rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #7fa152, #4f7a3f);
	}

	.gp-reed b {
		position: absolute;
		left: 50%;
		top: 0.12rem;
		width: 0.42rem;
		height: 0.95rem;
		margin-left: -0.21rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #a9713f, #7c4f2a);
	}

	.gp-reed-1 {
		left: 2.4%;
	}

	.gp-reed-2 {
		left: 5.6%;
		top: 4.35rem;
	}

	.gp-reed-3 {
		left: 9%;
		top: 4.2rem;
	}

	.gp-reed-4 {
		right: 2.2%;
	}

	.gp-reed-5 {
		right: 5.8%;
		top: 4.3rem;
	}

	.gp-bank {
		position: absolute;
		top: 6.9rem;
		left: 0;
		right: 0;
		bottom: 0;
		background: linear-gradient(180deg, #9bba6c 0%, #7ea457 35%, #5d8748 100%);
	}

	.gp-lights {
		position: absolute;
		top: 0.3rem;
		left: 5%;
		right: 5%;
		height: 1.4rem;
		z-index: 2;
	}

	.gp-lights::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1rem;
		border-bottom: 2px solid rgba(84, 48, 30, 0.55);
		border-radius: 0 0 50% 50% / 0 0 1rem 1rem;
	}

	.gp-bulb {
		position: absolute;
		top: 0.74rem;
		width: 0.42rem;
		height: 0.58rem;
		margin-left: -0.21rem;
		border-radius: 999px 999px 55% 55%;
		background: radial-gradient(circle at 40% 30%, #fffbe0, #ffd166 55%, #f59f2a);
		box-shadow: 0 0 0.55rem 0.16rem rgba(255, 205, 100, 0.8);
		animation: gp-bulb-glow 2.4s ease-in-out infinite;
	}

	.gp-bulb-1 {
		left: 0%;
		top: 0.7rem;
	}

	.gp-bulb-2 {
		left: 20%;
		top: 0.82rem;
		animation-delay: -0.4s;
	}

	.gp-bulb-3 {
		left: 40%;
		top: 0.94rem;
		animation-delay: -0.8s;
	}

	.gp-bulb-4 {
		left: 60%;
		top: 0.94rem;
		animation-delay: -1.2s;
	}

	.gp-bulb-5 {
		left: 80%;
		top: 0.82rem;
		animation-delay: -1.6s;
	}

	.gp-bulb-6 {
		left: 100%;
		top: 0.7rem;
		animation-delay: -2s;
	}

	.gp-butterfly {
		position: absolute;
		z-index: 3;
		width: 0.95rem;
		height: 0.7rem;
		animation: gp-butterfly-flutter 2.9s ease-in-out infinite;
	}

	.gp-butterfly::before,
	.gp-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #ffd166;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.gp-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.gp-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ff9f6b;
	}

	.gp-butterfly-1 {
		top: 2.55rem;
		left: 25%;
	}

	.gp-butterfly-2 {
		top: 4.1rem;
		left: 71%;
		animation-delay: -1.2s;
		animation-duration: 3.4s;
	}

	.gp-flower {
		position: absolute;
		z-index: 4;
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.42rem 0 0 -0.12rem #ffffff,
			-0.42rem 0 0 -0.12rem #ffffff,
			0 0.42rem 0 -0.12rem #ffffff,
			0 -0.42rem 0 -0.12rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.55);
		pointer-events: none;
	}

	.gp-flower-1 {
		left: 0.55rem;
		bottom: 0.45rem;
	}

	.gp-flower-2 {
		right: 0.6rem;
		bottom: 0.5rem;
	}

	.gp-flower-3 {
		top: 5.75rem;
		left: 12%;
		transform: scale(0.82);
	}

	.gp-flower-4 {
		top: 5.9rem;
		right: 21%;
		transform: scale(0.76);
	}

	.gp-bunny {
		top: 0.75rem;
		left: 1rem;
		width: 3.9rem;
		height: 3.9rem;
	}

	.gp-hamper {
		position: absolute;
		top: 2.55rem;
		right: 1rem;
		width: 4.6rem;
		height: 3.9rem;
		z-index: 2;
		pointer-events: none;
	}

	.gp-hamper-handle {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2.5rem;
		height: 2.1rem;
		margin-left: -1.25rem;
		border: 0.32rem solid #c58a4d;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}

	.gp-hamper-cloth {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: 1.2rem;
		height: 0.8rem;
		border-radius: 0.45rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.5rem, #fff7ec 0.5rem 1rem);
		box-shadow: 0 0.14rem 0.22rem rgba(70, 40, 12, 0.22);
		z-index: 2;
	}

	.gp-hamper-lid {
		position: absolute;
		left: 0.18rem;
		right: 0.18rem;
		top: 1.62rem;
		height: 0.7rem;
		border-radius: 0.5rem 0.5rem 0.25rem 0.25rem;
		background: linear-gradient(180deg, #d9a365, #b87c42);
		box-shadow: 0 0.1rem 0 rgba(90, 55, 20, 0.3);
		z-index: 1;
	}

	.gp-hamper-body {
		position: absolute;
		left: 0.28rem;
		right: 0.28rem;
		top: 2.1rem;
		bottom: 0;
		border-radius: 0.35rem 0.35rem 0.85rem 0.85rem;
		background: repeating-linear-gradient(0deg, #cf9552 0 0.42rem, #ad7236 0.42rem 0.6rem);
		box-shadow:
			0 0.25rem 0.5rem rgba(50, 28, 10, 0.35),
			inset 0 0.15rem 0 rgba(255, 230, 190, 0.35);
	}

	.gp-hamper-buckle {
		position: absolute;
		left: 50%;
		top: 1.7rem;
		width: 0.62rem;
		height: 0.62rem;
		margin-left: -0.31rem;
		border-radius: 0.16rem;
		background: linear-gradient(180deg, #ffe08a, #e8a93a);
		border: 1px solid #a9742a;
		z-index: 3;
	}

	.gp-jar {
		position: absolute;
		top: 4.05rem;
		right: 5.3rem;
		width: 1.55rem;
		height: 2rem;
		z-index: 2;
		pointer-events: none;
	}

	.gp-jar-body {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1.6rem;
		border-radius: 0.3rem 0.3rem 0.5rem 0.5rem;
		background: linear-gradient(180deg, #ffd980, #f0a33a 60%, #d98526);
		box-shadow:
			inset 0.18rem 0.1rem 0 rgba(255, 255, 255, 0.4),
			0 0.18rem 0.35rem rgba(50, 28, 10, 0.3);
		border: 2px solid #c88a2c;
	}

	.gp-jar-lid {
		position: absolute;
		left: 0.18rem;
		right: 0.18rem;
		top: 0.08rem;
		height: 0.42rem;
		border-radius: 0.22rem 0.22rem 0.12rem 0.12rem;
		background: repeating-linear-gradient(90deg, #fff7ec 0 0.26rem, #e4574f 0.26rem 0.52rem);
		border: 1px solid #c9a98c;
		z-index: 2;
	}

	.gp-jar-label {
		position: absolute;
		left: 0.18rem;
		right: 0.18rem;
		top: 0.92rem;
		height: 0.62rem;
		border-radius: 0.16rem;
		background: #fff8ea;
		border: 1px solid #d9b07a;
		box-shadow: inset 0 0 0 1px rgba(245, 166, 35, 0.25);
		z-index: 2;
	}

	.gp-blanket {
		position: relative;
		z-index: 3;
		margin: 6.35rem 0.4rem 0;
		padding: 0.25rem 0.8rem 0.85rem;
		border-radius: 1.3rem;
		border: 2px solid rgba(255, 255, 255, 0.6);
		background:
			repeating-linear-gradient(
				0deg,
				rgba(228, 87, 79, 0.22) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			repeating-linear-gradient(
				90deg,
				rgba(228, 87, 79, 0.22) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			#fff6e4;
		box-shadow:
			0 0.35rem 0.9rem rgba(50, 28, 12, 0.28),
			inset 0 0 0 1px rgba(255, 255, 255, 0.4);
	}

	.gp-cue {
		position: relative;
		z-index: 5;
		width: 7.8rem;
		height: 7.8rem;
		margin: -4.85rem auto 0.3rem;
		cursor: grab;
		transition: transform 180ms ease;
	}

	.gp-cue.dragging {
		cursor: grabbing;
		transition: none;
		z-index: 20;
		pointer-events: none;
	}

	.gp-cue:not(.dragging):hover {
		transform: translateY(-0.14rem) rotate(-1.5deg);
	}

	.gp-plate {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		border: 3px solid #e9cfa6;
		background: radial-gradient(circle at 50% 36%, #fffefb 0 58%, #f7e7cb 100%);
		box-shadow:
			0 0.3rem 0 #d3b07f,
			0 0.55rem 0.9rem rgba(80, 48, 16, 0.3),
			inset 0 0 0 0.22rem rgba(255, 255, 255, 0.7);
		transition: box-shadow 180ms ease;
	}

	.gp-plate-ring {
		position: absolute;
		inset: 0.45rem;
		border-radius: 50%;
		border: 2px solid rgba(245, 166, 35, 0.38);
	}

	.gp-cue-art {
		position: absolute;
		inset: 15%;
		display: grid;
		place-items: center;
	}

	.gp-cue-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gp-cue-art :global(.hunger-art) {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
	}

	.gp-cue.good .gp-plate {
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.34),
			0 0 1.5rem rgba(255, 200, 90, 0.65),
			0 0.4rem 0.9rem rgba(120, 70, 16, 0.3);
	}

	.gp-cue.good {
		animation: gp-cue-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gp-cue.over .gp-plate {
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.55),
			0 0.4rem 1rem rgba(120, 70, 16, 0.3);
	}

	.gp-answers {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
		max-width: 33rem;
		margin: 0 auto;
		justify-items: center;
	}

	.gp-answer {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.24rem;
		width: min(100%, 9.6rem);
		min-height: 44px;
		aspect-ratio: 1;
		padding: 0.45rem 0.35rem;
		border-radius: 50%;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.gp-answer {
		border: 3px solid #e8d3b4;
		background: radial-gradient(circle at 50% 34%, #fffdf7 0 60%, #f6e7cd 100%);
		box-shadow:
			0 0.32rem 0 #dcc09a,
			0 0.5rem 0.85rem rgba(80, 48, 16, 0.2);
	}

	.gp-answer[data-option='hungry'] {
		border-color: #f0b24a;
		background: radial-gradient(circle at 50% 34%, #fffaf0 0 60%, #ffe8c2 100%);
	}

	.gp-answer[data-option='thirsty'] {
		border-color: #8ec9ee;
		background: radial-gradient(circle at 50% 34%, #f6fbff 0 60%, #d6ecfb 100%);
	}

	.gp-answer:not(:disabled):hover {
		transform: translateY(-0.22rem) scale(1.035);
	}

	.gp-answer:not(:disabled):active {
		transform: scale(0.96);
	}

	.gp-answer.good {
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.3rem rgba(255, 200, 90, 0.55),
			0 0.45rem 0.8rem rgba(120, 70, 16, 0.22);
	}

	.gp-answer.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.25rem #e4574f,
			0 0 0 0.43rem rgba(228, 87, 79, 0.28),
			0 0.45rem 0.8rem rgba(140, 50, 40, 0.22);
		animation: gp-wobble 420ms ease-in-out 1;
	}

	.gp-answer.hint {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.1rem rgba(255, 200, 90, 0.55),
			0 0.35rem 0.6rem rgba(120, 70, 16, 0.25);
		animation: gp-hint-pulse 1s ease-in-out infinite;
	}

	.gp-answer.drag-over {
		border-color: #f5a623;
		transform: translateY(-0.3rem) scale(1.06);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.48rem rgba(245, 166, 35, 0.34),
			0 0 1.4rem rgba(255, 200, 90, 0.7),
			0 0.6rem 1rem rgba(120, 70, 16, 0.28);
	}

	.gp-spark {
		background: #f5a623;
		animation-name: gp-spark-fly;
	}

	.gp-spark:nth-child(2n) {
		background: #ffd166;
	}

	.gp-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes gp-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.94;
		}
		50% {
			transform: scale(1.07);
			opacity: 1;
		}
	}

	@keyframes gp-cloud-drift {
		from {
			transform: translateX(-0.55rem);
		}
		to {
			transform: translateX(0.85rem);
		}
	}

	@keyframes gp-shine {
		from {
			opacity: 0.55;
			transform: scaleX(0.9);
		}
		to {
			opacity: 1;
			transform: scaleX(1.08);
		}
	}

	@keyframes gp-boat-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-2deg);
		}
		50% {
			transform: translateY(-0.16rem) rotate(2.5deg);
		}
	}

	@keyframes gp-bulb-glow {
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

	@keyframes gp-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-4deg);
		}
		35% {
			transform: translate(0.4rem, -0.32rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.22rem, -0.5rem) rotate(-3deg);
		}
	}

	@keyframes gp-cue-hop {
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
			transform: translateY(-0.08rem) scale(1.02);
		}
	}

	@keyframes gp-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.28rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.26rem) rotate(2.5deg);
		}
		60% {
			transform: translateX(-0.2rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.14rem) rotate(1.2deg);
		}
	}

	@keyframes gp-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.025);
		}
	}

	@keyframes gp-spark-fly {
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

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.ht-card {
			padding: 0.5rem 0.95rem 0.45rem;
		}

		.ht-level-title {
			font-size: 1.5rem;
		}

		.ht-ask {
			gap: 0.55rem;
			margin: 0.1rem auto 0.15rem;
			padding: 0.25rem 0.65rem;
		}

		.ht-prompt {
			font-size: 1.2rem;
			line-height: 1.1;
		}

		.ht-hint {
			font-size: 0.72rem;
			line-height: 1.2;
		}

		.ht-pips {
			margin: 0.2rem 0 0.1rem;
		}

		.ht-helper {
			margin: 0.1rem auto 0.15rem;
			padding: 0.2rem 0.55rem;
			font-size: 0.76rem;
			line-height: 1.3;
			border-radius: 0.9rem;
		}

		.ht-feedback {
			margin: 0.25rem 0 0;
			font-size: 1.15rem;
			line-height: 1.1;
		}

		.ht-feedback:empty {
			display: none;
		}

		.ht-stage {
			margin-top: 0.2rem;
			border-radius: 1.15rem;
		}

		.gp-stage {
			padding: 0.25rem 0.4rem 0.65rem;
		}

		.gp-bunny {
			top: 0.6rem;
			left: 0.55rem;
			width: 3rem;
			height: 3rem;
		}

		.gp-hamper {
			top: 2.2rem;
			right: 0.55rem;
			width: 3.7rem;
			height: 3.2rem;
		}

		.gp-hamper-handle {
			width: 2rem;
			height: 1.7rem;
			margin-left: -1rem;
			border-width: 0.26rem;
		}

		.gp-hamper-cloth {
			top: 1rem;
			height: 0.65rem;
		}

		.gp-hamper-lid {
			top: 1.36rem;
			height: 0.58rem;
		}

		.gp-hamper-body {
			top: 1.78rem;
		}

		.gp-hamper-buckle {
			top: 1.42rem;
			width: 0.5rem;
			height: 0.5rem;
			margin-left: -0.25rem;
		}

		.gp-jar {
			top: 3.6rem;
			right: 4.3rem;
			width: 1.3rem;
			height: 1.7rem;
		}

		.gp-jar-body {
			height: 1.35rem;
		}

		.gp-jar-label {
			top: 0.78rem;
			height: 0.52rem;
		}

		.gp-blanket {
			margin: 5rem 0.25rem 0;
			padding: 0.2rem 0.5rem 0.65rem;
		}

		.gp-cue {
			width: 6.6rem;
			height: 6.6rem;
			margin: -4.15rem auto 0.25rem;
		}

		.gp-answers {
			gap: 0.55rem;
		}

		.gp-answer {
			width: min(100%, 8.4rem);
			padding: 0.35rem 0.25rem;
		}

		.ht-word {
			font-size: 1.02rem;
		}

		.ht-win-cue {
			width: 3.6rem;
			height: 3.6rem;
		}

		.ht-done h2 {
			font-size: 1.55rem;
		}

		.ht-actions .btn {
			font-size: 1.15rem;
			padding: 0.75rem 1.5rem;
			min-height: 3.25rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	.ht-wrap.reduced :global(*),
	.ht-wrap.reduced :global(*::before),
	.ht-wrap.reduced :global(*::after) {
		animation: none !important;
		transition-duration: 0s !important;
	}

	.ht-wrap.reduced .ht-burst {
		display: none !important;
	}

	.ht-wrap.reduced .gp-answer.good,
	.ht-wrap.reduced .gp-answer.wrong,
	.ht-wrap.reduced .gp-answer.hint,
	.ht-wrap.reduced .gp-answer.drag-over,
	.ht-wrap.reduced .gp-cue.good,
	.ht-wrap.reduced .gp-bunny.hop {
		animation: none !important;
		transform: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.ht-burst {
			display: none !important;
		}

		.gp-answer.good,
		.gp-answer.wrong,
		.gp-answer.hint,
		.gp-answer.drag-over,
		.gp-cue.good,
		.gp-bunny.hop {
			animation: none !important;
			transform: none !important;
		}
	}
</style>
