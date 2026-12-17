<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Colors and shapes redesign, round 2 (mechanics rework).
	 * Three NEW mechanics, switchable by tabs; pure rules live in
	 * `#lib/color-shapes-prototype.js`. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { figurePhrase, type WordLocale } from '#lib/color-shapes.js';
	import {
		CLAW_SPOTS,
		DEMO_ROUNDS,
		POND_SPOTS,
		PROTOTYPE_ITERATIONS,
		clawGrab,
		clawInitial,
		clawMoveTo,
		clawNext,
		clawReset,
		clawStep,
		figureKey,
		isPrototypeIterationKey,
		pickFigure,
		pickInitial,
		pickNext,
		pickReset,
		type ClawState,
		type DemoRound,
		type Figure,
		type PickState,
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

	// A — Prize claw
	let claw = $state<ClawState>(clawInitial());

	// B — Midnight shelf
	let stateB = $state<PickState>(pickInitial());
	let nightLight = $state({ x: 50, y: 50 });

	// C — Magnet pond
	let stateC = $state<PickState>(pickInitial());
	let pondMagnet = $state({ x: 50, y: 14 });
	let pondDragging = $state(false);
	let pondScene = $state<HTMLElement | null>(null);
	let pondCleanup: (() => void) | null = null;
	let pondTimer: ReturnType<typeof setTimeout> | null = null;
	let alive = true;

	const active = $derived(
		PROTOTYPE_ITERATIONS.find((item) => item.key === iteration) ?? PROTOTYPE_ITERATIONS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/color-shapes', { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	const roundA = $derived(DEMO_ROUNDS[claw.roundIndex] ?? null);
	const roundB = $derived(DEMO_ROUNDS[stateB.roundIndex] ?? null);
	const roundC = $derived(DEMO_ROUNDS[stateC.roundIndex] ?? null);

	const feedbackA = $derived(
		!roundA || claw.finished
			? ''
			: claw.solved
				? m.correctTap()
				: claw.wrongKey !== null
					? m.tryAgain()
					: ''
	);
	const feedbackB = $derived(
		!roundB || stateB.finished
			? ''
			: stateB.solved
				? m.correctTap()
				: stateB.wrongKey !== null
					? m.tryAgain()
					: ''
	);
	const feedbackC = $derived(
		!roundC || stateC.finished
			? ''
			: stateC.solved
				? m.correctTap()
				: stateC.wrongKey !== null
					? m.tryAgain()
					: ''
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

	// ── A — Prize claw ──────────────────────────────────────────────────────
	function moveClaw(delta: number): void {
		if (roundA) claw = clawStep(claw, roundA, delta);
	}
	function selectPrize(index: number): void {
		if (roundA) claw = clawMoveTo(claw, roundA, index);
	}
	function grabPrize(): void {
		if (!roundA || claw.solved || claw.finished) return;
		claw = clawGrab(claw, roundA);
	}
	function nextClaw(): void {
		if (claw.solved) claw = clawNext(claw, TOTAL);
	}
	function resetClaw(): void {
		claw = clawReset();
	}

	// ── B — Midnight shelf ──────────────────────────────────────────────────
	function pickShelf(figure: Figure): void {
		if (!roundB || stateB.solved || stateB.finished) return;
		stateB = pickFigure(stateB, roundB, figure);
	}
	function nextShelf(): void {
		if (!stateB.solved) return;
		stateB = pickNext(stateB, TOTAL);
		nightLight = { x: 50, y: 50 };
	}
	function resetShelf(): void {
		stateB = pickReset();
		nightLight = { x: 50, y: 50 };
	}
	function moveLight(event: PointerEvent): void {
		const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
		const x = ((event.clientX - rect.left) / rect.width) * 100;
		const y = ((event.clientY - rect.top) / rect.height) * 100;
		nightLight = { x: Math.max(4, Math.min(96, x)), y: Math.max(4, Math.min(96, y)) };
	}

	// ── C — Magnet pond ─────────────────────────────────────────────────────
	function restMagnet(): { x: number; y: number } {
		return { x: 50, y: 14 };
	}
	function cancelPondTimer(): void {
		if (pondTimer) {
			clearTimeout(pondTimer);
			pondTimer = null;
		}
	}
	function cancelPondDrag(): void {
		if (pondCleanup) {
			pondCleanup();
			pondCleanup = null;
		}
		pondDragging = false;
	}
	function clampPct(value: number, min: number, max: number): number {
		return Math.max(min, Math.min(max, value));
	}
	function catchPond(figure: Figure, spot: { x: number; y: number }): void {
		if (!roundC || stateC.solved || stateC.finished) return;
		cancelPondTimer();
		pondMagnet = { x: spot.x, y: spot.y - 8 };
		stateC = pickFigure(stateC, roundC, figure);
		if (!stateC.solved) {
			pondTimer = setTimeout(() => {
				pondTimer = null;
				if (!alive) return;
				if (!stateC.solved) pondMagnet = restMagnet();
			}, 640);
		}
	}
	function tapPond(figure: Figure, index: number): void {
		if (!roundC || stateC.solved || stateC.finished) return;
		catchPond(figure, POND_SPOTS[index % POND_SPOTS.length]);
	}
	function nextPond(): void {
		if (!stateC.solved) return;
		cancelPondTimer();
		cancelPondDrag();
		stateC = pickNext(stateC, TOTAL);
		pondMagnet = restMagnet();
	}
	function resetPond(): void {
		cancelPondTimer();
		cancelPondDrag();
		pondMagnet = restMagnet();
		stateC = pickReset();
	}
	function beginMagnetDrag(event: PointerEvent): void {
		if (!roundC || stateC.solved || stateC.finished) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		event.preventDefault();
		if (pondCleanup) cancelPondDrag();
		cancelPondTimer();
		if (stateC.wrongKey !== null) stateC = { ...stateC, wrongKey: null };
		const scene = pondScene;
		if (!scene) return;
		const rect = scene.getBoundingClientRect();
		const pointerId = event.pointerId;
		const round = roundC;
		pondDragging = true;

		const finish = () => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onCancel);
			pondCleanup = null;
		};

		const onMove = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			if (ev.cancelable) ev.preventDefault();
			pondMagnet = {
				x: clampPct(((ev.clientX - rect.left) / rect.width) * 100, 8, 92),
				y: clampPct(((ev.clientY - rect.top) / rect.height) * 100, 12, 86)
			};
		};

		const onUp = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			pondDragging = false;
			const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-pond-key]');
			const key = hit?.getAttribute('data-pond-key') ?? null;
			const index = round.options.findIndex((figure) => figureKey(figure) === key);
			if (index >= 0) {
				const figure = round.options[index];
				catchPond(figure, POND_SPOTS[index % POND_SPOTS.length]);
			} else if (!stateC.solved) {
				pondMagnet = restMagnet();
			}
		};

		const onCancel = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			pondDragging = false;
			if (!stateC.solved) pondMagnet = restMagnet();
		};

		pondCleanup = finish;
		window.addEventListener('pointermove', onMove, { passive: false });
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onCancel);
	}

	onDestroy(() => {
		alive = false;
		cancelPondTimer();
		cancelPondDrag();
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
	<title>Lumi — Colors and shapes redesign round 2 (mechanics rework)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.shapes_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 2 · mechanics rework · not shipped</span>
	<h1>3 new mechanics for Colors and shapes</h1>
	<p>
		Learning goal: <strong>Tap the figure with the right color and shape.</strong> Three NEW mechanics
		on the same five demo cards (color-only, color + shape, same shape, same color, mixed), now with the
		generated realistic 3D shape stickers. The first trio (Shape sorter, Sticker maker, Shape hunt) stays
		on round 1. Play all five cards in each, then choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Colors and shapes mechanics">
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
			{#if claw.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Claw machine complete!</h2>
					<p>You grabbed every requested shape across all {TOTAL} demo cards.</p>
					<button class="btn" type="button" onclick={resetClaw}>Play again</button>
				</div>
			{:else if roundA}
				<p class="proto-kicker">Card {claw.roundIndex + 1} of {TOTAL} · {roundA.tag}</p>
				<h2 class="proto-title">{promptFor(roundA)}</h2>
				<p class="proto-sub">
					Move the claw over the shape and press Grab! — tap a sticker to slide the claw there.
				</p>

				<div class="claw-stage">
					{#key claw.grabs}
						<div
							class="claw-machine"
							class:solved={claw.solved}
							class:wrong={claw.wrongKey !== null}
						>
							<div class="claw-marquee">
								<span class="claw-brand">Prize claw</span>
								<span class="claw-ticket">{phraseFor(roundA)}</span>
							</div>
							<div class="claw-window">
								<span class="claw-rail" aria-hidden="true"></span>
								<div
									class="claw-head"
									style={`--claw-x: ${CLAW_SPOTS[claw.cursor]}%;`}
									aria-hidden="true"
								>
									<span class="claw-cable"></span>
									<span class="claw-jaws"><i></i><i></i><i></i></span>
									{#if claw.solved}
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
											class:cursor={claw.cursor === index}
											class:wrong={claw.wrongKey === figureKey(option)}
											class:grabbed={claw.solved && claw.chosenKey === figureKey(option)}
											class:dim={claw.solved && claw.chosenKey !== figureKey(option)}
											type="button"
											disabled={claw.solved}
											aria-label={figureLabel(option)}
											aria-pressed={claw.cursor === index}
											onclick={() => selectPrize(index)}
										>
											<ShapeArt
												shape={option.shape}
												color={option.color}
												happy={claw.solved && claw.chosenKey === figureKey(option)}
												i={index}
											/>
										</button>
									{/each}
								</div>
							</div>
							<div class="claw-controls">
								<button
									class="claw-arrow"
									type="button"
									aria-label="Move claw left"
									disabled={claw.solved}
									onclick={() => moveClaw(-1)}
								>
									◀
								</button>
								<button
									class="btn claw-grab"
									type="button"
									disabled={claw.solved}
									onclick={grabPrize}
								>
									Grab!
								</button>
								<button
									class="claw-arrow"
									type="button"
									aria-label="Move claw right"
									disabled={claw.solved}
									onclick={() => moveClaw(1)}
								>
									▶
								</button>
							</div>
							{#if claw.solved}
								{@render sparkles()}
							{/if}
						</div>
					{/key}
				</div>

				<p
					class="feedback"
					class:good={claw.solved}
					class:retry={claw.wrongKey !== null}
					aria-live="polite"
				>
					{feedbackA}
				</p>
				{#if claw.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextClaw}>
							{claw.roundIndex + 1 >= TOTAL ? 'Finish shapes' : 'Next shape'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if iteration === 'B'}
			{#if stateB.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Night shelf complete!</h2>
					<p>You lit up every requested shape across all {TOTAL} demo cards.</p>
					<button class="btn" type="button" onclick={resetShelf}>Play again</button>
				</div>
			{:else if roundB}
				<p class="proto-kicker">Card {stateB.roundIndex + 1} of {TOTAL} · {roundB.tag}</p>
				<h2 class="proto-title">{promptFor(roundB)}</h2>
				<p class="proto-sub">
					It's dark in here! Move the flashlight around the shelf to see the colors, then tap the
					right shape.
				</p>

				<div class="night-stage">
					<div
						class="night-scene"
						class:solved={stateB.solved}
						style={`--lx: ${nightLight.x}%; --ly: ${nightLight.y}%;`}
						onpointermove={moveLight}
						onpointerdown={moveLight}
					>
						<span class="night-moon" aria-hidden="true"></span>
						<span class="night-shelf" aria-hidden="true"></span>
						<div class="night-row">
							{#each roundB.options as option, index (figureKey(option))}
								<button
									class="night-token"
									class:wrong={stateB.wrongKey === figureKey(option)}
									class:locked={stateB.solved && stateB.chosenKey === figureKey(option)}
									class:dim={stateB.solved && stateB.chosenKey !== figureKey(option)}
									type="button"
									disabled={stateB.solved}
									aria-label={figureLabel(option)}
									onclick={() => pickShelf(option)}
								>
									<ShapeArt
										shape={option.shape}
										color={option.color}
										happy={stateB.solved && stateB.chosenKey === figureKey(option)}
										i={index}
									/>
								</button>
							{/each}
						</div>
						<span class="night-dark" aria-hidden="true"></span>
						<span class="night-beam" aria-hidden="true"></span>
						{#if stateB.solved}
							{@render sparkles()}
						{/if}
					</div>
				</div>

				<p
					class="feedback"
					class:good={stateB.solved}
					class:retry={stateB.wrongKey !== null}
					aria-live="polite"
				>
					{feedbackB}
				</p>
				{#if stateB.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextShelf}>
							{stateB.roundIndex + 1 >= TOTAL ? 'Finish shapes' : 'Next shape'}
						</button>
					</div>
				{/if}
			{/if}
		{:else}
			{#if stateC.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Pond complete!</h2>
					<p>You caught every requested shape across all {TOTAL} demo cards.</p>
					<button class="btn" type="button" onclick={resetPond}>Play again</button>
				</div>
			{:else if roundC}
				<p class="proto-kicker">Card {stateC.roundIndex + 1} of {TOTAL} · {roundC.tag}</p>
				<h2 class="proto-title">{promptFor(roundC)}</h2>
				<p class="proto-sub">
					Drag the magnet wand onto a floating shape — or tap a shape — to catch the right one.
				</p>

				<div class="pond-stage">
					<div
						class="pond-scene"
						class:solved={stateC.solved}
						class:dragging={pondDragging}
						style={`--mx: ${pondMagnet.x}%; --my: ${pondMagnet.y}%;`}
						bind:this={pondScene}
					>
						<span class="pond-ripple r1" aria-hidden="true"></span>
						<span class="pond-ripple r2" aria-hidden="true"></span>
						<span class="pond-ripple r3" aria-hidden="true"></span>
						{#each roundC.options as option, index (figureKey(option))}
							{@const spot = POND_SPOTS[index % POND_SPOTS.length]}
							<span
								class="pond-pad"
								style={`--px: ${spot.x}%; --py: ${spot.y}%;`}
								aria-hidden="true"
							></span>
							<button
								class="pond-token"
								class:wrong={stateC.wrongKey === figureKey(option)}
								class:locked={stateC.solved && stateC.chosenKey === figureKey(option)}
								class:dim={stateC.solved && stateC.chosenKey !== figureKey(option)}
								style={`--px: ${spot.x}%; --py: ${spot.y}%;`}
								type="button"
								data-pond-key={figureKey(option)}
								disabled={stateC.solved}
								aria-label={figureLabel(option)}
								onclick={() => tapPond(option, index)}
							>
								<ShapeArt
									shape={option.shape}
									color={option.color}
									happy={stateC.solved && stateC.chosenKey === figureKey(option)}
									i={index}
								/>
							</button>
						{/each}
						<button
							class="pond-magnet"
							class:dragging={pondDragging}
							class:wrong={stateC.wrongKey !== null && !stateC.solved}
							type="button"
							aria-label="Magnet wand"
							disabled={stateC.solved}
							onpointerdown={beginMagnetDrag}
						>
							<span class="pond-handle" aria-hidden="true"></span>
							<span class="pond-magnet-head" aria-hidden="true"><i></i><i></i></span>
						</button>
						{#if stateC.solved}
							{@render sparkles()}
						{/if}
					</div>

					<div class="pond-creel" aria-hidden="true">
						{#each DEMO_ROUNDS as round, index (round.id)}
							{@const filled =
								index < stateC.roundIndex || (stateC.solved && index === stateC.roundIndex)}
							<span class="pond-slot" class:filled>
								{#if filled}
									<span class="pond-slot-sticker">
										<ShapeArt
											shape={round.target.shape}
											color={round.target.color}
											happy={stateC.solved && index === stateC.roundIndex}
										/>
									</span>
								{/if}
							</span>
						{/each}
					</div>
				</div>

				<p
					class="feedback"
					class:good={stateC.solved}
					class:retry={stateC.wrongKey !== null}
					aria-live="polite"
				>
					{feedbackC}
				</p>
				{#if stateC.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextPond}>
							{stateC.roundIndex + 1 >= TOTAL ? 'Finish shapes' : 'Next shape'}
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
					<dd>{claw.finished ? 'done' : `${claw.roundIndex + 1} of ${TOTAL}`}</dd>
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
					<dd>{roundA ? figureLabel(roundA.options[claw.cursor]) : '—'}</dd>
				</div>
				<div>
					<dt>Grab</dt>
					<dd>{keyLabel(claw.wrongKey ?? claw.chosenKey)}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{claw.finished
							? 'finished'
							: claw.solved
								? 'prize won'
								: claw.wrongKey !== null
									? 'try again'
									: 'aim + Grab'}
					</dd>
				</div>
			</dl>
		{:else if iteration === 'B'}
			<dl class="proto-state">
				<div>
					<dt>Card</dt>
					<dd>{stateB.finished ? 'done' : `${stateB.roundIndex + 1} of ${TOTAL}`}</dd>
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
					<dt>Flashlight</dt>
					<dd>{Math.round(nightLight.x)}%, {Math.round(nightLight.y)}%</dd>
				</div>
				<div>
					<dt>Pick</dt>
					<dd>{keyLabel(stateB.wrongKey ?? stateB.chosenKey)}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{stateB.finished
							? 'finished'
							: stateB.solved
								? 'lights on'
								: stateB.wrongKey !== null
									? 'try again'
									: 'shine the light'}
					</dd>
				</div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div>
					<dt>Card</dt>
					<dd>{stateC.finished ? 'done' : `${stateC.roundIndex + 1} of ${TOTAL}`}</dd>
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
					<dt>Magnet</dt>
					<dd>{Math.round(pondMagnet.x)}%, {Math.round(pondMagnet.y)}%</dd>
				</div>
				<div>
					<dt>Pick</dt>
					<dd>{keyLabel(stateC.wrongKey ?? stateC.chosenKey)}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{stateC.finished
							? 'finished'
							: stateC.solved
								? 'caught'
								: stateC.wrongKey !== null
									? 'try again'
									: pondDragging
										? 'dragging wand'
										: 'drag or tap'}
					</dd>
				</div>
			</dl>
		{/if}

		<button
			class="btn secondary proto-reset"
			type="button"
			onclick={() => {
				if (iteration === 'A') resetClaw();
				else if (iteration === 'B') resetShelf();
				else resetPond();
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

	/* ── A — Prize claw ────────────────────────────────────────────────────── */
	.claw-stage {
		max-width: 26rem;
		margin: 0.45rem auto 0;
	}
	.claw-machine {
		position: relative;
		width: min(100%, 18.5rem);
		margin: 0 auto;
		padding: 0.55rem 0.55rem 0.7rem;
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
	.claw-machine.solved {
		border-color: #4f8c52;
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.35),
			0 0 0 5px rgba(93, 168, 95, 0.24),
			0 7px 0 #a9433c,
			0 13px 20px rgba(96, 62, 30, 0.2);
	}
	.claw-machine.wrong {
		animation: proto-shake 0.45s ease;
	}
	.claw-marquee {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		padding: 0.2rem 0.55rem 0.45rem;
	}
	.claw-brand {
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: #fff5ef;
		text-shadow: 0 1px 0 rgba(122, 48, 40, 0.35);
	}
	.claw-ticket {
		padding: 0.15rem 0.65rem;
		border-radius: 999px;
		background: #fffdf7;
		color: #4a342e;
		font-size: 0.86rem;
		font-weight: 800;
		white-space: nowrap;
		box-shadow: 0 2px 0 rgba(122, 84, 52, 0.18);
	}
	.claw-window {
		position: relative;
		height: 12.6rem;
		border-radius: 1.2rem;
		border: 4px solid #fffdf7;
		background:
			radial-gradient(circle at 22% 16%, rgba(255, 255, 255, 0.65) 0 9%, transparent 10%),
			radial-gradient(circle at 78% 22%, rgba(255, 255, 255, 0.35) 0 6%, transparent 7%),
			linear-gradient(180deg, #cdeeff 0 56%, #a9d9f2 56% 68%, #f0c98f 68% 100%);
		box-shadow: inset 0 5px 12px rgba(60, 100, 140, 0.22);
		overflow: hidden;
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
	.claw-machine.solved .claw-head {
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
	.claw-controls {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
		margin-top: 0.75rem;
	}
	.claw-arrow {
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
	.claw-arrow:hover:not(:disabled) {
		scale: 1.08;
	}
	.claw-arrow:disabled {
		opacity: 0.45;
		cursor: default;
		box-shadow: none;
	}
	.claw-grab {
		min-width: 8.5rem;
		padding: 0.8rem 1.4rem;
		font-size: 1.3rem;
	}
	.claw-grab:disabled {
		opacity: 0.5;
		cursor: default;
		box-shadow: none;
		animation: none;
	}

	/* ── B — Midnight shelf ────────────────────────────────────────────────── */
	.night-stage {
		max-width: 27rem;
		margin: 0.45rem auto 0;
	}
	.night-scene {
		position: relative;
		width: min(100%, 26rem);
		aspect-ratio: 4 / 3;
		margin: 0 auto;
		border-radius: 1.4rem;
		border: 3px solid #d8b482;
		overflow: hidden;
		background:
			radial-gradient(circle, rgba(255, 255, 255, 0.5) 0 2px, transparent 2.5px) 0 0 / 1.6rem 1.6rem,
			linear-gradient(180deg, #fbe7cf 0 66%, #e7c391 66% 100%);
		box-shadow:
			inset 0 6px 14px rgba(255, 255, 255, 0.5),
			inset 0 -6px 0 rgba(122, 82, 40, 0.12),
			0 6px 0 rgba(96, 62, 30, 0.14),
			0 10px 18px rgba(96, 62, 30, 0.12);
		touch-action: none;
		cursor: crosshair;
		transition:
			border-color 0.18s ease,
			box-shadow 0.18s ease;
	}
	.night-scene.solved {
		border-color: #6cab6f;
		box-shadow:
			inset 0 6px 14px rgba(255, 255, 255, 0.5),
			inset 0 -6px 0 rgba(122, 82, 40, 0.12),
			0 0 0 5px rgba(93, 168, 95, 0.2),
			0 6px 0 rgba(96, 62, 30, 0.14);
	}
	.night-moon {
		position: absolute;
		right: 10%;
		top: 9%;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 34%, #fff6c9, #f4df8f);
		box-shadow: 0 0 18px 6px rgba(255, 240, 170, 0.55);
		opacity: 0.9;
	}
	.night-shelf {
		position: absolute;
		left: 7%;
		right: 7%;
		top: 70%;
		height: 0.95rem;
		border-radius: 0.45rem;
		background: linear-gradient(180deg, #d8a15f, #b97c3f);
		box-shadow:
			0 5px 0 rgba(96, 62, 30, 0.25),
			0 8px 10px rgba(96, 62, 30, 0.18);
		z-index: 1;
	}
	.night-row {
		position: absolute;
		left: 5%;
		right: 5%;
		top: 25%;
		height: 46%;
		display: flex;
		justify-content: space-around;
		align-items: flex-end;
		z-index: 2;
	}
	.night-scene.solved .night-row {
		z-index: 6;
	}
	.night-token {
		display: grid;
		place-items: center;
		width: 5.8rem;
		height: 5.8rem;
		padding: 0.35rem;
		border: 3px solid transparent;
		border-radius: 1.3rem;
		background: transparent;
		cursor: pointer;
		touch-action: manipulation;
		transition:
			scale 0.14s ease,
			border-color 0.14s ease,
			box-shadow 0.14s ease,
			opacity 0.2s ease,
			filter 0.2s ease;
	}
	.night-token :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.night-token:hover:not(:disabled) {
		scale: 1.06;
		border-color: rgba(191, 224, 251, 0.8);
	}
	.night-token.wrong {
		border-color: var(--coral);
		background: rgba(255, 236, 234, 0.45);
		animation: proto-shake 0.45s ease;
	}
	.night-token.locked {
		border-color: var(--leaf);
		background: rgba(255, 253, 247, 0.5);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.3);
		scale: 1.08;
		animation: proto-pop 0.42s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.night-token.dim {
		opacity: 0.42;
		filter: saturate(0.55);
		scale: 0.9;
		pointer-events: none;
	}
	.night-token:disabled {
		cursor: default;
	}
	.night-dark {
		position: absolute;
		inset: 0;
		z-index: 3;
		pointer-events: none;
		background: radial-gradient(
			circle at var(--lx) var(--ly),
			rgba(13, 12, 36, 0) 0,
			rgba(13, 12, 36, 0) 4.6rem,
			rgba(13, 12, 36, 0.86) 8.6rem,
			rgba(13, 12, 36, 0.94) 100%
		);
		transition: opacity 0.35s ease;
	}
	.night-scene.solved .night-dark {
		opacity: 0;
	}
	.night-beam {
		position: absolute;
		inset: 0;
		z-index: 4;
		pointer-events: none;
		background: radial-gradient(
			circle at var(--lx) var(--ly),
			rgba(255, 244, 196, 0.3) 0,
			rgba(255, 244, 196, 0.12) 44%,
			transparent 60%
		);
		transition: opacity 0.35s ease;
	}
	.night-scene.solved .night-beam {
		opacity: 0;
	}
	.night-scene .sparkle-layer {
		z-index: 7;
	}

	/* ── C — Magnet pond ───────────────────────────────────────────────────── */
	.pond-stage {
		max-width: 27rem;
		margin: 0.45rem auto 0;
	}
	.pond-scene {
		position: relative;
		width: min(100%, 26rem);
		aspect-ratio: 4 / 3;
		margin: 0 auto;
		border-radius: 1.4rem;
		border: 3px solid #7fb8c9;
		overflow: hidden;
		background:
			radial-gradient(circle at 16% 18%, rgba(255, 255, 255, 0.5) 0 6%, transparent 7%),
			radial-gradient(circle at 84% 22%, rgba(255, 255, 255, 0.35) 0 4.5%, transparent 5.5%),
			radial-gradient(circle at 65% 80%, rgba(255, 255, 255, 0.28) 0 5%, transparent 6%),
			linear-gradient(180deg, #c7ecf6 0 26%, #8fd3e8 27% 66%, #5fb6d4 67% 100%);
		box-shadow:
			inset 0 6px 14px rgba(255, 255, 255, 0.55),
			inset 0 -7px 0 rgba(46, 114, 142, 0.18),
			0 6px 0 rgba(60, 110, 130, 0.25),
			0 10px 18px rgba(96, 62, 30, 0.12);
		transition:
			border-color 0.18s ease,
			box-shadow 0.18s ease;
	}
	.pond-scene.solved {
		border-color: #6cab6f;
		box-shadow:
			inset 0 6px 14px rgba(255, 255, 255, 0.55),
			inset 0 -7px 0 rgba(46, 114, 142, 0.18),
			0 0 0 5px rgba(93, 168, 95, 0.2),
			0 6px 0 rgba(60, 110, 130, 0.25);
	}
	.pond-ripple {
		position: absolute;
		border: 2px solid rgba(255, 255, 255, 0.4);
		border-radius: 50%;
		pointer-events: none;
	}
	.pond-ripple.r1 {
		left: 8%;
		bottom: 10%;
		width: 24%;
		height: 9%;
	}
	.pond-ripple.r2 {
		right: 10%;
		top: 12%;
		width: 18%;
		height: 7%;
	}
	.pond-ripple.r3 {
		left: 42%;
		bottom: 5%;
		width: 20%;
		height: 7%;
	}
	.pond-pad {
		position: absolute;
		left: var(--px);
		top: calc(var(--py) + 4.5%);
		width: 6.6rem;
		height: 2.7rem;
		margin: -1.35rem 0 0 -3.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #b6e09a, #7fbf6a 70%, #5f9f4f);
		border: 2px solid rgba(255, 255, 255, 0.45);
		box-shadow: 0 3px 0 rgba(40, 84, 52, 0.25);
		z-index: 1;
		pointer-events: none;
	}
	.pond-token {
		position: absolute;
		left: var(--px);
		top: var(--py);
		width: 5.3rem;
		height: 5.3rem;
		margin: -2.65rem 0 0 -2.65rem;
		padding: 0.3rem;
		border: 3px solid transparent;
		border-radius: 1.3rem;
		background: transparent;
		cursor: pointer;
		touch-action: manipulation;
		z-index: 2;
		transition:
			translate 0.25s ease,
			scale 0.18s ease,
			border-color 0.14s ease,
			box-shadow 0.14s ease,
			opacity 0.2s ease,
			filter 0.2s ease;
	}
	.pond-token :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.pond-token:hover:not(:disabled) {
		scale: 1.07;
		border-color: rgba(255, 253, 247, 0.9);
	}
	.pond-token.wrong {
		border-color: var(--coral);
		background: rgba(255, 240, 238, 0.55);
		animation: proto-shake 0.45s ease;
	}
	.pond-token.locked {
		border-color: var(--leaf);
		background: rgba(255, 253, 247, 0.55);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.3);
		scale: 1.08;
		translate: 0 -0.5rem;
		z-index: 4;
		animation: proto-pop 0.42s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.pond-token.dim {
		opacity: 0.42;
		filter: saturate(0.55);
		scale: 0.9;
		pointer-events: none;
	}
	.pond-token:disabled {
		cursor: default;
	}
	.pond-magnet {
		position: absolute;
		left: var(--mx);
		top: var(--my);
		width: 4.4rem;
		height: 4.6rem;
		margin: -2.3rem 0 0 -2.2rem;
		padding: 0;
		border: none;
		background: transparent;
		cursor: grab;
		touch-action: none;
		z-index: 5;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		transition:
			left 0.22s ease,
			top 0.22s ease;
		filter: drop-shadow(0 4px 4px rgba(36, 82, 104, 0.3));
	}
	.pond-magnet.dragging {
		transition: none;
		cursor: grabbing;
		pointer-events: none;
	}
	.pond-magnet.wrong {
		animation: proto-shake 0.45s ease;
	}
	.pond-magnet:disabled {
		cursor: default;
	}
	.pond-handle {
		width: 0.6rem;
		height: 1.2rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #f7c35c, #e8a32d);
		border: 2px solid #b97c16;
		margin-bottom: -0.15rem;
	}
	.pond-magnet-head {
		position: relative;
		width: 2.4rem;
		height: 2.1rem;
		border: 0.5rem solid #e4574f;
		border-bottom: none;
		border-radius: 1.3rem 1.3rem 0 0;
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.35);
	}
	.pond-magnet-head i {
		position: absolute;
		bottom: -0.5rem;
		width: 0.5rem;
		height: 0.45rem;
		background: #eef2f5;
		border: 1px solid #9aa9b4;
	}
	.pond-magnet-head i:first-child {
		left: -0.5rem;
	}
	.pond-magnet-head i:last-child {
		right: -0.5rem;
	}
	.pond-scene .sparkle-layer {
		z-index: 6;
	}
	.pond-creel {
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 0.85rem auto 0;
		padding: 0.45rem 0.65rem;
		width: fit-content;
		max-width: 100%;
		border-radius: 999px;
		border: 2px dashed #9bc9d9;
		background: #f2fbfe;
	}
	.pond-slot {
		display: grid;
		place-items: center;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 50%;
		border: 2px dashed #bfe0eb;
		background: #e6f6fb;
	}
	.pond-slot.filled {
		border-style: solid;
		border-color: #7fb8c9;
		background: #fffdf7;
	}
	.pond-slot-sticker {
		display: block;
		width: 86%;
		height: 86%;
	}
	.pond-slot-sticker :global(svg) {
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
		.claw-machine {
			width: min(100%, 17rem);
		}
		.claw-window {
			height: 11.6rem;
		}
		.claw-arrow {
			width: 2.8rem;
			height: 2.8rem;
		}
		.claw-grab {
			min-width: 7.4rem;
			padding: 0.7rem 1rem;
			font-size: 1.15rem;
		}
		.night-token {
			width: 4.8rem;
			height: 4.8rem;
			padding: 0.24rem;
		}
		.pond-token {
			width: 4.5rem;
			height: 4.5rem;
			margin: -2.25rem 0 0 -2.25rem;
			padding: 0.22rem;
		}
		.pond-pad {
			width: 5rem;
			height: 2.2rem;
			margin: -1.1rem 0 0 -2.5rem;
		}
		.pond-magnet {
			width: 3.8rem;
			height: 4rem;
			margin: -2rem 0 0 -1.9rem;
		}
		.pond-magnet-head {
			width: 2.1rem;
			height: 1.8rem;
			border-width: 0.44rem;
		}
		.pond-magnet-head i {
			bottom: -0.44rem;
			width: 0.44rem;
			height: 0.4rem;
		}
		.pond-magnet-head i:first-child {
			left: -0.44rem;
		}
		.pond-magnet-head i:last-child {
			right: -0.44rem;
		}
		.pond-handle {
			height: 1rem;
		}
		.pond-slot {
			width: 2rem;
			height: 2rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.claw-machine.wrong,
		.claw-machine.solved .claw-head,
		.claw-held :global(svg),
		.claw-prize.wrong,
		.claw-prize.grabbed,
		.night-token.wrong,
		.night-token.locked,
		.pond-token.wrong,
		.pond-token.locked,
		.pond-magnet.wrong,
		.pond-slot-sticker :global(svg),
		.spark {
			animation: none;
		}
		.claw-machine,
		.claw-head,
		.claw-prize,
		.claw-arrow,
		.night-scene,
		.night-token,
		.night-dark,
		.night-beam,
		.pond-scene,
		.pond-token,
		.pond-magnet {
			transition: none;
		}
		.sparkle-layer {
			display: none;
		}
	}
</style>
