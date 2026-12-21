<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Dress for weather redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared WeatherArt
	 * (4 approved realistic weather.* stickers), ClothesArt (6 legacy SVG
	 * garments), BunnyFace (face.happy), FruitArt (apple + watermelon win
	 * stickers) and Confetti:
	 *   A Bunny's dressing room (dr-) — cozy room, weather window, wardrobe rail.
	 *   B Porch pegboard (pp-) — front porch, hanging weather sign, peg hooks.
	 *   C Trail backpack (tb-) — trail scene, weather badge, open backpack pockets.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { DRESS_ROUNDS, type ClothesId } from '#lib/dress-weather.js';
	import type { WeatherId } from '#lib/weather.js';
	import {
		DEMO_BOARDS,
		DEMO_CLOTHES,
		DEMO_WEATHERS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		boardSummary,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/dress-weather-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import ClothesArt from '#lib/components/ClothesArt.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import WeatherArt from '#lib/components/WeatherArt.svelte';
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
	const SCALLOPS = Array.from({ length: 8 }, (_, i) => i);

	let iteration = $state<PrototypeMechanicKey>('A');
	let ready = $state(false);
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/dress-weather', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<ClothesId | null>(null);
	let wrongPick = $state<ClothesId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');

	function weatherLabel(weather: WeatherId): string {
		if (weather === 'sunny') return m.weather_sunny();
		if (weather === 'cloudy') return m.weather_cloudy();
		if (weather === 'rainy') return m.weather_rainy();
		return m.weather_snowy();
	}

	function clothesLabel(clothes: ClothesId): string {
		if (clothes === 'hat') return m.dress_hat();
		if (clothes === 'coat') return m.dress_coat();
		if (clothes === 'raincoat') return m.dress_raincoat();
		if (clothes === 'boots') return m.dress_boots();
		if (clothes === 'scarf') return m.dress_scarf();
		return m.dress_sunglasses();
	}

	const promptText = $derived(m.dress_prompt({ weather: weatherLabel(current.weather) }));
	const hintText = $derived(m.dress_hint());
	const helperText = $derived(
		correct ? m.correctTap() : wrongActive ? m.tryAgain() : active.helperIdle
	);

	function isChosen(option: ClothesId): boolean {
		return correct && option === current.answer;
	}

	function isWrong(option: ClothesId): boolean {
		return wrongActive && option === wrongPick;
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

	function choose(option: ClothesId): void {
		if (!alive || done || feedback !== null) return;
		if (!current.options.includes(option)) return;
		if (option === current.answer) {
			picked = option;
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
			picked = option;
			wrongPick = option;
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
			/* dev-only URL sync — ignore History API quirks */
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
			const variant = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(variant) && variant !== iteration) {
				iteration = variant;
				start();
			}
		} catch {
			/* keep default variant A */
		}
		ready = true;
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${current.weather} → ${current.answer}`,
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Picked ${picked} ✓`
				: wrongActive && picked !== null
					? `Picked ${picked} · not ${current.answer}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="dw-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="dw-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet optionButton(option: ClothesId, i: number, prefix: string)}
	<button
		type="button"
		class="dw-option {prefix}-option"
		class:good={isChosen(option)}
		class:wrong={isWrong(option)}
		data-clothes={option}
		data-index={i}
		disabled={feedback !== null}
		aria-label={clothesLabel(option)}
		onclick={() => choose(option)}
	>
		<span class="dw-option-art" aria-hidden="true"><ClothesArt clothes={option} {i} /></span>
		<span class="dw-option-label">{clothesLabel(option)}</span>
		{#if isChosen(option)}
			<span class="dw-good-mark" aria-hidden="true">✓</span>
			{@render sparks(`${prefix}-burst`)}
		{/if}
	</button>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done dw-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="dw-win-art" aria-hidden="true">
			<span class="dw-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="dw-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p>{m.cheer()}</p>
		<div class="dw-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn dw-play-again" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Dress for weather redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-ready={ready ? 'true' : 'false'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Dress for weather — mechanics</h1>
		<p>
			Learning goal: <strong>{m.dress_desc()}</strong> Existing shape: a weather scene plus a
			localized prompt <code>dress_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>) and hint <code>dress_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>), with clothing labels
			<code>dress_hat</code>
			… <code>dress_sunglasses</code>. <code>DRESS_LEVELS</code> sets each level's
			<code>weathers</code>
			and <code>optionCount</code>; <code>pickRounds</code> deals <code>DRESS_ROUNDS</code>
			({DRESS_ROUNDS}) rounds with one fitting answer from <code>CLOTHES_FOR</code>. This round
			prototypes three genuinely different mechanics over the same four demo boards mirroring the
			level ladder (levels 1, 4, 7, 10), derived from <code>DRESS_LEVELS</code> + seeded
			<code>pickRounds</code>
			and validated against <code>CLOTHES_FOR</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Bunny's dressing room</strong>
			— a cozy room with a weather window, curtains, lamp, rug, dresser, mirror and the shared Bunny as
			stylist; the outfits hang on a wooden wardrobe rail. Tap the fitting outfit: a honey ring closes
			round it, the item hops, 6 sparks fly, Bunny hops and the mirror glows.
			<strong>B Porch pegboard</strong>
			— a sunny front porch with a striped awning, hanging weather sign, wind chimes, lantern, doormat,
			potted plant and the shared Bunny as visitor; the gear hangs on wooden pegs. Tap the fitting gear:
			honey ring, 6 sparks, Bunny hop and the lantern glows.
			<strong>C Trail backpack</strong>
			— an open trail with hills, sun, clouds, butterflies, a weather badge and the shared Bunny as hiker;
			the gear sits in the backpack pockets. Tap the fitting gear: honey ring, 6 sparks, Bunny hop and
			the pack glows. Every right answer gives localized <code>correctTap</code> “{m.correctTap()}”
			(<code>.feedback.good</code>), <code>playSfx('correct')</code>, 6 sparks and a 1040 ms
			honey-pip hold (the hold pip waits 140 ms empty, then fills, and the board advances when the
			1040 ms hold ends); every wrong answer gives localized <code>tryAgain</code> “{m.tryAgain()}”
			(<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock on the options (no fail
			state, misses counted). The 4th-board win card shows <code>&lt;Confetti /&gt;</code> (skipped
			under reduced motion), realistic apple + watermelon <code>FruitArt</code> in a dashed frame, 3
			stars and localized
			<code>replay</code> “{m.replay()}”. Shared art only: <code>WeatherArt</code> (the 4 approved
			realistic <code>weather.*</code> stickers), <code>ClothesArt</code> (the 6 legacy SVG
			garments),
			<code>BunnyFace</code> (<code>face.happy</code>), <code>FruitArt</code> and
			<code>Confetti</code>
			— existing shared components and art keys, no new art keys or messages in this mechanics round.
			Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Dress for weather mechanics">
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
				<h2 class="proto-title">{m.dress_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips dw-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip dw-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="dw-prompt">{promptText}</p>
				<p class="dw-hint">{hintText}</p>
				<p class="dw-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Bunny's dressing room ─────────────────────────────── -->
				<div
					class="dw-stage dr-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-weather={current.weather}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-option-count={current.options.length}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="dr-window">
							<div class="dr-window-sky"><WeatherArt weather={current.weather} /></div>
							<span class="dr-curtain dr-curtain-l" aria-hidden="true"></span>
							<span class="dr-curtain dr-curtain-r" aria-hidden="true"></span>
							<span class="dr-sill" aria-hidden="true"></span>
						</div>
						<div class="dr-lamp" aria-hidden="true">
							<span class="dr-lamp-cord"></span>
							<span class="dr-lamp-shade"></span>
							<span class="dr-lamp-glow"></span>
						</div>
						<div class="dr-dresser" aria-hidden="true"><i></i><i></i><i></i></div>
						<div class="dr-mirror" class:glow={correct} aria-hidden="true">
							<span class="dr-mirror-glass"></span>
						</div>
						<span class="dr-plant" aria-hidden="true">
							<i class="dr-leaf dr-leaf-1"></i><i class="dr-leaf dr-leaf-2"></i>
							<span class="dr-pot"></span>
						</span>
						<span class="dr-rug" aria-hidden="true"></span>
						<div class="dr-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="dr-rail">
							<span class="dr-rail-bar" aria-hidden="true"></span>
							<div
								class="dw-options dr-options"
								role="group"
								aria-label={promptText}
								style={`--opt:${current.options.length}`}
							>
								{#each current.options as option, i (option)}
									{@render optionButton(option, i, 'dr')}
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Porch pegboard ────────────────────────────────────── -->
				<div
					class="dw-stage pp-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-weather={current.weather}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-option-count={current.options.length}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="pp-sky" aria-hidden="true">
							<span class="pp-cloud pp-cloud-1"></span>
							<span class="pp-cloud pp-cloud-2"></span>
						</div>
						<div class="pp-house" aria-hidden="true"></div>
						<div class="pp-roof" aria-hidden="true">
							<span class="pp-awning-top"></span>
							<span class="pp-scallops">
								{#each SCALLOPS as scallop (scallop)}
									<i></i>
								{/each}
							</span>
						</div>
						<div class="pp-sign">
							<span class="pp-sign-ropes" aria-hidden="true"></span>
							<div class="pp-sign-art"><WeatherArt weather={current.weather} /></div>
						</div>
						<div class="pp-chime" aria-hidden="true"><i></i><i></i><i></i></div>
						<div class="pp-lantern" class:glow={correct} aria-hidden="true">
							<span class="pp-lantern-cap"></span>
							<span class="pp-lantern-body"></span>
						</div>
						<span class="pp-plant" aria-hidden="true">
							<i class="pp-leaf pp-leaf-1"></i><i class="pp-leaf pp-leaf-2"></i>
							<span class="pp-pot"></span>
						</span>
						<div class="pp-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<span class="pp-mat" aria-hidden="true"></span>
						<div class="pp-pegboard">
							<span class="pp-rail" aria-hidden="true"></span>
							<div
								class="dw-options pp-options"
								role="group"
								aria-label={promptText}
								style={`--opt:${current.options.length}`}
							>
								{#each current.options as option, i (option)}
									{@render optionButton(option, i, 'pp')}
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Trail backpack ────────────────────────────────────── -->
				<div
					class="dw-stage tb-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-weather={current.weather}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-option-count={current.options.length}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="tb-scene" aria-hidden="true">
							<span class="tb-sun"></span>
							<span class="tb-cloud tb-cloud-1"></span>
							<span class="tb-cloud tb-cloud-2"></span>
							<span class="tb-hill tb-hill-1"></span>
							<span class="tb-hill tb-hill-2"></span>
							<span class="tb-path"></span>
						</div>
						<span class="tb-pole" aria-hidden="true"></span>
						<span class="tb-flag" aria-hidden="true"></span>
						<div class="tb-weather-badge">
							<span class="tb-badge-ring" aria-hidden="true"></span>
							<div class="tb-badge-art"><WeatherArt weather={current.weather} /></div>
						</div>
						<div class="tb-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<span class="tb-butterfly tb-butterfly-1" aria-hidden="true"></span>
						<span class="tb-butterfly tb-butterfly-2" aria-hidden="true"></span>
						<div class="tb-pack" class:glow={correct}>
							<span class="tb-pack-handle" aria-hidden="true"></span>
							<span class="tb-pack-lid" aria-hidden="true"></span>
							<span class="tb-pack-strap tb-pack-strap-l" aria-hidden="true"></span>
							<span class="tb-pack-strap tb-pack-strap-r" aria-hidden="true"></span>
							<div
								class="dw-options tb-options"
								role="group"
								aria-label={promptText}
								style={`--opt:${current.options.length}`}
							>
								{#each current.options as option, i (option)}
									{@render optionButton(option, i, 'tb')}
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback dw-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Dress for weather">
		<h2>
			Shared art reused
			<small>
				Shared <code>WeatherArt</code> (4 approved realistic <code>weather.*</code> stickers) and
				<code>ClothesArt</code> (6 legacy SVG garments), plus <code>BunnyFace</code>
				(<code>face.happy</code>), realistic apple + watermelon <code>FruitArt</code> on the win
				card and
				<code>Confetti</code> — no new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_WEATHERS as weather, index (weather)}
				<figure class="cue-item" data-item={`weather.${weather}`}>
					<span class="cue-art cue-weather"><WeatherArt {weather} /></span>
					<figcaption>
						<code>weather.{weather}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			{#each DEMO_CLOTHES as clothes, index (clothes)}
				<figure class="cue-item" data-item={`clothes.${clothes}`}>
					<span class="cue-art cue-clothes"><ClothesArt {clothes} i={index} /></span>
					<figcaption>
						<code>dress_{clothes}</code><small class="cue-shared">shared</small>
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

	.dw-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.dw-pips .dw-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.dw-pips .dw-pip.full {
		transform: scale(1.12);
	}

	.dw-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.42rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.dw-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.dw-helper {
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

	.dw-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.dw-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared dress mechanics ────────────────────────────────────────────── */
	.dw-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
		min-width: 0;
	}

	.dw-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.dw-options {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--opt, 3), minmax(0, 1fr));
		gap: clamp(0.26rem, 1.1vw, 0.55rem);
		align-items: stretch;
		width: 100%;
		max-width: calc(var(--opt, 3) * 8.4rem);
		margin: 0 auto;
	}

	.dw-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.16rem;
		width: 100%;
		min-width: 0;
		min-height: 4.9rem;
		padding: 0.42rem 0.3rem 0.36rem;
		border: 2px solid transparent;
		border-radius: 1.05rem;
		background: transparent;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
	}

	.dw-option:disabled {
		cursor: default;
	}

	.dw-option-art {
		display: block;
		width: 100%;
		max-width: 4.1rem;
		aspect-ratio: 1;
		pointer-events: none;
	}

	.dw-option-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dw-option-label {
		display: block;
		max-width: 100%;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1.15;
		text-align: center;
		overflow-wrap: anywhere;
		pointer-events: none;
	}

	.dw-option.good {
		z-index: 5;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: dw-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.dw-option.wrong {
		z-index: 5;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: dw-wobble 420ms ease-in-out 1;
	}

	@keyframes dw-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.18rem) scale(1.03);
		}
	}

	@keyframes dw-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-5deg);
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

	.dw-good-mark {
		position: absolute;
		top: -0.42rem;
		right: -0.32rem;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 999px;
		background: #5da85f;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.9rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(45, 107, 50, 0.28);
		pointer-events: none;
		animation: dw-badge-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes dw-badge-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.dw-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.dw-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: dw-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.dw-spark:nth-child(2n) {
		background: #ffd166;
	}

	.dw-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes dw-spark-fly {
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

	.dw-feedback {
		margin-bottom: 0.1rem;
	}

	.dw-option {
		-webkit-tap-highlight-color: transparent;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.dr-bunny,
	.pp-bunny,
	.tb-bunny {
		position: absolute;
		z-index: 3;
	}

	.dr-bunny :global(svg),
	.pp-bunny :global(svg),
	.tb-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dr-bunny.hop,
	.pp-bunny.hop,
	.tb-bunny.hop {
		animation: dw-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes dw-bunny-hop {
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

	/* ── Shared ambient keyframes ──────────────────────────────────────────── */
	@keyframes dw-sun-pulse {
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

	@keyframes dw-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes dw-butterfly-flutter {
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

	@keyframes dw-curtain-sway {
		0%,
		100% {
			transform: rotate(-2.5deg);
		}
		50% {
			transform: rotate(2.5deg);
		}
	}

	@keyframes dw-lamp-pulse {
		0%,
		100% {
			opacity: 0.72;
			transform: scale(1);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	@keyframes dw-leaf-sway {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(8deg);
		}
	}

	@keyframes dw-chime-sway {
		0%,
		100% {
			transform: rotate(-3.5deg);
		}
		50% {
			transform: rotate(4deg);
		}
	}

	@keyframes dw-lantern-pulse {
		0%,
		100% {
			filter: brightness(0.96);
		}
		50% {
			filter: brightness(1.12);
		}
	}

	@keyframes dw-flag-wave {
		0%,
		100% {
			transform: skewY(-3deg) scaleX(1);
		}
		50% {
			transform: skewY(3deg) scaleX(0.94);
		}
	}

	/* ── A — Bunny's dressing room (dr-) ───────────────────────────────────── */
	.dr-stage {
		background: linear-gradient(180deg, #fdf0dc 0%, #f8e2c8 54%, #e9c39a 54%, #dcae7e 100%);
		padding: 0.55rem 0.7rem 0.95rem;
		min-height: 17.6rem;
	}

	.dr-window {
		position: absolute;
		top: 0.72rem;
		left: 3.5%;
		width: 27%;
		max-width: 10.5rem;
		height: 6.7rem;
		z-index: 1;
		border-radius: 0.9rem;
		border: 0.36rem solid #fffaf0;
		background: #bfe3fb;
		box-shadow:
			0 0.3rem 0.6rem rgba(110, 70, 35, 0.18),
			0 0 0 2px #d9c2a2;
	}

	.dr-window-sky {
		position: absolute;
		inset: 0;
		border-radius: 0.55rem;
		overflow: hidden;
	}

	.dr-window-sky :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dr-curtain {
		position: absolute;
		top: -0.55rem;
		width: 1.6rem;
		height: 7.7rem;
		z-index: 2;
		border-radius: 0.8rem 0.8rem 0.5rem 0.5rem;
		background: repeating-linear-gradient(90deg, #e98b8b 0 0.34rem, #f4a3a3 0.34rem 0.68rem);
		box-shadow: 0 0.2rem 0.4rem rgba(120, 60, 40, 0.16);
		transform-origin: 50% 0;
		animation: dw-curtain-sway 4.4s ease-in-out infinite;
		pointer-events: none;
	}

	.dr-curtain-l {
		left: -0.85rem;
	}

	.dr-curtain-r {
		right: -0.85rem;
		animation-delay: -2.2s;
	}

	.dr-sill {
		position: absolute;
		left: -0.55rem;
		right: -0.55rem;
		bottom: -0.5rem;
		height: 0.42rem;
		border-radius: 0.3rem;
		background: #d9a363;
		box-shadow: 0 0.12rem 0 #b07436;
	}

	.dr-lamp {
		position: absolute;
		top: 0.35rem;
		right: 6%;
		width: 3.6rem;
		height: 4.7rem;
		z-index: 1;
		pointer-events: none;
	}

	.dr-lamp-cord {
		position: absolute;
		top: 0;
		left: 50%;
		width: 2px;
		height: 1.25rem;
		background: #8a5726;
		transform: translateX(-50%);
	}

	.dr-lamp-shade {
		position: absolute;
		top: 1.1rem;
		left: 50%;
		width: 3.1rem;
		height: 1.6rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #ffd166, #f5a623);
		clip-path: polygon(18% 0, 82% 0, 100% 100%, 0 100%);
		border-radius: 0.3rem;
		box-shadow: 0 0.2rem 0.4rem rgba(120, 80, 20, 0.2);
	}

	.dr-lamp-glow {
		position: absolute;
		top: 2.4rem;
		left: 50%;
		width: 2.6rem;
		height: 2.3rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(ellipse at 50% 20%, rgba(255, 220, 120, 0.75), transparent 72%);
		animation: dw-lamp-pulse 3.2s ease-in-out infinite;
	}

	.dr-dresser {
		position: absolute;
		top: 7.15rem;
		right: 4%;
		width: 5.4rem;
		height: 3.3rem;
		z-index: 1;
		display: flex;
		flex-direction: column;
		justify-content: space-evenly;
		padding: 0.25rem 0.35rem;
		border-radius: 0.5rem 0.5rem 0.3rem 0.3rem;
		background: linear-gradient(180deg, #d9a363, #b97c42);
		box-shadow: 0 0.25rem 0.45rem rgba(90, 55, 20, 0.22);
	}

	.dr-dresser i {
		display: block;
		height: 0.42rem;
		border-radius: 999px;
		background: #f6dfbc;
		box-shadow: inset 0 0 0 1px rgba(140, 90, 40, 0.2);
	}

	.dr-mirror {
		position: absolute;
		top: 5.25rem;
		left: 53%;
		width: 3.1rem;
		height: 4.6rem;
		z-index: 2;
		border-radius: 1.55rem 1.55rem 0.6rem 0.6rem;
		border: 0.3rem solid #c58a4d;
		background: linear-gradient(160deg, #d8f0ff, #f6fbff 45%, #cfe7f7);
		box-shadow: 0 0.25rem 0.5rem rgba(90, 55, 20, 0.18);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.dr-mirror.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.55),
			0 0 1.4rem 0.3rem rgba(245, 166, 35, 0.55);
	}

	.dr-mirror-glass {
		position: absolute;
		inset: 0.25rem;
		border-radius: 1.2rem 1.2rem 0.35rem 0.35rem;
		background: linear-gradient(130deg, rgba(255, 255, 255, 0.75), transparent 45%);
		pointer-events: none;
	}

	.dr-plant {
		position: absolute;
		top: 6.9rem;
		left: 64%;
		width: 2.8rem;
		height: 3.1rem;
		z-index: 2;
		pointer-events: none;
	}

	.dr-leaf {
		position: absolute;
		width: 1.25rem;
		height: 0.62rem;
		border-radius: 999px 0 999px 0;
		background: #5da85f;
		transform-origin: left center;
		animation: dw-leaf-sway 3.2s ease-in-out infinite;
	}

	.dr-leaf-1 {
		top: 0.15rem;
		left: 0.95rem;
		transform: rotate(-28deg);
	}

	.dr-leaf-2 {
		top: 0.55rem;
		left: 1.15rem;
		background: #6bb86c;
		transform: rotate(22deg) scaleX(-1);
		animation-delay: -1.2s;
	}

	.dr-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.55rem;
		height: 1.35rem;
		transform: translateX(-50%);
		border-radius: 0.25rem 0.25rem 0.6rem 0.6rem;
		background: linear-gradient(180deg, #e98b8b, #c96a6a);
		box-shadow: 0 0.15rem 0.3rem rgba(100, 50, 40, 0.2);
	}

	.dr-rug {
		position: absolute;
		top: 8.55rem;
		left: 10%;
		right: 10%;
		height: 1.7rem;
		z-index: 1;
		border-radius: 50%;
		background: radial-gradient(ellipse at center, #f4a3a3 0 54%, #e98b8b 56% 100%);
		opacity: 0.85;
		pointer-events: none;
	}

	.dr-bunny {
		top: 4.4rem;
		left: 35%;
		width: 4.6rem;
		height: 4.6rem;
	}

	.dr-rail {
		position: relative;
		z-index: 3;
		margin-top: 9.55rem;
		padding: 1.05rem 0.45rem 0.45rem;
		border-radius: 1.1rem;
		background: linear-gradient(180deg, #fffaf0, #f9ecd8);
		box-shadow:
			0 0.35rem 0.8rem rgba(90, 55, 20, 0.16),
			inset 0 0 0 1px #efdcc0;
	}

	.dr-rail-bar {
		position: absolute;
		top: 0.42rem;
		left: 0.55rem;
		right: 0.55rem;
		height: 0.34rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.1rem 0 #8a5726;
	}

	.dr-option {
		background: linear-gradient(180deg, #fffdf7, #f7ead6);
		border-color: #ecd9bd;
		box-shadow: 0 0.18rem 0.32rem rgba(90, 55, 20, 0.14);
	}

	.dr-option::before {
		content: '';
		position: absolute;
		top: -0.72rem;
		left: 50%;
		width: 0.34rem;
		height: 0.72rem;
		border-radius: 999px;
		background: #b07436;
		transform: translateX(-50%);
		box-shadow: 0 -0.06rem 0 0.07rem #f5a623;
		pointer-events: none;
	}

	.dr-option.good,
	.dr-option.wrong {
		border-color: transparent;
	}

	/* ── B — Porch pegboard (pp-) ──────────────────────────────────────────── */
	.pp-stage {
		background: linear-gradient(180deg, #aadcff 0%, #dff1ff 24%, #f8e7cd 24%, #f3d9b4 100%);
		padding: 0.55rem 0.7rem 0.95rem;
		min-height: 17.6rem;
	}

	.pp-sky {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 5.6rem;
		z-index: 0;
		background: linear-gradient(180deg, #aadcff, #dff1ff);
		pointer-events: none;
	}

	.pp-cloud {
		position: absolute;
		width: 3.6rem;
		height: 0.95rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: dw-cloud-drift 12s ease-in-out infinite alternate;
	}

	.pp-cloud-1 {
		top: 3.15rem;
		left: 16%;
	}

	.pp-cloud-2 {
		top: 3.5rem;
		right: 14%;
		width: 2.5rem;
		height: 0.72rem;
		animation-direction: alternate-reverse;
		animation-duration: 14s;
	}

	.pp-house {
		position: absolute;
		top: 4.4rem;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 1;
		background:
			repeating-linear-gradient(0deg, rgba(160, 110, 60, 0.16) 0 2px, transparent 2px 1.05rem),
			linear-gradient(180deg, #f9e8cf, #f2d8b5);
		pointer-events: none;
	}

	.pp-roof {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 2.85rem;
		z-index: 4;
		pointer-events: none;
	}

	.pp-awning-top {
		display: block;
		height: 2rem;
		background: repeating-linear-gradient(90deg, #5aa9e6 0 2rem, #fff7ec 2rem 4rem);
		border-bottom: 0.15rem solid rgba(50, 100, 150, 0.18);
		box-shadow: 0 0.2rem 0.45rem rgba(60, 80, 110, 0.16);
	}

	.pp-scallops {
		display: flex;
		height: 0.85rem;
	}

	.pp-scallops i {
		flex: 1;
		height: 0.85rem;
		border-radius: 0 0 999px 999px;
		background: #5aa9e6;
		box-shadow: 0 0.1rem 0.18rem rgba(50, 90, 130, 0.12);
	}

	.pp-scallops i:nth-child(2n) {
		background: #fff7ec;
	}

	.pp-sign {
		position: absolute;
		top: 3.2rem;
		left: 50%;
		transform: translateX(-50%);
		z-index: 5;
		width: 5.4rem;
		height: 5.4rem;
	}

	.pp-sign-ropes::before,
	.pp-sign-ropes::after {
		content: '';
		position: absolute;
		top: -0.65rem;
		width: 2px;
		height: 0.85rem;
		background: #9a6a3a;
	}

	.pp-sign-ropes::before {
		left: 22%;
	}

	.pp-sign-ropes::after {
		right: 22%;
	}

	.pp-sign-art {
		width: 100%;
		height: 100%;
		padding: 0.22rem;
		border-radius: 1.1rem;
		border: 0.3rem solid #c58a4d;
		background: #fffaf0;
		box-shadow: 0 0.3rem 0.55rem rgba(80, 50, 20, 0.2);
		overflow: hidden;
	}

	.pp-sign-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pp-chime {
		position: absolute;
		top: 2.9rem;
		left: 0.9rem;
		z-index: 5;
		width: 1.8rem;
		height: 4.6rem;
		transform-origin: 50% 0;
		animation: dw-chime-sway 3.6s ease-in-out infinite;
		pointer-events: none;
	}

	.pp-chime::before {
		content: '';
		position: absolute;
		top: 0;
		left: 50%;
		width: 2px;
		height: 1.1rem;
		background: #9a6a3a;
		transform: translateX(-50%);
	}

	.pp-chime i {
		position: absolute;
		top: 1rem;
		width: 0.28rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #f5a623, #ffd166);
		box-shadow: 0 0.1rem 0.2rem rgba(80, 50, 20, 0.16);
	}

	.pp-chime i:nth-child(1) {
		left: 0.15rem;
		height: 2.4rem;
	}

	.pp-chime i:nth-child(2) {
		left: 0.76rem;
		top: 1.35rem;
		height: 1.9rem;
		background: linear-gradient(180deg, #5aa9e6, #a9dcff);
	}

	.pp-chime i:nth-child(3) {
		right: 0.15rem;
		top: 1.1rem;
		height: 2.6rem;
		background: linear-gradient(180deg, #e4574f, #f4a3a3);
	}

	.pp-lantern {
		position: absolute;
		top: 4.1rem;
		right: 1.1rem;
		z-index: 5;
		width: 2.6rem;
		height: 4.1rem;
		pointer-events: none;
	}

	.pp-lantern-cap {
		position: absolute;
		top: 0;
		left: 50%;
		width: 1.9rem;
		height: 0.7rem;
		transform: translateX(-50%);
		border-radius: 999px 999px 0.2rem 0.2rem;
		background: #8b5a3c;
	}

	.pp-lantern-body {
		position: absolute;
		top: 0.6rem;
		left: 50%;
		width: 1.8rem;
		height: 2.1rem;
		transform: translateX(-50%);
		border-radius: 0.55rem;
		border: 0.2rem solid #8b5a3c;
		background: radial-gradient(circle at 50% 45%, #fff3b0, #ffd24a 62%, #f5a623);
		box-shadow: 0 0 1rem rgba(255, 210, 74, 0.55);
		animation: dw-lantern-pulse 3s ease-in-out infinite;
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.pp-lantern.glow .pp-lantern-body {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.55),
			0 0 1.8rem 0.55rem rgba(245, 166, 35, 0.7);
	}

	.pp-bunny {
		top: 4.55rem;
		left: 3.1rem;
		width: 4.1rem;
		height: 4.1rem;
	}

	.pp-plant {
		position: absolute;
		top: 6.7rem;
		right: 4.4rem;
		z-index: 3;
		width: 3rem;
		height: 3.4rem;
		pointer-events: none;
	}

	.pp-leaf {
		position: absolute;
		width: 1.35rem;
		height: 0.66rem;
		border-radius: 999px 0 999px 0;
		background: #5da85f;
		transform-origin: left center;
		animation: dw-leaf-sway 3.4s ease-in-out infinite;
	}

	.pp-leaf-1 {
		top: 0.2rem;
		left: 1rem;
		transform: rotate(-30deg);
	}

	.pp-leaf-2 {
		top: 0.62rem;
		left: 1.2rem;
		background: #6bb86c;
		transform: rotate(24deg) scaleX(-1);
		animation-delay: -1.3s;
	}

	.pp-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.7rem;
		height: 1.4rem;
		transform: translateX(-50%);
		border-radius: 0.25rem 0.25rem 0.6rem 0.6rem;
		background: linear-gradient(180deg, #e98b8b, #c96a6a);
		box-shadow: 0 0.15rem 0.3rem rgba(100, 50, 40, 0.2);
	}

	.pp-mat {
		position: absolute;
		left: 50%;
		bottom: 0.35rem;
		z-index: 1;
		width: 9rem;
		height: 1.1rem;
		transform: translateX(-50%);
		border-radius: 0.4rem;
		background: repeating-linear-gradient(90deg, #c58a4d 0 0.5rem, #e2b376 0.5rem 1rem);
		opacity: 0.8;
		pointer-events: none;
	}

	.pp-pegboard {
		position: relative;
		z-index: 3;
		margin-top: 9.45rem;
		padding: 1rem 0.45rem 0.45rem;
		border-radius: 1.1rem;
		background: linear-gradient(180deg, #e9c79a, #d9ad74);
		box-shadow:
			0 0.35rem 0.8rem rgba(80, 50, 20, 0.18),
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.5);
	}

	.pp-rail {
		position: absolute;
		top: 0.36rem;
		left: 0.4rem;
		right: 0.4rem;
		height: 0.34rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #b97c42, #8a5726);
	}

	.pp-option {
		background: linear-gradient(180deg, #fffdf7, #f9ecd8);
		border-color: #c58a4d;
		box-shadow: 0 0.2rem 0.35rem rgba(80, 50, 20, 0.18);
	}

	.pp-option::before {
		content: '';
		position: absolute;
		top: -0.95rem;
		left: 50%;
		width: 0.36rem;
		height: 0.95rem;
		border-radius: 999px;
		background: #8b5a3c;
		transform: translateX(-50%);
		box-shadow: inset 0 -0.14rem 0 #6a4020;
		pointer-events: none;
	}

	.pp-option.good,
	.pp-option.wrong {
		border-color: transparent;
	}

	/* ── C — Trail backpack (tb-) ──────────────────────────────────────────── */
	.tb-stage {
		background: linear-gradient(
			180deg,
			#a9dcff 0%,
			#d8f0ff 26%,
			#e7f6d6 44%,
			#a9d888 64%,
			#7ab85b 100%
		);
		padding: 0.55rem 0.7rem 0.95rem;
		min-height: 17.6rem;
	}

	.tb-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.tb-sun {
		position: absolute;
		top: 0.8rem;
		right: 1.6rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: dw-sun-pulse 3.6s ease-in-out infinite;
	}

	.tb-cloud {
		position: absolute;
		width: 3.8rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.2rem 0.3rem 0 -0.2rem #ffffff,
			-1rem 0.3rem 0 -0.3rem #ffffff;
		animation: dw-cloud-drift 12s ease-in-out infinite alternate;
	}

	.tb-cloud-1 {
		top: 1.1rem;
		left: 34%;
	}

	.tb-cloud-2 {
		top: 2.05rem;
		left: 54%;
		width: 2.8rem;
		height: 0.8rem;
		animation-direction: alternate-reverse;
		animation-duration: 14s;
	}

	.tb-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.tb-hill-1 {
		top: 2.7rem;
		left: -8%;
		width: 58%;
		height: 3.6rem;
		background: #b4dd8c;
	}

	.tb-hill-2 {
		top: 2.4rem;
		right: -10%;
		width: 64%;
		height: 4rem;
		background: #9fd175;
	}

	.tb-path {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 9rem;
		height: 4.6rem;
		transform: translateX(-50%);
		border-radius: 50% 50% 0 0;
		background: #f4e3bf;
		opacity: 0.72;
	}

	.tb-pole {
		position: absolute;
		top: 3.3rem;
		left: 50%;
		z-index: 2;
		width: 0.22rem;
		height: 4.3rem;
		border-radius: 0.2rem;
		background: #a86d34;
		box-shadow: 0.08rem 0 0 rgba(120, 76, 32, 0.28);
		pointer-events: none;
	}

	.tb-flag {
		position: absolute;
		top: 3.42rem;
		left: calc(50% + 0.1rem);
		z-index: 2;
		width: 2.4rem;
		height: 1.6rem;
		background: linear-gradient(135deg, #f5a623, #ffd166);
		clip-path: polygon(0 0, 100% 50%, 0 100%);
		transform-origin: 0 50%;
		animation: dw-flag-wave 2.6s ease-in-out infinite;
		pointer-events: none;
	}

	.tb-weather-badge {
		position: absolute;
		top: 0.7rem;
		left: 1rem;
		z-index: 3;
		width: 5.4rem;
		height: 5.4rem;
		border-radius: 50%;
		border: 0.32rem solid #fffaf0;
		background: #fffaf0;
		box-shadow:
			0 0.3rem 0.55rem rgba(50, 90, 50, 0.2),
			0 0 0 2px #c58a4d;
	}

	.tb-badge-ring {
		position: absolute;
		inset: -0.32rem;
		border-radius: 50%;
		border: 0.22rem dashed rgba(197, 138, 77, 0.55);
		pointer-events: none;
	}

	.tb-badge-art {
		position: absolute;
		inset: 0.2rem;
		border-radius: 50%;
		overflow: hidden;
	}

	.tb-badge-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tb-bunny {
		top: 5.2rem;
		left: 2.2rem;
		width: 4.3rem;
		height: 4.3rem;
	}

	.tb-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: dw-butterfly-flutter 2.8s ease-in-out infinite;
		pointer-events: none;
	}

	.tb-butterfly-1 {
		top: 3.35rem;
		left: 41%;
	}

	.tb-butterfly-2 {
		top: 1.85rem;
		left: 68%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.tb-butterfly::before,
	.tb-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.tb-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.tb-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.tb-pack {
		position: relative;
		z-index: 3;
		margin-top: 9.35rem;
		padding: 1.2rem 0.65rem 0.75rem;
		border-radius: 1.4rem 1.4rem 1.1rem 1.1rem;
		border: 2px solid #9a6a3a;
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.12) 0 3px, transparent 3px 9px),
			linear-gradient(180deg, #e8c08a 0%, #d5a266 46%, #b98045 100%);
		box-shadow:
			0 0.42rem 0 #8f5b28,
			0 0.65rem 1rem rgba(70, 45, 20, 0.22),
			inset 0 0.18rem 0 rgba(255, 244, 225, 0.55);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.tb-pack.glow {
		border-color: #f5a623;
		box-shadow:
			0 0.42rem 0 #8f5b28,
			0 0 0 0.24rem rgba(245, 166, 35, 0.6),
			0 0 1.6rem 0.4rem rgba(245, 166, 35, 0.55);
	}

	.tb-pack-handle {
		position: absolute;
		top: -0.95rem;
		left: 50%;
		width: 3.4rem;
		height: 1.15rem;
		transform: translateX(-50%);
		border: 0.32rem solid #9a6a3a;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
		pointer-events: none;
	}

	.tb-pack-lid {
		position: absolute;
		top: 0.34rem;
		left: 0.5rem;
		right: 0.5rem;
		height: 0.5rem;
		border-radius: 999px;
		background: rgba(90, 52, 20, 0.22);
		pointer-events: none;
	}

	.tb-pack-strap {
		position: absolute;
		top: 1.15rem;
		bottom: 0.45rem;
		z-index: 0;
		width: 0.5rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #8a5726, #6a4020);
		opacity: 0.55;
		pointer-events: none;
	}

	.tb-pack-strap-l {
		left: 14%;
	}

	.tb-pack-strap-r {
		right: 14%;
	}

	.tb-options {
		z-index: 2;
	}

	.tb-option {
		z-index: 1;
		background: linear-gradient(180deg, #fffaf0, #f7e6c8);
		border-color: #b07436;
		box-shadow:
			inset 0 0.12rem 0.25rem rgba(120, 80, 35, 0.16),
			0 0.18rem 0.32rem rgba(70, 45, 20, 0.18);
	}

	.tb-option.good,
	.tb-option.wrong {
		border-color: transparent;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.dw-win-art {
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

	.dw-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.dw-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dw-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.dw-win-stars span:nth-child(2) {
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

		.dw-prompt {
			font-size: 1.22rem;
		}

		.dw-helper {
			font-size: 0.84rem;
		}

		.dw-stage {
			border-radius: 1.15rem;
		}

		.dw-option {
			min-height: 4.35rem;
			padding: 0.32rem 0.16rem 0.3rem;
			border-radius: 0.8rem;
		}

		.dw-option-art {
			max-width: 3.15rem;
		}

		.dw-option-label {
			font-size: 0.64rem;
			line-height: 1.12;
		}

		.dw-good-mark {
			width: 1.4rem;
			height: 1.4rem;
			font-size: 0.78rem;
		}

		/* A */
		.dr-stage {
			padding: 0.36rem 0.42rem 0.7rem;
			min-height: 16.1rem;
		}

		.dr-window {
			top: 0.55rem;
			left: 3%;
			width: 29%;
			height: 5.3rem;
			border-width: 0.26rem;
		}

		.dr-curtain {
			width: 1rem;
			height: 6rem;
			top: -0.45rem;
		}

		.dr-curtain-l {
			left: -0.55rem;
		}

		.dr-curtain-r {
			right: -0.55rem;
		}

		.dr-lamp {
			top: 0.25rem;
			right: 5%;
			width: 2.7rem;
			height: 3.7rem;
		}

		.dr-lamp-shade {
			top: 0.9rem;
			width: 2.35rem;
			height: 1.2rem;
		}

		.dr-lamp-glow {
			top: 1.9rem;
			width: 2rem;
			height: 1.7rem;
		}

		.dr-dresser {
			top: 5.6rem;
			right: 4%;
			width: 4rem;
			height: 2.5rem;
			padding: 0.18rem 0.26rem;
		}

		.dr-dresser i {
			height: 0.3rem;
		}

		.dr-mirror {
			top: 4.35rem;
			left: 53%;
			width: 2.3rem;
			height: 3.45rem;
			border-width: 0.22rem;
		}

		.dr-plant {
			top: 5.7rem;
			left: 63%;
			width: 2.2rem;
			height: 2.5rem;
		}

		.dr-leaf {
			width: 0.95rem;
			height: 0.5rem;
		}

		.dr-pot {
			width: 1.2rem;
			height: 1.05rem;
		}

		.dr-rug {
			top: 6.7rem;
			height: 1.3rem;
		}

		.dr-bunny {
			top: 3.65rem;
			left: 35%;
			width: 3.45rem;
			height: 3.45rem;
		}

		.dr-rail {
			margin-top: 7.45rem;
			padding: 0.92rem 0.3rem 0.32rem;
			border-radius: 0.95rem;
		}

		.dr-rail-bar {
			top: 0.34rem;
			height: 0.28rem;
		}

		.dr-option::before {
			top: -0.62rem;
			height: 0.62rem;
		}

		/* B */
		.pp-stage {
			padding: 0.36rem 0.42rem 0.7rem;
			min-height: 16.1rem;
		}

		.pp-roof {
			height: 2.4rem;
		}

		.pp-awning-top {
			height: 1.68rem;
			background: repeating-linear-gradient(90deg, #5aa9e6 0 1.5rem, #fff7ec 1.5rem 3rem);
		}

		.pp-scallops,
		.pp-scallops i {
			height: 0.72rem;
		}

		.pp-house {
			top: 3.7rem;
		}

		.pp-cloud-1 {
			top: 2.7rem;
			left: 14%;
			width: 2.7rem;
			height: 0.75rem;
		}

		.pp-cloud-2 {
			top: 3rem;
			right: 12%;
			width: 2rem;
			height: 0.58rem;
		}

		.pp-sign {
			top: 2.75rem;
			width: 4.35rem;
			height: 4.35rem;
		}

		.pp-sign-art {
			padding: 0.15rem;
			border-width: 0.24rem;
			border-radius: 0.9rem;
		}

		.pp-sign-ropes::before,
		.pp-sign-ropes::after {
			top: -0.55rem;
			height: 0.7rem;
		}

		.pp-chime {
			top: 2.45rem;
			left: 0.55rem;
			width: 1.45rem;
			height: 3.9rem;
		}

		.pp-chime i {
			width: 0.24rem;
		}

		.pp-chime i:nth-child(1) {
			left: 0.08rem;
			height: 2rem;
		}

		.pp-chime i:nth-child(2) {
			left: 0.58rem;
			top: 1.15rem;
			height: 1.6rem;
		}

		.pp-chime i:nth-child(3) {
			right: 0.08rem;
			top: 0.95rem;
			height: 2.15rem;
		}

		.pp-lantern {
			top: 3.45rem;
			right: 0.65rem;
			width: 2rem;
		}

		.pp-lantern-cap {
			width: 1.5rem;
			height: 0.56rem;
		}

		.pp-lantern-body {
			top: 0.48rem;
			width: 1.42rem;
			height: 1.68rem;
			border-width: 0.16rem;
		}

		.pp-bunny {
			top: 3.85rem;
			left: 2.25rem;
			width: 3.25rem;
			height: 3.25rem;
		}

		.pp-plant {
			top: 5.75rem;
			right: 3.4rem;
			width: 2.3rem;
			height: 2.7rem;
		}

		.pp-leaf {
			width: 1rem;
			height: 0.5rem;
		}

		.pp-pot {
			width: 1.25rem;
			height: 1.05rem;
		}

		.pp-mat {
			height: 0.8rem;
		}

		.pp-pegboard {
			margin-top: 7.55rem;
			padding: 0.86rem 0.3rem 0.32rem;
			border-radius: 0.95rem;
		}

		.pp-rail {
			top: 0.3rem;
			height: 0.28rem;
		}

		.pp-option::before {
			top: -0.76rem;
			height: 0.76rem;
		}

		/* C */
		.tb-stage {
			padding: 0.36rem 0.42rem 0.7rem;
			min-height: 16.1rem;
		}

		.tb-sun {
			top: 0.6rem;
			right: 0.9rem;
			width: 2rem;
			height: 2rem;
		}

		.tb-cloud-1 {
			top: 0.85rem;
			left: 30%;
			width: 2.8rem;
			height: 0.75rem;
		}

		.tb-cloud-2 {
			top: 1.65rem;
			left: 52%;
			width: 2rem;
			height: 0.58rem;
		}

		.tb-hill-1 {
			top: 2.15rem;
			height: 2.8rem;
		}

		.tb-hill-2 {
			top: 1.95rem;
			height: 3.1rem;
		}

		.tb-weather-badge {
			top: 0.55rem;
			left: 0.65rem;
			width: 4.2rem;
			height: 4.2rem;
			border-width: 0.26rem;
		}

		.tb-bunny {
			top: 4.15rem;
			left: 1.5rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.tb-pole {
			top: 2.75rem;
			height: 3.4rem;
		}

		.tb-flag {
			top: 2.85rem;
			width: 1.9rem;
			height: 1.3rem;
		}

		.tb-butterfly-1 {
			top: 2.75rem;
			left: 42%;
		}

		.tb-butterfly-2 {
			top: 1.45rem;
			left: 67%;
		}

		.tb-pack {
			margin-top: 7.55rem;
			padding: 0.92rem 0.3rem 0.35rem;
			border-radius: 1.05rem;
		}

		.tb-pack-handle {
			top: -0.75rem;
			width: 2.6rem;
			height: 0.9rem;
			border-width: 0.26rem;
		}

		.dw-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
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
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after {
			transition-duration: 0s !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.idle-bob-btn),
		.dr-curtain,
		.dr-lamp-glow,
		.dr-leaf,
		.pp-cloud,
		.pp-chime,
		.pp-lantern-body,
		.pp-leaf,
		.tb-sun,
		.tb-cloud,
		.tb-butterfly,
		.tb-flag,
		.dw-option.good,
		.dw-option.wrong,
		.dw-good-mark,
		.dw-burst,
		.dw-spark,
		.dr-bunny.hop,
		.pp-bunny.hop,
		.tb-bunny.hop,
		.dw-win-art,
		.dw-win-cue :global(svg) {
			animation: none !important;
		}

		.dw-burst {
			display: none !important;
		}

		.dw-option.good,
		.dw-option.wrong,
		.dr-bunny.hop,
		.pp-bunny.hop,
		.tb-bunny.hop {
			transform: none !important;
		}
	}
</style>
