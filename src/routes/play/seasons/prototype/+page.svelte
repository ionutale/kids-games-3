<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Seasons redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards:
	 *   A Season wheel   — tap the season word on the wooden year wheel around the picture.
	 *   B Season mail    — tap or drag the scene postcard into the labelled mailbox.
	 *   C Season railway — tap a station sign and the toy train rolls there.
	 * Switchable by tabs or `?variant=A|B|C`. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { SeasonId } from '#lib/seasons.js';
	import {
		DEMO_BOARDS,
		PROTOTYPE_MECHANICS,
		RAIL_HOME_PERCENT,
		TOTAL_DEMO_BOARDS,
		isPrototypeKey,
		stationPercent,
		wheelPositions,
		type PrototypeMechanicKey
	} from '#lib/seasons-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';

	const WRONG_MS = 900;
	const WHEEL_HOLD_MS = 900;
	const MAIL_FLY_MS = 420;
	const MAIL_HOLD_MS = 780;
	const RAIL_MOVE_MS = 520;
	const RAIL_HOLD_MS = 850;
	const DRAG_THRESHOLD = 8;

	const SPARKS = [
		{ x: '-2.1rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '1.9rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.1rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2rem', r: '-10deg', d: 55 }
	] as const;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(
		PROTOTYPE_MECHANICS.find((item) => item.key === iteration) ?? PROTOTYPE_MECHANICS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/seasons', { locale }));

	function labelFor(season: SeasonId): string {
		if (season === 'spring') return m.season_spring();
		if (season === 'summer') return m.season_summer();
		if (season === 'autumn') return m.season_autumn();
		return m.season_winter();
	}

	// ── A — Season wheel ──────────────────────────────────────────────────────
	let swBoard = $state(0);
	let swPips = $state<boolean[]>([false, false, false, false]);
	let swFeedback = $state<'correct' | 'wrong' | null>(null);
	let swWrong = $state<SeasonId | null>(null);
	let swCorrect = $state<SeasonId | null>(null);
	let swMisses = $state(0);
	let swDone = $state(false);
	const swTimers = new Set<ReturnType<typeof setTimeout>>();
	const swCurrent = $derived(swDone ? null : (DEMO_BOARDS[swBoard] ?? null));
	const swLocked = $derived(swFeedback !== null);

	function swLater(ms: number, fn: () => void): void {
		const timer = setTimeout(() => {
			swTimers.delete(timer);
			fn();
		}, ms);
		swTimers.add(timer);
	}
	function swClear(): void {
		for (const timer of swTimers) clearTimeout(timer);
		swTimers.clear();
	}
	function swStart(): void {
		swClear();
		swBoard = 0;
		swPips = [false, false, false, false];
		swFeedback = null;
		swWrong = null;
		swCorrect = null;
		swMisses = 0;
		swDone = false;
	}
	function swPick(option: SeasonId): void {
		if (swDone || swLocked) return;
		const board = DEMO_BOARDS[swBoard];
		if (!board || !board.options.includes(option)) return;
		if (option === board.scene) {
			swFeedback = 'correct';
			swCorrect = option;
			swWrong = null;
			swLater(WHEEL_HOLD_MS, () => {
				swPips = swPips.map((done, index) => (index === swBoard ? true : done));
				swFeedback = null;
				swCorrect = null;
				if (swBoard + 1 >= DEMO_BOARDS.length) swDone = true;
				else swBoard += 1;
			});
		} else {
			swFeedback = 'wrong';
			swWrong = option;
			swMisses += 1;
			swLater(WRONG_MS, () => {
				swFeedback = null;
				swWrong = null;
			});
		}
	}

	// ── B — Season mail ───────────────────────────────────────────────────────
	let smBoard = $state(0);
	let smPips = $state<boolean[]>([false, false, false, false]);
	let smMisses = $state(0);
	let smDone = $state(false);
	let smPhase = $state<'idle' | 'flying' | 'landed'>('idle');
	let smTarget = $state<SeasonId | null>(null);
	let smWrong = $state<SeasonId | null>(null);
	let smOver = $state<SeasonId | null>(null);
	let smDragging = $state(false);
	let smGhost = $state<{ x: number; y: number } | null>(null);
	let smFlight = $state<{
		left: number;
		top: number;
		width: number;
		height: number;
		dx: number;
		dy: number;
		scale: number;
	} | null>(null);
	let smCardEl: HTMLDivElement | undefined = $state();
	let smStageEl: HTMLDivElement | undefined = $state();
	let smPointerId = -1;
	let smStartX = 0;
	let smStartY = 0;
	const smTimers = new Set<ReturnType<typeof setTimeout>>();
	const smCurrent = $derived(smDone ? null : (DEMO_BOARDS[smBoard] ?? null));
	const smBusy = $derived(smPhase !== 'idle' || smWrong !== null);
	const smFeedback = $derived(
		smPhase === 'flying' || smPhase === 'landed' ? 'correct' : smWrong ? 'wrong' : null
	);

	function smLater(ms: number, fn: () => void): void {
		const timer = setTimeout(() => {
			smTimers.delete(timer);
			fn();
		}, ms);
		smTimers.add(timer);
	}
	function smClear(): void {
		for (const timer of smTimers) clearTimeout(timer);
		smTimers.clear();
	}
	function smStart(): void {
		smClear();
		smBoard = 0;
		smPips = [false, false, false, false];
		smMisses = 0;
		smDone = false;
		smPhase = 'idle';
		smTarget = null;
		smWrong = null;
		smOver = null;
		smDragging = false;
		smGhost = null;
		smFlight = null;
		smPointerId = -1;
	}
	function smPost(option: SeasonId): void {
		if (smDone || smBusy) return;
		const board = DEMO_BOARDS[smBoard];
		if (!board || !board.options.includes(option)) return;
		if (option === board.scene) {
			smWrong = null;
			smOver = null;
			smGhost = null;
			smDragging = false;
			smTarget = option;
			const cardRect = smCardEl?.getBoundingClientRect();
			const slotRect = smStageEl
				?.querySelector(`.sm-box[data-sm-box="${option}"] .sm-slot`)
				?.getBoundingClientRect();
			if (cardRect && slotRect) {
				const scale = 0.7;
				const toLeft = slotRect.left + slotRect.width / 2 - (cardRect.width * scale) / 2;
				const toTop = slotRect.top + slotRect.height / 2 - (cardRect.height * scale) / 2;
				smFlight = {
					left: cardRect.left,
					top: cardRect.top,
					width: cardRect.width,
					height: cardRect.height,
					dx: toLeft - cardRect.left,
					dy: toTop - cardRect.top,
					scale
				};
			} else {
				smFlight = null;
			}
			smPhase = 'flying';
			smLater(MAIL_FLY_MS, () => {
				smFlight = null;
				smPhase = 'landed';
				smLater(MAIL_HOLD_MS, () => {
					smPips = smPips.map((done, index) => (index === smBoard ? true : done));
					smPhase = 'idle';
					smTarget = null;
					smWrong = null;
					if (smBoard + 1 >= DEMO_BOARDS.length) smDone = true;
					else smBoard += 1;
				});
			});
		} else {
			smWrong = option;
			smMisses += 1;
			smTarget = null;
			smPhase = 'idle';
			smOver = null;
			smLater(WRONG_MS, () => {
				smWrong = null;
			});
		}
	}
	function smPointerDown(event: PointerEvent): void {
		if (smDone || smBusy || smCurrent === null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		smPointerId = event.pointerId;
		smStartX = event.clientX;
		smStartY = event.clientY;
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}
	function smPointerMove(event: PointerEvent): void {
		if (smPointerId === -1 || event.pointerId !== smPointerId) return;
		if (!smDragging) {
			if (Math.hypot(event.clientX - smStartX, event.clientY - smStartY) < DRAG_THRESHOLD) return;
			smDragging = true;
		}
		smGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null;
		const box = under?.closest('[data-sm-box]') as HTMLElement | null;
		const season = box?.getAttribute('data-sm-box') as SeasonId | null;
		smOver = season && smCurrent?.options.includes(season) ? season : null;
	}
	function smPointerUp(event: PointerEvent): void {
		if (smPointerId === -1 || event.pointerId !== smPointerId) return;
		smPointerId = -1;
		const wasDragging = smDragging;
		const target = smOver;
		smDragging = false;
		smGhost = null;
		smOver = null;
		if (wasDragging && target) smPost(target);
	}
	function smPointerCancel(event: PointerEvent): void {
		if (smPointerId !== -1 && event.pointerId !== smPointerId) return;
		smPointerId = -1;
		smDragging = false;
		smGhost = null;
		smOver = null;
	}

	// ── C — Season railway ────────────────────────────────────────────────────
	let stBoard = $state(0);
	let stPips = $state<boolean[]>([false, false, false, false]);
	let stMisses = $state(0);
	let stDone = $state(false);
	let stPhase = $state<'idle' | 'moving' | 'landed' | 'wrong'>('idle');
	let stTarget = $state<SeasonId | null>(null);
	let stWrong = $state<SeasonId | null>(null);
	let stTrainLeft = $state(RAIL_HOME_PERCENT);
	let stNoMove = $state(false);
	const stTimers = new Set<ReturnType<typeof setTimeout>>();
	const stCurrent = $derived(stDone ? null : (DEMO_BOARDS[stBoard] ?? null));
	const stFeedback = $derived(
		stPhase === 'landed' ? 'correct' : stPhase === 'wrong' ? 'wrong' : null
	);

	function stLater(ms: number, fn: () => void): void {
		const timer = setTimeout(() => {
			stTimers.delete(timer);
			fn();
		}, ms);
		stTimers.add(timer);
	}
	function stClear(): void {
		for (const timer of stTimers) clearTimeout(timer);
		stTimers.clear();
	}
	function stJumpHome(): void {
		stNoMove = true;
		stTrainLeft = RAIL_HOME_PERCENT;
		if (typeof requestAnimationFrame === 'function') {
			requestAnimationFrame(() =>
				requestAnimationFrame(() => {
					stNoMove = false;
				})
			);
		} else {
			stNoMove = false;
		}
	}
	function stStart(): void {
		stClear();
		stBoard = 0;
		stPips = [false, false, false, false];
		stMisses = 0;
		stDone = false;
		stPhase = 'idle';
		stTarget = null;
		stWrong = null;
		stJumpHome();
	}
	function stGo(option: SeasonId): void {
		if (stDone || stPhase !== 'idle') return;
		const board = DEMO_BOARDS[stBoard];
		if (!board || !board.options.includes(option)) return;
		const index = board.options.indexOf(option);
		stTarget = option;
		stPhase = 'moving';
		stTrainLeft = stationPercent(index, board.options.length);
		stLater(RAIL_MOVE_MS, () => {
			if (option === board.scene) {
				stPhase = 'landed';
				stWrong = null;
				stLater(RAIL_HOLD_MS, () => {
					stPips = stPips.map((done, i) => (i === stBoard ? true : done));
					stPhase = 'idle';
					stTarget = null;
					stWrong = null;
					if (stBoard + 1 >= DEMO_BOARDS.length) stDone = true;
					else stBoard += 1;
					stJumpHome();
				});
			} else {
				stPhase = 'wrong';
				stWrong = option;
				stMisses += 1;
				stLater(WRONG_MS, () => {
					stPhase = 'idle';
					stWrong = null;
					stTarget = null;
					stJumpHome();
				});
			}
		});
	}

	function resetActive(): void {
		if (iteration === 'A') swStart();
		else if (iteration === 'B') smStart();
		else stStart();
	}

	onDestroy(() => {
		for (const timer of swTimers) clearTimeout(timer);
		for (const timer of smTimers) clearTimeout(timer);
		for (const timer of stTimers) clearTimeout(timer);
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			return {
				board: swDone
					? `${DEMO_BOARDS.length} / ${DEMO_BOARDS.length}`
					: `${swBoard + 1} / ${DEMO_BOARDS.length}`,
				scene: swDone ? '—' : (DEMO_BOARDS[swBoard]?.scene ?? '—'),
				choice: swCorrect ?? swWrong ?? '—',
				result: swDone ? 'done' : (swFeedback ?? 'idle'),
				misses: swMisses
			};
		}
		if (iteration === 'B') {
			let choice: string = '—';
			if (smPhase === 'flying') choice = `flying → ${smTarget}`;
			else if (smPhase === 'landed') choice = `landed → ${smTarget}`;
			else if (smDragging) choice = smOver ? `drag → ${smOver}` : 'dragging';
			else if (smWrong) choice = smWrong;
			const result = smDone
				? 'done'
				: smPhase === 'flying'
					? 'flying'
					: smPhase === 'landed'
						? 'correct'
						: smWrong
							? 'wrong'
							: smDragging
								? 'dragging'
								: 'idle';
			return {
				board: smDone
					? `${DEMO_BOARDS.length} / ${DEMO_BOARDS.length}`
					: `${smBoard + 1} / ${DEMO_BOARDS.length}`,
				scene: smDone ? '—' : (DEMO_BOARDS[smBoard]?.scene ?? '—'),
				choice,
				result,
				misses: smMisses
			};
		}
		let choice: string = '—';
		if (stPhase === 'moving') choice = `train → ${stTarget}`;
		else if (stPhase === 'landed') choice = `arrived → ${stTarget}`;
		else if (stPhase === 'wrong') choice = `wrong → ${stWrong}`;
		const result = stDone
			? 'done'
			: stPhase === 'moving'
				? 'moving'
				: stPhase === 'landed'
					? 'correct'
					: stPhase === 'wrong'
						? 'wrong'
						: 'idle';
		return {
			board: stDone
				? `${DEMO_BOARDS.length} / ${DEMO_BOARDS.length}`
				: `${stBoard + 1} / ${DEMO_BOARDS.length}`,
			scene: stDone ? '—' : (DEMO_BOARDS[stBoard]?.scene ?? '—'),
			choice,
			result,
			misses: stMisses
		};
	});
</script>

{#snippet emblem(season: SeasonId)}
	<span class="sp-emblem sp-emblem-{season}" aria-hidden="true">
		{#if season === 'spring'}
			<svg viewBox="0 0 24 24" fill="currentColor">
				<circle cx="12" cy="6" r="4" />
				<circle cx="17.5" cy="10" r="4" />
				<circle cx="15.4" cy="16.4" r="4" />
				<circle cx="8.6" cy="16.4" r="4" />
				<circle cx="6.5" cy="10" r="4" />
				<circle cx="12" cy="12" r="3" fill="#ffd23f" />
			</svg>
		{:else if season === 'summer'}
			<svg viewBox="0 0 24 24" fill="currentColor">
				<circle cx="12" cy="12" r="5" />
				<g stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
					<line x1="12" y1="2" x2="12" y2="4.5" />
					<line x1="12" y1="19.5" x2="12" y2="22" />
					<line x1="2" y1="12" x2="4.5" y2="12" />
					<line x1="19.5" y1="12" x2="22" y2="12" />
					<line x1="4.9" y1="4.9" x2="6.7" y2="6.7" />
					<line x1="17.3" y1="17.3" x2="19.1" y2="19.1" />
					<line x1="19.1" y1="4.9" x2="17.3" y2="6.7" />
					<line x1="6.7" y1="17.3" x2="4.9" y2="19.1" />
				</g>
			</svg>
		{:else if season === 'autumn'}
			<svg viewBox="0 0 24 24" fill="currentColor">
				<path d="M12,2 C17,6 20,11 17,17 C15,20 12,22 12,22 C12,22 9,20 7,17 C4,11 7,6 12,2 Z" />
				<path
					d="M12,7 V20"
					stroke="#fff3db"
					stroke-width="1.6"
					stroke-linecap="round"
					fill="none"
				/>
			</svg>
		{:else}
			<svg
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
			>
				<line x1="12" y1="2" x2="12" y2="22" />
				<line x1="3.3" y1="7" x2="20.7" y2="17" />
				<line x1="20.7" y1="7" x2="3.3" y2="17" />
				<path
					d="M10,4 L12,6 L14,4 M10,20 L12,18 L14,20 M4.6,8.5 L6.4,11.2 L4,12.2 M20,15.5 L17.6,12.8 L20,11.8"
				/>
			</svg>
		{/if}
	</span>
{/snippet}

{#snippet sparks()}
	<span class="sp-sparks" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="sp-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet sceneArt(scene: SeasonId, uid: string)}
	<svg
		class="ss-scene ss-{scene}"
		viewBox="0 0 240 160"
		preserveAspectRatio="xMidYMid slice"
		role="img"
		aria-label={labelFor(scene)}
		data-scene={scene}
	>
		<defs>
			<linearGradient id={`ss-sky-${scene}-${uid}`} x1="0" y1="0" x2="0" y2="1">
				{#if scene === 'spring'}
					<stop offset="0" stop-color="#9fd4f4" /><stop offset="1" stop-color="#eaf6ff" />
				{:else if scene === 'summer'}
					<stop offset="0" stop-color="#57b6f7" /><stop offset="1" stop-color="#c8ecff" />
				{:else if scene === 'autumn'}
					<stop offset="0" stop-color="#f0b35c" /><stop offset="1" stop-color="#fde4b5" />
				{:else}
					<stop offset="0" stop-color="#aec6df" /><stop offset="1" stop-color="#eef5fb" />
				{/if}
			</linearGradient>
		</defs>
		<rect width="240" height="160" fill={`url(#ss-sky-${scene}-${uid})`} />
		{#if scene === 'summer'}
			<circle cx="196" cy="30" r="20" fill="#ffe27a" opacity="0.45" />
			<circle cx="196" cy="30" r="13" fill="#ffd23f" />
			<g stroke="#ffd23f" stroke-width="2.5" stroke-linecap="round">
				<line x1="196" y1="9" x2="196" y2="2" />
				<line x1="196" y1="58" x2="196" y2="51" />
				<line x1="175" y1="30" x2="168" y2="30" />
				<line x1="224" y1="30" x2="217" y2="30" />
				<line x1="211" y1="15" x2="217" y2="9" />
				<line x1="181" y1="45" x2="175" y2="51" />
				<line x1="211" y1="45" x2="217" y2="51" />
				<line x1="181" y1="15" x2="175" y2="9" />
			</g>
		{:else if scene === 'spring'}
			<circle cx="198" cy="28" r="13" fill="#fff0ba" opacity="0.75" />
			<circle cx="198" cy="28" r="8" fill="#ffe07a" />
		{:else if scene === 'autumn'}
			<circle cx="196" cy="42" r="15" fill="#ffd37a" opacity="0.8" />
			<circle cx="196" cy="42" r="10" fill="#ffc247" />
		{:else}
			<circle cx="198" cy="28" r="10" fill="#f3f9ff" opacity="0.9" />
		{/if}
		<g
			fill={scene === 'winter' ? '#e2ecf6' : '#ffffff'}
			opacity={scene === 'autumn' ? '0.7' : '0.9'}
		>
			{#if scene === 'spring'}
				<ellipse cx="44" cy="34" rx="20" ry="8" /><ellipse cx="58" cy="29" rx="14" ry="7" />
				<ellipse cx="120" cy="48" rx="14" ry="5" />
			{:else if scene === 'summer'}
				<ellipse cx="48" cy="28" rx="17" ry="7" /><ellipse cx="60" cy="24" rx="12" ry="6" />
				<ellipse cx="150" cy="58" rx="14" ry="5" />
			{:else if scene === 'autumn'}
				<ellipse cx="52" cy="34" rx="22" ry="8" /><ellipse cx="68" cy="29" rx="15" ry="7" />
				<ellipse cx="128" cy="24" rx="16" ry="6" />
			{:else}
				<ellipse cx="46" cy="30" rx="22" ry="9" /><ellipse cx="64" cy="25" rx="16" ry="8" />
				<ellipse cx="126" cy="40" rx="18" ry="7" />
			{/if}
		</g>
		<path
			d="M0,110 Q55,88 112,104 T240,98 V160 H0 Z"
			fill={scene === 'spring'
				? '#b5dd9a'
				: scene === 'summer'
					? '#8ecb7a'
					: scene === 'autumn'
						? '#d9a55a'
						: '#d7e5f2'}
		/>
		<path
			d="M0,126 Q58,114 118,124 T240,120 V160 H0 Z"
			fill={scene === 'spring'
				? '#8fce6e'
				: scene === 'summer'
					? '#65b55a'
					: scene === 'autumn'
						? '#c98a3f'
						: '#f3f9fe'}
		/>
		<g>
			<rect
				x="160"
				y="92"
				width="50"
				height="34"
				rx="3"
				fill={scene === 'winter' ? '#f3e9dc' : '#f8ebd4'}
				stroke="#b88a5a"
				stroke-width="1.5"
			/>
			<path d="M154,94 L185,72 L216,94 Z" fill={scene === 'autumn' ? '#a84f38' : '#c85a45'} />
			{#if scene === 'winter'}
				<path
					d="M154,94 L185,72 L216,94"
					fill="none"
					stroke="#f8fcff"
					stroke-width="5"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
				<rect x="170" y="121" width="24" height="5" rx="2.5" fill="#f8fcff" />
			{/if}
			<rect x="179" y="104" width="12" height="22" rx="2" fill="#8f5d3a" />
			<rect
				x="166"
				y="100"
				width="9"
				height="9"
				rx="2"
				fill="#ffe08a"
				stroke="#8f5d3a"
				stroke-width="1.2"
			/>
			<rect
				x="196"
				y="100"
				width="9"
				height="9"
				rx="2"
				fill="#ffe08a"
				stroke="#8f5d3a"
				stroke-width="1.2"
			/>
			{#if scene === 'autumn'}
				<g fill="#ffffff" opacity="0.6">
					<circle cx="208" cy="68" r="4" /><circle cx="213" cy="60" r="5" />
				</g>
			{:else if scene === 'winter'}
				<g fill="#ffffff" opacity="0.65">
					<circle cx="209" cy="68" r="4" /><circle cx="214" cy="61" r="4.5" />
				</g>
			{/if}
		</g>
		<g>
			<rect x="58" y="82" width="10" height="42" rx="3" fill="#8a5a3b" />
			{#if scene === 'winter'}
				<path
					d="M63,88 L42,70 M63,94 L86,74 M63,84 L64,58 M54,84 L36,86 M72,84 L90,88"
					stroke="#8a5a3b"
					stroke-width="4"
					stroke-linecap="round"
					fill="none"
				/>
				<path
					d="M42,69 Q49,62 56,67 M86,73 Q77,65 69,70 M48,82 Q55,74 61,78 M65,64 Q70,59 75,62"
					stroke="#f8fcff"
					stroke-width="4"
					stroke-linecap="round"
					fill="none"
				/>
			{:else if scene === 'spring'}
				<circle cx="63" cy="70" r="26" fill="#f4abc5" />
				<circle cx="44" cy="78" r="16" fill="#f8bfd4" />
				<circle cx="82" cy="76" r="17" fill="#f0a0be" />
				<circle cx="53" cy="59" r="7" fill="#ffd6e4" />
				<circle cx="76" cy="62" r="6" fill="#ffd6e4" />
				<circle cx="62" cy="84" r="5" fill="#97d06c" />
				<circle cx="46" cy="66" r="3.5" fill="#97d06c" />
				<circle cx="86" cy="68" r="3.5" fill="#97d06c" />
			{:else if scene === 'summer'}
				<circle cx="63" cy="68" r="28" fill="#4f9f4a" />
				<circle cx="44" cy="76" r="17" fill="#63b358" />
				<circle cx="82" cy="74" r="18" fill="#59a950" />
				<circle cx="54" cy="56" r="11" fill="#77c569" />
				<circle cx="74" cy="58" r="8" fill="#6fbe61" />
			{:else}
				<circle cx="63" cy="70" r="26" fill="#e08a2e" />
				<circle cx="44" cy="78" r="16" fill="#cc6622" />
				<circle cx="82" cy="76" r="17" fill="#f0a23e" />
				<circle cx="54" cy="60" r="8" fill="#f6bf5b" />
				<circle cx="74" cy="62" r="6.5" fill="#b8541d" />
				<circle cx="63" cy="84" r="5" fill="#f4b24a" />
			{/if}
		</g>
		{#if scene === 'spring'}
			<g>
				<line x1="30" y1="142" x2="30" y2="134" stroke="#4f9a4a" stroke-width="2" />
				<circle cx="30" cy="132" r="4" fill="#f4a3c0" /><circle
					cx="30"
					cy="132"
					r="1.5"
					fill="#fff3b0"
				/>
				<line x1="108" y1="148" x2="108" y2="140" stroke="#4f9a4a" stroke-width="2" />
				<circle cx="108" cy="138" r="4" fill="#ffe27a" /><circle
					cx="108"
					cy="138"
					r="1.4"
					fill="#e08a2e"
				/>
				<line x1="148" y1="140" x2="148" y2="132" stroke="#4f9a4a" stroke-width="2" />
				<circle cx="148" cy="130" r="3.6" fill="#ffffff" /><circle
					cx="148"
					cy="130"
					r="1.3"
					fill="#ffd23f"
				/>
				<g fill="#f7c0d8">
					<ellipse cx="92" cy="136" rx="3" ry="1.6" transform="rotate(-25 92 136)" />
					<ellipse cx="84" cy="150" rx="2.6" ry="1.5" transform="rotate(20 84 150)" />
				</g>
				<g fill="#ffe27a" opacity="0.95">
					<circle cx="176" cy="142" r="2.4" /><circle cx="194" cy="148" r="2" />
					<circle cx="206" cy="138" r="2.2" />
				</g>
			</g>
		{:else if scene === 'summer'}
			<g>
				<g fill="#ffffff">
					<circle cx="32" cy="140" r="3.4" /><circle cx="108" cy="146" r="3" />
					<circle cx="148" cy="138" r="3.2" /><circle cx="176" cy="150" r="2.6" />
					<circle cx="208" cy="140" r="3" />
				</g>
				<g fill="#ffd23f">
					<circle cx="32" cy="140" r="1.5" /><circle cx="108" cy="146" r="1.3" />
					<circle cx="148" cy="138" r="1.4" /><circle cx="176" cy="150" r="1.2" />
					<circle cx="208" cy="140" r="1.3" />
				</g>
				<g fill="#9fe28a">
					<circle cx="116" cy="52" r="1.6" /><circle cx="128" cy="68" r="1.3" />
					<circle cx="118" cy="66" r="1.1" />
				</g>
			</g>
		{:else if scene === 'autumn'}
			<g>
				<g fill="#e07a2f">
					<ellipse cx="28" cy="140" rx="3.4" ry="1.8" transform="rotate(-25 28 140)" />
					<ellipse cx="106" cy="146" rx="3" ry="1.6" transform="rotate(20 106 146)" />
					<ellipse cx="148" cy="138" rx="3.2" ry="1.7" transform="rotate(-15 148 138)" />
				</g>
				<g fill="#c45c26">
					<ellipse cx="88" cy="150" rx="2.8" ry="1.5" transform="rotate(30 88 150)" />
					<ellipse cx="176" cy="142" rx="3" ry="1.6" transform="rotate(-30 176 142)" />
					<ellipse cx="210" cy="150" rx="2.6" ry="1.5" transform="rotate(15 210 150)" />
				</g>
				<g fill="#f0a04b">
					<ellipse cx="44" cy="70" rx="2.4" ry="1.4" transform="rotate(30 44 70)" />
					<ellipse cx="96" cy="86" rx="2.6" ry="1.4" transform="rotate(-20 96 86)" />
					<ellipse cx="120" cy="60" rx="2.2" ry="1.3" transform="rotate(40 120 60)" />
					<ellipse cx="30" cy="98" rx="2.4" ry="1.4" transform="rotate(-35 30 98)" />
				</g>
			</g>
		{:else}
			<g>
				<circle cx="116" cy="140" r="10" fill="#f8fcff" stroke="#cfe2f1" stroke-width="1.5" />
				<circle cx="116" cy="124" r="7" fill="#f8fcff" stroke="#cfe2f1" stroke-width="1.5" />
				<circle cx="113.5" cy="122.5" r="1" fill="#4a342e" />
				<circle cx="118.5" cy="122.5" r="1" fill="#4a342e" />
				<path d="M116,124.5 L120,126 L116,127 Z" fill="#ef8c3b" />
				<path
					d="M109,128 Q116,131 123,128"
					stroke="#5aa9e6"
					stroke-width="2.2"
					fill="none"
					stroke-linecap="round"
				/>
				<g stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity="0.95">
					<path d="M34,24 V32 M30,28 H38 M31.5,25.5 L36.5,30.5 M36.5,25.5 L31.5,30.5" />
					<path d="M110,44 V50 M107,47 H113 M108,45 L112,49 M112,45 L108,49" />
					<path d="M170,132 V138 M167,135 H173 M168,133 L172,137 M172,133 L168,137" />
				</g>
				<g fill="#ffffff" opacity="0.95">
					<circle cx="44" cy="122" r="2" /><circle cx="90" cy="132" r="1.8" />
					<circle cx="140" cy="146" r="1.8" /><circle cx="192" cy="144" r="1.6" />
					<circle cx="208" cy="130" r="1.8" /><circle cx="26" cy="106" r="1.5" />
				</g>
			</g>
		{/if}
	</svg>
{/snippet}

{#snippet trainArt()}
	<svg class="st-train-svg" viewBox="0 0 120 70" aria-hidden="true">
		<g class="st-smoke">
			<circle cx="26" cy="14" r="6" fill="#ffffff" opacity="0.85" />
			<circle cx="16" cy="7" r="4.5" fill="#ffffff" opacity="0.7" />
			<circle cx="36" cy="6" r="4" fill="#ffffff" opacity="0.6" />
		</g>
		<rect x="22" y="24" width="8" height="14" rx="2" fill="#3d4a5c" />
		<rect x="19" y="20" width="14" height="5" rx="2.5" fill="#3d4a5c" />
		<rect x="14" y="36" width="48" height="20" rx="8" fill="#e2574f" />
		<rect x="14" y="43" width="48" height="4" fill="#f5c542" opacity="0.9" />
		<rect x="58" y="24" width="34" height="32" rx="5" fill="#3e88c9" />
		<rect x="64" y="30" width="22" height="12" rx="2.5" fill="#d6efff" />
		<rect x="54" y="54" width="44" height="6" rx="3" fill="#2d3748" />
		<circle cx="30" cy="58" r="8" fill="#2d3748" /><circle cx="30" cy="58" r="3" fill="#f5c542" />
		<circle cx="50" cy="58" r="8" fill="#2d3748" /><circle cx="50" cy="58" r="3" fill="#f5c542" />
		<circle cx="78" cy="58" r="8" fill="#2d3748" /><circle cx="78" cy="58" r="3" fill="#f5c542" />
		<circle cx="15" cy="40" r="3.5" fill="#ffe9a6" />
	</svg>
{/snippet}

<svelte:head>
	<title>Lumi — Seasons redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.season_name()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 · not shipped</span>
		<h1>Seasons — 3 mechanics</h1>
		<p>
			Learning goal: <strong>See a scene. Tap spring, summer, autumn, or winter.</strong>
			Three genuinely different ways to recognise the season in a picture and pick its word:
			<strong>A Season wheel</strong>, <strong>B Season mail</strong> and
			<strong>C Season railway</strong>. Each runs the same four demo boards (2 choices → 3 choices
			→ 3 neighbouring choices → all 4 seasons) with wrong answers wobbling coral, a short lock and
			Try again!. Play all three, then pick one. The scene pictures here are temporary
			illustrations; the realistic 3D film
			<code>season.spring/summer/autumn/winter</code> scene stickers will be generated for the iteration
			round.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Seasons mechanics">
		{#each PROTOTYPE_MECHANICS as item (item.key)}
			<button
				class="proto-tab"
				class:active={iteration === item.key}
				type="button"
				role="tab"
				aria-selected={iteration === item.key}
				data-tab={item.key}
				onclick={() => (iteration = item.key)}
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
				{#if swDone}
					<div class="proto-done">
						<Confetti />
						<span class="proto-done-mark" aria-hidden="true">✓</span>
						<h2>Season wheel complete!</h2>
						<p>All 4 seasonal scenes are matched on the year wheel.</p>
						<button class="btn" type="button" onclick={swStart}>Play again</button>
					</div>
				{:else if swCurrent}
					<p class="proto-kicker">Board {swBoard + 1} of {TOTAL_DEMO_BOARDS} · {swCurrent.label}</p>
					<h2 class="proto-title">{m.season_prompt()}</h2>
					<p class="proto-sub">
						Look at the picture in the middle of the year wheel, then tap the season word that
						matches it.
					</p>
					<div class="sw-stage" data-feedback={swFeedback ?? ''} data-board={swCurrent.id}>
						<span class="sw-sunbeam" aria-hidden="true"></span>
						<div class="sw-wheel">
							<span class="sw-rim" aria-hidden="true"></span>
							<div
								class="sw-hub"
								class:correct={swFeedback === 'correct'}
								class:wrong={swFeedback === 'wrong'}
							>
								<div class="sw-scene-wrap">{@render sceneArt(swCurrent.scene, 'wheel')}</div>
								{#if swFeedback === 'correct'}{@render sparks()}{/if}
							</div>
							{#each wheelPositions(swCurrent.options.length) as pos, index (index)}
								{@const option = swCurrent.options[index]}
								<button
									class="sw-medallion"
									class:correct={swCorrect === option}
									class:shake={swFeedback === 'wrong' && swWrong === option}
									class:faded={swLocked && swCorrect !== option && swWrong !== option}
									style={`--cos:${pos.cos.toFixed(4)}; --sin:${pos.sin.toFixed(4)};`}
									type="button"
									data-season={option}
									disabled={swLocked}
									onclick={() => swPick(option)}
								>
									{@render emblem(option)}
									<span class="sw-word">{labelFor(option)}</span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback"
						class:good={swFeedback === 'correct'}
						class:retry={swFeedback === 'wrong'}
						data-feedback={swFeedback ?? ''}
					>
						{#if swFeedback === 'correct'}{m.correctTap()}{:else if swFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					<div class="pips" aria-hidden="true">
						{#each swPips as done, index (index)}<span class="pip" class:full={done}></span>{/each}
					</div>
				{/if}
			{:else if iteration === 'B'}
				{#if smDone}
					<div class="proto-done">
						<Confetti />
						<span class="proto-done-mark" aria-hidden="true">✓</span>
						<h2>Season mail complete!</h2>
						<p>All 4 postcards are in the right mailboxes.</p>
						<button class="btn" type="button" onclick={smStart}>Play again</button>
					</div>
				{:else if smCurrent}
					<p class="proto-kicker">Board {smBoard + 1} of {TOTAL_DEMO_BOARDS} · {smCurrent.label}</p>
					<h2 class="proto-title">{m.season_prompt()}</h2>
					<p class="proto-sub">
						Look at the postcard, then tap its mailbox or drag the postcard into the right mailbox.
					</p>
					<div
						class="sm-stage"
						bind:this={smStageEl}
						data-feedback={smFeedback ?? ''}
						data-phase={smPhase}
						data-board={smCurrent.id}
					>
						<div class="sm-desk">
							{#if smPhase !== 'idle' && smTarget}
								<div class="sm-sent-note" class:landed={smPhase === 'landed'} aria-hidden="true">
									<span class="sm-sent-mark">{smPhase === 'landed' ? '✓' : '✉'}</span>
									<span>{smPhase === 'landed' ? 'Posted!' : 'Sending…'}</span>
								</div>
							{/if}
							<div
								class="sm-postcard"
								class:sent={smPhase !== 'idle'}
								class:shake={smWrong !== null}
								bind:this={smCardEl}
								role="img"
								aria-label={labelFor(smCurrent.scene)}
								data-postcard
								onpointerdown={smPointerDown}
							>
								<span class="sm-stamp" aria-hidden="true">★</span>
								<div class="sm-photo">{@render sceneArt(smCurrent.scene, 'card')}</div>
								<p class="sm-card-caption">{m.season_prompt()}</p>
							</div>
						</div>
						<div class="sm-mailboxes cols-{smCurrent.options.length}">
							{#each smCurrent.options as option (option)}
								<button
									class="sm-box"
									class:over={smDragging && smOver === option}
									class:shake={smWrong === option}
									class:flying-to={smPhase === 'flying' && smTarget === option}
									class:filled={smPhase === 'landed' && smTarget === option}
									class:faded={smBusy && smTarget !== option && smWrong !== option}
									type="button"
									data-sm-box={option}
									disabled={smBusy}
									onclick={() => smPost(option)}
								>
									<span class="sm-flag" aria-hidden="true"></span>
									<span class="sm-roof" aria-hidden="true"></span>
									<span class="sm-slot" aria-hidden="true"></span>
									<span class="sm-box-label">
										{@render emblem(option)}<span>{labelFor(option)}</span>
									</span>
									{#if smPhase === 'landed' && smTarget === option}{@render sparks()}{/if}
								</button>
							{/each}
						</div>
						{#if smGhost}
							<div
								class="sm-ghost"
								style={`left:${smGhost.x}px; top:${smGhost.y}px;`}
								aria-hidden="true"
							>
								<div class="sm-photo">{@render sceneArt(smCurrent.scene, 'ghost')}</div>
							</div>
						{/if}
						{#if smFlight}
							<div
								class="sm-flight"
								aria-hidden="true"
								style={`left:${smFlight.left}px; top:${smFlight.top}px; width:${smFlight.width}px; height:${smFlight.height}px; --fly-x:${smFlight.dx}px; --fly-y:${smFlight.dy}px; --fly-s:${smFlight.scale};`}
							>
								<div class="sm-flight-inner">{@render sceneArt(smCurrent.scene, 'flight')}</div>
							</div>
						{/if}
					</div>
					<p
						class="feedback"
						class:good={smFeedback === 'correct'}
						class:retry={smFeedback === 'wrong'}
						data-feedback={smFeedback ?? ''}
					>
						{#if smFeedback === 'correct'}{m.correctTap()}{:else if smFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					<div class="pips" aria-hidden="true">
						{#each smPips as done, index (index)}<span class="pip" class:full={done}></span>{/each}
					</div>
				{/if}
			{:else if stDone}
				<div class="proto-done">
					<Confetti />
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Season railway complete!</h2>
					<p>The toy train visited all four seasonal stations.</p>
					<button class="btn" type="button" onclick={stStart}>Play again</button>
				</div>
			{:else if stCurrent}
				<p class="proto-kicker">Board {stBoard + 1} of {TOTAL_DEMO_BOARDS} · {stCurrent.label}</p>
				<h2 class="proto-title">{m.season_prompt()}</h2>
				<p class="proto-sub">
					Look at the picture board, then tap the station sign that matches the season. The toy
					train rolls there.
				</p>
				<div
					class="st-stage"
					data-feedback={stFeedback ?? ''}
					data-phase={stPhase}
					data-board={stCurrent.id}
				>
					<div class="st-board">
						<span class="st-board-pin p1" aria-hidden="true"></span>
						<span class="st-board-pin p2" aria-hidden="true"></span>
						<div
							class="st-scene-wrap"
							class:correct={stPhase === 'landed'}
							class:wrong={stPhase === 'wrong'}
						>
							{@render sceneArt(stCurrent.scene, 'rail')}
							{#if stPhase === 'landed'}{@render sparks()}{/if}
						</div>
						<p class="st-board-caption">{m.season_prompt()}</p>
					</div>
					<div class="st-railway">
						<div class="st-stations" style={`--n:${stCurrent.options.length};`}>
							{#each stCurrent.options as option (option)}
								<button
									class="st-station"
									class:shake={stPhase === 'wrong' && stWrong === option}
									class:arrived={stPhase === 'landed' && stTarget === option}
									class:flying-to={stPhase === 'moving' && stTarget === option}
									class:faded={stPhase !== 'idle' && stTarget !== option && stWrong !== option}
									type="button"
									data-station={option}
									disabled={stPhase !== 'idle'}
									onclick={() => stGo(option)}
								>
									<span class="st-sign">
										{@render emblem(option)}
										<span>{labelFor(option)}</span>
									</span>
									<span class="st-hut" aria-hidden="true">
										<i class="roof"></i><i class="wall"></i><i class="door"></i>
									</span>
									{#if stPhase === 'landed' && stTarget === option}{@render sparks()}{/if}
								</button>
							{/each}
						</div>
						<div class="st-track" aria-hidden="true">
							<span class="st-rail top"></span>
							<span class="st-rail bottom"></span>
							<span class="st-sleepers"></span>
						</div>
						<div
							class="st-train"
							class:no-move={stNoMove}
							class:moving={stPhase === 'moving'}
							class:landed={stPhase === 'landed'}
							style={`left:${stTrainLeft}%;`}
							aria-hidden="true"
						>
							{@render trainArt()}
						</div>
					</div>
				</div>
				<p
					class="feedback"
					class:good={stFeedback === 'correct'}
					class:retry={stFeedback === 'wrong'}
					data-feedback={stFeedback ?? ''}
				>
					{#if stFeedback === 'correct'}{m.correctTap()}{:else if stFeedback === 'wrong'}{m.tryAgain()}{/if}
				</p>
				<div class="pips" aria-hidden="true">
					{#each stPips as done, index (index)}<span class="pip" class:full={done}></span>{/each}
				</div>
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
					<dt>Scene</dt>
					<dd data-state="scene">{statePanel.scene}</dd>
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
</div>

<svelte:window
	onpointermove={smPointerMove}
	onpointerup={smPointerUp}
	onpointercancel={smPointerCancel}
/>

<style>
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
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
		font-size: 0.95rem;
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
		gap: 0.65rem;
		padding: 0.65rem 0.75rem;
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
	}

	.proto-tab-copy strong {
		font-size: 0.95rem;
	}

	.proto-tab-copy small {
		margin-top: 0.15rem;
		font-size: 0.74rem;
		color: var(--ink-soft);
	}

	.proto-work {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 16.5rem;
		gap: 1rem;
		align-items: start;
	}

	.proto-play-card {
		padding: 1.2rem 1.25rem 1.1rem;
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
		font-size: 1.85rem;
	}

	.proto-sub {
		margin: 0 auto 0.85rem;
		max-width: 32rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.9rem;
		line-height: 1.4;
	}

	.feedback {
		min-height: 1.6rem;
		margin: 0.55rem 0 0.25rem;
		text-align: center;
		font-size: 1.05rem;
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
		gap: 0.35rem;
	}

	.proto-state dl div {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		font-size: 0.82rem;
		border-bottom: 1px dashed #f0e2cc;
		padding-bottom: 0.25rem;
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

	.proto-done {
		position: relative;
		text-align: center;
		padding: 1.5rem 0.5rem 1.2rem;
	}

	.proto-done-mark {
		display: grid;
		place-items: center;
		width: 3.2rem;
		height: 3.2rem;
		margin: 0 auto 0.5rem;
		border-radius: 999px;
		background: #e5f6e3;
		color: #3f8f42;
		font-size: 1.7rem;
		font-weight: 800;
		border: 2px solid #8bd08d;
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.65rem;
	}

	.proto-done p {
		margin: 0 0 0.8rem;
		color: var(--ink-soft);
	}

	/* scene + emblem + sparks ------------------------------------------------ */
	.ss-scene {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sp-emblem {
		width: 1.55rem;
		height: 1.55rem;
		flex: none;
		display: grid;
		place-items: center;
		border-radius: 999px;
		padding: 0.28rem;
	}

	.sp-emblem svg {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sp-emblem-spring {
		background: #fde2ec;
		color: #d95f8a;
	}
	.sp-emblem-summer {
		background: #fff0bf;
		color: #d99412;
	}
	.sp-emblem-autumn {
		background: #fbe2c9;
		color: #c9661f;
	}
	.sp-emblem-winter {
		background: #ddeefb;
		color: #3f86b8;
	}

	.sp-sparks {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 6;
	}

	.sp-spark {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: sp-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.sp-spark:nth-child(even) {
		background: #f08a4b;
		box-shadow: 0 0 0 2px #ffe1c7;
	}

	.sp-spark:nth-child(3n) {
		background: #67b96a;
		box-shadow: 0 0 0 2px #dff3dd;
	}

	@keyframes sp-spark {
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

	@keyframes proto-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-5px) rotate(-2deg);
		}
		40% {
			transform: translateX(5px) rotate(2deg);
		}
		60% {
			transform: translateX(-4px) rotate(-1.5deg);
		}
		80% {
			transform: translateX(3px) rotate(1deg);
		}
	}

	@keyframes proto-shake-centered {
		0%,
		100% {
			transform: translate(-50%, -50%) rotate(0deg);
		}
		20% {
			transform: translate(calc(-50% - 5px), -50%) rotate(-2deg);
		}
		40% {
			transform: translate(calc(-50% + 5px), -50%) rotate(2deg);
		}
		60% {
			transform: translate(calc(-50% - 4px), -50%) rotate(-1.5deg);
		}
		80% {
			transform: translate(calc(-50% + 3px), -50%) rotate(1deg);
		}
	}

	/* A — Season wheel ------------------------------------------------------- */
	.sw-stage {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 26rem;
		padding: 1.35rem 1rem;
		border-radius: 1.3rem;
		border: 1px solid #e2c69b;
		background: radial-gradient(circle at 50% 32%, #fff4de 0%, #f6e3c2 55%, #e8cea2 100%);
		overflow: hidden;
	}

	.sw-sunbeam {
		position: absolute;
		inset: -25% -15% auto auto;
		width: 75%;
		height: 160%;
		background: linear-gradient(115deg, rgba(255, 255, 255, 0.42), transparent 62%);
		transform: rotate(10deg);
		pointer-events: none;
	}

	.sw-wheel {
		--ring-r: 37%;
		position: relative;
		width: min(25rem, 100%);
		aspect-ratio: 1;
		z-index: 1;
	}

	.sw-rim {
		position: absolute;
		inset: 3%;
		border-radius: 50%;
		border: 0.35rem solid #b57b42;
		background: radial-gradient(circle at 35% 28%, #eec188, #cf9558 55%, #ab7038 100%);
		box-shadow:
			inset 0 0 0 0.5rem rgba(122, 76, 35, 0.22),
			inset 0 0.45rem 0.9rem rgba(255, 255, 255, 0.32),
			0 1rem 2rem rgba(120, 75, 30, 0.22);
	}

	.sw-rim::before {
		content: '';
		position: absolute;
		inset: 11%;
		border-radius: 50%;
		border: 0.28rem dashed rgba(255, 247, 230, 0.55);
	}

	.sw-hub {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 51%;
		aspect-ratio: 1;
		transform: translate(-50%, -50%);
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: #fffaf0;
		box-shadow:
			inset 0 0 0 0.3rem #e2b77f,
			0 0.5rem 1rem rgba(120, 75, 30, 0.22);
		z-index: 2;
		transition:
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.sw-hub.correct {
		box-shadow:
			inset 0 0 0 0.3rem #67b96a,
			0 0 0 0.38rem rgba(103, 185, 106, 0.4),
			0 0.5rem 1rem rgba(120, 75, 30, 0.22);
		transform: translate(-50%, -50%) scale(1.04);
	}

	.sw-hub.wrong {
		animation: proto-shake-centered 420ms ease;
	}

	.sw-scene-wrap {
		width: 79%;
		aspect-ratio: 1;
		border-radius: 50%;
		overflow: hidden;
		border: 3px solid #ffffff;
		box-shadow: 0 0.25rem 0.7rem rgba(90, 55, 20, 0.26);
		background: #e8d8bf;
	}

	.sw-medallion {
		position: absolute;
		left: calc(50% + var(--cos) * var(--ring-r));
		top: calc(50% + var(--sin) * var(--ring-r));
		transform: translate(-50%, -50%);
		display: flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.42rem 0.8rem 0.42rem 0.5rem;
		border-radius: 999px;
		border: 2.5px solid #b57b42;
		background: #fffdf7;
		color: #4a342e;
		font-weight: 800;
		font-size: 0.98rem;
		white-space: nowrap;
		cursor: pointer;
		z-index: 3;
		box-shadow:
			0 0.28rem 0 rgba(120, 75, 30, 0.24),
			0 0.45rem 0.8rem rgba(90, 55, 20, 0.18);
		transition:
			transform 140ms ease,
			box-shadow 140ms ease,
			background 140ms ease,
			opacity 140ms ease;
	}

	.sw-medallion:hover:not(:disabled) {
		transform: translate(-50%, -50%) scale(1.06);
	}

	.sw-medallion:active:not(:disabled) {
		transform: translate(-50%, -50%) scale(0.97);
	}

	.sw-medallion:disabled {
		cursor: default;
	}

	.sw-medallion.correct {
		background: #e8f7e6;
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.28rem rgba(103, 185, 106, 0.34),
			0 0.35rem 0 rgba(79, 159, 74, 0.26);
		transform: translate(-50%, -50%) scale(1.08);
	}

	.sw-medallion.shake {
		background: #ffe9e7;
		border-color: #e4574f;
		animation: proto-shake-centered 420ms ease;
	}

	.sw-medallion.faded {
		opacity: 0.48;
	}

	.sw-word {
		line-height: 1;
	}

	/* B — Season mail -------------------------------------------------------- */
	.sm-stage {
		position: relative;
		padding: 1.1rem 1rem 1rem;
		border-radius: 1.3rem;
		border: 1px solid #e2c69b;
		background: linear-gradient(160deg, #f9edd9, #f3dfc0 58%, #ead0a8);
		overflow: hidden;
	}

	.sm-stage::before {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.14) 0 2px,
			transparent 2px 46px
		);
		pointer-events: none;
	}

	.sm-desk {
		display: flex;
		justify-content: center;
		margin-bottom: 1.1rem;
		position: relative;
		z-index: 1;
	}

	.sm-sent-note {
		position: absolute;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%) rotate(-1.5deg);
		z-index: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.2rem;
		width: min(13rem, 70%);
		min-height: 5.2rem;
		padding: 0.55rem;
		border-radius: 0.7rem;
		border: 2px dashed #c8a878;
		background: rgba(255, 253, 247, 0.82);
		color: #9a744a;
		font-weight: 800;
		font-size: 0.95rem;
	}

	.sm-sent-note.landed {
		border-color: #67b96a;
		background: #f4fcf3;
		color: #3f8f42;
	}

	.sm-sent-mark {
		font-size: 1.5rem;
		line-height: 1;
	}

	.sm-postcard {
		position: relative;
		width: min(19rem, 84%);
		padding: 0.6rem 0.6rem 0.5rem;
		border-radius: 0.7rem;
		background: #fffdf7;
		box-shadow:
			0 0.45rem 1.1rem rgba(96, 62, 30, 0.28),
			0 0 0 1px #eadbc3;
		transform: rotate(-1.5deg);
		cursor: grab;
		touch-action: none;
		user-select: none;
		transition: visibility 0s linear 0s;
	}

	.sm-postcard.sent {
		visibility: hidden;
		transition: visibility 0s linear 0s;
	}

	.sm-postcard.shake {
		animation: proto-shake 420ms ease;
	}

	.sm-photo {
		aspect-ratio: 3 / 2;
		border-radius: 0.45rem;
		overflow: hidden;
		background: #e8d8bf;
	}

	.sm-stamp {
		position: absolute;
		top: 0.95rem;
		right: 0.95rem;
		z-index: 2;
		width: 1.75rem;
		height: 2rem;
		display: grid;
		place-items: center;
		border-radius: 0.25rem;
		border: 2px dashed #d99a4e;
		background: #fbe7b5;
		color: #c96b4a;
		font-size: 0.85rem;
		transform: rotate(4deg);
		box-shadow: 0 2px 4px rgba(90, 55, 20, 0.2);
	}

	.sm-card-caption {
		margin: 0.42rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 800;
		color: #7a5a3a;
	}

	.sm-mailboxes {
		position: relative;
		z-index: 1;
		display: grid;
		gap: 0.65rem;
	}

	.sm-mailboxes.cols-2 {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		max-width: 28rem;
		margin: 0 auto;
	}

	.sm-mailboxes.cols-3 {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}

	.sm-mailboxes.cols-4 {
		grid-template-columns: repeat(4, minmax(0, 1fr));
	}

	.sm-box {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		min-width: 0;
		min-height: 8.4rem;
		padding: 1.5rem 0.35rem 0.55rem;
		border-radius: 0.9rem 0.9rem 0.6rem 0.6rem;
		border: 2.5px solid #b0794a;
		background: #fffdf7;
		color: #4a342e;
		cursor: pointer;
		box-shadow:
			0 0.28rem 0 rgba(120, 75, 30, 0.22),
			0 0.4rem 0.7rem rgba(90, 55, 20, 0.15);
		transition:
			transform 140ms ease,
			box-shadow 140ms ease,
			background 140ms ease,
			border-color 140ms ease,
			opacity 140ms ease;
	}

	.sm-box:disabled {
		cursor: default;
	}

	.sm-box.over {
		transform: translateY(-4px) scale(1.04);
		border-color: #f5a623;
		background: #fff6df;
		box-shadow:
			0 0 0 0.3rem rgba(245, 166, 35, 0.32),
			0 0.4rem 0.8rem rgba(90, 55, 20, 0.2);
	}

	.sm-box.shake {
		border-color: #e4574f;
		background: #ffe9e7;
		animation: proto-shake 420ms ease;
	}

	.sm-box.flying-to {
		border-color: #5aa9e6;
		background: #f3fbff;
		box-shadow:
			0 0 0 0.28rem rgba(90, 169, 230, 0.28),
			0 0.28rem 0 rgba(120, 75, 30, 0.22);
	}

	.sm-box.filled {
		border-color: #4f9f4a;
		background: #e9f8e7;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.32),
			0 0.35rem 0 rgba(79, 159, 74, 0.24);
		transform: translateY(-3px);
	}

	.sm-box.faded {
		opacity: 0.48;
	}

	.sm-roof {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1rem;
		border-radius: 0.6rem 0.6rem 0 0;
		background: linear-gradient(180deg, #e9b06e, #d89654);
		border-bottom: 2px solid #b0794a;
	}

	.sm-flag {
		position: absolute;
		right: 0.5rem;
		top: 0.45rem;
		width: 1.15rem;
		height: 1.5rem;
		z-index: 2;
	}

	.sm-flag::before {
		content: '';
		position: absolute;
		left: 2px;
		top: 0;
		width: 2.5px;
		height: 100%;
		border-radius: 2px;
		background: #8f6b47;
	}

	.sm-flag::after {
		content: '';
		position: absolute;
		left: 4px;
		bottom: 2px;
		width: 0.8rem;
		height: 0.62rem;
		background: #e4574f;
		clip-path: polygon(0 0, 100% 50%, 0 100%);
		transform-origin: left bottom;
		transform: rotate(62deg) scale(0.9);
		transition:
			transform 220ms ease,
			background 220ms ease;
	}

	.sm-box.filled .sm-flag::after {
		transform: rotate(0deg);
		background: #4f9f4a;
	}

	.sm-slot {
		display: block;
		width: 62%;
		height: 0.46rem;
		border-radius: 999px;
		background: #5c402a;
		box-shadow: inset 0 2px 0 rgba(0, 0, 0, 0.28);
		margin-bottom: 0.42rem;
		flex: none;
	}

	.sm-box-label {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.22rem;
		min-width: 0;
		font-size: 0.96rem;
		font-weight: 800;
		line-height: 1.05;
		text-align: center;
	}

	.sm-box-label .sp-emblem {
		width: 1.5rem;
		height: 1.5rem;
	}

	.sm-ghost {
		position: fixed;
		z-index: 80;
		width: 10.5rem;
		padding: 0.4rem;
		border-radius: 0.6rem;
		background: #fffdf7;
		box-shadow: 0 0.7rem 1.4rem rgba(60, 35, 15, 0.35);
		transform: translate(-50%, -50%) rotate(-4deg) scale(1.04);
		pointer-events: none;
	}

	.sm-ghost .sm-photo {
		border-radius: 0.35rem;
	}

	.sm-flight {
		position: fixed;
		z-index: 70;
		border-radius: 0.6rem;
		overflow: hidden;
		background: #fffdf7;
		box-shadow: 0 0.7rem 1.4rem rgba(60, 35, 15, 0.35);
		pointer-events: none;
		transform-origin: top left;
		animation: sm-fly 420ms cubic-bezier(0.3, 0.7, 0.3, 1) forwards;
	}

	.sm-flight-inner {
		width: 100%;
		height: 100%;
	}

	@keyframes sm-fly {
		from {
			transform: translate(0, 0) scale(1) rotate(-1.5deg);
		}
		to {
			transform: translate(var(--fly-x), var(--fly-y)) scale(var(--fly-s)) rotate(4deg);
		}
	}

	/* C — Season railway ----------------------------------------------------- */
	.st-stage {
		position: relative;
		padding: 1.15rem 1rem 0.9rem;
		border-radius: 1.3rem;
		border: 1px solid #d9c9a8;
		background: linear-gradient(180deg, #eaf5e1 0%, #f8f0df 55%, #f0dfc2 100%);
		overflow: hidden;
	}

	.st-board {
		position: relative;
		width: min(25rem, 92%);
		margin: 0 auto 0.7rem;
		padding: 0.55rem 0.55rem 0.4rem;
		border-radius: 1rem;
		border: 0.38rem solid #c18a52;
		background: #fffdf7;
		box-shadow:
			0 0.45rem 0 rgba(120, 75, 30, 0.22),
			0 0.75rem 1.2rem rgba(90, 55, 20, 0.18);
		transform: rotate(-0.8deg);
	}

	.st-board-pin {
		position: absolute;
		top: -0.9rem;
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #f6d27a, #c68b32);
		box-shadow: 0 2px 2px rgba(80, 50, 20, 0.4);
		z-index: 2;
	}

	.st-board-pin.p1 {
		left: 1.3rem;
	}
	.st-board-pin.p2 {
		right: 1.3rem;
	}

	.st-scene-wrap {
		position: relative;
		aspect-ratio: 3 / 2;
		border-radius: 0.65rem;
		overflow: hidden;
		background: #e8d8bf;
		box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.6);
	}

	.st-scene-wrap.correct {
		box-shadow:
			0 0 0 0.24rem #67b96a,
			inset 0 0 0 2px rgba(255, 255, 255, 0.6);
	}

	.st-scene-wrap.wrong {
		animation: proto-shake 420ms ease;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			inset 0 0 0 2px rgba(255, 255, 255, 0.6);
	}

	.st-board-caption {
		margin: 0.38rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 800;
		color: #7a5a3a;
	}

	.st-railway {
		position: relative;
		padding: 0.55rem 0 4.6rem;
	}

	.st-stations {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: repeat(var(--n, 4), minmax(0, 1fr));
		align-items: end;
	}

	.st-station {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		min-width: 0;
		padding: 0 0.1rem 0.25rem;
		border: 0;
		background: transparent;
		cursor: pointer;
		transition: opacity 140ms ease;
	}

	.st-station:disabled {
		cursor: default;
	}

	.st-station.faded {
		opacity: 0.48;
	}

	.st-sign {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.28rem;
		max-width: 100%;
		padding: 0.3rem 0.55rem;
		border-radius: 0.65rem;
		border: 2.5px solid #b0794a;
		background: #fffdf7;
		color: #4a342e;
		font-size: 0.94rem;
		font-weight: 800;
		line-height: 1.05;
		white-space: nowrap;
		box-shadow: 0 0.22rem 0 rgba(120, 75, 30, 0.22);
		transition:
			transform 140ms ease,
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.st-sign .sp-emblem {
		width: 1.35rem;
		height: 1.35rem;
	}

	.st-station.flying-to .st-sign {
		border-color: #5aa9e6;
		background: #f2fbff;
		box-shadow: 0 0 0 0.24rem rgba(90, 169, 230, 0.25);
	}

	.st-station.arrived .st-sign {
		border-color: #4f9f4a;
		background: #e8f7e6;
		box-shadow: 0 0 0 0.26rem rgba(103, 185, 106, 0.32);
		transform: translateY(-2px);
	}

	.st-station.shake .st-sign {
		border-color: #e4574f;
		background: #ffe9e7;
		animation: proto-shake 420ms ease;
	}

	.st-hut {
		position: relative;
		display: block;
		width: 2.4rem;
		height: 1.65rem;
		flex: none;
	}

	.st-hut .wall {
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		bottom: 0;
		height: 0.95rem;
		border-radius: 0 0 3px 3px;
		border: 1.5px solid #a8794a;
		background: #f6e7ce;
	}

	.st-hut .roof {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 0.95rem;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		border: 1.5px solid #a8794a;
		background: #c85a45;
	}

	.st-hut .door {
		position: absolute;
		left: 50%;
		bottom: 2px;
		width: 0.42rem;
		height: 0.6rem;
		transform: translateX(-50%);
		border-radius: 2px 2px 0 0;
		background: #8f5d3a;
	}

	.st-track {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0.2rem;
		height: 2.9rem;
		z-index: 1;
	}

	.st-rail {
		position: absolute;
		left: 0;
		right: 0;
		height: 0.32rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #c9d2dc, #7b8794);
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
	}

	.st-rail.top {
		top: 0.85rem;
	}
	.st-rail.bottom {
		top: 2.15rem;
	}

	.st-sleepers {
		position: absolute;
		left: 0;
		right: 0;
		top: 1.05rem;
		height: 1.25rem;
		border-radius: 3px;
		background: repeating-linear-gradient(90deg, #9a6a3d 0 0.55rem, transparent 0.55rem 1.15rem);
		opacity: 0.85;
	}

	.st-train {
		position: absolute;
		bottom: 0.45rem;
		width: 4.8rem;
		transform: translateX(-50%);
		z-index: 3;
		pointer-events: none;
		transition: left 520ms cubic-bezier(0.34, 1.16, 0.64, 1);
	}

	.st-train.no-move {
		transition: none;
	}

	.st-train-svg {
		display: block;
		width: 100%;
		height: auto;
		filter: drop-shadow(0 0.25rem 0.3rem rgba(80, 50, 20, 0.25));
	}

	.st-train.moving .st-train-svg {
		animation: st-bob 260ms ease-in-out infinite alternate;
	}

	.st-train.landed .st-train-svg {
		animation: st-hop 450ms ease;
	}

	.st-smoke circle {
		animation: st-puff 1.1s ease-in-out infinite;
	}

	@keyframes st-bob {
		from {
			transform: translateY(0) rotate(-1deg);
		}
		to {
			transform: translateY(-2px) rotate(1deg);
		}
	}

	@keyframes st-hop {
		0%,
		100% {
			transform: translateY(0);
		}
		45% {
			transform: translateY(-5px);
		}
	}

	@keyframes st-puff {
		0%,
		100% {
			opacity: 0.45;
			transform: translateY(1px) scale(0.9);
		}
		50% {
			opacity: 0.95;
			transform: translateY(-2px) scale(1.05);
		}
	}

	/* responsive ------------------------------------------------------------- */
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
			padding: 0.95rem 0.8rem 0.9rem;
		}
		.proto-title {
			font-size: 1.55rem;
		}
		.sw-stage {
			min-height: 21rem;
			padding: 1rem 0.55rem;
		}
		.sw-wheel {
			--ring-r: 35%;
			width: min(19.5rem, 100%);
		}
		.sw-medallion {
			padding: 0.34rem 0.6rem 0.34rem 0.38rem;
			gap: 0.25rem;
			font-size: 0.8rem;
			border-width: 2px;
		}
		.sw-medallion .sp-emblem {
			width: 1.25rem;
			height: 1.25rem;
		}
		.sm-stage {
			padding: 0.85rem 0.65rem 0.75rem;
		}
		.sm-postcard {
			width: min(16rem, 92%);
		}
		.sm-mailboxes.cols-3,
		.sm-mailboxes.cols-4 {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.sm-box {
			min-height: 6.9rem;
			padding-top: 1.25rem;
		}
		.sm-box-label {
			font-size: 0.84rem;
		}
		.st-stage {
			padding: 0.9rem 0.55rem 0.8rem;
		}
		.st-board {
			width: 96%;
		}
		.st-sign {
			flex-direction: column;
			gap: 0.08rem;
			padding: 0.22rem 0.28rem;
			font-size: 0.74rem;
		}
		.st-sign .sp-emblem {
			width: 1.1rem;
			height: 1.1rem;
		}
		.st-hut {
			width: 1.9rem;
			height: 1.35rem;
		}
		.st-hut .wall {
			height: 0.78rem;
		}
		.st-hut .roof {
			height: 0.76rem;
		}
		.st-train {
			width: 4rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.sw-medallion,
		.sw-hub,
		.sm-box,
		.sm-postcard,
		.sm-flag::after,
		.st-sign,
		.st-station,
		.st-train {
			transition: none;
		}
		.sp-spark,
		.sw-hub.wrong,
		.sw-medallion.shake,
		.sm-box.shake,
		.sm-postcard.shake,
		.sm-flight,
		.st-scene-wrap.wrong,
		.st-station.shake .st-sign,
		.st-train.moving .st-train-svg,
		.st-train.landed .st-train-svg,
		.st-smoke circle {
			animation: none;
		}
		.sp-sparks,
		.sm-flight {
			display: none;
		}
	}
</style>
