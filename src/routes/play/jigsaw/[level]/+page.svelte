<script lang="ts">
	/**
	 * Jigsaw puzzle — Golden afternoon.
	 * A sunlit golden-hour playroom table: tap a chunky piece then tap its spot
	 * and it flies in a measured arc into the mat (or drag a piece straight onto
	 * the mat — the nearest empty spot glows honey). A tilted box lid shows the
	 * finished picture, wrong spots wobble coral and lock briefly, and each
	 * completed picture keeps its sparkles, green ring and tiny chime.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		JIGSAW_CELL,
		JIGSAW_OVERFLOW,
		JIGSAW_ROUNDS,
		MAX_JIGSAW_LEVEL,
		boardPadding,
		getJigsawLevel,
		pickRounds,
		type JigsawPiece as PieceModel,
		type JigsawRound
	} from '#lib/jigsaw.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import JigsawPiece from '#lib/components/JigsawPiece.svelte';
	import JigsawSceneArt from '#lib/components/JigsawSceneArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const FLY_MS = 560;
	const FINISH_HOLD_MS = 1100;
	/** Move this far before a press counts as a drag. */
	const DRAG_THRESHOLD = 8;
	/** How close the pointer must be to an empty slot to snap on drop. */
	const NEAR_PX = 46;
	const MINI_SPARKS = [
		{ x: '-1.9rem', y: '-1.5rem', r: '-30deg' },
		{ x: '1.7rem', y: '-1.7rem', r: '25deg' },
		{ x: '-1.8rem', y: '1.2rem', r: '15deg' },
		{ x: '1.9rem', y: '1rem', r: '-20deg' },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg' }
	] as const;

	interface DragState {
		id: string;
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
	}

	interface FlightState {
		id: string;
		slot: string;
		x: number;
		y: number;
		w: number;
		h: number;
		dx: number;
		dy: number;
		scale: number;
	}

	let rounds = $state<JigsawRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let placed = $state<Record<string, boolean>>({});
	let selected = $state<string | null>(null);
	let drag = $state<DragState | null>(null);
	let dragNear = $state<string | null>(null);
	let justPlaced = $state<string | null>(null);
	let boardComplete = $state(false);
	let trayAnimKey = $state(0);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongSlot = $state<string | null>(null);
	let wrongPiece = $state<string | null>(null);
	let flight = $state<FlightState | null>(null);
	let busy = $state(false);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let stageEl = $state<HTMLDivElement | undefined>(undefined);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let flightTimer: ReturnType<typeof setTimeout> | null = null;
	let finishTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getJigsawLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const pad = boardPadding();
	const allPlaced = $derived(current !== null && current.pieces.every((piece) => placed[piece.id]));
	const hintPieceId = $derived(current?.tray.find((id) => !placed[id]) ?? null);
	const dragPiece = $derived(drag ? pieceById(drag.id) : null);
	const flightPiece = $derived(flight ? pieceById(flight.id) : null);
	const stageLabel = $derived(
		allPlaced || boardComplete
			? m.jigsaw_label_complete()
			: flight
				? m.jigsaw_label_flying()
				: drag?.active
					? m.jigsaw_drop()
					: selected
						? m.jigsaw_tap_slot()
						: m.jigsaw_label_tap()
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/jigsaw', { locale }));
	const nextHref = $derived(localizeHref(`/play/jigsaw/${levelNumber + 1}`, { locale }));

	function pieceById(id: string): PieceModel | undefined {
		return current?.pieces.find((piece) => piece.id === id);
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
	function clearFinishTimer(): void {
		if (finishTimer) {
			clearTimeout(finishTimer);
			finishTimer = null;
		}
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearWrongTimer();
		clearFlightTimer();
		clearFinishTimer();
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
		clearWrongTimer();
		clearFlightTimer();
		clearFinishTimer();
		placed = {};
		selected = null;
		drag = null;
		dragNear = null;
		justPlaced = null;
		boardComplete = false;
		flight = null;
		busy = false;
		feedback = null;
		wrongSlot = null;
		wrongPiece = null;
		trayAnimKey += 1;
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
		pips = Array.from({ length: JIGSAW_ROUNDS }, () => false);
		won = false;
		flight = null;
		busy = false;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = [false, false, false];
		placed = {};
		selected = null;
		drag = null;
		dragNear = null;
		justPlaced = null;
		boardComplete = false;
		flight = null;
		busy = false;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongSlot = null;
		wrongPiece = null;
		won = false;
		const cleared = loadProgress(localStorage).jigsaw.cleared;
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
		if (won || rounds === null || allPlaced || boardComplete || busy || flight) return;
		manualHints += 1;
		poke();
	}

	function selectPiece(id: string): void {
		if (won || boardComplete || busy || flight || drag?.active || !current || placed[id]) return;
		poke();
		if (feedback === 'correct') {
			feedback = null;
			justPlaced = null;
		}
		selected = selected === id ? null : id;
	}

	function landPiece(pieceId: string, slotId: string): void {
		const round = current;
		if (!round) return;
		const nextPlaced = { ...placed, [slotId]: true };
		placed = nextPlaced;
		selected = null;
		justPlaced = slotId;
		feedback = 'correct';
		wrongSlot = null;
		wrongPiece = null;
		flight = null;
		busy = false;
		playSfx('place');
		const done = round.pieces.every((piece) => nextPlaced[piece.id]);
		if (!done) return;
		boardComplete = true;
		clearFinishTimer();
		finishTimer = setTimeout(() => {
			finishTimer = null;
			if (!alive) return;
			feedback = null;
			justPlaced = null;
			boardComplete = false;
			pips = pips.map((pip, index) => (index === roundIndex ? true : pip));
			const snapshot = rounds;
			if (!snapshot) return;
			if (roundIndex + 1 >= snapshot.length) {
				won = true;
				playSfx('win');
				clearIdleTimer();
				const progress = loadProgress(localStorage);
				clearLevel(progress, 'jigsaw', levelNumber);
				saveProgress(progress, localStorage);
			} else {
				roundIndex += 1;
				startRound();
			}
		}, FINISH_HOLD_MS);
	}

	function startFlight(pieceId: string, slotId: string): void {
		const root = stageEl;
		if (!root) {
			landPiece(pieceId, slotId);
			return;
		}
		const pieceEl = root.querySelector<HTMLElement>(
			`.jigsaw-tray-item[data-piece="${pieceId}"] .jigsaw-piece`
		);
		const slotEl = root.querySelector<HTMLElement>(`[data-jigsaw-slot="${slotId}"]`);
		const reduce =
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (!pieceEl || !slotEl || reduce) {
			landPiece(pieceId, slotId);
			return;
		}
		const sr = root.getBoundingClientRect();
		const from = pieceEl.getBoundingClientRect();
		const toCell = slotEl.getBoundingClientRect();
		const expand = JIGSAW_OVERFLOW;
		const toX = toCell.left - toCell.width * expand - sr.left;
		const toY = toCell.top - toCell.height * expand - sr.top;
		const toW = toCell.width * (1 + expand * 2);
		clearFlightTimer();
		selected = null;
		busy = true;
		flight = {
			id: pieceId,
			slot: slotId,
			x: from.left - sr.left,
			y: from.top - sr.top,
			w: from.width,
			h: from.height,
			dx: toX - (from.left - sr.left),
			dy: toY - (from.top - sr.top),
			scale: toW / from.width
		};
		flightTimer = setTimeout(() => {
			flightTimer = null;
			if (!alive) return;
			landPiece(pieceId, slotId);
		}, FLY_MS);
	}

	function tryPlace(pieceId: string, slotId: string, mode: 'tap' | 'drop'): void {
		if (won || !current || boardComplete || busy || flight || placed[slotId]) return;
		poke();
		if (pieceId === slotId) {
			if (mode === 'tap') startFlight(pieceId, slotId);
			else landPiece(pieceId, slotId);
			return;
		}
		justPlaced = null;
		selected = null;
		misses += 1;
		wrongSlot = slotId;
		wrongPiece = pieceId;
		feedback = 'wrong';
		busy = true;
		playSfx('wrong');
		clearWrongTimer();
		wrongTimer = setTimeout(() => {
			wrongTimer = null;
			if (!alive) return;
			feedback = null;
			wrongSlot = null;
			wrongPiece = null;
			busy = false;
		}, WRONG_MS);
	}

	function placeInSlot(slotId: string): void {
		if (!selected || won || boardComplete || busy || flight || drag?.active) return;
		tryPlace(selected, slotId, 'tap');
	}

	function slotIdAtPoint(clientX: number, clientY: number): string | null {
		const root = stageEl;
		if (!root) return null;
		let best: { id: string; d: number } | null = null;
		for (const slotEl of root.querySelectorAll<HTMLElement>('[data-jigsaw-slot]')) {
			const id = slotEl.dataset.jigsawSlot;
			if (!id || placed[id]) continue;
			const rect = slotEl.getBoundingClientRect();
			const dx =
				clientX < rect.left ? rect.left - clientX : clientX > rect.right ? clientX - rect.right : 0;
			const dy =
				clientY < rect.top ? rect.top - clientY : clientY > rect.bottom ? clientY - rect.bottom : 0;
			const d = Math.hypot(dx, dy);
			if (!best || d < best.d) best = { id, d };
		}
		return best && best.d <= NEAR_PX ? best.id : null;
	}

	function onPiecePointerDown(id: string, event: PointerEvent): void {
		if (won || boardComplete || busy || flight || placed[id] || drag) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		const target = event.currentTarget;
		if (!(target instanceof HTMLElement)) return;
		event.preventDefault();
		poke();
		if (feedback === 'correct') {
			feedback = null;
			justPlaced = null;
		}
		const rect = target.getBoundingClientRect();
		drag = {
			id,
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			x: rect.left,
			y: rect.top,
			offsetX: event.clientX - rect.left,
			offsetY: event.clientY - rect.top,
			width: rect.width,
			height: rect.height,
			active: false
		};
		try {
			target.setPointerCapture(event.pointerId);
		} catch {
			/* Some environments reject capture on synthetic events. */
		}
	}

	function onPointerMove(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		if (won || boardComplete || busy || flight) {
			drag = null;
			dragNear = null;
			return;
		}
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		if (!drag.active && Math.hypot(dx, dy) >= DRAG_THRESHOLD) {
			drag = { ...drag, active: true };
			selected = null;
		}
		if (!drag?.active) return;
		event.preventDefault();
		drag = {
			...drag,
			x: event.clientX - drag.offsetX,
			y: event.clientY - drag.offsetY
		};
		dragNear = slotIdAtPoint(event.clientX, event.clientY);
	}

	function onPointerUp(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		const wasDrag = drag.active;
		const id = drag.id;
		const x = event.clientX;
		const y = event.clientY;
		drag = null;
		dragNear = null;
		if (!wasDrag) {
			selectPiece(id);
			return;
		}
		if (won || boardComplete || busy || flight) return;
		const slotId = slotIdAtPoint(x, y);
		if (slotId) tryPlace(id, slotId, 'drop');
	}

	function onPointerCancel(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		drag = null;
		dragNear = null;
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:window
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
/>

{#snippet miniSparks()}
	<span class="mini-sparks" aria-hidden="true">
		{#each MINI_SPARKS as spot, index (index)}
			<i
				class="spark"
				style={`--dx:${spot.x}; --dy:${spot.y}; --rot:${spot.r}; animation-delay:${index * 35}ms;`}
			>
				★
			</i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.jigsaw_name()}</title>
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
		{#if !won && current}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>

			<div class="ja-stage-wrap">
				<p class="ja-prompt">{m.jigsaw_prompt()}</p>
				<p class="ja-help">{m.jigsaw_golden_help()}</p>
				<div class="pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span class="pip" class:full={done}></span>
					{/each}
				</div>

				<div
					class="ja-stage"
					bind:this={stageEl}
					style={`--cols: ${current.cols}; --jig-pad: ${pad}px;`}
				>
					<span class="ja-sunbeam" aria-hidden="true"></span>
					<span class="ja-glow" aria-hidden="true"></span>
					<span class="ja-mug" aria-hidden="true">
						<i class="handle"></i>
						<i class="steam s1"></i>
						<i class="steam s2"></i>
					</span>
					<span class="ja-plant" aria-hidden="true">
						<i class="pot"></i>
						<i class="leaf l1"></i>
						<i class="leaf l2"></i>
						<i class="leaf l3"></i>
					</span>
					<div class="ja-lid" aria-hidden="true">
						<span class="ja-lid-frame">
							<JigsawSceneArt
								scene={current.scene}
								width={current.cols * JIGSAW_CELL}
								height={current.rows * JIGSAW_CELL}
							/>
						</span>
						<span class="ja-lid-label">{m.jigsaw_box_lid()}</span>
					</div>

					<div class="ja-mat">
						<p class="ja-caption">
							{m.jigsaw_picture({ n: roundIndex + 1, total: JIGSAW_ROUNDS })}
						</p>
						<div
							class="jigsaw-board ja-board"
							class:drop-ready={!!drag?.active}
							class:complete={boardComplete}
							style={`--jig-cols: ${current.cols}; --jig-rows: ${current.rows}; --jig-pad: ${pad}px; --jig-overflow: ${JIGSAW_OVERFLOW};`}
						>
							<div class="jigsaw-board-ghost" aria-hidden="true">
								<JigsawSceneArt
									scene={current.scene}
									width={current.cols * JIGSAW_CELL}
									height={current.rows * JIGSAW_CELL}
								/>
							</div>
							{#each current.pieces as piece (piece.id)}
								<div
									class="jigsaw-slot ja-slot"
									class:open={!placed[piece.id]}
									class:glow={stage >= 1 &&
										(selected === piece.id || (drag?.active && drag.id === piece.id)) &&
										!placed[piece.id]}
									class:near={!!drag?.active && dragNear === piece.id}
									class:landing={flight?.slot === piece.id}
									class:shake={feedback === 'wrong' && wrongSlot === piece.id}
									class:just={justPlaced === piece.id}
									style={`grid-column: ${piece.col + 1}; grid-row: ${piece.row + 1};`}
									data-jigsaw-slot={piece.id}
								>
									{#if placed[piece.id]}
										<JigsawPiece
											{piece}
											scene={current.scene}
											rows={current.rows}
											cols={current.cols}
											placed={true}
											snap={justPlaced === piece.id}
										/>
										{#if justPlaced === piece.id}{@render miniSparks()}{/if}
									{:else}
										<span class="ja-slot-mark" aria-hidden="true">?</span>
										<button
											class="jigsaw-slot-hit"
											type="button"
											aria-label={m.jigsaw_slot()}
											disabled={!selected ||
												!!drag?.active ||
												busy ||
												boardComplete ||
												!!flight ||
												feedback === 'correct'}
											onclick={() => placeInSlot(piece.id)}
										></button>
									{/if}
								</div>
							{/each}
						</div>
						<span class="ja-label">{stageLabel}</span>
					</div>

					{#key trayAnimKey}
						<div
							class="jigsaw-tray ja-tray"
							class:nine={current.pieces.length === 9}
							class:many={current.pieces.length >= 12 && current.pieces.length < 20}
							class:lots={current.pieces.length >= 20}
							role="group"
							aria-label={m.jigsaw_name()}
						>
							{#each current.tray as id, trayIndex (id)}
								{@const piece = pieceById(id)}
								{#if piece && !placed[id]}
									<div
										class="jigsaw-tray-item"
										class:lifting={!!drag?.active && drag.id === id}
										class:flying={flight?.id === id}
										class:wrong={feedback === 'wrong' && wrongPiece === id}
										data-piece={id}
										style={`--jig-i: ${trayIndex};`}
									>
										<JigsawPiece
											{piece}
											scene={current.scene}
											rows={current.rows}
											cols={current.cols}
											selected={selected === id}
											dragging={!!drag?.active && drag.id === id}
											glow={stage === 2 && hintPieceId === id && !drag?.active}
											onpointerdown={(event) => onPiecePointerDown(id, event)}
										/>
									</div>
								{/if}
							{/each}
							{#if current.tray.every((id) => placed[id])}
								<span class="ja-tray-empty">{m.jigsaw_label_complete()}</span>
							{/if}
						</div>
					{/key}

					{#if flight && flightPiece}
						<span
							class="ja-flight"
							inert
							style={`left:${flight.x}px; top:${flight.y}px; width:${flight.w}px; height:${flight.h}px; --dx:${flight.dx}px; --dy:${flight.dy}px; --sc:${flight.scale};`}
							aria-hidden="true"
						>
							<span class="ja-flight-inner">
								<JigsawPiece
									piece={flightPiece}
									scene={current.scene}
									rows={current.rows}
									cols={current.cols}
								/>
							</span>
						</span>
					{/if}
				</div>

				{#if drag?.active && dragPiece}
					<div
						class="jigsaw-drag-ghost"
						inert
						style="left: {drag.x}px; top: {drag.y}px; width: {drag.width}px; height: {drag.height}px;"
						aria-hidden="true"
					>
						<JigsawPiece
							piece={dragPiece}
							scene={current.scene}
							rows={current.rows}
							cols={current.cols}
							ghost={true}
						/>
					</div>
				{/if}

				<p
					class="ja-feedback"
					class:good={feedback === 'correct'}
					class:retry={feedback === 'wrong'}
					aria-live="polite"
				>
					{feedback === 'correct' ? m.correctTap() : feedback === 'wrong' ? m.tryAgain() : ''}
				</p>

				{#if stage >= 1 && !boardComplete}
					<div class="hint-box ja-hint">
						{#if stage === 1}
							{m.jigsaw_hint()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won}
			<Confetti />
			<div class="win">
				<div class="win-scenes" aria-hidden="true">
					{#each rounds ?? [] as round, r (r)}
						<span class="win-scene">
							<JigsawSceneArt scene={round.scene} width={120} height={120} />
						</span>
					{/each}
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				{#if levelNumber >= MAX_JIGSAW_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_JIGSAW_LEVEL}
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
	.ja-stage-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}
	.ja-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 2rem;
		font-weight: 800;
		line-height: 1.2;
	}
	.ja-help {
		margin: 0 auto 0.35rem;
		max-width: 34rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.95rem;
	}
	.ja-stage-wrap .pips {
		margin: 0.15rem 0 0.55rem;
	}
	.ja-feedback {
		margin: 0.55rem 0 0;
		min-height: 2rem;
		text-align: center;
		font-size: 1.3rem;
		font-weight: 800;
		line-height: 1.35;
		color: var(--ink-soft);
	}
	.ja-feedback.good {
		color: #2f6b33;
	}
	.ja-feedback.retry {
		color: #a0483e;
	}
	.ja-hint {
		margin-top: 0.85rem;
	}
	.win-scenes {
		display: flex;
		justify-content: center;
		gap: 0.55rem;
		margin: 0.3rem 0 0.7rem;
	}
	.win-scene {
		display: block;
		width: 4.4rem;
		height: 4.4rem;
		padding: 0.2rem;
		border-radius: 0.85rem;
		border: 3px solid #e6ba74;
		background: #fffdf7;
		box-shadow: 0 3px 0 rgba(96, 62, 30, 0.16);
	}
	.win-scene :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
		border-radius: 0.5rem;
	}

	/* ── Golden afternoon stage ───────────────────────────────────────────── */
	.ja-stage {
		position: relative;
		overflow: hidden;
		padding: 1rem 5.6rem 1.05rem;
		border-radius: 1.5rem;
		border: 3px solid #d6ae76;
		background:
			repeating-linear-gradient(92deg, rgba(120, 76, 32, 0.12) 0 2px, transparent 2px 4.8rem),
			linear-gradient(180deg, #f3d6a4 0%, #e5bf88 48%, #d3a66e 100%);
		box-shadow:
			0 6px 0 rgba(96, 62, 30, 0.18),
			0 12px 20px rgba(96, 62, 30, 0.16);
		--ja-cell: 4.1rem;
	}
	.ja-sunbeam {
		position: absolute;
		top: -2rem;
		right: -1rem;
		width: 15rem;
		height: 26rem;
		background: linear-gradient(
			120deg,
			rgba(255, 244, 200, 0.62) 0%,
			rgba(255, 232, 170, 0.25) 45%,
			transparent 72%
		);
		transform: rotate(24deg);
		pointer-events: none;
		z-index: 0;
	}
	.ja-glow {
		position: absolute;
		top: -4rem;
		right: -3rem;
		width: 13rem;
		height: 13rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 241, 196, 0.85), transparent 68%);
		pointer-events: none;
	}
	.ja-mug {
		position: absolute;
		top: 0.55rem;
		left: 0.9rem;
		width: 1.8rem;
		height: 1.45rem;
		border-radius: 0.2rem 0.2rem 0.5rem 0.5rem;
		border: 2px solid #a97448;
		background: linear-gradient(180deg, #fff8ec, #efd9b8);
		z-index: 2;
		box-shadow: 0 2px 0 rgba(96, 62, 30, 0.16);
	}
	.ja-mug .handle {
		position: absolute;
		right: -0.55rem;
		top: 0.22rem;
		width: 0.6rem;
		height: 0.72rem;
		border: 2px solid #a97448;
		border-left: none;
		border-radius: 0 0.5rem 0.5rem 0;
		background: transparent;
	}
	.ja-mug .steam {
		position: absolute;
		top: -0.85rem;
		width: 0.24rem;
		height: 0.7rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.85);
		filter: blur(1px);
		animation: ja-steam 2.6s ease-in-out infinite;
	}
	.ja-mug .steam.s1 {
		left: 0.45rem;
	}
	.ja-mug .steam.s2 {
		left: 0.95rem;
		animation-delay: 1.2s;
		height: 0.55rem;
	}
	.ja-plant {
		position: absolute;
		left: 0.65rem;
		bottom: 0.12rem;
		width: 2rem;
		height: 2.3rem;
		z-index: 0;
		pointer-events: none;
	}
	.ja-plant .pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.15rem;
		height: 0.85rem;
		transform: translateX(-50%);
		border-radius: 0.15rem 0.15rem 0.4rem 0.4rem;
		border: 2px solid #a8633f;
		background: linear-gradient(180deg, #e69067, #c96f4a);
	}
	.ja-plant .leaf {
		position: absolute;
		left: 50%;
		bottom: 0.72rem;
		width: 0.62rem;
		height: 1.35rem;
		border-radius: 0.6rem 0.6rem 0.2rem 0.2rem;
		background: linear-gradient(180deg, #86c479, #4f9a58);
		transform-origin: 50% 100%;
		border: 1.5px solid #3f7f4a;
	}
	.ja-plant .leaf.l1 {
		transform: translateX(-95%) rotate(-28deg);
	}
	.ja-plant .leaf.l2 {
		transform: translateX(-50%) rotate(2deg);
		height: 1.55rem;
	}
	.ja-plant .leaf.l3 {
		transform: translateX(-5%) rotate(30deg);
	}
	.ja-lid {
		position: absolute;
		left: 0.75rem;
		top: 2.35rem;
		width: 4.3rem;
		z-index: 2;
		padding: 0.28rem 0.28rem 0.2rem;
		border-radius: 0.45rem;
		background: linear-gradient(180deg, #f4d9ae, #e2bb86);
		border: 2px solid #b98a54;
		box-shadow: 0 4px 0 rgba(96, 62, 30, 0.18);
		transform: rotate(-4deg);
		text-align: center;
		pointer-events: none;
	}
	.ja-lid-frame {
		display: block;
		border-radius: 0.25rem;
		overflow: hidden;
		border: 2px solid #fff8ea;
		background: #fff8ea;
	}
	.ja-lid-frame :global(svg) {
		width: 100%;
		height: auto;
		display: block;
	}
	.ja-lid-label {
		display: block;
		margin-top: 0.16rem;
		font-size: 0.54rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #7c5a38;
	}
	.ja-mat {
		position: relative;
		z-index: 1;
		width: min(100%, max(20.5rem, calc(var(--cols) * var(--ja-cell) + var(--jig-pad) * 2 + 5rem)));
		margin: 0 auto;
		padding: 0.65rem 0.8rem 0.55rem;
		border-radius: 1.1rem;
		border: 2px dashed #d8c39c;
		background: linear-gradient(180deg, rgba(255, 252, 244, 0.96), rgba(250, 241, 224, 0.96));
		box-shadow: 0 4px 0 rgba(96, 62, 30, 0.14);
	}
	.ja-caption {
		margin: 0 0 0.2rem;
		text-align: center;
		font-size: 0.74rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #8a7356;
	}
	.ja-label {
		display: block;
		text-align: center;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		margin-top: 0.45rem;
		color: #8a7356;
	}

	/* Board overrides on top of the shared jigsaw board/piece styles. */
	.ja-mat .ja-board.jigsaw-board {
		width: min(100%, calc(var(--cols) * var(--ja-cell) + var(--jig-pad) * 2));
		margin: 0 auto;
		background: transparent;
		border: 0;
		border-radius: 0;
		padding: var(--jig-pad);
	}
	.ja-board .jigsaw-board-ghost {
		border-radius: 0.5rem;
		opacity: 0.18;
	}
	.ja-board .jigsaw-slot.open {
		outline: 2px dashed rgba(138, 115, 86, 0.36);
		background: rgba(255, 253, 247, 0.55);
		border-radius: 0.4rem;
	}
	.ja-board .jigsaw-slot.open.glow {
		outline-color: var(--sky);
		background: rgba(90, 169, 230, 0.1);
		animation: pulse 1s ease-in-out infinite;
	}
	.ja-board .jigsaw-slot.near {
		outline: 2px dashed var(--honey);
		background: #fff8e3;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.4),
			0 0 1.2rem rgba(255, 206, 92, 0.7);
		z-index: 4;
		animation: none;
	}
	.ja-board .jigsaw-slot.open.landing {
		outline-color: rgba(90, 169, 230, 0.75);
		background: rgba(90, 169, 230, 0.1);
		animation: ja-breathe 0.8s ease-in-out infinite;
	}
	.ja-board .jigsaw-slot.shake {
		outline: 2px dashed var(--coral);
		background: #fde8e5;
		animation: proto-shake 0.45s ease;
	}
	.ja-slot-mark {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		font-weight: 800;
		font-size: 1.1rem;
		color: rgba(138, 115, 86, 0.55);
		pointer-events: none;
		z-index: 0;
	}
	.ja-board .jigsaw-slot.just::after {
		content: '';
		position: absolute;
		inset: -3px;
		border-radius: 0.5rem;
		border: 3px solid rgba(93, 168, 95, 0.7);
		pointer-events: none;
		z-index: 5;
	}
	.ja-board.complete::after {
		content: '';
		position: absolute;
		inset: calc(var(--jig-pad) - 0.45rem);
		border-radius: 0.9rem;
		border: 3px solid rgba(93, 168, 95, 0.65);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.14);
		pointer-events: none;
		z-index: 7;
	}
	.ja-flight {
		position: absolute;
		z-index: 9;
		pointer-events: none;
		transform-origin: top left;
		animation: ja-fly 0.56s cubic-bezier(0.25, 0.7, 0.4, 1) forwards;
	}
	.ja-flight-inner {
		display: block;
		width: 100%;
		height: 100%;
		animation: ja-fly-bounce 0.56s ease-in-out;
	}
	.ja-flight :global(.jigsaw-piece) {
		width: 100%;
		height: 100%;
		pointer-events: none;
		filter: drop-shadow(0 10px 10px rgba(48, 36, 24, 0.32));
	}

	/* Wooden tray overrides. */
	.ja-tray.jigsaw-tray {
		position: relative;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.35rem 0.3rem;
		width: min(100%, max(20.5rem, calc(var(--cols) * var(--ja-cell) + var(--jig-pad) * 2 + 5rem)));
		min-height: 4.1rem;
		margin: 0.6rem auto 0;
		padding: 0.55rem 0.5rem 0.45rem;
		border-radius: 1rem;
		border: 2px solid #b98a54;
		background:
			repeating-linear-gradient(90deg, rgba(96, 62, 30, 0.09) 0 2px, transparent 2px 2.3rem),
			linear-gradient(180deg, #d7a76c, #b98550);
		box-shadow:
			inset 0 2px 0 rgba(255, 240, 210, 0.4),
			0 4px 0 rgba(96, 62, 30, 0.18);
	}
	.ja-tray .jigsaw-tray-item {
		position: relative;
		width: 4.5rem;
		height: 4.5rem;
	}
	.ja-tray.nine .jigsaw-tray-item {
		width: 5rem;
		height: 5rem;
	}
	.ja-tray.many .jigsaw-tray-item {
		width: 3.9rem;
		height: 3.9rem;
		animation-delay: calc(var(--jig-i, 0) * 26ms);
	}
	.ja-tray.lots .jigsaw-tray-item {
		width: 3.3rem;
		height: 3.3rem;
		animation-delay: calc(var(--jig-i, 0) * 16ms);
	}
	.ja-tray .jigsaw-tray-item.flying {
		opacity: 0;
		pointer-events: none;
	}
	.ja-tray .jigsaw-tray-item.wrong {
		animation: proto-shake 0.45s ease;
	}
	.ja-tray .jigsaw-tray-item.wrong::before {
		content: '';
		position: absolute;
		inset: 10%;
		border-radius: 0.75rem;
		border: 3px solid var(--coral);
		background: rgba(253, 232, 229, 0.3);
		pointer-events: none;
		z-index: 3;
	}
	.ja-tray-empty {
		display: inline-block;
		padding: 0.6rem 0.5rem;
		font-size: 0.78rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #fff3dc;
		text-shadow: 0 1px 0 rgba(96, 62, 30, 0.4);
	}
	.mini-sparks {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 6;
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
	.mini-sparks .spark {
		font-size: 0.8rem;
		animation-duration: 0.78s;
	}
	.mini-sparks .spark:nth-child(2n) {
		font-size: 0.66rem;
	}

	@keyframes proto-shake {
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
	@keyframes ja-breathe {
		0%,
		100% {
			box-shadow: 0 0 0 0 rgba(90, 169, 230, 0.28);
		}
		50% {
			box-shadow: 0 0 0 4px rgba(90, 169, 230, 0.16);
		}
	}
	@keyframes ja-fly {
		0% {
			transform: translate(0, 0) scale(1);
		}
		100% {
			transform: translate(var(--dx), var(--dy)) scale(var(--sc));
		}
	}
	@keyframes ja-fly-bounce {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		45% {
			transform: translateY(-1.5rem) rotate(-4deg);
		}
		75% {
			transform: translateY(-0.4rem) rotate(2deg);
		}
	}
	@keyframes ja-steam {
		0% {
			opacity: 0;
			transform: translateY(0.2rem) scale(0.85);
		}
		45% {
			opacity: 0.85;
		}
		100% {
			opacity: 0;
			transform: translateY(-0.55rem) scale(1.1);
		}
	}

	@media (max-width: 760px) {
		.ja-prompt {
			font-size: 1.7rem;
		}
		.ja-stage {
			padding: 0.8rem 0.5rem 0.85rem;
			border-radius: 1.25rem;
		}
		.ja-lid,
		.ja-mug {
			display: none;
		}
		.ja-mat {
			padding: 0.55rem 0.55rem 0.5rem;
		}
		.ja-tray.jigsaw-tray {
			gap: 0.35rem 0.25rem;
			padding: 0.45rem 0.35rem 0.35rem;
		}
		.ja-tray .jigsaw-tray-item {
			width: 3.9rem;
			height: 3.9rem;
		}
		.ja-tray.nine .jigsaw-tray-item {
			width: 4.6rem;
			height: 4.6rem;
		}
		.ja-tray.many .jigsaw-tray-item {
			width: 3.5rem;
			height: 3.5rem;
		}
		.ja-tray.lots .jigsaw-tray-item {
			width: 2.85rem;
			height: 2.85rem;
		}
		.win-scene {
			width: 3.6rem;
			height: 3.6rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ja-mug .steam,
		.ja-tray .jigsaw-tray-item.wrong,
		.ja-board .jigsaw-slot.open.landing,
		.ja-board .jigsaw-slot.shake,
		.ja-flight,
		.ja-flight-inner,
		.spark {
			animation: none;
		}
		.spark,
		.mini-sparks {
			display: none;
		}
		.ja-flight {
			display: none;
		}
	}
</style>
