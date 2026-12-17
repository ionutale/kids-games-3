<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Jigsaw puzzle redesign, round 2
	 * (Cozy tabletop iterations).
	 * Three fresh interaction + sticker/UI variations of the chosen Cozy
	 * tabletop mechanic over the same three demo pictures; switchable by tabs
	 * (`?variant=A|B|C`). Pure helpers live in `#lib/jigsaw-prototype.js`.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		JIGSAW_CELL,
		JIGSAW_CORNER,
		JIGSAW_TAB,
		piecePath,
		type JigsawPiece,
		type JigsawRound
	} from '#lib/jigsaw.js';
	import {
		DEMO_BOARDS,
		PROTOTYPE_ITERATIONS,
		demoRound,
		isPrototypeIterationKey,
		type PrototypeIterationKey
	} from '#lib/jigsaw-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import JigsawSceneArt from '#lib/components/JigsawSceneArt.svelte';

	const TOTAL_BOARDS = DEMO_BOARDS.length;
	const WRONG_MS = 900;
	const FLY_MS = 560;
	const DRAG_THRESHOLD = 8;
	const NEAR_PX = 46;
	const MINI_SPARKS = [
		{ x: '-1.9rem', y: '-1.5rem', r: '-30deg' },
		{ x: '1.7rem', y: '-1.7rem', r: '25deg' },
		{ x: '-1.8rem', y: '1.2rem', r: '15deg' },
		{ x: '1.9rem', y: '1rem', r: '-20deg' },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg' }
	] as const;
	const PIECE_VIEW = `${-JIGSAW_TAB} ${-JIGSAW_TAB} ${JIGSAW_CELL + JIGSAW_TAB * 2} ${
		JIGSAW_CELL + JIGSAW_TAB * 2
	}`;

	const ROUNDS: JigsawRound[] = DEMO_BOARDS.map((_, index) => demoRound(index));

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(isPrototypeIterationKey(variant) ? variant : 'A');
	let alive = true;

	const active = $derived(
		PROTOTYPE_ITERATIONS.find((item) => item.key === iteration) ?? PROTOTYPE_ITERATIONS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/jigsaw', { locale }));

	function svgPath(piece: JigsawPiece): string {
		return piecePath(piece.edges, JIGSAW_CELL, JIGSAW_TAB, JIGSAW_CORNER);
	}
	function clipFor(uid: string, round: JigsawRound, pieceId: string): string {
		return `jigp2-${uid}-${round.scene}-${round.rows}x${round.cols}-${pieceId}`;
	}
	function pieceOf(round: JigsawRound, id: string): JigsawPiece | null {
		return round.pieces.find((piece) => piece.id === id) ?? null;
	}
	function cellMax(round: JigsawRound): string {
		const n = round.rows * round.cols;
		if (n <= 4) return '4.8rem';
		if (n <= 6) return '4.3rem';
		if (n <= 9) return '4rem';
		if (n <= 12) return '3.6rem';
		return '3rem';
	}
	function reducedMotion(): boolean {
		return (
			typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}
	function prefersReduced(): boolean {
		return reducedMotion();
	}

	// ── A — Golden afternoon (tap, tap; measured flying arc from tray to mat) ─
	interface GaFlight {
		id: string;
		slot: string;
		x: number;
		y: number;
		w: number;
		h: number;
		dx: number;
		dy: number;
		scale: number;
		uid: string;
	}
	let gaBoard = $state(0);
	let gaPlaced = $state<Record<string, boolean>>({});
	let gaSelected = $state<string | null>(null);
	let gaWrongSlot = $state<string | null>(null);
	let gaWrongPiece = $state<string | null>(null);
	let gaJustPlaced = $state<string | null>(null);
	let gaFeedback = $state<'correct' | 'wrong' | null>(null);
	let gaComplete = $state(false);
	let gaFinished = $state(false);
	let gaBusy = $state(false);
	let gaMisses = $state(0);
	let gaDeal = $state(0);
	let gaStage = $state<HTMLDivElement | undefined>(undefined);
	let gaFlight = $state<GaFlight | null>(null);
	const gaTimers = new Set<ReturnType<typeof setTimeout>>();

	const gaRound = $derived(ROUNDS[gaBoard] ?? ROUNDS[0]);
	const gaBoardDef = $derived(DEMO_BOARDS[gaBoard] ?? DEMO_BOARDS[0]);
	const gaTotal = $derived(gaRound.pieces.length);
	const gaCount = $derived(Object.keys(gaPlaced).length);
	const gaTray = $derived(gaRound.tray.filter((id) => !gaPlaced[id]));
	const gaLabel = $derived(
		gaComplete
			? 'Picture complete!'
			: gaFlight
				? 'Flying into place…'
				: gaSelected
					? 'Now tap its spot on the mat.'
					: 'Tap a piece, then its spot on the mat.'
	);
	const gaResultLabel = $derived(
		gaFinished
			? 'finished'
			: gaComplete
				? 'picture complete'
				: gaFeedback === 'wrong'
					? 'try again'
					: gaFlight
						? `flying ${gaFlight.id} → ${gaFlight.slot}`
						: gaFeedback === 'correct' && gaJustPlaced
							? `placed ${gaJustPlaced}`
							: gaSelected
								? `holding piece ${gaSelected}`
								: 'tap a tray piece'
	);

	function clearGaTimers(): void {
		for (const timer of gaTimers) clearTimeout(timer);
		gaTimers.clear();
	}
	function scheduleGa(delay: number, fn: () => void): void {
		const timer = setTimeout(() => {
			gaTimers.delete(timer);
			if (!alive) return;
			fn();
		}, delay);
		gaTimers.add(timer);
	}
	function gaStart(): void {
		clearGaTimers();
		gaBoard = 0;
		gaPlaced = {};
		gaSelected = null;
		gaWrongSlot = null;
		gaWrongPiece = null;
		gaJustPlaced = null;
		gaFeedback = null;
		gaComplete = false;
		gaFinished = false;
		gaBusy = false;
		gaMisses = 0;
		gaFlight = null;
		gaDeal += 1;
	}
	function gaNext(): void {
		if (!gaComplete || gaBusy || gaFinished) return;
		clearGaTimers();
		if (gaBoard + 1 >= TOTAL_BOARDS) {
			gaFinished = true;
			return;
		}
		gaBoard += 1;
		gaPlaced = {};
		gaSelected = null;
		gaWrongSlot = null;
		gaWrongPiece = null;
		gaJustPlaced = null;
		gaFeedback = null;
		gaComplete = false;
		gaBusy = false;
		gaMisses = 0;
		gaFlight = null;
		gaDeal += 1;
	}
	function gaSelect(id: string): void {
		if (gaFinished || gaComplete || gaBusy || gaPlaced[id] || gaFlight) return;
		gaFeedback = null;
		gaJustPlaced = null;
		gaSelected = gaSelected === id ? null : id;
	}
	function gaFinishPlace(pieceId: string): void {
		gaFlight = null;
		const nextPlaced = { ...gaPlaced, [pieceId]: true };
		gaPlaced = nextPlaced;
		gaSelected = null;
		gaJustPlaced = pieceId;
		gaFeedback = 'correct';
		gaBusy = false;
		if (gaRound.pieces.every((entry) => nextPlaced[entry.id])) gaComplete = true;
	}
	function gaPlace(slot: string): void {
		if (gaFinished || gaComplete || gaBusy || !gaSelected || gaPlaced[slot] || gaFlight) return;
		const piece = gaSelected;
		if (piece !== slot) {
			gaBusy = true;
			gaFeedback = 'wrong';
			gaWrongSlot = slot;
			gaWrongPiece = piece;
			gaMisses += 1;
			clearGaTimers();
			scheduleGa(WRONG_MS, () => {
				gaFeedback = null;
				gaWrongSlot = null;
				gaWrongPiece = null;
				gaSelected = null;
				gaBusy = false;
			});
			return;
		}
		const stageEl = gaStage;
		const pieceEl = stageEl?.querySelector<HTMLElement>(`.ga-tray-piece[data-piece="${piece}"]`);
		const slotEl = stageEl?.querySelector<HTMLElement>(`.ga-slot.empty[data-slot="${slot}"]`);
		if (stageEl && pieceEl && slotEl && !prefersReduced()) {
			const sr = stageEl.getBoundingClientRect();
			const from = pieceEl.getBoundingClientRect();
			const toCell = slotEl.getBoundingClientRect();
			const toX = toCell.left - toCell.width * 0.225 - sr.left;
			const toY = toCell.top - toCell.height * 0.225 - sr.top;
			const toW = toCell.width * 1.45;
			clearGaTimers();
			gaBusy = true;
			gaFlight = {
				id: piece,
				slot,
				x: from.left - sr.left,
				y: from.top - sr.top,
				w: from.width,
				h: from.height,
				dx: toX - (from.left - sr.left),
				dy: toY - (from.top - sr.top),
				scale: toW / from.width,
				uid: `gaf-${gaDeal}-${piece}`
			};
			scheduleGa(FLY_MS, () => gaFinishPlace(piece));
			return;
		}
		gaFinishPlace(piece);
	}

	// ── B — Checkered kitchen drag (drag & snap, or tap piece then tap spot) ──
	interface KdDrag {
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
	let kdBoard = $state(0);
	let kdPlaced = $state<Record<string, boolean>>({});
	let kdSelected = $state<string | null>(null);
	let kdWrongSlot = $state<string | null>(null);
	let kdWrongPiece = $state<string | null>(null);
	let kdJustPlaced = $state<string | null>(null);
	let kdFeedback = $state<'correct' | 'wrong' | null>(null);
	let kdComplete = $state(false);
	let kdFinished = $state(false);
	let kdBusy = $state(false);
	let kdMisses = $state(0);
	let kdDeal = $state(0);
	let kdDrag = $state<KdDrag | null>(null);
	let kdNear = $state<string | null>(null);
	let kdStage = $state<HTMLDivElement | undefined>(undefined);
	const kdTimers = new Set<ReturnType<typeof setTimeout>>();

	const kdRound = $derived(ROUNDS[kdBoard] ?? ROUNDS[0]);
	const kdBoardDef = $derived(DEMO_BOARDS[kdBoard] ?? DEMO_BOARDS[0]);
	const kdTotal = $derived(kdRound.pieces.length);
	const kdCount = $derived(Object.keys(kdPlaced).length);
	const kdTray = $derived(kdRound.tray.filter((id) => !kdPlaced[id]));
	const kdLabel = $derived(
		kdComplete
			? 'Picture complete!'
			: kdDrag?.active
				? 'Drop it on its spot!'
				: kdSelected
					? 'Now tap its spot on the mat.'
					: 'Drag a piece onto the mat — or tap a piece, then its spot.'
	);
	const kdResultLabel = $derived(
		kdFinished
			? 'finished'
			: kdComplete
				? 'picture complete'
				: kdFeedback === 'wrong'
					? 'try again'
					: kdDrag?.active
						? kdNear
							? `dragging ${kdDrag.id} near ${kdNear}`
							: `dragging ${kdDrag.id}`
						: kdFeedback === 'correct' && kdJustPlaced
							? `placed ${kdJustPlaced}`
							: kdSelected
								? `holding piece ${kdSelected}`
								: 'drag or tap a tray piece'
	);
	const kdDragStateLabel = $derived(kdDrag?.active ? `${kdDrag.id} → ${kdNear ?? '—'}` : '—');

	function clearKdTimers(): void {
		for (const timer of kdTimers) clearTimeout(timer);
		kdTimers.clear();
	}
	function scheduleKd(delay: number, fn: () => void): void {
		const timer = setTimeout(() => {
			kdTimers.delete(timer);
			if (!alive) return;
			fn();
		}, delay);
		kdTimers.add(timer);
	}
	function kdStart(): void {
		clearKdTimers();
		kdBoard = 0;
		kdPlaced = {};
		kdSelected = null;
		kdWrongSlot = null;
		kdWrongPiece = null;
		kdJustPlaced = null;
		kdFeedback = null;
		kdComplete = false;
		kdFinished = false;
		kdBusy = false;
		kdMisses = 0;
		kdDrag = null;
		kdNear = null;
		kdDeal += 1;
	}
	function kdNext(): void {
		if (!kdComplete || kdBusy || kdFinished) return;
		clearKdTimers();
		if (kdBoard + 1 >= TOTAL_BOARDS) {
			kdFinished = true;
			return;
		}
		kdBoard += 1;
		kdPlaced = {};
		kdSelected = null;
		kdWrongSlot = null;
		kdWrongPiece = null;
		kdJustPlaced = null;
		kdFeedback = null;
		kdComplete = false;
		kdBusy = false;
		kdMisses = 0;
		kdDrag = null;
		kdNear = null;
		kdDeal += 1;
	}
	function kdSlotUnder(x: number, y: number): string | null {
		const stageEl = kdStage;
		if (!stageEl) return null;
		let best: { id: string; d: number } | null = null;
		for (const slot of stageEl.querySelectorAll<HTMLElement>('.kd-slot.empty')) {
			const r = slot.getBoundingClientRect();
			const dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
			const dy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
			const d = Math.hypot(dx, dy);
			const id = slot.dataset.slot;
			if (id && (!best || d < best.d)) best = { id, d };
		}
		return best && best.d <= NEAR_PX ? best.id : null;
	}
	function kdAttemptPlace(pieceId: string, slotId: string): void {
		if (kdFinished || kdComplete || kdBusy || kdPlaced[slotId]) return;
		if (pieceId === slotId) {
			const nextPlaced = { ...kdPlaced, [slotId]: true };
			kdPlaced = nextPlaced;
			kdSelected = null;
			kdJustPlaced = slotId;
			kdFeedback = 'correct';
			if (kdRound.pieces.every((entry) => nextPlaced[entry.id])) kdComplete = true;
			return;
		}
		kdBusy = true;
		kdFeedback = 'wrong';
		kdWrongSlot = slotId;
		kdWrongPiece = pieceId;
		kdMisses += 1;
		kdSelected = null;
		clearKdTimers();
		scheduleKd(WRONG_MS, () => {
			kdFeedback = null;
			kdWrongSlot = null;
			kdWrongPiece = null;
			kdBusy = false;
		});
	}
	function kdSlotTap(slot: string): void {
		if (kdFinished || kdComplete || kdBusy || kdDrag?.active || !kdSelected) return;
		kdAttemptPlace(kdSelected, slot);
	}
	function kdPieceDown(id: string, event: PointerEvent): void {
		if (kdFinished || kdComplete || kdBusy || kdPlaced[id] || kdDrag) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		const target = event.currentTarget;
		if (!(target instanceof HTMLElement)) return;
		event.preventDefault();
		if (kdFeedback) kdFeedback = null;
		kdJustPlaced = null;
		kdSelected = null;
		const rect = target.getBoundingClientRect();
		kdDrag = {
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
	function kdMove(event: PointerEvent): void {
		if (!kdDrag || event.pointerId !== kdDrag.pointerId) return;
		const dx = event.clientX - kdDrag.startX;
		const dy = event.clientY - kdDrag.startY;
		if (!kdDrag.active && Math.hypot(dx, dy) >= DRAG_THRESHOLD) {
			kdDrag = { ...kdDrag, active: true };
		}
		if (!kdDrag?.active) return;
		event.preventDefault();
		kdDrag = {
			...kdDrag,
			x: event.clientX - kdDrag.offsetX,
			y: event.clientY - kdDrag.offsetY
		};
		kdNear = kdSlotUnder(event.clientX, event.clientY);
	}
	function kdUp(event: PointerEvent): void {
		if (!kdDrag || event.pointerId !== kdDrag.pointerId) return;
		const wasDrag = kdDrag.active;
		const id = kdDrag.id;
		const x = event.clientX;
		const y = event.clientY;
		kdDrag = null;
		kdNear = null;
		if (!wasDrag) {
			if (kdFinished || kdComplete || kdBusy || kdPlaced[id]) return;
			kdFeedback = null;
			kdJustPlaced = null;
			kdSelected = kdSelected === id ? null : id;
			return;
		}
		kdSelected = null;
		const slot = kdSlotUnder(x, y);
		if (slot) kdAttemptPlace(id, slot);
	}
	function kdCancel(event: PointerEvent): void {
		if (!kdDrag || event.pointerId !== kdDrag.pointerId) return;
		kdDrag = null;
		kdNear = null;
	}

	// ── C — Sticker sheet (peel a die-cut sticker, tap its spot, flies & sticks) ─
	interface SsFlight {
		id: string;
		slot: string;
		x: number;
		y: number;
		w: number;
		h: number;
		dx: number;
		dy: number;
		scale: number;
		uid: string;
	}
	let ssBoard = $state(0);
	let ssPlaced = $state<Record<string, boolean>>({});
	let ssSelected = $state<string | null>(null);
	let ssWrongSlot = $state<string | null>(null);
	let ssWrongPiece = $state<string | null>(null);
	let ssJustPlaced = $state<string | null>(null);
	let ssFeedback = $state<'correct' | 'wrong' | null>(null);
	let ssComplete = $state(false);
	let ssFinished = $state(false);
	let ssBusy = $state(false);
	let ssMisses = $state(0);
	let ssDeal = $state(0);
	let ssStage = $state<HTMLDivElement | undefined>(undefined);
	let ssFlight = $state<SsFlight | null>(null);
	const ssTimers = new Set<ReturnType<typeof setTimeout>>();

	const ssRound = $derived(ROUNDS[ssBoard] ?? ROUNDS[0]);
	const ssBoardDef = $derived(DEMO_BOARDS[ssBoard] ?? DEMO_BOARDS[0]);
	const ssTotal = $derived(ssRound.pieces.length);
	const ssCount = $derived(Object.keys(ssPlaced).length);
	const ssLabel = $derived(
		ssComplete
			? 'Picture complete!'
			: ssFlight
				? 'Flying into place…'
				: ssSelected
					? 'Now tap its spot on the mat.'
					: 'Tap a sticker to peel it, then tap its spot on the mat.'
	);
	const ssResultLabel = $derived(
		ssFinished
			? 'finished'
			: ssComplete
				? 'picture complete'
				: ssFeedback === 'wrong'
					? 'try again'
					: ssFlight
						? `flying ${ssFlight.id} → ${ssFlight.slot}`
						: ssFeedback === 'correct' && ssJustPlaced
							? `placed ${ssJustPlaced}`
							: ssSelected
								? `holding piece ${ssSelected}`
								: 'tap a sticker'
	);
	const ssSheetCols = $derived(ssTotal <= 4 ? 4 : 3);

	function clearSsTimers(): void {
		for (const timer of ssTimers) clearTimeout(timer);
		ssTimers.clear();
	}
	function scheduleSs(delay: number, fn: () => void): void {
		const timer = setTimeout(() => {
			ssTimers.delete(timer);
			if (!alive) return;
			fn();
		}, delay);
		ssTimers.add(timer);
	}
	function ssStart(): void {
		clearSsTimers();
		ssBoard = 0;
		ssPlaced = {};
		ssSelected = null;
		ssWrongSlot = null;
		ssWrongPiece = null;
		ssJustPlaced = null;
		ssFeedback = null;
		ssComplete = false;
		ssFinished = false;
		ssBusy = false;
		ssMisses = 0;
		ssFlight = null;
		ssDeal += 1;
	}
	function ssNext(): void {
		if (!ssComplete || ssBusy || ssFinished) return;
		clearSsTimers();
		if (ssBoard + 1 >= TOTAL_BOARDS) {
			ssFinished = true;
			return;
		}
		ssBoard += 1;
		ssPlaced = {};
		ssSelected = null;
		ssWrongSlot = null;
		ssWrongPiece = null;
		ssJustPlaced = null;
		ssFeedback = null;
		ssComplete = false;
		ssBusy = false;
		ssMisses = 0;
		ssFlight = null;
		ssDeal += 1;
	}
	function ssSelect(id: string): void {
		if (ssFinished || ssComplete || ssBusy || ssPlaced[id] || ssFlight) return;
		ssFeedback = null;
		ssJustPlaced = null;
		ssSelected = ssSelected === id ? null : id;
	}
	function ssFinishPlace(pieceId: string): void {
		ssFlight = null;
		const nextPlaced = { ...ssPlaced, [pieceId]: true };
		ssPlaced = nextPlaced;
		ssSelected = null;
		ssJustPlaced = pieceId;
		ssFeedback = 'correct';
		ssBusy = false;
		if (ssRound.pieces.every((entry) => nextPlaced[entry.id])) ssComplete = true;
	}
	function ssPlace(slot: string): void {
		if (ssFinished || ssComplete || ssBusy || !ssSelected || ssPlaced[slot] || ssFlight) return;
		const piece = ssSelected;
		if (piece !== slot) {
			ssBusy = true;
			ssFeedback = 'wrong';
			ssWrongSlot = slot;
			ssWrongPiece = piece;
			ssMisses += 1;
			clearSsTimers();
			scheduleSs(WRONG_MS, () => {
				ssFeedback = null;
				ssWrongSlot = null;
				ssWrongPiece = null;
				ssSelected = null;
				ssBusy = false;
			});
			return;
		}
		const stageEl = ssStage;
		const pieceEl = stageEl?.querySelector<HTMLElement>(`.ss-sticker[data-piece="${piece}"]`);
		const slotEl = stageEl?.querySelector<HTMLElement>(`.ss-slot.empty[data-slot="${slot}"]`);
		if (stageEl && pieceEl && slotEl && !prefersReduced()) {
			const sr = stageEl.getBoundingClientRect();
			const from = pieceEl.getBoundingClientRect();
			const toCell = slotEl.getBoundingClientRect();
			const toX = toCell.left - toCell.width * 0.225 - sr.left;
			const toY = toCell.top - toCell.height * 0.225 - sr.top;
			const toW = toCell.width * 1.45;
			clearSsTimers();
			ssBusy = true;
			ssFlight = {
				id: piece,
				slot,
				x: from.left - sr.left,
				y: from.top - sr.top,
				w: from.width,
				h: from.height,
				dx: toX - (from.left - sr.left),
				dy: toY - (from.top - sr.top),
				scale: toW / from.width,
				uid: `ssf-${ssDeal}-${piece}`
			};
			scheduleSs(FLY_MS, () => ssFinishPlace(piece));
			return;
		}
		ssFinishPlace(piece);
	}

	function resetCurrent(): void {
		if (iteration === 'A') gaStart();
		else if (iteration === 'B') kdStart();
		else ssStart();
	}

	onDestroy(() => {
		alive = false;
		clearGaTimers();
		clearKdTimers();
		clearSsTimers();
	});
</script>

<svelte:window onpointermove={kdMove} onpointerup={kdUp} onpointercancel={kdCancel} />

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

{#snippet pieceArt(piece: JigsawPiece, round: JigsawRound, uid: string, sticker = false)}
	<svg class="piece-svg" class:sticker-svg={sticker} viewBox={PIECE_VIEW} aria-hidden="true">
		<defs>
			<clipPath id={clipFor(uid, round, piece.id)}>
				<path d={svgPath(piece)} />
			</clipPath>
		</defs>
		{#if sticker}
			<path
				d={svgPath(piece)}
				fill="#fffdf7"
				stroke="#fffdf7"
				stroke-width="9"
				stroke-linejoin="round"
			/>
		{/if}
		<g clip-path={`url(#${clipFor(uid, round, piece.id)})`}>
			<g transform={`translate(${-piece.col * JIGSAW_CELL}, ${-piece.row * JIGSAW_CELL})`}>
				<JigsawSceneArt
					scene={round.scene}
					width={round.cols * JIGSAW_CELL}
					height={round.rows * JIGSAW_CELL}
				/>
			</g>
		</g>
		{#if !sticker}
			<path
				d={svgPath(piece)}
				fill="none"
				stroke="#5a3d1a"
				stroke-width="2"
				stroke-linejoin="round"
			/>
		{/if}
	</svg>
{/snippet}

{#snippet silhouetteSvg(piece: JigsawPiece)}
	<svg class="silhouette-svg" viewBox={PIECE_VIEW} aria-hidden="true">
		<path
			d={svgPath(piece)}
			fill="rgba(150, 175, 165, 0.16)"
			stroke="rgba(110, 140, 130, 0.45)"
			stroke-width="1.6"
			stroke-dasharray="4 3"
			stroke-linejoin="round"
		/>
	</svg>
{/snippet}

<svelte:head>
	<title>Lumi — Jigsaw puzzle redesign round 2 (Cozy tabletop iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.jigsaw_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 2 · not shipped</span>
	<h1>Cozy tabletop — 3 iterations</h1>
	<p>
		Learning goal: <strong>Put the round puzzle pieces in the right places.</strong> You picked
		<strong>A — Cozy tabletop</strong>
		from round 1 and the loop continues with three fresh interaction + sticker/UI iterations on the same
		three demo pictures (2×2 <strong>Sunny meadow</strong>, 2×3 <strong>Little sailboat</strong>,
		3×3 <strong>Garden bloom</strong>), using the realistic 3D film jigsaw scene stickers:
		<strong>A Golden afternoon</strong>
		(golden-hour playroom table with a box-lid reference, mug and plant; tap a piece then its spot and
		the piece flies in a measured arc into the mat), <strong>B Checkered kitchen drag</strong>
		(gingham tablecloth and woven tray; drag a piece straight onto the mat with a glowing nearest slot,
		or tap a piece then its spot), and <strong>C Sticker sheet</strong>
		(craft cutting mat with washi tape and white die-cut jigsaw stickers on a glossy sticker sheet; peel
		one up, tap its spot and it flies over, leaving a die-cut hole). Play all three pictures in each,
		then choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Cozy tabletop iterations">
	{#each PROTOTYPE_ITERATIONS as item (item.key)}
		<button
			class="proto-tab"
			class:active={iteration === item.key}
			type="button"
			role="tab"
			aria-selected={iteration === item.key}
			onclick={() => (iteration = item.key)}
		>
			<span class="proto-tab-key">{item.key}</span>
			<span class="proto-tab-copy">
				<strong>{item.label}</strong>
				<small>{item.tagline}</small>
			</span>
		</button>
	{/each}
</div>

<div class="proto-work" role="tabpanel" aria-label={active.label}>
	<div class="card proto-play-card">
		{#if iteration === 'A'}
			{#if gaFinished}
				<div class="proto-done">
					<Confetti />
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Golden afternoon complete!</h2>
					<p>All 3 pictures are finished on the golden tabletop.</p>
					<button class="btn" type="button" onclick={gaStart}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Picture {gaBoard + 1} of {TOTAL_BOARDS} · {gaBoardDef.name}</p>
				<h2 class="proto-title">{m.jigsaw_prompt()}</h2>
				<p class="proto-sub">
					Tap a tray piece, then tap its spot on the mat — watch it lift off and fly in a little arc
					into place. A wrong spot shakes coral with Try again!.
				</p>

				<div class="ga-stage" bind:this={gaStage}>
					<span class="ga-sunbeam" aria-hidden="true"></span>
					<span class="ga-glow" aria-hidden="true"></span>
					<span class="ga-mug" aria-hidden="true">
						<i class="handle"></i>
						<i class="steam s1"></i>
						<i class="steam s2"></i>
					</span>
					<span class="ga-plant" aria-hidden="true">
						<i class="pot"></i>
						<i class="leaf l1"></i>
						<i class="leaf l2"></i>
						<i class="leaf l3"></i>
					</span>
					<div class="ga-lid" aria-hidden="true">
						<span class="ga-lid-frame">
							<JigsawSceneArt
								scene={gaRound.scene}
								width={gaRound.cols * JIGSAW_CELL}
								height={gaRound.rows * JIGSAW_CELL}
							/>
						</span>
						<span class="ga-lid-label">Box lid</span>
					</div>

					<div class="ga-mat">
						<p class="ga-caption">
							<strong>{gaBoardDef.name}</strong>
							· {gaTotal} pieces
						</p>
						<div
							class="ga-board-wrap"
							style={`--cols: ${gaRound.cols}; --rows: ${gaRound.rows}; --cell-max: ${cellMax(gaRound)};`}
						>
							<div class="ga-grid" class:complete={gaComplete}>
								<div class="ga-ghost" aria-hidden="true">
									<JigsawSceneArt
										scene={gaRound.scene}
										width={gaRound.cols * JIGSAW_CELL}
										height={gaRound.rows * JIGSAW_CELL}
									/>
								</div>
								{#each gaRound.pieces as piece (`${gaDeal}-${piece.id}`)}
									{#if gaPlaced[piece.id]}
										<div
											class="ga-slot placed"
											class:just={gaJustPlaced === piece.id}
											data-slot={piece.id}
										>
											<span class="piece-box">
												{@render pieceArt(piece, gaRound, `gap-${gaDeal}-${piece.id}`)}
											</span>
											{#if gaJustPlaced === piece.id}{@render miniSparks()}{/if}
										</div>
									{:else}
										<button
											class="ga-slot empty"
											class:targetable={!!gaSelected && !gaBusy && !gaComplete}
											class:landing={gaFlight?.id === piece.id}
											class:shake={gaFeedback === 'wrong' && gaWrongSlot === piece.id}
											type="button"
											data-slot={piece.id}
											aria-label={`Empty puzzle spot ${piece.id}`}
											disabled={!gaSelected || gaBusy || gaComplete}
											onclick={() => gaPlace(piece.id)}
										>
											<span class="slot-mark" aria-hidden="true">?</span>
										</button>
									{/if}
								{/each}
							</div>
						</div>
						<span class="stage-label ga-label">{gaLabel}</span>
					</div>

					<div
						class="ga-tray"
						style={`--tcell: ${gaTotal >= 9 ? '2.55rem' : '3rem'};`}
						role="group"
						aria-label="Puzzle pieces"
					>
						{#each gaTray as id, trayIndex (`${gaDeal}-${trayIndex}-${id}`)}
							{#if pieceOf(gaRound, id)}
								<button
									class="ga-tray-piece"
									class:selected={gaSelected === id}
									class:flying={gaFlight?.id === id}
									class:wrong={gaFeedback === 'wrong' && gaWrongPiece === id}
									type="button"
									data-piece={id}
									aria-label={`Puzzle piece ${id}`}
									disabled={gaComplete || gaBusy}
									onclick={() => gaSelect(id)}
								>
									<span class="piece-frame">
										{@render pieceArt(pieceOf(gaRound, id)!, gaRound, `gat-${gaDeal}-${id}`)}
									</span>
								</button>
							{/if}
						{/each}
						{#if gaTray.length === 0}
							<span class="ga-tray-empty">All pieces placed!</span>
						{/if}
					</div>

					{#if gaFlight}
						<span
							class="ga-flight"
							style={`left:${gaFlight.x}px; top:${gaFlight.y}px; width:${gaFlight.w}px; height:${gaFlight.h}px; --dx:${gaFlight.dx}px; --dy:${gaFlight.dy}px; --sc:${gaFlight.scale};`}
							aria-hidden="true"
						>
							<span class="ga-flight-inner">
								{@render pieceArt(pieceOf(gaRound, gaFlight.id)!, gaRound, gaFlight.uid)}
							</span>
						</span>
					{/if}
				</div>

				<p
					class="feedback"
					class:good={gaFeedback === 'correct'}
					class:retry={gaFeedback === 'wrong'}
					aria-live="polite"
				>
					{gaFeedback === 'correct' ? m.correctTap() : gaFeedback === 'wrong' ? m.tryAgain() : ''}
				</p>
				{#if gaComplete && !gaBusy}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={gaNext}>
							{gaBoard + 1 >= TOTAL_BOARDS ? 'Finish puzzles' : 'Next puzzle'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if iteration === 'B'}
			{#if kdFinished}
				<div class="proto-done">
					<Confetti />
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Checkered kitchen complete!</h2>
					<p>All 3 pictures are finished on the gingham table.</p>
					<button class="btn" type="button" onclick={kdStart}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Picture {kdBoard + 1} of {TOTAL_BOARDS} · {kdBoardDef.name}</p>
				<h2 class="proto-title">{m.jigsaw_prompt()}</h2>
				<p class="proto-sub">
					Drag a piece from the woven tray onto the mat — the nearest empty spot glows honey as you
					get close. Or tap a piece, then tap its spot.
				</p>

				<div class="kd-stage" bind:this={kdStage}>
					<span class="kd-cloth" aria-hidden="true"></span>
					<span class="kd-daisy" aria-hidden="true">
						<i class="jar"></i>
						<i class="stem s1"></i><i class="stem s2"></i><i class="stem s3"></i>
						<i class="bloom b1"></i><i class="bloom b2"></i><i class="bloom b3"></i>
					</span>
					<span class="kd-cookie" aria-hidden="true"></span>

					<div class="kd-mat">
						<p class="kd-caption">
							<strong>{kdBoardDef.name}</strong>
							· {kdTotal} pieces
						</p>
						<div
							class="kd-board-wrap"
							style={`--cols: ${kdRound.cols}; --rows: ${kdRound.rows}; --cell-max: ${cellMax(kdRound)};`}
						>
							<div class="kd-grid" class:complete={kdComplete} class:drop-ready={!!kdDrag?.active}>
								<div class="kd-ghost" aria-hidden="true">
									<JigsawSceneArt
										scene={kdRound.scene}
										width={kdRound.cols * JIGSAW_CELL}
										height={kdRound.rows * JIGSAW_CELL}
									/>
								</div>
								{#each kdRound.pieces as piece (`${kdDeal}-${piece.id}`)}
									{#if kdPlaced[piece.id]}
										<div
											class="kd-slot placed"
											class:just={kdJustPlaced === piece.id}
											data-slot={piece.id}
										>
											<span class="piece-box">
												{@render pieceArt(piece, kdRound, `kdp-${kdDeal}-${piece.id}`)}
											</span>
											{#if kdJustPlaced === piece.id}{@render miniSparks()}{/if}
										</div>
									{:else}
										<button
											class="kd-slot empty"
											class:targetable={!!kdSelected && !kdBusy && !kdComplete}
											class:near={kdDrag?.active && kdNear === piece.id}
											class:shake={kdFeedback === 'wrong' && kdWrongSlot === piece.id}
											type="button"
											data-slot={piece.id}
											aria-label={`Empty puzzle spot ${piece.id}`}
											disabled={!kdSelected || kdBusy || kdComplete || !!kdDrag?.active}
											onclick={() => kdSlotTap(piece.id)}
										>
											<span class="slot-mark" aria-hidden="true">?</span>
										</button>
									{/if}
								{/each}
							</div>
						</div>
						<span class="stage-label kd-label">{kdLabel}</span>
					</div>

					<div
						class="kd-tray"
						style={`--tcell: ${kdTotal >= 9 ? '2.55rem' : '3rem'};`}
						role="group"
						aria-label="Puzzle pieces"
					>
						{#each kdTray as id, trayIndex (`${kdDeal}-${trayIndex}-${id}`)}
							{#if pieceOf(kdRound, id)}
								<button
									class="kd-tray-piece"
									class:selected={kdSelected === id}
									class:dragging={kdDrag?.active && kdDrag.id === id}
									class:wrong={kdFeedback === 'wrong' && kdWrongPiece === id}
									type="button"
									data-piece={id}
									aria-label={`Puzzle piece ${id}`}
									disabled={kdComplete || kdBusy}
									onpointerdown={(event) => kdPieceDown(id, event)}
								>
									<span class="piece-frame">
										{@render pieceArt(pieceOf(kdRound, id)!, kdRound, `kdt-${kdDeal}-${id}`)}
									</span>
								</button>
							{/if}
						{/each}
						{#if kdTray.length === 0}
							<span class="kd-tray-empty">All pieces placed!</span>
						{/if}
					</div>

					{#if kdDrag?.active && pieceOf(kdRound, kdDrag.id)}
						<div
							class="kd-drag-ghost"
							style={`left:${kdDrag.x}px; top:${kdDrag.y}px; width:${kdDrag.width}px; height:${kdDrag.height}px;`}
							aria-hidden="true"
						>
							{@render pieceArt(
								pieceOf(kdRound, kdDrag.id)!,
								kdRound,
								`kdf-${kdDeal}-${kdDrag.id}`
							)}
						</div>
					{/if}
				</div>

				<p
					class="feedback"
					class:good={kdFeedback === 'correct'}
					class:retry={kdFeedback === 'wrong'}
					aria-live="polite"
				>
					{kdFeedback === 'correct' ? m.correctTap() : kdFeedback === 'wrong' ? m.tryAgain() : ''}
				</p>
				{#if kdComplete && !kdBusy}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={kdNext}>
							{kdBoard + 1 >= TOTAL_BOARDS ? 'Finish puzzles' : 'Next puzzle'}
						</button>
					</div>
				{/if}
			{/if}
		{:else}
			{#if ssFinished}
				<div class="proto-done">
					<Confetti />
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Sticker sheet complete!</h2>
					<p>All 3 pictures are finished with stickers.</p>
					<button class="btn" type="button" onclick={ssStart}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Picture {ssBoard + 1} of {TOTAL_BOARDS} · {ssBoardDef.name}</p>
				<h2 class="proto-title">{m.jigsaw_prompt()}</h2>
				<p class="proto-sub">
					Peel a die-cut sticker off the sticker sheet, then tap its spot on the mat — it flies over
					and sticks down, leaving its hole behind.
				</p>

				<div class="ss-stage" bind:this={ssStage}>
					<span class="ss-tape t1" aria-hidden="true"></span>
					<span class="ss-tape t2" aria-hidden="true"></span>
					<span class="ss-crayons" aria-hidden="true"><i></i><i></i><i></i></span>

					<div class="ss-mat">
						<p class="ss-caption">
							<strong>{ssBoardDef.name}</strong>
							· {ssTotal} pieces
						</p>
						<div
							class="ss-board-wrap"
							style={`--cols: ${ssRound.cols}; --rows: ${ssRound.rows}; --cell-max: ${cellMax(ssRound)};`}
						>
							<div class="ss-grid" class:complete={ssComplete}>
								<div class="ss-ghost" aria-hidden="true">
									<JigsawSceneArt
										scene={ssRound.scene}
										width={ssRound.cols * JIGSAW_CELL}
										height={ssRound.rows * JIGSAW_CELL}
									/>
								</div>
								{#each ssRound.pieces as piece (`${ssDeal}-${piece.id}`)}
									{#if ssPlaced[piece.id]}
										<div
											class="ss-slot placed"
											class:just={ssJustPlaced === piece.id}
											data-slot={piece.id}
										>
											<span class="piece-box">
												{@render pieceArt(piece, ssRound, `ssp-${ssDeal}-${piece.id}`, true)}
											</span>
											{#if ssJustPlaced === piece.id}{@render miniSparks()}{/if}
										</div>
									{:else}
										<button
											class="ss-slot empty"
											class:targetable={!!ssSelected && !ssBusy && !ssComplete}
											class:landing={ssFlight?.id === piece.id}
											class:shake={ssFeedback === 'wrong' && ssWrongSlot === piece.id}
											type="button"
											data-slot={piece.id}
											aria-label={`Empty puzzle spot ${piece.id}`}
											disabled={!ssSelected || ssBusy || ssComplete}
											onclick={() => ssPlace(piece.id)}
										>
											<span class="slot-mark" aria-hidden="true">?</span>
										</button>
									{/if}
								{/each}
							</div>
						</div>
						<span class="stage-label ss-label">{ssLabel}</span>
					</div>

					<div class="ss-sheet-wrap">
						<div
							class="ss-sheet"
							style={`--sheet-cols: ${ssSheetCols}; --tcell: ${ssTotal >= 9 ? '2.55rem' : '2.9rem'};`}
							role="group"
							aria-label="Sticker sheet"
						>
							<span class="ss-sheet-label">Sticker sheet</span>
							{#each ssRound.tray as id, trayIndex (`${ssDeal}-${trayIndex}-${id}`)}
								{#if pieceOf(ssRound, id)}
									{#if ssPlaced[id]}
										<span class="ss-hole" data-hole={id} aria-hidden="true">
											{@render silhouetteSvg(pieceOf(ssRound, id)!)}
										</span>
									{:else}
										<button
											class="ss-sticker"
											class:selected={ssSelected === id}
											class:flying={ssFlight?.id === id}
											class:wrong={ssFeedback === 'wrong' && ssWrongPiece === id}
											type="button"
											data-piece={id}
											aria-label={`Puzzle sticker ${id}`}
											disabled={ssComplete || ssBusy}
											onclick={() => ssSelect(id)}
										>
											<span class="ss-silhouette" aria-hidden="true">
												{@render silhouetteSvg(pieceOf(ssRound, id)!)}
											</span>
											<span class="ss-peel">
												<span class="piece-frame">
													{@render pieceArt(
														pieceOf(ssRound, id)!,
														ssRound,
														`sst-${ssDeal}-${id}`,
														true
													)}
												</span>
											</span>
										</button>
									{/if}
								{/if}
							{/each}
						</div>
					</div>

					{#if ssFlight}
						<span
							class="ss-flight"
							style={`left:${ssFlight.x}px; top:${ssFlight.y}px; width:${ssFlight.w}px; height:${ssFlight.h}px; --dx:${ssFlight.dx}px; --dy:${ssFlight.dy}px; --sc:${ssFlight.scale};`}
							aria-hidden="true"
						>
							<span class="ss-flight-inner">
								{@render pieceArt(pieceOf(ssRound, ssFlight.id)!, ssRound, ssFlight.uid, true)}
							</span>
						</span>
					{/if}
				</div>

				<p
					class="feedback"
					class:good={ssFeedback === 'correct'}
					class:retry={ssFeedback === 'wrong'}
					aria-live="polite"
				>
					{ssFeedback === 'correct' ? m.correctTap() : ssFeedback === 'wrong' ? m.tryAgain() : ''}
				</p>
				{#if ssComplete && !ssBusy}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={ssNext}>
							{ssBoard + 1 >= TOTAL_BOARDS ? 'Finish puzzles' : 'Next puzzle'}
						</button>
					</div>
				{/if}
			{/if}
		{/if}
	</div>

	<aside class="card proto-state-card" aria-label="Current state">
		<div class="proto-state-head">
			<h2>Current state</h2>
			<span class="proto-state-mechanic">{active.key} · {active.label}</span>
		</div>

		{#if iteration === 'A'}
			<dl class="proto-state">
				<div>
					<dt>Board</dt>
					<dd>
						{gaFinished
							? 'done'
							: `${gaBoard + 1} of ${TOTAL_BOARDS} · ${gaBoardDef.name} · ${gaTotal} pieces`}
					</dd>
				</div>
				<div>
					<dt>Placed</dt>
					<dd>{gaCount} of {gaTotal}</dd>
				</div>
				<div>
					<dt>Selected</dt>
					<dd>{gaFlight ? `flying ${gaFlight.id}` : (gaSelected ?? '—')}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{gaMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>{gaResultLabel}</dd>
				</div>
			</dl>
		{:else if iteration === 'B'}
			<dl class="proto-state">
				<div>
					<dt>Board</dt>
					<dd>
						{kdFinished
							? 'done'
							: `${kdBoard + 1} of ${TOTAL_BOARDS} · ${kdBoardDef.name} · ${kdTotal} pieces`}
					</dd>
				</div>
				<div>
					<dt>Placed</dt>
					<dd>{kdCount} of {kdTotal}</dd>
				</div>
				<div>
					<dt>Selected</dt>
					<dd>{kdSelected ?? '—'}</dd>
				</div>
				<div>
					<dt>Dragging</dt>
					<dd>{kdDragStateLabel}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{kdMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>{kdResultLabel}</dd>
				</div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div>
					<dt>Board</dt>
					<dd>
						{ssFinished
							? 'done'
							: `${ssBoard + 1} of ${TOTAL_BOARDS} · ${ssBoardDef.name} · ${ssTotal} pieces`}
					</dd>
				</div>
				<div>
					<dt>Placed</dt>
					<dd>{ssCount} of {ssTotal}</dd>
				</div>
				<div>
					<dt>Selected</dt>
					<dd>{ssFlight ? `flying ${ssFlight.id}` : (ssSelected ?? '—')}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{ssMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>{ssResultLabel}</dd>
				</div>
			</dl>
		{/if}

		<button class="btn secondary proto-reset" type="button" onclick={resetCurrent}>
			Reset this iteration
		</button>
	</aside>
</div>

<div class="proto-try">
	<strong>What to try:</strong>
	{active.tryThis}
</div>

<style>
	.proto-banner {
		margin: 0.5rem 0 1rem;
		padding: 1.2rem 1.25rem 1rem;
		border-radius: var(--radius);
		border: 2px dashed var(--line);
		background: rgba(255, 253, 247, 0.84);
	}
	.proto-badge {
		display: inline-block;
		padding: 0.28rem 0.62rem;
		border-radius: 999px;
		background: #1f1b18;
		color: #fffdf7;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.proto-banner h1 {
		margin: 0.45rem 0 0.25rem;
		font-size: 1.85rem;
		line-height: 1.15;
	}
	.proto-banner p {
		margin: 0;
		max-width: 56rem;
		color: var(--ink-soft);
		font-size: 0.98rem;
	}
	.proto-tabs {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.6rem;
		margin-bottom: 1rem;
	}
	.proto-tab {
		display: flex;
		align-items: flex-start;
		gap: 0.55rem;
		padding: 0.7rem 0.8rem;
		border: 2px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		color: var(--ink);
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.proto-tab:hover {
		border-color: var(--sky);
	}
	.proto-tab.active {
		border-color: var(--honey);
		background: var(--honey);
		color: #3d281f;
		box-shadow: 0 4px 0 rgba(122, 84, 52, 0.18);
	}
	.proto-tab-key {
		display: inline-grid;
		place-items: center;
		flex: 0 0 auto;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 999px;
		background: #1f1b18;
		color: #fffdf7;
		font-size: 0.82rem;
		font-weight: 800;
	}
	.proto-tab-copy {
		display: flex;
		flex-direction: column;
		gap: 0.12rem;
		min-width: 0;
	}
	.proto-tab-copy strong {
		font-size: 1rem;
		line-height: 1.2;
	}
	.proto-tab-copy small {
		font-size: 0.76rem;
		line-height: 1.3;
		color: var(--ink-soft);
	}
	.proto-tab.active .proto-tab-copy small {
		color: #5b4033;
	}
	.proto-work {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 19.5rem;
		gap: 1rem;
		align-items: start;
	}
	.proto-play-card {
		position: relative;
		min-height: 32rem;
	}
	.proto-kicker {
		margin: 0;
		font-size: 0.78rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	.proto-title {
		margin: 0.15rem 0 0.3rem;
		font-size: 1.75rem;
		line-height: 1.15;
	}
	.proto-sub {
		margin: 0 0 0.8rem;
		color: var(--ink-soft);
		font-size: 0.95rem;
	}
	.feedback {
		margin: 0.65rem 0 0;
		min-height: 2rem;
		text-align: center;
		font-size: 1.15rem;
		font-weight: 800;
		line-height: 1.35;
		color: var(--ink-soft);
	}
	.feedback.good {
		color: #2f6b33;
	}
	.feedback.retry {
		color: #a0483e;
	}
	.proto-actions {
		margin-top: 0.7rem;
		display: flex;
		justify-content: center;
	}
	.proto-done {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 0.4rem;
		padding: 2rem 0.5rem;
		position: relative;
	}
	.proto-done-mark {
		display: inline-grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		border-radius: 999px;
		background: var(--leaf);
		color: white;
		font-size: 1.5rem;
		font-weight: 800;
	}
	.proto-done h2 {
		margin: 0.3rem 0 0;
	}
	.proto-done p {
		margin: 0 0 0.4rem;
		max-width: 26rem;
		color: var(--ink-soft);
	}
	.proto-state-card {
		padding: 1.1rem 1.15rem;
	}
	.proto-state-head {
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
		margin-bottom: 0.5rem;
	}
	.proto-state-head h2 {
		margin: 0;
		font-size: 1rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--ink-soft);
	}
	.proto-state-mechanic {
		font-size: 0.86rem;
		font-weight: 800;
	}
	.proto-state {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}
	.proto-state > div {
		display: grid;
		grid-template-columns: 6.2rem minmax(0, 1fr);
		gap: 0.5rem;
		padding: 0.3rem 0;
		border-bottom: 1px solid var(--line);
	}
	.proto-state dt {
		font-size: 0.74rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.03em;
		color: var(--ink-soft);
		padding-top: 0.12rem;
	}
	.proto-state dd {
		margin: 0;
		font-size: 0.84rem;
		line-height: 1.35;
		overflow-wrap: anywhere;
	}
	.proto-reset {
		margin-top: 0.8rem;
		width: 100%;
		font-size: 0.85rem;
		padding: 0.55rem 0.7rem;
	}
	.proto-try {
		margin-top: 1rem;
		padding: 0.85rem 1rem;
		border-radius: 1rem;
		border: 1px dashed var(--line);
		background: rgba(255, 253, 247, 0.7);
		font-size: 0.9rem;
		line-height: 1.45;
		color: var(--ink-soft);
	}
	.proto-try strong {
		color: var(--ink);
	}

	/* ── Shared jigsaw piece + silhouettes + sparks ───────────────────────── */
	.piece-svg {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
		pointer-events: none;
		filter: drop-shadow(0 3px 4px rgba(48, 36, 24, 0.24));
	}
	.piece-svg.sticker-svg {
		filter: drop-shadow(0 3px 5px rgba(48, 36, 24, 0.28));
	}
	.piece-box {
		position: absolute;
		left: -22.5%;
		top: -22.5%;
		width: 145%;
		height: 145%;
		display: block;
		pointer-events: none;
		transition: transform 0.15s ease;
	}
	.piece-frame {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
	.silhouette-svg {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
		pointer-events: none;
	}
	.stage-label {
		display: block;
		text-align: center;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		margin-top: 0.5rem;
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
	.slot-mark {
		font-weight: 800;
		font-size: 1.1rem;
		color: rgba(138, 115, 86, 0.55);
	}

	/* ── A — Golden afternoon ─────────────────────────────────────────────── */
	.ga-stage {
		position: relative;
		overflow: hidden;
		padding: 0.95rem 0.75rem 1rem;
		border-radius: 1.5rem;
		border: 3px solid #d6ae76;
		background:
			repeating-linear-gradient(92deg, rgba(120, 76, 32, 0.12) 0 2px, transparent 2px 4.8rem),
			linear-gradient(180deg, #f3d6a4 0%, #e5bf88 48%, #d3a66e 100%);
		box-shadow:
			0 6px 0 rgba(96, 62, 30, 0.18),
			0 12px 20px rgba(96, 62, 30, 0.16);
		--tcell: 3rem;
	}
	.ga-sunbeam {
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
	.ga-glow {
		position: absolute;
		top: -4rem;
		right: -3rem;
		width: 13rem;
		height: 13rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 241, 196, 0.85), transparent 68%);
		pointer-events: none;
	}
	.ga-mug {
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
	.ga-mug .handle {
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
	.ga-mug .steam {
		position: absolute;
		top: -0.85rem;
		width: 0.24rem;
		height: 0.7rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.85);
		filter: blur(1px);
		animation: ga-steam 2.6s ease-in-out infinite;
	}
	.ga-mug .steam.s1 {
		left: 0.45rem;
	}
	.ga-mug .steam.s2 {
		left: 0.95rem;
		animation-delay: 1.2s;
		height: 0.55rem;
	}
	.ga-plant {
		position: absolute;
		left: 0.65rem;
		bottom: 0.12rem;
		width: 2rem;
		height: 2.3rem;
		z-index: 0;
		pointer-events: none;
	}
	.ga-plant .pot {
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
	.ga-plant .leaf {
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
	.ga-plant .leaf.l1 {
		transform: translateX(-95%) rotate(-28deg);
	}
	.ga-plant .leaf.l2 {
		transform: translateX(-50%) rotate(2deg);
		height: 1.55rem;
	}
	.ga-plant .leaf.l3 {
		transform: translateX(-5%) rotate(30deg);
	}
	.ga-lid {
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
	.ga-lid-frame {
		display: block;
		border-radius: 0.25rem;
		overflow: hidden;
		border: 2px solid #fff8ea;
		background: #fff8ea;
	}
	.ga-lid-frame :global(svg) {
		width: 100%;
		height: auto;
		display: block;
	}
	.ga-lid-label {
		display: block;
		margin-top: 0.16rem;
		font-size: 0.54rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #7c5a38;
	}
	.ga-mat {
		position: relative;
		z-index: 1;
		width: min(100%, 20.5rem);
		margin: 0 auto;
		padding: 0.65rem 0.8rem 0.55rem;
		border-radius: 1.1rem;
		border: 2px dashed #d8c39c;
		background: linear-gradient(180deg, rgba(255, 252, 244, 0.96), rgba(250, 241, 224, 0.96));
		box-shadow: 0 4px 0 rgba(96, 62, 30, 0.14);
	}
	.ga-caption {
		margin: 0 0 0.2rem;
		text-align: center;
		font-size: 0.74rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #8a7356;
	}
	.ga-board-wrap {
		width: min(100%, calc(var(--cols) * var(--cell-max) + 2.2rem));
		margin: 0 auto;
		padding: 1.05rem 1.1rem;
	}
	.ga-grid {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--cols), 1fr);
		grid-template-rows: repeat(var(--rows), 1fr);
		aspect-ratio: var(--cols) / var(--rows);
	}
	.ga-grid.complete {
		animation: piece-cheer 0.7s ease;
	}
	.ga-grid.complete::after {
		content: '';
		position: absolute;
		inset: -0.5rem;
		border-radius: 0.9rem;
		border: 3px solid rgba(93, 168, 95, 0.65);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.14);
		pointer-events: none;
		z-index: 7;
	}
	.ga-ghost {
		position: absolute;
		inset: 0;
		opacity: 0.18;
		pointer-events: none;
		border-radius: 0.5rem;
		overflow: hidden;
	}
	.ga-ghost :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.ga-slot {
		position: relative;
		display: grid;
		place-items: center;
		min-width: 0;
		min-height: 0;
		padding: 0;
		border-radius: 0.4rem;
	}
	.ga-slot.empty {
		border: 2px dashed rgba(138, 115, 86, 0.36);
		background: rgba(255, 253, 247, 0.55);
		cursor: pointer;
		z-index: 1;
		transition:
			border-color 0.2s ease,
			background 0.2s ease;
	}
	.ga-slot.empty:disabled {
		cursor: default;
	}
	.ga-slot.empty.targetable {
		border-color: rgba(245, 166, 35, 0.6);
		background: rgba(255, 243, 214, 0.55);
	}
	.ga-slot.empty.landing {
		border-color: rgba(90, 169, 230, 0.75);
		background: rgba(90, 169, 230, 0.1);
		animation: pat-breathe 0.8s ease-in-out infinite;
	}
	.ga-slot.empty.shake {
		border-color: var(--coral);
		background: #fde8e5;
		animation: proto-shake 0.45s ease;
	}
	.ga-slot.placed {
		z-index: 2;
		pointer-events: none;
	}
	.ga-slot.placed.just .piece-box {
		animation: piece-pop 0.5s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.ga-slot.placed.just::after {
		content: '';
		position: absolute;
		inset: -3px;
		border-radius: 0.5rem;
		border: 3px solid rgba(93, 168, 95, 0.7);
		pointer-events: none;
		z-index: 5;
	}
	.ga-label {
		color: #8a7356;
	}
	.ga-tray {
		position: relative;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.05rem 0.1rem;
		width: min(100%, 20.5rem);
		min-height: 4.1rem;
		margin: 0.6rem auto 0;
		padding: 0.45rem 0.4rem 0.35rem;
		border-radius: 1rem;
		border: 2px solid #b98a54;
		background:
			repeating-linear-gradient(90deg, rgba(96, 62, 30, 0.09) 0 2px, transparent 2px 2.3rem),
			linear-gradient(180deg, #d7a76c, #b98550);
		box-shadow:
			inset 0 2px 0 rgba(255, 240, 210, 0.4),
			0 4px 0 rgba(96, 62, 30, 0.18);
	}
	.ga-tray-piece {
		position: relative;
		width: calc(var(--tcell) * 1.45);
		height: calc(var(--tcell) * 1.45);
		padding: 0;
		border: 0;
		background: transparent;
		cursor: pointer;
		display: grid;
		place-items: center;
		transition:
			transform 0.15s ease,
			opacity 0.15s ease;
	}
	.ga-tray-piece:hover:not(:disabled) {
		transform: translateY(-3px);
	}
	.ga-tray-piece:disabled {
		cursor: default;
	}
	.ga-tray-piece.selected {
		transform: translateY(-5px) scale(1.06);
		z-index: 3;
	}
	.ga-tray-piece.selected::before {
		content: '';
		position: absolute;
		inset: 12%;
		border-radius: 0.75rem;
		border: 3px solid var(--honey);
		box-shadow: 0 0 0 4px rgba(245, 166, 35, 0.3);
		pointer-events: none;
		z-index: 2;
	}
	.ga-tray-piece.flying {
		opacity: 0;
		pointer-events: none;
	}
	.ga-tray-piece.wrong {
		animation: proto-shake 0.45s ease;
	}
	.ga-tray-piece.wrong::before {
		content: '';
		position: absolute;
		inset: 12%;
		border-radius: 0.75rem;
		border: 3px solid var(--coral);
		background: rgba(253, 232, 229, 0.35);
		pointer-events: none;
		z-index: 2;
	}
	.ga-tray-empty {
		display: inline-block;
		padding: 0.5rem 0.6rem;
		font-size: 0.78rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #fff3dc;
		text-shadow: 0 1px 0 rgba(96, 62, 30, 0.4);
	}
	.ga-flight {
		position: absolute;
		z-index: 9;
		pointer-events: none;
		transform-origin: top left;
		animation: ga-fly 0.56s cubic-bezier(0.25, 0.7, 0.4, 1) forwards;
	}
	.ga-flight-inner {
		display: block;
		width: 100%;
		height: 100%;
		animation: ga-fly-bounce 0.56s ease-in-out;
	}
	.ga-flight-inner .piece-svg {
		filter: drop-shadow(0 10px 10px rgba(48, 36, 24, 0.32));
	}

	/* ── B — Checkered kitchen drag ───────────────────────────────────────── */
	.kd-stage {
		position: relative;
		overflow: hidden;
		padding: 0.95rem 0.75rem 1rem;
		border-radius: 1.5rem;
		border: 3px solid #e9b4ad;
		background:
			repeating-linear-gradient(90deg, rgba(228, 87, 79, 0.22) 0 1.3rem, transparent 1.3rem 2.6rem),
			repeating-linear-gradient(0deg, rgba(228, 87, 79, 0.22) 0 1.3rem, transparent 1.3rem 2.6rem),
			linear-gradient(180deg, #fffaf0 0%, #fff1dc 100%);
		box-shadow:
			0 6px 0 rgba(160, 90, 70, 0.16),
			0 12px 20px rgba(160, 90, 70, 0.14);
		--tcell: 3rem;
		user-select: none;
		-webkit-user-select: none;
	}
	.kd-cloth {
		position: absolute;
		inset: 0;
		background: linear-gradient(
			115deg,
			rgba(255, 255, 255, 0.5) 0%,
			transparent 36%,
			transparent 64%,
			rgba(255, 255, 255, 0.28) 100%
		);
		pointer-events: none;
	}
	.kd-daisy {
		position: absolute;
		top: 0.5rem;
		right: 0.75rem;
		width: 2.3rem;
		height: 2.4rem;
		pointer-events: none;
		z-index: 0;
	}
	.kd-daisy .jar {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.15rem;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 0.2rem 0.2rem 0.45rem 0.45rem;
		border: 2px solid #8fb6cf;
		background: linear-gradient(180deg, rgba(224, 243, 255, 0.85), rgba(184, 220, 243, 0.9));
	}
	.kd-daisy .stem {
		position: absolute;
		bottom: 0.95rem;
		width: 2px;
		height: 0.95rem;
		background: #5da85f;
		transform-origin: bottom center;
	}
	.kd-daisy .stem.s1 {
		left: 0.8rem;
		transform: rotate(-12deg);
	}
	.kd-daisy .stem.s2 {
		left: 1.15rem;
	}
	.kd-daisy .stem.s3 {
		left: 1.5rem;
		transform: rotate(12deg);
	}
	.kd-daisy .bloom {
		position: absolute;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd34d 0 32%, #fffdf7 35% 68%, transparent 70%);
		box-shadow: 0 0 0 1px rgba(190, 160, 110, 0.25);
	}
	.kd-daisy .bloom.b1 {
		top: 0.1rem;
		left: 0.42rem;
	}
	.kd-daisy .bloom.b2 {
		top: -0.1rem;
		left: 0.82rem;
		scale: 1.15;
	}
	.kd-daisy .bloom.b3 {
		top: 0.1rem;
		left: 1.22rem;
	}
	.kd-cookie {
		position: absolute;
		left: 0.75rem;
		bottom: 0.25rem;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		border: 2px solid #c59a5f;
		background:
			radial-gradient(circle at 34% 34%, #6b4426 0 0.11rem, transparent 0.13rem),
			radial-gradient(circle at 66% 42%, #6b4426 0 0.1rem, transparent 0.12rem),
			radial-gradient(circle at 44% 68%, #6b4426 0 0.1rem, transparent 0.12rem),
			radial-gradient(circle at 40% 36%, #f3d39e, #d9ad6c 68%, #c79655);
		box-shadow: 0 3px 0 rgba(96, 62, 30, 0.16);
		pointer-events: none;
		z-index: 0;
	}
	.kd-mat {
		position: relative;
		z-index: 1;
		width: min(100%, 20.5rem);
		margin: 0 auto;
		padding: 0.65rem 0.8rem 0.55rem;
		border-radius: 1.1rem;
		border: 2px solid #e6c7a0;
		background: linear-gradient(180deg, #fffdf7, #faf1e0);
		box-shadow: 0 4px 0 rgba(120, 80, 50, 0.14);
	}
	.kd-caption {
		margin: 0 0 0.2rem;
		text-align: center;
		font-size: 0.74rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #8a6f55;
	}
	.kd-board-wrap {
		width: min(100%, calc(var(--cols) * var(--cell-max) + 2.2rem));
		margin: 0 auto;
		padding: 1.05rem 1.1rem;
	}
	.kd-grid {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--cols), 1fr);
		grid-template-rows: repeat(var(--rows), 1fr);
		aspect-ratio: var(--cols) / var(--rows);
	}
	.kd-grid.complete {
		animation: piece-cheer 0.7s ease;
	}
	.kd-grid.complete::after {
		content: '';
		position: absolute;
		inset: -0.5rem;
		border-radius: 0.9rem;
		border: 3px solid rgba(93, 168, 95, 0.65);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.14);
		pointer-events: none;
		z-index: 7;
	}
	.kd-ghost {
		position: absolute;
		inset: 0;
		opacity: 0.16;
		pointer-events: none;
		border-radius: 0.5rem;
		overflow: hidden;
	}
	.kd-ghost :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.kd-slot {
		position: relative;
		display: grid;
		place-items: center;
		min-width: 0;
		min-height: 0;
		padding: 0;
		border-radius: 0.4rem;
	}
	.kd-slot.empty {
		border: 2px dashed rgba(138, 115, 86, 0.36);
		background: rgba(255, 253, 247, 0.55);
		cursor: pointer;
		z-index: 1;
		transition:
			border-color 0.16s ease,
			background 0.16s ease,
			transform 0.16s ease,
			box-shadow 0.16s ease;
	}
	.kd-slot.empty:disabled {
		cursor: default;
	}
	.kd-slot.empty.targetable {
		border-color: rgba(90, 169, 230, 0.6);
		background: rgba(90, 169, 230, 0.08);
	}
	.kd-grid.drop-ready .kd-slot.empty {
		border-color: rgba(90, 169, 230, 0.55);
		background: rgba(90, 169, 230, 0.06);
		animation: pat-breathe 1.1s ease-in-out infinite;
	}
	.kd-slot.empty.near {
		border-color: var(--honey);
		background: #fff8e3;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.4),
			0 0 1.2rem rgba(255, 206, 92, 0.7);
		transform: scale(1.05);
		z-index: 4;
		animation: none;
	}
	.kd-slot.empty.shake {
		border-color: var(--coral);
		background: #fde8e5;
		animation: proto-shake 0.45s ease;
	}
	.kd-slot.placed {
		z-index: 2;
		pointer-events: none;
	}
	.kd-slot.placed.just .piece-box {
		animation: piece-pop 0.5s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.kd-slot.placed.just::after {
		content: '';
		position: absolute;
		inset: -3px;
		border-radius: 0.5rem;
		border: 3px solid rgba(93, 168, 95, 0.7);
		pointer-events: none;
		z-index: 5;
	}
	.kd-label {
		color: #8a6f55;
	}
	.kd-tray {
		position: relative;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.05rem 0.1rem;
		width: min(100%, 20.5rem);
		min-height: 4.1rem;
		margin: 0.6rem auto 0;
		padding: 0.45rem 0.4rem 0.35rem;
		border-radius: 1.15rem;
		border: 2px solid #a9743f;
		background:
			repeating-linear-gradient(45deg, rgba(120, 80, 40, 0.22) 0 2.5px, transparent 2.5px 7px),
			repeating-linear-gradient(-45deg, rgba(120, 80, 40, 0.22) 0 2.5px, transparent 2.5px 7px),
			linear-gradient(180deg, #eac48f, #cb985d);
		box-shadow:
			inset 0 2px 0 rgba(255, 242, 210, 0.45),
			0 4px 0 rgba(96, 62, 30, 0.2);
	}
	.kd-tray-piece {
		position: relative;
		width: calc(var(--tcell) * 1.45);
		height: calc(var(--tcell) * 1.45);
		padding: 0;
		border: 0;
		background: transparent;
		cursor: grab;
		touch-action: none;
		display: grid;
		place-items: center;
		transition:
			transform 0.15s ease,
			opacity 0.15s ease;
	}
	.kd-tray-piece:hover:not(:disabled) {
		transform: translateY(-3px);
	}
	.kd-tray-piece:active:not(.dragging) {
		cursor: grabbing;
	}
	.kd-tray-piece:disabled {
		cursor: default;
	}
	.kd-tray-piece.selected {
		transform: translateY(-5px) scale(1.06);
		z-index: 3;
	}
	.kd-tray-piece.selected::before {
		content: '';
		position: absolute;
		inset: 12%;
		border-radius: 0.75rem;
		border: 3px solid var(--sky);
		box-shadow: 0 0 0 4px rgba(90, 169, 230, 0.28);
		pointer-events: none;
		z-index: 2;
	}
	.kd-tray-piece.dragging {
		opacity: 0.18;
	}
	.kd-tray-piece.wrong {
		animation: proto-shake 0.45s ease;
	}
	.kd-tray-piece.wrong::before {
		content: '';
		position: absolute;
		inset: 12%;
		border-radius: 0.75rem;
		border: 3px solid var(--coral);
		background: rgba(253, 232, 229, 0.35);
		pointer-events: none;
		z-index: 2;
	}
	.kd-tray-empty {
		display: inline-block;
		padding: 0.5rem 0.6rem;
		font-size: 0.78rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #fff3dc;
		text-shadow: 0 1px 0 rgba(96, 62, 30, 0.4);
	}
	.kd-drag-ghost {
		position: fixed;
		z-index: 60;
		pointer-events: none;
		animation: kd-lift 0.9s ease-in-out infinite;
	}
	.kd-drag-ghost .piece-svg {
		filter: drop-shadow(0 12px 14px rgba(48, 36, 24, 0.32));
	}

	/* ── C — Sticker sheet ────────────────────────────────────────────────── */
	.ss-stage {
		position: relative;
		overflow: hidden;
		padding: 0.95rem 0.75rem 1rem;
		border-radius: 1.5rem;
		border: 3px solid #a7d2c2;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.5) 0 1px, transparent 1px 1.5rem),
			repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.5) 0 1px, transparent 1px 1.5rem),
			linear-gradient(180deg, #d9f0e7 0%, #c3e4d8 100%);
		box-shadow:
			0 6px 0 rgba(56, 96, 80, 0.14),
			0 12px 20px rgba(56, 96, 80, 0.12);
		--tcell: 2.9rem;
	}
	.ss-tape {
		position: absolute;
		z-index: 3;
		width: 3.2rem;
		height: 0.85rem;
		opacity: 0.78;
		pointer-events: none;
		box-shadow: 0 1px 2px rgba(60, 70, 60, 0.18);
	}
	.ss-tape.t1 {
		top: 0.5rem;
		left: 1.1rem;
		transform: rotate(-14deg);
		background: repeating-linear-gradient(
			90deg,
			rgba(245, 166, 35, 0.85) 0 0.4rem,
			rgba(255, 214, 110, 0.85) 0.4rem 0.8rem
		);
	}
	.ss-tape.t2 {
		top: 0.45rem;
		right: 1.1rem;
		transform: rotate(12deg);
		background: repeating-linear-gradient(
			90deg,
			rgba(228, 87, 79, 0.72) 0 0.4rem,
			rgba(244, 163, 192, 0.78) 0.4rem 0.8rem
		);
	}
	.ss-crayons {
		position: absolute;
		right: 0.6rem;
		bottom: 0.35rem;
		display: flex;
		gap: 0.12rem;
		align-items: flex-end;
		z-index: 0;
		pointer-events: none;
	}
	.ss-crayons i {
		width: 0.42rem;
		height: 1.3rem;
		border-radius: 0.12rem 0.12rem 0.06rem 0.06rem;
		border: 1.5px solid rgba(80, 60, 40, 0.35);
		background: linear-gradient(180deg, #e4574f 0 22%, #f4a3a3 22% 100%);
		transform: rotate(14deg);
	}
	.ss-crayons i:nth-child(2) {
		height: 1.1rem;
		transform: rotate(4deg);
		background: linear-gradient(180deg, #f2c230 0 22%, #ffe08a 22% 100%);
	}
	.ss-crayons i:nth-child(3) {
		height: 1.2rem;
		transform: rotate(-8deg);
		background: linear-gradient(180deg, #5aa9e6 0 22%, #a9d4f2 22% 100%);
	}
	.ss-mat {
		position: relative;
		z-index: 1;
		width: min(100%, 20.5rem);
		margin: 0 auto;
		padding: 0.65rem 0.8rem 0.55rem;
		border-radius: 1.1rem;
		border: 2px dashed #b7d8cc;
		background: linear-gradient(180deg, rgba(255, 253, 247, 0.96), rgba(248, 246, 236, 0.96));
		box-shadow: 0 4px 0 rgba(56, 96, 80, 0.12);
	}
	.ss-caption {
		margin: 0 0 0.2rem;
		text-align: center;
		font-size: 0.74rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #648075;
	}
	.ss-board-wrap {
		width: min(100%, calc(var(--cols) * var(--cell-max) + 2.2rem));
		margin: 0 auto;
		padding: 1.05rem 1.1rem;
	}
	.ss-grid {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--cols), 1fr);
		grid-template-rows: repeat(var(--rows), 1fr);
		aspect-ratio: var(--cols) / var(--rows);
	}
	.ss-grid.complete {
		animation: piece-cheer 0.7s ease;
	}
	.ss-grid.complete::after {
		content: '';
		position: absolute;
		inset: -0.5rem;
		border-radius: 0.9rem;
		border: 3px solid rgba(93, 168, 95, 0.68);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.14);
		pointer-events: none;
		z-index: 7;
	}
	.ss-ghost {
		position: absolute;
		inset: 0;
		opacity: 0.17;
		pointer-events: none;
		border-radius: 0.5rem;
		overflow: hidden;
	}
	.ss-ghost :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.ss-slot {
		position: relative;
		display: grid;
		place-items: center;
		min-width: 0;
		min-height: 0;
		padding: 0;
		border-radius: 0.4rem;
	}
	.ss-slot.empty {
		border: 2px dashed rgba(120, 150, 140, 0.45);
		background: rgba(255, 255, 255, 0.6);
		cursor: pointer;
		z-index: 1;
		transition:
			border-color 0.2s ease,
			background 0.2s ease;
	}
	.ss-slot.empty:disabled {
		cursor: default;
	}
	.ss-slot.empty.targetable {
		border-color: rgba(245, 166, 35, 0.65);
		background: rgba(255, 244, 218, 0.6);
	}
	.ss-slot.empty.landing {
		border-color: rgba(90, 169, 230, 0.75);
		background: rgba(90, 169, 230, 0.1);
		animation: pat-breathe 0.8s ease-in-out infinite;
	}
	.ss-slot.empty.shake {
		border-color: var(--coral);
		background: #fde8e5;
		animation: proto-shake 0.45s ease;
	}
	.ss-slot.placed {
		z-index: 2;
		pointer-events: none;
	}
	.ss-slot.placed.just .piece-box {
		animation: piece-pop 0.5s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.ss-slot.placed.just::after {
		content: '';
		position: absolute;
		inset: -3px;
		border-radius: 0.5rem;
		border: 3px solid rgba(93, 168, 95, 0.7);
		pointer-events: none;
		z-index: 5;
	}
	.ss-label {
		color: #648075;
	}
	.ss-sheet-wrap {
		position: relative;
		z-index: 1;
		width: min(100%, 20.5rem);
		margin: 0.6rem auto 0;
	}
	.ss-sheet {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--sheet-cols), calc(var(--tcell) * 1.45));
		justify-content: center;
		align-items: center;
		gap: 0.05rem;
		padding: 1.25rem 0.5rem 0.45rem;
		border-radius: 0.95rem;
		border: 2px solid #d5e4de;
		background:
			linear-gradient(
				115deg,
				rgba(255, 255, 255, 0.9) 0%,
				rgba(255, 255, 255, 0) 30%,
				rgba(255, 255, 255, 0) 70%,
				rgba(220, 240, 232, 0.55) 100%
			),
			linear-gradient(180deg, #ffffff, #f2f9f5);
		box-shadow:
			0 4px 0 rgba(56, 96, 80, 0.16),
			0 8px 14px rgba(56, 96, 80, 0.1);
	}
	.ss-sheet-label {
		position: absolute;
		top: 0.34rem;
		left: 0.75rem;
		font-size: 0.62rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #7d9a8f;
	}
	.ss-sticker {
		position: relative;
		width: calc(var(--tcell) * 1.45);
		height: calc(var(--tcell) * 1.45);
		padding: 0;
		border: 0;
		background: transparent;
		cursor: pointer;
		display: grid;
		place-items: center;
	}
	.ss-sticker:disabled {
		cursor: default;
	}
	.ss-silhouette {
		position: absolute;
		inset: 0;
		display: block;
		pointer-events: none;
	}
	.ss-peel {
		position: relative;
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
		transition:
			transform 0.16s ease,
			opacity 0.16s ease,
			filter 0.16s ease;
	}
	.ss-sticker:hover:not(:disabled) .ss-peel {
		transform: translateY(-3px) rotate(-2deg);
	}
	.ss-sticker.selected .ss-peel {
		transform: translateY(-0.5rem) rotate(-5deg) scale(1.07);
	}
	.ss-sticker.selected::before {
		content: '';
		position: absolute;
		inset: 6%;
		border-radius: 0.8rem;
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.8),
			0 0 0.9rem rgba(255, 206, 92, 0.6);
		pointer-events: none;
		z-index: 2;
	}
	.ss-sticker.flying .ss-peel {
		opacity: 0;
	}
	.ss-sticker.wrong {
		animation: proto-shake 0.45s ease;
	}
	.ss-sticker.wrong::before {
		content: '';
		position: absolute;
		inset: 8%;
		border-radius: 0.8rem;
		border: 3px solid var(--coral);
		background: rgba(253, 232, 229, 0.35);
		pointer-events: none;
		z-index: 2;
	}
	.ss-hole {
		position: relative;
		display: block;
		width: calc(var(--tcell) * 1.45);
		height: calc(var(--tcell) * 1.45);
		pointer-events: none;
	}
	.ss-flight {
		position: absolute;
		z-index: 9;
		pointer-events: none;
		transform-origin: top left;
		animation: ga-fly 0.56s cubic-bezier(0.25, 0.7, 0.4, 1) forwards;
	}
	.ss-flight-inner {
		display: block;
		width: 100%;
		height: 100%;
		animation: ga-fly-bounce 0.56s ease-in-out;
	}
	.ss-flight-inner .piece-svg {
		filter: drop-shadow(0 10px 10px rgba(48, 36, 24, 0.32));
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
	@keyframes piece-pop {
		0% {
			scale: 0.62;
			opacity: 0.4;
		}
		60% {
			opacity: 1;
		}
		100% {
			scale: 1;
			opacity: 1;
		}
	}
	@keyframes piece-cheer {
		0%,
		100% {
			scale: 1;
		}
		45% {
			scale: 1.025;
		}
	}
	@keyframes pat-breathe {
		0%,
		100% {
			box-shadow: 0 0 0 0 rgba(90, 169, 230, 0.28);
		}
		50% {
			box-shadow: 0 0 0 4px rgba(90, 169, 230, 0.16);
		}
	}
	@keyframes ga-fly {
		0% {
			transform: translate(0, 0) scale(1);
		}
		100% {
			transform: translate(var(--dx), var(--dy)) scale(var(--sc));
		}
	}
	@keyframes ga-fly-bounce {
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
	@keyframes ga-steam {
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
	@keyframes kd-lift {
		0%,
		100% {
			translate: 0 0;
		}
		50% {
			translate: 0 -0.22rem;
		}
	}

	@media (max-width: 760px) {
		.proto-tabs {
			grid-template-columns: 1fr;
		}
		.proto-work {
			grid-template-columns: 1fr;
		}
		.ga-stage {
			padding: 0.75rem 0.5rem 0.85rem;
			border-radius: 1.25rem;
			--tcell: 2.65rem;
		}
		.ga-mat,
		.ga-tray {
			width: 100%;
		}
		.ga-board-wrap {
			padding: 0.9rem;
		}
		.ga-lid,
		.ga-mug {
			display: none;
		}
		.kd-stage {
			padding: 0.75rem 0.5rem 0.85rem;
			border-radius: 1.25rem;
			--tcell: 2.65rem;
		}
		.kd-mat,
		.kd-tray {
			width: 100%;
		}
		.kd-board-wrap {
			padding: 0.9rem;
		}
		.kd-daisy {
			display: none;
		}
		.ss-stage {
			padding: 0.85rem 0.5rem 0.85rem;
			border-radius: 1.25rem;
		}
		.ss-mat,
		.ss-sheet-wrap {
			width: 100%;
		}
		.ss-board-wrap {
			padding: 0.9rem;
		}
		.ss-tape.t1 {
			left: 0.5rem;
		}
		.ss-tape.t2 {
			right: 0.5rem;
		}
		.ss-crayons {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ga-grid.complete,
		.ga-slot.empty.targetable,
		.ga-slot.empty.landing,
		.ga-slot.empty.shake,
		.ga-slot.placed.just .piece-box,
		.ga-tray-piece.wrong,
		.ga-mug .steam,
		.ga-flight,
		.ga-flight-inner,
		.kd-grid.complete,
		.kd-grid.drop-ready .kd-slot.empty,
		.kd-slot.empty.shake,
		.kd-slot.placed.just .piece-box,
		.kd-tray-piece.wrong,
		.kd-drag-ghost,
		.ss-grid.complete,
		.ss-slot.empty.targetable,
		.ss-slot.empty.landing,
		.ss-slot.empty.shake,
		.ss-slot.placed.just .piece-box,
		.ss-sticker.wrong,
		.ss-flight,
		.ss-flight-inner,
		.spark {
			animation: none;
		}
		.spark,
		.mini-sparks {
			display: none;
		}
		.ga-flight,
		.ss-flight {
			display: none;
		}
		.piece-box,
		.ga-tray-piece,
		.ga-slot.empty,
		.kd-slot.empty,
		.kd-tray-piece,
		.ss-peel,
		.ss-slot.empty {
			transition: none;
		}
	}
</style>
