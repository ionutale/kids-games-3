<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Syllable clap redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards
	 * (SYL_LEVELS 1 / 4 / 7 / 10, built from each locale's real bankFor(locale)):
	 *   A Bunny's clapping circle (cc-) — tap a wooden number clap-pad; the word breaks into chunks
	 *     with a bunny-hands "clap!" beat per part.
	 *   B Rhythm drum parade (rd-) — tap a drum pad; the drum beats once per syllable while each
	 *     chunk stamps onto a ribbon.
	 *   C Syllable caterpillar (sc-) — tap a numbered leaf card; the caterpillar glows segment by
	 *     segment while each chunk letter appears on a segment.
	 * Shared art only: existing emoji bank pictures + shared BunnyFace / FruitArt stickers.
	 * Switchable by tabs, the dev-only floating switcher or `?variant=A|B|C`. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { SylLocale } from '#lib/syllable.js';
	import {
		DEMO_FRUITS,
		HOLD_MS,
		PROTOTYPE_MECHANICS,
		PROTOTYPE_ORDER,
		STAGGER_MS,
		TOTAL_DEMO_BOARDS,
		WRONG_MS,
		demoBoardsFor,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeFeedback,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/syllable-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const BUNTING = Array.from({ length: 13 }, (_, index) => index);
	const BUNTING_COLORS = ['#e4574f', '#ffd66e', '#5aa9e6', '#8fd18b', '#c7b0f5'];
	const CAT_SEGMENTS = [0, 1, 2, 3, 4];
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as SylLocale);
	const backHref = $derived(localizeHref('/play/syllable', { locale }));
	const boards = $derived(demoBoardsFor(locale));

	function buntingDrop(index: number): string {
		const sag = Math.sin((index / (BUNTING.length - 1)) * Math.PI);
		return `${Math.round(sag * 16)}px`;
	}

	// ── Reduced motion ──────────────────────────────────────────────────────
	let reduced = $state(false);
	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		return () => query.removeEventListener('change', onChange);
	});

	// ── Tracked timers ──────────────────────────────────────────────────────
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

	// ── Shared game state (one mechanic plays at a time; switching resets fresh) ──
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<PrototypeFeedback | null>(null);
	let choice = $state<number | null>(null);
	let wrong = $state<number | null>(null);
	let reveal = $state(0);
	let misses = $state(0);

	const current = $derived(done ? null : (boards[board] ?? boards[0]));
	const boardLabel = $derived(current ? current.label : '');

	function start(): void {
		clearTimers();
		board = 0;
		pips = Array.from({ length: 3 }, () => false);
		done = false;
		feedback = null;
		choice = null;
		wrong = null;
		reveal = 0;
		misses = 0;
	}

	function tap(value: number): void {
		if (done || feedback !== null || !current) return;
		if (value === current.answer) {
			wrong = null;
			choice = value;
			feedback = 'correct';
			const chunks = current.word.chunks;
			if (reduced) {
				reveal = chunks.length;
			} else {
				reveal = Math.min(1, chunks.length);
				const step = STAGGER_MS[iteration];
				for (let index = 1; index < chunks.length; index++) {
					later(index * step, () => {
						reveal = index + 1;
					});
				}
			}
			later(HOLD_MS, () => {
				pips = pips.map((full, index) => (index === board ? true : full));
				feedback = null;
				choice = null;
				wrong = null;
				reveal = 0;
				if (board + 1 >= boards.length) done = true;
				else board += 1;
			});
		} else {
			choice = value;
			wrong = value;
			feedback = 'wrong';
			misses += 1;
			later(WRONG_MS, () => {
				feedback = null;
				choice = null;
				wrong = null;
			});
		}
	}

	function goVariant(key: PrototypeMechanicKey): void {
		iteration = key;
		start();
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}
	function cycleVariant(delta: number): void {
		const index = PROTOTYPE_ORDER.indexOf(iteration);
		const next = PROTOTYPE_ORDER[(index + delta + PROTOTYPE_ORDER.length) % PROTOTYPE_ORDER.length];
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
		alive = false;
		clearTimers();
	});

	const statePanel = $derived.by(() => {
		if (done || !current) {
			return {
				board: `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`,
				equation: '—',
				progressLabel: 'Clapped',
				progress: '—',
				choice: '—',
				result: 'done',
				misses
			};
		}
		return {
			board: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: `${current.word.word} = ?`,
			progressLabel: 'Clapped',
			progress: feedback === 'correct' ? '1 / 1' : '0 / 1',
			choice:
				choice === null || feedback === null
					? '—'
					: feedback === 'correct'
						? `Picked ${choice} ✓`
						: `Picked ${choice} · not the parts`,
			result: feedback ?? 'idle',
			misses
		};
	});
</script>

{#snippet clapHands()}
	<svg class="sy-hands" viewBox="0 0 64 48" aria-hidden="true" focusable="false">
		<g class="hand hand-l">
			<ellipse
				cx="24"
				cy="27"
				rx="10"
				ry="14"
				transform="rotate(-24 24 27)"
				fill="#fffdf7"
				stroke="#e3cfb0"
				stroke-width="2.4"
			/>
			<circle cx="18" cy="20" r="3.4" fill="#f4a3a3" opacity="0.75" />
		</g>
		<g class="hand hand-r">
			<ellipse
				cx="40"
				cy="27"
				rx="10"
				ry="14"
				transform="rotate(24 40 27)"
				fill="#fffdf7"
				stroke="#e3cfb0"
				stroke-width="2.4"
			/>
			<circle cx="46" cy="20" r="3.4" fill="#f4a3a3" opacity="0.75" />
		</g>
		<g class="clap-lines" stroke="#f5a623" stroke-width="2.6" stroke-linecap="round">
			<path d="M32 4 v6" />
			<path d="M13 9 l4 4" />
			<path d="M51 9 l-4 4" />
		</g>
	</svg>
{/snippet}

{#snippet flower(petal: string)}
	<svg class="sy-flower" viewBox="0 0 40 56" aria-hidden="true" focusable="false">
		<path
			d="M20 30 Q20 42 20 54"
			stroke="#4f9a52"
			stroke-width="3.4"
			stroke-linecap="round"
			fill="none"
		/>
		<path d="M20 44 Q10 40 8 46 Q14 50 20 46" fill="#6bbf6e" />
		<circle cx="20" cy="8" r="6" fill={petal} />
		<circle cx="31" cy="16" r="6" fill={petal} />
		<circle cx="27" cy="28" r="6" fill={petal} />
		<circle cx="13" cy="28" r="6" fill={petal} />
		<circle cx="9" cy="16" r="6" fill={petal} />
		<circle cx="20" cy="18" r="5.2" fill="#ffd45e" />
	</svg>
{/snippet}

{#snippet burst(cls: string)}
	<span class="sy-burst {cls}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="sy-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet pipsBlock()}
	<div class="sy-pips" aria-hidden="true">
		{#each pips as full, index (index)}
			<span class="sy-pip" class:full></span>
		{/each}
	</div>
{/snippet}

{#snippet feedbackAndPips()}
	<p
		class="feedback"
		class:good={feedback === 'correct'}
		class:retry={feedback === 'wrong'}
		data-feedback={feedback ?? ''}
		aria-live="polite"
	>
		{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
	</p>
	{@render pipsBlock()}
{/snippet}

{#snippet winCard(mech: PrototypeMechanic, onAgain: () => void)}
	<div class="proto-done">
		{#if !reduced}<Confetti />{/if}
		<div class="sy-win-art" aria-hidden="true">
			<span class="sy-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="sy-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{mech.doneTitle}</h2>
		<p>{mech.doneSubtitle}</p>
		<div class="sy-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={onAgain}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Syllable clap redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Syllable clap — mechanics</h1>
		<p>
			Learning goal: <strong>{m.syl_desc()}</strong> The existing game asks
			<strong>“{m.syl_prompt()}”</strong> with the hint <strong>“{m.syl_hint()}”</strong>. Three
			genuinely different ways to clap a word into its parts:
			<strong>A Bunny's clapping circle</strong>
			(a sunny playroom circle with a rug, flowers, blocks and a clapping bunny; tap a big wooden number
			clap-pad and the word breaks into its chunks, one “clap!” beat per part),
			<strong>B Rhythm drum parade</strong>
			(a sunny park parade with bunting, hills, clouds and a bunny drummer; tap a drum pad and the drum
			beats once per syllable while each chunk stamps onto a ribbon) and
			<strong>C Syllable caterpillar</strong>
			(a garden with a friendly segmented caterpillar; tap a numbered leaf card and its body glows segment
			by segment while each chunk appears on a segment). Each runs the same four demo boards (levels 1,
			4, 7 and 10 — 2, 3, 4 and 5 parts, built from each locale's real
			<code>bankFor(locale)</code> word bank) with three honey pips, a coral wobble and
			<strong>Try again!</strong> on a wrong choice, and a 10-fruit tray. Shared art only: the
			existing bank emoji pictures for words plus the shared <code>BunnyFace</code> and
			<code>FruitArt</code> stickers — no new art or message keys. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Syllable clap mechanics">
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
			{#if !done && current}
				<p class="proto-kicker">
					Board {board + 1} of {TOTAL_DEMO_BOARDS} · {boardLabel}
				</p>
				<h2 class="proto-title">{m.syl_prompt()}</h2>
				<p class="proto-sub">{m.syl_hint()}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Bunny's clapping circle (cc-) ───────────────────────── -->
				<div
					class="cc-stage"
					class:done
					class:reduced
					data-phase={done ? 'done' : 'answer'}
					data-board={done ? TOTAL_DEMO_BOARDS : board + 1}
					data-word={current ? current.word.word : ''}
					data-answer={current ? current.answer : ''}
					data-feedback={feedback ?? ''}
				>
					<span class="cc-sky" aria-hidden="true"></span>
					<span class="cc-wall" aria-hidden="true"></span>
					<span class="cc-sun" aria-hidden="true"></span>
					<span class="cc-cloud cc-cloud-1" aria-hidden="true"></span>
					<span class="cc-cloud cc-cloud-2" aria-hidden="true"></span>
					<span class="cc-rug" aria-hidden="true"></span>
					<span class="cc-flower f1" aria-hidden="true">{@render flower('#ff9db5')}</span>
					<span class="cc-flower f2" aria-hidden="true">{@render flower('#ffd66e')}</span>
					<span class="cc-flower f3" aria-hidden="true">{@render flower('#c7b0f5')}</span>
					<span class="cc-block b1" aria-hidden="true"></span>
					<span class="cc-block b2" aria-hidden="true"></span>
					<span class="cc-block b3" aria-hidden="true"></span>
					{#if done}
						<div class="sy-done-layer">
							{@render winCard(mechanicConfig('A'), start)}
						</div>
					{:else if current}
						<div class="cc-play">
							<div class="cc-top">
								<div
									class="cc-bunny"
									class:hop={feedback === 'correct'}
									class:oops={feedback === 'wrong'}
									aria-hidden="true"
								>
									<span class="cc-bunny-face"><BunnyFace emotion="happy" i={0} /></span>
									<span class="cc-bunny-hands">{@render clapHands()}</span>
								</div>
								<div class="cc-word-card">
									<span class="cc-emoji" aria-hidden="true">{current.word.picture}</span>
									<div class="cc-word-chunks">
										{#if reveal > 0}
											{#each current.word.chunks.slice(0, reveal) as chunk, index (index)}
												{#if index > 0}<span class="cc-dot" aria-hidden="true">·</span>{/if}
												<span class="cc-chunk" data-chunk={chunk}>{chunk}</span>
											{/each}
										{:else}
											<span class="cc-word">{current.word.word}</span>
										{/if}
									</div>
									<span class="cc-card-tag">{m.syl_prompt()}</span>
								</div>
							</div>
							<div class="cc-beats" aria-hidden="true">
								{#if reveal > 0}
									{#each current.word.chunks.slice(0, reveal) as chunk, index (index)}
										<span class="cc-beat">
											<span class="cc-beat-hands">{@render clapHands()}</span>
											<span class="cc-beat-word">clap!</span>
										</span>
									{/each}
								{:else}
									<span class="cc-beats-idle">
										<span class="cc-beats-hands">{@render clapHands()}</span>
										<span>Clap it out!</span>
									</span>
								{/if}
							</div>
							{#if feedback === 'correct'}{@render burst('cc-burst')}{/if}
							<div class="cc-pads">
								{#each current.options as option (option)}
									<button
										class="sy-option cc-pad"
										class:good={feedback === 'correct' && choice === option}
										class:wrong={feedback === 'wrong' && wrong === option}
										type="button"
										data-value={option}
										disabled={feedback !== null}
										onclick={() => tap(option)}
									>
										<span class="cc-pad-rim" aria-hidden="true"></span>
										<span class="cc-pad-num">{option}</span>
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
				{#if !done && current}
					{@render feedbackAndPips()}
				{/if}
			{:else if iteration === 'B'}
				<!-- ── B — Rhythm drum parade (rd-) ────────────────────────────── -->
				<div
					class="rd-stage"
					class:done
					class:reduced
					data-phase={done ? 'done' : 'answer'}
					data-board={done ? TOTAL_DEMO_BOARDS : board + 1}
					data-word={current ? current.word.word : ''}
					data-answer={current ? current.answer : ''}
					data-feedback={feedback ?? ''}
				>
					<span class="rd-sky" aria-hidden="true"></span>
					<span class="rd-sun" aria-hidden="true"></span>
					<span class="rd-cloud rd-cloud-1" aria-hidden="true"></span>
					<span class="rd-cloud rd-cloud-2" aria-hidden="true"></span>
					<span class="rd-hill h1" aria-hidden="true"></span>
					<span class="rd-hill h2" aria-hidden="true"></span>
					<span class="rd-hill h3" aria-hidden="true"></span>
					<span class="rd-ground" aria-hidden="true"></span>
					<div class="rd-bunting" aria-hidden="true">
						{#each BUNTING as index (index)}
							<span
								class="rd-flag"
								style={`--c:${BUNTING_COLORS[index % BUNTING_COLORS.length]}; --drop:${buntingDrop(index)}; --i:${index};`}
							></span>
						{/each}
					</div>
					{#if done}
						<div class="sy-done-layer">
							{@render winCard(mechanicConfig('B'), start)}
						</div>
					{:else if current}
						<div class="rd-play">
							<div class="rd-top">
								<div
									class="rd-bunny"
									class:cheer={feedback === 'correct'}
									class:oops={feedback === 'wrong'}
									aria-hidden="true"
								>
									<span class="rd-hat"></span>
									<span class="rd-bunny-face"><BunnyFace emotion="happy" i={0} /></span>
								</div>
								<div class="rd-word-card">
									<span class="rd-emoji" aria-hidden="true">{current.word.picture}</span>
									<span class="rd-word">{current.word.word}</span>
									<span class="rd-card-tag">{m.syl_prompt()}</span>
								</div>
								<div class="rd-drum-wrap">
									<div class="rd-drum" class:hit={feedback === 'correct'} aria-hidden="true">
										<span class="rd-stick l"></span>
										<span class="rd-stick r"></span>
										<span class="rd-drum-body"><span class="rd-drum-lace"></span></span>
										<span class="rd-drum-base"></span>
										<span class="rd-drum-top"></span>
										{#if feedback === 'correct'}
											{#key reveal}<span class="rd-ring"></span>{/key}
										{/if}
									</div>
								</div>
							</div>
							<div class="rd-ribbon-wrap">
								<div class="rd-ribbon" class:empty={reveal === 0}>
									{#if reveal > 0}
										{#each current.word.chunks.slice(0, reveal) as chunk, index (index)}
											<span class="rd-stamp" data-chunk={chunk}>{chunk}</span>
										{/each}
									{:else}
										<span class="rd-ribbon-hint" aria-hidden="true">?</span>
									{/if}
								</div>
							</div>
							{#if feedback === 'correct'}{@render burst('rd-burst')}{/if}
							<div class="rd-pads">
								{#each current.options as option (option)}
									<button
										class="sy-option rd-pad"
										class:good={feedback === 'correct' && choice === option}
										class:wrong={feedback === 'wrong' && wrong === option}
										type="button"
										data-value={option}
										disabled={feedback !== null}
										onclick={() => tap(option)}
									>
										<span class="rd-pad-lace" aria-hidden="true"></span>
										<span class="rd-pad-num">{option}</span>
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
				{#if !done && current}
					{@render feedbackAndPips()}
				{/if}
			{:else}
				<!-- ── C — Syllable caterpillar (sc-) ─────────────────────────── -->
				<div
					class="sc-stage"
					class:done
					class:reduced
					data-phase={done ? 'done' : 'answer'}
					data-board={done ? TOTAL_DEMO_BOARDS : board + 1}
					data-word={current ? current.word.word : ''}
					data-answer={current ? current.answer : ''}
					data-feedback={feedback ?? ''}
				>
					<span class="sc-sky" aria-hidden="true"></span>
					<span class="sc-sun" aria-hidden="true"></span>
					<span class="sc-cloud sc-cloud-1" aria-hidden="true"></span>
					<span class="sc-cloud sc-cloud-2" aria-hidden="true"></span>
					<span class="sc-hill h1" aria-hidden="true"></span>
					<span class="sc-hill h2" aria-hidden="true"></span>
					<span class="sc-grass" aria-hidden="true"></span>
					<span class="sc-flower f1" aria-hidden="true">{@render flower('#ff9db5')}</span>
					<span class="sc-flower f2" aria-hidden="true">{@render flower('#ffd66e')}</span>
					<span class="sc-flower f3" aria-hidden="true">{@render flower('#c7b0f5')}</span>
					<span class="sc-flower f4" aria-hidden="true">{@render flower('#ff8f6b')}</span>
					<span class="sc-bush b1" aria-hidden="true"></span>
					<span class="sc-bush b2" aria-hidden="true"></span>
					{#if done}
						<div class="sy-done-layer">
							{@render winCard(mechanicConfig('C'), start)}
						</div>
					{:else if current}
						<div class="sc-play">
							<div class="sc-top">
								<div class="sc-leaf-card">
									<span class="sc-leaf-emoji" aria-hidden="true">{current.word.picture}</span>
									<span class="sc-leaf-word">{current.word.word}</span>
									<span class="sc-leaf-tag">{m.syl_prompt()}</span>
								</div>
								<div
									class="sc-bunny"
									class:hop={feedback === 'correct'}
									class:oops={feedback === 'wrong'}
									aria-hidden="true"
								>
									<BunnyFace emotion="happy" i={0} />
								</div>
							</div>
							<div class="sc-cat-zone">
								<div class="sc-cat" class:glowing={feedback === 'correct'}>
									<div class="sc-head" aria-hidden="true">
										<span class="sc-antenna a1"></span>
										<span class="sc-antenna a2"></span>
										<span class="sc-eye e1"></span>
										<span class="sc-eye e2"></span>
										<span class="sc-cheek c1"></span>
										<span class="sc-cheek c2"></span>
										<span class="sc-smile"></span>
									</div>
									{#each CAT_SEGMENTS as segment (segment)}
										{@const chunk = current.word.chunks[segment] ?? ''}
										{@const lit = feedback === 'correct' && segment < reveal}
										<div
											class="sc-seg"
											class:lit
											class:fresh={lit && segment === reveal - 1}
											data-seg={segment + 1}
											data-chunk={lit ? chunk : null}
										>
											{#if lit}<span class="sc-seg-text">{chunk}</span>{/if}
											<span class="sc-foot" aria-hidden="true"></span>
										</div>
									{/each}
									<span class="sc-tail" aria-hidden="true"></span>
								</div>
							</div>
							{#if feedback === 'correct'}{@render burst('sc-burst')}{/if}
							<div class="sc-cards">
								{#each current.options as option (option)}
									<button
										class="sy-option sc-card"
										class:good={feedback === 'correct' && choice === option}
										class:wrong={feedback === 'wrong' && wrong === option}
										type="button"
										data-value={option}
										disabled={feedback !== null}
										onclick={() => tap(option)}
									>
										<span class="sc-card-leaf" aria-hidden="true"></span>
										<span class="sc-card-num">{option}</span>
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
				{#if !done && current}
					{@render feedbackAndPips()}
				{/if}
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
					<dt>Equation</dt>
					<dd data-state="equation">{statePanel.equation}</dd>
				</div>
				<div>
					<dt>{statePanel.progressLabel}</dt>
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

	<section class="proto-tray" aria-label="Fruits in Syllable clap">
		<h2>
			Rewards across all three mechanics
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused for the win art and tray — no new
				art keys; word pictures come from each locale's <code>bankFor(locale)</code> emoji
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
		margin: 0.25rem 0 0.2rem;
		text-align: center;
		font-size: 1.8rem;
	}

	.proto-sub {
		margin: 0 auto 0.75rem;
		max-width: 33rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.88rem;
		line-height: 1.4;
	}

	.feedback {
		min-height: 1.8rem;
		margin: 0.55rem 0 0.1rem;
		text-align: center;
		font-size: 1.35rem;
		font-weight: 800;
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

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.sy-done-layer {
		position: absolute;
		inset: 0;
		z-index: 15;
		display: grid;
		place-items: center;
		padding: 0.85rem;
		background: rgba(255, 250, 240, 0.55);
	}

	.proto-done {
		position: relative;
		width: min(100%, 26rem);
		text-align: center;
		padding: 1rem 1.1rem 1.15rem;
		border-radius: 1.3rem;
		border: 2px solid #efdcc0;
		background: rgba(255, 253, 247, 0.97);
		box-shadow: 0 0.6rem 1.4rem rgba(90, 60, 25, 0.2);
	}

	.sy-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 11.5rem;
		margin: 0 auto 0.4rem;
		padding: 0.4rem 0.5rem;
		border-radius: 1rem;
		border: 3px dashed #c9975a;
		background:
			repeating-linear-gradient(90deg, rgba(201, 151, 90, 0.12) 0 6px, transparent 6px 14px),
			linear-gradient(180deg, #f9e7c6, #edcf9c);
		box-shadow:
			0 0.3rem 0.55rem rgba(90, 55, 20, 0.16),
			inset 0 0 0 2px rgba(255, 255, 255, 0.5);
	}

	.sy-win-cue {
		display: grid;
		place-items: center;
		width: 4.5rem;
		height: 4.5rem;
		min-width: 0;
		overflow: hidden;
	}

	.sy-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.sy-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.3rem;
		margin: 0.1rem 0 0.65rem;
		font-size: 2rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 2px 0 #c47c12;
	}

	.proto-done h2 {
		margin: 0.25rem 0 0.2rem;
		font-size: 1.55rem;
	}

	.proto-done p {
		margin: 0 0 0.35rem;
		color: var(--ink-soft);
		font-weight: 700;
	}

	/* ── Shared pips, sparks, options, hands, flowers ──────────────────────── */
	.sy-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		margin-top: 0.1rem;
	}

	.sy-pip {
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			transform 160ms ease;
	}

	.sy-pip.full {
		background: #ffd66e;
		border-color: #e0ac3e;
		border-style: solid;
		transform: scale(1.06);
	}

	.sy-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.92rem;
		font-weight: 900;
	}

	.sy-burst {
		position: absolute;
		width: 0;
		height: 0;
		z-index: 9;
		pointer-events: none;
	}

	.sy-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: sy-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.sy-spark:nth-child(even) {
		background: #f08a4b;
		box-shadow: 0 0 0 2px #ffe1c7;
	}

	.sy-spark:nth-child(3n) {
		background: #67b96a;
		box-shadow: 0 0 0 2px #dff3dd;
	}

	@keyframes sy-spark {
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

	.sy-option {
		position: relative;
		display: grid;
		place-items: center;
		font: inherit;
		font-weight: 900;
		cursor: pointer;
		user-select: none;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 140ms ease,
			box-shadow 140ms ease,
			border-color 140ms ease,
			background 140ms ease;
	}

	.sy-option:disabled {
		cursor: default;
	}

	.sy-option:focus-visible {
		outline: 4px solid var(--sky);
		outline-offset: 3px;
	}

	.sy-option:not(:disabled):hover {
		transform: translateY(-2px);
	}

	.sy-hands {
		display: block;
		width: 100%;
		height: auto;
		overflow: visible;
	}

	.sy-hands .hand {
		transform-box: fill-box;
		transform-origin: 50% 100%;
	}

	.sy-hands .hand-l {
		animation: sy-clap-l 520ms ease-in-out infinite;
	}

	.sy-hands .hand-r {
		animation: sy-clap-r 520ms ease-in-out infinite;
	}

	.sy-hands .clap-lines {
		transform-box: fill-box;
		transform-origin: 50% 50%;
		animation: sy-clap-lines 520ms ease-in-out infinite;
	}

	@keyframes sy-clap-l {
		0%,
		100% {
			transform: rotate(-12deg) translateX(-1px);
		}
		45% {
			transform: rotate(10deg) translateX(2px);
		}
	}

	@keyframes sy-clap-r {
		0%,
		100% {
			transform: rotate(12deg) translateX(1px);
		}
		45% {
			transform: rotate(-10deg) translateX(-2px);
		}
	}

	@keyframes sy-clap-lines {
		0%,
		100% {
			opacity: 0.25;
			transform: scale(0.7);
		}
		45% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	.sy-flower {
		display: block;
		width: 100%;
		height: auto;
	}

	@keyframes sy-pop {
		from {
			transform: scale(0.4) translateY(0.4rem);
			opacity: 0;
		}
		to {
			transform: scale(1) translateY(0);
			opacity: 1;
		}
	}

	@keyframes sy-wobble {
		0%,
		100% {
			transform: rotate(0deg);
		}
		25% {
			transform: rotate(-5deg);
		}
		55% {
			transform: rotate(4deg);
		}
		80% {
			transform: rotate(-2.5deg);
		}
	}

	@keyframes sy-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.85rem) scale(1.04);
		}
		60% {
			transform: translateY(0) scale(0.97);
		}
		78% {
			transform: translateY(-0.3rem) scale(1.01);
		}
	}

	/* ── Stage base ────────────────────────────────────────────────────────── */
	.cc-stage,
	.rd-stage,
	.sc-stage {
		position: relative;
		min-height: 30rem;
		border-radius: 1.5rem;
		border: 3px solid #e8d4b3;
		overflow: hidden;
		isolation: isolate;
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.45),
			0 0.45rem 1rem rgba(120, 85, 45, 0.12);
	}

	.cc-play,
	.rd-play,
	.sc-play {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
		min-height: inherit;
		padding: 1rem 1rem 1.15rem;
		box-sizing: border-box;
	}

	.cc-cloud,
	.rd-cloud,
	.sc-cloud {
		position: absolute;
		width: 4.4rem;
		height: 1.45rem;
		border-radius: 999px;
		background: #fff;
		opacity: 0.9;
		z-index: 0;
	}

	.cc-cloud::before,
	.cc-cloud::after,
	.rd-cloud::before,
	.rd-cloud::after,
	.sc-cloud::before,
	.sc-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #fff;
	}

	.cc-cloud::before,
	.rd-cloud::before,
	.sc-cloud::before {
		width: 1.9rem;
		height: 1.9rem;
		left: 0.6rem;
		top: -0.85rem;
	}

	.cc-cloud::after,
	.rd-cloud::after,
	.sc-cloud::after {
		width: 1.45rem;
		height: 1.45rem;
		right: 0.65rem;
		top: -0.6rem;
	}

	.cc-cloud-1,
	.rd-cloud-1,
	.sc-cloud-1 {
		top: 1.7rem;
		left: 1.3rem;
		animation: sy-drift 15s ease-in-out infinite alternate;
	}

	.cc-cloud-2,
	.rd-cloud-2,
	.sc-cloud-2 {
		top: 3.7rem;
		left: 34%;
		transform: scale(0.72);
		opacity: 0.75;
		animation: sy-drift 19s ease-in-out infinite alternate-reverse;
	}

	@keyframes sy-drift {
		from {
			margin-left: -0.5rem;
		}
		to {
			margin-left: 0.9rem;
		}
	}

	/* ── A — Bunny's clapping circle ───────────────────────────────────────── */
	.cc-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #a9dcff 0%, #d4f0ff 44%, #f8efd2 44.5%, #ecd9ab 100%);
	}

	.cc-wall {
		position: absolute;
		left: 0;
		right: 0;
		top: 44%;
		height: 1.25rem;
		background: linear-gradient(180deg, #fff6e6, #f2e2c4);
		border-top: 3px solid #e2cba6;
		border-bottom: 3px solid #e2cba6;
		z-index: 1;
	}

	.cc-sun,
	.sc-sun,
	.rd-sun {
		position: absolute;
		top: 1.1rem;
		right: 1.4rem;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff0a8, #f8b83a 62%, #ee9a1f);
		box-shadow:
			0 0 0 0.45rem rgba(255, 214, 110, 0.35),
			0 0 1.5rem rgba(247, 183, 51, 0.55);
		animation: sy-sun-pulse 3.2s ease-in-out infinite;
		z-index: 0;
	}

	.cc-sun::before,
	.sc-sun::before,
	.rd-sun::before {
		content: '';
		position: absolute;
		inset: -0.95rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 199, 77, 0.65) 0 7deg,
			transparent 7deg 22.5deg
		);
		-webkit-mask: radial-gradient(circle, transparent 0 56%, #000 57%);
		mask: radial-gradient(circle, transparent 0 56%, #000 57%);
		animation: sy-sun-spin 22s linear infinite;
	}

	.sc-sun,
	.rd-sun {
		width: 2.8rem;
		height: 2.8rem;
		right: 1.3rem;
	}

	@keyframes sy-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.06);
		}
	}

	@keyframes sy-sun-spin {
		to {
			transform: rotate(360deg);
		}
	}

	.cc-rug {
		position: absolute;
		left: 50%;
		bottom: 0.5rem;
		width: 76%;
		height: 37%;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(
			ellipse at center,
			#ffe7cf 0 34%,
			#f6b69d 34% 56%,
			#ffe7cf 56% 74%,
			#f6b69d 74% 100%
		);
		border: 0.28rem solid #e39b80;
		box-shadow: 0 0.4rem 0.8rem rgba(120, 85, 45, 0.15);
		z-index: 1;
	}

	.cc-flower,
	.sc-flower {
		position: absolute;
		display: block;
		z-index: 2;
		pointer-events: none;
	}

	.cc-flower.f1 {
		left: 2.5%;
		top: 46%;
		width: 2.1rem;
	}

	.cc-flower.f2 {
		right: 3%;
		top: 49%;
		width: 1.9rem;
	}

	.cc-flower.f3 {
		left: 2.5%;
		bottom: 16%;
		width: 2.1rem;
	}

	.cc-block {
		position: absolute;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 0.35rem;
		z-index: 2;
		box-shadow:
			0 0.2rem 0 rgba(90, 55, 20, 0.18),
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.5);
	}

	.cc-block.b1 {
		left: 5%;
		bottom: 6%;
		background: #f5a623;
		transform: rotate(-8deg);
	}

	.cc-block.b2 {
		left: 11.5%;
		bottom: 5%;
		background: #5aa9e6;
		transform: rotate(6deg);
	}

	.cc-block.b3 {
		right: 6%;
		bottom: 7%;
		background: #e4574f;
		transform: rotate(-5deg);
	}

	.cc-top {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: clamp(0.6rem, 3vw, 1.4rem);
		padding: 0.4rem 0.2rem 0;
	}

	.cc-bunny {
		position: relative;
		flex: none;
		width: clamp(4.2rem, 16vw, 6rem);
	}

	.cc-bunny-face {
		display: block;
		width: 100%;
	}

	.cc-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}

	.cc-bunny-hands {
		position: absolute;
		right: -38%;
		bottom: -6%;
		width: 68%;
		transform: rotate(-8deg);
	}

	.cc-bunny.hop,
	.sc-bunny.hop {
		animation: sy-hop 560ms ease;
	}

	.cc-bunny.oops,
	.sc-bunny.oops {
		animation: sy-wobble 420ms ease;
	}

	.cc-word-card,
	.rd-word-card {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.1rem;
		min-width: 0;
		padding: 0.7rem 1.3rem 0.65rem;
		border-radius: 1.35rem;
		border: 3px solid #f0d9b3;
		background: linear-gradient(180deg, #fffdf7, #fff4e0);
		box-shadow:
			0 0.45rem 0 rgba(201, 160, 96, 0.35),
			0 0.7rem 1.2rem rgba(120, 85, 45, 0.12);
	}

	.cc-emoji,
	.rd-emoji,
	.sc-leaf-emoji {
		font-size: clamp(2.6rem, 8vw, 3.5rem);
		line-height: 1.08;
	}

	.cc-word-chunks {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: center;
		gap: 0.05rem 0.28rem;
		min-height: 2.5rem;
	}

	.cc-word,
	.rd-word {
		font-size: clamp(1.5rem, 5vw, 2.15rem);
		font-weight: 800;
		color: var(--ink);
		line-height: 1.15;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.cc-chunk {
		font-size: clamp(1.5rem, 5vw, 2.15rem);
		font-weight: 900;
		color: #b4631b;
		line-height: 1.15;
		animation: sy-pop 260ms cubic-bezier(0.2, 1.5, 0.4, 1) both;
	}

	.cc-dot {
		font-size: 1.6rem;
		font-weight: 900;
		color: #f5a623;
	}

	.cc-card-tag,
	.rd-card-tag,
	.sc-leaf-tag {
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #b07a3a;
	}

	.cc-beats {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-height: 3.3rem;
		padding: 0 0.2rem;
	}

	.cc-beat {
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.05rem;
		min-width: 3.1rem;
		padding: 0.18rem 0.4rem 0.2rem;
		border-radius: 0.85rem;
		border: 2px solid #ffd98a;
		background: rgba(255, 253, 247, 0.95);
		box-shadow: 0 3px 0 rgba(224, 172, 62, 0.55);
		animation: cc-beat-pop 280ms cubic-bezier(0.2, 1.5, 0.4, 1) both;
	}

	.cc-beat-hands {
		display: block;
		width: 1.9rem;
	}

	.cc-beat-word {
		font-size: 0.74rem;
		font-weight: 900;
		color: #b4631b;
		line-height: 1;
	}

	.cc-beats-idle {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.82rem;
		font-weight: 700;
		color: rgba(122, 74, 18, 0.75);
	}

	.cc-beats-hands {
		display: block;
		width: 1.7rem;
		opacity: 0.85;
	}

	@keyframes cc-beat-pop {
		from {
			transform: scale(0.3) translateY(0.6rem);
			opacity: 0;
		}
		70% {
			transform: scale(1.12);
			opacity: 1;
		}
		to {
			transform: scale(1) translateY(0);
			opacity: 1;
		}
	}

	.cc-burst {
		left: 58%;
		top: 33%;
	}

	.cc-pads,
	.rd-pads,
	.sc-cards {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.85rem;
		margin-top: auto;
		padding-top: 0.2rem;
	}

	.cc-pad {
		width: 5.5rem;
		height: 5rem;
		border-radius: 1.15rem;
		border: 3px solid #b97f36;
		background: linear-gradient(180deg, #f8d79c 0%, #e9b569 55%, #d79b4e 100%);
		box-shadow:
			0 6px 0 #a86f2a,
			inset 0 2px 0 rgba(255, 255, 255, 0.55);
		color: #5b3410;
		font-size: 2.25rem;
	}

	.cc-pad-rim {
		position: absolute;
		inset: 0.36rem;
		border-radius: 0.8rem;
		border: 2px dashed rgba(122, 74, 18, 0.34);
		pointer-events: none;
	}

	.cc-pad-num,
	.rd-pad-num,
	.sc-card-num {
		position: relative;
		line-height: 1;
	}

	.cc-pad:not(:disabled):active {
		transform: translateY(3px);
		box-shadow:
			0 3px 0 #a86f2a,
			inset 0 2px 0 rgba(255, 255, 255, 0.55);
	}

	.cc-pad.good {
		border-color: #4f9f4a;
		background: linear-gradient(180deg, #d9f5c8 0%, #a4dc98 55%, #8fd18b 100%);
		box-shadow:
			0 6px 0 #4f9f4a,
			0 0 0 4px rgba(143, 209, 139, 0.38),
			inset 0 2px 0 rgba(255, 255, 255, 0.6);
		color: #2c5b2a;
	}

	.cc-pad.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #ffd0c9 0%, #f6a39b 55%, #ef8b82 100%);
		box-shadow:
			0 6px 0 #b93a34,
			0 0 0 4px rgba(228, 87, 79, 0.28),
			inset 0 2px 0 rgba(255, 255, 255, 0.55);
		color: #7a231e;
		animation: sy-wobble 380ms ease;
	}

	/* ── B — Rhythm drum parade ────────────────────────────────────────────── */
	.rd-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #93d3ff 0%, #cdeeff 48%, #e8f7d8 48.5%, #cbeaa9 100%);
	}

	.rd-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 0;
	}

	.rd-hill.h1 {
		left: -12%;
		bottom: 20%;
		width: 62%;
		height: 38%;
		background: #a6dc8c;
	}

	.rd-hill.h2 {
		right: -16%;
		bottom: 20%;
		width: 70%;
		height: 44%;
		background: #8ed07e;
	}

	.rd-hill.h3 {
		left: 26%;
		bottom: 22%;
		width: 52%;
		height: 30%;
		background: #bfe8a4;
	}

	.rd-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 24%;
		background: linear-gradient(180deg, #9ed681, #7cc268);
		z-index: 1;
	}

	.rd-ground::before {
		content: '';
		position: absolute;
		left: 12%;
		right: 12%;
		top: -0.35rem;
		height: 0.9rem;
		border-radius: 50%;
		background: #f4e2b4;
		opacity: 0.7;
	}

	.rd-bunting {
		position: absolute;
		top: 0.45rem;
		left: 0.7rem;
		right: 0.7rem;
		z-index: 2;
		display: flex;
		justify-content: space-between;
		pointer-events: none;
	}

	.rd-bunting::before {
		content: '';
		position: absolute;
		top: 0.05rem;
		left: 0;
		right: 0;
		height: 0.8rem;
		border-top: 2px solid rgba(122, 74, 18, 0.35);
		border-radius: 50%;
	}

	.rd-flag {
		position: relative;
		width: 1rem;
		height: 1.2rem;
		background: var(--c, #e4574f);
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		transform: translateY(var(--drop, 0px));
		transform-origin: 50% 0;
		filter: drop-shadow(0 2px 1px rgba(90, 55, 20, 0.18));
		animation: rd-flag-sway 3.2s ease-in-out infinite;
		animation-delay: calc(var(--i, 0) * -0.22s);
	}

	@keyframes rd-flag-sway {
		0%,
		100% {
			transform: translateY(var(--drop, 0px)) rotate(-3deg);
		}
		50% {
			transform: translateY(var(--drop, 0px)) rotate(3deg);
		}
	}

	.rd-play {
		padding-top: 2.5rem;
	}

	.rd-top {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: center;
		gap: 0.6rem;
	}

	.rd-bunny {
		position: relative;
		justify-self: end;
		width: clamp(3.8rem, 12vw, 5rem);
		padding-top: 0.7rem;
	}

	.rd-hat {
		position: absolute;
		top: 0;
		left: 50%;
		transform: translateX(-50%);
		width: 62%;
		height: 1.1rem;
		border-radius: 0.45rem 0.45rem 0.2rem 0.2rem;
		background: linear-gradient(180deg, #ef6a5f, #d6453e);
		border: 2px solid #b93a34;
		z-index: 2;
		box-shadow: 0 2px 0 rgba(90, 55, 20, 0.15);
	}

	.rd-hat::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0.1rem;
		height: 0.22rem;
		background: #ffd66e;
	}

	.rd-bunny-face {
		display: block;
		width: 100%;
	}

	.rd-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}

	.rd-bunny.cheer {
		animation: rd-cheer 560ms ease;
	}

	.rd-bunny.oops {
		animation: sy-wobble 420ms ease;
	}

	@keyframes rd-cheer {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		30% {
			transform: translateY(-0.8rem) rotate(-6deg);
		}
		58% {
			transform: translateY(0) rotate(5deg);
		}
		78% {
			transform: translateY(-0.35rem) rotate(-3deg);
		}
	}

	.rd-word {
		font-size: clamp(1.4rem, 4.6vw, 2rem);
	}

	.rd-drum-wrap {
		justify-self: start;
	}

	.rd-drum {
		position: relative;
		width: clamp(5.6rem, 16vw, 8rem);
		aspect-ratio: 1.08;
	}

	.rd-drum-body {
		position: absolute;
		left: 6%;
		right: 6%;
		top: 17%;
		bottom: 11%;
		z-index: 1;
		border-radius: 12% / 24%;
		background: linear-gradient(
			90deg,
			#c43c35 0%,
			#e96a5f 22%,
			#ff968b 44%,
			#e4574f 68%,
			#b2352e 100%
		);
		box-shadow:
			inset 0 0 0 3px rgba(255, 255, 255, 0.16),
			inset 0 -0.4rem 0 rgba(80, 20, 15, 0.2);
		overflow: hidden;
	}

	.rd-drum-lace {
		position: absolute;
		left: 0;
		right: 0;
		top: 30%;
		bottom: 30%;
		background:
			repeating-linear-gradient(58deg, transparent 0 0.44rem, #ffd66e 0.44rem 0.6rem),
			repeating-linear-gradient(-58deg, transparent 0 0.44rem, #ffd66e 0.44rem 0.6rem);
		opacity: 0.92;
	}

	.rd-drum-base {
		position: absolute;
		left: 5%;
		right: 5%;
		bottom: 3%;
		height: 26%;
		z-index: 2;
		border-radius: 50%;
		background: linear-gradient(180deg, #f3dfb4, #d7b376);
		border: 3px solid #b97f36;
		box-shadow: 0 4px 0 rgba(90, 55, 20, 0.2);
	}

	.rd-drum-top {
		position: absolute;
		left: 2%;
		right: 2%;
		top: 2%;
		height: 36%;
		z-index: 3;
		border-radius: 50%;
		background: radial-gradient(ellipse at 50% 42%, #fffaf0 0 52%, #f1dfbd 74%, #e2c692 100%);
		border: 3px solid #c98a2c;
		box-shadow:
			inset 0 -5px 0 rgba(122, 74, 18, 0.12),
			0 3px 0 rgba(90, 55, 20, 0.18);
	}

	.rd-stick {
		position: absolute;
		top: -34%;
		width: 7%;
		height: 58%;
		z-index: 4;
		border-radius: 999px;
		background: linear-gradient(90deg, #efc182, #c98a45);
		transform-origin: 50% 100%;
		box-shadow: 0 2px 0 rgba(90, 55, 20, 0.18);
	}

	.rd-stick::before {
		content: '';
		position: absolute;
		top: -9%;
		left: 50%;
		transform: translateX(-50%);
		width: 190%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: #ffd66e;
		border: 2px solid #d9a033;
	}

	.rd-stick.l {
		left: 28%;
		transform: rotate(-34deg);
	}

	.rd-stick.r {
		right: 28%;
		transform: rotate(34deg);
	}

	.rd-drum.hit {
		animation: rd-drum-bounce 200ms ease-in-out infinite;
	}

	.rd-drum.hit .rd-stick.l {
		animation: rd-stick-l 200ms ease-in-out infinite;
	}

	.rd-drum.hit .rd-stick.r {
		animation: rd-stick-r 200ms ease-in-out infinite;
	}

	@keyframes rd-drum-bounce {
		0%,
		100% {
			transform: translateY(0) scale(1, 1);
		}
		45% {
			transform: translateY(-0.5rem) scale(1.04, 0.96);
		}
	}

	@keyframes rd-stick-l {
		0%,
		100% {
			transform: rotate(-52deg);
		}
		45% {
			transform: rotate(-22deg);
		}
	}

	@keyframes rd-stick-r {
		0%,
		100% {
			transform: rotate(52deg);
		}
		45% {
			transform: rotate(22deg);
		}
	}

	.rd-ring {
		position: absolute;
		left: 50%;
		top: 44%;
		width: 74%;
		aspect-ratio: 1;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		border: 3px solid rgba(245, 166, 35, 0.75);
		pointer-events: none;
		z-index: 5;
		animation: rd-ring 340ms ease-out forwards;
	}

	@keyframes rd-ring {
		from {
			transform: translate(-50%, -50%) scale(0.55);
			opacity: 0.95;
		}
		to {
			transform: translate(-50%, -50%) scale(1.55);
			opacity: 0;
		}
	}

	.rd-ribbon-wrap {
		display: flex;
		justify-content: center;
		padding: 0.7rem 0.6rem 0.25rem;
	}

	.rd-ribbon {
		position: relative;
		isolation: isolate;
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-width: min(100%, 13rem);
		max-width: 100%;
		min-height: 3.4rem;
		padding: 0.4rem 1.5rem;
		border-radius: 0.85rem;
		border: 2.5px solid #d9a033;
		background: linear-gradient(180deg, #ffe49a, #ffd05c);
		box-shadow:
			0 5px 0 #c58c28,
			inset 0 0 0 3px rgba(255, 255, 255, 0.35);
		box-sizing: border-box;
	}

	.rd-ribbon::before,
	.rd-ribbon::after {
		content: '';
		position: absolute;
		top: 0.5rem;
		width: 1.25rem;
		height: 1.7rem;
		background: #f0b53f;
		z-index: -1;
	}

	.rd-ribbon::before {
		left: -0.85rem;
		clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%, 42% 50%);
	}

	.rd-ribbon::after {
		right: -0.85rem;
		clip-path: polygon(0 0, 100% 0, 58% 50%, 100% 100%, 0 100%);
	}

	.rd-stamp {
		--rot: -2deg;
		display: inline-grid;
		place-items: center;
		min-width: 2rem;
		padding: 0.12rem 0.6rem;
		border-radius: 0.55rem;
		border: 2px solid #c98a2c;
		background: #fffdf7;
		color: #7a4a12;
		font-size: clamp(1.1rem, 4vw, 1.5rem);
		font-weight: 900;
		line-height: 1.15;
		box-shadow: 0 3px 0 #c98a2c;
		animation: rd-stamp-in 280ms cubic-bezier(0.2, 1.5, 0.4, 1) both;
	}

	.rd-stamp:nth-child(even) {
		--rot: 2deg;
	}

	@keyframes rd-stamp-in {
		0% {
			transform: scale(1.9) rotate(calc(var(--rot) - 8deg));
			opacity: 0;
		}
		60% {
			transform: scale(0.92) rotate(var(--rot));
			opacity: 1;
		}
		100% {
			transform: scale(1) rotate(var(--rot));
			opacity: 1;
		}
	}

	.rd-ribbon-hint {
		font-size: 1.7rem;
		font-weight: 900;
		color: rgba(122, 74, 18, 0.45);
		line-height: 1;
	}

	.rd-burst {
		left: 50%;
		top: 34%;
	}

	.rd-pad {
		width: 5.4rem;
		height: 5.4rem;
		border-radius: 50%;
		border: 4px solid #d98a2b;
		background: radial-gradient(circle at 50% 36%, #fffaf0 0 52%, #f6e3bb 72%, #e7c78f 100%);
		box-shadow:
			0 6px 0 #b97f36,
			inset 0 0 0 3px #fff;
		color: #8a4f12;
		font-size: 2.3rem;
	}

	.rd-pad-lace {
		position: absolute;
		inset: 0.3rem;
		border-radius: 50%;
		border: 2px dashed rgba(180, 120, 40, 0.45);
		pointer-events: none;
	}

	.rd-pad:not(:disabled):active {
		transform: translateY(3px);
		box-shadow:
			0 3px 0 #b97f36,
			inset 0 0 0 3px #fff;
	}

	.rd-pad.good {
		border-color: #4f9f4a;
		background: radial-gradient(circle at 50% 36%, #f4fff1 0 52%, #c5eebb 72%, #9fda96 100%);
		box-shadow:
			0 6px 0 #4f9f4a,
			0 0 0 4px rgba(143, 209, 139, 0.38),
			inset 0 0 0 3px #fff;
		color: #2c5b2a;
	}

	.rd-pad.wrong {
		border-color: #e4574f;
		background: radial-gradient(circle at 50% 36%, #fff1ee 0 52%, #f9b3ab 72%, #ef8b82 100%);
		box-shadow:
			0 6px 0 #b93a34,
			0 0 0 4px rgba(228, 87, 79, 0.28),
			inset 0 0 0 3px #fff;
		color: #7a231e;
		animation: sy-wobble 380ms ease;
	}

	/* ── C — Syllable caterpillar ──────────────────────────────────────────── */
	.sc-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #a6dcff 0%, #d2efff 46%, #eaf8d6 46.5%, #cdeba9 100%);
	}

	.sc-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 0;
	}

	.sc-hill.h1 {
		left: -10%;
		bottom: 24%;
		width: 58%;
		height: 34%;
		background: #a6dc8c;
	}

	.sc-hill.h2 {
		right: -12%;
		bottom: 24%;
		width: 66%;
		height: 40%;
		background: #8ed07e;
	}

	.sc-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 28%;
		background: linear-gradient(180deg, #9fd782, #79bf66);
		z-index: 1;
	}

	.sc-flower.f1 {
		left: 3%;
		bottom: 5%;
		width: 2.3rem;
	}

	.sc-flower.f2 {
		right: 4%;
		bottom: 6%;
		width: 2.1rem;
	}

	.sc-flower.f3 {
		left: 11%;
		top: 44%;
		width: 1.9rem;
	}

	.sc-flower.f4 {
		right: 8%;
		top: 47%;
		width: 1.8rem;
	}

	.sc-bush {
		position: absolute;
		bottom: 20%;
		width: 5.5rem;
		height: 2.6rem;
		border-radius: 999px 999px 0 0;
		background: #6fbe62;
		z-index: 0;
		box-shadow: inset 0 0.3rem 0 rgba(255, 255, 255, 0.18);
	}

	.sc-bush.b1 {
		left: -1.2rem;
	}

	.sc-bush.b2 {
		right: -1.4rem;
		width: 6rem;
		height: 3rem;
		background: #63b258;
	}

	.sc-play {
		padding: 1rem 0.9rem 1.15rem;
	}

	.sc-top {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: clamp(0.5rem, 3vw, 1.2rem);
		padding: 0.35rem 0.2rem 0;
	}

	.sc-leaf-card {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.05rem;
		min-width: 0;
		padding: 0.55rem 1.5rem;
		border-radius: 1.2rem 2.8rem 1.2rem 2.8rem;
		border: 3px solid #5aa957;
		background: linear-gradient(140deg, #e9f9d2 0%, #b9e59f 48%, #8fd27f 100%);
		box-shadow:
			0 0.45rem 0 rgba(79, 159, 74, 0.45),
			0 0.7rem 1.1rem rgba(60, 110, 50, 0.16);
	}

	.sc-leaf-card::before {
		content: '';
		position: absolute;
		inset: 0.36rem;
		border-radius: 0.9rem 2.2rem 0.9rem 2.2rem;
		border: 2px dashed rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}

	.sc-leaf-word {
		font-size: clamp(1.35rem, 4.6vw, 2rem);
		font-weight: 900;
		color: #2f5d33;
		line-height: 1.15;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.sc-leaf-tag {
		color: #4f8a4c;
	}

	.sc-bunny {
		flex: none;
		width: clamp(3.5rem, 12vw, 4.8rem);
	}

	.sc-bunny :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}

	.sc-cat-zone {
		position: relative;
		isolation: isolate;
		display: grid;
		place-items: center;
		padding: 1.9rem 0.1rem 1rem;
		min-height: 8.6rem;
	}

	.sc-cat-zone::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0.5rem;
		width: 76%;
		height: 1.1rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: rgba(50, 105, 45, 0.18);
		filter: blur(2px);
		z-index: -1;
	}

	.sc-cat {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.16rem;
		width: 100%;
		max-width: 28rem;
	}

	.sc-head {
		position: relative;
		flex: none;
		width: clamp(3rem, 11vw, 4.3rem);
		height: clamp(3rem, 11vw, 4.3rem);
		border-radius: 50%;
		border: 3px solid #4f9f4a;
		background: radial-gradient(circle at 38% 32%, #d6f5b9, #96d883 62%, #74c267);
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.4),
			0 4px 0 rgba(79, 159, 74, 0.35);
		z-index: 2;
	}

	.sc-antenna {
		position: absolute;
		top: -0.95rem;
		width: 0.2rem;
		height: 1rem;
		border-radius: 999px;
		background: #4f9f4a;
		transform-origin: 50% 100%;
	}

	.sc-antenna::before {
		content: '';
		position: absolute;
		top: -0.3rem;
		left: 50%;
		width: 0.55rem;
		height: 0.55rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #d98a2b;
	}

	.sc-antenna.a1 {
		left: 26%;
		transform: rotate(-18deg);
		animation: sc-antenna-wiggle 2.4s ease-in-out infinite;
	}

	.sc-antenna.a2 {
		right: 26%;
		transform: rotate(18deg);
		animation: sc-antenna-wiggle 2.4s ease-in-out infinite reverse;
	}

	@keyframes sc-antenna-wiggle {
		0%,
		100% {
			rotate: -6deg;
		}
		50% {
			rotate: 6deg;
		}
	}

	.sc-eye {
		position: absolute;
		top: 35%;
		width: 0.5rem;
		height: 0.6rem;
		border-radius: 50%;
		background: #3d2a24;
	}

	.sc-eye::after {
		content: '';
		position: absolute;
		top: 0.08rem;
		left: 0.1rem;
		width: 0.17rem;
		height: 0.17rem;
		border-radius: 50%;
		background: #fff;
	}

	.sc-eye.e1 {
		left: 27%;
	}

	.sc-eye.e2 {
		right: 27%;
	}

	.sc-cheek {
		position: absolute;
		top: 54%;
		width: 0.62rem;
		height: 0.4rem;
		border-radius: 50%;
		background: rgba(244, 163, 163, 0.8);
	}

	.sc-cheek.c1 {
		left: 11%;
	}

	.sc-cheek.c2 {
		right: 11%;
	}

	.sc-smile {
		position: absolute;
		left: 50%;
		top: 53%;
		width: 1.05rem;
		height: 0.6rem;
		transform: translateX(-50%);
		border: 2.5px solid #3d2a24;
		border-top: none;
		border-radius: 0 0 999px 999px;
	}

	.sc-seg {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		max-width: 4.5rem;
		height: clamp(2.45rem, 9vw, 3.5rem);
		display: grid;
		place-items: center;
		border-radius: 999px;
		border: 2.5px solid #4f9f4a;
		background: linear-gradient(180deg, #c3eaa9 0%, #8fd47c 62%, #79c46b 100%);
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.42),
			0 4px 0 rgba(79, 159, 74, 0.35);
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.sc-seg.lit {
		border-color: #e0a12c;
		background: linear-gradient(180deg, #fff3b5 0%, #ffd66e 60%, #f7b733 100%);
		box-shadow:
			0 0 0 4px rgba(255, 214, 110, 0.42),
			inset 0 3px 0 rgba(255, 255, 255, 0.55),
			0 4px 0 #c98a2c;
		animation: sc-seg-pop 260ms cubic-bezier(0.2, 1.5, 0.4, 1) both;
	}

	.sc-seg-text {
		display: block;
		max-width: 100%;
		overflow: hidden;
		padding: 0 0.15rem;
		font-size: clamp(0.66rem, 2.6vw, 1rem);
		font-weight: 900;
		line-height: 1;
		color: #6b3c0c;
		white-space: nowrap;
	}

	.sc-foot {
		position: absolute;
		left: 50%;
		bottom: -0.42rem;
		width: 0.55rem;
		height: 0.34rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #4f9f4a;
		opacity: 0.65;
	}

	.sc-seg.lit .sc-foot {
		background: #c98a2c;
		opacity: 0.9;
	}

	@keyframes sc-seg-pop {
		0% {
			transform: scale(0.7);
		}
		65% {
			transform: scale(1.1);
		}
		100% {
			transform: scale(1);
		}
	}

	.sc-tail {
		flex: none;
		width: 0.7rem;
		height: 1.1rem;
		margin-left: -0.28rem;
		border-radius: 0 999px 999px 0;
		border: 2.5px solid #4f9f4a;
		border-left: none;
		background: #8fd47c;
	}

	.sc-cat.glowing .sc-head {
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.4),
			0 4px 0 rgba(79, 159, 74, 0.35),
			0 0 1.1rem rgba(255, 214, 110, 0.65);
	}

	.sc-burst {
		left: 50%;
		top: 52%;
	}

	.sc-card {
		width: 5.1rem;
		height: 5.1rem;
		border-radius: 1.1rem 2rem 1.1rem 2rem;
		border: 3px solid #c98a45;
		background: linear-gradient(155deg, #fff5da 0%, #f4dcab 52%, #e8c68d 100%);
		box-shadow:
			0 6px 0 #b97f36,
			inset 0 2px 0 rgba(255, 255, 255, 0.6);
		color: #6b3c0c;
		font-size: 2.25rem;
	}

	.sc-card-leaf {
		position: absolute;
		top: 0.42rem;
		right: 0.5rem;
		width: 0.85rem;
		height: 0.5rem;
		border-radius: 0 999px 0 999px;
		background: #7cc96f;
		transform: rotate(-22deg);
		opacity: 0.9;
	}

	.sc-card:not(:disabled):active {
		transform: translateY(3px);
		box-shadow:
			0 3px 0 #b97f36,
			inset 0 2px 0 rgba(255, 255, 255, 0.6);
	}

	.sc-card.good {
		border-color: #4f9f4a;
		background: linear-gradient(155deg, #f3fff0, #b9e9ae 55%, #93d68b);
		box-shadow:
			0 6px 0 #4f9f4a,
			0 0 0 4px rgba(143, 209, 139, 0.38),
			inset 0 2px 0 rgba(255, 255, 255, 0.6);
		color: #2c5b2a;
	}

	.sc-card.good .sc-card-leaf {
		background: #4f9a52;
	}

	.sc-card.wrong {
		border-color: #e4574f;
		background: linear-gradient(155deg, #fff0ed, #f7b3ab 55%, #ef9088);
		box-shadow:
			0 6px 0 #b93a34,
			0 0 0 4px rgba(228, 87, 79, 0.28),
			inset 0 2px 0 rgba(255, 255, 255, 0.55);
		color: #7a231e;
		animation: sy-wobble 380ms ease;
	}

	/* ── Tray ──────────────────────────────────────────────────────────────── */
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

	/* ── Dev-only floating switcher ────────────────────────────────────────── */
	.proto-switcher {
		position: fixed;
		left: 50%;
		bottom: 0.8rem;
		transform: translateX(-50%);
		z-index: 70;
		display: flex;
		align-items: center;
		gap: 0.45rem;
		max-width: calc(100vw - 1rem);
		padding: 0.3rem 0.4rem;
		border-radius: 999px;
		border: 1.5px solid #e6cfa8;
		background: rgba(255, 251, 242, 0.96);
		box-shadow: 0 0.35rem 0.9rem rgba(90, 60, 25, 0.22);
		backdrop-filter: blur(6px);
		box-sizing: border-box;
	}

	.proto-switcher-arrow {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		border: 2px solid #e8c98d;
		background: #fff3d6;
		color: #7a4a12;
		font: inherit;
		font-size: 1.15rem;
		font-weight: 900;
		line-height: 1;
		cursor: pointer;
		transition:
			background 140ms ease,
			transform 140ms ease;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.proto-switcher-arrow:hover {
		background: #ffe6b0;
		transform: translateY(-1px);
	}

	.proto-switcher-arrow:active {
		transform: translateY(1px);
	}

	.proto-switcher-label {
		min-width: 0;
		padding: 0 0.25rem;
		font-size: 0.78rem;
		font-weight: 700;
		color: #6b4a22;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.proto-switcher-label strong {
		display: inline-grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
		margin-right: 0.1rem;
		border-radius: 50%;
		background: #f5a623;
		color: #fff;
		font-size: 0.78rem;
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 900px) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}

		.proto-state {
			position: static;
		}

		.proto-state dl {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.3rem 0.9rem;
		}
	}

	@media (max-width: 680px) {
		.proto-banner {
			padding: 0.9rem 1rem;
		}

		.proto-banner h1 {
			font-size: 1.4rem;
		}

		.proto-tabs {
			grid-template-columns: 1fr;
			gap: 0.45rem;
		}

		.proto-tab {
			padding: 0.5rem 0.65rem;
		}

		.proto-play-card {
			padding: 0.9rem 0.5rem 0.8rem;
		}

		.proto-title {
			font-size: 1.5rem;
		}

		.proto-sub {
			font-size: 0.8rem;
			margin-bottom: 0.55rem;
		}

		.cc-stage,
		.rd-stage,
		.sc-stage {
			min-height: 27.5rem;
			border-radius: 1.2rem;
		}

		.cc-play,
		.rd-play,
		.sc-play {
			gap: 0.6rem;
			padding: 0.75rem 0.5rem 0.85rem;
		}

		.rd-play {
			padding-top: 2.35rem;
		}

		.cc-word-card,
		.rd-word-card {
			padding: 0.5rem 0.85rem;
			border-radius: 1.1rem;
		}

		.cc-bunny {
			width: clamp(3.4rem, 15vw, 4.6rem);
		}

		.cc-bunny-hands {
			right: -30%;
			bottom: -10%;
			width: 62%;
		}

		.cc-beats {
			min-height: 2.9rem;
			gap: 0.32rem;
		}

		.cc-beat {
			min-width: 2.55rem;
			padding: 0.12rem 0.28rem 0.15rem;
		}

		.cc-beat-hands {
			width: 1.5rem;
		}

		.cc-beat-word {
			font-size: 0.64rem;
		}

		.cc-pads,
		.rd-pads,
		.sc-cards {
			gap: 0.6rem;
		}

		.cc-pad {
			width: 4.4rem;
			height: 4.2rem;
			font-size: 1.9rem;
			border-radius: 1rem;
		}

		.rd-top {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			grid-template-areas:
				'card card'
				'bunny drum';
			gap: 0.15rem 0.5rem;
		}

		.rd-word-card {
			grid-area: card;
			justify-self: center;
			max-width: 100%;
		}

		.rd-bunny {
			grid-area: bunny;
			justify-self: end;
			width: 3.6rem;
		}

		.rd-drum-wrap {
			grid-area: drum;
			justify-self: start;
		}

		.rd-drum {
			width: 5.4rem;
		}

		.rd-bunting {
			left: 0.35rem;
			right: 0.35rem;
		}

		.rd-flag {
			width: 0.72rem;
			height: 0.9rem;
		}

		.rd-ribbon {
			min-height: 3rem;
			padding: 0.35rem 1.25rem;
		}

		.rd-pad {
			width: 4.5rem;
			height: 4.5rem;
			font-size: 1.95rem;
		}

		.sc-leaf-card {
			padding: 0.45rem 1.05rem;
			border-radius: 1rem 2.2rem 1rem 2.2rem;
		}

		.sc-bunny {
			width: 3.3rem;
		}

		.sc-cat-zone {
			padding: 1.6rem 0 0.8rem;
			min-height: 7.4rem;
		}

		.sc-cat {
			gap: 0.1rem;
		}

		.sc-seg {
			border-width: 2px;
		}

		.sc-card {
			width: 4.4rem;
			height: 4.4rem;
			font-size: 1.95rem;
		}

		.sc-flower.f3,
		.sc-flower.f4 {
			display: none;
		}

		.proto-tray {
			padding: 0.85rem 0.8rem 0.9rem;
		}

		.cue-grid {
			gap: 0.4rem;
		}

		.cue-item figcaption {
			font-size: 0.56rem;
		}

		.proto-done {
			padding: 0.8rem 0.8rem 0.95rem;
		}

		.sy-win-art {
			width: 9.8rem;
			padding: 0.3rem 0.4rem;
		}

		.sy-win-cue {
			width: 3.7rem;
			height: 3.7rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.proto-done p {
			font-size: 0.9rem;
		}

		.sy-win-stars {
			font-size: 1.8rem;
			margin-bottom: 0.55rem;
		}

		.proto-switcher {
			bottom: 0.55rem;
			font-size: 0.74rem;
		}

		.proto-switcher-label {
			font-size: 0.72rem;
		}
	}

	@media (max-width: 370px) {
		.proto-switcher-label {
			max-width: 11.5rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell :where(*),
		.proto-shell :where(*)::before,
		.proto-shell :where(*)::after,
		.proto-switcher :where(*) {
			animation: none !important;
			transition: none !important;
		}

		.sy-burst,
		.sy-spark {
			display: none !important;
		}

		.proto-tab:hover,
		.proto-switcher-arrow:hover,
		.sy-option:not(:disabled):hover {
			transform: none !important;
		}
	}
</style>
