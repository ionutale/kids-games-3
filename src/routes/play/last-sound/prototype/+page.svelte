<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Last sound redesign, round 1 (mechanics).
	 *
	 * Three genuinely different interaction mechanics over the same four demo
	 * boards (levels 1, 4, 7, 10), all reusing the existing shared art:
	 *   A. Sound garden (sg-) — sunny garden with the bunny gardener + watering
	 *      can; picture on a wooden plant sign; big flowers carry the sound
	 *      letters. Right flower blooms green, a honey arc links its letter to
	 *      the picture, watering sparkle + 6 sparks + bunny hop; wrong flower
	 *      wobbles coral + 900 ms lock.
	 *   B. Bunny's sound baskets (sb-) — sunny market/porch with the bunny
	 *      shopkeeper; picture in a wooden crate on an easel; wicker baskets
	 *      labelled with the sound letters. Right basket: the picture hops in,
	 *      green ring + letter badge, 6 sparks, bunny hop; wrong basket wobbles
	 *      coral + lock.
	 *   C. Sound-bot scanner (ss-) — toy factory with a boxy CSS robot (screen
	 *      face, antenna, arms), conveyor belt carrying the picture, big sound
	 *      buttons on the control panel. Right button: scanner beam sweeps the
	 *      picture, robot screen shows the sound letter + word in green, arms
	 *      raise, 6 sparks; wrong button coral + bot shake + lock.
	 * Never merged.
	 */
	import { onDestroy, tick } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		equationFor,
		fruitArtKey,
		isMechanicKey,
		mechanicConfig,
		pictureWordFor,
		type LastSoundDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/last-sound-prototype.js';
	import FirstSoundArt from '#lib/components/FirstSoundArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import Confetti from '#lib/components/Confetti.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const range = (n: number) => Array.from({ length: n }, (_, i) => i);

	const variant = page.url.searchParams.get('variant');
	let mechanic = $state<PrototypeMechanicKey>(isMechanicKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(mechanic));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/last-sound', { locale }));
	const boardSummary = DEMO_BOARDS.map(
		(b) => `Board ${b.id} ${b.label}: ${b.word} → ${b.answer} (${b.options.join(', ')})`
	).join('; ');

	// ── Shared round state ──────────────────────────────────────────────────
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<string | null>(null);
	let misses = $state(0);

	const current = $derived<LastSoundDemoBoard>(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const statePanel = $derived.by(() => ({
		board: `${done ? TOTAL_DEMO_BOARDS : board + 1} / ${TOTAL_DEMO_BOARDS}`,
		equation: done ? '—' : equationFor(current.word),
		progressLabel: 'Heard',
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			done || picked === null
				? '—'
				: correct
					? `Picked ${picked} ✓`
					: `Picked ${picked} · not the ending sound`,
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));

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

	// ── Sound garden arc measurement ────────────────────────────────────────
	let stageEl = $state<HTMLElement | null>(null);
	let pictureEl = $state<HTMLElement | null>(null);
	let arcPath = $state('');

	function measureArc(): void {
		if (mechanic !== 'A' || !correct || !stageEl || !pictureEl) {
			arcPath = '';
			return;
		}
		const optionEl = stageEl.querySelector<HTMLElement>(
			`.ls-option[data-option="${current.answer}"]`
		);
		if (!optionEl) {
			arcPath = '';
			return;
		}
		const stage = stageEl.getBoundingClientRect();
		const flower = optionEl.getBoundingClientRect();
		const picture = pictureEl.getBoundingClientRect();
		if (!stage.width || !stage.height) return;
		const fx = ((flower.left + flower.width / 2 - stage.left) / stage.width) * 100;
		const fy = ((flower.top - stage.top + flower.height * 0.2) / stage.height) * 100;
		const px = ((picture.left + picture.width / 2 - stage.left) / stage.width) * 100;
		const py = ((picture.bottom - stage.top) / stage.height) * 100;
		const cx = (fx + px) / 2;
		const cy = Math.max(4, Math.min(fy, py) - 16);
		arcPath = `M ${fx.toFixed(2)} ${fy.toFixed(2)} Q ${cx.toFixed(2)} ${cy.toFixed(2)} ${px.toFixed(2)} ${py.toFixed(2)}`;
	}

	function onResize(): void {
		if (mechanic === 'A' && correct) measureArc();
	}

	// ── Round flow ──────────────────────────────────────────────────────────
	function start(): void {
		timers.clear();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		misses = 0;
		arcPath = '';
	}

	function attempt(option: string): void {
		if (!alive || done || feedback !== null) return;
		picked = option;
		if (option === current.answer) {
			feedback = 'correct';
			if (mechanic === 'A') {
				void tick().then(() => {
					if (alive && feedback === 'correct') measureArc();
				});
			}
			timers.later(ADVANCE_MS, () => {
				pips = pips.map((filled, index) => (index === board ? true : filled));
				feedback = null;
				picked = null;
				arcPath = '';
				if (board + 1 >= DEMO_BOARDS.length) done = true;
				else board += 1;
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

	// ── Switcher ────────────────────────────────────────────────────────────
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

{#snippet sparks(kind: string)}
	<span class="ls-burst {kind}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="ls-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done ls-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="ls-win-art" aria-hidden="true">
			<span class="ls-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="ls-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="ls-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

{#snippet wordLabel(extra: string)}
	<span class="ls-word-label {extra}" class:good={correct}>
		{current.word.slice(0, -1)}<strong class="ls-word-last">{current.word.slice(-1)}</strong>
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — Last sound redesign round 1 (3 mechanics)</title>
</svelte:head>

<div class="proto-shell">
	<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Last sound — mechanics</h1>
		<p>
			Learning goal: <code>lastsound_desc</code>
			<strong class="proto-goal" data-prompt="desc">{m.lastsound_desc()}</strong> Existing shape:
			picture card → tap the ending sound letter, prompt <code>lastsound_prompt</code>
			(<strong class="proto-prompt" data-prompt="prompt">“{m.lastsound_prompt()}”</strong>) and hint
			<code>lastsound_hint</code>
			(<strong class="proto-hint" data-prompt="hint">“{m.lastsound_hint()}”</strong>). Four demo
			boards mirror levels 1, 4, 7 and 10 (words, answer letter from <code>WORD_END</code>, option
			count and letter pool straight from <code>LAST_SOUND_LEVELS</code>): {boardSummary}. Three
			mechanics over those same boards:
			<strong>A Sound garden</strong>
			— sunny garden with the shared bunny gardener and watering can; the picture sits on a wooden plant
			sign and each option is a big flower with its sound letter in the centre. Tap the right flower:
			it blooms green, a honey arc links its letter to the picture, a watering sparkle falls, 6 sparks
			fly and the bunny hops; a wrong flower wobbles coral and locks.
			<strong>B Bunny's sound baskets</strong>
			— sunny market/porch with the shared bunny shopkeeper; the picture sits in a wooden crate on an
			easel and each option is a wicker basket labelled with its sound letter. Tap the right basket: the
			picture hops into it with a green ring + letter badge, 6 sparks fly and the bunny hops; a wrong
			basket wobbles coral and locks.
			<strong>C Sound-bot scanner</strong>
			— toy factory with a friendly boxy CSS robot (screen face, antenna, arms), a conveyor belt carrying
			the picture card and large sound buttons on the control panel. Tap the right button: a scanner beam
			sweeps the picture, the robot screen shows the sound letter (and the picture word) in green, the
			arms raise and 6 sparks fly; a wrong button turns coral, the bot shakes and options lock. Every
			right answer gives localized <code>correctTap</code> “{m.correctTap()}”, 6 sparks and a 1040
			ms honey hold (the pip waits empty, then fills and advances); every wrong answer gives
			localized
			<code>tryAgain</code> “{m.tryAgain()}” with a coral wobble and a 900 ms lock (options ignored,
			misses counted, no fail state). The 4th board win shows three stars, realistic apple +
			watermelon art in a dashed frame, Confetti (skipped under reduced motion) and Play again. No
			new art keys, stickers or messages: pictures reuse the existing <code>FirstSoundArt</code>
			component, the bunny reuses
			<code>BunnyFace</code> happy, and the 10-fruit tray + win frame reuse <code>FruitArt</code>.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Last sound round 1 mechanics">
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
				<h2 class="proto-title">{m.lastsound_name()}</h2>
				<p class="ls-prompt">{m.lastsound_prompt()}</p>
				<div class="pips ls-pips" aria-hidden="true">
					{#each pips as filled, index (index)}
						<span class="ls-pip" class:full={filled} data-pip={index + 1}></span>
					{/each}
				</div>
			{/if}

			{#if mechanic === 'A'}
				<!-- ── A — Sound garden ───────────────────────────────────────── -->
				<div
					class="ls-stage sg-stage"
					class:good={correct}
					class:wrong={wrongActive}
					bind:this={stageEl}
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-word={current.word}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sg-scene" aria-hidden="true">
							<span class="sg-sun"></span>
							<span class="sg-cloud c1"></span>
							<span class="sg-cloud c2"></span>
							<span class="sg-hill h1"></span>
							<span class="sg-hill h2"></span>
							<span class="sg-fence"></span>
							<span class="sg-tuft t1"></span>
							<span class="sg-tuft t2"></span>
							<span class="sg-tuft t3"></span>
							<span class="sg-butterfly"><i></i></span>
						</div>
						<div class="sg-bunny" class:hop={correct} class:oops={wrongActive} aria-hidden="true">
							<span class="sg-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
							<span class="sg-hat"><i></i></span>
							<span class="sg-can"><i class="sg-spout"></i><i class="sg-handle"></i></span>
							{#if correct}
								<span class="sg-water"><i></i><i></i><i></i><i></i></span>
							{/if}
						</div>
						<div class="sg-sign-wrap">
							<div class="sg-sign" class:good={correct} bind:this={pictureEl}>
								<span class="sg-picture" data-picture>
									<FirstSoundArt word={pictureWordFor(current.word)} />
								</span>
								{@render wordLabel('sg-word-label')}
							</div>
							<span class="sg-post" aria-hidden="true"></span>
						</div>
						<div class="sg-options" role="group" aria-label={m.lastsound_prompt()}>
							{#each current.options as option (option)}
								<button
									class="ls-option sg-flower"
									class:good={correct && picked === option}
									class:wrong={wrongActive && picked === option}
									type="button"
									data-option={option}
									disabled={feedback !== null}
									aria-label={option}
									onclick={() => attempt(option)}
								>
									<span class="sg-petals" aria-hidden="true">
										<i></i><i></i><i></i><i></i><i></i>
									</span>
									<span class="sg-center"><span class="sg-letter">{option}</span></span>
								</button>
							{/each}
						</div>
						{#if correct && arcPath}
							<svg
								class="sg-arc-svg"
								viewBox="0 0 100 100"
								preserveAspectRatio="none"
								aria-hidden="true"
							>
								<path class="sg-arc" d={arcPath}></path>
							</svg>
						{/if}
						{#if correct}{@render sparks('sg-burst')}{/if}
					{/if}
				</div>
			{:else if mechanic === 'B'}
				<!-- ── B — Bunny's sound baskets ──────────────────────────────── -->
				<div
					class="ls-stage sb-stage"
					class:good={correct}
					class:wrong={wrongActive}
					bind:this={stageEl}
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-word={current.word}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sb-scene" aria-hidden="true">
							<span class="sb-sun"></span>
							<span class="sb-cloud c1"></span>
							<span class="sb-cloud c2"></span>
							<span class="sb-awning"></span>
							<span class="sb-post l"></span>
							<span class="sb-post r"></span>
							<span class="sb-floor"></span>
							<span class="sb-bunting">
								<i></i><i></i><i></i><i></i><i></i><i></i>
							</span>
						</div>
						<div class="sb-bunny" class:hop={correct} class:oops={wrongActive} aria-hidden="true">
							<span class="sb-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
							<span class="sb-apron"><i></i></span>
						</div>
						<div class="sb-easel">
							<div class="sb-crate" class:good={correct} bind:this={pictureEl}>
								<span class="sb-picture" data-picture>
									<FirstSoundArt word={pictureWordFor(current.word)} />
								</span>
								{@render wordLabel('sb-word-label')}
							</div>
							<span class="sb-easel-leg l" aria-hidden="true"></span>
							<span class="sb-easel-leg r" aria-hidden="true"></span>
						</div>
						<div class="sb-baskets" role="group" aria-label={m.lastsound_prompt()}>
							{#each current.options as option (option)}
								<button
									class="ls-option sb-basket"
									class:good={correct && picked === option}
									class:wrong={wrongActive && picked === option}
									type="button"
									data-option={option}
									data-basket={option}
									disabled={feedback !== null}
									aria-label={option}
									onclick={() => attempt(option)}
								>
									<span class="sb-handle" aria-hidden="true"></span>
									<span class="sb-body" aria-hidden="true">
										<span class="sb-label">
											{#if correct && picked === option}
												<span class="sb-basket-art">
													<FirstSoundArt word={pictureWordFor(current.word)} />
												</span>
											{:else}
												<span class="sb-letter">{option}</span>
											{/if}
										</span>
									</span>
									{#if correct && picked === option}
										<span class="sb-badge" aria-hidden="true">
											<span class="sb-badge-letter">{option}</span>
										</span>
									{/if}
								</button>
							{/each}
						</div>
						{#if correct && picked}
							{@const answerIndex = current.options.indexOf(current.answer)}
							{@const hopX = ((answerIndex - (current.options.length - 1) / 2) * 5.5).toFixed(2)}
							<span
								class="sb-hop"
								aria-hidden="true"
								style={`--hop-x:${hopX}rem; --hop-mx:${(Number(hopX) * 0.55).toFixed(2)}rem;`}
							>
								<span class="sb-hop-art">
									<FirstSoundArt word={pictureWordFor(current.word)} />
								</span>
							</span>
						{/if}
						{#if correct}{@render sparks('sb-burst')}{/if}
					{/if}
				</div>
			{:else}
				<!-- ── C — Sound-bot scanner ─────────────────────────────────── -->
				<div
					class="ls-stage ss-stage"
					class:good={correct}
					class:wrong={wrongActive}
					bind:this={stageEl}
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-word={current.word}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
					data-scan={correct ? 'matched' : wrongActive ? 'miss' : 'idle'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ss-scene" aria-hidden="true">
							<span class="ss-window"><i></i></span>
							<span class="ss-gear g1"></span>
							<span class="ss-gear g2"></span>
							<span class="ss-pipe"></span>
							<span class="ss-floor"></span>
						</div>
						<div class="ss-bot" class:cheer={correct} class:shake={wrongActive} aria-hidden="true">
							<span class="ss-antenna"><i class="ss-antenna-ball"></i></span>
							<div class="ss-head">
								<div class="ss-screen" class:good={correct} class:wrong={wrongActive}>
									{#if correct}
										<span class="ss-screen-letter">{current.answer}</span>
										<span class="ss-screen-word">{current.word}</span>
									{:else if wrongActive}
										<span class="ss-screen-x">×</span>
									{:else}
										<span class="ss-eyes"><i></i><i></i></span>
									{/if}
								</div>
							</div>
							<div class="ss-body">
								<span class="ss-chest"><i></i><i></i><i></i></span>
							</div>
							<span class="ss-arm l" data-raised={correct ? 'true' : 'false'}>
								<i class="ss-grip"></i>
							</span>
							<span class="ss-arm r" data-raised={correct ? 'true' : 'false'}>
								<i class="ss-grip"></i>
							</span>
						</div>
						<div class="ss-belt-area">
							<div class="ss-picture" class:good={correct} bind:this={pictureEl}>
								<span class="ss-picture-art" data-picture>
									<FirstSoundArt word={pictureWordFor(current.word)} />
								</span>
								{@render wordLabel('ss-word-label')}
								{#if correct}
									<span class="ss-beam" data-beam aria-hidden="true"></span>
								{/if}
							</div>
							<div class="ss-conveyor" aria-hidden="true">
								<span class="ss-belt"></span>
								<i class="ss-roller r1"></i>
								<i class="ss-roller r2"></i>
								<i class="ss-roller r3"></i>
							</div>
							<div
								class="ss-scan-ind"
								class:good={correct}
								class:wrong={wrongActive}
								data-scan={correct ? 'matched' : wrongActive ? 'miss' : 'idle'}
								aria-hidden="true"
							>
								<i class="ss-scan-dot"></i>
								<span>
									{#if correct}Match scanned!{:else if wrongActive}Scan miss — try again{:else}Scanner
										ready{/if}
								</span>
							</div>
						</div>
						<div class="ss-panel" role="group" aria-label={m.lastsound_prompt()}>
							<span class="ss-panel-label" aria-hidden="true">Sound buttons</span>
							<div class="ss-buttons">
								{#each current.options as option (option)}
									<button
										class="ls-option ss-btn"
										class:good={correct && picked === option}
										class:wrong={wrongActive && picked === option}
										type="button"
										data-option={option}
										disabled={feedback !== null}
										aria-label={option}
										onclick={() => attempt(option)}
									>
										<span class="ss-btn-letter">{option}</span>
									</button>
								{/each}
							</div>
						</div>
						{#if correct}{@render sparks('ss-burst')}{/if}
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

	<section class="proto-tray" aria-label="Fruits used across Last sound prototypes">
		<h2>
			Shared fruit stickers reused
			<small>
				10 approved realistic <code>fruit.*</code> stickers for the win frame and tray — no new art
				keys in this round; pictures reuse the existing <code>FirstSoundArt</code> component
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

<svelte:window onkeydown={onSwitcherKey} onresize={onResize} />

<style>
	/* ── Shell ─────────────────────────────────────────────────────────────── */
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
		padding: 0.8rem 0.9rem 4.2rem;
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

	.ls-prompt {
		margin: 0.1rem auto 0;
		text-align: center;
		font-size: 1.35rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.ls-pips {
		display: flex;
		justify-content: center;
		gap: 0.6rem;
		margin: 0.5rem 0 0;
	}

	.ls-pip {
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: #fffaf0;
		border: 2px solid #ead9bd;
		transition:
			background-color 240ms ease,
			border-color 240ms ease;
	}

	.ls-pip.full {
		background: #f5a623;
		border-color: #f5a623;
		box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.22);
	}

	.feedback {
		min-height: 1.8rem;
		margin: 0.4rem 0 0.05rem;
		text-align: center;
		font-size: 1.4rem;
		font-weight: 800;
		color: transparent;
		transition: color 160ms ease;
	}

	.feedback.good {
		color: #3f8f42;
	}

	.feedback.retry {
		color: #d9534f;
	}

	/* ── Shared stage + options + sparks + word label ──────────────────────── */
	.ls-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.3rem;
		overflow: hidden;
		min-height: 21.5rem;
		border: 3px solid #e6cfa8;
	}

	.ls-stage[data-phase='done'] {
		min-height: 0;
		padding: 0.35rem 0.4rem 0.5rem;
		display: block;
		background: transparent !important;
		border-color: transparent !important;
		box-shadow: none;
		overflow: visible;
	}

	.ls-option {
		font: inherit;
		color: inherit;
		background: none;
		border: 0;
		padding: 0;
		margin: 0;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition: transform 140ms ease;
	}

	.ls-option:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.ls-option:disabled {
		cursor: default;
	}

	.ls-word-label {
		display: inline-flex;
		align-items: baseline;
		gap: 0.02em;
		font-size: 1rem;
		font-weight: 800;
		letter-spacing: 0.02em;
		line-height: 1.15;
		color: var(--ink-soft);
		transition: color 160ms ease;
	}

	.ls-word-last {
		font-size: 1.18em;
		color: var(--ink);
		transition:
			color 160ms ease,
			background-color 160ms ease;
	}

	.ls-word-label.good {
		color: #3f8f42;
	}

	.ls-word-label.good .ls-word-last {
		color: #2f7a33;
		background: #dff2d6;
		border-radius: 0.3rem;
		padding: 0 0.14rem;
		box-shadow: 0 0 0 2px rgba(95, 174, 98, 0.25);
	}

	.ls-burst {
		position: absolute;
		left: 50%;
		top: 37%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.ls-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: #ffd66e;
		box-shadow: 0 0 0 2px #fff7e0;
		animation: ls-spark-fly 0.72s cubic-bezier(0.2, 0.7, 0.3, 1) both;
		animation-delay: var(--delay, 0ms);
	}

	.ls-spark:nth-child(2n) {
		border-radius: 2px;
		background: #6fbf73;
	}

	.ls-spark:nth-child(3n) {
		background: #f5a623;
	}

	@keyframes ls-spark-fly {
		0% {
			transform: translate(0, 0) scale(0.3) rotate(0deg);
			opacity: 0;
		}
		20% {
			opacity: 1;
		}
		100% {
			transform: translate(var(--dx), var(--dy)) scale(1) rotate(var(--rot));
			opacity: 0;
		}
	}

	@keyframes ls-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-3deg);
		}
		45% {
			transform: translateX(0.28rem) rotate(3deg);
		}
		70% {
			transform: translateX(-0.16rem) rotate(-2deg);
		}
	}

	/* ── A — Sound garden ──────────────────────────────────────────────────── */
	.sg-stage {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 0.85rem 0.9rem 0.65rem;
		background: linear-gradient(#bfe5ff 0%, #e5f5ff 36%, #c8edbd 36%, #9fdc95 100%);
		border-color: #a9d79e;
	}

	.sg-scene,
	.sg-scene span {
		position: absolute;
		display: block;
		pointer-events: none;
	}

	.sg-scene {
		inset: 0;
		z-index: 0;
	}

	.sg-sun {
		left: 1rem;
		top: 0.9rem;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff3b0, #ffd166 60%, #f5b83c);
		box-shadow: 0 0 0 0.55rem rgba(255, 214, 102, 0.28);
		animation: sg-sun-pulse 4s ease-in-out infinite;
	}

	.sg-cloud {
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.9;
		animation: sg-cloud-drift 9s ease-in-out infinite;
	}

	.sg-cloud::before,
	.sg-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.sg-cloud::before {
		width: 1.3rem;
		height: 1.3rem;
		left: 0.45rem;
		top: -0.55rem;
	}

	.sg-cloud::after {
		width: 1rem;
		height: 1rem;
		right: 0.4rem;
		top: -0.4rem;
	}

	.sg-cloud.c1 {
		width: 3.4rem;
		left: 22%;
		top: 1.35rem;
	}

	.sg-cloud.c2 {
		width: 2.7rem;
		right: 24%;
		top: 0.75rem;
		opacity: 0.78;
		animation-delay: -3.5s;
	}

	.sg-hill {
		border-radius: 50% 50% 0 0;
		bottom: 21%;
	}

	.sg-hill.h1 {
		width: 14rem;
		height: 4.4rem;
		left: -2rem;
		background: #b7e6a6;
	}

	.sg-hill.h2 {
		width: 12rem;
		height: 3.6rem;
		right: -1.5rem;
		background: #a4dc95;
	}

	.sg-fence {
		left: 0;
		right: 0;
		bottom: 26%;
		height: 2.1rem;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 0.5rem,
				#f4e0bd 0.5rem 0.78rem,
				transparent 0.78rem 1.65rem
			),
			linear-gradient(transparent 32%, #e8cfa3 32% 50%, transparent 50% 72%, #e8cfa3 72% 90%);
		opacity: 0.75;
	}

	.sg-tuft {
		bottom: 0.55rem;
		width: 1.6rem;
		height: 1.1rem;
		background:
			radial-gradient(ellipse 0.16rem 0.75rem at 25% 100%, #4f9e51 96%, transparent 100%),
			radial-gradient(ellipse 0.16rem 0.9rem at 55% 100%, #5da85f 96%, transparent 100%),
			radial-gradient(ellipse 0.16rem 0.7rem at 82% 100%, #4f9e51 96%, transparent 100%);
	}

	.sg-tuft.t1 {
		left: 0.8rem;
	}

	.sg-tuft.t2 {
		left: 28%;
		bottom: 0.35rem;
	}

	.sg-tuft.t3 {
		right: 1.1rem;
		bottom: 0.5rem;
	}

	.sg-butterfly {
		left: 14%;
		top: 32%;
		width: 0.95rem;
		height: 0.8rem;
		animation: sg-flutter 4.6s ease-in-out infinite;
	}

	.sg-butterfly::before,
	.sg-butterfly::after {
		content: '';
		position: absolute;
		width: 0.5rem;
		height: 0.62rem;
		border-radius: 60% 60% 50% 50%;
		background: #f7b5c8;
		border: 1.5px solid #d77c98;
	}

	.sg-butterfly::before {
		left: 0;
		transform: rotate(-24deg);
	}

	.sg-butterfly::after {
		right: 0;
		transform: rotate(24deg);
	}

	.sg-bunny {
		position: absolute;
		right: 0.9rem;
		top: 4.2rem;
		z-index: 1;
		width: 5rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		pointer-events: none;
	}

	.sg-bunny-art {
		display: block;
		width: 4.4rem;
		height: 4.4rem;
	}

	.sg-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sg-hat {
		position: absolute;
		left: 50%;
		top: -0.4rem;
		width: 3.1rem;
		height: 1.5rem;
		transform: translateX(-50%);
	}

	.sg-hat::before {
		content: '';
		position: absolute;
		left: 0.65rem;
		top: 0;
		width: 1.8rem;
		height: 1.1rem;
		border-radius: 0.9rem 0.9rem 0.2rem 0.2rem;
		background: #f0c96a;
		border: 2px solid #c99d42;
	}

	.sg-hat::after {
		content: '';
		position: absolute;
		left: 0;
		top: 0.85rem;
		width: 3.1rem;
		height: 0.5rem;
		border-radius: 999px;
		background: #f4d27c;
		border: 2px solid #c99d42;
	}

	.sg-hat i {
		position: absolute;
		left: 0.65rem;
		top: 0.62rem;
		z-index: 1;
		width: 1.8rem;
		height: 0.28rem;
		background: #6fbf73;
	}

	.sg-can {
		position: absolute;
		left: -0.65rem;
		bottom: 0.15rem;
		width: 1.75rem;
		height: 1.35rem;
		border-radius: 0.35rem 0.35rem 0.55rem 0.55rem;
		background: linear-gradient(#a9d6ee, #7fb6d9);
		border: 2px solid #4d8eb8;
	}

	.sg-can .sg-spout {
		position: absolute;
		left: -0.7rem;
		top: 0.05rem;
		width: 0.9rem;
		height: 0.34rem;
		border-radius: 999px;
		background: #7fb6d9;
		border: 2px solid #4d8eb8;
		transform: rotate(-28deg);
	}

	.sg-can .sg-handle {
		position: absolute;
		right: -0.55rem;
		top: 0.12rem;
		width: 0.8rem;
		height: 0.9rem;
		border: 2px solid #4d8eb8;
		border-left: 0;
		border-radius: 0 999px 999px 0;
	}

	.sg-water {
		position: absolute;
		left: -1.7rem;
		bottom: 0.75rem;
		width: 1.8rem;
		height: 1.6rem;
		pointer-events: none;
	}

	.sg-water i {
		position: absolute;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #5aa9e6;
		box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.7);
		animation: sg-drop 0.9s ease-in infinite;
	}

	.sg-water i:nth-child(1) {
		left: 0.2rem;
		top: 0.1rem;
		animation-delay: 0ms;
	}

	.sg-water i:nth-child(2) {
		left: 0.8rem;
		top: 0.3rem;
		animation-delay: 140ms;
	}

	.sg-water i:nth-child(3) {
		left: 1.35rem;
		top: 0.05rem;
		animation-delay: 70ms;
	}

	.sg-water i:nth-child(4) {
		left: 0.55rem;
		top: 0.55rem;
		animation-delay: 210ms;
		background: #ffd66e;
	}

	.sg-bunny.hop {
		animation: sg-hop 0.62s cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.sg-bunny.oops {
		animation: sg-oops 0.45s ease;
	}

	@keyframes sg-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0);
		}
		35% {
			transform: translateY(-0.95rem) rotate(-4deg);
		}
		65% {
			transform: translateY(-0.3rem) rotate(3deg);
		}
	}

	@keyframes sg-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		30% {
			transform: translateX(-0.28rem) rotate(-5deg);
		}
		65% {
			transform: translateX(0.24rem) rotate(3deg);
		}
	}

	@keyframes sg-drop {
		0% {
			transform: translate(0, 0) scale(0.7);
			opacity: 0;
		}
		25% {
			opacity: 1;
		}
		100% {
			transform: translate(-0.45rem, 1.25rem) scale(1);
			opacity: 0;
		}
	}

	@keyframes sg-sun-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.5rem rgba(255, 214, 102, 0.24);
		}
		50% {
			box-shadow: 0 0 0 0.82rem rgba(255, 214, 102, 0.34);
		}
	}

	@keyframes sg-cloud-drift {
		0%,
		100% {
			transform: translateX(0);
		}
		50% {
			transform: translateX(0.9rem);
		}
	}

	@keyframes sg-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-6deg);
		}
		50% {
			transform: translate(0.9rem, -0.55rem) rotate(8deg);
		}
	}

	.sg-sign-wrap {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 0.2rem;
	}

	.sg-sign {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.05rem;
		min-width: 8.4rem;
		padding: 0.4rem 0.8rem 0.35rem;
		border-radius: 1.05rem;
		background: #fffaf0;
		border: 4px solid #b98552;
		box-shadow:
			0 0.35rem 0 rgba(122, 84, 52, 0.2),
			inset 0 0 0 2px #f0dfc8;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.sg-sign::before,
	.sg-sign::after {
		content: '';
		position: absolute;
		top: 0.3rem;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #cfa26a;
	}

	.sg-sign::before {
		left: 0.35rem;
	}

	.sg-sign::after {
		right: 0.35rem;
	}

	.sg-sign.good {
		border-color: #5fae62;
		box-shadow:
			0 0 0 4px rgba(95, 174, 98, 0.26),
			0 0.35rem 0 rgba(63, 143, 66, 0.22),
			inset 0 0 0 2px #dff2d6;
	}

	.sg-picture {
		display: grid;
		place-items: center;
		width: 5.1rem;
		height: 5.1rem;
	}

	.sg-picture :global(.last-sound-art) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sg-picture :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sg-post {
		width: 0.62rem;
		height: 1.45rem;
		border-radius: 0 0 0.2rem 0.2rem;
		background: linear-gradient(90deg, #a5713f, #c48a55 45%, #a5713f);
		box-shadow: 0.2rem 0 0 rgba(122, 84, 52, 0.14);
	}

	.sg-options {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 1.1rem;
		margin-top: auto;
		padding-top: 0.35rem;
		flex-wrap: nowrap;
	}

	.sg-flower {
		position: relative;
		flex: none;
		width: 5rem;
		height: 5rem;
		display: grid;
		place-items: center;
	}

	.sg-petals {
		position: absolute;
		inset: 0;
		display: block;
	}

	.sg-petals i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 34%;
		height: 44%;
		border-radius: 50% 50% 50% 50% / 56% 56% 44% 44%;
		background: var(--petal, #f7b5c8);
		border: 2px solid rgba(122, 84, 52, 0.12);
		transform: translate(-50%, -50%) rotate(var(--a, 0deg)) translateY(-36%);
		transition: background-color 160ms ease;
	}

	.sg-petals i:nth-child(1) {
		--a: 0deg;
		--petal: #f7b5c8;
	}

	.sg-petals i:nth-child(2) {
		--a: 72deg;
		--petal: #ffd98a;
	}

	.sg-petals i:nth-child(3) {
		--a: 144deg;
		--petal: #c9b6f2;
	}

	.sg-petals i:nth-child(4) {
		--a: 216deg;
		--petal: #a9d8f5;
	}

	.sg-petals i:nth-child(5) {
		--a: 288deg;
		--petal: #f9c0a8;
	}

	.sg-center {
		position: relative;
		z-index: 1;
		display: grid;
		place-items: center;
		width: 45%;
		height: 45%;
		border-radius: 50%;
		background: #fff8e8;
		border: 3px solid #e7cfa8;
		box-shadow: 0 2px 0 rgba(122, 84, 52, 0.18);
		transition:
			background-color 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.sg-letter {
		font-size: 1.85rem;
		font-weight: 900;
		line-height: 1;
		color: var(--ink);
		transition: color 160ms ease;
	}

	.sg-flower:hover:not(:disabled) .sg-center {
		transform: scale(1.07);
		border-color: #f5a623;
	}

	.sg-flower.good .sg-petals i {
		background: #6fbf73;
		border-color: rgba(47, 122, 51, 0.25);
	}

	.sg-flower.good .sg-petals i:nth-child(2n) {
		background: #86cf7e;
	}

	.sg-flower.good .sg-petals {
		animation: sg-bloom 0.55s cubic-bezier(0.2, 1.5, 0.4, 1) both;
	}

	.sg-flower.good .sg-center {
		background: #3f8f42;
		border-color: #2f7a33;
		box-shadow:
			0 0 0 4px rgba(95, 174, 98, 0.32),
			0 0 0 7px rgba(245, 166, 35, 0.36);
		transform: scale(1.06);
	}

	.sg-flower.good .sg-letter {
		color: #ffffff;
	}

	.sg-flower.wrong {
		animation: ls-wobble 0.45s ease;
	}

	.sg-flower.wrong .sg-petals i {
		background: #f2a39c;
		border-color: rgba(185, 58, 52, 0.25);
	}

	.sg-flower.wrong .sg-center {
		background: #fde7e5;
		border-color: #e4574f;
		box-shadow: 0 0 0 4px rgba(228, 87, 79, 0.22);
	}

	.sg-flower.wrong .sg-letter {
		color: #b93a34;
	}

	@keyframes sg-bloom {
		0% {
			transform: scale(0.82);
		}
		65% {
			transform: scale(1.14);
		}
		100% {
			transform: scale(1);
		}
	}

	.sg-arc-svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		z-index: 5;
		pointer-events: none;
		overflow: visible;
	}

	.sg-arc {
		fill: none;
		stroke: #f5a623;
		stroke-width: 3.4;
		stroke-linecap: round;
		stroke-dasharray: 220;
		stroke-dashoffset: 0;
		vector-effect: non-scaling-stroke;
		filter: drop-shadow(0 0 4px rgba(245, 166, 35, 0.55));
		animation: sg-arc-draw 0.45s ease-out both;
	}

	@keyframes sg-arc-draw {
		from {
			stroke-dashoffset: 220;
		}
		to {
			stroke-dashoffset: 0;
		}
	}

	/* ── B — Bunny's sound baskets ─────────────────────────────────────────── */
	.sb-stage {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 0.85rem 0.9rem 0.7rem;
		background: linear-gradient(#cfeaff 0%, #fdf2dc 48%, #ecd5ae 48%, #dcbf90 100%);
		border-color: #e2c79b;
	}

	.sb-scene,
	.sb-scene span {
		position: absolute;
		display: block;
		pointer-events: none;
	}

	.sb-scene {
		inset: 0;
		z-index: 0;
	}

	.sb-sun {
		right: 1.1rem;
		top: 0.85rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff3b0, #ffd166 60%, #f5b83c);
		box-shadow: 0 0 0 0.5rem rgba(255, 214, 102, 0.26);
		animation: sg-sun-pulse 4.2s ease-in-out infinite;
	}

	.sb-cloud {
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.86;
		animation: sg-cloud-drift 10s ease-in-out infinite;
	}

	.sb-cloud::before {
		content: '';
		position: absolute;
		left: 0.5rem;
		top: -0.5rem;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: #ffffff;
	}

	.sb-cloud.c1 {
		width: 3.1rem;
		left: 30%;
		top: 2.5rem;
	}

	.sb-cloud.c2 {
		width: 2.4rem;
		left: 12%;
		top: 1.65rem;
		opacity: 0.72;
		animation-delay: -4s;
	}

	.sb-awning {
		left: 0;
		right: 0;
		top: 0;
		height: 2.15rem;
		background: repeating-linear-gradient(90deg, #f08b7e 0 1.7rem, #fff7ec 1.7rem 3.4rem);
		border-bottom: 3px solid #d8b98b;
		box-shadow: 0 0.22rem 0 rgba(122, 84, 52, 0.1);
	}

	.sb-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.55rem;
		background: radial-gradient(circle at 0.85rem 0, #fff7ec 0 0.55rem, transparent 0.57rem) 0 0 /
			1.7rem 0.55rem repeat-x;
		opacity: 0.96;
	}

	.sb-post {
		top: 2.15rem;
		bottom: 22%;
		width: 0.55rem;
		background: linear-gradient(90deg, #b98a5b, #d8b083 50%, #b98a5b);
		border-radius: 0 0 0.2rem 0.2rem;
	}

	.sb-post.l {
		left: 0.55rem;
	}

	.sb-post.r {
		right: 0.55rem;
	}

	.sb-floor {
		left: 0;
		right: 0;
		bottom: 0;
		height: 24%;
		background:
			repeating-linear-gradient(90deg, rgba(122, 84, 52, 0.14) 0 2px, transparent 2px 3.2rem),
			linear-gradient(#dcbf90, #cfa977);
		border-top: 3px solid #bb9461;
	}

	.sb-bunting {
		left: 3.5rem;
		right: 3.5rem;
		top: 2.35rem;
		height: 1rem;
		display: flex;
		justify-content: space-between;
		gap: 0.4rem;
	}

	.sb-bunting i {
		position: static;
		flex: 1;
		max-width: 1.5rem;
		height: 0.75rem;
		background: #f5a623;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		opacity: 0.85;
		animation: sb-sway 3.4s ease-in-out infinite;
	}

	.sb-bunting i:nth-child(2) {
		background: #5aa9e6;
		animation-delay: -0.5s;
	}

	.sb-bunting i:nth-child(3) {
		background: #6fbf73;
		animation-delay: -1s;
	}

	.sb-bunting i:nth-child(4) {
		background: #f7b5c8;
		animation-delay: -1.5s;
	}

	.sb-bunting i:nth-child(5) {
		background: #9b7ed9;
		animation-delay: -2s;
	}

	.sb-bunting i:nth-child(6) {
		background: #e4574f;
		animation-delay: -2.5s;
	}

	@keyframes sb-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(4deg);
		}
	}

	.sb-bunny {
		position: absolute;
		left: 0.75rem;
		top: 4.5rem;
		z-index: 1;
		width: 4.8rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		pointer-events: none;
	}

	.sb-bunny-art {
		display: block;
		width: 4.2rem;
		height: 4.2rem;
	}

	.sb-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sb-apron {
		position: relative;
		width: 2.5rem;
		height: 2rem;
		margin-top: -0.75rem;
		border-radius: 0.35rem 0.35rem 0.85rem 0.85rem;
		background: linear-gradient(#8fc6e8, #6faed6);
		border: 2px solid #4f8fb8;
	}

	.sb-apron::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.55rem;
		width: 0.3rem;
		height: 0.7rem;
		background: #4f8fb8;
		transform: translateX(-50%);
		box-shadow:
			-0.85rem 0.05rem 0 #4f8fb8,
			0.85rem 0.05rem 0 #4f8fb8;
	}

	.sb-apron i {
		position: absolute;
		left: 50%;
		bottom: 0.3rem;
		width: 1.15rem;
		height: 0.55rem;
		border-radius: 0.2rem 0.2rem 0.5rem 0.5rem;
		background: #d7ecf9;
		border: 1.5px solid #4f8fb8;
		transform: translateX(-50%);
	}

	.sb-bunny.hop {
		animation: sg-hop 0.62s cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.sb-bunny.oops {
		animation: sg-oops 0.45s ease;
	}

	.sb-easel {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 1.5rem;
	}

	.sb-crate {
		position: relative;
		z-index: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.02rem;
		min-width: 8.4rem;
		padding: 0.35rem 0.75rem 0.3rem;
		border-radius: 0.95rem;
		background:
			linear-gradient(90deg, rgba(255, 255, 255, 0.16) 0 2px, transparent 2px 100%),
			linear-gradient(#fffaf0, #fff5e3);
		border: 4px solid #b98552;
		box-shadow:
			0 0.32rem 0 rgba(122, 84, 52, 0.2),
			inset 0 0 0 2px #f0dfc8;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.sb-crate::before,
	.sb-crate::after {
		content: '';
		position: absolute;
		top: 0.35rem;
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: #cfa26a;
	}

	.sb-crate::before {
		left: 0.35rem;
	}

	.sb-crate::after {
		right: 0.35rem;
	}

	.sb-crate.good {
		border-color: #5fae62;
		box-shadow:
			0 0 0 4px rgba(95, 174, 98, 0.26),
			0 0.32rem 0 rgba(63, 143, 66, 0.22),
			inset 0 0 0 2px #dff2d6;
	}

	.sb-picture {
		display: grid;
		place-items: center;
		width: 4.7rem;
		height: 4.7rem;
	}

	.sb-picture :global(.last-sound-art) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sb-picture :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sb-easel-leg {
		position: absolute;
		bottom: -1.05rem;
		z-index: 0;
		width: 0.48rem;
		height: 1.35rem;
		border-radius: 0.2rem;
		background: linear-gradient(90deg, #a5713f, #c48a55 50%, #a5713f);
	}

	.sb-easel-leg.l {
		left: 26%;
		transform: rotate(16deg);
	}

	.sb-easel-leg.r {
		right: 26%;
		transform: rotate(-16deg);
	}

	.sb-baskets {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.9rem;
		margin-top: 1.45rem;
		flex-wrap: nowrap;
	}

	.sb-basket {
		position: relative;
		flex: none;
		width: 4.9rem;
		height: 5.4rem;
		display: block;
	}

	.sb-handle {
		position: absolute;
		left: 50%;
		top: 0;
		width: 58%;
		height: 1.45rem;
		transform: translateX(-50%);
		border: 4px solid #986234;
		border-bottom: 0;
		border-radius: 999px 999px 0 0;
		z-index: 0;
		transition: border-color 160ms ease;
	}

	.sb-body {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.55rem;
		bottom: 0;
		z-index: 1;
		display: grid;
		place-items: center;
		border-radius: 0.5rem 0.5rem 1.3rem 1.3rem;
		border: 3px solid #986234;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.14) 0 3px, transparent 3px 11px),
			repeating-linear-gradient(0deg, #d9a662 0 0.4rem, #bd8346 0.4rem 0.8rem);
		box-shadow: 0 0.3rem 0 rgba(122, 84, 52, 0.18);
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.sb-basket:hover:not(:disabled) .sb-body {
		transform: translateY(-3px);
	}

	.sb-label {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.55rem;
		height: 2.55rem;
		border-radius: 50%;
		background: #fff8e8;
		border: 3px solid #e7cfa8;
		box-shadow: 0 2px 0 rgba(80, 50, 20, 0.25);
		z-index: 2;
		transition:
			background-color 160ms ease,
			border-color 160ms ease;
	}

	.sb-letter {
		font-size: 1.75rem;
		font-weight: 900;
		line-height: 1;
		color: var(--ink);
		transition: color 160ms ease;
	}

	.sb-basket.good .sb-body {
		border-color: #3f8f42;
		box-shadow:
			0 0 0 4px rgba(95, 174, 98, 0.45),
			0 0 0 7px rgba(245, 166, 35, 0.32),
			0 0.3rem 0 rgba(63, 143, 66, 0.22);
		transform: translateY(-3px);
	}

	.sb-basket.good .sb-handle {
		border-color: #3f8f42;
	}

	.sb-basket.good .sb-label {
		background: #fffdf7;
		border-color: #5fae62;
		animation: sb-art-pop 0.45s cubic-bezier(0.2, 1.6, 0.4, 1) both;
	}

	.sb-basket-art {
		display: block;
		width: 87%;
		height: 87%;
	}

	.sb-basket-art :global(.last-sound-art) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sb-basket-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sb-badge {
		position: absolute;
		right: -0.35rem;
		top: 0.15rem;
		z-index: 4;
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: #3f8f42;
		border: 2px solid #fffdf7;
		color: #ffffff;
		box-shadow: 0 2px 5px rgba(40, 25, 10, 0.25);
		animation: sb-art-pop 0.4s cubic-bezier(0.2, 1.6, 0.4, 1) both;
	}

	.sb-badge-letter {
		font-size: 1rem;
		font-weight: 900;
		line-height: 1;
	}

	.sb-basket.wrong {
		animation: ls-wobble 0.45s ease;
	}

	.sb-basket.wrong .sb-body {
		border-color: #e4574f;
		box-shadow:
			0 0 0 4px rgba(228, 87, 79, 0.28),
			0 0.3rem 0 rgba(185, 58, 52, 0.2);
	}

	.sb-basket.wrong .sb-handle {
		border-color: #e4574f;
	}

	.sb-basket.wrong .sb-label {
		background: #fde7e5;
		border-color: #e4574f;
	}

	.sb-basket.wrong .sb-letter {
		color: #b93a34;
	}

	@keyframes sb-art-pop {
		0% {
			transform: scale(0.4);
			opacity: 0;
		}
		70% {
			transform: scale(1.14);
			opacity: 1;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	.sb-hop {
		position: absolute;
		left: 50%;
		top: 32%;
		z-index: 6;
		width: 3.9rem;
		height: 3.9rem;
		border-radius: 0.9rem;
		background: #fffaf0;
		border: 3px solid #5fae62;
		box-shadow: 0 0.3rem 0.7rem rgba(63, 143, 66, 0.28);
		display: grid;
		place-items: center;
		pointer-events: none;
		animation: sb-hop-into 0.58s cubic-bezier(0.3, 0.9, 0.4, 1) both;
	}

	.sb-hop-art {
		display: block;
		width: 82%;
		height: 82%;
	}

	.sb-hop-art :global(.last-sound-art) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sb-hop-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	@keyframes sb-hop-into {
		0% {
			transform: translate(-50%, 0) scale(1) rotate(0deg);
			opacity: 1;
		}
		55% {
			transform: translate(calc(-50% + var(--hop-mx, 0rem)), 1.15rem) scale(0.86) rotate(-6deg);
			opacity: 1;
		}
		100% {
			transform: translate(calc(-50% + var(--hop-x, 0rem)), var(--hop-y, 7.3rem)) scale(0.46)
				rotate(4deg);
			opacity: 0;
		}
	}

	/* ── C — Sound-bot scanner ─────────────────────────────────────────────── */
	.ss-stage {
		display: grid;
		grid-template-columns: 9rem minmax(0, 1fr);
		grid-template-rows: auto auto;
		gap: 0.5rem 0.9rem;
		align-items: center;
		padding: 0.85rem 0.9rem 0.8rem;
		background: linear-gradient(#d9eef7 0%, #eef8fb 54%, #f6e6c8 54%, #efd9b4 100%);
		border-color: #e2cda8;
	}

	.ss-scene,
	.ss-scene span {
		position: absolute;
		display: block;
		pointer-events: none;
	}

	.ss-scene {
		inset: 0;
		z-index: 0;
	}

	.ss-window {
		left: 1rem;
		top: 0.9rem;
		width: 5.2rem;
		height: 3.1rem;
		border-radius: 0.6rem;
		background: linear-gradient(#bfe5ff, #e8f6ff);
		border: 3px solid #b9d3e0;
		overflow: hidden;
	}

	.ss-window i {
		position: absolute;
		right: -0.6rem;
		top: 0.5rem;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 50%;
		background: #ffd66e;
		opacity: 0.85;
	}

	.ss-gear {
		border-radius: 50%;
		background:
			radial-gradient(circle, #fff7ec 0 22%, transparent 23%),
			repeating-conic-gradient(#d8c6a8 0 18deg, #b9a17e 18deg 36deg);
		border: 3px solid #b9a17e;
		animation: ss-gear-spin 9s linear infinite;
		opacity: 0.85;
	}

	.ss-gear.g1 {
		right: 1.3rem;
		top: 0.7rem;
		width: 2.6rem;
		height: 2.6rem;
	}

	.ss-gear.g2 {
		right: 3.4rem;
		top: 2.4rem;
		width: 1.7rem;
		height: 1.7rem;
		animation-direction: reverse;
	}

	.ss-pipe {
		left: 0;
		right: 0;
		top: 4.1rem;
		height: 0.5rem;
		background: linear-gradient(#d8cbb6, #b9a688);
		border-top: 2px solid #a48f6e;
		border-bottom: 2px solid #a48f6e;
		opacity: 0.65;
	}

	.ss-floor {
		left: 0;
		right: 0;
		bottom: 0;
		height: 30%;
		background:
			repeating-linear-gradient(90deg, rgba(122, 84, 52, 0.1) 0 2px, transparent 2px 2.6rem),
			linear-gradient(#f1dfc2, #e6cfa8);
		border-top: 3px solid #d8bd92;
	}

	@keyframes ss-gear-spin {
		to {
			transform: rotate(360deg);
		}
	}

	.ss-bot {
		position: relative;
		z-index: 2;
		justify-self: center;
		width: 7.2rem;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.ss-bot.cheer {
		animation: ss-bot-cheer 0.6s cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.ss-bot.shake {
		animation: ss-bot-shake 0.45s ease;
	}

	@keyframes ss-bot-cheer {
		0%,
		100% {
			transform: translateY(0) rotate(0);
		}
		35% {
			transform: translateY(-0.65rem) rotate(-3deg);
		}
		65% {
			transform: translateY(-0.2rem) rotate(3deg);
		}
	}

	@keyframes ss-bot-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-3deg);
		}
		45% {
			transform: translateX(0.3rem) rotate(3deg);
		}
		70% {
			transform: translateX(-0.16rem) rotate(-2deg);
		}
	}

	.ss-antenna {
		position: relative;
		width: 0.24rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #b07a35;
	}

	.ss-antenna-ball {
		position: absolute;
		left: 50%;
		top: -0.55rem;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: #e4574f;
		border: 2px solid #fff7ec;
		box-shadow: 0 0 0 2px #f0c9a0;
		transform: translateX(-50%);
		transition:
			background-color 160ms ease,
			box-shadow 160ms ease;
	}

	.ss-stage.good .ss-antenna-ball {
		background: #6fbf73;
		box-shadow: 0 0 0 0.3rem rgba(111, 191, 115, 0.3);
		animation: ss-antenna-glow 0.9s ease-in-out infinite;
	}

	@keyframes ss-antenna-glow {
		0%,
		100% {
			box-shadow: 0 0 0 0.26rem rgba(111, 191, 115, 0.28);
		}
		50% {
			box-shadow: 0 0 0 0.5rem rgba(111, 191, 115, 0.42);
		}
	}

	.ss-head {
		position: relative;
		display: grid;
		place-items: center;
		width: 7rem;
		height: 5.1rem;
		margin-top: 0.35rem;
		border-radius: 1.2rem;
		background: linear-gradient(#f7c873, #eeb356);
		border: 3px solid #b07a35;
		box-shadow:
			inset 0 -0.3rem 0 rgba(160, 100, 35, 0.25),
			0 0.3rem 0 rgba(122, 84, 52, 0.16);
	}

	.ss-head::before,
	.ss-head::after {
		content: '';
		position: absolute;
		top: 50%;
		width: 0.6rem;
		height: 1.5rem;
		border-radius: 0.3rem;
		background: #d99a3f;
		border: 2px solid #b07a35;
		transform: translateY(-50%);
	}

	.ss-head::before {
		left: -0.62rem;
	}

	.ss-head::after {
		right: -0.62rem;
	}

	.ss-screen {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.02rem;
		width: 5.7rem;
		height: 3.4rem;
		border-radius: 0.75rem;
		background: #2b3440;
		border: 3px solid #d9a441;
		box-shadow: inset 0 0 0.6rem rgba(0, 0, 0, 0.35);
		overflow: hidden;
		transition:
			background-color 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.ss-screen.good {
		background: #dff5d8;
		border-color: #3f8f42;
		box-shadow: 0 0 0 3px rgba(95, 174, 98, 0.28);
	}

	.ss-screen.wrong {
		background: #fde7e5;
		border-color: #e4574f;
		box-shadow: 0 0 0 3px rgba(228, 87, 79, 0.22);
	}

	.ss-screen-letter {
		font-size: 2rem;
		font-weight: 900;
		line-height: 1;
		color: #2f7a33;
	}

	.ss-screen-word {
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1.1;
		letter-spacing: 0.02em;
		color: #2f7a33;
	}

	.ss-eyes {
		display: flex;
		gap: 1.1rem;
	}

	.ss-eyes i {
		width: 0.65rem;
		height: 0.65rem;
		border-radius: 50%;
		background: #9fe3ff;
		box-shadow: 0 0 0.45rem rgba(159, 227, 255, 0.9);
		animation: ss-eye-blink 2.8s ease-in-out infinite;
	}

	.ss-eyes i:nth-child(2) {
		animation-delay: 0.12s;
	}

	@keyframes ss-eye-blink {
		0%,
		44%,
		52%,
		100% {
			transform: scaleY(1);
		}
		48% {
			transform: scaleY(0.12);
		}
	}

	.ss-screen-x {
		font-size: 1.9rem;
		font-weight: 900;
		line-height: 1;
		color: #b93a34;
	}

	.ss-body {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.8rem;
		height: 3.2rem;
		margin-top: 0.25rem;
		border-radius: 0.7rem 0.7rem 1rem 1rem;
		background: linear-gradient(#8fd0e2, #5aa9e6);
		border: 3px solid #3f7f9a;
		box-shadow:
			inset 0 -0.25rem 0 rgba(40, 90, 120, 0.22),
			0 0.25rem 0 rgba(122, 84, 52, 0.14);
	}

	.ss-chest {
		display: flex;
		gap: 0.3rem;
		padding: 0.25rem 0.45rem;
		border-radius: 0.4rem;
		background: rgba(255, 255, 255, 0.4);
		border: 2px solid #3f7f9a;
	}

	.ss-chest i {
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 50%;
		background: #f5a623;
	}

	.ss-chest i:nth-child(2) {
		background: #6fbf73;
	}

	.ss-chest i:nth-child(3) {
		background: #e4574f;
	}

	.ss-stage.good .ss-chest i {
		animation: idle-shine 0.9s ease-in-out infinite;
	}

	.ss-arm {
		position: absolute;
		top: 6.55rem;
		z-index: -1;
		display: block;
		width: 1rem;
		height: 2.6rem;
		border-radius: 999px;
		background: #e8d2ad;
		border: 3px solid #b07a35;
		transform-origin: 50% 12%;
		transition: transform 220ms cubic-bezier(0.2, 1.4, 0.4, 1);
	}

	.ss-arm.l {
		left: 0.6rem;
		transform: rotate(18deg);
	}

	.ss-arm.r {
		right: 0.6rem;
		transform: rotate(-18deg);
	}

	.ss-bot.cheer .ss-arm.l {
		transform: rotate(150deg);
	}

	.ss-bot.cheer .ss-arm.r {
		transform: rotate(-150deg);
	}

	.ss-grip {
		position: absolute;
		left: 50%;
		bottom: -0.35rem;
		width: 0.95rem;
		height: 0.95rem;
		border-radius: 50%;
		background: #f7c873;
		border: 2.5px solid #b07a35;
		transform: translateX(-50%);
	}

	.ss-belt-area {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.28rem;
		min-width: 0;
		padding-top: 0.3rem;
	}

	.ss-picture {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.02rem;
		min-width: 8rem;
		padding: 0.35rem 0.75rem 0.3rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 4px solid #b98552;
		box-shadow:
			0 0.32rem 0 rgba(122, 84, 52, 0.2),
			inset 0 0 0 2px #f0dfc8;
		overflow: hidden;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.ss-picture.good {
		border-color: #5fae62;
		box-shadow:
			0 0 0 4px rgba(95, 174, 98, 0.26),
			0 0.32rem 0 rgba(63, 143, 66, 0.22),
			inset 0 0 0 2px #dff2d6;
	}

	.ss-picture-art {
		display: grid;
		place-items: center;
		width: 4.7rem;
		height: 4.7rem;
	}

	.ss-picture-art :global(.last-sound-art) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-picture-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-beam {
		position: absolute;
		top: 0;
		bottom: 0;
		left: -45%;
		width: 42%;
		z-index: 3;
		pointer-events: none;
		background: linear-gradient(
			90deg,
			transparent,
			rgba(255, 214, 102, 0.82),
			rgba(111, 191, 115, 0.7),
			transparent
		);
		border-left: 2px solid rgba(255, 255, 255, 0.75);
		mix-blend-mode: multiply;
		animation: ss-scan-sweep 0.7s ease-in-out both;
	}

	@keyframes ss-scan-sweep {
		0% {
			left: -45%;
			opacity: 0;
		}
		18% {
			opacity: 1;
		}
		82% {
			opacity: 1;
		}
		100% {
			left: 100%;
			opacity: 0;
		}
	}

	.ss-conveyor {
		position: relative;
		width: 100%;
		max-width: 17rem;
		height: 1.5rem;
		border-radius: 999px;
		background: #6f7f8c;
		border: 3px solid #4d5b66;
		box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.2);
		overflow: hidden;
	}

	.ss-belt {
		position: absolute;
		inset: 0;
		display: block;
		background: repeating-linear-gradient(90deg, #9fb0bd 0 1rem, #7d8d9a 1rem 2rem);
		animation: ss-belt-slide 1.6s linear infinite;
	}

	@keyframes ss-belt-slide {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(2rem);
		}
	}

	.ss-roller {
		position: absolute;
		top: 50%;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #e9eef2;
		border: 2px solid #6a7a87;
		transform: translateY(-50%);
	}

	.ss-roller.r1 {
		left: 7%;
	}

	.ss-roller.r2 {
		left: 50%;
	}

	.ss-roller.r3 {
		right: 7%;
	}

	.ss-scan-ind {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.16rem 0.55rem;
		border-radius: 999px;
		background: #fff8e8;
		border: 2px solid #e0c9a0;
		font-size: 0.72rem;
		font-weight: 800;
		color: var(--ink-soft);
		white-space: nowrap;
		transition:
			background-color 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.ss-scan-dot {
		display: block;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #c8b089;
		transition: background-color 160ms ease;
	}

	.ss-scan-ind.good {
		background: #e6f7df;
		border-color: #5fae62;
		color: #2f7a33;
	}

	.ss-scan-ind.good .ss-scan-dot {
		background: #3f8f42;
	}

	.ss-scan-ind.wrong {
		background: #fde7e5;
		border-color: #e4574f;
		color: #b93a34;
	}

	.ss-scan-ind.wrong .ss-scan-dot {
		background: #e4574f;
	}

	.ss-panel {
		grid-column: 1 / -1;
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
		padding: 0.42rem 0.6rem 0.5rem;
		border-radius: 1rem;
		background: linear-gradient(#f7e6c6, #efd7ae);
		border: 3px solid #cfa76a;
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.5),
			0 0.25rem 0 rgba(122, 84, 52, 0.12);
	}

	.ss-panel-label {
		font-size: 0.66rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #8a5f2a;
	}

	.ss-buttons {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.75rem;
		flex-wrap: nowrap;
	}

	.ss-btn {
		width: 4.5rem;
		height: 4.5rem;
		display: grid;
		place-items: center;
		border-radius: 1rem;
		border: 3px solid #d9a441;
		background: #fff7e6;
		box-shadow:
			0 0.25rem 0 #c58a36,
			0 0.4rem 0.6rem rgba(122, 84, 52, 0.15);
		transition:
			background-color 160ms ease,
			border-color 160ms ease,
			color 160ms ease,
			box-shadow 160ms ease,
			transform 120ms ease;
	}

	.ss-btn:hover:not(:disabled) {
		border-color: #5aa9e6;
		transform: translateY(-2px);
	}

	.ss-btn-letter {
		font-size: 2.3rem;
		font-weight: 900;
		line-height: 1;
		color: var(--ink);
		transition: color 160ms ease;
	}

	.ss-btn.good {
		background: #3f8f42;
		border-color: #2f7a33;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.5),
			0 0.25rem 0 #246026;
		transform: translateY(-2px);
	}

	.ss-btn.good .ss-btn-letter {
		color: #ffffff;
	}

	.ss-btn.wrong {
		background: #fde7e5;
		border-color: #e4574f;
		box-shadow: 0 0.25rem 0 #c6453f;
		animation: ls-wobble 0.45s ease;
	}

	.ss-btn.wrong .ss-btn-letter {
		color: #b93a34;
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

	/* ── Done panel ────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		text-align: center;
		padding: 0.85rem 0.4rem 0.9rem;
	}

	.ls-win-art {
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

	.ls-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.ls-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ls-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.ls-win-stars span:nth-child(2) {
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
			padding: 0.65rem 0.55rem 4.4rem;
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
		.ls-prompt {
			font-size: 1.12rem;
		}
		.ls-stage {
			min-height: 0;
			border-radius: 1.05rem;
		}
		.feedback {
			min-height: 1.6rem;
			margin-top: 0.3rem;
			font-size: 1.25rem;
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
		.sg-stage {
			padding: 0.65rem 0.45rem 0.55rem;
			gap: 0.15rem;
		}
		.sg-sign {
			min-width: 7.6rem;
			padding: 0.3rem 0.65rem 0.28rem;
			border-width: 3px;
		}
		.sg-picture {
			width: 4.5rem;
			height: 4.5rem;
		}
		.sg-post {
			height: 1.05rem;
		}
		.sg-bunny {
			right: 0.15rem;
			top: 3.75rem;
			width: 3.9rem;
		}
		.sg-bunny-art {
			width: 3.4rem;
			height: 3.4rem;
		}
		.sg-hat {
			width: 2.5rem;
			height: 1.25rem;
			top: -0.32rem;
		}
		.sg-hat::before {
			left: 0.55rem;
			width: 1.4rem;
			height: 0.9rem;
		}
		.sg-hat::after {
			top: 0.68rem;
			width: 2.5rem;
			height: 0.42rem;
		}
		.sg-hat i {
			left: 0.55rem;
			top: 0.5rem;
			width: 1.4rem;
		}
		.sg-can {
			left: -0.5rem;
			bottom: 0.1rem;
			width: 1.4rem;
			height: 1.1rem;
		}
		.sg-water {
			left: -1.5rem;
			bottom: 0.6rem;
			transform: scale(0.9);
		}
		.sg-options {
			gap: 0.22rem;
			margin-top: 0.45rem;
			padding-top: 0.2rem;
		}
		.sg-flower {
			width: 3.4rem;
			height: 3.4rem;
		}
		.sg-letter {
			font-size: 1.3rem;
		}
		.sg-center {
			border-width: 2px;
		}
		.sg-arc {
			stroke-width: 3;
		}

		/* B mobile */
		.sb-stage {
			padding: 0.65rem 0.45rem 0.55rem;
			gap: 0.12rem;
		}
		.sb-bunting {
			left: 2.2rem;
			right: 2.2rem;
			top: 2.05rem;
		}
		.sb-bunny {
			left: 0.2rem;
			top: 4.05rem;
			width: 3.7rem;
		}
		.sb-bunny-art {
			width: 3.2rem;
			height: 3.2rem;
		}
		.sb-apron {
			width: 1.95rem;
			height: 1.55rem;
			margin-top: -0.6rem;
		}
		.sb-easel {
			margin-top: 1.25rem;
		}
		.sb-crate {
			min-width: 7.4rem;
			padding: 0.28rem 0.6rem 0.25rem;
			border-width: 3px;
		}
		.sb-picture {
			width: 4.2rem;
			height: 4.2rem;
		}
		.sb-easel-leg {
			bottom: -0.85rem;
			height: 1.1rem;
		}
		.sb-baskets {
			gap: 0.22rem;
			margin-top: 1.15rem;
		}
		.sb-basket {
			width: 3.4rem;
			height: 4.15rem;
		}
		.sb-handle {
			height: 1.05rem;
			border-width: 3px;
		}
		.sb-body {
			top: 0.42rem;
			border-width: 2.5px;
		}
		.sb-label {
			width: 1.95rem;
			height: 1.95rem;
			border-width: 2.5px;
		}
		.sb-letter {
			font-size: 1.32rem;
		}
		.sb-badge {
			right: -0.3rem;
			top: 0.05rem;
			width: 1.4rem;
			height: 1.4rem;
		}
		.sb-badge-letter {
			font-size: 0.82rem;
		}
		.sb-hop {
			width: 3.1rem;
			height: 3.1rem;
			top: 29%;
			--hop-y: 5.6rem;
		}

		/* C mobile */
		.ss-stage {
			grid-template-columns: 4.8rem minmax(0, 1fr);
			gap: 0.35rem 0.45rem;
			padding: 0.65rem 0.45rem 0.55rem;
		}
		.ss-window {
			left: 0.4rem;
			top: 0.5rem;
			width: 3.6rem;
			height: 2.2rem;
		}
		.ss-gear.g1 {
			right: 0.4rem;
			top: 0.4rem;
			width: 1.8rem;
			height: 1.8rem;
		}
		.ss-gear.g2 {
			right: 2rem;
			top: 1.7rem;
			width: 1.2rem;
			height: 1.2rem;
		}
		.ss-pipe {
			top: 2.8rem;
			height: 0.36rem;
		}
		.ss-bot {
			width: 4.4rem;
		}
		.ss-antenna {
			height: 0.8rem;
		}
		.ss-antenna-ball {
			width: 0.65rem;
			height: 0.65rem;
			top: -0.42rem;
		}
		.ss-head {
			width: 4.4rem;
			height: 3.3rem;
			margin-top: 0.28rem;
			border-radius: 0.8rem;
			border-width: 2.5px;
		}
		.ss-head::before,
		.ss-head::after {
			width: 0.38rem;
			height: 1rem;
			border-width: 2px;
		}
		.ss-head::before {
			left: -0.42rem;
		}
		.ss-head::after {
			right: -0.42rem;
		}
		.ss-screen {
			width: 3.55rem;
			height: 2.2rem;
			border-radius: 0.5rem;
			border-width: 2px;
		}
		.ss-screen-letter {
			font-size: 1.35rem;
		}
		.ss-screen-word {
			font-size: 0.55rem;
		}
		.ss-eyes {
			gap: 0.6rem;
		}
		.ss-eyes i {
			width: 0.45rem;
			height: 0.45rem;
		}
		.ss-screen-x {
			font-size: 1.3rem;
		}
		.ss-body {
			width: 3rem;
			height: 2.1rem;
			margin-top: 0.18rem;
			border-width: 2.5px;
		}
		.ss-chest {
			gap: 0.2rem;
			padding: 0.14rem 0.24rem;
			border-width: 1.5px;
		}
		.ss-chest i {
			width: 0.3rem;
			height: 0.3rem;
		}
		.ss-arm {
			top: 4.15rem;
			width: 0.7rem;
			height: 1.7rem;
			border-width: 2.5px;
		}
		.ss-arm.l {
			left: 0.24rem;
		}
		.ss-arm.r {
			right: 0.24rem;
		}
		.ss-grip {
			width: 0.7rem;
			height: 0.7rem;
			bottom: -0.28rem;
			border-width: 2px;
		}
		.ss-picture {
			min-width: 6.6rem;
			padding: 0.26rem 0.55rem 0.24rem;
			border-width: 3px;
		}
		.ss-picture-art {
			width: 4rem;
			height: 4rem;
		}
		.ss-conveyor {
			max-width: 12rem;
			height: 1.15rem;
			border-width: 2.5px;
		}
		.ss-scan-ind {
			font-size: 0.62rem;
			padding: 0.12rem 0.42rem;
			gap: 0.25rem;
		}
		.ss-scan-dot {
			width: 0.45rem;
			height: 0.45rem;
		}
		.ss-panel {
			padding: 0.34rem 0.4rem 0.4rem;
			gap: 0.18rem;
			border-width: 2.5px;
		}
		.ss-panel-label {
			font-size: 0.58rem;
		}
		.ss-buttons {
			gap: 0.3rem;
		}
		.ss-btn {
			width: 3.4rem;
			height: 3.4rem;
			border-radius: 0.8rem;
			border-width: 2.5px;
		}
		.ss-btn-letter {
			font-size: 1.8rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after,
		.proto-switcher *,
		.proto-switcher *::before,
		.proto-switcher *::after {
			animation: none !important;
			transition: none !important;
		}
		.ls-burst {
			display: none !important;
		}
		.sb-hop {
			display: none !important;
		}
		.sg-arc {
			stroke-dashoffset: 0 !important;
		}
		.ss-beam {
			left: 28%;
			width: 44%;
			opacity: 0.5;
		}
		.ls-option:hover:not(:disabled),
		.sb-basket:hover:not(:disabled) .sb-body,
		.ss-btn:hover:not(:disabled) {
			transform: none;
		}
		.sb-basket.good .sb-body,
		.ss-btn.good {
			transform: none;
		}
	}
</style>
