<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Seasons redesign, round 2 (Season mail iterations).
	 * Three interaction + sticker/UI iterations of the chosen Season mail
	 * mechanic, sharing one state machine over the same four demo boards:
	 *   A Golden afternoon post office
	 *   B Red van village
	 *   C Sorting office conveyor
	 * Switchable by tabs or `?variant=A|B|C`. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { SeasonId } from '#lib/seasons.js';
	import {
		DEMO_BOARDS,
		PROTOTYPE_ITERATIONS,
		TOTAL_DEMO_BOARDS,
		isPrototypeKey,
		iterationConfig,
		type PrototypeIterationKey
	} from '#lib/seasons-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import SeasonStickerPhoto from '#lib/components/SeasonStickerPhoto.svelte';

	const WRONG_MS = 900;
	const HOLD_MS = 850;
	const DRAG_THRESHOLD = 8;
	const ALL_SEASONS: SeasonId[] = ['spring', 'summer', 'autumn', 'winter'];

	const SPARKS = [
		{ x: '-2.1rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '1.9rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.1rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2rem', r: '-10deg', d: 55 }
	] as const;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(iterationConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/seasons', { locale }));

	function labelFor(season: SeasonId): string {
		if (season === 'spring') return m.season_spring();
		if (season === 'summer') return m.season_summer();
		if (season === 'autumn') return m.season_autumn();
		return m.season_winter();
	}

	// ── shared Season mail state machine ─────────────────────────────────────
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false, false]);
	let misses = $state(0);
	let done = $state(false);
	let phase = $state<'idle' | 'flying' | 'landed'>('idle');
	let target = $state<SeasonId | null>(null);
	let wrong = $state<SeasonId | null>(null);
	let over = $state<SeasonId | null>(null);
	let dragging = $state(false);
	let ghost = $state<{ x: number; y: number } | null>(null);
	let flight = $state<{
		left: number;
		top: number;
		width: number;
		height: number;
		dx: number;
		dy: number;
		scale: number;
	} | null>(null);
	let cardEl: HTMLDivElement | undefined = $state();
	let stageEl: HTMLDivElement | undefined = $state();
	let pointerId = -1;
	let startX = 0;
	let startY = 0;
	const timers = new Set<ReturnType<typeof setTimeout>>();

	const current = $derived(done ? null : (DEMO_BOARDS[board] ?? null));
	const busy = $derived(phase !== 'idle' || wrong !== null);
	const feedback = $derived(
		phase === 'flying' || phase === 'landed' ? 'correct' : wrong ? 'wrong' : null
	);

	function later(ms: number, fn: () => void): void {
		const timer = setTimeout(() => {
			timers.delete(timer);
			fn();
		}, ms);
		timers.add(timer);
	}
	function clearTimers(): void {
		for (const timer of timers) clearTimeout(timer);
		timers.clear();
	}
	function start(): void {
		clearTimers();
		board = 0;
		pips = [false, false, false, false];
		misses = 0;
		done = false;
		phase = 'idle';
		target = null;
		wrong = null;
		over = null;
		dragging = false;
		ghost = null;
		flight = null;
		pointerId = -1;
	}
	function chooseIteration(key: PrototypeIterationKey): void {
		if (key === iteration) return;
		iteration = key;
		start();
	}
	function post(option: SeasonId): void {
		if (done || busy) return;
		const currentBoard = DEMO_BOARDS[board];
		if (!currentBoard || !currentBoard.options.includes(option)) return;
		if (option === currentBoard.scene) {
			wrong = null;
			over = null;
			ghost = null;
			dragging = false;
			target = option;
			const photoRect = cardEl?.querySelector('.card-photo')?.getBoundingClientRect();
			const slotRect = stageEl
				?.querySelector(`.mail-box[data-box="${option}"] .box-slot`)
				?.getBoundingClientRect();
			if (photoRect && slotRect) {
				const scale = 0.4;
				const toLeft = slotRect.left + slotRect.width / 2 - (photoRect.width * scale) / 2;
				const toTop = slotRect.top + slotRect.height / 2 - (photoRect.height * scale) / 2;
				flight = {
					left: photoRect.left,
					top: photoRect.top,
					width: photoRect.width,
					height: photoRect.height,
					dx: toLeft - photoRect.left,
					dy: toTop - photoRect.top,
					scale
				};
			} else {
				flight = null;
			}
			phase = 'flying';
			later(active.flightMs, () => {
				flight = null;
				phase = 'landed';
				later(HOLD_MS, () => {
					pips = pips.map((has, index) => (index === board ? true : has));
					phase = 'idle';
					target = null;
					wrong = null;
					if (board + 1 >= DEMO_BOARDS.length) done = true;
					else board += 1;
				});
			});
		} else {
			wrong = option;
			misses += 1;
			target = null;
			phase = 'idle';
			over = null;
			later(WRONG_MS, () => {
				wrong = null;
			});
		}
	}
	function pointerDown(event: PointerEvent): void {
		if (done || busy || current === null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		pointerId = event.pointerId;
		startX = event.clientX;
		startY = event.clientY;
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}
	function pointerMove(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		if (!dragging) {
			if (Math.hypot(event.clientX - startX, event.clientY - startY) < DRAG_THRESHOLD) return;
			dragging = true;
		}
		ghost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null;
		const box = under?.closest('[data-box]') as HTMLElement | null;
		const season = box?.getAttribute('data-box') as SeasonId | null;
		over = season && current?.options.includes(season) ? season : null;
	}
	function pointerUp(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		pointerId = -1;
		const wasDragging = dragging;
		const picked = over;
		dragging = false;
		ghost = null;
		over = null;
		if (wasDragging && picked) post(picked);
	}
	function pointerCancel(event: PointerEvent): void {
		if (pointerId !== -1 && event.pointerId !== pointerId) return;
		pointerId = -1;
		dragging = false;
		ghost = null;
		over = null;
	}

	onDestroy(() => {
		for (const timer of timers) clearTimeout(timer);
	});

	const statePanel = $derived.by(() => {
		let choice: string = '—';
		if (phase === 'flying') choice = `flying → ${target}`;
		else if (phase === 'landed') choice = `landed → ${target}`;
		else if (dragging) choice = over ? `drag → ${over}` : 'dragging';
		else if (wrong) choice = wrong;
		const result = done
			? 'done'
			: phase === 'flying'
				? 'flying'
				: phase === 'landed'
					? 'correct'
					: wrong
						? 'wrong'
						: dragging
							? 'dragging'
							: 'idle';
		return {
			board: done
				? `${DEMO_BOARDS.length} / ${DEMO_BOARDS.length}`
				: `${board + 1} / ${DEMO_BOARDS.length}`,
			scene: done ? '—' : (DEMO_BOARDS[board]?.scene ?? '—'),
			choice,
			result,
			misses
		};
	});
</script>

{#snippet emblem(season: SeasonId)}
	<span class="sp-emblem sp-emblem-{season}" aria-hidden="true">
		{#if season === 'spring'}
			<svg viewBox="0 0 24 24" fill="currentColor">
				<circle cx="12" cy="6" r="4" />
				<circle cx="17.5" cy="10" r="4" />
				<circle cx="15.4" cy="16.4" r="4" />
				<circle cx="8.6" cy="16.4" r="4" />
				<circle cx="6.5" cy="10" r="4" />
				<circle cx="12" cy="12" r="3" fill="#ffd23f" />
			</svg>
		{:else if season === 'summer'}
			<svg viewBox="0 0 24 24" fill="currentColor">
				<circle cx="12" cy="12" r="5" />
				<g stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
					<line x1="12" y1="2" x2="12" y2="4.5" />
					<line x1="12" y1="19.5" x2="12" y2="22" />
					<line x1="2" y1="12" x2="4.5" y2="12" />
					<line x1="19.5" y1="12" x2="22" y2="12" />
					<line x1="4.9" y1="4.9" x2="6.7" y2="6.7" />
					<line x1="17.3" y1="17.3" x2="19.1" y2="19.1" />
					<line x1="19.1" y1="4.9" x2="17.3" y2="6.7" />
					<line x1="6.7" y1="17.3" x2="4.9" y2="19.1" />
				</g>
			</svg>
		{:else if season === 'autumn'}
			<svg viewBox="0 0 24 24" fill="currentColor">
				<path d="M12,2 C17,6 20,11 17,17 C15,20 12,22 12,22 C12,22 9,20 7,17 C4,11 7,6 12,2 Z" />
				<path
					d="M12,7 V20"
					stroke="#fff3db"
					stroke-width="1.6"
					stroke-linecap="round"
					fill="none"
				/>
			</svg>
		{:else}
			<svg
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
			>
				<line x1="12" y1="2" x2="12" y2="22" />
				<line x1="3.3" y1="7" x2="20.7" y2="17" />
				<line x1="20.7" y1="7" x2="3.3" y2="17" />
				<path
					d="M10,4 L12,6 L14,4 M10,20 L12,18 L14,20 M4.6,8.5 L6.4,11.2 L4,12.2 M20,15.5 L17.6,12.8 L20,11.8"
				/>
			</svg>
		{/if}
	</span>
{/snippet}

{#snippet sparks()}
	<span class="sp-sparks" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="sp-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet vanArt()}
	<svg class="van-svg" viewBox="0 0 120 76">
		<ellipse cx="62" cy="68" rx="48" ry="5" fill="#9c8f7a" opacity="0.25" />
		<path d="M62,26 H88 Q98,26 103,38 L110,50 V54 H62 Z" fill="#f06a5e" />
		<rect x="68" y="31" width="24" height="13" rx="3" fill="#cfefff" />
		<rect x="12" y="22" width="66" height="32" rx="8" fill="#e2574f" />
		<rect x="12" y="28" width="48" height="13" rx="4" fill="#fff3df" />
		<rect
			x="24"
			y="32"
			width="18"
			height="12"
			rx="2"
			fill="#fffdf7"
			stroke="#e2574f"
			stroke-width="2"
		/>
		<path d="M24,32 L33,40 L42,32" stroke="#e2574f" stroke-width="2" fill="none" />
		<circle cx="52" cy="36" r="3.2" fill="#f5c542" />
		<rect x="12" y="51" width="98" height="5" rx="2.5" fill="#3d4a5c" />
		<circle cx="34" cy="58" r="9" fill="#2d3748" /><circle cx="34" cy="58" r="3.5" fill="#d9dee5" />
		<circle cx="86" cy="58" r="9" fill="#2d3748" /><circle cx="86" cy="58" r="3.5" fill="#d9dee5" />
		<rect x="103" y="44" width="6" height="5" rx="2" fill="#ffe08a" />
		<g class="van-puff">
			<circle cx="6" cy="46" r="4" fill="#ffffff" opacity="0.8" />
			<circle cx="0" cy="40" r="3" fill="#ffffff" opacity="0.6" />
		</g>
	</svg>
{/snippet}

<svelte:head>
	<title>Lumi — Seasons redesign round 2 (Season mail iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.season_name()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 · not shipped</span>
		<h1>Season mail — 3 iterations</h1>
		<p>
			Learning goal: <strong>See a scene. Tap spring, summer, autumn, or winter.</strong>
			You picked <strong>B — Season mail</strong> from round 1, so this round explores three fresh
			interaction + sticker/UI directions on the same four demo postcards (2 choices → 3 choices → 3
			neighbouring choices → all 4 seasons), using the realistic 3D film
			<code>season.spring/summer/autumn/winter</code> scene stickers:
			<strong>A Golden afternoon post office</strong>
			(sunlit honey-wood desk with a cream stitched mat, mug, plant and brass scale; chunky wooden mailboxes
			with brass slots, a white-bordered photo postcard with a postage stamp, matching stamp pips and
			a measured arcing flight), <strong>B Red van village</strong>
			(toy-town street with clouds, cobblestones and a little red post van; airmail-striped postcard and
			classic rounded pillar postboxes with enamel labels, the van hops on delivery) and
			<strong>C Sorting office conveyor</strong>
			(sage sorting room with hanging lamp, wall clock, parcel shelf and a rolling green conveyor belt;
			kraft-clipped photo postcard, wooden pigeonhole cubbies, a big red POSTED stamp thump and round
			ink-stamp pips). Tap a mailbox or drag the postcard into it in every iteration; wrong choices shake
			coral with Try again!, drop-away is calm, Play again / Reset are on every screen. Play all three,
			then choose one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Season mail iterations">
		{#each PROTOTYPE_ITERATIONS as item (item.key)}
			<button
				class="proto-tab"
				class:active={iteration === item.key}
				type="button"
				role="tab"
				aria-selected={iteration === item.key}
				data-tab={item.key}
				onclick={() => chooseIteration(item.key)}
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
			{#if done}
				<div class="proto-done">
					<Confetti />
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>{active.doneTitle}</h2>
					<p>{active.doneSubtitle}</p>
					<div class="done-scenes" aria-hidden="true">
						{#each ALL_SEASONS as season (season)}
							<span class="done-scene">
								<span class="done-scene-photo"><SeasonStickerPhoto scene={season} alt="" /></span>
								<span>{labelFor(season)}</span>
							</span>
						{/each}
					</div>
					<button class="btn" type="button" onclick={start}>Play again</button>
				</div>
			{:else if current}
				<p class="proto-kicker">
					Postcard {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}
				</p>
				<h2 class="proto-title">{m.season_prompt()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div
					class="mail-stage iter-{iteration}"
					class:busy
					bind:this={stageEl}
					data-iteration={iteration}
					data-board={current.id}
					data-phase={phase}
					data-feedback={feedback ?? ''}
				>
					{#if iteration === 'A'}
						<span class="deco-sunbeam" aria-hidden="true"></span>
						<span class="deco-glow" aria-hidden="true"></span>
						<span class="deco-plant" aria-hidden="true">
							<i class="pot"></i><i class="leaf l1"></i><i class="leaf l2"></i><i class="leaf l3"
							></i>
						</span>
						<span class="deco-mug" aria-hidden="true">
							<i class="handle"></i><i class="body"></i><i class="steam s1"></i><i class="steam s2"
							></i>
						</span>
						<span class="deco-scale" aria-hidden="true">
							<i class="post"></i><i class="beam"></i><i class="pan p1"></i><i class="pan p2"></i>
						</span>
					{:else if iteration === 'B'}
						<span class="deco-cloud c1" aria-hidden="true"></span>
						<span class="deco-cloud c2" aria-hidden="true"></span>
						<div class="deco-van" class:cheer={phase === 'landed'} aria-hidden="true">
							{@render vanArt()}
						</div>
						<span class="deco-pavement" aria-hidden="true"></span>
					{:else}
						<span class="deco-lamp" aria-hidden="true"></span>
						<span class="deco-clock" aria-hidden="true"></span>
						<span class="deco-shelf" aria-hidden="true"><i></i><i></i><i></i></span>
					{/if}

					<div class="mail-desk">
						{#if iteration === 'C'}
							<span class="deco-belt" aria-hidden="true"></span>
						{/if}
						{#if phase !== 'idle' && target}
							<div class="sent-note" class:landed={phase === 'landed'} aria-hidden="true">
								<span class="sent-mark">{phase === 'landed' ? '✓' : '✉'}</span>
								<span>{phase === 'landed' ? 'Posted!' : 'Sending…'}</span>
							</div>
						{/if}
						<div
							class="mail-postcard"
							class:sent={phase !== 'idle'}
							class:shake={wrong !== null}
							bind:this={cardEl}
							role="img"
							aria-label={labelFor(current.scene)}
							data-postcard
							onpointerdown={pointerDown}
						>
							<div class="card-inner">
								{#if iteration === 'A'}
									<span class="card-stamp stamp-a" aria-hidden="true"></span>
								{:else if iteration === 'B'}
									<span class="card-stamp stamp-b" aria-hidden="true"></span>
								{:else}
									<span class="card-clip" aria-hidden="true"></span>
									<span class="card-stamp stamp-c" aria-hidden="true"></span>
								{/if}
								<div class="card-photo">
									<SeasonStickerPhoto scene={current.scene} alt={labelFor(current.scene)} />
								</div>
								<p class="card-caption">{m.season_prompt()}</p>
							</div>
						</div>
					</div>

					<div class="mailboxes cols-{current.options.length}">
						{#each current.options as option (option)}
							<button
								class="mail-box"
								class:over={dragging && over === option}
								class:shake={wrong === option}
								class:flying-to={phase === 'flying' && target === option}
								class:filled={phase === 'landed' && target === option}
								class:faded={busy && target !== option && wrong !== option}
								type="button"
								data-box={option}
								disabled={busy}
								onclick={() => post(option)}
							>
								{#if iteration === 'B'}
									<span class="pillar-cap" aria-hidden="true"></span>
								{/if}
								<span class="box-flag" aria-hidden="true"><i></i></span>
								<span class="box-slot" aria-hidden="true"></span>
								<span class="box-label">
									{@render emblem(option)}<span>{labelFor(option)}</span>
								</span>
								{#if phase === 'landed' && target === option}{@render sparks()}{/if}
							</button>
						{/each}
					</div>

					{#if iteration === 'C' && phase === 'landed'}
						<span class="c-stamp" aria-hidden="true"><span>POSTED</span></span>
					{/if}

					{#if ghost && current}
						<div
							class="drag-ghost iter-{iteration}"
							style={`left:${ghost.x}px; top:${ghost.y}px;`}
							aria-hidden="true"
						>
							<div class="card-photo"><SeasonStickerPhoto scene={current.scene} alt="" /></div>
						</div>
					{/if}
					{#if flight && current}
						<div
							class="flight-card iter-{iteration}"
							aria-hidden="true"
							style={`left:${flight.left}px; top:${flight.top}px; width:${flight.width}px; height:${flight.height}px; --fly-x:${flight.dx}px; --fly-y:${flight.dy}px; --fly-s:${flight.scale}; --fly-ms:${active.flightMs}ms; --fly-rot:${active.flightRotate};`}
						>
							<div class="card-photo"><SeasonStickerPhoto scene={current.scene} alt="" /></div>
						</div>
					{/if}
				</div>
				<p
					class="feedback"
					class:good={feedback === 'correct'}
					class:retry={feedback === 'wrong'}
					data-feedback={feedback ?? ''}
				>
					{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
				</p>
				<div class="pips-wrap" aria-hidden="true">
					<div class="iter-pips">
						{#each pips as full, index (index)}
							<span class="iter-pip" class:full></span>
						{/each}
					</div>
				</div>
			{/if}
		</div>

		<aside class="proto-state" aria-live="polite">
			<h3>Prototype state</h3>
			<dl>
				<div>
					<dt>Iteration</dt>
					<dd data-state="iteration">{active.label}</dd>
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
</div>

<svelte:window
	onpointermove={pointerMove}
	onpointerup={pointerUp}
	onpointercancel={pointerCancel}
/>

<style>
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
	}

	.proto-banner {
		margin: 1rem 0 0.85rem;
		padding: 1.1rem 1.35rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #f4f9ee);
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
		padding: 1.15rem 1.2rem 1.05rem;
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
		margin: 0.25rem 0 0.25rem;
		text-align: center;
		font-size: 1.8rem;
	}

	.proto-sub {
		margin: 0 auto 0.8rem;
		max-width: 33rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.88rem;
		line-height: 1.4;
	}

	.feedback {
		min-height: 1.6rem;
		margin: 0.5rem 0 0.2rem;
		text-align: center;
		font-size: 1.05rem;
		font-weight: 800;
		color: transparent;
	}

	.feedback.good {
		color: #3f8f42;
	}

	.feedback.retry {
		color: #d9534f;
	}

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

	.proto-done {
		position: relative;
		text-align: center;
		padding: 1.3rem 0.5rem 1rem;
	}

	.proto-done-mark {
		display: grid;
		place-items: center;
		width: 3.1rem;
		height: 3.1rem;
		margin: 0 auto 0.5rem;
		border-radius: 999px;
		background: #e5f6e3;
		color: #3f8f42;
		font-size: 1.6rem;
		font-weight: 800;
		border: 2px solid #8bd08d;
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.proto-done p {
		margin: 0 0 0.65rem;
		color: var(--ink-soft);
	}

	.done-scenes {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.65rem;
		margin: 0.65rem 0 0.9rem;
	}

	.done-scene {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		width: 5.2rem;
		font-size: 0.78rem;
		font-weight: 800;
		color: #7a5a3a;
	}

	.done-scene-photo {
		display: block;
		width: 4.6rem;
		height: 4.6rem;
		border-radius: 0.85rem;
		overflow: hidden;
		border: 3px solid #ffffff;
		box-shadow:
			0 0 0 1.5px #e2c69b,
			0 0.3rem 0.6rem rgba(90, 55, 20, 0.2);
	}

	/* shared emblem + sparks ------------------------------------------------ */
	.sp-emblem {
		width: 1.5rem;
		height: 1.5rem;
		flex: none;
		display: grid;
		place-items: center;
		border-radius: 999px;
		padding: 0.27rem;
	}

	.sp-emblem svg {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sp-emblem-spring {
		background: #fde2ec;
		color: #d95f8a;
	}
	.sp-emblem-summer {
		background: #fff0bf;
		color: #d99412;
	}
	.sp-emblem-autumn {
		background: #fbe2c9;
		color: #c9661f;
	}
	.sp-emblem-winter {
		background: #ddeefb;
		color: #3f86b8;
	}

	.sp-sparks {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 6;
	}

	.sp-spark {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: sp-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.sp-spark:nth-child(even) {
		background: #f08a4b;
		box-shadow: 0 0 0 2px #ffe1c7;
	}

	.sp-spark:nth-child(3n) {
		background: #67b96a;
		box-shadow: 0 0 0 2px #dff3dd;
	}

	@keyframes sp-spark {
		0% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(0.5);
		}
		70% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) rotate(var(--rot))
				scale(1.1);
		}
	}

	@keyframes shake-box {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-5px) rotate(-2.5deg);
		}
		40% {
			transform: translateX(5px) rotate(2.5deg);
		}
		60% {
			transform: translateX(-4px) rotate(-1.5deg);
		}
		80% {
			transform: translateX(3px) rotate(1deg);
		}
	}

	@keyframes shake-card {
		0%,
		100% {
			transform: rotate(-1.5deg) translateX(0);
		}
		25% {
			transform: rotate(-3deg) translateX(-5px);
		}
		50% {
			transform: rotate(-0.5deg) translateX(5px);
		}
		75% {
			transform: rotate(-2.5deg) translateX(-3px);
		}
	}

	/* shared mail layout ---------------------------------------------------- */
	.mail-stage {
		position: relative;
		padding: 1.25rem 1rem 1rem;
		border-radius: 1.35rem;
		border: 1px solid #e0cdb0;
		overflow: hidden;
		box-sizing: border-box;
	}

	.mail-desk {
		position: relative;
		display: flex;
		justify-content: center;
		align-items: center;
		min-height: 17.6rem;
		margin-bottom: 0.75rem;
		z-index: 2;
		box-sizing: border-box;
	}

	.mail-postcard {
		position: relative;
		z-index: 2;
		width: min(15.2rem, 80%);
		padding: 0.62rem 0.62rem 0.5rem;
		border-radius: 0.7rem;
		background: #fffdf7;
		box-shadow:
			0 0.5rem 1.1rem rgba(96, 62, 30, 0.28),
			0 0 0 1px #eadbc3;
		transform: rotate(-1.5deg);
		cursor: grab;
		touch-action: none;
		user-select: none;
		transition: box-shadow 140ms ease;
	}

	.mail-postcard.sent {
		visibility: hidden;
	}

	.mail-postcard.shake {
		animation: shake-card 420ms ease;
	}

	.card-inner {
		position: relative;
	}

	.card-photo {
		aspect-ratio: 1;
		border-radius: 0.48rem;
		overflow: hidden;
		background: #eadbc4;
		box-shadow: inset 0 0 0 1px rgba(120, 90, 50, 0.16);
	}

	.card-photo :global(img),
	.card-photo :global(.sticker-photo-fallback) {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.card-caption {
		margin: 0.42rem 0 0;
		text-align: center;
		font-weight: 800;
		font-size: 0.9rem;
		color: #7a5a3a;
	}

	.card-stamp {
		position: absolute;
		z-index: 3;
		display: grid;
		place-items: center;
	}

	.stamp-a {
		top: 0.9rem;
		right: 0.9rem;
		width: 1.55rem;
		height: 1.85rem;
		border-radius: 0.2rem;
		border: 1.5px dashed #c98e46;
		background: #fff3d6;
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.18);
		transform: rotate(4deg);
	}

	.stamp-a::before {
		content: '★';
		color: #c96f2a;
		font-size: 0.85rem;
		line-height: 1;
	}

	.stamp-b {
		top: 1.15rem;
		right: 1.15rem;
		width: 1.55rem;
		height: 1.85rem;
		border-radius: 0.22rem;
		border: 2px solid #e2574f;
		background: linear-gradient(135deg, #3e88c9 0 44%, #fffdf7 44% 56%, #e2574f 56% 100%);
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.18);
		transform: rotate(3deg);
	}

	.stamp-c {
		top: 1.15rem;
		right: 1.15rem;
		width: 1.5rem;
		height: 1.8rem;
		border-radius: 0.15rem;
		border: 1.5px dashed #b59162;
		background: #fff7ea;
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.16);
		transform: rotate(-3deg);
	}

	.stamp-c::before {
		content: '★';
		color: #3f7d6c;
		font-size: 0.8rem;
		line-height: 1;
	}

	.sent-note {
		position: absolute;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%) rotate(-1.5deg);
		z-index: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.2rem;
		width: min(12rem, 68%);
		min-height: 5rem;
		padding: 0.55rem;
		border-radius: 0.7rem;
		border: 2px dashed #c8a878;
		background: rgba(255, 253, 247, 0.86);
		color: #9a744a;
		font-weight: 800;
		font-size: 0.95rem;
	}

	.sent-note.landed {
		border-color: #67b96a;
		background: #f4fcf3;
		color: #3f8f42;
	}

	.sent-mark {
		font-size: 1.45rem;
		line-height: 1;
	}

	.mailboxes {
		position: relative;
		z-index: 2;
		display: grid;
		gap: 0.7rem;
		max-width: 46rem;
		margin: 0 auto;
	}

	.mailboxes.cols-2 {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		max-width: 27rem;
	}

	.mailboxes.cols-3 {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}

	.mailboxes.cols-4 {
		grid-template-columns: repeat(4, minmax(0, 1fr));
	}

	.mail-box {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.3rem;
		min-width: 0;
		min-height: 9.2rem;
		padding: 1.65rem 0.4rem 0.6rem;
		border: 2.5px solid #b0794a;
		border-radius: 0.95rem 0.95rem 0.65rem 0.65rem;
		background: #fffdf7;
		color: #4a342e;
		cursor: pointer;
		box-sizing: border-box;
		box-shadow:
			0 0.28rem 0 rgba(120, 75, 30, 0.22),
			0 0.42rem 0.75rem rgba(90, 55, 20, 0.15);
		transition:
			transform 140ms ease,
			box-shadow 140ms ease,
			background 140ms ease,
			border-color 140ms ease,
			opacity 140ms ease;
	}

	.mail-box:disabled {
		cursor: default;
	}

	.mail-box:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.mail-box.faded {
		opacity: 0.45;
	}

	.box-flag {
		position: absolute;
		right: 0.5rem;
		top: 0.42rem;
		width: 1.1rem;
		height: 1.45rem;
		z-index: 4;
	}

	.box-flag::before {
		content: '';
		position: absolute;
		left: 2px;
		top: 0;
		width: 2.5px;
		height: 100%;
		border-radius: 2px;
		background: #8f6b47;
	}

	.box-flag i {
		position: absolute;
		left: 4px;
		bottom: 2px;
		width: 0.8rem;
		height: 0.62rem;
		display: block;
		background: #e4574f;
		clip-path: polygon(0 0, 100% 50%, 0 100%);
		transform-origin: left bottom;
		transform: rotate(62deg) scale(0.9);
		transition:
			transform 220ms ease,
			background 220ms ease;
	}

	.mail-box.filled .box-flag i {
		transform: rotate(0deg);
		background: #4f9f4a;
	}

	.box-label {
		position: relative;
		z-index: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		min-width: 0;
		font-weight: 800;
		font-size: 0.95rem;
		line-height: 1.05;
		text-align: center;
	}

	/* shared pip strip ------------------------------------------------------- */
	.pips-wrap {
		display: flex;
		justify-content: center;
		margin-top: 0.3rem;
	}

	.iter-pips {
		display: flex;
		align-items: center;
		gap: 0.45rem;
	}

	.iter-pip {
		position: relative;
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 0.25rem;
		border: 1.5px solid #d9c3a0;
		background: #fffdf7;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			transform 160ms ease;
	}

	.iter-pip::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.3rem;
		height: 0.55rem;
		border: solid #ffffff;
		border-width: 0 0.15rem 0.15rem 0;
		transform: translate(-50%, -50%) rotate(45deg) scale(0);
		transition: transform 160ms ease;
	}

	.iter-pip.full {
		transform: scale(1.04);
	}

	.iter-pip.full::after {
		transform: translate(-50%, -50%) rotate(45deg) scale(1);
	}

	/* drag ghost + measured flight ------------------------------------------ */
	.drag-ghost {
		position: fixed;
		z-index: 80;
		width: 10.4rem;
		padding: 0.4rem;
		border-radius: 0.65rem;
		background: #fffdf7;
		box-shadow: 0 0.7rem 1.4rem rgba(50, 30, 10, 0.35);
		transform: translate(-50%, -50%) rotate(-4deg) scale(1.04);
		pointer-events: none;
		box-sizing: border-box;
	}

	.drag-ghost .card-photo {
		border-radius: 0.42rem;
		box-shadow: none;
	}

	.flight-card {
		position: fixed;
		z-index: 70;
		border-radius: 0.42rem;
		overflow: hidden;
		pointer-events: none;
		transform-origin: top left;
		animation: card-fly var(--fly-ms, 540ms) cubic-bezier(0.3, 0.7, 0.3, 1) forwards;
		box-shadow:
			0 0 0 0.3rem #fffdf7,
			0 0.7rem 1.3rem rgba(50, 30, 10, 0.3);
	}

	.flight-card .card-photo {
		width: 100%;
		height: 100%;
		aspect-ratio: auto;
		border-radius: 0.3rem;
		box-shadow: none;
	}

	@keyframes card-fly {
		from {
			transform: translate(0, 0) scale(1) rotate(-1.5deg);
		}
		to {
			transform: translate(var(--fly-x), var(--fly-y)) scale(var(--fly-s))
				rotate(var(--fly-rot, 7deg));
		}
	}

	/* ═════════════════════════════════════════════════════════════════════════
	   A — Golden afternoon post office
	   ═════════════════════════════════════════════════════════════════════════ */
	.iter-A.mail-stage {
		background:
			radial-gradient(circle at 78% 10%, #fff6e4 0%, transparent 45%),
			linear-gradient(180deg, #f9e9cc 0%, #f2d9b0 52%, #e6c48e 100%);
		border-color: #e2c69b;
	}

	.iter-A.mail-stage::before {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.16) 0 2px,
			transparent 2px 64px
		);
		pointer-events: none;
	}

	.deco-sunbeam {
		position: absolute;
		top: -30%;
		right: -12%;
		width: 65%;
		height: 150%;
		background: linear-gradient(115deg, rgba(255, 255, 255, 0.52), transparent 62%);
		transform: rotate(12deg);
		pointer-events: none;
		z-index: 0;
	}

	.deco-glow {
		position: absolute;
		inset: -10%;
		background: radial-gradient(circle at 72% 18%, rgba(255, 245, 216, 0.65), transparent 50%);
		z-index: 0;
		pointer-events: none;
	}

	.deco-plant {
		position: absolute;
		left: 1.2rem;
		bottom: 0.9rem;
		width: 4.4rem;
		height: 4.6rem;
		z-index: 0;
		pointer-events: none;
	}

	.deco-plant .pot {
		position: absolute;
		bottom: 0;
		left: 50%;
		transform: translateX(-50%);
		width: 2.4rem;
		height: 1.7rem;
		border-radius: 0.35rem 0.35rem 0.7rem 0.7rem;
		background: linear-gradient(180deg, #d9875e, #b9633f);
		box-shadow: inset 0 0.2rem 0 rgba(255, 255, 255, 0.25);
	}

	.deco-plant .leaf {
		position: absolute;
		left: 50%;
		bottom: 1.4rem;
		width: 1.1rem;
		height: 2.4rem;
		border-radius: 999px 999px 0.4rem 0.4rem;
		background: linear-gradient(180deg, #7fbf6a, #4f9a4a);
		transform-origin: bottom center;
	}

	.deco-plant .l1 {
		transform: translateX(-50%) rotate(-34deg);
	}

	.deco-plant .l2 {
		height: 2.8rem;
		transform: translateX(-50%) rotate(0deg);
	}

	.deco-plant .l3 {
		transform: translateX(-50%) rotate(34deg);
	}

	.deco-mug {
		position: absolute;
		left: 1.3rem;
		top: 1rem;
		width: 3.4rem;
		height: 3rem;
		z-index: 0;
		pointer-events: none;
	}

	.deco-mug .body {
		position: absolute;
		right: 0;
		bottom: 0.2rem;
		width: 2rem;
		height: 1.7rem;
		border-radius: 0.25rem 0.25rem 0.7rem 0.7rem;
		background: linear-gradient(180deg, #fffaf0, #e9d7ba);
		border: 1.5px solid #b98b58;
	}

	.deco-mug .handle {
		position: absolute;
		right: 1.55rem;
		bottom: 0.55rem;
		width: 0.9rem;
		height: 1.05rem;
		border: 2px solid #b98b58;
		border-right: 0;
		border-radius: 999px 0 0 999px;
	}

	.deco-mug .steam {
		position: absolute;
		bottom: 2.15rem;
		width: 0.28rem;
		height: 0.95rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.85);
		animation: steam-rise 2.4s ease-in-out infinite;
	}

	.deco-mug .s1 {
		right: 1.2rem;
	}

	.deco-mug .s2 {
		right: 0.65rem;
		height: 0.75rem;
		animation-delay: 0.8s;
	}

	.deco-mug .s2 {
		right: 0.65rem;
		height: 0.75rem;
		animation-delay: 0.8s;
	}

	@keyframes steam-rise {
		0%,
		100% {
			opacity: 0.35;
			transform: translateY(0) scaleY(0.9);
		}
		50% {
			opacity: 0.9;
			transform: translateY(-3px) scaleY(1.08);
		}
	}

	.deco-scale {
		position: absolute;
		right: 1.2rem;
		top: 1rem;
		width: 4.4rem;
		height: 4rem;
		z-index: 0;
		pointer-events: none;
		opacity: 0.92;
	}

	.deco-scale .post {
		position: absolute;
		left: 50%;
		top: 0.4rem;
		bottom: 0;
		width: 0.22rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #e7c37b, #b68740);
	}

	.deco-scale .beam {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: 0.35rem;
		height: 0.2rem;
		border-radius: 999px;
		background: #c49546;
		transform: rotate(-4deg);
	}

	.deco-scale .pan {
		position: absolute;
		top: 0.72rem;
		width: 1.35rem;
		height: 0.75rem;
		border-radius: 0 0 999px 999px;
		background: linear-gradient(180deg, #f1d17f, #c3923e);
		border: 1.5px solid #a97a36;
	}

	.deco-scale .pan::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 1px;
		height: 0.5rem;
		background: #a97a36;
	}

	.deco-scale .p1 {
		left: 0.1rem;
	}

	.deco-scale .p2 {
		right: 0.1rem;
		top: 0.95rem;
	}

	.iter-A .mail-desk::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.3rem;
		bottom: 0.3rem;
		width: min(24rem, 94%);
		transform: translateX(-50%);
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e7cfa9;
		box-shadow:
			inset 0 0 0 0.35rem rgba(255, 255, 255, 0.55),
			0 0.3rem 0.7rem rgba(120, 80, 35, 0.08);
		z-index: 0;
	}

	.iter-A .mail-postcard {
		box-shadow:
			0 0.5rem 1.1rem rgba(96, 62, 30, 0.28),
			0 0 0 1px #eadbc3;
	}

	.iter-A .card-inner {
		padding: 0;
	}

	.iter-A .mail-box {
		min-height: 9.2rem;
		padding: 1.7rem 0.45rem 0.6rem;
		border: 2.5px solid #a9743f;
		border-radius: 1rem 1rem 0.7rem 0.7rem;
		background: linear-gradient(180deg, #fffdf7 0%, #f9efdd 100%);
		box-shadow:
			0 0.32rem 0 rgba(120, 75, 30, 0.25),
			0 0.5rem 0.9rem rgba(90, 55, 20, 0.16);
	}

	.iter-A .mail-box::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1.15rem;
		border-radius: 0.72rem 0.72rem 0 0;
		background: linear-gradient(180deg, #e9b170, #cf8f52);
		border-bottom: 2px solid #a9743f;
	}

	.iter-A .box-slot {
		display: block;
		width: 62%;
		height: 0.5rem;
		border-radius: 999px;
		background: #5c402a;
		box-shadow:
			inset 0 2px 0 rgba(0, 0, 0, 0.3),
			0 0 0 2px #e7c48d;
		margin-bottom: 0.15rem;
		flex: none;
		position: relative;
		z-index: 1;
	}

	.iter-A .mail-box.over {
		transform: translateY(-4px) scale(1.04);
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffdf7, #fff3da);
		box-shadow:
			0 0 0 0.3rem rgba(245, 166, 35, 0.34),
			0 0.42rem 0.8rem rgba(90, 55, 20, 0.2);
	}

	.iter-A .mail-box.shake {
		border-color: #e4574f;
		background: #ffe9e7;
		animation: shake-box 420ms ease;
	}

	.iter-A .mail-box.flying-to {
		border-color: #5aa9e6;
		background: #f3fbff;
		box-shadow:
			0 0 0 0.28rem rgba(90, 169, 230, 0.28),
			0 0.28rem 0 rgba(120, 75, 30, 0.22);
	}

	.iter-A .mail-box.filled {
		border-color: #4f9f4a;
		background: linear-gradient(180deg, #f4fcf3, #e4f6e2);
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.32),
			0 0.34rem 0 rgba(79, 159, 74, 0.24);
		transform: translateY(-3px);
	}

	.iter-A .iter-pips {
		gap: 0.4rem;
		padding: 0.28rem 0.4rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.iter-A .iter-pip {
		width: 1.5rem;
		height: 1.75rem;
		border-radius: 0.18rem;
		border: 1.5px dashed #c98e46;
		background: #fff3dc;
		box-shadow: inset 0 0 0 2px #fffaf0;
	}

	.iter-A .iter-pip.full {
		background: #f5a623;
		border-color: #d18a12;
		border-style: solid;
		box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.35);
	}

	/* ═════════════════════════════════════════════════════════════════════════
	   B — Red van village
	   ═════════════════════════════════════════════════════════════════════════ */
	.iter-B.mail-stage {
		background: linear-gradient(180deg, #d5ecfc 0%, #e9f5fe 43%, #e6ddcc 43%, #d8ccb6 100%);
		border-color: #bcd3e5;
	}

	.deco-cloud {
		position: absolute;
		z-index: 0;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		pointer-events: none;
	}

	.deco-cloud::before,
	.deco-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.deco-cloud.c1 {
		top: 1.2rem;
		right: 5%;
		width: 5.2rem;
		height: 1.9rem;
	}

	.deco-cloud.c1::before {
		left: 0.8rem;
		top: -0.8rem;
		width: 2.6rem;
		height: 2.4rem;
	}

	.deco-cloud.c1::after {
		right: 0.8rem;
		top: -0.5rem;
		width: 2rem;
		height: 1.9rem;
	}

	.deco-cloud.c2 {
		top: 2.5rem;
		right: 28%;
		width: 3.4rem;
		height: 1.3rem;
		opacity: 0.8;
	}

	.deco-cloud.c2::before {
		left: 0.6rem;
		top: -0.5rem;
		width: 1.7rem;
		height: 1.5rem;
	}

	.deco-pavement {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 57%;
		z-index: 0;
		pointer-events: none;
		border-top: 4px solid #c5b69f;
		background-color: #d9cdb9;
		background-image:
			radial-gradient(#c5b79e 1.4px, transparent 1.6px),
			repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.18) 0 2px, transparent 2px 34px),
			repeating-linear-gradient(90deg, rgba(120, 100, 75, 0.12) 0 2px, transparent 2px 46px);
		background-size:
			22px 16px,
			auto,
			auto;
	}

	.deco-van {
		position: absolute;
		left: 1.1rem;
		top: 1rem;
		width: 6.3rem;
		z-index: 1;
		pointer-events: none;
	}

	.van-svg {
		display: block;
		width: 100%;
		height: auto;
		filter: drop-shadow(0 0.2rem 0.25rem rgba(70, 50, 30, 0.2));
	}

	.deco-van.cheer .van-svg {
		animation: van-hop 500ms ease;
	}

	@keyframes van-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-7px) rotate(-3deg);
		}
		65% {
			transform: translateY(-3px) rotate(2deg);
		}
	}

	.iter-B .mail-postcard {
		padding: 0.34rem;
		border-radius: 0.82rem;
		background: repeating-linear-gradient(
			45deg,
			#e2574f 0 0.48rem,
			#fffdf7 0.48rem 0.96rem,
			#3e88c9 0.96rem 1.44rem,
			#fffdf7 1.44rem 1.92rem
		);
		box-shadow: 0 0.55rem 1.15rem rgba(70, 95, 120, 0.3);
		transform: rotate(1.2deg);
	}

	.iter-B .card-inner {
		padding: 0.45rem 0.45rem 0.38rem;
		background: #fffdf7;
		border-radius: 0.52rem;
	}

	.iter-B .card-photo {
		border-radius: 0.4rem;
	}

	.iter-B .card-caption {
		color: #3e6f95;
	}

	.iter-B .mail-box {
		min-height: 10rem;
		padding: 2rem 0.45rem 0.7rem;
		border-radius: 1.55rem 1.55rem 0.55rem 0.55rem;
		border: 2.5px solid #8f2e24;
		background: linear-gradient(180deg, #e65d4e 0%, #d2463a 55%, #b7372d 100%);
		color: #fffaf2;
		box-shadow:
			inset 0 0.35rem 0.5rem rgba(255, 255, 255, 0.28),
			inset 0 -0.4rem 0.6rem rgba(90, 20, 15, 0.25),
			0 0.32rem 0 #8f2e24,
			0 0.55rem 0.9rem rgba(70, 35, 25, 0.22);
	}

	.iter-B .pillar-cap {
		position: absolute;
		left: 50%;
		top: -0.5rem;
		transform: translateX(-50%);
		width: 72%;
		height: 1.05rem;
		border-radius: 999px 999px 0.25rem 0.25rem;
		background: linear-gradient(180deg, #ec6b5c, #c84236);
		border: 2.5px solid #8f2e24;
		box-shadow: inset 0 0.2rem 0.25rem rgba(255, 255, 255, 0.35);
		z-index: 3;
	}

	.iter-B .box-flag {
		top: -0.15rem;
		right: 0.55rem;
		height: 1.7rem;
	}

	.iter-B .box-flag::before {
		background: #5b6b7a;
	}

	.iter-B .box-flag i {
		background: #f4c542;
	}

	.iter-B .box-slot {
		display: block;
		width: 58%;
		height: 0.55rem;
		border-radius: 0.22rem;
		background: #231f1d;
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.14),
			0 0 0 2.5px #f6e7c8;
		margin-bottom: 0.28rem;
		flex: none;
		position: relative;
		z-index: 1;
	}

	.iter-B .box-label {
		flex-direction: column;
		gap: 0.12rem;
		background: #fff7e8;
		color: #4a342e;
		border-radius: 0.55rem;
		padding: 0.25rem 0.5rem;
		border: 1.5px solid #e4cfa9;
		box-shadow: 0 1px 0 rgba(0, 0, 0, 0.18);
		font-size: 0.86rem;
	}

	.iter-B .box-label .sp-emblem {
		width: 1.35rem;
		height: 1.35rem;
	}

	.iter-B .mail-box.over {
		transform: translateY(-4px) scale(1.04);
		background: linear-gradient(180deg, #f07b6a, #da5144);
		box-shadow:
			0 0 0 0.32rem rgba(245, 166, 35, 0.55),
			0 0.55rem 0.9rem rgba(70, 35, 25, 0.25);
	}

	.iter-B .mail-box.shake {
		animation: shake-box 420ms ease;
		background: linear-gradient(180deg, #f2877a, #e05548);
		box-shadow:
			0 0 0 0.32rem rgba(255, 255, 255, 0.75),
			0 0 0 0.48rem #e4574f,
			0 0.45rem 0.8rem rgba(70, 35, 25, 0.25);
	}

	.iter-B .mail-box.shake::after {
		content: '✕';
		position: absolute;
		top: -0.85rem;
		left: 50%;
		transform: translateX(-50%);
		width: 1.6rem;
		height: 1.6rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: #fffdf7;
		color: #d9534f;
		font-weight: 900;
		font-size: 0.9rem;
		box-shadow: 0 0.15rem 0.3rem rgba(0, 0, 0, 0.22);
		z-index: 5;
	}

	.iter-B .mail-box.flying-to {
		border-color: #5aa9e6;
		background: linear-gradient(180deg, #f07b6a, #e15a4d);
		box-shadow:
			0 0 0 0.28rem rgba(90, 169, 230, 0.5),
			0 0.32rem 0 #8f2e24;
	}

	.iter-B .mail-box.filled {
		border-color: #2f6f34;
		background: linear-gradient(180deg, #6cbb62, #3f8f42);
		box-shadow:
			0 0 0 0.32rem rgba(103, 185, 106, 0.42),
			inset 0 0.35rem 0.5rem rgba(255, 255, 255, 0.3),
			0 0.45rem 0.8rem rgba(50, 80, 50, 0.25);
		transform: translateY(-3px);
	}

	.iter-B .sent-note {
		border: 3px solid #fffdf7;
		border-radius: 0.5rem;
		background: #fffdf7;
		color: #3e6f95;
		box-shadow:
			0 0 0 2px #e2574f,
			0 0 0 4px #3e88c9;
	}

	.iter-B .sent-note.landed {
		color: #3f8f42;
		box-shadow:
			0 0 0 2px #4f9f4a,
			0 0 0 4px #dff3dd;
	}

	.iter-B .iter-pips {
		gap: 0.45rem;
	}

	.iter-B .iter-pip {
		width: 1.55rem;
		height: 1.25rem;
		border-radius: 0.25rem;
		border: 1.5px solid #e2574f;
		background: #fffdf7;
		box-shadow: 0 0.12rem 0 rgba(120, 75, 30, 0.18);
		transform: rotate(-3deg);
	}

	.iter-B .iter-pip:nth-child(even) {
		transform: rotate(2.5deg);
	}

	.iter-B .iter-pip::before {
		content: '';
		position: absolute;
		left: 0.28rem;
		right: 0.28rem;
		top: 0.22rem;
		height: 42%;
		background:
			linear-gradient(to bottom right, transparent 46%, #e2574f 47% 53%, transparent 54%),
			linear-gradient(to bottom left, transparent 46%, #e2574f 47% 53%, transparent 54%);
	}

	.iter-B .iter-pip.full {
		background: #e2574f;
		border-color: #b7372d;
	}

	.iter-B .iter-pip.full::before {
		display: none;
	}

	.iter-B.drag-ghost {
		padding: 0.3rem;
		background: repeating-linear-gradient(
			45deg,
			#e2574f 0 0.4rem,
			#fffdf7 0.4rem 0.8rem,
			#3e88c9 0.8rem 1.2rem,
			#fffdf7 1.2rem 1.6rem
		);
	}

	.iter-B.drag-ghost .card-photo {
		border: 3px solid #fffdf7;
		border-radius: 0.3rem;
	}

	.iter-B.flight-card {
		box-shadow:
			0 0 0 0.22rem #fffdf7,
			0 0 0 0.38rem #e2574f,
			0 0 0 0.52rem #3e88c9,
			0 0.7rem 1.3rem rgba(50, 30, 10, 0.3);
	}

	/* ═════════════════════════════════════════════════════════════════════════
	   C — Sorting office conveyor
	   ═════════════════════════════════════════════════════════════════════════ */
	.iter-C.mail-stage {
		background: linear-gradient(180deg, #e8efe2 0%, #f3f0e2 46%, #d9c6a8 46%, #c9b18e 100%);
		border-color: #c9c2a8;
	}

	.iter-C.mail-stage::before {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.28) 0 2px,
			transparent 2px 58px
		);
		opacity: 0.5;
		pointer-events: none;
	}

	.deco-lamp {
		position: absolute;
		left: 1.6rem;
		top: 0;
		width: 4.2rem;
		height: 4.8rem;
		z-index: 0;
		pointer-events: none;
	}

	.deco-lamp::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.16rem;
		height: 1.8rem;
		background: #7a6a55;
		transform: translateX(-50%);
	}

	.deco-lamp::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 1.7rem;
		width: 3.2rem;
		height: 2.1rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #e7c37b, #c18e45);
		clip-path: polygon(32% 0, 68% 0, 100% 100%, 0 100%);
	}

	.deco-clock {
		position: absolute;
		right: 1.4rem;
		top: 1rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		border: 3px solid #8b7a5f;
		background: radial-gradient(circle at 40% 35%, #fffdf7, #f1e7d2);
		box-shadow: 0 0.2rem 0.4rem rgba(70, 50, 25, 0.2);
		z-index: 0;
		pointer-events: none;
	}

	.deco-clock::before,
	.deco-clock::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		background: #4a342e;
		transform-origin: bottom center;
		border-radius: 999px;
	}

	.deco-clock::before {
		width: 0.12rem;
		height: 0.8rem;
		transform: translate(-50%, -100%) rotate(25deg);
	}

	.deco-clock::after {
		width: 0.16rem;
		height: 0.55rem;
		transform: translate(-50%, -100%) rotate(110deg);
	}

	.deco-shelf {
		position: absolute;
		left: 5.8rem;
		top: 1rem;
		width: 7.4rem;
		height: 2rem;
		z-index: 0;
		pointer-events: none;
		display: flex;
		align-items: flex-end;
		gap: 0.25rem;
		padding: 0 0.4rem;
		border-bottom: 0.28rem solid #a98a5f;
	}

	.deco-shelf i {
		display: block;
		border-radius: 0.18rem;
		background: linear-gradient(180deg, #d9b27d, #bb8e58);
		box-shadow: inset 0 0.18rem 0 rgba(255, 255, 255, 0.25);
	}

	.deco-shelf i:nth-child(1) {
		width: 1.5rem;
		height: 1.4rem;
	}

	.deco-shelf i:nth-child(2) {
		width: 2.5rem;
		height: 1.1rem;
	}

	.deco-shelf i:nth-child(3) {
		width: 1.7rem;
		height: 1.65rem;
	}

	.deco-belt {
		position: absolute;
		left: 6%;
		right: 6%;
		bottom: 0.35rem;
		height: 2.55rem;
		border-radius: 999px;
		border: 0.22rem solid #d8b06a;
		background: linear-gradient(180deg, #4f9583 0%, #357567 55%, #2a6054 100%);
		box-shadow:
			inset 0 0.3rem 0.55rem rgba(255, 255, 255, 0.26),
			inset 0 -0.2rem 0.35rem rgba(0, 0, 0, 0.2),
			0 0.35rem 0.6rem rgba(60, 45, 25, 0.22);
		z-index: 0;
		overflow: hidden;
		box-sizing: border-box;
		pointer-events: none;
	}

	.iter-C .mail-desk .deco-belt::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 50%;
		height: 0.38rem;
		transform: translateY(-50%);
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.35) 0 1.1rem,
			transparent 1.1rem 2.2rem
		);
		animation: belt-move 1.2s linear infinite;
		animation-play-state: paused;
	}

	.iter-C .mail-desk .deco-belt::after {
		content: '';
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		top: 50%;
		height: 0.72rem;
		transform: translateY(-50%);
		background: radial-gradient(circle at 0.36rem 50%, #e7c37b 0 0.3rem, transparent 0.35rem) 0 0 /
			2.2rem 100% repeat-x;
		opacity: 0.9;
	}

	.mail-stage.busy .deco-belt::before {
		animation-play-state: running;
	}

	@keyframes belt-move {
		from {
			background-position: 0 0;
		}
		to {
			background-position: 1.1rem 0;
		}
	}

	.iter-C .mail-postcard {
		padding: 0.42rem;
		border-radius: 0.35rem;
		background: linear-gradient(180deg, #f3e5cd, #ead6b6);
		box-shadow:
			0 0.45rem 1rem rgba(70, 50, 25, 0.28),
			0 0 0 1px #cdb68f;
		transform: rotate(-0.9deg);
	}

	.iter-C .card-inner {
		padding: 0.45rem 0.45rem 0.38rem;
		background: #fffdf7;
		border-radius: 0.22rem;
		box-shadow: 0 0 0 1px #d8c6a5;
	}

	.iter-C .card-photo {
		border-radius: 0.22rem;
	}

	.iter-C .card-caption {
		color: #7c6547;
	}

	.card-clip {
		position: absolute;
		left: 50%;
		top: -1.05rem;
		transform: translateX(-50%) rotate(4deg);
		width: 1.4rem;
		height: 1.95rem;
		border-radius: 0.26rem;
		background: linear-gradient(180deg, #e6bc82, #c48e52);
		box-shadow: 0 0.18rem 0.32rem rgba(60, 40, 20, 0.3);
		z-index: 3;
	}

	.card-clip::before {
		content: '';
		position: absolute;
		left: 14%;
		right: 14%;
		top: 38%;
		height: 0.34rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #dfe5ea, #8e99a3);
		box-shadow: 0 0 0 1px #6d7780;
	}

	.card-clip::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 55%;
		width: 2px;
		height: 0.7rem;
		transform: translateX(-50%);
		background: rgba(90, 60, 30, 0.35);
	}

	.iter-C .mail-box {
		min-height: 9.6rem;
		padding: 1.65rem 0.5rem 0.6rem;
		border: 2.5px solid #8a6238;
		border-radius: 0.7rem;
		background: linear-gradient(180deg, #b98650 0%, #9c6b3b 100%);
		box-shadow:
			inset 0 0.45rem 0.7rem rgba(60, 35, 15, 0.35),
			0 0.3rem 0 #7a5530,
			0 0.5rem 0.85rem rgba(60, 45, 25, 0.22);
	}

	.iter-C .mail-box::before {
		content: '';
		position: absolute;
		inset: 0.28rem;
		border-radius: 0.5rem;
		border: 1.5px solid rgba(255, 240, 215, 0.25);
		pointer-events: none;
	}

	.iter-C .box-flag {
		top: 0.45rem;
		right: 0.45rem;
	}

	.iter-C .box-flag::before {
		background: #6a4a2a;
	}

	.iter-C .box-flag i {
		background: #f5c542;
	}

	.iter-C .box-slot {
		display: block;
		width: 76%;
		height: 1.05rem;
		border-radius: 0.35rem;
		background: linear-gradient(180deg, #2f2216, #4a3522);
		border: 2px solid #6f4e2b;
		box-shadow:
			inset 0 0.18rem 0.35rem rgba(0, 0, 0, 0.55),
			0 1px 0 rgba(255, 235, 205, 0.25);
		margin-bottom: 0.25rem;
		flex: none;
		position: relative;
		z-index: 1;
	}

	.iter-C .box-label {
		flex-direction: row;
		gap: 0.28rem;
		background: #f7ecd6;
		color: #4a342e;
		border: 1.5px solid #c9ae84;
		border-radius: 0.42rem;
		padding: 0.22rem 0.45rem;
		font-size: 0.85rem;
		box-shadow: 0 1px 0 rgba(0, 0, 0, 0.18);
	}

	.iter-C .box-label .sp-emblem {
		width: 1.25rem;
		height: 1.25rem;
	}

	.iter-C .mail-box.over {
		transform: translateY(-4px) scale(1.04);
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.3rem rgba(245, 166, 35, 0.5),
			inset 0 0.45rem 0.7rem rgba(60, 35, 15, 0.25),
			0 0.45rem 0.8rem rgba(60, 45, 25, 0.22);
	}

	.iter-C .mail-box.shake {
		animation: shake-box 420ms ease;
		box-shadow:
			0 0 0 0.3rem rgba(228, 87, 79, 0.6),
			0 0.45rem 0.8rem rgba(60, 45, 25, 0.25);
	}

	.iter-C .mail-box.shake::after {
		content: '✕';
		position: absolute;
		top: -0.8rem;
		left: 50%;
		transform: translateX(-50%);
		width: 1.55rem;
		height: 1.55rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: #fffdf7;
		color: #d9534f;
		font-weight: 900;
		font-size: 0.85rem;
		box-shadow: 0 0.15rem 0.3rem rgba(0, 0, 0, 0.22);
		z-index: 5;
	}

	.iter-C .mail-box.flying-to {
		border-color: #5aa9e6;
		box-shadow:
			0 0 0 0.28rem rgba(90, 169, 230, 0.5),
			inset 0 0.45rem 0.7rem rgba(60, 35, 15, 0.25),
			0 0.3rem 0 #7a5530;
	}

	.iter-C .mail-box.filled {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.32rem rgba(103, 185, 106, 0.5),
			inset 0 0.45rem 0.7rem rgba(60, 35, 15, 0.25),
			0 0.3rem 0 #7a5530;
		transform: translateY(-3px);
	}

	.iter-C .mail-box.filled .box-label {
		background: #e8f7e6;
		border-color: #8bc78c;
	}

	.iter-C .sent-note {
		border: 2px dashed #b59162;
		border-radius: 0.3rem;
		background: #f6ead4;
		color: #7c6547;
	}

	.iter-C .sent-note.landed {
		border-color: #4f9f4a;
		background: #eef8ec;
		color: #3f8f42;
	}

	.c-stamp {
		position: absolute;
		top: 0.85rem;
		left: 50%;
		z-index: 7;
		padding: 0.25rem 0.55rem 0.2rem;
		border: 3px double #c0392b;
		border-radius: 0.35rem;
		background: rgba(255, 250, 240, 0.78);
		color: #c0392b;
		font-weight: 900;
		letter-spacing: 0.08em;
		font-size: 0.95rem;
		line-height: 1.1;
		text-transform: uppercase;
		transform: translateX(-50%) rotate(-8deg);
		animation: stamp-thump 320ms ease;
		pointer-events: none;
		white-space: nowrap;
	}

	@keyframes stamp-thump {
		0% {
			opacity: 0.2;
			transform: translateX(-50%) rotate(-8deg) scale(1.45);
		}
		55% {
			opacity: 1;
			transform: translateX(-50%) rotate(-8deg) scale(0.94);
		}
		100% {
			opacity: 1;
			transform: translateX(-50%) rotate(-8deg) scale(1);
		}
	}

	.iter-C .iter-pips {
		gap: 0.45rem;
		padding: 0.28rem 0.5rem;
		border-radius: 999px;
		background: #e6ede5;
		border: 1.5px solid #b8c8b8;
	}

	.iter-C .iter-pip {
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 50%;
		border: 1.5px dashed #8ba596;
		background: #fffdf7;
	}

	.iter-C .iter-pip.full {
		background: #4f9b86;
		border-color: #3b7f6d;
		border-style: solid;
	}

	.iter-C.drag-ghost {
		padding: 0.35rem;
		background: #f1e2c8;
	}

	.iter-C.drag-ghost .card-photo {
		border: 3px solid #fffdf7;
		border-radius: 0.2rem;
	}

	.iter-C.flight-card {
		box-shadow:
			0 0 0 0.26rem #f1e2c8,
			0 0 0 0.4rem #fffdf7,
			0 0.7rem 1.3rem rgba(50, 30, 10, 0.3);
	}

	/* responsive ------------------------------------------------------------- */
	@media (max-width: 920px) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}
		.proto-state {
			position: static;
		}
	}

	@media (max-width: 640px) {
		.proto-tabs {
			grid-template-columns: minmax(0, 1fr);
		}
		.proto-banner {
			padding: 0.95rem 1rem;
		}
		.proto-banner h1 {
			font-size: 1.4rem;
		}
		.proto-play-card {
			padding: 0.95rem 0.8rem 0.85rem;
		}
		.proto-title {
			font-size: 1.55rem;
		}
		.mail-stage {
			padding: 0.85rem 0.6rem 0.8rem;
		}
		.mail-desk {
			min-height: 15.6rem;
			margin-bottom: 0.55rem;
		}
		.mail-postcard {
			width: min(13.5rem, 86%);
		}
		.mailboxes {
			gap: 0.55rem;
		}
		.mailboxes.cols-3,
		.mailboxes.cols-4 {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.mail-box {
			min-height: 7.8rem;
			padding: 1.35rem 0.3rem 0.5rem;
		}
		.box-label {
			font-size: 0.82rem;
		}
		.box-label .sp-emblem {
			width: 1.3rem;
			height: 1.3rem;
		}
		.deco-plant,
		.deco-mug,
		.deco-scale,
		.deco-sunbeam,
		.deco-glow,
		.deco-cloud,
		.deco-lamp,
		.deco-clock,
		.deco-shelf {
			display: none;
		}
		.iter-A .mail-desk::before {
			width: 96%;
		}
		.iter-A .mail-box {
			min-height: 7.9rem;
			padding: 1.4rem 0.35rem 0.5rem;
		}
		.iter-B .mail-desk {
			min-height: 18.4rem;
			padding-top: 2.2rem;
		}
		.deco-van {
			left: 0.6rem;
			top: 0.55rem;
			width: 4.4rem;
		}
		.iter-B .mail-box {
			min-height: 8.5rem;
			padding: 1.75rem 0.35rem 0.55rem;
		}
		.iter-B .box-label {
			font-size: 0.78rem;
			padding: 0.2rem 0.35rem;
		}
		.iter-B .box-label .sp-emblem {
			width: 1.15rem;
			height: 1.15rem;
		}
		.iter-C .mail-box {
			min-height: 8.4rem;
			padding: 1.4rem 0.35rem 0.5rem;
		}
		.iter-C .box-label {
			font-size: 0.76rem;
			padding: 0.18rem 0.3rem;
			gap: 0.2rem;
		}
		.iter-C .box-label .sp-emblem {
			width: 1.08rem;
			height: 1.08rem;
		}
		.iter-C .mail-desk .deco-belt {
			height: 2.25rem;
		}
		.c-stamp {
			top: 0.45rem;
			font-size: 0.72rem;
			padding: 0.15rem 0.35rem;
			border-width: 2px;
		}
		.done-scene {
			width: 4.5rem;
			font-size: 0.72rem;
		}
		.done-scene-photo {
			width: 4rem;
			height: 4rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.mail-postcard,
		.mail-box,
		.box-flag i,
		.iter-pip {
			transition: none;
		}
		.sp-spark,
		.mail-box.shake,
		.mail-postcard.shake,
		.flight-card,
		.c-stamp,
		.deco-van.cheer .van-svg,
		.deco-mug .steam,
		.iter-C .mail-desk .deco-belt::before {
			animation: none;
		}
		.sp-sparks,
		.flight-card {
			display: none;
		}
	}
</style>
