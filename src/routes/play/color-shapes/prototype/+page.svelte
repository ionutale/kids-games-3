<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Colors and shapes redesign, round 4 (Toy crane
	 * truck interaction + sticker/UI iterations). Three takeable iterations,
	 * switchable by tabs; pure rules live in `#lib/color-shapes-prototype.js`.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { figurePhrase, type WordLocale } from '#lib/color-shapes.js';
	import {
		BOOM_BLOCKS,
		BOOM_PIVOT,
		CRANE_SPOTS,
		DEMO_ROUNDS,
		PROTOTYPE_ITERATIONS,
		PUSH_BLOCKS,
		boomGeom,
		clawGrab,
		clawInitial,
		clawMoveTo,
		clawNext,
		clawReset,
		figureKey,
		isPrototypeIterationKey,
		nearestPushBlock,
		type ClawState,
		type DemoRound,
		type Figure,
		type PrototypeIterationKey
	} from '#lib/color-shapes-prototype.js';
	import ShapeArt from '#lib/components/ShapeArt.svelte';

	const TOTAL = DEMO_ROUNDS.length;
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

	// A — Sandbox gantry crane
	let gantryA = $state<ClawState>(clawInitial());
	let gantryDragging = $state(false);
	let gantryScene = $state<HTMLElement | null>(null);
	let gantryCleanup: (() => void) | null = null;

	// B — Auto boom truck
	let autoB = $state<ClawState>(clawInitial());

	// C — Push-along crane truck
	let pushC = $state<ClawState>(clawInitial());
	let pushPos = $state<number>(PUSH_BLOCKS[0].x);
	let pushDragging = $state(false);
	let pushScene = $state<HTMLElement | null>(null);
	let pushCleanup: (() => void) | null = null;

	const active = $derived(
		PROTOTYPE_ITERATIONS.find((item) => item.key === iteration) ?? PROTOTYPE_ITERATIONS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/color-shapes', { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	const roundA = $derived(DEMO_ROUNDS[gantryA.roundIndex] ?? null);
	const roundB = $derived(DEMO_ROUNDS[autoB.roundIndex] ?? null);
	const roundC = $derived(DEMO_ROUNDS[pushC.roundIndex] ?? null);

	const feedbackA = $derived(
		!roundA || gantryA.finished
			? ''
			: gantryA.solved
				? m.correctTap()
				: gantryA.wrongKey !== null
					? m.tryAgain()
					: ''
	);
	const feedbackB = $derived(
		!roundB || autoB.finished
			? ''
			: autoB.solved
				? m.correctTap()
				: autoB.wrongKey !== null
					? m.tryAgain()
					: ''
	);
	const feedbackC = $derived(
		!roundC || pushC.finished
			? ''
			: pushC.solved
				? m.correctTap()
				: pushC.wrongKey !== null
					? m.tryAgain()
					: ''
	);
	const hookOverLabel = $derived(
		roundA ? figureLabel(roundA.options[gantryA.cursor] ?? roundA.options[0]) : '—'
	);
	const boomOverLabel = $derived(
		roundB ? figureLabel(roundB.options[autoB.cursor] ?? roundB.options[0]) : '—'
	);
	const truckAtLabel = $derived(
		roundC ? figureLabel(roundC.options[pushC.cursor] ?? roundC.options[0]) : '—'
	);
	const boomGeomNow = $derived(boomGeom(autoB.cursor));

	function promptFor(round: DemoRound): string {
		const phrase = figurePhrase(words, locale as WordLocale, round.target, round.fullPrompt);
		return round.fullPrompt ? m.shapes_prompt_full({ phrase }) : m.shapes_prompt_color({ phrase });
	}

	function phraseFor(round: DemoRound): string {
		return figurePhrase(words, locale as WordLocale, round.target, round.fullPrompt);
	}

	function figureLabel(figure: Figure): string {
		return figurePhrase(words, locale as WordLocale, figure, true);
	}

	function keyLabel(key: string | null): string {
		if (!key) return '—';
		const all = DEMO_ROUNDS.flatMap((round) => [round.target, ...round.options]);
		const found = all.find((figure) => figureKey(figure) === key);
		return found ? figureLabel(found) : key;
	}

	// ── A — Sandbox gantry crane ────────────────────────────────────────────
	function nearestSpot(fraction: number): number {
		const percent = fraction * 100;
		let best = 0;
		let bestDist = Infinity;
		for (let index = 0; index < CRANE_SPOTS.length; index++) {
			const dist = Math.abs(CRANE_SPOTS[index] - percent);
			if (dist < bestDist) {
				bestDist = dist;
				best = index;
			}
		}
		return best;
	}
	function cancelGantryDrag(): void {
		if (gantryCleanup) {
			gantryCleanup();
			gantryCleanup = null;
		}
		gantryDragging = false;
	}
	function beginGantryDrag(event: PointerEvent): void {
		if (!roundA || gantryA.solved || gantryA.finished) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		event.preventDefault();
		if (gantryCleanup) cancelGantryDrag();
		const scene = gantryScene;
		if (!scene) return;
		const rect = scene.getBoundingClientRect();
		const pointerId = event.pointerId;
		const round = roundA;
		gantryDragging = true;

		const aim = (clientX: number) => {
			const fraction = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
			gantryA = clawMoveTo(gantryA, round, nearestSpot(fraction));
		};
		const finish = () => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onCancel);
			gantryCleanup = null;
		};
		const onMove = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			if (ev.cancelable) ev.preventDefault();
			aim(ev.clientX);
		};
		const onUp = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			gantryDragging = false;
		};
		const onCancel = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			gantryDragging = false;
		};

		gantryCleanup = finish;
		window.addEventListener('pointermove', onMove, { passive: false });
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onCancel);
	}
	function selectBlockA(index: number): void {
		if (roundA) gantryA = clawMoveTo(gantryA, roundA, index);
	}
	function liftBlockA(): void {
		if (!roundA || gantryA.solved || gantryA.finished) return;
		cancelGantryDrag();
		gantryA = clawGrab(gantryA, roundA);
	}
	function nextGantryA(): void {
		if (!gantryA.solved) return;
		cancelGantryDrag();
		gantryA = clawNext(gantryA, TOTAL);
	}
	function resetGantryA(): void {
		cancelGantryDrag();
		gantryA = clawReset();
	}

	// ── B — Auto boom truck ─────────────────────────────────────────────────
	function tapBlockB(index: number): void {
		if (!roundB || autoB.solved || autoB.finished) return;
		const moved = clawMoveTo(autoB, roundB, index);
		autoB = clawGrab(moved, roundB);
	}
	function nextAutoB(): void {
		if (autoB.solved) autoB = clawNext(autoB, TOTAL);
	}
	function resetAutoB(): void {
		autoB = clawReset();
	}

	// ── C — Push-along crane truck ──────────────────────────────────────────
	function cancelPushDrag(): void {
		if (pushCleanup) {
			pushCleanup();
			pushCleanup = null;
		}
		pushDragging = false;
	}
	function beginPushDrag(event: PointerEvent): void {
		if (!roundC || pushC.solved || pushC.finished) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		event.preventDefault();
		if (pushCleanup) cancelPushDrag();
		if (pushC.wrongKey !== null) pushC = { ...pushC, wrongKey: null };
		const scene = pushScene;
		if (!scene) return;
		const rect = scene.getBoundingClientRect();
		const pointerId = event.pointerId;
		const round = roundC;
		const startFraction = ((event.clientX - rect.left) / rect.width) * 100;
		const offset = pushPos - startFraction;
		pushDragging = true;

		const aim = (clientX: number) => {
			const percent = Math.max(
				22,
				Math.min(78, ((clientX - rect.left) / rect.width) * 100 + offset)
			);
			pushPos = percent;
			pushC = clawMoveTo(pushC, round, nearestPushBlock(percent));
		};
		const finish = () => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onCancel);
			pushCleanup = null;
		};
		const snap = () => {
			pushPos = PUSH_BLOCKS[nearestPushBlock(pushPos)]?.x ?? PUSH_BLOCKS[0].x;
		};
		const onMove = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			if (ev.cancelable) ev.preventDefault();
			aim(ev.clientX);
		};
		const onUp = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			pushDragging = false;
			snap();
		};
		const onCancel = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			pushDragging = false;
			snap();
		};

		pushCleanup = finish;
		window.addEventListener('pointermove', onMove, { passive: false });
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onCancel);
	}
	function selectBlockC(index: number): void {
		if (!roundC || pushC.solved || pushC.finished) return;
		cancelPushDrag();
		pushPos = PUSH_BLOCKS[index % PUSH_BLOCKS.length].x;
		pushC = clawMoveTo(pushC, roundC, index);
	}
	function liftBlockC(): void {
		if (!roundC || pushC.solved || pushC.finished) return;
		cancelPushDrag();
		const index = nearestPushBlock(pushPos);
		pushPos = PUSH_BLOCKS[index].x;
		const moved = clawMoveTo(pushC, roundC, index);
		pushC = clawGrab(moved, roundC);
	}
	function nextPushC(): void {
		if (!pushC.solved) return;
		cancelPushDrag();
		pushC = clawNext(pushC, TOTAL);
		pushPos = PUSH_BLOCKS[0].x;
	}
	function resetPushC(): void {
		cancelPushDrag();
		pushC = clawReset();
		pushPos = PUSH_BLOCKS[0].x;
	}

	onDestroy(() => {
		cancelGantryDrag();
		cancelPushDrag();
	});
</script>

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
	<title>Lumi — Colors and shapes redesign round 4 (Toy crane truck iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.shapes_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 4 · Toy crane truck iterations · not shipped</span>
	<h1>3 Toy crane truck interaction + sticker/UI iterations</h1>
	<p>
		Chosen mechanic: <strong>Prize claw — Toy crane truck</strong> (B from round 3) — steer a crane
		over the three realistic shape stickers and lift the one the card asks for into the truck. Three
		concrete iterations: <strong>A Sandbox gantry crane</strong> (drag the hook along the wooden
		beam + Lift!, refined round-3 sandbox), <strong>B Auto boom truck</strong> (tap a block — the
		truck-mounted boom swings over, lifts and loads it automatically),
		<strong>C Push-along crane truck</strong> (drag the whole toy truck along the road + Lift!). Play
		all five demo cards in each, then choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Toy crane truck iterations">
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
			{#if gantryA.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Crane truck complete!</h2>
					<p>You loaded every requested shape onto the truck across all {TOTAL} demo cards.</p>
					<button class="btn" type="button" onclick={resetGantryA}>Play again</button>
				</div>
			{:else if roundA}
				<p class="proto-kicker">Card {gantryA.roundIndex + 1} of {TOTAL} · {roundA.tag}</p>
				<h2 class="proto-title">{promptFor(roundA)}</h2>
				<p class="proto-sub">
					Drag the crane hook along the beam (or tap a block), then press Lift!.
				</p>

				<div class="crane-stage">
					<div
						class="crane-scene"
						class:solved={gantryA.solved}
						class:dragging={gantryDragging}
						bind:this={gantryScene}
					>
						<span class="crane-sun" aria-hidden="true"></span>
						<span class="crane-cloud c1" aria-hidden="true"></span>
						<span class="crane-cloud c2" aria-hidden="true"></span>
						<span class="crane-sand" aria-hidden="true"></span>
						<span class="crane-bucket" aria-hidden="true"></span>
						<span class="crane-spade" aria-hidden="true"></span>
						<span class="crane-beam" aria-hidden="true"></span>
						{#key gantryA.grabs}
							<button
								class="crane-hook"
								class:dragging={gantryDragging}
								class:wrong={gantryA.wrongKey !== null}
								class:solved={gantryA.solved}
								style={`--hook-x: ${CRANE_SPOTS[gantryA.cursor]}%;`}
								type="button"
								aria-label="Crane hook"
								disabled={gantryA.solved}
								onpointerdown={beginGantryDrag}
							>
								<span class="crane-trolley" aria-hidden="true"><i></i><i></i></span>
								<span class="crane-cable" aria-hidden="true"></span>
								<span class="crane-grabber" aria-hidden="true"><i></i><i></i></span>
								{#if gantryA.solved}
									<span class="crane-held">
										<ShapeArt
											shape={roundA.target.shape}
											color={roundA.target.color}
											happy={true}
										/>
									</span>
								{/if}
							</button>
						{/key}
						<div class="crane-blocks">
							{#each roundA.options as option, index (figureKey(option))}
								<button
									class="crane-block"
									class:cursor={gantryA.cursor === index}
									class:wrong={gantryA.wrongKey === figureKey(option)}
									class:grabbed={gantryA.solved && gantryA.chosenKey === figureKey(option)}
									class:dim={gantryA.solved && gantryA.chosenKey !== figureKey(option)}
									type="button"
									disabled={gantryA.solved}
									aria-label={figureLabel(option)}
									aria-pressed={gantryA.cursor === index}
									onclick={() => selectBlockA(index)}
								>
									<ShapeArt
										shape={option.shape}
										color={option.color}
										happy={gantryA.solved && gantryA.chosenKey === figureKey(option)}
										i={index}
									/>
								</button>
							{/each}
						</div>
						{#if gantryA.solved}
							{@render sparkles()}
						{/if}
					</div>

					<div class="crane-controls">
						<button
							class="btn crane-lever"
							type="button"
							disabled={gantryA.solved}
							onclick={liftBlockA}
						>
							Lift!
						</button>
					</div>

					<div class="crane-truck" aria-hidden="true">
						<span class="crane-cab"><i class="crane-window"></i></span>
						<span class="crane-bed">
							{#each DEMO_ROUNDS as round, index (round.id)}
								{@const filled =
									index < gantryA.roundIndex || (gantryA.solved && index === gantryA.roundIndex)}
								<span class="crane-slot" class:filled>
									{#if filled}
										<span class="crane-slot-sticker">
											<ShapeArt
												shape={round.target.shape}
												color={round.target.color}
												happy={gantryA.solved && index === gantryA.roundIndex}
											/>
										</span>
									{/if}
								</span>
							{/each}
						</span>
						<span class="crane-wheel crane-wheel-a"></span>
						<span class="crane-wheel crane-wheel-b"></span>
					</div>
				</div>

				<p
					class="feedback"
					class:good={gantryA.solved}
					class:retry={gantryA.wrongKey !== null}
					aria-live="polite"
				>
					{feedbackA}
				</p>
				{#if gantryA.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextGantryA}>
							{gantryA.roundIndex + 1 >= TOTAL ? 'Finish shapes' : 'Next shape'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if iteration === 'B'}
			{#if autoB.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Boom truck complete!</h2>
					<p>You loaded every requested shape onto the truck across all {TOTAL} demo cards.</p>
					<button class="btn" type="button" onclick={resetAutoB}>Play again</button>
				</div>
			{:else if roundB}
				<p class="proto-kicker">Card {autoB.roundIndex + 1} of {TOTAL} · {roundB.tag}</p>
				<h2 class="proto-title">{promptFor(roundB)}</h2>
				<p class="proto-sub">
					Tap the shape the truck should lift — the boom swings over and loads it into the truck.
				</p>

				<div class="boom-stage">
					<div
						class="boom-scene"
						class:solved={autoB.solved}
						class:wrong={autoB.wrongKey !== null && !autoB.solved}
					>
						<span class="boom-sun" aria-hidden="true"></span>
						<span class="boom-cloud c1" aria-hidden="true"></span>
						<span class="boom-cloud c2" aria-hidden="true"></span>
						<span class="boom-sand" aria-hidden="true"></span>
						{#each BOOM_BLOCKS as spot, index (index)}
							<span
								class="boom-pile"
								style={`--bx: ${spot.x}%; --by: ${spot.y}%;`}
								aria-hidden="true"
							></span>
						{/each}
						<span class="boom-truck" aria-hidden="true">
							<span class="boom-cab"><i class="boom-window"></i></span>
							<span class="boom-base"><i></i><i></i></span>
							<span class="boom-wheel w1"></span>
							<span class="boom-wheel w2"></span>
						</span>
						<div
							class="boom-arm"
							style={`left: ${BOOM_PIVOT.x}%; top: ${BOOM_PIVOT.y}%; width: ${boomGeomNow.length}%; transform: rotate(${boomGeomNow.angle}deg);`}
							aria-hidden="true"
						></div>
						<div
							class="boom-hook"
							style={`left: ${boomGeomNow.x}%; top: ${boomGeomNow.y}%;`}
							aria-hidden="true"
						>
							{#key autoB.grabs}
								<span
									class="boom-hook-inner"
									class:wrong={autoB.wrongKey !== null}
									class:solved={autoB.solved}
								>
									<span class="boom-pulley"></span>
									<span class="boom-cable"></span>
									<span class="boom-grabber"><i></i><i></i></span>
									{#if autoB.solved}
										<span class="boom-held">
											<ShapeArt
												shape={roundB.target.shape}
												color={roundB.target.color}
												happy={true}
											/>
										</span>
									{/if}
								</span>
							{/key}
						</div>
						{#each roundB.options as option, index (figureKey(option))}
							{@const spot = BOOM_BLOCKS[index % BOOM_BLOCKS.length]}
							<button
								class="boom-block"
								class:cursor={autoB.cursor === index}
								class:wrong={autoB.wrongKey === figureKey(option)}
								class:grabbed={autoB.solved && autoB.chosenKey === figureKey(option)}
								class:dim={autoB.solved && autoB.chosenKey !== figureKey(option)}
								style={`--bx: ${spot.x}%; --by: ${spot.y}%;`}
								type="button"
								disabled={autoB.solved}
								aria-label={figureLabel(option)}
								aria-pressed={autoB.cursor === index}
								onclick={() => tapBlockB(index)}
							>
								<ShapeArt
									shape={option.shape}
									color={option.color}
									happy={autoB.solved && autoB.chosenKey === figureKey(option)}
									i={index}
								/>
							</button>
						{/each}
						{#if autoB.solved}
							{@render sparkles()}
						{/if}
					</div>

					<div class="boom-trailer" aria-hidden="true">
						<span class="boom-trailer-hitch"></span>
						<span class="boom-trailer-bed">
							{#each DEMO_ROUNDS as round, index (round.id)}
								{@const filled =
									index < autoB.roundIndex || (autoB.solved && index === autoB.roundIndex)}
								<span class="boom-slot" class:filled>
									{#if filled}
										<span class="boom-slot-sticker">
											<ShapeArt
												shape={round.target.shape}
												color={round.target.color}
												happy={autoB.solved && index === autoB.roundIndex}
											/>
										</span>
									{/if}
								</span>
							{/each}
						</span>
						<span class="boom-trailer-wheel tw1"></span>
						<span class="boom-trailer-wheel tw2"></span>
					</div>
				</div>

				<p
					class="feedback"
					class:good={autoB.solved}
					class:retry={autoB.wrongKey !== null}
					aria-live="polite"
				>
					{feedbackB}
				</p>
				{#if autoB.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextAutoB}>
							{autoB.roundIndex + 1 >= TOTAL ? 'Finish shapes' : 'Next shape'}
						</button>
					</div>
				{/if}
			{/if}
		{:else}
			{#if pushC.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Crane truck complete!</h2>
					<p>You parked and loaded every requested shape across all {TOTAL} demo cards.</p>
					<button class="btn" type="button" onclick={resetPushC}>Play again</button>
				</div>
			{:else if roundC}
				<p class="proto-kicker">Card {pushC.roundIndex + 1} of {TOTAL} · {roundC.tag}</p>
				<h2 class="proto-title">{promptFor(roundC)}</h2>
				<p class="proto-sub">
					Drag the crane truck along the road (or tap a block) to park in front of a shape, then
					press Lift!.
				</p>

				<div class="push-stage">
					<div class="push-scene" class:solved={pushC.solved} bind:this={pushScene}>
						<span class="push-sun" aria-hidden="true"></span>
						<span class="push-cloud c1" aria-hidden="true"></span>
						<span class="push-cloud c2" aria-hidden="true"></span>
						<span class="push-ground" aria-hidden="true"></span>
						<span class="push-road" aria-hidden="true"></span>
						{#each PUSH_BLOCKS as spot, index (index)}
							<span
								class="push-pile"
								style={`--bx: ${spot.x}%; --by: ${spot.y}%;`}
								aria-hidden="true"
							></span>
						{/each}
						{#each roundC.options as option, index (figureKey(option))}
							{@const spot = PUSH_BLOCKS[index % PUSH_BLOCKS.length]}
							<button
								class="push-block"
								class:cursor={pushC.cursor === index}
								class:wrong={pushC.wrongKey === figureKey(option)}
								class:grabbed={pushC.solved && pushC.chosenKey === figureKey(option)}
								class:dim={pushC.solved && pushC.chosenKey !== figureKey(option)}
								style={`--bx: ${spot.x}%; --by: ${spot.y}%;`}
								type="button"
								disabled={pushC.solved}
								aria-label={figureLabel(option)}
								aria-pressed={pushC.cursor === index}
								onclick={() => selectBlockC(index)}
							>
								<ShapeArt
									shape={option.shape}
									color={option.color}
									happy={pushC.solved && pushC.chosenKey === figureKey(option)}
									i={index}
								/>
							</button>
						{/each}
						<div
							class="push-crane"
							class:dragging={pushDragging}
							style={`left: ${pushPos}%;`}
							aria-hidden="true"
						>
							<span class="push-pole"></span>
							{#key pushC.grabs}
								<span
									class="push-hook"
									class:wrong={pushC.wrongKey !== null}
									class:solved={pushC.solved}
								>
									<span class="push-pulley"></span>
									<span class="push-cable"></span>
									<span class="push-grabber"><i></i><i></i></span>
									{#if pushC.solved}
										<span class="push-held">
											<ShapeArt
												shape={roundC.target.shape}
												color={roundC.target.color}
												happy={true}
											/>
										</span>
									{/if}
								</span>
							{/key}
						</div>
						<button
							class="push-truck"
							class:dragging={pushDragging}
							type="button"
							aria-label="Crane truck"
							disabled={pushC.solved}
							style={`left: ${pushPos}%;`}
							onpointerdown={beginPushDrag}
						>
							<span class="push-cab" aria-hidden="true"><i class="push-window"></i></span>
							<span class="push-bed" aria-hidden="true">
								<i class="push-bed-ridge"></i><i class="push-bed-ridge"></i><i
									class="push-bed-ridge"
								></i>
							</span>
							<span class="push-wheel push-wheel-a" aria-hidden="true"></span>
							<span class="push-wheel push-wheel-b" aria-hidden="true"></span>
						</button>
						{#if pushC.solved}
							{@render sparkles()}
						{/if}
					</div>

					<div class="push-controls">
						<button
							class="btn push-lift"
							type="button"
							disabled={pushC.solved}
							onclick={liftBlockC}
						>
							Lift!
						</button>
					</div>

					<div class="push-cargo" aria-hidden="true">
						{#each DEMO_ROUNDS as round, index (round.id)}
							{@const filled =
								index < pushC.roundIndex || (pushC.solved && index === pushC.roundIndex)}
							<span class="push-slot" class:filled>
								{#if filled}
									<span class="push-slot-sticker">
										<ShapeArt
											shape={round.target.shape}
											color={round.target.color}
											happy={pushC.solved && index === pushC.roundIndex}
										/>
									</span>
								{/if}
							</span>
						{/each}
					</div>
				</div>

				<p
					class="feedback"
					class:good={pushC.solved}
					class:retry={pushC.wrongKey !== null}
					aria-live="polite"
				>
					{feedbackC}
				</p>
				{#if pushC.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextPushC}>
							{pushC.roundIndex + 1 >= TOTAL ? 'Finish shapes' : 'Next shape'}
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
					<dt>Card</dt>
					<dd>{gantryA.finished ? 'done' : `${gantryA.roundIndex + 1} of ${TOTAL}`}</dd>
				</div>
				<div>
					<dt>Prompt</dt>
					<dd>{roundA ? promptFor(roundA) : '—'}</dd>
				</div>
				<div>
					<dt>Target</dt>
					<dd>{roundA ? figureLabel(roundA.target) : '—'}</dd>
				</div>
				<div>
					<dt>Hook over</dt>
					<dd>{hookOverLabel}</dd>
				</div>
				<div>
					<dt>Lift</dt>
					<dd>{keyLabel(gantryA.wrongKey ?? gantryA.chosenKey)}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{gantryA.finished
							? 'finished'
							: gantryA.solved
								? 'loaded'
								: gantryA.wrongKey !== null
									? 'try again'
									: gantryDragging
										? 'dragging hook'
										: 'drag or tap + Lift'}
					</dd>
				</div>
			</dl>
		{:else if iteration === 'B'}
			<dl class="proto-state">
				<div>
					<dt>Card</dt>
					<dd>{autoB.finished ? 'done' : `${autoB.roundIndex + 1} of ${TOTAL}`}</dd>
				</div>
				<div>
					<dt>Prompt</dt>
					<dd>{roundB ? promptFor(roundB) : '—'}</dd>
				</div>
				<div>
					<dt>Target</dt>
					<dd>{roundB ? figureLabel(roundB.target) : '—'}</dd>
				</div>
				<div>
					<dt>Boom over</dt>
					<dd>{boomOverLabel}</dd>
				</div>
				<div>
					<dt>Pick</dt>
					<dd>{keyLabel(autoB.wrongKey ?? autoB.chosenKey)}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{autoB.finished
							? 'finished'
							: autoB.solved
								? 'loaded'
								: autoB.wrongKey !== null
									? 'try again'
									: 'tap a shape'}
					</dd>
				</div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div>
					<dt>Card</dt>
					<dd>{pushC.finished ? 'done' : `${pushC.roundIndex + 1} of ${TOTAL}`}</dd>
				</div>
				<div>
					<dt>Prompt</dt>
					<dd>{roundC ? promptFor(roundC) : '—'}</dd>
				</div>
				<div>
					<dt>Target</dt>
					<dd>{roundC ? figureLabel(roundC.target) : '—'}</dd>
				</div>
				<div>
					<dt>Truck at</dt>
					<dd>{truckAtLabel}</dd>
				</div>
				<div>
					<dt>Lift</dt>
					<dd>{keyLabel(pushC.wrongKey ?? pushC.chosenKey)}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{pushC.finished
							? 'finished'
							: pushC.solved
								? 'loaded'
								: pushC.wrongKey !== null
									? 'try again'
									: pushDragging
										? 'pushing truck'
										: 'push or tap + Lift'}
					</dd>
				</div>
			</dl>
		{/if}

		<button
			class="btn secondary proto-reset"
			type="button"
			onclick={() => {
				if (iteration === 'A') resetGantryA();
				else if (iteration === 'B') resetAutoB();
				else resetPushC();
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

	/* ── Shared outdoor sandbox bits (A + B) ───────────────────────────────── */
	.crane-stage,
	.boom-stage {
		max-width: 27rem;
		margin: 0.45rem auto 0;
	}
	.crane-scene,
	.boom-scene {
		position: relative;
		width: min(100%, 26rem);
		aspect-ratio: 4 / 3;
		margin: 0 auto;
		border-radius: 1.4rem;
		border: 3px solid #d8b482;
		overflow: hidden;
		background: linear-gradient(180deg, #bfe5fb 0 44%, #e8f6ff 44% 62%, #e9c48d 62% 100%);
		box-shadow:
			inset 0 6px 14px rgba(255, 255, 255, 0.55),
			0 6px 0 rgba(96, 62, 30, 0.14),
			0 10px 18px rgba(96, 62, 30, 0.12);
		transition:
			border-color 0.18s ease,
			box-shadow 0.18s ease;
	}
	.crane-scene.solved,
	.boom-scene.solved {
		border-color: #6cab6f;
		box-shadow:
			inset 0 6px 14px rgba(255, 255, 255, 0.55),
			0 0 0 5px rgba(93, 168, 95, 0.2),
			0 6px 0 rgba(96, 62, 30, 0.14);
	}
	.crane-scene.solved {
		touch-action: none;
	}
	.crane-sun,
	.boom-sun {
		position: absolute;
		left: 7%;
		top: 9%;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff7c2, #f7c948);
		box-shadow: 0 0 0 0.5rem rgba(255, 238, 160, 0.35);
	}
	.crane-cloud,
	.boom-cloud {
		position: absolute;
		height: 1.15rem;
		border-radius: 999px;
		background: #fffdf7;
		box-shadow:
			0.9rem -0.5rem 0 0.1rem #fffdf7,
			1.9rem -0.1rem 0 0 #fffdf7;
		opacity: 0.92;
	}
	.crane-cloud.c1,
	.boom-cloud.c1 {
		left: 28%;
		top: 12%;
		width: 3.4rem;
	}
	.crane-cloud.c2,
	.boom-cloud.c2 {
		right: 8%;
		top: 22%;
		width: 2.5rem;
		transform: scale(0.82);
	}
	.crane-sand,
	.boom-sand {
		position: absolute;
		left: -4%;
		right: -4%;
		bottom: -8%;
		height: 44%;
		border-radius: 50% 50% 0 0 / 26% 26% 0 0;
		background:
			radial-gradient(circle, rgba(160, 112, 58, 0.22) 0 1.5px, transparent 2px) 0 0 / 1.1rem 0.9rem,
			linear-gradient(180deg, #f2d29b, #dfb270);
		box-shadow: inset 0 5px 0 rgba(255, 250, 235, 0.5);
		z-index: 1;
	}

	/* ── A — Sandbox gantry crane ──────────────────────────────────────────── */
	.crane-scene {
		touch-action: none;
	}
	.crane-bucket {
		position: absolute;
		left: 4%;
		bottom: 7%;
		width: 1.9rem;
		height: 1.5rem;
		background: linear-gradient(180deg, #ffd66b, #f2b23a);
		border: 2px solid #b97c16;
		border-radius: 0.25rem 0.25rem 0.55rem 0.55rem;
		transform: rotate(-8deg);
		z-index: 1;
		opacity: 0.9;
	}
	.crane-bucket::before {
		content: '';
		position: absolute;
		left: 18%;
		right: 18%;
		top: -0.6rem;
		height: 0.7rem;
		border: 2px solid #b97c16;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}
	.crane-spade {
		position: absolute;
		right: 4%;
		bottom: 6%;
		width: 0.42rem;
		height: 1.8rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #e4574f, #c94a43);
		transform: rotate(22deg);
		z-index: 1;
		opacity: 0.9;
	}
	.crane-spade::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.95rem;
		width: 1rem;
		height: 1.15rem;
		transform: translateX(-50%);
		border-radius: 0.2rem 0.2rem 0.6rem 0.6rem;
		background: linear-gradient(180deg, #ffd66b, #f2b23a);
		border: 2px solid #b97c16;
	}
	.crane-beam {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 1.55rem;
		height: 1.05rem;
		border-radius: 0.45rem;
		border: 2px solid #a9743d;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(122, 82, 40, 0.16) 0 0.45rem,
				transparent 0.45rem 1.5rem
			),
			linear-gradient(180deg, #f0c184, #d29a56);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.4),
			0 4px 0 rgba(96, 62, 30, 0.2);
		z-index: 3;
	}
	.crane-hook {
		position: absolute;
		top: 0;
		left: var(--hook-x);
		transform: translateX(-50%);
		width: 4.2rem;
		padding: 0;
		border: none;
		background: transparent;
		display: flex;
		flex-direction: column;
		align-items: center;
		z-index: 4;
		cursor: grab;
		touch-action: none;
		transition: left 0.22s cubic-bezier(0.34, 1.3, 0.64, 1);
	}
	.crane-hook.dragging {
		cursor: grabbing;
	}
	.crane-hook.wrong {
		animation: proto-shake 0.45s ease;
	}
	.crane-hook:disabled {
		cursor: default;
	}
	.crane-hook.solved {
		animation: crane-lift 0.66s cubic-bezier(0.3, 1.1, 0.5, 1) both;
	}
	.crane-trolley {
		position: relative;
		width: 2.8rem;
		height: 1.25rem;
		margin-top: 1.35rem;
		border-radius: 0.4rem;
		border: 2px solid #b96a1e;
		background: linear-gradient(180deg, #ffc84d, #f2a52a);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.4);
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.55rem;
		z-index: 2;
	}
	.crane-trolley i {
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: #5b3a12;
		opacity: 0.55;
	}
	.crane-cable {
		width: 0.22rem;
		height: 2.5rem;
		margin-top: -0.1rem;
		background: repeating-linear-gradient(180deg, #5e6a73 0 0.28rem, #aab7c0 0.28rem 0.4rem);
		border-radius: 999px;
	}
	.crane-grabber {
		position: relative;
		width: 2.7rem;
		height: 1.8rem;
	}
	.crane-grabber::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 1.35rem;
		height: 0.75rem;
		transform: translateX(-50%);
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #ffc84d, #e89a22);
		border: 2px solid #b96a1e;
	}
	.crane-grabber i {
		position: absolute;
		top: 0.6rem;
		width: 0.4rem;
		height: 1.35rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #9ba9b2, #68757e);
		transform-origin: top center;
	}
	.crane-grabber i:first-child {
		left: 0.46rem;
		transform: rotate(26deg);
	}
	.crane-grabber i:last-child {
		right: 0.46rem;
		transform: rotate(-26deg);
	}
	.crane-held {
		width: 3.5rem;
		height: 3.5rem;
		margin-top: -0.25rem;
	}
	.crane-held :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
		animation: proto-pop 0.4s cubic-bezier(0.34, 1.5, 0.64, 1) 0.34s both;
	}
	.crane-blocks {
		position: absolute;
		left: 5%;
		right: 5%;
		bottom: 7%;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.3rem;
		z-index: 2;
	}
	.crane-block {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 5.6rem;
		padding: 0.08rem;
		border: 3px solid transparent;
		border-radius: 1rem;
		background: transparent;
		cursor: pointer;
		touch-action: manipulation;
		transition:
			scale 0.14s ease,
			border-color 0.14s ease,
			background 0.14s ease,
			opacity 0.2s ease,
			filter 0.2s ease;
	}
	.crane-block::before {
		content: '';
		position: absolute;
		left: 8%;
		right: 8%;
		bottom: 2%;
		height: 26%;
		border-radius: 50%;
		background: rgba(163, 112, 55, 0.35);
		z-index: -1;
	}
	.crane-block :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.crane-block:hover:not(:disabled) {
		scale: 1.05;
		border-color: rgba(191, 224, 251, 0.9);
	}
	.crane-block.cursor {
		border-color: var(--honey);
		background: rgba(255, 253, 247, 0.35);
		box-shadow: 3px 3px 0 rgba(245, 166, 35, 0.45);
		scale: 1.04;
	}
	.crane-block.wrong {
		border-color: var(--coral);
		background: rgba(255, 240, 238, 0.6);
		animation: proto-shake 0.45s ease;
	}
	.crane-block.grabbed {
		animation: prize-up 0.36s ease-in both;
	}
	.crane-block.dim {
		opacity: 0.42;
		filter: saturate(0.55);
		scale: 0.92;
	}
	.crane-block:disabled {
		cursor: default;
	}
	.crane-controls {
		display: flex;
		justify-content: center;
		margin-top: 0.7rem;
	}
	.crane-lever {
		min-width: 9.5rem;
		padding: 0.8rem 1.4rem;
		font-size: 1.3rem;
	}
	.crane-lever:disabled {
		opacity: 0.5;
		cursor: default;
		box-shadow: none;
		animation: none;
	}
	.crane-truck {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.25rem;
		width: fit-content;
		margin: 0.85rem auto 0;
		padding-bottom: 0.55rem;
	}
	.crane-cab {
		position: relative;
		width: 2.9rem;
		height: 2.4rem;
		border-radius: 0.8rem 0.5rem 0.4rem 0.4rem;
		border: 2px solid #b97c16;
		background: linear-gradient(180deg, #ffd66b, #f2b23a);
		box-shadow: 0 3px 0 rgba(96, 62, 30, 0.18);
	}
	.crane-window {
		position: absolute;
		right: 0.28rem;
		top: 0.35rem;
		width: 1.2rem;
		height: 0.85rem;
		border-radius: 0.35rem;
		border: 2px solid #fffdf7;
		background: #cdeeff;
	}
	.crane-bed {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.3rem;
		padding: 0.32rem 0.5rem;
		border-radius: 0.5rem;
		border: 2px solid #4f7389;
		background: linear-gradient(180deg, #8fb6c9, #6f97ab);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.35),
			0 3px 0 rgba(96, 62, 30, 0.15);
	}
	.crane-slot {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 0.55rem;
		border: 2px dashed rgba(255, 255, 255, 0.55);
		background: rgba(255, 253, 247, 0.18);
	}
	.crane-slot.filled {
		border-style: solid;
		border-color: #fffdf7;
		background: #fffdf7;
	}
	.crane-slot-sticker {
		display: block;
		width: 86%;
		height: 86%;
	}
	.crane-slot-sticker :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
		animation: proto-pop 0.42s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.crane-wheel {
		position: absolute;
		bottom: 0;
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 50%;
		border: 2px solid #2f2b29;
		background: radial-gradient(circle at 50% 50%, #d9dee2 0 28%, #3e3a38 30% 100%);
	}
	.crane-wheel-a {
		left: 0.4rem;
	}
	.crane-wheel-b {
		right: 0.9rem;
	}

	/* ── B — Auto boom truck ───────────────────────────────────────────────── */
	.boom-truck {
		position: absolute;
		left: 2%;
		bottom: 16%;
		width: 24%;
		height: 34%;
		z-index: 2;
	}
	.boom-cab {
		position: absolute;
		left: 4%;
		bottom: 14%;
		width: 68%;
		height: 58%;
		border-radius: 0.8rem 0.6rem 0.4rem 0.4rem;
		border: 2px solid #b97c16;
		background: linear-gradient(180deg, #ffd66b, #f2b23a);
		box-shadow: 0 3px 0 rgba(96, 62, 30, 0.18);
	}
	.boom-window {
		position: absolute;
		right: 12%;
		top: 18%;
		width: 42%;
		height: 36%;
		border-radius: 0.35rem;
		border: 2px solid #fffdf7;
		background: #cdeeff;
	}
	.boom-base {
		position: absolute;
		left: 52%;
		top: -10%;
		width: 3.1rem;
		height: 1.55rem;
		transform: translateX(-50%);
		border-radius: 999px;
		border: 2px solid #b85048;
		background: linear-gradient(180deg, #f28d82, #e27066);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.35),
			0 3px 0 rgba(96, 62, 30, 0.18);
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		z-index: 3;
	}
	.boom-base i {
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #fff3a8;
		box-shadow: 0 0 4px rgba(255, 243, 168, 0.8);
	}
	.boom-wheel {
		position: absolute;
		bottom: 0;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		border: 2px solid #2f2b29;
		background: radial-gradient(circle at 50% 50%, #d9dee2 0 28%, #3e3a38 30% 100%);
	}
	.boom-wheel.w1 {
		left: 8%;
	}
	.boom-wheel.w2 {
		right: 8%;
	}
	.boom-pile,
	.push-pile {
		position: absolute;
		left: var(--bx);
		top: calc(var(--by) + 4.5%);
		width: 5.8rem;
		height: 2.1rem;
		margin: -1.05rem 0 0 -2.9rem;
		border-radius: 50%;
		background: radial-gradient(
			circle at 45% 40%,
			rgba(255, 246, 224, 0.5),
			rgba(163, 112, 55, 0.35)
		);
		pointer-events: none;
		z-index: 1;
	}
	.boom-arm {
		position: absolute;
		height: 0.82rem;
		margin-top: -0.41rem;
		transform-origin: 0 50%;
		border-radius: 0.42rem;
		border: 2px solid #b97c16;
		background: repeating-linear-gradient(135deg, #ffc84d 0 0.5rem, #f2a52a 0.5rem 1rem);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.35),
			0 3px 0 rgba(96, 62, 30, 0.18);
		z-index: 4;
		transition:
			width 0.4s cubic-bezier(0.3, 1.1, 0.5, 1),
			transform 0.4s cubic-bezier(0.3, 1.1, 0.5, 1);
	}
	.boom-arm::after {
		content: '';
		position: absolute;
		right: -0.5rem;
		top: 50%;
		width: 0.95rem;
		height: 0.95rem;
		transform: translateY(-50%);
		border-radius: 50%;
		border: 2px solid #6e7b85;
		background: radial-gradient(circle at 40% 35%, #eef2f5, #a9b5bd);
	}
	.boom-hook {
		position: absolute;
		width: 3.8rem;
		transform: translateX(-50%);
		display: flex;
		justify-content: center;
		z-index: 5;
		pointer-events: none;
		transition:
			left 0.4s cubic-bezier(0.3, 1.1, 0.5, 1),
			top 0.4s cubic-bezier(0.3, 1.1, 0.5, 1);
	}
	.boom-hook-inner,
	.push-hook {
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
	}
	.boom-hook-inner.wrong,
	.push-hook.wrong {
		animation: proto-shake 0.45s ease;
	}
	.boom-hook-inner.solved {
		animation: boom-reel 0.66s cubic-bezier(0.3, 1.1, 0.5, 1) both;
	}
	.boom-pulley,
	.push-pulley {
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 50%;
		border: 2px solid #6e7b85;
		background: radial-gradient(circle at 40% 35%, #eef2f5, #a9b5bd);
	}
	.boom-cable,
	.push-cable {
		width: 0.2rem;
		height: 1.4rem;
		background: repeating-linear-gradient(180deg, #5e6a73 0 0.24rem, #aab7c0 0.24rem 0.36rem);
		border-radius: 999px;
	}
	.boom-grabber,
	.push-grabber {
		position: relative;
		width: 2.4rem;
		height: 1.55rem;
	}
	.boom-grabber::before,
	.push-grabber::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 1.2rem;
		height: 0.68rem;
		transform: translateX(-50%);
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #ffc84d, #e89a22);
		border: 2px solid #b96a1e;
	}
	.boom-grabber i,
	.push-grabber i {
		position: absolute;
		top: 0.55rem;
		width: 0.36rem;
		height: 1.2rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #9ba9b2, #68757e);
		transform-origin: top center;
	}
	.boom-grabber i:first-child,
	.push-grabber i:first-child {
		left: 0.4rem;
		transform: rotate(26deg);
	}
	.boom-grabber i:last-child,
	.push-grabber i:last-child {
		right: 0.4rem;
		transform: rotate(-26deg);
	}
	.boom-held,
	.push-held {
		width: 3.4rem;
		height: 3.4rem;
		margin-top: -0.2rem;
	}
	.boom-held :global(svg),
	.push-held :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
		animation: proto-pop 0.4s cubic-bezier(0.34, 1.5, 0.64, 1) 0.34s both;
	}
	.boom-block,
	.push-block {
		position: absolute;
		left: var(--bx);
		top: var(--by);
		display: grid;
		place-items: center;
		width: 5rem;
		height: 5rem;
		margin: -2.5rem 0 0 -2.5rem;
		padding: 0.24rem;
		border: 3px solid transparent;
		border-radius: 1.1rem;
		background: transparent;
		cursor: pointer;
		touch-action: manipulation;
		transition:
			scale 0.14s ease,
			border-color 0.14s ease,
			background 0.14s ease,
			opacity 0.2s ease,
			filter 0.2s ease;
	}
	.boom-block {
		z-index: 3;
	}
	.push-block {
		z-index: 2;
	}
	.boom-block :global(svg),
	.push-block :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.boom-block:hover:not(:disabled),
	.push-block:hover:not(:disabled) {
		scale: 1.06;
		border-color: rgba(191, 224, 251, 0.9);
	}
	.boom-block.cursor,
	.push-block.cursor {
		border-color: var(--honey);
		background: rgba(255, 253, 247, 0.4);
		box-shadow: 3px 3px 0 rgba(245, 166, 35, 0.45);
		scale: 1.04;
	}
	.boom-block.wrong,
	.push-block.wrong {
		border-color: var(--coral);
		background: rgba(255, 240, 238, 0.6);
		animation: proto-shake 0.45s ease;
	}
	.boom-block.grabbed,
	.push-block.grabbed {
		animation: prize-up 0.36s ease-in both;
	}
	.boom-block.dim,
	.push-block.dim {
		opacity: 0.42;
		filter: saturate(0.55);
		scale: 0.92;
	}
	.boom-block:disabled,
	.push-block:disabled {
		cursor: default;
	}
	.boom-trailer {
		position: relative;
		width: fit-content;
		margin: 0.95rem auto 0;
		padding-bottom: 0.45rem;
		display: flex;
		align-items: center;
	}
	.boom-trailer-hitch {
		width: 1.1rem;
		height: 0.42rem;
		border-radius: 999px;
		background: #b97c16;
		margin-right: -0.2rem;
	}
	.boom-trailer-bed {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.3rem;
		padding: 0.32rem 0.5rem;
		border-radius: 0.5rem;
		border: 2px solid #4f7389;
		background: linear-gradient(180deg, #8fb6c9, #6f97ab);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.35),
			0 3px 0 rgba(96, 62, 30, 0.15);
	}
	.boom-slot {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 0.55rem;
		border: 2px dashed rgba(255, 255, 255, 0.55);
		background: rgba(255, 253, 247, 0.18);
	}
	.boom-slot.filled {
		border-style: solid;
		border-color: #fffdf7;
		background: #fffdf7;
	}
	.boom-slot-sticker {
		display: block;
		width: 86%;
		height: 86%;
	}
	.boom-slot-sticker :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
		animation: proto-pop 0.42s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.boom-trailer-wheel {
		position: absolute;
		bottom: 0;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		border: 2px solid #2f2b29;
		background: radial-gradient(circle at 50% 50%, #d9dee2 0 28%, #3e3a38 30% 100%);
	}
	.boom-trailer-wheel.tw1 {
		left: 2.3rem;
	}
	.boom-trailer-wheel.tw2 {
		right: 1.2rem;
	}

	/* ── C — Push-along crane truck ────────────────────────────────────────── */
	.push-stage {
		max-width: 27rem;
		margin: 0.45rem auto 0;
	}
	.push-scene {
		position: relative;
		width: min(100%, 26rem);
		aspect-ratio: 4 / 3;
		margin: 0 auto;
		border-radius: 1.4rem;
		border: 3px solid #d8b482;
		overflow: hidden;
		background: linear-gradient(180deg, #bfe5fb 0 40%, #e8f6ff 40% 47%, #e9c48d 47% 100%);
		box-shadow:
			inset 0 6px 14px rgba(255, 255, 255, 0.55),
			0 6px 0 rgba(96, 62, 30, 0.14),
			0 10px 18px rgba(96, 62, 30, 0.12);
		touch-action: none;
		transition:
			border-color 0.18s ease,
			box-shadow 0.18s ease;
	}
	.push-scene.solved {
		border-color: #6cab6f;
		box-shadow:
			inset 0 6px 14px rgba(255, 255, 255, 0.55),
			0 0 0 5px rgba(93, 168, 95, 0.2),
			0 6px 0 rgba(96, 62, 30, 0.14);
	}
	.push-sun {
		position: absolute;
		right: 8%;
		top: 9%;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff7c2, #f7c948);
		box-shadow: 0 0 0 0.45rem rgba(255, 238, 160, 0.35);
	}
	.push-cloud {
		position: absolute;
		height: 1rem;
		border-radius: 999px;
		background: #fffdf7;
		box-shadow:
			0.8rem -0.45rem 0 0.1rem #fffdf7,
			1.7rem -0.1rem 0 0 #fffdf7;
		opacity: 0.92;
	}
	.push-cloud.c1 {
		left: 8%;
		top: 16%;
		width: 3rem;
	}
	.push-cloud.c2 {
		left: 44%;
		top: 9%;
		width: 2.2rem;
		transform: scale(0.8);
	}
	.push-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 53%;
		background:
			radial-gradient(circle, rgba(160, 112, 58, 0.22) 0 1.5px, transparent 2px) 0 0 / 1.1rem 0.9rem,
			linear-gradient(180deg, #f2d29b, #dfb270);
		box-shadow: inset 0 5px 0 rgba(255, 250, 235, 0.5);
		z-index: 1;
	}
	.push-road {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 17%;
		background:
			repeating-linear-gradient(90deg, #f6d66b 0 1.4rem, transparent 1.4rem 2.6rem) 0 55% / 100%
				0.24rem no-repeat,
			linear-gradient(180deg, #8c98a2, #6f7a84);
		box-shadow: inset 0 4px 0 rgba(255, 255, 255, 0.28);
		z-index: 1;
	}
	.push-crane {
		position: absolute;
		left: 27%;
		top: 0;
		bottom: 0;
		width: 0;
		z-index: 3;
		pointer-events: none;
		transition: left 0.22s ease;
	}
	.push-crane.dragging {
		transition: none;
	}
	.push-pole {
		position: absolute;
		left: 0;
		top: 12%;
		bottom: 27%;
		width: 0.56rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0 0;
		border: 2px solid #b97c16;
		background: repeating-linear-gradient(180deg, #ffc84d 0 0.5rem, #f2a52a 0.5rem 1rem);
		box-shadow: 0 2px 0 rgba(96, 62, 30, 0.16);
	}
	.push-hook {
		position: absolute;
		left: 0;
		top: 11%;
		width: 3.6rem;
		transform: translateX(-50%);
	}
	.push-hook.solved {
		animation: boom-reel 0.66s cubic-bezier(0.3, 1.1, 0.5, 1) both;
	}
	.push-truck {
		position: absolute;
		left: 27%;
		bottom: 4%;
		width: 8.8rem;
		height: 4.6rem;
		padding: 0;
		border: none;
		background: transparent;
		transform: translateX(-50%);
		z-index: 4;
		cursor: grab;
		touch-action: none;
		transition: left 0.22s ease;
	}
	.push-truck.dragging {
		transition: none;
		cursor: grabbing;
	}
	.push-truck:disabled {
		cursor: default;
	}
	.push-cab {
		position: absolute;
		left: 0;
		bottom: 0.55rem;
		width: 2.7rem;
		height: 2.6rem;
		border-radius: 0.8rem 0.5rem 0.4rem 0.4rem;
		border: 2px solid #b97c16;
		background: linear-gradient(180deg, #ffd66b, #f2b23a);
		box-shadow: 0 3px 0 rgba(96, 62, 30, 0.18);
	}
	.push-window {
		position: absolute;
		right: 0.28rem;
		top: 0.38rem;
		width: 1.15rem;
		height: 0.85rem;
		border-radius: 0.35rem;
		border: 2px solid #fffdf7;
		background: #cdeeff;
	}
	.push-bed {
		position: absolute;
		left: 2.55rem;
		right: 0;
		bottom: 0.55rem;
		height: 2.15rem;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.7rem;
		border-radius: 0.35rem 0.5rem 0.35rem 0.35rem;
		border: 2px solid #4f7389;
		background: linear-gradient(180deg, #8fb6c9, #6f97ab);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.35),
			0 3px 0 rgba(96, 62, 30, 0.15);
	}
	.push-bed-ridge {
		width: 0.18rem;
		height: 1.1rem;
		border-radius: 999px;
		background: rgba(79, 115, 137, 0.55);
	}
	.push-wheel {
		position: absolute;
		bottom: 0;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		border: 2px solid #2f2b29;
		background: radial-gradient(circle at 50% 50%, #d9dee2 0 28%, #3e3a38 30% 100%);
	}
	.push-wheel-a {
		left: 0.65rem;
	}
	.push-wheel-b {
		right: 1rem;
	}
	.push-controls {
		display: flex;
		justify-content: center;
		margin-top: 0.75rem;
	}
	.push-lift {
		min-width: 9.5rem;
		padding: 0.8rem 1.4rem;
		font-size: 1.3rem;
	}
	.push-lift:disabled {
		opacity: 0.5;
		cursor: default;
		box-shadow: none;
		animation: none;
	}
	.push-cargo {
		display: flex;
		justify-content: center;
		gap: 0.32rem;
		margin: 0.85rem auto 0;
		padding: 0.36rem 0.55rem;
		width: fit-content;
		max-width: 100%;
		border-radius: 0.6rem;
		border: 2px solid #a9743d;
		background: linear-gradient(180deg, #f0c184, #d29a56);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.38),
			0 3px 0 rgba(96, 62, 30, 0.16);
	}
	.push-slot {
		display: grid;
		place-items: center;
		width: 1.95rem;
		height: 1.95rem;
		border-radius: 0.45rem;
		border: 2px dashed rgba(255, 253, 247, 0.7);
		background: rgba(255, 253, 247, 0.28);
	}
	.push-slot.filled {
		border-style: solid;
		border-color: #fffdf7;
		background: #fffdf7;
	}
	.push-slot-sticker {
		display: block;
		width: 86%;
		height: 86%;
	}
	.push-slot-sticker :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
		animation: proto-pop 0.42s cubic-bezier(0.34, 1.5, 0.64, 1) both;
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
	@keyframes proto-pop {
		0% {
			scale: 0.3;
			opacity: 0;
		}
		60% {
			scale: 1.12;
			opacity: 1;
		}
		100% {
			scale: 1;
			opacity: 1;
		}
	}
	@keyframes crane-lift {
		0% {
			translate: 0 0;
		}
		35% {
			translate: 0 5.2rem;
		}
		55% {
			translate: 0 5.2rem;
		}
		100% {
			translate: 0 0.8rem;
		}
	}
	@keyframes boom-reel {
		0% {
			translate: 0 0;
		}
		35% {
			translate: 0 1.4rem;
		}
		55% {
			translate: 0 1.4rem;
		}
		100% {
			translate: 0 -0.4rem;
		}
	}
	@keyframes prize-up {
		0% {
			translate: 0 0;
			scale: 1;
			opacity: 1;
		}
		100% {
			translate: 0 -3.6rem;
			scale: 0.35;
			opacity: 0;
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
		.crane-block {
			height: 4.8rem;
			padding: 0.06rem;
		}
		.crane-hook {
			width: 3.6rem;
		}
		.crane-trolley {
			width: 2.4rem;
			margin-top: 1.15rem;
		}
		.crane-cable {
			height: 2.1rem;
		}
		.crane-held {
			width: 3rem;
			height: 3rem;
		}
		.crane-slot {
			width: 1.75rem;
			height: 1.75rem;
		}
		.crane-cab {
			width: 2.5rem;
			height: 2.15rem;
		}
		.boom-block,
		.push-block {
			width: 4.2rem;
			height: 4.2rem;
			margin: -2.1rem 0 0 -2.1rem;
			padding: 0.16rem;
		}
		.boom-base {
			width: 2.4rem;
			height: 1.3rem;
		}
		.boom-arm {
			height: 0.66rem;
			margin-top: -0.33rem;
		}
		.boom-held,
		.push-held {
			width: 2.8rem;
			height: 2.8rem;
		}
		.boom-slot {
			width: 1.75rem;
			height: 1.75rem;
		}
		.push-truck {
			width: 7.6rem;
			height: 4rem;
		}
		.push-cab {
			width: 2.35rem;
			height: 2.25rem;
		}
		.push-window {
			width: 1rem;
			height: 0.75rem;
		}
		.push-bed {
			left: 2.25rem;
			height: 1.9rem;
		}
		.push-wheel {
			width: 1.25rem;
			height: 1.25rem;
		}
		.push-wheel-a {
			left: 0.55rem;
		}
		.push-wheel-b {
			right: 0.85rem;
		}
		.push-pole {
			bottom: 24%;
			top: 13%;
		}
		.push-hook {
			top: 12%;
		}
		.push-slot {
			width: 1.7rem;
			height: 1.7rem;
		}
		.boom-pile,
		.push-pile {
			width: 4.8rem;
			height: 1.8rem;
			margin: -0.9rem 0 0 -2.4rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.crane-hook.wrong,
		.crane-hook.solved,
		.crane-held :global(svg),
		.crane-block.wrong,
		.crane-block.grabbed,
		.crane-slot-sticker :global(svg),
		.boom-hook-inner.wrong,
		.boom-hook-inner.solved,
		.boom-held :global(svg),
		.boom-block.wrong,
		.boom-block.grabbed,
		.boom-slot-sticker :global(svg),
		.push-hook.wrong,
		.push-hook.solved,
		.push-held :global(svg),
		.push-block.wrong,
		.push-block.grabbed,
		.push-slot-sticker :global(svg),
		.spark {
			animation: none;
		}
		.crane-scene,
		.crane-hook,
		.crane-block,
		.boom-scene,
		.boom-arm,
		.boom-hook,
		.boom-block,
		.push-scene,
		.push-crane,
		.push-truck,
		.push-block {
			transition: none;
		}
		.sparkle-layer {
			display: none;
		}
	}
</style>
