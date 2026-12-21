<script lang="ts">
	/**
	 * Near or far — Golden-hour brass lever.
	 * A sunset rooftop observatory with LumiSun, stars, drifting clouds, three
	 * layered hills, a wooden deck with railing and lanterns, and a brass
	 * telescope holding the shared NearFarArt picture. A chunky brass distance
	 * lever sits below the telescope with Near/Far stops: drag the knob (live
	 * proportional zoom preview), tap a stop, or use ←/→ on the slider rail.
	 * A right answer lights the stop with a honey/green ring, shows the answer
	 * chip, six sparks, a Bunny hop, localized "Yes!" and a 1040 ms hold (the
	 * pip waits empty until the hold ends, then advances or wins). A wrong
	 * answer wobbles coral with "Try again!" and locks input for 900 ms
	 * (misses counted, no fail state). Hints arrive after 20 s idle or with
	 * "? Help": stage 1 shows nearfar_lever_help, stage 2 shows
	 * shapes_hint_this and honey-highlights the answer stop.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_NEAR_FAR_LEVEL,
		NEAR_FAR_ROUNDS,
		getNearFarLevel,
		pickRounds,
		type NearFarId,
		type NearFarRound
	} from '#lib/near-far.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import LumiSun from '#lib/components/LumiSun.svelte';
	import NearFarArt from '#lib/components/NearFarArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const DRAG_THRESHOLD = 0.25;
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.7rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.9rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.4rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.3rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.4rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.2rem', r: '-10deg', d: 55 }
	] as const;

	let rounds = $state<NearFarRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: NEAR_FAR_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<NearFarId | null>(null);
	let dragX = $state(0);
	let dragging = $state(false);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	const timers = new Set<ReturnType<typeof setTimeout>>();
	let idleTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getNearFarLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const busy = $derived(feedback !== null);
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);
	const previewScale = $derived(dragging ? (dragX < 0 ? 1 + -dragX * 0.34 : 1 - dragX * 0.3) : 1);
	const previewStop = $derived(
		dragging ? (dragX <= -DRAG_THRESHOLD ? 0 : dragX >= DRAG_THRESHOLD ? 1 : -1) : -1
	);
	const dragLabel = $derived(
		dragX <= -DRAG_THRESHOLD
			? m.nearfar_near()
			: dragX >= DRAG_THRESHOLD
				? m.nearfar_far()
				: m.nearfar_prompt()
	);
	const boardNumber = $derived(
		rounds !== null ? (won ? rounds.length : Math.min(roundIndex + 1, rounds.length)) : 1
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/near-far', { locale }));
	const nextHref = $derived(localizeHref(`/play/near-far/${levelNumber + 1}`, { locale }));

	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		return () => query.removeEventListener('change', onChange);
	});

	function labelFor(value: NearFarId): string {
		return value === 'near' ? m.nearfar_near() : m.nearfar_far();
	}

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

	function poke(): void {
		if (idleTimer) {
			clearTimeout(idleTimer);
			idleTimer = null;
		}
		if (won) return;
		idleTimer = setTimeout(() => {
			idleTimer = null;
			if (alive && !won) idleHint = true;
		}, IDLE_MS);
	}

	function clearRoundMarks(): void {
		feedback = null;
		wrongValue = null;
		dragging = false;
		dragX = 0;
	}

	function startRound(): void {
		clearRoundMarks();
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}

	function startLevel(): void {
		if (!config) return;
		clearTimers();
		const picked = pickRounds(config);
		rounds = picked;
		roundIndex = 0;
		pips = Array.from({ length: picked.length }, () => false);
		won = false;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: NEAR_FAR_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		won = false;
		clearRoundMarks();
		const cleared = loadProgress(localStorage)['near-far'].cleared;
		unlocked = isLevelOpen(cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config && syncedLevel !== levelNumber) {
			syncedLevel = levelNumber;
			syncLevel();
		}
	});

	function askForHelp(): void {
		if (won || rounds === null || current === null || busy) return;
		manualHints += 1;
		poke();
	}

	function answer(value: NearFarId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const snapshot = rounds;
		const roundAt = roundIndex;
		dragging = false;
		dragX = 0;
		if (value === current.answer) {
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			later(ADVANCE_MS, () => {
				pips = pips.map((done, index) => (index === roundAt ? true : done));
				feedback = null;
				wrongValue = null;
				if (roundAt + 1 >= snapshot.length) {
					clearTimers();
					won = true;
					playSfx('win');
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'near-far', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			});
		} else {
			misses += 1;
			wrongValue = value;
			feedback = 'wrong';
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				wrongValue = null;
			});
		}
	}

	// ── Distance lever: drag with live zoom preview + keyboard ──────────────
	function railRatio(event: PointerEvent): number {
		const rail = event.currentTarget as HTMLElement;
		const rect = rail.getBoundingClientRect();
		const half = rect.width / 2;
		if (half <= 0) return 0;
		const raw = (event.clientX - (rect.left + half)) / half;
		return Math.max(-1, Math.min(1, raw));
	}

	function onRailDown(event: PointerEvent): void {
		if (!alive || won || current === null || feedback !== null) return;
		if (event.button !== undefined && event.button !== 0) return;
		const rail = event.currentTarget as HTMLElement;
		dragging = true;
		dragX = railRatio(event);
		try {
			rail.setPointerCapture(event.pointerId);
		} catch {
			/* capture is best-effort */
		}
		event.preventDefault();
	}

	function onRailMove(event: PointerEvent): void {
		if (!dragging) return;
		dragX = railRatio(event);
	}

	function onRailUp(event: PointerEvent): void {
		if (!dragging) return;
		const final = railRatio(event);
		dragging = false;
		dragX = 0;
		if (!alive || won || current === null || feedback !== null) return;
		if (final <= -DRAG_THRESHOLD) answer(current.options[0]);
		else if (final >= DRAG_THRESHOLD) answer(current.options[1]);
	}

	function onRailCancel(): void {
		dragging = false;
		dragX = 0;
	}

	function onRailKey(event: KeyboardEvent): void {
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		event.preventDefault();
		event.stopPropagation();
		if (!alive || won || current === null || feedback !== null) return;
		if (event.key === 'ArrowLeft') answer(current.options[0]);
		else answer(current.options[1]);
	}

	onDestroy(() => {
		alive = false;
		if (idleTimer) clearTimeout(idleTimer);
		clearTimers();
	});
</script>

{#snippet sparks()}
	<span class="nf-burst burst-A" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="nf-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet stopIcon(option: NearFarId)}
	<span class="nf-stop-icon" aria-hidden="true">
		{#if option === 'near'}
			<span class="nf-ico nf-ico-lens"><i></i></span>
		{:else}
			<span class="nf-ico nf-ico-horizon"><i></i><i></i><i></i></span>
		{/if}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.nearfar_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="prompt">…</p>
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
	<div
		class="card nf-card"
		data-phase={won ? 'done' : 'answer'}
		data-board={boardNumber}
		data-feedback={won ? '' : (feedback ?? '')}
	>
		{#if !won}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			<p class="nf-prompt">{m.nearfar_prompt()}</p>
			<p class="nf-helper">{m.nearfar_lever_hint()}</p>
			<div class="pips nf-pips" aria-hidden="true">
				{#each pips as done, index (index)}
					<span
						class="pip nf-pip"
						class:full={done}
						data-pip={index}
						data-full={done ? 'true' : 'false'}
					></span>
				{/each}
			</div>
		{/if}

		{#if current || won}
			<div
				class="nf-stage nf-stage-A"
				class:good={correct}
				class:wrong={wrongActive}
				data-phase={won ? 'done' : 'answer'}
				data-board={boardNumber}
				data-total={rounds?.length ?? NEAR_FAR_ROUNDS}
				data-scene={current?.scene ?? ''}
				data-answer={current?.answer ?? ''}
				data-options={current?.options.join(',') ?? ''}
				data-feedback={won ? '' : (feedback ?? '')}
				data-misses={misses}
				data-stage={stage}
				data-dragging={dragging ? 'true' : 'false'}
			>
				{#if won}
					{#if !reduced}
						<Confetti />
					{/if}
					<div class="win nf-done">
						<div class="nf-win-art" aria-hidden="true">
							<span class="nf-win-cue nf-win-cue-apple"><FruitArt fruit="apple" i={0} /></span>
							<span class="nf-win-cue nf-win-cue-melon"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="nf-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_NEAR_FAR_LEVEL}
							<p class="nf-finish">{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_NEAR_FAR_LEVEL}
								<a class="btn" href={nextHref}>{m.nextLevel()}</a>
							{/if}
							<button class="btn secondary nf-play-again" type="button" onclick={startLevel}>
								{m.replay()}
							</button>
							<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
						</div>
					</div>
				{:else if current}
					<div class="nf-scene a-scene" aria-hidden="true">
						<span class="a-sky-glow"></span>
						<span class="a-stars"><i></i><i></i><i></i><i></i><i></i><i></i></span>
						<span class="a-sun"><LumiSun size="100%" /></span>
						<span class="a-cloud a-cloud-1"></span>
						<span class="a-cloud a-cloud-2"></span>
						<span class="a-cloud a-cloud-3"></span>
						<span class="a-birds"><i></i><i></i><i></i></span>
						<span class="a-hill a-hill-3"></span>
						<span class="a-hill a-hill-2"></span>
						<span class="a-hill a-hill-1"></span>
						<span class="a-deck"></span>
						<span class="a-rail"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
						<span class="a-lamp a-lamp-1"></span>
						<span class="a-lamp a-lamp-2"></span>
					</div>
					<div class="nf-bunny bunny-A" class:hop={correct} aria-hidden="true">
						<BunnyFace emotion="happy" i={roundIndex} />
					</div>
					<div class="nf-scope scope-A" class:glow={correct} class:shake={wrongActive}>
						<span class="nf-scope-halo" aria-hidden="true"></span>
						<span class="a-scope-stand" aria-hidden="true"></span>
						<span class="a-scope-tube" aria-hidden="true"></span>
						<div class="nf-scope-ring ring-A">
							<i class="a-rivet a-rivet-1" aria-hidden="true"></i>
							<i class="a-rivet a-rivet-2" aria-hidden="true"></i>
							<i class="a-rivet a-rivet-3" aria-hidden="true"></i>
							<i class="a-rivet a-rivet-4" aria-hidden="true"></i>
							<i class="a-rivet a-rivet-5" aria-hidden="true"></i>
							<i class="a-rivet a-rivet-6" aria-hidden="true"></i>
							<div class="nf-lens">
								<div
									class="nf-art"
									class:dragging
									class:zoom-near={correct && current.answer === 'near'}
									class:zoom-far={correct && current.answer === 'far'}
									style={`--live-scale:${previewScale};`}
								>
									<NearFarArt scene={current.scene} />
								</div>
								<span class="nf-sheen" aria-hidden="true"></span>
								<span class="a-focus-ring" aria-hidden="true"></span>
								{#if correct}
									<span class="nf-flash flash-A" aria-hidden="true"></span>
								{/if}
							</div>
							<span class="a-plate" aria-hidden="true">LUMI</span>
						</div>
						{#if correct}
							<span class="nf-this" data-this="true">{m.shapes_hint_this()}</span>
							{#if !reduced}
								{@render sparks()}
							{/if}
						{/if}
					</div>
					<div
						class="nf-lever lever-A"
						class:good={correct}
						class:wrong={wrongActive}
						role="group"
						aria-label={m.nearfar_prompt()}
					>
						{#each current.options as option, index (option)}
							{@const chosen = correct && option === current.answer}
							{@const previewed = dragging && previewStop === index}
							{@const hinted = hintsVisible && stage === 2 && option === current.answer && !chosen}
							<button
								type="button"
								class="nf-option nf-stop"
								class:stop-left={index === 0}
								class:stop-right={index === 1}
								class:stop-near={option === 'near'}
								class:stop-far={option === 'far'}
								class:good={chosen}
								class:wrong={wrongActive && option === wrongValue}
								class:preview={previewed}
								class:hint={hinted}
								data-option={option}
								data-side={index === 0 ? 'left' : 'right'}
								data-stop-word={option}
								disabled={busy}
								onclick={() => answer(option)}
							>
								{@render stopIcon(option)}
								<span class="nf-stop-word">{labelFor(option)}</span>
								<span class="nf-stop-arrow" aria-hidden="true">{index === 0 ? '←' : '→'}</span>
								{#if chosen}
									<span class="nf-answer-badge" data-answer-word={option}>{labelFor(option)}</span>
								{/if}
							</button>
							{#if index === 0}
								<div
									class="nf-rail rail-A"
									class:dragging
									role="slider"
									tabindex="0"
									aria-label={m.nearfar_prompt()}
									aria-orientation="horizontal"
									aria-valuemin="0"
									aria-valuemax="1"
									aria-valuenow={correct ? (current.answer === current.options[0] ? 0 : 1) : 0.5}
									aria-valuetext={dragLabel}
									data-dragging={dragging ? 'true' : 'false'}
									style={`--drag-x:${dragX};`}
									onpointerdown={onRailDown}
									onpointermove={onRailMove}
									onpointerup={onRailUp}
									onpointercancel={onRailCancel}
									onkeydown={onRailKey}
								>
									<span class="a-rail-groove" aria-hidden="true"></span>
									<i class="a-tick" style="left: 18%" aria-hidden="true"></i>
									<i class="a-tick" style="left: 34%" aria-hidden="true"></i>
									<i class="a-tick" style="left: 50%" aria-hidden="true"></i>
									<i class="a-tick" style="left: 66%" aria-hidden="true"></i>
									<i class="a-tick" style="left: 82%" aria-hidden="true"></i>
									<span class="nf-notch" aria-hidden="true"></span>
									<span
										class="nf-knob knob-A"
										class:dragging
										class:at-left={correct && current.answer === current.options[0]}
										class:at-right={correct && current.answer === current.options[1]}
										class:wrong={wrongActive}
										aria-hidden="true"
									></span>
								</div>
							{/if}
						{/each}
					</div>
				{/if}
			</div>
		{/if}

		{#if !won}
			<p
				class="feedback nf-feedback"
				class:good={correct}
				class:retry={wrongActive}
				aria-live="polite"
			>
				{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
			</p>
			{#if hintsVisible}
				<div class="hint-box nf-hint-box">
					{#if stage === 1}
						{m.nearfar_lever_help()}
					{:else}
						{m.shapes_hint_this()}
					{/if}
				</div>
			{/if}
		{/if}
	</div>
{/if}

<style>
	.nf-card {
		padding: 1.05rem 1.15rem 0.9rem;
	}

	.nf-card :global(.game-top h2) {
		font-size: 1.8rem;
	}

	.nf-prompt {
		margin: 0.35rem 0 0;
		text-align: center;
		font-size: 1.55rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.22;
	}

	.nf-helper {
		margin: 0.22rem auto 0;
		max-width: 33rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--ink-soft);
		line-height: 1.35;
	}

	.nf-pips {
		margin: 0.45rem 0 0.4rem;
	}

	.nf-pips .nf-pip {
		width: 1.2rem;
		height: 1.2rem;
		border-width: 2px;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.nf-pips .nf-pip.full {
		background: #ffd66e;
		border-color: #e0ac3e;
		transform: scale(1.14);
	}

	/* ── Shared stage ──────────────────────────────────────────────────────── */
	.nf-stage {
		position: relative;
		margin-top: 0.6rem;
		border-radius: 1.45rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
		padding: 0.5rem 0.7rem 0.95rem;
	}

	.nf-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3 60%, #fff7ec);
		padding: 0.35rem;
	}

	.nf-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.nf-bunny {
		position: absolute;
		z-index: 5;
		top: 0.95rem;
		left: 1.05rem;
		width: 4.35rem;
		height: 4.35rem;
	}

	.nf-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.nf-bunny.hop {
		animation: nf-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.nf-scope {
		position: relative;
		z-index: 3;
		width: fit-content;
		margin: 1.55rem auto 0;
	}

	.nf-scope-halo {
		position: absolute;
		inset: -0.55rem;
		border-radius: 50%;
		pointer-events: none;
		z-index: 1;
		opacity: 0;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.7rem 0.45rem rgba(245, 166, 35, 0.55);
		transition: opacity 200ms ease;
	}

	.nf-scope.glow .nf-scope-halo {
		opacity: 1;
	}

	.nf-scope.shake {
		animation: nf-scope-wobble 420ms ease-in-out 1;
	}

	.nf-scope-ring {
		position: relative;
		z-index: 2;
		padding: 0.7rem;
		border-radius: 50%;
	}

	.nf-lens {
		position: relative;
		width: var(--lens, 12.4rem);
		height: var(--lens, 12.4rem);
		border-radius: 50%;
		overflow: hidden;
		background: #bfe0f4;
	}

	.nf-art {
		width: 100%;
		height: 100%;
		transform-origin: center;
		transition: transform 280ms cubic-bezier(0.3, 1.3, 0.5, 1);
	}

	.nf-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.nf-art.dragging {
		transition: none;
		transform: scale(var(--live-scale, 1));
	}

	.nf-art.zoom-near {
		transform: scale(var(--zoom-near, 1.4));
	}

	.nf-art.zoom-far {
		transform: scale(var(--zoom-far, 0.6));
	}

	.nf-sheen {
		position: absolute;
		top: 8%;
		left: 13%;
		width: 36%;
		height: 22%;
		border-radius: 50%;
		background: linear-gradient(135deg, rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0));
		transform: rotate(-24deg);
		pointer-events: none;
		z-index: 4;
	}

	.nf-sheen::after {
		content: '';
		position: absolute;
		left: 76%;
		top: 150%;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.5);
	}

	.nf-flash {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		pointer-events: none;
		z-index: 5;
		animation: nf-lens-flash 640ms ease-out both;
	}

	.nf-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.nf-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: nf-spark-fly 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.nf-spark:nth-child(2n) {
		background: #ffd166;
	}

	.nf-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.nf-spark:nth-child(4n) {
		background: #f4a3a3;
	}

	.nf-this {
		position: absolute;
		left: 50%;
		top: -1rem;
		transform: translateX(-50%);
		z-index: 7;
		padding: 0.16rem 0.62rem;
		border-radius: 999px;
		background: #5da85f;
		color: #ffffff;
		font-size: 0.76rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.2rem 0.45rem rgba(40, 80, 40, 0.3);
		pointer-events: none;
		animation: nf-this-pop 380ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── Lever, stops, rail, knob ──────────────────────────────────────────── */
	.nf-lever {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: auto minmax(3.6rem, 1fr) auto;
		align-items: center;
		gap: 0.6rem;
		max-width: 34rem;
		margin: 1.4rem auto 0;
		padding: 0.72rem 0.8rem 0.6rem;
		transition:
			box-shadow 200ms ease,
			transform 200ms ease;
	}

	.nf-lever.good {
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.3),
			0 0.55rem 1rem rgba(80, 45, 15, 0.28) !important;
	}

	.nf-lever.wrong {
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.28),
			0 0.45rem 0.9rem rgba(120, 45, 40, 0.24) !important;
	}

	.nf-option {
		position: relative;
		border: 2px solid #d9b077;
		color: #6b3f14;
		font-family: inherit;
		font-weight: 800;
		line-height: 1.15;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 140ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background 180ms ease,
			color 180ms ease;
	}

	.nf-option:disabled {
		cursor: default;
	}

	.nf-option:active:not(:disabled) {
		transform: translateY(0.14rem);
	}

	.nf-stop {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.36rem;
		min-height: 3.9rem;
		min-width: 6.5rem;
		padding: 0.45rem 0.68rem;
		border-radius: 1.05rem;
		white-space: nowrap;
		transition:
			transform 150ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background 180ms ease,
			filter 160ms ease;
	}

	.nf-stop:hover:not(:disabled) {
		transform: translateY(-2px);
		filter: brightness(1.04);
	}

	.nf-stop:active:not(:disabled) {
		transform: translateY(0.16rem);
	}

	.nf-stop-icon {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
	}

	.nf-stop-word {
		display: inline-block;
		font-size: 1.28rem;
	}

	.nf-stop-arrow {
		font-size: 0.8rem;
		line-height: 1;
		opacity: 0.6;
	}

	.nf-option.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.3),
			0 0.45rem 0.85rem rgba(120, 80, 20, 0.26) !important;
		animation: nf-option-pop 420ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.nf-option.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.28),
			0 0.35rem 0.7rem rgba(140, 60, 50, 0.22) !important;
		animation: nf-option-wobble 420ms ease-in-out 1;
	}

	.nf-option.preview:not(.good):not(.wrong) {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.55),
			0 0 1rem rgba(245, 166, 35, 0.45),
			0 0.3rem 0 #b97c42 !important;
		transform: translateY(-2px);
	}

	.nf-option.hint:not(.good):not(.wrong) {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.6),
			0 0 0 0.42rem rgba(245, 166, 35, 0.26),
			0 0.3rem 0 #9a6526 !important;
		animation: nf-hint-pulse 1.1s ease-in-out infinite alternate;
	}

	.nf-answer-badge {
		position: absolute;
		left: 50%;
		top: -0.78rem;
		transform: translateX(-50%);
		z-index: 7;
		padding: 0.16rem 0.62rem;
		border-radius: 999px;
		background: rgb(245, 166, 35);
		border: 2px solid #fff7e6;
		color: rgb(255, 255, 255);
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.18rem 0.4rem rgba(140, 90, 20, 0.3);
		pointer-events: none;
		animation: nf-badge-pop 340ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* Shared icon shapes */
	.nf-ico {
		position: relative;
		display: block;
	}

	.nf-ico-lens {
		width: 1.46rem;
		height: 1.46rem;
		border-radius: 50%;
		border: 0.22rem solid currentColor;
		background: radial-gradient(circle at 34% 30%, #ffffff, #9ed0f0 55%, #5aa9e6);
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.5);
	}

	.nf-ico-lens::after {
		content: '';
		position: absolute;
		right: -0.42rem;
		bottom: -0.32rem;
		width: 0.24rem;
		height: 0.64rem;
		border-radius: 999px;
		background: currentColor;
		transform: rotate(-45deg);
	}

	.nf-ico-lens i {
		position: absolute;
		top: 18%;
		left: 20%;
		width: 34%;
		height: 22%;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.72);
	}

	.nf-ico-horizon {
		width: 1.68rem;
		height: 1.28rem;
		border-radius: 0.42rem;
		border: 2px solid currentColor;
		overflow: hidden;
		background: linear-gradient(180deg, #cfe9fb 0%, #e9f6d8 58%, #b9dd96 100%);
	}

	.nf-ico-horizon i {
		position: absolute;
		bottom: 0.18rem;
		display: block;
		border-radius: 50%;
	}

	.nf-ico-horizon i:nth-child(1) {
		left: 0.2rem;
		width: 0.24rem;
		height: 0.24rem;
		background: #f5a623;
	}

	.nf-ico-horizon i:nth-child(2) {
		left: 0.68rem;
		bottom: 0.34rem;
		width: 0.18rem;
		height: 0.18rem;
		background: #5da85f;
	}

	.nf-ico-horizon i:nth-child(3) {
		right: 0.2rem;
		width: 0.28rem;
		height: 0.28rem;
		background: #e4574f;
	}

	/* Rail + knob base */
	.nf-rail {
		position: relative;
		height: 2.85rem;
		border-radius: 999px;
		cursor: grab;
		touch-action: none;
		outline: none;
		-webkit-tap-highlight-color: transparent;
	}

	.nf-rail.dragging {
		cursor: grabbing;
	}

	.nf-rail:focus-visible {
		box-shadow:
			0 0 0 3px #fff7ec,
			0 0 0 5px #f5a623,
			inset 0 0.2rem 0.35rem rgba(40, 20, 5, 0.45);
	}

	.nf-notch {
		position: absolute;
		left: 50%;
		top: 0.55rem;
		bottom: 0.55rem;
		width: 2px;
		transform: translateX(-50%);
		border-radius: 2px;
		background: rgba(255, 247, 236, 0.42);
		pointer-events: none;
		z-index: 1;
	}

	.nf-knob {
		--rest-x: 0;
		position: absolute;
		top: 50%;
		left: calc(50% + (var(--rest-x) + var(--drag-x, 0)) * 32%);
		width: 2.95rem;
		height: 2.95rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		pointer-events: none;
		z-index: 2;
		transition:
			left 240ms cubic-bezier(0.3, 1.4, 0.5, 1),
			transform 170ms ease,
			box-shadow 180ms ease,
			filter 180ms ease;
		animation: nf-knob-glow 2.4s ease-in-out infinite;
	}

	.nf-knob.dragging {
		transition:
			left 0s linear,
			transform 170ms ease,
			box-shadow 180ms ease,
			filter 180ms ease;
		animation: none;
		transform: translate(-50%, -50%) scale(1.08);
	}

	.nf-knob.at-left {
		--rest-x: -1;
		animation: none;
	}

	.nf-knob.at-right {
		--rest-x: 1;
		animation: none;
	}

	.nf-knob.wrong {
		animation: nf-wobble 420ms ease-in-out 1;
	}

	/* ── A — Golden-hour brass lever (sunset observatory) ──────────────────── */
	.nf-stage-A {
		--lens: 12.4rem;
		--zoom-near: 1.44;
		--zoom-far: 0.56;
		border-color: #7a4a6a;
		background: linear-gradient(
			180deg,
			#2b2666 0%,
			#613c8c 16%,
			#b0507f 34%,
			#ec7c61 52%,
			#ffb262 70%,
			#ffd88c 84%,
			#3a2040 100%
		);
	}

	.a-scene {
		background:
			radial-gradient(ellipse at 80% 30%, rgba(255, 214, 130, 0.5), transparent 52%),
			linear-gradient(180deg, transparent 62%, rgba(58, 32, 64, 0.35) 100%);
	}

	.a-sky-glow {
		position: absolute;
		right: -3rem;
		top: 1.5rem;
		width: 22rem;
		height: 22rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 226, 150, 0.6),
			rgba(255, 190, 110, 0.18) 45%,
			transparent 68%
		);
		animation: nf-glow-breathe 5.5s ease-in-out infinite;
	}

	.a-stars {
		position: absolute;
		inset: 0 0 auto 0;
		height: 4.2rem;
	}

	.a-stars i {
		position: absolute;
		width: 0.17rem;
		height: 0.17rem;
		border-radius: 50%;
		background: #fff4dc;
		box-shadow: 0 0 0.35rem rgba(255, 244, 220, 0.9);
		animation: nf-star-twinkle 2.8s ease-in-out infinite;
	}

	.a-stars i:nth-child(1) {
		left: 12%;
		top: 0.55rem;
	}

	.a-stars i:nth-child(2) {
		left: 28%;
		top: 1.25rem;
		animation-delay: -0.8s;
	}

	.a-stars i:nth-child(3) {
		left: 44%;
		top: 0.45rem;
		animation-delay: -1.5s;
	}

	.a-stars i:nth-child(4) {
		left: 58%;
		top: 1.5rem;
		animation-delay: -0.4s;
	}

	.a-stars i:nth-child(5) {
		left: 71%;
		top: 0.75rem;
		animation-delay: -2s;
	}

	.a-stars i:nth-child(6) {
		left: 90%;
		top: 1.85rem;
		animation-delay: -1.1s;
	}

	.a-sun {
		position: absolute;
		top: 17%;
		right: 9%;
		width: 4.5rem;
		height: 4.5rem;
		animation: nf-sun-breathe 4.2s ease-in-out infinite;
	}

	.a-sun :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		filter: drop-shadow(0 0 0.9rem rgba(255, 214, 110, 0.8));
	}

	.a-cloud {
		position: absolute;
		height: 1.15rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #fff0d8, #ffc6a4);
		opacity: 0.92;
		box-shadow: 0 0.25rem 0.6rem rgba(110, 50, 90, 0.18);
		animation: nf-cloud-drift 13s ease-in-out infinite alternate;
	}

	.a-cloud::before,
	.a-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: inherit;
	}

	.a-cloud::before {
		left: 14%;
		top: -0.62rem;
		width: 1.9rem;
		height: 1.55rem;
	}

	.a-cloud::after {
		left: 50%;
		top: -0.46rem;
		width: 1.5rem;
		height: 1.2rem;
	}

	.a-cloud-1 {
		top: 15%;
		left: 21%;
		width: 5.6rem;
	}

	.a-cloud-2 {
		top: 26%;
		left: 56%;
		width: 4.2rem;
		height: 0.92rem;
		opacity: 0.8;
		animation-duration: 17s;
		animation-direction: alternate-reverse;
	}

	.a-cloud-3 {
		top: 9%;
		left: 63%;
		width: 3.2rem;
		height: 0.78rem;
		opacity: 0.62;
		animation-duration: 21s;
	}

	.a-birds {
		position: absolute;
		top: 30%;
		left: 48%;
		width: 4rem;
		height: 1.5rem;
		animation: nf-bird-glide 9s ease-in-out infinite alternate;
	}

	.a-birds i {
		position: absolute;
		width: 0.62rem;
		height: 0.3rem;
		border-top: 2px solid rgba(60, 28, 66, 0.7);
		border-radius: 50% 50% 0 0;
	}

	.a-birds i:nth-child(1) {
		left: 0;
		top: 0.2rem;
	}

	.a-birds i:nth-child(2) {
		left: 1.15rem;
		top: 0;
		transform: scale(0.8);
	}

	.a-birds i:nth-child(3) {
		left: 2.1rem;
		top: 0.55rem;
		transform: scale(0.65);
	}

	.a-hill {
		position: absolute;
		border-radius: 50% 50% 0 0 / 72% 72% 0 0;
		z-index: 1;
	}

	.a-hill-3 {
		left: -16%;
		bottom: 17%;
		width: 78%;
		height: 8.5rem;
		background: linear-gradient(180deg, #b65c84, #964770);
		opacity: 0.85;
	}

	.a-hill-2 {
		right: -18%;
		bottom: 15%;
		width: 74%;
		height: 7.6rem;
		background: linear-gradient(180deg, #7a4079, #5c2f68);
	}

	.a-hill-1 {
		left: 8%;
		bottom: 14%;
		width: 56%;
		height: 6rem;
		background: linear-gradient(180deg, #552c63, #3a1f4e);
	}

	.a-deck {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 21%;
		z-index: 2;
		background:
			repeating-linear-gradient(90deg, transparent 0 3.1rem, rgba(10, 4, 16, 0.35) 3.1rem 3.2rem),
			linear-gradient(180deg, #472a4f, #2a1737 45%, #1a0e25);
		border-top: 2px solid rgba(255, 190, 130, 0.35);
	}

	.a-rail {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 21%;
		height: 2.35rem;
		z-index: 3;
		display: flex;
		justify-content: space-around;
		border-top: 0.34rem solid #24122f;
	}

	.a-rail i {
		display: block;
		width: 0.34rem;
		height: 100%;
		border-radius: 0.16rem;
		background: linear-gradient(180deg, #2f1a3d, #1f102a);
	}

	.a-lamp {
		position: absolute;
		bottom: calc(21% + 2.1rem);
		width: 0.72rem;
		height: 0.95rem;
		border-radius: 0.24rem;
		z-index: 4;
		background: radial-gradient(circle at 50% 42%, #fff6c8, #ffc44d 62%, #e08a1c);
		box-shadow:
			0 0 0.9rem 0.2rem rgba(255, 196, 77, 0.75),
			0 0.55rem 0 -0.28rem #2a1735;
		animation: nf-lantern-flicker 2.8s ease-in-out infinite;
	}

	.a-lamp-1 {
		left: 7%;
	}

	.a-lamp-2 {
		right: 7%;
		animation-delay: -1.2s;
	}

	.bunny-A {
		filter: drop-shadow(0 0.25rem 0.4rem rgba(40, 15, 50, 0.4));
	}

	/* A — brass telescope */
	.scope-A {
		margin-top: 1.6rem;
	}

	.a-scope-stand {
		position: absolute;
		left: 50%;
		bottom: -1.55rem;
		width: 4.6rem;
		height: 2.6rem;
		transform: translateX(-50%);
		z-index: 0;
		clip-path: polygon(36% 0, 64% 0, 100% 100%, 0 100%);
		background: linear-gradient(180deg, #a06d2e, #5f3c17);
	}

	.a-scope-tube {
		position: absolute;
		left: -2.5rem;
		top: 42%;
		width: 6rem;
		height: 2.35rem;
		border-radius: 0.7rem;
		z-index: 0;
		transform: rotate(-22deg);
		background: linear-gradient(180deg, #f3cc7a, #c98f3d 55%, #8f5c22);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 244, 212, 0.55),
			0 0.3rem 0.5rem rgba(30, 10, 35, 0.4);
	}

	.a-scope-tube::after {
		content: '';
		position: absolute;
		left: -0.55rem;
		top: 50%;
		width: 0.7rem;
		height: 1.5rem;
		transform: translateY(-50%);
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #7a4a1e, #4d2c10);
	}

	.ring-A {
		background: conic-gradient(from 210deg, #fbe3a1, #e2ae55, #b97b2c, #f3cc7a, #c58a3a, #fbe3a1);
		border: 2px solid #8f5f25;
		box-shadow:
			0 0.42rem 0 #6f4619,
			0 0.85rem 1.3rem rgba(30, 10, 35, 0.45),
			inset 0 0.16rem 0.2rem rgba(255, 246, 214, 0.7),
			inset 0 -0.2rem 0.3rem rgba(95, 55, 15, 0.45);
	}

	.ring-A .nf-lens {
		box-shadow:
			inset 0 0.24rem 0.7rem rgba(40, 15, 30, 0.55),
			0 0 0 3px #5f3c17;
	}

	.a-rivet {
		position: absolute;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		z-index: 3;
		background: radial-gradient(circle at 35% 30%, #fff4d2, #a86c2a 75%);
		box-shadow: 0 0.08rem 0.14rem rgba(60, 30, 5, 0.5);
	}

	.a-rivet-1 {
		top: 0.16rem;
		left: 50%;
		transform: translateX(-50%);
	}

	.a-rivet-2 {
		bottom: 0.16rem;
		left: 50%;
		transform: translateX(-50%);
	}

	.a-rivet-3 {
		left: 0.2rem;
		top: 50%;
		transform: translateY(-50%);
	}

	.a-rivet-4 {
		right: 0.2rem;
		top: 50%;
		transform: translateY(-50%);
	}

	.a-rivet-5 {
		top: 0.62rem;
		right: 0.95rem;
	}

	.a-rivet-6 {
		bottom: 0.62rem;
		left: 0.95rem;
	}

	.a-plate {
		position: absolute;
		left: 50%;
		bottom: -0.82rem;
		transform: translateX(-50%);
		z-index: 4;
		padding: 0.1rem 0.56rem;
		border-radius: 999px;
		background: #3a2118;
		border: 1px solid #c58a3a;
		color: #ffd98d;
		font-size: 0.54rem;
		font-weight: 800;
		letter-spacing: 0.18em;
		line-height: 1.3;
	}

	.a-focus-ring {
		position: absolute;
		inset: 11%;
		border-radius: 50%;
		border: 2px dashed rgba(255, 244, 214, 0.55);
		z-index: 3;
		pointer-events: none;
		transition: opacity 200ms ease;
	}

	.nf-scope.glow .a-focus-ring {
		opacity: 0;
	}

	.flash-A {
		background: radial-gradient(circle, rgba(255, 236, 170, 0) 38%, rgba(255, 214, 110, 0.78) 100%);
		box-shadow: inset 0 0 0 0.35rem rgba(255, 236, 170, 0.85);
	}

	.burst-A .nf-spark {
		background: #ffd166;
	}

	/* A — lever */
	.lever-A {
		border-radius: 1.35rem;
		background: linear-gradient(180deg, #4a2d3c, #2f1b2c 55%, #241322);
		border: 1px solid rgba(255, 214, 150, 0.28);
		box-shadow:
			0 0.42rem 0 #180c17,
			0 0.75rem 1.1rem rgba(20, 5, 20, 0.45),
			inset 0 0.15rem 0 rgba(255, 214, 150, 0.22);
	}

	.lever-A .nf-stop {
		background: linear-gradient(180deg, #fff7e3, #ffd9a0);
		border-color: #d39a4a;
		color: #5c3410;
		box-shadow:
			0 0.3rem 0 #9a6526,
			0 0.45rem 0.7rem rgba(30, 10, 20, 0.35);
	}

	.lever-A .nf-stop.good {
		background: linear-gradient(180deg, #fff3c9, #ffd166);
		border-color: #f5a623;
	}

	.lever-A .nf-stop.wrong {
		background: linear-gradient(180deg, #fff1ef, #ffd0c9);
		border-color: #e4574f;
		color: #b93a34;
	}

	.rail-A {
		background: linear-gradient(180deg, #1d0f1a, #3a2030 55%, #53314a);
		box-shadow:
			inset 0 0.25rem 0.4rem rgba(0, 0, 0, 0.6),
			0 0.1rem 0 rgba(255, 214, 150, 0.25);
	}

	.a-rail-groove {
		position: absolute;
		left: 0.9rem;
		right: 0.9rem;
		top: 50%;
		height: 0.4rem;
		transform: translateY(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #e8b96a, #b0762e);
		opacity: 0.48;
		box-shadow: inset 0 0.08rem 0.12rem rgba(0, 0, 0, 0.5);
		pointer-events: none;
	}

	.a-tick {
		position: absolute;
		top: 0.34rem;
		width: 2px;
		height: 0.55rem;
		transform: translateX(-50%);
		border-radius: 2px;
		background: rgba(255, 225, 170, 0.5);
		pointer-events: none;
		z-index: 1;
	}

	.rail-A .nf-notch {
		z-index: 1;
	}

	.knob-A {
		background: radial-gradient(circle at 36% 30%, #fff4d2, #f5a623 58%, #c97e15 100%);
		border: 0.24rem solid #fff6e0;
		box-shadow:
			0 0.28rem 0.5rem rgba(20, 5, 20, 0.5),
			0 0 0 2px rgba(143, 91, 40, 0.7),
			inset 0 -0.2rem 0.3rem rgba(150, 85, 10, 0.55);
	}

	.knob-A::before {
		content: '';
		position: absolute;
		inset: 0.46rem;
		border-radius: 50%;
		border: 2px solid rgba(255, 247, 224, 0.65);
	}

	/* ── Feedback line + hint ──────────────────────────────────────────────── */
	.nf-feedback {
		margin: 0.35rem 0 0.1rem;
		min-height: 2.3rem;
	}

	.nf-hint-box {
		margin: 0.65rem auto 0;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.nf-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1.1rem 0.8rem 1.25rem;
		border-radius: 1.2rem;
		background:
			radial-gradient(circle at 82% 12%, rgba(255, 196, 107, 0.35), transparent 34%),
			radial-gradient(circle at 12% 88%, rgba(228, 87, 79, 0.14), transparent 36%);
	}

	.nf-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.8rem;
		width: fit-content;
		margin: 0 auto 0.65rem;
		padding: 0.55rem 1.05rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.3rem;
		background: rgb(255, 250, 240);
		box-shadow:
			0 0.32rem 0 #e3c9a2,
			0 0.6rem 1rem rgba(140, 100, 50, 0.18),
			inset 0 0 0 0.3rem rgba(255, 240, 214, 0.7);
	}

	.nf-win-cue {
		display: block;
		width: 4.7rem;
		height: 4.7rem;
	}

	.nf-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.nf-win-cue-apple {
		transform: rotate(-6deg);
		animation: nf-cue-bob 2.2s ease-in-out infinite;
	}

	.nf-win-cue-melon {
		transform: rotate(5deg);
		animation: nf-cue-bob 2.2s ease-in-out -1.1s infinite;
	}

	.nf-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 0.1rem 0 0.65rem;
		color: #f5a623;
		font-size: 1.45rem;
		line-height: 1;
		text-shadow: 0 0.14rem 0 rgba(160, 100, 20, 0.45);
	}

	.nf-win-stars span {
		animation: nf-star-pop 2.4s ease-in-out infinite;
	}

	.nf-win-stars span:nth-child(2) {
		transform: translateY(-3px) rotate(10deg);
		animation-delay: -0.4s;
	}

	.nf-win-stars span:nth-child(3) {
		animation-delay: -0.8s;
	}

	.nf-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.65rem;
	}

	.nf-done .cheer {
		margin: 0 0 0.45rem;
		color: var(--ink-soft);
	}

	.nf-finish {
		margin: 0 0 0.45rem;
		font-weight: 700;
	}

	.nf-play-again {
		min-height: 3rem;
		padding-inline: 1.4rem;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes nf-option-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.07) translateY(-2px);
		}
		100% {
			transform: scale(1.02);
		}
	}

	@keyframes nf-option-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.28rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.26rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.2rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.15rem) rotate(1deg);
		}
	}

	@keyframes nf-hint-pulse {
		from {
			box-shadow:
				0 0 0 0.2rem rgba(245, 166, 35, 0.55),
				0 0 0 0.38rem rgba(245, 166, 35, 0.22),
				0 0.3rem 0 #9a6526;
		}
		to {
			box-shadow:
				0 0 0 0.28rem #f5a623,
				0 0 0 0.5rem rgba(245, 166, 35, 0.32),
				0 0.3rem 0 #9a6526;
		}
	}

	@keyframes nf-wobble {
		0%,
		100% {
			transform: translate(-50%, -50%) translateX(0) rotate(0);
		}
		20% {
			transform: translate(-50%, -50%) translateX(-0.3rem) rotate(-5deg);
		}
		40% {
			transform: translate(-50%, -50%) translateX(0.28rem) rotate(4deg);
		}
		60% {
			transform: translate(-50%, -50%) translateX(-0.22rem) rotate(-3deg);
		}
		80% {
			transform: translate(-50%, -50%) translateX(0.16rem) rotate(2deg);
		}
	}

	@keyframes nf-scope-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		22% {
			transform: translateX(-0.32rem) rotate(-1.4deg);
		}
		44% {
			transform: translateX(0.3rem) rotate(1.2deg);
		}
		66% {
			transform: translateX(-0.22rem) rotate(-0.8deg);
		}
		84% {
			transform: translateX(0.14rem) rotate(0.4deg);
		}
	}

	@keyframes nf-bunny-hop {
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

	@keyframes nf-badge-pop {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(0.25rem) scale(0.6);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	@keyframes nf-this-pop {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(0.35rem) scale(0.6);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	@keyframes nf-spark-fly {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
		}
		20% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.15)
				rotate(var(--rot));
		}
	}

	@keyframes nf-lens-flash {
		0% {
			opacity: 0;
			transform: scale(0.72);
		}
		25% {
			opacity: 1;
			transform: scale(1.03);
		}
		100% {
			opacity: 0;
			transform: scale(1.1);
		}
	}

	@keyframes nf-knob-glow {
		0%,
		100% {
			filter: brightness(1) drop-shadow(0 0 0 rgba(245, 166, 35, 0));
		}
		50% {
			filter: brightness(1.05) drop-shadow(0 0 0.32rem rgba(245, 166, 35, 0.7));
		}
	}

	@keyframes nf-sun-breathe {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.06);
		}
	}

	@keyframes nf-glow-breathe {
		0%,
		100% {
			opacity: 0.85;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes nf-cloud-drift {
		from {
			transform: translateX(-0.7rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes nf-bird-glide {
		from {
			transform: translate(0, 0);
		}
		to {
			transform: translate(1.4rem, -0.5rem);
		}
	}

	@keyframes nf-star-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.85);
		}
		50% {
			opacity: 1;
			transform: scale(1.1);
		}
	}

	@keyframes nf-lantern-flicker {
		0%,
		100% {
			opacity: 0.85;
		}
		45% {
			opacity: 1;
		}
		70% {
			opacity: 0.92;
		}
	}

	@keyframes nf-cue-bob {
		0%,
		100% {
			translate: 0 0;
		}
		50% {
			translate: 0 -0.28rem;
		}
	}

	@keyframes nf-star-pop {
		0%,
		100% {
			scale: 1;
		}
		50% {
			scale: 1.16;
		}
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 52rem) {
		.nf-stage-A {
			--lens: 11.4rem;
		}
	}

	@media (max-width: 34rem) {
		.nf-card {
			padding: 0.95rem 0.8rem 0.85rem;
		}

		.nf-prompt {
			font-size: 1.34rem;
		}

		.nf-helper {
			font-size: 0.84rem;
		}

		.nf-stage {
			border-radius: 1.2rem;
			padding: 0.4rem 0.5rem 0.8rem;
		}

		.nf-stage-A {
			--lens: 9.3rem;
		}

		.nf-bunny {
			top: 0.65rem;
			left: 0.7rem;
			width: 3.35rem;
			height: 3.35rem;
		}

		.nf-scope {
			margin-top: 1.35rem;
		}

		.nf-scope-ring {
			padding: 0.52rem;
		}

		.nf-this {
			top: -0.9rem;
			font-size: 0.68rem;
			padding: 0.12rem 0.5rem;
		}

		.a-sun {
			top: 15%;
			right: 7%;
			width: 3.1rem;
			height: 3.1rem;
		}

		.a-cloud-1 {
			left: 24%;
			width: 3.8rem;
			height: 0.8rem;
		}

		.a-cloud-2 {
			left: 60%;
			width: 2.9rem;
			height: 0.64rem;
		}

		.a-cloud-3 {
			display: none;
		}

		.a-birds {
			left: 46%;
			top: 32%;
			transform: scale(0.82);
		}

		.a-hill-3 {
			height: 5.6rem;
		}

		.a-hill-2 {
			height: 5rem;
		}

		.a-hill-1 {
			height: 4rem;
		}

		.a-rail {
			height: 1.8rem;
		}

		.a-rail i {
			width: 0.26rem;
		}

		.a-lamp {
			bottom: calc(21% + 1.6rem);
			width: 0.56rem;
			height: 0.76rem;
		}

		.scope-A {
			margin-top: 1.4rem;
		}

		.a-scope-stand {
			bottom: -1.2rem;
			width: 3.5rem;
			height: 2rem;
		}

		.a-scope-tube {
			left: -1.7rem;
			width: 4.4rem;
			height: 1.8rem;
		}

		.a-plate {
			font-size: 0.46rem;
			bottom: -0.68rem;
		}

		.a-rivet {
			width: 0.28rem;
			height: 0.28rem;
		}

		.nf-lever {
			grid-template-columns: auto minmax(2.8rem, 1fr) auto;
			gap: 0.4rem;
			margin-top: 1.25rem;
			padding: 0.56rem 0.45rem 0.5rem;
			border-radius: 1.1rem;
		}

		.nf-stop {
			min-width: 0;
			min-height: 3.3rem;
			padding: 0.35rem 0.42rem;
			gap: 0.22rem;
			border-radius: 0.9rem;
		}

		.nf-stop-icon {
			width: 1.3rem;
			height: 1.3rem;
		}

		.nf-ico-lens {
			width: 1.02rem;
			height: 1.02rem;
			border-width: 0.17rem;
		}

		.nf-ico-lens::after {
			right: -0.32rem;
			bottom: -0.24rem;
			width: 0.18rem;
			height: 0.46rem;
		}

		.nf-ico-horizon {
			width: 1.24rem;
			height: 0.98rem;
			border-width: 1.5px;
			border-radius: 0.32rem;
		}

		.nf-ico-horizon i {
			bottom: 0.12rem;
		}

		.nf-ico-horizon i:nth-child(1) {
			left: 0.13rem;
			width: 0.17rem;
			height: 0.17rem;
		}

		.nf-ico-horizon i:nth-child(2) {
			left: 0.46rem;
			bottom: 0.24rem;
			width: 0.13rem;
			height: 0.13rem;
		}

		.nf-ico-horizon i:nth-child(3) {
			right: 0.13rem;
			width: 0.2rem;
			height: 0.2rem;
		}

		.nf-stop-word {
			font-size: 1rem;
		}

		.nf-stop-arrow {
			font-size: 0.68rem;
		}

		.nf-rail {
			height: 2.75rem;
		}

		.nf-knob {
			width: 2.85rem;
			height: 2.85rem;
		}

		.nf-answer-badge {
			top: -0.66rem;
			font-size: 0.68rem;
			padding: 0.12rem 0.5rem;
		}

		.nf-scope-halo {
			inset: -0.42rem;
		}

		.nf-done {
			padding: 0.8rem 0.4rem 0.95rem;
		}

		.nf-win-cue {
			width: 3.8rem;
			height: 3.8rem;
		}

		.nf-done h2 {
			font-size: 1.35rem;
		}

		.nf-play-again {
			min-height: 2.9rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.nf-card *,
		.nf-card *::before,
		.nf-card *::after {
			transition-duration: 0s !important;
		}

		.nf-card :global(.idle-bob),
		.nf-card :global(.idle-sway),
		.nf-card :global(.idle-bob-btn),
		.nf-card :global(.near-far-art .focus),
		.nf-card :global(.lumi-sun),
		.nf-pip,
		.nf-bunny.hop,
		.nf-scope.shake,
		.nf-scope-halo,
		.nf-knob,
		.nf-option,
		.nf-option.good,
		.nf-option.wrong,
		.nf-option.hint,
		.nf-answer-badge,
		.nf-this,
		.nf-burst,
		.nf-spark,
		.nf-flash,
		.a-sky-glow,
		.a-stars i,
		.a-sun,
		.a-cloud,
		.a-birds,
		.a-lamp,
		.nf-win-art,
		.nf-win-cue,
		.nf-win-cue :global(svg),
		.nf-win-stars span {
			animation: none !important;
		}

		.nf-burst {
			display: none !important;
		}

		.nf-bunny.hop,
		.nf-option.good,
		.nf-option.wrong,
		.nf-option.hint,
		.nf-scope.shake {
			transform: none !important;
		}

		.nf-knob.wrong {
			transform: translate(-50%, -50%) !important;
		}

		.nf-this,
		.nf-answer-badge {
			opacity: 1;
		}
	}
</style>
