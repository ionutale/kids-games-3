<script lang="ts">
	/**
	 * Map places — Sunlit atlas desk.
	 * A warm honey/oak morning desk with a folded illustrated town map (river
	 * shimmer, winding roads, bridge, park trees, houses, dotted trail, compass
	 * rose, sunbeams and Bunny as guide in hat and scarf) above a dashed panel
	 * of polaroid place cards. Tap the photo card that matches the prompt, or
	 * drag the brass push-pin from its tray onto a card. A right answer rings
	 * honey and green, pops a check, sends 6 sparks, hops Bunny and holds the
	 * localized "Yes!" for 1040 ms while the pip waits empty, then fills and
	 * advances. A wrong answer wobbles coral, shows "Try again!" and locks the
	 * cards for 900 ms (misses counted, no fail state). Hints arrive after 20 s
	 * idle or "? Help": stage 1 explains the cards and pin, stage 2 highlights
	 * the answer.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_PLACE_LEVEL,
		PLACE_ROUNDS,
		getPlaceLevel,
		pickRounds,
		type PlaceId,
		type PlaceRound
	} from '#lib/map-places.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import LumiSun from '#lib/components/LumiSun.svelte';
	import PlaceArt from '#lib/components/PlaceArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const DRAG_START_PX = 6;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const CARDINALS = ['N', 'E', 'S', 'W'] as const;

	interface DragState {
		startX: number;
		startY: number;
		x: number;
		y: number;
		moved: boolean;
		over: PlaceId | null;
	}

	let rounds = $state<PlaceRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: PLACE_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<PlaceId | null>(null);
	let wrongValue = $state<PlaceId | null>(null);
	let drag = $state<DragState | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;
	let suppressClickUntil = 0;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getPlaceLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/map-places', { locale }));
	const nextHref = $derived(localizeHref(`/play/map-places/${levelNumber + 1}`, { locale }));

	function labelFor(place: PlaceId): string {
		if (place === 'home') return m.map_home();
		if (place === 'school') return m.map_school();
		if (place === 'park') return m.map_park();
		if (place === 'store') return m.map_store();
		if (place === 'library') return m.map_library();
		return m.map_beach();
	}

	function clearIdleTimer(): void {
		if (idleTimer) {
			clearTimeout(idleTimer);
			idleTimer = null;
		}
	}
	function clearWrongTimer(): void {
		if (wrongTimer) {
			clearTimeout(wrongTimer);
			wrongTimer = null;
		}
	}
	function clearHoldTimer(): void {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = null;
		}
	}
	function clearRoundTimers(): void {
		clearWrongTimer();
		clearHoldTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}

	function poke(): void {
		clearIdleTimer();
		if (won) return;
		idleTimer = setTimeout(() => {
			idleTimer = null;
			if (alive && !won) idleHint = true;
		}, IDLE_MS);
	}

	function startRound(): void {
		clearRoundTimers();
		feedback = null;
		picked = null;
		wrongValue = null;
		drag = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}

	function startLevel(): void {
		if (!config) return;
		clearTimers();
		rounds = pickRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: PLACE_ROUNDS }, () => false);
		won = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		drag = null;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: PLACE_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		drag = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['map-places'].cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config && syncedLevel !== levelNumber) {
			syncedLevel = levelNumber;
			syncLevel();
		}
	});

	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		return () => query.removeEventListener('change', onChange);
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
		drag = null;
	});

	function askForHelp(): void {
		if (won || rounds === null || current === null || feedback !== null) return;
		manualHints += 1;
		poke();
	}

	function answer(place: PlaceId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		drag = null;
		poke();
		const roundAt = roundIndex;
		const last = roundAt + 1 >= rounds.length;
		if (place === current.answer) {
			clearRoundTimers();
			picked = place;
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAt ? true : done));
				feedback = null;
				picked = null;
				wrongValue = null;
				if (last) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'map-places', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
			misses += 1;
			picked = place;
			wrongValue = place;
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				picked = null;
				wrongValue = null;
			}, WRONG_MS);
		}
	}

	// ── Drag the brass push-pin from its tray onto a photo card ────────────
	function startPin(event: PointerEvent): void {
		if (
			!alive ||
			won ||
			rounds === null ||
			current === null ||
			feedback !== null ||
			event.button !== 0 ||
			event.isPrimary === false
		) {
			return;
		}
		event.preventDefault();
		suppressClickUntil = 0;
		drag = {
			startX: event.clientX,
			startY: event.clientY,
			x: event.clientX,
			y: event.clientY,
			moved: false,
			over: null
		};
	}

	function pinSource(node: HTMLElement) {
		const down = (event: PointerEvent) => startPin(event);
		node.addEventListener('pointerdown', down);
		return { destroy: () => node.removeEventListener('pointerdown', down) };
	}

	function onWindowPointerMove(event: PointerEvent): void {
		if (!drag || !alive) return;
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		const moved = drag.moved || Math.hypot(dx, dy) >= DRAG_START_PX;
		if (!moved) {
			drag = { ...drag, x: event.clientX, y: event.clientY };
			return;
		}
		const hit =
			typeof document !== 'undefined'
				? document.elementFromPoint(event.clientX, event.clientY)
				: null;
		const place = hit?.closest('[data-drop="place"]')?.getAttribute('data-option') ?? null;
		const over =
			place && current && current.options.includes(place as PlaceId) ? (place as PlaceId) : null;
		drag = { ...drag, x: event.clientX, y: event.clientY, moved: true, over };
	}

	function endDrag(cancelled: boolean): void {
		if (!drag) return;
		const finished = drag;
		drag = null;
		if (finished.moved) suppressClickUntil = performance.now() + 350;
		if (!cancelled && finished.moved && finished.over) answer(finished.over);
	}

	function onWindowPointerUp(): void {
		endDrag(false);
	}

	function onWindowPointerCancel(): void {
		endDrag(true);
	}

	function onWindowKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && drag) {
			drag = null;
			suppressClickUntil = performance.now() + 350;
		}
	}

	function tapOption(option: PlaceId): void {
		if (typeof performance !== 'undefined' && performance.now() < suppressClickUntil) return;
		answer(option);
	}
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

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.map_name()}</title>
</svelte:head>

<svelte:window
	onkeydown={onWindowKeydown}
	onpointermove={onWindowPointerMove}
	onpointerup={onWindowPointerUp}
	onpointercancel={onWindowPointerCancel}
/>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="mp-prompt">…</p>
	</div>
{:else if !unlocked}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card win">
		<div class="win-art" aria-hidden="true"><span style="font-size: 3.5rem;">🔒</span></div>
		<h2>{m.level({ n: levelNumber })} — {m.locked()}</h2>
		<p class="cheer">{m.lockedDetail({ n: levelNumber - 1 })}</p>
		<div class="actions">
			<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
		</div>
	</div>
{:else}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card mp-game">
		<div class="game-top">
			<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
			<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
		</div>

		<div class="mp-wrap" class:reduced>
			{#if won && current}
				{#key roundIndex}
					<div
						class="mp-stage tm-stage tm-done"
						class:reduced
						data-variant="A"
						data-mechanic="A"
						data-phase="done"
						data-board={roundIndex + 1}
						data-level={levelNumber}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-feedback="correct"
						data-stage={stage}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
					>
						<Confetti />
						<div class="mp-done">
							<LumiSun size="2.2rem" class="mp-done-sun" />
							<div class="mp-win-art" aria-hidden="true">
								<span class="mp-win-cue"><FruitArt fruit="apple" i={0} /></span>
								<span class="mp-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
							</div>
							<h2>{m.levelComplete()}</h2>
							<p class="cheer">{m.cheer()}</p>
							<div class="mp-win-stars" aria-hidden="true">
								<span>★</span><span>★</span><span>★</span>
							</div>
							{#if levelNumber >= MAX_PLACE_LEVEL}
								<p class="mp-finish">{m.finishGame()}</p>
							{/if}
							<div class="actions">
								{#if levelNumber < MAX_PLACE_LEVEL}
									<a class="btn mp-action" href={nextHref}>{m.nextLevel()}</a>
								{/if}
								<button class="btn secondary mp-action" type="button" onclick={startLevel}>
									{m.replay()}
								</button>
								<a class="btn back-link mp-action" href={pathHref}>{m.allLevels()}</a>
							</div>
						</div>
					</div>
				{/key}
			{:else if current}
				<div class="mp-ask">
					<div class="mp-pips" aria-hidden="true">
						{#each pips as on, index (index)}
							<span
								class="mp-pip"
								class:full={on}
								data-pip={index}
								data-full={on ? 'true' : 'false'}
							></span>
						{/each}
					</div>
					<div class="mp-ask-copy">
						<p class="mp-prompt">{m.map_prompt({ place: labelFor(current.answer) })}</p>
						<p class="mp-hint">{m.map_hint()}</p>
					</div>
				</div>
				<p class="mp-helper">{m.map_atlas_hint()}</p>

				{#key roundIndex}
					<div
						class="mp-stage tm-stage"
						class:good={correct}
						class:wrong={wrongActive}
						class:reduced
						data-variant="A"
						data-mechanic="A"
						data-phase="answer"
						data-board={roundIndex + 1}
						data-level={levelNumber}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-picked={picked ?? ''}
						data-feedback={feedback ?? ''}
						data-stage={stage}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
						data-drag-kind={drag ? 'pin' : ''}
						data-dragging={drag ? 'true' : 'false'}
						data-drag-moved={drag?.moved ? 'true' : 'false'}
						data-drag-over={drag ? (drag.over ?? '') : ''}
					>
						<div class="tm-scene" aria-hidden="true">
							<span class="tm-grain"></span>
							<span class="tm-sunbeam tm-sunbeam-1"></span>
							<span class="tm-sunbeam tm-sunbeam-2"></span>
							<LumiSun size="2.1rem" class="tm-sun" />
						</div>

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
								<circle cx="60" cy="264" r="5.5" fill="#e4574f" stroke="#fff6e2" stroke-width="2" />
								<path
									d="M366 126 l12 12 M378 126 l-12 12"
									stroke="#e4574f"
									stroke-width="3.4"
									stroke-linecap="round"
								/>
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
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
						</div>

						<div class="tm-panel" data-panel="pins">
							<span class="tm-pin-tray" class:in-use={drag?.moved}>
								<span class="tm-pin" use:pinSource data-drag-source="pin" aria-hidden="true">
									<i class="tm-pin-head"></i>
									<i class="tm-pin-needle"></i>
								</span>
							</span>
							<div class="tm-panel-head">
								<span class="tm-panel-title">{m.map_name()}</span>
							</div>
							<div
								class="mp-options tm-options"
								role="group"
								aria-label={m.map_prompt({ place: labelFor(current.answer) })}
								data-count={current.options.length}
								style={`--n:${current.options.length}`}
							>
								{#each current.options as option, index (option)}
									{@const chosen = correct && picked === option}
									{@const wrongPick = wrongActive && wrongValue === option}
									{@const hinted = stage === 2 && option === current.answer && feedback === null}
									<button
										type="button"
										class="mp-option tm-card"
										class:good={chosen}
										class:wrong={wrongPick}
										class:hint={hinted}
										class:drag-over={drag?.moved && drag.over === option}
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
					</div>
				{/key}

				<p
					class="feedback mp-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box mp-hint-box" data-hint-stage={stage}>
						{#if stage === 1}
							{m.map_atlas_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			{:else}
				<p class="mp-prompt">…</p>
			{/if}
		</div>
	</div>
{/if}

{#if drag && drag.moved}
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
{/if}

<style>
	.mp-game {
		padding: 0.95rem 1rem 0.85rem;
		border-radius: 1.5rem;
		border-color: rgb(236, 217, 189);
		background: linear-gradient(180deg, #fffdf8 0%, #fffaf0 100%);
		box-shadow: 0 0.9rem 2rem rgba(140, 100, 55, 0.14);
	}

	.mp-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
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
		border: 1.5px solid rgb(242, 223, 189);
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
		display: block;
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
		max-width: 36rem;
		text-align: center;
		font-size: 0.86rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.32rem 0.8rem;
		border-radius: 999px;
		background: rgb(255, 247, 230);
		border: 1.5px solid rgb(240, 220, 184);
		color: rgb(122, 74, 18);
		box-sizing: border-box;
	}

	.mp-feedback {
		margin: 0.45rem 0 0.1rem;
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

	.mp-hint-box {
		margin-top: 0.65rem;
	}

	/* ── Shared stage + options + juice ───────────────────────────────────── */
	.mp-stage {
		position: relative;
		display: flex;
		flex-direction: column;
		margin-top: 0.35rem;
		border-radius: 1.3rem;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
	}

	.mp-option {
		position: relative;
		font: inherit;
		color: inherit;
		cursor: pointer;
		text-align: center;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.mp-option:disabled {
		cursor: default;
		opacity: 1;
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

	.mp-bunny > :global(svg),
	.mp-bunny > :global(img) {
		width: 100%;
		height: 100%;
		display: block;
	}

	/* ── Compass rose ─────────────────────────────────────────────────────── */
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

	/* ── Drag ghost ───────────────────────────────────────────────────────── */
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
	.tm-done {
		background:
			radial-gradient(95% 75% at 16% 0%, rgba(255, 236, 186, 0.85), transparent 60%),
			linear-gradient(180deg, #d9a468 0%, #c98f54 48%, #b57a43 100%);
	}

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

	.mp-win-cue :global(svg),
	.mp-win-cue :global(img) {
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

	.mp-done .mp-finish {
		font-size: 0.8rem;
		font-weight: 700;
		color: #a08570;
	}

	.mp-win-stars {
		display: flex;
		gap: 0.35rem;
		margin: 0.2rem 0 0.4rem;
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

	.mp-done .actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
		margin-top: 0.3rem;
	}

	.mp-done .mp-action {
		font-size: 1.05rem;
		min-height: 2.9rem;
		padding: 0.45rem 1.4rem;
		margin-bottom: 0;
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
		top: 0.45rem;
		right: 0.95rem;
		opacity: 0.9;
		filter: drop-shadow(0 0.2rem 0.35rem rgba(120, 70, 20, 0.3));
	}

	.tm-map {
		position: relative;
		z-index: 2;
		margin: 2.65rem 0.95rem 0;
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
		margin-top: 0.95rem;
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

	.tm-pin:active {
		cursor: grabbing;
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
		min-height: 3rem;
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

	.tm-photo :global(svg),
	.tm-photo :global(img) {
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

	.tm-card.hint:not(.good):not(.wrong) {
		z-index: 4;
		border-color: rgb(245, 166, 35);
		background: linear-gradient(180deg, #f3fbef, #fff1d6);
		box-shadow:
			0 0 0 4px rgb(245, 166, 35),
			0 0 0 7px rgba(95, 174, 98, 0.3),
			0 0 1.1rem rgba(245, 166, 35, 0.5),
			0 0.28rem 0 #d9b98c;
		animation: tm-hint-pulse 1.2s ease-in-out infinite;
	}

	.tm-card.hint:not(.good):not(.wrong) .tm-name {
		background-color: rgba(95, 174, 98, 0.18);
		color: #2d6b32;
	}

	.tm-card.drag-over,
	.tm-card.drag-over:hover:not(:disabled) {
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

	@keyframes tm-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.03);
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

	/* ── Mobile 390×844 ───────────────────────────────────────────────────── */
	@media (max-width: 720px) {
		.mp-game {
			padding: 0.65rem 0.6rem 0.6rem;
			border-radius: 1.25rem;
		}

		.mp-ask {
			margin-top: 0.25rem;
			padding: 0.28rem 0.6rem 0.36rem;
			gap: 0.12rem;
		}

		.mp-prompt {
			font-size: 1.34rem;
		}

		.mp-hint {
			font-size: 0.8rem;
		}

		.mp-helper {
			margin-top: 0.24rem;
			font-size: 0.78rem;
			padding: 0.26rem 0.6rem;
		}

		.mp-feedback {
			font-size: 1.1rem;
			min-height: 1.6rem;
			margin-top: 0.15rem;
		}

		.mp-hint-box {
			margin-top: 0.5rem;
			font-size: 1.02rem;
			padding: 0.65rem 0.85rem;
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

		.mp-options[data-count='5'] .mp-word {
			font-size: 0.56rem;
			padding-left: 0.05rem;
			padding-right: 0.05rem;
			letter-spacing: -0.02em;
		}

		.mp-options[data-count='5'] {
			gap: 0.22rem;
		}

		.mp-options[data-count='5'] .tm-card {
			padding-left: 0.1rem;
			padding-right: 0.1rem;
		}

		.tm-map {
			margin: 1.35rem 0.5rem 0;
			aspect-ratio: 16 / 8.5;
		}

		.tm-sun {
			top: 0.25rem;
			right: 0.55rem;
			width: 1.5rem !important;
			height: 1.5rem !important;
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

		.tm-panel {
			margin: auto 0.5rem 0.5rem;
			padding: 0.4rem 0.4rem 0.45rem;
			border-radius: 0.85rem;
		}

		.tm-map + .tm-panel {
			margin-top: 0.8rem;
		}

		.tm-panel-head {
			padding-right: 3.5rem;
			margin-bottom: 0.25rem;
		}

		.tm-panel-title {
			font-size: 0.6rem;
		}

		.tm-pin-tray {
			top: -1.35rem;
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

		.tm-options {
			grid-template-columns: repeat(var(--n, 3), minmax(0, 5rem));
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

		.mp-done {
			min-height: 17rem;
			margin: 0.45rem;
			padding: 0.85rem 0.6rem;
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

		.mp-win-stars {
			font-size: 1.7rem;
		}

		.mp-done .mp-action {
			font-size: 0.95rem;
			min-height: 2.8rem;
			padding: 0.4rem 1.05rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	.mp-wrap.reduced,
	.mp-wrap.reduced :global(*) {
		animation: none !important;
		transition-duration: 0s !important;
		transition-delay: 0s !important;
	}

	.mp-wrap.reduced .mp-burst {
		display: none !important;
	}

	.mp-wrap.reduced .tm-card.good,
	.mp-wrap.reduced .tm-card.wrong,
	.mp-wrap.reduced .tm-card.hint,
	.mp-wrap.reduced .tm-card.drag-over,
	.mp-wrap.reduced .tm-card:hover:not(:disabled),
	.mp-wrap.reduced .tm-bunny.hop,
	.mp-wrap.reduced .mp-check,
	.mp-wrap.reduced .mp-win-art,
	.mp-wrap.reduced .mp-win-stars span {
		transform: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.mp-wrap,
		.mp-wrap :global(*),
		.mp-wrap :global(*)::before,
		.mp-wrap :global(*)::after {
			animation: none !important;
			transition-duration: 0s !important;
			transition-delay: 0s !important;
		}

		.mp-burst {
			display: none !important;
		}

		.mp-ghost {
			animation: none !important;
		}

		.tm-card.good,
		.tm-card.wrong,
		.tm-card.hint,
		.tm-card.drag-over,
		.tm-card:hover:not(:disabled),
		.tm-bunny.hop,
		.mp-check,
		.mp-win-art,
		.mp-win-stars span {
			animation: none !important;
			transform: none !important;
		}
	}
</style>
