<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Memory redesign, round 1 (mechanics).
	 * Three genuinely different mechanics, switchable by tabs; pure rules live
	 * in `#lib/memory-prototype.js`. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { figurePhrase, type WordLocale } from '#lib/color-shapes.js';
	import { WORDS } from '#lib/letters.js';
	import { jigsawSceneSrc } from '#lib/art/stickers.js';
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
	import StickerFace from '#lib/components/StickerFace.svelte';

	const TOTAL_BOARDS = DEMO_BOARDS.length;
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

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(isPrototypeIterationKey(variant) ? variant : 'A');
	let alive = true;

	// A — Peek-a-boo doors
	let doorsBoard = $state(0);
	let doors = $state<ProtoCard[]>(dealBoard(0, 31));
	let doorsFirst = $state<number | null>(null);
	let doorsBusy = $state(false);
	let doorsWrong = $state<number[]>([]);
	let doorsMisses = $state(0);
	let doorsFeedback = $state<'correct' | 'wrong' | null>(null);
	let doorsFinished = $state(false);
	let doorsTimer: ReturnType<typeof setTimeout> | null = null;

	// B — Bunny's twin
	function makeBunnyDeal(index: number): { cards: ProtoCard[]; target: number | null } {
		const cards = dealBoard(index, 71 + index * 13);
		if (cards.length === 0) return { cards, target: null };
		cards[0] = { ...cards[0], up: true };
		return { cards, target: 0 };
	}
	const bunnyDeal0 = makeBunnyDeal(0);
	let bunnyBoard = $state(0);
	let bunny = $state<ProtoCard[]>(bunnyDeal0.cards);
	let bunnyTarget = $state<number | null>(bunnyDeal0.target);
	let bunnyBusy = $state(false);
	let bunnyWrong = $state<number | null>(null);
	let bunnyMisses = $state(0);
	let bunnyFeedback = $state<'correct' | 'wrong' | null>(null);
	let bunnyFinished = $state(false);
	let bunnyTimer: ReturnType<typeof setTimeout> | null = null;
	let bunnyPickTimer: ReturnType<typeof setTimeout> | null = null;

	// C — Mystery picture
	let mysteryBoard = $state(0);
	let mystery = $state<ProtoCard[]>(dealBoard(0, 113));
	let mysteryFirst = $state<number | null>(null);
	let mysteryBusy = $state(false);
	let mysteryWrong = $state<number[]>([]);
	let mysteryMisses = $state(0);
	let mysteryFeedback = $state<'correct' | 'wrong' | null>(null);
	let mysteryFinished = $state(false);
	let mysteryTimer: ReturnType<typeof setTimeout> | null = null;

	const active = $derived(
		PROTOTYPE_ITERATIONS.find((item) => item.key === iteration) ?? PROTOTYPE_ITERATIONS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/memory', { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	const doorsBoardDef = $derived(DEMO_BOARDS[doorsBoard] ?? DEMO_BOARDS[0]);
	const bunnyBoardDef = $derived(DEMO_BOARDS[bunnyBoard] ?? DEMO_BOARDS[0]);
	const mysteryBoardDef = $derived(DEMO_BOARDS[mysteryBoard] ?? DEMO_BOARDS[0]);

	const doorsCols = $derived(columnsFor(doors.length));
	const bunnyCols = $derived(columnsFor(bunny.length));
	const mysteryCols = $derived(columnsFor(mystery.length));

	const doorsDone = $derived(doors.length > 0 && doors.every((card) => card.matched));
	const bunnyDone = $derived(bunny.length > 0 && bunny.every((card) => card.matched));
	const mysteryDone = $derived(mystery.length > 0 && mystery.every((card) => card.matched));

	function matchedPairs(cards: ProtoCard[]): ProtoCard[] {
		const seen = new Set<string>();
		const out: ProtoCard[] = [];
		for (const card of cards) {
			if (card.matched && !seen.has(card.key)) {
				seen.add(card.key);
				out.push(card);
			}
		}
		return out;
	}
	const doorsPairs = $derived(matchedPairs(doors));
	const doorsPairsFound = $derived(doorsPairs.length);
	const doorsPairsTotal = $derived(doorsBoardDef.faces.length);

	const bunnyPairsFound = $derived(bunny.filter((card) => card.matched).length / 2);
	const bunnyPairsTotal = $derived(bunnyBoardDef.faces.length);
	const bunnyTargetCard = $derived(bunnyTarget !== null ? (bunny[bunnyTarget] ?? null) : null);

	const mysteryPairsFound = $derived(mystery.filter((card) => card.matched).length / 2);
	const mysteryPairsTotal = $derived(mysteryBoardDef.faces.length);
	const mysterySceneSrc = $derived(jigsawSceneSrc(mysteryBoardDef.scene) ?? '');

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

	// ── A — Peek-a-boo doors ────────────────────────────────────────────────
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

	// ── B — Bunny's twin ────────────────────────────────────────────────────
	function clearBunnyTimers(): void {
		if (bunnyTimer) {
			clearTimeout(bunnyTimer);
			bunnyTimer = null;
		}
		if (bunnyPickTimer) {
			clearTimeout(bunnyPickTimer);
			bunnyPickTimer = null;
		}
	}
	function loadBunnyBoard(index: number): void {
		clearBunnyTimers();
		bunnyBoard = index;
		const next = makeBunnyDeal(index);
		bunny = next.cards;
		bunnyTarget = next.target;
		bunnyBusy = false;
		bunnyWrong = null;
		bunnyMisses = 0;
		bunnyFeedback = null;
		bunnyFinished = false;
	}
	function pickNextBunnyTarget(): void {
		const index = bunny.findIndex((card) => !card.matched && !card.up);
		if (index < 0) {
			bunnyTarget = null;
			return;
		}
		bunny = bunny.map((entry, i) => (i === index ? { ...entry, up: true } : entry));
		bunnyTarget = index;
	}
	function flipBunny(index: number): void {
		if (bunnyFinished || bunnyDone || bunnyBusy || bunnyTarget === null) return;
		const card = bunny[index];
		if (!card || card.matched || card.up) return;
		if (bunnyFeedback === 'correct') bunnyFeedback = null;
		bunny = bunny.map((entry, i) => (i === index ? { ...entry, up: true } : entry));
		const targetIdx = bunnyTarget;
		if (card.key === bunny[targetIdx].key) {
			bunny = bunny.map((entry, i) =>
				i === targetIdx || i === index ? { ...entry, up: true, matched: true } : entry
			);
			bunnyTarget = null;
			bunnyFeedback = 'correct';
			bunnyBusy = true;
			if (bunnyPickTimer) clearTimeout(bunnyPickTimer);
			bunnyPickTimer = setTimeout(() => {
				bunnyPickTimer = null;
				if (!alive) return;
				bunnyBusy = false;
				if (!bunny.every((entry) => entry.matched)) pickNextBunnyTarget();
			}, 640);
		} else {
			bunnyBusy = true;
			bunnyWrong = index;
			bunnyFeedback = 'wrong';
			bunnyMisses += 1;
			if (bunnyTimer) clearTimeout(bunnyTimer);
			bunnyTimer = setTimeout(() => {
				bunnyTimer = null;
				if (!alive) return;
				bunny = bunny.map((entry, i) => (i === index ? { ...entry, up: false } : entry));
				bunnyWrong = null;
				bunnyBusy = false;
				bunnyFeedback = null;
			}, 850);
		}
	}
	function nextBunnyBoard(): void {
		if (!bunnyDone || bunnyBusy || bunnyFinished) return;
		if (bunnyBoard + 1 >= TOTAL_BOARDS) {
			clearBunnyTimers();
			bunnyFinished = true;
			return;
		}
		loadBunnyBoard(bunnyBoard + 1);
	}
	function resetBunny(): void {
		loadBunnyBoard(0);
	}

	// ── C — Mystery picture ─────────────────────────────────────────────────
	function clearMysteryTimer(): void {
		if (mysteryTimer) {
			clearTimeout(mysteryTimer);
			mysteryTimer = null;
		}
	}
	function loadMysteryBoard(index: number): void {
		clearMysteryTimer();
		mysteryBoard = index;
		mystery = dealBoard(index, 113 + index * 23);
		mysteryFirst = null;
		mysteryBusy = false;
		mysteryWrong = [];
		mysteryMisses = 0;
		mysteryFeedback = null;
		mysteryFinished = false;
	}
	function flipMystery(index: number): void {
		if (mysteryFinished || mysteryDone || mysteryBusy) return;
		const card = mystery[index];
		if (!card || card.matched || card.up) return;
		if (mysteryFeedback === 'correct') mysteryFeedback = null;
		mystery = mystery.map((entry, i) => (i === index ? { ...entry, up: true } : entry));
		if (mysteryFirst === null) {
			mysteryFirst = index;
			return;
		}
		const first = mysteryFirst;
		const other = mystery[first];
		if (other.key === card.key) {
			mystery = mystery.map((entry, i) =>
				i === first || i === index ? { ...entry, up: true, matched: true } : entry
			);
			mysteryFirst = null;
			mysteryFeedback = 'correct';
		} else {
			mysteryFirst = null;
			mysteryBusy = true;
			mysteryWrong = [first, index];
			mysteryFeedback = 'wrong';
			mysteryMisses += 1;
			clearMysteryTimer();
			mysteryTimer = setTimeout(() => {
				mysteryTimer = null;
				if (!alive) return;
				mystery = mystery.map((entry, i) =>
					i === first || i === index ? { ...entry, up: false } : entry
				);
				mysteryWrong = [];
				mysteryBusy = false;
				mysteryFeedback = null;
			}, 950);
		}
	}
	function nextMysteryBoard(): void {
		if (!mysteryDone || mysteryBusy || mysteryFinished) return;
		if (mysteryBoard + 1 >= TOTAL_BOARDS) {
			clearMysteryTimer();
			mysteryFinished = true;
			return;
		}
		loadMysteryBoard(mysteryBoard + 1);
	}
	function resetMystery(): void {
		loadMysteryBoard(0);
	}

	onDestroy(() => {
		alive = false;
		clearDoorsTimer();
		clearBunnyTimers();
		clearMysteryTimer();
	});
</script>

{#snippet faceArt(face: MemoryFace, happy: boolean, i: number)}
	{#if face.kind === 'fruit'}
		<FruitArt fruit={face.fruit} {happy} {i} />
	{:else}
		<ShapeArt shape={face.shape} color={face.color} {happy} {i} />
	{/if}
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
	<title>Lumi — Memory redesign round 1 (mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.memory_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 1 · not shipped</span>
	<h1>3 redesign mechanics for Memory</h1>
	<p>
		Learning goal: <strong>Flip two cards that match.</strong> Three genuinely different mechanics
		on the same three demo boards (2, 3 and 5 pairs: fruits and shapes), now with the generated
		realistic stickers: <strong>A Peek-a-boo doors</strong> (lift-the-flap playhouse Concentration),
		<strong>B Bunny's twin</strong> (Bunny turns one card face up; flip one hidden card to find its
		twin), <strong>C Mystery picture</strong> (matching pairs fly off to uncover a hidden realistic scene).
		Play all three boards in each, then choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Memory mechanics">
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
					<h2>Playhouse complete!</h2>
					<p>You opened every pair of doors across all {TOTAL_BOARDS} demo boards.</p>
					<button class="btn" type="button" onclick={resetDoors}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {doorsBoard + 1} of {TOTAL_BOARDS} · {doorsBoardDef.tag}</p>
				<h2 class="proto-title">Tap two doors that match.</h2>
				<p class="proto-sub">
					Open two little doors to peek — if the stickers match they pop onto the friends shelf; if
					not, the doors swing shut.
				</p>

				<div class="doors-stage">
					<div class="doors-shelf" aria-hidden="true">
						{#each doorsBoardDef.faces as _face, index (index)}
							{@const pairCard = doorsPairs[index]}
							<span class="shelf-slot" class:filled={!!pairCard}>
								{#if pairCard}
									<span class="shelf-mini">{@render faceArt(pairCard.face, true, index)}</span>
									<i class="shelf-heart">♥</i>
									<span class="shelf-mini">{@render faceArt(pairCard.face, true, index)}</span>
								{/if}
							</span>
						{/each}
					</div>

					<div class="playhouse">
						<div class="playhouse-roof" aria-hidden="true"></div>
						<div class="playhouse-wall">
							{#if doorsDone}
								<p class="board-done-tag">All pairs found!</p>
							{/if}
							<div class="doors-grid" style={`--cols: ${doorsCols};`}>
								{#each doors as card, index (index)}
									<button
										class="door-card"
										class:flipped={card.up || card.matched}
										class:matched={card.matched}
										class:wrong={doorsWrong.includes(index)}
										type="button"
										data-key={card.key}
										disabled={card.matched || doorsBusy || doorsDone}
										aria-label={card.up || card.matched ? faceLabel(card.face) : 'Door'}
										onclick={() => flipDoor(index)}
									>
										<span class="door-inner">
											<span class="door-face door-panel" aria-hidden="true">
												<i class="door-knob"></i>
											</span>
											<span class="door-face door-room" aria-hidden="true">
												{@render faceArt(card.face, card.matched, index)}
											</span>
										</span>
									</button>
								{/each}
							</div>
						</div>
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
			{#if bunnyFinished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Bunny's twins complete!</h2>
					<p>You found every twin for Bunny across all {TOTAL_BOARDS} demo boards.</p>
					<button class="btn" type="button" onclick={resetBunny}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {bunnyBoard + 1} of {TOTAL_BOARDS} · {bunnyBoardDef.tag}</p>
				<h2 class="proto-title">Find Bunny's twin.</h2>
				<p class="proto-sub">
					Bunny has turned one card face up. Flip one hidden card to find its matching twin — then
					Bunny picks the next card.
				</p>

				<div class="bunny-stage">
					<div class="bunny-host">
						<div class="bunny-portrait" aria-hidden="true">
							<StickerFace eyes="happy" mouth="happy" />
						</div>
						<div class="bunny-bubble">
							<span class="bunny-bubble-label">Bunny's card</span>
							<div class="bunny-easel" class:empty={!bunnyTargetCard} aria-hidden="true">
								{#if bunnyTargetCard}
									{@render faceArt(bunnyTargetCard.face, true, 0)}
								{:else}
									<span class="bunny-check">✓</span>
								{/if}
							</div>
						</div>
					</div>

					<div class="bunny-grid" style={`--cols: ${bunnyCols};`}>
						{#each bunny as card, index (index)}
							<button
								class="bunny-card"
								class:flipped={card.up || card.matched}
								class:target={bunnyTarget === index}
								class:matched={card.matched}
								class:wrong={bunnyWrong === index}
								type="button"
								data-key={card.key}
								disabled={card.matched || card.up || bunnyBusy || bunnyDone}
								aria-label={card.up || card.matched ? faceLabel(card.face) : 'Hidden card'}
								onclick={() => flipBunny(index)}
							>
								<span class="bunny-inner">
									<span class="bunny-face bunny-back" aria-hidden="true">
										<i class="bunny-paw"></i>
									</span>
									<span class="bunny-face bunny-front" aria-hidden="true">
										{@render faceArt(card.face, card.matched, index)}
									</span>
								</span>
								{#if bunnyTarget === index}
									<span class="bunny-badge" aria-hidden="true"><i></i></span>
								{/if}
							</button>
						{/each}
					</div>

					<div class="bunny-hearts" aria-hidden="true">
						{#each Array.from({ length: bunnyPairsTotal }) as _, index (index)}
							<span class="bunny-heart" class:filled={index < bunnyPairsFound}>♥</span>
						{/each}
					</div>
				</div>

				<p
					class="feedback"
					class:good={bunnyFeedback === 'correct'}
					class:retry={bunnyFeedback === 'wrong'}
					aria-live="polite"
				>
					{bunnyFeedback === 'correct'
						? m.correctTap()
						: bunnyFeedback === 'wrong'
							? m.tryAgain()
							: ''}
				</p>
				{#if bunnyDone && !bunnyBusy}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextBunnyBoard}>
							{bunnyBoard + 1 >= TOTAL_BOARDS ? 'Finish boards' : 'Next board'}
						</button>
					</div>
				{/if}
			{/if}
		{:else}
			{#if mysteryFinished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Mystery pictures complete!</h2>
					<p>You uncovered every hidden picture across all {TOTAL_BOARDS} demo boards.</p>
					<button class="btn" type="button" onclick={resetMystery}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">
					Board {mysteryBoard + 1} of {TOTAL_BOARDS} · {mysteryBoardDef.tag} · hidden scene: {mysteryBoardDef.scene}
				</p>
				<h2 class="proto-title">Find two matching tiles.</h2>
				<p class="proto-sub">
					Flip two cards to find a pair — every match flies off and uncovers part of the hidden
					picture.
				</p>

				<div class="mystery-stage">
					<div class="mystery-board" class:solved={mysteryDone}>
						<img
							class="mystery-scene"
							src={mysterySceneSrc}
							alt=""
							aria-hidden="true"
							draggable="false"
						/>
						<div class="mystery-grid" style={`--cols: ${mysteryCols};`}>
							{#each mystery as card, index (index)}
								{#if card.matched}
									<span class="mystery-gap" aria-hidden="true"></span>
								{:else}
									<button
										class="mystery-card"
										class:flipped={card.up}
										class:wrong={mysteryWrong.includes(index)}
										type="button"
										data-key={card.key}
										disabled={mysteryBusy || mysteryDone}
										aria-label={card.up ? faceLabel(card.face) : 'Hidden tile'}
										onclick={() => flipMystery(index)}
									>
										<span class="mystery-inner">
											<span class="mystery-face mystery-back" aria-hidden="true">
												<i>★</i>
											</span>
											<span class="mystery-face mystery-front" aria-hidden="true">
												{@render faceArt(card.face, false, index)}
											</span>
										</span>
									</button>
								{/if}
							{/each}
						</div>
						{#if mysteryFeedback === 'correct'}
							{@render sparkles()}
						{/if}
					</div>
				</div>

				<p
					class="feedback"
					class:good={mysteryFeedback === 'correct'}
					class:retry={mysteryFeedback === 'wrong'}
					aria-live="polite"
				>
					{mysteryFeedback === 'correct'
						? m.correctTap()
						: mysteryFeedback === 'wrong'
							? m.tryAgain()
							: ''}
				</p>
				{#if mysteryDone && !mysteryBusy}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextMysteryBoard}>
							{mysteryBoard + 1 >= TOTAL_BOARDS ? 'Finish boards' : 'Next board'}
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
						{bunnyFinished ? 'done' : `${bunnyBoard + 1} of ${TOTAL_BOARDS} · ${bunnyBoardDef.tag}`}
					</dd>
				</div>
				<div>
					<dt>Pairs found</dt>
					<dd>{bunnyPairsFound} of {bunnyPairsTotal}</dd>
				</div>
				<div>
					<dt>Bunny's card</dt>
					<dd>{bunnyTargetCard ? faceLabel(bunnyTargetCard.face) : '—'}</dd>
				</div>
				<div>
					<dt>Flipped card</dt>
					<dd>{bunnyWrong !== null ? faceLabel(bunny[bunnyWrong].face) : '—'}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{bunnyMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{bunnyFinished
							? 'finished'
							: bunnyDone
								? 'board complete'
								: bunnyBusy
									? bunnyFeedback === 'wrong'
										? 'try again'
										: 'next bunny card...'
									: bunnyFeedback === 'correct'
										? 'matched'
										: "find Bunny's twin"}
					</dd>
				</div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div>
					<dt>Board</dt>
					<dd>
						{mysteryFinished
							? 'done'
							: `${mysteryBoard + 1} of ${TOTAL_BOARDS} · ${mysteryBoardDef.tag} · ${mysteryBoardDef.scene}`}
					</dd>
				</div>
				<div>
					<dt>Pairs found</dt>
					<dd>{mysteryPairsFound} of {mysteryPairsTotal}</dd>
				</div>
				<div>
					<dt>First pick</dt>
					<dd>{mysteryFirst !== null ? faceLabel(mystery[mysteryFirst].face) : '—'}</dd>
				</div>
				<div>
					<dt>Wrong pair</dt>
					<dd>{mysteryWrong.length ? pairLabel(mystery, mysteryWrong) : '—'}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{mysteryMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{mysteryFinished
							? 'finished'
							: mysteryDone
								? 'picture complete'
								: mysteryBusy
									? 'try again'
									: mysteryFeedback === 'correct'
										? 'matched'
										: mysteryFirst !== null
											? 'pick one more'
											: 'pick two tiles'}
					</dd>
				</div>
			</dl>
		{/if}

		<button
			class="btn secondary proto-reset"
			type="button"
			onclick={() => {
				if (iteration === 'A') resetDoors();
				else if (iteration === 'B') resetBunny();
				else resetMystery();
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

	/* Shared sparkles */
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

	/* ── A — Peek-a-boo doors ──────────────────────────────────────────────── */
	.doors-stage {
		max-width: 25rem;
		margin: 0.45rem auto 0;
	}
	.doors-shelf {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		min-height: 3.1rem;
		width: fit-content;
		max-width: 100%;
		margin: 0 auto 0.55rem;
		padding: 0.28rem 0.5rem;
		border-radius: 0.7rem;
		border: 2px solid #a9743d;
		background: linear-gradient(180deg, #f0c184, #d29a56);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.35),
			0 4px 0 rgba(96, 62, 30, 0.16);
		overflow-x: auto;
	}
	.shelf-slot {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.08rem;
		min-width: 2.85rem;
		height: 2.3rem;
		padding: 0.1rem 0.2rem;
		border-radius: 0.5rem;
		border: 2px dashed rgba(255, 253, 247, 0.6);
		background: rgba(255, 253, 247, 0.16);
	}
	.shelf-slot.filled {
		border-style: solid;
		border-color: #fffdf7;
		background: #fffdf7;
		box-shadow: 0 0 0 2px rgba(93, 168, 95, 0.4);
		animation: shelf-pop 0.45s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.shelf-mini {
		display: block;
		width: 1.5rem;
		height: 1.5rem;
	}
	.shelf-mini :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.shelf-heart {
		font-style: normal;
		font-size: 0.66rem;
		line-height: 1;
		color: var(--coral);
	}
	.playhouse {
		width: min(100%, 23rem);
		margin: 0 auto;
		filter: drop-shadow(0 10px 16px rgba(122, 84, 52, 0.14));
	}
	.playhouse-roof {
		height: 2.8rem;
		background: linear-gradient(180deg, #f07d73, #d9564e);
		clip-path: polygon(10% 100%, 50% 0, 90% 100%);
	}
	.playhouse-wall {
		margin-top: -0.2rem;
		padding: 0.85rem 0.75rem 0.95rem;
		border-radius: 0 0 1.4rem 1.4rem;
		border: 3px solid #e6b877;
		border-top: none;
		background:
			radial-gradient(circle, rgba(255, 255, 255, 0.55) 0 2px, transparent 2.5px) 0 0 / 1.5rem
				1.5rem,
			linear-gradient(180deg, #fff3dd, #ffe7c4);
		box-shadow: inset 0 4px 0 rgba(255, 255, 255, 0.5);
	}
	.board-done-tag {
		margin: -0.1rem 0 0.5rem;
		text-align: center;
		font-weight: 800;
		color: #3f7a43;
		font-size: 0.9rem;
	}
	.doors-grid {
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 0.55rem;
	}
	.door-card {
		position: relative;
		width: 100%;
		aspect-ratio: 4 / 4.6;
		padding: 0;
		border: none;
		background: transparent;
		perspective: 700px;
		cursor: pointer;
	}
	.door-inner {
		position: relative;
		display: block;
		width: 100%;
		height: 100%;
		transform-style: preserve-3d;
		transition: transform 0.5s cubic-bezier(0.3, 1.15, 0.5, 1);
	}
	.door-card.flipped .door-inner {
		transform: rotateY(180deg);
	}
	.door-face {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		border-radius: 0.8rem;
		overflow: hidden;
		backface-visibility: hidden;
		-webkit-backface-visibility: hidden;
	}
	.door-panel {
		border: 3px solid #b97c16;
		background: linear-gradient(180deg, #ffd66b, #f2b23a);
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.4),
			0 4px 0 rgba(96, 62, 30, 0.2);
	}
	.door-card:nth-child(4n + 2) .door-panel {
		border-color: #4f8c9e;
		background: linear-gradient(180deg, #a8e0f2, #7cc4dc);
	}
	.door-card:nth-child(4n + 3) .door-panel {
		border-color: #4f7a52;
		background: linear-gradient(180deg, #b9e3a4, #8ac879);
	}
	.door-card:nth-child(4n + 4) .door-panel {
		border-color: #a95a55;
		background: linear-gradient(180deg, #f8c0ba, #ef9a92);
	}
	.door-panel::before {
		content: '';
		position: absolute;
		inset: 16%;
		border-radius: 0.45rem;
		border: 2px solid rgba(255, 255, 255, 0.55);
		box-shadow: inset 0 0 0 2px rgba(122, 84, 52, 0.12);
	}
	.door-knob {
		position: absolute;
		right: 12%;
		top: 50%;
		width: 0.62rem;
		height: 0.62rem;
		margin-top: -0.31rem;
		border-radius: 50%;
		border: 2px solid #b97c16;
		background: radial-gradient(circle at 35% 30%, #fffdf7, #f3dfb8);
		box-shadow: 0 1px 2px rgba(96, 62, 30, 0.3);
	}
	.door-room {
		transform: rotateY(180deg);
		border: 3px solid #e3b36a;
		padding: 0.22rem;
		background: radial-gradient(circle at 50% 42%, #fffefb, #fbf1e0 72%, #f4e2c6);
	}
	.door-room :global(svg) {
		width: 88%;
		height: 88%;
		display: block;
	}
	.door-card.matched .door-room {
		border-color: var(--leaf);
		box-shadow:
			0 0 0 4px rgba(93, 168, 95, 0.26),
			0 0 0 8px rgba(255, 253, 247, 0.5);
		animation: door-pop 0.45s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.door-card.wrong .door-room {
		border-color: var(--coral);
		background: radial-gradient(circle at 50% 42%, #fff6f5, #fbdcd9);
		animation: proto-shake 0.45s ease;
	}
	.door-card:disabled {
		cursor: default;
	}

	/* ── B — Bunny's twin ──────────────────────────────────────────────────── */
	.bunny-stage {
		max-width: 27rem;
		margin: 0.45rem auto 0;
	}
	.bunny-host {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.85rem;
		margin: 0 auto 0.7rem;
	}
	.bunny-portrait {
		flex: 0 0 auto;
		width: 4.7rem;
	}
	.bunny-portrait :global(.sticker-face) {
		width: 100%;
	}
	.bunny-bubble {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.32rem 0.55rem 0.32rem 0.75rem;
		border-radius: 1.1rem;
		border: 2px solid #e3b36a;
		background: #fffdf7;
		box-shadow: 0 3px 0 rgba(122, 84, 52, 0.12);
	}
	.bunny-bubble::before {
		content: '';
		position: absolute;
		left: -0.52rem;
		top: 50%;
		width: 0.85rem;
		height: 0.85rem;
		transform: translateY(-50%) rotate(45deg);
		border-left: 2px solid #e3b36a;
		border-bottom: 2px solid #e3b36a;
		background: #fffdf7;
		border-radius: 0 0 0 0.2rem;
	}
	.bunny-bubble-label {
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ink-soft);
		white-space: nowrap;
	}
	.bunny-easel {
		display: grid;
		place-items: center;
		width: 3.9rem;
		height: 3.9rem;
		padding: 0.2rem;
		border-radius: 0.8rem;
		border: 3px solid var(--honey);
		background: #fff8eb;
		box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.22);
	}
	.bunny-easel :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.bunny-easel.empty {
		border-style: dashed;
		border-color: #b9a58f;
		box-shadow: none;
	}
	.bunny-check {
		font-size: 1.4rem;
		font-weight: 800;
		color: var(--leaf);
	}
	.bunny-grid {
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 0.55rem;
		width: min(100%, 23rem);
		margin: 0 auto;
	}
	.bunny-card {
		position: relative;
		width: 100%;
		aspect-ratio: 1;
		padding: 0;
		border: none;
		background: transparent;
		perspective: 700px;
		cursor: pointer;
	}
	.bunny-inner {
		position: relative;
		display: block;
		width: 100%;
		height: 100%;
		transform-style: preserve-3d;
		transition: transform 0.45s cubic-bezier(0.3, 1.15, 0.5, 1);
	}
	.bunny-card.flipped .bunny-inner {
		transform: rotateY(180deg);
	}
	.bunny-face {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		border-radius: 1rem;
		overflow: hidden;
		backface-visibility: hidden;
		-webkit-backface-visibility: hidden;
	}
	.bunny-back {
		border: 3px solid #b98bc9;
		background:
			radial-gradient(circle, rgba(255, 255, 255, 0.55) 0 2px, transparent 2.5px) 0 0 / 1rem 1rem,
			linear-gradient(145deg, #f3e6ff, #dcc7f5);
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.5),
			0 4px 0 rgba(96, 62, 30, 0.16);
	}
	.bunny-paw {
		position: relative;
		display: block;
		width: 1.15rem;
		height: 0.95rem;
		border-radius: 50%;
		background: rgba(255, 253, 247, 0.92);
	}
	.bunny-paw::before {
		content: '';
		position: absolute;
		left: 0.12rem;
		top: -0.34rem;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: rgba(255, 253, 247, 0.92);
		box-shadow:
			0.4rem -0.26rem 0 rgba(255, 253, 247, 0.92),
			0.74rem 0 0 rgba(255, 253, 247, 0.92);
	}
	.bunny-front {
		transform: rotateY(180deg);
		border: 3px solid #e3b36a;
		padding: 0.22rem;
		background: radial-gradient(circle at 50% 42%, #fffefb, #fbf1e0 72%, #f4e2c6);
	}
	.bunny-front :global(svg) {
		width: 86%;
		height: 86%;
		display: block;
	}
	.bunny-card.target .bunny-front {
		border-color: var(--honey);
		box-shadow: 0 0 0 4px rgba(245, 166, 35, 0.32);
	}
	.bunny-card.matched .bunny-front {
		border-color: var(--leaf);
		background: #fffefb;
		box-shadow: 0 0 0 4px rgba(93, 168, 95, 0.26);
		animation: door-pop 0.42s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.bunny-card.wrong .bunny-front {
		border-color: var(--coral);
		background: radial-gradient(circle at 50% 42%, #fff6f5, #fbdcd9);
		animation: proto-shake 0.45s ease;
	}
	.bunny-card:disabled {
		cursor: default;
	}
	.bunny-badge {
		position: absolute;
		top: -0.72rem;
		left: 50%;
		width: 1.5rem;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 999px;
		border: 2px solid #fffdf7;
		background: var(--honey);
		box-shadow: 0 2px 0 rgba(122, 84, 52, 0.18);
		z-index: 3;
	}
	.bunny-badge::before,
	.bunny-badge::after {
		content: '';
		position: absolute;
		top: -0.55rem;
		width: 0.42rem;
		height: 0.78rem;
		border-radius: 999px;
		border: 2px solid #fffdf7;
		border-bottom: none;
		background: #f7c35c;
		z-index: -1;
	}
	.bunny-badge::before {
		left: 0.08rem;
		transform: rotate(-14deg);
	}
	.bunny-badge::after {
		right: 0.08rem;
		transform: rotate(14deg);
	}
	.bunny-badge i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.36rem;
		height: 0.3rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: #fffdf7;
	}
	.bunny-hearts {
		display: flex;
		justify-content: center;
		gap: 0.35rem;
		margin: 0.75rem auto 0;
	}
	.bunny-heart {
		font-style: normal;
		font-size: 1.05rem;
		line-height: 1;
		color: #e5d3c4;
		transition:
			color 0.2s ease,
			scale 0.2s ease;
	}
	.bunny-heart.filled {
		color: var(--coral);
		scale: 1.14;
	}

	/* ── C — Mystery picture ───────────────────────────────────────────────── */
	.mystery-stage {
		max-width: 27rem;
		margin: 0.45rem auto 0;
	}
	.mystery-board {
		position: relative;
		width: min(100%, 23.5rem);
		margin: 0 auto;
		border-radius: 1.4rem;
		border: 3px solid #d8b482;
		overflow: hidden;
		background: #cdeeff;
		box-shadow:
			0 6px 0 rgba(96, 62, 30, 0.14),
			0 10px 18px rgba(96, 62, 30, 0.12);
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.mystery-board.solved {
		border-color: #6cab6f;
		box-shadow:
			0 0 0 5px rgba(93, 168, 95, 0.22),
			0 6px 0 rgba(96, 62, 30, 0.14);
	}
	.mystery-scene {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.mystery-grid {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 0.36rem;
		padding: 0.42rem;
	}
	.mystery-gap {
		display: block;
		width: 100%;
		aspect-ratio: 1;
		border-radius: 0.9rem;
	}
	.mystery-card {
		position: relative;
		width: 100%;
		aspect-ratio: 1;
		padding: 0;
		border: none;
		background: transparent;
		perspective: 700px;
		cursor: pointer;
	}
	.mystery-inner {
		position: relative;
		display: block;
		width: 100%;
		height: 100%;
		transform-style: preserve-3d;
		transition: transform 0.45s cubic-bezier(0.3, 1.15, 0.5, 1);
	}
	.mystery-card.flipped .mystery-inner {
		transform: rotateY(180deg);
	}
	.mystery-face {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		border-radius: 1rem;
		overflow: hidden;
		backface-visibility: hidden;
		-webkit-backface-visibility: hidden;
	}
	.mystery-back {
		border: 3px solid #fffdf7;
		background: radial-gradient(circle at 30% 24%, #ffe6c7, #f6c78e 70%, #eab06f);
		box-shadow:
			inset 0 0 0 3px rgba(255, 253, 247, 0.55),
			0 3px 0 rgba(96, 62, 30, 0.18);
	}
	.mystery-back i {
		font-style: normal;
		font-size: 1.2rem;
		color: #fffdf7;
		text-shadow: 0 1px 0 rgba(169, 116, 61, 0.5);
	}
	.mystery-front {
		transform: rotateY(180deg);
		border: 3px solid #fffdf7;
		padding: 0.2rem;
		background: radial-gradient(circle at 50% 42%, #fffefb, #fbf1e0 72%, #f4e2c6);
		box-shadow: 0 3px 0 rgba(96, 62, 30, 0.18);
	}
	.mystery-front :global(svg) {
		width: 88%;
		height: 88%;
		display: block;
	}
	.mystery-card.wrong .mystery-front {
		border-color: var(--coral);
		background: radial-gradient(circle at 50% 42%, #fff6f5, #fbdcd9);
		animation: proto-shake 0.45s ease;
	}
	.mystery-card:disabled {
		cursor: default;
	}
	.mystery-board .sparkle-layer {
		z-index: 5;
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
	@keyframes door-pop {
		0% {
			scale: 1;
		}
		55% {
			scale: 1.07;
		}
		100% {
			scale: 1;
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

	@media (max-width: 760px) {
		.proto-tabs {
			grid-template-columns: 1fr;
		}
		.proto-work {
			grid-template-columns: 1fr;
		}
		.doors-grid,
		.bunny-grid {
			gap: 0.42rem;
		}
		.shelf-slot {
			min-width: 2.45rem;
			height: 2rem;
		}
		.shelf-mini {
			width: 1.28rem;
			height: 1.28rem;
		}
		.bunny-portrait {
			width: 4rem;
		}
		.bunny-easel {
			width: 3.4rem;
			height: 3.4rem;
		}
		.mystery-grid {
			gap: 0.28rem;
			padding: 0.32rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.door-inner,
		.bunny-inner,
		.mystery-inner {
			transition: none;
		}
		.door-card.matched .door-room,
		.door-card.wrong .door-room,
		.bunny-card.matched .bunny-front,
		.bunny-card.wrong .bunny-front,
		.mystery-card.wrong .mystery-front,
		.shelf-slot.filled,
		.spark {
			animation: none;
		}
		.sparkle-layer {
			display: none;
		}
	}
</style>
