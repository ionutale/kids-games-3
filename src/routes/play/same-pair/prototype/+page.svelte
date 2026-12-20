<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Same or not redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards
	 * (mirroring SAME_LEVELS levels 1, 4, 7 and 10):
	 *   A Mirror frames (mf-) — sunny room wall, two ornate wooden frames, shared bunny.
	 *   B Bunny's photo booth (pb-) — sunny garden booth, clothesline polaroids, bunny photographer.
	 *   C Twin-bot scanner (tb-) — toy factory, friendly boxy robot, two scanner windows.
	 * Shared art only: FruitArt (pictures, tray, win), ShapeArt (pictures),
	 * BunnyFace (pictures + shared happy bunny), Confetti. No new messages/art keys.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ColorId, ShapeId } from '#lib/color-shapes.js';
	import type { FruitId } from '#lib/count-fruit.js';
	import type { EmotionId } from '#lib/feelings.js';
	import type { SameRound } from '#lib/same-pair.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		answerFor,
		boardSummary,
		cardArtKey,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey,
		type SameChoice
	} from '#lib/same-pair-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import ShapeArt from '#lib/components/ShapeArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const SPARKS = [
		{ x: '-2.1rem', y: '-1.5rem', r: '-28deg', d: 0 },
		{ x: '1.9rem', y: '-1.7rem', r: '22deg', d: 40 },
		{ x: '-2rem', y: '1.25rem', r: '16deg', d: 80 },
		{ x: '2.1rem', y: '1.15rem', r: '-22deg', d: 30 },
		{ x: '0.2rem', y: '-2.2rem', r: '12deg', d: 70 },
		{ x: '-0.3rem', y: '2rem', r: '-12deg', d: 55 }
	] as const;

	const HELPER: Record<
		PrototypeMechanicKey,
		{ idle: string; good: (board: (typeof DEMO_BOARDS)[number]) => string; wrong: string }
	> = {
		A: {
			idle: 'Compare the two framed pictures. Tap Same or Different.',
			good: (b) =>
				b.same
					? 'Yes! Both framed pictures are the same — honey heart link!'
					: 'Yes! The two framed pictures are different — honey cross badge!',
			wrong: 'Oops! Look again at both framed pictures. Try again!'
		},
		B: {
			idle: 'Compare the two polaroids clipped to the line. Tap Same or Different.',
			good: (b) =>
				b.same
					? 'Yes! Both polaroids show the same picture — honey heart link!'
					: 'Yes! The two polaroids are different — honey difference ring!',
			wrong: 'Oops! Look again at both polaroids. Try again!'
		},
		C: {
			idle: 'Scan both windows. Tap Same or Different.',
			good: (b) =>
				b.same
					? 'Yes! Both scanner windows show the same picture — honey beam link!'
					: 'Yes! The two scanner windows are different — honey difference ring!',
			wrong: 'Oops! Scan both windows again. Try again!'
		}
	};

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/same-pair', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let choice = $state<SameChoice | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.same_prompt());
	const helperText = $derived.by(() => {
		const copy = HELPER[iteration];
		if (correct) return copy.good(current);
		if (wrongActive) return copy.wrong;
		return copy.idle;
	});
	const screenText = $derived(
		correct ? (current.same ? m.same_yes() : m.same_no()) : wrongActive ? '!' : '?'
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
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		choice = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		if (index < 0 || index >= pips.length) return;
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(pick: SameChoice): void {
		if (!alive || done || feedback !== null) return;
		choice = pick;
		if (pick === answerFor(current)) {
			feedback = 'correct';
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				choice = null;
				if (board + 1 >= DEMO_BOARDS.length) done = true;
				else board += 1;
			});
		} else {
			feedback = 'wrong';
			misses += 1;
			later(WRONG_MS, () => {
				feedback = null;
				choice = null;
			});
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

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── State panel ─────────────────────────────────────────────────────────
	const statePanel = $derived.by(() => {
		const picked = choice === null ? null : choice === 'same' ? 'Same' : 'Different';
		const choiceText = done
			? '—'
			: correct && picked
				? `${picked} ✓`
				: wrongActive && picked
					? `Picked ${picked} · not right`
					: '—';
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done ? '—' : `${current.kind} · pair`,
			progressLabel: active.progressLabel,
			progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
			choice: choiceText,
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

{#snippet picture(round: SameRound, key: string)}
	{#if round.kind === 'fruit'}
		<FruitArt fruit={key as FruitId} />
	{:else if round.kind === 'shape'}
		<ShapeArt shape={key as ShapeId} color="yellow" />
	{:else if round.kind === 'color'}
		<ShapeArt shape="circle" color={key as ColorId} />
	{:else}
		<BunnyFace emotion={key as EmotionId} />
	{/if}
{/snippet}

{#snippet sparks()}
	<span class="sp-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="sp-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet verdict(prefix: string)}
	{#if correct}
		{#if current.same}
			<span class="sp-link {prefix}-link" aria-hidden="true"><b class="sp-heart">♥</b></span>
		{:else}
			<span class="sp-compare {prefix}-diff" aria-hidden="true"><b class="sp-cross">✕</b></span>
		{/if}
		{@render sparks()}
	{/if}
{/snippet}

{#snippet options(prefix: string)}
	<div class="sp-options {prefix}-options" role="group" aria-label={promptText}>
		<button
			type="button"
			class="sp-option {prefix}-option"
			class:good={correct && choice === 'same'}
			class:wrong={wrongActive && choice === 'same'}
			data-choice="same"
			disabled={feedback !== null}
			onclick={() => answer('same')}
		>
			{m.same_yes()}
		</button>
		<button
			type="button"
			class="sp-option {prefix}-option"
			class:good={correct && choice === 'different'}
			class:wrong={wrongActive && choice === 'different'}
			data-choice="different"
			disabled={feedback !== null}
			onclick={() => answer('different')}
		>
			{m.same_no()}
		</button>
	</div>
{/snippet}

{#snippet pictureCard(prefix: string, side: 'left' | 'right', key: string)}
	<figure
		class="sp-pic {prefix === 'mf' ? 'mf-frame' : prefix === 'pb' ? 'pb-photo' : 'tb-window'}"
		class:glow={correct}
		data-side={side}
		data-key={key}
		data-art={cardArtKey(current, key)}
	>
		{#if prefix === 'mf'}
			<span class="mf-corner tl" aria-hidden="true"></span>
			<span class="mf-corner tr" aria-hidden="true"></span>
			<span class="mf-corner bl" aria-hidden="true"></span>
			<span class="mf-corner br" aria-hidden="true"></span>
			<span class="mf-carving top" aria-hidden="true"></span>
			<span class="sp-art">{@render picture(current, key)}</span>
			<span class="mf-carving bottom" aria-hidden="true"></span>
		{:else if prefix === 'pb'}
			<span class="pb-clip" aria-hidden="true"></span>
			<span class="sp-art">{@render picture(current, key)}</span>
			<span class="pb-caption" aria-hidden="true"><i></i><i></i></span>
		{:else}
			<span class="tb-window-bar" aria-hidden="true"><i></i><i></i><i></i></span>
			<span class="sp-art">{@render picture(current, key)}</span>
			<span class="tb-scanline" aria-hidden="true"></span>
		{/if}
	</figure>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done sp-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="sp-win-art" aria-hidden="true">
			<span class="sp-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="sp-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="sp-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Same or not redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Same or not — mechanics</h1>
		<p>
			Learning goal: <strong>{m.same_desc()}</strong> Existing shape: two picture cards with the localized
			prompt <code>same_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>) and hint <code>same_hint</code>
			(<strong class="proto-hint">“{m.same_hint()}”</strong>), plus two answer buttons — <code>same_yes</code>
			“<strong class="proto-yes">{m.same_yes()}</strong>” and <code>same_no</code>
			“<strong class="proto-no">{m.same_no()}</strong>”. <code>SAME_LEVELS</code> sets the pair
			<code>kind</code> (<code>fruit</code>, <code>shape</code>, <code>color</code>,
			<code>feeling</code>), the <code>tight</code> close-partner flag and the pools; <code>pickSameRounds</code>
			draws three pairs where a match repeats the key and a mismatch follows
			<code>closePartner</code> on tight levels. This round prototypes three genuinely different
			mechanics over the same four demo boards mirroring levels 1, 4, 7 and 10 and validated against
			<code>SAME_LEVELS</code>/<code>pickSameRounds</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Mirror frames</strong>
			— a sunny room wall with two ornate wooden picture frames side by side and the shared bunny;
			two chunky Same/Different buttons below. Tap right: both frames glow honey with a heart link
			when the pictures match (or a honey cross badge when they differ), 6 sparks fly and bunny hops.
			<strong>B Bunny's photo booth</strong>
			— a sunny garden photo booth with a clothesline, album table and bunny photographer; two
			polaroids are clipped side by side and the Same/Different buttons are photo stamps. Tap right:
			the polaroids swing and glow honey with a heart link (or difference ring), the camera flashes, 6
			sparks fly and bunny hops. <strong>C Twin-bot scanner</strong>
			— a toy factory with a friendly boxy robot and two scanner windows showing the pictures; big
			console Same/Different buttons. Tap right: a honey scanner beam links the windows (or a
			difference ring), the robot screen shows the localized answer, its arms go up and 6 sparks fly.
			Every right answer gives localized <code>correctTap</code> “{m.correctTap()}”
			(<code>.feedback.good</code>), 6 sparks and a 1040 ms hold where the honey pip waits empty, then
			fills and advances; every wrong answer gives localized <code>tryAgain</code> “{m.tryAgain()}”
			(<code>.feedback.retry</code>) with a coral chosen button and a 900 ms lock (misses counted, no
			fail state). The 4th-board win card shows <code>&lt;Confetti /&gt;</code> (skipped under reduced
			motion), realistic apple + watermelon in a dashed frame, 3 stars and Play again. Shared art
			only: <code>FruitArt</code>, <code>ShapeArt</code>, <code>BunnyFace</code> and
			<code>Confetti</code> — existing shared components and art keys, no new art keys or messages in
			this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Same or not mechanics">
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
				<h2 class="proto-title">{m.same_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips sp-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip sp-pip" class:full={on}></span>
					{/each}
				</div>
				<p class="sp-prompt">{promptText}</p>
				<p class="sp-hint">{m.same_hint()}</p>
				<p class="sp-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Mirror frames ────────────────────────────────────────── -->
				<div
					class="sp-stage mf-stage"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-kind={current.kind}
					data-answer={answerFor(current)}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="mf-scene" aria-hidden="true">
							<span class="mf-sun"></span>
							<span class="mf-cloud c1"></span>
							<span class="mf-cloud c2"></span>
							<span class="mf-picture-rail"></span>
							<span class="mf-wainscot"></span>
							<span class="mf-rug"></span>
							<span class="mf-shelf">
								<i class="mf-vase"></i>
								<i class="mf-book b1"></i>
								<i class="mf-book b2"></i>
								<i class="mf-fern"><b></b><b></b><b></b></i>
							</span>
						</div>
						<div class="mf-room">
							<div class="mf-bunny" class:hop={correct} aria-hidden="true">
								<span class="mf-bow"></span>
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="sp-pics mf-pics" aria-hidden="true">
								{@render pictureCard('mf', 'left', current.left)}
								{@render pictureCard('mf', 'right', current.right)}
								{@render verdict('mf')}
							</div>
							{@render options('mf')}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Bunny's photo booth ──────────────────────────────────── -->
				<div
					class="sp-stage pb-stage"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-kind={current.kind}
					data-answer={answerFor(current)}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="pb-scene" aria-hidden="true">
							<span class="pb-sun"></span>
							<span class="pb-cloud c1"></span>
							<span class="pb-cloud c2"></span>
							<span class="pb-hill h1"></span>
							<span class="pb-hill h2"></span>
							<span class="pb-bunting">
								<i></i><i></i><i></i><i></i><i></i><i></i>
							</span>
							<span class="pb-flower f1"></span>
							<span class="pb-flower f2"></span>
							<span class="pb-flower f3"></span>
							<span class="pb-flower f4"></span>
							<span class="pb-table">
								<i class="pb-album"></i>
								<i class="pb-stack"></i>
								<i class="pb-table-vase"></i>
							</span>
						</div>
						<div class="pb-booth">
							<div class="pb-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
								<span class="pb-camera"><i class="pb-lens"></i><i class="pb-visor"></i></span>
								{#if correct}<i class="pb-flash"></i>{/if}
							</div>
							<div class="sp-pics pb-pics" aria-hidden="true">
								<span class="pb-clothesline"></span>
								{@render pictureCard('pb', 'left', current.left)}
								{@render pictureCard('pb', 'right', current.right)}
								{@render verdict('pb')}
							</div>
							{@render options('pb')}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Twin-bot scanner ─────────────────────────────────────── -->
				<div
					class="sp-stage tb-stage"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-kind={current.kind}
					data-answer={answerFor(current)}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="tb-scene" aria-hidden="true">
							<span class="tb-pipe p1"></span>
							<span class="tb-pipe p2"></span>
							<span class="tb-gear g1"></span>
							<span class="tb-gear g2"></span>
							<span class="tb-lamp l1"></span>
							<span class="tb-lamp l2"></span>
							<span class="tb-lamp l3"></span>
							<span class="tb-floor"></span>
							<span class="tb-conveyor"><i></i><i></i><i></i><i></i></span>
						</div>
						<div class="tb-factory">
							<div class="tb-bot" class:arms-up={correct} class:retry={wrongActive} aria-hidden="true">
								<span class="tb-antenna"><i class="tb-antenna-light"></i></span>
								<span class="tb-head">
									<i class="tb-ear left"></i>
									<i class="tb-ear right"></i>
									<span class="tb-screen">{screenText}</span>
								</span>
								<span class="tb-body">
									<i class="tb-bolt b1"></i>
									<i class="tb-bolt b2"></i>
									<span class="tb-panel"><b></b><b></b><b></b></span>
								</span>
								<span class="tb-arm left"><i class="tb-claw"></i></span>
								<span class="tb-arm right"><i class="tb-claw"></i></span>
								<span class="tb-legs"><i></i><i></i></span>
							</div>
							<div class="sp-pics tb-pics" aria-hidden="true">
								{@render pictureCard('tb', 'left', current.left)}
								{@render pictureCard('tb', 'right', current.right)}
								{@render verdict('tb')}
							</div>
							{@render options('tb')}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback sp-feedback"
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
					<dt>Equation</dt>
					<dd data-state="equation">{statePanel.equation}</dd>
				</div>
				<div>
					<dt>{statePanel.progressLabel}</dt>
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
			<button class="btn secondary proto-reset" type="button" onclick={start}>Reset</button>
		</aside>
	</div>

	<section class="proto-tray" aria-label="Shared art in Same or not">
		<h2>
			Shared art reused
			<small>
				10 approved realistic <code>fruit.*</code> stickers fill the tray and the apple + watermelon
				win frame; <code>FruitArt</code>, <code>ShapeArt</code> and the shared <code>BunnyFace</code>
				(including <code>face.happy</code>) render the pictures and scenes — no new art keys or messages
				in this mechanics round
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
	.proto-banner .proto-hint,
	.proto-banner .proto-yes,
	.proto-banner .proto-no {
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

	.sp-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.sp-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.sp-pip.full {
		transform: scale(1.12);
	}

	.sp-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.sp-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.sp-helper {
		margin: 0.35rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.35rem 0.75rem;
		border-radius: 0.8rem;
		background: #fff7e6;
		color: #7a4a12;
		border: 2px solid #f3ddb9;
		transition:
			background-color 160ms ease,
			color 160ms ease,
			border-color 160ms ease;
	}

	.sp-helper.good {
		background: #eef9ea;
		color: #2d6b32;
		border-color: #a8d9a0;
	}

	.sp-helper.retry {
		background: #fdecea;
		color: #b93a34;
		border-color: #f2b5af;
	}

	.sp-stage {
		position: relative;
		margin-top: 0.75rem;
		border-radius: 1.35rem;
		border: 2px solid #efdcc0;
		overflow: hidden;
		background: #fff9ee;
	}

	.sp-feedback {
		margin-top: 0.35rem;
		min-height: 2.3rem;
		transition: color 160ms ease;
	}

	/* ── Shared pictures, verdict link/compare, sparks ─────────────────────── */
	.sp-pics {
		position: relative;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		align-items: center;
		justify-items: center;
	}

	.sp-pic {
		position: relative;
		margin: 0;
		min-width: 0;
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease,
			transform 180ms ease;
	}

	.sp-art {
		display: grid;
		place-items: center;
		width: 76%;
		aspect-ratio: 1;
		min-width: 0;
		pointer-events: none;
	}

	.sp-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.sp-pic.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.55rem rgba(245, 166, 35, 0.3),
			0 0.5rem 1rem rgba(140, 90, 20, 0.22);
	}

	.sp-link,
	.sp-compare {
		position: absolute;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%);
		z-index: 6;
		display: flex;
		align-items: center;
		justify-content: center;
		background: #f5a623;
		color: #fffdf7;
		border: 2px solid #fff8ea;
		font-weight: 800;
		line-height: 1;
		pointer-events: none;
		box-shadow:
			0 0 0 0.28rem rgba(255, 248, 234, 0.6),
			0 0.45rem 0.8rem rgba(140, 90, 20, 0.28);
	}

	.sp-link {
		min-width: 3.6rem;
		height: 2.1rem;
		padding: 0 0.7rem;
		border-radius: 999px;
		font-size: 1.05rem;
		animation: sp-link-pop 360ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	.sp-link::before,
	.sp-link::after {
		content: '';
		position: absolute;
		top: 50%;
		width: 0.85rem;
		height: 0.3rem;
		border-radius: 999px;
		background: #f5a623;
		transform: translateY(-50%);
	}

	.sp-link::before {
		right: 100%;
		margin-right: 0.1rem;
	}

	.sp-link::after {
		left: 100%;
		margin-left: 0.1rem;
	}

	.sp-heart {
		font-size: 1.1rem;
		animation: sp-heart-beat 640ms ease-in-out both;
	}

	.sp-compare {
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		animation: sp-compare-pop 360ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	.sp-cross {
		font-size: 1.25rem;
		animation: sp-cross-wiggle 460ms ease both;
	}

	.sp-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		display: block;
		pointer-events: none;
		z-index: 7;
	}

	.sp-spark {
		position: absolute;
		left: -0.24rem;
		top: -0.24rem;
		width: 0.48rem;
		height: 0.48rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 2px #fff8ea;
		animation: sp-spark-fly 640ms ease-out var(--delay, 0ms) both;
	}

	.sp-spark:nth-child(2n) {
		background: #e4574f;
	}

	.sp-spark:nth-child(3n) {
		background: #5aa9e6;
	}

	/* ── Answer options (Same / Different) ────────────────────────────────── */
	.sp-options {
		position: relative;
		z-index: 5;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.85rem;
		max-width: 24rem;
		margin: 0 auto;
		padding: 0.35rem 1rem 1.05rem;
	}

	.sp-option {
		font: inherit;
		font-weight: 800;
		font-size: 1.35rem;
		line-height: 1.2;
		color: var(--ink);
		background: #fffdf7;
		border: 3px solid #ecd7ba;
		border-radius: 1.25rem;
		min-height: 4.1rem;
		min-width: 0;
		padding: 0.55rem 0.75rem;
		cursor: pointer;
		box-shadow:
			0 0.32rem 0 #d9bd96,
			0 0.5rem 0.9rem rgba(110, 75, 35, 0.16);
		transition:
			transform 140ms ease,
			border-color 160ms ease,
			background-color 160ms ease,
			color 160ms ease,
			box-shadow 160ms ease;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.sp-option:disabled {
		cursor: default;
	}

	.mf-options .sp-option {
		background: #fff6e6;
		border-radius: 1.35rem;
		font-size: 1.5rem;
		min-height: 4.3rem;
	}

	.pb-options .sp-option {
		position: relative;
		background: #fffaf0;
		border: 3px dashed #c99a5e;
		border-radius: 0.95rem;
		font-size: 1.32rem;
		letter-spacing: 0.02em;
		padding: 0.6rem 0.6rem 0.5rem;
	}

	.pb-options .sp-option::before {
		content: '';
		position: absolute;
		inset: 0.24rem;
		border: 2px dotted #e2c69e;
		border-radius: 0.62rem;
		pointer-events: none;
	}

	.tb-options .sp-option {
		background: linear-gradient(#fffdf7, #edf4fb);
		border: 3px solid #9fb3c8;
		border-radius: 0.85rem;
		font-size: 1.28rem;
		letter-spacing: 0.02em;
		box-shadow:
			0 0.36rem 0 #7a8fa5,
			0 0.55rem 0.9rem rgba(50, 75, 100, 0.2);
	}

	.sp-option.good {
		border-color: #5da85f;
		background: #eef9ea;
		color: #2d6b32;
		box-shadow:
			0 0 0 0.28rem #5da85f,
			0 0 0 0.58rem rgba(93, 168, 95, 0.3),
			0 0.45rem 0 #4b8a4c,
			0 0.6rem 1rem rgba(40, 100, 50, 0.2);
		animation: sp-option-good 420ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	.pb-options .sp-option.good::before {
		border-color: #8fcf90;
	}

	.sp-option.wrong {
		border-color: #e4574f;
		background: #fdecea;
		color: #b93a34;
		box-shadow:
			0 0 0 0.28rem #e4574f,
			0 0 0 0.56rem rgba(228, 87, 79, 0.26),
			0 0.45rem 0 #b93a34,
			0 0.55rem 0.9rem rgba(140, 40, 35, 0.18);
		animation: sp-wrong-shake 440ms ease both;
	}

	.pb-options .sp-option.wrong::before {
		border-color: #e9a29b;
	}

	/* ── Done / win card ───────────────────────────────────────────────────── */
	.sp-done {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		padding: 1.5rem 1rem 1.65rem;
	}

	.sp-done h2 {
		margin: 0.55rem 0 0.3rem;
		font-size: 1.55rem;
	}

	.sp-done p {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
	}

	.sp-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 0.22rem dashed #c99a5e;
		box-shadow:
			0 0.3rem 0.6rem rgba(90, 55, 20, 0.16),
			inset 0 0 0 0.14rem #fff;
	}

	.sp-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.sp-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sp-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.7rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.sp-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.sp-stars span:nth-child(3) {
		transform: rotate(-8deg);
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
		min-width: 0;
	}

	.cue-item figcaption code {
		max-width: 100%;
		overflow-wrap: anywhere;
		word-break: break-word;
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

	/* ── A — Mirror frames ─────────────────────────────────────────────────── */
	.mf-stage {
		background: linear-gradient(#ffe9bd 0%, #fff3d6 46%, #f3ddb4 46%, #e8c993 100%);
	}

	.mf-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}

	.mf-sun {
		position: absolute;
		top: 1rem;
		right: 1.4rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #ffe88f, #f7c948);
		box-shadow: 0 0 0 0.55rem rgba(255, 224, 130, 0.4);
		animation: mf-sun-glow 4.2s ease-in-out infinite;
	}

	.mf-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.2rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.85;
		animation: mf-cloud-drift 7s ease-in-out infinite alternate;
	}

	.mf-cloud::before {
		content: '';
		position: absolute;
		width: 1.7rem;
		height: 1.7rem;
		top: -0.7rem;
		left: 0.65rem;
		border-radius: 50%;
		background: #ffffff;
	}

	.mf-cloud.c1 {
		top: 1.1rem;
		left: 22%;
	}

	.mf-cloud.c2 {
		--s: 0.78;
		top: 2rem;
		right: 27%;
		animation-delay: -2.4s;
	}

	.mf-picture-rail {
		position: absolute;
		top: 0.7rem;
		left: 8%;
		right: 8%;
		height: 0.24rem;
		border-radius: 999px;
		background: linear-gradient(#c58c54, #9a622f);
		opacity: 0.5;
	}

	.mf-wainscot {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 32%;
		background:
			repeating-linear-gradient(90deg, rgba(185, 124, 66, 0.18) 0 1.3rem, transparent 1.3rem 2.6rem),
			linear-gradient(#f1d9ad, #e4c38c);
		border-top: 0.22rem solid #d8b37c;
	}

	.mf-rug {
		position: absolute;
		left: 50%;
		bottom: 0.5rem;
		width: 62%;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(ellipse at center, #f4a3a3 0 55%, #fff1e6 56% 72%, #e08686 73% 100%);
		opacity: 0.85;
	}

	.mf-shelf {
		position: absolute;
		right: 1rem;
		bottom: 1.5rem;
		width: 5.1rem;
		height: 3.6rem;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.22rem;
		border-bottom: 0.26rem solid #a36a37;
	}

	.mf-vase {
		width: 1.05rem;
		height: 1.7rem;
		border-radius: 40% 40% 45% 45%;
		background: linear-gradient(#7fc2ea, #4f9dd1);
		border: 0.1rem solid #3d7fb5;
		box-shadow: inset 0.2rem 0 0 rgba(255, 255, 255, 0.24);
	}

	.mf-book {
		width: 0.55rem;
		border-radius: 0.1rem 0.1rem 0 0;
	}

	.mf-book.b1 {
		height: 1.5rem;
		background: #e4574f;
	}

	.mf-book.b2 {
		height: 1.15rem;
		background: #9b7ed9;
	}

	.mf-fern {
		position: relative;
		width: 1.5rem;
		height: 2.1rem;
	}

	.mf-fern b {
		position: absolute;
		bottom: 0;
		left: 50%;
		width: 0.42rem;
		height: 1.8rem;
		border-radius: 999px 999px 0 0;
		background: linear-gradient(#7cc26a, #4f9d55);
		transform-origin: 50% 100%;
		transform: translateX(-50%) rotate(var(--rot, 0deg));
		animation: mf-leaf-sway 3.4s ease-in-out infinite;
	}

	.mf-fern b:nth-child(1) {
		--rot: -28deg;
	}

	.mf-fern b:nth-child(2) {
		--rot: 2deg;
		height: 2.05rem;
		animation-delay: -1.1s;
	}

	.mf-fern b:nth-child(3) {
		--rot: 30deg;
		animation-delay: -1.9s;
	}

	.mf-room {
		position: relative;
		z-index: 1;
		padding: 0.5rem 0.75rem 0;
	}

	.mf-bunny {
		position: absolute;
		top: 0.4rem;
		left: 0.85rem;
		width: 3.7rem;
		height: 3.9rem;
		z-index: 4;
		transform-origin: 50% 100%;
	}

	.mf-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mf-bunny.hop {
		animation: mf-bunny-hop 640ms cubic-bezier(0.3, 1.5, 0.5, 1);
	}

	.mf-bow {
		position: absolute;
		top: 0.05rem;
		right: 0.25rem;
		width: 1.05rem;
		height: 0.72rem;
		z-index: 2;
	}

	.mf-bow::before,
	.mf-bow::after {
		content: '';
		position: absolute;
		top: 0.1rem;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
		background: #e4574f;
		border: 0.08rem solid #c8433c;
	}

	.mf-bow::before {
		left: 0;
		transform: rotate(-18deg);
	}

	.mf-bow::after {
		right: 0;
		transform: rotate(18deg);
	}

	.mf-pics {
		max-width: 29rem;
		margin: 0 auto;
		padding: 3.7rem 0.35rem 0.55rem;
		column-gap: clamp(0.9rem, 5vw, 2.5rem);
	}

	.mf-frame {
		aspect-ratio: 4 / 5;
		padding: 0.55rem 0.5rem 0.65rem;
		border: 0.32rem solid #b97c42;
		border-radius: 0.85rem 0.85rem 1.5rem 1.5rem / 0.6rem 0.6rem 1rem 1rem;
		background: linear-gradient(145deg, #d9a25f, #b97c42 55%, #9a622f);
		box-shadow:
			0 0.36rem 0 #8a5728,
			0 0.6rem 1rem rgba(90, 55, 20, 0.25),
			inset 0 0 0 0.2rem #e7bf86;
	}

	.mf-frame .sp-art {
		width: 74%;
		padding: 0.42rem;
		border-radius: 0.4rem;
		background: #fffdf7;
		border: 0.2rem solid #f0dfc8;
		box-shadow:
			inset 0 0 0 0.16rem #e8c98c,
			0 0.1rem 0.3rem rgba(90, 55, 20, 0.18);
	}

	.mf-corner {
		position: absolute;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #ffe1a8, #d9a25f 60%, #a36a37);
		border: 0.1rem solid #8a5728;
		z-index: 2;
	}

	.mf-corner.tl {
		top: 0.18rem;
		left: 0.18rem;
	}

	.mf-corner.tr {
		top: 0.18rem;
		right: 0.18rem;
	}

	.mf-corner.bl {
		bottom: 0.18rem;
		left: 0.18rem;
	}

	.mf-corner.br {
		bottom: 0.18rem;
		right: 0.18rem;
	}

	.mf-carving {
		position: absolute;
		left: 50%;
		transform: translateX(-50%);
		width: 2.3rem;
		height: 0.36rem;
		border-radius: 999px;
		background: linear-gradient(90deg, transparent, #f3d39c 20% 80%, transparent);
		z-index: 2;
		opacity: 0.9;
	}

	.mf-carving.top {
		top: 0.2rem;
	}

	.mf-carving.bottom {
		bottom: 0.24rem;
		width: 1.6rem;
	}

	.mf-frame.glow {
		animation: mf-frame-glow 640ms ease both;
	}

	.mf-link {
		min-width: 4.2rem;
	}

	/* ── B — Bunny's photo booth ───────────────────────────────────────────── */
	.pb-stage {
		background: linear-gradient(#bfe8ff 0%, #e8f8ff 42%, #a9dd8d 42%, #8ccf6f 100%);
	}

	.pb-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}

	.pb-sun {
		position: absolute;
		top: 0.9rem;
		right: 1.2rem;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #ffe88f, #f7c948);
		box-shadow: 0 0 0 0.5rem rgba(255, 224, 130, 0.4);
		animation: pb-sun-pulse 4s ease-in-out infinite;
	}

	.pb-cloud {
		position: absolute;
		width: 4rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.9;
		animation: pb-cloud-drift 8s ease-in-out infinite alternate;
	}

	.pb-cloud::before {
		content: '';
		position: absolute;
		width: 1.6rem;
		height: 1.6rem;
		top: -0.65rem;
		left: 0.6rem;
		border-radius: 50%;
		background: #ffffff;
	}

	.pb-cloud.c1 {
		top: 1rem;
		left: 20%;
	}

	.pb-cloud.c2 {
		--s: 0.75;
		top: 1.9rem;
		right: 31%;
		animation-delay: -2.8s;
	}

	.pb-hill {
		position: absolute;
		bottom: -3rem;
		border-radius: 50%;
	}

	.pb-hill.h1 {
		left: -3rem;
		width: 15rem;
		height: 7rem;
		background: #9bd67c;
	}

	.pb-hill.h2 {
		right: -3.2rem;
		width: 16rem;
		height: 6.4rem;
		background: #84c868;
	}

	.pb-flower {
		position: absolute;
		width: 0.95rem;
		height: 0.95rem;
		border-radius: 50%;
		background: radial-gradient(circle, #f5a623 0 30%, #ffffff 32% 62%, transparent 64%);
		animation: pb-flower-sway 3.2s ease-in-out infinite;
		z-index: 1;
	}

	.pb-flower.f1 {
		bottom: 0.7rem;
		left: 0.8rem;
	}

	.pb-flower.f2 {
		bottom: 0.45rem;
		left: 2.3rem;
		animation-delay: -1s;
	}

	.pb-flower.f3 {
		bottom: 0.65rem;
		right: 3.4rem;
		animation-delay: -1.8s;
	}

	.pb-flower.f4 {
		bottom: 0.45rem;
		right: 1.1rem;
		animation-delay: -2.4s;
	}

	.pb-bunting {
		position: absolute;
		top: 0.25rem;
		left: 24%;
		right: 24%;
		height: 1.3rem;
		border-top: 0.14rem solid #c99a5f;
		border-radius: 50%;
	}

	.pb-bunting i {
		position: absolute;
		top: 0;
		width: 0;
		height: 0;
		border-left: 0.36rem solid transparent;
		border-right: 0.36rem solid transparent;
		border-top: 0.6rem solid #e4574f;
	}

	.pb-bunting i:nth-child(1) {
		left: 4%;
	}

	.pb-bunting i:nth-child(2) {
		left: 21%;
		top: 0.14rem;
		border-top-color: #f5a623;
	}

	.pb-bunting i:nth-child(3) {
		left: 39%;
		top: 0.22rem;
		border-top-color: #5aa9e6;
	}

	.pb-bunting i:nth-child(4) {
		left: 57%;
		top: 0.22rem;
		border-top-color: #5da85f;
	}

	.pb-bunting i:nth-child(5) {
		left: 75%;
		top: 0.12rem;
		border-top-color: #9b7ed9;
	}

	.pb-bunting i:nth-child(6) {
		left: 92%;
	}

	.pb-table {
		position: absolute;
		right: 0.8rem;
		bottom: 1.2rem;
		width: 5.6rem;
		height: 2.5rem;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.3rem;
		border-bottom: 0.28rem solid #a36a37;
		z-index: 1;
	}

	.pb-album {
		width: 2.3rem;
		height: 1.5rem;
		border-radius: 0.2rem;
		background: linear-gradient(135deg, #e4574f, #c8433c);
		border: 0.14rem solid #a5342e;
		box-shadow:
			inset 0.45rem 0 0 rgba(255, 255, 255, 0.25),
			0 0.12rem 0 #8f2b26;
		transform: rotate(-4deg);
	}

	.pb-stack {
		width: 1.35rem;
		height: 1.1rem;
		border-radius: 0.15rem;
		background: repeating-linear-gradient(#fffdf7 0 0.22rem, #e8d6b8 0.22rem 0.3rem);
		border: 0.12rem solid #cbb48e;
		transform: rotate(4deg);
	}

	.pb-table-vase {
		width: 0.72rem;
		height: 1.35rem;
		border-radius: 40% 40% 45% 45%;
		background: linear-gradient(#9b7ed9, #7559bb);
		border: 0.1rem solid #5f46a0;
	}

	.pb-booth {
		position: relative;
		z-index: 1;
		padding: 0.45rem 0.75rem 0;
	}

	.pb-bunny {
		position: absolute;
		top: 0.3rem;
		left: 0.85rem;
		width: 3.9rem;
		height: 4.1rem;
		z-index: 5;
		transform-origin: 50% 100%;
	}

	.pb-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pb-bunny.hop {
		animation: pb-bunny-hop 640ms cubic-bezier(0.3, 1.5, 0.5, 1);
	}

	.pb-camera {
		position: absolute;
		right: -1.2rem;
		bottom: 0.1rem;
		width: 2.3rem;
		height: 1.6rem;
		border-radius: 0.35rem;
		background: linear-gradient(#5b6b7c, #3c4956);
		border: 0.14rem solid #2c3640;
		box-shadow: 0 0.12rem 0 #232c34;
		z-index: 2;
	}

	.pb-camera::before {
		content: '';
		position: absolute;
		top: -0.38rem;
		left: 0.4rem;
		width: 0.9rem;
		height: 0.42rem;
		border-radius: 0.18rem 0.18rem 0 0;
		background: #3c4956;
		border: 0.12rem solid #2c3640;
	}

	.pb-lens {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.92rem;
		height: 0.92rem;
		margin: -0.46rem 0 0 -0.46rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #bfe8ff 0 22%, #5aa9e6 24% 55%, #2c3640 58% 100%);
		border: 0.12rem solid #1f272e;
	}

	.pb-visor {
		position: absolute;
		right: 0.2rem;
		top: 0.2rem;
		width: 0.38rem;
		height: 0.28rem;
		border-radius: 0.12rem;
		background: #f5a623;
	}

	.pb-flash {
		position: absolute;
		right: -1.7rem;
		top: 1.2rem;
		width: 1.8rem;
		height: 1.8rem;
		background: #ffe06a;
		clip-path: polygon(50% 0%, 61% 36%, 100% 50%, 61% 64%, 50% 100%, 39% 64%, 0% 50%, 39% 36%);
		filter: drop-shadow(0 0 0.45rem rgba(255, 214, 110, 0.85));
		animation: pb-flash-pop 520ms ease-out both;
		z-index: 3;
		pointer-events: none;
	}

	.pb-pics {
		max-width: 29rem;
		margin: 0 auto;
		padding: 4.15rem 0.45rem 0.55rem;
		column-gap: clamp(0.9rem, 5vw, 2.5rem);
	}

	.pb-clothesline {
		position: absolute;
		left: -1rem;
		right: -1rem;
		top: 3.78rem;
		height: 0.2rem;
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #c99a5f 0 0.55rem, #b9854a 0.55rem 1.1rem);
		z-index: 0;
	}

	.pb-photo {
		aspect-ratio: 4 / 5;
		padding: 0.55rem 0.45rem 1.15rem;
		background: #fffdf7;
		border: 0.22rem solid #e6d2b4;
		border-radius: 0.4rem;
		box-shadow:
			0 0.36rem 0.75rem rgba(90, 60, 25, 0.24),
			0 0.2rem 0 #e6d2b4;
		z-index: 1;
		justify-content: flex-start;
		transform-origin: 50% 0;
	}

	.pb-photo .sp-art {
		width: 88%;
		margin-top: 0.15rem;
		padding: 0.2rem;
		border-radius: 0.2rem;
		background: #fbf3e3;
	}

	.pb-clip {
		position: absolute;
		top: -0.62rem;
		left: 50%;
		width: 0.52rem;
		height: 1.15rem;
		margin-left: -0.26rem;
		border-radius: 0.18rem;
		background: linear-gradient(90deg, #e2b475, #c9945a 55%, #b07c44);
		border: 0.1rem solid #94622f;
		box-shadow: 0 0.08rem 0.2rem rgba(80, 45, 15, 0.3);
		z-index: 3;
	}

	.pb-clip::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.2rem;
		bottom: 0.2rem;
		width: 0.08rem;
		background: #94622f;
		transform: translateX(-50%);
	}

	.pb-caption {
		display: flex;
		gap: 0.18rem;
		margin-top: 0.32rem;
	}

	.pb-caption i {
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #f4a3a3;
	}

	.pb-caption i:nth-child(2) {
		background: #f5a623;
	}

	.pb-photo.glow {
		animation: pb-photo-swing 760ms ease-in-out both;
	}

	.pb-diff {
		box-shadow:
			0 0 0 0.3rem #f5a623,
			0 0 0 0.6rem rgba(245, 166, 35, 0.3),
			0 0.45rem 0.8rem rgba(140, 90, 20, 0.28);
	}

	/* ── C — Twin-bot scanner ──────────────────────────────────────────────── */
	.tb-stage {
		background: linear-gradient(#d6e8f5 0%, #eaf5ff 38%, #c2d4e4 38%, #aebfd2 100%);
	}

	.tb-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.35) 0 1.9rem,
			transparent 1.9rem 3.8rem
		);
	}

	.tb-pipe {
		position: absolute;
		background: linear-gradient(#f0a45d, #d97e2e);
		border: 0.12rem solid #b5661f;
		border-radius: 999px;
	}

	.tb-pipe.p1 {
		top: 0.55rem;
		left: 6%;
		width: 32%;
		height: 0.55rem;
	}

	.tb-pipe.p1::after {
		content: '';
		position: absolute;
		right: -0.1rem;
		top: -0.2rem;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: #d97e2e;
		border: 0.12rem solid #b5661f;
	}

	.tb-pipe.p2 {
		top: 0.55rem;
		right: 6%;
		width: 26%;
		height: 0.55rem;
	}

	.tb-pipe.p2::before {
		content: '';
		position: absolute;
		left: -0.1rem;
		top: -0.2rem;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: #d97e2e;
		border: 0.12rem solid #b5661f;
	}

	.tb-gear {
		position: absolute;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 50%;
		background: repeating-conic-gradient(#8fa3b8 0 12deg, #6f8499 12deg 24deg);
		border: 0.12rem solid #5f7388;
		animation: tb-gear-spin 9s linear infinite;
	}

	.tb-gear::before {
		content: '';
		position: absolute;
		inset: 0.42rem;
		border-radius: 50%;
		background: #d6e8f5;
		border: 0.12rem solid #5f7388;
	}

	.tb-gear.g1 {
		top: 3.1rem;
		left: 0.9rem;
	}

	.tb-gear.g2 {
		top: 4.1rem;
		left: 2.5rem;
		width: 1.25rem;
		height: 1.25rem;
		animation-duration: 6s;
		animation-direction: reverse;
	}

	.tb-gear.g2::before {
		inset: 0.28rem;
	}

	.tb-lamp {
		position: absolute;
		top: 1.3rem;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 0.18rem rgba(245, 166, 35, 0.3);
		animation: tb-lamp-blink 2.2s ease-in-out infinite;
	}

	.tb-lamp.l1 {
		left: 34%;
	}

	.tb-lamp.l2 {
		left: 50%;
		background: #5aa9e6;
		box-shadow: 0 0 0 0.18rem rgba(90, 169, 230, 0.3);
		animation-delay: -0.7s;
	}

	.tb-lamp.l3 {
		left: 66%;
		background: #5da85f;
		box-shadow: 0 0 0 0.18rem rgba(93, 168, 95, 0.3);
		animation-delay: -1.4s;
	}

	.tb-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 3.35rem;
		background:
			repeating-linear-gradient(90deg, rgba(90, 115, 140, 0.16) 0 1.5rem, transparent 1.5rem 3rem),
			linear-gradient(#b9cade, #9fb3c8);
		border-top: 0.18rem solid #8fa3b8;
	}

	.tb-conveyor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 3.35rem;
		height: 0.65rem;
		background: repeating-linear-gradient(90deg, #f5a623 0 1rem, #d98a1f 1rem 2rem);
		border-top: 0.14rem solid #b36f14;
		border-bottom: 0.14rem solid #b36f14;
		opacity: 0.8;
	}

	.tb-conveyor i {
		position: absolute;
		bottom: -0.5rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: #6f8499;
		border: 0.12rem solid #4f6378;
	}

	.tb-conveyor i:nth-child(1) {
		left: 12%;
	}

	.tb-conveyor i:nth-child(2) {
		left: 38%;
	}

	.tb-conveyor i:nth-child(3) {
		left: 64%;
	}

	.tb-conveyor i:nth-child(4) {
		left: 88%;
	}

	.tb-factory {
		position: relative;
		z-index: 1;
		padding: 0.55rem 0.75rem 0;
	}

	.tb-bot {
		position: relative;
		z-index: 4;
		width: 3.9rem;
		height: 7.15rem;
		margin: 0.15rem auto 0.15rem;
	}

	.tb-antenna {
		position: absolute;
		top: 0;
		left: 50%;
		width: 0.22rem;
		height: 1.05rem;
		margin-left: -0.11rem;
		border-radius: 999px;
		background: #8fa3b8;
		border: 0.08rem solid #6f8499;
		z-index: 1;
	}

	.tb-antenna-light {
		position: absolute;
		top: -0.24rem;
		left: 50%;
		width: 0.62rem;
		height: 0.62rem;
		margin-left: -0.31rem;
		border-radius: 50%;
		background: #f5a623;
		border: 0.1rem solid #c4841a;
		box-shadow: 0 0 0 0.2rem rgba(245, 166, 35, 0.35);
		animation: tb-antenna-blink 1.8s ease-in-out infinite;
	}

	.tb-head {
		position: absolute;
		top: 0.95rem;
		left: 50%;
		width: 4.6rem;
		height: 2.5rem;
		margin-left: -2.3rem;
		border-radius: 0.85rem;
		background: linear-gradient(#e9f3fb, #c2d8ea);
		border: 0.2rem solid #8fa3b8;
		box-shadow: 0 0.2rem 0 #7a8fa5;
		display: grid;
		place-items: center;
		z-index: 3;
	}

	.tb-ear {
		position: absolute;
		top: 0.5rem;
		width: 0.45rem;
		height: 0.95rem;
		border-radius: 0.22rem;
		background: #f5a623;
		border: 0.14rem solid #c4841a;
	}

	.tb-ear.left {
		left: -0.5rem;
	}

	.tb-ear.right {
		right: -0.5rem;
	}

	.tb-screen {
		width: 78%;
		height: 1.45rem;
		display: grid;
		place-items: center;
		padding: 0.08rem 0.15rem;
		border-radius: 0.45rem;
		background: #1f2c38;
		border: 0.14rem solid #4f6378;
		box-shadow: inset 0 0 0.35rem rgba(127, 224, 255, 0.35);
		color: #a9e9ff;
		font-size: 0.56rem;
		font-weight: 800;
		line-height: 1.1;
		letter-spacing: 0.02em;
		text-align: center;
		overflow: hidden;
	}

	.tb-body {
		position: absolute;
		top: 3.35rem;
		left: 50%;
		width: 3.9rem;
		height: 2.55rem;
		margin-left: -1.95rem;
		border-radius: 0.85rem;
		background: linear-gradient(#d6e8f5, #a9c2d8);
		border: 0.2rem solid #8fa3b8;
		box-shadow: 0 0.24rem 0 #7a8fa5;
		z-index: 2;
	}

	.tb-bolt {
		position: absolute;
		top: 0.22rem;
		width: 0.26rem;
		height: 0.26rem;
		border-radius: 50%;
		background: #7a8fa5;
	}

	.tb-bolt.b1 {
		left: 0.3rem;
	}

	.tb-bolt.b2 {
		right: 0.3rem;
	}

	.tb-panel {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 2.3rem;
		height: 1.05rem;
		transform: translate(-50%, -50%);
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.2rem;
		border-radius: 0.35rem;
		background: #22303c;
		border: 0.12rem solid #4f6378;
	}

	.tb-panel b {
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: #f5a623;
	}

	.tb-panel b:nth-child(2) {
		background: #5aa9e6;
	}

	.tb-panel b:nth-child(3) {
		background: #5da85f;
	}

	.tb-arm {
		position: absolute;
		top: 3.55rem;
		width: 0.72rem;
		height: 2.4rem;
		border-radius: 0.36rem;
		background: linear-gradient(#f5a623, #d98a1f);
		border: 0.16rem solid #b36f14;
		transform-origin: 50% 0.35rem;
		transition: transform 260ms ease;
		z-index: 1;
	}

	.tb-arm.left {
		left: -0.5rem;
		transform: rotate(14deg);
	}

	.tb-arm.right {
		right: -0.5rem;
		transform: rotate(-14deg);
	}

	.tb-claw {
		position: absolute;
		left: 50%;
		bottom: -0.24rem;
		width: 0.88rem;
		height: 0.5rem;
		margin-left: -0.44rem;
		border: 0.16rem solid #7a8fa5;
		border-top: 0;
		border-radius: 0 0 0.5rem 0.5rem;
		background: transparent;
	}

	.tb-bot.arms-up .tb-arm.left {
		transform: rotate(152deg);
	}

	.tb-bot.arms-up .tb-arm.right {
		transform: rotate(-152deg);
	}

	.tb-legs {
		position: absolute;
		bottom: 0.05rem;
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		gap: 0.8rem;
		z-index: 1;
	}

	.tb-legs i {
		width: 0.7rem;
		height: 1.05rem;
		border-radius: 0.25rem 0.25rem 0.45rem 0.45rem;
		background: #8fa3b8;
		border: 0.16rem solid #6f8499;
	}

	.tb-pics {
		max-width: 27rem;
		margin: 0 auto;
		padding: 0.25rem 0.45rem 0.65rem;
		column-gap: clamp(0.9rem, 5vw, 2.3rem);
	}

	.tb-window {
		aspect-ratio: 1 / 1.04;
		padding: 0.55rem 0.45rem 0.5rem;
		border: 0.3rem solid #8fa3b8;
		border-radius: 1rem;
		background: linear-gradient(#f7fcff, #d7e9f6);
		box-shadow:
			0 0.32rem 0 #6f8499,
			0 0.55rem 0.9rem rgba(50, 75, 100, 0.22),
			inset 0 0 0 0.18rem #fff;
		overflow: hidden;
	}

	.tb-window .sp-art {
		width: 80%;
		padding: 0.2rem;
		border-radius: 0.4rem;
		background: #fffdf7;
		border: 0.14rem solid #e3eef6;
	}

	.tb-window-bar {
		position: absolute;
		top: 0.22rem;
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		gap: 0.18rem;
		z-index: 2;
	}

	.tb-window-bar i {
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #8fa3b8;
	}

	.tb-window-bar i:nth-child(1) {
		background: #e4574f;
	}

	.tb-window-bar i:nth-child(2) {
		background: #f5a623;
	}

	.tb-window-bar i:nth-child(3) {
		background: #5da85f;
	}

	.tb-scanline {
		position: absolute;
		left: 10%;
		right: 10%;
		top: 20%;
		height: 0.18rem;
		border-radius: 999px;
		background: rgba(90, 169, 230, 0.5);
		opacity: 0.6;
		transition:
			opacity 180ms ease,
			background-color 180ms ease;
		z-index: 2;
	}

	.tb-window.glow .tb-scanline {
		background: #f5a623;
		opacity: 0.95;
		animation: tb-scan 900ms ease-in-out infinite alternate;
	}

	.tb-window.glow {
		animation: tb-window-glow 640ms ease both;
	}

	.tb-link {
		min-width: 4.8rem;
		height: 2.2rem;
		box-shadow:
			0 0 0 0.3rem rgba(255, 248, 234, 0.65),
			0 0 0 0.62rem rgba(245, 166, 35, 0.28),
			0 0.45rem 0.8rem rgba(140, 90, 20, 0.28);
	}

	.tb-diff {
		box-shadow:
			0 0 0 0.3rem #f5a623,
			0 0 0 0.6rem rgba(245, 166, 35, 0.3),
			0 0.45rem 0.8rem rgba(140, 90, 20, 0.28);
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes sp-link-pop {
		from {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.55);
		}
		to {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1);
		}
	}

	@keyframes sp-compare-pop {
		from {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.55) rotate(-14deg);
		}
		to {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1) rotate(0deg);
		}
	}

	@keyframes sp-heart-beat {
		0%,
		100% {
			transform: scale(1);
		}
		40% {
			transform: scale(1.32);
		}
		70% {
			transform: scale(0.96);
		}
	}

	@keyframes sp-cross-wiggle {
		0%,
		100% {
			transform: rotate(0deg);
		}
		30% {
			transform: rotate(-16deg) scale(1.12);
		}
		65% {
			transform: rotate(12deg);
		}
	}

	@keyframes sp-spark-fly {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.3) rotate(0deg);
		}
		20% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(1) rotate(var(--rot));
		}
	}

	@keyframes sp-option-good {
		0% {
			transform: scale(0.96);
		}
		60% {
			transform: scale(1.04);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes sp-wrong-shake {
		0%,
		100% {
			transform: translateX(0);
		}
		20% {
			transform: translateX(-0.42rem);
		}
		45% {
			transform: translateX(0.42rem);
		}
		70% {
			transform: translateX(-0.22rem);
		}
	}

	@keyframes mf-sun-glow {
		0%,
		100% {
			box-shadow: 0 0 0 0.5rem rgba(255, 224, 130, 0.35);
		}
		50% {
			box-shadow: 0 0 0 0.8rem rgba(255, 224, 130, 0.55);
		}
	}

	@keyframes mf-cloud-drift {
		from {
			transform: translateX(-0.4rem) scale(var(--s, 1));
		}
		to {
			transform: translateX(0.6rem) scale(var(--s, 1));
		}
	}

	@keyframes mf-leaf-sway {
		0%,
		100% {
			transform: translateX(-50%) rotate(calc(var(--rot, 0deg) - 5deg));
		}
		50% {
			transform: translateX(-50%) rotate(calc(var(--rot, 0deg) + 5deg));
		}
	}

	@keyframes mf-bunny-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.85rem) scale(1.04);
		}
		65% {
			transform: translateY(-0.35rem) scale(1.01);
		}
	}

	@keyframes mf-frame-glow {
		0% {
			transform: translateY(0);
			filter: brightness(1);
		}
		55% {
			transform: translateY(-0.22rem);
			filter: brightness(1.06);
		}
		100% {
			transform: translateY(0);
			filter: brightness(1.03);
		}
	}

	@keyframes pb-sun-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.45rem rgba(255, 224, 130, 0.35);
		}
		50% {
			box-shadow: 0 0 0 0.75rem rgba(255, 224, 130, 0.55);
		}
	}

	@keyframes pb-cloud-drift {
		from {
			transform: translateX(-0.5rem) scale(var(--s, 1));
		}
		to {
			transform: translateX(0.7rem) scale(var(--s, 1));
		}
	}

	@keyframes pb-flower-sway {
		0%,
		100% {
			transform: rotate(-8deg);
		}
		50% {
			transform: rotate(8deg);
		}
	}

	@keyframes pb-bunny-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.85rem) scale(1.04);
		}
		65% {
			transform: translateY(-0.35rem) scale(1.01);
		}
	}

	@keyframes pb-photo-swing {
		0% {
			transform: rotate(0deg);
		}
		25% {
			transform: rotate(-3.2deg);
		}
		55% {
			transform: rotate(2.6deg);
		}
		80% {
			transform: rotate(-1.2deg);
		}
		100% {
			transform: rotate(0deg);
		}
	}

	@keyframes pb-flash-pop {
		0% {
			opacity: 0;
			transform: scale(0.3) rotate(-20deg);
		}
		45% {
			opacity: 1;
			transform: scale(1.15) rotate(6deg);
		}
		100% {
			opacity: 0.95;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes tb-gear-spin {
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes tb-lamp-blink {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.35;
		}
	}

	@keyframes tb-antenna-blink {
		0%,
		100% {
			opacity: 1;
			box-shadow: 0 0 0 0.2rem rgba(245, 166, 35, 0.4);
		}
		50% {
			opacity: 0.55;
			box-shadow: 0 0 0 0.35rem rgba(245, 166, 35, 0.2);
		}
	}

	@keyframes tb-scan {
		from {
			transform: translateY(0);
		}
		to {
			transform: translateY(6.2rem);
		}
	}

	@keyframes tb-window-glow {
		0% {
			transform: scale(1);
			filter: brightness(1);
		}
		50% {
			transform: scale(1.03);
			filter: brightness(1.07);
		}
		100% {
			transform: scale(1.01);
			filter: brightness(1.03);
		}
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

		.sp-prompt {
			font-size: 1.32rem;
		}

		.sp-helper {
			font-size: 0.84rem;
		}

		.sp-options {
			gap: 0.6rem;
			padding: 0.3rem 0.65rem 0.85rem;
		}

		.sp-option,
		.mf-options .sp-option {
			font-size: 1.12rem;
			min-height: 3.9rem;
			border-radius: 1rem;
		}

		.pb-options .sp-option {
			font-size: 1.08rem;
			border-radius: 0.85rem;
		}

		.tb-options .sp-option {
			font-size: 1.05rem;
		}

		.sp-link {
			min-width: 3rem;
			height: 1.9rem;
			padding: 0 0.55rem;
			font-size: 0.95rem;
		}

		.sp-link::before,
		.sp-link::after {
			width: 0.5rem;
		}

		.sp-compare {
			width: 2.15rem;
			height: 2.15rem;
		}

		.mf-room {
			padding: 0.4rem 0.5rem 0;
		}

		.mf-bunny {
			left: 0.6rem;
			top: 0.35rem;
			width: 3.1rem;
			height: 3.3rem;
		}

		.mf-pics {
			padding-top: 3.35rem;
			column-gap: 0.95rem;
		}

		.mf-frame {
			padding: 0.42rem 0.38rem 0.5rem;
		}

		.mf-frame .sp-art {
			width: 78%;
			padding: 0.28rem;
		}

		.mf-corner {
			width: 0.5rem;
			height: 0.5rem;
		}

		.mf-carving {
			width: 1.5rem;
			height: 0.28rem;
		}

		.mf-shelf {
			right: 0.45rem;
			bottom: 1.2rem;
			transform: scale(0.8);
			transform-origin: bottom right;
		}

		.pb-booth {
			padding: 0.4rem 0.5rem 0;
		}

		.pb-bunny {
			left: 0.55rem;
			top: 0.35rem;
			width: 3.2rem;
			height: 3.4rem;
		}

		.pb-camera {
			transform: scale(0.82);
			transform-origin: left bottom;
			right: -1.05rem;
		}

		.pb-flash {
			right: -1.5rem;
			top: 1.05rem;
			width: 1.5rem;
			height: 1.5rem;
		}

		.pb-bunting {
			display: none;
		}

		.pb-pics {
			padding-top: 3.55rem;
			column-gap: 0.95rem;
		}

		.pb-clothesline {
			top: 3.18rem;
		}

		.pb-photo {
			padding: 0.42rem 0.35rem 0.9rem;
		}

		.pb-photo .sp-art {
			width: 90%;
		}

		.pb-table {
			right: 0.35rem;
			bottom: 0.65rem;
			transform: scale(0.65);
			transform-origin: bottom right;
		}

		.tb-factory {
			padding: 0.45rem 0.5rem 0;
		}

		.tb-bot {
			transform: scale(0.82);
			transform-origin: 50% 100%;
			margin-top: -0.85rem;
		}

		.tb-pics {
			column-gap: 0.95rem;
		}

		.tb-window {
			padding: 0.45rem 0.35rem 0.4rem;
		}

		.tb-gear.g1 {
			left: 0.35rem;
			top: 3.2rem;
		}

		.tb-gear.g2 {
			left: 1.4rem;
		}

		.cue-grid {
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
		.proto-shell :global(*),
		.proto-shell :global(*::before),
		.proto-shell :global(*::after) {
			animation-name: none !important;
			animation-duration: 0s !important;
			animation-delay: 0s !important;
			animation-iteration-count: 1 !important;
			transition-duration: 0s !important;
			transition-delay: 0s !important;
		}

		.proto-switcher,
		.proto-switcher-arrow,
		.proto-switcher-tab {
			animation: none !important;
			transition: none !important;
		}

		.sp-burst {
			display: none !important;
		}

		.sp-option:not(:disabled):hover,
		.proto-tab:hover {
			transform: none;
		}
	}
</style>
