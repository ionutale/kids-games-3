<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Weather redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared WeatherArt (4
	 * approved realistic weather.* stickers), BunnyFace (face.happy), FruitArt
	 * (apple + watermelon) and Confetti:
	 *   A Sky window (sw-) — cozy curtained window, weather word cards on the sill.
	 *   B Weather dial (wd-) — brass dial with the scene in the hub, wedges around it.
	 *   C Forecast shutters (fs-) — wooden forecast booth with shutter doors.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_WEATHERS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		weatherArtKey,
		weatherMessageKey,
		type PrototypeMechanic,
		type PrototypeMechanicKey,
		type WeatherDemoBoard
	} from '#lib/weather-prototype.js';
	import { WEATHER_ROUNDS, type WeatherId } from '#lib/weather.js';
	import { playSfx } from '#lib/sound.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import WeatherArt from '#lib/components/WeatherArt.svelte';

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
	const ROOF_STRIPES = Array.from({ length: 6 }, (_, i) => i);
	const CUE_ART = [
		...DEMO_WEATHERS.map((weather) => ({
			key: weatherArtKey(weather),
			kind: 'weather' as const,
			weather
		})),
		{ key: 'face.happy', kind: 'bunny' as const, weather: null },
		{ key: 'fruit.apple', kind: 'fruit' as const, fruit: 'apple' as const, weather: null },
		{
			key: 'fruit.watermelon',
			kind: 'fruit' as const,
			fruit: 'watermelon' as const,
			weather: null
		}
	];

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/weather', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<number | null>(null);
	let pickedWeather = $state<WeatherId | null>(null);
	let wrongIndex = $state<number | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	function labelFor(weather: WeatherId): string {
		return words(weatherMessageKey(weather));
	}

	const promptText = $derived(m.weather_prompt());
	const hintText = $derived(m.weather_hint());
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
	);

	/** Needle angle (degrees clockwise from up) aimed at the chosen wedge slot. */
	function wedgeAngle(index: number, count: number): number {
		if (count === 2) return [270, 90][index] ?? 0;
		if (count === 3) return [315, 45, 180][index] ?? 0;
		return [315, 45, 135, 225][index] ?? 0;
	}

	const needleAngle = $derived(
		correct && picked !== null ? wedgeAngle(picked, current.options.length) : 0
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
		picked = null;
		pickedWeather = null;
		wrongIndex = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: WeatherId, index: number): void {
		if (!alive || done || feedback !== null) return;
		picked = index;
		pickedWeather = value;
		if (value === current.answer) {
			wrongIndex = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				pickedWeather = null;
				wrongIndex = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			wrongIndex = index;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				pickedWeather = null;
				wrongIndex = null;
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
	function boardSummary(b: WeatherDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.weather} / ${b.options.length} options [${b.options.join(', ')}] · answer ${b.answer} → #${b.answerIndex + 1}`;
	}

	const statePanel = $derived.by(() => {
		const pickedLabel = picked !== null && pickedWeather !== null ? labelFor(pickedWeather) : '';
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			scene: done ? '—' : `${current.weather} · ${current.options.join('/')} → ${current.answer}`,
			completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
			choice:
				correct && picked !== null
					? `Picked ${pickedLabel} ✓`
					: wrongActive && picked !== null
						? `Picked ${pickedLabel} · not ${labelFor(current.answer)}`
						: '—',
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

{#snippet sparks(extra: string)}
	<span class="wx-burst {extra}-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="wx-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="wx-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="wx-win-art" aria-hidden="true">
			<span class="wx-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="wx-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="wx-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Weather redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Weather — mechanics</h1>
		<p>
			Learning goal: <strong>{m.weather_desc()}</strong> Existing shape: a weather scene from
			<code>WeatherArt</code> with the localized prompt <code>weather_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>) and hint <code>weather_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>). <code>WEATHER_LEVELS</code>
			sets <code>weathers</code>, <code>optionCount</code> and <code>tight</code>;
			<code>pickRounds</code>
			deals <code>WEATHER_ROUNDS</code> ({WEATHER_ROUNDS}) rounds whose <code>answer</code> matches
			the shown <code>weather</code> and whose <code>options</code> are the weather word choices.
			This round prototypes three genuinely different mechanics over the same four demo boards
			mirroring the level ladder (levels 1, 4, 7, 10) and validated against
			<code>WEATHER_LEVELS</code>/<code>pickRounds</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Sky window</strong>
			— a cozy room with a curtained window framing the scene, a wooden sill and the shared Bunny peeking
			in. Tap the weather word card on the sill: a honey ring closes round it, a honey check badge and
			localized word tag pop, the card hops, 6 sparks fly, the curtains sway and Bunny hops.
			<strong>B Weather dial</strong>
			— a round brass dial with the scene in its hub, a red needle and the weather words on wedges around
			it. Tap the matching wedge: the needle swings to it, the hub glows honey, then the honey ring, check
			badge, localized word tag, 6 sparks and Bunny hop follow.
			<strong>C Forecast shutters</strong>
			— a wooden forecast booth with the scene on its framed sign and shutter doors carrying each weather
			word. Tap the right shutter: its slats roll open, the sign tilts, then the honey ring, star badge,
			localized word tag, 6 sparks and Bunny hop follow. Every right answer gives localized
			<code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>),
			<code>playSfx('correct')</code>, 6 sparks and a 1040 ms honey-pip hold with {TOTAL_HONEY_PIPS} honey
			pips (the hold pip waits empty at the tap, fills at 140 ms, then the board advances when the hold
			ends); every wrong answer gives localized <code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock on the
			options (no fail state, misses counted). The 4th-board win card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon stickers in a dashed frame, 3 stars
			and Play again. Shared art only: <code>WeatherArt</code> (the 4 approved realistic
			<code>weather.*</code> stickers), <code>BunnyFace</code> (<code>face.happy</code>),
			<code>FruitArt</code>
			(apple + watermelon) and <code>Confetti</code> — existing shared components and art keys, no new
			art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Weather mechanics">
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
				<h2 class="proto-title">{m.weather_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips wx-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip wx-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="wx-prompt">
					<span class="wx-ask">{promptText}</span>
				</p>
				<p class="wx-hint">{hintText}</p>
				<p class="wx-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Sky window ─────────────────────────────────────────── -->
				<div
					class="weather-stage sw-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-weather={current.weather}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<span class="sw-sunbeam" class:glow={correct} aria-hidden="true"></span>
						<div class="sw-frame">
							<div class="sw-window">
								<div class="sw-view">
									<WeatherArt weather={current.weather} label={labelFor(current.weather)} />
								</div>
								<span class="sw-pane sw-pane-v" aria-hidden="true"></span>
								<span class="sw-pane sw-pane-h" aria-hidden="true"></span>
							</div>
							<span class="sw-curtain sw-curtain-l" class:sway={correct} aria-hidden="true"></span>
							<span class="sw-curtain sw-curtain-r" class:sway={correct} aria-hidden="true"></span>
						</div>
						<div class="sw-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<span class="sw-sill" aria-hidden="true"></span>
						<div
							class="sw-cards"
							role="group"
							aria-label={promptText}
							style={`--n:${current.options.length}`}
						>
							{#each current.options as option, index (option)}
								{@const chosen = correct && index === current.answerIndex}
								<button
									type="button"
									class="wx-opt sw-opt"
									class:good={chosen}
									class:wrong={wrongActive && index === wrongIndex}
									data-index={index}
									data-weather={option}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option, index)}
								>
									<span class="sw-opt-dot" aria-hidden="true"></span>
									<span class="sw-opt-word">{labelFor(option)}</span>
									{#if chosen}
										<span class="wx-mark sw-mark" aria-hidden="true">✓</span>
										<span class="wx-label sw-tag" aria-hidden="true">{labelFor(option)}</span>
										{@render sparks('sw')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Weather dial ───────────────────────────────────────── -->
				<div
					class="weather-stage wd-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-weather={current.weather}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<span class="wd-aura" class:lit={correct} aria-hidden="true"></span>
						<div class="wd-dial" class:aimed={correct} style={`--needle:${needleAngle}deg`}>
							<span class="wd-rim" aria-hidden="true"></span>
							<div class="wd-hub" class:glow={correct}>
								<div class="wd-art">
									<WeatherArt weather={current.weather} label={labelFor(current.weather)} />
								</div>
								<span class="wd-needle" aria-hidden="true"></span>
								<span class="wd-pin" aria-hidden="true"></span>
							</div>
							<div
								class="wd-wedges"
								role="group"
								aria-label={promptText}
								data-count={current.options.length}
							>
								{#each current.options as option, index (option)}
									{@const chosen = correct && index === current.answerIndex}
									<button
										type="button"
										class="wx-opt wd-opt"
										class:good={chosen}
										class:wrong={wrongActive && index === wrongIndex}
										data-index={index}
										data-slot={index}
										data-weather={option}
										disabled={feedback !== null}
										aria-label={labelFor(option)}
										onclick={() => answer(option, index)}
									>
										<span class="wd-opt-word">{labelFor(option)}</span>
										{#if chosen}
											<span class="wx-mark wd-mark" aria-hidden="true">✓</span>
											<span class="wx-label wd-tag" aria-hidden="true">{labelFor(option)}</span>
											{@render sparks('wd')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
						<div class="wd-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Forecast shutters ─────────────────────────────────── -->
				<div
					class="weather-stage fs-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-weather={current.weather}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<span class="fs-leaf fs-leaf-1" aria-hidden="true"></span>
						<span class="fs-leaf fs-leaf-2" aria-hidden="true"></span>
						<span class="fs-sun" aria-hidden="true"></span>
						<div class="fs-booth">
							<span class="fs-roof" aria-hidden="true">
								{#each ROOF_STRIPES as stripe (stripe)}
									<i></i>
								{/each}
							</span>
							<div class="fs-body">
								<div class="fs-sign" class:open={correct}>
									<div class="fs-scene">
										<WeatherArt weather={current.weather} label={labelFor(current.weather)} />
									</div>
									<span class="fs-nail fs-nail-l" aria-hidden="true"></span>
									<span class="fs-nail fs-nail-r" aria-hidden="true"></span>
								</div>
								<div
									class="fs-shutters"
									role="group"
									aria-label={promptText}
									style={`--n:${current.options.length}`}
								>
									{#each current.options as option, index (option)}
										{@const chosen = correct && index === current.answerIndex}
										<button
											type="button"
											class="wx-opt fs-opt"
											class:good={chosen}
											class:wrong={wrongActive && index === wrongIndex}
											data-index={index}
											data-weather={option}
											disabled={feedback !== null}
											aria-label={labelFor(option)}
											onclick={() => answer(option, index)}
										>
											<span class="fs-frame" aria-hidden="true">
												<span class="fs-slat fs-slat-1"></span>
												<span class="fs-slat fs-slat-2"></span>
												<span class="fs-slat fs-slat-3"></span>
											</span>
											<span class="fs-word">{labelFor(option)}</span>
											{#if chosen}
												<span class="wx-mark fs-mark" aria-hidden="true">★</span>
												<span class="wx-label fs-tag" aria-hidden="true">{labelFor(option)}</span>
												{@render sparks('fs')}
											{/if}
										</button>
									{/each}
								</div>
							</div>
							<div class="fs-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback wx-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Weather">
		<h2>
			Shared art reused
			<small>
				4 approved realistic <code>weather.*</code> stickers fill every scene through
				<code>WeatherArt</code>; the shared <code>BunnyFace</code> (<code>face.happy</code>) hops on
				a right answer and <code>FruitArt</code>
				(<code>fruit.apple</code> + <code>fruit.watermelon</code>) fills the dashed win frame — no
				new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each CUE_ART as cue (cue.key)}
				<figure class="cue-item" data-art={cue.key} data-kind={cue.kind}>
					<span class="cue-art">
						{#if cue.kind === 'weather' && cue.weather}
							<WeatherArt weather={cue.weather} />
						{:else if cue.kind === 'bunny'}
							<BunnyFace emotion="happy" i={0} />
						{:else if cue.kind === 'fruit' && cue.fruit}
							<FruitArt fruit={cue.fruit} i={0} />
						{/if}
					</span>
					<figcaption>
						<code>{cue.key}</code><small class="cue-shared">shared</small>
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

	.back-link {
		margin: 0.7rem 0 0 0.75rem;
	}

	.proto-banner {
		margin: 1rem 0 0.85rem;
		padding: 1.1rem 1.35rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #eef8ff);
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

	/* ── Shared weather mechanics ──────────────────────────────────────────── */
	.wx-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.wx-pips .wx-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.wx-pips .wx-pip.full {
		transform: scale(1.12);
	}

	.wx-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.wx-ask {
		color: #b4651a;
	}

	.wx-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.wx-helper {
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

	.wx-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.wx-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	.wx-feedback {
		margin-bottom: 0.1rem;
	}

	.weather-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.weather-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #eef8ff);
		padding: 0.35rem;
	}

	.wx-opt {
		position: relative;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
	}

	.wx-opt:disabled {
		cursor: default;
	}

	.wx-opt.good {
		z-index: 8;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: wx-opt-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.wx-opt.wrong {
		z-index: 8;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: wx-wobble 420ms ease-in-out 1 both;
	}

	@keyframes wx-opt-hop {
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

	@keyframes wx-wobble {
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

	.wx-mark {
		position: absolute;
		top: -0.5rem;
		right: -0.35rem;
		z-index: 9;
		display: grid;
		place-items: center;
		min-width: 1.5rem;
		height: 1.5rem;
		padding: 0 0.28rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.92rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.18rem 0.4rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: wx-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.wx-label {
		position: absolute;
		left: 50%;
		top: calc(100% + 0.16rem);
		--lx: -50%;
		transform: translateX(var(--lx));
		z-index: 9;
		padding: 0.14rem 0.48rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.66rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.18rem 0.4rem rgba(140, 90, 20, 0.22);
		pointer-events: none;
		animation: wx-label-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes wx-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes wx-label-pop {
		from {
			opacity: 0;
			transform: translateX(var(--lx)) translateY(0.3rem) scale(0.65);
		}
		to {
			opacity: 1;
			transform: translateX(var(--lx)) translateY(0) scale(1);
		}
	}

	.wx-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 9;
		pointer-events: none;
	}

	.wx-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: wx-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.wx-spark:nth-child(2n) {
		background: #ffd166;
	}

	.wx-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes wx-spark-fly {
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

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.sw-bunny,
	.wd-bunny,
	.fs-bunny {
		position: absolute;
		z-index: 6;
		pointer-events: none;
	}

	.sw-bunny :global(svg),
	.wd-bunny :global(svg),
	.fs-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sw-bunny.hop,
	.wd-bunny.hop,
	.fs-bunny.hop {
		animation: wx-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes wx-bunny-hop {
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

	/* ── A — Sky window (sw-) ──────────────────────────────────────────────── */
	.sw-stage {
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.3) 0 0.55rem,
				transparent 0.55rem 1.7rem
			),
			linear-gradient(180deg, #f8e6ca 0%, #f3d9b7 55%, #e9c79c 100%);
		padding: 0.6rem 0.6rem 1.65rem;
	}

	.sw-sunbeam {
		position: absolute;
		top: -1.5rem;
		right: -2.5rem;
		width: 14rem;
		height: 20rem;
		z-index: 0;
		background: linear-gradient(
			115deg,
			transparent 20%,
			rgba(255, 246, 205, 0.55) 42%,
			rgba(255, 246, 205, 0.18) 58%,
			transparent 76%
		);
		pointer-events: none;
		animation: sw-sunbeam-drift 6.5s ease-in-out infinite alternate;
	}

	.sw-sunbeam.glow {
		background: linear-gradient(
			115deg,
			transparent 14%,
			rgba(255, 236, 160, 0.85) 42%,
			rgba(255, 236, 160, 0.3) 60%,
			transparent 78%
		);
	}

	@keyframes sw-sunbeam-drift {
		from {
			transform: translateX(-0.8rem) rotate(-3deg);
			opacity: 0.75;
		}
		to {
			transform: translateX(0.7rem) rotate(2deg);
			opacity: 1;
		}
	}

	.sw-frame {
		position: relative;
		z-index: 4;
		width: min(100%, 22rem);
		margin: 0.55rem auto 0;
	}

	.sw-window {
		position: relative;
		width: 74%;
		aspect-ratio: 1;
		margin: 0 auto;
		border-radius: 8rem 8rem 1rem 1rem;
		border: 0.48rem solid #b9793f;
		background: #d6efff;
		overflow: hidden;
		box-shadow:
			0 0.42rem 0 #8f5b28,
			0 0.6rem 1rem rgba(120, 80, 35, 0.22);
	}

	.sw-view {
		position: absolute;
		inset: 0;
	}

	.sw-view :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sw-pane {
		position: absolute;
		z-index: 3;
		background: #b9793f;
		box-shadow: 0 0 0 1px rgba(255, 240, 214, 0.35);
		pointer-events: none;
	}

	.sw-pane-v {
		top: 0;
		bottom: 0;
		left: 50%;
		width: 0.3rem;
		transform: translateX(-50%);
	}

	.sw-pane-h {
		left: 0;
		right: 0;
		top: 50%;
		height: 0.3rem;
		transform: translateY(-50%);
	}

	.sw-curtain {
		position: absolute;
		top: -0.1rem;
		width: 3.1rem;
		height: 66%;
		z-index: 5;
		border-radius: 0.45rem 0.45rem 1.5rem 1.5rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.5rem, #ffd9c9 0.5rem 1rem);
		box-shadow: 0 0.25rem 0.45rem rgba(120, 60, 30, 0.24);
		pointer-events: none;
		transform-origin: 50% 0;
		animation: sw-curtain-idle 4.6s ease-in-out infinite;
	}

	.sw-curtain-l {
		left: 0;
	}

	.sw-curtain-r {
		right: 0;
		animation-delay: -2.1s;
	}

	.sw-curtain.sway {
		animation: sw-curtain-sway 720ms ease-in-out both;
	}

	@keyframes sw-curtain-idle {
		0%,
		100% {
			transform: rotate(-1.2deg);
		}
		50% {
			transform: rotate(1.4deg);
		}
	}

	@keyframes sw-curtain-sway {
		0%,
		100% {
			transform: rotate(0deg) scaleX(1);
		}
		35% {
			transform: rotate(-4deg) scaleX(0.86);
		}
		70% {
			transform: rotate(3deg) scaleX(0.92);
		}
	}

	.sw-bunny {
		top: 0.3rem;
		left: 0.55rem;
		width: 3.6rem;
		height: 3.6rem;
	}

	.sw-sill {
		position: relative;
		z-index: 5;
		display: block;
		width: min(100%, 32rem);
		height: 0.72rem;
		margin: 0.55rem auto 0.25rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow:
			0 0.2rem 0 #8a5726,
			0 0.35rem 0.5rem rgba(90, 55, 20, 0.2);
		pointer-events: none;
	}

	.sw-cards {
		position: relative;
		z-index: 6;
		display: grid;
		grid-template-columns: repeat(var(--n, 4), minmax(0, 1fr));
		gap: 0.5rem;
		max-width: 32rem;
		margin: 0 auto;
	}

	.sw-opt {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.22rem;
		min-height: 3.35rem;
		padding: 0.42rem 0.3rem;
		border-radius: 1rem;
		border: 2px solid #e2c49a;
		background: linear-gradient(180deg, #fffdf7, #fdf1dc);
		box-shadow:
			0 0.25rem 0 #d8b483,
			0 0.35rem 0.55rem rgba(120, 80, 35, 0.16);
		color: #5a3a22;
		font-weight: 800;
		font-size: clamp(0.84rem, 2.5vw, 1.05rem);
		line-height: 1.1;
	}

	.sw-opt:hover:not(:disabled) {
		transform: translateY(-2px);
		border-color: #f5a623;
	}

	.sw-opt-dot {
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.55);
		flex: none;
	}

	.sw-opt[data-weather='sunny'] .sw-opt-dot {
		background: #f5a623;
	}

	.sw-opt[data-weather='cloudy'] .sw-opt-dot {
		background: #9bb0c4;
	}

	.sw-opt[data-weather='rainy'] .sw-opt-dot {
		background: #5aa9e6;
	}

	.sw-opt[data-weather='snowy'] .sw-opt-dot {
		background: #eef6ff;
		box-shadow: 0 0 0 1px #b9d3e8;
	}

	.sw-opt.good {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffaf0, #ffe9bd);
	}

	.sw-opt-word {
		display: block;
		max-width: 100%;
		overflow-wrap: anywhere;
	}

	/* ── B — Weather dial (wd-) ────────────────────────────────────────────── */
	.wd-stage {
		background: radial-gradient(circle at 50% 42%, #f2fbfa 0%, #d6efee 44%, #b9e0e0 100%);
		padding: 0.7rem 0.6rem 1.65rem;
	}

	.wd-aura {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 74%;
		aspect-ratio: 1;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(circle, rgba(245, 166, 35, 0.2), transparent 62%);
		pointer-events: none;
		animation: wd-aura-pulse 3.8s ease-in-out infinite;
	}

	.wd-aura.lit {
		background: radial-gradient(circle, rgba(245, 166, 35, 0.5), transparent 64%);
	}

	@keyframes wd-aura-pulse {
		0%,
		100% {
			opacity: 0.7;
			transform: translate(-50%, -50%) scale(0.97);
		}
		50% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1.03);
		}
	}

	.wd-dial {
		position: relative;
		z-index: 2;
		width: min(100%, 24rem);
		aspect-ratio: 1;
		margin: 0 auto;
	}

	.wd-rim {
		position: absolute;
		inset: 4%;
		z-index: 1;
		border-radius: 50%;
		border: 0.42rem solid #2f7f8a;
		background: radial-gradient(
			circle at 50% 50%,
			transparent 0 66%,
			rgba(255, 255, 255, 0.5) 66.5% 71%,
			transparent 71.5%
		);
		box-shadow:
			inset 0 0 0 0.24rem rgba(255, 255, 255, 0.55),
			0 0.4rem 0.8rem rgba(30, 90, 100, 0.18);
		pointer-events: none;
	}

	.wd-rim::before {
		content: '';
		position: absolute;
		inset: -0.46rem;
		border-radius: 50%;
		border: 0.42rem dashed rgba(47, 127, 138, 0.42);
		pointer-events: none;
	}

	.wd-hub {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 42%;
		aspect-ratio: 1;
		transform: translate(-50%, -50%);
		z-index: 3;
		border-radius: 50%;
		border: 0.36rem solid #c58a4d;
		background: #d6efff;
		overflow: hidden;
		box-shadow:
			0 0 0 0.14rem #fff8ec,
			0 0.35rem 0.7rem rgba(70, 50, 25, 0.24);
		transition: box-shadow 200ms ease;
	}

	.wd-hub.glow {
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.5rem rgba(245, 166, 35, 0.35),
			0 0 1.4rem 0.4rem rgba(245, 166, 35, 0.55);
	}

	.wd-art {
		position: absolute;
		inset: 0;
	}

	.wd-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.wd-needle {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.34rem;
		height: 45%;
		z-index: 3;
		border-radius: 999px;
		background: linear-gradient(180deg, #e4574f, #b93a34);
		box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.78);
		transform-origin: 50% 100%;
		transform: translate(-50%, -100%) rotate(0deg);
		pointer-events: none;
		animation: wd-needle-idle 3.8s ease-in-out infinite;
	}

	.wd-dial.aimed .wd-needle {
		animation: none;
		transform: translate(-50%, -100%) rotate(var(--needle, 0deg));
		transition: transform 560ms cubic-bezier(0.3, 1.35, 0.5, 1);
	}

	@keyframes wd-needle-idle {
		0%,
		100% {
			transform: translate(-50%, -100%) rotate(-7deg);
		}
		50% {
			transform: translate(-50%, -100%) rotate(7deg);
		}
	}

	.wd-pin {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 1rem;
		height: 1rem;
		z-index: 4;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: #f5a623;
		border: 0.18rem solid #fffdf7;
		box-shadow: 0 0.12rem 0.25rem rgba(90, 55, 20, 0.3);
		pointer-events: none;
	}

	.wd-wedges {
		position: absolute;
		inset: 0;
		z-index: 5;
	}

	.wd-opt {
		position: absolute;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.28rem;
		min-width: 4.3rem;
		min-height: 3rem;
		max-width: 42%;
		padding: 0.38rem 0.72rem;
		border-radius: 999px;
		border: 2px solid #7fb7bd;
		background: linear-gradient(180deg, #fffdf7, #e8f5f4);
		box-shadow:
			0 0.25rem 0 #9cc9cd,
			0 0.35rem 0.55rem rgba(30, 90, 100, 0.16);
		color: #1f5f68;
		font-weight: 800;
		font-size: clamp(0.84rem, 2.5vw, 1.02rem);
		line-height: 1.1;
		white-space: nowrap;
	}

	.wd-opt:hover:not(:disabled) {
		border-color: #f5a623;
	}

	.wd-wedges[data-count='2'] .wd-opt[data-slot='0'] {
		left: 0;
		top: 50%;
		margin-top: -1.5rem;
	}

	.wd-wedges[data-count='2'] .wd-opt[data-slot='1'] {
		right: 0;
		top: 50%;
		margin-top: -1.5rem;
	}

	.wd-wedges[data-count='3'] .wd-opt[data-slot='0'] {
		left: 2%;
		top: 2%;
	}

	.wd-wedges[data-count='3'] .wd-opt[data-slot='1'] {
		right: 2%;
		top: 2%;
	}

	.wd-wedges[data-count='3'] .wd-opt[data-slot='2'] {
		left: 0;
		right: 0;
		bottom: 1%;
		width: fit-content;
		margin-inline: auto;
	}

	.wd-wedges[data-count='4'] .wd-opt[data-slot='0'] {
		left: 1%;
		top: 1%;
	}

	.wd-wedges[data-count='4'] .wd-opt[data-slot='1'] {
		right: 1%;
		top: 1%;
	}

	.wd-wedges[data-count='4'] .wd-opt[data-slot='2'] {
		right: 1%;
		bottom: 1%;
	}

	.wd-wedges[data-count='4'] .wd-opt[data-slot='3'] {
		left: 1%;
		bottom: 1%;
	}

	.wd-opt-word {
		display: block;
	}

	.wd-opt.good {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffaf0, #ffe9bd);
		color: #8f4d12;
	}

	.wd-bunny {
		top: 0.3rem;
		left: 0.45rem;
		width: 3.4rem;
		height: 3.4rem;
	}

	/* ── C — Forecast shutters (fs-) ───────────────────────────────────────── */
	.fs-stage {
		background: linear-gradient(180deg, #e3f4ff 0%, #eefaff 24%, #dbf2cd 52%, #c2e5ad 100%);
		padding: 0.65rem 0.55rem 1.65rem;
	}

	.fs-sun {
		position: absolute;
		top: 0.8rem;
		right: 1.2rem;
		width: 2.4rem;
		height: 2.4rem;
		z-index: 0;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.6);
		pointer-events: none;
		animation: wx-sun-pulse 3.8s ease-in-out infinite;
	}

	@keyframes wx-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.92;
		}
		50% {
			transform: scale(1.08);
			opacity: 1;
		}
	}

	.fs-leaf {
		position: absolute;
		z-index: 1;
		width: 1.25rem;
		height: 0.7rem;
		border-radius: 999px 0 999px 0;
		background: #5da85f;
		transform-origin: left center;
		pointer-events: none;
		animation: fs-leaf-sway 3.2s ease-in-out infinite;
	}

	.fs-leaf-1 {
		top: 0.55rem;
		left: 0.7rem;
	}

	.fs-leaf-2 {
		top: 1.25rem;
		left: 1.35rem;
		background: #6bb86c;
		animation-delay: -1.1s;
		transform: rotate(28deg);
	}

	@keyframes fs-leaf-sway {
		0%,
		100% {
			margin-top: 0;
		}
		50% {
			margin-top: -0.22rem;
		}
	}

	.fs-booth {
		position: relative;
		z-index: 2;
		max-width: 31rem;
		margin: 0.1rem auto 0;
	}

	.fs-roof {
		position: relative;
		z-index: 2;
		display: flex;
		height: 1rem;
		margin: 0 0.5rem -0.15rem;
		border-radius: 999px 999px 0.35rem 0.35rem;
		overflow: hidden;
		box-shadow: 0 0.16rem 0 #b93a34;
	}

	.fs-roof i {
		flex: 1;
		background: #e4574f;
	}

	.fs-roof i:nth-child(2n) {
		background: #fff7ec;
	}

	.fs-body {
		position: relative;
		padding: 0.85rem 0.8rem 1rem;
		border-radius: 0.95rem 0.95rem 1.3rem 1.3rem;
		border: 2px solid #d3aa72;
		background:
			repeating-linear-gradient(0deg, rgba(160, 110, 60, 0.12) 0 2px, transparent 2px 9px),
			linear-gradient(180deg, #f3d8ae, #e6c08a);
		box-shadow:
			0 0.38rem 0 #c39a62,
			0 0.55rem 1rem rgba(110, 75, 35, 0.2);
	}

	.fs-sign {
		position: relative;
		width: min(54%, 11.5rem);
		margin: 0 auto;
		padding: 0.36rem;
		border-radius: 0.95rem;
		border: 0.3rem solid #b9793f;
		background: #fff8ec;
		box-shadow:
			0 0.25rem 0 #8f5b28,
			0 0.35rem 0.6rem rgba(90, 55, 20, 0.2);
		transition: transform 380ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.fs-sign.open {
		transform: rotate(-2deg) scale(1.03);
	}

	.fs-scene {
		position: relative;
		width: 100%;
		aspect-ratio: 1;
		border-radius: 0.6rem;
		overflow: hidden;
		background: #d6efff;
		box-shadow: inset 0 0 0 2px rgba(185, 121, 63, 0.25);
	}

	.fs-scene :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fs-nail {
		position: absolute;
		top: 0.32rem;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #b9793f;
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.4);
		pointer-events: none;
	}

	.fs-nail-l {
		left: 0.32rem;
	}

	.fs-nail-r {
		right: 0.32rem;
	}

	.fs-shutters {
		display: grid;
		grid-template-columns: repeat(var(--n, 4), minmax(0, 1fr));
		gap: 0.45rem;
		margin-top: 0.75rem;
	}

	.fs-opt {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 4.1rem;
		padding: 0.3rem;
		border-radius: 0.8rem;
		border: 2px solid #b9793f;
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.2) 0 3px, transparent 3px 9px),
			linear-gradient(180deg, #e2bf8c 0%, #cf9f64 52%, #b98a52 100%);
		box-shadow:
			inset 0 0.14rem 0.22rem rgba(255, 244, 225, 0.55),
			0 0.24rem 0 #8f5b28,
			0 0.35rem 0.5rem rgba(80, 45, 15, 0.2);
	}

	.fs-opt:hover:not(:disabled) {
		border-color: #f5a623;
	}

	.fs-frame {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.fs-slat {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		height: 0.2rem;
		border-radius: 999px;
		background: rgba(110, 65, 25, 0.35);
		transform-origin: left center;
		transition:
			transform 220ms ease,
			opacity 220ms ease;
	}

	.fs-slat-1 {
		top: 0.32rem;
	}

	.fs-slat-2 {
		top: 0.62rem;
	}

	.fs-slat-3 {
		top: 0.92rem;
	}

	.fs-opt.good {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff3d6, #ffd98a 55%, #f5a623);
	}

	.fs-opt.good .fs-slat-1 {
		animation: fs-slat-open 520ms ease both;
	}

	.fs-opt.good .fs-slat-2 {
		animation: fs-slat-open 520ms 60ms ease both;
	}

	.fs-opt.good .fs-slat-3 {
		animation: fs-slat-open 520ms 120ms ease both;
	}

	@keyframes fs-slat-open {
		0% {
			transform: translateY(0) rotate(0);
			opacity: 0.9;
		}
		55% {
			transform: translateY(-0.28rem) rotate(-6deg);
			opacity: 0.55;
		}
		100% {
			transform: translateY(-0.5rem) rotate(-12deg);
			opacity: 0.16;
		}
	}

	.fs-word {
		position: relative;
		z-index: 2;
		display: block;
		max-width: 100%;
		padding: 0.14rem 0.4rem;
		border-radius: 0.55rem;
		background: #fff9ee;
		box-shadow: 0 0.12rem 0 rgba(120, 80, 35, 0.25);
		color: #5a3a22;
		font-weight: 800;
		font-size: clamp(0.82rem, 2.5vw, 1.02rem);
		line-height: 1.15;
		overflow-wrap: anywhere;
	}

	.fs-opt.good .fs-word {
		background: #fffdf7;
		color: #8f4d12;
	}

	.fs-bunny {
		top: 0.3rem;
		right: 0.15rem;
		width: 3.2rem;
		height: 3.2rem;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.wx-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.wx-win-art {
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

	.wx-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.wx-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.wx-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.wx-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.wx-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.wx-done p {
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
		grid-template-columns: repeat(7, minmax(0, 1fr));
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
		background: #eef8ff;
		border: 1px solid #d6e8f2;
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

	.cue-item[data-kind='bunny'] .cue-art,
	.cue-item[data-kind='fruit'] .cue-art {
		background: #fff7e8;
		border-color: #efdcc0;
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

	@media (max-width: 40rem) {
		.proto-shell {
			padding-left: 0.45rem;
			padding-right: 0.45rem;
		}

		.back-link {
			margin-left: 0.45rem;
		}
	}

	@media (max-width: 34rem) {
		.proto-banner {
			padding: 0.85rem 0.9rem;
		}

		.proto-banner h1 {
			font-size: 1.4rem;
		}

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
			padding: 0.95rem 0.7rem 0.85rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.wx-prompt {
			font-size: 1.32rem;
		}

		.wx-helper {
			font-size: 0.84rem;
		}

		.weather-stage {
			border-radius: 1.15rem;
		}

		.wx-label {
			font-size: 0.6rem;
			padding: 0.12rem 0.36rem;
		}

		.wx-mark {
			min-width: 1.4rem;
			height: 1.4rem;
			font-size: 0.82rem;
		}

		.sw-stage {
			padding: 0.5rem 0.45rem 1.55rem;
		}

		.sw-bunny {
			top: 0.2rem;
			left: 0.4rem;
			width: 3rem;
			height: 3rem;
		}

		.sw-curtain {
			width: 2.4rem;
		}

		.sw-sill {
			height: 0.6rem;
			margin-top: 0.45rem;
			margin-bottom: 0.22rem;
		}

		.sw-cards {
			gap: 0.35rem;
		}

		.sw-opt {
			min-height: 3.15rem;
			padding: 0.34rem 0.2rem;
			border-radius: 0.85rem;
			font-size: 0.82rem;
		}

		.wd-stage {
			padding: 0.55rem 0.45rem 1.55rem;
		}

		.wd-bunny {
			top: 0.25rem;
			left: 0.35rem;
			width: 2.9rem;
			height: 2.9rem;
		}

		.wd-opt {
			min-height: 2.85rem;
			padding: 0.32rem 0.56rem;
			font-size: 0.82rem;
		}

		.wd-wedges[data-count='2'] .wd-opt[data-slot='0'],
		.wd-wedges[data-count='2'] .wd-opt[data-slot='1'] {
			margin-top: -1.42rem;
		}

		.fs-stage {
			padding: 0.55rem 0.45rem 1.55rem;
		}

		.fs-sun {
			top: 0.65rem;
			right: 0.85rem;
			width: 1.9rem;
			height: 1.9rem;
		}

		.fs-body {
			padding: 0.7rem 0.55rem 0.85rem;
		}

		.fs-sign {
			width: min(56%, 9.8rem);
			padding: 0.3rem;
		}

		.fs-shutters {
			gap: 0.35rem;
			margin-top: 0.65rem;
		}

		.fs-opt {
			min-height: 4rem;
			padding: 0.26rem 0.18rem;
			border-radius: 0.7rem;
		}

		.fs-word {
			padding: 0.12rem 0.28rem;
			font-size: 0.8rem;
		}

		.fs-bunny {
			top: 0.25rem;
			right: 0.2rem;
			width: 2.8rem;
			height: 2.8rem;
		}

		.wx-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.wx-done h2 {
			font-size: 1.35rem;
		}

		.cue-grid {
			grid-template-columns: repeat(4, minmax(0, 1fr));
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
		.sw-sunbeam,
		.sw-curtain,
		.sw-curtain.sway,
		.sw-bunny.hop,
		.wd-aura,
		.wd-needle,
		.wd-dial.aimed .wd-needle,
		.wd-bunny.hop,
		.fs-sun,
		.fs-leaf,
		.fs-slat,
		.fs-opt.good .fs-slat,
		.fs-sign,
		.fs-bunny.hop,
		.wx-opt.good,
		.wx-opt.wrong,
		.wx-mark,
		.wx-label,
		.wx-burst,
		.wx-spark,
		.wx-win-art,
		.wx-win-cue :global(svg) {
			animation: none !important;
		}

		.wx-burst {
			display: none !important;
		}

		.wx-opt.good,
		.wx-opt.wrong,
		.sw-bunny.hop,
		.wd-bunny.hop,
		.fs-bunny.hop {
			transform: none !important;
		}
	}
</style>
