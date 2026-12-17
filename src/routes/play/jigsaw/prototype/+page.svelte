<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Jigsaw puzzle redesign, round 1 (3 mechanics).
	 * Three genuinely different mechanics over the same three demo pictures;
	 * switchable by tabs (`?variant=A|B|C`). Pure helpers live in
	 * `#lib/jigsaw-prototype.js`. Never merged.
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
		scrambleSlots,
		spotlightChoices,
		type PrototypeIterationKey
	} from '#lib/jigsaw-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import JigsawSceneArt from '#lib/components/JigsawSceneArt.svelte';

	const TOTAL_BOARDS = DEMO_BOARDS.length;
	const WRONG_MS = 900;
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
		return `jigp-${uid}-${round.scene}-${round.rows}x${round.cols}-${pieceId}`;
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

	// ── A — Cozy tabletop (tap piece, then tap its empty spot) ───────────────
	let twBoard = $state(0);
	let twPlaced = $state<Record<string, boolean>>({});
	let twSelected = $state<string | null>(null);
	let twWrongSlot = $state<string | null>(null);
	let twWrongPiece = $state<string | null>(null);
	let twJustPlaced = $state<string | null>(null);
	let twFeedback = $state<'correct' | 'wrong' | null>(null);
	let twComplete = $state(false);
	let twFinished = $state(false);
	let twBusy = $state(false);
	let twMisses = $state(0);
	let twDeal = $state(0);
	let twWrongTimer: ReturnType<typeof setTimeout> | null = null;

	const twRound = $derived(ROUNDS[twBoard] ?? ROUNDS[0]);
	const twBoardDef = $derived(DEMO_BOARDS[twBoard] ?? DEMO_BOARDS[0]);
	const twTotal = $derived(twRound.pieces.length);
	const twCount = $derived(Object.keys(twPlaced).length);
	const twTray = $derived(twRound.tray.filter((id) => !twPlaced[id]));
	const twLabel = $derived(
		twComplete
			? 'Picture complete!'
			: twSelected
				? 'Now tap its spot on the mat.'
				: 'Tap a piece, then its spot on the mat.'
	);
	const twResultLabel = $derived(
		twFinished
			? 'finished'
			: twComplete
				? 'picture complete'
				: twFeedback === 'wrong'
					? 'try again'
					: twSelected
						? `holding piece ${twSelected}`
						: 'tap a tray piece'
	);

	function clearTwTimer(): void {
		if (twWrongTimer) {
			clearTimeout(twWrongTimer);
			twWrongTimer = null;
		}
	}
	function twStart(): void {
		clearTwTimer();
		twBoard = 0;
		twPlaced = {};
		twSelected = null;
		twWrongSlot = null;
		twWrongPiece = null;
		twJustPlaced = null;
		twFeedback = null;
		twComplete = false;
		twFinished = false;
		twBusy = false;
		twMisses = 0;
		twDeal += 1;
	}
	function twNext(): void {
		if (!twComplete || twBusy || twFinished) return;
		clearTwTimer();
		if (twBoard + 1 >= TOTAL_BOARDS) {
			twFinished = true;
			return;
		}
		twBoard += 1;
		twPlaced = {};
		twSelected = null;
		twWrongSlot = null;
		twWrongPiece = null;
		twJustPlaced = null;
		twFeedback = null;
		twComplete = false;
		twBusy = false;
		twMisses = 0;
		twDeal += 1;
	}
	function twSelect(id: string): void {
		if (twFinished || twComplete || twBusy || twPlaced[id]) return;
		twFeedback = null;
		twJustPlaced = null;
		twSelected = twSelected === id ? null : id;
	}
	function twPlace(slot: string): void {
		if (twFinished || twComplete || twBusy || !twSelected || twPlaced[slot]) return;
		const piece = twSelected;
		if (piece === slot) {
			const nextPlaced = { ...twPlaced, [slot]: true };
			twPlaced = nextPlaced;
			twSelected = null;
			twJustPlaced = slot;
			twFeedback = 'correct';
			if (twRound.pieces.every((entry) => nextPlaced[entry.id])) twComplete = true;
			return;
		}
		twBusy = true;
		twFeedback = 'wrong';
		twWrongSlot = slot;
		twWrongPiece = piece;
		twMisses += 1;
		clearTwTimer();
		twWrongTimer = setTimeout(() => {
			twWrongTimer = null;
			if (!alive) return;
			twFeedback = null;
			twWrongSlot = null;
			twWrongPiece = null;
			twSelected = null;
			twBusy = false;
		}, WRONG_MS);
	}

	// ── B — Spotlight pick (one glowing spot + 2–3 candidates) ───────────────
	let spBoard = $state(0);
	let spPlaced = $state<Record<string, boolean>>({});
	let spFeedback = $state<'correct' | 'wrong' | null>(null);
	let spWrongPiece = $state<string | null>(null);
	let spJustPlaced = $state<string | null>(null);
	let spComplete = $state(false);
	let spFinished = $state(false);
	let spBusy = $state(false);
	let spMisses = $state(0);
	let spDeal = $state(0);
	let spWrongTimer: ReturnType<typeof setTimeout> | null = null;

	const spRound = $derived(ROUNDS[spBoard] ?? ROUNDS[0]);
	const spBoardDef = $derived(DEMO_BOARDS[spBoard] ?? DEMO_BOARDS[0]);
	const spTotal = $derived(spRound.pieces.length);
	const spCount = $derived(Object.keys(spPlaced).length);
	const spTarget = $derived(spRound.pieces.find((piece) => !spPlaced[piece.id]) ?? null);
	const spChoices = $derived(
		spotlightChoices(spRound, spPlaced, spTarget?.id ?? null, spBoardDef.choices, spBoard + 1)
	);
	const spHint = $derived(spMisses >= 2 && !spComplete);
	const spLabel = $derived(spComplete ? 'Picture complete!' : 'Which piece fits the glowing spot?');
	const spResultLabel = $derived(
		spFinished
			? 'finished'
			: spComplete
				? 'picture complete'
				: spFeedback === 'wrong'
					? 'try again'
					: spFeedback === 'correct' && spTarget
						? `placed ${spJustPlaced} — next spot ${spTarget.id}`
						: 'tap the piece that fits'
	);

	function clearSpTimer(): void {
		if (spWrongTimer) {
			clearTimeout(spWrongTimer);
			spWrongTimer = null;
		}
	}
	function spStart(): void {
		clearSpTimer();
		spBoard = 0;
		spPlaced = {};
		spFeedback = null;
		spWrongPiece = null;
		spJustPlaced = null;
		spComplete = false;
		spFinished = false;
		spBusy = false;
		spMisses = 0;
		spDeal += 1;
	}
	function spNext(): void {
		if (!spComplete || spBusy || spFinished) return;
		clearSpTimer();
		if (spBoard + 1 >= TOTAL_BOARDS) {
			spFinished = true;
			return;
		}
		spBoard += 1;
		spPlaced = {};
		spFeedback = null;
		spWrongPiece = null;
		spJustPlaced = null;
		spComplete = false;
		spBusy = false;
		spMisses = 0;
		spDeal += 1;
	}
	function spPick(id: string): void {
		if (spFinished || spComplete || spBusy || !spTarget || !spChoices.includes(id)) return;
		spJustPlaced = null;
		if (id === spTarget.id) {
			const nextPlaced = { ...spPlaced, [id]: true };
			spPlaced = nextPlaced;
			spJustPlaced = id;
			spFeedback = 'correct';
			spWrongPiece = null;
			spMisses = 0;
			if (spRound.pieces.every((entry) => nextPlaced[entry.id])) spComplete = true;
			return;
		}
		spBusy = true;
		spFeedback = 'wrong';
		spWrongPiece = id;
		spMisses += 1;
		clearSpTimer();
		spWrongTimer = setTimeout(() => {
			spWrongTimer = null;
			if (!alive) return;
			spFeedback = null;
			spWrongPiece = null;
			spBusy = false;
		}, WRONG_MS);
	}

	// ── C — Mixed-up picture (tap a mixed-up piece, then its home spot) ──────
	function mxScramble(board: number): Record<string, string> {
		return scrambleSlots(ROUNDS[board], DEMO_BOARDS[board].mixed, board + 1);
	}

	let mxBoard = $state(0);
	let mxSlots = $state<Record<string, string>>(mxScramble(0));
	let mxSelected = $state<string | null>(null);
	let mxWrongSlot = $state<string | null>(null);
	let mxJust = $state<string[]>([]);
	let mxFeedback = $state<'correct' | 'wrong' | null>(null);
	let mxComplete = $state(false);
	let mxFinished = $state(false);
	let mxBusy = $state(false);
	let mxMisses = $state(0);
	let mxDeal = $state(0);
	let mxWrongTimer: ReturnType<typeof setTimeout> | null = null;

	const mxRound = $derived(ROUNDS[mxBoard] ?? ROUNDS[0]);
	const mxBoardDef = $derived(DEMO_BOARDS[mxBoard] ?? DEMO_BOARDS[0]);
	const mxTotal = $derived(mxRound.pieces.length);
	const mxHomeCount = $derived(
		mxRound.pieces.filter((piece) => mxSlots[piece.id] === piece.id).length
	);
	const mxLabel = $derived(
		mxComplete
			? 'Picture complete!'
			: mxSelected
				? 'Now tap where this piece belongs.'
				: 'Tap a mixed-up piece, then its home spot.'
	);
	const mxResultLabel = $derived(
		mxFinished
			? 'finished'
			: mxComplete
				? 'picture complete'
				: mxFeedback === 'wrong'
					? 'try again'
					: mxFeedback === 'correct'
						? `fixed ${mxJust.join(' & ')}`
						: mxSelected
							? `holding piece ${mxSelected}`
							: 'tap a mixed-up piece'
	);

	function clearMxTimer(): void {
		if (mxWrongTimer) {
			clearTimeout(mxWrongTimer);
			mxWrongTimer = null;
		}
	}
	function mxStart(): void {
		clearMxTimer();
		mxBoard = 0;
		mxSlots = mxScramble(0);
		mxSelected = null;
		mxWrongSlot = null;
		mxJust = [];
		mxFeedback = null;
		mxComplete = false;
		mxFinished = false;
		mxBusy = false;
		mxMisses = 0;
		mxDeal += 1;
	}
	function mxNext(): void {
		if (!mxComplete || mxBusy || mxFinished) return;
		clearMxTimer();
		if (mxBoard + 1 >= TOTAL_BOARDS) {
			mxFinished = true;
			return;
		}
		mxBoard += 1;
		mxSlots = mxScramble(mxBoard);
		mxSelected = null;
		mxWrongSlot = null;
		mxJust = [];
		mxFeedback = null;
		mxComplete = false;
		mxBusy = false;
		mxMisses = 0;
		mxDeal += 1;
	}
	function mxSlotClick(slot: string): void {
		if (mxFinished || mxComplete || mxBusy) return;
		const occupant = mxSlots[slot];
		if (!occupant) return;
		const isHome = occupant === slot;
		if (mxSelected === null) {
			if (isHome) return;
			mxFeedback = null;
			mxJust = [];
			mxSelected = occupant;
			return;
		}
		const from = Object.keys(mxSlots).find((key) => mxSlots[key] === mxSelected) ?? null;
		if (!from) {
			mxSelected = null;
			return;
		}
		if (slot === from) {
			mxSelected = null;
			return;
		}
		if (slot === mxSelected) {
			const nextSlots = { ...mxSlots, [slot]: mxSelected, [from]: occupant };
			mxSlots = nextSlots;
			const newly = [slot];
			if (occupant === from) newly.push(from);
			mxSelected = null;
			mxJust = newly;
			mxFeedback = 'correct';
			if (mxRound.pieces.every((piece) => nextSlots[piece.id] === piece.id)) {
				mxComplete = true;
			}
			return;
		}
		mxBusy = true;
		mxFeedback = 'wrong';
		mxWrongSlot = slot;
		mxMisses += 1;
		mxSelected = null;
		mxJust = [];
		clearMxTimer();
		mxWrongTimer = setTimeout(() => {
			mxWrongTimer = null;
			if (!alive) return;
			mxFeedback = null;
			mxWrongSlot = null;
			mxBusy = false;
		}, WRONG_MS);
	}

	function resetCurrent(): void {
		if (iteration === 'A') twStart();
		else if (iteration === 'B') spStart();
		else mxStart();
	}

	onDestroy(() => {
		alive = false;
		clearTwTimer();
		clearSpTimer();
		clearMxTimer();
	});
</script>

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

{#snippet pieceArt(piece: JigsawPiece, round: JigsawRound, uid: string)}
	<svg class="piece-svg" viewBox={PIECE_VIEW} aria-hidden="true">
		<defs>
			<clipPath id={clipFor(uid, round, piece.id)}>
				<path d={svgPath(piece)} />
			</clipPath>
		</defs>
		<g clip-path={`url(#${clipFor(uid, round, piece.id)})`}>
			<g transform={`translate(${-piece.col * JIGSAW_CELL}, ${-piece.row * JIGSAW_CELL})`}>
				<JigsawSceneArt
					scene={round.scene}
					width={round.cols * JIGSAW_CELL}
					height={round.rows * JIGSAW_CELL}
				/>
			</g>
		</g>
		<path
			d={svgPath(piece)}
			fill="none"
			stroke="#5a3d1a"
			stroke-width="2"
			stroke-linejoin="round"
		/>
	</svg>
{/snippet}

<svelte:head>
	<title>Lumi — Jigsaw puzzle redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.jigsaw_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 1 · not shipped</span>
	<h1>Jigsaw puzzle — 3 mechanics</h1>
	<p>
		Learning goal: <strong>Put the round puzzle pieces in the right places.</strong> Three genuinely
		different mechanics over the same three demo pictures (2×2 <strong>Sunny meadow</strong>, 2×3
		<strong>Little sailboat</strong>, 3×3 <strong>Garden bloom</strong>), using the realistic 3D
		film jigsaw scene stickers from the shared sticker pipeline:
		<strong>A Cozy tabletop</strong>
		(tap a piece in the wooden tray, then tap its spot on the cream puzzle mat — it clicks in with sparkles
		and interlocking tabs), <strong>B Spotlight pick</strong> (one glowing spot at a time and 2–3
		candidate pieces on a lit stage ledge — tap the piece that fits), and
		<strong>C Mixed-up picture</strong>
		(the picture is already full but a few pieces are out of place — tap a mixed-up piece, then its home
		spot to slide it home and bump the other piece along). Play all three pictures in each, then choose
		one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Jigsaw puzzle mechanics">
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
			{#if twFinished}
				<div class="proto-done">
					<Confetti />
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Cozy tabletop complete!</h2>
					<p>All 3 pictures are finished on the tabletop.</p>
					<button class="btn" type="button" onclick={twStart}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Picture {twBoard + 1} of {TOTAL_BOARDS} · {twBoardDef.name}</p>
				<h2 class="proto-title">{m.jigsaw_prompt()}</h2>
				<p class="proto-sub">
					Tap a piece in the wooden tray, then tap its spot on the cream mat. A wrong spot shakes
					coral and says Try again! — a right piece clicks in with sparkles and interlocking tabs.
				</p>

				<div class="tw-stage">
					<span class="tw-glow" aria-hidden="true"></span>
					<span class="tw-plant" aria-hidden="true">
						<i class="pot"></i>
						<i class="leaf l1"></i>
						<i class="leaf l2"></i>
						<i class="leaf l3"></i>
					</span>
					<span class="tw-coaster" aria-hidden="true"></span>

					<div class="tw-mat">
						<p class="tw-caption">
							<strong>{twBoardDef.name}</strong>
							· {twTotal} pieces
						</p>
						<div
							class="tw-board-wrap"
							style={`--cols: ${twRound.cols}; --rows: ${twRound.rows}; --cell-max: ${cellMax(twRound)};`}
						>
							<div class="tw-grid" class:complete={twComplete}>
								<div class="tw-ghost" aria-hidden="true">
									<JigsawSceneArt
										scene={twRound.scene}
										width={twRound.cols * JIGSAW_CELL}
										height={twRound.rows * JIGSAW_CELL}
									/>
								</div>
								{#each twRound.pieces as piece (`${twDeal}-${piece.id}`)}
									{#if twPlaced[piece.id]}
										<div
											class="tw-slot placed"
											class:just={twJustPlaced === piece.id}
											data-slot={piece.id}
										>
											<span class="piece-box">
												{@render pieceArt(piece, twRound, `twp-${twDeal}-${piece.id}`)}
											</span>
											{#if twJustPlaced === piece.id}{@render miniSparks()}{/if}
										</div>
									{:else}
										<button
											class="tw-slot empty"
											class:targetable={!!twSelected && !twBusy && !twComplete}
											class:shake={twFeedback === 'wrong' && twWrongSlot === piece.id}
											type="button"
											data-slot={piece.id}
											aria-label={`Empty puzzle spot ${piece.id}`}
											disabled={!twSelected || twBusy || twComplete}
											onclick={() => twPlace(piece.id)}
										>
											<span class="slot-mark" aria-hidden="true">?</span>
										</button>
									{/if}
								{/each}
							</div>
						</div>
						<span class="stage-label tw-label">{twLabel}</span>
					</div>

					<div
						class="tw-tray"
						style={`--tcell: ${twTotal >= 9 ? '2.55rem' : '3rem'};`}
						role="group"
						aria-label="Puzzle pieces"
					>
						{#each twTray as id, trayIndex (`${twDeal}-${trayIndex}-${id}`)}
							{#if pieceOf(twRound, id)}
								<button
									class="tw-tray-piece"
									class:selected={twSelected === id}
									class:wrong={twFeedback === 'wrong' && twWrongPiece === id}
									type="button"
									data-piece={id}
									aria-label={`Puzzle piece ${id}`}
									disabled={twComplete || twBusy}
									onclick={() => twSelect(id)}
								>
									<span class="piece-frame">
										{@render pieceArt(pieceOf(twRound, id)!, twRound, `twt-${twDeal}-${id}`)}
									</span>
								</button>
							{/if}
						{/each}
						{#if twTray.length === 0}
							<span class="tw-tray-empty">All pieces placed!</span>
						{/if}
					</div>
				</div>

				<p
					class="feedback"
					class:good={twFeedback === 'correct'}
					class:retry={twFeedback === 'wrong'}
					aria-live="polite"
				>
					{twFeedback === 'correct' ? m.correctTap() : twFeedback === 'wrong' ? m.tryAgain() : ''}
				</p>
				{#if twComplete && !twBusy}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={twNext}>
							{twBoard + 1 >= TOTAL_BOARDS ? 'Finish puzzles' : 'Next puzzle'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if iteration === 'B'}
			{#if spFinished}
				<div class="proto-done">
					<Confetti />
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Spotlight pick complete!</h2>
					<p>All 3 pictures are finished under the spotlight.</p>
					<button class="btn" type="button" onclick={spStart}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Picture {spBoard + 1} of {TOTAL_BOARDS} · {spBoardDef.name}</p>
				<h2 class="proto-title">{m.jigsaw_prompt()}</h2>
				<p class="proto-sub">
					Look at the glowing spot on the picture. Tap the candidate piece on the lit ledge that
					fits it — the right one snaps in with sparkles and the spotlight moves on.
				</p>

				<div class="sp-stage">
					<span class="sp-valance" aria-hidden="true"></span>
					<span class="sp-curtain l" aria-hidden="true"></span>
					<span class="sp-curtain r" aria-hidden="true"></span>
					<span class="sp-spot sp-spot-a" aria-hidden="true"></span>
					<span class="sp-spot sp-spot-b" aria-hidden="true"></span>

					<div class="sp-frame">
						<p class="sp-caption">
							<strong>{spBoardDef.name}</strong>
							· {spTotal} pieces
						</p>
						<div
							class="sp-board-wrap"
							style={`--cols: ${spRound.cols}; --rows: ${spRound.rows}; --cell-max: ${cellMax(spRound)};`}
						>
							<div class="sp-grid" class:complete={spComplete}>
								<div class="sp-ghost" aria-hidden="true">
									<JigsawSceneArt
										scene={spRound.scene}
										width={spRound.cols * JIGSAW_CELL}
										height={spRound.rows * JIGSAW_CELL}
									/>
								</div>
								{#each spRound.pieces as piece (`${spDeal}-${piece.id}`)}
									{#if spPlaced[piece.id]}
										<div
											class="sp-slot filled"
											class:just={spJustPlaced === piece.id}
											data-slot={piece.id}
										>
											<span class="piece-box">
												{@render pieceArt(piece, spRound, `spp-${spDeal}-${piece.id}`)}
											</span>
											{#if spJustPlaced === piece.id}{@render miniSparks()}{/if}
										</div>
									{:else if spTarget && piece.id === spTarget.id}
										<div class="sp-slot sp-target" data-slot={piece.id}>
											<span class="sp-ring" aria-hidden="true"></span>
											<span class="slot-mark sp-mark" aria-hidden="true">?</span>
										</div>
									{:else}
										<div class="sp-slot waiting" data-slot={piece.id}>
											<span class="slot-mark dim" aria-hidden="true">?</span>
										</div>
									{/if}
								{/each}
							</div>
						</div>
						<span class="stage-label sp-label">{spLabel}</span>
					</div>

					<div class="sp-ledge">
						<span class="sp-bulbs" aria-hidden="true">
							<i></i><i></i><i></i><i></i><i></i>
						</span>
						<div class="sp-choices" role="group" aria-label="Candidate pieces">
							{#each spChoices as id (id)}
								{#if pieceOf(spRound, id)}
									<button
										class="sp-choice"
										class:wrong={spFeedback === 'wrong' && spWrongPiece === id}
										class:hint={spHint && spTarget?.id === id}
										type="button"
										data-piece={id}
										aria-label={`Candidate piece ${id}`}
										disabled={spBusy || spComplete}
										onclick={() => spPick(id)}
									>
										<span class="sp-choice-ring" aria-hidden="true"></span>
										<span class="piece-frame">
											{@render pieceArt(pieceOf(spRound, id)!, spRound, `spl-${spDeal}-${id}`)}
										</span>
									</button>
								{/if}
							{/each}
						</div>
						<span class="sp-ledge-label">
							{spComplete
								? 'Picture complete!'
								: spChoices.length === 1
									? 'Last piece!'
									: 'Tap the piece that fits the glowing spot'}
						</span>
					</div>
				</div>

				<p
					class="feedback"
					class:good={spFeedback === 'correct'}
					class:retry={spFeedback === 'wrong'}
					aria-live="polite"
				>
					{spFeedback === 'correct' ? m.correctTap() : spFeedback === 'wrong' ? m.tryAgain() : ''}
				</p>
				{#if spComplete && !spBusy}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={spNext}>
							{spBoard + 1 >= TOTAL_BOARDS ? 'Finish puzzles' : 'Next puzzle'}
						</button>
					</div>
				{/if}
			{/if}
		{:else}
			{#if mxFinished}
				<div class="proto-done">
					<Confetti />
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Mixed-up picture complete!</h2>
					<p>All 3 pictures are back in one piece.</p>
					<button class="btn" type="button" onclick={mxStart}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Picture {mxBoard + 1} of {TOTAL_BOARDS} · {mxBoardDef.name}</p>
				<h2 class="proto-title">{m.jigsaw_prompt()}</h2>
				<p class="proto-sub">
					The picture is nearly finished, but a few pieces are mixed up. Tap a mixed-up piece, then
					tap where it belongs — it slides home and bumps the other piece along.
				</p>

				<div class="mx-stage">
					<span class="mx-nail" aria-hidden="true"></span>
					<span class="mx-beam" aria-hidden="true"></span>

					<div class="mx-frame">
						<div class="mx-picture">
							<div
								class="mx-board-wrap"
								style={`--cols: ${mxRound.cols}; --rows: ${mxRound.rows}; --cell-max: ${cellMax(mxRound)};`}
							>
								<div class="mx-grid" class:complete={mxComplete}>
									{#each mxRound.pieces as home (`${mxDeal}-${home.id}`)}
										{@const occupantId = mxSlots[home.id] ?? home.id}
										{@const isHome = occupantId === home.id}
										{#if pieceOf(mxRound, occupantId)}
											<button
												class="mx-slot"
												class:home={isHome}
												class:misplaced={!isHome}
												class:selected={!isHome && mxSelected === occupantId}
												class:wrong={mxFeedback === 'wrong' && mxWrongSlot === home.id}
												class:just={mxJust.includes(home.id)}
												type="button"
												data-slot={home.id}
												data-piece={occupantId}
												aria-label={isHome
													? `Placed piece ${occupantId}`
													: `Mixed-up piece ${occupantId} at spot ${home.id}`}
												disabled={mxBusy || mxComplete}
												onclick={() => mxSlotClick(home.id)}
											>
												<span class="piece-box">
													{@render pieceArt(
														pieceOf(mxRound, occupantId)!,
														mxRound,
														`mxb-${mxDeal}-${home.id}`
													)}
												</span>
												{#if mxJust.includes(home.id)}{@render miniSparks()}{/if}
											</button>
										{/if}
									{/each}
								</div>
							</div>
						</div>
						<div class="mx-plaque">
							<strong>{mxBoardDef.name}</strong>
							· {mxTotal} pieces
						</div>
					</div>

					<span class="mx-shelf" aria-hidden="true">
						<i class="jar j1"></i>
						<i class="jar j2"></i>
						<i class="jar j3"></i>
						<i class="brush"></i>
					</span>

					<span class="stage-label mx-label">{mxLabel}</span>
				</div>

				<p
					class="feedback"
					class:good={mxFeedback === 'correct'}
					class:retry={mxFeedback === 'wrong'}
					aria-live="polite"
				>
					{mxFeedback === 'correct' ? m.correctTap() : mxFeedback === 'wrong' ? m.tryAgain() : ''}
				</p>
				{#if mxComplete && !mxBusy}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={mxNext}>
							{mxBoard + 1 >= TOTAL_BOARDS ? 'Finish puzzles' : 'Next puzzle'}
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
						{twFinished
							? 'done'
							: `${twBoard + 1} of ${TOTAL_BOARDS} · ${twBoardDef.name} · ${twTotal} pieces`}
					</dd>
				</div>
				<div>
					<dt>Placed</dt>
					<dd>{twCount} of {twTotal}</dd>
				</div>
				<div>
					<dt>Selected</dt>
					<dd>{twSelected ?? '—'}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{twMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>{twResultLabel}</dd>
				</div>
			</dl>
		{:else if iteration === 'B'}
			<dl class="proto-state">
				<div>
					<dt>Board</dt>
					<dd>
						{spFinished
							? 'done'
							: `${spBoard + 1} of ${TOTAL_BOARDS} · ${spBoardDef.name} · ${spTotal} pieces`}
					</dd>
				</div>
				<div>
					<dt>Placed</dt>
					<dd>{spCount} of {spTotal}</dd>
				</div>
				<div>
					<dt>Spotlight</dt>
					<dd>{spTarget ? spTarget.id : 'done'}</dd>
				</div>
				<div>
					<dt>Choices</dt>
					<dd>{spChoices.length ? spChoices.join(', ') : '—'}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{spMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>{spResultLabel}</dd>
				</div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div>
					<dt>Board</dt>
					<dd>
						{mxFinished
							? 'done'
							: `${mxBoard + 1} of ${TOTAL_BOARDS} · ${mxBoardDef.name} · ${mxTotal} pieces`}
					</dd>
				</div>
				<div>
					<dt>Home</dt>
					<dd>{mxHomeCount} of {mxTotal}</dd>
				</div>
				<div>
					<dt>Selected</dt>
					<dd>{mxSelected ?? '—'}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{mxMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>{mxResultLabel}</dd>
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

	/* ── Shared jigsaw piece + sparks ─────────────────────────────────────── */
	.piece-svg {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
		pointer-events: none;
		filter: drop-shadow(0 3px 4px rgba(48, 36, 24, 0.24));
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

	/* ── A — Cozy tabletop ────────────────────────────────────────────────── */
	.tw-stage {
		position: relative;
		overflow: hidden;
		padding: 0.95rem 0.75rem 1rem;
		border-radius: 1.5rem;
		border: 3px solid #d9b98a;
		background:
			repeating-linear-gradient(90deg, rgba(120, 80, 40, 0.1) 0 2px, transparent 2px 4.4rem),
			linear-gradient(180deg, #ecd3ad 0%, #deb98c 55%, #cfa77a 100%);
		box-shadow:
			0 6px 0 rgba(96, 62, 30, 0.16),
			0 12px 20px rgba(96, 62, 30, 0.14);
		--tcell: 3rem;
	}
	.tw-glow {
		position: absolute;
		top: -4rem;
		right: -3rem;
		width: 13rem;
		height: 13rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 243, 205, 0.75), transparent 68%);
		pointer-events: none;
	}
	.tw-plant {
		position: absolute;
		left: 0.65rem;
		bottom: 0.15rem;
		width: 2rem;
		height: 2.3rem;
		z-index: 0;
		pointer-events: none;
	}
	.tw-plant .pot {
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
	.tw-plant .leaf {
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
	.tw-plant .leaf.l1 {
		transform: translateX(-95%) rotate(-28deg);
	}
	.tw-plant .leaf.l2 {
		transform: translateX(-50%) rotate(2deg);
		height: 1.55rem;
	}
	.tw-plant .leaf.l3 {
		transform: translateX(-5%) rotate(30deg);
	}
	.tw-coaster {
		position: absolute;
		top: 0.55rem;
		left: 0.7rem;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		border: 2px solid rgba(150, 100, 60, 0.35);
		background: radial-gradient(circle, rgba(255, 246, 228, 0.5) 0 55%, transparent 57%);
		pointer-events: none;
	}
	.tw-mat {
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
	.tw-caption {
		margin: 0 0 0.2rem;
		text-align: center;
		font-size: 0.74rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #8a7356;
	}
	.tw-board-wrap {
		width: min(100%, calc(var(--cols) * var(--cell-max) + 2.2rem));
		margin: 0 auto;
		padding: 1.05rem 1.1rem;
	}
	.tw-grid {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--cols), 1fr);
		grid-template-rows: repeat(var(--rows), 1fr);
		aspect-ratio: var(--cols) / var(--rows);
	}
	.tw-grid.complete {
		animation: piece-cheer 0.7s ease;
	}
	.tw-grid.complete::after {
		content: '';
		position: absolute;
		inset: -0.5rem;
		border-radius: 0.9rem;
		border: 3px solid rgba(93, 168, 95, 0.65);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.14);
		pointer-events: none;
		z-index: 7;
	}
	.tw-ghost {
		position: absolute;
		inset: 0;
		opacity: 0.16;
		pointer-events: none;
		border-radius: 0.5rem;
		overflow: hidden;
	}
	.tw-ghost :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.tw-slot {
		position: relative;
		display: grid;
		place-items: center;
		min-width: 0;
		min-height: 0;
		padding: 0;
		border-radius: 0.4rem;
	}
	.tw-slot.empty {
		border: 2px dashed rgba(138, 115, 86, 0.36);
		background: rgba(255, 253, 247, 0.55);
		cursor: pointer;
		z-index: 1;
		transition:
			border-color 0.2s ease,
			background 0.2s ease;
	}
	.tw-slot.empty:disabled {
		cursor: default;
	}
	.tw-slot.empty.targetable {
		border-color: rgba(90, 169, 230, 0.6);
		background: rgba(90, 169, 230, 0.08);
		animation: pat-breathe 1.15s ease-in-out infinite;
	}
	.tw-slot.empty.shake {
		border-color: var(--coral);
		background: #fde8e5;
		animation: proto-shake 0.45s ease;
	}
	.tw-slot.placed {
		z-index: 2;
		pointer-events: none;
	}
	.tw-slot.placed.just .piece-box {
		animation: piece-pop 0.5s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.tw-slot.placed.just::after {
		content: '';
		position: absolute;
		inset: -3px;
		border-radius: 0.5rem;
		border: 3px solid rgba(93, 168, 95, 0.7);
		pointer-events: none;
		z-index: 5;
	}
	.tw-label {
		color: #8a7356;
	}
	.tw-tray {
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
	.tw-tray-piece {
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
			filter 0.15s ease;
	}
	.tw-tray-piece:hover:not(:disabled) {
		transform: translateY(-3px);
	}
	.tw-tray-piece:disabled {
		cursor: default;
	}
	.tw-tray-piece.selected {
		transform: translateY(-5px) scale(1.06);
		z-index: 3;
	}
	.tw-tray-piece.selected::before {
		content: '';
		position: absolute;
		inset: 12%;
		border-radius: 0.75rem;
		border: 3px solid var(--honey);
		box-shadow: 0 0 0 4px rgba(245, 166, 35, 0.3);
		pointer-events: none;
		z-index: 2;
	}
	.tw-tray-piece.wrong {
		animation: proto-shake 0.45s ease;
	}
	.tw-tray-piece.wrong::before {
		content: '';
		position: absolute;
		inset: 12%;
		border-radius: 0.75rem;
		border: 3px solid var(--coral);
		background: rgba(253, 232, 229, 0.35);
		pointer-events: none;
		z-index: 2;
	}
	.tw-tray-empty {
		display: inline-block;
		padding: 0.5rem 0.6rem;
		font-size: 0.78rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #fff3dc;
		text-shadow: 0 1px 0 rgba(96, 62, 30, 0.4);
	}

	/* ── B — Spotlight pick ───────────────────────────────────────────────── */
	.sp-stage {
		position: relative;
		overflow: hidden;
		padding: 1.75rem 0.85rem 0.95rem;
		border-radius: 1.5rem;
		border: 3px solid #3d2a52;
		background: radial-gradient(120% 95% at 50% 0%, #513a74 0%, #36254f 48%, #241936 100%);
		box-shadow:
			0 6px 0 rgba(24, 14, 36, 0.35),
			0 12px 20px rgba(24, 14, 36, 0.3);
		--tcell: 3.1rem;
	}
	.sp-valance {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1.15rem;
		z-index: 3;
		background:
			linear-gradient(180deg, #c2576b 0 0.34rem, transparent 0.34rem),
			radial-gradient(circle at 0.55rem 0.05rem, #c2576b 0 0.66rem, transparent 0.68rem) repeat-x;
		background-size:
			100% 100%,
			1.1rem 1.1rem;
		filter: drop-shadow(0 3px 2px rgba(15, 8, 25, 0.4));
		pointer-events: none;
	}
	.sp-curtain {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 2.2rem;
		z-index: 0;
		opacity: 0.55;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.14) 0 3px, transparent 3px 9px),
			linear-gradient(180deg, #ad4259, #6d2747);
		pointer-events: none;
	}
	.sp-curtain.l {
		left: 0;
		border-radius: 0 0 70% 0;
	}
	.sp-curtain.r {
		right: 0;
		border-radius: 0 0 0 70%;
	}
	.sp-spot {
		position: absolute;
		top: 0;
		width: 7.5rem;
		height: 10rem;
		z-index: 0;
		background: linear-gradient(180deg, rgba(255, 226, 150, 0.36), transparent 78%);
		clip-path: polygon(45% 0, 55% 0, 100% 100%, 0 100%);
		pointer-events: none;
		filter: blur(1.5px);
	}
	.sp-spot-a {
		left: 10%;
		transform: rotate(20deg);
		transform-origin: top center;
	}
	.sp-spot-b {
		right: 10%;
		transform: rotate(-20deg);
		transform-origin: top center;
	}
	.sp-frame {
		position: relative;
		z-index: 1;
		width: min(100%, 20.5rem);
		margin: 0 auto;
		padding: 0.65rem 0.8rem 0.55rem;
		border-radius: 1.1rem;
		border: 3px solid #e6b95a;
		background: linear-gradient(180deg, #fff7e2, #f4e2bd);
		box-shadow:
			0 4px 0 rgba(20, 10, 32, 0.4),
			0 0 0 4px rgba(230, 185, 90, 0.16);
	}
	.sp-caption {
		margin: 0 0 0.15rem;
		text-align: center;
		font-size: 0.74rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #8a6a3f;
	}
	.sp-board-wrap {
		width: min(100%, calc(var(--cols) * var(--cell-max) + 2.2rem));
		margin: 0 auto;
		padding: 1.05rem 1.1rem;
	}
	.sp-grid {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--cols), 1fr);
		grid-template-rows: repeat(var(--rows), 1fr);
		aspect-ratio: var(--cols) / var(--rows);
	}
	.sp-grid.complete {
		animation: piece-cheer 0.7s ease;
	}
	.sp-grid.complete::after {
		content: '';
		position: absolute;
		inset: -0.5rem;
		border-radius: 0.9rem;
		border: 3px solid rgba(93, 168, 95, 0.7);
		box-shadow:
			0 0 0 5px rgba(93, 168, 95, 0.16),
			0 0 1.4rem rgba(255, 214, 110, 0.5);
		pointer-events: none;
		z-index: 7;
	}
	.sp-ghost {
		position: absolute;
		inset: 0;
		opacity: 0.14;
		pointer-events: none;
		border-radius: 0.5rem;
		overflow: hidden;
	}
	.sp-ghost :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.sp-slot {
		position: relative;
		display: grid;
		place-items: center;
		min-width: 0;
		min-height: 0;
		border-radius: 0.4rem;
	}
	.sp-slot.waiting {
		border: 2px dashed rgba(138, 106, 63, 0.28);
		background: rgba(255, 253, 247, 0.5);
	}
	.sp-slot.sp-target {
		border: 2px dashed rgba(245, 166, 35, 0.85);
		background: #fff8e3;
		z-index: 3;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.34),
			0 0 1.3rem rgba(255, 206, 92, 0.65);
		animation: sp-target-pulse 1.1s ease-in-out infinite;
	}
	.sp-ring {
		position: absolute;
		inset: -0.4rem;
		border-radius: 0.85rem;
		border: 3px solid rgba(245, 166, 35, 0.55);
		pointer-events: none;
	}
	.sp-mark {
		color: #b08a4a;
		font-size: 1.15rem;
	}
	.slot-mark.dim {
		opacity: 0.42;
	}
	.sp-slot.filled {
		z-index: 2;
		pointer-events: none;
	}
	.sp-slot.filled.just .piece-box {
		animation: piece-pop 0.5s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.sp-slot.filled.just::after {
		content: '';
		position: absolute;
		inset: -3px;
		border-radius: 0.5rem;
		border: 3px solid rgba(93, 168, 95, 0.7);
		pointer-events: none;
		z-index: 5;
	}
	.sp-label {
		color: #8a6a3f;
	}
	.sp-ledge {
		position: relative;
		z-index: 1;
		width: min(100%, 20.5rem);
		margin: 0.75rem auto 0;
		padding: 0.45rem 0.6rem 0.4rem;
		border-radius: 1.05rem;
		border: 2px solid #c9933f;
		background: linear-gradient(180deg, #5b4079, #3a2853);
		box-shadow:
			0 4px 0 rgba(12, 7, 20, 0.4),
			inset 0 2px 0 rgba(255, 230, 170, 0.18);
		text-align: center;
	}
	.sp-bulbs {
		display: flex;
		justify-content: space-between;
		padding: 0 0.35rem;
	}
	.sp-bulbs i {
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6d2, #ffd66e 60%, #e2a53c);
		box-shadow: 0 0 0.5rem rgba(255, 214, 110, 0.85);
	}
	.sp-choices {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.3rem 0.45rem;
		min-height: 4.6rem;
	}
	.sp-choice {
		position: relative;
		width: calc(var(--tcell) * 1.45);
		height: calc(var(--tcell) * 1.45);
		padding: 0;
		border: 0;
		background: transparent;
		cursor: pointer;
		display: grid;
		place-items: center;
		transition: transform 0.15s ease;
	}
	.sp-choice:hover:not(:disabled) {
		transform: translateY(-3px);
	}
	.sp-choice:disabled {
		cursor: default;
	}
	.sp-choice-ring {
		position: absolute;
		inset: 10%;
		border-radius: 0.8rem;
		background: radial-gradient(circle, rgba(255, 214, 110, 0.34), transparent 70%);
		pointer-events: none;
		z-index: 0;
	}
	.sp-choice.wrong {
		animation: proto-shake 0.45s ease;
	}
	.sp-choice.wrong::after {
		content: '';
		position: absolute;
		inset: 11%;
		border-radius: 0.75rem;
		border: 3px solid var(--coral);
		background: rgba(253, 232, 229, 0.32);
		pointer-events: none;
		z-index: 3;
	}
	.sp-choice.hint::before {
		content: '';
		position: absolute;
		inset: 8%;
		border-radius: 0.9rem;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.6),
			0 0 1rem rgba(255, 206, 92, 0.75);
		animation: sp-hint-pulse 1s ease-in-out infinite;
		pointer-events: none;
		z-index: 2;
	}
	.sp-ledge-label {
		display: block;
		margin-top: 0.1rem;
		font-size: 0.66rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: #e9d4f2;
	}

	/* ── C — Mixed-up picture ─────────────────────────────────────────────── */
	.mx-stage {
		position: relative;
		overflow: hidden;
		padding: 1.1rem 0.85rem 0.95rem;
		border-radius: 1.5rem;
		border: 3px solid #e3c6a1;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.32) 0 1.5rem, transparent 1.5rem 3rem),
			linear-gradient(180deg, #f7e3c8, #efd2ae);
		box-shadow:
			0 6px 0 rgba(120, 86, 40, 0.14),
			0 12px 20px rgba(120, 86, 40, 0.12);
	}
	.mx-nail {
		position: absolute;
		top: 0.42rem;
		left: 50%;
		width: 0.42rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #e4ddd0, #7d7568);
		z-index: 2;
	}
	.mx-beam {
		position: absolute;
		top: -2rem;
		left: -2rem;
		width: 12rem;
		height: 12rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 248, 224, 0.7), transparent 68%);
		pointer-events: none;
	}
	.mx-frame {
		position: relative;
		z-index: 1;
		width: min(100%, 19.5rem);
		margin: 0.35rem auto 0;
		padding: 0.8rem 0.8rem 0.65rem;
		border-radius: 0.7rem;
		border: 7px solid #a9743f;
		outline: 3px solid #e6ba74;
		outline-offset: -10px;
		background: linear-gradient(180deg, #fff7e6, #f7ebd2);
		box-shadow:
			0 8px 0 rgba(96, 62, 30, 0.22),
			0 14px 20px rgba(96, 62, 30, 0.18);
	}
	.mx-picture {
		position: relative;
	}
	.mx-board-wrap {
		width: min(100%, calc(var(--cols) * var(--cell-max) + 2.2rem));
		margin: 0 auto;
		padding: 1.05rem 1.1rem;
	}
	.mx-grid {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--cols), 1fr);
		grid-template-rows: repeat(var(--rows), 1fr);
		aspect-ratio: var(--cols) / var(--rows);
	}
	.mx-grid.complete::after {
		content: '';
		position: absolute;
		inset: -0.55rem;
		border-radius: 0.6rem;
		border: 3px solid rgba(93, 168, 95, 0.65);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.16);
		pointer-events: none;
		z-index: 8;
	}
	.mx-slot {
		position: relative;
		display: block;
		min-width: 0;
		min-height: 0;
		padding: 0;
		border: 0;
		border-radius: 0.35rem;
		background: transparent;
		cursor: pointer;
	}
	.mx-slot.home {
		cursor: default;
	}
	.mx-slot.misplaced {
		z-index: 2;
		outline: 2px dashed rgba(245, 166, 35, 0.9);
		outline-offset: -3px;
		background: rgba(255, 214, 110, 0.14);
	}
	.mx-slot.misplaced::after {
		content: '';
		position: absolute;
		right: 0.16rem;
		top: 0.16rem;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #ffd66e;
		border: 1.5px solid #b97c16;
		z-index: 4;
		pointer-events: none;
	}
	.mx-slot.selected {
		z-index: 4;
	}
	.mx-slot.selected .piece-box {
		transform: translateY(-3px) scale(1.04);
	}
	.mx-slot.selected::before {
		content: '';
		position: absolute;
		inset: -2px;
		border-radius: 0.4rem;
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.85),
			0 0 0.9rem rgba(255, 206, 92, 0.7);
		pointer-events: none;
		z-index: 5;
	}
	.mx-slot.wrong {
		z-index: 5;
	}
	.mx-slot.wrong .piece-box {
		animation: proto-shake 0.45s ease;
	}
	.mx-slot.wrong::before {
		content: '';
		position: absolute;
		inset: -2px;
		border-radius: 0.4rem;
		border: 3px solid var(--coral);
		background: rgba(253, 232, 229, 0.3);
		pointer-events: none;
		z-index: 6;
	}
	.mx-slot.just .piece-box {
		animation: piece-pop 0.5s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.mx-slot.just::before {
		content: '';
		position: absolute;
		inset: -3px;
		border-radius: 0.45rem;
		border: 3px solid rgba(93, 168, 95, 0.8);
		box-shadow: 0 0 0 4px rgba(93, 168, 95, 0.16);
		pointer-events: none;
		z-index: 6;
	}
	.mx-plaque {
		margin: 0.45rem auto 0;
		width: fit-content;
		padding: 0.16rem 0.55rem;
		border-radius: 0.35rem;
		border: 1.5px solid #b98a54;
		background: linear-gradient(180deg, #f7e2ba, #e7c892);
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #6d4a2f;
	}
	.mx-shelf {
		position: absolute;
		right: 0.55rem;
		bottom: 0.45rem;
		display: flex;
		align-items: flex-end;
		gap: 0.25rem;
		z-index: 0;
		opacity: 0.92;
		pointer-events: none;
	}
	.mx-shelf .jar {
		width: 0.8rem;
		height: 1rem;
		border-radius: 0.18rem 0.18rem 0.28rem 0.28rem;
		border: 1.5px solid #a97448;
	}
	.mx-shelf .j1 {
		background: linear-gradient(180deg, #9fd0f5, #6aa9d8);
	}
	.mx-shelf .j2 {
		background: #ffd66e;
		height: 0.82rem;
	}
	.mx-shelf .j3 {
		background: #f4a3c0;
		height: 0.92rem;
	}
	.mx-shelf .brush {
		width: 0.3rem;
		height: 1.45rem;
		border-radius: 0.15rem;
		background: linear-gradient(180deg, #b98a54 0 70%, #e9c67b 70% 82%, #7c5a38 82%);
		transform: rotate(18deg);
	}
	.mx-label {
		color: #8a6a45;
		margin-top: 0.6rem;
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
	@keyframes sp-target-pulse {
		0%,
		100% {
			box-shadow:
				0 0 0 4px rgba(245, 166, 35, 0.3),
				0 0 1.2rem rgba(255, 206, 92, 0.55);
		}
		50% {
			box-shadow:
				0 0 0 7px rgba(245, 166, 35, 0.45),
				0 0 1.6rem rgba(255, 206, 92, 0.8);
		}
	}
	@keyframes sp-hint-pulse {
		0%,
		100% {
			opacity: 0.55;
		}
		50% {
			opacity: 1;
		}
	}

	@media (max-width: 760px) {
		.proto-tabs {
			grid-template-columns: 1fr;
		}
		.proto-work {
			grid-template-columns: 1fr;
		}
		.tw-stage {
			padding: 0.75rem 0.5rem 0.85rem;
			border-radius: 1.25rem;
			--tcell: 2.65rem;
		}
		.tw-mat,
		.tw-tray {
			width: 100%;
		}
		.tw-board-wrap {
			padding: 0.9rem;
		}
		.sp-stage {
			padding: 1.65rem 0.55rem 0.85rem;
			border-radius: 1.25rem;
			--tcell: 2.8rem;
		}
		.sp-frame,
		.sp-ledge {
			width: 100%;
		}
		.sp-board-wrap {
			padding: 0.9rem;
		}
		.sp-curtain {
			width: 1.1rem;
		}
		.mx-stage {
			padding: 0.9rem 0.5rem 0.85rem;
			border-radius: 1.25rem;
		}
		.mx-frame {
			width: 100%;
			padding: 0.65rem 0.6rem 0.55rem;
			border-width: 6px;
		}
		.mx-board-wrap {
			padding: 0.85rem 0.75rem;
		}
		.mx-shelf {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.tw-slot.empty.targetable,
		.tw-slot.empty.shake,
		.tw-slot.placed.just .piece-box,
		.tw-grid.complete,
		.tw-tray-piece.wrong,
		.sp-slot.sp-target,
		.sp-slot.filled.just .piece-box,
		.sp-grid.complete,
		.sp-choice.wrong,
		.sp-choice.hint::before,
		.mx-slot.wrong .piece-box,
		.mx-slot.just .piece-box,
		.spark {
			animation: none;
		}
		.spark,
		.mini-sparks {
			display: none;
		}
		.piece-box,
		.piece-svg,
		.tw-slot.empty,
		.tw-tray-piece,
		.sp-choice,
		.tw-stage,
		.sp-stage,
		.mx-stage {
			transition: none;
		}
	}
</style>
