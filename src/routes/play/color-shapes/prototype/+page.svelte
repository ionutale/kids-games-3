<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Colors and shapes redesign, round 3 (Prize claw
	 * interaction + sticker/UI iterations). Three takeable iterations,
	 * switchable by tabs; pure rules live in `#lib/color-shapes-prototype.js`.
	 * Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { figurePhrase, type WordLocale } from '#lib/color-shapes.js';
	import {
		CLAW_SPOTS,
		DEMO_ROUNDS,
		PROTOTYPE_ITERATIONS,
		UFO_SPOTS,
		clawGrab,
		clawInitial,
		clawMoveTo,
		clawNext,
		clawReset,
		clawStep,
		figureKey,
		isPrototypeIterationKey,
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

	// A — Classic arcade claw
	let clawA = $state<ClawState>(clawInitial());

	// B — Toy crane truck
	let craneB = $state<ClawState>(clawInitial());
	let craneDragging = $state(false);
	let craneScene = $state<HTMLElement | null>(null);
	let craneCleanup: (() => void) | null = null;

	// C — UFO catcher
	let ufoC = $state<ClawState>(clawInitial());
	let ufoPos = $state(0);
	let ufoPhase = 0;
	let driftOn = $state(true);
	let alive = true;

	const active = $derived(
		PROTOTYPE_ITERATIONS.find((item) => item.key === iteration) ?? PROTOTYPE_ITERATIONS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/color-shapes', { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	const roundA = $derived(DEMO_ROUNDS[clawA.roundIndex] ?? null);
	const roundB = $derived(DEMO_ROUNDS[craneB.roundIndex] ?? null);
	const roundC = $derived(DEMO_ROUNDS[ufoC.roundIndex] ?? null);

	const feedbackA = $derived(
		!roundA || clawA.finished
			? ''
			: clawA.solved
				? m.correctTap()
				: clawA.wrongKey !== null
					? m.tryAgain()
					: ''
	);
	const feedbackB = $derived(
		!roundB || craneB.finished
			? ''
			: craneB.solved
				? m.correctTap()
				: craneB.wrongKey !== null
					? m.tryAgain()
					: ''
	);
	const feedbackC = $derived(
		!roundC || ufoC.finished
			? ''
			: ufoC.solved
				? m.correctTap()
				: ufoC.wrongKey !== null
					? m.tryAgain()
					: ''
	);
	const clawOverLabel = $derived(
		roundA ? figureLabel(roundA.options[clawA.cursor] ?? roundA.options[0]) : '—'
	);
	const hookOverLabel = $derived(
		roundB ? figureLabel(roundB.options[craneB.cursor] ?? roundB.options[0]) : '—'
	);
	const ufoIndex = $derived(Math.max(0, Math.min(2, Math.round(ufoPos))));
	const saucerOverLabel = $derived(
		roundC ? figureLabel(roundC.options[Math.min(roundC.options.length - 1, ufoIndex)]) : '—'
	);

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

	// ── A — Classic arcade claw ─────────────────────────────────────────────
	function moveClawA(delta: number): void {
		if (roundA) clawA = clawStep(clawA, roundA, delta);
	}
	function selectPrizeA(index: number): void {
		if (roundA) clawA = clawMoveTo(clawA, roundA, index);
	}
	function grabPrizeA(): void {
		if (!roundA || clawA.solved || clawA.finished) return;
		clawA = clawGrab(clawA, roundA);
	}
	function nextClawA(): void {
		if (clawA.solved) clawA = clawNext(clawA, TOTAL);
	}
	function resetClawA(): void {
		clawA = clawReset();
	}

	// ── B — Toy crane truck ─────────────────────────────────────────────────
	function nearestSpot(fraction: number): number {
		const percent = fraction * 100;
		let best = 0;
		let bestDist = Infinity;
		for (let index = 0; index < CLAW_SPOTS.length; index++) {
			const dist = Math.abs(CLAW_SPOTS[index] - percent);
			if (dist < bestDist) {
				bestDist = dist;
				best = index;
			}
		}
		return best;
	}
	function cancelCraneDrag(): void {
		if (craneCleanup) {
			craneCleanup();
			craneCleanup = null;
		}
		craneDragging = false;
	}
	function beginCraneDrag(event: PointerEvent): void {
		if (!roundB || craneB.solved || craneB.finished) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		event.preventDefault();
		if (craneCleanup) cancelCraneDrag();
		const scene = craneScene;
		if (!scene) return;
		const rect = scene.getBoundingClientRect();
		const pointerId = event.pointerId;
		const round = roundB;
		craneDragging = true;

		const aim = (clientX: number) => {
			const fraction = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
			craneB = clawMoveTo(craneB, round, nearestSpot(fraction));
		};
		const finish = () => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onCancel);
			craneCleanup = null;
		};
		const onMove = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			if (ev.cancelable) ev.preventDefault();
			aim(ev.clientX);
		};
		const onUp = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			craneDragging = false;
		};
		const onCancel = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			craneDragging = false;
		};

		craneCleanup = finish;
		window.addEventListener('pointermove', onMove, { passive: false });
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onCancel);
	}
	function selectBlockB(index: number): void {
		if (roundB) craneB = clawMoveTo(craneB, roundB, index);
	}
	function liftBlockB(): void {
		if (!roundB || craneB.solved || craneB.finished) return;
		cancelCraneDrag();
		craneB = clawGrab(craneB, roundB);
	}
	function nextCraneB(): void {
		if (!craneB.solved) return;
		cancelCraneDrag();
		craneB = clawNext(craneB, TOTAL);
	}
	function resetCraneB(): void {
		cancelCraneDrag();
		craneB = clawReset();
	}

	// ── C — UFO catcher ─────────────────────────────────────────────────────
	function attemptUfo(index: number): void {
		if (!roundC || ufoC.solved || ufoC.finished) return;
		const moved = clawMoveTo(ufoC, roundC, index);
		const next = clawGrab(moved, roundC);
		ufoC = next;
		if (next.solved) ufoPos = index;
	}
	function tapUfo(index: number): void {
		if (!roundC || ufoC.solved || ufoC.finished) return;
		ufoPos = index;
		attemptUfo(index);
	}
	function fireBeam(): void {
		if (!roundC || ufoC.solved || ufoC.finished) return;
		const index = Math.max(0, Math.min(roundC.options.length - 1, Math.round(ufoPos)));
		attemptUfo(index);
	}
	function nextUfo(): void {
		if (!ufoC.solved) return;
		ufoC = clawNext(ufoC, TOTAL);
		ufoPhase = 0;
		ufoPos = 0;
	}
	function resetUfo(): void {
		ufoC = clawReset();
		ufoPhase = 0;
		ufoPos = 0;
	}

	onMount(() => {
		driftOn = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		let raf = 0;
		let last = performance.now();
		const tick = (now: number) => {
			const dt = Math.min(64, Math.max(0, now - last));
			last = now;
			if (iteration === 'C' && driftOn && !ufoC.solved && !ufoC.finished) {
				ufoPhase += dt;
				ufoPos = 1 - Math.cos((ufoPhase * Math.PI) / 3000);
			}
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});

	onDestroy(() => {
		alive = false;
		cancelCraneDrag();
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
	<title>Lumi — Colors and shapes redesign round 3 (Prize claw iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.shapes_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 3 · Prize claw iterations · not shipped</span>
	<h1>3 Prize claw interaction + sticker/UI iterations</h1>
	<p>
		Chosen mechanic: <strong>Prize claw</strong> (A from round 2) — steer a grabber over the three
		realistic shape stickers and grab the one the card asks for. Three concrete iterations:
		<strong>A Classic arcade claw</strong>
		(◀ ▶ arrows + Grab!, coral arcade cabinet), <strong>B Toy crane truck</strong> (drag the crane
		hook + Lift! lever, outdoor sandbox + shape truck), <strong>C UFO catcher</strong> (slow-drifting
		saucer + Beam!, glowing space scene). Play all five demo cards in each, then choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Prize claw iterations">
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
			{#if clawA.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Claw machine complete!</h2>
					<p>You grabbed every requested shape across all {TOTAL} demo cards.</p>
					<button class="btn" type="button" onclick={resetClawA}>Play again</button>
				</div>
			{:else if roundA}
				<p class="proto-kicker">Card {clawA.roundIndex + 1} of {TOTAL} · {roundA.tag}</p>
				<h2 class="proto-title">{promptFor(roundA)}</h2>
				<p class="proto-sub">Steer the claw with ◀ ▶ (or tap a shape), then press Grab!.</p>

				<div class="claw-stage">
					{#key clawA.grabs}
						<div class="arcade" class:solved={clawA.solved} class:wrong={clawA.wrongKey !== null}>
							<div class="arcade-bulbs" aria-hidden="true"></div>
							<div class="arcade-marquee">
								<span class="arcade-brand">Prize claw</span>
								<span class="arcade-ticket">{phraseFor(roundA)}</span>
							</div>
							<div class="arcade-window">
								<span class="arcade-glare" aria-hidden="true"></span>
								<span class="claw-rail" aria-hidden="true"></span>
								<div
									class="claw-head"
									style={`--claw-x: ${CLAW_SPOTS[clawA.cursor]}%;`}
									aria-hidden="true"
								>
									<span class="claw-cable"></span>
									<span class="claw-jaws"><i></i><i></i><i></i></span>
									{#if clawA.solved}
										<span class="claw-held">
											<ShapeArt
												shape={roundA.target.shape}
												color={roundA.target.color}
												happy={true}
											/>
										</span>
									{/if}
								</div>
								<div class="claw-pit">
									{#each roundA.options as option, index (figureKey(option))}
										<button
											class="claw-prize"
											class:cursor={clawA.cursor === index}
											class:wrong={clawA.wrongKey === figureKey(option)}
											class:grabbed={clawA.solved && clawA.chosenKey === figureKey(option)}
											class:dim={clawA.solved && clawA.chosenKey !== figureKey(option)}
											type="button"
											disabled={clawA.solved}
											aria-label={figureLabel(option)}
											aria-pressed={clawA.cursor === index}
											onclick={() => selectPrizeA(index)}
										>
											<ShapeArt
												shape={option.shape}
												color={option.color}
												happy={clawA.solved && clawA.chosenKey === figureKey(option)}
												i={index}
											/>
										</button>
									{/each}
								</div>
							</div>
							<div class="arcade-controls">
								<button
									class="arcade-arrow"
									type="button"
									aria-label="Move claw left"
									disabled={clawA.solved}
									onclick={() => moveClawA(-1)}
								>
									◀
								</button>
								<button
									class="btn arcade-grab"
									type="button"
									disabled={clawA.solved}
									onclick={grabPrizeA}
								>
									Grab!
								</button>
								<button
									class="arcade-arrow"
									type="button"
									aria-label="Move claw right"
									disabled={clawA.solved}
									onclick={() => moveClawA(1)}
								>
									▶
								</button>
							</div>
							{#if clawA.solved}
								{@render sparkles()}
							{/if}
						</div>
					{/key}

					<div class="arcade-strip" aria-hidden="true">
						{#each DEMO_ROUNDS as round, index (round.id)}
							{@const filled =
								index < clawA.roundIndex || (clawA.solved && index === clawA.roundIndex)}
							<span class="arcade-stub" class:filled>
								{#if filled}
									<span class="arcade-stub-sticker">
										<ShapeArt
											shape={round.target.shape}
											color={round.target.color}
											happy={clawA.solved && index === clawA.roundIndex}
										/>
									</span>
								{/if}
							</span>
						{/each}
					</div>
				</div>

				<p
					class="feedback"
					class:good={clawA.solved}
					class:retry={clawA.wrongKey !== null}
					aria-live="polite"
				>
					{feedbackA}
				</p>
				{#if clawA.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextClawA}>
							{clawA.roundIndex + 1 >= TOTAL ? 'Finish shapes' : 'Next shape'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if iteration === 'B'}
			{#if craneB.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Crane truck complete!</h2>
					<p>You loaded every requested shape onto the truck across all {TOTAL} demo cards.</p>
					<button class="btn" type="button" onclick={resetCraneB}>Play again</button>
				</div>
			{:else if roundB}
				<p class="proto-kicker">Card {craneB.roundIndex + 1} of {TOTAL} · {roundB.tag}</p>
				<h2 class="proto-title">{promptFor(roundB)}</h2>
				<p class="proto-sub">
					Drag the crane hook along the beam (or tap a block), then press Lift!.
				</p>

				<div class="crane-stage">
					<div
						class="crane-scene"
						class:solved={craneB.solved}
						class:dragging={craneDragging}
						bind:this={craneScene}
					>
						<span class="crane-sun" aria-hidden="true"></span>
						<span class="crane-cloud c1" aria-hidden="true"></span>
						<span class="crane-cloud c2" aria-hidden="true"></span>
						<span class="crane-sand" aria-hidden="true"></span>
						<span class="crane-beam" aria-hidden="true"></span>
						{#key craneB.grabs}
							<button
								class="crane-hook"
								class:dragging={craneDragging}
								class:wrong={craneB.wrongKey !== null}
								class:solved={craneB.solved}
								style={`--hook-x: ${CLAW_SPOTS[craneB.cursor]}%;`}
								type="button"
								aria-label="Crane hook"
								disabled={craneB.solved}
								onpointerdown={beginCraneDrag}
							>
								<span class="crane-trolley" aria-hidden="true"><i></i><i></i></span>
								<span class="crane-cable" aria-hidden="true"></span>
								<span class="crane-grabber" aria-hidden="true"><i></i><i></i></span>
								{#if craneB.solved}
									<span class="crane-held">
										<ShapeArt
											shape={roundB.target.shape}
											color={roundB.target.color}
											happy={true}
										/>
									</span>
								{/if}
							</button>
						{/key}
						<div class="crane-blocks">
							{#each roundB.options as option, index (figureKey(option))}
								<button
									class="crane-block"
									class:cursor={craneB.cursor === index}
									class:wrong={craneB.wrongKey === figureKey(option)}
									class:grabbed={craneB.solved && craneB.chosenKey === figureKey(option)}
									class:dim={craneB.solved && craneB.chosenKey !== figureKey(option)}
									type="button"
									disabled={craneB.solved}
									aria-label={figureLabel(option)}
									aria-pressed={craneB.cursor === index}
									onclick={() => selectBlockB(index)}
								>
									<ShapeArt
										shape={option.shape}
										color={option.color}
										happy={craneB.solved && craneB.chosenKey === figureKey(option)}
										i={index}
									/>
								</button>
							{/each}
						</div>
						{#if craneB.solved}
							{@render sparkles()}
						{/if}
					</div>

					<div class="crane-controls">
						<button
							class="btn crane-lever"
							type="button"
							disabled={craneB.solved}
							onclick={liftBlockB}
						>
							Lift!
						</button>
					</div>

					<div class="crane-truck" aria-hidden="true">
						<span class="crane-cab"><i class="crane-window"></i></span>
						<span class="crane-bed">
							{#each DEMO_ROUNDS as round, index (round.id)}
								{@const filled =
									index < craneB.roundIndex || (craneB.solved && index === craneB.roundIndex)}
								<span class="crane-slot" class:filled>
									{#if filled}
										<span class="crane-slot-sticker">
											<ShapeArt
												shape={round.target.shape}
												color={round.target.color}
												happy={craneB.solved && index === craneB.roundIndex}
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
					class:good={craneB.solved}
					class:retry={craneB.wrongKey !== null}
					aria-live="polite"
				>
					{feedbackB}
				</p>
				{#if craneB.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextCraneB}>
							{craneB.roundIndex + 1 >= TOTAL ? 'Finish shapes' : 'Next shape'}
						</button>
					</div>
				{/if}
			{/if}
		{:else}
			{#if ufoC.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>UFO catcher complete!</h2>
					<p>You beamed up every requested shape across all {TOTAL} demo cards.</p>
					<button class="btn" type="button" onclick={resetUfo}>Play again</button>
				</div>
			{:else if roundC}
				<p class="proto-kicker">Card {ufoC.roundIndex + 1} of {TOTAL} · {roundC.tag}</p>
				<h2 class="proto-title">{promptFor(roundC)}</h2>
				<p class="proto-sub">
					Watch the saucer drift — press Beam! when it's over the right shape, or just tap a shape.
				</p>

				<div class="ufo-stage">
					<div
						class="ufo-scene"
						class:solved={ufoC.solved}
						class:wrong={ufoC.wrongKey !== null && !ufoC.solved}
					>
						<span class="ufo-nebula" aria-hidden="true"></span>
						<div class="ufo-saucer" style={`left: ${22 + ufoPos * 28}%;`} aria-hidden="true">
							<span class="ufo-beam-cone"></span>
							<span class="ufo-dome"><i class="ufo-eye"></i></span>
							<span class="ufo-body"><i></i><i></i><i></i></span>
						</div>
						{#each roundC.options as option, index (figureKey(option))}
							{@const spot = UFO_SPOTS[index % UFO_SPOTS.length]}
							<span class="ufo-pad" style={`--ux: ${spot.x}%; --uy: ${spot.y}%;`} aria-hidden="true"
							></span>
							<button
								class="ufo-token"
								class:wrong={ufoC.wrongKey === figureKey(option)}
								class:locked={ufoC.solved && ufoC.chosenKey === figureKey(option)}
								class:dim={ufoC.solved && ufoC.chosenKey !== figureKey(option)}
								style={`--ux: ${spot.x}%; --uy: ${spot.y}%;`}
								type="button"
								disabled={ufoC.solved}
								aria-label={figureLabel(option)}
								onclick={() => tapUfo(index)}
							>
								<ShapeArt
									shape={option.shape}
									color={option.color}
									happy={ufoC.solved && ufoC.chosenKey === figureKey(option)}
									i={index}
								/>
							</button>
						{/each}
						{#if ufoC.solved}
							{@render sparkles()}
						{/if}
					</div>
					<div class="ufo-controls">
						<button class="ufo-beam-btn" type="button" disabled={ufoC.solved} onclick={fireBeam}>
							Beam!
						</button>
					</div>
				</div>

				<p
					class="feedback"
					class:good={ufoC.solved}
					class:retry={ufoC.wrongKey !== null}
					aria-live="polite"
				>
					{feedbackC}
				</p>
				{#if ufoC.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextUfo}>
							{ufoC.roundIndex + 1 >= TOTAL ? 'Finish shapes' : 'Next shape'}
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
					<dd>{clawA.finished ? 'done' : `${clawA.roundIndex + 1} of ${TOTAL}`}</dd>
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
					<dt>Claw over</dt>
					<dd>{clawOverLabel}</dd>
				</div>
				<div>
					<dt>Grab</dt>
					<dd>{keyLabel(clawA.wrongKey ?? clawA.chosenKey)}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{clawA.finished
							? 'finished'
							: clawA.solved
								? 'prize won'
								: clawA.wrongKey !== null
									? 'try again'
									: 'aim + Grab'}
					</dd>
				</div>
			</dl>
		{:else if iteration === 'B'}
			<dl class="proto-state">
				<div>
					<dt>Card</dt>
					<dd>{craneB.finished ? 'done' : `${craneB.roundIndex + 1} of ${TOTAL}`}</dd>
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
					<dt>Hook over</dt>
					<dd>{hookOverLabel}</dd>
				</div>
				<div>
					<dt>Lift</dt>
					<dd>{keyLabel(craneB.wrongKey ?? craneB.chosenKey)}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{craneB.finished
							? 'finished'
							: craneB.solved
								? 'loaded'
								: craneB.wrongKey !== null
									? 'try again'
									: craneDragging
										? 'dragging hook'
										: 'aim + Lift'}
					</dd>
				</div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div>
					<dt>Card</dt>
					<dd>{ufoC.finished ? 'done' : `${ufoC.roundIndex + 1} of ${TOTAL}`}</dd>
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
					<dt>Saucer over</dt>
					<dd>{saucerOverLabel}</dd>
				</div>
				<div>
					<dt>Beam</dt>
					<dd>{keyLabel(ufoC.wrongKey ?? ufoC.chosenKey)}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{ufoC.finished
							? 'finished'
							: ufoC.solved
								? 'beamed up'
								: ufoC.wrongKey !== null
									? 'try again'
									: driftOn
										? 'drifting'
										: 'pick + Beam'}
					</dd>
				</div>
			</dl>
		{/if}

		<button
			class="btn secondary proto-reset"
			type="button"
			onclick={() => {
				if (iteration === 'A') resetClawA();
				else if (iteration === 'B') resetCraneB();
				else resetUfo();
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

	/* ── A — Classic arcade claw ───────────────────────────────────────────── */
	.claw-stage {
		max-width: 26rem;
		margin: 0.45rem auto 0;
	}
	.arcade {
		position: relative;
		width: min(100%, 18.5rem);
		margin: 0 auto;
		padding: 0.35rem 0.55rem 0.7rem;
		border-radius: 1.8rem;
		border: 3px solid #b85048;
		background: linear-gradient(180deg, #f28d82, #e27066);
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.35),
			0 7px 0 #a9433c,
			0 13px 20px rgba(96, 62, 30, 0.2);
		transition:
			border-color 0.18s ease,
			box-shadow 0.18s ease;
	}
	.arcade.solved {
		border-color: #4f8c52;
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.35),
			0 0 0 5px rgba(93, 168, 95, 0.24),
			0 7px 0 #a9433c,
			0 13px 20px rgba(96, 62, 30, 0.2);
	}
	.arcade.wrong {
		animation: proto-shake 0.45s ease;
	}
	.arcade-bulbs {
		height: 0.5rem;
		margin: 0.1rem 0.6rem 0.22rem;
		border-radius: 999px;
		background: radial-gradient(circle, #fff3a8 0 0.15rem, transparent 0.17rem) 0 50% / 0.72rem
			0.5rem repeat-x;
	}
	.arcade-marquee {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		padding: 0 0.55rem 0.4rem;
	}
	.arcade-brand {
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: #fff5ef;
		text-shadow: 0 1px 0 rgba(122, 48, 40, 0.35);
	}
	.arcade-ticket {
		padding: 0.15rem 0.65rem;
		border-radius: 999px;
		background: #fffdf7;
		color: #4a342e;
		font-size: 0.86rem;
		font-weight: 800;
		white-space: nowrap;
		box-shadow: 0 2px 0 rgba(122, 84, 52, 0.18);
	}
	.arcade-window {
		position: relative;
		height: 12.4rem;
		border-radius: 1.2rem;
		border: 4px solid #fffdf7;
		background:
			radial-gradient(circle at 22% 16%, rgba(255, 255, 255, 0.65) 0 9%, transparent 10%),
			radial-gradient(circle at 78% 22%, rgba(255, 255, 255, 0.35) 0 6%, transparent 7%),
			linear-gradient(180deg, #cdeeff 0 56%, #a9d9f2 56% 68%, #f0c98f 68% 100%);
		box-shadow: inset 0 5px 12px rgba(60, 100, 140, 0.22);
		overflow: hidden;
	}
	.arcade-glare {
		position: absolute;
		left: -20%;
		top: -10%;
		width: 55%;
		height: 120%;
		transform: rotate(18deg);
		background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.28), transparent);
		pointer-events: none;
		z-index: 5;
	}
	.claw-rail {
		position: absolute;
		left: 0;
		right: 0;
		top: 1.55rem;
		height: 0.3rem;
		background: linear-gradient(180deg, #c9d3da, #8e9ca6);
		box-shadow: 0 2px 0 rgba(0, 0, 0, 0.12);
		z-index: 3;
	}
	.claw-head {
		position: absolute;
		top: 0;
		left: var(--claw-x);
		transform: translateX(-50%);
		width: 3.8rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		z-index: 4;
		transition: left 0.24s cubic-bezier(0.34, 1.3, 0.64, 1);
	}
	.arcade.solved .claw-head {
		animation: claw-drop 0.62s cubic-bezier(0.3, 1.1, 0.5, 1) both;
	}
	.claw-cable {
		width: 0.26rem;
		height: 2.2rem;
		background: linear-gradient(90deg, #7d8992, #c8d1d7, #7d8992);
		border-radius: 999px;
	}
	.claw-jaws {
		position: relative;
		width: 2.6rem;
		height: 2.1rem;
	}
	.claw-jaws::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 1.3rem;
		height: 0.75rem;
		transform: translateX(-50%);
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #d7dee3, #96a3ad);
		border: 2px solid #6e7b85;
	}
	.claw-jaws i {
		position: absolute;
		top: 0.55rem;
		width: 0.34rem;
		height: 1.5rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #a9b5bd, #75828c);
		transform-origin: top center;
	}
	.claw-jaws i:nth-child(1) {
		left: 0.35rem;
		transform: rotate(24deg);
	}
	.claw-jaws i:nth-child(2) {
		left: 50%;
		margin-left: -0.17rem;
	}
	.claw-jaws i:nth-child(3) {
		right: 0.35rem;
		transform: rotate(-24deg);
	}
	.claw-held {
		width: 3.5rem;
		height: 3.5rem;
		margin-top: -0.2rem;
	}
	.claw-held :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
		animation: proto-pop 0.4s cubic-bezier(0.34, 1.5, 0.64, 1) 0.34s both;
	}
	.claw-pit {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		bottom: 0.5rem;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.25rem;
		z-index: 2;
	}
	.claw-prize {
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1;
		padding: 0.08rem;
		border: 3px solid transparent;
		border-radius: 0.9rem;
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
	.claw-prize :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.claw-prize:hover:not(:disabled) {
		scale: 1.05;
		border-color: rgba(191, 224, 251, 0.9);
	}
	.claw-prize.cursor {
		border-color: var(--honey);
		background: rgba(255, 253, 247, 0.5);
		box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.28);
		scale: 1.04;
	}
	.claw-prize.wrong {
		border-color: var(--coral);
		background: rgba(255, 240, 238, 0.75);
		animation: proto-shake 0.45s ease;
	}
	.claw-prize.grabbed {
		animation: prize-up 0.36s ease-in both;
	}
	.claw-prize.dim {
		opacity: 0.42;
		filter: saturate(0.55);
		scale: 0.92;
	}
	.claw-prize:disabled {
		cursor: default;
	}
	.arcade-controls {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
		margin-top: 0.75rem;
	}
	.arcade-arrow {
		display: grid;
		place-items: center;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 999px;
		border: 3px solid #fffdf7;
		background: linear-gradient(180deg, #ffd66b, #f2b23a);
		color: #5b3a12;
		font-size: 1.15rem;
		font-weight: 800;
		cursor: pointer;
		box-shadow: 0 4px 0 #c98a1e;
		touch-action: manipulation;
		transition: scale 0.12s ease;
	}
	.arcade-arrow:hover:not(:disabled) {
		scale: 1.08;
	}
	.arcade-arrow:disabled {
		opacity: 0.45;
		cursor: default;
		box-shadow: none;
	}
	.arcade-grab {
		min-width: 8.5rem;
		padding: 0.8rem 1.4rem;
		font-size: 1.3rem;
	}
	.arcade-grab:disabled {
		opacity: 0.5;
		cursor: default;
		box-shadow: none;
		animation: none;
	}
	.arcade-strip {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.95rem auto 0;
		padding: 0.42rem 0.6rem;
		width: fit-content;
		max-width: 100%;
		border-radius: 0.7rem;
		border: 2px dashed #e3b36a;
		background: #fffdf7;
	}
	.arcade-stub {
		display: grid;
		place-items: center;
		width: 2.05rem;
		height: 2.05rem;
		border-radius: 0.45rem;
		border: 2px dashed #ecd3ad;
		background: #fbf3e3;
	}
	.arcade-stub.filled {
		border-style: solid;
		border-color: #e4574f;
		background: #fff8eb;
	}
	.arcade-stub-sticker {
		display: block;
		width: 86%;
		height: 86%;
	}
	.arcade-stub-sticker :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
		animation: proto-pop 0.42s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}

	/* ── B — Toy crane truck ───────────────────────────────────────────────── */
	.crane-stage {
		max-width: 27rem;
		margin: 0.45rem auto 0;
	}
	.crane-scene {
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
		touch-action: none;
		transition:
			border-color 0.18s ease,
			box-shadow 0.18s ease;
	}
	.crane-scene.solved {
		border-color: #6cab6f;
		box-shadow:
			inset 0 6px 14px rgba(255, 255, 255, 0.55),
			0 0 0 5px rgba(93, 168, 95, 0.2),
			0 6px 0 rgba(96, 62, 30, 0.14);
	}
	.crane-sun {
		position: absolute;
		left: 7%;
		top: 9%;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff7c2, #f7c948);
		box-shadow: 0 0 0 0.5rem rgba(255, 238, 160, 0.35);
	}
	.crane-cloud {
		position: absolute;
		height: 1.15rem;
		border-radius: 999px;
		background: #fffdf7;
		box-shadow:
			0.9rem -0.5rem 0 0.1rem #fffdf7,
			1.9rem -0.1rem 0 0 #fffdf7;
		opacity: 0.92;
	}
	.crane-cloud.c1 {
		left: 28%;
		top: 12%;
		width: 3.4rem;
	}
	.crane-cloud.c2 {
		right: 8%;
		top: 22%;
		width: 2.5rem;
		transform: scale(0.82);
	}
	.crane-sand {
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

	/* ── C — UFO catcher ───────────────────────────────────────────────────── */
	.ufo-stage {
		max-width: 27rem;
		margin: 0.45rem auto 0;
	}
	.ufo-scene {
		position: relative;
		width: min(100%, 26rem);
		aspect-ratio: 4 / 3;
		margin: 0 auto;
		border-radius: 1.4rem;
		border: 3px solid #7770c9;
		overflow: hidden;
		background:
			radial-gradient(circle, rgba(255, 255, 255, 0.85) 0 1.5px, transparent 2px) 0 0 / 4.6rem
				3.9rem,
			radial-gradient(circle, rgba(255, 255, 255, 0.5) 0 1px, transparent 1.5px) 2rem 1.6rem /
				3.3rem 2.9rem,
			linear-gradient(180deg, #191845 0%, #2e2a6b 42%, #5b4fa4 72%, #8f7fd2 100%);
		box-shadow:
			inset 0 6px 14px rgba(255, 255, 255, 0.18),
			0 6px 0 rgba(42, 36, 96, 0.35),
			0 10px 18px rgba(40, 34, 92, 0.2);
		transition:
			border-color 0.18s ease,
			box-shadow 0.18s ease;
	}
	.ufo-scene.solved {
		border-color: #6cab6f;
		box-shadow:
			inset 0 6px 14px rgba(255, 255, 255, 0.18),
			0 0 0 5px rgba(93, 168, 95, 0.28),
			0 6px 0 rgba(42, 36, 96, 0.35);
	}
	.ufo-nebula {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background:
			radial-gradient(circle at 82% 26%, rgba(155, 126, 217, 0.4) 0 26%, transparent 55%),
			radial-gradient(circle at 14% 82%, rgba(90, 169, 230, 0.3) 0 24%, transparent 55%);
	}
	.ufo-saucer {
		position: absolute;
		top: 10%;
		left: 22%;
		width: 6rem;
		height: 3.5rem;
		transform: translateX(-50%);
		z-index: 4;
		pointer-events: none;
	}
	.ufo-dome {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2.9rem;
		height: 1.9rem;
		transform: translateX(-50%);
		border-radius: 50% 50% 40% 40% / 75% 75% 25% 25%;
		border: 2px solid rgba(255, 255, 255, 0.78);
		background: radial-gradient(
			circle at 34% 30%,
			rgba(255, 255, 255, 0.85) 0 16%,
			rgba(180, 230, 255, 0.55) 30%,
			rgba(120, 180, 240, 0.35) 100%
		);
		box-shadow: inset 0 -2px 0 rgba(100, 140, 220, 0.35);
	}
	.ufo-eye {
		position: absolute;
		left: 50%;
		bottom: 0.34rem;
		width: 0.52rem;
		height: 0.52rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #fff3a8;
		box-shadow: 0 0 8px 3px rgba(255, 243, 168, 0.8);
	}
	.ufo-body {
		position: absolute;
		left: 0;
		right: 0;
		top: 1.72rem;
		height: 1.72rem;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.55rem;
		border-radius: 50%;
		border: 2px solid rgba(255, 255, 255, 0.72);
		background: linear-gradient(180deg, #d9d2ff, #9b8be6 55%, #6a5bbd);
		box-shadow:
			0 4px 0 rgba(31, 27, 80, 0.35),
			0 0 18px rgba(155, 139, 230, 0.5);
	}
	.ufo-body i {
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: #ffe27a;
		box-shadow: 0 0 6px 2px rgba(255, 226, 122, 0.7);
	}
	.ufo-body i:nth-child(2) {
		background: #8fe9ff;
		box-shadow: 0 0 6px 2px rgba(143, 233, 255, 0.7);
	}
	.ufo-body i:nth-child(3) {
		background: #ffa8c8;
		box-shadow: 0 0 6px 2px rgba(255, 168, 200, 0.7);
	}
	.ufo-beam-cone {
		position: absolute;
		left: 50%;
		top: 2.85rem;
		width: 7rem;
		height: 7.6rem;
		transform: translateX(-50%);
		clip-path: polygon(38% 0, 62% 0, 100% 100%, 0 100%);
		background: linear-gradient(180deg, rgba(180, 240, 255, 0.58), rgba(180, 240, 255, 0.06));
		opacity: 0;
		transition: opacity 0.2s ease;
	}
	.ufo-scene.solved .ufo-beam-cone {
		opacity: 0.95;
		animation: beam-hum 1.1s ease-in-out infinite;
	}
	.ufo-scene.wrong .ufo-beam-cone {
		opacity: 0.55;
		animation: beam-fizzle 0.45s ease;
	}
	.ufo-pad {
		position: absolute;
		left: var(--ux);
		top: calc(var(--uy) + 8%);
		width: 6rem;
		height: 2rem;
		margin: -1rem 0 0 -3rem;
		border-radius: 50%;
		border: 2px solid rgba(255, 255, 255, 0.3);
		background: radial-gradient(
			circle at 42% 35%,
			rgba(255, 255, 255, 0.5),
			rgba(180, 170, 255, 0.35) 70%,
			rgba(120, 108, 220, 0.25)
		);
		pointer-events: none;
		z-index: 1;
	}
	.ufo-token {
		position: absolute;
		left: var(--ux);
		top: var(--uy);
		width: 5.4rem;
		height: 5.4rem;
		margin: -2.7rem 0 0 -2.7rem;
		padding: 0.3rem;
		border: 3px solid transparent;
		border-radius: 1.3rem;
		background: transparent;
		cursor: pointer;
		touch-action: manipulation;
		z-index: 3;
		transition:
			translate 0.3s ease,
			scale 0.18s ease,
			border-color 0.14s ease,
			box-shadow 0.14s ease,
			opacity 0.2s ease,
			filter 0.2s ease;
	}
	.ufo-token :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
		filter: drop-shadow(0 0 10px rgba(190, 224, 255, 0.45));
	}
	.ufo-token:hover:not(:disabled) {
		scale: 1.07;
		border-color: rgba(255, 253, 247, 0.85);
	}
	.ufo-token.wrong {
		border-color: var(--coral);
		background: rgba(255, 240, 238, 0.25);
		animation: proto-shake 0.45s ease;
	}
	.ufo-token.locked {
		border-color: var(--leaf);
		background: rgba(255, 253, 247, 0.25);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.4);
		z-index: 5;
		animation: ufo-lift 0.6s cubic-bezier(0.3, 1.2, 0.5, 1) both;
	}
	.ufo-token.dim {
		opacity: 0.42;
		filter: saturate(0.55);
		scale: 0.9;
		pointer-events: none;
	}
	.ufo-token:disabled {
		cursor: default;
	}
	.ufo-scene .sparkle-layer {
		z-index: 6;
	}
	.ufo-controls {
		display: flex;
		justify-content: center;
		margin-top: 0.75rem;
	}
	.ufo-beam-btn {
		min-width: 10.5rem;
		padding: 0.8rem 1.8rem;
		border-radius: 999px;
		border: 3px solid #fffdf7;
		background: linear-gradient(180deg, #b9a8ff, #7f6be0);
		color: #fff;
		font: inherit;
		font-size: 1.35rem;
		font-weight: 800;
		cursor: pointer;
		text-shadow: 0 1px 0 rgba(60, 50, 120, 0.35);
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.35),
			0 5px 0 #5b4bb5,
			0 0 18px rgba(155, 139, 230, 0.45);
		touch-action: manipulation;
		transition: scale 0.12s ease;
	}
	.ufo-beam-btn:hover:not(:disabled) {
		scale: 1.04;
	}
	.ufo-beam-btn:disabled {
		opacity: 0.45;
		cursor: default;
		box-shadow: none;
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
	@keyframes claw-drop {
		0% {
			translate: 0 0;
		}
		35% {
			translate: 0 5.6rem;
		}
		55% {
			translate: 0 5.6rem;
		}
		100% {
			translate: 0 1rem;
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
	@keyframes ufo-lift {
		0% {
			translate: 0 0;
			scale: 1;
		}
		100% {
			translate: 0 -5.6rem;
			scale: 0.86;
		}
	}
	@keyframes beam-hum {
		0%,
		100% {
			opacity: 0.75;
		}
		50% {
			opacity: 1;
		}
	}
	@keyframes beam-fizzle {
		0%,
		100% {
			opacity: 0.55;
			translate: 0 0;
		}
		25% {
			opacity: 0.2;
			translate: -4px 0;
		}
		50% {
			opacity: 0.6;
			translate: 4px 0;
		}
		75% {
			opacity: 0.25;
			translate: -3px 0;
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
		.arcade {
			width: min(100%, 17rem);
		}
		.arcade-window {
			height: 11.4rem;
		}
		.arcade-arrow {
			width: 2.8rem;
			height: 2.8rem;
		}
		.arcade-grab {
			min-width: 7.4rem;
			padding: 0.7rem 1rem;
			font-size: 1.15rem;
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
		.ufo-token {
			width: 4.5rem;
			height: 4.5rem;
			margin: -2.25rem 0 0 -2.25rem;
			padding: 0.22rem;
		}
		.ufo-pad {
			width: 5rem;
			height: 1.8rem;
			margin: -0.9rem 0 0 -2.5rem;
		}
		.ufo-saucer {
			width: 5.2rem;
			height: 3.1rem;
		}
		.ufo-dome {
			width: 2.5rem;
			height: 1.65rem;
		}
		.ufo-body {
			top: 1.5rem;
			height: 1.5rem;
		}
		.ufo-beam-cone {
			top: 2.5rem;
			width: 5.8rem;
			height: 6.6rem;
		}
		.ufo-beam-btn {
			min-width: 8.8rem;
			padding: 0.7rem 1.4rem;
			font-size: 1.2rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.arcade.wrong,
		.arcade.solved .claw-head,
		.claw-held :global(svg),
		.claw-prize.wrong,
		.claw-prize.grabbed,
		.arcade-stub-sticker :global(svg),
		.crane-hook.wrong,
		.crane-hook.solved,
		.crane-held :global(svg),
		.crane-block.wrong,
		.crane-block.grabbed,
		.crane-slot-sticker :global(svg),
		.ufo-beam-cone,
		.ufo-token.wrong,
		.ufo-token.locked,
		.spark {
			animation: none;
		}
		.arcade,
		.claw-head,
		.claw-prize,
		.arcade-arrow,
		.crane-scene,
		.crane-hook,
		.crane-block,
		.ufo-scene,
		.ufo-token,
		.ufo-beam-btn {
			transition: none;
		}
		.sparkle-layer {
			display: none;
		}
	}
</style>
