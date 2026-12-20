<script lang="ts">
	/**
	 * Skip count — Kangaroo's skip-count trail.
	 * A warm sunny outback trail turns skip counting into a kangaroo hop: every
	 * multiple of the round's step from 0 to the end of the trail is a wooden
	 * stepping post. The shown numbers are honey-marked ✓ with dotted +step arcs,
	 * and the kangaroo waits on the last shown post. Tap any post ahead of it:
	 * the right next multiple hops the kangaroo there, greens the landing post
	 * with six sparks and the cheer, then holds for 1040 ms while the honey pip
	 * waits, fills and advances the round or wins. A wrong ahead post wobbles
	 * coral and locks every post for 900 ms (no fail state, misses counted).
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_SKIP_LEVEL,
		SKIP_ROUNDS,
		getSkipLevel,
		pickRounds,
		type SkipRound
	} from '#lib/skip-count.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	let rounds = $state<SkipRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongPost = $state<number | null>(null);
	let rightPost = $state<number | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	let postsEl: HTMLDivElement | null = $state(null);
	let crossRowArcs = $state<Record<number, boolean>>({});

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getSkipLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const trailMax = $derived(current ? current.answer + current.step * 2 : 0);
	const posts = $derived.by(() => {
		if (!current) return [];
		const list: number[] = [];
		for (let value = 0; value <= trailMax; value += current.step) list.push(value);
		return list;
	});
	const lastShown = $derived.by(() => {
		if (!current || current.shown.length === 0) return 0;
		return current.shown[current.shown.length - 1];
	});
	const rooPost = $derived(feedback === 'correct' && rightPost !== null ? rightPost : lastShown);
	const look = $derived(stage === 1 && feedback === null && !won && current !== null);
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const hintPost = $derived(
		stage === 2 && feedback === null && !won && current !== null ? current.answer : -1
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/skip-count', { locale }));
	const nextHref = $derived(localizeHref(`/play/skip-count/${levelNumber + 1}`, { locale }));

	function clearIdleTimer(): void {
		if (idleTimer) {
			clearTimeout(idleTimer);
			idleTimer = null;
		}
	}
	function clearHoldTimer(): void {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = null;
		}
	}
	function clearWrongTimer(): void {
		if (wrongTimer) {
			clearTimeout(wrongTimer);
			wrongTimer = null;
		}
	}
	function clearRoundTimers(): void {
		clearHoldTimer();
		clearWrongTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}
	function resetMarks(): void {
		feedback = null;
		wrongPost = null;
		rightPost = null;
	}
	function poke(): void {
		clearIdleTimer();
		if (won) return;
		idleTimer = setTimeout(() => {
			idleTimer = null;
			if (alive && !won) idleHint = true;
		}, IDLE_MS);
	}
	function measureArcs(): void {
		if (!postsEl || !current) {
			crossRowArcs = {};
			return;
		}
		const slots = [...postsEl.querySelectorAll<HTMLElement>('.sk-post-slot')];
		const tops = new Map<number, number>();
		for (const slot of slots) {
			const value = Number(slot.dataset.post);
			const post = slot.querySelector<HTMLElement>('.sk-post');
			if (post && Number.isFinite(value)) {
				tops.set(value, Math.round(post.getBoundingClientRect().top));
			}
		}
		const next: Record<number, boolean> = {};
		for (let i = 1; i < current.shown.length; i++) {
			const from = tops.get(current.shown[i - 1]);
			const to = tops.get(current.shown[i]);
			next[current.shown[i]] =
				from === undefined || to === undefined ? false : Math.abs(from - to) > 6;
		}
		crossRowArcs = next;
	}
	function startRound(): void {
		clearRoundTimers();
		resetMarks();
		misses = 0;
		manualHints = 0;
		idleHint = false;
		crossRowArcs = {};
		poke();
	}
	function startLevel(): void {
		if (!config) return;
		clearTimers();
		rounds = pickRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: SKIP_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: SKIP_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		crossRowArcs = {};
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['skip-count'].cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config && syncedLevel !== levelNumber) {
			syncedLevel = levelNumber;
			syncLevel();
		}
	});

	$effect(() => {
		if (!postsEl) return;
		if (typeof ResizeObserver === 'undefined') {
			measureArcs();
			return;
		}
		const run = () => measureArcs();
		run();
		const observer = new ResizeObserver(run);
		observer.observe(postsEl);
		window.addEventListener('resize', run);
		return () => {
			observer.disconnect();
			window.removeEventListener('resize', run);
		};
	});

	function askForHelp(): void {
		if (won || rounds === null || current === null || busy) return;
		manualHints += 1;
		poke();
	}

	function hopTo(value: number): void {
		if (won || rounds === null || current === null || busy) return;
		if (value <= lastShown) return;
		if (!posts.includes(value)) return;
		poke();
		const snapshot = rounds;
		const roundAtTap = roundIndex;
		if (value === current.answer) {
			wrongPost = null;
			rightPost = value;
			feedback = 'correct';
			playSfx('correct');
			const lastRound = roundAtTap + 1 >= snapshot.length;
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, i) => (i === roundAtTap ? true : done));
				resetMarks();
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'skip-count', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtTap + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			rightPost = null;
			wrongPost = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				resetMarks();
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.skip_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="sk-prompt">…</p>
	</div>
{:else if !unlocked}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card win">
		<div class="win-art" aria-hidden="true"><span style="font-size: 3.5rem;">🔒</span></div>
		<h2>{m.level({ n: levelNumber })} — {m.locked()}</h2>
		<p class="cheer">{m.lockedDetail({ n: levelNumber - 1 })}</p>
		<div class="actions">
			<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
		</div>
	</div>
{:else}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		{#if !won}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			{#if current && rounds}
				<div class="sk-wrap">
					<p class="sk-prompt">{m.skip_prompt({ n: current.step })}</p>
					<p class="sk-tip">{m.skip_trail_hint()}</p>
					<div class="sk-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="sk-pip" class:full={done}></span>
						{/each}
					</div>

					<div
						class="sk-stage"
						class:look
						data-feedback={feedback ?? ''}
						data-round={roundIndex + 1}
						data-step={current.step}
						data-answer={current.answer}
					>
						<span class="sk-sky" aria-hidden="true"></span>
						<span class="sk-sun" aria-hidden="true"></span>
						<span class="sk-cloud c1" aria-hidden="true"></span>
						<span class="sk-cloud c2" aria-hidden="true"></span>
						<span class="sk-hill back" aria-hidden="true"></span>
						<span class="sk-hill front" aria-hidden="true"></span>
						<svg
							class="sk-trail"
							viewBox="0 0 600 140"
							preserveAspectRatio="none"
							aria-hidden="true"
						>
							<path
								d="M-10,110 C110,35 210,128 310,62 C410,0 500,110 610,48"
								fill="none"
								stroke="#c98550"
								stroke-width="34"
								stroke-linecap="round"
							></path>
							<path
								d="M-10,110 C110,35 210,128 310,62 C410,0 500,110 610,48"
								fill="none"
								stroke="#e2a873"
								stroke-width="22"
								stroke-linecap="round"
								stroke-dasharray="2 14"
							></path>
						</svg>
						<span class="sk-ground" aria-hidden="true"></span>
						<span class="sk-tree t1" aria-hidden="true">
							<i class="sk-trunk"></i>
							<i class="sk-canopy a"></i><i class="sk-canopy b"></i><i class="sk-canopy c"></i>
						</span>
						<span class="sk-tree t2" aria-hidden="true">
							<i class="sk-trunk"></i>
							<i class="sk-canopy a"></i><i class="sk-canopy b"></i><i class="sk-canopy c"></i>
						</span>
						<span class="sk-bush b1" aria-hidden="true"></span>
						<span class="sk-bush b2" aria-hidden="true"></span>
						<i class="sk-flower f1" aria-hidden="true"></i>
						<i class="sk-flower f2" aria-hidden="true"></i>
						<i class="sk-flower f3" aria-hidden="true"></i>
						<i class="sk-flower f4" aria-hidden="true"></i>
						<span class="sk-sign" aria-hidden="true">+{current.step}</span>
						<div class="sk-posts" bind:this={postsEl} role="group" aria-label={m.skip_name()}>
							{#each posts as value (value)}
								{@const shown = current.shown.includes(value)}
								{@const isAnswer = feedback === 'correct' && rightPost === value}
								{@const isWrong = feedback === 'wrong' && wrongPost === value}
								{@const rooHere = value === rooPost}
								{@const shownIndex = current.shown.indexOf(value)}
								{@const ahead = value > lastShown}
								<div class="sk-post-slot" data-post={value}>
									{#if shownIndex > 0}
										<span
											class="sk-arc"
											class:cross={crossRowArcs[value]}
											data-from={current.shown[shownIndex - 1]}
											data-to={value}
											aria-hidden="true"
										>
											<span class="sk-arc-label">+{current.step}</span>
										</span>
									{/if}
									{#if rooHere}
										<span class="sk-kangaroo" class:hop={isAnswer} aria-hidden="true">
											<i class="sk-tail"></i>
											<i class="sk-foot l"></i>
											<i class="sk-foot r"></i>
											<i class="sk-body"></i>
											<i class="sk-pouch"></i>
											<i class="sk-ear l"></i>
											<i class="sk-ear r"></i>
											<i class="sk-head"></i>
											<i class="sk-eye"></i>
											<i class="sk-snout"></i>
											<i class="sk-nose"></i>
										</span>
									{/if}
									<button
										class="sk-post"
										class:visited={shown}
										class:history={value <= lastShown && !shown}
										class:good={isAnswer}
										class:wrong={isWrong}
										class:hint={hintPost === value}
										class:roo-post={rooHere}
										type="button"
										data-value={value}
										data-post={value}
										aria-label={`Post ${value}`}
										disabled={busy || !ahead}
										onclick={() => hopTo(value)}
									>
										<span class="sk-post-num">{value}</span>
										{#if shown || isAnswer}
											<span class="sk-tick" aria-hidden="true">✓</span>
										{/if}
									</button>
									{#if isAnswer}
										<span class="sk-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="sk-spark"
													style={`--sx:${spark.x};--sy:${spark.y};--sr:${spark.r};--sd:${spark.d}ms`}
												></i>
											{/each}
										</span>
									{/if}
								</div>
							{/each}
						</div>
					</div>

					<p
						class="feedback sk-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if hintsVisible}
						<div class="hint-box sk-hint">
							{#if stage === 1}
								{m.skip_trail_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="sk-prompt">…</p>
			{/if}
		{:else}
			<Confetti />
			<div class="win">
				<div class="sk-win-art" aria-hidden="true">
					<span class="sk-win-cue"><FruitArt fruit="apple" /></span>
					<span class="sk-win-cue"><FruitArt fruit="watermelon" /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="sk-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_SKIP_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_SKIP_LEVEL}
						<a class="btn" href={nextHref}>{m.nextLevel()}</a>
					{/if}
					<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
					<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
				</div>
			</div>
		{/if}
	</div>
{/if}

<style>
	.sk-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.sk-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.sk-tip {
		margin: 0 auto 0.35rem;
		max-width: 36rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}

	.sk-pips {
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 0 0 0.55rem;
	}

	.sk-pip {
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: #fffaf0;
		border: 2px solid #e6cfa8;
		box-sizing: border-box;
		transition:
			background 220ms ease,
			border-color 220ms ease,
			transform 220ms ease;
	}

	.sk-pip.full {
		background: #ffd66e;
		border-color: #e0ac3e;
		transform: scale(1.08);
	}

	/* ── Kangaroo's skip-count trail stage ─────────────────────────────────── */
	.sk-stage {
		position: relative;
		overflow: clip;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		min-height: 24rem;
		padding: 0.8rem 0.55rem 0.9rem;
		border-radius: 1.25rem;
		border: 2px solid #eddcc0;
		background: linear-gradient(180deg, #bfe6ff 0%, #e3f4ff 46%, #d6efb7 64%, #9fd07c 100%);
		box-sizing: border-box;
		transition: box-shadow 160ms ease;
	}

	.sk-stage.look {
		box-shadow:
			0 0 0 0.28rem rgba(245, 166, 35, 0.42),
			0 0 1.4rem rgba(245, 166, 35, 0.55);
		animation: sk-look-pulse 1.2s ease-in-out infinite;
	}

	.sk-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #8fd0f7 0%, #cdeeff 52%, transparent 75%);
		pointer-events: none;
	}

	.sk-sun {
		position: absolute;
		right: 1.1rem;
		top: 0.9rem;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff3b0 0%, #ffd66e 58%, #f5a623 100%);
		box-shadow: 0 0 1.3rem rgba(255, 206, 92, 0.85);
		pointer-events: none;
		animation: sk-sun-glow 3.4s ease-in-out infinite;
	}

	.sk-cloud {
		position: absolute;
		width: 4.4rem;
		height: 1.5rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow: 0.9rem -0.45rem 0 0.05rem #ffffff;
		pointer-events: none;
		animation: sk-cloud-drift 7s ease-in-out infinite alternate;
	}

	.sk-cloud.c1 {
		left: 1.2rem;
		top: 1.5rem;
	}

	.sk-cloud.c2 {
		left: 42%;
		top: 3.2rem;
		width: 3.4rem;
		height: 1.2rem;
		opacity: 0.8;
		animation-duration: 9s;
		animation-direction: alternate-reverse;
	}

	.sk-hill {
		position: absolute;
		left: -12%;
		right: -12%;
		border-radius: 50% 50% 0 0;
		pointer-events: none;
	}

	.sk-hill.back {
		bottom: 30%;
		height: 38%;
		background: #b9dc9a;
	}

	.sk-hill.front {
		bottom: 26%;
		left: -24%;
		right: 32%;
		height: 22%;
		background: #97c877;
	}

	.sk-trail {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 15%;
		width: 100%;
		height: 46%;
		pointer-events: none;
	}

	.sk-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 28%;
		background: linear-gradient(180deg, #a9d886, #86bd63);
		pointer-events: none;
	}

	.sk-tree {
		position: absolute;
		width: 4.6rem;
		height: 8.2rem;
		pointer-events: none;
	}

	.sk-tree.t1 {
		left: 0.5rem;
		top: 5.2rem;
	}

	.sk-tree.t2 {
		right: 0.6rem;
		top: 6.4rem;
		transform: scale(0.8);
		transform-origin: bottom center;
	}

	.sk-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.95rem;
		height: 4.3rem;
		margin-left: -0.475rem;
		border-radius: 0.4rem;
		background: linear-gradient(90deg, #b98a5c, #e6c59c 55%, #b98a5c);
	}

	.sk-canopy {
		position: absolute;
		border-radius: 50%;
		background: linear-gradient(160deg, #8ec779, #5fa35f);
		opacity: 0.95;
	}

	.sk-canopy.a {
		left: 0.1rem;
		top: 1.4rem;
		width: 2.6rem;
		height: 1.8rem;
		transform: rotate(-12deg);
	}

	.sk-canopy.b {
		right: 0.1rem;
		top: 0.9rem;
		width: 2.7rem;
		height: 1.9rem;
		transform: rotate(10deg);
	}

	.sk-canopy.c {
		left: 1.1rem;
		top: 0.1rem;
		width: 2.5rem;
		height: 1.7rem;
	}

	.sk-bush {
		position: absolute;
		bottom: 23%;
		width: 2.7rem;
		height: 1.5rem;
		border-radius: 999px 999px 0.5rem 0.5rem;
		background: #6fa95f;
		pointer-events: none;
	}

	.sk-bush.b1 {
		left: 6%;
		box-shadow: 0.9rem 0.15rem 0 -0.15rem #7cb769;
	}

	.sk-bush.b2 {
		right: 7%;
		box-shadow: -0.9rem 0.1rem 0 -0.2rem #7cb769;
	}

	.sk-flower {
		position: absolute;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #fff3b0;
		box-shadow:
			0 0 0 2px #f5a623,
			0 0.45rem 0 -0.1rem #4f9a55;
		pointer-events: none;
	}

	.sk-flower.f1 {
		left: 17%;
		bottom: 9%;
	}

	.sk-flower.f2 {
		left: 31%;
		bottom: 5%;
		background: #f4a3a3;
		box-shadow:
			0 0 0 2px #e4574f,
			0 0.45rem 0 -0.1rem #4f9a55;
	}

	.sk-flower.f3 {
		right: 27%;
		bottom: 8%;
	}

	.sk-flower.f4 {
		right: 13%;
		bottom: 4%;
		background: #d9c7f5;
		box-shadow:
			0 0 0 2px #9b7ed9,
			0 0.45rem 0 -0.1rem #4f9a55;
	}

	.sk-sign {
		position: absolute;
		left: 0.75rem;
		top: 0.65rem;
		z-index: 3;
		padding: 0.16rem 0.55rem;
		border-radius: 0.55rem;
		border: 2px solid #c79a63;
		background: linear-gradient(180deg, #f3d3a5, #d9a96f);
		color: #5c3a16;
		font-size: 0.92rem;
		font-weight: 900;
		box-shadow: 0 0.18rem 0 #a97a45;
	}

	.sk-posts {
		position: relative;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: center;
		gap: 0.55rem 0.3rem;
		width: 100%;
	}

	.sk-post-slot {
		position: relative;
		flex: 0 0 auto;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		width: 2.9rem;
	}

	.sk-post {
		position: relative;
		z-index: 3;
		display: grid;
		place-items: center;
		width: 2.9rem;
		height: 2.9rem;
		min-width: 44px;
		min-height: 44px;
		padding: 0;
		border-radius: 0.85rem;
		border: 3px solid #c79a63;
		background: linear-gradient(180deg, #f8e3c4 0%, #e9c493 100%);
		color: #5c3a16;
		font: inherit;
		font-size: 0.95rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.22rem 0 #b38755;
		cursor: pointer;
		box-sizing: border-box;
		touch-action: manipulation;
		transition:
			border-color 140ms ease,
			background 140ms ease,
			transform 140ms ease,
			box-shadow 140ms ease;
	}

	.sk-post:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.sk-post:disabled {
		cursor: default;
	}

	.sk-post.history {
		border-color: #d8c6aa;
		background: #f5ecdd;
		color: #a08e7a;
		box-shadow: 0 0.16rem 0 #d2bfa2;
	}

	.sk-post.visited {
		border-color: #e0ac3e;
		background: linear-gradient(180deg, #fff0c2 0%, #ffd66e 100%);
		color: #6b4218;
		box-shadow: 0 0.22rem 0 #c98f2e;
	}

	.sk-post.good {
		border-color: #6fbf73;
		background: linear-gradient(180deg, #f2fcf0 0%, #bfe6bd 100%);
		color: #23522a;
		box-shadow: 0 0.22rem 0 #4f9a55;
		animation: sk-post-land 480ms cubic-bezier(0.25, 1.3, 0.4, 1);
	}

	.sk-post.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff0ee 0%, #f6c4be 100%);
		color: #6e1f1b;
		box-shadow: 0 0.22rem 0 #b93a34;
		animation: sk-wrong-shake 420ms ease;
	}

	.sk-post.hint {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.28rem rgba(245, 166, 35, 0.5),
			0 0.22rem 0 #d39a2e;
		animation: sk-hint-pulse 0.95s ease-in-out infinite;
	}

	.sk-post-num {
		position: relative;
		z-index: 1;
	}

	.sk-tick {
		position: absolute;
		right: 0.1rem;
		top: 0.02rem;
		font-size: 0.58rem;
		font-weight: 900;
		line-height: 1;
	}

	.sk-arc {
		position: absolute;
		left: -50%;
		bottom: 3.05rem;
		width: 100%;
		height: 1.8rem;
		border-top: 2.5px dotted #f5a623;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		pointer-events: none;
		z-index: 1;
	}

	.sk-arc.cross {
		bottom: 2.95rem;
		height: 0;
		border-top: 0;
	}

	.sk-arc-label {
		position: absolute;
		left: 50%;
		top: -0.55rem;
		transform: translateX(-50%);
		padding: 0.01rem 0.32rem;
		border-radius: 999px;
		background: #fffaf0;
		border: 1.5px solid #f0c574;
		color: #a56a16;
		font-size: 0.62rem;
		font-weight: 900;
		line-height: 1.2;
		white-space: nowrap;
	}

	.sk-arc.cross .sk-arc-label {
		top: -0.72rem;
	}

	.sk-kangaroo {
		position: relative;
		z-index: 2;
		display: block;
		width: 2.8rem;
		height: 2.7rem;
		margin-bottom: 0.08rem;
		pointer-events: none;
	}

	.sk-kangaroo.hop {
		animation: sk-kangaroo-hop 640ms cubic-bezier(0.25, 1.25, 0.4, 1);
	}

	.sk-body {
		position: absolute;
		left: 0.72rem;
		bottom: 0.5rem;
		width: 1.3rem;
		height: 1.25rem;
		border-radius: 52% 48% 46% 54%;
		background: linear-gradient(160deg, #e8a35a, #c97c3a);
		box-shadow: inset -0.12rem -0.15rem 0 rgba(120, 60, 20, 0.18);
	}

	.sk-pouch {
		position: absolute;
		left: 0.92rem;
		bottom: 0.6rem;
		width: 0.76rem;
		height: 0.62rem;
		border-radius: 40% 40% 55% 55%;
		background: #f6c58e;
		border: 1.5px solid #b97435;
	}

	.sk-head {
		position: absolute;
		left: 1.36rem;
		bottom: 1.38rem;
		width: 1.02rem;
		height: 0.92rem;
		border-radius: 50% 55% 45% 50%;
		background: #e8a35a;
	}

	.sk-snout {
		position: absolute;
		left: 2.06rem;
		bottom: 1.42rem;
		width: 0.6rem;
		height: 0.46rem;
		border-radius: 40% 60% 60% 40%;
		background: #f6c58e;
	}

	.sk-nose {
		position: absolute;
		left: 2.52rem;
		bottom: 1.65rem;
		width: 0.24rem;
		height: 0.2rem;
		border-radius: 50%;
		background: #4a2c2a;
	}

	.sk-eye {
		position: absolute;
		left: 1.88rem;
		bottom: 1.95rem;
		width: 0.17rem;
		height: 0.17rem;
		border-radius: 50%;
		background: #3a2418;
	}

	.sk-ear {
		position: absolute;
		width: 0.42rem;
		height: 0.98rem;
		border-radius: 999px 999px 40% 40%;
		background: linear-gradient(180deg, #e8a35a, #d18a49);
		transform-origin: bottom center;
	}

	.sk-ear.l {
		left: 1.36rem;
		bottom: 2.12rem;
		transform: rotate(-16deg);
	}

	.sk-ear.r {
		left: 1.76rem;
		bottom: 2.16rem;
		transform: rotate(12deg);
	}

	.sk-tail {
		position: absolute;
		left: 0.05rem;
		bottom: 0.44rem;
		width: 1.05rem;
		height: 0.34rem;
		border-radius: 999px;
		background: #d18a49;
		transform-origin: right center;
		transform: rotate(12deg);
		animation: sk-tail-wag 1.6s ease-in-out infinite alternate;
	}

	.sk-foot {
		position: absolute;
		bottom: 0.1rem;
		width: 0.72rem;
		height: 0.3rem;
		border-radius: 999px;
		background: #b97435;
	}

	.sk-foot.l {
		left: 0.9rem;
	}

	.sk-foot.r {
		left: 1.62rem;
	}

	.sk-burst {
		position: absolute;
		left: 50%;
		bottom: 1.45rem;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 6;
	}

	.sk-spark {
		position: absolute;
		left: -0.22rem;
		top: -0.22rem;
		width: 0.44rem;
		height: 0.44rem;
		border-radius: 50%;
		background: #ffd66e;
		box-shadow: 0 0 0 1px #e0ac3e;
		animation: sk-spark 620ms ease-out both;
		animation-delay: var(--sd, 0ms);
	}

	.sk-spark:nth-child(2n) {
		background: #f5a623;
	}

	.sk-spark:nth-child(3n) {
		background: #6fbf73;
		box-shadow: 0 0 0 1px #4f9a55;
	}

	.sk-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.sk-hint {
		margin-top: 0.85rem;
	}

	.sk-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 11rem;
		margin: 0 auto 0.55rem;
		padding: 0.5rem 0.6rem 0.45rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #fffdf6, #fff3dc);
		border: 2px dashed #e3c07f;
		box-shadow: 0 0.35rem 0.7rem rgba(90, 55, 20, 0.16);
	}

	.sk-win-cue {
		display: grid;
		place-items: center;
		width: 4.4rem;
		height: 4.4rem;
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
		margin: 0.15rem 0 0.55rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.sk-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.sk-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	@keyframes sk-cloud-drift {
		from {
			transform: translateX(-0.55rem);
		}
		to {
			transform: translateX(0.75rem);
		}
	}

	@keyframes sk-sun-glow {
		0%,
		100% {
			box-shadow: 0 0 1.1rem rgba(255, 206, 92, 0.75);
		}
		50% {
			box-shadow: 0 0 1.8rem rgba(255, 206, 92, 0.95);
		}
	}

	@keyframes sk-tail-wag {
		from {
			transform: rotate(4deg);
		}
		to {
			transform: rotate(18deg);
		}
	}

	@keyframes sk-spark {
		0% {
			opacity: 1;
			transform: translate(0, 0) scale(1) rotate(0deg);
		}
		100% {
			opacity: 0;
			transform: translate(var(--sx), var(--sy)) scale(0.45) rotate(var(--sr));
		}
	}

	@keyframes sk-post-land {
		0% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
		38% {
			transform: translateY(-0.55rem) scale(1.1) rotate(-4deg);
		}
		70% {
			transform: translateY(0.1rem) scale(0.98) rotate(1deg);
		}
		100% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	@keyframes sk-kangaroo-hop {
		0% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
		30% {
			transform: translateY(-0.85rem) scale(1.06, 0.95) rotate(-5deg);
		}
		55% {
			transform: translateY(0) scale(0.96, 1.05) rotate(2deg);
		}
		76% {
			transform: translateY(-0.28rem) scale(1.02, 0.99) rotate(-1deg);
		}
		100% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	@keyframes sk-wrong-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.38rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.38rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.26rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.26rem) rotate(2deg);
		}
	}

	@keyframes sk-look-pulse {
		0%,
		100% {
			filter: drop-shadow(0 0 0.12rem rgba(245, 166, 35, 0.35));
		}
		50% {
			filter: drop-shadow(0 0 0.5rem rgba(245, 166, 35, 0.85));
		}
	}

	@keyframes sk-hint-pulse {
		0%,
		100% {
			opacity: 0.78;
		}
		50% {
			opacity: 1;
		}
	}

	@media (max-width: 640px) {
		.sk-prompt {
			font-size: 1.6rem;
		}

		.sk-tip {
			font-size: 0.86rem;
		}

		.sk-stage {
			min-height: 25rem;
			padding: 0.55rem 0.35rem 0.7rem;
		}

		.sk-posts {
			gap: 0.45rem 0.25rem;
		}

		.sk-post {
			font-size: 0.9rem;
		}

		.sk-tree.t1 {
			left: 0.1rem;
			top: 5.6rem;
			transform: scale(0.82);
			transform-origin: top left;
		}

		.sk-tree.t2 {
			right: 0.1rem;
			top: 6.5rem;
			transform: scale(0.68);
		}

		.sk-sun {
			width: 2.5rem;
			height: 2.5rem;
			right: 0.8rem;
			top: 0.75rem;
		}

		.sk-cloud.c1 {
			left: 0.7rem;
			top: 1.5rem;
			width: 3.4rem;
			height: 1.2rem;
		}

		.sk-cloud.c2 {
			left: 38%;
			top: 3rem;
			width: 2.8rem;
			height: 1rem;
		}

		.sk-sign {
			left: 0.55rem;
			top: 0.55rem;
			font-size: 0.84rem;
		}

		.sk-win-art {
			width: 10rem;
		}

		.sk-win-cue {
			width: 4rem;
			height: 4rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.sk-pip,
		.sk-stage,
		.sk-post {
			transition: none;
		}

		.sk-sun,
		.sk-cloud,
		.sk-tail,
		.sk-stage.look,
		.sk-post.good,
		.sk-post.wrong,
		.sk-post.hint,
		.sk-kangaroo.hop,
		.sk-spark {
			animation: none;
		}

		.sk-arc,
		.sk-burst,
		.sk-spark {
			display: none;
		}

		.sk-post:hover:not(:disabled) {
			transform: none;
		}
	}
</style>
