<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Map places redesign, round 2 (town map iterations).
	 *
	 * Round 1 picked A Town map pins (folded paper town map, place photo cards
	 * pinned on a dashed map panel, tap the named place). Round 2 keeps that
	 * mechanic and prototypes three interaction + sticker/UI iterations over the
	 * same four demo boards mirroring the level ladder (levels 1, 4, 7 and 10),
	 * derived from the real rules (PLACE_LEVELS + seeded pickRounds +
	 * PLACE_ROUNDS) and validated in map-places-prototype.ts:
	 *   A Sunlit atlas desk     (tm-) — tap a photo card, or drag the brass push-pin onto it.
	 *   B Moonlit lantern map   (ln-) — tap a lantern card, or pull its brass clip up.
	 *   C Storybook pop-up map  (pb-) — tap a photo card, or drag it onto the "Pin it here" ring.
	 * Reuses only shared PlaceArt, BunnyFace (face.happy), Confetti, FruitArt
	 * (apple + watermelon on the win card) and LumiSun. No new art keys or
	 * messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		CLIP_LIFT_PX,
		DEMO_BOARDS,
		DEMO_PLACES,
		DRAG_START_PX,
		NIGHT_STARS,
		PROTOTYPE_ITERATIONS,
		PROTOTYPE_KEYS,
		STRING_LIGHTS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		boardLabel,
		isPrototypeKey,
		iterationConfig,
		type PlaceDemoBoard,
		type PrototypeDragKind,
		type PrototypeIteration,
		type PrototypeIterationKey
	} from '#lib/map-places-prototype.js';
	import { PLACE_ROUNDS, type PlaceId } from '#lib/map-places.js';
	import { playSfx } from '#lib/sound.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import LumiSun from '#lib/components/LumiSun.svelte';
	import PlaceArt from '#lib/components/PlaceArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const CARDINALS = ['N', 'E', 'S', 'W'] as const;
	const TRAY_FRUITS = ['apple', 'watermelon'] as const;

	interface DragState {
		kind: PrototypeDragKind;
		value: PlaceId | null;
		startX: number;
		startY: number;
		x: number;
		y: number;
		moved: boolean;
		over: PlaceId | null;
	}

	function readVariant(): PrototypeIterationKey | null {
		try {
			const fromPage = page.url.searchParams.get('variant');
			if (isPrototypeKey(fromPage)) return fromPage;
		} catch {
			/* page.url unavailable while prerendering */
		}
		try {
			if (typeof window !== 'undefined') {
				const fromWindow = new URLSearchParams(window.location.search).get('variant');
				if (isPrototypeKey(fromWindow)) return fromWindow;
			}
		} catch {
			/* window.location unavailable */
		}
		return null;
	}

	// ── Variant selection (?variant=A|B|C, wrapped in try/catch for prerender) ─
	let iteration = $state<PrototypeIterationKey>(readVariant() ?? 'A');
	const active = $derived(iterationConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/map-places', { locale }));

	// ── Shared round state (all three iterations play the same four boards) ──
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<PlaceId | null>(null);
	let wrongValue = $state<PlaceId | null>(null);
	let misses = $state(0);
	let drag = $state<DragState | null>(null);
	let suppressClickUntil = 0;
	let ready = $state(false);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.map_prompt({ place: labelFor(current.answer) }));
	const hintText = $derived(m.map_hint());
	const helperText = $derived(
		correct ? active.helperGood : wrongActive ? active.helperWrong : active.helperIdle
	);
	const activeLift = $derived(
		drag?.kind === 'clip' ? Math.max(0, Math.round(drag.startY - drag.y)) : 0
	);
	const slotHot = $derived(drag?.kind === 'card' && drag.over !== null && drag.over === drag.value);

	function labelFor(place: PlaceId): string {
		if (place === 'home') return m.map_home();
		if (place === 'school') return m.map_school();
		if (place === 'park') return m.map_park();
		if (place === 'store') return m.map_store();
		if (place === 'library') return m.map_library();
		return m.map_beach();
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

	function start(): void {
		clearTimers();
		board = 0;
		pips = Array.from({ length: TOTAL_HONEY_PIPS }, () => false);
		done = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		misses = 0;
		drag = null;
		suppressClickUntil = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(place: PlaceId): void {
		if (!alive || done || feedback !== null) return;
		drag = null;
		if (place === current.answer) {
			picked = place;
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongValue = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			picked = place;
			wrongValue = place;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongValue = null;
			});
		}
	}

	// ── Pointer gestures: A drag pin → card · B pull clip up · C drag card → ring ─
	function startGesture(event: PointerEvent, kind: PrototypeDragKind, value: PlaceId | null): void {
		if (!alive || done || feedback !== null || event.button !== 0) return;
		if (kind === 'pin') event.preventDefault();
		suppressClickUntil = 0;
		drag = {
			kind,
			value,
			startX: event.clientX,
			startY: event.clientY,
			x: event.clientX,
			y: event.clientY,
			moved: false,
			over: null
		};
	}

	function pinSource(node: HTMLElement) {
		const down = (event: PointerEvent) => startGesture(event, 'pin', null);
		node.addEventListener('pointerdown', down);
		return { destroy: () => node.removeEventListener('pointerdown', down) };
	}

	function onWindowPointerMove(event: PointerEvent): void {
		if (!drag) return;
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		if (drag.kind === 'clip') {
			const moved = drag.moved || Math.abs(dx) > DRAG_START_PX || Math.abs(dy) > DRAG_START_PX;
			const lift = Math.max(0, drag.startY - event.clientY);
			const value = drag.value;
			drag = {
				...drag,
				x: event.clientX,
				y: event.clientY,
				moved,
				over: value && moved && lift >= CLIP_LIFT_PX ? value : null
			};
			return;
		}
		const moved = drag.moved || Math.hypot(dx, dy) >= DRAG_START_PX;
		if (!moved) {
			drag = { ...drag, x: event.clientX, y: event.clientY };
			return;
		}
		const hit =
			typeof document !== 'undefined'
				? document.elementFromPoint(event.clientX, event.clientY)
				: null;
		let over: PlaceId | null = null;
		if (drag.kind === 'pin') {
			const place = hit?.closest('[data-drop="place"]')?.getAttribute('data-option') ?? null;
			over = place && current.options.includes(place as PlaceId) ? (place as PlaceId) : null;
		} else {
			over = hit?.closest('[data-drop="slot"]') ? drag.value : null;
		}
		drag = { ...drag, x: event.clientX, y: event.clientY, moved: true, over };
	}

	function endDrag(cancelled: boolean): void {
		if (!drag) return;
		const finished = drag;
		drag = null;
		if (finished.kind === 'pin') {
			if (finished.moved) suppressClickUntil = performance.now() + 350;
			if (!cancelled && finished.moved && finished.over) answer(finished.over);
			return;
		}
		if (cancelled) {
			if (finished.moved) suppressClickUntil = performance.now() + 350;
			return;
		}
		if (!finished.moved) return;
		suppressClickUntil = performance.now() + 350;
		if (finished.over && finished.value) answer(finished.value);
	}

	function onWindowPointerUp(): void {
		endDrag(false);
	}

	function onWindowPointerCancel(): void {
		endDrag(true);
	}

	function tapOption(option: PlaceId): void {
		if (typeof performance !== 'undefined' && performance.now() < suppressClickUntil) return;
		answer(option);
	}

	// ── Switcher + keyboard ────────────────────────────────────────────────
	function goVariant(key: PrototypeIterationKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			/* history unavailable (prerender / sandbox) */
		}
	}

	function cycleVariant(delta: number): void {
		const index = PROTOTYPE_KEYS.indexOf(iteration);
		const next = PROTOTYPE_KEYS[(index + delta + PROTOTYPE_KEYS.length) % PROTOTYPE_KEYS.length];
		goVariant(next);
	}

	function onSwitcherKey(event: KeyboardEvent): void {
		if (event.key === 'Escape' && drag) {
			drag = null;
			suppressClickUntil = performance.now() + 350;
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
			cycleVariant(-1);
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			cycleVariant(1);
		}
	}

	onMount(() => {
		ready = true;
		const fromUrl = readVariant();
		if (fromUrl && fromUrl !== iteration) {
			iteration = fromUrl;
			start();
		}
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: PlaceDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.options.length} options / answer ${b.answer} in [${b.options.join(', ')}]`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done
			? '—'
			: `${labelFor(current.answer)} · ${current.options.length} options · L${current.level}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked
				? `Picked ${labelFor(picked)} ✓`
				: wrongActive && picked
					? `Picked ${labelFor(picked)} · not ${labelFor(current.answer)}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="mp-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="mp-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet compassRose(extra: string)}
	<span class="mp-compass {extra}" aria-hidden="true">
		<svg viewBox="0 0 64 64">
			<circle cx="32" cy="32" r="28" class="mp-compass-face" />
			<circle cx="32" cy="32" r="22" class="mp-compass-ring" />
			<polygon points="32,7 36.5,27.5 32,32" class="mp-compass-n" />
			<polygon points="32,57 36.5,36.5 32,32" class="mp-compass-s" />
			<polygon points="57,32 36.5,27.5 32,32" class="mp-compass-e" />
			<polygon points="7,32 27.5,36.5 32,32" class="mp-compass-w" />
			<circle cx="32" cy="32" r="3.6" class="mp-compass-hub" />
		</svg>
		{#each CARDINALS as cardinal (cardinal)}
			<b class="mp-cardinal mp-cardinal-{cardinal}">{cardinal}</b>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeIteration)}
	<div
		class="proto-done mp-done mp-done-{cfg.key}"
		data-mechanic={cfg.key}
		data-done-title={cfg.doneTitle}
	>
		<Confetti />
		<LumiSun size="2.2rem" class="mp-done-sun" />
		<div class="mp-win-art" aria-hidden="true">
			<span class="mp-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="mp-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p>{m.cheer()}</p>
		<p class="mp-done-vibe">{cfg.doneTitle} {cfg.doneSubtitle}</p>
		<div class="mp-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn mp-again" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Map places redesign round 2 (town map iterations)</title>
</svelte:head>

<div class="mp-page">
	<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

	<div class="proto-shell" data-ready={ready ? 'true' : 'false'}>
		<section class="proto-banner">
			<div class="proto-banner-top">
				<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
				<span class="proto-pick">
					<LumiSun size="1.35rem" />
					Round 1 pick: <strong>A Town map pins</strong>
				</span>
			</div>
			<h1>Map places — town map iterations</h1>
			<p class="proto-intro">
				Round 1 picked <strong>A Town map pins</strong> — a folded paper town map with a river,
				winding roads, park patches, trees, a compass rose and the shared Bunny as map guide, with
				place photo cards pinned on a dashed map panel; tap the named place. Round 2 iterates three
				interaction + sticker/UI takes on that same town map: a <strong>sunlit atlas desk</strong>
				(drag the brass push-pin onto a card, or tap), a <strong>moonlit lantern map</strong> (pull
				a card’s brass clip up, or tap) and a <strong>storybook pop-up map</strong> (drag a card
				onto the “Pin it here” ring, or tap). All three share the same four validated demo boards
				mirroring levels 1, 4, 7 and 10, derived from <code>PLACE_LEVELS</code> + seeded
				<code>pickRounds</code> + <code>PLACE_ROUNDS</code> ({PLACE_ROUNDS}). Player copy uses the
				existing localized keys: prompt <code>map_prompt</code>
				<strong class="proto-prompt">“{promptText}”</strong>, hint <code>map_hint</code>
				<strong class="proto-hint">“{hintText}”</strong> and place words
				<code>map_home</code>/<code>map_school</code>/<code>map_park</code>/<code>map_store</code>
				/ <code>map_library</code>/<code>map_beach</code> (“{labelFor('home')}”, “{labelFor(
					'school'
				)}”, “{labelFor('park')}”, “{labelFor('store')}”, “{labelFor('library')}”, “{labelFor(
					'beach'
				)}”). Shared art only — no new art keys or messages.
			</p>
			<div class="proto-facts">
				<span class="proto-fact"><b>Goal</b> {m.map_desc()}</span>
				<span class="proto-fact"><b>Boards</b> 4 · levels 1 / 4 / 7 / 10</span>
				<span class="proto-fact"><b>Right</b> 1040 ms hold · 140 ms pip</span>
				<span class="proto-fact"><b>Wrong</b> 900 ms lock</span>
				{#each DEMO_BOARDS as b (b.id)}
					<span class="proto-fact">{boardSummary(b)}</span>
				{/each}
			</div>
		</section>

		<div class="proto-tabs" role="tablist" aria-label="Map places town map iterations">
			{#each PROTOTYPE_ITERATIONS as item (item.key)}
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
				{#if !done}
					<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
					<h2 class="proto-title">{m.map_name()}</h2>
					<p class="proto-sub">{active.subtitle}</p>
					<div class="mp-ask">
						<div class="mp-pips" aria-hidden="true">
							{#each pips as on, index (index)}
								<span class="mp-pip" class:full={on} data-pip={index}></span>
							{/each}
						</div>
						<div class="mp-ask-copy">
							<p class="mp-prompt">{promptText}</p>
							<p class="mp-hint">{hintText}</p>
						</div>
					</div>
					<p class="mp-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
				{/if}

				{#if iteration === 'A'}
					<!-- ── A — Sunlit atlas desk (drag brass pin → card, or tap) ────── -->
					<div
						class="mp-stage tm-stage"
						data-variant="A"
						data-mechanic="A"
						data-phase={done ? 'done' : 'answer'}
						data-board={board + 1}
						data-level={current.level}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-picked={done ? '' : (picked ?? '')}
						data-feedback={done ? '' : (feedback ?? '')}
						data-drag-kind={drag?.kind ?? ''}
						data-dragging={drag?.kind === 'pin' ? 'true' : 'false'}
						data-drag-moved={drag?.moved ? 'true' : 'false'}
						data-drag-over={drag?.kind === 'pin' ? (drag.over ?? '') : ''}
					>
						{#if done}
							{@render donePanel(active)}
						{:else}
							<div class="tm-scene" aria-hidden="true">
								<span class="tm-grain"></span>
								<span class="tm-sunbeam tm-sunbeam-1"></span>
								<span class="tm-sunbeam tm-sunbeam-2"></span>
								<LumiSun size="2.1rem" class="tm-sun" />
							</div>
							<p class="mp-howto tm-howto">{active.howTo}</p>
							<div class="tm-map" data-scene="atlas">
								<svg
									class="tm-map-art"
									viewBox="0 0 640 300"
									preserveAspectRatio="xMidYMid slice"
									aria-hidden="true"
								>
									<defs>
										<linearGradient id="tm-paper-g" x1="0" y1="0" x2="1" y2="1">
											<stop offset="0" stop-color="#fcf4e0" />
											<stop offset="0.55" stop-color="#f5e7c8" />
											<stop offset="1" stop-color="#eedcb6" />
										</linearGradient>
										<linearGradient id="tm-river-g" x1="0" y1="0" x2="1" y2="0">
											<stop offset="0" stop-color="#93cfe6" />
											<stop offset="0.5" stop-color="#6cb6da" />
											<stop offset="1" stop-color="#93cfe6" />
										</linearGradient>
										<radialGradient id="tm-park-g" cx="0.4" cy="0.35" r="0.8">
											<stop offset="0" stop-color="#c8e8aa" />
											<stop offset="0.65" stop-color="#a6d68c" />
											<stop offset="1" stop-color="#8cc576" />
										</radialGradient>
										<pattern id="tm-grid-p" width="24" height="24" patternUnits="userSpaceOnUse">
											<path
												d="M24 0H0V24"
												fill="none"
												stroke="#d9c59e"
												stroke-width="0.7"
												opacity="0.6"
											/>
										</pattern>
										<pattern id="tm-field-p" width="12" height="8" patternUnits="userSpaceOnUse">
											<path d="M0 4H12" stroke="#d8c48f" stroke-width="1.6" opacity="0.55" />
										</pattern>
									</defs>
									<rect width="640" height="300" fill="url(#tm-paper-g)" />
									<rect width="640" height="300" fill="url(#tm-grid-p)" />
									<path
										d="M0 216 C52 198 112 200 152 222 L172 300 L0 300 Z"
										fill="#efe2b8"
										opacity="0.9"
									/>
									<path
										d="M0 216 C52 198 112 200 152 222 L172 300 L0 300 Z"
										fill="url(#tm-field-p)"
									/>
									<path
										d="M488 214 C542 198 596 208 640 196 L640 300 L468 300 Z"
										fill="#efe2b8"
										opacity="0.85"
									/>
									<path
										d="M488 214 C542 198 596 208 640 196 L640 300 L468 300 Z"
										fill="url(#tm-field-p)"
									/>
									<path
										d="M28 58 C88 34 138 42 188 28"
										fill="none"
										stroke="#dcc8a0"
										stroke-width="1.4"
										stroke-linecap="round"
									/>
									<path
										d="M52 300 C72 252 128 236 196 226"
										fill="none"
										stroke="#dcc8a0"
										stroke-width="1.4"
										stroke-linecap="round"
									/>
									<path
										d="M566 300 C578 262 606 244 640 238"
										fill="none"
										stroke="#dcc8a0"
										stroke-width="1.4"
										stroke-linecap="round"
									/>
									<path
										class="tm-park"
										d="M398 44 C440 16 520 26 566 52 C606 76 606 128 560 146 C512 164 438 158 410 128 C388 104 380 62 398 44 Z"
										fill="url(#tm-park-g)"
										stroke="#7db468"
										stroke-width="2.4"
									/>
									<path
										d="M424 62 C454 46 500 52 534 68"
										fill="none"
										stroke="#eaf6da"
										stroke-width="1.6"
										stroke-linecap="round"
										opacity="0.7"
									/>
									<circle cx="470" cy="76" r="4.5" fill="#6fbf73" />
									<circle cx="512" cy="66" r="4" fill="#7cc980" />
									<circle cx="548" cy="100" r="4.5" fill="#6fbf73" />
									<circle cx="432" cy="84" r="3.6" fill="#7cc980" />
									<g transform="translate(446 124)">
										<g class="tm-tree tm-tree-1 tm-svg-sway">
											<rect x="-2.6" y="-4" width="5.2" height="16" rx="2.4" fill="#9a6a44" />
											<circle
												cx="0"
												cy="-11"
												r="13"
												fill="#6fbf73"
												stroke="#4f9a58"
												stroke-width="1.5"
											/>
											<circle cx="-8" cy="-5" r="8" fill="#86cf88" />
											<circle cx="8" cy="-6" r="8" fill="#86cf88" />
										</g>
									</g>
									<g transform="translate(492 104)">
										<g class="tm-tree tm-tree-2 tm-svg-sway">
											<rect x="-2.2" y="-4" width="4.4" height="14" rx="2" fill="#9a6a44" />
											<circle
												cx="0"
												cy="-10"
												r="11"
												fill="#78c67c"
												stroke="#4f9a58"
												stroke-width="1.4"
											/>
											<circle cx="-7" cy="-4" r="6.5" fill="#8ed690" />
											<circle cx="7" cy="-5" r="6.5" fill="#8ed690" />
										</g>
									</g>
									<g transform="translate(536 128)">
										<g class="tm-tree tm-tree-3 tm-svg-sway">
											<rect x="-2.2" y="-4" width="4.4" height="14" rx="2" fill="#9a6a44" />
											<circle
												cx="0"
												cy="-10"
												r="11"
												fill="#6fbf73"
												stroke="#4f9a58"
												stroke-width="1.4"
											/>
											<circle cx="-7" cy="-4" r="6.5" fill="#86cf88" />
											<circle cx="7" cy="-5" r="6.5" fill="#86cf88" />
										</g>
									</g>
									<g transform="translate(566 78)">
										<g class="tm-tree tm-tree-4 tm-svg-sway">
											<rect x="-2" y="-4" width="4" height="12" rx="2" fill="#9a6a44" />
											<circle
												cx="0"
												cy="-9"
												r="9.5"
												fill="#7cc980"
												stroke="#4f9a58"
												stroke-width="1.3"
											/>
										</g>
									</g>
									<path
										class="tm-river"
										d="M-20 92 C70 62 128 138 212 150 C300 162 336 72 420 86 C498 100 540 178 660 196"
										fill="none"
										stroke="#5d9fc2"
										stroke-width="34"
										stroke-linecap="round"
										opacity="0.28"
									/>
									<path
										d="M-20 92 C70 62 128 138 212 150 C300 162 336 72 420 86 C498 100 540 178 660 196"
										fill="none"
										stroke="url(#tm-river-g)"
										stroke-width="26"
										stroke-linecap="round"
									/>
									<path
										class="tm-river-shimmer"
										d="M-20 92 C70 62 128 138 212 150 C300 162 336 72 420 86 C498 100 540 178 660 196"
										fill="none"
										stroke="#eef9fd"
										stroke-width="2.4"
										stroke-linecap="round"
										stroke-dasharray="14 18"
									/>
									<path
										d="M296 108 q8 -6 16 0 M320 96 q8 -6 16 0"
										fill="none"
										stroke="#dff3fa"
										stroke-width="2"
										stroke-linecap="round"
										opacity="0.8"
									/>
									<g class="tm-bridge" transform="rotate(-7 203 148)">
										<rect
											x="186"
											y="122"
											width="34"
											height="52"
											rx="4"
											fill="#fff6e2"
											stroke="#b98a56"
											stroke-width="2.4"
										/>
										<path
											d="M190 130 L216 126 M188 142 L214 138 M186 154 L212 150 M184 166 L210 162"
											stroke="#d3b184"
											stroke-width="2"
											stroke-linecap="round"
										/>
									</g>
									<g class="tm-roads">
										<path
											class="tm-road tm-road-1"
											d="M14 306 C88 240 150 230 236 208 C338 184 420 204 512 174 C574 154 602 124 652 114"
											fill="none"
											stroke="#c09460"
											stroke-width="18"
											stroke-linecap="round"
										/>
										<path
											d="M14 306 C88 240 150 230 236 208 C338 184 420 204 512 174 C574 154 602 124 652 114"
											fill="none"
											stroke="#fff6e2"
											stroke-width="13.5"
											stroke-linecap="round"
										/>
										<path
											class="tm-road-dash"
											d="M14 306 C88 240 150 230 236 208 C338 184 420 204 512 174 C574 154 602 124 652 114"
											fill="none"
											stroke="#d3a874"
											stroke-width="1.9"
											stroke-dasharray="8 9"
											stroke-linecap="round"
										/>
										<path
											class="tm-road tm-road-2"
											d="M300 -6 C296 50 250 76 258 122 C266 164 318 190 294 232 C278 260 252 282 240 310"
											fill="none"
											stroke="#c09460"
											stroke-width="15"
											stroke-linecap="round"
										/>
										<path
											d="M300 -6 C296 50 250 76 258 122 C266 164 318 190 294 232 C278 260 252 282 240 310"
											fill="none"
											stroke="#fff6e2"
											stroke-width="11"
											stroke-linecap="round"
										/>
										<path
											d="M300 -6 C296 50 250 76 258 122 C266 164 318 190 294 232 C278 260 252 282 240 310"
											fill="none"
											stroke="#d3a874"
											stroke-width="1.7"
											stroke-dasharray="7 8"
											stroke-linecap="round"
										/>
									</g>
									<g class="tm-house" transform="translate(84 286)">
										<rect
											x="-9"
											y="-4"
											width="18"
											height="13"
											rx="2"
											fill="#fff3dd"
											stroke="#c99a5e"
											stroke-width="1.4"
										/>
										<path
											d="M-11 -4 L0 -14 L11 -4 Z"
											fill="#e4846a"
											stroke="#c96a52"
											stroke-width="1.2"
											stroke-linejoin="round"
										/>
										<rect x="-3" y="0" width="6" height="6" fill="#8fcbe4" />
									</g>
									<g class="tm-house" transform="translate(152 238)">
										<rect
											x="-8"
											y="-4"
											width="16"
											height="12"
											rx="2"
											fill="#fff3dd"
											stroke="#c99a5e"
											stroke-width="1.3"
										/>
										<path
											d="M-10 -4 L0 -13 L10 -4 Z"
											fill="#7fb6e0"
											stroke="#5a92bd"
											stroke-width="1.2"
											stroke-linejoin="round"
										/>
										<rect x="-2.6" y="0" width="5.2" height="5.4" fill="#f5c84c" />
									</g>
									<g class="tm-house" transform="translate(330 204)">
										<rect
											x="-9"
											y="-4"
											width="18"
											height="13"
											rx="2"
											fill="#fff3dd"
											stroke="#c99a5e"
											stroke-width="1.4"
										/>
										<path
											d="M-11 -4 L0 -14 L11 -4 Z"
											fill="#e8b45c"
											stroke="#c8943c"
											stroke-width="1.2"
											stroke-linejoin="round"
										/>
										<rect x="-3" y="0" width="6" height="6" fill="#8fcbe4" />
									</g>
									<g class="tm-house" transform="translate(406 212)">
										<rect
											x="-8"
											y="-4"
											width="16"
											height="12"
											rx="2"
											fill="#fff3dd"
											stroke="#c99a5e"
											stroke-width="1.3"
										/>
										<path
											d="M-10 -4 L0 -13 L10 -4 Z"
											fill="#9a8ad8"
											stroke="#7767b8"
											stroke-width="1.2"
											stroke-linejoin="round"
										/>
										<rect x="-2.6" y="0" width="5.2" height="5.4" fill="#f5c84c" />
									</g>
									<g class="tm-house" transform="translate(502 180)">
										<rect
											x="-8"
											y="-4"
											width="16"
											height="12"
											rx="2"
											fill="#fff3dd"
											stroke="#c99a5e"
											stroke-width="1.3"
										/>
										<path
											d="M-10 -4 L0 -13 L10 -4 Z"
											fill="#7cc08a"
											stroke="#5a9a68"
											stroke-width="1.2"
											stroke-linejoin="round"
										/>
										<rect x="-2.6" y="0" width="5.2" height="5.4" fill="#8fcbe4" />
									</g>
									<g class="tm-house" transform="translate(568 152)">
										<rect
											x="-8"
											y="-4"
											width="16"
											height="12"
											rx="2"
											fill="#fff3dd"
											stroke="#c99a5e"
											stroke-width="1.3"
										/>
										<path
											d="M-10 -4 L0 -13 L10 -4 Z"
											fill="#e4846a"
											stroke="#c96a52"
											stroke-width="1.2"
											stroke-linejoin="round"
										/>
										<rect x="-2.6" y="0" width="5.2" height="5.4" fill="#f5c84c" />
									</g>
									<path
										class="tm-trail"
										d="M60 264 C110 212 160 196 230 176 C290 158 330 148 372 132"
										fill="none"
										stroke="#e4574f"
										stroke-width="2.6"
										stroke-linecap="round"
										stroke-dasharray="1 9"
									/>
									<circle
										cx="60"
										cy="264"
										r="5.5"
										fill="#e4574f"
										stroke="#fff6e2"
										stroke-width="2"
									/>
									<path
										d="M366 126 l12 12 M378 126 l-12 12"
										stroke="#e4574f"
										stroke-width="3.4"
										stroke-linecap="round"
									/>
									<text x="84" y="80" class="tm-map-label">RIVER</text>
									<text x="452" y="84" class="tm-map-label">PARK</text>
									<text x="352" y="242" class="tm-map-label">MAIN ST</text>
									<text x="36" y="292" class="tm-map-label tm-map-label-sm">OLD TOWN</text>
								</svg>
								<span class="tm-fold tm-fold-v1"></span>
								<span class="tm-fold tm-fold-v2"></span>
								<span class="tm-fold tm-fold-v3"></span>
								<span class="tm-fold tm-fold-h"></span>
								<span class="tm-cloud-shadow"></span>
								{@render compassRose('tm-compass')}
								<div class="tm-bunny mp-bunny" class:hop={correct} aria-hidden="true">
									<span class="tm-hat"></span>
									<span class="tm-scarf"></span>
									<BunnyFace emotion="happy" i={board} />
								</div>
							</div>
							<div class="tm-panel" data-panel="pins">
								<span class="tm-pin-tray" class:in-use={drag?.kind === 'pin' && drag.moved}>
									<span class="tm-pin" use:pinSource data-drag-source="pin" aria-hidden="true">
										<i class="tm-pin-head"></i>
										<i class="tm-pin-needle"></i>
									</span>
									<span class="tm-pin-hint" aria-hidden="true">DRAG PIN</span>
								</span>
								<div class="tm-panel-head" aria-hidden="true">
									<span class="tm-panel-title">Pinned places</span>
									<span class="tm-panel-note">tap a card · or drag the brass pin</span>
								</div>
								<div
									class="mp-options tm-options"
									role="group"
									aria-label={promptText}
									data-count={current.options.length}
									style={`--n:${current.options.length}`}
								>
									{#each current.options as option, index (option)}
										{@const chosen = correct && picked === option}
										<button
											type="button"
											class="mp-option tm-card"
											class:good={chosen}
											class:wrong={wrongActive && picked === option}
											class:drag-over={drag?.kind === 'pin' && drag.moved && drag.over === option}
											data-option={option}
											data-place={option}
											data-index={index}
											data-answer={option === current.answer ? 'true' : 'false'}
											data-ask={current.answer}
											data-drop="place"
											aria-label={labelFor(option)}
											disabled={feedback !== null}
											onclick={() => tapOption(option)}
										>
											<span class="tm-tape" aria-hidden="true"></span>
											<span class="tm-tack" aria-hidden="true"></span>
											<span class="tm-photo" aria-hidden="true">
												<PlaceArt place={option} i={index} />
											</span>
											<span class="mp-word tm-name">{labelFor(option)}</span>
											{#if chosen}
												<span class="mp-check tm-check" aria-hidden="true">✓</span>
												{@render sparks('tm-burst')}
											{/if}
										</button>
									{/each}
								</div>
							</div>
						{/if}
					</div>
				{:else if iteration === 'B'}
					<!-- ── B — Moonlit lantern map (pull clip up, or tap) ─────────── -->
					<div
						class="mp-stage ln-stage"
						data-variant="B"
						data-mechanic="B"
						data-phase={done ? 'done' : 'answer'}
						data-board={board + 1}
						data-level={current.level}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-picked={done ? '' : (picked ?? '')}
						data-feedback={done ? '' : (feedback ?? '')}
						data-drag-kind={drag?.kind ?? ''}
						data-dragging={drag?.kind === 'clip' ? 'true' : 'false'}
						data-drag-moved={drag?.moved ? 'true' : 'false'}
						data-drag-over={drag?.kind === 'clip' ? (drag.over ?? '') : ''}
						data-lift={String(activeLift)}
					>
						{#if done}
							{@render donePanel(active)}
						{:else}
							<div class="ln-scene" aria-hidden="true">
								<span class="ln-sky-glow"></span>
								<span class="ln-hill ln-hill-1"></span>
								<span class="ln-hill ln-hill-2"></span>
								{#each NIGHT_STARS as star, index (index)}
									<i
										class="ln-star ln-star-{index + 1}"
										style={`left:${star.x}%; top:${star.y}%; width:${star.s}rem; height:${star.s}rem; animation-delay:${star.d}ms;`}
									></i>
								{/each}
								<i class="ln-shoot"></i>
							</div>
							<p class="mp-howto ln-howto">{active.howTo}</p>
							<div class="ln-map" data-scene="lantern">
								<svg
									class="ln-map-art"
									viewBox="0 0 640 300"
									preserveAspectRatio="xMidYMid slice"
									aria-hidden="true"
								>
									<defs>
										<linearGradient id="ln-paper-g" x1="0" y1="0" x2="1" y2="1">
											<stop offset="0" stop-color="#33407f" />
											<stop offset="0.55" stop-color="#283163" />
											<stop offset="1" stop-color="#1e2550" />
										</linearGradient>
										<linearGradient id="ln-river-g" x1="0" y1="0" x2="1" y2="0">
											<stop offset="0" stop-color="#5b7be2" />
											<stop offset="0.5" stop-color="#7d9df5" />
											<stop offset="1" stop-color="#4c66c8" />
										</linearGradient>
										<radialGradient id="ln-park-g" cx="0.4" cy="0.35" r="0.8">
											<stop offset="0" stop-color="#3d8b7d" />
											<stop offset="0.65" stop-color="#2d6c65" />
											<stop offset="1" stop-color="#22524f" />
										</radialGradient>
										<radialGradient id="ln-moon-g" cx="0.4" cy="0.35" r="0.75">
											<stop offset="0" stop-color="#fff6d6" />
											<stop offset="0.7" stop-color="#ffe6a6" />
											<stop offset="1" stop-color="#f2c96f" />
										</radialGradient>
										<pattern id="ln-grid-p" width="24" height="24" patternUnits="userSpaceOnUse">
											<path
												d="M24 0H0V24"
												fill="none"
												stroke="#8ea2f0"
												stroke-width="0.7"
												opacity="0.18"
											/>
										</pattern>
									</defs>
									<rect width="640" height="300" fill="url(#ln-paper-g)" />
									<rect width="640" height="300" fill="url(#ln-grid-p)" />
									<circle cx="566" cy="48" r="46" fill="#ffe6a6" opacity="0.2" />
									<circle cx="566" cy="48" r="22" fill="url(#ln-moon-g)" />
									<circle cx="558" cy="42" r="5" fill="#f0d28e" opacity="0.7" />
									<circle cx="572" cy="54" r="3.6" fill="#f0d28e" opacity="0.65" />
									<circle cx="570" cy="38" r="2.4" fill="#f0d28e" opacity="0.6" />
									<path
										d="M0 216 C52 198 112 200 152 222 L172 300 L0 300 Z"
										fill="#2b3670"
										opacity="0.85"
									/>
									<path
										d="M488 214 C542 198 596 208 640 196 L640 300 L468 300 Z"
										fill="#2b3670"
										opacity="0.8"
									/>
									<path
										d="M8 238 H150 M14 252 H160 M20 266 H168 M12 280 H172"
										stroke="#4a5aa0"
										stroke-width="1.6"
										opacity="0.5"
									/>
									<path
										d="M500 230 H630 M496 246 H636 M492 262 H640 M486 278 H640"
										stroke="#4a5aa0"
										stroke-width="1.6"
										opacity="0.5"
									/>
									<path
										class="ln-park"
										d="M22 14 C66 0 136 4 172 24 C198 40 192 66 158 74 C112 84 50 78 28 58 C12 44 10 24 22 14 Z"
										fill="url(#ln-park-g)"
										stroke="#3f8a7c"
										stroke-width="2.4"
									/>
									<circle cx="52" cy="36" r="4" fill="#3f9484" />
									<circle cx="170" cy="42" r="4" fill="#3f9484" />
									<circle cx="96" cy="24" r="3.4" fill="#4aa694" />
									<g transform="translate(62 72)">
										<g class="ln-tree ln-tree-1 ln-svg-sway">
											<rect x="-2.6" y="-4" width="5.2" height="16" rx="2.4" fill="#8a6a52" />
											<circle
												cx="0"
												cy="-11"
												r="13"
												fill="#2f7a6e"
												stroke="#1f5a55"
												stroke-width="1.5"
											/>
											<circle cx="-8" cy="-5" r="8" fill="#3f9484" />
											<circle cx="8" cy="-6" r="8" fill="#3f9484" />
										</g>
									</g>
									<g transform="translate(108 54)">
										<g class="ln-tree ln-tree-2 ln-svg-sway">
											<rect x="-2.2" y="-4" width="4.4" height="14" rx="2" fill="#8a6a52" />
											<circle
												cx="0"
												cy="-10"
												r="11"
												fill="#338478"
												stroke="#1f5a55"
												stroke-width="1.4"
											/>
											<circle cx="-7" cy="-4" r="6.5" fill="#46a090" />
											<circle cx="7" cy="-5" r="6.5" fill="#46a090" />
										</g>
									</g>
									<g transform="translate(148 74)">
										<g class="ln-tree ln-tree-3 ln-svg-sway">
											<rect x="-2.2" y="-4" width="4.4" height="14" rx="2" fill="#8a6a52" />
											<circle
												cx="0"
												cy="-10"
												r="11"
												fill="#2f7a6e"
												stroke="#1f5a55"
												stroke-width="1.4"
											/>
											<circle cx="-7" cy="-4" r="6.5" fill="#3f9484" />
											<circle cx="7" cy="-5" r="6.5" fill="#3f9484" />
										</g>
									</g>
									<g transform="translate(568 262)">
										<g class="ln-tree ln-tree-4 ln-svg-sway">
											<rect x="-2.4" y="-4" width="4.8" height="14" rx="2.2" fill="#8a6a52" />
											<circle
												cx="0"
												cy="-10"
												r="12"
												fill="#338478"
												stroke="#1f5a55"
												stroke-width="1.4"
											/>
											<circle cx="-7" cy="-4" r="7" fill="#46a090" />
											<circle cx="7" cy="-5" r="7" fill="#46a090" />
										</g>
									</g>
									<path
										class="ln-river"
										d="M-20 112 C70 84 128 152 212 162 C300 172 336 84 420 96 C498 108 540 184 660 202"
										fill="none"
										stroke="#3a4da8"
										stroke-width="34"
										stroke-linecap="round"
										opacity="0.4"
									/>
									<path
										d="M-20 112 C70 84 128 152 212 162 C300 172 336 84 420 96 C498 108 540 184 660 202"
										fill="none"
										stroke="url(#ln-river-g)"
										stroke-width="26"
										stroke-linecap="round"
									/>
									<path
										class="ln-river-shimmer"
										d="M-20 112 C70 84 128 152 212 162 C300 172 336 84 420 96 C498 108 540 184 660 202"
										fill="none"
										stroke="#e6eeff"
										stroke-width="2.4"
										stroke-linecap="round"
										stroke-dasharray="14 18"
									/>
									<path
										d="M516 196 q8 6 16 0 M540 186 q8 6 16 0"
										fill="none"
										stroke="#fff1c4"
										stroke-width="2"
										stroke-linecap="round"
										opacity="0.7"
									/>
									<g class="ln-bridge" transform="rotate(-7 203 158)">
										<rect
											x="186"
											y="132"
											width="34"
											height="52"
											rx="4"
											fill="#2f3a78"
											stroke="#8e84c9"
											stroke-width="2.4"
										/>
										<path
											d="M190 140 L216 136 M188 152 L214 148 M186 164 L212 160 M184 176 L210 172"
											stroke="#b9a8e8"
											stroke-width="2"
											stroke-linecap="round"
										/>
									</g>
									<g class="ln-roads">
										<path
											class="ln-road ln-road-1"
											d="M14 306 C88 240 150 230 236 218 C340 194 424 214 516 182 C578 160 604 130 652 120"
											fill="none"
											stroke="#6f66b4"
											stroke-width="18"
											stroke-linecap="round"
										/>
										<path
											d="M14 306 C88 240 150 230 236 218 C340 194 424 214 516 182 C578 160 604 130 652 120"
											fill="none"
											stroke="#dcd5ff"
											stroke-width="13.5"
											stroke-linecap="round"
										/>
										<path
											class="ln-road-dash"
											d="M14 306 C88 240 150 230 236 218 C340 194 424 214 516 182 C578 160 604 130 652 120"
											fill="none"
											stroke="#8e84c9"
											stroke-width="1.9"
											stroke-dasharray="8 9"
											stroke-linecap="round"
										/>
										<path
											class="ln-road ln-road-2"
											d="M300 -6 C296 50 250 76 258 122 C266 164 318 190 294 232 C278 260 252 282 240 310"
											fill="none"
											stroke="#6f66b4"
											stroke-width="15"
											stroke-linecap="round"
										/>
										<path
											d="M300 -6 C296 50 250 76 258 122 C266 164 318 190 294 232 C278 260 252 282 240 310"
											fill="none"
											stroke="#dcd5ff"
											stroke-width="11"
											stroke-linecap="round"
										/>
										<path
											d="M300 -6 C296 50 250 76 258 122 C266 164 318 190 294 232 C278 260 252 282 240 310"
											fill="none"
											stroke="#8e84c9"
											stroke-width="1.7"
											stroke-dasharray="7 8"
											stroke-linecap="round"
										/>
									</g>
									<g class="ln-house" transform="translate(88 282)">
										<rect
											x="-9"
											y="-4"
											width="18"
											height="13"
											rx="2"
											fill="#3d4788"
											stroke="#7e74c0"
											stroke-width="1.4"
										/>
										<path
											d="M-11 -4 L0 -14 L11 -4 Z"
											fill="#8a6ad6"
											stroke="#6b54b0"
											stroke-width="1.2"
											stroke-linejoin="round"
										/>
										<rect
											class="ln-window"
											x="-3"
											y="0"
											width="6"
											height="6"
											rx="1"
											fill="#ffd66e"
										/>
									</g>
									<g class="ln-house" transform="translate(160 246)">
										<rect
											x="-8"
											y="-4"
											width="16"
											height="12"
											rx="2"
											fill="#3d4788"
											stroke="#7e74c0"
											stroke-width="1.3"
										/>
										<path
											d="M-10 -4 L0 -13 L10 -4 Z"
											fill="#d97a6a"
											stroke="#b85b4c"
											stroke-width="1.2"
											stroke-linejoin="round"
										/>
										<rect
											class="ln-window"
											x="-2.6"
											y="0"
											width="5.2"
											height="5.4"
											rx="1"
											fill="#ffd66e"
										/>
									</g>
									<g class="ln-house" transform="translate(338 212)">
										<rect
											x="-9"
											y="-4"
											width="18"
											height="13"
											rx="2"
											fill="#3d4788"
											stroke="#7e74c0"
											stroke-width="1.4"
										/>
										<path
											d="M-11 -4 L0 -14 L11 -4 Z"
											fill="#e0a84e"
											stroke="#bb8532"
											stroke-width="1.2"
											stroke-linejoin="round"
										/>
										<rect
											class="ln-window"
											x="-3"
											y="0"
											width="6"
											height="6"
											rx="1"
											fill="#ffd66e"
										/>
									</g>
									<g class="ln-house" transform="translate(416 220)">
										<rect
											x="-8"
											y="-4"
											width="16"
											height="12"
											rx="2"
											fill="#3d4788"
											stroke="#7e74c0"
											stroke-width="1.3"
										/>
										<path
											d="M-10 -4 L0 -13 L10 -4 Z"
											fill="#6f9be0"
											stroke="#5279bb"
											stroke-width="1.2"
											stroke-linejoin="round"
										/>
										<rect
											class="ln-window"
											x="-2.6"
											y="0"
											width="5.2"
											height="5.4"
											rx="1"
											fill="#ffd66e"
										/>
									</g>
									<g class="ln-house" transform="translate(506 188)">
										<rect
											x="-8"
											y="-4"
											width="16"
											height="12"
											rx="2"
											fill="#3d4788"
											stroke="#7e74c0"
											stroke-width="1.3"
										/>
										<path
											d="M-10 -4 L0 -13 L10 -4 Z"
											fill="#8a6ad6"
											stroke="#6b54b0"
											stroke-width="1.2"
											stroke-linejoin="round"
										/>
										<rect
											class="ln-window"
											x="-2.6"
											y="0"
											width="5.2"
											height="5.4"
											rx="1"
											fill="#ffd66e"
										/>
									</g>
									<g class="ln-house" transform="translate(574 160)">
										<rect
											x="-8"
											y="-4"
											width="16"
											height="12"
											rx="2"
											fill="#3d4788"
											stroke="#7e74c0"
											stroke-width="1.3"
										/>
										<path
											d="M-10 -4 L0 -13 L10 -4 Z"
											fill="#d97a6a"
											stroke="#b85b4c"
											stroke-width="1.2"
											stroke-linejoin="round"
										/>
										<rect
											class="ln-window"
											x="-2.6"
											y="0"
											width="5.2"
											height="5.4"
											rx="1"
											fill="#ffd66e"
										/>
									</g>
									<path
										class="ln-trail"
										d="M60 266 C110 214 160 198 230 184 C290 170 336 162 388 146"
										fill="none"
										stroke="#ffe6a6"
										stroke-width="2.6"
										stroke-linecap="round"
										stroke-dasharray="1 9"
									/>
									<circle
										cx="60"
										cy="266"
										r="5.5"
										fill="#ffe6a6"
										stroke="#26306a"
										stroke-width="2"
									/>
									<path
										d="M382 140 l12 12 M394 140 l-12 12"
										stroke="#ffe6a6"
										stroke-width="3.4"
										stroke-linecap="round"
									/>
									<text x="380" y="78" class="ln-map-label">MOON PARK</text>
									<text x="86" y="150" class="ln-map-label">SILVER RIVER</text>
									<text x="360" y="256" class="ln-map-label">LANTERN ST</text>
								</svg>
								<span class="ln-moon-glow"></span>
								<span class="ln-fold ln-fold-v1"></span>
								<span class="ln-fold ln-fold-v2"></span>
								{@render compassRose('ln-compass')}
								<div class="ln-bunny mp-bunny" class:hop={correct} aria-hidden="true">
									<span class="ln-cap"></span>
									<span class="ln-scarf"></span>
									<BunnyFace emotion="happy" i={board} />
								</div>
								<span class="ln-bulbs" aria-hidden="true">
									<svg class="ln-wire" viewBox="0 0 600 26" preserveAspectRatio="none">
										<path
											d="M0 4 Q75 22 150 8 T300 12 T450 8 T600 6"
											fill="none"
											stroke="#c9a25e"
											stroke-width="2"
										/>
									</svg>
									{#each STRING_LIGHTS as bulb, index (index)}
										<i
											class="ln-bulb ln-bulb-{index + 1}"
											style={`left:${bulb.x}%; top:${bulb.y}px; animation-delay:${bulb.d}ms;`}
										></i>
									{/each}
								</span>
								<i class="ln-firefly ln-firefly-1" aria-hidden="true"></i>
								<i class="ln-firefly ln-firefly-2" aria-hidden="true"></i>
								<i class="ln-firefly ln-firefly-3" aria-hidden="true"></i>
							</div>
							<div class="ln-panel" data-panel="rail">
								<span class="ln-rail" aria-hidden="true"></span>
								<div
									class="mp-options ln-options"
									role="group"
									aria-label={promptText}
									data-count={current.options.length}
									style={`--n:${current.options.length}`}
								>
									{#each current.options as option, index (option)}
										{@const chosen = correct && picked === option}
										{@const lifting = drag?.kind === 'clip' && drag.value === option && drag.moved}
										{@const over = drag?.kind === 'clip' && drag.over === option}
										<button
											type="button"
											class="mp-option ln-card"
											class:good={chosen}
											class:wrong={wrongActive && picked === option}
											class:lifting
											class:over
											style={lifting ? `--lift:${activeLift}px;` : undefined}
											data-option={option}
											data-place={option}
											data-index={index}
											data-answer={option === current.answer ? 'true' : 'false'}
											data-ask={current.answer}
											data-lift-source="clip"
											aria-label={labelFor(option)}
											disabled={feedback !== null}
											onpointerdown={(event) => startGesture(event, 'clip', option)}
											onclick={() => tapOption(option)}
										>
											<span class="ln-clip" aria-hidden="true"><i></i></span>
											<span class="ln-pane" aria-hidden="true">
												<span class="ln-pane-glow"></span>
												<span class="ln-photo"><PlaceArt place={option} i={index} /></span>
											</span>
											<span class="mp-word ln-plate">{labelFor(option)}</span>
											{#if chosen}
												<span class="mp-check ln-check" aria-hidden="true">✓</span>
												{@render sparks('ln-burst')}
											{/if}
										</button>
									{/each}
								</div>
							</div>
						{/if}
					</div>
				{:else}
					<!-- ── C — Storybook pop-up map (drag card → ring, or tap) ─────── -->
					<div
						class="mp-stage pb-stage"
						data-variant="C"
						data-mechanic="C"
						data-phase={done ? 'done' : 'answer'}
						data-board={board + 1}
						data-level={current.level}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-picked={done ? '' : (picked ?? '')}
						data-feedback={done ? '' : (feedback ?? '')}
						data-drag-kind={drag?.kind ?? ''}
						data-dragging={drag?.kind === 'card' ? 'true' : 'false'}
						data-drag-moved={drag?.moved ? 'true' : 'false'}
						data-drag-over={drag?.kind === 'card' ? (drag.over ?? '') : ''}
						data-slot-hot={slotHot ? 'true' : 'false'}
					>
						{#if done}
							{@render donePanel(active)}
						{:else}
							<div class="pb-scene" aria-hidden="true">
								<span class="pb-sky-glow"></span>
								<span class="pb-cloud pb-cloud-1"></span>
								<span class="pb-cloud pb-cloud-2"></span>
								<span class="pb-cloud pb-cloud-3"></span>
								<LumiSun size="2.2rem" class="pb-sun" />
								<span class="pb-cloud-hill pb-cloud-hill-1"></span>
								<span class="pb-cloud-hill pb-cloud-hill-2"></span>
							</div>
							<p class="mp-howto pb-howto">{active.howTo}</p>
							<div class="pb-book" data-panel="book">
								<span class="pb-ribbon" aria-hidden="true"></span>
								<div class="pb-page">
									<div class="pb-map" data-scene="popup">
										<svg
											class="pb-map-art"
											viewBox="0 0 640 300"
											preserveAspectRatio="xMidYMid slice"
											aria-hidden="true"
										>
											<defs>
												<linearGradient id="pb-paper-g" x1="0" y1="0" x2="0" y2="1">
													<stop offset="0" stop-color="#f4fbf0" />
													<stop offset="0.6" stop-color="#e6f5e0" />
													<stop offset="1" stop-color="#d7efd2" />
												</linearGradient>
												<linearGradient id="pb-hill-g" x1="0" y1="0" x2="0" y2="1">
													<stop offset="0" stop-color="#b6e29c" />
													<stop offset="1" stop-color="#8fd085" />
												</linearGradient>
												<linearGradient id="pb-hill-g2" x1="0" y1="0" x2="0" y2="1">
													<stop offset="0" stop-color="#9bd98d" />
													<stop offset="1" stop-color="#78c079" />
												</linearGradient>
												<linearGradient id="pb-river-g" x1="0" y1="0" x2="1" y2="0">
													<stop offset="0" stop-color="#9adcf2" />
													<stop offset="0.5" stop-color="#6fc6ea" />
													<stop offset="1" stop-color="#9adcf2" />
												</linearGradient>
												<pattern
													id="pb-dots-p"
													width="26"
													height="26"
													patternUnits="userSpaceOnUse"
												>
													<circle cx="6" cy="6" r="1.1" fill="#a9cfa0" opacity="0.55" />
												</pattern>
												<filter id="pb-cut-shadow" x="-20%" y="-20%" width="140%" height="150%">
													<feDropShadow
														dx="0"
														dy="3.5"
														stdDeviation="2.2"
														flood-color="#3d6b4b"
														flood-opacity="0.3"
													/>
												</filter>
												<filter id="pb-soft-shadow" x="-20%" y="-20%" width="140%" height="150%">
													<feDropShadow
														dx="0"
														dy="2"
														stdDeviation="1.6"
														flood-color="#4a5f7a"
														flood-opacity="0.24"
													/>
												</filter>
											</defs>
											<rect width="640" height="300" fill="url(#pb-paper-g)" />
											<rect width="640" height="300" fill="url(#pb-dots-p)" />
											<g filter="url(#pb-soft-shadow)">
												<path
													d="M430 92 L488 26 L548 92 Z"
													fill="#cfe3ef"
													stroke="#a9c8db"
													stroke-width="2"
													stroke-linejoin="round"
												/>
												<path
													d="M466 54 L488 26 L512 54 L498 48 L488 58 L478 47 Z"
													fill="#ffffff"
													opacity="0.9"
												/>
												<path
													d="M500 96 L552 44 L606 96 Z"
													fill="#bcd6e6"
													stroke="#9dbdd2"
													stroke-width="2"
													stroke-linejoin="round"
												/>
												<path
													d="M534 66 L552 44 L572 66 L560 62 L552 70 L544 61 Z"
													fill="#ffffff"
													opacity="0.9"
												/>
											</g>
											<path
												filter="url(#pb-soft-shadow)"
												d="M-10 190 C60 128 150 136 220 178 C280 150 360 150 420 186 L420 300 L-10 300 Z"
												fill="url(#pb-hill-g)"
											/>
											<path
												filter="url(#pb-soft-shadow)"
												d="M400 196 C450 152 520 148 580 178 C610 166 634 168 650 178 L650 300 L400 300 Z"
												fill="url(#pb-hill-g2)"
											/>
											<path
												class="pb-park"
												filter="url(#pb-cut-shadow)"
												d="M448 116 C480 96 540 100 572 120 C598 136 596 170 562 182 C522 196 466 190 446 164 C432 146 434 128 448 116 Z"
												fill="#a9dc8c"
												stroke="#84c272"
												stroke-width="2.2"
											/>
											<path
												class="pb-river"
												filter="url(#pb-soft-shadow)"
												d="M-20 104 C80 70 140 150 224 160 C316 172 348 74 434 92 C512 108 550 186 670 206"
												fill="none"
												stroke="#58a8cf"
												stroke-width="36"
												stroke-linecap="round"
												opacity="0.32"
											/>
											<path
												d="M-20 104 C80 70 140 150 224 160 C316 172 348 74 434 92 C512 108 550 186 670 206"
												fill="none"
												stroke="url(#pb-river-g)"
												stroke-width="28"
												stroke-linecap="round"
											/>
											<path
												class="pb-river-wave"
												d="M-20 104 C80 70 140 150 224 160 C316 172 348 74 434 92 C512 108 550 186 670 206"
												fill="none"
												stroke="#f2fbff"
												stroke-width="2.6"
												stroke-linecap="round"
												stroke-dasharray="16 20"
											/>
											<g
												class="pb-bridge"
												filter="url(#pb-soft-shadow)"
												transform="rotate(-7 208 156)"
											>
												<rect
													x="190"
													y="128"
													width="36"
													height="54"
													rx="5"
													fill="#fff3d6"
													stroke="#e0b878"
													stroke-width="2.6"
												/>
												<path
													d="M194 136 L222 132 M192 148 L220 144 M190 160 L218 156 M188 172 L216 168"
													stroke="#e8c48e"
													stroke-width="2.2"
													stroke-linecap="round"
												/>
											</g>
											<g class="pb-roads" filter="url(#pb-soft-shadow)">
												<path
													class="pb-road pb-road-1"
													d="M14 306 C88 240 150 230 236 210 C340 186 422 206 514 176 C576 156 604 126 652 116"
													fill="none"
													stroke="#e3b877"
													stroke-width="19"
													stroke-linecap="round"
												/>
												<path
													d="M14 306 C88 240 150 230 236 210 C340 186 422 206 514 176 C576 156 604 126 652 116"
													fill="none"
													stroke="#fff5dc"
													stroke-width="14"
													stroke-linecap="round"
												/>
												<path
													class="pb-road-dash"
													d="M14 306 C88 240 150 230 236 210 C340 186 422 206 514 176 C576 156 604 126 652 116"
													fill="none"
													stroke="#e08a6f"
													stroke-width="2.4"
													stroke-dasharray="9 10"
													stroke-linecap="round"
												/>
												<path
													class="pb-road pb-road-2"
													d="M304 -6 C300 48 254 74 262 120 C270 160 322 188 298 230 C282 258 258 280 246 310"
													fill="none"
													stroke="#e3b877"
													stroke-width="16"
													stroke-linecap="round"
												/>
												<path
													d="M304 -6 C300 48 254 74 262 120 C270 160 322 188 298 230 C282 258 258 280 246 310"
													fill="none"
													stroke="#fff5dc"
													stroke-width="11.5"
													stroke-linecap="round"
												/>
												<path
													d="M304 -6 C300 48 254 74 262 120 C270 160 322 188 298 230 C282 258 258 280 246 310"
													fill="none"
													stroke="#e08a6f"
													stroke-width="2"
													stroke-dasharray="8 9"
													stroke-linecap="round"
												/>
											</g>
											<g
												class="pb-house"
												filter="url(#pb-cut-shadow)"
												transform="translate(84 284)"
											>
												<rect
													x="-11"
													y="-6"
													width="22"
													height="15"
													rx="3"
													fill="#fff6e4"
													stroke="#e0b878"
													stroke-width="1.6"
												/>
												<path
													d="M-13 -6 L0 -19 L13 -6 Z"
													fill="#e9806a"
													stroke="#cf6450"
													stroke-width="1.5"
													stroke-linejoin="round"
												/>
												<rect x="-4" y="-2" width="8" height="8" rx="1.5" fill="#7ec8e8" />
											</g>
											<g
												class="pb-house"
												filter="url(#pb-cut-shadow)"
												transform="translate(158 238)"
											>
												<rect
													x="-10"
													y="-6"
													width="20"
													height="14"
													rx="3"
													fill="#fff6e4"
													stroke="#e0b878"
													stroke-width="1.5"
												/>
												<path
													d="M-12 -6 L0 -18 L12 -6 Z"
													fill="#6fa8dc"
													stroke="#4f86bd"
													stroke-width="1.5"
													stroke-linejoin="round"
												/>
												<rect x="-3.4" y="-2" width="6.8" height="7" rx="1.2" fill="#ffd66e" />
											</g>
											<g
												class="pb-house"
												filter="url(#pb-cut-shadow)"
												transform="translate(344 214)"
											>
												<rect
													x="-11"
													y="-6"
													width="22"
													height="15"
													rx="3"
													fill="#fff6e4"
													stroke="#e0b878"
													stroke-width="1.6"
												/>
												<path
													d="M-13 -6 L0 -19 L13 -6 Z"
													fill="#f2b23a"
													stroke="#d0921f"
													stroke-width="1.5"
													stroke-linejoin="round"
												/>
												<rect x="-4" y="-2" width="8" height="8" rx="1.5" fill="#7ec8e8" />
											</g>
											<g
												class="pb-house"
												filter="url(#pb-cut-shadow)"
												transform="translate(422 222)"
											>
												<rect
													x="-10"
													y="-6"
													width="20"
													height="14"
													rx="3"
													fill="#fff6e4"
													stroke="#e0b878"
													stroke-width="1.5"
												/>
												<path
													d="M-12 -6 L0 -18 L12 -6 Z"
													fill="#8fd085"
													stroke="#68ae6c"
													stroke-width="1.5"
													stroke-linejoin="round"
												/>
												<rect x="-3.4" y="-2" width="6.8" height="7" rx="1.2" fill="#ffd66e" />
											</g>
											<g
												class="pb-house"
												filter="url(#pb-cut-shadow)"
												transform="translate(514 190)"
											>
												<rect
													x="-10"
													y="-6"
													width="20"
													height="14"
													rx="3"
													fill="#fff6e4"
													stroke="#e0b878"
													stroke-width="1.5"
												/>
												<path
													d="M-12 -6 L0 -18 L12 -6 Z"
													fill="#e9806a"
													stroke="#cf6450"
													stroke-width="1.5"
													stroke-linejoin="round"
												/>
												<rect x="-3.4" y="-2" width="6.8" height="7" rx="1.2" fill="#7ec8e8" />
											</g>
											<g transform="translate(470 160)">
												<g class="pb-tree pb-tree-1 pb-svg-sway" filter="url(#pb-cut-shadow)">
													<rect x="-3" y="-6" width="6" height="20" rx="2.6" fill="#a9744a" />
													<circle
														cx="0"
														cy="-14"
														r="15"
														fill="#6fbf73"
														stroke="#4f9a58"
														stroke-width="1.6"
													/>
													<circle cx="-9" cy="-7" r="9" fill="#86cf88" />
													<circle cx="9" cy="-8" r="9" fill="#86cf88" />
												</g>
											</g>
											<g transform="translate(512 138)">
												<g class="pb-tree pb-tree-2 pb-svg-sway" filter="url(#pb-cut-shadow)">
													<rect x="-2.4" y="-5" width="4.8" height="16" rx="2.2" fill="#a9744a" />
													<circle
														cx="0"
														cy="-11"
														r="12"
														fill="#78c67c"
														stroke="#4f9a58"
														stroke-width="1.5"
													/>
													<circle cx="-7" cy="-5" r="7" fill="#8ed690" />
													<circle cx="7" cy="-6" r="7" fill="#8ed690" />
												</g>
											</g>
											<g transform="translate(552 164)">
												<g class="pb-tree pb-tree-3 pb-svg-sway" filter="url(#pb-cut-shadow)">
													<rect x="-2.4" y="-5" width="4.8" height="16" rx="2.2" fill="#a9744a" />
													<circle
														cx="0"
														cy="-11"
														r="12"
														fill="#6fbf73"
														stroke="#4f9a58"
														stroke-width="1.5"
													/>
													<circle cx="-7" cy="-5" r="7" fill="#86cf88" />
													<circle cx="7" cy="-6" r="7" fill="#86cf88" />
												</g>
											</g>
											<g transform="translate(584 138)">
												<g class="pb-tree pb-tree-4 pb-svg-sway" filter="url(#pb-cut-shadow)">
													<rect x="-2.2" y="-5" width="4.4" height="13" rx="2" fill="#a9744a" />
													<circle
														cx="0"
														cy="-10"
														r="10"
														fill="#7cc980"
														stroke="#4f9a58"
														stroke-width="1.4"
													/>
												</g>
											</g>
											<g class="pb-flowers">
												<circle
													cx="466"
													cy="176"
													r="3.6"
													fill="#fff6e4"
													stroke="#f2b23a"
													stroke-width="1.4"
												/>
												<circle
													cx="560"
													cy="176"
													r="3.6"
													fill="#ffd5cc"
													stroke="#e9806a"
													stroke-width="1.4"
												/>
												<circle
													cx="506"
													cy="186"
													r="3.2"
													fill="#fff6e4"
													stroke="#f2b23a"
													stroke-width="1.4"
												/>
											</g>
											<path
												class="pb-route"
												d="M118 268 C176 224 250 232 330 196 C382 172 424 166 470 154"
												fill="none"
												stroke="#e4574f"
												stroke-width="3.6"
												stroke-linecap="round"
												stroke-dasharray="2 13"
											/>
											<circle
												cx="118"
												cy="268"
												r="6"
												fill="#e4574f"
												stroke="#fff6e4"
												stroke-width="2.2"
											/>
											<text x="440" y="220" class="pb-map-label">SUNNY PARK</text>
											<text x="366" y="262" class="pb-map-label">STORY ROAD</text>
											<text x="26" y="114" class="pb-map-label">BLUE RIVER</text>
										</svg>
										{@render compassRose('pb-compass')}
										<div class="pb-bunny mp-bunny" class:hop={correct} aria-hidden="true">
											<span class="pb-bow"></span>
											<BunnyFace emotion="happy" i={board} />
										</div>
										<div class="pb-slot" class:hot={slotHot} data-drop="slot" aria-hidden="true">
											<span class="pb-slot-ring">
												<i class="pb-slot-pin"></i>
											</span>
											<span class="pb-slot-label">
												{slotHot && drag?.value ? labelFor(drag.value) : 'Pin it here'}
											</span>
										</div>
									</div>
									<div class="pb-rack">
										<div
											class="mp-options pb-options"
											role="group"
											aria-label={promptText}
											data-count={current.options.length}
											style={`--n:${current.options.length}`}
										>
											{#each current.options as option, index (option)}
												{@const chosen = correct && picked === option}
												{@const dragging =
													drag?.kind === 'card' && drag.value === option && drag.moved}
												<button
													type="button"
													class="mp-option pb-card"
													class:good={chosen}
													class:wrong={wrongActive && picked === option}
													class:dragging
													data-option={option}
													data-place={option}
													data-index={index}
													data-answer={option === current.answer ? 'true' : 'false'}
													data-ask={current.answer}
													data-drag-source="card"
													aria-label={labelFor(option)}
													disabled={feedback !== null}
													onpointerdown={(event) => startGesture(event, 'card', option)}
													onclick={() => tapOption(option)}
												>
													<span class="pb-hole" aria-hidden="true"></span>
													<span class="pb-photo" aria-hidden="true">
														<PlaceArt place={option} i={index} />
													</span>
													<span class="mp-word pb-tag">{labelFor(option)}</span>
													{#if chosen}
														<span class="mp-check pb-check" aria-hidden="true">✓</span>
														{@render sparks('pb-burst')}
													{/if}
												</button>
											{/each}
										</div>
									</div>
								</div>
							</div>
						{/if}
					</div>
				{/if}

				{#if !done}
					<p
						class="feedback mp-feedback"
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

		<section class="proto-tray" aria-label="Shared art in Map places">
			<h2>
				Shared art reused
				<small>
					The 6 existing <code>PlaceArt</code> drawings fill the tray and every option;
					<code>BunnyFace</code>
					(<code>face.happy</code>) as map guide, apple + watermelon <code>FruitArt</code> in the
					win frame, <code>LumiSun</code> and <code>Confetti</code> — existing shared components and art
					keys, no new art keys or messages in this iterations round
				</small>
			</h2>
			<div class="cue-grid">
				{#each DEMO_PLACES as place, index (place)}
					<figure class="cue-item" data-place={place} data-cue={`PlaceArt.${place}`}>
						<span class="cue-art"><PlaceArt {place} i={index} /></span>
						<figcaption>
							<code>PlaceArt · {place}</code><small class="cue-shared">shared</small>
						</figcaption>
					</figure>
				{/each}
				<figure class="cue-item" data-cue="face.happy">
					<span class="cue-art"><BunnyFace emotion="happy" i={0} /></span>
					<figcaption>
						<code>face.happy</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
				{#each TRAY_FRUITS as fruit, index (fruit)}
					<figure class="cue-item" data-cue={`fruit.${fruit}`}>
						<span class="cue-art"><FruitArt {fruit} i={index} /></span>
						<figcaption>
							<code>fruit.{fruit}</code><small class="cue-shared">shared</small>
						</figcaption>
					</figure>
				{/each}
				<figure class="cue-item" data-cue="LumiSun">
					<span class="cue-art"><LumiSun size="3.4rem" /></span>
					<figcaption>
						<code>LumiSun</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			</div>
		</section>
	</div>

	{#if drag && drag.moved}
		{#if drag.kind === 'pin'}
			<div
				class="mp-ghost tm-ghost"
				style={`left:${drag.x}px; top:${drag.y}px;`}
				aria-hidden="true"
				data-drag-ghost="pin"
			>
				<span class="tm-ghost-pin">
					<i class="tm-pin-head"></i>
					<i class="tm-pin-needle"></i>
				</span>
				{#if drag.over}
					<span class="mp-ghost-tag">{labelFor(drag.over)}</span>
				{/if}
			</div>
		{:else if drag.kind === 'card' && drag.value}
			<div
				class="mp-ghost pb-ghost"
				style={`left:${drag.x}px; top:${drag.y}px;`}
				aria-hidden="true"
				data-drag-ghost="card"
			>
				<span class="pb-ghost-card">
					<span class="pb-photo"><PlaceArt place={drag.value} i={0} /></span>
					<span class="mp-word pb-tag">{labelFor(drag.value)}</span>
				</span>
				{#if drag.over}
					<span class="mp-ghost-tag">{labelFor(drag.over)}</span>
				{/if}
			</div>
		{/if}
	{/if}
</div>

{#if SHOW_SWITCHER}
	<div class="proto-switcher" role="group" aria-label="Prototype iteration switcher">
		<button
			class="proto-switcher-arrow"
			type="button"
			aria-label="Previous iteration"
			onclick={() => cycleVariant(-1)}
		>
			←
		</button>
		<span class="proto-switcher-label">
			<strong>{iteration}</strong> · {active.label}
		</span>
		<span class="proto-switcher-tabs">
			{#each PROTOTYPE_ITERATIONS as item (item.key)}
				<button
					class="proto-switcher-tab"
					class:active={iteration === item.key}
					type="button"
					data-variant={item.key}
					aria-label={`Iteration ${item.key}: ${item.label}`}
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
			aria-label="Next iteration"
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
	.mp-page {
		position: relative;
		max-width: 78rem;
		margin: 0 auto;
		padding: 0.6rem 1rem 0.5rem;
	}

	.proto-shell {
		max-width: 74rem;
		margin: 0 auto;
		padding-bottom: 4.8rem;
	}

	.proto-banner {
		position: relative;
		margin: 0.75rem 0 0.85rem;
		padding: 1rem 1.3rem 0.95rem;
		border-radius: 1.35rem;
		border: 1px solid #efdcc0;
		background:
			radial-gradient(120% 140% at 0% 0%, rgba(255, 240, 200, 0.8), transparent 55%),
			linear-gradient(135deg, #fff8ea, #fffdf7 55%, #eef7f1);
		box-shadow: 0 0.45rem 1.1rem rgba(150, 110, 60, 0.1);
		overflow: hidden;
	}

	.proto-banner::after {
		content: '';
		position: absolute;
		right: -2.5rem;
		top: -2.8rem;
		width: 9rem;
		height: 9rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(245, 166, 35, 0.16), transparent 68%);
		pointer-events: none;
	}

	.proto-banner-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.7rem;
		flex-wrap: wrap;
	}

	.proto-badge {
		display: inline-block;
		padding: 0.22rem 0.64rem;
		border-radius: 999px;
		background: #ffe6c2;
		color: #8f5a1e;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.proto-pick {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		font-size: 0.78rem;
		color: #7a5a3a;
		background: rgba(255, 255, 255, 0.72);
		border: 1px solid #efdcc0;
		border-radius: 999px;
		padding: 0.14rem 0.72rem 0.14rem 0.3rem;
	}

	.proto-pick strong {
		color: #4a3226;
	}

	.proto-banner h1 {
		margin: 0.45rem 0 0.35rem;
		font-size: 1.7rem;
		line-height: 1.15;
		letter-spacing: -0.01em;
	}

	.proto-intro {
		margin: 0;
		max-width: 64rem;
		color: var(--ink-soft);
		line-height: 1.55;
		font-size: 0.9rem;
	}

	.proto-banner code {
		font-size: 0.85em;
		background: #f7ead4;
		padding: 0.05rem 0.3rem;
		border-radius: 0.3rem;
		overflow-wrap: anywhere;
	}

	.proto-prompt,
	.proto-hint {
		color: var(--ink);
	}

	.proto-facts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin-top: 0.65rem;
	}

	.proto-fact {
		display: inline-flex;
		align-items: baseline;
		gap: 0.35rem;
		padding: 0.2rem 0.62rem;
		border-radius: 999px;
		background: #fffdf8;
		border: 1px solid #efdcc0;
		font-size: 0.74rem;
		color: #6a5140;
	}

	.proto-fact b {
		font-size: 0.62rem;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #b07a3a;
	}

	/* ── Iteration cards (tabs) ───────────────────────────────────────────── */
	.proto-tabs {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.65rem;
		margin: 0.9rem 0;
	}

	.proto-tab {
		display: flex;
		align-items: center;
		gap: 0.62rem;
		padding: 0.65rem 0.72rem;
		border-radius: 1.05rem;
		border: 2px solid #ecd9bd;
		background: #fffdf7;
		text-align: left;
		cursor: pointer;
		color: var(--ink);
		font: inherit;
		min-width: 0;
		min-height: 3.4rem;
		transition:
			border-color 150ms ease,
			background-color 150ms ease,
			transform 150ms ease,
			box-shadow 150ms ease;
	}

	.proto-tab:hover {
		transform: translateY(-2px);
		border-color: #e5b877;
	}

	.proto-tab.active {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff8e8, #fff1d8);
		box-shadow:
			0 0.35rem 0.9rem rgba(245, 166, 35, 0.24),
			inset 0 0 0 1px #fff;
	}

	.proto-tab-key {
		flex: none;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 999px;
		background: #f3e3c8;
		color: #8a5a22;
		font-weight: 900;
		font-size: 0.95rem;
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}

	.proto-tab.active .proto-tab-key {
		background: #f5a623;
		color: #fff;
		box-shadow: 0 0.15rem 0 #c98214;
	}

	.proto-tab-copy {
		display: flex;
		flex-direction: column;
		line-height: 1.22;
		min-width: 0;
		gap: 0.12rem;
	}

	.proto-tab-copy strong {
		font-size: 0.9rem;
	}

	.proto-tab-copy small {
		font-size: 0.71rem;
		color: var(--ink-soft);
	}

	/* ── Work grid + play card ────────────────────────────────────────────── */
	.proto-work {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 17rem;
		gap: 1rem;
		align-items: start;
	}

	.proto-play-card {
		position: relative;
		padding: 0.95rem 1rem 0.85rem;
		min-width: 0;
		border-radius: 1.5rem;
		border: 2px solid #ecd9bd;
		background: linear-gradient(180deg, #fffdf8 0%, #fffaf0 100%);
		box-shadow: 0 0.9rem 2rem rgba(140, 100, 55, 0.14);
	}

	.proto-kicker {
		margin: 0;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #b07a3a;
		text-align: center;
	}

	.proto-title {
		margin: 0.15rem 0 0.08rem;
		text-align: center;
		font-size: 1.65rem;
		line-height: 1.15;
	}

	.proto-sub {
		margin: 0 auto 0.35rem;
		max-width: 36rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.84rem;
		line-height: 1.42;
	}

	/* ── Ask band (pips + prompt + hint) + helper ─────────────────────────── */
	.mp-ask {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		margin: 0.45rem auto 0;
		max-width: 40rem;
		padding: 0.42rem 0.9rem 0.5rem;
		border-radius: 1.15rem;
		border: 1.5px solid #f2dfbd;
		background: linear-gradient(180deg, #fff9ec, #fff2da);
		box-shadow:
			inset 0 1px 0 #fff,
			0 0.3rem 0.7rem rgba(160, 115, 55, 0.1);
	}

	.mp-pips {
		display: flex;
		justify-content: center;
		gap: 0.28rem;
		margin-bottom: 0.05rem;
	}

	.mp-pip {
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: rgb(234, 217, 189);
		border: 2px solid #dcc39b;
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.5);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.mp-pip.full {
		background: rgb(245, 166, 35);
		border-color: #d28c17;
		transform: scale(1.1);
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.22),
			inset 0 2px 0 rgba(255, 255, 255, 0.45);
	}

	.mp-ask-copy {
		text-align: center;
	}

	.mp-prompt {
		margin: 0;
		font-size: 1.72rem;
		font-weight: 900;
		line-height: 1.18;
		letter-spacing: -0.01em;
		color: #3a2a22;
	}

	.mp-hint {
		margin: 0.14rem 0 0;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
		line-height: 1.35;
	}

	.mp-helper {
		margin: 0.42rem auto 0;
		max-width: 34rem;
		text-align: center;
		font-size: 0.86rem;
		font-weight: 800;
		line-height: 1.35;
		padding: 0.32rem 0.7rem;
		border-radius: 999px;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.mp-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.mp-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	.mp-feedback {
		margin: 0.5rem 0 0;
		min-height: 1.9rem;
		text-align: center;
		font-weight: 900;
		font-size: 1.28rem;
		line-height: 1.3;
		letter-spacing: 0.01em;
	}

	.mp-feedback.good {
		color: rgb(93, 168, 95);
	}

	.mp-feedback.retry {
		color: rgb(228, 87, 79);
	}

	/* ── Shared stage + options + juice ───────────────────────────────────── */
	.mp-stage {
		position: relative;
		display: flex;
		flex-direction: column;
		margin-top: 0.55rem;
		border-radius: 1.3rem;
		overflow: hidden;
		isolation: isolate;
	}

	.mp-option {
		position: relative;
		font: inherit;
		color: inherit;
		cursor: pointer;
		text-align: center;
		border: none;
		padding: 0;
		-webkit-tap-highlight-color: transparent;
	}

	.mp-option:disabled {
		cursor: default;
	}

	.mp-option:focus-visible {
		outline: 3px solid rgb(245, 166, 35);
		outline-offset: 3px;
	}

	.mp-word {
		display: inline-block;
		max-width: 100%;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		vertical-align: middle;
		text-align: center;
		line-height: 1.15;
		font-weight: 900;
	}

	.mp-options {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(var(--n, 3), minmax(0, 9.2rem));
		justify-content: center;
		width: 100%;
		align-items: stretch;
	}

	.mp-options[data-count='5'] .mp-word {
		font-size: 0.78rem;
		padding-left: 0.3rem;
		padding-right: 0.3rem;
	}

	.mp-check {
		position: absolute;
		z-index: 6;
		top: -0.55rem;
		right: -0.45rem;
		width: 1.8rem;
		height: 1.8rem;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: rgb(93, 168, 95);
		color: rgb(255, 255, 255);
		font-size: 1rem;
		font-weight: 900;
		line-height: 1;
		box-shadow:
			0 0.16rem 0 #3f7f42,
			0 0.3rem 0.55rem rgba(30, 70, 30, 0.3),
			0 0 0 2px #fff;
		animation: mp-check-pop 420ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
		pointer-events: none;
	}

	.mp-burst {
		position: absolute;
		z-index: 5;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		display: block;
		pointer-events: none;
	}

	.mp-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		margin: -0.29rem 0 0 -0.29rem;
		border-radius: 50% 50% 50% 0.12rem;
		background: radial-gradient(circle at 35% 30%, #fff3c4, #f5a623 60%, #e07d12);
		box-shadow: 0 0 0.45rem rgba(245, 166, 35, 0.8);
		opacity: 0;
		animation: mp-spark-fly 640ms ease-out var(--delay) forwards;
	}

	.mp-bunny {
		pointer-events: none;
	}

	.mp-bunny.hop {
		animation: mp-bunny-hop 620ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.mp-bunny > :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}

	.mp-howto {
		position: absolute;
		z-index: 8;
		top: 0.55rem;
		left: 50%;
		transform: translateX(-50%);
		margin: 0;
		max-width: 92%;
		padding: 0.24rem 0.78rem 0.26rem;
		border-radius: 999px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.01em;
		pointer-events: none;
	}

	.tm-howto {
		background: rgba(255, 250, 238, 0.94);
		color: #7a4a12;
		border: 1px solid #ecd3a6;
		box-shadow: 0 0.22rem 0.5rem rgba(90, 55, 20, 0.2);
	}

	.ln-howto {
		background: rgba(22, 26, 62, 0.82);
		color: #ffe6ad;
		border: 1px solid rgba(255, 214, 130, 0.45);
		box-shadow: 0 0.22rem 0.55rem rgba(8, 10, 30, 0.45);
	}

	.pb-howto {
		background: rgba(255, 253, 246, 0.94);
		color: #8a4a34;
		border: 1px solid #f2c9a8;
		box-shadow: 0 0.22rem 0.5rem rgba(90, 70, 40, 0.2);
	}

	/* ── Compass rose shared by the town maps ─────────────────────────────── */
	.mp-compass {
		position: absolute;
		z-index: 5;
		display: block;
		width: 3rem;
		height: 3rem;
		pointer-events: none;
	}

	.mp-compass svg {
		width: 100%;
		height: 100%;
		display: block;
		filter: drop-shadow(0 0.12rem 0.18rem rgba(60, 40, 15, 0.25));
	}

	.mp-compass-face {
		stroke-width: 2.6;
	}

	.tm-compass {
		right: 0.7rem;
		bottom: 0.65rem;
	}

	.tm-compass .mp-compass-face {
		fill: #fff8e8;
		stroke: #c99a5e;
	}

	.tm-compass .mp-compass-ring {
		fill: none;
		stroke: #e3c9a0;
		stroke-width: 1.2;
		stroke-dasharray: 2 3;
	}

	.tm-compass .mp-compass-n {
		fill: #e4574f;
	}

	.tm-compass .mp-compass-s {
		fill: #c99a5e;
	}

	.tm-compass .mp-compass-e,
	.tm-compass .mp-compass-w {
		fill: #d9b88c;
	}

	.tm-compass .mp-compass-hub {
		fill: #fff8e8;
		stroke: #c99a5e;
		stroke-width: 2;
	}

	.ln-compass {
		right: 0.7rem;
		bottom: 0.65rem;
	}

	.ln-compass .mp-compass-face {
		fill: #1b2250;
		stroke: #d9b06a;
	}

	.ln-compass .mp-compass-ring {
		fill: none;
		stroke: rgba(255, 230, 173, 0.45);
		stroke-width: 1.2;
		stroke-dasharray: 2 3;
	}

	.ln-compass .mp-compass-n {
		fill: #ffe6a6;
	}

	.ln-compass .mp-compass-s {
		fill: #c9a25e;
	}

	.ln-compass .mp-compass-e,
	.ln-compass .mp-compass-w {
		fill: #8e84c9;
	}

	.ln-compass .mp-compass-hub {
		fill: #1b2250;
		stroke: #d9b06a;
		stroke-width: 2;
	}

	.mp-cardinal {
		position: absolute;
		font-size: 0.5rem;
		font-weight: 900;
		line-height: 1;
		letter-spacing: 0;
	}

	.tm-compass .mp-cardinal {
		color: #8a5a22;
	}

	.ln-compass .mp-cardinal {
		color: #ffe6ad;
	}

	.mp-cardinal-n {
		top: -0.42rem;
		left: 50%;
		transform: translateX(-50%);
	}

	.mp-cardinal-e {
		right: -0.46rem;
		top: 50%;
		transform: translateY(-50%);
	}

	.mp-cardinal-s {
		bottom: -0.42rem;
		left: 50%;
		transform: translateX(-50%);
	}

	.mp-cardinal-w {
		left: -0.5rem;
		top: 50%;
		transform: translateY(-50%);
	}

	/* ── Drag ghosts ──────────────────────────────────────────────────────── */
	.mp-ghost {
		position: fixed;
		z-index: 90;
		pointer-events: none;
		transform: translate(-50%, -62%);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		filter: drop-shadow(0 0.55rem 0.7rem rgba(40, 25, 10, 0.35));
		animation: mp-ghost-bob 700ms ease-in-out infinite alternate;
	}

	.mp-ghost-tag {
		padding: 0.16rem 0.6rem 0.2rem;
		border-radius: 999px;
		background: rgb(245, 166, 35);
		color: rgb(255, 255, 255);
		font-size: 0.76rem;
		font-weight: 800;
		white-space: nowrap;
		box-shadow:
			0 0.14rem 0 #c98214,
			0 0 0 2px #fff;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.mp-done {
		position: relative;
		z-index: 5;
		flex: 1;
		min-height: 21rem;
		margin: 0.6rem;
		padding: 1.1rem 1rem 1.1rem;
		border-radius: 1.1rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		text-align: center;
		background: radial-gradient(
			circle at 50% 22%,
			rgba(255, 253, 246, 0.97),
			rgba(255, 247, 232, 0.95) 62%,
			rgba(255, 241, 218, 0.92)
		);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.65),
			0 0.8rem 1.6rem rgba(40, 20, 10, 0.25);
	}

	.mp-done-sun {
		margin-bottom: 0.1rem;
	}

	.mp-win-art {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1.1rem;
		padding: 0.6rem 1.5rem;
		border: 3px dashed rgb(201, 154, 94);
		border-radius: 1.4rem;
		background: rgb(255, 250, 240);
		box-shadow:
			inset 0 0 0 0.35rem rgba(255, 255, 255, 0.6),
			0 0.6rem 1.2rem rgba(110, 75, 35, 0.16);
		margin-bottom: 0.35rem;
		animation: mp-done-pop 480ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	.mp-win-cue {
		display: grid;
		place-items: center;
		width: 4.6rem;
		height: 4.6rem;
	}

	.mp-win-cue :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}

	.mp-done h2 {
		margin: 0.15rem 0 0;
		font-size: 1.75rem;
		line-height: 1.15;
		color: #3a2a22;
	}

	.mp-done p {
		margin: 0;
		max-width: 28rem;
		color: #7c6454;
		font-weight: 600;
		font-size: 0.92rem;
		line-height: 1.4;
	}

	.mp-done .mp-done-vibe {
		font-size: 0.78rem;
		font-weight: 700;
		color: #a08570;
	}

	.mp-win-stars {
		display: flex;
		gap: 0.35rem;
		margin: 0.2rem 0 0.55rem;
		font-size: 2rem;
		line-height: 1;
		color: rgb(245, 166, 35);
		text-shadow:
			0 0.14rem 0 #c98214,
			0 0.3rem 0.5rem rgba(120, 80, 20, 0.3);
	}

	.mp-win-stars span {
		display: block;
		animation: mp-star-pop 520ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	.mp-win-stars span:nth-child(2) {
		animation-delay: 120ms;
	}

	.mp-win-stars span:nth-child(3) {
		animation-delay: 240ms;
	}

	.mp-again {
		font-size: 1.08rem;
		min-height: 2.9rem;
		padding: 0.5rem 1.7rem;
		margin-top: 0.15rem;
	}

	/* ── State panel ──────────────────────────────────────────────────────── */
	.proto-state {
		position: sticky;
		top: 1rem;
		padding: 0.95rem 1rem 1rem;
		border-radius: 1.3rem;
		border: 2px solid #ecd9bd;
		background: linear-gradient(180deg, #fffdf8, #fff7e9);
		box-shadow: 0 0.55rem 1.2rem rgba(140, 100, 55, 0.12);
	}

	.proto-state h3 {
		margin: 0 0 0.5rem;
		font-size: 0.74rem;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #b07a3a;
	}

	.proto-state dl {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.05rem;
	}

	.proto-state dl div {
		display: flex;
		flex-direction: column;
		gap: 0.05rem;
		padding: 0.4rem 0;
		border-top: 1px dashed #ead8bd;
	}

	.proto-state dl div:first-child {
		border-top: none;
		padding-top: 0;
	}

	.proto-state dt {
		font-size: 0.64rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: #a0826a;
	}

	.proto-state dd {
		margin: 0;
		font-size: 0.84rem;
		font-weight: 700;
		color: #42302a;
		overflow-wrap: anywhere;
		line-height: 1.35;
	}

	.proto-reset {
		margin-top: 0.7rem;
		width: 100%;
		font-size: 1rem;
		min-height: 2.9rem;
		padding: 0.5rem 1rem;
	}

	/* ── Shared-art tray ──────────────────────────────────────────────────── */
	.proto-tray {
		margin-top: 1.1rem;
		padding: 1rem 1.1rem 1.1rem;
		border-radius: 1.4rem;
		border: 2px solid #ecd9bd;
		background: #fffdf8;
		box-shadow: 0 0.55rem 1.2rem rgba(140, 100, 55, 0.1);
	}

	.proto-tray h2 {
		margin: 0 0 0.7rem;
		font-size: 1.05rem;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.proto-tray h2 small {
		font-size: 0.76rem;
		font-weight: 600;
		color: var(--ink-soft);
		line-height: 1.45;
	}

	.proto-tray code {
		font-size: 0.85em;
		background: #f7ead4;
		padding: 0.04rem 0.28rem;
		border-radius: 0.28rem;
		overflow-wrap: anywhere;
	}

	.cue-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(7.4rem, 1fr));
		gap: 0.6rem;
	}

	.cue-item {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.32rem;
		padding: 0.45rem;
		border-radius: 0.9rem;
		border: 1px solid #efdcc0;
		background: #fffaf1;
	}

	.cue-art {
		display: grid;
		place-items: center;
		aspect-ratio: 1 / 1;
		border-radius: 0.7rem;
		background: #f8efe1;
		overflow: hidden;
	}

	.cue-art :global(svg) {
		width: 78%;
		height: 78%;
		display: block;
	}

	.cue-item figcaption {
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
		line-height: 1.25;
		min-width: 0;
	}

	.cue-item figcaption code {
		font-size: 0.65rem;
		background: none;
		padding: 0;
		color: #6a5140;
		overflow-wrap: anywhere;
	}

	.cue-shared {
		font-size: 0.6rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #b07a3a;
	}

	/* ── Map labels (SVG text inside the three maps) ──────────────────────── */
	.tm-map-label {
		font-size: 10px;
		font-weight: 800;
		letter-spacing: 1.6px;
		fill: #a9845a;
		opacity: 0.75;
	}

	.tm-map-label-sm {
		font-size: 8.5px;
		letter-spacing: 1.2px;
	}

	.ln-map-label {
		font-size: 10px;
		font-weight: 800;
		letter-spacing: 1.6px;
		fill: #f0d8a6;
		opacity: 0.75;
	}

	.pb-map-label {
		font-size: 10px;
		font-weight: 800;
		letter-spacing: 1.5px;
		fill: #4c8a63;
		opacity: 0.8;
	}

	/* ══ Variant A — Sunlit atlas desk ══════════════════════════════════════ */
	.tm-stage {
		background:
			radial-gradient(95% 75% at 16% 0%, rgba(255, 236, 186, 0.85), transparent 60%),
			linear-gradient(180deg, #d9a468 0%, #c98f54 48%, #b57a43 100%);
		border: 2px solid #b8814a;
		box-shadow: inset 0 0 2.4rem rgba(90, 50, 15, 0.28);
	}

	.tm-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
	}

	.tm-grain {
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			92deg,
			rgba(120, 70, 25, 0.12) 0 2px,
			transparent 2px 11px
		);
		opacity: 0.7;
	}

	.tm-sunbeam {
		position: absolute;
		top: -22%;
		left: 6%;
		width: 30%;
		height: 150%;
		background: linear-gradient(180deg, rgba(255, 244, 200, 0.5), rgba(255, 238, 180, 0.05));
		transform: rotate(18deg);
		transform-origin: top left;
		filter: blur(2px);
		animation: tm-beam-breathe 5.2s ease-in-out infinite;
	}

	.tm-sunbeam-2 {
		left: 40%;
		width: 16%;
		opacity: 0.55;
		animation-delay: -2.4s;
	}

	.tm-sun {
		position: absolute;
		top: 2.2rem;
		right: 1rem;
		opacity: 0.9;
		filter: drop-shadow(0 0.2rem 0.35rem rgba(120, 70, 20, 0.3));
	}

	.tm-map {
		position: relative;
		z-index: 2;
		margin: 2.8rem 0.95rem 0;
		aspect-ratio: 640 / 300;
		border-radius: 0.7rem;
		overflow: hidden;
		box-shadow:
			0 0 0 2px rgba(255, 250, 235, 0.7),
			0 0.45rem 0 #8f5c2c,
			0 0.95rem 1.4rem rgba(60, 30, 8, 0.4);
	}

	.tm-map-art {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
	}

	.tm-svg-sway {
		transform-box: fill-box;
		transform-origin: 50% 92%;
		animation: mp-sway 3.8s ease-in-out infinite alternate;
	}

	.tm-svg-sway.tm-tree-2 {
		animation-delay: -1.1s;
	}

	.tm-tree-3.tm-svg-sway {
		animation-delay: -2.2s;
	}

	.tm-tree-4.tm-svg-sway {
		animation-delay: -0.6s;
	}

	.tm-river-shimmer {
		animation: mp-dash-flow 5.5s linear infinite;
	}

	.tm-fold {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 1.5rem;
		z-index: 3;
		pointer-events: none;
		background: linear-gradient(
			90deg,
			transparent,
			rgba(120, 86, 40, 0.2) 46%,
			rgba(255, 252, 238, 0.65) 52%,
			transparent
		);
	}

	.tm-fold-v1 {
		left: 33.3%;
	}

	.tm-fold-v2 {
		left: 66.6%;
	}

	.tm-fold-v3 {
		left: 49.4%;
		opacity: 0.5;
		width: 0.9rem;
	}

	.tm-fold-h {
		left: 0;
		right: 0;
		top: 50%;
		width: auto;
		height: 1.2rem;
		background: linear-gradient(
			180deg,
			transparent,
			rgba(120, 86, 40, 0.18) 46%,
			rgba(255, 252, 238, 0.6) 54%,
			transparent
		);
	}

	.tm-cloud-shadow {
		position: absolute;
		z-index: 3;
		top: 8%;
		left: -30%;
		width: 42%;
		height: 42%;
		border-radius: 50%;
		background: radial-gradient(ellipse at center, rgba(96, 72, 40, 0.13), transparent 68%);
		filter: blur(7px);
		pointer-events: none;
		animation: tm-cloud-drift 14s ease-in-out infinite alternate;
	}

	.tm-bunny {
		position: absolute;
		z-index: 5;
		top: 0.45rem;
		left: 0.6rem;
		width: 5.1rem;
		height: 5.1rem;
		filter: drop-shadow(0 0.24rem 0.3rem rgba(70, 40, 10, 0.35));
	}

	.tm-hat {
		position: absolute;
		z-index: 2;
		top: 25%;
		left: 50%;
		width: 74%;
		height: 1.35rem;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.tm-hat::before {
		content: '';
		position: absolute;
		left: 14%;
		right: 14%;
		top: 0;
		height: 0.72rem;
		border-radius: 0.6rem 0.6rem 0.18rem 0.18rem;
		background: linear-gradient(180deg, #ecd096, #c9a35f);
		box-shadow: inset 0 -0.2rem 0 #a77f3f;
	}

	.tm-hat::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0.08rem;
		height: 0.42rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #d9b877, #b08a4a);
		box-shadow: 0 0.15rem 0.25rem rgba(60, 40, 10, 0.3);
	}

	.tm-scarf {
		position: absolute;
		z-index: 2;
		bottom: 3%;
		left: 50%;
		width: 56%;
		height: 0.68rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.28rem, #f5a623 0.28rem 0.56rem);
		box-shadow: 0 0.12rem 0 rgba(90, 40, 20, 0.25);
	}

	.tm-panel {
		position: relative;
		z-index: 3;
		margin: auto 0.95rem 0.95rem;
		padding: 0.62rem 0.7rem 0.72rem;
		border-radius: 1rem;
		border: 2px dashed #b98a56;
		background:
			repeating-linear-gradient(0deg, rgba(190, 150, 95, 0.09) 0 1px, transparent 1px 14px),
			linear-gradient(180deg, rgba(255, 251, 240, 0.96), rgba(255, 244, 224, 0.94));
		box-shadow:
			0 0.38rem 0 rgba(120, 80, 40, 0.35),
			0 0.8rem 1.2rem rgba(60, 32, 8, 0.3),
			inset 0 0 0 2px rgba(255, 255, 255, 0.55);
	}

	.tm-map + .tm-panel {
		margin-top: 1.05rem;
	}

	.tm-panel-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.6rem;
		padding-right: 4.6rem;
		margin-bottom: 0.42rem;
	}

	.tm-panel-title {
		font-size: 0.72rem;
		font-weight: 900;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: #9a6a38;
		white-space: nowrap;
	}

	.tm-panel-note {
		font-size: 0.64rem;
		font-weight: 700;
		color: #b08a62;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.tm-pin-tray {
		position: absolute;
		z-index: 6;
		top: -1.62rem;
		right: 0.9rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.05rem;
		pointer-events: none;
	}

	.tm-pin {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.35rem;
		height: 3.35rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 30%, #fff4d8, #f0d29a 58%, #d9a862);
		border: 2px solid #b07d3a;
		box-shadow:
			0 0.22rem 0 #96682c,
			0 0.44rem 0.6rem rgba(60, 32, 8, 0.35),
			inset 0 2px 0 rgba(255, 255, 255, 0.65);
		cursor: grab;
		touch-action: none;
		pointer-events: auto;
		animation: tm-pin-bob 2.4s ease-in-out infinite;
	}

	.tm-pin-tray.in-use .tm-pin {
		opacity: 0.4;
		animation: none;
	}

	.tm-pin-hint {
		font-size: 0.52rem;
		font-weight: 900;
		letter-spacing: 0.09em;
		color: #fff3d6;
		background: rgba(110, 64, 22, 0.85);
		padding: 0.06rem 0.34rem;
		border-radius: 999px;
		white-space: nowrap;
	}

	.tm-pin-head,
	.tm-ghost-pin .tm-pin-head {
		position: relative;
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 28%, #fff6dc, #f5a623 46%, #d2573f 100%);
		border: 2px solid #a9432e;
		box-shadow:
			inset 0.14rem 0.18rem 0 rgba(255, 250, 230, 0.7),
			0 0.12rem 0.2rem rgba(70, 30, 10, 0.35);
		z-index: 2;
	}

	.tm-pin-needle,
	.tm-ghost-pin .tm-pin-needle {
		position: absolute;
		left: 50%;
		top: 62%;
		width: 0.24rem;
		height: 1.25rem;
		transform: translateX(-50%) rotate(24deg);
		transform-origin: top center;
		border-radius: 0.14rem;
		background: linear-gradient(180deg, #e8e2d6, #8e8577);
		box-shadow: 0 0.1rem 0.16rem rgba(40, 25, 10, 0.3);
	}

	.tm-ghost {
		transform: translate(-50%, -72%) rotate(-12deg);
	}

	.tm-ghost-pin {
		position: relative;
		display: grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
	}

	.tm-ghost-pin .tm-pin-head {
		width: 1.8rem;
		height: 1.8rem;
	}

	.tm-ghost-pin .tm-pin-needle {
		height: 1.6rem;
		width: 0.28rem;
	}

	.tm-options {
		gap: 0.7rem;
		padding: 0.15rem 0.15rem 0.05rem;
	}

	.tm-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		padding: 0.46rem 0.42rem 0.4rem;
		border-radius: 0.85rem;
		border: 2px solid #ecd6b4;
		background: linear-gradient(180deg, #fffdf8, #fff4e0);
		box-shadow:
			0 0.28rem 0 #d9b98c,
			0 0.55rem 0.85rem rgba(96, 62, 28, 0.26);
		transform: rotate(-1.6deg);
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			border-color 160ms ease;
	}

	.tm-card:nth-child(even) {
		transform: rotate(1.3deg);
	}

	.tm-card:hover:not(:disabled) {
		transform: translateY(-0.4rem) rotate(0deg);
		box-shadow:
			0 0.4rem 0 #d9b98c,
			0 0.95rem 1.2rem rgba(96, 62, 28, 0.34);
		z-index: 3;
	}

	.tm-tape {
		position: absolute;
		z-index: 3;
		top: -0.42rem;
		left: 50%;
		width: 2.5rem;
		height: 0.72rem;
		transform: translateX(-50%) rotate(-3deg);
		border-radius: 0.12rem;
		background: repeating-linear-gradient(
			45deg,
			rgba(245, 166, 35, 0.78) 0 0.3rem,
			rgba(255, 224, 160, 0.78) 0.3rem 0.6rem
		);
		box-shadow: 0 0.08rem 0.14rem rgba(90, 60, 20, 0.22);
		pointer-events: none;
	}

	.tm-tack {
		position: absolute;
		z-index: 3;
		top: -0.18rem;
		right: 0.55rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffb4a2, #e4574f 60%, #b93a34);
		box-shadow:
			0 0.14rem 0.2rem rgba(70, 20, 10, 0.35),
			inset 0 1px 0 rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}

	.tm-photo {
		width: 100%;
		aspect-ratio: 1 / 1;
		display: grid;
		place-items: center;
		border-radius: 0.5rem;
		background: radial-gradient(circle at 50% 36%, #fffef8, #f7ead2 72%, #efdcb8);
		box-shadow: inset 0 0 0 1.5px rgba(201, 154, 94, 0.5);
		overflow: hidden;
	}

	.tm-photo :global(svg) {
		width: 86%;
		height: 86%;
		display: block;
	}

	.tm-name {
		font-size: 0.88rem;
		padding: 0.16rem 0.56rem 0.2rem;
		border-radius: 999px;
		background-color: transparent;
		color: #5a3d2b;
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.tm-card.good {
		z-index: 4;
		border-color: rgb(245, 166, 35);
		box-shadow:
			0 0 0 4px rgb(245, 166, 35),
			0 0 1.2rem rgba(245, 166, 35, 0.6),
			0 0.36rem 0 #c98214,
			0 0.7rem 0.9rem rgba(96, 62, 28, 0.3);
		animation: mp-card-hop 640ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.tm-card.good .tm-name {
		background-color: rgb(245, 166, 35);
		color: rgb(255, 255, 255);
		animation: mp-label-pop 420ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	.tm-card.wrong {
		z-index: 4;
		border-color: rgb(228, 87, 79);
		box-shadow:
			0 0 0 4px rgb(228, 87, 79),
			0 0.36rem 0 #b9433c,
			0 0.7rem 0.9rem rgba(96, 42, 28, 0.3);
		animation: mp-card-wobble 560ms ease;
	}

	.tm-card.drag-over {
		z-index: 5;
		border-color: rgb(245, 166, 35);
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.85),
			0 0 1.35rem rgba(245, 166, 35, 0.65),
			0 0.4rem 0 #c98214;
		transform: translateY(-0.45rem) rotate(0deg) scale(1.05);
	}

	.tm-check {
		top: -0.7rem;
		right: -0.5rem;
	}

	/* ══ Variant B — Moonlit lantern map ════════════════════════════════════ */
	.ln-stage {
		background:
			radial-gradient(110% 80% at 50% -10%, #3c4c96 0%, #262f66 38%, #191e46 66%, #211a3d 100%),
			linear-gradient(180deg, #2c3672 0%, #151a3e 100%);
		border: 2px solid #2f3878;
		box-shadow: inset 0 0 3rem rgba(6, 8, 30, 0.6);
	}

	.ln-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
	}

	.ln-sky-glow {
		position: absolute;
		inset: 0 0 55% 0;
		background:
			radial-gradient(60% 90% at 82% 0%, rgba(255, 226, 150, 0.2), transparent 62%),
			radial-gradient(50% 80% at 12% 0%, rgba(120, 140, 255, 0.22), transparent 64%);
	}

	.ln-hill {
		position: absolute;
		bottom: -18%;
		width: 68%;
		height: 42%;
		border-radius: 50% 50% 0 0;
		background: linear-gradient(180deg, #1c2450, #141a3c);
		opacity: 0.85;
	}

	.ln-hill-1 {
		left: -16%;
	}

	.ln-hill-2 {
		right: -18%;
		width: 60%;
		height: 36%;
		background: linear-gradient(180deg, #202a5a, #161c42);
	}

	.ln-star {
		position: absolute;
		z-index: 1;
		border-radius: 50%;
		background: radial-gradient(circle, #fffbe6 0 40%, rgba(255, 236, 170, 0.35) 70%, transparent);
		box-shadow: 0 0 0.4rem rgba(255, 240, 190, 0.7);
		animation: ln-star-twinkle 2.6s ease-in-out infinite;
	}

	.ln-shoot {
		position: absolute;
		z-index: 1;
		top: 16%;
		left: 58%;
		width: 4.6rem;
		height: 0.14rem;
		border-radius: 999px;
		background: linear-gradient(90deg, transparent, #fff6d6);
		opacity: 0;
		transform: rotate(18deg);
		animation: ln-shoot 7.5s ease-in 2.5s infinite;
	}

	.ln-map {
		position: relative;
		z-index: 2;
		margin: 3.15rem 0.95rem 0;
		aspect-ratio: 640 / 300;
		border-radius: 0.85rem;
		overflow: hidden;
		box-shadow:
			0 0 0 2px rgba(160, 170, 255, 0.28),
			0 0 1.6rem rgba(255, 214, 130, 0.24),
			0 0.42rem 0 #141a3e,
			0 0.9rem 1.4rem rgba(4, 6, 24, 0.6);
	}

	.ln-map-art {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
	}

	.ln-svg-sway {
		transform-box: fill-box;
		transform-origin: 50% 92%;
		animation: mp-sway 4.2s ease-in-out infinite alternate;
	}

	.ln-svg-sway.ln-tree-2 {
		animation-delay: -1.4s;
	}

	.ln-svg-sway.ln-tree-3 {
		animation-delay: -2.6s;
	}

	.ln-svg-sway.ln-tree-4 {
		animation-delay: -0.8s;
	}

	.ln-window {
		animation: ln-window-glow 3.2s ease-in-out infinite;
	}

	.ln-house:nth-of-type(2n) .ln-window {
		animation-delay: -1.2s;
	}

	.ln-river-shimmer {
		animation: mp-dash-flow 6.5s linear infinite;
	}

	.ln-moon-glow {
		position: absolute;
		z-index: 3;
		top: 2%;
		right: 5.2%;
		width: 5.6rem;
		height: 5.6rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 234, 170, 0.55),
			rgba(255, 226, 150, 0.16) 52%,
			transparent 72%
		);
		pointer-events: none;
		animation: ln-moon-pulse 3.6s ease-in-out infinite;
	}

	.ln-fold {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 1.3rem;
		z-index: 3;
		pointer-events: none;
		background: linear-gradient(
			90deg,
			transparent,
			rgba(8, 10, 36, 0.4) 46%,
			rgba(190, 205, 255, 0.22) 54%,
			transparent
		);
	}

	.ln-fold-v1 {
		left: 33.3%;
	}

	.ln-fold-v2 {
		left: 66.6%;
	}

	.ln-bunny {
		position: absolute;
		z-index: 5;
		top: 0.5rem;
		left: 0.65rem;
		width: 4.9rem;
		height: 4.9rem;
		filter: drop-shadow(0 0 0.6rem rgba(255, 214, 130, 0.45));
	}

	.ln-cap {
		position: absolute;
		z-index: 2;
		top: 18%;
		left: 52%;
		width: 2.1rem;
		height: 1.9rem;
		pointer-events: none;
	}

	.ln-cap::before {
		content: '';
		position: absolute;
		left: 0;
		top: 0;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 0.3rem 92% 0.3rem 92%;
		background: linear-gradient(150deg, #6a76e0, #2f388a 72%);
		border: 1.5px solid #9aa6ff;
		box-shadow: inset -0.2rem -0.2rem 0 rgba(10, 14, 50, 0.35);
		transform: rotate(24deg);
	}

	.ln-cap::after {
		content: '';
		position: absolute;
		right: 0.05rem;
		top: 0.72rem;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff6d6, #ffd66e 60%, #d9a23a);
		box-shadow: 0 0 0.3rem rgba(255, 220, 130, 0.8);
	}

	.ln-scarf {
		position: absolute;
		z-index: 2;
		bottom: 2%;
		left: 50%;
		width: 58%;
		height: 0.66rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #4a55b8 0 0.3rem, #ffd66e 0.3rem 0.6rem);
		box-shadow: 0 0.12rem 0 rgba(8, 10, 34, 0.45);
	}

	.ln-bulbs {
		position: absolute;
		z-index: 5;
		left: 1.5%;
		right: 1.5%;
		top: -0.5rem;
		height: 1.9rem;
		pointer-events: none;
	}

	.ln-wire {
		position: absolute;
		left: 0;
		top: 0;
		width: 100%;
		height: 1.2rem;
	}

	.ln-bulb {
		position: absolute;
		width: 0.5rem;
		height: 0.62rem;
		margin-left: -0.25rem;
		border-radius: 50% 50% 46% 46%;
		background: radial-gradient(circle at 40% 32%, #fffbe6, #ffd66e 55%, #e8a53a);
		box-shadow:
			0 0 0.45rem rgba(255, 214, 130, 0.9),
			0 0 0.9rem rgba(255, 200, 110, 0.45);
		animation: ln-bulb-glow 2.2s ease-in-out infinite;
	}

	.ln-firefly {
		position: absolute;
		z-index: 4;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fffbe0, #ffe27a 55%, transparent 75%);
		box-shadow: 0 0 0.5rem rgba(255, 226, 122, 0.9);
		pointer-events: none;
		animation: ln-firefly-drift 6s ease-in-out infinite alternate;
	}

	.ln-firefly-1 {
		top: 34%;
		left: 16%;
	}

	.ln-firefly-2 {
		top: 62%;
		right: 12%;
		animation-delay: -2.4s;
		animation-duration: 7.4s;
	}

	.ln-firefly-3 {
		top: 76%;
		left: 34%;
		animation-delay: -4.1s;
		animation-duration: 5.2s;
	}

	.ln-compass {
		right: 0.7rem;
		bottom: 0.65rem;
		width: 2.8rem;
		height: 2.8rem;
	}

	.pb-compass {
		right: 0.55rem;
		bottom: 0.5rem;
		width: 2.6rem;
		height: 2.6rem;
	}

	.pb-compass .mp-compass-face {
		fill: #fffdf6;
		stroke: #e0b878;
	}

	.pb-compass .mp-compass-ring {
		fill: none;
		stroke: #e6cda6;
		stroke-width: 1.2;
		stroke-dasharray: 2 3;
	}

	.pb-compass .mp-compass-n {
		fill: #e4574f;
	}

	.pb-compass .mp-compass-s {
		fill: #e0b878;
	}

	.pb-compass .mp-compass-e,
	.pb-compass .mp-compass-w {
		fill: #9fd3b4;
	}

	.pb-compass .mp-compass-hub {
		fill: #fffdf6;
		stroke: #e0b878;
		stroke-width: 2;
	}

	.pb-compass .mp-cardinal {
		color: #8a4a34;
	}

	.ln-panel {
		position: relative;
		z-index: 3;
		margin: auto 0.95rem 0.95rem;
		padding: 0.95rem 0.7rem 0.72rem;
		border-radius: 1rem;
		border: 1.5px solid rgba(201, 162, 94, 0.6);
		background:
			radial-gradient(90% 120% at 50% 0%, rgba(255, 214, 130, 0.18), transparent 60%),
			linear-gradient(180deg, #1c2350, #141a3e);
		box-shadow:
			0 0.4rem 0 #0e1332,
			0 0.8rem 1.3rem rgba(4, 6, 24, 0.55),
			inset 0 1px 0 rgba(190, 200, 255, 0.18);
	}

	.ln-map + .ln-panel {
		margin-top: 0.95rem;
	}

	.ln-rail {
		position: absolute;
		top: 0.34rem;
		left: 3%;
		right: 3%;
		height: 0.42rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #f0d08e, #c9a25e 55%, #8a6228);
		box-shadow:
			0 0.14rem 0 rgba(8, 10, 34, 0.7),
			0 0.3rem 0.5rem rgba(4, 6, 24, 0.5);
	}

	.ln-options {
		gap: 0.7rem;
		padding: 0.25rem 0.15rem 0.05rem;
	}

	.ln-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		padding: 0.75rem 0.36rem 0.4rem;
		border-radius: 1rem;
		border: 2px solid #3a478c;
		background: linear-gradient(180deg, #2c3672, #1f2757);
		box-shadow:
			0 0.3rem 0 #10163a,
			0 0.6rem 0.9rem rgba(4, 6, 24, 0.5),
			inset 0 1px 0 rgba(170, 184, 255, 0.24);
		transform-origin: 50% 0%;
		touch-action: none;
		transition:
			transform 170ms ease,
			box-shadow 170ms ease,
			border-color 170ms ease;
	}

	.ln-card:hover:not(:disabled):not(.lifting) {
		transform: translateY(-0.2rem) rotate(1.4deg);
		border-color: #6a78d8;
		box-shadow:
			0 0.34rem 0 #10163a,
			0 0.85rem 1.1rem rgba(4, 6, 24, 0.55),
			0 0 0.9rem rgba(255, 214, 130, 0.3);
	}

	.ln-card:nth-child(even):hover:not(:disabled):not(.lifting) {
		transform: translateY(-0.2rem) rotate(-1.4deg);
	}

	.ln-clip {
		position: absolute;
		z-index: 4;
		top: -0.62rem;
		left: 50%;
		width: 1.75rem;
		height: 1.2rem;
		transform: translateX(-50%);
		border-radius: 0.36rem 0.36rem 0.24rem 0.24rem;
		background: linear-gradient(180deg, #fff0b8, #e0b25c 48%, #9a6d28);
		border: 1.5px solid #7e5a20;
		box-shadow:
			0 0.16rem 0 rgba(10, 10, 30, 0.6),
			inset 0 1px 0 rgba(255, 255, 255, 0.7);
		pointer-events: none;
	}

	.ln-clip i {
		position: absolute;
		left: 50%;
		top: 0.24rem;
		width: 0.82rem;
		height: 0.34rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #5c4418;
		box-shadow: inset 0 1px 0 rgba(255, 240, 200, 0.35);
	}

	.ln-pane {
		position: relative;
		width: 100%;
		aspect-ratio: 1 / 1;
		display: grid;
		place-items: center;
		border-radius: 0.72rem;
		border: 2px solid #d9b06a;
		background: radial-gradient(
			circle at 50% 40%,
			#ffe9ad 0%,
			#e8b45c 36%,
			#8a5a2a 70%,
			#3a2716 100%
		);
		box-shadow:
			inset 0 0 0 0.2rem rgba(24, 30, 70, 0.6),
			inset 0 0 1rem rgba(255, 208, 120, 0.55);
		overflow: hidden;
	}

	.ln-pane-glow {
		position: absolute;
		inset: 12%;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 236, 170, 0.85), transparent 68%);
		filter: blur(2px);
		animation: ln-pane-glow 3.4s ease-in-out infinite;
		pointer-events: none;
	}

	.ln-photo {
		position: relative;
		z-index: 1;
		width: 80%;
		height: 80%;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: radial-gradient(circle at 50% 34%, #fffdf4, #fff0cc 68%, #f6d896);
		box-shadow:
			0 0 0 2px rgba(255, 244, 210, 0.7),
			0 0 0.85rem rgba(255, 214, 130, 0.75);
		overflow: hidden;
	}

	.ln-photo :global(svg) {
		width: 84%;
		height: 84%;
		display: block;
	}

	.ln-plate {
		font-size: 0.88rem;
		padding: 0.14rem 0.56rem 0.18rem;
		border-radius: 999px;
		border: 1px solid transparent;
		background-color: transparent;
		color: #ffe6ad;
		transition:
			background-color 180ms ease,
			color 180ms ease,
			border-color 180ms ease;
	}

	.ln-card.over {
		z-index: 5;
		border-color: rgb(245, 166, 35);
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.9),
			0 0 1.4rem rgba(255, 214, 130, 0.7),
			0 0.3rem 0 #10163a;
	}

	.ln-card.over .ln-clip {
		background: linear-gradient(180deg, #fff6d0, #ffc94a 50%, #c98a1c);
	}

	.ln-card.lifting {
		z-index: 7;
		transform: translateY(calc(var(--lift, 0px) * -1)) rotate(0deg);
		border-color: #f5c56a;
		transition: none;
	}

	.ln-card.good {
		z-index: 4;
		border-color: rgb(245, 166, 35);
		box-shadow:
			0 0 0 4px rgb(245, 166, 35),
			0 0 1.4rem rgba(245, 166, 35, 0.7),
			0 0.34rem 0 #c98214,
			0 0.7rem 0.9rem rgba(4, 6, 24, 0.5);
		animation: mp-lantern-swing 680ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.ln-card.good .ln-pane {
		border-color: #fff0b8;
		box-shadow:
			inset 0 0 0 0.2rem rgba(24, 30, 70, 0.4),
			inset 0 0 1.3rem rgba(255, 236, 170, 0.9),
			0 0 1rem rgba(255, 220, 130, 0.8);
	}

	.ln-card.good .ln-plate {
		background-color: rgb(245, 166, 35);
		border-color: rgb(245, 166, 35);
		color: rgb(255, 255, 255);
		animation: mp-label-pop 420ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	.ln-card.wrong {
		z-index: 4;
		border-color: rgb(228, 87, 79);
		box-shadow:
			0 0 0 4px rgb(228, 87, 79),
			0 0.34rem 0 #8e2c27,
			0 0.7rem 0.9rem rgba(4, 6, 24, 0.5);
		animation: mp-lantern-wobble 600ms ease;
	}

	.ln-card.wrong .ln-pane {
		border-color: rgb(228, 87, 79);
	}

	.ln-check {
		top: -0.75rem;
		right: -0.45rem;
	}

	/* ══ Variant C — Storybook pop-up map ═══════════════════════════════════ */
	.pb-stage {
		background:
			radial-gradient(95% 70% at 50% 0%, rgba(255, 250, 232, 0.95), transparent 62%),
			linear-gradient(180deg, #c9e7f8 0%, #e4f3fb 46%, #f6ecd6 100%);
		border: 2px solid #ecd3a8;
		box-shadow: inset 0 0 2rem rgba(90, 120, 150, 0.14);
	}

	.pb-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
	}

	.pb-sky-glow {
		position: absolute;
		inset: 0 0 45% 0;
		background: radial-gradient(60% 90% at 88% 0%, rgba(255, 236, 170, 0.75), transparent 62%);
	}

	.pb-sun {
		position: absolute;
		top: 1rem;
		right: 1.1rem;
		filter: drop-shadow(0 0.18rem 0.3rem rgba(150, 100, 30, 0.3));
	}

	.pb-cloud {
		position: absolute;
		height: 1.3rem;
		border-radius: 999px;
		background: #fffdf8;
		box-shadow: 0 0.25rem 0.5rem rgba(90, 130, 165, 0.18);
		opacity: 0.92;
		animation: pb-cloud-drift 16s ease-in-out infinite alternate;
	}

	.pb-cloud::before,
	.pb-cloud::after {
		content: '';
		position: absolute;
		bottom: 30%;
		border-radius: 50%;
		background: #fffdf8;
	}

	.pb-cloud::before {
		left: 18%;
		width: 1.6rem;
		height: 1.6rem;
	}

	.pb-cloud::after {
		left: 46%;
		width: 2rem;
		height: 2rem;
	}

	.pb-cloud-1 {
		top: 1.4rem;
		left: 6%;
		width: 4.2rem;
	}

	.pb-cloud-2 {
		top: 2.6rem;
		left: 38%;
		width: 3.2rem;
		height: 1rem;
		opacity: 0.8;
		animation-delay: -5s;
		animation-duration: 19s;
	}

	.pb-cloud-3 {
		top: 0.7rem;
		left: 62%;
		width: 3.6rem;
		height: 1.05rem;
		opacity: 0.75;
		animation-delay: -9s;
		animation-duration: 22s;
	}

	.pb-cloud-hill {
		position: absolute;
		bottom: 14%;
		width: 54%;
		height: 26%;
		border-radius: 50% 50% 0 0;
		background: linear-gradient(180deg, #bfe3b0, #a4d69a);
		opacity: 0.7;
	}

	.pb-cloud-hill-1 {
		left: -14%;
	}

	.pb-cloud-hill-2 {
		right: -16%;
		background: linear-gradient(180deg, #b0dcae, #97cf98);
	}

	.pb-book {
		position: relative;
		z-index: 3;
		margin: 2.9rem 0.95rem 1.15rem;
		padding: 0.62rem 0.65rem 0.7rem;
		border-radius: 0.9rem 0.9rem 1.15rem 1.15rem;
		background: linear-gradient(180deg, #f6e3bf, #e6cda0);
		box-shadow:
			0 0.85rem 0 #c19b64,
			0 1.1rem 1.5rem rgba(70, 90, 110, 0.32),
			inset 0 0 0 2px rgba(255, 255, 255, 0.45);
	}

	.pb-book::before {
		content: '';
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		bottom: -0.5rem;
		height: 0.55rem;
		border-radius: 0 0 0.9rem 0.9rem;
		background: repeating-linear-gradient(180deg, #fffaf0 0 2px, #e6d3b0 2px 4px);
		box-shadow: 0 0.2rem 0.4rem rgba(70, 50, 25, 0.28);
		z-index: -1;
	}

	.pb-page {
		position: relative;
		border-radius: 0.55rem;
		background: #fdf9ef;
		box-shadow:
			inset 0 0 0 1.5px rgba(201, 170, 120, 0.45),
			0 0.2rem 0.5rem rgba(90, 60, 25, 0.2);
		overflow: hidden;
	}

	.pb-page::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		bottom: 0;
		width: 1.1rem;
		transform: translateX(-50%);
		background: linear-gradient(
			90deg,
			transparent,
			rgba(120, 90, 50, 0.16),
			rgba(120, 90, 50, 0.03) 50%,
			rgba(120, 90, 50, 0.16),
			transparent
		);
		pointer-events: none;
		z-index: 4;
	}

	.pb-ribbon {
		position: absolute;
		z-index: 6;
		top: -0.35rem;
		right: 1.5rem;
		width: 0.95rem;
		height: 3.4rem;
		background: linear-gradient(180deg, #f0786c, #d9544b);
		box-shadow: 0 0.12rem 0.2rem rgba(90, 30, 20, 0.3);
		clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%);
		transform-origin: 50% 0%;
		animation: pb-ribbon-sway 3.8s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.pb-map {
		position: relative;
		aspect-ratio: 640 / 300;
		overflow: hidden;
		background: #e9f6e2;
	}

	.pb-map-art {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
	}

	.pb-svg-sway {
		transform-box: fill-box;
		transform-origin: 50% 92%;
		animation: mp-sway 3.6s ease-in-out infinite alternate;
	}

	.pb-svg-sway.pb-tree-2 {
		animation-delay: -1.2s;
	}

	.pb-svg-sway.pb-tree-3 {
		animation-delay: -2.4s;
	}

	.pb-svg-sway.pb-tree-4 {
		animation-delay: -0.6s;
	}

	.pb-river-wave {
		animation: mp-dash-flow 5.8s linear infinite;
	}

	.pb-route {
		animation: pb-route-move 3.2s linear infinite;
	}

	.pb-bunny {
		position: absolute;
		z-index: 5;
		top: 0.45rem;
		left: 0.65rem;
		width: 4.7rem;
		height: 4.7rem;
		filter: drop-shadow(0 0.24rem 0.3rem rgba(50, 90, 70, 0.32));
	}

	.pb-bow {
		position: absolute;
		z-index: 2;
		bottom: 4%;
		left: 50%;
		width: 1.8rem;
		height: 1.05rem;
		transform: translateX(-50%);
		background: radial-gradient(circle at 50% 50%, #f5a623 0 26%, transparent 30%);
		pointer-events: none;
	}

	.pb-bow::before,
	.pb-bow::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.86rem;
		height: 1.05rem;
		background: linear-gradient(180deg, #f0786c, #d9544b);
		border-radius: 0.2rem;
		box-shadow: 0 0.1rem 0 rgba(120, 40, 30, 0.3);
	}

	.pb-bow::before {
		left: 0;
		clip-path: polygon(100% 50%, 0 0, 0 100%);
	}

	.pb-bow::after {
		right: 0;
		clip-path: polygon(0 50%, 100% 0, 100% 100%);
	}

	.pb-slot {
		position: absolute;
		z-index: 6;
		top: 12%;
		right: 8%;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.22rem;
		pointer-events: auto;
	}

	.pb-slot-ring {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.6rem;
		height: 4.6rem;
		border-radius: 50%;
		border: 3px dashed #c99a5e;
		background: radial-gradient(
			circle,
			rgba(255, 250, 236, 0.92) 0 58%,
			rgba(255, 244, 220, 0.6) 60%
		);
		box-shadow:
			0 0.24rem 0.5rem rgba(90, 60, 30, 0.22),
			inset 0 0 0.8rem rgba(245, 166, 35, 0.2);
		transition:
			transform 170ms ease,
			border-color 170ms ease,
			background-color 170ms ease,
			box-shadow 170ms ease;
		animation: pb-slot-pulse 2.6s ease-in-out infinite;
	}

	.pb-slot-pin {
		position: relative;
		display: block;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50% 50% 50% 0;
		transform: rotate(-45deg);
		background: radial-gradient(circle at 40% 35%, #ffd9c9, #e4574f 55%, #b93a34);
		box-shadow:
			0 0.14rem 0.25rem rgba(90, 25, 15, 0.35),
			inset 0.14rem 0.14rem 0 rgba(255, 240, 230, 0.55);
	}

	.pb-slot-pin::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.44rem;
		height: 0.44rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: #fff6e4;
	}

	.pb-slot-label {
		padding: 0.12rem 0.56rem 0.16rem;
		border-radius: 999px;
		background: #fffdf6;
		border: 1.5px solid #e0b878;
		color: #8a5a22;
		font-size: 0.68rem;
		font-weight: 900;
		letter-spacing: 0.02em;
		white-space: nowrap;
		box-shadow: 0 0.14rem 0 rgba(160, 115, 55, 0.25);
	}

	.pb-slot.hot .pb-slot-ring {
		border-color: rgb(245, 166, 35);
		border-style: solid;
		background: radial-gradient(
			circle,
			rgba(255, 236, 190, 0.98) 0 58%,
			rgba(255, 214, 130, 0.85) 60%
		);
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.5),
			0 0 1.4rem rgba(245, 166, 35, 0.75),
			0 0.26rem 0.5rem rgba(90, 60, 30, 0.25);
		transform: scale(1.12);
	}

	.pb-slot.hot .pb-slot-label {
		background: rgb(245, 166, 35);
		border-color: rgb(245, 166, 35);
		color: rgb(255, 255, 255);
	}

	.pb-rack {
		position: relative;
		padding: 0.62rem 0.6rem 0.66rem;
		background:
			repeating-linear-gradient(0deg, rgba(190, 150, 95, 0.08) 0 1px, transparent 1px 13px),
			linear-gradient(180deg, #fffdf6, #fbf1dd);
		border-top: 2px dashed #e3c9a0;
	}

	.pb-options {
		gap: 0.65rem;
	}

	.pb-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.28rem;
		padding: 0.62rem 0.4rem 0.38rem;
		border-radius: 0.85rem;
		border: 2px solid #f0d3ae;
		background: linear-gradient(180deg, #fffefb, #fff7e8);
		box-shadow:
			0 0.26rem 0 #dbb98a,
			0 0.52rem 0.8rem rgba(110, 80, 40, 0.24);
		touch-action: none;
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			border-color 160ms ease;
	}

	.pb-card:hover:not(:disabled):not(.dragging) {
		transform: translateY(-0.35rem) rotate(-1.2deg);
		border-color: #e9a37a;
		box-shadow:
			0 0.36rem 0 #dbb98a,
			0 0.85rem 1.1rem rgba(110, 80, 40, 0.3);
		z-index: 3;
	}

	.pb-card.dragging {
		opacity: 0.32;
		transform: scale(0.96);
		border-style: dashed;
		border-color: #e4574f;
		box-shadow: none;
	}

	.pb-hole {
		position: absolute;
		top: 0.3rem;
		left: 50%;
		width: 0.62rem;
		height: 0.62rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #fdf9ef;
		box-shadow: inset 0 0.1rem 0.16rem rgba(90, 60, 25, 0.45);
		pointer-events: none;
	}

	.pb-photo {
		width: 100%;
		aspect-ratio: 1 / 1;
		display: grid;
		place-items: center;
		border-radius: 0.5rem;
		background: radial-gradient(circle at 50% 36%, #ffffff, #eef8e8 72%, #dff0d6);
		box-shadow: inset 0 0 0 1.5px rgba(132, 194, 114, 0.55);
		overflow: hidden;
	}

	.pb-photo :global(svg) {
		width: 86%;
		height: 86%;
		display: block;
	}

	.pb-tag {
		font-size: 0.88rem;
		padding: 0.16rem 0.56rem 0.2rem;
		border-radius: 999px;
		background-color: transparent;
		color: #8a4a34;
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.pb-card.good {
		z-index: 4;
		border-color: rgb(245, 166, 35);
		box-shadow:
			0 0 0 4px rgb(245, 166, 35),
			0 0 1.2rem rgba(245, 166, 35, 0.6),
			0 0.34rem 0 #c98214,
			0 0.7rem 0.9rem rgba(110, 80, 40, 0.3);
		animation: mp-pop-hop 640ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.pb-card.good .pb-tag {
		background-color: rgb(245, 166, 35);
		color: rgb(255, 255, 255);
		animation: mp-label-pop 420ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	.pb-card.wrong {
		z-index: 4;
		border-color: rgb(228, 87, 79);
		box-shadow:
			0 0 0 4px rgb(228, 87, 79),
			0 0.34rem 0 #b9433c,
			0 0.7rem 0.9rem rgba(110, 80, 40, 0.3);
		animation: mp-pop-wobble 560ms ease;
	}

	.pb-check {
		top: -0.7rem;
		right: -0.5rem;
	}

	.pb-ghost {
		transform: translate(-50%, -64%) rotate(-5deg);
	}

	.pb-ghost-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.28rem;
		width: 5.3rem;
		padding: 0.6rem 0.4rem 0.38rem;
		border-radius: 0.9rem;
		border: 2px solid rgb(245, 166, 35);
		background: linear-gradient(180deg, #fffefb, #fff3dd);
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.55),
			0 0.34rem 0 #c98214;
	}

	.pb-ghost-card .pb-tag {
		background-color: rgb(245, 166, 35);
		color: rgb(255, 255, 255);
		font-size: 0.78rem;
	}

	/* ── Switcher ─────────────────────────────────────────────────────────── */
	.proto-switcher {
		position: fixed;
		left: 50%;
		bottom: 0.7rem;
		transform: translateX(-50%);
		z-index: 80;
		display: flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.32rem 0.42rem;
		border-radius: 999px;
		background: rgba(38, 30, 27, 0.94);
		color: #fff7e8;
		border: 1px solid rgba(255, 220, 170, 0.25);
		box-shadow:
			0 0.6rem 1.4rem rgba(20, 10, 5, 0.38),
			inset 0 1px 0 rgba(255, 255, 255, 0.12);
		backdrop-filter: blur(6px);
		max-width: calc(100vw - 1rem);
	}

	.proto-switcher-arrow,
	.proto-switcher-tab {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		min-width: 2.75rem;
		min-height: 2.75rem;
		border-radius: 999px;
		border: none;
		background: rgba(255, 255, 255, 0.08);
		color: #fff7e8;
		font: inherit;
		font-weight: 800;
		font-size: 1rem;
		cursor: pointer;
		transition:
			background-color 140ms ease,
			color 140ms ease;
	}

	.proto-switcher-arrow:hover,
	.proto-switcher-tab:hover {
		background: rgba(255, 255, 255, 0.2);
	}

	.proto-switcher-tab.active {
		background: #f5a623;
		color: #3a2410;
		box-shadow: 0 0.15rem 0 #b97112;
	}

	.proto-switcher-label {
		padding: 0 0.45rem;
		font-size: 0.8rem;
		white-space: nowrap;
		max-width: 15rem;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.proto-switcher-tabs {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
	}

	.proto-switcher-label strong {
		display: inline-block;
		margin-right: 0.25rem;
		color: #ffc35c;
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes mp-sway {
		0% {
			transform: rotate(-3.4deg);
		}
		100% {
			transform: rotate(3.4deg);
		}
	}

	@keyframes mp-dash-flow {
		0% {
			stroke-dashoffset: 0;
		}
		100% {
			stroke-dashoffset: -64;
		}
	}

	@keyframes mp-card-hop {
		0% {
			transform: translateY(0) rotate(0) scale(1);
		}
		35% {
			transform: translateY(-0.6rem) rotate(-1.5deg) scale(1.07);
		}
		65% {
			transform: translateY(0.08rem) rotate(0.8deg) scale(0.99);
		}
		100% {
			transform: translateY(0) rotate(0) scale(1);
		}
	}

	@keyframes mp-card-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.36rem) rotate(-2.4deg);
		}
		40% {
			transform: translateX(0.36rem) rotate(2.4deg);
		}
		60% {
			transform: translateX(-0.26rem) rotate(-1.5deg);
		}
		80% {
			transform: translateX(0.2rem) rotate(1deg);
		}
	}

	@keyframes mp-lantern-swing {
		0% {
			transform: translateY(0) rotate(0);
		}
		25% {
			transform: translateY(-0.5rem) rotate(-5deg);
		}
		50% {
			transform: translateY(-0.12rem) rotate(4.5deg);
		}
		75% {
			transform: translateY(-0.3rem) rotate(-2.4deg);
		}
		100% {
			transform: translateY(0) rotate(0);
		}
	}

	@keyframes mp-lantern-wobble {
		0%,
		100% {
			transform: rotate(0);
		}
		20% {
			transform: rotate(-4.5deg) translateX(-0.2rem);
		}
		45% {
			transform: rotate(4deg) translateX(0.2rem);
		}
		70% {
			transform: rotate(-2.4deg);
		}
		85% {
			transform: rotate(1.4deg);
		}
	}

	@keyframes mp-pop-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.65rem) scale(1.08) rotate(-1.6deg);
		}
		65% {
			transform: translateY(0.1rem) scale(0.98) rotate(0.8deg);
		}
		100% {
			transform: translateY(0) scale(1) rotate(0);
		}
	}

	@keyframes mp-pop-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.36rem) rotate(-2deg) scale(0.98);
		}
		45% {
			transform: translateX(0.36rem) rotate(2deg);
		}
		70% {
			transform: translateX(-0.2rem) rotate(-1deg);
		}
	}

	@keyframes mp-label-pop {
		0% {
			transform: scale(0.6);
			opacity: 0;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes mp-check-pop {
		0% {
			transform: scale(0) rotate(-30deg);
		}
		100% {
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes mp-spark-fly {
		0% {
			opacity: 1;
			transform: translate(0, 0) scale(0.4) rotate(0deg);
		}
		70% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(1.05) rotate(var(--rot));
		}
	}

	@keyframes mp-bunny-hop {
		0% {
			transform: translateY(0) rotate(0);
		}
		30% {
			transform: translateY(-1.1rem) rotate(-4deg) scale(1.04);
		}
		55% {
			transform: translateY(0.12rem) rotate(2deg) scale(0.98);
		}
		75% {
			transform: translateY(-0.35rem) rotate(-1deg);
		}
		100% {
			transform: translateY(0) rotate(0);
		}
	}

	@keyframes mp-done-pop {
		0% {
			transform: scale(0.72);
			opacity: 0;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes mp-star-pop {
		0% {
			transform: scale(0) rotate(-30deg);
			opacity: 0;
		}
		100% {
			transform: scale(1) rotate(0deg);
			opacity: 1;
		}
	}

	@keyframes mp-ghost-bob {
		0% {
			transform: translate(-50%, -62%) rotate(-6deg);
		}
		100% {
			transform: translate(-50%, -70%) rotate(-12deg);
		}
	}

	@keyframes tm-beam-breathe {
		0%,
		100% {
			opacity: 0.55;
		}
		50% {
			opacity: 0.95;
		}
	}

	@keyframes tm-cloud-drift {
		0% {
			transform: translateX(0);
		}
		100% {
			transform: translateX(120%);
		}
	}

	@keyframes tm-pin-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-4deg);
		}
		50% {
			transform: translateY(-0.22rem) rotate(4deg);
		}
	}

	@keyframes ln-star-twinkle {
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

	@keyframes ln-shoot {
		0% {
			opacity: 0;
			transform: translate(0, 0) rotate(18deg) scaleX(0.2);
		}
		4% {
			opacity: 0.9;
		}
		11% {
			opacity: 0;
			transform: translate(-7rem, 2.4rem) rotate(18deg) scaleX(1);
		}
		100% {
			opacity: 0;
			transform: translate(-7rem, 2.4rem) rotate(18deg) scaleX(1);
		}
	}

	@keyframes ln-window-glow {
		0%,
		100% {
			opacity: 0.72;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes ln-moon-pulse {
		0%,
		100% {
			opacity: 0.6;
			transform: scale(0.94);
		}
		50% {
			opacity: 1;
			transform: scale(1.06);
		}
	}

	@keyframes ln-bulb-glow {
		0%,
		100% {
			opacity: 0.6;
			transform: scale(0.9);
		}
		50% {
			opacity: 1;
			transform: scale(1.1);
		}
	}

	@keyframes ln-firefly-drift {
		0% {
			transform: translate(0, 0);
			opacity: 0.35;
		}
		50% {
			opacity: 1;
		}
		100% {
			transform: translate(1.1rem, -0.9rem);
			opacity: 0.45;
		}
	}

	@keyframes ln-pane-glow {
		0%,
		100% {
			opacity: 0.55;
		}
		50% {
			opacity: 0.95;
		}
	}

	@keyframes pb-cloud-drift {
		0% {
			transform: translateX(-0.8rem);
		}
		100% {
			transform: translateX(1.4rem);
		}
	}

	@keyframes pb-ribbon-sway {
		0% {
			transform: rotate(-4deg);
		}
		100% {
			transform: rotate(4deg);
		}
	}

	@keyframes pb-route-move {
		0% {
			stroke-dashoffset: 0;
		}
		100% {
			stroke-dashoffset: -30;
		}
	}

	@keyframes pb-slot-pulse {
		0%,
		100% {
			box-shadow:
				0 0.24rem 0.5rem rgba(90, 60, 30, 0.22),
				inset 0 0 0.8rem rgba(245, 166, 35, 0.2),
				0 0 0 0 rgba(245, 166, 35, 0.35);
		}
		50% {
			box-shadow:
				0 0.24rem 0.5rem rgba(90, 60, 30, 0.22),
				inset 0 0 0.8rem rgba(245, 166, 35, 0.32),
				0 0 0 0.42rem rgba(245, 166, 35, 0.12);
		}
	}

	/* ── Mobile 390×844 ───────────────────────────────────────────────────── */
	@media (max-width: 720px) {
		.mp-page {
			padding: 0.4rem 0.55rem 0.4rem;
		}

		.proto-shell {
			padding-bottom: 5rem;
		}

		.proto-banner {
			padding: 0.85rem 0.9rem 0.9rem;
		}

		.proto-banner h1 {
			font-size: 1.32rem;
		}

		.proto-intro {
			font-size: 0.82rem;
		}

		.proto-fact {
			font-size: 0.68rem;
			padding: 0.16rem 0.5rem;
		}

		.proto-tabs {
			grid-template-columns: 1fr;
			gap: 0.45rem;
		}

		.proto-tab {
			min-height: 3.1rem;
			padding: 0.55rem 0.65rem;
		}

		.proto-work {
			grid-template-columns: 1fr;
			gap: 0.75rem;
		}

		.proto-state {
			position: static;
		}

		.proto-play-card {
			padding: 0.75rem 0.6rem 0.7rem;
			border-radius: 1.25rem;
		}

		.proto-title {
			font-size: 1.35rem;
		}

		.proto-sub {
			font-size: 0.78rem;
		}

		.mp-ask {
			padding: 0.34rem 0.6rem 0.42rem;
			gap: 0.12rem;
		}

		.mp-prompt {
			font-size: 1.34rem;
		}

		.mp-hint {
			font-size: 0.8rem;
		}

		.mp-helper {
			font-size: 0.78rem;
			padding: 0.28rem 0.55rem;
		}

		.mp-feedback {
			font-size: 1.1rem;
			min-height: 1.6rem;
		}

		.mp-done {
			min-height: 18rem;
		}

		.mp-howto {
			top: 0.38rem;
			max-width: 94%;
			padding: 0.16rem 0.5rem 0.18rem;
			font-size: 0.6rem;
		}

		.mp-option {
			min-height: 44px;
		}

		.mp-spark {
			width: 0.42rem;
			height: 0.42rem;
			margin: -0.21rem 0 0 -0.21rem;
		}

		.mp-check {
			width: 1.4rem;
			height: 1.4rem;
			font-size: 0.78rem;
			top: -0.45rem;
			right: -0.32rem;
		}

		.mp-word {
			font-size: 0.66rem;
			padding: 0.12rem 0.28rem 0.16rem;
		}

		.mp-compass {
			width: 2.3rem;
			height: 2.3rem;
			right: 0.4rem;
			bottom: 0.4rem;
		}

		.mp-cardinal {
			font-size: 0.4rem;
		}

		.proto-done {
			margin: 0.45rem;
			padding: 0.9rem 0.7rem;
		}

		.mp-win-art {
			gap: 0.8rem;
			padding: 0.45rem 1rem;
		}

		.mp-win-cue {
			width: 3.4rem;
			height: 3.4rem;
		}

		.mp-done h2 {
			font-size: 1.45rem;
		}

		.mp-done p {
			font-size: 0.82rem;
		}

		.mp-done .mp-done-vibe {
			font-size: 0.7rem;
		}

		.mp-win-stars {
			font-size: 1.7rem;
		}

		.mp-again {
			font-size: 1rem;
			min-height: 2.9rem;
		}

		.cue-grid {
			grid-template-columns: repeat(auto-fill, minmax(5.6rem, 1fr));
			gap: 0.45rem;
		}

		.proto-switcher {
			gap: 0.2rem;
			padding: 0.26rem 0.3rem;
		}

		.proto-switcher-label {
			display: none;
		}

		.proto-switcher-arrow,
		.proto-switcher-tab {
			width: 2.75rem;
			height: 2.75rem;
		}

		.mp-options[data-count='5'] {
			gap: 0.22rem;
		}

		.mp-options[data-count='5'] .tm-card,
		.mp-options[data-count='5'] .ln-card,
		.mp-options[data-count='5'] .pb-card {
			padding-left: 0.1rem;
			padding-right: 0.1rem;
		}

		.mp-options[data-count='5'] .mp-word {
			font-size: 0.56rem;
			padding-left: 0.05rem;
			padding-right: 0.05rem;
			letter-spacing: -0.02em;
		}

		/* A mobile */
		.tm-map {
			margin: 2.65rem 0.5rem 0;
			aspect-ratio: 16 / 10;
		}

		.tm-bunny {
			top: 0.25rem;
			left: 0.4rem;
			width: 3.5rem;
			height: 3.5rem;
		}

		.tm-hat {
			width: 76%;
			height: 1rem;
		}

		.tm-hat::before {
			height: 0.52rem;
		}

		.tm-hat::after {
			height: 0.32rem;
		}

		.tm-scarf {
			height: 0.5rem;
		}

		.tm-sun {
			top: 1.9rem;
			right: 0.5rem;
			width: 1.6rem !important;
			height: 1.6rem !important;
		}

		.tm-panel {
			margin: auto 0.5rem 0.55rem;
			padding: 0.5rem 0.4rem 0.55rem;
			border-radius: 0.85rem;
		}

		.tm-map + .tm-panel {
			margin-top: 1rem;
		}

		.tm-panel-head {
			padding-right: 3.5rem;
			margin-bottom: 0.3rem;
		}

		.tm-panel-title {
			font-size: 0.62rem;
		}

		.tm-panel-note {
			font-size: 0.54rem;
		}

		.tm-pin-tray {
			top: -1.3rem;
			right: 0.5rem;
		}

		.tm-pin {
			width: 2.75rem;
			height: 2.75rem;
		}

		.tm-pin-head {
			width: 1.15rem;
			height: 1.15rem;
		}

		.tm-pin-needle {
			height: 0.95rem;
		}

		.tm-pin-hint {
			font-size: 0.44rem;
			padding: 0.04rem 0.24rem;
		}

		.tm-options {
			gap: 0.34rem;
			padding: 0.1rem 0.05rem 0.02rem;
		}

		.tm-card {
			gap: 0.18rem;
			padding: 0.3rem 0.2rem 0.24rem;
			border-radius: 0.68rem;
			border-width: 1.5px;
			box-shadow:
				0 0.2rem 0 #d9b98c,
				0 0.4rem 0.6rem rgba(96, 62, 28, 0.24);
		}

		.tm-tape {
			width: 1.7rem;
			height: 0.5rem;
			top: -0.3rem;
		}

		.tm-tack {
			width: 0.5rem;
			height: 0.5rem;
			top: -0.12rem;
			right: 0.3rem;
		}

		.tm-name {
			font-size: 0.62rem;
			padding: 0.08rem 0.24rem 0.12rem;
		}

		/* B mobile */
		.ln-map {
			margin: 2.75rem 0.5rem 0;
			aspect-ratio: 16 / 10;
		}

		.ln-bunny {
			top: 0.25rem;
			left: 0.4rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.ln-cap {
			width: 1.5rem;
			height: 1.35rem;
		}

		.ln-cap::before {
			width: 1.1rem;
			height: 1.1rem;
		}

		.ln-cap::after {
			width: 0.44rem;
			height: 0.44rem;
			top: 0.52rem;
		}

		.ln-scarf {
			height: 0.48rem;
		}

		.ln-bulb {
			width: 0.4rem;
			height: 0.5rem;
		}

		.ln-bulbs {
			top: -0.4rem;
		}

		.ln-firefly {
			width: 0.26rem;
			height: 0.26rem;
		}

		.ln-panel {
			margin: auto 0.5rem 0.55rem;
			padding: 0.85rem 0.4rem 0.55rem;
			border-radius: 0.85rem;
		}

		.ln-map + .ln-panel {
			margin-top: 0.85rem;
		}

		.ln-rail {
			top: 0.3rem;
			height: 0.34rem;
		}

		.ln-options {
			gap: 0.34rem;
			padding: 0.12rem 0.05rem 0.02rem;
		}

		.ln-card {
			gap: 0.18rem;
			padding: 0.62rem 0.18rem 0.24rem;
			border-radius: 0.75rem;
			border-width: 1.5px;
			box-shadow:
				0 0.2rem 0 #10163a,
				0 0.42rem 0.65rem rgba(4, 6, 24, 0.5);
		}

		.ln-clip {
			width: 1.25rem;
			height: 0.88rem;
			top: -0.46rem;
		}

		.ln-clip i {
			width: 0.6rem;
			height: 0.24rem;
			top: 0.16rem;
		}

		.ln-photo {
			width: 84%;
			height: 84%;
		}

		.ln-plate {
			font-size: 0.62rem;
			padding: 0.08rem 0.24rem 0.12rem;
		}

		/* C mobile */
		.pb-sun {
			top: 0.7rem;
			right: 0.6rem;
			width: 1.6rem !important;
			height: 1.6rem !important;
		}

		.pb-cloud-1 {
			top: 1.1rem;
			width: 3rem;
			height: 1rem;
		}

		.pb-cloud-2 {
			top: 2rem;
			width: 2.4rem;
			height: 0.8rem;
		}

		.pb-cloud-3 {
			top: 0.7rem;
			left: 56%;
			width: 2.6rem;
			height: 0.8rem;
		}

		.pb-book {
			margin: 2.75rem 0.5rem 0.95rem;
			padding: 0.4rem 0.4rem 0.46rem;
			border-radius: 0.75rem 0.75rem 0.95rem 0.95rem;
			box-shadow:
				0 0.6rem 0 #c19b64,
				0 0.85rem 1.15rem rgba(70, 90, 110, 0.3),
				inset 0 0 0 2px rgba(255, 255, 255, 0.45);
		}

		.pb-map {
			aspect-ratio: 16 / 10;
		}

		.pb-bunny {
			top: 0.2rem;
			left: 0.35rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.pb-bow {
			width: 1.3rem;
			height: 0.78rem;
		}

		.pb-bow::before,
		.pb-bow::after {
			width: 0.62rem;
			height: 0.78rem;
		}

		.pb-slot {
			top: 8%;
			right: 5%;
			gap: 0.12rem;
		}

		.pb-slot-ring {
			width: 3.4rem;
			height: 3.4rem;
			border-width: 2.5px;
		}

		.pb-slot-pin {
			width: 1.1rem;
			height: 1.1rem;
		}

		.pb-slot-label {
			font-size: 0.56rem;
			padding: 0.08rem 0.4rem 0.12rem;
		}

		.pb-ribbon {
			right: 0.9rem;
			width: 0.7rem;
			height: 2.6rem;
		}

		.pb-rack {
			padding: 0.42rem 0.32rem 0.46rem;
		}

		.pb-options {
			gap: 0.32rem;
		}

		.pb-card {
			gap: 0.18rem;
			padding: 0.44rem 0.16rem 0.22rem;
			border-radius: 0.68rem;
			border-width: 1.5px;
			box-shadow:
				0 0.2rem 0 #dbb98a,
				0 0.4rem 0.6rem rgba(110, 80, 40, 0.24);
		}

		.pb-hole {
			width: 0.44rem;
			height: 0.44rem;
			top: 0.2rem;
		}

		.pb-tag {
			font-size: 0.62rem;
			padding: 0.08rem 0.24rem 0.12rem;
		}

		.pb-ghost-card {
			width: 4.5rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.mp-page :global(.idle-bob),
		.mp-page :global(.idle-sway),
		.mp-page :global(.lumi-sun-rays),
		.mp-page :global(.lumi-sun) {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.mp-page *,
		.mp-page *::before,
		.mp-page *::after,
		.proto-switcher *,
		.proto-switcher *::before,
		.proto-switcher *::after {
			animation: none !important;
			transition-duration: 0s !important;
			transition-delay: 0s !important;
			scroll-behavior: auto !important;
		}

		.mp-page .mp-burst {
			display: none !important;
		}

		.mp-page .mp-ghost {
			animation: none !important;
		}

		.mp-page .pb-slot-ring {
			transform: none !important;
		}
	}
</style>
