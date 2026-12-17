<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — What comes next? (pattern) redesign, round 1 (mechanics).
	 * Three genuinely different mechanics, switchable by tabs; pure rules live
	 * in `#lib/pattern-prototype.js`. Never merged.
	 */
	import { onDestroy, tick } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ColorId } from '#lib/color-shapes.js';
	import {
		DEMO_ROWS,
		PATTERN_STICKER_SHAPE,
		PROTOTYPE_ITERATIONS,
		completeGroups,
		isPrototypeIterationKey,
		type DemoRow,
		type PrototypeIterationKey
	} from '#lib/pattern-prototype.js';
	import ShapeArt from '#lib/components/ShapeArt.svelte';
	import StickerFace from '#lib/components/StickerFace.svelte';

	const TOTAL_ROWS = DEMO_ROWS.length;
	const MINI_SPARKS = [
		{ x: '-1.9rem', y: '-1.5rem', r: '-30deg' },
		{ x: '1.7rem', y: '-1.7rem', r: '25deg' },
		{ x: '-1.8rem', y: '1.2rem', r: '15deg' },
		{ x: '1.9rem', y: '1rem', r: '-20deg' },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg' }
	] as const;
	const WRONG_MS = 900;
	const HOP_MS = 195;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(isPrototypeIterationKey(variant) ? variant : 'A');
	let alive = true;

	// ── A — Pattern train ────────────────────────────────────────────────────
	let trainRow = $state(0);
	let trainSolved = $state(false);
	let trainSelected = $state<ColorId | null>(null);
	let trainFeedback = $state<'correct' | 'wrong' | null>(null);
	let trainWrong = $state<ColorId | null>(null);
	let trainMisses = $state(0);
	let trainFinished = $state(false);
	let trainBusy = $state(false);
	let trainDeal = $state(0);
	let trainTimer: ReturnType<typeof setTimeout> | null = null;

	// ── B — Bead bracelet ────────────────────────────────────────────────────
	let beadRow = $state(0);
	let beadSolved = $state(false);
	let beadSelected = $state<ColorId | null>(null);
	let beadFeedback = $state<'correct' | 'wrong' | null>(null);
	let beadWrong = $state<ColorId | null>(null);
	let beadMisses = $state(0);
	let beadFinished = $state(false);
	let beadBusy = $state(false);
	let beadDeal = $state(0);
	let beadTimer: ReturnType<typeof setTimeout> | null = null;

	// ── C — Bunny's pattern path ─────────────────────────────────────────────
	let bunnyRow = $state(0);
	let bunnySolved = $state(false);
	let bunnySelected = $state<ColorId | null>(null);
	let bunnyFeedback = $state<'correct' | 'wrong' | null>(null);
	let bunnyWrong = $state<ColorId | null>(null);
	let bunnyMisses = $state(0);
	let bunnyFinished = $state(false);
	let bunnyBusy = $state(false);
	let bunnyDeal = $state(0);
	let bunnyTimer: ReturnType<typeof setTimeout> | null = null;
	let bunnyStage = $state<HTMLDivElement | undefined>(undefined);
	let bunnySpots = $state<Array<{ x: number; y: number }>>([]);
	let bunnyStep = $state(0);
	let bunnyHopping = $state(false);
	const bunnyHopTimers = new Set<ReturnType<typeof setTimeout>>();
	const bunnyPos = $derived(bunnySpots[bunnyStep] ?? null);

	const active = $derived(
		PROTOTYPE_ITERATIONS.find((item) => item.key === iteration) ?? PROTOTYPE_ITERATIONS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/pattern', { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	const trainDef = $derived(DEMO_ROWS[trainRow] ?? DEMO_ROWS[0]);
	const beadDef = $derived(DEMO_ROWS[beadRow] ?? DEMO_ROWS[0]);
	const bunnyDef = $derived(DEMO_ROWS[bunnyRow] ?? DEMO_ROWS[0]);
	const beadGroups = $derived(completeGroups(beadDef.shown.length, beadDef.unit.length));
	const bunnyStones = $derived(bunnyDef.shown.length + 1);
	const bunnyHopLabel = $derived(
		!bunnySolved
			? 'at start'
			: bunnyHopping
				? `hop ${Math.max(1, Math.min(bunnyStep, bunnyStones))} of ${bunnyStones}`
				: 'finished hop'
	);

	function colorLabel(color: ColorId): string {
		return words(`color_${color}`);
	}

	function sequenceLabel(def: DemoRow, solved: boolean): string {
		const items = def.shown.map((color) => colorLabel(color));
		items.push(solved ? colorLabel(def.answer) : '?');
		return items.join(', ');
	}

	// ── A — Pattern train ────────────────────────────────────────────────────
	function clearTrainTimer(): void {
		if (trainTimer) {
			clearTimeout(trainTimer);
			trainTimer = null;
		}
	}
	function startTrain(): void {
		clearTrainTimer();
		trainRow = 0;
		trainSolved = false;
		trainSelected = null;
		trainFeedback = null;
		trainWrong = null;
		trainMisses = 0;
		trainFinished = false;
		trainBusy = false;
		trainDeal += 1;
	}
	function nextTrain(): void {
		if (!trainSolved || trainBusy) return;
		if (trainRow + 1 >= TOTAL_ROWS) {
			trainFinished = true;
			return;
		}
		clearTrainTimer();
		trainRow += 1;
		trainSolved = false;
		trainSelected = null;
		trainFeedback = null;
		trainWrong = null;
		trainMisses = 0;
		trainBusy = false;
		trainDeal += 1;
	}
	function answerTrain(color: ColorId): void {
		if (trainFinished || trainSolved || trainBusy) return;
		if (color === trainDef.answer) {
			trainSolved = true;
			trainSelected = color;
			trainFeedback = 'correct';
			trainWrong = null;
			return;
		}
		trainBusy = true;
		trainFeedback = 'wrong';
		trainWrong = color;
		trainMisses += 1;
		clearTrainTimer();
		trainTimer = setTimeout(() => {
			trainTimer = null;
			if (!alive) return;
			trainFeedback = null;
			trainWrong = null;
			trainBusy = false;
		}, WRONG_MS);
	}

	// ── B — Bead bracelet ────────────────────────────────────────────────────
	function clearBeadTimer(): void {
		if (beadTimer) {
			clearTimeout(beadTimer);
			beadTimer = null;
		}
	}
	function startBead(): void {
		clearBeadTimer();
		beadRow = 0;
		beadSolved = false;
		beadSelected = null;
		beadFeedback = null;
		beadWrong = null;
		beadMisses = 0;
		beadFinished = false;
		beadBusy = false;
		beadDeal += 1;
	}
	function nextBead(): void {
		if (!beadSolved || beadBusy) return;
		if (beadRow + 1 >= TOTAL_ROWS) {
			beadFinished = true;
			return;
		}
		clearBeadTimer();
		beadRow += 1;
		beadSolved = false;
		beadSelected = null;
		beadFeedback = null;
		beadWrong = null;
		beadMisses = 0;
		beadBusy = false;
		beadDeal += 1;
	}
	function answerBead(color: ColorId): void {
		if (beadFinished || beadSolved || beadBusy) return;
		if (color === beadDef.answer) {
			beadSolved = true;
			beadSelected = color;
			beadFeedback = 'correct';
			beadWrong = null;
			return;
		}
		beadBusy = true;
		beadFeedback = 'wrong';
		beadWrong = color;
		beadMisses += 1;
		clearBeadTimer();
		beadTimer = setTimeout(() => {
			beadTimer = null;
			if (!alive) return;
			beadFeedback = null;
			beadWrong = null;
			beadBusy = false;
		}, WRONG_MS);
	}

	// ── C — Bunny's pattern path ─────────────────────────────────────────────
	function clearBunnyTimer(): void {
		if (bunnyTimer) {
			clearTimeout(bunnyTimer);
			bunnyTimer = null;
		}
	}
	function clearBunnyHopTimers(): void {
		for (const timer of bunnyHopTimers) clearTimeout(timer);
		bunnyHopTimers.clear();
	}
	function startBunny(): void {
		clearBunnyTimer();
		clearBunnyHopTimers();
		bunnyRow = 0;
		bunnySolved = false;
		bunnySelected = null;
		bunnyFeedback = null;
		bunnyWrong = null;
		bunnyMisses = 0;
		bunnyFinished = false;
		bunnyBusy = false;
		bunnyHopping = false;
		bunnyStep = 0;
		bunnySpots = [];
		bunnyDeal += 1;
	}
	function measureBunnyLane(): void {
		if (!bunnyStage) return;
		const stageEl = bunnyStage;
		const stageRect = stageEl.getBoundingClientRect();
		const lane = stageEl.querySelector<HTMLElement>('.path-lane');
		const stones = [...stageEl.querySelectorAll<HTMLElement>('.path-stone')];
		if (!lane || !stones.length) return;
		const laneRect = lane.getBoundingClientRect();
		const y = laneRect.top + laneRect.height / 2 - stageRect.top;
		const centers = stones.map((stone) => {
			const rect = stone.getBoundingClientRect();
			return rect.left + rect.width / 2 - stageRect.left;
		});
		const pad = 36;
		const startX = Math.max(pad, centers[0] - 24);
		const finishX = Math.min(stageRect.width - pad, centers[centers.length - 1] + 24);
		bunnySpots = [{ x: startX, y }, ...centers.map((x) => ({ x, y })), { x: finishX, y }];
		bunnyStep = 0;
	}
	$effect(() => {
		if (iteration !== 'C') return;
		const row = bunnyRow;
		const deal = bunnyDeal;
		const stage = bunnyStage;
		if (!stage || row < 0 || deal < 0) return;
		void tick().then(() => {
			if (!alive || iteration !== 'C' || bunnyHopping) return;
			measureBunnyLane();
		});
	});
	async function beginBunnyHop(): Promise<void> {
		await tick();
		if (!alive || bunnyFinished) return;
		clearBunnyHopTimers();
		measureBunnyLane();
		const total = bunnySpots.length;
		if (total < 3) {
			bunnyHopping = false;
			return;
		}
		for (let step = 1; step < total; step++) {
			const timer = setTimeout(() => {
				bunnyHopTimers.delete(timer);
				if (!alive) return;
				bunnyStep = step;
				if (step >= total - 1) bunnyHopping = false;
			}, step * HOP_MS);
			bunnyHopTimers.add(timer);
		}
	}
	function nextBunny(): void {
		if (!bunnySolved || bunnyBusy || bunnyHopping) return;
		if (bunnyRow + 1 >= TOTAL_ROWS) {
			clearBunnyHopTimers();
			bunnyFinished = true;
			return;
		}
		clearBunnyTimer();
		clearBunnyHopTimers();
		bunnyRow += 1;
		bunnySolved = false;
		bunnySelected = null;
		bunnyFeedback = null;
		bunnyWrong = null;
		bunnyMisses = 0;
		bunnyBusy = false;
		bunnyHopping = false;
		bunnyStep = 0;
		bunnySpots = [];
		bunnyDeal += 1;
	}
	function answerBunny(color: ColorId): void {
		if (bunnyFinished || bunnySolved || bunnyBusy || bunnyHopping) return;
		if (color === bunnyDef.answer) {
			bunnySolved = true;
			bunnySelected = color;
			bunnyFeedback = 'correct';
			bunnyWrong = null;
			bunnyHopping = true;
			void beginBunnyHop();
			return;
		}
		bunnyBusy = true;
		bunnyFeedback = 'wrong';
		bunnyWrong = color;
		bunnyMisses += 1;
		clearBunnyTimer();
		bunnyTimer = setTimeout(() => {
			bunnyTimer = null;
			if (!alive) return;
			bunnyFeedback = null;
			bunnyWrong = null;
			bunnyBusy = false;
		}, WRONG_MS);
	}

	function resetCurrent(): void {
		if (iteration === 'A') startTrain();
		else if (iteration === 'B') startBead();
		else startBunny();
	}

	onDestroy(() => {
		alive = false;
		clearTrainTimer();
		clearBeadTimer();
		clearBunnyTimer();
		clearBunnyHopTimers();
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

<svelte:head>
	<title>Lumi — What comes next? redesign round 1 (mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.pat_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 1 · not shipped</span>
	<h1>3 redesign mechanics for What comes next?</h1>
	<p>
		Learning goal: <strong>Colors in a row. Tap the color that comes next.</strong> Three genuinely
		different mechanics on the same three demo rows (ABAB with 2 choices, ABC with 3 choices, long
		AABB with 6 shown + 3 choices), all using the generated realistic shape stickers (same shape per
		row so color is the only thing that changes): <strong>A Pattern train</strong> (load the next
		colored wagon on a toy train), <strong>B Bead bracelet</strong> (thread the next bead; brackets
		mark each repeat chunk), <strong>C Bunny's pattern path</strong> (lay the next stepping stone; Bunny
		hops across the whole row). Play all three rows in each, then choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="What comes next? mechanics">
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
			{#if trainFinished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Pattern train complete!</h2>
					<p>All {TOTAL_ROWS} color rows are loaded on the train.</p>
					<button class="btn" type="button" onclick={startTrain}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Row {trainRow + 1} of {TOTAL_ROWS} · {trainDef.tag}</p>
				<h2 class="proto-title">{m.pat_prompt()}</h2>
				<p class="proto-sub">
					Tap the wagon that comes next. The right wagon rolls into the last car and couples with a
					chuff — mismatched wagons wobble and roll back.
				</p>

				<div class="train-stage">
					<div class="train-scene" class:solved={trainSolved}>
						<span class="train-sun" aria-hidden="true"></span>
						<span class="train-cloud c1" aria-hidden="true"></span>
						<span class="train-cloud c2" aria-hidden="true"></span>
						<div class="train-row" role="img" aria-label={sequenceLabel(trainDef, trainSolved)}>
							<span class="train-engine" aria-hidden="true">
								<i class="eng-cab"></i>
								<i class="eng-window"></i>
								<i class="eng-boiler"></i>
								<i class="eng-funnel"></i>
								<i class="eng-puff p1"></i>
								<i class="eng-puff p2"></i>
								<i class="eng-wheel w1"></i>
								<i class="eng-wheel w2"></i>
							</span>
							{#each trainDef.shown as color, index (trainDeal * 10 + index)}
								<span class="train-car">
									<span class="car-load">
										<ShapeArt shape={PATTERN_STICKER_SHAPE} {color} i={index} />
									</span>
									<i class="car-wheel w1"></i>
									<i class="car-wheel w2"></i>
								</span>
							{/each}
							<span class="train-car train-slot" class:filled={trainSolved} data-slot="answer">
								{#if trainSolved}
									<span class="car-load slot-pop">
										<ShapeArt
											shape={PATTERN_STICKER_SHAPE}
											color={trainDef.answer}
											happy={true}
											i={trainDef.shown.length}
										/>
									</span>
									{@render miniSparks()}
								{:else}
									<span class="car-empty" aria-hidden="true">?</span>
								{/if}
								<i class="car-wheel w1"></i>
								<i class="car-wheel w2"></i>
							</span>
						</div>

						<div class="train-platform">
							<span class="platform-label">
								{trainSolved ? 'Choo choo! Next wagon coupled.' : 'Tap the wagon that comes next:'}
							</span>
							<div class="train-options" role="group" aria-label="Wagons">
								{#each trainDef.options as color, i (color)}
									<button
										class="train-option"
										class:chosen={trainSolved && trainSelected === color}
										class:dim={trainSolved && trainSelected !== color}
										class:wrong={trainFeedback === 'wrong' && trainWrong === color}
										type="button"
										data-color={color}
										disabled={trainSolved || trainBusy}
										aria-label={colorLabel(color)}
										onclick={() => answerTrain(color)}
									>
										<span class="option-sticker">
											<ShapeArt
												shape={PATTERN_STICKER_SHAPE}
												{color}
												happy={trainSolved && trainSelected === color}
												{i}
											/>
										</span>
										<span class="option-wheels" aria-hidden="true"><i></i><i></i></span>
									</button>
								{/each}
							</div>
						</div>
					</div>
				</div>

				<p
					class="feedback"
					class:good={trainFeedback === 'correct'}
					class:retry={trainFeedback === 'wrong'}
					aria-live="polite"
				>
					{trainFeedback === 'correct'
						? m.correctTap()
						: trainFeedback === 'wrong'
							? m.tryAgain()
							: ''}
				</p>
				{#if trainSolved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextTrain}>
							{trainRow + 1 >= TOTAL_ROWS ? 'Finish puzzles' : 'Next puzzle'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if iteration === 'B'}
			{#if beadFinished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Bead bracelet complete!</h2>
					<p>All {TOTAL_ROWS} color rows are threaded and tied.</p>
					<button class="btn" type="button" onclick={startBead}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Row {beadRow + 1} of {TOTAL_ROWS} · {beadDef.tag}</p>
				<h2 class="proto-title">{m.pat_prompt()}</h2>
				<p class="proto-sub">
					Tap the bead that comes next. The right bead threads onto the lace — mismatched beads
					wobble and roll back. The brackets show each repeat chunk.
				</p>

				<div class="bead-stage">
					<div class="bead-card" class:solved={beadSolved}>
						<div class="bead-lace-wrap">
							<div
								class="bead-row"
								role="img"
								aria-label={sequenceLabel(beadDef, beadSolved)}
								style={`--spots: ${beadDef.shown.length + 1};`}
							>
								{#each beadDef.shown as color, index (`${beadDeal}-${index}`)}
									<span class="bead">
										<span class="bead-sticker">
											<ShapeArt shape={PATTERN_STICKER_SHAPE} {color} i={index} />
										</span>
									</span>
								{/each}
								<span class="bead bead-slot" class:filled={beadSolved} data-slot="answer">
									{#if beadSolved}
										<span class="bead-sticker bead-thread-in">
											<ShapeArt
												shape={PATTERN_STICKER_SHAPE}
												color={beadDef.answer}
												happy={true}
												i={beadDef.shown.length}
											/>
										</span>
										{@render miniSparks()}
									{:else}
										<span class="bead-empty" aria-hidden="true">?</span>
									{/if}
								</span>
							</div>
							<div
								class="bead-groups"
								aria-hidden="true"
								style={`--spots: ${beadDef.shown.length + 1};`}
							>
								{#each beadGroups as group (`${beadRow}-${beadDeal}-${group.start}`)}
									<span
										class="bead-bracket"
										data-start={group.start}
										style={`grid-column: ${group.start + 1} / span ${group.span};`}
									></span>
								{/each}
							</div>
							{#if beadSolved}
								<span class="bead-bow" aria-hidden="true">
									<i class="bow-loop l"></i>
									<i class="bow-loop r"></i>
									<i class="bow-knot"></i>
								</span>
							{/if}
						</div>

						<p class="bead-legend">
							{beadSolved
								? 'Bracelet tied! The colors repeat.'
								: 'Thread the next bead. Curved brackets show each repeat.'}
						</p>

						<div class="bead-tray">
							<span class="tray-label">{beadSolved ? 'Threaded!' : 'Pick the next bead:'}</span>
							<div class="bead-options" role="group" aria-label="Beads">
								{#each beadDef.options as color, i (color)}
									<button
										class="bead-option"
										class:chosen={beadSolved && beadSelected === color}
										class:dim={beadSolved && beadSelected !== color}
										class:wrong={beadFeedback === 'wrong' && beadWrong === color}
										type="button"
										data-color={color}
										disabled={beadSolved || beadBusy}
										aria-label={colorLabel(color)}
										onclick={() => answerBead(color)}
									>
										<span class="bead-option-sticker">
											<ShapeArt
												shape={PATTERN_STICKER_SHAPE}
												{color}
												happy={beadSolved && beadSelected === color}
												{i}
											/>
										</span>
									</button>
								{/each}
							</div>
						</div>
					</div>
				</div>

				<p
					class="feedback"
					class:good={beadFeedback === 'correct'}
					class:retry={beadFeedback === 'wrong'}
					aria-live="polite"
				>
					{beadFeedback === 'correct'
						? m.correctTap()
						: beadFeedback === 'wrong'
							? m.tryAgain()
							: ''}
				</p>
				{#if beadSolved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextBead}>
							{beadRow + 1 >= TOTAL_ROWS ? 'Finish puzzles' : 'Next puzzle'}
						</button>
					</div>
				{/if}
			{/if}
		{:else}
			{#if bunnyFinished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Bunny's path complete!</h2>
					<p>Bunny hopped across all {TOTAL_ROWS} color paths.</p>
					<button class="btn" type="button" onclick={startBunny}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Row {bunnyRow + 1} of {TOTAL_ROWS} · {bunnyDef.tag}</p>
				<h2 class="proto-title">{m.pat_prompt()}</h2>
				<p class="proto-sub">
					Tap the stone that comes next. The right stone plops into the path, then Bunny hops across
					every stone — mismatched stones wobble and roll back.
				</p>

				<div class="hop-stage" bind:this={bunnyStage}>
					<div class="path-scene" class:solved={bunnySolved}>
						<span class="path-sun" aria-hidden="true"></span>
						<span class="path-cloud" aria-hidden="true"></span>
						<div class="path-lane" aria-hidden="true"></div>
						<span
							class="path-bunny"
							class:ready={!!bunnyPos}
							style={bunnyPos
								? `transform: translate(${bunnyPos.x}px, ${bunnyPos.y}px);`
								: undefined}
							aria-hidden="true"
						>
							{#key bunnyStep}
								<span class="path-bunny-inner"><StickerFace eyes="happy" mouth="happy" /></span>
							{/key}
						</span>
						<div
							class="path-stones"
							role="img"
							aria-label={sequenceLabel(bunnyDef, bunnySolved)}
							style={`--spots: ${bunnyDef.shown.length + 1};`}
						>
							{#each bunnyDef.shown as color, index (`${bunnyDeal}-${index}`)}
								<span
									class="path-stone"
									class:bunny-on={bunnyStep - 1 === index}
									data-stone={index}
								>
									<span class="path-sticker">
										<ShapeArt shape={PATTERN_STICKER_SHAPE} {color} i={index} />
									</span>
								</span>
							{/each}
							<span
								class="path-stone path-slot"
								class:filled={bunnySolved}
								class:bunny-on={bunnyStep - 1 === bunnyDef.shown.length}
								data-stone={bunnyDef.shown.length}
							>
								{#if bunnySolved}
									<span class="path-sticker path-pop">
										<ShapeArt
											shape={PATTERN_STICKER_SHAPE}
											color={bunnyDef.answer}
											happy={true}
											i={bunnyDef.shown.length}
										/>
									</span>
									{@render miniSparks()}
								{:else}
									<span class="path-empty" aria-hidden="true">?</span>
								{/if}
							</span>
						</div>

						<div class="path-dock">
							<span class="dock-label">
								{bunnySolved ? 'Hop, hop, hop!' : 'Tap the next stone:'}
							</span>
							<div class="path-options" role="group" aria-label="Stepping stones">
								{#each bunnyDef.options as color, i (color)}
									<button
										class="path-option"
										class:chosen={bunnySolved && bunnySelected === color}
										class:dim={bunnySolved && bunnySelected !== color}
										class:wrong={bunnyFeedback === 'wrong' && bunnyWrong === color}
										type="button"
										data-color={color}
										disabled={bunnySolved || bunnyBusy}
										aria-label={colorLabel(color)}
										onclick={() => answerBunny(color)}
									>
										<span class="path-option-sticker">
											<ShapeArt
												shape={PATTERN_STICKER_SHAPE}
												{color}
												happy={bunnySolved && bunnySelected === color}
												{i}
											/>
										</span>
									</button>
								{/each}
							</div>
						</div>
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
				{#if bunnySolved && !bunnyHopping}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextBunny}>
							{bunnyRow + 1 >= TOTAL_ROWS ? 'Finish puzzles' : 'Next puzzle'}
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
					<dt>Row</dt>
					<dd>
						{trainFinished ? 'done' : `${trainRow + 1} of ${TOTAL_ROWS} · ${trainDef.tag}`}
					</dd>
				</div>
				<div>
					<dt>Sequence</dt>
					<dd>{sequenceLabel(trainDef, trainSolved)}</dd>
				</div>
				<div>
					<dt>Next slot</dt>
					<dd>{trainSolved ? colorLabel(trainDef.answer) : '?'}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{trainMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{trainFinished
							? 'finished'
							: trainSolved
								? `coupled! next is ${colorLabel(trainDef.answer)}`
								: trainFeedback === 'wrong'
									? 'try again'
									: 'pick the next wagon'}
					</dd>
				</div>
			</dl>
		{:else if iteration === 'B'}
			<dl class="proto-state">
				<div>
					<dt>Row</dt>
					<dd>{beadFinished ? 'done' : `${beadRow + 1} of ${TOTAL_ROWS} · ${beadDef.tag}`}</dd>
				</div>
				<div>
					<dt>Repeat</dt>
					<dd>
						{beadGroups.length === 0
							? '—'
							: `${beadGroups.length} bracket${beadGroups.length === 1 ? '' : 's'} · ${beadDef.unit
									.map((color) => colorLabel(color))
									.join(', ')}`}
					</dd>
				</div>
				<div>
					<dt>Sequence</dt>
					<dd>{sequenceLabel(beadDef, beadSolved)}</dd>
				</div>
				<div>
					<dt>Next bead</dt>
					<dd>{beadSolved ? colorLabel(beadDef.answer) : '?'}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{beadMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{beadFinished
							? 'finished'
							: beadSolved
								? `threaded! next is ${colorLabel(beadDef.answer)}`
								: beadFeedback === 'wrong'
									? 'try again'
									: 'thread the next bead'}
					</dd>
				</div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div>
					<dt>Row</dt>
					<dd>
						{bunnyFinished ? 'done' : `${bunnyRow + 1} of ${TOTAL_ROWS} · ${bunnyDef.tag}`}
					</dd>
				</div>
				<div>
					<dt>Sequence</dt>
					<dd>{sequenceLabel(bunnyDef, bunnySolved)}</dd>
				</div>
				<div>
					<dt>Next stone</dt>
					<dd>{bunnySolved ? colorLabel(bunnyDef.answer) : '?'}</dd>
				</div>
				<div>
					<dt>Bunny hop</dt>
					<dd>{bunnyFinished ? 'finished hop' : bunnyHopLabel}</dd>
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
							: bunnySolved
								? bunnyHopping
									? 'bunny is hopping'
									: `hopped! next is ${colorLabel(bunnyDef.answer)}`
								: bunnyFeedback === 'wrong'
									? 'try again'
									: 'lay the next stone'}
					</dd>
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

	/* Shared sparks */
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

	/* ── A — Pattern train ─────────────────────────────────────────────────── */
	.train-stage {
		max-width: 26.5rem;
		margin: 0.45rem auto 0;
	}
	.train-scene {
		position: relative;
		overflow: hidden;
		padding: 0.8rem 0.75rem 0.82rem;
		border-radius: 1.5rem;
		border: 3px solid #cfe6ef;
		background: linear-gradient(
			180deg,
			#b7e2fb 0%,
			#e4f4fd 42%,
			#f2f9ea 55%,
			#b9de9e 68%,
			#8fc97d 100%
		);
		box-shadow:
			0 6px 0 rgba(96, 62, 30, 0.1),
			0 12px 20px rgba(96, 62, 30, 0.1);
	}
	.train-sun {
		position: absolute;
		top: 0.75rem;
		left: 0.9rem;
		z-index: 0;
		width: 2.05rem;
		height: 2.05rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 38%, #fff8cc, #ffe06a 60%, #f6c33c);
		box-shadow:
			0 0 0 0.45rem rgba(255, 224, 106, 0.26),
			0 0 1.2rem rgba(255, 214, 92, 0.5);
	}
	.train-cloud {
		position: absolute;
		z-index: 0;
		width: 2.9rem;
		height: 0.86rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.92);
		box-shadow: 0 0.42rem 0 -0.05rem rgba(255, 255, 255, 0.92);
	}
	.train-cloud::before {
		content: '';
		position: absolute;
		left: 0.5rem;
		top: -0.56rem;
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.94);
	}
	.train-cloud::after {
		content: '';
		position: absolute;
		right: 0.5rem;
		top: -0.4rem;
		width: 1rem;
		height: 1rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.94);
	}
	.train-cloud.c1 {
		top: 1rem;
		right: 16%;
	}
	.train-cloud.c2 {
		top: 2.1rem;
		right: 2%;
		scale: 0.68;
		opacity: 0.82;
	}
	.train-row {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.24rem;
		padding: 0.55rem 0.05rem 0.6rem;
	}
	.train-row::after {
		content: '';
		position: absolute;
		left: 0.05rem;
		right: 0.05rem;
		bottom: 0.16rem;
		height: 0.26rem;
		border-radius: 0.16rem;
		background: repeating-linear-gradient(90deg, #b98a54 0 0.55rem, #8a5f34 0.55rem 0.78rem);
		box-shadow: 0 1px 0 rgba(96, 62, 30, 0.2);
		z-index: 0;
	}
	.train-engine {
		position: relative;
		flex: 0 0 2.05rem;
		width: 2.05rem;
		height: 2.2rem;
		margin-bottom: 0.2rem;
		z-index: 1;
	}
	.eng-cab {
		position: absolute;
		left: 0;
		bottom: 0.24rem;
		width: 0.95rem;
		height: 1.18rem;
		border-radius: 0.28rem 0.28rem 0.12rem 0.12rem;
		border: 2px solid #b55045;
		background: linear-gradient(180deg, #f08c7e, #d76155);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.35);
		z-index: 1;
	}
	.eng-window {
		position: absolute;
		left: 0.17rem;
		bottom: 0.82rem;
		width: 0.38rem;
		height: 0.34rem;
		border-radius: 0.1rem;
		border: 1.5px solid #8a4336;
		background: #cdeaf8;
		z-index: 2;
	}
	.eng-boiler {
		position: absolute;
		left: 0.64rem;
		bottom: 0.24rem;
		width: 1.4rem;
		height: 0.78rem;
		border-radius: 0.16rem 0.65rem 0.65rem 0.16rem;
		border: 2px solid #b97c16;
		background: linear-gradient(180deg, #f7ce70, #e6a93d);
		z-index: 1;
	}
	.eng-funnel {
		position: absolute;
		left: 1.28rem;
		bottom: 1rem;
		width: 0.34rem;
		height: 0.54rem;
		border-radius: 0.13rem 0.13rem 0 0;
		border: 2px solid #43525f;
		background: #5f7384;
		z-index: 1;
	}
	.eng-funnel::before {
		content: '';
		position: absolute;
		left: -0.15rem;
		right: -0.15rem;
		top: -0.16rem;
		height: 0.22rem;
		border-radius: 0.14rem;
		background: #4a5b6a;
		border: 1.5px solid #394854;
	}
	.eng-wheel {
		position: absolute;
		bottom: -0.36rem;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #8a99a6, #4a5865 60%, #333e48);
		border: 2px solid #2c353d;
		z-index: 2;
	}
	.eng-wheel.w1 {
		left: 0.1rem;
	}
	.eng-wheel.w2 {
		right: 0.14rem;
	}
	.eng-puff {
		position: absolute;
		left: 1.52rem;
		top: 0.02rem;
		width: 0.46rem;
		height: 0.46rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.92);
		opacity: 0.65;
		z-index: 0;
	}
	.eng-puff.p2 {
		left: 1.72rem;
		top: -0.26rem;
		width: 0.32rem;
		height: 0.32rem;
		opacity: 0.45;
	}
	.train-scene.solved .eng-puff.p1 {
		animation: chuff 0.6s ease-out 2;
	}
	.train-scene.solved .eng-puff.p2 {
		animation: chuff 0.6s ease-out 0.18s 2;
	}
	.train-scene.solved .train-engine {
		animation: engine-bounce 0.5s ease 2;
	}
	.train-car {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		max-width: 3.05rem;
		aspect-ratio: 1 / 0.9;
		margin-bottom: 0.2rem;
		border-radius: 0.5rem 0.5rem 0.36rem 0.36rem;
		border: 2.5px solid #b4834c;
		background: linear-gradient(180deg, #f7dda9, #e6bc80);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.45),
			0 2px 0 rgba(96, 62, 30, 0.18);
		display: grid;
		place-items: center;
		z-index: 1;
	}
	.car-load {
		display: block;
		width: 82%;
		aspect-ratio: 1;
	}
	.car-load :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.car-wheel {
		position: absolute;
		bottom: -0.42rem;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #8a99a6, #4a5865 60%, #333e48);
		border: 2px solid #2c353d;
		z-index: 2;
	}
	.car-wheel.w1 {
		left: 0.2rem;
	}
	.car-wheel.w2 {
		right: 0.2rem;
	}
	.train-slot {
		border-style: dashed;
		border-color: #b4834c;
		background: rgba(255, 251, 240, 0.74);
	}
	.train-slot.filled {
		border-style: solid;
		border-color: #6cab6f;
		background: linear-gradient(180deg, #fff8e6, #f2e0bd);
		box-shadow:
			0 0 0 3px rgba(93, 168, 95, 0.22),
			0 2px 0 rgba(96, 62, 30, 0.18);
	}
	.car-empty {
		display: grid;
		place-items: center;
		width: 60%;
		aspect-ratio: 1;
		border-radius: 50%;
		border: 2px dashed #b4834c;
		color: #8a6a45;
		font-weight: 800;
		font-size: 1.05rem;
	}
	.train-slot .mini-sparks {
		inset: -1.4rem;
	}
	.slot-pop {
		animation: wagon-roll-in 0.45s cubic-bezier(0.3, 1.2, 0.5, 1) both;
	}
	.train-platform {
		position: relative;
		z-index: 1;
		margin-top: 0.5rem;
		padding: 0.5rem 0.65rem 0.72rem;
		border-radius: 1.05rem;
		border: 2px solid #d8c3a0;
		background: linear-gradient(180deg, rgba(255, 253, 247, 0.9), rgba(249, 240, 224, 0.92));
		box-shadow: 0 4px 0 rgba(96, 62, 30, 0.1);
	}
	.platform-label {
		display: block;
		text-align: center;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: #8a7356;
		margin-bottom: 0.42rem;
	}
	.train-options {
		display: flex;
		justify-content: center;
		gap: 0.95rem;
		flex-wrap: wrap;
		padding-bottom: 0.3rem;
	}
	.train-option {
		position: relative;
		width: 4.35rem;
		height: 3.55rem;
		padding: 0.28rem 0.3rem 0.34rem;
		border-radius: 0.8rem;
		border: 3px solid #e3c79c;
		background: linear-gradient(180deg, #fff8ea, #f7e8cf);
		box-shadow:
			0 4px 0 rgba(96, 62, 30, 0.14),
			inset 0 2px 0 rgba(255, 255, 255, 0.6);
		display: grid;
		place-items: center;
		cursor: pointer;
		transition:
			transform 0.15s ease,
			border-color 0.2s ease,
			opacity 0.2s ease;
	}
	.train-option:hover:not(:disabled) {
		transform: translateY(-2px);
	}
	.train-option .option-sticker {
		display: block;
		width: 2.6rem;
		aspect-ratio: 1;
	}
	.option-sticker :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.option-wheels {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		bottom: -0.5rem;
		display: flex;
		justify-content: space-between;
		pointer-events: none;
	}
	.option-wheels i {
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #8a99a6, #4a5865 60%, #333e48);
		border: 2px solid #2c353d;
	}
	.train-option.chosen {
		border-color: #6cab6f;
		background: #fffdf7;
		box-shadow:
			0 0 0 3px rgba(93, 168, 95, 0.25),
			0 4px 0 rgba(96, 62, 30, 0.14);
	}
	.train-option.dim {
		opacity: 0.36;
	}
	.train-option.wrong {
		border-color: var(--coral);
		background: #fde8e5;
		animation: proto-shake 0.45s ease;
	}
	.train-option:disabled {
		cursor: default;
	}

	/* ── B — Bead bracelet ─────────────────────────────────────────────────── */
	.bead-stage {
		max-width: 26.5rem;
		margin: 0.45rem auto 0;
	}
	.bead-card {
		position: relative;
		overflow: hidden;
		padding: 0.95rem 0.75rem 0.85rem;
		border-radius: 1.5rem;
		border: 3px solid #e8d2b3;
		background:
			radial-gradient(circle, rgba(214, 176, 120, 0.24) 0 1.5px, transparent 2px) 0 0 / 1.2rem
				1.2rem,
			linear-gradient(180deg, #fff8ec, #f8ebd8);
		box-shadow:
			0 6px 0 rgba(96, 62, 30, 0.1),
			0 12px 20px rgba(96, 62, 30, 0.1);
	}
	.bead-card.solved {
		border-color: #d9b98a;
	}
	.bead-lace-wrap {
		position: relative;
		padding: 0.5rem 0.15rem 0.1rem;
	}
	.bead-row {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-columns: repeat(var(--spots), minmax(0, 1fr));
		gap: 0.18rem;
		align-items: center;
		justify-items: center;
		padding: 0 0.15rem;
	}
	.bead-row::before {
		content: '';
		position: absolute;
		left: 1.5%;
		right: 1.5%;
		top: 50%;
		height: 3px;
		margin-top: -1.5px;
		border-radius: 2px;
		background: linear-gradient(90deg, #d8ae7d, #ae7c4b, #d8ae7d);
		z-index: 0;
	}
	.bead {
		position: relative;
		z-index: 1;
		display: grid;
		place-items: center;
		width: min(100%, 2.85rem);
		aspect-ratio: 1;
	}
	.bead-sticker {
		display: block;
		width: 100%;
		aspect-ratio: 1;
		filter: drop-shadow(0 2px 2px rgba(96, 62, 30, 0.16));
	}
	.bead-sticker :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.bead-slot {
		border-radius: 50%;
		border: 2.5px dashed #caa77e;
		background: rgba(255, 253, 247, 0.55);
	}
	.bead-slot.filled {
		border-color: transparent;
		background: transparent;
	}
	.bead-empty {
		font-weight: 800;
		font-size: 1.25rem;
		color: #a9855f;
	}
	.bead-slot .mini-sparks {
		inset: -1.4rem;
	}
	.bead-thread-in {
		animation: bead-thread-in 0.5s cubic-bezier(0.34, 1.4, 0.64, 1) both;
	}
	.bead-groups {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-columns: repeat(var(--spots), minmax(0, 1fr));
		gap: 0.18rem;
		padding: 0 0.15rem;
		margin-top: 0.2rem;
		height: 1.05rem;
	}
	.bead-bracket {
		align-self: start;
		height: 0.6rem;
		margin: 0 0.3rem;
		border: 3px solid #d9946b;
		border-top: none;
		border-radius: 0 0 0.75rem 0.75rem;
		opacity: 0.92;
	}
	.bead-card.solved .bead-bracket {
		border-color: #79a97a;
	}
	.bead-bow {
		position: absolute;
		right: 0.55rem;
		top: 0.02rem;
		width: 2.2rem;
		height: 1.15rem;
		z-index: 3;
		animation: bow-pop 0.45s cubic-bezier(0.34, 1.5, 0.64, 1) 0.18s both;
	}
	.bow-loop {
		position: absolute;
		top: 0.12rem;
		width: 0.95rem;
		height: 0.8rem;
		border-radius: 60% 60% 60% 60% / 70% 70% 40% 40%;
		background: linear-gradient(180deg, #f7a193, #e0705f);
		border: 2px solid #c65b4d;
	}
	.bow-loop.l {
		left: 0.1rem;
		rotate: -18deg;
	}
	.bow-loop.r {
		right: 0.1rem;
		rotate: 18deg;
	}
	.bow-knot {
		position: absolute;
		left: 50%;
		top: 0.28rem;
		width: 0.62rem;
		height: 0.62rem;
		translate: -50% 0;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffc2b6, #dd6c5c);
		border: 2px solid #c65b4d;
		z-index: 1;
	}
	.bead-legend {
		margin: 0.38rem 0 0.55rem;
		text-align: center;
		font-size: 0.82rem;
		font-weight: 700;
		color: #8b6f52;
	}
	.bead-tray {
		padding: 0.5rem 0.65rem 0.65rem;
		border-radius: 1rem;
		border: 2px solid #c89a62;
		background:
			repeating-linear-gradient(90deg, transparent 0 1.5rem, rgba(96, 62, 30, 0.12) 1.5rem 1.56rem),
			linear-gradient(180deg, #eec58f, #d6a468);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.35),
			0 4px 0 rgba(96, 62, 30, 0.14);
	}
	.tray-label {
		display: block;
		text-align: center;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: #5f4327;
		margin-bottom: 0.4rem;
	}
	.bead-options {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.95rem;
		flex-wrap: wrap;
	}
	.bead-option {
		width: 4rem;
		height: 4rem;
		padding: 0.42rem;
		border-radius: 1.2rem;
		border: 3px solid #f7e5c5;
		background: radial-gradient(circle at 50% 42%, #fffdf7, #f6e8d2);
		box-shadow:
			0 4px 0 rgba(96, 62, 30, 0.2),
			inset 0 2px 0 rgba(255, 255, 255, 0.7);
		display: grid;
		place-items: center;
		cursor: pointer;
		transition:
			transform 0.15s ease,
			border-color 0.2s ease,
			opacity 0.2s ease;
	}
	.bead-option:hover:not(:disabled) {
		transform: translateY(-2px);
	}
	.bead-option .bead-option-sticker {
		display: block;
		width: 2.6rem;
		aspect-ratio: 1;
	}
	.bead-option-sticker :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.bead-option.chosen {
		border-color: #6cab6f;
		box-shadow:
			0 0 0 3px rgba(93, 168, 95, 0.26),
			0 4px 0 rgba(96, 62, 30, 0.2);
	}
	.bead-option.dim {
		opacity: 0.36;
	}
	.bead-option.wrong {
		border-color: var(--coral);
		background: #fde8e5;
		animation: proto-shake 0.45s ease;
	}
	.bead-option:disabled {
		cursor: default;
	}

	/* ── C — Bunny's pattern path ──────────────────────────────────────────── */
	.hop-stage {
		position: relative;
		max-width: 26.5rem;
		margin: 0.45rem auto 0;
	}
	.path-scene {
		position: relative;
		overflow: hidden;
		padding: 0.42rem 0.75rem 0.78rem;
		border-radius: 1.5rem;
		border: 3px solid #cfe3ef;
		background: linear-gradient(
			180deg,
			#cdebfd 0%,
			#e6f5fe 32%,
			#c2e4ab 40%,
			#a7d8c2 48%,
			#8acbe8 60%,
			#72bee0 100%
		);
		box-shadow:
			0 6px 0 rgba(96, 62, 30, 0.1),
			0 12px 20px rgba(96, 62, 30, 0.1);
	}
	.path-sun {
		position: absolute;
		top: 0.72rem;
		right: 0.95rem;
		z-index: 0;
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 38%, #fff8cc, #ffe06a 60%, #f6c33c);
		box-shadow:
			0 0 0 0.42rem rgba(255, 224, 106, 0.26),
			0 0 1rem rgba(255, 214, 92, 0.45);
	}
	.path-cloud {
		position: absolute;
		top: 0.9rem;
		left: 1.4rem;
		z-index: 0;
		width: 2.6rem;
		height: 0.78rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.9);
		box-shadow: 0 0.36rem 0 -0.04rem rgba(255, 255, 255, 0.9);
		opacity: 0.92;
	}
	.path-cloud::before {
		content: '';
		position: absolute;
		left: 0.45rem;
		top: -0.5rem;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.94);
	}
	.path-lane {
		position: relative;
		z-index: 1;
		height: 2.7rem;
	}
	.path-bunny {
		position: absolute;
		left: 0;
		top: 0;
		z-index: 4;
		width: 2.3rem;
		height: 2.3rem;
		margin: -1.15rem 0 0 -1.15rem;
		pointer-events: none;
		opacity: 0;
		transition: transform 0.18s cubic-bezier(0.3, 0.8, 0.5, 1);
	}
	.path-bunny.ready {
		opacity: 1;
	}
	.path-bunny-inner {
		display: block;
		width: 100%;
		height: 100%;
		animation: bunny-hop 0.195s ease;
	}
	.path-bunny-inner :global(.sticker-face) {
		width: 100%;
	}
	.path-stones {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-columns: repeat(var(--spots), minmax(0, 1fr));
		gap: 0.22rem;
		align-items: center;
		justify-items: center;
		width: 100%;
		max-width: 23rem;
		margin: 0 auto;
		padding: 0.1rem 0 0.55rem;
	}
	.path-stone {
		position: relative;
		display: grid;
		place-items: center;
		width: min(100%, 3.05rem);
		aspect-ratio: 1;
		min-width: 0;
		justify-self: center;
	}
	.path-sticker {
		position: relative;
		z-index: 1;
		display: block;
		width: 100%;
		height: 100%;
		filter: drop-shadow(0 3px 0 rgba(40, 80, 110, 0.2));
	}
	.path-sticker :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.path-stone::after {
		content: '';
		position: absolute;
		left: 4%;
		right: 4%;
		bottom: -0.34rem;
		height: 0.46rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.5);
		box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.32);
		z-index: 0;
		opacity: 0;
	}
	.path-stone:not(.path-slot)::after,
	.path-slot.filled::after {
		opacity: 1;
	}
	.path-slot {
		border-radius: 50%;
		border: 2.5px dashed rgba(255, 253, 247, 0.9);
		background: rgba(255, 253, 247, 0.3);
	}
	.path-slot.filled {
		border-color: transparent;
		background: transparent;
	}
	.path-empty {
		font-size: 1.35rem;
		font-weight: 800;
		color: #fffdf7;
		text-shadow: 0 1px 0 rgba(50, 105, 135, 0.45);
	}
	.path-slot .mini-sparks {
		inset: -1.4rem;
	}
	.path-pop {
		animation: stone-pop 0.45s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.path-stone.bunny-on .path-sticker {
		animation: stone-bob 0.2s ease;
	}
	.path-stone.bunny-on::after {
		background: rgba(255, 255, 255, 0.85);
		box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.45);
	}
	.path-dock {
		position: relative;
		z-index: 1;
		margin-top: 0.45rem;
		padding: 0.48rem 0.6rem 0.62rem;
		border-radius: 1rem;
		border: 2px solid #cfe4ef;
		background: rgba(255, 253, 247, 0.86);
		box-shadow: 0 4px 0 rgba(50, 90, 110, 0.1);
	}
	.dock-label {
		display: block;
		text-align: center;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: #6c7f8c;
		margin-bottom: 0.4rem;
	}
	.path-options {
		display: flex;
		justify-content: center;
		gap: 0.9rem;
		flex-wrap: wrap;
	}
	.path-option {
		width: 4.1rem;
		height: 4.1rem;
		padding: 0.42rem;
		border-radius: 1.2rem;
		border: 3px solid #cfe7f3;
		background: radial-gradient(circle at 50% 42%, #fffdf7, #eaf6fc);
		box-shadow:
			0 4px 0 rgba(40, 90, 120, 0.16),
			inset 0 2px 0 rgba(255, 255, 255, 0.8);
		display: grid;
		place-items: center;
		cursor: pointer;
		transition:
			transform 0.15s ease,
			border-color 0.2s ease,
			opacity 0.2s ease;
	}
	.path-option:hover:not(:disabled) {
		transform: translateY(-2px);
	}
	.path-option-sticker {
		display: block;
		width: 2.65rem;
		aspect-ratio: 1;
	}
	.path-option-sticker :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.path-option.chosen {
		border-color: #6cab6f;
		box-shadow:
			0 0 0 3px rgba(93, 168, 95, 0.26),
			0 4px 0 rgba(40, 90, 120, 0.16);
	}
	.path-option.dim {
		opacity: 0.36;
	}
	.path-option.wrong {
		border-color: var(--coral);
		background: #fde8e5;
		animation: proto-shake 0.45s ease;
	}
	.path-option:disabled {
		cursor: default;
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
	@keyframes wagon-roll-in {
		0% {
			translate: 1.5rem 0;
			rotate: 8deg;
			scale: 0.85;
			opacity: 0;
		}
		100% {
			translate: 0 0;
			rotate: 0deg;
			scale: 1;
			opacity: 1;
		}
	}
	@keyframes chuff {
		0% {
			opacity: 0.85;
			translate: 0 0;
			scale: 0.7;
		}
		100% {
			opacity: 0;
			translate: 0.45rem -1.1rem;
			scale: 1.45;
		}
	}
	@keyframes engine-bounce {
		0%,
		100% {
			translate: 0 0;
			rotate: 0deg;
		}
		50% {
			translate: 0 -0.14rem;
			rotate: -2deg;
		}
	}
	@keyframes bead-thread-in {
		0% {
			translate: 0 -1.2rem;
			rotate: -30deg;
			scale: 0.55;
			opacity: 0;
		}
		60% {
			opacity: 1;
		}
		100% {
			translate: 0 0;
			rotate: 0deg;
			scale: 1;
			opacity: 1;
		}
	}
	@keyframes bow-pop {
		0% {
			scale: 0.2;
			opacity: 0;
		}
		65% {
			scale: 1.15;
			opacity: 1;
		}
		100% {
			scale: 1;
			opacity: 1;
		}
	}
	@keyframes stone-pop {
		0% {
			translate: 0 -0.9rem;
			scale: 0.55;
			opacity: 0;
		}
		60% {
			opacity: 1;
		}
		100% {
			translate: 0 0;
			scale: 1;
			opacity: 1;
		}
	}
	@keyframes bunny-hop {
		0% {
			translate: 0 0;
		}
		45% {
			translate: 0 -0.35rem;
			scale: 1.06;
		}
		100% {
			translate: 0 0;
		}
	}
	@keyframes stone-bob {
		0%,
		100% {
			translate: 0 0;
		}
		50% {
			translate: 0 0.16rem;
			scale: 0.96;
		}
	}

	@media (max-width: 760px) {
		.proto-tabs {
			grid-template-columns: 1fr;
		}
		.proto-work {
			grid-template-columns: 1fr;
		}
		.train-scene {
			padding: 0.72rem 0.55rem 0.78rem;
			border-radius: 1.3rem;
		}
		.train-row {
			gap: 0.16rem;
			padding-left: 0;
			padding-right: 0;
		}
		.train-option {
			width: 4rem;
			height: 3.35rem;
		}
		.train-option .option-sticker {
			width: 2.4rem;
		}
		.bead-card {
			padding: 0.8rem 0.55rem 0.72rem;
			border-radius: 1.3rem;
		}
		.bead-row,
		.bead-groups {
			gap: 0.12rem;
			padding: 0 0.05rem;
		}
		.bead-options {
			gap: 0.75rem;
		}
		.bead-option {
			width: 3.8rem;
			height: 3.8rem;
		}
		.bead-option .bead-option-sticker {
			width: 2.45rem;
		}
		.path-scene {
			padding: 0.4rem 0.55rem 0.72rem;
			border-radius: 1.3rem;
		}
		.path-stones {
			gap: 0.12rem;
		}
		.path-options {
			gap: 0.75rem;
		}
		.path-option {
			width: 3.9rem;
			height: 3.9rem;
		}
		.path-option-sticker {
			width: 2.5rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.train-scene.solved .eng-puff.p1,
		.train-scene.solved .eng-puff.p2,
		.train-scene.solved .train-engine,
		.slot-pop,
		.bead-thread-in,
		.bead-bow,
		.path-pop,
		.path-bunny-inner,
		.path-stone.bunny-on .path-sticker,
		.train-option.wrong,
		.bead-option.wrong,
		.path-option.wrong,
		.spark {
			animation: none;
		}
		.spark,
		.mini-sparks {
			display: none;
		}
		.path-bunny {
			transition: none;
		}
	}
</style>
