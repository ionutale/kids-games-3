<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Capital and small redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards that
	 * mirror levels 1 / 4 / 7 / 10:
	 *   A Twin doors            — sunny house wall; tap the door whose plate is the case twin.
	 *   B Bunny's letter garden — sunny garden; tap the flower whose centre is the case twin.
	 *   C Chalkboard twins      — classroom easel; tap the chalk tile that snaps onto the board.
	 * Switchable by tabs, the dev switcher or `?variant=A|B|C`. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		CORRECT_HOLD_MS,
		DEMO_BOARDS,
		DEMO_FRUITS,
		PROTOTYPE_MECHANICS,
		PROTO_SPARKS,
		TOTAL_DEMO_BOARDS,
		WRONG_LOCK_MS,
		boardEquation,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		pickStateText,
		type LetterCaseDemoBoard,
		type PrototypeMechanicKey
	} from '#lib/letter-case-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const DOOR_COLORS = ['#ec9a66', '#f2b650', '#74aeda', '#a98ce0'] as const;
	const PETAL_COLORS = ['#f7a8bd', '#f9c76c', '#c8a7f0', '#91c9ef'] as const;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/letter-case', { locale }));

	function makeTimers() {
		const timers = new Set<ReturnType<typeof setTimeout>>();
		return {
			later(ms: number, fn: () => void): void {
				const timer = setTimeout(() => {
					timers.delete(timer);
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
	const aTimers = makeTimers();
	const bTimers = makeTimers();
	const cTimers = makeTimers();

	type LinkGeometry = {
		x1: number;
		y1: number;
		x2: number;
		y2: number;
		heartX: number;
		heartY: number;
	};

	/** Measure a honey link from one element's centre to another, in stage percentages. */
	function measureLink(
		stage: HTMLElement | undefined,
		from: Element | null | undefined,
		to: Element | null | undefined
	): LinkGeometry | null {
		if (!stage || !from || !to) return null;
		const s = stage.getBoundingClientRect();
		const f = from.getBoundingClientRect();
		const t = to.getBoundingClientRect();
		if (s.width <= 0 || s.height <= 0) return null;
		const x1 = ((f.left + f.width / 2 - s.left) / s.width) * 100;
		const y1 = ((f.top + f.height / 2 - s.top) / s.height) * 100;
		const x2 = ((t.left + t.width / 2 - s.left) / s.width) * 100;
		const y2 = ((t.top + t.height / 2 - s.top) / s.height) * 100;
		const c1y = y1 - 22;
		const c2y = y2 + 20;
		return {
			x1,
			y1,
			x2,
			y2,
			heartX: (x1 + 3 * x1 + 3 * x2 + x2) / 8,
			heartY: (y1 + 3 * c1y + 3 * c2y + y2) / 8
		};
	}

	// ── A — Twin doors ────────────────────────────────────────────────────────
	let aBoard = $state(0);
	let aPips = $state<boolean[]>([false, false, false]);
	let aDone = $state(false);
	let aFeedback = $state<'correct' | 'wrong' | null>(null);
	let aWrong = $state<string | null>(null);
	let aRight = $state<string | null>(null);
	let aLink = $state<LinkGeometry | null>(null);
	let aMisses = $state(0);
	let aStageEl: HTMLDivElement | undefined = $state();
	const aData = $derived<LetterCaseDemoBoard>(DEMO_BOARDS[aBoard] ?? DEMO_BOARDS[0]);
	const aCurrent = $derived(aDone ? null : aData);

	function aStart(): void {
		aTimers.clear();
		aBoard = 0;
		aPips = [false, false, false];
		aDone = false;
		aFeedback = null;
		aWrong = null;
		aRight = null;
		aLink = null;
		aMisses = 0;
	}
	function aPick(option: string): void {
		if (aDone || aFeedback !== null) return;
		const board = aData;
		if (!board.options.includes(option)) return;
		if (option === board.answer) {
			const plate = aStageEl?.querySelector(`.td-door[data-option="${option}"] .td-door-plate`);
			aLink = measureLink(aStageEl, plate, aStageEl?.querySelector('.td-shown'));
			aFeedback = 'correct';
			aRight = option;
			aWrong = null;
			aTimers.later(CORRECT_HOLD_MS, () => {
				aPips = aPips.map((done, index) => (index === aBoard ? true : done));
				aFeedback = null;
				aRight = null;
				aLink = null;
				if (aBoard + 1 >= TOTAL_DEMO_BOARDS) aDone = true;
				else aBoard += 1;
			});
		} else {
			aFeedback = 'wrong';
			aWrong = option;
			aMisses += 1;
			aTimers.later(WRONG_LOCK_MS, () => {
				aFeedback = null;
				aWrong = null;
			});
		}
	}

	// ── B — Bunny's letter garden ─────────────────────────────────────────────
	let bBoard = $state(0);
	let bPips = $state<boolean[]>([false, false, false]);
	let bDone = $state(false);
	let bFeedback = $state<'correct' | 'wrong' | null>(null);
	let bWrong = $state<string | null>(null);
	let bRight = $state<string | null>(null);
	let bLink = $state<LinkGeometry | null>(null);
	let bMisses = $state(0);
	let bStageEl: HTMLDivElement | undefined = $state();
	const bData = $derived<LetterCaseDemoBoard>(DEMO_BOARDS[bBoard] ?? DEMO_BOARDS[0]);
	const bCurrent = $derived(bDone ? null : bData);

	function bStart(): void {
		bTimers.clear();
		bBoard = 0;
		bPips = [false, false, false];
		bDone = false;
		bFeedback = null;
		bWrong = null;
		bRight = null;
		bLink = null;
		bMisses = 0;
	}
	function bPick(option: string): void {
		if (bDone || bFeedback !== null) return;
		const board = bData;
		if (!board.options.includes(option)) return;
		if (option === board.answer) {
			const flower = bStageEl?.querySelector(
				`.lg-flower[data-option="${option}"] .lg-flower-letter`
			);
			bLink = measureLink(bStageEl, flower, bStageEl?.querySelector('.lg-sign-letter'));
			bFeedback = 'correct';
			bRight = option;
			bWrong = null;
			bTimers.later(CORRECT_HOLD_MS, () => {
				bPips = bPips.map((done, index) => (index === bBoard ? true : done));
				bFeedback = null;
				bRight = null;
				bLink = null;
				if (bBoard + 1 >= TOTAL_DEMO_BOARDS) bDone = true;
				else bBoard += 1;
			});
		} else {
			bFeedback = 'wrong';
			bWrong = option;
			bMisses += 1;
			bTimers.later(WRONG_LOCK_MS, () => {
				bFeedback = null;
				bWrong = null;
			});
		}
	}

	// ── C — Chalkboard twins ──────────────────────────────────────────────────
	let cBoard = $state(0);
	let cPips = $state<boolean[]>([false, false, false]);
	let cDone = $state(false);
	let cFeedback = $state<'correct' | 'wrong' | null>(null);
	let cWrong = $state<string | null>(null);
	let cRight = $state<string | null>(null);
	let cMisses = $state(0);
	const cData = $derived<LetterCaseDemoBoard>(DEMO_BOARDS[cBoard] ?? DEMO_BOARDS[0]);
	const cCurrent = $derived(cDone ? null : cData);
	const cFilled = $derived(cFeedback === 'correct');

	function cStart(): void {
		cTimers.clear();
		cBoard = 0;
		cPips = [false, false, false];
		cDone = false;
		cFeedback = null;
		cWrong = null;
		cRight = null;
		cMisses = 0;
	}
	function cPick(option: string): void {
		if (cDone || cFeedback !== null) return;
		const board = cData;
		if (!board.options.includes(option)) return;
		if (option === board.answer) {
			cFeedback = 'correct';
			cRight = option;
			cWrong = null;
			cTimers.later(CORRECT_HOLD_MS, () => {
				cPips = cPips.map((done, index) => (index === cBoard ? true : done));
				cFeedback = null;
				cRight = null;
				if (cBoard + 1 >= TOTAL_DEMO_BOARDS) cDone = true;
				else cBoard += 1;
			});
		} else {
			cFeedback = 'wrong';
			cWrong = option;
			cMisses += 1;
			cTimers.later(WRONG_LOCK_MS, () => {
				cFeedback = null;
				cWrong = null;
			});
		}
	}

	// ── Switcher + state panel ────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];

	function clearAllTimers(): void {
		aTimers.clear();
		bTimers.clear();
		cTimers.clear();
	}
	function startVariant(key: PrototypeMechanicKey): void {
		clearAllTimers();
		if (key === 'A') aStart();
		else if (key === 'B') bStart();
		else cStart();
	}
	function resetActive(): void {
		startVariant(iteration);
	}
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			iteration = key;
			startVariant(key);
		}
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', iteration);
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

	type PanelState = {
		board: string;
		equation: string;
		progress: string;
		choice: string;
		result: string;
		misses: number;
	};

	function panelFor(
		board: number,
		done: boolean,
		feedback: 'correct' | 'wrong' | null,
		right: string | null,
		wrong: string | null,
		misses: number
	): PanelState {
		const data = DEMO_BOARDS[board] ?? DEMO_BOARDS[0];
		const choice =
			!done && feedback === 'correct' && right !== null
				? pickStateText(right, true)
				: !done && feedback === 'wrong' && wrong !== null
					? pickStateText(wrong, false)
					: '—';
		return {
			board: `${Math.min(board + 1, TOTAL_DEMO_BOARDS)} / ${TOTAL_DEMO_BOARDS}`,
			equation: done ? '—' : boardEquation(data),
			progress: done || feedback === 'correct' ? '1 / 1' : '0 / 1',
			choice,
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	}

	const statePanel = $derived.by(() => {
		if (iteration === 'A') return panelFor(aBoard, aDone, aFeedback, aRight, aWrong, aMisses);
		if (iteration === 'B') return panelFor(bBoard, bDone, bFeedback, bRight, bWrong, bMisses);
		return panelFor(cBoard, cDone, cFeedback, cRight, cWrong, cMisses);
	});

	onDestroy(() => {
		clearAllTimers();
	});
</script>

{#snippet pips(states: boolean[])}
	<div class="lc-pips" aria-hidden="true">
		{#each states as done, index (index)}
			<span class="lc-pip" class:full={done}></span>
		{/each}
	</div>
{/snippet}

{#snippet burst()}
	<span class="lc-burst" aria-hidden="true">
		{#each PROTO_SPARKS as spark, index (index)}
			<i
				class="lc-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet linkOverlay(link: LinkGeometry, twin: string)}
	<span
		class="lc-link show"
		style={`--lc-x1:${link.x1}%; --lc-y1:${link.y1}%; --lc-x2:${link.x2}%; --lc-y2:${link.y2}%;`}
		aria-hidden="true"
	>
		<svg class="lc-link-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
			<path
				class="lc-link-path"
				d={`M ${link.x1} ${link.y1} C ${link.x1} ${link.y1 - 22}, ${link.x2} ${link.y2 + 20}, ${link.x2} ${link.y2}`}
				vector-effect="non-scaling-stroke"
			/>
		</svg>
		<span class="lc-link-flyer">{twin}</span>
		<span class="lc-link-heart" style={`left:${link.heartX}%; top:${link.heartY}%;`}>♥</span>
	</span>
{/snippet}

{#snippet winCard()}
	<div class="proto-done">
		<Confetti />
		<div class="lc-win-art" aria-hidden="true">
			<span class="lc-win-cue"><FruitArt fruit="apple" /></span>
			<span class="lc-win-cue"><FruitArt fruit="watermelon" /></span>
		</div>
		<h2>{active.doneTitle}</h2>
		<p>{active.doneSubtitle}</p>
		<div class="lc-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={resetActive}>Play again</button>
	</div>
{/snippet}

{#snippet headBlock(board: LetterCaseDemoBoard, boardIndex: number, subtitle: string)}
	<p class="proto-kicker">Board {boardIndex + 1} of {TOTAL_DEMO_BOARDS} · {board.label}</p>
	<h2 class="proto-title">
		{board.ask === 'toUpper' ? m.case_prompt_upper() : m.case_prompt_lower()}
	</h2>
	<p class="proto-sub">{subtitle}</p>
{/snippet}

<svelte:head>
	<title>Lumi — Capital and small redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Capital and small — mechanics</h1>
		<p>
			Learning goal: <strong>{m.case_desc()}</strong> The shipped level keeps its shape: 3 rounds
			with
			<code>case_prompt_lower</code> ({m.case_prompt_lower()}), <code>case_prompt_upper</code>
			({m.case_prompt_upper()}) and <code>case_hint</code> ({m.case_hint()}). This round trials
			three genuinely different mechanics over the same four demo boards.
			<strong>A Twin doors</strong>
			(a sunny house wall with striped wallpaper, a potted plant and a window; the big shown letter sits
			on a wooden doorplate and the options are little wooden house doors — tap the right door and it
			swings open green while its twin letter flies to the big letter with a honey loop and heart),
			<strong>B Bunny's letter garden</strong>
			(a sunny garden with a pulsing sun, clouds, hills, grass, flowers and butterflies; the big letter
			sits on a honey flower sign beside the shared bunny gardener with a watering can — tap the right
			flower and it blooms, waters with a sparkle and links its twin letter up to the big letter) and
			<strong>C Chalkboard twins</strong>
			(a sunny classroom chalkboard on an easel with chalk dust, a pointer, a plant and books; the big
			letter is written in chalk and the options are chalk letter tiles on a tray — tap the right tile
			and it snaps onto the board green next to the shown letter with a honey link). The four demo boards
			mirror levels 1 / 4 / 7 / 10 (A → a with 2 choices, d → D with 3, tight P → p with o / q, tight
			w → W with V / X and one far letter): right answers sparkle with 6 sparks, say
			<code>correctTap</code>
			({m.correctTap()}) and fill a honey pip after the 1040 ms hold; wrong answers wobble coral
			with <code>tryAgain</code>
			({m.tryAgain()}) and a 900 ms lock (no fail state, misses counted). No new art or message
			keys: letters are big friendly CSS type, the bunny and the win-card apple and watermelon reuse
			shared components, and every prompt, hint and feedback string comes from existing localized
			keys. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Capital and small mechanics">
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
				<div
					class="td-root"
					data-phase={aDone ? 'done' : 'answer'}
					data-board={aBoard + 1}
					data-ask={aData.ask}
					data-shown={aData.shown}
					data-answer={aData.answer}
					data-feedback={aDone ? '' : (aFeedback ?? '')}
				>
					{#if aDone}
						{@render winCard()}
					{:else if aCurrent}
						{@render headBlock(aCurrent, aBoard, active.subtitle)}
						<div
							class="td-stage"
							class:is-correct={aFeedback === 'correct'}
							bind:this={aStageEl}
							role="group"
							aria-label="Twin doors"
						>
							<span class="td-stripes" aria-hidden="true"></span>
							<span class="td-eave" aria-hidden="true"></span>
							<span class="td-window" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b></span>
							<span class="td-plant" aria-hidden="true"><i></i><i></i><i></i><b></b></span>
							<span class="td-baseboard" aria-hidden="true"></span>
							<div class="td-plate" aria-hidden="true">
								<span class="td-plate-nail n1"></span>
								<span class="td-plate-nail n2"></span>
								<span class="lc-show td-shown">
									<span class="lc-letter">{aCurrent.shown}</span>
								</span>
							</div>
							{#if aLink && aFeedback === 'correct' && aRight !== null}
								{@render linkOverlay(aLink, aRight)}
							{/if}
							<div class="td-doors" style={`--td-n:${aCurrent.options.length}`}>
								{#each aCurrent.options as option, index (option)}
									{@const isRight = aFeedback === 'correct' && aRight === option}
									{@const isWrong = aFeedback === 'wrong' && aWrong === option}
									<button
										class="lc-option td-door"
										class:good={isRight}
										class:open={isRight}
										class:wrong={isWrong}
										data-option={option}
										type="button"
										aria-label={`Door with letter ${option}`}
										disabled={aFeedback === 'correct'}
										onclick={() => aPick(option)}
										style={`--td-door:${DOOR_COLORS[index % DOOR_COLORS.length]};`}
									>
										<span class="td-doorway" aria-hidden="true">
											<span class="td-doorway-glow"></span>
										</span>
										<span class="td-door-leaf" aria-hidden="true">
											<span class="td-door-planks"></span>
											<span class="td-door-plate"><span class="lc-letter">{option}</span></span>
											<span class="td-knob"></span>
										</span>
										{#if isRight}{@render burst()}{/if}
									</button>
								{/each}
							</div>
						</div>
						{@render pips(aPips)}
						<p
							class="feedback"
							class:good={aFeedback === 'correct'}
							class:retry={aFeedback === 'wrong'}
							aria-live="polite"
						>
							{#if aFeedback === 'correct'}{m.correctTap()}{:else if aFeedback === 'wrong'}{m.tryAgain()}{/if}
						</p>
					{/if}
				</div>
			{:else if iteration === 'B'}
				{#if bDone}
					{@render winCard()}
				{:else if bCurrent}
					{@render headBlock(bCurrent, bBoard, active.subtitle)}
					<div
						class="lg-stage"
						data-feedback={bFeedback ?? ''}
						data-board={bBoard + 1}
						data-ask={bCurrent.ask}
						data-shown={bCurrent.shown}
						data-answer={bCurrent.answer}
						bind:this={bStageEl}
						role="group"
						aria-label="Bunny's letter garden"
					>
						<span class="lg-sun" aria-hidden="true"></span>
						<span class="lg-cloud c1" aria-hidden="true"></span>
						<span class="lg-cloud c2" aria-hidden="true"></span>
						<span class="lg-cloud c3" aria-hidden="true"></span>
						<span class="lg-hill h1" aria-hidden="true"></span>
						<span class="lg-hill h2" aria-hidden="true"></span>
						<span class="lg-grass" aria-hidden="true"></span>
						<span class="lg-sprig s1" aria-hidden="true"></span>
						<span class="lg-sprig s2" aria-hidden="true"></span>
						<span class="lg-sprig s3" aria-hidden="true"></span>
						<span class="lg-daisy d1" aria-hidden="true"></span>
						<span class="lg-daisy d2" aria-hidden="true"></span>
						<span class="lg-butterfly bf1" aria-hidden="true"><i></i><i></i></span>
						<span class="lg-butterfly bf2" aria-hidden="true"><i></i><i></i></span>
						<div class="lg-sign" aria-hidden="true">
							<span class="lg-stem"></span>
							<span class="lg-sign-leaf l1"></span>
							<span class="lg-sign-leaf l2"></span>
							<span class="lg-sign-petals">
								<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
							</span>
							<span class="lc-show lg-sign-letter">
								<span class="lc-letter">{bCurrent.shown}</span>
							</span>
						</div>
						<div class="lg-bunny" class:hop={bFeedback === 'correct'} aria-hidden="true">
							<span class="lg-bunny-face"><BunnyFace emotion="happy" i={0} /></span>
							<svg class="lg-can" viewBox="0 0 76 60">
								<path
									d="M24 26 L8 13 L4 19 L22 37 Z"
									fill="#5aa9e6"
									stroke="#3d7fb5"
									stroke-width="3"
								/>
								<ellipse
									cx="6"
									cy="15"
									rx="7"
									ry="5.5"
									fill="#8cc8f0"
									stroke="#3d7fb5"
									stroke-width="3"
									transform="rotate(38 6 15)"
								/>
								<rect
									x="24"
									y="18"
									width="38"
									height="34"
									rx="9"
									fill="#5aa9e6"
									stroke="#3d7fb5"
									stroke-width="3"
								/>
								<path
									d="M62 26 q14 8 0 20"
									fill="none"
									stroke="#3d7fb5"
									stroke-width="5"
									stroke-linecap="round"
								/>
								<ellipse
									cx="43"
									cy="18"
									rx="15"
									ry="4.5"
									fill="#8cc8f0"
									stroke="#3d7fb5"
									stroke-width="3"
								/>
								<path
									d="M27 31 q16 8 32 0"
									fill="none"
									stroke="#a6d6f5"
									stroke-width="4"
									opacity="0.8"
								/>
							</svg>
						</div>
						{#if bLink && bFeedback === 'correct' && bRight !== null}
							{@render linkOverlay(bLink, bRight)}
						{/if}
						<div class="lg-flowers" style={`--lg-n:${bCurrent.options.length}`}>
							{#each bCurrent.options as option, index (option)}
								{@const isRight = bFeedback === 'correct' && bRight === option}
								{@const isWrong = bFeedback === 'wrong' && bWrong === option}
								<button
									class="lc-option lg-flower"
									class:good={isRight}
									class:bloom={isRight}
									class:wrong={isWrong}
									data-option={option}
									type="button"
									aria-label={`Flower with letter ${option}`}
									disabled={bFeedback === 'correct'}
									onclick={() => bPick(option)}
									style={`--lg-petal:${PETAL_COLORS[index % PETAL_COLORS.length]};`}
								>
									<span class="lg-petals" aria-hidden="true">
										<i></i><i></i><i></i><i></i><i></i><i></i>
									</span>
									<span class="lg-stemlet" aria-hidden="true"><i></i><i></i></span>
									<span class="lg-bloom-ring" aria-hidden="true"></span>
									<span class="lg-flower-letter lc-letter">{option}</span>
									{#if isRight}
										<span class="lg-drops" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
										{@render burst()}
									{/if}
								</button>
							{/each}
						</div>
					</div>
					{@render pips(bPips)}
					<p
						class="feedback"
						class:good={bFeedback === 'correct'}
						class:retry={bFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if bFeedback === 'correct'}{m.correctTap()}{:else if bFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if cDone}
				{@render winCard()}
			{:else if cCurrent}
				{@render headBlock(cCurrent, cBoard, active.subtitle)}
				<div
					class="ct-stage"
					data-feedback={cFeedback ?? ''}
					data-filled={cFilled ? 'true' : 'false'}
					data-board={cBoard + 1}
					data-ask={cCurrent.ask}
					data-shown={cCurrent.shown}
					data-answer={cCurrent.answer}
					role="group"
					aria-label="Chalkboard twins"
				>
					<span class="ct-window" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
					<span class="ct-beam" aria-hidden="true"></span>
					<span class="ct-plant" aria-hidden="true"><i></i><i></i><i></i><b></b></span>
					<span class="ct-books" aria-hidden="true"><i></i><i></i><i></i></span>
					<span class="ct-dust d1" aria-hidden="true"></span>
					<span class="ct-dust d2" aria-hidden="true"></span>
					<span class="ct-dust d3" aria-hidden="true"></span>
					<div class="ct-bunny" class:hop={cFilled} aria-hidden="true">
						<svg class="ct-pointer" viewBox="0 0 68 16">
							<line x1="12" y1="9" x2="64" y2="6" />
							<circle class="ct-pointer-tip" cx="6" cy="10" r="4.6" />
						</svg>
						<span class="ct-bunny-face"><BunnyFace emotion="happy" i={1} /></span>
					</div>
					<div class="ct-easel">
						<div class="ct-board">
							<div class="ct-board-inner">
								<span class="ct-dust d4" aria-hidden="true"></span>
								<span class="ct-dust d5" aria-hidden="true"></span>
								<div class="lc-show ct-shown" aria-hidden="true">
									<span class="lc-letter ct-chalk">{cCurrent.shown}</span>
								</div>
								<span class="ct-link" class:show={cFilled} aria-hidden="true"><i></i><b>♥</b></span>
								<div class="ct-slot" class:good={cFilled}>
									{#if cFilled}
										<span class="ct-snap lc-letter ct-chalk">{cCurrent.answer}</span>
										{@render burst()}
									{:else}
										<span class="ct-slot-mark" aria-hidden="true">?</span>
									{/if}
								</div>
							</div>
							<div class="ct-board-lip" aria-hidden="true">
								<span class="ct-eraser"></span>
								<span class="ct-chalk-stick s1"></span>
								<span class="ct-chalk-stick s2"></span>
							</div>
						</div>
						<div class="ct-legs" aria-hidden="true">
							<i class="l1"></i><i class="l2"></i><i class="bar"></i>
						</div>
					</div>
					<div class="ct-tray">
						<div class="ct-tiles" style={`--ct-n:${cCurrent.options.length}`}>
							{#each cCurrent.options as option, index (option)}
								{@const isRight = cFeedback === 'correct' && cRight === option}
								{@const isWrong = cFeedback === 'wrong' && cWrong === option}
								<button
									class="lc-option ct-tile"
									class:good={isRight}
									class:chosen={isRight}
									class:wrong={isWrong}
									data-option={option}
									type="button"
									aria-label={`Chalk tile with letter ${option}`}
									disabled={cFeedback === 'correct'}
									onclick={() => cPick(option)}
									style={`--ct-tilt:${index % 2 === 0 ? '-1.6deg' : '1.4deg'};`}
								>
									<span class="lc-letter ct-tile-letter">{option}</span>
								</button>
							{/each}
						</div>
					</div>
				</div>
				{@render pips(cPips)}
				<p
					class="feedback"
					class:good={cFeedback === 'correct'}
					class:retry={cFeedback === 'wrong'}
					aria-live="polite"
				>
					{#if cFeedback === 'correct'}{m.correctTap()}{:else if cFeedback === 'wrong'}{m.tryAgain()}{/if}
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
					<dt>Matched</dt>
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

	<section class="proto-tray" aria-label="Fruits in Capital and small">
		<h2>
			Fruits in this game
			<small>
				10 approved shared realistic <code>fruit.*</code> stickers reused across all three mechanics
				— no new art keys; letters stay big friendly CSS type and the bunny reuses the shared
				<code>BunnyFace</code>.
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_FRUITS as fruit, index (fruit)}
				<figure class="cue-item" data-fruit={fruit}>
					<span class="cue-art"><FruitArt {fruit} i={index} /></span>
					<figcaption>
						<code>{fruitArtKey(fruit)}</code>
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
		padding-bottom: 4rem;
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
		line-height: 1.15;
	}

	.proto-sub {
		margin: 0 auto 0.8rem;
		max-width: 33rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.88rem;
		line-height: 1.4;
	}

	.feedback {
		min-height: 1.8rem;
		margin: 0.3rem 0 0.1rem;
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

	/* ── Win card ───────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		text-align: center;
		padding: 1rem 0.5rem 1rem;
	}

	.lc-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #c99a5c;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.lc-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.lc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.lc-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.lc-win-stars span:nth-child(2) {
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

	/* ── Shared letter, pips, sparks, honey link ────────────────────────────── */
	.lc-letter {
		font-weight: 900;
		line-height: 1;
		letter-spacing: -0.02em;
		font-family: inherit;
	}

	.lc-show {
		display: grid;
		place-items: center;
	}

	.lc-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.55rem;
		margin-top: 0.6rem;
	}

	.lc-pip {
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 180ms ease,
			border-color 180ms ease,
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.lc-pip.full {
		background: radial-gradient(circle at 36% 30%, #ffeda9, #ffd257 48%, #f5a623);
		border: 2px solid #d98a1f;
		transform: scale(1.08);
		box-shadow: 0 0 0 0.22rem rgba(255, 214, 110, 0.32);
	}

	.lc-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.lc-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: lc-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.lc-spark:nth-child(even) {
		background: #f08a4b;
		box-shadow: 0 0 0 2px #ffe1c7;
	}

	.lc-spark:nth-child(3n) {
		background: #67b96a;
		box-shadow: 0 0 0 2px #dff3dd;
	}

	@keyframes lc-spark {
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

	.lc-link {
		position: absolute;
		inset: 0;
		z-index: 6;
		pointer-events: none;
		opacity: 0;
		transition: opacity 140ms ease;
	}

	.lc-link.show {
		opacity: 1;
	}

	.lc-link-svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.lc-link-path {
		fill: none;
		stroke: #f5a623;
		stroke-width: 4.5;
		stroke-linecap: round;
		stroke-dasharray: 0.6 4.2;
		filter: drop-shadow(0 1px 0 rgba(255, 246, 220, 0.9));
		animation: lc-dash 900ms linear infinite;
	}

	@keyframes lc-dash {
		to {
			stroke-dashoffset: -9.6;
		}
	}

	.lc-link-flyer {
		position: absolute;
		display: grid;
		place-items: center;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		background: #fff6df;
		border: 3px solid #f5a623;
		color: #7a4a12;
		font-weight: 900;
		font-size: 1.3rem;
		line-height: 1;
		box-shadow: 0 0.25rem 0.6rem rgba(150, 90, 20, 0.28);
		animation: lc-fly 860ms cubic-bezier(0.35, 0, 0.25, 1) both;
	}

	@keyframes lc-fly {
		0% {
			left: var(--lc-x1);
			top: var(--lc-y1);
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.7) rotate(-8deg);
		}
		18% {
			opacity: 1;
		}
		78% {
			opacity: 1;
		}
		100% {
			left: var(--lc-x2);
			top: var(--lc-y2);
			opacity: 0;
			transform: translate(-50%, -50%) scale(1.06) rotate(6deg);
		}
	}

	.lc-link-heart {
		position: absolute;
		transform: translate(-50%, -50%);
		width: 1.9rem;
		height: 1.9rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid #f5a623;
		color: #e4574f;
		font-size: 1rem;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(150, 90, 20, 0.22);
		animation: lc-heart 520ms cubic-bezier(0.2, 1.5, 0.4, 1) 160ms both;
	}

	@keyframes lc-heart {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3);
		}
		100% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1);
		}
	}

	@keyframes lc-wobble {
		0%,
		100% {
			transform: rotate(0deg);
		}
		20% {
			transform: rotate(-4deg);
		}
		40% {
			transform: rotate(4deg);
		}
		60% {
			transform: rotate(-3deg);
		}
		80% {
			transform: rotate(2deg);
		}
	}

	@keyframes lc-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-1.3rem) scale(1.04, 0.96);
		}
		65% {
			transform: translateY(0) scale(0.96, 1.04);
		}
	}

	/* ── A — Twin doors ─────────────────────────────────────────────────────── */
	.td-stage {
		position: relative;
		height: 25.5rem;
		border-radius: 1.25rem;
		overflow: hidden;
		border: 3px solid #e3bf8e;
		background: linear-gradient(180deg, #fff6e2 0%, #ffeacb 100%);
		box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.55);
	}

	.td-root {
		display: block;
	}

	.td-stripes {
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.5) 0 1.35rem,
			rgba(243, 208, 158, 0.42) 1.35rem 2.7rem
		);
	}

	.td-eave {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 0.95rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 1.5rem, #f39488 1.5rem 3rem);
		border-bottom: 3px solid rgba(120, 50, 30, 0.2);
		box-shadow: 0 0.25rem 0.5rem rgba(120, 60, 20, 0.14);
		z-index: 3;
	}

	.td-window {
		position: absolute;
		left: 1rem;
		top: 1.75rem;
		width: 5.4rem;
		height: 5rem;
		display: grid;
		grid-template-columns: 1fr 1fr;
		grid-template-rows: 1fr 1fr;
		gap: 3px;
		padding: 4px;
		border-radius: 0.7rem;
		background: #fffdf7;
		border: 3px solid #c99a63;
		box-shadow: 0 0.35rem 0.6rem rgba(120, 70, 25, 0.18);
		overflow: hidden;
	}

	.td-window i {
		display: block;
		background: linear-gradient(180deg, #bfe3ff, #e9f7ff);
		border-radius: 0.2rem;
		position: relative;
		z-index: 1;
	}

	.td-window b {
		position: absolute;
		right: 0.2rem;
		top: 0.2rem;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff3a8, #ffd24a 65%, #f5a623);
		box-shadow: 0 0 0.8rem rgba(255, 214, 74, 0.9);
		z-index: 0;
	}

	.td-plant {
		position: absolute;
		right: 1rem;
		top: 1.5rem;
		width: 4.4rem;
		height: 5.8rem;
		z-index: 1;
	}

	.td-plant i {
		position: absolute;
		left: 50%;
		bottom: 2.2rem;
		width: 1.5rem;
		height: 3rem;
		border-radius: 70% 30% 60% 40%;
		background: linear-gradient(160deg, #8fd083, #5da85f);
		border: 2px solid #3f8f42;
		transform-origin: 50% 100%;
	}

	.td-plant i:nth-child(1) {
		transform: translateX(-88%) rotate(-32deg);
	}

	.td-plant i:nth-child(2) {
		transform: translateX(-12%) rotate(30deg);
	}

	.td-plant i:nth-child(3) {
		transform: translateX(-50%) rotate(-2deg);
		height: 3.5rem;
	}

	.td-plant b {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 3.1rem;
		height: 2.5rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #ec9862, #cf7240);
		border: 2px solid #a8572c;
		border-radius: 0.3rem 0.3rem 0.9rem 0.9rem;
		clip-path: polygon(6% 0, 94% 0, 80% 100%, 20% 100%);
		box-shadow: inset 0 0.35rem 0 rgba(255, 255, 255, 0.28);
	}

	.td-baseboard {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 3.1rem;
		background: linear-gradient(180deg, #e6bd86, #d5a266);
		border-top: 3px solid #b97f44;
		box-shadow: inset 0 0.4rem 0 rgba(255, 255, 255, 0.25);
	}

	.td-plate {
		position: absolute;
		left: 50%;
		top: 1.55rem;
		transform: translateX(-50%);
		width: 7.6rem;
		height: 7rem;
		display: grid;
		place-items: center;
		border-radius: 1rem;
		background: linear-gradient(180deg, #e3b071, #c68b4c);
		border: 3px solid #9a6633;
		box-shadow:
			0 0.4rem 0 #8a5a2b,
			0 0.75rem 1.2rem rgba(90, 55, 20, 0.25),
			inset 0 0 0 4px rgba(255, 255, 255, 0.22);
		z-index: 2;
	}

	.td-plate-nail {
		position: absolute;
		top: 0.4rem;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #ffe9b8, #8a5a2b);
		border: 1px solid #6e451f;
	}

	.td-plate-nail.n1 {
		left: 0.45rem;
	}

	.td-plate-nail.n2 {
		right: 0.45rem;
	}

	.lc-show.td-shown {
		width: 100%;
		height: 100%;
	}

	.lc-show.td-shown .lc-letter {
		font-size: 4.1rem;
		color: #fff6df;
		text-shadow:
			0 3px 0 #7a4a1e,
			0 0 2px #7a4a1e;
	}

	.td-doors {
		position: absolute;
		left: 0.85rem;
		right: 0.85rem;
		bottom: 1.05rem;
		display: grid;
		grid-template-columns: repeat(var(--td-n), minmax(0, 1fr));
		justify-items: center;
		gap: 0.5rem;
		z-index: 3;
	}

	.td-door {
		position: relative;
		display: block;
		width: 100%;
		max-width: 6.8rem;
		height: 9.9rem;
		padding: 0;
		border: 0;
		background: transparent;
		cursor: pointer;
		perspective: 420px;
		border-radius: 0.8rem;
	}

	.td-doorway {
		position: absolute;
		inset: 0.5rem 0.28rem 0.3rem;
		border-radius: 0.6rem 0.6rem 0.3rem 0.3rem;
		background: radial-gradient(circle at 50% 46%, #4f8453, #2f5738 75%);
		border: 3px solid #7a4a22;
		box-shadow: inset 0 6px 12px rgba(0, 0, 0, 0.38);
		overflow: hidden;
	}

	.td-doorway-glow {
		position: absolute;
		inset: 0;
		background: radial-gradient(circle at 50% 46%, rgba(214, 255, 196, 0.95), transparent 68%);
		opacity: 0;
		transition: opacity 220ms ease;
	}

	.td-door.open .td-doorway-glow {
		opacity: 1;
	}

	.td-doorway::after {
		content: '✓';
		position: absolute;
		right: 0.32rem;
		bottom: 0.25rem;
		color: #f0ffe8;
		font-size: 1.15rem;
		font-weight: 900;
		opacity: 0;
		transition: opacity 200ms ease;
		z-index: 2;
	}

	.td-door.open .td-doorway::after {
		opacity: 1;
	}

	.td-door-leaf {
		position: absolute;
		inset: 0.1rem 0 0.55rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding-top: 0.85rem;
		border-radius: 0.65rem 0.65rem 0.25rem 0.25rem;
		background:
			linear-gradient(180deg, rgba(255, 255, 255, 0.3), rgba(0, 0, 0, 0.12)), var(--td-door);
		border: 3px solid #7c4a22;
		box-shadow:
			0 0.28rem 0 #7c4a22,
			inset 0 0 0 4px rgba(255, 255, 255, 0.22);
		transform-origin: left center;
		transition:
			transform 380ms cubic-bezier(0.3, 1.25, 0.5, 1),
			background 200ms ease,
			border-color 200ms ease,
			box-shadow 200ms ease;
		overflow: hidden;
		z-index: 1;
	}

	.td-door-planks {
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			90deg,
			transparent 0 1.1rem,
			rgba(90, 50, 20, 0.14) 1.1rem 1.18rem
		);
		pointer-events: none;
	}

	.td-door-plate {
		position: relative;
		min-width: 3.3rem;
		height: 3.2rem;
		padding: 0 0.45rem;
		display: grid;
		place-items: center;
		border-radius: 0.65rem;
		background: #fff6df;
		border: 3px solid #8a5a2b;
		box-shadow:
			0 2px 0 #8a5a2b,
			inset 0 0 0 2px #f6dfb6;
		z-index: 1;
	}

	.td-door-plate .lc-letter {
		font-size: 2.05rem;
		color: #5a3517;
	}

	.td-knob {
		position: absolute;
		right: 0.5rem;
		top: 58%;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #ffe9a8, #d9a02b);
		border: 2px solid #8a5a2b;
		z-index: 1;
	}

	.td-door:hover .td-door-plate {
		background: #fffdf5;
	}

	.td-door.open .td-door-leaf {
		transform: rotateY(-62deg);
		background: linear-gradient(180deg, #a4e0a2, #5da85f);
		border-color: #3f8f42;
		box-shadow:
			0 0.28rem 0 #3f8f42,
			inset 0 0 0 4px rgba(255, 255, 255, 0.3);
	}

	.td-door.open .td-door-plate {
		background: #f2fff0;
		border-color: #3f8f42;
		box-shadow:
			0 2px 0 #3f8f42,
			inset 0 0 0 2px #c9efc6;
	}

	.td-door.open .td-door-plate .lc-letter {
		color: #2f6b33;
	}

	.td-door.open .td-knob {
		background: radial-gradient(circle at 35% 35%, #eaffe0, #67b96a);
		border-color: #2f6b33;
	}

	.td-door.wrong .td-door-leaf {
		background: linear-gradient(180deg, #f29b92, #e4574f);
		border-color: #b93a34;
		box-shadow:
			0 0.28rem 0 #b93a34,
			inset 0 0 0 4px rgba(255, 255, 255, 0.28);
		animation: lc-wobble 420ms ease;
	}

	.td-door.wrong .td-door-plate {
		background: #fff0ee;
		border-color: #b93a34;
		box-shadow:
			0 2px 0 #b93a34,
			inset 0 0 0 2px #ffd3cd;
	}

	.td-door.wrong .td-door-plate .lc-letter {
		color: #b93a34;
	}

	.td-door.wrong .td-knob {
		background: radial-gradient(circle at 35% 35%, #ffe3de, #e4574f);
		border-color: #b93a34;
	}

	.td-door .lc-burst {
		left: 50%;
		top: 46%;
	}

	/* ── B — Bunny's letter garden ──────────────────────────────────────────── */
	.lg-stage {
		position: relative;
		height: 26.5rem;
		border-radius: 1.25rem;
		overflow: hidden;
		border: 3px solid #cfe4c2;
		background: linear-gradient(180deg, #a9dcff 0%, #cfefff 46%, #e9f8ff 62%);
		box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.55);
	}

	.lg-sun {
		position: absolute;
		right: 1.5rem;
		top: 1.1rem;
		width: 4.4rem;
		height: 4.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 38%, #fff6b8, #ffd24a 62%, #f5a623);
		box-shadow:
			0 0 0 0.7rem rgba(255, 226, 130, 0.38),
			0 0 2.2rem 0.5rem rgba(255, 210, 90, 0.55);
		animation: lg-sun-pulse 3.2s ease-in-out infinite;
		z-index: 1;
	}

	@keyframes lg-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			box-shadow:
				0 0 0 0.7rem rgba(255, 226, 130, 0.38),
				0 0 2.2rem 0.5rem rgba(255, 210, 90, 0.55);
		}
		50% {
			transform: scale(1.06);
			box-shadow:
				0 0 0 1rem rgba(255, 226, 130, 0.28),
				0 0 2.8rem 0.8rem rgba(255, 210, 90, 0.62);
		}
	}

	.lg-cloud {
		position: absolute;
		width: 5.4rem;
		height: 1.7rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		z-index: 1;
	}

	.lg-cloud::before,
	.lg-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.lg-cloud::before {
		left: 0.55rem;
		top: -0.75rem;
		width: 2.1rem;
		height: 2.1rem;
	}

	.lg-cloud::after {
		right: 0.65rem;
		top: -1rem;
		width: 2.5rem;
		height: 2.5rem;
	}

	.lg-cloud.c1 {
		left: 5%;
		top: 9%;
		animation: lg-drift 9s ease-in-out infinite alternate;
	}

	.lg-cloud.c2 {
		left: 40%;
		top: 7%;
		transform: scale(0.8);
		opacity: 0.86;
		animation: lg-drift 11s ease-in-out infinite alternate-reverse;
	}

	.lg-cloud.c3 {
		left: 57%;
		top: 24%;
		transform: scale(0.6);
		opacity: 0.8;
		animation: lg-drift 12s ease-in-out infinite alternate;
	}

	@keyframes lg-drift {
		from {
			margin-left: -0.7rem;
		}
		to {
			margin-left: 0.9rem;
		}
	}

	.lg-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 1;
	}

	.lg-hill.h1 {
		left: -12%;
		right: 28%;
		bottom: 22%;
		height: 36%;
		background: linear-gradient(180deg, #bde39f, #a6d789);
	}

	.lg-hill.h2 {
		right: -14%;
		left: 32%;
		bottom: 20%;
		height: 40%;
		background: linear-gradient(180deg, #a9da8d, #93cc78);
	}

	.lg-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 32%;
		background: linear-gradient(180deg, #9bd37f 0%, #82c469 26%, #6cb257 100%);
		border-top: 5px solid #8bcb6f;
		z-index: 2;
	}

	.lg-sprig {
		position: absolute;
		width: 0.24rem;
		height: 0.95rem;
		border-radius: 99px;
		background: #3f8f42;
		z-index: 3;
	}

	.lg-sprig::before,
	.lg-sprig::after {
		content: '';
		position: absolute;
		bottom: 0;
		width: 0.24rem;
		height: 0.85rem;
		border-radius: 99px;
		background: #3f8f42;
	}

	.lg-sprig::before {
		left: -0.28rem;
		transform: rotate(-24deg);
		transform-origin: bottom center;
	}

	.lg-sprig::after {
		left: 0.28rem;
		transform: rotate(22deg);
		transform-origin: bottom center;
	}

	.lg-sprig.s1 {
		left: 5%;
		bottom: 7%;
	}

	.lg-sprig.s2 {
		left: 48%;
		bottom: 4%;
	}

	.lg-sprig.s3 {
		right: 7%;
		bottom: 8%;
	}

	.lg-daisy {
		position: absolute;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 28%, #fffdf5 31% 64%, transparent 67%);
		z-index: 3;
	}

	.lg-daisy.d1 {
		left: 19%;
		bottom: 9%;
	}

	.lg-daisy.d2 {
		right: 21%;
		bottom: 6%;
	}

	.lg-butterfly {
		position: absolute;
		width: 1.7rem;
		height: 1.3rem;
		z-index: 4;
		animation: lg-flutter 2.8s ease-in-out infinite;
	}

	.lg-butterfly i {
		position: absolute;
		top: 0.1rem;
		width: 0.8rem;
		height: 1.1rem;
		border-radius: 70% 70% 60% 60%;
		background: #f7a8c4;
		border: 2px solid #c9688b;
		transform-origin: center right;
		animation: lg-wing 420ms ease-in-out infinite alternate;
	}

	.lg-butterfly i:first-child {
		left: 0;
	}

	.lg-butterfly i:last-child {
		right: 0;
		background: #f7cd6c;
		border-color: #c9982f;
		transform-origin: center left;
		animation-name: lg-wing-r;
	}

	.lg-butterfly.bf1 {
		left: 46%;
		top: 37%;
	}

	.lg-butterfly.bf2 {
		left: 60%;
		top: 48%;
		transform: scale(0.82);
		animation-delay: 500ms;
	}

	@keyframes lg-flutter {
		0%,
		100% {
			margin-top: 0;
			margin-left: 0;
		}
		50% {
			margin-top: -0.6rem;
			margin-left: 0.7rem;
		}
	}

	@keyframes lg-wing {
		from {
			transform: rotateY(0deg) rotate(8deg);
		}
		to {
			transform: rotateY(60deg) rotate(8deg);
		}
	}

	@keyframes lg-wing-r {
		from {
			transform: rotateY(0deg) rotate(-8deg);
		}
		to {
			transform: rotateY(-60deg) rotate(-8deg);
		}
	}

	.lg-sign {
		position: absolute;
		left: 26%;
		top: 34%;
		width: 8rem;
		height: 8rem;
		transform: translate(-50%, -50%);
		display: grid;
		place-items: center;
		z-index: 3;
		animation: lg-sway 4.4s ease-in-out infinite;
	}

	@keyframes lg-sway {
		0%,
		100% {
			transform: translate(-50%, -50%) rotate(-1.3deg);
		}
		50% {
			transform: translate(-50%, -50%) rotate(1.3deg);
		}
	}

	.lg-stem {
		position: absolute;
		left: 50%;
		top: 62%;
		width: 0.55rem;
		height: 8.2rem;
		margin-left: -0.275rem;
		border-radius: 99px;
		background: linear-gradient(90deg, #4f9a52, #74c271, #4f9a52);
		z-index: -1;
	}

	.lg-sign-leaf {
		position: absolute;
		width: 2.4rem;
		height: 1.25rem;
		background: linear-gradient(160deg, #82cb7e, #5da85f);
		border: 2px solid #3f8f42;
		border-radius: 0 100% 0 100%;
		z-index: -1;
	}

	.lg-sign-leaf.l1 {
		left: 8%;
		top: 64%;
		transform: rotate(-20deg);
	}

	.lg-sign-leaf.l2 {
		right: 6%;
		top: 76%;
		transform: rotate(160deg);
	}

	.lg-sign-petals {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 0;
	}

	.lg-sign-petals i {
		position: absolute;
		left: -1.45rem;
		top: -1.6rem;
		width: 2.9rem;
		height: 3.2rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #ffe08a, #f7b23a);
		border: 2px solid #e09a26;
		box-shadow: inset 0 -0.35rem 0 rgba(197, 124, 26, 0.25);
		transform: rotate(var(--a)) translateY(-2.35rem);
	}

	.lg-sign-petals i:nth-child(1) {
		--a: 0deg;
	}

	.lg-sign-petals i:nth-child(2) {
		--a: 45deg;
	}

	.lg-sign-petals i:nth-child(3) {
		--a: 90deg;
	}

	.lg-sign-petals i:nth-child(4) {
		--a: 135deg;
	}

	.lg-sign-petals i:nth-child(5) {
		--a: 180deg;
	}

	.lg-sign-petals i:nth-child(6) {
		--a: 225deg;
	}

	.lg-sign-petals i:nth-child(7) {
		--a: 270deg;
	}

	.lg-sign-petals i:nth-child(8) {
		--a: 315deg;
	}

	.lc-show.lg-sign-letter {
		position: relative;
		z-index: 2;
		width: 5.5rem;
		height: 5.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff9e3, #ffe7ab 56%, #f9ca5e);
		border: 4px solid #b9762a;
		box-shadow:
			0 0.35rem 0 #9a6222,
			inset 0 0 0 3px rgba(255, 255, 255, 0.55);
	}

	.lc-show.lg-sign-letter .lc-letter {
		font-size: 3.3rem;
		color: #5a3410;
	}

	.lg-bunny {
		position: absolute;
		right: 5%;
		top: 21%;
		display: flex;
		align-items: flex-end;
		z-index: 3;
		pointer-events: none;
	}

	.lg-bunny.hop {
		animation: lc-hop 560ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.lg-bunny-face {
		width: 6.4rem;
		height: 6.4rem;
		filter: drop-shadow(0 0.4rem 0.45rem rgba(60, 80, 30, 0.25));
	}

	.lg-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.lg-can {
		width: 4.5rem;
		height: 3.6rem;
		margin-left: -0.9rem;
		margin-bottom: 0.15rem;
		filter: drop-shadow(0 0.3rem 0.35rem rgba(60, 80, 30, 0.25));
	}

	.lg-flowers {
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		bottom: 0.9rem;
		display: grid;
		grid-template-columns: repeat(var(--lg-n), minmax(0, 1fr));
		justify-items: center;
		align-items: end;
		gap: 0.3rem;
		z-index: 5;
	}

	.lg-flower {
		position: relative;
		display: block;
		width: 100%;
		max-width: 6.9rem;
		height: 9rem;
		padding: 0;
		border: 0;
		background: transparent;
		cursor: pointer;
		border-radius: 1rem;
	}

	.lg-flower.wrong {
		animation: lc-wobble 420ms ease;
	}

	.lg-petals {
		position: absolute;
		left: 50%;
		top: 3rem;
		width: 0;
		height: 0;
	}

	.lg-flower .lg-petals i {
		position: absolute;
		left: -0.95rem;
		top: -1.15rem;
		width: 1.9rem;
		height: 2.3rem;
		border-radius: 50%;
		background: var(--lg-petal);
		border: 2px solid rgba(120, 60, 70, 0.16);
		box-shadow: inset 0 -0.3rem 0 rgba(120, 60, 70, 0.1);
		transform: rotate(var(--a)) translateY(-1.72rem);
		transform-origin: 50% 50%;
		transition:
			transform 320ms cubic-bezier(0.3, 1.3, 0.5, 1),
			background 240ms ease;
	}

	.lg-petals i:nth-child(1) {
		--a: 0deg;
	}

	.lg-petals i:nth-child(2) {
		--a: 60deg;
	}

	.lg-petals i:nth-child(3) {
		--a: 120deg;
	}

	.lg-petals i:nth-child(4) {
		--a: 180deg;
	}

	.lg-petals i:nth-child(5) {
		--a: 240deg;
	}

	.lg-petals i:nth-child(6) {
		--a: 300deg;
	}

	.lg-stemlet {
		position: absolute;
		left: 50%;
		top: 4.35rem;
		width: 0.42rem;
		height: 3.8rem;
		margin-left: -0.21rem;
		border-radius: 99px;
		background: linear-gradient(90deg, #4f9a52, #78c675, #4f9a52);
		z-index: 0;
	}

	.lg-stemlet i {
		position: absolute;
		width: 1.35rem;
		height: 0.72rem;
		background: linear-gradient(160deg, #82cb7e, #5da85f);
		border: 2px solid #3f8f42;
		border-radius: 0 100% 0 100%;
	}

	.lg-stemlet i:first-child {
		right: 0.25rem;
		top: 0.9rem;
		transform: rotate(160deg);
	}

	.lg-stemlet i:last-child {
		left: 0.25rem;
		top: 1.9rem;
		transform: rotate(-18deg);
	}

	.lg-bloom-ring {
		position: absolute;
		left: 50%;
		top: 3rem;
		width: 5.4rem;
		height: 5.4rem;
		margin: -2.7rem 0 0 -2.7rem;
		border-radius: 50%;
		border: 3px solid rgba(255, 214, 110, 0);
		box-shadow: 0 0 0 0 rgba(255, 214, 110, 0);
		opacity: 0;
		pointer-events: none;
		transition:
			opacity 200ms ease,
			border-color 200ms ease,
			box-shadow 200ms ease;
		z-index: 1;
	}

	.lg-flower-letter {
		position: absolute;
		left: 50%;
		top: 3rem;
		width: 3.25rem;
		height: 3.25rem;
		margin: -1.625rem 0 0 -1.625rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: #fff8e8;
		border: 3px solid #d98a1f;
		box-shadow: 0 0.25rem 0 #c07a1e;
		color: #5a3410;
		font-size: 1.95rem;
		z-index: 2;
		transition:
			background 220ms ease,
			border-color 220ms ease,
			box-shadow 220ms ease,
			transform 220ms ease,
			color 220ms ease;
	}

	.lg-flower:hover .lg-flower-letter {
		background: #fffdf5;
		transform: scale(1.04);
	}

	.lg-flower.bloom .lg-petals i {
		transform: rotate(var(--a)) translateY(-2.1rem) scale(1.12);
		background: linear-gradient(180deg, #ffe9a0, #f5a623);
		border-color: #d98a1f;
	}

	.lg-flower.bloom .lg-flower-letter {
		background: #e9f9e6;
		border-color: #5da85f;
		box-shadow:
			0 0.25rem 0 #3f8f42,
			0 0 0 0.35rem rgba(255, 214, 110, 0.55);
		color: #2f6b33;
		transform: scale(1.08);
	}

	.lg-flower.bloom .lg-bloom-ring {
		opacity: 1;
		border-color: #ffd66e;
		box-shadow: 0 0 0 0.5rem rgba(255, 214, 110, 0.26);
	}

	.lg-flower.wrong .lg-petals i {
		background: #f4a9a2;
		border-color: #d9534f;
	}

	.lg-flower.wrong .lg-flower-letter {
		background: #fff0ee;
		border-color: #e4574f;
		box-shadow: 0 0.25rem 0 #b93a34;
		color: #b93a34;
	}

	.lg-flower .lc-burst {
		left: 50%;
		top: 3rem;
	}

	.lg-drops {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 4;
	}

	.lg-drops i {
		position: absolute;
		width: 0.48rem;
		height: 0.72rem;
		border-radius: 50% 50% 50% 50% / 62% 62% 38% 38%;
		background: #6fbcf2;
		box-shadow: 0 0 0 2px rgba(214, 240, 255, 0.75);
		opacity: 0;
		animation: lg-drop 780ms ease-out infinite;
	}

	.lg-drops i:nth-child(1) {
		left: 18%;
		top: 22%;
		animation-delay: 0ms;
	}

	.lg-drops i:nth-child(2) {
		right: 16%;
		top: 26%;
		animation-delay: 140ms;
	}

	.lg-drops i:nth-child(3) {
		left: 12%;
		top: 44%;
		animation-delay: 260ms;
	}

	.lg-drops i:nth-child(4) {
		right: 10%;
		top: 48%;
		animation-delay: 380ms;
	}

	@keyframes lg-drop {
		0% {
			opacity: 0;
			transform: translateY(-0.4rem) scale(0.6);
		}
		30% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translateY(1.5rem) scale(1);
		}
	}

	/* ── C — Chalkboard twins ───────────────────────────────────────────────── */
	.ct-stage {
		position: relative;
		height: 26rem;
		border-radius: 1.25rem;
		overflow: hidden;
		border: 3px solid #e8d5b0;
		background: linear-gradient(180deg, #fff4d8 0%, #ffeacb 68%, #e7c797 68%, #d7ad78 100%);
		box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.55);
	}

	.ct-window {
		position: absolute;
		left: 0.95rem;
		top: 0.9rem;
		width: 4.6rem;
		height: 4.2rem;
		display: grid;
		grid-template-columns: 1fr 1fr;
		grid-template-rows: 1fr 1fr;
		gap: 2px;
		padding: 3px;
		border-radius: 0.5rem;
		background: #fffdf7;
		border: 3px solid #c99a63;
		box-shadow: 0 0.3rem 0.5rem rgba(120, 70, 25, 0.16);
		z-index: 1;
	}

	.ct-window i {
		display: block;
		background: linear-gradient(180deg, #bfe3ff, #eaf7ff);
		border-radius: 0.15rem;
	}

	.ct-window i:first-child {
		background: radial-gradient(circle at 65% 35%, #fff3a8 0 28%, #bfe3ff 32%, #eaf7ff);
	}

	.ct-beam {
		position: absolute;
		left: 4.6rem;
		top: 0;
		width: 12rem;
		height: 15rem;
		background: linear-gradient(125deg, rgba(255, 236, 170, 0.7), rgba(255, 236, 170, 0) 72%);
		transform: rotate(14deg) skewX(-8deg);
		transform-origin: top left;
		filter: blur(2px);
		pointer-events: none;
		z-index: 1;
	}

	.ct-plant {
		position: absolute;
		right: 1rem;
		top: 0.7rem;
		width: 4rem;
		height: 5.2rem;
		z-index: 1;
	}

	.ct-plant i {
		position: absolute;
		left: 50%;
		bottom: 2rem;
		width: 1.35rem;
		height: 2.8rem;
		border-radius: 70% 30% 60% 40%;
		background: linear-gradient(160deg, #8fd083, #5da85f);
		border: 2px solid #3f8f42;
		transform-origin: 50% 100%;
	}

	.ct-plant i:nth-child(1) {
		transform: translateX(-92%) rotate(-30deg);
	}

	.ct-plant i:nth-child(2) {
		transform: translateX(-8%) rotate(28deg);
	}

	.ct-plant i:nth-child(3) {
		transform: translateX(-50%) rotate(-2deg);
		height: 3.3rem;
	}

	.ct-plant b {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 2.8rem;
		height: 2.2rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #ec9862, #cf7240);
		border: 2px solid #a8572c;
		border-radius: 0.25rem 0.25rem 0.8rem 0.8rem;
		clip-path: polygon(6% 0, 94% 0, 80% 100%, 20% 100%);
	}

	.ct-books {
		position: absolute;
		left: 0.7rem;
		bottom: 8.7rem;
		display: flex;
		flex-direction: column;
		gap: 0.12rem;
		z-index: 1;
	}

	.ct-books i {
		display: block;
		height: 0.66rem;
		border-radius: 0.2rem 0.45rem 0.45rem 0.2rem;
		box-shadow: inset -0.4rem 0 0 rgba(255, 255, 255, 0.35);
		border: 1px solid rgba(90, 50, 20, 0.25);
	}

	.ct-books i:nth-child(1) {
		width: 3.1rem;
		background: #e4574f;
	}

	.ct-books i:nth-child(2) {
		width: 3.6rem;
		background: #5aa9e6;
	}

	.ct-books i:nth-child(3) {
		width: 2.8rem;
		background: #f5a623;
	}

	.ct-dust {
		position: absolute;
		border-radius: 50%;
		background: rgba(255, 250, 236, 0.8);
		pointer-events: none;
		z-index: 1;
	}

	.ct-dust.d1 {
		left: 28%;
		bottom: 7.2rem;
		width: 0.36rem;
		height: 0.36rem;
		animation: ct-dust 4s ease-in-out infinite alternate;
	}

	.ct-dust.d2 {
		left: 72%;
		bottom: 8rem;
		width: 0.28rem;
		height: 0.28rem;
		animation: ct-dust 5s ease-in-out 400ms infinite alternate;
	}

	.ct-dust.d3 {
		left: 64%;
		bottom: 6.8rem;
		width: 0.4rem;
		height: 0.4rem;
		animation: ct-dust 4.6s ease-in-out 800ms infinite alternate;
	}

	.ct-dust.d4 {
		left: 14%;
		top: 18%;
		width: 2.6rem;
		height: 1.2rem;
		background: radial-gradient(ellipse, rgba(255, 255, 255, 0.16), transparent 70%);
		animation: none;
	}

	.ct-dust.d5 {
		right: 12%;
		bottom: 12%;
		width: 3rem;
		height: 1.3rem;
		background: radial-gradient(ellipse, rgba(255, 255, 255, 0.13), transparent 70%);
		animation: none;
	}

	@keyframes ct-dust {
		from {
			transform: translateY(0);
			opacity: 0.55;
		}
		to {
			transform: translateY(-0.7rem);
			opacity: 0.95;
		}
	}

	.ct-bunny {
		position: absolute;
		right: 12%;
		top: 0.7rem;
		width: 5rem;
		height: 5rem;
		z-index: 3;
		pointer-events: none;
	}

	.ct-bunny.hop {
		animation: lc-hop 560ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.ct-bunny-face {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ct-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		filter: drop-shadow(0 0.3rem 0.35rem rgba(90, 60, 30, 0.22));
	}

	.ct-pointer {
		position: absolute;
		left: -4.1rem;
		top: 2.9rem;
		width: 4.5rem;
		height: 1.1rem;
		transform: rotate(-16deg);
		transform-origin: right center;
		overflow: visible;
		filter: drop-shadow(0 1px 1px rgba(30, 20, 10, 0.35));
	}

	.ct-pointer line {
		stroke: #f3b866;
		stroke-width: 5;
		stroke-linecap: round;
	}

	.ct-pointer-tip {
		fill: #e4574f;
		stroke: #fff3d6;
		stroke-width: 1.5;
	}

	.ct-easel {
		position: absolute;
		left: 50%;
		top: 2.4rem;
		transform: translateX(-50%);
		width: min(86%, 26.5rem);
		z-index: 2;
	}

	.ct-board {
		padding: 0.55rem 0.55rem 0;
		border-radius: 0.9rem;
		background: linear-gradient(180deg, #cf9158, #aa6b3c);
		border: 2px solid #8a5528;
		box-shadow:
			0 0.35rem 0 #85502b,
			0 0.7rem 1.2rem rgba(80, 45, 15, 0.25);
	}

	.ct-board-inner {
		position: relative;
		height: 10.6rem;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.65rem;
		border-radius: 0.55rem;
		background:
			radial-gradient(ellipse at 26% 22%, rgba(255, 255, 255, 0.1), transparent 42%),
			radial-gradient(ellipse at 78% 72%, rgba(255, 255, 255, 0.07), transparent 38%),
			linear-gradient(160deg, #356a54, #2a5644 55%, #244b3b);
		box-shadow:
			inset 0 0 0 3px #9a622f,
			inset 0 0.4rem 1rem rgba(0, 0, 0, 0.35);
		overflow: hidden;
	}

	.lc-show.ct-shown {
		width: 5.2rem;
		height: 6rem;
		transform: rotate(-2deg);
	}

	.lc-show.ct-shown .lc-letter {
		font-size: 3.9rem;
	}

	.ct-chalk {
		color: #f9f5e6;
		text-shadow:
			0 0 2px rgba(255, 255, 255, 0.65),
			1px 1px 0 rgba(255, 255, 255, 0.22);
	}

	.ct-link {
		position: relative;
		width: 3.1rem;
		height: 2.6rem;
		display: grid;
		place-items: center;
		opacity: 0;
		transition: opacity 180ms ease;
	}

	.ct-link i {
		position: absolute;
		left: 0;
		right: 0;
		top: 50%;
		border-top: 4px dashed #f5a623;
		filter: drop-shadow(0 1px 0 rgba(60, 30, 10, 0.5));
	}

	.ct-link b {
		position: relative;
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 50%;
		background: #2c5a47;
		border: 2px solid #f5a623;
		color: #ff8a7f;
		font-size: 0.95rem;
		line-height: 1;
		transform: translateY(-0.45rem) scale(0.5);
		transition: transform 280ms cubic-bezier(0.2, 1.5, 0.4, 1);
	}

	.ct-link.show {
		opacity: 1;
	}

	.ct-link.show b {
		transform: translateY(-0.45rem) scale(1);
	}

	.ct-slot {
		position: relative;
		width: 5.2rem;
		height: 6rem;
		display: grid;
		place-items: center;
		border-radius: 0.8rem;
		border: 3px dashed rgba(255, 255, 255, 0.38);
		color: rgba(255, 255, 255, 0.5);
		font-size: 2rem;
		font-weight: 900;
		transition:
			border-color 200ms ease,
			background 200ms ease,
			box-shadow 200ms ease;
	}

	.ct-slot-mark {
		font-size: 2rem;
		font-weight: 900;
		color: rgba(255, 255, 255, 0.42);
	}

	.ct-slot.good {
		border: 3px solid #9be29b;
		background: radial-gradient(
			circle at 50% 42%,
			rgba(155, 226, 155, 0.32),
			rgba(155, 226, 155, 0.1)
		);
		box-shadow:
			0 0 0 0.35rem rgba(155, 226, 155, 0.16),
			0 0 1.4rem rgba(155, 226, 155, 0.45);
	}

	.ct-slot.good::after {
		content: '✓';
		position: absolute;
		right: -0.55rem;
		bottom: -0.55rem;
		width: 1.5rem;
		height: 1.5rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: #5da85f;
		border: 2px solid #eaffe8;
		color: #ffffff;
		font-size: 0.9rem;
		font-weight: 900;
		line-height: 1;
	}

	.ct-snap {
		display: block;
		font-size: 3.9rem;
		color: #b9f3b0;
		text-shadow:
			0 0 2px rgba(215, 255, 205, 0.85),
			1px 1px 0 rgba(40, 100, 50, 0.5);
		animation: ct-snap 300ms cubic-bezier(0.2, 1.35, 0.4, 1) both;
	}

	@keyframes ct-snap {
		0% {
			opacity: 0;
			transform: translateY(-2.2rem) scale(1.35) rotate(-7deg);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	.ct-slot .lc-burst {
		left: 50%;
		top: 50%;
	}

	.ct-board-lip {
		position: relative;
		height: 1.15rem;
		margin: 0.15rem -0.55rem 0;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		border-radius: 0 0 0.6rem 0.6rem;
		background: linear-gradient(180deg, #b97a44, #9a622f);
		box-shadow: 0 0.25rem 0 #7a4a22;
	}

	.ct-eraser {
		width: 2.1rem;
		height: 0.62rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #f4a3a3 0 45%, #6d6a8a 45% 100%);
		border: 1px solid #5d5a78;
	}

	.ct-chalk-stick {
		width: 1.6rem;
		height: 0.34rem;
		border-radius: 99px;
		background: #fff8e6;
		box-shadow: 0 0.1rem 0 rgba(0, 0, 0, 0.2);
	}

	.ct-chalk-stick.s2 {
		width: 1.15rem;
		background: #ffd66e;
	}

	.ct-legs {
		position: relative;
		height: 3.7rem;
	}

	.ct-legs i {
		position: absolute;
		top: 0;
		display: block;
		width: 0.62rem;
		height: 100%;
		background: linear-gradient(90deg, #b97a44, #8f5a2b);
		border-radius: 0 0 0.3rem 0.3rem;
	}

	.ct-legs .l1 {
		left: 15%;
		transform: rotate(7deg);
		transform-origin: top center;
	}

	.ct-legs .l2 {
		right: 15%;
		transform: rotate(-7deg);
		transform-origin: top center;
	}

	.ct-legs .bar {
		left: 23%;
		right: 23%;
		top: 48%;
		width: auto;
		height: 0.48rem;
		border-radius: 0.3rem;
		background: #9a622f;
		transform: none;
	}

	.ct-tray {
		position: absolute;
		left: 0.75rem;
		right: 0.75rem;
		bottom: 0.75rem;
		z-index: 4;
		padding: 0.5rem 0.55rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #d6a066, #b77b46);
		border: 2px solid #8f5a2b;
		box-shadow:
			0 0.35rem 0 #7c4c22,
			0 0.6rem 1rem rgba(80, 45, 15, 0.22),
			inset 0 2px 0 rgba(255, 255, 255, 0.25);
	}

	.ct-tiles {
		display: grid;
		grid-template-columns: repeat(var(--ct-n), minmax(0, 1fr));
		justify-items: center;
		gap: 0.5rem;
	}

	.ct-tile {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		max-width: 5.2rem;
		height: 5.1rem;
		padding: 0;
		border-radius: 0.8rem;
		background: linear-gradient(160deg, #3a6c57, #2b5444);
		border: 3px solid #e9e1cc;
		box-shadow:
			0 0.25rem 0 #1f3f33,
			0 0.35rem 0.6rem rgba(30, 20, 10, 0.3);
		color: #fbf7e8;
		cursor: pointer;
		transform: rotate(var(--ct-tilt, 0deg));
		transition:
			transform 180ms ease,
			background 180ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.ct-tile-letter {
		font-size: 2.5rem;
		color: #fbf7e8;
		text-shadow:
			0 0 2px rgba(255, 255, 255, 0.55),
			1px 1px 0 rgba(0, 0, 0, 0.18);
	}

	.ct-tile:hover {
		transform: rotate(0deg) translateY(-3px);
	}

	.ct-tile.chosen {
		background: linear-gradient(160deg, #5aa85f, #3f8f42);
		border-color: #d6ffd0;
		box-shadow:
			0 0.25rem 0 #2f6b33,
			0 0 0 0.3rem rgba(155, 226, 155, 0.35),
			0 0 1.1rem rgba(155, 226, 155, 0.5);
		transform: translateY(-4px) rotate(0deg);
	}

	.ct-tile.wrong {
		background: linear-gradient(160deg, #a8504a, #8d3c37);
		border-color: #ffc9c2;
		box-shadow: 0 0.25rem 0 #6e2b27;
		animation: lc-wobble 420ms ease;
	}

	.ct-tile.wrong .ct-tile-letter {
		color: #ffe3de;
	}

	/* ── Fruit tray ─────────────────────────────────────────────────────────── */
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
		font-size: 0.62rem;
		text-align: center;
		overflow-wrap: anywhere;
	}

	/* Floating prototype switcher (dev only) ---------------------------------- */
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
		min-width: 10.5rem;
		text-align: center;
		line-height: 1.2;
	}

	/* Responsive -------------------------------------------------------------- */
	@media (max-width: 920px) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}
		.proto-state {
			position: static;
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
			padding: 0.95rem 0.75rem 0.85rem;
		}
		.proto-kicker {
			font-size: 0.63rem;
			letter-spacing: 0.04em;
		}
		.proto-title {
			font-size: 1.5rem;
		}
		.proto-sub {
			font-size: 0.82rem;
		}
		.proto-switcher {
			font-size: 0.76rem;
			gap: 0.35rem;
			padding: 0.28rem 0.35rem;
		}
		.proto-switcher-label {
			min-width: 8.8rem;
		}
		.proto-switcher-arrow {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1rem;
		}

		/* A mobile */
		.td-stage {
			height: 26rem;
		}
		.td-window {
			left: 0.55rem;
			top: 1.45rem;
			width: 4rem;
			height: 3.9rem;
		}
		.td-plant {
			right: 0.55rem;
			top: 1.3rem;
			width: 3.2rem;
			height: 4.6rem;
		}
		.td-plant i {
			width: 1.1rem;
			height: 2.3rem;
			bottom: 1.8rem;
		}
		.td-plant i:nth-child(3) {
			height: 2.7rem;
		}
		.td-plant b {
			width: 2.4rem;
			height: 2rem;
		}
		.td-plate {
			top: 1.3rem;
			width: 6.4rem;
			height: 6rem;
		}
		.lc-show.td-shown .lc-letter {
			font-size: 3.5rem;
		}
		.td-doors {
			left: 0.5rem;
			right: 0.5rem;
			bottom: 0.95rem;
			gap: 0.35rem;
		}
		.td-door {
			height: 8.9rem;
		}
		.td-door-leaf {
			padding-top: 0.65rem;
		}
		.td-door-plate {
			min-width: 2.7rem;
			height: 2.75rem;
			padding: 0 0.3rem;
		}
		.td-door-plate .lc-letter {
			font-size: 1.75rem;
		}
		.td-knob {
			right: 0.35rem;
			width: 0.6rem;
			height: 0.6rem;
		}

		/* B mobile */
		.lg-stage {
			height: 27.5rem;
		}
		.lg-sun {
			right: 0.9rem;
			top: 0.8rem;
			width: 3.2rem;
			height: 3.2rem;
		}
		.lg-cloud {
			transform: scale(0.62);
			transform-origin: top left;
		}
		.lg-cloud.c2 {
			transform: scale(0.5);
		}
		.lg-cloud.c3 {
			transform: scale(0.42);
		}
		.lg-sign {
			left: 27%;
			top: 34%;
			width: 6.4rem;
			height: 6.4rem;
		}
		.lg-sign-petals i {
			left: -1.08rem;
			top: -1.22rem;
			width: 2.16rem;
			height: 2.4rem;
			transform: rotate(var(--a)) translateY(-1.72rem);
		}
		.lc-show.lg-sign-letter {
			width: 4.3rem;
			height: 4.3rem;
		}
		.lc-show.lg-sign-letter .lc-letter {
			font-size: 2.6rem;
		}
		.lg-stem {
			height: 8.4rem;
		}
		.lg-bunny {
			right: 2%;
			top: 23%;
		}
		.lg-bunny-face {
			width: 4.9rem;
			height: 4.9rem;
		}
		.lg-can {
			width: 3.4rem;
			height: 2.8rem;
			margin-left: -0.7rem;
		}
		.lg-butterfly.bf1 {
			left: 44%;
			top: 30%;
		}
		.lg-butterfly.bf2 {
			left: 56%;
			top: 48%;
		}
		.lg-flowers {
			left: 0.35rem;
			right: 0.35rem;
			bottom: 0.8rem;
			gap: 0.15rem;
		}
		.lg-flower {
			height: 7.6rem;
		}
		.lg-flower .lg-petals {
			top: 2.55rem;
		}
		.lg-flower .lg-petals i {
			left: -0.76rem;
			top: -0.92rem;
			width: 1.52rem;
			height: 1.84rem;
			transform: rotate(var(--a)) translateY(-1.38rem);
		}
		.lg-flower.bloom .lg-petals i {
			transform: rotate(var(--a)) translateY(-1.7rem) scale(1.1);
		}
		.lg-flower-letter {
			top: 2.55rem;
			width: 2.7rem;
			height: 2.7rem;
			margin: -1.35rem 0 0 -1.35rem;
			font-size: 1.6rem;
		}
		.lg-bloom-ring {
			top: 2.55rem;
			width: 4.4rem;
			height: 4.4rem;
			margin: -2.2rem 0 0 -2.2rem;
		}
		.lg-stemlet {
			top: 3.8rem;
			height: 3rem;
		}
		.lg-flower .lc-burst {
			top: 2.55rem;
		}

		/* C mobile */
		.ct-stage {
			height: 27rem;
		}
		.ct-window {
			left: 0.5rem;
			top: 0.6rem;
			width: 3.5rem;
			height: 3.2rem;
		}
		.ct-plant {
			right: 0.5rem;
			top: 0.45rem;
			width: 3.1rem;
			height: 4rem;
		}
		.ct-plant i {
			width: 1rem;
			height: 2rem;
			bottom: 1.6rem;
		}
		.ct-plant i:nth-child(3) {
			height: 2.4rem;
		}
		.ct-plant b {
			width: 2.1rem;
			height: 1.7rem;
		}
		.ct-books {
			left: 0.3rem;
			bottom: 6.6rem;
		}
		.ct-books i {
			height: 0.5rem;
		}
		.ct-books i:nth-child(1) {
			width: 2.2rem;
		}
		.ct-books i:nth-child(2) {
			width: 2.6rem;
		}
		.ct-books i:nth-child(3) {
			width: 2rem;
		}
		.ct-bunny {
			right: 9%;
			top: 0.15rem;
			width: 3.4rem;
			height: 3.4rem;
		}
		.ct-pointer {
			left: -2.7rem;
			top: 2.05rem;
			width: 3rem;
		}
		.ct-easel {
			top: 2.2rem;
			width: 88%;
		}
		.ct-board-inner {
			height: 9.2rem;
			gap: 0.4rem;
		}
		.lc-show.ct-shown {
			width: 4.2rem;
			height: 5rem;
		}
		.lc-show.ct-shown .lc-letter {
			font-size: 3rem;
		}
		.ct-slot {
			width: 4.2rem;
			height: 5rem;
		}
		.ct-snap {
			font-size: 3rem;
		}
		.ct-link {
			width: 2.3rem;
		}
		.ct-board-lip {
			height: 1.05rem;
		}
		.ct-legs {
			height: 4.4rem;
		}
		.ct-tray {
			left: 0.45rem;
			right: 0.45rem;
			bottom: 0.65rem;
			padding: 0.42rem 0.4rem;
		}
		.ct-tiles {
			gap: 0.3rem;
		}
		.ct-tile {
			height: 4.6rem;
		}
		.ct-tile-letter {
			font-size: 2.1rem;
		}
		.ct-dust.d1 {
			bottom: 6.2rem;
		}
		.ct-dust.d2 {
			bottom: 7rem;
		}
		.ct-dust.d3 {
			bottom: 5.9rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.lc-pip,
		.td-door-leaf,
		.td-doorway-glow,
		.td-doorway::after,
		.lg-flower .lg-petals i,
		.lg-flower-letter,
		.lg-bloom-ring,
		.ct-tile,
		.ct-slot,
		.ct-link,
		.ct-link b,
		.lc-link,
		.proto-switcher-arrow {
			transition: none;
		}
		.lc-spark,
		.lc-link-path,
		.lc-link-flyer,
		.lc-link-heart,
		.lg-sun,
		.lg-cloud,
		.lg-cloud.c1,
		.lg-cloud.c2,
		.lg-cloud.c3,
		.lg-butterfly,
		.lg-butterfly i,
		.lg-sign,
		.lg-bunny.hop,
		.lg-drops i,
		.ct-dust.d1,
		.ct-dust.d2,
		.ct-dust.d3,
		.ct-bunny.hop,
		.ct-snap,
		.td-door.wrong .td-door-leaf,
		.td-door.wrong .td-door-plate,
		.lg-flower.wrong,
		.ct-tile.wrong,
		.lg-bunny :global(.idle-bob),
		.ct-bunny :global(.idle-bob),
		.lc-win-cue :global(.idle-bob),
		.cue-art :global(.idle-bob) {
			animation: none;
		}
		.lc-burst {
			display: none;
		}
		.lc-link-flyer,
		.lg-drops {
			display: none;
		}
	}
</style>
