<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Word or picture redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards,
	 * using existing rules, the existing emoji picture mapping and shared art
	 * (BunnyFace happy + FruitArt stickers only):
	 *   A Storybook match — cozy reading nook; target on the open book's left page,
	 *     option cards on the right page / tray; a honey link joins the matching pair.
	 *   B Market word baskets — sunny market stall; target on an easel above a honey
	 *     basket, options on the counter; the matching pair drops into the basket.
	 *   C Word-bot matcher — toy factory with a boxy word-bot and conveyor cards;
	 *     a scanner beam links the target and chosen option with a honey line.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { WopItem, WopMode } from '#lib/word-or-picture.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		WOP_PICTURES,
		equationFor,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/word-or-picture-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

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
	const BOOKS = [
		{ h: '3.3rem', c: '#e4574f', t: '-2deg' },
		{ h: '2.7rem', c: '#5aa9e6', t: '1deg' },
		{ h: '3.6rem', c: '#f5a623', t: '-1deg' },
		{ h: '2.9rem', c: '#6aa84f', t: '2deg' },
		{ h: '3.4rem', c: '#9b7ed9', t: '-2deg' },
		{ h: '2.6rem', c: '#f4a3a3', t: '1deg' },
		{ h: '3.1rem', c: '#3f8f8a', t: '-1deg' },
		{ h: '2.8rem', c: '#ef8c3b', t: '2deg' }
	];
	const HELPER = {
		A: {
			idle: 'Tap the card on the right page that matches the word or picture on the left page.',
			good: 'Yes! The word and picture are linked in the storybook.',
			wrong: 'Not that one. Look at the left page and try another card.'
		},
		B: {
			idle: 'Tap the matching card on the counter to drop the pair into the basket.',
			good: 'Yes! The word and picture dropped into the basket together.',
			wrong: 'That card does not match. Try another card on the counter.'
		},
		C: {
			idle: 'Tap the matching card on the conveyor and let the word-bot link the pair.',
			good: 'Beep beep! The word-bot linked the word and picture.',
			wrong: 'Beep! That card does not match. Try another card.'
		}
	} as const;

	const range = (n: number) => Array.from({ length: n }, (_, i) => i);

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/word-or-picture', { locale }));

	// ── Shared round state (all three mechanics share the four demo boards) ──
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrong = $state<WopItem | null>(null);
	let right = $state<WopItem | null>(null);
	let misses = $state(0);
	let viewportTick = $state(0);
	let stageEl = $state<HTMLDivElement | null>(null);
	let link = $state<{ x1: number; y1: number; x2: number; y2: number; w: number; h: number } | null>(
		null
	);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(
		current.mode === 'word-to-pic' ? m.wop_prompt_word() : m.wop_prompt_pic()
	);

	function displayValue(mode: WopMode, item: WopItem): string {
		return mode === 'word-to-pic' ? WOP_PICTURES[item] : item;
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
		wrong = null;
		right = null;
		misses = 0;
		link = null;
	}

	function attempt(option: WopItem): void {
		if (!alive || done || feedback !== null) return;
		if (option === current.answer) {
			wrong = null;
			right = option;
			feedback = 'correct';
			timers.later(ADVANCE_MS, () => {
				pips = pips.map((filled, index) => (index === board ? true : filled));
				feedback = null;
				right = null;
				wrong = null;
				link = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
				} else {
					board += 1;
				}
			});
		} else {
			right = null;
			wrong = option;
			feedback = 'wrong';
			misses += 1;
			timers.later(WRONG_MS, () => {
				feedback = null;
				wrong = null;
			});
		}
	}

	// Measure the honey link between the target card and the chosen option card.
	$effect(() => {
		const isRight = feedback === 'correct';
		const mechanic = iteration;
		const chosenKey = right;
		const boardIndex = board;
		const isDone = done;
		const tick = viewportTick;
		void tick;
		if (
			!isRight ||
			chosenKey === null ||
			isDone ||
			(mechanic !== 'A' && mechanic !== 'C') ||
			!stageEl
		) {
			link = null;
			return;
		}
		const stageRect = stageEl.getBoundingClientRect();
		const target = stageEl.querySelector<HTMLElement>('[data-target]');
		const chosen = stageEl.querySelector<HTMLElement>('.wp-option.good');
		if (!target || !chosen) {
			link = null;
			return;
		}
		const tr = target.getBoundingClientRect();
		const cr = chosen.getBoundingClientRect();
		const startX = tr.right - stageRect.left;
		const endX = (cr.left >= tr.right ? cr.left : cr.right) - stageRect.left;
		link = {
			x1: startX,
			y1: tr.top + tr.height / 2 - stageRect.top,
			x2: endX,
			y2: cr.top + cr.height / 2 - stageRect.top,
			w: stageRect.width,
			h: stageRect.height
		};
	});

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

	function onResize(): void {
		viewportTick += 1;
	}

	onDestroy(() => {
		alive = false;
		timers.clear();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	const helperText = $derived.by(() => {
		if (correct) return HELPER[iteration].good;
		if (wrongActive) return HELPER[iteration].wrong;
		return HELPER[iteration].idle;
	});

	const statePanel = $derived.by(() => {
		const pickedRight = right !== null ? displayValue(current.mode, right) : null;
		const pickedWrong = wrong !== null ? displayValue(current.mode, wrong) : null;
		return {
			board: `${done ? TOTAL_DEMO_BOARDS : board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done ? '—' : equationFor(current.mode, current.answer),
			progressLabel: 'Matched',
			progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
			choice:
				pickedRight !== null
					? `Picked ${pickedRight} ✓`
					: pickedWrong !== null
						? `Picked ${pickedWrong} · not the match`
						: '—',
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

{#snippet sparks(extra: string, left: string, top: string)}
	<span class="wp-burst {extra}" aria-hidden="true" style={`left:${left}; top:${top};`}>
		{#each SPARKS as spark, index (index)}
			<i
				class="wp-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done wp-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="wp-win-art" aria-hidden="true">
			<span class="wp-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="wp-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="wp-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Word or picture redesign round 1 (3 mechanics)</title>
</svelte:head>

<div class="proto-shell">
	<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Word or picture — mechanics</h1>
		<p>
			Learning goal: <code>wop_desc</code>
			<strong data-prompt="goal">{m.wop_desc()}</strong>. Existing game: kind <code>choice</code> with
			word or picture choices, name <code>wop_name</code>
			(<strong class="proto-prompt" data-prompt="name">“{m.wop_name()}”</strong>), prompts
			<code>wop_prompt_word</code>
			(<strong class="proto-prompt" data-prompt="word">“{m.wop_prompt_word()}”</strong>) for word
			→ picture and <code>wop_prompt_pic</code>
			(<strong class="proto-prompt" data-prompt="pic">“{m.wop_prompt_pic()}”</strong>) for picture
			→ word, with hint <code>wop_hint</code>
			(<strong class="proto-hint" data-prompt="hint">“{m.wop_hint()}”</strong>). Four demo boards
			mirror the level ladder (levels 1, 4, 7, 10) and cover both modes: {#each DEMO_BOARDS as b, index (b.id)}{index >
					0
						? '; '
						: ''}Board {b.id} Level {b.level} · {b.mode} · {b.item} → answer {b.answer} / options
				{b.options.join(', ')}{/each}. The same prompt switches live above the board:
			<code>wop_prompt_word</code> for word → picture boards and <code>wop_prompt_pic</code> for
			picture → word boards; word cards use big CSS type and pictures use the existing emoji mapping
			({WOP_PICTURES.cat} {WOP_PICTURES.dog} {WOP_PICTURES.sun} {WOP_PICTURES.ball} {WOP_PICTURES.fish}
			{WOP_PICTURES.cup}).
			<strong>A Storybook match</strong>
			— a cozy reading nook with a window, pulsing sun, drifting clouds, a bookshelf of eight
			colourful books, a swaying potted plant and a braided rug; an open storybook on a wooden table
			shows the target word or picture card on the left page and the option cards on the right page /
			tray, with the shared bunny reading buddy beside it. Tap the matching card and a honey link joins
			the word and picture pair, both cards glow green, six sparks fly and the bunny hops.
			<strong>B Market word baskets</strong>
			— a sunny market stall with a pulsing sun, drifting clouds, a striped awning, wooden crates, a
			hanging sign showing only a basket icon (no hardcoded English), a wooden counter and the shared
			bunny shopkeeper. The target card sits on a little easel above a honey basket; the option cards
			are wooden word tags or picture cards on the counter. Tap the matching card and the word +
			picture pair drops into the basket together, the basket glows green, six sparks fly and the
			shopkeeper hops.
			<strong>C Word-bot matcher</strong>
			— a toy factory with glowing lamps, pipes, turning gears and a friendly boxy CSS word-bot
			(screen face, blinking antenna, arms and a body screen holding the target card) beside a conveyor
			belt of option cards. Tap the matching card and a scanner beam links the target and option with a
			honey line, both cards glow green, the robot celebrates green with arms up and six sparks fly.
			Every right answer gives localized <code>correctTap</code> “{m.correctTap()}”, 6 sparks, a green
			helper, a 1040 ms honey-pip hold and then the pip fills and advances; every wrong answer gives
			localized <code>tryAgain</code> “{m.tryAgain()}” with a coral wobble and a 900 ms lock on the
			options (no fail state, misses counted). The 4th board win shows <code>Confetti</code>, realistic
			apple + watermelon <code>FruitArt</code> in a dashed wooden frame, three stars and Play again.
			Shared art only: existing <code>BunnyFace happy</code> and the 10 approved <code>FruitArt</code>
			fruit stickers (tray + win art); pictures reuse the existing emoji mapping — no new art keys,
			stickers or messages.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Word or picture round 1 mechanics">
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
				<h2 class="proto-title">{m.wop_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="wp-pips" aria-hidden="true">
					{#each pips as filled, index (index)}
						<span class="wp-pip" class:full={filled}></span>
					{/each}
				</div>
				<p class="wp-prompt" data-mode={current.mode} data-prompt="play">{promptText}</p>
				<p class="wp-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Storybook match ─────────────────────────────────────── -->
				<div
					class="wp-stage sm-stage"
					bind:this={stageEl}
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-mode={current.mode}
					data-item={current.item}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sm-room" aria-hidden="true">
							<span class="sm-window">
								<span class="sm-sun"></span>
								<span class="sm-cloud c1"></span>
								<span class="sm-cloud c2"></span>
							</span>
							<span class="sm-shelf">
								{#each BOOKS as book, i (i)}
									<i
										class="sm-shelf-book"
										style={`--bh:${book.h}; --bc:${book.c}; --tilt:${book.t};`}
									></i>
								{/each}
								<span class="sm-shelf-board"></span>
							</span>
							<span class="sm-plant">
								<i class="sm-leaf l1"></i><i class="sm-leaf l2"></i><i class="sm-leaf l3"></i>
								<i class="sm-pot"></i>
							</span>
							<span class="sm-rug"></span>
						</div>
						<div class="sm-nook">
							<div
								class="sm-bunny"
								class:hop={correct}
								class:oops={wrongActive}
								aria-hidden="true"
							>
								<span class="sm-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
								<span class="sm-bunny-book"></span>
							</div>
							<div class="sm-table">
								<div class="sm-book" class:good={correct}>
									<div class="sm-page left">
										<div class="sm-target" class:good={correct} data-target>
											{#if current.mode === 'word-to-pic'}
												<span class="sm-target-word" data-word>{current.item}</span>
											{:else}
												<span class="sm-target-pic" aria-hidden="true"
													>{WOP_PICTURES[current.item]}</span
												>
											{/if}
											<span class="sm-target-star" aria-hidden="true">★</span>
										</div>
									</div>
									<span class="sm-spine" aria-hidden="true"></span>
									<div class="sm-page right">
										<div class="sm-tray" role="group" aria-label={m.wop_name()}>
											{#each current.options as option, index (option)}
												<button
													type="button"
													class="wp-option sm-option"
													class:good={correct && right === option}
													class:wrong={wrongActive && wrong === option}
													data-option={option}
													disabled={feedback !== null}
													aria-label={option}
													onclick={() => attempt(option)}
												>
													{#if current.mode === 'word-to-pic'}
														<span class="sm-option-pic" aria-hidden="true"
															>{WOP_PICTURES[option]}</span
														>
													{:else}
														<span class="sm-option-word">{option}</span>
													{/if}
													{#if correct && right === option}
														<span class="sm-option-check" aria-hidden="true">✓</span>
													{/if}
												</button>
											{/each}
										</div>
									</div>
								</div>
								<span class="sm-stand" aria-hidden="true"></span>
							</div>
						</div>
						{#if correct}
							{@render sparks('sm-burst', '73%', '48%')}
						{/if}
					{/if}
					{#if link && !done}
						<svg
							class="wp-link sm-link"
							data-honey-link
							viewBox={`0 0 ${link.w} ${link.h}`}
							aria-hidden="true"
						>
							<line
								class="wp-link-line"
								x1={link.x1}
								y1={link.y1}
								x2={link.x2}
								y2={link.y2}
							/>
							<circle cx={link.x1} cy={link.y1} r="6" />
							<circle cx={link.x2} cy={link.y2} r="6" />
						</svg>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Market word baskets ─────────────────────────────────── -->
				<div
					class="wp-stage mw-stage"
					bind:this={stageEl}
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-mode={current.mode}
					data-item={current.item}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
					data-basket-filled={correct ? 'true' : 'false'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="mw-scene" aria-hidden="true">
							<span class="mw-sun"></span>
							<span class="mw-cloud c1"></span>
							<span class="mw-cloud c2"></span>
							<span class="mw-awning"></span>
							<span class="mw-crate cr1">🍎</span>
							<span class="mw-crate cr2">🍐</span>
							<span class="mw-sign"><i class="mw-sign-rope"></i><b>🧺</b></span>
							<span class="mw-floor"></span>
						</div>
						<div class="mw-stall">
							<div class="mw-top">
								<div class="mw-showcase">
									<div class="mw-easel">
										<div class="mw-target" class:good={correct} data-target>
											{#if current.mode === 'word-to-pic'}
												<span class="mw-target-word" data-word>{current.item}</span>
											{:else}
												<span class="mw-target-pic" aria-hidden="true"
													>{WOP_PICTURES[current.item]}</span
												>
											{/if}
										</div>
										<span class="mw-easel-leg l" aria-hidden="true"></span>
										<span class="mw-easel-leg r" aria-hidden="true"></span>
									</div>
									<div class="mw-basket" class:good={correct} aria-hidden="true">
										<span class="mw-basket-handle"></span>
										<span class="mw-basket-weave">
											{#if correct}
												<span class="mw-pair">
													<span class="mw-pair-card word">{current.item}</span>
													<span class="mw-link" data-honey-link></span>
													<span class="mw-pair-card pic">{WOP_PICTURES[current.item]}</span>
												</span>
											{:else}
												<span class="mw-basket-dot"></span>
											{/if}
										</span>
									</div>
								</div>
								<div
									class="mw-bunny"
									class:hop={correct}
									class:oops={wrongActive}
									aria-hidden="true"
								>
									<span class="mw-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
									<span class="mw-apron"></span>
								</div>
							</div>
							<div class="mw-counter">
								<div class="mw-cards" role="group" aria-label={m.wop_name()}>
									{#each current.options as option, index (option)}
										<button
											type="button"
											class="wp-option mw-option"
											class:pic={current.mode === 'word-to-pic'}
											class:tag={current.mode === 'pic-to-word'}
											class:good={correct && right === option}
											class:wrong={wrongActive && wrong === option}
											data-option={option}
											disabled={feedback !== null}
											aria-label={option}
											onclick={() => attempt(option)}
										>
											{#if current.mode === 'word-to-pic'}
												<span class="mw-option-pic" aria-hidden="true"
													>{WOP_PICTURES[option]}</span
												>
											{:else}
												<span class="mw-tag-hole" aria-hidden="true"></span>
												<span class="mw-option-word">{option}</span>
											{/if}
											{#if correct && right === option}
												<span class="mw-option-check" aria-hidden="true">✓</span>
											{/if}
										</button>
									{/each}
								</div>
							</div>
						</div>
						{#if correct}
							{@render sparks('mw-burst', '50%', '57%')}
						{/if}
					{/if}
				</div>
			{:else}
				<!-- ── C — Word-bot matcher ────────────────────────────────────── -->
				<div
					class="wp-stage wm-stage"
					bind:this={stageEl}
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-mode={current.mode}
					data-item={current.item}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
					data-bot-state={done ? 'idle' : correct ? 'green' : wrongActive ? 'oops' : 'idle'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="wm-scene" aria-hidden="true">
							<span class="wm-wall"></span>
							<span class="wm-lamp l1"></span>
							<span class="wm-lamp l2"></span>
							<span class="wm-lamp l3"></span>
							<span class="wm-pipe p1"></span>
							<span class="wm-pipe p2"></span>
							<span class="wm-gear g1">⚙</span>
							<span class="wm-gear g2">⚙</span>
						</div>
						<div class="wm-factory">
							<div
								class="wm-bot"
								class:green={correct}
								class:oops={wrongActive}
								aria-hidden="true"
							>
								<span class="wm-antenna"><i class="wm-antenna-tip"></i></span>
								<div class="wm-head">
									<span class="wm-ear l"></span>
									<span class="wm-ear r"></span>
									<span class="wm-face">
										<i class="wm-eye l"></i>
										<i class="wm-eye r"></i>
										<i class="wm-mouth"></i>
									</span>
								</div>
								<div class="wm-body">
									<span class="wm-arm l"></span>
									<span class="wm-arm r"></span>
									<div class="wm-screen" data-bot-screen>
										<div class="wm-target" class:good={correct} data-target>
											{#if current.mode === 'word-to-pic'}
												<span class="wm-target-word" data-word>{current.item}</span>
											{:else}
												<span class="wm-target-pic" aria-hidden="true"
													>{WOP_PICTURES[current.item]}</span
												>
											{/if}
										</div>
									</div>
									<span class="wm-dots"><i></i><i></i><i></i></span>
								</div>
							</div>
							<div class="wm-conveyor" class:paused={correct}>
								<div class="wm-tiles" role="group" aria-label={m.wop_name()}>
									{#each current.options as option, index (option)}
										<button
											type="button"
											class="wp-option wm-option"
											class:good={correct && right === option}
											class:wrong={wrongActive && wrong === option}
											data-option={option}
											disabled={feedback !== null}
											aria-label={option}
											onclick={() => attempt(option)}
										>
											<span class="wm-option-art">
												{#if current.mode === 'word-to-pic'}
													<span class="wm-option-pic" aria-hidden="true"
														>{WOP_PICTURES[option]}</span
													>
												{:else}
													<span class="wm-option-word">{option}</span>
												{/if}
											</span>
											{#if correct && right === option}
												<span class="wm-beam" aria-hidden="true"></span>
												<span class="wm-option-check" aria-hidden="true">✓</span>
											{/if}
										</button>
									{/each}
								</div>
								<div class="wm-belt" aria-hidden="true">
									<span class="wm-roller l"></span>
									<span class="wm-roller r"></span>
								</div>
								<span class="wm-legs" aria-hidden="true"><i></i><i></i></span>
							</div>
						</div>
						{#if correct}
							{@render sparks('wm-burst', '69%', '57%')}
						{/if}
					{/if}
					{#if link && !done}
						<svg
							class="wp-link wm-link"
							data-honey-link
							viewBox={`0 0 ${link.w} ${link.h}`}
							aria-hidden="true"
						>
							<line
								class="wp-link-line"
								x1={link.x1}
								y1={link.y1}
								x2={link.x2}
								y2={link.y2}
							/>
							<circle cx={link.x1} cy={link.y1} r="6" />
							<circle cx={link.x2} cy={link.y2} r="6" />
						</svg>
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

	<section class="proto-tray" aria-label="Fruits used across Word or picture prototypes">
		<h2>
			Shared fruit stickers reused
			<small>
				10 approved realistic <code>fruit.*</code> stickers reused through <code>FruitArt</code> for the win
				frame and tray — no new art keys or messages in this mechanics round; pictures reuse the
				existing emoji mapping and the bunny reuses <code>BunnyFace happy</code>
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

<svelte:window onkeydown={onSwitcherKey} onresize={onResize} />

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
		line-height: 1.38;
	}

	/* ── Shared pips, prompt, helper, feedback ─────────────────────────────── */
	.wp-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.1rem auto 0.4rem;
		padding: 0.28rem 0.55rem;
		border-radius: 0.7rem;
		background: #f3dfbf;
		border: 1.5px dashed #d9b27c;
	}

	.wp-pip {
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		background-color: #fffaf0;
		clip-path: polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%);
		transition: background-color 180ms ease;
	}

	.wp-pip.full {
		background-color: #ffd66e;
	}

	.wp-prompt {
		margin: 0.1rem auto 0.35rem;
		text-align: center;
		font-size: 1.12rem;
		font-weight: 800;
		color: #7a4a12;
		line-height: 1.3;
	}

	.wp-helper {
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
		border-radius: 0.8rem;
		background: #fff7e6;
		border: 1.5px solid #f2dfbe;
		color: #7a4a12;
		transition:
			background-color 140ms ease,
			color 140ms ease,
			border-color 140ms ease;
	}

	.wp-helper.good {
		background: #eef9ea;
		border-color: #bfe3bd;
		color: #2d6b32;
	}

	.wp-helper.retry {
		background: #fdeceb;
		border-color: #f4c3c0;
		color: #b93a34;
	}

	.feedback {
		min-height: 1.8rem;
		margin: 0.45rem 0 0.1rem;
		text-align: center;
		font-size: 1.35rem;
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

	/* ── Stage base + shared option base ───────────────────────────────────── */
	.wp-stage {
		position: relative;
		margin-top: 0.35rem;
		padding: 0.9rem;
		border-radius: 1.25rem;
		border: 2px solid #efdcc0;
		overflow: hidden;
		isolation: isolate;
	}

	.wp-option {
		position: relative;
		display: inline-grid;
		place-items: center;
		flex: none;
		padding: 0;
		cursor: pointer;
		font-family: inherit;
		color: #4a342e;
		-webkit-tap-highlight-color: transparent;
		transition:
			background-color 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease,
			transform 140ms ease;
	}

	.wp-option:disabled {
		cursor: default;
	}

	.wp-option.good {
		background-color: #e6f7df;
		background-image: none;
		border-color: #5fae62;
		box-shadow:
			0 0 0 3px rgba(255, 214, 110, 0.9),
			0 0 0 6px rgba(245, 166, 35, 0.4),
			0 0.4rem 0.8rem rgba(95, 174, 98, 0.28);
	}

	.wp-option.wrong {
		background-color: #fde7e5;
		background-image: none;
		border-color: #e4574f;
		animation: wp-wobble 360ms ease;
	}

	.wp-link {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
		pointer-events: none;
		z-index: 7;
	}

	.wp-link-line {
		stroke: #f5a623;
		stroke-width: 6;
		stroke-linecap: round;
		stroke-dasharray: 12 9;
		filter: drop-shadow(0 2px 2px rgba(150, 95, 10, 0.35));
	}

	.wp-link circle {
		fill: #ffd66e;
		stroke: #f5a623;
		stroke-width: 3;
	}

	.wp-burst {
		position: absolute;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 8;
	}

	.wp-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.72rem;
		height: 0.72rem;
		margin: -0.36rem 0 0 -0.36rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff6cf, #ffd66e 60%, #f5a623);
		box-shadow: 0 0 0 2px rgba(245, 166, 35, 0.25);
		animation: wp-spark-fly 640ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	/* ── A — Storybook match ───────────────────────────────────────────────── */
	.sm-stage {
		min-height: 25.5rem;
		padding: 0.8rem 0.9rem 0.9rem;
		background: linear-gradient(#f8e8cf, #f1d7b2 62%, #e8c592);
		display: flex;
		flex-direction: column;
	}

	.sm-room {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 0;
		background-image: radial-gradient(rgba(200, 150, 90, 0.16) 1.2px, transparent 1.6px);
		background-size: 1rem 1rem;
	}

	.sm-window {
		position: absolute;
		left: 1.2rem;
		top: 1.1rem;
		width: 8rem;
		height: 6rem;
		border-radius: 50% 50% 0.7rem 0.7rem;
		border: 0.42rem solid #fffaf0;
		background: linear-gradient(#9fd3ff, #d9f0ff 72%, #e9f7ea);
		box-shadow: 0 0.35rem 0.8rem rgba(110, 80, 40, 0.18);
		overflow: hidden;
	}

	.sm-window::before,
	.sm-window::after {
		content: '';
		position: absolute;
		background: #fffaf0;
		z-index: 2;
	}

	.sm-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.22rem;
		transform: translateX(-50%);
	}

	.sm-window::after {
		left: 0;
		right: 0;
		top: 52%;
		height: 0.22rem;
	}

	.sm-sun {
		position: absolute;
		right: 0.75rem;
		top: 0.65rem;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3a8, #ffd23e 68%, #f5a623);
		box-shadow: 0 0 0 0.32rem rgba(255, 220, 110, 0.35);
		animation: sm-sun-pulse 3.2s ease-in-out infinite;
	}

	.sm-cloud {
		position: absolute;
		height: 0.72rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.9;
		animation: sm-cloud-drift 6.5s ease-in-out infinite alternate;
	}

	.sm-cloud::before,
	.sm-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.sm-cloud::before {
		width: 0.8rem;
		height: 0.8rem;
		top: -0.34rem;
		left: 0.35rem;
	}

	.sm-cloud::after {
		width: 1rem;
		height: 1rem;
		top: -0.5rem;
		right: 0.32rem;
	}

	.sm-cloud.c1 {
		left: 0.55rem;
		top: 3.35rem;
		width: 2.4rem;
	}

	.sm-cloud.c2 {
		right: 0.5rem;
		top: 2.1rem;
		width: 2rem;
		animation-delay: -2s;
	}

	.sm-shelf {
		position: absolute;
		right: 1.2rem;
		top: 1.2rem;
		width: 8rem;
		height: 6.2rem;
		padding: 0 0.38rem 0.5rem;
		display: flex;
		align-items: flex-end;
		gap: 0.16rem;
		border-radius: 0.4rem;
		background: linear-gradient(#c98f56, #a66a38);
		box-shadow:
			0 0.35rem 0.8rem rgba(110, 70, 30, 0.25),
			inset 0 0 0 0.18rem #b87a43;
	}

	.sm-shelf-book {
		display: block;
		flex: 1;
		min-width: 0;
		height: var(--bh, 3rem);
		border-radius: 3px 3px 1px 1px;
		background: var(--bc, #e4574f);
		transform: rotate(var(--tilt, 0deg));
		box-shadow: inset -2px 0 0 rgba(0, 0, 0, 0.12);
	}

	.sm-shelf-board {
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		bottom: 0.2rem;
		height: 0.34rem;
		border-radius: 0.2rem;
		background: #7a4a2a;
	}

	.sm-plant {
		position: absolute;
		left: 1.2rem;
		bottom: 1rem;
		width: 4.2rem;
		height: 5.2rem;
	}

	.sm-leaf {
		position: absolute;
		display: block;
		width: 1.35rem;
		height: 2.7rem;
		border-radius: 70% 20% 70% 20%;
		background: linear-gradient(#7cc47c, #4b9b56);
		transform-origin: bottom center;
		animation: sm-leaf-sway 3.6s ease-in-out infinite alternate;
	}

	.sm-leaf.l1 {
		left: 0.35rem;
		bottom: 1.9rem;
		transform: rotate(-28deg);
	}

	.sm-leaf.l2 {
		left: 1.45rem;
		bottom: 2.05rem;
		height: 3.1rem;
		transform: rotate(4deg);
		animation-delay: -1.1s;
	}

	.sm-leaf.l3 {
		right: 0.45rem;
		bottom: 1.9rem;
		transform: rotate(32deg);
		animation-delay: -2.1s;
	}

	.sm-pot {
		position: absolute;
		left: 1rem;
		bottom: 0;
		width: 2.2rem;
		height: 1.55rem;
		border-radius: 0.25rem 0.25rem 0.7rem 0.7rem;
		background: linear-gradient(#e08a5a, #c2663b);
		border: 2px solid #9e4c2a;
	}

	.sm-rug {
		position: absolute;
		left: 50%;
		bottom: 0.9rem;
		width: 72%;
		height: 2.6rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: repeating-radial-gradient(
			ellipse at center,
			#d9a66a 0 0.36rem,
			#c98a52 0.36rem 0.68rem,
			#f1d6a8 0.68rem 0.9rem
		);
		opacity: 0.75;
	}

	.sm-nook {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.8rem;
		padding-top: 4.6rem;
		margin-top: auto;
	}

	.sm-bunny {
		position: relative;
		flex: none;
		width: 5rem;
		height: 5.6rem;
		margin-bottom: 0.6rem;
	}

	.sm-bunny-art {
		display: block;
		width: 5rem;
		height: 5rem;
	}

	.sm-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sm-bunny-book {
		position: absolute;
		left: 50%;
		bottom: 0.15rem;
		width: 3.1rem;
		height: 1.7rem;
		transform: translateX(-50%) rotate(-4deg);
		border-radius: 0.25rem 0.25rem 0.45rem 0.45rem;
		background: linear-gradient(90deg, #5aa9e6 0 48%, #fffdf7 48% 52%, #f5a623 52%);
		border: 2px solid #7a4a2a;
		box-shadow: 0 2px 0 rgba(110, 70, 30, 0.25);
	}

	.sm-bunny.hop {
		animation: sm-hop 520ms ease;
	}

	.sm-bunny.oops {
		animation: sm-oops 360ms ease;
	}

	.sm-table {
		position: relative;
		flex: 1;
		min-width: 0;
		max-width: 38rem;
		padding-bottom: 0.75rem;
	}

	.sm-table::after {
		content: '';
		position: absolute;
		left: -0.5rem;
		right: -0.5rem;
		bottom: 0;
		height: 0.72rem;
		border-radius: 0.4rem;
		background: linear-gradient(#c98f56, #9c6130);
		box-shadow: 0 0.3rem 0 rgba(90, 55, 25, 0.2);
	}

	.sm-book {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 0.8fr) 0.55rem minmax(0, 1.2fr);
		align-items: stretch;
		padding: 0.45rem;
		border-radius: 1rem;
		background: linear-gradient(#8a4f2b, #6e3b1d);
		box-shadow:
			0 0.6rem 1.1rem rgba(90, 50, 20, 0.32),
			inset 0 0 0 2px rgba(255, 236, 200, 0.22);
		transition: box-shadow 160ms ease;
	}

	.sm-book.good {
		box-shadow:
			0 0 0 3px rgba(95, 174, 98, 0.65),
			0 0 0 7px rgba(255, 214, 110, 0.5),
			0 0.6rem 1.1rem rgba(70, 120, 50, 0.32);
	}

	.sm-page {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 10.6rem;
		padding: 0.75rem 0.7rem;
		background:
			repeating-linear-gradient(
				to bottom,
				transparent 0 1.5rem,
				rgba(190, 160, 120, 0.22) 1.5rem calc(1.5rem + 1px)
			),
			#fffaf0;
	}

	.sm-page.left {
		border-radius: 0.65rem 0.15rem 0.15rem 0.65rem;
		background-color: #fff6e4;
	}

	.sm-page.right {
		border-radius: 0.15rem 0.65rem 0.65rem 0.15rem;
		background-color: #fffdf7;
	}

	.sm-spine {
		display: block;
		background: linear-gradient(90deg, #d8bd96, #f6e7cf 45%, #c9aa80);
		box-shadow: inset 0 0 0.45rem rgba(120, 80, 40, 0.28);
	}

	.sm-target {
		position: relative;
		display: grid;
		place-items: center;
		width: min(8.4rem, 100%);
		min-height: 6.4rem;
		padding: 0.55rem 0.5rem;
		border-radius: 1rem;
		border: 3px solid #e7c58f;
		background: #fff7e2;
		box-shadow:
			0 0.32rem 0 #d9b075,
			0 0.55rem 0.8rem rgba(130, 90, 40, 0.18);
		transition:
			background-color 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.sm-target.good {
		background-color: #e6f7df;
		border-color: #5fae62;
		box-shadow:
			0 0 0 3px rgba(255, 214, 110, 0.9),
			0 0 0 6px rgba(245, 166, 35, 0.4),
			0 0.32rem 0 #8ccf8e;
		animation: sm-good-pop 360ms ease;
	}

	.sm-target-word {
		font-size: clamp(2.1rem, 4.3vw, 3.1rem);
		font-weight: 900;
		line-height: 1.05;
		letter-spacing: 0.01em;
		text-transform: capitalize;
		color: #4a342e;
		transition: color 140ms ease;
	}

	.sm-target.good .sm-target-word {
		color: #2d6b32;
	}

	.sm-target-pic {
		font-size: clamp(3rem, 6vw, 4.3rem);
		line-height: 1;
	}

	.sm-target-star {
		position: absolute;
		right: 0.32rem;
		bottom: 0.2rem;
		font-size: 0.88rem;
		color: #f5a623;
		animation: sm-pointer-bob 1.6s ease-in-out infinite;
	}

	.sm-tray {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.42rem;
		width: 100%;
	}

	.sm-option {
		width: 3.55rem;
		height: 3.55rem;
		border-radius: 0.85rem;
		border: 3px solid #e0bd8a;
		background: #fffdf7;
		box-shadow: 0 0.24rem 0 #d3ab74;
	}

	.sm-option.good {
		animation: sm-good-pop 360ms ease;
	}

	.sm-option-pic {
		font-size: 2rem;
		line-height: 1;
	}

	.sm-option-word {
		font-size: 1.12rem;
		font-weight: 900;
		line-height: 1.05;
		text-transform: capitalize;
		color: #4a342e;
		overflow-wrap: anywhere;
		text-align: center;
	}

	.sm-option.good .sm-option-word {
		color: #2d6b32;
	}

	.sm-option-check {
		position: absolute;
		right: -0.35rem;
		top: -0.4rem;
		display: grid;
		place-items: center;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		background: #5fae62;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.68rem;
		font-weight: 900;
		animation: wp-pop 300ms ease;
	}

	.sm-burst {
		transform: translate(-50%, -50%);
	}

	/* ── B — Market word baskets ───────────────────────────────────────────── */
	.mw-stage {
		min-height: 27rem;
		padding: 0.7rem 0.85rem 0.85rem;
		background: linear-gradient(#bfe6ff 0%, #e8f6ff 32%, #ffe9c8 32%, #f6d6a2 100%);
		display: flex;
		flex-direction: column;
	}

	.mw-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 0;
		overflow: hidden;
	}

	.mw-sun {
		position: absolute;
		right: 5.2rem;
		top: 0.55rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff4ad, #ffd23e 66%, #f5a623);
		box-shadow: 0 0 0 0.4rem rgba(255, 220, 110, 0.35);
		animation: sm-sun-pulse 3.2s ease-in-out infinite;
	}

	.mw-cloud {
		position: absolute;
		height: 0.75rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		animation: sm-cloud-drift 6.5s ease-in-out infinite alternate;
	}

	.mw-cloud::before,
	.mw-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.mw-cloud::before {
		width: 0.85rem;
		height: 0.85rem;
		top: -0.36rem;
		left: 0.36rem;
	}

	.mw-cloud::after {
		width: 1.05rem;
		height: 1.05rem;
		top: -0.52rem;
		right: 0.32rem;
	}

	.mw-cloud.c1 {
		left: 4.6rem;
		top: 0.9rem;
		width: 2.5rem;
	}

	.mw-cloud.c2 {
		right: 2rem;
		top: 2rem;
		width: 2rem;
		animation-delay: -2.2s;
	}

	.mw-awning {
		position: absolute;
		left: -2%;
		right: -2%;
		top: 0;
		height: 3rem;
		background: repeating-linear-gradient(
			90deg,
			#e4574f 0 1.7rem,
			#fff7ec 1.7rem 3.4rem
		);
		border-radius: 0 0 1rem 1rem;
		box-shadow: 0 0.32rem 0.7rem rgba(120, 60, 40, 0.18);
		z-index: 2;
	}

	.mw-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: -0.56rem;
		height: 0.62rem;
		background: radial-gradient(circle at 0.85rem 0, #e4574f 0 0.8rem, transparent 0.83rem) 0 0 /
			3.4rem 0.62rem repeat-x;
	}

	.mw-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 4.2rem;
		background: linear-gradient(#d9a566, #bd8448);
		border-top: 3px solid #a66d36;
	}

	.mw-crate {
		position: absolute;
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 3.3rem;
		border-radius: 0.4rem;
		border: 3px solid #8a5a2b;
		background:
			repeating-linear-gradient(0deg, transparent 0 0.62rem, rgba(90, 55, 25, 0.25) 0.62rem 0.72rem),
			linear-gradient(#d9a05b, #bd7c3c);
		font-size: 1.7rem;
		box-shadow: 0 0.28rem 0 rgba(90, 55, 25, 0.25);
	}

	.mw-crate.cr1 {
		left: 0.55rem;
		bottom: 7.3rem;
		transform: rotate(-4deg);
	}

	.mw-crate.cr2 {
		right: 0.55rem;
		bottom: 8.4rem;
		transform: rotate(3deg);
	}

	.mw-sign {
		position: absolute;
		left: 50%;
		top: 1.85rem;
		width: 4rem;
		height: 2.9rem;
		transform: translateX(-50%);
		border-radius: 0.6rem;
		border: 3px solid #8a5a2b;
		background: linear-gradient(#f4d8a4, #e4bd7f);
		box-shadow: 0 0.32rem 0.6rem rgba(100, 65, 30, 0.25);
		display: grid;
		place-items: center;
		animation: mw-sign-sway 3.6s ease-in-out infinite alternate;
		transform-origin: top center;
		z-index: 3;
	}

	.mw-sign-rope {
		position: absolute;
		left: 50%;
		top: -1.35rem;
		width: 2px;
		height: 1.35rem;
		background: #8a5a2b;
	}

	.mw-sign b {
		font-size: 1.65rem;
		line-height: 1;
	}

	.mw-stall {
		position: relative;
		z-index: 2;
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;
		gap: 0.35rem;
		padding-top: 2.9rem;
	}

	.mw-top {
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 1rem;
		width: 100%;
	}

	.mw-showcase {
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.mw-easel {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding-bottom: 1.15rem;
	}

	.mw-target {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 7.4rem;
		min-height: 5.2rem;
		padding: 0.42rem 0.5rem;
		border-radius: 0.9rem;
		border: 3px solid #c58b4a;
		background: #fff8e6;
		box-shadow:
			0 0.3rem 0 #a66d36,
			0 0.5rem 0.8rem rgba(110, 70, 30, 0.22);
		transition:
			background-color 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.mw-target::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.55rem;
		width: 1.15rem;
		height: 0.58rem;
		transform: translateX(-50%);
		border-radius: 0.28rem 0.28rem 0 0;
		background: #b07a3a;
	}

	.mw-target.good {
		background-color: #e6f7df;
		border-color: #5fae62;
		box-shadow:
			0 0 0 3px rgba(255, 214, 110, 0.9),
			0 0 0 6px rgba(245, 166, 35, 0.4),
			0 0.3rem 0 #8ccf8e;
		animation: sm-good-pop 360ms ease;
	}

	.mw-target-word {
		font-size: clamp(2rem, 3.8vw, 2.8rem);
		font-weight: 900;
		line-height: 1.05;
		text-transform: capitalize;
		color: #4a342e;
		transition: color 140ms ease;
	}

	.mw-target.good .mw-target-word {
		color: #2d6b32;
	}

	.mw-target-pic {
		font-size: clamp(2.8rem, 5vw, 3.8rem);
		line-height: 1;
	}

	.mw-easel-leg {
		position: absolute;
		bottom: 0;
		width: 0.5rem;
		height: 1.5rem;
		border-radius: 0.2rem;
		background: linear-gradient(#b97a3c, #8a5a2b);
		transform-origin: top center;
	}

	.mw-easel-leg.l {
		left: 1.6rem;
		transform: rotate(9deg);
	}

	.mw-easel-leg.r {
		right: 1.6rem;
		transform: rotate(-9deg);
	}

	.mw-basket {
		position: relative;
		width: min(12rem, 84%);
		min-height: 5.4rem;
		margin-top: -0.35rem;
		padding: 0.45rem 0.5rem 0.5rem;
		border-radius: 0.65rem 0.65rem 1.75rem 1.75rem;
		border: 3px solid #a8641f;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 0.7rem,
				rgba(130, 70, 10, 0.16) 0.7rem 0.84rem
			),
			repeating-linear-gradient(
				0deg,
				transparent 0 0.55rem,
				rgba(130, 70, 10, 0.14) 0.55rem 0.68rem
			),
			linear-gradient(#f6c264, #e39a36);
		box-shadow:
			0 0.34rem 0 #a8641f,
			0 0.5rem 0.9rem rgba(110, 65, 20, 0.25);
		display: flex;
		align-items: flex-end;
		justify-content: center;
		transition:
			background-color 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.mw-basket.good {
		background-color: #e6f7df;
		border-color: #5fae62;
		box-shadow:
			0 0 0 3px rgba(255, 214, 110, 0.9),
			0 0 0 6px rgba(245, 166, 35, 0.4),
			0 0.34rem 0 #8ccf8e,
			0 0.5rem 0.9rem rgba(95, 174, 98, 0.28);
	}

	.mw-basket-handle {
		position: absolute;
		left: 50%;
		top: -2.15rem;
		width: 6.4rem;
		height: 3.1rem;
		transform: translateX(-50%);
		border: 0.38rem solid #a8641f;
		border-bottom: none;
		border-radius: 3.4rem 3.4rem 0 0;
		pointer-events: none;
	}

	.mw-basket.good .mw-basket-handle {
		border-color: #5fae62;
	}

	.mw-basket-weave {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-height: 3.2rem;
	}

	.mw-basket-dot {
		display: block;
		width: 2.4rem;
		height: 1rem;
		border-radius: 999px;
		background: rgba(120, 65, 15, 0.22);
		box-shadow: 0 0 0 0.35rem rgba(255, 240, 200, 0.32);
	}

	.mw-pair {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.32rem;
		padding: 0.16rem 0.25rem;
		animation: mw-drop-in 420ms cubic-bezier(0.22, 1.2, 0.36, 1) both;
	}

	.mw-pair-card {
		display: grid;
		place-items: center;
		min-width: 2.9rem;
		height: 3rem;
		padding: 0.15rem 0.48rem;
		border-radius: 0.62rem;
		border: 2.5px solid #5fae62;
		background: #fffdf7;
		box-shadow: 0 0.2rem 0 #8ccf8e;
	}

	.mw-pair-card.word {
		font-size: 1.35rem;
		font-weight: 900;
		text-transform: capitalize;
		color: #2d6b32;
		line-height: 1;
	}

	.mw-pair-card.pic {
		font-size: 1.8rem;
		line-height: 1;
	}

	.mw-link {
		display: block;
		flex: none;
		width: 1.15rem;
		height: 0.4rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #ffd66e, #f5a623);
		box-shadow: 0 0 0 2px rgba(245, 166, 35, 0.28);
	}

	.mw-bunny {
		position: relative;
		flex: none;
		width: 4.9rem;
		height: 5.6rem;
		margin-bottom: 0.1rem;
	}

	.mw-bunny-art {
		display: block;
		width: 4.9rem;
		height: 4.9rem;
	}

	.mw-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mw-apron {
		position: absolute;
		left: 50%;
		bottom: 0.12rem;
		width: 3.1rem;
		height: 2.3rem;
		transform: translateX(-50%);
		border-radius: 0.35rem 0.35rem 0.85rem 0.85rem;
		background: linear-gradient(#fffdf7, #f1e2c8);
		border: 2px solid #b98a5a;
		box-shadow: 0 2px 0 rgba(110, 70, 30, 0.18);
	}

	.mw-apron::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.28rem;
		width: 3.4rem;
		height: 0.4rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #5aa9e6;
		border: 1.5px solid #3d7fb5;
	}

	.mw-bunny.hop {
		animation: mw-hop 520ms ease;
	}

	.mw-bunny.oops {
		animation: wp-oops 360ms ease;
	}

	.mw-counter {
		position: relative;
		width: 100%;
		padding: 1rem 0.65rem 0.75rem;
		border-radius: 0.95rem;
		border: 3px solid #8a5a2b;
		background:
			repeating-linear-gradient(90deg, transparent 0 4rem, rgba(90, 55, 25, 0.1) 4rem 4.12rem),
			linear-gradient(#e0aa66, #bd7c3c);
		box-shadow:
			inset 0 0.3rem 0 rgba(255, 238, 205, 0.42),
			0 0.42rem 0.8rem rgba(90, 55, 25, 0.22);
	}

	.mw-counter::before {
		content: '';
		position: absolute;
		left: -0.25rem;
		right: -0.25rem;
		top: -0.45rem;
		height: 0.62rem;
		border-radius: 0.4rem;
		background: linear-gradient(#f4d29c, #d9a05b);
		border: 2px solid #8a5a2b;
		box-shadow: 0 0.2rem 0 rgba(90, 55, 25, 0.18);
	}

	.mw-cards {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
		position: relative;
		z-index: 1;
	}

	.mw-option {
		border: 3px solid #b07a3a;
		background: #fff8e6;
		box-shadow: 0 0.24rem 0 #8a5a2b;
	}

	.mw-option.pic {
		width: 4.3rem;
		height: 4.3rem;
		border-radius: 0.85rem;
		background: #fffdf7;
	}

	.mw-option.tag {
		min-width: 3.8rem;
		height: 3.55rem;
		padding: 0 0.7rem 0 1.15rem;
		border-radius: 0.75rem;
		background:
			repeating-linear-gradient(0deg, transparent 0 0.55rem, rgba(150, 100, 45, 0.08) 0.55rem 0.66rem),
			linear-gradient(#f6d7a2, #e7bd80);
	}

	.mw-option.good {
		animation: mw-option-pop 360ms ease;
	}

	.mw-option-pic {
		font-size: 2.4rem;
		line-height: 1;
	}

	.mw-option-word {
		font-size: 1.32rem;
		font-weight: 900;
		line-height: 1.05;
		text-transform: capitalize;
		color: #4a342e;
	}

	.mw-option.good .mw-option-word {
		color: #2d6b32;
	}

	.mw-tag-hole {
		position: absolute;
		left: 0.4rem;
		top: 50%;
		width: 0.55rem;
		height: 0.55rem;
		transform: translateY(-50%);
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid #a66d36;
	}

	.mw-option.good .mw-tag-hole {
		border-color: #5fae62;
		background: #e6f7df;
	}

	.mw-option-check {
		position: absolute;
		right: -0.4rem;
		top: -0.45rem;
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 50%;
		background: #5fae62;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.72rem;
		font-weight: 900;
		animation: wp-pop 300ms ease;
	}

	.mw-burst {
		transform: translate(-50%, -50%);
	}

	/* ── C — Word-bot matcher ──────────────────────────────────────────────── */
	.wm-stage {
		min-height: 26rem;
		padding: 0.8rem 0.9rem 0.9rem;
		background: linear-gradient(#dfe8f7 0%, #ccd9ef 62%, #b7c6e0 100%);
		display: flex;
		flex-direction: column;
	}

	.wm-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 0;
		overflow: hidden;
		background-image:
			linear-gradient(rgba(255, 255, 255, 0.25) 1px, transparent 1px),
			linear-gradient(90deg, rgba(255, 255, 255, 0.25) 1px, transparent 1px);
		background-size: 2.2rem 2.2rem;
	}

	.wm-wall {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 5.2rem;
		background: linear-gradient(#a8b7d4, #8fa1c2);
		border-top: 3px solid #7f92b5;
	}

	.wm-lamp {
		position: absolute;
		top: 0.65rem;
		width: 1.7rem;
		height: 1.25rem;
		border-radius: 0.2rem 0.2rem 0.8rem 0.8rem;
		background: linear-gradient(#fff3b0, #ffd66e);
		border: 2px solid #b58a2a;
		box-shadow: 0 0.45rem 1.1rem rgba(255, 214, 110, 0.85);
		animation: wm-lamp-glow 2.6s ease-in-out infinite alternate;
	}

	.wm-lamp::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.65rem;
		width: 2px;
		height: 0.65rem;
		background: #4c5a7a;
	}

	.wm-lamp.l1 {
		left: 1.4rem;
	}

	.wm-lamp.l2 {
		left: 50%;
		transform: translateX(-50%);
		animation-delay: -0.9s;
	}

	.wm-lamp.l3 {
		right: 1.4rem;
		animation-delay: -1.7s;
	}

	.wm-pipe {
		position: absolute;
		display: block;
		border-radius: 999px;
		background: linear-gradient(#9fb0cf, #7c8fb5);
		border: 2px solid #63769a;
		opacity: 0.75;
	}

	.wm-pipe.p1 {
		left: 0;
		right: 0;
		top: 3.35rem;
		height: 0.55rem;
	}

	.wm-pipe.p2 {
		right: 4.2rem;
		top: 3.35rem;
		width: 0.55rem;
		height: 2.6rem;
	}

	.wm-gear {
		position: absolute;
		font-size: 2.5rem;
		line-height: 1;
		color: #6d7fa3;
		opacity: 0.65;
		animation: wm-gear-spin 9s linear infinite;
	}

	.wm-gear.g1 {
		right: 0.9rem;
		top: 1.3rem;
	}

	.wm-gear.g2 {
		left: 0.9rem;
		top: 4.9rem;
		font-size: 1.8rem;
		animation-duration: 7s;
		animation-direction: reverse;
	}

	.wm-factory {
		position: relative;
		z-index: 2;
		flex: 1;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 1rem;
		padding: 0.35rem 0.2rem 0.2rem;
	}

	.wm-bot {
		position: relative;
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-bottom: 0.5rem;
	}

	.wm-bot.green {
		animation: wm-bot-cheer 460ms ease;
	}

	.wm-bot.oops {
		animation: wm-bot-oops 360ms ease;
	}

	.wm-antenna {
		position: relative;
		width: 0.3rem;
		height: 1.75rem;
		border-radius: 999px;
		background: #4c5a7a;
	}

	.wm-antenna-tip {
		position: absolute;
		left: 50%;
		top: -0.78rem;
		width: 1.1rem;
		height: 1.1rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 36% 34%, #ffd0c8, #e4574f 70%);
		border: 2px solid #b93a34;
		animation: wm-antenna-blink 1.8s ease-in-out infinite;
	}

	.wm-bot.green .wm-antenna-tip {
		border-color: #2f8735;
		background: radial-gradient(circle at 36% 34%, #d9ffd0, #4fc45a 70%);
		animation: wm-antenna-happy 0.32s ease-in-out infinite alternate;
	}

	.wm-bot.oops .wm-antenna-tip {
		animation: none;
		background: radial-gradient(circle at 36% 34%, #ffd6d0, #e4574f 70%);
		border-color: #b93a34;
	}

	.wm-head {
		position: relative;
		width: 8.6rem;
		height: 5rem;
		margin-top: 0.2rem;
		border-radius: 1.2rem;
		border: 3px solid #3c5578;
		background: linear-gradient(#9fc2ea, #7da3d6);
		box-shadow: inset 0 0.32rem 0 rgba(255, 255, 255, 0.32);
		display: grid;
		place-items: center;
	}

	.wm-ear {
		position: absolute;
		top: 50%;
		width: 0.9rem;
		height: 1.7rem;
		transform: translateY(-50%);
		border-radius: 0.35rem;
		background: #7da3d6;
		border: 3px solid #3c5578;
	}

	.wm-ear.l {
		left: -0.85rem;
	}

	.wm-ear.r {
		right: -0.85rem;
	}

	.wm-face {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.9rem;
		width: 6.4rem;
		height: 3.35rem;
		border-radius: 0.9rem;
		background: #2b3550;
		border: 2.5px solid #1f2740;
		position: relative;
		transition: background-color 140ms ease;
	}

	.wm-eye {
		display: block;
		width: 0.95rem;
		height: 1.25rem;
		border-radius: 50%;
		background: #9fe3ff;
		box-shadow: 0 0 0 0.18rem rgba(159, 227, 255, 0.18);
		transition: background-color 140ms ease;
	}

	.wm-mouth {
		position: absolute;
		left: 50%;
		bottom: 0.52rem;
		width: 1.35rem;
		height: 0.36rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #9fe3ff;
		transition: background-color 140ms ease;
	}

	.wm-bot.green .wm-face {
		background: #1f4a2c;
	}

	.wm-bot.green .wm-eye,
	.wm-bot.green .wm-mouth {
		background: #b9ffb0;
	}

	.wm-bot.oops .wm-face {
		background: #6b1f22;
	}

	.wm-bot.oops .wm-eye,
	.wm-bot.oops .wm-mouth {
		background: #ffd6d0;
	}

	.wm-body {
		position: relative;
		width: 11.4rem;
		padding: 0.62rem 0.6rem 0.55rem;
		border-radius: 1.05rem;
		border: 3px solid #3c5578;
		background: linear-gradient(#9fc2ea, #6f94c8);
		box-shadow:
			inset 0 0.3rem 0 rgba(255, 255, 255, 0.3),
			0 0.4rem 0.8rem rgba(60, 85, 120, 0.25);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.38rem;
	}

	.wm-screen {
		width: 100%;
		min-height: 5.2rem;
		padding: 0.42rem;
		border-radius: 0.8rem;
		border: 3px solid #e0b264;
		background: #fff4d6;
		box-shadow: inset 0 0.2rem 0.4rem rgba(150, 100, 30, 0.18);
		display: grid;
		place-items: center;
		transition:
			background-color 140ms ease,
			border-color 140ms ease;
	}

	.wm-bot.green .wm-screen {
		background: #dff5d8;
		border-color: #5fae62;
	}

	.wm-bot.oops .wm-screen {
		background: #fde7e5;
		border-color: #e4574f;
	}

	.wm-target {
		display: grid;
		place-items: center;
		min-width: 6.4rem;
		padding: 0.32rem 0.7rem;
		border-radius: 0.65rem;
		border: 2.5px solid #e7c58f;
		background: #fffdf7;
		box-shadow: 0 0.22rem 0 rgba(180, 140, 80, 0.35);
		transition:
			background-color 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease,
			color 140ms ease;
	}

	.wm-target.good {
		background-color: #ffffff;
		border-color: #5fae62;
		box-shadow:
			0 0 0 3px rgba(255, 214, 110, 0.9),
			0 0 0 6px rgba(245, 166, 35, 0.35);
		animation: sm-good-pop 360ms ease;
	}

	.wm-target-word {
		font-size: 2.05rem;
		font-weight: 900;
		line-height: 1.05;
		text-transform: capitalize;
		color: #4a342e;
		transition: color 140ms ease;
	}

	.wm-target.good .wm-target-word {
		color: #2d6b32;
	}

	.wm-bot.oops .wm-target-word {
		color: #b93a34;
	}

	.wm-target-pic {
		font-size: 2.9rem;
		line-height: 1;
	}

	.wm-dots {
		display: flex;
		gap: 0.38rem;
	}

	.wm-dots i {
		display: block;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #ffd66e;
		border: 2px solid #b98a2a;
	}

	.wm-arm {
		position: absolute;
		top: 1rem;
		width: 0.78rem;
		height: 3rem;
		border-radius: 0.5rem;
		background: #7da3d6;
		border: 3px solid #3c5578;
		transform-origin: top center;
		transition: transform 240ms ease;
	}

	.wm-arm.l {
		left: -1.02rem;
		transform: rotate(22deg);
	}

	.wm-arm.r {
		right: -1.02rem;
		transform: rotate(-22deg);
	}

	.wm-bot.green .wm-arm.l {
		transform: rotate(148deg);
	}

	.wm-bot.green .wm-arm.r {
		transform: rotate(-148deg);
	}

	.wm-conveyor {
		flex: 1;
		min-width: 0;
		max-width: 28rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		position: relative;
		margin-bottom: 0.4rem;
	}

	.wm-tiles {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		width: 100%;
		padding: 0.2rem 0.3rem 0;
		margin-bottom: -0.35rem;
	}

	.wm-option {
		width: 4rem;
		height: 4rem;
		border-radius: 0.9rem;
		border: 3px solid #8fa3c8;
		background: #fffdf7;
		box-shadow: 0 0.28rem 0 #7c8fb5;
	}

	.wm-option.good {
		background-color: #e6f7df;
		border-color: #5fae62;
		box-shadow:
			0 0 0 3px rgba(255, 214, 110, 0.9),
			0 0 0 6px rgba(245, 166, 35, 0.4),
			0 0.34rem 0 #8ccf8e;
		animation: wm-tile-lift 380ms ease;
	}

	.wm-option-art {
		display: grid;
		place-items: center;
	}

	.wm-option-pic {
		font-size: 2.3rem;
		line-height: 1;
	}

	.wm-option-word {
		font-size: 1.28rem;
		font-weight: 900;
		line-height: 1.05;
		text-transform: capitalize;
		color: #4a342e;
	}

	.wm-option.good .wm-option-word {
		color: #2d6b32;
	}

	.wm-option-check {
		position: absolute;
		right: -0.4rem;
		top: -0.45rem;
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 50%;
		background: #5fae62;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.72rem;
		font-weight: 900;
		animation: wp-pop 300ms ease;
	}

	.wm-beam {
		position: absolute;
		left: -6%;
		right: -6%;
		top: 50%;
		height: 0.34rem;
		border-radius: 999px;
		background: linear-gradient(90deg, transparent, #ffd66e, #f5a623, #ffd66e, transparent);
		box-shadow: 0 0 0.8rem #f5a623;
		pointer-events: none;
		animation: wm-beam-sweep 0.46s ease-in-out infinite alternate;
	}

	.wm-belt {
		position: relative;
		width: 100%;
		height: 1.85rem;
		border-radius: 999px;
		border: 3px solid #4c5a7a;
		background: repeating-linear-gradient(90deg, #7c8bab 0 0.8rem, #5d6b8c 0.8rem 1.6rem);
		box-shadow: 0 0.32rem 0 #3c4866;
		animation: wm-belt-roll 1.4s linear infinite;
	}

	.wm-conveyor.paused .wm-belt {
		animation-play-state: paused;
	}

	.wm-roller {
		position: absolute;
		top: 50%;
		width: 1.2rem;
		height: 1.2rem;
		transform: translateY(-50%);
		border-radius: 50%;
		border: 2.5px solid #4c5a7a;
		background: radial-gradient(circle at 38% 32%, #f2f6fb, #b6c3d9 60%, #7f90ae 100%);
	}

	.wm-roller.l {
		left: 0.35rem;
	}

	.wm-roller.r {
		right: 0.35rem;
	}

	.wm-legs {
		display: flex;
		justify-content: space-between;
		width: 84%;
	}

	.wm-legs i {
		display: block;
		width: 1rem;
		height: 1.1rem;
		border: 2.5px solid #4c5a7a;
		border-top: none;
		border-radius: 0 0 0.4rem 0.4rem;
		background: linear-gradient(#7c8bab, #5d6b8c);
	}

	.wm-burst {
		transform: translate(-50%, -50%);
	}

	/* Final option state colours beat later mechanic base backgrounds. */
	.wp-option.good {
		background-color: #e6f7df;
		background-image: none;
		border-color: #5fae62;
		box-shadow:
			0 0 0 3px rgba(255, 214, 110, 0.9),
			0 0 0 6px rgba(245, 166, 35, 0.4),
			0 0.4rem 0.8rem rgba(95, 174, 98, 0.28);
	}

	.wp-option.wrong {
		background-color: #fde7e5;
		background-image: none;
		border-color: #e4574f;
		animation: wp-wobble 360ms ease;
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
	.wp-stage[data-phase='done'] {
		min-height: 0;
		padding: 0.4rem 0.4rem 0.6rem;
		display: block;
		background: transparent;
		border-color: transparent;
		overflow: visible;
	}

	.proto-done {
		position: relative;
		text-align: center;
		padding: 0.85rem 0.4rem 0.9rem;
	}

	.wp-win-art {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1rem;
		width: fit-content;
		margin: 0 auto 0.5rem;
		padding: 0.55rem 1.1rem;
		border-radius: 1.1rem;
		border: 3px dashed #d9a441;
		background: #fffaf0;
		box-shadow: 0 0.35rem 0.8rem rgba(150, 110, 60, 0.12);
	}

	.wp-win-cue {
		display: block;
		width: 3.6rem;
		height: 3.6rem;
	}

	.wp-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.proto-done h2 {
		margin: 0.2rem 0 0.25rem;
		font-size: 1.55rem;
	}

	.proto-done p {
		margin: 0 0 0.45rem;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}

	.wp-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.3rem;
		margin-bottom: 0.55rem;
		color: #f5a623;
		font-size: 1.75rem;
		line-height: 1;
		text-shadow: 0 0.12rem 0 #c47b12;
	}

	.wp-win-stars span:nth-child(2) {
		transform: translateY(-0.2rem) scale(1.12);
	}

	/* ── Tray ──────────────────────────────────────────────────────────────── */
	.proto-tray {
		margin-top: 1rem;
		padding: 0.85rem 0.95rem 0.95rem;
		border-radius: 1rem;
		border: 1px solid #efdcc0;
		background: #fffdf7;
		box-shadow: 0 0.35rem 0.8rem rgba(150, 110, 60, 0.08);
	}

	.proto-tray h2 {
		margin: 0 0 0.55rem;
		font-size: 0.98rem;
	}

	.proto-tray h2 small {
		display: block;
		margin-top: 0.15rem;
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
		gap: 0.5rem;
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
		min-width: 12rem;
		text-align: center;
		line-height: 1.2;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes wp-spark-fly {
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

	@keyframes wp-pop {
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

	@keyframes wp-wobble {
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
			transform: translateX(-0.18rem) rotate(-2deg);
		}
	}

	@keyframes wp-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.22rem) rotate(-3deg);
		}
		55% {
			transform: translateX(0.22rem) rotate(3deg);
		}
		80% {
			transform: translateX(-0.1rem);
		}
	}

	@keyframes sm-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.07);
		}
	}

	@keyframes sm-cloud-drift {
		from {
			transform: translateX(-0.35rem);
		}
		to {
			transform: translateX(0.45rem);
		}
	}

	@keyframes sm-leaf-sway {
		from {
			transform: rotate(-6deg);
		}
		to {
			transform: rotate(6deg);
		}
	}

	@keyframes sm-pointer-bob {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-0.18rem);
		}
	}

	@keyframes sm-good-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.09) translateY(-0.16rem);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes sm-hop {
		0%,
		100% {
			transform: translateY(0);
		}
		35% {
			transform: translateY(-0.5rem) scale(1.04);
		}
		65% {
			transform: translateY(0.06rem);
		}
	}

	@keyframes sm-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.24rem) rotate(-4deg);
		}
		55% {
			transform: translateX(0.24rem) rotate(4deg);
		}
		80% {
			transform: translateX(-0.1rem);
		}
	}

	@keyframes mw-sign-sway {
		from {
			transform: translateX(-50%) rotate(-3deg);
		}
		to {
			transform: translateX(-50%) rotate(3deg);
		}
	}

	@keyframes mw-drop-in {
		0% {
			transform: translateY(-2.6rem) scale(0.72);
			opacity: 0;
		}
		65% {
			transform: translateY(0.16rem) scale(1.04);
			opacity: 1;
		}
		100% {
			transform: translateY(0) scale(1);
			opacity: 1;
		}
	}

	@keyframes mw-hop {
		0%,
		100% {
			transform: translateY(0);
		}
		35% {
			transform: translateY(-0.5rem) scale(1.04);
		}
		65% {
			transform: translateY(0.06rem);
		}
	}

	@keyframes mw-option-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.08) translateY(-0.18rem);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes wm-lamp-glow {
		from {
			box-shadow: 0 0.35rem 0.8rem rgba(255, 214, 110, 0.55);
		}
		to {
			box-shadow: 0 0.55rem 1.4rem rgba(255, 214, 110, 0.95);
		}
	}

	@keyframes wm-gear-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes wm-antenna-blink {
		0%,
		100% {
			opacity: 1;
			transform: translateX(-50%) scale(1);
		}
		50% {
			opacity: 0.55;
			transform: translateX(-50%) scale(0.86);
		}
	}

	@keyframes wm-antenna-happy {
		from {
			opacity: 1;
			transform: translateX(-50%) scale(0.86);
		}
		to {
			opacity: 0.55;
			transform: translateX(-50%) scale(1.12);
		}
	}

	@keyframes wm-bot-cheer {
		0% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.3rem) scale(1.04);
		}
		70% {
			transform: translateY(0.05rem) scale(0.99);
		}
		100% {
			transform: translateY(0) scale(1);
		}
	}

	@keyframes wm-bot-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.24rem) rotate(-2deg);
		}
		55% {
			transform: translateX(0.24rem) rotate(2deg);
		}
		80% {
			transform: translateX(-0.1rem);
		}
	}

	@keyframes wm-belt-roll {
		from {
			background-position: 0 0;
		}
		to {
			background-position: 3.2rem 0;
		}
	}

	@keyframes wm-beam-sweep {
		from {
			transform: translateY(-0.9rem);
		}
		to {
			transform: translateY(0.9rem);
		}
	}

	@keyframes wm-tile-lift {
		0% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.24rem) scale(1.06);
		}
		100% {
			transform: translateY(0) scale(1);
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
			padding: 0.95rem 0.9rem;
		}
		.proto-banner h1 {
			font-size: 1.4rem;
		}
		.proto-play-card {
			padding: 0.78rem 0.55rem 0.65rem;
		}
		.proto-title {
			font-size: 1.5rem;
		}
		.proto-sub {
			font-size: 0.8rem;
		}
		.wp-prompt {
			font-size: 1rem;
		}
		.wp-helper {
			font-size: 0.78rem;
		}
		.proto-switcher {
			font-size: 0.72rem;
			gap: 0.35rem;
			padding: 0.28rem 0.35rem;
			max-width: calc(100vw - 0.6rem);
		}
		.proto-switcher-label {
			min-width: 0;
			overflow: hidden;
			text-overflow: ellipsis;
		}
		.proto-switcher-arrow {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1rem;
		}
		.cue-grid {
			grid-template-columns: repeat(5, minmax(0, 1fr));
			gap: 0.35rem;
		}
		/* A mobile */
		.sm-stage {
			min-height: 0;
			padding: 0.55rem 0.4rem 0.55rem;
		}
		.sm-window {
			left: 0.5rem;
			top: 0.5rem;
			width: 5.6rem;
			height: 4.2rem;
			border-width: 3px;
		}
		.sm-sun {
			right: 0.5rem;
			top: 0.4rem;
			width: 1.4rem;
			height: 1.4rem;
		}
		.sm-shelf {
			right: 0.5rem;
			top: 0.5rem;
			width: 5.6rem;
			height: 4.4rem;
			padding: 0 0.22rem 0.42rem;
			gap: 0.08rem;
		}
		.sm-shelf-book {
			height: calc(var(--bh, 3rem) * 0.66);
		}
		.sm-plant {
			left: 0.55rem;
			bottom: 0.5rem;
			width: 2.6rem;
			height: 3.4rem;
		}
		.sm-leaf {
			width: 0.95rem;
			height: 1.85rem;
		}
		.sm-leaf.l1 {
			left: 0.3rem;
			bottom: 1.2rem;
		}
		.sm-leaf.l2 {
			left: 0.9rem;
			bottom: 1.35rem;
			height: 2.1rem;
		}
		.sm-leaf.l3 {
			right: 0.32rem;
			bottom: 1.2rem;
		}
		.sm-pot {
			left: 0.55rem;
			width: 1.6rem;
			height: 1.15rem;
		}
		.sm-rug {
			height: 1.8rem;
			bottom: 0.55rem;
		}
		.sm-nook {
			padding-top: 4.35rem;
			display: block;
		}
		.sm-bunny {
			position: absolute;
			left: 0.15rem;
			bottom: 0.15rem;
			width: 3.2rem;
			height: 3.7rem;
			margin: 0;
			z-index: 3;
		}
		.sm-bunny-art {
			width: 3.2rem;
			height: 3.2rem;
		}
		.sm-bunny-book {
			width: 2rem;
			height: 1.15rem;
		}
		.sm-table {
			max-width: none;
			padding-left: 2.85rem;
		}
		.sm-book {
			grid-template-columns: minmax(0, 0.84fr) 0.36rem minmax(0, 1.16fr);
			padding: 0.3rem;
		}
		.sm-page {
			min-height: 8.3rem;
			padding: 0.4rem 0.3rem;
		}
		.sm-target {
			width: min(6.5rem, 100%);
			min-height: 4.8rem;
			padding: 0.35rem 0.25rem;
		}
		.sm-target-word {
			font-size: clamp(1.65rem, 7.2vw, 2.1rem);
		}
		.sm-target-pic {
			font-size: 2.8rem;
		}
		.sm-target-star {
			font-size: 0.7rem;
			right: 0.2rem;
			bottom: 0.12rem;
		}
		.sm-tray {
			gap: 0.3rem;
		}
		.sm-option {
			width: 3.1rem;
			height: 3.1rem;
			border-width: 2.5px;
			border-radius: 0.7rem;
		}
		.sm-option-pic {
			font-size: 1.7rem;
		}
		.sm-option-word {
			font-size: 0.98rem;
		}
		.sm-option-check {
			width: 1.1rem;
			height: 1.1rem;
			font-size: 0.6rem;
		}
		/* B mobile */
		.mw-stage {
			min-height: 0;
			padding: 0.5rem 0.4rem 0.55rem;
		}
		.mw-awning {
			height: 2.3rem;
			background: repeating-linear-gradient(
				90deg,
				#e4574f 0 1.25rem,
				#fff7ec 1.25rem 2.5rem
			);
		}
		.mw-awning::after {
			bottom: -0.45rem;
			height: 0.5rem;
			background: radial-gradient(circle at 0.62rem 0, #e4574f 0 0.6rem, transparent 0.63rem) 0 0 /
				2.5rem 0.5rem repeat-x;
		}
		.mw-sun {
			right: 2.1rem;
			top: 0.35rem;
			width: 1.8rem;
			height: 1.8rem;
		}
		.mw-cloud.c1 {
			left: 1.9rem;
			top: 0.6rem;
			width: 2rem;
		}
		.mw-cloud.c2 {
			right: 0.6rem;
			top: 1.55rem;
			width: 1.6rem;
		}
		.mw-sign {
			top: 1.4rem;
			width: 3.1rem;
			height: 2.25rem;
		}
		.mw-sign b {
			font-size: 1.3rem;
		}
		.mw-crate {
			width: 3.1rem;
			height: 2.4rem;
			font-size: 1.25rem;
		}
		.mw-crate.cr1 {
			left: 0.3rem;
			bottom: 9.6rem;
		}
		.mw-crate.cr2 {
			right: 0.3rem;
			bottom: 10.4rem;
		}
		.mw-stall {
			padding-top: 2.35rem;
			gap: 0.3rem;
		}
		.mw-top {
			gap: 0.6rem;
		}
		.mw-target {
			width: 5.7rem;
			min-height: 4rem;
			padding: 0.28rem 0.35rem;
			border-radius: 0.75rem;
		}
		.mw-target-word {
			font-size: clamp(1.55rem, 6.6vw, 2rem);
		}
		.mw-target-pic {
			font-size: 2.4rem;
		}
		.mw-easel {
			padding-bottom: 0.95rem;
		}
		.mw-easel-leg {
			height: 1.2rem;
			width: 0.42rem;
		}
		.mw-easel-leg.l {
			left: 1.2rem;
		}
		.mw-easel-leg.r {
			right: 1.2rem;
		}
		.mw-basket {
			width: 9.4rem;
			min-height: 4.35rem;
			padding: 0.35rem 0.35rem 0.4rem;
		}
		.mw-basket-handle {
			top: -1.75rem;
			width: 5.1rem;
			height: 2.5rem;
			border-width: 0.32rem;
		}
		.mw-basket-weave {
			min-height: 2.5rem;
		}
		.mw-pair-card {
			min-width: 2.35rem;
			height: 2.45rem;
			padding: 0.1rem 0.35rem;
		}
		.mw-pair-card.word {
			font-size: 1.1rem;
		}
		.mw-pair-card.pic {
			font-size: 1.45rem;
		}
		.mw-link {
			width: 0.9rem;
		}
		.mw-bunny {
			width: 3.6rem;
			height: 4.2rem;
		}
		.mw-bunny-art {
			width: 3.6rem;
			height: 3.6rem;
		}
		.mw-apron {
			width: 2.3rem;
			height: 1.7rem;
		}
		.mw-apron::before {
			width: 2.6rem;
			height: 0.32rem;
		}
		.mw-counter {
			padding: 0.88rem 0.35rem 0.6rem;
		}
		.mw-cards {
			gap: 0.35rem;
		}
		.mw-option.pic {
			width: 3.35rem;
			height: 3.35rem;
		}
		.mw-option-pic {
			font-size: 1.9rem;
		}
		.mw-option.tag {
			min-width: 3.3rem;
			height: 3.2rem;
			padding: 0 0.42rem 0 0.85rem;
		}
		.mw-option-word {
			font-size: 1.05rem;
		}
		.mw-tag-hole {
			left: 0.28rem;
			width: 0.42rem;
			height: 0.42rem;
		}
		.mw-option-check {
			width: 1.15rem;
			height: 1.15rem;
			font-size: 0.62rem;
		}
		/* C mobile */
		.wm-stage {
			min-height: 0;
			padding: 0.5rem 0.4rem 0.55rem;
		}
		.wm-lamp {
			width: 1.35rem;
			height: 1rem;
		}
		.wm-lamp.l1 {
			left: 0.6rem;
		}
		.wm-lamp.l3 {
			right: 0.6rem;
		}
		.wm-pipe.p2 {
			display: none;
		}
		.wm-gear {
			font-size: 1.7rem;
		}
		.wm-gear.g1 {
			right: 0.45rem;
			top: 1.5rem;
		}
		.wm-gear.g2 {
			left: 0.45rem;
			top: 2.5rem;
			font-size: 1.2rem;
		}
		.wm-factory {
			flex-direction: column;
			align-items: center;
			gap: 0.35rem;
			padding: 0.3rem 0.1rem 0.1rem;
		}
		.wm-bot {
			margin-bottom: 0;
		}
		.wm-antenna {
			height: 1.2rem;
		}
		.wm-antenna-tip {
			width: 0.9rem;
			height: 0.9rem;
			top: -0.72rem;
		}
		.wm-head {
			width: 6.6rem;
			height: 3.8rem;
		}
		.wm-face {
			width: 4.9rem;
			height: 2.55rem;
			gap: 0.7rem;
		}
		.wm-eye {
			width: 0.75rem;
			height: 1rem;
		}
		.wm-mouth {
			bottom: 0.36rem;
			width: 1.05rem;
			height: 0.3rem;
		}
		.wm-body {
			width: 8.9rem;
			padding: 0.45rem 0.45rem 0.42rem;
		}
		.wm-screen {
			min-height: 4.15rem;
			padding: 0.32rem;
		}
		.wm-target {
			min-width: 5.2rem;
			padding: 0.24rem 0.5rem;
		}
		.wm-target-word {
			font-size: 1.6rem;
		}
		.wm-target-pic {
			font-size: 2.2rem;
		}
		.wm-arm {
			height: 2.25rem;
			width: 0.64rem;
			top: 0.72rem;
		}
		.wm-arm.l {
			left: -0.82rem;
		}
		.wm-arm.r {
			right: -0.82rem;
		}
		.wm-conveyor {
			max-width: none;
			width: 100%;
			margin-bottom: 0;
		}
		.wm-tiles {
			gap: 0.32rem;
			padding: 0.1rem 0.1rem 0;
		}
		.wm-option {
			width: 3.35rem;
			height: 3.35rem;
			border-width: 2.5px;
			border-radius: 0.72rem;
		}
		.wm-option-pic {
			font-size: 1.9rem;
		}
		.wm-option-word {
			font-size: 1.05rem;
		}
		.wm-option-check {
			width: 1.15rem;
			height: 1.15rem;
			font-size: 0.62rem;
		}
		.wm-belt {
			height: 1.45rem;
		}
		.wm-roller {
			width: 0.95rem;
			height: 0.95rem;
		}
		.wm-legs i {
			height: 0.85rem;
			width: 0.85rem;
		}
		/* Done / tray mobile */
		.proto-done h2 {
			font-size: 1.35rem;
		}
		.wp-win-cue {
			width: 3rem;
			height: 3rem;
		}
		.proto-tray {
			padding: 0.75rem 0.55rem 0.8rem;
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
		.wp-burst {
			display: none !important;
		}
	}
</style>
