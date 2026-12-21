<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Wet or dry redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only the shared WetDryArt
	 * (6 approved scene drawings), BunnyFace (face.happy), FruitArt (apple +
	 * watermelon) and Confetti:
	 *   A Pond pads (pd-) — sunny pond, taped scene frame on an easel, water/sun pads.
	 *   B Clothesline baskets (cl-) — breezy garden washing line, wet tub + dry basket.
	 *   C Weather station dial (ws-) — cosy console, porthole, gauge needle, rocker dial.
	 * No new art keys or messages. Never merged.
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
		optionTitle,
		type PrototypeMechanic,
		type PrototypeMechanicKey,
		type WetDryDemoBoard
	} from '#lib/wet-dry-prototype.js';
	import { SCENE_ANSWER, type WetDryId } from '#lib/wet-dry.js';
	import { playSfx } from '#lib/sound.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import WetDryArt from '#lib/components/WetDryArt.svelte';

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
	const BUNTING = Array.from({ length: 7 }, (_, i) => i);
	const STARS = [0, 1, 2];

	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/wet-dry', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<WetDryId | null>(null);
	let wrongPick = $state<WetDryId | null>(null);
	let misses = $state(0);
	let mounted = $state(false);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const chosenIndex = $derived(picked === null ? -1 : current.options.indexOf(picked));
	const needleAngle = $derived(correct && chosenIndex >= 0 ? (chosenIndex === 0 ? -36 : 36) : 0);

	function labelFor(value: WetDryId): string {
		return value === 'wet' ? m.wetdry_wet() : m.wetdry_dry();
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
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		wrongPick = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: WetDryId): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			picked = value;
			wrongPick = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongPick = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			picked = value;
			wrongPick = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongPick = null;
			});
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			// ignore URL sync failures in constrained embeds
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

	onMount(() => {
		try {
			const variant = new URL(window.location.href).searchParams.get('variant');
			if (isPrototypeKey(variant) && variant !== iteration) {
				iteration = variant;
				start();
			}
		} catch {
			// keep the default variant when the URL cannot be read
		}
		mounted = true;
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: WetDryDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} → ${b.answer} / options ${b.options.join(',')} (seed ${b.seed})`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		round: done ? '—' : `${current.scene} → ${current.answer}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Picked ${optionTitle(picked)} ✓`
				: wrongActive && picked !== null
					? `Picked ${optionTitle(picked)} · not ${current.answer}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="wd-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="wd-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet optionIcon(option: WetDryId)}
	{#if option === 'wet'}<span class="wd-drop"></span>{:else}<span class="wd-sunicon"></span>{/if}
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done wd-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="wd-win-art" aria-hidden="true">
			<span class="wd-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="wd-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<div class="wd-win-stars" aria-hidden="true">
			{#each STARS as star (star)}
				<span>★</span>
			{/each}
		</div>
		<h2>{m.levelComplete()}</h2>
		<p class="wd-cheer">{m.cheer()}</p>
		<button class="btn wd-replay" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Wet or dry redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-ready={mounted ? 'yes' : 'no'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Wet or dry — mechanics</h1>
		<p>
			Learning goal: <strong>{m.wetdry_desc()}</strong> Existing shape: a scene drawn by the shared
			<code>WetDryArt</code> with the localized prompt <code>wetdry_prompt</code>
			(<strong class="proto-prompt">“{m.wetdry_prompt()}”</strong>), labels <code>wetdry_wet</code>
			/
			<code>wetdry_dry</code>
			(<strong class="proto-labels">“{labelFor('wet')} / {labelFor('dry')}”</strong>) and hint
			<code>wetdry_hint</code>
			(<strong class="proto-hint">“{m.wetdry_hint()}”</strong>). <code>SCENE_ANSWER</code> maps
			puddle, rain and bath to wet and towel, desert and sand to dry; <code>WET_DRY_LEVELS</code>
			has ten levels and <code>pickRounds</code> shuffles a level's scenes, deals
			<code>WET_DRY_ROUNDS</code> ({TOTAL_HONEY_PIPS}) rounds with shuffled
			<code>['wet', 'dry']</code>
			options, and the answer always follows <code>SCENE_ANSWER</code>. This round prototypes three
			genuinely different mechanics over the same four demo boards mirroring the level ladder
			(levels 1, 4, 7, 10), each the first round dealt by seeded <code>pickRounds</code> and
			validated in
			<code>wet-dry-prototype.ts</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Pond pads</strong>
			— a sunny pond with tall reeds, drifting clouds, dragonflies, lily pads and ripples; the scene picture
			sits taped on a wooden frame above two chunky pads (a water-droplet pad and a sun pad) in the shuffled
			option order. Tap a pad: a honey ring closes round it, it hops, 6 sparks fly, the frame glows and
			Bunny hops.
			<strong>B Clothesline baskets</strong>
			— a breezy garden with a washing line, wooden pegs, swaying bunting, soap bubbles, flowers and Bunny;
			the scene picture hangs from two pegs above two sorting tubs (a blue wet tub and a wicker dry basket)
			in the shuffled option order. Tap a tub: the basket glows honey, hops, 6 sparks fly, the card cheers
			and Bunny hops.
			<strong>C Weather station dial</strong>
			— a cosy weather-station console with a blinking antenna, a round brass porthole showing the scene,
			a swinging gauge needle, two lamps and one big two-ended rocker switch (wet end / dry end) in the
			shuffled option order. Press an end of the rocker: it glows honey, the needle swings to that side,
			its lamp lights, 6 sparks fly and Bunny hops. Every right answer gives localized
			<code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>),
			<code> playSfx('correct') </code>, a 140 ms honey-pip fill and a 1040 ms hold (the hold pip
			waits empty, then fills, and the board advances when the hold ends); every wrong answer gives
			localized <code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock on the
			options (no fail state, misses counted). The 4th-board win card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon <code>FruitArt</code> in a dashed
			frame, 3 stars and localized <code>levelComplete</code> / <code>cheer</code> /
			<code>replay</code>
			(Play again in English). Shared art only: <code>WetDryArt</code>
			(the 6 approved scene drawings), <code>BunnyFace</code> (<code>face.happy</code>),
			<code> FruitArt </code>
			and <code>Confetti</code> — existing shared components and art keys, no new art keys or messages
			in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Wet or dry mechanics">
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
			{#if !done}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.wetdry_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips wd-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip wd-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="wd-prompt">{m.wetdry_prompt()}</p>
				<p class="wd-hint">{m.wetdry_hint()}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Pond pads (pd-) ─────────────────────────────────── -->
				<div
					class="wd-stage pd-stage"
					data-variant="A"
					data-board={board + 1}
					data-phase={done ? 'done' : 'answer'}
					data-level={current.level}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done ? '' : (picked ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="pd-scene" aria-hidden="true">
							<span class="pd-sun"></span>
							<span class="pd-cloud pd-cloud-1"></span>
							<span class="pd-cloud pd-cloud-2"></span>
							<span class="pd-hill pd-hill-1"></span>
							<span class="pd-hill pd-hill-2"></span>
							<span class="pd-grass"></span>
							<span class="pd-water"></span>
							<span class="pd-ripple pd-ripple-1"></span>
							<span class="pd-ripple pd-ripple-2"></span>
							<span class="pd-ripple pd-ripple-3"></span>
							<span class="pd-lily pd-lily-1"></span>
							<span class="pd-lily pd-lily-2"></span>
							<span class="pd-reed pd-reed-1"></span>
							<span class="pd-reed pd-reed-2"></span>
							<span class="pd-reed pd-reed-3"></span>
							<span class="pd-dragonfly pd-dragonfly-1"></span>
							<span class="pd-dragonfly pd-dragonfly-2"></span>
						</div>
						<div class="pd-top">
							<div class="pd-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<span class="pd-lotus pd-lotus-1" aria-hidden="true"></span>
							<span class="pd-lotus pd-lotus-2" aria-hidden="true"></span>
						</div>
						<div class="pd-frame" class:good={correct} data-frame="pond">
							<span class="pd-tape pd-tape-l" aria-hidden="true"></span>
							<span class="pd-tape pd-tape-r" aria-hidden="true"></span>
							<div class="pd-art" data-scene={current.scene} aria-hidden="true">
								<WetDryArt scene={current.scene} />
							</div>
						</div>
						<div class="pd-pads" role="group" aria-label={m.wetdry_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								{@const bad = wrongActive && option === wrongPick}
								<button
									type="button"
									class="wd-opt pd-pad"
									class:good={chosen}
									class:wrong={bad}
									data-option={option}
									data-index={index}
									data-side={index === 0 ? 'left' : 'right'}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="pd-pad-icon" aria-hidden="true">
										{@render optionIcon(option)}
									</span>
									<span class="pd-pad-word">{labelFor(option)}</span>
									{#if chosen}
										{@render sparks('pd-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Clothesline baskets (cl-) ───────────────────────── -->
				<div
					class="wd-stage cl-stage"
					data-variant="B"
					data-board={board + 1}
					data-phase={done ? 'done' : 'answer'}
					data-level={current.level}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done ? '' : (picked ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="cl-scene" aria-hidden="true">
							<span class="cl-sun"></span>
							<span class="cl-cloud cl-cloud-1"></span>
							<span class="cl-cloud cl-cloud-2"></span>
							<span class="cl-hill cl-hill-1"></span>
							<span class="cl-hill cl-hill-2"></span>
							<span class="cl-grass"></span>
							<span class="cl-flower cl-flower-1"></span>
							<span class="cl-flower cl-flower-2"></span>
							<span class="cl-flower cl-flower-3"></span>
							<span class="cl-bubble cl-bubble-1"></span>
							<span class="cl-bubble cl-bubble-2"></span>
							<span class="cl-bubble cl-bubble-3"></span>
							<span class="cl-butterfly cl-butterfly-1"></span>
						</div>
						<div class="cl-bunting" aria-hidden="true">
							{#each BUNTING as flag (flag)}
								<i></i>
							{/each}
						</div>
						<span class="cl-post cl-post-l" aria-hidden="true"></span>
						<span class="cl-post cl-post-r" aria-hidden="true"></span>
						<div class="cl-line" aria-hidden="true">
							<span class="cl-rope"></span>
							<div class="cl-hang">
								<span class="cl-peg cl-peg-l"></span>
								<span class="cl-peg cl-peg-r"></span>
								<div class="cl-card" class:good={correct} data-card="clothesline">
									<div class="cl-art" data-scene={current.scene}>
										<WetDryArt scene={current.scene} />
									</div>
								</div>
							</div>
						</div>
						<div class="cl-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="cl-baskets" role="group" aria-label={m.wetdry_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								{@const bad = wrongActive && option === wrongPick}
								<button
									type="button"
									class="wd-opt cl-basket"
									class:good={chosen}
									class:wrong={bad}
									data-option={option}
									data-index={index}
									data-side={index === 0 ? 'left' : 'right'}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="cl-basket-tag">
										<span class="cl-tag-icon" aria-hidden="true">
											{@render optionIcon(option)}
										</span>
										<span class="cl-basket-word">{labelFor(option)}</span>
									</span>
									<span class="cl-tub" aria-hidden="true">
										<span class="cl-tub-rim"></span>
										<span class="cl-tub-body"></span>
										<span class="cl-tub-shine"></span>
									</span>
									{#if chosen}
										{@render sparks('cl-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Weather station dial (ws-) ───────────────────────── -->
				<div
					class="wd-stage ws-stage"
					data-variant="C"
					data-board={board + 1}
					data-phase={done ? 'done' : 'answer'}
					data-level={current.level}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done ? '' : (picked ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ws-backdrop" aria-hidden="true">
							<span class="ws-antenna">
								<i class="ws-mast"></i>
								<i class="ws-bulb"></i>
							</span>
							<span class="ws-signal ws-signal-1"></span>
							<span class="ws-signal ws-signal-2"></span>
							<span class="ws-cloud ws-cloud-1"></span>
							<span class="ws-cloud ws-cloud-2"></span>
							<span class="ws-sparkle ws-sparkle-1"></span>
							<span class="ws-sparkle ws-sparkle-2"></span>
						</div>
						<div class="ws-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="ws-console">
							<div class="ws-toprow" aria-hidden="true">
								<span class="ws-lamp ws-lamp-l" class:lit={correct && chosenIndex === 0}></span>
								<div class="ws-gauge" class:set={correct} style={`--needle:${needleAngle}deg`}>
									<span class="ws-gauge-face"></span>
									<span class="ws-gauge-tick ws-gauge-tick-l"></span>
									<span class="ws-gauge-tick ws-gauge-tick-r"></span>
									<span class="ws-needle"></span>
									<span class="ws-gauge-hub"></span>
								</div>
								<span class="ws-lamp ws-lamp-r" class:lit={correct && chosenIndex === 1}></span>
							</div>
							<div class="ws-port" class:good={correct}>
								<span class="ws-port-ring" aria-hidden="true"></span>
								<div class="ws-glass" data-scene={current.scene} aria-hidden="true">
									<WetDryArt scene={current.scene} />
								</div>
								<span class="ws-glare" aria-hidden="true"></span>
							</div>
							<div
								class="ws-rocker"
								class:good={correct}
								class:wrong={wrongActive}
								role="group"
								aria-label={m.wetdry_prompt()}
								data-picked-index={picked !== null ? chosenIndex : ''}
							>
								<span class="ws-rocker-track" aria-hidden="true"></span>
								{#each current.options as option, index (option)}
									{@const chosen = correct && option === current.answer}
									{@const bad = wrongActive && option === wrongPick}
									<button
										type="button"
										class="wd-opt ws-key"
										class:good={chosen}
										class:wrong={bad}
										data-option={option}
										data-index={index}
										data-side={index === 0 ? 'left' : 'right'}
										disabled={feedback !== null}
										aria-label={labelFor(option)}
										onclick={() => answer(option)}
									>
										<span class="ws-key-icon" aria-hidden="true">
											{@render optionIcon(option)}
										</span>
										<span class="ws-key-word">{labelFor(option)}</span>
										{#if chosen}
											{@render sparks('ws-burst')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback wd-feedback"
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
					<dt>Round</dt>
					<dd data-state="round">{statePanel.round}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Wet or dry">
		<h2>
			Shared art reused
			<small>
				all 6 existing <code>WetDryArt</code> scenes (wet: puddle, rain, bath — dry: towel, desert,
				sand) plus the shared <code>BunnyFace</code>
				(<code>face.happy</code>), <code>FruitArt</code> apple + watermelon and
				<code>Confetti</code> — no new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SCENES as scene, index (scene)}
				<figure class="cue-item" data-scene={scene} data-answer={SCENE_ANSWER[scene]}>
					<span class="cue-art"><WetDryArt {scene} /></span>
					<figcaption>
						<code>WetDryArt · {scene}</code><small class="cue-shared">{SCENE_ANSWER[scene]}</small>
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
		max-width: 64rem;
		margin: 0 auto;
		padding-bottom: 4.2rem;
	}

	.proto-banner {
		margin: 1rem 0 0.85rem;
		padding: 1.1rem 1.35rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #eef7ff);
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
	.proto-banner .proto-labels,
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
		min-height: 3.5rem;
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

	.wd-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.wd-pips .wd-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.wd-pips .wd-pip.full {
		transform: scale(1.12);
	}

	.wd-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.wd-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
		line-height: 1.35;
	}

	.wd-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared stage + option mechanics ──────────────────────────────────── */
	.wd-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.wd-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #eef7ff);
		padding: 0.35rem;
	}

	.wd-opt {
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		font-family: inherit;
	}

	.wd-opt:focus-visible,
	.proto-tab:focus-visible,
	.proto-switcher-arrow:focus-visible,
	.proto-switcher-tab:focus-visible {
		outline: 3px solid #3f93d4;
		outline-offset: 2px;
	}

	.wd-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.wd-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: wd-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.wd-spark:nth-child(2n) {
		background: #ffd166;
	}

	.wd-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes wd-spark-fly {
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

	@keyframes wd-opt-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.55rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.02);
		}
	}

	@keyframes wd-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(2.5deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(1.5deg);
		}
	}

	@keyframes wd-bunny-hop {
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

	@keyframes wd-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.92;
		}
		50% {
			transform: scale(1.07);
			opacity: 1;
		}
	}

	@keyframes wd-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes wd-bunting-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes wd-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-4deg);
		}
		35% {
			transform: translate(0.4rem, -0.32rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.22rem, -0.55rem) rotate(-3deg);
		}
	}

	/* ── Shared option icons (droplet for wet, sun for dry) ───────────────── */
	.wd-drop {
		position: relative;
		flex: none;
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		margin: 0.12rem 0.16rem 0 0;
		border-radius: 0 50% 50% 50%;
		background: linear-gradient(150deg, #a6dcfa, #3f93d4 72%);
		transform: rotate(45deg);
		box-shadow: inset -0.16rem -0.16rem 0 rgba(20, 80, 130, 0.22);
	}

	.wd-drop::after {
		content: '';
		position: absolute;
		left: 30%;
		top: 34%;
		width: 0.3rem;
		height: 0.42rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.72);
	}

	.wd-sunicon {
		flex: none;
		display: block;
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff4b8, #f5a623 68%, #e08a12);
		box-shadow:
			0 0 0 0.22rem #ffd166,
			0 0 0 0.42rem rgba(245, 166, 35, 0.3);
	}

	/* ── Shared bunny wrappers ────────────────────────────────────────────── */
	.pd-bunny,
	.cl-bunny,
	.ws-bunny {
		position: absolute;
		z-index: 4;
	}

	.pd-bunny :global(svg),
	.cl-bunny :global(svg),
	.ws-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pd-bunny.hop,
	.cl-bunny.hop,
	.ws-bunny.hop {
		animation: wd-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.wd-win-art {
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
	}

	.wd-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.wd-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.wd-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.4rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.wd-win-stars span:nth-child(2) {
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

	/* ── A — Pond pads (pd-) ──────────────────────────────────────────────── */
	.pd-stage {
		background: linear-gradient(
			180deg,
			#b9e0fb 0%,
			#dff1ff 18%,
			#d2edff 34%,
			#bfe4fb 46%,
			#86c8ec 56%,
			#5aa6d2 76%,
			#458fbd 100%
		);
		padding: 0.4rem 0.7rem 0.95rem;
	}

	.pd-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.pd-sun {
		position: absolute;
		top: 0.65rem;
		right: 2.1rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c0, #ffd24a 62%, #f5a623);
		box-shadow: 0 0 1.7rem rgba(255, 210, 74, 0.7);
		animation: wd-sun-pulse 3.6s ease-in-out infinite;
	}

	.pd-cloud {
		position: absolute;
		width: 4.1rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.25rem 0.32rem 0 -0.2rem #ffffff,
			-1.05rem 0.32rem 0 -0.3rem #ffffff;
		animation: wd-cloud-drift 11s ease-in-out infinite alternate;
	}

	.pd-cloud-1 {
		top: 1rem;
		left: 24%;
	}

	.pd-cloud-2 {
		top: 2.3rem;
		left: 46%;
		width: 3rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.pd-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.pd-hill-1 {
		top: 2.6rem;
		left: -8%;
		width: 62%;
		height: 3.9rem;
		background: #b4dd8c;
	}

	.pd-hill-2 {
		top: 2.2rem;
		right: -10%;
		width: 68%;
		height: 4.3rem;
		background: #9fd175;
	}

	.pd-grass {
		position: absolute;
		top: 5.15rem;
		left: 0;
		right: 0;
		height: 1.4rem;
		background: linear-gradient(#8fc46e, #7ab15c);
	}

	.pd-water {
		position: absolute;
		top: 6.4rem;
		left: 0;
		right: 0;
		bottom: 0;
		background: linear-gradient(180deg, rgba(160, 220, 248, 0.9), rgba(70, 143, 189, 0.1) 40%);
	}

	.pd-ripple {
		position: absolute;
		width: 3rem;
		height: 0.85rem;
		border-radius: 50%;
		border: 2px solid rgba(255, 255, 255, 0.6);
		animation: pd-ripple 3.4s ease-out infinite;
	}

	.pd-ripple-1 {
		left: 11%;
		top: 7.7rem;
	}

	.pd-ripple-2 {
		right: 9%;
		top: 8.7rem;
		animation-delay: -1.2s;
	}

	.pd-ripple-3 {
		right: 18%;
		bottom: 2.6rem;
		animation-delay: -2.1s;
	}

	@keyframes pd-ripple {
		0% {
			transform: scale(0.4);
			opacity: 0.85;
		}
		100% {
			transform: scale(1.5);
			opacity: 0;
		}
	}

	.pd-lily {
		position: absolute;
		width: 2.2rem;
		height: 0.8rem;
		border-radius: 50%;
		background: radial-gradient(ellipse at 40% 35%, #8ccf72, #4c9a50);
		box-shadow: inset 0 -0.14rem 0 rgba(20, 70, 30, 0.22);
	}

	.pd-lily-1 {
		left: 5%;
		top: 11.3rem;
	}

	.pd-lily-2 {
		right: 5%;
		top: 13.2rem;
		width: 1.8rem;
	}

	.pd-reed {
		position: absolute;
		width: 0.28rem;
		height: 4.4rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #6aa85a, #3f7f46);
		transform-origin: bottom center;
		z-index: 1;
	}

	.pd-reed::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.35rem;
		width: 0.56rem;
		height: 1.35rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #b07a45, #855227);
		transform: translateX(-50%);
		box-shadow: 0 0.1rem 0.2rem rgba(60, 35, 10, 0.25);
	}

	.pd-reed-1 {
		left: 0.85rem;
		top: 8.7rem;
		transform: rotate(-6deg);
	}

	.pd-reed-2 {
		left: 1.95rem;
		top: 9.6rem;
		height: 3.6rem;
		transform: rotate(6deg);
	}

	.pd-reed-3 {
		right: 1rem;
		top: 9.1rem;
		height: 4rem;
		transform: rotate(7deg);
	}

	.pd-dragonfly {
		position: absolute;
		z-index: 2;
		width: 0.5rem;
		height: 0.9rem;
		border-radius: 999px;
		background: #3f86b4;
		animation: pd-dragonfly-flutter 3.2s ease-in-out infinite;
	}

	.pd-dragonfly::before,
	.pd-dragonfly::after {
		content: '';
		position: absolute;
		top: 0.08rem;
		width: 1.05rem;
		height: 0.46rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.78);
		border: 1px solid rgba(90, 150, 200, 0.5);
	}

	.pd-dragonfly::before {
		right: 68%;
		transform-origin: right center;
		transform: rotate(-18deg);
	}

	.pd-dragonfly::after {
		left: 68%;
		transform-origin: left center;
		transform: rotate(18deg);
	}

	.pd-dragonfly-1 {
		top: 1.15rem;
		left: 27%;
	}

	.pd-dragonfly-2 {
		top: 3.2rem;
		right: 18%;
		animation-delay: -1.4s;
		animation-duration: 3.9s;
	}

	@keyframes pd-dragonfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-6deg);
		}
		35% {
			transform: translate(0.55rem, -0.35rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.3rem, -0.55rem) rotate(-4deg);
		}
	}

	.pd-top {
		position: relative;
		z-index: 3;
		height: 4.9rem;
	}

	.pd-bunny {
		top: 0.55rem;
		left: 1.05rem;
		width: 4.2rem;
		height: 4.2rem;
	}

	.pd-lotus {
		position: absolute;
		width: 1.25rem;
		height: 0.7rem;
		border-radius: 999px 999px 0.3rem 0.3rem;
		background: linear-gradient(180deg, #ffc2d1, #f48ca6);
		box-shadow: 0 0.1rem 0.2rem rgba(120, 60, 80, 0.2);
		z-index: 2;
	}

	.pd-lotus-1 {
		top: 4.35rem;
		right: 19%;
	}

	.pd-lotus-2 {
		top: 4.4rem;
		right: 13%;
		width: 0.95rem;
		height: 0.55rem;
		background: linear-gradient(180deg, #fff3c4, #ffd166);
	}

	.pd-frame {
		position: relative;
		z-index: 3;
		width: fit-content;
		margin: 0 auto;
		padding: 0.45rem;
		border-radius: 1.25rem;
		background: linear-gradient(180deg, #fffaf0, #f7e6c8);
		border: 3px solid #b97c42;
		box-shadow:
			0 0.38rem 0 #8f5b28,
			0 0.85rem 1.2rem rgba(30, 80, 110, 0.28);
		transition: transform 180ms ease;
	}

	.pd-frame.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.35),
			0 0.38rem 0 #c4841a,
			0 0 1.6rem 0.35rem rgba(245, 166, 35, 0.55);
		animation: pd-frame-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes pd-frame-hop {
		0% {
			transform: translateY(0) rotate(0deg) scale(1);
		}
		38% {
			transform: translateY(-0.55rem) rotate(-2deg) scale(1.04);
		}
		68% {
			transform: translateY(0.08rem) rotate(1.2deg) scale(1.01);
		}
		100% {
			transform: translateY(-0.14rem) rotate(0deg) scale(1.02);
		}
	}

	.pd-tape {
		position: absolute;
		top: -0.62rem;
		width: 2.3rem;
		height: 0.88rem;
		border-radius: 0.2rem;
		background: repeating-linear-gradient(
			45deg,
			rgba(245, 166, 35, 0.88) 0 0.34rem,
			rgba(255, 214, 130, 0.88) 0.34rem 0.68rem
		);
		box-shadow: 0 0.1rem 0.2rem rgba(80, 50, 20, 0.18);
		z-index: 4;
	}

	.pd-tape-l {
		left: -1.05rem;
		transform: rotate(-32deg);
	}

	.pd-tape-r {
		right: -1.05rem;
		transform: rotate(32deg);
	}

	.pd-art {
		width: 9.6rem;
		height: 9.6rem;
		border-radius: 0.8rem;
		overflow: hidden;
		background: #ffffff;
		box-shadow: inset 0 0 0.2rem rgba(0, 0, 0, 0.18);
	}

	.pd-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pd-pads {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem;
		width: 100%;
		max-width: 29rem;
		margin: 0.95rem auto 0;
	}

	.pd-pad {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
		min-height: 5.1rem;
		padding: 0.5rem 0.6rem;
		border-radius: 1.25rem;
		border: 3px solid;
		font-weight: 800;
		font-size: clamp(1.15rem, 5vw, 1.5rem);
		line-height: 1.1;
		cursor: pointer;
		transition: transform 160ms ease;
	}

	.pd-pad[data-option='wet'] {
		background: linear-gradient(180deg, #f2faff, #bfe2fa);
		border-color: #6cb4e8;
		color: #1f5f8f;
		box-shadow:
			0 0.32rem 0 #8cc2ea,
			0 0.5rem 0.9rem rgba(30, 80, 120, 0.2);
	}

	.pd-pad[data-option='dry'] {
		background: linear-gradient(180deg, #fffaea, #ffe2a0);
		border-color: #e8a93a;
		color: #855214;
		box-shadow:
			0 0.32rem 0 #e2b25a,
			0 0.5rem 0.9rem rgba(130, 90, 20, 0.2);
	}

	.pd-pad:hover:not(:disabled) {
		transform: translateY(-2px) scale(1.015);
	}

	.pd-pad:active:not(:disabled) {
		transform: translateY(2px);
	}

	.pd-pad:disabled {
		cursor: default;
	}

	.pd-pad-icon {
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		flex: none;
	}

	.pd-pad-word {
		white-space: nowrap;
	}

	.pd-pad.good {
		border-color: #5da85f;
		background: linear-gradient(180deg, #f4fff5, #c9efb4);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: wd-opt-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pd-pad.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff3f1, #ffd3ce);
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: wd-wobble 420ms ease-in-out 1;
	}

	/* ── B — Clothesline baskets (cl-) ────────────────────────────────────── */
	.cl-stage {
		background: linear-gradient(
			180deg,
			#bfe6ff 0%,
			#e6f5ff 22%,
			#d9f1ff 40%,
			#c8ecb0 56%,
			#a6d886 78%,
			#8cc76d 100%
		);
		padding: 10.95rem 0.7rem 0.95rem;
	}

	.cl-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.cl-sun {
		position: absolute;
		top: 0.7rem;
		right: 24%;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c0, #ffd24a 62%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.7);
		animation: wd-sun-pulse 3.6s ease-in-out infinite;
	}

	.cl-cloud {
		position: absolute;
		width: 3.4rem;
		height: 0.95rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.05rem 0.28rem 0 -0.18rem #ffffff,
			-0.9rem 0.28rem 0 -0.26rem #ffffff;
		animation: wd-cloud-drift 12s ease-in-out infinite alternate;
	}

	.cl-cloud-1 {
		top: 1.1rem;
		left: 22%;
	}

	.cl-cloud-2 {
		top: 2.5rem;
		right: 33%;
		width: 2.5rem;
		height: 0.72rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.cl-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.cl-hill-1 {
		top: 4.3rem;
		left: -8%;
		width: 60%;
		height: 3.6rem;
		background: #b7e096;
	}

	.cl-hill-2 {
		top: 3.9rem;
		right: -10%;
		width: 64%;
		height: 4rem;
		background: #9fd175;
	}

	.cl-grass {
		position: absolute;
		top: 6.7rem;
		left: 0;
		right: 0;
		bottom: 0;
		background: linear-gradient(#93c975, #7cb760);
	}

	.cl-flower {
		position: absolute;
		z-index: 4;
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.42rem 0 0 -0.12rem #ffffff,
			-0.42rem 0 0 -0.12rem #ffffff,
			0 0.42rem 0 -0.12rem #ffffff,
			0 -0.42rem 0 -0.12rem #ffffff;
		pointer-events: none;
	}

	.cl-flower-1 {
		left: 0.75rem;
		bottom: 0.45rem;
	}

	.cl-flower-2 {
		right: 0.8rem;
		bottom: 0.5rem;
	}

	.cl-flower-3 {
		left: 31%;
		bottom: 0.35rem;
		width: 0.65rem;
		height: 0.65rem;
		background: radial-gradient(circle, #fff3b0 0 30%, #f4a3a3 32% 100%);
	}

	.cl-bubble {
		position: absolute;
		z-index: 1;
		border-radius: 50%;
		background: radial-gradient(
			circle at 32% 30%,
			rgba(255, 255, 255, 0.92),
			rgba(190, 230, 255, 0.35) 55%,
			rgba(140, 200, 240, 0.45)
		);
		border: 1.5px solid rgba(255, 255, 255, 0.85);
		box-shadow: inset -0.15rem -0.15rem 0.25rem rgba(90, 150, 200, 0.25);
		animation: cl-bubble-rise 5.4s ease-in-out infinite;
		opacity: 0.85;
	}

	.cl-bubble-1 {
		left: 9%;
		top: 5.4rem;
		width: 0.9rem;
		height: 0.9rem;
	}

	.cl-bubble-2 {
		left: 15%;
		top: 7.2rem;
		width: 0.6rem;
		height: 0.6rem;
		animation-delay: -1.8s;
	}

	.cl-bubble-3 {
		right: 11%;
		top: 6.4rem;
		width: 0.75rem;
		height: 0.75rem;
		animation-delay: -3.2s;
	}

	@keyframes cl-bubble-rise {
		0%,
		100% {
			transform: translateY(0) translateX(0);
		}
		50% {
			transform: translateY(-1.1rem) translateX(0.35rem);
		}
	}

	.cl-butterfly {
		position: absolute;
		z-index: 2;
		top: 3.1rem;
		left: 58%;
		width: 0.9rem;
		height: 0.66rem;
		animation: wd-butterfly-flutter 2.9s ease-in-out infinite;
	}

	.cl-butterfly::before,
	.cl-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.52rem;
		height: 0.64rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.11rem rgba(255, 255, 255, 0.35);
	}

	.cl-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.cl-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.cl-bunting {
		position: absolute;
		top: 0.2rem;
		left: 5%;
		right: 5%;
		display: flex;
		justify-content: space-between;
		z-index: 4;
		pointer-events: none;
	}

	.cl-bunting::before {
		content: '';
		position: absolute;
		left: -1%;
		right: -1%;
		top: 0;
		height: 2px;
		background: #b98a5a;
	}

	.cl-bunting i {
		position: relative;
		width: 0.85rem;
		height: 0.92rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: 50% 0;
		animation: wd-bunting-sway 2.8s ease-in-out infinite;
	}

	.cl-bunting i:nth-child(2n) {
		background: #5aa9e6;
		animation-delay: -0.5s;
	}

	.cl-bunting i:nth-child(3n) {
		background: #6aa84f;
		animation-delay: -1.1s;
	}

	.cl-bunting i:nth-child(4n) {
		background: #9b7ed9;
		animation-delay: -1.7s;
	}

	.cl-post {
		position: absolute;
		top: 0.9rem;
		bottom: 0.7rem;
		width: 0.55rem;
		z-index: 2;
		border-radius: 0.28rem;
		background: linear-gradient(90deg, #cf9552, #a86d34);
		box-shadow: 0 0.15rem 0.3rem rgba(80, 45, 15, 0.22);
	}

	.cl-post-l {
		left: 0.65rem;
	}

	.cl-post-r {
		right: 0.65rem;
	}

	.cl-line {
		position: absolute;
		top: 0.95rem;
		left: 0;
		right: 0;
		height: 10.1rem;
		z-index: 3;
		pointer-events: none;
	}

	.cl-rope {
		position: absolute;
		left: 1.15rem;
		right: 1.15rem;
		top: 0.5rem;
		height: 2.3rem;
		border-top: 0.2rem solid #b98a5a;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		filter: drop-shadow(0 0.08rem 0 rgba(120, 76, 32, 0.35));
	}

	.cl-hang {
		position: absolute;
		left: 50%;
		top: 0.8rem;
		transform: translateX(-50%);
		width: 9.1rem;
	}

	.cl-card {
		position: relative;
		padding: 0.42rem;
		border-radius: 1.15rem;
		background: linear-gradient(180deg, #fffaf0, #f7e6c8);
		border: 2px solid #e3c79f;
		box-shadow:
			0 0.3rem 0 #d3b384,
			0 0.55rem 0.9rem rgba(80, 50, 20, 0.2);
		transform-origin: 50% 0;
		animation: cl-card-sway 4.6s ease-in-out infinite alternate;
		transition: transform 180ms ease;
	}

	@keyframes cl-card-sway {
		from {
			transform: rotate(-1.6deg);
		}
		to {
			transform: rotate(1.6deg);
		}
	}

	.cl-card.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.3rem 0 #c4841a,
			0 0 1.5rem 0.3rem rgba(245, 166, 35, 0.5);
		animation: cl-card-cheer 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes cl-card-cheer {
		0% {
			transform: translateY(0) rotate(0deg) scale(1);
		}
		38% {
			transform: translateY(-0.6rem) rotate(-2.5deg) scale(1.05);
		}
		68% {
			transform: translateY(0.2rem) rotate(1.5deg) scale(1.01);
		}
		100% {
			transform: translateY(-0.12rem) rotate(0deg) scale(1.02);
		}
	}

	.cl-peg {
		position: absolute;
		top: -0.58rem;
		width: 0.5rem;
		height: 1.35rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #efc07f, #b67a3c);
		border: 1px solid #9a6a3a;
		box-shadow: 0 0.1rem 0.2rem rgba(80, 45, 15, 0.3);
		z-index: 3;
	}

	.cl-peg-l {
		left: 1.05rem;
		transform: rotate(-8deg);
	}

	.cl-peg-r {
		right: 1.05rem;
		transform: rotate(8deg);
	}

	.cl-art {
		width: 8.2rem;
		height: 8.2rem;
		border-radius: 0.8rem;
		overflow: hidden;
		background: #ffffff;
		box-shadow: inset 0 0 0 0.12rem rgba(160, 120, 70, 0.2);
	}

	.cl-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cl-bunny {
		left: 1.45rem;
		top: 5.55rem;
		width: 3.5rem;
		height: 3.5rem;
	}

	.cl-baskets {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem;
		width: 100%;
		max-width: 29rem;
		margin: 0 auto;
	}

	.cl-basket {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.32rem;
		min-height: 8.2rem;
		padding: 0.5rem 0.55rem 0.6rem;
		border-radius: 1.15rem;
		border: 3px solid #ecd9bd;
		background: #fffdf7;
		font-weight: 800;
		cursor: pointer;
		box-shadow:
			0 0.28rem 0 rgba(160, 120, 70, 0.25),
			0 0.5rem 0.9rem rgba(80, 50, 20, 0.14);
		transition: transform 160ms ease;
	}

	.cl-basket[data-option='wet'] {
		border-color: #8cc0e6;
		background: linear-gradient(180deg, #f4fbff, #dff2ff);
	}

	.cl-basket[data-option='dry'] {
		border-color: #e6c084;
		background: linear-gradient(180deg, #fffbf0, #fff0d2);
	}

	.cl-basket:hover:not(:disabled) {
		transform: translateY(-2px) scale(1.015);
	}

	.cl-basket:active:not(:disabled) {
		transform: translateY(2px);
	}

	.cl-basket:disabled {
		cursor: default;
	}

	.cl-basket-tag {
		display: inline-flex;
		align-items: center;
		gap: 0.42rem;
		max-width: 100%;
		padding: 0.16rem 0.55rem 0.16rem 0.48rem;
		border-radius: 999px;
		font-size: clamp(1.05rem, 4.6vw, 1.35rem);
		line-height: 1.15;
	}

	.cl-basket[data-option='wet'] .cl-basket-tag {
		background: #d6ecfb;
		color: #1f5f8f;
	}

	.cl-basket[data-option='dry'] .cl-basket-tag {
		background: #ffe9b8;
		color: #855214;
	}

	.cl-tag-icon {
		display: grid;
		place-items: center;
		width: 1.55rem;
		height: 1.55rem;
		flex: none;
	}

	.cl-tag-icon .wd-drop {
		width: 1.1rem;
		height: 1.1rem;
		margin: 0.08rem 0.12rem 0 0;
	}

	.cl-tag-icon .wd-sunicon {
		width: 1.05rem;
		height: 1.05rem;
		box-shadow:
			0 0 0 0.16rem #ffd166,
			0 0 0 0.3rem rgba(245, 166, 35, 0.3);
	}

	.cl-basket-word {
		white-space: nowrap;
	}

	.cl-tub {
		position: relative;
		display: block;
		width: 100%;
		max-width: 9.5rem;
		height: 3.5rem;
		margin-top: 0.08rem;
	}

	.cl-tub-rim {
		position: absolute;
		left: -0.25rem;
		right: -0.25rem;
		top: 0;
		height: 0.72rem;
		border-radius: 0.5rem;
		z-index: 2;
		box-shadow: 0 0.12rem 0.2rem rgba(60, 40, 15, 0.25);
	}

	.cl-basket[data-option='wet'] .cl-tub-rim {
		background: linear-gradient(180deg, #7cc4f2, #3f8fc8);
		border: 2px solid #2f7bb0;
	}

	.cl-basket[data-option='dry'] .cl-tub-rim {
		background: linear-gradient(180deg, #e6b877, #b67a3c);
		border: 2px solid #96622d;
	}

	.cl-tub-body {
		position: absolute;
		left: 0.1rem;
		right: 0.1rem;
		top: 0.55rem;
		bottom: 0;
		border-radius: 0.35rem 0.35rem 1rem 1rem;
		overflow: hidden;
	}

	.cl-basket[data-option='wet'] .cl-tub-body {
		background: repeating-linear-gradient(90deg, #5aa9e6 0 0.7rem, #8fc9ef 0.7rem 1.4rem);
		box-shadow: inset 0 0.35rem 0.4rem rgba(20, 70, 110, 0.28);
	}

	.cl-basket[data-option='wet'] .cl-tub-body::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 0.55rem;
		background: linear-gradient(180deg, rgba(214, 242, 255, 0.9), rgba(214, 242, 255, 0));
	}

	.cl-basket[data-option='dry'] .cl-tub-body {
		background: repeating-linear-gradient(90deg, #cf9552 0 0.7rem, #e9bd82 0.7rem 1.4rem);
		box-shadow: inset 0 0.25rem 0.35rem rgba(90, 55, 20, 0.28);
	}

	.cl-basket[data-option='dry'] .cl-tub-body::before {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			0deg,
			transparent 0 0.45rem,
			rgba(90, 55, 20, 0.18) 0.45rem 0.58rem
		);
	}

	.cl-tub-shine {
		position: absolute;
		left: 17%;
		top: 0.5rem;
		width: 0.42rem;
		height: 1.75rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.38);
		transform: rotate(8deg);
		z-index: 3;
	}

	.cl-basket.good {
		border-color: #5da85f;
		background: linear-gradient(180deg, #f4fff5, #c9efb4);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: wd-opt-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.cl-basket.good[data-option='wet'] .cl-basket-tag {
		background: #cdeecb;
		color: #2d6b32;
	}

	.cl-basket.good[data-option='dry'] .cl-basket-tag {
		background: #d9f0b4;
		color: #4a6b1c;
	}

	.cl-basket.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff3f1, #ffd3ce);
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: wd-wobble 420ms ease-in-out 1;
	}

	.cl-basket.wrong .cl-basket-tag {
		background: #ffd9d4;
		color: #a5342f;
	}

	.cl-burst {
		top: 40%;
	}

	/* ── C — Weather station dial (ws-) ───────────────────────────────────── */
	.ws-stage {
		background: linear-gradient(180deg, #cfe9fb 0%, #e4e8fb 44%, #f6e7d2 100%);
		padding: 5.6rem 0.8rem 0.95rem;
	}

	.ws-backdrop {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.ws-antenna {
		position: absolute;
		top: 0.5rem;
		right: 23%;
		width: 3rem;
		height: 3.7rem;
	}

	.ws-mast {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.22rem;
		height: 2.9rem;
		border-radius: 0.15rem;
		background: linear-gradient(180deg, #a88a74, #7d6250);
		transform: translateX(-50%);
	}

	.ws-mast::before,
	.ws-mast::after {
		content: '';
		position: absolute;
		left: 50%;
		height: 0.2rem;
		border-radius: 999px;
		background: #8a6a54;
		transform: translateX(-50%);
	}

	.ws-mast::before {
		top: 0.55rem;
		width: 1.7rem;
	}

	.ws-mast::after {
		top: 1.25rem;
		width: 1.1rem;
	}

	.ws-bulb {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.85rem;
		height: 0.85rem;
		margin-left: -0.425rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #ffd6cf, #e4574f 68%);
		box-shadow: 0 0 0.65rem rgba(228, 87, 79, 0.65);
		animation: ws-bulb-blink 2.1s ease-in-out infinite;
	}

	@keyframes ws-bulb-blink {
		0%,
		100% {
			opacity: 0.55;
			transform: scale(0.92);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	.ws-signal {
		position: absolute;
		top: 0.48rem;
		right: calc(23% + 1.07rem);
		width: 1rem;
		height: 1rem;
		border-radius: 50%;
		border: 2px solid rgba(228, 87, 79, 0.55);
		animation: ws-signal-ping 2.8s ease-out infinite;
	}

	.ws-signal-2 {
		animation-delay: -1.4s;
	}

	@keyframes ws-signal-ping {
		0% {
			transform: scale(1);
			opacity: 0.8;
		}
		100% {
			transform: scale(3.2);
			opacity: 0;
		}
	}

	.ws-cloud {
		position: absolute;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.9;
		animation: wd-cloud-drift 12s ease-in-out infinite alternate;
	}

	.ws-cloud-1 {
		top: 1.1rem;
		left: 17%;
		width: 3.3rem;
		height: 0.92rem;
		box-shadow:
			1rem 0.28rem 0 -0.18rem #ffffff,
			-0.85rem 0.28rem 0 -0.26rem #ffffff;
	}

	.ws-cloud-2 {
		top: 2.6rem;
		right: 38%;
		width: 2.3rem;
		height: 0.68rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.ws-sparkle {
		position: absolute;
		background: #ffd166;
		clip-path: polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%);
		animation: ws-sparkle-twinkle 2.4s ease-in-out infinite;
	}

	.ws-sparkle-1 {
		top: 1.4rem;
		left: 8%;
		width: 0.85rem;
		height: 0.85rem;
	}

	.ws-sparkle-2 {
		top: 3.4rem;
		right: 11%;
		width: 0.7rem;
		height: 0.7rem;
		animation-delay: -1.1s;
	}

	@keyframes ws-sparkle-twinkle {
		0%,
		100% {
			transform: scale(0.8) rotate(0deg);
			opacity: 0.55;
		}
		50% {
			transform: scale(1.15) rotate(18deg);
			opacity: 1;
		}
	}

	.ws-bunny {
		top: 1.35rem;
		left: 1.15rem;
		width: 4rem;
		height: 4rem;
	}

	.ws-console {
		position: relative;
		z-index: 3;
		max-width: 27rem;
		margin: 0 auto;
		padding: 0.8rem 0.85rem 0.9rem;
		border-radius: 1.5rem;
		border: 3px solid #c99355;
		background: linear-gradient(180deg, #fff6e6, #f7ddb6 70%, #eec994);
		box-shadow:
			0 0.45rem 0 #a8743c,
			0 0.8rem 1.1rem rgba(90, 60, 25, 0.25),
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.55);
	}

	.ws-toprow {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.9rem;
		height: 2.9rem;
		margin-bottom: 0.45rem;
	}

	.ws-lamp {
		flex: none;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		border: 2px solid #c9a679;
		background: radial-gradient(circle at 38% 32%, #fdf3e2, #e7d2b0);
		box-shadow: inset 0 0.1rem 0.2rem rgba(90, 60, 25, 0.25);
	}

	.ws-lamp.lit {
		border-color: #3f8f48;
		background: radial-gradient(circle at 38% 32%, #fff6c8, #6fd06f 55%, #3f9a4a);
		box-shadow:
			0 0 0 0.2rem rgba(93, 168, 95, 0.32),
			0 0 0.9rem 0.2rem rgba(93, 168, 95, 0.6);
	}

	.ws-gauge {
		position: relative;
		width: 5.2rem;
		height: 2.7rem;
		border-radius: 5.2rem 5.2rem 0.6rem 0.6rem;
		border: 2px solid #8fb4cc;
		background: linear-gradient(90deg, #d3ecfc 0 50%, #ffe9b8 50% 100%);
		overflow: hidden;
		box-shadow: inset 0 0.15rem 0.3rem rgba(40, 80, 110, 0.2);
	}

	.ws-gauge.set {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.4),
			inset 0 0.15rem 0.3rem rgba(40, 80, 110, 0.2);
	}

	.ws-gauge-face {
		position: absolute;
		left: 50%;
		bottom: 0.3rem;
		width: 3.6rem;
		height: 3.6rem;
		margin-left: -1.8rem;
		border-radius: 50%;
		background: conic-gradient(
			from 270deg at 50% 50%,
			rgba(255, 255, 255, 0.55) 0 90deg,
			transparent 90deg 180deg,
			rgba(255, 255, 255, 0.55) 180deg 270deg,
			transparent 270deg
		);
		pointer-events: none;
	}

	.ws-gauge-tick {
		position: absolute;
		bottom: 0.32rem;
		width: 0.16rem;
		height: 0.44rem;
		border-radius: 999px;
		background: rgba(74, 52, 46, 0.45);
		z-index: 2;
	}

	.ws-gauge-tick-l {
		left: 28%;
		transform: rotate(-32deg);
	}

	.ws-gauge-tick-r {
		right: 28%;
		transform: rotate(32deg);
	}

	.ws-needle {
		position: absolute;
		left: 50%;
		bottom: 0.42rem;
		width: 0.26rem;
		height: 1.85rem;
		margin-left: -0.13rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #e4574f, #b93a34);
		transform-origin: 50% 100%;
		transform: rotate(var(--needle, 0deg));
		animation: ws-needle-swing 3s ease-in-out infinite;
		z-index: 2;
	}

	.ws-gauge.set .ws-needle {
		animation: ws-needle-snap 420ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes ws-needle-swing {
		0%,
		100% {
			transform: rotate(-9deg);
		}
		50% {
			transform: rotate(9deg);
		}
	}

	@keyframes ws-needle-snap {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(var(--needle, 0deg));
		}
	}

	.ws-gauge-hub {
		position: absolute;
		left: 50%;
		bottom: 0.2rem;
		width: 0.7rem;
		height: 0.7rem;
		margin-left: -0.35rem;
		border-radius: 50%;
		background: #8a6a54;
		z-index: 3;
	}

	.ws-port {
		position: relative;
		width: 11rem;
		height: 11rem;
		margin: 0 auto 0.7rem;
		padding: 0.55rem;
		border-radius: 50%;
		background: conic-gradient(from 30deg, #f5c56b, #d99a3e, #f7d488, #c98a34, #f5c56b);
		box-shadow:
			0 0.3rem 0 #a8743c,
			0 0.5rem 0.8rem rgba(80, 50, 20, 0.25),
			inset 0 0.15rem 0.25rem rgba(255, 255, 255, 0.5);
	}

	.ws-port.good {
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.5rem 0.35rem rgba(245, 166, 35, 0.55),
			0 0.3rem 0 #c4841a;
		animation: ws-port-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes ws-port-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.45rem) scale(1.04);
		}
		68% {
			transform: translateY(0.1rem) scale(1.01);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.02);
		}
	}

	.ws-port-ring {
		position: absolute;
		inset: 0.28rem;
		border-radius: 50%;
		border: 2px solid rgba(255, 255, 255, 0.45);
		pointer-events: none;
		z-index: 2;
	}

	.ws-glass {
		width: 100%;
		height: 100%;
		border-radius: 50%;
		overflow: hidden;
		background: #ffffff;
		border: 3px solid #8a5a2b;
		box-shadow: inset 0 0.2rem 0.5rem rgba(0, 0, 0, 0.22);
	}

	.ws-glass :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ws-glare {
		position: absolute;
		left: 23%;
		top: 15%;
		width: 2.4rem;
		height: 0.95rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.55);
		transform: rotate(-32deg);
		pointer-events: none;
		z-index: 2;
	}

	.ws-rocker {
		position: relative;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.5rem;
		padding: 0.38rem;
		border-radius: 1.4rem;
		background: linear-gradient(180deg, #6d5a50, #4a3a33);
		box-shadow:
			inset 0 0.2rem 0.4rem rgba(0, 0, 0, 0.35),
			0 0.18rem 0 rgba(255, 255, 255, 0.25);
	}

	.ws-rocker.good {
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			inset 0 0.2rem 0.4rem rgba(0, 0, 0, 0.35);
	}

	.ws-rocker.wrong {
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.28),
			inset 0 0.2rem 0.4rem rgba(0, 0, 0, 0.35);
		animation: wd-wobble 420ms ease-in-out 1;
	}

	.ws-rocker-track {
		position: absolute;
		inset: 0.24rem;
		border-radius: 1.15rem;
		background: rgba(255, 255, 255, 0.08);
		pointer-events: none;
	}

	.ws-key {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-height: 4.9rem;
		padding: 0.45rem 0.5rem;
		border-radius: 1.05rem;
		border: 3px solid;
		font-weight: 800;
		font-size: clamp(1.1rem, 4.8vw, 1.45rem);
		line-height: 1.1;
		cursor: pointer;
		transition: transform 150ms ease;
	}

	.ws-key[data-option='wet'] {
		background: linear-gradient(180deg, #eaf6ff, #a9d8f6);
		border-color: #3f93d4;
		color: #17507c;
		box-shadow:
			0 0.28rem 0 #2f7bb0,
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.6);
	}

	.ws-key[data-option='dry'] {
		background: linear-gradient(180deg, #fff8e2, #ffd98a);
		border-color: #d9942a;
		color: #7d4c10;
		box-shadow:
			0 0.28rem 0 #b67a20,
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.6);
	}

	.ws-key:hover:not(:disabled) {
		transform: translateY(-1px);
	}

	.ws-key:active:not(:disabled) {
		transform: translateY(2px);
	}

	.ws-key:disabled {
		cursor: default;
	}

	.ws-key-icon {
		display: grid;
		place-items: center;
		width: 1.8rem;
		height: 1.8rem;
		flex: none;
	}

	.ws-key-icon .wd-drop {
		width: 1.3rem;
		height: 1.3rem;
		margin: 0.1rem 0.14rem 0 0;
	}

	.ws-key-icon .wd-sunicon {
		width: 1.25rem;
		height: 1.25rem;
		box-shadow:
			0 0 0 0.18rem #ffd166,
			0 0 0 0.34rem rgba(245, 166, 35, 0.3);
	}

	.ws-key-word {
		white-space: nowrap;
	}

	.ws-key.good {
		border-color: #5da85f;
		background: linear-gradient(180deg, #f4fff5, #c9efb4);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.4rem rgba(245, 166, 35, 0.32),
			0 0.3rem 0.7rem rgba(140, 90, 20, 0.25);
		animation: wd-opt-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ws-key.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff3f1, #ffd3ce);
		box-shadow:
			0 0 0 0.2rem #e4574f,
			0 0 0 0.38rem rgba(228, 87, 79, 0.26);
		animation: wd-wobble 420ms ease-in-out 1;
	}

	.ws-burst {
		top: 44%;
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
		white-space: nowrap;
	}

	.proto-state dt {
		flex: none;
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
	}

	.cue-grid {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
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
		padding: 0.3rem;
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

	.cue-item figcaption {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.08rem;
		font-size: 0.6rem;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.cue-item figcaption .cue-shared {
		padding: 0.04rem 0.36rem;
		border-radius: 999px;
		background: #e8f3fd;
		border: 1px solid #b9d9ee;
		color: #3b6c88;
		font-size: 0.54rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}

	.cue-item[data-answer='dry'] .cue-shared {
		background: #fff1d6;
		border-color: #efd49c;
		color: #8f5a1e;
	}

	/* ── Dev switcher ──────────────────────────────────────────────────────── */
	.proto-switcher {
		position: fixed;
		left: 50%;
		bottom: calc(0.75rem + env(safe-area-inset-bottom));
		transform: translateX(-50%);
		z-index: 100;
		display: flex;
		align-items: center;
		gap: 0.35rem;
		max-width: calc(100vw - 0.75rem);
		padding: 0.3rem 0.4rem;
		border-radius: 999px;
		background: #2c2420;
		color: #fff7ec;
		box-shadow:
			0 0.6rem 1.4rem rgba(40, 25, 10, 0.35),
			0 0 0 2px rgba(255, 247, 236, 0.16);
		font-size: 0.78rem;
		font-weight: 700;
		white-space: nowrap;
	}

	.proto-switcher-arrow {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.8rem;
		height: 2.8rem;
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
		flex: 0 1 auto;
		overflow: hidden;
		text-overflow: ellipsis;
		text-align: center;
		line-height: 1.2;
		padding: 0 0.1rem;
	}

	.proto-switcher-tabs {
		flex: none;
		display: flex;
		gap: 0.2rem;
	}

	.proto-switcher-tab {
		display: grid;
		place-items: center;
		width: 2.8rem;
		height: 2.8rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.14);
		color: #fff7ec;
		font: inherit;
		font-size: 0.82rem;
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
			padding: 0.9rem 0.95rem;
		}

		.proto-banner h1 {
			font-size: 1.45rem;
		}

		.proto-tabs {
			gap: 0.4rem;
		}

		.proto-tab {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.3rem;
			padding: 0.5rem 0.5rem;
			min-height: 44px;
		}

		.proto-tab-copy strong {
			font-size: 0.8rem;
		}

		.proto-tab-copy small {
			font-size: 0.66rem;
		}

		.proto-play-card {
			padding: 0.95rem 0.8rem 0.85rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.wd-prompt {
			font-size: 1.32rem;
		}

		.wd-hint {
			font-size: 0.82rem;
		}

		.wd-stage {
			border-radius: 1.15rem;
		}

		/* A — Pond pads */
		.pd-stage {
			padding: 0.3rem 0.45rem 0.75rem;
		}

		.pd-top {
			height: 4.1rem;
		}

		.pd-bunny {
			top: 0.45rem;
			left: 0.55rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.pd-sun {
			top: 0.6rem;
			right: 1.1rem;
			width: 2.3rem;
			height: 2.3rem;
		}

		.pd-cloud-1 {
			top: 1rem;
			left: 26%;
			width: 2.9rem;
			height: 0.82rem;
		}

		.pd-cloud-2 {
			top: 2.2rem;
			left: 48%;
			width: 2.2rem;
			height: 0.62rem;
		}

		.pd-grass {
			top: 4.35rem;
		}

		.pd-water {
			top: 5.4rem;
		}

		.pd-hill-1 {
			top: 2.3rem;
			height: 3.2rem;
		}

		.pd-hill-2 {
			top: 2rem;
			height: 3.5rem;
		}

		.pd-reed-1 {
			left: 0.5rem;
			top: 7.2rem;
			height: 3.6rem;
		}

		.pd-reed-2 {
			left: 1.2rem;
			top: 8rem;
			height: 2.8rem;
		}

		.pd-reed-3 {
			right: 0.55rem;
			top: 7.5rem;
			height: 3.3rem;
		}

		.pd-lily-1 {
			left: 4%;
			top: 8.9rem;
		}

		.pd-lily-2 {
			right: 4%;
			top: 10.1rem;
		}

		.pd-ripple-1 {
			left: 10%;
			top: 6.4rem;
		}

		.pd-ripple-2 {
			right: 8%;
			top: 7.2rem;
		}

		.pd-dragonfly-1 {
			top: 1.1rem;
			left: 35%;
		}

		.pd-dragonfly-2 {
			top: 2.6rem;
			right: 24%;
		}

		.pd-frame {
			padding: 0.36rem;
			border-radius: 1.05rem;
		}

		.pd-art {
			width: 8.2rem;
			height: 8.2rem;
		}

		.pd-tape {
			width: 1.9rem;
			height: 0.75rem;
			top: -0.55rem;
		}

		.pd-tape-l {
			left: -0.85rem;
		}

		.pd-tape-r {
			right: -0.85rem;
		}

		.pd-lotus-1 {
			top: 3.65rem;
			right: 17%;
		}

		.pd-lotus-2 {
			top: 3.7rem;
			right: 11%;
		}

		.pd-pads {
			gap: 0.55rem;
			margin-top: 0.75rem;
		}

		.pd-pad {
			min-height: 4.6rem;
			gap: 0.4rem;
			padding: 0.4rem 0.35rem;
			border-radius: 1.05rem;
		}

		.pd-pad-icon {
			width: 1.55rem;
			height: 1.55rem;
		}

		.pd-pad-icon .wd-drop {
			width: 1.15rem;
			height: 1.15rem;
			margin-right: 0.1rem;
		}

		.pd-pad-icon .wd-sunicon {
			width: 1.1rem;
			height: 1.1rem;
			box-shadow:
				0 0 0 0.16rem #ffd166,
				0 0 0 0.3rem rgba(245, 166, 35, 0.3);
		}

		/* B — Clothesline baskets */
		.cl-stage {
			padding: 9.55rem 0.45rem 0.75rem;
		}

		.cl-sun {
			top: 0.55rem;
			right: 25%;
			width: 2rem;
			height: 2rem;
		}

		.cl-cloud-1 {
			top: 0.95rem;
			left: 24%;
			width: 2.6rem;
			height: 0.75rem;
		}

		.cl-cloud-2 {
			top: 2.15rem;
			right: 35%;
			width: 1.9rem;
			height: 0.56rem;
		}

		.cl-hill-1 {
			top: 3.9rem;
			height: 3rem;
		}

		.cl-hill-2 {
			top: 3.5rem;
			height: 3.4rem;
		}

		.cl-grass {
			top: 5.9rem;
		}

		.cl-bunting {
			left: 7%;
			right: 7%;
		}

		.cl-bunting i {
			width: 0.68rem;
			height: 0.76rem;
		}

		.cl-post {
			top: 0.8rem;
			bottom: 0.6rem;
			width: 0.45rem;
		}

		.cl-post-l {
			left: 0.45rem;
		}

		.cl-post-r {
			right: 0.45rem;
		}

		.cl-line {
			top: 0.85rem;
			height: 8.9rem;
		}

		.cl-rope {
			left: 0.85rem;
			right: 0.85rem;
			top: 0.42rem;
			height: 2rem;
		}

		.cl-hang {
			top: 0.68rem;
			width: 7.6rem;
		}

		.cl-card {
			padding: 0.34rem;
			border-radius: 1rem;
		}

		.cl-art {
			width: 6.8rem;
			height: 6.8rem;
		}

		.cl-peg {
			top: -0.5rem;
			width: 0.42rem;
			height: 1.15rem;
		}

		.cl-peg-l {
			left: 0.85rem;
		}

		.cl-peg-r {
			right: 0.85rem;
		}

		.cl-bunny {
			left: 0.75rem;
			top: 4.7rem;
			width: 3rem;
			height: 3rem;
		}

		.cl-butterfly {
			top: 2.7rem;
			left: 61%;
		}

		.cl-bubble-1 {
			left: 10%;
			top: 4.8rem;
			width: 0.7rem;
			height: 0.7rem;
		}

		.cl-bubble-2 {
			left: 17%;
			top: 6rem;
			width: 0.5rem;
			height: 0.5rem;
		}

		.cl-bubble-3 {
			right: 11%;
			top: 5.4rem;
			width: 0.6rem;
			height: 0.6rem;
		}

		.cl-flower-1 {
			left: 0.5rem;
			bottom: 0.35rem;
		}

		.cl-flower-2 {
			right: 0.55rem;
			bottom: 0.4rem;
		}

		.cl-baskets {
			gap: 0.55rem;
		}

		.cl-basket {
			min-height: 7.5rem;
			gap: 0.26rem;
			padding: 0.42rem 0.35rem 0.5rem;
			border-radius: 1rem;
		}

		.cl-basket-tag {
			gap: 0.3rem;
			padding: 0.14rem 0.42rem 0.14rem 0.36rem;
		}

		.cl-tag-icon {
			width: 1.3rem;
			height: 1.3rem;
		}

		.cl-tub {
			height: 3.1rem;
		}

		.cl-tub-rim {
			left: -0.15rem;
			right: -0.15rem;
			height: 0.62rem;
		}

		.cl-tub-body {
			left: 0.06rem;
			right: 0.06rem;
			top: 0.48rem;
		}

		/* C — Weather station dial */
		.ws-stage {
			padding: 4.6rem 0.45rem 0.75rem;
		}

		.ws-bunny {
			top: 1rem;
			left: 0.65rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.ws-antenna {
			top: 0.4rem;
			right: 20%;
			height: 3.1rem;
		}

		.ws-mast {
			height: 2.3rem;
		}

		.ws-signal {
			top: 0.34rem;
			right: calc(20% + 1.08rem);
		}

		.ws-cloud-1 {
			top: 0.9rem;
			left: 30%;
			width: 2.5rem;
			height: 0.72rem;
		}

		.ws-cloud-2 {
			top: 2.2rem;
			right: 40%;
			width: 1.8rem;
			height: 0.54rem;
		}

		.ws-sparkle-1 {
			top: 1rem;
			left: 24%;
			width: 0.65rem;
			height: 0.65rem;
		}

		.ws-sparkle-2 {
			top: 2.9rem;
			right: 8%;
			width: 0.55rem;
			height: 0.55rem;
		}

		.ws-console {
			padding: 0.62rem 0.55rem 0.7rem;
			border-radius: 1.25rem;
		}

		.ws-toprow {
			gap: 0.6rem;
			height: 2.5rem;
			margin-bottom: 0.35rem;
		}

		.ws-lamp {
			width: 1.05rem;
			height: 1.05rem;
		}

		.ws-gauge {
			width: 4.6rem;
			height: 2.4rem;
		}

		.ws-needle {
			height: 1.65rem;
		}

		.ws-port {
			width: 9.3rem;
			height: 9.3rem;
			padding: 0.46rem;
			margin-bottom: 0.6rem;
		}

		.ws-rocker {
			gap: 0.4rem;
			padding: 0.32rem;
			border-radius: 1.2rem;
		}

		.ws-key {
			min-height: 4.5rem;
			gap: 0.32rem;
			padding: 0.4rem 0.3rem;
			border-radius: 0.95rem;
		}

		.ws-key-icon {
			width: 1.5rem;
			height: 1.5rem;
		}

		.ws-key-icon .wd-drop {
			width: 1.1rem;
			height: 1.1rem;
		}

		.ws-key-icon .wd-sunicon {
			width: 1.05rem;
			height: 1.05rem;
			box-shadow:
				0 0 0 0.16rem #ffd166,
				0 0 0 0.3rem rgba(245, 166, 35, 0.3);
		}

		/* Win card + tray */
		.wd-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.cue-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.45rem;
		}

		.proto-switcher {
			gap: 0.25rem;
			padding: 0.25rem 0.3rem;
			font-size: 0.72rem;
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
		.proto-shell :global(.idle-drift),
		.proto-shell :global(.idle-pulse),
		.proto-shell :global(.idle-shine),
		.proto-shell :global(.wet-dry-art *),
		.proto-shell :global(.btn),
		.pd-sun,
		.pd-cloud,
		.pd-dragonfly,
		.pd-ripple,
		.pd-bunny.hop,
		.pd-frame.good,
		.wd-opt.good,
		.wd-opt.wrong,
		.wd-burst,
		.wd-spark,
		.cl-sun,
		.cl-card,
		.cl-card.good,
		.cl-bunting i,
		.cl-bubble,
		.cl-butterfly,
		.cl-bunny.hop,
		.ws-bulb,
		.ws-signal,
		.ws-cloud,
		.ws-sparkle,
		.ws-needle,
		.ws-gauge.set .ws-needle,
		.ws-port.good,
		.ws-rocker.wrong,
		.ws-bunny.hop,
		.wd-win-cue :global(svg) {
			animation: none !important;
		}

		.wd-burst {
			display: none !important;
		}

		.wd-opt.good,
		.wd-opt.wrong,
		.pd-bunny.hop,
		.cl-bunny.hop,
		.ws-bunny.hop {
			transform: none !important;
		}

		.ws-gauge.set .ws-needle {
			transform: rotate(var(--needle, 0deg)) !important;
		}
	}
</style>
