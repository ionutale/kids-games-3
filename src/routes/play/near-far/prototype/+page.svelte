<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Near or far redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared NearFarArt,
	 * BunnyFace (face.happy), FruitArt (apple + watermelon win stickers) and Confetti:
	 *   A Camera viewfinder (vf-) — sunny sky, wooden viewfinder, two word tiles below.
	 *   B Sort the picture (sp-) — sunny meadow, picture card, wooden sorting counter, 2 pads.
	 *   C Distance lever (dl-) — telescope lens, wooden distance lever with a stop each end.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		SHARED_SCENES,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		type NearFarDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/near-far-prototype.js';
	import type { NearFarId } from '#lib/near-far.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import NearFarArt from '#lib/components/NearFarArt.svelte';
	import { playSfx } from '#lib/sound.js';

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

	/** `page.url.searchParams` is unavailable while prerendering, so fall back to A there. */
	function readVariant(): PrototypeMechanicKey {
		try {
			const value = page.url.searchParams.get('variant');
			return isPrototypeKey(value) ? value : 'A';
		} catch {
			return 'A';
		}
	}

	let iteration = $state<PrototypeMechanicKey>(readVariant());
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/near-far', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let hydrated = $state(false);
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<NearFarId | null>(null);
	let wrongValue = $state<NearFarId | null>(null);
	let misses = $state(0);
	let dragX = $state(0);
	let dragging = $state(false);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
	);

	function labelFor(value: NearFarId): string {
		return value === 'near' ? m.nearfar_near() : m.nearfar_far();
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
		wrongValue = null;
		misses = 0;
		dragX = 0;
		dragging = false;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: NearFarId): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			picked = value;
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
			picked = value;
			wrongValue = value;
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

	// ── C — distance lever drag + keyboard ──────────────────────────────────
	function railRatio(event: PointerEvent): number {
		const rail = event.currentTarget as HTMLElement;
		const rect = rail.getBoundingClientRect();
		const half = rect.width / 2;
		if (half <= 0) return 0;
		const raw = (event.clientX - (rect.left + half)) / half;
		return Math.max(-1, Math.min(1, raw));
	}

	function onRailDown(event: PointerEvent): void {
		if (!alive || done || feedback !== null) return;
		if (event.button !== undefined && event.button !== 0) return;
		const rail = event.currentTarget as HTMLElement;
		dragging = true;
		dragX = railRatio(event);
		try {
			rail.setPointerCapture(event.pointerId);
		} catch {
			/* capture is best-effort */
		}
		event.preventDefault();
	}

	function onRailMove(event: PointerEvent): void {
		if (!dragging) return;
		dragX = railRatio(event);
	}

	function onRailUp(event: PointerEvent): void {
		if (!dragging) return;
		const final = railRatio(event);
		dragging = false;
		dragX = 0;
		if (!alive || done || feedback !== null) return;
		if (final <= -0.25) answer(current.options[0]);
		else if (final >= 0.25) answer(current.options[1]);
	}

	function onRailCancel(): void {
		dragging = false;
		dragX = 0;
	}

	function onRailKey(event: KeyboardEvent): void {
		if (!alive || done || feedback !== null) return;
		if (event.key === 'ArrowLeft') {
			event.preventDefault();
			event.stopPropagation();
			answer(current.options[0]);
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			event.stopPropagation();
			answer(current.options[1]);
		}
	}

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
		// Marker for the prototype test harness: events only work once hydrated.
		hydrated = true;
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: NearFarDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} / ${b.answer} · options [${b.options.join(', ')}]`;
	}

	const statePanel = $derived.by(() => {
		if (done) {
			return {
				board: `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`,
				summary: '—',
				completed: '—',
				choice: '—',
				result: 'done',
				misses
			};
		}
		return {
			board: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			summary: `${current.scene} → ${current.answer}`,
			completed: correct ? '1 / 1' : '0 / 1',
			choice: correct
				? `Picked ${picked} ✓`
				: wrongActive
					? `Picked ${wrongValue} · not ${current.answer}`
					: '—',
			result: feedback ?? 'idle',
			misses
		};
	});
</script>

{#snippet sparks(extra: string)}
	<span class="nf-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="nf-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done nf-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="nf-win-art" aria-hidden="true">
			<span class="nf-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="nf-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="nf-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Near or far redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-hydrated={hydrated ? 'true' : 'false'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Near or far — mechanics</h1>
		<p>
			Learning goal: <strong>{m.nearfar_desc()}</strong> Existing shape: one
			<code>NearFarArt</code> scene with a localized prompt <code>nearfar_prompt</code>
			(<strong class="proto-prompt">“{m.nearfar_prompt()}”</strong>), hint <code>nearfar_hint</code>
			(<strong class="proto-hint">“{m.nearfar_hint()}”</strong>) and two word options
			<code>nearfar_near</code>
			(<strong>{m.nearfar_near()}</strong>) / <code>nearfar_far</code>
			(<strong>{m.nearfar_far()}</strong>) in shuffled order. <code>SCENE_ANSWER</code> maps the 6
			scenes (ball-near, tree-far, bird-near, moon-far, car-near, hill-far) to near or far;
			<code>NEAR_FAR_LEVELS</code> sets the scenes per level and <code>pickRounds</code> deals
			<code>NEAR_FAR_ROUNDS</code> ({TOTAL_HONEY_PIPS}) rounds with a shuffled scene order and
			option order. This round prototypes three genuinely different mechanics over the same four
			demo boards mirroring the level ladder (levels 1, 4, 7, 10) and validated against
			<code>NEAR_FAR_LEVELS</code>/<code>pickRounds</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Camera viewfinder</strong>
			— a sunny sky with clouds, hills, butterflies and the shared Bunny as photographer; a wooden camera
			viewfinder holds the shared <code>NearFarArt</code> picture and two big word tiles sit
			underneath. Tap the word that matches the picture: the frame glows honey, the picture zooms
			big for near or shrinks small for far, a honey badge shows the localized answer word, 6 sparks
			fly and Bunny hops.
			<strong>B Sort the picture</strong>
			— a sunny meadow with a wooden sorting counter and the shared Bunny as sorter; the picture card
			floats above two sorting pads (a big close-up pad and a small far pad) labelled with the localized
			Near/Far words. Tap a pad to sort the card: the card flies into the pad, the pad glows honey with
			the badge, 6 sparks fly and Bunny hops.
			<strong>C Distance lever</strong>
			— a telescope lens holds the shared <code>NearFarArt</code> picture with the shared Bunny as
			spotter; a wooden distance lever sits below with the knob in the middle and a big stop at each
			end (first option left, second option right). Drag the knob, tap a stop or use ←/→ on the
			rail: the knob snaps to that end, the picture zooms big for near or shrinks small for far, a
			honey badge shows the localized answer word, 6 sparks fly and Bunny hops. Every right answer
			gives localized <code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>), 6
			sparks,
			<code>playSfx('correct')</code> and a 1040 ms honey-pip hold (140 ms after the tap the hold
			pip fills — instantly under reduced motion — and the board advances when the full 1040 ms hold
			ends); every wrong answer gives localized
			<code>tryAgain</code> “{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble,
			<code>playSfx('wrong')</code> and a 900 ms lock on the options (no fail state, misses
			counted). The 4th-board win card shows <code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon stickers in a dashed frame, 3 stars
			and Play again. Shared art only: <code>NearFarArt</code> (the 6 scene drawings),
			<code>BunnyFace</code> (<code>face.happy</code>), <code>FruitArt</code> (apple + watermelon
			win stickers) and <code>Confetti</code> — existing shared components and art keys, no new art keys
			or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Near or far mechanics">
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
				<h2 class="proto-title">{m.nearfar_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips nf-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip nf-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="nf-prompt"><strong class="nf-ask">{m.nearfar_prompt()}</strong></p>
				<p class="nf-hint">{m.nearfar_hint()}</p>
				<p class="nf-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Camera viewfinder ─────────────────────────────────── -->
				<div
					class="nf-stage vf-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="vf-scene" aria-hidden="true">
							<span class="vf-sun"></span>
							<span class="vf-cloud vf-cloud-1"></span>
							<span class="vf-cloud vf-cloud-2"></span>
							<span class="vf-hill vf-hill-1"></span>
							<span class="vf-hill vf-hill-2"></span>
							<span class="vf-butterfly vf-butterfly-1"></span>
							<span class="vf-butterfly vf-butterfly-2"></span>
						</div>
						<div class="vf-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="vf-camera">
							<div class="vf-frame" class:glow={correct} class:shake={wrongActive}>
								<span class="vf-shutter" aria-hidden="true"></span>
								<span class="vf-label" aria-hidden="true">LUMI</span>
								<span class="vf-flash" aria-hidden="true"></span>
								<div class="vf-view">
									<div
										class="vf-art"
										class:zoom-near={correct && current.answer === 'near'}
										class:zoom-far={correct && current.answer === 'far'}
									>
										<NearFarArt scene={current.scene} />
									</div>
								</div>
								{#if correct}
									<span class="nf-answer-badge vf-badge" data-answer-word={current.answer}>
										{labelFor(current.answer)}
									</span>
									{@render sparks('nf-burst vf-burst')}
								{/if}
							</div>
						</div>
						<div class="vf-options" role="group" aria-label={m.nearfar_prompt()}>
							{#each current.options as option (option)}
								<button
									type="button"
									class="nf-option vf-option"
									class:good={correct && option === current.answer}
									class:wrong={wrongActive && option === wrongValue}
									data-option={option}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									{labelFor(option)}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Sort the picture ──────────────────────────────────── -->
				<div
					class="nf-stage sp-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sp-scene" aria-hidden="true">
							<span class="sp-sun"></span>
							<span class="sp-cloud sp-cloud-1"></span>
							<span class="sp-cloud sp-cloud-2"></span>
							<span class="sp-hill sp-hill-1"></span>
							<span class="sp-hill sp-hill-2"></span>
							<span class="sp-butterfly sp-butterfly-1"></span>
							<span class="sp-flower sp-flower-1"></span>
							<span class="sp-flower sp-flower-2"></span>
						</div>
						<div class="sp-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="sp-card-row">
							<div
								class="sp-card"
								class:fly-left={correct && current.options[0] === current.answer}
								class:fly-right={correct && current.options[1] === current.answer}
								class:shake={wrongActive}
							>
								<span class="sp-tape" aria-hidden="true"></span>
								<div class="sp-card-art">
									<NearFarArt scene={current.scene} />
								</div>
							</div>
						</div>
						<div class="sp-counter">
							<div class="sp-pads" role="group" aria-label={m.nearfar_prompt()}>
								{#each current.options as option, index (option)}
									{@const chosen = correct && option === current.answer}
									<button
										type="button"
										class="nf-option sp-pad"
										class:pad-near={option === 'near'}
										class:pad-far={option === 'far'}
										class:good={chosen}
										class:wrong={wrongActive && option === wrongValue}
										data-option={option}
										data-pad-index={index}
										data-pad-word={option}
										disabled={feedback !== null}
										onclick={() => answer(option)}
									>
										<span class="sp-pad-icon" aria-hidden="true">
											{#if option === 'near'}
												<span class="sp-lens"><span class="sp-lens-grip"></span></span>
											{:else}
												<span class="sp-horizon"><i></i><i></i><i></i></span>
											{/if}
										</span>
										<span class="sp-pad-word">{labelFor(option)}</span>
										{#if chosen}
											<span class="nf-answer-badge sp-pad-badge" data-answer-word={option}>
												{labelFor(option)}
											</span>
											{@render sparks('nf-burst sp-burst')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Distance lever ────────────────────────────────────── -->
				<div
					class="nf-stage dl-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="dl-scene" aria-hidden="true">
							<span class="dl-sun"></span>
							<span class="dl-cloud dl-cloud-1"></span>
							<span class="dl-hill dl-hill-1"></span>
							<span class="dl-hill dl-hill-2"></span>
							<span class="dl-butterfly dl-butterfly-1"></span>
						</div>
						<div class="dl-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="dl-scope" class:glow={correct} class:shake={wrongActive}>
							<div class="dl-lens">
								<div
									class="dl-art"
									class:zoom-near={correct && current.answer === 'near'}
									class:zoom-far={correct && current.answer === 'far'}
								>
									<NearFarArt scene={current.scene} />
								</div>
							</div>
							{#if correct}
								<span class="nf-answer-badge dl-badge" data-answer-word={current.answer}>
									{labelFor(current.answer)}
								</span>
								{@render sparks('nf-burst dl-burst')}
							{/if}
						</div>
						<div
							class="dl-lever"
							class:good={correct}
							class:wrong={wrongActive}
							role="group"
							aria-label={m.nearfar_prompt()}
						>
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								<button
									type="button"
									class="nf-option dl-stop dl-stop-{index === 0 ? 'left' : 'right'}"
									class:good={chosen}
									class:wrong={wrongActive && option === wrongValue}
									data-option={option}
									data-side={index === 0 ? 'left' : 'right'}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									{labelFor(option)}
								</button>
								{#if index === 0}
									<div
										class="dl-rail"
										class:dragging
										role="slider"
										tabindex="0"
										aria-label="Distance lever"
										aria-valuemin="0"
										aria-valuemax="1"
										aria-valuenow={correct ? (current.answer === current.options[0] ? 0 : 1) : 0.5}
										aria-valuetext={m.nearfar_prompt()}
										style={`--drag-x:${dragX};`}
										onpointerdown={onRailDown}
										onpointermove={onRailMove}
										onpointerup={onRailUp}
										onpointercancel={onRailCancel}
										onkeydown={onRailKey}
									>
										<span class="dl-notch" aria-hidden="true"></span>
										<span
											class="dl-knob"
											class:at-left={correct && current.answer === current.options[0]}
											class:at-right={correct && current.answer === current.options[1]}
											class:dragging
											class:wrong={wrongActive}
											aria-hidden="true"
										></span>
									</div>
								{/if}
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback nf-feedback"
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
					<dt>Prompt / answer</dt>
					<dd data-state="summary">{statePanel.summary}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Near or far">
		<h2>
			Shared art reused
			<small>
				The 6 existing <code>NearFarArt</code> scenes, the shared <code>BunnyFace</code>
				(<code>face.happy</code>) and the realistic <code>FruitArt</code> apple + watermelon win stickers
				— no new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each SHARED_SCENES as scene, index (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art"><NearFarArt {scene} /></span>
					<figcaption>
						<code>scene: {scene}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-art="face.happy">
				<span class="cue-art"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="fruit.apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="fruit.watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" i={2} /></span>
				<figcaption>
					<code>fruit.watermelon</code><small class="cue-shared">shared</small>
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

	.nf-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.nf-pips .nf-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.nf-pips .nf-pip.full {
		transform: scale(1.12);
	}

	.nf-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.nf-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.nf-helper {
		margin: 0.35rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.32rem 0.6rem;
		border-radius: 0.8rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.nf-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.nf-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared near/far stage pieces ──────────────────────────────────────── */
	.nf-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.nf-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.nf-bunny,
	.vf-bunny,
	.sp-bunny,
	.dl-bunny {
		position: absolute;
		z-index: 3;
	}

	.vf-bunny :global(svg),
	.sp-bunny :global(svg),
	.dl-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.vf-bunny.hop,
	.sp-bunny.hop,
	.dl-bunny.hop {
		animation: nf-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.nf-option {
		position: relative;
		border: 2px solid #d9b077;
		color: #6b3f14;
		font-family: inherit;
		font-weight: 800;
		line-height: 1.15;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 140ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.nf-option:disabled {
		cursor: default;
	}

	.nf-option:active:not(:disabled) {
		transform: translateY(0.14rem);
	}

	.nf-option.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.2rem #f5a623,
			0 0 0 0.38rem rgba(245, 166, 35, 0.32),
			0 0.4rem 0.8rem rgba(140, 90, 20, 0.22) !important;
		animation: nf-option-pop 420ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.nf-option.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.2rem #e4574f,
			0 0 0 0.36rem rgba(228, 87, 79, 0.28),
			0 0.3rem 0.6rem rgba(140, 60, 50, 0.2) !important;
		animation: nf-option-wobble 420ms ease-in-out 1;
	}

	.vf-option.good,
	.sp-pad.good,
	.dl-stop.good {
		background: linear-gradient(180deg, #fff6d8, #ffdf9e);
		color: #6b3f14;
	}

	.vf-option.wrong,
	.sp-pad.wrong,
	.dl-stop.wrong {
		background: linear-gradient(180deg, #fff1ef, #ffd9d4);
		color: #b93a34;
	}

	.nf-answer-badge {
		position: absolute;
		left: 50%;
		top: calc(100% - 0.45rem);
		transform: translateX(-50%);
		z-index: 7;
		padding: 0.16rem 0.62rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.18rem 0.4rem rgba(140, 90, 20, 0.26);
		pointer-events: none;
		animation: nf-badge-pop 340ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.nf-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.nf-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: nf-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.nf-spark:nth-child(2n) {
		background: #ffd166;
	}

	.nf-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.nf-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared keyframes ──────────────────────────────────────────────────── */
	@keyframes nf-option-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.07) translateY(-2px);
		}
		100% {
			transform: scale(1.02);
		}
	}

	@keyframes nf-option-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.28rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.26rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.2rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.15rem) rotate(1deg);
		}
	}

	@keyframes nf-wobble {
		0%,
		100% {
			transform: translate(-50%, -50%) translateX(0) rotate(0);
		}
		20% {
			transform: translate(-50%, -50%) translateX(-0.3rem) rotate(-5deg);
		}
		40% {
			transform: translate(-50%, -50%) translateX(0.28rem) rotate(4deg);
		}
		60% {
			transform: translate(-50%, -50%) translateX(-0.22rem) rotate(-3deg);
		}
		80% {
			transform: translate(-50%, -50%) translateX(0.16rem) rotate(2deg);
		}
	}

	@keyframes nf-frame-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		22% {
			transform: translateX(-0.32rem) rotate(-1.4deg);
		}
		44% {
			transform: translateX(0.3rem) rotate(1.2deg);
		}
		66% {
			transform: translateX(-0.22rem) rotate(-0.8deg);
		}
		84% {
			transform: translateX(0.14rem) rotate(0.4deg);
		}
	}

	@keyframes nf-bunny-hop {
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

	@keyframes nf-badge-pop {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(0.25rem) scale(0.6);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	@keyframes nf-sp-badge-pop {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(-0.25rem) scale(0.6);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	@keyframes nf-spark-fly {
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

	@keyframes nf-sun-pulse {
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

	@keyframes nf-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes nf-butterfly-flutter {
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

	@keyframes nf-card-drift {
		0%,
		100% {
			transform: translateY(0) rotate(-1.5deg);
		}
		50% {
			transform: translateY(-0.32rem) rotate(1.5deg);
		}
	}

	/* ── Shared ambient pieces ─────────────────────────────────────────────── */
	.vf-cloud,
	.sp-cloud,
	.dl-cloud {
		position: absolute;
		width: 4rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.25rem 0.32rem 0 -0.2rem #ffffff,
			-1.05rem 0.32rem 0 -0.3rem #ffffff;
		animation: nf-cloud-drift 11s ease-in-out infinite alternate;
	}

	.vf-hill,
	.sp-hill,
	.dl-hill {
		position: absolute;
		bottom: 0;
		border-radius: 50% 50% 0 0;
	}

	.vf-butterfly,
	.sp-butterfly,
	.dl-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.92rem;
		height: 0.68rem;
		animation: nf-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.vf-butterfly::before,
	.vf-butterfly::after,
	.sp-butterfly::before,
	.sp-butterfly::after,
	.dl-butterfly::before,
	.dl-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.53rem;
		height: 0.66rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.vf-butterfly::before,
	.sp-butterfly::before,
	.dl-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.vf-butterfly::after,
	.sp-butterfly::after,
	.dl-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.sp-flower {
		position: absolute;
		z-index: 5;
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.42rem 0 0 -0.12rem #ffffff,
			-0.42rem 0 0 -0.12rem #ffffff,
			0 0.42rem 0 -0.12rem #ffffff,
			0 -0.42rem 0 -0.12rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}

	/* ── A — Camera viewfinder (vf-) ───────────────────────────────────────── */
	.vf-stage {
		background: linear-gradient(
			180deg,
			#b9e0fb 0%,
			#dff1ff 26%,
			#e9f7ff 48%,
			#cfecc0 72%,
			#a9d888 100%
		);
		padding: 0.45rem 0.65rem 0.85rem;
	}

	.vf-scene,
	.sp-scene,
	.dl-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.vf-sun,
	.sp-sun,
	.dl-sun {
		position: absolute;
		top: 0.65rem;
		right: 1.35rem;
		width: 2.55rem;
		height: 2.55rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: nf-sun-pulse 3.6s ease-in-out infinite;
	}

	.vf-cloud-1 {
		top: 1.05rem;
		left: 34%;
	}

	.vf-cloud-2 {
		top: 2.25rem;
		left: 58%;
		width: 2.8rem;
		height: 0.78rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.vf-hill-1 {
		left: -10%;
		width: 46%;
		height: 3.6rem;
		background: #b4dd8c;
	}

	.vf-hill-2 {
		right: -10%;
		width: 48%;
		height: 4rem;
		background: #9fd175;
	}

	.vf-butterfly-1 {
		top: 1.45rem;
		left: 48%;
	}

	.vf-butterfly-2 {
		top: 2.5rem;
		left: 68%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.vf-bunny {
		top: 0.8rem;
		left: 1rem;
		width: 3.9rem;
		height: 3.9rem;
	}

	.vf-camera {
		position: relative;
		z-index: 2;
		max-width: 26rem;
		margin: 3.9rem auto 0;
	}

	.vf-frame {
		position: relative;
		padding: 1.7rem 0.85rem 0.85rem;
		border-radius: 1.5rem;
		background: linear-gradient(180deg, #e2b073, #c98f4d 55%, #b97c42);
		box-shadow:
			0 0.42rem 0 #8f5b28,
			0 0.7rem 1.05rem rgba(80, 45, 15, 0.24),
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.5);
		transition:
			box-shadow 200ms ease,
			transform 200ms ease;
	}

	.vf-frame.glow {
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.6rem 0.35rem rgba(245, 166, 35, 0.5),
			0 0.42rem 0 #8f5b28,
			0 0.7rem 1.05rem rgba(80, 45, 15, 0.24);
	}

	.vf-frame.shake {
		animation: nf-frame-wobble 420ms ease-in-out 1;
	}

	.vf-shutter {
		position: absolute;
		top: 0.42rem;
		left: 1.05rem;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff3d0, #f5a623 65%, #d98a1f);
		box-shadow: 0 0.12rem 0.2rem rgba(80, 45, 15, 0.3);
	}

	.vf-flash {
		position: absolute;
		top: 0.45rem;
		right: 1.05rem;
		width: 1.5rem;
		height: 0.72rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #fff8e8, #ffe2a8);
		box-shadow: inset 0 0 0 2px rgba(185, 124, 66, 0.5);
	}

	.vf-label {
		position: absolute;
		top: 0.55rem;
		left: 50%;
		transform: translateX(-50%);
		font-size: 0.56rem;
		font-weight: 800;
		letter-spacing: 0.16em;
		color: rgba(255, 247, 236, 0.82);
	}

	.vf-view {
		position: relative;
		width: min(100%, 14.5rem);
		aspect-ratio: 1;
		margin: 0 auto;
		border-radius: 1rem;
		overflow: hidden;
		background: #bfe0f4;
		box-shadow:
			inset 0 0.18rem 0.45rem rgba(60, 35, 15, 0.35),
			0 0.12rem 0 rgba(255, 240, 215, 0.35);
	}

	.vf-art {
		width: 100%;
		height: 100%;
		transform-origin: center;
		transition: transform 280ms cubic-bezier(0.3, 1.3, 0.5, 1);
	}

	.vf-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.vf-art.zoom-near {
		transform: scale(1.28);
	}

	.vf-art.zoom-far {
		transform: scale(0.62);
	}

	.vf-badge {
		top: calc(100% - 0.62rem);
	}

	.vf-burst {
		left: 50%;
		top: 50%;
	}

	.vf-options {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem;
		max-width: 24rem;
		margin: 1.15rem auto 0;
	}

	.vf-option {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 3.3rem;
		padding: 0.5rem 0.85rem;
		border-radius: 1.1rem;
		background: linear-gradient(180deg, #fffaf0, #ffe9c2);
		font-size: 1.35rem;
		box-shadow:
			0 0.3rem 0 #c58a4d,
			0 0.42rem 0.75rem rgba(80, 45, 15, 0.18);
	}

	.vf-option::before {
		content: '';
		display: inline-block;
		flex: none;
		width: 0.62rem;
		height: 0.62rem;
		margin-right: 0.45rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.45);
	}

	/* ── B — Sort the picture (sp-) ────────────────────────────────────────── */
	.sp-stage {
		background: linear-gradient(
			180deg,
			#c6e6fb 0%,
			#e8f5ff 24%,
			#d8f0c3 46%,
			#a9d888 68%,
			#8fc46e 100%
		);
		padding: 0.45rem 0.65rem 0.85rem;
	}

	.sp-cloud-1 {
		top: 1rem;
		left: 36%;
	}

	.sp-cloud-2 {
		top: 2.15rem;
		left: 62%;
		width: 2.9rem;
		height: 0.8rem;
		animation-duration: 13s;
		animation-direction: alternate-reverse;
	}

	.sp-hill-1 {
		left: -8%;
		width: 55%;
		height: 4.6rem;
		background: #b4dd8c;
	}

	.sp-hill-2 {
		right: -10%;
		width: 60%;
		height: 5.2rem;
		background: #9fd175;
	}

	.sp-butterfly-1 {
		top: 1.9rem;
		left: 64%;
	}

	.sp-flower-1 {
		left: 0.35rem;
		bottom: 0.5rem;
	}

	.sp-flower-2 {
		right: 0.4rem;
		bottom: 0.45rem;
	}

	.sp-bunny {
		top: 0.8rem;
		left: 1rem;
		width: 3.9rem;
		height: 3.9rem;
	}

	.sp-card-row {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: center;
		padding: 0.7rem 0 0.1rem;
	}

	.sp-card {
		position: relative;
		width: 8.4rem;
		padding: 0.5rem 0.5rem 0.55rem;
		border-radius: 0.95rem;
		background: #fffdf7;
		border: 2px dashed #c99a5e;
		box-shadow: 0 0.4rem 0.85rem rgba(80, 50, 20, 0.2);
		transform-origin: center;
		transition:
			transform 320ms cubic-bezier(0.3, 1.15, 0.5, 1),
			opacity 320ms ease;
		animation: nf-card-drift 3.4s ease-in-out infinite;
	}

	.sp-card.shake {
		animation: nf-frame-wobble 420ms ease-in-out 1;
	}

	.sp-card.fly-left,
	.sp-card.fly-right {
		animation: none;
		opacity: 0.16;
	}

	.sp-card.fly-left {
		transform: translate(-62%, 72%) scale(0.42) rotate(-6deg);
	}

	.sp-card.fly-right {
		transform: translate(62%, 72%) scale(0.42) rotate(6deg);
	}

	.sp-card-art {
		width: 100%;
		aspect-ratio: 1;
		border-radius: 0.6rem;
		overflow: hidden;
		background: #bfe0f4;
	}

	.sp-card-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sp-tape {
		position: absolute;
		top: -0.4rem;
		left: 50%;
		width: 2.4rem;
		height: 0.8rem;
		transform: translateX(-50%) rotate(-2deg);
		border-radius: 0.2rem;
		background: rgba(245, 166, 35, 0.82);
		box-shadow: 0 0.1rem 0.2rem rgba(80, 45, 15, 0.18);
		z-index: 2;
	}

	.sp-pad-badge {
		top: -0.78rem;
		animation: nf-sp-badge-pop 340ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sp-counter {
		position: relative;
		z-index: 3;
		max-width: 33rem;
		margin: 0.65rem auto 0;
		padding: 0.55rem 0.6rem 0.95rem;
		border-radius: 0.9rem 0.9rem 1.1rem 1.1rem;
		background: linear-gradient(180deg, #d9a363, #b97c42 40%, #a56a34 100%);
		box-shadow:
			0 0.42rem 0 #8a5726,
			0 0.65rem 0.95rem rgba(80, 45, 15, 0.22),
			inset 0 0.15rem 0 rgba(255, 240, 215, 0.42);
	}

	.sp-counter::after {
		content: '';
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		bottom: 0.3rem;
		height: 0.4rem;
		border-radius: 999px;
		background: rgba(90, 52, 20, 0.28);
	}

	.sp-pads {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.6rem;
	}

	.sp-pad {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-height: 4.1rem;
		padding: 0.5rem 0.55rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #fffaf0, #ffedc7);
		font-size: 1.25rem;
		box-shadow:
			0 0.28rem 0 #c58a4d,
			0 0.4rem 0.65rem rgba(80, 45, 15, 0.18);
	}

	.sp-pad-icon {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
	}

	.sp-lens {
		position: relative;
		display: block;
		width: 1.62rem;
		height: 1.62rem;
		border-radius: 50%;
		border: 0.24rem solid #b97c42;
		background: radial-gradient(circle at 35% 30%, #ffffff, #9ed0f0 58%, #5aa9e6);
	}

	.sp-lens-grip {
		position: absolute;
		right: -0.5rem;
		bottom: -0.44rem;
		width: 0.24rem;
		height: 0.72rem;
		border-radius: 999px;
		background: #b97c42;
		transform: rotate(-45deg);
	}

	.sp-horizon {
		position: relative;
		display: block;
		width: 2.05rem;
		height: 1.5rem;
		border-radius: 0.45rem;
		border: 2px solid #b9d9ee;
		background: linear-gradient(180deg, #cfe9fb 0%, #e9f6d8 62%, #b9dd96 100%);
		overflow: hidden;
	}

	.sp-horizon i {
		position: absolute;
		display: block;
		bottom: 0.22rem;
		border-radius: 50%;
	}

	.sp-horizon i:nth-child(1) {
		left: 0.22rem;
		width: 0.26rem;
		height: 0.26rem;
		background: #f5a623;
	}

	.sp-horizon i:nth-child(2) {
		left: 0.86rem;
		bottom: 0.38rem;
		width: 0.2rem;
		height: 0.2rem;
		background: #5da85f;
	}

	.sp-horizon i:nth-child(3) {
		right: 0.24rem;
		width: 0.3rem;
		height: 0.3rem;
		background: #e4574f;
	}

	.sp-burst {
		left: 50%;
		top: 42%;
	}

	/* ── C — Distance lever (dl-) ──────────────────────────────────────────── */
	.dl-stage {
		background: linear-gradient(180deg, #bfe3fb 0%, #e2f2ff 32%, #d8efc5 64%, #a9d888 100%);
		padding: 0.45rem 0.65rem 0.85rem;
	}

	.dl-cloud-1 {
		top: 1.15rem;
		left: 38%;
	}

	.dl-hill-1 {
		left: -8%;
		width: 56%;
		height: 4.4rem;
		background: #b4dd8c;
	}

	.dl-hill-2 {
		right: -10%;
		width: 60%;
		height: 5rem;
		background: #9fd175;
	}

	.dl-butterfly-1 {
		top: 1.9rem;
		right: 27%;
	}

	.dl-bunny {
		top: 0.85rem;
		left: 1rem;
		width: 3.7rem;
		height: 3.7rem;
	}

	.dl-scope {
		position: relative;
		z-index: 2;
		width: fit-content;
		margin: 0.85rem auto 0;
		padding: 0.42rem;
		border-radius: 50%;
		background: linear-gradient(140deg, #e2b073, #c98f4d 55%, #b07a3e);
		box-shadow:
			0 0.4rem 0 #8f5b28,
			0 0.62rem 0.95rem rgba(80, 45, 15, 0.24),
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.5);
		transition:
			box-shadow 200ms ease,
			transform 200ms ease;
	}

	.dl-scope.glow {
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.6rem 0.35rem rgba(245, 166, 35, 0.5),
			0 0.4rem 0 #8f5b28,
			0 0.62rem 0.95rem rgba(80, 45, 15, 0.24);
	}

	.dl-scope.shake {
		animation: nf-frame-wobble 420ms ease-in-out 1;
	}

	.dl-lens {
		position: relative;
		width: clamp(8.2rem, 36vw, 11.2rem);
		aspect-ratio: 1;
		border-radius: 50%;
		overflow: hidden;
		background: #bfe0f4;
		border: 0.28rem solid #8f5b28;
	}

	.dl-art {
		width: 100%;
		height: 100%;
		transform-origin: center;
		transition: transform 280ms cubic-bezier(0.3, 1.3, 0.5, 1);
	}

	.dl-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dl-art.zoom-near {
		transform: scale(1.38);
	}

	.dl-art.zoom-far {
		transform: scale(0.62);
	}

	.dl-badge {
		top: calc(100% - 0.72rem);
	}

	.dl-burst {
		left: 50%;
		top: 50%;
	}

	.dl-lever {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: auto minmax(4.5rem, 1fr) auto;
		align-items: center;
		gap: 0.55rem;
		max-width: 30rem;
		margin: 0.95rem auto 0;
		padding: 0.55rem 0.6rem;
		border-radius: 1.2rem;
		background: linear-gradient(180deg, #d9a363, #b97c42 45%, #a56a34 100%);
		box-shadow:
			0 0.4rem 0 #8a5726,
			0 0.62rem 0.9rem rgba(80, 45, 15, 0.22),
			inset 0 0.15rem 0 rgba(255, 240, 215, 0.42);
		transition: box-shadow 200ms ease;
	}

	.dl-lever.good {
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.4rem rgba(245, 166, 35, 0.3),
			0 0.4rem 0 #8a5726,
			0 0.62rem 0.9rem rgba(80, 45, 15, 0.22);
	}

	.dl-lever.wrong {
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.38rem rgba(228, 87, 79, 0.26),
			0 0.4rem 0 #8a5726;
	}

	.dl-stop {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 3rem;
		min-width: 4.6rem;
		padding: 0.42rem 0.7rem;
		border-radius: 0.95rem;
		background: linear-gradient(180deg, #fffaf0, #ffedc7);
		font-size: 1.15rem;
		white-space: nowrap;
		box-shadow: 0 0.24rem 0 #8a5726;
	}

	.dl-stop-left::before {
		content: '←';
		margin-right: 0.3rem;
	}

	.dl-stop-right::after {
		content: '→';
		margin-left: 0.3rem;
	}

	.dl-rail {
		position: relative;
		height: 2.1rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #7c4f22, #9a6a3a);
		box-shadow:
			inset 0 0.2rem 0.32rem rgba(40, 20, 5, 0.5),
			0 0.12rem 0 rgba(255, 235, 205, 0.35);
		cursor: grab;
		touch-action: none;
		outline: none;
	}

	.dl-rail:focus-visible {
		box-shadow:
			inset 0 0.2rem 0.32rem rgba(40, 20, 5, 0.5),
			0 0 0 3px #fff7ec,
			0 0 0 5px #f5a623;
	}

	.dl-rail.dragging {
		cursor: grabbing;
	}

	.dl-notch {
		position: absolute;
		left: 50%;
		top: 0.5rem;
		bottom: 0.5rem;
		width: 2px;
		transform: translateX(-50%);
		border-radius: 2px;
		background: rgba(255, 247, 236, 0.35);
		pointer-events: none;
	}

	.dl-knob {
		--rest-x: 0;
		position: absolute;
		top: 50%;
		left: calc(50% + (var(--rest-x) + var(--drag-x, 0)) * 30%);
		width: 2.45rem;
		height: 2.45rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #fff3d0, #f5a623 62%, #d98a1f);
		border: 0.22rem solid #fffdf7;
		box-shadow:
			0 0.25rem 0.45rem rgba(50, 30, 10, 0.35),
			0 0 0 2px rgba(143, 91, 40, 0.55);
		pointer-events: none;
		z-index: 2;
		transition: left 230ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.dl-knob.dragging {
		transition: none;
	}

	.dl-knob.at-left {
		--rest-x: -1;
	}

	.dl-knob.at-right {
		--rest-x: 1;
	}

	.dl-knob.wrong {
		animation: nf-wobble 420ms ease-in-out 1;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.nf-win-art {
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

	.nf-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.nf-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.nf-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.nf-win-stars span:nth-child(2) {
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
		.proto-tabs {
			gap: 0.4rem;
		}

		.proto-tab {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.3rem;
			padding: 0.5rem 0.55rem;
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

		.nf-prompt {
			font-size: 1.32rem;
		}

		.nf-helper {
			font-size: 0.84rem;
		}

		.nf-stage {
			border-radius: 1.15rem;
		}

		.vf-sun,
		.sp-sun,
		.dl-sun {
			top: 0.55rem;
			right: 0.85rem;
			width: 2.1rem;
			height: 2.1rem;
		}

		.vf-cloud,
		.sp-cloud,
		.dl-cloud {
			width: 3rem;
			height: 0.85rem;
		}

		.vf-cloud-1 {
			top: 0.85rem;
			left: 35%;
		}

		.vf-cloud-2 {
			top: 1.85rem;
			left: 60%;
			width: 2.2rem;
			height: 0.62rem;
		}

		.vf-butterfly-1 {
			top: 1.35rem;
			left: 50%;
		}

		.vf-butterfly-2 {
			top: 2.15rem;
			left: 72%;
		}

		.vf-bunny {
			top: 0.65rem;
			left: 0.65rem;
			width: 3.25rem;
			height: 3.25rem;
		}

		.vf-camera {
			margin-top: 3.45rem;
		}

		.vf-frame {
			padding: 1.5rem 0.65rem 0.72rem;
			border-radius: 1.25rem;
		}

		.vf-shutter {
			top: 0.38rem;
			left: 0.8rem;
			width: 0.7rem;
			height: 0.7rem;
		}

		.vf-flash {
			top: 0.4rem;
			right: 0.8rem;
			width: 1.2rem;
			height: 0.62rem;
		}

		.vf-label {
			top: 0.48rem;
			font-size: 0.5rem;
		}

		.vf-view {
			width: min(100%, 12.2rem);
			border-radius: 0.85rem;
		}

		.vf-options {
			gap: 0.55rem;
			margin-top: 1rem;
		}

		.vf-option {
			min-height: 3.1rem;
			font-size: 1.2rem;
			border-radius: 0.95rem;
		}

		.sp-cloud-1 {
			top: 0.85rem;
			left: 37%;
			width: 2.6rem;
			height: 0.75rem;
		}

		.sp-cloud-2 {
			top: 1.85rem;
			left: 63%;
			width: 2rem;
			height: 0.6rem;
		}

		.sp-butterfly-1 {
			top: 1.5rem;
			left: 68%;
		}

		.sp-bunny {
			top: 0.65rem;
			left: 0.65rem;
			width: 3.25rem;
			height: 3.25rem;
		}

		.sp-card-row {
			padding: 0.55rem 0 0.08rem;
		}

		.sp-card {
			width: 7.2rem;
			padding: 0.4rem 0.4rem 0.45rem;
			border-radius: 0.85rem;
		}

		.sp-tape {
			width: 2rem;
			height: 0.68rem;
			top: -0.34rem;
		}

		.sp-counter {
			margin-top: 0.55rem;
			padding: 0.45rem 0.45rem 0.8rem;
			border-radius: 0.85rem 0.85rem 1rem 1rem;
		}

		.sp-counter::after {
			bottom: 0.26rem;
			height: 0.34rem;
		}

		.sp-pads {
			gap: 0.45rem;
		}

		.sp-pad {
			gap: 0.3rem;
			min-height: 3.7rem;
			padding: 0.4rem 0.35rem;
			border-radius: 0.85rem;
			font-size: 1.06rem;
		}

		.sp-pad-icon {
			width: 1.7rem;
			height: 1.7rem;
		}

		.sp-lens {
			width: 1.32rem;
			height: 1.32rem;
			border-width: 0.2rem;
		}

		.sp-lens-grip {
			right: -0.42rem;
			bottom: -0.36rem;
			width: 0.2rem;
			height: 0.58rem;
		}

		.sp-horizon {
			width: 1.7rem;
			height: 1.28rem;
			border-radius: 0.38rem;
		}

		.sp-horizon i:nth-child(1) {
			left: 0.16rem;
			width: 0.22rem;
			height: 0.22rem;
		}

		.sp-horizon i:nth-child(2) {
			left: 0.7rem;
			width: 0.18rem;
			height: 0.18rem;
		}

		.sp-horizon i:nth-child(3) {
			right: 0.16rem;
			width: 0.26rem;
			height: 0.26rem;
		}

		.dl-cloud-1 {
			top: 0.9rem;
			left: 40%;
			width: 2.6rem;
			height: 0.75rem;
		}

		.dl-butterfly-1 {
			top: 1.55rem;
			right: 27%;
		}

		.dl-bunny {
			top: 0.65rem;
			left: 0.65rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.dl-scope {
			margin-top: 0.55rem;
			padding: 0.34rem;
		}

		.dl-lens {
			width: clamp(7rem, 34vw, 9rem);
		}

		.dl-lever {
			gap: 0.4rem;
			margin-top: 0.75rem;
			padding: 0.42rem 0.4rem;
			border-radius: 1rem;
		}

		.dl-stop {
			min-width: 3.9rem;
			min-height: 2.85rem;
			padding: 0.35rem 0.45rem;
			border-radius: 0.8rem;
			font-size: 1.02rem;
		}

		.dl-stop-left::before {
			margin-right: 0.2rem;
		}

		.dl-stop-right::after {
			margin-left: 0.2rem;
		}

		.dl-rail {
			height: 1.85rem;
		}

		.dl-knob {
			width: 1.9rem;
			height: 1.9rem;
			border-width: 0.18rem;
		}

		.nf-win-cue {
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
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.idle-bob-btn),
		.proto-shell :global(.near-far-art .focus),
		.vf-sun,
		.vf-cloud,
		.vf-butterfly,
		.vf-bunny.hop,
		.vf-frame,
		.vf-frame.glow,
		.sp-sun,
		.sp-cloud,
		.sp-butterfly,
		.sp-bunny.hop,
		.sp-card,
		.sp-card.fly-left,
		.sp-card.fly-right,
		.sp-card.shake,
		.dl-sun,
		.dl-cloud,
		.dl-butterfly,
		.dl-bunny.hop,
		.dl-scope,
		.dl-knob,
		.nf-option,
		.nf-option.good,
		.nf-option.wrong,
		.nf-answer-badge,
		.sp-pad-badge,
		.nf-burst,
		.nf-spark,
		.nf-win-art,
		.nf-win-cue :global(svg) {
			animation: none !important;
		}

		.nf-burst {
			display: none !important;
		}

		.vf-bunny.hop,
		.sp-bunny.hop,
		.dl-bunny.hop,
		.nf-option.good,
		.nf-option.wrong {
			transform: none !important;
		}
	}
</style>
