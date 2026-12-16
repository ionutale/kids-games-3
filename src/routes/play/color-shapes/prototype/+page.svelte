<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Colors and shapes redesign, round 1.
	 * Mechanic round: three redesign mechanics, switchable by tabs; pure rules
	 * live in `#lib/color-shapes-prototype.js`. Never merged.
	 */
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { figurePhrase, type ColorId, type ShapeId, type WordLocale } from '#lib/color-shapes.js';
	import {
		DEMO_ROUNDS,
		PROTOTYPE_ITERATIONS,
		buildNext,
		buildPrint,
		buildReset,
		buildSelectColor,
		buildSelectShape,
		buildStart,
		figureKey,
		isPrototypeIterationKey,
		pickFigure,
		pickInitial,
		pickNext,
		pickReset,
		type BuildState,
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
	const POT_COLORS: Record<ColorId, string> = {
		red: '#e4574f',
		blue: '#5aa9e6',
		yellow: '#f2c230',
		green: '#5da85f',
		orange: '#ef8c3b',
		purple: '#9b7ed9'
	};
	const HUNT_SPOTS = [
		{ x: 22, y: 26, r: -6 },
		{ x: 50, y: 20, r: 5 },
		{ x: 78, y: 28, r: 8 },
		{ x: 30, y: 54, r: 4 },
		{ x: 66, y: 56, r: -5 },
		{ x: 14, y: 78, r: 7 },
		{ x: 42, y: 80, r: -4 },
		{ x: 84, y: 76, r: 6 }
	] as const;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(isPrototypeIterationKey(variant) ? variant : 'A');

	let stateA = $state<PickState>(pickInitial());
	let stateB = $state<BuildState>(buildStart(DEMO_ROUNDS[0]));
	let stateC = $state<PickState>(pickInitial());

	const active = $derived(
		PROTOTYPE_ITERATIONS.find((item) => item.key === iteration) ?? PROTOTYPE_ITERATIONS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/color-shapes', { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	const roundA = $derived(DEMO_ROUNDS[stateA.roundIndex] ?? null);
	const roundB = $derived(DEMO_ROUNDS[stateB.roundIndex] ?? null);
	const roundC = $derived(DEMO_ROUNDS[stateC.roundIndex] ?? null);

	const feedbackA = $derived(
		!roundA || stateA.finished
			? ''
			: stateA.solved
				? m.correctTap()
				: stateA.wrongKey !== null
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
	const canPrintB = $derived(
		stateB.shape !== null && stateB.color !== null && !stateB.solved && !stateB.finished
	);
	const previewLabelB = $derived.by(() => {
		if (!roundB) return '';
		if (stateB.shape !== null && stateB.color !== null) {
			return figurePhrase(
				words,
				locale as WordLocale,
				{ color: stateB.color, shape: stateB.shape },
				true
			);
		}
		if (stateB.shape !== null) return words(`shape_${stateB.shape}`);
		if (stateB.color !== null) return words(`color_${stateB.color}`);
		return '';
	});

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
		const all = DEMO_ROUNDS.flatMap((round) => [round.target, ...round.options, ...round.scene]);
		const found = all.find((figure) => figureKey(figure) === key);
		return found ? figureLabel(found) : key;
	}

	// ── A — Shape sorter ────────────────────────────────────────────────────
	function pickA(figure: Figure): void {
		if (!roundA || stateA.solved || stateA.finished) return;
		stateA = pickFigure(stateA, roundA, figure);
	}
	function nextA(): void {
		if (stateA.solved) stateA = pickNext(stateA, TOTAL);
	}
	function resetA(): void {
		stateA = pickReset();
	}

	// ── B — Sticker maker ───────────────────────────────────────────────────
	function selectShapeB(shape: ShapeId): void {
		if (!roundB) return;
		stateB = buildSelectShape(stateB, roundB, shape);
	}
	function selectColorB(color: ColorId): void {
		if (!roundB) return;
		stateB = buildSelectColor(stateB, roundB, color);
	}
	function printB(): void {
		if (!roundB || !canPrintB) return;
		stateB = buildPrint(stateB, roundB);
	}
	function nextB(): void {
		if (stateB.solved) stateB = buildNext(stateB, TOTAL, DEMO_ROUNDS);
	}
	function resetB(): void {
		stateB = buildReset(DEMO_ROUNDS);
	}

	// ── C — Shape hunt ──────────────────────────────────────────────────────
	function pickC(figure: Figure): void {
		if (!roundC || stateC.solved || stateC.finished) return;
		stateC = pickFigure(stateC, roundC, figure);
	}
	function nextC(): void {
		if (stateC.solved) stateC = pickNext(stateC, TOTAL);
	}
	function resetC(): void {
		stateC = pickReset();
	}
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

{#snippet moldIcon(shape: ShapeId)}
	<svg class="mold-svg" viewBox="0 0 64 64" aria-hidden="true">
		{#if shape === 'circle'}
			<circle cx="32" cy="32" r="22" fill="currentColor" />
		{:else if shape === 'square'}
			<rect x="11" y="11" width="42" height="42" rx="8" fill="currentColor" />
		{:else if shape === 'triangle'}
			<path
				d="M32,11 L54,50 L10,50 Z"
				fill="currentColor"
				stroke="currentColor"
				stroke-width="5"
				stroke-linejoin="round"
			/>
		{:else if shape === 'star'}
			<path
				d="M32,8 L38.5,25 L56,25.5 L42,36 L47,53 L32,43 L17,53 L22,36 L8,25.5 L25.5,25 Z"
				fill="currentColor"
			/>
		{:else}
			<path
				d="M32,54 C18,44 10,36 10,27 C10,19 16,14 22,14 C27,14 31,17 32,21 C33,17 37,14 42,14 C48,14 54,19 54,27 C54,36 46,44 32,54 Z"
				fill="currentColor"
			/>
		{/if}
	</svg>
{/snippet}

<svelte:head>
	<title>Lumi — Colors and shapes redesign round 1 (mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.shapes_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 1 · not shipped</span>
	<h1>3 redesign mechanics for Colors and shapes</h1>
	<p>
		Learning goal: <strong>Tap the figure with the right color and shape.</strong> Three genuinely different
		mechanics on the same five demo cards (color-only, color + shape, same shape, same color, mixed).
		Figures use the existing SVG shape placeholders until the sticker iteration round. Play all five cards
		in each mechanic, then choose one.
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
			{#if stateA.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Sorter complete!</h2>
					<p>You posted every requested shape into the sorter box across all {TOTAL} demo cards.</p>
					<button class="btn" type="button" onclick={resetA}>Play again</button>
				</div>
			{:else if roundA}
				<p class="proto-kicker">Card {stateA.roundIndex + 1} of {TOTAL} · {roundA.tag}</p>
				<h2 class="proto-title">{promptFor(roundA)}</h2>
				<p class="proto-sub">
					Find the shape on the wish tag and post it into the sorter box — tap a shape sticker
					below.
				</p>

				<div class="sort-scene">
					<div class="sort-box" class:solved={stateA.solved} class:shake={stateA.wrongKey !== null}>
						<span class="sort-slot" aria-hidden="true">
							{#if stateA.solved}
								<span class="sort-peek">
									<ShapeArt shape={roundA.target.shape} color={roundA.target.color} happy={true} />
								</span>
							{/if}
						</span>
						<span class="sort-tag">{phraseFor(roundA)}</span>
						<span class="sort-stamp" aria-hidden="true">✓</span>
						{#if stateA.solved}
							{@render sparkles()}
						{/if}
					</div>

					<div class="sort-tray">
						{#each roundA.options as option, index (figureKey(option))}
							<button
								class="sort-token"
								class:wrong={stateA.wrongKey === figureKey(option)}
								class:locked={stateA.solved && stateA.chosenKey === figureKey(option)}
								class:dim={stateA.solved && stateA.chosenKey !== figureKey(option)}
								type="button"
								disabled={stateA.solved}
								aria-label={figureLabel(option)}
								onclick={() => pickA(option)}
							>
								<ShapeArt
									shape={option.shape}
									color={option.color}
									happy={stateA.solved && stateA.chosenKey === figureKey(option)}
									i={index}
								/>
							</button>
						{/each}
					</div>
				</div>

				<p class="feedback" class:good={stateA.solved} class:retry={stateA.wrongKey !== null}>
					{feedbackA}
				</p>
				{#if stateA.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextA}>
							{stateA.roundIndex + 1 >= TOTAL ? 'Finish shapes' : 'Next shape'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if iteration === 'B'}
			{#if stateB.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Sticker sheet complete!</h2>
					<p>You made every requested sticker across all {TOTAL} demo cards.</p>
					<button class="btn" type="button" onclick={resetB}>Play again</button>
				</div>
			{:else if roundB}
				<p class="proto-kicker">Card {stateB.roundIndex + 1} of {TOTAL} · {roundB.tag}</p>
				<h2 class="proto-title">{promptFor(roundB)}</h2>
				<p class="proto-sub">
					Make the sticker: pick a shape mold and a paint pot, then press Print sticker.
				</p>

				<div class="maker-stage">
					{#key stateB.prints}
						<div
							class="maker-machine"
							class:solved={stateB.solved}
							class:wrong={stateB.wrongKey !== null}
						>
							<span class="maker-hopper" aria-hidden="true"><i></i></span>
							<div class="maker-body">
								<div class="maker-window" aria-hidden="true">
									{#if stateB.shape !== null && stateB.color !== null}
										<ShapeArt shape={stateB.shape} color={stateB.color} happy={stateB.solved} />
									{:else if stateB.shape !== null}
										<span class="maker-ghost">{@render moldIcon(stateB.shape)}</span>
									{:else}
										<span class="maker-q">?</span>
									{/if}
								</div>
								<span class="maker-brand">Sticker maker</span>
								<span class="maker-label">{previewLabelB || 'Pick a mold + paint'}</span>
							</div>
							<span class="maker-tray" aria-hidden="true"></span>
							{#if stateB.solved}
								{@render sparkles()}
							{/if}
						</div>
					{/key}

					<div class="maker-controls">
						<div class="maker-row">
							<span class="maker-row-label">Shape</span>
							<div class="maker-options">
								{#each roundB.molds as shape (shape)}
									<button
										class="mold-btn"
										class:selected={stateB.shape === shape}
										type="button"
										aria-label={words(`shape_${shape}`)}
										aria-pressed={stateB.shape === shape}
										disabled={stateB.solved}
										onclick={() => selectShapeB(shape)}
									>
										{@render moldIcon(shape)}
										<span>{words(`shape_${shape}`)}</span>
									</button>
								{/each}
							</div>
						</div>
						<div class="maker-row">
							<span class="maker-row-label">Color</span>
							<div class="maker-options">
								{#each roundB.pots as color (color)}
									<button
										class="pot-btn"
										class:selected={stateB.color === color}
										type="button"
										aria-label={words(`color_${color}`)}
										aria-pressed={stateB.color === color}
										disabled={stateB.solved}
										style={`--pot: ${POT_COLORS[color]};`}
										onclick={() => selectColorB(color)}
									>
										<span class="pot-gloss" aria-hidden="true"></span>
									</button>
								{/each}
							</div>
						</div>
						<div class="maker-actions">
							<button class="btn print-btn" type="button" disabled={!canPrintB} onclick={printB}>
								Print sticker
							</button>
						</div>
					</div>

					<div class="maker-sheet" aria-hidden="true">
						{#each DEMO_ROUNDS as round, index (round.id)}
							{@const filled =
								index < stateB.roundIndex || (stateB.solved && index === stateB.roundIndex)}
							<span class="sheet-slot" class:filled>
								{#if filled}
									<span class="sheet-sticker">
										<ShapeArt
											shape={round.target.shape}
											color={round.target.color}
											happy={stateB.solved && index === stateB.roundIndex}
										/>
									</span>
								{/if}
							</span>
						{/each}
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
						<button class="btn" type="button" onclick={nextB}>
							{stateB.roundIndex + 1 >= TOTAL ? 'Finish shapes' : 'Next shape'}
						</button>
					</div>
				{/if}
			{/if}
		{:else}
			{#if stateC.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Hunt complete!</h2>
					<p>You found every requested shape in the playroom across all {TOTAL} demo cards.</p>
					<button class="btn" type="button" onclick={resetC}>Play again</button>
				</div>
			{:else if roundC}
				<p class="proto-kicker">Card {stateC.roundIndex + 1} of {TOTAL} · {roundC.tag}</p>
				<h2 class="proto-title">{promptFor(roundC)}</h2>
				<p class="proto-sub">
					Look around the playroom — find the shape the card asks for and tap it.
				</p>

				<div class="hunt-scene" class:solved={stateC.solved}>
					<span class="hunt-rug" aria-hidden="true"></span>
					{#each roundC.scene as figure, index (figureKey(figure))}
						{@const spot = HUNT_SPOTS[index % HUNT_SPOTS.length]}
						<button
							class="hunt-token"
							class:wrong={stateC.wrongKey === figureKey(figure)}
							class:locked={stateC.solved && stateC.chosenKey === figureKey(figure)}
							class:dim={stateC.solved && stateC.chosenKey !== figureKey(figure)}
							style={`--x: ${spot.x}%; --y: ${spot.y}%; --rot: ${spot.r}deg;`}
							type="button"
							disabled={stateC.solved}
							aria-label={figureLabel(figure)}
							onclick={() => pickC(figure)}
						>
							<ShapeArt
								shape={figure.shape}
								color={figure.color}
								happy={stateC.solved && stateC.chosenKey === figureKey(figure)}
								i={index}
							/>
						</button>
					{/each}
					{#if stateC.solved}
						{@render sparkles()}
					{/if}
				</div>

				<p class="feedback" class:good={stateC.solved} class:retry={stateC.wrongKey !== null}>
					{feedbackC}
				</p>
				{#if stateC.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextC}>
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
					<dd>{stateA.finished ? 'done' : `${stateA.roundIndex + 1} of ${TOTAL}`}</dd>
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
					<dt>Pick</dt>
					<dd>{keyLabel(stateA.wrongKey ?? stateA.chosenKey)}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{stateA.finished
							? 'finished'
							: stateA.solved
								? 'posted'
								: stateA.wrongKey !== null
									? 'try again'
									: 'pick a shape'}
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
					<dt>Mold</dt>
					<dd>{stateB.shape ? words(`shape_${stateB.shape}`) : '—'}</dd>
				</div>
				<div>
					<dt>Paint pot</dt>
					<dd>{stateB.color ? words(`color_${stateB.color}`) : '—'}</dd>
				</div>
				<div>
					<dt>Printed</dt>
					<dd>{stateB.printedKey ? keyLabel(stateB.printedKey) : '—'}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{stateB.finished
							? 'finished'
							: stateB.solved
								? 'printed'
								: stateB.wrongKey !== null
									? 'try again'
									: canPrintB
										? 'ready to print'
										: 'pick mold + color'}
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
					<dt>Scene</dt>
					<dd>{roundC ? `${roundC.scene.length} shapes` : '—'}</dd>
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
								? 'found'
								: stateC.wrongKey !== null
									? 'try again'
									: 'hunt'}
					</dd>
				</div>
			</dl>
		{/if}

		<button
			class="btn secondary proto-reset"
			type="button"
			onclick={() => {
				if (iteration === 'A') resetA();
				else if (iteration === 'B') resetB();
				else resetC();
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

	/* ── A — Shape sorter ──────────────────────────────────────────────────── */
	.sort-scene {
		max-width: 26rem;
		margin: 0.4rem auto 0;
	}
	.sort-box {
		position: relative;
		width: min(100%, 19rem);
		height: 9.2rem;
		margin: 0 auto;
		border-radius: 1.5rem;
		border: 3px solid #8f5f31;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(122, 82, 40, 0.12) 0 0.55rem,
				transparent 0.55rem 1.4rem
			),
			linear-gradient(180deg, #e2ae6c, #c98d4c);
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.32),
			0 7px 0 #8a5a2d,
			0 12px 18px rgba(96, 62, 30, 0.2);
		transition:
			border-color 0.18s ease,
			box-shadow 0.18s ease;
	}
	.sort-box.solved {
		border-color: #4f8c52;
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.32),
			0 0 0 5px rgba(93, 168, 95, 0.24),
			0 7px 0 #8a5a2d,
			0 12px 18px rgba(96, 62, 30, 0.2);
	}
	.sort-box.shake {
		animation: sort-shake 0.45s ease;
	}
	.sort-slot {
		position: absolute;
		left: 50%;
		top: -0.75rem;
		width: 10.6rem;
		height: 1.9rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #3d2a1c;
		border: 3px solid #7a5229;
		box-shadow:
			inset 0 5px 8px rgba(0, 0, 0, 0.55),
			0 2px 0 rgba(255, 255, 255, 0.35);
	}
	.sort-peek {
		position: absolute;
		left: 50%;
		top: -1.9rem;
		width: 3.5rem;
		height: 3.5rem;
		transform: translateX(-50%);
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: radial-gradient(circle at 32% 25%, #fffdf8, #f7e8cf 72%, #efd9b7);
		border: 3px solid #fffdf7;
		box-shadow:
			0 0 0 3px #4f8c52,
			0 4px 8px rgba(96, 62, 30, 0.2);
		z-index: 2;
		animation: sort-pop 0.42s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.sort-peek :global(svg) {
		width: 78%;
		height: 78%;
		display: block;
	}
	.sort-tag {
		position: absolute;
		left: 50%;
		top: 58%;
		transform: translate(-50%, -50%) rotate(-1.5deg);
		padding: 0.42rem 1.05rem;
		border-radius: 0.6rem;
		border: 2px dashed #c2975a;
		background: #fffaf0;
		color: #4a342e;
		font-size: 1.35rem;
		font-weight: 800;
		white-space: nowrap;
		box-shadow: 0 3px 0 rgba(96, 62, 30, 0.18);
	}
	.sort-stamp {
		position: absolute;
		right: 0.8rem;
		top: 0.9rem;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 999px;
		border: 2px solid #fffdf7;
		background: var(--leaf);
		color: #fff;
		font-size: 1rem;
		font-weight: 800;
		opacity: 0;
		scale: 0.6;
		transition:
			opacity 0.2s ease,
			scale 0.2s cubic-bezier(0.34, 1.5, 0.64, 1);
	}
	.sort-box.solved .sort-stamp {
		opacity: 1;
		scale: 1;
	}
	.sort-tray {
		display: flex;
		justify-content: center;
		gap: 0.9rem;
		margin-top: 1.15rem;
	}
	.sort-token {
		display: grid;
		place-items: center;
		width: 5.4rem;
		height: 5.4rem;
		padding: 0.34rem;
		border-radius: 50%;
		border: 3px solid #fffdf7;
		background: radial-gradient(circle at 32% 25%, #fffdf8, #f7e8cf 72%, #efd9b7);
		box-shadow:
			0 0 0 2px #d9b98a,
			0 5px 0 rgba(96, 62, 30, 0.2),
			0 8px 12px rgba(96, 62, 30, 0.16);
		cursor: pointer;
		touch-action: manipulation;
		transition:
			scale 0.14s ease,
			border-color 0.14s ease,
			box-shadow 0.14s ease,
			opacity 0.2s ease,
			filter 0.2s ease;
	}
	.sort-token :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.sort-token:hover:not(:disabled) {
		scale: 1.06;
		border-color: #bfe0fb;
	}
	.sort-token.wrong {
		border-color: var(--coral);
		background: radial-gradient(circle at 32% 25%, #fff6f5, #fbdcd9);
		animation: sort-shake 0.45s ease;
	}
	.sort-token.dim {
		opacity: 0.32;
		filter: saturate(0.55);
		scale: 0.9;
		pointer-events: none;
	}
	.sort-token.locked {
		border-color: var(--leaf);
		box-shadow:
			0 0 0 5px rgba(93, 168, 95, 0.26),
			0 5px 0 rgba(96, 62, 30, 0.2);
		animation: token-post 0.6s cubic-bezier(0.34, 1.3, 0.64, 1) both;
	}
	.sort-token:disabled {
		cursor: default;
	}

	/* ── B — Sticker maker ─────────────────────────────────────────────────── */
	.maker-stage {
		max-width: 28rem;
		margin: 1.1rem auto 0;
	}
	.maker-machine {
		position: relative;
		width: min(100%, 17rem);
		margin: 0 auto;
		padding: 1rem 1rem 0.95rem;
		border-radius: 1.7rem;
		border: 3px solid #c95b52;
		background: linear-gradient(180deg, #f7b6ae, #ef958b);
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.42),
			0 6px 0 #b9544c,
			0 12px 18px rgba(96, 62, 30, 0.18);
		text-align: center;
		transition:
			border-color 0.18s ease,
			box-shadow 0.18s ease;
	}
	.maker-machine.solved {
		border-color: #4f8c52;
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.42),
			0 0 0 5px rgba(93, 168, 95, 0.24),
			0 6px 0 #b9544c,
			0 12px 18px rgba(96, 62, 30, 0.18);
	}
	.maker-machine.wrong {
		animation: sort-shake 0.45s ease;
		border-color: #a83a32;
	}
	.maker-hopper {
		position: absolute;
		left: 50%;
		top: -1.35rem;
		width: 6.2rem;
		height: 1.6rem;
		transform: translateX(-50%);
		display: grid;
		place-items: center;
		border-radius: 0.7rem 0.7rem 0.35rem 0.35rem;
		border: 3px solid #c98a1e;
		background: linear-gradient(180deg, #f7c35c, #f0a92f);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.4),
			0 3px 0 rgba(122, 84, 52, 0.2);
	}
	.maker-hopper i {
		display: block;
		width: 70%;
		height: 0.34rem;
		border-radius: 999px;
		background: #8a5a12;
		opacity: 0.55;
	}
	.maker-body {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.28rem;
		padding: 0.3rem 0.4rem 0.45rem;
		border-radius: 1.1rem;
		background: rgba(255, 253, 247, 0.32);
	}
	.maker-window {
		display: grid;
		place-items: center;
		width: 6.2rem;
		height: 6.2rem;
		border-radius: 50%;
		border: 4px solid #fffdf7;
		background: radial-gradient(circle at 32% 25%, #fffefb, #fbf1e0 72%, #f4e2c6);
		box-shadow:
			inset 0 3px 8px rgba(122, 84, 52, 0.16),
			0 3px 0 rgba(122, 84, 52, 0.16);
	}
	.maker-window :global(svg) {
		width: 78%;
		height: 78%;
		display: block;
	}
	.maker-ghost {
		display: grid;
		place-items: center;
		color: #b99b73;
	}
	.maker-ghost .mold-svg {
		width: 2.8rem;
		height: 2.8rem;
	}
	.maker-q {
		font-size: 2.4rem;
		font-weight: 800;
		color: #c9ac84;
	}
	.maker-brand {
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.09em;
		text-transform: uppercase;
		color: #6b332c;
		margin-top: 0.1rem;
	}
	.maker-label {
		min-height: 1.5rem;
		padding: 0.05rem 0.6rem;
		border-radius: 999px;
		background: #fffdf7;
		color: #4a342e;
		font-size: 0.82rem;
		font-weight: 800;
		white-space: nowrap;
	}
	.maker-tray {
		position: absolute;
		left: 50%;
		bottom: -0.7rem;
		width: 8rem;
		height: 1.3rem;
		transform: translateX(-50%);
		border-radius: 0.5rem;
		border: 3px solid #b9544c;
		background: linear-gradient(180deg, #f28b80, #e5776c);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.35),
			0 3px 0 rgba(122, 84, 52, 0.18);
	}
	.maker-controls {
		margin: 1.2rem auto 0;
		display: flex;
		flex-direction: column;
		gap: 0.55rem;
		max-width: 25rem;
	}
	.maker-row {
		display: flex;
		align-items: center;
		gap: 0.55rem;
	}
	.maker-row-label {
		flex: 0 0 3rem;
		text-align: right;
		font-size: 0.72rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--ink-soft);
	}
	.maker-options {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.42rem;
		flex: 1;
	}
	.mold-svg {
		display: block;
		width: 1.7rem;
		height: 1.7rem;
	}
	.mold-btn {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.08rem;
		width: 3.5rem;
		padding: 0.3rem 0.15rem 0.26rem;
		border-radius: 0.9rem;
		border: 2px solid #e2c69f;
		background: #fffdf7;
		color: #8f6a42;
		font: inherit;
		cursor: pointer;
		box-shadow: 0 3px 0 rgba(122, 84, 52, 0.14);
		transition:
			scale 0.14s ease,
			border-color 0.14s ease,
			background 0.14s ease,
			color 0.14s ease;
	}
	.mold-btn span {
		font-size: 0.62rem;
		font-weight: 800;
		line-height: 1.1;
		color: var(--ink-soft);
	}
	.mold-btn:hover:not(:disabled) {
		border-color: var(--sky);
	}
	.mold-btn.selected {
		border-color: var(--honey);
		background: #fff3d9;
		color: #c47a12;
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.26),
			0 3px 0 rgba(122, 84, 52, 0.14);
		scale: 1.05;
	}
	.mold-btn.selected span {
		color: #6b4a16;
	}
	.mold-btn:disabled {
		cursor: default;
	}
	.pot-btn {
		position: relative;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		border: 2px solid #fffdf7;
		padding: 0;
		background: var(--pot);
		box-shadow:
			inset 0 -4px 6px rgba(0, 0, 0, 0.16),
			0 0 0 2px #d9b98a,
			0 3px 0 rgba(96, 62, 30, 0.2);
		cursor: pointer;
		transition:
			scale 0.14s ease,
			box-shadow 0.14s ease;
	}
	.pot-gloss {
		position: absolute;
		left: 24%;
		top: 18%;
		width: 34%;
		height: 22%;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.62);
		transform: rotate(-18deg);
	}
	.pot-btn.selected {
		scale: 1.12;
		box-shadow:
			inset 0 -4px 6px rgba(0, 0, 0, 0.16),
			0 0 0 3px var(--honey),
			0 0 0 6px rgba(245, 166, 35, 0.28),
			0 3px 0 rgba(96, 62, 30, 0.2);
	}
	.pot-btn:disabled {
		cursor: default;
	}
	.maker-actions {
		display: flex;
		justify-content: center;
		margin-top: 0.2rem;
	}
	.print-btn {
		min-width: 11rem;
	}
	.print-btn:disabled {
		opacity: 0.45;
		cursor: default;
		box-shadow: none;
		animation: none;
	}
	.maker-sheet {
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 1.35rem auto 0;
		padding: 0.55rem 0.7rem;
		width: fit-content;
		max-width: 100%;
		border-radius: 1rem;
		border: 2px dashed #d9b98a;
		background: #fffdf7;
		box-shadow: 0 3px 0 rgba(122, 84, 52, 0.1);
	}
	.sheet-slot {
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 0.7rem;
		border: 2px dashed #e6d1b0;
		background: #fbf3e3;
	}
	.sheet-slot.filled {
		border-style: solid;
		border-color: #e3b36a;
		background: #fff8eb;
	}
	.sheet-sticker {
		display: block;
		width: 86%;
		height: 86%;
	}
	.sheet-sticker :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
		animation: sheet-pop 0.42s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}

	/* ── C — Shape hunt ────────────────────────────────────────────────────── */
	.hunt-scene {
		position: relative;
		width: min(100%, 28rem);
		aspect-ratio: 4 / 3;
		margin: 0.35rem auto 0.25rem;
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
		transition:
			border-color 0.18s ease,
			box-shadow 0.18s ease;
	}
	.hunt-scene.solved {
		border-color: #6cab6f;
		box-shadow:
			inset 0 6px 14px rgba(255, 255, 255, 0.5),
			inset 0 -6px 0 rgba(122, 82, 40, 0.12),
			0 0 0 5px rgba(93, 168, 95, 0.2),
			0 6px 0 rgba(96, 62, 30, 0.14);
	}
	.hunt-rug {
		position: absolute;
		left: 16%;
		right: 16%;
		bottom: 3%;
		height: 24%;
		border-radius: 50%;
		background:
			radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.5) 0 30%, transparent 31%), #f6c9c4;
		border: 2px solid rgba(255, 255, 255, 0.65);
		opacity: 0.8;
	}
	.hunt-token {
		position: absolute;
		left: var(--x);
		top: var(--y);
		width: 4.6rem;
		height: 4.6rem;
		margin: -2.3rem 0 0 -2.3rem;
		padding: 0.3rem;
		border-radius: 1.25rem;
		border: 3px solid #fffdf7;
		background: radial-gradient(circle at 32% 25%, #fffdf8, #f7e8cf 72%, #efd9b7);
		box-shadow:
			0 0 0 2px #d9b98a,
			0 4px 0 rgba(96, 62, 30, 0.2),
			0 7px 11px rgba(96, 62, 30, 0.16);
		transform: rotate(var(--rot));
		cursor: pointer;
		touch-action: manipulation;
		transition:
			scale 0.14s ease,
			border-color 0.14s ease,
			box-shadow 0.14s ease,
			opacity 0.2s ease,
			filter 0.2s ease;
	}
	.hunt-token :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.hunt-token:hover:not(:disabled) {
		scale: 1.07;
		border-color: #bfe0fb;
		z-index: 2;
	}
	.hunt-token.wrong {
		border-color: var(--coral);
		background: radial-gradient(circle at 32% 25%, #fff6f5, #fbdcd9);
		animation: sort-shake 0.45s ease;
		z-index: 3;
	}
	.hunt-token.locked {
		border-color: var(--leaf);
		box-shadow:
			0 0 0 5px rgba(93, 168, 95, 0.28),
			0 4px 0 rgba(96, 62, 30, 0.2);
		scale: 1.1;
		z-index: 4;
		animation: sort-pop 0.42s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.hunt-token.dim {
		opacity: 0.32;
		filter: saturate(0.55);
		scale: 0.9;
		pointer-events: none;
	}
	.hunt-token:disabled {
		cursor: default;
	}

	@keyframes sort-shake {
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
	@keyframes sort-pop {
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
	@keyframes token-post {
		0% {
			translate: 0 0;
			scale: 1;
			opacity: 1;
		}
		55% {
			translate: 0 -4.5rem;
			scale: 0.82;
			opacity: 1;
		}
		100% {
			translate: 0 -7rem;
			scale: 0.3;
			opacity: 0;
		}
	}
	@keyframes sheet-pop {
		0% {
			scale: 0.3;
			opacity: 0;
		}
		60% {
			scale: 1.14;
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
		.sort-box {
			height: 8.2rem;
		}
		.sort-tag {
			font-size: 1.15rem;
		}
		.sort-token {
			width: 4.4rem;
			height: 4.4rem;
		}
		.maker-machine {
			width: min(100%, 15rem);
		}
		.mold-btn {
			width: 3.2rem;
		}
		.mold-btn .mold-svg {
			width: 1.5rem;
			height: 1.5rem;
		}
		.pot-btn {
			width: 2.45rem;
			height: 2.45rem;
		}
		.maker-row-label {
			flex-basis: 2.6rem;
			font-size: 0.66rem;
		}
		.sheet-slot {
			width: 2.15rem;
			height: 2.15rem;
		}
		.hunt-token {
			width: 3.8rem;
			height: 3.8rem;
			margin: -1.9rem 0 0 -1.9rem;
			padding: 0.24rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sort-box.shake,
		.sort-token.wrong,
		.sort-token.locked,
		.sort-peek,
		.maker-machine.wrong,
		.sheet-sticker :global(svg),
		.hunt-token.wrong,
		.hunt-token.locked,
		.spark {
			animation: none;
		}
		.sort-box,
		.sort-token,
		.sort-stamp,
		.maker-machine,
		.mold-btn,
		.pot-btn,
		.hunt-scene,
		.hunt-token {
			transition: none;
		}
		.sparkle-layer {
			display: none;
		}
	}
</style>
