<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Day or night redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared DayNightArt (all 6
	 * sky scenes), BunnyFace (face.happy), FruitArt (apple + watermelon win
	 * stickers) and Confetti:
	 *   A Sky window (sw-) — round sky window on a cosy room wall, two big
	 *     shutters below: sunlit Day shutter and moonlit Night shutter.
	 *   B Sky sorting baskets (sb-) — sunny market meadow, floating sky card and
	 *     two woven baskets (sun Day basket, moon Night basket); drag or tap.
	 *   C Sky seesaw (ss-) — garden seesaw, sun seat on the left (Day), moon seat
	 *     on the right (Night); tap a seat to tip the plank.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_SCENES,
		OPTION_ICON,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		WIN_STICKERS,
		boardSummary,
		isPrototypeKey,
		mechanicConfig,
		type DayNightDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/day-night-prototype.js';
	import { DAY_NIGHT_ROUNDS, type DayNightId } from '#lib/day-night.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import DayNightArt from '#lib/components/DayNightArt.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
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
	const FLAGS = Array.from({ length: 7 }, (_, i) => i);

	// ?variant is read on the client so the prerendered page never touches
	// url.searchParams during build. The onMount marker also tells the round-1
	// prototype test harness that hydration has finished before its first tap.
	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/day-night', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<DayNightId | null>(null);
	let wrongOption = $state<DayNightId | null>(null);
	let misses = $state(0);
	let tilt = $state<DayNightId | null>(null);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	// C keeps the sun seat on the left (Day) and the moon seat on the right (Night).
	const seatOptions = $derived<DayNightId[]>(
		[...current.options].sort((a, b) => (a === 'day' ? -1 : b === 'day' ? 1 : 0))
	);

	function labelFor(value: DayNightId): string {
		return value === 'day' ? m.daynight_day() : m.daynight_night();
	}

	const helperText = $derived(
		correct ? m.correctTap() : wrongActive ? active.helperWrong : active.helperIdle
	);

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
		dragReset();
		board = 0;
		pips = Array.from({ length: TOTAL_HONEY_PIPS }, () => false);
		done = false;
		feedback = null;
		picked = null;
		wrongOption = null;
		misses = 0;
		tilt = null;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: DayNightId): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			picked = value;
			wrongOption = null;
			feedback = 'correct';
			tilt = value;
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongOption = null;
				tilt = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			picked = value;
			wrongOption = value;
			feedback = 'wrong';
			tilt = value;
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongOption = null;
				tilt = null;
			});
		}
	}

	// ── B drag-to-sort (the sky card can be dragged into a basket) ─────────
	let cardEl = $state<HTMLButtonElement | null>(null);
	let dragId = -1;
	let dragStartX = 0;
	let dragStartY = 0;
	let dragX = $state(0);
	let dragY = $state(0);
	let dragging = $state(false);

	function dragReset(): void {
		const id = dragId;
		dragId = -1;
		dragging = false;
		dragX = 0;
		dragY = 0;
		if (id !== -1 && cardEl) {
			try {
				if (cardEl.hasPointerCapture?.(id)) cardEl.releasePointerCapture(id);
			} catch {
				/* ignore */
			}
		}
	}

	function cardDown(event: PointerEvent): void {
		if (!alive || done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		dragId = event.pointerId;
		dragStartX = event.clientX;
		dragStartY = event.clientY;
		dragX = 0;
		dragY = 0;
		dragging = true;
		try {
			cardEl?.setPointerCapture?.(event.pointerId);
		} catch {
			/* ignore */
		}
	}

	function cardMove(event: PointerEvent): void {
		if (dragId === -1 || event.pointerId !== dragId) return;
		dragX = event.clientX - dragStartX;
		dragY = event.clientY - dragStartY;
	}

	function basketAt(clientX: number, clientY: number): DayNightId | null {
		for (const el of document.querySelectorAll<HTMLElement>('.sb-basket')) {
			const r = el.getBoundingClientRect();
			if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
				return el.dataset.choice === 'night' ? 'night' : 'day';
			}
		}
		return null;
	}

	function cardUp(event: PointerEvent): void {
		if (dragId === -1 || event.pointerId !== dragId) return;
		const choice = basketAt(event.clientX, event.clientY);
		dragReset();
		if (choice) answer(choice);
	}

	function cardCancel(event: PointerEvent): void {
		if (dragId === -1 || event.pointerId !== dragId) return;
		dragReset();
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
		const variant = new URL(window.location.href).searchParams.get('variant');
		if (isPrototypeKey(variant)) iteration = variant;
		document.documentElement.dataset.lumiProto = iteration;
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
		dragReset();
		if (typeof document !== 'undefined') delete document.documentElement.dataset.lumiProto;
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardLabel(b: DayNightDemoBoard): string {
		return `Level ${b.level} · ${b.scene} · ${b.answer}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		scene: done ? '—' : `${current.scene} → ${current.answer}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			done || picked === null
				? '—'
				: correct
					? `Tapped ${labelFor(picked)} ✓`
					: `Tapped ${labelFor(picked)} · not ${labelFor(current.answer)}`,
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks()}
	<span class="dn-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="dn-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet optionButton(option: DayNightId, index: number, variantClass: string)}
	{@const chosen = correct && option === picked}
	{@const bad = wrongActive && option === wrongOption}
	<button
		type="button"
		class="dn-option {variantClass}"
		class:good={chosen}
		class:wrong={bad}
		data-choice={option}
		data-index={index}
		disabled={feedback !== null}
		aria-label={labelFor(option)}
		onclick={() => answer(option)}
	>
		<span
			class="dn-option-art {variantClass}-art"
			data-scene={OPTION_ICON[option]}
			aria-hidden="true"
		>
			<DayNightArt scene={OPTION_ICON[option]} />
		</span>
		<span class="dn-option-label {variantClass}-label">{labelFor(option)}</span>
		{#if variantClass === 'sb-basket'}
			<span class="sb-basket-weave" aria-hidden="true"></span>
		{/if}
		{#if chosen}{@render sparks()}{/if}
	</button>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done dn-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="dn-win-art" aria-hidden="true">
			<span class="dn-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="dn-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="dn-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Day or night redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Day or night — mechanics</h1>
		<p>
			Learning goal: <strong>{m.daynight_desc()}</strong> Existing shape: one sky scene from
			<code>DayNightArt</code> with the localized prompt <code>daynight_prompt</code>
			(<strong class="proto-prompt">“{m.daynight_prompt()}”</strong>), hint
			<code>daynight_hint</code>
			(<strong class="proto-hint">“{m.daynight_hint()}”</strong>) and two word answers
			<code>daynight_day</code>/<code>daynight_night</code>
			(<strong class="proto-options">“{labelFor('day')}” / “{labelFor('night')}”</strong>).
			<code>DAY_NIGHT_LEVELS</code>
			grows the <code>scenes</code> pool from 2 to 4 to 6 over levels 1–10,
			<code>SCENE_ANSWER</code>
			maps every scene to day or night and <code>pickRounds</code> deals
			<code>DAY_NIGHT_ROUNDS</code>
			({DAY_NIGHT_ROUNDS}) rounds with shuffled day/night options. This round prototypes three
			genuinely different mechanics over the same four demo boards mirroring the level ladder
			(levels 1, 4, 7, 10) and validated against <code>DAY_NIGHT_LEVELS</code>/<code>
				pickRounds
			</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Sky window</strong>
			— a cosy room wall with one round window showing the sky, coral curtains, a hanging sun-and-moon
			mobile, a sill plant and the shared Bunny as guest; below sit two big shutters — a sunlit shutter
			for Day and a moonlit shutter for Night. Tap the shutter that matches the sky: the window glows,
			the chosen shutter pops with a honey ring and a soft green ✓ badge, 6 sparks fly and Bunny hops.
			<strong>B Sky sorting baskets</strong>
			— a sunny market meadow with sun, clouds, hills, bunting, butterflies and the shared Bunny at the
			stall; the sky card floats on a wooden rail between two woven baskets — a sun basket for Day and
			a moon basket for Night. Drag the card into a basket or tap that basket: the card lands with a honey
			ring, a soft green ✓ badge, 6 sparks and Bunny hops.
			<strong>C Sky seesaw</strong>
			— a garden playground with sun, clouds, hills, a spinning pinwheel, butterflies and the shared Bunny
			riding a wooden seesaw whose left seat is the sun (Day) and right seat is the moon (Night). Tap
			a seat: the plank tips to that side, the sky card slides along, the chosen seat gets a honey ring
			and a soft green ✓ badge, 6 sparks fly and Bunny hops. Every right answer gives localized
			<code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>) plus
			<code>playSfx('correct')</code>, 6 sparks, a honey pip 140 ms later and a 1040 ms hold (the
			hold pip waits empty at tap, then fills, and the board advances when the hold ends); every
			wrong answer gives localized <code>tryAgain</code> “{m.tryAgain()}” (<code>
				.feedback.retry
			</code>) with a coral wobble on the tapped option and a 900 ms lock (no fail state, misses
			counted). The 4th-board win card shows <code>&lt;Confetti /&gt;</code> (skipped under reduced
			motion), realistic apple + watermelon stickers in a dashed frame, 3 stars and Play again.
			Shared art only:
			<code>DayNightArt</code>
			(the 6 sky scenes, reused for the scene and the two option icons), <code>BunnyFace</code>
			(<code>face.happy</code>), <code>FruitArt</code> (the approved
			<code>fruit.apple</code> + <code>fruit.watermelon</code> win stickers) and
			<code>Confetti</code> — existing shared components and art keys, no new art keys or messages in
			this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Day or night mechanics">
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
				<h2 class="proto-title">{m.daynight_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips dn-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip dn-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="dn-prompt">{m.daynight_prompt()}</p>
				<p class="dn-hint">{m.daynight_hint()}</p>
				<p class="dn-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Sky window ──────────────────────────────────────────── -->
				<div
					class="dn-stage sw-stage"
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
						<div class="sw-view" aria-hidden="true">
							<span class="sw-mobile">
								<i class="sw-mobile-string"></i>
								<i class="sw-mobile-sun"></i>
								<i class="sw-mobile-moon"></i>
							</span>
							<span class="sw-curtain sw-curtain-l"></span>
							<span class="sw-curtain sw-curtain-r"></span>
							<div class="sw-window" class:good={correct} class:wrong={wrongActive}>
								<span class="sw-sky"><DayNightArt scene={current.scene} /></span>
								<span class="sw-pane"></span>
							</div>
							<span class="sw-sill"></span>
							<span class="sw-plant">
								<i class="sw-plant-leaf sw-plant-leaf-1"></i>
								<i class="sw-plant-leaf sw-plant-leaf-2"></i>
								<i class="sw-plant-pot"></i>
							</span>
							<div class="sw-bunny dn-bunny" class:hop={correct}>
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
						<div class="sw-options dn-options" role="group" aria-label={m.daynight_prompt()}>
							{#each current.options as option, index (option)}
								{@render optionButton(option, index, 'sw-shutter')}
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Sky sorting baskets ─────────────────────────────────── -->
				<div
					class="dn-stage sb-stage"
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
						<div class="sb-scene" aria-hidden="true">
							<span class="sb-sun"></span>
							<span class="sb-cloud sb-cloud-1"></span>
							<span class="sb-cloud sb-cloud-2"></span>
							<span class="sb-hill sb-hill-1"></span>
							<span class="sb-hill sb-hill-2"></span>
							<span class="sb-ground"></span>
							<span class="sb-bunting">
								{#each FLAGS as flag (flag)}
									<i class="sb-flag"></i>
								{/each}
							</span>
							<span class="sb-butterfly sb-butterfly-1"></span>
							<span class="sb-butterfly sb-butterfly-2"></span>
						</div>
						<div class="sb-bunny dn-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<span class="sb-rail" aria-hidden="true"></span>
						<button
							type="button"
							class="sb-card"
							class:good={correct}
							class:wrong={wrongActive}
							class:dragging
							style={`--dx:${dragX}px; --dy:${dragY}px;`}
							data-scene={current.scene}
							aria-label={m.daynight_prompt()}
							disabled={feedback !== null}
							bind:this={cardEl}
							onpointerdown={cardDown}
							onpointermove={cardMove}
							onpointerup={cardUp}
							onpointercancel={cardCancel}
						>
							<DayNightArt scene={current.scene} />
						</button>
						<div class="sb-baskets dn-options" role="group" aria-label={m.daynight_prompt()}>
							{#each current.options as option, index (option)}
								{@render optionButton(option, index, 'sb-basket')}
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Sky seesaw ──────────────────────────────────────────── -->
				<div
					class="dn-stage ss-stage"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-tilt={tilt ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ss-scene" aria-hidden="true">
							<span class="ss-sun"></span>
							<span class="ss-cloud ss-cloud-1"></span>
							<span class="ss-cloud ss-cloud-2"></span>
							<span class="ss-hill ss-hill-1"></span>
							<span class="ss-hill ss-hill-2"></span>
							<span class="ss-butterfly ss-butterfly-1"></span>
							<span class="ss-butterfly ss-butterfly-2"></span>
						</div>
						<span class="ss-pinwheel" aria-hidden="true"></span>
						<div class="ss-bunny dn-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="ss-air" aria-hidden="true">
							<div class="ss-card-move" class:left={tilt === 'day'} class:right={tilt === 'night'}>
								<div class="ss-card" class:good={correct} class:wrong={wrongActive}>
									<DayNightArt scene={current.scene} />
								</div>
							</div>
						</div>
						<div
							class="ss-plank"
							class:left={tilt === 'day'}
							class:right={tilt === 'night'}
							class:wrong={wrongActive}
							aria-hidden="true"
						></div>
						<span class="ss-fulcrum" aria-hidden="true"></span>
						<div class="ss-seats dn-options" role="group" aria-label={m.daynight_prompt()}>
							{#each seatOptions as option, index (option)}
								{@render optionButton(option, index, 'ss-seat')}
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback dn-feedback"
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
					<dt>Scene</dt>
					<dd data-state="scene">{statePanel.scene}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Day or night">
		<h2>
			Shared art reused
			<small>
				<code>DayNightArt</code> renders all 6 sky scenes for the boards and option icons, the
				shared
				<code>BunnyFace</code>
				(<code>face.happy</code>) is the room guest, stall keeper and seesaw playmate, and the
				approved
				<code>fruit.apple</code> + <code>fruit.watermelon</code> stickers sit in the win card frame —
				no new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SCENES as scene (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art"><DayNightArt {scene} /></span>
					<figcaption>
						<code>DayNightArt · {scene}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-art="bunny-happy">
				<span class="cue-art"><BunnyFace emotion="happy" i={3} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			{#each WIN_STICKERS as fruit, index (fruit)}
				<figure class="cue-item" data-fruit={fruit}>
					<span class="cue-art"><FruitArt {fruit} i={index} /></span>
					<figcaption>
						<code>fruit.{fruit}</code><small class="cue-shared">shared</small>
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
		padding-bottom: 3.8rem;
	}

	.proto-banner {
		margin: 1rem 0 0.85rem;
		padding: 1.1rem 1.35rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #eef5ff);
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
	.proto-banner .proto-hint,
	.proto-banner .proto-options {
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
		max-width: 36rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.86rem;
		line-height: 1.42;
	}

	.dn-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.dn-pips .dn-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.dn-pips .dn-pip.full {
		transform: scale(1.12);
	}

	.dn-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.dn-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.dn-helper {
		margin: 0.4rem auto 0;
		max-width: 33rem;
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

	.dn-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.dn-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared stage + options ───────────────────────────────────────────── */
	.dn-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.dn-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #eef5ff);
		padding: 0.35rem;
	}

	.dn-options {
		position: relative;
		z-index: 5;
		display: flex;
		justify-content: center;
		align-items: stretch;
	}

	.dn-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		cursor: pointer;
		font: inherit;
		color: var(--ink);
		min-height: 2.85rem;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.dn-option:disabled {
		cursor: default;
	}

	.dn-option-art {
		display: block;
		overflow: hidden;
		pointer-events: none;
	}

	.dn-option-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.dn-option-label {
		display: block;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
		color: inherit;
		pointer-events: none;
	}

	.dn-burst {
		position: absolute;
		left: 50%;
		top: 45%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		display: block;
		pointer-events: none;
	}

	.dn-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: dn-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.dn-spark:nth-child(2n) {
		background: #ffd166;
	}

	.dn-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.dn-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared bunny / win / tray ────────────────────────────────────────── */
	.dn-bunny {
		position: absolute;
		z-index: 3;
	}

	.dn-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dn-bunny.hop {
		animation: dn-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.dn-win-art {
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

	.dn-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.dn-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dn-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.dn-win-stars span:nth-child(2) {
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

	/* ── A — Sky window (sw-) ─────────────────────────────────────────────── */
	.sw-stage {
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.35) 0 0.5rem,
				transparent 0.5rem 2.4rem
			),
			linear-gradient(180deg, #f8e7cc 0%, #f3dabb 62%, #e8c79e 100%);
		padding: 0.7rem 0.75rem 0.95rem;
	}

	.sw-view {
		position: relative;
		width: 100%;
		max-width: 26rem;
		height: 12.2rem;
		margin: 0 auto;
	}

	.sw-window {
		position: absolute;
		top: 0.5rem;
		left: 50%;
		transform: translateX(-50%);
		width: 10.5rem;
		height: 10.5rem;
		padding: 0;
		border-radius: 50%;
		border: 0.6rem solid #b97c42;
		background: #1a2744;
		box-shadow:
			0 0 0 0.22rem #8f5b28,
			0 0.55rem 1rem rgba(80, 45, 15, 0.28),
			inset 0 0 0 0.16rem rgba(255, 240, 215, 0.35);
		overflow: hidden;
		z-index: 2;
		transition: box-shadow 200ms ease;
	}

	.sw-window.good {
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.48rem rgba(245, 166, 35, 0.32),
			0 0 1.6rem 0.4rem rgba(245, 166, 35, 0.55),
			0 0.55rem 1rem rgba(80, 45, 15, 0.28);
	}

	.sw-window.wrong {
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.44rem rgba(228, 87, 79, 0.28),
			0 0.55rem 1rem rgba(80, 45, 15, 0.28);
	}

	.sw-sky {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		overflow: hidden;
	}

	.sw-sky :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sw-pane {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.sw-pane::before,
	.sw-pane::after {
		content: '';
		position: absolute;
		background: rgba(185, 124, 66, 0.85);
		box-shadow: 0 0 0.2rem rgba(80, 45, 15, 0.25);
	}

	.sw-pane::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.32rem;
		transform: translateX(-50%);
	}

	.sw-pane::after {
		top: 50%;
		left: 0;
		right: 0;
		height: 0.32rem;
		transform: translateY(-50%);
	}

	.sw-curtain {
		position: absolute;
		z-index: 3;
		top: 0.15rem;
		width: 2.3rem;
		height: 9.4rem;
		background: linear-gradient(180deg, #ef6a61, #d2493f);
		box-shadow: 0 0.3rem 0.5rem rgba(80, 40, 20, 0.18);
		pointer-events: none;
		transform-origin: 50% 0%;
		animation: sw-curtain-sway 4.4s ease-in-out infinite;
	}

	.sw-curtain-l {
		left: calc(50% - 8rem);
		border-radius: 1.1rem 0.2rem 0.4rem 1.6rem;
		clip-path: polygon(0 0, 100% 0, 100% 100%, 0 82%);
	}

	.sw-curtain-r {
		right: calc(50% - 8rem);
		border-radius: 0.2rem 1.1rem 1.6rem 0.4rem;
		clip-path: polygon(0 0, 100% 0, 100% 82%, 0 100%);
		animation-delay: -2.1s;
	}

	.sw-curtain::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0.5rem;
		height: 0.26rem;
		background: rgba(255, 225, 200, 0.45);
		border-radius: 999px;
	}

	.sw-mobile {
		position: absolute;
		top: 0;
		left: 8%;
		width: 4.6rem;
		height: 4.2rem;
		z-index: 4;
		transform-origin: 50% 0%;
		animation: sw-mobile-sway 3.8s ease-in-out infinite;
		pointer-events: none;
	}

	.sw-mobile-string {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 1.9rem;
		background: #b07436;
		transform: translateX(-50%);
	}

	.sw-mobile-string::after {
		content: '';
		position: absolute;
		left: -1.15rem;
		top: 1.9rem;
		width: 2.3rem;
		height: 0.2rem;
		border-radius: 999px;
		background: #b07436;
	}

	.sw-mobile-sun {
		position: absolute;
		left: 0.3rem;
		top: 2.15rem;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.4rem rgba(245, 166, 35, 0.55);
	}

	.sw-mobile-moon {
		position: absolute;
		right: 0.25rem;
		top: 2.3rem;
		width: 1.2rem;
		height: 1.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 62% 40%, #f8f2dc 0 52%, #1a2744 54%);
		box-shadow: 0 0 0 1px #8fa2c9;
	}

	.sw-sill {
		position: absolute;
		top: 10.42rem;
		left: 50%;
		transform: translateX(-50%);
		width: 13.8rem;
		max-width: 94%;
		height: 0.62rem;
		border-radius: 0.4rem;
		background: linear-gradient(180deg, #dcab6e, #b97c42);
		box-shadow:
			0 0.28rem 0 #8f5b28,
			0 0.5rem 0.7rem rgba(80, 45, 15, 0.2);
		z-index: 3;
	}

	.sw-bunny {
		top: 6.95rem;
		left: calc(50% + 3.55rem);
		width: 3.7rem;
		height: 3.7rem;
	}

	.sw-plant {
		position: absolute;
		top: 7.35rem;
		right: calc(50% + 3.7rem);
		width: 2.7rem;
		height: 3.3rem;
		z-index: 4;
		pointer-events: none;
	}

	.sw-plant-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.75rem;
		height: 1.2rem;
		transform: translateX(-50%);
		border-radius: 0.25rem 0.25rem 0.7rem 0.7rem;
		background: linear-gradient(180deg, #e98a5f, #c7623c);
		box-shadow: inset 0 0.16rem 0 rgba(255, 235, 215, 0.5);
	}

	.sw-plant-leaf {
		position: absolute;
		display: block;
		width: 1.05rem;
		height: 1.75rem;
		border-radius: 999px 999px 999px 999px / 70% 70% 30% 30%;
		background: linear-gradient(180deg, #7cc47f, #4f9a52);
		transform-origin: 50% 100%;
	}

	.sw-plant-leaf-1 {
		left: 0.3rem;
		bottom: 1.05rem;
		transform: rotate(-26deg);
	}

	.sw-plant-leaf-2 {
		right: 0.3rem;
		bottom: 1.05rem;
		transform: rotate(24deg);
		background: linear-gradient(180deg, #8fd192, #5da85f);
	}

	.sw-options {
		gap: clamp(0.7rem, 5vw, 2.6rem);
		margin-top: 0.75rem;
	}

	.sw-shutter {
		width: clamp(7.4rem, 34%, 10.2rem);
		padding: 0.55rem 0.5rem 0.6rem;
		border-radius: 1.15rem;
		border: 3px solid #e0bf92;
		background: linear-gradient(180deg, #fffaf0, #f5e2c2);
		box-shadow:
			0 0.3rem 0 #c99a62,
			0 0.5rem 0.8rem rgba(90, 55, 20, 0.18);
	}

	.sw-shutter .dn-option-art {
		width: 4.2rem;
		height: 4.2rem;
		border-radius: 0.85rem;
		box-shadow:
			0 0.16rem 0.3rem rgba(80, 50, 20, 0.24),
			inset 0 0 0 2px rgba(255, 255, 255, 0.5);
	}

	.sw-shutter .dn-option-label {
		font-size: 1.35rem;
		color: #6a4318;
	}

	/* ── B — Sky sorting baskets (sb-) ────────────────────────────────────── */
	.sb-stage {
		background: linear-gradient(180deg, #c4e6fb 0%, #e6f4ff 36%, #fff3dd 68%, #ffe3b3 100%);
		padding: 0.45rem 0.6rem 0.9rem;
	}

	.sb-scene,
	.ss-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.sb-sun,
	.ss-sun {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.65);
		animation: dn-sun-pulse 3.6s ease-in-out infinite;
	}

	.sb-sun {
		top: 2.35rem;
		right: 6%;
		width: 2.3rem;
		height: 2.3rem;
	}

	.ss-sun {
		top: 0.9rem;
		left: 25%;
		width: 2.5rem;
		height: 2.5rem;
	}

	.sb-cloud,
	.ss-cloud {
		position: absolute;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.32rem 0 -0.2rem #ffffff,
			-0.95rem 0.3rem 0 -0.26rem #ffffff;
		animation: dn-cloud-drift 11s ease-in-out infinite alternate;
	}

	.sb-cloud-1 {
		top: 2.5rem;
		left: 20%;
		width: 3.4rem;
		height: 0.95rem;
	}

	.sb-cloud-2 {
		top: 4rem;
		right: 26%;
		width: 2.7rem;
		height: 0.8rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.ss-cloud-1 {
		top: 2.4rem;
		right: 24%;
		width: 3.6rem;
		height: 1rem;
	}

	.ss-cloud-2 {
		top: 4.1rem;
		left: 12%;
		width: 2.7rem;
		height: 0.8rem;
		animation-duration: 13s;
		animation-direction: alternate-reverse;
	}

	.sb-hill,
	.ss-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.sb-hill-1 {
		bottom: 4.4rem;
		left: -6%;
		width: 54%;
		height: 4.5rem;
		background: #b4dd8c;
	}

	.sb-hill-2 {
		bottom: 4.4rem;
		right: -8%;
		width: 56%;
		height: 3.9rem;
		background: #9fd175;
	}

	.sb-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 5.4rem;
		background: linear-gradient(#a9d888, #8fc46e);
	}

	.ss-hill-1 {
		bottom: 0;
		left: -12%;
		width: 64%;
		height: 5.2rem;
		background: #b4dd8c;
	}

	.ss-hill-2 {
		bottom: 0;
		right: -14%;
		width: 66%;
		height: 4.4rem;
		background: #9fd175;
	}

	.sb-bunting {
		position: absolute;
		top: 0.3rem;
		left: 6%;
		right: 6%;
		display: flex;
		justify-content: space-between;
		z-index: 2;
	}

	.sb-bunting::before {
		content: '';
		position: absolute;
		left: -1%;
		right: -1%;
		top: -0.1rem;
		height: 2px;
		background: #b98a5a;
	}

	.sb-flag {
		position: relative;
		display: block;
		width: 0.95rem;
		height: 1.1rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: 50% 0%;
		animation: sb-sway 2.8s ease-in-out infinite;
	}

	.sb-flag:nth-child(2n) {
		background: #5aa9e6;
		animation-delay: -0.5s;
	}

	.sb-flag:nth-child(3n) {
		background: #6aa84f;
		animation-delay: -1.1s;
	}

	.sb-flag:nth-child(4n) {
		background: #9b7ed9;
		animation-delay: -1.7s;
	}

	.sb-butterfly,
	.ss-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: sb-flutter 2.8s ease-in-out infinite;
	}

	.sb-butterfly::before,
	.sb-butterfly::after,
	.ss-butterfly::before,
	.ss-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.sb-butterfly::before,
	.ss-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.sb-butterfly::after,
	.ss-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.sb-butterfly-1 {
		top: 5.4rem;
		right: 16%;
	}

	.sb-butterfly-2 {
		top: 7.3rem;
		left: 17%;
		animation-delay: -1.2s;
		animation-duration: 3.3s;
	}

	.ss-butterfly-1 {
		top: 3.6rem;
		left: 36%;
	}

	.ss-butterfly-2 {
		top: 2.7rem;
		right: 29%;
		animation-delay: -1.2s;
		animation-duration: 3.3s;
	}

	.sb-bunny {
		left: 0.85rem;
		bottom: 6.4rem;
		width: 3.6rem;
		height: 3.6rem;
	}

	.sb-rail {
		position: relative;
		z-index: 2;
		display: block;
		width: 82%;
		max-width: 30rem;
		height: 0.48rem;
		margin: 1.25rem auto 0;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow:
			0 0.16rem 0 #8a5726,
			0 0.3rem 0.45rem rgba(80, 45, 15, 0.18);
	}

	.sb-rail::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 100%;
		width: 2px;
		height: 0.55rem;
		background: #8a5a3b;
		transform: translateX(-50%);
	}

	.sb-card {
		position: relative;
		z-index: 4;
		display: block;
		width: 8.4rem;
		height: 8.4rem;
		margin: 0.55rem auto 0;
		padding: 0.3rem;
		border-radius: 1.2rem;
		border: 3px solid #f0dfc8;
		background: #fffdf7;
		box-shadow: 0 0.4rem 0.8rem rgba(80, 50, 20, 0.2);
		cursor: grab;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		-webkit-tap-highlight-color: transparent;
		transform: translate3d(var(--dx, 0px), var(--dy, 0px), 0);
		transition:
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.sb-card :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 0.85rem;
		pointer-events: none;
	}

	.sb-card:disabled {
		cursor: default;
	}

	.sb-card.dragging {
		z-index: 8;
		cursor: grabbing;
		transition: none;
		box-shadow: 0 0.9rem 1.4rem rgba(80, 50, 20, 0.32);
	}

	.sb-card.good {
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.3),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: dn-card-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sb-card.wrong {
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: dn-wobble 420ms ease-in-out 1;
	}

	.sb-baskets {
		gap: clamp(0.8rem, 7vw, 3.6rem);
		align-items: flex-end;
		margin-top: 0.7rem;
	}

	.sb-basket {
		width: clamp(7rem, 32%, 9.4rem);
		padding: 0.55rem 0.45rem 0.95rem;
		border-radius: 1.05rem 1.05rem 1.9rem 1.9rem;
		border: 3px solid #b07436;
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.2) 0 3px, transparent 3px 9px),
			linear-gradient(180deg, #f6dfbc 0%, #e5b87d 46%, #c88d4c 100%);
		box-shadow:
			inset 0 0.2rem 0.35rem rgba(255, 244, 225, 0.6),
			0 0.25rem 0.45rem rgba(80, 45, 15, 0.2);
	}

	.sb-basket .dn-option-art {
		width: 3.7rem;
		height: 3.7rem;
		border-radius: 0.8rem;
		box-shadow: 0 0.15rem 0.3rem rgba(80, 45, 15, 0.22);
	}

	.sb-basket .dn-option-label {
		font-size: 1.28rem;
		color: #6a4318;
	}

	.sb-basket-weave {
		position: absolute;
		left: 14%;
		right: 14%;
		bottom: 0.34rem;
		height: 0.34rem;
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #a86d34 0 0.4rem, #cf9552 0.4rem 0.8rem);
		opacity: 0.7;
		pointer-events: none;
	}

	/* ── C — Sky seesaw (ss-) ─────────────────────────────────────────────── */
	.ss-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 28%,
			#d4efc0 52%,
			#a9d888 74%,
			#8fc46e 100%
		);
		padding: 0.5rem 0.7rem 0.9rem;
	}

	.ss-pinwheel {
		position: absolute;
		top: 1rem;
		right: 1rem;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		background: conic-gradient(#e4574f 0 25%, #f5a623 0 50%, #5aa9e6 0 75%, #6aa84f 0);
		box-shadow:
			inset 0 0 0 0.18rem #fffdf7,
			0 0.15rem 0.3rem rgba(80, 50, 20, 0.25);
		z-index: 2;
		animation: ss-pinwheel-spin 6s linear infinite;
		pointer-events: none;
	}

	.ss-pinwheel::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 96%;
		width: 0.16rem;
		height: 3rem;
		background: #b07436;
		transform: translateX(-50%);
		z-index: -1;
	}

	.ss-bunny {
		top: 0.55rem;
		left: 0.7rem;
		width: 3.5rem;
		height: 3.5rem;
	}

	.ss-air {
		position: relative;
		z-index: 3;
		height: 8.6rem;
		display: grid;
		place-items: center;
	}

	.ss-card-move {
		transition: transform 260ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.ss-card-move.left {
		transform: translateX(-27%) rotate(-6deg);
	}

	.ss-card-move.right {
		transform: translateX(27%) rotate(6deg);
	}

	.ss-card {
		display: block;
		width: 7.4rem;
		height: 7.4rem;
		padding: 0.28rem;
		border-radius: 1.15rem;
		border: 3px solid #f0dfc8;
		background: #fffdf7;
		box-shadow: 0 0.4rem 0.8rem rgba(80, 50, 20, 0.2);
		transition: box-shadow 180ms ease;
	}

	.ss-card :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 0.8rem;
		pointer-events: none;
	}

	.ss-card.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.3),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: dn-card-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ss-card.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: dn-wobble 420ms ease-in-out 1;
	}

	.ss-plank {
		position: relative;
		z-index: 2;
		width: 86%;
		max-width: 32rem;
		height: 0.95rem;
		margin: -0.55rem auto 0;
		border-radius: 0.5rem;
		background: linear-gradient(180deg, #d9a363, #b97c42);
		box-shadow:
			0 0.24rem 0 #8a5726,
			0 0.35rem 0.6rem rgba(80, 45, 15, 0.18);
		transform-origin: 50% 50%;
		transition: transform 260ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.ss-plank.left {
		transform: rotate(-5.5deg);
	}

	.ss-plank.right {
		transform: rotate(5.5deg);
	}

	.ss-plank.wrong {
		animation: dn-wobble 420ms ease-in-out 1;
	}

	.ss-fulcrum {
		display: block;
		position: relative;
		z-index: 1;
		width: 4.2rem;
		height: 2.5rem;
		margin: -0.15rem auto 0;
		background: linear-gradient(180deg, #c58a4d, #a86d34);
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		filter: drop-shadow(0 0.2rem 0.2rem rgba(80, 45, 15, 0.22));
	}

	.ss-seats {
		justify-content: space-between;
		align-items: flex-end;
		gap: 0.6rem;
		margin-top: 0.15rem;
		padding: 0 0.15rem;
	}

	.ss-seat {
		width: clamp(6.6rem, 40%, 10rem);
		padding: 0.5rem 0.45rem 0.6rem;
		border-radius: 1.1rem;
		border: 3px solid #e3c79e;
		background: linear-gradient(180deg, #fffaf0, #f7e6c8);
		box-shadow: 0 0.26rem 0 rgba(140, 90, 20, 0.22);
	}

	.ss-seat[data-choice='night'] {
		background: linear-gradient(180deg, #f5f8ff, #dfe7f8);
		border-color: #b9c6e6;
	}

	.ss-seat .dn-option-art {
		width: 3.7rem;
		height: 3.7rem;
		border-radius: 0.8rem;
		box-shadow: 0 0.15rem 0.3rem rgba(80, 45, 15, 0.2);
	}

	.ss-seat .dn-option-label {
		font-size: 1.3rem;
	}

	/* ── Shared option feedback (after variant styles so it wins ties) ────── */
	.dn-option.good {
		z-index: 6;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.3),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: dn-option-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.dn-option.good .dn-option-art::after {
		content: '✓';
		position: absolute;
		top: -0.4rem;
		right: -0.4rem;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 50%;
		background: #5da85f;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.15rem 0.3rem rgba(45, 107, 50, 0.3);
	}

	.dn-option.good .dn-option-art {
		position: relative;
		overflow: visible;
	}

	.dn-option.good .dn-option-art :global(svg) {
		border-radius: inherit;
		overflow: hidden;
	}

	.dn-option.wrong {
		z-index: 6;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: dn-wobble 420ms ease-in-out 1;
	}

	.dn-option.wrong .dn-option-label {
		color: #b93a34;
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes dn-sun-pulse {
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

	@keyframes dn-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes sw-curtain-sway {
		0%,
		100% {
			transform: translateX(-0.16rem) skewX(-2deg);
		}
		50% {
			transform: translateX(0.16rem) skewX(2deg);
		}
	}

	@keyframes sw-mobile-sway {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(6deg);
		}
	}

	@keyframes sb-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes sb-flutter {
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

	@keyframes ss-pinwheel-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes dn-card-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.6rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.16rem) scale(1.03);
		}
	}

	@keyframes dn-option-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.06) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.03);
		}
	}

	@keyframes dn-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.34rem) rotate(-5deg);
		}
		40% {
			transform: translateX(0.32rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	@keyframes dn-bunny-hop {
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

	@keyframes dn-spark-fly {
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

	/* ── State panel ──────────────────────────────────────────────────────── */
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

	/* ── Shared art tray ──────────────────────────────────────────────────── */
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

	.cue-art :global(.day-night-art) {
		width: 100%;
		height: auto;
		aspect-ratio: 1;
		border-radius: 0.7rem;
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

	/* ── Dev switcher ─────────────────────────────────────────────────────── */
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

	/* ── Responsive ───────────────────────────────────────────────────────── */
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

		.dn-prompt {
			font-size: 1.32rem;
		}

		.dn-hint {
			font-size: 0.82rem;
		}

		.dn-helper {
			font-size: 0.84rem;
		}

		.dn-stage {
			border-radius: 1.15rem;
		}

		.sw-stage {
			padding: 0.5rem 0.45rem 0.7rem;
		}

		.sw-view {
			height: 10.4rem;
		}

		.sw-window {
			top: 0.3rem;
			width: 8.6rem;
			height: 8.6rem;
			border-width: 0.48rem;
		}

		.sw-sill {
			top: 8.52rem;
			width: 11.6rem;
			height: 0.52rem;
		}

		.sw-bunny {
			top: 5.72rem;
			left: calc(50% + 2.95rem);
			width: 3rem;
			height: 3rem;
		}

		.sw-plant {
			top: 6.2rem;
			right: calc(50% + 3.05rem);
			width: 2.1rem;
			height: 2.55rem;
		}

		.sw-plant-leaf {
			width: 0.8rem;
			height: 1.3rem;
		}

		.sw-plant-pot {
			width: 1.35rem;
			height: 0.95rem;
		}

		.sw-curtain {
			top: 0.1rem;
			width: 1.6rem;
			height: 7.2rem;
		}

		.sw-curtain-l {
			left: calc(50% - 6.35rem);
		}

		.sw-curtain-r {
			right: calc(50% - 6.35rem);
		}

		.sw-mobile {
			left: 2%;
			width: 3.6rem;
			height: 3.4rem;
		}

		.sw-mobile-string {
			height: 1.4rem;
		}

		.sw-mobile-string::after {
			top: 1.4rem;
		}

		.sw-mobile-sun {
			top: 1.65rem;
			left: 0.1rem;
			width: 1rem;
			height: 1rem;
		}

		.sw-mobile-moon {
			top: 1.8rem;
			right: 0.05rem;
			width: 0.95rem;
			height: 0.95rem;
		}

		.sw-options {
			gap: 0.55rem;
			margin-top: 0.6rem;
		}

		.sw-shutter {
			padding: 0.45rem 0.4rem 0.5rem;
			border-radius: 0.95rem;
		}

		.sw-shutter .dn-option-art {
			width: 3.2rem;
			height: 3.2rem;
		}

		.sw-shutter .dn-option-label {
			font-size: 1.1rem;
		}

		.sb-stage {
			padding: 0.4rem 0.45rem 0.75rem;
		}

		.sb-rail {
			margin-top: 1.05rem;
			width: 88%;
		}

		.sb-card {
			width: 7.1rem;
			height: 7.1rem;
			margin-top: 0.5rem;
			padding: 0.25rem;
		}

		.sb-baskets {
			gap: 0.75rem;
			margin-top: 0.6rem;
		}

		.sb-basket {
			padding: 0.45rem 0.35rem 0.85rem;
			gap: 0.22rem;
		}

		.sb-basket .dn-option-art {
			width: 3rem;
			height: 3rem;
		}

		.sb-basket .dn-option-label {
			font-size: 1.06rem;
		}

		.sb-bunny {
			left: 0.4rem;
			bottom: 6rem;
			width: 2.9rem;
			height: 2.9rem;
		}

		.sb-sun {
			top: 2.05rem;
			right: 5%;
			width: 1.75rem;
			height: 1.75rem;
		}

		.sb-butterfly-1 {
			top: 4.9rem;
			right: 15%;
		}

		.sb-butterfly-2 {
			top: 6.4rem;
			left: 15%;
		}

		.sb-hill-1 {
			bottom: 4.1rem;
			height: 3.6rem;
		}

		.sb-hill-2 {
			bottom: 4.1rem;
			height: 3.1rem;
		}

		.sb-ground {
			height: 5.1rem;
		}

		.ss-stage {
			padding: 0.4rem 0.45rem 0.75rem;
		}

		.ss-sun {
			top: 0.65rem;
			left: 30%;
			width: 1.9rem;
			height: 1.9rem;
		}

		.ss-bunny {
			top: 0.4rem;
			left: 0.4rem;
			width: 2.9rem;
			height: 2.9rem;
		}

		.ss-pinwheel {
			top: 0.7rem;
			right: 0.6rem;
			width: 1.9rem;
			height: 1.9rem;
		}

		.ss-pinwheel::after {
			height: 2.3rem;
		}

		.ss-cloud-1 {
			top: 2rem;
			right: 24%;
			width: 2.6rem;
			height: 0.8rem;
		}

		.ss-cloud-2 {
			top: 3.4rem;
			left: 20%;
			width: 2.1rem;
			height: 0.68rem;
		}

		.ss-butterfly-1 {
			top: 3rem;
			left: 34%;
		}

		.ss-butterfly-2 {
			top: 2.2rem;
			right: 32%;
		}

		.ss-air {
			height: 7.7rem;
		}

		.ss-card {
			width: 6.3rem;
			height: 6.3rem;
			padding: 0.24rem;
		}

		.ss-plank {
			width: 92%;
			height: 0.82rem;
		}

		.ss-fulcrum {
			width: 3.4rem;
			height: 2.1rem;
		}

		.ss-seats {
			gap: 0.5rem;
			padding: 0;
		}

		.ss-seat {
			padding: 0.45rem 0.35rem 0.5rem;
			gap: 0.22rem;
		}

		.ss-seat .dn-option-art {
			width: 3rem;
			height: 3rem;
		}

		.ss-seat .dn-option-label {
			font-size: 1.06rem;
		}

		.dn-win-cue {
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

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after {
			transition-duration: 0s !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-pulse),
		.proto-shell :global(.idle-drift),
		.sw-curtain,
		.sw-mobile,
		.sw-window,
		.sw-bunny.hop,
		.sb-sun,
		.sb-flag,
		.sb-butterfly,
		.sb-card,
		.sb-card.good,
		.sb-card.wrong,
		.sb-bunny.hop,
		.ss-sun,
		.ss-cloud,
		.ss-butterfly,
		.ss-pinwheel,
		.ss-plank.wrong,
		.ss-card,
		.ss-bunny.hop,
		.dn-option.good,
		.dn-option.wrong,
		.dn-burst,
		.dn-spark {
			animation: none !important;
		}

		.dn-burst {
			display: none !important;
		}
	}
</style>
