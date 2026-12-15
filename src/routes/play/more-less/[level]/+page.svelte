<script lang="ts">
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		MAX_MORE_LEVEL,
		MORE_ROUNDS,
		correctSide,
		getMoreLevel,
		heavierSide,
		pickPairs,
		type Compare,
		type Side
	} from '#lib/more-less.js';
	import { fruitStickerSrc } from '#lib/fruit-stickers.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const SIDES: readonly Side[] = ['left', 'right'];

	let pairs = $state<Compare[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let solved = $state(false);
	let tipped = $state<Side | null>(null);
	let wrongSide = $state<Side | null>(null);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wobbleTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getMoreLevel(levelNumber));
	const current = $derived(pairs !== null ? (pairs[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const answer = $derived(current && config ? correctSide(current, config.ask) : null);
	const tipDeg = $derived(solved && tipped === 'left' ? -8 : solved && tipped === 'right' ? 8 : 0);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/more-less', { locale }));
	const nextHref = $derived(localizeHref(`/play/more-less/${levelNumber + 1}`, { locale }));

	const promptLead = $derived(
		config?.ask === 'less' ? m.more_less_prompt_lead() : m.more_prompt_lead()
	);
	const promptWord = $derived(
		config?.ask === 'less' ? m.more_less_prompt_word() : m.more_prompt_word()
	);
	const promptTail = $derived(
		config?.ask === 'less' ? m.more_less_prompt_tail() : m.more_prompt_tail()
	);
	const subText = $derived(config?.ask === 'less' ? m.more_tap_less() : m.more_tap_more());
	const feedbackText = $derived.by(() => {
		if (solved) return m.more_correct();
		if (wrongSide !== null) return m.more_wrong();
		return '';
	});

	function sideLabel(side: Side): string {
		return side === 'left' ? m.lr_left() : m.lr_right();
	}

	function panCount(side: Side): number {
		if (!current) return 0;
		return side === 'left' ? current.left : current.right;
	}

	function poke(): void {
		if (idleTimer) clearTimeout(idleTimer);
		if (won) return;
		idleTimer = setTimeout(() => {
			idleHint = true;
		}, IDLE_MS);
	}

	function startLevel(): void {
		if (!config) return;
		pairs = pickPairs(config);
		roundIndex = 0;
		pips = Array.from({ length: MORE_ROUNDS }, () => false);
		solved = false;
		tipped = null;
		wrongSide = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		won = false;
		if (idleTimer) clearTimeout(idleTimer);
		if (wobbleTimer) clearTimeout(wobbleTimer);
		poke();
	}

	function syncLevel(): void {
		if (!config) return;
		if (idleTimer) clearTimeout(idleTimer);
		if (wobbleTimer) clearTimeout(wobbleTimer);
		alive = true;
		pairs = null;
		roundIndex = 0;
		pips = [false, false, false];
		solved = false;
		tipped = null;
		wrongSide = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		won = false;
		const cleared = loadProgress(localStorage)['more-less'].cleared;
		unlocked = isLevelOpen(cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config && syncedLevel !== levelNumber) {
			syncedLevel = levelNumber;
			syncLevel();
		}
	});

	function askForHelp(): void {
		if (won || pairs === null) return;
		manualHints += 1;
		poke();
	}

	function choose(side: Side): void {
		if (won || solved || current === null || !config) return;
		poke();
		if (side === correctSide(current, config.ask)) {
			solved = true;
			tipped = heavierSide(current);
			wrongSide = null;
			if (wobbleTimer) clearTimeout(wobbleTimer);
			playSfx('correct');
			pips = pips.map((done, index) => (index === roundIndex ? true : done));
			return;
		}
		misses += 1;
		wrongSide = side;
		playSfx('wrong');
		if (wobbleTimer) clearTimeout(wobbleTimer);
		wobbleTimer = setTimeout(() => {
			if (alive) wrongSide = null;
		}, 560);
	}

	function nextRound(): void {
		if (!solved || pairs === null) return;
		const nextIndex = roundIndex + 1;
		if (nextIndex >= pairs.length) {
			won = true;
			playSfx('win');
			if (idleTimer) clearTimeout(idleTimer);
			const progress = loadProgress(localStorage);
			clearLevel(progress, 'more-less', levelNumber);
			saveProgress(progress, localStorage);
			return;
		}
		roundIndex = nextIndex;
		solved = false;
		tipped = null;
		wrongSide = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}

	onDestroy(() => {
		alive = false;
		if (idleTimer) clearTimeout(idleTimer);
		if (wobbleTimer) clearTimeout(wobbleTimer);
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.more_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="prompt">…</p>
		<div class="fruit-board" aria-hidden="true"></div>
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

			<p class="prompt letters-ask">
				{promptLead}<strong>{promptWord}</strong>{promptTail}
			</p>
			<div class="pips" aria-hidden="true">
				{#each pips as done, index (index)}
					<span class="pip" class:full={done}></span>
				{/each}
			</div>

			{#if current !== null && config}
				<p class="balance-sub">{subText}</p>

				<div class="balance-scene">
					<div
						class="balance-beam"
						class:tipped={solved}
						class:wobble={wrongSide !== null}
						style={`--tilt: ${tipDeg}deg;`}
					>
						{#each SIDES as side (side)}
							{@const count = panCount(side)}
							<button
								class="balance-hanger {side}"
								class:solved={solved && answer === side}
								class:wrong={wrongSide === side}
								class:hinted={stage === 2 && !solved && answer === side}
								type="button"
								disabled={solved}
								onclick={() => choose(side)}
								aria-label={`${sideLabel(side)}: ${count}`}
							>
								<span class="hanger-strings" aria-hidden="true"><i></i><i></i></span>
								<span class="balance-plate">
									<span class="plate-fruits">
										{#each Array.from({ length: count }, (_, i) => i) as i (i)}
											<img
												src={fruitStickerSrc(config.fruit)}
												alt=""
												aria-hidden="true"
												draggable="false"
											/>
										{/each}
									</span>
								</span>
							</button>
						{/each}
					</div>
					<span class="balance-pivot" aria-hidden="true"></span>
					<span class="balance-post" aria-hidden="true"></span>
					<span class="balance-base" aria-hidden="true"></span>
				</div>

				<p class="feedback" class:good={solved} class:retry={wrongSide !== null} aria-live="polite">
					{feedbackText}
				</p>

				{#if solved}
					<div class="balance-actions">
						<button class="btn" type="button" onclick={nextRound}>
							{roundIndex + 1 >= (pairs?.length ?? 0) ? m.more_finish() : m.more_next()}
						</button>
					</div>
				{/if}

				{#if stage >= 1}
					<div class="hint-box">
						{#if stage === 1}
							{m.more_hint()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			{/if}
		{:else}
			<Confetti />
			<div class="win">
				<div class="win-art">
					<img
						class="win-fruit"
						src={fruitStickerSrc(config.fruit)}
						alt=""
						aria-hidden="true"
						draggable="false"
					/>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				{#if levelNumber >= MAX_MORE_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_MORE_LEVEL}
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
	.balance-sub {
		margin: 0.5rem 0 0;
		text-align: center;
		font-size: 1.05rem;
		font-weight: 600;
		color: var(--ink-soft);
	}
	.balance-scene {
		position: relative;
		height: 22rem;
		margin: 0.85rem auto 0;
		max-width: 42rem;
		border-radius: 1.25rem;
		border: 3px dashed #e7d3b8;
		background:
			radial-gradient(circle at 50% 100%, rgba(93, 168, 95, 0.09), transparent 58%), #fff7ec;
		overflow: hidden;
	}
	.balance-beam {
		position: absolute;
		left: 4%;
		right: 4%;
		top: 3.2rem;
		height: 0.9rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #e2b578, #c98f4e);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.45),
			0 3px 6px rgba(122, 84, 52, 0.18);
		transform-origin: 50% 50%;
		transform: rotate(var(--tilt, 0deg));
		transition: transform 0.65s cubic-bezier(0.34, 1.4, 0.64, 1);
	}
	.balance-beam.wobble {
		animation: balance-wobble 0.5s ease;
	}
	.balance-hanger {
		position: absolute;
		top: 0.55rem;
		width: 42%;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 0;
		border: 0;
		background: transparent;
		cursor: pointer;
		transform-origin: 50% 0;
		transform: rotate(calc(-1 * var(--tilt, 0deg)));
		transition: transform 0.65s cubic-bezier(0.34, 1.4, 0.64, 1);
	}
	.balance-hanger.left {
		left: 2%;
	}
	.balance-hanger.right {
		right: 2%;
	}
	.balance-hanger:disabled {
		cursor: default;
	}
	.balance-hanger:focus-visible {
		outline: 4px solid var(--sky);
		outline-offset: 4px;
		border-radius: 0.8rem;
	}
	.hanger-strings {
		position: relative;
		display: block;
		width: 100%;
		height: 2.3rem;
		pointer-events: none;
	}
	.hanger-strings i {
		position: absolute;
		top: 0;
		width: 2px;
		height: 100%;
		background: #c9a475;
	}
	.hanger-strings i:first-child {
		left: 24%;
	}
	.hanger-strings i:last-child {
		right: 24%;
	}
	.balance-plate {
		display: block;
		width: 100%;
		min-height: 7.4rem;
		padding: 0.55rem 0.55rem;
		border-radius: 0.6rem 0.6rem 1.4rem 1.4rem;
		border: 3px solid #d9b98a;
		background: #fffdf7;
		box-shadow:
			inset 0 -4px 0 rgba(201, 154, 98, 0.25),
			0 5px 0 rgba(122, 84, 52, 0.12);
		transition:
			border-color 0.15s ease,
			box-shadow 0.15s ease,
			background 0.15s ease,
			transform 0.12s ease;
	}
	.balance-hanger:hover:not(:disabled) .balance-plate {
		transform: translateY(2px);
		border-color: var(--sky);
	}
	.balance-hanger.solved .balance-plate {
		border-color: var(--leaf);
		background: #e8f7e3;
		box-shadow:
			inset 0 -4px 0 rgba(93, 168, 95, 0.25),
			0 0 0 5px rgba(93, 168, 95, 0.22);
		animation: plate-pop 0.4s ease;
	}
	.balance-hanger.wrong .balance-plate {
		border-color: var(--coral);
		background: #fdeceb;
	}
	.balance-hanger.hinted .balance-plate {
		border-color: var(--leaf);
		box-shadow:
			inset 0 -4px 0 rgba(93, 168, 95, 0.25),
			0 0 0 7px rgba(93, 168, 95, 0.28);
		animation: plate-hint 1s ease-in-out infinite;
	}
	.plate-fruits {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.2rem;
	}
	.balance-plate .plate-fruits img {
		display: block;
		width: 2.85rem;
		height: 2.85rem;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}
	.balance-pivot {
		position: absolute;
		left: 50%;
		top: 2.85rem;
		width: 1.6rem;
		height: 1.6rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #a8733a;
		border: 3px solid #e2b578;
		box-shadow: 0 2px 4px rgba(122, 84, 52, 0.22);
	}
	.balance-post {
		position: absolute;
		left: 50%;
		top: 4rem;
		bottom: 2.5rem;
		width: 0.95rem;
		transform: translateX(-50%);
		border-radius: 0.4rem 0.4rem 0 0;
		background: linear-gradient(90deg, #d9a566, #b98244 55%, #a8733a);
		box-shadow: inset 2px 0 0 rgba(255, 255, 255, 0.35);
	}
	.balance-base {
		position: absolute;
		left: 50%;
		bottom: 1.7rem;
		width: 9.5rem;
		height: 1.1rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #c48f52, #a8733a);
		box-shadow: 0 4px 0 rgba(122, 84, 52, 0.16);
	}
	.balance-actions {
		display: flex;
		justify-content: center;
		margin-top: 0.75rem;
	}
	.win-art {
		width: 8rem;
		height: auto;
	}
	.win-fruit {
		display: block;
		width: 100%;
		height: auto;
	}
	@keyframes balance-wobble {
		0%,
		100% {
			transform: rotate(0deg);
		}
		20% {
			transform: rotate(-3deg);
		}
		40% {
			transform: rotate(2.6deg);
		}
		60% {
			transform: rotate(-1.6deg);
		}
		80% {
			transform: rotate(1deg);
		}
	}
	@keyframes plate-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.04);
		}
		100% {
			transform: scale(1);
		}
	}
	@keyframes plate-hint {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.04);
		}
	}
	@media (max-width: 520px) {
		.balance-scene {
			height: 19rem;
		}
		.balance-plate {
			min-height: 5.8rem;
			padding: 0.4rem;
		}
		.balance-plate .plate-fruits img {
			width: 2.2rem;
			height: 2.2rem;
		}
		.hanger-strings {
			height: 1.7rem;
		}
		.balance-post {
			bottom: 2rem;
		}
		.balance-base {
			bottom: 1.3rem;
			width: 7.5rem;
		}
		.balance-pivot {
			top: 2.75rem;
		}
		.balance-beam {
			top: 3.05rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.balance-beam,
		.balance-hanger,
		.balance-plate {
			transition: none;
		}
		.balance-beam.wobble,
		.balance-hanger.solved .balance-plate,
		.balance-hanger.hinted .balance-plate {
			animation: none;
		}
	}
</style>
