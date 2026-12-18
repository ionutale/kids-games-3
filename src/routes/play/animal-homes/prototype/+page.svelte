<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Animal homes redesign, round 2 (Garden trails iterations).
	 * The user picked A — Garden trails in round 1; this round keeps that mechanic
	 * and prototypes three interaction + sticker/UI iterations over the same four
	 * demo boards (both animal → home and home → animal prompts), now with realistic
	 * 3D film stickers:
	 *   A Morning garden trails     — sunny garden, wooden signpost tokens, honey trails.
	 *   B Twilight lantern garden   — dusk garden, glowing lantern jars, firefly trails.
	 *   C Pond map stepping stones  — illustrated garden map, map-pin tiles, bouncy multi-hop.
	 * Switch with tabs, the dev-only floating switcher or `?variant=A|B|C`.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { isHomeId, type HomeAnimalId, type HomeId } from '#lib/animal-homes.js';
	import {
		DEMO_BOARDS,
		PROTOTYPE_ITERATIONS,
		STICKER_SHEET,
		TOTAL_DEMO_BOARDS,
		TWILIGHT_STARS,
		iterationConfig,
		isPrototypeKey,
		stickerForChoice,
		trailPath,
		trailSpots,
		type Choice,
		type PrototypeIterationKey
	} from '#lib/animal-homes-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';

	const WRONG_MS = 900;
	const SHOW_SWITCHER = import.meta.env.DEV;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(iterationConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/animal-homes', { locale }));

	function reducedMotion(): boolean {
		return (
			typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}

	function animalLabel(animal: HomeAnimalId): string {
		if (animal === 'bird') return m.homes_bird();
		if (animal === 'fish') return m.homes_fish();
		if (animal === 'bunny') return m.homes_bunny();
		if (animal === 'dog') return m.homes_dog();
		if (animal === 'bear') return m.homes_bear();
		if (animal === 'bee') return m.homes_bee();
		return m.homes_cat();
	}

	function homeLabel(home: HomeId): string {
		if (home === 'nest') return m.homes_nest();
		if (home === 'water') return m.homes_water();
		if (home === 'burrow') return m.homes_burrow();
		if (home === 'kennel') return m.homes_kennel();
		if (home === 'cave') return m.homes_cave();
		if (home === 'hive') return m.homes_hive();
		return m.homes_cushion();
	}

	function choiceLabel(choice: Choice): string {
		return isHomeId(choice) ? homeLabel(choice) : animalLabel(choice);
	}

	function promptFor(boardIndex: number): string {
		const board = DEMO_BOARDS[boardIndex];
		if (!board) return '';
		return board.mode === 'animal-to-home'
			? m.homes_prompt_home({ animal: animalLabel(board.animal) })
			: m.homes_prompt_animal({ home: homeLabel(board.home) });
	}

	function promptChoice(boardIndex: number): Choice | null {
		const board = DEMO_BOARDS[boardIndex];
		if (!board) return null;
		return board.mode === 'animal-to-home' ? board.animal : board.home;
	}

	// ── Shared garden-trails engine (all three iterations) ───────────────────
	interface TrailFlight {
		x: number;
		y: number;
		dx: number;
		dy: number;
		hx: number;
		hy: number;
		size: number;
		choice: Choice;
		skip: string;
	}
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrong = $state<Choice | null>(null);
	let right = $state<Choice | null>(null);
	let paired = $state(false);
	let misses = $state(0);
	let travel = $state<TrailFlight | null>(null);
	let stageEl = $state<HTMLDivElement | undefined>(undefined);
	const timers = new Set<ReturnType<typeof setTimeout>>();
	const current = $derived(done ? null : (DEMO_BOARDS[board] ?? null));
	const spots = $derived(current ? trailSpots(current.options.length) : []);
	const rightSpot = $derived(
		right && current ? (spots[current.options.indexOf(right)] ?? null) : null
	);

	function later(ms: number, fn: () => void): void {
		const timer = setTimeout(() => {
			timers.delete(timer);
			fn();
		}, ms);
		timers.add(timer);
	}
	function clearTimers(): void {
		for (const timer of timers) clearTimeout(timer);
		timers.clear();
	}
	function start(): void {
		clearTimers();
		board = 0;
		pips = [false, false, false, false];
		done = false;
		feedback = null;
		wrong = null;
		right = null;
		paired = false;
		misses = 0;
		travel = null;
	}
	function tap(option: Choice): void {
		if (done || feedback !== null || !current) return;
		if (option === current.answer) {
			wrong = null;
			right = option;
			feedback = 'correct';
			paired = false;
			const animate = !reducedMotion() && stageEl;
			if (animate && stageEl) {
				const hubEl = stageEl.querySelector<HTMLElement>('.gt-hub .gt-token');
				const destEl = stageEl.querySelector<HTMLElement>(
					`.gt-dest[data-choice="${option}"] .gt-token`
				);
				if (hubEl && destEl) {
					const sr = stageEl.getBoundingClientRect();
					const animalMode = current.mode === 'animal-to-home';
					const from = (animalMode ? hubEl : destEl).getBoundingClientRect();
					const to = (animalMode ? destEl : hubEl).getBoundingClientRect();
					const dx = to.left - from.left;
					const dy = to.top - from.top;
					const skip =
						iteration === 'C'
							? `; --sk1x:${dx * 0.3}px; --sk1y:${dy * 0.3 - 34}px; --sk2x:${dx * 0.52}px; --sk2y:${dy * 0.52}px; --sk3x:${dx * 0.78}px; --sk3y:${dy * 0.78 - 30}px; --sk4x:${dx * 0.93}px; --sk4y:${dy * 0.93}px; --sk5x:${dx}px; --sk5y:${dy}px;`
							: '';
					travel = {
						x: from.left - sr.left + from.width / 2,
						y: from.top - sr.top + from.height / 2,
						dx,
						dy,
						hx: dx / 2,
						hy: dy / 2 - 34,
						size: from.width,
						choice: animalMode ? current.animal : option,
						skip
					};
					later(active.travelMs, () => {
						paired = true;
						travel = null;
					});
				} else {
					paired = true;
				}
			} else {
				paired = true;
			}
			later(active.advanceMs, () => {
				pips = pips.map((complete, index) => (index === board ? true : complete));
				feedback = null;
				right = null;
				paired = false;
				travel = null;
				if (board + 1 >= DEMO_BOARDS.length) done = true;
				else board += 1;
			});
		} else {
			right = null;
			paired = false;
			wrong = option;
			feedback = 'wrong';
			misses += 1;
			later(WRONG_MS, () => {
				feedback = null;
				wrong = null;
			});
		}
	}

	const ITERATION_ORDER: PrototypeIterationKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeIterationKey): void {
		if (key !== iteration) {
			iteration = key;
			start();
		}
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}
	function cycleVariant(delta: number): void {
		const index = ITERATION_ORDER.indexOf(iteration);
		const next = ITERATION_ORDER[(index + delta + ITERATION_ORDER.length) % ITERATION_ORDER.length];
		goVariant(next);
	}
	function onSwitcherKey(event: KeyboardEvent): void {
		if (!SHOW_SWITCHER) return;
		const target = event.target as HTMLElement | null;
		if (
			target &&
			(target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
		) {
			return;
		}
		if (event.key === 'ArrowLeft') {
			event.preventDefault();
			cycleVariant(-1);
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			cycleVariant(1);
		}
	}

	onDestroy(() => {
		clearTimers();
	});

	const statePanel = $derived({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		ask: done || !current ? '—' : choiceLabel(promptChoice(board) as Choice),
		choice: right ? choiceLabel(right) : wrong ? choiceLabel(wrong) : '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	});
</script>

{#snippet stickerImg(choice: Choice, alt: string)}
	<img class="gt-sticker" src={stickerForChoice(choice)} {alt} draggable="false" />
{/snippet}

{#snippet burstAt(x: number, y: number)}
	<span class="bp-burst" style={`left:${x}%; top:${y}%;`} aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="bp-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — Animal homes redesign round 2 (Garden trails iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.homes_name()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 · not shipped</span>
		<h1>Animal homes — Garden trails iterations</h1>
		<p>
			Chosen mechanic: <strong>A — Garden trails</strong> (round 1). Learning goal:
			<strong>Match each animal to where it lives — nest, water, hive, and more.</strong>
			Three interaction + sticker/UI iterations over the same four demo boards (bird → nest, bunny → burrow,
			hive → bee, cushion → cat; both animal → home and home → animal prompts), now using realistic 3D
			film die-cut stickers: <strong>11 new masters</strong> — 7 homes (<code>
				home.nest|water|burrow|kennel|cave|hive|cushion
			</code>) and 4 animals (<code>homeanimal.bird|bunny|bear|bee</code>, seeds 19101–19111) — plus
			the shared
			<code>kind.cat|dog|fish</code> stickers reused from the kind batch.
			<strong>A Morning garden trails</strong>
			is a sunny morning garden with wooden signpost tokens and honey dashed trails;
			<strong>B Twilight lantern garden</strong>
			is a dusk garden where glowing lantern jars hang over firefly-light trails;
			<strong>C Pond map stepping stones</strong>
			is an illustrated garden-map board with map-pin tiles and a bouncy hop, hop, hop along the pebble
			path. Play all three (tabs, the bottom pill, ←/→ or <code>?variant=A|B|C</code>), then pick
			one. The generated stickers are shown in the tray below; batch <code>home</code> is pending
			approval in <code>art/stickers/home/sources.json</code>.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Animal homes Garden trails iterations">
		{#each PROTOTYPE_ITERATIONS as item (item.key)}
			<button
				class="proto-tab"
				class:active={iteration === item.key}
				type="button"
				role="tab"
				aria-selected={iteration === item.key}
				data-tab={item.key}
				onclick={() => goVariant(item.key)}
			>
				<span class="proto-tab-key">{item.key}</span>
				<span class="proto-tab-copy">
					<strong>{item.label}</strong><small>{item.tagline}</small>
				</span>
			</button>
		{/each}
	</div>

	<div class="proto-work" role="tabpanel" aria-label={active.label}>
		<div class="card proto-play-card">
			{#if done}
				<div class="proto-done">
					<Confetti />
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>{active.doneTitle}</h2>
					<p>{active.doneSubtitle}</p>
					<button class="btn" type="button" onclick={start}>Play again</button>
				</div>
			{:else if current}
				{@const animalMode = current.mode === 'animal-to-home'}
				{@const hubChoice = animalMode ? current.animal : current.home}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{promptFor(board)}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div
					class="gt-stage style-{iteration}"
					class:is-wrong={feedback === 'wrong'}
					class:is-good={feedback === 'correct'}
					data-feedback={feedback ?? ''}
					bind:this={stageEl}
				>
					{#if iteration === 'A'}
						<span class="a-sky" aria-hidden="true"></span>
						<span class="a-sun" aria-hidden="true"></span>
						<span class="a-cloud c1" aria-hidden="true"></span>
						<span class="a-cloud c2" aria-hidden="true"></span>
						<span class="a-hill h1" aria-hidden="true"></span>
						<span class="a-hill h2" aria-hidden="true"></span>
						<span class="a-fence" aria-hidden="true"></span>
						<span class="a-flower f1" aria-hidden="true"></span>
						<span class="a-flower f2" aria-hidden="true"></span>
						<span class="a-flower f3" aria-hidden="true"></span>
						<span class="a-flower f4" aria-hidden="true"></span>
						<span class="a-butterfly b1" aria-hidden="true"></span>
						<span class="a-butterfly b2" aria-hidden="true"></span>
					{:else if iteration === 'B'}
						<span class="b-sky" aria-hidden="true"></span>
						<span class="b-moon" aria-hidden="true"></span>
						{#each TWILIGHT_STARS as star, index (index)}
							<span
								class="b-star"
								style={`left:${star.x}; top:${star.y}; --tw:${star.d}ms; --ss:${star.s}rem;`}
								aria-hidden="true"
							></span>
						{/each}
						<span class="b-hill h1" aria-hidden="true"></span>
						<span class="b-hill h2" aria-hidden="true"></span>
						<span class="b-bush b1" aria-hidden="true"></span>
						<span class="b-bush b2" aria-hidden="true"></span>
						<span class="b-bush b3" aria-hidden="true"></span>
						<span class="b-cottage" aria-hidden="true">
							<span class="b-roof"></span>
							<span class="b-window w1"></span>
							<span class="b-window w2"></span>
						</span>
						<span class="b-firefly f1" aria-hidden="true"></span>
						<span class="b-firefly f2" aria-hidden="true"></span>
						<span class="b-firefly f3" aria-hidden="true"></span>
						<span class="b-firefly f4" aria-hidden="true"></span>
						<span class="b-firefly f5" aria-hidden="true"></span>
					{:else}
						<span class="c-paper" aria-hidden="true"></span>
						<span class="c-border" aria-hidden="true"></span>
						<span class="c-pond" aria-hidden="true">
							<span class="c-wave w1"></span>
							<span class="c-wave w2"></span>
							<span class="c-lily" aria-hidden="true"></span>
						</span>
						<span class="c-hedge h1" aria-hidden="true"></span>
						<span class="c-hedge h2" aria-hidden="true"></span>
						<span class="c-bed b1" aria-hidden="true"></span>
						<span class="c-bed b2" aria-hidden="true"></span>
						<span class="c-path" aria-hidden="true"></span>
						<span class="c-compass" aria-hidden="true"><span class="c-needle"></span></span>
					{/if}

					<svg class="gt-paths" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
						{#each spots as spot, index (index)}
							{@const option = current.options[index]}
							<path
								class="gt-path"
								class:wrong={feedback === 'wrong' && wrong === option}
								class:good={feedback === 'correct' && right === option}
								d={trailPath(spot.x, spot.y)}
								vector-effect="non-scaling-stroke"
							/>
						{/each}
					</svg>

					{#if iteration === 'C' && feedback === 'correct' && paired && rightSpot}
						<span
							class="c-ripple"
							style={`left:${rightSpot.x}%; top:${rightSpot.y}%;`}
							aria-hidden="true"
						></span>
					{/if}

					<div
						class="gt-hub"
						class:good={feedback === 'correct' && current.mode === 'home-to-animal'}
					>
						<span
							class="gt-token big"
							class:gone={feedback === 'correct' && current.mode === 'animal-to-home'}
						>
							{@render stickerImg(hubChoice, choiceLabel(hubChoice))}
							{#if iteration === 'C'}<span class="gt-pin" aria-hidden="true"></span>{/if}
							{#if paired && feedback === 'correct' && current.mode === 'home-to-animal'}
								<span class="gt-badge">{@render stickerImg(current.animal, '')}</span>
							{/if}
						</span>
					</div>

					{#each spots as spot, index (index)}
						{@const option = current.options[index]}
						{@const isRight = feedback === 'correct' && right === option}
						<button
							class="gt-dest"
							class:wrong={feedback === 'wrong' && wrong === option}
							class:good={isRight}
							data-choice={option}
							style={`left:${spot.x}%; top:${spot.y}%;`}
							type="button"
							aria-label={choiceLabel(option)}
							disabled={feedback !== null}
							onclick={() => tap(option)}
						>
							<span
								class="gt-token"
								class:hide={isRight && animalMode && !paired}
								class:left={isRight && !animalMode}
							>
								{@render stickerImg(option, choiceLabel(option))}
								{#if iteration === 'C'}<span class="gt-pin" aria-hidden="true"></span>{/if}
								{#if isRight && animalMode && paired}
									<span class="gt-badge">{@render stickerImg(current.animal, '')}</span>
								{/if}
							</span>
							<span class="gt-label">{choiceLabel(option)}</span>
							{#if isRight && paired}{@render burstAt(spot.x, spot.y)}{/if}
						</button>
					{/each}

					{#if travel}
						<span
							class="gt-travel"
							style={`left:${travel.x}px; top:${travel.y}px; width:${travel.size}px; height:${travel.size}px; --gt-dx:${travel.dx}px; --gt-dy:${travel.dy}px; --gt-hx:${travel.hx}px; --gt-hy:${travel.hy}px;${travel.skip}`}
							aria-hidden="true"
						>
							<span class="gt-token">{@render stickerImg(travel.choice, '')}</span>
						</span>
					{/if}
				</div>
				<p
					class="feedback"
					class:good={feedback === 'correct'}
					class:retry={feedback === 'wrong'}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
				</p>
				<div class="bp-pips pips-{iteration}" aria-hidden="true">
					{#each pips as full, index (index)}
						<span class="bp-pip" class:full></span>
					{/each}
				</div>
			{/if}
		</div>

		<aside class="proto-state" aria-live="polite">
			<h3>Prototype state</h3>
			<dl>
				<div>
					<dt>Iteration</dt>
					<dd data-state="mechanic">{active.label}</dd>
				</div>
				<div>
					<dt>Board</dt>
					<dd data-state="board">{statePanel.board}</dd>
				</div>
				<div>
					<dt>Ask</dt>
					<dd data-state="ask">{statePanel.ask}</dd>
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

	<section class="proto-tray" aria-label="Realistic stickers generated for this round">
		<h2>
			Stickers in this round
			<small>
				11 new masters (seeds 19101–19111) + 3 shared <code>kind.*</code> reused — pending approval
			</small>
		</h2>
		<div class="tray-grid">
			{#each STICKER_SHEET as item (item.artKey)}
				<figure class="tray-item" data-art-key={item.artKey}>
					<span class="tray-art">
						<img src={item.src} alt={item.name} draggable="false" />
					</span>
					<figcaption>
						<code>{item.artKey}</code>
						<small class:shared={item.source === 'shared'}>
							{item.source === 'new' ? 'new' : 'shared kind.*'}
						</small>
					</figcaption>
				</figure>
			{/each}
		</div>
	</section>
</div>

{#if SHOW_SWITCHER}
	<div class="proto-switcher" role="group" aria-label="Prototype variant switcher">
		<button
			class="proto-switcher-arrow"
			type="button"
			aria-label="Previous variant"
			onclick={() => cycleVariant(-1)}
		>
			←
		</button>
		<span class="proto-switcher-label">
			<strong>{iteration}</strong> · {active.label}
		</span>
		<button
			class="proto-switcher-arrow"
			type="button"
			aria-label="Next variant"
			onclick={() => cycleVariant(1)}
		>
			→
		</button>
	</div>
{/if}

<svelte:window onkeydown={onSwitcherKey} />

<style>
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
		padding-bottom: 3.6rem;
	}

	.proto-banner {
		margin: 1rem 0 0.85rem;
		padding: 1.1rem 1.35rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #f4f9ee);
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
		font-size: 1.65rem;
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

	.proto-tabs {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.65rem;
		margin: 0.9rem 0;
	}

	.proto-tab {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.62rem 0.7rem;
		border-radius: 1rem;
		border: 2px solid #ecd9bd;
		background: #fffdf7;
		text-align: left;
		cursor: pointer;
		color: var(--ink);
		transition:
			border-color 140ms ease,
			background 140ms ease,
			transform 140ms ease;
	}

	.proto-tab:hover {
		transform: translateY(-2px);
	}

	.proto-tab.active {
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow: 0 0.3rem 0.8rem rgba(245, 166, 35, 0.22);
	}

	.proto-tab-key {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-weight: 800;
	}

	.proto-tab-copy {
		display: flex;
		flex-direction: column;
		line-height: 1.2;
		min-width: 0;
	}

	.proto-tab-copy strong {
		font-size: 0.9rem;
	}

	.proto-tab-copy small {
		margin-top: 0.15rem;
		font-size: 0.72rem;
		color: var(--ink-soft);
	}

	.proto-work {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 16.5rem;
		gap: 1rem;
		align-items: start;
	}

	.proto-play-card {
		padding: 1.15rem 1.2rem 1.05rem;
		min-width: 0;
	}

	.proto-kicker {
		margin: 0;
		font-size: 0.74rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: #b07a3a;
		text-align: center;
	}

	.proto-title {
		margin: 0.25rem 0 0.25rem;
		text-align: center;
		font-size: 1.8rem;
	}

	.proto-sub {
		margin: 0 auto 0.8rem;
		max-width: 34rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.88rem;
		line-height: 1.4;
	}

	.feedback {
		min-height: 1.8rem;
		margin: 0.55rem 0 0.15rem;
		text-align: center;
		font-size: 1.35rem;
		color: transparent;
	}

	.feedback.good {
		color: #3f8f42;
	}

	.feedback.retry {
		color: #d9534f;
	}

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
		font-weight: 700;
		text-align: right;
		word-break: break-word;
	}

	.proto-reset {
		width: 100%;
		margin-top: 0.7rem;
	}

	.proto-done {
		position: relative;
		text-align: center;
		padding: 1.3rem 0.5rem 1rem;
	}

	.proto-done-mark {
		display: grid;
		place-items: center;
		width: 3.1rem;
		height: 3.1rem;
		margin: 0 auto 0.5rem;
		border-radius: 999px;
		background: #e5f6e3;
		color: #3f8f42;
		font-size: 1.6rem;
		font-weight: 800;
		border: 2px solid #8bd08d;
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.proto-done p {
		margin: 0 0 0.8rem;
		color: var(--ink-soft);
	}

	/* ── Sticker tray ─────────────────────────────────────────────────────── */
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

	.tray-grid {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 0.55rem;
	}

	.tray-item {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		min-width: 0;
	}

	.tray-art {
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1;
		padding: 0.35rem;
		border-radius: 0.85rem;
		background: repeating-conic-gradient(#f3ecdf 0% 25%, #fffdf7 0% 50%) 50% / 1rem 1rem;
		border: 1px solid #efdcc0;
		box-sizing: border-box;
	}

	.tray-art img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
		filter: drop-shadow(0 2px 2px rgba(50, 30, 15, 0.16));
	}

	.tray-item figcaption {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.05rem;
		line-height: 1.15;
		text-align: center;
	}

	.tray-item figcaption code {
		font-size: 0.66rem;
		background: transparent;
		padding: 0;
		color: #5a3b24;
		overflow-wrap: anywhere;
	}

	.tray-item figcaption small {
		font-size: 0.62rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #3f8f42;
	}

	.tray-item figcaption small.shared {
		color: #5a86b8;
	}

	/* ── shared sparks + pips ─────────────────────────────────────────────── */
	.bp-burst {
		position: absolute;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.bp-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: bp-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.bp-spark:nth-child(even) {
		background: #f08a4b;
		box-shadow: 0 0 0 2px #ffe1c7;
	}

	.bp-spark:nth-child(3n) {
		background: #67b96a;
		box-shadow: 0 0 0 2px #dff3dd;
	}

	@keyframes bp-spark {
		0% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(0.5);
		}
		70% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) rotate(var(--rot))
				scale(1.1);
		}
	}

	.bp-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		margin-top: 0.3rem;
	}

	.bp-pip {
		display: grid;
		place-items: center;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.pips-A .bp-pip {
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
	}

	.pips-A .bp-pip.full {
		background: #ffd66e;
		border-color: #e0ac3e;
		border-style: solid;
		transform: scale(1.05);
	}

	.pips-A .bp-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 900;
	}

	.pips-B .bp-pip {
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		border: 2px dashed #c9a26b;
		background: #fff8e6;
	}

	.pips-B .bp-pip.full {
		background: radial-gradient(circle at 40% 35%, #fff2b8, #ffbf4d);
		border: 2px solid #d99a2b;
		box-shadow: 0 0 0.7rem rgba(255, 190, 70, 0.8);
		transform: scale(1.05);
	}

	.pips-B .bp-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 900;
	}

	.pips-C .bp-pip {
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 0.45rem;
		border: 2px dashed #9bb48a;
		background: #f6fbf0;
	}

	.pips-C .bp-pip.full {
		background: #8fce86;
		border: 2px solid #4f8f4a;
		box-shadow: 0 0.16rem 0 rgba(50, 100, 55, 0.28);
		transform: rotate(-3deg) scale(1.05);
	}

	.pips-C .bp-pip.full::before {
		content: '✓';
		color: #255b2a;
		font-size: 0.9rem;
		font-weight: 900;
	}

	/* ═══════════════════════════════════════════════════════════════════════
	   Shared garden-trails stage structure
	   ═══════════════════════════════════════════════════════════════════════ */
	.gt-stage {
		position: relative;
		height: 31rem;
		border-radius: 1.35rem;
		overflow: hidden;
		box-sizing: border-box;
	}

	.gt-paths {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
		z-index: 1;
	}

	.gt-path {
		fill: none;
		stroke-linecap: round;
		transition: stroke 180ms ease;
	}

	.gt-hub {
		position: absolute;
		left: 50%;
		top: 22%;
		transform: translate(-50%, -50%);
		z-index: 3;
	}

	.gt-token {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.5rem;
		height: 4.5rem;
		padding: 0.45rem;
		box-sizing: border-box;
		transition:
			transform 160ms ease,
			opacity 160ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background 180ms ease;
	}

	.gt-token.big {
		width: 6.2rem;
		height: 6.2rem;
	}

	.gt-sticker {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
		filter: drop-shadow(0 2px 2px rgba(50, 30, 15, 0.18));
	}

	.gt-token.gone {
		opacity: 0;
		transform: scale(0.7);
	}

	.gt-token.hide {
		opacity: 0.25;
	}

	.gt-token.left {
		opacity: 0.32;
	}

	.gt-badge {
		position: absolute;
		right: -0.55rem;
		bottom: -0.55rem;
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		padding: 0.22rem;
		border-radius: 50%;
		border: 2.5px solid #fffdf7;
		background: #fff2d6;
		box-shadow: 0 0.2rem 0.4rem rgba(60, 40, 20, 0.25);
		animation: gt-badge-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
		z-index: 4;
		box-sizing: border-box;
	}

	.gt-badge .gt-sticker {
		width: 100%;
		height: 100%;
	}

	.gt-dest {
		position: absolute;
		transform: translate(-50%, -50%);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		z-index: 4;
	}

	.gt-dest:disabled {
		cursor: default;
	}

	.gt-dest:focus-visible .gt-token {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.gt-label {
		padding: 0.14rem 0.55rem;
		border-radius: 999px;
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
	}

	.gt-travel {
		position: absolute;
		z-index: 7;
		pointer-events: none;
	}

	.gt-travel .gt-token {
		width: 100%;
		height: 100%;
		box-shadow:
			0 0 0 0.22rem rgba(255, 253, 247, 0.55),
			0 0.65rem 1.1rem rgba(50, 35, 15, 0.3);
	}

	@keyframes gt-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.4rem) scale(1.06);
		}
	}

	@keyframes gt-badge-pop {
		0% {
			transform: scale(0.3);
			opacity: 0;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes gt-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-5px) rotate(-2deg);
		}
		40% {
			transform: translateX(5px) rotate(2deg);
		}
		60% {
			transform: translateX(-4px) rotate(-1.5deg);
		}
		80% {
			transform: translateX(3px) rotate(1deg);
		}
	}

	@keyframes gt-path-shake {
		0%,
		100% {
			stroke-width: 3;
		}
		50% {
			stroke-width: 6;
		}
	}

	/* ═══════════════════════════════════════════════════════════════════════
	   A — Morning garden trails
	   ═══════════════════════════════════════════════════════════════════════ */
	.style-A {
		background: linear-gradient(180deg, #bfe6fb 0%, #e6f6ff 44%, #d5efbb 44%, #a9d98f 100%);
		border: 1px solid #9fce8d;
	}

	.a-sky {
		position: absolute;
		inset: 0 0 55% 0;
		background: radial-gradient(circle at 20% 30%, rgba(255, 255, 255, 0.65), transparent 45%);
		pointer-events: none;
	}

	.a-sun {
		position: absolute;
		right: 1.1rem;
		top: 0.9rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff0b8, #ffd66e 60%, #f5b83a);
		box-shadow:
			0 0 0 0.55rem rgba(255, 214, 110, 0.32),
			0 0 1.6rem rgba(255, 206, 90, 0.45);
		pointer-events: none;
	}

	.a-cloud {
		position: absolute;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.9;
		pointer-events: none;
	}

	.a-cloud::before,
	.a-cloud::after {
		content: '';
		position: absolute;
		bottom: 0.25rem;
		border-radius: 50%;
		background: #ffffff;
	}

	.a-cloud::before {
		left: 18%;
		width: 1.5rem;
		height: 1.5rem;
	}

	.a-cloud::after {
		left: 46%;
		width: 1.9rem;
		height: 1.9rem;
	}

	.a-cloud.c1 {
		left: 7%;
		top: 1.2rem;
		width: 4.2rem;
	}

	.a-cloud.c2 {
		right: 24%;
		top: 2.5rem;
		width: 3rem;
		height: 0.95rem;
		opacity: 0.78;
	}

	.a-hill {
		position: absolute;
		border-radius: 50%;
		pointer-events: none;
	}

	.a-hill.h1 {
		left: -18%;
		bottom: 14%;
		width: 70%;
		height: 32%;
		background: radial-gradient(circle at 50% 30%, #c2e8aa, #b0dd96);
	}

	.a-hill.h2 {
		right: -20%;
		bottom: 8%;
		width: 78%;
		height: 34%;
		background: radial-gradient(circle at 50% 30%, #aadb90, #96cc7e);
	}

	.a-fence {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 55%;
		height: 0.62rem;
		background:
			linear-gradient(#fff9ec, #fff9ec) center / 100% 0.16rem no-repeat,
			repeating-linear-gradient(90deg, #fffdf7 0 0.4rem, transparent 0.4rem 0.82rem);
		opacity: 0.88;
		pointer-events: none;
	}

	.a-flower {
		position: absolute;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: #fff6a8;
		box-shadow: 0 0 0 0.18rem rgba(255, 255, 255, 0.65);
		pointer-events: none;
	}

	.a-flower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.2rem;
		height: 0.2rem;
		border-radius: 50%;
		background: #f5a623;
		transform: translate(-50%, -50%);
	}

	.a-flower.f1 {
		left: 8%;
		bottom: 8%;
		background: #f4a3c0;
	}

	.a-flower.f2 {
		left: 60%;
		bottom: 5%;
	}

	.a-flower.f3 {
		right: 7%;
		bottom: 35%;
		background: #fffdf7;
	}

	.a-flower.f4 {
		left: 27%;
		bottom: 22%;
		background: #f4a3c0;
	}

	.a-butterfly {
		position: absolute;
		width: 0.6rem;
		height: 0.42rem;
		pointer-events: none;
		animation: a-flutter 2.4s ease-in-out infinite alternate;
	}

	.a-butterfly::before,
	.a-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.3rem;
		height: 0.42rem;
		border-radius: 60% 60% 50% 50%;
		background: #f6a3c0;
	}

	.a-butterfly::before {
		left: 0;
		transform: rotate(-24deg);
	}

	.a-butterfly::after {
		right: 0;
		transform: rotate(24deg);
		background: #f8c04b;
	}

	.a-butterfly.b1 {
		left: 18%;
		top: 13%;
	}

	.a-butterfly.b2 {
		right: 27%;
		top: 21%;
		animation-delay: 600ms;
		transform: scale(0.85);
	}

	@keyframes a-flutter {
		0% {
			transform: translate(0, 0) rotate(-6deg);
		}
		100% {
			transform: translate(0.35rem, -0.3rem) rotate(8deg);
		}
	}

	.style-A .gt-path {
		stroke: #e3b979;
		stroke-width: 3;
		stroke-dasharray: 5 6;
	}

	.style-A .gt-path.wrong {
		stroke: #e4574f;
		stroke-dasharray: none;
		animation: gt-path-shake 420ms ease;
	}

	.style-A .gt-path.good {
		stroke: #4f9f4a;
		stroke-dasharray: none;
		stroke-width: 4;
	}

	.style-A .gt-token {
		display: grid;
		place-items: center;
		padding: 0.5rem;
		border-radius: 50%;
		border: 4px solid #c98f4e;
		background: radial-gradient(circle at 50% 38%, #fffdf7 0%, #fff5e1 75%, #f7e4c2 100%);
		box-shadow:
			inset 0 0 0 2px #fff3da,
			0 0.3rem 0 #a06a36,
			0 0.5rem 0.85rem rgba(70, 45, 20, 0.24);
	}

	.style-A .gt-token.big {
		padding: 0.65rem;
		border-color: #d99a3c;
		box-shadow:
			inset 0 0 0 2px #fff3da,
			0 0 0 0.42rem rgba(255, 214, 110, 0.38),
			0 0.35rem 0 #b0742e,
			0 0.6rem 1rem rgba(70, 45, 20, 0.26);
	}

	.style-A .gt-hub.good .gt-token {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.35),
			0 0.35rem 0 rgba(60, 120, 60, 0.3);
		animation: gt-hop 420ms ease;
	}

	.style-A .gt-dest.good .gt-token {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.38),
			0 0.3rem 0 rgba(60, 120, 60, 0.3);
		animation: gt-hop 420ms ease;
	}

	.style-A .gt-dest.wrong .gt-token {
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow:
			0 0 0 0.28rem rgba(228, 87, 79, 0.32),
			0 0.3rem 0 rgba(150, 50, 45, 0.25);
		animation: gt-shake 420ms ease;
	}

	.style-A .gt-label {
		background: #fffdf7;
		border: 1.5px solid #d9b889;
		color: #5a3b24;
		box-shadow: 0 0.15rem 0 rgba(90, 60, 25, 0.18);
	}

	.style-A .gt-dest.wrong .gt-label {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.style-A .gt-badge {
		background: #fff2d6;
		border-color: #fffdf7;
	}

	.style-A .gt-travel {
		transform: translate(-50%, -50%);
		animation: gt-fly 560ms cubic-bezier(0.3, 0.7, 0.3, 1) forwards;
	}

	.style-A .gt-travel .gt-token {
		background: radial-gradient(circle at 50% 38%, #fffdf7 0%, #fff5e1 75%, #f7e4c2 100%);
		box-shadow:
			0 0 0 0.24rem rgba(255, 253, 247, 0.85),
			0 0.65rem 1.1rem rgba(50, 35, 15, 0.28);
	}

	@keyframes gt-fly {
		0% {
			transform: translate(-50%, -50%) scale(1) rotate(0deg);
		}
		50% {
			transform: translate(calc(-50% + var(--gt-hx)), calc(-50% + var(--gt-hy) - 4px)) scale(1.14)
				rotate(6deg);
		}
		100% {
			transform: translate(calc(-50% + var(--gt-dx)), calc(-50% + var(--gt-dy))) scale(1)
				rotate(0deg);
		}
	}

	/* ═══════════════════════════════════════════════════════════════════════
	   B — Twilight lantern garden
	   ═══════════════════════════════════════════════════════════════════════ */
	.style-B {
		background: linear-gradient(
			180deg,
			#1f2f5e 0%,
			#3b4a86 34%,
			#8a6fa0 54%,
			#f1a978 68%,
			#3c6b4f 68%,
			#2a5039 100%
		);
		border: 1px solid #2c3a66;
	}

	.b-sky {
		position: absolute;
		inset: 0 0 32% 0;
		background: radial-gradient(circle at 50% 100%, rgba(255, 185, 120, 0.45), transparent 62%);
		pointer-events: none;
	}

	.b-moon {
		position: absolute;
		right: 1.3rem;
		top: 1.1rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background:
			radial-gradient(circle at 32% 38%, rgba(210, 180, 110, 0.5) 0 0.24rem, transparent 0.26rem),
			radial-gradient(circle at 62% 62%, rgba(210, 180, 110, 0.42) 0 0.18rem, transparent 0.2rem),
			radial-gradient(circle at 35% 35%, #fff8d8, #ffe9a1);
		box-shadow: 0 0 1.4rem rgba(255, 236, 170, 0.6);
		pointer-events: none;
	}

	.b-star {
		position: absolute;
		width: var(--ss, 0.14rem);
		height: var(--ss, 0.14rem);
		border-radius: 50%;
		background: #fff6d6;
		box-shadow: 0 0 0.35rem rgba(255, 240, 190, 0.85);
		opacity: 0.75;
		pointer-events: none;
		animation: b-twinkle 2.2s ease-in-out infinite alternate;
		animation-delay: var(--tw, 0ms);
	}

	@keyframes b-twinkle {
		0% {
			opacity: 0.35;
		}
		100% {
			opacity: 0.95;
		}
	}

	.b-hill {
		position: absolute;
		border-radius: 50%;
		pointer-events: none;
	}

	.b-hill.h1 {
		left: -16%;
		bottom: 26%;
		width: 62%;
		height: 16%;
		background: #305a45;
	}

	.b-hill.h2 {
		right: -18%;
		bottom: 27%;
		width: 70%;
		height: 18%;
		background: #254a38;
	}

	.b-bush {
		position: absolute;
		border-radius: 999px 999px 0 0;
		pointer-events: none;
	}

	.b-bush.b1 {
		left: 5%;
		bottom: 31%;
		width: 4.8rem;
		height: 1.55rem;
		background: #1d3b2e;
	}

	.b-bush.b2 {
		left: 12%;
		bottom: 31%;
		width: 2.9rem;
		height: 1.25rem;
		background: #244739;
	}

	.b-bush.b3 {
		right: 6%;
		bottom: 31%;
		width: 4.2rem;
		height: 1.45rem;
		background: #1d3b2e;
	}

	.b-cottage {
		position: absolute;
		right: 24%;
		bottom: 31%;
		width: 3.9rem;
		height: 2.4rem;
		background: linear-gradient(180deg, #33564a, #27463b);
		border-radius: 0.25rem 0.25rem 0 0;
		pointer-events: none;
	}

	.b-roof {
		position: absolute;
		left: -0.45rem;
		right: -0.45rem;
		bottom: 100%;
		height: 1.35rem;
		background: #3d2f45;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
	}

	.b-window {
		position: absolute;
		top: 0.75rem;
		width: 0.6rem;
		height: 0.7rem;
		border-radius: 0.12rem;
		background: #ffd66e;
		box-shadow: 0 0 0.55rem rgba(255, 214, 110, 0.85);
	}

	.b-window.w1 {
		left: 0.7rem;
	}

	.b-window.w2 {
		right: 0.7rem;
	}

	.b-firefly {
		position: absolute;
		width: 0.28rem;
		height: 0.28rem;
		border-radius: 50%;
		background: #ffe58a;
		box-shadow:
			0 0 0.3rem 0.12rem rgba(255, 220, 120, 0.8),
			0 0 0.9rem 0.2rem rgba(255, 205, 95, 0.45);
		pointer-events: none;
		animation: b-drift 3.4s ease-in-out infinite alternate;
	}

	.b-firefly.f1 {
		left: 21%;
		top: 35%;
	}

	.b-firefly.f2 {
		right: 20%;
		top: 31%;
		animation-delay: 900ms;
	}

	.b-firefly.f3 {
		left: 63%;
		top: 51%;
		animation-delay: 400ms;
	}

	.b-firefly.f4 {
		left: 36%;
		top: 59%;
		animation-delay: 1400ms;
	}

	.b-firefly.f5 {
		left: 8%;
		top: 60%;
		animation-delay: 700ms;
	}

	@keyframes b-drift {
		0% {
			transform: translate(0, 0);
			opacity: 0.55;
		}
		100% {
			transform: translate(0.4rem, -0.5rem);
			opacity: 1;
		}
	}

	.style-B .gt-path {
		stroke: rgba(255, 236, 180, 0.72);
		stroke-width: 2.6;
		stroke-dasharray: 1.5 6;
		filter: drop-shadow(0 0 2.5px rgba(255, 214, 130, 0.9));
	}

	.style-B .gt-path.wrong {
		stroke: #ff8a7a;
		stroke-dasharray: none;
		filter: drop-shadow(0 0 4px rgba(255, 120, 100, 0.9));
		animation: gt-path-shake 420ms ease;
	}

	.style-B .gt-path.good {
		stroke: #9fe8a0;
		stroke-dasharray: none;
		stroke-width: 3.5;
		filter: drop-shadow(0 0 5px rgba(150, 240, 150, 0.95));
	}

	.style-B .gt-token {
		display: grid;
		place-items: center;
		padding: 0.5rem;
		border-radius: 1.05rem;
		border: 4px solid #6b4a2f;
		background: radial-gradient(circle at 50% 35%, #fff9dd 0%, #ffe29a 55%, #f4b65e 100%);
		box-shadow:
			inset 0 0 0 2px #ffefc2,
			inset 0 -0.35rem 0.55rem rgba(150, 90, 25, 0.25),
			0 0 1.25rem rgba(255, 200, 105, 0.65),
			0 0.32rem 0 rgba(24, 16, 40, 0.42);
	}

	.style-B .gt-token::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.62rem;
		transform: translateX(-50%);
		width: 1.55rem;
		height: 0.42rem;
		border-radius: 999px;
		background: linear-gradient(#f6cd7a, #b97b32);
		box-shadow: 0 2px 2px rgba(20, 10, 20, 0.35);
		z-index: 2;
	}

	.style-B .gt-token::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -1.08rem;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		border: 2.5px solid #d9a259;
		transform: translateX(-50%);
		z-index: 1;
	}

	.style-B .gt-token.big {
		padding: 0.65rem;
		border-radius: 1.35rem;
		box-shadow:
			inset 0 0 0 2px #ffefc2,
			inset 0 -0.4rem 0.6rem rgba(150, 90, 25, 0.25),
			0 0 0 0.4rem rgba(255, 214, 130, 0.18),
			0 0 2rem rgba(255, 200, 105, 0.82),
			0 0.4rem 0 rgba(24, 16, 40, 0.45);
	}

	.style-B .gt-token.big::before {
		width: 1.9rem;
		height: 0.48rem;
		top: -0.7rem;
	}

	.style-B .gt-token.big::after {
		top: -1.2rem;
		width: 0.66rem;
		height: 0.66rem;
	}

	.style-B .gt-hub.good .gt-token {
		border-color: #7bd07e;
		box-shadow:
			0 0 0 0.32rem rgba(123, 208, 126, 0.42),
			0 0 1.7rem rgba(140, 235, 150, 0.9),
			0 0.4rem 0 rgba(20, 40, 25, 0.45);
		animation: gt-hop 420ms ease;
	}

	.style-B .gt-dest.good .gt-token {
		border-color: #7bd07e;
		box-shadow:
			0 0 0 0.3rem rgba(123, 208, 126, 0.4),
			0 0 1.5rem rgba(140, 235, 150, 0.85),
			0 0.32rem 0 rgba(20, 40, 25, 0.45);
		animation: gt-hop 420ms ease;
	}

	.style-B .gt-dest.wrong .gt-token {
		border-color: #ff8172;
		background: radial-gradient(circle at 50% 35%, #ffe9dd 0%, #ffc9b3 55%, #f09a80 100%);
		box-shadow:
			0 0 0 0.28rem rgba(255, 120, 100, 0.4),
			0 0 1.2rem rgba(255, 120, 100, 0.75),
			0 0.32rem 0 rgba(70, 20, 20, 0.4);
		animation: gt-shake 420ms ease;
	}

	.style-B .gt-label {
		background: #fff3d9;
		border: 1.5px solid #c98f4e;
		border-radius: 0.55rem;
		color: #4a342e;
		font-size: 0.8rem;
		box-shadow: 0 0.15rem 0 rgba(20, 15, 35, 0.35);
	}

	.style-B .gt-dest.wrong .gt-label {
		background: #ffe1da;
		border-color: #ff8a7a;
		color: #a83226;
	}

	.style-B .gt-badge {
		border-color: #fff3d9;
		background: #fff2cf;
		box-shadow:
			0 0.2rem 0.45rem rgba(20, 15, 35, 0.45),
			0 0 0.7rem rgba(255, 205, 110, 0.55);
	}

	.style-B .gt-travel {
		transform: translate(-50%, -50%);
		animation: gt-glide 560ms cubic-bezier(0.3, 0.7, 0.3, 1) forwards;
	}

	.style-B .gt-travel .gt-token {
		background: radial-gradient(circle at 50% 35%, #fff9dd 0%, #ffe29a 55%, #f4b65e 100%);
	}

	@keyframes gt-glide {
		0% {
			transform: translate(-50%, -50%) scale(1) rotate(0deg);
		}
		50% {
			transform: translate(calc(-50% + var(--gt-hx)), calc(-50% + var(--gt-hy) - 10px)) scale(1.1)
				rotate(4deg);
		}
		100% {
			transform: translate(calc(-50% + var(--gt-dx)), calc(-50% + var(--gt-dy))) scale(1)
				rotate(0deg);
		}
	}

	/* ═══════════════════════════════════════════════════════════════════════
	   C — Pond map stepping stones
	   ═══════════════════════════════════════════════════════════════════════ */
	.style-C {
		background:
			radial-gradient(circle at 18% 16%, #fffaf0 0%, transparent 45%),
			radial-gradient(circle at 86% 78%, #e9f3d8 0%, transparent 50%),
			linear-gradient(150deg, #f6efd9 0%, #eef4dc 55%, #e3efd0 100%);
		border: 1px solid #c9b98c;
	}

	.c-paper {
		position: absolute;
		inset: 0;
		background: repeating-radial-gradient(
			circle at 78% 18%,
			transparent 0 1.5rem,
			rgba(165, 145, 95, 0.13) 1.5rem 1.58rem
		);
		pointer-events: none;
	}

	.c-border {
		position: absolute;
		inset: 0.55rem;
		border: 2px dashed rgba(150, 120, 70, 0.38);
		border-radius: 1rem;
		pointer-events: none;
		z-index: 0;
	}

	.c-pond {
		position: absolute;
		right: 2%;
		bottom: 4%;
		width: 25%;
		height: 23%;
		border-radius: 46% 54% 52% 48% / 55% 45% 55% 45%;
		background: radial-gradient(circle at 35% 30%, #d7f2ff 0%, #8fd0ee 45%, #5ba8d6 100%);
		border: 2px solid #4a8fc0;
		box-shadow:
			inset 0 0.25rem 0.5rem rgba(255, 255, 255, 0.45),
			inset 0 -0.35rem 0.6rem rgba(30, 80, 130, 0.25);
		pointer-events: none;
		z-index: 0;
	}

	.c-wave {
		position: absolute;
		height: 0.32rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.65);
	}

	.c-wave.w1 {
		left: 22%;
		top: 36%;
		width: 38%;
	}

	.c-wave.w2 {
		left: 40%;
		top: 58%;
		width: 30%;
		opacity: 0.75;
	}

	.c-lily {
		position: absolute;
		left: 24%;
		top: 62%;
		width: 1.15rem;
		height: 0.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #9fd487, #5da85f);
		box-shadow: 0 0 0 0.16rem rgba(255, 255, 255, 0.35);
	}

	.c-lily::after {
		content: '';
		position: absolute;
		right: 18%;
		top: -0.12rem;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow: 0 0 0 0.1rem #f4a3c0;
	}

	.c-hedge {
		position: absolute;
		border-radius: 999px;
		background:
			radial-gradient(circle at 0.55rem 50%, #7fc077 0 0.4rem, transparent 0.42rem) 0 0 / 1.1rem
				100% repeat-x,
			linear-gradient(#86c67e, #6cae66);
		opacity: 0.9;
		pointer-events: none;
		z-index: 0;
	}

	.c-hedge.h1 {
		left: 2.5%;
		bottom: 4%;
		width: 20%;
		height: 1.05rem;
	}

	.c-hedge.h2 {
		left: 3%;
		bottom: 12%;
		width: 12%;
		height: 0.78rem;
		opacity: 0.8;
	}

	.c-bed {
		position: absolute;
		border-radius: 0.7rem;
		border: 1.5px solid #b99360;
		background:
			radial-gradient(circle at 0.3rem 50%, #7db56f 0 0.16rem, transparent 0.19rem) 0 0 / 0.95rem
				0.56rem repeat,
			linear-gradient(135deg, #e0c08e, #cfa873);
		box-shadow: 0 0.2rem 0.35rem rgba(110, 80, 40, 0.16);
		pointer-events: none;
		z-index: 0;
	}

	.c-bed.b1 {
		left: 5%;
		top: 4%;
		width: 24%;
		height: 2.3rem;
		transform: rotate(-4deg);
	}

	.c-bed.b2 {
		right: 3%;
		top: 4.1rem;
		width: 20%;
		height: 1.9rem;
		transform: rotate(3deg);
	}

	.c-path {
		position: absolute;
		left: 16%;
		bottom: 7%;
		width: 44%;
		height: 2rem;
		border-radius: 999px;
		background: #f3e4c2;
		border: 1.5px dashed #c9ab77;
		transform: rotate(-8deg);
		opacity: 0.85;
		pointer-events: none;
		z-index: 0;
	}

	.c-compass {
		position: absolute;
		right: 1rem;
		top: 0.95rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		border: 2px solid #b99a63;
		background: radial-gradient(circle, #fffdf7 40%, #f4e6c8 100%);
		box-shadow: 0 0.2rem 0 rgba(120, 90, 45, 0.22);
		pointer-events: none;
		z-index: 0;
	}

	.c-compass::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 4%;
		width: 0.18rem;
		height: 0.3rem;
		border-radius: 999px;
		background: #b99a63;
		transform: translateX(-50%);
	}

	.c-needle {
		position: absolute;
		inset: 0.42rem;
		background: linear-gradient(180deg, #e4574f 0 50%, #5a86b8 50% 100%);
		clip-path: polygon(50% 0, 64% 50%, 50% 100%, 36% 50%);
		transform: rotate(28deg);
	}

	.style-C .gt-path {
		stroke: #cbb083;
		stroke-width: 3.4;
		stroke-dasharray: 2 7;
	}

	.style-C .gt-path.wrong {
		stroke: #e4574f;
		stroke-dasharray: none;
		animation: gt-path-shake 420ms ease;
	}

	.style-C .gt-path.good {
		stroke: #4f9f4a;
		stroke-dasharray: none;
		stroke-width: 4;
	}

	.style-C .gt-token {
		display: grid;
		place-items: center;
		padding: 0.5rem;
		border-radius: 0.95rem;
		border: 2.5px solid #c9a26b;
		background: linear-gradient(180deg, #fffdf7, #fbf0d9);
		box-shadow:
			0 0.28rem 0 #b08a58,
			0 0.45rem 0.75rem rgba(90, 65, 30, 0.18);
	}

	.style-C .gt-token.big {
		padding: 0.62rem;
		border-radius: 1.1rem;
		border-color: #b98f55;
		box-shadow:
			0 0 0 0.3rem rgba(245, 166, 35, 0.18),
			0 0.32rem 0 #a67c46,
			0 0.55rem 0.9rem rgba(90, 65, 30, 0.22);
	}

	.style-C .gt-pin {
		position: absolute;
		left: 50%;
		top: -0.42rem;
		transform: translateX(-50%);
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffe9a1, #f5a623 60%, #d18a12);
		border: 2px solid #fffdf7;
		box-shadow: 0 0.15rem 0.25rem rgba(90, 55, 15, 0.35);
		z-index: 3;
		box-sizing: border-box;
	}

	.style-C .gt-token.big .gt-pin {
		width: 1rem;
		height: 1rem;
		top: -0.5rem;
	}

	.style-C .gt-hub.good .gt-token {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.36),
			0 0.32rem 0 rgba(60, 120, 60, 0.32);
		animation: gt-hop 420ms ease;
	}

	.style-C .gt-dest.good .gt-token {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.36),
			0 0.28rem 0 rgba(60, 120, 60, 0.32);
		animation: gt-hop 420ms ease;
	}

	.style-C .gt-dest.wrong .gt-token {
		border-color: #e4574f;
		background: linear-gradient(#ffe9e7, #ffd9d4);
		box-shadow:
			0 0 0 0.28rem rgba(228, 87, 79, 0.3),
			0 0.28rem 0 rgba(150, 50, 45, 0.26);
		animation: gt-shake 420ms ease;
	}

	.style-C .gt-label {
		background: #fffaf0;
		border: 1.5px solid #c9a26b;
		border-radius: 0.5rem;
		color: #55402a;
		font-size: 0.8rem;
		box-shadow: 0 0.15rem 0 rgba(90, 65, 25, 0.2);
	}

	.style-C .gt-dest.wrong .gt-label {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.style-C .gt-badge {
		background: #fff6dd;
		border-color: #fffdf7;
	}

	.c-ripple {
		position: absolute;
		width: 4.2rem;
		height: 4.2rem;
		border-radius: 50%;
		border: 3px solid rgba(79, 159, 74, 0.75);
		box-shadow: 0 0 0 0.4rem rgba(103, 185, 106, 0.18);
		transform: translate(-50%, -50%);
		pointer-events: none;
		z-index: 6;
		animation: c-ripple 620ms ease-out forwards;
	}

	@keyframes c-ripple {
		0% {
			opacity: 0.9;
			transform: translate(-50%, -50%) scale(0.55);
		}
		100% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(1.9);
		}
	}

	.style-C .gt-travel {
		transform: translate(-50%, -50%);
		animation: gt-skip 640ms ease-in-out forwards;
	}

	.style-C .gt-travel .gt-token {
		background: linear-gradient(180deg, #fffdf7, #fbf0d9);
	}

	@keyframes gt-skip {
		0% {
			transform: translate(-50%, -50%) scale(1);
		}
		28% {
			transform: translate(calc(-50% + var(--sk1x)), calc(-50% + var(--sk1y))) scale(1.07)
				rotate(-4deg);
		}
		45% {
			transform: translate(calc(-50% + var(--sk2x)), calc(-50% + var(--sk2y))) scale(1);
		}
		70% {
			transform: translate(calc(-50% + var(--sk3x)), calc(-50% + var(--sk3y))) scale(1.07)
				rotate(4deg);
		}
		86% {
			transform: translate(calc(-50% + var(--sk4x)), calc(-50% + var(--sk4y))) scale(1);
		}
		100% {
			transform: translate(calc(-50% + var(--sk5x)), calc(-50% + var(--sk5y))) scale(1);
		}
	}

	/* floating prototype switcher (dev only) ------------------------------ */
	.proto-switcher {
		position: fixed;
		left: 50%;
		bottom: calc(0.9rem + env(safe-area-inset-bottom));
		transform: translateX(-50%);
		z-index: 100;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.35rem 0.45rem;
		border-radius: 999px;
		background: #2c2420;
		color: #fff7ec;
		box-shadow:
			0 0.6rem 1.4rem rgba(40, 25, 10, 0.35),
			0 0 0 2px rgba(255, 247, 236, 0.16);
		font-size: 0.85rem;
		font-weight: 700;
		white-space: nowrap;
	}

	.proto-switcher-arrow {
		display: grid;
		place-items: center;
		width: 2.15rem;
		height: 2.15rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.16);
		color: #fff7ec;
		font: inherit;
		font-size: 1.1rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		transition: background 140ms ease;
	}

	.proto-switcher-arrow:hover,
	.proto-switcher-arrow:focus-visible {
		background: #f5a623;
		color: #2c2420;
		outline: none;
	}

	.proto-switcher-label {
		min-width: 11.4rem;
		text-align: center;
		line-height: 1.2;
	}

	/* responsive ---------------------------------------------------------- */
	@media (max-width: 920px) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}
		.proto-state {
			position: static;
		}
	}

	@media (max-width: 720px) {
		.tray-grid {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}

	@media (max-width: 640px) {
		.proto-tabs {
			grid-template-columns: minmax(0, 1fr);
		}
		.proto-banner {
			padding: 0.95rem 1rem;
		}
		.proto-banner h1 {
			font-size: 1.4rem;
		}
		.proto-play-card {
			padding: 0.95rem 0.8rem 0.85rem;
		}
		.proto-title {
			font-size: 1.55rem;
		}
		.proto-switcher {
			font-size: 0.74rem;
			gap: 0.35rem;
			padding: 0.28rem 0.35rem;
		}
		.proto-switcher-label {
			min-width: 10.1rem;
		}
		.proto-switcher-arrow {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1rem;
		}
		.gt-stage {
			height: 27rem;
		}
		.gt-token {
			width: 3.7rem;
			height: 3.7rem;
			padding: 0.38rem;
		}
		.gt-token.big {
			width: 5rem;
			height: 5rem;
			padding: 0.5rem;
		}
		.gt-badge {
			width: 2rem;
			height: 2rem;
			right: -0.45rem;
			bottom: -0.45rem;
		}
		.gt-label {
			font-size: 0.7rem;
			padding: 0.1rem 0.42rem;
		}
		.style-A .gt-token {
			padding: 0.42rem;
			border-width: 3.5px;
		}
		.style-A .gt-token.big {
			padding: 0.52rem;
		}
		.style-B .gt-token {
			padding: 0.42rem;
			border-width: 3.5px;
		}
		.style-B .gt-token.big {
			padding: 0.52rem;
		}
		.style-B .gt-token.big::before {
			width: 1.5rem;
			height: 0.4rem;
			top: -0.6rem;
		}
		.style-B .gt-token.big::after {
			top: -1.02rem;
			width: 0.56rem;
			height: 0.56rem;
		}
		.style-C .gt-token {
			padding: 0.4rem;
			border-width: 2px;
		}
		.style-C .gt-pin {
			width: 0.7rem;
			height: 0.7rem;
			top: -0.34rem;
		}
		.style-C .gt-token.big .gt-pin {
			width: 0.82rem;
			height: 0.82rem;
			top: -0.4rem;
		}
		.a-sun {
			width: 2.4rem;
			height: 2.4rem;
			right: 0.8rem;
			top: 0.7rem;
		}
		.b-moon {
			width: 2.1rem;
			height: 2.1rem;
			right: 0.9rem;
			top: 0.8rem;
		}
		.b-cottage {
			right: 22%;
			width: 3rem;
			height: 1.9rem;
		}
		.b-roof {
			height: 1.05rem;
		}
		.b-window {
			top: 0.6rem;
			width: 0.48rem;
			height: 0.55rem;
		}
		.b-window.w1 {
			left: 0.5rem;
		}
		.b-window.w2 {
			right: 0.5rem;
		}
		.c-compass {
			width: 2.05rem;
			height: 2.05rem;
			right: 0.7rem;
			top: 0.7rem;
		}
		.c-bed.b1 {
			left: 4%;
			top: 3.5%;
			width: 25%;
			height: 1.75rem;
		}
		.c-bed.b2 {
			right: 3%;
			top: 3.3rem;
			width: 21%;
			height: 1.5rem;
		}
		.c-hedge.h1 {
			width: 22%;
			height: 0.85rem;
		}
		.c-hedge.h2 {
			width: 13%;
			height: 0.62rem;
			bottom: 12%;
		}
		.c-ripple {
			width: 3.4rem;
			height: 3.4rem;
		}
		.proto-tray {
			padding: 0.85rem 0.7rem 0.9rem;
		}
		.tray-grid {
			gap: 0.4rem;
		}
		.tray-item figcaption code {
			font-size: 0.6rem;
		}
		.tray-item figcaption small {
			font-size: 0.56rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.bp-pip,
		.gt-token,
		.gt-path,
		.proto-switcher-arrow {
			transition: none;
		}
		.bp-spark,
		.gt-stage .gt-travel,
		.gt-stage .gt-path.wrong,
		.gt-stage .gt-path.good,
		.gt-stage .gt-dest.wrong .gt-token,
		.gt-stage .gt-dest.good .gt-token,
		.gt-stage .gt-hub.good .gt-token,
		.gt-badge,
		.c-ripple,
		.a-butterfly,
		.b-star,
		.b-firefly {
			animation: none;
		}
		.bp-burst,
		.c-ripple {
			display: none;
		}
		.b-star {
			opacity: 0.8;
		}
		.b-firefly {
			opacity: 0.9;
		}
	}
</style>
