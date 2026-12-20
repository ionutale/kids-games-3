<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Compare numbers redesign, round 1 (3 mechanics).
	 * All three mechanics solve the same four demo boards (levels 1, 4, 7, 10)
	 * and reuse only the 10 approved shared realistic fruit.* stickers (plus the
	 * shared realistic bunny face.happy in A):
	 *   A Bunny's see-saw meadow — tap the bigger/smaller number card; the see-saw dips to the bigger side.
	 *   B Hungry crocodile river — tap the bigger/smaller number fish; the croc aims at the bigger fish.
	 *   C Snail garden race — tap the bigger/smaller number snail; it slides toward the finish.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanicKey
	} from '#lib/compare-numbers-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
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
	const FLOWERS = [0, 1, 2, 3];
	const BUTTERFLIES = [0, 1];
	const SHIMMERS = [0, 1, 2, 3];
	const REEDS = [0, 1, 2];
	const LILIES = [0, 1, 2];
	const DROPS = [0, 1, 2];

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const prefix = $derived(iteration === 'A' ? 'ss' : iteration === 'B' ? 'cr' : 'sn');
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/compare-numbers', { locale }));

	const goal = $derived(m.cmp_desc());
	const promptBigger = $derived(m.cmp_prompt_lead() + m.cmp_prompt_bigger() + m.cmp_prompt_tail());
	const promptSmaller = $derived(
		m.cmp_prompt_lead() + m.cmp_prompt_smaller() + m.cmp_prompt_tail()
	);
	const hintBigger = $derived(m.cmp_hint_bigger());
	const hintSmaller = $derived(m.cmp_hint_smaller());

	let alive = true;
	function makeTimers() {
		const timers = new Set<ReturnType<typeof setTimeout>>();
		return {
			later(ms: number, fn: () => void): void {
				const timer = setTimeout(() => {
					timers.delete(timer);
					if (!alive) return;
					fn();
				}, ms);
				timers.add(timer);
			},
			clear(): void {
				for (const timer of timers) clearTimeout(timer);
				timers.clear();
			}
		};
	}
	const timers = makeTimers();

	// ── Shared game state (one active iteration; switching resets fresh) ────
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrong = $state<number | null>(null);
	let right = $state<number | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct' && right !== null);
	const biggerSide = $derived<'left' | 'right'>(current.left > current.right ? 'left' : 'right');
	const chosenSide = $derived<'left' | 'right'>(right === current.left ? 'left' : 'right');
	const other = $derived(current.left === current.answer ? current.right : current.left);
	const promptText = $derived(current.ask === 'smaller' ? promptSmaller : promptBigger);

	function resetBoardState(): void {
		feedback = null;
		wrong = null;
		right = null;
	}
	function start(): void {
		timers.clear();
		board = 0;
		pips = [false, false, false];
		done = false;
		misses = 0;
		resetBoardState();
	}
	function finishBoard(): void {
		if (board < TOTAL_HONEY_PIPS) {
			pips = pips.map((filled, index) => (index === board ? true : filled));
		}
		if (board + 1 >= TOTAL_DEMO_BOARDS) {
			resetBoardState();
			done = true;
		} else {
			board += 1;
			resetBoardState();
		}
	}
	function pick(value: number): void {
		if (!alive || done || feedback !== null) return;
		if (value !== current.left && value !== current.right) return;
		if (value === current.answer) {
			right = value;
			wrong = null;
			feedback = 'correct';
			timers.later(ADVANCE_MS, finishBoard);
		} else {
			right = null;
			wrong = value;
			feedback = 'wrong';
			misses += 1;
			timers.later(WRONG_MS, () => {
				feedback = null;
				wrong = null;
			});
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	const ITERATION_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			timers.clear();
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
	function resetActive(): void {
		start();
	}

	onDestroy(() => {
		alive = false;
		timers.clear();
	});

	const helper = $derived.by(() => {
		if (correct && right !== null) {
			return `Yes! ${current.answer} is ${current.ask} than ${other}.`;
		}
		const askBigger = current.ask === 'bigger';
		if (iteration === 'A') {
			return askBigger
				? 'Look at both numbers. Tap the bigger one — the see-saw tips toward it!'
				: 'Look at both numbers. Tap the smaller one — the see-saw still tips toward the bigger one!';
		}
		if (iteration === 'B') {
			return askBigger
				? 'Look at both numbers. Tap the bigger fish — the hungry crocodile chomps toward it!'
				: 'Look at both numbers. Tap the smaller fish — the crocodile still turns toward the bigger one!';
		}
		return askBigger
			? 'Look at both numbers. Tap the bigger snail — cheer it to the finish!'
			: 'Look at both numbers. Tap the smaller snail — cheer it to the finish!';
	});

	const statePanel = $derived.by(() => {
		let choice = '—';
		let result: 'idle' | 'correct' | 'wrong' | 'done' = 'idle';
		if (done) {
			result = 'done';
		} else if (feedback === 'correct' && right !== null) {
			result = 'correct';
			choice = `Picked ${right} ✓`;
		} else if (feedback === 'wrong' && wrong !== null) {
			result = 'wrong';
			choice = `Picked ${wrong} · not ${current.ask}`;
		}
		const progress = done ? '—' : feedback === 'correct' ? '1 / 1' : '0 / 1';
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done ? '—' : `${current.left} ? ${current.right}`,
			progress,
			choice,
			result,
			misses
		};
	});
	const progressLabel = $derived(iteration === 'C' ? 'Raced' : 'Picked');
</script>

{#snippet pipsBlock(p: string)}
	<div class="cmp-pips {p}-pips" aria-hidden="true">
		{#each pips as filled, index (index)}
			<span class="cmp-pip {p}-pip" class:full={filled}></span>
		{/each}
	</div>
{/snippet}

{#snippet burst(p: string, side: 'left' | 'right')}
	{#if correct && right !== null}
		<span class="cmp-burst {p}-burst {side}" aria-hidden="true">
			{#each SPARKS as spark, index (index)}
				<i
					class="cmp-spark {p}-spark"
					style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
				></i>
			{/each}
		</span>
	{/if}
{/snippet}

<svelte:head>
	<title>Lumi — Compare numbers redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Compare numbers — mechanics</h1>
		<p>
			Learning goal: <strong>{goal}</strong> Existing game: kind <code>choice</code> with native
			<code>numberCard</code>; prompt composed from <code>cmp_prompt_lead</code> +
			<code>cmp_prompt_bigger</code>/<code>cmp_prompt_smaller</code> + <code>cmp_prompt_tail</code>
			( <strong class="proto-prompt" data-prompt="bigger">“{promptBigger}”</strong> /
			<strong class="proto-prompt" data-prompt="smaller">“{promptSmaller}”</strong> ) with hints
			<code>cmp_hint_bigger</code> (
			<strong class="proto-hint" data-hint="bigger">“{hintBigger}”</strong> ) and
			<code>cmp_hint_smaller</code> (
			<strong class="proto-hint" data-hint="smaller">“{hintSmaller}”</strong> ). Four demo boards
			mirror the level ladder (levels 1, 4, 7, 10): {#each DEMO_BOARDS as b, index (b.id)}{index > 0
					? '; '
					: ''}Board {b.id} Level {b.level} / ask {b.ask} / {b.left} vs {b.right} → answer {b.answer}
				/ “{b.prompt}”{/each}. In every mechanic the two numbers are the stars as huge clear
			numerals, and the child taps the bigger or smaller one:
			<strong>A Bunny's see-saw meadow</strong>
			— a sunny playground meadow with sky, sun, two drifting clouds, hills, grass, flowers, butterflies
			and a picket fence; a chunky wooden see-saw with a honey/red plank balanced on a triangular fulcrum
			carries two big cream/honey seat cards with huge numerals and the shared realistic bunny
			<code>face.happy</code>
			referees beside it. Tap the card with the bigger (or smaller) number: the right card greens, bursts
			6 sparks and the plank tips down toward the bigger number (even when smaller is asked, the smaller
			card still flips green ✓ while the plank dips to the bigger side); a wrong card gets a coral shake
			and the see-saw jiggles.
			<strong>B Hungry crocodile river</strong> — a sunny riverbank with sky, sun, two drifting
			clouds, hills, grassy bank, blue river with shimmer streaks, reeds, lily pads and rocks; two
			floating CSS wooden number fish bob left and right while a friendly CSS crocodile head pokes
			out of the water in the middle with an opening mouth. Tap the fish with the bigger (or
			smaller) number: the right fish glows green, wiggles and bursts 6 sparks as the crocodile
			swings its open mouth toward the bigger fish; a wrong fish wobbles coral with little splash
			drops. <strong>C Snail garden race</strong> — a sunny garden path with sky, sun, two clouds,
			hills, flowers, grass, a starting line and a finish flag/flower; two big cute CSS snails carry
			huge numerals on spiral shells in two lanes. Tap the bigger (or smaller) number snail: the
			chosen snail glows green, slides forward along its lane toward the finish with a happy bounce
			and bursts 6 sparks; a wrong snail wobbles coral and stays at the start. Every right answer
			gives localized
			<code>correctTap</code> in green, 6 sparks, a green helper (“Yes! 4 is bigger than 2.”), a
			1040 ms hold while the honey pip waits, then advances; every wrong answer shows localized
			<code>tryAgain</code>
			“Try again!” with a 900 ms lock (both number options disabled and ignored, no fail state, misses
			counted). The 4th board win shows three stars, realistic apple + watermelon art in a dashed wooden
			frame, Confetti and Play again. Shared art only: the 10 approved shared realistic
			<code>fruit.*</code>
			stickers and the shared realistic bunny <code>face.happy</code> in A — no new stickers, art keys
			or messages.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Compare numbers round 1 mechanics">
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
			{#if done}
				<div class="proto-done" data-iteration={iteration}>
					<Confetti />
					<div class="cmp-win-art {prefix}-win-art" aria-hidden="true">
						<span class="cmp-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="cmp-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{active.doneTitle}</h2>
					<p>{active.doneSubtitle}</p>
					<div class="cmp-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					<button class="btn" type="button" onclick={start}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.cmp_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<p class="cmp-ask" data-ask={current.ask}>{promptText}</p>
				<p class="cmp-helper {prefix}-helper" class:good={correct}>{helper}</p>
				{@render pipsBlock(prefix)}

				{#if iteration === 'A'}
					<div
						class="cmp-stage ss-stage"
						data-iteration="A"
						data-board={board + 1}
						data-feedback={feedback ?? ''}
						data-tipped={correct ? biggerSide : ''}
					>
						<span class="ss-sky" aria-hidden="true"></span>
						<span class="ss-sun" aria-hidden="true"></span>
						<span class="ss-cloud c1" aria-hidden="true"></span>
						<span class="ss-cloud c2" aria-hidden="true"></span>
						<span class="ss-hill back" aria-hidden="true"></span>
						<span class="ss-hill front" aria-hidden="true"></span>
						<span class="ss-meadow" aria-hidden="true"></span>
						<span class="ss-fence" aria-hidden="true"></span>
						<span class="ss-flowers" aria-hidden="true">
							{#each FLOWERS as i (i)}<i class="ss-flower f{i + 1}"></i>{/each}
						</span>
						{#each BUTTERFLIES as i (i)}
							<i class="ss-butterfly b{i + 1}" aria-hidden="true"></i>
						{/each}
						<span
							class="ss-bunny"
							class:hop={correct}
							class:oops={feedback === 'wrong'}
							role="img"
							aria-label="Bunny"
						>
							<BunnyFace emotion="happy" i={2} />
						</span>
						{#key board}
							<div
								class="ss-seesaw"
								class:tip-left={correct && biggerSide === 'left'}
								class:tip-right={correct && biggerSide === 'right'}
								class:wobble={feedback === 'wrong'}
							>
								<span class="ss-shadow" aria-hidden="true"></span>
								<div class="ss-plank">
									<span class="ss-plank-stripe" aria-hidden="true"></span>
									<button
										class="ss-card left"
										class:good={correct && right === current.left}
										class:wrong={feedback === 'wrong' && wrong === current.left}
										data-side="left"
										data-value={current.left}
										type="button"
										disabled={done || feedback !== null}
										aria-label={String(current.left)}
										onclick={() => pick(current.left)}
									>
										<span class="ss-num" class:two={current.left > 9}>{current.left}</span>
									</button>
									<button
										class="ss-card right"
										class:good={correct && right === current.right}
										class:wrong={feedback === 'wrong' && wrong === current.right}
										data-side="right"
										data-value={current.right}
										type="button"
										disabled={done || feedback !== null}
										aria-label={String(current.right)}
										onclick={() => pick(current.right)}
									>
										<span class="ss-num" class:two={current.right > 9}>{current.right}</span>
									</button>
								</div>
								<div class="ss-fulcrum" aria-hidden="true"></div>
							</div>
						{/key}
						{@render burst('ss', chosenSide)}
					</div>
				{:else if iteration === 'B'}
					<div
						class="cmp-stage cr-stage"
						data-iteration="B"
						data-board={board + 1}
						data-feedback={feedback ?? ''}
						data-croc-aim={correct ? biggerSide : 'none'}
					>
						<span class="cr-sky" aria-hidden="true"></span>
						<span class="cr-sun" aria-hidden="true"></span>
						<span class="cr-cloud c1" aria-hidden="true"></span>
						<span class="cr-cloud c2" aria-hidden="true"></span>
						<span class="cr-hill back" aria-hidden="true"></span>
						<span class="cr-hill front" aria-hidden="true"></span>
						<span class="cr-bank" aria-hidden="true"></span>
						<span class="cr-river" aria-hidden="true"></span>
						<span class="cr-shimmers" aria-hidden="true">
							{#each SHIMMERS as i (i)}<i class="cr-shine s{i + 1}"></i>{/each}
						</span>
						<span class="cr-reeds left" aria-hidden="true">
							{#each REEDS as i (i)}<i></i>{/each}
						</span>
						<span class="cr-reeds right" aria-hidden="true">
							{#each REEDS as i (i)}<i></i>{/each}
						</span>
						<span class="cr-lilies" aria-hidden="true">
							{#each LILIES as i (i)}<i class="cr-lily l{i + 1}"></i>{/each}
						</span>
						<span class="cr-rock r1" aria-hidden="true"></span>
						<span class="cr-rock r2" aria-hidden="true"></span>
						<span class="cr-ripple" aria-hidden="true"></span>
						{#key board}
							<div
								class="cr-croc"
								class:aim-left={correct && biggerSide === 'left'}
								class:aim-right={correct && biggerSide === 'right'}
								class:open={correct}
								class:oops={feedback === 'wrong'}
								aria-hidden="true"
							>
								<span class="cr-croc-bob">
									<span class="cr-croc-back"></span>
									<span class="cr-croc-head">
										<span class="cr-eye left"><i></i></span>
										<span class="cr-eye right"><i></i></span>
										<span class="cr-nostril left"></span>
										<span class="cr-nostril right"></span>
									</span>
									<span class="cr-maw"></span>
									<span class="cr-teeth top"></span>
									<span class="cr-jaw"><span class="cr-teeth bottom"></span></span>
								</span>
							</div>
							<button
								class="cr-fish left"
								class:good={correct && right === current.left}
								class:wrong={feedback === 'wrong' && wrong === current.left}
								data-side="left"
								data-value={current.left}
								type="button"
								disabled={done || feedback !== null}
								aria-label={String(current.left)}
								onclick={() => pick(current.left)}
							>
								<span class="cr-fish-bob">
									<span class="cr-fish-tail" aria-hidden="true"></span>
									<span class="cr-fin" aria-hidden="true"></span>
									<span class="cr-fish-body">
										<span class="cr-fish-eye" aria-hidden="true"></span>
										<span class="cr-num" class:two={current.left > 9}>{current.left}</span>
									</span>
									{#each DROPS as d (d)}
										<span class="cr-drop d{d + 1}" aria-hidden="true"></span>
									{/each}
								</span>
							</button>
							<button
								class="cr-fish right"
								class:good={correct && right === current.right}
								class:wrong={feedback === 'wrong' && wrong === current.right}
								data-side="right"
								data-value={current.right}
								type="button"
								disabled={done || feedback !== null}
								aria-label={String(current.right)}
								onclick={() => pick(current.right)}
							>
								<span class="cr-fish-bob">
									<span class="cr-fish-tail" aria-hidden="true"></span>
									<span class="cr-fin" aria-hidden="true"></span>
									<span class="cr-fish-body">
										<span class="cr-fish-eye" aria-hidden="true"></span>
										<span class="cr-num" class:two={current.right > 9}>{current.right}</span>
									</span>
									{#each DROPS as d (d)}
										<span class="cr-drop d{d + 1}" aria-hidden="true"></span>
									{/each}
								</span>
							</button>
						{/key}
						{@render burst('cr', chosenSide)}
					</div>
				{:else}
					<div
						class="cmp-stage sn-stage"
						data-iteration="C"
						data-board={board + 1}
						data-feedback={feedback ?? ''}
					>
						<span class="sn-sky" aria-hidden="true"></span>
						<span class="sn-sun" aria-hidden="true"></span>
						<span class="sn-cloud c1" aria-hidden="true"></span>
						<span class="sn-cloud c2" aria-hidden="true"></span>
						<span class="sn-hill back" aria-hidden="true"></span>
						<span class="sn-hill front" aria-hidden="true"></span>
						<span class="sn-grass" aria-hidden="true"></span>
						<span class="sn-flowers" aria-hidden="true">
							{#each FLOWERS as i (i)}<i class="sn-flower f{i + 1}"></i>{/each}
						</span>
						{#key board}
							<div class="sn-lanes">
								<div class="sn-lane top" data-lane="left">
									<span class="sn-start" aria-hidden="true"></span>
									<span class="sn-finish" aria-hidden="true">
										<i class="sn-checker"></i>
										<i class="sn-pole"></i>
										<i class="sn-flag"></i>
										<i class="sn-finish-flower"></i>
									</span>
									<button
										class="sn-snail left"
										class:good={correct && right === current.left}
										class:wrong={feedback === 'wrong' && wrong === current.left}
										class:slide={correct && right === current.left}
										data-side="left"
										data-value={current.left}
										type="button"
										disabled={done || feedback !== null}
										aria-label={String(current.left)}
										onclick={() => pick(current.left)}
									>
										<span class="sn-bob">
											<span class="sn-body">
												<span class="sn-foot"></span>
												<span class="sn-head">
													<span class="sn-stalk s1"><i class="sn-eye"></i></span>
													<span class="sn-stalk s2"><i class="sn-eye"></i></span>
													<span class="sn-smile"></span>
												</span>
											</span>
											<span class="sn-shell">
												<span class="sn-swirl"></span>
												<span class="sn-num" class:two={current.left > 9}>{current.left}</span>
											</span>
										</span>
									</button>
								</div>
								<div class="sn-lane bottom" data-lane="right">
									<span class="sn-start" aria-hidden="true"></span>
									<span class="sn-finish" aria-hidden="true">
										<i class="sn-checker"></i>
										<i class="sn-pole"></i>
										<i class="sn-flag"></i>
										<i class="sn-finish-flower"></i>
									</span>
									<button
										class="sn-snail right"
										class:good={correct && right === current.right}
										class:wrong={feedback === 'wrong' && wrong === current.right}
										class:slide={correct && right === current.right}
										data-side="right"
										data-value={current.right}
										type="button"
										disabled={done || feedback !== null}
										aria-label={String(current.right)}
										onclick={() => pick(current.right)}
									>
										<span class="sn-bob">
											<span class="sn-body">
												<span class="sn-foot"></span>
												<span class="sn-head">
													<span class="sn-stalk s1"><i class="sn-eye"></i></span>
													<span class="sn-stalk s2"><i class="sn-eye"></i></span>
													<span class="sn-smile"></span>
												</span>
											</span>
											<span class="sn-shell">
												<span class="sn-swirl"></span>
												<span class="sn-num" class:two={current.right > 9}>{current.right}</span>
											</span>
										</span>
									</button>
								</div>
							</div>
						{/key}
						{@render burst('sn', chosenSide)}
					</div>
				{/if}

				<p
					class="feedback {prefix}-feedback"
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
					<dt>{progressLabel}</dt>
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
			<button class="btn secondary proto-reset" type="button" onclick={resetActive}>Reset</button>
		</aside>
	</div>

	<section class="proto-tray" aria-label="Fruits in Compare numbers">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused as decorative counters in the tray
				and win art; A also reuses the shared realistic bunny <code>face.happy</code> — no new stickers,
				art keys or messages in this round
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
		padding-bottom: 4.4rem;
	}

	.proto-banner {
		margin: 1rem 0 0.85rem;
		padding: 1.1rem 1.35rem;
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

	.proto-banner .proto-prompt {
		color: #6b4218;
	}

	.proto-banner .proto-hint {
		color: #5d4a7a;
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
			transform 140ms ease,
			box-shadow 140ms ease;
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
		font-size: 1.7rem;
	}

	.proto-sub {
		margin: 0 auto 0.4rem;
		max-width: 34rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.85rem;
		line-height: 1.38;
	}

	.cmp-ask {
		margin: 0 auto 0.4rem;
		text-align: center;
		font-size: 1.3rem;
		font-weight: 800;
		line-height: 1.25;
		color: #6b4218;
	}

	.cmp-helper {
		box-sizing: border-box;
		display: block;
		max-width: 34rem;
		margin: 0 auto 0.3rem;
		padding: 0.34rem 0.8rem;
		text-align: center;
		border-radius: 0.8rem;
		background: #fff7e6;
		color: #7a4a12;
		font-weight: 700;
		font-size: 0.86rem;
		line-height: 1.35;
		transition:
			background 180ms ease,
			color 180ms ease;
	}

	.cmp-helper.good {
		background: #eef9ea;
		color: #2d6b32;
	}

	.cmp-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		margin: 0.2rem 0 0.5rem;
		min-height: 1.2rem;
	}

	.cmp-pip {
		display: block;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: #fffaf0;
		border: 2px solid #ecd9bd;
		transition:
			background 220ms ease,
			border-color 220ms ease,
			transform 220ms ease;
	}

	.cmp-pip.full {
		background: #ffd66e;
		border-color: #e0ac3e;
		transform: scale(1.08);
	}

	.feedback {
		min-height: 1.8rem;
		margin: 0.5rem 0 0.1rem;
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

	.cmp-stage {
		position: relative;
		overflow: clip;
		isolation: isolate;
		border-radius: 1.15rem;
		border: 2px solid #efdcc0;
		user-select: none;
	}

	.cmp-stage button {
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.cmp-stage button:disabled {
		cursor: default;
	}

	/* ── Shared sparks ────────────────────────────────────────────────────── */
	.cmp-burst {
		position: absolute;
		width: 0;
		height: 0;
		display: block;
		z-index: 9;
		pointer-events: none;
	}

	.cmp-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.72rem;
		height: 0.72rem;
		margin: -0.36rem 0 0 -0.36rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff8cf, #ffd34d 55%, #f5a623);
		box-shadow: 0 0 0 2px #fff6d8;
		animation: cmp-spark-burst 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	@keyframes cmp-spark-burst {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.3) rotate(var(--rot, 0deg));
		}
		18% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx, 0), var(--dy, 0)) scale(1.05) rotate(var(--rot, 0deg));
		}
	}

	@keyframes cmp-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.42rem) scale(1.06);
		}
		70% {
			transform: translateY(0.08rem) scale(0.98);
		}
	}

	@keyframes cmp-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.34rem) rotate(-4deg);
		}
		45% {
			transform: translateX(0.32rem) rotate(4deg);
		}
		70% {
			transform: translateX(-0.2rem) rotate(-2deg);
		}
		88% {
			transform: translateX(0.12rem) rotate(1deg);
		}
	}

	@keyframes cmp-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(1.8rem);
		}
	}

	/* ── A — Bunny's see-saw meadow ───────────────────────────────────────── */
	.ss-stage {
		height: 22.5rem;
		background: linear-gradient(180deg, #cdeafc 0%, #e8f6ff 50%, #fff7e4 78%);
	}

	.ss-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #c4e6fb 0%, #e5f5ff 48%, #fff6df 74%);
	}

	.ss-sun {
		position: absolute;
		top: 0.85rem;
		right: 1.1rem;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff8c9 0%, #ffd95e 50%, #f8b93c 100%);
		box-shadow:
			0 0 0 0.5rem rgba(255, 224, 130, 0.32),
			0 0 1.6rem rgba(255, 208, 90, 0.6);
		z-index: 1;
	}

	.ss-cloud {
		position: absolute;
		width: 5.2rem;
		height: 1.7rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0 0.25rem 0.5rem rgba(120, 165, 200, 0.18);
		z-index: 1;
		animation: cmp-cloud-drift 9s ease-in-out infinite alternate;
	}

	.ss-cloud::before,
	.ss-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.ss-cloud::before {
		left: 0.8rem;
		top: -0.6rem;
		width: 2.1rem;
		height: 2.1rem;
	}

	.ss-cloud::after {
		left: 2.4rem;
		top: -0.9rem;
		width: 2.5rem;
		height: 2.5rem;
	}

	.ss-cloud.c1 {
		left: 6%;
		top: 1.5rem;
	}

	.ss-cloud.c2 {
		right: 20%;
		top: 2.5rem;
		width: 4.1rem;
		height: 1.35rem;
		animation-duration: 11s;
		animation-delay: 0.9s;
	}

	.ss-cloud.c2::before {
		left: 0.55rem;
		top: -0.45rem;
		width: 1.6rem;
		height: 1.6rem;
	}

	.ss-cloud.c2::after {
		left: 1.75rem;
		top: -0.68rem;
		width: 1.9rem;
		height: 1.9rem;
	}

	.ss-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 1;
	}

	.ss-hill.back {
		left: -8%;
		bottom: 34%;
		width: 64%;
		height: 44%;
		background: #bfe3a8;
	}

	.ss-hill.front {
		right: -10%;
		bottom: 30%;
		width: 68%;
		height: 38%;
		background: #a7d88f;
	}

	.ss-meadow {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 42%;
		background: linear-gradient(180deg, #b6e295 0%, #97d27b 46%, #7fc268 100%);
		z-index: 2;
	}

	.ss-fence {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 39%;
		height: 2.3rem;
		z-index: 2;
		background:
			linear-gradient(#fff8e8, #fff8e8) 0 34% / 100% 0.26rem no-repeat,
			linear-gradient(#fff8e8, #fff8e8) 0 72% / 100% 0.26rem no-repeat,
			repeating-linear-gradient(
				90deg,
				#fff8e8 0 0.56rem,
				#e9d2ab 0.56rem 0.68rem,
				transparent 0.68rem 1.08rem
			);
		opacity: 0.95;
	}

	.ss-flowers {
		position: absolute;
		inset: 0;
		z-index: 3;
		pointer-events: none;
	}

	.ss-flower {
		position: absolute;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: radial-gradient(
			circle at 50% 50%,
			#ffd34d 0 28%,
			#fffaf0 29% 36%,
			#f7a8b8 37% 100%
		);
		box-shadow: 0 0 0 2px rgba(255, 250, 240, 0.55);
	}

	.ss-flower::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 88%;
		width: 0.18rem;
		height: 1rem;
		margin-left: -0.09rem;
		border-radius: 999px;
		background: #4f9a54;
	}

	.ss-flower.f1 {
		left: 3%;
		bottom: 1rem;
	}

	.ss-flower.f2 {
		left: 22%;
		bottom: 0.55rem;
		background: radial-gradient(
			circle at 50% 50%,
			#ffd34d 0 28%,
			#fffaf0 29% 36%,
			#b9a7f0 37% 100%
		);
	}

	.ss-flower.f3 {
		right: 21%;
		bottom: 0.6rem;
		background: radial-gradient(
			circle at 50% 50%,
			#ffd34d 0 28%,
			#fffaf0 29% 36%,
			#ffd27a 37% 100%
		);
	}

	.ss-flower.f4 {
		right: 3%;
		bottom: 1.1rem;
	}

	.ss-butterfly {
		position: absolute;
		width: 1.5rem;
		height: 1rem;
		z-index: 4;
		animation: cmp-flutter 1.9s ease-in-out infinite;
		pointer-events: none;
	}

	.ss-butterfly::before,
	.ss-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.8rem;
		height: 0.78rem;
		border: 2px solid #c47c12;
	}

	.ss-butterfly::before {
		left: 0;
		border-radius: 70% 34% 62% 42% / 62% 42% 62% 42%;
		background: #ffd34d;
		transform-origin: 100% 50%;
	}

	.ss-butterfly::after {
		right: 0;
		border-radius: 34% 70% 42% 62% / 42% 62% 42% 62%;
		background: #f7a8b8;
		transform-origin: 0 50%;
	}

	.ss-butterfly.b1 {
		left: 16%;
		top: 30%;
	}

	.ss-butterfly.b2 {
		right: 24%;
		top: 23%;
		animation-delay: 0.7s;
	}

	@keyframes cmp-flutter {
		0%,
		100% {
			transform: translateY(0) rotate(-6deg) scaleY(1);
		}
		50% {
			transform: translateY(-0.45rem) rotate(8deg) scaleY(0.72);
		}
	}

	.ss-bunny {
		position: absolute;
		left: 2.2%;
		bottom: 42%;
		width: 4.5rem;
		height: 4.5rem;
		z-index: 5;
		filter: drop-shadow(0 0.2rem 0.25rem rgba(90, 55, 20, 0.22));
	}

	.ss-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-bunny.hop {
		animation: cmp-bunny-hop 640ms ease;
	}

	.ss-bunny.oops {
		animation: cmp-bunny-oops 520ms ease;
	}

	@keyframes cmp-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.95rem) rotate(-6deg);
		}
		65% {
			transform: translateY(-0.35rem) rotate(5deg);
		}
	}

	@keyframes cmp-bunny-oops {
		0%,
		100% {
			transform: rotate(0deg);
		}
		25% {
			transform: rotate(-8deg);
		}
		60% {
			transform: rotate(7deg);
		}
		85% {
			transform: rotate(-3deg);
		}
	}

	.ss-seesaw {
		position: absolute;
		left: 12%;
		right: 12%;
		bottom: 1.5rem;
		height: 11.4rem;
		z-index: 6;
	}

	.ss-shadow {
		position: absolute;
		left: 12%;
		right: 12%;
		bottom: -0.15rem;
		height: 1.2rem;
		border-radius: 50%;
		background: rgba(70, 120, 60, 0.28);
	}

	.ss-fulcrum {
		position: absolute;
		left: 50%;
		bottom: 0.35rem;
		width: 5.2rem;
		height: 4rem;
		margin-left: -2.6rem;
		z-index: 2;
		clip-path: polygon(50% 0%, 100% 100%, 0% 100%);
		background: linear-gradient(135deg, #f9cf7c 0%, #eba63b 48%, #cf8122 100%);
	}

	.ss-fulcrum::after {
		content: '';
		position: absolute;
		left: 18%;
		right: 18%;
		bottom: 0;
		height: 0.55rem;
		background: #a8621c;
	}

	.ss-plank {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 3.7rem;
		height: 1.65rem;
		border-radius: 999px;
		border: 3px solid #9a5a1e;
		background: linear-gradient(180deg, #fad06e 0%, #f3a836 55%, #d9821d 100%);
		box-shadow:
			inset 0 0.22rem 0 rgba(255, 255, 255, 0.4),
			0 0.28rem 0.5rem rgba(90, 55, 20, 0.26);
		transform-origin: 50% 50%;
		transform: rotate(0deg);
		transition: transform 420ms cubic-bezier(0.34, 1.3, 0.64, 1);
		z-index: 3;
	}

	.ss-plank-stripe {
		position: absolute;
		left: 11%;
		right: 11%;
		top: 50%;
		height: 0.34rem;
		margin-top: -0.17rem;
		border-radius: 999px;
		background: #e4574f;
		opacity: 0.92;
	}

	.ss-seesaw.tip-right .ss-plank {
		transform: rotate(9deg);
	}

	.ss-seesaw.tip-left .ss-plank {
		transform: rotate(-9deg);
	}

	.ss-seesaw.wobble .ss-plank {
		animation: cmp-ss-jiggle 560ms ease-in-out;
	}

	@keyframes cmp-ss-jiggle {
		0%,
		100% {
			transform: rotate(0deg);
		}
		18% {
			transform: rotate(-4.5deg);
		}
		40% {
			transform: rotate(4deg);
		}
		62% {
			transform: rotate(-2.8deg);
		}
		82% {
			transform: rotate(1.8deg);
		}
	}

	.ss-card {
		position: absolute;
		bottom: calc(100% + 0.28rem);
		width: 6.4rem;
		height: 6.5rem;
		margin: 0;
		padding: 0.3rem;
		display: grid;
		place-items: center;
		border-radius: 1.25rem 1.25rem 0.85rem 0.85rem;
		border: 4px solid #c58a3a;
		background: linear-gradient(180deg, #fffdf5 0%, #fff4d9 55%, #ffe6b4 100%);
		box-shadow:
			0 0.34rem 0 #b0742c,
			0 0.55rem 0.9rem rgba(90, 55, 20, 0.22);
		color: #5a3412;
		font: inherit;
		cursor: pointer;
		transition:
			background 180ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease,
			color 180ms ease;
	}

	.ss-card::after {
		content: '';
		position: absolute;
		left: 14%;
		right: 14%;
		bottom: 0.34rem;
		height: 0.3rem;
		border-radius: 999px;
		background: rgba(197, 138, 58, 0.45);
	}

	.ss-card.left {
		left: 3.5%;
	}

	.ss-card.right {
		right: 3.5%;
	}

	.ss-num {
		position: relative;
		z-index: 1;
		font-size: 3.35rem;
		font-weight: 900;
		line-height: 1;
		letter-spacing: -0.02em;
	}

	.ss-num.two {
		font-size: 2.8rem;
	}

	.ss-card.good {
		border-color: #6fbf73;
		background: linear-gradient(180deg, #f6fcf2 0%, #e4f5db 60%, #cdecc0 100%);
		color: #2d6b32;
		box-shadow:
			0 0.34rem 0 #4f9a54,
			0 0 0 4px rgba(111, 191, 115, 0.4),
			0 0.55rem 0.9rem rgba(60, 120, 60, 0.2);
		animation: cmp-good-hop 460ms ease;
	}

	.ss-card.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff4f2 0%, #fbded9 60%, #f6c9c2 100%);
		color: #9c2f2a;
		box-shadow:
			0 0.34rem 0 #c94842,
			0 0 0 4px rgba(228, 87, 79, 0.3),
			0 0.55rem 0.9rem rgba(150, 60, 50, 0.2);
		animation: cmp-shake 440ms ease;
	}

	.ss-burst {
		top: 50%;
	}

	.ss-burst.left {
		left: 24%;
	}

	.ss-burst.right {
		left: 76%;
	}

	/* ── B — Hungry crocodile river ───────────────────────────────────────── */
	.cr-stage {
		height: 22.5rem;
		background: linear-gradient(180deg, #c9e8fb 0%, #e8f6ff 42%, #9ed6f2 46%, #5fb2e4 100%);
	}

	.cr-sky {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 50%;
		background: linear-gradient(180deg, #c4e6fb 0%, #e6f5ff 60%, #fff7e6 100%);
	}

	.cr-sun {
		position: absolute;
		top: 0.8rem;
		right: 1.1rem;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff8c9 0%, #ffd95e 50%, #f8b93c 100%);
		box-shadow:
			0 0 0 0.5rem rgba(255, 224, 130, 0.32),
			0 0 1.6rem rgba(255, 208, 90, 0.6);
		z-index: 1;
	}

	.cr-cloud {
		position: absolute;
		width: 5rem;
		height: 1.6rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0 0.25rem 0.5rem rgba(120, 165, 200, 0.18);
		z-index: 1;
		animation: cmp-cloud-drift 10s ease-in-out infinite alternate;
	}

	.cr-cloud::before,
	.cr-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.cr-cloud::before {
		left: 0.75rem;
		top: -0.55rem;
		width: 2rem;
		height: 2rem;
	}

	.cr-cloud::after {
		left: 2.3rem;
		top: -0.85rem;
		width: 2.4rem;
		height: 2.4rem;
	}

	.cr-cloud.c1 {
		left: 5%;
		top: 1.4rem;
	}

	.cr-cloud.c2 {
		right: 21%;
		top: 2.3rem;
		width: 3.9rem;
		height: 1.3rem;
		animation-duration: 12s;
		animation-delay: 0.8s;
	}

	.cr-cloud.c2::before {
		left: 0.5rem;
		top: -0.42rem;
		width: 1.55rem;
		height: 1.55rem;
	}

	.cr-cloud.c2::after {
		left: 1.65rem;
		top: -0.65rem;
		width: 1.85rem;
		height: 1.85rem;
	}

	.cr-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 1;
	}

	.cr-hill.back {
		left: -8%;
		bottom: 50%;
		width: 62%;
		height: 34%;
		background: #c3e5ac;
	}

	.cr-hill.front {
		right: -10%;
		bottom: 49%;
		width: 66%;
		height: 30%;
		background: #abd992;
	}

	.cr-bank {
		position: absolute;
		left: 0;
		right: 0;
		top: 41%;
		height: 9%;
		background: linear-gradient(180deg, #b6e295 0%, #8fcd75 70%, #6db85f 100%);
		z-index: 2;
	}

	.cr-bank::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: -0.3rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #5aa8da;
		opacity: 0.55;
	}

	.cr-river {
		position: absolute;
		left: 0;
		right: 0;
		top: 48.5%;
		bottom: 0;
		background: linear-gradient(180deg, #8fd0f2 0%, #5fb2e4 42%, #3e8fca 100%);
		z-index: 2;
	}

	.cr-river::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: -0.2rem;
		height: 0.65rem;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.65), rgba(255, 255, 255, 0));
	}

	.cr-shimmers {
		position: absolute;
		left: 0;
		right: 0;
		top: 52%;
		bottom: 0;
		z-index: 3;
		pointer-events: none;
	}

	.cr-shine {
		position: absolute;
		height: 0.24rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.72);
		animation: cmp-shimmer 2.8s ease-in-out infinite;
	}

	.cr-shine.s1 {
		left: 8%;
		top: 12%;
		width: 3.4rem;
	}

	.cr-shine.s2 {
		left: 40%;
		top: 6%;
		width: 2.4rem;
		animation-delay: 0.6s;
	}

	.cr-shine.s3 {
		right: 9%;
		top: 16%;
		width: 3rem;
		animation-delay: 1.1s;
	}

	.cr-shine.s4 {
		left: 28%;
		bottom: 14%;
		width: 2.8rem;
		animation-delay: 1.6s;
	}

	@keyframes cmp-shimmer {
		0%,
		100% {
			opacity: 0.35;
			transform: translateX(-0.3rem) scaleX(0.85);
		}
		50% {
			opacity: 0.95;
			transform: translateX(0.35rem) scaleX(1.08);
		}
	}

	.cr-reeds {
		position: absolute;
		bottom: 0.6rem;
		z-index: 4;
		width: 2.4rem;
		height: 5.2rem;
		pointer-events: none;
	}

	.cr-reeds.left {
		left: 0.4rem;
	}

	.cr-reeds.right {
		right: 0.4rem;
		transform: scaleX(-1);
	}

	.cr-reeds i {
		position: absolute;
		bottom: 0;
		width: 0.28rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #6faa4f, #4a8a45);
		transform-origin: 50% 100%;
	}

	.cr-reeds i:nth-child(1) {
		left: 0.3rem;
		height: 4.3rem;
		transform: rotate(-7deg);
	}

	.cr-reeds i:nth-child(2) {
		left: 1rem;
		height: 5rem;
		transform: rotate(3deg);
	}

	.cr-reeds i:nth-child(3) {
		left: 1.75rem;
		height: 3.7rem;
		transform: rotate(11deg);
	}

	.cr-reeds i::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.85rem;
		width: 0.62rem;
		height: 1.15rem;
		margin-left: -0.31rem;
		border-radius: 999px;
		background: #9a6234;
	}

	.cr-lilies {
		position: absolute;
		inset: 0;
		z-index: 3;
		pointer-events: none;
	}

	.cr-lily {
		position: absolute;
		width: 2.4rem;
		height: 1.05rem;
		border-radius: 50%;
		background: #7cc36a;
		box-shadow: inset 0 -0.18rem 0 rgba(50, 110, 60, 0.3);
	}

	.cr-lily::after {
		content: '';
		position: absolute;
		right: 0.15rem;
		top: -0.42rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd34d 0 30%, #fffaf0 31% 42%, #f7a8b8 43% 100%);
	}

	.cr-lily.l1 {
		left: 16%;
		bottom: 0.9rem;
	}

	.cr-lily.l2 {
		right: 18%;
		bottom: 1.3rem;
		width: 2rem;
		height: 0.9rem;
	}

	.cr-lily.l3 {
		left: 43%;
		bottom: 0.55rem;
		width: 1.8rem;
		height: 0.8rem;
	}

	.cr-lily.l3::after {
		display: none;
	}

	.cr-rock {
		position: absolute;
		z-index: 3;
		background: linear-gradient(160deg, #cfd6da, #9fa9b0);
		border-radius: 50% 50% 42% 42%;
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.45);
	}

	.cr-rock.r1 {
		left: 2%;
		top: 44%;
		width: 2.2rem;
		height: 1.35rem;
	}

	.cr-rock.r2 {
		right: 3%;
		top: 45%;
		width: 1.8rem;
		height: 1.1rem;
	}

	.cr-ripple {
		position: absolute;
		left: 50%;
		bottom: 1.9rem;
		width: 8.4rem;
		height: 1.65rem;
		margin-left: -4.2rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.32);
		border: 2px solid rgba(255, 255, 255, 0.6);
		z-index: 4;
	}

	.cr-croc {
		position: absolute;
		left: 50%;
		bottom: 2.2rem;
		width: 8.6rem;
		height: 7.8rem;
		margin-left: -4.3rem;
		z-index: 5;
		transform-origin: 50% 100%;
		transform: translateX(0) rotate(0deg);
		transition: transform 340ms cubic-bezier(0.34, 1.25, 0.64, 1);
		pointer-events: none;
	}

	.cr-croc.aim-left {
		transform: translateX(-1.6rem) rotate(-14deg);
	}

	.cr-croc.aim-right {
		transform: translateX(1.6rem) rotate(14deg);
	}

	.cr-croc.oops {
		animation: cmp-croc-oops 520ms ease;
	}

	@keyframes cmp-croc-oops {
		0%,
		100% {
			transform: rotate(0deg);
		}
		25% {
			transform: rotate(-6deg);
		}
		65% {
			transform: rotate(6deg);
		}
	}

	.cr-croc-bob {
		position: absolute;
		inset: 0;
		display: block;
		animation: cmp-croc-idle 2.8s ease-in-out infinite;
	}

	@keyframes cmp-croc-idle {
		0%,
		100% {
			transform: translateY(0) rotate(-1deg);
		}
		50% {
			transform: translateY(-0.2rem) rotate(1deg);
		}
	}

	.cr-croc-back {
		position: absolute;
		left: 12%;
		right: 12%;
		bottom: 0;
		height: 3.4rem;
		border-radius: 46% 46% 26% 26%;
		background: linear-gradient(180deg, #5fae66, #468f52);
		border: 3px solid #2f6b3c;
		z-index: 1;
	}

	.cr-croc-head {
		position: absolute;
		left: 50%;
		top: 0.35rem;
		width: 5.8rem;
		height: 4.35rem;
		margin-left: -2.9rem;
		border-radius: 46% 46% 42% 42%;
		border: 3px solid #2f6b3c;
		background: linear-gradient(180deg, #97d890 0%, #6cbd6e 58%, #54a05c 100%);
		box-shadow: inset 0 0.4rem 0 rgba(255, 255, 255, 0.22);
		z-index: 4;
	}

	.cr-eye {
		position: absolute;
		top: -0.9rem;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		background: #fffdf7;
		border: 3px solid #2f6b3c;
	}

	.cr-eye.left {
		left: 0.72rem;
	}

	.cr-eye.right {
		right: 0.72rem;
	}

	.cr-eye i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.62rem;
		margin: -0.31rem 0 0 -0.25rem;
		border-radius: 50%;
		background: #2c3a2a;
	}

	.cr-nostril {
		position: absolute;
		top: 2.5rem;
		width: 0.34rem;
		height: 0.24rem;
		border-radius: 50%;
		background: #2f6b3c;
	}

	.cr-nostril.left {
		left: 1.95rem;
	}

	.cr-nostril.right {
		right: 1.95rem;
	}

	.cr-maw {
		position: absolute;
		left: 50%;
		top: 3.55rem;
		width: 4.1rem;
		height: 2.7rem;
		margin-left: -2.05rem;
		border-radius: 0.55rem 0.55rem 1.3rem 1.3rem;
		background: linear-gradient(180deg, #8a2f2f 0%, #6d2222 100%);
		border: 3px solid #2f6b3c;
		z-index: 2;
	}

	.cr-teeth {
		position: absolute;
		left: 50%;
		width: 3.35rem;
		height: 0.5rem;
		margin-left: -1.675rem;
		background: #fffdf7;
		z-index: 5;
		pointer-events: none;
	}

	.cr-teeth.top {
		top: 4.55rem;
		clip-path: polygon(
			0 0,
			100% 0,
			100% 40%,
			92% 100%,
			84% 42%,
			75% 100%,
			67% 42%,
			58% 100%,
			50% 42%,
			42% 100%,
			33% 42%,
			25% 100%,
			16% 42%,
			8% 100%,
			0 40%
		);
	}

	.cr-teeth.bottom {
		left: 50%;
		top: 0.06rem;
		height: 0.42rem;
		z-index: 7;
		transform: rotate(180deg);
		opacity: 0;
	}

	.cr-croc.open .cr-teeth.bottom {
		opacity: 1;
	}

	.cr-jaw {
		position: absolute;
		left: 50%;
		top: 4.35rem;
		width: 4.8rem;
		height: 2.15rem;
		margin-left: -2.4rem;
		border-radius: 0.9rem 0.9rem 2.1rem 2.1rem;
		border: 3px solid #2f6b3c;
		background: linear-gradient(180deg, #7ac77c 0%, #57a35e 100%);
		box-shadow: inset 0 -0.25rem 0 rgba(47, 107, 60, 0.22);
		transform: translateY(0) rotate(0deg);
		transform-origin: 50% 0;
		transition: transform 260ms ease;
		z-index: 6;
	}

	.cr-croc.open .cr-jaw {
		transform: translateY(1.15rem) rotate(5deg);
	}

	@keyframes cmp-fish-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-2deg);
		}
		50% {
			transform: translateY(-0.4rem) rotate(2deg);
		}
	}

	@keyframes cmp-fish-wiggle {
		0%,
		100% {
			transform: translateY(0) rotate(0deg) scale(1);
		}
		20% {
			transform: translateY(-0.3rem) rotate(-7deg) scale(1.05);
		}
		45% {
			transform: translateY(0.05rem) rotate(6deg) scale(1.03);
		}
		70% {
			transform: translateY(-0.2rem) rotate(-4deg) scale(1.04);
		}
	}

	@keyframes cmp-splash-drop {
		0% {
			opacity: 0;
			transform: translateY(0.35rem) scale(0.5);
		}
		30% {
			opacity: 1;
			transform: translateY(-1.15rem) scale(1);
		}
		100% {
			opacity: 0;
			transform: translateY(0.7rem) scale(0.9);
		}
	}

	.cr-fish {
		position: absolute;
		top: 55%;
		width: 8rem;
		height: 6.4rem;
		margin: -3.2rem 0 0;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		color: inherit;
		cursor: pointer;
		z-index: 7;
	}

	.cr-fish.left {
		left: 4.5%;
	}

	.cr-fish.right {
		right: 4.5%;
	}

	.cr-fish-bob {
		position: relative;
		display: block;
		width: 100%;
		height: 100%;
		animation: cmp-fish-bob 2.5s ease-in-out infinite;
	}

	.cr-fish.right .cr-fish-bob {
		animation-delay: 0.65s;
		animation-direction: alternate-reverse;
	}

	.cr-fish-tail {
		position: absolute;
		top: 50%;
		width: 2.1rem;
		height: 2.5rem;
		margin-top: -1.25rem;
		background: linear-gradient(160deg, #f6b645, #d9821d);
		filter: drop-shadow(0 2px 0 #9a5a1e);
		z-index: 1;
	}

	.cr-fish.left .cr-fish-tail {
		left: -1rem;
		clip-path: polygon(100% 0, 0 0, 44% 50%, 0 100%, 100% 100%);
	}

	.cr-fish.right .cr-fish-tail {
		right: -1rem;
		clip-path: polygon(0 0, 100% 0, 56% 50%, 100% 100%, 0 100%);
	}

	.cr-fin {
		position: absolute;
		left: 50%;
		top: 0.2rem;
		width: 2.2rem;
		height: 1.15rem;
		margin-left: -1.1rem;
		background: linear-gradient(160deg, #fbd372, #e89628);
		clip-path: polygon(0 100%, 50% 0, 100% 100%);
		z-index: 4;
	}

	.cr-fish-body {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: 0.5rem;
		bottom: 0.5rem;
		display: grid;
		place-items: center;
		border-radius: 48% 52% 50% 50% / 54% 54% 46% 46%;
		border: 4px solid #9a5a1e;
		background: linear-gradient(160deg, #fad06e 0%, #f2a635 58%, #dd8a1f 100%);
		box-shadow:
			inset 0 0.35rem 0 rgba(255, 255, 255, 0.34),
			0 0.35rem 0.7rem rgba(40, 90, 130, 0.26);
		z-index: 2;
		transition:
			background 180ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.cr-fish-eye {
		position: absolute;
		top: 1rem;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #3a2a22;
		box-shadow: inset -0.12rem -0.1rem 0 #fffdf7;
		z-index: 3;
	}

	.cr-fish.left .cr-fish-eye {
		right: 1.15rem;
	}

	.cr-fish.right .cr-fish-eye {
		left: 1.15rem;
	}

	.cr-num {
		position: relative;
		z-index: 3;
		display: grid;
		place-items: center;
		min-width: 3.5rem;
		height: 3.55rem;
		padding: 0 0.45rem;
		border-radius: 0.85rem;
		border: 3px solid #c58a3a;
		background: #fffaf0;
		box-shadow:
			0 0.18rem 0 #b0742c,
			0 0.3rem 0.4rem rgba(90, 55, 20, 0.16);
		color: #5a3412;
		font-size: 2.35rem;
		font-weight: 900;
		line-height: 1;
		transition:
			background 180ms ease,
			border-color 180ms ease,
			color 180ms ease;
	}

	.cr-num.two {
		font-size: 1.95rem;
		min-width: 3.9rem;
	}

	.cr-fish.good .cr-fish-body {
		border-color: #6fbf73;
		background: linear-gradient(160deg, #e2f5d6 0%, #b4e29f 58%, #8fcc7e 100%);
		box-shadow:
			inset 0 0.35rem 0 rgba(255, 255, 255, 0.42),
			0 0 0 4px rgba(111, 191, 115, 0.42),
			0 0.35rem 0.7rem rgba(40, 90, 130, 0.22);
	}

	.cr-fish.good .cr-num {
		border-color: #6fbf73;
		background: #f4fbf0;
		color: #2d6b32;
	}

	.cr-fish.good .cr-fish-bob {
		animation: cmp-fish-wiggle 560ms ease-in-out 2;
	}

	.cr-fish.wrong .cr-fish-body {
		border-color: #e4574f;
		background: linear-gradient(160deg, #fde4df 0%, #f6b7ae 58%, #ea9188 100%);
		box-shadow:
			inset 0 0.35rem 0 rgba(255, 255, 255, 0.4),
			0 0 0 4px rgba(228, 87, 79, 0.3),
			0 0.35rem 0.7rem rgba(40, 90, 130, 0.22);
	}

	.cr-fish.wrong .cr-num {
		border-color: #e4574f;
		background: #fff3f1;
		color: #9c2f2a;
	}

	.cr-fish.wrong .cr-fish-bob {
		animation: cmp-shake 480ms ease;
	}

	.cr-drop {
		position: absolute;
		top: 0.15rem;
		width: 0.46rem;
		height: 0.62rem;
		border-radius: 50% 50% 50% 50% / 62% 62% 38% 38%;
		background: #cdeaff;
		border: 2px solid #7cc4ee;
		opacity: 0;
		z-index: 6;
		pointer-events: none;
	}

	.cr-drop.d1 {
		left: 24%;
	}

	.cr-drop.d2 {
		left: 50%;
		top: -0.2rem;
	}

	.cr-drop.d3 {
		left: 74%;
	}

	.cr-fish.wrong .cr-drop {
		animation: cmp-splash-drop 580ms ease-out both;
	}

	.cr-fish.wrong .cr-drop.d2 {
		animation-delay: 70ms;
	}

	.cr-fish.wrong .cr-drop.d3 {
		animation-delay: 130ms;
	}

	.cr-burst {
		top: 52%;
	}

	.cr-burst.left {
		left: 25%;
	}

	.cr-burst.right {
		left: 75%;
	}

	/* ── C — Snail garden race ────────────────────────────────────────────── */
	.sn-stage {
		height: 22.5rem;
		background: linear-gradient(180deg, #c9e8fb 0%, #e8f6ff 32%, #bfe6a4 34%, #8fcd78 100%);
	}

	.sn-sky {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 40%;
		background: linear-gradient(180deg, #c4e6fb 0%, #e6f5ff 62%, #fff7e6 100%);
	}

	.sn-sun {
		position: absolute;
		top: 0.8rem;
		right: 1.1rem;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff8c9 0%, #ffd95e 50%, #f8b93c 100%);
		box-shadow:
			0 0 0 0.5rem rgba(255, 224, 130, 0.32),
			0 0 1.6rem rgba(255, 208, 90, 0.6);
		z-index: 1;
	}

	.sn-cloud {
		position: absolute;
		width: 4.9rem;
		height: 1.55rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0 0.25rem 0.5rem rgba(120, 165, 200, 0.18);
		z-index: 1;
		animation: cmp-cloud-drift 9.5s ease-in-out infinite alternate;
	}

	.sn-cloud::before,
	.sn-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.sn-cloud::before {
		left: 0.72rem;
		top: -0.52rem;
		width: 1.95rem;
		height: 1.95rem;
	}

	.sn-cloud::after {
		left: 2.25rem;
		top: -0.82rem;
		width: 2.35rem;
		height: 2.35rem;
	}

	.sn-cloud.c1 {
		left: 5%;
		top: 1.3rem;
	}

	.sn-cloud.c2 {
		right: 21%;
		top: 2.2rem;
		width: 3.8rem;
		height: 1.25rem;
		animation-duration: 11.5s;
		animation-delay: 0.7s;
	}

	.sn-cloud.c2::before {
		left: 0.5rem;
		top: -0.4rem;
		width: 1.5rem;
		height: 1.5rem;
	}

	.sn-cloud.c2::after {
		left: 1.62rem;
		top: -0.64rem;
		width: 1.8rem;
		height: 1.8rem;
	}

	.sn-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 1;
	}

	.sn-hill.back {
		left: -8%;
		bottom: 62%;
		width: 62%;
		height: 30%;
		background: #c3e5ac;
	}

	.sn-hill.front {
		right: -10%;
		bottom: 60%;
		width: 66%;
		height: 27%;
		background: #abd992;
	}

	.sn-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 24%;
		bottom: 0;
		background: linear-gradient(180deg, #b6e295 0%, #93d079 46%, #77bf64 100%);
		z-index: 2;
	}

	.sn-flowers {
		position: absolute;
		inset: 0;
		z-index: 3;
		pointer-events: none;
	}

	.sn-flower {
		position: absolute;
		width: 0.95rem;
		height: 0.95rem;
		border-radius: 50%;
		background: radial-gradient(
			circle at 50% 50%,
			#ffd34d 0 28%,
			#fffaf0 29% 36%,
			#f7a8b8 37% 100%
		);
		box-shadow: 0 0 0 2px rgba(255, 250, 240, 0.6);
	}

	.sn-flower::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 90%;
		width: 0.16rem;
		height: 0.7rem;
		margin-left: -0.08rem;
		border-radius: 999px;
		background: #4f9a54;
	}

	.sn-flower.f1 {
		left: 3%;
		top: 25%;
	}

	.sn-flower.f2 {
		left: 30%;
		top: 21.5%;
		background: radial-gradient(
			circle at 50% 50%,
			#ffd34d 0 28%,
			#fffaf0 29% 36%,
			#b9a7f0 37% 100%
		);
	}

	.sn-flower.f3 {
		right: 32%;
		top: 26.5%;
		background: radial-gradient(
			circle at 50% 50%,
			#ffd34d 0 28%,
			#fffaf0 29% 36%,
			#ffd27a 37% 100%
		);
	}

	.sn-flower.f4 {
		right: 3.5%;
		top: 21%;
	}

	.sn-lanes {
		position: absolute;
		left: 4%;
		right: 4%;
		top: 31%;
		bottom: 4.5%;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 0.55rem;
		z-index: 4;
	}

	.sn-lane {
		position: relative;
		flex: 1 1 0;
		min-height: 0;
		container-type: inline-size;
		border-radius: 1.1rem;
		border: 3px solid #d9b478;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 1.7rem,
				rgba(197, 138, 58, 0.16) 1.7rem 1.85rem
			),
			linear-gradient(180deg, #f9e8c6 0%, #efd29d 100%);
		box-shadow: inset 0 0.25rem 0 rgba(255, 255, 255, 0.45);
	}

	.sn-start {
		position: absolute;
		left: 0.5rem;
		top: 9%;
		bottom: 9%;
		width: 0.28rem;
		border-radius: 999px;
		background: repeating-linear-gradient(180deg, #fffaf0 0 7px, #f5a623 7px 14px);
		opacity: 0.92;
		z-index: 1;
	}

	.sn-finish {
		position: absolute;
		right: 0.45rem;
		top: 9%;
		bottom: 9%;
		width: 2.6rem;
		z-index: 3;
		pointer-events: none;
	}

	.sn-checker {
		position: absolute;
		right: 0;
		top: 0;
		bottom: 0;
		width: 0.82rem;
		border-radius: 0.32rem;
		border: 2px solid #4a342e;
		background: repeating-conic-gradient(#4a342e 0% 25%, #fffaf0 0% 50%) 50% / 0.58rem 0.58rem;
	}

	.sn-pole {
		position: absolute;
		right: 1.32rem;
		top: -0.65rem;
		width: 0.22rem;
		height: 4.1rem;
		border-radius: 999px;
		background: #9a5a1e;
	}

	.sn-flag {
		position: absolute;
		right: 1.36rem;
		top: -0.58rem;
		width: 0;
		height: 0;
		border-top: 0.72rem solid transparent;
		border-bottom: 0.72rem solid transparent;
		border-right: 1.15rem solid #e4574f;
		filter: drop-shadow(-1px 1px 0 rgba(154, 90, 30, 0.35));
	}

	.sn-finish-flower {
		position: absolute;
		right: 0.05rem;
		top: -0.85rem;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd34d 0 28%, #fffaf0 29% 37%, #f7a8b8 38% 100%);
		box-shadow: 0 0 0 2px #fffaf0;
	}

	.sn-snail {
		position: absolute;
		left: 1.6rem;
		bottom: 0.35rem;
		width: 6.6rem;
		height: 5.6rem;
		margin: 0;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		color: inherit;
		cursor: pointer;
		z-index: 2;
		transform: translateX(0);
		transition: transform 560ms cubic-bezier(0.25, 0.9, 0.35, 1);
	}

	.sn-snail.left {
		left: 1.6rem;
	}

	.sn-snail.right {
		left: 1.6rem;
	}

	.sn-snail.slide {
		transform: translateX(calc(100cqw - 9.6rem));
	}

	.sn-bob {
		position: relative;
		display: block;
		width: 100%;
		height: 100%;
		animation: cmp-snail-bob 2.6s ease-in-out infinite;
	}

	.sn-lane.bottom .sn-bob {
		animation-delay: 0.6s;
	}

	@keyframes cmp-snail-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-1deg);
		}
		50% {
			transform: translateY(-0.16rem) rotate(1deg);
		}
	}

	@keyframes cmp-snail-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		30% {
			transform: translateY(-0.55rem) scale(1.05);
		}
		55% {
			transform: translateY(0.1rem) scale(0.98);
		}
		78% {
			transform: translateY(-0.24rem) scale(1.02);
		}
		100% {
			transform: translateY(0) scale(1);
		}
	}

	.sn-body {
		position: absolute;
		inset: 0;
		display: block;
		pointer-events: none;
	}

	.sn-foot {
		position: absolute;
		left: 0.1rem;
		right: 0.05rem;
		bottom: 0.15rem;
		height: 1.5rem;
		border-radius: 999px;
		border: 3px solid #6f9e55;
		background: linear-gradient(180deg, #dbf0c9 0%, #b9dea0 100%);
		box-shadow: 0 0.18rem 0 rgba(90, 130, 70, 0.22);
		z-index: 1;
	}

	.sn-head {
		position: absolute;
		right: 0.1rem;
		bottom: 0.85rem;
		width: 2.3rem;
		height: 2.25rem;
		border-radius: 48% 52% 46% 54%;
		border: 3px solid #6f9e55;
		background: linear-gradient(180deg, #dbf0c9 0%, #b9dea0 100%);
		z-index: 1;
	}

	.sn-stalk {
		position: absolute;
		bottom: calc(100% - 0.35rem);
		width: 0.28rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #6f9e55;
		transform-origin: 50% 100%;
	}

	.sn-stalk.s1 {
		right: 0.95rem;
		transform: rotate(-11deg);
	}

	.sn-stalk.s2 {
		right: 0.25rem;
		transform: rotate(12deg);
	}

	.sn-eye {
		position: absolute;
		left: 50%;
		top: -0.34rem;
		width: 0.58rem;
		height: 0.58rem;
		margin-left: -0.29rem;
		border-radius: 50%;
		border: 2.5px solid #4a342e;
		background: #fffdf7;
	}

	.sn-eye::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.2rem;
		height: 0.24rem;
		margin: -0.12rem 0 0 -0.1rem;
		border-radius: 50%;
		background: #4a342e;
	}

	.sn-smile {
		position: absolute;
		right: 0.22rem;
		bottom: 0.55rem;
		width: 0.72rem;
		height: 0.4rem;
		border-bottom: 2.5px solid #4a342e;
		border-radius: 0 0 50% 50%;
	}

	.sn-smile::before {
		content: '';
		position: absolute;
		left: -0.34rem;
		top: 0.02rem;
		width: 0.34rem;
		height: 0.22rem;
		border-radius: 50%;
		background: #f4a3a3;
	}

	.sn-shell {
		position: absolute;
		left: 0.55rem;
		bottom: 1.15rem;
		width: 4.35rem;
		height: 4.35rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		border: 4px solid #a8621c;
		background: radial-gradient(circle at 35% 30%, #ffe6a6 0%, #f8bd50 55%, #e2912b 100%);
		box-shadow:
			inset -0.25rem -0.3rem 0 rgba(168, 98, 28, 0.25),
			0 0.25rem 0.45rem rgba(90, 55, 20, 0.24);
		z-index: 2;
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease,
			background 180ms ease;
	}

	.sn-swirl {
		position: absolute;
		inset: 0.42rem;
		border-radius: 50%;
		border: 3px dashed rgba(154, 90, 30, 0.5);
		pointer-events: none;
	}

	.sn-swirl::after {
		content: '';
		position: absolute;
		inset: 20%;
		border-radius: 50%;
		border: 3px solid rgba(154, 90, 30, 0.42);
		border-left-color: transparent;
		border-bottom-color: transparent;
	}

	.sn-num {
		position: relative;
		z-index: 1;
		font-size: 2.2rem;
		font-weight: 900;
		line-height: 1;
		letter-spacing: -0.02em;
		color: #5a3412;
		text-shadow: 0 1px 0 rgba(255, 255, 255, 0.55);
		transition: color 180ms ease;
	}

	.sn-num.two {
		font-size: 1.78rem;
	}

	.sn-snail.good .sn-shell {
		border-color: #6fbf73;
		background: radial-gradient(circle at 35% 30%, #f2fbe9 0%, #bde6a9 55%, #8bcb7e 100%);
		box-shadow:
			inset -0.25rem -0.3rem 0 rgba(63, 140, 70, 0.22),
			0 0 0 5px rgba(111, 191, 115, 0.42),
			0 0.25rem 0.45rem rgba(90, 55, 20, 0.18);
	}

	.sn-snail.good .sn-num {
		color: #23592a;
	}

	.sn-snail.good .sn-foot,
	.sn-snail.good .sn-head {
		border-color: #6fbf73;
		background: linear-gradient(180deg, #e9f8df 0%, #c4e7b1 100%);
	}

	.sn-snail.good .sn-stalk {
		background: #6fbf73;
	}

	.sn-snail.good .sn-bob {
		animation: cmp-snail-hop 560ms ease-in-out;
	}

	.sn-snail.slide {
		z-index: 3;
	}

	.sn-snail.wrong .sn-shell {
		border-color: #e4574f;
		background: radial-gradient(circle at 35% 30%, #fff0ec 0%, #f7b6ad 55%, #e78c82 100%);
		box-shadow:
			inset -0.25rem -0.3rem 0 rgba(160, 60, 50, 0.2),
			0 0 0 5px rgba(228, 87, 79, 0.32),
			0 0.25rem 0.45rem rgba(90, 55, 20, 0.18);
	}

	.sn-snail.wrong .sn-num {
		color: #8c2a25;
	}

	.sn-snail.wrong .sn-foot,
	.sn-snail.wrong .sn-head {
		border-color: #e4574f;
		background: linear-gradient(180deg, #ffeae6 0%, #f7c7c0 100%);
	}

	.sn-snail.wrong .sn-stalk {
		background: #e4574f;
	}

	.sn-snail.wrong .sn-bob {
		animation: cmp-shake 440ms ease;
	}

	.sn-burst {
		left: 66%;
	}

	.sn-burst.left {
		top: 45%;
	}

	.sn-burst.right {
		top: 69%;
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
		min-height: 3.2rem;
		font-size: 1.1rem;
		padding: 0.6rem 1rem;
	}

	.proto-tab:focus-visible,
	.proto-switcher-arrow:focus-visible,
	.proto-reset:focus-visible,
	.ss-card:focus-visible,
	.cr-fish:focus-visible,
	.sn-snail:focus-visible {
		outline: 4px solid var(--sky, #5aa9e6);
		outline-offset: 3px;
	}

	/* ── Done card ────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		text-align: center;
		padding: 1rem 0.5rem 1rem;
	}

	.cmp-win-art {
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

	.cmp-win-cue {
		display: grid;
		place-items: center;
		width: 4.35rem;
		height: 4.35rem;
		min-width: 0;
		overflow: hidden;
	}

	.cmp-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.cmp-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.3rem;
		margin: 0.15rem 0 0.65rem;
		font-size: 2rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 2px 0 #c47c12;
	}

	.proto-done h2 {
		margin: 0.3rem 0 0.2rem;
		font-size: 1.75rem;
	}

	.proto-done p {
		margin: 0 0 0.35rem;
		color: var(--ink-soft);
		font-weight: 700;
	}

	/* ── Tray ─────────────────────────────────────────────────────────────── */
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

	/* ── Fixed dev-only switcher ──────────────────────────────────────────── */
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
			padding: 0.9rem 0.6rem 0.8rem;
		}

		.proto-title {
			font-size: 1.5rem;
		}

		.proto-sub {
			font-size: 0.8rem;
		}

		.cmp-ask {
			font-size: 1.12rem;
			margin-bottom: 0.3rem;
		}

		.cmp-helper {
			font-size: 0.78rem;
			padding: 0.3rem 0.6rem;
		}

		.feedback {
			font-size: 1.2rem;
		}

		.cmp-pip {
			width: 0.95rem;
			height: 0.95rem;
		}

		/* A mobile */
		.ss-stage {
			height: 20.5rem;
		}

		.ss-sun {
			top: 0.6rem;
			right: 0.7rem;
			width: 2.4rem;
			height: 2.4rem;
		}

		.ss-cloud.c1 {
			left: 28%;
			top: 0.9rem;
			transform: scale(0.76);
			transform-origin: 0 0;
		}

		.ss-cloud.c2 {
			right: 22%;
			top: 1.9rem;
			width: 3.4rem;
			height: 1.1rem;
		}

		.ss-cloud.c2::before {
			width: 1.35rem;
			height: 1.35rem;
		}

		.ss-cloud.c2::after {
			width: 1.55rem;
			height: 1.55rem;
			left: 1.4rem;
			top: -0.55rem;
		}

		.ss-hill.back {
			bottom: 36%;
			height: 36%;
		}

		.ss-hill.front {
			bottom: 33%;
			height: 31%;
		}

		.ss-fence {
			bottom: 38%;
			height: 1.8rem;
			background-size:
				100% 0.2rem,
				100% 0.2rem,
				auto;
		}

		.ss-meadow {
			height: 41%;
		}

		.ss-bunny {
			left: 2%;
			top: 0.5rem;
			bottom: auto;
			width: 3rem;
			height: 3rem;
		}

		.ss-butterfly.b1 {
			left: 24%;
			top: 34%;
			transform: scale(0.85);
		}

		.ss-butterfly.b2 {
			right: 20%;
			top: 25%;
			transform: scale(0.85);
		}

		.ss-flower.f1 {
			left: 2%;
			bottom: 0.6rem;
		}

		.ss-flower.f2 {
			left: 20%;
			bottom: 0.3rem;
		}

		.ss-flower.f3 {
			right: 19%;
			bottom: 0.32rem;
		}

		.ss-flower.f4 {
			right: 2%;
			bottom: 0.65rem;
		}

		.ss-seesaw {
			left: 6%;
			right: 6%;
			bottom: 1.2rem;
			height: 8rem;
		}

		.ss-fulcrum {
			width: 4rem;
			height: 3.1rem;
			margin-left: -2rem;
		}

		.ss-plank {
			bottom: 2.9rem;
			height: 1.25rem;
		}

		.ss-plank-stripe {
			height: 0.26rem;
			margin-top: -0.13rem;
		}

		.ss-card {
			bottom: calc(100% + 0.26rem);
			width: 4.7rem;
			height: 4.9rem;
			padding: 0.2rem;
			border-width: 3px;
			border-radius: 1rem 1rem 0.7rem 0.7rem;
			box-shadow:
				0 0.26rem 0 #b0742c,
				0 0.4rem 0.6rem rgba(90, 55, 20, 0.2);
		}

		.ss-card.left {
			left: 3%;
		}

		.ss-card.right {
			right: 3%;
		}

		.ss-num {
			font-size: 2.5rem;
		}

		.ss-num.two {
			font-size: 2.05rem;
		}

		.ss-card::after {
			bottom: 0.22rem;
			height: 0.22rem;
		}

		.ss-burst {
			top: 46%;
		}

		/* B mobile */
		.cr-stage {
			height: 20rem;
		}

		.cr-sun {
			top: 0.6rem;
			right: 0.7rem;
			width: 2.4rem;
			height: 2.4rem;
		}

		.cr-cloud.c1 {
			left: 4%;
			top: 0.9rem;
			transform: scale(0.72);
			transform-origin: 0 0;
		}

		.cr-cloud.c2 {
			right: 22%;
			top: 1.7rem;
			width: 3.3rem;
			height: 1.1rem;
		}

		.cr-cloud.c2::before {
			width: 1.3rem;
			height: 1.3rem;
		}

		.cr-cloud.c2::after {
			width: 1.5rem;
			height: 1.5rem;
			left: 1.38rem;
			top: -0.52rem;
		}

		.cr-rock.r1 {
			left: 1.5%;
			top: 43%;
			width: 1.7rem;
			height: 1.05rem;
		}

		.cr-rock.r2 {
			right: 2%;
			top: 44%;
			width: 1.5rem;
			height: 0.95rem;
		}

		.cr-reeds {
			width: 1.8rem;
			height: 4rem;
			bottom: 0.4rem;
			transform: scale(0.82);
			transform-origin: 0 100%;
		}

		.cr-reeds.right {
			transform: scaleX(-1) scale(0.82);
			transform-origin: 100% 100%;
		}

		.cr-reeds.left {
			left: 0;
		}

		.cr-reeds.right {
			right: 0;
		}

		.cr-reeds i:nth-child(1) {
			height: 3.3rem;
		}

		.cr-reeds i:nth-child(2) {
			height: 3.9rem;
		}

		.cr-reeds i:nth-child(3) {
			height: 2.9rem;
		}

		.cr-lily.l1 {
			left: 18%;
			bottom: 0.55rem;
			width: 1.9rem;
			height: 0.85rem;
		}

		.cr-lily.l2 {
			right: 20%;
			bottom: 0.8rem;
			width: 1.7rem;
			height: 0.78rem;
		}

		.cr-lily.l3 {
			left: 44%;
			bottom: 0.35rem;
			width: 1.4rem;
			height: 0.65rem;
		}

		.cr-ripple {
			width: 6.8rem;
			height: 1.25rem;
			margin-left: -3.4rem;
			bottom: 1.5rem;
		}

		.cr-croc {
			bottom: 1.5rem;
			width: 6.2rem;
			height: 6.1rem;
			margin-left: -3.1rem;
		}

		.cr-croc.aim-left {
			transform: translateX(-0.6rem) rotate(-14deg);
		}

		.cr-croc.aim-right {
			transform: translateX(0.6rem) rotate(14deg);
		}

		.cr-croc-back {
			left: 16%;
			right: 16%;
			height: 2.6rem;
			border-width: 2.5px;
		}

		.cr-croc-head {
			top: 0.1rem;
			width: 4.5rem;
			height: 3.45rem;
			margin-left: -2.25rem;
			border-width: 2.5px;
		}

		.cr-eye {
			top: -0.72rem;
			width: 1.2rem;
			height: 1.2rem;
			border-width: 2.5px;
		}

		.cr-eye.left {
			left: 0.55rem;
		}

		.cr-eye.right {
			right: 0.55rem;
		}

		.cr-eye i {
			width: 0.4rem;
			height: 0.5rem;
			margin: -0.25rem 0 0 -0.2rem;
		}

		.cr-nostril {
			top: 1.95rem;
		}

		.cr-nostril.left {
			left: 1.45rem;
		}

		.cr-nostril.right {
			right: 1.45rem;
		}

		.cr-maw {
			top: 2.75rem;
			width: 3.2rem;
			height: 2rem;
			margin-left: -1.6rem;
			border-width: 2.5px;
		}

		.cr-teeth {
			width: 2.55rem;
			height: 0.42rem;
			margin-left: -1.275rem;
		}

		.cr-teeth.top {
			top: 3.4rem;
		}

		.cr-jaw {
			top: 3.35rem;
			width: 3.75rem;
			height: 1.65rem;
			margin-left: -1.875rem;
			border-width: 2.5px;
		}

		.cr-croc.open .cr-jaw {
			transform: translateY(0.95rem) rotate(5deg);
		}

		.cr-fish {
			top: 56%;
			width: 5.4rem;
			height: 4.7rem;
			margin-top: -2.35rem;
		}

		.cr-fish.left {
			left: 2%;
		}

		.cr-fish.right {
			right: 2%;
		}

		.cr-fish-tail {
			width: 1.35rem;
			height: 1.75rem;
			margin-top: -0.875rem;
		}

		.cr-fish.left .cr-fish-tail {
			left: -0.62rem;
		}

		.cr-fish.right .cr-fish-tail {
			right: -0.62rem;
		}

		.cr-fin {
			top: 0.2rem;
			width: 1.5rem;
			height: 0.8rem;
			margin-left: -0.75rem;
		}

		.cr-fish-body {
			left: 0.22rem;
			right: 0.22rem;
			top: 0.4rem;
			bottom: 0.4rem;
			border-width: 3px;
		}

		.cr-fish-eye {
			top: 0.65rem;
			width: 0.46rem;
			height: 0.46rem;
		}

		.cr-fish.left .cr-fish-eye {
			right: 0.72rem;
		}

		.cr-fish.right .cr-fish-eye {
			left: 0.72rem;
		}

		.cr-num {
			min-width: 2.5rem;
			height: 2.6rem;
			padding: 0 0.3rem;
			border-width: 2.5px;
			border-radius: 0.65rem;
			font-size: 1.72rem;
		}

		.cr-num.two {
			font-size: 1.42rem;
			min-width: 2.95rem;
		}

		.cr-drop {
			width: 0.36rem;
			height: 0.5rem;
		}

		.cr-burst {
			top: 52%;
		}

		.cr-burst.left {
			left: 20%;
		}

		.cr-burst.right {
			left: 80%;
		}

		/* C mobile */
		.sn-stage {
			height: 21rem;
		}

		.sn-sun {
			top: 0.6rem;
			right: 0.7rem;
			width: 2.4rem;
			height: 2.4rem;
		}

		.sn-cloud.c1 {
			left: 4%;
			top: 0.9rem;
			transform: scale(0.72);
			transform-origin: 0 0;
		}

		.sn-cloud.c2 {
			right: 22%;
			top: 1.7rem;
			width: 3.3rem;
			height: 1.1rem;
		}

		.sn-cloud.c2::before {
			width: 1.3rem;
			height: 1.3rem;
		}

		.sn-cloud.c2::after {
			width: 1.5rem;
			height: 1.5rem;
			left: 1.38rem;
			top: -0.52rem;
		}

		.sn-hill.back {
			bottom: 64%;
			height: 25%;
		}

		.sn-hill.front {
			bottom: 62%;
			height: 22%;
		}

		.sn-grass {
			top: 24%;
		}

		.sn-flower.f1 {
			left: 2.5%;
			top: 25%;
			transform: scale(0.85);
		}

		.sn-flower.f2 {
			left: 27%;
			top: 22%;
			transform: scale(0.85);
		}

		.sn-flower.f3 {
			right: 28%;
			top: 26%;
			transform: scale(0.85);
		}

		.sn-flower.f4 {
			right: 3%;
			top: 21.5%;
			transform: scale(0.85);
		}

		.sn-lanes {
			left: 3.5%;
			right: 3.5%;
			top: 29%;
			bottom: 4%;
			gap: 0.45rem;
		}

		.sn-lane {
			border-width: 2.5px;
			border-radius: 0.9rem;
		}

		.sn-start {
			left: 0.4rem;
			width: 0.24rem;
		}

		.sn-finish {
			right: 0.35rem;
			width: 2.3rem;
		}

		.sn-checker {
			width: 0.7rem;
			background-size: 0.5rem 0.5rem;
		}

		.sn-pole {
			right: 1.15rem;
			top: -0.5rem;
			width: 0.2rem;
			height: 3rem;
		}

		.sn-flag {
			right: 1.19rem;
			top: -0.44rem;
			border-top-width: 0.56rem;
			border-bottom-width: 0.56rem;
			border-right-width: 0.95rem;
		}

		.sn-finish-flower {
			right: 0;
			top: -0.7rem;
			width: 0.85rem;
			height: 0.85rem;
		}

		.sn-snail {
			left: 1.3rem;
			bottom: 0.3rem;
			width: 5.2rem;
			height: 4.6rem;
		}

		.sn-snail.left,
		.sn-snail.right {
			left: 1.3rem;
		}

		.sn-snail.slide {
			transform: translateX(calc(100cqw - 8.7rem));
		}

		.sn-foot {
			left: 0.08rem;
			right: 0.04rem;
			bottom: 0.12rem;
			height: 1.2rem;
			border-width: 2.5px;
		}

		.sn-head {
			right: 0.08rem;
			bottom: 0.68rem;
			width: 1.85rem;
			height: 1.85rem;
			border-width: 2.5px;
		}

		.sn-stalk {
			width: 0.24rem;
			height: 0.9rem;
		}

		.sn-stalk.s1 {
			right: 0.76rem;
		}

		.sn-stalk.s2 {
			right: 0.2rem;
		}

		.sn-eye {
			top: -0.28rem;
			width: 0.48rem;
			height: 0.48rem;
			margin-left: -0.24rem;
			border-width: 2px;
		}

		.sn-smile {
			right: 0.18rem;
			bottom: 0.42rem;
			width: 0.58rem;
			height: 0.32rem;
			border-bottom-width: 2px;
		}

		.sn-shell {
			left: 0.45rem;
			bottom: 0.95rem;
			width: 3.45rem;
			height: 3.45rem;
			border-width: 3px;
		}

		.sn-swirl {
			inset: 0.32rem;
			border-width: 2.5px;
		}

		.sn-num {
			font-size: 1.68rem;
		}

		.sn-num.two {
			font-size: 1.36rem;
		}

		.sn-burst {
			left: 64%;
		}

		.sn-burst.left {
			top: 44%;
		}

		.sn-burst.right {
			top: 68%;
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

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell :where(*),
		.proto-shell :where(*)::before,
		.proto-shell :where(*)::after,
		.proto-switcher :where(*) {
			animation: none !important;
			transition: none !important;
		}

		.cmp-burst,
		.cmp-spark,
		.cr-drop {
			display: none !important;
		}

		.proto-tab:hover,
		.proto-switcher-arrow:hover {
			transform: none !important;
		}
	}
</style>
