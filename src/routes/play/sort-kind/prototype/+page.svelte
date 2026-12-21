<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Sort by kind redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), built from real seeded pickRounds
	 * rounds and reusing only shared KindArt, BunnyFace (face.happy), FruitArt
	 * (fruit.apple + fruit.watermelon for the win frame) and Confetti:
	 *   A Picnic basket sort (pk-)  — pick the loose picture, then tap its basket.
	 *   B Market crate drop (mk-)   — one tap: send the picture straight to a crate.
	 *   C Sorting station (gk-)     — aim a chute, then pull the lever.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		GROUP_EMBLEM,
		KIND_FACES,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		kindArtKey,
		mechanicConfig,
		type PrototypeMechanicKey,
		type SortKindDemoBoard
	} from '#lib/sort-kind-prototype.js';
	import { KIND_ROUNDS, MAX_KIND_LEVEL, type KindFaceId, type KindId } from '#lib/sort-kind.js';
	import { stickerForKey } from '#lib/art/stickers.js';
	import { playSfx } from '#lib/sound.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import KindArt from '#lib/components/KindArt.svelte';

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
	const BUNTING = Array.from({ length: 7 }, (_, i) => i);
	const VALANCE = Array.from({ length: 8 }, (_, i) => i);

	const ART_TRAY = KIND_FACES.map((face) => {
		const key = kindArtKey(face);
		return { face, key, sticker: stickerForKey(key) !== null };
	});

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/sort-kind', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let misses = $state(0);
	// A: the loose picture has been picked up (mirrors "tap a picture, then its group").
	let pickedUp = $state(false);
	// C: the chute currently aimed at, waiting for the lever.
	let aimed = $state<KindId | null>(null);
	// The group committed to on this board (stays for the hold, cleared after a wrong lock).
	let choiceKind = $state<KindId | null>(null);
	let wrongKind = $state<KindId | null>(null);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');

	function bucketLabel(kind: KindId): string {
		if (kind === 'animal') return m.kind_animal();
		if (kind === 'food') return m.kind_food();
		return m.kind_toy();
	}

	function faceLabel(face: KindFaceId): string {
		if (face === 'cat') return m.kind_face_cat();
		if (face === 'dog') return m.kind_face_dog();
		if (face === 'bird') return m.kind_face_bird();
		if (face === 'fish') return m.kind_face_fish();
		if (face === 'bunny') return m.kind_face_bunny();
		if (face === 'bear') return m.kind_face_bear();
		if (face === 'apple') return m.kind_face_apple();
		if (face === 'banana') return m.kind_face_banana();
		if (face === 'carrot') return m.kind_face_carrot();
		if (face === 'bread') return m.kind_face_bread();
		if (face === 'cookie') return m.kind_face_cookie();
		if (face === 'cheese') return m.kind_face_cheese();
		if (face === 'ball') return m.kind_face_ball();
		if (face === 'block') return m.kind_face_block();
		if (face === 'car') return m.kind_face_car();
		if (face === 'doll') return m.kind_face_doll();
		if (face === 'kite') return m.kind_face_kite();
		return m.kind_face_drum();
	}

	const promptText = $derived(m.kind_prompt());
	const faceText = $derived(faceLabel(current.face));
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
		board = 0;
		pips = Array.from({ length: TOTAL_HONEY_PIPS }, () => false);
		done = false;
		feedback = null;
		misses = 0;
		pickedUp = false;
		aimed = null;
		choiceKind = null;
		wrongKind = null;
	}

	function fillPip(index: number): void {
		if (index < 0 || index >= pips.length) return;
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function pickUp(): void {
		if (!alive || done || feedback !== null || pickedUp) return;
		pickedUp = true;
	}

	function aimChute(kind: KindId): void {
		if (!alive || done || feedback !== null) return;
		if (!current.buckets.includes(kind)) return;
		aimed = kind;
	}

	function pullLever(): void {
		if (!alive || done || feedback !== null || aimed === null) return;
		judge(aimed);
	}

	function dropInBasket(kind: KindId): void {
		if (!alive || done || feedback !== null || !pickedUp) return;
		judge(kind);
	}

	function dropInCrate(kind: KindId): void {
		if (!alive || done || feedback !== null) return;
		judge(kind);
	}

	function judge(kind: KindId): void {
		if (!current.buckets.includes(kind)) return;
		choiceKind = kind;
		if (kind === current.answer) {
			wrongKind = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				pickedUp = false;
				aimed = null;
				choiceKind = null;
				wrongKind = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
				} else {
					board += 1;
				}
			});
		} else {
			wrongKind = kind;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				choiceKind = null;
				wrongKind = null;
				if (iteration === 'C') aimed = null;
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
	function boardSummary(b: SortKindDemoBoard): string {
		return `Board ${b.id} · ${b.label}`;
	}

	function choiceText(): string {
		if (done || choiceKind === null || feedback === null) return '—';
		if (correct) return `Placed ${current.face} → ${choiceKind} ✓`;
		if (wrongActive) return `Placed ${current.face} → ${choiceKind} · not ${current.answer}`;
		return '—';
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		round: done ? '—' : current.label,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice: choiceText(),
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="sk-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="sk-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel()}
	<div class="proto-done sk-done" data-mechanic={iteration}>
		<Confetti />
		<div class="sk-win-art" aria-hidden="true">
			<span class="sk-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="sk-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p>{m.cheer()}</p>
		<div class="sk-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn sk-play-again" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Sort by kind redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Sort by kind — mechanics</h1>
		<p>
			Learning goal: <strong>{m.kind_desc()}</strong> Existing shape: loose pictures with localized
			<code>kind_prompt</code> (<strong class="proto-prompt">“{promptText}”</strong>), group labels
			<code>kind_animal</code> / <code>kind_food</code> / <code>kind_toy</code>
			(<strong>“{bucketLabel('animal')} / {bucketLabel('food')} / {bucketLabel('toy')}”</strong>),
			picture names <code>kind_face_&#123;face&#125;</code> (<strong class="proto-hint">
				“{faceText} → {bucketLabel(current.answer)}”
			</strong>) and hint <code>kind_hint</code>. <code>KIND_LEVELS</code> sets each level’s
			<code>kinds</code>, <code>bucketCount</code>, <code>itemCount</code> and allowed
			<code>faces</code>; <code>MAX_KIND_LEVEL</code> is {MAX_KIND_LEVEL} and
			<code>pickRounds(config, rand)</code> deals <code>KIND_ROUNDS</code> ({KIND_ROUNDS}) rounds of
			real buckets + items. This round prototypes three genuinely different mechanics over the same
			four demo boards mirroring the level ladder (levels 1, 4, 7, 10), each board built from a real
			seeded
			<code>pickRounds</code> round (the round’s real group buckets are the options, one real item
			from the round is the picture to sort) and validated against
			<code>KIND_LEVELS</code>/<code>pickRounds</code>/<code>getKindLevel</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Picnic basket sort</strong>
			— a sunny picnic blanket with gingham cloth, sky, sun, clouds, hills, grass, a hamper, flowers,
			butterflies and the shared Bunny as guest; the loose picture sits on a plate and the group baskets
			line the blanket. Tap the picture to pick it up, then tap its basket: the picture lands in the basket
			with a honey ring, 6 sparks and a Bunny hop.
			<strong>B Market crate drop</strong>
			— a sunny market stall with a striped awning, bunting, wooden posts, a wooden counter, produce crates
			and the shared Bunny as shopkeeper; the picture waits on the counter. One tap on a crate sends the
			picture straight in — no picking up first.
			<strong>C Sorting station</strong>
			— a sunny garden sorting shed with a striped roof, turning gears, a conveyor belt carrying the picture,
			coloured chutes and a big lever, with the shared Bunny as engineer. Tap a chute to aim it, then
			pull the lever to sort the picture. Every right answer gives localized <code>correctTap</code>
			“{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks, a Bunny hop,
			<code>playSfx('correct')</code>
			and a 1040 ms honey-pip hold (the pip waits empty, fills after 140 ms, and the board advances when
			the 1040 ms hold ends; the 4th board stays at 3 full pips). Every wrong group gives localized
			<code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock (no fail
			state, misses counted). The win card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and localized
			Play again “{m.replay()}”. Shared art only: <code>KindArt</code> (the real page’s art
			component, every face),
			<code>BunnyFace</code> (<code>face.happy</code>), <code>FruitArt</code> (<code>
				fruit.apple
			</code>
			+ <code>fruit.watermelon</code> for the win frame) and <code>Confetti</code> — existing shared components
			and art keys, no new art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Sort by kind mechanics">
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
				<h2 class="proto-title">{m.kind_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips sk-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip sk-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="sk-prompt">{promptText}</p>
				<p class="sk-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Picnic basket sort ───────────────────────────────── -->
				<div
					class="sk-stage pk-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-face={current.face}
					data-round-index={current.roundIndex + 1}
					data-items={current.itemCount}
					data-groups={current.buckets.length}
					data-options={current.buckets.join(',')}
					data-answer={current.answer}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel()}
					{:else}
						<div class="pk-scene" aria-hidden="true">
							<span class="pk-sun"></span>
							<span class="pk-cloud pk-cloud-1"></span>
							<span class="pk-cloud pk-cloud-2"></span>
							<span class="pk-hill pk-hill-1"></span>
							<span class="pk-hill pk-hill-2"></span>
							<span class="pk-butterfly pk-butterfly-1"></span>
							<span class="pk-butterfly pk-butterfly-2"></span>
							<span class="pk-grass"></span>
						</div>
						<div class="pk-bunny sk-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="pk-hamper" aria-hidden="true">
							<span class="pk-hamper-handle"></span>
							<span class="pk-hamper-cloth"></span>
							<span class="pk-hamper-body"></span>
						</div>
						<div class="pk-blanket">
							<div class="pk-loose-spot">
								<button
									type="button"
									class="sk-loose pk-loose"
									class:selected={pickedUp}
									class:good={correct}
									data-face={current.face}
									data-kind={current.answer}
									aria-label={faceText}
									aria-pressed={pickedUp}
									disabled={feedback !== null}
									onclick={pickUp}
								>
									<span class="sk-loose-art">
										<KindArt face={current.face} happy={correct} label={faceText} i={0} />
									</span>
									<span class="sk-loose-tag">{faceText}</span>
								</button>
							</div>
							<div
								class="pk-baskets sk-options"
								role="group"
								aria-label={promptText}
								style={`--groups:${current.buckets.length}`}
							>
								{#each current.buckets as kind, index (kind)}
									{@const chosen = correct && kind === current.answer}
									<button
										type="button"
										class="sk-option pk-basket"
										class:good={chosen}
										class:wrong={wrongActive && kind === wrongKind}
										data-kind={kind}
										data-option={kind}
										aria-label={bucketLabel(kind)}
										disabled={!pickedUp || feedback !== null}
										onclick={() => dropInBasket(kind)}
									>
										<span class="pk-basket-handle" aria-hidden="true"></span>
										<span class="sk-emblem pk-basket-emblem" aria-hidden="true">
											<KindArt face={GROUP_EMBLEM[kind]} i={index} />
										</span>
										<span class="sk-option-label">{bucketLabel(kind)}</span>
										<span class="pk-basket-tray sk-tray">
											{#if chosen}
												<span class="sk-placed">
													<KindArt face={current.face} happy={true} i={0} />
												</span>
											{/if}
										</span>
										{#if chosen}
											{@render sparks('pk-burst')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
						<span class="pk-flower pk-flower-1" aria-hidden="true"></span>
						<span class="pk-flower pk-flower-2" aria-hidden="true"></span>
						<span class="pk-flower pk-flower-3" aria-hidden="true"></span>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Market crate drop ────────────────────────────────── -->
				<div
					class="sk-stage mk-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-face={current.face}
					data-round-index={current.roundIndex + 1}
					data-items={current.itemCount}
					data-groups={current.buckets.length}
					data-options={current.buckets.join(',')}
					data-answer={current.answer}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel()}
					{:else}
						<div class="mk-awning" aria-hidden="true">
							<span class="mk-awning-top"></span>
							<span class="mk-scallops">
								{#each VALANCE as scallop (scallop)}
									<i></i>
								{/each}
							</span>
						</div>
						<div class="mk-bunting" aria-hidden="true">
							{#each BUNTING as flag (flag)}
								<i></i>
							{/each}
						</div>
						<span class="mk-sun" aria-hidden="true"></span>
						<span class="mk-post mk-post-l" aria-hidden="true"></span>
						<span class="mk-post mk-post-r" aria-hidden="true"></span>
						<div class="mk-bunny sk-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="mk-side-crates" aria-hidden="true">
							<span class="mk-side-crate"><i></i><i></i><i></i></span>
							<span class="mk-side-crate mk-side-crate-2"><i></i><i></i><i></i></span>
						</div>
						<div class="mk-counter">
							<div class="mk-spot">
								<div
									class="sk-loose mk-loose"
									class:good={correct}
									data-face={current.face}
									data-kind={current.answer}
									aria-label={faceText}
								>
									<span class="sk-loose-art">
										<KindArt face={current.face} happy={correct} label={faceText} i={0} />
									</span>
									<span class="sk-loose-tag">{faceText}</span>
								</div>
							</div>
							<div
								class="mk-crates sk-options"
								role="group"
								aria-label={promptText}
								style={`--groups:${current.buckets.length}`}
							>
								{#each current.buckets as kind, index (kind)}
									{@const chosen = correct && kind === current.answer}
									<button
										type="button"
										class="sk-option mk-crate"
										class:good={chosen}
										class:wrong={wrongActive && kind === wrongKind}
										data-kind={kind}
										data-option={kind}
										aria-label={bucketLabel(kind)}
										disabled={feedback !== null}
										onclick={() => dropInCrate(kind)}
									>
										<span class="mk-crate-lip" aria-hidden="true"></span>
										<span class="sk-emblem mk-crate-emblem" aria-hidden="true">
											<KindArt face={GROUP_EMBLEM[kind]} i={index} />
										</span>
										<span class="sk-option-label">{bucketLabel(kind)}</span>
										<span class="mk-crate-tray sk-tray">
											{#if chosen}
												<span class="sk-placed">
													<KindArt face={current.face} happy={true} i={0} />
												</span>
											{/if}
										</span>
										{#if chosen}
											{@render sparks('mk-burst')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Sorting station ──────────────────────────────────── -->
				<div
					class="sk-stage gk-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-face={current.face}
					data-round-index={current.roundIndex + 1}
					data-items={current.itemCount}
					data-groups={current.buckets.length}
					data-options={current.buckets.join(',')}
					data-answer={current.answer}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel()}
					{:else}
						<div class="gk-scene" aria-hidden="true">
							<span class="gk-sun"></span>
							<span class="gk-cloud gk-cloud-1"></span>
							<span class="gk-hill gk-hill-1"></span>
							<span class="gk-hill gk-hill-2"></span>
							<span class="gk-grass"></span>
							<span class="gk-rope"></span>
							<span class="gk-flag gk-flag-1"></span>
							<span class="gk-flag gk-flag-2"></span>
						</div>
						<div class="gk-bunny sk-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="gk-shed">
							<span class="gk-roof" aria-hidden="true"></span>
							<span class="gk-gear gk-gear-1" aria-hidden="true"></span>
							<span class="gk-gear gk-gear-2" aria-hidden="true"></span>
							<div class="gk-belt">
								<span class="gk-belt-track" aria-hidden="true"></span>
								<span class="gk-roller gk-roller-1" aria-hidden="true"></span>
								<span class="gk-roller gk-roller-2" aria-hidden="true"></span>
								<div
									class="sk-loose gk-loose"
									class:good={correct}
									data-face={current.face}
									data-kind={current.answer}
									aria-label={faceText}
								>
									<span class="sk-loose-art">
										<KindArt face={current.face} happy={correct} label={faceText} i={0} />
									</span>
									<span class="sk-loose-tag">{faceText}</span>
								</div>
							</div>
							<div
								class="gk-chutes sk-options"
								role="group"
								aria-label={promptText}
								style={`--groups:${current.buckets.length}`}
							>
								{#each current.buckets as kind, index (kind)}
									{@const chosen = correct && kind === current.answer}
									<button
										type="button"
										class="sk-option gk-chute"
										class:aimed={aimed === kind && !correct && !wrongActive}
										class:good={chosen}
										class:wrong={wrongActive && kind === wrongKind}
										data-kind={kind}
										data-option={kind}
										aria-label={bucketLabel(kind)}
										aria-pressed={aimed === kind}
										disabled={feedback !== null}
										onclick={() => aimChute(kind)}
									>
										<span class="gk-chute-mouth" aria-hidden="true"></span>
										<span class="sk-emblem gk-chute-emblem" aria-hidden="true">
											<KindArt face={GROUP_EMBLEM[kind]} i={index} />
										</span>
										<span class="sk-option-label">{bucketLabel(kind)}</span>
										<span class="gk-chute-tray sk-tray">
											{#if chosen}
												<span class="sk-placed">
													<KindArt face={current.face} happy={true} i={0} />
												</span>
											{/if}
										</span>
										{#if chosen}
											{@render sparks('gk-burst')}
										{/if}
									</button>
								{/each}
							</div>
							<div class="gk-controls">
								<button
									type="button"
									class="gk-lever"
									class:pulled={correct}
									aria-label={active.leverLabel}
									disabled={aimed === null || feedback !== null}
									onclick={pullLever}
								>
									<span class="gk-lever-base" aria-hidden="true"></span>
									<span class="gk-lever-arm" aria-hidden="true"></span>
									<span class="gk-lever-text">{active.leverLabel}</span>
								</button>
							</div>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback sk-feedback"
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
					<dt>Round</dt>
					<dd data-state="round">{statePanel.round}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Sort by kind">
		<h2>
			Shared art reused
			<small>
				<code>KindArt</code> draws all {ART_TRAY.length} faces and the group emblems — {ART_TRAY.filter(
					(i) => i.sticker
				).length} sticker-backed faces (<code>kind.cat</code>, <code>kind.dog</code>,
				<code>kind.fish</code>, <code>kind.apple</code>, <code>kind.ball</code>) and {ART_TRAY.filter(
					(i) => !i.sticker
				).length} legacy SVG fallbacks; <code>BunnyFace</code> (<code>face.happy</code>) is picnic
				guest, shopkeeper and engineer; <code>FruitArt</code> (<code>fruit.apple</code> +
				<code>fruit.watermelon</code>) fills the win frame; <code>Confetti</code> plays on the win card
				— no new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid sk-tray-grid">
			{#each ART_TRAY as item, index (item.face)}
				<figure class="cue-item" data-face={item.face} data-sticker={item.sticker}>
					<span class="cue-art"><KindArt face={item.face} i={index} /></span>
					<figcaption>
						<code>{item.key}</code>
						<small class="cue-shared">{item.sticker ? 'sticker' : 'svg'}</small>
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
		min-height: 44px;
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

	.sk-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.sk-pips .sk-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.sk-pips .sk-pip.full {
		transform: scale(1.12);
	}

	.sk-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.sk-helper {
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

	.sk-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.sk-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared sort mechanics ────────────────────────────────────────────── */
	.sk-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.sk-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.sk-loose {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.08rem;
		width: 100%;
		height: 100%;
		padding: 0.18rem 0.2rem 0.22rem;
		border: none;
		border-radius: 1.1rem;
		background: transparent;
		color: inherit;
		font: inherit;
		cursor: default;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			background-color 180ms ease;
	}

	.pk-loose {
		cursor: pointer;
	}

	.sk-loose:disabled {
		cursor: default;
	}

	.sk-loose-art {
		display: flex;
		align-items: center;
		justify-content: center;
		flex: 1;
		width: 100%;
		min-height: 0;
		pointer-events: none;
	}

	.sk-loose-art :global(svg) {
		display: block;
		width: auto;
		height: 100%;
		max-width: 100%;
	}

	.sk-loose-tag {
		flex: none;
		display: inline-block;
		max-width: 100%;
		padding: 0.06rem 0.46rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #efdcc0;
		color: #7a4a12;
		font-size: 0.66rem;
		font-weight: 800;
		line-height: 1.35;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.sk-loose.selected {
		background: #fffdf7;
		box-shadow:
			0 0 0 0.22rem #5aa9e6,
			0 0 0 0.4rem rgba(90, 169, 230, 0.3);
		transform: translateY(-0.14rem);
	}

	.sk-loose.selected .sk-loose-tag {
		background: #e8f3fd;
		border-color: #9ecbe9;
		color: #2d5d7c;
	}

	.sk-loose.good {
		z-index: 5;
		background: #fffdf7;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: sk-loose-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sk-loose.good .sk-loose-tag {
		background: #f5a623;
		border-color: #f5a623;
		color: #ffffff;
	}

	.sk-loose.wrong {
		z-index: 5;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: sk-loose-wobble 420ms ease-in-out 1;
	}

	.sk-options {
		display: grid;
		grid-template-columns: repeat(var(--groups, 3), minmax(0, 1fr));
		gap: 0.55rem;
		align-items: stretch;
	}

	.sk-option {
		--swatch: #d9b98a;
		--edge: #d9b98a;
		--face: #fffdf7;
		--base: #c9a979;
		--tint: #fff3da;
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-start;
		gap: 0.18rem;
		min-width: 0;
		min-height: 7.4rem;
		padding: 0.5rem 0.38rem 0.5rem;
		border-radius: 1.05rem;
		border: 2.5px solid var(--edge);
		background: var(--face);
		color: var(--ink);
		font: inherit;
		cursor: pointer;
		box-shadow:
			0 0.28rem 0 var(--base),
			0 0.42rem 0.85rem rgba(80, 50, 20, 0.16);
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
	}

	.sk-option[data-kind='animal'] {
		--swatch: #5da85f;
		--edge: #6aaa5c;
		--face: #f2faee;
		--base: #4c8a4c;
		--tint: #def0d8;
	}

	.sk-option[data-kind='food'] {
		--swatch: #ef8c3b;
		--edge: #e3a05b;
		--face: #fff7ea;
		--base: #c47a30;
		--tint: #fbe3c6;
	}

	.sk-option[data-kind='toy'] {
		--swatch: #9b7ed9;
		--edge: #a58bdc;
		--face: #f7f3ff;
		--base: #7d63ba;
		--tint: #e6dcf8;
	}

	.sk-option:disabled {
		cursor: default;
	}

	.sk-option.aimed {
		border-color: #5aa9e6;
		box-shadow:
			0 0 0 0.24rem rgba(90, 169, 230, 0.5),
			0 0.28rem 0 var(--base);
		transform: translateY(-0.14rem);
	}

	.sk-option.good {
		z-index: 5;
		border-color: #f5a623;
		background: var(--tint);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.3),
			0 0.45rem 0.9rem rgba(140, 90, 20, 0.24);
		animation: sk-option-pop 360ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sk-option.wrong {
		z-index: 5;
		border-color: #e4574f;
		background: #fff1ef;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.24);
		animation: sk-option-wobble 420ms ease-in-out 1;
	}

	.sk-emblem {
		display: block;
		flex: none;
		width: 2.35rem;
		height: 2.35rem;
		pointer-events: none;
	}

	.sk-emblem :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sk-option-label {
		display: block;
		max-width: 100%;
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1.15;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.sk-tray {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		height: 2.3rem;
		margin-top: auto;
		border-radius: 0.55rem;
		background: rgba(255, 255, 255, 0.5);
		box-shadow: inset 0 0.12rem 0.28rem rgba(90, 60, 30, 0.14);
	}

	.sk-placed {
		display: block;
		width: 2rem;
		height: 2rem;
		animation: sk-placed-in 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sk-placed :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sk-burst {
		position: absolute;
		left: 50%;
		top: 34%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.sk-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: sk-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.sk-spark:nth-child(2n) {
		background: #ffd166;
	}

	.sk-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.sk-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared bunny wrapper ─────────────────────────────────────────────── */
	.sk-bunny {
		position: absolute;
		z-index: 3;
	}

	.sk-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sk-bunny.hop {
		animation: sk-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes sk-loose-hop {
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

	@keyframes sk-loose-wobble {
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

	@keyframes sk-option-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.06) translateY(-0.16rem);
		}
		100% {
			transform: scale(1.02) translateY(-0.06rem);
		}
	}

	@keyframes sk-option-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.28rem) rotate(2.5deg);
		}
		60% {
			transform: translateX(-0.2rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.16rem) rotate(1.5deg);
		}
	}

	@keyframes sk-placed-in {
		from {
			opacity: 0;
			transform: scale(0.5) translateY(-0.4rem);
		}
		to {
			opacity: 1;
			transform: scale(1) translateY(0);
		}
	}

	@keyframes sk-spark-fly {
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

	@keyframes sk-bunny-hop {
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

	@keyframes pk-sun-pulse {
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

	@keyframes pk-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes pk-butterfly-flutter {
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

	@keyframes mk-bunting-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes gk-flag-sway {
		0%,
		100% {
			transform: rotate(-5deg) skewX(-2deg);
		}
		50% {
			transform: rotate(5deg) skewX(2deg);
		}
	}

	@keyframes gk-gear-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	/* ── A — Picnic basket sort (pk-) ─────────────────────────────────────── */
	.pk-stage {
		background: linear-gradient(180deg, #b9e0fb 0%, #dff1ff 22%, #d4ecff 38%, #c6e6fb 100%);
		padding: 0.4rem 0.55rem 0.7rem;
	}

	.pk-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.pk-sun {
		position: absolute;
		top: 0.65rem;
		right: 26%;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: pk-sun-pulse 3.6s ease-in-out infinite;
	}

	.pk-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.3rem 0.35rem 0 -0.2rem #ffffff,
			-1.1rem 0.35rem 0 -0.3rem #ffffff;
		animation: pk-cloud-drift 11s ease-in-out infinite alternate;
	}

	.pk-cloud-1 {
		top: 1.15rem;
		left: 22%;
	}

	.pk-cloud-2 {
		top: 2.4rem;
		left: 44%;
		width: 3rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.pk-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.pk-hill-1 {
		top: 2.5rem;
		left: -8%;
		width: 62%;
		height: 3.9rem;
		background: #b4dd8c;
	}

	.pk-hill-2 {
		top: 2.1rem;
		right: -10%;
		width: 68%;
		height: 4.3rem;
		background: #9fd175;
	}

	.pk-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.1rem;
		bottom: 0;
		background: linear-gradient(#8fc46e, #79b25a);
	}

	.pk-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: pk-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.pk-butterfly-1 {
		top: 1.5rem;
		left: 34%;
	}

	.pk-butterfly-2 {
		top: 2.7rem;
		left: 56%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.pk-butterfly::before,
	.pk-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.pk-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.pk-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.pk-bunny {
		top: 1.05rem;
		left: 1.35rem;
		width: 4.6rem;
		height: 4.6rem;
	}

	.pk-hamper {
		position: absolute;
		top: 1.7rem;
		right: 1.4rem;
		width: 5rem;
		height: 4.3rem;
		z-index: 3;
		pointer-events: none;
	}

	.pk-hamper-handle {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2.6rem;
		height: 2.3rem;
		transform: translateX(-50%);
		border: 0.32rem solid #c58a4d;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}

	.pk-hamper-cloth {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: 1.3rem;
		height: 0.85rem;
		border-radius: 0.5rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.5rem, #fff7ec 0.5rem 1rem);
		box-shadow: 0 0.15rem 0.25rem rgba(80, 45, 15, 0.2);
		z-index: 2;
	}

	.pk-hamper-body {
		position: absolute;
		left: 0.15rem;
		right: 0.15rem;
		top: 1.85rem;
		bottom: 0;
		border-radius: 0.4rem 0.4rem 0.85rem 0.85rem;
		background: repeating-linear-gradient(0deg, #cf9552 0 0.44rem, #ad7236 0.44rem 0.62rem);
		box-shadow: 0 0.25rem 0.5rem rgba(80, 45, 15, 0.25);
	}

	.pk-blanket {
		position: relative;
		z-index: 2;
		margin: 6.6rem 0.9rem 0;
		padding: 1.05rem 0.6rem 0.5rem;
		border-radius: 1.1rem;
		border: 2px solid #f3dcc2;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(228, 87, 79, 0.22) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			repeating-linear-gradient(
				90deg,
				rgba(228, 87, 79, 0.22) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			#fff7e6;
		box-shadow: 0 0.35rem 0.8rem rgba(80, 50, 20, 0.16);
	}

	.pk-loose-spot {
		display: flex;
		justify-content: center;
		margin-bottom: 0.35rem;
	}

	.pk-loose {
		width: 5.5rem;
		height: 5.9rem;
		border-radius: 1.2rem;
		background: radial-gradient(circle at 50% 44%, #fffdf7 0 58%, #f3e3c8 100%);
		box-shadow:
			0 0.2rem 0.35rem rgba(90, 55, 20, 0.2),
			inset 0 -0.12rem 0 rgba(160, 120, 70, 0.25);
	}

	.pk-baskets {
		max-width: 32rem;
		margin: 0 auto;
		gap: clamp(0.35rem, 1.4vw, 0.6rem);
	}

	.pk-basket {
		min-height: 7.2rem;
		padding-top: 0.5rem;
		border-radius: 0.95rem 0.95rem 1.5rem 1.5rem;
		border-color: var(--edge);
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.13) 0 3px, transparent 3px 8px),
			linear-gradient(180deg, var(--face) 0%, #f1d7b0 46%, var(--tint) 100%);
	}

	.pk-basket-handle {
		position: absolute;
		left: 50%;
		top: -0.78rem;
		width: 3rem;
		height: 1.3rem;
		transform: translateX(-50%);
		border: 0.28rem solid #b07436;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
		pointer-events: none;
	}

	.pk-basket-tray {
		background: rgba(120, 72, 28, 0.14);
	}

	.pk-flower {
		position: absolute;
		z-index: 4;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.48rem 0 0 -0.14rem #ffffff,
			-0.48rem 0 0 -0.14rem #ffffff,
			0 0.48rem 0 -0.14rem #ffffff,
			0 -0.48rem 0 -0.14rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}

	.pk-flower-1 {
		left: 0.6rem;
		bottom: 0.5rem;
	}

	.pk-flower-2 {
		right: 0.7rem;
		bottom: 0.55rem;
	}

	.pk-flower-3 {
		top: 5.15rem;
		right: 31%;
	}

	/* ── B — Market crate drop (mk-) ──────────────────────────────────────── */
	.mk-stage {
		background: linear-gradient(180deg, #d4ecff 0%, #eef7ff 16%, #fff3dd 40%, #ffe8c4 100%);
		padding: 5.3rem 0.65rem 0.9rem;
	}

	.mk-sun {
		position: absolute;
		top: 3.35rem;
		right: 25%;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.2rem rgba(255, 210, 74, 0.7);
		z-index: 1;
		animation: mk-sun-pulse 3.6s ease-in-out infinite;
	}

	@keyframes mk-sun-pulse {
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

	.mk-awning {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 3.05rem;
		z-index: 4;
		pointer-events: none;
	}

	.mk-awning-top {
		display: block;
		height: 2.15rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 2.1rem, #fff7ec 2.1rem 4.2rem);
		border-bottom: 0.16rem solid rgba(140, 60, 30, 0.18);
		box-shadow: 0 0.25rem 0.5rem rgba(80, 40, 20, 0.14);
	}

	.mk-scallops {
		display: flex;
		height: 0.9rem;
	}

	.mk-scallops i {
		flex: 1;
		height: 0.9rem;
		border-radius: 0 0 999px 999px;
		background: #e4574f;
		box-shadow: 0 0.12rem 0.2rem rgba(80, 40, 20, 0.12);
	}

	.mk-scallops i:nth-child(2n) {
		background: #fff7ec;
	}

	.mk-bunting {
		position: absolute;
		top: 3.05rem;
		left: 4%;
		right: 4%;
		display: flex;
		justify-content: space-between;
		z-index: 5;
		pointer-events: none;
	}

	.mk-bunting::before {
		content: '';
		position: absolute;
		left: -1%;
		right: -1%;
		top: -0.1rem;
		height: 2px;
		background: #b98a5a;
	}

	.mk-bunting i {
		position: relative;
		width: 1.05rem;
		height: 1.15rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: 50% 0;
		animation: mk-bunting-sway 2.8s ease-in-out infinite;
	}

	.mk-bunting i:nth-child(2n) {
		background: #5aa9e6;
		animation-delay: -0.5s;
	}

	.mk-bunting i:nth-child(3n) {
		background: #6aa84f;
		animation-delay: -1.1s;
	}

	.mk-bunting i:nth-child(4n) {
		background: #9b7ed9;
		animation-delay: -1.7s;
	}

	.mk-post {
		position: absolute;
		top: 3rem;
		bottom: 0;
		width: 0.62rem;
		z-index: 2;
		background: linear-gradient(90deg, #c58a4d, #a86d34);
		border-radius: 0 0 0.3rem 0.3rem;
	}

	.mk-post-l {
		left: 0.7rem;
	}

	.mk-post-r {
		right: 0.7rem;
	}

	.mk-bunny {
		top: 4.75rem;
		left: 1.65rem;
		width: 3.9rem;
		height: 3.9rem;
	}

	.mk-side-crates {
		position: absolute;
		top: 4.95rem;
		right: 1.65rem;
		display: flex;
		align-items: flex-end;
		gap: 0.45rem;
		z-index: 3;
		pointer-events: none;
	}

	.mk-side-crate {
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.16rem;
		width: 3rem;
		height: 3.3rem;
		padding: 0.28rem 0.22rem;
		border-radius: 0.4rem 0.4rem 0.55rem 0.55rem;
		background: repeating-linear-gradient(0deg, #cf9552 0 0.5rem, #a86d34 0.5rem 0.62rem);
		box-shadow: 0 0.25rem 0.4rem rgba(80, 45, 15, 0.22);
	}

	.mk-side-crate-2 {
		width: 2.6rem;
		height: 2.7rem;
	}

	.mk-side-crate i {
		display: block;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffd9a0, #f5a623 65%, #d98a1f);
	}

	.mk-side-crate-2 i {
		background: radial-gradient(circle at 35% 30%, #ffd0d0, #e4574f 65%, #b93a34);
	}

	.mk-counter {
		position: relative;
		z-index: 3;
		max-width: 34rem;
		margin: 3.3rem auto 0;
		padding: 0.55rem 0.65rem 1.1rem;
		border-radius: 0.9rem 0.9rem 1.1rem 1.1rem;
		background: linear-gradient(180deg, #d9a363, #b97c42 34%, #a56a34 100%);
		box-shadow:
			0 0.45rem 0 #8a5726,
			0 0.7rem 1rem rgba(80, 45, 15, 0.22);
	}

	.mk-counter::after {
		content: '';
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		bottom: 0.34rem;
		height: 0.45rem;
		border-radius: 999px;
		background: rgba(90, 52, 20, 0.28);
	}

	.mk-spot {
		display: flex;
		justify-content: center;
		margin-bottom: 0.5rem;
		padding-top: 0.3rem;
	}

	.mk-loose {
		width: 5.3rem;
		height: 5.7rem;
		border-radius: 1.1rem;
		background: radial-gradient(circle at 50% 44%, #fffdf7 0 58%, #f3e3c8 100%);
		box-shadow:
			0 0.2rem 0.35rem rgba(90, 55, 20, 0.22),
			inset 0 -0.12rem 0 rgba(160, 120, 70, 0.25);
	}

	.mk-crates {
		max-width: 32rem;
		margin: 0 auto;
		gap: clamp(0.35rem, 1.4vw, 0.6rem);
	}

	.mk-crate {
		min-height: 7.2rem;
		padding-top: 0.55rem;
		border-radius: 0.85rem 0.85rem 1.05rem 1.05rem;
		border-color: var(--edge);
		background:
			repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.1) 0 3px, transparent 3px 8px),
			linear-gradient(180deg, var(--face) 0%, var(--tint) 100%);
	}

	.mk-crate-lip {
		position: absolute;
		top: -0.3rem;
		left: 50%;
		width: 2.2rem;
		height: 0.34rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: var(--swatch);
		box-shadow: 0 0.08rem 0 rgba(80, 45, 15, 0.22);
		pointer-events: none;
	}

	.mk-crate-tray {
		background: rgba(255, 255, 255, 0.58);
	}

	/* ── C — Sorting station (gk-) ────────────────────────────────────────── */
	.gk-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 20%,
			#f3fbe9 40%,
			#cfeab6 62%,
			#a9d888 100%
		);
		padding: 0.5rem 0.65rem 0.75rem;
	}

	.gk-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.gk-sun {
		position: absolute;
		top: 0.55rem;
		right: 2.1rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: pk-sun-pulse 3.6s ease-in-out infinite;
	}

	.gk-cloud {
		position: absolute;
		top: 1.35rem;
		left: 38%;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: pk-cloud-drift 12s ease-in-out infinite alternate;
	}

	.gk-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.gk-hill-1 {
		bottom: 4.2rem;
		left: -10%;
		width: 60%;
		height: 5rem;
		background: #b4dd8c;
		opacity: 0.85;
	}

	.gk-hill-2 {
		bottom: 3.8rem;
		right: -8%;
		width: 56%;
		height: 4.6rem;
		background: #9fd175;
		opacity: 0.85;
	}

	.gk-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 4.4rem;
		background: linear-gradient(#8fc46e, #79b25a);
	}

	.gk-rope {
		position: absolute;
		top: 0.72rem;
		left: 22%;
		right: 22%;
		height: 2px;
		background: #b98a5a;
	}

	.gk-flag {
		position: absolute;
		top: 0.72rem;
		width: 0.95rem;
		height: 1.05rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		transform-origin: 50% 0;
		animation: gk-flag-sway 2.6s ease-in-out infinite;
	}

	.gk-flag-1 {
		left: 27%;
		background: #f5a623;
	}

	.gk-flag-2 {
		left: 62%;
		background: #e4574f;
		animation-delay: -0.8s;
	}

	.gk-bunny {
		top: 0.95rem;
		left: 1.1rem;
		width: 3.9rem;
		height: 3.9rem;
	}

	.gk-shed {
		position: relative;
		z-index: 2;
		margin: 5rem 0.2rem 0;
		padding: 0.95rem 0.65rem 0.55rem;
		border-radius: 1.1rem;
		border: 2.5px solid #b07436;
		background: linear-gradient(180deg, #f6e3c6 0%, #eccfa4 42%, #d9b07a 100%);
		box-shadow:
			0 0.45rem 0 #9a6a3a,
			0 0.75rem 1rem rgba(80, 45, 15, 0.22);
	}

	.gk-roof {
		position: absolute;
		left: -0.55rem;
		right: -0.55rem;
		top: -0.72rem;
		height: 0.85rem;
		border-radius: 0.45rem;
		border: 2px solid #b93a34;
		background: repeating-linear-gradient(90deg, #e4574f 0 1.4rem, #fff7ec 1.4rem 2.8rem);
		box-shadow: 0 0.2rem 0 rgba(120, 40, 30, 0.25);
	}

	.gk-gear {
		position: absolute;
		top: 0.3rem;
		right: 0.75rem;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background:
			radial-gradient(circle, #f7e3bf 0 24%, #b07436 26% 44%, transparent 46%),
			repeating-conic-gradient(#b07436 0 14deg, transparent 14deg 30deg);
		animation: gk-gear-spin 7s linear infinite;
		pointer-events: none;
	}

	.gk-gear-2 {
		top: 0.5rem;
		right: 2.25rem;
		width: 1.05rem;
		height: 1.05rem;
		animation-duration: 5s;
		animation-direction: reverse;
	}

	.gk-belt {
		position: relative;
		display: flex;
		justify-content: center;
		align-items: center;
		max-width: 20rem;
		margin: 0.3rem auto 0.6rem;
		padding: 0.42rem 1.5rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #6a574a, #4f4036);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.16),
			0 0.25rem 0 #3b2f28;
	}

	.gk-belt-track {
		position: absolute;
		left: 1.7rem;
		right: 1.7rem;
		top: 50%;
		height: 0.3rem;
		border-radius: 999px;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 245, 230, 0.24) 0 0.5rem,
			transparent 0.5rem 1rem
		);
		transform: translateY(-50%);
	}

	.gk-roller {
		position: absolute;
		top: 50%;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: radial-gradient(circle, #f7e3bf 0 30%, #b07436 34% 100%);
		transform: translateY(-50%);
	}

	.gk-roller-1 {
		left: 0.5rem;
	}

	.gk-roller-2 {
		right: 0.5rem;
	}

	.gk-loose {
		position: relative;
		z-index: 2;
		width: 4.9rem;
		height: 5.2rem;
		padding: 0.22rem 0.28rem 0.26rem;
		border-radius: 1rem;
		background: #fffdf7;
		border: 2px solid #e6d3b4;
		box-shadow: 0 0.25rem 0.45rem rgba(60, 40, 20, 0.25);
	}

	.gk-chutes {
		max-width: 30rem;
		margin: 0.3rem auto 0;
		gap: clamp(0.35rem, 1.4vw, 0.55rem);
	}

	.gk-chute {
		min-height: 7rem;
		padding-top: 0.62rem;
		border-radius: 0.85rem 0.85rem 1.3rem 1.3rem;
		border-color: var(--edge);
		background: linear-gradient(180deg, var(--face) 0%, var(--tint) 58%, #e9d2ac 100%);
	}

	.gk-chute-mouth {
		position: absolute;
		top: -0.62rem;
		left: 50%;
		width: 52%;
		height: 0.62rem;
		transform: translateX(-50%);
		border-radius: 0.42rem 0.42rem 0.18rem 0.18rem;
		background: var(--swatch);
		border: 2px solid var(--edge);
		pointer-events: none;
	}

	.gk-chute-tray {
		background: rgba(255, 255, 255, 0.56);
	}

	.gk-controls {
		display: flex;
		justify-content: flex-end;
		align-items: center;
		min-height: 2.9rem;
		margin-top: 0.45rem;
		padding: 0 0.15rem;
	}

	.gk-lever {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 7rem;
		min-height: 2.75rem;
		padding: 0.35rem 0.85rem 0.35rem 3.05rem;
		border-radius: 999px;
		border: 2.5px solid #b07436;
		background: linear-gradient(180deg, #fff3da, #f1d6a8);
		color: #7a4a12;
		font: inherit;
		font-size: 0.86rem;
		font-weight: 800;
		line-height: 1.15;
		cursor: pointer;
		box-shadow: 0 0.28rem 0 #b07436;
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			background-color 160ms ease,
			border-color 160ms ease;
	}

	.gk-lever:disabled {
		cursor: default;
		opacity: 0.72;
	}

	.gk-lever:not(:disabled) {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.35),
			0 0.28rem 0 #b07436;
	}

	.gk-lever.pulled {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff8e4, #ffe3ae);
	}

	.gk-lever-base {
		position: absolute;
		left: 0.45rem;
		bottom: 0.5rem;
		width: 0.9rem;
		height: 0.55rem;
		border-radius: 0.3rem;
		background: #9a6a3a;
	}

	.gk-lever-arm {
		position: absolute;
		left: 0.8rem;
		bottom: 0.82rem;
		width: 0.24rem;
		height: 1.55rem;
		border-radius: 999px;
		background: #8a5a3b;
		transform-origin: 50% 100%;
		transform: rotate(24deg);
		transition: transform 220ms cubic-bezier(0.3, 1.5, 0.5, 1);
	}

	.gk-lever-arm::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 0.86rem;
		height: 0.86rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ff8a80, #e4574f 65%, #b93a34);
		border: 2px solid #fff7ec;
		transform: translateX(-50%);
		box-shadow: 0 0.12rem 0.24rem rgba(80, 30, 20, 0.28);
	}

	.gk-lever.pulled .gk-lever-arm {
		transform: rotate(-24deg);
	}

	.gk-lever-text {
		position: relative;
		z-index: 1;
		margin-left: 0.2rem;
		white-space: nowrap;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.sk-win-art {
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

	.sk-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.sk-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sk-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.sk-win-stars span:nth-child(2) {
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
		flex: none;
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
		width: 2.2rem;
		height: 2.2rem;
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
		width: 2.2rem;
		height: 2.2rem;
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
			grid-template-columns: minmax(0, 1fr);
			gap: 0.4rem;
		}

		.proto-tab {
			padding: 0.5rem 0.6rem;
		}

		.proto-tab-copy strong {
			font-size: 0.88rem;
		}

		.proto-tab-copy small {
			font-size: 0.7rem;
		}

		.proto-play-card {
			padding: 0.95rem 0.8rem 0.85rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.sk-prompt {
			font-size: 1.32rem;
		}

		.sk-helper {
			font-size: 0.84rem;
		}

		.sk-stage {
			border-radius: 1.15rem;
		}

		.sk-option {
			min-height: 6.6rem;
			padding: 0.4rem 0.22rem 0.4rem;
			border-radius: 0.85rem;
		}

		.sk-emblem {
			width: 1.9rem;
			height: 1.9rem;
		}

		.sk-option-label {
			font-size: 0.68rem;
		}

		.sk-tray {
			height: 1.95rem;
		}

		.sk-placed {
			width: 1.7rem;
			height: 1.7rem;
		}

		.sk-loose-tag {
			font-size: 0.6rem;
			padding: 0.05rem 0.34rem;
		}

		.sk-options {
			gap: 0.32rem;
		}

		.pk-stage {
			padding: 0.3rem 0.45rem 0.6rem;
		}

		.pk-bunny {
			top: 0.9rem;
			left: 0.55rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.pk-hamper {
			top: 1.45rem;
			right: 0.7rem;
			width: 4.1rem;
			height: 3.5rem;
		}

		.pk-hamper-handle {
			width: 2.1rem;
			height: 1.9rem;
			border-width: 0.26rem;
		}

		.pk-hamper-cloth {
			top: 1.05rem;
			height: 0.7rem;
		}

		.pk-hamper-body {
			top: 1.5rem;
		}

		.pk-sun {
			top: 0.65rem;
			right: 26%;
			width: 2.4rem;
			height: 2.4rem;
		}

		.pk-cloud-1 {
			top: 1rem;
			left: 23%;
			width: 3.1rem;
			height: 0.9rem;
		}

		.pk-cloud-2 {
			top: 2.1rem;
			left: 43%;
			width: 2.3rem;
			height: 0.7rem;
		}

		.pk-butterfly-1 {
			top: 1.5rem;
			left: 43%;
		}

		.pk-butterfly-2 {
			top: 2.5rem;
			left: 62%;
		}

		.pk-grass {
			top: 4.3rem;
		}

		.pk-hill-1 {
			top: 2.3rem;
			height: 3.1rem;
		}

		.pk-hill-2 {
			top: 2rem;
			height: 3.4rem;
		}

		.pk-blanket {
			margin: 5.35rem 0.2rem 0;
			padding: 0.95rem 0.3rem 0.3rem;
			border-radius: 0.95rem;
		}

		.pk-loose {
			width: 4.5rem;
			height: 4.9rem;
			border-radius: 1rem;
		}

		.pk-basket {
			min-height: 6.6rem;
			padding-top: 0.42rem;
		}

		.pk-basket-handle {
			top: -0.68rem;
			width: 2.4rem;
			height: 1.2rem;
			border-width: 0.24rem;
		}

		.pk-flower,
		.gk-bloom {
			width: 0.7rem;
			height: 0.7rem;
			box-shadow:
				0.36rem 0 0 -0.11rem #ffffff,
				-0.36rem 0 0 -0.11rem #ffffff,
				0 0.36rem 0 -0.11rem #ffffff,
				0 -0.36rem 0 -0.11rem #ffffff;
		}

		.pk-flower-3 {
			top: 4.65rem;
			right: 33%;
		}

		.mk-stage {
			padding: 4.7rem 0.45rem 0.8rem;
		}

		.mk-awning {
			height: 2.75rem;
		}

		.mk-awning-top {
			height: 1.95rem;
			background: repeating-linear-gradient(90deg, #e4574f 0 1.5rem, #fff7ec 1.5rem 3rem);
		}

		.mk-scallops,
		.mk-scallops i {
			height: 0.8rem;
		}

		.mk-bunting {
			top: 2.75rem;
			left: 6%;
			right: 6%;
		}

		.mk-bunting i {
			width: 0.8rem;
			height: 0.9rem;
		}

		.mk-post {
			top: 2.7rem;
			width: 0.5rem;
		}

		.mk-post-l {
			left: 0.45rem;
		}

		.mk-post-r {
			right: 0.45rem;
		}

		.mk-sun {
			top: 2.9rem;
			right: 25%;
			width: 1.6rem;
			height: 1.6rem;
		}

		.mk-bunny {
			top: 4.4rem;
			left: 0.85rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.mk-side-crates {
			top: 4.65rem;
			right: 1rem;
			gap: 0.3rem;
		}

		.mk-side-crate {
			width: 2.2rem;
			height: 2.55rem;
			padding: 0.2rem 0.16rem;
		}

		.mk-side-crate-2 {
			width: 1.9rem;
			height: 2.15rem;
		}

		.mk-side-crate i {
			width: 0.42rem;
			height: 0.42rem;
		}

		.mk-counter {
			margin-top: 3.35rem;
			padding: 0.45rem 0.4rem 0.95rem;
		}

		.mk-loose {
			width: 4.4rem;
			height: 4.9rem;
		}

		.mk-crate {
			min-height: 6.6rem;
			padding-top: 0.48rem;
		}

		.gk-stage {
			padding: 0.3rem 0.45rem 0.65rem;
		}

		.gk-bunny {
			top: 0.8rem;
			left: 0.5rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.gk-sun {
			top: 0.5rem;
			right: 1.15rem;
			width: 2.15rem;
			height: 2.15rem;
		}

		.gk-cloud {
			top: 1.2rem;
			left: 36%;
			width: 2.6rem;
			height: 0.78rem;
		}

		.gk-flag {
			width: 0.78rem;
			height: 0.88rem;
		}

		.gk-shed {
			margin: 4.15rem 0.1rem 0;
			padding: 0.8rem 0.32rem 0.45rem;
			border-radius: 0.95rem;
		}

		.gk-roof {
			left: -0.4rem;
			right: -0.4rem;
			top: -0.62rem;
			height: 0.72rem;
			background: repeating-linear-gradient(90deg, #e4574f 0 1rem, #fff7ec 1rem 2rem);
		}

		.gk-gear {
			top: 0.25rem;
			right: 0.55rem;
			width: 1.2rem;
			height: 1.2rem;
		}

		.gk-gear-2 {
			top: 0.4rem;
			right: 1.8rem;
			width: 0.85rem;
			height: 0.85rem;
		}

		.gk-belt {
			max-width: 15rem;
			margin: 0.2rem auto 0.45rem;
			padding: 0.34rem 1.25rem;
		}

		.gk-roller {
			width: 0.72rem;
			height: 0.72rem;
		}

		.gk-loose {
			width: 4.1rem;
			height: 4.5rem;
		}

		.gk-chute {
			min-height: 6.5rem;
			padding-top: 0.56rem;
		}

		.gk-controls {
			min-height: 2.75rem;
			margin-top: 0.35rem;
		}

		.gk-lever {
			min-width: 6.4rem;
			min-height: 2.75rem;
			padding: 0.3rem 0.65rem 0.3rem 2.7rem;
			font-size: 0.76rem;
		}

		.gk-lever-arm {
			left: 0.68rem;
			height: 1.35rem;
		}

		.gk-lever-arm::after {
			top: -0.36rem;
			width: 0.76rem;
			height: 0.76rem;
		}

		.sk-win-cue {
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
			font-size: 0.72rem;
		}

		.proto-switcher-arrow {
			width: 2.75rem;
			height: 2.75rem;
		}

		.proto-switcher-tab {
			width: 2.75rem;
			height: 2.75rem;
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
		.proto-shell :global(.idle-bob-btn),
		.pk-sun,
		.pk-cloud,
		.pk-butterfly,
		.mk-sun,
		.mk-bunting i,
		.gk-sun,
		.gk-cloud,
		.gk-flag,
		.gk-gear,
		.sk-bunny.hop,
		.sk-loose.good,
		.sk-loose.wrong,
		.sk-option.good,
		.sk-option.wrong,
		.sk-placed,
		.sk-burst,
		.sk-spark,
		.sk-win-art,
		.sk-win-cue :global(svg) {
			animation: none !important;
		}

		.sk-burst {
			display: none !important;
		}

		.sk-loose.good,
		.sk-loose.wrong,
		.sk-option.good,
		.sk-option.wrong,
		.sk-bunny.hop,
		.gk-lever-arm {
			transform: none !important;
		}
	}
</style>
