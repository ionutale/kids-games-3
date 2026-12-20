<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Shadow match redesign, round 1 (mechanics).
	 *
	 * Three genuinely different mechanics over the same four demo boards
	 * (levels 1, 4, 7, 10), all reusing the existing shared art:
	 *   A. Shadow puppet theater (sp-) — cozy puppet stage with red curtains,
	 *      bunting, footlights and the shared bunny puppeteer; pale honey
	 *      screen holds the silhouette and option cards sit along the stage
	 *      front. Right picture: screen reveals color/green, curtains wiggle,
	 *      6 sparks, bunny hop; wrong: coral wobble + 900 ms lock.
	 *   B. Sunny wall shadows (sw-) — sunlit wall and floor with window,
	 *      potted plant and bunny; big shadow silhouette on the wall, option
	 *      cards on the floor table. Right picture: jumps up beside its shadow
	 *      with green ring + honey loop, 6 sparks, hop; wrong: coral + lock.
	 *   C. Shadow-bot matcher (sm-) — toy factory with a boxy CSS robot (screen
	 *      face, antenna, arms), silhouette in a scanning window, option cards
	 *      on a conveyor belt. Right picture: scanner beam sweeps, window
	 *      reveals the colored picture, robot celebrates, 6 sparks; wrong:
	 *      coral + bot shake + lock.
	 * Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ShapeId } from '#lib/color-shapes.js';
	import type { FruitId } from '#lib/count-fruit.js';
	import type { EmotionId } from '#lib/feelings.js';
	import type { ShadowKind, ShadowRound } from '#lib/shadow-match.js';
	import {
		BOARD_SUMMARY,
		DEMO_BOARDS,
		DEMO_FRUITS,
		MECHANIC_ORDER,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		equationFor,
		isMechanicKey,
		mechanicConfig,
		pictureArtKey,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/shadow-match-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import ShapeArt from '#lib/components/ShapeArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const SPARKS = [
		{ x: '-2.3rem', y: '-1.7rem', r: '-25deg', d: 0 },
		{ x: '2.1rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2.2rem', y: '1.4rem', r: '15deg', d: 80 },
		{ x: '2.3rem', y: '1.3rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.4rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.2rem', r: '-10deg', d: 55 }
	] as const;
	const range = (n: number) => Array.from({ length: n }, (_, i) => i);

	const initialVariant = page.url.searchParams.get('variant');
	let mechanic = $state<PrototypeMechanicKey>(isMechanicKey(initialVariant) ? initialVariant : 'A');
	const active = $derived(mechanicConfig(mechanic));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/shadow-match', { locale }));

	// ── Shared board state ──────────────────────────────────────────────────
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<string | null>(null);
	let misses = $state(0);
	let reduced = $state(false);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const statePanel = $derived.by(() => ({
		board: `${done ? TOTAL_DEMO_BOARDS : board + 1} / ${TOTAL_DEMO_BOARDS}`,
		equation: done ? '—' : equationFor(current.kind),
		progressLabel: 'Matched',
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			done || picked === null
				? '—'
				: correct
					? `Picked ${picked} ✓`
					: `Picked ${picked} · not the shadow`,
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));

	const words = (key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? '';

	function labelFor(kind: ShadowKind, key: string): string {
		if (kind === 'fruit') return key;
		if (kind === 'shape') return words(`shape_${key}`);
		return words(`emotion_${key}`);
	}

	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		const sync = () => {
			reduced = query.matches;
		};
		sync();
		query.addEventListener('change', sync);
		return () => query.removeEventListener('change', sync);
	});

	// ── Timers ──────────────────────────────────────────────────────────────
	let alive = true;
	function makeTimers() {
		const timers = new Set<ReturnType<typeof setTimeout>>();
		return {
			later(ms: number, fn: () => void): void {
				const timer = setTimeout(() => {
					timers.delete(timer);
					if (alive) fn();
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

	// ── Board flow ──────────────────────────────────────────────────────────
	function start(): void {
		timers.clear();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		misses = 0;
	}

	function attempt(option: string): void {
		if (!alive || done || feedback !== null) return;
		picked = option;
		if (option === current.answer) {
			feedback = 'correct';
			const answered = board;
			timers.later(ADVANCE_MS, () => {
				pips = pips.map((filled, index) => (index === Math.min(answered, 2) ? true : filled));
				feedback = null;
				picked = null;
				if (answered + 1 >= DEMO_BOARDS.length) done = true;
				else board = answered + 1;
			});
		} else {
			feedback = 'wrong';
			misses += 1;
			timers.later(WRONG_MS, () => {
				feedback = null;
				picked = null;
			});
		}
	}

	// ── Switcher / tabs ─────────────────────────────────────────────────────
	function goMechanic(key: PrototypeMechanicKey): void {
		if (key !== mechanic) {
			mechanic = key;
			start();
		}
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}

	function cycleMechanic(delta: number): void {
		const index = MECHANIC_ORDER.indexOf(mechanic);
		const next = MECHANIC_ORDER[(index + delta + MECHANIC_ORDER.length) % MECHANIC_ORDER.length];
		goMechanic(next);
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
			cycleMechanic(-1);
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			cycleMechanic(1);
		}
	}

	onDestroy(() => {
		alive = false;
		timers.clear();
	});
</script>

{#snippet picture(kind: ShadowKind, key: string, color: ShadowRound['color'], happy = false, i = 0)}
	{#if kind === 'fruit'}
		<FruitArt fruit={key as FruitId} {happy} {i} />
	{:else if kind === 'shape'}
		<ShapeArt shape={key as ShapeId} {color} {happy} {i} />
	{:else}
		<BunnyFace emotion={key as EmotionId} {i} />
	{/if}
{/snippet}

{#snippet sparks(kind: string)}
	<span class="sh-burst {kind}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="sh-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done sh-done" data-mechanic={cfg.key}>
		{#if !reduced}
			<Confetti />
		{/if}
		<div class="sh-win-art" aria-hidden="true">
			<span class="sh-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="sh-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="sh-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Shadow match redesign round 1 (3 mechanics)</title>
</svelte:head>

<div class="proto-shell" class:reduced>
	<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Shadow match — mechanics</h1>
		<p>
			Learning goal: <code>shadow_desc</code>
			<strong class="proto-goal" data-prompt="desc">{m.shadow_desc()}</strong>. Existing shape: dark
			silhouette card → tap the matching colored picture, prompt <code>shadow_prompt</code>
			(<strong class="proto-prompt" data-prompt="prompt">“{m.shadow_prompt()}”</strong>) and hint
			<code>shadow_hint</code>
			(<strong class="proto-hint" data-prompt="hint">“{m.shadow_hint()}”</strong>). Four demo boards
			mirror levels 1, 4, 7 and 10 (single-round snapshots validated against
			<code>SHADOW_LEVELS</code> and <code>pickRounds</code>; boards 3 and 4 are the tight levels 7 and
			10 with the answer's close partner present in the options): {BOARD_SUMMARY}. Three mechanics
			over those same boards:
			<strong>A Shadow puppet theater</strong>
			— cozy little puppet stage with red curtains, bunting, footlights and the shared bunny puppeteer;
			a pale honey screen holds the dark silhouette and option picture cards sit along the stage front.
			Tap the right picture: the screen reveals color with a green glow, the curtains wiggle, 6 sparks
			fly and the bunny hops; a wrong picture wobbles coral and locks for 900 ms.
			<strong>B Sunny wall shadows</strong>
			— bright sunlit wall and floor with a window, potted plant and bunny; the big shadow silhouette
			is cast on the wall and option picture cards sit on the floor table. Tap the right picture: it
			jumps up beside its shadow with a green ring and honey loop, the shadow reveals color, 6 sparks
			fly and the bunny hops; a wrong picture wobbles coral and locks.
			<strong>C Shadow-bot matcher</strong>
			— toy factory with a boxy CSS robot (screen face, antenna, arms), the silhouette in a scanning
			window and option picture cards on a conveyor belt. Tap the right picture: a scanner beam sweeps,
			the window reveals the colored picture, the robot celebrates with raised arms and 6 sparks fly; a
			wrong picture turns coral and locks with the bot shaking. Every right answer gives localized
			<code>correctTap</code> “{m.correctTap()}”, 6 sparks and a 1040 ms honey hold (the pip waits
			empty, then fills and advances); every wrong answer gives localized
			<code>tryAgain</code> “{m.tryAgain()}” with a coral wobble and a 900 ms lock (options ignored,
			misses counted, no fail state). The 4th board win shows three stars, realistic apple + watermelon
			art in a dashed frame, Confetti (skipped under reduced motion) and Play again. No new art keys,
			stickers or messages: pictures reuse the existing <code>FruitArt</code>, <code>ShapeArt</code> and
			<code>BunnyFace</code> components, the bunny reuses
			<code>BunnyFace</code> happy, and the 10-fruit tray + win frame reuse <code>FruitArt</code>.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Shadow match round 1 mechanics">
		{#each PROTOTYPE_MECHANICS as item (item.key)}
			<button
				class="proto-tab"
				class:active={mechanic === item.key}
				type="button"
				role="tab"
				aria-selected={mechanic === item.key}
				data-tab={item.key}
				onclick={() => goMechanic(item.key)}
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
				<h2 class="proto-title">{m.shadow_name()}</h2>
				<p class="sh-prompt">{m.shadow_prompt()}</p>
				<div class="pips sh-pips" aria-hidden="true">
					{#each pips as filled, index (index)}
						<span class="sh-pip" class:full={filled} data-pip={index + 1}></span>
					{/each}
				</div>
			{/if}

			{#if mechanic === 'A'}
				<!-- ── A — Shadow puppet theater ─────────────────────────────── -->
				<div
					class="sh-stage sp-stage"
					class:good={correct}
					class:wrong={wrongActive}
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-kind={current.kind}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sp-theater" class:good={correct} class:wrong={wrongActive}>
							<div class="sp-opening">
								<div class="sp-bunting" aria-hidden="true">
									{#each range(9) as flag (flag)}
										<i></i>
									{/each}
								</div>
								<span class="sp-valance" aria-hidden="true"></span>
								<span class="sp-curtain sp-left" aria-hidden="true"></span>
								<span class="sp-curtain sp-right" aria-hidden="true"></span>
								<div
									class="sp-bunny"
									class:hop={correct}
									class:oops={wrongActive}
									aria-hidden="true"
								>
									<span class="sp-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
									<span class="sp-hat"></span>
								</div>
								<div class="sp-screen" class:good={correct}>
									<span
										class="sp-silhouette sh-silhouette"
										class:reveal={correct}
										data-silhouette
										data-art={pictureArtKey(current.kind, current.answer, current.color)}
										aria-hidden="true"
									>
										{@render picture(current.kind, current.answer, current.color, false, 0)}
									</span>
									{#if correct && !reduced}
										{@render sparks('sp-burst')}
									{/if}
								</div>
								<div class="sp-footlights" aria-hidden="true">
									{#each range(5) as lamp (lamp)}
										<i></i>
									{/each}
								</div>
							</div>
							<div class="sp-apron">
								<div class="sp-options sh-options" role="group" aria-label={m.shadow_prompt()}>
									{#each current.options as option, oi (option)}
										<button
											class="sh-option sp-option"
											class:good={correct && picked === option}
											class:wrong={wrongActive && picked === option}
											type="button"
											data-option={option}
											data-art={pictureArtKey(current.kind, option, current.color)}
											disabled={feedback !== null}
											aria-label={labelFor(current.kind, option)}
											onclick={() => attempt(option)}
										>
											<span class="sh-option-art">
												{@render picture(
													current.kind,
													option,
													current.color,
													correct && picked === option,
													oi
												)}
											</span>
										</button>
									{/each}
								</div>
							</div>
						</div>
					{/if}
				</div>
			{:else if mechanic === 'B'}
				<!-- ── B — Sunny wall shadows ────────────────────────────────── -->
				<div
					class="sh-stage sw-stage"
					class:good={correct}
					class:wrong={wrongActive}
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-kind={current.kind}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sw-room" class:good={correct} class:wrong={wrongActive}>
							<div class="sw-wall" aria-hidden="true">
								<span class="sw-beam b1"></span>
								<span class="sw-beam b2"></span>
							</div>
							<div class="sw-floor" aria-hidden="true"></div>
							<div class="sw-window" aria-hidden="true">
								<span class="sw-sun"></span>
								<i class="sw-muntin v"></i>
								<i class="sw-muntin h"></i>
								<span class="sw-sill"></span>
							</div>
							<div class="sw-plant" aria-hidden="true">
								<i class="sw-leaf l1"></i>
								<i class="sw-leaf l2"></i>
								<i class="sw-leaf l3"></i>
								<i class="sw-leaf l4"></i>
								<span class="sw-pot"></span>
							</div>
							<div
								class="sw-bunny"
								class:hop={correct}
								class:oops={wrongActive}
								aria-hidden="true"
							>
								<span class="sw-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
							</div>
							<div class="sw-shadow" class:good={correct}>
								<span class="sw-shadow-ring" aria-hidden="true"></span>
								<span
									class="sw-silhouette sh-silhouette"
									class:reveal={correct}
									data-silhouette
									data-art={pictureArtKey(current.kind, current.answer, current.color)}
									aria-hidden="true"
								>
									{@render picture(current.kind, current.answer, current.color, false, 0)}
								</span>
								{#if correct && !reduced}
									{@render sparks('sw-burst')}
								{/if}
							</div>
							<div class="sw-table">
								<div class="sw-options sh-options" role="group" aria-label={m.shadow_prompt()}>
									{#each current.options as option, oi (option)}
										<button
											class="sh-option sw-option"
											class:good={correct && picked === option}
											class:wrong={wrongActive && picked === option}
											type="button"
											data-option={option}
											data-art={pictureArtKey(current.kind, option, current.color)}
											disabled={feedback !== null}
											aria-label={labelFor(current.kind, option)}
											onclick={() => attempt(option)}
										>
											{#if correct && picked === option}
												<span class="sw-loop" aria-hidden="true"></span>
											{/if}
											<span class="sh-option-art">
												{@render picture(
													current.kind,
													option,
													current.color,
													correct && picked === option,
													oi
												)}
											</span>
										</button>
									{/each}
								</div>
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Shadow-bot matcher ────────────────────────────────── -->
				<div
					class="sh-stage sm-stage"
					class:good={correct}
					class:wrong={wrongActive}
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-kind={current.kind}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sm-factory" class:good={correct} class:wrong={wrongActive}>
							<div class="sm-pipes" aria-hidden="true"><i></i><i></i><i></i></div>
							<div class="sm-floor" aria-hidden="true"></div>
							<div
								class="sm-robot"
								class:good={correct}
								class:wrong={wrongActive}
								aria-hidden="true"
							>
								<span class="sm-antenna"><i></i></span>
								<div class="sm-head">
									<span class="sm-ear e1"></span>
									<span class="sm-ear e2"></span>
									<div class="sm-screen">
										<span class="sm-eye e1"></span>
										<span class="sm-eye e2"></span>
										<span class="sm-mouth"></span>
									</div>
								</div>
								<div class="sm-body">
									<span class="sm-arm left"></span>
									<span class="sm-arm right"></span>
									<span class="sm-chest"><i></i><i></i><i></i></span>
								</div>
								<div class="sm-legs"><i></i><i></i></div>
							</div>
							<div class="sm-scanner">
								<span class="sm-scanner-cap" aria-hidden="true"></span>
								<div class="sm-scan-window" class:good={correct}>
									<span class="sm-grid" aria-hidden="true"></span>
									<span
										class="sm-silhouette sh-silhouette"
										class:reveal={correct}
										data-silhouette
										data-art={pictureArtKey(current.kind, current.answer, current.color)}
										aria-hidden="true"
									>
										{@render picture(current.kind, current.answer, current.color, false, 0)}
									</span>
									{#if correct}
										<span class="sm-scan-beam" aria-hidden="true"></span>
									{/if}
									{#if correct && !reduced}
										{@render sparks('sm-burst')}
									{/if}
								</div>
								<span class="sm-scanner-base" aria-hidden="true"><i></i><i></i><i></i></span>
							</div>
							<div class="sm-conveyor">
								<div class="sm-belt" aria-hidden="true"></div>
								<div class="sm-rollers" aria-hidden="true">
									{#each range(6) as roller (roller)}
										<i></i>
									{/each}
								</div>
								<div class="sm-options sh-options" role="group" aria-label={m.shadow_prompt()}>
									{#each current.options as option, oi (option)}
										<button
											class="sh-option sm-option"
											class:good={correct && picked === option}
											class:wrong={wrongActive && picked === option}
											type="button"
											data-option={option}
											data-art={pictureArtKey(current.kind, option, current.color)}
											disabled={feedback !== null}
											aria-label={labelFor(current.kind, option)}
											onclick={() => attempt(option)}
										>
											<span class="sh-option-art">
												{@render picture(
													current.kind,
													option,
													current.color,
													correct && picked === option,
													oi
												)}
											</span>
										</button>
									{/each}
								</div>
							</div>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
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

	<section class="proto-tray" aria-label="Fruits used across Shadow match prototypes">
		<h2>
			Shared fruit stickers reused
			<small>
				10 approved realistic <code>fruit.*</code> stickers for the win frame and tray — no new art
				keys in this round; pictures reuse the existing <code>FruitArt</code>, <code>ShapeArt</code>
				and <code>BunnyFace</code> components
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_FRUITS as fruit, index (fruit)}
				<figure class="cue-item" data-fruit={fruit}>
					<span class="cue-art"><FruitArt fruit={fruit as FruitId} i={index} /></span>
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
			onclick={() => cycleMechanic(-1)}
		>
			←
		</button>
		<span class="proto-switcher-label">
			<strong>{mechanic}</strong> · {active.label}
		</span>
		<span class="proto-switcher-tabs" role="group" aria-label="Mechanics">
			{#each MECHANIC_ORDER as key (key)}
				<button
					class="proto-switcher-tab"
					class:active={mechanic === key}
					type="button"
					data-switcher-tab={key}
					aria-pressed={mechanic === key}
					onclick={() => goMechanic(key)}
				>
					{key}
				</button>
			{/each}
		</span>
		<button
			class="proto-switcher-arrow"
			type="button"
			aria-label="Next variant"
			onclick={() => cycleMechanic(1)}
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
		padding: 0.8rem 0.9rem 4.4rem;
	}

	.proto-shell > .btn.back-link {
		margin-bottom: 0.2rem;
	}

	.proto-banner {
		margin: 0.6rem 0 0.85rem;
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
	.proto-banner .proto-goal {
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
		margin: 0.2rem 0 0.1rem;
		text-align: center;
		font-size: 1.75rem;
	}

	.sh-prompt {
		margin: 0.1rem auto 0;
		text-align: center;
		font-size: 1.35rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.sh-pips {
		display: flex;
		justify-content: center;
		gap: 0.6rem;
		margin: 0.5rem 0 0;
	}

	.sh-pip {
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: #fffaf0;
		border: 2px solid #ead9bd;
		transform: scale(1);
		transition:
			transform 200ms ease,
			background-color 160ms ease,
			border-color 160ms ease;
	}

	.sh-pip.full {
		background: #f5a623;
		border-color: #f5a623;
		box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.22);
		transform: scale(1.08);
	}

	.feedback {
		min-height: 1.8rem;
		margin: 0.45rem 0 0.05rem;
		text-align: center;
		font-size: 1.4rem;
		font-weight: 800;
		color: transparent;
	}

	.feedback.good {
		color: #3f8f42;
	}

	.feedback.retry {
		color: #d9534f;
	}

	/* ── Shared stage, silhouette, options, sparks ─────────────────────────── */
	.sh-stage {
		position: relative;
		margin-top: 0.55rem;
	}

	.sh-stage[data-phase='done'] {
		margin-top: 0.2rem;
	}

	.sh-silhouette {
		display: grid;
		place-items: center;
		transition: filter 240ms ease;
	}

	.sh-silhouette :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		filter: brightness(0) opacity(0.78) drop-shadow(0 0.22rem 0.26rem rgba(50, 28, 10, 0.3));
		transition: filter 240ms ease;
		animation: none !important;
	}

	.sh-silhouette.reveal :global(svg) {
		filter: none;
	}

	.sh-options {
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.85rem;
		flex-wrap: wrap;
	}

	.sh-option {
		position: relative;
		display: grid;
		place-items: center;
		font: inherit;
		color: inherit;
		background: #fffaf0;
		border: 0.22rem solid #efd9b6;
		border-radius: 1.15rem;
		min-width: 5.4rem;
		min-height: 5.4rem;
		padding: 0.35rem;
		cursor: pointer;
		box-shadow:
			0 0.3rem 0 #e2c69b,
			0 0.45rem 0.8rem rgba(90, 55, 20, 0.16);
		transition:
			transform 140ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			background-color 160ms ease;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.sh-option:hover:not(:disabled) {
		transform: translateY(-3px);
	}

	.sh-option:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.sh-option:disabled {
		cursor: default;
	}

	.sh-option.good {
		border-color: #3f8f42;
		background: #e9f7e2;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.48rem #6fbf73,
			0 0.45rem 0.9rem rgba(63, 143, 66, 0.3);
		transform: translateY(-0.25rem) scale(1.04);
	}

	.sh-option.wrong {
		border-color: #e4574f;
		background: #fde7e5;
		box-shadow:
			0 0 0 0.26rem #f4a3a3,
			0 0.3rem 0 #c6453f;
		animation: sh-wobble 0.45s ease;
	}

	.sh-option-art {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
		pointer-events: none;
	}

	.sh-option-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sh-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.sh-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 0.16rem;
		background: #f5a623;
		box-shadow: 0 0 0.5rem rgba(245, 166, 35, 0.7);
		transform: translate(-50%, -50%) rotate(var(--rot, 0deg));
		animation: sh-spark 0.85s ease-out var(--delay, 0ms) both;
	}

	.sh-spark:nth-child(3n) {
		background: #f4a3a3;
	}

	.sh-spark:nth-child(3n + 1) {
		background: #ffd35c;
	}

	.sh-spark:nth-child(4n) {
		border-radius: 50%;
		background: #5da85f;
	}

	@keyframes sh-spark {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(var(--rot, 0deg));
		}
		25% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx, 0rem)), calc(-50% + var(--dy, 0rem)))
				scale(1.1) rotate(calc(var(--rot, 0deg) + 90deg));
		}
	}

	@keyframes sh-wobble {
		0%,
		100% {
			transform: rotate(0deg);
		}
		20% {
			transform: rotate(-3deg);
		}
		45% {
			transform: rotate(3deg);
		}
		70% {
			transform: rotate(-2deg);
		}
	}

	@keyframes sh-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.9rem) rotate(-6deg);
		}
		65% {
			transform: translateY(-0.25rem) rotate(4deg);
		}
	}

	@keyframes sh-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		25% {
			transform: translateX(-0.3rem) rotate(-6deg);
		}
		75% {
			transform: translateX(0.3rem) rotate(6deg);
		}
	}

	/* ── Done panel ────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		text-align: center;
		padding: 0.85rem 0.4rem 0.9rem;
	}

	.sh-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.sh-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.sh-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sh-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.sh-win-stars span:nth-child(2) {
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

	/* ══ A — Shadow puppet theater (sp-) ════════════════════════════════════ */
	.sp-theater {
		position: relative;
		display: flex;
		flex-direction: column;
		border-radius: 1.4rem 1.4rem 1.1rem 1.1rem;
		background:
			radial-gradient(circle at 50% 36%, #62385a 0%, #42243f 55%, #2b1731 100%);
		border: 0.42rem solid #8a5a3b;
		box-shadow:
			inset 0 0 0 0.22rem #a8703f,
			inset 0 0.6rem 1.4rem rgba(0, 0, 0, 0.35),
			0 0.55rem 1.1rem rgba(70, 40, 15, 0.22);
		overflow: hidden;
	}

	.sp-opening {
		position: relative;
		min-height: 15.6rem;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 2.5rem 3.4rem 1.6rem;
	}

	.sp-valance {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1.55rem;
		z-index: 4;
		background:
			radial-gradient(circle at 0.6rem 1.15rem, transparent 0.42rem, #b32430 0.46rem) 0 0 / 1.2rem
				100%,
			linear-gradient(180deg, #d43a45, #a8232e);
		filter: drop-shadow(0 0.18rem 0.22rem rgba(0, 0, 0, 0.35));
	}

	.sp-bunting {
		position: absolute;
		left: 8%;
		right: 8%;
		top: 1.35rem;
		height: 1.1rem;
		z-index: 3;
		display: flex;
		justify-content: space-around;
		pointer-events: none;
	}

	.sp-bunting i {
		width: 0.82rem;
		height: 1.02rem;
		background: #f5a623;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		transform-origin: top center;
		animation: sp-flag 3.2s ease-in-out infinite;
	}

	.sp-bunting i:nth-child(5n + 2) {
		background: #5aa9e6;
		animation-delay: 0.25s;
	}

	.sp-bunting i:nth-child(5n + 3) {
		background: #6fbf73;
		animation-delay: 0.5s;
	}

	.sp-bunting i:nth-child(5n + 4) {
		background: #f4a3a3;
		animation-delay: 0.75s;
	}

	.sp-bunting i:nth-child(5n) {
		background: #b79bea;
		animation-delay: 1s;
	}

	.sp-curtain {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 3.3rem;
		z-index: 3;
		background: repeating-linear-gradient(
			90deg,
			#c8343f 0 0.5rem,
			#a8232e 0.5rem 0.95rem,
			#d84a52 0.95rem 1.25rem
		);
		box-shadow: 0 0 0.5rem rgba(0, 0, 0, 0.28);
		pointer-events: none;
	}

	.sp-curtain.sp-left {
		left: 0;
		border-radius: 0 0 1.5rem 0;
		transform-origin: top left;
		animation: sp-sway 4.4s ease-in-out infinite;
	}

	.sp-curtain.sp-right {
		right: 0;
		border-radius: 0 0 0 1.5rem;
		transform-origin: top right;
		animation: sp-sway 4.4s ease-in-out infinite reverse;
	}

	.sp-theater.good .sp-curtain.sp-left {
		animation: sp-wiggle-l 0.5s ease-in-out 2;
	}

	.sp-theater.good .sp-curtain.sp-right {
		animation: sp-wiggle-r 0.5s ease-in-out 2;
	}

	.sp-bunny {
		position: absolute;
		right: 3.1rem;
		top: 2.45rem;
		z-index: 5;
		width: 4.2rem;
		height: 4.2rem;
		pointer-events: none;
	}

	.sp-bunny-art {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		background: #fff7e8;
		border: 0.2rem solid #f5a623;
		box-shadow: 0 0.25rem 0.5rem rgba(30, 12, 30, 0.35);
		overflow: hidden;
	}

	.sp-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		padding: 0.18rem;
	}

	.sp-hat {
		position: absolute;
		left: 50%;
		top: -0.95rem;
		width: 2rem;
		height: 1.15rem;
		transform: translateX(-50%) rotate(-8deg);
		background: linear-gradient(135deg, #f5a623, #e4574f);
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		filter: drop-shadow(0 0.1rem 0.12rem rgba(0, 0, 0, 0.3));
	}

	.sp-bunny.hop {
		animation: sh-hop 0.5s ease 2;
	}

	.sp-bunny.oops {
		animation: sh-shake 0.45s ease;
	}

	.sp-screen {
		position: relative;
		width: 11.8rem;
		height: 11.8rem;
		border-radius: 1.2rem;
		background: radial-gradient(circle at 50% 42%, #fff4d4 0%, #f9e4b6 62%, #efd097 100%);
		border: 0.34rem solid #e7c27c;
		box-shadow:
			0 0 0 0.28rem #8a5a3b,
			0 0 2.2rem rgba(255, 224, 150, 0.45),
			inset 0 0 1.4rem rgba(190, 140, 70, 0.35);
		display: grid;
		place-items: center;
		transition:
			box-shadow 220ms ease,
			border-color 220ms ease,
			background 220ms ease;
	}

	.sp-screen.good {
		border-color: #3f8f42;
		background: radial-gradient(circle at 50% 42%, #fffbe8 0%, #eff7da 62%, #dcefc6 100%);
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.46rem #6fbf73,
			0 0 2.6rem rgba(255, 226, 140, 0.85),
			inset 0 0 1.2rem rgba(120, 170, 90, 0.22);
	}

	.sp-silhouette {
		width: 8.7rem;
		height: 8.7rem;
	}

	.sp-footlights {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0.45rem;
		display: flex;
		justify-content: center;
		gap: 1.5rem;
		z-index: 4;
	}

	.sp-footlights i {
		width: 0.78rem;
		height: 0.78rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fffbe0, #f5a623);
		box-shadow:
			0 0 0.55rem rgba(245, 166, 35, 0.9),
			0 0 1.1rem rgba(245, 166, 35, 0.5);
		animation: sp-glow 2.6s ease-in-out infinite;
	}

	.sp-footlights i:nth-child(2n) {
		animation-delay: 0.5s;
	}

	.sp-footlights i:nth-child(3n) {
		animation-delay: 1.1s;
	}

	.sp-theater.good .sp-footlights i {
		box-shadow:
			0 0 0.8rem rgba(255, 240, 180, 1),
			0 0 1.7rem rgba(245, 166, 35, 0.85);
		animation: sp-glow 0.5s ease-in-out 2;
	}

	.sp-apron {
		position: relative;
		z-index: 5;
		padding: 0.85rem 1rem 0.95rem;
		background: linear-gradient(180deg, #d39a62, #b37644 55%, #9a6238);
		border-top: 0.22rem solid #efc796;
		box-shadow: 0 -0.3rem 0.8rem rgba(0, 0, 0, 0.25);
	}

	@keyframes sp-sway {
		0%,
		100% {
			transform: scaleX(1) skewY(0deg);
		}
		50% {
			transform: scaleX(1.06) skewY(1.2deg);
		}
	}

	@keyframes sp-wiggle-l {
		0%,
		100% {
			transform: scaleX(1) skewY(0deg);
		}
		33% {
			transform: scaleX(1.14) skewY(3.5deg);
		}
		66% {
			transform: scaleX(1.05) skewY(-2deg);
		}
	}

	@keyframes sp-wiggle-r {
		0%,
		100% {
			transform: scaleX(1) skewY(0deg);
		}
		33% {
			transform: scaleX(1.14) skewY(-3.5deg);
		}
		66% {
			transform: scaleX(1.05) skewY(2deg);
		}
	}

	@keyframes sp-flag {
		0%,
		100% {
			transform: rotate(-4deg) translateY(0);
		}
		50% {
			transform: rotate(4deg) translateY(2px);
		}
	}

	@keyframes sp-glow {
		0%,
		100% {
			opacity: 0.72;
			transform: scale(0.94);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	/* ══ B — Sunny wall shadows (sw-) ═══════════════════════════════════════ */
	.sw-room {
		position: relative;
		min-height: 25rem;
		border-radius: 1.3rem;
		border: 0.22rem solid #ecd9bd;
		overflow: hidden;
		background: #ffeec4;
	}

	.sw-wall {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		bottom: 32%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(214, 170, 98, 0.1) 0 0.12rem,
				transparent 0.12rem 4.2rem
			),
			linear-gradient(180deg, #fff5d8 0%, #ffedc3 62%, #ffe4ac 100%);
		overflow: hidden;
	}

	.sw-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 34%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 78, 36, 0.22) 0 0.12rem,
				transparent 0.12rem 5.4rem
			),
			linear-gradient(180deg, #e2b27a 0%, #d29c62 55%, #c48a50 100%);
		border-top: 0.22rem solid #f1cfa2;
		box-shadow: inset 0 0.55rem 0.8rem rgba(120, 78, 36, 0.16);
	}

	.sw-beam {
		position: absolute;
		top: 3.4rem;
		left: 8.5rem;
		width: 5rem;
		height: 15.5rem;
		background: linear-gradient(180deg, rgba(255, 250, 214, 0.82), rgba(255, 250, 214, 0));
		clip-path: polygon(18% 0, 62% 0, 100% 100%, 0 100%);
		transform-origin: top center;
		transform: rotate(-14deg);
		pointer-events: none;
		animation: sw-beam 4.8s ease-in-out infinite;
	}

	.sw-beam.b2 {
		left: 5.4rem;
		top: 3.6rem;
		width: 3.4rem;
		height: 14rem;
		opacity: 0.7;
		transform: rotate(-22deg);
		animation-delay: 1.2s;
	}

	.sw-window {
		position: absolute;
		left: 6%;
		top: 9%;
		width: 6.5rem;
		height: 7.1rem;
		z-index: 2;
		border-radius: 0.75rem;
		background: linear-gradient(160deg, #bfe6ff, #e9f7ff);
		border: 0.4rem solid #fffaf0;
		box-shadow:
			0 0.35rem 0.7rem rgba(120, 90, 40, 0.2),
			inset 0 0 0 0.12rem #cfe6f5;
	}

	.sw-sun {
		position: absolute;
		right: 0.45rem;
		top: 0.45rem;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c2, #f5c23b);
		box-shadow: 0 0 0.9rem rgba(245, 194, 59, 0.8);
		animation: sw-sun 3.4s ease-in-out infinite;
	}

	.sw-muntin {
		position: absolute;
		background: #fffaf0;
		border-radius: 0.2rem;
	}

	.sw-muntin.v {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.3rem;
		transform: translateX(-50%);
	}

	.sw-muntin.h {
		top: 50%;
		left: 0;
		right: 0;
		height: 0.3rem;
		transform: translateY(-50%);
	}

	.sw-sill {
		position: absolute;
		left: -0.75rem;
		right: -0.75rem;
		bottom: -0.75rem;
		height: 0.5rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #fffdf7, #ecd5b0);
		box-shadow: 0 0.2rem 0.3rem rgba(120, 90, 40, 0.22);
	}

	.sw-plant {
		position: absolute;
		right: 4.5%;
		bottom: 27%;
		width: 4.8rem;
		height: 8rem;
		z-index: 2;
		pointer-events: none;
	}

	.sw-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 3.1rem;
		height: 2.6rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #e0946a, #c4714a);
		border-radius: 0.35rem 0.35rem 1rem 1rem;
		border: 0.16rem solid #a95c3a;
		box-shadow: 0 0.2rem 0.4rem rgba(90, 55, 20, 0.25);
	}

	.sw-pot::before {
		content: '';
		position: absolute;
		left: -0.28rem;
		right: -0.28rem;
		top: -0.42rem;
		height: 0.62rem;
		border-radius: 0.3rem;
		background: #e8a077;
		border: 0.16rem solid #a95c3a;
	}

	.sw-leaf {
		position: absolute;
		left: 50%;
		bottom: 2.35rem;
		width: 1.55rem;
		height: 3.5rem;
		border-radius: 50% 50% 46% 46% / 62% 62% 38% 38%;
		background: linear-gradient(160deg, #84c96b, #4f9a52);
		border: 0.12rem solid #3f8043;
		transform-origin: bottom center;
		animation: sw-leaf 3.6s ease-in-out infinite;
	}

	.sw-leaf.l1 {
		transform: translateX(-50%) rotate(-38deg);
	}

	.sw-leaf.l2 {
		transform: translateX(-50%) rotate(34deg);
		animation-delay: 0.4s;
		background: linear-gradient(160deg, #6fbf73, #3f8f42);
	}

	.sw-leaf.l3 {
		transform: translateX(-50%) rotate(-14deg) translateY(-0.5rem);
		width: 1.7rem;
		height: 3.9rem;
		animation-delay: 0.8s;
	}

	.sw-leaf.l4 {
		transform: translateX(-50%) rotate(12deg) translateY(-0.35rem);
		width: 1.45rem;
		height: 3.4rem;
		animation-delay: 1.2s;
		background: linear-gradient(160deg, #8fd27a, #5da85f);
	}

	.sw-bunny {
		position: absolute;
		left: 7%;
		bottom: 25%;
		z-index: 3;
		width: 5rem;
		height: 5.2rem;
		pointer-events: none;
	}

	.sw-bunny::after {
		content: '';
		position: absolute;
		left: 12%;
		right: 12%;
		bottom: -0.3rem;
		height: 0.6rem;
		border-radius: 50%;
		background: rgba(110, 70, 30, 0.22);
	}

	.sw-bunny-art {
		position: relative;
		z-index: 1;
		display: block;
		width: 100%;
		height: 100%;
		filter: drop-shadow(0 0.2rem 0.25rem rgba(90, 55, 20, 0.22));
	}

	.sw-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sw-bunny.hop {
		animation: sh-hop 0.5s ease 2;
	}

	.sw-bunny.oops {
		animation: sh-shake 0.45s ease;
	}

	.sw-shadow {
		position: absolute;
		left: 50%;
		top: 6%;
		transform: translateX(-50%);
		width: 13.6rem;
		height: 13.6rem;
		z-index: 2;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 242, 204, 0.8) 0%, rgba(255, 238, 192, 0) 68%);
		transition: background 220ms ease;
	}

	.sw-shadow.good {
		background: radial-gradient(circle, rgba(226, 247, 216, 0.95) 0%, rgba(226, 247, 216, 0) 70%);
	}

	.sw-shadow-ring {
		position: absolute;
		inset: 0.55rem;
		border-radius: 50%;
		border: 0.3rem solid #f5a623;
		box-shadow:
			0 0 0 0.26rem #6fbf73,
			0 0 1.5rem rgba(245, 166, 35, 0.55);
		opacity: 0;
		pointer-events: none;
	}

	.sw-shadow.good .sw-shadow-ring {
		opacity: 1;
		animation: sw-ring 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.sw-silhouette {
		position: relative;
		z-index: 2;
		width: 10rem;
		height: 10rem;
	}

	.sw-table {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 4;
		padding: 0.85rem 0.8rem 0.9rem;
		display: flex;
		justify-content: center;
		background: linear-gradient(180deg, #e5b67e, #cc9257 45%, #b47a44);
		border-top: 0.24rem solid #f2d0a4;
		box-shadow: 0 -0.3rem 0.8rem rgba(90, 55, 20, 0.24);
	}

	.sw-option.good {
		animation: sw-jump 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) both;
		transform: translateY(-0.7rem) scale(1.04);
		z-index: 3;
	}

	.sw-loop {
		position: absolute;
		inset: -0.52rem;
		border-radius: 1.5rem;
		border: 0.26rem solid #f5a623;
		box-shadow: 0 0 0.8rem rgba(245, 166, 35, 0.5);
		pointer-events: none;
		animation: sw-loop 0.7s ease-out infinite;
	}

	@keyframes sw-beam {
		0%,
		100% {
			opacity: 0.62;
		}
		50% {
			opacity: 0.95;
		}
	}

	@keyframes sw-sun {
		0%,
		100% {
			transform: scale(0.96);
			opacity: 0.88;
		}
		50% {
			transform: scale(1.06);
			opacity: 1;
		}
	}

	@keyframes sw-leaf {
		0%,
		100% {
			margin-left: 0;
		}
		50% {
			margin-left: 0.28rem;
		}
	}

	@keyframes sw-jump {
		0% {
			transform: translateY(0) scale(1);
		}
		55% {
			transform: translateY(-1.6rem) scale(1.07) rotate(-2deg);
		}
		100% {
			transform: translateY(-0.7rem) scale(1.04);
		}
	}

	@keyframes sw-loop {
		0% {
			transform: scale(0.96);
			opacity: 0.95;
		}
		100% {
			transform: scale(1.12);
			opacity: 0;
		}
	}

	@keyframes sw-ring {
		0% {
			transform: scale(0.82);
			opacity: 0;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	/* ══ C — Shadow-bot matcher (sm-) ═══════════════════════════════════════ */
	.sm-factory {
		position: relative;
		min-height: 25rem;
		border-radius: 1.3rem;
		border: 0.22rem solid #c9d6e6;
		overflow: hidden;
		background:
			radial-gradient(rgba(120, 145, 175, 0.24) 1.5px, transparent 2px) 0 0 / 1.35rem 1.35rem,
			linear-gradient(180deg, #e4edf8 0%, #eef3fa 52%, #d6e0ee 100%);
	}

	.sm-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 34%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(90, 110, 140, 0.18) 0 0.12rem,
				transparent 0.12rem 3.6rem
			),
			linear-gradient(180deg, #c9d5e4, #b7c6d9);
		border-top: 0.22rem solid #a7b8cd;
	}

	.sm-pipes {
		position: absolute;
		left: 0.95rem;
		right: 0.95rem;
		top: 0.65rem;
		z-index: 1;
		display: flex;
		gap: 0.5rem;
		pointer-events: none;
	}

	.sm-pipes i {
		height: 0.56rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #cddaeb, #9db1ca);
		border: 0.14rem solid #7f97b4;
	}

	.sm-pipes i:nth-child(1) {
		width: 24%;
	}

	.sm-pipes i:nth-child(2) {
		width: 14%;
		background: linear-gradient(180deg, #ffd98a, #f5a623);
		border-color: #c4841a;
	}

	.sm-pipes i:nth-child(3) {
		flex: 1;
	}

	.sm-robot {
		position: absolute;
		left: 6.5%;
		bottom: 33%;
		z-index: 3;
		width: 8.4rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		pointer-events: none;
	}

	.sm-robot.good {
		animation: sm-cheer 0.5s ease 2;
	}

	.sm-robot.wrong {
		animation: sh-shake 0.45s ease;
	}

	.sm-antenna {
		position: relative;
		width: 0.32rem;
		height: 1.35rem;
		border-radius: 0.2rem;
		background: #7d93ad;
	}

	.sm-antenna i {
		position: absolute;
		left: 50%;
		top: -0.72rem;
		width: 0.88rem;
		height: 0.88rem;
		border-radius: 50%;
		transform: translateX(-50%);
		background: radial-gradient(circle at 40% 35%, #fff6c2, #f5a623);
		box-shadow: 0 0 0.6rem rgba(245, 166, 35, 0.85);
		animation: sm-blink 1.9s ease-in-out infinite;
		transition: background 200ms ease;
	}

	.sm-robot.good .sm-antenna i {
		background: radial-gradient(circle at 40% 35%, #dff7d7, #6fbf73);
		box-shadow: 0 0 0.9rem rgba(111, 191, 115, 0.95);
		animation: sm-blink 0.4s ease-in-out 2;
	}

	.sm-robot.wrong .sm-antenna i {
		background: radial-gradient(circle at 40% 35%, #ffd6d2, #e4574f);
		box-shadow: 0 0 0.7rem rgba(228, 87, 79, 0.85);
	}

	.sm-head {
		position: relative;
		width: 7rem;
		height: 4.7rem;
		margin-top: 0.1rem;
		border-radius: 1.2rem;
		background: linear-gradient(180deg, #c6d6ea, #99afca);
		border: 0.22rem solid #7089a6;
		box-shadow:
			inset 0 0.25rem 0 rgba(255, 255, 255, 0.5),
			0 0.3rem 0 #5f7895;
		display: grid;
		place-items: center;
	}

	.sm-ear {
		position: absolute;
		top: 1.05rem;
		width: 0.66rem;
		height: 1.6rem;
		border-radius: 0.35rem;
		background: #8fa6c1;
		border: 0.2rem solid #7089a6;
	}

	.sm-ear.e1 {
		left: -0.92rem;
	}

	.sm-ear.e2 {
		right: -0.92rem;
	}

	.sm-screen {
		position: relative;
		width: 5.1rem;
		height: 2.95rem;
		border-radius: 0.8rem;
		background: #2b3440;
		border: 0.2rem solid #56657a;
		box-shadow: inset 0 0 0.7rem rgba(0, 0, 0, 0.55);
		transition:
			background-color 200ms ease,
			border-color 200ms ease,
			box-shadow 200ms ease;
	}

	.sm-eye {
		position: absolute;
		top: 0.78rem;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: #8fe3ff;
		box-shadow: 0 0 0.5rem rgba(143, 227, 255, 0.9);
		transition:
			background-color 200ms ease,
			box-shadow 200ms ease;
	}

	.sm-eye.e1 {
		left: 1.25rem;
	}

	.sm-eye.e2 {
		right: 1.25rem;
	}

	.sm-mouth {
		position: absolute;
		left: 50%;
		bottom: 0.55rem;
		width: 1.05rem;
		height: 0.55rem;
		transform: translateX(-50%);
		border: 0.2rem solid transparent;
		border-bottom-color: #8fe3ff;
		border-radius: 0 0 50% 50%;
		transition:
			border-color 200ms ease,
			width 200ms ease;
	}

	.sm-robot.good .sm-screen {
		background: #dff5d8;
		border-color: #3f8f42;
		box-shadow:
			inset 0 0 0.5rem rgba(63, 143, 66, 0.25),
			0 0 0.7rem rgba(111, 191, 115, 0.65);
	}

	.sm-robot.good .sm-eye {
		background: #2f7a33;
		box-shadow: none;
	}

	.sm-robot.good .sm-mouth {
		width: 1.4rem;
		border-bottom-color: #2f7a33;
	}

	.sm-robot.wrong .sm-screen {
		background: #fde7e5;
		border-color: #e4574f;
		box-shadow: inset 0 0 0.5rem rgba(228, 87, 79, 0.25);
	}

	.sm-robot.wrong .sm-eye {
		background: #b93a34;
		box-shadow: none;
	}

	.sm-robot.wrong .sm-mouth {
		border-bottom-color: transparent;
		border-top: 0.2rem solid #b93a34;
		border-radius: 50% 50% 0 0;
		top: 1.55rem;
		bottom: auto;
	}

	.sm-body {
		position: relative;
		width: 5.5rem;
		height: 3.7rem;
		margin-top: 0.35rem;
		border-radius: 0.95rem 0.95rem 0.75rem 0.75rem;
		background: linear-gradient(180deg, #bccde3, #8ea5c2);
		border: 0.22rem solid #7089a6;
		box-shadow:
			inset 0 0.25rem 0 rgba(255, 255, 255, 0.42),
			0 0.3rem 0 #5f7895;
		display: grid;
		place-items: center;
	}

	.sm-chest {
		display: flex;
		gap: 0.38rem;
	}

	.sm-chest i {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		border: 0.1rem solid rgba(40, 55, 75, 0.28);
	}

	.sm-chest i:nth-child(1) {
		background: #e4574f;
	}

	.sm-chest i:nth-child(2) {
		background: #f5a623;
	}

	.sm-chest i:nth-child(3) {
		background: #6fbf73;
	}

	.sm-arm {
		position: absolute;
		top: 0.35rem;
		width: 0.72rem;
		height: 2.55rem;
		border-radius: 0.6rem;
		background: linear-gradient(180deg, #b3c5dc, #8ea5c2);
		border: 0.2rem solid #7089a6;
		transform-origin: top center;
	}

	.sm-arm::after {
		content: '';
		position: absolute;
		left: -0.3rem;
		bottom: -0.5rem;
		width: 0.92rem;
		height: 0.85rem;
		border-radius: 50%;
		background: #c6d6ea;
		border: 0.2rem solid #7089a6;
	}

	.sm-arm.left {
		left: -0.95rem;
		transform: rotate(18deg);
	}

	.sm-arm.right {
		right: -0.95rem;
		transform: rotate(-18deg);
	}

	.sm-robot.good .sm-arm.left {
		animation: sm-cheer-l 0.5s ease 2;
	}

	.sm-robot.good .sm-arm.right {
		animation: sm-cheer-r 0.5s ease 2;
	}

	.sm-legs {
		display: flex;
		gap: 1.15rem;
		margin-top: 0.25rem;
	}

	.sm-legs i {
		width: 1.55rem;
		height: 0.82rem;
		border-radius: 0.32rem 0.32rem 0.5rem 0.5rem;
		background: #829ab8;
		border: 0.2rem solid #7089a6;
	}

	.sm-scanner {
		position: absolute;
		right: 7%;
		top: 8%;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.sm-scanner-cap {
		width: 11rem;
		height: 1.05rem;
		border-radius: 0.6rem 0.6rem 0.2rem 0.2rem;
		background: linear-gradient(180deg, #bccde3, #8ea5c2);
		border: 0.2rem solid #7089a6;
		border-bottom: none;
	}

	.sm-scan-window {
		position: relative;
		width: 11.8rem;
		height: 11.8rem;
		border-radius: 1.05rem;
		background: linear-gradient(160deg, #e0f0ff, #c2d9ef);
		border: 0.34rem solid #7089a6;
		box-shadow:
			inset 0 0 1.4rem rgba(60, 95, 135, 0.35),
			0 0.4rem 0 #5f7895;
		display: grid;
		place-items: center;
		overflow: hidden;
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease,
			background 200ms ease;
	}

	.sm-scan-window.good {
		border-color: #3f8f42;
		background: linear-gradient(160deg, #eef9e8, #d6eed0);
		box-shadow:
			inset 0 0 1.2rem rgba(63, 143, 66, 0.25),
			0 0 0 0.28rem #f5a623,
			0 0 1.6rem rgba(245, 166, 35, 0.55);
	}

	.sm-grid {
		position: absolute;
		inset: 0;
		background-image:
			linear-gradient(rgba(90, 130, 170, 0.18) 1px, transparent 1px),
			linear-gradient(90deg, rgba(90, 130, 170, 0.18) 1px, transparent 1px);
		background-size: 1.6rem 1.6rem;
		pointer-events: none;
	}

	.sm-silhouette {
		position: relative;
		z-index: 2;
		width: 8.9rem;
		height: 8.9rem;
	}

	.sm-scan-beam {
		position: absolute;
		left: 0;
		right: 0;
		top: 4%;
		height: 0.5rem;
		z-index: 3;
		background: linear-gradient(
			90deg,
			rgba(245, 166, 35, 0),
			rgba(245, 166, 35, 0.95),
			rgba(255, 242, 176, 1),
			rgba(245, 166, 35, 0.95),
			rgba(245, 166, 35, 0)
		);
		box-shadow: 0 0 1rem rgba(245, 166, 35, 0.8);
		animation: sm-sweep 0.52s ease-in-out 2 alternate;
		pointer-events: none;
	}

	.sm-scanner-base {
		width: 12.4rem;
		height: 1.2rem;
		border-radius: 0.3rem 0.3rem 0.8rem 0.8rem;
		background: linear-gradient(180deg, #a9bcd4, #7d95b3);
		border: 0.2rem solid #7089a6;
		display: flex;
		justify-content: space-around;
		align-items: center;
	}

	.sm-scanner-base i {
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #f5a623;
	}

	.sm-factory.good .sm-scanner-base i {
		background: #6fbf73;
	}

	.sm-factory.wrong .sm-scanner-base i {
		background: #e4574f;
	}

	.sm-conveyor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 4;
		padding: 0.45rem 0.85rem 1.35rem;
		display: flex;
		justify-content: center;
		align-items: flex-end;
	}

	.sm-belt {
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		bottom: 0.9rem;
		height: 1.5rem;
		border-radius: 0.75rem;
		background: repeating-linear-gradient(90deg, #46546a 0 1.2rem, #586981 1.2rem 2.4rem);
		border: 0.2rem solid #2f3948;
		box-shadow: 0 0.3rem 0.6rem rgba(30, 40, 55, 0.3);
		animation: sm-roll 1.4s linear infinite;
	}

	.sm-rollers {
		position: absolute;
		left: 1.4rem;
		right: 1.4rem;
		bottom: 0.28rem;
		display: flex;
		justify-content: space-between;
	}

	.sm-rollers i {
		width: 0.78rem;
		height: 0.78rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #a7b8cd, #5a6a80);
		border: 0.12rem solid #2f3948;
	}

	.sm-options {
		position: relative;
		z-index: 2;
		padding-bottom: 0.55rem;
	}

	@keyframes sm-blink {
		0%,
		100% {
			opacity: 0.65;
			transform: translateX(-50%) scale(0.9);
		}
		50% {
			opacity: 1;
			transform: translateX(-50%) scale(1.1);
		}
	}

	@keyframes sm-roll {
		0% {
			background-position-x: 0;
		}
		100% {
			background-position-x: -2.4rem;
		}
	}

	@keyframes sm-sweep {
		from {
			top: 4%;
			opacity: 0.25;
		}
		to {
			top: 90%;
			opacity: 1;
		}
	}

	@keyframes sm-cheer {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		40% {
			transform: translateY(-0.55rem) rotate(-2deg);
		}
		70% {
			transform: translateY(0) rotate(2deg);
		}
	}

	@keyframes sm-cheer-l {
		0%,
		100% {
			transform: rotate(18deg);
		}
		45%,
		80% {
			transform: rotate(150deg);
		}
	}

	@keyframes sm-cheer-r {
		0%,
		100% {
			transform: rotate(-18deg);
		}
		45%,
		80% {
			transform: rotate(-150deg);
		}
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
		gap: 0.45rem;
		padding: 0.32rem 0.4rem;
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
		min-width: 10.5rem;
		text-align: center;
		line-height: 1.2;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.proto-switcher-tabs {
		display: flex;
		gap: 0.22rem;
	}

	.proto-switcher-tab {
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.12);
		color: #fff7ec;
		font: inherit;
		font-size: 0.78rem;
		font-weight: 800;
		cursor: pointer;
		transition: background 140ms ease;
	}

	.proto-switcher-tab.active {
		background: #f5a623;
		color: #2c2420;
	}

	.proto-switcher-tab:hover {
		background: rgba(245, 166, 35, 0.7);
		color: #2c2420;
	}

	.proto-switcher-tab.active:hover {
		background: #f5a623;
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	.reduced .sp-curtain,
	.reduced .sp-bunting i,
	.reduced .sp-footlights i,
	.reduced .sp-bunny,
	.reduced .sw-beam,
	.reduced .sw-sun,
	.reduced .sw-leaf,
	.reduced .sw-bunny,
	.reduced .sw-shadow-ring,
	.reduced .sw-loop,
	.reduced .sw-option.good,
	.reduced .sm-antenna i,
	.reduced .sm-belt,
	.reduced .sm-robot,
	.reduced .sm-arm,
	.reduced .sm-scan-beam,
	.reduced .sh-option.wrong,
	.reduced .sh-spark {
		animation: none !important;
	}

	.reduced :global(.idle-bob),
	.reduced :global(.idle-sway) {
		animation: none !important;
	}

	.reduced .proto-tab,
	.reduced .proto-switcher-arrow,
	.reduced .proto-switcher-tab,
	.reduced .sh-pip,
	.reduced .sh-option,
	.reduced .sh-silhouette,
	.reduced .sh-silhouette :global(svg),
	.reduced .sp-screen,
	.reduced .sw-shadow,
	.reduced .sm-scan-window,
	.reduced .sm-screen,
	.reduced .sm-eye,
	.reduced .sm-mouth,
	.reduced .sm-antenna i {
		transition-duration: 0s !important;
	}

	.reduced .sw-shadow.good .sw-shadow-ring {
		opacity: 1;
	}

	.reduced .sm-scan-beam {
		top: 50%;
		opacity: 1;
	}

	.reduced .sh-burst {
		display: none;
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 920px) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}
		.proto-state {
			position: static;
		}
	}

	@media (max-width: 640px) {
		.proto-shell {
			padding: 0.65rem 0.55rem 4.6rem;
		}
		.proto-tabs {
			grid-template-columns: minmax(0, 1fr);
		}
		.proto-banner {
			padding: 0.95rem 0.95rem;
		}
		.proto-banner h1 {
			font-size: 1.4rem;
		}
		.proto-play-card {
			padding: 0.8rem 0.6rem 0.65rem;
		}
		.proto-title {
			font-size: 1.5rem;
		}
		.sh-prompt {
			font-size: 1.12rem;
		}
		.feedback {
			min-height: 1.6rem;
			margin-top: 0.3rem;
			font-size: 1.25rem;
		}
		.sh-options {
			gap: 0.55rem;
		}
		.sh-option {
			min-width: 4.4rem;
			min-height: 4.4rem;
			padding: 0.25rem;
			border-radius: 0.95rem;
		}
		.sh-option-art {
			width: 3.55rem;
			height: 3.55rem;
		}
		.sh-option.good {
			box-shadow:
				0 0 0 0.2rem #f5a623,
				0 0 0 0.38rem #6fbf73,
				0 0.35rem 0.7rem rgba(63, 143, 66, 0.3);
		}
		.sh-option.wrong {
			box-shadow:
				0 0 0 0.2rem #f4a3a3,
				0 0.25rem 0 #c6453f;
		}
		.sh-win-art {
			margin-bottom: 0.45rem;
		}
		.proto-switcher {
			font-size: 0.7rem;
			gap: 0.25rem;
			padding: 0.26rem 0.32rem;
			max-width: calc(100vw - 0.6rem);
		}
		.proto-switcher-label {
			min-width: 0;
			max-width: 6.2rem;
		}
		.proto-switcher-arrow {
			width: 1.9rem;
			height: 1.9rem;
			font-size: 1rem;
		}
		.proto-switcher-tab {
			width: 1.7rem;
			height: 1.7rem;
			font-size: 0.72rem;
		}
		.cue-grid {
			grid-template-columns: repeat(5, minmax(0, 1fr));
			gap: 0.35rem;
		}

		/* A mobile */
		.sp-theater {
			border-width: 0.3rem;
		}
		.sp-opening {
			min-height: 12.6rem;
			padding: 2.15rem 2.5rem 1.5rem;
		}
		.sp-curtain {
			width: 2.2rem;
		}
		.sp-screen {
			width: 9.2rem;
			height: 9.2rem;
		}
		.sp-silhouette {
			width: 6.8rem;
			height: 6.8rem;
		}
		.sp-bunny {
			right: 1.9rem;
			top: 2.2rem;
			width: 3.3rem;
			height: 3.3rem;
		}
		.sp-footlights {
			gap: 1.05rem;
			bottom: 0.32rem;
		}
		.sp-footlights i {
			width: 0.62rem;
			height: 0.62rem;
		}
		.sp-apron {
			padding: 0.7rem 0.6rem 0.8rem;
		}

		/* B mobile */
		.sw-room {
			min-height: 22rem;
		}
		.sw-window {
			width: 4.6rem;
			height: 5.1rem;
			border-width: 0.3rem;
		}
		.sw-sun {
			width: 1.45rem;
			height: 1.45rem;
			right: 0.3rem;
			top: 0.3rem;
		}
		.sw-sill {
			left: -0.55rem;
			right: -0.55rem;
			bottom: -0.6rem;
			height: 0.4rem;
		}
		.sw-beam {
			left: 5.4rem;
			top: 2.6rem;
			width: 3.6rem;
			height: 12rem;
		}
		.sw-beam.b2 {
			left: 3.4rem;
			top: 2.8rem;
			width: 2.6rem;
			height: 11rem;
		}
		.sw-plant {
			right: 3%;
			bottom: 30%;
			width: 3.4rem;
			height: 5.8rem;
		}
		.sw-pot {
			width: 2.2rem;
			height: 1.85rem;
		}
		.sw-leaf {
			bottom: 1.65rem;
			width: 1.1rem;
			height: 2.5rem;
		}
		.sw-leaf.l3 {
			width: 1.2rem;
			height: 2.8rem;
		}
		.sw-leaf.l4 {
			width: 1rem;
			height: 2.4rem;
		}
		.sw-bunny {
			left: 5%;
			bottom: 27%;
			width: 3.7rem;
			height: 3.9rem;
		}
		.sw-shadow {
			top: 5%;
			width: 9.6rem;
			height: 9.6rem;
		}
		.sw-shadow-ring {
			inset: 0.3rem;
		}
		.sw-silhouette {
			width: 7.2rem;
			height: 7.2rem;
		}
		.sw-table {
			padding: 0.65rem 0.5rem 0.7rem;
		}

		/* C mobile */
		.sm-factory {
			min-height: 22rem;
		}
		.sm-pipes {
			left: 0.5rem;
			right: 0.5rem;
			top: 0.45rem;
		}
		.sm-robot {
			left: 3%;
			bottom: 32%;
			width: 7.2rem;
			zoom: 0.86;
		}
		.sm-scanner {
			right: 4%;
			top: 6.5%;
		}
		.sm-scanner-cap {
			width: 8.5rem;
			height: 0.85rem;
		}
		.sm-scan-window {
			width: 9rem;
			height: 9rem;
		}
		.sm-silhouette {
			width: 6.7rem;
			height: 6.7rem;
		}
		.sm-scanner-base {
			width: 9.5rem;
			height: 1rem;
		}
		.sm-conveyor {
			padding: 0.4rem 0.5rem 1.15rem;
		}
		.sm-belt {
			left: 0.4rem;
			right: 0.4rem;
			bottom: 0.75rem;
			height: 1.2rem;
		}
		.sm-rollers {
			left: 1rem;
			right: 1rem;
			bottom: 0.2rem;
		}
		.sm-rollers i {
			width: 0.62rem;
			height: 0.62rem;
		}
		.sm-options {
			padding-bottom: 0.45rem;
		}
	}
</style>
