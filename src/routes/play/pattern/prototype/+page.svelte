<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — What comes next? (pattern) redesign, round 3
	 * (Station crane refinements).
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

	// ── B — Crane operator (two-step pick & drop) ────────────────────────────
	type OpPhase =
		| 'idle'
		| 'pick-reach'
		| 'pick-lift'
		| 'holding'
		| 'drop-carry'
		| 'drop-lower'
		| 'drop-land'
		| 'wrong-bounce'
		| 'landed';
	let opRow = $state(0);
	let opPhase = $state<OpPhase>('idle');
	let opPicked = $state<ColorId | null>(null);
	let opSelected = $state<ColorId | null>(null);
	let opWrong = $state<ColorId | null>(null);
	let opFeedback = $state<'correct' | 'wrong' | null>(null);
	let opLanded = $state(false);
	let opMisses = $state(0);
	let opFinished = $state(false);
	let opDeal = $state(0);
	let opScene = $state<HTMLDivElement | undefined>(undefined);
	let opRailY = $state(0);
	let opCrane = $state<{ x: number; depth: number; held: ColorId | null }>({
		x: 0,
		depth: 16,
		held: null
	});
	const opTimers = new Set<ReturnType<typeof setTimeout>>();

	// ── C — Night lantern station (one-tap auto crane) ───────────────────────
	let nlRow = $state(0);
	let nlSolved = $state(false);
	let nlLanded = $state(false);
	let nlSelected = $state<ColorId | null>(null);
	let nlFeedback = $state<'correct' | 'wrong' | null>(null);
	let nlWrong = $state<ColorId | null>(null);
	let nlMisses = $state(0);
	let nlFinished = $state(false);
	let nlBusy = $state(false);
	let nlDeal = $state(0);
	let nlScene = $state<HTMLDivElement | undefined>(undefined);
	let nlRailY = $state(0);
	let nlCrane = $state<{ x: number; depth: number; held: ColorId | null }>({
		x: 0,
		depth: 16,
		held: null
	});
	let nlStage = $state<'idle' | 'reach' | 'lift' | 'travel' | 'drop' | 'landed'>('idle');
	let nlPicked = $state<ColorId | null>(null);
	const nlCraneTimers = new Set<ReturnType<typeof setTimeout>>();
	let nlWrongTimer: ReturnType<typeof setTimeout> | null = null;

	const active = $derived(
		PROTOTYPE_ITERATIONS.find((item) => item.key === iteration) ?? PROTOTYPE_ITERATIONS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/pattern', { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	const csDef = $derived(DEMO_ROWS[csRow] ?? DEMO_ROWS[0]);
	const opDef = $derived(DEMO_ROWS[opRow] ?? DEMO_ROWS[0]);
	const nlDef = $derived(DEMO_ROWS[nlRow] ?? DEMO_ROWS[0]);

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
	const nlCraneLabel = $derived(
		nlStage === 'reach'
			? 'reaching…'
			: nlStage === 'lift'
				? 'lifting…'
				: nlStage === 'travel'
					? 'carrying…'
					: nlStage === 'drop'
						? 'lowering…'
						: nlStage === 'landed'
							? 'dropped!'
							: nlLanded
								? 'loaded'
								: 'idle'
	);
	const nlPlatformLabel = $derived(
		nlLanded
			? 'Cargo loaded! Pick the next crate.'
			: nlSolved
				? 'Crane loading the crate…'
				: 'Tap the crate that comes next:'
	);

	const opHolding = $derived(opPhase === 'holding');
	const opCrateReady = $derived(opPhase === 'idle' && !opFinished);
	const opActionsVisible = $derived(opPhase === 'landed' && opLanded);
	const opCraneLabel = $derived(
		opPhase === 'pick-reach'
			? 'reaching…'
			: opPhase === 'pick-lift'
				? 'lifting…'
				: opPhase === 'holding'
					? `holding ${colorLabel(opPicked ?? opDef.answer)}`
					: opPhase === 'drop-carry'
						? 'carrying…'
						: opPhase === 'drop-lower'
							? 'lowering…'
							: opPhase === 'drop-land'
								? 'dropped!'
								: opPhase === 'wrong-bounce'
									? 'bouncing back…'
									: opPhase === 'landed'
										? 'loaded'
										: 'idle'
	);
	const opResultLabel = $derived(
		opFinished
			? 'finished'
			: opFeedback === 'wrong'
				? 'try again'
				: opLanded && (opPhase === 'drop-land' || opPhase === 'landed')
					? `loaded! next is ${colorLabel(opDef.answer)}`
					: opPhase === 'holding'
						? `holding ${colorLabel(opPicked ?? opDef.answer)} — drop it!`
						: opPhase === 'pick-reach' || opPhase === 'pick-lift'
							? 'crane picking it up…'
							: opPhase === 'drop-carry' || opPhase === 'drop-lower'
								? 'crane lowering it in…'
								: 'tap a crate to pick it up'
	);
	const opPlatformLabel = $derived(
		opPhase === 'holding'
			? 'Drop it into the glowing open car!'
			: opPhase === 'pick-reach' || opPhase === 'pick-lift'
				? 'Crane lifting the crate…'
				: opPhase === 'drop-carry' || opPhase === 'drop-lower'
					? 'Lowering the crate into the car…'
					: opPhase === 'drop-land' || opPhase === 'landed'
						? 'Cargo loaded! Pick the next crate.'
						: opPhase === 'wrong-bounce'
							? 'Oops — the crate bounced back!'
							: 'First tap a crate to pick it up:'
	);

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

	// ── B — Crane operator ───────────────────────────────────────────────────
	function clearOpTimers(): void {
		for (const timer of opTimers) clearTimeout(timer);
		opTimers.clear();
	}
	function scheduleOp(delay: number, fn: () => void): void {
		const timer = setTimeout(() => {
			opTimers.delete(timer);
			if (!alive) return;
			fn();
		}, delay);
		opTimers.add(timer);
	}
	function measureOpBase(): { sceneRect: DOMRect; railY: number } | null {
		const sceneEl = opScene;
		if (!sceneEl) return null;
		const sceneRect = sceneEl.getBoundingClientRect();
		const rail = sceneEl.querySelector<HTMLElement>('.crane-rail');
		if (!rail) return null;
		const railRect = rail.getBoundingClientRect();
		return { sceneRect, railY: Math.max(10, railRect.bottom - sceneRect.top - 2) };
	}
	function restOpCrane(): void {
		const base = measureOpBase();
		if (!base) return;
		opRailY = base.railY;
		opCrane = { x: Math.max(30, base.sceneRect.width - 46), depth: 16, held: null };
	}
	$effect(() => {
		if (iteration !== 'B') return;
		const row = opRow;
		const deal = opDeal;
		const el = opScene;
		if (!el || row < 0 || deal < 0) return;
		void tick().then(() => {
			if (!alive || iteration !== 'B') return;
			if (opPhase !== 'idle' && opPhase !== 'landed') return;
			restOpCrane();
		});
	});
	function startOp(): void {
		clearOpTimers();
		opRow = 0;
		opPhase = 'idle';
		opPicked = null;
		opSelected = null;
		opWrong = null;
		opFeedback = null;
		opLanded = false;
		opMisses = 0;
		opFinished = false;
		opDeal += 1;
	}
	function nextOp(): void {
		if (opFinished || opPhase !== 'landed' || !opLanded) return;
		clearOpTimers();
		if (opRow + 1 >= TOTAL_ROWS) {
			opFinished = true;
			return;
		}
		opRow += 1;
		opPhase = 'idle';
		opPicked = null;
		opSelected = null;
		opWrong = null;
		opFeedback = null;
		opLanded = false;
		opMisses = 0;
		opDeal += 1;
	}
	function pickOp(color: ColorId): void {
		if (opFinished || opPhase !== 'idle') return;
		const sceneEl = opScene;
		const base = measureOpBase();
		const crateEl = sceneEl?.querySelector<HTMLElement>(`.op-crate[data-color="${color}"]`);
		if (!sceneEl || !base || !crateEl) return;
		const { sceneRect, railY } = base;
		const crateRect = crateEl.getBoundingClientRect();
		const crateX = crateRect.left + crateRect.width / 2 - sceneRect.left;
		const crateCenterY = crateRect.top + crateRect.height / 2 - sceneRect.top;
		const reachDepth = Math.max(8, crateCenterY - railY - 33);
		clearOpTimers();
		opRailY = railY;
		opPicked = null;
		opPhase = 'pick-reach';
		opCrane = { x: crateX, depth: reachDepth, held: null };
		scheduleOp(270, () => {
			opPhase = 'pick-lift';
			opPicked = color;
			opCrane = { x: crateX, depth: 18, held: color };
		});
		scheduleOp(540, () => {
			opPhase = 'holding';
			opPicked = color;
			opCrane = { x: crateX, depth: 18, held: color };
		});
	}
	function dropOp(): void {
		if (opFinished || opPhase !== 'holding' || !opPicked) return;
		const color = opPicked;
		const sceneEl = opScene;
		const base = measureOpBase();
		const slotEl = sceneEl?.querySelector<HTMLElement>('.op-slot');
		if (!sceneEl || !base || !slotEl) return;
		const { sceneRect, railY } = base;
		const slotRect = slotEl.getBoundingClientRect();
		const restX = Math.max(30, sceneRect.width - 46);
		const slotX = slotRect.left + slotRect.width / 2 - sceneRect.left;
		const slotCenterY = slotRect.top + slotRect.height / 2 - sceneRect.top;
		const dropDepth = Math.max(8, slotCenterY - railY - 33);
		const isRight = color === opDef.answer;
		clearOpTimers();
		opPhase = 'drop-carry';
		opCrane = { x: slotX, depth: 18, held: color };
		scheduleOp(300, () => {
			opPhase = 'drop-lower';
			opCrane = { x: slotX, depth: dropDepth, held: color };
		});
		scheduleOp(600, () => {
			if (isRight) {
				opLanded = true;
				opFeedback = 'correct';
				opSelected = color;
				opPicked = null;
				opCrane = { x: slotX, depth: 18, held: null };
				opPhase = 'drop-land';
				scheduleOp(300, () => {
					opPhase = 'landed';
					opCrane = { x: restX, depth: 16, held: null };
				});
			} else {
				opPicked = null;
				opWrong = color;
				opFeedback = 'wrong';
				opMisses += 1;
				opCrane = { x: slotX, depth: 18, held: null };
				opPhase = 'wrong-bounce';
				scheduleOp(300, () => {
					opCrane = { x: restX, depth: 16, held: null };
				});
				scheduleOp(900, () => {
					opPhase = 'idle';
					opWrong = null;
					opFeedback = null;
				});
			}
		});
	}

	// ── C — Night lantern station ────────────────────────────────────────────
	function clearNlWrongTimer(): void {
		if (nlWrongTimer) {
			clearTimeout(nlWrongTimer);
			nlWrongTimer = null;
		}
	}
	function clearNlCraneTimers(): void {
		for (const timer of nlCraneTimers) clearTimeout(timer);
		nlCraneTimers.clear();
	}
	function measureNlBase(): { sceneRect: DOMRect; railY: number } | null {
		const sceneEl = nlScene;
		if (!sceneEl) return null;
		const sceneRect = sceneEl.getBoundingClientRect();
		const rail = sceneEl.querySelector<HTMLElement>('.crane-rail');
		if (!rail) return null;
		const railRect = rail.getBoundingClientRect();
		return { sceneRect, railY: Math.max(10, railRect.bottom - sceneRect.top - 2) };
	}
	function restNlCrane(): void {
		const base = measureNlBase();
		if (!base) return;
		nlRailY = base.railY;
		nlCrane = { x: Math.max(30, base.sceneRect.width - 46), depth: 16, held: null };
		nlStage = 'idle';
	}
	$effect(() => {
		if (iteration !== 'C') return;
		const row = nlRow;
		const deal = nlDeal;
		const el = nlScene;
		if (!el || row < 0 || deal < 0) return;
		void tick().then(() => {
			if (!alive || iteration !== 'C' || nlBusy) return;
			restNlCrane();
		});
	});
	function startNl(): void {
		clearNlWrongTimer();
		clearNlCraneTimers();
		nlRow = 0;
		nlSolved = false;
		nlLanded = false;
		nlSelected = null;
		nlFeedback = null;
		nlWrong = null;
		nlMisses = 0;
		nlFinished = false;
		nlBusy = false;
		nlPicked = null;
		nlStage = 'idle';
		nlDeal += 1;
	}
	function nextNl(): void {
		if (!nlSolved || !nlLanded || nlBusy) return;
		if (nlRow + 1 >= TOTAL_ROWS) {
			clearNlCraneTimers();
			clearNlWrongTimer();
			nlFinished = true;
			return;
		}
		clearNlCraneTimers();
		clearNlWrongTimer();
		nlRow += 1;
		nlSolved = false;
		nlLanded = false;
		nlSelected = null;
		nlFeedback = null;
		nlWrong = null;
		nlMisses = 0;
		nlBusy = false;
		nlPicked = null;
		nlStage = 'idle';
		nlDeal += 1;
	}
	function answerNl(color: ColorId): void {
		if (nlFinished || nlSolved || nlBusy) return;
		if (color !== nlDef.answer) {
			nlBusy = true;
			nlFeedback = 'wrong';
			nlWrong = color;
			nlMisses += 1;
			clearNlWrongTimer();
			nlWrongTimer = setTimeout(() => {
				nlWrongTimer = null;
				if (!alive) return;
				nlFeedback = null;
				nlWrong = null;
				nlBusy = false;
			}, WRONG_MS);
			return;
		}
		const sceneEl = nlScene;
		const base = measureNlBase();
		const crateEl = sceneEl?.querySelector<HTMLElement>(`.nl-crate[data-color="${color}"]`);
		const slotEl = sceneEl?.querySelector<HTMLElement>('.nl-slot');
		if (!sceneEl || !base || !crateEl || !slotEl) {
			nlSolved = true;
			nlLanded = true;
			nlSelected = color;
			nlFeedback = 'correct';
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
		clearNlWrongTimer();
		clearNlCraneTimers();
		nlBusy = true;
		nlSolved = true;
		nlLanded = false;
		nlSelected = color;
		nlFeedback = null;
		nlWrong = null;
		nlPicked = null;
		nlRailY = railY;
		nlStage = 'reach';
		nlCrane = { x: crateX, depth: reachDepth, held: null };
		const schedule = (delay: number, fn: () => void) => {
			const timer = setTimeout(() => {
				nlCraneTimers.delete(timer);
				if (!alive) return;
				fn();
			}, delay);
			nlCraneTimers.add(timer);
		};
		schedule(290, () => {
			nlStage = 'lift';
			nlPicked = color;
			nlCrane = { x: crateX, depth: 18, held: color };
		});
		schedule(540, () => {
			nlStage = 'travel';
			nlCrane = { x: slotX, depth: 18, held: color };
		});
		schedule(900, () => {
			nlStage = 'drop';
			nlCrane = { x: slotX, depth: dropDepth, held: color };
		});
		schedule(1190, () => {
			nlStage = 'landed';
			nlLanded = true;
			nlPicked = null;
			nlFeedback = 'correct';
			nlCrane = { x: slotX, depth: 18, held: null };
		});
		schedule(1480, () => {
			nlStage = 'idle';
			nlBusy = false;
			nlCrane = { x: restX, depth: 16, held: null };
		});
	}

	function resetCurrent(): void {
		if (iteration === 'A') startCs();
		else if (iteration === 'B') startOp();
		else startNl();
	}

	onDestroy(() => {
		alive = false;
		clearCsWrongTimer();
		clearCsCraneTimers();
		clearOpTimers();
		clearNlWrongTimer();
		clearNlCraneTimers();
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

{#snippet craneRig(rig: { x: number; depth: number; held: ColorId | null }, lantern: boolean)}
	<span class="crane-rail" aria-hidden="true"></span>
	<span class="crane-post l" aria-hidden="true"></span>
	<span class="crane-post r" aria-hidden="true"></span>
	<span
		class="crane-rig"
		style={`transform: translateX(${rig.x}px); --drop: ${rig.depth}px;`}
		aria-hidden="true"
	>
		<span class="crane-trolley"></span>
		<span class="crane-cable"></span>
		<span class="crane-grabber"></span>
		{#if lantern}<span class="crane-lantern"></span>{/if}
		{#if rig.held}
			<span class="crane-held">
				<span class="crane-held-sticker">
					<ShapeArt shape={PATTERN_STICKER_SHAPE} color={rig.held} i={0} />
				</span>
			</span>
		{/if}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — What comes next? redesign round 3 (Station crane refinements)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.pat_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 3 · not shipped</span>
	<h1>Station crane — 3 refinements</h1>
	<p>
		Learning goal: <strong>Colors in a row. Tap the color that comes next.</strong> You picked
		<strong>Station crane</strong>
		from round 2 and asked to iterate again. Three fresh interaction + sticker/UI variations on the same
		three demo rows (ABAB 2 choices, ABC 3 choices, AABB 6 shown / 3 choices), with the generated realistic
		circle shape stickers (same shape per row so color is the only thing that changes):
		<strong>A Countryside station</strong>
		(refined sunny station with hills, clouds, flowers and a teal-and-brass gantry crane; one tap loads
		the crate with a chuff), <strong>B Crane operator</strong> (two steps: tap a crate and the crane
		holds it up, then press Drop it! or tap the glowing open car — wrong crates bounce back out),
		<strong>C Night lantern station</strong>
		(cozy twilight with stars, a crescent moon, lantern glow on the crane, a lit engine window and warm
		star sparkles). Play all three rows in each, then choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Station crane refinements">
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
					<h2>Countryside station complete!</h2>
					<p>All {TOTAL_ROWS} color rows are loaded on the countryside station train.</p>
					<button class="btn" type="button" onclick={startCs}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Row {csRow + 1} of {TOTAL_ROWS} · {csDef.tag}</p>
				<h2 class="proto-title">{m.pat_prompt()}</h2>
				<p class="proto-sub">
					Tap the crate that comes next. The teal-and-brass gantry crane reaches down, lifts the
					right crate, carries it over and lowers it into the empty car with sparkles — mismatched
					crates wobble and stay put.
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
						<span class="cs-hills" aria-hidden="true"></span>
						<i class="cs-flower f1" aria-hidden="true"></i>
						<i class="cs-flower f2" aria-hidden="true"></i>
						<i class="cs-flower f3" aria-hidden="true"></i>
						<i class="cs-flower f4" aria-hidden="true"></i>

						{@render craneRig(csCrane, false)}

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
			{#if opFinished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Crane operator complete!</h2>
					<p>All {TOTAL_ROWS} color rows are loaded on the train.</p>
					<button class="btn" type="button" onclick={startOp}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Row {opRow + 1} of {TOTAL_ROWS} · {opDef.tag}</p>
				<h2 class="proto-title">{m.pat_prompt()}</h2>
				<p class="proto-sub">
					You are the crane operator! Tap a crate and the crane lifts it up; then press Drop it! or
					tap the glowing open car to lower it in. A wrong crate bounces back out with a coral
					wobble.
				</p>

				<div class="op-stage">
					<div
						class="train-scene op-scene"
						class:solved={opLanded}
						bind:this={opScene}
						style={`--rail-y: ${opRailY}px;`}
					>
						{@render craneRig(opCrane, false)}

						<div class="train-row op-row">
							{@render engine()}
							{#each opDef.shown as color, index (opDeal * 10 + index)}
								<span class="train-car">
									<span class="car-load">
										<ShapeArt shape={PATTERN_STICKER_SHAPE} {color} i={index} />
									</span>
									<i class="car-wheel w1"></i>
									<i class="car-wheel w2"></i>
								</span>
							{/each}
							{#if opHolding}
								<button
									class="train-car train-slot op-slot active"
									type="button"
									data-slot="answer"
									aria-label="Open car — drop the crate"
									onclick={() => dropOp()}
								>
									<span class="car-empty" aria-hidden="true">?</span>
									<i class="car-wheel w1"></i>
									<i class="car-wheel w2"></i>
								</button>
							{:else}
								<span
									class="train-car train-slot op-slot"
									class:filled={opLanded}
									data-slot="answer"
								>
									{#if opLanded}
										<span class="car-load slot-pop">
											<ShapeArt
												shape={PATTERN_STICKER_SHAPE}
												color={opDef.answer}
												happy={true}
												i={opDef.shown.length}
											/>
										</span>
										{@render miniSparks()}
									{:else}
										<span class="car-empty" aria-hidden="true">?</span>
									{/if}
									<i class="car-wheel w1"></i>
									<i class="car-wheel w2"></i>
								</span>
							{/if}
						</div>

						<div class="op-platform">
							<span class="tray-label">{opPlatformLabel}</span>
							<div class="op-controls">
								{#if opHolding}
									<button
										class="op-drop-btn"
										type="button"
										data-action="drop"
										onclick={() => dropOp()}
									>
										Drop it in the car!
									</button>
								{:else}
									<div class="op-crates" role="group" aria-label="Crates">
										{#each opDef.options as color, i (color)}
											<button
												class="crate-btn op-crate"
												class:picked={opPicked === color}
												class:chosen={(opPhase === 'drop-land' || opPhase === 'landed') &&
													opSelected === color}
												class:dim={(opPhase === 'drop-land' || opPhase === 'landed') &&
													opSelected !== null &&
													opSelected !== color}
												class:wrong={opFeedback === 'wrong' && opWrong === color}
												type="button"
												data-color={color}
												disabled={!opCrateReady}
												aria-label={colorLabel(color)}
												onclick={() => pickOp(color)}
											>
												<span class="crate-sticker">
													<ShapeArt
														shape={PATTERN_STICKER_SHAPE}
														{color}
														happy={(opPhase === 'drop-land' || opPhase === 'landed') &&
															opSelected === color}
														{i}
													/>
												</span>
											</button>
										{/each}
									</div>
								{/if}
							</div>
						</div>
					</div>
				</div>

				<p
					class="feedback"
					class:good={opFeedback === 'correct'}
					class:retry={opFeedback === 'wrong'}
					aria-live="polite"
				>
					{opFeedback === 'correct' ? m.correctTap() : opFeedback === 'wrong' ? m.tryAgain() : ''}
				</p>
				{#if opActionsVisible}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextOp}>
							{opRow + 1 >= TOTAL_ROWS ? 'Finish puzzles' : 'Next puzzle'}
						</button>
					</div>
				{/if}
			{/if}
		{:else}
			{#if nlFinished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Night lantern station complete!</h2>
					<p>All {TOTAL_ROWS} color rows are loaded on the lantern train.</p>
					<button class="btn" type="button" onclick={startNl}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Row {nlRow + 1} of {TOTAL_ROWS} · {nlDef.tag}</p>
				<h2 class="proto-title">{m.pat_prompt()}</h2>
				<p class="proto-sub">
					Tap the crate that comes next. In the quiet lantern light the crane reaches, lifts,
					carries and lowers the right crate into the empty car — mismatched crates wobble in the
					dark.
				</p>

				<div class="nl-stage">
					<div
						class="train-scene nl-scene"
						class:solved={nlLanded}
						bind:this={nlScene}
						style={`--rail-y: ${nlRailY}px;`}
					>
						<span class="nl-stars" aria-hidden="true"></span>
						<span class="nl-moon" aria-hidden="true"></span>
						<span class="nl-glow" aria-hidden="true"></span>
						<span class="nl-hills" aria-hidden="true"></span>

						{@render craneRig(nlCrane, true)}

						<div class="train-row nl-row" role="img" aria-label={sequenceLabel(nlDef, nlLanded)}>
							{@render engine()}
							{#each nlDef.shown as color, index (nlDeal * 10 + index)}
								<span class="train-car">
									<span class="car-load">
										<ShapeArt shape={PATTERN_STICKER_SHAPE} {color} i={index} />
									</span>
									<i class="car-wheel w1"></i>
									<i class="car-wheel w2"></i>
								</span>
							{/each}
							<span class="train-car train-slot nl-slot" class:filled={nlLanded} data-slot="answer">
								{#if nlLanded}
									<span class="car-load slot-pop">
										<ShapeArt
											shape={PATTERN_STICKER_SHAPE}
											color={nlDef.answer}
											happy={true}
											i={nlDef.shown.length}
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

						<div class="nl-platform">
							<span class="tray-label">{nlPlatformLabel}</span>
							<div class="nl-crates" role="group" aria-label="Crates">
								{#each nlDef.options as color, i (color)}
									<button
										class="crate-btn nl-crate"
										class:picked={nlPicked === color}
										class:chosen={nlSolved && nlLanded && nlSelected === color}
										class:dim={nlSolved && nlLanded && nlSelected !== color}
										class:wrong={nlFeedback === 'wrong' && nlWrong === color}
										type="button"
										data-color={color}
										disabled={nlSolved || nlBusy}
										aria-label={colorLabel(color)}
										onclick={() => answerNl(color)}
									>
										<span class="crate-sticker">
											<ShapeArt
												shape={PATTERN_STICKER_SHAPE}
												{color}
												happy={nlSolved && nlLanded && nlSelected === color}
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
					class:good={nlFeedback === 'correct'}
					class:retry={nlFeedback === 'wrong'}
					aria-live="polite"
				>
					{nlFeedback === 'correct' ? m.correctTap() : nlFeedback === 'wrong' ? m.tryAgain() : ''}
				</p>
				{#if nlSolved && nlLanded && !nlBusy}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextNl}>
							{nlRow + 1 >= TOTAL_ROWS ? 'Finish puzzles' : 'Next puzzle'}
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
					<dd>{opFinished ? 'done' : `${opRow + 1} of ${TOTAL_ROWS} · ${opDef.tag}`}</dd>
				</div>
				<div>
					<dt>Sequence</dt>
					<dd>{sequenceLabel(opDef, opLanded)}</dd>
				</div>
				<div>
					<dt>Next slot</dt>
					<dd>{opLanded ? colorLabel(opDef.answer) : '?'}</dd>
				</div>
				<div>
					<dt>Crane</dt>
					<dd>{opCraneLabel}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{opMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>{opResultLabel}</dd>
				</div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div>
					<dt>Row</dt>
					<dd>{nlFinished ? 'done' : `${nlRow + 1} of ${TOTAL_ROWS} · ${nlDef.tag}`}</dd>
				</div>
				<div>
					<dt>Sequence</dt>
					<dd>{sequenceLabel(nlDef, nlLanded)}</dd>
				</div>
				<div>
					<dt>Next slot</dt>
					<dd>{nlLanded ? colorLabel(nlDef.answer) : '?'}</dd>
				</div>
				<div>
					<dt>Crane</dt>
					<dd>{nlCraneLabel}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd>{nlMisses}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd>
						{nlFinished
							? 'finished'
							: nlSolved
								? nlLanded
									? `loaded! next is ${colorLabel(nlDef.answer)}`
									: 'crane loading…'
								: nlFeedback === 'wrong'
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
	.crane-lantern {
		position: absolute;
		left: -0.28rem;
		top: 0.42rem;
		z-index: 3;
		width: 0.56rem;
		height: 0.68rem;
		border-radius: 0.25rem;
		border: 1.5px solid #b97c16;
		background: radial-gradient(circle at 50% 45%, #fff6cf, #ffd873 60%, #f0a93c);
		box-shadow: 0 0 0.75rem 0.22rem rgba(255, 205, 120, 0.75);
	}
	.crane-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 2px;
		height: 0.42rem;
		transform: translateX(-50%);
		background: #b97c16;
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
		border: 3px solid #cfe6ef;
		background: linear-gradient(
			180deg,
			#b7e2fb 0%,
			#e4f4fd 34%,
			#f4faec 50%,
			#b6dd9a 62%,
			#86c271 100%
		);
		box-shadow:
			0 6px 0 rgba(96, 62, 30, 0.1),
			0 12px 20px rgba(96, 62, 30, 0.1);
	}
	.cs-sun {
		position: absolute;
		top: 1.28rem;
		left: 0.95rem;
		z-index: 0;
		width: 1.2rem;
		height: 1.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 38%, #fff8cc, #ffe06a 60%, #f6c33c);
		box-shadow:
			0 0 0 0.32rem rgba(255, 224, 106, 0.26),
			0 0 0.9rem rgba(255, 214, 92, 0.5);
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
	.nl-crates {
		display: flex;
		justify-content: center;
		gap: 0.95rem;
		flex-wrap: wrap;
	}

	/* ── B — Crane operator ────────────────────────────────────────────────── */
	.op-stage {
		max-width: 26.5rem;
		margin: 0.45rem auto 0;
	}
	.op-scene {
		position: relative;
		overflow: hidden;
		padding: 2.55rem 0.75rem 0.8rem;
		border-radius: 1.5rem;
		border: 3px solid #cbdbe6;
		background:
			radial-gradient(circle, rgba(120, 150, 170, 0.14) 0 1.5px, transparent 2px) 0 2.4rem / 1.2rem
				1.2rem,
			linear-gradient(180deg, #dceefb 0%, #eef8ff 10%, #e8f1f5 10%, #dce9ef 32%, #cfdfe7 100%);
		box-shadow:
			0 6px 0 rgba(40, 70, 90, 0.1),
			0 12px 20px rgba(40, 70, 90, 0.1);
	}
	.op-scene .crane-rail {
		border-color: #a97416;
		background: repeating-linear-gradient(90deg, #ffd66b 0 0.8rem, #f0b93a 0.8rem 1.6rem);
	}
	.op-scene .crane-rail::before,
	.op-scene .crane-rail::after {
		background: #5aa9e6;
		border-color: #3f7fa8;
	}
	.op-scene .crane-post {
		border-color: #506b7e;
		background: linear-gradient(90deg, #9fb6c6, #6f8a9d);
	}
	.op-scene .crane-trolley {
		border-color: #3f7fa8;
		background: linear-gradient(180deg, #8ecbee, #5aa9e6);
	}
	.op-platform {
		position: relative;
		z-index: 1;
		margin-top: 0.55rem;
		padding: 0.5rem 0.65rem 0.72rem;
		border-radius: 1.05rem;
		border: 2px solid #9db4c4;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.9), rgba(236, 244, 248, 0.94));
		box-shadow: 0 4px 0 rgba(50, 80, 100, 0.12);
	}
	.op-platform .tray-label {
		color: #4f6a7a;
	}
	.op-controls {
		min-height: 4.5rem;
		display: grid;
		place-items: center;
	}
	.op-crates {
		display: flex;
		justify-content: center;
		gap: 0.95rem;
		flex-wrap: wrap;
		width: 100%;
	}
	.op-drop-btn {
		width: 100%;
		max-width: 20rem;
		height: 3.3rem;
		border-radius: 1rem;
		border: 3px solid #b97c16;
		background: linear-gradient(180deg, #ffe08a, #f5bd45);
		box-shadow:
			0 5px 0 rgba(150, 96, 20, 0.3),
			inset 0 2px 0 rgba(255, 255, 255, 0.55);
		font: inherit;
		font-weight: 800;
		font-size: 1.15rem;
		color: #4a3212;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		transition: transform 0.12s ease;
	}
	.op-drop-btn:hover {
		transform: translateY(-2px);
	}
	.op-drop-btn:active {
		transform: translateY(1px);
	}
	.op-slot {
		padding: 0;
		font: inherit;
		color: #8a6a45;
		cursor: default;
	}
	.op-slot.active {
		border-style: solid;
		border-color: var(--honey);
		background: #fff8e8;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.34),
			0 2px 0 rgba(96, 62, 30, 0.18);
		cursor: pointer;
		animation: op-slot-pulse 1.1s ease-in-out infinite;
	}

	/* ── C — Night lantern station ─────────────────────────────────────────── */
	.nl-stage {
		max-width: 26.5rem;
		margin: 0.45rem auto 0;
	}
	.nl-scene {
		position: relative;
		overflow: hidden;
		padding: 2.95rem 0.75rem 0.8rem;
		border-radius: 1.5rem;
		border: 3px solid #263a61;
		background: linear-gradient(
			180deg,
			#1c2c55 0%,
			#2b4173 22%,
			#445a8c 40%,
			#2f4464 58%,
			#1f3049 100%
		);
		box-shadow:
			0 6px 0 rgba(20, 30, 50, 0.22),
			0 12px 20px rgba(20, 30, 50, 0.25);
	}
	.nl-stars {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		background-image:
			radial-gradient(1.6px 1.6px at 8% 28%, #fff6cf 50%, transparent 54%),
			radial-gradient(1.4px 1.4px at 18% 52%, #fff6cf 50%, transparent 54%),
			radial-gradient(1.2px 1.2px at 27% 20%, #fff6cf 50%, transparent 54%),
			radial-gradient(1.5px 1.5px at 40% 44%, #fff6cf 50%, transparent 54%),
			radial-gradient(1.1px 1.1px at 52% 16%, #fff6cf 50%, transparent 54%),
			radial-gradient(1.4px 1.4px at 64% 34%, #fff6cf 50%, transparent 54%),
			radial-gradient(1.2px 1.2px at 74% 15%, #fff6cf 50%, transparent 54%),
			radial-gradient(1.6px 1.6px at 86% 40%, #fff6cf 50%, transparent 54%),
			radial-gradient(1.2px 1.2px at 94% 22%, #fff6cf 50%, transparent 54%);
		opacity: 0.9;
	}
	.nl-moon {
		position: absolute;
		top: 0.28rem;
		left: 1rem;
		z-index: 1;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: #ffe9a8;
		box-shadow: 0 0 0.8rem rgba(255, 233, 168, 0.45);
	}
	.nl-moon::after {
		content: '';
		position: absolute;
		left: 0.42rem;
		top: -0.18rem;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		background: #20305a;
	}
	.nl-glow {
		position: absolute;
		left: 50%;
		top: 46%;
		z-index: 0;
		width: 64%;
		height: 60%;
		transform: translate(-50%, -50%);
		background: radial-gradient(circle, rgba(255, 205, 120, 0.32), transparent 70%);
		pointer-events: none;
	}
	.nl-hills {
		position: absolute;
		left: -4%;
		right: -4%;
		bottom: -0.5rem;
		height: 44%;
		z-index: 0;
		background:
			radial-gradient(95% 120% at 20% 100%, #172642 0 70%, transparent 71%),
			radial-gradient(85% 115% at 78% 100%, #1f3153 0 70%, transparent 71%),
			linear-gradient(180deg, #1a2a47, #142138);
		opacity: 0.9;
	}
	.nl-scene .crane-rail {
		top: 1.24rem;
		border-color: #334863;
		background: repeating-linear-gradient(90deg, #6f8cab 0 0.8rem, #5a7592 0.8rem 1.6rem);
		box-shadow: 0 2px 0 rgba(0, 0, 0, 0.3);
	}
	.nl-scene .crane-rail::before,
	.nl-scene .crane-rail::after {
		background: #b98d4f;
		border-color: #7a5a2f;
	}
	.nl-scene .crane-post {
		top: 1.62rem;
		border-color: #283a55;
		background: linear-gradient(90deg, #55708e, #3c526e);
	}
	.nl-scene .crane-trolley {
		border-color: #b97c16;
		background: linear-gradient(180deg, #ffe08a, #e0a94a);
		box-shadow: 0 0 0.5rem rgba(255, 215, 130, 0.45);
	}
	.nl-scene .crane-cable {
		background: linear-gradient(90deg, #a8b9c9, #6b8299);
	}
	.nl-scene .eng-window {
		background: #ffe7a8;
		box-shadow: 0 0 0.45rem rgba(255, 220, 130, 0.85);
	}
	.nl-scene .train-row::after {
		background: repeating-linear-gradient(90deg, #4a5b74 0 0.55rem, #33445e 0.55rem 0.78rem);
		box-shadow: 0 1px 0 rgba(0, 0, 0, 0.25);
	}
	.nl-scene .train-car {
		border-color: #7a5f46;
		background: linear-gradient(180deg, #c9a67e, #a17e5a);
	}
	.nl-scene .train-slot {
		border-color: #b79b7e;
		background: rgba(30, 42, 64, 0.55);
	}
	.nl-scene .train-slot.filled {
		border-style: solid;
		border-color: #7fc38a;
		background: linear-gradient(180deg, #3f5341, #2c3b2f);
		box-shadow:
			0 0 0 3px rgba(127, 195, 138, 0.25),
			0 2px 0 rgba(0, 0, 0, 0.25);
	}
	.nl-scene .car-empty {
		border-color: #d9bfa0;
		color: #ffe7bd;
	}
	.nl-platform {
		position: relative;
		z-index: 1;
		margin-top: 0.55rem;
		padding: 0.5rem 0.65rem 0.72rem;
		border-radius: 1.05rem;
		border: 2px solid #b58a4f;
		background: linear-gradient(180deg, rgba(64, 48, 34, 0.82), rgba(42, 31, 23, 0.9));
		box-shadow:
			0 4px 0 rgba(0, 0, 0, 0.22),
			inset 0 2px 0 rgba(255, 220, 160, 0.12);
	}
	.nl-platform .tray-label {
		color: #ffe7bd;
	}
	.nl-crate {
		border-color: #c79a5c;
		background:
			repeating-linear-gradient(90deg, transparent 0 1rem, rgba(30, 18, 10, 0.22) 1rem 1.06rem),
			linear-gradient(180deg, #9a7451, #6f5036);
		box-shadow:
			0 4px 0 rgba(0, 0, 0, 0.28),
			inset 0 2px 0 rgba(255, 235, 190, 0.22);
	}
	.nl-crate::before {
		border-color: rgba(255, 230, 190, 0.22);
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
	@keyframes op-slot-pulse {
		0%,
		100% {
			box-shadow:
				0 0 0 4px rgba(245, 166, 35, 0.3),
				0 2px 0 rgba(96, 62, 30, 0.18);
		}
		50% {
			box-shadow:
				0 0 0 8px rgba(245, 166, 35, 0.45),
				0 2px 0 rgba(96, 62, 30, 0.18);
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
		.nl-crates,
		.op-crates {
			gap: 0.75rem;
		}
		.cs-scene {
			padding: 2.45rem 0.55rem 0.78rem;
			border-radius: 1.3rem;
		}
		.op-scene {
			padding: 2.45rem 0.55rem 0.78rem;
			border-radius: 1.3rem;
		}
		.nl-scene {
			padding: 2.8rem 0.55rem 0.72rem;
			border-radius: 1.3rem;
		}
		.nl-scene .crane-rail {
			top: 1.15rem;
		}
		.nl-scene .crane-post {
			top: 1.52rem;
		}
		.nl-moon {
			top: 0.2rem;
			left: 0.85rem;
			scale: 0.86;
		}
		.op-drop-btn {
			height: 3rem;
			font-size: 1.05rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.train-scene.solved .eng-puff.p1,
		.train-scene.solved .eng-puff.p2,
		.train-scene.solved .train-engine,
		.slot-pop,
		.cs-cloud,
		.crate-btn.wrong,
		.op-slot.active,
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
		.crane-held,
		.eng-window {
			transition: none;
		}
	}
</style>
