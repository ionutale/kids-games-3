<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Tens and ones (place value) redesign, round 2 (one stripped-down design).
	 * "Tens & ones tray": one calm cream mat, honey ten-rods (10 bead segments each) and soft-teal
	 * ones-cubes, one short prompt and plain wooden number tiles. Tap one tile to answer.
	 * No tabs, no variant switcher, no keypad, no drag; only the 10 shared fruit.* stickers are reused.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		SIMPLE_TRAY,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		boardEquation,
		boardHelper,
		fruitArtKey,
		type PlaceDemoBoard
	} from '#lib/place-value-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/place-value', { locale }));

	function promptFor(ask: PlaceDemoBoard['ask']): string {
		if (ask === 'number') return m.place_prompt_number();
		if (ask === 'tens') return m.place_prompt_tens();
		return m.place_prompt_ones();
	}

	function hintFor(ask: PlaceDemoBoard['ask']): string {
		if (ask === 'number') return m.place_hint_number();
		if (ask === 'tens') return m.place_hint_tens();
		return m.place_hint_ones();
	}

	let alive = true;
	const timers = new Set<ReturnType<typeof setTimeout>>();
	function later(ms: number, fn: () => void): void {
		const timer = setTimeout(() => {
			timers.delete(timer);
			if (!alive) return;
			fn();
		}, ms);
		timers.add(timer);
	}
	function clearTimers(): void {
		for (const timer of timers) clearTimeout(timer);
		timers.clear();
	}

	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrong = $state<number | null>(null);
	let right = $state<number | null>(null);
	let choice = $state<number | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const locked = $derived(done || feedback !== null);
	const prompt = $derived(promptFor(current.ask));
	const helper = $derived(correct ? boardHelper(current) : hintFor(current.ask));

	function start(): void {
		clearTimers();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		wrong = null;
		right = null;
		choice = null;
		misses = 0;
	}

	function answer(value: number): void {
		if (done || feedback !== null) return;
		choice = value;
		if (value === current.answer) {
			wrong = null;
			right = value;
			feedback = 'correct';
			later(ADVANCE_MS, () => {
				pips = pips.map((filled, index) => (index === board ? true : filled));
				feedback = null;
				right = null;
				choice = null;
				if (board + 1 >= DEMO_BOARDS.length) done = true;
				else board += 1;
			});
		} else {
			right = null;
			wrong = value;
			feedback = 'wrong';
			misses += 1;
			later(WRONG_MS, () => {
				feedback = null;
				wrong = null;
				choice = null;
			});
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	const statePanel = $derived({
		mechanic: SIMPLE_TRAY.label,
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		equation: done ? '—' : boardEquation(current),
		progress: done ? '—' : feedback === 'correct' ? '1 / 1' : '0 / 1',
		choice: done
			? '—'
			: feedback === 'correct' && right !== null
				? `Picked ${right} ✓`
				: feedback === 'wrong' && wrong !== null
					? `Picked ${wrong} · not right`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	});
</script>

<svelte:head>
	<title>Lumi — Tens and ones redesign round 2 (simple tray)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (simplified single design) · not shipped</span>
		<h1>Tens and ones — simple tray</h1>
		<p>
			Round 1's three scenes felt complicated to play, to understand and to explain, so this is one
			simplified, stripped-down design that shows only the math: one plain cream mat, big tens rods
			and single cubes, a short prompt and simple wooden number tiles. No workshop, shop, robot,
			keypad, drag or tabs — just count the tens and ones and tap the number. Learning goal:
			<strong>{m.place_desc()}</strong> Demo boards: Board 1 Level 1 · ask number · 1 ten + 3 ones
			(13) → 13 · options 23, 13; Board 2 Level 4 · ask tens · 3 tens + 4 ones (34) → 3 · options 4,
			3, 2; Board 3 Level 7 · ask ones · 4 tens + 7 ones (47) → 7 · options 8, 6, 7; Board 4 Level
			10 · ask number · 6 tens + 5 ones (65) → 65 · options 55, 65, 64, 75. Uses the existing
			localized
			<code>place_*</code>, <code>allLevels</code>, <code>correctTap</code> and
			<code>tryAgain</code>
			messages; only the 10 shared <code>fruit.*</code> stickers are reused through
			<code>FruitArt</code>
			— no new art keys or messages.
		</p>
	</section>

	<div class="proto-work">
		<div class="card proto-play-card pv-simple">
			{#if done}
				<div class="proto-done">
					<Confetti />
					<div class="pv-win-art" aria-hidden="true">
						<span class="pv-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="pv-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{SIMPLE_TRAY.doneTitle}</h2>
					<p>{SIMPLE_TRAY.doneSubtitle}</p>
					<div class="pv-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					<button class="btn" type="button" onclick={start}>Play again</button>
				</div>
			{:else}
				<h2 class="pv-title">{m.place_name()}</h2>
				<p class="pv-prompt" data-ask={current.ask}>{prompt}</p>
				<p class="pv-helper" class:good={correct}>{helper}</p>
				<div class="pv-pips" aria-hidden="true">
					{#each pips as filled, index (index)}
						<span class="pv-pip" class:full={filled}></span>
					{/each}
				</div>
				<div class="pv-stage" data-feedback={feedback ?? ''} data-board={board + 1}>
					<div class="pv-mat">
						<span class="pv-sun" aria-hidden="true"></span>
						<div class="pv-groups" class:good={correct}>
							<div class="pv-group pv-tens" data-group="tens">
								<div class="pv-rods" data-count={current.tens}>
									{#each Array.from({ length: current.tens }, (_, r) => r) as r (r)}
										<span class="pv-rod" data-rod aria-hidden="true">
											{#each Array.from({ length: 10 }, (_, b) => b) as b (b)}
												<i class="pv-bead"></i>
											{/each}
										</span>
									{/each}
								</div>
								<span class="pv-cap">tens</span>
							</div>
							<div class="pv-group pv-ones" data-group="ones">
								<div class="pv-cubes" data-count={current.ones}>
									{#each Array.from({ length: current.ones }, (_, c) => c) as c (c)}
										<span class="pv-cube" data-cube aria-hidden="true"></span>
									{/each}
								</div>
								<span class="pv-cap">ones</span>
							</div>
						</div>
					</div>
					{#if correct}
						<span class="pv-burst" aria-hidden="true">
							{#each SPARKS as spark, index (index)}
								<i
									class="pv-spark"
									style={`--sx:${spark.x};--sy:${spark.y};--sr:${spark.r};--sd:${spark.d}ms`}
								></i>
							{/each}
						</span>
					{/if}
				</div>
				<div class="pv-tiles" role="group" aria-label="Wooden number tiles">
					{#each current.options as value, index (index)}
						<button
							class="pv-tile"
							class:good={right === value}
							class:wrong={wrong === value}
							type="button"
							data-value={value}
							disabled={locked}
							aria-label={`Number tile ${value}`}
							onclick={() => answer(value)}
						>
							{value}
						</button>
					{/each}
				</div>
				<p
					class="feedback pv-feedback"
					class:good={feedback === 'correct'}
					class:retry={feedback === 'wrong'}
					aria-live="polite"
				>
					{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
				</p>
			{/if}
		</div>

		<aside class="proto-state" aria-live="polite">
			<h3>Prototype state</h3>
			<dl>
				<div>
					<dt>Design</dt>
					<dd data-state="mechanic">{statePanel.mechanic}</dd>
				</div>
				<div>
					<dt>Board</dt>
					<dd data-state="board">{statePanel.board}</dd>
				</div>
				<div>
					<dt>Equation</dt>
					<dd data-state="equation">{statePanel.equation}</dd>
				</div>
				<div>
					<dt data-state="progress-label">{SIMPLE_TRAY.progressLabel}</dt>
					<dd data-state="progress">{statePanel.progress}</dd>
				</div>
				<div>
					<dt>Choice</dt>
					<dd data-state="choice">{statePanel.choice}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd data-state="result">{statePanel.result}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd data-state="misses">{statePanel.misses}</dd>
				</div>
			</dl>
			<button class="btn secondary proto-reset" type="button" onclick={start}>Reset</button>
		</aside>
	</div>

	<section class="proto-tray" aria-label="Shared art in Tens and ones">
		<h2>
			Shared art in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused through <code>FruitArt</code> (no new
				art keys in this simplified round); ten-rods and ones-cubes are pure CSS wooden blocks
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_FRUITS as fruit, index (fruit)}
				<figure class="cue-item" data-fruit={fruit}>
					<span class="cue-art"><FruitArt {fruit} i={index} /></span>
					<figcaption>
						<code>{fruitArtKey(fruit)}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
		</div>
	</section>
</div>

<style>
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
		padding-bottom: 3.6rem;
	}

	.proto-banner {
		margin: 1rem 0 0.9rem;
		padding: 0.9rem 1.2rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #fff1f3);
		box-shadow: 0 0.4rem 1rem rgba(150, 110, 60, 0.09);
	}

	.proto-badge {
		display: inline-block;
		padding: 0.2rem 0.6rem;
		border-radius: 999px;
		background: #ffe6c2;
		color: #8f5a1e;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.proto-banner h1 {
		margin: 0.4rem 0 0.35rem;
		font-size: 1.6rem;
	}

	.proto-banner p {
		margin: 0;
		color: var(--ink-soft);
		line-height: 1.5;
		font-size: 0.93rem;
	}

	.proto-banner code {
		font-size: 0.85em;
		background: #f7ead4;
		padding: 0.05rem 0.3rem;
		border-radius: 0.3rem;
		overflow-wrap: anywhere;
	}

	.proto-work {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 15.5rem;
		gap: 1rem;
		align-items: start;
	}

	/* ── The simple tray play card ─────────────────────────────────────────── */
	.pv-simple {
		min-width: 0;
		padding: 1.45rem 1.4rem 1.1rem;
		background:
			radial-gradient(circle at 12% -4%, rgba(255, 236, 200, 0.6), transparent 42%),
			radial-gradient(circle at 96% 4%, rgba(220, 239, 255, 0.4), transparent 34%), var(--card);
	}

	.pv-title {
		margin: 0 0 0.12rem;
		text-align: center;
		font-size: 0.78rem;
		font-weight: 800;
		letter-spacing: 0.09em;
		text-transform: uppercase;
		color: #b07a3a;
	}

	.pv-prompt {
		margin: 0.1rem 0 0.45rem;
		text-align: center;
		font-size: 2.05rem;
		font-weight: 900;
		line-height: 1.2;
		letter-spacing: 0.01em;
		color: #5a3a1e;
	}

	.pv-helper {
		display: flex;
		align-items: center;
		justify-content: center;
		width: fit-content;
		max-width: 100%;
		margin: 0 auto 0.5rem;
		padding: 0.28rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 2px solid #f0dcb8;
		color: #7a5f56;
		font-size: 0.9rem;
		font-weight: 700;
		text-align: center;
		transition:
			background 200ms ease,
			border-color 200ms ease,
			color 200ms ease;
	}

	.pv-helper.good {
		background: #eef9ea;
		border-color: #a9d8a0;
		color: #2f7a3a;
	}

	.pv-pips {
		display: flex;
		justify-content: center;
		gap: 0.42rem;
		margin: 0 auto 0.8rem;
	}

	.pv-pip {
		width: 1rem;
		height: 1rem;
		border-radius: 50%;
		background: #fffaf0;
		border: 2px solid #e6cfa8;
		transition:
			background 220ms ease,
			border-color 220ms ease,
			transform 220ms ease;
	}

	.pv-pip.full {
		background: #ffd66e;
		border-color: #e0ac3e;
		transform: scale(1.08);
	}

	.pv-stage {
		position: relative;
		overflow: clip;
		padding: 0.85rem;
		border-radius: 1.7rem;
		border: 2px solid #efdcc0;
		background: linear-gradient(180deg, #fff6e4 0%, #fbead0 100%);
	}

	.pv-mat {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 25rem;
		padding: 2.5rem 1.2rem 1.35rem;
		border-radius: 1.3rem;
		border: 2px solid #e8d3ad;
		background:
			linear-gradient(
				115deg,
				transparent 20%,
				rgba(255, 255, 255, 0.5) 34%,
				rgba(255, 255, 255, 0.22) 44%,
				transparent 58%
			),
			linear-gradient(180deg, #fffaf0 0%, #fdf2de 100%);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.75),
			0 0.45rem 1rem rgba(150, 110, 60, 0.13);
	}

	.pv-sun {
		position: absolute;
		top: 0.95rem;
		right: 1.05rem;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 38%, #fff3c4, #ffd772 60%, #f6b94a 100%);
		box-shadow:
			0 0 0 0.4rem rgba(255, 214, 120, 0.24),
			0 0 1.3rem rgba(255, 200, 90, 0.5);
		animation: pv-sun-glow 4.5s ease-in-out infinite alternate;
		pointer-events: none;
	}

	@keyframes pv-sun-glow {
		from {
			box-shadow:
				0 0 0 0.34rem rgba(255, 214, 120, 0.18),
				0 0 1rem rgba(255, 200, 90, 0.4);
		}
		to {
			box-shadow:
				0 0 0 0.52rem rgba(255, 214, 120, 0.3),
				0 0 1.7rem rgba(255, 200, 90, 0.65);
		}
	}

	.pv-groups {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: center;
		gap: 1.2rem 2.6rem;
		width: 100%;
	}

	.pv-group {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.65rem;
	}

	.pv-rods {
		--rod-w: 3rem;
		--rod-h: 11.6rem;
		--rod-gap: 0.6rem;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: flex-end;
		gap: var(--rod-gap);
		max-width: calc(4 * var(--rod-w) + 3 * var(--rod-gap));
	}

	.pv-cubes {
		--cube-s: 1.9rem;
		--cube-gap: 0.5rem;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: flex-end;
		gap: var(--cube-gap);
		max-width: calc(5 * var(--cube-s) + 4 * var(--cube-gap));
	}

	.pv-rod {
		display: flex;
		flex-direction: column;
		width: var(--rod-w);
		height: var(--rod-h);
		border-radius: 0.85rem;
		border: 2px solid #a86a1e;
		background: linear-gradient(90deg, #ffe0a3 0%, #f3b758 28%, #e49c3c 72%, #c9822c 100%);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.38),
			0 0.22rem 0 #9a6220,
			0 0.4rem 0.55rem rgba(80, 45, 10, 0.2);
		overflow: hidden;
		transition: box-shadow 180ms ease;
	}

	.pv-bead {
		position: relative;
		flex: 1;
		min-height: 0;
		border-bottom: 1.5px solid rgba(140, 82, 18, 0.55);
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.16), rgba(120, 70, 15, 0.08));
	}

	.pv-bead:last-child {
		border-bottom: none;
	}

	.pv-bead::after {
		content: '';
		position: absolute;
		left: 0.34rem;
		top: 0.16rem;
		width: 0.42rem;
		height: 0.26rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.34);
	}

	.pv-cube {
		position: relative;
		flex: none;
		width: var(--cube-s);
		height: var(--cube-s);
		border-radius: 0.42rem;
		border: 2px solid #2a8b76;
		background: linear-gradient(145deg, #9be6d2 0%, #5cc2a9 45%, #3aa991 100%);
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.45),
			inset 0 -3px 0 rgba(0, 0, 0, 0.15),
			0 2px 0 #237562;
		transition: box-shadow 180ms ease;
	}

	.pv-cube::after {
		content: '';
		position: absolute;
		left: 0.3rem;
		top: 0.24rem;
		width: 0.42rem;
		height: 0.3rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.5);
		transform: rotate(-18deg);
	}

	.pv-cap {
		font-size: 1rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		color: #9a6b2f;
		line-height: 1.1;
	}

	.pv-groups.good .pv-rod,
	.pv-groups.good .pv-cube {
		box-shadow:
			0 0 0 0.2rem #f5a623,
			0 0 1rem rgba(245, 166, 35, 0.7);
	}

	.pv-burst {
		display: block;
		position: absolute;
		left: 50%;
		top: 52%;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 8;
	}

	.pv-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.64rem;
		height: 0.64rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff6c9, #f5a623 62%, #d98a1f);
		box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.55);
		animation: pv-spark 0.72s ease-out both;
		animation-delay: var(--sd, 0ms);
	}

	@keyframes pv-spark {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
		}
		25% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--sx)), calc(-50% + var(--sy))) scale(1.06)
				rotate(var(--sr));
		}
	}

	@keyframes pv-shake {
		0%,
		100% {
			transform: translateX(0);
		}
		25% {
			transform: translateX(-0.45rem);
		}
		50% {
			transform: translateX(0.45rem);
		}
		75% {
			transform: translateX(-0.25rem);
		}
	}

	@keyframes pv-hop {
		0%,
		100% {
			transform: translateY(0);
		}
		40% {
			transform: translateY(-0.7rem) scale(1.06);
		}
	}

	.pv-tiles {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.85rem;
		margin-top: 1.15rem;
	}

	.pv-tile {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.5rem;
		height: 4.5rem;
		padding: 0;
		border-radius: 1.15rem;
		border: 3px solid #c9974f;
		background: linear-gradient(180deg, #fff3d6 0%, #f9e0ae 55%, #f1cf8f 100%);
		color: #6b4316;
		font: inherit;
		font-weight: 900;
		font-size: 2.3rem;
		line-height: 1;
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.65),
			0 0.32rem 0 #b3813c,
			0 0.55rem 0.8rem rgba(90, 55, 20, 0.2);
		cursor: pointer;
		transition:
			transform 150ms ease,
			border-color 150ms ease,
			box-shadow 150ms ease,
			background 150ms ease,
			color 150ms ease;
	}

	.pv-tile:not(:disabled):hover {
		transform: translateY(-2px);
	}

	.pv-tile:disabled {
		cursor: default;
	}

	.pv-tile.good {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2f7a3a;
		box-shadow: 0 0.32rem 0 #4f9a54;
		animation: pv-hop 0.5s ease;
	}

	.pv-tile.wrong {
		border-color: #e4574f;
		background: #fde8e6;
		color: #b93a34;
		animation: pv-shake 0.38s ease;
	}

	.feedback {
		min-height: 1.9rem;
		margin: 0.5rem 0 0.1rem;
		text-align: center;
		font-size: 1.4rem;
		font-weight: 800;
		color: transparent;
	}

	.feedback.good {
		color: #3f8f42;
	}

	.feedback.retry {
		color: #d9534f;
	}

	/* ── State panel ───────────────────────────────────────────────────────── */
	.proto-state {
		position: sticky;
		top: 1rem;
		padding: 0.9rem 0.95rem;
		border-radius: 1rem;
		border: 1px solid #efdcc0;
		background: #fffdf7;
		box-shadow: 0 0.35rem 0.8rem rgba(150, 110, 60, 0.08);
	}

	.proto-state h3 {
		margin: 0 0 0.55rem;
		font-size: 1rem;
	}

	.proto-state dl {
		margin: 0;
		display: grid;
		gap: 0.32rem;
	}

	.proto-state dl div {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		font-size: 0.8rem;
		border-bottom: 1px dashed #f0e2cc;
		padding-bottom: 0.22rem;
	}

	.proto-state dt {
		color: var(--ink-soft);
	}

	.proto-state dd {
		margin: 0;
		font-weight: 800;
		text-align: right;
	}

	.proto-reset {
		width: 100%;
		margin-top: 0.8rem;
		min-height: 2.9rem;
		padding: 0.45rem 1rem;
		font-size: 1rem;
	}

	/* ── Done card ─────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		text-align: center;
		padding: 1.2rem 0.5rem 1rem;
	}

	.pv-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.pv-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.pv-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pv-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.pv-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.proto-done p {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
	}

	/* ── Shared art tray ───────────────────────────────────────────────────── */
	.proto-tray {
		margin-top: 1rem;
		padding: 1rem 1.1rem 1.05rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: #fffdf7;
		box-shadow: 0 0.35rem 0.8rem rgba(150, 110, 60, 0.08);
	}

	.proto-tray h2 {
		margin: 0 0 0.65rem;
		font-size: 1.05rem;
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.45rem;
	}

	.proto-tray h2 small {
		font-size: 0.74rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.proto-tray code {
		font-size: 0.85em;
		background: #f7ead4;
		padding: 0.03rem 0.25rem;
		border-radius: 0.25rem;
	}

	.cue-grid {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 0.55rem;
	}

	.cue-item {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		min-width: 0;
	}

	.cue-art {
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1;
		min-height: 0;
		padding: 0.35rem;
		border-radius: 0.85rem;
		background: #fff7e8;
		border: 1px solid #efdcc0;
		box-sizing: border-box;
		overflow: hidden;
	}

	.cue-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		min-width: 0;
		min-height: 0;
		pointer-events: none;
	}

	.cue-item figcaption {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.08rem;
		font-size: 0.62rem;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.cue-item figcaption .cue-shared {
		padding: 0.04rem 0.36rem;
		border-radius: 999px;
		background: #e8f3fd;
		border: 1px solid #b9d9ee;
		color: #3b6c88;
		font-size: 0.56rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 920px) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}
		.proto-state {
			position: static;
		}
	}

	@media (max-width: 640px) {
		.proto-banner {
			padding: 0.95rem 1rem;
		}
		.proto-banner h1 {
			font-size: 1.4rem;
		}
		.pv-simple {
			padding: 1rem 0.8rem 0.9rem;
		}
		.pv-prompt {
			font-size: 1.55rem;
		}
		.pv-helper {
			font-size: 0.78rem;
			padding: 0.26rem 0.62rem;
		}
		.pv-stage {
			padding: 0.6rem;
			border-radius: 1.35rem;
		}
		.pv-mat {
			min-height: 21rem;
			padding: 1.8rem 0.45rem 0.9rem;
			border-radius: 1.05rem;
		}
		.pv-sun {
			top: 0.7rem;
			right: 0.7rem;
			width: 1.5rem;
			height: 1.5rem;
		}
		.pv-groups {
			gap: 1rem 0.75rem;
		}
		.pv-group {
			gap: 0.5rem;
		}
		.pv-rods {
			--rod-w: 2.2rem;
			--rod-h: 10.2rem;
			--rod-gap: 0.3rem;
			max-width: calc(3 * var(--rod-w) + 2 * var(--rod-gap));
		}
		.pv-cubes {
			--cube-s: 1.5rem;
			--cube-gap: 0.22rem;
		}
		.pv-bead::after {
			left: 0.24rem;
			top: 0.13rem;
			width: 0.3rem;
			height: 0.2rem;
		}
		.pv-cap {
			font-size: 0.85rem;
		}
		.pv-tiles {
			gap: 0.6rem;
			margin-top: 1rem;
		}
		.pv-tile {
			width: 4.1rem;
			height: 4.1rem;
			border-radius: 1rem;
			font-size: 2.05rem;
		}
		.feedback {
			font-size: 1.2rem;
		}
		.cue-grid {
			grid-template-columns: repeat(5, minmax(0, 1fr));
			gap: 0.35rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-shell :global(*),
		.proto-shell :global(*::before),
		.proto-shell :global(*::after) {
			animation-name: none !important;
			animation-duration: 0s !important;
			animation-delay: 0s !important;
			animation-iteration-count: 1 !important;
			transition-duration: 0s !important;
			transition-delay: 0s !important;
		}
		.pv-sun {
			display: none;
			animation: none !important;
		}
		.pv-burst {
			display: none;
		}
		.pv-tile:not(:disabled):hover {
			transform: none;
		}
		.pv-win-cue :global(svg),
		.cue-art :global(svg) {
			animation: none;
		}
	}
</style>
