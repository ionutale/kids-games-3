<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Blend sounds redesign, round 1 (mechanics).
	 *
	 * Three genuinely different mechanics over the same four demo boards
	 * (levels 1, 4, 7, 10 built from BLEND_BANK[locale] with the real
	 * pickRounds rules):
	 *   A Sound train — two little sound-part train cars couple into the
	 *     blended word when the right picture card on the platform is tapped.
	 *   B Bunny's sound smoothie — two sound-part fruit cups fly into Bunny's
	 *     blender and the blended word pops out on a cup.
	 *   C Sound bridge — honey planks bridge the stream and the sound parts
	 *     slide together across the bridge into the blended word.
	 * Switchable by tabs, the dev-only floating switcher or `?variant=A|B|C`.
	 * Shared art only: locale-bank picture emoji, BunnyFace (happy) and
	 * FruitArt (tray + win art). No new art keys or messages.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { BlendEntry, BlendLocale, BlendRound } from '#lib/blend-sounds.js';
	import {
		DEMO_FRUITS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		buildDemoBoards,
		equationFor,
		fruitArtKey,
		helperText,
		isPrototypeKey,
		mechanicConfig,
		soundLabel,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/blend-sounds-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const WRONG_MS = 900;
	const RIGHT_MS = 1040;
	const SHOW_SWITCHER = import.meta.env.DEV;
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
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
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/blend-sounds', { locale }));
	const boards = $derived(buildDemoBoards(locale as BlendLocale));
	const boardSummary = $derived(
		boards
			.map(
				(b) =>
					`Board ${b.id} Level ${b.level} (${b.round.onset} + ${b.round.rime} → ${b.round.answer.word} ${b.round.answer.picture}; pictures ${b.round.options.map((o) => `${o.picture} ${o.word}`).join(', ')})`
			)
			.join(' · ')
	);

	// ── A — Sound train ──────────────────────────────────────────────────────
	let aBoard = $state(0);
	let aPips = $state<boolean[]>([false, false, false]);
	let aDone = $state(false);
	let aFeedback = $state<'correct' | 'wrong' | null>(null);
	let aWrong = $state<string | null>(null);
	let aRight = $state<string | null>(null);
	let aMisses = $state(0);
	const aTimers = new Set<ReturnType<typeof setTimeout>>();
	const aCurrent = $derived(boards[aBoard] ?? null);
	const aRound = $derived(aCurrent?.round ?? null);
	const aGood = $derived(aFeedback === 'correct');
	const aRetry = $derived(aFeedback === 'wrong');
	const aHelper = $derived(
		aRound ? helperText('A', aRound, aGood ? 'good' : aRetry ? 'wrong' : 'idle') : ''
	);

	function aLater(ms: number, fn: () => void): void {
		const timer = setTimeout(() => {
			aTimers.delete(timer);
			fn();
		}, ms);
		aTimers.add(timer);
	}
	function aClear(): void {
		for (const timer of aTimers) clearTimeout(timer);
		aTimers.clear();
	}
	function aStart(): void {
		aClear();
		aBoard = 0;
		aPips = [false, false, false];
		aDone = false;
		aFeedback = null;
		aWrong = null;
		aRight = null;
		aMisses = 0;
	}
	function aTap(option: BlendEntry): void {
		if (aDone || aFeedback !== null || !aCurrent) return;
		if (option.word === aCurrent.round.answer.word) {
			aWrong = null;
			aRight = option.word;
			aFeedback = 'correct';
			aLater(RIGHT_MS, () => {
				aPips = aPips.map((done, index) => (index === aBoard ? true : done));
				aFeedback = null;
				aRight = null;
				if (aBoard + 1 >= TOTAL_DEMO_BOARDS) aDone = true;
				else aBoard += 1;
			});
		} else {
			aRight = null;
			aWrong = option.word;
			aFeedback = 'wrong';
			aMisses += 1;
			aLater(WRONG_MS, () => {
				aFeedback = null;
				aWrong = null;
			});
		}
	}

	// ── B — Bunny's sound smoothie ───────────────────────────────────────────
	let bBoard = $state(0);
	let bPips = $state<boolean[]>([false, false, false]);
	let bDone = $state(false);
	let bFeedback = $state<'correct' | 'wrong' | null>(null);
	let bWrong = $state<string | null>(null);
	let bRight = $state<string | null>(null);
	let bMisses = $state(0);
	const bTimers = new Set<ReturnType<typeof setTimeout>>();
	const bCurrent = $derived(boards[bBoard] ?? null);
	const bRound = $derived(bCurrent?.round ?? null);
	const bGood = $derived(bFeedback === 'correct');
	const bRetry = $derived(bFeedback === 'wrong');
	const bHelper = $derived(
		bRound ? helperText('B', bRound, bGood ? 'good' : bRetry ? 'wrong' : 'idle') : ''
	);

	function bLater(ms: number, fn: () => void): void {
		const timer = setTimeout(() => {
			bTimers.delete(timer);
			fn();
		}, ms);
		bTimers.add(timer);
	}
	function bClear(): void {
		for (const timer of bTimers) clearTimeout(timer);
		bTimers.clear();
	}
	function bStart(): void {
		bClear();
		bBoard = 0;
		bPips = [false, false, false];
		bDone = false;
		bFeedback = null;
		bWrong = null;
		bRight = null;
		bMisses = 0;
	}
	function bTap(option: BlendEntry): void {
		if (bDone || bFeedback !== null || !bCurrent) return;
		if (option.word === bCurrent.round.answer.word) {
			bWrong = null;
			bRight = option.word;
			bFeedback = 'correct';
			bLater(RIGHT_MS, () => {
				bPips = bPips.map((done, index) => (index === bBoard ? true : done));
				bFeedback = null;
				bRight = null;
				if (bBoard + 1 >= TOTAL_DEMO_BOARDS) bDone = true;
				else bBoard += 1;
			});
		} else {
			bRight = null;
			bWrong = option.word;
			bFeedback = 'wrong';
			bMisses += 1;
			bLater(WRONG_MS, () => {
				bFeedback = null;
				bWrong = null;
			});
		}
	}

	// ── C — Sound bridge ─────────────────────────────────────────────────────
	let cBoard = $state(0);
	let cPips = $state<boolean[]>([false, false, false]);
	let cDone = $state(false);
	let cFeedback = $state<'correct' | 'wrong' | null>(null);
	let cWrong = $state<string | null>(null);
	let cRight = $state<string | null>(null);
	let cMisses = $state(0);
	const cTimers = new Set<ReturnType<typeof setTimeout>>();
	const cCurrent = $derived(boards[cBoard] ?? null);
	const cRound = $derived(cCurrent?.round ?? null);
	const cGood = $derived(cFeedback === 'correct');
	const cRetry = $derived(cFeedback === 'wrong');
	const cHelper = $derived(
		cRound ? helperText('C', cRound, cGood ? 'good' : cRetry ? 'wrong' : 'idle') : ''
	);

	function cLater(ms: number, fn: () => void): void {
		const timer = setTimeout(() => {
			cTimers.delete(timer);
			fn();
		}, ms);
		cTimers.add(timer);
	}
	function cClear(): void {
		for (const timer of cTimers) clearTimeout(timer);
		cTimers.clear();
	}
	function cStart(): void {
		cClear();
		cBoard = 0;
		cPips = [false, false, false];
		cDone = false;
		cFeedback = null;
		cWrong = null;
		cRight = null;
		cMisses = 0;
	}
	function cTap(option: BlendEntry): void {
		if (cDone || cFeedback !== null || !cCurrent) return;
		if (option.word === cCurrent.round.answer.word) {
			cWrong = null;
			cRight = option.word;
			cFeedback = 'correct';
			cLater(RIGHT_MS, () => {
				cPips = cPips.map((done, index) => (index === cBoard ? true : done));
				cFeedback = null;
				cRight = null;
				if (cBoard + 1 >= TOTAL_DEMO_BOARDS) cDone = true;
				else cBoard += 1;
			});
		} else {
			cRight = null;
			cWrong = option.word;
			cFeedback = 'wrong';
			cMisses += 1;
			cLater(WRONG_MS, () => {
				cFeedback = null;
				cWrong = null;
			});
		}
	}

	// ── Shared switcher / reset ──────────────────────────────────────────────
	function resetActive(): void {
		if (iteration === 'A') aStart();
		else if (iteration === 'B') bStart();
		else cStart();
	}
	function goVariant(key: PrototypeMechanicKey): void {
		aClear();
		bClear();
		cClear();
		iteration = key;
		if (key === 'A') aStart();
		else if (key === 'B') bStart();
		else cStart();
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}
	function cycleVariant(delta: number): void {
		const index = MECHANIC_ORDER.indexOf(iteration);
		const next = MECHANIC_ORDER[(index + delta + MECHANIC_ORDER.length) % MECHANIC_ORDER.length];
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
		aClear();
		bClear();
		cClear();
	});

	interface PanelState {
		board: string;
		equation: string;
		progressLabel: string;
		progress: string;
		choice: string;
		result: string;
		misses: number;
	}

	function panelFor(
		round: BlendRound | null,
		boardIndex: number,
		done: boolean,
		feedback: 'correct' | 'wrong' | null,
		right: string | null,
		wrong: string | null,
		misses: number
	): PanelState {
		const solved = feedback === 'correct';
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${boardIndex + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done || !round ? '—' : equationFor(round, solved),
			progressLabel: 'Blended',
			progress: done ? '—' : solved ? '1 / 1' : '0 / 1',
			choice: done
				? '—'
				: right
					? `Picked ${right} ✓`
					: wrong
						? `Picked ${wrong} · not the word`
						: '—',
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	}

	const statePanel = $derived<PanelState>(
		iteration === 'A'
			? panelFor(aRound, aBoard, aDone, aFeedback, aRight, aWrong, aMisses)
			: iteration === 'B'
				? panelFor(bRound, bBoard, bDone, bFeedback, bRight, bWrong, bMisses)
				: panelFor(cRound, cBoard, cDone, cFeedback, cRight, cWrong, cMisses)
	);
</script>

{#snippet sparks(extra: string, left: string, top: string)}
	<span class="bl-burst {extra}" aria-hidden="true" style={`left:${left}; top:${top};`}>
		{#each SPARKS as spark, index (index)}
			<i
				class="bl-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet pipRow(list: boolean[])}
	<div class="bl-pips" aria-hidden="true">
		{#each list as done, index (index)}
			<span class="bl-pip" class:full={done}></span>
		{/each}
	</div>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic, onPlayAgain: () => void)}
	<div class="proto-done bl-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="bl-win-art" aria-hidden="true">
			<span class="bl-win-fruit"><FruitArt fruit="apple" i={0} /></span>
			<span class="bl-win-fruit"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="bl-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={onPlayAgain}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Blend sounds redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Blend sounds — mechanics</h1>
		<p>
			Learning goal: <code>blend_desc</code>
			<strong>{m.blend_desc()}</strong>. Existing games listen for a blend: prompt
			<code>blend_prompt</code>
			(<strong data-prompt="prompt">“{m.blend_prompt()}”</strong>), hint <code>blend_hint</code>
			(<strong class="proto-hint" data-prompt="hint">“{m.blend_hint()}”</strong>), tap lines
			<code>correctTap</code> (“{m.correctTap()}”) and <code>tryAgain</code> (“{m.tryAgain()}”), and
			picture options that show the bank emoji and word just like the real page. Four demo boards
			are built for this locale ({locale}) from <code>BLEND_BANK[locale]</code> with the real
			<code>pickRounds</code>
			rules at levels 1, 4, 7 and 10 (two pictures on level 1, three on levels 4, 7 and 10; tight on levels
			7 and 10): {boardSummary}. <strong>A Sound train</strong> — a sunny station platform where two
			little train cars carry the sound parts; tap the picture card on the platform and the cars
			couple into the blended word while the helper hops.
			<strong>B Bunny's sound smoothie</strong>
			— a sunny kitchen juice bar with Bunny chef and a cheerful CSS blender; the sound parts are two
			fruit cups and the picture labels sit on a tray; tap the right label and the cups fly into the blender,
			the purée turns green and the blended word pops out on a cup.
			<strong>C Sound bridge</strong>
			— a sunny river with two stepping banks carrying the sound parts; tap the picture stone on the lily
			pads and honey planks bridge the stream while the parts slide together and the bunny hops across.
			Every mechanic shows the two sound parts prominently (exact <code>BlendEntry</code>
			onset + rime, e.g. /c/ + /at/) and keeps the blended word hidden until the child taps: a right tap
			gives localized <code>correctTap</code> “{m.correctTap()}”, six sparks, a 1040 ms honey-pip
			hold (the pip waits empty, then fills and advances) and the two parts slide together into the
			blended word + picture; a wrong tap gives localized <code>tryAgain</code>
			“{m.tryAgain()}” with a coral wobble and a 900 ms lock on the options (no fail state, misses
			counted). The 4th board win card shows three stars, realistic apple + watermelon art in a
			dashed wooden frame, Confetti and Play again. Shared art only: the existing bank emoji
			pictures, <code>BunnyFace</code> (happy) and
			<code>FruitArt</code> — no new art keys, stickers or messages.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Blend sounds round 1 mechanics">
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
			{#if iteration === 'A'}
				<!-- ── A — Sound train ─────────────────────────────────────────── -->
				{#if !aDone && aCurrent && aRound}
					<p class="proto-kicker">Board {aBoard + 1} of {TOTAL_DEMO_BOARDS} · {aCurrent.label}</p>
					<h2 class="proto-title">{m.blend_name()}</h2>
					<p class="proto-sub">{active.subtitle}</p>
					<p class="bl-prompt">{m.blend_prompt()}</p>
					{@render pipRow(aPips)}
				{/if}
				<div
					class="bl-stage st-stage"
					data-mechanic="A"
					data-board={aCurrent?.id ?? 0}
					data-answer={aRound?.answer.word ?? ''}
					data-phase={aDone ? 'done' : 'answer'}
					data-feedback={aFeedback ?? ''}
				>
					{#if aDone}
						{@render donePanel(mechanicConfig('A'), aStart)}
					{:else if aCurrent && aRound}
						<span class="st-sky" aria-hidden="true">
							<span class="st-sun"></span>
							<span class="st-cloud c1"></span>
							<span class="st-cloud c2"></span>
							<span class="st-hill h1"></span>
							<span class="st-hill h2"></span>
						</span>
						<div class="st-topline">
							<span class="st-bunny" class:hop={aGood} aria-hidden="true">
								<BunnyFace emotion="happy" i={aBoard} />
							</span>
							<p class="bl-helper st-helper" class:good={aGood} class:retry={aRetry}>{aHelper}</p>
						</div>
						<div class="st-railway">
							<span class="st-station" aria-hidden="true">
								<span class="st-canopy"></span>
								<span class="st-sign">Sound station</span>
								<span class="st-pillars"></span>
							</span>
							<div class="st-train" class:coupled={aGood}>
								<div class="st-car onset" class:merge={aGood}>
									<span class="st-sound">{soundLabel(aRound.onset)}</span>
									<span class="st-wheel wl" aria-hidden="true"></span>
									<span class="st-wheel wr" aria-hidden="true"></span>
								</div>
								<span class="st-plus" class:fade={aGood} aria-hidden="true">+</span>
								<div class="st-car rime" class:merge={aGood}>
									<span class="st-sound">{soundLabel(aRound.rime)}</span>
									<span class="st-wheel wl" aria-hidden="true"></span>
									<span class="st-wheel wr" aria-hidden="true"></span>
								</div>
								{#if aGood}
									<span class="st-steam" aria-hidden="true"><i></i><i></i><i></i></span>
									<div class="st-blended bl-blended" data-blended={aRound.answer.word}>
										<span class="st-blended-pic">{aRound.answer.picture}</span>
										<span class="st-blended-word">{aRound.answer.word}</span>
									</div>
									{@render sparks('st-burst', '50%', '46%')}
								{/if}
							</div>
							<span class="st-rail" aria-hidden="true"></span>
						</div>
						<div class="st-platform">
							<div class="st-options bl-options" role="group" aria-label={m.blend_prompt()}>
								{#each aRound.options as option (option.word)}
									<button
										class="bl-option st-option"
										class:good={aGood && aRight === option.word}
										class:wrong={aRetry && aWrong === option.word}
										type="button"
										data-option={option.word}
										disabled={aFeedback !== null}
										aria-label={option.word}
										onclick={() => aTap(option)}
									>
										<span class="bl-option-pic">{option.picture}</span>
										<span class="bl-option-word">{option.word}</span>
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
				{#if !aDone}
					<p
						class="feedback"
						class:good={aGood}
						class:retry={aRetry}
						data-feedback={aFeedback ?? ''}
						aria-live="polite"
					>
						{#if aGood}{m.correctTap()}{:else if aRetry}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				<!-- ── B — Bunny's sound smoothie ──────────────────────────────── -->
				{#if !bDone && bCurrent && bRound}
					<p class="proto-kicker">Board {bBoard + 1} of {TOTAL_DEMO_BOARDS} · {bCurrent.label}</p>
					<h2 class="proto-title">{m.blend_name()}</h2>
					<p class="proto-sub">{active.subtitle}</p>
					<p class="bl-prompt">{m.blend_prompt()}</p>
					{@render pipRow(bPips)}
				{/if}
				<div
					class="bl-stage ss-stage"
					data-mechanic="B"
					data-board={bCurrent?.id ?? 0}
					data-answer={bRound?.answer.word ?? ''}
					data-phase={bDone ? 'done' : 'answer'}
					data-feedback={bFeedback ?? ''}
				>
					{#if bDone}
						{@render donePanel(mechanicConfig('B'), bStart)}
					{:else if bCurrent && bRound}
						<span class="ss-wall" aria-hidden="true">
							<span class="ss-window">
								<i class="ss-window-sun"></i><i class="ss-window-cloud"></i>
							</span>
							<span class="ss-shelf"><i></i><i></i><i></i></span>
							<span class="ss-counter"></span>
						</span>
						<div class="ss-topline">
							<span class="ss-bunny" class:hop={bGood} aria-hidden="true">
								<span class="ss-bunny-art"><BunnyFace emotion="happy" i={bBoard} /></span>
								<span class="ss-chef-hat"></span>
								<span class="ss-apron"></span>
							</span>
							<p class="bl-helper ss-helper" class:good={bGood} class:retry={bRetry}>{bHelper}</p>
						</div>
						<div class="ss-bar">
							<div class="ss-cups" class:blending={bGood}>
								<div class="ss-cup onset" class:blend={bGood}>
									<span class="ss-cup-straw" aria-hidden="true"></span>
									<span class="ss-cup-sip" aria-hidden="true"></span>
									<span class="ss-sound">{soundLabel(bRound.onset)}</span>
								</div>
								<div class="ss-cup rime" class:blend={bGood}>
									<span class="ss-cup-straw" aria-hidden="true"></span>
									<span class="ss-cup-sip" aria-hidden="true"></span>
									<span class="ss-sound">{soundLabel(bRound.rime)}</span>
								</div>
							</div>
							<span class="ss-plus" class:fade={bGood} aria-hidden="true">+</span>
							<div class="ss-blender" class:blending={bGood} aria-hidden="true">
								<span class="ss-blender-lid"></span>
								<span class="ss-blender-jar">
									<span class="ss-juice" class:green={bGood}></span>
									<span class="ss-swirl"></span>
								</span>
								<span class="ss-blender-handle"></span>
								<span class="ss-blender-base"><i class="ss-blender-btn"></i></span>
							</div>
							<span class="ss-pour" aria-hidden="true">→</span>
							<div class="ss-out">
								{#if bGood}
									<div class="ss-blended bl-blended" data-blended={bRound.answer.word}>
										<span class="ss-blended-pic">{bRound.answer.picture}</span>
										<span class="ss-blended-word">{bRound.answer.word}</span>
									</div>
									{@render sparks('ss-burst', '82%', '50%')}
								{:else}
									<span class="ss-out-empty" aria-hidden="true">?</span>
								{/if}
							</div>
						</div>
						<div class="ss-tray">
							<span class="ss-tray-label" aria-hidden="true">Picture labels</span>
							<div class="ss-options bl-options" role="group" aria-label={m.blend_prompt()}>
								{#each bRound.options as option (option.word)}
									<button
										class="bl-option ss-option"
										class:good={bGood && bRight === option.word}
										class:wrong={bRetry && bWrong === option.word}
										type="button"
										data-option={option.word}
										disabled={bFeedback !== null}
										aria-label={option.word}
										onclick={() => bTap(option)}
									>
										<span class="bl-option-pic">{option.picture}</span>
										<span class="bl-option-word">{option.word}</span>
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
				{#if !bDone}
					<p
						class="feedback"
						class:good={bGood}
						class:retry={bRetry}
						data-feedback={bFeedback ?? ''}
						aria-live="polite"
					>
						{#if bGood}{m.correctTap()}{:else if bRetry}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				<!-- ── C — Sound bridge ────────────────────────────────────────── -->
				{#if !cDone && cCurrent && cRound}
					<p class="proto-kicker">Board {cBoard + 1} of {TOTAL_DEMO_BOARDS} · {cCurrent.label}</p>
					<h2 class="proto-title">{m.blend_name()}</h2>
					<p class="proto-sub">{active.subtitle}</p>
					<p class="bl-prompt">{m.blend_prompt()}</p>
					{@render pipRow(cPips)}
				{/if}
				<div
					class="bl-stage sb-stage"
					data-mechanic="C"
					data-board={cCurrent?.id ?? 0}
					data-answer={cRound?.answer.word ?? ''}
					data-phase={cDone ? 'done' : 'answer'}
					data-feedback={cFeedback ?? ''}
				>
					{#if cDone}
						{@render donePanel(mechanicConfig('C'), cStart)}
					{:else if cCurrent && cRound}
						<span class="sb-sky" aria-hidden="true">
							<span class="sb-sun"></span>
							<span class="sb-cloud c1"></span>
							<span class="sb-cloud c2"></span>
							<span class="sb-tree t1"></span>
							<span class="sb-tree t2"></span>
							<span class="sb-bush b1"></span>
							<span class="sb-bush b2"></span>
						</span>
						<div class="sb-topline">
							<p class="bl-helper sb-helper" class:good={cGood} class:retry={cRetry}>{cHelper}</p>
						</div>
						<div class="sb-scene">
							<span class="sb-river" aria-hidden="true">
								<i class="sb-wave w1"></i><i class="sb-wave w2"></i><i class="sb-wave w3"></i>
							</span>
							<div class="sb-bank left">
								<span class="sb-grass" aria-hidden="true"></span>
								<span class="sb-part bl-part" class:merged={cGood}>
									<span class="sb-sound">{soundLabel(cRound.onset)}</span>
								</span>
							</div>
							<div class="sb-gap">
								<span class="sb-plus" class:fade={cGood} aria-hidden="true">+</span>
								{#if cGood}
									<span class="sb-planks" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
									<div class="sb-blended bl-blended" data-blended={cRound.answer.word}>
										<span class="sb-blended-pic">{cRound.answer.picture}</span>
										<span class="sb-blended-word">{cRound.answer.word}</span>
									</div>
									{@render sparks('sb-burst', '50%', '43%')}
								{/if}
							</div>
							<div class="sb-bank right">
								<span class="sb-grass" aria-hidden="true"></span>
								<span class="sb-part bl-part" class:merged={cGood}>
									<span class="sb-sound">{soundLabel(cRound.rime)}</span>
								</span>
							</div>
							<span class="sb-bunny" class:hop={cGood} aria-hidden="true">
								<BunnyFace emotion="happy" i={cBoard} />
							</span>
						</div>
						<div class="sb-pond">
							<div class="sb-options bl-options" role="group" aria-label={m.blend_prompt()}>
								{#each cRound.options as option (option.word)}
									<button
										class="bl-option sb-option"
										class:good={cGood && cRight === option.word}
										class:wrong={cRetry && cWrong === option.word}
										type="button"
										data-option={option.word}
										disabled={cFeedback !== null}
										aria-label={option.word}
										onclick={() => cTap(option)}
									>
										<span class="bl-option-pic">{option.picture}</span>
										<span class="bl-option-word">{option.word}</span>
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
				{#if !cDone}
					<p
						class="feedback"
						class:good={cGood}
						class:retry={cRetry}
						data-feedback={cFeedback ?? ''}
						aria-live="polite"
					>
						{#if cGood}{m.correctTap()}{:else if cRetry}{m.tryAgain()}{/if}
					</p>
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
			<button class="btn secondary proto-reset" type="button" onclick={resetActive}>Reset</button>
		</aside>
	</div>

	<section class="proto-tray" aria-label="Shared fruits across Blend sounds prototypes">
		<h2>
			10 shared fruit stickers reused
			<small>
				Existing realistic <code>fruit.*</code> stickers for the tray and win art — picture options
				use the existing bank emoji, <code>BunnyFace</code> (happy) is the helper; no new art keys in
				this mechanics round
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
		margin: 0 auto 0.65rem;
		max-width: 34rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.88rem;
		line-height: 1.4;
	}

	.bl-prompt {
		margin: 0 auto 0.55rem;
		width: fit-content;
		max-width: 100%;
		padding: 0.32rem 0.95rem;
		border-radius: 999px;
		background: #fff3dc;
		border: 2px solid #f3d9ab;
		color: #8a5a1e;
		font-weight: 800;
		font-size: 1rem;
		line-height: 1.3;
		text-align: center;
	}

	.bl-pips {
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 0 0 0.7rem;
	}

	.bl-pip {
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: #fffaf0;
		border: 2px solid #e6cfa8;
		transition:
			background 0.16s ease,
			border-color 0.16s ease,
			transform 0.2s ease;
	}

	.bl-pip.full {
		background: #ffd66e;
		border-color: #f5a623;
		box-shadow: inset 0 0 0 2px #fff3c9;
		transform: scale(1.08);
	}

	.feedback {
		min-height: 1.8rem;
		margin: 0.55rem 0 0.15rem;
		text-align: center;
		font-size: 1.35rem;
		font-weight: 800;
	}

	/* ── Shared stage ──────────────────────────────────────────────────────── */
	.bl-stage {
		position: relative;
		overflow: clip;
		isolation: isolate;
		min-height: 28rem;
		display: flex;
		flex-direction: column;
		border-radius: 1.35rem;
		border: 2.5px solid #f0dfc8;
		box-shadow: inset 0 0.2rem 0 rgba(255, 255, 255, 0.45);
	}

	.bl-stage[data-phase='done'] {
		min-height: 0;
		display: block;
		padding: 0.4rem 0.4rem 0.6rem;
		background: transparent;
		border-color: transparent;
		box-shadow: none;
	}

	.st-topline,
	.ss-topline,
	.sb-topline {
		position: relative;
		z-index: 5;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.6rem 0.8rem 0;
	}

	.bl-helper {
		flex: 1;
		min-width: 0;
		margin: 0;
		padding: 0.32rem 0.65rem;
		border-radius: 1rem;
		background: #fff7e6;
		border: 2px solid #f0d9b3;
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 700;
		line-height: 1.3;
		transition:
			background 0.14s ease,
			border-color 0.14s ease,
			color 0.14s ease;
	}

	.bl-helper.good {
		background: #eef9ea;
		border-color: #a9dba4;
		color: #2d6b32;
	}

	.bl-helper.retry {
		background: #fdeceb;
		border-color: #f3aaa6;
		color: #b93a34;
	}

	.bl-options {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.6rem;
	}

	.bl-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.1rem;
		min-width: 5.4rem;
		min-height: 5.2rem;
		padding: 0.45rem 0.8rem 0.5rem;
		border-radius: 1.1rem;
		border: 2.5px solid #e6cfa8;
		background: #fffdf7;
		color: var(--ink);
		cursor: pointer;
		font: inherit;
		box-shadow: 0 0.3rem 0 rgba(122, 84, 52, 0.16);
		transition:
			transform 0.14s ease,
			background 0.14s ease,
			border-color 0.14s ease,
			box-shadow 0.14s ease,
			color 0.14s ease;
	}

	.bl-option:disabled {
		cursor: default;
	}

	.bl-option-pic {
		font-size: 2.3rem;
		line-height: 1.1;
	}

	.bl-option-word {
		font-size: 1rem;
		font-weight: 800;
		letter-spacing: 0.01em;
		line-height: 1.2;
	}

	.bl-option.good {
		background: #dff5d8;
		border-color: #5fae62;
		color: #2d6b32;
		box-shadow: 0 0.3rem 0 rgba(63, 143, 66, 0.3);
	}

	.bl-option.wrong {
		background: #fde7e5;
		border-color: #e4574f;
		color: #b93a34;
		box-shadow: 0 0.3rem 0 rgba(228, 87, 79, 0.28);
		animation: bl-wobble 0.78s ease;
	}

	.bl-option.good .bl-option-pic {
		animation: bl-pic-pop 0.55s cubic-bezier(0.2, 1.5, 0.4, 1) both;
	}

	.bl-blended {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.25rem 0.7rem 0.25rem 0.45rem;
		border-radius: 1rem;
		background: #eaf9e4;
		border: 2.5px solid #5fae62;
		box-shadow: 0 0.3rem 0.7rem rgba(63, 143, 66, 0.28);
		white-space: nowrap;
		animation: bl-pop 0.55s cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	.bl-blended-pic {
		font-size: 1.8rem;
		line-height: 1;
	}

	.bl-blended-word {
		font-size: 1.2rem;
		font-weight: 900;
		color: #2d6b32;
		line-height: 1.1;
	}

	/* Sparks */
	.bl-burst {
		position: absolute;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.bl-spark {
		position: absolute;
		left: -0.24rem;
		top: -0.24rem;
		width: 0.48rem;
		height: 0.48rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 0.12rem #fff3c9;
		opacity: 0;
		animation: bl-spark 0.62s ease-out var(--delay, 0ms) forwards;
	}

	.bl-spark:nth-child(2n) {
		background: #e4574f;
		box-shadow: 0 0 0 0.12rem #ffe1df;
	}

	.bl-spark:nth-child(3n) {
		background: #5aa9e6;
		box-shadow: 0 0 0 0.12rem #dcefff;
	}

	/* ── Done panel ────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		text-align: center;
		padding: 0.85rem 0.4rem 0.9rem;
	}

	.bl-win-art {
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

	.bl-win-fruit {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.bl-win-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bl-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.bl-win-stars span:nth-child(2) {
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

	/* ══ A — Sound train ═══════════════════════════════════════════════════ */
	.st-stage {
		background: linear-gradient(180deg, #bfe6ff 0%, #e6f6ff 50%, #d6efc4 50%, #b5e0a2 100%);
	}

	.st-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.st-sun {
		position: absolute;
		top: 0.7rem;
		right: 1rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff3b0, #ffc94d 62%, #f5a623);
		box-shadow: 0 0 0 0.4rem rgba(255, 226, 138, 0.45);
		animation: bl-pulse 3.8s ease-in-out infinite;
	}

	.st-cloud {
		position: absolute;
		width: 3.4rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			0.9rem -0.45rem 0 -0.12rem #ffffff,
			-0.8rem -0.25rem 0 -0.2rem #ffffff;
		animation: bl-drift 6.5s ease-in-out infinite alternate;
	}

	.st-cloud.c1 {
		top: 1.3rem;
		left: 1.2rem;
	}

	.st-cloud.c2 {
		top: 2.6rem;
		right: 4.6rem;
		transform: scale(0.72);
		animation-delay: -2.4s;
	}

	.st-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		background: #9fd68c;
	}

	.st-hill.h1 {
		left: -8%;
		width: 58%;
		height: 30%;
		top: 34%;
		background: #a8dc96;
	}

	.st-hill.h2 {
		right: -10%;
		width: 62%;
		height: 26%;
		top: 38%;
		background: #8ccf7c;
	}

	.st-bunny {
		flex: none;
		width: 2.5rem;
		height: 2.5rem;
		display: block;
	}

	.st-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.st-bunny.hop {
		animation: bl-hop 0.55s ease;
	}

	.st-helper {
		flex: 1;
	}

	.st-railway {
		position: relative;
		z-index: 2;
		flex: 1;
		min-height: 10.4rem;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1.9rem 0.6rem 1.9rem;
	}

	.st-station {
		position: absolute;
		top: 0.55rem;
		right: 0.7rem;
		width: 6.4rem;
		height: 2.6rem;
		z-index: 1;
		pointer-events: none;
	}

	.st-canopy {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 0.95rem;
		border-radius: 0.6rem 0.6rem 0.2rem 0.2rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.8rem, #fff7ec 0.8rem 1.6rem);
		border: 2px solid #c9443d;
	}

	.st-sign {
		position: absolute;
		left: 50%;
		top: 0.9rem;
		transform: translateX(-50%);
		padding: 0.05rem 0.45rem;
		border-radius: 0.4rem;
		background: #fffdf7;
		border: 2px solid #b9793d;
		color: #7a4a12;
		font-size: 0.58rem;
		font-weight: 800;
		letter-spacing: 0.03em;
		white-space: nowrap;
		line-height: 1.3;
	}

	.st-pillars {
		position: absolute;
		left: 0.45rem;
		right: 0.45rem;
		top: 1.75rem;
		height: 0.7rem;
		border-left: 0.22rem solid #b9793d;
		border-right: 0.22rem solid #b9793d;
	}

	.st-train {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		height: 4.6rem;
	}

	.st-car {
		position: relative;
		width: 5.9rem;
		height: 3.6rem;
		display: grid;
		place-items: center;
		border-radius: 1.05rem 1.05rem 0.7rem 0.7rem;
		border: 2.5px solid #b9793d;
		box-shadow:
			inset 0 0.5rem 0 rgba(255, 255, 255, 0.45),
			0 0.25rem 0 rgba(90, 55, 20, 0.2);
		transition:
			transform 0.36s cubic-bezier(0.5, -0.1, 0.6, 1),
			opacity 0.26s ease 0.08s;
	}

	.st-car.onset {
		background: #ffd36b;
		border-color: #e09a2c;
	}

	.st-car.rime {
		background: #a9daf7;
		border-color: #4b9acb;
	}

	.st-car.merge {
		opacity: 0;
	}

	.st-car.onset.merge {
		transform: translateX(1.75rem) scale(0.84);
	}

	.st-car.rime.merge {
		transform: translateX(-1.75rem) scale(0.84);
	}

	.st-sound {
		position: relative;
		z-index: 1;
		font-size: 1.6rem;
		font-weight: 900;
		color: #4a342e;
		letter-spacing: 0.02em;
		line-height: 1;
		text-shadow: 0 0.12rem 0 rgba(255, 255, 255, 0.65);
	}

	.st-wheel {
		position: absolute;
		bottom: -0.48rem;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: #5a3a22;
		border: 0.2rem solid #c98f4d;
	}

	.st-wheel.wl {
		left: 0.75rem;
	}

	.st-wheel.wr {
		right: 0.75rem;
	}

	.st-plus {
		font-size: 1.5rem;
		font-weight: 900;
		color: #8a5a2b;
		width: 1.1rem;
		text-align: center;
		line-height: 1;
		transition: opacity 0.12s ease;
	}

	.st-plus.fade {
		opacity: 0;
	}

	.st-blended {
		position: absolute;
		left: 50%;
		top: 42%;
		transform: translate(-50%, -50%);
		z-index: 5;
	}

	.st-steam {
		position: absolute;
		left: 50%;
		top: -0.2rem;
		width: 3rem;
		height: 1.6rem;
		margin-left: -1.5rem;
		z-index: 4;
		pointer-events: none;
	}

	.st-steam i {
		position: absolute;
		bottom: 0;
		width: 0.65rem;
		height: 0.65rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.92);
		opacity: 0;
		animation: st-puff 0.9s ease-out infinite;
	}

	.st-steam i:nth-child(1) {
		left: 0.15rem;
	}

	.st-steam i:nth-child(2) {
		left: 1.15rem;
		animation-delay: 0.22s;
	}

	.st-steam i:nth-child(3) {
		left: 2.1rem;
		animation-delay: 0.44s;
	}

	.st-rail {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 1.25rem;
		height: 0.7rem;
		background: repeating-linear-gradient(90deg, #a86a37 0 0.36rem, transparent 0.36rem 0.92rem);
		border-top: 3px solid #8a5a3b;
		border-bottom: 3px solid #8a5a3b;
		opacity: 0.85;
	}

	.st-platform {
		position: relative;
		z-index: 3;
		padding: 0.95rem 0.7rem 1rem;
		background: repeating-linear-gradient(90deg, #edc58c 0 2.6rem, #e2b273 2.6rem 5.2rem);
		border-top: 4px solid #f5c542;
		box-shadow:
			inset 0 0.3rem 0 #ffe28a,
			inset 0 0.5rem 0.8rem rgba(122, 84, 52, 0.12);
	}

	/* ══ B — Bunny's sound smoothie ════════════════════════════════════════ */
	.ss-stage {
		background: linear-gradient(180deg, #fff1d6 0%, #ffe6c2 55%, #f4d3a4 55%, #e6b983 100%);
	}

	.ss-wall {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.ss-window {
		position: absolute;
		top: 0.7rem;
		right: 0.9rem;
		width: 5.2rem;
		height: 3.5rem;
		border-radius: 0.8rem;
		background: linear-gradient(180deg, #bfe6ff, #e9f7ff);
		border: 0.28rem solid #fffdf7;
		box-shadow:
			0 0 0 2px #d9b98a,
			0 0.25rem 0.5rem rgba(122, 84, 52, 0.12);
		overflow: hidden;
	}

	.ss-window-sun {
		position: absolute;
		top: 0.35rem;
		right: 0.5rem;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff3b0, #ffc94d);
		animation: bl-pulse 3.8s ease-in-out infinite;
	}

	.ss-window-cloud {
		position: absolute;
		left: 0.4rem;
		bottom: 0.7rem;
		width: 1.9rem;
		height: 0.62rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0.5rem -0.25rem 0 -0.06rem #ffffff;
		animation: bl-drift 6s ease-in-out infinite alternate;
	}

	.ss-shelf {
		position: absolute;
		top: 4.5rem;
		left: 0.9rem;
		display: flex;
		align-items: flex-end;
		gap: 0.28rem;
		padding-bottom: 0.18rem;
		border-bottom: 0.22rem solid #c98f4d;
	}

	.ss-shelf i {
		display: block;
		width: 0.75rem;
		border-radius: 0.2rem 0.2rem 0 0;
		background: #f4a3a3;
		height: 1.25rem;
	}

	.ss-shelf i:nth-child(2) {
		background: #9b7ed9;
		height: 1rem;
	}

	.ss-shelf i:nth-child(3) {
		background: #6cc07a;
		height: 1.45rem;
	}

	.ss-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 5.4rem;
		background: repeating-linear-gradient(90deg, #e8bd8a 0 3rem, #dcae78 3rem 6rem);
		border-top: 4px solid #c98f4d;
		box-shadow: inset 0 0.3rem 0.6rem rgba(122, 84, 52, 0.12);
	}

	.ss-topline {
		padding-right: 6.4rem;
	}

	.ss-bunny {
		position: relative;
		flex: none;
		width: 3.4rem;
		height: 3.7rem;
		display: block;
	}

	.ss-bunny-art {
		display: block;
		width: 2.7rem;
		height: 2.7rem;
		margin: 0.9rem 0 0 0.35rem;
	}

	.ss-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-chef-hat {
		position: absolute;
		top: 0.05rem;
		left: 0.72rem;
		width: 1.95rem;
		height: 1.15rem;
		border-radius: 0.8rem 0.8rem 0.25rem 0.25rem;
		background: #ffffff;
		border: 2px solid #ead9bd;
		box-shadow:
			-0.3rem 0.3rem 0 -0.1rem #ffffff,
			0.3rem 0.3rem 0 -0.1rem #ffffff;
		z-index: 2;
	}

	.ss-apron {
		position: absolute;
		bottom: 0.05rem;
		left: 0.95rem;
		width: 1.45rem;
		height: 0.95rem;
		border-radius: 0.2rem 0.2rem 0.5rem 0.5rem;
		background: #fff7ec;
		border: 2px solid #e4574f;
	}

	.ss-bunny.hop {
		animation: bl-hop 0.55s ease;
	}

	.ss-bar {
		position: relative;
		z-index: 3;
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.32rem;
		padding: 0.6rem 0.4rem 0.4rem;
	}

	.ss-cups {
		display: flex;
		align-items: center;
		gap: 0.3rem;
	}

	.ss-cup {
		position: relative;
		width: 3.5rem;
		height: 4.5rem;
		display: grid;
		place-items: center;
		border-radius: 0.55rem 0.55rem 1.25rem 1.25rem;
		border: 2.5px solid #d9a85c;
		background: linear-gradient(180deg, #fff3d4, #ffd98f);
		box-shadow: 0 0.28rem 0 rgba(122, 84, 52, 0.18);
		transition:
			transform 0.44s cubic-bezier(0.5, -0.1, 0.7, 1),
			opacity 0.32s ease 0.1s;
	}

	.ss-cup.rime {
		background: linear-gradient(180deg, #ffe6e6, #ffb3b3);
		border-color: #e08a8a;
	}

	.ss-cup-sip {
		position: absolute;
		left: 0.3rem;
		right: 0.3rem;
		bottom: 0.28rem;
		height: 0.55rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.55);
	}

	.ss-cup-straw {
		position: absolute;
		top: -0.62rem;
		right: 0.55rem;
		width: 0.3rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #5aa9e6;
		transform: rotate(16deg);
	}

	.ss-cup.rime .ss-cup-straw {
		background: #e4574f;
	}

	.ss-sound {
		position: relative;
		z-index: 1;
		font-size: 1.38rem;
		font-weight: 900;
		color: #4a342e;
		line-height: 1;
		text-shadow: 0 0.1rem 0 rgba(255, 255, 255, 0.7);
	}

	.ss-cups.blending .ss-cup.onset {
		transform: translate(6.7rem, 0.9rem) scale(0.5) rotate(20deg);
		opacity: 0;
	}

	.ss-cups.blending .ss-cup.rime {
		transform: translate(4.9rem, -0.2rem) scale(0.5) rotate(-16deg);
		opacity: 0;
	}

	.ss-plus {
		font-size: 1.35rem;
		font-weight: 900;
		color: #b9793d;
		width: 0.9rem;
		text-align: center;
		line-height: 1;
		transition: opacity 0.12s ease;
	}

	.ss-plus.fade {
		opacity: 0;
	}

	.ss-blender {
		position: relative;
		z-index: 4;
		flex: none;
		width: 4.6rem;
		height: 7.3rem;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.ss-blender-lid {
		width: 3.5rem;
		height: 0.68rem;
		border-radius: 0.5rem 0.5rem 0.2rem 0.2rem;
		background: #4a342e;
		z-index: 2;
	}

	.ss-blender-jar {
		position: relative;
		width: 3.3rem;
		height: 4.2rem;
		border-radius: 0.55rem 0.55rem 1rem 1rem;
		border: 2.5px solid #8fb6c8;
		background: rgba(226, 243, 252, 0.8);
		overflow: hidden;
	}

	.ss-juice {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 52%;
		background: linear-gradient(180deg, #ffd36b, #ffb84d);
		transition:
			background 0.3s ease,
			height 0.3s ease;
	}

	.ss-juice.green {
		background: linear-gradient(180deg, #a6e08a, #5fae62);
		height: 80%;
	}

	.ss-swirl {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 2.3rem;
		height: 2.3rem;
		margin: -1.15rem 0 0 -1.15rem;
		border-radius: 50%;
		border: 3px dashed rgba(255, 255, 255, 0.9);
		opacity: 0;
	}

	.ss-blender.blending .ss-swirl {
		opacity: 1;
		animation: ss-swirl 0.55s linear infinite;
	}

	.ss-blender.blending .ss-blender-jar {
		animation: ss-shake 0.26s ease-in-out infinite;
	}

	.ss-blender-handle {
		position: absolute;
		right: 0.03rem;
		top: 1.55rem;
		width: 1.2rem;
		height: 1.9rem;
		border: 3px solid #8fb6c8;
		border-left: 0;
		border-radius: 0 0.8rem 0.8rem 0;
	}

	.ss-blender-base {
		width: 4rem;
		height: 2.2rem;
		margin-top: -0.15rem;
		border-radius: 0.5rem 0.5rem 1rem 1rem;
		background: linear-gradient(180deg, #e4574f, #c9443d);
		box-shadow: inset 0 -0.28rem 0 rgba(0, 0, 0, 0.14);
		display: grid;
		place-items: center;
	}

	.ss-blender-btn {
		display: block;
		width: 0.95rem;
		height: 0.95rem;
		border-radius: 50%;
		background: #ffe28a;
		border: 2px solid #fff7ec;
	}

	.ss-pour {
		font-size: 1.3rem;
		font-weight: 900;
		color: #b9793d;
		line-height: 1;
	}

	.ss-out {
		position: relative;
		width: 5rem;
		height: 5.4rem;
		display: grid;
		place-items: center;
	}

	.ss-out-empty {
		width: 3.5rem;
		height: 4.3rem;
		display: grid;
		place-items: center;
		border-radius: 0.55rem 0.55rem 1.25rem 1.25rem;
		border: 2.5px dashed #c9a36d;
		background: rgba(255, 253, 247, 0.5);
		color: #c9a36d;
		font-size: 1.7rem;
		font-weight: 900;
	}

	.ss-blended {
		position: relative;
		flex-direction: column;
		gap: 0;
		padding: 0.2rem 0.55rem 0.32rem;
		border-radius: 0.7rem 0.7rem 1.25rem 1.25rem;
		background: linear-gradient(180deg, #f3fcef, #cdeec2);
	}

	.ss-blended .ss-blended-pic {
		font-size: 1.9rem;
	}

	.ss-blended .ss-blended-word {
		font-size: 1rem;
	}

	.ss-burst {
		z-index: 9;
	}

	.ss-tray {
		position: relative;
		z-index: 4;
		margin: 0.35rem 0.6rem 0.8rem;
		padding: 0.55rem 0.5rem 0.65rem;
		border-radius: 1.2rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(122, 84, 52, 0.08) 0 0.12rem,
				transparent 0.12rem 3.1rem
			),
			linear-gradient(180deg, #f6d6a6, #eec188);
		border: 3px solid #c98f4d;
		box-shadow:
			inset 0 0.3rem 0 rgba(255, 255, 255, 0.4),
			0 0.35rem 0 rgba(90, 55, 20, 0.18);
	}

	.ss-tray-label {
		display: block;
		margin: 0 auto 0.35rem;
		width: fit-content;
		font-size: 0.64rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #8a5a2b;
	}

	.ss-option {
		border-radius: 0.9rem;
		border-color: #d9b98a;
		box-shadow: 0 0.28rem 0 rgba(122, 84, 52, 0.2);
	}

	/* ══ C — Sound bridge ══════════════════════════════════════════════════ */
	.sb-stage {
		background: linear-gradient(180deg, #bfe6ff 0%, #e9f7ff 56%, #cdecc4 56%, #a9d99a 100%);
	}

	.sb-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.sb-sun {
		position: absolute;
		top: 0.7rem;
		right: 1rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff3b0, #ffc94d 62%, #f5a623);
		box-shadow: 0 0 0 0.4rem rgba(255, 226, 138, 0.45);
		animation: bl-pulse 3.8s ease-in-out infinite;
	}

	.sb-cloud {
		position: absolute;
		width: 3.2rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			0.85rem -0.42rem 0 -0.1rem #ffffff,
			-0.75rem -0.22rem 0 -0.18rem #ffffff;
		animation: bl-drift 6.5s ease-in-out infinite alternate;
	}

	.sb-cloud.c1 {
		top: 1.2rem;
		left: 1.1rem;
	}

	.sb-cloud.c2 {
		top: 2.3rem;
		right: 4.4rem;
		transform: scale(0.68);
		animation-delay: -2.2s;
	}

	.sb-tree {
		position: absolute;
		bottom: 25%;
		width: 2.2rem;
		height: 2.8rem;
		border-radius: 50% 50% 42% 42%;
		background: radial-gradient(circle at 35% 30%, #9fdb8c, #62ad57 75%);
		border: 2px solid #4f9544;
	}

	.sb-tree::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.75rem;
		width: 0.42rem;
		height: 0.85rem;
		margin-left: -0.21rem;
		border-radius: 0.2rem;
		background: #8a5a3b;
	}

	.sb-tree.t1 {
		left: 4%;
	}

	.sb-tree.t2 {
		right: 4%;
		transform: scale(0.82);
	}

	.sb-bush {
		position: absolute;
		bottom: 29%;
		width: 2.6rem;
		height: 1.3rem;
		border-radius: 999px 999px 0.4rem 0.4rem;
		background: #8ccf7c;
		border: 2px solid #6cb35f;
	}

	.sb-bush.b1 {
		left: 16%;
	}

	.sb-bush.b2 {
		right: 17%;
		transform: scale(0.85);
	}

	.sb-helper {
		text-align: center;
	}

	.sb-scene {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: center;
		height: 11.8rem;
		padding: 0 0.5rem;
	}

	.sb-river {
		position: absolute;
		left: 50%;
		top: 0;
		bottom: -0.2rem;
		width: 9.6rem;
		margin-left: -4.8rem;
		z-index: 0;
		background: linear-gradient(180deg, #8fd0f4, #4f9fdb);
		border-radius: 0 0 40% 40% / 0 0 0.8rem 0.8rem;
		overflow: hidden;
	}

	.sb-wave {
		position: absolute;
		left: 0.7rem;
		right: 0.7rem;
		height: 0.4rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.55);
		animation: sb-wave 2.2s ease-in-out infinite alternate;
	}

	.sb-wave.w1 {
		top: 1.4rem;
	}

	.sb-wave.w2 {
		top: 4.4rem;
		animation-delay: -0.8s;
	}

	.sb-wave.w3 {
		top: 7.6rem;
		animation-delay: -1.5s;
	}

	.sb-bank {
		position: relative;
		z-index: 2;
		flex: none;
		width: 5.9rem;
		height: 6.3rem;
		display: grid;
		place-items: center;
	}

	.sb-grass {
		position: absolute;
		inset: 0;
		border-radius: 46% 54% 44% 56% / 52% 46% 54% 48%;
		background: radial-gradient(circle at 32% 28%, #b4e39c, #77c167 68%, #5aa54d);
		border: 3px solid #4f9544;
		box-shadow:
			inset 0 -0.55rem 0 rgba(138, 106, 69, 0.55),
			0 0.3rem 0 rgba(60, 95, 50, 0.25);
	}

	.bl-part {
		position: relative;
		z-index: 1;
		display: grid;
		place-items: center;
		padding: 0.35rem 0.62rem;
		border-radius: 0.9rem;
		background: #fffdf7;
		border: 2.5px solid #e6cfa8;
		box-shadow: 0 0.25rem 0 rgba(122, 84, 52, 0.2);
		transition:
			transform 0.34s cubic-bezier(0.5, -0.1, 0.6, 1),
			opacity 0.26s ease 0.08s;
	}

	.sb-bank.left .bl-part.merged {
		transform: translateX(1.7rem) scale(0.7);
		opacity: 0;
	}

	.sb-bank.right .bl-part.merged {
		transform: translateX(-1.7rem) scale(0.7);
		opacity: 0;
	}

	.sb-sound {
		font-size: 1.55rem;
		font-weight: 900;
		color: #4a342e;
		line-height: 1;
	}

	.sb-gap {
		position: relative;
		z-index: 4;
		flex: none;
		width: 6.6rem;
		height: 6.3rem;
		display: grid;
		place-items: center;
	}

	.sb-plus {
		width: 2.2rem;
		height: 2.2rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: rgba(255, 253, 247, 0.85);
		border: 2px solid #b9d9ee;
		color: #3b6c88;
		font-size: 1.5rem;
		font-weight: 900;
		line-height: 1;
		transition: opacity 0.12s ease;
	}

	.sb-plus.fade {
		opacity: 0;
	}

	.sb-planks {
		position: absolute;
		left: -0.9rem;
		right: -0.9rem;
		top: 50%;
		height: 3.5rem;
		transform: translateY(-50%);
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		z-index: 1;
		pointer-events: none;
	}

	.sb-planks i {
		display: block;
		height: 0.66rem;
		border-radius: 0.35rem;
		background: repeating-linear-gradient(
			90deg,
			#f6c56d 0 1.9rem,
			#e0a64b 1.9rem 2.02rem,
			#f6c56d 2.02rem 3.9rem
		);
		border: 2px solid #b9793d;
		box-shadow: 0 0.14rem 0 rgba(90, 55, 20, 0.2);
		transform-origin: center;
		animation: sb-plank 0.36s ease both;
	}

	.sb-planks i:nth-child(2) {
		animation-delay: 0.06s;
	}

	.sb-planks i:nth-child(3) {
		animation-delay: 0.12s;
	}

	.sb-planks i:nth-child(4) {
		animation-delay: 0.18s;
	}

	.sb-blended {
		position: relative;
		z-index: 3;
	}

	.sb-bunny {
		position: absolute;
		z-index: 5;
		left: 4%;
		bottom: -0.85rem;
		width: 2.5rem;
		height: 2.5rem;
		pointer-events: none;
	}

	.sb-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sb-bunny.hop {
		left: calc(100% - 4.1rem);
		animation: sb-hop 1.05s ease-in-out both;
	}

	.sb-pond {
		position: relative;
		z-index: 3;
		flex: 1;
		display: flex;
		flex-direction: column;
		justify-content: center;
		padding: 0.95rem 0.55rem 1rem;
		border-top: 4px solid #bfe3c0;
		background:
			radial-gradient(circle at 7% 22%, #8fcf7f 0 0.5rem, transparent 0.56rem),
			radial-gradient(circle at 93% 72%, #8fcf7f 0 0.42rem, transparent 0.48rem),
			radial-gradient(circle at 21% 84%, #a6d998 0 0.34rem, transparent 0.4rem),
			linear-gradient(180deg, #74bfea, #4c98d4);
	}

	.sb-option {
		background: #f6fbea;
		border-color: #8fc47c;
		box-shadow: 0 0.3rem 0 rgba(47, 94, 52, 0.28);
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
		font-weight: 700;
		text-align: right;
		word-break: break-word;
	}

	.proto-reset {
		width: 100%;
		margin-top: 0.7rem;
	}

	/* ── Shared fruit tray ─────────────────────────────────────────────────── */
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

	/* ── Dev switcher ──────────────────────────────────────────────────────── */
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
		min-width: 12rem;
		text-align: center;
		line-height: 1.2;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes bl-pop {
		0% {
			transform: translate(-50%, -50%) scale(0.45);
			opacity: 0;
		}
		45% {
			opacity: 1;
		}
		65% {
			transform: translate(-50%, -50%) scale(1.12);
			opacity: 1;
		}
		100% {
			transform: translate(-50%, -50%) scale(1);
			opacity: 1;
		}
	}

	@keyframes bl-pop-rel {
		0% {
			transform: scale(0.45);
			opacity: 0;
		}
		45% {
			opacity: 1;
		}
		65% {
			transform: scale(1.12);
			opacity: 1;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes bl-pic-pop {
		0% {
			transform: scale(0.6) rotate(-8deg);
		}
		60% {
			transform: scale(1.22) rotate(4deg);
		}
		100% {
			transform: scale(1) rotate(0);
		}
	}

	@keyframes bl-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.28rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.2rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.14rem) rotate(1.5deg);
		}
	}

	@keyframes bl-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.5rem) scale(1.05);
		}
		65% {
			transform: translateY(0.06rem) scale(0.98);
		}
	}

	@keyframes bl-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.07);
		}
	}

	@keyframes bl-drift {
		0% {
			transform: translateX(-0.35rem);
		}
		100% {
			transform: translateX(0.45rem);
		}
	}

	@keyframes bl-spark {
		0% {
			transform: translate(0, 0) scale(0.6) rotate(0);
			opacity: 0;
		}
		25% {
			opacity: 1;
		}
		100% {
			transform: translate(var(--dx, 0), var(--dy, 0)) scale(0.35) rotate(var(--rot, 0deg));
			opacity: 0;
		}
	}

	@keyframes st-puff {
		0% {
			transform: translateY(0.2rem) scale(0.5);
			opacity: 0;
		}
		35% {
			opacity: 0.95;
		}
		100% {
			transform: translateY(-1.3rem) scale(1.15);
			opacity: 0;
		}
	}

	@keyframes ss-swirl {
		from {
			transform: rotate(0deg) scale(0.85);
		}
		50% {
			transform: rotate(180deg) scale(1.05);
		}
		to {
			transform: rotate(360deg) scale(0.85);
		}
	}

	@keyframes ss-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.12rem) rotate(-2deg);
		}
		75% {
			transform: translateX(0.12rem) rotate(2deg);
		}
	}

	@keyframes sb-wave {
		0% {
			transform: translateX(-0.3rem) scaleX(0.86);
			opacity: 0.55;
		}
		100% {
			transform: translateX(0.3rem) scaleX(1);
			opacity: 0.9;
		}
	}

	@keyframes sb-plank {
		0% {
			transform: scaleX(0.1);
			opacity: 0;
		}
		100% {
			transform: scaleX(1);
			opacity: 1;
		}
	}

	@keyframes sb-hop {
		0% {
			left: 4%;
			transform: translateY(0) scale(1);
		}
		25% {
			transform: translateY(-1.25rem) scale(1.06);
		}
		50% {
			transform: translateY(-0.05rem) scale(1);
		}
		75% {
			transform: translateY(-1.05rem) scale(1.04);
		}
		100% {
			left: calc(100% - 4.1rem);
			transform: translateY(0) scale(1);
		}
	}

	/* B/C blended cards animate in place (absolute centering lives on the element) */
	.st-blended {
		animation-name: bl-pop;
	}

	.ss-blended,
	.sb-blended {
		animation-name: bl-pop-rel;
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
		.proto-tabs {
			grid-template-columns: minmax(0, 1fr);
		}
		.proto-play-card {
			padding: 0.85rem 0.7rem 0.75rem;
		}
		.proto-title {
			font-size: 1.5rem;
		}
		.proto-sub {
			font-size: 0.8rem;
		}
		.bl-prompt {
			font-size: 0.9rem;
			padding: 0.26rem 0.75rem;
		}
		.bl-stage {
			min-height: 25.5rem;
		}
		.bl-helper {
			font-size: 0.74rem;
			padding: 0.28rem 0.55rem;
		}
		.bl-option {
			min-width: 5rem;
			min-height: 4.9rem;
			padding: 0.4rem 0.62rem 0.45rem;
		}
		.bl-option-pic {
			font-size: 2.05rem;
		}
		.bl-option-word {
			font-size: 0.92rem;
		}
		.bl-blended-pic {
			font-size: 1.55rem;
		}
		.bl-blended-word {
			font-size: 1.05rem;
		}
		.proto-switcher {
			font-size: 0.72rem;
			gap: 0.35rem;
			padding: 0.28rem 0.35rem;
			max-width: calc(100vw - 0.6rem);
		}
		.proto-switcher-label {
			min-width: 0;
			overflow: hidden;
			text-overflow: ellipsis;
		}
		.proto-switcher-arrow {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1rem;
		}
		.cue-grid {
			grid-template-columns: repeat(5, minmax(0, 1fr));
			gap: 0.35rem;
		}

		/* A mobile */
		.st-topline {
			padding: 0.5rem 0.55rem 0;
		}
		.st-bunny {
			width: 2.15rem;
			height: 2.15rem;
		}
		.st-railway {
			min-height: 9.2rem;
			padding: 1.7rem 0.4rem 1.7rem;
		}
		.st-station {
			width: 5.4rem;
			top: 0.35rem;
			right: 0.45rem;
		}
		.st-car {
			width: 5.1rem;
			height: 3.25rem;
		}
		.st-sound {
			font-size: 1.4rem;
		}
		.st-car.onset.merge {
			transform: translateX(1.5rem) scale(0.84);
		}
		.st-car.rime.merge {
			transform: translateX(-1.5rem) scale(0.84);
		}
		.st-platform {
			padding: 0.8rem 0.45rem 0.85rem;
		}
		.st-options {
			gap: 0.45rem;
		}

		/* B mobile */
		.ss-topline {
			padding: 0.5rem 4.9rem 0 0.55rem;
		}
		.ss-window {
			top: 0.5rem;
			right: 0.55rem;
			width: 4rem;
			height: 2.7rem;
			border-width: 0.22rem;
		}
		.ss-shelf {
			top: 3.5rem;
			left: 0.6rem;
		}
		.ss-bunny {
			width: 2.8rem;
			height: 3.15rem;
		}
		.ss-bunny-art {
			width: 2.25rem;
			height: 2.25rem;
			margin: 0.8rem 0 0 0.28rem;
		}
		.ss-chef-hat {
			left: 0.6rem;
			width: 1.65rem;
			height: 1rem;
		}
		.ss-apron {
			left: 0.78rem;
			width: 1.2rem;
			height: 0.8rem;
		}
		.ss-bar {
			gap: 0.2rem;
			padding: 0.45rem 0.25rem 0.3rem;
		}
		.ss-cups {
			gap: 0.22rem;
		}
		.ss-cup {
			width: 2.9rem;
			height: 3.9rem;
		}
		.ss-sound {
			font-size: 1.15rem;
		}
		.ss-cups.blending .ss-cup.onset {
			transform: translate(5.6rem, 0.8rem) scale(0.5) rotate(20deg);
		}
		.ss-cups.blending .ss-cup.rime {
			transform: translate(4.1rem, -0.2rem) scale(0.5) rotate(-16deg);
		}
		.ss-blender {
			width: 4rem;
			height: 6.4rem;
		}
		.ss-blender-lid {
			width: 3rem;
		}
		.ss-blender-jar {
			width: 2.9rem;
			height: 3.7rem;
		}
		.ss-blender-handle {
			right: -0.12rem;
			top: 1.35rem;
			width: 1rem;
			height: 1.7rem;
		}
		.ss-blender-base {
			width: 3.4rem;
			height: 1.95rem;
		}
		.ss-pour {
			font-size: 1rem;
		}
		.ss-out {
			width: 4.3rem;
			height: 4.8rem;
		}
		.ss-out-empty {
			width: 2.9rem;
			height: 3.8rem;
			font-size: 1.4rem;
		}
		.ss-blended {
			padding: 0.16rem 0.4rem 0.26rem;
		}
		.ss-blended .ss-blended-pic {
			font-size: 1.55rem;
		}
		.ss-blended .ss-blended-word {
			font-size: 0.9rem;
		}
		.ss-tray {
			margin: 0.3rem 0.45rem 0.7rem;
			padding: 0.45rem 0.35rem 0.55rem;
		}
		.ss-options {
			gap: 0.42rem;
		}

		/* C mobile */
		.sb-topline {
			padding: 0.5rem 0.55rem 0;
		}
		.sb-scene {
			height: 10.8rem;
			padding: 0 0.3rem;
		}
		.sb-river {
			width: 8.2rem;
			margin-left: -4.1rem;
		}
		.sb-bank {
			width: 5rem;
			height: 5.6rem;
		}
		.bl-part {
			padding: 0.3rem 0.5rem;
		}
		.sb-sound {
			font-size: 1.32rem;
		}
		.sb-gap {
			width: 5.4rem;
			height: 5.6rem;
		}
		.sb-tree {
			width: 1.8rem;
			height: 2.3rem;
			bottom: 24%;
		}
		.sb-bunny {
			width: 2.15rem;
			height: 2.15rem;
			bottom: -0.7rem;
		}
		.sb-bunny.hop {
			left: calc(100% - 3.4rem);
			animation-name: sb-hop-m;
		}
		.sb-pond {
			padding: 0.8rem 0.4rem 0.85rem;
		}
		.sb-options {
			gap: 0.42rem;
		}
	}

	@keyframes sb-hop-m {
		0% {
			left: 4%;
			transform: translateY(0) scale(1);
		}
		25% {
			transform: translateY(-1.15rem) scale(1.06);
		}
		50% {
			transform: translateY(-0.05rem) scale(1);
		}
		75% {
			transform: translateY(-0.95rem) scale(1.04);
		}
		100% {
			left: calc(100% - 3.4rem);
			transform: translateY(0) scale(1);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		:global(.proto-shell),
		:global(.proto-shell *),
		:global(.proto-shell *::before),
		:global(.proto-shell *::after) {
			animation: none !important;
			transition: none !important;
		}
		.bl-burst {
			display: none;
		}
	}
</style>
