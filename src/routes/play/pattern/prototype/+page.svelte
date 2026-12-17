<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — What comes next? (pattern) redesign, round 4
	 * (Golden meadow refinements).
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

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(isPrototypeIterationKey(variant) ? variant : 'A');
	let alive = true;

	// ── A — Countryside station (one-tap auto crane) ─────────────────────────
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
	let csRailY = $state(0);
	let csCrane = $state<{ x: number; depth: number; held: ColorId | null }>({
		x: 0,
		depth: 16,
		held: null
	});
	let csStage = $state<'idle' | 'reach' | 'lift' | 'travel' | 'drop' | 'landed'>('idle');
	let csPicked = $state<ColorId | null>(null);
	const csCraneTimers = new Set<ReturnType<typeof setTimeout>>();
	let csWrongTimer: ReturnType<typeof setTimeout> | null = null;

	// ── B — Magnet crane (one-tap auto crane with horseshoe magnet) ───────────
	type MgStage = 'idle' | 'reach' | 'lift' | 'travel' | 'drop' | 'landed';
	let mgRow = $state(0);
	let mgStage = $state<MgStage>('idle');
	let mgSolved = $state(false);
	let mgLanded = $state(false);
	let mgSelected = $state<ColorId | null>(null);
	let mgWrong = $state<ColorId | null>(null);
	let mgFeedback = $state<'correct' | 'wrong' | null>(null);
	let mgPicked = $state<ColorId | null>(null);
	let mgMisses = $state(0);
	let mgFinished = $state(false);
	let mgBusy = $state(false);
	let mgDeal = $state(0);
	let mgScene = $state<HTMLDivElement | undefined>(undefined);
	let mgRailY = $state(0);
	let mgCrane = $state<{ x: number; depth: number; held: ColorId | null }>({
		x: 0,
		depth: 16,
		held: null
	});
	const mgTimers = new Set<ReturnType<typeof setTimeout>>();
	let mgWrongTimer: ReturnType<typeof setTimeout> | null = null;

	// ── C — Whistle & roll (one-tap crane + rolling train transition) ─────────
	type WrStage = 'idle' | 'reach' | 'lift' | 'travel' | 'drop' | 'landed';
	let wrRow = $state(0);
	let wrStage = $state<WrStage>('idle');
	let wrSolved = $state(false);
	let wrLanded = $state(false);
	let wrSelected = $state<ColorId | null>(null);
	let wrWrong = $state<ColorId | null>(null);
	let wrFeedback = $state<'correct' | 'wrong' | null>(null);
	let wrPicked = $state<ColorId | null>(null);
	let wrMisses = $state(0);
	let wrFinished = $state(false);
	let wrBusy = $state(false);
	let wrRolling = $state(false);
	let wrArriving = $state(false);
	let wrDeal = $state(0);
	let wrScene = $state<HTMLDivElement | undefined>(undefined);
	let wrRailY = $state(0);
	let wrCrane = $state<{ x: number; depth: number; held: ColorId | null }>({
		x: 0,
		depth: 16,
		held: null
	});
	const wrTimers = new Set<ReturnType<typeof setTimeout>>();
	let wrWrongTimer: ReturnType<typeof setTimeout> | null = null;

	const active = $derived(
		PROTOTYPE_ITERATIONS.find((item) => item.key === iteration) ?? PROTOTYPE_ITERATIONS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/pattern', { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	const csDef = $derived(DEMO_ROWS[csRow] ?? DEMO_ROWS[0]);
	const mgDef = $derived(DEMO_ROWS[mgRow] ?? DEMO_ROWS[0]);
	const wrDef = $derived(DEMO_ROWS[wrRow] ?? DEMO_ROWS[0]);

	const csCraneLabel = $derived(
		csStage === 'reach'
			? 'reaching…'
			: csStage === 'lift'
				? 'lifting…'
				: csStage === 'travel'
					? 'carrying…'
					: csStage === 'drop'
						? 'lowering…'
						: csStage === 'landed'
							? 'dropped!'
							: csLanded
								? 'loaded'
								: 'idle'
	);
	const csPlatformLabel = $derived(
		csLanded
			? 'Cargo loaded! Pick the next crate.'
			: csSolved
				? 'Crane loading the crate…'
				: 'Tap the crate that comes next:'
	);

	const mgCraneLabel = $derived(
		mgStage === 'reach'
			? 'reaching…'
			: mgStage === 'lift'
				? 'lifting…'
				: mgStage === 'travel'
					? 'swinging…'
					: mgStage === 'drop'
						? 'lowering…'
						: mgStage === 'landed'
							? 'dropped!'
							: mgLanded
								? 'loaded'
								: 'idle'
	);
	const mgPlatformLabel = $derived(
		mgLanded
			? 'Cargo loaded! Pick the next crate.'
			: mgSolved
				? 'Magnet crane loading the crate…'
				: 'Tap the crate that comes next:'
	);
	const mgResultLabel = $derived(
		mgFinished
			? 'finished'
			: mgFeedback === 'wrong'
				? 'try again'
				: mgSolved
					? mgLanded
						? `loaded! next is ${colorLabel(mgDef.answer)}`
						: 'magnet carrying…'
					: 'tap the next crate'
	);

	const wrCraneLabel = $derived(
		wrStage === 'reach'
			? 'reaching…'
			: wrStage === 'lift'
				? 'lifting…'
				: wrStage === 'travel'
					? 'carrying…'
					: wrStage === 'drop'
						? 'lowering…'
						: wrStage === 'landed'
							? 'dropped!'
							: wrLanded
								? 'loaded'
								: 'idle'
	);
	const wrPlatformLabel = $derived(
		wrRolling
			? 'Whistle blown — rolling out!'
			: wrArriving
				? 'Next train rolling in…'
				: wrLanded
					? 'Cargo loaded! Blow the whistle to roll on.'
					: wrSolved
						? 'Crane loading the crate…'
						: 'Tap the crate that comes next:'
	);
	const wrTrainLabel = $derived(
		wrFinished ? 'departed' : wrRolling ? 'departing…' : wrArriving ? 'arriving…' : 'at platform'
	);
	const wrResultLabel = $derived(
		wrFinished
			? 'finished'
			: wrRolling
				? 'whistle blown — departing…'
				: wrArriving
					? 'next train arriving…'
					: wrSolved
						? wrLanded
							? `loaded! next is ${colorLabel(wrDef.answer)}`
							: 'crane loading…'
						: wrFeedback === 'wrong'
							? 'try again'
							: 'tap the next crate'
	);
	const wrActionsVisible = $derived(
		wrSolved && wrLanded && !wrBusy && !wrRolling && !wrArriving && !wrFinished
	);
	const wrCratesReady = $derived(!wrSolved && !wrBusy && !wrRolling && !wrArriving);

	function colorLabel(color: ColorId): string {
		return words(`color_${color}`);
	}

	function sequenceLabel(def: DemoRow, solved: boolean): string {
		const items = def.shown.map((color) => colorLabel(color));
		items.push(solved ? colorLabel(def.answer) : '?');
		return items.join(', ');
	}

	// ── A — Countryside station ──────────────────────────────────────────────
	function clearCsWrongTimer(): void {
		if (csWrongTimer) {
			clearTimeout(csWrongTimer);
			csWrongTimer = null;
		}
	}
	function clearCsCraneTimers(): void {
		for (const timer of csCraneTimers) clearTimeout(timer);
		csCraneTimers.clear();
	}
	function measureCsBase(): { sceneRect: DOMRect; railY: number } | null {
		const sceneEl = csScene;
		if (!sceneEl) return null;
		const sceneRect = sceneEl.getBoundingClientRect();
		const rail = sceneEl.querySelector<HTMLElement>('.crane-rail');
		if (!rail) return null;
		const railRect = rail.getBoundingClientRect();
		return { sceneRect, railY: Math.max(10, railRect.bottom - sceneRect.top - 2) };
	}
	function restCsCrane(): void {
		const base = measureCsBase();
		if (!base) return;
		csRailY = base.railY;
		csCrane = { x: Math.max(30, base.sceneRect.width - 46), depth: 16, held: null };
		csStage = 'idle';
	}
	$effect(() => {
		if (iteration !== 'A') return;
		const row = csRow;
		const deal = csDeal;
		const el = csScene;
		if (!el || row < 0 || deal < 0) return;
		void tick().then(() => {
			if (!alive || iteration !== 'A' || csBusy) return;
			restCsCrane();
		});
	});
	function startCs(): void {
		clearCsWrongTimer();
		clearCsCraneTimers();
		csRow = 0;
		csSolved = false;
		csLanded = false;
		csSelected = null;
		csFeedback = null;
		csWrong = null;
		csMisses = 0;
		csFinished = false;
		csBusy = false;
		csPicked = null;
		csStage = 'idle';
		csDeal += 1;
	}
	function nextCs(): void {
		if (!csSolved || !csLanded || csBusy) return;
		if (csRow + 1 >= TOTAL_ROWS) {
			clearCsCraneTimers();
			clearCsWrongTimer();
			csFinished = true;
			return;
		}
		clearCsCraneTimers();
		clearCsWrongTimer();
		csRow += 1;
		csSolved = false;
		csLanded = false;
		csSelected = null;
		csFeedback = null;
		csWrong = null;
		csMisses = 0;
		csBusy = false;
		csPicked = null;
		csStage = 'idle';
		csDeal += 1;
	}
	function answerCs(color: ColorId): void {
		if (csFinished || csSolved || csBusy) return;
		if (color !== csDef.answer) {
			csBusy = true;
			csFeedback = 'wrong';
			csWrong = color;
			csMisses += 1;
			clearCsWrongTimer();
			csWrongTimer = setTimeout(() => {
				csWrongTimer = null;
				if (!alive) return;
				csFeedback = null;
				csWrong = null;
				csBusy = false;
			}, WRONG_MS);
			return;
		}
		const sceneEl = csScene;
		const base = measureCsBase();
		const crateEl = sceneEl?.querySelector<HTMLElement>(`.cs-crate[data-color="${color}"]`);
		const slotEl = sceneEl?.querySelector<HTMLElement>('.cs-slot');
		if (!sceneEl || !base || !crateEl || !slotEl) {
			csSolved = true;
			csLanded = true;
			csSelected = color;
			csFeedback = 'correct';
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
		clearCsWrongTimer();
		clearCsCraneTimers();
		csBusy = true;
		csSolved = true;
		csLanded = false;
		csSelected = color;
		csFeedback = null;
		csWrong = null;
		csPicked = null;
		csRailY = railY;
		csStage = 'reach';
		csCrane = { x: crateX, depth: reachDepth, held: null };
		const schedule = (delay: number, fn: () => void) => {
			const timer = setTimeout(() => {
				csCraneTimers.delete(timer);
				if (!alive) return;
				fn();
			}, delay);
			csCraneTimers.add(timer);
		};
		schedule(290, () => {
			csStage = 'lift';
			csPicked = color;
			csCrane = { x: crateX, depth: 18, held: color };
		});
		schedule(540, () => {
			csStage = 'travel';
			csCrane = { x: slotX, depth: 18, held: color };
		});
		schedule(900, () => {
			csStage = 'drop';
			csCrane = { x: slotX, depth: dropDepth, held: color };
		});
		schedule(1190, () => {
			csStage = 'landed';
			csLanded = true;
			csPicked = null;
			csFeedback = 'correct';
			csCrane = { x: slotX, depth: 18, held: null };
		});
		schedule(1480, () => {
			csStage = 'idle';
			csBusy = false;
			csCrane = { x: restX, depth: 16, held: null };
		});
	}

	// ── B — Magnet crane ─────────────────────────────────────────────────────
	function clearMgWrongTimer(): void {
		if (mgWrongTimer) {
			clearTimeout(mgWrongTimer);
			mgWrongTimer = null;
		}
	}
	function clearMgTimers(): void {
		for (const timer of mgTimers) clearTimeout(timer);
		mgTimers.clear();
	}
	function scheduleMg(delay: number, fn: () => void): void {
		const timer = setTimeout(() => {
			mgTimers.delete(timer);
			if (!alive) return;
			fn();
		}, delay);
		mgTimers.add(timer);
	}
	function measureMgBase(): { sceneRect: DOMRect; railY: number } | null {
		const sceneEl = mgScene;
		if (!sceneEl) return null;
		const sceneRect = sceneEl.getBoundingClientRect();
		const rail = sceneEl.querySelector<HTMLElement>('.crane-rail');
		if (!rail) return null;
		const railRect = rail.getBoundingClientRect();
		return { sceneRect, railY: Math.max(10, railRect.bottom - sceneRect.top - 2) };
	}
	function restMgCrane(): void {
		const base = measureMgBase();
		if (!base) return;
		mgRailY = base.railY;
		mgCrane = { x: Math.max(30, base.sceneRect.width - 46), depth: 16, held: null };
		mgStage = 'idle';
	}
	$effect(() => {
		if (iteration !== 'B') return;
		const row = mgRow;
		const deal = mgDeal;
		const el = mgScene;
		if (!el || row < 0 || deal < 0) return;
		void tick().then(() => {
			if (!alive || iteration !== 'B' || mgBusy) return;
			restMgCrane();
		});
	});
	function startMg(): void {
		clearMgWrongTimer();
		clearMgTimers();
		mgRow = 0;
		mgStage = 'idle';
		mgSolved = false;
		mgLanded = false;
		mgSelected = null;
		mgWrong = null;
		mgFeedback = null;
		mgPicked = null;
		mgMisses = 0;
		mgFinished = false;
		mgBusy = false;
		mgDeal += 1;
	}
	function nextMg(): void {
		if (!mgSolved || !mgLanded || mgBusy) return;
		clearMgTimers();
		clearMgWrongTimer();
		if (mgRow + 1 >= TOTAL_ROWS) {
			mgFinished = true;
			return;
		}
		mgRow += 1;
		mgStage = 'idle';
		mgSolved = false;
		mgLanded = false;
		mgSelected = null;
		mgWrong = null;
		mgFeedback = null;
		mgPicked = null;
		mgMisses = 0;
		mgBusy = false;
		mgDeal += 1;
	}
	function answerMg(color: ColorId): void {
		if (mgFinished || mgSolved || mgBusy) return;
		if (color !== mgDef.answer) {
			mgBusy = true;
			mgFeedback = 'wrong';
			mgWrong = color;
			mgMisses += 1;
			clearMgWrongTimer();
			mgWrongTimer = setTimeout(() => {
				mgWrongTimer = null;
				if (!alive) return;
				mgFeedback = null;
				mgWrong = null;
				mgBusy = false;
			}, WRONG_MS);
			return;
		}
		const sceneEl = mgScene;
		const base = measureMgBase();
		const crateEl = sceneEl?.querySelector<HTMLElement>(`.mg-crate[data-color="${color}"]`);
		const slotEl = sceneEl?.querySelector<HTMLElement>('.mg-slot');
		if (!sceneEl || !base || !crateEl || !slotEl) {
			mgSolved = true;
			mgLanded = true;
			mgSelected = color;
			mgFeedback = 'correct';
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
		const crateLift = 35;
		const reachDepth = Math.max(8, crateCenterY - railY - crateLift);
		const dropDepth = Math.max(8, slotCenterY - railY - crateLift);
		clearMgWrongTimer();
		clearMgTimers();
		mgBusy = true;
		mgSolved = true;
		mgLanded = false;
		mgSelected = color;
		mgFeedback = null;
		mgWrong = null;
		mgPicked = null;
		mgRailY = railY;
		mgStage = 'reach';
		mgCrane = { x: crateX, depth: reachDepth, held: null };
		scheduleMg(260, () => {
			mgStage = 'lift';
			mgPicked = color;
			mgCrane = { x: crateX, depth: 20, held: color };
		});
		scheduleMg(440, () => {
			mgStage = 'travel';
			mgCrane = { x: slotX, depth: 20, held: color };
		});
		scheduleMg(900, () => {
			mgStage = 'drop';
			mgCrane = { x: slotX, depth: dropDepth, held: color };
		});
		scheduleMg(1120, () => {
			mgStage = 'landed';
			mgLanded = true;
			mgPicked = null;
			mgFeedback = 'correct';
			mgCrane = { x: slotX, depth: 20, held: null };
		});
		scheduleMg(1400, () => {
			mgStage = 'idle';
			mgBusy = false;
			mgCrane = { x: restX, depth: 16, held: null };
		});
	}

	// ── C — Whistle & roll ───────────────────────────────────────────────────
	function clearWrWrongTimer(): void {
		if (wrWrongTimer) {
			clearTimeout(wrWrongTimer);
			wrWrongTimer = null;
		}
	}
	function clearWrTimers(): void {
		for (const timer of wrTimers) clearTimeout(timer);
		wrTimers.clear();
	}
	function scheduleWr(delay: number, fn: () => void): void {
		const timer = setTimeout(() => {
			wrTimers.delete(timer);
			if (!alive) return;
			fn();
		}, delay);
		wrTimers.add(timer);
	}
	function measureWrBase(): { sceneRect: DOMRect; railY: number } | null {
		const sceneEl = wrScene;
		if (!sceneEl) return null;
		const sceneRect = sceneEl.getBoundingClientRect();
		const rail = sceneEl.querySelector<HTMLElement>('.crane-rail');
		if (!rail) return null;
		const railRect = rail.getBoundingClientRect();
		return { sceneRect, railY: Math.max(10, railRect.bottom - sceneRect.top - 2) };
	}
	function restWrCrane(): void {
		const base = measureWrBase();
		if (!base) return;
		wrRailY = base.railY;
		wrCrane = { x: Math.max(30, base.sceneRect.width - 46), depth: 16, held: null };
		wrStage = 'idle';
	}
	$effect(() => {
		if (iteration !== 'C') return;
		const row = wrRow;
		const deal = wrDeal;
		const el = wrScene;
		if (!el || row < 0 || deal < 0) return;
		void tick().then(() => {
			if (!alive || iteration !== 'C' || wrBusy) return;
			restWrCrane();
		});
	});
	function startWr(): void {
		clearWrWrongTimer();
		clearWrTimers();
		wrRow = 0;
		wrStage = 'idle';
		wrSolved = false;
		wrLanded = false;
		wrSelected = null;
		wrWrong = null;
		wrFeedback = null;
		wrPicked = null;
		wrMisses = 0;
		wrFinished = false;
		wrBusy = false;
		wrRolling = false;
		wrArriving = false;
		wrDeal += 1;
	}
	function nextWr(): void {
		if (!wrSolved || !wrLanded || wrBusy || wrRolling || wrArriving) return;
		clearWrTimers();
		clearWrWrongTimer();
		wrFeedback = 'correct';
		wrRolling = true;
		scheduleWr(360, () => {
			if (wrRow + 1 >= TOTAL_ROWS) {
				wrRolling = false;
				wrFinished = true;
				return;
			}
			wrRow += 1;
			wrStage = 'idle';
			wrSolved = false;
			wrLanded = false;
			wrSelected = null;
			wrWrong = null;
			wrFeedback = null;
			wrPicked = null;
			wrMisses = 0;
			wrBusy = false;
			wrDeal += 1;
			wrRolling = false;
			wrArriving = true;
			scheduleWr(430, () => {
				wrArriving = false;
			});
		});
	}
	function answerWr(color: ColorId): void {
		if (wrFinished || wrSolved || wrBusy || wrRolling || wrArriving) return;
		if (color !== wrDef.answer) {
			wrBusy = true;
			wrFeedback = 'wrong';
			wrWrong = color;
			wrMisses += 1;
			clearWrWrongTimer();
			wrWrongTimer = setTimeout(() => {
				wrWrongTimer = null;
				if (!alive) return;
				wrFeedback = null;
				wrWrong = null;
				wrBusy = false;
			}, WRONG_MS);
			return;
		}
		const sceneEl = wrScene;
		const base = measureWrBase();
		const crateEl = sceneEl?.querySelector<HTMLElement>(`.wr-crate[data-color="${color}"]`);
		const slotEl = sceneEl?.querySelector<HTMLElement>('.wr-slot');
		if (!sceneEl || !base || !crateEl || !slotEl) {
			wrSolved = true;
			wrLanded = true;
			wrSelected = color;
			wrFeedback = 'correct';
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
		clearWrWrongTimer();
		clearWrTimers();
		wrBusy = true;
		wrSolved = true;
		wrLanded = false;
		wrSelected = color;
		wrFeedback = null;
		wrWrong = null;
		wrPicked = null;
		wrRailY = railY;
		wrStage = 'reach';
		wrCrane = { x: crateX, depth: reachDepth, held: null };
		scheduleWr(240, () => {
			wrStage = 'lift';
			wrPicked = color;
			wrCrane = { x: crateX, depth: 18, held: color };
		});
		scheduleWr(440, () => {
			wrStage = 'travel';
			wrCrane = { x: slotX, depth: 18, held: color };
		});
		scheduleWr(720, () => {
			wrStage = 'drop';
			wrCrane = { x: slotX, depth: dropDepth, held: color };
		});
		scheduleWr(940, () => {
			wrStage = 'landed';
			wrLanded = true;
			wrPicked = null;
			wrFeedback = 'correct';
			wrCrane = { x: slotX, depth: 18, held: null };
		});
		scheduleWr(1380, () => {
			wrStage = 'idle';
			wrBusy = false;
			wrCrane = { x: restX, depth: 16, held: null };
		});
	}

	function resetCurrent(): void {
		if (iteration === 'A') startCs();
		else if (iteration === 'B') startMg();
		else startWr();
	}

	onDestroy(() => {
		alive = false;
		clearCsWrongTimer();
		clearCsCraneTimers();
		clearMgWrongTimer();
		clearMgTimers();
		clearWrWrongTimer();
		clearWrTimers();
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

{#snippet craneRig(
	rig: { x: number; depth: number; held: ColorId | null },
	tool: 'claw' | 'magnet',
	bell = false,
	swing = false
)}
	<span class="crane-rail" aria-hidden="true"></span>
	<span class="crane-post l" aria-hidden="true"></span>
	<span class="crane-post r" aria-hidden="true"></span>
	<span
		class="crane-rig"
		class:mg-rig={tool === 'magnet'}
		class:swing={tool === 'magnet' && swing}
		class:grabbing={tool === 'magnet' && (mgStage === 'reach' || mgStage === 'lift')}
		style={`transform: translateX(${rig.x}px); --drop: ${rig.depth}px;`}
		aria-hidden="true"
	>
		<span class="crane-trolley"></span>
		{#if bell}<span class="cs-bell"></span>{/if}
		{#if tool === 'magnet'}
			<span class="mg-swing">
				<span class="crane-cable"></span>
				<span class="mg-pulse"></span>
				<span class="mg-magnet"></span>
				{#if rig.held}
					<span class="crane-held mg-held">
						<span class="crane-held-sticker">
							<ShapeArt shape={PATTERN_STICKER_SHAPE} color={rig.held} i={0} />
						</span>
					</span>
				{/if}
			</span>
		{:else}
			<span class="crane-cable"></span>
			<span class="crane-grabber"></span>
			{#if rig.held}
				<span class="crane-held">
					<span class="crane-held-sticker">
						<ShapeArt shape={PATTERN_STICKER_SHAPE} color={rig.held} i={0} />
					</span>
				</span>
			{/if}
		{/if}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — What comes next? redesign round 4 (Golden meadow refinements)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.pat_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 4 · not shipped</span>
	<h1>Golden meadow — 3 refinements</h1>
	<p>
		Learning goal: <strong>Colors in a row. Tap the color that comes next.</strong> You picked
		<strong>Golden meadow</strong>
		from round 3 and asked to iterate again. Three fresh interaction + sticker/UI variations on the same
		three demo rows (ABAB 2 choices, ABC 3 choices, AABB 6 shown / 3 choices), with the generated realistic
		circle shape stickers (same shape per row so color is the only thing that changes):
		<strong>A Golden meadow</strong>
		(richer storybook meadow with station sign, hut, trees, picket fence, butterflies, clasped crates
		and a brass crane bell that rings on landing), <strong>B Magnet crane</strong> (brass horseshoe
		magnet that pulls the crate up and swings it across the meadow with a bouncier landing),
		<strong>C Whistle &amp; roll</strong>
		(after loading, press the whistle button so the train rolls out and the next row rolls in). Play all
		three rows in each, then choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Golden meadow refinements">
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
					<h2>Golden meadow complete!</h2>
					<p>All {TOTAL_ROWS} color rows are loaded on the golden meadow train.</p>
					<button class="btn" type="button" onclick={startCs}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Row {csRow + 1} of {TOTAL_ROWS} · {csDef.tag}</p>
				<h2 class="proto-title">{m.pat_prompt()}</h2>
				<p class="proto-sub">
					Tap the crate that comes next. The teal-and-brass gantry crane reaches down, lifts the
					right crate, carries it over and lowers it into the empty car with sparkles while the
					brass bell rings — mismatched crates wobble and stay put.
				</p>

				<div class="cs-stage">
					<div
						class="train-scene cs-scene"
						class:solved={csLanded}
						bind:this={csScene}
						style={`--rail-y: ${csRailY}px;`}
					>
						<span class="cs-sun" aria-hidden="true"></span>
						<span class="cs-cloud c1" aria-hidden="true"></span>
						<span class="cs-cloud c2" aria-hidden="true"></span>
						<span class="cs-cloud c3" aria-hidden="true"></span>
						<span class="cs-hills" aria-hidden="true"></span>
						<span class="cs-hut" aria-hidden="true"></span>
						<span class="cs-tree t1" aria-hidden="true"></span>
						<span class="cs-tree t2" aria-hidden="true"></span>
						<span class="cs-tree t3" aria-hidden="true"></span>
						<span class="cs-fence" aria-hidden="true"></span>
						<span class="cs-sign" aria-hidden="true">MEADOW</span>
						<i class="cs-butterfly b1" aria-hidden="true"></i>
						<i class="cs-butterfly b2" aria-hidden="true"></i>
						<i class="cs-flower f1" aria-hidden="true"></i>
						<i class="cs-flower f2" aria-hidden="true"></i>
						<i class="cs-flower f3" aria-hidden="true"></i>
						<i class="cs-flower f4" aria-hidden="true"></i>
						<i class="cs-flower f5" aria-hidden="true"></i>
						<i class="cs-flower f6" aria-hidden="true"></i>

						{@render craneRig(csCrane, 'claw', true, false)}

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
							<span class="tray-label">{csPlatformLabel}</span>
							<div class="cs-crates" role="group" aria-label="Crates">
								{#each csDef.options as color, i (color)}
									<button
										class="crate-btn cs-crate"
										class:picked={csPicked === color}
										class:chosen={csSolved && csLanded && csSelected === color}
										class:dim={csSolved && csLanded && csSelected !== color}
										class:wrong={csFeedback === 'wrong' && csWrong === color}
										type="button"
										data-color={color}
										disabled={csSolved || csBusy}
										aria-label={colorLabel(color)}
										onclick={() => answerCs(color)}
									>
										<span class="crate-sticker">
											<ShapeArt
												shape={PATTERN_STICKER_SHAPE}
												{color}
												happy={csSolved && csLanded && csSelected === color}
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
					class:good={csFeedback === 'correct'}
					class:retry={csFeedback === 'wrong'}
					aria-live="polite"
				>
					{csFeedback === 'correct' ? m.correctTap() : csFeedback === 'wrong' ? m.tryAgain() : ''}
				</p>
				{#if csSolved && csLanded && !csBusy}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextCs}>
							{csRow + 1 >= TOTAL_ROWS ? 'Finish puzzles' : 'Next puzzle'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if iteration === 'B'}
			{#if mgFinished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Magnet crane complete!</h2>
					<p>All {TOTAL_ROWS} color rows are loaded on the magnet crane train.</p>
					<button class="btn" type="button" onclick={startMg}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Row {mgRow + 1} of {TOTAL_ROWS} · {mgDef.tag}</p>
				<h2 class="proto-title">{m.pat_prompt()}</h2>
				<p class="proto-sub">
					Tap the crate that comes next. The brass magnet pulls it up, swings it across the meadow
					and lowers it into the empty car with a soft bounce and sparkles — mismatched crates only
					wobble and stay put.
				</p>

				<div class="mg-stage">
					<div
						class="train-scene mg-scene"
						class:solved={mgLanded}
						bind:this={mgScene}
						style={`--rail-y: ${mgRailY}px;`}
					>
						<span class="mg-sun" aria-hidden="true"></span>
						<span class="mg-cloud c1" aria-hidden="true"></span>
						<span class="mg-cloud c2" aria-hidden="true"></span>
						<span class="mg-hills" aria-hidden="true"></span>
						<span class="mg-tree t1" aria-hidden="true"></span>
						<span class="mg-tree t2" aria-hidden="true"></span>
						<i class="mg-flower f1" aria-hidden="true"></i>
						<i class="mg-flower f2" aria-hidden="true"></i>

						{@render craneRig(mgCrane, 'magnet', false, mgStage === 'travel')}

						<div class="train-row mg-row" role="img" aria-label={sequenceLabel(mgDef, mgLanded)}>
							{@render engine()}
							{#each mgDef.shown as color, index (mgDeal * 10 + index)}
								<span class="train-car">
									<span class="car-load">
										<ShapeArt shape={PATTERN_STICKER_SHAPE} {color} i={index} />
									</span>
									<i class="car-wheel w1"></i>
									<i class="car-wheel w2"></i>
								</span>
							{/each}
							<span class="train-car train-slot mg-slot" class:filled={mgLanded} data-slot="answer">
								{#if mgLanded}
									<span class="car-load slot-pop">
										<ShapeArt
											shape={PATTERN_STICKER_SHAPE}
											color={mgDef.answer}
											happy={true}
											i={mgDef.shown.length}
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

						<div class="mg-platform">
							<span class="tray-label">{mgPlatformLabel}</span>
							<div class="mg-crates" role="group" aria-label="Crates">
								{#each mgDef.options as color, i (color)}
									<button
										class="crate-btn mg-crate"
										class:picked={mgPicked === color}
										class:chosen={mgSolved && mgLanded && mgSelected === color}
										class:dim={mgSolved && mgLanded && mgSelected !== color}
										class:wrong={mgFeedback === 'wrong' && mgWrong === color}
										type="button"
										data-color={color}
										disabled={mgSolved || mgBusy}
										aria-label={colorLabel(color)}
										onclick={() => answerMg(color)}
									>
										<span class="crate-sticker">
											<ShapeArt
												shape={PATTERN_STICKER_SHAPE}
												{color}
												happy={mgSolved && mgLanded && mgSelected === color}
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
					class:good={mgFeedback === 'correct'}
					class:retry={mgFeedback === 'wrong'}
					aria-live="polite"
				>
					{mgFeedback === 'correct' ? m.correctTap() : mgFeedback === 'wrong' ? m.tryAgain() : ''}
				</p>
				{#if mgSolved && mgLanded && !mgBusy}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextMg}>
							{mgRow + 1 >= TOTAL_ROWS ? 'Finish puzzles' : 'Next puzzle'}
						</button>
					</div>
				{/if}
			{/if}
		{:else}
			{#if wrFinished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Whistle &amp; roll complete!</h2>
					<p>All {TOTAL_ROWS} color rows are loaded on the whistle train.</p>
					<button class="btn" type="button" onclick={startWr}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Row {wrRow + 1} of {TOTAL_ROWS} · {wrDef.tag}</p>
				<h2 class="proto-title">{m.pat_prompt()}</h2>
				<p class="proto-sub">
					Tap the crate that comes next, let the crane load it, then blow the whistle to roll the
					loaded train away and bring the next row in.
				</p>

				<div class="wr-stage">
					<div
						class="train-scene wr-scene"
						class:solved={wrLanded}
						bind:this={wrScene}
						style={`--rail-y: ${wrRailY}px;`}
					>
						<span class="wr-sun" aria-hidden="true"></span>
						<span class="wr-cloud c1" aria-hidden="true"></span>
						<span class="wr-cloud c2" aria-hidden="true"></span>
						<span class="wr-hills" aria-hidden="true"></span>
						<span class="wr-station" aria-hidden="true"></span>
						<i class="wr-tree t1" aria-hidden="true"></i>
						<i class="wr-tree t2" aria-hidden="true"></i>

						{@render craneRig(wrCrane, 'claw', true, false)}

						<div
							class="train-row wr-row"
							class:wr-depart={wrRolling}
							class:wr-arrive={wrArriving}
							role="img"
							aria-label={sequenceLabel(wrDef, wrLanded)}
						>
							{@render engine()}
							{#each wrDef.shown as color, index (wrDeal * 10 + index)}
								<span class="train-car">
									<span class="car-load">
										<ShapeArt shape={PATTERN_STICKER_SHAPE} {color} i={index} />
									</span>
									<i class="car-wheel w1"></i>
									<i class="car-wheel w2"></i>
								</span>
							{/each}
							<span class="train-car train-slot wr-slot" class:filled={wrLanded} data-slot="answer">
								{#if wrLanded}
									<span class="car-load slot-pop">
										<ShapeArt
											shape={PATTERN_STICKER_SHAPE}
											color={wrDef.answer}
											happy={true}
											i={wrDef.shown.length}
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

						<div class="wr-platform" class:waiting={wrRolling || wrArriving}>
							<span class="tray-label">{wrPlatformLabel}</span>
							<span class="wr-clock" aria-hidden="true"><span class="wr-clock-hand"></span></span>
							<span class="wr-lamp" aria-hidden="true"></span>
							<div class="wr-crates" role="group" aria-label="Crates">
								{#each wrDef.options as color, i (color)}
									<button
										class="crate-btn wr-crate"
										class:picked={wrPicked === color}
										class:chosen={wrSolved && wrLanded && wrSelected === color}
										class:dim={wrSolved && wrLanded && wrSelected !== color}
										class:wrong={wrFeedback === 'wrong' && wrWrong === color}
										type="button"
										data-color={color}
										disabled={!wrCratesReady}
										aria-label={colorLabel(color)}
										onclick={() => answerWr(color)}
									>
										<span class="crate-sticker">
											<ShapeArt
												shape={PATTERN_STICKER_SHAPE}
												{color}
												happy={wrSolved && wrLanded && wrSelected === color}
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
					class:good={wrFeedback === 'correct'}
					class:retry={wrFeedback === 'wrong'}
					aria-live="polite"
				>
					{wrFeedback === 'correct' ? m.correctTap() : wrFeedback === 'wrong' ? m.tryAgain() : ''}
				</p>
				{#if wrActionsVisible}
					<div class="proto-actions">
						<button class="btn wr-whistle-btn" type="button" data-action="whistle" onclick={nextWr}>
							<span class="wr-whistle-ico" aria-hidden="true"></span>
							{wrRow + 1 >= TOTAL_ROWS ? 'Finish puzzles' : 'Next puzzle'}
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
					<dt>Crane</dt>
					<dd>{csCraneLabel}</dd>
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
									? `loaded! next is ${colorLabel(csDef.answer)}`
									: 'crane loading…'
								: csFeedback === 'wrong'
									? 'try again'
									: 'tap the next crate'}
					</dd>
				</div>
			</dl>
		{:else if iteration === 'B'}
			<dl class="proto-state">
				<div>
					<dt>Row</dt>
					<dd>{mgFinished ? 'done' : `${mgRow + 1} of ${TOTAL_ROWS} · ${mgDef.tag}`}</dd>
				</div>
				<div>
					<dt>Sequence</dt>
					<dd>{sequenceLabel(mgDef, mgLanded)}</dd>
				</div>
				<div>
					<dt>Next slot</dt>
					<dd>{mgLanded ? colorLabel(mgDef.answer) : '?'}</dd>
				</div>
				<div>
					<dt>Crane</dt>
					<dd>{mgCraneLabel}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{mgMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>{mgResultLabel}</dd>
				</div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div>
					<dt>Row</dt>
					<dd>{wrFinished ? 'done' : `${wrRow + 1} of ${TOTAL_ROWS} · ${wrDef.tag}`}</dd>
				</div>
				<div>
					<dt>Sequence</dt>
					<dd>{sequenceLabel(wrDef, wrLanded)}</dd>
				</div>
				<div>
					<dt>Next slot</dt>
					<dd>{wrLanded ? colorLabel(wrDef.answer) : '?'}</dd>
				</div>
				<div>
					<dt>Crane</dt>
					<dd>{wrCraneLabel}</dd>
				</div>
				<div>
					<dt>Train</dt>
					<dd>{wrTrainLabel}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{wrMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>{wrResultLabel}</dd>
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
		transition:
			background 0.25s ease,
			box-shadow 0.25s ease;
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

	/* ── Shared gantry crane ───────────────────────────────────────────────── */
	.crane-rail {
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
	.crane-rail::before,
	.crane-rail::after {
		content: '';
		position: absolute;
		top: -0.22rem;
		width: 0.34rem;
		height: 0.86rem;
		border-radius: 0.14rem;
		background: #5f7384;
		border: 2px solid #43525f;
	}
	.crane-rail::before {
		left: -0.05rem;
	}
	.crane-rail::after {
		right: -0.05rem;
	}
	.crane-post {
		position: absolute;
		top: 1.05rem;
		bottom: 0.5rem;
		z-index: 0;
		width: 0.34rem;
		border-radius: 0.15rem;
		border: 2px solid #4a5a68;
		background: linear-gradient(90deg, #8fa1af, #5f7384);
	}
	.crane-post.l {
		left: 0.62rem;
	}
	.crane-post.r {
		right: 0.62rem;
	}
	.crane-rig {
		position: absolute;
		left: 0;
		top: var(--rail-y, 30px);
		z-index: 6;
		width: 0;
		height: 0;
		pointer-events: none;
		transition: transform 0.3s cubic-bezier(0.3, 0.8, 0.5, 1);
	}
	.crane-trolley {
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
	.crane-trolley::before,
	.crane-trolley::after {
		content: '';
		position: absolute;
		top: 0.36rem;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #4a5865;
		border: 1.5px solid #2c353d;
	}
	.crane-trolley::before {
		left: 0.16rem;
	}
	.crane-trolley::after {
		right: 0.16rem;
	}
	.crane-cable {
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
	.crane-grabber {
		position: absolute;
		left: 0;
		top: calc(0.2rem + var(--drop, 16px));
		z-index: 2;
		width: 1.4rem;
		height: 0.86rem;
		transform: translateX(-50%);
		transition: top 0.26s ease;
	}
	.crane-grabber::before,
	.crane-grabber::after {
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
	.crane-grabber::before {
		left: 0;
		rotate: 12deg;
	}
	.crane-grabber::after {
		right: 0;
		rotate: -12deg;
	}
	.crane-held {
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
	.crane-held-sticker {
		display: block;
		width: 82%;
		aspect-ratio: 1;
	}
	.crane-held-sticker :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	/* ── Shared crate option buttons ───────────────────────────────────────── */
	.crate-btn {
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
	.crate-btn:hover:not(:disabled) {
		transform: translateY(-2px);
	}
	.crate-btn::before {
		content: '';
		position: absolute;
		inset: 0.16rem;
		border-radius: 0.35rem;
		border: 2px solid rgba(96, 62, 30, 0.18);
		pointer-events: none;
	}
	.crate-btn .crate-sticker {
		position: relative;
		z-index: 1;
		display: block;
		width: 2.55rem;
		aspect-ratio: 1;
		transition: opacity 0.15s ease;
	}
	.crate-sticker :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.crate-btn.picked {
		border-style: dashed;
		background: rgba(255, 253, 247, 0.35);
		box-shadow: none;
	}
	.crate-btn.picked .crate-sticker {
		opacity: 0;
	}
	.crate-btn.chosen {
		border-color: #6cab6f;
		background: linear-gradient(180deg, #fff8e6, #f2e0bd);
		box-shadow:
			0 0 0 3px rgba(93, 168, 95, 0.25),
			0 4px 0 rgba(96, 62, 30, 0.18);
	}
	.crate-btn.chosen .crate-sticker {
		opacity: 1;
	}
	.crate-btn.dim {
		opacity: 0.36;
	}
	.crate-btn.wrong {
		border-color: var(--coral);
		background: #fde8e5;
		animation: proto-shake 0.45s ease;
	}
	.crate-btn:disabled {
		cursor: default;
	}

	/* ── A — Countryside station ───────────────────────────────────────────── */
	.cs-stage {
		max-width: 26.5rem;
		margin: 0.45rem auto 0;
	}
	.cs-scene {
		position: relative;
		overflow: hidden;
		padding: 2.55rem 0.75rem 0.8rem;
		border-radius: 1.5rem;
		border: 3px solid #eed9a8;
		background: linear-gradient(
			180deg,
			#ffe7b2 0%,
			#fff5dd 32%,
			#f5f3d4 48%,
			#c3e193 62%,
			#84bf6f 100%
		);
		box-shadow:
			0 6px 0 rgba(120, 86, 40, 0.12),
			0 12px 20px rgba(120, 86, 40, 0.12);
	}
	.cs-sun {
		position: absolute;
		top: 1.22rem;
		left: 1.32rem;
		z-index: 0;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 38%, #fff9d4, #ffd95e 58%, #f4b83a);
		box-shadow:
			0 0 0 0.34rem rgba(255, 221, 112, 0.32),
			0 0 0 0.7rem rgba(255, 224, 130, 0.16),
			0 0 1.1rem rgba(255, 208, 84, 0.55);
	}
	.cs-cloud {
		position: absolute;
		z-index: 0;
		width: 2.5rem;
		height: 0.76rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.92);
		box-shadow: 0 0.38rem 0 -0.05rem rgba(255, 255, 255, 0.92);
		animation: cloud-drift 9s ease-in-out infinite alternate;
	}
	.cs-cloud::before {
		content: '';
		position: absolute;
		left: 0.45rem;
		top: -0.5rem;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.94);
	}
	.cs-cloud::after {
		content: '';
		position: absolute;
		right: 0.45rem;
		top: -0.36rem;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.94);
	}
	.cs-cloud.c1 {
		top: 1.25rem;
		right: 16%;
	}
	.cs-cloud.c2 {
		top: 1.78rem;
		right: 3%;
		scale: 0.62;
		opacity: 0.82;
		animation-delay: -3.5s;
	}
	.cs-cloud.c3 {
		top: 1.86rem;
		left: 26%;
		scale: 0.46;
		opacity: 0.68;
		animation-delay: -6s;
	}
	.cs-hills {
		position: absolute;
		left: -4%;
		right: -4%;
		bottom: -0.5rem;
		height: 48%;
		z-index: 0;
		background:
			radial-gradient(95% 120% at 20% 100%, #c9e69f 0 70%, transparent 71%),
			radial-gradient(85% 115% at 78% 100%, #aadb8c 0 70%, transparent 71%),
			linear-gradient(180deg, #bfe59a, #92c977);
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
	.cs-scene .crane-rail {
		border-color: #2f7a80;
		background: repeating-linear-gradient(90deg, #7fc3c0 0 0.8rem, #5fa9ab 0.8rem 1.6rem);
	}
	.cs-scene .crane-rail::before,
	.cs-scene .crane-rail::after {
		background: #e3ad4a;
		border-color: #a97416;
	}
	.cs-scene .crane-post {
		border-color: #3f6f72;
		background: linear-gradient(90deg, #8cc7c3, #5b9ea0);
	}
	.cs-scene .crane-trolley {
		border-color: #a97416;
		background: linear-gradient(180deg, #ffe08a, #e6b04a);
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
	.tray-label {
		display: block;
		text-align: center;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: #8a7356;
		margin-bottom: 0.42rem;
	}
	.cs-crates,
	.mg-crates,
	.wr-crates {
		display: flex;
		justify-content: center;
		gap: 0.95rem;
		flex-wrap: wrap;
	}

	/* ── A — Golden meadow extras ──────────────────────────────────────────── */
	.cs-hut {
		position: absolute;
		left: 0.8rem;
		top: 3.2rem;
		z-index: 0;
		width: 2.3rem;
		height: 1.5rem;
		border-radius: 0.16rem;
		border: 2px solid #cfa878;
		background:
			linear-gradient(180deg, transparent 0 46%, #b17f5b 46% 100%) 0.32rem 50% / 0.4rem 0.92rem
				no-repeat,
			linear-gradient(180deg, #fff6e2, #f0dcb8);
		box-shadow: 0 2px 0 rgba(96, 62, 30, 0.12);
	}
	.cs-hut::before {
		content: '';
		position: absolute;
		left: -0.34rem;
		right: -0.34rem;
		top: -0.58rem;
		height: 0.66rem;
		background: linear-gradient(180deg, #e08a5f, #c96f48);
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
	}
	.cs-hut::after {
		content: '';
		position: absolute;
		right: 0.34rem;
		top: 0.36rem;
		width: 0.44rem;
		height: 0.42rem;
		border-radius: 0.06rem;
		border: 1.5px solid #a9745a;
		background: #cdeaf8;
	}
	.cs-tree {
		position: absolute;
		z-index: 0;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 32%, #8ecb7d, #5ba268 72%);
		box-shadow: inset -0.18rem -0.2rem 0 rgba(38, 92, 62, 0.2);
	}
	.cs-tree::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.32rem;
		width: 0.2rem;
		height: 0.4rem;
		transform: translateX(-50%);
		border-radius: 0 0 0.1rem 0.1rem;
		background: #8a5f34;
	}
	.cs-tree.t1 {
		left: 3.1rem;
		top: 2.95rem;
		scale: 0.8;
	}
	.cs-tree.t2 {
		right: 0.6rem;
		top: 3.05rem;
	}
	.cs-tree.t3 {
		right: 1.85rem;
		top: 3.45rem;
		scale: 0.68;
	}
	.cs-fence {
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		top: 2.12rem;
		height: 0.62rem;
		z-index: 0;
		background:
			linear-gradient(
				180deg,
				transparent 0 0.24rem,
				rgba(255, 253, 247, 0.95) 0.24rem 0.36rem,
				transparent 0.36rem
			),
			repeating-linear-gradient(90deg, #fffdf7 0 0.18rem, transparent 0.18rem 0.46rem);
		border-radius: 0.1rem;
		opacity: 0.92;
	}
	.cs-sign {
		position: absolute;
		left: 2.9rem;
		top: 1.28rem;
		z-index: 3;
		padding: 0.14rem 0.42rem;
		border-radius: 0.3rem;
		border: 2px solid #a97448;
		background: linear-gradient(180deg, #fff6dd, #f3ddb2);
		box-shadow: 0 2px 0 rgba(96, 62, 30, 0.18);
		font-size: 0.46rem;
		font-weight: 800;
		letter-spacing: 0.09em;
		line-height: 1.2;
		color: #6d4a2f;
	}
	.cs-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.5rem;
		height: 0.36rem;
		pointer-events: none;
	}
	.cs-butterfly::before,
	.cs-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.25rem;
		height: 0.3rem;
		border-radius: 0.16rem 0.16rem 0.1rem 0.1rem;
		background: #ffcf5c;
		border: 1.5px solid #c98a2a;
	}
	.cs-butterfly::before {
		left: 0;
		transform-origin: 100% 50%;
		animation: butterfly-flutter 0.42s ease-in-out infinite alternate;
	}
	.cs-butterfly::after {
		right: 0;
		background: #ffb35c;
		transform-origin: 0 50%;
		animation: butterfly-flutter 0.42s ease-in-out infinite alternate-reverse;
	}
	.cs-butterfly.b1 {
		left: 3.6rem;
		top: 2.4rem;
		animation: butterfly-drift 6s ease-in-out infinite alternate;
	}
	.cs-butterfly.b2 {
		right: 3.4rem;
		top: 2.75rem;
		scale: 0.8;
		animation: butterfly-drift 7.2s ease-in-out -2s infinite alternate-reverse;
	}
	.cs-flower.f5 {
		left: 2.25rem;
		bottom: 4.5rem;
		scale: 0.62;
	}
	.cs-flower.f6 {
		right: 2.25rem;
		bottom: 4.5rem;
		scale: 0.62;
	}
	.cs-bell {
		position: absolute;
		left: 0.52rem;
		top: 0.18rem;
		z-index: 3;
		width: 0.46rem;
		height: 0.46rem;
		border-radius: 50% 50% 42% 42%;
		border: 1.5px solid #a97416;
		background: radial-gradient(circle at 36% 30%, #fff1b8, #f3c04f 58%, #cf9a2c);
		transform-origin: 50% 0;
	}
	.cs-bell::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.1rem;
		width: 0.14rem;
		height: 0.14rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #8a6421;
	}
	.train-scene.solved .cs-bell {
		animation: bell-ring 0.55s ease-in-out 2;
	}
	.cs-crate::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0.22rem;
		width: 0.5rem;
		height: 0.16rem;
		transform: translateX(-50%);
		border-radius: 0.08rem;
		background: linear-gradient(180deg, #ffe08a, #d9a13a);
		border: 1px solid #a97416;
	}

	/* ── B — Magnet crane ──────────────────────────────────────────────────── */
	.mg-stage {
		max-width: 26.5rem;
		margin: 0.45rem auto 0;
	}
	.mg-scene {
		position: relative;
		overflow: hidden;
		padding: 2.55rem 0.75rem 0.8rem;
		border-radius: 1.5rem;
		border: 3px solid #c5e3ec;
		background: linear-gradient(
			180deg,
			#c3e9ff 0%,
			#ecf8ff 32%,
			#f7fbea 48%,
			#b7de99 62%,
			#7fbd72 100%
		);
		box-shadow:
			0 6px 0 rgba(52, 84, 96, 0.1),
			0 12px 20px rgba(52, 84, 96, 0.12);
	}
	.mg-sun {
		position: absolute;
		top: 1.24rem;
		left: 0.9rem;
		z-index: 0;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 38%, #fff9d4, #ffe06a 60%, #f5c33c);
		box-shadow: 0 0 0 0.3rem rgba(255, 224, 106, 0.26);
	}
	.mg-cloud {
		position: absolute;
		z-index: 0;
		width: 2.4rem;
		height: 0.72rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.94);
		box-shadow: 0 0.36rem 0 -0.05rem rgba(255, 255, 255, 0.94);
		animation: cloud-drift 8s ease-in-out infinite alternate;
	}
	.mg-cloud::before {
		content: '';
		position: absolute;
		left: 0.42rem;
		top: -0.48rem;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.95);
	}
	.mg-cloud::after {
		content: '';
		position: absolute;
		right: 0.44rem;
		top: -0.34rem;
		width: 0.86rem;
		height: 0.86rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.95);
	}
	.mg-cloud.c1 {
		top: 1.22rem;
		right: 18%;
	}
	.mg-cloud.c2 {
		top: 1.8rem;
		right: 4%;
		scale: 0.6;
		opacity: 0.82;
		animation-delay: -3s;
	}
	.mg-hills {
		position: absolute;
		left: -4%;
		right: -4%;
		bottom: -0.5rem;
		height: 48%;
		z-index: 0;
		background:
			radial-gradient(95% 120% at 20% 100%, #b4e0a4 0 70%, transparent 71%),
			radial-gradient(85% 115% at 78% 100%, #9cd494 0 70%, transparent 71%),
			linear-gradient(180deg, #b0de9f, #86c57d);
	}
	.mg-tree {
		position: absolute;
		z-index: 0;
		width: 1.2rem;
		height: 1.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 32%, #9fd6a4, #62ab7e 72%);
		box-shadow: inset -0.18rem -0.2rem 0 rgba(38, 92, 70, 0.2);
	}
	.mg-tree::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.34rem;
		width: 0.2rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 0 0 0.1rem 0.1rem;
		background: #7c5a38;
	}
	.mg-tree.t1 {
		left: 2.85rem;
		top: 2.95rem;
		scale: 0.82;
	}
	.mg-tree.t2 {
		right: 0.7rem;
		top: 3.05rem;
	}
	.mg-flower {
		position: absolute;
		z-index: 2;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd75e 0 30%, #fffdf7 33% 62%, transparent 65%);
		box-shadow: 0 0 0 1px rgba(214, 160, 90, 0.25);
	}
	.mg-flower.f1 {
		left: 0.8rem;
		bottom: 4.35rem;
	}
	.mg-flower.f2 {
		right: 0.8rem;
		bottom: 4.35rem;
		scale: 0.8;
	}
	.mg-scene .crane-rail {
		border-color: #5a6e7c;
		background: repeating-linear-gradient(90deg, #c9d6df 0 0.8rem, #b1c2cd 0.8rem 1.6rem);
	}
	.mg-scene .crane-rail::before,
	.mg-scene .crane-rail::after {
		background: #f2b23c;
		border-color: #a97416;
	}
	.mg-scene .crane-post {
		border-color: #48697c;
		background: linear-gradient(90deg, #9fb9c8, #6c8c9e);
	}
	.mg-scene .crane-trolley {
		border-color: #b25c22;
		background: linear-gradient(180deg, #ffb168, #e88a3a);
	}
	.mg-platform {
		position: relative;
		z-index: 1;
		margin-top: 0.55rem;
		padding: 0.5rem 0.65rem 0.72rem;
		border-radius: 1.05rem;
		border: 2px solid #b9cad4;
		background: linear-gradient(180deg, rgba(250, 253, 255, 0.92), rgba(235, 243, 247, 0.94));
		box-shadow: 0 4px 0 rgba(48, 76, 92, 0.12);
	}
	.mg-platform .tray-label {
		color: #5c7382;
	}
	.mg-crate::after {
		content: '';
		position: absolute;
		right: 0.2rem;
		top: 0.2rem;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 0.08rem;
		border: 1.5px solid #7f95a3;
		background: linear-gradient(135deg, #eef3f6, #b8c8d2);
		box-shadow: -0.02rem 0.02rem 0 rgba(50, 70, 84, 0.25);
	}
	.mg-rig .mg-swing {
		position: absolute;
		left: 0;
		top: 0;
		width: 0;
		height: 0;
		transform-origin: 0 0.2rem;
		transition: transform 0.18s ease;
	}
	.mg-rig.swing .mg-swing {
		animation: mg-swing 0.32s ease-in-out infinite alternate;
	}
	.mg-magnet {
		position: absolute;
		left: 0;
		top: calc(0.2rem + var(--drop, 16px));
		z-index: 2;
		width: 1.3rem;
		height: 0.9rem;
		transform: translateX(-50%);
		border: 0.3rem solid #d6503f;
		border-bottom: none;
		border-radius: 0.72rem 0.72rem 0.12rem 0.12rem;
		background: transparent;
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.35);
		transition: top 0.26s ease;
	}
	.mg-magnet::before,
	.mg-magnet::after {
		content: '';
		position: absolute;
		bottom: -0.3rem;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 0.06rem;
		background: linear-gradient(180deg, #f2f6f8, #b9c7d1);
		border: 1.5px solid #7f95a3;
	}
	.mg-magnet::before {
		left: -0.44rem;
	}
	.mg-magnet::after {
		right: -0.44rem;
	}
	.mg-pulse {
		position: absolute;
		left: 0;
		top: calc(0.2rem + var(--drop, 16px) + 0.35rem);
		z-index: 1;
		width: 2.6rem;
		height: 2.6rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 214, 92, 0.6),
			rgba(255, 214, 92, 0.16) 46%,
			transparent 70%
		);
		opacity: 0;
		pointer-events: none;
	}
	.mg-rig.grabbing .mg-pulse {
		animation: mg-pulse 0.5s ease-out 1;
	}
	.mg-rig .crane-held {
		top: calc(0.2rem + var(--drop, 16px) + 0.98rem);
	}

	/* ── C — Whistle & roll ────────────────────────────────────────────────── */
	.wr-stage {
		max-width: 26.5rem;
		margin: 0.45rem auto 0;
	}
	.wr-scene {
		position: relative;
		overflow: hidden;
		padding: 2.55rem 0.75rem 0.8rem;
		border-radius: 1.5rem;
		border: 3px solid #c6ddd2;
		background: linear-gradient(
			180deg,
			#c9ebf7 0%,
			#eef9f6 32%,
			#f7f4e2 48%,
			#cfe3a8 62%,
			#9bc97f 100%
		);
		box-shadow:
			0 6px 0 rgba(56, 88, 70, 0.1),
			0 12px 20px rgba(56, 88, 70, 0.12);
	}
	.wr-sun {
		position: absolute;
		top: 1.24rem;
		left: 0.9rem;
		z-index: 0;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 38%, #fff9d4, #ffe06a 60%, #f5c33c);
		box-shadow: 0 0 0 0.3rem rgba(255, 224, 106, 0.26);
	}
	.wr-cloud {
		position: absolute;
		z-index: 0;
		width: 2.4rem;
		height: 0.72rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.94);
		box-shadow: 0 0.36rem 0 -0.05rem rgba(255, 255, 255, 0.94);
		animation: cloud-drift 8.5s ease-in-out infinite alternate;
	}
	.wr-cloud::before {
		content: '';
		position: absolute;
		left: 0.42rem;
		top: -0.48rem;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.95);
	}
	.wr-cloud::after {
		content: '';
		position: absolute;
		right: 0.44rem;
		top: -0.34rem;
		width: 0.86rem;
		height: 0.86rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.95);
	}
	.wr-cloud.c1 {
		top: 1.22rem;
		right: 17%;
	}
	.wr-cloud.c2 {
		top: 1.8rem;
		right: 3%;
		scale: 0.58;
		opacity: 0.82;
		animation-delay: -3.4s;
	}
	.wr-hills {
		position: absolute;
		left: -4%;
		right: -4%;
		bottom: -0.5rem;
		height: 48%;
		z-index: 0;
		background:
			radial-gradient(95% 120% at 20% 100%, #c2e3a8 0 70%, transparent 71%),
			radial-gradient(85% 115% at 78% 100%, #a9d893 0 70%, transparent 71%),
			linear-gradient(180deg, #bfe2a4, #93c982);
	}
	.wr-station {
		position: absolute;
		left: 0.85rem;
		top: 3.05rem;
		z-index: 0;
		width: 3.1rem;
		height: 1.75rem;
		border-radius: 0.16rem;
		border: 2px solid #c9ad7d;
		background:
			linear-gradient(180deg, transparent 0 44%, #9a6b47 44% 100%) 0.4rem 52% / 0.5rem 1.06rem
				no-repeat,
			linear-gradient(180deg, transparent 0 34%, #cdeaf8 34% 62%, transparent 62%) 1.55rem 50% /
				0.72rem 0.86rem no-repeat,
			linear-gradient(180deg, #fff6df, #f0dfbd);
		box-shadow: 0 2px 0 rgba(96, 62, 30, 0.12);
	}
	.wr-station::before {
		content: '';
		position: absolute;
		left: -0.36rem;
		right: -0.36rem;
		top: -0.64rem;
		height: 0.74rem;
		background: linear-gradient(180deg, #7fb2c9, #5f93ad);
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
	}
	.wr-station::after {
		content: '';
		position: absolute;
		right: -0.5rem;
		top: 0.12rem;
		width: 0.42rem;
		height: 0.85rem;
		border-radius: 0.06rem;
		border: 2px solid #c9ad7d;
		background: #fff6df;
	}
	.wr-tree {
		position: absolute;
		z-index: 0;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 32%, #9fd1a0, #63a97c 72%);
		box-shadow: inset -0.18rem -0.2rem 0 rgba(38, 92, 66, 0.2);
	}
	.wr-tree::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.32rem;
		width: 0.2rem;
		height: 0.4rem;
		transform: translateX(-50%);
		border-radius: 0 0 0.1rem 0.1rem;
		background: #7c5a38;
	}
	.wr-tree.t1 {
		right: 0.85rem;
		top: 3.05rem;
	}
	.wr-tree.t2 {
		right: 2.1rem;
		top: 3.45rem;
		scale: 0.7;
	}
	.wr-scene .crane-rail {
		border-color: #3f7c7c;
		background: repeating-linear-gradient(90deg, #8fc9c2 0 0.8rem, #6fb0ad 0.8rem 1.6rem);
	}
	.wr-scene .crane-rail::before,
	.wr-scene .crane-rail::after {
		background: #f0b64a;
		border-color: #a97416;
	}
	.wr-scene .crane-post {
		border-color: #3f6f72;
		background: linear-gradient(90deg, #8cc7c3, #5b9ea0);
	}
	.wr-scene .crane-trolley {
		border-color: #a97416;
		background: linear-gradient(180deg, #ffe08a, #e6b04a);
	}
	.wr-platform {
		position: relative;
		z-index: 1;
		margin-top: 0.55rem;
		padding: 0.5rem 0.65rem 0.72rem;
		border-radius: 1.05rem;
		border: 2px solid #d3c09c;
		background: linear-gradient(180deg, rgba(255, 252, 243, 0.93), rgba(248, 240, 222, 0.95));
		box-shadow: 0 4px 0 rgba(96, 62, 30, 0.1);
		transition: opacity 0.2s ease;
	}
	.wr-platform.waiting {
		opacity: 0.72;
	}
	.wr-crates {
		display: flex;
		justify-content: center;
		gap: 0.95rem;
		flex-wrap: wrap;
	}
	.wr-crate {
		border-color: #b78a55;
		background: linear-gradient(180deg, #f4deb8, #e2c28e);
	}
	.wr-crate::before {
		inset: 0;
		border: none;
		border-radius: 0.4rem;
		background:
			linear-gradient(
				90deg,
				transparent calc(50% - 1.5px),
				#c2925c calc(50% - 1.5px) calc(50% + 1.5px),
				transparent calc(50% + 1.5px)
			),
			linear-gradient(
				0deg,
				transparent calc(50% - 1.5px),
				#c2925c calc(50% - 1.5px) calc(50% + 1.5px),
				transparent calc(50% + 1.5px)
			);
		opacity: 0.75;
	}
	.wr-clock {
		position: absolute;
		left: 0.85rem;
		bottom: 0.75rem;
		z-index: 2;
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 50%;
		border: 2px solid #a97448;
		background:
			radial-gradient(circle, #fffdf7 0 56%, transparent 58%),
			conic-gradient(
				#c9a26f 0 12.5%,
				#f3e7cf 0 25%,
				#c9a26f 0 37.5%,
				#f3e7cf 0 50%,
				#c9a26f 0 62.5%,
				#f3e7cf 0 75%,
				#c9a26f 0 87.5%,
				#f3e7cf 0
			);
		box-shadow: 0 2px 0 rgba(96, 62, 30, 0.18);
	}
	.wr-clock::before,
	.wr-clock::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 50%;
		transform-origin: 50% 100%;
		border-radius: 0.06rem;
		background: #6d4a2f;
	}
	.wr-clock::before {
		width: 1.5px;
		height: 0.36rem;
		margin-left: -0.75px;
		transform: rotate(-55deg);
	}
	.wr-clock::after {
		width: 1.5px;
		height: 0.44rem;
		margin-left: -0.75px;
		transform: rotate(120deg);
		opacity: 0.7;
	}
	.wr-clock-hand {
		position: absolute;
		left: 50%;
		bottom: 50%;
		z-index: 1;
		width: 2px;
		height: 0.46rem;
		margin-left: -1px;
		border-radius: 1px;
		background: #d16a4c;
		transform-origin: 50% 100%;
		animation: wr-clock-tick 8s steps(60) infinite;
	}
	.wr-lamp {
		position: absolute;
		right: 0.95rem;
		bottom: 0.72rem;
		z-index: 2;
		width: 0.18rem;
		height: 1.55rem;
		border-radius: 0.1rem;
		background: linear-gradient(90deg, #8a6a45, #5f4630);
	}
	.wr-lamp::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.46rem;
		width: 0.56rem;
		height: 0.56rem;
		transform: translateX(-50%);
		border-radius: 50%;
		border: 2px solid #a97416;
		background: radial-gradient(circle at 40% 36%, #fff7d2, #ffd867 62%, #e9ad3c);
		box-shadow: 0 0 0.5rem rgba(255, 216, 103, 0.65);
	}
	.wr-row {
		will-change: transform;
	}
	.wr-row.wr-depart {
		animation: wr-roll-out 0.36s cubic-bezier(0.45, 0.05, 0.75, 0.4) forwards;
	}
	.wr-row.wr-arrive {
		animation: wr-roll-in 0.42s cubic-bezier(0.2, 0.85, 0.3, 1.05) both;
	}
	.wr-whistle-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
	}
	.wr-whistle-ico {
		position: relative;
		display: inline-block;
		width: 0.95rem;
		height: 0.62rem;
		border-radius: 0.28rem 0.28rem 0.14rem 0.14rem;
		background: #5b4033;
	}
	.wr-whistle-ico::before {
		content: '';
		position: absolute;
		left: 0.12rem;
		top: -0.2rem;
		width: 0.3rem;
		height: 0.26rem;
		border-radius: 0.1rem 0.1rem 0 0;
		background: #5b4033;
	}
	.wr-whistle-ico::after {
		content: '';
		position: absolute;
		right: -0.24rem;
		top: 50%;
		width: 0.32rem;
		height: 0.32rem;
		transform: translateY(-50%);
		border-radius: 50%;
		border: 2px solid #5b4033;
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
	@keyframes bell-ring {
		0%,
		100% {
			transform: rotate(0deg);
		}
		25% {
			transform: rotate(-16deg);
		}
		50% {
			transform: rotate(12deg);
		}
		75% {
			transform: rotate(-8deg);
		}
	}
	@keyframes butterfly-flutter {
		from {
			transform: scaleY(0.45) rotate(-8deg);
		}
		to {
			transform: scaleY(1) rotate(8deg);
		}
	}
	@keyframes butterfly-drift {
		from {
			translate: -0.5rem -0.2rem;
		}
		to {
			translate: 0.6rem 0.35rem;
		}
	}
	@keyframes mg-swing {
		0% {
			transform: rotate(-7deg);
		}
		100% {
			transform: rotate(7deg);
		}
	}
	@keyframes mg-pulse {
		0% {
			opacity: 0.9;
			transform: translate(-50%, -50%) scale(0.35);
		}
		100% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(1.15);
		}
	}
	@keyframes wr-clock-tick {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}
	@keyframes wr-roll-out {
		0% {
			transform: translateX(0);
			opacity: 1;
		}
		100% {
			transform: translateX(160%);
			opacity: 0.9;
		}
	}
	@keyframes wr-roll-in {
		0% {
			transform: translateX(-160%);
		}
		100% {
			transform: translateX(0);
		}
	}

	@media (max-width: 760px) {
		.proto-tabs {
			grid-template-columns: 1fr;
		}
		.proto-work {
			grid-template-columns: 1fr;
		}
		.train-row {
			gap: 0.16rem;
			padding-left: 0;
			padding-right: 0;
		}
		.crate-btn {
			width: 3.85rem;
			height: 3.8rem;
		}
		.crate-btn .crate-sticker {
			width: 2.35rem;
		}
		.cs-crates,
		.mg-crates,
		.wr-crates {
			gap: 0.75rem;
		}
		.cs-scene,
		.mg-scene,
		.wr-scene {
			padding: 2.45rem 0.55rem 0.78rem;
			border-radius: 1.3rem;
		}
		.wr-clock {
			left: 0.5rem;
			bottom: 0.6rem;
			scale: 0.85;
			transform-origin: bottom left;
		}
		.wr-lamp {
			right: 0.55rem;
			scale: 0.88;
			transform-origin: bottom right;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.train-scene.solved .eng-puff.p1,
		.train-scene.solved .eng-puff.p2,
		.train-scene.solved .train-engine,
		.train-scene.solved .cs-bell,
		.slot-pop,
		.cs-cloud,
		.mg-cloud,
		.wr-cloud,
		.cs-butterfly,
		.cs-butterfly.b1,
		.cs-butterfly.b2,
		.cs-butterfly::before,
		.cs-butterfly::after,
		.mg-rig.swing .mg-swing,
		.mg-rig.grabbing .mg-pulse,
		.wr-clock-hand,
		.wr-row.wr-depart,
		.wr-row.wr-arrive,
		.crate-btn.wrong,
		.spark {
			animation: none;
		}
		.spark,
		.mini-sparks {
			display: none;
		}
		.crane-rig,
		.crane-cable,
		.crane-grabber,
		.mg-magnet,
		.mg-rig .crane-held,
		.crane-held,
		.wr-platform {
			transition: none;
		}
	}
</style>
