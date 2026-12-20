<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Number before / after redesign, round 2 (iterations).
	 * Three interaction + sticker/UI iterations of the round-1 pick "B Missing-number train"
	 * over the same four demo boards, using the 10 approved shared realistic fruit.* stickers
	 * and the shared realistic bunny face.happy via BunnyFace in all three:
	 *   A Sunny countryside station   — refined sunny station; tap the platform ticket that fills the empty wagon (cs-).
	 *   B Moonlit night express       — indigo-violet night with stars, moon, lanterns and fireflies; tap the ticket (ne-).
	 *   C Bunny's playroom pull train — cozy playroom with a wooden toy pull-train on an oval rug track; drag or tap the wooden number block (pt-).
	 * Stage hooks: data-phase="answer|done" (done = correct answer placed during the hold),
	 * data-board, data-ask, data-anchor, data-answer, data-feedback, data-filled="before|after|none";
	 * wagons [data-wagon="0|1|2"] with data-filled + data-numeral; tiles .nba-tile[data-value];
	 * C ghost [data-drag-ghost] and data-dragging on the stage.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		DRAG_THRESHOLD,
		PROTOTYPE_VARIANTS,
		TOTAL_DEMO_BOARDS,
		fruitArtKey,
		isVariantKey,
		ribbonText,
		trainWagons,
		variantConfig,
		type PrototypeVariantKey
	} from '#lib/num-before-after-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.9rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const PREFIX: Record<PrototypeVariantKey, string> = { A: 'cs', B: 'ne', C: 'pt' };
	const VARIANT_ORDER: PrototypeVariantKey[] = ['A', 'B', 'C'];
	/** 12 twinkling stars for the moonlit night express (B). */
	const STARS = [
		{ x: 5, y: 0.55, s: 0.2, dur: 2.6, d: 0 },
		{ x: 13, y: 2.4, s: 0.15, dur: 3.1, d: 260 },
		{ x: 21, y: 0.9, s: 0.22, dur: 2.2, d: 520 },
		{ x: 29, y: 3.3, s: 0.15, dur: 3.5, d: 140 },
		{ x: 36, y: 1.5, s: 0.18, dur: 2.9, d: 700 },
		{ x: 44, y: 4.5, s: 0.14, dur: 3.3, d: 380 },
		{ x: 51, y: 0.8, s: 0.2, dur: 2.5, d: 880 },
		{ x: 58, y: 3.0, s: 0.16, dur: 3.7, d: 60 },
		{ x: 64, y: 5.2, s: 0.15, dur: 3.0, d: 640 },
		{ x: 70, y: 1.1, s: 0.18, dur: 2.7, d: 420 },
		{ x: 12, y: 5.6, s: 0.17, dur: 3.4, d: 940 },
		{ x: 88, y: 5.8, s: 0.16, dur: 2.8, d: 210 }
	];
	/** 4 drifting fireflies for the moonlit night express (B). */
	const FIREFLIES = [
		{ cls: 'f1', dur: 5.2, d: 0 },
		{ cls: 'f2', dur: 6.4, d: 800 },
		{ cls: 'f3', dur: 5.8, d: 400 },
		{ cls: 'f4', dur: 7, d: 1200 }
	];

	type Feedback = 'correct' | 'wrong' | null;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeVariantKey>(isVariantKey(variant) ? variant : 'A');
	const active = $derived(variantConfig(iteration));
	const prefix = $derived(PREFIX[iteration]);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/num-before-after', { locale }));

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
	const timers = makeTimers();
	let alive = true;

	// ── Shared board state ───────────────────────────────────────────────────
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<Feedback>(null);
	let wrong = $state<number | null>(null);
	let right = $state<number | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const promptText = $derived(
		current.ask === 'before'
			? m.numba_ask_before({ n: current.anchor })
			: m.numba_ask_after({ n: current.anchor })
	);
	const wagons = $derived(trainWagons(current.ask, current.anchor));
	const stagePhase = $derived(feedback === 'correct' ? 'done' : 'answer');
	const filledSide = $derived(feedback === 'correct' ? current.ask : 'none');

	const helper = $derived.by(() => {
		const c = current;
		const a = c.ask;
		if (feedback === 'correct') {
			if (iteration === 'A') return `All aboard! ${c.answer} comes just ${a} ${c.anchor}.`;
			if (iteration === 'B') return `Night express away! ${c.answer} comes just ${a} ${c.anchor}.`;
			return `Choo-choo! ${c.answer} comes just ${a} ${c.anchor}.`;
		}
		if (iteration === 'A') {
			if (feedback === 'wrong')
				return `Not quite — find the platform ticket for the wagon just ${a} ${c.anchor}.`;
			return `Read the question, then tap the platform ticket for the wagon just ${a} ${c.anchor}.`;
		}
		if (iteration === 'B') {
			if (feedback === 'wrong')
				return `Not quite — find the ticket for the glowing wagon just ${a} ${c.anchor}.`;
			return `Read the question, then tap the ticket for the glowing wagon just ${a} ${c.anchor}.`;
		}
		if (feedback === 'wrong')
			return `Not quite — find the number block for the toy wagon just ${a} ${c.anchor}.`;
		return `Read the question, then drag or tap the number block for the toy wagon just ${a} ${c.anchor}.`;
	});

	// ── C — Bunny's playroom pull train: drag or tap the wooden number block ─
	interface DragState {
		value: number;
		x: number;
		y: number;
		hot: boolean;
	}
	let drag = $state<DragState | null>(null);
	let pendingDrag: { pointerId: number; value: number; startX: number; startY: number } | null =
		null;
	let dragJustEnded = false;

	function cancelDrag(): void {
		pendingDrag = null;
		drag = null;
		dragJustEnded = false;
	}

	function startActive(): void {
		timers.clear();
		cancelDrag();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		wrong = null;
		right = null;
		misses = 0;
	}

	function pick(value: number): void {
		if (!alive || done || feedback !== null) return;
		const b = board;
		const c = current;
		if (value === c.answer) {
			wrong = null;
			right = value;
			feedback = 'correct';
			timers.later(ADVANCE_MS, () => {
				if (!alive) return;
				pips = pips.map((filled, i) => (i === b ? true : filled));
				feedback = null;
				right = null;
				wrong = null;
				if (b + 1 >= DEMO_BOARDS.length) {
					done = true;
				} else {
					board = b + 1;
				}
			});
		} else {
			right = null;
			wrong = value;
			feedback = 'wrong';
			misses += 1;
			timers.later(WRONG_MS, () => {
				if (!alive) return;
				feedback = null;
				wrong = null;
			});
		}
	}

	function overEmptyWagon(x: number, y: number): boolean {
		if (typeof document === 'undefined') return false;
		const el = document.elementFromPoint(x, y);
		const wagon = el?.closest<HTMLElement>('.pt-wagon[data-role="missing"]');
		return !!wagon && wagon.getAttribute('data-filled') === 'false';
	}

	function onBlockPointerDown(event: PointerEvent, value: number): void {
		if (iteration !== 'C' || !alive || done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (pendingDrag || drag) return;
		pendingDrag = {
			pointerId: event.pointerId,
			value,
			startX: event.clientX,
			startY: event.clientY
		};
	}

	function onWindowPointerMove(event: PointerEvent): void {
		if (iteration !== 'C' || !alive || done || feedback !== null) {
			if (drag || pendingDrag) cancelDrag();
			return;
		}
		if (pendingDrag && !drag) {
			if (event.pointerId !== pendingDrag.pointerId) return;
			const dx = event.clientX - pendingDrag.startX;
			const dy = event.clientY - pendingDrag.startY;
			if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
			drag = {
				value: pendingDrag.value,
				x: event.clientX,
				y: event.clientY,
				hot: overEmptyWagon(event.clientX, event.clientY)
			};
			return;
		}
		if (!drag) return;
		if (pendingDrag && event.pointerId !== pendingDrag.pointerId) return;
		drag = {
			value: drag.value,
			x: event.clientX,
			y: event.clientY,
			hot: overEmptyWagon(event.clientX, event.clientY)
		};
	}

	function onWindowPointerUp(event: PointerEvent): void {
		if (pendingDrag && !drag) {
			if (event.pointerId === pendingDrag.pointerId) pendingDrag = null;
			return;
		}
		if (!drag) return;
		if (pendingDrag && event.pointerId !== pendingDrag.pointerId) return;
		const value = drag.value;
		const hot = overEmptyWagon(event.clientX, event.clientY);
		cancelDrag();
		// Swallow the click that may follow a drag so a dropped-away block cancels calmly.
		dragJustEnded = true;
		timers.later(240, () => {
			dragJustEnded = false;
		});
		if (iteration !== 'C' || !alive || done || feedback !== null) return;
		if (hot) pick(value);
	}

	function onWindowPointerCancel(): void {
		cancelDrag();
	}

	function onBlockClick(value: number): void {
		if (iteration !== 'C' || dragJustEnded) return;
		pick(value);
	}

	// ── Switcher ─────────────────────────────────────────────────────────────
	function goVariant(key: PrototypeVariantKey): void {
		if (key !== iteration) {
			timers.clear();
			cancelDrag();
			iteration = key;
			startActive();
		}
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}
	function cycleVariant(delta: number): void {
		const index = VARIANT_ORDER.indexOf(iteration);
		const next = VARIANT_ORDER[(index + delta + VARIANT_ORDER.length) % VARIANT_ORDER.length];
		goVariant(next);
	}
	function onSwitcherKey(event: KeyboardEvent): void {
		if (!SHOW_SWITCHER) return;
		if (event.metaKey || event.ctrlKey || event.altKey) return;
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
		startActive();
	}
	onDestroy(() => {
		alive = false;
		timers.clear();
	});

	const statePanel = $derived.by(() => {
		const c = current;
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done
				? '—'
				: feedback === 'correct'
					? `${c.ask} ${c.anchor} = ${c.answer}`
					: `${c.ask} ${c.anchor}`,
			progress: done ? '—' : feedback === 'correct' ? '1 / 1' : '0 / 1',
			choice: done
				? '—'
				: feedback === 'correct'
					? `Picked ${right} ✓`
					: feedback === 'wrong'
						? `Picked ${wrong} · not the neighbour`
						: '—',
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

<svelte:head>
	<title>Lumi — Number before / after redesign round 2 (missing-number train iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Number before / after — train iterations</h1>
		<p>
			Learning goal: <strong>{m.numba_desc()}</strong> The existing game is kind
			<code>choice</code>
			with one anchor number and numeric answer tiles: prompt <code>numba_prompt</code>
			({m.numba_prompt()}), ask <code>numba_ask_before</code> ({m.numba_ask_before({ n: 6 })}) /
			<code>numba_ask_after</code> ({m.numba_ask_after({ n: 6 })}) and hint <code>numba_hint</code>
			({m.numba_hint()}). Round 1 prototyped three mechanics; the pick is
			<strong>B Missing-number train</strong>
			— read the localized ask, then fill the empty wagon of a three-wagon number train. This round iterates
			that chosen mechanic three ways over the same four demo boards that mirror the level ladder — Board
			1 Level 1 / ask after / anchor 3 → 4 (options 5, 4), Board 2 Level 4 / ask before / anchor 6 → 5
			(options 4, 5, 7), Board 3 Level 7 / ask after / anchor 9 → 10 (options 8, 10, 7), Board 4 Level
			10 / ask before / anchor 5 → 4 (options 3, 4, 6, 2). Every iteration keeps the same three-wagon
			number train around the anchor — <code>[?] [anchor] [anchor+1]</code> for before and
			<code>[anchor−1] [anchor] [?]</code> for after, the empty wagon dashed with <code>?</code> and
			a small ← / → pennant — and the same shell: localized <code>numba_ask_before</code> /
			<code>numba_ask_after</code> prompt with the current anchor, <code>correctTap</code> “Yes!”, 6
			sparks, honey ribbon <code>anchor → answer</code>, a 1040 ms hold that fills the honey pip
			before advancing, <code>tryAgain</code> “Try again!” with a 900 ms lock and counted misses (no
			fail state), and a Confetti win card with realistic apple + watermelon in a dashed wooden
			frame, 3 stars and Play again.
			<strong>A Sunny countryside station</strong> — the refined round-1 station: warm sunny sky
			with a pulsing sun and soft rays, two drifting clouds, green hills, a turning windmill and
			farmhouse, white picket fence, flowers, a red/green signal post and a wooden platform with a
			sign; the shared bunny stationmaster waves beside three chunky number wagons (dark wheels,
			windows showing
			<code>?</code> / neighbour numerals) and a colorful engine with smokestack and steam puffs.
			Tap the platform ticket that fills the empty wagon — it snaps in green, the engine puffs and
			chugs one wheel-turn, the stationmaster hops.
			<strong>B Moonlit night express</strong> — deep indigo-violet night with 12 twinkling stars, a
			glowing crescent moon, soft clouds, silhouette hills, dark grass, a fence and station lantern
			posts casting warm honey glows with 4 drifting fireflies; the train windows glow warm honey,
			the engine headlamp is bright and the shared bunny stationmaster wears a nightcap. Tap the
			ticket that fills the glowing wagon — it turns golden-green, the headlamp beam flashes, steam
			puffs, the train chugs and the fireflies drift in.
			<strong>C Bunny's playroom pull train</strong> — a cozy sunny playroom with wallpaper, a
			window showing sky, sun and cloud, a wooden floor, a patterned oval rug, toy shelves with
			blocks, bunting and a toy chest; the shared bunny playmate with a bow waits beside a wooden
			toy pull-train on the rug track, and the options are wooden number blocks scattered on the
			rug. Drag the right wooden block into the empty toy wagon (a fixed rotated block ghost follows
			the pointer, the source block dims and the empty wagon glows honey-hot on hover; moving less
			than 8 px is a tap, dropping away cancels calmly with no penalty) — or just tap the block. The
			block snaps into the wagon green, Bunny hops and claps, the toy train chugs one wheel-turn. A
			wrong ticket or block wobbles coral and locks for 900 ms. Art reuses only the 10 approved
			shared realistic <code>fruit.*</code>
			stickers via <code>FruitArt</code> (tray, win art and small scene decor) and the shared bunny
			<code>face.happy</code> via <code>BunnyFace</code> in all three (no new art keys or messages; all
			10 shared fruits in the tray). Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Number before / after train iterations">
		{#each PROTOTYPE_VARIANTS as item (item.key)}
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
				<div class="proto-done" data-phase="done" data-board={TOTAL_DEMO_BOARDS}>
					<Confetti />
					<div class="nba-win-art {prefix}-win-art" aria-hidden="true">
						<span class="nba-win-cue"><FruitArt fruit="apple" /></span>
						<span class="nba-win-cue"><FruitArt fruit="watermelon" /></span>
					</div>
					<h2>{active.doneTitle}</h2>
					<p>{active.doneSubtitle}</p>
					<div class="nba-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					<button class="btn play-again" type="button" onclick={startActive}>Play again</button>
				</div>
			{:else}
				<p class="nba-game-name" data-game-name>{m.numba_name()}</p>
				<p class="proto-kicker">
					Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}
				</p>
				<h2 class="proto-title nba-prompt">{promptText}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<p
					class="nba-helper helper {prefix}-helper"
					class:good={feedback === 'correct'}
					aria-live="polite"
				>
					{helper}
				</p>
				<div class="nba-pips" aria-hidden="true">
					{#each pips as filled, index (index)}
						<span class="nba-pip {prefix}-pip" class:full={filled}></span>
					{/each}
				</div>

				{#if iteration === 'A'}
					<div
						class="nba-stage cs-stage"
						data-variant="A"
						data-board={board + 1}
						data-ask={current.ask}
						data-anchor={current.anchor}
						data-answer={current.answer}
						data-phase={stagePhase}
						data-feedback={feedback ?? ''}
						data-filled={filledSide}
						role="group"
						aria-label={`${active.label} — board ${board + 1}`}
					>
						<span class="cs-sun" aria-hidden="true"></span>
						<span class="cs-cloud c1" aria-hidden="true"></span>
						<span class="cs-cloud c2" aria-hidden="true"></span>
						<span class="cs-hill h1" aria-hidden="true"></span>
						<span class="cs-hill h2" aria-hidden="true"></span>
						<span class="cs-windmill" aria-hidden="true">
							<i class="cs-windmill-tower"></i>
							<i class="cs-windmill-blades"></i>
						</span>
						<span class="cs-farmhouse" aria-hidden="true"></span>
						<span class="cs-fence" aria-hidden="true"></span>
						<span class="cs-flower f1" aria-hidden="true"></span>
						<span class="cs-flower f2" aria-hidden="true"></span>
						<span class="cs-flower f3" aria-hidden="true"></span>
						<span
							class="cs-signal"
							class:go={feedback === 'correct'}
							data-signal={feedback === 'correct' ? 'go' : 'stop'}
							aria-hidden="true"
						>
							<i class="cs-signal-lamp red"></i>
							<i class="cs-signal-lamp green"></i>
						</span>
						<span class="cs-signpost" aria-hidden="true"><i class="cs-sign-plaque">Lumi</i></span>
						<span class="cs-platform" aria-hidden="true"></span>
						<div
							class="cs-bunny"
							class:hop={feedback === 'correct'}
							data-bunny="stationmaster"
							data-hop={feedback === 'correct' ? 'true' : 'false'}
						>
							<BunnyFace emotion="happy" label="Bunny the stationmaster" />
						</div>
						<span class="cs-decor-fruit df1" aria-hidden="true"><FruitArt fruit="orange" /></span>
						<span class="cs-decor-fruit df2" aria-hidden="true"><FruitArt fruit="pear" /></span>

						<div class="cs-scene">
							<div class="cs-ribbon-row">
								{#if feedback === 'correct'}
									<span class="nba-ribbon cs-ribbon" data-ribbon={ribbonText(current)}>
										{ribbonText(current)}
									</span>
								{/if}
							</div>
							<div class="cs-train-wrap">
								<span class="cs-rail" aria-hidden="true"></span>
								<div class="cs-train" class:chug={feedback === 'correct'}>
									{#each wagons as wagon (wagon.index)}
										{@const isEmpty = wagon.role === 'missing'}
										{@const filled = !isEmpty || feedback === 'correct'}
										{@const shown = isEmpty
											? feedback === 'correct'
												? current.answer
												: null
											: wagon.value}
										<span class="cs-wagon-slot">
											<span
												class="cs-wagon"
												class:anchor={wagon.role === 'anchor'}
												class:missing={isEmpty}
												class:good={isEmpty && feedback === 'correct'}
												data-wagon={wagon.index}
												data-role={wagon.role}
												data-filled={filled ? 'true' : 'false'}
												data-numeral={shown === null ? null : shown}
											>
												<i class="cs-roof" aria-hidden="true"></i>
												<span class="cs-window">
													<span class="cs-num">{shown === null ? '?' : shown}</span>
												</span>
												<i class="cs-chassis" aria-hidden="true"></i>
											</span>
											<span class="cs-wheels" aria-hidden="true"><i></i><i></i></span>
											{#if isEmpty && feedback !== 'correct'}
												<span class="cs-pennant" data-arrow={current.ask} aria-hidden="true">
													{current.ask === 'before' ? '←' : '→'}
												</span>
											{/if}
											{#if isEmpty && feedback === 'correct'}
												<span class="nba-burst cs-burst" aria-hidden="true">
													{#each SPARKS as spark, index (index)}
														<i
															class="nba-spark cs-spark"
															style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
														></i>
													{/each}
												</span>
											{/if}
										</span>
									{/each}
									<span class="cs-engine" aria-hidden="true">
										<i class="cs-engine-cab"></i>
										<i class="cs-engine-boiler"></i>
										<i class="cs-engine-funnel"></i>
										<i class="cs-puff p1"></i>
										<i class="cs-puff p2"></i>
										<i class="cs-puff p3"></i>
										<span class="cs-wheels"><i></i><i></i></span>
									</span>
								</div>
							</div>
							<div class="nba-tiles-wrap cs-tiles-wrap">
								<div class="nba-tiles cs-tiles" role="group" aria-label="Answer numbers">
									{#each current.options as value (value)}
										<button
											class="nba-tile cs-tile"
											class:good={feedback === 'correct' && right === value}
											class:wrong={feedback === 'wrong' && wrong === value}
											type="button"
											data-value={value}
											disabled={feedback !== null || done}
											aria-label={`${value}`}
											onclick={() => pick(value)}
										>
											<span class="nba-tile-num">{value}</span>
										</button>
									{/each}
								</div>
							</div>
						</div>
					</div>
				{:else if iteration === 'B'}
					<div
						class="nba-stage ne-stage"
						data-variant="B"
						data-board={board + 1}
						data-ask={current.ask}
						data-anchor={current.anchor}
						data-answer={current.answer}
						data-phase={stagePhase}
						data-feedback={feedback ?? ''}
						data-filled={filledSide}
						role="group"
						aria-label={`${active.label} — board ${board + 1}`}
					>
						{#each STARS as star, index (index)}
							<span
								class="ne-star"
								aria-hidden="true"
								style={`left:${star.x}%; top:${star.y}rem; --s:${star.s}rem; --dur:${star.dur}s; --d:${star.d}ms;`}
							></span>
						{/each}
						<span class="ne-moon" aria-hidden="true"></span>
						<span class="ne-cloud c1" aria-hidden="true"></span>
						<span class="ne-cloud c2" aria-hidden="true"></span>
						<span class="ne-hill h1" aria-hidden="true"></span>
						<span class="ne-hill h2" aria-hidden="true"></span>
						<span class="ne-fence" aria-hidden="true"></span>
						<span class="ne-lantern l1" data-lantern="left" aria-hidden="true">
							<i class="ne-lantern-lamp"></i>
						</span>
						<span class="ne-lantern l2" data-lantern="right" aria-hidden="true">
							<i class="ne-lantern-lamp"></i>
						</span>
						{#each FIREFLIES as fly (fly.cls)}
							<span
								class="ne-firefly {fly.cls}"
								class:in={feedback === 'correct'}
								data-firefly={fly.cls}
								data-in={feedback === 'correct' ? 'true' : 'false'}
								aria-hidden="true"
								style={`--dur:${fly.dur}s; --d:${fly.d}ms;`}
							></span>
						{/each}
						<span class="ne-platform" aria-hidden="true"></span>
						<div
							class="ne-bunny"
							class:hop={feedback === 'correct'}
							data-bunny="stationmaster"
							data-nightcap="true"
							data-hop={feedback === 'correct' ? 'true' : 'false'}
						>
							<BunnyFace emotion="happy" label="Bunny the stationmaster" />
							<i class="ne-nightcap" aria-hidden="true"></i>
						</div>

						<div class="ne-scene">
							<div class="ne-ribbon-row">
								{#if feedback === 'correct'}
									<span class="nba-ribbon ne-ribbon" data-ribbon={ribbonText(current)}>
										{ribbonText(current)}
									</span>
								{/if}
							</div>
							<div class="ne-train-wrap">
								<span class="ne-rail" aria-hidden="true"></span>
								<div class="ne-train" class:chug={feedback === 'correct'}>
									{#each wagons as wagon (wagon.index)}
										{@const isEmpty = wagon.role === 'missing'}
										{@const filled = !isEmpty || feedback === 'correct'}
										{@const shown = isEmpty
											? feedback === 'correct'
												? current.answer
												: null
											: wagon.value}
										<span class="ne-wagon-slot">
											<span
												class="ne-wagon"
												class:anchor={wagon.role === 'anchor'}
												class:missing={isEmpty}
												class:good={isEmpty && feedback === 'correct'}
												data-wagon={wagon.index}
												data-role={wagon.role}
												data-filled={filled ? 'true' : 'false'}
												data-numeral={shown === null ? null : shown}
											>
												<i class="ne-roof" aria-hidden="true"></i>
												<span class="ne-window">
													<span class="ne-num">{shown === null ? '?' : shown}</span>
												</span>
												<i class="ne-chassis" aria-hidden="true"></i>
											</span>
											<span class="ne-wheels" aria-hidden="true"><i></i><i></i></span>
											{#if isEmpty && feedback !== 'correct'}
												<span class="ne-pennant" data-arrow={current.ask} aria-hidden="true">
													{current.ask === 'before' ? '←' : '→'}
												</span>
											{/if}
											{#if isEmpty && feedback === 'correct'}
												<span class="nba-burst ne-burst" aria-hidden="true">
													{#each SPARKS as spark, index (index)}
														<i
															class="nba-spark ne-spark"
															style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
														></i>
													{/each}
												</span>
											{/if}
										</span>
									{/each}
									<span class="ne-engine" aria-hidden="true">
										<i class="ne-beam"></i>
										<i class="ne-engine-cab"></i>
										<i class="ne-engine-boiler"></i>
										<i class="ne-engine-funnel"></i>
										<i class="ne-lamp"></i>
										<i class="ne-puff p1"></i>
										<i class="ne-puff p2"></i>
										<i class="ne-puff p3"></i>
										<span class="ne-wheels"><i></i><i></i></span>
									</span>
								</div>
							</div>
							<div class="nba-tiles-wrap ne-tiles-wrap">
								<div class="nba-tiles ne-tiles" role="group" aria-label="Answer numbers">
									{#each current.options as value (value)}
										<button
											class="nba-tile ne-tile"
											class:good={feedback === 'correct' && right === value}
											class:wrong={feedback === 'wrong' && wrong === value}
											type="button"
											data-value={value}
											disabled={feedback !== null || done}
											aria-label={`${value}`}
											onclick={() => pick(value)}
										>
											<span class="nba-tile-num">{value}</span>
										</button>
									{/each}
								</div>
							</div>
						</div>
					</div>
				{:else}
					<div
						class="nba-stage pt-stage"
						class:dragging={drag !== null}
						data-variant="C"
						data-board={board + 1}
						data-ask={current.ask}
						data-anchor={current.anchor}
						data-answer={current.answer}
						data-phase={stagePhase}
						data-feedback={feedback ?? ''}
						data-filled={filledSide}
						data-dragging={drag ? 'true' : 'false'}
						data-drag-value={drag?.value ?? ''}
						data-drag-hot={drag?.hot ? 'true' : 'false'}
						role="group"
						aria-label={`${active.label} — board ${board + 1}`}
					>
						<span class="pt-floor" aria-hidden="true"></span>
						<span class="pt-bunting" aria-hidden="true">
							<i></i><i></i><i></i><i></i><i></i><i></i><i></i>
						</span>
						<span class="pt-window" aria-hidden="true">
							<i class="pt-win-sun"></i>
							<i class="pt-win-cloud"></i>
						</span>
						<span class="pt-sill" aria-hidden="true"></span>
						<span class="pt-shelf" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
						<span class="pt-rug" aria-hidden="true"></span>
						<span class="pt-chest" aria-hidden="true"></span>
						<div
							class="pt-bunny"
							class:joy={feedback === 'correct'}
							data-bunny="playmate"
							data-bow="true"
							data-happy={feedback === 'correct' ? 'true' : 'false'}
						>
							<BunnyFace emotion="happy" label="Bunny the playmate" />
							<i class="pt-bow" aria-hidden="true"></i>
						</div>
						<span class="pt-decor-fruit df1" aria-hidden="true">
							<FruitArt fruit="strawberry" />
						</span>
						<span class="pt-decor-fruit df2" aria-hidden="true"><FruitArt fruit="peach" /></span>

						<div class="pt-scene">
							<div class="pt-ribbon-row">
								{#if feedback === 'correct'}
									<span class="nba-ribbon pt-ribbon" data-ribbon={ribbonText(current)}>
										{ribbonText(current)}
									</span>
								{/if}
							</div>
							<div class="pt-train-wrap">
								<div class="pt-train" class:chug={feedback === 'correct'}>
									{#each wagons as wagon (wagon.index)}
										{@const isEmpty = wagon.role === 'missing'}
										{@const filled = !isEmpty || feedback === 'correct'}
										{@const shown = isEmpty
											? feedback === 'correct'
												? current.answer
												: null
											: wagon.value}
										<span class="pt-wagon-slot">
											<span
												class="pt-wagon"
												class:anchor={wagon.role === 'anchor'}
												class:missing={isEmpty}
												class:good={isEmpty && feedback === 'correct'}
												data-wagon={wagon.index}
												data-role={wagon.role}
												data-filled={filled ? 'true' : 'false'}
												data-numeral={shown === null ? null : shown}
												data-hot={drag !== null && drag.hot && isEmpty && feedback !== 'correct'
													? 'true'
													: 'false'}
											>
												<i class="pt-roof" aria-hidden="true"></i>
												<span class="pt-block-slot">
													<span class="pt-num">{shown === null ? '?' : shown}</span>
												</span>
												<i class="pt-chassis" aria-hidden="true"></i>
											</span>
											<span class="pt-wheels" aria-hidden="true"><i></i><i></i></span>
											{#if isEmpty && feedback !== 'correct'}
												<span class="pt-pennant" data-arrow={current.ask} aria-hidden="true">
													{current.ask === 'before' ? '←' : '→'}
												</span>
											{/if}
											{#if isEmpty && feedback === 'correct'}
												<span class="nba-burst pt-burst" aria-hidden="true">
													{#each SPARKS as spark, index (index)}
														<i
															class="nba-spark pt-spark"
															style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
														></i>
													{/each}
												</span>
											{/if}
										</span>
									{/each}
									<span class="pt-engine" aria-hidden="true">
										<i class="pt-engine-cab"></i>
										<i class="pt-engine-boiler"></i>
										<i class="pt-engine-funnel"></i>
										<i class="pt-puff p1"></i>
										<i class="pt-puff p2"></i>
										<i class="pt-puff p3"></i>
										<span class="pt-wheels"><i></i><i></i></span>
									</span>
								</div>
							</div>
							<div class="nba-tiles-wrap pt-tiles-wrap">
								<div class="nba-tiles pt-tiles" role="group" aria-label="Answer numbers">
									{#each current.options as value (value)}
										<button
											class="nba-tile pt-tile"
											class:good={feedback === 'correct' && right === value}
											class:wrong={feedback === 'wrong' && wrong === value}
											class:source={drag?.value === value}
											type="button"
											data-value={value}
											data-source={drag?.value === value ? 'true' : 'false'}
											disabled={feedback !== null || done}
											aria-label={`${value}`}
											onclick={() => onBlockClick(value)}
											onpointerdown={(event) => onBlockPointerDown(event, value)}
										>
											<span class="nba-tile-num">{value}</span>
										</button>
									{/each}
								</div>
							</div>
						</div>
					</div>
				{/if}

				<p
					class="feedback {prefix}-feedback"
					class:good={feedback === 'correct'}
					class:retry={feedback === 'wrong'}
					data-feedback={feedback ?? ''}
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
					<dt>Variant</dt>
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
					<dt>{active.progressLabel}</dt>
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

	<section class="proto-tray" aria-label={`Fruits in ${m.numba_name()}`}>
		<h2>
			{m.numba_name()} — fruits in this game
			<small>
				10 approved shared realistic <code>fruit.*</code> stickers reused across all three train
				iterations via
				<code>FruitArt</code>
				(tray, win art and small scene decor) and the shared realistic bunny <code>face.happy</code>
				via
				<code>BunnyFace</code> in A, B and C — no new art keys or messages; legacy
				<code>FruitArt</code>
				SVG stays as fallback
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

{#if drag}
	<span
		class="pt-ghost"
		data-drag-ghost
		data-value={drag.value}
		data-hot={drag.hot ? 'true' : 'false'}
		aria-hidden="true"
		style={`left:${drag.x}px; top:${drag.y}px;`}
	>
		<span class="pt-ghost-num">{drag.value}</span>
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
	/* ── Shell ─────────────────────────────────────────────────────────────── */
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
			transform 140ms ease,
			box-shadow 140ms ease;
	}

	.proto-tab:hover {
		transform: translateY(-2px);
	}

	.proto-tab:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.proto-tab[data-tab='A'].active {
		border-color: #3f8f62;
		background: linear-gradient(135deg, #fff5d9, #dff2d8);
		box-shadow: 0 0.3rem 0.8rem rgba(63, 143, 98, 0.24);
	}

	.proto-tab[data-tab='B'].active {
		border-color: #5b57c9;
		background: linear-gradient(135deg, #2a2e6c, #464194);
		box-shadow: 0 0.3rem 0.8rem rgba(60, 56, 160, 0.3);
	}

	.proto-tab[data-tab='B'].active .proto-tab-copy strong {
		color: #fff7e6;
	}

	.proto-tab[data-tab='B'].active .proto-tab-copy small {
		color: #d5d3ff;
	}

	.proto-tab[data-tab='C'].active {
		border-color: #c98a4e;
		background: linear-gradient(135deg, #fff3dd, #ffe0c0);
		box-shadow: 0 0.3rem 0.8rem rgba(201, 138, 78, 0.28);
	}

	.proto-tab-key {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 999px;
		background: #4f9e55;
		color: #ffffff;
		font-weight: 800;
	}

	.proto-tab[data-tab='B'] .proto-tab-key {
		background: #5b57c9;
	}

	.proto-tab[data-tab='C'] .proto-tab-key {
		background: #c96f45;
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

	.nba-game-name {
		margin: 0 0 0.12rem;
		text-align: center;
		font-size: 0.78rem;
		font-weight: 800;
		letter-spacing: 0.09em;
		text-transform: uppercase;
		color: #b9533f;
	}

	.proto-kicker {
		margin: 0;
		font-size: 0.72rem;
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
		margin: 0 auto 0.6rem;
		max-width: 36rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.88rem;
		line-height: 1.4;
	}

	.nba-helper {
		display: flex;
		align-items: center;
		justify-content: center;
		width: fit-content;
		max-width: 100%;
		min-height: 1.9rem;
		margin: 0.05rem auto 0.42rem;
		padding: 0.28rem 0.8rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcba;
		color: #7a4a12;
		font-size: 0.84rem;
		font-weight: 700;
		line-height: 1.25;
		text-align: center;
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.nba-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.nba-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.26rem 0.48rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.nba-pip {
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 0.42rem;
		border: 2px dashed #e0ac3e;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.nba-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.nba-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.feedback {
		min-height: 1.8rem;
		margin: 0.55rem 0 0.15rem;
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
		white-space: nowrap;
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
		padding: 1rem 0.5rem 1rem;
	}

	.nba-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #c9975a;
		box-shadow:
			0 0.28rem 0 #c9975a,
			0 0.5rem 0.7rem rgba(90, 55, 20, 0.16);
	}

	.cs-win-art {
		background: linear-gradient(135deg, #eef9f0, #fff1c9);
		border-color: #3f8f62;
		box-shadow:
			0 0.28rem 0 #3f8f62,
			0 0.5rem 0.7rem rgba(50, 110, 70, 0.2);
	}

	.ne-win-art {
		background: linear-gradient(135deg, #262b68, #443f8a 62%, #5b4b9a);
		border-color: #e0a03c;
		box-shadow:
			0 0.28rem 0 #a8732a,
			0 0.5rem 0.7rem rgba(20, 20, 60, 0.3);
	}

	.pt-win-art {
		background: linear-gradient(135deg, #fff2d8, #ffe0bd);
		border-color: #b98548;
	}

	.nba-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.nba-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.nba-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.nba-win-stars span:nth-child(2) {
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
		gap: 0.6rem;
	}

	.cue-item {
		margin: 0;
		padding: 0.45rem 0.35rem 0.4rem;
		border-radius: 0.85rem;
		border: 1px solid #f0e0c8;
		background: #fffaf0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
	}

	.cue-art {
		display: grid;
		place-items: center;
		width: 3.3rem;
		height: 3.3rem;
	}

	.cue-art :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}

	.cue-item figcaption {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.1rem;
		font-size: 0.72rem;
	}

	.cue-item code {
		font-size: 0.68rem;
		color: #6b4a2a;
	}

	.cue-shared {
		font-size: 0.62rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: #2f8a5b;
	}

	/* ── Shared stage, ribbon, sparks, answer tiles ────────────────────────── */
	.nba-stage {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		overflow: clip;
		border-radius: 1.5rem;
		border: 2px solid #ecd9bd;
		box-shadow: inset 0 0.2rem 0.6rem rgba(80, 60, 30, 0.08);
		isolation: isolate;
		width: 100%;
		box-sizing: border-box;
	}

	.nba-ribbon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0.16rem 0.85rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #fff3cf, #ffd66e);
		border: 2px solid #e0a03c;
		color: #7a4a12;
		font-size: 0.98rem;
		font-weight: 900;
		line-height: 1.3;
		letter-spacing: 0.02em;
		white-space: nowrap;
		box-shadow:
			0 0.16rem 0 #c58a3a,
			0 0.3rem 0.5rem rgba(150, 95, 25, 0.2);
		animation: nba-ribbon-pop 340ms ease;
	}

	@keyframes nba-ribbon-pop {
		0% {
			transform: scale(0.6);
			opacity: 0;
		}
		60% {
			transform: scale(1.1);
			opacity: 1;
		}
		100% {
			transform: scale(1);
		}
	}

	.nba-burst {
		position: absolute;
		left: 50%;
		top: 35%;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 8;
	}

	.nba-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fff3b0 0%, #ffd66e 45%, #f5a623 100%);
		box-shadow: 0 0 0.35rem rgba(245, 166, 35, 0.8);
		animation: nba-spark 620ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	@keyframes nba-spark {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.4) rotate(0deg);
		}
		28% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(1) rotate(var(--rot));
		}
	}

	.nba-tiles-wrap {
		position: relative;
		z-index: 6;
		display: flex;
		justify-content: center;
	}

	.nba-tiles {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.6rem;
	}

	.nba-tile {
		position: relative;
		display: grid;
		place-items: center;
		padding: 0;
		font: inherit;
		font-weight: 900;
		line-height: 1;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease,
			transform 160ms ease,
			box-shadow 160ms ease,
			opacity 160ms ease;
	}

	.nba-tile:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.nba-tile:disabled {
		cursor: default;
		opacity: 0.5;
		filter: grayscale(0.4);
		box-shadow: none;
		transform: translateY(0.12rem);
	}

	.nba-tile.good,
	.nba-tile.good:disabled {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		opacity: 1;
		filter: none;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.25);
		animation: nba-tile-pop 320ms ease;
	}

	.nba-tile.wrong,
	.nba-tile.wrong:disabled {
		border-color: #e4574f;
		background: #ffe9e7;
		color: #b7372d;
		opacity: 1;
		filter: none;
		box-shadow: 0 0 0 3px rgba(228, 87, 79, 0.2);
		animation: nba-tile-shake 360ms ease;
	}

	@keyframes nba-tile-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.14) rotate(-2deg);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes nba-tile-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		25% {
			transform: translateX(-0.28rem) rotate(-2deg);
		}
		55% {
			transform: translateX(0.26rem) rotate(2deg);
		}
		80% {
			transform: translateX(-0.14rem) rotate(-1deg);
		}
	}

	/* ── A — Sunny countryside station (cs-) ───────────────────────────────── */
	.cs-stage {
		--wagon-h: 4.85rem;
		min-height: 27.6rem;
		padding: 1rem 0.65rem 0.85rem;
		justify-content: flex-end;
		background:
			radial-gradient(ellipse 46% 22% at 82% 13%, rgba(255, 246, 196, 0.85), transparent 72%),
			linear-gradient(
				180deg,
				#6fc3f5 0%,
				#a3dcff 22%,
				#dff4f4 34%,
				#fbf3cf 41%,
				#a7dd83 41%,
				#7dc964 62%,
				#59b24c 100%
			);
	}

	.cs-sun {
		position: absolute;
		top: 0.95rem;
		right: 1.15rem;
		width: 3rem;
		height: 3rem;
		z-index: 1;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c2, #ffd34d 58%, #f5a623);
		box-shadow:
			0 0 0 0.34rem rgba(255, 214, 110, 0.42),
			0 0 1.3rem rgba(245, 166, 35, 0.55);
		animation: cs-sun-pulse 2.8s ease-in-out infinite;
	}

	.cs-sun::before {
		content: '';
		position: absolute;
		inset: -1.15rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 228, 136, 0.7) 0 7deg,
			transparent 7deg 30deg
		);
		-webkit-mask-image: radial-gradient(circle, transparent 0 48%, #000 54% 100%);
		mask-image: radial-gradient(circle, transparent 0 48%, #000 54% 100%);
		animation: cs-rays-spin 26s linear infinite;
		pointer-events: none;
	}

	@keyframes cs-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.07);
		}
	}

	@keyframes cs-rays-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	.cs-cloud {
		position: absolute;
		height: 1.35rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.95;
		z-index: 1;
	}

	.cs-cloud::before,
	.cs-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.cs-cloud::before {
		left: 18%;
		top: -58%;
		width: 44%;
		height: 130%;
	}

	.cs-cloud::after {
		right: 16%;
		top: -34%;
		width: 34%;
		height: 100%;
	}

	.cs-cloud.c1 {
		left: 4.9rem;
		top: 1.2rem;
		width: 3.1rem;
		animation: cs-cloud-drift 9s ease-in-out infinite alternate;
	}

	.cs-cloud.c2 {
		right: 5.5rem;
		top: 2.7rem;
		width: 2.3rem;
		height: 1.05rem;
		animation: cs-cloud-drift 11.5s ease-in-out infinite alternate-reverse;
	}

	@keyframes cs-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(1.3rem);
		}
	}

	.cs-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 0;
	}

	.cs-hill.h1 {
		left: -3.2rem;
		top: 5.6rem;
		width: 18rem;
		height: 6.3rem;
		background: #a9de86;
	}

	.cs-hill.h2 {
		right: -4rem;
		top: 6.3rem;
		width: 20rem;
		height: 6rem;
		background: #94d477;
	}

	.cs-windmill {
		position: absolute;
		left: 23%;
		top: 3.6rem;
		width: 1.5rem;
		height: 3.2rem;
		z-index: 1;
	}

	.cs-windmill-tower {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.15rem;
		height: 2rem;
		margin-left: -0.575rem;
		background: linear-gradient(180deg, #fff6e2, #ecd9b8);
		clip-path: polygon(16% 0, 84% 0, 100% 100%, 0 100%);
	}

	.cs-windmill-blades {
		position: absolute;
		left: 50%;
		top: 1.2rem;
		width: 2.5rem;
		height: 2.5rem;
		margin-left: -1.25rem;
		margin-top: -1.25rem;
		background: linear-gradient(
			90deg,
			transparent 0 calc(50% - 0.11rem),
			#fffaf0 calc(50% - 0.11rem) calc(50% + 0.11rem),
			transparent calc(50% + 0.11rem) 100%
		);
		animation: cs-blades-spin 10s linear infinite;
	}

	.cs-windmill-blades::before,
	.cs-windmill-blades::after {
		content: '';
		position: absolute;
		inset: 0;
		background: inherit;
	}

	.cs-windmill-blades::before {
		transform: rotate(60deg);
	}

	.cs-windmill-blades::after {
		transform: rotate(120deg);
	}

	.cs-windmill::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 1.2rem;
		width: 0.5rem;
		height: 0.5rem;
		margin-left: -0.25rem;
		margin-top: -0.25rem;
		border-radius: 50%;
		background: #d98b2b;
		z-index: 2;
		box-shadow: 0 0 0 2px #b06a2a;
	}

	@keyframes cs-blades-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	.cs-farmhouse {
		position: absolute;
		top: 5.4rem;
		right: 20%;
		width: 2.9rem;
		height: 1.85rem;
		z-index: 1;
		background: #fff1d6;
		border-radius: 0.12rem;
		box-shadow: inset -0.4rem 0 0 rgba(203, 153, 94, 0.28);
	}

	.cs-farmhouse::before {
		content: '';
		position: absolute;
		left: -0.28rem;
		right: -0.28rem;
		bottom: 100%;
		height: 1.1rem;
		background: linear-gradient(180deg, #f08a70, #d95f4a);
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
	}

	.cs-farmhouse::after {
		content: '';
		position: absolute;
		left: 0.4rem;
		bottom: 0;
		width: 0.66rem;
		height: 0.95rem;
		border-radius: 0.28rem 0.28rem 0 0;
		background: #c98f54;
		box-shadow: 1.15rem -0.28rem 0 -0.1rem #8fc8ee;
	}

	.cs-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 10.55rem;
		height: 1.35rem;
		z-index: 1;
		background:
			linear-gradient(
				180deg,
				transparent 0 0.34rem,
				#fffaf0 0.34rem 0.5rem,
				transparent 0.5rem 0.86rem,
				#fffaf0 0.86rem 1.02rem,
				transparent 1.02rem
			),
			repeating-linear-gradient(90deg, #fffdf7 0 0.44rem, transparent 0.44rem 1rem);
		-webkit-mask-image: linear-gradient(90deg, transparent, #000 7%, #000 93%, transparent);
		mask-image: linear-gradient(90deg, transparent, #000 7%, #000 93%, transparent);
		filter: drop-shadow(0 0.1rem 0 rgba(110, 85, 50, 0.22));
		opacity: 0.96;
	}

	.cs-flower {
		position: absolute;
		z-index: 1;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd66e 0 30%, #f08a9b 34% 100%);
		box-shadow:
			0 -0.3rem 0 -0.06rem #f8b3bd,
			0 0.3rem 0 -0.06rem #f8b3bd,
			-0.3rem 0 0 -0.06rem #f8b3bd,
			0.3rem 0 0 -0.06rem #f8b3bd;
	}

	.cs-flower.f1 {
		left: 4%;
		top: 12.5rem;
	}

	.cs-flower.f2 {
		right: 5%;
		top: 12.9rem;
		transform: scale(0.85);
	}

	.cs-flower.f3 {
		left: 12%;
		top: 14.6rem;
		transform: scale(0.8);
	}

	.cs-signal {
		position: absolute;
		top: 4.15rem;
		right: 0.95rem;
		width: 1.5rem;
		height: 3.55rem;
		z-index: 2;
		background: linear-gradient(
			90deg,
			transparent calc(50% - 0.1rem),
			#9a7652 calc(50% - 0.1rem) calc(50% + 0.1rem),
			transparent calc(50% + 0.1rem)
		);
	}

	.cs-signal::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.78rem;
		height: 1.5rem;
		margin-left: -0.39rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #5c483a, #382b23);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.12),
			0 0.1rem 0 rgba(60, 40, 20, 0.35);
		z-index: 1;
	}

	.cs-signal::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.05rem;
		height: 0.26rem;
		margin-left: -0.525rem;
		border-radius: 999px;
		background: #8a6a4a;
	}

	.cs-signal-lamp {
		position: absolute;
		left: 50%;
		width: 0.44rem;
		height: 0.44rem;
		margin-left: -0.22rem;
		border-radius: 50%;
		z-index: 2;
		transition:
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.cs-signal-lamp.red {
		top: 0.17rem;
		background: #f0655d;
		box-shadow: 0 0 0.42rem rgba(240, 101, 93, 0.9);
	}

	.cs-signal-lamp.green {
		top: 0.82rem;
		background: #3d5a48;
	}

	.cs-signal.go .cs-signal-lamp.red {
		background: #7a4a45;
		box-shadow: none;
	}

	.cs-signal.go .cs-signal-lamp.green {
		background: #86e392;
		box-shadow: 0 0 0.5rem rgba(134, 227, 146, 0.95);
	}

	.cs-signpost {
		position: absolute;
		top: 6.1rem;
		right: 3.2rem;
		width: 3.1rem;
		height: 3.1rem;
		z-index: 2;
	}

	.cs-signpost::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.9rem;
		bottom: 0;
		width: 0.2rem;
		margin-left: -0.1rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #b07a44, #7d5027);
	}

	.cs-sign-plaque {
		position: absolute;
		left: 0;
		top: 0;
		display: grid;
		place-items: center;
		width: 100%;
		height: 1.2rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #fff0c2, #ffd66e);
		border: 2px solid #b98548;
		color: #5a3a16;
		font-size: 0.72rem;
		font-weight: 900;
		font-style: normal;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		line-height: 1;
		box-shadow: 0 0.14rem 0 #9c6a36;
		box-sizing: border-box;
	}

	.cs-platform {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 6.5rem;
		z-index: 1;
		background:
			repeating-linear-gradient(90deg, rgba(160, 110, 50, 0.07) 0 2px, transparent 2px 5.2rem),
			linear-gradient(180deg, #f8e6c6, #e6c894);
		border-top: 4px solid #c99a5c;
		box-shadow: inset 0 0.35rem 0 rgba(255, 255, 255, 0.4);
	}

	.cs-platform::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0.42rem;
		height: 0.26rem;
		background: repeating-linear-gradient(90deg, #ffd66e 0 1.05rem, #dba64e 1.05rem 1.35rem);
		opacity: 0.85;
	}

	.cs-bunny {
		position: absolute;
		top: 0.55rem;
		left: 0.65rem;
		width: 3.3rem;
		height: 3.3rem;
		z-index: 3;
		transform-origin: 50% 92%;
	}

	.cs-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cs-bunny.hop {
		animation: cs-bunny-hop 640ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	@keyframes cs-bunny-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		30% {
			transform: translateY(-0.55rem) scale(1.06) rotate(-4deg);
		}
		55% {
			transform: translateY(0) scale(0.97);
		}
		75% {
			transform: translateY(-0.24rem) scale(1.03) rotate(3deg);
		}
	}

	.cs-decor-fruit {
		position: absolute;
		z-index: 2;
		display: block;
	}

	.cs-decor-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cs-decor-fruit.df1 {
		left: 0.55rem;
		bottom: 0.5rem;
		width: 1.9rem;
		height: 1.9rem;
		transform: rotate(-5deg);
	}

	.cs-decor-fruit.df2 {
		right: 0.55rem;
		bottom: 0.5rem;
		width: 1.7rem;
		height: 2rem;
		transform: rotate(5deg);
	}

	.cs-scene {
		position: relative;
		z-index: 4;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
	}

	.cs-ribbon-row {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 2rem;
	}

	.cs-train-wrap {
		position: relative;
		width: 100%;
		padding: 1.65rem 0 1.25rem;
		box-sizing: border-box;
	}

	.cs-rail {
		position: absolute;
		left: 3%;
		right: 3%;
		bottom: 0.52rem;
		height: 0.24rem;
		z-index: 0;
		border-radius: 999px;
		background: linear-gradient(180deg, #6f4a2a, #56381f);
		pointer-events: none;
	}

	.cs-rail::before {
		content: '';
		position: absolute;
		left: 1%;
		right: 1%;
		top: 0.2rem;
		height: 0.34rem;
		background: repeating-linear-gradient(90deg, #8a5a2b 0 0.26rem, transparent 0.26rem 0.95rem);
	}

	.cs-train {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.3rem;
		width: 100%;
		transform-origin: 50% 100%;
	}

	.cs-train.chug {
		animation: cs-chug 460ms cubic-bezier(0.3, 1.3, 0.5, 1);
	}

	@keyframes cs-chug {
		0% {
			transform: translateX(0);
		}
		35% {
			transform: translateX(0.32rem) rotate(-0.5deg);
		}
		68% {
			transform: translateX(0.14rem);
		}
		100% {
			transform: translateX(0);
		}
	}

	.cs-wagon-slot {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		max-width: 5.3rem;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.cs-wagon {
		position: relative;
		width: 100%;
		height: var(--wagon-h);
		border-radius: 0.9rem 0.9rem 0.65rem 0.65rem;
		border: 3px solid #c58a3a;
		background: linear-gradient(180deg, #fff8e8, #ffe9c2);
		display: grid;
		place-items: center;
		box-shadow:
			inset 0 -0.24rem 0 rgba(160, 100, 40, 0.16),
			0 0.2rem 0 #b07a3a,
			0 0.36rem 0.55rem rgba(90, 55, 20, 0.18);
		box-sizing: border-box;
		transition:
			background 180ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.cs-wagon.anchor {
		background: linear-gradient(180deg, #fff3cf, #ffdf94);
		box-shadow:
			inset 0 -0.24rem 0 rgba(160, 100, 40, 0.2),
			0 0.2rem 0 #c58a3a,
			0 0.36rem 0.55rem rgba(90, 55, 20, 0.18),
			0 0 0 0.2rem rgba(255, 214, 110, 0.35);
	}

	.cs-wagon.missing {
		border-style: dashed;
		border-color: #b98548;
		background: #fffaf0;
		box-shadow:
			inset 0 -0.2rem 0 rgba(160, 100, 40, 0.08),
			0 0.2rem 0 rgba(185, 133, 72, 0.5);
	}

	.cs-wagon.good {
		border-style: solid;
		border-color: #6fbf73;
		background: linear-gradient(180deg, #f2fbf0, #dcf3d6);
		box-shadow:
			inset 0 -0.24rem 0 rgba(60, 130, 65, 0.18),
			0 0 0 0.22rem rgba(111, 191, 115, 0.28),
			0 0.2rem 0 #4f9e55;
		animation: cs-wagon-pop 340ms ease;
	}

	@keyframes cs-wagon-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.12) rotate(-2deg);
		}
		100% {
			transform: scale(1);
		}
	}

	.cs-roof {
		position: absolute;
		left: 11%;
		right: 11%;
		top: -0.64rem;
		height: 0.64rem;
		border-radius: 999px 999px 0.2rem 0.2rem;
		background: #f4a3a3;
		border: 2px solid rgba(120, 70, 40, 0.25);
		border-bottom: 0;
		box-sizing: border-box;
	}

	.cs-wagon[data-wagon='1'] .cs-roof,
	.cs-wagon.anchor .cs-roof {
		background: #f5a623;
	}

	.cs-wagon[data-wagon='2'] .cs-roof {
		background: #7fb5e6;
	}

	.cs-wagon.missing .cs-roof {
		background: #d9c3a4;
	}

	.cs-wagon.good .cs-roof {
		background: #8fd392;
	}

	.cs-window {
		display: grid;
		place-items: center;
		width: 3.1rem;
		height: 2.7rem;
		border-radius: 0.62rem;
		background: #fffdf7;
		border: 2px solid #e2c79b;
		color: #5a3a16;
		font-size: 1.78rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: inset 0 -0.14rem 0 rgba(160, 110, 50, 0.14);
		box-sizing: border-box;
	}

	.cs-wagon.anchor .cs-window {
		border-color: #d9a45a;
		background: linear-gradient(180deg, #fffdf4, #fff0c8);
	}

	.cs-wagon.missing .cs-window {
		background: transparent;
		border-style: dashed;
		border-color: #d3ae7d;
		color: #b08a5a;
		box-shadow: none;
	}

	.cs-wagon.good .cs-window {
		background: linear-gradient(180deg, #ffffff, #ecf9e8);
		border: 2px solid #6fbf73;
		color: #2d6b32;
		box-shadow: 0 0 0.6rem rgba(111, 191, 115, 0.4);
	}

	.cs-num {
		display: block;
		line-height: 1;
	}

	.cs-pennant {
		position: absolute;
		left: 50%;
		top: -1.88rem;
		transform: translateX(-50%);
		z-index: 3;
		display: grid;
		place-items: center;
		min-width: 1.6rem;
		height: 1.2rem;
		padding: 0 0.32rem;
		border-radius: 0.6rem 0.6rem 0.6rem 0.15rem;
		background: linear-gradient(180deg, #ffd66e, #f5a623);
		border: 2px solid #b98548;
		color: #5a3a16;
		font-size: 0.9rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.1rem 0 rgba(120, 75, 25, 0.3);
		box-sizing: border-box;
	}

	.cs-pennant[data-arrow='after'] {
		border-radius: 0.55rem 0.55rem 0.15rem 0.55rem;
	}

	.cs-wheels {
		position: absolute;
		left: 50%;
		bottom: -0.5rem;
		transform: translateX(-50%);
		display: flex;
		gap: 0.46rem;
		z-index: 1;
	}

	.cs-wheels i {
		display: block;
		width: 0.92rem;
		height: 0.92rem;
		border-radius: 50%;
		background: radial-gradient(circle, #f5d47a 0 24%, #4a3a30 30% 62%, #2f2622 68% 100%);
		border: 2px solid #3a2c24;
		box-sizing: border-box;
	}

	.cs-train.chug .cs-wheels i {
		animation: cs-wheel 460ms ease-in-out;
	}

	@keyframes cs-wheel {
		0% {
			transform: rotate(0deg);
		}
		100% {
			transform: rotate(180deg);
		}
	}

	.cs-engine {
		position: relative;
		flex: none;
		width: 3.1rem;
		height: 3.85rem;
		margin-left: 0.1rem;
		z-index: 1;
	}

	.cs-engine-cab {
		position: absolute;
		left: 0;
		bottom: 0;
		width: 1.85rem;
		height: 2.5rem;
		border-radius: 0.65rem 0.65rem 0.4rem 0.4rem;
		background: linear-gradient(180deg, #f58a6e, #e4574f);
		border: 3px solid #b6423c;
		box-shadow: inset 0 -0.2rem 0 rgba(120, 30, 25, 0.2);
		box-sizing: border-box;
	}

	.cs-engine-cab::before {
		content: '';
		position: absolute;
		left: 0.26rem;
		top: 0.34rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 0.22rem;
		background: linear-gradient(180deg, #d8f0ff, #9bd3f5);
		border: 2px solid #ffffff;
		box-sizing: border-box;
	}

	.cs-engine-boiler {
		position: absolute;
		right: 0;
		bottom: 0.42rem;
		width: 1.65rem;
		height: 1.75rem;
		border-radius: 0.45rem 1.05rem 1.05rem 0.45rem;
		background: linear-gradient(180deg, #ffd66e, #f5a623);
		border: 3px solid #c58a3a;
		box-shadow: inset 0 -0.2rem 0 rgba(150, 90, 20, 0.22);
		box-sizing: border-box;
	}

	.cs-engine-funnel {
		position: absolute;
		right: 0.42rem;
		bottom: 2.05rem;
		width: 0.7rem;
		height: 0.85rem;
		border-radius: 0.18rem 0.18rem 0.1rem 0.1rem;
		background: #4a3a30;
	}

	.cs-engine-funnel::before {
		content: '';
		position: absolute;
		left: -0.14rem;
		top: -0.16rem;
		width: 0.98rem;
		height: 0.3rem;
		border-radius: 999px;
		background: #3a2c24;
	}

	.cs-engine > .cs-wheels {
		left: 52%;
		gap: 0.38rem;
	}

	.cs-puff {
		position: absolute;
		right: 0.42rem;
		bottom: 2.95rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.95);
		box-shadow: 0 0 0 2px rgba(200, 225, 240, 0.35);
		opacity: 0;
		pointer-events: none;
		z-index: 3;
	}

	.cs-train.chug .cs-puff {
		animation: cs-puff 760ms ease-out both;
		animation-delay: var(--pd, 0ms);
	}

	.cs-puff.p1 {
		--pd: 0ms;
	}

	.cs-puff.p2 {
		--pd: 130ms;
		right: 0.82rem;
	}

	.cs-puff.p3 {
		--pd: 260ms;
		right: 0.62rem;
	}

	@keyframes cs-puff {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.5);
		}
		25% {
			opacity: 0.95;
		}
		100% {
			opacity: 0;
			transform: translate(0.75rem, -1.7rem) scale(1.45);
		}
	}

	.cs-burst {
		left: 50%;
		top: 28%;
	}

	.cs-tiles-wrap {
		margin-top: 0.1rem;
		padding-top: 0.3rem;
	}

	.cs-tiles {
		gap: 0.62rem;
	}

	.cs-tile {
		width: 4.25rem;
		height: 3.9rem;
		border-radius: 0.85rem;
		border: 3px solid #b98548;
		border-left-style: dashed;
		border-right-style: dashed;
		background: linear-gradient(180deg, #fffdf7, #fff1d6);
		color: #5a3a16;
		font-size: 1.85rem;
		box-shadow:
			0 0.22rem 0 #9c6a36,
			0 0.35rem 0.5rem rgba(90, 55, 20, 0.18);
	}

	.cs-tile::before {
		content: '';
		position: absolute;
		left: 0.44rem;
		right: 0.44rem;
		top: 0.3rem;
		height: 3px;
		background: repeating-linear-gradient(
			90deg,
			rgba(185, 133, 72, 0.45) 0 0.24rem,
			transparent 0.24rem 0.46rem
		);
		pointer-events: none;
	}

	/* ── B — Moonlit night express (ne-) ────────────────────────────────────── */
	.ne-stage {
		--wagon-h: 4.85rem;
		min-height: 27.6rem;
		padding: 1rem 0.65rem 0.85rem;
		justify-content: flex-end;
		border-color: #34397f;
		box-shadow: inset 0 0.25rem 0.9rem rgba(4, 6, 26, 0.45);
		background:
			radial-gradient(ellipse 44% 24% at 83% 12%, rgba(255, 226, 140, 0.3), transparent 72%),
			linear-gradient(
				180deg,
				#10143a 0%,
				#1a1e54 24%,
				#2e2869 42%,
				#3b3177 46%,
				#1b2b4b 46.2%,
				#162643 68%,
				#0d1930 100%
			);
	}

	.ne-star {
		position: absolute;
		z-index: 0;
		width: var(--s, 0.18rem);
		height: var(--s, 0.18rem);
		border-radius: 50%;
		background: #fff6d8;
		box-shadow: 0 0 0.26rem rgba(255, 240, 190, 0.9);
		opacity: 0.85;
		animation: ne-twinkle var(--dur, 2.8s) ease-in-out infinite alternate;
		animation-delay: var(--d, 0ms);
		pointer-events: none;
	}

	@keyframes ne-twinkle {
		from {
			opacity: 0.3;
			transform: scale(0.78);
		}
		to {
			opacity: 1;
			transform: scale(1.18);
		}
	}

	.ne-moon {
		position: absolute;
		top: 0.8rem;
		right: 1.2rem;
		width: 3.3rem;
		height: 3.3rem;
		border-radius: 50%;
		z-index: 1;
		background: radial-gradient(circle at 70% 34%, transparent 0 51%, #fff1b8 53% 100%);
		filter: drop-shadow(0 0 0.55rem rgba(255, 226, 140, 0.85));
		animation: ne-moon-glow 3.6s ease-in-out infinite alternate;
	}

	@keyframes ne-moon-glow {
		from {
			filter: drop-shadow(0 0 0.4rem rgba(255, 226, 140, 0.65));
		}
		to {
			filter: drop-shadow(0 0 0.8rem rgba(255, 232, 160, 1));
		}
	}

	.ne-cloud {
		position: absolute;
		height: 1.35rem;
		border-radius: 999px;
		background: rgba(168, 174, 240, 0.3);
		z-index: 1;
	}

	.ne-cloud::before,
	.ne-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: rgba(168, 174, 240, 0.3);
	}

	.ne-cloud::before {
		left: 18%;
		top: -58%;
		width: 44%;
		height: 130%;
	}

	.ne-cloud::after {
		right: 16%;
		top: -34%;
		width: 34%;
		height: 100%;
	}

	.ne-cloud.c1 {
		left: 4.8rem;
		top: 1.3rem;
		width: 3.1rem;
		animation: ne-cloud-drift 12s ease-in-out infinite alternate;
	}

	.ne-cloud.c2 {
		right: 5.7rem;
		top: 3rem;
		width: 2.3rem;
		height: 1.05rem;
		animation: ne-cloud-drift 15s ease-in-out infinite alternate-reverse;
	}

	@keyframes ne-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(1.5rem);
		}
	}

	.ne-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 0;
	}

	.ne-hill.h1 {
		left: -3.4rem;
		top: 6.1rem;
		width: 18rem;
		height: 6.4rem;
		background: #141a44;
	}

	.ne-hill.h2 {
		right: -4.4rem;
		top: 6.5rem;
		width: 21rem;
		height: 6.1rem;
		background: #1d2154;
	}

	.ne-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 11.1rem;
		height: 1.35rem;
		z-index: 1;
		opacity: 0.92;
		background:
			linear-gradient(
				180deg,
				transparent 0 0.34rem,
				#0a1130 0.34rem 0.5rem,
				transparent 0.5rem 0.86rem,
				#0a1130 0.86rem 1.02rem,
				transparent 1.02rem
			),
			repeating-linear-gradient(90deg, #0c1436 0 0.44rem, transparent 0.44rem 1rem);
		-webkit-mask-image: linear-gradient(90deg, transparent, #000 7%, #000 93%, transparent);
		mask-image: linear-gradient(90deg, transparent, #000 7%, #000 93%, transparent);
		filter: drop-shadow(0 0 0.18rem rgba(150, 170, 255, 0.35));
	}

	.ne-lantern {
		position: absolute;
		bottom: 0.35rem;
		left: 0.7rem;
		width: 1.4rem;
		height: 8.2rem;
		z-index: 2;
	}

	.ne-lantern.l2 {
		left: auto;
		right: 0.7rem;
	}

	.ne-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.22rem;
		height: 100%;
		margin-left: -0.11rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #3b4188, #12183f);
	}

	.ne-lantern::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -2.1rem;
		width: 5.8rem;
		height: 5.8rem;
		margin-left: -2.9rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 214, 110, 0.5) 0%,
			rgba(255, 200, 90, 0.2) 42%,
			transparent 70%
		);
		animation: ne-glow 3.2s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.ne-lantern.l2::after {
		animation-delay: -1.4s;
	}

	.ne-lantern-lamp {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.98rem;
		height: 1.18rem;
		margin-left: -0.49rem;
		border-radius: 0.44rem 0.44rem 0.3rem 0.3rem;
		background: linear-gradient(180deg, #fff7cf, #ffd66e 55%, #f5a623);
		border: 2px solid #6b5320;
		box-shadow:
			0 0 0.7rem 0.28rem rgba(255, 214, 110, 0.75),
			0 0 1.6rem 0.5rem rgba(255, 190, 80, 0.35);
		box-sizing: border-box;
		z-index: 1;
		animation: ne-flicker 2.4s ease-in-out infinite;
	}

	.ne-lantern.l2 .ne-lantern-lamp {
		animation-delay: -1.1s;
	}

	.ne-lantern-lamp::before {
		content: '';
		position: absolute;
		left: -0.24rem;
		right: -0.24rem;
		top: -0.26rem;
		height: 0.2rem;
		border-radius: 999px;
		background: #3a2f1c;
	}

	@keyframes ne-flicker {
		0%,
		100% {
			opacity: 1;
			filter: brightness(1);
		}
		40% {
			opacity: 0.88;
			filter: brightness(1.12);
		}
		65% {
			opacity: 0.96;
			filter: brightness(0.95);
		}
	}

	@keyframes ne-glow {
		from {
			opacity: 0.72;
			transform: scale(0.94);
		}
		to {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	.ne-firefly {
		--fx: 0.7rem;
		--fy: -0.5rem;
		--ix: 0rem;
		--iy: 0rem;
		position: absolute;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		z-index: 2;
		background: radial-gradient(circle, #fff9c2 0 30%, #ffe066 62%, rgba(255, 200, 60, 0) 100%);
		box-shadow: 0 0 0.55rem 0.18rem rgba(255, 220, 110, 0.65);
		animation: ne-firefly-drift var(--dur, 5s) ease-in-out infinite alternate;
		animation-delay: var(--d, 0ms);
		pointer-events: none;
	}

	.ne-firefly.f1 {
		left: 7%;
		top: 8.6rem;
		--fx: 0.9rem;
		--fy: -0.7rem;
		--ix: 13rem;
		--iy: 4.2rem;
	}

	.ne-firefly.f2 {
		right: 8%;
		top: 9.4rem;
		--fx: -0.8rem;
		--fy: 0.6rem;
		--ix: -12rem;
		--iy: 3.6rem;
	}

	.ne-firefly.f3 {
		left: 13%;
		top: 16.6rem;
		--fx: 0.7rem;
		--fy: 0.5rem;
		--ix: 9.5rem;
		--iy: -2.6rem;
	}

	.ne-firefly.f4 {
		right: 13%;
		top: 17.2rem;
		--fx: -0.6rem;
		--fy: -0.5rem;
		--ix: -9rem;
		--iy: -2.8rem;
	}

	.ne-firefly.in {
		animation: ne-firefly-in 980ms ease-in forwards;
	}

	@keyframes ne-firefly-drift {
		from {
			transform: translate(0, 0);
		}
		to {
			transform: translate(var(--fx), var(--fy));
		}
	}

	@keyframes ne-firefly-in {
		0% {
			transform: translate(0, 0) scale(1);
			opacity: 1;
		}
		100% {
			transform: translate(var(--ix), var(--iy)) scale(1.3);
			opacity: 0.95;
		}
	}

	.ne-platform {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 6.5rem;
		z-index: 1;
		border-top: 4px solid #565aa8;
		background:
			radial-gradient(ellipse 52% 70% at 50% 26%, rgba(255, 214, 110, 0.22), transparent 72%),
			repeating-linear-gradient(90deg, rgba(0, 0, 10, 0.2) 0 2px, transparent 2px 5.2rem),
			linear-gradient(180deg, #3b3d78, #252958);
		box-shadow: inset 0 0.35rem 0 rgba(180, 190, 255, 0.12);
	}

	.ne-platform::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0.42rem;
		height: 0.26rem;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 214, 110, 0.85) 0 1.05rem,
			rgba(180, 138, 60, 0.8) 1.05rem 1.35rem
		);
		opacity: 0.75;
	}

	.ne-bunny {
		position: absolute;
		top: 0.55rem;
		left: 0.65rem;
		width: 3.3rem;
		height: 3.3rem;
		z-index: 3;
		transform-origin: 50% 92%;
	}

	.ne-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ne-bunny.hop {
		animation: ne-bunny-hop 640ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	@keyframes ne-bunny-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		30% {
			transform: translateY(-0.55rem) scale(1.06) rotate(-4deg);
		}
		55% {
			transform: translateY(0) scale(0.97);
		}
		75% {
			transform: translateY(-0.24rem) scale(1.03) rotate(3deg);
		}
	}

	.ne-nightcap {
		position: absolute;
		top: -0.5rem;
		left: 1.08rem;
		width: 1.9rem;
		height: 1.42rem;
		z-index: 5;
		transform: rotate(12deg);
		transform-origin: 30% 100%;
		pointer-events: none;
	}

	.ne-nightcap::before {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(115deg, #9384f5 0 0.26rem, #6a59d6 0.26rem 0.52rem);
		clip-path: polygon(4% 100%, 44% 2%, 96% 100%);
	}

	.ne-nightcap::after {
		content: '';
		position: absolute;
		left: 36%;
		top: -0.2rem;
		width: 0.48rem;
		height: 0.48rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fffdf7, #ffe9b8 70%, #e2c184);
		box-shadow: 0 0.05rem 0.14rem rgba(20, 15, 40, 0.4);
	}

	.ne-scene {
		position: relative;
		z-index: 4;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
	}

	.ne-ribbon-row {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 2rem;
	}

	.ne-train-wrap {
		position: relative;
		width: 100%;
		padding: 1.65rem 0 1.25rem;
		box-sizing: border-box;
	}

	.ne-rail {
		position: absolute;
		left: 3%;
		right: 3%;
		bottom: 0.52rem;
		height: 0.24rem;
		z-index: 0;
		border-radius: 999px;
		background: linear-gradient(180deg, #2a2f6e, #171b48);
		pointer-events: none;
	}

	.ne-rail::before {
		content: '';
		position: absolute;
		left: 1%;
		right: 1%;
		top: 0.2rem;
		height: 0.34rem;
		background: repeating-linear-gradient(90deg, #4a4f94 0 0.26rem, transparent 0.26rem 0.95rem);
	}

	.ne-train {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.3rem;
		width: 100%;
		transform-origin: 50% 100%;
	}

	.ne-train.chug {
		animation: ne-chug 460ms cubic-bezier(0.3, 1.3, 0.5, 1);
	}

	@keyframes ne-chug {
		0% {
			transform: translateX(0);
		}
		35% {
			transform: translateX(0.32rem) rotate(-0.5deg);
		}
		68% {
			transform: translateX(0.14rem);
		}
		100% {
			transform: translateX(0);
		}
	}

	.ne-wagon-slot {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		max-width: 5.3rem;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.ne-wagon {
		position: relative;
		width: 100%;
		height: var(--wagon-h);
		border-radius: 0.9rem 0.9rem 0.65rem 0.65rem;
		border: 3px solid #7c7fd0;
		background: linear-gradient(180deg, #40448f, #2c2f6c);
		display: grid;
		place-items: center;
		box-shadow:
			inset 0 -0.24rem 0 rgba(10, 12, 45, 0.35),
			0 0.2rem 0 #1c1f52,
			0 0.36rem 0.6rem rgba(5, 8, 30, 0.4);
		box-sizing: border-box;
		transition:
			background 180ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.ne-wagon.anchor {
		border-color: #e0b04a;
		background: linear-gradient(180deg, #55509a, #3a367c);
		box-shadow:
			inset 0 -0.24rem 0 rgba(10, 12, 45, 0.32),
			0 0.2rem 0 #2a2762,
			0 0.36rem 0.6rem rgba(5, 8, 30, 0.4),
			0 0 0 0.22rem rgba(255, 214, 110, 0.35);
	}

	.ne-wagon.missing {
		border-style: dashed;
		border-color: #9a97e0;
		background: linear-gradient(180deg, #2a2e66, #222554);
		box-shadow:
			inset 0 -0.2rem 0 rgba(10, 12, 45, 0.3),
			0 0.2rem 0 rgba(60, 60, 130, 0.6);
	}

	.ne-wagon.good {
		border-style: solid;
		border-color: #6fbf73;
		background: linear-gradient(180deg, #2f6158, #254a4c);
		box-shadow:
			inset 0 -0.24rem 0 rgba(10, 40, 30, 0.3),
			0 0 0 0.22rem rgba(143, 211, 146, 0.32),
			0 0 1.1rem rgba(255, 224, 130, 0.55),
			0 0.2rem 0 #3f7d55;
		animation: ne-wagon-pop 340ms ease;
	}

	@keyframes ne-wagon-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.12) rotate(-2deg);
		}
		100% {
			transform: scale(1);
		}
	}

	.ne-roof {
		position: absolute;
		left: 11%;
		right: 11%;
		top: -0.64rem;
		height: 0.66rem;
		border-radius: 999px 999px 0.22rem 0.22rem;
		background: #e58aa8;
		border: 2px solid rgba(15, 18, 60, 0.5);
		border-bottom: 0;
		box-sizing: border-box;
	}

	.ne-wagon[data-wagon='1'] .ne-roof,
	.ne-wagon.anchor .ne-roof {
		background: #ffd66e;
	}

	.ne-wagon[data-wagon='2'] .ne-roof {
		background: #7fb5e6;
	}

	.ne-wagon.missing .ne-roof {
		background: #555a9e;
	}

	.ne-wagon.good .ne-roof {
		background: #8fd392;
	}

	.ne-window {
		display: grid;
		place-items: center;
		width: 3.1rem;
		height: 2.7rem;
		border-radius: 0.6rem;
		background: linear-gradient(180deg, #fff3cf, #ffd66e);
		border: 2px solid #e0a03c;
		color: #5a3a16;
		font-size: 1.78rem;
		font-weight: 900;
		line-height: 1;
		box-shadow:
			0 0 0.65rem rgba(255, 214, 110, 0.65),
			inset 0 -0.12rem 0 rgba(160, 100, 40, 0.18);
		box-sizing: border-box;
	}

	.ne-wagon.anchor .ne-window {
		box-shadow:
			0 0 0.95rem rgba(255, 214, 110, 0.95),
			0 0 0 2px rgba(255, 224, 130, 0.35),
			inset 0 -0.12rem 0 rgba(160, 100, 40, 0.18);
	}

	.ne-wagon.missing .ne-window {
		background: transparent;
		border-style: dashed;
		border-color: #9a97e0;
		color: #b9b6ff;
		box-shadow: none;
	}

	.ne-wagon.good .ne-window {
		background: linear-gradient(180deg, #f6ffe9, #d2f2d4);
		border: 2px solid #6fbf73;
		color: #2d6b32;
		box-shadow:
			0 0 0.85rem rgba(190, 240, 160, 0.85),
			0 0 0.4rem rgba(255, 224, 130, 0.6);
	}

	.ne-num {
		display: block;
		line-height: 1;
	}

	.ne-pennant {
		position: absolute;
		left: 50%;
		top: -1.88rem;
		transform: translateX(-50%);
		z-index: 3;
		display: grid;
		place-items: center;
		min-width: 1.6rem;
		height: 1.2rem;
		padding: 0 0.32rem;
		border-radius: 0.6rem 0.6rem 0.6rem 0.15rem;
		background: linear-gradient(180deg, #ffd66e, #f5a623);
		border: 2px solid #b98548;
		color: #5a3a16;
		font-size: 0.9rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.1rem 0 rgba(12, 14, 50, 0.45);
		box-sizing: border-box;
	}

	.ne-pennant[data-arrow='after'] {
		border-radius: 0.55rem 0.55rem 0.15rem 0.55rem;
	}

	.ne-wheels {
		position: absolute;
		left: 50%;
		bottom: -0.5rem;
		transform: translateX(-50%);
		display: flex;
		gap: 0.46rem;
		z-index: 1;
	}

	.ne-wheels i {
		display: block;
		width: 0.92rem;
		height: 0.92rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd66e 0 22%, #2a2d5c 28% 62%, #16183c 68% 100%);
		border: 2px solid #4a4d90;
		box-sizing: border-box;
	}

	.ne-train.chug .ne-wheels i {
		animation: ne-wheel 460ms ease-in-out;
	}

	@keyframes ne-wheel {
		0% {
			transform: rotate(0deg);
		}
		100% {
			transform: rotate(180deg);
		}
	}

	.ne-engine {
		position: relative;
		flex: none;
		width: 3.1rem;
		height: 3.85rem;
		margin-left: 0.1rem;
		z-index: 1;
	}

	.ne-beam {
		position: absolute;
		right: -3.4rem;
		bottom: 1.02rem;
		width: 4rem;
		height: 1.5rem;
		background: linear-gradient(90deg, rgba(255, 234, 150, 0.78), rgba(255, 234, 150, 0));
		clip-path: polygon(0 38%, 100% 0, 100% 100%, 0 62%);
		opacity: 0;
		transform-origin: 0 50%;
		pointer-events: none;
		z-index: 0;
	}

	.ne-train.chug .ne-beam {
		animation: ne-beam-flash 940ms ease-out both;
	}

	@keyframes ne-beam-flash {
		0% {
			opacity: 0;
			transform: scaleX(0.3);
		}
		22% {
			opacity: 1;
			transform: scaleX(1);
		}
		62% {
			opacity: 0.85;
			transform: scaleX(1);
		}
		100% {
			opacity: 0;
			transform: scaleX(1.06);
		}
	}

	.ne-lamp {
		position: absolute;
		right: -0.14rem;
		bottom: 1.42rem;
		width: 0.78rem;
		height: 0.78rem;
		border-radius: 50%;
		z-index: 2;
		background: radial-gradient(circle at 45% 45%, #fffbe0, #ffd66e 55%, #f5a623);
		border: 2px solid #7a5a1e;
		box-shadow: 0 0 0.8rem 0.35rem rgba(255, 224, 130, 0.85);
		box-sizing: border-box;
		transition: box-shadow 180ms ease;
	}

	.ne-train.chug .ne-lamp {
		box-shadow:
			0 0 1.2rem 0.6rem rgba(255, 238, 170, 1),
			0 0 2.6rem 0.9rem rgba(255, 214, 110, 0.55);
	}

	.ne-engine-cab {
		position: absolute;
		left: 0;
		bottom: 0;
		width: 1.85rem;
		height: 2.5rem;
		border-radius: 0.65rem 0.65rem 0.4rem 0.4rem;
		background: linear-gradient(180deg, #7a5be0, #5137b8);
		border: 3px solid #3a2790;
		box-shadow: inset 0 -0.2rem 0 rgba(15, 10, 60, 0.3);
		box-sizing: border-box;
	}

	.ne-engine-cab::before {
		content: '';
		position: absolute;
		left: 0.26rem;
		top: 0.34rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 0.22rem;
		background: linear-gradient(180deg, #fff6d4, #ffd66e);
		border: 2px solid #ffe9a8;
		box-shadow: 0 0 0.5rem rgba(255, 214, 110, 0.8);
		box-sizing: border-box;
	}

	.ne-engine-boiler {
		position: absolute;
		right: 0;
		bottom: 0.42rem;
		width: 1.65rem;
		height: 1.75rem;
		border-radius: 0.45rem 1.05rem 1.05rem 0.45rem;
		background: linear-gradient(180deg, #5a63c9, #3a4299);
		border: 3px solid #2a2f78;
		box-shadow: inset 0 -0.2rem 0 rgba(10, 12, 50, 0.32);
		box-sizing: border-box;
	}

	.ne-engine-funnel {
		position: absolute;
		right: 0.42rem;
		bottom: 2.05rem;
		width: 0.7rem;
		height: 0.85rem;
		border-radius: 0.18rem 0.18rem 0.1rem 0.1rem;
		background: #1a1d4a;
	}

	.ne-engine-funnel::before {
		content: '';
		position: absolute;
		left: -0.14rem;
		top: -0.16rem;
		width: 0.98rem;
		height: 0.3rem;
		border-radius: 999px;
		background: #14163c;
	}

	.ne-engine > .ne-wheels {
		left: 52%;
		gap: 0.38rem;
	}

	.ne-puff {
		position: absolute;
		right: 0.42rem;
		bottom: 2.95rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: rgba(232, 232, 255, 0.92);
		opacity: 0;
		pointer-events: none;
		z-index: 3;
	}

	.ne-train.chug .ne-puff {
		animation: ne-puff 760ms ease-out both;
		animation-delay: var(--pd, 0ms);
	}

	.ne-puff.p1 {
		--pd: 0ms;
	}

	.ne-puff.p2 {
		--pd: 130ms;
		right: 0.82rem;
	}

	.ne-puff.p3 {
		--pd: 260ms;
		right: 0.62rem;
	}

	@keyframes ne-puff {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.5);
		}
		25% {
			opacity: 0.95;
		}
		100% {
			opacity: 0;
			transform: translate(0.75rem, -1.7rem) scale(1.45);
		}
	}

	.ne-burst {
		left: 50%;
		top: 28%;
	}

	.ne-tiles-wrap {
		margin-top: 0.1rem;
		padding-top: 0.3rem;
	}

	.ne-tiles {
		gap: 0.62rem;
	}

	.ne-tile {
		width: 4.2rem;
		height: 3.9rem;
		border-radius: 0.85rem;
		border: 3px solid #8f8ad8;
		border-left-style: dashed;
		border-right-style: dashed;
		background: linear-gradient(180deg, #f7f4ff, #e0dcfa);
		color: #2b2860;
		font-size: 1.85rem;
		box-shadow:
			0 0.22rem 0 #5b57a8,
			0 0.35rem 0.55rem rgba(0, 0, 20, 0.4),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.7);
	}

	.ne-tile::before {
		content: '';
		position: absolute;
		left: 0.42rem;
		right: 0.42rem;
		top: 0.3rem;
		height: 3px;
		background: repeating-linear-gradient(
			90deg,
			rgba(143, 138, 216, 0.55) 0 0.24rem,
			transparent 0.24rem 0.46rem
		);
		pointer-events: none;
	}

	/* ── C — Bunny's playroom pull train (pt-) ──────────────────────────────── */
	.pt-stage {
		--wagon-h: 4.6rem;
		min-height: 29rem;
		padding: 1rem 0.65rem 0.85rem;
		justify-content: flex-end;
		border-color: #e2c79b;
		background:
			radial-gradient(circle, rgba(214, 160, 96, 0.26) 0 0.11rem, transparent 0.14rem) 0 0 / 2.4rem
				2.4rem,
			repeating-linear-gradient(
				90deg,
				rgba(214, 160, 96, 0.15) 0 0.3rem,
				transparent 0.3rem 2.4rem
			),
			linear-gradient(180deg, #fff6e2 0%, #ffedd0 100%);
	}

	.pt-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 46%;
		z-index: 0;
		background:
			repeating-linear-gradient(90deg, rgba(120, 72, 30, 0.18) 0 2px, transparent 2px 3.3rem),
			linear-gradient(180deg, #e6b983, #d19c5f 45%, #bd8649 100%);
		border-top: 0.28rem solid #b07c48;
		box-shadow: inset 0 0.35rem 0.6rem rgba(90, 50, 20, 0.16);
	}

	.pt-bunting {
		position: absolute;
		top: 0.7rem;
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		justify-content: space-between;
		width: 12rem;
		height: 1.45rem;
		z-index: 1;
		border-top: 2px solid #b98548;
		padding: 0 0.2rem;
		box-sizing: border-box;
	}

	.pt-bunting i {
		display: block;
		width: 1.1rem;
		height: 1.25rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f58a6e;
	}

	.pt-bunting i:nth-child(2) {
		background: #ffd66e;
	}

	.pt-bunting i:nth-child(3) {
		background: #7fb5e6;
	}

	.pt-bunting i:nth-child(4) {
		background: #8fd392;
	}

	.pt-bunting i:nth-child(5) {
		background: #f4a3a3;
	}

	.pt-bunting i:nth-child(6) {
		background: #b9a3ec;
	}

	.pt-bunting i:nth-child(7) {
		background: #f5a623;
	}

	.pt-window {
		position: absolute;
		top: 0.85rem;
		right: 0.95rem;
		width: 4.4rem;
		height: 3.9rem;
		z-index: 1;
		border-radius: 0.5rem;
		border: 0.3rem solid #fffaf0;
		background: linear-gradient(180deg, #8fd3ff 0%, #c9ecff 55%, #a8dd85 55.2%, #7cc862 100%);
		box-shadow:
			0 0 0 2px #d9b98a,
			0 0.25rem 0 #d9b98a,
			0 0.4rem 0.6rem rgba(120, 80, 40, 0.22);
		box-sizing: border-box;
		overflow: hidden;
	}

	.pt-window::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.24rem;
		margin-left: -0.12rem;
		background: #fffaf0;
		box-shadow: 0 0 0 1px rgba(160, 120, 70, 0.25);
		z-index: 3;
	}

	.pt-window::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 50%;
		height: 0.24rem;
		margin-top: -0.12rem;
		background: #fffaf0;
		box-shadow: 0 0 0 1px rgba(160, 120, 70, 0.25);
		z-index: 3;
	}

	.pt-win-sun {
		position: absolute;
		right: 0.28rem;
		top: 0.26rem;
		width: 1.02rem;
		height: 1.02rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff6bd, #ffd34d 58%, #f5a623);
		box-shadow: 0 0 0.3rem rgba(245, 166, 35, 0.7);
		z-index: 1;
	}

	.pt-win-cloud {
		position: absolute;
		left: 0.34rem;
		top: 0.9rem;
		width: 1.35rem;
		height: 0.56rem;
		border-radius: 999px;
		background: #ffffff;
		z-index: 1;
		animation: pt-win-cloud 6s ease-in-out infinite alternate;
	}

	.pt-win-cloud::before {
		content: '';
		position: absolute;
		left: 20%;
		top: -62%;
		width: 46%;
		height: 130%;
		border-radius: 50%;
		background: #ffffff;
	}

	@keyframes pt-win-cloud {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.55rem);
		}
	}

	.pt-sill {
		position: absolute;
		top: 4.55rem;
		right: 0.62rem;
		width: 5.06rem;
		height: 0.38rem;
		border-radius: 0.2rem;
		background: #fffaf0;
		border: 2px solid #d9b98a;
		box-shadow: 0 0.16rem 0.3rem rgba(120, 80, 40, 0.22);
		z-index: 2;
		box-sizing: border-box;
	}

	.pt-shelf {
		position: absolute;
		top: 2.3rem;
		left: 0.9rem;
		width: 5.3rem;
		height: 0.34rem;
		z-index: 1;
		border-radius: 0.18rem;
		background: #d39b5d;
		border: 2px solid #9c6a36;
		box-shadow: 0 0.2rem 0.32rem rgba(90, 50, 20, 0.24);
		box-sizing: border-box;
	}

	.pt-shelf i {
		position: absolute;
		bottom: 100%;
		border-radius: 0.16rem 0.16rem 0 0;
		border: 2px solid rgba(90, 50, 20, 0.35);
		border-bottom: 0;
		box-sizing: border-box;
	}

	.pt-shelf i:nth-child(1) {
		left: 0.24rem;
		width: 0.9rem;
		height: 1.05rem;
		background: #f58a6e;
	}

	.pt-shelf i:nth-child(2) {
		left: 1.28rem;
		width: 0.78rem;
		height: 0.8rem;
		background: #7fb5e6;
	}

	.pt-shelf i:nth-child(3) {
		left: 2.2rem;
		width: 0.92rem;
		height: 1.18rem;
		background: #ffd66e;
	}

	.pt-shelf i:nth-child(4) {
		left: 3.28rem;
		width: 0.74rem;
		height: 0.72rem;
		background: #8fd392;
	}

	.pt-rug {
		position: absolute;
		left: 50%;
		bottom: 0.55rem;
		width: 95%;
		height: 13.2rem;
		transform: translateX(-50%);
		border-radius: 50%;
		z-index: 0;
		border: 3px solid #d98f7a;
		box-sizing: border-box;
		background: repeating-radial-gradient(
			ellipse at 50% 50%,
			#f6b8a8 0 0.55rem,
			#ffe2bd 0.55rem 1.1rem,
			#b7d9e8 1.1rem 1.55rem,
			#ffe2bd 1.55rem 2.1rem
		);
		box-shadow:
			inset 0 0.25rem 0.6rem rgba(120, 60, 40, 0.18),
			0 0.3rem 0.6rem rgba(90, 50, 20, 0.22);
	}

	.pt-rug::before {
		content: '';
		position: absolute;
		inset: 1.15rem 2.4rem 1.5rem;
		border-radius: 50%;
		border: 3px dashed rgba(255, 250, 238, 0.85);
	}

	.pt-chest {
		position: absolute;
		right: 0.9rem;
		bottom: 0.7rem;
		width: 3.4rem;
		height: 2.5rem;
		z-index: 1;
		border-radius: 0.35rem 0.35rem 0.5rem 0.5rem;
		background: linear-gradient(180deg, #d99a56 0 36%, #c48343 36% 100%);
		border: 2.5px solid #8f5f33;
		box-shadow:
			0 0.2rem 0 #7a4f2a,
			inset 0 0.14rem 0 rgba(255, 230, 190, 0.35);
		box-sizing: border-box;
	}

	.pt-chest::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 24%;
		width: 0.62rem;
		height: 0.62rem;
		margin-left: -0.31rem;
		border-radius: 0.15rem;
		background: #ffd66e;
		border: 2px solid #b98548;
		box-sizing: border-box;
	}

	.pt-chest::after {
		content: '';
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		top: 0.02rem;
		height: 0.16rem;
		border-radius: 999px;
		background: rgba(255, 235, 200, 0.45);
	}

	.pt-bunny {
		position: absolute;
		top: 11.9rem;
		left: 1.4rem;
		width: 3.4rem;
		height: 3.4rem;
		z-index: 3;
		transform-origin: 50% 92%;
	}

	.pt-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pt-bunny.joy {
		animation: pt-bunny-clap 640ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	@keyframes pt-bunny-clap {
		0%,
		100% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
		28% {
			transform: translateY(-0.5rem) scale(1.07) rotate(-5deg);
		}
		54% {
			transform: translateY(0) scale(0.96) rotate(4deg);
		}
		78% {
			transform: translateY(-0.22rem) scale(1.03) rotate(-2deg);
		}
	}

	.pt-bow {
		position: absolute;
		top: 0.02rem;
		left: 2.02rem;
		width: 1.32rem;
		height: 0.84rem;
		z-index: 5;
		transform: rotate(16deg);
		background: radial-gradient(circle at 50% 50%, #ffe0ea 0 16%, #f06292 20% 30%, transparent 34%);
		pointer-events: none;
	}

	.pt-bow::before,
	.pt-bow::after {
		content: '';
		position: absolute;
		top: 0.04rem;
		width: 0.62rem;
		height: 0.74rem;
		background: linear-gradient(180deg, #ff9bb5, #f06292);
		border: 2px solid #d9487a;
		box-sizing: border-box;
	}

	.pt-bow::before {
		left: 0;
		border-radius: 70% 30% 60% 40%;
		transform: rotate(-16deg);
	}

	.pt-bow::after {
		right: 0;
		border-radius: 30% 70% 40% 60%;
		transform: rotate(16deg);
	}

	.pt-decor-fruit {
		position: absolute;
		z-index: 2;
		display: block;
	}

	.pt-decor-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pt-decor-fruit.df1 {
		left: 0.55rem;
		bottom: 0.5rem;
		width: 1.85rem;
		height: 1.85rem;
		transform: rotate(-5deg);
	}

	.pt-decor-fruit.df2 {
		right: 4.75rem;
		bottom: 0.5rem;
		width: 1.8rem;
		height: 1.8rem;
		transform: rotate(5deg);
	}

	.pt-scene {
		position: relative;
		z-index: 4;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
	}

	.pt-ribbon-row {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 2rem;
	}

	.pt-train-wrap {
		position: relative;
		width: 100%;
		padding: 1.8rem 0 1.5rem;
		box-sizing: border-box;
	}

	.pt-train {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.32rem;
		width: 100%;
		transform-origin: 50% 100%;
	}

	.pt-train.chug {
		animation: pt-chug 480ms cubic-bezier(0.3, 1.3, 0.5, 1);
	}

	@keyframes pt-chug {
		0% {
			transform: translateX(0);
		}
		35% {
			transform: translateX(0.34rem) rotate(-0.6deg);
		}
		68% {
			transform: translateX(0.15rem);
		}
		100% {
			transform: translateX(0);
		}
	}

	.pt-wagon-slot {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		max-width: 5.3rem;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.pt-wagon {
		position: relative;
		width: 100%;
		height: var(--wagon-h);
		border-radius: 0.85rem 0.85rem 0.6rem 0.6rem;
		border: 3px solid #9c6a36;
		background: linear-gradient(180deg, #ffe2b2, #efbf7e);
		display: grid;
		place-items: center;
		box-shadow:
			inset 0 -0.24rem 0 rgba(140, 85, 35, 0.2),
			0 0.2rem 0 #8a5a2b,
			0 0.36rem 0.55rem rgba(90, 55, 20, 0.22);
		box-sizing: border-box;
		transition:
			background 180ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.pt-wagon.anchor {
		background: linear-gradient(180deg, #fff0c4, #ffd98a);
		box-shadow:
			inset 0 -0.24rem 0 rgba(160, 100, 40, 0.2),
			0 0.2rem 0 #b98548,
			0 0.36rem 0.55rem rgba(90, 55, 20, 0.2),
			0 0 0 0.2rem rgba(255, 214, 110, 0.38);
	}

	.pt-wagon.missing {
		border-style: dashed;
		border-color: #a06e3c;
		background: #fdf2df;
		box-shadow:
			inset 0 -0.2rem 0 rgba(160, 100, 40, 0.08),
			0 0.2rem 0 rgba(160, 110, 60, 0.5);
	}

	.pt-wagon[data-hot='true'] {
		border-color: #f5a623;
		background: #fff2cf;
		box-shadow:
			0 0 0 0.26rem rgba(245, 166, 35, 0.38),
			0 0 1rem rgba(255, 214, 110, 0.75),
			0 0.2rem 0 #d98b2b;
	}

	.pt-wagon.good {
		border-style: solid;
		border-color: #6fbf73;
		background: linear-gradient(180deg, #eefbe9, #cdeecb);
		box-shadow:
			inset 0 -0.24rem 0 rgba(60, 130, 65, 0.18),
			0 0 0 0.22rem rgba(111, 191, 115, 0.3),
			0 0.2rem 0 #4f9e55,
			0 0 0.9rem rgba(255, 214, 110, 0.5);
		animation: pt-wagon-pop 340ms ease;
	}

	@keyframes pt-wagon-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.12) rotate(-2deg);
		}
		100% {
			transform: scale(1);
		}
	}

	.pt-roof {
		position: absolute;
		left: 11%;
		right: 11%;
		top: -0.64rem;
		height: 0.62rem;
		border-radius: 999px 999px 0.2rem 0.2rem;
		background: #f58a6e;
		border: 2px solid rgba(110, 65, 35, 0.3);
		border-bottom: 0;
		box-sizing: border-box;
	}

	.pt-wagon[data-wagon='1'] .pt-roof,
	.pt-wagon.anchor .pt-roof {
		background: #ffd66e;
	}

	.pt-wagon[data-wagon='2'] .pt-roof {
		background: #7fb5e6;
	}

	.pt-wagon.missing .pt-roof {
		background: #d9c3a4;
	}

	.pt-wagon.good .pt-roof {
		background: #8fd392;
	}

	.pt-block-slot {
		display: grid;
		place-items: center;
		width: 3.05rem;
		height: 2.65rem;
		border-radius: 0.55rem;
		background: linear-gradient(180deg, #fffdf7, #fff4e0);
		border: 2px solid #d9b98a;
		color: #5a3a16;
		font-size: 1.78rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: inset 0 -0.14rem 0 rgba(160, 110, 50, 0.14);
		box-sizing: border-box;
	}

	.pt-wagon.anchor .pt-block-slot {
		background: linear-gradient(180deg, #fffdf4, #fff0c8);
		border-color: #d9a45a;
	}

	.pt-wagon.missing .pt-block-slot {
		background: transparent;
		border-style: dashed;
		border-color: #c9a06e;
		color: #b08a5a;
		box-shadow: none;
	}

	.pt-wagon[data-hot='true'] .pt-block-slot {
		border-color: #f5a623;
		color: #b06a12;
	}

	.pt-wagon.good .pt-block-slot {
		background: linear-gradient(180deg, #ffffff, #e6f7e2);
		border: 2px solid #6fbf73;
		color: #2d6b32;
		box-shadow: 0 0 0.55rem rgba(111, 191, 115, 0.45);
	}

	.pt-num {
		display: block;
		line-height: 1;
	}

	.pt-pennant {
		position: absolute;
		left: 50%;
		top: -1.88rem;
		transform: translateX(-50%);
		z-index: 3;
		display: grid;
		place-items: center;
		min-width: 1.6rem;
		height: 1.2rem;
		padding: 0 0.32rem;
		border-radius: 0.6rem 0.6rem 0.6rem 0.15rem;
		background: linear-gradient(180deg, #ffd66e, #f5a623);
		border: 2px solid #b98548;
		color: #5a3a16;
		font-size: 0.9rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.1rem 0 rgba(120, 75, 25, 0.3);
		box-sizing: border-box;
	}

	.pt-pennant[data-arrow='after'] {
		border-radius: 0.55rem 0.55rem 0.15rem 0.55rem;
	}

	.pt-wheels {
		position: absolute;
		left: 50%;
		bottom: -0.5rem;
		transform: translateX(-50%);
		display: flex;
		gap: 0.46rem;
		z-index: 1;
	}

	.pt-wheels i {
		display: block;
		width: 0.92rem;
		height: 0.92rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd66e 0 24%, #6b4a2a 30% 62%, #3f2a18 68% 100%);
		border: 2px solid #3f2a18;
		box-sizing: border-box;
	}

	.pt-train.chug .pt-wheels i {
		animation: pt-wheel 480ms ease-in-out;
	}

	@keyframes pt-wheel {
		0% {
			transform: rotate(0deg);
		}
		100% {
			transform: rotate(180deg);
		}
	}

	.pt-engine {
		position: relative;
		flex: none;
		width: 3.1rem;
		height: 3.85rem;
		margin-left: 0.1rem;
		z-index: 1;
	}

	.pt-engine-cab {
		position: absolute;
		left: 0;
		bottom: 0;
		width: 1.85rem;
		height: 2.5rem;
		border-radius: 0.65rem 0.65rem 0.4rem 0.4rem;
		background: linear-gradient(180deg, #f58a6e, #e4574f);
		border: 3px solid #b6423c;
		box-shadow: inset 0 -0.2rem 0 rgba(120, 30, 25, 0.2);
		box-sizing: border-box;
	}

	.pt-engine-cab::before {
		content: '';
		position: absolute;
		left: 0.26rem;
		top: 0.34rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 0.22rem;
		background: linear-gradient(180deg, #d8f0ff, #9bd3f5);
		border: 2px solid #ffffff;
		box-sizing: border-box;
	}

	.pt-engine-boiler {
		position: absolute;
		right: 0;
		bottom: 0.42rem;
		width: 1.65rem;
		height: 1.75rem;
		border-radius: 0.45rem 1.05rem 1.05rem 0.45rem;
		background: linear-gradient(180deg, #ffd66e, #f5a623);
		border: 3px solid #c58a3a;
		box-shadow: inset 0 -0.2rem 0 rgba(150, 90, 20, 0.22);
		box-sizing: border-box;
	}

	.pt-engine-funnel {
		position: absolute;
		right: 0.42rem;
		bottom: 2.05rem;
		width: 0.7rem;
		height: 0.85rem;
		border-radius: 0.18rem 0.18rem 0.1rem 0.1rem;
		background: #6b4a2a;
	}

	.pt-engine-funnel::before {
		content: '';
		position: absolute;
		left: -0.14rem;
		top: -0.16rem;
		width: 0.98rem;
		height: 0.3rem;
		border-radius: 999px;
		background: #4a3220;
	}

	.pt-engine > .pt-wheels {
		left: 52%;
		gap: 0.38rem;
	}

	.pt-puff {
		position: absolute;
		right: 0.42rem;
		bottom: 2.95rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.95);
		box-shadow: 0 0 0 2px rgba(200, 225, 240, 0.35);
		opacity: 0;
		pointer-events: none;
		z-index: 3;
	}

	.pt-train.chug .pt-puff {
		animation: pt-puff 760ms ease-out both;
		animation-delay: var(--pd, 0ms);
	}

	.pt-puff.p1 {
		--pd: 0ms;
	}

	.pt-puff.p2 {
		--pd: 130ms;
		right: 0.82rem;
	}

	.pt-puff.p3 {
		--pd: 260ms;
		right: 0.62rem;
	}

	@keyframes pt-puff {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.5);
		}
		25% {
			opacity: 0.95;
		}
		100% {
			opacity: 0;
			transform: translate(0.75rem, -1.7rem) scale(1.45);
		}
	}

	.pt-burst {
		left: 50%;
		top: 28%;
	}

	.pt-tiles-wrap {
		padding-top: 0.35rem;
	}

	.pt-tiles {
		gap: 0.62rem;
	}

	.pt-tile {
		width: 4.05rem;
		height: 3.85rem;
		border-radius: 0.75rem;
		border: 3px solid #9c6a36;
		background: linear-gradient(160deg, #ffe2b0, #f2bd78 55%, #dd9c52);
		color: #4a2c12;
		font-size: 1.85rem;
		box-shadow:
			0 0.24rem 0 #8a5a2b,
			0 0.38rem 0.55rem rgba(90, 55, 20, 0.22),
			inset 0 0.14rem 0 rgba(255, 250, 235, 0.55);
		cursor: grab;
		touch-action: manipulation;
		user-select: none;
	}

	.pt-tile.source,
	.pt-tile.source:disabled {
		opacity: 0.35;
		filter: grayscale(0.35);
		transform: scale(0.94);
		box-shadow: 0 0.1rem 0 #8a5a2b;
		cursor: grabbing;
	}

	.pt-ghost {
		position: fixed;
		z-index: 200;
		display: grid;
		place-items: center;
		width: 4.05rem;
		height: 3.85rem;
		border-radius: 0.75rem;
		border: 3px solid #9c6a36;
		background: linear-gradient(160deg, #ffe2b0, #f2bd78 55%, #dd9c52);
		color: #4a2c12;
		font-size: 1.85rem;
		font-weight: 900;
		line-height: 1;
		transform: translate(-50%, -58%) rotate(-7deg);
		pointer-events: none;
		box-sizing: border-box;
		box-shadow:
			0 0.5rem 0.9rem rgba(60, 35, 10, 0.35),
			inset 0 0.14rem 0 rgba(255, 250, 235, 0.55);
		transition:
			border-color 120ms ease,
			background 120ms ease,
			box-shadow 120ms ease;
	}

	.pt-ghost[data-hot='true'] {
		border-color: #f5a623;
		background: linear-gradient(160deg, #fff1c9, #ffe08f 55%, #ffd066);
		box-shadow:
			0 0 0 0.3rem rgba(245, 166, 35, 0.35),
			0 0 1.2rem rgba(255, 214, 110, 0.8),
			0 0.5rem 0.9rem rgba(60, 35, 10, 0.3);
	}

	.pt-ghost-num {
		display: block;
		line-height: 1;
	}

	/* ── Floating prototype switcher (dev only) ───────────────────────────── */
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

	/* ── Responsive ───────────────────────────────────────────────────────── */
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
		.cue-art {
			width: 2.6rem;
			height: 2.6rem;
		}

		/* A mobile */
		.cs-stage {
			--wagon-h: 4.2rem;
			min-height: 24.8rem;
			padding: 0.85rem 0.5rem 0.7rem;
		}
		.cs-sun {
			top: 0.7rem;
			right: 0.8rem;
			width: 2.25rem;
			height: 2.25rem;
		}
		.cs-cloud.c1 {
			left: 4.3rem;
			top: 0.95rem;
			width: 2rem;
			height: 0.9rem;
		}
		.cs-cloud.c2 {
			right: 4.7rem;
			top: 2.2rem;
			width: 1.5rem;
			height: 0.8rem;
		}
		.cs-hill.h1 {
			top: 4.4rem;
		}
		.cs-hill.h2 {
			top: 4.9rem;
		}
		.cs-windmill,
		.cs-farmhouse,
		.cs-signpost {
			display: none;
		}
		.cs-fence {
			top: 9.6rem;
			height: 1.05rem;
		}
		.cs-flower.f1 {
			left: 0.5rem;
			top: 12.1rem;
			transform: scale(0.8);
		}
		.cs-flower.f2 {
			right: 0.55rem;
			top: 12.5rem;
			transform: scale(0.72);
		}
		.cs-flower.f3 {
			display: none;
		}
		.cs-signal {
			top: 3.6rem;
			right: 0.65rem;
			transform: scale(0.82);
			transform-origin: top right;
		}
		.cs-platform {
			height: 5.55rem;
		}
		.cs-bunny {
			top: 0.5rem;
			left: 0.55rem;
			width: 2.8rem;
			height: 2.8rem;
		}
		.cs-decor-fruit.df1 {
			left: 0.3rem;
			bottom: 0.42rem;
			width: 1.45rem;
			height: 1.45rem;
		}
		.cs-decor-fruit.df2 {
			right: 0.3rem;
			bottom: 0.42rem;
			width: 1.3rem;
			height: 1.5rem;
		}
		.cs-ribbon-row {
			min-height: 1.85rem;
		}
		.cs-train-wrap {
			padding: 1.5rem 0 1.15rem;
		}
		.cs-train {
			gap: 0.2rem;
		}
		.cs-wagon-slot {
			max-width: 4.6rem;
		}
		.cs-wagon {
			border-width: 2.5px;
			border-radius: 0.7rem 0.7rem 0.45rem 0.45rem;
		}
		.cs-roof {
			top: -0.52rem;
			height: 0.52rem;
			border-width: 1.5px;
		}
		.cs-window {
			width: 2.5rem;
			height: 2.25rem;
			font-size: 1.45rem;
			border-radius: 0.55rem;
		}
		.cs-pennant {
			top: -1.66rem;
			min-width: 1.45rem;
			height: 1.08rem;
			padding: 0 0.24rem;
			font-size: 0.8rem;
			border-width: 1.5px;
		}
		.cs-wheels {
			gap: 0.36rem;
		}
		.cs-wheels i {
			width: 0.8rem;
			height: 0.8rem;
		}
		.cs-engine {
			width: 2.35rem;
			height: 3.25rem;
			margin-left: 0.02rem;
		}
		.cs-engine-cab {
			width: 1.45rem;
			height: 2.1rem;
			border-width: 2.5px;
		}
		.cs-engine-cab::before {
			left: 0.22rem;
			top: 0.3rem;
			width: 0.56rem;
			height: 0.56rem;
		}
		.cs-engine-boiler {
			width: 1.25rem;
			height: 1.45rem;
			border-width: 2.5px;
			bottom: 0.36rem;
		}
		.cs-engine-funnel {
			right: 0.32rem;
			bottom: 1.72rem;
			width: 0.55rem;
			height: 0.68rem;
		}
		.cs-engine-funnel::before {
			left: -0.13rem;
			top: -0.14rem;
			width: 0.8rem;
			height: 0.25rem;
		}
		.cs-engine > .cs-wheels {
			gap: 0.26rem;
		}
		.cs-puff {
			right: 0.3rem;
			bottom: 2.5rem;
			width: 0.6rem;
			height: 0.6rem;
		}
		.cs-puff.p2 {
			right: 0.62rem;
		}
		.cs-puff.p3 {
			right: 0.48rem;
		}
		.cs-tiles-wrap {
			padding-top: 0.2rem;
		}
		.cs-tiles {
			gap: 0.5rem;
		}
		.cs-tile {
			width: 3.6rem;
			height: 3.5rem;
			font-size: 1.65rem;
			border-width: 2.5px;
		}

		/* B mobile */
		.ne-stage {
			--wagon-h: 4.2rem;
			min-height: 24.8rem;
			padding: 0.85rem 0.5rem 0.7rem;
		}
		.ne-moon {
			top: 0.7rem;
			right: 0.85rem;
			width: 2.5rem;
			height: 2.5rem;
		}
		.ne-cloud.c1 {
			left: 4.2rem;
			top: 1rem;
			width: 2rem;
			height: 0.9rem;
		}
		.ne-cloud.c2 {
			right: 4.7rem;
			top: 2.2rem;
			width: 1.5rem;
			height: 0.8rem;
		}
		.ne-hill.h1 {
			top: 4.5rem;
		}
		.ne-hill.h2 {
			top: 5rem;
		}
		.ne-fence {
			top: 9.6rem;
			height: 1.05rem;
		}
		.ne-lantern {
			bottom: 0.3rem;
			left: 0.35rem;
			height: 7rem;
			transform: scale(0.82);
			transform-origin: bottom left;
		}
		.ne-lantern.l2 {
			left: auto;
			right: 0.35rem;
			transform-origin: bottom right;
		}
		.ne-firefly.f1 {
			left: 6%;
			top: 9.2rem;
			--ix: 5rem;
			--iy: 2rem;
		}
		.ne-firefly.f2 {
			right: 6%;
			top: 10rem;
			--ix: -5rem;
			--iy: 1.6rem;
		}
		.ne-firefly.f3 {
			left: 9%;
			top: 16.2rem;
			--ix: 3.4rem;
			--iy: -1.6rem;
		}
		.ne-firefly.f4 {
			right: 9%;
			top: 16.8rem;
			--ix: -3.4rem;
			--iy: -1.8rem;
		}
		.ne-platform {
			height: 5.55rem;
		}
		.ne-bunny {
			top: 0.5rem;
			left: 0.55rem;
			width: 2.8rem;
			height: 2.8rem;
		}
		.ne-nightcap {
			top: -0.42rem;
			left: 0.92rem;
			width: 1.62rem;
			height: 1.2rem;
		}
		.ne-ribbon-row {
			min-height: 1.85rem;
		}
		.ne-train-wrap {
			padding: 1.5rem 0 1.15rem;
		}
		.ne-train {
			gap: 0.2rem;
		}
		.ne-wagon-slot {
			max-width: 4.6rem;
		}
		.ne-wagon {
			border-width: 2.5px;
			border-radius: 0.7rem 0.7rem 0.45rem 0.45rem;
		}
		.ne-roof {
			top: -0.52rem;
			height: 0.53rem;
			border-width: 1.5px;
		}
		.ne-window {
			width: 2.5rem;
			height: 2.25rem;
			font-size: 1.45rem;
			border-radius: 0.55rem;
		}
		.ne-pennant {
			top: -1.66rem;
			min-width: 1.45rem;
			height: 1.08rem;
			padding: 0 0.24rem;
			font-size: 0.8rem;
			border-width: 1.5px;
		}
		.ne-wheels {
			gap: 0.36rem;
		}
		.ne-wheels i {
			width: 0.8rem;
			height: 0.8rem;
		}
		.ne-engine {
			width: 2.35rem;
			height: 3.25rem;
			margin-left: 0.02rem;
		}
		.ne-beam {
			right: -1.7rem;
			bottom: 0.86rem;
			width: 2rem;
			height: 1.15rem;
		}
		.ne-lamp {
			right: -0.1rem;
			bottom: 1.2rem;
			width: 0.62rem;
			height: 0.62rem;
		}
		.ne-engine-cab {
			width: 1.45rem;
			height: 2.1rem;
			border-width: 2.5px;
		}
		.ne-engine-cab::before {
			left: 0.22rem;
			top: 0.3rem;
			width: 0.56rem;
			height: 0.56rem;
		}
		.ne-engine-boiler {
			width: 1.25rem;
			height: 1.45rem;
			border-width: 2.5px;
			bottom: 0.36rem;
		}
		.ne-engine-funnel {
			right: 0.32rem;
			bottom: 1.72rem;
			width: 0.55rem;
			height: 0.68rem;
		}
		.ne-engine-funnel::before {
			left: -0.13rem;
			top: -0.14rem;
			width: 0.8rem;
			height: 0.25rem;
		}
		.ne-engine > .ne-wheels {
			gap: 0.26rem;
		}
		.ne-puff {
			right: 0.3rem;
			bottom: 2.5rem;
			width: 0.6rem;
			height: 0.6rem;
		}
		.ne-puff.p2 {
			right: 0.62rem;
		}
		.ne-puff.p3 {
			right: 0.48rem;
		}
		.ne-tiles-wrap {
			padding-top: 0.2rem;
		}
		.ne-tiles {
			gap: 0.5rem;
		}
		.ne-tile {
			width: 3.6rem;
			height: 3.5rem;
			font-size: 1.65rem;
			border-width: 2.5px;
		}

		/* C mobile */
		.pt-stage {
			--wagon-h: 4.1rem;
			min-height: 27.4rem;
			padding: 0.85rem 0.5rem 0.7rem;
		}
		.pt-bunting {
			top: 0.55rem;
			width: 6.6rem;
			height: 1.15rem;
		}
		.pt-bunting i {
			width: 0.66rem;
			height: 0.86rem;
		}
		.pt-window {
			top: 0.7rem;
			right: 0.7rem;
			width: 3.8rem;
			height: 3.4rem;
			border-width: 0.26rem;
		}
		.pt-sill {
			top: 3.94rem;
			right: 0.42rem;
			width: 4.36rem;
			height: 0.32rem;
		}
		.pt-shelf {
			top: 2rem;
			left: 0.7rem;
			transform: scale(0.86);
			transform-origin: top left;
		}
		.pt-chest {
			display: none;
		}
		.pt-rug {
			bottom: 0.4rem;
			width: 98%;
			height: 11.8rem;
		}
		.pt-rug::before {
			inset: 0.95rem 1.5rem 1.25rem;
			border-width: 2.5px;
		}
		.pt-bunny {
			top: 11.5rem;
			left: 0.75rem;
			width: 2.8rem;
			height: 2.8rem;
		}
		.pt-bow {
			top: 0;
			left: 1.66rem;
			width: 1.1rem;
			height: 0.72rem;
		}
		.pt-decor-fruit.df1 {
			left: 0.3rem;
			bottom: 0.42rem;
			width: 1.4rem;
			height: 1.4rem;
		}
		.pt-decor-fruit.df2 {
			right: 0.3rem;
			bottom: 0.42rem;
			width: 1.4rem;
			height: 1.4rem;
		}
		.pt-ribbon-row {
			min-height: 1.85rem;
		}
		.pt-train-wrap {
			padding: 1.6rem 0 1.3rem;
		}
		.pt-train {
			gap: 0.2rem;
		}
		.pt-wagon-slot {
			max-width: 4.6rem;
		}
		.pt-wagon {
			border-width: 2.5px;
			border-radius: 0.7rem 0.7rem 0.45rem 0.45rem;
		}
		.pt-roof {
			top: -0.52rem;
			height: 0.52rem;
			border-width: 1.5px;
		}
		.pt-block-slot {
			width: 2.5rem;
			height: 2.25rem;
			font-size: 1.45rem;
			border-radius: 0.48rem;
		}
		.pt-pennant {
			top: -1.66rem;
			min-width: 1.45rem;
			height: 1.08rem;
			padding: 0 0.24rem;
			font-size: 0.8rem;
			border-width: 1.5px;
		}
		.pt-wheels {
			gap: 0.36rem;
		}
		.pt-wheels i {
			width: 0.8rem;
			height: 0.8rem;
		}
		.pt-engine {
			width: 2.35rem;
			height: 3.25rem;
			margin-left: 0.02rem;
		}
		.pt-engine-cab {
			width: 1.45rem;
			height: 2.1rem;
			border-width: 2.5px;
		}
		.pt-engine-cab::before {
			left: 0.22rem;
			top: 0.3rem;
			width: 0.56rem;
			height: 0.56rem;
		}
		.pt-engine-boiler {
			width: 1.25rem;
			height: 1.45rem;
			border-width: 2.5px;
			bottom: 0.36rem;
		}
		.pt-engine-funnel {
			right: 0.32rem;
			bottom: 1.72rem;
			width: 0.55rem;
			height: 0.68rem;
		}
		.pt-engine-funnel::before {
			left: -0.13rem;
			top: -0.14rem;
			width: 0.8rem;
			height: 0.25rem;
		}
		.pt-engine > .pt-wheels {
			gap: 0.26rem;
		}
		.pt-puff {
			right: 0.3rem;
			bottom: 2.5rem;
			width: 0.6rem;
			height: 0.6rem;
		}
		.pt-puff.p2 {
			right: 0.62rem;
		}
		.pt-puff.p3 {
			right: 0.48rem;
		}
		.pt-tiles-wrap {
			padding-top: 0.25rem;
		}
		.pt-tiles {
			gap: 0.5rem;
		}
		.pt-tile {
			width: 3.6rem;
			height: 3.5rem;
			font-size: 1.65rem;
			border-width: 2.5px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after,
		.proto-switcher *,
		.proto-switcher *::before,
		.proto-switcher *::after,
		.pt-ghost,
		.pt-ghost *,
		.cs-bunny :global(svg),
		.ne-bunny :global(svg),
		.pt-bunny :global(svg),
		.cue-art :global(svg),
		.nba-win-cue :global(svg),
		.cs-decor-fruit :global(svg),
		.ne-star,
		.pt-decor-fruit :global(svg) {
			animation: none !important;
			transition: none !important;
		}
		.nba-burst {
			display: none !important;
		}
	}
</style>
