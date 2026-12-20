<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Tens and ones (place value) redesign, round 1 (3 mechanics).
	 * Three genuinely different mechanics teaching "See tens rods and ones cubes. Tap the number —
	 * or count the tens or ones." over the same four demo boards (levels 1, 4, 7 and 10):
	 *   A Carpenter's workbench    — count the rods/cubes, tap the matching wooden number token.
	 *   B Parcel packing station   — drag (or tap) the matching shipping tag onto the parcel.
	 *   C Number-bot workshop      — type the answer on the robot keypad and press Check.
	 * Ten-rods and ones-cubes are pure CSS wooden blocks; only the 10 shared fruit.* stickers are reused.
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
		boardEquation,
		boardHelper,
		boardIdleHelper,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		type PlaceDemoBoard,
		type PrototypeMechanicKey
	} from '#lib/place-value-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const DRAG_THRESHOLD = 8;
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	const KEYPAD_DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0] as const;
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
	const backHref = $derived(localizeHref('/play/place-value', { locale }));

	function promptFor(ask: PlaceDemoBoard['ask']): string {
		if (ask === 'number') return m.place_prompt_number();
		if (ask === 'tens') return m.place_prompt_tens();
		return m.place_prompt_ones();
	}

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
	const cbTimers = makeTimers();
	const pkTimers = makeTimers();
	const nbTimers = makeTimers();

	// ── A — Carpenter's workbench ─────────────────────────────────────────────
	let cbBoard = $state(0);
	let cbPips = $state<boolean[]>([false, false, false]);
	let cbDone = $state(false);
	let cbFeedback = $state<'correct' | 'wrong' | null>(null);
	let cbWrong = $state<number | null>(null);
	let cbRight = $state<number | null>(null);
	let cbChoice = $state<number | null>(null);
	let cbMisses = $state(0);

	const cbCurrent = $derived(DEMO_BOARDS[cbBoard] ?? DEMO_BOARDS[0]);
	const cbCorrect = $derived(cbFeedback === 'correct');
	const cbLocked = $derived(cbDone || cbFeedback !== null);
	const cbHelper = $derived(cbCorrect ? boardHelper(cbCurrent) : boardIdleHelper(cbCurrent));
	const cbPrompt = $derived(promptFor(cbCurrent.ask));

	function cbStart(): void {
		cbTimers.clear();
		cbBoard = 0;
		cbPips = [false, false, false];
		cbDone = false;
		cbFeedback = null;
		cbWrong = null;
		cbRight = null;
		cbChoice = null;
		cbMisses = 0;
	}
	function cbAnswer(value: number): void {
		if (cbDone || cbFeedback !== null) return;
		cbChoice = value;
		if (value === cbCurrent.answer) {
			cbWrong = null;
			cbRight = value;
			cbFeedback = 'correct';
			cbTimers.later(ADVANCE_MS, () => {
				cbPips = cbPips.map((done, index) => (index === cbBoard ? true : done));
				cbFeedback = null;
				cbRight = null;
				cbChoice = null;
				if (cbBoard + 1 >= DEMO_BOARDS.length) cbDone = true;
				else cbBoard += 1;
			});
		} else {
			cbRight = null;
			cbWrong = value;
			cbFeedback = 'wrong';
			cbMisses += 1;
			cbTimers.later(WRONG_MS, () => {
				cbFeedback = null;
				cbWrong = null;
				cbChoice = null;
			});
		}
	}

	// ── B — Parcel packing station ────────────────────────────────────────────
	let pkBoard = $state(0);
	let pkPips = $state<boolean[]>([false, false, false]);
	let pkDone = $state(false);
	let pkFeedback = $state<'correct' | 'wrong' | null>(null);
	let pkWrong = $state<number | null>(null);
	let pkRight = $state<number | null>(null);
	let pkChoice = $state<number | null>(null);
	let pkMisses = $state(0);
	let pkDragActive = $state(false);
	let pkHover = $state<number | null>(null);
	let pkGhost = $state<{ x: number; y: number } | null>(null);
	let pkDragValue = $state<number | null>(null);
	let pkDragIndex = $state<number | null>(null);
	let pkPointerId = -1;
	let pkStartX = 0;
	let pkStartY = 0;
	let pkMoved = false;
	let pkSuppressClick = false;
	let pkSuppressTimer: ReturnType<typeof setTimeout> | null = null;

	const pkCurrent = $derived(DEMO_BOARDS[pkBoard] ?? DEMO_BOARDS[0]);
	const pkCorrect = $derived(pkFeedback === 'correct');
	const pkLocked = $derived(pkDone || pkFeedback !== null);
	const pkHelper = $derived(pkCorrect ? boardHelper(pkCurrent) : boardIdleHelper(pkCurrent));
	const pkPrompt = $derived(promptFor(pkCurrent.ask));

	function resetPkDrag(): void {
		pkPointerId = -1;
		pkMoved = false;
		pkDragActive = false;
		pkHover = null;
		pkGhost = null;
		pkDragValue = null;
		pkDragIndex = null;
	}
	function pkStart(): void {
		pkTimers.clear();
		if (pkSuppressTimer !== null) {
			clearTimeout(pkSuppressTimer);
			pkSuppressTimer = null;
		}
		pkBoard = 0;
		pkPips = [false, false, false];
		pkDone = false;
		pkFeedback = null;
		pkWrong = null;
		pkRight = null;
		pkChoice = null;
		pkMisses = 0;
		pkSuppressClick = false;
		resetPkDrag();
	}
	function pkAnswer(value: number): void {
		if (pkDone || pkFeedback !== null) return;
		pkChoice = value;
		if (value === pkCurrent.answer) {
			pkWrong = null;
			pkRight = value;
			pkFeedback = 'correct';
			pkTimers.later(ADVANCE_MS, () => {
				pkPips = pkPips.map((done, index) => (index === pkBoard ? true : done));
				pkFeedback = null;
				pkRight = null;
				pkChoice = null;
				if (pkBoard + 1 >= DEMO_BOARDS.length) pkDone = true;
				else pkBoard += 1;
			});
		} else {
			pkRight = null;
			pkWrong = value;
			pkFeedback = 'wrong';
			pkMisses += 1;
			pkTimers.later(WRONG_MS, () => {
				pkFeedback = null;
				pkWrong = null;
				pkChoice = null;
			});
		}
	}
	function pkDown(event: PointerEvent, value: number, index: number): void {
		if (pkDone || pkFeedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		pkPointerId = event.pointerId;
		pkStartX = event.clientX;
		pkStartY = event.clientY;
		pkMoved = false;
		pkDragActive = false;
		pkHover = null;
		pkGhost = null;
		pkDragValue = value;
		pkDragIndex = index;
	}
	function pkMove(event: PointerEvent): void {
		if (pkPointerId === -1 || event.pointerId !== pkPointerId) return;
		if (pkDone || pkFeedback !== null) {
			resetPkDrag();
			return;
		}
		if (!pkMoved) {
			if (Math.hypot(event.clientX - pkStartX, event.clientY - pkStartY) < DRAG_THRESHOLD) {
				return;
			}
			pkMoved = true;
			pkDragActive = true;
		}
		pkGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		const over = !!under?.closest?.('.pk-parcel');
		pkHover = over ? pkDragValue : null;
	}
	function pkUp(event: PointerEvent): void {
		if (pkPointerId === -1 || event.pointerId !== pkPointerId) return;
		const wasMoved = pkMoved;
		const over = pkHover;
		resetPkDrag();
		if (wasMoved) {
			pkSuppressClick = true;
			if (pkSuppressTimer !== null) clearTimeout(pkSuppressTimer);
			pkSuppressTimer = setTimeout(() => {
				pkSuppressClick = false;
				pkSuppressTimer = null;
			}, 0);
			if (over !== null && !pkDone && pkFeedback === null) pkAnswer(over);
		}
	}
	function pkCancel(event: PointerEvent): void {
		if (pkPointerId === -1 || event.pointerId !== pkPointerId) return;
		resetPkDrag();
	}
	function pkClick(value: number): void {
		if (pkSuppressClick) return;
		pkAnswer(value);
	}

	// ── C — Number-bot workshop ───────────────────────────────────────────────
	let nbBoard = $state(0);
	let nbPips = $state<boolean[]>([false, false, false]);
	let nbDone = $state(false);
	let nbFeedback = $state<'correct' | 'wrong' | null>(null);
	let nbTyped = $state('');
	let nbChoiceTyped = $state<string | null>(null);
	let nbMisses = $state(0);

	const nbCurrent = $derived(DEMO_BOARDS[nbBoard] ?? DEMO_BOARDS[0]);
	const nbCorrect = $derived(nbFeedback === 'correct');
	const nbLocked = $derived(nbDone || nbFeedback !== null);
	const nbHelper = $derived(nbCorrect ? boardHelper(nbCurrent) : boardIdleHelper(nbCurrent));
	const nbPrompt = $derived(promptFor(nbCurrent.ask));

	function nbStart(): void {
		nbTimers.clear();
		nbBoard = 0;
		nbPips = [false, false, false];
		nbDone = false;
		nbFeedback = null;
		nbTyped = '';
		nbChoiceTyped = null;
		nbMisses = 0;
	}
	function nbType(digit: number): void {
		if (nbDone || nbFeedback !== null) return;
		if (nbTyped.length >= 2) return;
		nbTyped = `${nbTyped}${digit}`;
	}
	function nbClear(): void {
		if (nbDone || nbFeedback !== null) return;
		nbTyped = '';
	}
	function nbCheck(): void {
		if (nbDone || nbFeedback !== null) return;
		if (nbTyped === '') return;
		const typed = nbTyped;
		nbChoiceTyped = typed;
		if (Number(typed) === nbCurrent.answer) {
			nbFeedback = 'correct';
			nbTimers.later(ADVANCE_MS, () => {
				nbPips = nbPips.map((done, index) => (index === nbBoard ? true : done));
				nbFeedback = null;
				nbTyped = '';
				nbChoiceTyped = null;
				if (nbBoard + 1 >= DEMO_BOARDS.length) nbDone = true;
				else nbBoard += 1;
			});
		} else {
			nbFeedback = 'wrong';
			nbMisses += 1;
			nbTimers.later(WRONG_MS, () => {
				nbFeedback = null;
				nbChoiceTyped = null;
			});
		}
	}

	// ── Switcher ──────────────────────────────────────────────────────────────
	function startVariant(key: PrototypeMechanicKey): void {
		if (key === 'A') cbStart();
		else if (key === 'B') pkStart();
		else nbStart();
	}
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			cbTimers.clear();
			pkTimers.clear();
			nbTimers.clear();
			resetPkDrag();
			if (pkSuppressTimer !== null) {
				clearTimeout(pkSuppressTimer);
				pkSuppressTimer = null;
			}
			pkSuppressClick = false;
			iteration = key;
			startVariant(key);
		}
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
		if (event.altKey || event.ctrlKey || event.metaKey) return;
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
		cbTimers.clear();
		pkTimers.clear();
		nbTimers.clear();
		resetPkDrag();
		if (pkSuppressTimer !== null) {
			clearTimeout(pkSuppressTimer);
			pkSuppressTimer = null;
		}
		pkSuppressClick = false;
		startVariant(iteration);
	}
	function onWindowPointerMove(event: PointerEvent): void {
		if (iteration === 'B') pkMove(event);
	}
	function onWindowPointerUp(event: PointerEvent): void {
		if (iteration === 'B') pkUp(event);
	}
	function onWindowPointerCancel(event: PointerEvent): void {
		if (iteration === 'B') pkCancel(event);
	}
	onDestroy(() => {
		alive = false;
		cbTimers.clear();
		pkTimers.clear();
		nbTimers.clear();
		if (pkSuppressTimer !== null) clearTimeout(pkSuppressTimer);
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			return {
				mechanic: active.label,
				board: cbDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${cbBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: cbDone ? '—' : boardEquation(cbCurrent),
				progress: cbDone ? '—' : cbFeedback === 'correct' ? '1 / 1' : '0 / 1',
				choice: cbDone
					? '—'
					: cbFeedback === 'correct' && cbRight !== null
						? `Built ${cbRight} ✓`
						: cbFeedback === 'wrong' && cbWrong !== null
							? `Built ${cbWrong} · not right`
							: '—',
				result: cbDone ? 'done' : (cbFeedback ?? 'idle'),
				misses: cbMisses
			};
		}
		if (iteration === 'B') {
			return {
				mechanic: active.label,
				board: pkDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${pkBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: pkDone ? '—' : boardEquation(pkCurrent),
				progress: pkDone ? '—' : pkFeedback === 'correct' ? '1 / 1' : '0 / 1',
				choice: pkDone
					? '—'
					: pkFeedback === 'correct' && pkRight !== null
						? `Packed ${pkRight} ✓`
						: pkFeedback === 'wrong' && pkWrong !== null
							? `Packed ${pkWrong} · not right`
							: '—',
				result: pkDone ? 'done' : (pkFeedback ?? 'idle'),
				misses: pkMisses
			};
		}
		return {
			mechanic: active.label,
			board: nbDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${nbBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: nbDone ? '—' : boardEquation(nbCurrent),
			progress: nbDone ? '—' : nbFeedback === 'correct' ? '1 / 1' : '0 / 1',
			choice: nbDone
				? '—'
				: nbFeedback === 'correct' && nbChoiceTyped !== null
					? `Typed ${nbChoiceTyped} ✓`
					: nbFeedback === 'wrong' && nbChoiceTyped !== null
						? `Typed ${nbChoiceTyped} · not right`
						: '—',
			result: nbDone ? 'done' : (nbFeedback ?? 'idle'),
			misses: nbMisses
		};
	});

	const promptKeys: { ask: PlaceDemoBoard['ask']; prompt: string; hint: string }[] = [
		{ ask: 'number', prompt: m.place_prompt_number(), hint: m.place_hint_number() },
		{ ask: 'tens', prompt: m.place_prompt_tens(), hint: m.place_hint_tens() },
		{ ask: 'ones', prompt: m.place_prompt_ones(), hint: m.place_hint_ones() }
	];
</script>

<svelte:head>
	<title>Lumi — Tens and ones redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Tens and ones — mechanics</h1>
		<p>
			Learning goal: <strong>{m.place_desc()}</strong> Existing game: kind <code>choice</code> /
			native
			<code>placeValue</code>, prompts <code>place_prompt_number</code> (
			<strong class="proto-prompt" data-ask="number">{m.place_prompt_number()}</strong>),
			<code>place_prompt_tens</code> (
			<strong class="proto-prompt" data-ask="tens">{m.place_prompt_tens()}</strong>),
			<code>place_prompt_ones</code> (
			<strong class="proto-prompt" data-ask="ones">{m.place_prompt_ones()}</strong>) and hints
			<code>place_hint_number</code> (
			<strong class="proto-hint" data-ask="number">{m.place_hint_number()}</strong>),
			<code>place_hint_tens</code> (
			<strong class="proto-hint" data-ask="tens">{m.place_hint_tens()}</strong>),
			<code>place_hint_ones</code> (
			<strong class="proto-hint" data-ask="ones">{m.place_hint_ones()}</strong>). Same four demo
			boards mirror the level ladder — Board 1 Level 1 · ask number · tens 1, ones 3 (13) → answer
			13 · options 23, 13; Board 2 Level 4 · ask tens · tens 3, ones 4 (34) → answer 3 · options 4,
			3, 2; Board 3 Level 7 · ask ones · tens 4, ones 7 (47) → answer 7 · options 8, 6, 7; Board 4
			Level 10 · ask number · tens 6, ones 5 (65) → answer 65 · options 55, 65, 64, 75 — built from
			pure CSS honey ten-rods (10 visible segments each, twine-bound in B, bolt-segmented in C) and
			teal ones cubes (gear/hex bevel in C), no new art keys or messages.
			<strong>A Carpenter's workbench</strong>
			— a sunny timber workshop (window with sky/sun/clouds, pegboard with hammer/saw/ruler, shelf with
			wood offcuts and paint pots, honey cutting mat on a wooden bench): count the rods and cubes, then
			tap the matching chunky wooden number token. <strong>B Parcel packing station</strong> — a
			cozy packing shed (shelves with twine spools, boxes, brown paper, scissors, packing table):
			count the twine-bound ten-sticks and the ones cubes in a little wooden crate, then drag (or
			tap) the cream shipping tag onto the parcel's dashed label slot; a honey ✓ stamp thumps down
			on the right tag.
			<strong>C Number-bot workshop</strong> — a toy robot factory (CSS boxy number-bot with screen
			face, antenna light, arms and chest display, conveyor/mat): read the bolt-segmented rods and
			gear cubes, type the answer on the chunky 0–9 keypad (max 2 digits) and press Check. Wrong
			attempts always show coral + <code>tryAgain</code> “Try again!” with a 900 ms lock (no fail
			state, misses counted); right answers give 6 sparks, <code>correctTap</code> “Yes!”, a 1040 ms hold
			before the honey pip fills (three honey pips fill after boards 1–3; board 4 shows the win card with
			Confetti + apple and watermelon and Play again). Play all three, then pick one.
		</p>
		<p class="proto-keys">
			{#each promptKeys as item (item.ask)}
				<span class="proto-key">
					ask {item.ask}: <span>{item.prompt}</span> · <span>{item.hint}</span>
				</span>
			{/each}
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Tens and ones redesign mechanics">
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
				{#if cbDone}
					<div class="proto-done">
						<Confetti />
						<div class="cb-win-art" aria-hidden="true">
							<span class="cb-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="cb-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="cb-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={cbStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">
						Board {cbBoard + 1} of {TOTAL_DEMO_BOARDS} · {cbCurrent.label}
					</p>
					<h2 class="proto-title">{m.place_name()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p class="cb-prompt pv-prompt" data-ask={cbCurrent.ask}>{cbPrompt}</p>
					<p class="cb-helper" class:good={cbCorrect}>{cbHelper}</p>
					<div class="cb-pips" aria-hidden="true">
						{#each cbPips as done, index (index)}
							<span class="cb-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="cb-stage" data-feedback={cbFeedback ?? ''} data-board={cbBoard + 1}>
						<div class="cb-decor" aria-hidden="true">
							<span class="cb-window">
								<span class="cb-sun"></span>
								<span class="cb-cloud c1"></span>
								<span class="cb-cloud c2"></span>
							</span>
							<span class="cb-pegboard">
								<span class="cb-tool hammer"></span>
								<span class="cb-tool saw"></span>
								<span class="cb-tool ruler"></span>
							</span>
							<span class="cb-shelf"></span>
							<span class="cb-offcut o1"></span>
							<span class="cb-offcut o2"></span>
							<span class="cb-pot p1"></span>
							<span class="cb-pot p2"></span>
						</div>
						<div class="cb-bench">
							<div class="cb-mat">
								<div class="cb-blocks" class:good={cbCorrect}>
									<div class="cb-rods" data-count={cbCurrent.tens}>
										{#each Array.from({ length: cbCurrent.tens }, (_, r) => r) as r (r)}
											<span class="cb-rod" aria-hidden="true">
												{#each Array.from({ length: 10 }, (_, b) => b) as b (b)}
													<i class="cb-bead"></i>
												{/each}
											</span>
										{/each}
									</div>
									<div class="cb-cubes" data-count={cbCurrent.ones}>
										{#each Array.from({ length: cbCurrent.ones }, (_, c) => c) as c (c)}
											<span class="cb-cube" aria-hidden="true"></span>
										{/each}
									</div>
								</div>
							</div>
							<div class="cb-tokens" role="group" aria-label="Wooden number tokens">
								{#each cbCurrent.options as value, index (index)}
									<button
										class="cb-token"
										class:good={cbRight === value}
										class:wrong={cbWrong === value}
										type="button"
										data-value={value}
										disabled={cbLocked}
										aria-label={`Number token ${value}`}
										onclick={() => cbAnswer(value)}
									>
										{value}
									</button>
								{/each}
							</div>
						</div>
						{#if cbCorrect}
							<span class="cb-burst" aria-hidden="true">
								{#each SPARKS as spark, index (index)}
									<i
										class="cb-spark"
										style={`--sx:${spark.x};--sy:${spark.y};--sr:${spark.r};--sd:${spark.d}ms`}
									></i>
								{/each}
							</span>
						{/if}
					</div>
					<p
						class="feedback cb-feedback"
						class:good={cbFeedback === 'correct'}
						class:retry={cbFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if cbFeedback === 'correct'}{m.correctTap()}{:else if cbFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if pkDone}
					<div class="proto-done">
						<Confetti />
						<div class="pk-win-art" aria-hidden="true">
							<span class="pk-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="pk-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<div class="pk-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={pkStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">
						Board {pkBoard + 1} of {TOTAL_DEMO_BOARDS} · {pkCurrent.label}
					</p>
					<h2 class="proto-title">{m.place_name()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p class="pk-prompt pv-prompt" data-ask={pkCurrent.ask}>{pkPrompt}</p>
					<p class="pk-helper" class:good={pkCorrect}>{pkHelper}</p>
					<div class="pk-pips" aria-hidden="true">
						{#each pkPips as done, index (index)}
							<span class="pk-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="pk-stage" data-feedback={pkFeedback ?? ''} data-board={pkBoard + 1}>
						<div class="pk-shed" aria-hidden="true">
							<span class="pk-spool s1"></span>
							<span class="pk-spool s2"></span>
							<span class="pk-box b1"></span>
							<span class="pk-box b2"></span>
							<span class="pk-paper"></span>
							<span class="pk-scissors"></span>
							<span class="pk-shelf"></span>
						</div>
						<div class="pk-desk">
							<div class="pk-blocks" class:good={pkCorrect}>
								<div class="pk-rods" data-count={pkCurrent.tens}>
									{#each Array.from({ length: pkCurrent.tens }, (_, r) => r) as r (r)}
										<span class="pk-rod" aria-hidden="true">
											{#each Array.from({ length: 10 }, (_, b) => b) as b (b)}
												<i class="pk-seg"></i>
											{/each}
											<i class="pk-twine"></i>
										</span>
									{/each}
								</div>
								<div class="pk-crate" data-count={pkCurrent.ones}>
									<div class="pk-cubes">
										{#each Array.from({ length: pkCurrent.ones }, (_, c) => c) as c (c)}
											<span class="pk-cube" aria-hidden="true"></span>
										{/each}
									</div>
								</div>
							</div>
							<div class="pk-parcel" class:good={pkCorrect} class:wrong={pkWrong !== null}>
								<span class="pk-tape" aria-hidden="true"></span>
								<span class="pk-address" aria-hidden="true"></span>
								<div
									class="pk-slot"
									class:hot={pkHover !== null}
									class:good={pkCorrect}
									class:wrong={pkWrong !== null}
									data-hover={pkHover !== null ? 'true' : 'false'}
								>
									{#if pkCorrect && pkRight !== null}
										<span class="pk-snap">{pkRight}</span>
										<span class="pk-stamp" aria-hidden="true">✓</span>
									{/if}
								</div>
							</div>
						</div>
						<div class="pk-tray" role="group" aria-label="Shipping tags">
							{#each pkCurrent.options as value, index (index)}
								<button
									class="pk-tag"
									class:good={pkRight === value}
									class:wrong={pkWrong === value}
									class:dragging={pkDragActive && pkDragIndex === index}
									type="button"
									data-value={value}
									disabled={pkLocked}
									aria-label={`Shipping tag ${value}`}
									onpointerdown={(event) => pkDown(event, value, index)}
									onclick={() => pkClick(value)}
								>
									{value}
								</button>
							{/each}
						</div>
						{#if pkCorrect}
							<span class="pk-burst" aria-hidden="true">
								{#each SPARKS as spark, index (index)}
									<i
										class="pk-spark"
										style={`--sx:${spark.x};--sy:${spark.y};--sr:${spark.r};--sd:${spark.d}ms`}
									></i>
								{/each}
							</span>
						{/if}
					</div>
					<p
						class="feedback pk-feedback"
						class:good={pkFeedback === 'correct'}
						class:retry={pkFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if pkFeedback === 'correct'}{m.correctTap()}{:else if pkFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if nbDone}
					<div class="proto-done">
						<Confetti />
						<div class="nb-win-art" aria-hidden="true">
							<span class="nb-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="nb-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="nb-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={nbStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">
						Board {nbBoard + 1} of {TOTAL_DEMO_BOARDS} · {nbCurrent.label}
					</p>
					<h2 class="proto-title">{m.place_name()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p class="nb-prompt pv-prompt" data-ask={nbCurrent.ask}>{nbPrompt}</p>
					<p class="nb-helper" class:good={nbCorrect}>{nbHelper}</p>
					<div class="nb-pips" aria-hidden="true">
						{#each nbPips as done, index (index)}
							<span class="nb-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="nb-stage" data-feedback={nbFeedback ?? ''} data-board={nbBoard + 1}>
						<div class="nb-factory" aria-hidden="true">
							<span class="nb-pipe p1"></span>
							<span class="nb-pipe p2"></span>
							<span class="nb-deco-gear g1"></span>
							<span class="nb-deco-gear g2"></span>
							<span class="nb-lamp l1"></span>
							<span class="nb-lamp l2"></span>
						</div>
						<div class="nb-belt-area">
							<div class="nb-robot" class:good={nbCorrect} class:wrong={nbFeedback === 'wrong'}>
								<span class="nb-antenna" aria-hidden="true">
									<span class="nb-light"></span>
								</span>
								<div class="nb-head" aria-hidden="true">
									<span class="nb-ear left"></span>
									<span class="nb-ear right"></span>
									<div class="nb-face">
										<span class="nb-eye left"></span>
										<span class="nb-eye right"></span>
										<span class="nb-smile"></span>
									</div>
								</div>
								<div class="nb-body" aria-hidden="true">
									<div
										class="nb-display"
										class:good={nbFeedback === 'correct'}
										class:wrong={nbFeedback === 'wrong'}
										data-typed={nbTyped}
									>
										{nbTyped === '' ? '?' : nbTyped}
									</div>
									<span class="nb-vent"></span>
								</div>
								<span class="nb-arm left" aria-hidden="true"></span>
								<span class="nb-arm right" aria-hidden="true"></span>
								<span class="nb-leg left" aria-hidden="true"></span>
								<span class="nb-leg right" aria-hidden="true"></span>
							</div>
							<div class="nb-belt">
								<span class="nb-conveyor" aria-hidden="true"></span>
								<div class="nb-blocks" class:good={nbCorrect}>
									<div class="nb-rods" data-count={nbCurrent.tens}>
										{#each Array.from({ length: nbCurrent.tens }, (_, r) => r) as r (r)}
											<span class="nb-rod" aria-hidden="true">
												{#each Array.from({ length: 10 }, (_, b) => b) as b (b)}
													<i class="nb-bolt"></i>
												{/each}
											</span>
										{/each}
									</div>
									<div class="nb-cubes" data-count={nbCurrent.ones}>
										{#each Array.from({ length: nbCurrent.ones }, (_, c) => c) as c (c)}
											<span class="nb-cube" aria-hidden="true"></span>
										{/each}
									</div>
								</div>
							</div>
						</div>
						<div class="nb-controls">
							<div class="nb-keypad" role="group" aria-label="Number keypad">
								{#each KEYPAD_DIGITS as digit (digit)}
									<button
										class="nb-key"
										type="button"
										data-key={digit}
										disabled={nbLocked}
										aria-label={`Digit ${digit}`}
										onclick={() => nbType(digit)}
									>
										{digit}
									</button>
								{/each}
							</div>
							<div class="nb-actions">
								<button
									class="nb-clear"
									type="button"
									aria-label="Clear"
									disabled={nbLocked}
									onclick={nbClear}
								>
									⌫
								</button>
								<button
									class="nb-check"
									type="button"
									disabled={nbLocked || nbTyped === ''}
									onclick={nbCheck}
								>
									Check
								</button>
							</div>
						</div>
						{#if nbCorrect}
							<span class="nb-burst" aria-hidden="true">
								{#each SPARKS as spark, index (index)}
									<i
										class="nb-spark"
										style={`--sx:${spark.x};--sy:${spark.y};--sr:${spark.r};--sd:${spark.d}ms`}
									></i>
								{/each}
							</span>
						{/if}
					</div>
					<p
						class="feedback nb-feedback"
						class:good={nbFeedback === 'correct'}
						class:retry={nbFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if nbFeedback === 'correct'}{m.correctTap()}{:else if nbFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{/if}
		</div>

		<aside class="proto-state" aria-live="polite">
			<h3>Prototype state</h3>
			<dl>
				<div>
					<dt>Mechanic</dt>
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
					<dt data-state="progress-label">{active.progressLabel}</dt>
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

	<section class="proto-tray" aria-label="Fruits in Tens and ones">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused through <code>FruitArt</code> (no new
				art keys in this mechanics round); ten-rods and ones-cubes are pure CSS wooden blocks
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

{#if iteration === 'B' && pkGhost && pkDragActive && pkDragValue !== null}
	<span class="pk-ghost" style={`left:${pkGhost.x}px; top:${pkGhost.y}px;`} aria-hidden="true">
		{pkDragValue}
	</span>
{/if}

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

<svelte:window
	onkeydown={onSwitcherKey}
	onpointermove={onWindowPointerMove}
	onpointerup={onWindowPointerUp}
	onpointercancel={onWindowPointerCancel}
/>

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

	.proto-banner p.proto-keys {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 0.45rem;
		margin-top: 0.6rem;
		font-size: 0.74rem;
	}

	.proto-key {
		padding: 0.12rem 0.55rem;
		border-radius: 999px;
		background: #fff3dd;
		border: 1px solid #ecd9bd;
		color: #8c6239;
	}

	.proto-key span {
		color: #b07a3a;
	}

	.proto-banner code {
		font-size: 0.85em;
		background: #f7ead4;
		padding: 0.05rem 0.3rem;
		border-radius: 0.3rem;
		overflow-wrap: anywhere;
	}

	.proto-banner .proto-prompt {
		color: #7a4a1c;
		font-weight: 800;
	}

	.proto-banner .proto-hint {
		color: #3b6c88;
		font-weight: 700;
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
		margin: 0.25rem 0 0.2rem;
		text-align: center;
		font-size: 1.8rem;
	}

	.proto-sub {
		margin: 0 auto 0.45rem;
		max-width: 34rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.88rem;
		line-height: 1.4;
	}

	.pv-prompt {
		width: fit-content;
		max-width: 100%;
		margin: 0.15rem auto 0.35rem;
		padding: 0.14rem 0.85rem;
		border-radius: 999px;
		background: #fff4dc;
		border: 2px solid #f0d5a4;
		color: #8f5a1e;
		font-size: 1rem;
		font-weight: 800;
		text-align: center;
		line-height: 1.3;
	}

	.feedback {
		min-height: 1.9rem;
		margin: 0.45rem 0 0.1rem;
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
		padding: 1rem 0.5rem 1rem;
	}

	.cb-win-art,
	.pk-win-art,
	.nb-win-art {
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

	.cb-win-cue,
	.pk-win-cue,
	.nb-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.cb-win-cue :global(svg),
	.pk-win-cue :global(svg),
	.nb-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cb-win-stars,
	.pk-win-stars,
	.nb-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.cb-win-stars span:nth-child(2),
	.pk-win-stars span:nth-child(2),
	.nb-win-stars span:nth-child(2) {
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

	/* ── Shared helper pills, pips, sparks ─────────────────────────────────── */
	.cb-helper,
	.pk-helper,
	.nb-helper {
		display: flex;
		align-items: center;
		justify-content: center;
		width: fit-content;
		max-width: 100%;
		margin: 0.05rem auto 0.42rem;
		padding: 0.28rem 0.8rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 2px solid #f0dcb8;
		color: #7a5f56;
		font-size: 0.84rem;
		font-weight: 700;
		text-align: center;
		transition:
			background 200ms ease,
			border-color 200ms ease,
			color 200ms ease;
	}

	.cb-helper.good,
	.pk-helper.good,
	.nb-helper.good {
		background: #eef9ea;
		border-color: #a9d8a0;
		color: #2f7a3a;
	}

	.cb-pips,
	.pk-pips,
	.nb-pips {
		display: flex;
		justify-content: center;
		gap: 0.42rem;
		margin: 0 auto 0.7rem;
	}

	.cb-pip,
	.pk-pip,
	.nb-pip {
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

	.cb-pip.full,
	.pk-pip.full,
	.nb-pip.full {
		background: #ffd66e;
		border-color: #e0ac3e;
		transform: scale(1.08);
	}

	.cb-burst,
	.pk-burst,
	.nb-burst {
		position: absolute;
		left: 50%;
		top: 53%;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 8;
	}

	.cb-spark,
	.pk-spark,
	.nb-spark {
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

	/* ── Base-ten blocks (pure CSS) ────────────────────────────────────────── */
	.cb-rods,
	.pk-rods,
	.nb-rods {
		--rod-w: 1.5rem;
		--rod-h: 6.2rem;
		--rod-gap: 0.28rem;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--rod-gap);
		max-width: calc(5 * var(--rod-w) + 4 * var(--rod-gap));
	}

	.cb-cubes,
	.pk-cubes,
	.nb-cubes {
		--cube-s: 1.42rem;
		--cube-gap: 0.24rem;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: flex-end;
		gap: var(--cube-gap);
		max-width: calc(5 * var(--cube-s) + 4 * var(--cube-gap));
	}

	.cb-rod,
	.pk-rod,
	.nb-rod {
		display: flex;
		flex-direction: column;
		width: var(--rod-w);
		height: var(--rod-h);
		border-radius: 0.5rem;
		border: 2px solid #a86a1e;
		background: linear-gradient(90deg, #ffe0a3 0%, #f3b758 28%, #e49c3c 72%, #c9822c 100%);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.38),
			0 0.22rem 0 #9a6220,
			0 0.35rem 0.5rem rgba(80, 45, 10, 0.2);
		transition: box-shadow 180ms ease;
	}

	.cb-bead,
	.pk-seg,
	.nb-bolt {
		position: relative;
		flex: 1;
		min-height: 0;
		border-bottom: 1.5px solid rgba(140, 82, 18, 0.55);
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.1), rgba(120, 70, 15, 0.08));
	}

	.cb-bead:last-child,
	.pk-seg:last-child,
	.nb-bolt:last-child {
		border-bottom: none;
	}

	.nb-bolt::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.24rem;
		height: 0.24rem;
		border-radius: 50%;
		transform: translate(-50%, -50%);
		background: #8a5f2b;
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.4);
	}

	.pk-rod {
		position: relative;
		overflow: visible;
	}

	.pk-twine {
		position: absolute;
		left: -0.18rem;
		right: -0.18rem;
		top: 50%;
		height: 0.42rem;
		margin-top: -0.21rem;
		border-radius: 0.2rem;
		border: 1.5px solid #8a5f2b;
		background: repeating-linear-gradient(115deg, #b98a4e 0 0.12rem, #e0b97c 0.12rem 0.24rem);
		box-shadow: 0 1px 2px rgba(70, 40, 10, 0.35);
	}

	.cb-cube,
	.pk-cube,
	.nb-cube {
		position: relative;
		flex: none;
		width: var(--cube-s);
		height: var(--cube-s);
		border-radius: 0.32rem;
		border: 2px solid #2a8b76;
		background: linear-gradient(145deg, #9be6d2 0%, #5cc2a9 45%, #3aa991 100%);
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.45),
			inset 0 -3px 0 rgba(0, 0, 0, 0.15),
			0 2px 0 #237562;
		transition: box-shadow 180ms ease;
	}

	.nb-cube::after {
		content: '';
		position: absolute;
		inset: 0.28rem;
		background: rgba(255, 255, 255, 0.3);
		clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
	}

	/* ══════════════════════════════════════════════════════════════════════════
	   A — Carpenter's workbench
	   ══════════════════════════════════════════════════════════════════════════ */
	.cb-stage {
		position: relative;
		overflow: clip;
		border-radius: 1.15rem;
		border: 3px solid #e2c08c;
		background: linear-gradient(180deg, #ffeccb 0%, #fff4df 38%, #f7dfb6 100%);
		min-height: 27rem;
	}

	.cb-decor {
		position: relative;
		height: 8.6rem;
		border-bottom: 2px solid #e2c08c;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(190, 140, 80, 0.09) 0 0.15rem,
				transparent 0.15rem 2.6rem
			),
			linear-gradient(180deg, #ffe8c4, #fbd9a8);
	}

	.cb-window {
		position: absolute;
		left: 1rem;
		top: 0.75rem;
		width: 7rem;
		height: 4.8rem;
		overflow: hidden;
		border-radius: 0.7rem;
		border: 4px solid #b9824b;
		background: linear-gradient(180deg, #a9dcff 0%, #e6f6ff 75%, #cfe9c2 100%);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.5),
			0 0.22rem 0 #9a6a3c;
	}

	.cb-window::before,
	.cb-window::after {
		content: '';
		position: absolute;
		background: #b9824b;
		z-index: 3;
	}

	.cb-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.24rem;
		margin-left: -0.12rem;
	}

	.cb-window::after {
		top: 50%;
		left: 0;
		right: 0;
		height: 0.24rem;
		margin-top: -0.12rem;
	}

	.cb-sun {
		position: absolute;
		right: 0.55rem;
		top: 0.4rem;
		z-index: 1;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff6b8, #ffd257 60%, #f5a623);
		box-shadow: 0 0 0.8rem rgba(255, 200, 70, 0.85);
		animation: pv-sun-pulse 4s ease-in-out infinite;
	}

	.cb-cloud {
		position: absolute;
		z-index: 2;
		height: 0.72rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			0.55rem -0.32rem 0 -0.04rem #ffffff,
			1.05rem 0.02rem 0 -0.1rem #ffffff;
		animation: pv-drift 9s ease-in-out infinite alternate;
	}

	.cb-cloud.c1 {
		left: 0.6rem;
		top: 1.4rem;
		width: 1.8rem;
	}

	.cb-cloud.c2 {
		left: 3.3rem;
		top: 2.7rem;
		width: 1.4rem;
		animation-duration: 11s;
		animation-direction: alternate-reverse;
	}

	@keyframes pv-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			filter: brightness(1);
		}
		50% {
			transform: scale(1.08);
			filter: brightness(1.12);
		}
	}

	@keyframes pv-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	.cb-pegboard {
		position: absolute;
		right: 1rem;
		top: 0.75rem;
		width: 10rem;
		height: 4.6rem;
		border-radius: 0.7rem;
		border: 3px solid #b9824b;
		background-color: #f0cf9d;
		background-image: radial-gradient(
			circle,
			rgba(140, 95, 45, 0.38) 0 0.1rem,
			transparent 0.11rem
		);
		background-size: 0.95rem 0.95rem;
		box-shadow: 0 0.22rem 0 #9a6a3c;
	}

	.cb-tool {
		position: absolute;
		display: block;
	}

	.cb-tool.hammer {
		left: 1.1rem;
		top: 0.7rem;
		width: 4rem;
		height: 2.9rem;
	}

	.cb-tool.hammer::before {
		content: '';
		position: absolute;
		left: 1.75rem;
		top: 0.25rem;
		width: 0.42rem;
		height: 2.5rem;
		border-radius: 0.2rem;
		background: linear-gradient(90deg, #d9a05f, #a86a2e);
		transform: rotate(24deg);
	}

	.cb-tool.hammer::after {
		content: '';
		position: absolute;
		left: 0.9rem;
		top: 0.05rem;
		width: 2rem;
		height: 0.95rem;
		border-radius: 0.3rem;
		border: 2px solid #5c6b78;
		background: linear-gradient(180deg, #b8c4cf, #7c8b99);
		transform: rotate(24deg);
	}

	.cb-tool.saw {
		left: 4.8rem;
		top: 0.55rem;
		width: 4.3rem;
		height: 3rem;
	}

	.cb-tool.saw::before {
		content: '';
		position: absolute;
		left: 0.1rem;
		top: 0.4rem;
		width: 3.4rem;
		height: 1.15rem;
		border-radius: 0.15rem;
		background: linear-gradient(180deg, #dfe7ee, #9aa8b5);
		clip-path: polygon(0 0, 100% 0, 100% 58%, 0 100%);
		transform: rotate(-14deg);
	}

	.cb-tool.saw::after {
		content: '';
		position: absolute;
		left: 2.85rem;
		top: 0.05rem;
		width: 1.35rem;
		height: 1.65rem;
		border-radius: 0.35rem 0.5rem 0.5rem 0.35rem;
		border: 2px solid #9a5626;
		background: #c9783f;
		transform: rotate(-14deg);
	}

	.cb-tool.ruler {
		left: 1.1rem;
		bottom: 0.5rem;
		width: 6.4rem;
		height: 0.8rem;
		border-radius: 0.2rem;
		border: 2px solid #b97622;
		background: linear-gradient(180deg, #ffe4a6, #f0b85c);
		transform: rotate(-4deg);
	}

	.cb-tool.ruler::after {
		content: '';
		position: absolute;
		inset: 0.12rem 0.3rem auto 0.3rem;
		height: 0.32rem;
		background: repeating-linear-gradient(90deg, #8a5f2b 0 0.09rem, transparent 0.09rem 0.55rem);
	}

	.cb-shelf {
		position: absolute;
		left: 0.9rem;
		right: 0.9rem;
		bottom: 0.45rem;
		height: 0.5rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #d49a5c, #b97c3e);
		box-shadow:
			0 0.18rem 0 #966028,
			0 0.35rem 0.4rem rgba(90, 55, 20, 0.18);
	}

	.cb-offcut {
		position: absolute;
		bottom: 0.95rem;
		height: 1.05rem;
		border-radius: 0.22rem;
		border: 2px solid #b97622;
		background: linear-gradient(180deg, #f7d28c, #e7ae54);
	}

	.cb-offcut.o1 {
		left: 1.4rem;
		width: 2.6rem;
		transform: rotate(-3deg);
	}

	.cb-offcut.o2 {
		left: 4.2rem;
		width: 1.3rem;
		height: 1.4rem;
		transform: rotate(5deg);
		background: linear-gradient(180deg, #f2c274, #d99a44);
	}

	.cb-pot {
		position: absolute;
		bottom: 0.95rem;
		width: 1.15rem;
		height: 1.25rem;
		border-radius: 0.2rem 0.2rem 0.35rem 0.35rem;
		border: 2px solid #8a5f2b;
	}

	.cb-pot::before {
		content: '';
		position: absolute;
		left: -0.14rem;
		right: -0.14rem;
		top: -0.36rem;
		height: 0.36rem;
		border-radius: 0.2rem;
		background: #a86a2e;
	}

	.cb-pot.p1 {
		right: 3.2rem;
		background: #e4574f;
	}

	.cb-pot.p2 {
		right: 1.5rem;
		background: #5aa9e6;
	}

	.cb-bench {
		padding: 0.7rem 0.75rem 0.9rem;
		border-radius: 0 0 1rem 1rem;
		background-color: #d79b59;
		background-image:
			repeating-linear-gradient(90deg, rgba(120, 70, 25, 0.13) 0 0.12rem, transparent 0.12rem 5rem),
			linear-gradient(180deg, #e0a868, #c98c4e);
	}

	.cb-mat {
		display: flex;
		justify-content: center;
		padding: 0.8rem 0.6rem 0.9rem;
		border-radius: 0.95rem;
		border: 3px solid #b97622;
		background-color: #e8ad57;
		background-image:
			repeating-linear-gradient(
				90deg,
				rgba(150, 90, 20, 0.1) 0 0.12rem,
				transparent 0.12rem 2.4rem
			),
			linear-gradient(180deg, #f3c887, #e8ad57);
		box-shadow:
			inset 0 0.2rem 0.4rem rgba(255, 240, 200, 0.5),
			inset 0 -0.25rem 0.4rem rgba(120, 70, 20, 0.25),
			0 0.25rem 0 #a86a2e;
	}

	.cb-blocks {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: center;
		gap: 0.7rem 1.1rem;
	}

	.cb-blocks.good .cb-rod,
	.cb-blocks.good .cb-cube {
		box-shadow:
			0 0 0 0.2rem #f5a623,
			0 0 1rem rgba(245, 166, 35, 0.7);
	}

	.cb-tokens {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.55rem;
		margin-top: 0.8rem;
	}

	.cb-token {
		position: relative;
		min-width: 4.6rem;
		min-height: 3.3rem;
		padding: 0.25rem 1rem;
		border-radius: 0.9rem;
		border: 3px solid #c4841a;
		background: linear-gradient(180deg, #ffe7b0, #f7c66c);
		color: #6b4316;
		font: inherit;
		font-weight: 900;
		font-size: 1.9rem;
		line-height: 1.1;
		box-shadow:
			0 0.28rem 0 #a56a18,
			0 0.45rem 0.7rem rgba(90, 55, 20, 0.25);
		cursor: pointer;
		transition:
			transform 150ms ease,
			border-color 150ms ease,
			box-shadow 150ms ease,
			background 150ms ease,
			color 150ms ease;
	}

	.cb-token:not(:disabled):hover {
		transform: translateY(-2px);
	}

	.cb-token:disabled {
		cursor: default;
	}

	.cb-token.good {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2f7a3a;
		box-shadow: 0 0.28rem 0 #4f9a54;
		animation: cb-hop 0.5s ease;
	}

	.cb-token.wrong {
		border-color: #e4574f;
		background: #fde8e6;
		color: #b93a34;
		animation: pv-shake 0.38s ease;
	}

	@keyframes cb-hop {
		0%,
		100% {
			transform: translateY(0);
		}
		40% {
			transform: translateY(-0.7rem) scale(1.06);
		}
	}

	/* ══════════════════════════════════════════════════════════════════════════
	   B — Parcel packing station
	   ══════════════════════════════════════════════════════════════════════════ */
	.pk-stage {
		position: relative;
		overflow: clip;
		border-radius: 1.15rem;
		border: 3px solid #e2c08c;
		background: linear-gradient(180deg, #f6ead8 0%, #fff7ea 44%, #f2dfc2 100%);
		min-height: 27rem;
	}

	.pk-shed {
		position: relative;
		height: 7.6rem;
		border-bottom: 2px solid #e0c296;
		background:
			repeating-linear-gradient(90deg, rgba(170, 120, 70, 0.1) 0 0.14rem, transparent 0.14rem 3rem),
			linear-gradient(180deg, #f3e2c9, #efd6b4);
	}

	.pk-shelf {
		position: absolute;
		left: 0.9rem;
		right: 0.9rem;
		top: 3.1rem;
		height: 0.5rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #d9a566, #b97c3e);
		box-shadow: 0 0.18rem 0 #966028;
	}

	.pk-spool {
		position: absolute;
		top: 1.25rem;
		width: 2rem;
		height: 1.8rem;
		border-radius: 0.35rem;
		border: 2px solid #8a5f2b;
		background: repeating-linear-gradient(180deg, #c99a5e 0 0.3rem, #a87a42 0.3rem 0.38rem);
		box-shadow: 0 0.15rem 0.25rem rgba(70, 40, 10, 0.25);
	}

	.pk-spool::before,
	.pk-spool::after {
		content: '';
		position: absolute;
		left: -0.22rem;
		right: -0.22rem;
		height: 0.3rem;
		border-radius: 0.2rem;
		border: 2px solid #8a5f2b;
		background: #e0b97c;
	}

	.pk-spool::before {
		top: -0.22rem;
	}

	.pk-spool::after {
		bottom: -0.22rem;
	}

	.pk-spool.s1 {
		left: 2rem;
	}

	.pk-spool.s2 {
		left: 4.6rem;
		top: 1.55rem;
		height: 1.5rem;
		background: repeating-linear-gradient(180deg, #e08a7a 0 0.28rem, #bf6a5c 0.28rem 0.35rem);
	}

	.pk-box {
		position: absolute;
		top: 1.3rem;
		border-radius: 0.25rem;
		border: 2px solid #9b6f3d;
		background: linear-gradient(180deg, #e3b478, #c9925a);
		box-shadow:
			inset 0 0 0 0.22rem rgba(255, 235, 200, 0.28),
			0 0.15rem 0.25rem rgba(70, 40, 10, 0.22);
	}

	.pk-box::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.32rem;
		margin-left: -0.16rem;
		background: rgba(165, 115, 60, 0.55);
	}

	.pk-box.b1 {
		left: 8rem;
		width: 2.7rem;
		height: 2rem;
	}

	.pk-box.b2 {
		left: 11.2rem;
		top: 1.75rem;
		width: 2.1rem;
		height: 1.55rem;
	}

	.pk-paper {
		position: absolute;
		right: 2.6rem;
		top: 1.2rem;
		width: 3.5rem;
		height: 1.9rem;
		border-radius: 0.3rem;
		border: 2px solid #9b6f3d;
		background: linear-gradient(180deg, #d9b384, #c79a63);
		transform: rotate(-3deg);
		box-shadow: 0 0.15rem 0.25rem rgba(70, 40, 10, 0.2);
	}

	.pk-paper::after {
		content: '';
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: 0.9rem;
		height: 0.22rem;
		border-radius: 0.2rem;
		background: #e7cba4;
	}

	.pk-scissors {
		position: absolute;
		right: 1.1rem;
		top: 1.45rem;
		width: 1.5rem;
		height: 2.4rem;
	}

	.pk-scissors::before,
	.pk-scissors::after {
		content: '';
		position: absolute;
		width: 1.5rem;
		height: 0.42rem;
		border-radius: 0.3rem;
		border: 1.5px solid #6d7b88;
		background: linear-gradient(180deg, #dfe7ee, #95a3b0);
		transform-origin: 90% 50%;
	}

	.pk-scissors::before {
		top: 0.55rem;
		transform: rotate(32deg);
	}

	.pk-scissors::after {
		top: 0.95rem;
		transform: rotate(-32deg);
	}

	.pk-desk {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 1rem;
		padding: 0.9rem 0.7rem 0.85rem;
		background:
			repeating-linear-gradient(90deg, rgba(120, 70, 25, 0.1) 0 0.12rem, transparent 0.12rem 5rem),
			linear-gradient(180deg, #e0a868, #c98c4e);
	}

	.pk-blocks {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: center;
		gap: 0.7rem 0.9rem;
	}

	.pk-blocks.good .pk-rod,
	.pk-blocks.good .pk-cube {
		box-shadow:
			0 0 0 0.2rem #f5a623,
			0 0 1rem rgba(245, 166, 35, 0.7);
	}

	.pk-crate {
		display: flex;
		justify-content: center;
		padding: 0.45rem 0.5rem 0.55rem;
		border-radius: 0.55rem;
		border: 2.5px solid #8a5f33;
		background-color: #bd7f42;
		background-image: repeating-linear-gradient(90deg, #cd8f4e 0 0.48rem, #b5763a 0.48rem 0.56rem);
		box-shadow:
			inset 0 0.2rem 0.3rem rgba(255, 220, 170, 0.35),
			inset 0 -0.3rem 0.4rem rgba(70, 40, 10, 0.25),
			0 0.3rem 0 #7d5229;
	}

	.pk-parcel {
		position: relative;
		width: 9rem;
		height: 6.4rem;
		margin: 0.3rem auto;
		border-radius: 0.55rem;
		border: 2.5px solid #8a5f33;
		background: linear-gradient(180deg, #d3a066, #bd864c);
		box-shadow:
			inset 0 0.18rem 0.3rem rgba(255, 230, 190, 0.4),
			inset 0 -0.3rem 0.4rem rgba(70, 40, 10, 0.22),
			0 0.35rem 0 #8a5f33,
			0 0.5rem 0.7rem rgba(50, 30, 10, 0.22);
		transform: rotate(-1.2deg);
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.pk-parcel.good {
		border-color: #6fbf73;
		box-shadow:
			0 0 0 3px rgba(111, 191, 115, 0.35),
			0 0.35rem 0 #4f9a54,
			0 0.5rem 0.7rem rgba(50, 30, 10, 0.2);
	}

	.pk-parcel.wrong {
		border-color: #e4574f;
		animation: pv-shake 0.38s ease;
	}

	.pk-tape {
		position: absolute;
		left: 50%;
		top: 0;
		bottom: 0;
		width: 1.1rem;
		margin-left: -0.55rem;
		background: repeating-linear-gradient(
			180deg,
			rgba(255, 240, 200, 0.5) 0 0.4rem,
			rgba(230, 200, 150, 0.45) 0.4rem 0.8rem
		);
		opacity: 0.75;
	}

	.pk-address {
		position: absolute;
		left: 0.55rem;
		bottom: 0.5rem;
		width: 1.5rem;
		height: 1.1rem;
		border-radius: 0.15rem;
		background: repeating-linear-gradient(
			180deg,
			rgba(255, 245, 225, 0.75) 0 0.14rem,
			transparent 0.14rem 0.34rem
		);
		opacity: 0.8;
	}

	.pk-slot {
		position: absolute;
		left: 50%;
		top: 50%;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 5.6rem;
		min-height: 3.1rem;
		padding: 0.2rem;
		border-radius: 0.55rem;
		border: 2.5px dashed #9b6f3d;
		background: #e9bd87;
		transform: translate(-50%, -50%);
		transition:
			border-color 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.pk-slot.hot {
		border-color: #f5a623;
		background: #fff2cf;
		box-shadow: 0 0 0 0.22rem rgba(245, 166, 35, 0.35);
	}

	.pk-slot.good {
		border-style: solid;
		border-color: #6fbf73;
		background: #eef9ea;
	}

	.pk-slot.wrong {
		border-color: #e4574f;
		background: #fde8e6;
	}

	.pk-snap {
		display: grid;
		place-items: center;
		padding: 0.2rem 0.75rem;
		border-radius: 0.55rem;
		border: 2.5px solid #6fbf73;
		background: #d5f0cf;
		color: #2f7a3a;
		font-weight: 900;
		font-size: 1.65rem;
		line-height: 1.1;
		transform: rotate(-3deg);
		animation: pk-snap-in 0.28s ease;
	}

	.pk-stamp {
		position: absolute;
		right: -0.55rem;
		top: -0.65rem;
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 50%;
		border: 2.5px solid #e0ac3e;
		background: #ffd66e;
		color: #8f5a1e;
		font-size: 1.05rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.18rem 0.3rem rgba(120, 80, 20, 0.28);
		animation: pk-stamp-thump 0.42s ease;
	}

	@keyframes pk-snap-in {
		0% {
			transform: rotate(-3deg) scale(0.7);
			opacity: 0;
		}
		100% {
			transform: rotate(-3deg) scale(1);
			opacity: 1;
		}
	}

	@keyframes pk-stamp-thump {
		0% {
			transform: scale(1.9) rotate(-14deg);
			opacity: 0;
		}
		60% {
			transform: scale(0.92) rotate(4deg);
			opacity: 1;
		}
		100% {
			transform: scale(1) rotate(0deg);
			opacity: 1;
		}
	}

	.pk-tray {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
		width: fit-content;
		max-width: calc(100% - 1rem);
		margin: 0.55rem auto 0.65rem;
		padding: 0.5rem 0.65rem 0.45rem;
		border-radius: 0.9rem;
		border: 2px dashed #d8b98a;
		background: rgba(255, 250, 240, 0.78);
	}

	.pk-tag {
		position: relative;
		min-width: 4.3rem;
		min-height: 3.2rem;
		padding: 0.45rem 0.65rem 0.25rem 0.85rem;
		border-radius: 0.6rem 0.9rem 0.9rem 0.6rem;
		border: 2.5px solid #c9a06a;
		background: linear-gradient(180deg, #fffaf0, #f4e3c8);
		color: #6b4316;
		font: inherit;
		font-weight: 900;
		font-size: 1.75rem;
		line-height: 1.15;
		box-shadow:
			0 0.22rem 0 #c9a06a,
			0 0.35rem 0.55rem rgba(90, 55, 20, 0.18);
		cursor: grab;
		touch-action: none;
		transition:
			transform 150ms ease,
			border-color 150ms ease,
			background 150ms ease,
			opacity 150ms ease,
			box-shadow 150ms ease;
	}

	.pk-tag::before {
		content: '';
		position: absolute;
		left: 0.32rem;
		top: 0.42rem;
		width: 0.38rem;
		height: 0.38rem;
		border-radius: 50%;
		background: #d8b98a;
		box-shadow: inset 0 1px 1px rgba(90, 55, 20, 0.4);
	}

	.pk-tag:not(:disabled):hover {
		transform: translateY(-2px);
	}

	.pk-tag:disabled {
		cursor: default;
	}

	.pk-tag.good {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2f7a3a;
		box-shadow: 0 0.22rem 0 #4f9a54;
	}

	.pk-tag.wrong {
		border-color: #e4574f;
		background: #fde8e6;
		color: #b93a34;
		box-shadow: 0 0.22rem 0 #b93a34;
		animation: pv-shake 0.38s ease;
	}

	.pk-tag.dragging {
		opacity: 0.4;
	}

	.pk-ghost {
		position: fixed;
		z-index: 130;
		display: grid;
		place-items: center;
		min-width: 4.1rem;
		min-height: 3rem;
		padding: 0.3rem 0.7rem 0.2rem 0.9rem;
		border-radius: 0.6rem 0.9rem 0.9rem 0.6rem;
		border: 2.5px solid #f5a623;
		background: linear-gradient(180deg, #fffaf0, #ffe9bd);
		color: #6b4316;
		font-weight: 900;
		font-size: 1.75rem;
		line-height: 1.1;
		pointer-events: none;
		box-shadow:
			0 0.3rem 0 #c9a06a,
			0 0.65rem 1rem rgba(60, 40, 15, 0.35);
		transform: translate(-50%, -50%) rotate(-5deg);
	}

	/* ══════════════════════════════════════════════════════════════════════════
	   C — Number-bot workshop
	   ══════════════════════════════════════════════════════════════════════════ */
	.nb-stage {
		position: relative;
		overflow: clip;
		border-radius: 1.15rem;
		border: 3px solid #b9d5e2;
		background: linear-gradient(180deg, #dcf0f6 0%, #eef7f8 44%, #f8f0dd 100%);
		min-height: 28rem;
	}

	.nb-factory {
		position: relative;
		height: 4.4rem;
		overflow: hidden;
		border-bottom: 2px solid #b9d5e2;
		background: linear-gradient(180deg, #c9e6f0, #e6f4f8);
	}

	.nb-pipe {
		position: absolute;
		border-radius: 0.4rem;
		border: 2px solid #6f8797;
		background: linear-gradient(180deg, #b7c9d6, #8ea4b4);
		box-shadow: inset 0 0.15rem 0 rgba(255, 255, 255, 0.4);
	}

	.nb-pipe.p1 {
		left: 1rem;
		top: 1rem;
		width: 8rem;
		height: 0.8rem;
	}

	.nb-pipe.p1::after {
		content: '';
		position: absolute;
		right: 1.2rem;
		top: 0.55rem;
		width: 0.8rem;
		height: 2.4rem;
		border: inherit;
		border-top: none;
		background: inherit;
	}

	.nb-pipe.p2 {
		right: 1.2rem;
		top: 1.4rem;
		width: 6rem;
		height: 0.7rem;
	}

	.nb-deco-gear {
		position: absolute;
		border-radius: 50%;
		border: 2px solid #b97622;
		background: repeating-conic-gradient(#e0ac3e 0 18deg, #f5a623 18deg 36deg);
		animation: pv-gear-spin 9s linear infinite;
	}

	.nb-deco-gear::after {
		content: '';
		position: absolute;
		inset: 28%;
		border-radius: 50%;
		border: 2px solid #b97622;
		background: #e6f4f8;
	}

	.nb-deco-gear.g1 {
		left: 42%;
		top: 0.6rem;
		width: 2.6rem;
		height: 2.6rem;
	}

	.nb-deco-gear.g2 {
		left: calc(42% + 3.1rem);
		top: 1.7rem;
		width: 1.7rem;
		height: 1.7rem;
		animation-direction: reverse;
		animation-duration: 7s;
	}

	.nb-lamp {
		position: absolute;
		top: 0.5rem;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		border: 2px solid #e0ac3e;
		background: #ffd66e;
		box-shadow: 0 0 0.6rem rgba(245, 166, 35, 0.7);
		animation: pv-lamp 2.2s ease-in-out infinite;
	}

	.nb-lamp.l1 {
		right: 9.2rem;
		animation-delay: 0.4s;
	}

	.nb-lamp.l2 {
		right: 7.8rem;
		animation-delay: 1s;
	}

	@keyframes pv-gear-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes pv-lamp {
		0%,
		100% {
			opacity: 0.55;
		}
		50% {
			opacity: 1;
		}
	}

	.nb-belt-area {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: center;
		gap: 0.6rem 1.3rem;
		padding: 0.9rem 0.6rem 0.5rem;
	}

	.nb-robot {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 8.8rem;
		padding-top: 1.75rem;
		padding-bottom: 1rem;
		transition: transform 160ms ease;
	}

	.nb-antenna {
		position: absolute;
		left: 50%;
		top: 0.2rem;
		width: 0.22rem;
		height: 1.1rem;
		margin-left: -0.11rem;
		border-radius: 0.12rem;
		background: #6c7f92;
	}

	.nb-light {
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 0.78rem;
		height: 0.78rem;
		margin-left: -0.39rem;
		border-radius: 50%;
		border: 2px solid #e0ac3e;
		background: #ffd66e;
		box-shadow: 0 0 0.55rem rgba(245, 166, 35, 0.8);
		animation: pv-blink 1.8s ease-in-out infinite;
	}

	@keyframes pv-blink {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.4;
		}
	}

	.nb-head {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 5.8rem;
		height: 4.1rem;
		border-radius: 1.3rem;
		border: 3px solid #4f86a3;
		background: linear-gradient(180deg, #cbeaf7, #8cc4de);
		box-shadow:
			inset 0 -0.25rem 0 rgba(40, 90, 120, 0.18),
			0 0.25rem 0 #3f718c;
		transition: border-color 180ms ease;
	}

	.nb-ear {
		position: absolute;
		top: 1.1rem;
		width: 0.5rem;
		height: 1.2rem;
		border-radius: 0.35rem;
		border: 2px solid #4f86a3;
		background: #6fa9c6;
	}

	.nb-ear.left {
		left: -0.6rem;
	}

	.nb-ear.right {
		right: -0.6rem;
	}

	.nb-face {
		position: absolute;
		inset: 0.5rem 0.62rem;
		border-radius: 0.85rem;
		border: 2px solid #1c3442;
		background: #27465a;
	}

	.nb-eye {
		position: absolute;
		top: 0.6rem;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 50%;
		background: #9ff3e6;
		box-shadow: 0 0 0.35rem rgba(159, 243, 230, 0.8);
		animation: pv-eyes 3.6s ease-in-out infinite;
	}

	.nb-eye.left {
		left: 0.95rem;
	}

	.nb-eye.right {
		right: 0.95rem;
	}

	.nb-smile {
		position: absolute;
		left: 50%;
		bottom: 0.42rem;
		width: 1.4rem;
		height: 0.62rem;
		margin-left: -0.7rem;
		border-bottom: 3px solid #9ff3e6;
		border-radius: 0 0 1rem 1rem;
	}

	@keyframes pv-eyes {
		0%,
		44%,
		52%,
		100% {
			transform: scaleY(1);
		}
		48% {
			transform: scaleY(0.1);
		}
	}

	.nb-body {
		position: relative;
		z-index: 3;
		display: grid;
		place-items: center;
		width: 6rem;
		height: 4rem;
		margin-top: -0.2rem;
		border-radius: 1rem;
		border: 3px solid #c4841a;
		background: linear-gradient(180deg, #ffd98f, #f5b54a);
		box-shadow:
			inset 0 -0.25rem 0 rgba(150, 90, 20, 0.2),
			0 0.25rem 0 #a56a18;
		transition: border-color 180ms ease;
	}

	.nb-display {
		display: grid;
		place-items: center;
		width: 4.4rem;
		height: 2.2rem;
		border-radius: 0.55rem;
		border: 2px solid #142a35;
		background: #203b49;
		color: #9ff3e6;
		font-weight: 900;
		font-size: 1.55rem;
		letter-spacing: 0.06em;
		line-height: 1;
		box-shadow: inset 0 0.18rem 0.35rem rgba(0, 0, 0, 0.45);
		transition:
			background 180ms ease,
			color 180ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.nb-display.good {
		border-color: #6fbf73;
		background: #1f5137;
		color: #c9ffd8;
		box-shadow:
			0 0 0 0.18rem rgba(111, 191, 115, 0.55),
			inset 0 0.18rem 0.35rem rgba(0, 0, 0, 0.35);
	}

	.nb-display.wrong {
		border-color: #e4574f;
		background: #6b2a26;
		color: #ffd6d2;
		box-shadow:
			0 0 0 0.18rem rgba(228, 87, 79, 0.5),
			inset 0 0.18rem 0.35rem rgba(0, 0, 0, 0.35);
	}

	.nb-vent {
		position: absolute;
		right: 0.35rem;
		bottom: 0.35rem;
		width: 0.9rem;
		height: 0.5rem;
		border-radius: 0.2rem;
		background: repeating-linear-gradient(
			180deg,
			rgba(150, 90, 20, 0.55) 0 0.09rem,
			transparent 0.09rem 0.2rem
		);
	}

	.nb-arm {
		position: absolute;
		top: 6.05rem;
		width: 0.62rem;
		height: 2.6rem;
		border-radius: 0.4rem;
		border: 2.5px solid #4f86a3;
		background: linear-gradient(180deg, #8cc4de, #5f9dbb);
		transform-origin: 50% 12%;
		transition: transform 260ms ease;
		z-index: 1;
	}

	.nb-arm.left {
		left: 0.05rem;
	}

	.nb-arm.right {
		right: 0.05rem;
	}

	.nb-leg {
		position: absolute;
		bottom: 0.25rem;
		width: 1.1rem;
		height: 0.95rem;
		border-radius: 0.3rem 0.3rem 0.5rem 0.5rem;
		border: 2.5px solid #4f86a3;
		background: #5f9dbb;
		z-index: 1;
	}

	.nb-leg.left {
		left: 1.55rem;
	}

	.nb-leg.right {
		right: 1.55rem;
	}

	.nb-robot.good .nb-head,
	.nb-robot.good .nb-body {
		border-color: #6fbf73;
	}

	.nb-robot.good .nb-head {
		box-shadow:
			inset 0 -0.25rem 0 rgba(40, 120, 60, 0.18),
			0 0.25rem 0 #4f9a54;
	}

	.nb-robot.good .nb-body {
		box-shadow:
			inset 0 -0.25rem 0 rgba(40, 120, 60, 0.2),
			0 0.25rem 0 #4f9a54;
	}

	.nb-robot.good .nb-light {
		border-color: #4f9a54;
		background: #8ee89a;
		box-shadow: 0 0 0.8rem rgba(111, 191, 115, 0.9);
		animation: pv-blink 0.45s ease-in-out infinite;
	}

	.nb-robot.good .nb-arm.left {
		animation: pv-arm-left 0.55s ease-out both;
	}

	.nb-robot.good .nb-arm.right {
		animation: pv-arm-right 0.55s ease-out both;
	}

	.nb-robot.wrong {
		animation: pv-shake 0.4s ease;
	}

	.nb-robot.wrong .nb-head,
	.nb-robot.wrong .nb-body {
		border-color: #e4574f;
	}

	@keyframes pv-arm-left {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(140deg);
		}
	}

	@keyframes pv-arm-right {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(-140deg);
		}
	}

	.nb-belt {
		position: relative;
		padding: 0.4rem 0.9rem 1.7rem;
	}

	.nb-conveyor {
		position: absolute;
		left: -0.3rem;
		right: -0.3rem;
		bottom: 0.35rem;
		height: 1.9rem;
		border-radius: 0.9rem;
		border: 2.5px solid #3c4854;
		background-color: #5f6c7a;
		background-image: repeating-linear-gradient(90deg, #5f6c7a 0 1.2rem, #6f7e8e 1.2rem 2.4rem);
		box-shadow:
			inset 0 0.2rem 0.3rem rgba(255, 255, 255, 0.18),
			0 0.22rem 0 #2e3843;
		animation: pv-conveyor 2.8s linear infinite;
	}

	@keyframes pv-conveyor {
		from {
			background-position: 0 0;
		}
		to {
			background-position: 2.4rem 0;
		}
	}

	.nb-blocks {
		position: relative;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: center;
		gap: 0.6rem 0.9rem;
		padding: 0.3rem 0.4rem;
	}

	.nb-blocks.good .nb-rod,
	.nb-blocks.good .nb-cube {
		box-shadow:
			0 0 0 0.2rem #f5a623,
			0 0 1rem rgba(245, 166, 35, 0.7);
	}

	.nb-controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.7rem 0.9rem;
		width: fit-content;
		max-width: calc(100% - 0.8rem);
		margin: 0.5rem auto 0;
		padding: 0.7rem 0.75rem 0.65rem;
		border-radius: 1rem;
		border: 2px dashed #a8c6d6;
		background: rgba(39, 70, 90, 0.07);
	}

	.nb-keypad {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 0.42rem;
	}

	.nb-key {
		display: grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		min-width: 44px;
		min-height: 44px;
		padding: 0;
		border-radius: 0.7rem;
		border: 2.5px solid #5f9dbb;
		background: linear-gradient(180deg, #ffffff, #e3f3fb);
		color: #23485c;
		font: inherit;
		font-weight: 900;
		font-size: 1.5rem;
		line-height: 1;
		box-shadow:
			0 0.22rem 0 #5f9dbb,
			0 0.35rem 0.5rem rgba(40, 80, 110, 0.18);
		cursor: pointer;
		transition:
			transform 120ms ease,
			background 120ms ease,
			border-color 120ms ease;
	}

	.nb-key:not(:disabled):hover {
		background: linear-gradient(180deg, #ffffff, #cfeaf7);
		transform: translateY(-1px);
	}

	.nb-key:not(:disabled):active {
		transform: translateY(2px);
		box-shadow: 0 0 0 #5f9dbb;
	}

	.nb-key:disabled,
	.nb-clear:disabled,
	.nb-check:disabled {
		opacity: 0.55;
		cursor: default;
	}

	.nb-actions {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.nb-clear {
		display: grid;
		place-items: center;
		min-width: 3.2rem;
		min-height: 3rem;
		padding: 0.2rem 0.6rem;
		border-radius: 0.8rem;
		border: 2.5px solid #e0ac3e;
		background: #fffaf0;
		color: #8f5a1e;
		font: inherit;
		font-weight: 900;
		font-size: 1.35rem;
		line-height: 1;
		box-shadow: 0 0.22rem 0 #c99a4a;
		cursor: pointer;
	}

	.nb-check {
		min-width: 5.2rem;
		min-height: 3.05rem;
		padding: 0.3rem 1rem;
		border-radius: 999px;
		border: none;
		background: #5da85f;
		color: #ffffff;
		font: inherit;
		font-weight: 900;
		font-size: 1.25rem;
		line-height: 1.1;
		box-shadow: 0 0.24rem 0 #3f8541;
		cursor: pointer;
	}

	.nb-clear:not(:disabled):active,
	.nb-check:not(:disabled):active {
		transform: translateY(2px);
		box-shadow: none;
	}

	/* ── Floating prototype switcher (dev only) ────────────────────────────── */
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
		min-width: 13rem;
		text-align: center;
		line-height: 1.2;
	}

	/* ── Scene tray ────────────────────────────────────────────────────────── */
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
			min-width: 10.6rem;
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
		.cb-helper,
		.pk-helper,
		.nb-helper {
			font-size: 0.76rem;
			padding: 0.24rem 0.6rem;
		}
		.pv-prompt {
			font-size: 0.92rem;
			padding: 0.12rem 0.7rem;
		}

		/* Shared blocks on phones */
		.cb-rods,
		.pk-rods,
		.nb-rods {
			--rod-w: 1.3rem;
			--rod-h: 5.3rem;
			--rod-gap: 0.22rem;
		}
		.cb-cubes,
		.pk-cubes,
		.nb-cubes {
			--cube-s: 1.24rem;
			--cube-gap: 0.2rem;
		}

		/* A mobile */
		.cb-decor {
			height: 6.5rem;
		}
		.cb-window {
			left: 0.55rem;
			top: 0.5rem;
			width: 5.2rem;
			height: 3.7rem;
			border-width: 3px;
		}
		.cb-sun {
			right: 0.4rem;
			top: 0.3rem;
			width: 1.05rem;
			height: 1.05rem;
		}
		.cb-cloud {
			height: 0.5rem;
		}
		.cb-cloud.c1 {
			left: 0.4rem;
			top: 1.1rem;
			width: 1.3rem;
		}
		.cb-cloud.c2 {
			left: 2.5rem;
			top: 2rem;
			width: 1.05rem;
		}
		.cb-pegboard {
			right: 0.55rem;
			top: 0.5rem;
			width: 7.4rem;
			height: 3.6rem;
		}
		.cb-tool.hammer {
			left: 0.55rem;
			top: 0.3rem;
			transform: scale(0.8);
			transform-origin: top left;
		}
		.cb-tool.saw {
			left: 3.3rem;
			top: 0.2rem;
			transform: scale(0.8);
			transform-origin: top left;
		}
		.cb-tool.ruler {
			left: 0.75rem;
			bottom: 0.35rem;
			width: 5.4rem;
			height: 0.7rem;
		}
		.cb-shelf {
			left: 0.55rem;
			right: 0.55rem;
		}
		.cb-offcut.o1 {
			left: 0.9rem;
		}
		.cb-offcut.o2 {
			left: 3.3rem;
		}
		.cb-pot.p1 {
			right: 2.9rem;
		}
		.cb-pot.p2 {
			right: 1.4rem;
		}
		.cb-bench {
			padding: 0.55rem 0.5rem 0.7rem;
		}
		.cb-mat {
			padding: 0.6rem 0.4rem 0.7rem;
		}
		.cb-blocks {
			gap: 0.55rem 0.7rem;
		}
		.cb-tokens {
			gap: 0.45rem;
			margin-top: 0.65rem;
		}
		.cb-token {
			min-width: 4rem;
			min-height: 3.05rem;
			padding: 0.2rem 0.75rem;
			font-size: 1.65rem;
		}

		/* B mobile */
		.pk-shed {
			height: 6rem;
		}
		.pk-shelf {
			left: 0.55rem;
			right: 0.55rem;
			top: 2.5rem;
		}
		.pk-spool {
			top: 1rem;
			width: 1.7rem;
			height: 1.45rem;
		}
		.pk-spool.s1 {
			left: 0.9rem;
		}
		.pk-spool.s2 {
			left: 3.1rem;
			top: 1.25rem;
			height: 1.2rem;
		}
		.pk-box.b1 {
			left: 5.4rem;
			top: 1.05rem;
			width: 2.2rem;
			height: 1.65rem;
		}
		.pk-box.b2 {
			left: 8rem;
			top: 1.4rem;
			width: 1.7rem;
			height: 1.3rem;
		}
		.pk-paper {
			right: 3.1rem;
			top: 1rem;
			width: 2.7rem;
			height: 1.55rem;
		}
		.pk-paper::after {
			top: 0.72rem;
		}
		.pk-scissors {
			right: 0.5rem;
			top: 1.15rem;
			transform: scale(0.85);
			transform-origin: top right;
		}
		.pk-desk {
			gap: 0.7rem;
			padding: 0.7rem 0.45rem 0.7rem;
		}
		.pk-blocks {
			gap: 0.55rem 0.65rem;
		}
		.pk-crate {
			padding: 0.35rem 0.38rem 0.42rem;
		}
		.pk-parcel {
			width: 7.7rem;
			height: 5.6rem;
		}
		.pk-slot {
			width: 4.7rem;
			min-height: 2.7rem;
		}
		.pk-snap {
			padding: 0.16rem 0.55rem;
			font-size: 1.4rem;
		}
		.pk-stamp {
			right: -0.45rem;
			top: -0.55rem;
			width: 1.6rem;
			height: 1.6rem;
			font-size: 0.92rem;
		}
		.pk-tray {
			gap: 0.4rem;
			padding: 0.42rem 0.5rem 0.38rem;
		}
		.pk-tag {
			min-width: 4rem;
			min-height: 3.05rem;
			padding: 0.35rem 0.55rem 0.2rem 0.75rem;
			font-size: 1.6rem;
		}

		/* C mobile */
		.nb-factory {
			height: 3.4rem;
		}
		.nb-pipe.p1 {
			left: 0.6rem;
			top: 0.75rem;
			width: 5.5rem;
			height: 0.7rem;
		}
		.nb-pipe.p1::after {
			height: 1.7rem;
			top: 0.45rem;
			right: 0.9rem;
		}
		.nb-pipe.p2 {
			right: 0.6rem;
			top: 1.1rem;
			width: 3.8rem;
			height: 0.6rem;
		}
		.nb-deco-gear.g1 {
			left: auto;
			right: 5.2rem;
			top: 0.45rem;
			width: 2rem;
			height: 2rem;
		}
		.nb-deco-gear.g2 {
			display: none;
		}
		.nb-lamp {
			display: none;
		}
		.nb-belt-area {
			gap: 0.4rem 0.6rem;
			padding: 0.65rem 0.3rem 0.3rem;
		}
		.nb-robot {
			width: 8.2rem;
		}
		.nb-belt {
			padding: 0.4rem 0.7rem 1.55rem;
		}
		.nb-blocks {
			gap: 0.5rem 0.6rem;
			padding: 0.25rem 0.3rem;
		}
		.nb-controls {
			gap: 0.55rem 0.6rem;
			padding: 0.55rem 0.5rem 0.5rem;
		}
		.nb-keypad {
			gap: 0.36rem;
		}
		.nb-key {
			width: 2.9rem;
			height: 2.9rem;
			min-width: 44px;
			min-height: 44px;
			font-size: 1.35rem;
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
		.proto-switcher,
		.proto-switcher :global(*) {
			animation-name: none !important;
			transition-duration: 0s !important;
		}
		.cb-burst,
		.pk-burst,
		.nb-burst {
			display: none;
		}
		.pk-ghost {
			transform: translate(-50%, -50%);
		}
		.cb-token:not(:disabled):hover,
		.pk-tag:not(:disabled):hover,
		.cb-tool.hammer,
		.cb-tool.saw,
		.pk-scissors {
			transform: none;
		}
		.cb-tool.hammer,
		.cb-tool.saw {
			transform: scale(0.8);
		}
		.pk-scissors {
			transform: scale(0.85);
		}
		.cb-win-cue :global(svg),
		.pk-win-cue :global(svg),
		.nb-win-cue :global(svg),
		.cue-art :global(svg) {
			animation: none;
		}
	}
</style>
