<script lang="ts">
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_OPP_LEVEL,
		OPP_ROUNDS,
		SPIN_RETURN_MS,
		cardKey,
		cardLabelKey,
		getOppLevel,
		makeRounds,
		nearestSeatIndex,
		norm180,
		pickCard,
		pickInitial,
		pickNext,
		pickReset,
		seatPosition,
		seatSnapAngle,
		type OppCard,
		type OppRound,
		type PickState
	} from '#lib/opposites.js';
	import { oppositeStickerSrc } from '#lib/opposites-stickers.js';
	import { fruitStickerSrc } from '#lib/fruit-stickers.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import StickerFace from '#lib/components/StickerFace.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const DRAG_THRESHOLD = 8;
	const SPARKS = [
		{ x: '-6rem', y: '-3.5rem', r: '-40deg' },
		{ x: '-4rem', y: '-5.5rem', r: '20deg' },
		{ x: '-1rem', y: '-6.5rem', r: '-15deg' },
		{ x: '2.5rem', y: '-6rem', r: '35deg' },
		{ x: '5.5rem', y: '-4.5rem', r: '-30deg' },
		{ x: '6.5rem', y: '-1rem', r: '20deg' },
		{ x: '-6rem', y: '0rem', r: '10deg' },
		{ x: '5rem', y: '2rem', r: '-20deg' }
	] as const;

	let rounds = $state<OppRound[] | null>(null);
	let pick = $state<PickState>(pickInitial());
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	// Turntable carousel wheel
	let spinAngle = $state(0);
	let spinTargetId = $state<string | null>(null);
	let spinDragging = $state(false);
	let spinTimer: ReturnType<typeof setTimeout> | null = null;
	let spinCleanup: (() => void) | null = null;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getOppLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[pick.roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/opposites', { locale }));
	const nextHref = $derived(localizeHref(`/play/opposites/${levelNumber + 1}`, { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	function labelFor(card: OppCard): string {
		return words(cardLabelKey(card));
	}

	function seatStyle(index: number): string {
		const pos = seatPosition(index);
		return `left: ${pos.x}%; top: ${pos.y}%;`;
	}

	function angleFromCenter(cx: number, cy: number, x: number, y: number): number {
		return (Math.atan2(x - cx, -(y - cy)) * 180) / Math.PI;
	}

	function poke(): void {
		if (idleTimer) clearTimeout(idleTimer);
		if (pick.finished || pick.solved) return;
		idleTimer = setTimeout(() => {
			idleHint = true;
		}, IDLE_MS);
	}

	function startRound(): void {
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}

	function startLevel(): void {
		if (!config) return;
		resetSpinTransient();
		rounds = makeRounds(config);
		pick = pickReset();
		pips = Array.from({ length: OPP_ROUNDS }, () => false);
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		if (idleTimer) clearTimeout(idleTimer);
		resetSpinTransient();
		alive = true;
		rounds = null;
		pick = pickReset();
		pips = [false, false, false];
		misses = 0;
		manualHints = 0;
		idleHint = false;
		const cleared = loadProgress(localStorage)['opposites'].cleared;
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
		if (pick.finished || rounds === null) return;
		manualHints += 1;
		poke();
	}

	// ── Turntable carousel ──────────────────────────────────────────────────

	function clearSpinTimer(): void {
		if (spinTimer) {
			clearTimeout(spinTimer);
			spinTimer = null;
		}
	}

	function cancelSpinDrag(): void {
		if (spinCleanup) {
			spinCleanup();
			spinCleanup = null;
		}
		spinDragging = false;
	}

	function resetSpinTransient(): void {
		clearSpinTimer();
		cancelSpinDrag();
		spinAngle = 0;
		spinTargetId = null;
	}

	function chooseSeat(card: OppCard, snapAngle: number): void {
		if (!current || pick.solved || pick.finished) return;
		clearSpinTimer();
		const roundIndex = pick.roundIndex;
		const correct = card.id === current.answerId;
		spinAngle = snapAngle;
		spinTargetId = card.id;
		pick = pickCard(pick, current, card);
		poke();
		if (correct) {
			if (idleTimer) {
				clearTimeout(idleTimer);
				idleTimer = null;
			}
			playSfx('correct');
			pips = pips.map((done, index) => (index === roundIndex ? true : done));
		} else {
			misses += 1;
			playSfx('wrong');
			spinTimer = setTimeout(() => {
				spinTimer = null;
				if (!alive) return;
				if (!pick.solved) {
					spinAngle = 0;
					spinTargetId = null;
				}
			}, SPIN_RETURN_MS);
		}
	}

	function tapSeat(card: OppCard, index: number): void {
		if (!current || pick.solved || pick.finished) return;
		chooseSeat(card, seatSnapAngle(index, spinAngle));
	}

	function beginSpinDrag(event: PointerEvent): void {
		if (!current || pick.solved || pick.finished) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		const target = event.target as HTMLElement | null;
		if (target?.closest('button')) return;
		if (spinCleanup) resetSpinTransient();
		const board = event.currentTarget as HTMLElement | null;
		if (!board) return;
		const rect = board.getBoundingClientRect();
		const cx = rect.left + rect.width / 2;
		const cy = rect.top + rect.height / 2;
		const pointerId = event.pointerId;
		const startX = event.clientX;
		const startY = event.clientY;
		const startPointer = angleFromCenter(cx, cy, startX, startY);
		const startAngle = spinAngle;
		const round = current;
		let moved = false;
		clearSpinTimer();

		const finish = () => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onCancel);
			spinCleanup = null;
		};

		const onMove = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			if (!moved) {
				if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < DRAG_THRESHOLD) return;
				moved = true;
				spinDragging = true;
				if (pick.wrongKey !== null) pick = { ...pick, wrongKey: null };
			}
			if (ev.cancelable) ev.preventDefault();
			const delta = norm180(angleFromCenter(cx, cy, ev.clientX, ev.clientY) - startPointer);
			const angle = startAngle + delta;
			spinAngle = angle;
			const near = nearestSeatIndex(angle);
			spinTargetId = round.options[near]?.id ?? null;
		};

		const onUp = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			spinDragging = false;
			if (!moved) {
				if (!pick.solved && pick.wrongKey !== null) {
					spinAngle = 0;
					spinTargetId = null;
				}
				return;
			}
			const delta = norm180(angleFromCenter(cx, cy, ev.clientX, ev.clientY) - startPointer);
			const angle = startAngle + delta;
			const near = nearestSeatIndex(angle);
			const card = round.options[near];
			if (card) chooseSeat(card, seatSnapAngle(near, angle));
		};

		const onCancel = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			spinDragging = false;
			if (!pick.solved) {
				spinAngle = 0;
				spinTargetId = null;
			}
		};

		spinCleanup = finish;
		window.addEventListener('pointermove', onMove, { passive: false });
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onCancel);
	}

	function nextPair(): void {
		if (!pick.solved || pick.finished || rounds === null) return;
		const next = pickNext(pick, rounds.length);
		resetSpinTransient();
		pick = next;
		if (next.finished) {
			if (idleTimer) {
				clearTimeout(idleTimer);
				idleTimer = null;
			}
			playSfx('win');
			const progress = loadProgress(localStorage);
			clearLevel(progress, 'opposites', levelNumber);
			saveProgress(progress, localStorage);
		} else {
			startRound();
		}
	}

	onDestroy(() => {
		alive = false;
		if (idleTimer) clearTimeout(idleTimer);
		resetSpinTransient();
	});
</script>

{#snippet stickerArt(card: OppCard)}
	<div class="sticker-art">
		{#if card.kind === 'feeling'}
			<div class="face-wrap">
				<StickerFace eyes={card.emotion} mouth={card.emotion} />
			</div>
		{:else if card.kind === 'size'}
			<img
				class={`fruit-sticker ${card.scale}`}
				src={fruitStickerSrc(card.fruit)}
				alt=""
				aria-hidden="true"
				draggable="false"
			/>
		{:else}
			<img
				class="opp-sticker"
				src={oppositeStickerSrc(card) ?? ''}
				alt=""
				aria-hidden="true"
				draggable="false"
			/>
		{/if}
	</div>
{/snippet}

{#snippet sparkles()}
	<span class="sparkle-layer" aria-hidden="true">
		{#each SPARKS as spot, index (index)}
			<i
				class="spark"
				style={`--dx:${spot.x}; --dy:${spot.y}; --rot:${spot.r}; animation-delay:${index * 30}ms;`}
			>
				★
			</i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.opp_name()}</title>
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
		{#if !pick.finished}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			<div class="pips" aria-hidden="true">
				{#each pips as done, index (index)}
					<span class="pip" class:full={done}></span>
				{/each}
			</div>
			{#if current}
				<div class="opp-stage">
					<p class="opp-pair">{m.opp_pair({ n: pick.roundIndex + 1, total: OPP_ROUNDS })}</p>
					<p class="opp-title">{m.opp_prompt()}</p>
					<p class="opp-sub" id="opp-spin-help">{m.opp_spin()}</p>

					<div
						class="turntable-board"
						class:dragging={spinDragging}
						class:targeting={spinTargetId !== null && !pick.solved}
						class:solved={pick.solved}
						style={`--wheel-angle: ${spinAngle}deg; --counter-angle: ${-spinAngle}deg;`}
						role="group"
						aria-label={m.opp_board()}
						aria-describedby="opp-spin-help"
						onpointerdown={beginSpinDrag}
					>
						<span class="turntable-rim" aria-hidden="true"></span>
						<div class="turntable-wheel" class:dragging={spinDragging}>
							{#each current.options as card, index (card.id)}
								<div class="seat" style={seatStyle(index)}>
									<button
										class="seat-btn"
										class:dragging={spinDragging}
										class:targeted={spinTargetId === card.id && !pick.solved}
										class:locked={pick.solved && pick.chosenKey === cardKey(card)}
										class:wrong={pick.wrongKey === cardKey(card)}
										class:hint={stage === 2 && !pick.solved && card.id === current.answerId}
										type="button"
										data-seat={card.id}
										disabled={pick.solved}
										aria-label={labelFor(card)}
										onclick={() => tapSeat(card, index)}
									>
										{@render stickerArt(card)}
									</button>
								</div>
							{/each}
						</div>
						<span class="slot-marker" aria-hidden="true">
							<span class="slot-arrow"></span>
						</span>
						<div
							class="turntable-hub"
							class:hint-pulse={stage === 1 && !pick.solved}
							role="img"
							aria-label={labelFor(current.prompt)}
						>
							<div class="hub-sticker">{@render stickerArt(current.prompt)}</div>
						</div>
						{#if pick.solved}
							{@render sparkles()}
						{/if}
					</div>

					<p
						class="feedback"
						class:good={pick.solved}
						class:retry={pick.wrongKey !== null}
						aria-live="polite"
					>
						{#if pick.solved}{m.correctTap()}{:else if pick.wrongKey !== null}{m.tryAgain()}{/if}
					</p>

					{#if pick.solved}
						<div class="opp-actions">
							<button class="btn" type="button" onclick={nextPair}>
								{pick.roundIndex + 1 >= OPP_ROUNDS ? m.opp_finish() : m.opp_next()}
							</button>
						</div>
					{/if}

					{#if !pick.solved && stage >= 1}
						<div class="hint-box">
							{#if stage === 1}
								{m.opp_hint()}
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
				<div class="win-art">
					<StickerFace eyes="happy" mouth="happy" />
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				{#if levelNumber >= MAX_OPP_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_OPP_LEVEL}
						<a class="btn" href={nextHref}>{m.nextLevel()}</a>
					{/if}
					<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
					<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
				</div>
			</div>
		{/if}
	</div>
{/if}

<style>
	.opp-stage {
		max-width: 30rem;
		margin: 0 auto;
		text-align: center;
		/* A spinning square wheel pokes past the circular board corners. */
		overflow-x: clip;
	}
	.opp-pair {
		margin: 0.9rem 0 0;
		font-size: 0.86rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	.opp-title {
		margin: 0.15rem 0 0.3rem;
		font-size: 1.75rem;
		font-weight: 800;
		line-height: 1.15;
	}
	.opp-sub {
		margin: 0 auto 0.35rem;
		max-width: 27rem;
		color: var(--ink-soft);
		font-size: 0.95rem;
	}
	.feedback {
		margin-top: 0.35rem;
		min-height: 2.2rem;
	}
	.opp-actions {
		margin-top: 0.65rem;
		display: flex;
		justify-content: center;
	}

	/* Shared sticker art */
	.sticker-art {
		position: relative;
		width: 100%;
		aspect-ratio: 1;
		display: grid;
		place-items: center;
		pointer-events: none;
	}
	.face-wrap {
		width: 76%;
	}
	.face-wrap :global(.sticker-face) {
		width: 100%;
	}
	.fruit-sticker {
		display: block;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
		-webkit-user-drag: none;
		filter: drop-shadow(0 3px 4px rgba(122, 84, 52, 0.18));
	}
	.fruit-sticker.big {
		width: 92%;
		height: 92%;
	}
	.fruit-sticker.mid {
		width: 64%;
		height: 64%;
	}
	.fruit-sticker.small {
		width: 40%;
		height: 40%;
	}
	.opp-sticker {
		display: block;
		width: 92%;
		height: 92%;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
		-webkit-user-drag: none;
		filter: drop-shadow(0 3px 4px rgba(122, 84, 52, 0.2));
	}

	/* Turntable carousel */
	.turntable-board {
		position: relative;
		width: min(100%, 24rem);
		aspect-ratio: 1;
		margin: 0.35rem auto 0.25rem;
		border-radius: 50%;
		border: 3px solid #a9743d;
		background:
			radial-gradient(circle at 32% 24%, rgba(255, 250, 238, 0.75) 0 26%, transparent 27%),
			repeating-conic-gradient(from 0deg, rgba(122, 82, 40, 0.14) 0 2deg, transparent 2deg 9deg),
			radial-gradient(circle, #f6e3c3 0 58%, #ecd0a4 59% 100%);
		box-shadow:
			inset 0 5px 12px rgba(255, 255, 255, 0.5),
			0 7px 0 rgba(96, 62, 30, 0.22),
			0 14px 22px rgba(122, 84, 52, 0.14);
		touch-action: none;
		cursor: grab;
		user-select: none;
	}
	.turntable-board.dragging {
		cursor: grabbing;
	}
	.turntable-board.solved {
		border-color: #6cab6f;
		box-shadow:
			0 0 0 5px rgba(93, 168, 95, 0.2),
			0 7px 0 rgba(96, 62, 30, 0.22),
			0 14px 22px rgba(122, 84, 52, 0.14);
	}
	.turntable-rim {
		position: absolute;
		inset: 0.55rem;
		border-radius: 50%;
		border: 3px dashed rgba(169, 116, 61, 0.35);
		pointer-events: none;
	}
	.turntable-wheel {
		position: absolute;
		inset: 0;
		transform: rotate(var(--wheel-angle));
		transition: transform 0.42s cubic-bezier(0.28, 1.15, 0.5, 1);
		z-index: 2;
	}
	.turntable-wheel.dragging {
		transition: none;
	}
	.seat {
		position: absolute;
		transform: translate(-50%, -50%);
	}
	.seat-btn {
		display: grid;
		place-items: center;
		width: 5.5rem;
		height: 5.5rem;
		padding: 0.32rem;
		border-radius: 50%;
		border: 3px solid #fffdf7;
		background: radial-gradient(circle at 32% 25%, #fffdf8, #f7e8cf 72%, #efd9b7);
		box-shadow:
			0 0 0 2px #d9b98a,
			0 5px 0 rgba(96, 62, 30, 0.2),
			0 8px 12px rgba(96, 62, 30, 0.16);
		cursor: pointer;
		touch-action: manipulation;
		transform: rotate(var(--counter-angle));
		transition:
			transform 0.42s cubic-bezier(0.28, 1.15, 0.5, 1),
			scale 0.14s ease,
			border-color 0.14s ease,
			box-shadow 0.14s ease;
	}
	.seat-btn .sticker-art {
		width: 100%;
	}
	.seat-btn.dragging {
		transition:
			scale 0.14s ease,
			border-color 0.14s ease,
			box-shadow 0.14s ease;
	}
	.seat-btn:hover:not(:disabled) {
		scale: 1.05;
		border-color: #bfe0fb;
	}
	.seat-btn.targeted:not(.wrong) {
		scale: 1.08;
		border-color: var(--sky);
		box-shadow:
			0 0 0 4px rgba(90, 169, 230, 0.28),
			0 5px 0 rgba(96, 62, 30, 0.2);
	}
	.seat-btn.wrong {
		border-color: var(--coral);
		background: radial-gradient(circle at 32% 25%, #fff6f5, #fbdcd9);
		animation: card-shake 0.45s ease;
	}
	.seat-btn.locked {
		border-color: var(--leaf);
		box-shadow:
			0 0 0 5px rgba(93, 168, 95, 0.26),
			0 5px 0 rgba(96, 62, 30, 0.2);
		animation: lock-pop 0.38s cubic-bezier(0.34, 1.5, 0.64, 1);
	}
	.seat-btn.hint {
		border-color: var(--honey);
		box-shadow:
			0 0 0 5px rgba(245, 166, 35, 0.34),
			0 5px 0 rgba(96, 62, 30, 0.2);
		animation: seat-hint-pulse 1s ease-in-out infinite;
	}
	.seat-btn:disabled {
		cursor: default;
	}
	.slot-marker {
		position: absolute;
		left: 50%;
		top: 15%;
		width: 6.8rem;
		height: 6.8rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		border: 3px dashed rgba(245, 166, 35, 0.7);
		pointer-events: none;
		z-index: 4;
		transition:
			border-color 0.18s ease,
			box-shadow 0.18s ease,
			scale 0.18s ease;
	}
	.slot-arrow {
		position: absolute;
		left: 50%;
		top: -0.55rem;
		transform: translateX(-50%);
		width: 0;
		height: 0;
		border-left: 0.7rem solid transparent;
		border-right: 0.7rem solid transparent;
		border-top: 1.05rem solid var(--coral);
		filter: drop-shadow(0 2px 1px rgba(122, 84, 52, 0.25));
	}
	.turntable-board.targeting .slot-marker {
		border-color: var(--sky);
		box-shadow: 0 0 0 5px rgba(90, 169, 230, 0.2);
		scale: 1.03;
	}
	.turntable-board.solved .slot-marker {
		border-style: solid;
		border-color: var(--leaf);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.24);
	}
	.turntable-board.solved .slot-arrow {
		border-top-color: var(--leaf);
	}
	.turntable-hub {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 7.2rem;
		height: 7.2rem;
		transform: translate(-50%, -50%);
		display: grid;
		place-items: center;
		padding: 0.45rem;
		border-radius: 50%;
		border: 4px solid #e3b36a;
		background: radial-gradient(circle at 32% 25%, #fffdf8, #fbf1e0 70%, #f4e2c6);
		box-shadow:
			inset 0 0 0 3px #fff,
			0 5px 0 rgba(96, 62, 30, 0.2),
			0 9px 14px rgba(96, 62, 30, 0.16);
		z-index: 3;
		pointer-events: none;
	}
	.turntable-hub.hint-pulse {
		animation: hub-pulse 1.2s ease-in-out infinite;
	}
	.turntable-hub .hub-sticker {
		width: 100%;
	}

	/* Sparkles */
	.sparkle-layer {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 9;
	}
	.spark {
		position: absolute;
		left: 50%;
		top: 50%;
		font-style: normal;
		font-size: 1.25rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 1px 0 rgba(255, 255, 255, 0.6);
		opacity: 0;
		animation: sparkle-burst 0.85s ease-out both;
	}
	.spark:nth-child(3n) {
		color: #f2d24b;
	}
	.spark:nth-child(3n + 1) {
		color: #6aa9e0;
	}
	.spark:nth-child(4n) {
		font-size: 0.95rem;
	}

	.win-art {
		width: 8rem;
		height: auto;
	}

	@keyframes card-shake {
		0%,
		100% {
			translate: 0 0;
		}
		25% {
			translate: -5px 0;
		}
		75% {
			translate: 5px 0;
		}
	}
	@keyframes lock-pop {
		0% {
			scale: 1;
		}
		55% {
			scale: 1.12;
		}
		100% {
			scale: 1;
		}
	}
	@keyframes hub-pulse {
		0%,
		100% {
			scale: 1;
		}
		50% {
			scale: 1.06;
		}
	}
	@keyframes seat-hint-pulse {
		0%,
		100% {
			box-shadow:
				0 0 0 4px rgba(245, 166, 35, 0.28),
				0 5px 0 rgba(96, 62, 30, 0.2);
		}
		50% {
			box-shadow:
				0 0 0 9px rgba(245, 166, 35, 0.42),
				0 5px 0 rgba(96, 62, 30, 0.2);
		}
	}
	@keyframes sparkle-burst {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
		}
		22% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1) rotate(20deg);
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.05)
				rotate(var(--rot));
		}
	}

	@media (max-width: 30.5rem) {
		.seat-btn {
			width: 4.3rem;
			height: 4.3rem;
			padding: 0.22rem;
		}
		.slot-marker {
			width: 5.4rem;
			height: 5.4rem;
		}
		.turntable-hub {
			width: 5.8rem;
			height: 5.8rem;
			padding: 0.32rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.seat-btn.wrong,
		.seat-btn.locked,
		.seat-btn.hint,
		.turntable-hub.hint-pulse,
		.spark {
			animation: none;
		}
		.turntable-wheel,
		.seat-btn,
		.turntable-hub,
		.turntable-board,
		.slot-marker {
			transition: none;
		}
		.sparkle-layer {
			display: none;
		}
	}
</style>
