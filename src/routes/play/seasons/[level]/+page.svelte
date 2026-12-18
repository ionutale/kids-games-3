<script lang="ts">
	/**
	 * Seasons — Golden afternoon post office.
	 * A realistic seasonal photo postcard arrives on a sunlit honey-wood desk
	 * with a steaming mug, plant and brass scale. Tap a chunky wooden mailbox
	 * or drag the postcard into the right slot: the photo flies in a measured
	 * arc, the mailbox turns green, its flag flips up and sparkles pop. A wrong
	 * mailbox wobbles coral and locks briefly; hints pulse the postcard, then
	 * glow the right mailbox.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_SEASON_LEVEL,
		SEASON_ORDER,
		SEASON_ROUNDS,
		getSeasonLevel,
		pickRounds,
		type SeasonId,
		type SeasonRound
	} from '#lib/seasons.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import SeasonArt from '#lib/components/SeasonArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const FLY_MS = 560;
	const HOLD_MS = 850;
	const DRAG_THRESHOLD = 8;
	const SPARKS = [
		{ x: '-2.1rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '1.9rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.1rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2rem', r: '-10deg', d: 55 }
	] as const;

	interface FlightState {
		left: number;
		top: number;
		width: number;
		height: number;
		dx: number;
		dy: number;
		scale: number;
	}

	let rounds = $state<SeasonRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let phase = $state<'idle' | 'flying' | 'landed'>('idle');
	let target = $state<SeasonId | null>(null);
	let wrong = $state<SeasonId | null>(null);
	let over = $state<SeasonId | null>(null);
	let dragging = $state(false);
	let ghost = $state<{ x: number; y: number } | null>(null);
	let flight = $state<FlightState | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	let stageEl = $state<HTMLDivElement | undefined>(undefined);
	let cardEl = $state<HTMLButtonElement | undefined>(undefined);
	let pointerId = -1;
	let startX = 0;
	let startY = 0;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let flightTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getSeasonLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(phase !== 'idle' || wrong !== null);
	const feedback = $derived(
		phase === 'flying' || phase === 'landed' ? 'correct' : wrong ? 'wrong' : null
	);
	const postcardLabel = $derived(m.season_postcard({ n: roundIndex + 1, total: SEASON_ROUNDS }));

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/seasons', { locale }));
	const nextHref = $derived(localizeHref(`/play/seasons/${levelNumber + 1}`, { locale }));

	function labelFor(season: SeasonId): string {
		if (season === 'spring') return m.season_spring();
		if (season === 'summer') return m.season_summer();
		if (season === 'autumn') return m.season_autumn();
		return m.season_winter();
	}

	function reducedMotion(): boolean {
		return (
			typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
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
	function clearFlightTimer(): void {
		if (flightTimer) {
			clearTimeout(flightTimer);
			flightTimer = null;
		}
	}
	function clearHoldTimer(): void {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = null;
		}
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearWrongTimer();
		clearFlightTimer();
		clearHoldTimer();
	}

	function poke(): void {
		clearIdleTimer();
		if (won) return;
		idleTimer = setTimeout(() => {
			idleTimer = null;
			if (alive && !won) idleHint = true;
		}, IDLE_MS);
	}

	function resetRoundState(): void {
		clearWrongTimer();
		clearFlightTimer();
		clearHoldTimer();
		phase = 'idle';
		target = null;
		wrong = null;
		over = null;
		dragging = false;
		ghost = null;
		flight = null;
		pointerId = -1;
	}

	function startRound(): void {
		resetRoundState();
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
		pips = Array.from({ length: SEASON_ROUNDS }, () => false);
		won = false;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: SEASON_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		won = false;
		resetRoundState();
		const cleared = loadProgress(localStorage).seasons.cleared;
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
		if (won || rounds === null || busy) return;
		manualHints += 1;
		poke();
	}

	function land(option: SeasonId): void {
		if (!current) return;
		flight = null;
		phase = 'landed';
		target = option;
		wrong = null;
		over = null;
		ghost = null;
		dragging = false;
		pointerId = -1;
		playSfx('correct');
		clearHoldTimer();
		holdTimer = setTimeout(() => {
			holdTimer = null;
			if (!alive) return;
			const snapshot = rounds;
			pips = pips.map((done, index) => (index === roundIndex ? true : done));
			phase = 'idle';
			target = null;
			wrong = null;
			if (!snapshot) return;
			if (roundIndex + 1 >= snapshot.length) {
				won = true;
				playSfx('win');
				clearTimers();
				const progress = loadProgress(localStorage);
				clearLevel(progress, 'seasons', levelNumber);
				saveProgress(progress, localStorage);
			} else {
				roundIndex += 1;
				startRound();
			}
		}, HOLD_MS);
	}

	function startFlight(option: SeasonId): void {
		const root = stageEl;
		const photoEl = cardEl?.querySelector<HTMLElement>('.sa-photo') ?? null;
		const slotEl =
			root?.querySelector<HTMLElement>(`.sa-box[data-box="${option}"] .sa-slot`) ?? null;
		if (!root || !photoEl || !slotEl || reducedMotion()) {
			land(option);
			return;
		}
		const from = photoEl.getBoundingClientRect();
		const to = slotEl.getBoundingClientRect();
		const scale = 0.4;
		clearFlightTimer();
		playSfx('tap');
		target = option;
		flight = {
			left: from.left,
			top: from.top,
			width: from.width,
			height: from.height,
			dx: to.left + to.width / 2 - (from.width * scale) / 2 - from.left,
			dy: to.top + to.height / 2 - (from.height * scale) / 2 - from.top,
			scale
		};
		phase = 'flying';
		flightTimer = setTimeout(() => {
			flightTimer = null;
			if (!alive) return;
			land(option);
		}, FLY_MS);
	}

	function post(option: SeasonId): void {
		if (won || rounds === null || current === null || busy) return;
		if (!current.options.includes(option)) return;
		poke();
		if (option === current.answer) {
			wrong = null;
			over = null;
			ghost = null;
			dragging = false;
			pointerId = -1;
			startFlight(option);
			return;
		}
		phase = 'idle';
		target = null;
		over = null;
		ghost = null;
		dragging = false;
		pointerId = -1;
		wrong = option;
		misses += 1;
		playSfx('wrong');
		clearWrongTimer();
		wrongTimer = setTimeout(() => {
			wrongTimer = null;
			if (!alive) return;
			wrong = null;
		}, WRONG_MS);
	}

	function onPostcardDown(event: PointerEvent): void {
		if (won || !current || busy) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		pointerId = event.pointerId;
		startX = event.clientX;
		startY = event.clientY;
		poke();
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}

	function onPointerMove(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId || !current) return;
		if (!dragging) {
			if (Math.hypot(event.clientX - startX, event.clientY - startY) < DRAG_THRESHOLD) return;
			dragging = true;
		}
		ghost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null;
		const box = under?.closest('[data-box]') as HTMLElement | null;
		const season = box?.getAttribute('data-box') as SeasonId | null;
		over = season && current.options.includes(season) ? season : null;
	}

	function onPointerUp(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		pointerId = -1;
		const wasDragging = dragging;
		const picked = over;
		dragging = false;
		ghost = null;
		over = null;
		if (wasDragging && picked) post(picked);
	}

	function onPointerCancel(event: PointerEvent): void {
		if (pointerId !== -1 && event.pointerId !== pointerId) return;
		pointerId = -1;
		dragging = false;
		ghost = null;
		over = null;
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

{#snippet emblem(season: SeasonId)}
	<span class="sa-emblem sa-emblem-{season}" aria-hidden="true">
		{#if season === 'spring'}
			<svg viewBox="0 0 24 24" fill="currentColor">
				<circle cx="12" cy="6" r="4" />
				<circle cx="17.5" cy="10" r="4" />
				<circle cx="15.4" cy="16.4" r="4" />
				<circle cx="8.6" cy="16.4" r="4" />
				<circle cx="6.5" cy="10" r="4" />
				<circle cx="12" cy="12" r="3" fill="#ffd23f" />
			</svg>
		{:else if season === 'summer'}
			<svg viewBox="0 0 24 24" fill="currentColor">
				<circle cx="12" cy="12" r="5" />
				<g stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
					<line x1="12" y1="2" x2="12" y2="4.5" />
					<line x1="12" y1="19.5" x2="12" y2="22" />
					<line x1="2" y1="12" x2="4.5" y2="12" />
					<line x1="19.5" y1="12" x2="22" y2="12" />
					<line x1="4.9" y1="4.9" x2="6.7" y2="6.7" />
					<line x1="17.3" y1="17.3" x2="19.1" y2="19.1" />
					<line x1="19.1" y1="4.9" x2="17.3" y2="6.7" />
					<line x1="6.7" y1="17.3" x2="4.9" y2="19.1" />
				</g>
			</svg>
		{:else if season === 'autumn'}
			<svg viewBox="0 0 24 24" fill="currentColor">
				<path d="M12,2 C17,6 20,11 17,17 C15,20 12,22 12,22 C12,22 9,20 7,17 C4,11 7,6 12,2 Z" />
				<path
					d="M12,7 V20"
					stroke="#fff3db"
					stroke-width="1.6"
					stroke-linecap="round"
					fill="none"
				/>
			</svg>
		{:else}
			<svg
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
			>
				<line x1="12" y1="2" x2="12" y2="22" />
				<line x1="3.3" y1="7" x2="20.7" y2="17" />
				<line x1="20.7" y1="7" x2="3.3" y2="17" />
				<path
					d="M10,4 L12,6 L14,4 M10,20 L12,18 L14,20 M4.6,8.5 L6.4,11.2 L4,12.2 M20,15.5 L17.6,12.8 L20,11.8"
				/>
			</svg>
		{/if}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.season_name()}</title>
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
	<div class="card">
		{#if !won}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			{#if current}
				<div class="sa-stage-wrap">
					<p class="sa-prompt">{m.season_prompt()}</p>
					<p class="sa-help">{m.season_mail_help()}</p>
					<div class="sa-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="sa-pip" class:full={done}></span>
						{/each}
					</div>

					<div
						class="sa-stage"
						bind:this={stageEl}
						data-phase={phase}
						data-target={target ?? ''}
						data-round={roundIndex + 1}
						data-level={levelNumber}
					>
						<span class="sa-sunbeam" aria-hidden="true"></span>
						<span class="sa-glow" aria-hidden="true"></span>
						<span class="sa-mug" aria-hidden="true">
							<i class="handle"></i>
							<i class="body"></i>
							<i class="steam s1"></i>
							<i class="steam s2"></i>
						</span>
						<span class="sa-plant" aria-hidden="true">
							<i class="pot"></i>
							<i class="leaf l1"></i>
							<i class="leaf l2"></i>
							<i class="leaf l3"></i>
						</span>
						<span class="sa-scale" aria-hidden="true">
							<i class="post"></i>
							<i class="beam"></i>
							<i class="pan p1"></i>
							<i class="pan p2"></i>
						</span>

						<div class="sa-desk">
							{#if phase !== 'idle' && target}
								<div class="sa-sent" class:landed={phase === 'landed'} aria-hidden="true">
									<span class="sa-sent-mark">{phase === 'landed' ? '✓' : '✉'}</span>
									<span>{phase === 'landed' ? m.season_posted() : m.season_sending()}</span>
								</div>
							{/if}
							<button
								class="sa-postcard"
								class:sent={phase !== 'idle'}
								class:shake={wrong !== null}
								class:look={stage === 1 && phase === 'idle' && wrong === null}
								bind:this={cardEl}
								type="button"
								tabindex="-1"
								data-season={current.season}
								aria-label={postcardLabel}
								onpointerdown={onPostcardDown}
							>
								<span class="sa-inner">
									<span class="sa-stamp" aria-hidden="true"></span>
									<span class="sa-photo" aria-hidden="true">
										<SeasonArt season={current.season} />
									</span>
									<span class="sa-caption">{postcardLabel}</span>
								</span>
							</button>
						</div>

						<div class="sa-boxes cols-{current.options.length}">
							{#each current.options as option (option)}
								<button
									class="sa-box"
									class:over={dragging && over === option}
									class:shake={wrong === option}
									class:flying-to={phase === 'flying' && target === option}
									class:filled={phase === 'landed' && target === option}
									class:glow={stage === 2 &&
										option === current.answer &&
										phase === 'idle' &&
										wrong === null}
									class:faded={busy && target !== option && wrong !== option}
									type="button"
									data-box={option}
									aria-label={labelFor(option)}
									disabled={busy}
									onclick={() => post(option)}
								>
									<span class="sa-roof" aria-hidden="true"></span>
									<span class="sa-flag" aria-hidden="true"><i></i></span>
									<span class="sa-slot" aria-hidden="true"></span>
									<span class="sa-label">
										{@render emblem(option)}
										<span>{labelFor(option)}</span>
									</span>
									{#if phase === 'landed' && target === option}
										<span class="sa-sparks" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="sa-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</button>
							{/each}
						</div>

						{#if ghost}
							<div
								class="sa-ghost"
								inert
								style={`left:${ghost.x}px; top:${ghost.y}px;`}
								aria-hidden="true"
							>
								<span class="sa-photo"><SeasonArt season={current.season} /></span>
							</div>
						{/if}
						{#if flight}
							<div
								class="sa-flight"
								inert
								aria-hidden="true"
								style={`left:${flight.left}px; top:${flight.top}px; width:${flight.width}px; height:${flight.height}px; --fly-x:${flight.dx}px; --fly-y:${flight.dy}px; --fly-s:${flight.scale};`}
							>
								<span class="sa-photo"><SeasonArt season={current.season} /></span>
							</div>
						{/if}
					</div>

					<p
						class="feedback sa-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if stage >= 1}
						<div class="hint-box sa-hint">
							{#if stage === 1}
								{m.season_hint()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{/if}
		{:else}
			<Confetti />
			<div class="win">
				<div class="sa-win-seasons" aria-hidden="true">
					{#each SEASON_ORDER as season (season)}
						<span class="sa-win-season">
							<span class="sa-win-art"><SeasonArt {season} /></span>
							<span>{labelFor(season)}</span>
						</span>
					{/each}
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				{#if levelNumber >= MAX_SEASON_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_SEASON_LEVEL}
						<a class="btn" href={nextHref}>{m.nextLevel()}</a>
					{/if}
					<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
					<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
				</div>
			</div>
		{/if}
	</div>
{/if}

<svelte:window
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
/>

<style>
	.sa-stage-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.sa-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 2rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.sa-help {
		margin: 0 auto 0.35rem;
		max-width: 34rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.95rem;
	}

	.sa-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.3rem auto 0.65rem;
		padding: 0.28rem 0.45rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.sa-pip {
		position: relative;
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.75rem;
		border-radius: 0.18rem;
		border: 1.5px dashed #c98e46;
		background: #fff3dc;
		box-shadow: inset 0 0 0 2px #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			transform 160ms ease;
	}

	.sa-pip::before {
		content: '★';
		font-size: 0.78rem;
		line-height: 1;
		color: transparent;
		transition: color 160ms ease;
	}

	.sa-pip.full {
		background: #f5a623;
		border-color: #d18a12;
		border-style: solid;
		box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.35);
		transform: scale(1.04);
	}

	.sa-pip.full::before {
		color: #fff;
	}

	.sa-stage {
		position: relative;
		padding: 1.25rem 1rem 1rem;
		border-radius: 1.35rem;
		border: 1px solid #e2c69b;
		background:
			radial-gradient(circle at 78% 10%, #fff6e4 0%, transparent 45%),
			linear-gradient(180deg, #f9e9cc 0%, #f2d9b0 52%, #e6c48e 100%);
		overflow: hidden;
		box-sizing: border-box;
	}

	.sa-stage::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 0;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.16) 0 2px,
			transparent 2px 64px
		);
		pointer-events: none;
	}

	.sa-sunbeam {
		position: absolute;
		top: -30%;
		right: -12%;
		width: 65%;
		height: 150%;
		z-index: 0;
		background: linear-gradient(115deg, rgba(255, 255, 255, 0.52), transparent 62%);
		transform: rotate(12deg);
		pointer-events: none;
	}

	.sa-glow {
		position: absolute;
		inset: -10%;
		z-index: 0;
		background: radial-gradient(circle at 72% 18%, rgba(255, 245, 216, 0.65), transparent 50%);
		pointer-events: none;
	}

	.sa-plant {
		position: absolute;
		left: 1.2rem;
		bottom: 0.9rem;
		width: 4.4rem;
		height: 4.6rem;
		z-index: 0;
		pointer-events: none;
	}

	.sa-plant .pot {
		position: absolute;
		bottom: 0;
		left: 50%;
		transform: translateX(-50%);
		width: 2.4rem;
		height: 1.7rem;
		border-radius: 0.35rem 0.35rem 0.7rem 0.7rem;
		background: linear-gradient(180deg, #d9875e, #b9633f);
		box-shadow: inset 0 0.2rem 0 rgba(255, 255, 255, 0.25);
	}

	.sa-plant .leaf {
		position: absolute;
		left: 50%;
		bottom: 1.4rem;
		width: 1.1rem;
		height: 2.4rem;
		border-radius: 999px 999px 0.4rem 0.4rem;
		background: linear-gradient(180deg, #7fbf6a, #4f9a4a);
		transform-origin: bottom center;
	}

	.sa-plant .l1 {
		transform: translateX(-50%) rotate(-34deg);
	}
	.sa-plant .l2 {
		height: 2.8rem;
		transform: translateX(-50%) rotate(0deg);
	}
	.sa-plant .l3 {
		transform: translateX(-50%) rotate(34deg);
	}

	.sa-mug {
		position: absolute;
		left: 1.3rem;
		top: 1rem;
		width: 3.4rem;
		height: 3rem;
		z-index: 0;
		pointer-events: none;
	}

	.sa-mug .body {
		position: absolute;
		right: 0;
		bottom: 0.2rem;
		width: 2rem;
		height: 1.7rem;
		border-radius: 0.25rem 0.25rem 0.7rem 0.7rem;
		background: linear-gradient(180deg, #fffaf0, #e9d7ba);
		border: 1.5px solid #b98b58;
	}

	.sa-mug .handle {
		position: absolute;
		right: 1.55rem;
		bottom: 0.55rem;
		width: 0.9rem;
		height: 1.05rem;
		border: 2px solid #b98b58;
		border-right: 0;
		border-radius: 999px 0 0 999px;
	}

	.sa-mug .steam {
		position: absolute;
		bottom: 2.15rem;
		width: 0.28rem;
		height: 0.95rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.85);
		animation: sa-steam 2.4s ease-in-out infinite;
	}

	.sa-mug .s1 {
		right: 1.2rem;
	}
	.sa-mug .s2 {
		right: 0.65rem;
		height: 0.75rem;
		animation-delay: 0.8s;
	}

	@keyframes sa-steam {
		0%,
		100% {
			opacity: 0.35;
			transform: translateY(0) scaleY(0.9);
		}
		50% {
			opacity: 0.9;
			transform: translateY(-3px) scaleY(1.08);
		}
	}

	.sa-scale {
		position: absolute;
		right: 1.2rem;
		top: 1rem;
		width: 4.4rem;
		height: 4rem;
		z-index: 0;
		pointer-events: none;
		opacity: 0.92;
	}

	.sa-scale .post {
		position: absolute;
		left: 50%;
		top: 0.4rem;
		bottom: 0;
		width: 0.22rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #e7c37b, #b68740);
	}

	.sa-scale .beam {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: 0.35rem;
		height: 0.2rem;
		border-radius: 999px;
		background: #c49546;
		transform: rotate(-4deg);
	}

	.sa-scale .pan {
		position: absolute;
		top: 0.72rem;
		width: 1.35rem;
		height: 0.75rem;
		border-radius: 0 0 999px 999px;
		background: linear-gradient(180deg, #f1d17f, #c3923e);
		border: 1.5px solid #a97a36;
	}

	.sa-scale .pan::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 1px;
		height: 0.5rem;
		background: #a97a36;
	}

	.sa-scale .p1 {
		left: 0.1rem;
	}
	.sa-scale .p2 {
		right: 0.1rem;
		top: 0.95rem;
	}

	.sa-desk {
		position: relative;
		display: flex;
		justify-content: center;
		align-items: center;
		min-height: 17.6rem;
		margin-bottom: 0.75rem;
		z-index: 2;
		box-sizing: border-box;
	}

	.sa-desk::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.3rem;
		bottom: 0.3rem;
		width: min(24rem, 94%);
		transform: translateX(-50%);
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e7cfa9;
		box-shadow:
			inset 0 0 0 0.35rem rgba(255, 255, 255, 0.55),
			0 0.3rem 0.7rem rgba(120, 80, 35, 0.08);
		z-index: 0;
	}

	.sa-postcard {
		position: relative;
		z-index: 2;
		display: block;
		appearance: none;
		width: min(15.2rem, 80%);
		margin: 0;
		padding: 0.62rem 0.62rem 0.5rem;
		border: 0;
		border-radius: 0.7rem;
		background: #fffdf7;
		color: #4a342e;
		font: inherit;
		text-align: center;
		box-shadow:
			0 0.5rem 1.1rem rgba(96, 62, 30, 0.28),
			0 0 0 1px #eadbc3;
		transform: rotate(-1.5deg);
		cursor: grab;
		touch-action: none;
		user-select: none;
		transition: box-shadow 140ms ease;
	}

	.sa-postcard:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.sa-postcard.sent {
		visibility: hidden;
	}

	.sa-postcard.shake {
		animation: sa-shake-card 420ms ease;
	}

	.sa-inner {
		position: relative;
		display: block;
	}

	.sa-photo {
		display: block;
		aspect-ratio: 1;
		border-radius: 0.48rem;
		overflow: hidden;
		background: #eadbc4;
		box-shadow: inset 0 0 0 1px rgba(120, 90, 50, 0.16);
	}

	.sa-photo :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sa-postcard.look .sa-photo {
		box-shadow:
			inset 0 0 0 1px rgba(120, 90, 50, 0.16),
			0 0 0 0.3rem rgba(245, 166, 35, 0.5);
		animation: sa-look 1.6s ease-in-out infinite;
	}

	@keyframes sa-look {
		0%,
		100% {
			box-shadow:
				inset 0 0 0 1px rgba(120, 90, 50, 0.16),
				0 0 0 0.22rem rgba(245, 166, 35, 0.35);
		}
		50% {
			box-shadow:
				inset 0 0 0 1px rgba(120, 90, 50, 0.16),
				0 0 0 0.42rem rgba(245, 166, 35, 0.62);
		}
	}

	.sa-stamp {
		position: absolute;
		top: 0.9rem;
		right: 0.9rem;
		z-index: 3;
		width: 1.55rem;
		height: 1.85rem;
		display: grid;
		place-items: center;
		border-radius: 0.2rem;
		border: 1.5px dashed #c98e46;
		background: #fff3d6;
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.18);
		transform: rotate(4deg);
		pointer-events: none;
	}

	.sa-stamp::before {
		content: '★';
		color: #c96f2a;
		font-size: 0.85rem;
		line-height: 1;
	}

	.sa-caption {
		display: block;
		margin: 0.42rem 0 0;
		text-align: center;
		font-weight: 800;
		font-size: 0.9rem;
		color: #7a5a3a;
	}

	.sa-sent {
		position: absolute;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%) rotate(-1.5deg);
		z-index: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.2rem;
		width: min(12rem, 68%);
		min-height: 5rem;
		padding: 0.55rem;
		border-radius: 0.7rem;
		border: 2px dashed #c8a878;
		background: rgba(255, 253, 247, 0.86);
		color: #9a744a;
		font-weight: 800;
		font-size: 0.95rem;
		pointer-events: none;
	}

	.sa-sent.landed {
		border-color: #67b96a;
		background: #f4fcf3;
		color: #3f8f42;
	}

	.sa-sent-mark {
		font-size: 1.45rem;
		line-height: 1;
	}

	.sa-boxes {
		position: relative;
		z-index: 2;
		display: grid;
		gap: 0.7rem;
		max-width: 46rem;
		margin: 0 auto;
	}

	.sa-boxes.cols-2 {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		max-width: 27rem;
	}

	.sa-boxes.cols-3 {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}

	.sa-boxes.cols-4 {
		grid-template-columns: repeat(4, minmax(0, 1fr));
	}

	.sa-box {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.3rem;
		min-width: 0;
		min-height: 9.2rem;
		padding: 1.7rem 0.45rem 0.6rem;
		border: 2.5px solid #a9743f;
		border-radius: 1rem 1rem 0.7rem 0.7rem;
		background: linear-gradient(180deg, #fffdf7 0%, #f9efdd 100%);
		color: #4a342e;
		font: inherit;
		cursor: pointer;
		box-sizing: border-box;
		box-shadow:
			0 0.32rem 0 rgba(120, 75, 30, 0.25),
			0 0.5rem 0.9rem rgba(90, 55, 20, 0.16);
		transition:
			transform 140ms ease,
			box-shadow 140ms ease,
			background 140ms ease,
			border-color 140ms ease,
			opacity 140ms ease;
	}

	.sa-box:disabled {
		cursor: default;
	}

	.sa-box:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.sa-box.faded {
		opacity: 0.45;
	}

	.sa-roof {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1.15rem;
		border-radius: 0.72rem 0.72rem 0 0;
		background: linear-gradient(180deg, #e9b170, #cf8f52);
		border-bottom: 2px solid #a9743f;
		pointer-events: none;
	}

	.sa-flag {
		position: absolute;
		right: 0.5rem;
		top: 0.42rem;
		width: 1.1rem;
		height: 1.45rem;
		z-index: 4;
		pointer-events: none;
	}

	.sa-flag::before {
		content: '';
		position: absolute;
		left: 2px;
		top: 0;
		width: 2.5px;
		height: 100%;
		border-radius: 2px;
		background: #8f6b47;
	}

	.sa-flag i {
		position: absolute;
		left: 4px;
		bottom: 2px;
		width: 0.8rem;
		height: 0.62rem;
		display: block;
		background: #e4574f;
		clip-path: polygon(0 0, 100% 50%, 0 100%);
		transform-origin: left bottom;
		transform: rotate(62deg) scale(0.9);
		transition:
			transform 220ms ease,
			background 220ms ease;
	}

	.sa-box.filled .sa-flag i {
		transform: rotate(0deg);
		background: #4f9f4a;
	}

	.sa-slot {
		position: relative;
		z-index: 1;
		display: block;
		width: 62%;
		height: 0.5rem;
		border-radius: 999px;
		background: #5c402a;
		box-shadow:
			inset 0 2px 0 rgba(0, 0, 0, 0.3),
			0 0 0 2px #e7c48d;
		margin-bottom: 0.15rem;
		flex: none;
	}

	.sa-label {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 0.35rem;
		font-weight: 800;
		font-size: 0.95rem;
		line-height: 1;
		color: #4a342e;
	}

	.sa-emblem {
		width: 1.5rem;
		height: 1.5rem;
		flex: none;
		display: grid;
		place-items: center;
		border-radius: 999px;
		padding: 0.27rem;
	}

	.sa-emblem :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sa-emblem-spring {
		background: #fde2ec;
		color: #d95f8a;
	}
	.sa-emblem-summer {
		background: #fff0bf;
		color: #d99412;
	}
	.sa-emblem-autumn {
		background: #fbe2c9;
		color: #c9661f;
	}
	.sa-emblem-winter {
		background: #ddeefb;
		color: #3f86b8;
	}

	.sa-box.over {
		transform: translateY(-4px) scale(1.04);
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffdf7, #fff3da);
		box-shadow:
			0 0 0 0.3rem rgba(245, 166, 35, 0.34),
			0 0.42rem 0.8rem rgba(90, 55, 20, 0.2);
	}

	.sa-box.shake {
		border-color: #e4574f;
		background: #ffe9e7;
		animation: sa-shake-box 420ms ease;
	}

	.sa-box.flying-to {
		border-color: #5aa9e6;
		background: #f3fbff;
		box-shadow:
			0 0 0 0.28rem rgba(90, 169, 230, 0.28),
			0 0.28rem 0 rgba(120, 75, 30, 0.22);
	}

	.sa-box.filled {
		border-color: #4f9f4a;
		background: linear-gradient(180deg, #f4fcf3, #e4f6e2);
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.32),
			0 0.34rem 0 rgba(79, 159, 74, 0.24);
		transform: translateY(-3px);
	}

	.sa-box.glow {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffdf7, #fff3da);
		box-shadow:
			0 0 0 0.34rem rgba(245, 166, 35, 0.55),
			0 0.32rem 0 rgba(120, 75, 30, 0.25);
		animation: sa-hint-glow 1.1s ease-in-out infinite;
	}

	@keyframes sa-hint-glow {
		0%,
		100% {
			box-shadow:
				0 0 0 0.22rem rgba(245, 166, 35, 0.35),
				0 0.32rem 0 rgba(120, 75, 30, 0.25);
		}
		50% {
			box-shadow:
				0 0 0 0.42rem rgba(245, 166, 35, 0.62),
				0 0.32rem 0 rgba(120, 75, 30, 0.25);
		}
	}

	@keyframes sa-shake-box {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-5px) rotate(-2.5deg);
		}
		40% {
			transform: translateX(5px) rotate(2.5deg);
		}
		60% {
			transform: translateX(-4px) rotate(-1.5deg);
		}
		80% {
			transform: translateX(3px) rotate(1deg);
		}
	}

	@keyframes sa-shake-card {
		0%,
		100% {
			transform: rotate(-1.5deg) translateX(0);
		}
		25% {
			transform: rotate(-3deg) translateX(-5px);
		}
		50% {
			transform: rotate(-0.5deg) translateX(5px);
		}
		75% {
			transform: rotate(-2.5deg) translateX(-3px);
		}
	}

	.sa-sparks {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 6;
	}

	.sa-spark {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: sa-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.sa-spark:nth-child(even) {
		background: #f08a4b;
		box-shadow: 0 0 0 2px #ffe1c7;
	}

	.sa-spark:nth-child(3n) {
		background: #67b96a;
		box-shadow: 0 0 0 2px #dff3dd;
	}

	@keyframes sa-spark {
		0% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(0.5);
		}
		70% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) rotate(var(--rot))
				scale(1.1);
		}
	}

	.sa-ghost {
		position: fixed;
		z-index: 80;
		width: 10.4rem;
		padding: 0.4rem;
		border-radius: 0.65rem;
		background: #fffdf7;
		box-shadow: 0 0.7rem 1.4rem rgba(50, 30, 10, 0.35);
		transform: translate(-50%, -50%) rotate(-4deg) scale(1.04);
		pointer-events: none;
		box-sizing: border-box;
	}

	.sa-ghost .sa-photo {
		border-radius: 0.42rem;
		box-shadow: none;
	}

	.sa-flight {
		position: fixed;
		z-index: 70;
		border-radius: 0.42rem;
		overflow: hidden;
		pointer-events: none;
		transform-origin: top left;
		animation: sa-fly 560ms cubic-bezier(0.3, 0.7, 0.3, 1) forwards;
		box-shadow:
			0 0 0 0.3rem #fffdf7,
			0 0.7rem 1.3rem rgba(50, 30, 10, 0.3);
	}

	.sa-flight .sa-photo {
		width: 100%;
		height: 100%;
		aspect-ratio: auto;
		border-radius: 0.3rem;
		box-shadow: none;
	}

	@keyframes sa-fly {
		from {
			transform: translate(0, 0) scale(1) rotate(-1.5deg);
		}
		to {
			transform: translate(var(--fly-x), var(--fly-y)) scale(var(--fly-s)) rotate(7deg);
		}
	}

	.sa-feedback {
		margin: 0.5rem 0 0;
	}

	.sa-hint {
		margin-top: 0.85rem;
	}

	.sa-win-seasons {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.65rem;
		margin: 0.2rem 0 0.8rem;
	}

	.sa-win-season {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		width: 5.2rem;
		font-size: 0.78rem;
		font-weight: 800;
		color: #7a5a3a;
	}

	.sa-win-art {
		display: block;
		width: 4.6rem;
		height: 4.6rem;
		border-radius: 0.85rem;
		overflow: hidden;
		border: 3px solid #fff;
		box-shadow:
			0 0 0 1.5px #e2c69b,
			0 0.3rem 0.6rem rgba(90, 55, 20, 0.2);
		background: #fffdf7;
	}

	.sa-win-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	@media (max-width: 640px) {
		.sa-prompt {
			font-size: 1.65rem;
		}
		.sa-help {
			font-size: 0.88rem;
		}
		.sa-stage {
			padding: 0.85rem 0.6rem 0.8rem;
		}
		.sa-desk {
			min-height: 15.6rem;
			margin-bottom: 0.55rem;
		}
		.sa-postcard {
			width: min(13.5rem, 86%);
		}
		.sa-boxes {
			gap: 0.55rem;
		}
		.sa-boxes.cols-3,
		.sa-boxes.cols-4 {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.sa-box {
			min-height: 7.8rem;
			padding: 1.35rem 0.3rem 0.5rem;
		}
		.sa-label {
			font-size: 0.82rem;
			gap: 0.25rem;
		}
		.sa-emblem {
			width: 1.3rem;
			height: 1.3rem;
		}
		.sa-plant,
		.sa-mug,
		.sa-scale,
		.sa-sunbeam,
		.sa-glow {
			display: none;
		}
		.sa-desk::before {
			width: 96%;
		}
		.sa-win-season {
			width: 4.5rem;
			font-size: 0.72rem;
		}
		.sa-win-art {
			width: 4rem;
			height: 4rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.sa-postcard,
		.sa-box,
		.sa-flag i,
		.sa-pip,
		.sa-pip::before {
			transition: none;
		}
		.sa-spark,
		.sa-box.shake,
		.sa-postcard.shake,
		.sa-flight,
		.sa-postcard.look .sa-photo,
		.sa-box.glow,
		.sa-mug .steam {
			animation: none;
		}
		.sa-sparks,
		.sa-flight {
			display: none;
		}
	}
</style>
