<script lang="ts">
	/**
	 * Memory — Storybook cottage (Golden afternoon cottage).
	 * Every level is one board: tap two little wooden doors of the sunny
	 * hillside cottage to find matching realistic stickers. A matching pair
	 * hops and flies along an arc into the picket-fence garden shelf below;
	 * a mismatch wobbles coral, plays a soft blip and swings shut.
	 */
	import { onDestroy, tick } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { figurePhrase, type WordLocale } from '#lib/color-shapes.js';
	import { WORDS } from '#lib/letters.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_MEMORY_LEVEL,
		dealMemory,
		faceKey,
		getMemoryLevel,
		memoryColumns,
		memoryShelfColumns,
		type MemoryFace
	} from '#lib/memory.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import ShapeArt from '#lib/components/ShapeArt.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import { playSfx } from '#lib/sound.js';

	interface Card {
		face: MemoryFace;
		key: string;
		up: boolean;
		matched: boolean;
	}

	interface Flight {
		id: number;
		face: MemoryFace;
		x: number;
		y: number;
		dx: number;
		dy: number;
		delay: number;
	}

	const IDLE_MS = 20000;
	const WRONG_MS = 950;
	const MINI_SPARKS = [
		{ x: '-1.9rem', y: '-1.5rem', r: '-30deg' },
		{ x: '1.7rem', y: '-1.7rem', r: '25deg' },
		{ x: '-1.8rem', y: '1.2rem', r: '15deg' },
		{ x: '1.9rem', y: '1rem', r: '-20deg' },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg' }
	] as const;

	let cards = $state<Card[]>([]);
	let first = $state<number | null>(null);
	let busy = $state(false);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrong = $state<number[]>([]);
	let order = $state<string[]>([]);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let dealKey = $state(0);

	// Flying stickers: garden-shelf collection animation.
	let flights = $state<Flight[]>([]);
	let flightSeq = 0;
	const flightTimers = new Set<ReturnType<typeof setTimeout>>();
	let cottageStage = $state<HTMLDivElement | undefined>();

	let alive = true;
	let flipTimer: ReturnType<typeof setTimeout> | null = null;
	let idleTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getMemoryLevel(levelNumber));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/memory', { locale }));
	const nextHref = $derived(localizeHref(`/play/memory/${levelNumber + 1}`, { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	const columns = $derived(memoryColumns(cards.length));
	const pairsTotal = $derived(config?.faces.length ?? 0);
	const shelfColumns = $derived(memoryShelfColumns(pairsTotal));
	const shelfRows = $derived(shelfColumns > 0 ? Math.ceil(pairsTotal / shelfColumns) : 1);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const hintPair = $derived(stage >= 2 && !busy && !won ? findHintPair(cards, first) : null);
	const pairs = $derived(pairCardsFrom(cards, order));

	function pairCardsFrom(list: Card[], foundOrder: string[]): Card[] {
		const out: Card[] = [];
		for (const key of foundOrder) {
			const card = list.find((entry) => entry.matched && entry.key === key);
			if (card) out.push(card);
		}
		return out;
	}

	/** The two doors to glow for the stage-2 hint: the open first pick + its twin, or any remaining pair. */
	function findHintPair(list: Card[], firstIndex: number | null): [number, number] | null {
		if (firstIndex !== null) {
			const open = list[firstIndex];
			if (open && !open.matched) {
				const twin = list.findIndex(
					(entry, i) => i !== firstIndex && !entry.matched && entry.key === open.key
				);
				if (twin >= 0) return [firstIndex, twin];
			}
		}
		for (let i = 0; i < list.length; i++) {
			const a = list[i];
			if (!a || a.matched) continue;
			for (let j = i + 1; j < list.length; j++) {
				const b = list[j];
				if (b && !b.matched && b.key === a.key) return [i, j];
			}
		}
		return null;
	}

	function faceLabel(face: MemoryFace): string {
		if (face.kind === 'fruit') return WORDS[locale as WordLocale][face.fruit];
		return figurePhrase(
			words,
			locale as WordLocale,
			{ shape: face.shape, color: face.color },
			true
		);
	}

	function clearFlipTimer(): void {
		if (flipTimer) {
			clearTimeout(flipTimer);
			flipTimer = null;
		}
	}

	function clearIdleTimer(): void {
		if (idleTimer) {
			clearTimeout(idleTimer);
			idleTimer = null;
		}
	}

	function clearFlights(): void {
		for (const timer of flightTimers) clearTimeout(timer);
		flightTimers.clear();
		flights = [];
	}

	function poke(): void {
		clearIdleTimer();
		if (won) return;
		idleTimer = setTimeout(() => {
			idleTimer = null;
			if (alive && !won) idleHint = true;
		}, IDLE_MS);
	}

	function startLevel(): void {
		if (!config) return;
		clearFlipTimer();
		clearIdleTimer();
		clearFlights();
		cards = dealMemory(config.faces).map((face) => ({
			face,
			key: faceKey(face),
			up: false,
			matched: false
		}));
		first = null;
		busy = false;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrong = [];
		order = [];
		flights = [];
		won = false;
		dealKey += 1;
		poke();
	}

	function syncLevel(): void {
		if (!config) return;
		clearFlipTimer();
		clearIdleTimer();
		clearFlights();
		alive = true;
		cards = [];
		first = null;
		busy = false;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrong = [];
		order = [];
		flights = [];
		won = false;
		decided = false;
		const cleared = loadProgress(localStorage)['memory'].cleared;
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

	function finishLevel(): void {
		clearFlipTimer();
		clearIdleTimer();
		clearFlights();
		idleHint = false;
		won = true;
		playSfx('win');
		const progress = loadProgress(localStorage);
		clearLevel(progress, 'memory', levelNumber);
		saveProgress(progress, localStorage);
	}

	async function launchFlights(
		firstIdx: number,
		secondIdx: number,
		face: MemoryFace,
		slotIndex: number
	): Promise<void> {
		const dealAtStart = dealKey;
		await tick();
		if (!alive || dealAtStart !== dealKey || !cottageStage) return;
		const stageEl = cottageStage;
		const slot = stageEl.querySelector<HTMLElement>(`.garden-slot[data-slot="${slotIndex}"]`);
		if (!slot) return;
		const stageRect = stageEl.getBoundingClientRect();
		const slotRect = slot.getBoundingClientRect();
		const tx = slotRect.left + slotRect.width / 2 - stageRect.left;
		const ty = slotRect.top + slotRect.height / 2 - stageRect.top;
		const doorEls = stageEl.querySelectorAll<HTMLElement>('.memory-door');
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

	function askForHelp(): void {
		if (won || cards.length === 0) return;
		manualHints += 1;
		poke();
	}

	function flip(index: number): void {
		const card = cards[index];
		if (!card || card.matched || card.up || busy || won) return;
		if (feedback === 'correct') feedback = null;
		idleHint = false;
		poke();
		cards = cards.map((entry, i) => (i === index ? { ...entry, up: true } : entry));
		playSfx('tap');
		if (first === null) {
			first = index;
			return;
		}
		const firstIdx = first;
		const other = cards[firstIdx];
		if (other.key === card.key) {
			cards = cards.map((entry, i) =>
				i === firstIdx || i === index ? { ...entry, up: true, matched: true } : entry
			);
			first = null;
			feedback = 'correct';
			misses = 0;
			manualHints = 0;
			idleHint = false;
			order = [...order, card.key];
			playSfx('correct');
			if (cards.every((entry) => entry.matched)) {
				finishLevel();
			} else {
				void launchFlights(firstIdx, index, card.face, order.length - 1);
				poke();
			}
			return;
		}
		first = null;
		busy = true;
		wrong = [firstIdx, index];
		feedback = 'wrong';
		misses += 1;
		playSfx('wrong');
		clearFlipTimer();
		flipTimer = setTimeout(() => {
			flipTimer = null;
			if (!alive) return;
			cards = cards.map((entry, i) =>
				i === firstIdx || i === index ? { ...entry, up: false } : entry
			);
			wrong = [];
			busy = false;
			if (feedback === 'wrong') feedback = null;
		}, WRONG_MS);
	}

	onDestroy(() => {
		alive = false;
		clearFlipTimer();
		clearIdleTimer();
		clearFlights();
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

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.memory_name()}</title>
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

			<div class="memory-stage">
				<p class="memory-prompt">{m.memory_prompt()}</p>
				<p class="memory-help">{m.memory_cottage_help()}</p>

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
								<div class="doors-grid" style={`--cols: ${columns};`}>
									{#each cards as card, index (dealKey * 100 + index)}
										<button
											class="memory-door"
											class:flipped={card.up || card.matched}
											class:first={first === index && !card.matched}
											class:matched={card.matched}
											class:wrong={wrong.includes(index)}
											class:hint={hintPair !== null &&
												!card.matched &&
												(index === hintPair[0] || index === hintPair[1])}
											style={`--door-i: ${index};`}
											type="button"
											data-key={card.key}
											disabled={card.matched || card.up || busy}
											aria-label={card.up || card.matched
												? faceLabel(card.face)
												: `${m.memory_door()} ${index + 1}`}
											onclick={() => flip(index)}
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
						<div
							class="shelf-wrap"
							class:hint-pulse={stage === 1 && !won}
							style={`--rows: ${shelfRows};`}
						>
							<span class="picket-fence" aria-hidden="true">
								{#each Array.from({ length: 11 }, (_, i) => i) as picket (picket)}
									<i></i>
								{/each}
							</span>
							<div class="garden-shelf" style={`--slots: ${shelfColumns};`} aria-hidden="true">
								{#each Array.from({ length: pairsTotal }, (_, i) => i) as slot (slot)}
									{@const pairCard = pairs[slot]}
									<span class="garden-slot" class:filled={!!pairCard} data-slot={slot}>
										{#if pairCard}
											<span class="slot-mini">{@render faceArt(pairCard.face, true, slot)}</span>
											<i class="slot-heart">♥</i>
											<span class="slot-mini">{@render faceArt(pairCard.face, true, slot)}</span>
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
					class="memory-feedback"
					class:good={feedback === 'correct'}
					class:retry={feedback === 'wrong'}
					aria-live="polite"
				>
					{feedback === 'correct' ? m.correctTap() : feedback === 'wrong' ? m.tryAgain() : ''}
				</p>

				{#if stage >= 1}
					<div class="hint-box memory-hint">
						{#if stage === 1}
							{m.memory_hint_look()}
						{:else}
							{m.memory_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else}
			<Confetti />
			<div class="win">
				<div class="win-pairs" aria-hidden="true">
					{#each pairs as pair (pair.key)}
						<span class="win-pair">
							<span class="win-mini">{@render faceArt(pair.face, true, 0)}</span>
							<i class="win-heart">♥</i>
							<span class="win-mini">{@render faceArt(pair.face, true, 1)}</span>
						</span>
					{/each}
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				{#if levelNumber >= MAX_MEMORY_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_MEMORY_LEVEL}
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
	.memory-stage {
		max-width: 27rem;
		margin: 0.25rem auto 0;
	}
	.memory-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 2rem;
		font-weight: 800;
		line-height: 1.2;
	}
	.memory-help {
		margin: 0 auto 0.55rem;
		max-width: 26rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.95rem;
	}
	.memory-feedback {
		margin: 0.55rem 0 0;
		min-height: 2rem;
		text-align: center;
		font-size: 1.3rem;
		font-weight: 800;
		line-height: 1.35;
		color: var(--ink-soft);
	}
	.memory-feedback.good {
		color: #2f6b33;
	}
	.memory-feedback.retry {
		color: #a0483e;
	}
	.memory-hint {
		margin-top: 0.85rem;
	}

	.cottage-stage {
		position: relative;
		max-width: 26.5rem;
		margin: 0.35rem auto 0;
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
	.cottage {
		position: relative;
		z-index: 1;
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
	.memory-door {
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
		animation: door-deal-in 0.4s ease backwards;
		animation-delay: calc(var(--door-i, 0) * 35ms);
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.memory-door.flipped {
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
	.memory-door:nth-child(4n + 2) .door-leaf {
		border-color: #4f7a52;
		background: linear-gradient(180deg, #b9e0a6, #8ac17a);
	}
	.memory-door:nth-child(4n + 3) .door-leaf {
		border-color: #4f8c9e;
		background: linear-gradient(180deg, #a8e0f2, #7cc0d8);
	}
	.memory-door:nth-child(4n + 4) .door-leaf {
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
	.memory-door.flipped .door-leaf {
		transform: rotateY(-100deg);
	}
	.memory-door.matched .door-leaf {
		opacity: 0;
	}
	.memory-door.first {
		border-color: var(--honey);
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.32),
			0 4px 0 rgba(96, 62, 30, 0.18);
	}
	.memory-door.matched {
		border-color: #6cab6f;
		box-shadow:
			0 0 0 3px rgba(93, 168, 95, 0.24),
			0 4px 0 rgba(96, 62, 30, 0.18);
	}
	.memory-door.matched .door-room {
		box-shadow: inset 0 0 0 2px rgba(93, 168, 95, 0.45);
	}
	.memory-door.matched .door-room :global(svg) {
		animation: sticker-hop 0.55s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.memory-door.wrong {
		border-color: var(--coral);
		animation: proto-shake 0.45s ease;
	}
	.memory-door.wrong .door-leaf {
		box-shadow: inset 0 0 0 3px var(--coral);
	}
	.memory-door.wrong .door-room {
		background: radial-gradient(circle at 50% 45%, #fff6f5, #fbdcd9);
	}
	.memory-door.hint {
		border-color: var(--honey);
		animation: memory-hint-door 1s ease-in-out infinite;
	}
	.memory-door:disabled {
		cursor: default;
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
		height: calc(4.1rem + (var(--rows, 1) - 1) * 2.63rem);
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
		height: 100%;
		border-radius: 0.3rem 0.3rem 0 0;
		border: 1.5px solid #d9c4a2;
		border-bottom: none;
		background: linear-gradient(180deg, #fffdf7, #f1e4cf);
		box-shadow: 0 1px 0 rgba(96, 62, 30, 0.08);
	}
	.garden-shelf {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-columns: repeat(var(--slots), minmax(0, 3.4rem));
		justify-content: center;
		gap: 0.38rem;
		width: 100%;
		max-width: 21rem;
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
	.shelf-wrap.hint-pulse .garden-shelf {
		animation: shelf-hint-pulse 1.3s ease-in-out infinite;
	}
	.garden-slot {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.04rem;
		min-width: 0;
		height: 2.25rem;
		padding: 0.1rem 0.08rem;
		border-radius: 0.5rem;
		border: 2px dashed rgba(255, 253, 247, 0.65);
		background: rgba(122, 84, 52, 0.16);
	}
	.garden-slot.filled {
		border-style: solid;
		border-color: #fffdf7;
		background: #fffdf7;
		box-shadow: 0 0 0 2px rgba(93, 168, 95, 0.4);
		animation: shelf-pop 0.45s cubic-bezier(0.34, 1.5, 0.64, 1) 0.5s both;
	}
	.slot-mini {
		display: block;
		flex: 0 0 auto;
		width: clamp(0.78rem, 3.6vw, 1.15rem);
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
		font-size: 0.58rem;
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

	/* Win screen: every found pair on the sticker shelf */
	.win-pairs {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
		max-width: 30rem;
		margin: 0 auto 0.55rem;
	}
	.win-pair {
		display: flex;
		align-items: center;
		gap: 0.12rem;
		padding: 0.28rem 0.46rem;
		border-radius: 0.9rem;
		border: 2px solid #e3c79c;
		background: #fff8e9;
		box-shadow: 0 3px 0 rgba(96, 62, 30, 0.1);
	}
	.win-mini {
		display: block;
		width: 2.9rem;
		aspect-ratio: 1;
	}
	.win-mini :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.win-heart {
		font-style: normal;
		font-size: 0.85rem;
		line-height: 1;
		color: var(--coral);
	}

	@keyframes door-deal-in {
		from {
			opacity: 0;
			translate: 0 0.5rem;
			scale: 0.94;
		}
		to {
			opacity: 1;
			translate: 0 0;
			scale: 1;
		}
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
	@keyframes memory-hint-door {
		0%,
		100% {
			box-shadow:
				0 0 0 4px rgba(245, 166, 35, 0.28),
				0 4px 0 rgba(96, 62, 30, 0.18);
		}
		50% {
			box-shadow:
				0 0 0 9px rgba(245, 166, 35, 0.42),
				0 4px 0 rgba(96, 62, 30, 0.18);
		}
	}
	@keyframes shelf-hint-pulse {
		0%,
		100% {
			box-shadow:
				inset 0 2px 0 rgba(255, 255, 255, 0.35),
				0 0 0 3px rgba(245, 166, 35, 0.2),
				0 4px 0 rgba(96, 62, 30, 0.16);
		}
		50% {
			box-shadow:
				inset 0 2px 0 rgba(255, 255, 255, 0.35),
				0 0 0 8px rgba(245, 166, 35, 0.36),
				0 4px 0 rgba(96, 62, 30, 0.16);
		}
	}

	@media (max-width: 760px) {
		.memory-prompt {
			font-size: 1.7rem;
		}
		.cottage-scene {
			padding: 0.75rem 0.6rem 0.7rem;
			border-radius: 1.3rem;
		}
		.cottage-wall {
			padding: 0.72rem 0.55rem 0.85rem;
		}
		.cottage-roof {
			height: 3.1rem;
		}
		.doors-grid {
			gap: 0.42rem;
		}
		.shelf-wrap {
			margin-top: 0.72rem;
			padding-top: 0.65rem;
		}
		.picket-fence {
			bottom: 0.08rem;
			height: calc(3.6rem + (var(--rows, 1) - 1) * 2.32rem);
		}
		.picket-fence::before {
			bottom: 1.15rem;
		}
		.picket-fence i {
			width: 0.48rem;
		}
		.garden-shelf {
			gap: 0.3rem;
			padding: 0.36rem 0.4rem 0.42rem;
		}
		.garden-slot {
			height: 2.02rem;
			padding: 0.08rem 0.08rem;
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
		.win-mini {
			width: 2.35rem;
		}
		.win-heart {
			font-size: 0.72rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.door-leaf {
			transition: none;
		}
		.memory-door,
		.memory-door.wrong,
		.memory-door.matched .door-room :global(svg),
		.memory-door.hint,
		.garden-slot.filled,
		.shelf-wrap.hint-pulse .garden-shelf,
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
		.garden-slot.filled {
			opacity: 1;
			scale: 1;
		}
	}
</style>
