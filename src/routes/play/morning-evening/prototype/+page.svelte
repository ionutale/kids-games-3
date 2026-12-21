<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Morning or evening redesign, round 2 (sorting tray iterations).
	 * Round 1 picked mechanic A "Sorting trays"; this round iterates three concrete
	 * interaction + sticker/UI takes on the same four demo boards (levels 1, 4, 7, 10):
	 *   A Sunny kitchen toss (sk-)     — golden kitchen, easel polaroid, felt trays.
	 *   B Twilight lantern picnic (lp-) — dusk terrace, glowing card, wicker mats.
	 *   C Playroom posting boxes (pp-)  — bright craft playroom, clipboard card, posting slots.
	 * All three support drag AND tap, reuse only BatchSceneArt (six scenes), BunnyFace
	 * (face.happy), FruitArt (apple + watermelon) and Confetti, and localize every
	 * player-facing string with existing m.* keys. No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_SCENES,
		DEMO_WIN_FRUITS,
		DRAG_THRESHOLD_PX,
		HOLD_MS,
		PIP_DELAY_MS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		WRONG_LOCK_MS,
		isPrototypeKey,
		mechanicConfig,
		optionScene,
		sceneArtKey,
		type MorningEveningDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/morning-evening-prototype.js';
	import type { MorningEveningId } from '#lib/morning-evening.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const SPARKS = [
		{ x: '-2.1rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '1.9rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2rem', y: '1.25rem', r: '15deg', d: 80 },
		{ x: '2.1rem', y: '1.15rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.2rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2rem', r: '-10deg', d: 55 }
	] as const;
	const STARS = [
		{ id: 0, x: 9, y: 9, s: '0.17rem', d: 0 },
		{ id: 1, x: 21, y: 23, s: '0.13rem', d: 420 },
		{ id: 2, x: 33, y: 8, s: '0.12rem', d: 900 },
		{ id: 3, x: 46, y: 28, s: '0.16rem', d: 1500 },
		{ id: 4, x: 57, y: 12, s: '0.11rem', d: 600 },
		{ id: 5, x: 67, y: 24, s: '0.15rem', d: 1100 },
		{ id: 6, x: 79, y: 7, s: '0.13rem', d: 240 },
		{ id: 7, x: 13, y: 33, s: '0.12rem', d: 800 },
		{ id: 8, x: 71, y: 37, s: '0.1rem', d: 1700 }
	];
	const BULBS = Array.from({ length: 9 }, (_, index) => {
		const t = index / 8;
		const sag = 1 - Math.sqrt(Math.max(0, 1 - Math.pow(2 * t - 1, 2)));
		return {
			id: index,
			x: Number((3 + t * 94).toFixed(2)),
			y: Number((0.5 + sag * 2.05).toFixed(3)),
			d: (index * 260) % 1900
		};
	});
	const FIREFLIES = [
		{ id: 0, x: 7, y: 62, d: 0 },
		{ id: 1, x: 24, y: 82, d: 900 },
		{ id: 2, x: 79, y: 66, d: 1700 },
		{ id: 3, x: 91, y: 84, d: 2300 }
	];
	const FLAGS = [0, 1, 2, 3, 4, 5, 6, 7];
	const SCRAPS = [0, 1, 2, 3];

	function initialVariant(): PrototypeMechanicKey {
		try {
			const variant = page.url.searchParams.get('variant');
			return isPrototypeKey(variant) ? variant : 'A';
		} catch {
			return 'A';
		}
	}

	let iteration = $state<PrototypeMechanicKey>(initialVariant());
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/morning-evening', { locale }));

	// ── Shared round state (all three variants use the same four demo boards) ─
	let board = $state(0);
	let hydrated = $state(false);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<MorningEveningId | null>(null);
	let misses = $state(0);
	let dragging = $state(false);
	let hoverOption = $state<MorningEveningId | null>(null);
	let dragX = $state(0);
	let dragY = $state(0);
	let tuckX = $state(0);
	let tuckY = $state(0);
	let stageEl = $state<HTMLDivElement | undefined>();
	let cardEl = $state<HTMLDivElement | undefined>();

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.morneve_prompt());
	const hintText = $derived(m.morneve_hint());
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
	);
	const cardStyle = $derived(
		correct
			? `--tuck-x:${tuckX}px; --tuck-y:${tuckY}px;`
			: dragging
				? `--drag-x:${dragX}px; --drag-y:${dragY}px;`
				: ''
	);

	function word(value: MorningEveningId): string {
		return value === 'morning' ? m.morneve_morning() : m.morneve_evening();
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

	interface DragRecord {
		pointerId: number;
		startX: number;
		startY: number;
		moved: boolean;
	}
	let dragState: DragRecord | null = null;

	function resetDrag(): void {
		dragState = null;
		dragging = false;
		hoverOption = null;
		dragX = 0;
		dragY = 0;
	}

	function cancelDrag(): void {
		if (!dragState) return;
		const pointerId = dragState.pointerId;
		if (cardEl) {
			try {
				cardEl.releasePointerCapture(pointerId);
			} catch {
				// capture may already be released (pointercancel / element swap)
			}
		}
		resetDrag();
	}

	function start(): void {
		clearTimers();
		cancelDrag();
		board = 0;
		pips = Array.from({ length: TOTAL_HONEY_PIPS }, () => false);
		done = false;
		feedback = null;
		picked = null;
		misses = 0;
		tuckX = 0;
		tuckY = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function trayAtPoint(x: number, y: number): MorningEveningId | null {
		const trays = stageEl?.querySelectorAll<HTMLElement>('.me-tray') ?? [];
		for (const tray of trays) {
			const r = tray.getBoundingClientRect();
			if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
				const option = tray.getAttribute('data-option');
				if (option === 'morning' || option === 'evening') return option;
			}
		}
		return null;
	}

	function measureTuck(value: MorningEveningId): void {
		const card = cardEl;
		const tray = stageEl?.querySelector<HTMLElement>(`.me-tray[data-option="${value}"]`);
		if (!card || !tray) {
			tuckX = 0;
			tuckY = 0;
			return;
		}
		const c = card.getBoundingClientRect();
		const t = tray.getBoundingClientRect();
		const dx = t.left + t.width / 2 - (c.left + c.width / 2);
		const dy = t.top + t.height * 0.55 - (c.top + c.height / 2);
		const stageW = stageEl?.clientWidth ?? 600;
		tuckX = Math.round(Math.max(-(stageW / 2 - 24), Math.min(stageW / 2 - 24, dx * 0.72)));
		tuckY = Math.round(Math.max(-24, Math.min(280, dy * 0.62)));
	}

	function answer(value: MorningEveningId): void {
		if (!alive || done || feedback !== null) return;
		if (!current.options.includes(value)) return;
		cancelDrag();
		if (value === current.answer) {
			picked = value;
			measureTuck(value);
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(HOLD_MS, () => {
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
			picked = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_LOCK_MS, () => {
				feedback = null;
				picked = null;
			});
		}
	}

	// ── Drag: pointer capture on the routine card, pointer hit-test on trays ──
	function cardPointerDown(event: PointerEvent): void {
		if (!alive || done || feedback !== null || dragState) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		dragState = {
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			moved: false
		};
		dragX = 0;
		dragY = 0;
		hoverOption = null;
		dragging = false;
		try {
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		} catch {
			// synthetic pointers may not support capture
		}
	}

	function cardPointerMove(event: PointerEvent): void {
		if (!dragState || event.pointerId !== dragState.pointerId) return;
		const dx = event.clientX - dragState.startX;
		const dy = event.clientY - dragState.startY;
		if (!dragState.moved) {
			if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
			dragState.moved = true;
			dragging = true;
			playSfx('tap');
		}
		dragX = Math.round(dx);
		dragY = Math.round(dy);
		const over = trayAtPoint(event.clientX, event.clientY);
		if (over !== hoverOption) hoverOption = over;
	}

	function cardPointerUp(event: PointerEvent): void {
		if (!dragState || event.pointerId !== dragState.pointerId) return;
		const wasDrag = dragState.moved;
		const target = wasDrag ? trayAtPoint(event.clientX, event.clientY) : null;
		try {
			(event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
		} catch {
			// capture may already be gone
		}
		resetDrag();
		if (wasDrag && target) answer(target);
	}

	function cardPointerCancel(event: PointerEvent): void {
		if (!dragState || event.pointerId !== dragState.pointerId) return;
		try {
			(event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
		} catch {
			// capture may already be gone
		}
		resetDrag();
	}

	onMount(() => {
		hydrated = true;
		if (typeof window === 'undefined') return;
		try {
			const variant = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(variant) && variant !== iteration) {
				iteration = variant;
				start();
			}
		} catch {
			// keep the server-rendered variant when the URL cannot be read
		}
	});

	// ── Switcher ────────────────────────────────────────────────────────────
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}

	function cycleVariant(delta: number): void {
		const index = PROTOTYPE_KEYS.indexOf(iteration);
		const next = PROTOTYPE_KEYS[(index + delta + PROTOTYPE_KEYS.length) % PROTOTYPE_KEYS.length];
		goVariant(next);
	}

	function onSwitcherKey(event: KeyboardEvent): void {
		if (event.key === 'Escape' && dragState) {
			cancelDrag();
			return;
		}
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
			if (dragState) cancelDrag();
			cycleVariant(-1);
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			if (dragState) cancelDrag();
			cycleVariant(1);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
		dragState = null;
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: MorningEveningDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} / ${b.answer} / options ${b.options.join('/')} → #${b.answerIndex + 1}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		routine: done ? '—' : `${current.scene} → ${current.answer} (#${current.answerIndex + 1})`,
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Picked ${word(picked)} ✓`
				: wrongActive && picked !== null
					? `Picked ${word(picked)} · not ${word(current.answer)}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		drag: done ? '—' : dragging ? (hoverOption ? `Over ${word(hoverOption)}` : 'Lifted') : '—',
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="me-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="me-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done me-done done-{cfg.key}" data-mechanic={cfg.key}>
		<Confetti />
		<div class="me-win-art" aria-hidden="true">
			{#each DEMO_WIN_FRUITS as item (item.fruit)}
				<span class="me-win-cue"><FruitArt fruit={item.fruit} i={item.i} /></span>
			{/each}
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="me-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Morning or evening redesign round 2 (sorting tray iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-hydrated={hydrated}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Morning or evening — sorting tray iterations</h1>
		<p>
			Learning goal: <strong>{m.morneve_desc()}</strong> Round 1 picked
			<strong>A Sorting trays</strong>
			and round 2 iterates three interaction + sticker/UI takes on that same mechanic. Existing shape:
			the routine scene card (<code>
				BatchSceneArt game="morning-evening" scene=&#123;scene&#125;
			</code>), a localized prompt <code>morneve_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>), localized option labels
			<code>morneve_morning</code>/<code>morneve_evening</code>
			(<strong class="proto-options">“{word('morning')} / {word('evening')}”</strong>), a hint
			<code>morneve_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>), <code>correctTap</code>
			“{m.correctTap()}”, <code>tryAgain</code> “{m.tryAgain()}” and <code>replay</code>
			“{m.replay()}”. <code>MORNING_EVENING_LEVELS</code>
			sets the allowed
			<code>scenes</code>; <code>SCENE_ANSWER</code> maps each scene to morning or evening and
			<code>pickRounds</code> deals <code>MORNING_EVENING_ROUNDS</code> ({TOTAL_HONEY_PIPS}) rounds
			with shuffled <code>options</code>. Each variant plays the same four demo boards mirroring the
			level ladder (levels 1, 4, 7, 10), validated at module load against
			<code>MORNING_EVENING_LEVELS</code>/<code>pickRounds</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Sunny kitchen toss</strong>
			— a golden-morning kitchen with a sunlit window, a shelf of books and jam, pendant lamp, bunting
			and a gingham tablecloth; the routine polaroid card stands on a wooden easel, and two felt sorting
			trays wait on the table: honey sunrise felt (Morning) and indigo twilight felt (Evening). Drag the
			card onto a tray (8 px lift threshold, hover glow, drop) or tap a tray: the card tucks toward the
			tray, a honey ring hops, 6 sparks fly and Bunny hops.
			<strong>B Twilight lantern picnic</strong>
			— a dusk terrace under sagging string lights, a crescent moon, twinkling stars, paper lanterns,
			drifting fireflies and a woven picnic blanket; the routine card is a glowing lantern card and the
			trays are woven picnic mats: apricot sunrise (Morning) and moonlit indigo (Evening). Drag the card
			or tap a mat: it floats in an arc onto the mat, the mat glows gold, 6 sparks fly and Bunny hops.
			<strong>C Playroom posting boxes</strong>
			— a bright craft playroom with a porthole window, paper garland, corkboard notes, toy shelf and
			a round braided rug; the routine card hangs on a clipboard stand above two wooden posting boxes:
			butter sunrise box (Morning) and deep-teal moon box (Evening). Drag the card or tap a box: the card
			posts down, a pennant flag pops out, a honey ring closes round the box, 6 sparks fly and Bunny hops.
			Every right answer gives localized <code>correctTap</code>
			“{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks, a 140 ms pip fill and a {HOLD_MS} ms
			hold; the hold pip waits empty, then fills, and the board advances when the hold ends. Every wrong
			answer gives localized <code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a {WRONG_LOCK_MS} ms lock
			on the options (no fail state, misses counted). Each board shows 3 honey pips. The 4th-board win
			card shows <code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon stickers in a dashed frame, 3 stars
			and localized Play again ({m.replay()}). Shared art only: <code>BatchSceneArt</code> (the six
			existing
			<code>batch.morning-evening.*</code> scenes), <code>BunnyFace</code> (<code>
				face.happy
			</code>),
			<code>FruitArt</code> (apple + watermelon) and <code>Confetti</code> — no new art keys or messages
			in this round. Reduced motion disables ambient motion and transitions, hides sparks, fills the pip
			instantly and skips Confetti while keeping holds and locks. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Sorting tray iterations">
		{#each PROTOTYPE_MECHANICS as item (item.key)}
			<button
				class="proto-tab tab-{item.key}"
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
					<span class="proto-tab-meta"><i></i>{item.timeOfDay}</span>
				</span>
				<span class="proto-tab-swatch" aria-hidden="true">
					<i></i><i></i><i></i>
				</span>
			</button>
		{/each}
	</div>

	<div class="proto-work" role="tabpanel" aria-label={active.label}>
		<div class="card proto-play-card">
			{#if !done}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.morneve_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<p class="me-prompt"><span class="me-ask">{promptText}</span></p>
				<p class="me-hint">{hintText}</p>
				<div class="pips me-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip me-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="me-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			<div
				class="me-stage stage-{iteration}"
				class:is-dragging={dragging}
				bind:this={stageEl}
				data-mechanic={iteration}
				data-variant={iteration}
				data-phase={done ? 'done' : 'answer'}
				data-board={board + 1}
				data-scene={current.scene}
				data-answer={current.answer}
				data-answer-index={current.answerIndex}
				data-options={current.options.join(',')}
				data-feedback={done ? '' : (feedback ?? '')}
				data-dragging={dragging ? 'true' : 'false'}
				data-hover-option={hoverOption ?? ''}
				data-drag-threshold={DRAG_THRESHOLD_PX}
			>
				{#if done}
					{@render donePanel(active)}
				{:else if iteration === 'A'}
					<!-- ── A — Sunny kitchen toss (sk-) ─────────────────────────── -->
					<div class="me-scene scene-A" aria-hidden="true">
						<span class="a-wall"></span>
						<span class="a-sunbeam a-sunbeam-1"></span>
						<span class="a-sunbeam a-sunbeam-2"></span>
						<span class="a-bunting"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
						<span class="a-window">
							<span class="a-sky">
								<i class="a-sun"></i>
								<i class="a-cloud a-cloud-1"></i>
								<i class="a-cloud a-cloud-2"></i>
								<i class="a-hill"></i>
							</span>
							<span class="a-mullion a-mullion-v"></span>
							<span class="a-mullion a-mullion-h"></span>
						</span>
						<span class="a-pot"><i></i><i></i><i></i><i></i><i></i></span>
						<span class="a-sill"></span>
						<span class="a-shelf">
							<i class="a-book a-book-1"></i><i class="a-book a-book-2"></i>
							<i class="a-book a-book-3"></i><i class="a-book a-book-4"></i>
							<i class="a-jar"></i>
							<i class="a-bracket a-bracket-l"></i><i class="a-bracket a-bracket-r"></i>
						</span>
						<span class="a-lamp">
							<i class="a-lamp-cord"></i><i class="a-lamp-shade"></i><i class="a-lamp-glow"></i>
						</span>
						<span class="a-table"><i class="a-lace"></i><i class="a-cloth"></i></span>
						<span class="a-mug">
							<i class="a-mug-handle"></i><i class="a-mug-coffee"></i>
							<i class="a-steam a-steam-1"></i><i class="a-steam a-steam-2"></i>
							<i class="a-steam a-steam-3"></i>
						</span>
						<span class="a-jam"><i class="a-jam-lid"></i><i class="a-jam-label"></i></span>
						<span class="a-spoon"></span>
						<span class="a-cookie a-cookie-1"></span><span class="a-cookie a-cookie-2"></span>
					</div>
					<div
						class="me-bunny bunny-A"
						class:hop={correct}
						class:dip={wrongActive}
						aria-hidden="true"
					>
						<BunnyFace emotion="happy" i={board} />
					</div>
					<div class="me-card-zone zone-A">
						<span class="a-easel" aria-hidden="true">
							<i class="a-easel-leg a-easel-leg-l"></i>
							<i class="a-easel-leg a-easel-leg-r"></i>
							<i class="a-easel-ledge"></i>
						</span>
						<div
							class="me-drag-card card-A"
							class:dragging
							class:good={correct}
							class:wrong={wrongActive}
							bind:this={cardEl}
							style={cardStyle}
							aria-hidden="true"
							data-drag-card="A"
							data-dragging={dragging ? 'true' : 'false'}
							data-scene={current.scene}
							onpointerdown={cardPointerDown}
							onpointermove={cardPointerMove}
							onpointerup={cardPointerUp}
							onpointercancel={cardPointerCancel}
						>
							<span class="a-tape"></span>
							<span class="me-card-art">
								<BatchSceneArt game="morning-evening" scene={current.scene} />
							</span>
							<span class="a-card-caption"><i></i><i></i><i></i></span>
							<span class="me-card-grip"><i></i><i></i><i></i></span>
						</div>
					</div>
					<div class="me-trays trays-A" role="group" aria-label={promptText}>
						{#each current.options as option, index (option)}
							{@const chosen = correct && option === current.answer}
							{@const bad = wrongActive && option === picked}
							{@const over = dragging && hoverOption === option}
							<button
								type="button"
								class="me-tray tray-A tray-{option === 'morning' ? 'am' : 'pm'}"
								class:good={chosen}
								class:wrong={bad}
								class:over
								data-option={option}
								data-index={index}
								data-side={option === 'morning' ? 'am' : 'pm'}
								data-kind="felt-tray"
								data-hover={hoverOption === option ? 'true' : 'false'}
								disabled={feedback !== null}
								onclick={() => answer(option)}
							>
								<span class="me-tray-stitch" aria-hidden="true"></span>
								<span
									class="me-tray-ico ico-{option === 'morning' ? 'sun' : 'moon'}"
									aria-hidden="true"
								></span>
								<span class="me-tray-art" aria-hidden="true">
									<BatchSceneArt game="morning-evening" scene={optionScene(option)} />
								</span>
								<span class="me-label">{word(option)}</span>
								{#if chosen}{@render sparks('me-burst-a')}{/if}
							</button>
						{/each}
					</div>
				{:else if iteration === 'B'}
					<!-- ── B — Twilight lantern picnic (lp-) ────────────────────── -->
					<div class="me-scene scene-B" aria-hidden="true">
						<span class="b-sky">
							<span class="b-stars">
								{#each STARS as star (star.id)}
									<i style={`--sx:${star.x}%; --sy:${star.y}%; --ss:${star.s}; --sd:${star.d}ms;`}
									></i>
								{/each}
							</span>
							<i class="b-sunset-glow"></i>
							<i class="b-moon"></i>
							<i class="b-cloud b-cloud-1"></i>
							<i class="b-cloud b-cloud-2"></i>
						</span>
						<span class="b-lights">
							<i class="b-string"></i>
							{#each BULBS as bulb (bulb.id)}
								<i class="b-bulb" style={`--bx:${bulb.x}%; --by:${bulb.y}rem; --bd:${bulb.d}ms;`}
								></i>
							{/each}
						</span>
						<span class="b-lantern b-lantern-1">
							<i class="b-lantern-cord"></i><i class="b-lantern-body"></i>
							<i class="b-lantern-halo"></i>
						</span>
						<span class="b-lantern b-lantern-2">
							<i class="b-lantern-cord"></i><i class="b-lantern-body"></i>
							<i class="b-lantern-halo"></i>
						</span>
						<span class="b-hills">
							<i class="b-hill b-hill-1"></i><i class="b-hill b-hill-2"></i>
							<i class="b-hill b-hill-3"></i>
						</span>
						<span class="b-ground"></span>
						<span class="b-blanket"></span>
						<span class="b-fireflies">
							{#each FIREFLIES as fly (fly.id)}
								<i class="b-firefly" style={`--fx:${fly.x}%; --fy:${fly.y}%; --fd:${fly.d}ms;`}></i>
							{/each}
						</span>
					</div>
					<div
						class="me-bunny bunny-B"
						class:hop={correct}
						class:dip={wrongActive}
						aria-hidden="true"
					>
						<BunnyFace emotion="happy" i={board} />
					</div>
					<div class="me-card-zone zone-B">
						<span class="b-card-halo" aria-hidden="true"></span>
						<div
							class="me-drag-card card-B"
							class:dragging
							class:good={correct}
							class:wrong={wrongActive}
							bind:this={cardEl}
							style={cardStyle}
							aria-hidden="true"
							data-drag-card="B"
							data-dragging={dragging ? 'true' : 'false'}
							data-scene={current.scene}
							onpointerdown={cardPointerDown}
							onpointermove={cardPointerMove}
							onpointerup={cardPointerUp}
							onpointercancel={cardPointerCancel}
						>
							<span class="b-card-hook"></span>
							<span class="me-card-art">
								<BatchSceneArt game="morning-evening" scene={current.scene} />
							</span>
							<span class="b-card-flame"></span>
							<span class="me-card-grip"><i></i><i></i><i></i></span>
						</div>
					</div>
					<div class="me-trays trays-B" role="group" aria-label={promptText}>
						{#each current.options as option, index (option)}
							{@const chosen = correct && option === current.answer}
							{@const bad = wrongActive && option === picked}
							{@const over = dragging && hoverOption === option}
							<button
								type="button"
								class="me-tray tray-B tray-{option === 'morning' ? 'am' : 'pm'}"
								class:good={chosen}
								class:wrong={bad}
								class:over
								data-option={option}
								data-index={index}
								data-side={option === 'morning' ? 'am' : 'pm'}
								data-kind="picnic-mat"
								data-hover={hoverOption === option ? 'true' : 'false'}
								disabled={feedback !== null}
								onclick={() => answer(option)}
							>
								<span class="me-tray-stitch" aria-hidden="true"></span>
								<span
									class="me-tray-ico ico-{option === 'morning' ? 'sun' : 'moon'}"
									aria-hidden="true"
								></span>
								<span class="me-tray-art" aria-hidden="true">
									<BatchSceneArt game="morning-evening" scene={optionScene(option)} />
								</span>
								<span class="me-label">{word(option)}</span>
								{#if chosen}{@render sparks('me-burst-b')}{/if}
							</button>
						{/each}
					</div>
				{:else}
					<!-- ── C — Playroom posting boxes (pp-) ─────────────────────── -->
					<div class="me-scene scene-C" aria-hidden="true">
						<span class="c-wall"></span>
						<span class="c-wainscot"></span>
						<span class="c-floor"></span>
						<span class="c-rug"></span>
						<span class="c-sunpatch"></span>
						<span class="c-window">
							<span class="c-window-sky">
								<i class="c-window-sun"></i><i class="c-window-cloud"></i>
							</span>
							<span class="c-window-frame"></span>
						</span>
						<span class="c-garland">
							{#each FLAGS as flag (flag)}<i class="c-flag"></i>{/each}
						</span>
						<span class="c-board">
							<i class="c-note c-note-1"></i><i class="c-note c-note-2"></i>
							<i class="c-note c-note-3"></i><i class="c-pin c-pin-1"></i>
							<i class="c-pin c-pin-2"></i><i class="c-pin c-pin-3"></i>
						</span>
						<span class="c-shelf">
							<i class="c-block c-block-1"></i><i class="c-block c-block-2"></i>
							<i class="c-block c-block-3"></i><i class="c-ball"></i>
							<i class="c-cactus"></i>
						</span>
						<span class="c-scraps">
							{#each SCRAPS as scrap (scrap)}<i class="c-scrap c-scrap-{scrap + 1}"></i>{/each}
						</span>
					</div>
					<div
						class="me-bunny bunny-C"
						class:hop={correct}
						class:dip={wrongActive}
						aria-hidden="true"
					>
						<BunnyFace emotion="happy" i={board} />
					</div>
					<div class="me-card-zone zone-C">
						<span class="c-stand" aria-hidden="true"><i class="c-stand-foot"></i></span>
						<div
							class="me-drag-card card-C"
							class:dragging
							class:good={correct}
							class:wrong={wrongActive}
							bind:this={cardEl}
							style={cardStyle}
							aria-hidden="true"
							data-drag-card="C"
							data-dragging={dragging ? 'true' : 'false'}
							data-scene={current.scene}
							onpointerdown={cardPointerDown}
							onpointermove={cardPointerMove}
							onpointerup={cardPointerUp}
							onpointercancel={cardPointerCancel}
						>
							<span class="c-clip"></span>
							<span class="me-card-art">
								<BatchSceneArt game="morning-evening" scene={current.scene} />
							</span>
							<span class="me-card-grip"><i></i><i></i><i></i></span>
						</div>
					</div>
					<div class="me-trays trays-C" role="group" aria-label={promptText}>
						{#each current.options as option, index (option)}
							{@const chosen = correct && option === current.answer}
							{@const bad = wrongActive && option === picked}
							{@const over = dragging && hoverOption === option}
							<button
								type="button"
								class="me-tray tray-C tray-{option === 'morning' ? 'am' : 'pm'}"
								class:good={chosen}
								class:wrong={bad}
								class:over
								data-option={option}
								data-index={index}
								data-side={option === 'morning' ? 'am' : 'pm'}
								data-kind="posting-box"
								data-hover={hoverOption === option ? 'true' : 'false'}
								disabled={feedback !== null}
								onclick={() => answer(option)}
							>
								<span class="me-tray-flag" aria-hidden="true"></span>
								<span class="c-slot" aria-hidden="true"></span>
								<span
									class="me-tray-ico ico-{option === 'morning' ? 'sun' : 'moon'}"
									aria-hidden="true"
								></span>
								<span class="me-tray-art" aria-hidden="true">
									<BatchSceneArt game="morning-evening" scene={optionScene(option)} />
								</span>
								<span class="me-label">{word(option)}</span>
								{#if chosen}{@render sparks('me-burst-c')}{/if}
							</button>
						{/each}
					</div>
				{/if}
			</div>

			{#if !done}
				<p
					class="feedback me-feedback"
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
					<dt>Routine</dt>
					<dd data-state="routine">{statePanel.routine}</dd>
				</div>
				<div>
					<dt>Completed</dt>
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
					<dt>Drag</dt>
					<dd data-state="drag">{statePanel.drag}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd data-state="misses">{statePanel.misses}</dd>
				</div>
			</dl>
			<button class="btn secondary proto-reset" type="button" onclick={start}>Reset</button>
		</aside>
	</div>

	<section class="proto-tray" aria-label="Shared art in Morning or evening">
		<h2>
			Shared art reused
			<small>
				The six existing <code>batch.morning-evening.*</code> scenes through
				<code>BatchSceneArt</code>, the shared <code>BunnyFace</code> (<code>face.happy</code>) as
				helper, and realistic
				<code>FruitArt</code> apple + watermelon on the win card — no new art keys or messages in this
				round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SCENES as scene, index (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art cue-art-scene">
						<BatchSceneArt game="morning-evening" {scene} />
					</span>
					<figcaption>
						<code>{sceneArtKey(scene)}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-face="happy">
				<span class="cue-art cue-art-face"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			{#each DEMO_WIN_FRUITS as item, index (item.fruit)}
				<figure class="cue-item" data-fruit={item.fruit}>
					<span class="cue-art"><FruitArt fruit={item.fruit} i={index} /></span>
					<figcaption>
						<code>fruit.{item.fruit}</code><small class="cue-shared">shared</small>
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
		max-width: 60rem;
		margin: 0 auto;
		padding-bottom: 4.4rem;
	}

	.proto-banner {
		margin: 1rem 0 0.85rem;
		padding: 1.15rem 1.4rem 1.2rem;
		border-radius: 1.35rem;
		border: 1px solid #efdcc0;
		background:
			radial-gradient(circle at 8% 0%, #ffe9c2 0, transparent 34%),
			radial-gradient(circle at 96% 10%, #ffe1e6 0, transparent 30%),
			linear-gradient(135deg, #fff8ea, #fffdf7 55%, #fff3f1);
		box-shadow: 0 0.45rem 1.1rem rgba(150, 110, 60, 0.09);
	}

	.proto-badge {
		display: inline-block;
		padding: 0.22rem 0.65rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffe6c2, #ffdca6);
		border: 1px solid #f3cc93;
		color: #8f5a1e;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.proto-banner h1 {
		margin: 0.45rem 0 0.4rem;
		font-size: 1.75rem;
		letter-spacing: -0.01em;
	}

	.proto-banner p {
		margin: 0;
		color: var(--ink-soft);
		line-height: 1.55;
		font-size: 0.9rem;
	}

	.proto-banner code {
		font-size: 0.84em;
		background: #f7ead4;
		padding: 0.06rem 0.3rem;
		border-radius: 0.3rem;
		overflow-wrap: anywhere;
	}

	.proto-banner .proto-prompt,
	.proto-banner .proto-options,
	.proto-banner .proto-hint {
		color: var(--ink);
	}

	.proto-tabs {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.7rem;
		margin: 0.95rem 0;
	}

	.proto-tab {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.62rem;
		padding: 0.66rem 0.7rem 0.66rem 0.66rem;
		border-radius: 1.1rem;
		border: 2px solid #ecd9bd;
		background: #fffdf7;
		text-align: left;
		cursor: pointer;
		color: var(--ink);
		font: inherit;
		min-width: 0;
		min-height: 3.2rem;
		box-shadow: 0 0.2rem 0 rgba(180, 140, 90, 0.16);
		transition:
			border-color 150ms ease,
			background 150ms ease,
			transform 150ms ease,
			box-shadow 150ms ease;
	}

	.proto-tab:hover {
		transform: translateY(-2px);
		box-shadow: 0 0.35rem 0 rgba(180, 140, 90, 0.2);
	}

	.proto-tab.active {
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow:
			0 0.32rem 0 #f5a623,
			0 0.55rem 0.9rem rgba(245, 166, 35, 0.22);
	}

	.proto-tab-key {
		flex: none;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 0.7rem;
		background: linear-gradient(180deg, #f5a623, #e8940f);
		color: #ffffff;
		font-weight: 800;
		box-shadow: 0 0.16rem 0 #c4841a;
	}

	.proto-tab.tab-B .proto-tab-key {
		background: linear-gradient(180deg, #6f5fb8, #4b3b8f);
		box-shadow: 0 0.16rem 0 #35286b;
	}

	.proto-tab.tab-C .proto-tab-key {
		background: linear-gradient(180deg, #3d8f88, #2f746e);
		box-shadow: 0 0.16rem 0 #21544f;
	}

	.proto-tab-copy {
		display: flex;
		flex-direction: column;
		line-height: 1.2;
		min-width: 0;
		flex: 1;
	}

	.proto-tab-copy strong {
		font-size: 0.9rem;
	}

	.proto-tab-copy small {
		margin-top: 0.16rem;
		font-size: 0.71rem;
		color: var(--ink-soft);
	}

	.proto-tab-meta {
		display: inline-flex;
		align-items: center;
		gap: 0.28rem;
		margin-top: 0.28rem;
		font-size: 0.64rem;
		font-weight: 700;
		letter-spacing: 0.03em;
		text-transform: uppercase;
		color: #9a7c62;
	}

	.proto-tab-meta i {
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #d9b98c;
	}

	.proto-tab.tab-A .proto-tab-meta i {
		background: #f5a623;
	}

	.proto-tab.tab-B .proto-tab-meta i {
		background: #6f5fb8;
	}

	.proto-tab.tab-C .proto-tab-meta i {
		background: #3d8f88;
	}

	.proto-tab-swatch {
		flex: none;
		display: flex;
		flex-direction: column;
		gap: 0.14rem;
		width: 0.42rem;
	}

	.proto-tab-swatch i {
		display: block;
		height: 0.5rem;
		border-radius: 999px;
	}

	.proto-tab-swatch i:nth-child(1) {
		background: #f6c680;
	}

	.proto-tab-swatch i:nth-child(2) {
		background: #f5a623;
	}

	.proto-tab-swatch i:nth-child(3) {
		background: #4f488a;
	}

	.proto-tab.tab-B .proto-tab-swatch i:nth-child(1) {
		background: #ffd8a2;
	}

	.proto-tab.tab-B .proto-tab-swatch i:nth-child(2) {
		background: #f6a96a;
	}

	.proto-tab.tab-B .proto-tab-swatch i:nth-child(3) {
		background: #3a2d75;
	}

	.proto-tab.tab-C .proto-tab-swatch i:nth-child(1) {
		background: #ffcf5c;
	}

	.proto-tab.tab-C .proto-tab-swatch i:nth-child(2) {
		background: #3d7a96;
	}

	.proto-tab.tab-C .proto-tab-swatch i:nth-child(3) {
		background: #e4574f;
	}

	.proto-work {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 16.5rem;
		gap: 1rem;
		align-items: start;
	}

	.proto-play-card {
		padding: 1rem 1.1rem 0.85rem;
		min-width: 0;
	}

	.proto-kicker {
		margin: 0;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: #b07a3a;
		text-align: center;
	}

	.proto-title {
		margin: 0.18rem 0 0.12rem;
		text-align: center;
		font-size: 1.6rem;
		line-height: 1.15;
	}

	.proto-sub {
		margin: 0 auto 0.35rem;
		max-width: 36rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.82rem;
		line-height: 1.42;
	}

	.me-prompt {
		margin: 0.35rem 0 0;
		text-align: center;
		font-size: 1.62rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.2;
		letter-spacing: -0.01em;
	}

	.me-hint {
		margin: 0.22rem 0 0;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.me-pips {
		margin: 0.5rem 0 0.35rem;
		gap: 0.55rem;
	}

	.me-pips .me-pip {
		width: 1.2rem;
		height: 1.2rem;
		border-width: 2px;
		border-color: #ead9bd;
		background-color: #ead9bd;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.me-pips .me-pip.full {
		background-color: #f5a623;
		border-color: #f5a623;
		transform: scale(1.14);
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.22),
			inset 0 0 0 1.5px rgba(255, 255, 255, 0.55);
	}

	.me-pips .me-pip:not(.full) {
		animation: me-pip-breathe 2.4s ease-in-out infinite;
	}

	@keyframes me-pip-breathe {
		0%,
		100% {
			transform: scale(0.94);
			opacity: 0.72;
		}
		50% {
			transform: scale(1.04);
			opacity: 1;
		}
	}

	.me-helper {
		margin: 0 auto 0.5rem;
		max-width: 34rem;
		text-align: center;
		font-size: 0.88rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.34rem 0.7rem;
		border-radius: 0.85rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.me-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.me-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	.me-feedback {
		margin: 0.55rem 0 0.1rem;
		min-height: 2.3rem;
		color: var(--ink);
		transition: color 180ms ease;
	}

	.me-feedback.good {
		color: rgb(93, 168, 95);
	}

	.me-feedback.retry {
		color: rgb(228, 87, 79);
	}

	/* ── Shared stage + interaction primitives ───────────────────────────── */
	.me-stage {
		position: relative;
		margin-top: 0.2rem;
		border-radius: 1.45rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.me-stage[data-phase='done'] {
		padding: 0.5rem;
	}

	.stage-A[data-phase='done'] {
		background: linear-gradient(180deg, #ffe7bd, #f7c98c);
		border-color: #d9a870;
	}

	.stage-B[data-phase='done'] {
		background: linear-gradient(180deg, #2b1f56 0%, #3f2c72 55%, #2a1d52 100%);
		border-color: #3d2c6e;
	}

	.stage-C[data-phase='done'] {
		background: linear-gradient(180deg, #e6f6f1, #c9ece3);
		border-color: #a9d8cf;
	}

	.me-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
		border-radius: inherit;
	}

	.me-card-zone {
		position: relative;
		z-index: 5;
		display: grid;
		place-items: center;
	}

	.me-bunny {
		position: absolute;
		z-index: 3;
		pointer-events: none;
	}

	.me-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.me-bunny.hop {
		animation: me-bunny-hop 740ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.me-bunny.dip {
		animation: me-bunny-dip 520ms ease-in-out both;
	}

	@keyframes me-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		32% {
			transform: translateY(-0.85rem) rotate(-5deg) scale(1.04);
		}
		62% {
			transform: translateY(0) rotate(4deg) scale(0.98);
		}
		82% {
			transform: translateY(-0.32rem) rotate(-2deg);
		}
	}

	@keyframes me-bunny-dip {
		0%,
		100% {
			transform: translateY(0) rotate(0);
		}
		35% {
			transform: translateY(0.18rem) rotate(-5deg);
		}
		70% {
			transform: translateY(0.1rem) rotate(4deg);
		}
	}

	/* Draggable routine card */
	.me-drag-card {
		position: relative;
		z-index: 2;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		cursor: grab;
		will-change: transform;
		transition:
			transform 240ms cubic-bezier(0.2, 1.5, 0.45, 1),
			box-shadow 200ms ease,
			filter 200ms ease;
	}

	.me-drag-card.dragging {
		z-index: 9;
		cursor: grabbing;
		transition:
			box-shadow 140ms ease,
			filter 140ms ease;
	}

	.me-card-art {
		display: block;
		overflow: hidden;
		position: relative;
	}

	.me-card-art :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
		display: block;
	}

	.me-card-grip {
		position: absolute;
		left: 50%;
		bottom: -0.4rem;
		transform: translateX(-50%);
		display: flex;
		align-items: center;
		gap: 0.2rem;
		padding: 0.16rem 0.36rem;
		border-radius: 999px;
		border: 1.5px solid #e6d3b4;
		background: #fffdf7;
		box-shadow: 0 0.12rem 0.2rem rgba(70, 40, 10, 0.2);
		z-index: 3;
	}

	.me-card-grip i {
		display: block;
		width: 0.26rem;
		height: 0.26rem;
		border-radius: 50%;
		background: #d9b98c;
	}

	.me-card-grip i:nth-child(2) {
		width: 0.34rem;
		height: 0.34rem;
		background: #f5a623;
	}

	/* Trays (shared base, variant styles below) */
	.me-trays {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		margin: 0 auto;
		align-items: stretch;
	}

	.me-tray {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		min-width: 0;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			transform 190ms cubic-bezier(0.3, 1.4, 0.5, 1),
			box-shadow 190ms ease,
			border-color 190ms ease,
			filter 190ms ease;
	}

	.me-tray:disabled {
		cursor: default;
	}

	.me-tray:focus-visible {
		outline: 3px solid #f5a623;
		outline-offset: 3px;
	}

	.me-tray-art {
		display: block;
		overflow: hidden;
		flex: none;
		transition: transform 190ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.me-tray-art :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
		display: block;
	}

	.me-label {
		font-weight: 800;
		line-height: 1.12;
		text-align: center;
	}

	.me-tray-ico {
		position: absolute;
		display: block;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		pointer-events: none;
	}

	.ico-sun {
		background: radial-gradient(circle at 38% 34%, #fff3b0, #ffd24a 55%, #f5a623);
		box-shadow: 0 0 0.45rem rgba(255, 190, 70, 0.75);
	}

	.ico-sun::before,
	.ico-sun::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 1.62rem;
		height: 0.15rem;
		border-radius: 999px;
		background: linear-gradient(90deg, transparent 0 17%, #f5a623 17% 83%, transparent 83% 100%);
		transform: translate(-50%, -50%);
	}

	.ico-sun::after {
		transform: translate(-50%, -50%) rotate(90deg);
	}

	.ico-moon {
		background: transparent;
		width: 1.1rem;
		height: 1.1rem;
		box-shadow: inset -0.32rem 0.08rem 0 0 #ffe9b0;
		transform: rotate(-18deg);
		filter: drop-shadow(0 0 0.28rem rgba(255, 230, 170, 0.7));
	}

	/* Sparks */
	.me-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.55rem;
		height: 0.55rem;
		z-index: 6;
		pointer-events: none;
	}

	.me-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
		animation: me-spark-fly 700ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.me-spark:nth-child(2n) {
		background: #ffd166;
	}

	.me-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.me-spark:nth-child(4n) {
		width: 0.42rem;
		height: 0.42rem;
		background: #ffb347;
	}

	@keyframes me-spark-fly {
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

	/* ── A — Sunny kitchen toss (sk-) ─────────────────────────────────────── */
	.stage-A {
		background: linear-gradient(180deg, #ffe9c4 0%, #ffdfae 46%, #d9a363 46.1%, #c4894c 100%);
		border-color: #d9a870;
		padding: 0.55rem 0.7rem 0.95rem;
	}

	.a-wall {
		position: absolute;
		inset: 0 0 42% 0;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.24) 0 2px, transparent 2px 2.3rem),
			linear-gradient(180deg, #ffe8bf 0%, #ffe0ac 58%, #f8cc91 100%);
	}

	.a-sunbeam {
		position: absolute;
		top: 0.2rem;
		left: 5.4rem;
		width: 6.4rem;
		height: 56%;
		background: linear-gradient(180deg, rgba(255, 250, 214, 0.62), rgba(255, 250, 214, 0));
		clip-path: polygon(16% 0, 62% 0, 100% 100%, 0 78%);
		transform-origin: 50% 0;
		animation: a-beam-breathe 5.6s ease-in-out infinite;
	}

	.a-sunbeam-2 {
		left: 8.6rem;
		width: 4.4rem;
		opacity: 0.65;
		animation-delay: -2.4s;
	}

	@keyframes a-beam-breathe {
		0%,
		100% {
			opacity: 0.45;
			transform: translateX(0) skewX(0deg);
		}
		50% {
			opacity: 0.85;
			transform: translateX(0.25rem) skewX(-2deg);
		}
	}

	.a-window {
		position: absolute;
		top: 1.05rem;
		left: 1.05rem;
		width: 8rem;
		height: 5.8rem;
		border-radius: 0.8rem 0.8rem 0.45rem 0.45rem;
		border: 0.36rem solid #b97c42;
		background: #bfe4ff;
		overflow: hidden;
		box-shadow:
			0 0.3rem 0 #8f5b28,
			inset 0 0 0 0.12rem rgba(255, 255, 255, 0.6),
			0 0.55rem 1rem rgba(120, 75, 25, 0.24);
	}

	.a-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #8fd0fb 0%, #cdeeff 55%, #f3fbff 100%);
	}

	.a-sun {
		position: absolute;
		top: 0.42rem;
		left: 0.58rem;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.9rem rgba(255, 210, 74, 0.7);
		animation: a-sun-pulse 3.8s ease-in-out infinite;
	}

	@keyframes a-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			box-shadow: 0 0 0.8rem rgba(255, 210, 74, 0.55);
		}
		50% {
			transform: scale(1.08);
			box-shadow: 0 0 1.25rem rgba(255, 210, 74, 0.85);
		}
	}

	.a-cloud {
		position: absolute;
		width: 2.1rem;
		height: 0.6rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		box-shadow:
			0.62rem 0.16rem 0 -0.08rem #ffffff,
			-0.52rem 0.18rem 0 -0.1rem #ffffff;
		animation: a-cloud-drift 9s ease-in-out infinite alternate;
	}

	.a-cloud-1 {
		top: 1rem;
		right: 0.9rem;
	}

	.a-cloud-2 {
		top: 2.4rem;
		left: 3.3rem;
		width: 1.6rem;
		height: 0.46rem;
		opacity: 0.85;
		animation-duration: 12s;
		animation-direction: alternate-reverse;
	}

	@keyframes a-cloud-drift {
		from {
			transform: translateX(-0.35rem);
		}
		to {
			transform: translateX(0.55rem);
		}
	}

	.a-hill {
		position: absolute;
		left: -8%;
		right: -8%;
		bottom: 0;
		height: 1.3rem;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		background: linear-gradient(180deg, #a8d88f, #86c46c);
	}

	.a-mullion {
		position: absolute;
		background: #b97c42;
		box-shadow: 0 0 0 1px rgba(143, 91, 40, 0.35);
	}

	.a-mullion-v {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.22rem;
		transform: translateX(-50%);
	}

	.a-mullion-h {
		top: 50%;
		left: 0;
		right: 0;
		height: 0.22rem;
		transform: translateY(-50%);
	}

	.a-pot {
		position: absolute;
		top: 4.55rem;
		left: 6.85rem;
		width: 1.7rem;
		height: 1.7rem;
		z-index: 2;
	}

	.a-pot::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.45rem;
		height: 1rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #f08a5d, #d4603c);
		border-radius: 0.18rem 0.18rem 0.5rem 0.5rem;
		border: 2px solid #fff7e8;
		box-shadow: 0 0.16rem 0.25rem rgba(100, 55, 20, 0.25);
	}

	.a-pot i {
		position: absolute;
		left: 50%;
		bottom: 0.88rem;
		width: 0.5rem;
		height: 1.15rem;
		border-radius: 999px 999px 999px 999px;
		background: linear-gradient(180deg, #8fd17f, #4f9a52);
		transform-origin: 50% 100%;
		animation: a-leaf-sway 4.2s ease-in-out infinite;
	}

	.a-pot i:nth-child(1) {
		transform: translateX(-50%) rotate(-52deg);
		animation-delay: -0.4s;
	}

	.a-pot i:nth-child(2) {
		transform: translateX(-50%) rotate(-27deg);
		background: linear-gradient(180deg, #a2dd90, #5da85f);
		animation-delay: -1.2s;
	}

	.a-pot i:nth-child(3) {
		height: 1.45rem;
		transform: translateX(-50%) rotate(0deg);
		z-index: 1;
		animation-delay: -2s;
	}

	.a-pot i:nth-child(4) {
		transform: translateX(-50%) rotate(27deg);
		background: linear-gradient(180deg, #a2dd90, #5da85f);
		animation-delay: -2.8s;
	}

	.a-pot i:nth-child(5) {
		transform: translateX(-50%) rotate(52deg);
		animation-delay: -3.4s;
	}

	@keyframes a-leaf-sway {
		0%,
		100% {
			opacity: 0.92;
			filter: brightness(1);
		}
		50% {
			opacity: 1;
			filter: brightness(1.12);
		}
	}

	.a-sill {
		position: absolute;
		top: 7.08rem;
		left: 0.62rem;
		width: 8.86rem;
		height: 0.46rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #e2b172, #b97c42);
		box-shadow:
			0 0.2rem 0 #8f5b28,
			0 0.36rem 0.45rem rgba(100, 60, 20, 0.22);
		z-index: 1;
	}

	.a-shelf {
		position: absolute;
		top: 1.55rem;
		right: 1rem;
		width: 6.3rem;
		height: 2.7rem;
		display: flex;
		align-items: flex-end;
		gap: 0.16rem;
		padding: 0 0.42rem 0.32rem;
		border-bottom: 0.34rem solid #b97c42;
		box-shadow:
			0 0.24rem 0 #8f5b28,
			0 0.5rem 0.75rem rgba(120, 75, 25, 0.22);
	}

	.a-book {
		display: block;
		width: 0.84rem;
		border-radius: 0.16rem 0.16rem 0.06rem 0.06rem;
		background:
			linear-gradient(
				180deg,
				transparent 0 14%,
				rgba(255, 255, 255, 0.45) 14% 20%,
				transparent 20%
			),
			linear-gradient(180deg, #ef7d70, #d05a50);
		box-shadow: inset -0.16rem 0 0 rgba(80, 30, 20, 0.16);
	}

	.a-book-1 {
		height: 1.8rem;
	}

	.a-book-2 {
		height: 2.15rem;
		background:
			linear-gradient(
				180deg,
				transparent 0 14%,
				rgba(255, 255, 255, 0.45) 14% 20%,
				transparent 20%
			),
			linear-gradient(180deg, #7cbdf0, #4a92cf);
	}

	.a-book-3 {
		height: 1.5rem;
		background:
			linear-gradient(
				180deg,
				transparent 0 14%,
				rgba(255, 255, 255, 0.45) 14% 20%,
				transparent 20%
			),
			linear-gradient(180deg, #8fd1a8, #5aa985);
	}

	.a-book-4 {
		height: 1.95rem;
		transform: rotate(-8deg);
		transform-origin: 50% 100%;
		background:
			linear-gradient(
				180deg,
				transparent 0 14%,
				rgba(255, 255, 255, 0.45) 14% 20%,
				transparent 20%
			),
			linear-gradient(180deg, #f8cf72, #e4a62f);
	}

	.a-jar {
		display: block;
		position: relative;
		width: 1.05rem;
		height: 1.32rem;
		margin-left: 0.24rem;
		border-radius: 0.34rem 0.34rem 0.3rem 0.3rem;
		border: 2px solid rgba(165, 115, 65, 0.65);
		background:
			radial-gradient(circle at 34% 62%, #e4574f 0 0.11rem, transparent 0.13rem),
			radial-gradient(circle at 66% 48%, #f5a623 0 0.1rem, transparent 0.12rem),
			radial-gradient(circle at 62% 76%, #e4574f 0 0.1rem, transparent 0.12rem),
			rgba(255, 255, 255, 0.62);
		box-shadow: inset 0.16rem 0 0 rgba(255, 255, 255, 0.4);
	}

	.a-jar::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.3rem;
		width: 0.98rem;
		height: 0.28rem;
		transform: translateX(-50%);
		border-radius: 0.14rem;
		background: #c58a4d;
	}

	.a-bracket {
		position: absolute;
		bottom: -0.86rem;
		width: 0.26rem;
		height: 0.62rem;
		background: #a86d34;
		border-radius: 0 0 0.14rem 0.14rem;
		transform-origin: 50% 0;
	}

	.a-bracket-l {
		left: 0.55rem;
		transform: rotate(24deg);
	}

	.a-bracket-r {
		right: 0.55rem;
		transform: rotate(-24deg);
	}

	.a-bunting {
		position: absolute;
		top: 0.22rem;
		left: 9.7rem;
		right: 8.1rem;
		height: 1.45rem;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		z-index: 1;
	}

	.a-bunting::before {
		content: '';
		position: absolute;
		left: -0.5rem;
		right: -0.5rem;
		top: 0.05rem;
		height: 0.8rem;
		border-bottom: 2px solid rgba(150, 100, 55, 0.5);
		border-radius: 0 0 50% 50% / 100% 100%;
	}

	.a-bunting i {
		display: block;
		width: 0.74rem;
		height: 0.86rem;
		background: #e4574f;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		transform-origin: 50% 0;
		animation: a-flag-sway 3.4s ease-in-out infinite;
	}

	.a-bunting i:nth-child(1) {
		margin-top: 0.24rem;
		animation-delay: -0.2s;
	}

	.a-bunting i:nth-child(2) {
		margin-top: 0.56rem;
		background: #f5a623;
		animation-delay: -0.7s;
	}

	.a-bunting i:nth-child(3) {
		margin-top: 0.78rem;
		background: #6bbf7a;
		animation-delay: -1.2s;
	}

	.a-bunting i:nth-child(4) {
		margin-top: 0.88rem;
		background: #5aa9e6;
		animation-delay: -1.7s;
	}

	.a-bunting i:nth-child(5) {
		margin-top: 0.78rem;
		background: #9b7ed9;
		animation-delay: -2.2s;
	}

	.a-bunting i:nth-child(6) {
		margin-top: 0.56rem;
		background: #f5a623;
		animation-delay: -2.7s;
	}

	.a-bunting i:nth-child(7) {
		margin-top: 0.24rem;
		background: #e4574f;
		animation-delay: -3.2s;
	}

	@keyframes a-flag-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(4deg);
		}
	}

	.a-lamp {
		position: absolute;
		top: 0;
		left: 50%;
		width: 5.2rem;
		height: 4.6rem;
		transform: translateX(-50%);
		z-index: 1;
	}

	.a-lamp-cord {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 1.2rem;
		background: #8f5b28;
		transform: translateX(-50%);
	}

	.a-lamp-shade {
		position: absolute;
		left: 50%;
		top: 1.08rem;
		width: 4.1rem;
		height: 1.85rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #ffe08e 0%, #f9bd4b 45%, #f0962a 100%);
		clip-path: polygon(24% 0, 76% 0, 100% 100%, 0 100%);
		filter: drop-shadow(0 0.14rem 0 #c4841a);
	}

	.a-lamp-shade::after {
		content: '';
		position: absolute;
		left: 4%;
		right: 4%;
		bottom: 0.06rem;
		height: 0.28rem;
		border-radius: 999px;
		background: #c4841a;
	}

	.a-lamp-glow {
		position: absolute;
		left: 50%;
		top: 2.9rem;
		width: 9rem;
		height: 5.4rem;
		transform: translateX(-50%);
		background: radial-gradient(ellipse at 50% 10%, rgba(255, 226, 140, 0.62), transparent 66%);
		animation: a-lamp-breathe 4.4s ease-in-out infinite;
	}

	@keyframes a-lamp-breathe {
		0%,
		100% {
			opacity: 0.62;
		}
		50% {
			opacity: 1;
		}
	}

	.a-table {
		position: absolute;
		left: 0;
		right: 0;
		top: 52%;
		bottom: 0;
		background: linear-gradient(180deg, #d39a5d 0, #c4894c 0.4rem, #a9723c 0.45rem, #94612f 100%);
	}

	.a-cloth {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.42rem;
		bottom: 0;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(217, 99, 78, 0.24) 0 1.45rem,
				transparent 1.45rem 2.9rem
			),
			repeating-linear-gradient(
				0deg,
				rgba(217, 99, 78, 0.22) 0 1.45rem,
				transparent 1.45rem 2.9rem
			),
			linear-gradient(180deg, #fdeacb 0%, #f8dcb0 46%, #efc98f 100%);
		box-shadow: inset 0 0.4rem 0.6rem rgba(255, 255, 255, 0.35);
	}

	.a-lace {
		position: absolute;
		top: 0.42rem;
		left: 0;
		right: 0;
		height: 0.62rem;
		z-index: 1;
		background: radial-gradient(circle at 0.5rem 0, #fff8ea 0 0.42rem, transparent 0.45rem) repeat-x;
		background-size: 1rem 0.62rem;
		filter: drop-shadow(0 0.08rem 0.08rem rgba(110, 65, 25, 0.25));
	}

	.a-mug {
		position: absolute;
		top: 54%;
		left: 1.05rem;
		width: 2.25rem;
		height: 2.45rem;
		z-index: 2;
		border-radius: 0.28rem 0.28rem 0.65rem 0.65rem;
		border: 3px solid #b97c42;
		background: linear-gradient(90deg, #fffdf7 0%, #f6e7cc 62%, #e8d2ac 100%);
		box-shadow:
			inset -0.3rem 0 0 rgba(190, 150, 95, 0.28),
			0 0.28rem 0 rgba(120, 70, 30, 0.28),
			0 0.42rem 0.55rem rgba(90, 55, 20, 0.2);
	}

	.a-mug-handle {
		position: absolute;
		right: -0.82rem;
		top: 0.5rem;
		width: 0.86rem;
		height: 1.05rem;
		border: 0.24rem solid #b97c42;
		border-left: none;
		border-radius: 0 999px 999px 0;
	}

	.a-mug-coffee {
		position: absolute;
		top: 0.24rem;
		left: 0.28rem;
		right: 0.28rem;
		height: 0.34rem;
		border-radius: 50%;
		background: radial-gradient(ellipse at 50% 40%, #a9713f, #6f421f);
	}

	.a-steam {
		position: absolute;
		bottom: calc(100% + 0.05rem);
		width: 0.17rem;
		height: 0.95rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.9);
		filter: blur(0.6px);
		animation: a-steam-rise 2.8s ease-in-out infinite;
	}

	.a-steam-1 {
		left: 0.42rem;
	}

	.a-steam-2 {
		left: 0.95rem;
		height: 1.15rem;
		animation-delay: -0.9s;
	}

	.a-steam-3 {
		left: 1.45rem;
		height: 0.8rem;
		animation-delay: -1.7s;
	}

	@keyframes a-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.3rem) scaleX(0.8);
		}
		35% {
			opacity: 0.9;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.05rem) translateX(0.14rem) scaleX(1.15);
		}
	}

	.a-jam {
		position: absolute;
		top: 54%;
		right: 1.35rem;
		width: 1.95rem;
		height: 1.95rem;
		z-index: 2;
		border-radius: 0.4rem 0.4rem 0.68rem 0.68rem;
		border: 3px solid #fffdf7;
		background:
			linear-gradient(180deg, transparent 0 72%, rgba(120, 30, 30, 0.25) 72% 100%),
			linear-gradient(180deg, #ff9a86, #e4574f);
		box-shadow:
			inset 0.24rem 0 0 rgba(255, 255, 255, 0.28),
			0 0.28rem 0 rgba(120, 70, 30, 0.28),
			0 0.42rem 0.55rem rgba(90, 55, 20, 0.2);
	}

	.a-jam-lid {
		position: absolute;
		left: -0.18rem;
		right: -0.18rem;
		top: -0.42rem;
		height: 0.5rem;
		border-radius: 0.24rem;
		background: linear-gradient(180deg, #fbe6bd, #e6bd86);
		border: 2px solid #b97c42;
	}

	.a-jam-label {
		position: absolute;
		left: 16%;
		right: 16%;
		top: 38%;
		height: 0.74rem;
		border-radius: 0.24rem;
		background: #fff7e8;
		box-shadow: inset 0 -0.2rem 0 #f5a623;
	}

	.a-spoon {
		position: absolute;
		top: 55%;
		left: 5.1rem;
		width: 2.5rem;
		height: 0.3rem;
		z-index: 2;
		border-radius: 999px;
		background: linear-gradient(180deg, #f7f3ea, #b6ad9c);
		box-shadow: 0 0.14rem 0.2rem rgba(90, 55, 25, 0.25);
		transform: rotate(22deg);
	}

	.a-spoon::before {
		content: '';
		position: absolute;
		left: -0.4rem;
		top: -0.13rem;
		width: 0.8rem;
		height: 0.55rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #fbf8f0, #c9c0ad);
	}

	.a-cookie {
		position: absolute;
		z-index: 2;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background:
			radial-gradient(circle at 34% 38%, #6f421f 0 0.1rem, transparent 0.12rem),
			radial-gradient(circle at 66% 60%, #6f421f 0 0.09rem, transparent 0.11rem),
			radial-gradient(circle at 42% 72%, #6f421f 0 0.08rem, transparent 0.1rem),
			radial-gradient(circle at 40% 30%, #f3cc8a, #d9a05c 70%, #b97c42);
		box-shadow: 0 0.16rem 0.25rem rgba(90, 55, 20, 0.28);
		transform: rotate(-12deg);
	}

	.a-cookie-1 {
		right: 4.4rem;
		top: 54.5%;
	}

	.a-cookie-2 {
		right: 5.35rem;
		top: 54.2%;
		width: 0.86rem;
		height: 0.86rem;
		transform: rotate(28deg);
	}

	.bunny-A {
		left: 17%;
		bottom: 43%;
		width: 4.1rem;
		height: 4.1rem;
		filter: drop-shadow(0 0.26rem 0.28rem rgba(95, 58, 22, 0.28));
	}

	.zone-A {
		margin: 3.5rem auto 0.95rem;
	}

	.a-easel {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.a-easel::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 4%;
		width: 4.4rem;
		height: 0.3rem;
		border-radius: 0.15rem;
		background: linear-gradient(180deg, #e2b172, #b97c42);
		box-shadow: 0 0.14rem 0.2rem rgba(85, 50, 15, 0.24);
		transform: translateX(-50%);
	}

	.a-easel-leg {
		position: absolute;
		left: 50%;
		top: 58%;
		width: 0.32rem;
		height: 52%;
		border-radius: 0.16rem;
		background: linear-gradient(90deg, #e2b172, #b97c42 70%, #9a662f);
		box-shadow: 0.08rem 0.1rem 0.18rem rgba(85, 50, 15, 0.25);
		transform-origin: 50% 0;
	}

	.a-easel-leg-l {
		transform: translateX(-300%) rotate(19deg);
	}

	.a-easel-leg-r {
		transform: translateX(200%) rotate(-19deg);
	}

	.a-easel-ledge {
		position: absolute;
		left: 50%;
		top: calc(100% + 0.5rem);
		width: 7.7rem;
		height: 0.4rem;
		border-radius: 0.22rem;
		background: linear-gradient(180deg, #e2b172, #b97c42);
		box-shadow:
			0 0.18rem 0 #8f5b28,
			0 0.3rem 0.42rem rgba(85, 50, 15, 0.28);
		transform: translateX(-50%);
	}

	.card-A {
		--rest-transform: rotate(-1.6deg);
		width: fit-content;
		padding: 0.42rem 0.42rem 0.44rem;
		border-radius: 1.05rem;
		border: 2px solid #ecd9bb;
		background: linear-gradient(180deg, #fffefb, #fff5e4);
		box-shadow:
			0 0.4rem 0 #cfa66f,
			0 0.72rem 1.15rem rgba(85, 48, 12, 0.32),
			inset 0 0 0 0.14rem #ffffff;
		transform: rotate(-1.6deg);
	}

	.card-A:hover:not(.dragging):not(.good):not(.wrong) {
		transform: translateY(-0.22rem) rotate(0.8deg);
		box-shadow:
			0 0.52rem 0 #cfa66f,
			0 0.95rem 1.4rem rgba(85, 48, 12, 0.34),
			inset 0 0 0 0.14rem #ffffff;
	}

	.card-A.dragging {
		transform: translate(var(--drag-x), var(--drag-y)) rotate(-3deg) scale(1.07);
		box-shadow:
			0 1.1rem 1.7rem rgba(60, 30, 5, 0.42),
			0 0 0 0.22rem rgba(245, 166, 35, 0.6),
			inset 0 0 0 0.14rem #ffffff;
	}

	.card-A.good {
		animation: a-card-tuck 820ms cubic-bezier(0.3, 1.2, 0.5, 1) both;
	}

	.card-A.wrong {
		animation: a-card-shake 460ms ease-in-out 1;
	}

	@keyframes a-card-tuck {
		0% {
			transform: translate(0, 0) rotate(-1.6deg) scale(1);
			opacity: 1;
		}
		45% {
			transform: translate(calc(var(--tuck-x) * 0.55), calc(var(--tuck-y) * 0.42)) rotate(5deg)
				scale(0.93);
			opacity: 1;
		}
		100% {
			transform: translate(var(--tuck-x), var(--tuck-y)) rotate(-4deg) scale(0.66);
			opacity: 0.86;
		}
	}

	@keyframes a-card-shake {
		0%,
		100% {
			transform: rotate(-1.6deg);
		}
		22% {
			transform: translateX(-0.34rem) rotate(-5deg);
		}
		45% {
			transform: translateX(0.3rem) rotate(4deg);
		}
		68% {
			transform: translateX(-0.18rem) rotate(-2.5deg);
		}
		85% {
			transform: translateX(0.12rem) rotate(1.5deg);
		}
	}

	.card-A .me-card-art {
		width: 5.3rem;
		height: 5.3rem;
		border-radius: 0.72rem;
		background: #ffe9c9;
		box-shadow: inset 0 0 0 1px rgba(140, 95, 45, 0.18);
	}

	.a-tape {
		position: absolute;
		top: -0.58rem;
		left: 50%;
		width: 2.7rem;
		height: 0.82rem;
		border-radius: 0.12rem;
		background:
			repeating-linear-gradient(45deg, rgba(255, 255, 255, 0.32) 0 4px, transparent 4px 8px),
			#f6c97e;
		box-shadow: 0 1px 2px rgba(90, 50, 10, 0.18);
		transform: translateX(-50%) rotate(-3deg);
		z-index: 4;
	}

	.a-card-caption {
		display: flex;
		align-items: center;
		gap: 0.2rem;
		padding: 0.26rem 0.24rem 0.02rem;
	}

	.a-card-caption i {
		display: block;
		height: 0.24rem;
		border-radius: 999px;
		background: #ebd9bc;
	}

	.a-card-caption i:nth-child(1) {
		width: 1.25rem;
	}

	.a-card-caption i:nth-child(2) {
		width: 0.8rem;
	}

	.a-card-caption i:nth-child(3) {
		width: 0.46rem;
		background: #f5c47a;
	}

	.trays-A {
		gap: 0.85rem;
		max-width: 26.5rem;
	}

	.tray-A {
		gap: 0.16rem;
		min-height: 6.85rem;
		padding: 0.52rem 0.55rem 0.56rem;
		border-radius: 1.3rem;
		border: 2.5px solid #e2a45a;
		background:
			radial-gradient(circle at 50% 0%, rgba(255, 255, 255, 0.55), transparent 62%),
			repeating-linear-gradient(
				45deg,
				rgba(255, 255, 255, 0.16) 0 0.42rem,
				rgba(255, 255, 255, 0) 0.42rem 0.84rem
			),
			linear-gradient(180deg, #ffe7b8 0%, #f6c680 58%, #eda956 100%);
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(150, 85, 20, 0.22),
			inset 0 -0.2rem 0.35rem rgba(150, 85, 20, 0.16),
			0 0.35rem 0 #c98a45,
			0 0.6rem 0.85rem rgba(85, 48, 12, 0.25);
	}

	.tray-A.tray-pm {
		border-color: #8a84c9;
		background:
			radial-gradient(circle at 50% 0%, rgba(255, 255, 255, 0.22), transparent 62%),
			repeating-linear-gradient(
				45deg,
				rgba(255, 255, 255, 0.07) 0 0.42rem,
				rgba(255, 255, 255, 0) 0.42rem 0.84rem
			),
			linear-gradient(180deg, #6a63a8 0%, #4f488a 55%, #3b3470 100%);
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(20, 15, 60, 0.35),
			inset 0 -0.2rem 0.35rem rgba(20, 15, 60, 0.3),
			0 0.35rem 0 #2a2456,
			0 0.6rem 0.85rem rgba(30, 22, 70, 0.34);
	}

	.tray-A .me-tray-stitch {
		position: absolute;
		inset: 0.32rem;
		border-radius: 0.98rem;
		border: 2px dashed rgba(180, 100, 30, 0.48);
		pointer-events: none;
	}

	.tray-A.tray-pm .me-tray-stitch {
		border-color: rgba(225, 215, 255, 0.42);
	}

	.tray-A .me-tray-ico {
		top: 0.72rem;
		right: 0.8rem;
	}

	.tray-A .me-tray-art {
		width: 3.05rem;
		height: 3.05rem;
		border-radius: 50%;
		border: 3px solid #fffaf0;
		box-shadow:
			0 0.2rem 0.4rem rgba(60, 30, 10, 0.28),
			0 0 0 0.18rem rgba(255, 255, 255, 0.28);
	}

	.tray-A .me-label {
		margin-top: 0.18rem;
		font-size: 1.2rem;
		color: var(--ink);
	}

	.tray-A.tray-pm .me-label {
		color: #fff7ec;
		text-shadow: 0 1px 0 rgba(20, 12, 50, 0.45);
	}

	@media (hover: hover) {
		.tray-A:hover:not(:disabled) {
			transform: translateY(-0.22rem) scale(1.015);
			border-color: #f5a623;
		}

		.tray-A.tray-pm:hover:not(:disabled) {
			border-color: #b9b2f2;
		}
	}

	.tray-A.over {
		transform: translateY(-0.32rem) scale(1.045);
		border-color: #f5a623;
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(150, 85, 20, 0.2),
			0 0 0 0.22rem #f5a623,
			0 0 1.4rem rgba(245, 177, 70, 0.9),
			0 0.52rem 0 #c98a45,
			0 0.75rem 1rem rgba(85, 48, 12, 0.28);
	}

	.tray-A.tray-pm.over {
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(20, 15, 60, 0.3),
			0 0 0 0.22rem #ffd166,
			0 0 1.5rem rgba(255, 196, 100, 0.85),
			0 0.52rem 0 #2a2456,
			0 0.75rem 1rem rgba(20, 14, 55, 0.4);
	}

	.tray-A.over .me-tray-stitch {
		border-color: #fffdf7;
		animation: a-stitch-blink 0.55s ease-in-out infinite alternate;
	}

	.tray-A.over .me-tray-art {
		transform: scale(1.09) rotate(-3deg);
	}

	@keyframes a-stitch-blink {
		from {
			opacity: 0.45;
		}
		to {
			opacity: 1;
		}
	}

	.tray-A.good {
		z-index: 6;
		border-color: #fff3cf;
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(150, 85, 20, 0.18),
			0 0 0 0.28rem #f5a623,
			0 0 0 0.48rem rgba(245, 166, 35, 0.32),
			0 0 1.6rem rgba(245, 177, 70, 0.62),
			0 0.5rem 0.9rem rgba(60, 30, 10, 0.3);
		animation: a-tray-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.tray-A.wrong {
		z-index: 6;
		border-color: #ffd9d4;
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(120, 50, 20, 0.16),
			0 0 0 0.26rem #e4574f,
			0 0 0 0.44rem rgba(228, 87, 79, 0.28),
			0 0.5rem 0.9rem rgba(60, 30, 10, 0.28);
		animation: a-tray-wobble 440ms ease-in-out 1;
	}

	@keyframes a-tray-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		36% {
			transform: translateY(-0.5rem) scale(1.05) rotate(-1.2deg);
		}
		68% {
			transform: translateY(0.08rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.025);
		}
	}

	@keyframes a-tray-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-2.5deg);
		}
		42% {
			transform: translateX(0.3rem) rotate(2.5deg);
		}
		62% {
			transform: translateX(-0.22rem) rotate(-1.8deg);
		}
		82% {
			transform: translateX(0.15rem) rotate(1.2deg);
		}
	}

	/* ── B — Twilight lantern picnic (lp-) ────────────────────────────────── */
	.stage-B {
		background: linear-gradient(
			180deg,
			#1d1646 0%,
			#34256b 30%,
			#6b4383 52%,
			#2b1e54 52.1%,
			#1a1338 100%
		);
		border-color: #3d2c6e;
		padding: 0.55rem 0.7rem 0.95rem;
	}

	.b-sky {
		position: absolute;
		inset: 0 0 46% 0;
		background: linear-gradient(
			180deg,
			#140e36 0%,
			#221850 30%,
			#412c78 55%,
			#7f4787 74%,
			#d36f7f 88%,
			#ffad74 100%
		);
	}

	.b-stars {
		position: absolute;
		inset: 0;
	}

	.b-stars i {
		position: absolute;
		left: var(--sx);
		top: var(--sy);
		width: var(--ss);
		height: var(--ss);
		border-radius: 50%;
		background: #fff6d8;
		box-shadow: 0 0 0.45rem rgba(255, 244, 200, 0.9);
		animation: b-star-twinkle 2.8s ease-in-out infinite;
		animation-delay: var(--sd);
	}

	@keyframes b-star-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.8);
		}
		50% {
			opacity: 1;
			transform: scale(1.25);
		}
	}

	.b-sunset-glow {
		position: absolute;
		left: 50%;
		bottom: -2.2rem;
		width: 21rem;
		height: 6.4rem;
		transform: translateX(-50%);
		background: radial-gradient(
			ellipse at 50% 100%,
			rgba(255, 184, 112, 0.85),
			rgba(255, 140, 130, 0.36) 45%,
			transparent 72%
		);
		animation: b-glow-breathe 6s ease-in-out infinite;
	}

	@keyframes b-glow-breathe {
		0%,
		100% {
			opacity: 0.72;
			transform: translateX(-50%) scaleX(0.96);
		}
		50% {
			opacity: 1;
			transform: translateX(-50%) scaleX(1.04);
		}
	}

	.b-moon {
		position: absolute;
		top: 1.1rem;
		right: 1.45rem;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		box-shadow: inset -0.72rem 0.22rem 0 0 #ffe9ad;
		transform: rotate(-18deg);
		filter: drop-shadow(0 0 0.7rem rgba(255, 231, 170, 0.6));
		animation: b-moon-float 6.4s ease-in-out infinite;
	}

	@keyframes b-moon-float {
		0%,
		100% {
			transform: translateY(0) rotate(-18deg);
		}
		50% {
			transform: translateY(-0.24rem) rotate(-13deg);
		}
	}

	.b-cloud {
		position: absolute;
		height: 1.05rem;
		border-radius: 999px;
		background: rgba(176, 136, 210, 0.36);
		filter: blur(2px);
		animation: b-cloud-drift 15s ease-in-out infinite alternate;
	}

	.b-cloud-1 {
		top: 2.7rem;
		left: 10%;
		width: 7rem;
	}

	.b-cloud-2 {
		top: 4.4rem;
		right: 20%;
		width: 5rem;
		height: 0.82rem;
		opacity: 0.72;
		animation-duration: 19s;
		animation-direction: alternate-reverse;
	}

	@keyframes b-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.8rem);
		}
	}

	.b-lights {
		position: absolute;
		top: 0;
		left: 4%;
		right: 4%;
		height: 3.6rem;
		z-index: 1;
	}

	.b-string {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.25rem;
		height: 2.3rem;
		border-bottom: 2px solid rgba(255, 220, 170, 0.55);
		border-radius: 0 0 50% 50% / 100% 100%;
	}

	.b-bulb {
		position: absolute;
		left: var(--bx);
		top: var(--by);
		width: 0.5rem;
		height: 0.62rem;
		margin-left: -0.25rem;
		border-radius: 50% 50% 45% 45%;
		background: radial-gradient(circle at 40% 30%, #fff7d6, #ffd166 55%, #f5a623);
		box-shadow: 0 0 0.7rem 0.18rem rgba(255, 205, 100, 0.62);
		animation: b-bulb-twinkle 2.4s ease-in-out infinite;
		animation-delay: var(--bd);
	}

	@keyframes b-bulb-twinkle {
		0%,
		100% {
			opacity: 0.72;
			transform: scale(0.92);
			box-shadow: 0 0 0.5rem 0.1rem rgba(255, 205, 100, 0.45);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
			box-shadow: 0 0 0.95rem 0.24rem rgba(255, 210, 110, 0.8);
		}
	}

	.b-lantern {
		position: absolute;
		top: 0;
		z-index: 1;
		width: 2.5rem;
		height: 4rem;
		transform-origin: 50% 0;
		animation: b-lantern-sway 5.4s ease-in-out infinite;
	}

	.b-lantern-1 {
		left: 1.5rem;
	}

	.b-lantern-2 {
		right: 4.4rem;
		top: 0.3rem;
		width: 1.85rem;
		height: 3rem;
		animation-delay: -2.5s;
	}

	.b-lantern-cord {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 0.85rem;
		background: #c9a26a;
		transform: translateX(-50%);
	}

	.b-lantern-body {
		position: absolute;
		left: 50%;
		top: 0.82rem;
		width: 100%;
		height: 2.9rem;
		transform: translateX(-50%);
		border-radius: 46% 46% 42% 42% / 34% 34% 30% 30%;
		background:
			repeating-linear-gradient(90deg, rgba(130, 50, 20, 0.22) 0 2px, transparent 2px 14%),
			radial-gradient(circle at 50% 38%, #fff3c4 0%, #ffc95e 42%, #f07a3a 82%, #b9452c 100%);
		box-shadow:
			inset 0 0 0.6rem rgba(255, 255, 255, 0.4),
			0 0 1.4rem rgba(255, 170, 80, 0.55);
	}

	.b-lantern-2 .b-lantern-body {
		height: 2.1rem;
	}

	.b-lantern-body::before,
	.b-lantern-body::after {
		content: '';
		position: absolute;
		left: 50%;
		transform: translateX(-50%);
		background: #7a3a24;
		border-radius: 0.12rem;
	}

	.b-lantern-body::before {
		top: -0.16rem;
		width: 38%;
		height: 0.22rem;
	}

	.b-lantern-body::after {
		bottom: -0.2rem;
		width: 28%;
		height: 0.22rem;
	}

	.b-lantern-halo {
		position: absolute;
		left: 50%;
		top: 0.9rem;
		width: 7.4rem;
		height: 7.4rem;
		margin-left: -3.7rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 190, 90, 0.4), transparent 66%);
		animation: b-halo-pulse 4.6s ease-in-out infinite;
		pointer-events: none;
	}

	@keyframes b-lantern-sway {
		0%,
		100% {
			transform: rotate(-3.4deg);
		}
		50% {
			transform: rotate(3.4deg);
		}
	}

	@keyframes b-halo-pulse {
		0%,
		100% {
			opacity: 0.62;
			transform: scale(0.94);
		}
		50% {
			opacity: 1;
			transform: scale(1.06);
		}
	}

	.b-hills {
		position: absolute;
		left: 0;
		right: 0;
		top: 42%;
		height: 12%;
		z-index: 1;
	}

	.b-hill {
		position: absolute;
		bottom: 0;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.b-hill-1 {
		left: -8%;
		width: 58%;
		height: 100%;
		background: linear-gradient(180deg, #4a3178, #33205f);
	}

	.b-hill-2 {
		right: -10%;
		width: 62%;
		height: 88%;
		background: linear-gradient(180deg, #3c2868, #281a50);
	}

	.b-hill-3 {
		left: 32%;
		width: 38%;
		height: 62%;
		background: linear-gradient(180deg, #2d1e58, #201544);
	}

	.b-ground {
		position: absolute;
		left: 0;
		right: 0;
		top: 54%;
		bottom: 0;
		background:
			repeating-linear-gradient(100deg, rgba(130, 100, 180, 0.12) 0 2px, transparent 2px 15px),
			linear-gradient(180deg, #2f2258 0%, #241a48 42%, #1a1236 100%);
	}

	.b-blanket {
		position: absolute;
		left: 4.5%;
		right: 4.5%;
		top: 57.5%;
		bottom: 0.95rem;
		border-radius: 1.8rem;
		border: 2px solid rgba(255, 210, 160, 0.24);
		border-bottom: 4px dashed rgba(255, 215, 165, 0.32);
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 200, 150, 0.15) 0 1.1rem,
				transparent 1.1rem 2.2rem
			),
			repeating-linear-gradient(
				0deg,
				rgba(255, 200, 150, 0.15) 0 1.1rem,
				transparent 1.1rem 2.2rem
			),
			linear-gradient(180deg, rgba(125, 72, 135, 0.62), rgba(68, 38, 92, 0.72));
		box-shadow:
			0 0.55rem 1.2rem rgba(8, 4, 25, 0.48),
			inset 0 0 1.4rem rgba(20, 10, 50, 0.45);
	}

	.b-fireflies {
		position: absolute;
		inset: 0;
		z-index: 2;
	}

	.b-firefly {
		position: absolute;
		left: var(--fx);
		top: var(--fy);
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #fff4b0;
		box-shadow:
			0 0 0.5rem 0.2rem rgba(255, 236, 140, 0.75),
			0 0 1.2rem 0.4rem rgba(255, 220, 110, 0.32);
		animation: b-firefly-drift 5.2s ease-in-out infinite;
		animation-delay: var(--fd);
	}

	@keyframes b-firefly-drift {
		0%,
		100% {
			opacity: 0.2;
			transform: translate(0, 0) scale(0.8);
		}
		30% {
			opacity: 1;
			transform: translate(0.55rem, -0.75rem) scale(1.1);
		}
		65% {
			opacity: 0.75;
			transform: translate(-0.35rem, -1.3rem) scale(1);
		}
	}

	.bunny-B {
		left: 13%;
		bottom: 45%;
		width: 4.1rem;
		height: 4.1rem;
		filter: drop-shadow(0 0 0.5rem rgba(255, 190, 110, 0.35))
			drop-shadow(0 0.25rem 0.25rem rgba(8, 4, 25, 0.4));
	}

	.zone-B {
		margin: 3.55rem auto 0.95rem;
	}

	.b-card-halo {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 15rem;
		height: 11rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(ellipse, rgba(255, 190, 100, 0.42), transparent 66%);
		animation: b-halo-pulse 4.8s ease-in-out infinite;
		pointer-events: none;
	}

	.card-B {
		--rest-transform: rotate(1.2deg);
		width: fit-content;
		padding: 0.5rem;
		border-radius: 1.3rem;
		border: 2.5px solid #fff3d0;
		background: linear-gradient(180deg, #fff6dc 0%, #ffe7b4 55%, #f6c97e 100%);
		box-shadow:
			0 0 0 0.2rem rgba(255, 190, 100, 0.32),
			0 0 1.8rem rgba(255, 178, 84, 0.58),
			0 0.5rem 0 rgba(120, 60, 30, 0.5),
			0 0.82rem 1.3rem rgba(8, 4, 25, 0.52);
		transform: rotate(1.2deg);
	}

	.card-B:hover:not(.dragging):not(.good):not(.wrong) {
		transform: translateY(-0.24rem) rotate(-0.8deg);
		box-shadow:
			0 0 0 0.22rem rgba(255, 205, 130, 0.45),
			0 0 2.4rem rgba(255, 186, 90, 0.7),
			0 0.62rem 0 rgba(120, 60, 30, 0.5),
			0 1rem 1.5rem rgba(8, 4, 25, 0.55);
	}

	.card-B.dragging {
		transform: translate(var(--drag-x), var(--drag-y)) rotate(4deg) scale(1.07);
		box-shadow:
			0 0 0 0.22rem rgba(255, 214, 130, 0.72),
			0 0 2.6rem rgba(255, 186, 90, 0.9),
			0 0.9rem 1.4rem rgba(8, 4, 25, 0.58);
	}

	.card-B.good {
		animation: b-card-tuck 860ms cubic-bezier(0.3, 1.2, 0.5, 1) both;
	}

	.card-B.wrong {
		animation: b-card-wobble 480ms ease-in-out 1;
	}

	@keyframes b-card-tuck {
		0% {
			transform: translate(0, 0) rotate(1.2deg) scale(1);
			opacity: 1;
		}
		42% {
			transform: translate(calc(var(--tuck-x) * 0.5), calc(var(--tuck-y) * 0.28 - 1.15rem))
				rotate(8deg) scale(0.94);
			opacity: 1;
		}
		76% {
			transform: translate(calc(var(--tuck-x) * 0.92), calc(var(--tuck-y) * 0.84)) rotate(-5deg)
				scale(0.74);
			opacity: 0.94;
		}
		100% {
			transform: translate(var(--tuck-x), var(--tuck-y)) rotate(0deg) scale(0.64);
			opacity: 0.84;
		}
	}

	@keyframes b-card-wobble {
		0%,
		100% {
			transform: rotate(1.2deg);
		}
		22% {
			transform: translateX(-0.3rem) rotate(-4deg);
		}
		45% {
			transform: translateX(0.3rem) rotate(5deg);
		}
		68% {
			transform: translateX(-0.18rem) rotate(-2deg);
		}
		85% {
			transform: translateX(0.12rem) rotate(2.5deg);
		}
	}

	.card-B .me-card-art {
		width: 5.1rem;
		height: 5.1rem;
		border-radius: 0.85rem;
		border: 2px solid #fff7e2;
		background: #ffdfa8;
		box-shadow: 0 0.16rem 0.4rem rgba(90, 45, 10, 0.28);
	}

	.card-B .me-card-grip {
		border-color: #2f2258;
		background: #2f2258;
		box-shadow:
			0 0.12rem 0.2rem rgba(8, 4, 25, 0.4),
			0 0 0.5rem rgba(255, 200, 110, 0.45);
	}

	.card-B .me-card-grip i {
		background: rgba(255, 240, 210, 0.55);
	}

	.card-B .me-card-grip i:nth-child(2) {
		background: #ffd166;
	}

	.b-card-hook {
		position: absolute;
		top: -0.92rem;
		left: 50%;
		width: 1.05rem;
		height: 1.02rem;
		border: 0.2rem solid #e8c07a;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
		transform: translateX(-50%);
		z-index: 1;
	}

	.b-card-flame {
		position: absolute;
		top: -0.55rem;
		right: -0.5rem;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 50%;
		border: 2px solid #fff3d0;
		background: radial-gradient(circle at 42% 36%, #fff7d6 0%, #ffb347 58%, #f07a3a 100%);
		box-shadow: 0 0 0.85rem rgba(255, 170, 80, 0.85);
		z-index: 4;
		animation: b-flame-flicker 1.9s ease-in-out infinite;
	}

	@keyframes b-flame-flicker {
		0%,
		100% {
			transform: scale(1);
			box-shadow: 0 0 0.7rem rgba(255, 170, 80, 0.7);
		}
		50% {
			transform: scale(1.12);
			box-shadow: 0 0 1.15rem rgba(255, 190, 100, 0.95);
		}
	}

	.trays-B {
		gap: 0.9rem;
		max-width: 26rem;
	}

	.tray-B {
		gap: 0.16rem;
		min-height: 6.95rem;
		padding: 0.56rem 0.55rem 0.58rem;
		border-radius: 1.5rem;
		border: 2.5px solid #f3b878;
		background:
			repeating-linear-gradient(
				45deg,
				rgba(255, 255, 255, 0.2) 0 0.3rem,
				transparent 0.3rem 0.62rem
			),
			repeating-linear-gradient(
				-45deg,
				rgba(180, 100, 50, 0.22) 0 0.3rem,
				transparent 0.3rem 0.62rem
			),
			radial-gradient(circle at 50% 0%, rgba(255, 244, 210, 0.75), transparent 62%),
			linear-gradient(180deg, #ffd8a2 0%, #f6a96a 58%, #e78a56 100%);
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(120, 50, 20, 0.25),
			0 0.35rem 0 #a85a3c,
			0 0.7rem 1rem rgba(8, 4, 25, 0.45),
			0 0 0.9rem rgba(255, 170, 90, 0.28);
	}

	.tray-B.tray-pm {
		border-color: #b7a4f0;
		background:
			repeating-linear-gradient(
				45deg,
				rgba(200, 190, 255, 0.12) 0 0.3rem,
				transparent 0.3rem 0.62rem
			),
			repeating-linear-gradient(-45deg, rgba(20, 15, 60, 0.3) 0 0.3rem, transparent 0.3rem 0.62rem),
			radial-gradient(circle at 50% 0%, rgba(190, 160, 255, 0.5), transparent 62%),
			linear-gradient(180deg, #5a4a9c 0%, #3a2d75 58%, #281f58 100%);
		box-shadow:
			inset 0 0.18rem 0.45rem rgba(10, 5, 40, 0.5),
			0 0.35rem 0 #1b1540,
			0 0.7rem 1rem rgba(4, 2, 18, 0.55),
			0 0 1rem rgba(150, 120, 255, 0.35);
	}

	.tray-B .me-tray-stitch {
		position: absolute;
		inset: 0.34rem;
		border-radius: 1.16rem;
		border: 2px dashed rgba(255, 240, 210, 0.5);
		pointer-events: none;
	}

	.tray-B .me-tray-ico {
		top: 0.72rem;
		right: 0.82rem;
	}

	.tray-B .me-tray-art {
		width: 3.05rem;
		height: 3.05rem;
		border-radius: 50%;
		border: 3px solid #fff4dc;
		box-shadow:
			0 0 0.75rem rgba(255, 220, 150, 0.6),
			0 0.2rem 0.4rem rgba(20, 10, 40, 0.42);
	}

	.tray-B .me-label {
		margin-top: 0.18rem;
		font-size: 1.2rem;
		color: #4a2b22;
	}

	.tray-B.tray-pm .me-label {
		color: #fff4e2;
		text-shadow: 0 0 0.6rem rgba(160, 130, 255, 0.65);
	}

	@media (hover: hover) {
		.tray-B:hover:not(:disabled) {
			transform: translateY(-0.22rem) scale(1.015);
			border-color: #ffd166;
			filter: brightness(1.05);
		}
	}

	.tray-B.over {
		transform: translateY(-0.32rem) scale(1.045);
		border-color: #ffd166;
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(100, 50, 25, 0.2),
			0 0 0 0.22rem #ffd166,
			0 0 1.8rem rgba(255, 196, 100, 0.95),
			0 0.52rem 0 #a85a3c,
			0 0.78rem 1rem rgba(8, 4, 25, 0.5);
		filter: brightness(1.06);
	}

	.tray-B.over .me-tray-stitch {
		border-color: #fff7e2;
		animation: b-stitch-blink 0.55s ease-in-out infinite alternate;
	}

	.tray-B.over .me-tray-art {
		transform: scale(1.09) rotate(3deg);
	}

	@keyframes b-stitch-blink {
		from {
			opacity: 0.4;
		}
		to {
			opacity: 1;
		}
	}

	.tray-B.good {
		z-index: 6;
		border-color: #fff1cf;
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(100, 50, 25, 0.18),
			0 0 0 0.28rem #f5a623,
			0 0 0 0.48rem rgba(245, 166, 35, 0.32),
			0 0 2rem rgba(255, 196, 100, 0.92),
			0 0.5rem 0.9rem rgba(6, 3, 20, 0.5);
		animation: b-tray-glow 820ms ease both;
	}

	.tray-B.wrong {
		z-index: 6;
		border-color: #ffd9d4;
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(60, 20, 20, 0.2),
			0 0 0 0.26rem #e4574f,
			0 0 0 0.44rem rgba(228, 87, 79, 0.3),
			0 0.5rem 0.9rem rgba(6, 3, 20, 0.5);
		animation: b-tray-shake 460ms ease-in-out 1;
	}

	@keyframes b-tray-glow {
		0% {
			transform: scale(1);
			filter: brightness(1);
		}
		38% {
			transform: translateY(-0.42rem) scale(1.055);
			filter: brightness(1.12);
		}
		70% {
			transform: translateY(0.06rem) scale(1.015);
			filter: brightness(1.04);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.028);
			filter: brightness(1.06);
		}
	}

	@keyframes b-tray-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.28rem) rotate(-2.6deg);
		}
		42% {
			transform: translateX(0.26rem) rotate(2.6deg);
		}
		62% {
			transform: translateX(-0.19rem) rotate(-1.8deg);
		}
		82% {
			transform: translateX(0.12rem) rotate(1.2deg);
		}
	}

	/* ── C — Playroom posting boxes (pp-) ─────────────────────────────────── */
	.stage-C {
		background: linear-gradient(180deg, #e9f7f3 0%, #e0f3ed 40%, #d2ede5 40.1%, #b7e0d6 100%);
		border-color: #a9d8cf;
		padding: 0.55rem 0.7rem 0.95rem;
	}

	.c-wall {
		position: absolute;
		inset: 0 0 38% 0;
		background:
			radial-gradient(circle, rgba(255, 255, 255, 0.9) 0 0.16rem, transparent 0.18rem) 0 0 / 1.6rem
				1.6rem,
			linear-gradient(180deg, #e6f6f1 0%, #d8f0ea 100%);
	}

	.c-wainscot {
		position: absolute;
		left: 0;
		right: 0;
		top: 38%;
		height: 14%;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.35) 0 2px, transparent 2px 1.1rem),
			linear-gradient(180deg, #9fd8cd, #7fc4b8);
		border-top: 0.3rem solid #fff7e8;
		box-shadow: 0 0.18rem 0.4rem rgba(30, 80, 75, 0.18);
	}

	.c-floor {
		position: absolute;
		left: 0;
		right: 0;
		top: 52%;
		bottom: 0;
		background:
			repeating-linear-gradient(90deg, rgba(150, 95, 45, 0.16) 0 2px, transparent 2px 3.2rem),
			linear-gradient(180deg, #f4d7ad 0%, #e6bd87 30%, #d6a468 100%);
	}

	.c-rug {
		position: absolute;
		left: 7%;
		right: 7%;
		top: 57.5%;
		bottom: 0.85rem;
		border-radius: 50% / 22%;
		border: 3px solid #fff7e8;
		background: repeating-radial-gradient(
			ellipse at 50% 50%,
			#8fd0c4 0 0.5rem,
			#fff4de 0.5rem 1.02rem,
			#ffb59e 1.02rem 1.52rem,
			#fff4de 1.52rem 2.04rem
		);
		box-shadow: 0 0.35rem 0.8rem rgba(80, 50, 20, 0.22);
	}

	.c-sunpatch {
		position: absolute;
		left: 3%;
		top: 53%;
		width: 9rem;
		height: 5rem;
		background: linear-gradient(120deg, rgba(255, 250, 210, 0.6), rgba(255, 250, 210, 0));
		clip-path: polygon(0 22%, 62% 0, 100% 72%, 30% 100%);
		filter: blur(1px);
		animation: c-sunpatch-shimmer 5.4s ease-in-out infinite;
	}

	@keyframes c-sunpatch-shimmer {
		0%,
		100% {
			opacity: 0.55;
		}
		50% {
			opacity: 0.95;
		}
	}

	.c-window {
		position: absolute;
		top: 1.05rem;
		left: 1.05rem;
		width: 5.3rem;
		height: 5.3rem;
		border-radius: 50%;
		border: 0.42rem solid #3d8f88;
		background: #bfe6fb;
		overflow: hidden;
		box-shadow:
			0 0.3rem 0 #2f746e,
			0 0 0 0.16rem #fff7e8,
			0 0.52rem 0.85rem rgba(30, 80, 75, 0.24);
	}

	.c-window-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #8fd0fb 0%, #cdeeff 58%, #ecf9ff 100%);
	}

	.c-window-sun {
		position: absolute;
		top: 0.62rem;
		left: 0.78rem;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.8rem rgba(255, 210, 74, 0.7);
		animation: c-sun-rock 4.4s ease-in-out infinite;
	}

	@keyframes c-sun-rock {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		50% {
			transform: translateY(-0.18rem) rotate(14deg);
		}
	}

	.c-window-cloud {
		position: absolute;
		right: 0.5rem;
		bottom: 1.5rem;
		width: 1.9rem;
		height: 0.55rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.5rem 0.16rem 0 -0.06rem #ffffff,
			-0.42rem 0.16rem 0 -0.08rem #ffffff;
		animation: c-cloud-drift 10s ease-in-out infinite alternate;
	}

	@keyframes c-cloud-drift {
		from {
			transform: translateX(-0.4rem);
		}
		to {
			transform: translateX(0.45rem);
		}
	}

	.c-window-frame {
		position: absolute;
		inset: 0;
		background:
			linear-gradient(
				90deg,
				transparent calc(50% - 0.1rem),
				#3d8f88 calc(50% - 0.1rem) calc(50% + 0.1rem),
				transparent calc(50% + 0.1rem)
			),
			linear-gradient(
				0deg,
				transparent calc(50% - 0.1rem),
				#3d8f88 calc(50% - 0.1rem) calc(50% + 0.1rem),
				transparent calc(50% + 0.1rem)
			);
	}

	.c-garland {
		position: absolute;
		top: 0.28rem;
		left: 7.6rem;
		right: 8.1rem;
		height: 2.1rem;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		z-index: 1;
	}

	.c-garland::before {
		content: '';
		position: absolute;
		left: -0.5rem;
		right: -0.5rem;
		top: 0.02rem;
		height: 0.9rem;
		border-bottom: 2px dashed rgba(47, 116, 110, 0.5);
		border-radius: 0 0 50% 50% / 100% 100%;
	}

	.c-flag {
		display: block;
		width: 0.76rem;
		height: 0.9rem;
		background: #e4574f;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		transform-origin: 50% 0;
		animation: c-flag-sway 3.3s ease-in-out infinite;
	}

	.c-flag:nth-child(2) {
		margin-top: 0.4rem;
		background: #3d8f88;
		animation-delay: -0.4s;
	}

	.c-flag:nth-child(3) {
		margin-top: 0.7rem;
		background: #f5c84c;
		border-radius: 50%;
		width: 0.68rem;
		height: 0.68rem;
		clip-path: none;
		animation-delay: -0.8s;
	}

	.c-flag:nth-child(4) {
		margin-top: 0.86rem;
		background: #9b7ed9;
		clip-path: none;
		border-radius: 0.16rem;
		width: 0.66rem;
		height: 0.66rem;
		animation-delay: -1.2s;
	}

	.c-flag:nth-child(5) {
		margin-top: 0.86rem;
		background: #5aa9e6;
		animation-delay: -1.6s;
	}

	.c-flag:nth-child(6) {
		margin-top: 0.7rem;
		background: #e4574f;
		clip-path: none;
		border-radius: 0.16rem;
		width: 0.66rem;
		height: 0.66rem;
		animation-delay: -2s;
	}

	.c-flag:nth-child(7) {
		margin-top: 0.42rem;
		background: #f5c84c;
		border-radius: 50%;
		width: 0.66rem;
		height: 0.66rem;
		clip-path: none;
		animation-delay: -2.4s;
	}

	.c-flag:nth-child(8) {
		margin-top: 0.16rem;
		background: #3d8f88;
		animation-delay: -2.8s;
	}

	@keyframes c-flag-sway {
		0%,
		100% {
			transform: rotate(-5deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	.c-board {
		position: absolute;
		top: 1.2rem;
		right: 1.05rem;
		width: 6.5rem;
		height: 4.3rem;
		border-radius: 0.55rem;
		border: 0.34rem solid #c98a4b;
		background:
			radial-gradient(circle at 20% 30%, rgba(255, 255, 255, 0.28) 0 0.1rem, transparent 0.12rem) 0
				0 / 0.55rem 0.55rem,
			radial-gradient(circle at 70% 65%, rgba(120, 75, 30, 0.28) 0 0.1rem, transparent 0.12rem) 0
				0 / 0.7rem 0.7rem,
			linear-gradient(180deg, #e8c08c, #d3a066);
		box-shadow:
			0 0.3rem 0 #a86d34,
			0 0.5rem 0.8rem rgba(80, 50, 20, 0.24),
			inset 0 0.1rem 0.25rem rgba(100, 60, 20, 0.25);
	}

	.c-note {
		position: absolute;
		display: block;
		width: 1.7rem;
		height: 1.85rem;
		border-radius: 0.1rem;
		background: #ffe987;
		box-shadow: 0 0.14rem 0.24rem rgba(80, 50, 20, 0.28);
	}

	.c-note::before {
		content: '';
		position: absolute;
		left: 0.24rem;
		right: 0.24rem;
		top: 0.6rem;
		height: 0.66rem;
		background: repeating-linear-gradient(
			180deg,
			rgba(110, 80, 30, 0.38) 0 1.5px,
			transparent 1.5px 0.27rem
		);
	}

	.c-note-1 {
		left: 0.5rem;
		top: 0.55rem;
		transform: rotate(-7deg);
	}

	.c-note-2 {
		left: 2.35rem;
		top: 0.8rem;
		background: #ffc9d4;
		transform: rotate(4deg);
	}

	.c-note-2::before {
		background: repeating-linear-gradient(
			90deg,
			rgba(80, 60, 90, 0.3) 0 1.5px,
			transparent 1.5px 0.32rem
		);
		height: 0.72rem;
		top: 0.72rem;
	}

	.c-note-3 {
		right: 0.55rem;
		top: 0.5rem;
		width: 1.5rem;
		height: 1.65rem;
		background: #c9ecdf;
		transform: rotate(8deg);
	}

	.c-note-3::before {
		top: 0.96rem;
		left: 0.2rem;
		right: 0.2rem;
		height: 0.26rem;
		background: repeating-linear-gradient(
			90deg,
			rgba(30, 90, 80, 0.4) 0 0.42rem,
			transparent 0.42rem 0.5rem
		);
	}

	.c-pin {
		position: absolute;
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: #e4574f;
		box-shadow: 0 0.08rem 0.12rem rgba(60, 30, 10, 0.35);
	}

	.c-pin-1 {
		left: 1.25rem;
		top: 0.55rem;
	}

	.c-pin-2 {
		left: 3.12rem;
		top: 0.82rem;
		background: #3d8f88;
	}

	.c-pin-3 {
		right: 1.22rem;
		top: 0.52rem;
		background: #f5c84c;
	}

	.c-shelf {
		position: absolute;
		top: 4.55rem;
		left: 0.95rem;
		width: 6.3rem;
		height: 3.1rem;
		display: flex;
		align-items: flex-end;
		gap: 0.24rem;
		padding: 0 0.4rem 0.34rem;
		border-bottom: 0.34rem solid #3d8f88;
		box-shadow:
			0 0.22rem 0 #2f746e,
			0 0.45rem 0.65rem rgba(30, 80, 75, 0.22);
		z-index: 1;
	}

	.c-block {
		display: block;
		border-radius: 0.22rem;
		border: 2px solid rgba(47, 79, 90, 0.45);
		box-shadow:
			inset 0.16rem 0.16rem 0 rgba(255, 255, 255, 0.4),
			0 0.12rem 0.2rem rgba(40, 60, 70, 0.25);
		transform-origin: 50% 100%;
	}

	.c-block-1 {
		width: 1.1rem;
		height: 1.25rem;
		background: #f28f7e;
		transform: rotate(-4deg);
	}

	.c-block-2 {
		width: 1.2rem;
		height: 1.55rem;
		background: #ffd166;
	}

	.c-block-3 {
		width: 1rem;
		height: 1.05rem;
		background: #7cc4b8;
		transform: rotate(5deg);
	}

	.c-ball {
		display: block;
		width: 1.2rem;
		height: 1.2rem;
		border-radius: 50%;
		border: 2px solid rgba(47, 79, 90, 0.45);
		background: repeating-linear-gradient(
			90deg,
			#ffd166 0 0.26rem,
			#e4574f 0.26rem 0.52rem,
			#7cc4b8 0.52rem 0.78rem
		);
		box-shadow:
			inset -0.2rem -0.2rem 0 rgba(47, 79, 90, 0.18),
			0 0.14rem 0.22rem rgba(40, 60, 70, 0.25);
	}

	.c-cactus {
		display: block;
		position: relative;
		width: 1.3rem;
		height: 1.9rem;
	}

	.c-cactus::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.1rem;
		height: 0.78rem;
		transform: translateX(-50%);
		border-radius: 0.16rem 0.16rem 0.45rem 0.45rem;
		border: 2px solid rgba(47, 79, 90, 0.45);
		background: linear-gradient(180deg, #ffa184, #e4574f);
	}

	.c-cactus::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0.68rem;
		width: 0.6rem;
		height: 1.15rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #5da85f;
		box-shadow:
			0.46rem 0.24rem 0 -0.1rem #6bb86c,
			-0.42rem 0.36rem 0 -0.12rem #4f9a52;
	}

	.c-scraps {
		position: absolute;
		inset: 0;
		z-index: 2;
	}

	.c-scrap {
		position: absolute;
		display: block;
		width: 0.62rem;
		height: 0.62rem;
		animation: c-scrap-float 4.6s ease-in-out infinite;
	}

	.c-scrap-1 {
		left: 14%;
		top: 33%;
		border-radius: 50%;
		background: #ffd166;
		box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.6);
	}

	.c-scrap-2 {
		right: 27%;
		top: 31%;
		background: #f28f7e;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		animation-delay: -1.1s;
	}

	.c-scrap-3 {
		left: 4.5%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		background: #7cc4b8;
		border-radius: 0.12rem;
		transform: rotate(18deg);
		animation-delay: -2.2s;
	}

	.c-scrap-4 {
		right: 3.5%;
		top: 42%;
		border-radius: 50%;
		background: #9b7ed9;
		animation-delay: -3.1s;
	}

	@keyframes c-scrap-float {
		0%,
		100% {
			transform: translateY(0) rotate(-8deg);
		}
		50% {
			transform: translateY(-0.5rem) rotate(10deg);
		}
	}

	.bunny-C {
		right: 12%;
		bottom: 42%;
		width: 4rem;
		height: 4rem;
		filter: drop-shadow(0 0.25rem 0.25rem rgba(60, 50, 30, 0.28));
	}

	.zone-C {
		margin: 3.55rem auto 0.95rem;
	}

	.c-stand {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.c-stand-foot {
		position: absolute;
		left: 50%;
		top: calc(100% + 0.3rem);
		width: 8.1rem;
		height: 0.52rem;
		transform: translateX(-50%);
		border-radius: 0.28rem;
		border: 2.5px solid #2f4f5a;
		background: linear-gradient(180deg, #e2b172, #b97c42);
		box-shadow: 0 0.24rem 0 rgba(47, 79, 90, 0.28);
	}

	.card-C {
		--rest-transform: rotate(1.5deg);
		width: fit-content;
		padding: 0.46rem 0.46rem 0.46rem;
		border-radius: 0.95rem;
		border: 2.5px solid #2f4f5a;
		background: #fffdf7;
		box-shadow:
			0.34rem 0.42rem 0 rgba(47, 79, 90, 0.3),
			0 0.7rem 1.1rem rgba(40, 70, 80, 0.2);
		transform: rotate(1.5deg);
	}

	.card-C:hover:not(.dragging):not(.good):not(.wrong) {
		transform: translateY(-0.24rem) rotate(-0.6deg);
		box-shadow:
			0.42rem 0.52rem 0 rgba(47, 79, 90, 0.32),
			0 0.9rem 1.25rem rgba(40, 70, 80, 0.22);
	}

	.card-C.dragging {
		transform: translate(var(--drag-x), var(--drag-y)) rotate(-4deg) scale(1.07);
		box-shadow:
			0.55rem 0.7rem 0 rgba(47, 79, 90, 0.35),
			0 1rem 1.5rem rgba(40, 70, 80, 0.28),
			0 0 0 0.22rem rgba(245, 166, 35, 0.6);
	}

	.card-C.good {
		animation: c-card-post 820ms cubic-bezier(0.3, 1.2, 0.5, 1) both;
	}

	.card-C.wrong {
		animation: c-card-wobble 460ms ease-in-out 1;
	}

	@keyframes c-card-post {
		0% {
			transform: translate(0, 0) rotate(1.5deg) scale(1) rotate(0deg);
			opacity: 1;
		}
		40% {
			transform: translate(calc(var(--tuck-x) * 0.58), calc(var(--tuck-y) * 0.5)) rotate(-7deg)
				scale(0.92);
			opacity: 1;
		}
		76% {
			transform: translate(calc(var(--tuck-x) * 1.02), calc(var(--tuck-y) * 1.02)) rotate(6deg)
				scale(0.7);
			opacity: 0.94;
		}
		100% {
			transform: translate(var(--tuck-x), var(--tuck-y)) rotate(0deg) scale(0.62);
			opacity: 0.84;
		}
	}

	@keyframes c-card-wobble {
		0%,
		100% {
			transform: rotate(1.5deg);
		}
		22% {
			transform: translateX(-0.32rem) rotate(-3deg);
		}
		45% {
			transform: translateX(0.3rem) rotate(5deg);
		}
		68% {
			transform: translateX(-0.18rem) rotate(-1deg);
		}
		85% {
			transform: translateX(0.12rem) rotate(3deg);
		}
	}

	.card-C .me-card-art {
		width: 5.1rem;
		height: 5.1rem;
		margin-top: 0.24rem;
		border-radius: 0.62rem;
		border: 2px solid #e9dcc6;
		background: #e6f6f1;
	}

	.card-C .me-card-grip {
		border-color: #2f4f5a;
		background: #2f4f5a;
		box-shadow: 0 0.14rem 0 rgba(47, 79, 90, 0.35);
	}

	.card-C .me-card-grip i {
		background: rgba(255, 247, 236, 0.5);
	}

	.card-C .me-card-grip i:nth-child(2) {
		background: #ffd166;
	}

	.c-clip {
		position: absolute;
		top: -0.72rem;
		left: 50%;
		width: 2.5rem;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 0.34rem 0.34rem 0.5rem 0.5rem;
		border: 2.5px solid #2f4f5a;
		background: linear-gradient(180deg, #ffd76a, #f5a623);
		box-shadow: 0 0.16rem 0 rgba(47, 79, 90, 0.35);
		z-index: 4;
	}

	.c-clip::after {
		content: '';
		position: absolute;
		left: 28%;
		right: 28%;
		top: 0.22rem;
		height: 0.18rem;
		border-radius: 999px;
		background: #2f4f5a;
		opacity: 0.55;
	}

	.trays-C {
		gap: 0.9rem;
		max-width: 26.5rem;
	}

	.tray-C {
		gap: 0.16rem;
		min-height: 7rem;
		padding: 0.86rem 0.55rem 0.56rem;
		border-radius: 1.15rem;
		border: 2.5px solid #2f4f5a;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.12) 0 2px, transparent 2px 1.1rem),
			linear-gradient(180deg, #ffe28a 0%, #ffcf5c 55%, #f5b53a 100%);
		box-shadow:
			0 0.42rem 0 #2f4f5a,
			0 0.75rem 1rem rgba(30, 60, 70, 0.25),
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.5);
	}

	.tray-C.tray-pm {
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.07) 0 2px, transparent 2px 1.1rem),
			linear-gradient(180deg, #3d7a96 0%, #2c5f7a 55%, #21495f 100%);
		box-shadow:
			0 0.42rem 0 #2f4f5a,
			0 0.75rem 1rem rgba(20, 40, 55, 0.32),
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.25);
	}

	.c-slot {
		position: absolute;
		top: 0.36rem;
		left: 19%;
		right: 19%;
		height: 0.32rem;
		border-radius: 999px;
		background: #2f4f5a;
		box-shadow:
			inset 0 0.08rem 0.12rem rgba(0, 0, 0, 0.45),
			0 0.08rem 0 rgba(255, 255, 255, 0.35);
		transition:
			background 180ms ease,
			box-shadow 180ms ease;
	}

	.me-tray-flag {
		position: absolute;
		top: -1rem;
		left: 0.95rem;
		width: 0.16rem;
		height: 1.55rem;
		border-radius: 999px;
		background: #2f4f5a;
		transform-origin: 50% 100%;
		transform: scaleY(0);
		pointer-events: none;
	}

	.me-tray-flag::before {
		content: '';
		position: absolute;
		left: 0.12rem;
		top: 0;
		width: 1.05rem;
		height: 0.66rem;
		background: #e4574f;
		clip-path: polygon(0 0, 100% 50%, 0 100%);
	}

	.tray-C .me-tray-ico {
		top: 0.86rem;
		left: 0.78rem;
	}

	.tray-C .me-tray-art {
		width: 3.05rem;
		height: 3.05rem;
		margin-top: 0.12rem;
		border-radius: 0.78rem;
		border: 3px solid #fffdf7;
		box-shadow: 0 0.2rem 0.36rem rgba(30, 60, 70, 0.3);
	}

	.tray-C .me-label {
		margin-top: 0.16rem;
		font-size: 1.2rem;
		color: #2f3e46;
	}

	.tray-C.tray-pm .me-label {
		color: #fff7ec;
		text-shadow: 0 1px 0 rgba(15, 35, 45, 0.5);
	}

	@media (hover: hover) {
		.tray-C:hover:not(:disabled) {
			transform: translateY(-0.22rem) scale(1.015) rotate(-0.5deg);
		}
	}

	.tray-C.over {
		transform: translateY(-0.32rem) scale(1.045) rotate(-0.8deg);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 1.5rem rgba(255, 196, 100, 0.88),
			0 0.55rem 0 #2f4f5a,
			0 0.82rem 1rem rgba(30, 60, 70, 0.3);
	}

	.tray-C.over .c-slot {
		background: #f5a623;
		box-shadow:
			0 0 0.7rem #ffd166,
			inset 0 0.08rem 0.12rem rgba(120, 70, 10, 0.4);
		animation: c-slot-glow 0.55s ease-in-out infinite alternate;
	}

	.tray-C.over .me-tray-art {
		transform: scale(1.09) rotate(-3deg);
	}

	@keyframes c-slot-glow {
		from {
			filter: brightness(0.9);
		}
		to {
			filter: brightness(1.25);
		}
	}

	.tray-C.good {
		z-index: 6;
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.48rem rgba(245, 166, 35, 0.32),
			0 0 1.7rem rgba(255, 196, 100, 0.8),
			0 0.55rem 0 #2f4f5a,
			0 0.82rem 0.95rem rgba(30, 60, 70, 0.3);
		animation: c-tray-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.tray-C.wrong {
		z-index: 6;
		box-shadow:
			0 0 0 0.26rem #e4574f,
			0 0 0 0.44rem rgba(228, 87, 79, 0.28),
			0 0.55rem 0 #2f4f5a,
			0 0.82rem 0.95rem rgba(30, 60, 70, 0.3);
		animation: c-tray-wobble 440ms ease-in-out 1;
	}

	.tray-C.good .me-tray-flag {
		animation: c-flag-pop 620ms cubic-bezier(0.3, 1.7, 0.5, 1) both;
	}

	.tray-C.good .c-slot {
		background: #f5a623;
		box-shadow:
			0 0 0.8rem #ffd166,
			inset 0 0.08rem 0.12rem rgba(120, 70, 10, 0.4);
	}

	@keyframes c-flag-pop {
		0% {
			transform: scaleY(0);
		}
		70% {
			transform: scaleY(1.12);
		}
		100% {
			transform: scaleY(1);
		}
	}

	@keyframes c-tray-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.46rem) scale(1.055) rotate(1.2deg);
		}
		66% {
			transform: translateY(0.14rem) scale(1.01) rotate(-0.8deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.025);
		}
	}

	@keyframes c-tray-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-2.2deg);
		}
		42% {
			transform: translateX(0.28rem) rotate(2.2deg);
		}
		62% {
			transform: translateX(-0.2rem) rotate(-1.5deg);
		}
		82% {
			transform: translateX(0.14rem) rotate(1deg);
		}
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 5;
		text-align: center;
		padding: 1.05rem 0.8rem 1.25rem;
		border-radius: 1.3rem;
		border: 2px solid #efdcc0;
		background: #fffaf0;
		box-shadow: inset 0 0 0 0.3rem rgba(255, 255, 255, 0.65);
	}

	.me-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.85rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.15rem;
		background: rgb(255, 250, 240);
	}

	.me-win-cue {
		display: block;
		width: 4.4rem;
		height: 4.4rem;
	}

	.me-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.me-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.42rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.25rem;
		line-height: 1;
	}

	.me-win-stars span:nth-child(1) {
		transform: translateY(1px) rotate(-10deg);
	}

	.me-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(8deg);
	}

	.me-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-6deg);
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.proto-done p {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
	}

	.done-B {
		border-color: #f3c98c;
		background: linear-gradient(180deg, #fffaf0, #fff2dc);
	}

	/* ── State panel ───────────────────────────────────────────────────────── */
	.proto-state {
		position: sticky;
		top: 1rem;
		padding: 0.95rem 1rem;
		border-radius: 1.1rem;
		border: 1px solid #efdcc0;
		background: #fffdf7;
		box-shadow: 0 0.35rem 0.8rem rgba(150, 110, 60, 0.08);
	}

	.proto-state h3 {
		margin: 0 0 0.55rem;
		font-size: 1rem;
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}

	.proto-state h3::before {
		content: '';
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 0.2rem rgba(245, 166, 35, 0.22);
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
		font-size: 0.79rem;
		border-bottom: 1px dashed #f0e2cc;
		padding-bottom: 0.22rem;
	}

	.proto-state dt {
		color: var(--ink-soft);
		flex: none;
	}

	.proto-state dd {
		margin: 0;
		font-weight: 700;
		text-align: right;
		word-break: break-word;
	}

	.proto-reset {
		width: 100%;
		margin-top: 0.75rem;
	}

	/* ── Shared art tray ───────────────────────────────────────────────────── */
	.proto-tray {
		margin-top: 1rem;
		padding: 1rem 1.1rem 1.05rem;
		border-radius: 1.25rem;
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

	.cue-art :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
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

	@media (max-width: 40rem) {
		.proto-tabs {
			gap: 0.45rem;
		}

		.proto-tab {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.3rem;
			padding: 0.55rem 0.55rem;
		}

		.proto-tab-copy strong {
			font-size: 0.8rem;
		}

		.proto-tab-copy small {
			font-size: 0.66rem;
		}

		.proto-tab-swatch {
			display: none;
		}
	}

	@media (max-width: 34rem) {
		.proto-banner {
			padding: 0.95rem 1rem;
		}

		.proto-banner h1 {
			font-size: 1.45rem;
		}

		.proto-play-card {
			padding: 0.9rem 0.75rem 0.8rem;
		}

		.proto-title {
			font-size: 1.45rem;
		}

		.me-prompt {
			font-size: 1.38rem;
		}

		.me-helper {
			font-size: 0.82rem;
		}

		.me-stage {
			border-radius: 1.2rem;
		}

		/* A mobile */
		.stage-A {
			padding: 0.4rem 0.45rem 0.72rem;
		}

		.a-window {
			top: 0.75rem;
			left: 0.65rem;
			width: 4.7rem;
			height: 3.7rem;
			border-width: 0.28rem;
			border-radius: 0.62rem;
		}

		.a-sun {
			top: 0.3rem;
			left: 0.4rem;
			width: 1.15rem;
			height: 1.15rem;
		}

		.a-cloud-1 {
			top: 0.7rem;
			right: 0.5rem;
			width: 1.4rem;
			height: 0.42rem;
		}

		.a-cloud-2 {
			top: 1.7rem;
			left: 2.2rem;
			width: 1.2rem;
			height: 0.36rem;
		}

		.a-hill {
			height: 0.85rem;
		}

		.a-pot {
			top: 3.05rem;
			left: 3.95rem;
			width: 1.35rem;
			height: 1.45rem;
		}

		.a-pot::before {
			width: 1.1rem;
			height: 0.76rem;
		}

		.a-pot i {
			bottom: 0.68rem;
			height: 0.86rem;
			width: 0.4rem;
		}

		.a-pot i:nth-child(3) {
			height: 1.08rem;
		}

		.a-sill {
			top: 4.42rem;
			left: 0.35rem;
			width: 5.3rem;
			height: 0.34rem;
		}

		.a-shelf {
			top: 1.1rem;
			right: 0.7rem;
			width: 4.4rem;
			height: 2.1rem;
			gap: 0.12rem;
			padding: 0 0.3rem 0.24rem;
		}

		.a-book {
			width: 0.62rem;
		}

		.a-book-1 {
			height: 1.35rem;
		}

		.a-book-2 {
			height: 1.65rem;
		}

		.a-book-3 {
			height: 1.1rem;
		}

		.a-book-4 {
			height: 1.45rem;
		}

		.a-jar {
			width: 0.82rem;
			height: 1.02rem;
			margin-left: 0.14rem;
		}

		.a-bunting {
			display: none;
		}

		.a-lamp {
			display: none;
		}

		.bunny-A {
			left: 6%;
			bottom: 45%;
			width: 3.1rem;
			height: 3.1rem;
		}

		.a-mug,
		.a-jam,
		.a-spoon,
		.a-cookie {
			display: none;
		}

		.zone-A {
			margin: 2.55rem auto 0.8rem;
		}

		.a-easel-ledge {
			width: 6.4rem;
			height: 0.34rem;
		}

		.card-A {
			padding: 0.34rem 0.34rem 0.36rem;
			border-radius: 0.9rem;
		}

		.card-A .me-card-art {
			width: 4.15rem;
			height: 4.15rem;
			border-radius: 0.6rem;
		}

		.a-card-caption {
			padding: 0.2rem 0.18rem 0.02rem;
		}

		.trays-A {
			gap: 0.55rem;
			max-width: 100%;
		}

		.tray-A {
			min-height: 6rem;
			padding: 0.44rem 0.35rem 0.48rem;
			border-radius: 1.05rem;
		}

		.tray-A .me-tray-stitch {
			inset: 0.26rem;
			border-radius: 0.8rem;
		}

		.tray-A .me-tray-art {
			width: 2.5rem;
			height: 2.5rem;
		}

		.tray-A .me-tray-ico {
			top: 0.56rem;
			right: 0.56rem;
		}

		.tray-A .me-label {
			font-size: 1.04rem;
		}

		/* B mobile */
		.stage-B {
			padding: 0.4rem 0.45rem 0.72rem;
		}

		.b-moon {
			top: 0.8rem;
			right: 0.85rem;
			width: 2.1rem;
			height: 2.1rem;
			box-shadow: inset -0.52rem 0.16rem 0 0 #ffe9ad;
		}

		.b-lantern-1 {
			left: 0.7rem;
			width: 2rem;
			height: 3.2rem;
		}

		.b-lantern-body {
			top: 0.7rem;
			height: 2.3rem;
		}

		.b-lantern-2 {
			display: none;
		}

		.b-cloud-1 {
			top: 2.1rem;
			left: 26%;
			width: 4.6rem;
			height: 0.8rem;
		}

		.b-cloud-2 {
			display: none;
		}

		.bunny-B {
			left: 7%;
			bottom: 46%;
			width: 3.1rem;
			height: 3.1rem;
		}

		.zone-B {
			margin: 2.7rem auto 0.8rem;
		}

		.card-B {
			padding: 0.38rem;
			border-radius: 1rem;
		}

		.card-B .me-card-art {
			width: 4.05rem;
			height: 4.05rem;
			border-radius: 0.66rem;
		}

		.b-card-flame {
			width: 1.1rem;
			height: 1.1rem;
			top: -0.42rem;
			right: -0.36rem;
		}

		.trays-B {
			gap: 0.55rem;
			max-width: 100%;
		}

		.tray-B {
			min-height: 6.05rem;
			padding: 0.46rem 0.35rem 0.48rem;
			border-radius: 1.15rem;
		}

		.tray-B .me-tray-stitch {
			inset: 0.28rem;
			border-radius: 0.88rem;
		}

		.tray-B .me-tray-art {
			width: 2.5rem;
			height: 2.5rem;
		}

		.tray-B .me-tray-ico {
			top: 0.56rem;
			right: 0.56rem;
		}

		.tray-B .me-label {
			font-size: 1.04rem;
		}

		/* C mobile */
		.stage-C {
			padding: 0.4rem 0.45rem 0.72rem;
		}

		.c-window {
			top: 0.72rem;
			left: 0.62rem;
			width: 3.75rem;
			height: 3.75rem;
			border-width: 0.3rem;
		}

		.c-window-sun {
			top: 0.4rem;
			left: 0.48rem;
			width: 1.05rem;
			height: 1.05rem;
		}

		.c-window-cloud {
			display: none;
		}

		.c-garland {
			display: none;
		}

		.c-board {
			top: 0.8rem;
			right: 0.6rem;
			width: 4.7rem;
			height: 3.25rem;
			border-width: 0.26rem;
		}

		.c-note {
			width: 1.22rem;
			height: 1.35rem;
		}

		.c-note::before {
			top: 0.42rem;
			height: 0.48rem;
		}

		.c-note-1 {
			left: 0.36rem;
			top: 0.4rem;
		}

		.c-note-2 {
			left: 1.7rem;
			top: 0.56rem;
		}

		.c-note-3 {
			display: none;
		}

		.c-pin-1 {
			left: 0.88rem;
			top: 0.42rem;
		}

		.c-pin-2 {
			left: 2.22rem;
			top: 0.6rem;
		}

		.c-pin-3 {
			display: none;
		}

		.c-shelf {
			display: none;
		}

		.c-scraps {
			display: none;
		}

		.bunny-C {
			right: 5%;
			bottom: 44%;
			width: 3.1rem;
			height: 3.1rem;
		}

		.zone-C {
			margin: 2.7rem auto 0.8rem;
		}

		.c-stand-foot {
			width: 6.7rem;
			height: 0.42rem;
			top: calc(100% + 0.34rem);
		}

		.card-C {
			padding: 0.36rem 0.36rem 0.38rem;
			border-radius: 0.8rem;
		}

		.card-C .me-card-art {
			width: 4rem;
			height: 4rem;
			margin-top: 0.2rem;
			border-radius: 0.52rem;
		}

		.c-clip {
			width: 2rem;
			height: 0.92rem;
			top: -0.62rem;
		}

		.trays-C {
			gap: 0.55rem;
			max-width: 100%;
		}

		.tray-C {
			min-height: 6.1rem;
			padding: 0.76rem 0.35rem 0.48rem;
			border-radius: 0.95rem;
		}

		.tray-C .me-tray-art {
			width: 2.5rem;
			height: 2.5rem;
		}

		.tray-C .me-tray-ico {
			top: 0.66rem;
			left: 0.56rem;
		}

		.tray-C .me-label {
			font-size: 1.04rem;
		}

		.me-win-cue {
			width: 3.6rem;
			height: 3.6rem;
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
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.idle-bob-btn),
		.proto-shell :global(.batch-scene-art .core),
		.me-pips .me-pip,
		.b-card-halo,
		.me-scene *,
		.me-scene *::before,
		.me-scene *::after,
		.me-drag-card,
		.me-drag-card *,
		.me-drag-card::before,
		.me-drag-card::after,
		.me-tray,
		.me-tray *,
		.me-bunny,
		.me-burst,
		.me-burst *,
		.me-win-art,
		.me-win-cue :global(svg),
		.me-win-stars span {
			animation: none !important;
		}

		.me-burst {
			display: none !important;
		}

		.me-drag-card,
		.me-drag-card.good,
		.me-drag-card.wrong,
		.me-tray.good,
		.me-tray.wrong,
		.me-bunny.hop,
		.me-bunny.dip,
		.me-win-stars span {
			transform: var(--rest-transform, none) !important;
		}

		.me-drag-card.good,
		.me-drag-card.wrong {
			opacity: 1 !important;
		}

		.me-drag-card.dragging {
			transform: translate(var(--drag-x), var(--drag-y)) !important;
		}

		.me-drag-card:hover {
			transform: var(--rest-transform, none) !important;
		}

		.me-tray.good .me-tray-flag {
			transform: scaleY(1);
		}

		.me-tray.over .me-tray-art,
		.me-tray:hover .me-tray-art {
			transform: none !important;
		}
	}
</style>
