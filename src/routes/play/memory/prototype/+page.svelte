<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Memory redesign, round 3 (Storybook cottage refinements).
	 * Three fresh interaction + sticker/UI variations of the chosen Storybook cottage
	 * motif; pure rules live in `#lib/memory-prototype.js`. Never merged.
	 */
	import { onDestroy, tick } from 'svelte';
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
		dollhouseColumns,
		isPrototypeIterationKey,
		type MemoryFace,
		type ProtoCard,
		type PrototypeIterationKey
	} from '#lib/memory-prototype.js';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import ShapeArt from '#lib/components/ShapeArt.svelte';

	const TOTAL_BOARDS = DEMO_BOARDS.length;
	const MINI_SPARKS = [
		{ x: '-1.9rem', y: '-1.5rem', r: '-30deg' },
		{ x: '1.7rem', y: '-1.7rem', r: '25deg' },
		{ x: '-1.8rem', y: '1.2rem', r: '15deg' },
		{ x: '1.9rem', y: '1rem', r: '-20deg' },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg' }
	] as const;

	interface Flight {
		id: number;
		face: MemoryFace;
		x: number;
		y: number;
		dx: number;
		dy: number;
		delay: number;
	}

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(isPrototypeIterationKey(variant) ? variant : 'A');
	let alive = true;

	// ── A — Golden afternoon cottage ─────────────────────────────────────────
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
	let flights = $state<Flight[]>([]);
	let flightSeq = 0;
	const flightTimers = new Set<ReturnType<typeof setTimeout>>();
	let cottageStage = $state<HTMLDivElement | undefined>();

	// ── B — Swing-door cottage ───────────────────────────────────────────────
	let swingBoard = $state(0);
	let swing = $state<ProtoCard[]>(dealBoard(0, 53));
	let swingFirst = $state<number | null>(null);
	let swingBusy = $state(false);
	let swingWrong = $state<number[]>([]);
	let swingMisses = $state(0);
	let swingFeedback = $state<'correct' | 'wrong' | null>(null);
	let swingFinished = $state(false);
	let swingOrder = $state<string[]>([]);
	let swingDeal = $state(0);
	let swingTimer: ReturnType<typeof setTimeout> | null = null;
	let swingDrag = $state<{
		index: number;
		pointerId: number;
		startX: number;
		width: number;
		angle: number;
		moved: boolean;
	} | null>(null);
	let suppressSwingClick = false;
	let suppressSwingClickTimer: ReturnType<typeof setTimeout> | null = null;

	// ── C — Two-storey dollhouse ─────────────────────────────────────────────
	let dollBoard = $state(0);
	let doll = $state<ProtoCard[]>(dealBoard(0, 67));
	let dollFirst = $state<number | null>(null);
	let dollBusy = $state(false);
	let dollWrong = $state<number[]>([]);
	let dollMisses = $state(0);
	let dollFeedback = $state<'correct' | 'wrong' | null>(null);
	let dollFinished = $state(false);
	let dollOrder = $state<string[]>([]);
	let dollDeal = $state(0);
	let dollTimer: ReturnType<typeof setTimeout> | null = null;

	const active = $derived(
		PROTOTYPE_ITERATIONS.find((item) => item.key === iteration) ?? PROTOTYPE_ITERATIONS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/memory', { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	const doorsBoardDef = $derived(DEMO_BOARDS[doorsBoard] ?? DEMO_BOARDS[0]);
	const swingBoardDef = $derived(DEMO_BOARDS[swingBoard] ?? DEMO_BOARDS[0]);
	const dollBoardDef = $derived(DEMO_BOARDS[dollBoard] ?? DEMO_BOARDS[0]);

	const doorsCols = $derived(columnsFor(doors.length));
	const swingCols = $derived(columnsFor(swing.length));
	const dollCols = $derived(dollhouseColumns(dollBoardDef.faces.length));

	const doorsDone = $derived(doors.length > 0 && doors.every((card) => card.matched));
	const swingDone = $derived(swing.length > 0 && swing.every((card) => card.matched));
	const dollDone = $derived(doll.length > 0 && doll.every((card) => card.matched));
	const dollFloors = $derived([doll.slice(0, dollCols), doll.slice(dollCols, dollCols * 2)]);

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

	const swingPairs = $derived(pairCardsFrom(swing, swingOrder));
	const swingPairsFound = $derived(swingPairs.length);
	const swingPairsTotal = $derived(swingBoardDef.faces.length);

	const dollPairs = $derived(pairCardsFrom(doll, dollOrder));
	const dollPairsFound = $derived(dollPairs.length);
	const dollPairsTotal = $derived(dollBoardDef.faces.length);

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

	// ── A — Golden afternoon cottage ─────────────────────────────────────────
	function clearDoorsTimer(): void {
		if (doorsTimer) {
			clearTimeout(doorsTimer);
			doorsTimer = null;
		}
	}
	function clearFlights(): void {
		for (const timer of flightTimers) clearTimeout(timer);
		flightTimers.clear();
		flights = [];
	}
	function loadDoorsBoard(index: number): void {
		clearDoorsTimer();
		clearFlights();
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
	async function launchFlights(
		firstIdx: number,
		secondIdx: number,
		face: MemoryFace,
		slotIndex: number
	): Promise<void> {
		const dealAtStart = doorsDeal;
		await tick();
		if (!alive || dealAtStart !== doorsDeal || !cottageStage) return;
		const stage = cottageStage;
		const slot = stage.querySelector<HTMLElement>(`.garden-slot[data-slot="${slotIndex}"]`);
		if (!slot) return;
		const stageRect = stage.getBoundingClientRect();
		const slotRect = slot.getBoundingClientRect();
		const tx = slotRect.left + slotRect.width / 2 - stageRect.left;
		const ty = slotRect.top + slotRect.height / 2 - stageRect.top;
		const doorEls = stage.querySelectorAll<HTMLElement>('.cottage-door');
		const added: Flight[] = [];
		[firstIdx, secondIdx].forEach((cardIdx, n) => {
			const room = doorEls[cardIdx]?.querySelector<HTMLElement>('.door-room');
			if (!room) return;
			const rect = room.getBoundingClientRect();
			const sx = rect.left + rect.width / 2 - stageRect.left;
			const sy = rect.top + rect.height / 2 - stageRect.top;
			added.push({
				id: ++flightSeq,
				face,
				x: sx,
				y: sy,
				dx: tx - sx,
				dy: ty - sy,
				delay: n * 85
			});
		});
		if (!added.length) return;
		flights = [...flights, ...added];
		const ids = new Set(added.map((f) => f.id));
		const timer = setTimeout(() => {
			flightTimers.delete(timer);
			if (!alive) return;
			flights = flights.filter((f) => !ids.has(f.id));
		}, 900);
		flightTimers.add(timer);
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
			void launchFlights(first, index, card.face, doorsOrder.length - 1);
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
			clearFlights();
			doorsFinished = true;
			return;
		}
		loadDoorsBoard(doorsBoard + 1);
	}
	function resetDoors(): void {
		loadDoorsBoard(0);
	}

	// ── B — Swing-door cottage ───────────────────────────────────────────────
	function clearSwingTimer(): void {
		if (swingTimer) {
			clearTimeout(swingTimer);
			swingTimer = null;
		}
	}
	function clearSwingClickSuppress(): void {
		suppressSwingClick = false;
		if (suppressSwingClickTimer) {
			clearTimeout(suppressSwingClickTimer);
			suppressSwingClickTimer = null;
		}
	}
	function loadSwingBoard(index: number): void {
		clearSwingTimer();
		clearSwingClickSuppress();
		swingDrag = null;
		swingBoard = index;
		swing = dealBoard(index, 53 + index * 17);
		swingFirst = null;
		swingBusy = false;
		swingWrong = [];
		swingMisses = 0;
		swingFeedback = null;
		swingFinished = false;
		swingOrder = [];
		swingDeal += 1;
	}
	function flipSwing(index: number): void {
		if (swingFinished || swingDone || swingBusy) return;
		const card = swing[index];
		if (!card || card.matched || card.up) return;
		if (swingFeedback === 'correct') swingFeedback = null;
		swing = swing.map((entry, i) => (i === index ? { ...entry, up: true } : entry));
		if (swingFirst === null) {
			swingFirst = index;
			return;
		}
		const first = swingFirst;
		const other = swing[first];
		if (other.key === card.key) {
			swing = swing.map((entry, i) =>
				i === first || i === index ? { ...entry, up: true, matched: true } : entry
			);
			swingFirst = null;
			swingFeedback = 'correct';
			swingOrder = [...swingOrder, card.key];
		} else {
			swingFirst = null;
			swingBusy = true;
			swingWrong = [first, index];
			swingFeedback = 'wrong';
			swingMisses += 1;
			clearSwingTimer();
			swingTimer = setTimeout(() => {
				swingTimer = null;
				if (!alive) return;
				swing = swing.map((entry, i) =>
					i === first || i === index ? { ...entry, up: false } : entry
				);
				swingWrong = [];
				swingBusy = false;
				swingFeedback = null;
			}, 950);
		}
	}
	function startSwing(e: PointerEvent, index: number): void {
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		if (swingFinished || swingDone || swingBusy) return;
		const card = swing[index];
		if (!card || card.matched || card.up) return;
		const target = e.currentTarget;
		const width = target instanceof HTMLElement ? target.getBoundingClientRect().width : 120;
		swingDrag = {
			index,
			pointerId: e.pointerId,
			startX: e.clientX,
			width,
			angle: 0,
			moved: false
		};
		if (target instanceof HTMLElement) {
			try {
				target.setPointerCapture(e.pointerId);
			} catch {
				// pointer capture is a progressive enhancement
			}
		}
	}
	function moveSwing(e: PointerEvent): void {
		if (!swingDrag || swingDrag.pointerId !== e.pointerId) return;
		const dx = e.clientX - swingDrag.startX;
		const moved = swingDrag.moved || Math.abs(dx) >= 6;
		const progress = Math.max(0, Math.min(1, dx / (swingDrag.width * 0.6)));
		const angle = moved ? Math.round(progress * 100) : 0;
		swingDrag = { ...swingDrag, moved, angle };
	}
	function suppressNextSwingClick(): void {
		suppressSwingClick = true;
		if (suppressSwingClickTimer) clearTimeout(suppressSwingClickTimer);
		suppressSwingClickTimer = setTimeout(() => {
			suppressSwingClickTimer = null;
			suppressSwingClick = false;
		}, 60);
	}
	function endSwing(e: PointerEvent): void {
		if (!swingDrag || swingDrag.pointerId !== e.pointerId) return;
		const drag = swingDrag;
		swingDrag = null;
		const dx = e.clientX - drag.startX;
		if (!drag.moved && Math.abs(dx) < 6) return; // plain tap: let click flip it
		suppressNextSwingClick();
		const progress = dx / (drag.width * 0.6);
		if (progress >= 0.42) flipSwing(drag.index);
	}
	function cancelSwing(e: PointerEvent): void {
		if (swingDrag && swingDrag.pointerId === e.pointerId) swingDrag = null;
	}
	function tapSwing(index: number): void {
		if (suppressSwingClick) {
			clearSwingClickSuppress();
			return;
		}
		flipSwing(index);
	}
	function nextSwingBoard(): void {
		if (!swingDone || swingBusy || swingFinished) return;
		if (swingBoard + 1 >= TOTAL_BOARDS) {
			clearSwingTimer();
			swingFinished = true;
			return;
		}
		loadSwingBoard(swingBoard + 1);
	}
	function resetSwing(): void {
		loadSwingBoard(0);
	}

	// ── C — Two-storey dollhouse ─────────────────────────────────────────────
	function clearDollTimer(): void {
		if (dollTimer) {
			clearTimeout(dollTimer);
			dollTimer = null;
		}
	}
	function loadDollBoard(index: number): void {
		clearDollTimer();
		dollBoard = index;
		doll = dealBoard(index, 67 + index * 13);
		dollFirst = null;
		dollBusy = false;
		dollWrong = [];
		dollMisses = 0;
		dollFeedback = null;
		dollFinished = false;
		dollOrder = [];
		dollDeal += 1;
	}
	function flipDoll(index: number): void {
		if (dollFinished || dollDone || dollBusy) return;
		const card = doll[index];
		if (!card || card.matched || card.up) return;
		if (dollFeedback === 'correct') dollFeedback = null;
		doll = doll.map((entry, i) => (i === index ? { ...entry, up: true } : entry));
		if (dollFirst === null) {
			dollFirst = index;
			return;
		}
		const first = dollFirst;
		const other = doll[first];
		if (other.key === card.key) {
			doll = doll.map((entry, i) =>
				i === first || i === index ? { ...entry, up: true, matched: true } : entry
			);
			dollFirst = null;
			dollFeedback = 'correct';
			dollOrder = [...dollOrder, card.key];
		} else {
			dollFirst = null;
			dollBusy = true;
			dollWrong = [first, index];
			dollFeedback = 'wrong';
			dollMisses += 1;
			clearDollTimer();
			dollTimer = setTimeout(() => {
				dollTimer = null;
				if (!alive) return;
				doll = doll.map((entry, i) =>
					i === first || i === index ? { ...entry, up: false } : entry
				);
				dollWrong = [];
				dollBusy = false;
				dollFeedback = null;
			}, 950);
		}
	}
	function nextDollBoard(): void {
		if (!dollDone || dollBusy || dollFinished) return;
		if (dollBoard + 1 >= TOTAL_BOARDS) {
			clearDollTimer();
			dollFinished = true;
			return;
		}
		loadDollBoard(dollBoard + 1);
	}
	function resetDoll(): void {
		loadDollBoard(0);
	}

	onDestroy(() => {
		alive = false;
		clearDoorsTimer();
		clearFlights();
		clearSwingTimer();
		clearSwingClickSuppress();
		clearDollTimer();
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

{#snippet sharedDoorContents(card: ProtoCard, index: number)}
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
{/snippet}

<svelte:head>
	<title>Lumi — Memory redesign round 3 (Storybook cottage refinements)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.memory_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 3 · not shipped</span>
	<h1>Storybook cottage — 3 refinements</h1>
	<p>
		Learning goal: <strong>Flip two cards that match.</strong> You picked
		<strong>Storybook cottage</strong>
		and asked to iterate again. Three fresh interaction + sticker/UI variations on the same three demo
		boards (2, 3 and 5 pairs of realistic fruit and shape stickers):
		<strong>A Golden afternoon cottage</strong>
		(a sunny hillside scene, picket-fence garden shelf, and matched stickers that fly out of their doors
		in an arc into their slot), <strong>B Swing-door cottage</strong> (brick-and-slate cottage with
		brass hinges: drag a wooden door right to swing it open live on its hinges, or tap) and
		<strong>C Two-storey dollhouse</strong>
		(doors across upper and lower floors; matched pairs peep out of roof dormers as curtains part). Play
		all three boards in each, then choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Storybook cottage refinements">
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
					<h2>Golden afternoon cottage complete!</h2>
					<p>
						You opened every pair of doors and filled the garden shelf across all {TOTAL_BOARDS} demo
						boards.
					</p>
					<button class="btn" type="button" onclick={resetDoors}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {doorsBoard + 1} of {TOTAL_BOARDS} · {doorsBoardDef.tag}</p>
				<h2 class="proto-title">Open two doors that match.</h2>
				<p class="proto-sub">
					Tap two little wooden doors in the golden afternoon cottage — a matching pair hops out and
					flies into the picket-fence shelf below.
				</p>

				<div class="cottage-stage" bind:this={cottageStage}>
					<div class="cottage-scene">
						<span class="scene-sun" aria-hidden="true"></span>
						<span class="scene-cloud c1" aria-hidden="true"></span>
						<span class="scene-cloud c2" aria-hidden="true"></span>
						<span class="scene-hills" aria-hidden="true"></span>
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
											class="painted-door cottage-door"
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
											{@render sharedDoorContents(card, index)}
										</button>
									{/each}
								</div>
							</div>
						</div>
						<div class="shelf-wrap">
							<span class="picket-fence" aria-hidden="true">
								{#each Array.from({ length: 11 }, (_, i) => i) as picket (picket)}
									<i></i>
								{/each}
							</span>
							<div class="garden-shelf" style={`--slots: ${doorsPairsTotal};`} aria-hidden="true">
								{#each Array.from({ length: doorsPairsTotal }, (_, i) => i) as index (index)}
									{@const pairCard = doorsPairs[index]}
									<span class="garden-slot" class:filled={!!pairCard} data-slot={index}>
										{#if pairCard}
											<span class="slot-mini">{@render faceArt(pairCard.face, true, index)}</span>
											<i class="slot-heart">♥</i>
											<span class="slot-mini">{@render faceArt(pairCard.face, true, index)}</span>
										{/if}
									</span>
								{/each}
							</div>
						</div>
					</div>

					{#each flights as flight (flight.id)}
						<span
							class="flight-sticker"
							style={`left:${flight.x}px; top:${flight.y}px; --dx:${flight.dx}px; --dy:${flight.dy}px; --delay:${flight.delay}ms;`}
							aria-hidden="true"
						>
							<span class="flight-inner">{@render faceArt(flight.face, false, 0)}</span>
						</span>
					{/each}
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
			{#if swingFinished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Swing-door cottage complete!</h2>
					<p>You swung every pair of doors open across all {TOTAL_BOARDS} demo boards.</p>
					<button class="btn" type="button" onclick={resetSwing}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {swingBoard + 1} of {TOTAL_BOARDS} · {swingBoardDef.tag}</p>
				<h2 class="proto-title">Swing a door open to peek.</h2>
				<p class="proto-sub">
					Drag a wooden door to the right to swing it open on its hinges — or just tap it — and find
					two matching stickers. A mismatch turns coral and swings shut.
				</p>

				<div class="swing-stage">
					<div class="swing-mat">
						<div class="cottage swing-cottage">
							<div class="cottage-roof" aria-hidden="true">
								<span class="chimney"><i class="puff p1"></i><i class="puff p2"></i></span>
								<span class="shingles"></span>
							</div>
							<div class="cottage-wall">
								{#if swingDone}
									<p class="board-done-tag">All pairs found!</p>
								{/if}
								<div class="doors-grid" style={`--cols: ${swingCols};`}>
									{#each swing as card, index (swingDeal * 100 + index)}
										<button
											class="painted-door swing-door"
											class:flipped={card.up || card.matched}
											class:first={swingFirst === index && !card.matched}
											class:matched={card.matched}
											class:wrong={swingWrong.includes(index)}
											class:swinging={swingDrag?.index === index}
											type="button"
											data-key={card.key}
											disabled={card.matched || card.up || swingBusy || swingDone}
											aria-label={card.up || card.matched ? faceLabel(card.face) : 'Wooden door'}
											onpointerdown={(e) => startSwing(e, index)}
											onpointermove={moveSwing}
											onpointerup={endSwing}
											onpointercancel={cancelSwing}
											onclick={() => tapSwing(index)}
										>
											<span class="door-room" aria-hidden="true">
												{@render faceArt(card.face, card.matched, index)}
												{#if card.matched}{@render miniSparks()}{/if}
											</span>
											<span
												class="door-leaf"
												style={swingDrag?.index === index
													? `transform: rotateY(-${swingDrag.angle}deg); transition: none;`
													: undefined}
												aria-hidden="true"
											>
												<i class="leaf-planks"></i>
												<i class="leaf-arch"></i>
												<i class="leaf-slot"></i>
												<i class="leaf-hinge top"></i>
												<i class="leaf-hinge bottom"></i>
												<i class="leaf-knob"></i>
											</span>
										</button>
									{/each}
								</div>
							</div>
						</div>

						<div class="garden-shelf" style={`--slots: ${swingPairsTotal};`} aria-hidden="true">
							{#each Array.from({ length: swingPairsTotal }, (_, i) => i) as index (index)}
								{@const pairCard = swingPairs[index]}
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
				</div>

				<p
					class="feedback"
					class:good={swingFeedback === 'correct'}
					class:retry={swingFeedback === 'wrong'}
					aria-live="polite"
				>
					{swingFeedback === 'correct'
						? m.correctTap()
						: swingFeedback === 'wrong'
							? m.tryAgain()
							: ''}
				</p>
				{#if swingDone && !swingBusy}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextSwingBoard}>
							{swingBoard + 1 >= TOTAL_BOARDS ? 'Finish boards' : 'Next board'}
						</button>
					</div>
				{/if}
			{/if}
		{:else}
			{#if dollFinished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Dollhouse complete!</h2>
					<p>
						You opened every pair of doors and lit every dormer window across all {TOTAL_BOARDS} demo
						boards.
					</p>
					<button class="btn" type="button" onclick={resetDoll}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {dollBoard + 1} of {TOTAL_BOARDS} · {dollBoardDef.tag}</p>
				<h2 class="proto-title">Open two doors across the dollhouse.</h2>
				<p class="proto-sub">
					Tap two little doors on either floor — a matching pair peeps out from a roof dormer as its
					curtains part.
				</p>

				<div class="dollhouse-stage">
					<div class="dollhouse">
						<div class="dh-roof" aria-hidden="true">
							<span class="dh-chimney"><i class="puff p1"></i><i class="puff p2"></i></span>
							<span class="dh-shingles"></span>
							<div class="dh-dormers" style={`--slots: ${dollPairsTotal};`}>
								{#each Array.from({ length: dollPairsTotal }, (_, i) => i) as index (index)}
									{@const pairCard = dollPairs[index]}
									<span class="dh-dormer" class:filled={!!pairCard}>
										<span class="dormer-window">
											{#if pairCard}
												<span class="window-pair">
													<span class="slot-mini">
														{@render faceArt(pairCard.face, true, index)}
													</span>
													<i class="slot-heart">♥</i>
													<span class="slot-mini">
														{@render faceArt(pairCard.face, true, index)}
													</span>
												</span>
											{/if}
											<i class="dormer-curtain left"></i>
											<i class="dormer-curtain right"></i>
										</span>
										<span class="dormer-roof"></span>
									</span>
								{/each}
							</div>
						</div>
						<div class="dh-body">
							{#if dollDone}
								<p class="board-done-tag">All pairs found!</p>
							{/if}
							{#each dollFloors as floor, floorIdx (floorIdx)}
								{#if floorIdx > 0}
									<div class="dh-band" aria-hidden="true"></div>
								{/if}
								<div class="dh-floor">
									<div class="dh-grid" style={`--cols: ${dollCols};`}>
										{#each floor as card, col (dollDeal * 100 + floorIdx * 10 + col)}
											{@const index = floorIdx * dollCols + col}
											<button
												class="painted-door doll-door"
												class:flipped={card.up || card.matched}
												class:first={dollFirst === index && !card.matched}
												class:matched={card.matched}
												class:wrong={dollWrong.includes(index)}
												type="button"
												data-key={card.key}
												data-index={index}
												disabled={card.matched || card.up || dollBusy || dollDone}
												aria-label={card.up || card.matched
													? faceLabel(card.face)
													: 'Dollhouse door'}
												onclick={() => flipDoll(index)}
											>
												{@render sharedDoorContents(card, index)}
											</button>
										{/each}
									</div>
								</div>
							{/each}
						</div>
					</div>
				</div>

				<p
					class="feedback"
					class:good={dollFeedback === 'correct'}
					class:retry={dollFeedback === 'wrong'}
					aria-live="polite"
				>
					{dollFeedback === 'correct'
						? m.correctTap()
						: dollFeedback === 'wrong'
							? m.tryAgain()
							: ''}
				</p>
				{#if dollDone && !dollBusy}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextDollBoard}>
							{dollBoard + 1 >= TOTAL_BOARDS ? 'Finish boards' : 'Next board'}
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
						{swingFinished ? 'done' : `${swingBoard + 1} of ${TOTAL_BOARDS} · ${swingBoardDef.tag}`}
					</dd>
				</div>
				<div>
					<dt>Pairs found</dt>
					<dd>{swingPairsFound} of {swingPairsTotal}</dd>
				</div>
				<div>
					<dt>First pick</dt>
					<dd>{swingFirst !== null ? faceLabel(swing[swingFirst].face) : '—'}</dd>
				</div>
				<div>
					<dt>Wrong pair</dt>
					<dd>{swingWrong.length ? pairLabel(swing, swingWrong) : '—'}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{swingMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{swingFinished
							? 'finished'
							: swingDone
								? 'board complete'
								: swingBusy
									? 'try again'
									: swingFeedback === 'correct'
										? 'matched'
										: swingFirst !== null
											? 'peek one more'
											: 'swing a door open'}
					</dd>
				</div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div>
					<dt>Board</dt>
					<dd>
						{dollFinished ? 'done' : `${dollBoard + 1} of ${TOTAL_BOARDS} · ${dollBoardDef.tag}`}
					</dd>
				</div>
				<div>
					<dt>Pairs found</dt>
					<dd>{dollPairsFound} of {dollPairsTotal}</dd>
				</div>
				<div>
					<dt>First pick</dt>
					<dd>{dollFirst !== null ? faceLabel(doll[dollFirst].face) : '—'}</dd>
				</div>
				<div>
					<dt>Wrong pair</dt>
					<dd>{dollWrong.length ? pairLabel(doll, dollWrong) : '—'}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{dollMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{dollFinished
							? 'finished'
							: dollDone
								? 'board complete'
								: dollBusy
									? 'try again'
									: dollFeedback === 'correct'
										? 'matched'
										: dollFirst !== null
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
				else if (iteration === 'B') resetSwing();
				else resetDoll();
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

	/* Shared collection slots, sparks and sticker helpers */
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
	.mini-sparks {
		position: absolute;
		inset: 0;
		pointer-events: none;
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

	/* ── Shared cottage + painted door chrome (A, B and C doors) ───────────── */
	.cottage {
		position: relative;
		width: min(100%, 23.8rem);
		margin: 0 auto;
		filter: drop-shadow(0 10px 16px rgba(122, 84, 52, 0.16));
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
	.painted-door {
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
	.painted-door.flipped {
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
	.painted-door:nth-child(4n + 2) .door-leaf {
		border-color: #4f7a52;
		background: linear-gradient(180deg, #b9e0a6, #8ac17a);
	}
	.painted-door:nth-child(4n + 3) .door-leaf {
		border-color: #4f8c9e;
		background: linear-gradient(180deg, #a8e0f2, #7cc0d8);
	}
	.painted-door:nth-child(4n + 4) .door-leaf {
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
	.painted-door.flipped .door-leaf {
		transform: rotateY(-100deg);
	}
	.painted-door.matched .door-leaf {
		opacity: 0;
	}
	.painted-door.first {
		border-color: var(--honey);
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.32),
			0 4px 0 rgba(96, 62, 30, 0.18);
	}
	.painted-door.matched {
		border-color: #6cab6f;
		box-shadow:
			0 0 0 3px rgba(93, 168, 95, 0.24),
			0 4px 0 rgba(96, 62, 30, 0.18);
	}
	.painted-door.matched .door-room {
		box-shadow: inset 0 0 0 2px rgba(93, 168, 95, 0.45);
	}
	.painted-door.matched .door-room :global(svg) {
		animation: sticker-hop 0.55s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.painted-door.wrong {
		border-color: var(--coral);
		animation: proto-shake 0.45s ease;
	}
	.painted-door.wrong .door-leaf {
		box-shadow: inset 0 0 0 3px var(--coral);
	}
	.painted-door.wrong .door-room {
		background: radial-gradient(circle at 50% 45%, #fff6f5, #fbdcd9);
	}
	.painted-door:disabled {
		cursor: default;
	}

	.garden-shelf {
		display: grid;
		grid-template-columns: repeat(var(--slots), minmax(0, 3.4rem));
		justify-content: center;
		gap: 0.38rem;
		width: 100%;
		max-width: 23.8rem;
		margin: 0 auto;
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
	.cottage-scene .garden-slot.filled {
		border-style: solid;
		border-color: #fffdf7;
		background: #fffdf7;
		box-shadow: 0 0 0 2px rgba(93, 168, 95, 0.4);
		animation: shelf-pop 0.45s cubic-bezier(0.34, 1.5, 0.64, 1) 0.5s both;
	}
	.swing-mat .garden-slot.filled {
		border-style: solid;
		border-color: #fffdf7;
		background: #fffdf7;
		box-shadow: 0 0 0 2px rgba(93, 168, 95, 0.4);
		animation: shelf-pop 0.45s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}

	/* ── A — Golden afternoon cottage ──────────────────────────────────────── */
	.cottage-stage {
		position: relative;
		max-width: 26.5rem;
		margin: 0.45rem auto 0;
	}
	.cottage-scene {
		position: relative;
		overflow: hidden;
		padding: 0.85rem 0.85rem 0.8rem;
		border-radius: 1.5rem;
		border: 3px solid #cfe6ef;
		background: linear-gradient(180deg, #b7e2fb 0%, #e4f4fd 44%, #f2f9ea 68%);
		box-shadow:
			0 6px 0 rgba(96, 62, 30, 0.1),
			0 12px 20px rgba(96, 62, 30, 0.1);
	}
	.scene-sun {
		position: absolute;
		top: 0.85rem;
		left: 1rem;
		z-index: 0;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 38%, #fff8cc, #ffe06a 60%, #f6c33c);
		box-shadow:
			0 0 0 0.5rem rgba(255, 224, 106, 0.26),
			0 0 1.3rem rgba(255, 214, 92, 0.5);
	}
	.scene-cloud {
		position: absolute;
		z-index: 0;
		width: 3.1rem;
		height: 0.92rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.92);
		box-shadow: 0 0.45rem 0 -0.05rem rgba(255, 255, 255, 0.92);
		animation: cloud-drift 9s ease-in-out infinite alternate;
	}
	.scene-cloud::before {
		content: '';
		position: absolute;
		left: 0.55rem;
		top: -0.6rem;
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.94);
	}
	.scene-cloud::after {
		content: '';
		position: absolute;
		right: 0.55rem;
		top: -0.42rem;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.94);
	}
	.scene-cloud.c1 {
		top: 1.15rem;
		right: 17%;
	}
	.scene-cloud.c2 {
		top: 2.4rem;
		right: 3%;
		scale: 0.7;
		opacity: 0.82;
		animation-delay: -3.5s;
	}
	.scene-hills {
		position: absolute;
		left: -4%;
		right: -4%;
		bottom: -0.5rem;
		height: 44%;
		z-index: 0;
		background:
			radial-gradient(95% 120% at 20% 100%, #b6e09d 0 70%, transparent 71%),
			radial-gradient(85% 115% at 78% 100%, #a2d78b 0 70%, transparent 71%),
			linear-gradient(180deg, #b1df99, #8fc97d);
	}
	.cottage-scene .cottage {
		position: relative;
		z-index: 1;
	}
	.shelf-wrap {
		position: relative;
		z-index: 1;
		max-width: 24.4rem;
		margin: 0.8rem auto 0;
		padding-top: 0.78rem;
	}
	.picket-fence {
		position: absolute;
		left: 1.5%;
		right: 1.5%;
		bottom: 0.1rem;
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		height: 4.1rem;
		z-index: 0;
	}
	.picket-fence::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 1.35rem;
		height: 0.3rem;
		border-radius: 0.15rem;
		background: #ead9bd;
		box-shadow: 0 1px 0 rgba(96, 62, 30, 0.12);
	}
	.picket-fence i {
		position: relative;
		z-index: 1;
		display: block;
		width: 0.58rem;
		height: 4.1rem;
		border-radius: 0.3rem 0.3rem 0 0;
		border: 1.5px solid #d9c4a2;
		border-bottom: none;
		background: linear-gradient(180deg, #fffdf7, #f1e4cf);
		box-shadow: 0 1px 0 rgba(96, 62, 30, 0.08);
	}
	.cottage-scene .garden-shelf {
		position: relative;
		z-index: 1;
		max-width: 21rem;
	}
	.flight-sticker {
		position: absolute;
		z-index: 8;
		width: 2.35rem;
		height: 2.35rem;
		margin: -1.175rem 0 0 -1.175rem;
		pointer-events: none;
		animation: flight-move 0.62s cubic-bezier(0.3, 0.72, 0.45, 1) var(--delay) both;
	}
	.flight-inner {
		display: block;
		width: 100%;
		height: 100%;
		animation: flight-arc 0.62s ease-in-out var(--delay) both;
	}
	.flight-inner :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}

	/* ── B — Swing-door cottage ────────────────────────────────────────────── */
	.swing-stage {
		max-width: 26rem;
		margin: 0.45rem auto 0;
	}
	.swing-mat {
		padding: 0.9rem 0.85rem 0.95rem;
		border-radius: 1.5rem;
		border: 3px solid #e3d2b8;
		background:
			radial-gradient(circle, rgba(190, 160, 120, 0.22) 0 1.5px, transparent 2px) 0 0 / 1.25rem
				1.25rem,
			linear-gradient(180deg, #fdf6e9, #f4e9d4);
		box-shadow:
			0 6px 0 rgba(96, 62, 30, 0.1),
			0 12px 20px rgba(96, 62, 30, 0.1);
	}
	.swing-mat .chimney {
		right: 13%;
	}
	.swing-cottage .shingles {
		clip-path: polygon(7% 100%, 50% 0, 93% 100%);
		background:
			repeating-linear-gradient(0deg, transparent 0 11px, rgba(30, 50, 62, 0.16) 11px 13px),
			repeating-linear-gradient(90deg, transparent 0 17px, rgba(30, 50, 62, 0.12) 17px 19px),
			linear-gradient(180deg, #86b2c1 0%, #648f9f 62%, #4f7a8a 100%);
		filter: drop-shadow(0 3px 0 rgba(42, 68, 78, 0.35));
	}
	.swing-cottage .cottage-roof {
		height: 4.1rem;
	}
	.swing-cottage .chimney {
		border-color: #b5866a;
		background: linear-gradient(90deg, #c49272, #e0b596 45%, #b98666);
	}
	.swing-cottage .cottage-wall {
		padding: 0.95rem 0.8rem 1rem;
		border-color: #dfb888;
		background:
			repeating-linear-gradient(0deg, transparent 0 14px, rgba(190, 148, 104, 0.2) 14px 16px),
			repeating-linear-gradient(90deg, transparent 0 28px, rgba(190, 148, 104, 0.16) 28px 30px),
			linear-gradient(180deg, #fff6e8, #f7e3c8);
		box-shadow: inset 0 4px 0 rgba(255, 255, 255, 0.5);
	}
	.swing-door {
		touch-action: pan-y;
	}
	.leaf-hinge {
		position: absolute;
		left: 0;
		width: 26%;
		height: 0.36rem;
		border-radius: 0 0.2rem 0.2rem 0;
		border: 1px solid #a9743d;
		background: linear-gradient(180deg, #f6df9b, #cfa14f);
		box-shadow: 0 1px 2px rgba(96, 62, 30, 0.25);
		z-index: 1;
	}
	.leaf-hinge.top {
		top: 19%;
	}
	.leaf-hinge.bottom {
		bottom: 21%;
	}
	.swing-door.swinging {
		cursor: grabbing;
	}
	.swing-mat .garden-shelf {
		max-width: 22rem;
		margin-top: 0.8rem;
		border-color: #8a5f36;
		background:
			repeating-linear-gradient(90deg, transparent 0 1.4rem, rgba(60, 40, 24, 0.16) 1.4rem 1.46rem),
			linear-gradient(180deg, #d9ae7d, #b98b5c);
	}

	/* ── C — Two-storey dollhouse ──────────────────────────────────────────── */
	.dollhouse-stage {
		max-width: 27rem;
		margin: 0.45rem auto 0;
	}
	.dollhouse {
		position: relative;
		width: min(100%, 24.6rem);
		margin: 0 auto;
		filter: drop-shadow(0 10px 16px rgba(122, 84, 52, 0.14));
	}
	.dh-roof {
		position: relative;
		height: 6.1rem;
	}
	.dh-chimney {
		position: absolute;
		right: 12%;
		bottom: 0.9rem;
		width: 1.05rem;
		height: 1.85rem;
		border-radius: 0.22rem 0.22rem 0 0;
		border: 2px solid #c89a62;
		border-bottom: none;
		background: linear-gradient(90deg, #d8a878, #e9c195 45%, #cf9a68);
		z-index: 0;
	}
	.dh-chimney::before {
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
	.dh-shingles {
		position: absolute;
		inset: 0;
		clip-path: polygon(2% 100%, 50% 0, 98% 100%);
		background:
			repeating-linear-gradient(0deg, transparent 0 10px, rgba(90, 36, 26, 0.14) 10px 12px),
			repeating-linear-gradient(90deg, transparent 0 16px, rgba(90, 36, 26, 0.1) 16px 18px),
			linear-gradient(180deg, #e07a63 0%, #c95a4d 62%, #b64b41 100%);
		filter: drop-shadow(0 3px 0 rgba(110, 50, 36, 0.35));
	}
	.dh-dormers {
		position: absolute;
		left: 15%;
		right: 15%;
		bottom: 0.22rem;
		z-index: 2;
		display: grid;
		grid-template-columns: repeat(var(--slots), minmax(0, 2.75rem));
		justify-content: center;
		gap: 0.3rem;
	}
	.dh-dormer {
		position: relative;
		display: block;
		height: 2.35rem;
		padding-top: 0.78rem;
	}
	.dormer-window {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		height: 1.57rem;
		border-radius: 0.32rem;
		border: 2px solid #e3b36a;
		background: linear-gradient(180deg, #fff7e2, #ffe9c2);
		overflow: hidden;
		box-shadow: 0 2px 0 rgba(96, 62, 30, 0.12);
		transition:
			border-color 0.2s ease,
			background 0.2s ease;
	}
	.dh-dormer.filled .dormer-window {
		border-color: #6cab6f;
		background: #fffdf7;
		box-shadow: 0 0 0 2px rgba(93, 168, 95, 0.22);
	}
	.dormer-window .slot-mini {
		width: clamp(0.78rem, 3.3vw, 1.05rem);
	}
	.dormer-window .slot-heart {
		font-size: 0.5rem;
	}
	.window-pair {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.04rem;
		animation: shelf-pop 0.45s cubic-bezier(0.34, 1.5, 0.64, 1) 0.12s both;
	}
	.dormer-curtain {
		position: absolute;
		top: 0;
		bottom: 0;
		z-index: 2;
		width: 50%;
		background: repeating-linear-gradient(90deg, #fffdf7 0 4px, #f1ddc2 4px 8px);
		transition: transform 0.42s cubic-bezier(0.3, 1.1, 0.5, 1);
	}
	.dormer-curtain.left {
		left: 0;
		transform-origin: left center;
		box-shadow: inset -1px 0 0 rgba(122, 84, 52, 0.15);
	}
	.dormer-curtain.right {
		right: 0;
		transform-origin: right center;
		box-shadow: inset 1px 0 0 rgba(122, 84, 52, 0.15);
	}
	.dh-dormer.filled .dormer-curtain.left,
	.dh-dormer.filled .dormer-curtain.right {
		transform: scaleX(0);
	}
	.dormer-roof {
		position: absolute;
		top: 0;
		left: -9%;
		right: -9%;
		z-index: 3;
		height: 0.9rem;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		background: linear-gradient(180deg, #e9937d, #cf6f5a);
		filter: drop-shadow(0 1px 0 rgba(110, 50, 36, 0.3));
	}
	.dh-body {
		position: relative;
		margin-top: -0.15rem;
		padding: 0.3rem 0.5rem 0.45rem;
		border-radius: 0 0 1.25rem 1.25rem;
		border: 3px solid #e6c48f;
		border-top: none;
		background:
			radial-gradient(circle, rgba(214, 176, 120, 0.26) 0 1.5px, transparent 2px) 0 0 / 1.4rem
				1.4rem,
			linear-gradient(180deg, #fff5e2, #fbe8cb);
		box-shadow: inset 0 4px 0 rgba(255, 255, 255, 0.55);
	}
	.dh-body .board-done-tag {
		margin: 0.35rem 0 0.1rem;
	}
	.dh-floor {
		padding: 0.55rem 0.25rem;
	}
	.dh-band {
		position: relative;
		z-index: 1;
		height: 0.68rem;
		margin: 0 -0.1rem;
		border-radius: 0.3rem;
		border: 2px solid #b4834c;
		background: repeating-linear-gradient(90deg, #eac088 0 0.55rem, #d29c5d 0.55rem 1.1rem);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.35),
			0 2px 0 rgba(96, 62, 30, 0.1);
	}
	.dh-grid {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 0.52rem;
	}
	.doll-door {
		aspect-ratio: 4 / 4.7;
		border-width: 3px;
		border-radius: 0.6rem 0.6rem 0.42rem 0.42rem;
		box-shadow: 0 3px 0 rgba(96, 62, 30, 0.18);
	}
	.doll-door .door-room {
		border-radius: 0.32rem 0.32rem 0.22rem 0.22rem;
	}
	.doll-door .door-room :global(svg) {
		width: 82%;
		height: 82%;
	}
	.doll-door .door-leaf {
		border-width: 1.5px;
		border-radius: 0.34rem 0.34rem 0.22rem 0.22rem;
	}
	.doll-door .leaf-arch {
		left: 16%;
		right: 16%;
		top: 14%;
		bottom: 22%;
		border-width: 1.5px;
	}
	.doll-door .leaf-slot {
		width: 1.05rem;
		height: 0.28rem;
	}
	.doll-door .leaf-knob {
		width: 0.52rem;
		height: 0.52rem;
		border-width: 1px;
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
	@keyframes cloud-drift {
		0% {
			translate: -0.35rem 0;
		}
		100% {
			translate: 0.35rem 0.1rem;
		}
	}
	@keyframes flight-move {
		0% {
			transform: translate(0, 0) scale(1);
			opacity: 0;
		}
		12% {
			opacity: 1;
		}
		82% {
			opacity: 1;
		}
		100% {
			transform: translate(var(--dx), var(--dy)) scale(0.8);
			opacity: 0;
		}
	}
	@keyframes flight-arc {
		0%,
		100% {
			translate: 0 0;
			scale: 1;
		}
		45% {
			translate: 0 -1.7rem;
			scale: 1.12;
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
		.swing-cottage .cottage-roof {
			height: 3.35rem;
		}
		.doors-grid {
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
		.cottage-scene {
			padding: 0.75rem 0.6rem 0.7rem;
			border-radius: 1.3rem;
		}
		.shelf-wrap {
			margin-top: 0.72rem;
			padding-top: 0.65rem;
		}
		.picket-fence {
			height: 3.6rem;
			bottom: 0.08rem;
		}
		.picket-fence::before {
			bottom: 1.15rem;
		}
		.picket-fence i {
			width: 0.48rem;
			height: 3.6rem;
		}
		.scene-sun {
			top: 0.65rem;
			left: 0.7rem;
			width: 1.8rem;
			height: 1.8rem;
		}
		.scene-cloud.c1 {
			top: 0.9rem;
			right: 14%;
			scale: 0.85;
		}
		.scene-cloud.c2 {
			top: 2rem;
			right: 0%;
			scale: 0.6;
		}
		.swing-mat {
			padding: 0.75rem 0.6rem 0.8rem;
			border-radius: 1.3rem;
		}
		.dollhouse {
			width: 100%;
		}
		.dh-roof {
			height: 5.3rem;
		}
		.dh-body {
			padding: 0.22rem 0.32rem 0.36rem;
		}
		.dh-floor {
			padding: 0.44rem 0.16rem;
		}
		.dh-grid {
			gap: 0.36rem;
		}
		.doll-door {
			border-width: 2.5px;
		}
		.doll-door .leaf-knob {
			width: 0.46rem;
			height: 0.46rem;
		}
		.dh-band {
			height: 0.58rem;
		}
		.dormer-window .slot-heart {
			font-size: 0.44rem;
		}
		.dh-dormers {
			left: 14%;
			right: 14%;
			gap: 0.24rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.door-leaf,
		.dormer-curtain {
			transition: none;
		}
		.painted-door.wrong,
		.painted-door.matched .door-room :global(svg),
		.window-pair,
		.cottage-scene .garden-slot.filled,
		.swing-mat .garden-slot.filled,
		.puff,
		.scene-cloud,
		.spark,
		.flight-sticker,
		.flight-inner {
			animation: none;
		}
		.spark,
		.mini-sparks,
		.flight-sticker {
			display: none;
		}
		.cottage-scene .garden-slot.filled {
			opacity: 1;
			scale: 1;
		}
		.dormer-curtain {
			display: none;
		}
	}
</style>
