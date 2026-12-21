<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Inside or outside redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared InsideOutsideArt,
	 * BunnyFace (face.happy), FruitArt (apple + watermelon) and Confetti:
	 *   A Doorstep home (hm-) — cozy house wall, scene in the round attic window,
	 *     answer by tapping the inside front door or outside garden gate.
	 *   B Garden sorting baskets (sb-) — sunny garden table, scene as a pinned
	 *     postcard, answer by sorting it into the inside or outside wicker basket.
	 *   C Twilight lanterns (lm-) — moonlit hill with the scene on a hanging sign,
	 *     answer by lighting the inside or outside lantern along the path.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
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
		type InsideOutsideDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/inside-outside-prototype.js';
	import type { InsideOutsideId, InsideOutsideScene } from '#lib/inside-outside.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import InsideOutsideArt from '#lib/components/InsideOutsideArt.svelte';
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
	const STARS = Array.from({ length: 6 }, (_, i) => i);

	const variantParam = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variantParam) ? variantParam : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/inside-outside', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let choice = $state<InsideOutsideId | null>(null);
	let wrongChoice = $state<InsideOutsideId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');

	function labelFor(value: InsideOutsideId): string {
		return value === 'inside' ? m.inout_inside() : m.inout_outside();
	}

	const promptText = $derived(m.inout_prompt());
	const hintText = $derived(m.inout_hint());
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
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
		wrongChoice = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: InsideOutsideId): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			choice = value;
			wrongChoice = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				choice = null;
				wrongChoice = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			choice = value;
			wrongChoice = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				if (feedback !== 'wrong') return;
				feedback = null;
				choice = null;
				wrongChoice = null;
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

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardLabel(b: InsideOutsideDemoBoard): string {
		return `Level ${b.level} · ${b.scene} · ${b.answer}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${current.scene} → ${current.answer}`,
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && choice
				? `Chose ${choice} ✓`
				: wrongActive && choice
					? `Chose ${choice} · not ${current.answer}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="io-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="io-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet sideIcon(side: InsideOutsideId)}
	<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
		{#if side === 'inside'}
			<path
				d="M3 11.5 12 4l9 7.5"
				fill="none"
				stroke="currentColor"
				stroke-width="2.2"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
			<path
				d="M5.5 10.5V20h13v-9.5"
				fill="none"
				stroke="currentColor"
				stroke-width="2.2"
				stroke-linejoin="round"
			/>
			<rect x="10" y="13.5" width="4" height="6.5" rx="1" fill="currentColor" />
		{:else}
			<circle cx="12" cy="12" r="4.2" fill="currentColor" />
			<g stroke="currentColor" stroke-width="2" stroke-linecap="round">
				<path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6" />
				<path d="M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8" />
			</g>
		{/if}
	</svg>
{/snippet}

{#snippet optionsRow(cfg: PrototypeMechanic)}
	<div class="io-options {cfg.prefix}-options" role="group" aria-label={promptText}>
		{#each current.options as option, index (option)}
			{@const chosen = correct && choice === option}
			{@const bad = wrongActive && wrongChoice === option}
			<button
				type="button"
				class="io-option {cfg.prefix}-option"
				class:good={chosen}
				class:wrong={bad}
				data-answer={option}
				data-option={index}
				disabled={feedback !== null}
				aria-label={labelFor(option)}
				onclick={() => answer(option)}
			>
				<span class="io-option-glyph {cfg.prefix}-option-glyph" aria-hidden="true">
					{@render sideIcon(option)}
				</span>
				<span class="io-option-label {cfg.prefix}-option-label">{labelFor(option)}</span>
				{#if chosen}
					{@render sparks(`${cfg.prefix}-burst`)}
				{/if}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done io-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="io-win-art" aria-hidden="true">
			<span class="io-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="io-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p class="io-done-cheer">{m.cheer()}</p>
		<p class="io-done-sub">{cfg.doneSubtitle}</p>
		<div class="io-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn io-play-again" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Inside or outside redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Inside or outside — mechanics</h1>
		<p>
			Learning goal: <strong>{m.inout_desc()}</strong> Existing shape: one place is shown and the
			child answers the localized prompt <code>inout_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>) by tapping the two localized labels
			<code>inout_inside</code> / <code>inout_outside</code> (<strong>{m.inout_inside()}</strong> /
			<strong>{m.inout_outside()}</strong>), with hint <code>inout_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>). <code>INSIDE_OUTSIDE_LEVELS</code> lists
			the six scenes (<code>bedroom, kitchen, sofa</code> inside;
			<code>park, yard, playground</code>
			outside),
			<code>SCENE_ANSWER</code> maps each scene to inside/outside and <code>pickRounds</code> deals
			<code>INSIDE_OUTSIDE_ROUNDS</code> ({TOTAL_HONEY_PIPS}) rounds. This round prototypes three
			genuinely different mechanics over the same four demo boards mirroring the level ladder
			(levels 1, 4, 7, 10) and validated against <code>INSIDE_OUTSIDE_LEVELS</code>/<code>
				pickRounds
			</code>/<code> SCENE_ANSWER </code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}Board {b.id}
				{boardLabel(b)}{/each}.
			<strong>A Doorstep home</strong>
			— a cozy house wall with roof, chimney smoke, sun, clouds, flowers and a flower box; the place sits
			in the round attic window and the shared Bunny is the doorkeeper. Answer by tapping the inside front
			door or the outside garden gate: the right answer swings the door open with a honey glow, 6 sparks
			and a Bunny hop.
			<strong>B Garden sorting baskets</strong>
			— a sunny garden table with hills, flowers, butterflies and Bunny as postman; the place is a pinned
			postcard above two wicker baskets. Answer by tapping the inside or outside basket: the right basket
			catches the postcard with a honey glow, 6 sparks and a Bunny hop.
			<strong>C Twilight lanterns</strong>
			— a moonlit hill with twinkling stars, fireflies, a hanging sign holding the place and Bunny as
			lamplighter. Answer by lighting the inside or outside lantern along the path: the right lantern
			glows honey with rays, 6 sparks and a Bunny hop. Every right answer gives localized
			<code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks, a 1040 ms
			honey-pip hold (the hold pip waits empty, then fills, and the board advances when the hold
			ends); every wrong answer gives localized <code>tryAgain</code> “{m.tryAgain()}” (<code>
				.feedback.retry
			</code>) with a coral wobble and a 900 ms lock on the options (no fail state, misses counted).
			The 4th-board win card shows <code>&lt;Confetti /&gt;</code> (skipped under reduced motion),
			realistic apple + watermelon stickers in a dashed frame, 3 stars and localized Play again.
			Shared art only:
			<code>InsideOutsideArt</code>
			(six place scenes), <code>BunnyFace</code> (<code>face.happy</code>), <code>FruitArt</code>
			(apple + watermelon) and <code>Confetti</code> — existing shared components and art keys, no new
			art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Inside or outside mechanics">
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
				<h2 class="proto-title">{m.inout_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips io-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip io-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="io-prompt">
					<span class="io-prompt-text">{promptText}</span>
				</p>
				<p class="io-hint">{hintText}</p>
				<p class="io-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Doorstep home ────────────────────────────────────── -->
				<div
					class="io-stage hm-stage"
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
						<div class="hm-scene" aria-hidden="true">
							<span class="hm-sun"></span>
							<span class="hm-cloud hm-cloud-1"></span>
							<span class="hm-cloud hm-cloud-2"></span>
							<span class="hm-chimney-smoke hm-smoke-1"></span>
							<span class="hm-chimney-smoke hm-smoke-2"></span>
							<span class="hm-chimney-smoke hm-smoke-3"></span>
						</div>
						<div class="hm-house">
							<span class="hm-roof" aria-hidden="true"></span>
							<span class="hm-chimney" aria-hidden="true"></span>
							<span class="hm-wall" aria-hidden="true"></span>
							<div class="hm-window" class:glow={correct}>
								<span class="hm-window-frame">
									<span class="io-scene-art hm-scene-art">
										<InsideOutsideArt scene={current.scene} />
									</span>
								</span>
								<span class="hm-flowerbox" aria-hidden="true"></span>
							</div>
							<div class="hm-bunny io-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
						<div class="hm-porch">
							{@render optionsRow(active)}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Garden sorting baskets ───────────────────────────── -->
				<div
					class="io-stage sb-stage"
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
						<div class="sb-scene" aria-hidden="true">
							<span class="sb-sun"></span>
							<span class="sb-cloud sb-cloud-1"></span>
							<span class="sb-hill sb-hill-1"></span>
							<span class="sb-hill sb-hill-2"></span>
							<span class="sb-butterfly sb-butterfly-1"></span>
							<span class="sb-butterfly sb-butterfly-2"></span>
							<span class="sb-flower sb-flower-1"></span>
							<span class="sb-flower sb-flower-2"></span>
						</div>
						<div class="sb-top">
							<div class="sb-bunny io-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div
								class="sb-card"
								class:sorted={correct}
								style={`--dir:${choice === current.options[0] ? -1 : 1}`}
								data-sorted={correct ? 'true' : 'false'}
							>
								<span class="sb-card-tape" aria-hidden="true"></span>
								<span class="io-scene-art sb-scene-art">
									<InsideOutsideArt scene={current.scene} />
								</span>
							</div>
						</div>
						<div class="sb-table">
							{@render optionsRow(active)}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Twilight lanterns ─────────────────────────────────── -->
				<div
					class="io-stage lm-stage"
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
						<div class="lm-sky" aria-hidden="true">
							<span class="lm-moon"></span>
							{#each STARS as star (star)}
								<i class="lm-star lm-star-{star + 1}"></i>
							{/each}
							<span class="lm-firefly lm-firefly-1"></span>
							<span class="lm-firefly lm-firefly-2"></span>
						</div>
						<span class="lm-hill lm-hill-1" aria-hidden="true"></span>
						<span class="lm-hill lm-hill-2" aria-hidden="true"></span>
						<div class="lm-sign">
							<span class="lm-sign-rope" aria-hidden="true"></span>
							<span class="lm-sign-board">
								<span class="io-scene-art lm-scene-art">
									<InsideOutsideArt scene={current.scene} />
								</span>
							</span>
						</div>
						<div class="lm-bunny io-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="lm-path">
							{@render optionsRow(active)}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback io-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Inside or outside">
		<h2>
			Shared art reused
			<small>
				Six <code>InsideOutsideArt</code> place scenes fill the windows, postcards and signs;
				<code>BunnyFace</code>
				(<code>face.happy</code>) is the doorkeeper, postman and lamplighter, <code>FruitArt</code>
				puts the realistic apple + watermelon stickers on the win card and <code>Confetti</code> celebrates
				the win — no new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SCENES as scene, index (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art">
						<InsideOutsideArt {scene} />
					</span>
					<figcaption>
						<code>{scene}</code><small class="cue-shared">shared</small>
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
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #f3f8f1);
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
		min-height: 2.9rem;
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

	.io-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.io-pips .io-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.io-pips .io-pip.full {
		transform: scale(1.12);
	}

	.io-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.io-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.io-helper {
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

	.io-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.io-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared mechanics ──────────────────────────────────────────────────── */
	.io-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.io-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.io-scene-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.io-scene-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.io-options {
		position: relative;
		z-index: 5;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem;
		width: 100%;
		max-width: 28rem;
		margin: 0 auto;
	}

	.io-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.24rem;
		min-width: 0;
		min-height: 5.4rem;
		padding: 0.45rem 0.55rem;
		border: none;
		border-radius: 1rem;
		color: #fffdf7;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			transform 180ms ease,
			filter 180ms ease;
	}

	.io-option:disabled {
		cursor: default;
	}

	.io-option.io-option.good {
		z-index: 6;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.24);
	}

	.io-option.io-option.wrong {
		z-index: 6;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: io-wobble 420ms ease-in-out 1;
	}

	.io-option-glyph {
		display: block;
		width: 1.7rem;
		height: 1.7rem;
		pointer-events: none;
	}

	.io-option-glyph svg {
		display: block;
		width: 100%;
		height: 100%;
	}

	.io-option-label {
		font-size: 1.18rem;
		font-weight: 800;
		line-height: 1.1;
		letter-spacing: 0.01em;
		pointer-events: none;
		white-space: nowrap;
	}

	@keyframes io-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	.io-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 8;
		pointer-events: none;
	}

	.io-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: io-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.io-spark:nth-child(2n) {
		background: #ffd166;
	}

	.io-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes io-spark-fly {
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

	.io-feedback {
		margin-bottom: 0.1rem;
	}

	.io-bunny {
		position: absolute;
		z-index: 4;
		pointer-events: none;
	}

	.io-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.io-bunny.hop {
		animation: io-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes io-bunny-hop {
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

	/* ── Ambient keyframes ─────────────────────────────────────────────────── */
	@keyframes io-sun-pulse {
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

	@keyframes io-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes io-smoke-rise {
		0% {
			opacity: 0;
			transform: translateY(0.3rem) scale(0.6);
		}
		35% {
			opacity: 0.75;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.7rem) scale(1.15);
		}
	}

	@keyframes io-butterfly-flutter {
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

	@keyframes io-star-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.85);
		}
		50% {
			opacity: 1;
			transform: scale(1.15);
		}
	}

	@keyframes io-moon-glow {
		0%,
		100% {
			box-shadow: 0 0 1.2rem rgba(255, 236, 170, 0.5);
		}
		50% {
			box-shadow: 0 0 2rem rgba(255, 236, 170, 0.85);
		}
	}

	@keyframes io-firefly-drift {
		0%,
		100% {
			opacity: 0.3;
			transform: translate(0, 0);
		}
		50% {
			opacity: 1;
			transform: translate(0.55rem, -0.5rem);
		}
	}

	/* ── A — Doorstep home (hm-) ───────────────────────────────────────────── */
	.hm-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#dff1ff 24%,
			#bfe3fb 42%,
			#9ed279 42%,
			#7fb95d 100%
		);
		padding: 0.35rem 0.65rem 0.9rem;
	}

	.hm-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.hm-sun {
		position: absolute;
		top: 0.6rem;
		right: 1.3rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: io-sun-pulse 3.6s ease-in-out infinite;
	}

	.hm-cloud {
		position: absolute;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: io-cloud-drift 11s ease-in-out infinite alternate;
	}

	.hm-cloud-1 {
		top: 1rem;
		left: 1.1rem;
	}

	.hm-cloud-2 {
		top: 2.1rem;
		left: 34%;
		width: 2.8rem;
		height: 0.8rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.hm-house {
		position: relative;
		z-index: 2;
		width: min(100%, 25rem);
		margin: 3.3rem auto 0;
		padding-top: 2.5rem;
	}

	.hm-roof {
		position: absolute;
		top: 0;
		left: -0.7rem;
		right: -0.7rem;
		height: 3.3rem;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		background: linear-gradient(180deg, #d96a54, #b9493a);
		filter: drop-shadow(0 0.2rem 0.3rem rgba(80, 35, 20, 0.22));
	}

	.hm-chimney {
		position: absolute;
		top: 0.35rem;
		right: 16%;
		width: 1.5rem;
		height: 2rem;
		border-radius: 0.2rem 0.2rem 0 0;
		background: repeating-linear-gradient(0deg, #b8563f 0 0.4rem, #9c4432 0.4rem 0.5rem);
		z-index: -1;
	}

	.hm-chimney-smoke {
		position: absolute;
		top: 0.15rem;
		right: calc(16% + 0.15rem);
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.9);
		z-index: 1;
		animation: io-smoke-rise 3.2s ease-out infinite;
		pointer-events: none;
	}

	.hm-smoke-2 {
		animation-delay: 1.05s;
	}

	.hm-smoke-3 {
		animation-delay: 2.1s;
	}

	.hm-wall {
		position: absolute;
		left: 0;
		right: 0;
		top: 2.55rem;
		bottom: 0;
		border-radius: 0.5rem 0.5rem 0.9rem 0.9rem;
		background:
			repeating-linear-gradient(0deg, rgba(190, 140, 90, 0.16) 0 2px, transparent 2px 1.1rem),
			linear-gradient(180deg, #fff3dc, #f4ddb8);
		box-shadow:
			0 0.5rem 0 #d8b98c,
			0 0.8rem 1.1rem rgba(90, 60, 25, 0.2);
		z-index: 1;
	}

	.hm-window {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 11.4rem;
		max-width: 70%;
		aspect-ratio: 1;
		margin: -1.15rem auto 0;
		padding: 0.42rem;
		border-radius: 50%;
		background: linear-gradient(145deg, #e3b071, #b5793f);
		box-shadow:
			0 0 0 0.3rem #fff3dc,
			0 0.45rem 0.75rem rgba(80, 45, 15, 0.28);
	}

	.hm-window.glow {
		box-shadow:
			0 0 0 0.3rem #fff3dc,
			0 0 0 0.55rem rgba(245, 166, 35, 0.6),
			0 0 1.6rem 0.3rem rgba(245, 166, 35, 0.5);
	}

	.hm-window-frame {
		display: block;
		width: 100%;
		height: 100%;
		padding: 0.22rem;
		border-radius: 50%;
		background: #fffdf7;
		overflow: hidden;
	}

	.hm-flowerbox {
		position: absolute;
		left: 50%;
		bottom: -0.52rem;
		width: 5rem;
		height: 0.82rem;
		transform: translateX(-50%);
		border-radius: 0.25rem 0.25rem 0.5rem 0.5rem;
		background:
			radial-gradient(circle at 15% 20%, #f4a3a3 0 0.24rem, transparent 0.26rem),
			radial-gradient(circle at 38% 8%, #ffd166 0 0.24rem, transparent 0.26rem),
			radial-gradient(circle at 62% 20%, #f4a3a3 0 0.24rem, transparent 0.26rem),
			radial-gradient(circle at 85% 12%, #ffd166 0 0.24rem, transparent 0.26rem),
			linear-gradient(180deg, #c98f4d, #a56a34);
	}

	.hm-bunny {
		right: 0.45rem;
		bottom: -0.2rem;
		width: 3.7rem;
		height: 3.7rem;
	}

	.hm-porch {
		position: relative;
		z-index: 5;
		margin-top: 0.85rem;
		padding: 0.65rem 0.6rem 0.55rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #d9a363, #b97c42);
		box-shadow:
			0 0.32rem 0 #8f5b28,
			0 0.5rem 0.8rem rgba(80, 45, 15, 0.22);
	}

	.hm-options {
		max-width: 24rem;
	}

	.hm-option {
		min-height: 5.6rem;
		border-radius: 0.5rem 0.5rem 0.35rem 0.35rem;
		border: 2px solid rgba(255, 253, 247, 0.55);
		background: linear-gradient(180deg, #e4574f, #bf3f38);
		box-shadow:
			inset 0 0.65rem 0 -0.4rem rgba(255, 253, 247, 0.28),
			0 0.3rem 0 rgba(90, 30, 25, 0.32);
	}

	.hm-option:nth-child(2) {
		background: linear-gradient(180deg, #6aa84f, #4f8a3b);
		box-shadow:
			inset 0 0.65rem 0 -0.4rem rgba(255, 253, 247, 0.28),
			0 0.3rem 0 rgba(40, 80, 30, 0.32);
	}

	.hm-option-glyph {
		color: #fffdf7;
	}

	.hm-option.good {
		animation: hm-door-swing 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes hm-door-swing {
		0% {
			transform: perspective(30rem) rotateY(0deg);
		}
		38% {
			transform: perspective(30rem) rotateY(-16deg) scale(1.03);
		}
		68% {
			transform: perspective(30rem) rotateY(-6deg) scale(1.01);
		}
		100% {
			transform: perspective(30rem) rotateY(-9deg) scale(1.02);
		}
	}

	/* ── B — Garden sorting baskets (sb-) ──────────────────────────────────── */
	.sb-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 24%,
			#d4efc0 46%,
			#a9d888 68%,
			#8fc46e 100%
		);
		padding: 0.4rem 0.65rem 0.9rem;
	}

	.sb-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.sb-sun {
		position: absolute;
		top: 0.6rem;
		right: 1.4rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: io-sun-pulse 3.6s ease-in-out infinite;
	}

	.sb-cloud {
		position: absolute;
		top: 1.3rem;
		left: 28%;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: io-cloud-drift 12s ease-in-out infinite alternate;
	}

	.sb-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.sb-hill-1 {
		top: 2.7rem;
		left: -8%;
		width: 62%;
		height: 3.6rem;
		background: #b4dd8c;
	}

	.sb-hill-2 {
		top: 2.3rem;
		right: -10%;
		width: 68%;
		height: 4rem;
		background: #9fd175;
	}

	.sb-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: io-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.sb-butterfly::before,
	.sb-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.sb-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.sb-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.sb-butterfly-1 {
		top: 1.5rem;
		left: 46%;
	}

	.sb-butterfly-2 {
		top: 2.8rem;
		left: 64%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.sb-flower {
		position: absolute;
		z-index: 3;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.44rem 0 0 -0.13rem #ffffff,
			-0.44rem 0 0 -0.13rem #ffffff,
			0 0.44rem 0 -0.13rem #ffffff,
			0 -0.44rem 0 -0.13rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}

	.sb-flower-1 {
		left: 0.7rem;
		bottom: 0.55rem;
	}

	.sb-flower-2 {
		right: 0.75rem;
		bottom: 0.6rem;
	}

	.sb-top {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		min-height: 9.3rem;
		padding-top: 0.4rem;
	}

	.sb-bunny {
		left: 0.4rem;
		bottom: 0.15rem;
		width: 4.4rem;
		height: 4.4rem;
	}

	.sb-card {
		position: relative;
		width: 10.6rem;
		max-width: 62%;
		padding: 0.5rem;
		border-radius: 0.85rem;
		background: #fffdf7;
		border: 2px solid #f3e3c8;
		box-shadow: 0 0.4rem 0.8rem rgba(80, 50, 20, 0.22);
		transform: rotate(-2deg);
		transition:
			transform 320ms ease,
			box-shadow 200ms ease;
	}

	.sb-card.sorted {
		transform: translate(calc(var(--dir) * 22%), 14%) scale(0.86) rotate(calc(var(--dir) * 7deg));
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0.4rem 0.9rem rgba(140, 90, 20, 0.26);
		animation: sb-card-pop 640ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes sb-card-pop {
		0% {
			transform: translate(0, 0) scale(1) rotate(-2deg);
		}
		42% {
			transform: translate(0, -0.5rem) scale(1.05) rotate(2deg);
		}
		100% {
			transform: translate(calc(var(--dir) * 22%), 14%) scale(0.86) rotate(calc(var(--dir) * 7deg));
		}
	}

	.sb-card-tape {
		position: absolute;
		top: -0.45rem;
		left: 50%;
		width: 3rem;
		height: 0.85rem;
		transform: translateX(-50%) rotate(-2deg);
		border-radius: 0.15rem;
		background: rgba(245, 166, 35, 0.72);
		box-shadow: 0 0.08rem 0.15rem rgba(90, 60, 20, 0.18);
	}

	.sb-scene-art {
		aspect-ratio: 1;
		border-radius: 0.55rem;
		overflow: hidden;
	}

	.sb-table {
		position: relative;
		z-index: 4;
		margin-top: 0.55rem;
		padding: 0.7rem 0.6rem 0.8rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #dcae70, #bb8145 36%, #a56a34 100%);
		box-shadow:
			0 0.4rem 0 #8a5726,
			0 0.65rem 0.95rem rgba(80, 45, 15, 0.22);
	}

	.sb-table::before {
		content: '';
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		top: 0.3rem;
		height: 0.3rem;
		border-radius: 999px;
		background: rgba(255, 240, 215, 0.4);
	}

	.sb-options {
		max-width: 25rem;
		gap: 0.85rem;
	}

	.sb-option {
		min-height: 7.2rem;
		padding: 0.4rem 0.45rem 0.45rem;
		border-radius: 0.9rem 0.9rem 1.4rem 1.4rem;
		border: 2px solid #b07436;
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.2) 0 3px, transparent 3px 8px),
			linear-gradient(180deg, #f6dfbc 0%, #e5b87d 46%, #c88d4c 100%);
		color: #6b3f17;
		box-shadow:
			inset 0 0.2rem 0.35rem rgba(255, 244, 225, 0.6),
			0 0.28rem 0.45rem rgba(80, 45, 15, 0.24);
	}

	.sb-option::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.86rem;
		width: 4.4rem;
		height: 1.15rem;
		transform: translateX(-50%);
		border: 0.28rem solid #b07436;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
		pointer-events: none;
	}

	.sb-option-glyph {
		color: #8f5a1e;
	}

	.sb-option.good,
	.sb-option.wrong {
		border-color: transparent;
	}

	.sb-option.good {
		animation: sb-basket-pop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes sb-basket-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.03);
		}
	}

	/* ── C — Twilight lanterns (lm-) ───────────────────────────────────────── */
	.lm-stage {
		background: linear-gradient(
			180deg,
			#1d2350 0%,
			#33306f 34%,
			#6b4e91 62%,
			#9a6a9a 78%,
			#3f6b52 78%,
			#2f5640 100%
		);
		padding: 0.4rem 0.65rem 0.95rem;
	}

	.lm-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.lm-moon {
		position: absolute;
		top: 0.85rem;
		right: 1.6rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fffbe6, #ffe9a3 62%, #f4d27a);
		animation: io-moon-glow 3.8s ease-in-out infinite;
	}

	.lm-star {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #fff8dc;
		box-shadow: 0 0 0.4rem rgba(255, 248, 220, 0.85);
		animation: io-star-twinkle 2.6s ease-in-out infinite;
	}

	.lm-star-1 {
		top: 0.8rem;
		left: 1.6rem;
	}

	.lm-star-2 {
		top: 2rem;
		left: 26%;
		animation-delay: -0.5s;
	}

	.lm-star-3 {
		top: 0.65rem;
		left: 44%;
		animation-delay: -1.1s;
	}

	.lm-star-4 {
		top: 1.8rem;
		right: 30%;
		animation-delay: -1.7s;
	}

	.lm-star-5 {
		top: 3.1rem;
		left: 9%;
		animation-delay: -2s;
	}

	.lm-star-6 {
		top: 0.55rem;
		left: 61%;
		animation-delay: -0.9s;
	}

	.lm-firefly {
		position: absolute;
		z-index: 3;
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: #ffe58a;
		box-shadow: 0 0 0.55rem 0.15rem rgba(255, 229, 138, 0.75);
		animation: io-firefly-drift 3.4s ease-in-out infinite;
	}

	.lm-firefly-1 {
		top: 6.4rem;
		left: 12%;
	}

	.lm-firefly-2 {
		top: 5.6rem;
		right: 14%;
		animation-delay: -1.5s;
		animation-duration: 4.1s;
	}

	.lm-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 1;
	}

	.lm-hill-1 {
		top: 6.2rem;
		left: -10%;
		width: 68%;
		height: 3rem;
		background: #47805f;
	}

	.lm-hill-2 {
		top: 5.9rem;
		right: -12%;
		width: 72%;
		height: 3.3rem;
		background: #3b6f52;
	}

	.lm-sign {
		position: relative;
		z-index: 3;
		display: grid;
		place-items: center;
		padding-top: 1.15rem;
		width: 11.2rem;
		max-width: 68%;
		margin: 0 auto;
	}

	.lm-sign-rope {
		position: absolute;
		top: 0;
		left: 50%;
		width: 0.2rem;
		height: 1.2rem;
		transform: translateX(-50%);
		background: #c9a06a;
	}

	.lm-sign-board {
		display: block;
		width: 100%;
		aspect-ratio: 1;
		padding: 0.45rem;
		border-radius: 1rem;
		background: linear-gradient(145deg, #f1d9b0, #c99a5e);
		box-shadow:
			0 0.45rem 0.75rem rgba(10, 10, 30, 0.4),
			0 0 0 0.22rem rgba(255, 248, 220, 0.28);
	}

	.lm-scene-art {
		border-radius: 0.6rem;
		overflow: hidden;
	}

	.lm-bunny {
		left: 0.5rem;
		bottom: 3.5rem;
		width: 4rem;
		height: 4rem;
	}

	.lm-path {
		position: relative;
		z-index: 5;
		margin-top: 2.5rem;
		padding: 0.7rem 0.6rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #3b6f52, #2a5140);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.08),
			0 0.35rem 0.7rem rgba(8, 12, 30, 0.35);
	}

	.lm-options {
		max-width: 24rem;
	}

	.lm-option {
		min-height: 5.9rem;
		padding-top: 0.9rem;
		border-radius: 0.9rem;
		border: 2px solid rgba(255, 238, 190, 0.35);
		background: linear-gradient(180deg, rgba(255, 236, 190, 0.16), rgba(255, 236, 190, 0.05));
		color: #fff3d1;
		box-shadow: 0 0.3rem 0.5rem rgba(8, 12, 30, 0.28);
	}

	.lm-option::before {
		content: '';
		position: absolute;
		top: 0.05rem;
		left: 50%;
		width: 2.2rem;
		height: 1rem;
		transform: translateX(-50%);
		border: 0.18rem solid #c9a06a;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
		pointer-events: none;
	}

	.lm-option-glyph {
		color: #ffe08a;
		transition: color 180ms ease;
	}

	.lm-option.good {
		border-color: transparent;
		animation: lm-lantern-light 820ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.lm-option.good .lm-option-glyph {
		color: #fffdf7;
	}

	@keyframes lm-lantern-light {
		0% {
			transform: translateY(0) scale(1);
			filter: brightness(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.05) rotate(-2deg);
			filter: brightness(1.22) drop-shadow(0 0 0.9rem rgba(255, 205, 100, 0.8));
		}
		68% {
			transform: translateY(0) scale(1.01) rotate(1deg);
			filter: brightness(1.1) drop-shadow(0 0 0.5rem rgba(255, 205, 100, 0.5));
		}
		100% {
			transform: translateY(-0.1rem) scale(1.03);
			filter: brightness(1.12);
		}
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.io-win-art {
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

	.io-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.io-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.io-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.io-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.proto-done p {
		margin: 0 0 0.3rem;
		color: var(--ink-soft);
	}

	.proto-done .io-done-sub {
		margin-bottom: 0.7rem;
		font-size: 0.86rem;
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
		min-height: 2.9rem;
		font-size: 1.05rem;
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

		.io-prompt {
			font-size: 1.32rem;
		}

		.io-helper {
			font-size: 0.84rem;
		}

		.io-stage {
			border-radius: 1.15rem;
		}

		.io-option {
			min-height: 4.7rem;
			padding: 0.4rem 0.4rem;
		}

		.io-option-glyph {
			width: 1.45rem;
			height: 1.45rem;
		}

		.io-option-label {
			font-size: 1.02rem;
		}

		.hm-stage {
			padding: 0.3rem 0.45rem 0.75rem;
		}

		.hm-house {
			margin-top: 2.9rem;
			padding-top: 2.1rem;
		}

		.hm-roof {
			left: -0.35rem;
			right: -0.35rem;
			height: 2.7rem;
		}

		.hm-wall {
			top: 2.15rem;
		}

		.hm-sun {
			top: 0.5rem;
			right: 0.75rem;
			width: 2.1rem;
			height: 2.1rem;
		}

		.hm-cloud-1 {
			top: 0.9rem;
			left: 0.7rem;
			width: 2.9rem;
			height: 0.85rem;
		}

		.hm-cloud-2 {
			top: 1.9rem;
			left: 32%;
			width: 2.3rem;
			height: 0.7rem;
		}

		.hm-window {
			width: 8.6rem;
		}

		.hm-bunny {
			right: 0.25rem;
			bottom: -0.15rem;
			width: 2.9rem;
			height: 2.9rem;
		}

		.hm-porch {
			margin-top: 0.7rem;
			padding: 0.5rem 0.45rem 0.45rem;
		}

		.hm-option {
			min-height: 4.9rem;
		}

		.sb-stage {
			padding: 0.3rem 0.45rem 0.75rem;
		}

		.sb-sun {
			top: 0.5rem;
			right: 0.8rem;
			width: 2.1rem;
			height: 2.1rem;
		}

		.sb-cloud {
			top: 1.1rem;
			left: 26%;
			width: 2.8rem;
			height: 0.8rem;
		}

		.sb-butterfly-1 {
			top: 1.4rem;
			left: 49%;
		}

		.sb-butterfly-2 {
			top: 2.5rem;
			left: 68%;
		}

		.sb-top {
			min-height: 7.6rem;
		}

		.sb-bunny {
			left: 0.15rem;
			bottom: 0.1rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.sb-card {
			width: 8.4rem;
			padding: 0.38rem;
			border-radius: 0.7rem;
		}

		.sb-table {
			margin-top: 0.7rem;
			padding: 0.85rem 0.45rem 0.65rem;
		}

		.sb-options {
			gap: 0.65rem;
		}

		.sb-option {
			min-height: 6.2rem;
		}

		.sb-option::before {
			top: -0.76rem;
			width: 3.4rem;
			height: 1rem;
			border-width: 0.22rem;
		}

		.lm-stage {
			padding: 0.3rem 0.45rem 0.8rem;
		}

		.lm-moon {
			top: 0.6rem;
			right: 0.85rem;
			width: 2.1rem;
			height: 2.1rem;
		}

		.lm-star-1 {
			top: 0.6rem;
			left: 1rem;
		}

		.lm-star-2 {
			top: 1.6rem;
			left: 28%;
		}

		.lm-star-3 {
			top: 0.5rem;
			left: 42%;
		}

		.lm-star-4 {
			top: 1.7rem;
			right: 26%;
		}

		.lm-sign {
			width: 8.6rem;
			padding-top: 1rem;
		}

		.lm-sign-rope {
			height: 1rem;
		}

		.lm-sign-board {
			padding: 0.35rem;
			border-radius: 0.8rem;
		}

		.lm-bunny {
			left: 0.2rem;
			bottom: 2.9rem;
			width: 3rem;
			height: 3rem;
		}

		.lm-hill-1 {
			top: 5rem;
			height: 2.5rem;
		}

		.lm-hill-2 {
			top: 4.7rem;
			height: 2.8rem;
		}

		.lm-firefly-1 {
			top: 5.2rem;
			left: 12%;
		}

		.lm-firefly-2 {
			top: 4.6rem;
			right: 14%;
		}

		.lm-path {
			margin-top: 2rem;
			padding: 0.55rem 0.45rem;
		}

		.lm-option {
			min-height: 5rem;
		}

		.io-win-cue {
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
		.proto-shell :global(.idle-pulse),
		.proto-shell :global(.idle-bob-btn),
		.proto-shell .io-pip,
		.hm-sun,
		.hm-cloud,
		.hm-chimney-smoke,
		.sb-sun,
		.sb-cloud,
		.sb-butterfly,
		.lm-moon,
		.lm-star,
		.lm-firefly,
		.io-option.good,
		.io-option.wrong,
		.sb-card.sorted,
		.io-bunny.hop,
		.io-burst,
		.io-spark,
		.io-win-art,
		.io-win-cue :global(svg) {
			animation: none !important;
		}

		.io-burst {
			display: none !important;
		}

		.io-option.good,
		.io-option.wrong,
		.sb-card.sorted,
		.io-bunny.hop {
			transform: none !important;
		}
	}
</style>
