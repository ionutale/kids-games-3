<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Map places redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared art components
	 * (PlaceArt, BunnyFace face-happy, Confetti, FruitArt apple/watermelon):
	 *   A Town map pins (tm-) — folded town map, place photo cards pinned on it.
	 *   B Neighborhood street (ns-) — sunny street, place signboards along it.
	 *   C Bunny's compass wheel (cw-) — round compass plaza, place tokens around Bunny.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_PLACES,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		boardLabel,
		isPrototypeKey,
		mechanicConfig,
		type PlaceDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/map-places-prototype.js';
	import { PLACE_ROUNDS, type PlaceId } from '#lib/map-places.js';
	import { playSfx } from '#lib/sound.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import PlaceArt from '#lib/components/PlaceArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const CARDINALS = ['N', 'E', 'S', 'W'] as const;

	// ── Variant selection (URL read is client-only so prerender stays safe) ──
	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/map-places', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<PlaceId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');

	function labelFor(place: PlaceId): string {
		if (place === 'home') return m.map_home();
		if (place === 'school') return m.map_school();
		if (place === 'park') return m.map_park();
		if (place === 'store') return m.map_store();
		if (place === 'library') return m.map_library();
		return m.map_beach();
	}

	const promptText = $derived(m.map_prompt({ place: labelFor(current.answer) }));
	const hintText = $derived(m.map_hint());
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
	);

	function wheelPos(index: number, count: number): { x: number; y: number } {
		const angle = ((-90 + (360 / count) * index) * Math.PI) / 180;
		return { x: 50 + Math.cos(angle) * 34, y: 50 + Math.sin(angle) * 34 };
	}

	let alive = true;
	const timers = new Set<ReturnType<typeof setTimeout>>();

	function later(ms: number, fn: () => void): void {
		const timer = setTimeout(() => {
			timers.delete(timer);
			if (alive) fn();
		}, ms);
		timers.add(timer);
	}

	function clearTimers(): void {
		for (const timer of timers) clearTimeout(timer);
		timers.clear();
	}

	function isReduced(): boolean {
		return (
			typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}

	function start(): void {
		clearTimers();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(place: PlaceId): void {
		if (!alive || done || feedback !== null) return;
		if (place === current.answer) {
			picked = place;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			picked = place;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
			});
		}
	}

	// ── URL sync (read on mount only so SSR/prerender never mismatches) ──────
	let ready = $state(false);

	onMount(() => {
		ready = true;
		try {
			const variant = page.url.searchParams.get('variant');
			if (isPrototypeKey(variant) && variant !== iteration) {
				iteration = variant;
				start();
			}
		} catch {
			// Keep default variant A when the URL cannot be read.
		}
	});

	// ── Switcher ────────────────────────────────────────────────────────────
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			// URL sync is best effort.
		}
	}

	function cycleVariant(delta: number): void {
		const index = PROTOTYPE_KEYS.indexOf(iteration);
		const next = PROTOTYPE_KEYS[(index + delta + PROTOTYPE_KEYS.length) % PROTOTYPE_KEYS.length];
		goVariant(next);
	}

	function onSwitcherKey(event: KeyboardEvent): void {
		if (!SHOW_SWITCHER) return;
		if (event.metaKey || event.ctrlKey || event.altKey) return;
		const target = event.target as HTMLElement | null;
		if (
			target &&
			(target.tagName === 'INPUT' ||
				target.tagName === 'TEXTAREA' ||
				target.tagName === 'SELECT' ||
				target.isContentEditable)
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
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: PlaceDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.options.length} options / answer ${b.answer} in [${b.options.join(', ')}]`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done
			? '—'
			: `${labelFor(current.answer)} · ${current.options.length} options · L${current.level}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked
				? `Picked ${labelFor(picked)} ✓`
				: wrongActive && picked
					? `Picked ${labelFor(picked)} · not ${labelFor(current.answer)}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="place-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="place-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet optionButtons(prefix: string, wheeled: boolean)}
	{#each current.options as option, i (option)}
		{@const pos = wheeled ? wheelPos(i, current.options.length) : null}
		{@const chosen = correct && picked === option}
		<button
			type="button"
			class="place-opt {prefix}-opt"
			class:good={chosen}
			class:wrong={wrongActive && picked === option}
			style={pos ? `--x:${pos.x.toFixed(2)}%; --y:${pos.y.toFixed(2)}%;` : undefined}
			data-index={i}
			data-place={option}
			data-answer={option === current.answer ? 'true' : 'false'}
			data-ask={current.answer}
			disabled={feedback !== null}
			aria-label={labelFor(option)}
			onclick={() => answer(option)}
		>
			<span class="place-art" aria-hidden="true">
				<PlaceArt place={option} {i} />
			</span>
			<span class="place-label">{labelFor(option)}</span>
			{#if chosen}
				{@render sparks(`${prefix}-burst`)}
			{/if}
		</button>
	{/each}
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done place-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="place-win-art" aria-hidden="true">
			<span class="place-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="place-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p>{m.cheer()}</p>
		<div class="place-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Map places redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-ready={ready ? 'true' : 'false'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Map places — mechanics</h1>
		<p>
			Learning goal: <strong>{m.map_desc()}</strong> Existing shape: a small grid of place pictures
			with a localized prompt <code>map_prompt</code> (<strong class="proto-prompt">
				“{promptText}”
			</strong>) and hint <code>map_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>). <code>PLACE_LEVELS</code> sets the allowed
			places and <code>optionCount</code>; <code>pickRounds</code> deals
			<code>PLACE_ROUNDS</code> ({PLACE_ROUNDS}) rounds. This round prototypes three genuinely
			different mechanics over the same four demo boards mirroring the level ladder (levels 1, 4, 7,
			10) and validated against <code>PLACE_LEVELS</code>/<code>pickRounds</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Town map pins</strong>
			— a folded paper town map with a river, winding roads, park patches, trees and a compass rose, with
			the shared Bunny as map guide; the places sit as pinned photo cards on the map. Tap the matching
			card: a honey ring closes round it, the card hops, its name tag turns honey, 6 sparks fly and Bunny
			hops.
			<strong>B Neighborhood street</strong>
			— a sunny street with sky, sun, clouds, hills, houses, trees, lamp posts, a sidewalk and road, with
			Bunny as neighbor; the places hang as wooden signboards along the street. Tap the matching sign:
			honey ring, name tag, 6 sparks and Bunny hop.
			<strong>C Bunny's compass wheel</strong>
			— a round compass plaza with a sun, cloud, two rings, cardinal letters N/E/S/W and Bunny at the
			hub in the middle; the places sit as tokens around the wheel. Tap the matching token: honey ring,
			name tag, 6 sparks and Bunny hop. Every right answer gives localized <code>correctTap</code>
			“{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks, a 1040 ms honey-pip hold (the hold
			pip waits empty, then fills, and the board advances when the hold ends); every wrong answer
			gives localized <code>tryAgain</code> “{m.tryAgain()}” (<code>.feedback.retry</code>) with a
			coral wobble and a 900 ms lock on the options (no fail state, misses counted). The 4th-board
			win card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon in a dashed frame,
			<code>levelComplete</code>/<code>cheer</code>/<code>replay</code> in the page locale, 3 stars
			and Play again. Shared art only: <code>PlaceArt</code>
			(the 6 existing place drawings), <code>BunnyFace</code> (<code>face.happy</code>),
			<code>FruitArt</code> (apple + watermelon) and <code>Confetti</code> — existing shared components
			and art keys, no new art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Map places mechanics">
		{#each PROTOTYPE_MECHANICS as item (item.key)}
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
			{#if !done}
				<p class="proto-kicker">
					Board {board + 1} of {TOTAL_DEMO_BOARDS} · {boardLabel(current.level, current)}
				</p>
				<h2 class="proto-title">{m.map_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips place-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip place-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="place-prompt">{promptText}</p>
				<p class="place-hint">{hintText}</p>
				<p class="place-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Town map pins ────────────────────────────────────── -->
				<div
					class="proto-stage tm-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-answer={current.answer}
					data-options={current.options.length}
					data-picked={done ? '' : (picked ?? '')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="tm-map" aria-hidden="true">
							<span class="tm-river"></span>
							<span class="tm-road tm-road-1"></span>
							<span class="tm-road tm-road-2"></span>
							<span class="tm-green tm-green-1"></span>
							<span class="tm-green tm-green-2"></span>
							<span class="tm-tree tm-tree-1"></span>
							<span class="tm-tree tm-tree-2"></span>
							<span class="tm-tree tm-tree-3"></span>
							<span class="tm-tree tm-tree-4"></span>
							<span class="tm-compass"></span>
							<span class="tm-fold"></span>
						</div>
						<div class="tm-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="tm-panel">
							<div class="place-options tm-options" role="group" aria-label={promptText}>
								{@render optionButtons('tm', false)}
							</div>
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Neighborhood street ──────────────────────────────── -->
				<div
					class="proto-stage ns-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-answer={current.answer}
					data-options={current.options.length}
					data-picked={done ? '' : (picked ?? '')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ns-scene" aria-hidden="true">
							<span class="ns-sun"></span>
							<span class="ns-cloud ns-cloud-1"></span>
							<span class="ns-cloud ns-cloud-2"></span>
							<span class="ns-hill ns-hill-1"></span>
							<span class="ns-hill ns-hill-2"></span>
							<span class="ns-house ns-house-1"></span>
							<span class="ns-house ns-house-2"></span>
							<span class="ns-house ns-house-3"></span>
							<span class="ns-house ns-house-4"></span>
							<span class="ns-lamp ns-lamp-1"></span>
							<span class="ns-lamp ns-lamp-2"></span>
							<span class="ns-tree ns-tree-1"></span>
							<span class="ns-tree ns-tree-2"></span>
							<span class="ns-sidewalk"></span>
							<span class="ns-road"></span>
						</div>
						<div class="ns-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="ns-panel">
							<div class="place-options ns-options" role="group" aria-label={promptText}>
								{@render optionButtons('ns', false)}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Bunny's compass wheel ───────────────────────────── -->
				<div
					class="proto-stage cw-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-answer={current.answer}
					data-options={current.options.length}
					data-picked={done ? '' : (picked ?? '')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="cw-sky" aria-hidden="true">
							<span class="cw-sun"></span>
							<span class="cw-cloud"></span>
						</div>
						<div class="cw-wheel">
							<span class="cw-ring cw-ring-1" aria-hidden="true"></span>
							<span class="cw-ring cw-ring-2" aria-hidden="true"></span>
							{#each CARDINALS as cardinal (cardinal)}
								<span class="cw-cardinal cw-cardinal-{cardinal}" aria-hidden="true">
									{cardinal}
								</span>
							{/each}
							<div class="cw-hub" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="place-options cw-options" role="group" aria-label={promptText}>
								{@render optionButtons('cw', true)}
							</div>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback place-feedback"
					class:good={correct}
					class:retry={wrongActive}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>
			{/if}
		</div>

		<aside class="proto-state" aria-live="polite">
			<h3>Prototype state</h3>
			<dl>
				<div>
					<dt>Mechanic</dt>
					<dd data-state="mechanic">{active.label}</dd>
				</div>
				<div>
					<dt>Board</dt>
					<dd data-state="board">{statePanel.board}</dd>
				</div>
				<div>
					<dt>Prompt</dt>
					<dd data-state="prompt">{statePanel.prompt}</dd>
				</div>
				<div>
					<dt>Completed</dt>
					<dd data-state="completed">{statePanel.completed}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Map places">
		<h2>
			Shared art reused
			<small>
				The 6 existing <code>PlaceArt</code> drawings fill the tray and every option;
				<code>BunnyFace</code>
				(<code>face.happy</code>), <code>Confetti</code> and <code>FruitArt</code> (apple + watermelon
				on the win card) are reused as-is — no new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_PLACES as place, index (place)}
				<figure class="cue-item" data-place={place}>
					<span class="cue-art"><PlaceArt {place} i={index} /></span>
					<figcaption>
						<code>PlaceArt · {place}</code><small class="cue-shared">shared</small>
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
		<span class="proto-switcher-tabs">
			{#each PROTOTYPE_MECHANICS as item (item.key)}
				<button
					class="proto-switcher-tab"
					class:active={iteration === item.key}
					type="button"
					data-variant={item.key}
					aria-label={`Variant ${item.key}: ${item.label}`}
					aria-pressed={iteration === item.key}
					onclick={() => goVariant(item.key)}
				>
					{item.key}
				</button>
			{/each}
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
	/* ── Shell ─────────────────────────────────────────────────────────────── */
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
		padding-bottom: 3.8rem;
	}

	.proto-banner {
		margin: 1rem 0 0.85rem;
		padding: 1.1rem 1.35rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #eef7f1);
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

	.proto-banner .proto-prompt,
	.proto-banner .proto-hint {
		color: var(--ink);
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
		font: inherit;
		min-width: 0;
		min-height: 44px;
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
		padding: 1.05rem 1.15rem 0.9rem;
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
		margin: 0.2rem 0 0.15rem;
		text-align: center;
		font-size: 1.75rem;
	}

	.proto-sub {
		margin: 0 auto 0.45rem;
		max-width: 35rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.86rem;
		line-height: 1.42;
	}

	.place-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.place-pips .place-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.place-pips .place-pip.full {
		transform: scale(1.12);
	}

	.place-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.place-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.place-helper {
		margin: 0.35rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.32rem 0.6rem;
		border-radius: 0.8rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.place-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.place-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared mechanics ──────────────────────────────────────────────────── */
	.proto-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.proto-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #eef7f1);
		padding: 0.35rem;
	}

	.place-options {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(var(--cols, 3), minmax(0, 1fr));
		gap: clamp(0.28rem, 1.1vw, 0.55rem);
		align-items: stretch;
		width: 100%;
		max-width: 37rem;
		margin: 0 auto;
	}

	.place-opt {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.16rem;
		width: 100%;
		min-width: 0;
		min-height: 44px;
		padding: 0.38rem 0.3rem 0.34rem;
		border: 2px solid #e0c9a3;
		border-radius: 0.95rem;
		background: #fffdf7;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
		box-shadow: 0 0.2rem 0.4rem rgba(90, 55, 20, 0.14);
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background 180ms ease;
		-webkit-tap-highlight-color: transparent;
	}

	.place-opt:disabled {
		cursor: default;
	}

	.place-art {
		display: block;
		width: 100%;
		max-width: 4.1rem;
		aspect-ratio: 1;
		pointer-events: none;
	}

	.place-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.place-opt .place-label {
		display: block;
		max-width: 100%;
		padding: 0.06rem 0.3rem;
		border-radius: 999px;
		font-size: clamp(0.6rem, 1.5vw, 0.78rem);
		font-weight: 800;
		line-height: 1.25;
		color: var(--ink);
		text-align: center;
		overflow-wrap: anywhere;
		pointer-events: none;
	}

	.place-opt.good {
		z-index: 6;
		border-color: transparent;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: place-opt-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.place-opt.good .place-label {
		background: #f5a623;
		color: #ffffff;
		box-shadow: 0 0.14rem 0.32rem rgba(140, 90, 20, 0.24);
		animation: place-label-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.place-opt.wrong {
		z-index: 6;
		border-color: transparent;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: place-wobble 420ms ease-in-out 1;
	}

	@keyframes place-opt-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.18rem) scale(1.03);
		}
	}

	@keyframes place-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-5deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	@keyframes place-label-pop {
		from {
			opacity: 0;
			transform: translateY(0.3rem) scale(0.65);
		}
		to {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	.place-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 8;
		pointer-events: none;
	}

	.place-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: place-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.place-spark:nth-child(2n) {
		background: #ffd166;
	}

	.place-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes place-spark-fly {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
		}
		20% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1)
				rotate(var(--rot));
		}
	}

	.place-feedback {
		margin-bottom: 0.1rem;
	}

	.tm-bunny,
	.ns-bunny,
	.cw-hub {
		position: absolute;
		z-index: 4;
	}

	.tm-bunny :global(svg),
	.ns-bunny :global(svg),
	.cw-hub :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tm-bunny.hop,
	.ns-bunny.hop,
	.cw-hub.hop {
		animation: place-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes place-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.8rem) rotate(-4deg);
		}
		65% {
			transform: translateY(0) rotate(3deg);
		}
		82% {
			transform: translateY(-0.3rem) rotate(-1deg);
		}
	}

	/* ── Shared ambient keyframes ─────────────────────────────────────────── */
	@keyframes place-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.92;
		}
		50% {
			transform: scale(1.07);
			opacity: 1;
		}
	}

	@keyframes place-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes place-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-4deg);
		}
		35% {
			transform: translate(0.4rem, -0.32rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.22rem, -0.55rem) rotate(-3deg);
		}
	}

	@keyframes place-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	/* ── A — Town map pins (tm-) ──────────────────────────────────────────── */
	.tm-stage {
		background:
			repeating-linear-gradient(0deg, rgba(176, 138, 92, 0.1) 0 1px, transparent 1px 1.6rem),
			repeating-linear-gradient(90deg, rgba(176, 138, 92, 0.1) 0 1px, transparent 1px 1.6rem),
			linear-gradient(160deg, #fbf1da 0%, #f6e5c4 52%, #efdab2 100%);
		padding: 5.1rem 0.65rem 0.95rem;
	}

	.tm-map {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.tm-river {
		position: absolute;
		left: -12%;
		top: 1.4rem;
		width: 78%;
		height: 1.5rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #a9dcf6, #7cc3ea);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.5);
		transform: rotate(-13deg);
		opacity: 0.85;
	}

	.tm-road {
		position: absolute;
		height: 0.72rem;
		border-radius: 999px;
		background: repeating-linear-gradient(
			90deg,
			#fff7e6 0 0.62rem,
			#d9b98a 0.62rem 0.92rem,
			#fff7e6 0.92rem 1.24rem
		);
		border: 2px solid #d9bf97;
		opacity: 0.9;
	}

	.tm-road-1 {
		left: -8%;
		top: 3.2rem;
		width: 74%;
		transform: rotate(9deg);
	}

	.tm-road-2 {
		right: -12%;
		top: 4.35rem;
		width: 64%;
		transform: rotate(-11deg);
	}

	.tm-green {
		position: absolute;
		border-radius: 48% 52% 56% 44% / 54% 46% 54% 46%;
		background: #bfe0a0;
		border: 2px solid #9dcc7c;
	}

	.tm-green-1 {
		left: 6%;
		top: 1.35rem;
		width: 5.2rem;
		height: 2.9rem;
		transform: rotate(-8deg);
	}

	.tm-green-2 {
		right: 7%;
		top: 3.05rem;
		width: 4.4rem;
		height: 2.5rem;
		transform: rotate(7deg);
	}

	.tm-tree {
		position: absolute;
		z-index: 1;
		width: 0.95rem;
		height: 1.25rem;
		border-radius: 50% 50% 46% 46%;
		background: radial-gradient(circle at 40% 32%, #8fd07a, #5aa85c 72%);
		box-shadow: 0 0.6rem 0 -0.34rem #9a6a3a;
		transform-origin: 50% 100%;
		animation: place-sway 3.2s ease-in-out infinite;
	}

	.tm-tree-1 {
		left: 5.2rem;
		top: 2.55rem;
	}

	.tm-tree-2 {
		right: 5.4rem;
		top: 1.5rem;
		animation-delay: -0.8s;
	}

	.tm-tree-3 {
		left: 33%;
		top: 0.85rem;
		width: 0.8rem;
		height: 1.05rem;
		animation-delay: -1.5s;
	}

	.tm-tree-4 {
		right: 26%;
		top: 3.55rem;
		width: 0.85rem;
		height: 1.1rem;
		animation-delay: -2.1s;
	}

	.tm-compass {
		position: absolute;
		top: 0.7rem;
		right: 0.9rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		border: 2px solid #c9a06a;
		background:
			linear-gradient(45deg, transparent 46%, #e4574f 46% 54%, transparent 54%),
			linear-gradient(135deg, transparent 46%, #b07a3a 46% 54%, transparent 54%),
			radial-gradient(circle, #fffaf0 0 58%, #f3e2c2 60% 100%);
		box-shadow: 0 0.2rem 0.4rem rgba(90, 55, 20, 0.18);
		z-index: 2;
	}

	.tm-compass::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		transform: translate(-50%, -50%);
	}

	.tm-fold {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 50%;
		width: 1px;
		background: linear-gradient(
			180deg,
			transparent,
			rgba(150, 110, 60, 0.28) 12%,
			rgba(255, 255, 255, 0.5) 50%,
			rgba(150, 110, 60, 0.28) 88%,
			transparent
		);
		z-index: 1;
	}

	.tm-bunny {
		top: 0.85rem;
		left: 1.05rem;
		width: 3.7rem;
		height: 3.7rem;
	}

	.tm-panel {
		position: relative;
		z-index: 3;
		margin-top: 0.95rem;
		padding: 0.7rem 0.55rem 0.6rem;
		border-radius: 1.1rem;
		border: 2px dashed rgba(176, 122, 58, 0.5);
		background: rgba(255, 253, 247, 0.78);
		box-shadow: 0 0.3rem 0.7rem rgba(90, 55, 20, 0.12);
	}

	.tm-opt {
		border-color: #d9bf97;
		background: linear-gradient(180deg, #fffdf7, #fbf1dc);
		box-shadow:
			0 0.22rem 0 #d9bf97,
			0 0.4rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.tm-opt::before {
		content: '';
		position: absolute;
		top: -0.34rem;
		left: 50%;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 32%, #ff9a92, #e4574f 68%);
		border: 2px solid #fffdf7;
		box-shadow: 0 0.14rem 0.24rem rgba(80, 30, 20, 0.3);
		transform: translateX(-50%);
		pointer-events: none;
	}

	/* ── B — Neighborhood street (ns-) ────────────────────────────────────── */
	.ns-stage {
		background: linear-gradient(180deg, #b9e0fb 0%, #e3f3ff 30%, #fff3dd 56%, #ffe8c4 100%);
		padding: 6.15rem 0.65rem 0.9rem;
	}

	.ns-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.ns-sun {
		position: absolute;
		top: 0.7rem;
		right: 1.2rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: place-sun-pulse 3.6s ease-in-out infinite;
	}

	.ns-cloud {
		position: absolute;
		width: 3.8rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.2rem 0.32rem 0 -0.18rem #ffffff,
			-1rem 0.32rem 0 -0.28rem #ffffff;
		animation: place-cloud-drift 11s ease-in-out infinite alternate;
	}

	.ns-cloud-1 {
		top: 1rem;
		left: 28%;
	}

	.ns-cloud-2 {
		top: 2.05rem;
		left: 54%;
		width: 2.9rem;
		height: 0.82rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.ns-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.ns-hill-1 {
		top: 3.15rem;
		left: -8%;
		width: 62%;
		height: 3.1rem;
		background: #b4dd8c;
	}

	.ns-hill-2 {
		top: 2.95rem;
		right: -10%;
		width: 66%;
		height: 3.3rem;
		background: #9fd175;
	}

	.ns-house {
		position: absolute;
		top: 3.55rem;
		width: 2.9rem;
		height: 2.5rem;
		border-radius: 0.25rem;
		background: #fff2d8;
		border: 2px solid #e0c9a3;
		box-shadow: 0 0.2rem 0.35rem rgba(90, 55, 20, 0.12);
	}

	.ns-house::before {
		content: '';
		position: absolute;
		left: -0.28rem;
		right: -0.28rem;
		top: -1.05rem;
		height: 1.1rem;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		background: #e4574f;
	}

	.ns-house::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.72rem;
		height: 1.15rem;
		border-radius: 0.2rem 0.2rem 0 0;
		background: #7ec8e8;
		border: 2px solid #4a8fc0;
		border-bottom: none;
		transform: translateX(-50%);
	}

	.ns-house-1 {
		left: 17%;
		background: #fbe6c0;
	}

	.ns-house-2 {
		left: 37%;
		background: #f7d9c4;
	}

	.ns-house-2::before {
		background: #5aa9e6;
	}

	.ns-house-3 {
		left: 57%;
		background: #e8eccb;
	}

	.ns-house-3::before {
		background: #6aa84f;
	}

	.ns-house-4 {
		left: 77%;
		background: #f3d9e6;
	}

	.ns-house-4::before {
		background: #9b7ed9;
	}

	.ns-lamp {
		position: absolute;
		top: 3.25rem;
		width: 0.24rem;
		height: 2.9rem;
		border-radius: 0.2rem;
		background: #6b5a4a;
		z-index: 2;
	}

	.ns-lamp::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.48rem;
		width: 0.95rem;
		height: 0.6rem;
		border-radius: 0.45rem;
		background: #ffd166;
		border: 2px solid #8a6a44;
		transform: translateX(-50%);
	}

	.ns-lamp-1 {
		left: 29%;
	}

	.ns-lamp-2 {
		right: 20%;
	}

	.ns-tree {
		position: absolute;
		top: 3.75rem;
		width: 1.5rem;
		height: 1.8rem;
		border-radius: 50% 50% 46% 46%;
		background: radial-gradient(circle at 38% 30%, #8fd07a, #5aa85c 74%);
		border: 2px solid #4d9550;
		box-shadow: 0 0.85rem 0 -0.5rem #9a6a3a;
		z-index: 1;
		animation: place-sway 3.4s ease-in-out infinite;
	}

	.ns-tree-1 {
		left: 0.9rem;
	}

	.ns-tree-2 {
		right: 0.85rem;
		animation-delay: -1.3s;
	}

	.ns-sidewalk {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.7rem;
		bottom: 1.7rem;
		background: repeating-linear-gradient(90deg, #f3e6cf 0 2.2rem, #e3d2b4 2.2rem 2.32rem);
		border-top: 2px solid #d9c4a0;
	}

	.ns-road {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1.7rem;
		background:
			repeating-linear-gradient(90deg, #fff7e6 0 1.3rem, transparent 1.3rem 2.6rem) center / 100%
				0.24rem no-repeat,
			linear-gradient(180deg, #b9a58e, #9c8771);
		border-top: 2px solid #8d7862;
	}

	.ns-bunny {
		top: 0.55rem;
		left: 0.95rem;
		width: 3.7rem;
		height: 3.7rem;
		z-index: 5;
	}

	.ns-panel {
		position: relative;
		z-index: 4;
		padding: 2.25rem 0.5rem 0.45rem;
	}

	.ns-options {
		max-width: 37rem;
		row-gap: 1.3rem;
	}

	.ns-opt {
		border-color: #b07436;
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.16) 0 2px, transparent 2px 8px),
			linear-gradient(180deg, #f6dfbc 0%, #e9bf86 52%, #d4a061 100%);
		box-shadow:
			inset 0 0.16rem 0.3rem rgba(255, 244, 225, 0.6),
			0 0.24rem 0 #9a6a36,
			0 0.45rem 0.55rem rgba(80, 45, 15, 0.2);
	}

	.ns-opt::before,
	.ns-opt::after {
		content: '';
		position: absolute;
		top: -1.15rem;
		width: 2px;
		height: 1.15rem;
		background: #8a5a30;
		pointer-events: none;
	}

	.ns-opt::before {
		left: 28%;
	}

	.ns-opt::after {
		right: 28%;
	}

	.ns-options::before {
		content: '';
		position: absolute;
		left: -0.4rem;
		right: -0.4rem;
		top: 1.12rem;
		height: 0.38rem;
		border-radius: 0.24rem;
		background: linear-gradient(180deg, #cf9552, #a86d34);
		box-shadow: 0 0.14rem 0.25rem rgba(80, 45, 15, 0.22);
		z-index: -1;
	}

	.ns-opt .place-art {
		max-width: 3.8rem;
	}

	/* ── C — Bunny's compass wheel (cw-) ──────────────────────────────────── */
	.cw-stage {
		background:
			radial-gradient(circle at 50% 46%, rgba(255, 253, 247, 0.9) 0 30%, transparent 62%),
			linear-gradient(180deg, #c3e6fb 0%, #e6f5ff 34%, #f6efd9 68%, #e2efcf 100%);
		padding: 0.55rem 0.45rem 0.75rem;
	}

	.cw-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.cw-sun {
		position: absolute;
		top: 0.75rem;
		right: 1.1rem;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.65);
		animation: place-sun-pulse 3.6s ease-in-out infinite;
	}

	.cw-cloud {
		position: absolute;
		top: 1.15rem;
		left: 1.3rem;
		width: 3.4rem;
		height: 0.95rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.18rem #ffffff,
			-0.9rem 0.3rem 0 -0.28rem #ffffff;
		animation: place-cloud-drift 12s ease-in-out infinite alternate;
	}

	.cw-wheel {
		position: relative;
		z-index: 2;
		width: min(100%, 24rem);
		aspect-ratio: 1 / 1.04;
		margin: 0.15rem auto 0;
	}

	.cw-ring {
		position: absolute;
		border-radius: 50%;
		pointer-events: none;
	}

	.cw-ring-1 {
		inset: 8%;
		background:
			repeating-conic-gradient(from -1deg, #d9b98a 0 2deg, transparent 2deg 15deg),
			radial-gradient(circle, transparent 0 78%, rgba(255, 253, 247, 0.72) 78.5% 100%);
		-webkit-mask: radial-gradient(circle, transparent 0 62%, #000 62.5% 100%);
		mask: radial-gradient(circle, transparent 0 62%, #000 62.5% 100%);
		opacity: 0.85;
	}

	.cw-ring-2 {
		inset: 8%;
		border: 2px dashed #c9a06a;
		background: transparent;
	}

	.cw-cardinal {
		position: absolute;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid #c9a06a;
		color: #8f5a1e;
		font-size: 0.68rem;
		font-weight: 800;
		line-height: 1;
		pointer-events: none;
		box-shadow: 0 0.14rem 0.3rem rgba(90, 55, 20, 0.16);
	}

	.cw-cardinal-N {
		left: 50%;
		top: 0;
		transform: translateX(-50%);
	}

	.cw-cardinal-E {
		right: 0;
		top: 50%;
		transform: translateY(-50%);
	}

	.cw-cardinal-S {
		left: 50%;
		bottom: 0;
		transform: translateX(-50%);
	}

	.cw-cardinal-W {
		left: 0;
		top: 50%;
		transform: translateY(-50%);
	}

	.cw-hub {
		left: 50%;
		top: 50%;
		width: clamp(3.3rem, 17%, 4.3rem);
		height: clamp(3.3rem, 17%, 4.3rem);
		transform: translate(-50%, -50%);
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 36%, #fffdf7, #ffe8c2 72%, #f5c777);
		border: 2px solid #d9a45a;
		box-shadow:
			0 0 0 0.28rem rgba(245, 166, 35, 0.22),
			0 0.3rem 0.6rem rgba(90, 55, 20, 0.2);
		z-index: 3;
	}

	.cw-hub.hop {
		animation: place-hub-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes place-hub-hop {
		0%,
		100% {
			transform: translate(-50%, -50%) scale(1);
		}
		38% {
			transform: translate(-50%, -62%) scale(1.06) rotate(-3deg);
		}
		68% {
			transform: translate(-50%, -50%) scale(1.02) rotate(2deg);
		}
		84% {
			transform: translate(-50%, -54%) scale(1.01) rotate(-1deg);
		}
	}

	.cw-options {
		position: static;
		display: block;
		max-width: none;
		margin: 0;
	}

	.cw-opt {
		position: absolute;
		left: var(--x);
		top: var(--y);
		width: clamp(3.3rem, 20%, 4.6rem);
		min-height: 44px;
		padding: 0.28rem 0.22rem 0.24rem;
		gap: 0.08rem;
		border-radius: 1rem;
		border-color: #d9a45a;
		background: linear-gradient(180deg, #fffdf7, #fff1d6);
		box-shadow:
			0 0 0 0.16rem rgba(255, 253, 247, 0.8),
			0 0.22rem 0.45rem rgba(90, 55, 20, 0.18);
		transform: translate(-50%, -50%);
	}

	.cw-opt.good {
		animation: place-opt-hop-centered 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes place-opt-hop-centered {
		0% {
			transform: translate(-50%, -50%) scale(1);
		}
		38% {
			transform: translate(-50%, -64%) scale(1.06) rotate(-3deg);
		}
		68% {
			transform: translate(-50%, -50%) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translate(-50%, -54%) scale(1.03);
		}
	}

	.cw-opt.wrong {
		animation: place-opt-wobble-centered 420ms ease-in-out 1;
	}

	@keyframes place-opt-wobble-centered {
		0%,
		100% {
			transform: translate(-50%, -50%) rotate(0);
		}
		20% {
			transform: translate(calc(-50% - 0.3rem), -50%) rotate(-6deg);
		}
		40% {
			transform: translate(calc(-50% + 0.28rem), -50%) rotate(5deg);
		}
		60% {
			transform: translate(calc(-50% - 0.22rem), -50%) rotate(-4deg);
		}
		80% {
			transform: translate(calc(-50% + 0.16rem), -50%) rotate(2deg);
		}
	}

	.cw-opt .place-art {
		max-width: 2.7rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.place-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.85rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.1rem;
		background: rgb(255, 250, 240);
	}

	.place-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.place-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.place-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.place-win-stars span:nth-child(2) {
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

	/* ── State panel ──────────────────────────────────────────────────────── */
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

	/* ── Shared art tray ──────────────────────────────────────────────────── */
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
		grid-template-columns: repeat(6, minmax(0, 1fr));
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
		background: #eef7ff;
		border: 1px solid #c8e0f2;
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

	/* ── Dev switcher ─────────────────────────────────────────────────────── */
	.proto-switcher {
		position: fixed;
		left: 50%;
		bottom: calc(0.9rem + env(safe-area-inset-bottom));
		transform: translateX(-50%);
		z-index: 100;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		max-width: calc(100vw - 0.75rem);
		padding: 0.35rem 0.45rem;
		border-radius: 999px;
		background: #2c2420;
		color: #fff7ec;
		box-shadow:
			0 0.6rem 1.4rem rgba(40, 25, 10, 0.35),
			0 0 0 2px rgba(255, 247, 236, 0.16);
		font-size: 0.8rem;
		font-weight: 700;
		white-space: nowrap;
	}

	.proto-switcher-arrow {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.16);
		color: #fff7ec;
		font: inherit;
		font-size: 1.05rem;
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
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		text-align: center;
		line-height: 1.2;
	}

	.proto-switcher-tabs {
		flex: none;
		display: flex;
		gap: 0.18rem;
	}

	.proto-switcher-tab {
		display: grid;
		place-items: center;
		width: 1.65rem;
		height: 1.65rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.14);
		color: #fff7ec;
		font: inherit;
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		transition: background 140ms ease;
	}

	.proto-switcher-tab.active {
		background: #f5a623;
		color: #2c2420;
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 52rem) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}

		.proto-state {
			position: static;
		}
	}

	@media (max-width: 34rem) {
		.proto-tabs {
			gap: 0.4rem;
		}

		.proto-tab {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.3rem;
			padding: 0.5rem 0.55rem;
		}

		.proto-tab-copy strong {
			font-size: 0.8rem;
		}

		.proto-tab-copy small {
			font-size: 0.66rem;
		}

		.proto-play-card {
			padding: 0.95rem 0.8rem 0.85rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.place-prompt {
			font-size: 1.32rem;
		}

		.place-helper {
			font-size: 0.84rem;
		}

		.proto-stage {
			border-radius: 1.15rem;
		}

		.place-options {
			gap: 0.3rem;
		}

		.place-opt {
			padding: 0.28rem 0.2rem 0.24rem;
			border-radius: 0.8rem;
		}

		.place-opt .place-label {
			font-size: 0.6rem;
			padding: 0.05rem 0.22rem;
		}

		.tm-stage {
			padding: 4.45rem 0.45rem 0.7rem;
		}

		.tm-bunny {
			top: 0.55rem;
			left: 0.6rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.tm-compass {
			top: 0.55rem;
			right: 0.65rem;
			width: 2.1rem;
			height: 2.1rem;
		}

		.tm-river {
			top: 1.25rem;
			height: 1.15rem;
		}

		.tm-road-1 {
			top: 2.65rem;
		}

		.tm-road-2 {
			top: 3.55rem;
		}

		.tm-tree-1 {
			left: 4rem;
			top: 2.15rem;
		}

		.tm-tree-2 {
			right: 3.9rem;
			top: 1.25rem;
		}

		.tm-tree-3 {
			top: 0.7rem;
		}

		.tm-tree-4 {
			top: 3.05rem;
		}

		.tm-panel {
			margin-top: 0.75rem;
			padding: 0.6rem 0.35rem 0.5rem;
		}

		.ns-stage {
			padding: 5.35rem 0.45rem 0.7rem;
		}

		.ns-bunny {
			top: 0.35rem;
			left: 0.55rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.ns-sun {
			top: 0.55rem;
			right: 0.8rem;
			width: 2.1rem;
			height: 2.1rem;
		}

		.ns-cloud-1 {
			top: 0.85rem;
			left: 32%;
			width: 3rem;
			height: 0.85rem;
		}

		.ns-cloud-2 {
			top: 1.8rem;
			left: 56%;
			width: 2.3rem;
			height: 0.68rem;
		}

		.ns-hill-1 {
			top: 2.7rem;
			height: 2.5rem;
		}

		.ns-hill-2 {
			top: 2.55rem;
			height: 2.65rem;
		}

		.ns-house {
			top: 3.05rem;
			width: 2.2rem;
			height: 1.95rem;
		}

		.ns-house::before {
			top: -0.82rem;
			height: 0.86rem;
		}

		.ns-house::after {
			width: 0.52rem;
			height: 0.85rem;
		}

		.ns-lamp {
			top: 2.85rem;
			height: 2.45rem;
		}

		.ns-tree {
			top: 3.3rem;
			width: 1.2rem;
			height: 1.45rem;
		}

		.ns-sidewalk {
			top: 4.95rem;
			bottom: 1.5rem;
		}

		.ns-road {
			height: 1.5rem;
		}

		.ns-panel {
			padding: 1.95rem 0.15rem 0.3rem;
		}

		.ns-options::before {
			top: 0.96rem;
		}

		.cw-stage {
			padding: 0.4rem 0.35rem 0.55rem;
		}

		.cw-wheel {
			max-width: 20.5rem;
		}

		.cw-opt {
			padding: 0.2rem 0.15rem 0.18rem;
		}

		.cw-opt .place-art {
			max-width: 2.25rem;
		}

		.cw-cardinal {
			width: 1.2rem;
			height: 1.2rem;
			font-size: 0.6rem;
		}

		.place-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.cue-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.4rem;
		}

		.proto-switcher {
			gap: 0.3rem;
			padding: 0.3rem 0.35rem;
			font-size: 0.74rem;
		}

		.proto-switcher-arrow {
			width: 1.9rem;
			height: 1.9rem;
		}

		.proto-switcher-tab {
			width: 1.5rem;
			height: 1.5rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after {
			transition-duration: 0s !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.idle-bob-btn),
		.tm-tree,
		.tm-bunny.hop,
		.ns-sun,
		.ns-cloud,
		.ns-tree,
		.ns-bunny.hop,
		.cw-sun,
		.cw-cloud,
		.cw-hub.hop,
		.place-opt.good,
		.place-opt.wrong,
		.place-opt.good .place-label,
		.place-burst,
		.place-spark,
		.place-win-art,
		.place-win-cue :global(svg) {
			animation: none !important;
		}

		.place-burst {
			display: none !important;
		}

		.place-opt.good,
		.place-opt.wrong,
		.cw-opt.good,
		.cw-opt.wrong,
		.tm-bunny.hop,
		.ns-bunny.hop,
		.cw-hub.hop {
			transform: none !important;
		}

		.cw-opt.good,
		.cw-opt.wrong {
			transform: translate(-50%, -50%) !important;
		}

		.cw-hub.hop {
			transform: translate(-50%, -50%) !important;
		}
	}
</style>
