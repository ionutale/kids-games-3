<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — What comes next? (pattern) redesign, round 2
	 * (Pattern train interaction + sticker/UI iterations).
	 * Three concrete directions switchable by tabs; pure rules live in
	 * `#lib/pattern-prototype.js`. Never merged.
	 */
	import { onDestroy, tick } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ColorId } from '#lib/color-shapes.js';
	import {
		DEMO_ROWS,
		PATTERN_STICKER_SHAPE,
		PROTOTYPE_ITERATIONS,
		isPrototypeIterationKey,
		type DemoRow,
		type PrototypeIterationKey
	} from '#lib/pattern-prototype.js';
	import ShapeArt from '#lib/components/ShapeArt.svelte';

	const TOTAL_ROWS = DEMO_ROWS.length;
	const MINI_SPARKS = [
		{ x: '-1.9rem', y: '-1.5rem', r: '-30deg' },
		{ x: '1.7rem', y: '-1.7rem', r: '25deg' },
		{ x: '-1.8rem', y: '1.2rem', r: '15deg' },
		{ x: '1.9rem', y: '1rem', r: '-20deg' },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg' }
	] as const;
	const WRONG_MS = 900;
	const CS_ROLL_MS = 600;
	const TB_COUPLE_MS = 560;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(isPrototypeIterationKey(variant) ? variant : 'A');
	let alive = true;

	// ── A — Countryside express ──────────────────────────────────────────────
	let csRow = $state(0);
	let csSolved = $state(false);
	let csLanded = $state(false);
	let csSelected = $state<ColorId | null>(null);
	let csFeedback = $state<'correct' | 'wrong' | null>(null);
	let csWrong = $state<ColorId | null>(null);
	let csMisses = $state(0);
	let csFinished = $state(false);
	let csBusy = $state(false);
	let csDeal = $state(0);
	let csScene = $state<HTMLDivElement | undefined>(undefined);
	let csFlight = $state<{
		color: ColorId;
		x: number;
		y: number;
		w: number;
		h: number;
		dx: number;
		dy: number;
	} | null>(null);
	let csFlyTimer: ReturnType<typeof setTimeout> | null = null;
	let csWrongTimer: ReturnType<typeof setTimeout> | null = null;

	// ── B — Tabletop drag express ────────────────────────────────────────────
	let tbRow = $state(0);
	let tbSolved = $state(false);
	let tbLanded = $state(false);
	let tbSelected = $state<ColorId | null>(null);
	let tbFeedback = $state<'correct' | 'wrong' | null>(null);
	let tbWrong = $state<ColorId | null>(null);
	let tbMisses = $state(0);
	let tbFinished = $state(false);
	let tbBusy = $state(false);
	let tbDeal = $state(0);
	let tbScene = $state<HTMLDivElement | undefined>(undefined);
	let tbDrag = $state<{
		color: ColorId;
		pointerId: number;
		sx: number;
		sy: number;
		x: number;
		y: number;
		w: number;
		h: number;
		moved: boolean;
	} | null>(null);
	let tbNear = $state(false);
	let tbFlight = $state<{
		color: ColorId;
		x: number;
		y: number;
		w: number;
		h: number;
		dx: number;
		dy: number;
	} | null>(null);
	let tbFlyTimer: ReturnType<typeof setTimeout> | null = null;
	let tbWrongTimer: ReturnType<typeof setTimeout> | null = null;
	let suppressTbClick = false;
	let suppressTbClickTimer: ReturnType<typeof setTimeout> | null = null;

	// ── C — Station crane ────────────────────────────────────────────────────
	let scRow = $state(0);
	let scSolved = $state(false);
	let scLanded = $state(false);
	let scSelected = $state<ColorId | null>(null);
	let scFeedback = $state<'correct' | 'wrong' | null>(null);
	let scWrong = $state<ColorId | null>(null);
	let scMisses = $state(0);
	let scFinished = $state(false);
	let scBusy = $state(false);
	let scDeal = $state(0);
	let scScene = $state<HTMLDivElement | undefined>(undefined);
	let scRailY = $state(0);
	let scCrane = $state<{ x: number; depth: number; held: ColorId | null }>({
		x: 0,
		depth: 16,
		held: null
	});
	let scStage = $state<'idle' | 'reach' | 'lift' | 'travel' | 'drop' | 'landed'>('idle');
	let scPicked = $state<ColorId | null>(null);
	const scCraneTimers = new Set<ReturnType<typeof setTimeout>>();
	let scWrongTimer: ReturnType<typeof setTimeout> | null = null;

	const active = $derived(
		PROTOTYPE_ITERATIONS.find((item) => item.key === iteration) ?? PROTOTYPE_ITERATIONS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/pattern', { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	const csDef = $derived(DEMO_ROWS[csRow] ?? DEMO_ROWS[0]);
	const tbDef = $derived(DEMO_ROWS[tbRow] ?? DEMO_ROWS[0]);
	const scDef = $derived(DEMO_ROWS[scRow] ?? DEMO_ROWS[0]);
	const scCraneLabel = $derived(
		scStage === 'reach'
			? 'reaching…'
			: scStage === 'lift'
				? 'lifting…'
				: scStage === 'travel'
					? 'carrying…'
					: scStage === 'drop'
						? 'lowering…'
						: scStage === 'landed'
							? 'dropped!'
							: scLanded
								? 'loaded'
								: 'idle'
	);

	function colorLabel(color: ColorId): string {
		return words(`color_${color}`);
	}

	function sequenceLabel(def: DemoRow, solved: boolean): string {
		const items = def.shown.map((color) => colorLabel(color));
		items.push(solved ? colorLabel(def.answer) : '?');
		return items.join(', ');
	}

	// ── A — Countryside express ──────────────────────────────────────────────
	function clearCsTimers(): void {
		if (csFlyTimer) {
			clearTimeout(csFlyTimer);
			csFlyTimer = null;
		}
		if (csWrongTimer) {
			clearTimeout(csWrongTimer);
			csWrongTimer = null;
		}
	}
	function startCs(): void {
		clearCsTimers();
		csRow = 0;
		csSolved = false;
		csLanded = false;
		csSelected = null;
		csFeedback = null;
		csWrong = null;
		csMisses = 0;
		csFinished = false;
		csBusy = false;
		csFlight = null;
		csDeal += 1;
	}
	function nextCs(): void {
		if (!csSolved || !csLanded || csBusy) return;
		if (csRow + 1 >= TOTAL_ROWS) {
			clearCsTimers();
			csFinished = true;
			return;
		}
		clearCsTimers();
		csRow += 1;
		csSolved = false;
		csLanded = false;
		csSelected = null;
		csFeedback = null;
		csWrong = null;
		csMisses = 0;
		csBusy = false;
		csFlight = null;
		csDeal += 1;
	}
	function answerCs(color: ColorId): void {
		if (csFinished || csSolved || csBusy) return;
		if (color === csDef.answer) {
			const sceneEl = csScene;
			let flight: typeof csFlight = null;
			if (sceneEl) {
				const sRect = sceneEl.getBoundingClientRect();
				const slotEl = sceneEl.querySelector<HTMLElement>('.cs-slot');
				const optEl = sceneEl.querySelector<HTMLElement>(`.cs-option[data-color="${color}"]`);
				if (slotEl && optEl) {
					const o = optEl.getBoundingClientRect();
					const t = slotEl.getBoundingClientRect();
					flight = {
						color,
						x: o.left - sRect.left,
						y: o.top - sRect.top,
						w: o.width,
						h: o.height,
						dx: t.left + t.width / 2 - (o.left + o.width / 2),
						dy: t.top + t.height / 2 - (o.top + o.height / 2)
					};
				}
			}
			clearCsTimers();
			csSolved = true;
			csLanded = false;
			csSelected = color;
			csFeedback = null;
			csWrong = null;
			if (flight) {
				csFlight = flight;
				csFlyTimer = setTimeout(() => {
					csFlyTimer = null;
					if (!alive) return;
					csFlight = null;
					csLanded = true;
					csFeedback = 'correct';
				}, CS_ROLL_MS);
			} else {
				csLanded = true;
				csFeedback = 'correct';
			}
			return;
		}
		clearCsTimers();
		csFlight = null;
		csBusy = true;
		csFeedback = 'wrong';
		csWrong = color;
		csMisses += 1;
		csWrongTimer = setTimeout(() => {
			csWrongTimer = null;
			if (!alive) return;
			csFeedback = null;
			csWrong = null;
			csBusy = false;
		}, WRONG_MS);
	}

	// ── B — Tabletop drag express ────────────────────────────────────────────
	function clearTbTimers(): void {
		if (tbFlyTimer) {
			clearTimeout(tbFlyTimer);
			tbFlyTimer = null;
		}
		if (tbWrongTimer) {
			clearTimeout(tbWrongTimer);
			tbWrongTimer = null;
		}
	}
	function clearTbClickSuppress(): void {
		suppressTbClick = false;
		if (suppressTbClickTimer) {
			clearTimeout(suppressTbClickTimer);
			suppressTbClickTimer = null;
		}
	}
	function suppressNextTbClick(): void {
		suppressTbClick = true;
		if (suppressTbClickTimer) clearTimeout(suppressTbClickTimer);
		suppressTbClickTimer = setTimeout(() => {
			suppressTbClickTimer = null;
			suppressTbClick = false;
		}, 60);
	}
	function startTb(): void {
		clearTbTimers();
		clearTbClickSuppress();
		tbRow = 0;
		tbSolved = false;
		tbLanded = false;
		tbSelected = null;
		tbFeedback = null;
		tbWrong = null;
		tbMisses = 0;
		tbFinished = false;
		tbBusy = false;
		tbDrag = null;
		tbNear = false;
		tbFlight = null;
		tbDeal += 1;
	}
	function nextTb(): void {
		if (!tbSolved || !tbLanded || tbBusy) return;
		if (tbRow + 1 >= TOTAL_ROWS) {
			clearTbTimers();
			tbFinished = true;
			return;
		}
		clearTbTimers();
		clearTbClickSuppress();
		tbRow += 1;
		tbSolved = false;
		tbLanded = false;
		tbSelected = null;
		tbFeedback = null;
		tbWrong = null;
		tbMisses = 0;
		tbBusy = false;
		tbDrag = null;
		tbNear = false;
		tbFlight = null;
		tbDeal += 1;
	}
	function tbSlotCenter(): { x: number; y: number } | null {
		const sceneEl = tbScene;
		if (!sceneEl) return null;
		const slotEl = sceneEl.querySelector<HTMLElement>('.tb-slot');
		if (!slotEl) return null;
		const sceneRect = sceneEl.getBoundingClientRect();
		const rect = slotEl.getBoundingClientRect();
		return {
			x: rect.left + rect.width / 2 - sceneRect.left,
			y: rect.top + rect.height / 2 - sceneRect.top
		};
	}
	function registerTbWrong(color: ColorId): void {
		clearTbTimers();
		tbBusy = true;
		tbFeedback = 'wrong';
		tbWrong = color;
		tbMisses += 1;
		tbWrongTimer = setTimeout(() => {
			tbWrongTimer = null;
			if (!alive) return;
			tbFeedback = null;
			tbWrong = null;
			tbBusy = false;
		}, WRONG_MS);
	}
	function startTbCouple(
		color: ColorId,
		start: { x: number; y: number; w: number; h: number },
		target: { x: number; y: number }
	): void {
		clearTbTimers();
		tbSolved = true;
		tbLanded = false;
		tbSelected = color;
		tbWrong = null;
		tbFeedback = null;
		tbFlight = {
			color,
			x: start.x - start.w / 2,
			y: start.y - start.h / 2,
			w: start.w,
			h: start.h,
			dx: target.x - start.x,
			dy: target.y - start.y
		};
		tbFlyTimer = setTimeout(() => {
			tbFlyTimer = null;
			if (!alive) return;
			tbFlight = null;
			tbLanded = true;
			tbFeedback = 'correct';
		}, TB_COUPLE_MS);
	}
	function startTbDrag(e: PointerEvent, color: ColorId): void {
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		if (tbFinished || tbSolved || tbBusy) return;
		const target = e.currentTarget;
		const sceneEl = tbScene;
		if (!(target instanceof HTMLElement) || !sceneEl) return;
		const sceneRect = sceneEl.getBoundingClientRect();
		const rect = target.getBoundingClientRect();
		const x = e.clientX - sceneRect.left;
		const y = e.clientY - sceneRect.top;
		clearTbClickSuppress();
		tbDrag = {
			color,
			pointerId: e.pointerId,
			sx: x,
			sy: y,
			x,
			y,
			w: rect.width,
			h: rect.height,
			moved: false
		};
		tbNear = false;
		try {
			target.setPointerCapture(e.pointerId);
		} catch {
			// pointer capture is a progressive enhancement
		}
	}
	function moveTbDrag(e: PointerEvent): void {
		if (!tbDrag || tbDrag.pointerId !== e.pointerId) return;
		const sceneEl = tbScene;
		if (!sceneEl) return;
		const sceneRect = sceneEl.getBoundingClientRect();
		const x = e.clientX - sceneRect.left;
		const y = e.clientY - sceneRect.top;
		const moved = tbDrag.moved || Math.hypot(x - tbDrag.sx, y - tbDrag.sy) >= 6;
		let near = false;
		if (moved) {
			const slot = tbSlotCenter();
			if (slot) near = Math.hypot(x - slot.x, y - slot.y) <= 58;
		}
		tbNear = near;
		tbDrag = { ...tbDrag, x, y, moved };
	}
	function endTbDrag(e: PointerEvent): void {
		if (!tbDrag || tbDrag.pointerId !== e.pointerId) return;
		const drag = tbDrag;
		const sceneEl = tbScene;
		const sceneRect = sceneEl?.getBoundingClientRect();
		if (!drag.moved || !sceneEl || !sceneRect) {
			tbDrag = null;
			tbNear = false;
			return;
		}
		const x = e.clientX - sceneRect.left;
		const y = e.clientY - sceneRect.top;
		tbDrag = null;
		tbNear = false;
		suppressNextTbClick();
		const slot = tbSlotCenter();
		if (!slot) return;
		if (Math.hypot(x - slot.x, y - slot.y) > 58) return;
		if (drag.color === tbDef.answer) {
			startTbCouple(drag.color, { x, y, w: drag.w, h: drag.h }, { x: slot.x, y: slot.y });
		} else {
			registerTbWrong(drag.color);
		}
	}
	function cancelTbDrag(e: PointerEvent): void {
		if (tbDrag && tbDrag.pointerId === e.pointerId) {
			tbDrag = null;
			tbNear = false;
		}
	}
	function tapTb(color: ColorId): void {
		if (suppressTbClick) {
			clearTbClickSuppress();
			return;
		}
		if (tbFinished || tbSolved || tbBusy) return;
		if (color === tbDef.answer) {
			const sceneEl = tbScene;
			const slot = tbSlotCenter();
			const optEl = sceneEl?.querySelector<HTMLElement>(`.tb-option[data-color="${color}"]`);
			if (sceneEl && slot && optEl) {
				const sRect = sceneEl.getBoundingClientRect();
				const o = optEl.getBoundingClientRect();
				startTbCouple(
					color,
					{
						x: o.left + o.width / 2 - sRect.left,
						y: o.top + o.height / 2 - sRect.top,
						w: o.width,
						h: o.height
					},
					slot
				);
			} else {
				tbSolved = true;
				tbLanded = true;
				tbSelected = color;
				tbFeedback = 'correct';
			}
			return;
		}
		registerTbWrong(color);
	}

	// ── C — Station crane ────────────────────────────────────────────────────
	function clearScWrongTimer(): void {
		if (scWrongTimer) {
			clearTimeout(scWrongTimer);
			scWrongTimer = null;
		}
	}
	function clearScCraneTimers(): void {
		for (const timer of scCraneTimers) clearTimeout(timer);
		scCraneTimers.clear();
	}
	function measureScBase(): { sceneRect: DOMRect; railY: number } | null {
		const sceneEl = scScene;
		if (!sceneEl) return null;
		const sceneRect = sceneEl.getBoundingClientRect();
		const gantry = sceneEl.querySelector<HTMLElement>('.sc-gantry');
		if (!gantry) return null;
		const railRect = gantry.getBoundingClientRect();
		return { sceneRect, railY: Math.max(10, railRect.bottom - sceneRect.top - 2) };
	}
	function restCrane(): void {
		const base = measureScBase();
		if (!base) return;
		scRailY = base.railY;
		scCrane = { x: Math.max(30, base.sceneRect.width - 46), depth: 16, held: null };
		scStage = 'idle';
	}
	$effect(() => {
		if (iteration !== 'C') return;
		const row = scRow;
		const deal = scDeal;
		const stage = scScene;
		if (!stage || row < 0 || deal < 0) return;
		void tick().then(() => {
			if (!alive || iteration !== 'C' || scBusy) return;
			restCrane();
		});
	});
	function startSc(): void {
		clearScWrongTimer();
		clearScCraneTimers();
		scRow = 0;
		scSolved = false;
		scLanded = false;
		scSelected = null;
		scFeedback = null;
		scWrong = null;
		scMisses = 0;
		scFinished = false;
		scBusy = false;
		scPicked = null;
		scStage = 'idle';
		scDeal += 1;
	}
	function nextSc(): void {
		if (!scSolved || !scLanded || scBusy) return;
		if (scRow + 1 >= TOTAL_ROWS) {
			clearScCraneTimers();
			clearScWrongTimer();
			scFinished = true;
			return;
		}
		clearScCraneTimers();
		clearScWrongTimer();
		scRow += 1;
		scSolved = false;
		scLanded = false;
		scSelected = null;
		scFeedback = null;
		scWrong = null;
		scMisses = 0;
		scBusy = false;
		scPicked = null;
		scStage = 'idle';
		scDeal += 1;
	}
	function answerSc(color: ColorId): void {
		if (scFinished || scSolved || scBusy) return;
		if (color !== scDef.answer) {
			scBusy = true;
			scFeedback = 'wrong';
			scWrong = color;
			scMisses += 1;
			clearScWrongTimer();
			scWrongTimer = setTimeout(() => {
				scWrongTimer = null;
				if (!alive) return;
				scFeedback = null;
				scWrong = null;
				scBusy = false;
			}, WRONG_MS);
			return;
		}
		const sceneEl = scScene;
		const base = measureScBase();
		const crateEl = sceneEl?.querySelector<HTMLElement>(`.sc-crate[data-color="${color}"]`);
		const slotEl = sceneEl?.querySelector<HTMLElement>('.sc-slot');
		if (!sceneEl || !base || !crateEl || !slotEl) {
			scSolved = true;
			scLanded = true;
			scSelected = color;
			scFeedback = 'correct';
			return;
		}
		const { sceneRect, railY } = base;
		const crateRect = crateEl.getBoundingClientRect();
		const slotRect = slotEl.getBoundingClientRect();
		const restX = Math.max(30, sceneRect.width - 46);
		const crateX = crateRect.left + crateRect.width / 2 - sceneRect.left;
		const slotX = slotRect.left + slotRect.width / 2 - sceneRect.left;
		const crateCenterY = crateRect.top + crateRect.height / 2 - sceneRect.top;
		const slotCenterY = slotRect.top + slotRect.height / 2 - sceneRect.top;
		const reachDepth = Math.max(8, crateCenterY - railY - 33);
		const dropDepth = Math.max(8, slotCenterY - railY - 33);
		clearScWrongTimer();
		clearScCraneTimers();
		scBusy = true;
		scSolved = true;
		scLanded = false;
		scSelected = color;
		scFeedback = null;
		scWrong = null;
		scPicked = null;
		scRailY = railY;
		scStage = 'reach';
		scCrane = { x: crateX, depth: reachDepth, held: null };
		const schedule = (delay: number, fn: () => void) => {
			const timer = setTimeout(() => {
				scCraneTimers.delete(timer);
				if (!alive) return;
				fn();
			}, delay);
			scCraneTimers.add(timer);
		};
		schedule(290, () => {
			scStage = 'lift';
			scPicked = color;
			scCrane = { x: crateX, depth: 18, held: color };
		});
		schedule(540, () => {
			scStage = 'travel';
			scCrane = { x: slotX, depth: 18, held: color };
		});
		schedule(900, () => {
			scStage = 'drop';
			scCrane = { x: slotX, depth: dropDepth, held: color };
		});
		schedule(1190, () => {
			scStage = 'landed';
			scLanded = true;
			scPicked = null;
			scFeedback = 'correct';
			scCrane = { x: slotX, depth: 18, held: null };
		});
		schedule(1480, () => {
			scStage = 'idle';
			scBusy = false;
			scCrane = { x: restX, depth: 16, held: null };
		});
	}

	function resetCurrent(): void {
		if (iteration === 'A') startCs();
		else if (iteration === 'B') startTb();
		else startSc();
	}

	onDestroy(() => {
		alive = false;
		clearCsTimers();
		clearTbTimers();
		clearTbClickSuppress();
		clearScWrongTimer();
		clearScCraneTimers();
	});
</script>

{#snippet miniSparks()}
	<span class="mini-sparks" aria-hidden="true">
		{#each MINI_SPARKS as spot, index (index)}
			<i
				class="spark"
				style={`--dx:${spot.x}; --dy:${spot.y}; --rot:${spot.r}; animation-delay:${index * 35}ms;`}
			>
				★
			</i>
		{/each}
	</span>
{/snippet}

{#snippet engine()}
	<span class="train-engine" aria-hidden="true">
		<i class="eng-cab"></i>
		<i class="eng-window"></i>
		<i class="eng-boiler"></i>
		<i class="eng-funnel"></i>
		<i class="eng-puff p1"></i>
		<i class="eng-puff p2"></i>
		<i class="eng-wheel w1"></i>
		<i class="eng-wheel w2"></i>
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — What comes next? redesign round 2 (Pattern train iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.pat_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 2 · not shipped</span>
	<h1>Pattern train — 3 interaction + sticker/UI iterations</h1>
	<p>
		Learning goal: <strong>Colors in a row. Tap the color that comes next.</strong> You picked
		<strong>Pattern train</strong>
		from round 1. Here are three concrete interaction + sticker/UI directions on the same three demo rows
		(ABAB with 2 choices, ABC with 3 choices, long AABB with 6 shown + 3 choices), with the generated
		realistic circle shape stickers (same shape per row so color is the only thing that changes):
		<strong>A Countryside express</strong>
		(sunny hills, clouds and flowers; tap a candidate wagon and the right wagon physically rolls from
		the siding into the last car), <strong>B Tabletop drag express</strong> (playroom wooden floor
		and rug; drag a wagon from the tray onto the empty car with magnetic snap, or tap it),
		<strong>C Station crane</strong>
		(station platform and toy gantry crane; tap the next crate and the crane reaches, lifts, carries and
		lowers it into the empty car). Play all three rows in each, then choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Pattern train iterations">
	{#each PROTOTYPE_ITERATIONS as item (item.key)}
		<button
			class="proto-tab"
			class:active={iteration === item.key}
			type="button"
			role="tab"
			aria-selected={iteration === item.key}
			onclick={() => (iteration = item.key)}
		>
			<span class="proto-tab-key">{item.key}</span>
			<span class="proto-tab-copy">
				<strong>{item.label}</strong>
				<small>{item.tagline}</small>
			</span>
		</button>
	{/each}
</div>

<div class="proto-work" role="tabpanel" aria-label={active.label}>
	<div class="card proto-play-card">
		{#if iteration === 'A'}
			{#if csFinished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Countryside express complete!</h2>
					<p>All {TOTAL_ROWS} color rows are coupled on the countryside express.</p>
					<button class="btn" type="button" onclick={startCs}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Row {csRow + 1} of {TOTAL_ROWS} · {csDef.tag}</p>
				<h2 class="proto-title">{m.pat_prompt()}</h2>
				<p class="proto-sub">
					Tap the wagon that comes next. The right wagon rolls across the station deck into the last
					car and couples with a chuff — mismatched wagons wobble and roll back.
				</p>

				<div class="cs-stage">
					<div class="train-scene cs-scene" class:solved={csLanded} bind:this={csScene}>
						<span class="cs-sun" aria-hidden="true"></span>
						<span class="cs-cloud c1" aria-hidden="true"></span>
						<span class="cs-cloud c2" aria-hidden="true"></span>
						<span class="cs-hills" aria-hidden="true"></span>
						<i class="cs-flower f1" aria-hidden="true"></i>
						<i class="cs-flower f2" aria-hidden="true"></i>
						<i class="cs-flower f3" aria-hidden="true"></i>
						<i class="cs-flower f4" aria-hidden="true"></i>

						<div class="train-row cs-row" role="img" aria-label={sequenceLabel(csDef, csLanded)}>
							{@render engine()}
							{#each csDef.shown as color, index (csDeal * 10 + index)}
								<span class="train-car">
									<span class="car-load">
										<ShapeArt shape={PATTERN_STICKER_SHAPE} {color} i={index} />
									</span>
									<i class="car-wheel w1"></i>
									<i class="car-wheel w2"></i>
								</span>
							{/each}
							<span class="train-car train-slot cs-slot" class:filled={csLanded} data-slot="answer">
								{#if csLanded}
									<span class="car-load slot-pop">
										<ShapeArt
											shape={PATTERN_STICKER_SHAPE}
											color={csDef.answer}
											happy={true}
											i={csDef.shown.length}
										/>
									</span>
									{@render miniSparks()}
								{:else}
									<span class="car-empty" aria-hidden="true">?</span>
								{/if}
								<i class="car-wheel w1"></i>
								<i class="car-wheel w2"></i>
							</span>
						</div>

						<div class="cs-platform">
							<span class="platform-label">
								{csLanded
									? 'Choo choo! Next wagon coupled.'
									: csSolved
										? 'Rolling the wagon into place…'
										: 'Tap the wagon that comes next:'}
							</span>
							<div class="cs-options" role="group" aria-label="Wagons">
								{#each csDef.options as color, i (color)}
									<button
										class="wagon-option cs-option"
										class:chosen={csSolved && csSelected === color}
										class:dim={csSolved && csSelected !== color}
										class:wrong={csFeedback === 'wrong' && csWrong === color}
										type="button"
										data-color={color}
										disabled={csSolved || csBusy}
										aria-label={colorLabel(color)}
										onclick={() => answerCs(color)}
									>
										<span class="option-sticker">
											<ShapeArt
												shape={PATTERN_STICKER_SHAPE}
												{color}
												happy={csSolved && csSelected === color}
												{i}
											/>
										</span>
										<span class="option-wheels" aria-hidden="true"><i></i><i></i></span>
									</button>
								{/each}
							</div>
						</div>

						{#if csFlight}
							<span
								class="cs-fly"
								style={`left:${csFlight.x}px; top:${csFlight.y}px; width:${csFlight.w}px; height:${csFlight.h}px; --dx:${csFlight.dx}px; --dy:${csFlight.dy}px;`}
								aria-hidden="true"
							>
								<span class="cs-fly-inner">
									<span class="option-sticker">
										<ShapeArt shape={PATTERN_STICKER_SHAPE} color={csFlight.color} i={0} />
									</span>
									<span class="option-wheels"><i></i><i></i></span>
								</span>
							</span>
						{/if}
					</div>
				</div>

				<p
					class="feedback"
					class:good={csFeedback === 'correct'}
					class:retry={csFeedback === 'wrong'}
					aria-live="polite"
				>
					{csFeedback === 'correct' ? m.correctTap() : csFeedback === 'wrong' ? m.tryAgain() : ''}
				</p>
				{#if csSolved && csLanded}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextCs}>
							{csRow + 1 >= TOTAL_ROWS ? 'Finish puzzles' : 'Next puzzle'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if iteration === 'B'}
			{#if tbFinished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Tabletop drag express complete!</h2>
					<p>All {TOTAL_ROWS} color rows are coupled on the tabletop railway.</p>
					<button class="btn" type="button" onclick={startTb}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Row {tbRow + 1} of {TOTAL_ROWS} · {tbDef.tag}</p>
				<h2 class="proto-title">{m.pat_prompt()}</h2>
				<p class="proto-sub">
					Drag a wooden wagon from the tray onto the empty car — the slot glows honey when you are
					close — or just tap a wagon. Mismatched wagons wobble and roll back.
				</p>

				<div class="tb-stage">
					<div class="train-scene tb-scene" class:solved={tbLanded} bind:this={tbScene}>
						<span class="tb-rug" aria-hidden="true"></span>
						<i class="tb-block b1" aria-hidden="true"></i>
						<i class="tb-block b2" aria-hidden="true"></i>
						<i class="tb-block b3" aria-hidden="true"></i>
						<i class="tb-tree" aria-hidden="true"></i>

						<div class="train-row tb-row" role="img" aria-label={sequenceLabel(tbDef, tbLanded)}>
							{@render engine()}
							{#each tbDef.shown as color, index (tbDeal * 10 + index)}
								<span class="train-car">
									<span class="car-load">
										<ShapeArt shape={PATTERN_STICKER_SHAPE} {color} i={index} />
									</span>
									<i class="car-wheel w1"></i>
									<i class="car-wheel w2"></i>
								</span>
							{/each}
							<span
								class="train-car train-slot tb-slot"
								class:near={tbNear && !tbSolved}
								class:filled={tbLanded}
								data-slot="answer"
							>
								{#if tbLanded}
									<span class="car-load slot-pop">
										<ShapeArt
											shape={PATTERN_STICKER_SHAPE}
											color={tbDef.answer}
											happy={true}
											i={tbDef.shown.length}
										/>
									</span>
									{@render miniSparks()}
								{:else}
									<span class="car-empty" aria-hidden="true">?</span>
								{/if}
								<i class="car-wheel w1"></i>
								<i class="car-wheel w2"></i>
							</span>
						</div>

						<div class="tb-tray">
							<span class="tray-label">
								{tbLanded
									? 'Coupled! Pick the next wagon.'
									: tbSolved
										? 'Coupling the wagon…'
										: 'Drag a wagon onto the empty car — or tap one:'}
							</span>
							<div class="tb-options" role="group" aria-label="Wagons">
								{#each tbDef.options as color, i (color)}
									<button
										class="wagon-option tb-option"
										class:dragging={tbDrag?.moved && tbDrag.color === color}
										class:chosen={tbSolved && tbSelected === color}
										class:dim={tbSolved && tbSelected !== color}
										class:wrong={tbFeedback === 'wrong' && tbWrong === color}
										type="button"
										data-color={color}
										disabled={tbSolved || tbBusy}
										aria-label={colorLabel(color)}
										onpointerdown={(e) => startTbDrag(e, color)}
										onpointermove={moveTbDrag}
										onpointerup={endTbDrag}
										onpointercancel={cancelTbDrag}
										onclick={() => tapTb(color)}
									>
										<span class="option-sticker">
											<ShapeArt
												shape={PATTERN_STICKER_SHAPE}
												{color}
												happy={tbSolved && tbSelected === color}
												{i}
											/>
										</span>
										<span class="option-wheels" aria-hidden="true"><i></i><i></i></span>
									</button>
								{/each}
							</div>
						</div>

						{#if tbDrag?.moved}
							<span
								class="tb-ghost"
								style={`width:${tbDrag.w}px; height:${tbDrag.h}px; transform: translate(${tbDrag.x - tbDrag.w / 2}px, ${tbDrag.y - tbDrag.h / 2}px) rotate(-4deg);`}
								aria-hidden="true"
							>
								<span class="tb-ghost-inner">
									<span class="option-sticker">
										<ShapeArt shape={PATTERN_STICKER_SHAPE} color={tbDrag.color} i={0} />
									</span>
									<span class="option-wheels"><i></i><i></i></span>
								</span>
							</span>
						{/if}
						{#if tbFlight}
							<span
								class="tb-fly"
								style={`left:${tbFlight.x}px; top:${tbFlight.y}px; width:${tbFlight.w}px; height:${tbFlight.h}px; --dx:${tbFlight.dx}px; --dy:${tbFlight.dy}px;`}
								aria-hidden="true"
							>
								<span class="tb-fly-inner">
									<span class="option-sticker">
										<ShapeArt shape={PATTERN_STICKER_SHAPE} color={tbFlight.color} i={0} />
									</span>
									<span class="option-wheels"><i></i><i></i></span>
								</span>
							</span>
						{/if}
					</div>
				</div>

				<p
					class="feedback"
					class:good={tbFeedback === 'correct'}
					class:retry={tbFeedback === 'wrong'}
					aria-live="polite"
				>
					{tbFeedback === 'correct' ? m.correctTap() : tbFeedback === 'wrong' ? m.tryAgain() : ''}
				</p>
				{#if tbSolved && tbLanded}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextTb}>
							{tbRow + 1 >= TOTAL_ROWS ? 'Finish puzzles' : 'Next puzzle'}
						</button>
					</div>
				{/if}
			{/if}
		{:else}
			{#if scFinished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Station crane complete!</h2>
					<p>All {TOTAL_ROWS} color rows are loaded on the train.</p>
					<button class="btn" type="button" onclick={startSc}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Row {scRow + 1} of {TOTAL_ROWS} · {scDef.tag}</p>
				<h2 class="proto-title">{m.pat_prompt()}</h2>
				<p class="proto-sub">
					Tap the crate that comes next. The gantry crane reaches down, lifts the right crate,
					carries it over and lowers it into the empty car — mismatched crates wobble and stay put.
				</p>

				<div class="sc-stage">
					<div
						class="train-scene sc-scene"
						class:solved={scLanded}
						bind:this={scScene}
						style={`--rail-y: ${scRailY}px;`}
					>
						<span class="sc-gantry" aria-hidden="true"></span>
						<span class="sc-post l" aria-hidden="true"></span>
						<span class="sc-post r" aria-hidden="true"></span>
						<span
							class="sc-crane"
							style={`transform: translateX(${scCrane.x}px); --drop: ${scCrane.depth}px;`}
							aria-hidden="true"
						>
							<span class="sc-trolley"></span>
							<span class="sc-cable"></span>
							<span class="sc-grabber"></span>
							{#if scCrane.held}
								<span class="sc-held">
									<span class="sc-held-sticker">
										<ShapeArt shape={PATTERN_STICKER_SHAPE} color={scCrane.held} i={0} />
									</span>
								</span>
							{/if}
						</span>

						<div class="train-row sc-row" role="img" aria-label={sequenceLabel(scDef, scLanded)}>
							{@render engine()}
							{#each scDef.shown as color, index (scDeal * 10 + index)}
								<span class="train-car">
									<span class="car-load">
										<ShapeArt shape={PATTERN_STICKER_SHAPE} {color} i={index} />
									</span>
									<i class="car-wheel w1"></i>
									<i class="car-wheel w2"></i>
								</span>
							{/each}
							<span class="train-car train-slot sc-slot" class:filled={scLanded} data-slot="answer">
								{#if scLanded}
									<span class="car-load slot-pop">
										<ShapeArt
											shape={PATTERN_STICKER_SHAPE}
											color={scDef.answer}
											happy={true}
											i={scDef.shown.length}
										/>
									</span>
									{@render miniSparks()}
								{:else}
									<span class="car-empty" aria-hidden="true">?</span>
								{/if}
								<i class="car-wheel w1"></i>
								<i class="car-wheel w2"></i>
							</span>
						</div>

						<div class="sc-platform">
							<span class="tray-label">
								{scLanded
									? 'Cargo loaded! Pick the next crate.'
									: scSolved
										? 'Crane loading the crate…'
										: 'Tap the crate that comes next:'}
							</span>
							<div class="sc-crates" role="group" aria-label="Crates">
								{#each scDef.options as color, i (color)}
									<button
										class="sc-crate"
										class:picked={scPicked === color}
										class:chosen={scSolved && scSelected === color}
										class:dim={scSolved && scSelected !== color}
										class:wrong={scFeedback === 'wrong' && scWrong === color}
										type="button"
										data-color={color}
										disabled={scSolved || scBusy}
										aria-label={colorLabel(color)}
										onclick={() => answerSc(color)}
									>
										<span class="sc-crate-sticker">
											<ShapeArt
												shape={PATTERN_STICKER_SHAPE}
												{color}
												happy={scSolved && scSelected === color}
												{i}
											/>
										</span>
									</button>
								{/each}
							</div>
						</div>
					</div>
				</div>

				<p
					class="feedback"
					class:good={scFeedback === 'correct'}
					class:retry={scFeedback === 'wrong'}
					aria-live="polite"
				>
					{scFeedback === 'correct' ? m.correctTap() : scFeedback === 'wrong' ? m.tryAgain() : ''}
				</p>
				{#if scSolved && scLanded && !scBusy}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextSc}>
							{scRow + 1 >= TOTAL_ROWS ? 'Finish puzzles' : 'Next puzzle'}
						</button>
					</div>
				{/if}
			{/if}
		{/if}
	</div>

	<aside class="card proto-state-card" aria-label="Current state">
		<div class="proto-state-head">
			<h2>Current state</h2>
			<span class="proto-state-mechanic">{active.key} · {active.label}</span>
		</div>

		{#if iteration === 'A'}
			<dl class="proto-state">
				<div>
					<dt>Row</dt>
					<dd>{csFinished ? 'done' : `${csRow + 1} of ${TOTAL_ROWS} · ${csDef.tag}`}</dd>
				</div>
				<div>
					<dt>Sequence</dt>
					<dd>{sequenceLabel(csDef, csLanded)}</dd>
				</div>
				<div>
					<dt>Next slot</dt>
					<dd>{csLanded ? colorLabel(csDef.answer) : '?'}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{csMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{csFinished
							? 'finished'
							: csSolved
								? csLanded
									? `coupled! next is ${colorLabel(csDef.answer)}`
									: 'rolling…'
								: csFeedback === 'wrong'
									? 'try again'
									: 'pick the next wagon'}
					</dd>
				</div>
			</dl>
		{:else if iteration === 'B'}
			<dl class="proto-state">
				<div>
					<dt>Row</dt>
					<dd>{tbFinished ? 'done' : `${tbRow + 1} of ${TOTAL_ROWS} · ${tbDef.tag}`}</dd>
				</div>
				<div>
					<dt>Sequence</dt>
					<dd>{sequenceLabel(tbDef, tbLanded)}</dd>
				</div>
				<div>
					<dt>Next slot</dt>
					<dd>{tbLanded ? colorLabel(tbDef.answer) : '?'}</dd>
				</div>
				<div>
					<dt>Dragging</dt>
					<dd>
						{tbDrag?.moved
							? `${colorLabel(tbDrag.color)}${tbNear ? ' · near slot' : ''}`
							: tbFlight
								? `${colorLabel(tbFlight.color)} · coupling`
								: '—'}
					</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{tbMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{tbFinished
							? 'finished'
							: tbSolved
								? tbLanded
									? `coupled! next is ${colorLabel(tbDef.answer)}`
									: 'coupling…'
								: tbFeedback === 'wrong'
									? 'try again'
									: 'drag or tap the next wagon'}
					</dd>
				</div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div>
					<dt>Row</dt>
					<dd>{scFinished ? 'done' : `${scRow + 1} of ${TOTAL_ROWS} · ${scDef.tag}`}</dd>
				</div>
				<div>
					<dt>Sequence</dt>
					<dd>{sequenceLabel(scDef, scLanded)}</dd>
				</div>
				<div>
					<dt>Next slot</dt>
					<dd>{scLanded ? colorLabel(scDef.answer) : '?'}</dd>
				</div>
				<div>
					<dt>Crane</dt>
					<dd>{scCraneLabel}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{scMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{scFinished
							? 'finished'
							: scSolved
								? scLanded
									? `loaded! next is ${colorLabel(scDef.answer)}`
									: 'crane loading…'
								: scFeedback === 'wrong'
									? 'try again'
									: 'tap the next crate'}
					</dd>
				</div>
			</dl>
		{/if}

		<button class="btn secondary proto-reset" type="button" onclick={resetCurrent}>
			Reset this iteration
		</button>
	</aside>
</div>

<div class="proto-try">
	<strong>What to try:</strong>
	{active.tryThis}
</div>

<style>
	.proto-banner {
		margin: 0.5rem 0 1rem;
		padding: 1.2rem 1.25rem 1rem;
		border-radius: var(--radius);
		border: 2px dashed var(--line);
		background: rgba(255, 253, 247, 0.84);
	}
	.proto-badge {
		display: inline-block;
		padding: 0.28rem 0.62rem;
		border-radius: 999px;
		background: #1f1b18;
		color: #fffdf7;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.proto-banner h1 {
		margin: 0.45rem 0 0.25rem;
		font-size: 1.85rem;
		line-height: 1.15;
	}
	.proto-banner p {
		margin: 0;
		max-width: 56rem;
		color: var(--ink-soft);
		font-size: 0.98rem;
	}
	.proto-tabs {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.6rem;
		margin-bottom: 1rem;
	}
	.proto-tab {
		display: flex;
		align-items: flex-start;
		gap: 0.55rem;
		padding: 0.7rem 0.8rem;
		border: 2px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		color: var(--ink);
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.proto-tab:hover {
		border-color: var(--sky);
	}
	.proto-tab.active {
		border-color: var(--honey);
		background: var(--honey);
		color: #3d281f;
		box-shadow: 0 4px 0 rgba(122, 84, 52, 0.18);
	}
	.proto-tab-key {
		display: inline-grid;
		place-items: center;
		flex: 0 0 auto;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 999px;
		background: #1f1b18;
		color: #fffdf7;
		font-size: 0.82rem;
		font-weight: 800;
	}
	.proto-tab-copy {
		display: flex;
		flex-direction: column;
		gap: 0.12rem;
		min-width: 0;
	}
	.proto-tab-copy strong {
		font-size: 1rem;
		line-height: 1.2;
	}
	.proto-tab-copy small {
		font-size: 0.76rem;
		line-height: 1.3;
		color: var(--ink-soft);
	}
	.proto-tab.active .proto-tab-copy small {
		color: #5b4033;
	}
	.proto-work {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 19.5rem;
		gap: 1rem;
		align-items: start;
	}
	.proto-play-card {
		position: relative;
		min-height: 32rem;
	}
	.proto-kicker {
		margin: 0;
		font-size: 0.78rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	.proto-title {
		margin: 0.15rem 0 0.3rem;
		font-size: 1.75rem;
		line-height: 1.15;
	}
	.proto-sub {
		margin: 0 0 0.8rem;
		color: var(--ink-soft);
		font-size: 0.95rem;
	}
	.feedback {
		margin: 0.65rem 0 0;
		min-height: 2rem;
		text-align: center;
		font-size: 1.15rem;
		font-weight: 800;
		line-height: 1.35;
		color: var(--ink-soft);
	}
	.feedback.good {
		color: #2f6b33;
	}
	.feedback.retry {
		color: #a0483e;
	}
	.proto-actions {
		margin-top: 0.7rem;
		display: flex;
		justify-content: center;
	}
	.proto-done {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 0.4rem;
		padding: 2rem 0.5rem;
	}
	.proto-done-mark {
		display: inline-grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		border-radius: 999px;
		background: var(--leaf);
		color: white;
		font-size: 1.5rem;
		font-weight: 800;
	}
	.proto-done h2 {
		margin: 0.3rem 0 0;
	}
	.proto-done p {
		margin: 0 0 0.4rem;
		max-width: 26rem;
		color: var(--ink-soft);
	}
	.proto-state-card {
		padding: 1.1rem 1.15rem;
	}
	.proto-state-head {
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
		margin-bottom: 0.5rem;
	}
	.proto-state-head h2 {
		margin: 0;
		font-size: 1rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--ink-soft);
	}
	.proto-state-mechanic {
		font-size: 0.86rem;
		font-weight: 800;
	}
	.proto-state {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}
	.proto-state > div {
		display: grid;
		grid-template-columns: 6.2rem minmax(0, 1fr);
		gap: 0.5rem;
		padding: 0.3rem 0;
		border-bottom: 1px solid var(--line);
	}
	.proto-state dt {
		font-size: 0.74rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.03em;
		color: var(--ink-soft);
		padding-top: 0.12rem;
	}
	.proto-state dd {
		margin: 0;
		font-size: 0.84rem;
		line-height: 1.35;
		overflow-wrap: anywhere;
	}
	.proto-reset {
		margin-top: 0.8rem;
		width: 100%;
		font-size: 0.85rem;
		padding: 0.55rem 0.7rem;
	}
	.proto-try {
		margin-top: 1rem;
		padding: 0.85rem 1rem;
		border-radius: 1rem;
		border: 1px dashed var(--line);
		background: rgba(255, 253, 247, 0.7);
		font-size: 0.9rem;
		line-height: 1.45;
		color: var(--ink-soft);
	}
	.proto-try strong {
		color: var(--ink);
	}

	/* Shared sparks */
	.mini-sparks {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 4;
	}
	.spark {
		position: absolute;
		left: 50%;
		top: 50%;
		font-style: normal;
		font-size: 1.25rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 1px 0 rgba(255, 255, 255, 0.6);
		opacity: 0;
		animation: sparkle-burst 0.85s ease-out both;
	}
	.spark:nth-child(3n) {
		color: #f2d24b;
	}
	.spark:nth-child(3n + 1) {
		color: #6aa9e0;
	}
	.spark:nth-child(4n) {
		font-size: 0.95rem;
	}
	.mini-sparks .spark {
		font-size: 0.8rem;
		animation-duration: 0.78s;
	}
	.mini-sparks .spark:nth-child(2n) {
		font-size: 0.66rem;
	}

	/* ── Shared toy-train row + engine + freight cars ──────────────────────── */
	.train-row {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.24rem;
		padding: 0.55rem 0.05rem 0.6rem;
	}
	.train-row::after {
		content: '';
		position: absolute;
		left: 0.05rem;
		right: 0.05rem;
		bottom: 0.16rem;
		height: 0.26rem;
		border-radius: 0.16rem;
		background: repeating-linear-gradient(90deg, #b98a54 0 0.55rem, #8a5f34 0.55rem 0.78rem);
		box-shadow: 0 1px 0 rgba(96, 62, 30, 0.2);
		z-index: 0;
	}
	.train-engine {
		position: relative;
		flex: 0 0 2.05rem;
		width: 2.05rem;
		height: 2.2rem;
		margin-bottom: 0.2rem;
		z-index: 1;
	}
	.eng-cab {
		position: absolute;
		left: 0;
		bottom: 0.24rem;
		width: 0.95rem;
		height: 1.18rem;
		border-radius: 0.28rem 0.28rem 0.12rem 0.12rem;
		border: 2px solid #b55045;
		background: linear-gradient(180deg, #f08c7e, #d76155);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.35);
		z-index: 1;
	}
	.eng-window {
		position: absolute;
		left: 0.17rem;
		bottom: 0.82rem;
		width: 0.38rem;
		height: 0.34rem;
		border-radius: 0.1rem;
		border: 1.5px solid #8a4336;
		background: #cdeaf8;
		z-index: 2;
	}
	.eng-boiler {
		position: absolute;
		left: 0.64rem;
		bottom: 0.24rem;
		width: 1.4rem;
		height: 0.78rem;
		border-radius: 0.16rem 0.65rem 0.65rem 0.16rem;
		border: 2px solid #b97c16;
		background: linear-gradient(180deg, #f7ce70, #e6a93d);
		z-index: 1;
	}
	.eng-funnel {
		position: absolute;
		left: 1.28rem;
		bottom: 1rem;
		width: 0.34rem;
		height: 0.54rem;
		border-radius: 0.13rem 0.13rem 0 0;
		border: 2px solid #43525f;
		background: #5f7384;
		z-index: 1;
	}
	.eng-funnel::before {
		content: '';
		position: absolute;
		left: -0.15rem;
		right: -0.15rem;
		top: -0.16rem;
		height: 0.22rem;
		border-radius: 0.14rem;
		background: #4a5b6a;
		border: 1.5px solid #394854;
	}
	.eng-wheel {
		position: absolute;
		bottom: -0.36rem;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #8a99a6, #4a5865 60%, #333e48);
		border: 2px solid #2c353d;
		z-index: 2;
	}
	.eng-wheel.w1 {
		left: 0.1rem;
	}
	.eng-wheel.w2 {
		right: 0.14rem;
	}
	.eng-puff {
		position: absolute;
		left: 1.52rem;
		top: 0.02rem;
		width: 0.46rem;
		height: 0.46rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.92);
		opacity: 0.65;
		z-index: 0;
	}
	.eng-puff.p2 {
		left: 1.72rem;
		top: -0.26rem;
		width: 0.32rem;
		height: 0.32rem;
		opacity: 0.45;
	}
	.train-scene.solved .eng-puff.p1 {
		animation: chuff 0.6s ease-out 2;
	}
	.train-scene.solved .eng-puff.p2 {
		animation: chuff 0.6s ease-out 0.18s 2;
	}
	.train-scene.solved .train-engine {
		animation: engine-bounce 0.5s ease 2;
	}
	.train-car {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		max-width: 3.05rem;
		aspect-ratio: 1 / 0.9;
		margin-bottom: 0.2rem;
		border-radius: 0.5rem 0.5rem 0.36rem 0.36rem;
		border: 2.5px solid #b4834c;
		background: linear-gradient(180deg, #f7dda9, #e6bc80);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.45),
			0 2px 0 rgba(96, 62, 30, 0.18);
		display: grid;
		place-items: center;
		z-index: 1;
	}
	.car-load {
		display: block;
		width: 82%;
		aspect-ratio: 1;
	}
	.car-load :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.car-wheel {
		position: absolute;
		bottom: -0.42rem;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #8a99a6, #4a5865 60%, #333e48);
		border: 2px solid #2c353d;
		z-index: 2;
	}
	.car-wheel.w1 {
		left: 0.2rem;
	}
	.car-wheel.w2 {
		right: 0.2rem;
	}
	.train-slot {
		border-style: dashed;
		border-color: #b4834c;
		background: rgba(255, 251, 240, 0.74);
	}
	.train-slot.filled {
		border-style: solid;
		border-color: #6cab6f;
		background: linear-gradient(180deg, #fff8e6, #f2e0bd);
		box-shadow:
			0 0 0 3px rgba(93, 168, 95, 0.22),
			0 2px 0 rgba(96, 62, 30, 0.18);
	}
	.car-empty {
		display: grid;
		place-items: center;
		width: 60%;
		aspect-ratio: 1;
		border-radius: 50%;
		border: 2px dashed #b4834c;
		color: #8a6a45;
		font-weight: 800;
		font-size: 1.05rem;
	}
	.train-slot .mini-sparks {
		inset: -1.4rem;
	}
	.slot-pop {
		animation: wagon-pop 0.45s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}

	/* Shared wagon option buttons (A countryside + B tabletop) */
	.wagon-option {
		position: relative;
		width: 4.35rem;
		height: 3.55rem;
		padding: 0.28rem 0.3rem 0.34rem;
		border-radius: 0.8rem;
		border: 3px solid #e3c79c;
		background: linear-gradient(180deg, #fff8ea, #f7e8cf);
		box-shadow:
			0 4px 0 rgba(96, 62, 30, 0.14),
			inset 0 2px 0 rgba(255, 255, 255, 0.6);
		display: grid;
		place-items: center;
		cursor: pointer;
		transition:
			transform 0.15s ease,
			border-color 0.2s ease,
			opacity 0.2s ease;
	}
	.wagon-option:hover:not(:disabled) {
		transform: translateY(-2px);
	}
	.wagon-option .option-sticker {
		display: block;
		width: 2.6rem;
		aspect-ratio: 1;
	}
	.option-sticker :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.option-wheels {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		bottom: -0.5rem;
		display: flex;
		justify-content: space-between;
		pointer-events: none;
	}
	.option-wheels i {
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #8a99a6, #4a5865 60%, #333e48);
		border: 2px solid #2c353d;
	}
	.wagon-option.chosen {
		border-color: #6cab6f;
		background: #fffdf7;
		box-shadow:
			0 0 0 3px rgba(93, 168, 95, 0.25),
			0 4px 0 rgba(96, 62, 30, 0.14);
	}
	.wagon-option.dim {
		opacity: 0.36;
	}
	.wagon-option.wrong {
		border-color: var(--coral);
		background: #fde8e5;
		animation: proto-shake 0.45s ease;
	}
	.wagon-option:disabled {
		cursor: default;
	}

	/* ── A — Countryside express ───────────────────────────────────────────── */
	.cs-stage {
		max-width: 26.5rem;
		margin: 0.45rem auto 0;
	}
	.cs-scene {
		position: relative;
		overflow: hidden;
		padding: 0.82rem 0.75rem 0.8rem;
		border-radius: 1.5rem;
		border: 3px solid #cfe6ef;
		background: linear-gradient(
			180deg,
			#b7e2fb 0%,
			#e4f4fd 36%,
			#f4faec 52%,
			#b6dd9a 64%,
			#86c271 100%
		);
		box-shadow:
			0 6px 0 rgba(96, 62, 30, 0.1),
			0 12px 20px rgba(96, 62, 30, 0.1);
	}
	.cs-sun {
		position: absolute;
		top: 0.75rem;
		left: 0.9rem;
		z-index: 0;
		width: 2.05rem;
		height: 2.05rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 38%, #fff8cc, #ffe06a 60%, #f6c33c);
		box-shadow:
			0 0 0 0.45rem rgba(255, 224, 106, 0.26),
			0 0 1.2rem rgba(255, 214, 92, 0.5);
	}
	.cs-cloud {
		position: absolute;
		z-index: 0;
		width: 2.9rem;
		height: 0.86rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.92);
		box-shadow: 0 0.42rem 0 -0.05rem rgba(255, 255, 255, 0.92);
		animation: cloud-drift 9s ease-in-out infinite alternate;
	}
	.cs-cloud::before {
		content: '';
		position: absolute;
		left: 0.5rem;
		top: -0.56rem;
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.94);
	}
	.cs-cloud::after {
		content: '';
		position: absolute;
		right: 0.5rem;
		top: -0.4rem;
		width: 1rem;
		height: 1rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.94);
	}
	.cs-cloud.c1 {
		top: 0.95rem;
		right: 16%;
	}
	.cs-cloud.c2 {
		top: 2.05rem;
		right: 2%;
		scale: 0.68;
		opacity: 0.82;
		animation-delay: -3.5s;
	}
	.cs-hills {
		position: absolute;
		left: -4%;
		right: -4%;
		bottom: -0.5rem;
		height: 46%;
		z-index: 0;
		background:
			radial-gradient(95% 120% at 20% 100%, #b6e09d 0 70%, transparent 71%),
			radial-gradient(85% 115% at 78% 100%, #a2d78b 0 70%, transparent 71%),
			linear-gradient(180deg, #b1df99, #8fc97d);
	}
	.cs-flower {
		position: absolute;
		z-index: 2;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd75e 0 30%, #fffdf7 33% 62%, transparent 65%);
		box-shadow: 0 0 0 1px rgba(214, 160, 90, 0.25);
	}
	.cs-flower.f1 {
		left: 0.75rem;
		bottom: 4.35rem;
	}
	.cs-flower.f2 {
		left: 1.35rem;
		bottom: 4.05rem;
		scale: 0.8;
	}
	.cs-flower.f3 {
		right: 0.8rem;
		bottom: 4.35rem;
	}
	.cs-flower.f4 {
		right: 1.4rem;
		bottom: 4.05rem;
		scale: 0.8;
	}
	.cs-platform {
		position: relative;
		z-index: 1;
		margin-top: 0.55rem;
		padding: 0.5rem 0.65rem 0.72rem;
		border-radius: 1.05rem;
		border: 2px solid #d8c3a0;
		background: linear-gradient(180deg, rgba(255, 253, 247, 0.9), rgba(249, 240, 224, 0.92));
		box-shadow: 0 4px 0 rgba(96, 62, 30, 0.1);
	}
	.platform-label,
	.tray-label {
		display: block;
		text-align: center;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		margin-bottom: 0.42rem;
	}
	.platform-label {
		color: #8a7356;
	}
	.cs-options {
		display: flex;
		justify-content: center;
		gap: 0.95rem;
		flex-wrap: wrap;
		padding-bottom: 0.3rem;
	}
	.cs-fly {
		position: absolute;
		z-index: 8;
		pointer-events: none;
		animation: cs-roll 0.6s cubic-bezier(0.25, 0.65, 0.35, 1) both;
	}
	.cs-fly-inner {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border-radius: 0.8rem;
		border: 3px solid #e3c79c;
		background: linear-gradient(180deg, #fff8ea, #f7e8cf);
		box-shadow:
			0 4px 0 rgba(96, 62, 30, 0.14),
			inset 0 2px 0 rgba(255, 255, 255, 0.6);
		animation: cs-roll-bob 0.3s ease-in-out 2;
	}
	.cs-fly .option-sticker {
		width: 60%;
	}
	.cs-fly .option-wheels {
		left: 14%;
		right: 14%;
		bottom: -0.46rem;
	}

	/* ── B — Tabletop drag express ─────────────────────────────────────────── */
	.tb-stage {
		max-width: 26.5rem;
		margin: 0.45rem auto 0;
	}
	.tb-scene {
		position: relative;
		overflow: hidden;
		padding: 1rem 0.75rem 0.82rem;
		border-radius: 1.5rem;
		border: 3px solid #c9a16e;
		background:
			repeating-linear-gradient(90deg, rgba(150, 108, 64, 0.12) 0 2px, transparent 2px 3.3rem),
			linear-gradient(180deg, #f0d8b2, #e2c08f);
		box-shadow:
			0 6px 0 rgba(96, 62, 30, 0.1),
			0 12px 20px rgba(96, 62, 30, 0.1);
	}
	.tb-rug {
		position: absolute;
		left: 5%;
		right: 5%;
		top: 24%;
		bottom: 21%;
		z-index: 0;
		border-radius: 50%;
		border: 5px solid #f5e3bd;
		background: radial-gradient(circle at 50% 45%, #d7ebe4, #b1d4ca 68%, #93bdb2);
		box-shadow:
			inset 0 0 0 4px rgba(255, 255, 255, 0.28),
			0 3px 0 rgba(96, 62, 30, 0.12);
		opacity: 0.95;
	}
	.tb-block {
		position: absolute;
		z-index: 0;
		width: 1rem;
		height: 1rem;
		border-radius: 0.22rem;
		border: 2px solid #b0503f;
		background: linear-gradient(180deg, #f08c7e, #d76155);
		box-shadow: 0 2px 0 rgba(96, 62, 30, 0.15);
	}
	.tb-block.b1 {
		top: 0.45rem;
		left: 0.65rem;
		rotate: -8deg;
	}
	.tb-block.b2 {
		top: 0.5rem;
		left: 1.55rem;
		border-color: #4f8c9e;
		background: linear-gradient(180deg, #a8e0f2, #7cc0d8);
		rotate: 5deg;
	}
	.tb-block.b3 {
		top: 0.45rem;
		right: 0.7rem;
		border-color: #4f7a52;
		background: linear-gradient(180deg, #b9e0a6, #8ac17a);
		rotate: 10deg;
	}
	.tb-tree {
		position: absolute;
		top: 0.38rem;
		right: 1.75rem;
		z-index: 0;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #8cc87c, #5da85f 70%);
		box-shadow: 0 0.5rem 0 -0.22rem #8a5a3b;
	}
	.tb-tray {
		position: relative;
		z-index: 1;
		margin-top: 0.55rem;
		padding: 0.5rem 0.65rem 0.72rem;
		border-radius: 1.05rem;
		border: 2px solid #b4834c;
		background:
			repeating-linear-gradient(90deg, transparent 0 1.4rem, rgba(96, 62, 30, 0.1) 1.4rem 1.45rem),
			linear-gradient(180deg, #f4d7a4, #e3bc80);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.4),
			0 4px 0 rgba(96, 62, 30, 0.15);
	}
	.tray-label {
		color: #5f4327;
	}
	.tb-options {
		display: flex;
		justify-content: center;
		gap: 0.95rem;
		flex-wrap: wrap;
		padding-bottom: 0.3rem;
	}
	.tb-option {
		touch-action: pan-y;
		cursor: grab;
	}
	.tb-option.dragging {
		opacity: 0.22;
	}
	.tb-slot {
		transition:
			box-shadow 0.15s ease,
			border-color 0.15s ease,
			scale 0.15s ease;
	}
	.tb-slot.near {
		border-style: solid;
		border-color: var(--honey);
		background: #fff8e8;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.34),
			0 2px 0 rgba(96, 62, 30, 0.18);
		scale: 1.06;
	}
	.tb-ghost {
		position: absolute;
		left: 0;
		top: 0;
		z-index: 8;
		pointer-events: none;
	}
	.tb-ghost-inner {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border-radius: 0.8rem;
		border: 3px solid #e3c79c;
		background: linear-gradient(180deg, #fff8ea, #f7e8cf);
		box-shadow:
			0 6px 10px rgba(96, 62, 30, 0.22),
			inset 0 2px 0 rgba(255, 255, 255, 0.6);
	}
	.tb-ghost .option-sticker,
	.tb-fly .option-sticker {
		width: 60%;
	}
	.tb-ghost .option-wheels,
	.tb-fly .option-wheels {
		left: 14%;
		right: 14%;
		bottom: -0.46rem;
	}
	.tb-fly {
		position: absolute;
		z-index: 8;
		pointer-events: none;
		animation: tb-couple 0.56s cubic-bezier(0.3, 0.7, 0.4, 1) both;
	}
	.tb-fly-inner {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border-radius: 0.8rem;
		border: 3px solid #e3c79c;
		background: linear-gradient(180deg, #fff8ea, #f7e8cf);
		box-shadow:
			0 4px 0 rgba(96, 62, 30, 0.14),
			inset 0 2px 0 rgba(255, 255, 255, 0.6);
		animation: cs-roll-bob 0.28s ease-in-out 2;
	}

	/* ── C — Station crane ─────────────────────────────────────────────────── */
	.sc-stage {
		max-width: 26.5rem;
		margin: 0.45rem auto 0;
	}
	.sc-scene {
		position: relative;
		overflow: hidden;
		padding: 2.55rem 0.75rem 0.8rem;
		border-radius: 1.5rem;
		border: 3px solid #cfe3ef;
		background:
			radial-gradient(circle, rgba(200, 160, 100, 0.16) 0 1.5px, transparent 2px) 0 2.4rem / 1.2rem
				1.2rem,
			linear-gradient(180deg, #cdebfd 0%, #e7f5fe 10%, #f8ecd8 10%, #f2e1c6 32%, #ead5b5 100%);
		box-shadow:
			0 6px 0 rgba(96, 62, 30, 0.1),
			0 12px 20px rgba(96, 62, 30, 0.1);
	}
	.sc-gantry {
		position: absolute;
		left: 0.65rem;
		right: 0.65rem;
		top: 0.68rem;
		height: 0.42rem;
		z-index: 4;
		border-radius: 0.22rem;
		border: 2px solid #52606c;
		background: repeating-linear-gradient(90deg, #93a6b4 0 0.8rem, #7d91a1 0.8rem 1.6rem);
		box-shadow: 0 2px 0 rgba(40, 60, 80, 0.2);
	}
	.sc-gantry::before,
	.sc-gantry::after {
		content: '';
		position: absolute;
		top: -0.22rem;
		width: 0.34rem;
		height: 0.86rem;
		border-radius: 0.14rem;
		background: #5f7384;
		border: 2px solid #43525f;
	}
	.sc-gantry::before {
		left: -0.05rem;
	}
	.sc-gantry::after {
		right: -0.05rem;
	}
	.sc-post {
		position: absolute;
		top: 1.05rem;
		bottom: 0.5rem;
		z-index: 0;
		width: 0.34rem;
		border-radius: 0.15rem;
		border: 2px solid #4a5a68;
		background: linear-gradient(90deg, #8fa1af, #5f7384);
	}
	.sc-post.l {
		left: 0.62rem;
	}
	.sc-post.r {
		right: 0.62rem;
	}
	.sc-crane {
		position: absolute;
		left: 0;
		top: var(--rail-y, 30px);
		z-index: 6;
		width: 0;
		height: 0;
		pointer-events: none;
		transition: transform 0.3s cubic-bezier(0.3, 0.8, 0.5, 1);
	}
	.sc-trolley {
		position: absolute;
		left: -0.78rem;
		top: -0.34rem;
		z-index: 2;
		width: 1.56rem;
		height: 0.66rem;
		border-radius: 0.28rem;
		border: 2px solid #b97c16;
		background: linear-gradient(180deg, #ffd66b, #e6a93d);
		box-shadow: 0 2px 0 rgba(96, 62, 30, 0.2);
	}
	.sc-trolley::before,
	.sc-trolley::after {
		content: '';
		position: absolute;
		top: 0.36rem;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #4a5865;
		border: 1.5px solid #2c353d;
	}
	.sc-trolley::before {
		left: 0.16rem;
	}
	.sc-trolley::after {
		right: 0.16rem;
	}
	.sc-cable {
		position: absolute;
		left: -1.5px;
		top: 0.2rem;
		z-index: 1;
		width: 3px;
		height: var(--drop, 16px);
		border-radius: 2px;
		background: linear-gradient(90deg, #8a99a6, #4a5865);
		transition: height 0.26s ease;
	}
	.sc-grabber {
		position: absolute;
		left: 0;
		top: calc(0.2rem + var(--drop, 16px));
		z-index: 2;
		width: 1.4rem;
		height: 0.86rem;
		transform: translateX(-50%);
		transition: top 0.26s ease;
	}
	.sc-grabber::before,
	.sc-grabber::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.62rem;
		height: 0.8rem;
		border: 2.5px solid #52606c;
		border-top: none;
		border-radius: 0 0 0.45rem 0.45rem;
		background: rgba(170, 200, 216, 0.35);
	}
	.sc-grabber::before {
		left: 0;
		rotate: 12deg;
	}
	.sc-grabber::after {
		right: 0;
		rotate: -12deg;
	}
	.sc-held {
		position: absolute;
		left: 0;
		top: calc(0.2rem + var(--drop, 16px) + 0.78rem);
		z-index: 2;
		display: grid;
		place-items: center;
		width: 2.15rem;
		height: 2.15rem;
		transform: translateX(-50%);
		border-radius: 0.45rem;
		border: 2px solid #b4834c;
		background: linear-gradient(180deg, #f4d39c, #e0b478);
		box-shadow: 0 2px 0 rgba(96, 62, 30, 0.18);
		transition: top 0.26s ease;
	}
	.sc-held-sticker {
		display: block;
		width: 82%;
		aspect-ratio: 1;
	}
	.sc-held-sticker :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.sc-platform {
		position: relative;
		z-index: 1;
		margin-top: 0.55rem;
		padding: 0.5rem 0.65rem 0.72rem;
		border-radius: 1.05rem;
		border: 2px solid #c9a16e;
		background: linear-gradient(180deg, rgba(255, 253, 247, 0.9), rgba(247, 236, 220, 0.94));
		box-shadow: 0 4px 0 rgba(96, 62, 30, 0.12);
	}
	.sc-crates {
		display: flex;
		justify-content: center;
		gap: 0.95rem;
		flex-wrap: wrap;
	}
	.sc-crate {
		position: relative;
		width: 4.2rem;
		height: 4.05rem;
		padding: 0.42rem;
		border-radius: 0.65rem;
		border: 3px solid #b4834c;
		background:
			repeating-linear-gradient(90deg, transparent 0 1rem, rgba(96, 62, 30, 0.12) 1rem 1.06rem),
			linear-gradient(180deg, #f6d8a2, #e2b77a);
		box-shadow:
			0 4px 0 rgba(96, 62, 30, 0.18),
			inset 0 2px 0 rgba(255, 255, 255, 0.42);
		display: grid;
		place-items: center;
		cursor: pointer;
		transition:
			transform 0.15s ease,
			border-color 0.2s ease,
			opacity 0.2s ease;
	}
	.sc-crate:hover:not(:disabled) {
		transform: translateY(-2px);
	}
	.sc-crate::before {
		content: '';
		position: absolute;
		inset: 0.16rem;
		border-radius: 0.35rem;
		border: 2px solid rgba(96, 62, 30, 0.18);
		pointer-events: none;
	}
	.sc-crate-sticker {
		position: relative;
		z-index: 1;
		display: block;
		width: 2.55rem;
		aspect-ratio: 1;
		transition: opacity 0.15s ease;
	}
	.sc-crate-sticker :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.sc-crate.picked {
		border-style: dashed;
		background: rgba(255, 253, 247, 0.5);
		box-shadow: none;
	}
	.sc-crate.picked .sc-crate-sticker {
		opacity: 0;
	}
	.sc-crate.chosen {
		border-color: #6cab6f;
		background: linear-gradient(180deg, #fff8e6, #f2e0bd);
		box-shadow:
			0 0 0 3px rgba(93, 168, 95, 0.25),
			0 4px 0 rgba(96, 62, 30, 0.18);
	}
	.sc-crate.dim {
		opacity: 0.36;
	}
	.sc-crate.wrong {
		border-color: var(--coral);
		background: #fde8e5;
		animation: proto-shake 0.45s ease;
	}
	.sc-crate:disabled {
		cursor: default;
	}

	@keyframes proto-shake {
		0%,
		100% {
			translate: 0 0;
		}
		25% {
			translate: -5px 0;
		}
		75% {
			translate: 5px 0;
		}
	}
	@keyframes sparkle-burst {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
		}
		22% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1) rotate(20deg);
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.05)
				rotate(var(--rot));
		}
	}
	@keyframes wagon-pop {
		0% {
			scale: 0.55;
			translate: 0 -0.3rem;
			opacity: 0;
		}
		60% {
			opacity: 1;
		}
		100% {
			scale: 1;
			translate: 0 0;
			opacity: 1;
		}
	}
	@keyframes chuff {
		0% {
			opacity: 0.85;
			translate: 0 0;
			scale: 0.7;
		}
		100% {
			opacity: 0;
			translate: 0.45rem -1.1rem;
			scale: 1.45;
		}
	}
	@keyframes engine-bounce {
		0%,
		100% {
			translate: 0 0;
			rotate: 0deg;
		}
		50% {
			translate: 0 -0.14rem;
			rotate: -2deg;
		}
	}
	@keyframes cloud-drift {
		0% {
			translate: -0.35rem 0;
		}
		100% {
			translate: 0.35rem 0.1rem;
		}
	}
	@keyframes cs-roll {
		0% {
			transform: translate(0, 0);
		}
		100% {
			transform: translate(var(--dx), var(--dy));
		}
	}
	@keyframes cs-roll-bob {
		0%,
		100% {
			translate: 0 0;
		}
		50% {
			translate: 0 -0.22rem;
		}
	}
	@keyframes tb-couple {
		0% {
			transform: translate(0, 0);
		}
		100% {
			transform: translate(var(--dx), var(--dy));
		}
	}

	@media (max-width: 760px) {
		.proto-tabs {
			grid-template-columns: 1fr;
		}
		.proto-work {
			grid-template-columns: 1fr;
		}
		.cs-scene {
			padding: 0.72rem 0.55rem 0.78rem;
			border-radius: 1.3rem;
		}
		.train-row {
			gap: 0.16rem;
			padding-left: 0;
			padding-right: 0;
		}
		.wagon-option {
			width: 4rem;
			height: 3.35rem;
		}
		.wagon-option .option-sticker {
			width: 2.4rem;
		}
		.tb-scene {
			padding: 0.95rem 0.55rem 0.78rem;
			border-radius: 1.3rem;
		}
		.sc-scene {
			padding: 2.45rem 0.55rem 0.72rem;
			border-radius: 1.3rem;
		}
		.sc-crate {
			width: 3.9rem;
			height: 3.85rem;
		}
		.sc-crate-sticker {
			width: 2.35rem;
		}
		.sc-crates {
			gap: 0.75rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.train-scene.solved .eng-puff.p1,
		.train-scene.solved .eng-puff.p2,
		.train-scene.solved .train-engine,
		.slot-pop,
		.cs-cloud,
		.cs-fly,
		.cs-fly-inner,
		.tb-fly,
		.tb-fly-inner,
		.wagon-option.wrong,
		.sc-crate.wrong,
		.spark {
			animation: none;
		}
		.spark,
		.mini-sparks,
		.cs-fly,
		.tb-fly {
			display: none;
		}
		.sc-crane,
		.sc-cable,
		.sc-grabber,
		.sc-held,
		.tb-slot {
			transition: none;
		}
	}
</style>
