<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Memory redesign, round 2 (Peek-a-boo doors iterations).
	 * Three concrete interaction + sticker/UI iterations of the chosen mechanic,
	 * switchable by tabs; pure rules live in `#lib/memory-prototype.js`. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { figurePhrase, type WordLocale } from '#lib/color-shapes.js';
	import { WORDS } from '#lib/letters.js';
	import {
		DEMO_BOARDS,
		PROTOTYPE_ITERATIONS,
		columnsFor,
		dealBoard,
		isPrototypeIterationKey,
		type MemoryFace,
		type ProtoCard,
		type PrototypeIterationKey
	} from '#lib/memory-prototype.js';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import ShapeArt from '#lib/components/ShapeArt.svelte';

	const TOTAL_BOARDS = DEMO_BOARDS.length;
	const FLAP_MOTIFS = ['★', '♥', '✦', '✿'] as const;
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
	const MINI_SPARKS = [
		{ x: '-1.9rem', y: '-1.5rem', r: '-30deg' },
		{ x: '1.7rem', y: '-1.7rem', r: '25deg' },
		{ x: '-1.8rem', y: '1.2rem', r: '15deg' },
		{ x: '1.9rem', y: '1rem', r: '-20deg' },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg' }
	] as const;
	const CONFETTI = [
		{ x: '-7rem', y: '4.5rem', r: '320deg', d: '0ms', c: '#f48d84' },
		{ x: '-3.5rem', y: '7rem', r: '240deg', d: '40ms', c: '#f6c95c' },
		{ x: '0.5rem', y: '7.5rem', r: '400deg', d: '20ms', c: '#8bc5e8' },
		{ x: '4rem', y: '6.5rem', r: '300deg', d: '55ms', c: '#8fd1a3' },
		{ x: '7.5rem', y: '4rem', r: '260deg', d: '30ms', c: '#c0a2e7' },
		{ x: '-6rem', y: '-0.5rem', r: '280deg', d: '65ms', c: '#8fd1a3' },
		{ x: '6rem', y: '-1.5rem', r: '340deg', d: '45ms', c: '#f6c95c' },
		{ x: '-4.5rem', y: '-4rem', r: '200deg', d: '10ms', c: '#8bc5e8' },
		{ x: '4.5rem', y: '-4.5rem', r: '380deg', d: '25ms', c: '#f48d84' },
		{ x: '0rem', y: '-5.5rem', r: '300deg', d: '50ms', c: '#c0a2e7' },
		{ x: '-8rem', y: '2rem', r: '220deg', d: '70ms', c: '#f6c95c' },
		{ x: '8rem', y: '1.5rem', r: '360deg', d: '60ms', c: '#f48d84' }
	] as const;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(isPrototypeIterationKey(variant) ? variant : 'A');
	let alive = true;

	// ── A — Storybook cottage ────────────────────────────────────────────────
	let doorsBoard = $state(0);
	let doors = $state<ProtoCard[]>(dealBoard(0, 31));
	let doorsFirst = $state<number | null>(null);
	let doorsBusy = $state(false);
	let doorsWrong = $state<number[]>([]);
	let doorsMisses = $state(0);
	let doorsFeedback = $state<'correct' | 'wrong' | null>(null);
	let doorsFinished = $state(false);
	let doorsOrder = $state<string[]>([]);
	let doorsDeal = $state(0);
	let doorsTimer: ReturnType<typeof setTimeout> | null = null;

	// ── B — Felt flap board book ─────────────────────────────────────────────
	let bookBoard = $state(0);
	let book = $state<ProtoCard[]>(dealBoard(0, 47));
	let bookFirst = $state<number | null>(null);
	let bookBusy = $state(false);
	let bookWrong = $state<number[]>([]);
	let bookMisses = $state(0);
	let bookFeedback = $state<'correct' | 'wrong' | null>(null);
	let bookFinished = $state(false);
	let bookOrder = $state<string[]>([]);
	let bookDeal = $state(0);
	let bookTimer: ReturnType<typeof setTimeout> | null = null;
	let flapDrag: { index: number; startY: number; pointerId: number } | null = null;
	let suppressBookClick = false;
	let suppressBookClickTimer: ReturnType<typeof setTimeout> | null = null;

	// ── C — Pop-up pair house ────────────────────────────────────────────────
	let partyBoard = $state(0);
	let party = $state<ProtoCard[]>(dealBoard(0, 61));
	let partyFirst = $state<number | null>(null);
	let partyBusy = $state(false);
	let partyWrong = $state<number[]>([]);
	let partyMisses = $state(0);
	let partyFeedback = $state<'correct' | 'wrong' | null>(null);
	let partyFinished = $state(false);
	let partyOrder = $state<string[]>([]);
	let partyDeal = $state(0);
	let partyTimer: ReturnType<typeof setTimeout> | null = null;

	const active = $derived(
		PROTOTYPE_ITERATIONS.find((item) => item.key === iteration) ?? PROTOTYPE_ITERATIONS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/memory', { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	const doorsBoardDef = $derived(DEMO_BOARDS[doorsBoard] ?? DEMO_BOARDS[0]);
	const bookBoardDef = $derived(DEMO_BOARDS[bookBoard] ?? DEMO_BOARDS[0]);
	const partyBoardDef = $derived(DEMO_BOARDS[partyBoard] ?? DEMO_BOARDS[0]);

	const doorsCols = $derived(columnsFor(doors.length));
	const bookCols = $derived(columnsFor(book.length));
	const partyCols = $derived(columnsFor(party.length));

	const doorsDone = $derived(doors.length > 0 && doors.every((card) => card.matched));
	const bookDone = $derived(book.length > 0 && book.every((card) => card.matched));
	const partyDone = $derived(party.length > 0 && party.every((card) => card.matched));

	/** Matched pair cards in the order the pairs were found. */
	function pairCardsFrom(cards: ProtoCard[], order: string[]): ProtoCard[] {
		const out: ProtoCard[] = [];
		for (const key of order) {
			const card = cards.find((entry) => entry.matched && entry.key === key);
			if (card) out.push(card);
		}
		return out;
	}
	const doorsPairs = $derived(pairCardsFrom(doors, doorsOrder));
	const doorsPairsFound = $derived(doorsPairs.length);
	const doorsPairsTotal = $derived(doorsBoardDef.faces.length);

	const bookPairs = $derived(pairCardsFrom(book, bookOrder));
	const bookPairsFound = $derived(bookPairs.length);
	const bookPairsTotal = $derived(bookBoardDef.faces.length);

	const partyPairs = $derived(pairCardsFrom(party, partyOrder));
	const partyPairsFound = $derived(partyPairs.length);
	const partyPairsTotal = $derived(partyBoardDef.faces.length);

	function faceLabel(face: MemoryFace): string {
		if (face.kind === 'fruit') return WORDS[locale as WordLocale][face.fruit];
		return figurePhrase(
			words,
			locale as WordLocale,
			{ shape: face.shape, color: face.color },
			true
		);
	}

	function pairLabel(cards: ProtoCard[], indices: number[]): string {
		const labels = indices
			.map((index) => cards[index]?.face)
			.filter((face): face is MemoryFace => !!face)
			.map(faceLabel);
		return labels.length ? labels.join(' / ') : '—';
	}

	// ── A — Storybook cottage ────────────────────────────────────────────────
	function clearDoorsTimer(): void {
		if (doorsTimer) {
			clearTimeout(doorsTimer);
			doorsTimer = null;
		}
	}
	function loadDoorsBoard(index: number): void {
		clearDoorsTimer();
		doorsBoard = index;
		doors = dealBoard(index, 31 + index * 19);
		doorsFirst = null;
		doorsBusy = false;
		doorsWrong = [];
		doorsMisses = 0;
		doorsFeedback = null;
		doorsFinished = false;
		doorsOrder = [];
		doorsDeal += 1;
	}
	function flipDoor(index: number): void {
		if (doorsFinished || doorsDone || doorsBusy) return;
		const card = doors[index];
		if (!card || card.matched || card.up) return;
		if (doorsFeedback === 'correct') doorsFeedback = null;
		doors = doors.map((entry, i) => (i === index ? { ...entry, up: true } : entry));
		if (doorsFirst === null) {
			doorsFirst = index;
			return;
		}
		const first = doorsFirst;
		const other = doors[first];
		if (other.key === card.key) {
			doors = doors.map((entry, i) =>
				i === first || i === index ? { ...entry, up: true, matched: true } : entry
			);
			doorsFirst = null;
			doorsFeedback = 'correct';
			doorsOrder = [...doorsOrder, card.key];
		} else {
			doorsFirst = null;
			doorsBusy = true;
			doorsWrong = [first, index];
			doorsFeedback = 'wrong';
			doorsMisses += 1;
			clearDoorsTimer();
			doorsTimer = setTimeout(() => {
				doorsTimer = null;
				if (!alive) return;
				doors = doors.map((entry, i) =>
					i === first || i === index ? { ...entry, up: false } : entry
				);
				doorsWrong = [];
				doorsBusy = false;
				doorsFeedback = null;
			}, 950);
		}
	}
	function nextDoorsBoard(): void {
		if (!doorsDone || doorsBusy || doorsFinished) return;
		if (doorsBoard + 1 >= TOTAL_BOARDS) {
			clearDoorsTimer();
			doorsFinished = true;
			return;
		}
		loadDoorsBoard(doorsBoard + 1);
	}
	function resetDoors(): void {
		loadDoorsBoard(0);
	}

	// ── B — Felt flap board book ─────────────────────────────────────────────
	function clearBookTimer(): void {
		if (bookTimer) {
			clearTimeout(bookTimer);
			bookTimer = null;
		}
	}
	function clearBookClickSuppress(): void {
		suppressBookClick = false;
		if (suppressBookClickTimer) {
			clearTimeout(suppressBookClickTimer);
			suppressBookClickTimer = null;
		}
	}
	function loadBookBoard(index: number): void {
		clearBookTimer();
		flapDrag = null;
		clearBookClickSuppress();
		bookBoard = index;
		book = dealBoard(index, 47 + index * 17);
		bookFirst = null;
		bookBusy = false;
		bookWrong = [];
		bookMisses = 0;
		bookFeedback = null;
		bookFinished = false;
		bookOrder = [];
		bookDeal += 1;
	}
	function flipBook(index: number): void {
		if (bookFinished || bookDone || bookBusy) return;
		const card = book[index];
		if (!card || card.matched || card.up) return;
		if (bookFeedback === 'correct') bookFeedback = null;
		book = book.map((entry, i) => (i === index ? { ...entry, up: true } : entry));
		if (bookFirst === null) {
			bookFirst = index;
			return;
		}
		const first = bookFirst;
		const other = book[first];
		if (other.key === card.key) {
			book = book.map((entry, i) =>
				i === first || i === index ? { ...entry, up: true, matched: true } : entry
			);
			bookFirst = null;
			bookFeedback = 'correct';
			bookOrder = [...bookOrder, card.key];
		} else {
			bookFirst = null;
			bookBusy = true;
			bookWrong = [first, index];
			bookFeedback = 'wrong';
			bookMisses += 1;
			clearBookTimer();
			bookTimer = setTimeout(() => {
				bookTimer = null;
				if (!alive) return;
				book = book.map((entry, i) =>
					i === first || i === index ? { ...entry, up: false } : entry
				);
				bookWrong = [];
				bookBusy = false;
				bookFeedback = null;
			}, 950);
		}
	}
	function startFlapDrag(e: PointerEvent, index: number): void {
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		if (bookFinished || bookDone || bookBusy) return;
		const card = book[index];
		if (!card || card.matched || card.up) return;
		flapDrag = { index, startY: e.clientY, pointerId: e.pointerId };
		if (e.currentTarget instanceof HTMLElement) {
			try {
				e.currentTarget.setPointerCapture(e.pointerId);
			} catch {
				// pointer capture is a progressive enhancement
			}
		}
	}
	function endFlapDrag(e: PointerEvent): void {
		if (!flapDrag || flapDrag.pointerId !== e.pointerId) return;
		const drag = flapDrag;
		flapDrag = null;
		if (drag.startY - e.clientY >= 22) {
			// Suppress only the synthetic click that follows this pointerup,
			// never the child's next real tap.
			suppressBookClick = true;
			if (suppressBookClickTimer) clearTimeout(suppressBookClickTimer);
			suppressBookClickTimer = setTimeout(() => {
				suppressBookClickTimer = null;
				suppressBookClick = false;
			}, 60);
			flipBook(drag.index);
		}
	}
	function cancelFlapDrag(e: PointerEvent): void {
		if (flapDrag && flapDrag.pointerId === e.pointerId) flapDrag = null;
	}
	function tapBook(index: number): void {
		if (suppressBookClick) {
			clearBookClickSuppress();
			return;
		}
		flipBook(index);
	}
	function nextBookBoard(): void {
		if (!bookDone || bookBusy || bookFinished) return;
		if (bookBoard + 1 >= TOTAL_BOARDS) {
			clearBookTimer();
			bookFinished = true;
			return;
		}
		loadBookBoard(bookBoard + 1);
	}
	function resetBook(): void {
		loadBookBoard(0);
	}

	// ── C — Pop-up pair house ────────────────────────────────────────────────
	function clearPartyTimer(): void {
		if (partyTimer) {
			clearTimeout(partyTimer);
			partyTimer = null;
		}
	}
	function loadPartyBoard(index: number): void {
		clearPartyTimer();
		partyBoard = index;
		party = dealBoard(index, 61 + index * 13);
		partyFirst = null;
		partyBusy = false;
		partyWrong = [];
		partyMisses = 0;
		partyFeedback = null;
		partyFinished = false;
		partyOrder = [];
		partyDeal += 1;
	}
	function flipParty(index: number): void {
		if (partyFinished || partyDone || partyBusy) return;
		const card = party[index];
		if (!card || card.matched || card.up) return;
		if (partyFeedback === 'correct') partyFeedback = null;
		party = party.map((entry, i) => (i === index ? { ...entry, up: true } : entry));
		if (partyFirst === null) {
			partyFirst = index;
			return;
		}
		const first = partyFirst;
		const other = party[first];
		if (other.key === card.key) {
			party = party.map((entry, i) =>
				i === first || i === index ? { ...entry, up: true, matched: true } : entry
			);
			partyFirst = null;
			partyFeedback = 'correct';
			partyOrder = [...partyOrder, card.key];
		} else {
			partyFirst = null;
			partyBusy = true;
			partyWrong = [first, index];
			partyFeedback = 'wrong';
			partyMisses += 1;
			clearPartyTimer();
			partyTimer = setTimeout(() => {
				partyTimer = null;
				if (!alive) return;
				party = party.map((entry, i) =>
					i === first || i === index ? { ...entry, up: false } : entry
				);
				partyWrong = [];
				partyBusy = false;
				partyFeedback = null;
			}, 950);
		}
	}
	function nextPartyBoard(): void {
		if (!partyDone || partyBusy || partyFinished) return;
		if (partyBoard + 1 >= TOTAL_BOARDS) {
			clearPartyTimer();
			partyFinished = true;
			return;
		}
		loadPartyBoard(partyBoard + 1);
	}
	function resetParty(): void {
		loadPartyBoard(0);
	}

	onDestroy(() => {
		alive = false;
		clearDoorsTimer();
		clearBookTimer();
		clearBookClickSuppress();
		clearPartyTimer();
	});
</script>

{#snippet faceArt(face: MemoryFace, happy: boolean, i: number)}
	{#if face.kind === 'fruit'}
		<FruitArt fruit={face.fruit} {happy} {i} />
	{:else}
		<ShapeArt shape={face.shape} color={face.color} {happy} {i} />
	{/if}
{/snippet}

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

{#snippet confetti()}
	<span class="confetti-layer" aria-hidden="true">
		{#each CONFETTI as bit, index (index)}
			<i
				class="confetti-bit"
				style={`--dx:${bit.x}; --dy:${bit.y}; --rot:${bit.r}; background:${bit.c}; animation-delay:${bit.d};`}
			></i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — Memory redesign round 2 (Peek-a-boo doors iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.memory_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 2 · not shipped</span>
	<h1>Peek-a-boo doors — 3 interaction + sticker/UI iterations</h1>
	<p>
		Learning goal: <strong>Flip two cards that match.</strong> You picked
		<strong>Peek-a-boo doors</strong>. Here are three concrete interaction + sticker/UI directions
		on the same three demo boards (2, 3 and 5 pairs of realistic fruit and shape stickers):
		<strong>A Storybook cottage</strong>
		(side-hinged wooden doors, cozy rooms, garden shelf below),
		<strong>B Felt flap board book</strong>
		(soft stitched flaps you lift upward by dragging or tapping, sticker album strip) and
		<strong>C Pop-up pair house</strong> (double-leaf doors that part, shuttered pair windows above, sparkles
		and confetti). Play all three boards in each, then choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Peek-a-boo doors iterations">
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
			{#if doorsFinished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Storybook cottage complete!</h2>
					<p>
						You opened every pair of doors in the cottage across all {TOTAL_BOARDS} demo boards.
					</p>
					<button class="btn" type="button" onclick={resetDoors}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {doorsBoard + 1} of {TOTAL_BOARDS} · {doorsBoardDef.tag}</p>
				<h2 class="proto-title">Open two doors that match.</h2>
				<p class="proto-sub">
					Tap two little wooden doors to peek inside the storybook cottage — a matching pair hops
					onto the garden shelf below; a mismatch swings shut.
				</p>

				<div class="cottage-stage">
					<div class="cottage">
						<div class="cottage-roof" aria-hidden="true">
							<span class="chimney"><i class="puff p1"></i><i class="puff p2"></i></span>
							<span class="shingles"></span>
						</div>
						<div class="cottage-wall">
							{#if doorsDone}
								<p class="board-done-tag">All pairs found!</p>
							{/if}
							<div class="doors-grid" style={`--cols: ${doorsCols};`}>
								{#each doors as card, index (doorsDeal * 100 + index)}
									<button
										class="cottage-door"
										class:flipped={card.up || card.matched}
										class:first={doorsFirst === index && !card.matched}
										class:matched={card.matched}
										class:wrong={doorsWrong.includes(index)}
										type="button"
										data-key={card.key}
										disabled={card.matched || card.up || doorsBusy || doorsDone}
										aria-label={card.up || card.matched ? faceLabel(card.face) : 'Wooden door'}
										onclick={() => flipDoor(index)}
									>
										<span class="door-room" aria-hidden="true">
											{@render faceArt(card.face, card.matched, index)}
											{#if card.matched}{@render miniSparks()}{/if}
										</span>
										<span class="door-leaf" aria-hidden="true">
											<i class="leaf-planks"></i>
											<i class="leaf-arch"></i>
											<i class="leaf-slot"></i>
											<i class="leaf-knob"></i>
										</span>
									</button>
								{/each}
							</div>
						</div>
					</div>

					<div class="garden-shelf" style={`--slots: ${doorsPairsTotal};`} aria-hidden="true">
						{#each Array.from({ length: doorsPairsTotal }, (_, i) => i) as index (index)}
							{@const pairCard = doorsPairs[index]}
							<span class="garden-slot" class:filled={!!pairCard}>
								{#if pairCard}
									<span class="slot-mini">{@render faceArt(pairCard.face, true, index)}</span>
									<i class="slot-heart">♥</i>
									<span class="slot-mini">{@render faceArt(pairCard.face, true, index)}</span>
								{/if}
							</span>
						{/each}
					</div>
				</div>

				<p
					class="feedback"
					class:good={doorsFeedback === 'correct'}
					class:retry={doorsFeedback === 'wrong'}
					aria-live="polite"
				>
					{doorsFeedback === 'correct'
						? m.correctTap()
						: doorsFeedback === 'wrong'
							? m.tryAgain()
							: ''}
				</p>
				{#if doorsDone && !doorsBusy}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextDoorsBoard}>
							{doorsBoard + 1 >= TOTAL_BOARDS ? 'Finish boards' : 'Next board'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if iteration === 'B'}
			{#if bookFinished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Felt flap book complete!</h2>
					<p>
						You lifted every flap and filled the sticker album across all {TOTAL_BOARDS} demo boards.
					</p>
					<button class="btn" type="button" onclick={resetBook}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {bookBoard + 1} of {TOTAL_BOARDS} · {bookBoardDef.tag}</p>
				<h2 class="proto-title">Lift two flaps that match.</h2>
				<p class="proto-sub">
					Lift a soft felt flap up — drag it upward or just tap — to peek at the sticker hiding
					underneath; matching pairs join your sticker album below.
				</p>

				<div class="book-stage">
					<div class="book-page">
						<span class="book-rings" aria-hidden="true">
							{#each Array.from({ length: 7 }, (_, i) => i) as ring (ring)}
								<i></i>
							{/each}
						</span>
						{#if bookDone}
							<p class="board-done-tag">All pairs found!</p>
						{/if}
						<div class="book-grid" style={`--cols: ${bookCols};`}>
							{#each book as card, index (bookDeal * 100 + index)}
								<button
									class="book-card"
									class:flipped={card.up || card.matched}
									class:first={bookFirst === index && !card.matched}
									class:matched={card.matched}
									class:wrong={bookWrong.includes(index)}
									type="button"
									data-key={card.key}
									disabled={card.matched || card.up || bookBusy || bookDone}
									aria-label={card.up || card.matched ? faceLabel(card.face) : 'Felt flap'}
									onpointerdown={(e) => startFlapDrag(e, index)}
									onpointerup={endFlapDrag}
									onpointercancel={cancelFlapDrag}
									onclick={() => tapBook(index)}
								>
									<span class="book-window" aria-hidden="true">
										{@render faceArt(card.face, card.matched, index)}
										{#if card.matched}{@render miniSparks()}{/if}
									</span>
									<span class="book-flap" aria-hidden="true">
										<i class="book-motif">{FLAP_MOTIFS[index % FLAP_MOTIFS.length]}</i>
										<i class="book-ribbon"></i>
									</span>
								</button>
							{/each}
						</div>
						<div class="book-footer" aria-hidden="true">
							<span>Lift the flap!</span>
							<span>Page {bookBoard + 1}</span>
						</div>
					</div>

					<div class="sticker-album" style={`--slots: ${bookPairsTotal};`} aria-hidden="true">
						{#each Array.from({ length: bookPairsTotal }, (_, i) => i) as index (index)}
							{@const pairCard = bookPairs[index]}
							<span class="album-slot" class:filled={!!pairCard}>
								{#if pairCard}
									<span class="slot-mini">{@render faceArt(pairCard.face, true, index)}</span>
									<i class="slot-heart">♥</i>
									<span class="slot-mini">{@render faceArt(pairCard.face, true, index)}</span>
								{/if}
							</span>
						{/each}
					</div>
				</div>

				<p
					class="feedback"
					class:good={bookFeedback === 'correct'}
					class:retry={bookFeedback === 'wrong'}
					aria-live="polite"
				>
					{bookFeedback === 'correct'
						? m.correctTap()
						: bookFeedback === 'wrong'
							? m.tryAgain()
							: ''}
				</p>
				{#if bookDone && !bookBusy}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextBookBoard}>
							{bookBoard + 1 >= TOTAL_BOARDS ? 'Finish boards' : 'Next board'}
						</button>
					</div>
				{/if}
			{/if}
		{:else}
			{#if partyFinished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Pop-up party complete!</h2>
					<p>
						You parted every pair of doors and filled every window across all {TOTAL_BOARDS} demo boards.
					</p>
					<button class="btn" type="button" onclick={resetParty}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {partyBoard + 1} of {TOTAL_BOARDS} · {partyBoardDef.tag}</p>
				<h2 class="proto-title">Open two doors that match.</h2>
				<p class="proto-sub">
					Tap two double doors to find a matching pair — every match bursts into a shuttered window
					above with sparkles and confetti.
				</p>

				<div class="party-stage">
					<div class="party-bunting" aria-hidden="true">
						{#each Array.from({ length: 9 }, (_, i) => i) as flag (flag)}
							<i></i>
						{/each}
					</div>
					<div class="party-house">
						{#if partyDone}
							<p class="board-done-tag">All pairs found!</p>
						{/if}
						<div class="party-windows" style={`--slots: ${partyPairsTotal};`} aria-hidden="true">
							{#each Array.from({ length: partyPairsTotal }, (_, i) => i) as index (index)}
								{@const pairCard = partyPairs[index]}
								<span class="party-window-slot" class:filled={!!pairCard}>
									{#if pairCard}
										<span class="window-pair">
											<span class="slot-mini">{@render faceArt(pairCard.face, true, index)}</span>
											<i class="slot-heart">♥</i>
											<span class="slot-mini">{@render faceArt(pairCard.face, true, index)}</span>
										</span>
									{/if}
									<span class="party-shutter left"></span>
									<span class="party-shutter right"></span>
								</span>
							{/each}
						</div>
						<div class="party-grid" style={`--cols: ${partyCols};`}>
							{#each party as card, index (partyDeal * 100 + index)}
								<button
									class="party-card"
									class:flipped={card.up || card.matched}
									class:first={partyFirst === index && !card.matched}
									class:matched={card.matched}
									class:wrong={partyWrong.includes(index)}
									type="button"
									data-key={card.key}
									disabled={card.matched || card.up || partyBusy || partyDone}
									aria-label={card.up || card.matched ? faceLabel(card.face) : 'Double doors'}
									onclick={() => flipParty(index)}
								>
									<span class="party-room" aria-hidden="true">
										{@render faceArt(card.face, card.matched, index)}
									</span>
									<span class="party-leaf left" aria-hidden="true"></span>
									<span class="party-leaf right" aria-hidden="true"></span>
								</button>
							{/each}
						</div>
						{#if partyFeedback === 'correct'}
							{@render sparkles()}
							{@render confetti()}
						{/if}
					</div>
				</div>

				<p
					class="feedback"
					class:good={partyFeedback === 'correct'}
					class:retry={partyFeedback === 'wrong'}
					aria-live="polite"
				>
					{partyFeedback === 'correct'
						? m.correctTap()
						: partyFeedback === 'wrong'
							? m.tryAgain()
							: ''}
				</p>
				{#if partyDone && !partyBusy}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextPartyBoard}>
							{partyBoard + 1 >= TOTAL_BOARDS ? 'Finish boards' : 'Next board'}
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
						{doorsFinished ? 'done' : `${doorsBoard + 1} of ${TOTAL_BOARDS} · ${doorsBoardDef.tag}`}
					</dd>
				</div>
				<div>
					<dt>Pairs found</dt>
					<dd>{doorsPairsFound} of {doorsPairsTotal}</dd>
				</div>
				<div>
					<dt>First pick</dt>
					<dd>{doorsFirst !== null ? faceLabel(doors[doorsFirst].face) : '—'}</dd>
				</div>
				<div>
					<dt>Wrong pair</dt>
					<dd>{doorsWrong.length ? pairLabel(doors, doorsWrong) : '—'}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{doorsMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{doorsFinished
							? 'finished'
							: doorsDone
								? 'board complete'
								: doorsBusy
									? 'try again'
									: doorsFeedback === 'correct'
										? 'matched'
										: doorsFirst !== null
											? 'peek one more'
											: 'open two doors'}
					</dd>
				</div>
			</dl>
		{:else if iteration === 'B'}
			<dl class="proto-state">
				<div>
					<dt>Board</dt>
					<dd>
						{bookFinished ? 'done' : `${bookBoard + 1} of ${TOTAL_BOARDS} · ${bookBoardDef.tag}`}
					</dd>
				</div>
				<div>
					<dt>Pairs found</dt>
					<dd>{bookPairsFound} of {bookPairsTotal}</dd>
				</div>
				<div>
					<dt>First pick</dt>
					<dd>{bookFirst !== null ? faceLabel(book[bookFirst].face) : '—'}</dd>
				</div>
				<div>
					<dt>Wrong pair</dt>
					<dd>{bookWrong.length ? pairLabel(book, bookWrong) : '—'}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{bookMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{bookFinished
							? 'finished'
							: bookDone
								? 'board complete'
								: bookBusy
									? 'try again'
									: bookFeedback === 'correct'
										? 'matched'
										: bookFirst !== null
											? 'lift one more'
											: 'lift a flap'}
					</dd>
				</div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div>
					<dt>Board</dt>
					<dd>
						{partyFinished ? 'done' : `${partyBoard + 1} of ${TOTAL_BOARDS} · ${partyBoardDef.tag}`}
					</dd>
				</div>
				<div>
					<dt>Pairs found</dt>
					<dd>{partyPairsFound} of {partyPairsTotal}</dd>
				</div>
				<div>
					<dt>First pick</dt>
					<dd>{partyFirst !== null ? faceLabel(party[partyFirst].face) : '—'}</dd>
				</div>
				<div>
					<dt>Wrong pair</dt>
					<dd>{partyWrong.length ? pairLabel(party, partyWrong) : '—'}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{partyMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{partyFinished
							? 'finished'
							: partyDone
								? 'board complete'
								: partyBusy
									? 'try again'
									: partyFeedback === 'correct'
										? 'matched'
										: partyFirst !== null
											? 'peek one more'
											: 'open two doors'}
					</dd>
				</div>
			</dl>
		{/if}

		<button
			class="btn secondary proto-reset"
			type="button"
			onclick={() => {
				if (iteration === 'A') resetDoors();
				else if (iteration === 'B') resetBook();
				else resetParty();
			}}
		>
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

	.board-done-tag {
		margin: 0 0 0.5rem;
		text-align: center;
		font-weight: 800;
		color: #3f7a43;
		font-size: 0.9rem;
	}

	/* Shared mini stickers + sparks + confetti */
	.slot-mini {
		display: block;
		flex: 0 0 auto;
		width: clamp(0.9rem, 4.2vw, 1.3rem);
		aspect-ratio: 1;
	}
	.slot-mini :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.slot-heart {
		flex: 0 0 auto;
		font-style: normal;
		font-size: 0.6rem;
		line-height: 1;
		color: var(--coral);
	}
	.mini-sparks,
	.sparkle-layer,
	.confetti-layer {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.mini-sparks {
		z-index: 4;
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
	.confetti-bit {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0.5rem;
		height: 0.32rem;
		border-radius: 0.12rem;
		opacity: 0;
		animation: confetti-fall 0.95s ease-out both;
	}

	/* ── A — Storybook cottage ─────────────────────────────────────────────── */
	.cottage-stage {
		max-width: 26rem;
		margin: 0.45rem auto 0;
	}
	.cottage {
		position: relative;
		width: min(100%, 23.8rem);
		margin: 0 auto;
		filter: drop-shadow(0 10px 16px rgba(122, 84, 52, 0.14));
	}
	.cottage-roof {
		position: relative;
		height: 3.9rem;
	}
	.chimney {
		position: absolute;
		right: 17%;
		bottom: 0.35rem;
		width: 1.15rem;
		height: 1.9rem;
		border-radius: 0.25rem 0.25rem 0 0;
		border: 2px solid #c89a62;
		border-bottom: none;
		background: linear-gradient(90deg, #d8a878, #e9c195 45%, #cf9a68);
		z-index: 0;
	}
	.chimney::before {
		content: '';
		position: absolute;
		left: -0.16rem;
		right: -0.16rem;
		top: -0.28rem;
		height: 0.38rem;
		border-radius: 0.25rem;
		background: #b9824f;
		border: 2px solid #9e6c3e;
	}
	.puff {
		position: absolute;
		left: 50%;
		top: -0.95rem;
		width: 0.62rem;
		height: 0.62rem;
		margin-left: -0.31rem;
		border-radius: 50%;
		background: rgba(255, 253, 247, 0.92);
		box-shadow: 0 0 0 1px rgba(214, 186, 150, 0.5);
		opacity: 0;
		animation: puff-rise 3.2s ease-out infinite;
	}
	.puff.p2 {
		width: 0.5rem;
		height: 0.5rem;
		animation-delay: 1.5s;
	}
	.shingles {
		position: absolute;
		inset: 0;
		clip-path: polygon(7% 100%, 50% 0, 93% 100%);
		background:
			repeating-linear-gradient(0deg, transparent 0 11px, rgba(90, 36, 26, 0.14) 11px 13px),
			repeating-linear-gradient(90deg, transparent 0 17px, rgba(90, 36, 26, 0.1) 17px 19px),
			linear-gradient(180deg, #e07a63 0%, #c95a4d 62%, #b64b41 100%);
		filter: drop-shadow(0 3px 0 rgba(110, 50, 36, 0.35));
	}
	.cottage-wall {
		position: relative;
		margin-top: -0.15rem;
		padding: 0.95rem 0.8rem 0.95rem;
		border-radius: 0 0 1.35rem 1.35rem;
		border: 3px solid #e6c48f;
		border-top: none;
		background:
			radial-gradient(circle, rgba(214, 176, 120, 0.3) 0 1.5px, transparent 2px) 0 0 / 1.4rem 1.4rem,
			linear-gradient(180deg, #fff4e0, #fbe8ca);
		box-shadow: inset 0 4px 0 rgba(255, 255, 255, 0.55);
	}
	.cottage-wall::before {
		content: '';
		position: absolute;
		left: -3px;
		right: -3px;
		top: 0;
		height: 0.36rem;
		background: #d9b47c;
		border-radius: 0 0 0.35rem 0.35rem;
	}
	.doors-grid {
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 0.55rem;
	}
	.cottage-door {
		position: relative;
		width: 100%;
		aspect-ratio: 4 / 5;
		padding: 0;
		border: 4px solid #c69358;
		border-radius: 0.7rem 0.7rem 0.5rem 0.5rem;
		background: #f8ead3;
		perspective: 700px;
		overflow: visible;
		cursor: pointer;
		box-shadow: 0 4px 0 rgba(96, 62, 30, 0.18);
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.cottage-door.flipped {
		z-index: 4;
	}
	.door-room {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		border-radius: 0.38rem 0.38rem 0.22rem 0.22rem;
		overflow: hidden;
		background:
			radial-gradient(circle at 50% 45%, #fffdf7 0, rgba(255, 253, 247, 0.42) 55%, transparent 78%),
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.5) 0 6px, transparent 6px 12px),
			linear-gradient(180deg, #f9e6c9 0 76%, #e2bb8a 76% 100%);
	}
	.door-room :global(svg) {
		width: 78%;
		height: 78%;
		display: block;
	}
	.door-leaf {
		position: absolute;
		inset: 0;
		z-index: 2;
		overflow: hidden;
		border-radius: 0.4rem 0.4rem 0.24rem 0.24rem;
		border: 2px solid #b97c16;
		background: linear-gradient(180deg, #f0c271, #d99b45);
		transform-origin: left center;
		transition:
			transform 0.52s cubic-bezier(0.3, 1.08, 0.5, 1),
			opacity 0.24s ease 0.4s;
		box-shadow: inset 0 3px 0 rgba(255, 255, 255, 0.35);
	}
	.cottage-door:nth-child(4n + 2) .door-leaf {
		border-color: #4f7a52;
		background: linear-gradient(180deg, #b9e0a6, #8ac17a);
	}
	.cottage-door:nth-child(4n + 3) .door-leaf {
		border-color: #4f8c9e;
		background: linear-gradient(180deg, #a8e0f2, #7cc0d8);
	}
	.cottage-door:nth-child(4n + 4) .door-leaf {
		border-color: #a95a55;
		background: linear-gradient(180deg, #f8c0ba, #ef9a92);
	}
	.leaf-planks {
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			90deg,
			transparent 0 24%,
			rgba(122, 84, 52, 0.12) 24% 25.5%
		);
	}
	.leaf-arch {
		position: absolute;
		left: 18%;
		right: 18%;
		top: 15%;
		bottom: 24%;
		border-radius: 50% 50% 0.35rem 0.35rem;
		border: 2px solid rgba(255, 255, 255, 0.55);
		background: rgba(255, 255, 255, 0.13);
	}
	.leaf-slot {
		position: absolute;
		left: 50%;
		top: 31%;
		width: 1.6rem;
		height: 0.36rem;
		transform: translateX(-50%);
		border-radius: 0.25rem;
		background: rgba(122, 84, 52, 0.5);
		box-shadow:
			inset 0 1px 1px rgba(0, 0, 0, 0.3),
			0 1px 0 rgba(255, 255, 255, 0.3);
	}
	.leaf-knob {
		position: absolute;
		right: 9%;
		top: 54%;
		width: 0.66rem;
		height: 0.66rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fffdf7, #f4dfb8 55%, #caa25e);
		border: 1.5px solid #a9743d;
		box-shadow: 0 1px 2px rgba(96, 62, 30, 0.35);
	}
	.cottage-door.flipped .door-leaf {
		transform: rotateY(-100deg);
	}
	.cottage-door.matched .door-leaf {
		opacity: 0;
	}
	.cottage-door.first {
		border-color: var(--honey);
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.32),
			0 4px 0 rgba(96, 62, 30, 0.18);
	}
	.cottage-door.matched {
		border-color: #6cab6f;
		box-shadow:
			0 0 0 3px rgba(93, 168, 95, 0.24),
			0 4px 0 rgba(96, 62, 30, 0.18);
	}
	.cottage-door.matched .door-room {
		box-shadow: inset 0 0 0 2px rgba(93, 168, 95, 0.45);
	}
	.cottage-door.matched .door-room :global(svg) {
		animation: sticker-hop 0.55s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.cottage-door.wrong {
		border-color: var(--coral);
		animation: proto-shake 0.45s ease;
	}
	.cottage-door.wrong .door-leaf {
		box-shadow: inset 0 0 0 3px var(--coral);
	}
	.cottage-door.wrong .door-room {
		background: radial-gradient(circle at 50% 45%, #fff6f5, #fbdcd9);
	}
	.cottage-door:disabled {
		cursor: default;
	}
	.garden-shelf {
		display: grid;
		grid-template-columns: repeat(var(--slots), minmax(0, 3.4rem));
		justify-content: center;
		gap: 0.38rem;
		width: 100%;
		max-width: 23.8rem;
		margin: 0.72rem auto 0;
		padding: 0.42rem 0.55rem 0.5rem;
		border-radius: 0.85rem;
		border: 2px solid #a9743d;
		background:
			repeating-linear-gradient(90deg, transparent 0 1.4rem, rgba(96, 62, 30, 0.15) 1.4rem 1.46rem),
			linear-gradient(180deg, #f0c184, #d29a56);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.35),
			0 4px 0 rgba(96, 62, 30, 0.16);
	}
	.garden-slot {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.06rem;
		min-width: 0;
		height: 2.25rem;
		padding: 0.1rem 0.14rem;
		border-radius: 0.5rem;
		border: 2px dashed rgba(255, 253, 247, 0.65);
		background: rgba(122, 84, 52, 0.16);
	}
	.garden-slot.filled {
		border-style: solid;
		border-color: #fffdf7;
		background: #fffdf7;
		box-shadow: 0 0 0 2px rgba(93, 168, 95, 0.4);
		animation: shelf-pop 0.45s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}

	/* ── B — Felt flap board book ──────────────────────────────────────────── */
	.book-stage {
		max-width: 26rem;
		margin: 0.45rem auto 0;
	}
	.book-page {
		position: relative;
		padding: 1.15rem 0.95rem 0.75rem 1.7rem;
		border-radius: 1.4rem;
		border: 3px solid #e3c79c;
		background:
			radial-gradient(circle, rgba(214, 182, 138, 0.28) 0 1.5px, transparent 2px) 0 0 / 1.25rem
				1.25rem,
			linear-gradient(160deg, #fff8e9, #f7ecd7);
		box-shadow:
			0 6px 0 rgba(96, 62, 30, 0.12),
			0 12px 20px rgba(96, 62, 30, 0.12);
	}
	.book-rings {
		position: absolute;
		left: 0.36rem;
		top: 1rem;
		bottom: 1rem;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		width: 0.95rem;
	}
	.book-rings i {
		display: block;
		height: 0.42rem;
		border-radius: 999px;
		border: 2.5px solid #b9a894;
		border-left-color: #fdf9f1;
		background: linear-gradient(90deg, #cfc1ae, #f4ecdf);
		box-shadow:
			0 1px 2px rgba(96, 62, 30, 0.2),
			inset 0 1px 0 rgba(255, 255, 255, 0.6);
	}
	.book-grid {
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 0.66rem;
	}
	.book-card {
		position: relative;
		width: 100%;
		aspect-ratio: 1;
		padding: 0;
		border: none;
		background: transparent;
		perspective: 700px;
		overflow: visible;
		cursor: pointer;
		touch-action: pan-y;
	}
	.book-card.flipped {
		z-index: 4;
	}
	.book-window {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		border-radius: 1.05rem;
		border: 3px solid #ead3ae;
		background: radial-gradient(circle at 50% 45%, #fffefb, #fbf1e0 72%, #f4e2c6);
		overflow: hidden;
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.book-window :global(svg) {
		width: 84%;
		height: 84%;
		display: block;
	}
	.book-card.first .book-window {
		border-color: var(--honey);
		box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.26);
	}
	.book-card.matched .book-window {
		border-color: #6cab6f;
		box-shadow: 0 0 0 3px rgba(93, 168, 95, 0.24);
	}
	.book-card.matched .book-window :global(svg) {
		animation: sticker-hop 0.55s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.book-card.wrong {
		animation: proto-shake 0.45s ease;
	}
	.book-card.wrong .book-window {
		border-color: var(--coral);
		background: radial-gradient(circle at 50% 45%, #fff6f5, #fbdcd9);
	}
	.book-flap {
		position: absolute;
		inset: 0;
		z-index: 2;
		display: grid;
		place-items: center;
		border-radius: 1.05rem;
		border: 2.5px solid rgba(255, 255, 255, 0.5);
		outline: 2px dashed rgba(255, 255, 255, 0.85);
		outline-offset: -0.44rem;
		overflow: visible;
		background:
			radial-gradient(circle, rgba(255, 255, 255, 0.3) 0 1.5px, transparent 2px) 0 0 / 0.7rem 0.7rem,
			linear-gradient(180deg, #ffe08a, #f6c95c);
		box-shadow:
			0 4px 0 rgba(96, 62, 30, 0.18),
			inset 0 -0.3rem 0 rgba(0, 0, 0, 0.05);
		transform-origin: center top;
		transition:
			transform 0.52s cubic-bezier(0.3, 1.18, 0.5, 1),
			opacity 0.24s ease 0.4s;
	}
	.book-card:nth-child(4n + 2) .book-flap {
		background:
			radial-gradient(circle, rgba(255, 255, 255, 0.32) 0 1.5px, transparent 2px) 0 0 / 0.7rem
				0.7rem,
			linear-gradient(180deg, #bce8c5, #8fd1a3);
	}
	.book-card:nth-child(4n + 3) .book-flap {
		background:
			radial-gradient(circle, rgba(255, 255, 255, 0.32) 0 1.5px, transparent 2px) 0 0 / 0.7rem
				0.7rem,
			linear-gradient(180deg, #b9def4, #8bc5e8);
	}
	.book-card:nth-child(4n + 4) .book-flap {
		background:
			radial-gradient(circle, rgba(255, 255, 255, 0.32) 0 1.5px, transparent 2px) 0 0 / 0.7rem
				0.7rem,
			linear-gradient(180deg, #e0cdf5, #c0a2e7);
	}
	.book-motif {
		font-style: normal;
		font-size: 1.2rem;
		line-height: 1;
		color: rgba(255, 255, 255, 0.78);
		text-shadow: 0 1px 0 rgba(122, 84, 52, 0.14);
	}
	.book-ribbon {
		position: absolute;
		left: 50%;
		bottom: -0.62rem;
		width: 1.5rem;
		height: 0.85rem;
		transform: translateX(-50%);
		border-radius: 0.25rem 0.25rem 0.5rem 0.5rem;
		background: linear-gradient(180deg, #fffefa, #f4e8d4);
		border: 2px solid rgba(122, 84, 52, 0.2);
		box-shadow: 0 2px 0 rgba(96, 62, 30, 0.14);
	}
	.book-ribbon::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.56rem;
		height: 0.32rem;
		transform: translate(-50%, -50%);
		border-top: 1.8px solid #c3a982;
		border-bottom: 1.8px solid #c3a982;
		box-sizing: border-box;
	}
	.book-card.flipped .book-flap {
		transform: rotateX(-118deg);
	}
	.book-card.matched .book-flap {
		opacity: 0;
	}
	.book-card.wrong .book-flap {
		box-shadow:
			inset 0 0 0 3px var(--coral),
			0 4px 0 rgba(96, 62, 30, 0.18);
	}
	.book-card:disabled {
		cursor: default;
	}
	.book-footer {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-top: 0.95rem;
		padding-left: 0.15rem;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #b2966f;
	}
	.book-page .board-done-tag {
		margin: 0 0 0.55rem;
	}
	.sticker-album {
		display: grid;
		grid-template-columns: repeat(var(--slots), minmax(0, 3.4rem));
		justify-content: center;
		gap: 0.42rem;
		width: 100%;
		max-width: 21rem;
		margin: 0.82rem auto 0;
		padding: 0.5rem 0.6rem 0.55rem;
		border-radius: 0.95rem;
		border: 2px dashed #d9c3a0;
		background: #fffdf7;
		box-shadow: 0 3px 0 rgba(96, 62, 30, 0.1);
	}
	.album-slot {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.06rem;
		min-width: 0;
		height: 2.25rem;
		padding: 0.1rem 0.14rem;
		border-radius: 0.5rem;
		border: 2px dashed #e3d1b4;
		background: #fbf4e6;
	}
	.album-slot::before {
		content: '';
		position: absolute;
		top: -0.34rem;
		left: 50%;
		width: 1.05rem;
		height: 0.42rem;
		transform: translateX(-50%) rotate(-3deg);
		border-radius: 0.1rem;
		background: rgba(245, 200, 120, 0.78);
		box-shadow: 0 1px 1px rgba(96, 62, 30, 0.12);
	}
	.album-slot.filled {
		border-style: solid;
		border-color: #fffdf7;
		background: #fffdf7;
		box-shadow:
			0 0 0 2px rgba(93, 168, 95, 0.38),
			0 2px 0 rgba(96, 62, 30, 0.1);
		animation: shelf-pop 0.45s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}

	/* ── C — Pop-up pair house ─────────────────────────────────────────────── */
	.party-stage {
		max-width: 26rem;
		margin: 0.45rem auto 0;
	}
	.party-bunting {
		position: relative;
		z-index: 1;
		display: flex;
		justify-content: space-around;
		width: min(100%, 20rem);
		height: 0.95rem;
		margin: 0 auto 0.02rem;
	}
	.party-bunting::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2px;
		border-radius: 2px;
		background: #c9a16b;
	}
	.party-bunting i {
		display: block;
		width: 1.1rem;
		height: 0.95rem;
		margin-top: 1px;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f0958c;
	}
	.party-bunting i:nth-child(5n + 2) {
		background: #f6cd6c;
	}
	.party-bunting i:nth-child(5n + 3) {
		background: #8bc5e8;
	}
	.party-bunting i:nth-child(5n + 4) {
		background: #8fd1a3;
	}
	.party-bunting i:nth-child(5n + 5) {
		background: #c0a2e7;
	}
	.party-house {
		position: relative;
		width: min(100%, 24rem);
		margin: 0.16rem auto 0;
		padding: 0.78rem 0.7rem 1rem;
		border-radius: 1.6rem;
		border: 3px solid #e3b36a;
		background:
			radial-gradient(circle, rgba(255, 255, 255, 0.7) 0 2px, transparent 2.5px) 0 0 / 1.3rem 1.3rem,
			linear-gradient(180deg, #fff6e4, #ffe9c9);
		box-shadow:
			0 6px 0 rgba(96, 62, 30, 0.14),
			0 10px 18px rgba(96, 62, 30, 0.12);
	}
	.party-windows {
		display: grid;
		grid-template-columns: repeat(var(--slots), minmax(0, 3.4rem));
		justify-content: center;
		gap: 0.38rem;
		width: 100%;
		margin: 0 auto 0.7rem;
	}
	.party-window-slot {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		min-width: 0;
		height: 2.4rem;
		padding: 0.1rem 0.14rem;
		border-radius: 0.55rem;
		border: 2px solid #e3b36a;
		background: linear-gradient(180deg, #c7e9fb, #e8f6ff);
		overflow: hidden;
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.6);
		transition:
			border-color 0.2s ease,
			background 0.2s ease;
	}
	.party-window-slot.filled {
		border-color: #6cab6f;
		background: #fffdf7;
		box-shadow: 0 0 0 2px rgba(93, 168, 95, 0.24);
	}
	.window-pair {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.05rem;
		animation: shelf-pop 0.45s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.party-shutter {
		position: absolute;
		top: -2px;
		bottom: -2px;
		z-index: 2;
		width: 52%;
		border: 2px solid #3f8a8f;
		background:
			repeating-linear-gradient(0deg, transparent 0 4px, rgba(96, 62, 30, 0.13) 4px 5.5px),
			linear-gradient(180deg, #8fd0c8, #63b3ad);
		transition: transform 0.42s cubic-bezier(0.3, 1.1, 0.5, 1);
	}
	.party-shutter.left {
		left: -2px;
		border-radius: 0.35rem 0 0 0.35rem;
		transform-origin: left center;
	}
	.party-shutter.right {
		right: -2px;
		border-radius: 0 0.35rem 0.35rem 0;
		transform-origin: right center;
	}
	.party-window-slot.filled .party-shutter.left,
	.party-window-slot.filled .party-shutter.right {
		transform: scaleX(0);
	}
	.party-grid {
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 0.55rem;
	}
	.party-card {
		position: relative;
		width: 100%;
		aspect-ratio: 4 / 4.9;
		padding: 0;
		border: 4px solid #c9584f;
		border-radius: 0.95rem 0.95rem 0.65rem 0.65rem;
		background: #f8ead3;
		perspective: 700px;
		overflow: visible;
		cursor: pointer;
		box-shadow: 0 4px 0 rgba(96, 62, 30, 0.18);
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.party-card:nth-child(4n + 2) {
		border-color: #3f8a8f;
	}
	.party-card:nth-child(4n + 3) {
		border-color: #c58f25;
	}
	.party-card:nth-child(4n + 4) {
		border-color: #8663b3;
	}
	.party-card.flipped {
		z-index: 4;
	}
	.party-room {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		border-radius: 0.55rem 0.55rem 0.35rem 0.35rem;
		overflow: hidden;
		background: radial-gradient(circle at 50% 42%, #fffefb, #fdf0dc 72%, #f7e2c2);
	}
	.party-room :global(svg) {
		width: 82%;
		height: 82%;
		display: block;
	}
	.party-leaf {
		position: absolute;
		top: 0;
		bottom: 0;
		z-index: 2;
		width: 50%;
		overflow: hidden;
		transition:
			transform 0.5s cubic-bezier(0.3, 1.1, 0.5, 1),
			opacity 0.24s ease 0.4s;
	}
	.party-leaf.left {
		left: 0;
		border-radius: 0.55rem 0 0 0.35rem;
		transform-origin: left center;
		background: linear-gradient(180deg, #f0958c, #de6f66);
		box-shadow: inset -2px 0 0 rgba(0, 0, 0, 0.12);
	}
	.party-leaf.right {
		right: 0;
		border-radius: 0 0.55rem 0.35rem 0;
		transform-origin: right center;
		background: linear-gradient(180deg, #f0958c, #de6f66);
		box-shadow: inset 2px 0 0 rgba(0, 0, 0, 0.12);
	}
	.party-card:nth-child(4n + 2) .party-leaf {
		background: linear-gradient(180deg, #7fc9c8, #57a9ad);
	}
	.party-card:nth-child(4n + 3) .party-leaf {
		background: linear-gradient(180deg, #f6cd6c, #e6ae3f);
	}
	.party-card:nth-child(4n + 4) .party-leaf {
		background: linear-gradient(180deg, #c8a7ea, #a985d4);
	}
	.party-leaf::before {
		content: '';
		position: absolute;
		left: 14%;
		right: 14%;
		top: 14%;
		bottom: 22%;
		border-radius: 50% 50% 0.3rem 0.3rem;
		border: 2px solid rgba(255, 255, 255, 0.55);
		background: rgba(255, 255, 255, 0.14);
	}
	.party-leaf::after {
		content: '';
		position: absolute;
		top: 52%;
		width: 0.52rem;
		height: 0.52rem;
		margin-top: -0.26rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fffdf7, #f5dfb3);
		border: 1.5px solid rgba(122, 84, 52, 0.45);
	}
	.party-leaf.left::after {
		right: 8%;
	}
	.party-leaf.right::after {
		left: 8%;
	}
	.party-card.flipped .party-leaf.left {
		transform: rotateY(-100deg);
	}
	.party-card.flipped .party-leaf.right {
		transform: rotateY(100deg);
	}
	.party-card.matched .party-leaf {
		opacity: 0;
	}
	.party-card.first {
		border-color: var(--honey);
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.32),
			0 4px 0 rgba(96, 62, 30, 0.18);
	}
	.party-card.matched {
		border-color: #6cab6f;
		box-shadow:
			0 0 0 3px rgba(93, 168, 95, 0.24),
			0 4px 0 rgba(96, 62, 30, 0.18);
	}
	.party-card.matched .party-room {
		box-shadow: inset 0 0 0 2px rgba(93, 168, 95, 0.42);
	}
	.party-card.matched .party-room :global(svg) {
		animation: sticker-hop 0.55s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.party-card.wrong {
		border-color: var(--coral);
		animation: proto-shake 0.45s ease;
	}
	.party-card.wrong .party-leaf.left,
	.party-card.wrong .party-leaf.right {
		box-shadow: inset 0 0 0 3px var(--coral);
	}
	.party-card.wrong .party-room {
		background: radial-gradient(circle at 50% 42%, #fff6f5, #fbdcd9);
	}
	.party-card:disabled {
		cursor: default;
	}
	.party-house .sparkle-layer {
		z-index: 5;
	}
	.party-house .confetti-layer {
		z-index: 6;
		overflow: hidden;
		border-radius: 1.3rem;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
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
	@keyframes sticker-hop {
		0% {
			scale: 1;
			translate: 0 0;
		}
		45% {
			scale: 1.14;
			translate: 0 -0.35rem;
		}
		100% {
			scale: 1;
			translate: 0 0;
		}
	}
	@keyframes shelf-pop {
		0% {
			scale: 0.3;
			opacity: 0;
		}
		65% {
			scale: 1.1;
			opacity: 1;
		}
		100% {
			scale: 1;
			opacity: 1;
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
	@keyframes confetti-fall {
		0% {
			opacity: 1;
			transform: translate(-50%, -50%) rotate(0deg) scale(0.5);
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) rotate(var(--rot))
				scale(1);
		}
	}
	@keyframes puff-rise {
		0% {
			opacity: 0;
			translate: 0 0;
			scale: 0.6;
		}
		25% {
			opacity: 0.75;
		}
		100% {
			opacity: 0;
			translate: 0.7rem -1.5rem;
			scale: 1.25;
		}
	}

	@media (max-width: 760px) {
		.proto-tabs {
			grid-template-columns: 1fr;
		}
		.proto-work {
			grid-template-columns: 1fr;
		}
		.cottage-wall {
			padding: 0.72rem 0.55rem 0.85rem;
		}
		.cottage-roof {
			height: 3.1rem;
		}
		.doors-grid,
		.party-grid {
			gap: 0.42rem;
		}
		.garden-shelf {
			gap: 0.3rem;
			padding: 0.36rem 0.4rem 0.42rem;
		}
		.garden-slot {
			height: 2.02rem;
			padding: 0.08rem 0.1rem;
		}
		.book-page {
			padding: 1rem 0.72rem 0.68rem 1.35rem;
		}
		.book-rings {
			left: 0.24rem;
			top: 0.9rem;
			bottom: 0.9rem;
			width: 0.8rem;
		}
		.book-rings i {
			height: 0.36rem;
			border-width: 2px;
		}
		.book-grid {
			gap: 0.46rem;
		}
		.sticker-album {
			gap: 0.3rem;
			padding: 0.45rem 0.45rem 0.5rem;
		}
		.album-slot {
			height: 2.02rem;
			padding: 0.08rem 0.1rem;
		}
		.party-house {
			padding: 0.68rem 0.55rem 0.88rem;
		}
		.party-windows {
			gap: 0.3rem;
		}
		.party-window-slot {
			height: 2.15rem;
			padding: 0.08rem 0.1rem;
		}
		.party-leaf::before {
			left: 10%;
			right: 10%;
		}
		.book-ribbon {
			width: 1.2rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.door-leaf,
		.book-flap,
		.party-leaf,
		.party-shutter {
			transition: none;
		}
		.cottage-door.wrong,
		.book-card.wrong,
		.party-card.wrong,
		.cottage-door.matched .door-room :global(svg),
		.book-card.matched .book-window :global(svg),
		.party-card.matched .party-room :global(svg),
		.garden-slot.filled,
		.album-slot.filled,
		.window-pair,
		.puff,
		.spark,
		.confetti-bit {
			animation: none;
		}
		.spark,
		.confetti-bit,
		.mini-sparks,
		.sparkle-layer,
		.confetti-layer {
			display: none;
		}
	}
</style>
