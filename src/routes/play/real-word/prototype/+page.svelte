<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Real or nonsense redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards,
	 * using only existing shared art (BunnyFace happy + FruitArt fruit.*):
	 *   A Word detective desk — cozy wooden desk with magnifying glass, notebook, lamp,
	 *     plant and bunny detective; the word sits on a case file and Real / Nonsense are
	 *     chunky wooden stamps that thump a green reveal onto the card.
	 *   B Bunny's word bakery — sunny bakery counter with oven, rolling pin, cooling rack,
	 *     shelves and bunny baker; the word sits on a recipe card and Real / Nonsense are
	 *     big tray tags that bake a green word cookie onto the tray while the oven dings.
	 *   C Word-bot checker — toy factory with a friendly boxy robot behind a conveyor word
	 *     scanner; the word sits on a scanner card and console buttons Real / Nonsense send a
	 *     scanner beam across it before the robot screen/face turns green with the answer.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { RealWordId } from '#lib/real-word.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		equationFor,
		friendFor,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/real-word-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const SCAN_MS = 420;
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const SHELF_JARS = [0, 1, 2] as const;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/real-word', { locale }));

	// ── Shared round state (all three mechanics share the four demo boards) ──
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<RealWordId | null>(null);
	let misses = $state(0);
	/** C: scanner beam finished and the robot / card turned green. */
	let scanned = $state(false);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const friend = $derived(friendFor(current.word, current.answer));

	const boardSummary = DEMO_BOARDS.map(
		(b) =>
			`Board ${b.id} Level ${b.level} · ${b.word} · answer ${b.answer} → options ${b.options.join(', ')}`
	).join('; ');

	function optionLabel(value: RealWordId): string {
		return value === 'real' ? m.realword_real() : m.realword_nonsense();
	}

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

	function start(): void {
		timers.clear();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		misses = 0;
		scanned = false;
	}

	function attempt(value: RealWordId): void {
		if (!alive || done || feedback !== null) return;
		picked = value;
		if (value === current.answer) {
			const snapBoard = board;
			feedback = 'correct';
			scanned = false;
			if (iteration === 'C') {
				timers.later(SCAN_MS, () => {
					if (feedback === 'correct') scanned = true;
				});
			}
			timers.later(ADVANCE_MS, () => {
				pips = pips.map((filled, index) => (index === snapBoard ? true : filled));
				feedback = null;
				picked = null;
				scanned = false;
				if (snapBoard + 1 >= DEMO_BOARDS.length) {
					done = true;
				} else {
					board = snapBoard + 1;
				}
			});
		} else {
			misses += 1;
			feedback = 'wrong';
			scanned = false;
			timers.later(WRONG_MS, () => {
				feedback = null;
				picked = null;
			});
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			iteration = key;
			start();
		}
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}

	function cycleVariant(delta: number): void {
		const index = MECHANIC_ORDER.indexOf(iteration);
		const next = MECHANIC_ORDER[(index + delta + MECHANIC_ORDER.length) % MECHANIC_ORDER.length];
		goVariant(next);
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
			cycleVariant(-1);
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			cycleVariant(1);
		}
	}

	onDestroy(() => {
		alive = false;
		timers.clear();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	const helperText = $derived.by(() => {
		if (correct) {
			if (iteration === 'A') return 'Case closed! That word is stamped correctly.';
			if (iteration === 'B') return 'Fresh from the oven! That word card is correct.';
			return scanned ? 'Scan complete! The word-bot checked that word.' : 'Scanning the word card…';
		}
		if (wrongActive) {
			if (iteration === 'A') return 'That stamp does not fit. Try the other stamp.';
			if (iteration === 'B') return 'That tray tag does not fit. Try the other tray.';
			return 'Beep! That button does not match. Try the other one.';
		}
		if (iteration === 'A') return 'Read the word on the case file, then stamp it Real or Nonsense.';
		if (iteration === 'B')
			return 'Read the word card, then tap the Real or Nonsense tray tag to bake it.';
		return 'Read the word on the word-bot screen, then press Real or Nonsense.';
	});

	const statePanel = $derived.by(() => {
		const pickedLabel = picked !== null ? optionLabel(picked) : null;
		return {
			board: `${done ? TOTAL_DEMO_BOARDS : board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done ? '—' : equationFor(current.word),
			progressLabel: 'Checked',
			progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
			choice:
				pickedLabel !== null
					? correct
						? `Picked ${pickedLabel} ✓`
						: wrongActive
							? `Picked ${pickedLabel} · not right`
							: '—'
					: '—',
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});

	const botState = $derived(
		done ? 'idle' : correct ? (scanned ? 'green' : 'scanning') : wrongActive ? 'oops' : 'idle'
	);
</script>

{#snippet sparks(extra: string, left: number, top: number)}
	<span class="rw-burst {extra}" aria-hidden="true" style={`left:${left}%; top:${top}%;`}>
		{#each SPARKS as spark, index (index)}
			<i
				class="rw-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done rw-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="rw-win-art" aria-hidden="true">
			<span class="rw-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="rw-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="rw-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Real or nonsense redesign round 1 (3 mechanics)</title>
</svelte:head>

<div class="proto-shell">
	<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Real or nonsense — mechanics</h1>
		<p>
			Learning goal: <code>realword_desc</code>
			<strong data-prompt="desc">“{m.realword_desc()}”</strong>. Existing game: prompt
			<code>realword_prompt</code>
			(<strong class="proto-prompt" data-prompt="prompt">“{m.realword_prompt()}”</strong>), hint
			<code>realword_hint</code>
			(<strong class="proto-hint" data-prompt="hint">“{m.realword_hint()}”</strong>) and the two
			localized choices <code>realword_real</code> / <code>realword_nonsense</code>
			(<strong data-prompt="real">“{m.realword_real()}”</strong> /
			<strong data-prompt="nonsense">“{m.realword_nonsense()}”</strong>). Four demo boards mirror
			the level ladder (levels 1, 4, 7, 10) and every board is valid against
			<code>REAL_WORD_LEVELS</code>: {boardSummary}. Every board shows the word in big friendly type
			and offers Real / Nonsense buttons.
			<strong>A Word detective desk</strong>
			— a cozy wooden desk with a magnifying glass, notebook, lamp, plant and the shared bunny detective
			with a cap. The target word sits on a case file card in a honey frame; the answer controls are chunky
			wooden Real / Nonsense stamps. A right stamp thumps a green ✓ stamp onto the card with a small friendly
			label/visual, six sparks fly, the bunny hops, and after a 1040 ms honey-pip hold the pip fills and
			advances; a wrong stamp wobbles coral with a 900 ms lock and a counted miss (no fail state).
			<strong>B Bunny's word bakery</strong>
			— a sunny bakery counter with oven, rolling pin, cooling rack, shelves and the shared bunny baker
			with a chef hat. The word sits on a dough recipe card; the answer controls are two big Real / Nonsense
			tray tags. A right tag pops a green word cookie onto the tray, the oven dings, six sparks fly, the
			bunny hops and the honey pip waits empty then fills and advances; a wrong tag wobbles coral for
			the 900 ms lock.
			<strong>C Word-bot checker</strong>
			— a toy factory with a friendly boxy CSS robot (screen face, blinking antenna, arms and body screen)
			behind a conveyor word scanner; the target word sits on a big scanner card under the scanner arch
			and console buttons read Real / Nonsense. A right press sweeps a scanner beam over the word, then
			the robot screen and face turn green with the localized answer word, the arms go up, six sparks
			fly and the honey pip holds 1040 ms; a wrong press wobbles coral with the 900 ms lock. Every right
			answer shows localized <code>correctTap</code> “{m.correctTap()}”, every wrong answer shows
			localized <code>tryAgain</code> “{m.tryAgain()}”. The 4th board win card shows Confetti, three
			stars, realistic apple + watermelon art in a dashed frame and Play again. Shared art only:
			existing <code>BunnyFace</code> happy and <code>FruitArt</code> sticker art — no new art keys, stickers
			or messages.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Real or nonsense round 1 mechanics">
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
				<h2 class="proto-title">{m.realword_name()}</h2>
				<p class="rw-prompt">{m.realword_prompt()}</p>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="rw-pips" aria-hidden="true">
					{#each pips as filled, index (index)}
						<span class="rw-pip" class:full={filled}></span>
					{/each}
				</div>
				<p class="rw-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Word detective desk ──────────────────────────────────── -->
				<div
					class="rw-stage dd-stage"
					data-mechanic="A"
					data-board={board + 1}
					data-word={current.word}
					data-answer={current.answer}
					data-phase={done ? 'done' : 'answer'}
					data-feedback={feedback ?? ''}
					data-stamped={correct ? 'true' : 'false'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="dd-scene" aria-hidden="true">
							<span class="dd-wall"></span>
							<span class="dd-lamp">
								<i class="dd-lamp-glow"></i>
								<i class="dd-lamp-shade"></i>
								<i class="dd-lamp-stem"></i>
								<i class="dd-lamp-base"></i>
							</span>
							<span class="dd-plant">
								<i class="dd-leaf l1"></i><i class="dd-leaf l2"></i><i class="dd-leaf l3"></i>
								<i class="dd-pot"></i>
							</span>
							<span class="dd-notebook"><i class="dd-notebook-rings"></i></span>
							<span class="dd-magnifier">
								<i class="dd-lens"></i><i class="dd-glint"></i><i class="dd-handle"></i>
							</span>
							<span class="dd-desk"></span>
						</div>
						<div class="dd-top">
							<div class="dd-bunny" class:hop={correct} class:oops={wrongActive}>
								<span class="dd-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
								<span class="dd-cap" aria-hidden="true"><i></i></span>
							</div>
							<div class="dd-file" class:good={correct} class:wrong={wrongActive}>
								<span class="dd-tab" aria-hidden="true">CASE FILE</span>
								<div class="dd-paper">
									<span class="dd-word" data-word={current.word}>{current.word}</span>
									{#if correct}
										<span class="dd-reveal" data-reveal-answer={current.answer}>
											<span class="dd-reveal-check" aria-hidden="true">✓</span>
											<span class="dd-reveal-label">{optionLabel(current.answer)}</span>
										</span>
										<span class="dd-friend" data-friend={current.answer}>
											<span class="dd-friend-art" aria-hidden="true">{friend.visual}</span>
											<small>{friend.caption}</small>
										</span>
									{/if}
								</div>
							</div>
						</div>
						<div class="dd-stamps" role="group" aria-label={current.word}>
							{#each current.options as option (option)}
								<button
									type="button"
									class="rw-option dd-option"
									class:good={correct && picked === option}
									class:wrong={wrongActive && picked === option}
									data-answer={option}
									disabled={feedback !== null}
									onclick={() => attempt(option)}
								>
									<span class="dd-stamp">
										<span class="dd-stamp-handle" aria-hidden="true"></span>
										<span class="dd-stamp-label">{optionLabel(option)}</span>
									</span>
								</button>
							{/each}
						</div>
						{#if correct}
							{@render sparks('dd-burst', 50, 30)}
						{/if}
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Bunny's word bakery ─────────────────────────────────── -->
				<div
					class="rw-stage wb-stage"
					data-mechanic="B"
					data-board={board + 1}
					data-word={current.word}
					data-answer={current.answer}
					data-phase={done ? 'done' : 'answer'}
					data-feedback={feedback ?? ''}
					data-baked={correct ? 'true' : 'false'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="wb-scene" aria-hidden="true">
							<span class="wb-wall"></span>
							<span class="wb-window">
								<i class="wb-sun"></i>
								<i class="wb-window-bar v"></i><i class="wb-window-bar h"></i>
							</span>
							<span class="wb-shelf">
								{#each SHELF_JARS as jar (jar)}
									<i class="wb-jar j{jar + 1}"></i>
								{/each}
								<i class="wb-loaf"></i>
							</span>
							<span class="wb-oven" class:ding={correct}>
								<span class="wb-oven-window"><i class="wb-oven-glow"></i></span>
								<span class="wb-oven-handle"></span>
								<span class="wb-ding" data-ding>Ding!</span>
							</span>
							<span class="wb-steam s1"></span><span class="wb-steam s2"></span>
							<span class="wb-rolling-pin"></span>
							<span class="wb-counter"></span>
						</div>
						<div class="wb-top">
							<div class="wb-bunny" class:hop={correct} class:oops={wrongActive}>
								<span class="wb-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
								<span class="wb-chef-hat" aria-hidden="true"><i></i></span>
							</div>
							<div class="wb-card" class:good={correct} class:wrong={wrongActive}>
								<span class="wb-card-tab" aria-hidden="true">RECIPE</span>
								<div class="wb-card-paper">
									<span class="wb-word" data-word={current.word}>{current.word}</span>
									{#if correct}
										<span class="wb-reveal" data-reveal-answer={current.answer}>
											<span class="wb-reveal-check" aria-hidden="true">✓</span>
											<span class="wb-reveal-label">{optionLabel(current.answer)}</span>
										</span>
									{/if}
								</div>
							</div>
						</div>
						<div class="wb-rack">
							<div class="wb-tray" class:full={correct}>
								<span class="wb-cookie" class:pop={correct}>
									{#if correct}
										<span class="wb-cookie-word">{current.word}</span>
										<span class="wb-cookie-check" aria-hidden="true">✓</span>
									{:else}
										<span class="wb-cookie-dot" aria-hidden="true"></span>
									{/if}
								</span>
								{#if correct}
									<span class="wb-friend" data-friend={current.answer}>
										<span class="wb-friend-art" aria-hidden="true">{friend.visual}</span>
										<small>{friend.caption}</small>
									</span>
								{/if}
							</div>
						</div>
						<div class="wb-tags" role="group" aria-label={current.word}>
							{#each current.options as option (option)}
								<button
									type="button"
									class="rw-option wb-option"
									class:good={correct && picked === option}
									class:wrong={wrongActive && picked === option}
									data-answer={option}
									disabled={feedback !== null}
									onclick={() => attempt(option)}
								>
									<span class="wb-tag">
										<span class="wb-tag-hole" aria-hidden="true"></span>
										<span class="wb-tag-label">{optionLabel(option)}</span>
									</span>
								</button>
							{/each}
						</div>
						{#if correct}
							{@render sparks('wb-burst', 50, 42)}
						{/if}
					{/if}
				</div>
			{:else}
				<!-- ── C — Word-bot checker ────────────────────────────────────── -->
				<div
					class="rw-stage wc-stage"
					data-mechanic="C"
					data-board={board + 1}
					data-word={current.word}
					data-answer={current.answer}
					data-phase={done ? 'done' : 'answer'}
					data-feedback={feedback ?? ''}
					data-scanned={scanned ? 'true' : 'false'}
					data-bot-state={botState}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="wc-scene" aria-hidden="true">
							<span class="wc-wall"></span>
							<i class="wc-lamp l1"></i><i class="wc-lamp l2"></i><i class="wc-lamp l3"></i>
							<i class="wc-gear g1">⚙</i><i class="wc-gear g2">⚙</i>
							<i class="wc-pipe p1"></i><i class="wc-pipe p2"></i>
						</div>
						<div class="wc-factory">
							<div
								class="wc-bot"
								class:scanning={correct && !scanned}
								class:green={correct && scanned}
								class:oops={wrongActive}
							>
								<span class="wc-antenna" aria-hidden="true"><i class="wc-antenna-tip"></i></span>
								<div class="wc-bot-head" aria-hidden="true">
									<span class="wc-ear l"></span><span class="wc-ear r"></span>
									<span class="wc-bot-face">
										<i class="wc-eye l"></i><i class="wc-eye r"></i>
										<i class="wc-mouth"></i>
									</span>
								</div>
								<div class="wc-bot-body">
									<span class="wc-arm l" aria-hidden="true"></span>
									<span class="wc-arm r" aria-hidden="true"></span>
									<div class="wc-screen" data-bot-screen>
										{#if correct && scanned}
											<span class="wc-screen-check" aria-hidden="true">✓</span>
											<span class="wc-answer" data-reveal-answer={current.answer}>
												{optionLabel(current.answer)}
											</span>
										{:else}
											<span class="wc-screen-line" aria-hidden="true"></span>
											<span class="wc-screen-word">{current.word}</span>
											<span class="wc-screen-line" aria-hidden="true"></span>
										{/if}
									</div>
									<span class="wc-dots" aria-hidden="true"><i></i><i></i><i></i></span>
								</div>
							</div>
							<div class="wc-conveyor" class:paused={correct}>
								<div class="wc-scanner" class:active={correct}>
									<span class="wc-scanner-post l" aria-hidden="true"></span>
									<span class="wc-scanner-post r" aria-hidden="true"></span>
									<span class="wc-scanner-head" aria-hidden="true">
										<i class="wc-scanner-lens"></i>
									</span>
									{#if correct && !scanned}
										<span class="wc-beam" data-scan-beam aria-hidden="true"></span>
									{/if}
								</div>
								<div
									class="wc-card"
									class:scanning={correct && !scanned}
									class:good={correct && scanned}
									class:wrong={wrongActive}
								>
									<span class="wc-card-word" data-word={current.word}>{current.word}</span>
									{#if correct && scanned}
										<span class="wc-card-check" aria-hidden="true">✓</span>
									{/if}
								</div>
								<div class="wc-belt" aria-hidden="true">
									<span class="wc-roller l"></span><span class="wc-roller r"></span>
								</div>
								<span class="wc-belt-legs" aria-hidden="true"><i></i><i></i></span>
							</div>
							<div class="wc-friend-slot">
								{#if correct && scanned}
									<span class="wc-friend" data-friend={current.answer}>
										<span class="wc-friend-art" aria-hidden="true">{friend.visual}</span>
										<small>{friend.caption}</small>
									</span>
								{/if}
							</div>
						</div>
						<div class="wc-console" role="group" aria-label={current.word}>
							{#each current.options as option (option)}
								<button
									type="button"
									class="rw-option wc-option"
									class:good={correct && picked === option}
									class:wrong={wrongActive && picked === option}
									data-answer={option}
									disabled={feedback !== null}
									onclick={() => attempt(option)}
								>
									<span class="wc-btn">
										<span class="wc-btn-light" aria-hidden="true"></span>
										<span class="wc-btn-label">{optionLabel(option)}</span>
									</span>
								</button>
							{/each}
						</div>
						{#if correct}
							{@render sparks('wc-burst', 50, 26)}
						{/if}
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

	<section class="proto-tray" aria-label="Fruits used across Real or nonsense prototypes">
		<h2>
			Shared fruit stickers reused
			<small>
				10 approved realistic <code>fruit.*</code> stickers for the win art and prototype tray — no
				new art keys or messages in this mechanics round; only shared <code>BunnyFace</code> and
				<code>FruitArt</code> art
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
					aria-pressed={iteration === item.key}
					aria-label={`Switch to ${item.label}`}
					data-tab={item.key}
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
		padding: 0.8rem 0.9rem 4.6rem;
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
		margin: 0.2rem 0 0.05rem;
		text-align: center;
		font-size: 1.75rem;
	}

	.rw-prompt {
		margin: 0 auto 0.15rem;
		text-align: center;
		font-size: 1.02rem;
		font-weight: 800;
		color: #8f5a1e;
	}

	.proto-sub {
		margin: 0 auto 0.45rem;
		max-width: 35rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.86rem;
		line-height: 1.38;
	}

	.feedback {
		min-height: 1.8rem;
		margin: 0.45rem 0 0.1rem;
		text-align: center;
		font-size: 1.35rem;
		font-weight: 800;
		color: transparent;
		transition: color 60ms ease;
	}

	.feedback.good {
		color: #3f8f42;
	}

	.feedback.retry {
		color: #d9534f;
	}

	/* ── Shared pips, helper, stage, options, sparks ───────────────────────── */
	.rw-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.1rem auto 0.35rem;
		padding: 0.28rem 0.55rem;
		border-radius: 0.7rem;
		background: #f3dfbf;
		border: 1.5px dashed #d9b27c;
	}

	.rw-pip {
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		background-color: #fffaf0;
		clip-path: polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%);
		transition: background-color 110ms ease;
	}

	.rw-pip.full {
		background-color: #ffd66e;
	}

	.rw-helper {
		margin: 0 auto 0.55rem;
		max-width: 34rem;
		min-height: 2.35rem;
		display: flex;
		align-items: center;
		justify-content: center;
		text-align: center;
		font-size: 0.84rem;
		font-weight: 700;
		line-height: 1.3;
		padding: 0.28rem 0.75rem;
		border-radius: 0.85rem;
		background: #fff7e6;
		color: #7a4a12;
		border: 1.5px solid #f0dcb4;
		transition:
			background-color 60ms ease,
			color 60ms ease,
			border-color 60ms ease;
	}

	.rw-helper.good {
		background: #eef9ea;
		color: #2d6b32;
		border-color: #b9dfb3;
	}

	.rw-helper.retry {
		background: #fdeceb;
		color: #b93a34;
		border-color: #f2bdb9;
	}

	.rw-stage {
		position: relative;
		overflow: clip;
		border-radius: 1.25rem;
		isolation: isolate;
	}

	.rw-stage[data-phase='done'] {
		min-height: 0;
		padding: 0.4rem 0.4rem 0.6rem;
		display: block;
		background: transparent;
		border-color: transparent;
	}

	.rw-option {
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		cursor: pointer;
		transition:
			transform 140ms ease,
			filter 140ms ease;
	}

	.rw-option:disabled {
		cursor: default;
	}

	.rw-burst {
		position: absolute;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 9;
	}

	.rw-spark {
		position: absolute;
		left: -0.42rem;
		top: -0.42rem;
		width: 0.84rem;
		height: 0.84rem;
		background: #ffc83d;
		clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%);
		animation: rw-spark-fly 640ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	/* ── Shared reveal pill ────────────────────────────────────────────────── */
	.dd-reveal,
	.wb-reveal {
		display: inline-flex;
		align-items: center;
		gap: 0.28rem;
		padding: 0.15rem 0.55rem;
		border-radius: 0.45rem;
		background: #dcf3d5;
		border: 2px solid #5fae62;
		color: #2d6b32;
		font-size: 0.8rem;
		font-weight: 800;
		line-height: 1.2;
		animation: rw-stamp-thump 0.34s cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	.dd-reveal {
		transform-origin: center;
		margin-top: 0.1rem;
	}

	.wb-reveal {
		margin-top: 0.15rem;
		animation-name: rw-pop;
	}

	.dd-reveal-check,
	.wb-reveal-check {
		display: grid;
		place-items: center;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		background: #3f8f42;
		color: #fff;
		font-size: 0.68rem;
		line-height: 1;
	}

	/* ── Done panel ────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		text-align: center;
		padding: 0.85rem 0.4rem 0.9rem;
	}

	.rw-win-art {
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

	.rw-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.rw-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.rw-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.rw-win-stars span:nth-child(2) {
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

	/* ── A — Word detective desk ───────────────────────────────────────────── */
	.dd-stage {
		min-height: 32.5rem;
		padding: 1.15rem 1rem 0.95rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		border: 2.5px solid #d8b384;
		background: linear-gradient(180deg, #f6e7cf 0%, #eed7b6 54%, #d7ab77 100%);
	}

	.dd-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 0;
	}

	.dd-wall {
		position: absolute;
		inset: 0;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.12) 0 0.15rem,
				transparent 0.15rem 2.4rem
			),
			radial-gradient(circle at 30% 25%, rgba(255, 236, 180, 0.55), transparent 55%);
	}

	.dd-desk {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 0;
		height: 46%;
		background:
			repeating-linear-gradient(
				180deg,
				rgba(90, 52, 24, 0.14) 0 0.12rem,
				transparent 0.12rem 2.3rem
			),
			linear-gradient(180deg, #c18752 0%, #a86c3a 60%, #8f5a2c 100%);
		border-top: 4px solid #d9a46a;
		box-shadow: inset 0 0.45rem 0 rgba(255, 255, 255, 0.16);
	}

	.dd-lamp {
		position: absolute;
		left: 4%;
		top: 6%;
		z-index: 1;
		width: 6.5rem;
		height: 10.5rem;
	}

	.dd-lamp-glow {
		position: absolute;
		left: -2.5rem;
		top: 2rem;
		width: 15rem;
		height: 11rem;
		border-radius: 50%;
		background: radial-gradient(
			ellipse at 35% 25%,
			rgba(255, 226, 148, 0.72),
			rgba(255, 226, 148, 0.18) 45%,
			transparent 70%
		);
		animation: rw-lamp-glow 4s ease-in-out infinite;
	}

	.dd-lamp-shade {
		position: absolute;
		left: 1.1rem;
		top: 0;
		width: 3.8rem;
		height: 2.1rem;
		border-radius: 1.9rem 1.9rem 0.25rem 0.25rem;
		background: linear-gradient(180deg, #f7c95c, #e39a2b);
		border: 2px solid #c47f17;
		box-shadow: 0 0.2rem 0 rgba(143, 90, 30, 0.35);
	}

	.dd-lamp-stem {
		position: absolute;
		left: 2.78rem;
		top: 2rem;
		width: 0.42rem;
		height: 6.6rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #8a5a32, #6b4322);
	}

	.dd-lamp-base {
		position: absolute;
		left: 1.5rem;
		top: 8.45rem;
		width: 3rem;
		height: 0.75rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #8a5a32, #6b4322);
	}

	.dd-plant {
		position: absolute;
		right: 4%;
		top: 7%;
		z-index: 1;
		width: 4.2rem;
		height: 5.6rem;
	}

	.dd-leaf {
		position: absolute;
		width: 1.25rem;
		height: 2.5rem;
		border-radius: 70% 30% 60% 40%;
		background: linear-gradient(160deg, #8fce7c, #4f9a52);
		border: 1.5px solid #3d7d42;
		transform-origin: 50% 100%;
		animation: rw-leaf-sway 3.6s ease-in-out infinite;
	}

	.dd-leaf.l1 {
		left: 0.55rem;
		bottom: 1.5rem;
		transform: rotate(-28deg);
	}

	.dd-leaf.l2 {
		left: 1.5rem;
		bottom: 1.65rem;
		animation-delay: -1.1s;
	}

	.dd-leaf.l3 {
		left: 2.35rem;
		bottom: 1.5rem;
		transform: rotate(28deg);
		animation-delay: -2.2s;
	}

	.dd-pot {
		position: absolute;
		left: 0.95rem;
		bottom: 0;
		width: 2.3rem;
		height: 1.6rem;
		border-radius: 0.25rem 0.25rem 0.65rem 0.65rem;
		background: linear-gradient(180deg, #e8846c, #c9654f);
		border: 2px solid #9f4a38;
	}

	.dd-notebook {
		position: absolute;
		right: 6%;
		bottom: 7%;
		z-index: 1;
		width: 6rem;
		height: 4.4rem;
		border-radius: 0.45rem;
		border: 2px solid #d9b27c;
		border-left: 0.38rem solid #e4574f;
		background:
			repeating-linear-gradient(
				180deg,
				transparent 0 0.58rem,
				rgba(120, 175, 225, 0.5) 0.58rem 0.65rem
			),
			#fffdf7;
		box-shadow: 0 0.3rem 0.5rem rgba(90, 55, 20, 0.2);
		transform: rotate(6deg);
	}

	.dd-notebook-rings {
		position: absolute;
		left: 0.18rem;
		right: 0.18rem;
		top: -0.3rem;
		height: 0.45rem;
		background: repeating-linear-gradient(90deg, #7c8bab 0 0.2rem, transparent 0.2rem 0.72rem);
		border-radius: 999px;
	}

	.dd-magnifier {
		position: absolute;
		left: 8%;
		bottom: 8%;
		z-index: 1;
		width: 5rem;
		height: 5rem;
		transform: rotate(-16deg);
	}

	.dd-lens {
		position: absolute;
		left: 0;
		top: 0;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		border: 0.45rem solid #b97a3c;
		background: radial-gradient(
			circle at 34% 30%,
			rgba(255, 255, 255, 0.82),
			rgba(200, 235, 255, 0.35) 46%,
			rgba(255, 255, 255, 0.1) 70%
		);
		box-shadow: 0 0.25rem 0.45rem rgba(90, 55, 20, 0.24);
	}

	.dd-glint {
		position: absolute;
		left: 0.65rem;
		top: 0.55rem;
		width: 0.9rem;
		height: 0.28rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.9);
		transform: rotate(-32deg);
		animation: rw-glint 3.2s ease-in-out infinite;
	}

	.dd-handle {
		position: absolute;
		left: 2.7rem;
		top: 2.7rem;
		width: 0.58rem;
		height: 2.35rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #a8642f, #7a4620);
		border: 1.5px solid #6b3c1b;
		transform: rotate(-45deg);
		transform-origin: top center;
	}

	.dd-top {
		position: relative;
		z-index: 2;
		width: 100%;
		padding-top: 0.4rem;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.75rem;
	}

	.dd-bunny {
		position: relative;
		flex: none;
		width: 4.9rem;
		height: 6rem;
	}

	.dd-bunny.hop {
		animation: rw-hop 0.55s ease both;
	}

	.dd-bunny.oops {
		animation: rw-oops 0.5s ease both;
	}

	.dd-bunny-art {
		position: absolute;
		left: 0;
		bottom: 0;
		display: block;
		width: 4.9rem;
		height: 4.9rem;
	}

	.dd-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dd-cap {
		position: absolute;
		left: 50%;
		top: 1.65rem;
		z-index: 3;
		width: 3.1rem;
		height: 1.35rem;
		border-radius: 1.6rem 1.6rem 0.3rem 0.3rem;
		background: linear-gradient(180deg, #7a5c44, #5b4130);
		border: 2px solid #4a342e;
		box-shadow: 0 0.12rem 0 rgba(40, 25, 10, 0.3);
		transform: translateX(-50%) rotate(-7deg);
	}

	.dd-cap i {
		position: absolute;
		right: -0.95rem;
		bottom: -0.22rem;
		width: 1.75rem;
		height: 0.48rem;
		border-radius: 999px;
		background: #4f3829;
		border: 1.5px solid #3d2b20;
		transform: rotate(9deg);
	}

	.dd-file {
		position: relative;
		flex: 1;
		max-width: 19rem;
		border-radius: 1rem;
		border: 3px solid #b97a3c;
		background: linear-gradient(180deg, #f3d49f, #e6bd7d);
		box-shadow: 0 0.4rem 0 #a86a30;
		padding: 0.7rem 0.55rem 0.55rem;
		transform: rotate(-1deg);
	}

	.dd-file.good {
		border-color: #5fae62;
		background: linear-gradient(180deg, #e8f7e1, #d3edc8);
		box-shadow:
			0 0.4rem 0 #3f8f42,
			0 0 0 0.28rem rgba(255, 214, 110, 0.55);
	}

	.dd-file.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fde7e5, #f8d0cd);
		box-shadow: 0 0.4rem 0 #b93a34;
		animation: rw-wobble 0.45s ease both;
	}

	.dd-tab {
		position: absolute;
		top: -0.95rem;
		left: 0.75rem;
		padding: 0.12rem 0.55rem;
		border-radius: 0.35rem 0.35rem 0 0;
		background: #f5a623;
		border: 2px solid #c47f17;
		border-bottom: none;
		color: #fff;
		font-size: 0.58rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		line-height: 1.3;
	}

	.dd-paper {
		position: relative;
		min-height: 5.9rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.12rem;
		padding: 0.45rem 0.5rem 0.65rem;
		border-radius: 0.65rem;
		border: 2px solid #e8c99a;
		background: #fffdf7;
	}

	.dd-word {
		font-size: clamp(2rem, 6.2vw, 3.1rem);
		font-weight: 800;
		line-height: 1.05;
		letter-spacing: 0.01em;
		color: #4a342e;
	}

	.dd-file.good .dd-word {
		color: #2d6b32;
		text-shadow: 0 0.1rem 0 rgba(95, 174, 98, 0.28);
	}

	.dd-friend {
		position: absolute;
		right: 0.35rem;
		bottom: 0.26rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.02rem;
		padding: 0.1rem 0.3rem;
		border-radius: 0.5rem;
		background: #eef9ea;
		border: 1.5px solid #b9dfb3;
		color: #2d6b32;
		font-size: 0.6rem;
		font-weight: 700;
		line-height: 1.05;
		animation: rw-pop 0.32s ease both;
	}

	.dd-friend-art {
		font-size: 1.1rem;
		line-height: 1;
		color: #3f8f42;
	}

	.dd-friend small {
		font-size: inherit;
	}

	.dd-stamps {
		position: relative;
		z-index: 3;
		width: 100%;
		padding: 0.35rem 0.3rem 0.35rem;
		display: flex;
		justify-content: center;
		gap: 1.1rem;
	}

	.dd-option {
		flex: 0 1 10rem;
		min-width: 8.5rem;
		min-height: 4.6rem;
		padding: 0.45rem 0.2rem 0.35rem;
		border: none;
		background: transparent;
		display: grid;
		place-items: center;
	}

	.dd-stamp {
		position: relative;
		width: 100%;
		min-height: 3.9rem;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0.62rem 0.9rem 0.5rem;
		border-radius: 0.85rem;
		border: 3px solid #9b6a3a;
		background: linear-gradient(180deg, #f6d29d, #dfa863);
		box-shadow:
			0 0.4rem 0 #8f5a2c,
			inset 0 0.15rem 0 rgba(255, 255, 255, 0.35);
		color: #4a2a16;
	}

	.dd-stamp-handle {
		position: absolute;
		top: -0.9rem;
		left: 50%;
		width: 2.7rem;
		height: 1.05rem;
		border-radius: 0.5rem 0.5rem 0.25rem 0.25rem;
		background: linear-gradient(180deg, #b97a3c, #8f5a2c);
		border: 2px solid #7a4a22;
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.25);
		transform: translateX(-50%);
	}

	.dd-stamp-label {
		font-size: 1.4rem;
		font-weight: 800;
		line-height: 1;
	}

	.dd-option.good .dd-stamp {
		background: linear-gradient(180deg, #dff4d8, #a8dd9b);
		border-color: #3f8f42;
		color: #245a28;
		box-shadow:
			0 0.4rem 0 #2d6b32,
			0 0 0 0.32rem rgba(255, 214, 110, 0.75);
		animation: rw-good-pop 0.34s ease both;
	}

	.dd-option.wrong .dd-stamp {
		background: linear-gradient(180deg, #fbe0de, #f2a29d);
		border-color: #d9534f;
		color: #7d241f;
		box-shadow: 0 0.4rem 0 #b93a34;
		animation: rw-wobble 0.45s ease both;
	}

	.dd-burst {
		left: 50%;
		top: 31%;
	}

	/* ── B — Bunny's word bakery ───────────────────────────────────────────── */
	.wb-stage {
		min-height: 32.5rem;
		padding: 1.15rem 1rem 0.95rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;
		gap: 0.7rem;
		border: 2.5px solid #ecd09a;
		background: linear-gradient(180deg, #fff7df 0%, #ffe8c2 60%, #f6d7a4 100%);
	}

	.wb-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 0;
	}

	.wb-wall {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(circle at 78% 12%, rgba(255, 236, 170, 0.75), transparent 42%),
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.2) 0 0.15rem, transparent 0.15rem 3rem);
	}

	.wb-window {
		position: absolute;
		left: 4%;
		top: 5%;
		width: 7.4rem;
		height: 5.4rem;
		border-radius: 0.9rem;
		border: 4px solid #c98f58;
		background: linear-gradient(180deg, #7cc4ff 0%, #b9e4ff 58%, #e7f7d8 100%);
		box-shadow:
			inset 0 0 0 2px #fff7ec,
			0 0.25rem 0 #a86e3c;
		overflow: hidden;
	}

	.wb-sun {
		position: absolute;
		left: 1.1rem;
		top: 0.75rem;
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #fff3b0, #f9b02a 64%, #f08a1c 100%);
		box-shadow:
			0 0 0 0.24rem rgba(255, 225, 130, 0.5),
			0 0 0.8rem rgba(255, 196, 70, 0.85);
		animation: rw-sun-pulse 2.8s ease-in-out infinite;
	}

	.wb-window-bar {
		position: absolute;
		background: #fff7ec;
		opacity: 0.92;
		z-index: 2;
	}

	.wb-window-bar.v {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.26rem;
		transform: translateX(-50%);
	}

	.wb-window-bar.h {
		left: 0;
		right: 0;
		top: 54%;
		height: 0.26rem;
		transform: translateY(-50%);
	}

	.wb-shelf {
		position: absolute;
		right: 4%;
		top: 6%;
		width: 9rem;
		height: 5.6rem;
		border-radius: 0.65rem;
		background:
			linear-gradient(180deg, transparent 0 2.3rem, #a86e3c 2.3rem 2.65rem, transparent 2.65rem),
			linear-gradient(180deg, transparent 0 4.55rem, #a86e3c 4.55rem 4.9rem, transparent 4.9rem),
			linear-gradient(180deg, rgba(255, 245, 220, 0.5), rgba(240, 210, 160, 0.35));
		border: 2px solid #d9b27c;
		box-shadow: 0 0.2rem 0 rgba(168, 110, 60, 0.25);
	}

	.wb-jar {
		position: absolute;
		bottom: 3.35rem;
		width: 1.25rem;
		height: 1.65rem;
		border-radius: 0.28rem 0.28rem 0.45rem 0.45rem;
		border: 2px solid #9f6a3a;
		background: linear-gradient(180deg, #ffd66e, #f5a623);
	}

	.wb-jar::before {
		content: '';
		position: absolute;
		left: 15%;
		right: 15%;
		top: -0.34rem;
		height: 0.34rem;
		border-radius: 0.2rem 0.2rem 0 0;
		background: #b97a3c;
	}

	.wb-jar.j1 {
		left: 0.6rem;
	}

	.wb-jar.j2 {
		left: 2.15rem;
		background: linear-gradient(180deg, #ffb3ad, #e4574f);
	}

	.wb-jar.j3 {
		left: 3.75rem;
		background: linear-gradient(180deg, #d6c0f0, #9b7ed9);
	}

	.wb-loaf {
		position: absolute;
		right: 0.55rem;
		bottom: 0.55rem;
		width: 2.4rem;
		height: 1.35rem;
		border-radius: 1.2rem 1.2rem 0.4rem 0.4rem;
		background: linear-gradient(180deg, #e8b06c, #c98a44);
		border: 2px solid #9f6a3a;
		box-shadow: inset 0 0.18rem 0 rgba(255, 255, 255, 0.35);
	}

	.wb-oven {
		position: absolute;
		left: 5%;
		bottom: 24%;
		width: 6.8rem;
		height: 5.9rem;
		border-radius: 1rem;
		border: 3px solid #b5743e;
		background: linear-gradient(180deg, #e8eef5, #b8c8d8);
		box-shadow: 0 0.35rem 0 #8f5a2c;
	}

	.wb-oven.ding {
		border-color: #5fae62;
		box-shadow:
			0 0.35rem 0 #3f8f42,
			0 0 0 0.3rem rgba(255, 214, 110, 0.6);
	}

	.wb-oven-window {
		position: absolute;
		left: 50%;
		top: 0.85rem;
		width: 4.4rem;
		height: 2.6rem;
		border-radius: 0.6rem;
		border: 3px solid #8f5a2c;
		background: #5a3a2a;
		overflow: hidden;
		transform: translateX(-50%);
	}

	.wb-oven-glow {
		position: absolute;
		inset: 0;
		background: radial-gradient(circle at 50% 70%, #ffb347, #c45a1d 70%);
		opacity: 0.55;
		animation: rw-oven-glow 2.4s ease-in-out infinite;
	}

	.wb-oven.ding .wb-oven-glow {
		opacity: 1;
		background: radial-gradient(circle at 50% 60%, #fff0a6, #ffb347 45%, #e07a1f 80%);
	}

	.wb-oven-handle {
		position: absolute;
		left: 50%;
		bottom: 0.62rem;
		width: 3.6rem;
		height: 0.42rem;
		border-radius: 999px;
		background: #7c8bab;
		border: 1.5px solid #5d6b8c;
		transform: translateX(-50%);
	}

	.wb-ding {
		position: absolute;
		right: -1.55rem;
		top: -1.05rem;
		padding: 0.1rem 0.5rem;
		border-radius: 999px;
		background: #ffd66e;
		border: 2px solid #c47f17;
		color: #7a4a12;
		font-size: 0.68rem;
		font-weight: 800;
		line-height: 1.3;
		opacity: 0;
		transform: scale(0.6);
	}

	.wb-oven.ding .wb-ding {
		opacity: 1;
		transform: scale(1) rotate(-6deg);
		animation: rw-pop 0.34s ease both;
	}

	.wb-steam {
		position: absolute;
		left: 24%;
		top: 15%;
		width: 0.55rem;
		height: 2rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.85), transparent);
		animation: rw-steam 3s ease-in-out infinite;
	}

	.wb-steam.s1 {
		left: 22%;
		top: 14%;
	}

	.wb-steam.s2 {
		left: 28%;
		top: 12%;
		animation-delay: -1.4s;
	}

	.wb-rolling-pin {
		position: absolute;
		right: 7%;
		bottom: 12%;
		width: 6rem;
		height: 1.65rem;
		border-radius: 999px;
		border: 2px solid #a86e3c;
		background: linear-gradient(90deg, #b97a3c 0 22%, #f1d3a4 22% 78%, #b97a3c 78% 100%);
		box-shadow: 0 0.25rem 0.4rem rgba(90, 55, 20, 0.2);
		transform: rotate(-14deg);
	}

	.wb-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 28%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(143, 90, 44, 0.12) 0 0.12rem,
				transparent 0.12rem 3.4rem
			),
			linear-gradient(180deg, #f0d2a2 0%, #d9ad72 100%);
		border-top: 4px solid #b97a3c;
		box-shadow: inset 0 0.35rem 0 rgba(255, 255, 255, 0.28);
	}

	.wb-top {
		position: relative;
		z-index: 2;
		width: 100%;
		padding-top: 0.35rem;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.75rem;
	}

	.wb-bunny {
		position: relative;
		flex: none;
		width: 4.9rem;
		height: 6rem;
	}

	.wb-bunny.hop {
		animation: rw-hop 0.55s ease both;
	}

	.wb-bunny.oops {
		animation: rw-oops 0.5s ease both;
	}

	.wb-bunny-art {
		position: absolute;
		left: 0;
		bottom: 0;
		display: block;
		width: 4.9rem;
		height: 4.9rem;
	}

	.wb-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.wb-chef-hat {
		position: absolute;
		left: 50%;
		top: 1.35rem;
		z-index: 3;
		width: 2.9rem;
		height: 1.7rem;
		border-radius: 1.3rem 1.3rem 0.4rem 0.4rem;
		background: #fffdf7;
		border: 2px solid #e3d3bb;
		box-shadow: 0 0.14rem 0 rgba(160, 120, 70, 0.25);
		transform: translateX(-50%) rotate(-4deg);
	}

	.wb-chef-hat::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.62rem;
		width: 2.15rem;
		height: 1.2rem;
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid #e3d3bb;
		transform: translateX(-50%);
	}

	.wb-chef-hat i {
		position: absolute;
		left: 0.2rem;
		right: 0.2rem;
		bottom: 0.28rem;
		height: 0.22rem;
		border-radius: 999px;
		background: #efe0ca;
	}

	.wb-card {
		position: relative;
		flex: 1;
		max-width: 19rem;
		border-radius: 1rem;
		border: 3px solid #d9a85c;
		background: linear-gradient(180deg, #fff9e8, #ffecc4);
		box-shadow: 0 0.4rem 0 #b97a3c;
		padding: 0.7rem 0.55rem 0.55rem;
		transform: rotate(0.8deg);
	}

	.wb-card.good {
		border-color: #5fae62;
		background: linear-gradient(180deg, #edf9e6, #d8f0ce);
		box-shadow:
			0 0.4rem 0 #3f8f42,
			0 0 0 0.28rem rgba(255, 214, 110, 0.55);
	}

	.wb-card.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fde7e5, #f8d0cd);
		box-shadow: 0 0.4rem 0 #b93a34;
		animation: rw-wobble 0.45s ease both;
	}

	.wb-card-tab {
		position: absolute;
		top: -0.95rem;
		left: 0.75rem;
		padding: 0.12rem 0.55rem;
		border-radius: 0.35rem 0.35rem 0 0;
		background: #e8846c;
		border: 2px solid #c4634c;
		border-bottom: none;
		color: #fff;
		font-size: 0.58rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		line-height: 1.3;
	}

	.wb-card-paper {
		position: relative;
		min-height: 5.9rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.1rem;
		padding: 0.45rem 0.5rem 0.5rem;
		border-radius: 0.65rem;
		border: 2px dashed #e0b77a;
		background: #fffdf7;
	}

	.wb-word {
		font-size: clamp(2rem, 6.2vw, 3.1rem);
		font-weight: 800;
		line-height: 1.05;
		letter-spacing: 0.01em;
		color: #4a342e;
	}

	.wb-card.good .wb-word {
		color: #2d6b32;
		text-shadow: 0 0.1rem 0 rgba(95, 174, 98, 0.28);
	}

	.wb-rack {
		position: relative;
		z-index: 2;
		width: 100%;
		display: flex;
		justify-content: center;
		padding: 0.25rem 0 0.1rem;
	}

	.wb-tray {
		position: relative;
		width: 15.5rem;
		height: 4.2rem;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 0.9rem;
		border: 3px solid #b97a3c;
		background: repeating-linear-gradient(90deg, #e7c391 0 0.35rem, #f4ddb4 0.35rem 0.7rem);
		box-shadow:
			0 0.35rem 0 #8f5a2c,
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.35);
	}

	.wb-tray.full {
		border-color: #3f8f42;
		background: linear-gradient(180deg, #e3f5da, #c4e7b6);
		box-shadow:
			0 0.35rem 0 #2d6b32,
			0 0 0 0.3rem rgba(255, 214, 110, 0.55);
		animation: rw-good-pop 0.34s ease both;
	}

	.wb-cookie {
		position: relative;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		border: 2px solid #a86a30;
		background: radial-gradient(circle at 35% 30%, #f7d9a0, #d9a35c 70%, #b97a3c);
		box-shadow: inset 0 0.15rem 0 rgba(255, 255, 255, 0.4);
		display: grid;
		place-items: center;
	}

	.wb-cookie-dot {
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 50%;
		background: #a86a30;
		opacity: 0.55;
	}

	.wb-cookie.pop {
		border-color: #3f8f42;
		background: radial-gradient(circle at 35% 30%, #e3f7d8, #9fd68f 70%, #5fae62);
		box-shadow:
			0 0 0 0.25rem rgba(255, 214, 110, 0.65),
			inset 0 0.15rem 0 rgba(255, 255, 255, 0.45);
		animation: wb-cookie-pop 0.36s cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	.wb-cookie-word {
		max-width: 2.45rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: #215524;
		font-size: 0.62rem;
		font-weight: 800;
		line-height: 1;
	}

	.wb-cookie-check {
		position: absolute;
		right: -0.28rem;
		top: -0.28rem;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: #3f8f42;
		border: 1.5px solid #fff;
		color: #fff;
		font-size: 0.6rem;
		font-weight: 800;
		display: grid;
		place-items: center;
		line-height: 1;
		animation: rw-pop 0.3s ease both;
	}

	.wb-friend {
		position: absolute;
		right: 0.4rem;
		top: 50%;
		transform: translateY(-50%);
		display: inline-flex;
		align-items: center;
		gap: 0.22rem;
		padding: 0.14rem 0.45rem;
		border-radius: 999px;
		background: #eef9ea;
		border: 1.5px solid #b9dfb3;
		color: #2d6b32;
		font-size: 0.6rem;
		font-weight: 700;
		line-height: 1.1;
		white-space: nowrap;
		animation: rw-pop 0.32s ease both;
	}

	.wb-friend-art {
		font-size: 0.95rem;
		line-height: 1;
		color: #3f8f42;
	}

	.wb-friend small {
		font-size: inherit;
	}

	.wb-tags {
		position: relative;
		z-index: 3;
		width: 100%;
		padding: 0.2rem 0.3rem 0.3rem;
		display: flex;
		justify-content: center;
		gap: 1rem;
	}

	.wb-option {
		flex: 0 1 10rem;
		min-width: 8.5rem;
		min-height: 4.4rem;
		padding: 0.25rem 0.2rem;
		border: none;
		background: transparent;
		display: grid;
		place-items: center;
	}

	.wb-tag {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.42rem;
		min-height: 3.4rem;
		padding: 0.55rem 0.95rem 0.55rem 0.75rem;
		border-radius: 0.6rem 0.6rem 0.6rem 0.3rem;
		border: 3px solid #b97a3c;
		background: linear-gradient(180deg, #f8ddb0, #ecbe7c);
		box-shadow: 0 0.35rem 0 #a86a30;
		color: #4a2a16;
	}

	.wb-tag::before {
		content: '';
		position: absolute;
		left: -0.62rem;
		top: 50%;
		width: 0.85rem;
		height: 0.85rem;
		border: 2px solid #b97a3c;
		border-right-color: transparent;
		border-radius: 50%;
		transform: translateY(-50%) rotate(14deg);
	}

	.wb-tag-hole {
		flex: none;
		width: 0.78rem;
		height: 0.78rem;
		border-radius: 50%;
		background: #fff7ec;
		border: 2px solid #a86a30;
		box-shadow: inset 0 0.08rem 0.15rem rgba(74, 44, 42, 0.22);
	}

	.wb-tag-label {
		font-size: 1.35rem;
		font-weight: 800;
		line-height: 1;
	}

	.wb-option.good .wb-tag {
		background: linear-gradient(180deg, #dff4d8, #a8dd9b);
		border-color: #3f8f42;
		color: #245a28;
		box-shadow:
			0 0.35rem 0 #2d6b32,
			0 0 0 0.32rem rgba(255, 214, 110, 0.75);
		animation: rw-good-pop 0.34s ease both;
	}

	.wb-option.good .wb-tag::before {
		border-color: #3f8f42;
		border-right-color: transparent;
	}

	.wb-option.wrong .wb-tag {
		background: linear-gradient(180deg, #fbe0de, #f2a29d);
		border-color: #d9534f;
		color: #7d241f;
		box-shadow: 0 0.35rem 0 #b93a34;
		animation: rw-wobble 0.45s ease both;
	}

	.wb-option.wrong .wb-tag::before {
		border-color: #d9534f;
		border-right-color: transparent;
	}

	.wb-burst {
		left: 50%;
		top: 39%;
	}

	/* ── C — Word-bot checker ──────────────────────────────────────────────── */
	.wc-stage {
		min-height: 34rem;
		padding: 1.1rem 1rem 0.9rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;
		gap: 0.55rem;
		border: 2.5px solid #c9d6ee;
		background: linear-gradient(180deg, #eef4ff 0%, #dfe8fb 62%, #cbd8f2 100%);
	}

	.wc-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 0;
	}

	.wc-wall {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(circle at 20% 15%, rgba(255, 255, 255, 0.7), transparent 42%),
			radial-gradient(#c3d2ee 0.09rem, transparent 0.1rem);
		background-size:
			auto,
			1.35rem 1.35rem;
	}

	.wc-lamp {
		position: absolute;
		top: 0;
		width: 2.1rem;
		height: 1.2rem;
		border-radius: 0 0 1rem 1rem;
		background: linear-gradient(180deg, #f5a623, #ffd66e);
		border: 2px solid #c47f17;
		border-top: none;
		box-shadow: 0 0.4rem 0.8rem rgba(255, 214, 110, 0.65);
		animation: wc-lamp-glow 3.2s ease-in-out infinite;
	}

	.wc-lamp.l1 {
		left: 8%;
	}

	.wc-lamp.l2 {
		left: 50%;
		transform: translateX(-50%);
		animation-delay: -1.1s;
	}

	.wc-lamp.l3 {
		right: 8%;
		animation-delay: -2.2s;
	}

	.wc-gear {
		position: absolute;
		color: #9fb0d0;
		font-size: 2.1rem;
		line-height: 1;
		animation: wc-gear-spin 9s linear infinite;
		transform-origin: center;
	}

	.wc-gear.g1 {
		right: 4%;
		top: 4.5rem;
	}

	.wc-gear.g2 {
		left: 4%;
		top: 6.2rem;
		font-size: 1.55rem;
		animation-direction: reverse;
	}

	.wc-pipe {
		position: absolute;
		background: linear-gradient(180deg, #9fb0d0, #8296ba);
		border: 1.5px solid #7c8bab;
		opacity: 0.65;
	}

	.wc-pipe.p1 {
		left: 0;
		right: 0;
		top: 2.35rem;
		height: 0.42rem;
		border-left: none;
		border-right: none;
	}

	.wc-pipe.p2 {
		right: 1.1rem;
		top: 2.35rem;
		bottom: 0;
		width: 0.42rem;
		border-top: none;
		border-bottom: none;
	}

	.wc-factory {
		position: relative;
		z-index: 2;
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.35rem;
	}

	.wc-bot {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 0.55rem;
	}

	.wc-bot.scanning {
		animation: wc-scan-pulse 0.6s ease-in-out infinite alternate;
	}

	.wc-bot.green {
		animation: wc-bot-cheer 0.55s ease both;
	}

	.wc-bot.oops {
		animation: rw-wobble 0.45s ease both;
	}

	.wc-antenna {
		position: relative;
		width: 0.22rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #7c8bab;
	}

	.wc-antenna-tip {
		position: absolute;
		left: 50%;
		top: -0.62rem;
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffffff, #ffd66e 55%, #f08a1c);
		border: 2px solid #c4841a;
		transform: translateX(-50%);
		animation: wc-antenna-blink 1.8s ease-in-out infinite;
	}

	.wc-bot.green .wc-antenna-tip {
		background: radial-gradient(circle at 35% 30%, #ffffff, #8fe08a 55%, #3f8f42);
		border-color: #2f8735;
		animation: wc-antenna-blink 0.32s ease-in-out infinite;
	}

	.wc-bot.oops .wc-antenna-tip {
		background: radial-gradient(circle at 35% 30%, #ffffff, #ffb3ad 55%, #e4574f);
		border-color: #b93a34;
		animation: none;
	}

	.wc-bot-head {
		position: relative;
		margin-top: 0.35rem;
		width: 8.2rem;
		height: 4.1rem;
		display: grid;
		place-items: center;
		border-radius: 1.4rem;
		border: 3px solid #7c8bab;
		background: linear-gradient(180deg, #c7d4ea, #9fb0d0);
		box-shadow:
			0 0.25rem 0 #66779a,
			inset 0 0.15rem 0 rgba(255, 255, 255, 0.5);
	}

	.wc-bot.green .wc-bot-head {
		border-color: #3f8f42;
		box-shadow:
			0 0.25rem 0 #2d6b32,
			inset 0 0.15rem 0 rgba(255, 255, 255, 0.5);
	}

	.wc-bot.oops .wc-bot-head {
		border-color: #d9534f;
		box-shadow: 0 0.25rem 0 #b93a34;
	}

	.wc-ear {
		position: absolute;
		top: 50%;
		width: 0.8rem;
		height: 1.35rem;
		border-radius: 0.35rem;
		background: #9fb0d0;
		border: 3px solid #7c8bab;
		transform: translateY(-50%);
	}

	.wc-ear.l {
		left: -0.72rem;
	}

	.wc-ear.r {
		right: -0.72rem;
	}

	.wc-bot-face {
		width: 6.2rem;
		height: 2.8rem;
		border-radius: 0.9rem;
		border: 2.5px solid #1f2740;
		background: #2b3550;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.9rem;
		position: relative;
	}

	.wc-eye {
		width: 0.68rem;
		height: 0.8rem;
		border-radius: 50%;
		background: #9fe3ff;
		box-shadow: 0 0 0.3rem rgba(159, 227, 255, 0.7);
	}

	.wc-mouth {
		position: absolute;
		left: 50%;
		bottom: 0.38rem;
		width: 1.3rem;
		height: 0.42rem;
		border-radius: 0 0 0.7rem 0.7rem;
		background: #9fe3ff;
		transform: translateX(-50%);
	}

	.wc-bot.green .wc-bot-face {
		background: #1f4a2c;
		border-color: #173e23;
	}

	.wc-bot.green .wc-eye,
	.wc-bot.green .wc-mouth {
		background: #b9ffb0;
		box-shadow: 0 0 0.35rem rgba(185, 255, 176, 0.8);
	}

	.wc-bot.oops .wc-bot-face {
		background: #6b1f22;
		border-color: #561619;
		animation: rw-wobble 0.45s ease both;
	}

	.wc-bot.oops .wc-eye,
	.wc-bot.oops .wc-mouth {
		background: #ffd6d0;
		box-shadow: none;
	}

	.wc-bot-body {
		position: relative;
		margin-top: 0.45rem;
		width: 12rem;
		padding: 0.55rem 0.55rem 0.4rem;
		border-radius: 1.2rem;
		border: 3px solid #7c8bab;
		background: linear-gradient(180deg, #d7e2f3, #b3c4e0);
		box-shadow:
			0 0.35rem 0 #66779a,
			inset 0 0.15rem 0 rgba(255, 255, 255, 0.55);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
	}

	.wc-bot.green .wc-bot-body {
		border-color: #3f8f42;
		box-shadow:
			0 0.35rem 0 #2d6b32,
			0 0 0 0.28rem rgba(255, 214, 110, 0.5);
	}

	.wc-bot.oops .wc-bot-body {
		border-color: #d9534f;
		box-shadow: 0 0.35rem 0 #b93a34;
	}

	.wc-arm {
		position: absolute;
		top: 0.8rem;
		width: 0.55rem;
		height: 2.8rem;
		border-radius: 999px;
		border: 2px solid #66779a;
		background: linear-gradient(180deg, #9fb0d0, #7c8bab);
		transform-origin: 50% 10%;
	}

	.wc-arm::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.38rem;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #c47f17;
		transform: translateX(-50%);
	}

	.wc-arm.l {
		left: -0.72rem;
		transform: rotate(16deg);
	}

	.wc-arm.r {
		right: -0.72rem;
		transform: rotate(-16deg);
	}

	.wc-bot.green .wc-arm.l {
		transform: rotate(148deg);
	}

	.wc-bot.green .wc-arm.r {
		transform: rotate(-148deg);
	}

	.wc-bot.oops .wc-arm.l {
		transform: rotate(42deg);
	}

	.wc-bot.oops .wc-arm.r {
		transform: rotate(-42deg);
	}

	.wc-screen {
		width: 100%;
		min-height: 4.1rem;
		padding: 0.35rem 0.5rem;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.42rem;
		border-radius: 0.75rem;
		border: 2.5px solid #e0b264;
		background: #fff4d6;
	}

	.wc-bot.scanning .wc-screen {
		animation: wc-scan-pulse 0.6s ease-in-out infinite alternate;
	}

	.wc-bot.green .wc-screen {
		background: #dff5d8;
		border-color: #5fae62;
		animation: none;
	}

	.wc-bot.oops .wc-screen {
		background: #fde7e5;
		border-color: #e4574f;
		animation: none;
	}

	.wc-screen-line {
		width: 0.28rem;
		height: 0.55rem;
		border-radius: 999px;
		background: #e0b264;
		opacity: 0.7;
	}

	.wc-bot.oops .wc-screen-line {
		background: #e4574f;
	}

	.wc-screen-word,
	.wc-answer {
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		padding: 0 0.15rem;
		font-size: clamp(1.9rem, 6vw, 2.8rem);
		font-weight: 800;
		line-height: 1;
		color: #4a342e;
	}

	.wc-answer {
		font-size: 1.85rem;
	}

	.wc-bot.oops .wc-screen-word {
		color: #b93a34;
	}

	.wc-bot.green .wc-answer {
		color: #2d6b32;
	}

	.wc-screen-check {
		flex: none;
		width: 1.5rem;
		height: 1.5rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: #3f8f42;
		color: #fff;
		font-size: 0.85rem;
		font-weight: 800;
		line-height: 1;
		animation: rw-pop 0.3s ease both;
	}

	.wc-dots {
		display: flex;
		gap: 0.3rem;
	}

	.wc-dots i {
		width: 0.38rem;
		height: 0.38rem;
		border-radius: 50%;
		background: #7c8bab;
	}

	.wc-bot.green .wc-dots i {
		background: #3f8f42;
	}

	.wc-bot.oops .wc-dots i {
		background: #d9534f;
	}

	.wc-conveyor {
		position: relative;
		width: 100%;
		max-width: 20rem;
		margin-top: 0.15rem;
		padding-bottom: 1.15rem;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.wc-scanner {
		position: absolute;
		left: 50%;
		top: -0.2rem;
		width: 18rem;
		height: 8.6rem;
		transform: translateX(-50%);
		pointer-events: none;
		z-index: 3;
	}

	.wc-scanner-post {
		position: absolute;
		top: 1.1rem;
		bottom: 1.35rem;
		width: 0.6rem;
		border-radius: 0.3rem;
		border: 2px solid #66779a;
		background: linear-gradient(180deg, #a7b8d6, #8296ba);
	}

	.wc-scanner-post.l {
		left: 0;
	}

	.wc-scanner-post.r {
		right: 0;
	}

	.wc-scanner-head {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1.1rem;
		display: grid;
		place-items: center;
		border-radius: 0.55rem;
		border: 2.5px solid #66779a;
		background: linear-gradient(180deg, #c7d4ea, #9fb0d0);
	}

	.wc-scanner-lens {
		width: 3.8rem;
		height: 0.42rem;
		border-radius: 999px;
		background: #26314d;
		box-shadow: 0 0 0.35rem rgba(90, 169, 230, 0.7);
	}

	.wc-scanner.active .wc-scanner-head {
		border-color: #3f8f42;
		box-shadow: 0 0 0 0.2rem rgba(95, 174, 98, 0.25);
	}

	.wc-scanner.active .wc-scanner-lens {
		background: #6fe08a;
		box-shadow: 0 0 0.5rem rgba(111, 224, 138, 0.9);
	}

	.wc-beam {
		position: absolute;
		left: 50%;
		top: 1.25rem;
		width: 6.8rem;
		height: 5.2rem;
		border-radius: 0.2rem;
		background: linear-gradient(
			180deg,
			rgba(111, 224, 138, 0.68),
			rgba(111, 224, 138, 0.2) 70%,
			rgba(111, 224, 138, 0)
		);
		clip-path: polygon(28% 0, 72% 0, 100% 100%, 0 100%);
		transform: translateX(-50%);
		transform-origin: top center;
		animation: wc-beam-sweep 0.42s ease-in-out both;
	}

	.wc-card {
		position: relative;
		z-index: 2;
		width: 12rem;
		min-height: 5rem;
		margin-top: 1.3rem;
		padding: 0.55rem 0.7rem;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		border-radius: 1rem;
		border: 3px solid #d9a85c;
		background: #fffaf0;
		box-shadow:
			0 0.35rem 0 #b97a3c,
			0 0 0 0.35rem rgba(197, 214, 240, 0.55);
	}

	.wc-card.scanning {
		animation: wc-card-jiggle 0.42s ease-in-out both;
	}

	.wc-card.good {
		border-color: #3f8f42;
		background: #e9f7e0;
		box-shadow:
			0 0.35rem 0 #2d6b32,
			0 0 0 0.35rem rgba(255, 214, 110, 0.6);
		animation: rw-good-pop 0.34s ease both;
	}

	.wc-card.wrong {
		border-color: #e4574f;
		background: #fde7e5;
		box-shadow: 0 0.35rem 0 #b93a34;
		animation: rw-wobble 0.45s ease both;
	}

	.wc-card-word {
		font-size: clamp(2rem, 6vw, 2.9rem);
		font-weight: 800;
		line-height: 1.05;
		color: #4a342e;
	}

	.wc-card.good .wc-card-word {
		color: #2d6b32;
	}

	.wc-card.wrong .wc-card-word {
		color: #b93a34;
	}

	.wc-card-check {
		flex: none;
		width: 1.6rem;
		height: 1.6rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: #3f8f42;
		color: #fff;
		font-size: 0.85rem;
		font-weight: 800;
		line-height: 1;
		animation: rw-pop 0.3s ease both;
	}

	.wc-belt {
		width: 15rem;
		height: 2rem;
		margin-top: 0.55rem;
		border-radius: 999px;
		border: 3px solid #66779a;
		background: repeating-linear-gradient(90deg, #5d6b8c 0 1.1rem, #7c8bab 1.1rem 2.2rem);
		background-size: 2.2rem 100%;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.18),
			0 0.25rem 0 #4f5b78;
		position: relative;
		animation: wc-belt-roll 1.4s linear infinite;
	}

	.wc-conveyor.paused .wc-belt {
		animation-play-state: paused;
	}

	.wc-roller {
		position: absolute;
		top: 50%;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		border: 2px solid #5d6b8c;
		background: radial-gradient(circle at 35% 30%, #e9eef8, #8a9bbc);
		transform: translateY(-50%);
	}

	.wc-roller.l {
		left: -0.65rem;
	}

	.wc-roller.r {
		right: -0.65rem;
	}

	.wc-belt-legs {
		position: absolute;
		left: 1.3rem;
		right: 1.3rem;
		bottom: 0;
		display: flex;
		justify-content: space-between;
	}

	.wc-belt-legs i {
		width: 1rem;
		height: 1.15rem;
		border-radius: 0 0 0.35rem 0.35rem;
		border: 2px solid #66779a;
		background: #8296ba;
	}

	.wc-friend-slot {
		position: relative;
		z-index: 3;
		min-height: 1.55rem;
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		margin-top: -0.15rem;
	}

	.wc-friend {
		display: inline-flex;
		align-items: center;
		gap: 0.28rem;
		padding: 0.16rem 0.55rem;
		border-radius: 999px;
		background: #eef9ea;
		border: 1.5px solid #b9dfb3;
		color: #2d6b32;
		font-size: 0.66rem;
		font-weight: 700;
		line-height: 1.1;
		white-space: nowrap;
		animation: rw-pop 0.32s ease both;
	}

	.wc-friend-art {
		font-size: 1rem;
		line-height: 1;
		color: #3f8f42;
	}

	.wc-friend small {
		font-size: inherit;
	}

	.wc-console {
		position: relative;
		z-index: 4;
		width: 100%;
		padding: 0.1rem 0.3rem 0.2rem;
		display: flex;
		justify-content: center;
		gap: 1rem;
	}

	.wc-option {
		flex: 0 1 10rem;
		min-width: 8.5rem;
		min-height: 4.4rem;
		padding: 0.25rem 0.2rem;
		border: none;
		background: transparent;
		display: grid;
		place-items: center;
	}

	.wc-btn {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.42rem;
		min-height: 3.5rem;
		padding: 0.55rem 1.15rem;
		border-radius: 0.9rem;
		border: 3px solid #6b7a9c;
		background: linear-gradient(180deg, #eef3ff, #c3d0ea);
		box-shadow:
			0 0.38rem 0 #5d6b8c,
			inset 0 0.15rem 0 rgba(255, 255, 255, 0.7);
		color: #35415f;
	}

	.wc-btn-light {
		flex: none;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		border: 1.5px solid #3f8f42;
		background: #7fe08f;
		box-shadow: 0 0 0.3rem rgba(127, 224, 143, 0.8);
	}

	.wc-btn-label {
		font-size: 1.35rem;
		font-weight: 800;
		line-height: 1;
	}

	.wc-option.good .wc-btn {
		border-color: #3f8f42;
		background: linear-gradient(180deg, #dff4d8, #a8dd9b);
		box-shadow:
			0 0.38rem 0 #2d6b32,
			0 0 0 0.32rem rgba(255, 214, 110, 0.75);
		color: #245a28;
		animation: rw-good-pop 0.34s ease both;
	}

	.wc-option.wrong .wc-btn {
		border-color: #d9534f;
		background: linear-gradient(180deg, #fbe0de, #f2a29d);
		box-shadow: 0 0.38rem 0 #b93a34;
		color: #7d241f;
		animation: rw-wobble 0.45s ease both;
	}

	.wc-option.wrong .wc-btn-light {
		border-color: #b93a34;
		background: #ffb3ad;
		box-shadow: none;
	}

	.wc-burst {
		left: 50%;
		top: 26%;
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
		right: 1rem;
		bottom: calc(0.9rem + env(safe-area-inset-bottom));
		z-index: 100;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.35rem 0.45rem;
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
		min-width: 11rem;
		text-align: center;
		line-height: 1.2;
	}

	.proto-switcher-tabs {
		display: flex;
		gap: 0.25rem;
	}

	.proto-switcher-tab {
		width: 1.8rem;
		height: 1.8rem;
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

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes rw-spark-fly {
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

	@keyframes rw-pop {
		0% {
			transform: scale(0.4);
			opacity: 0;
		}
		70% {
			transform: scale(1.15);
			opacity: 1;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes rw-stamp-thump {
		0% {
			transform: scale(1.7) rotate(-10deg);
			opacity: 0;
		}
		65% {
			transform: scale(0.94) rotate(-3deg);
			opacity: 1;
		}
		100% {
			transform: scale(1) rotate(-4deg);
			opacity: 1;
		}
	}

	@keyframes rw-good-pop {
		0% {
			transform: scale(0.9);
		}
		55% {
			transform: scale(1.06);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes rw-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.34rem) rotate(-2deg);
		}
		45% {
			transform: translateX(0.32rem) rotate(2deg);
		}
		70% {
			transform: translateX(-0.18rem) rotate(-1deg);
		}
	}

	@keyframes rw-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0);
		}
		35% {
			transform: translateY(-0.85rem) rotate(-5deg) scale(1.04);
		}
		65% {
			transform: translateY(0.08rem) rotate(3deg);
		}
		82% {
			transform: translateY(-0.22rem) rotate(-1deg);
		}
	}

	@keyframes rw-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		22% {
			transform: translateX(-0.35rem) rotate(-5deg);
		}
		48% {
			transform: translateX(0.35rem) rotate(5deg);
		}
		72% {
			transform: translateX(-0.18rem) rotate(-2deg);
		}
	}

	@keyframes rw-lamp-glow {
		0%,
		100% {
			opacity: 0.72;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes rw-leaf-sway {
		0%,
		100% {
			transform: rotate(-3deg);
		}
		50% {
			transform: rotate(4deg);
		}
	}

	@keyframes rw-glint {
		0%,
		100% {
			opacity: 0.35;
			transform: translate(0, 0) rotate(-32deg);
		}
		50% {
			opacity: 0.95;
			transform: translate(0.35rem, 0.28rem) rotate(-32deg);
		}
	}

	@keyframes rw-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			filter: brightness(1);
		}
		50% {
			transform: scale(1.08);
			filter: brightness(1.12);
		}
	}

	@keyframes rw-oven-glow {
		0%,
		100% {
			opacity: 0.48;
		}
		50% {
			opacity: 0.78;
		}
	}

	@keyframes rw-steam {
		0% {
			transform: translateY(0.3rem) scaleY(0.7);
			opacity: 0;
		}
		40% {
			opacity: 0.75;
		}
		100% {
			transform: translateY(-1.4rem) scaleY(1.2);
			opacity: 0;
		}
	}

	@keyframes wb-cookie-pop {
		0% {
			transform: scale(0.2) rotate(-18deg);
			opacity: 0;
		}
		65% {
			transform: scale(1.16) rotate(4deg);
			opacity: 1;
		}
		100% {
			transform: scale(1) rotate(0);
			opacity: 1;
		}
	}

	@keyframes wc-lamp-glow {
		0%,
		100% {
			filter: brightness(0.95);
		}
		50% {
			filter: brightness(1.12);
		}
	}

	@keyframes wc-gear-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes wc-antenna-blink {
		0%,
		100% {
			opacity: 0.45;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes wc-belt-roll {
		from {
			background-position: 0 0;
		}
		to {
			background-position: 2.2rem 0;
		}
	}

	@keyframes wc-beam-sweep {
		0% {
			transform: translateX(-50%) skewX(-14deg) translateY(-0.35rem) scaleY(0.45);
			opacity: 0;
		}
		25% {
			opacity: 1;
		}
		55% {
			transform: translateX(-50%) skewX(10deg) translateY(0) scaleY(1);
			opacity: 1;
		}
		100% {
			transform: translateX(-50%) skewX(13deg) translateY(0.15rem) scaleY(1);
			opacity: 0.9;
		}
	}

	@keyframes wc-scan-pulse {
		from {
			filter: brightness(1);
		}
		to {
			filter: brightness(1.08);
		}
	}

	@keyframes wc-card-jiggle {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.2rem) rotate(-1deg);
		}
		55% {
			transform: translateX(0.2rem) rotate(1deg);
		}
		80% {
			transform: translateX(-0.1rem);
		}
	}

	@keyframes wc-bot-cheer {
		0% {
			transform: translateY(0) rotate(0);
		}
		30% {
			transform: translateY(-0.45rem) rotate(-3deg) scale(1.03);
		}
		60% {
			transform: translateY(0.05rem) rotate(3deg);
		}
		80% {
			transform: translateY(-0.2rem) rotate(-1deg);
		}
		100% {
			transform: translateY(0) rotate(0);
		}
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
		.rw-prompt {
			font-size: 0.92rem;
		}
		.proto-sub {
			font-size: 0.8rem;
		}
		.rw-helper {
			font-size: 0.78rem;
		}
		.proto-switcher {
			left: 50%;
			right: auto;
			transform: translateX(-50%);
			font-size: 0.72rem;
			gap: 0.3rem;
			padding: 0.28rem 0.35rem;
			max-width: calc(100vw - 0.6rem);
		}
		.proto-switcher-label {
			min-width: 0;
			max-width: 7.2rem;
			overflow: hidden;
			text-overflow: ellipsis;
		}
		.proto-switcher-arrow {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1rem;
		}
		.proto-switcher-tab {
			width: 1.6rem;
			height: 1.6rem;
			font-size: 0.7rem;
		}
		.cue-grid {
			grid-template-columns: repeat(5, minmax(0, 1fr));
			gap: 0.35rem;
		}

		/* A mobile */
		.dd-stage {
			min-height: 29.5rem;
			padding: 0.85rem 0.5rem 0.7rem;
			gap: 0.55rem;
		}
		.dd-lamp {
			transform: scale(0.8);
			transform-origin: top left;
		}
		.dd-plant {
			transform: scale(0.82);
			transform-origin: top right;
		}
		.dd-notebook {
			width: 4.2rem;
			height: 3.2rem;
			right: 3%;
			bottom: 5%;
		}
		.dd-magnifier {
			transform: scale(0.8) rotate(-16deg);
			transform-origin: bottom left;
			left: 5%;
			bottom: 4%;
		}
		.dd-desk {
			height: 43%;
		}
		.dd-top {
			gap: 0.35rem;
		}
		.dd-bunny {
			width: 3.5rem;
			height: 4.4rem;
		}
		.dd-bunny-art {
			width: 3.5rem;
			height: 3.5rem;
		}
		.dd-cap {
			width: 2.35rem;
			height: 1.05rem;
			top: 1.22rem;
		}
		.dd-cap i {
			right: -0.75rem;
			width: 1.35rem;
			height: 0.38rem;
		}
		.dd-file {
			max-width: 14rem;
		}
		.dd-paper {
			min-height: 4.9rem;
			padding: 0.35rem 0.35rem 0.55rem;
		}
		.dd-word {
			font-size: clamp(1.8rem, 9vw, 2.4rem);
		}
		.dd-reveal {
			font-size: 0.72rem;
			padding: 0.12rem 0.42rem;
		}
		.dd-friend {
			right: 0.25rem;
			bottom: 0.22rem;
			font-size: 0.52rem;
		}
		.dd-friend-art {
			font-size: 0.92rem;
		}
		.dd-stamps {
			gap: 0.55rem;
			padding: 0.35rem 0.1rem 0.25rem;
		}
		.dd-option {
			flex: 1 1 0;
			min-width: 0;
			min-height: 4.4rem;
			padding: 0.4rem 0.1rem 0.3rem;
		}
		.dd-stamp {
			min-height: 3.7rem;
			padding: 0.52rem 0.35rem 0.42rem;
		}
		.dd-stamp-label {
			font-size: 1.2rem;
		}
		.dd-stamp-handle {
			width: 2.1rem;
			height: 0.95rem;
			top: -0.8rem;
		}

		/* B mobile */
		.wb-stage {
			min-height: 29.5rem;
			padding: 0.85rem 0.5rem 0.7rem;
			gap: 0.5rem;
		}
		.wb-window {
			left: 2%;
			top: 3%;
			width: 4.5rem;
			height: 3.3rem;
			border-width: 3px;
		}
		.wb-sun {
			left: 0.6rem;
			top: 0.45rem;
			width: 1.3rem;
			height: 1.3rem;
		}
		.wb-shelf {
			right: 2%;
			top: 3.5%;
			width: 5rem;
			height: 4rem;
			transform: scale(0.86);
			transform-origin: top right;
		}
		.wb-oven {
			left: 2%;
			bottom: 25%;
			width: 4.8rem;
			height: 4.2rem;
			border-width: 2.5px;
		}
		.wb-oven-window {
			top: 0.6rem;
			width: 3rem;
			height: 1.7rem;
			border-width: 2px;
		}
		.wb-oven-handle {
			width: 2.4rem;
			bottom: 0.45rem;
		}
		.wb-ding {
			right: -1.1rem;
			top: -0.85rem;
			font-size: 0.55rem;
			padding: 0.08rem 0.38rem;
		}
		.wb-steam {
			display: none;
		}
		.wb-rolling-pin {
			right: 2%;
			bottom: 7%;
			transform: scale(0.72) rotate(-14deg);
			transform-origin: bottom right;
		}
		.wb-counter {
			height: 26%;
		}
		.wb-top {
			gap: 0.35rem;
			padding-top: 0.35rem;
		}
		.wb-bunny {
			width: 3.5rem;
			height: 4.4rem;
		}
		.wb-bunny-art {
			width: 3.5rem;
			height: 3.5rem;
		}
		.wb-chef-hat {
			width: 2.15rem;
			height: 1.3rem;
			top: 1rem;
		}
		.wb-chef-hat::before {
			width: 1.6rem;
			height: 0.92rem;
			top: -0.48rem;
		}
		.wb-card {
			max-width: 14rem;
		}
		.wb-card-paper {
			min-height: 4.9rem;
			padding: 0.35rem 0.35rem 0.45rem;
		}
		.wb-word {
			font-size: clamp(1.8rem, 9vw, 2.4rem);
		}
		.wb-reveal {
			font-size: 0.72rem;
			padding: 0.12rem 0.42rem;
		}
		.wb-tray {
			width: 13.4rem;
			height: 3.8rem;
		}
		.wb-cookie {
			width: 2.6rem;
			height: 2.6rem;
		}
		.wb-cookie-word {
			max-width: 2.1rem;
			font-size: 0.55rem;
		}
		.wb-friend {
			right: 0.25rem;
			padding: 0.1rem 0.32rem;
			font-size: 0.52rem;
			gap: 0.15rem;
		}
		.wb-friend-art {
			font-size: 0.8rem;
		}
		.wb-tags {
			gap: 0.55rem;
			padding: 0.15rem 0.1rem 0.25rem;
		}
		.wb-option {
			flex: 1 1 0;
			min-width: 0;
			min-height: 4.2rem;
		}
		.wb-tag {
			min-height: 3.2rem;
			padding: 0.45rem 0.5rem 0.45rem 0.42rem;
			gap: 0.3rem;
		}
		.wb-tag-label {
			font-size: 1.1rem;
		}
		.wb-tag-hole {
			width: 0.62rem;
			height: 0.62rem;
		}

		/* C mobile */
		.wc-stage {
			min-height: 31rem;
			padding: 0.85rem 0.5rem 0.65rem;
			gap: 0.45rem;
		}
		.wc-lamp {
			width: 1.5rem;
			height: 0.9rem;
		}
		.wc-gear {
			font-size: 1.5rem;
		}
		.wc-gear.g1 {
			right: 2%;
			top: 3.8rem;
		}
		.wc-gear.g2 {
			left: 2%;
			top: 5rem;
			font-size: 1.15rem;
		}
		.wc-pipe.p2 {
			display: none;
		}
		.wc-factory {
			gap: 0.25rem;
		}
		.wc-bot {
			margin-top: 0.45rem;
		}
		.wc-antenna {
			height: 1rem;
		}
		.wc-antenna-tip {
			width: 0.72rem;
			height: 0.72rem;
			top: -0.52rem;
		}
		.wc-bot-head {
			width: 6.5rem;
			height: 3.4rem;
			border-radius: 1.15rem;
		}
		.wc-bot-face {
			width: 4.95rem;
			height: 2.2rem;
			gap: 0.65rem;
			border-radius: 0.75rem;
		}
		.wc-ear {
			width: 0.68rem;
			height: 1.1rem;
		}
		.wc-ear.l {
			left: -0.6rem;
		}
		.wc-ear.r {
			right: -0.6rem;
		}
		.wc-eye {
			width: 0.54rem;
			height: 0.64rem;
		}
		.wc-mouth {
			width: 1.05rem;
			height: 0.36rem;
			bottom: 0.3rem;
		}
		.wc-bot-body {
			width: 9.8rem;
			padding: 0.45rem 0.45rem 0.34rem;
			gap: 0.26rem;
			border-radius: 1.1rem;
		}
		.wc-arm {
			top: 0.7rem;
			width: 0.48rem;
			height: 2.4rem;
		}
		.wc-arm.l {
			left: -0.62rem;
		}
		.wc-arm.r {
			right: -0.62rem;
		}
		.wc-screen {
			min-height: 3.6rem;
			padding: 0.3rem 0.32rem;
			border-width: 2.5px;
		}
		.wc-screen-word {
			font-size: clamp(1.6rem, 8vw, 2.2rem);
		}
		.wc-answer {
			font-size: 1.4rem;
		}
		.wc-screen-check {
			width: 1.25rem;
			height: 1.25rem;
			font-size: 0.72rem;
		}
		.wc-dots i {
			width: 0.32rem;
			height: 0.32rem;
		}
		.wc-conveyor {
			max-width: 100%;
			padding-bottom: 1rem;
		}
		.wc-scanner {
			width: 14.6rem;
			height: 7.2rem;
			top: -0.1rem;
		}
		.wc-scanner-post {
			bottom: 1.2rem;
			width: 0.5rem;
		}
		.wc-scanner-head {
			height: 1rem;
		}
		.wc-scanner-lens {
			width: 3rem;
		}
		.wc-beam {
			width: 5.4rem;
			height: 4.2rem;
		}
		.wc-card {
			width: 10.4rem;
			min-height: 4.2rem;
			margin-top: 1.2rem;
			padding: 0.42rem 0.5rem;
		}
		.wc-card-word {
			font-size: clamp(1.7rem, 8vw, 2.3rem);
		}
		.wc-card-check {
			width: 1.3rem;
			height: 1.3rem;
			font-size: 0.72rem;
		}
		.wc-belt {
			width: 13rem;
			height: 1.75rem;
			margin-top: 0.5rem;
		}
		.wc-roller {
			width: 1.1rem;
			height: 1.1rem;
		}
		.wc-belt-legs i {
			width: 0.9rem;
			height: 1rem;
		}
		.wc-friend-slot {
			min-height: 1.45rem;
			margin-top: -0.1rem;
		}
		.wc-friend {
			padding: 0.12rem 0.42rem;
			font-size: 0.56rem;
		}
		.wc-friend-art {
			font-size: 0.84rem;
		}
		.wc-console {
			gap: 0.55rem;
			padding: 0.1rem 0.1rem 0.2rem;
		}
		.wc-option {
			flex: 1 1 0;
			min-width: 0;
			min-height: 4.2rem;
		}
		.wc-btn {
			min-height: 3.2rem;
			padding: 0.45rem 0.55rem;
			gap: 0.3rem;
		}
		.wc-btn-label {
			font-size: 1.12rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.proto-switcher-tab,
		.rw-pip,
		.rw-helper,
		.feedback,
		.rw-option,
		.dd-bunny,
		.dd-file,
		.dd-option,
		.dd-stamp,
		.dd-reveal,
		.dd-friend,
		.dd-lamp-glow,
		.dd-leaf,
		.dd-glint,
		.wb-bunny,
		.wb-card,
		.wb-oven,
		.wb-oven-glow,
		.wb-ding,
		.wb-steam,
		.wb-tray,
		.wb-cookie,
		.wb-friend,
		.wb-reveal,
		.wb-option,
		.wb-tag,
		.wb-sun,
		.wc-bot,
		.wc-bot-head,
		.wc-bot-body,
		.wc-bot-face,
		.wc-eye,
		.wc-mouth,
		.wc-screen,
		.wc-antenna-tip,
		.wc-arm,
		.wc-card,
		.wc-belt,
		.wc-scanner,
		.wc-beam,
		.wc-friend,
		.wc-option,
		.wc-btn,
		.wc-lamp,
		.wc-gear,
		.rw-spark {
			animation: none !important;
			transition: none !important;
		}
		.rw-burst {
			display: none;
		}
	}
</style>
