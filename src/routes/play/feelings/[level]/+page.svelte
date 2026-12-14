<script lang="ts">
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		FEELINGS_ROUNDS_PER_LEVEL,
		MAX_FEELINGS_LEVEL,
		evaluateBuilderFace,
		getFeelingsLevel,
		makeBuilderTray,
		pickEmotions,
		type BuilderSlot,
		type EmotionId
	} from '#lib/feelings.js';
	import { stickerThumbSrc } from '#lib/feelings-stickers.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import StickerFace from '#lib/components/StickerFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;

	let targets = $state<EmotionId[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let eyeOptions = $state<EmotionId[]>([]);
	let mouthOptions = $state<EmotionId[]>([]);
	let eyes = $state<EmotionId | null>(null);
	let mouth = $state<EmotionId | null>(null);
	let solved = $state(false);
	let wrongSlotKey = $state<string | null>(null);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let shakeTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getFeelingsLevel(levelNumber));
	const target = $derived(targets !== null ? (targets[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const isWrong = $derived(target !== null && evaluateBuilderFace(target, eyes, mouth) === 'wrong');

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/feelings', { locale }));
	const nextHref = $derived(localizeHref(`/play/feelings/${levelNumber + 1}`, { locale }));

	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);
	const promptText = $derived(
		target !== null ? m.feelings_build_prompt({ emotion: words(`emotion_${target}`) }) : ''
	);
	const feedbackText = $derived.by(() => {
		if (target === null) return '';
		if (solved) return m.feelings_correct({ emotion: words(`emotion_${target}`) });
		if (isWrong) return m.feelings_not_quite();
		if (eyes !== null && mouth === null) return m.feelings_pick_mouth();
		if (mouth !== null && eyes === null) return m.feelings_pick_eyes();
		return m.feelings_pick_both();
	});
	const trayRows = $derived([
		{ slot: 'eyes' as BuilderSlot, label: m.feelings_eyes(), options: eyeOptions, chosen: eyes },
		{
			slot: 'mouth' as BuilderSlot,
			label: m.feelings_mouth(),
			options: mouthOptions,
			chosen: mouth
		}
	]);

	function poke(): void {
		if (idleTimer) clearTimeout(idleTimer);
		if (won) return;
		idleTimer = setTimeout(() => {
			idleHint = true;
		}, IDLE_MS);
	}

	function prepareRound(nextTarget: EmotionId): void {
		if (!config) return;
		const tray = makeBuilderTray(config, nextTarget);
		eyeOptions = tray.eyes;
		mouthOptions = tray.mouth;
		eyes = null;
		mouth = null;
		solved = false;
		wrongSlotKey = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}

	function startLevel(): void {
		if (!config) return;
		const picked = pickEmotions(config);
		targets = picked;
		roundIndex = 0;
		pips = Array.from({ length: FEELINGS_ROUNDS_PER_LEVEL }, () => false);
		won = false;
		solved = false;
		wrongSlotKey = null;
		if (idleTimer) clearTimeout(idleTimer);
		if (shakeTimer) clearTimeout(shakeTimer);
		const first = picked[0];
		if (first) prepareRound(first);
	}

	function syncLevel(): void {
		if (!config) return;
		if (idleTimer) clearTimeout(idleTimer);
		if (shakeTimer) clearTimeout(shakeTimer);
		alive = true;
		targets = null;
		roundIndex = 0;
		pips = [false, false, false];
		eyeOptions = [];
		mouthOptions = [];
		eyes = null;
		mouth = null;
		solved = false;
		wrongSlotKey = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		won = false;
		const cleared = loadProgress(localStorage)['feelings'].cleared;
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
		if (won || targets === null) return;
		manualHints += 1;
		poke();
	}

	function pickPart(slot: BuilderSlot, part: EmotionId): void {
		if (won || solved || target === null) return;
		poke();
		if (slot === 'eyes') eyes = part;
		else mouth = part;
		wrongSlotKey = null;
		if (shakeTimer) clearTimeout(shakeTimer);
		const outcome = evaluateBuilderFace(target, eyes, mouth);
		if (outcome === 'correct') {
			solved = true;
			playSfx('correct');
			pips = pips.map((done, index) => (index === roundIndex ? true : done));
		} else if (outcome === 'wrong') {
			misses += 1;
			playSfx('wrong');
			wrongSlotKey = `${slot}:${part}`;
			shakeTimer = setTimeout(() => {
				if (alive) wrongSlotKey = null;
			}, 500);
		} else {
			playSfx('place');
		}
	}

	function nextFace(): void {
		if (!solved || targets === null || target === null) return;
		const nextIndex = roundIndex + 1;
		if (nextIndex >= targets.length) {
			won = true;
			playSfx('win');
			if (idleTimer) clearTimeout(idleTimer);
			const progress = loadProgress(localStorage);
			clearLevel(progress, 'feelings', levelNumber);
			saveProgress(progress, localStorage);
			return;
		}
		roundIndex = nextIndex;
		const nextTarget = targets[nextIndex];
		if (nextTarget) prepareRound(nextTarget);
	}

	onDestroy(() => {
		alive = false;
		if (idleTimer) clearTimeout(idleTimer);
		if (shakeTimer) clearTimeout(shakeTimer);
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.feelings_name()}</title>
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
		<div class="builder-placeholder" aria-hidden="true"></div>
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

			<p class="prompt">{promptText}</p>
			<div class="pips" aria-hidden="true">
				{#each pips as done, index (index)}
					<span class="pip" class:full={done}></span>
				{/each}
			</div>

			{#if targets !== null && target !== null}
				<div class="builder-layout">
					<div class="face-mat" class:solved>
						<StickerFace
							{eyes}
							{mouth}
							showSlots={true}
							eyesLabel={m.feelings_eyes()}
							mouthLabel={m.feelings_mouth()}
						/>
					</div>

					<div class="sticker-sheet" aria-label={m.feelings_sheet()}>
						<p class="sheet-title">{m.feelings_sheet()}</p>
						{#each trayRows as row (row.slot)}
							<div class="sheet-row">
								<span class="sheet-label">{row.label}</span>
								<div class="sheet-parts">
									{#each row.options as option (option)}
										{@const selected = row.chosen === option}
										{@const hinted = stage === 2 && option === target && !solved}
										<button
											class="part-btn"
											class:selected={selected && !solved}
											class:glow={solved && selected}
											class:hinted
											class:shake={wrongSlotKey === `${row.slot}:${option}`}
											type="button"
											disabled={solved}
											onclick={() => pickPart(row.slot, option)}
											aria-label={`${row.label}: ${words(`emotion_${option}`)}`}
											aria-pressed={selected}
										>
											<img
												src={stickerThumbSrc(row.slot, option)}
												alt=""
												aria-hidden="true"
												draggable="false"
											/>
											{#if selected && !solved}
												<span class="part-check" aria-hidden="true">✓</span>
											{/if}
										</button>
									{/each}
								</div>
							</div>
						{/each}
					</div>
				</div>

				<p class="feedback" class:good={solved} class:retry={isWrong} aria-live="polite">
					{feedbackText}
				</p>

				{#if solved}
					<div class="builder-actions">
						<button class="btn" type="button" onclick={nextFace}>
							{roundIndex + 1 >= targets.length ? m.feelings_finish() : m.feelings_next_face()}
						</button>
					</div>
				{/if}

				{#if stage >= 1}
					<div class="hint-box">
						{#if stage === 1}
							{m.feelings_hint_look()}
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
					<StickerFace eyes="happy" mouth="happy" />
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				{#if levelNumber >= MAX_FEELINGS_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_FEELINGS_LEVEL}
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
	.builder-placeholder {
		margin: 1rem auto;
		min-height: 16rem;
		border-radius: var(--radius);
		background: #fbf3e3;
		border: 3px dashed var(--line);
	}
	.builder-layout {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 1.4rem;
		margin-top: 0.75rem;
	}
	.face-mat {
		flex: 0 0 auto;
		width: min(17rem, 100%);
		padding: 0.65rem;
		border-radius: 1.5rem;
		border: 3px dashed #e7d3b8;
		background: #fff7ec;
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.face-mat.solved {
		border-color: var(--leaf);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.2);
		animation: face-pop 0.4s ease;
	}
	.sticker-sheet {
		position: relative;
		flex: 0 0 auto;
		display: flex;
		flex-direction: column;
		gap: 0.55rem;
		padding: 0.85rem 0.95rem 0.95rem;
		border-radius: 1.25rem;
		border: 2px solid var(--line);
		background:
			radial-gradient(circle at 0.4rem 0.4rem, rgba(196, 168, 132, 0.28) 1px, transparent 1.6px) 0
				0 / 0.8rem 0.8rem,
			#fffdf7;
		box-shadow: 0 4px 0 rgba(122, 84, 52, 0.08);
	}
	.sticker-sheet::after {
		content: '';
		position: absolute;
		top: -2px;
		right: 1.1rem;
		width: 2.4rem;
		height: 0.85rem;
		border-radius: 0 0 0.5rem 0.5rem;
		background: rgba(245, 166, 35, 0.32);
		transform: rotate(-2deg);
	}
	.sheet-title {
		margin: 0;
		font-size: 0.76rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	.sheet-row {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
	}
	.sheet-label {
		font-size: 0.78rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--ink-soft);
	}
	.sheet-parts {
		display: flex;
		gap: 0.55rem;
	}
	.part-btn {
		position: relative;
		width: 4.6rem;
		height: 4.6rem;
		padding: 0.25rem;
		border-radius: 1rem;
		border: 2px solid var(--line);
		background: #fff7ec;
		cursor: pointer;
		box-shadow: 0 3px 0 rgba(122, 84, 52, 0.08);
		transition:
			transform 0.12s ease,
			border-color 0.12s ease,
			box-shadow 0.12s ease;
	}
	.part-btn img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}
	.part-btn:hover:not(:disabled) {
		border-color: var(--sky);
		transform: translateY(-2px);
	}
	.part-btn:disabled {
		cursor: default;
	}
	.part-btn.selected {
		border-color: var(--sky);
		background: #eaf4fd;
		box-shadow: 0 0 0 3px rgba(90, 169, 230, 0.25);
	}
	.part-btn.glow {
		border-color: var(--leaf);
		background: rgba(93, 168, 95, 0.14);
		box-shadow: 0 0 0 4px rgba(93, 168, 95, 0.24);
	}
	.part-btn.hinted {
		border-color: var(--leaf);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.35);
		animation: part-pulse 1s ease-in-out infinite;
	}
	.part-btn.shake {
		border-color: var(--coral);
		animation: part-shake 0.45s ease;
	}
	.part-check {
		position: absolute;
		top: -0.35rem;
		right: -0.35rem;
		display: inline-grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 999px;
		background: var(--sky);
		color: white;
		font-size: 0.8rem;
		font-weight: 800;
		box-shadow: 0 2px 4px rgba(0, 0, 0, 0.18);
	}
	.builder-actions {
		display: flex;
		justify-content: center;
		margin-top: 0.75rem;
	}
	.win-art {
		width: 8rem;
		height: auto;
	}
	@keyframes face-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.025);
		}
		100% {
			transform: scale(1);
		}
	}
	@keyframes part-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.06);
		}
	}
	@keyframes part-shake {
		0%,
		100% {
			transform: translateX(0);
		}
		25% {
			transform: translateX(-5px);
		}
		75% {
			transform: translateX(5px);
		}
	}
	@media (max-width: 520px) {
		.part-btn {
			width: 4.1rem;
			height: 4.1rem;
		}
		.sheet-parts {
			gap: 0.4rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.face-mat.solved,
		.part-btn.hinted,
		.part-btn.shake {
			animation: none;
		}
	}
</style>
