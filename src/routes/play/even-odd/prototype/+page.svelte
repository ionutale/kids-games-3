<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Even or odd redesign, round 2 (buddy-crate iterations).
	 * Round 1 picked B Buddy crates, so all three iterations solve the same four
	 * demo boards (levels 1, 4, 7, 10) with the same manual tap-two pairing and
	 * reuse only the 10 approved shared realistic fruit.* stickers plus the shared
	 * realistic bunny face.happy:
	 *   A Cozy farmhouse porch — sunny porch, wooden crate + honey-wood buddy tray, wooden Even / Odd signs.
	 *   B Twilight lantern packing — dusk porch with lanterns, fireflies and glowing Even / Odd lantern signs.
	 *   C Bunny's market checkout — stall counter, paper shopping bag tray and Even / Odd shop bells.
	 * Never merged.
	 *
	 * The prototype state panel deliberately uses the English words "Even" / "Odd"
	 * in its choice readout (e.g. "Odd ✓", "Picked Even · not right") so tests stay
	 * deterministic across locales; the child-facing controls stay localized.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		PROTOTYPE_ITERATIONS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		fruitArtKey,
		isPrototypeKey,
		iterationConfig,
		type PrototypeIterationKey
	} from '#lib/even-odd-prototype.js';
	import type { EvenOddId } from '#lib/even-odd.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const PACK_MS = 240;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const STARS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
	const LANTERNS = [1, 2, 3, 4, 5, 6];
	const FIREFLIES = [1, 2, 3, 4];
	const FLAGS = [1, 2, 3, 4, 5, 6, 7];
	const ITERATION_ORDER: PrototypeIterationKey[] = ['A', 'B', 'C'];

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(iterationConfig(iteration));
	const stageSkin = $derived(
		iteration === 'A' ? 'a-stage' : iteration === 'B' ? 'b-stage' : 'c-stage'
	);
	const bunnySkin = $derived(
		iteration === 'A' ? 'a-bunny' : iteration === 'B' ? 'b-bunny' : 'c-bunny'
	);
	const traySkin = $derived(iteration === 'A' ? 'a-tray' : iteration === 'B' ? 'b-tray' : 'c-bag');
	const signSkin = $derived(iteration === 'A' ? 'a-sign' : iteration === 'B' ? 'b-sign' : 'c-bell');
	const answersSkin = $derived(
		iteration === 'A' ? 'a-signs' : iteration === 'B' ? 'b-signs' : 'c-bells'
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/even-odd', { locale }));

	const goal = $derived(m.evenodd_desc());
	const promptText = $derived(m.evenodd_prompt());
	const hint = $derived(m.evenodd_hint());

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

	// ── Shared game state (one active iteration; switching resets fresh) ─────
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrong = $state<EvenOddId | null>(null);
	let right = $state<EvenOddId | null>(null);
	let misses = $state(0);

	// Buddy-crate pairing (shared by A / B / C)
	let selected = $state<number | null>(null);
	let packed = $state<number[]>([]);
	let cards = $state<{ id: number; a: number; b: number }[]>([]);
	let busy = $state(false);
	let nextCard = 0;

	const range = (n: number): number[] => Array.from({ length: Math.max(0, n) }, (_, i) => i);
	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct' && right !== null);
	const left = $derived(current.count - packed.length);
	const ready = $derived(left <= 1);
	const remaining = $derived(range(current.count).filter((i) => !packed.includes(i)));
	const answersLocked = $derived(done || !ready || feedback !== null);

	function optionLabel(choice: EvenOddId): string {
		return choice === 'even' ? m.evenodd_even() : m.evenodd_odd();
	}
	function stateWord(choice: EvenOddId): string {
		return choice === 'even' ? 'Even' : 'Odd';
	}

	function resetBoardState(): void {
		feedback = null;
		wrong = null;
		right = null;
		selected = null;
		packed = [];
		cards = [];
		busy = false;
		nextCard = 0;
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

	// ── Pairing: tap two fruit to make a buddy pair ─────────────────────────
	function tapFruit(index: number): void {
		if (!alive || done || feedback !== null) return;
		if (busy || ready) return;
		if (packed.includes(index)) return;
		if (selected === index) {
			selected = null;
			return;
		}
		if (selected === null) {
			selected = index;
			return;
		}
		const first = selected;
		const id = nextCard;
		nextCard += 1;
		selected = null;
		cards = [...cards, { id, a: first, b: index }];
		packed = [...packed, first, index];
		busy = true;
		timers.later(PACK_MS, () => {
			busy = false;
		});
	}

	// ── Answer actions ───────────────────────────────────────────────────────
	function pickAnswer(choice: EvenOddId): void {
		if (!alive || done || feedback !== null || !ready) return;
		if (choice === current.answer) {
			right = choice;
			wrong = null;
			feedback = 'correct';
			timers.later(ADVANCE_MS, finishBoard);
		} else {
			right = null;
			wrong = choice;
			feedback = 'wrong';
			misses += 1;
			timers.later(WRONG_MS, () => {
				feedback = null;
				wrong = null;
			});
		}
	}

	const helper = $derived.by(() => {
		if (correct) {
			return current.answer === 'even'
				? `Every fruit has a buddy — ${current.count} is even!`
				: `One fruit is left over — ${current.count} is odd!`;
		}
		if (ready) return 'Packed! Now tap Even or Odd.';
		if (selected !== null) return 'Now tap another fruit to make a buddy pair.';
		return 'Tap two fruit to make a buddy pair.';
	});

	// ── Switcher ────────────────────────────────────────────────────────────
	function goVariant(key: PrototypeIterationKey): void {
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
	function onKeydown(event: KeyboardEvent): void {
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

	const statePanel = $derived.by(() => {
		let choice = '—';
		let result: 'idle' | 'correct' | 'wrong' | 'done' = 'idle';
		if (done) {
			result = 'done';
		} else if (feedback === 'correct' && right !== null) {
			result = 'correct';
			choice = `${stateWord(right)} ✓`;
		} else if (feedback === 'wrong' && wrong !== null) {
			result = 'wrong';
			choice = `Picked ${stateWord(wrong)} · not right`;
		}
		const progress = done ? '—' : feedback === 'correct' ? '1 / 1' : '0 / 1';
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done ? '—' : `${current.count} · even or odd?`,
			progress,
			choice,
			result,
			misses
		};
	});
</script>

{#snippet burst()}
	{#if correct && right !== null}
		<span class="eo-burst ev-burst" aria-hidden="true">
			{#each SPARKS as spark, index (index)}
				<i
					class="eo-spark ev-spark"
					style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
				></i>
			{/each}
		</span>
	{/if}
{/snippet}

{#snippet pipsBlock()}
	<div class="eo-pips ev-pips" aria-hidden="true">
		{#each pips as filled, index (index)}
			<span class="eo-pip ev-pip" class:full={filled}></span>
		{/each}
	</div>
{/snippet}

{#snippet sceneA()}
	<div class="ev-scene a-scene" aria-hidden="true">
		<div class="a-wall"></div>
		<div class="a-window">
			<span class="a-window-sun"></span>
			<span class="a-cloud a-cloud-1"></span>
			<span class="a-cloud a-cloud-2"></span>
			<span class="a-window-bar a-window-bar-v"></span>
			<span class="a-window-bar a-window-bar-h"></span>
		</div>
		<span class="a-hanging">
			<span class="a-hang-cord"></span>
			<span class="a-hang-pot"></span>
			<span class="a-hang-leaf a-hang-leaf-1"></span>
			<span class="a-hang-leaf a-hang-leaf-2"></span>
			<span class="a-hang-leaf a-hang-leaf-3"></span>
		</span>
		<div class="a-floor"></div>
		<span class="a-mat"></span>
		<span class="a-bench">
			<span class="a-bench-top"></span>
			<span class="a-bench-leg a-bench-leg-1"></span>
			<span class="a-bench-leg a-bench-leg-2"></span>
			<span class="a-tool a-tool-1"></span>
			<span class="a-tool a-tool-2"></span>
		</span>
	</div>
{/snippet}

{#snippet sceneB()}
	<div class="ev-scene b-scene" class:gathered={correct} aria-hidden="true">
		<div class="b-sky"></div>
		{#each STARS as s (s)}
			<span class="b-star b-star-{s}"></span>
		{/each}
		<span class="b-moon"></span>
		<span class="b-hill b-hill-1"></span>
		<span class="b-hill b-hill-2"></span>
		<div class="b-floor"></div>
		<div class="b-string">
			{#each LANTERNS as l (l)}
				<span class="b-lantern b-lantern-{l}"><i class="b-lantern-glow"></i></span>
			{/each}
		</div>
		{#each FIREFLIES as f (f)}
			<span class="b-firefly b-firefly-{f}"></span>
		{/each}
	</div>
{/snippet}

{#snippet sceneC()}
	<div class="ev-scene c-scene" aria-hidden="true">
		<div class="c-sky"></div>
		<div class="c-awning"></div>
		<div class="c-bunting">
			{#each FLAGS as f (f)}
				<span class="c-flag c-flag-{f}"></span>
			{/each}
		</div>
		<span class="c-hang-sign">
			<i class="c-hang-cord"></i>
			<b>Fresh fruit</b>
		</span>
		<div class="c-back c-back-1">
			<span class="c-back-crate"></span>
			<span class="c-back-fruit c-back-fruit-1"><FruitArt fruit="apple" i={0} /></span>
			<span class="c-back-fruit c-back-fruit-2"><FruitArt fruit="lemon" i={1} /></span>
		</div>
		<div class="c-back c-back-2">
			<span class="c-back-crate"></span>
			<span class="c-back-fruit c-back-fruit-1"><FruitArt fruit="orange" i={2} /></span>
			<span class="c-back-fruit c-back-fruit-2"><FruitArt fruit="pear" i={3} /></span>
		</div>
		<div class="c-counter">
			<span class="c-counter-lip"></span>
		</div>
	</div>
{/snippet}

{#snippet produce()}
	<div class="ev-top">
		<div class="ev-crate-wrap">
			<span
				class="eo-bunny ev-bunny {bunnySkin}"
				class:hop={correct}
				class:oops={feedback === 'wrong'}
				aria-hidden="true"
			>
				<BunnyFace emotion="happy" i={0} />
			</span>
			<div class="ev-crate">
				<span class="ev-crate-label" aria-hidden="true">Fruit crate</span>
				<div class="ev-crate-back" aria-hidden="true"></div>
				<div class="ev-fruits" role="group" aria-label="Fruit crate">
					{#each remaining as i (i)}
						<button
							type="button"
							class="ev-fruit"
							class:selected={selected === i}
							class:lonely={left === 1}
							class:good={correct && left === 1}
							data-index={i}
							aria-label={`Fruit ${i + 1}`}
							aria-pressed={selected === i}
							onclick={() => tapFruit(i)}
						>
							<span class="ev-ring" aria-hidden="true"></span>
							<span class="ev-fruit-art"><FruitArt fruit={current.fruit} {i} /></span>
							{#if correct && left === 1}
								<span class="ev-leftover-badge">1 left over!</span>
							{/if}
						</button>
					{/each}
				</div>
				<div class="ev-crate-front" aria-hidden="true"></div>
				{#if iteration === 'C' && correct}
					<span class="c-stamp" aria-hidden="true">✓</span>
				{/if}
			</div>
		</div>
		<div class="ev-tray {traySkin}" aria-label={active.trayLabel}>
			{#if iteration === 'B'}
				<span class="b-tray-glow" aria-hidden="true"></span>
			{/if}
			{#if iteration === 'C'}
				<span class="c-bag-handle" aria-hidden="true"></span>
				<span class="c-bag-fold" aria-hidden="true"></span>
			{/if}
			<span class="ev-tray-label">{active.trayLabel}</span>
			<div class="ev-cards">
				{#each cards as card (card.id)}
					<span
						class="ev-card"
						class:b-card={iteration === 'B'}
						class:good={correct}
						data-card={card.id}
						style={`--card-i:${card.id}`}
					>
						<span class="ev-loop" aria-hidden="true"></span>
						<span class="ev-mini"><FruitArt fruit={current.fruit} i={card.a} /></span>
						<span class="ev-mini"><FruitArt fruit={current.fruit} i={card.b} /></span>
					</span>
				{/each}
				{#if cards.length === 0}
					<span class="ev-tray-empty">{active.trayEmpty}</span>
				{/if}
			</div>
		</div>
	</div>
{/snippet}

{#snippet answers()}
	<div class="ev-answers {answersSkin}" role="group" aria-label={promptText}>
		{#each current.options as option (option)}
			<button
				type="button"
				class="ev-sign {signSkin}"
				class:asleep={!ready}
				class:good={correct && right === option}
				class:wrong={feedback === 'wrong' && wrong === option}
				data-answer={option}
				disabled={answersLocked}
				onclick={() => pickAnswer(option)}
			>
				{#if iteration === 'A'}
					<span class="ev-nail ev-nail-l" aria-hidden="true"></span>
					<span class="ev-nail ev-nail-r" aria-hidden="true"></span>
				{:else if iteration === 'B'}
					<span class="b-sign-hook" aria-hidden="true"></span>
					<span class="b-sign-cap" aria-hidden="true"></span>
				{:else}
					<span class="c-bell-dome" aria-hidden="true"></span>
					<span class="c-bell-knob" aria-hidden="true"></span>
				{/if}
				<span class="ev-word">{optionLabel(option)}</span>
			</button>
		{/each}
	</div>
	{@render burst()}
{/snippet}

<svelte:head>
	<title>Lumi — Even or odd redesign round 2 (buddy-crate iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Even or odd — buddy-crate iterations</h1>
		<p>
			Learning goal: <strong>{goal}</strong> Existing game: kind <code>choice</code> with native
			<code>fruitGroup</code>, prompt <code>evenodd_prompt</code> (
			<strong class="proto-prompt">“{promptText}”</strong>) and hint <code>evenodd_hint</code> (
			<strong class="proto-hint">“{hint}”</strong>
			). Round 1 prototyped three mechanics and the pick was <strong>B Buddy crates</strong>, so
			round 2 explores three concrete interaction and sticker/UI iterations of that chosen mechanic.
			Four demo boards mirror the level ladder (levels 1, 4, 7, 10): {#each DEMO_BOARDS as b, index (b.id)}{index >
				0
					? '; '
					: ''}Board {b.id} Level {b.level} / {b.fruit} / count {b.count} → answer {b.answer} / options
				{b.options.join(', ')}{/each}. In every iteration the child taps two fruit in the crate to
			make a buddy pair — the first tap lifts a fruit inside a honey ring, the second tap links the
			pair in a honey loop and flies it into the buddy tray or bag as a pair card, with a 240 ms
			in-flight guard — until 0 fruit or exactly 1 lonely fruit remains; only then do the Even / Odd
			answer controls wake up.
			<strong>A Cozy farmhouse porch</strong>
			— a sunny farmhouse porch with a window showing sky, sun and two drifting clouds, wooden plank wall
			and floor, hanging plant, welcome mat and a small bench with tools; the wooden crate and honey-wood
			buddy tray sit with the shared bunny peeking beside, and the woken answers are wooden Even / Odd
			signs.
			<strong>B Twilight lantern packing</strong>
			— a deep indigo-violet dusk sky with 10 twinkling stars, a glowing crescent moon, hills, a string
			of flickering lanterns, fireflies and a glowing honey buddy tray; the pair cards glow warm honey
			as they land, the woken answers are glowing Even / Odd lantern signs, and fireflies gather on a
			right answer.
			<strong>C Bunny's market checkout</strong>
			— a sunny market stall with a striped red and cream scalloped awning, bunting, a hanging sign, wooden
			counter and produce crates behind; pairs are bagged into a paper shopping bag and the answers are
			two big Even / Odd shop bells (honey/teal and coral/cream) on the counter that ring with a honey
			✓ stamp on the crate. Every right answer gives localized <code>correctTap</code> in green, 6
			sparks, the pair cards glowing, a honey “1 left over!” badge on odd boards, a green helper, a
			1040 ms honey-pip hold and then advances; every wrong answer shows a local
			<code>tryAgain</code>
			“Try again!” coral shake or wobble for 900 ms with answer controls locked (pairing stays, no fail
			state, misses counted). The 4th board win shows three stars, realistic apple + watermelon art in
			a dashed wooden frame, Confetti and Play again. Shared art only: the 10 approved shared realistic
			<code>fruit.*</code> stickers plus the shared realistic bunny <code>face.happy</code> in every iteration
			— no new stickers, art keys or messages. The state panel keeps English Even / Odd words for deterministic
			checks; the child-facing controls are localized.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Even or odd round 2 iterations">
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
				<div class="proto-done" data-iteration={iteration}>
					<Confetti />
					<div class="eo-win-art {iteration}-win-art" aria-hidden="true">
						<span class="eo-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="eo-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{active.doneTitle}</h2>
					<p>{active.doneSubtitle}</p>
					<div class="eo-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					<button class="btn" type="button" onclick={start}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.evenodd_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<p class="eo-helper {iteration}-helper" class:good={correct}>{helper}</p>
				{@render pipsBlock()}

				<div
					class="eo-stage ev-stage {stageSkin}"
					data-iteration={iteration}
					data-feedback={feedback ?? 'idle'}
					data-board={current.id}
					data-pairs={cards.length}
					data-left={left}
					data-selected={selected === null ? 'none' : String(selected)}
				>
					{#if iteration === 'A'}
						{@render sceneA()}
					{:else if iteration === 'B'}
						{@render sceneB()}
					{:else}
						{@render sceneC()}
					{/if}
					{@render produce()}
					{@render answers()}
				</div>

				<p
					class="feedback {iteration}-feedback"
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
					<dt>{active.progressLabel}</dt>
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

	<section class="proto-tray" aria-label="Fruits in Even or odd">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused in all three iterations; every
				iteration also reuses the shared realistic bunny <code>face.happy</code> sticker — no new stickers,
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

<svelte:window onkeydown={onKeydown} />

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
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #f3efff);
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
		padding: 1.1rem 1.15rem 1rem;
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
		margin: 0 auto 0.6rem;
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
		min-height: 3.2rem;
		font-size: 1.1rem;
		padding: 0.6rem 1rem;
	}

	.proto-tab:focus-visible,
	.proto-switcher-arrow:focus-visible,
	.proto-reset:focus-visible,
	.ev-sign:focus-visible,
	.ev-fruit:focus-visible {
		outline: 4px solid var(--sky, #5aa9e6);
		outline-offset: 3px;
	}

	.proto-done {
		position: relative;
		text-align: center;
		padding: 1rem 0.5rem 1rem;
	}

	.eo-win-art {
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

	.A-win-art {
		background: #fff6e0;
		border-color: #d9a04e;
	}

	.B-win-art {
		background: #efe9ff;
		border-color: #a894e0;
	}

	.C-win-art {
		background: #fff6f0;
		border-color: #e08a82;
	}

	.eo-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.eo-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.eo-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.eo-win-stars span:nth-child(2) {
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

	/* ── Shared helper, pips, bursts ──────────────────────────────────────── */
	.eo-helper {
		margin: 0 auto 0.35rem;
		max-width: 36rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.86rem;
		font-weight: 700;
		text-align: center;
		line-height: 1.35;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.eo-helper.good {
		background: #eef9ea;
		border-color: #a9dca9;
		color: #2d6b32;
	}

	.eo-pips {
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 0.5rem 0 0.6rem;
	}

	.eo-pip {
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		border: 2px solid #e0ac3e;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 200ms ease,
			transform 200ms ease;
	}

	.eo-pip.full {
		background: #ffd66e;
		transform: scale(1.08);
	}

	.eo-stage {
		position: relative;
		overflow: clip;
		border-radius: 1.15rem;
		border: 2px solid #e7d2b0;
		box-shadow: 0 0.4rem 0.9rem rgba(110, 75, 35, 0.14);
		box-sizing: border-box;
		transition: border-color 160ms ease;
	}

	.ev-stage.b-stage {
		border-color: #4d3d7a;
		box-shadow: 0 0.4rem 1rem rgba(30, 20, 66, 0.3);
	}

	.ev-stage.c-stage {
		border-color: #e0b48a;
	}

	.ev-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		border-radius: inherit;
		pointer-events: none;
	}

	.eo-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0;
		height: 0;
		z-index: 12;
		pointer-events: none;
	}

	.eo-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		margin: -0.275rem 0 0 -0.275rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.75);
		animation: eo-spark 640ms ease-out var(--delay, 0ms) both;
		opacity: 0;
	}

	.eo-spark:nth-child(2n) {
		background: #6fbf73;
	}

	.eo-spark:nth-child(3n) {
		background: #e4574f;
	}

	.eo-spark:nth-child(4n) {
		background: #5aa9e6;
	}

	@keyframes eo-spark {
		0% {
			transform: translate(0, 0) scale(0.4) rotate(0deg);
			opacity: 1;
		}
		70% {
			opacity: 1;
		}
		100% {
			transform: translate(var(--dx, 0), var(--dy, 0)) scale(1) rotate(var(--rot, 0deg));
			opacity: 0;
		}
	}

	@keyframes eo-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-6px) rotate(-2deg);
		}
		40% {
			transform: translateX(6px) rotate(2deg);
		}
		60% {
			transform: translateX(-4px) rotate(-1.5deg);
		}
		80% {
			transform: translateX(4px) rotate(1.5deg);
		}
	}

	@keyframes ev-wobble {
		0%,
		100% {
			transform: rotate(0deg) translateX(0);
		}
		18% {
			transform: rotate(-5deg) translateX(-4px);
		}
		36% {
			transform: rotate(5deg) translateX(4px);
		}
		54% {
			transform: rotate(-4deg) translateX(-3px);
		}
		72% {
			transform: rotate(3deg) translateX(3px);
		}
		86% {
			transform: rotate(-1.5deg) translateX(-1px);
		}
	}

	@keyframes ev-ring {
		0%,
		100% {
			transform: rotate(0deg) scale(1);
		}
		15% {
			transform: rotate(-9deg) scale(1.05);
		}
		30% {
			transform: rotate(8deg) scale(1.05);
		}
		45% {
			transform: rotate(-6deg) scale(1.04);
		}
		60% {
			transform: rotate(5deg) scale(1.03);
		}
		75% {
			transform: rotate(-3deg) scale(1.02);
		}
	}

	@keyframes eo-cloud {
		0% {
			transform: translateX(0);
		}
		100% {
			transform: translateX(1.1rem);
		}
	}

	/* ── Shared buddy-crate produce area (crate, bunny, tray/bag) ─────────── */
	.ev-top {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: minmax(0, 1.08fr) minmax(0, 1fr);
		gap: 0.7rem;
		align-items: stretch;
		padding: 3.3rem 0.7rem 0.35rem;
	}

	.c-stage .ev-top {
		padding-top: 4.3rem;
	}

	.ev-crate-wrap {
		position: relative;
		min-width: 0;
	}

	.eo-bunny.ev-bunny {
		position: absolute;
		z-index: 6;
		left: 0.15rem;
		top: -3.15rem;
		width: 3.35rem;
		height: 3.35rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: rgba(255, 253, 247, 0.9);
		border: 2px solid #efd9b8;
		box-sizing: border-box;
		pointer-events: none;
		transform-origin: 50% 100%;
	}

	.eo-bunny.ev-bunny :global(svg) {
		display: block;
		width: 3.05rem;
		height: 3.05rem;
	}

	.eo-bunny.b-bunny {
		left: 0.15rem;
		background: rgba(255, 246, 224, 0.95);
		border-color: #f0c36a;
		box-shadow: 0 0 0.7rem rgba(255, 205, 96, 0.55);
	}

	.eo-bunny.c-bunny {
		left: 0.15rem;
		background: rgba(255, 248, 236, 0.95);
		border-color: #e6b98a;
	}

	.eo-bunny.hop {
		animation: ev-bunny-hop 560ms cubic-bezier(0.3, 0.9, 0.4, 1.2);
	}

	.eo-bunny.oops {
		animation: ev-bunny-oops 440ms ease;
	}

	@keyframes ev-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		30% {
			transform: translateY(-0.85rem) rotate(-4deg);
		}
		55% {
			transform: translateY(0) rotate(0deg);
		}
		75% {
			transform: translateY(-0.38rem) rotate(3deg);
		}
	}

	@keyframes ev-bunny-oops {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		25% {
			transform: translateY(0.1rem) rotate(-7deg);
		}
		55% {
			transform: translateY(0.1rem) rotate(7deg);
		}
		80% {
			transform: translateY(0.05rem) rotate(-3deg);
		}
	}

	.ev-crate {
		position: relative;
		height: 100%;
		padding: 1.4rem 0.45rem 0.55rem;
		border-radius: 0.95rem;
		border: 4px solid #9a6a3a;
		background: linear-gradient(180deg, #e3b97e, #c99658);
		box-shadow:
			0 5px 0 #855627,
			inset 0 2px 0 rgba(255, 255, 255, 0.35);
		box-sizing: border-box;
	}

	.ev-crate-label {
		position: absolute;
		top: 0.3rem;
		left: 0.6rem;
		font-size: 0.62rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: #7a4a12;
		opacity: 0.82;
		z-index: 1;
	}

	.ev-crate-back {
		position: absolute;
		inset: 0.35rem 0.35rem 0.5rem;
		border-radius: 0.55rem;
		background: repeating-linear-gradient(
			0deg,
			rgba(120, 78, 36, 0.28) 0 0.22rem,
			transparent 0.22rem 1.15rem
		);
		pointer-events: none;
	}

	.ev-crate-front {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		bottom: 0.2rem;
		height: 0.55rem;
		border-radius: 0 0 0.55rem 0.55rem;
		background: repeating-linear-gradient(90deg, #b98140 0 0.55rem, #a26d32 0.55rem 1.1rem);
		border-top: 2px solid #8a5a2c;
		pointer-events: none;
	}

	.ev-fruits {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 3rem));
		justify-content: center;
		align-content: start;
		gap: 0.34rem 0.34rem;
		padding: 0.15rem 0.05rem 0.3rem;
	}

	.ev-fruit {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		min-width: 2.9rem;
		min-height: 2.9rem;
		padding: 0.16rem;
		border: none;
		border-radius: 0.85rem;
		background: #fffaf0;
		box-shadow: 0 2px 0 #d9b98b;
		cursor: pointer;
		font: inherit;
		box-sizing: border-box;
		transition:
			transform 140ms ease,
			box-shadow 140ms ease,
			background 140ms ease;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.ev-ring {
		position: absolute;
		inset: -3px;
		border-radius: 0.95rem;
		border: 3px solid #f5a623;
		opacity: 0;
		pointer-events: none;
		transition:
			opacity 140ms ease,
			border-color 160ms ease;
		box-sizing: border-box;
	}

	.ev-fruit.selected {
		transform: translateY(-5px) scale(1.05);
		background: #fff3d6;
		box-shadow: 0 5px 0 #e2b25e;
	}

	.ev-fruit.selected .ev-ring {
		opacity: 1;
	}

	.ev-fruit.lonely .ev-ring {
		opacity: 1;
		border-style: dashed;
		border-color: #e2a23a;
	}

	.ev-fruit.good {
		background: #eef9ea;
		box-shadow: 0 0 0 2px rgba(111, 191, 115, 0.3);
	}

	.ev-fruit.good .ev-ring {
		opacity: 1;
		border-style: solid;
		border-color: #6fbf73;
	}

	.ev-fruit-art {
		display: grid;
		place-items: center;
		width: 2.35rem;
		height: 2.35rem;
		pointer-events: none;
	}

	.ev-fruit-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.ev-leftover-badge {
		position: absolute;
		z-index: 5;
		left: calc(100% - 0.3rem);
		top: 0.05rem;
		padding: 0.06rem 0.4rem;
		border-radius: 999px;
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		color: #6b4218;
		font-size: 0.56rem;
		font-weight: 800;
		white-space: nowrap;
		line-height: 1.3;
		box-shadow: 0 0.15rem 0.3rem rgba(90, 60, 20, 0.2);
		pointer-events: none;
	}

	.ev-tray {
		position: relative;
		display: flex;
		flex-direction: column;
		min-width: 0;
		box-sizing: border-box;
	}

	.ev-tray-label {
		position: relative;
		z-index: 2;
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		text-align: center;
		margin-bottom: 0.3rem;
	}

	.ev-cards {
		position: relative;
		z-index: 2;
		flex: 1;
		display: flex;
		flex-wrap: wrap;
		align-content: flex-start;
		justify-content: center;
		gap: 0.32rem;
		min-height: 4.2rem;
		padding: 0.32rem 0.25rem;
		border-radius: 0.65rem;
		box-sizing: border-box;
	}

	.ev-tray-empty {
		align-self: center;
		margin: auto;
		font-size: 0.7rem;
		font-weight: 700;
		text-align: center;
		line-height: 1.3;
		padding: 0 0.25rem;
	}

	.ev-card {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.04rem;
		min-height: 2.65rem;
		padding: 0.18rem 0.32rem;
		box-sizing: border-box;
		animation: ev-card-in 420ms cubic-bezier(0.2, 0.9, 0.3, 1.15) both;
		transition:
			transform 160ms ease,
			filter 160ms ease;
	}

	@keyframes ev-card-in {
		0% {
			transform: translate(-3.2rem, -2.6rem) scale(0.5) rotate(-14deg);
			opacity: 0;
		}
		45% {
			transform: translate(-1.2rem, -2.95rem) scale(0.82) rotate(7deg);
			opacity: 1;
		}
		100% {
			transform: translate(0, 0) scale(1) rotate(0deg);
			opacity: 1;
		}
	}

	.ev-loop {
		position: absolute;
		inset: 0;
		border-radius: 999px;
		border: 3px solid #e2a23a;
		background: rgba(255, 252, 240, 0.9);
		box-sizing: border-box;
		transition:
			border-color 180ms ease,
			background 180ms ease,
			box-shadow 180ms ease;
	}

	.ev-card.good {
		filter: drop-shadow(0 0 0.32rem rgba(111, 191, 115, 0.55));
	}

	.ev-card.good .ev-loop {
		border-color: #6fbf73;
		background: #eef9ea;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.25);
	}

	.ev-mini {
		position: relative;
		z-index: 1;
		width: 1.25rem;
		height: 1.25rem;
		display: grid;
		place-items: center;
		pointer-events: none;
	}

	.ev-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	/* ── A tray: honey-wood buddy tray ────────────────────────────────────── */
	.a-tray {
		padding: 0.45rem 0.5rem 0.55rem;
		border-radius: 0.95rem;
		border: 3px solid #b97b2e;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(185, 123, 46, 0.1) 0 0.45rem,
				transparent 0.45rem 0.9rem
			),
			linear-gradient(#fbe7bd, #f3d391);
		box-shadow:
			0 5px 0 #a26d28,
			inset 0 2px 0 rgba(255, 255, 255, 0.5);
	}

	.a-tray .ev-tray-label {
		color: #8a5a1e;
	}

	.a-tray .ev-cards {
		border: 2px dashed rgba(160, 110, 50, 0.45);
		background: rgba(255, 252, 240, 0.55);
	}

	.a-tray .ev-tray-empty {
		color: #9a7438;
	}

	/* ── B tray: glowing honey buddy tray in the dusk ─────────────────────── */
	.b-tray {
		padding: 0.45rem 0.5rem 0.55rem;
		border-radius: 0.95rem;
		border: 3px solid #f0b94a;
		background: linear-gradient(#453563, #2f2552);
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.2),
			0 0 1.1rem rgba(245, 166, 35, 0.45),
			0 5px 0 #8a5a1c;
	}

	.b-tray-glow {
		position: absolute;
		inset: -0.6rem;
		border-radius: 1.2rem;
		background: radial-gradient(ellipse at 50% 40%, rgba(255, 211, 110, 0.32), transparent 72%);
		pointer-events: none;
		z-index: 0;
		animation: b-tray-pulse 3.2s ease-in-out infinite;
	}

	@keyframes b-tray-pulse {
		0%,
		100% {
			opacity: 0.65;
		}
		50% {
			opacity: 1;
		}
	}

	.b-tray .ev-tray-label {
		color: #ffe2a6;
	}

	.b-tray .ev-cards {
		border: 2px dashed rgba(245, 166, 35, 0.55);
		background: rgba(255, 248, 228, 0.1);
	}

	.b-tray .ev-tray-empty {
		color: #f3d9a4;
	}

	.b-tray .ev-loop {
		border-color: #f5a623;
		background: rgba(255, 249, 232, 0.95);
	}

	.b-card .ev-loop {
		animation: b-loop-glow 850ms ease-out both;
	}

	@keyframes b-loop-glow {
		0% {
			box-shadow: 0 0 0 0 rgba(245, 166, 35, 0);
		}
		35% {
			box-shadow: 0 0 0 7px rgba(245, 166, 35, 0.55);
		}
		100% {
			box-shadow: 0 0 0 0 rgba(245, 166, 35, 0);
		}
	}

	.b-card.good .ev-loop {
		animation: none;
		border-color: #6fbf73;
		background: #eef9ea;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.25);
	}

	/* ── C tray: paper shopping bag ───────────────────────────────────────── */
	.c-bag {
		margin-top: 0.9rem;
		padding: 1rem 0.55rem 0.6rem;
		border-radius: 0.5rem 0.5rem 0.9rem 0.9rem;
		border: 3px solid #a9783f;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(150, 100, 50, 0.1) 0 0.35rem,
				transparent 0.35rem 1.4rem
			),
			linear-gradient(#e8c79a, #d3a870);
		box-shadow:
			0 5px 0 #8f6233,
			inset 0 2px 0 rgba(255, 255, 255, 0.4);
	}

	.c-bag-handle {
		position: absolute;
		left: 50%;
		top: -1.1rem;
		width: 4rem;
		height: 1.25rem;
		margin-left: -2rem;
		border: 4px solid #a9783f;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
		box-sizing: border-box;
		z-index: 1;
	}

	.c-bag-fold {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: 0.35rem;
		height: 2px;
		background: rgba(140, 92, 44, 0.4);
		z-index: 1;
	}

	.c-bag .ev-tray-label {
		color: #7a5327;
		margin-top: 0.1rem;
	}

	.c-bag .ev-cards {
		border: 2px dashed rgba(140, 92, 44, 0.5);
		background: rgba(255, 250, 238, 0.55);
	}

	.c-bag .ev-tray-empty {
		color: #7a5327;
	}

	/* ── C crate stamp ────────────────────────────────────────────────────── */
	.c-stamp {
		position: absolute;
		z-index: 7;
		top: 0.15rem;
		right: 0.45rem;
		display: grid;
		place-items: center;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		color: #6b4218;
		font-size: 0.9rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.15rem 0.35rem rgba(90, 60, 20, 0.25);
		transform: rotate(-10deg);
	}

	/* ── Answer controls (wooden signs, lantern signs, shop bells) ────────── */
	.ev-answers {
		position: relative;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: flex-end;
		gap: 0.7rem;
		padding: 0.65rem 0.6rem 0.8rem;
	}

	.ev-sign {
		position: relative;
		min-width: 7.6rem;
		min-height: 3.7rem;
		padding: 0.5rem 1.2rem;
		font: inherit;
		font-size: 1.38rem;
		font-weight: 800;
		line-height: 1.1;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		box-sizing: border-box;
		transition:
			background 150ms ease,
			border-color 150ms ease,
			color 150ms ease,
			transform 140ms ease,
			box-shadow 150ms ease;
	}

	.ev-sign:active:not(:disabled) {
		transform: translateY(2px);
	}

	.ev-word {
		position: relative;
		display: block;
		z-index: 2;
	}

	/* A — wooden porch signs */
	.a-sign {
		border-radius: 0.95rem;
		border: 3px solid #9a6a3a;
		background: linear-gradient(180deg, #f7dfb1, #e9c07f);
		color: #5a3716;
		box-shadow:
			0 4px 0 #8a5a2c,
			inset 0 2px 0 rgba(255, 255, 255, 0.5);
	}

	.ev-nail {
		position: absolute;
		top: 0.4rem;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #8a5a2c;
		opacity: 0.55;
	}

	.ev-nail-l {
		left: 0.45rem;
	}

	.ev-nail-r {
		right: 0.45rem;
	}

	/* B — glowing lantern signs */
	.b-sign {
		min-width: 8rem;
		border-radius: 1rem;
		border: 3px solid #c98a2e;
		background: linear-gradient(180deg, #ffeaa9, #f6bf55);
		color: #5a3716;
		box-shadow:
			0 4px 0 #9a6a1e,
			0 0 1.1rem rgba(255, 205, 96, 0.55),
			inset 0 2px 0 rgba(255, 255, 255, 0.55);
	}

	.b-sign-hook {
		position: absolute;
		left: 50%;
		top: -0.75rem;
		width: 0.75rem;
		height: 0.75rem;
		margin-left: -0.375rem;
		border: 2.5px solid #c98a2e;
		border-radius: 50%;
		border-bottom-color: transparent;
		box-sizing: border-box;
	}

	.b-sign-cap {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: 0.26rem;
		height: 0.2rem;
		border-radius: 999px;
		background: rgba(201, 138, 46, 0.55);
	}

	/* C — shop bells on the counter */
	.c-bell {
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		min-width: 8.6rem;
		min-height: 4.5rem;
		padding: 0.95rem 1rem 0.5rem;
		border-radius: 1.15rem 1.15rem 0.9rem 0.9rem;
		border: 3px solid #2f9e8f;
		background: linear-gradient(180deg, #fff1c9, #ffd98a);
		color: #7a4a12;
		box-shadow:
			0 5px 0 #23786c,
			inset 0 2px 0 rgba(255, 255, 255, 0.6);
	}

	.c-bell[data-answer='odd'] {
		border-color: #e08a82;
		background: linear-gradient(180deg, #fffaf2, #ffe6dc);
		color: #9a4a3e;
		box-shadow:
			0 5px 0 #c46a62,
			inset 0 2px 0 rgba(255, 255, 255, 0.7);
	}

	.c-bell-dome {
		position: absolute;
		left: 18%;
		right: 18%;
		top: 0.32rem;
		height: 1.05rem;
		border-radius: 999px 999px 0.3rem 0.3rem;
		background: rgba(255, 255, 255, 0.5);
		box-shadow: inset 0 -2px 0 rgba(0, 0, 0, 0.08);
		pointer-events: none;
	}

	.c-bell-knob {
		position: absolute;
		left: 50%;
		bottom: -0.28rem;
		width: 0.7rem;
		height: 0.7rem;
		margin-left: -0.35rem;
		border-radius: 50%;
		background: #c98a2e;
		border: 2px solid #9a6a1e;
		box-sizing: border-box;
		pointer-events: none;
	}

	.c-bell[data-answer='odd'] .c-bell-knob {
		background: #e08a82;
		border-color: #c46a62;
	}

	/* Shared state modifiers (declared after all skin rules so they win) */
	.ev-sign.asleep,
	.ev-sign.a-sign.asleep,
	.ev-sign.b-sign.asleep,
	.ev-sign.c-bell.asleep {
		border-color: #b9ada0;
		background: #ece6dc;
		color: #9a8f84;
		box-shadow: 0 3px 0 #c9bfb2;
		cursor: default;
	}

	.ev-sign.asleep .b-sign-cap,
	.ev-sign.asleep .b-sign-hook,
	.ev-sign.asleep .c-bell-dome,
	.ev-sign.asleep .c-bell-knob,
	.ev-sign.asleep .ev-nail {
		opacity: 0.35;
	}

	.ev-sign.good,
	.ev-sign.a-sign.good,
	.ev-sign.b-sign.good,
	.ev-sign.c-bell.good,
	.ev-sign.c-bell[data-answer='even'].good,
	.ev-sign.c-bell[data-answer='odd'].good {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		box-shadow:
			0 4px 0 #4f9a54,
			0 0 0 4px rgba(111, 191, 115, 0.22);
	}

	.ev-sign.c-bell.good,
	.ev-sign.c-bell[data-answer='even'].good,
	.ev-sign.c-bell[data-answer='odd'].good {
		animation: ev-ring 520ms ease;
	}

	.ev-sign.c-bell.good .c-bell-knob {
		background: #6fbf73;
		border-color: #4f9a54;
	}

	.ev-sign.wrong,
	.ev-sign.a-sign.wrong,
	.ev-sign.b-sign.wrong,
	.ev-sign.c-bell.wrong,
	.ev-sign.c-bell[data-answer='even'].wrong,
	.ev-sign.c-bell[data-answer='odd'].wrong {
		border-color: #e4574f;
		background: #fdecea;
		color: #b93a34;
		box-shadow: 0 4px 0 #b93a34;
	}

	.ev-sign.a-sign.wrong {
		animation: eo-shake 380ms ease;
	}

	.ev-sign.b-sign.wrong,
	.ev-sign.c-bell.wrong,
	.ev-sign.c-bell[data-answer='even'].wrong,
	.ev-sign.c-bell[data-answer='odd'].wrong {
		animation: ev-wobble 420ms ease;
	}

	/* ── A scene: cozy farmhouse porch ────────────────────────────────────── */
	.a-stage {
		background: linear-gradient(#f6dcb0, #eccb96);
	}

	.a-wall {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 42%;
		background:
			repeating-linear-gradient(0deg, rgba(160, 110, 60, 0.2) 0 2px, transparent 2px 1.4rem),
			linear-gradient(#f7e3bd, #efd3a4);
	}

	.a-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 58%;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 3.2rem,
				rgba(150, 110, 60, 0.22) 3.2rem 3.3rem
			),
			linear-gradient(#e9cfa3, #d9b784);
		border-top: 3px solid #c79b62;
	}

	.a-window {
		position: absolute;
		top: 0.6rem;
		right: 0.9rem;
		width: 8.6rem;
		height: 3.4rem;
		border-radius: 0.7rem;
		border: 4px solid #fffdf7;
		background: linear-gradient(#bfe6ff, #eaf7ff);
		box-shadow: 0 0 0 2px #d9b98b;
		overflow: hidden;
		z-index: 1;
		box-sizing: border-box;
	}

	.a-window-sun {
		position: absolute;
		top: 0.35rem;
		right: 0.55rem;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff3b0, #ffd34d 62%, #f5b328);
		box-shadow: 0 0 0 0.3rem rgba(255, 211, 77, 0.25);
		z-index: 2;
	}

	.a-cloud {
		position: absolute;
		z-index: 1;
		width: 2.2rem;
		height: 0.7rem;
		border-radius: 999px;
		background: #ffffff;
		animation: eo-cloud 6.5s ease-in-out infinite alternate;
	}

	.a-cloud::before,
	.a-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.a-cloud::before {
		left: 0.32rem;
		top: -0.36rem;
		width: 0.95rem;
		height: 0.95rem;
	}

	.a-cloud::after {
		left: 1rem;
		top: -0.48rem;
		width: 1.15rem;
		height: 1.15rem;
	}

	.a-cloud-1 {
		top: 1.3rem;
		left: 0.5rem;
	}

	.a-cloud-2 {
		top: 0.55rem;
		left: 2.9rem;
		transform: scale(0.72);
		animation-delay: -2.8s;
		animation-direction: alternate-reverse;
	}

	.a-window-bar {
		position: absolute;
		background: #fffdf7;
		opacity: 0.9;
		z-index: 2;
	}

	.a-window-bar-v {
		top: 0;
		bottom: 0;
		left: 50%;
		width: 3px;
		margin-left: -1.5px;
	}

	.a-window-bar-h {
		left: 0;
		right: 0;
		top: 50%;
		height: 3px;
		margin-top: -1.5px;
	}

	.a-hanging {
		position: absolute;
		top: 0;
		left: 1.4rem;
		width: 3.2rem;
		height: 4.6rem;
		z-index: 1;
		transform-origin: 50% 0;
		animation: a-sway 4.2s ease-in-out infinite;
	}

	@keyframes a-sway {
		0%,
		100% {
			transform: rotate(-2deg);
		}
		50% {
			transform: rotate(2deg);
		}
	}

	.a-hang-cord {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 1.5rem;
		margin-left: -1px;
		background: #8a5a2c;
	}

	.a-hang-pot {
		position: absolute;
		left: 50%;
		top: 1.4rem;
		width: 1.6rem;
		height: 1.15rem;
		margin-left: -0.8rem;
		border-radius: 0.25rem 0.25rem 0.55rem 0.55rem;
		background: linear-gradient(#d98a5f, #b9653d);
		border: 2px solid #9a4f2e;
		box-sizing: border-box;
	}

	.a-hang-leaf {
		position: absolute;
		top: 0.35rem;
		width: 0.75rem;
		height: 1.35rem;
		border-radius: 999px;
		background: linear-gradient(#7fbb5f, #5d9b45);
		transform-origin: 50% 100%;
	}

	.a-hang-leaf-1 {
		left: 0.55rem;
		transform: rotate(-32deg);
	}

	.a-hang-leaf-2 {
		left: 1.2rem;
		top: 0.1rem;
		transform: rotate(2deg);
	}

	.a-hang-leaf-3 {
		left: 1.85rem;
		transform: rotate(30deg);
	}

	.a-mat {
		position: absolute;
		left: 1.2rem;
		bottom: 0.55rem;
		width: 5.6rem;
		height: 1.3rem;
		border-radius: 0.4rem;
		background: repeating-linear-gradient(90deg, #b98155 0 0.5rem, #d9a679 0.5rem 1rem);
		border: 2px solid #9a6a45;
		box-sizing: border-box;
		opacity: 0.9;
		z-index: 1;
	}

	.a-bench {
		position: absolute;
		right: 1rem;
		bottom: 0.55rem;
		width: 5.4rem;
		height: 2.5rem;
		z-index: 1;
	}

	.a-bench-top {
		position: absolute;
		left: 0;
		right: 0;
		top: 1.15rem;
		height: 0.55rem;
		border-radius: 0.25rem;
		background: #c98f55;
		border: 2px solid #9a6a3a;
		box-sizing: border-box;
		z-index: 2;
	}

	.a-bench-leg {
		position: absolute;
		top: 1.65rem;
		bottom: 0;
		width: 0.42rem;
		background: #a26d3f;
		border-radius: 0 0 0.2rem 0.2rem;
	}

	.a-bench-leg-1 {
		left: 0.45rem;
	}

	.a-bench-leg-2 {
		right: 0.45rem;
	}

	.a-tool {
		position: absolute;
		top: 0.15rem;
		width: 0.42rem;
		height: 1.1rem;
		border-radius: 0.2rem;
		z-index: 1;
	}

	.a-tool-1 {
		left: 1.1rem;
		background: #7f9ab0;
		transform: rotate(-14deg);
	}

	.a-tool-2 {
		right: 1.3rem;
		background: #e2a23a;
		transform: rotate(16deg);
	}

	/* ── B scene: twilight lantern packing ────────────────────────────────── */
	.b-stage {
		background: linear-gradient(#232055 0%, #3b2f73 48%, #6a4a8e 72%, #3a2a56 100%);
	}

	.b-sky {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(circle at 84% 14%, rgba(255, 236, 170, 0.2) 0 2.4rem, transparent 2.5rem),
			linear-gradient(#1d1b4a 0%, #34296b 46%, #5b4388 72%, #3a2a56 100%);
	}

	.b-star {
		position: absolute;
		width: 0.2rem;
		height: 0.2rem;
		border-radius: 50%;
		background: #fff4c9;
		box-shadow: 0 0 0.3rem rgba(255, 244, 201, 0.9);
		animation: b-twinkle 2.2s ease-in-out infinite;
		z-index: 1;
	}

	@keyframes b-twinkle {
		0%,
		100% {
			opacity: 0.3;
			transform: scale(0.8);
		}
		50% {
			opacity: 1;
			transform: scale(1.2);
		}
	}

	.b-star-1 {
		top: 0.45rem;
		left: 5%;
	}

	.b-star-2 {
		top: 0.95rem;
		left: 13%;
		animation-delay: -0.4s;
	}

	.b-star-3 {
		top: 0.35rem;
		left: 22%;
		animation-delay: -0.9s;
	}

	.b-star-4 {
		top: 1.15rem;
		left: 31%;
		animation-delay: -1.3s;
	}

	.b-star-5 {
		top: 0.5rem;
		left: 40%;
		animation-delay: -0.6s;
	}

	.b-star-6 {
		top: 0.8rem;
		left: 50%;
		animation-delay: -1.7s;
	}

	.b-star-7 {
		top: 0.3rem;
		left: 59%;
		animation-delay: -0.2s;
	}

	.b-star-8 {
		top: 1.05rem;
		left: 67%;
		animation-delay: -1.1s;
	}

	.b-star-9 {
		top: 0.6rem;
		left: 73%;
		animation-delay: -1.5s;
	}

	.b-star-10 {
		top: 1.3rem;
		left: 58%;
		animation-delay: -0.8s;
	}

	.b-moon {
		position: absolute;
		top: 0.5rem;
		right: 0.85rem;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		box-shadow: inset -0.62rem 0.18rem 0 0 #ffe9a8;
		transform: rotate(-18deg);
		filter: drop-shadow(0 0 0.5rem rgba(255, 233, 168, 0.55));
		z-index: 2;
	}

	.b-hill {
		position: absolute;
		bottom: 30%;
		border-radius: 50% 50% 0 0;
		opacity: 0.9;
		z-index: 0;
	}

	.b-hill-1 {
		left: -10%;
		width: 64%;
		height: 4.8rem;
		background: #2c2358;
	}

	.b-hill-2 {
		right: -12%;
		width: 60%;
		height: 5.8rem;
		background: #392c68;
	}

	.b-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 56%;
		background:
			repeating-linear-gradient(90deg, transparent 0 3.1rem, rgba(20, 14, 44, 0.35) 3.1rem 3.2rem),
			linear-gradient(#5a4276, #3c2c58);
		border-top: 3px solid #7a5c9c;
		z-index: 0;
	}

	.b-string {
		position: absolute;
		top: 1.7rem;
		left: 2%;
		right: 2%;
		height: 0.9rem;
		border-bottom: 2px solid rgba(255, 226, 166, 0.5);
		border-radius: 0 0 50% 50% / 0 0 100% 100%;
		z-index: 1;
	}

	.b-lantern {
		position: absolute;
		width: 1.15rem;
		height: 1.5rem;
		border-radius: 0.45rem 0.45rem 0.55rem 0.55rem;
		background: radial-gradient(circle at 45% 38%, #fff6c8, #ffcf5c 62%, #e79a2e);
		border: 2px solid #b9751f;
		box-shadow: 0 0 0.7rem rgba(255, 205, 96, 0.75);
		transform-origin: 50% -0.5rem;
		animation: b-flicker 2.4s ease-in-out infinite;
		box-sizing: border-box;
	}

	.b-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.55rem;
		width: 2px;
		height: 0.5rem;
		margin-left: -1px;
		background: #b9751f;
	}

	.b-lantern-glow {
		position: absolute;
		inset: -0.4rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 213, 110, 0.5), transparent 70%);
		z-index: -1;
	}

	@keyframes b-flicker {
		0%,
		100% {
			opacity: 0.88;
			filter: brightness(0.96);
			transform: rotate(-2deg);
		}
		50% {
			opacity: 1;
			filter: brightness(1.1);
			transform: rotate(2deg);
		}
	}

	.b-lantern-1 {
		left: 3%;
		top: 0.28rem;
	}

	.b-lantern-2 {
		left: 19%;
		top: 0.62rem;
		animation-delay: -0.5s;
	}

	.b-lantern-3 {
		left: 36%;
		top: 0.82rem;
		animation-delay: -1s;
	}

	.b-lantern-4 {
		left: 53%;
		top: 0.82rem;
		animation-delay: -1.5s;
	}

	.b-lantern-5 {
		left: 70%;
		top: 0.62rem;
		animation-delay: -2s;
	}

	.b-lantern-6 {
		left: 87%;
		top: 0.28rem;
		animation-delay: -2.5s;
	}

	.b-firefly {
		position: absolute;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: #fff2a8;
		box-shadow: 0 0 0.5rem 0.15rem rgba(255, 226, 120, 0.75);
		animation: b-drift 5s ease-in-out infinite;
		z-index: 1;
		transition: transform 420ms ease;
	}

	.b-firefly-1 {
		top: 44%;
		left: 7%;
		--fx: 0.7rem;
		--fy: -0.6rem;
		--gx: 17vw;
		--gy: 2.2rem;
	}

	.b-firefly-2 {
		top: 36%;
		left: 86%;
		--fx: -0.6rem;
		--fy: 0.5rem;
		--gx: -19vw;
		--gy: 2.6rem;
		animation-delay: -1.6s;
	}

	.b-firefly-3 {
		top: 60%;
		left: 5%;
		--fx: 0.5rem;
		--fy: 0.7rem;
		--gx: 20vw;
		--gy: -1.4rem;
		animation-delay: -2.8s;
	}

	.b-firefly-4 {
		top: 66%;
		left: 91%;
		--fx: -0.7rem;
		--fy: -0.4rem;
		--gx: -19vw;
		--gy: -0.4rem;
		animation-delay: -3.7s;
	}

	@keyframes b-drift {
		0%,
		100% {
			transform: translate(0, 0);
			opacity: 0.55;
		}
		50% {
			transform: translate(var(--fx, 0.5rem), var(--fy, -0.5rem));
			opacity: 1;
		}
	}

	.b-scene.gathered .b-firefly {
		animation: none;
		transform: translate(var(--gx, 16vw), var(--gy, 2rem));
		opacity: 1;
	}

	/* ── C scene: Bunny's market checkout ─────────────────────────────────── */
	.c-stage {
		background: linear-gradient(#bfe6ff 0%, #eaf7ff 46%, #f6e4c6 46%, #e7c898 100%);
	}

	.c-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(#bfe6ff 0%, #eaf7ff 40%, transparent 40%);
		z-index: 0;
	}

	.c-awning {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 1.55rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 1.5rem, #fff6e6 1.5rem 3rem);
		box-shadow: 0 0.2rem 0.3rem rgba(120, 60, 40, 0.18);
		z-index: 2;
	}

	.c-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.7rem;
		background:
			radial-gradient(circle at 0.75rem 0, #e4574f 0 0.75rem, transparent 0.78rem) 0 0 / 3rem 0.7rem
				repeat-x,
			radial-gradient(circle at 2.25rem 0, #fff6e6 0 0.75rem, transparent 0.78rem) 0 0 / 3rem 0.7rem
				repeat-x;
	}

	.c-bunting {
		position: absolute;
		top: 2.3rem;
		left: 0.4rem;
		right: 0.4rem;
		display: flex;
		justify-content: space-between;
		z-index: 2;
	}

	.c-flag {
		width: 0.95rem;
		height: 0.85rem;
		background: #f5a623;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
	}

	.c-flag-2,
	.c-flag-6 {
		background: #5aa9e6;
	}

	.c-flag-3 {
		background: #6aa84f;
	}

	.c-flag-4 {
		background: #e4574f;
	}

	.c-flag-5,
	.c-flag-7 {
		background: #9b7ed9;
	}

	.c-hang-sign {
		position: absolute;
		top: 2.7rem;
		right: 0.9rem;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 1.3rem;
		border-radius: 0.35rem;
		border: 2px solid #9a6a3a;
		background: linear-gradient(#f7dfb1, #e9c07f);
		color: #5a3716;
		font-size: 0.5rem;
		font-weight: 800;
		letter-spacing: 0.02em;
		line-height: 1;
		transform: rotate(3deg);
		box-shadow: 0 0.15rem 0.3rem rgba(90, 60, 20, 0.2);
		box-sizing: border-box;
	}

	.c-hang-sign b {
		position: relative;
		z-index: 1;
	}

	.c-hang-cord {
		position: absolute;
		top: -0.7rem;
		left: 50%;
		width: 2px;
		height: 0.65rem;
		margin-left: -1px;
		background: #9a6a3a;
		transform: rotate(-3deg);
	}

	.c-back {
		position: absolute;
		top: 5rem;
		width: 3.1rem;
		height: 2.4rem;
		z-index: 1;
	}

	.c-back-1 {
		left: 0.45rem;
	}

	.c-back-2 {
		right: 0.5rem;
	}

	.c-back-crate {
		position: absolute;
		inset: 0.7rem 0 0;
		border-radius: 0.35rem;
		border: 2px solid #9a6a3a;
		background: linear-gradient(#e3b97e, #c99658);
		box-sizing: border-box;
	}

	.c-back-fruit {
		position: absolute;
		top: 0;
		width: 1.35rem;
		height: 1.35rem;
		display: grid;
		place-items: center;
	}

	.c-back-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.c-back-fruit-1 {
		left: 0.2rem;
	}

	.c-back-fruit-2 {
		right: 0.2rem;
		top: 0.15rem;
	}

	.c-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 62%;
		background:
			repeating-linear-gradient(90deg, transparent 0 3.4rem, rgba(130, 86, 40, 0.22) 3.4rem 3.5rem),
			linear-gradient(#edc78f, #d6a565);
		border-top: 4px solid #b98140;
		box-shadow: inset 0 0.4rem 0 rgba(255, 255, 255, 0.25);
		z-index: 0;
	}

	.c-counter-lip {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.35rem;
		height: 0.28rem;
		background: rgba(255, 255, 255, 0.25);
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
			padding: 0.95rem 0.6rem 0.85rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.proto-sub {
			font-size: 0.82rem;
		}

		.eo-helper {
			font-size: 0.8rem;
			padding: 0.3rem 0.65rem;
		}

		.feedback {
			font-size: 1.2rem;
		}

		.eo-pip {
			width: 0.95rem;
			height: 0.95rem;
		}

		.ev-top {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.55rem;
			padding: 3.3rem 0.45rem 0.3rem;
		}

		.c-stage .ev-top {
			padding-top: 4.2rem;
		}

		.ev-crate {
			padding: 1.35rem 0.35rem 0.45rem;
		}

		.ev-fruits {
			grid-template-columns: repeat(5, minmax(0, 2.9rem));
			gap: 0.26rem 0.24rem;
			padding: 0.1rem 0.05rem 0.2rem;
		}

		.ev-fruit {
			min-width: 2.8rem;
			min-height: 2.8rem;
			padding: 0.12rem;
		}

		.ev-fruit-art {
			width: 2.15rem;
			height: 2.15rem;
		}

		.ev-leftover-badge {
			top: 0;
			font-size: 0.54rem;
		}

		.ev-cards {
			min-height: 3.4rem;
			padding: 0.28rem 0.2rem;
		}

		.ev-card {
			min-height: 2.45rem;
		}

		.c-bag {
			margin-top: 0.8rem;
		}

		.ev-answers {
			gap: 0.5rem;
			padding-left: 0.35rem;
			padding-right: 0.35rem;
		}

		.ev-sign {
			flex: 1;
			min-width: 0;
			max-width: 9.6rem;
			min-height: 3.35rem;
			font-size: 1.22rem;
			padding-left: 0.5rem;
			padding-right: 0.5rem;
		}

		.c-bell {
			min-height: 4.2rem;
			padding: 0.85rem 0.4rem 0.45rem;
		}

		.a-window {
			width: 6.6rem;
			height: 2.7rem;
			right: 0.55rem;
		}

		.a-hanging {
			left: 0.8rem;
			transform: scale(0.82);
			transform-origin: 50% 0;
		}

		.a-bench {
			right: 0.4rem;
			transform: scale(0.8);
			transform-origin: 100% 100%;
		}

		.a-mat {
			left: 0.5rem;
			transform: scale(0.82);
			transform-origin: 0 100%;
		}

		.eo-bunny.ev-bunny {
			width: 3rem;
			height: 3rem;
			top: -2.85rem;
		}

		.eo-bunny.ev-bunny :global(svg) {
			width: 2.75rem;
			height: 2.75rem;
		}

		.b-lantern {
			width: 1rem;
			height: 1.3rem;
		}

		.b-string {
			top: 1.45rem;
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
		.eo-helper {
			font-size: 0.76rem;
		}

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

		.eo-burst,
		.eo-spark,
		.ev-burst,
		.ev-spark {
			display: none !important;
		}

		.proto-tab:hover,
		.proto-switcher-arrow:hover {
			transform: none !important;
		}

		.ev-card {
			opacity: 1 !important;
			transform: none !important;
		}

		.eo-bunny.hop,
		.eo-bunny.oops {
			transform: none !important;
		}

		.b-scene.gathered .b-firefly {
			transition: none !important;
		}

		.a-hanging {
			transform: none !important;
		}
	}
</style>
