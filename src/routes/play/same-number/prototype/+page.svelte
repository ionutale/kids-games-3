<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Same number redesign, round 2 (twin-plate iterations).
	 * Round 1 picked "A Picnic twin plates". This round iterates the interaction
	 * and sticker/UI layer three ways on the same twin-plate core, solving the
	 * same four demo boards (levels 1, 4, 7, 10) and reusing only the 10 approved
	 * shared realistic fruit.* stickers plus the shared realistic bunny face.happy:
	 *   A Golden afternoon picnic — tap Same / Different wooden signs; honey links + ✓ badges.
	 *   B Bunny's garden tea party — drag a honey tea token to the central tray slot (or tap it).
	 *   C Moonlit lantern picnic — tap glowing lantern buttons; honey light-strings + star glints.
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
		type PrototypeMechanicKey,
		type SameNumberDemoAnswer
	} from '#lib/same-number-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const PIP_FILL_MS = 110;
	const DRAG_THRESHOLD = 8;
	const DROP_PAD = 10;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const A_FLOWERS = [0, 1, 2, 3, 4];
	const B_FLOWERS = [0, 1, 2, 3];
	const BUTTERFLIES = [0, 1];
	const STARS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
	const LANTERNS = [1, 2, 3, 4, 5];
	const FIREFLIES = [
		{ l: '6%', t: '56%', gl: '46%', gt: '44%' },
		{ l: '15%', t: '74%', gl: '52%', gt: '48%' },
		{ l: '25%', t: '90%', gl: '49%', gt: '52%' },
		{ l: '82%', t: '90%', gl: '55%', gt: '52%' },
		{ l: '92%', t: '72%', gl: '59%', gt: '47%' },
		{ l: '87%', t: '54%', gl: '53%', gt: '43%' }
	];

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const prefix = $derived(iteration === 'A' ? 'gp' : iteration === 'B' ? 'tp' : 'mp');
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/same-number', { locale }));

	const goal = $derived(m.samenum_desc());
	const promptText = $derived(m.samenum_prompt());
	const hintText = $derived(m.samenum_hint());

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

	function range(n: number): number[] {
		return Array.from({ length: n }, (_, i) => i);
	}
	function answerWord(id: SameNumberDemoAnswer): string {
		return id === 'same' ? 'Same' : 'Different';
	}
	function optionLabel(id: SameNumberDemoAnswer): string {
		return id === 'same' ? m.samenum_same() : m.samenum_different();
	}

	// ── Shared game state (one active iteration; switching resets fresh) ────
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<SameNumberDemoAnswer | null>(null);
	let misses = $state(0);

	// Measured one-to-one link coordinates (relative to the plates wrapper)
	let linkPaths = $state<{ x1: number; y1: number; x2: number; y2: number }[]>([]);
	let linkW = $state(0);
	let linkH = $state(0);

	// B — tea-token drag state
	type DragState = {
		answer: SameNumberDemoAnswer | null;
		pointerId: number;
		startX: number;
		startY: number;
		x: number;
		y: number;
		active: boolean;
		over: boolean;
	};
	let drag = $state<DragState>({
		answer: null,
		pointerId: -1,
		startX: 0,
		startY: 0,
		x: 0,
		y: 0,
		active: false,
		over: false
	});
	let suppressClick = false;

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct' && picked === current.answer);
	const linkCount = $derived(Math.min(current.left, current.right));
	const phase = $derived(feedback === 'correct' ? 'done' : 'answer');

	function isLinked(i: number): boolean {
		return correct && i < linkCount;
	}
	function isLeftover(side: 'left' | 'right', i: number): boolean {
		if (!correct || i < linkCount) return false;
		return side === 'left' ? current.left > current.right : current.right > current.left;
	}

	function clearDrag(): void {
		drag.answer = null;
		drag.pointerId = -1;
		drag.active = false;
		drag.over = false;
	}

	function start(): void {
		timers.clear();
		board = 0;
		pips = [false, false, false];
		done = false;
		misses = 0;
		feedback = null;
		picked = null;
		linkPaths = [];
		const hadPointer = drag.answer !== null;
		clearDrag();
		suppressClick = hadPointer;
	}

	function finishBoard(): void {
		if (board < TOTAL_HONEY_PIPS) {
			pips = pips.map((filled, index) => (index === board ? true : filled));
		}
		if (board + 1 >= TOTAL_DEMO_BOARDS) {
			feedback = null;
			picked = null;
			linkPaths = [];
			done = true;
		} else {
			board += 1;
			feedback = null;
			picked = null;
			linkPaths = [];
		}
	}

	function pick(choice: SameNumberDemoAnswer): void {
		if (!alive || done || feedback !== null) return;
		if (choice === current.answer) {
			const filling = board;
			picked = choice;
			feedback = 'correct';
			timers.later(PIP_FILL_MS, () => {
				if (filling < TOTAL_HONEY_PIPS) {
					pips = pips.map((filled, index) => (index === filling ? true : filled));
				}
			});
			timers.later(ADVANCE_MS, finishBoard);
		} else {
			picked = choice;
			feedback = 'wrong';
			misses += 1;
			timers.later(WRONG_MS, () => {
				feedback = null;
				picked = null;
			});
		}
	}

	// ── B — drag a tea token onto the central honey tray slot ───────────────
	function slotHit(x: number, y: number): boolean {
		const slot = document.querySelector('[data-token-slot]');
		if (!slot) return false;
		const r = slot.getBoundingClientRect();
		return (
			x >= r.left - DROP_PAD &&
			x <= r.right + DROP_PAD &&
			y >= r.top - DROP_PAD &&
			y <= r.bottom + DROP_PAD
		);
	}
	function tokenDown(event: PointerEvent, opt: SameNumberDemoAnswer): void {
		if (!alive || done || feedback !== null || iteration !== 'B') return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		suppressClick = false;
		drag.answer = opt;
		drag.pointerId = event.pointerId;
		drag.startX = event.clientX;
		drag.startY = event.clientY;
		drag.x = event.clientX;
		drag.y = event.clientY;
		drag.active = false;
		drag.over = false;
		const el = event.currentTarget as HTMLElement | null;
		try {
			el?.setPointerCapture(event.pointerId);
		} catch {
			/* pointer capture is best-effort */
		}
	}
	function tokenMove(event: PointerEvent, opt: SameNumberDemoAnswer): void {
		if (drag.answer !== opt || drag.pointerId !== event.pointerId) return;
		if (!alive || done || feedback !== null) {
			clearDrag();
			return;
		}
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		if (!drag.active) {
			if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
			drag.active = true;
		}
		drag.x = event.clientX;
		drag.y = event.clientY;
		drag.over = slotHit(event.clientX, event.clientY);
	}
	function tokenEnd(event: PointerEvent, opt: SameNumberDemoAnswer, allowPick: boolean): void {
		if (drag.answer !== opt || drag.pointerId !== event.pointerId) return;
		const wasActive = drag.active;
		const over = allowPick && wasActive && slotHit(event.clientX, event.clientY);
		clearDrag();
		if (wasActive) {
			suppressClick = true;
			timers.later(0, () => {
				suppressClick = false;
			});
			if (over) pick(opt);
		}
	}
	function tokenClick(event: MouseEvent, opt: SameNumberDemoAnswer): void {
		if (suppressClick) {
			suppressClick = false;
			event.preventDefault();
			return;
		}
		pick(opt);
	}

	// Measure one-to-one link lines once the correct fruit are in the DOM.
	$effect(() => {
		const isCorrect = feedback === 'correct';
		const iter = iteration;
		const boardIndex = board;
		void picked;
		void iter;
		void boardIndex;
		if (!isCorrect) {
			linkPaths = [];
			return;
		}
		const stage = document.querySelector('.sn-stage');
		const wrap = stage?.querySelector('.sn-plates') ?? null;
		if (!wrap) {
			linkPaths = [];
			return;
		}
		const groupA = [...wrap.querySelectorAll<HTMLElement>('[data-plate="left"] [data-fruit]')];
		const groupB = [...wrap.querySelectorAll<HTMLElement>('[data-plate="right"] [data-fruit]')];
		if (groupA.length === 0 || groupB.length === 0) {
			linkPaths = [];
			return;
		}
		const wb = wrap.getBoundingClientRect();
		const n = Math.min(groupA.length, groupB.length);
		const next: { x1: number; y1: number; x2: number; y2: number }[] = [];
		for (let i = 0; i < n; i++) {
			const a = groupA[i].getBoundingClientRect();
			const c = groupB[i].getBoundingClientRect();
			next.push({
				x1: Math.round((a.left + a.width / 2 - wb.left) * 10) / 10,
				y1: Math.round((a.top + a.height / 2 - wb.top) * 10) / 10,
				x2: Math.round((c.left + c.width / 2 - wb.left) * 10) / 10,
				y2: Math.round((c.top + c.height / 2 - wb.top) * 10) / 10
			});
		}
		linkW = Math.round(wb.width * 10) / 10;
		linkH = Math.round(wb.height * 10) / 10;
		linkPaths = next;
	});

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
		const b = current;
		const pairs = Math.min(b.left, b.right);
		const extra = Math.abs(b.left - b.right);
		const isSame = b.answer === 'same';
		if (correct && picked !== null) {
			if (iteration === 'A') {
				return isSame
					? `Yes! ${b.left} and ${b.right} are the same — every fruit found a partner.`
					: `Yes! ${b.left} and ${b.right} are different — ${pairs} pairs linked and ${extra} left over.`;
			}
			if (iteration === 'B') {
				return isSame
					? `Yes! ${b.left} and ${b.right} are the same — every fruit found a partner on the tea tray.`
					: `Yes! ${b.left} and ${b.right} are different — ${pairs} pairs linked over tea and ${extra} left over.`;
			}
			return isSame
				? `Yes! ${b.left} and ${b.right} are the same — every lantern string linked a pair.`
				: `Yes! ${b.left} and ${b.right} are different — ${pairs} pairs linked in the lantern light and ${extra} left over.`;
		}
		if (iteration === 'A') {
			return 'Count the fruit on both plates, then tap Same or Different to link the pairs.';
		}
		if (iteration === 'B') {
			return 'Drag a Same or Different tea token onto the tray — or just tap it — to check the plates.';
		}
		return 'Count the fruit on both plates under the lanterns, then tap Same or Different.';
	});

	const statePanel = $derived.by(() => {
		let choice = '—';
		let result: 'idle' | 'correct' | 'wrong' | 'done' = 'idle';
		if (done) {
			result = 'done';
		} else if (feedback === 'correct' && picked !== null) {
			result = 'correct';
			choice = `${answerWord(picked)} ✓`;
		} else if (feedback === 'wrong' && picked !== null) {
			result = 'wrong';
			choice = `Picked ${answerWord(picked)} · not right`;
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
</script>

{#snippet burst(p: string)}
	{#if feedback === 'correct'}
		<span class="sn-burst {p}-burst" aria-hidden="true">
			{#each SPARKS as spark, index (index)}
				<i
					class="sn-spark {p}-spark"
					style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
				></i>
			{/each}
		</span>
	{/if}
{/snippet}

<svelte:head>
	<title>Lumi — Same number redesign round 2 (twin-plate iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Same number — twin-plate iterations</h1>
		<p>
			Learning goal: <strong>{goal}</strong> Existing shape: prompt <code>samenum_prompt</code>
			<strong class="proto-prompt">“{promptText}”</strong> with hint <code>samenum_hint</code>
			<strong class="proto-hint">“{hintText}”</strong> and two answer choices Same / Different (<code>
				samenum_same
			</code>
			/ <code>samenum_different</code>: “{m.samenum_same()}” / “{m.samenum_different()}”). Round 1
			pick:
			<strong>A Picnic twin plates</strong> — two plates of countable fruit, Same / Different signs
			and honey one-to-one links. This round keeps that twin-plate core and iterates the interaction
			and sticker/UI layer three ways:
			<strong>A Golden afternoon picnic</strong>
			— a warm golden afternoon scene (pulsing amber sun with rays, three clouds, golden hills, grass,
			red gingham blanket, wicker hamper, lemonade jar, flowers, butterflies and the shared bunny guest).
			Two wooden plates hold the fruit piles and two wooden Same / Different signs are the buttons; tap
			a sign and staggered honey links draw one-to-one across the plates with tiny ✓ badges on linked
			fruit, plates and signs turn green, leftover extra fruit glow coral/honey and bounce, 6 sparks burst
			and the bunny hops.
			<strong>B Bunny's garden tea party</strong>
			— a sunny garden tea table (sky, sun, clouds, hills, grass, flowers, butterfly) with a teal-and-cream
			floral-gingham tablecloth, steaming teapot, two teacups, a cake stand with treats and the shared
			bunny host wearing a bow. Two tiered cake-stand plates hold the fruit piles and two chunky honey
			tea tokens (Same / Different) sit on a tray. Drag a token onto the central honey tray slot between
			the plates (fixed rotated ghost, dimmed source, hot slot on hover; dropping 8 px away cancels calmly,
			8 px drag threshold, release over the tray or simply tap the token answers). Right: the token snaps
			green onto the tray, honey links join matching fruit with tiny hearts, leftover fruit bounce coral,
			the teapot puffs hearts, 6 sparks burst and the bunny hops. Wrong: coral wobble, the token springs
			back and locks for 900 ms.
			<strong>C Moonlit lantern picnic</strong>
			— an indigo-violet dusk garden with 10 twinkling stars, a glowing crescent moon, soft clouds, dark
			hills and grass, an indigo gingham blanket, hamper, sagging string of 5 glowing lanterns, fireflies
			and the shared bunny in a cozy scarf; two plates glow softly under the lanterns. Two big lantern-shaped
			Same / Different buttons (honey frame with a little flame) are the controls; tap one and honey light-strings
			draw one-to-one between fruit with tiny star glints, leftover fruit flicker coral, the lanterns
			and plates glow green-gold, the fireflies gather, 6 sparks burst and the bunny hops. Wrong: coral
			lantern wobble + lock. Four demo boards mirror the level ladder (levels 1, 4, 7, 10) with widening,
			countable realistic fruit piles (no printed counts on the stage): {#each DEMO_BOARDS as b, index (b.id)}{index >
				0
					? '; '
					: ''}Board {b.id} Level {b.level} · {b.fruit} · left {b.left} / right {b.right} → {b.answer}
				· choices {b.options.map((o) => (o === 'same' ? 'Same' : 'Different')).join(' · ')}{/each}.
			Every right answer shows localized
			<code>correctTap</code> in green, a green helper line, 6 sparks, and a 1040 ms hold while the
			honey pip waits empty for ~110 ms then fills before the board advances; every wrong answer
			shows localized
			<code>tryAgain</code> with a 900 ms lock (answer controls disabled and ignored, no fail state,
			misses counted). The 4th board win shows three stars, realistic apple + watermelon in a dashed
			wooden frame, Confetti and Play again. Shared art only: the 10 approved shared realistic
			<code>fruit.*</code>
			stickers via <code>FruitArt</code> and the shared bunny <code>face.happy</code> via
			<code>BunnyFace</code>
			— no new stickers, art keys or messages.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Same number round 2 iterations">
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
					<div class="sn-win-art" aria-hidden="true">
						<span class="sn-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="sn-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{active.doneTitle}</h2>
					<p>{active.doneSubtitle}</p>
					<div class="sn-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					<button class="btn" type="button" onclick={start}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.samenum_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<p class="sn-prompt">{promptText}</p>
				<p class="sn-helper {prefix}-helper" class:good={correct}>{helper}</p>
				<div class="sn-pips {prefix}-pips" aria-hidden="true">
					{#each pips as filled, index (index)}
						<span class="sn-pip {prefix}-pip" class:full={filled}></span>
					{/each}
				</div>

				{#if iteration === 'A'}
					<div
						class="sn-stage gp-stage"
						data-iteration="A"
						data-board={board + 1}
						data-phase={phase}
						data-left={current.left}
						data-right={current.right}
						data-answer={current.answer}
						data-feedback={feedback ?? ''}
						data-links={correct ? linkCount : 0}
					>
						<span class="gp-sky" aria-hidden="true"></span>
						<span class="gp-sun" aria-hidden="true"></span>
						<span class="gp-cloud c1" aria-hidden="true"></span>
						<span class="gp-cloud c2" aria-hidden="true"></span>
						<span class="gp-cloud c3" aria-hidden="true"></span>
						<span class="gp-hill back" aria-hidden="true"></span>
						<span class="gp-hill mid" aria-hidden="true"></span>
						<span class="gp-hill front" aria-hidden="true"></span>
						<span class="gp-grass" aria-hidden="true"></span>
						<span class="gp-blanket" aria-hidden="true"></span>
						<span class="gp-hamper" aria-hidden="true">
							<i class="gp-hamper-lid"></i>
							<i class="gp-hamper-handle"></i>
							<i class="gp-hamper-weave"></i>
						</span>
						<span class="gp-lemonade" aria-hidden="true">
							<i class="gp-lemonade-lid"></i>
							<i class="gp-lemonade-straw"></i>
							<i class="gp-lemonade-lemon"></i>
						</span>
						<span class="gp-flowers" aria-hidden="true">
							{#each A_FLOWERS as i (i)}<i class="gp-flower f{i + 1}"></i>{/each}
						</span>
						{#each BUTTERFLIES as i (i)}
							<i class="gp-butterfly b{i + 1}" aria-hidden="true"></i>
						{/each}
						<span
							class="gp-bunny"
							class:hop={correct}
							class:oops={feedback === 'wrong'}
							role="img"
							aria-label="Bunny"
						>
							<BunnyFace emotion="happy" i={2} />
						</span>
						{#key board}
							<div class="sn-plates gp-plates">
								<div class="sn-plate gp-plate left" class:good={correct} data-plate="left">
									{#each range(current.left) as i (i)}
										<span
											class="sn-fruit gp-fruit"
											class:linked={isLinked(i)}
											class:leftover={isLeftover('left', i)}
											data-fruit={i}
											data-leftover={isLeftover('left', i) ? '' : undefined}
										>
											<FruitArt fruit={current.fruit} {i} />
										</span>
									{/each}
								</div>
								<div class="sn-plate gp-plate right" class:good={correct} data-plate="right">
									{#each range(current.right) as i (i)}
										<span
											class="sn-fruit gp-fruit"
											class:linked={isLinked(i)}
											class:leftover={isLeftover('right', i)}
											data-fruit={i}
											data-leftover={isLeftover('right', i) ? '' : undefined}
										>
											<FruitArt fruit={current.fruit} {i} />
										</span>
									{/each}
								</div>
								{#if correct && linkPaths.length > 0}
									<svg
										class="sn-links gp-links"
										data-links-svg
										viewBox={`0 0 ${linkW} ${linkH}`}
										width={linkW}
										height={linkH}
										aria-hidden="true"
									>
										{#each linkPaths as link, i (i)}
											<line
												class="sn-link gp-link"
												data-link
												x1={link.x1}
												y1={link.y1}
												x2={link.x2}
												y2={link.y2}
												pathLength="1"
												style={`--i:${i}`}
											/>
										{/each}
									</svg>
								{/if}
							</div>
						{/key}
						<div class="gp-signs">
							{#each current.options as opt (opt)}
								<button
									class="sn-opt gp-sign {opt}"
									class:good={correct && picked === opt}
									class:wrong={feedback === 'wrong' && picked === opt}
									type="button"
									data-answer={opt}
									disabled={feedback !== null}
									onclick={() => pick(opt)}
								>
									{optionLabel(opt)}
								</button>
							{/each}
						</div>
						{@render burst('gp')}
					</div>
				{:else if iteration === 'B'}
					<div
						class="sn-stage tp-stage"
						data-iteration="B"
						data-board={board + 1}
						data-phase={phase}
						data-left={current.left}
						data-right={current.right}
						data-answer={current.answer}
						data-feedback={feedback ?? ''}
						data-links={correct ? linkCount : 0}
						data-dragging={drag.active ? 'true' : 'false'}
						data-drag-over={drag.over ? 'true' : 'false'}
					>
						<span class="tp-sky" aria-hidden="true"></span>
						<span class="tp-sun" aria-hidden="true"></span>
						<span class="tp-cloud c1" aria-hidden="true"></span>
						<span class="tp-cloud c2" aria-hidden="true"></span>
						<span class="tp-hill back" aria-hidden="true"></span>
						<span class="tp-hill front" aria-hidden="true"></span>
						<span class="tp-grass" aria-hidden="true"></span>
						<span class="tp-cloth" aria-hidden="true"></span>
						<span class="tp-flowers" aria-hidden="true">
							{#each B_FLOWERS as i (i)}<i class="tp-flower f{i + 1}"></i>{/each}
						</span>
						{#each BUTTERFLIES as i (i)}
							<i class="tp-butterfly b{i + 1}" aria-hidden="true"></i>
						{/each}
						<span
							class="tp-bunny"
							class:hop={correct}
							class:oops={feedback === 'wrong'}
							role="img"
							aria-label="Bunny"
						>
							<BunnyFace emotion="happy" i={1} />
							<i class="tp-bow" aria-hidden="true"></i>
						</span>
						<span class="tp-teapot" class:puff={correct} aria-hidden="true">
							<i class="tp-pot-handle"></i>
							<i class="tp-pot-spout"></i>
							<i class="tp-pot-lid"></i>
							<span class="tp-steam"><i></i><i></i><i></i></span>
							<span class="tp-hearts"><i>♥</i><i>♥</i><i>♥</i></span>
						</span>
						<span class="tp-cup c1" aria-hidden="true"><i></i></span>
						<span class="tp-cup c2" aria-hidden="true"><i></i></span>
						<span class="tp-treats" aria-hidden="true">
							<i class="tp-tier t1"></i>
							<i class="tp-tier t2"></i>
							<i class="tp-tier t3"></i>
							<i class="tp-standstem"></i>
							<i class="tp-standbase"></i>
						</span>
						{#key board}
							<div class="sn-plates tp-plates">
								<div class="sn-plate tp-stand left" class:good={correct} data-plate="left">
									{#each range(current.left) as i (i)}
										<span
											class="sn-fruit tp-fruit"
											class:linked={isLinked(i)}
											class:leftover={isLeftover('left', i)}
											data-fruit={i}
											data-leftover={isLeftover('left', i) ? '' : undefined}
										>
											<FruitArt fruit={current.fruit} {i} />
										</span>
									{/each}
								</div>
								<span
									class="tp-slot"
									class:hot={drag.over}
									class:good={correct}
									class:bad={feedback === 'wrong' && picked !== null}
									data-token-slot
									data-hot={drag.over ? 'true' : 'false'}
									data-filled={correct ? 'true' : 'false'}
									aria-hidden="true"
								>
									{#if correct && picked}
										<span class="tp-slot-glyph">{optionLabel(picked)}</span>
									{:else}
										<span class="tp-slot-drop"></span>
									{/if}
								</span>
								<div class="sn-plate tp-stand right" class:good={correct} data-plate="right">
									{#each range(current.right) as i (i)}
										<span
											class="sn-fruit tp-fruit"
											class:linked={isLinked(i)}
											class:leftover={isLeftover('right', i)}
											data-fruit={i}
											data-leftover={isLeftover('right', i) ? '' : undefined}
										>
											<FruitArt fruit={current.fruit} {i} />
										</span>
									{/each}
								</div>
								{#if correct && linkPaths.length > 0}
									<svg
										class="sn-links tp-links"
										data-links-svg
										viewBox={`0 0 ${linkW} ${linkH}`}
										width={linkW}
										height={linkH}
										aria-hidden="true"
									>
										{#each linkPaths as link, i (i)}
											<line
												class="sn-link tp-link"
												data-link
												x1={link.x1}
												y1={link.y1}
												x2={link.x2}
												y2={link.y2}
												pathLength="1"
												style={`--i:${i}`}
											/>
										{/each}
									</svg>
								{/if}
							</div>
						{/key}
						<div class="tp-token-tray">
							{#each current.options as opt (opt)}
								<button
									class="sn-opt tp-token {opt}"
									class:dragging={drag.active && drag.answer === opt}
									class:good={correct && picked === opt}
									class:wrong={feedback === 'wrong' && picked === opt}
									type="button"
									data-answer={opt}
									disabled={feedback !== null}
									onpointerdown={(event) => tokenDown(event, opt)}
									onpointermove={(event) => tokenMove(event, opt)}
									onpointerup={(event) => tokenEnd(event, opt, true)}
									onpointercancel={(event) => tokenEnd(event, opt, false)}
									onclick={(event) => tokenClick(event, opt)}
								>
									{optionLabel(opt)}
								</button>
							{/each}
						</div>
						{@render burst('tp')}
					</div>
				{:else}
					<div
						class="sn-stage mp-stage"
						data-iteration="C"
						data-board={board + 1}
						data-phase={phase}
						data-left={current.left}
						data-right={current.right}
						data-answer={current.answer}
						data-feedback={feedback ?? ''}
						data-links={correct ? linkCount : 0}
					>
						<span class="mp-sky" aria-hidden="true"></span>
						<span class="mp-moon" aria-hidden="true"></span>
						<span class="mp-stars" aria-hidden="true">
							{#each STARS as n (n)}<i class="mp-star s{n}"></i>{/each}
						</span>
						<span class="mp-cloud c1" aria-hidden="true"></span>
						<span class="mp-cloud c2" aria-hidden="true"></span>
						<span class="mp-cloud c3" aria-hidden="true"></span>
						<span class="mp-hill back" aria-hidden="true"></span>
						<span class="mp-hill front" aria-hidden="true"></span>
						<span class="mp-grass" aria-hidden="true"></span>
						<span class="mp-blanket" aria-hidden="true"></span>
						<span class="mp-hamper" aria-hidden="true">
							<i class="mp-hamper-lid"></i>
							<i class="mp-hamper-handle"></i>
							<i class="mp-hamper-weave"></i>
						</span>
						<span class="mp-lantern-string" aria-hidden="true">
							<svg class="mp-string" viewBox="0 0 100 14" preserveAspectRatio="none">
								<path
									d="M0,1 Q50,17 100,1"
									fill="none"
									stroke="#c9b6ff"
									stroke-width="1.4"
									vector-effect="non-scaling-stroke"
								/>
							</svg>
							{#each LANTERNS as n (n)}<i class="mp-hang l{n}"></i>{/each}
						</span>
						<span class="mp-fireflies" aria-hidden="true">
							{#each FIREFLIES as f, i (i)}
								<i
									class="mp-firefly f{i + 1}"
									style={`left:${correct ? f.gl : f.l};top:${correct ? f.gt : f.t};`}
								></i>
							{/each}
						</span>
						<span
							class="mp-bunny"
							class:hop={correct}
							class:oops={feedback === 'wrong'}
							role="img"
							aria-label="Bunny"
						>
							<BunnyFace emotion="happy" i={3} />
							<i class="mp-scarf" aria-hidden="true"></i>
						</span>
						{#key board}
							<div class="sn-plates mp-plates">
								<div class="sn-plate mp-plate left" class:good={correct} data-plate="left">
									{#each range(current.left) as i (i)}
										<span
											class="sn-fruit mp-fruit"
											class:linked={isLinked(i)}
											class:leftover={isLeftover('left', i)}
											data-fruit={i}
											data-leftover={isLeftover('left', i) ? '' : undefined}
										>
											<FruitArt fruit={current.fruit} {i} />
										</span>
									{/each}
								</div>
								<div class="sn-plate mp-plate right" class:good={correct} data-plate="right">
									{#each range(current.right) as i (i)}
										<span
											class="sn-fruit mp-fruit"
											class:linked={isLinked(i)}
											class:leftover={isLeftover('right', i)}
											data-fruit={i}
											data-leftover={isLeftover('right', i) ? '' : undefined}
										>
											<FruitArt fruit={current.fruit} {i} />
										</span>
									{/each}
								</div>
								{#if correct && linkPaths.length > 0}
									<svg
										class="sn-links mp-links"
										data-links-svg
										viewBox={`0 0 ${linkW} ${linkH}`}
										width={linkW}
										height={linkH}
										aria-hidden="true"
									>
										{#each linkPaths as link, i (i)}
											<line
												class="sn-link mp-link"
												data-link
												x1={link.x1}
												y1={link.y1}
												x2={link.x2}
												y2={link.y2}
												pathLength="1"
												style={`--i:${i}`}
											/>
										{/each}
									</svg>
								{/if}
							</div>
						{/key}
						<div class="mp-lanterns">
							{#each current.options as opt (opt)}
								<button
									class="sn-opt mp-lantern {opt}"
									class:good={correct && picked === opt}
									class:wrong={feedback === 'wrong' && picked === opt}
									type="button"
									data-answer={opt}
									disabled={feedback !== null}
									onclick={() => pick(opt)}
								>
									<i class="mp-flame" aria-hidden="true"></i>
									<span class="mp-lantern-label">{optionLabel(opt)}</span>
								</button>
							{/each}
						</div>
						{@render burst('mp')}
					</div>
				{/if}

				<p
					class="feedback sn-feedback {prefix}-feedback"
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
					<dt>Checked</dt>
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

	<section class="proto-tray" aria-label="Fruits in Same number">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused as countable piles in the stage and
				tray; all three iterations also reuse the shared realistic bunny <code>face.happy</code> — no
				new stickers, art keys or messages in this round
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

{#if iteration === 'B' && drag.active && drag.answer}
	<div
		class="tp-ghost"
		data-drag-ghost
		data-answer={drag.answer}
		style={`left:${drag.x}px;top:${drag.y}px;`}
		aria-hidden="true"
	>
		<span>{optionLabel(drag.answer)}</span>
	</div>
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
		max-width: 36rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.85rem;
		line-height: 1.38;
	}

	.sn-prompt {
		margin: 0 auto 0.3rem;
		text-align: center;
		font-size: 1.32rem;
		font-weight: 800;
		line-height: 1.25;
		color: #6b4218;
	}

	.sn-helper {
		box-sizing: border-box;
		display: block;
		max-width: 36rem;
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

	.sn-helper.good {
		background: #eef9ea;
		color: #2d6b32;
	}

	.sn-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		margin: 0.2rem 0 0.5rem;
		min-height: 1.2rem;
	}

	.sn-pip {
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

	.sn-pip.full {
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

	.sn-stage {
		position: relative;
		overflow: clip;
		isolation: isolate;
		border-radius: 1.15rem;
		border: 2px solid #efdcc0;
		user-select: none;
	}

	.sn-stage button {
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.sn-stage button:disabled {
		cursor: default;
	}

	/* ── Shared sparks & keyframes ────────────────────────────────────────── */
	.sn-burst {
		position: absolute;
		width: 0;
		height: 0;
		display: block;
		z-index: 9;
		pointer-events: none;
	}

	.sn-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.72rem;
		height: 0.72rem;
		margin: -0.36rem 0 0 -0.36rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff8cf, #ffd34d 55%, #f5a623);
		box-shadow: 0 0 0 2px #fff6d8;
		animation: sn-spark-burst 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	@keyframes sn-spark-burst {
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

	@keyframes sn-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.08);
		}
	}

	@keyframes sn-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(1.8rem);
		}
	}

	@keyframes sn-wobble {
		0%,
		100% {
			transform: rotate(0deg) translateX(0);
		}
		20% {
			transform: rotate(-4deg) translateX(-0.28rem);
		}
		45% {
			transform: rotate(4deg) translateX(0.26rem);
		}
		70% {
			transform: rotate(-2deg) translateX(-0.16rem);
		}
		88% {
			transform: rotate(1deg) translateX(0.1rem);
		}
	}

	@keyframes sn-bunny-hop {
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

	@keyframes sn-bunny-oops {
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

	@keyframes sn-leftover-bounce {
		from {
			transform: translateY(0) scale(1);
		}
		to {
			transform: translateY(-0.3rem) scale(1.08);
		}
	}

	@keyframes sn-link-draw {
		from {
			stroke-dashoffset: 1;
			opacity: 0.35;
		}
		to {
			stroke-dashoffset: 0;
			opacity: 1;
		}
	}

	/* ── Shared twin-plate building blocks ────────────────────────────────── */
	.sn-plates {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 0.6rem;
		padding: 0 0.35rem;
	}

	.sn-plate {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease,
			background 180ms ease;
	}

	.sn-fruit {
		position: relative;
		display: block;
		flex: none;
		border-radius: 50%;
		transition:
			transform 180ms ease,
			background 180ms ease,
			box-shadow 180ms ease;
	}

	.sn-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.sn-fruit.linked {
		background: radial-gradient(circle, rgba(255, 226, 140, 0.75) 0 46%, transparent 70%);
		box-shadow:
			0 0 0 2px rgba(245, 166, 35, 0.9),
			0 0 0.55rem rgba(255, 214, 110, 0.9);
	}

	.sn-fruit.linked::after {
		position: absolute;
		right: -0.18rem;
		top: -0.18rem;
		width: 1.02rem;
		height: 1.02rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		font-size: 0.62rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0 0 1.5px #fff;
		z-index: 2;
	}

	.gp-fruit.linked::after {
		content: '✓';
		background: #4f9f54;
		color: #ffffff;
	}

	.tp-fruit.linked::after {
		content: '♥';
		background: #e4574f;
		color: #ffffff;
		font-size: 0.56rem;
	}

	.mp-fruit.linked::after {
		content: '✦';
		background: #3d347a;
		color: #ffe27a;
		box-shadow:
			0 0 0 1.5px #ffe27a,
			0 0 0.45rem rgba(255, 226, 122, 0.9);
	}

	.sn-fruit.leftover {
		z-index: 2;
		background: radial-gradient(circle, rgba(255, 196, 150, 0.9) 0 46%, transparent 70%);
		box-shadow:
			0 0 0 2.5px #f08a3c,
			0 0 0.7rem rgba(245, 166, 35, 0.95);
		animation: sn-leftover-bounce 560ms ease-in-out infinite alternate;
	}

	.sn-links {
		position: absolute;
		left: 0;
		top: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
		pointer-events: none;
		z-index: 6;
	}

	.sn-link {
		stroke: #f5a623;
		stroke-width: 3.2;
		stroke-linecap: round;
		stroke-dasharray: 1;
		stroke-dashoffset: 0;
		filter: drop-shadow(0 1px 0 rgba(255, 255, 255, 0.75));
		animation: sn-link-draw 300ms ease-out both;
		animation-delay: calc(var(--i, 0) * 55ms);
	}

	/* ── Cloud base (A / B daytime, C night) ──────────────────────────────── */
	.gp-cloud,
	.tp-cloud {
		position: absolute;
		width: 5.2rem;
		height: 1.7rem;
		border-radius: 999px;
		background: #fffaf0;
		box-shadow: 0 0.25rem 0.5rem rgba(140, 130, 100, 0.18);
		z-index: 1;
		animation: sn-cloud-drift 9s ease-in-out infinite alternate;
	}

	.gp-cloud::before,
	.gp-cloud::after,
	.tp-cloud::before,
	.tp-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #fffaf0;
	}

	.gp-cloud::before,
	.tp-cloud::before {
		left: 0.8rem;
		top: -0.6rem;
		width: 2.1rem;
		height: 2.1rem;
	}

	.gp-cloud::after,
	.tp-cloud::after {
		left: 2.4rem;
		top: -0.9rem;
		width: 2.5rem;
		height: 2.5rem;
	}

	/* ── A — Golden afternoon picnic ──────────────────────────────────────── */
	.gp-stage {
		background: linear-gradient(180deg, #f8c45f 0%, #ffe0a0 36%, #fff3d2 54%, #f6ddb0 100%);
		padding: 0.6rem 0.6rem 0.75rem;
		min-height: 22rem;
	}

	.gp-sky {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(circle at 86% 10%, rgba(255, 250, 214, 0.85) 0, transparent 34%),
			linear-gradient(180deg, #f6bd55 0%, #ffdc96 36%, #fff2cf 54%, #f5d9a8 100%);
		z-index: 0;
	}

	.gp-sun {
		position: absolute;
		top: 0.6rem;
		right: 0.85rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff9d1 0%, #ffd34d 48%, #f5a623 100%);
		box-shadow:
			0 0 0 0.46rem rgba(255, 224, 130, 0.34),
			0 0 1.6rem rgba(255, 190, 70, 0.75);
		z-index: 1;
		animation: sn-sun-pulse 2.6s ease-in-out infinite;
	}

	.gp-sun::before {
		content: '';
		position: absolute;
		inset: -0.95rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 232, 150, 0.72) 0deg 9deg,
			transparent 9deg 30deg
		);
		-webkit-mask: radial-gradient(circle, transparent 53%, #000 55%);
		mask: radial-gradient(circle, transparent 53%, #000 55%);
		animation: gp-rays 16s linear infinite;
	}

	@keyframes gp-rays {
		to {
			transform: rotate(360deg);
		}
	}

	.gp-cloud.c1 {
		left: 32%;
		top: 0.55rem;
	}

	.gp-cloud.c2 {
		right: 20%;
		top: 1.85rem;
		width: 4.1rem;
		height: 1.35rem;
		animation-duration: 11s;
		animation-delay: 0.9s;
	}

	.gp-cloud.c2::before {
		left: 0.55rem;
		top: -0.45rem;
		width: 1.6rem;
		height: 1.6rem;
	}

	.gp-cloud.c2::after {
		left: 1.75rem;
		top: -0.68rem;
		width: 1.9rem;
		height: 1.9rem;
	}

	.gp-cloud.c3 {
		left: 55%;
		top: 2.35rem;
		width: 3.3rem;
		height: 1.15rem;
		opacity: 0.9;
		animation-duration: 12.5s;
		animation-delay: 0.4s;
	}

	.gp-cloud.c3::before {
		left: 0.45rem;
		top: -0.38rem;
		width: 1.3rem;
		height: 1.3rem;
	}

	.gp-cloud.c3::after {
		left: 1.4rem;
		top: -0.56rem;
		width: 1.55rem;
		height: 1.55rem;
	}

	.gp-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 1;
	}

	.gp-hill.back {
		left: -8%;
		top: 27%;
		width: 62%;
		height: 28%;
		background: #e9c56d;
	}

	.gp-hill.mid {
		right: -6%;
		top: 30%;
		width: 56%;
		height: 25%;
		background: #dcb257;
	}

	.gp-hill.front {
		left: 28%;
		top: 34%;
		width: 48%;
		height: 22%;
		background: #cfa44a;
	}

	.gp-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 43%;
		bottom: 0;
		background: linear-gradient(180deg, #cfd47a 0%, #b3c15e 45%, #96ab4b 100%);
		z-index: 1;
	}

	.gp-blanket {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 47%;
		bottom: 0.55rem;
		border-radius: 1.1rem;
		border: 2px solid rgba(255, 255, 255, 0.72);
		background:
			repeating-linear-gradient(90deg, rgba(228, 87, 79, 0.36) 0 1.1rem, transparent 1.1rem 2.2rem),
			repeating-linear-gradient(0deg, rgba(228, 87, 79, 0.28) 0 1.1rem, transparent 1.1rem 2.2rem),
			#fff6ea;
		box-shadow: 0 0.35rem 0.8rem rgba(90, 55, 20, 0.18);
		z-index: 1;
	}

	.gp-hamper {
		position: absolute;
		left: 5rem;
		top: 1.2rem;
		width: 3.3rem;
		height: 2.1rem;
		z-index: 2;
		border-radius: 0.35rem 0.35rem 0.7rem 0.7rem;
		border: 2px solid #a56d34;
		background:
			repeating-linear-gradient(
				45deg,
				#d9a45f 0 0.28rem,
				#c28a45 0.28rem 0.42rem,
				#e2b271 0.42rem 0.7rem
			),
			#d2a05c;
		box-shadow: 0 0.2rem 0 #8f5c2a;
	}

	.gp-hamper-lid {
		position: absolute;
		left: -0.2rem;
		right: -0.2rem;
		top: -0.45rem;
		height: 0.66rem;
		border-radius: 0.4rem;
		border: 2px solid #a56d34;
		background: linear-gradient(#e8bc7c, #c58e4c);
	}

	.gp-hamper-handle {
		position: absolute;
		left: 50%;
		top: -1.05rem;
		width: 1.45rem;
		height: 0.85rem;
		margin-left: -0.725rem;
		border: 0.22rem solid #a56d34;
		border-bottom: none;
		border-radius: 0.9rem 0.9rem 0 0;
		box-sizing: border-box;
	}

	.gp-hamper-weave {
		position: absolute;
		inset: 0.14rem;
		border-radius: 0.28rem 0.28rem 0.5rem 0.5rem;
		background: repeating-linear-gradient(
			0deg,
			rgba(120, 70, 25, 0.22) 0 0.2rem,
			transparent 0.2rem 0.52rem
		);
	}

	.gp-lemonade {
		position: absolute;
		right: 4.3rem;
		top: 1.35rem;
		width: 1.9rem;
		height: 2.5rem;
		z-index: 2;
		border-radius: 0.4rem 0.4rem 0.7rem 0.7rem;
		border: 2px solid #b98a3e;
		background: linear-gradient(180deg, rgba(255, 249, 210, 0.95), rgba(255, 214, 120, 0.92));
		box-shadow:
			0 0.2rem 0 #a5762f,
			inset 0 0.5rem 0 rgba(255, 255, 255, 0.5);
	}

	.gp-lemonade-lid {
		position: absolute;
		left: -0.12rem;
		right: -0.12rem;
		top: -0.36rem;
		height: 0.45rem;
		border-radius: 0.3rem;
		border: 2px solid #a56d34;
		background: linear-gradient(#e8bc7c, #c58e4c);
	}

	.gp-lemonade-straw {
		position: absolute;
		right: 0.38rem;
		top: -1.25rem;
		width: 0.22rem;
		height: 1.85rem;
		border-radius: 999px;
		background: #e4574f;
		transform: rotate(12deg);
		transform-origin: bottom center;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.5);
	}

	.gp-lemonade-lemon {
		position: absolute;
		left: -0.38rem;
		top: 0.85rem;
		width: 0.78rem;
		height: 0.78rem;
		border-radius: 50%;
		border: 2px solid #e0a92e;
		background: radial-gradient(circle at 40% 35%, #fff6b0, #ffd34d 60%, #f2c230 100%);
	}

	.gp-flowers {
		position: absolute;
		inset: 0;
		z-index: 2;
		pointer-events: none;
	}

	.gp-flower {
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
		box-shadow: 0 0 0 2px rgba(255, 250, 240, 0.55);
	}

	.gp-flower.f1 {
		left: 2%;
		bottom: 0.6rem;
	}

	.gp-flower.f2 {
		left: 11%;
		bottom: 0.35rem;
		background: radial-gradient(
			circle at 50% 50%,
			#ffd34d 0 28%,
			#fffaf0 29% 36%,
			#b9a7f0 37% 100%
		);
	}

	.gp-flower.f3 {
		left: 22%;
		bottom: 0.5rem;
		width: 0.8rem;
		height: 0.8rem;
		background: radial-gradient(
			circle at 50% 50%,
			#ffd34d 0 28%,
			#fffaf0 29% 36%,
			#ffd27a 37% 100%
		);
	}

	.gp-flower.f4 {
		right: 11%;
		bottom: 0.35rem;
		background: radial-gradient(
			circle at 50% 50%,
			#ffd34d 0 28%,
			#fffaf0 29% 36%,
			#ffd27a 37% 100%
		);
	}

	.gp-flower.f5 {
		right: 2%;
		bottom: 0.62rem;
	}

	.gp-butterfly,
	.tp-butterfly {
		position: absolute;
		width: 1.45rem;
		height: 0.95rem;
		z-index: 3;
		animation: flutter 1.9s ease-in-out infinite;
		pointer-events: none;
	}

	.gp-butterfly::before,
	.gp-butterfly::after,
	.tp-butterfly::before,
	.tp-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.76rem;
		height: 0.74rem;
		border: 2px solid #c47c12;
	}

	.gp-butterfly::before,
	.tp-butterfly::before {
		left: 0;
		border-radius: 70% 34% 62% 42% / 62% 42% 62% 42%;
		background: #ffd34d;
		transform-origin: 100% 50%;
	}

	.gp-butterfly::after,
	.tp-butterfly::after {
		right: 0;
		border-radius: 34% 70% 42% 62% / 42% 62% 42% 62%;
		background: #f7a8b8;
		transform-origin: 0 50%;
	}

	.gp-butterfly.b1 {
		left: 20%;
		top: 29%;
	}

	.gp-butterfly.b2 {
		right: 19%;
		top: 25%;
		animation-delay: 0.7s;
	}

	@keyframes flutter {
		0%,
		100% {
			transform: translateY(0) rotate(-6deg) scaleY(1);
		}
		50% {
			transform: translateY(-0.45rem) rotate(8deg) scaleY(0.72);
		}
	}

	.gp-bunny,
	.tp-bunny,
	.mp-bunny {
		position: absolute;
		z-index: 7;
		filter: drop-shadow(0 0.2rem 0.25rem rgba(60, 40, 20, 0.28));
	}

	.gp-bunny,
	.tp-bunny {
		left: 0.7rem;
		top: 0.5rem;
		width: 3.4rem;
		height: 3.4rem;
	}

	.gp-bunny :global(svg),
	.tp-bunny :global(svg),
	.mp-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gp-bunny.hop,
	.tp-bunny.hop,
	.mp-bunny.hop {
		animation: sn-bunny-hop 640ms ease;
	}

	.gp-bunny.oops,
	.tp-bunny.oops,
	.mp-bunny.oops {
		animation: sn-bunny-oops 520ms ease;
	}

	.gp-plates {
		margin-top: 4.05rem;
		gap: 0.6rem;
		padding: 0 0.35rem;
	}

	.gp-plate {
		gap: 0.28rem;
		min-height: 8.6rem;
		padding: 0.55rem 0.45rem;
		border-radius: 2rem;
		border: 3px solid #b37a3e;
		background: radial-gradient(ellipse at 50% 38%, #f8e0b4 0%, #e6bd7e 62%, #cf9a58 100%);
		box-shadow:
			inset 0 0 0 5px rgba(255, 246, 225, 0.42),
			0 0.4rem 0 #9c6530,
			0 0.6rem 0.9rem rgba(90, 55, 20, 0.22);
	}

	.gp-plate.good {
		border-color: #4f9f54;
		background: radial-gradient(ellipse at 50% 38%, #eef7d9 0%, #cfe6ac 62%, #b4d68c 100%);
		box-shadow:
			inset 0 0 0 5px rgba(244, 255, 236, 0.5),
			0 0 0 3px rgba(79, 159, 84, 0.28),
			0 0.4rem 0 #3f8f42,
			0 0.6rem 1rem rgba(63, 143, 66, 0.32);
	}

	.gp-fruit {
		width: 2.75rem;
		height: 2.75rem;
	}

	.gp-signs {
		position: relative;
		z-index: 4;
		display: flex;
		justify-content: center;
		gap: 0.7rem;
		padding: 0 0.5rem;
		margin-top: 0.9rem;
	}

	.gp-sign {
		flex: 1 1 0;
		max-width: 13rem;
		min-width: 0;
		min-height: 3.5rem;
		padding: 0.55rem 0.8rem;
		border-radius: 0.95rem;
		border: 3px solid #a86a2c;
		background: linear-gradient(#f8dfb0, #e6b876);
		box-shadow:
			0 5px 0 #96602a,
			0 8px 12px rgba(90, 55, 20, 0.18);
		color: #5b3414;
		font: inherit;
		font-weight: 800;
		font-size: 1.28rem;
		line-height: 1.15;
		cursor: pointer;
		transition:
			transform 140ms ease,
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease,
			box-shadow 160ms ease;
	}

	.gp-sign:hover:not(:disabled) {
		transform: translateY(-1px);
	}

	.gp-sign:active:not(:disabled) {
		transform: translateY(2px);
		box-shadow: 0 2px 0 #96602a;
	}

	.gp-sign.good {
		border-color: #4f9f54;
		background: linear-gradient(#e0f7da, #b2e7ac);
		color: #1f5e24;
		box-shadow:
			0 5px 0 #3f8f42,
			0 8px 12px rgba(63, 143, 66, 0.22);
	}

	.gp-sign.wrong {
		border-color: #c9433c;
		background: linear-gradient(#ffe1dc, #f4b0a9);
		color: #8f2722;
		box-shadow: 0 5px 0 #b93a34;
		animation: sn-wobble 420ms ease-in-out;
	}

	.gp-burst {
		left: 50%;
		top: 56%;
	}

	/* ── B — Bunny's garden tea party ─────────────────────────────────────── */
	.tp-stage {
		background: linear-gradient(180deg, #b6e1f8 0%, #e2f5ff 36%, #fff8e8 52%, #f8ead0 100%);
		padding: 0.55rem 0.45rem 0.75rem;
		min-height: 24rem;
	}

	.tp-sky {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(circle at 90% 8%, rgba(255, 250, 214, 0.8) 0, transparent 30%),
			linear-gradient(180deg, #aedcf6 0%, #dff4ff 36%, #fff8e8 52%, #f8ead0 100%);
		z-index: 0;
	}

	.tp-sun {
		position: absolute;
		top: 0.5rem;
		right: 0.65rem;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff8c9 0%, #ffd95e 50%, #f8b93c 100%);
		box-shadow:
			0 0 0 0.38rem rgba(255, 224, 130, 0.32),
			0 0 1.3rem rgba(255, 208, 90, 0.6);
		z-index: 1;
		animation: sn-sun-pulse 2.8s ease-in-out infinite;
	}

	.tp-cloud.c1 {
		left: 29%;
		top: 0.5rem;
	}

	.tp-cloud.c2 {
		left: 52%;
		top: 1.55rem;
		width: 3.8rem;
		height: 1.25rem;
		animation-duration: 11s;
		animation-delay: 0.8s;
	}

	.tp-cloud.c2::before {
		left: 0.5rem;
		top: -0.42rem;
		width: 1.5rem;
		height: 1.5rem;
	}

	.tp-cloud.c2::after {
		left: 1.6rem;
		top: -0.62rem;
		width: 1.75rem;
		height: 1.75rem;
	}

	.tp-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 1;
	}

	.tp-hill.back {
		left: -8%;
		top: 21%;
		width: 60%;
		height: 24%;
		background: #bfe3a8;
	}

	.tp-hill.front {
		right: -10%;
		top: 24%;
		width: 62%;
		height: 23%;
		background: #a7d88f;
	}

	.tp-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 32%;
		bottom: 0;
		background: linear-gradient(180deg, #b6e295 0%, #97d27b 45%, #7fc268 100%);
		z-index: 1;
	}

	.tp-cloth {
		position: absolute;
		left: 0;
		right: 0;
		top: 40%;
		bottom: 0;
		z-index: 1;
		border-top: 4px solid #58b3b1;
		background:
			radial-gradient(
					circle at 0.42rem 0.42rem,
					rgba(255, 255, 255, 0.92) 0 0.11rem,
					transparent 0.15rem
				)
				0 0 / 3.1rem 3.1rem,
			radial-gradient(
					circle at 0.3rem 0.3rem,
					rgba(47, 148, 150, 0.2) 0 0.09rem,
					transparent 0.13rem
				)
				1.5rem 1.4rem / 2.7rem 2.7rem,
			repeating-linear-gradient(
				90deg,
				rgba(47, 148, 150, 0.24) 0 1.05rem,
				transparent 1.05rem 2.1rem
			),
			repeating-linear-gradient(
				0deg,
				rgba(47, 148, 150, 0.2) 0 1.05rem,
				transparent 1.05rem 2.1rem
			),
			linear-gradient(180deg, #f8fdfb 0%, #e3f6f2 100%);
		box-shadow: inset 0 0.5rem 0.8rem rgba(255, 255, 255, 0.55);
	}

	.tp-cloth::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: -0.6rem;
		height: 0.62rem;
		background: radial-gradient(circle at 0.45rem 0.3rem, #58b3b1 0 0.3rem, transparent 0.34rem) 0
			0 / 0.9rem 0.62rem repeat-x;
	}

	.tp-bow {
		position: absolute;
		right: -0.42rem;
		top: 0.72rem;
		width: 1.1rem;
		height: 0.7rem;
		z-index: 3;
	}

	.tp-bow::before,
	.tp-bow::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.56rem;
		height: 0.7rem;
		background: #f48fb1;
		border: 2px solid #c2185b;
		border-radius: 70% 30% 60% 40% / 60% 50% 50% 50%;
	}

	.tp-bow::before {
		left: 0;
		transform: rotate(-18deg);
	}

	.tp-bow::after {
		right: 0;
		transform: rotate(18deg);
	}

	.tp-teapot {
		position: absolute;
		left: 5.1rem;
		top: 1.05rem;
		width: 3.3rem;
		height: 2.2rem;
		z-index: 3;
		border-radius: 1.1rem 1.1rem 1.5rem 1.5rem;
		border: 2.5px solid #2f8d8c;
		background: radial-gradient(circle at 35% 28%, #9fe3dd 0%, #4db3ae 48%, #2f8d8c 100%);
		box-shadow:
			0 0.22rem 0 #226b6a,
			0 0.35rem 0.5rem rgba(30, 70, 70, 0.2);
	}

	.tp-pot-handle {
		position: absolute;
		left: -0.72rem;
		top: 0.3rem;
		width: 0.95rem;
		height: 1.2rem;
		border: 2.5px solid #2f8d8c;
		border-radius: 50%;
		box-sizing: border-box;
	}

	.tp-pot-spout {
		position: absolute;
		right: -0.9rem;
		top: 0.42rem;
		width: 1.05rem;
		height: 0.62rem;
		background: linear-gradient(180deg, #6ec6c1, #2f8d8c);
		border: 2px solid #2f8d8c;
		border-radius: 0 0.55rem 0.55rem 0.2rem;
		transform: rotate(-18deg);
	}

	.tp-pot-lid {
		position: absolute;
		left: 50%;
		top: -0.48rem;
		width: 1.65rem;
		height: 0.52rem;
		margin-left: -0.825rem;
		border-radius: 0.5rem 0.5rem 0.2rem 0.2rem;
		border: 2.5px solid #2f8d8c;
		background: #6ec6c1;
	}

	.tp-pot-lid::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.36rem;
		width: 0.42rem;
		height: 0.42rem;
		margin-left: -0.21rem;
		border-radius: 50%;
		border: 2px solid #b9771f;
		background: #ffd66e;
	}

	.tp-steam {
		position: absolute;
		left: 50%;
		top: -1.75rem;
		width: 2.2rem;
		height: 1.6rem;
		margin-left: -1.1rem;
		pointer-events: none;
	}

	.tp-steam i,
	.tp-cup i {
		position: absolute;
		bottom: 0;
		width: 0.3rem;
		height: 0.9rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.9);
		filter: blur(1px);
		animation: tp-steam-rise 2.2s ease-in-out infinite;
	}

	.tp-steam i:nth-child(1) {
		left: 0.45rem;
	}

	.tp-steam i:nth-child(2) {
		left: 0.95rem;
		animation-delay: 0.5s;
		height: 1.1rem;
	}

	.tp-steam i:nth-child(3) {
		left: 1.45rem;
		animation-delay: 1s;
	}

	@keyframes tp-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.3rem) scaleY(0.6);
		}
		40% {
			opacity: 0.9;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.1rem) scaleY(1.15);
		}
	}

	.tp-hearts {
		position: absolute;
		left: 50%;
		top: -0.3rem;
		width: 0;
		height: 0;
		opacity: 0;
		pointer-events: none;
	}

	.tp-hearts i {
		position: absolute;
		font-style: normal;
		font-size: 0.9rem;
		line-height: 1;
		color: #f06292;
		text-shadow: 0 1px 0 #fff;
	}

	.tp-teapot.puff .tp-hearts {
		opacity: 1;
	}

	.tp-teapot.puff .tp-hearts i {
		animation: tp-heart-rise 820ms ease-out both;
	}

	.tp-hearts i:nth-child(1) {
		left: -1.15rem;
		--hx: -0.9rem;
	}

	.tp-hearts i:nth-child(2) {
		left: -0.2rem;
		--hx: 0.15rem;
		animation-delay: 90ms !important;
	}

	.tp-hearts i:nth-child(3) {
		left: 0.75rem;
		--hx: 0.95rem;
		animation-delay: 170ms !important;
	}

	@keyframes tp-heart-rise {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.5);
		}
		25% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--hx, 0), -2.1rem) scale(1.1);
		}
	}

	.tp-cup {
		position: absolute;
		width: 1.75rem;
		height: 1.25rem;
		z-index: 3;
		border-radius: 0.25rem 0.25rem 0.85rem 0.85rem;
		border: 2px solid #2f8d8c;
		background: linear-gradient(180deg, #fffdf7 0%, #d9f1ee 100%);
		box-shadow: 0 0.18rem 0 #9eccc8;
	}

	.tp-cup::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.42rem;
		width: 2.3rem;
		height: 0.42rem;
		margin-left: -1.15rem;
		border-radius: 50%;
		background: #e9f8f5;
		border: 2px solid #2f8d8c;
		box-shadow: 0 0.12rem 0 #9eccc8;
		z-index: -1;
	}

	.tp-cup::after {
		content: '';
		position: absolute;
		right: -0.58rem;
		top: 0.16rem;
		width: 0.56rem;
		height: 0.64rem;
		border: 2px solid #2f8d8c;
		border-left: none;
		border-radius: 0 50% 50% 0;
	}

	.tp-cup i {
		left: 50%;
		bottom: auto;
		top: -0.92rem;
		height: 0.62rem;
		margin-left: -0.15rem;
		animation-duration: 2.4s;
	}

	.tp-cup.c1 {
		left: 9.7rem;
		top: 2.35rem;
	}

	.tp-cup.c2 {
		left: 12.45rem;
		top: 1.95rem;
	}

	.tp-cup.c2 i {
		animation-delay: 0.7s;
	}

	.tp-treats {
		position: absolute;
		right: 3.3rem;
		top: 0.72rem;
		width: 4rem;
		height: 3.4rem;
		z-index: 3;
	}

	.tp-tier {
		position: absolute;
		left: 50%;
		height: 0.62rem;
		border-radius: 50%;
		border: 2px solid #3a7f80;
		background:
			radial-gradient(circle at 18% 46%, #f7a8b8 0 0.15rem, transparent 0.18rem),
			radial-gradient(circle at 46% 42%, #ffd66e 0 0.14rem, transparent 0.17rem),
			radial-gradient(circle at 74% 48%, #b9a7f0 0 0.15rem, transparent 0.18rem),
			linear-gradient(#f8fdfb, #d3eeea);
		background-size:
			1.15rem 100%,
			1.15rem 100%,
			1.15rem 100%,
			auto;
		transform: translateX(-50%);
	}

	.tp-tier.t1 {
		bottom: 0.55rem;
		width: 3.9rem;
	}

	.tp-tier.t2 {
		bottom: 1.45rem;
		width: 2.8rem;
	}

	.tp-tier.t3 {
		bottom: 2.3rem;
		width: 1.8rem;
	}

	.tp-standstem {
		position: absolute;
		left: 50%;
		bottom: 0.12rem;
		width: 0.45rem;
		height: 1.2rem;
		margin-left: -0.225rem;
		background: #9ed4cf;
		border: 2px solid #3a7f80;
		border-radius: 0.2rem;
	}

	.tp-standbase {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 2.4rem;
		height: 0.4rem;
		margin-left: -1.2rem;
		border-radius: 50%;
		background: #d3eeea;
		border: 2px solid #3a7f80;
	}

	.tp-flowers {
		position: absolute;
		inset: 0;
		z-index: 2;
		pointer-events: none;
	}

	.tp-flower {
		position: absolute;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(
			circle at 50% 50%,
			#ffd34d 0 28%,
			#fffaf0 29% 36%,
			#f7a8b8 37% 100%
		);
		box-shadow: 0 0 0 2px rgba(255, 250, 240, 0.6);
	}

	.tp-flower.f1 {
		left: 1.4%;
		top: 45.5%;
	}

	.tp-flower.f2 {
		left: 1.4%;
		bottom: 0.6rem;
		background: radial-gradient(
			circle at 50% 50%,
			#ffd34d 0 28%,
			#fffaf0 29% 36%,
			#b9a7f0 37% 100%
		);
	}

	.tp-flower.f3 {
		right: 1.4%;
		top: 46%;
		background: radial-gradient(
			circle at 50% 50%,
			#ffd34d 0 28%,
			#fffaf0 29% 36%,
			#ffd27a 37% 100%
		);
	}

	.tp-flower.f4 {
		right: 1.4%;
		bottom: 0.65rem;
	}

	.tp-butterfly.b1 {
		left: 47%;
		top: 0.55rem;
	}

	.tp-butterfly.b2 {
		left: 58%;
		top: 1.25rem;
		animation-delay: 0.6s;
		width: 1.2rem;
		height: 0.8rem;
	}

	.tp-butterfly.b2::before,
	.tp-butterfly.b2::after {
		width: 0.62rem;
		height: 0.62rem;
	}

	.tp-plates {
		margin-top: 4.4rem;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: center;
		gap: 0.5rem;
		padding: 0 0.25rem;
	}

	.tp-stand {
		gap: 0.26rem;
		min-height: 7.9rem;
		padding: 0.5rem 0.35rem;
		margin-bottom: 1.05rem;
		border-radius: 1.3rem;
		border: 3px solid #3a8687;
		background: radial-gradient(ellipse at 50% 34%, #ffffff 0%, #e9f8f5 55%, #cdebe7 100%);
		box-shadow:
			inset 0 0 0 4px rgba(255, 255, 255, 0.65),
			0 0.36rem 0 #2c6b6c,
			0 0.55rem 0.8rem rgba(25, 70, 70, 0.22);
	}

	.tp-stand::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.68rem;
		width: 1.5rem;
		height: 0.62rem;
		margin-left: -0.75rem;
		background: linear-gradient(#d9f1ee, #8ec9c5);
		border: 2px solid #2c6b6c;
		border-radius: 0 0 0.4rem 0.4rem;
		z-index: -1;
	}

	.tp-stand::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.95rem;
		width: 3rem;
		height: 0.42rem;
		margin-left: -1.5rem;
		border-radius: 50%;
		background: #d3eeea;
		border: 2px solid #2c6b6c;
		z-index: -1;
	}

	.tp-stand.good {
		border-color: #4f9f54;
		background: radial-gradient(ellipse at 50% 34%, #f6fdf3 0%, #d8f2d2 55%, #b7e4b0 100%);
		box-shadow:
			inset 0 0 0 4px rgba(244, 255, 236, 0.7),
			0 0 0 3px rgba(79, 159, 84, 0.28),
			0 0.36rem 0 #3f8f42,
			0 0.55rem 1rem rgba(63, 143, 66, 0.3);
	}

	.tp-fruit {
		width: 2.55rem;
		height: 2.55rem;
	}

	.tp-slot {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 3.9rem;
		height: 3.9rem;
		margin-bottom: 1.05rem;
		border-radius: 50%;
		border: 3px dashed #d99a2b;
		background: radial-gradient(circle at 40% 32%, #fffaf0 0%, #ffedc4 60%, #ffd98a 100%);
		box-shadow:
			inset 0 0 0 4px rgba(255, 255, 255, 0.55),
			0 0.22rem 0 #c98f2a;
		color: #8f5a1e;
		transition:
			transform 160ms ease,
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
		pointer-events: none;
	}

	.tp-slot-drop {
		display: block;
		width: 1rem;
		height: 1rem;
		border-radius: 50% 50% 50% 50% / 62% 62% 38% 38%;
		border: 2px solid #d99a2b;
		background: linear-gradient(180deg, #fff3b0, #f5a623);
	}

	.tp-slot-glyph {
		display: block;
		padding: 0 0.12rem;
		font-size: 0.68rem;
		font-weight: 800;
		line-height: 1.08;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.tp-slot.hot {
		border-style: solid;
		border-color: #e08a1e;
		background: radial-gradient(circle at 40% 32%, #fff3c4 0%, #ffd66e 60%, #f5a623 100%);
		box-shadow:
			inset 0 0 0 4px rgba(255, 250, 225, 0.7),
			0 0 0 5px rgba(245, 166, 35, 0.3),
			0 0 1.2rem rgba(245, 166, 35, 0.75);
		transform: scale(1.1);
	}

	.tp-slot.good {
		border-style: solid;
		border-color: #4f9f54;
		background: radial-gradient(circle at 40% 32%, #f2fcef 0%, #c6edbf 70%, #9fdc97 100%);
		color: #1f5e24;
		box-shadow:
			inset 0 0 0 4px rgba(255, 255, 255, 0.65),
			0 0 0 4px rgba(79, 159, 84, 0.25),
			0 0.22rem 0 #3f8f42;
		transform: scale(1.06);
	}

	.tp-slot.bad {
		border-style: solid;
		border-color: #c9433c;
		background: radial-gradient(circle at 40% 32%, #fff1ee 0%, #ffd3cd 70%, #f4b0a9 100%);
		color: #8f2722;
		box-shadow:
			inset 0 0 0 4px rgba(255, 255, 255, 0.6),
			0 0 0 4px rgba(201, 67, 60, 0.22),
			0 0.22rem 0 #b93a34;
		animation: sn-wobble 420ms ease-in-out;
	}

	.tp-token-tray {
		position: relative;
		z-index: 5;
		display: flex;
		justify-content: center;
		gap: 0.85rem;
		max-width: 24rem;
		margin: 0.75rem auto 0;
		padding: 0.55rem 0.65rem 0.6rem;
		border-radius: 1.2rem;
		border: 2px solid #3a8687;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(47, 148, 150, 0.12) 0 0.6rem,
				transparent 0.6rem 1.2rem
			),
			linear-gradient(180deg, #fffdf7, #e8f7f4);
		box-shadow:
			0 0.28rem 0 #2c6b6c,
			0 0.45rem 0.7rem rgba(25, 70, 70, 0.18);
	}

	.tp-token {
		position: relative;
		flex: 1 1 0;
		max-width: 11rem;
		min-width: 5.6rem;
		min-height: 3.4rem;
		padding: 0.4rem 1rem;
		border-radius: 1.3rem;
		border: 3px solid #b9771f;
		background: radial-gradient(circle at 32% 26%, #fff3c4 0%, #ffd66e 42%, #f5b035 100%);
		box-shadow:
			0 0.32rem 0 #9a5f16,
			0 0.5rem 0.7rem rgba(120, 80, 20, 0.22),
			inset 0 0 0 3px rgba(255, 248, 220, 0.55);
		color: #5b3414;
		font: inherit;
		font-weight: 800;
		font-size: 1.22rem;
		line-height: 1.15;
		cursor: grab;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		transition:
			transform 140ms ease,
			opacity 140ms ease,
			filter 160ms ease,
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			color 160ms ease;
	}

	.tp-token::before {
		content: '';
		position: absolute;
		left: 0.55rem;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		margin-top: -0.25rem;
		border-radius: 50%;
		background: #fff7d6;
		box-shadow: 0 0 0 2px rgba(185, 119, 31, 0.5);
	}

	.tp-token:hover:not(:disabled) {
		transform: translateY(-1px);
	}

	.tp-token:active:not(:disabled) {
		cursor: grabbing;
		transform: translateY(2px);
		box-shadow: 0 0.1rem 0 #9a5f16;
	}

	.tp-token.dragging {
		opacity: 0.32;
		filter: saturate(0.4);
		border-style: dashed;
		box-shadow: none;
		transform: none;
		cursor: grabbing;
	}

	.tp-token.good {
		border-color: #4f9f54;
		background: radial-gradient(circle at 32% 26%, #f2fcef 0%, #c6edbf 48%, #9fdc97 100%);
		color: #1f5e24;
		box-shadow:
			0 0.32rem 0 #3f8f42,
			0 0.5rem 0.8rem rgba(63, 143, 66, 0.25),
			inset 0 0 0 3px rgba(240, 255, 236, 0.6);
	}

	.tp-token.wrong {
		border-color: #c9433c;
		background: linear-gradient(#ffe1dc, #f4b0a9);
		color: #8f2722;
		box-shadow: 0 0.32rem 0 #b93a34;
		animation: sn-wobble 420ms ease-in-out;
	}

	.tp-ghost {
		position: fixed;
		z-index: 80;
		pointer-events: none;
		min-width: 6.2rem;
		padding: 0.55rem 1.1rem;
		border-radius: 1.3rem;
		border: 3px solid #b9771f;
		background: radial-gradient(circle at 32% 26%, #fff3c4 0%, #ffd66e 42%, #f5b035 100%);
		box-shadow:
			0 0.45rem 0 #9a5f16,
			0 0.7rem 1.1rem rgba(90, 55, 10, 0.3);
		color: #5b3414;
		font-weight: 800;
		font-size: 1.2rem;
		line-height: 1.15;
		text-align: center;
		transform: translate(-50%, -50%) rotate(-7deg);
	}

	.tp-ghost span {
		display: block;
	}

	.tp-burst {
		left: 50%;
		top: 52%;
	}

	/* ── C — Moonlit lantern picnic ───────────────────────────────────────── */
	.mp-stage {
		background: linear-gradient(180deg, #191440 0%, #2c2263 36%, #4a3884 58%, #3a2c72 100%);
		border-color: #3b3380;
		padding: 0.55rem 0.6rem 0.75rem;
		min-height: 22rem;
	}

	.mp-sky {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(circle at 84% 10%, rgba(255, 214, 120, 0.22) 0, transparent 32%),
			linear-gradient(180deg, #191440 0%, #2c2263 36%, #4a3884 58%, #3a2c72 100%);
		z-index: 0;
	}

	.mp-moon {
		position: absolute;
		top: 0.6rem;
		right: 1.1rem;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fffbe0 0%, #ffe9a0 55%, #f5cf6b 100%);
		box-shadow:
			0 0 0 0.35rem rgba(255, 232, 160, 0.16),
			0 0 1.5rem rgba(255, 226, 140, 0.65);
		z-index: 1;
	}

	.mp-moon::after {
		content: '';
		position: absolute;
		left: 0.55rem;
		top: 0.12rem;
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 50%;
		background: #221a52;
		box-shadow: 0 0 0.4rem rgba(34, 26, 82, 0.6);
	}

	.mp-stars {
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
	}

	.mp-star {
		position: absolute;
		width: 0.55rem;
		height: 0.55rem;
		background: #fff2b8;
		clip-path: polygon(50% 0%, 61% 38%, 100% 50%, 61% 62%, 50% 100%, 39% 62%, 0% 50%, 39% 38%);
		filter: drop-shadow(0 0 0.22rem rgba(255, 240, 170, 0.8));
		animation: mp-twinkle 1.9s ease-in-out infinite alternate;
	}

	.mp-star.s1 {
		left: 6%;
		top: 5%;
	}

	.mp-star.s2 {
		left: 17%;
		top: 11%;
		animation-delay: 0.3s;
	}

	.mp-star.s3 {
		left: 29%;
		top: 4%;
		animation-delay: 0.7s;
		animation-duration: 2.4s;
	}

	.mp-star.s4 {
		left: 42%;
		top: 9%;
		animation-delay: 0.15s;
	}

	.mp-star.s5 {
		left: 55%;
		top: 3%;
		animation-delay: 0.5s;
	}

	.mp-star.s6 {
		left: 66%;
		top: 8%;
		animation-delay: 0.9s;
		animation-duration: 2.6s;
	}

	.mp-star.s7 {
		left: 23%;
		top: 17%;
		width: 0.42rem;
		height: 0.42rem;
		animation-delay: 0.4s;
	}

	.mp-star.s8 {
		left: 61%;
		top: 17%;
		width: 0.42rem;
		height: 0.42rem;
		animation-delay: 0.8s;
	}

	.mp-star.s9 {
		left: 90%;
		top: 4%;
		animation-delay: 0.2s;
	}

	.mp-star.s10 {
		left: 46%;
		top: 16%;
		width: 0.4rem;
		height: 0.4rem;
		animation-delay: 0.6s;
	}

	@keyframes mp-twinkle {
		from {
			opacity: 0.35;
			transform: scale(0.82);
		}
		to {
			opacity: 1;
			transform: scale(1.12);
		}
	}

	.mp-cloud {
		position: absolute;
		height: 1.5rem;
		border-radius: 999px;
		background: rgba(150, 136, 214, 0.38);
		filter: blur(2px);
		z-index: 1;
		animation: sn-cloud-drift 14s ease-in-out infinite alternate;
	}

	.mp-cloud::before,
	.mp-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: rgba(150, 136, 214, 0.38);
	}

	.mp-cloud::before {
		left: 0.7rem;
		top: -0.5rem;
		width: 1.8rem;
		height: 1.8rem;
	}

	.mp-cloud::after {
		left: 2rem;
		top: -0.75rem;
		width: 2.1rem;
		height: 2.1rem;
	}

	.mp-cloud.c1 {
		left: 27%;
		top: 3.1rem;
		width: 4.8rem;
	}

	.mp-cloud.c2 {
		right: 20%;
		top: 4.4rem;
		width: 4.2rem;
		height: 1.3rem;
		animation-duration: 17s;
		animation-delay: 1.1s;
	}

	.mp-cloud.c3 {
		left: 4%;
		top: 5.4rem;
		width: 3.4rem;
		height: 1.1rem;
		opacity: 0.55;
		animation-duration: 19s;
		animation-delay: 0.5s;
	}

	.mp-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 1;
	}

	.mp-hill.back {
		left: -8%;
		top: 30%;
		width: 62%;
		height: 26%;
		background: #2b2460;
	}

	.mp-hill.front {
		right: -10%;
		top: 33%;
		width: 66%;
		height: 24%;
		background: #231d52;
	}

	.mp-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 44%;
		bottom: 0;
		background: linear-gradient(180deg, #2d4270 0%, #1f3157 55%, #182646 100%);
		z-index: 1;
	}

	.mp-blanket {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 48%;
		bottom: 0.55rem;
		border-radius: 1.1rem;
		border: 2px solid rgba(190, 200, 255, 0.5);
		background:
			repeating-linear-gradient(
				90deg,
				rgba(140, 150, 255, 0.28) 0 1.1rem,
				transparent 1.1rem 2.2rem
			),
			repeating-linear-gradient(
				0deg,
				rgba(140, 150, 255, 0.22) 0 1.1rem,
				transparent 1.1rem 2.2rem
			),
			#2d2c6c;
		box-shadow:
			0 0.35rem 0.9rem rgba(5, 5, 25, 0.45),
			inset 0 0 1.4rem rgba(120, 130, 255, 0.18);
		z-index: 1;
	}

	.mp-hamper {
		position: absolute;
		left: 3.9rem;
		top: 2.25rem;
		width: 2.7rem;
		height: 1.7rem;
		z-index: 2;
		border-radius: 0.3rem 0.3rem 0.6rem 0.6rem;
		border: 2px solid #4b3a66;
		background:
			repeating-linear-gradient(
				45deg,
				#8f7bc0 0 0.24rem,
				#6f5ca0 0.24rem 0.36rem,
				#9d88cc 0.36rem 0.6rem
			),
			#7d68ae;
		box-shadow: 0 0.18rem 0 #3a2c5c;
	}

	.mp-hamper-lid {
		position: absolute;
		left: -0.2rem;
		right: -0.2rem;
		top: -0.4rem;
		height: 0.56rem;
		border-radius: 0.35rem;
		border: 2px solid #4b3a66;
		background: linear-gradient(#9d88cc, #6f5ca0);
	}

	.mp-hamper-handle {
		position: absolute;
		left: 50%;
		top: -0.92rem;
		width: 1.25rem;
		height: 0.74rem;
		margin-left: -0.625rem;
		border: 0.2rem solid #4b3a66;
		border-bottom: none;
		border-radius: 0.8rem 0.8rem 0 0;
		box-sizing: border-box;
	}

	.mp-hamper-weave {
		position: absolute;
		inset: 0.12rem;
		border-radius: 0.24rem 0.24rem 0.44rem 0.44rem;
		background: repeating-linear-gradient(
			0deg,
			rgba(20, 14, 50, 0.3) 0 0.18rem,
			transparent 0.18rem 0.46rem
		);
	}

	.mp-lantern-string {
		position: absolute;
		left: 18%;
		right: 4%;
		top: 0.28rem;
		height: 2.9rem;
		z-index: 3;
		pointer-events: none;
	}

	.mp-string {
		position: absolute;
		left: 0;
		top: 0;
		width: 100%;
		height: 1.5rem;
		overflow: visible;
	}

	.mp-hang {
		position: absolute;
		width: 0.95rem;
		height: 1.2rem;
		transform: translateX(-50%);
		border-radius: 0.42rem 0.42rem 0.5rem 0.5rem;
		border: 1.5px solid #b9771f;
		background: radial-gradient(circle at 50% 38%, #fff6c2 0%, #ffc857 48%, #ef8f2e 100%);
		box-shadow:
			0 0 0 0.2rem rgba(255, 200, 90, 0.22),
			0 0 0.75rem rgba(255, 190, 80, 0.85);
		animation: mp-lantern-glow 2.1s ease-in-out infinite alternate;
	}

	.mp-hang::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.24rem;
		width: 0.5rem;
		height: 0.22rem;
		margin-left: -0.25rem;
		border-radius: 0.15rem;
		background: #8a5a2c;
	}

	.mp-hang::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.26rem;
		width: 0.16rem;
		height: 0.28rem;
		margin-left: -0.08rem;
		border-radius: 0 0 0.12rem 0.12rem;
		background: #f5c84d;
	}

	.mp-hang.l1 {
		left: 19%;
		top: 0.35rem;
	}

	.mp-hang.l2 {
		left: 37%;
		top: 1.05rem;
		animation-delay: 0.3s;
	}

	.mp-hang.l3 {
		left: 55%;
		top: 1.45rem;
		animation-delay: 0.6s;
		animation-duration: 1.8s;
	}

	.mp-hang.l4 {
		left: 73%;
		top: 1.05rem;
		animation-delay: 0.2s;
	}

	.mp-hang.l5 {
		left: 91%;
		top: 0.35rem;
		animation-delay: 0.5s;
		animation-duration: 2.4s;
	}

	@keyframes mp-lantern-glow {
		from {
			filter: brightness(0.92);
			opacity: 0.86;
		}
		to {
			filter: brightness(1.12);
			opacity: 1;
		}
	}

	.mp-fireflies {
		position: absolute;
		inset: 0;
		z-index: 3;
		pointer-events: none;
	}

	.mp-firefly {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fffbd0 0%, #ffe66d 55%, #d9c23a 100%);
		box-shadow: 0 0 0.5rem 0.18rem rgba(255, 236, 120, 0.75);
		transition:
			left 420ms ease-out,
			top 420ms ease-out,
			opacity 420ms ease-out;
		animation: mp-firefly-float 2.8s ease-in-out infinite alternate;
	}

	.mp-firefly.f2 {
		animation-delay: 0.5s;
	}

	.mp-firefly.f3 {
		animation-delay: 1.1s;
	}

	.mp-firefly.f4 {
		animation-delay: 0.8s;
	}

	.mp-firefly.f5 {
		animation-delay: 0.3s;
	}

	.mp-firefly.f6 {
		animation-delay: 1.4s;
	}

	@keyframes mp-firefly-float {
		from {
			transform: translate(0, 0);
			opacity: 0.55;
		}
		to {
			transform: translate(0.3rem, -0.35rem);
			opacity: 1;
		}
	}

	.mp-bunny {
		left: 0.7rem;
		top: 0.55rem;
		width: 3.2rem;
		height: 3.2rem;
		z-index: 6;
	}

	.mp-scarf {
		position: absolute;
		left: 18%;
		right: 12%;
		bottom: 6%;
		height: 0.52rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #e4574f, #f5a623);
		box-shadow: 0 0.1rem 0.2rem rgba(0, 0, 0, 0.3);
		transform: rotate(-3deg);
		z-index: 2;
	}

	.mp-scarf::after {
		content: '';
		position: absolute;
		right: 0.12rem;
		top: 0.32rem;
		width: 0.44rem;
		height: 0.82rem;
		border-radius: 0.2rem;
		background: #e4574f;
		transform: rotate(-16deg);
		transform-origin: top right;
	}

	.mp-plates {
		margin-top: 4.35rem;
		gap: 0.6rem;
		padding: 0 0.35rem;
	}

	.mp-plate {
		gap: 0.28rem;
		min-height: 8.6rem;
		padding: 0.55rem 0.45rem;
		border-radius: 2rem;
		border: 3px solid #b9a8e8;
		background: radial-gradient(ellipse at 50% 38%, #7a72c4 0%, #5a529f 60%, #423b80 100%);
		box-shadow:
			inset 0 0 0 5px rgba(214, 208, 255, 0.2),
			0 0 1rem rgba(255, 214, 120, 0.32),
			0 0.4rem 0 #2c2760,
			0 0.6rem 0.9rem rgba(8, 6, 28, 0.5);
	}

	.mp-plate.good {
		border-color: #8fe08a;
		background: radial-gradient(ellipse at 50% 38%, #7f9fbf 0%, #5d7fa5 60%, #42618a 100%);
		box-shadow:
			inset 0 0 0 5px rgba(214, 246, 206, 0.25),
			0 0 0 3px rgba(143, 224, 138, 0.35),
			0 0 1.3rem rgba(255, 226, 122, 0.7),
			0 0.4rem 0 #3f8f42,
			0 0.6rem 1rem rgba(63, 143, 66, 0.35);
	}

	.mp-fruit {
		width: 2.7rem;
		height: 2.7rem;
	}

	.mp-fruit.linked {
		background: radial-gradient(circle, rgba(255, 226, 140, 0.6) 0 46%, transparent 70%);
		box-shadow:
			0 0 0 2px rgba(255, 214, 110, 0.95),
			0 0 0.65rem rgba(255, 206, 90, 0.95);
	}

	.mp-fruit.leftover {
		background: radial-gradient(circle, rgba(255, 160, 130, 0.92) 0 46%, transparent 70%);
		box-shadow:
			0 0 0 2.5px #f08a3c,
			0 0 0.8rem rgba(255, 130, 95, 0.95);
		animation: mp-coral-flicker 430ms ease-in-out infinite alternate;
	}

	@keyframes mp-coral-flicker {
		from {
			filter: brightness(1);
			opacity: 0.9;
		}
		to {
			filter: brightness(1.24);
			opacity: 1;
		}
	}

	.mp-link {
		stroke: #ffd66e;
		filter: drop-shadow(0 0 3px rgba(255, 214, 110, 0.95));
		animation-delay: calc(var(--i, 0) * 60ms);
	}

	.mp-lanterns {
		position: relative;
		z-index: 4;
		display: flex;
		justify-content: center;
		gap: 0.75rem;
		padding: 0 0.5rem;
		margin-top: 0.95rem;
	}

	.mp-lantern {
		position: relative;
		flex: 1 1 0;
		max-width: 13rem;
		min-width: 0;
		min-height: 3.9rem;
		padding: 0.78rem 0.6rem 0.45rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.1rem;
		border-radius: 1.15rem 1.15rem 1.35rem 1.35rem;
		border: 3px solid #f0b13e;
		background: linear-gradient(180deg, #fff0b8 0%, #ffd66e 45%, #f5a623 100%);
		box-shadow:
			0 0 0 0.2rem rgba(255, 214, 110, 0.22),
			0 0 1.05rem rgba(255, 196, 80, 0.55),
			0 0.34rem 0 #b9771f,
			0 0.5rem 0.7rem rgba(10, 8, 30, 0.35);
		color: #5b3414;
		font: inherit;
		font-weight: 800;
		font-size: 1.2rem;
		line-height: 1.12;
		cursor: pointer;
		transition:
			transform 140ms ease,
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease,
			box-shadow 160ms ease;
	}

	.mp-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.5rem;
		width: 2.5rem;
		height: 0.42rem;
		margin-left: -1.25rem;
		border-radius: 0.3rem;
		border: 2px solid #b9771f;
		background: linear-gradient(#f5c35a, #d99a2b);
	}

	.mp-flame {
		display: block;
		width: 0.62rem;
		height: 0.86rem;
		border-radius: 50% 50% 50% 50% / 64% 64% 36% 36%;
		background: radial-gradient(circle at 50% 62%, #fffbe0 0%, #ffd34d 45%, #f08a2e 100%);
		box-shadow: 0 0 0.4rem rgba(255, 190, 80, 0.9);
		animation: mp-flame-flicker 1.1s ease-in-out infinite alternate;
	}

	.mp-lantern-label {
		display: block;
	}

	@keyframes mp-flame-flicker {
		from {
			transform: scale(0.9) rotate(-3deg);
			opacity: 0.85;
		}
		to {
			transform: scale(1.08) rotate(3deg);
			opacity: 1;
		}
	}

	.mp-lantern:hover:not(:disabled) {
		transform: translateY(-1px);
	}

	.mp-lantern.good {
		border-color: #4f9f54;
		background: linear-gradient(180deg, #eefbe9 0%, #c6edbf 48%, #9fdc97 100%);
		color: #1f5e24;
		box-shadow:
			0 0 0 0.2rem rgba(143, 224, 138, 0.28),
			0 0 1.15rem rgba(255, 226, 122, 0.75),
			0 0.34rem 0 #3f8f42,
			0 0.5rem 0.7rem rgba(10, 8, 30, 0.3);
	}

	.mp-lantern.good .mp-flame {
		background: radial-gradient(circle at 50% 62%, #ffffff 0%, #d9f7c4 45%, #7fd08a 100%);
		box-shadow: 0 0 0.4rem rgba(160, 232, 150, 0.9);
	}

	.mp-lantern.wrong {
		border-color: #c9433c;
		background: linear-gradient(#ffe1dc, #f4b0a9);
		color: #8f2722;
		box-shadow:
			0 0.34rem 0 #b93a34,
			0 0 0 0.2rem rgba(201, 67, 60, 0.22);
		animation: sn-wobble 420ms ease-in-out;
	}

	.mp-lantern.wrong .mp-flame {
		background: radial-gradient(circle at 50% 62%, #fff1ee 0%, #ffb3a8 50%, #e4574f 100%);
		box-shadow: 0 0 0.35rem rgba(228, 87, 79, 0.7);
	}

	.mp-burst {
		left: 50%;
		top: 55%;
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
		min-width: 0;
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
		overflow-wrap: anywhere;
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
	.sn-opt:focus-visible {
		outline: 4px solid var(--sky, #5aa9e6);
		outline-offset: 3px;
	}

	/* ── Done card ────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		text-align: center;
		padding: 1rem 0.5rem 1rem;
	}

	.sn-win-art {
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

	.sn-win-cue {
		display: grid;
		place-items: center;
		width: 4.35rem;
		height: 4.35rem;
		min-width: 0;
		overflow: hidden;
	}

	.sn-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.sn-win-stars {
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

		.sn-prompt {
			font-size: 1.14rem;
			margin-bottom: 0.25rem;
		}

		.sn-helper {
			font-size: 0.78rem;
			padding: 0.3rem 0.6rem;
		}

		.feedback {
			font-size: 1.2rem;
		}

		.sn-pip {
			width: 0.95rem;
			height: 0.95rem;
		}

		/* A mobile */
		.gp-stage {
			padding: 0.5rem 0.35rem 0.65rem;
			min-height: 19rem;
		}

		.gp-sun {
			top: 0.45rem;
			right: 0.55rem;
			width: 2.15rem;
			height: 2.15rem;
		}

		.gp-cloud.c1 {
			left: 31%;
			top: 0.5rem;
		}

		.gp-cloud.c2 {
			right: 19%;
			top: 1.5rem;
		}

		.gp-cloud.c3 {
			left: 56%;
			top: 2.1rem;
		}

		.gp-bunny,
		.tp-bunny {
			left: 0.5rem;
			top: 0.45rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.gp-hamper {
			left: 3.9rem;
			top: 1.05rem;
			width: 2.8rem;
			height: 1.9rem;
		}

		.gp-hamper-handle {
			top: -0.9rem;
			width: 1.25rem;
			height: 0.78rem;
			margin-left: -0.625rem;
		}

		.gp-lemonade {
			right: 3.1rem;
			top: 1.2rem;
			width: 1.6rem;
			height: 2.1rem;
		}

		.gp-lemonade-straw {
			top: -0.95rem;
			height: 1.4rem;
		}

		.gp-plates {
			margin-top: 3.6rem;
			gap: 0.42rem;
			padding: 0 0.15rem;
		}

		.gp-plate {
			min-height: 7.4rem;
			padding: 0.45rem 0.3rem;
			gap: 0.16rem;
			border-radius: 1.55rem;
		}

		.gp-fruit {
			width: 2.3rem;
			height: 2.3rem;
		}

		.gp-signs {
			gap: 0.55rem;
			padding: 0 0.15rem;
			margin-top: 0.75rem;
		}

		.gp-sign {
			min-height: 3.3rem;
			font-size: 1.12rem;
			padding: 0.45rem 0.5rem;
			border-radius: 0.85rem;
		}

		.gp-burst {
			top: 55%;
		}

		.gp-flower {
			width: 0.8rem;
			height: 0.8rem;
		}

		/* B mobile */
		.tp-stage {
			padding: 0.45rem 0.3rem 0.65rem;
			min-height: 23rem;
		}

		.tp-sun {
			top: 0.4rem;
			right: 0.55rem;
			width: 2.05rem;
			height: 2.05rem;
		}

		.tp-cloud.c1 {
			left: 29%;
			top: 0.5rem;
		}

		.tp-cloud.c2 {
			left: 50%;
			top: 1.3rem;
		}

		.tp-bunny {
			left: 0.35rem;
			top: 0.4rem;
			width: 2.95rem;
			height: 2.95rem;
		}

		.tp-bow {
			right: -0.4rem;
			top: 0.58rem;
			transform: scale(0.85);
		}

		.tp-teapot {
			left: 3.5rem;
			top: 0.9rem;
			width: 2.6rem;
			height: 1.8rem;
		}

		.tp-pot-handle {
			left: -0.55rem;
			top: 0.25rem;
			width: 0.75rem;
			height: 0.95rem;
		}

		.tp-pot-spout {
			right: -0.68rem;
			top: 0.36rem;
			width: 0.8rem;
			height: 0.5rem;
		}

		.tp-pot-lid {
			top: -0.42rem;
			width: 1.3rem;
			height: 0.46rem;
			margin-left: -0.65rem;
		}

		.tp-steam {
			top: -1.3rem;
			transform: scale(0.85);
		}

		.tp-cup {
			transform: scale(0.82);
			transform-origin: top left;
		}

		.tp-cup.c1 {
			left: 6.75rem;
			top: 1.95rem;
		}

		.tp-cup.c2 {
			left: 8.55rem;
			top: 1.65rem;
		}

		.tp-treats {
			right: 3.1rem;
			top: 0.62rem;
			transform: scale(0.8);
			transform-origin: top right;
		}

		.tp-plates {
			margin-top: 3.65rem;
			gap: 0.3rem;
			padding: 0 0.1rem;
		}

		.tp-stand {
			gap: 0.1rem;
			min-height: 6.8rem;
			padding: 0.4rem 0.18rem;
			margin-bottom: 0.95rem;
			border-width: 2px;
			border-radius: 1rem;
			box-shadow:
				inset 0 0 0 3px rgba(255, 255, 255, 0.65),
				0 0.28rem 0 #2c6b6c,
				0 0.4rem 0.6rem rgba(25, 70, 70, 0.2);
		}

		.tp-stand::before {
			bottom: -0.52rem;
			width: 1.1rem;
			height: 0.48rem;
			margin-left: -0.55rem;
		}

		.tp-stand::after {
			bottom: -0.78rem;
			width: 2.3rem;
			height: 0.34rem;
			margin-left: -1.15rem;
		}

		.tp-fruit {
			width: 1.95rem;
			height: 1.95rem;
		}

		.tp-fruit.linked::after {
			right: -0.14rem;
			top: -0.14rem;
			width: 0.85rem;
			height: 0.85rem;
			font-size: 0.5rem;
		}

		.tp-slot {
			width: 3.1rem;
			height: 3.1rem;
			margin-bottom: 0.95rem;
			border-width: 2px;
			box-shadow:
				inset 0 0 0 3px rgba(255, 255, 255, 0.55),
				0 0.18rem 0 #c98f2a;
		}

		.tp-slot-glyph {
			padding: 0 0.08rem;
			font-size: 0.56rem;
		}

		.tp-slot-drop {
			width: 0.8rem;
			height: 0.8rem;
		}

		.tp-token-tray {
			gap: 0.5rem;
			margin-top: 0.55rem;
			padding: 0.45rem 0.45rem 0.5rem;
			max-width: none;
			border-radius: 1rem;
		}

		.tp-token {
			min-width: 0;
			min-height: 3.25rem;
			padding: 0.35rem 0.6rem;
			border-radius: 1.05rem;
			font-size: 1.08rem;
		}

		.tp-token::before {
			left: 0.35rem;
			width: 0.4rem;
			height: 0.4rem;
			margin-top: -0.2rem;
		}

		.tp-burst {
			top: 50%;
		}

		/* C mobile */
		.mp-stage {
			padding: 0.5rem 0.35rem 0.65rem;
			min-height: 19.5rem;
		}

		.mp-moon {
			top: 0.5rem;
			right: 0.65rem;
			width: 1.9rem;
			height: 1.9rem;
		}

		.mp-moon::after {
			left: 0.45rem;
			top: 0.1rem;
			width: 1.5rem;
			height: 1.5rem;
		}

		.mp-star {
			width: 0.45rem;
			height: 0.45rem;
		}

		.mp-star.s7,
		.mp-star.s8 {
			width: 0.34rem;
			height: 0.34rem;
		}

		.mp-star.s10 {
			width: 0.32rem;
			height: 0.32rem;
		}

		.mp-lantern-string {
			top: 0.2rem;
			height: 2.4rem;
		}

		.mp-hang {
			width: 0.8rem;
			height: 1.02rem;
		}

		.mp-hang.l1 {
			top: 0.3rem;
		}

		.mp-hang.l2 {
			top: 0.9rem;
		}

		.mp-hang.l3 {
			top: 1.25rem;
		}

		.mp-hang.l4 {
			top: 0.9rem;
		}

		.mp-hang.l5 {
			top: 0.3rem;
		}

		.mp-cloud.c1 {
			left: 24%;
			top: 3rem;
		}

		.mp-cloud.c2 {
			right: 16%;
			top: 4rem;
		}

		.mp-bunny {
			left: 0.45rem;
			top: 0.45rem;
			width: 3rem;
			height: 3rem;
		}

		.mp-hamper {
			left: 3.55rem;
			top: 2.05rem;
			width: 2.3rem;
			height: 1.55rem;
		}

		.mp-hamper-handle {
			top: -0.82rem;
			width: 1.1rem;
			height: 0.68rem;
			margin-left: -0.55rem;
		}

		.mp-plates {
			margin-top: 4.25rem;
			gap: 0.42rem;
			padding: 0 0.15rem;
		}

		.mp-plate {
			min-height: 7.4rem;
			padding: 0.45rem 0.3rem;
			gap: 0.16rem;
			border-width: 2.5px;
			border-radius: 1.55rem;
		}

		.mp-fruit {
			width: 2.25rem;
			height: 2.25rem;
		}

		.mp-lanterns {
			gap: 0.55rem;
			padding: 0 0.15rem;
			margin-top: 0.9rem;
		}

		.mp-lantern {
			min-height: 3.7rem;
			padding: 0.66rem 0.4rem 0.4rem;
			border-radius: 1rem 1rem 1.2rem 1.2rem;
			font-size: 1.08rem;
		}

		.mp-lantern::before {
			top: -0.44rem;
			width: 2rem;
			height: 0.36rem;
			margin-left: -1rem;
		}

		.mp-flame {
			width: 0.52rem;
			height: 0.72rem;
		}

		.mp-burst {
			top: 54%;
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

		.sn-burst,
		.sn-spark {
			display: none !important;
		}

		.sn-link {
			stroke-dashoffset: 0 !important;
			opacity: 1 !important;
		}

		.tp-ghost {
			animation: none !important;
			transition: none !important;
		}

		.proto-tab:hover,
		.proto-switcher-arrow:hover,
		.gp-sign:hover:not(:disabled),
		.tp-token:hover:not(:disabled),
		.mp-lantern:hover:not(:disabled) {
			transform: none !important;
		}
	}
</style>
