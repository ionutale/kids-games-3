<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Safe or not redesign, round 2 (crossing guard
	 * interaction + sticker/UI iterations).
	 * Round 1 picked A Crossing guard signs. Round 2 iterates three concrete
	 * interaction + sticker/UI takes on that crossing guard over the same four
	 * demo boards mirroring the level ladder (levels 1, 4, 7, 10), reusing only
	 * shared SafeChoiceArt (6 street scenes), BunnyFace (face.happy), FruitArt
	 * (apple + watermelon), LumiSun and Confetti:
	 *   A Sunny crossing drop (sun-) — morning kerb; drag a road sign onto the
	 *     kerb socket, or tap it.
	 *   B Golden-hour sticker album (dusk-) — sunset scrapbook; drag the taped
	 *     street photo onto a verdict sign, or tap a sign.
	 *   C Moonlight glow signs (moon-) — night crossing; drag a sign up its post
	 *     to raise it, or tap it.
	 * No new art keys, stickers or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_SCENES,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey,
		type SafeChoiceDemoBoard
	} from '#lib/safe-choice-prototype.js';
	import { SAFE_CHOICE_ROUNDS, type SafeChoiceId } from '#lib/safe-choice.js';
	import { playSfx } from '#lib/sound.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import LumiSun from '#lib/components/LumiSun.svelte';
	import SafeChoiceArt from '#lib/components/SafeChoiceArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const DRAG_THRESHOLD = 12;
	const LIFT_THRESHOLD = 30;
	const MAX_LIFT = 48;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const BUNTING = Array.from({ length: 7 }, (_, i) => i);
	const FENCE = Array.from({ length: 9 }, (_, i) => i);
	const ZEBRA = Array.from({ length: 5 }, (_, i) => i);
	const STRING_LIGHTS = Array.from({ length: 9 }, (_, i) => i);
	const STARS = [
		{ x: '6%', y: '12%', d: 0, s: 0.2 },
		{ x: '17%', y: '6%', d: 500, s: 0.14 },
		{ x: '29%', y: '15%', d: 1100, s: 0.18 },
		{ x: '41%', y: '7%', d: 300, s: 0.12 },
		{ x: '55%', y: '13%', d: 900, s: 0.2 },
		{ x: '66%', y: '5%', d: 150, s: 0.16 },
		{ x: '78%', y: '12%', d: 1300, s: 0.22 },
		{ x: '91%', y: '8%', d: 700, s: 0.14 },
		{ x: '11%', y: '31%', d: 1000, s: 0.13 },
		{ x: '87%', y: '29%', d: 400, s: 0.16 },
		{ x: '49%', y: '27%', d: 1600, s: 0.12 },
		{ x: '24%', y: '24%', d: 800, s: 0.15 },
		{ x: '72%', y: '23%', d: 200, s: 0.13 },
		{ x: '37%', y: '34%', d: 1200, s: 0.11 },
		{ x: '61%', y: '32%', d: 600, s: 0.14 },
		{ x: '4%', y: '44%', d: 1450, s: 0.12 }
	];
	const FIREFLIES = [
		{ x: '12%', y: '60%', d: 0 },
		{ x: '27%', y: '72%', d: 900 },
		{ x: '73%', y: '64%', d: 400 },
		{ x: '86%', y: '76%', d: 1300 },
		{ x: '44%', y: '56%', d: 700 },
		{ x: '63%', y: '84%', d: 200 }
	];
	const FLOWERS = [
		{ x: '5%', y: '50%', c: '#f4a3a3' },
		{ x: '15%', y: '54%', c: '#ffd166' },
		{ x: '84%', y: '51%', c: '#f4a3a3' },
		{ x: '93%', y: '56%', c: '#fff3c4' },
		{ x: '72%', y: '48%', c: '#ffd166' }
	];
	const MOTES = [
		{ x: '9%', y: '46%', d: 0 },
		{ x: '25%', y: '58%', d: 800 },
		{ x: '69%', y: '50%', d: 400 },
		{ x: '84%', y: '62%', d: 1200 },
		{ x: '40%', y: '42%', d: 600 },
		{ x: '58%', y: '68%', d: 1000 }
	];

	const freshPips = () => Array.from({ length: TOTAL_HONEY_PIPS }, () => false);

	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/safe-choice', { locale }));

	// ── Shared round state (all three variants use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(freshPips());
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<SafeChoiceId | null>(null);
	let misses = $state(0);

	// ── Drag / lift interaction state ────────────────────────────────────────
	let dragKind = $state<'none' | 'sign' | 'scene' | 'lift'>('none');
	let dragOption = $state<SafeChoiceId | null>(null);
	let dragX = $state(0);
	let dragY = $state(0);
	let dropHover = $state(false);
	let dropOption = $state<SafeChoiceId | null>(null);
	let liftPx = $state(0);
	let suppressClickUntil = 0;

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');

	function labelFor(value: SafeChoiceId): string {
		return value === 'safe' ? m.safe_safe() : m.safe_unsafe();
	}

	const helperText = $derived.by(() => {
		if (correct) return m.correctTap();
		if (wrongActive) return active.helperWrong;
		if (dragKind === 'none') return active.helperIdle;
		if (dragKind === 'sign') return dropHover ? active.helperHover : active.helperDrag;
		if (dragKind === 'scene') return dropOption ? active.helperHover : active.helperDrag;
		return liftPx >= LIFT_THRESHOLD ? active.helperHover : active.helperDrag;
	});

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

	// ── Pointer drag sessions: A sign → socket, B photo → sign, C lift sign ──
	interface DragSession {
		pointerId: number;
		kind: 'sign' | 'scene' | 'lift';
		option: SafeChoiceId | null;
		moved: boolean;
		onMove: (event: PointerEvent) => void;
		onUp: (event: PointerEvent) => void;
		onCancel: (event: PointerEvent) => void;
	}

	let session: DragSession | null = null;

	function detachSession(): void {
		if (!session) return;
		window.removeEventListener('pointermove', session.onMove);
		window.removeEventListener('pointerup', session.onUp);
		window.removeEventListener('pointercancel', session.onCancel);
		session = null;
	}

	function resetDrag(): void {
		dragKind = 'none';
		dragOption = null;
		dropHover = false;
		dropOption = null;
		liftPx = 0;
	}

	function endDrag(): void {
		detachSession();
		resetDrag();
	}

	function canInteract(): boolean {
		return alive && !done && feedback === null;
	}

	function socketAt(x: number, y: number): boolean {
		const el = document.querySelector('.sun-socket');
		if (!el) return false;
		const r = el.getBoundingClientRect();
		return x >= r.left - 10 && x <= r.right + 10 && y >= r.top - 14 && y <= r.bottom + 14;
	}

	function signAt(x: number, y: number): SafeChoiceId | null {
		const els = document.querySelectorAll<HTMLElement>('.dusk-sign[data-option]');
		for (const el of els) {
			const r = el.getBoundingClientRect();
			if (x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6) {
				const opt = el.getAttribute('data-option');
				if (opt === 'safe' || opt === 'unsafe') return opt;
			}
		}
		return null;
	}

	function beginDrag(
		event: PointerEvent,
		kind: 'sign' | 'scene' | 'lift',
		option: SafeChoiceId | null
	): void {
		if (!canInteract()) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		detachSession();
		resetDrag();
		suppressClickUntil = 0;
		const startX = event.clientX;
		const startY = event.clientY;
		const pointerId = event.pointerId;

		const onMove = (e: PointerEvent) => {
			if (e.pointerId !== pointerId || !session) return;
			const dx = e.clientX - startX;
			const dy = e.clientY - startY;
			if (!session.moved) {
				if (Math.hypot(dx, dy) <= DRAG_THRESHOLD) return;
				session.moved = true;
				dragKind = kind;
				dragOption = option;
				dragX = e.clientX;
				dragY = e.clientY;
				if (e.cancelable) e.preventDefault();
			}
			if (kind === 'sign') {
				dragX = e.clientX;
				dragY = e.clientY;
				dropHover = socketAt(e.clientX, e.clientY);
			} else if (kind === 'scene') {
				dragX = e.clientX;
				dragY = e.clientY;
				dropOption = signAt(e.clientX, e.clientY);
			} else {
				liftPx = Math.max(0, Math.min(MAX_LIFT, startY - e.clientY));
			}
		};

		const finish = (e: PointerEvent, cancelled: boolean) => {
			if (e.pointerId !== pointerId) return;
			const wasMoved = session?.moved ?? false;
			const hoverSocket = kind === 'sign' ? socketAt(e.clientX, e.clientY) : false;
			const hoverSign = kind === 'scene' ? signAt(e.clientX, e.clientY) : null;
			const lifted = liftPx;
			detachSession();
			if (!wasMoved) {
				resetDrag();
				return;
			}
			suppressClickUntil = performance.now() + 180;
			resetDrag();
			if (cancelled || !canInteract()) return;
			if (kind === 'sign' && hoverSocket && option) answer(option);
			else if (kind === 'scene' && hoverSign) answer(hoverSign);
			else if (kind === 'lift' && option && lifted >= LIFT_THRESHOLD) answer(option);
		};

		const onUp = (e: PointerEvent) => finish(e, false);
		const onCancel = (e: PointerEvent) => {
			if (e.pointerId !== pointerId) return;
			suppressClickUntil = performance.now() + 180;
			endDrag();
		};

		session = { pointerId, kind, option, moved: false, onMove, onUp, onCancel };
		window.addEventListener('pointermove', onMove, { passive: false });
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onCancel);
	}

	function startSignDrag(event: PointerEvent, option: SafeChoiceId): void {
		beginDrag(event, 'sign', option);
	}

	function startSceneDrag(event: PointerEvent): void {
		beginDrag(event, 'scene', null);
	}

	function startLift(event: PointerEvent, option: SafeChoiceId): void {
		beginDrag(event, 'lift', option);
	}

	function onOptionClick(option: SafeChoiceId): void {
		if (performance.now() < suppressClickUntil) {
			suppressClickUntil = 0;
			return;
		}
		answer(option);
	}

	function start(): void {
		endDrag();
		clearTimers();
		board = 0;
		pips = freshPips();
		done = false;
		feedback = null;
		picked = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(option: SafeChoiceId): void {
		if (!alive || done || feedback !== null) return;
		endDrag();
		if (option === current.answer) {
			picked = option;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				endDrag();
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			picked = option;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				endDrag();
			});
		}
	}

	// ── Switcher + URL ──────────────────────────────────────────────────────
	let hydrated = $state(false);
	onMount(() => {
		try {
			const variant = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(variant) && variant !== iteration) {
				iteration = variant;
				start();
			}
		} catch {
			// keep default A if the URL cannot be read
		}
		hydrated = true;
	});

	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			// URL sync is a dev convenience only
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
		endDrag();
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: SafeChoiceDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} / ${b.answer} / options ${b.options.join('/')} → #${b.answerIndex + 1}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${m.safe_prompt()} → ${labelFor(current.answer)}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Picked ${labelFor(picked)} ✓`
				: wrongActive && picked !== null
					? `Picked ${labelFor(picked)} ✗`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="sc-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="sc-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done sc-done" data-variant={cfg.key} data-mechanic={cfg.key}>
		<Confetti />
		<span class="sc-done-tag">{cfg.key} · {cfg.label}</span>
		<div class="sc-win-art" aria-hidden="true">
			<span class="sc-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="sc-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p>{m.cheer()}</p>
		<div class="sc-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Safe or not redesign round 2 (crossing guard iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-hydrated={hydrated ? 'true' : 'false'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Safe or not — crossing guard iterations</h1>
		<p>
			Round 1 picked <strong>A Crossing guard signs</strong>. Round 2 iterates three concrete
			interaction + sticker/UI takes on that crossing guard over the same four demo boards mirroring
			the level ladder (levels 1, 4, 7, 10), validated against
			<code>SAFE_CHOICE_LEVELS</code>/<code>pickRounds</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			Learning goal: <strong>{m.safe_desc()}</strong> Existing shape: a street scene framed by
			<code>SafeChoiceArt</code>, localized prompt <code>safe_prompt</code>
			(<strong class="proto-prompt">“{m.safe_prompt()}”</strong>), hint <code>safe_hint</code>
			(<strong class="proto-hint">“{m.safe_hint()}”</strong>) and labels <code>safe_safe</code> /
			<code>safe_unsafe</code> (“{m.safe_safe()}” / “{m.safe_unsafe()}”).
			<strong>A {PROTOTYPE_MECHANICS[0].label}</strong>
			— {PROTOTYPE_MECHANICS[0].subtitle} Drag a sign onto the kerb socket with hover glow and lift, or
			tap it: the sign pops with a honey ring, 6 sparks fly, Bunny hops and the pip fills.
			<strong>B {PROTOTYPE_MECHANICS[1].label}</strong>
			— {PROTOTYPE_MECHANICS[1].subtitle} Drag the taped street photo onto a verdict sign (hover ring
			+ lift) or tap a sign: the sign pops with a honey ring, 6 sparks fly, Bunny hops and the pip fills.
			<strong>C {PROTOTYPE_MECHANICS[2].label}</strong>
			— {PROTOTYPE_MECHANICS[2].subtitle} Drag a sign up its post past the honey tick (or tap it): the
			glowing sign pops with a honey ring, 6 sparks fly, Bunny hops and the pip fills. Every right answer
			gives localized <code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>), 6
			sparks, <code>playSfx('correct')</code> and a 1040 ms honey-pip hold (the hold pip stays empty
			at tap, fills after 140 ms, and the board advances when the hold ends); every wrong answer
			gives localized <code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock (no fail
			state, misses counted). The 4th-board win card shows <code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon stickers in a dashed frame, 3 stars
			and Play again (<code>replay</code> “{m.replay()}”). Shared art only:
			<code>SafeChoiceArt</code> (6 street scenes), <code>BunnyFace</code> (<code>
				face.happy
			</code>),
			<code>FruitArt</code> (apple + watermelon), <code>LumiSun</code> and <code>Confetti</code> — no
			new art keys, stickers or messages in this round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Safe or not crossing guard iterations">
		{#each PROTOTYPE_MECHANICS as item (item.key)}
			<button
				class="proto-tab"
				class:active={iteration === item.key}
				type="button"
				role="tab"
				aria-selected={iteration === item.key}
				data-tab={item.key}
				data-prefix={item.prefix}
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
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.safe_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips sc-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip sc-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<div class="sc-question">
					<p class="sc-prompt"><strong class="sc-word">{m.safe_prompt()}</strong></p>
					<p class="sc-hint">{m.safe_hint()}</p>
					<p class="sc-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
				</div>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Sunny crossing drop ──────────────────────────────── -->
				<div
					class="sc-stage sun-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-drag-kind={dragKind}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sun-scene" aria-hidden="true">
							<div class="sun-sky">
								<span class="sun-sun"><LumiSun size="3.4rem" /></span>
								<span class="sun-cloud sun-cloud-1"></span>
								<span class="sun-cloud sun-cloud-2"></span>
								<span class="sun-cloud sun-cloud-3"></span>
								<span class="sun-birds">
									<i></i><i></i><i></i>
								</span>
							</div>
							<div class="sun-hills">
								<i class="sun-hill-1"></i>
								<i class="sun-hill-2"></i>
								<i class="sun-hill-3"></i>
							</div>
							<div class="sun-houses">
								<span class="sun-house sun-house-1"><i></i><i></i></span>
								<span class="sun-house sun-house-2"><i></i><i></i><i></i></span>
								<span class="sun-house sun-house-3"><i></i><i></i></span>
							</div>
							<div class="sun-fence">
								{#each FENCE as rail (rail)}
									<i></i>
								{/each}
							</div>
							<div class="sun-bunting">
								{#each BUNTING as flag (flag)}
									<i></i>
								{/each}
							</div>
							<div class="sun-road">
								<span class="sun-kerb"></span>
								<span class="sun-zebra">
									{#each ZEBRA as stripe (stripe)}
										<i></i>
									{/each}
								</span>
								<span class="sun-road-dash"></span>
							</div>
							{#each FLOWERS as flower, fi (fi)}
								<span
									class="sun-flower"
									style={`left:${flower.x}; top:${flower.y}; --petal:${flower.c}; --fd:${fi * 320}ms;`}
								></span>
							{/each}
							<span class="sun-butterfly"></span>
						</div>

						<div class="sun-top">
							<div class="sun-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="sun-frame" class:good={correct}>
								<span class="sun-frame-tape" aria-hidden="true"></span>
								<span class="sun-frame-badge" aria-hidden="true">★</span>
								<span class="sun-photo" data-scene-art="A">
									<SafeChoiceArt scene={current.scene} />
								</span>
							</div>
							<div class="sun-lamp" class:lit={correct} aria-hidden="true">
								<span class="sun-lamp-glow"></span>
								<span class="sun-lamp-head">
									<i class="sun-lamp-red"></i>
									<i class="sun-lamp-amber"></i>
									<i class="sun-lamp-green"></i>
								</span>
								<span class="sun-lamp-pole"></span>
							</div>
						</div>

						<div class="sun-kerb-zone">
							<div
								class="sun-socket"
								class:hot={dropHover && dragKind === 'sign'}
								class:filled={correct}
								data-dropzone="kerb"
								data-hover={dropHover && dragKind === 'sign' ? 'true' : 'false'}
								data-filled={correct ? 'true' : 'false'}
								aria-hidden="true"
							>
								<span class="sun-socket-ring"></span>
								<span class="sun-socket-pin"></span>
								<span class="sun-socket-hint">↓</span>
							</div>
						</div>

						<div class="sun-signs" role="group" aria-label={m.safe_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								{@const wrong = wrongActive && picked === option}
								{@const dragging = dragKind === 'sign' && dragOption === option}
								<button
									type="button"
									class="sc-option sun-sign sun-sign-{option}"
									class:good={chosen}
									class:wrong
									class:dragging
									data-option={option}
									data-index={index}
									data-answer={current.answer}
									data-correct={option === current.answer ? 'true' : 'false'}
									data-drag="sign"
									data-dragging={dragging ? 'true' : 'false'}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => onOptionClick(option)}
									onpointerdown={(event) => startSignDrag(event, option)}
								>
									<span class="sun-sign-sticker" aria-hidden="true">★</span>
									<span class="sun-sign-board" aria-hidden="true">
										<span class="sun-sign-face">
											<span class="sun-sign-shine"></span>
											<span class="sun-sign-bolts"><i></i><i></i></span>
											<span class="sun-sign-glyph">{option === 'safe' ? '✓' : '✕'}</span>
										</span>
									</span>
									<span class="sun-sign-post" aria-hidden="true"></span>
									<span class="sun-sign-label">{labelFor(option)}</span>
									{#if chosen}{@render sparks('sun-burst')}{/if}
								</button>
							{/each}
						</div>

						{#if dragKind === 'sign' && dragOption}
							<div
								class="sun-ghost sun-ghost-{dragOption}"
								style={`left:${dragX}px; top:${dragY}px;`}
								data-ghost="sign"
								data-option={dragOption}
								aria-hidden="true"
							>
								<span class="sun-ghost-board">{dragOption === 'safe' ? '✓' : '✕'}</span>
								<span class="sun-ghost-label">{labelFor(dragOption)}</span>
							</div>
						{/if}
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Golden-hour sticker album ────────────────────────── -->
				<div
					class="sc-stage dusk-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-drag-kind={dragKind}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="dusk-scene" aria-hidden="true">
							<span class="dusk-sun-wrap"><span class="dusk-sun"></span></span>
							<span class="dusk-cloud dusk-cloud-1"></span>
							<span class="dusk-cloud dusk-cloud-2"></span>
							<span class="dusk-cloud dusk-cloud-3"></span>
							<div class="dusk-hills">
								<i class="dusk-hill-1"></i>
								<i class="dusk-hill-2"></i>
								<i class="dusk-hill-3"></i>
							</div>
							<div class="dusk-houses">
								<span class="dusk-house dusk-house-1"><i></i><i></i><i></i></span>
								<span class="dusk-house dusk-house-2"><i></i><i></i></span>
								<span class="dusk-house dusk-house-3"><i></i><i></i><i></i></span>
							</div>
							<div class="dusk-lights">
								{#each STRING_LIGHTS as bulb (bulb)}
									<i class="dusk-bulb" style={`--bd:${(bulb % 4) * 260}ms;`}></i>
								{/each}
							</div>
							<div class="dusk-road">
								<span class="dusk-road-line"></span>
								<span class="dusk-zebra"><i></i><i></i><i></i><i></i></span>
							</div>
							{#each MOTES as mote, mi (mi)}
								<span class="dusk-mote" style={`left:${mote.x}; top:${mote.y}; --md:${mote.d}ms;`}
								></span>
							{/each}
						</div>

						<div class="dusk-top">
							<div class="dusk-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div
								class="dusk-photo"
								class:dragging={dragKind === 'scene'}
								role="button"
								tabindex="-1"
								aria-label={m.safe_prompt()}
								data-drag="scene"
								data-dragging={dragKind === 'scene' ? 'true' : 'false'}
								onpointerdown={startSceneDrag}
							>
								<span class="dusk-tape" aria-hidden="true"></span>
								<span class="dusk-photo-art" data-scene-art="B">
									<SafeChoiceArt scene={current.scene} />
								</span>
								<span class="dusk-photo-dots" aria-hidden="true">
									<i></i><i></i><i></i><i></i><i></i>
								</span>
							</div>
							<div class="dusk-lamp" class:lit={correct} aria-hidden="true">
								<span class="dusk-lamp-glow"></span>
								<span class="dusk-lamp-head"></span>
								<span class="dusk-lamp-pole"></span>
							</div>
						</div>

						<div class="dusk-signs" role="group" aria-label={m.safe_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								{@const wrong = wrongActive && picked === option}
								{@const hot = dragKind === 'scene' && dropOption === option}
								<button
									type="button"
									class="sc-option dusk-sign dusk-sign-{option}"
									class:good={chosen}
									class:wrong
									class:hot
									data-option={option}
									data-index={index}
									data-answer={current.answer}
									data-correct={option === current.answer ? 'true' : 'false'}
									data-drop="dusk-sign"
									data-hover={hot ? 'true' : 'false'}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => onOptionClick(option)}
								>
									<span class="dusk-star" aria-hidden="true">★</span>
									<span class="dusk-plate dusk-plate-{option}" aria-hidden="true">
										<span class="dusk-plate-shine"></span>
										<span class="dusk-plate-glyph">{option === 'safe' ? '✓' : '✕'}</span>
									</span>
									<span class="dusk-sign-label">{labelFor(option)}</span>
									<span class="dusk-peel" aria-hidden="true"></span>
									{#if chosen}{@render sparks('dusk-burst')}{/if}
								</button>
							{/each}
						</div>

						{#if dragKind === 'scene'}
							<div
								class="dusk-ghost"
								style={`left:${dragX}px; top:${dragY}px;`}
								data-ghost="scene"
								aria-hidden="true"
							>
								<span class="dusk-ghost-tape"></span>
								<span class="dusk-ghost-art"><SafeChoiceArt scene={current.scene} /></span>
							</div>
						{/if}
					{/if}
				</div>
			{:else}
				<!-- ── C — Moonlight glow signs ─────────────────────────────── -->
				<div
					class="sc-stage moon-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-drag-kind={dragKind}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="moon-scene" aria-hidden="true">
							<div class="moon-stars">
								{#each STARS as star, si (si)}
									<i
										style={`left:${star.x}; top:${star.y}; width:${star.s}rem; height:${star.s}rem; --sd:${star.d}ms;`}
									></i>
								{/each}
							</div>
							<span class="moon-moon"></span>
							<span class="moon-shoot"></span>
							<div class="moon-hills">
								<i class="moon-hill-1"></i>
								<i class="moon-hill-2"></i>
							</div>
							<div class="moon-houses">
								<span class="moon-house moon-house-1"><i></i><i></i><i></i></span>
								<span class="moon-house moon-house-2"><i></i><i></i></span>
								<span class="moon-house moon-house-3"><i></i><i></i><i></i></span>
							</div>
							<div class="moon-road">
								<span class="moon-kerb"></span>
								<span class="moon-zebra"><i></i><i></i><i></i><i></i><i></i></span>
							</div>
							{#each FIREFLIES as fly, fi (fi)}
								<span class="moon-firefly" style={`left:${fly.x}; top:${fly.y}; --ffd:${fly.d}ms;`}
								></span>
							{/each}
						</div>

						<div class="moon-top">
							<div class="moon-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="moon-frame" class:good={correct}>
								<span class="moon-frame-glow" aria-hidden="true"></span>
								<span class="moon-photo" data-scene-art="C">
									<SafeChoiceArt scene={current.scene} />
								</span>
								<span class="moon-frame-spark moon-frame-spark-1" aria-hidden="true">✦</span>
								<span class="moon-frame-spark moon-frame-spark-2" aria-hidden="true">✦</span>
							</div>
							<div class="moon-lamp" class:lit={correct} aria-hidden="true">
								<span class="moon-lamp-cone"></span>
								<span class="moon-lamp-glow"></span>
								<span class="moon-lamp-head"></span>
								<span class="moon-lamp-pole"></span>
							</div>
						</div>

						<div class="moon-signs" role="group" aria-label={m.safe_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								{@const wrong = wrongActive && picked === option}
								{@const lifting = dragKind === 'lift' && dragOption === option}
								{@const lift = lifting ? liftPx : 0}
								{@const armed = lifting && liftPx >= LIFT_THRESHOLD}
								<button
									type="button"
									class="sc-option moon-sign moon-sign-{option}"
									class:good={chosen}
									class:wrong
									class:lifting
									class:armed
									style={`--lift:${lift}px;`}
									data-option={option}
									data-index={index}
									data-answer={current.answer}
									data-correct={option === current.answer ? 'true' : 'false'}
									data-drag="lift"
									data-lift={Math.round(lift)}
									data-armed={armed ? 'true' : 'false'}
									data-threshold={LIFT_THRESHOLD}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => onOptionClick(option)}
									onpointerdown={(event) => startLift(event, option)}
								>
									<span class="moon-beam" aria-hidden="true"></span>
									<span class="moon-post" aria-hidden="true"></span>
									<span class="moon-rail" aria-hidden="true"><i></i></span>
									<span class="moon-base" aria-hidden="true"></span>
									<span class="moon-lift" aria-hidden="true">
										<span class="moon-board">
											<span class="moon-board-shine"></span>
											<span class="moon-glyph">{option === 'safe' ? '✓' : '✕'}</span>
										</span>
										<span class="moon-label">{labelFor(option)}</span>
									</span>
									<span class="moon-arrow" aria-hidden="true">↑</span>
									{#if chosen}{@render sparks('moon-burst')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback sc-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Safe or not">
		<h2>
			Shared art reused
			<small>
				<code>SafeChoiceArt</code> renders all 6 street scenes in the three crossing guard takes,
				the tray and the win card; <code>BunnyFace</code> (<code>face.happy</code>) is the crossing
				guard in every variant, <code>FruitArt</code> supplies the apple + watermelon win stickers,
				<code>LumiSun</code> lights the morning kerb and <code>Confetti</code> the win burst — no new
				art keys, stickers or messages in this round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SCENES as scene, index (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art"><SafeChoiceArt {scene} /></span>
					<figcaption>
						<code>scene · {scene}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-art="face.happy">
				<span class="cue-art"><BunnyFace emotion="happy" i={6} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="fruit.apple">
				<span class="cue-art"><FruitArt fruit="apple" i={7} /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="fruit.watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" i={8} /></span>
				<figcaption>
					<code>fruit.watermelon</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="lumi.sun">
				<span class="cue-art"><LumiSun size="2.6rem" /></span>
				<figcaption>
					<code>lumi.sun</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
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
		min-height: 3.3rem;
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

	.sc-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.sc-pips .sc-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.sc-pips .sc-pip.full {
		transform: scale(1.12);
	}

	.sc-question {
		position: relative;
		margin: 0.45rem auto 0.15rem;
		padding: 0.6rem 0.85rem 0.55rem;
		max-width: 36rem;
		border-radius: 1.15rem;
		background: linear-gradient(180deg, #fffaf0, #fff3df);
		border: 2px solid #f4dfbe;
		box-shadow: 0 0.22rem 0 rgba(203, 160, 95, 0.24);
	}

	.sc-prompt {
		margin: 0;
		text-align: center;
		font-size: 1.55rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.2;
	}

	.sc-word {
		color: #b4651a;
	}

	.sc-hint {
		margin: 0.2rem 0 0;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.sc-helper {
		margin: 0.4rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.88rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.3rem 0.6rem;
		border-radius: 0.8rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.sc-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.sc-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared stage + option mechanics ───────────────────────────────────── */
	.sc-stage {
		position: relative;
		margin-top: 0.6rem;
		border-radius: 1.5rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.sc-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3) !important;
		border-color: #e6d3b4 !important;
		color: var(--ink);
		padding: 0.35rem;
		box-shadow: 0 0.4rem 1rem rgba(150, 110, 60, 0.14);
	}

	.sc-option {
		position: relative;
		display: grid;
		justify-items: center;
		align-content: center;
		gap: 0.25rem;
		min-height: 4.4rem;
		padding: 0.5rem 0.5rem 0.6rem;
		border: none;
		border-radius: 1.15rem;
		background-color: transparent;
		color: inherit;
		font: inherit;
		font-weight: 800;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		user-select: none;
		-webkit-user-select: none;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			background-color 180ms ease,
			color 180ms ease;
	}

	.sc-option:disabled {
		cursor: default;
	}

	.sc-option:focus-visible {
		outline: 4px solid #5aa9e6;
		outline-offset: 3px;
	}

	.sc-option.good {
		z-index: 5;
		background-color: rgb(255, 243, 214);
		color: var(--ink);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: sc-good-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sc-option.wrong {
		z-index: 5;
		background-color: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: sc-wobble 420ms ease-in-out 1;
	}

	@keyframes sc-good-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.42rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.03);
		}
	}

	@keyframes sc-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2.5deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(1.5deg);
		}
	}

	.sc-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.sc-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow:
			0 0 0 2px rgba(255, 255, 255, 0.6),
			0 0 0.55rem rgba(245, 166, 35, 0.85);
		animation: sc-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.sc-spark:nth-child(2n) {
		background: #ffd166;
	}

	.sc-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes sc-spark-fly {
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

	.sc-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.sun-bunny,
	.dusk-bunny,
	.moon-bunny {
		position: relative;
		z-index: 3;
		flex: none;
	}

	.sun-bunny :global(svg),
	.dusk-bunny :global(svg),
	.moon-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sun-bunny.hop,
	.dusk-bunny.hop,
	.moon-bunny.hop {
		animation: sc-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes sc-bunny-hop {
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

	@keyframes sc-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.94;
		}
		50% {
			transform: scale(1.07);
			opacity: 1;
		}
	}

	@keyframes sc-cloud-drift {
		from {
			transform: translateX(-0.7rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	/* ── A — Sunny crossing drop (sun-) ────────────────────────────────────── */
	.sun-stage {
		background: linear-gradient(
			180deg,
			#6fbcf0 0%,
			#a5d8fa 28%,
			#dff2ff 46%,
			#ffe9c6 47%,
			#ffdca8 100%
		);
		padding: 0.35rem 0.55rem 0.7rem;
	}

	.sun-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.sun-sky {
		position: absolute;
		inset: 0;
	}

	.sun-sun {
		position: absolute;
		top: 0.6rem;
		right: 8%;
		width: 3.4rem;
		height: 3.4rem;
		display: block;
		filter: drop-shadow(0 0 1.1rem rgba(255, 205, 80, 0.75));
		animation: sc-sun-pulse 3.8s ease-in-out infinite;
	}

	.sun-sun :global(.lumi-sun) {
		display: block;
		width: 100% !important;
		height: 100% !important;
	}

	.sun-sun :global(.lumi-sun-rays) {
		animation: sc-sun-spin 16s linear infinite;
	}

	@keyframes sc-sun-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	.sun-cloud {
		position: absolute;
		width: 4.4rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		box-shadow:
			1.35rem 0.35rem 0 -0.25rem #ffffff,
			-1.1rem 0.32rem 0 -0.34rem #ffffff;
		animation: sc-cloud-drift 12s ease-in-out infinite alternate;
	}

	.sun-cloud-1 {
		top: 1.25rem;
		left: 20%;
	}

	.sun-cloud-2 {
		top: 2.55rem;
		left: 43%;
		width: 3.1rem;
		height: 0.85rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.sun-cloud-3 {
		top: 0.95rem;
		right: 27%;
		width: 2.5rem;
		height: 0.7rem;
		opacity: 0.82;
		animation-duration: 13s;
	}

	.sun-birds {
		position: absolute;
		top: 3.4rem;
		left: 9%;
		display: flex;
		gap: 0.5rem;
	}

	.sun-birds i {
		display: block;
		width: 0.7rem;
		height: 0.32rem;
		border-top: 2px solid #5b7b98;
		border-radius: 50% 50% 0 0;
		opacity: 0.65;
		animation: sun-bird-float 5.6s ease-in-out infinite;
	}

	.sun-birds i:nth-child(2) {
		transform: translateY(-0.28rem) scale(0.8);
		animation-delay: 0.7s;
	}

	.sun-birds i:nth-child(3) {
		animation-delay: 1.3s;
	}

	@keyframes sun-bird-float {
		0%,
		100% {
			translate: 0 0;
		}
		50% {
			translate: 0.35rem -0.22rem;
		}
	}

	.sun-hills {
		position: absolute;
		inset: 0;
	}

	.sun-hills i {
		position: absolute;
		display: block;
		border-radius: 50% 50% 0 0;
	}

	.sun-hill-1 {
		top: 26%;
		left: -12%;
		width: 62%;
		height: 30%;
		background: linear-gradient(180deg, #b8e08f, #9ccf76);
	}

	.sun-hill-2 {
		top: 23%;
		right: -14%;
		width: 68%;
		height: 34%;
		background: linear-gradient(180deg, #a6d77f, #86bd62);
	}

	.sun-hill-3 {
		top: 32%;
		left: 28%;
		width: 46%;
		height: 22%;
		background: #c4e69d;
		opacity: 0.85;
	}

	.sun-houses {
		position: absolute;
		top: 27%;
		left: 4%;
		right: 4%;
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
	}

	.sun-house {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.28rem;
		height: 2.2rem;
		padding-top: 0.5rem;
		border-radius: 0.2rem 0.2rem 0 0;
		box-shadow: 0 0.18rem 0.3rem rgba(70, 50, 20, 0.14);
	}

	.sun-house::before {
		content: '';
		position: absolute;
		top: -0.62rem;
		left: -8%;
		right: -8%;
		height: 0.7rem;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
	}

	.sun-house-1 {
		width: 3.4rem;
		background: linear-gradient(180deg, #fff2dc, #f5ddbd);
	}

	.sun-house-1::before {
		background: #d9775a;
	}

	.sun-house-2 {
		width: 4.1rem;
		height: 2.7rem;
		background: linear-gradient(180deg, #ffe9d2, #f2d2b4);
	}

	.sun-house-2::before {
		background: #c0644f;
	}

	.sun-house-3 {
		width: 3rem;
		height: 1.9rem;
		background: linear-gradient(180deg, #fff4e2, #f6e0c6);
	}

	.sun-house-3::before {
		background: #e08a62;
	}

	.sun-house i {
		display: block;
		width: 0.55rem;
		height: 0.65rem;
		border-radius: 0.12rem;
		background: #7fb6e0;
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.55);
	}

	.sun-fence {
		position: absolute;
		top: 42%;
		left: 3%;
		right: 3%;
		height: 1.15rem;
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
	}

	.sun-fence::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0.32rem;
		height: 0.22rem;
		background: #fffdf7;
		box-shadow: 0 0.12rem 0.18rem rgba(90, 60, 25, 0.16);
	}

	.sun-fence i {
		display: block;
		width: 0.46rem;
		height: 1.05rem;
		border-radius: 0.14rem 0.14rem 0 0;
		background: linear-gradient(180deg, #fffdf7, #f1e2ca);
		clip-path: polygon(50% 0, 100% 22%, 100% 100%, 0 100%, 0 22%);
	}

	.sun-bunting {
		position: absolute;
		top: 0.34rem;
		left: 5%;
		right: 5%;
		display: flex;
		justify-content: space-between;
		z-index: 1;
	}

	.sun-bunting::before {
		content: '';
		position: absolute;
		left: -2%;
		right: -2%;
		top: -0.16rem;
		height: 1.05rem;
		border-bottom: 2px solid #a97848;
		border-radius: 0 0 50% 50%;
	}

	.sun-bunting i {
		position: relative;
		width: 1rem;
		height: 1.05rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: 50% 0;
		animation: sun-bunting-sway 2.9s ease-in-out infinite;
		box-shadow: 0 2px 4px rgba(60, 40, 15, 0.18);
	}

	.sun-bunting i:nth-child(2n) {
		background: #5aa9e6;
		animation-delay: -0.5s;
	}

	.sun-bunting i:nth-child(3n) {
		background: #6aa84f;
		animation-delay: -1.1s;
	}

	.sun-bunting i:nth-child(4n) {
		background: #e4574f;
		animation-delay: -1.6s;
	}

	.sun-bunting i:nth-child(5n) {
		background: #9b7ed9;
		animation-delay: -2s;
	}

	@keyframes sun-bunting-sway {
		0%,
		100% {
			transform: rotate(-5deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	.sun-road {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 47%;
		background: linear-gradient(180deg, #9ba1a8 0%, #878d95 48%, #7b8189 100%);
		border-top: 0.45rem solid #f6e6cb;
		box-shadow: inset 0 0.3rem 0.4rem rgba(50, 40, 30, 0.18);
	}

	.sun-kerb {
		position: absolute;
		left: 0;
		right: 0;
		top: -0.45rem;
		height: 0.45rem;
		background: repeating-linear-gradient(90deg, #f6e6cb 0 2.4rem, #e5d2b3 2.4rem 4.8rem);
	}

	.sun-zebra {
		position: absolute;
		left: 5%;
		bottom: 0.5rem;
		display: flex;
		gap: 0.6rem;
		opacity: 0.93;
	}

	.sun-zebra i {
		display: block;
		width: 1.5rem;
		height: 3.2rem;
		border-radius: 0.16rem;
		background: #fffdf7;
		transform: skewX(-16deg);
		box-shadow: 0 0.1rem 0.2rem rgba(40, 40, 50, 0.2);
	}

	.sun-road-dash {
		position: absolute;
		right: 5%;
		bottom: 2.2rem;
		width: 30%;
		height: 0.24rem;
		border-radius: 999px;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 233, 180, 0.92) 0 1.1rem,
			transparent 1.1rem 2rem
		);
		opacity: 0.85;
	}

	.sun-flower {
		position: absolute;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: var(--petal, #f4a3a3);
		box-shadow:
			0 0 0 0.14rem #fffdf7,
			0 0.44rem 0 -0.05rem #5da85f;
		animation: sun-flower-sway 3.4s ease-in-out infinite;
		animation-delay: var(--fd, 0ms);
	}

	@keyframes sun-flower-sway {
		0%,
		100% {
			transform: rotate(-8deg);
		}
		50% {
			transform: rotate(8deg);
		}
	}

	.sun-butterfly {
		position: absolute;
		top: 44%;
		right: 15%;
		width: 0.62rem;
		height: 0.46rem;
		border-radius: 60% 60% 40% 40%;
		background: linear-gradient(90deg, #ffd166 0 45%, #f5a623 45% 55%, #f4a3a3 55% 100%);
		box-shadow: 0 0 0.3rem rgba(255, 209, 102, 0.55);
		animation: sun-butterfly-flit 7s ease-in-out infinite;
	}

	@keyframes sun-butterfly-flit {
		0%,
		100% {
			transform: translate(0, 0) rotate(-12deg);
		}
		30% {
			transform: translate(-1.6rem, -0.9rem) rotate(10deg);
		}
		60% {
			transform: translate(-0.6rem, 0.5rem) rotate(-8deg);
		}
	}

	.sun-top {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 0.4rem;
		padding: 1.35rem 0.45rem 0.15rem;
	}

	.sun-bunny {
		width: 4rem;
		height: 4rem;
		margin-bottom: 0.2rem;
		filter: drop-shadow(0 0.35rem 0.3rem rgba(60, 40, 20, 0.28));
	}

	.sun-frame {
		position: relative;
		flex: none;
		padding: 0.38rem 0.38rem 0.62rem;
		border-radius: 0.95rem;
		background: linear-gradient(180deg, #fffdf8, #fdf2df);
		border: 2px solid #e8d2ae;
		box-shadow:
			0 0.45rem 0.9rem rgba(80, 50, 20, 0.3),
			inset 0 0 0 2px rgba(255, 255, 255, 0.85);
		transform: rotate(-1.5deg);
		transition:
			transform 260ms ease,
			box-shadow 260ms ease;
	}

	.sun-frame.good {
		transform: rotate(0deg) translateY(-0.2rem) scale(1.03);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0.5rem 1rem rgba(140, 90, 20, 0.32);
	}

	.sun-frame-tape {
		position: absolute;
		top: -0.5rem;
		left: 50%;
		width: 3.1rem;
		height: 0.95rem;
		transform: translateX(-50%) rotate(-2deg);
		background: repeating-linear-gradient(
			45deg,
			rgba(255, 214, 140, 0.92) 0 0.3rem,
			rgba(255, 240, 205, 0.92) 0.3rem 0.6rem
		);
		border-radius: 0.12rem;
		box-shadow: 0 0.1rem 0.2rem rgba(90, 60, 20, 0.18);
	}

	.sun-frame-badge {
		position: absolute;
		top: -0.62rem;
		right: -0.55rem;
		display: grid;
		place-items: center;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #ffd166, #f5a623);
		border: 0.16rem solid #fffdf7;
		color: #fffdf7;
		font-size: 0.82rem;
		line-height: 1;
		box-shadow: 0 0.16rem 0.3rem rgba(90, 55, 15, 0.28);
		z-index: 2;
	}

	.sun-photo {
		display: block;
		width: clamp(7.8rem, 23vw, 9.7rem);
		aspect-ratio: 1;
		border-radius: 0.62rem;
		overflow: hidden;
		background: #d8e8f0;
		box-shadow: inset 0 0 0 2px rgba(120, 90, 50, 0.14);
	}

	.sun-photo :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sun-lamp {
		position: relative;
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-bottom: 0.2rem;
	}

	.sun-lamp-glow {
		position: absolute;
		top: -0.4rem;
		left: 50%;
		width: 3.2rem;
		height: 3.2rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle, rgba(122, 210, 122, 0.5), transparent 68%);
		opacity: 0.55;
		pointer-events: none;
		transition: opacity 220ms ease;
	}

	.sun-lamp.lit .sun-lamp-glow {
		opacity: 1;
	}

	.sun-lamp-head {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.18rem;
		padding: 0.24rem;
		border-radius: 0.62rem;
		background: linear-gradient(180deg, #4b4640, #322e2a);
		box-shadow:
			0 0.22rem 0.42rem rgba(40, 30, 20, 0.3),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.14);
	}

	.sun-lamp-head i {
		display: block;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		opacity: 0.32;
	}

	.sun-lamp-red {
		background: #e4574f;
	}

	.sun-lamp-amber {
		background: #f5a623;
	}

	.sun-lamp-green {
		background: #6fc276;
		opacity: 0.95 !important;
		box-shadow: 0 0 0.5rem rgba(111, 194, 118, 0.8);
		animation: sun-lamp-blink 2.6s ease-in-out infinite;
	}

	.sun-lamp.lit .sun-lamp-green {
		box-shadow: 0 0 0.85rem rgba(111, 194, 118, 1);
	}

	@keyframes sun-lamp-blink {
		0%,
		100% {
			opacity: 0.55;
		}
		50% {
			opacity: 1;
		}
	}

	.sun-lamp-pole {
		width: 0.34rem;
		height: 1.85rem;
		border-radius: 0 0 0.2rem 0.2rem;
		background: linear-gradient(90deg, #9aa0a8, #6d727a);
		box-shadow: 0 0.14rem 0.2rem rgba(40, 30, 20, 0.22);
	}

	.sun-kerb-zone {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		padding: 0.35rem 0 0.4rem;
	}

	.sun-socket {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.4rem;
		height: 3.55rem;
		border-radius: 1.15rem;
		border: 0.22rem dashed #f5a623;
		background: rgba(255, 253, 247, 0.88);
		box-shadow:
			0 0.28rem 0 rgba(160, 105, 30, 0.26),
			inset 0 0 0 0.16rem rgba(255, 255, 255, 0.82);
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			background-color 180ms ease,
			border-color 180ms ease;
	}

	.sun-socket-ring {
		position: absolute;
		inset: 0.42rem;
		border-radius: 0.72rem;
		border: 2px dotted rgba(201, 130, 31, 0.42);
		pointer-events: none;
	}

	.sun-socket-pin {
		position: absolute;
		bottom: -0.42rem;
		left: 50%;
		width: 2.6rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: rgba(60, 45, 30, 0.22);
		pointer-events: none;
	}

	.sun-socket-hint {
		position: relative;
		font-size: 1.4rem;
		font-weight: 800;
		line-height: 1;
		color: #c9821f;
		transform: translateY(-0.05rem);
	}

	.sun-socket.hot {
		transform: scale(1.13) translateY(-0.12rem);
		border-style: solid;
		border-color: #f5a623;
		background: #fff3d6;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 1.5rem rgba(245, 166, 35, 0.72),
			0 0.34rem 0 rgba(160, 105, 30, 0.3);
	}

	.sun-socket.hot .sun-socket-hint {
		color: #a3600f;
		transform: translateY(0.14rem) scale(1.1);
	}

	.sun-socket.filled {
		border-style: solid;
		border-color: #f5a623;
		background: #fff3d6;
		box-shadow:
			0 0 0 0.26rem rgba(245, 166, 35, 0.85),
			0 0 1.2rem rgba(245, 166, 35, 0.5);
	}

	.sun-signs {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.65rem;
		align-items: end;
	}

	.sun-sign {
		padding: 0.42rem 0.45rem 0.52rem;
		border-radius: 1.2rem;
		background: rgba(255, 253, 247, 0.86);
		border: 2px solid rgba(255, 255, 255, 0.92);
		box-shadow:
			0 0.34rem 0 rgba(86, 62, 34, 0.24),
			0 0.55rem 0.95rem rgba(60, 40, 20, 0.2);
		gap: 0.2rem;
		touch-action: none;
		cursor: grab;
	}

	.sun-sign:not(:disabled):not(.good):not(.wrong):not(.dragging):hover {
		transform: translateY(-0.22rem) scale(1.015);
		box-shadow:
			0 0.5rem 0 rgba(86, 62, 34, 0.24),
			0 0.8rem 1.2rem rgba(60, 40, 20, 0.22);
	}

	.sun-sign:not(:disabled):active {
		cursor: grabbing;
		transform: translateY(0.06rem) scale(0.985);
	}

	.sun-sign.dragging {
		opacity: 0.38;
		transform: scale(0.96);
		cursor: grabbing;
	}

	.sun-sign-sticker {
		position: absolute;
		top: -0.48rem;
		left: -0.32rem;
		display: grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #ffd166, #f5a623);
		border: 0.15rem solid #fffdf7;
		color: #fffdf7;
		font-size: 0.76rem;
		line-height: 1;
		box-shadow: 0 0.14rem 0.28rem rgba(90, 55, 15, 0.26);
		z-index: 2;
	}

	.sun-sign-board {
		position: relative;
		display: block;
		width: clamp(6rem, 19.5vw, 8.1rem);
		height: clamp(3.9rem, 12.6vw, 5.15rem);
	}

	.sun-sign-face {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		overflow: hidden;
	}

	.sun-sign-safe .sun-sign-board {
		border-radius: 1.15rem;
		background: #fffdf7;
		box-shadow:
			0 0 0 0.16rem #fffdf7,
			0 0.3rem 0.5rem rgba(40, 60, 30, 0.24);
	}

	.sun-sign-safe .sun-sign-face {
		inset: 0.17rem;
		border-radius: 0.98rem;
		background: linear-gradient(180deg, #80d085 0%, #58ad63 55%, #3e8f4b 100%);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.45),
			inset 0 -0.24rem 0 rgba(20, 70, 30, 0.28);
	}

	.sun-sign-unsafe .sun-sign-board {
		background: #fffdf7;
		clip-path: polygon(18% 0, 82% 0, 100% 18%, 100% 82%, 82% 100%, 18% 100%, 0 82%, 0 18%);
		filter: drop-shadow(0 0.28rem 0.42rem rgba(60, 25, 20, 0.26));
	}

	.sun-sign-unsafe .sun-sign-face {
		inset: 0.2rem;
		clip-path: polygon(18% 0, 82% 0, 100% 18%, 100% 82%, 82% 100%, 18% 100%, 0 82%, 0 18%);
		background: linear-gradient(180deg, #f4857b 0%, #e4574f 55%, #c43f38 100%);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.4),
			inset 0 -0.24rem 0 rgba(110, 25, 20, 0.28);
	}

	.sun-sign-shine {
		position: absolute;
		top: 0.18rem;
		left: 12%;
		right: 12%;
		height: 32%;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.4), rgba(255, 255, 255, 0));
		pointer-events: none;
	}

	.sun-sign-bolts {
		position: absolute;
		left: 0.42rem;
		right: 0.42rem;
		display: flex;
		justify-content: space-between;
		pointer-events: none;
	}

	.sun-sign-bolts i {
		display: block;
		width: 0.26rem;
		height: 0.26rem;
		border-radius: 50%;
		background: rgba(255, 253, 247, 0.72);
		box-shadow: inset 0 0.05rem 0.05rem rgba(0, 0, 0, 0.2);
	}

	.sun-sign-glyph {
		position: relative;
		font-size: clamp(1.65rem, 5vw, 2.15rem);
		font-weight: 800;
		line-height: 1;
		color: #fffdf7;
		text-shadow: 0 0.14rem 0 rgba(30, 50, 25, 0.32);
	}

	.sun-sign-post {
		display: block;
		width: 0.5rem;
		height: 1.05rem;
		border-radius: 0 0 0.22rem 0.22rem;
		background: linear-gradient(90deg, #d0995a, #a86d34 60%, #8f5a28);
		box-shadow: 0 0.14rem 0.24rem rgba(60, 40, 20, 0.24);
	}

	.sun-sign-label {
		font-size: clamp(1rem, 2.6vw, 1.18rem);
		font-weight: 800;
		line-height: 1.18;
		padding: 0.14rem 0.68rem;
		border-radius: 999px;
		background: #fffdf7;
		color: #4a342e;
		border: 2px solid rgba(255, 255, 255, 0.9);
		box-shadow: 0 0.14rem 0.3rem rgba(60, 40, 20, 0.18);
		text-align: center;
	}

	.sun-sign.good .sun-sign-board,
	.sun-sign.good .sun-sign-label {
		filter: drop-shadow(0 0 0.35rem rgba(245, 166, 35, 0.55));
	}

	.sun-ghost {
		position: fixed;
		z-index: 60;
		display: grid;
		justify-items: center;
		gap: 0.22rem;
		transform: translate(-50%, -50%) rotate(-5deg) scale(1.08);
		pointer-events: none;
		filter: drop-shadow(0 0.7rem 0.9rem rgba(40, 25, 10, 0.36));
	}

	.sun-ghost-board {
		display: grid;
		place-items: center;
		width: 5.8rem;
		height: 3.7rem;
		border: 0.2rem solid #fffdf7;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1;
		color: #fffdf7;
		text-shadow: 0 0.12rem 0 rgba(30, 50, 25, 0.3);
	}

	.sun-ghost-safe .sun-ghost-board {
		border-radius: 0.95rem;
		background: linear-gradient(180deg, #80d085, #469a52);
	}

	.sun-ghost-unsafe .sun-ghost-board {
		background: linear-gradient(180deg, #f4857b, #c8433c);
		clip-path: polygon(18% 0, 82% 0, 100% 18%, 100% 82%, 82% 100%, 18% 100%, 0 82%, 0 18%);
	}

	.sun-ghost-label {
		padding: 0.1rem 0.62rem;
		border-radius: 999px;
		background: #fffdf7;
		font-size: 0.95rem;
		font-weight: 800;
		color: #4a342e;
		box-shadow: 0 0.14rem 0.3rem rgba(60, 40, 20, 0.2);
	}

	/* ── B — Golden-hour sticker album (dusk-) ─────────────────────────────── */
	.dusk-stage {
		background: linear-gradient(
			180deg,
			#3a2963 0%,
			#763d70 22%,
			#bf546c 40%,
			#ec7c5f 56%,
			#f9a562 70%,
			#ffc57e 82%,
			#7a4a5f 83%,
			#5a3a58 100%
		);
		padding: 0.35rem 0.65rem 0.7rem;
	}

	.dusk-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.dusk-sun-wrap {
		position: absolute;
		top: 41%;
		left: 50%;
		width: 8rem;
		height: 8rem;
		transform: translate(-50%, -50%);
	}

	.dusk-sun {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		background: radial-gradient(
			circle at 50% 42%,
			#fff6c8 0%,
			#ffd36b 42%,
			#ff9d4d 72%,
			rgba(255, 140, 80, 0) 100%
		);
		box-shadow: 0 0 3rem rgba(255, 205, 110, 0.68);
		animation: sc-sun-pulse 4.2s ease-in-out infinite;
	}

	.dusk-cloud {
		position: absolute;
		height: 0.72rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #ffb98a, #f58c8f 55%, #c379b8);
		opacity: 0.82;
		box-shadow:
			1.2rem -0.16rem 0 -0.14rem #ffc79b,
			-0.9rem 0.12rem 0 -0.16rem #e895a2;
		animation: sc-cloud-drift 15s ease-in-out infinite alternate;
	}

	.dusk-cloud-1 {
		top: 1.5rem;
		left: 14%;
		width: 4.6rem;
	}

	.dusk-cloud-2 {
		top: 2.5rem;
		right: 12%;
		width: 3.6rem;
		opacity: 0.68;
		animation-duration: 19s;
		animation-direction: alternate-reverse;
	}

	.dusk-cloud-3 {
		top: 4.2rem;
		left: 38%;
		width: 3rem;
		height: 0.5rem;
		opacity: 0.56;
		animation-duration: 17s;
	}

	.dusk-hills {
		position: absolute;
		inset: 0;
	}

	.dusk-hills i {
		position: absolute;
		display: block;
		border-radius: 50% 50% 0 0;
	}

	.dusk-hill-1 {
		top: 58%;
		left: -14%;
		width: 66%;
		height: 30%;
		background: linear-gradient(180deg, #92476d, #6c3b63);
	}

	.dusk-hill-2 {
		top: 56%;
		right: -16%;
		width: 72%;
		height: 33%;
		background: linear-gradient(180deg, #7f3f69, #5a335b);
	}

	.dusk-hill-3 {
		top: 63%;
		left: 30%;
		width: 48%;
		height: 23%;
		background: #6a3a62;
		opacity: 0.86;
	}

	.dusk-houses {
		position: absolute;
		top: 46%;
		left: 3%;
		right: 3%;
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
	}

	.dusk-house {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		border-radius: 0.16rem 0.16rem 0 0;
		background: linear-gradient(180deg, #4a2f58, #35223f);
		box-shadow: 0 0.2rem 0.35rem rgba(30, 12, 30, 0.35);
	}

	.dusk-house::before {
		content: '';
		position: absolute;
		top: -0.6rem;
		left: -8%;
		right: -8%;
		height: 0.68rem;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		background: #3a2447;
	}

	.dusk-house-1 {
		width: 3.5rem;
		height: 2.5rem;
	}

	.dusk-house-2 {
		width: 4.2rem;
		height: 3rem;
	}

	.dusk-house-3 {
		width: 3.1rem;
		height: 2.2rem;
	}

	.dusk-house i {
		display: block;
		width: 0.56rem;
		height: 0.66rem;
		border-radius: 0.1rem;
		background: linear-gradient(180deg, #ffe9a8, #f5b955);
		box-shadow: 0 0 0.6rem rgba(255, 205, 105, 0.75);
		animation: dusk-window-glow 5.2s ease-in-out infinite;
	}

	.dusk-house i:nth-child(2) {
		animation-delay: 1.4s;
	}

	.dusk-house i:nth-child(3) {
		animation-delay: 2.6s;
	}

	@keyframes dusk-window-glow {
		0%,
		100% {
			opacity: 0.82;
		}
		50% {
			opacity: 1;
		}
	}

	.dusk-lights {
		position: absolute;
		top: 0.42rem;
		left: 4%;
		right: 4%;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		padding: 0 0.5rem;
		z-index: 1;
	}

	.dusk-lights::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: -0.1rem;
		height: 1.15rem;
		border-bottom: 2px solid rgba(62, 34, 48, 0.7);
		border-radius: 0 0 50% 50%;
	}

	.dusk-bulb {
		position: relative;
		display: block;
		width: 0.46rem;
		height: 0.46rem;
		margin-top: 0.62rem;
		border-radius: 50%;
		background: #fff1bd;
		box-shadow:
			0 0 0.45rem 0.12rem rgba(255, 216, 130, 0.72),
			0 0.12rem 0 0 #8a5a3e;
		animation: dusk-bulb-twinkle 2.8s ease-in-out infinite;
		animation-delay: var(--bd, 0ms);
	}

	.dusk-bulb:nth-child(2n) {
		margin-top: 0.92rem;
		background: #ffd7c4;
		box-shadow:
			0 0 0.45rem 0.12rem rgba(255, 180, 150, 0.7),
			0 0.12rem 0 0 #8a5a3e;
	}

	.dusk-bulb:nth-child(3n) {
		margin-top: 0.44rem;
	}

	.dusk-bulb:nth-child(5) {
		margin-top: 1.02rem;
	}

	@keyframes dusk-bulb-twinkle {
		0%,
		100% {
			opacity: 0.72;
			transform: scale(0.92);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	.dusk-road {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 18%;
		border-top: 0.3rem solid #f5c17b;
		background: linear-gradient(180deg, #74485e 0%, #563456 100%);
	}

	.dusk-road-line {
		position: absolute;
		left: 6%;
		right: 6%;
		bottom: 1.1rem;
		height: 0.2rem;
		border-radius: 999px;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 214, 150, 0.78) 0 1.1rem,
			transparent 1.1rem 2rem
		);
		opacity: 0.75;
	}

	.dusk-zebra {
		position: absolute;
		left: 8%;
		bottom: 0.28rem;
		display: flex;
		gap: 0.42rem;
		opacity: 0.62;
	}

	.dusk-zebra i {
		display: block;
		width: 0.8rem;
		height: 1.1rem;
		border-radius: 0.1rem;
		background: #ffd9a8;
		transform: skewX(-16deg);
	}

	.dusk-mote {
		position: absolute;
		width: 0.26rem;
		height: 0.26rem;
		border-radius: 50%;
		background: #fff0b8;
		box-shadow: 0 0 0.4rem 0.1rem rgba(255, 225, 150, 0.75);
		opacity: 0.7;
		animation: dusk-mote-float 6.5s ease-in-out infinite;
		animation-delay: var(--md, 0ms);
	}

	@keyframes dusk-mote-float {
		0%,
		100% {
			transform: translate(0, 0);
			opacity: 0.35;
		}
		50% {
			transform: translate(0.4rem, -0.7rem);
			opacity: 0.9;
		}
	}

	.dusk-top {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 0.4rem;
		padding: 1.6rem 0.45rem 0.2rem;
	}

	.dusk-bunny {
		width: 4rem;
		height: 4rem;
		margin-bottom: 0.2rem;
		filter: drop-shadow(0.25rem 0.4rem 0.25rem rgba(35, 14, 35, 0.45));
	}

	.dusk-photo {
		position: relative;
		flex: none;
		display: grid;
		justify-items: center;
		gap: 0.2rem;
		padding: 0.4rem 0.4rem 0.5rem;
		border-radius: 0.6rem;
		background: linear-gradient(180deg, #fffdf6, #fbf0dc);
		box-shadow:
			0 0.5rem 1rem rgba(35, 15, 35, 0.42),
			0 0 0 2px rgba(255, 255, 255, 0.5) inset;
		transform: rotate(-2deg);
		cursor: grab;
		touch-action: none;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			opacity 180ms ease;
		-webkit-tap-highlight-color: transparent;
	}

	.dusk-photo:not(.dragging):hover {
		transform: rotate(0deg) translateY(-0.2rem) scale(1.02);
		box-shadow:
			0 0 0 0.2rem #f5a623,
			0 0.6rem 1.1rem rgba(35, 15, 35, 0.42);
	}

	.dusk-photo:focus-visible {
		outline: 4px solid #5aa9e6;
		outline-offset: 3px;
	}

	.dusk-photo.dragging {
		opacity: 0.36;
		transform: scale(0.95) rotate(0deg);
		cursor: grabbing;
	}

	.dusk-tape {
		position: absolute;
		top: -0.56rem;
		left: 50%;
		width: 3.3rem;
		height: 1rem;
		transform: translateX(-50%) rotate(-2deg);
		background: repeating-linear-gradient(
			45deg,
			rgba(255, 214, 140, 0.92) 0 0.32rem,
			rgba(255, 241, 208, 0.92) 0.32rem 0.64rem
		);
		border-radius: 0.1rem;
		box-shadow: 0 0.1rem 0.22rem rgba(60, 30, 20, 0.24);
		z-index: 2;
	}

	.dusk-photo-art {
		display: block;
		width: clamp(7.8rem, 23vw, 9.7rem);
		aspect-ratio: 1;
		border-radius: 0.42rem;
		overflow: hidden;
		background: #d8e8f0;
		box-shadow: inset 0 0 0 2px rgba(120, 70, 60, 0.16);
	}

	.dusk-photo-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dusk-photo-dots {
		display: flex;
		gap: 0.26rem;
		padding-top: 0.08rem;
	}

	.dusk-photo-dots i {
		display: block;
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: #e7b56c;
	}

	.dusk-lamp {
		position: relative;
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-bottom: 0.2rem;
	}

	.dusk-lamp-glow {
		position: absolute;
		top: -0.9rem;
		left: 50%;
		width: 4.2rem;
		height: 4.2rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 205, 110, 0.75), transparent 68%);
		opacity: 0.72;
		pointer-events: none;
		transition: opacity 220ms ease;
	}

	.dusk-lamp.lit .dusk-lamp-glow {
		opacity: 1;
	}

	.dusk-lamp-head {
		position: relative;
		width: 1.7rem;
		height: 1.05rem;
		border-radius: 0.7rem 0.7rem 0.2rem 0.2rem;
		background: linear-gradient(180deg, #ffd77a, #f5a623);
		border: 0.14rem solid #fff3d6;
		box-shadow: 0 0 0.8rem rgba(255, 205, 110, 0.85);
	}

	.dusk-lamp-pole {
		width: 0.32rem;
		height: 2.35rem;
		border-radius: 0 0 0.2rem 0.2rem;
		background: linear-gradient(90deg, #6e4660, #4a2e48);
		box-shadow: 0 0.14rem 0.2rem rgba(30, 12, 30, 0.32);
	}

	.dusk-signs {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem;
		margin-top: 0.35rem;
		padding: 0 0.2rem;
	}

	.dusk-sign {
		padding: 0.5rem 0.5rem 0.55rem;
		border-radius: 1.35rem;
		background: #fffdf6;
		border: 4px solid #fffdf6;
		box-shadow:
			0 0.42rem 0 rgba(56, 24, 44, 0.46),
			0 0.72rem 1.2rem rgba(34, 12, 30, 0.38);
		transform: rotate(-1.6deg);
		gap: 0.32rem;
		cursor: pointer;
		touch-action: manipulation;
	}

	.dusk-sign:nth-child(2) {
		transform: rotate(1.6deg);
	}

	.dusk-sign:not(:disabled):not(.good):not(.wrong):not(.hot):hover {
		transform: translateY(-0.26rem) rotate(0deg) scale(1.025);
		box-shadow:
			0 0 0 0.2rem #f5a623,
			0 0.5rem 0 rgba(56, 24, 44, 0.4),
			0 0.85rem 1.3rem rgba(34, 12, 30, 0.4);
	}

	.dusk-sign:not(:disabled):active {
		transform: translateY(0.06rem) rotate(0deg) scale(0.985);
	}

	.dusk-sign.hot {
		transform: translateY(-0.34rem) rotate(0deg) scale(1.05);
		background: #fff6e2;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.35),
			0 0 1.5rem rgba(245, 166, 35, 0.55),
			0 0.55rem 0 rgba(56, 24, 44, 0.4);
	}

	.dusk-star {
		position: absolute;
		top: -0.56rem;
		left: -0.42rem;
		display: grid;
		place-items: center;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #ffd166, #f5a623);
		border: 0.16rem solid #fffdf6;
		color: #fffdf7;
		font-size: 0.8rem;
		line-height: 1;
		box-shadow: 0 0.16rem 0.3rem rgba(70, 30, 20, 0.28);
		z-index: 2;
	}

	.dusk-plate {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		max-width: 9.4rem;
		padding: 0.62rem 0.5rem 0.66rem;
		border-radius: 1.05rem;
		overflow: hidden;
		border: 0.16rem solid rgba(255, 253, 246, 0.92);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.42),
			inset 0 -0.24rem 0 rgba(40, 20, 20, 0.22);
	}

	.dusk-plate::before {
		content: '';
		position: absolute;
		inset: 0.28rem;
		border: 2px dashed rgba(255, 253, 246, 0.5);
		border-radius: 0.72rem;
		pointer-events: none;
	}

	.dusk-plate-safe {
		background: linear-gradient(180deg, #7ecc83 0%, #55aa60 55%, #3d8d4a 100%);
	}

	.dusk-plate-unsafe {
		background: linear-gradient(180deg, #f4857b 0%, #e4574f 55%, #c33f38 100%);
	}

	.dusk-plate-shine {
		position: absolute;
		top: 0.2rem;
		left: 14%;
		right: 14%;
		height: 32%;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.38), rgba(255, 255, 255, 0));
		pointer-events: none;
	}

	.dusk-plate-glyph {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.35rem;
		height: 2.35rem;
		border-radius: 50%;
		background: rgba(255, 253, 246, 0.2);
		border: 0.15rem solid rgba(255, 253, 246, 0.75);
		font-size: 1.35rem;
		font-weight: 800;
		line-height: 1;
		color: #fffdf7;
		text-shadow: 0 0.12rem 0 rgba(30, 20, 20, 0.26);
	}

	.dusk-sign-label {
		position: relative;
		z-index: 1;
		font-size: clamp(1rem, 2.6vw, 1.2rem);
		font-weight: 800;
		line-height: 1.18;
		padding: 0.14rem 0.72rem;
		border-radius: 999px;
		background: #fffdf6;
		color: #4a342e;
		box-shadow: 0 0.14rem 0.28rem rgba(50, 25, 25, 0.24);
		text-align: center;
	}

	.dusk-sign.good .dusk-label,
	.dusk-sign.good .dusk-sign-label {
		color: #4a342e;
	}

	.dusk-peel {
		position: absolute;
		right: -0.28rem;
		bottom: -0.28rem;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 0 0 1.1rem 0;
		background: linear-gradient(135deg, transparent 46%, #ffe9c0 48%, #f3c584 100%);
		box-shadow: -2px -2px 4px rgba(40, 18, 20, 0.18);
		pointer-events: none;
	}

	.dusk-ghost {
		position: fixed;
		z-index: 60;
		display: grid;
		justify-items: center;
		padding: 0.28rem 0.28rem 0.5rem;
		border-radius: 0.5rem;
		background: #fffdf6;
		transform: translate(-50%, -50%) rotate(4deg) scale(1.06);
		pointer-events: none;
		box-shadow: 0 0.75rem 1.15rem rgba(30, 12, 30, 0.45);
	}

	.dusk-ghost-tape {
		position: absolute;
		top: -0.42rem;
		left: 50%;
		width: 2.3rem;
		height: 0.72rem;
		transform: translateX(-50%) rotate(-3deg);
		background: rgba(255, 224, 160, 0.92);
		border-radius: 0.08rem;
	}

	.dusk-ghost-art {
		display: block;
		width: 4.8rem;
		height: 4.8rem;
		border-radius: 0.34rem;
		overflow: hidden;
		background: #d8e8f0;
	}

	.dusk-ghost-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	/* ── C — Moonlight glow signs (moon-) ──────────────────────────────────── */
	.moon-stage {
		background: linear-gradient(
			180deg,
			#0b1130 0%,
			#151d4f 30%,
			#27276a 54%,
			#44387c 74%,
			#2a2a5c 100%
		);
		border-color: #2e3777;
		padding: 0.35rem 0.6rem 0.7rem;
		color: #f6f1ff;
	}

	.moon-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.moon-stars {
		position: absolute;
		inset: 0;
	}

	.moon-stars i {
		position: absolute;
		display: block;
		border-radius: 50%;
		background: #fff8dc;
		box-shadow: 0 0 0.35rem 0.08rem rgba(255, 244, 200, 0.7);
		animation: moon-star-twinkle 3.2s ease-in-out infinite;
		animation-delay: var(--sd, 0ms);
	}

	@keyframes moon-star-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.8);
		}
		50% {
			opacity: 1;
			transform: scale(1.15);
		}
	}

	.moon-moon {
		position: absolute;
		top: 2.2rem;
		right: 8%;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		box-shadow: inset -0.82rem -0.32rem 0 0 #ffe9a8;
		filter: drop-shadow(0 0 0.9rem rgba(255, 233, 168, 0.55));
		transform: rotate(-18deg);
		animation: moon-float 5.2s ease-in-out infinite;
	}

	@keyframes moon-float {
		0%,
		100% {
			transform: rotate(-18deg) translateY(0);
		}
		50% {
			transform: rotate(-18deg) translateY(-0.24rem);
		}
	}

	.moon-shoot {
		position: absolute;
		top: 3.4rem;
		left: 18%;
		width: 3.4rem;
		height: 0.14rem;
		border-radius: 999px;
		background: linear-gradient(90deg, rgba(255, 246, 210, 0), #fff6d2);
		opacity: 0;
		animation: moon-shoot 8s ease-in-out infinite;
	}

	@keyframes moon-shoot {
		0%,
		86%,
		100% {
			opacity: 0;
			transform: translate(0, 0) rotate(-24deg);
		}
		90% {
			opacity: 0.9;
			transform: translate(2.4rem, 1.1rem) rotate(-24deg);
		}
		94% {
			opacity: 0;
			transform: translate(4.4rem, 2rem) rotate(-24deg);
		}
	}

	.moon-hills {
		position: absolute;
		inset: 0;
	}

	.moon-hills i {
		position: absolute;
		display: block;
		border-radius: 50% 50% 0 0;
	}

	.moon-hill-1 {
		top: 44%;
		left: -16%;
		width: 70%;
		height: 40%;
		background: linear-gradient(180deg, #1d2457, #141a44);
	}

	.moon-hill-2 {
		top: 42%;
		right: -18%;
		width: 74%;
		height: 44%;
		background: linear-gradient(180deg, #232a63, #171d4c);
	}

	.moon-houses {
		position: absolute;
		top: 45%;
		left: 3%;
		right: 3%;
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
	}

	.moon-house {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.28rem;
		border-radius: 0.14rem 0.14rem 0 0;
		background: linear-gradient(180deg, #1a2150, #101638);
		box-shadow: 0 0.2rem 0.4rem rgba(0, 0, 10, 0.45);
	}

	.moon-house::before {
		content: '';
		position: absolute;
		top: -0.56rem;
		left: -8%;
		right: -8%;
		height: 0.64rem;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		background: #141a44;
	}

	.moon-house-1 {
		width: 3.4rem;
		height: 2.4rem;
	}

	.moon-house-2 {
		width: 4.2rem;
		height: 2.9rem;
	}

	.moon-house-3 {
		width: 3rem;
		height: 2.1rem;
	}

	.moon-house i {
		display: block;
		width: 0.52rem;
		height: 0.62rem;
		border-radius: 0.1rem;
		background: linear-gradient(180deg, #fff0b8, #f5b955);
		box-shadow: 0 0 0.65rem rgba(255, 205, 105, 0.8);
		animation: dusk-window-glow 4.6s ease-in-out infinite;
	}

	.moon-house i:nth-child(2) {
		animation-delay: 1.2s;
	}

	.moon-house i:nth-child(3) {
		animation-delay: 2.4s;
	}

	.moon-road {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 42%;
		background: linear-gradient(180deg, #262b5e 0%, #191d47 55%, #121538 100%);
		border-top: 0.36rem solid #3a4288;
		box-shadow: inset 0 0.3rem 0.5rem rgba(0, 0, 20, 0.5);
	}

	.moon-kerb {
		position: absolute;
		left: 0;
		right: 0;
		top: -0.36rem;
		height: 0.36rem;
		background: repeating-linear-gradient(90deg, #3f4792 0 2.2rem, #2c3374 2.2rem 4.4rem);
	}

	.moon-zebra {
		position: absolute;
		left: 5%;
		bottom: 0.45rem;
		display: flex;
		gap: 0.6rem;
		opacity: 0.62;
	}

	.moon-zebra i {
		display: block;
		width: 1.45rem;
		height: 3.1rem;
		border-radius: 0.16rem;
		background: linear-gradient(180deg, #d8e4ff, #8fa4e8);
		transform: skewX(-16deg);
		box-shadow: 0 0 0.7rem rgba(150, 180, 255, 0.35);
	}

	.moon-firefly {
		position: absolute;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #ffe98a;
		box-shadow:
			0 0 0.5rem 0.14rem rgba(255, 225, 110, 0.75),
			0 0 1.1rem 0.3rem rgba(255, 200, 90, 0.35);
		animation: moon-firefly-drift 7s ease-in-out infinite;
		animation-delay: var(--ffd, 0ms);
	}

	@keyframes moon-firefly-drift {
		0%,
		100% {
			transform: translate(0, 0);
			opacity: 0.25;
		}
		50% {
			transform: translate(0.5rem, -0.8rem);
			opacity: 1;
		}
	}

	.moon-top {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 0.4rem;
		padding: 1.35rem 0.45rem 0.15rem;
	}

	.moon-bunny {
		width: 4rem;
		height: 4rem;
		margin-bottom: 0.2rem;
		filter: drop-shadow(0 0.35rem 0.45rem rgba(0, 0, 15, 0.6));
	}

	.moon-frame {
		position: relative;
		flex: none;
		padding: 0.4rem;
		border-radius: 1.15rem;
		background: linear-gradient(180deg, #3b448d, #20265a);
		box-shadow:
			0 0 0 0.16rem rgba(255, 233, 168, 0.55),
			0 0 1.4rem rgba(255, 210, 110, 0.42),
			0 0.5rem 0.9rem rgba(0, 0, 20, 0.55);
		transform: rotate(-1.2deg);
		transition:
			transform 240ms ease,
			box-shadow 240ms ease;
	}

	.moon-frame.good {
		transform: rotate(0deg) translateY(-0.18rem) scale(1.03);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 1.8rem rgba(245, 166, 35, 0.65),
			0 0.5rem 0.9rem rgba(0, 0, 20, 0.55);
	}

	.moon-frame-glow {
		position: absolute;
		inset: -0.7rem;
		border-radius: 1.6rem;
		background: radial-gradient(circle, rgba(255, 214, 130, 0.35), transparent 68%);
		pointer-events: none;
		animation: moon-halo-pulse 3.4s ease-in-out infinite;
	}

	@keyframes moon-halo-pulse {
		0%,
		100% {
			opacity: 0.55;
			transform: scale(0.97);
		}
		50% {
			opacity: 0.95;
			transform: scale(1.04);
		}
	}

	.moon-photo {
		position: relative;
		display: block;
		width: clamp(7.8rem, 23vw, 9.7rem);
		aspect-ratio: 1;
		border-radius: 0.8rem;
		overflow: hidden;
		background: #1b2250;
		box-shadow: inset 0 0 0 0.16rem rgba(255, 255, 255, 0.14);
	}

	.moon-photo :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		opacity: 0.94;
		filter: saturate(0.92) brightness(0.94) contrast(1.04);
	}

	.moon-frame-spark {
		position: absolute;
		color: #ffe9a8;
		font-size: 0.9rem;
		line-height: 1;
		text-shadow: 0 0 0.5rem rgba(255, 233, 168, 0.9);
		animation: moon-spark-pulse 2.4s ease-in-out infinite;
		pointer-events: none;
	}

	.moon-frame-spark-1 {
		top: -0.62rem;
		left: -0.5rem;
	}

	.moon-frame-spark-2 {
		right: -0.55rem;
		bottom: -0.4rem;
		font-size: 0.72rem;
		animation-delay: 1.1s;
	}

	@keyframes moon-spark-pulse {
		0%,
		100% {
			opacity: 0.4;
			transform: scale(0.85) rotate(0deg);
		}
		50% {
			opacity: 1;
			transform: scale(1.12) rotate(12deg);
		}
	}

	.moon-lamp {
		position: relative;
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-bottom: 0.2rem;
	}

	.moon-lamp-cone {
		position: absolute;
		top: 0.7rem;
		left: 50%;
		width: 6.4rem;
		height: 5.5rem;
		transform: translateX(-50%);
		clip-path: polygon(44% 0, 56% 0, 100% 100%, 0 100%);
		background: linear-gradient(180deg, rgba(255, 233, 168, 0.42), rgba(255, 233, 168, 0));
		pointer-events: none;
		animation: moon-cone-breathe 4.4s ease-in-out infinite;
	}

	@keyframes moon-cone-breathe {
		0%,
		100% {
			opacity: 0.6;
		}
		50% {
			opacity: 1;
		}
	}

	.moon-lamp-glow {
		position: absolute;
		top: -0.75rem;
		left: 50%;
		width: 3.6rem;
		height: 3.6rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 226, 140, 0.85), transparent 68%);
		pointer-events: none;
	}

	.moon-lamp-head {
		position: relative;
		width: 1.55rem;
		height: 0.9rem;
		border-radius: 0.55rem 0.55rem 0.16rem 0.16rem;
		background: linear-gradient(180deg, #fff3c2, #ffc857);
		box-shadow: 0 0 0.9rem rgba(255, 220, 130, 0.9);
	}

	.moon-lamp-pole {
		width: 0.32rem;
		height: 2.25rem;
		border-radius: 0 0 0.2rem 0.2rem;
		background: linear-gradient(90deg, #4a539c, #262d6a);
		box-shadow: 0 0.14rem 0.24rem rgba(0, 0, 20, 0.5);
	}

	.moon-signs {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem;
		align-items: stretch;
	}

	.moon-sign {
		min-height: 12.2rem;
		padding: 0.5rem 0.5rem 0.6rem;
		border-radius: 1.25rem;
		background: rgba(14, 20, 56, 0.72);
		border: 2px solid rgba(173, 194, 255, 0.24);
		box-shadow:
			inset 0 0 1.3rem rgba(88, 120, 255, 0.18),
			0 0.36rem 0 rgba(4, 7, 24, 0.55);
		overflow: hidden;
		gap: 0;
		touch-action: none;
		cursor: grab;
	}

	.moon-sign:not(:disabled):not(.good):not(.wrong):not(.lifting):not(.armed):hover {
		border-color: rgba(255, 214, 130, 0.65);
		box-shadow:
			inset 0 0 1.4rem rgba(120, 150, 255, 0.26),
			0 0 1.1rem rgba(255, 214, 130, 0.28),
			0 0.36rem 0 rgba(4, 7, 24, 0.55);
	}

	.moon-sign:not(:disabled):not(.good):not(.wrong):not(.lifting):not(.armed):hover .moon-board {
		transform: translateY(-0.18rem) scale(1.03);
	}

	.moon-sign.lifting {
		cursor: grabbing;
	}

	.moon-beam {
		position: absolute;
		left: 50%;
		top: 8%;
		width: 75%;
		height: 62%;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(ellipse at center, rgba(255, 222, 140, 0.14), transparent 68%);
		pointer-events: none;
		transition: opacity 160ms ease;
	}

	.moon-sign-armed .moon-beam,
	.moon-sign.armed .moon-beam {
		background: radial-gradient(ellipse at center, rgba(255, 214, 130, 0.34), transparent 70%);
	}

	.moon-post {
		position: absolute;
		left: 50%;
		bottom: 0.5rem;
		width: 0.56rem;
		height: 78%;
		transform: translateX(-50%);
		border-radius: 0.3rem;
		background: linear-gradient(90deg, #262e68, #4d58a6 45%, #2b3474);
		box-shadow: 0 0 0.6rem rgba(110, 140, 255, 0.3);
		pointer-events: none;
	}

	.moon-rail {
		position: absolute;
		left: 16%;
		right: 16%;
		top: 1.55rem;
		height: 0;
		border-top: 2px dashed rgba(255, 224, 150, 0.4);
		pointer-events: none;
		transition: border-color 160ms ease;
	}

	.moon-rail i {
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 0.68rem;
		height: 0.68rem;
		transform: translateX(-50%) rotate(45deg);
		border-radius: 0.14rem;
		background: rgba(255, 224, 150, 0.5);
		box-shadow: 0 0 0.4rem rgba(255, 224, 150, 0.35);
		transition:
			background-color 160ms ease,
			box-shadow 160ms ease;
	}

	.moon-sign.armed .moon-rail {
		border-color: #f5a623;
	}

	.moon-sign.armed .moon-rail i {
		background: #ffd166;
		box-shadow: 0 0 0.8rem rgba(255, 209, 102, 0.95);
	}

	.moon-base {
		position: absolute;
		left: 50%;
		bottom: 0.34rem;
		width: 2.6rem;
		height: 0.5rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #3a438e, #1e255e);
		box-shadow: 0 0 0.5rem rgba(100, 130, 255, 0.28);
		pointer-events: none;
	}

	.moon-lift {
		position: absolute;
		left: 50%;
		bottom: 0.9rem;
		transform: translate(-50%, calc(var(--lift, 0px) * -1));
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.34rem;
		width: 100%;
		padding: 0 0.3rem;
		pointer-events: none;
		transition: transform 170ms cubic-bezier(0.3, 1.4, 0.5, 1);
		will-change: transform;
	}

	.moon-sign.lifting .moon-lift {
		transition: none;
	}

	.moon-board {
		position: relative;
		display: grid;
		place-items: center;
		width: clamp(5.2rem, 16vw, 6.9rem);
		height: clamp(3.3rem, 10.4vw, 4.35rem);
		border-radius: 0.95rem;
		border: 0.16rem solid rgba(255, 255, 255, 0.88);
		overflow: hidden;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.moon-sign-safe .moon-board {
		background: linear-gradient(180deg, #8be3a2 0%, #4fc27a 52%, #2f9a62 100%);
		box-shadow:
			0 0 1.25rem rgba(94, 231, 160, 0.7),
			0 0 0 0.18rem rgba(94, 231, 160, 0.24),
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.45),
			inset 0 -0.24rem 0 rgba(10, 70, 40, 0.3);
	}

	.moon-sign-unsafe .moon-board {
		background: linear-gradient(180deg, #ff9b8f 0%, #f26159 52%, #cd403a 100%);
		box-shadow:
			0 0 1.25rem rgba(255, 122, 112, 0.7),
			0 0 0 0.18rem rgba(255, 122, 112, 0.24),
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.42),
			inset 0 -0.24rem 0 rgba(110, 20, 20, 0.3);
	}

	.moon-board-shine {
		position: absolute;
		top: 0.18rem;
		left: 12%;
		right: 12%;
		height: 30%;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.45), rgba(255, 255, 255, 0));
		pointer-events: none;
	}

	.moon-glyph {
		position: relative;
		font-size: clamp(1.55rem, 4.6vw, 2rem);
		font-weight: 800;
		line-height: 1;
		color: #fffdf7;
		text-shadow: 0 0 0.7rem rgba(255, 255, 255, 0.75);
	}

	.moon-label {
		font-size: clamp(0.95rem, 2.5vw, 1.12rem);
		font-weight: 800;
		line-height: 1.16;
		padding: 0.12rem 0.65rem;
		border-radius: 999px;
		background: rgba(10, 15, 44, 0.88);
		border: 1.5px solid rgba(199, 214, 255, 0.42);
		color: #f6f1ff;
		text-align: center;
		box-shadow: 0 0.16rem 0.4rem rgba(0, 0, 15, 0.45);
	}

	.moon-arrow {
		position: absolute;
		left: 50%;
		top: 0.5rem;
		transform: translateX(-50%);
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1;
		color: rgba(255, 224, 150, 0.8);
		animation: moon-arrow-pulse 1.9s ease-in-out infinite;
		pointer-events: none;
	}

	@keyframes moon-arrow-pulse {
		0%,
		100% {
			transform: translateX(-50%) translateY(0.14rem);
			opacity: 0.55;
		}
		50% {
			transform: translateX(-50%) translateY(-0.12rem);
			opacity: 1;
		}
	}

	.moon-sign.armed {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.6rem rgba(245, 166, 35, 0.55),
			inset 0 0 1.3rem rgba(245, 166, 35, 0.22);
	}

	.moon-sign.armed .moon-board {
		transform: scale(1.05);
	}

	.moon-sign.good .moon-label,
	.moon-sign.wrong .moon-label {
		color: inherit;
		border-color: currentColor;
		background: rgba(255, 255, 255, 0.55);
	}

	.moon-sign.good .moon-post,
	.moon-sign.wrong .moon-post {
		opacity: 0.65;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1.1rem 0.8rem 1.25rem;
	}

	.sc-done-tag {
		display: inline-block;
		margin-bottom: 0.55rem;
		padding: 0.16rem 0.62rem;
		border-radius: 999px;
		background: #ffe6c2;
		color: #8f5a1e;
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.sc-win-art {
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
		box-shadow: 0 0.3rem 0.7rem rgba(160, 120, 60, 0.16);
	}

	.sc-win-cue {
		display: block;
		width: 4.4rem;
		height: 4.4rem;
	}

	.sc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sc-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.5rem;
		margin: 0.2rem 0 0.65rem;
		color: #f5a623;
		font-size: 1.6rem;
		line-height: 1;
		text-shadow: 0 0.14rem 0 rgba(190, 120, 20, 0.3);
	}

	.sc-win-stars span {
		display: inline-block;
		animation: sc-star-bounce 1.8s ease-in-out infinite;
	}

	.sc-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
		animation-delay: 0.24s;
	}

	.sc-win-stars span:nth-child(3) {
		animation-delay: 0.48s;
	}

	@keyframes sc-star-bounce {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-0.2rem) scale(1.12);
		}
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.proto-done p {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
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
		overflow-wrap: anywhere;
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

	.cue-art :global(svg),
	.cue-art :global(.lumi-sun) {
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

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 52rem) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}

		.proto-state {
			position: static;
		}
	}

	@media (max-width: 34rem) {
		.proto-banner {
			padding: 0.9rem 0.85rem;
		}

		.proto-banner h1 {
			font-size: 1.35rem;
		}

		.proto-tabs {
			gap: 0.4rem;
		}

		.proto-tab {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.26rem;
			padding: 0.48rem 0.5rem;
			min-height: 4rem;
		}

		.proto-tab-key {
			width: 1.55rem;
			height: 1.55rem;
			font-size: 0.82rem;
		}

		.proto-tab-copy strong {
			font-size: 0.8rem;
			line-height: 1.15;
			overflow-wrap: anywhere;
		}

		.proto-tab-copy small {
			display: none;
		}

		.proto-play-card {
			padding: 0.85rem 0.7rem 0.8rem;
		}

		.proto-title {
			font-size: 1.5rem;
		}

		.sc-question {
			padding: 0.5rem 0.55rem 0.48rem;
			border-radius: 1rem;
		}

		.sc-prompt {
			font-size: 1.32rem;
		}

		.sc-hint {
			font-size: 0.82rem;
		}

		.sc-helper {
			font-size: 0.8rem;
			padding: 0.28rem 0.45rem;
		}

		.sc-stage {
			border-radius: 1.15rem;
		}

		.sun-stage {
			padding: 0.3rem 0.4rem 0.55rem;
		}

		.sun-top {
			padding: 1.05rem 0.3rem 0.1rem;
		}

		.sun-bunny {
			width: 2.9rem;
			height: 2.9rem;
		}

		.sun-photo {
			width: 7.3rem;
		}

		.sun-frame {
			padding: 0.3rem 0.3rem 0.5rem;
		}

		.sun-lamp-head i {
			width: 0.58rem;
			height: 0.58rem;
		}

		.sun-lamp-pole {
			height: 1.45rem;
		}

		.sun-sun {
			top: 0.5rem;
			right: 6%;
			width: 2.7rem;
			height: 2.7rem;
		}

		.sun-cloud-1 {
			left: 24%;
			width: 3.1rem;
		}

		.sun-cloud-2 {
			display: none;
		}

		.sun-cloud-3 {
			right: 30%;
			width: 2.1rem;
		}

		.sun-bunting i {
			width: 0.72rem;
			height: 0.8rem;
		}

		.sun-house-1 {
			width: 2.5rem;
		}

		.sun-house-2 {
			width: 3rem;
		}

		.sun-house-3 {
			width: 2.2rem;
		}

		.sun-zebra {
			gap: 0.4rem;
		}

		.sun-zebra i {
			width: 1rem;
			height: 2.5rem;
		}

		.sun-socket {
			width: 3.9rem;
			height: 3.15rem;
		}

		.sun-kerb-zone {
			padding: 0.28rem 0 0.32rem;
		}

		.sun-signs {
			gap: 0.45rem;
		}

		.sun-sign {
			padding: 0.34rem 0.3rem 0.42rem;
			border-radius: 1rem;
		}

		.sun-sign-board {
			width: clamp(4.9rem, 23vw, 6rem);
			height: clamp(3.25rem, 15vw, 3.9rem);
		}

		.sun-sign-glyph {
			font-size: 1.55rem;
		}

		.sun-sign-post {
			height: 0.8rem;
			width: 0.42rem;
		}

		.sun-sign-label {
			font-size: 0.95rem;
			padding: 0.1rem 0.45rem;
		}

		.dusk-stage {
			padding: 0.3rem 0.45rem 0.55rem;
		}

		.dusk-top {
			padding: 1.35rem 0.3rem 0.12rem;
		}

		.dusk-bunny {
			width: 2.9rem;
			height: 2.9rem;
		}

		.dusk-photo {
			padding: 0.3rem 0.3rem 0.42rem;
		}

		.dusk-photo-art {
			width: 7.3rem;
		}

		.dusk-lamp-pole {
			height: 1.8rem;
		}

		.dusk-cloud-1 {
			left: 20%;
			width: 3.2rem;
		}

		.dusk-cloud-2 {
			width: 2.6rem;
			right: 8%;
		}

		.dusk-bulb {
			width: 0.36rem;
			height: 0.36rem;
		}

		.dusk-house-1 {
			width: 2.5rem;
		}

		.dusk-house-2 {
			width: 3rem;
		}

		.dusk-house-3 {
			width: 2.2rem;
		}

		.dusk-signs {
			gap: 0.5rem;
			padding: 0 0.05rem;
		}

		.dusk-sign {
			padding: 0.36rem 0.32rem 0.42rem;
			border-radius: 1.05rem;
			border-width: 3px;
		}

		.dusk-plate {
			padding: 0.42rem 0.3rem 0.46rem;
			border-radius: 0.82rem;
		}

		.dusk-plate-glyph {
			width: 1.85rem;
			height: 1.85rem;
			font-size: 1.1rem;
		}

		.dusk-sign-label {
			font-size: 0.92rem;
			padding: 0.1rem 0.45rem;
		}

		.moon-stage {
			padding: 0.3rem 0.45rem 0.55rem;
		}

		.moon-top {
			padding: 1.05rem 0.3rem 0.1rem;
		}

		.moon-bunny {
			width: 2.9rem;
			height: 2.9rem;
		}

		.moon-photo {
			width: 7.3rem;
		}

		.moon-frame {
			padding: 0.3rem;
			border-radius: 0.95rem;
		}

		.moon-moon {
			top: 1.8rem;
			width: 2.3rem;
			height: 2.3rem;
		}

		.moon-lamp-pole {
			height: 1.8rem;
		}

		.moon-lamp-cone {
			width: 4.6rem;
			height: 4.2rem;
		}

		.moon-signs {
			gap: 0.45rem;
		}

		.moon-sign {
			min-height: 11rem;
			padding: 0.4rem 0.3rem 0.5rem;
		}

		.moon-board {
			width: 4.7rem;
			height: 3.05rem;
			border-radius: 0.8rem;
		}

		.moon-glyph {
			font-size: 1.45rem;
		}

		.moon-lift {
			bottom: 0.8rem;
			gap: 0.26rem;
			padding: 0 0.15rem;
		}

		.moon-label {
			font-size: 0.9rem;
			padding: 0.1rem 0.45rem;
		}

		.moon-rail {
			top: 1.35rem;
		}

		.moon-post {
			height: 74%;
		}

		.moon-house-1 {
			width: 2.5rem;
		}

		.moon-house-2 {
			width: 3rem;
		}

		.moon-house-3 {
			width: 2.2rem;
		}

		.moon-zebra i {
			width: 1rem;
			height: 2.4rem;
		}

		.sc-win-cue {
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

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after {
			transition-duration: 0s !important;
			transition-delay: 0s !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.idle-bob-btn),
		.proto-shell :global(.idle-pulse),
		.sun-sun,
		.sun-sun :global(.lumi-sun-rays),
		.sun-cloud,
		.sun-birds i,
		.sun-bunting i,
		.sun-bunny.hop,
		.sun-flower,
		.sun-butterfly,
		.sun-lamp-green,
		.dusk-sun,
		.dusk-cloud,
		.dusk-bulb,
		.dusk-house i,
		.dusk-mote,
		.dusk-bunny.hop,
		.moon-stars i,
		.moon-moon,
		.moon-shoot,
		.moon-firefly,
		.moon-house i,
		.moon-bunny.hop,
		.moon-frame-glow,
		.moon-frame-spark,
		.moon-lamp-cone,
		.moon-arrow,
		.moon-lift,
		.sc-option.good,
		.sc-option.wrong,
		.sc-burst,
		.sc-spark,
		.sc-win-art,
		.sc-win-cue :global(svg),
		.sc-win-stars span {
			animation: none !important;
		}

		.proto-shell :global(.lumi-sun) {
			animation: none !important;
		}

		.sc-burst {
			display: none !important;
		}

		.sc-option.good,
		.sc-option.wrong,
		.sun-bunny.hop,
		.dusk-bunny.hop,
		.moon-bunny.hop {
			transform: none !important;
		}

		.dusk-sign,
		.dusk-sign:nth-child(2),
		.dusk-photo,
		.sun-frame {
			transform: none !important;
		}

		.dusk-sign:not(:disabled):hover,
		.dusk-sign.hot,
		.sun-sign:not(:disabled):hover {
			transform: none !important;
		}
	}
</style>
