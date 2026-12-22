<script lang="ts">
	/**
	 * Grown-ups settings: three volume sliders (music, sound effects, TTS
	 * voice). Values are 0–100 %, persisted in localStorage and applied live to
	 * the Web Audio engine and the read-aloud voice.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		applyAudioSettings,
		clampVolume,
		loadAndApplyAudioSettings,
		saveAudioSettings,
		type AudioSettings
	} from '#lib/audio-prefs.js';
	import { playSfx } from '#lib/sound.js';
	import { speak, stopSpeaking } from '#lib/tts.js';

	type VolumeKind = keyof AudioSettings;

	let music = $state(100);
	let sfx = $state(100);
	let tts = $state(100);
	let ready = $state(false);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const homeHref = $derived(localizeHref('/', { locale }));

	onMount(() => {
		const saved = loadAndApplyAudioSettings(localStorage);
		music = saved.music;
		sfx = saved.sfx;
		tts = saved.tts;
		ready = true;
	});

	onDestroy(() => {
		stopSpeaking();
	});

	function current(): AudioSettings {
		return { music: clampVolume(music), sfx: clampVolume(sfx), tts: clampVolume(tts) };
	}

	function update(kind: VolumeKind, raw: string): void {
		const value = clampVolume(Number(raw));
		if (kind === 'music') music = value;
		else if (kind === 'sfx') sfx = value;
		else tts = value;
		const next = current();
		applyAudioSettings(next);
		if (ready) saveAudioSettings(next, localStorage);
	}

	function previewSfx(): void {
		applyAudioSettings(current());
		playSfx('correct');
	}

	function previewVoice(): void {
		const next = current();
		applyAudioSettings(next);
		stopSpeaking();
		if (next.tts > 0) speak(m.settings_tts_sample(), locale);
	}
</script>

<svelte:head>
	<title>Lumi — {m.settings_title()}</title>
</svelte:head>

<a class="btn back-link" href={homeHref}>← Lumi</a>

<div class="card settings-card">
	<div class="settings-head">
		<span class="settings-badge" aria-hidden="true">
			<svg viewBox="0 0 24 24" width="26" height="26">
				<path
					d="M12,8.6 A3.4,3.4 0 1,0 12,15.4 A3.4,3.4 0 1,0 12,8.6 Z"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
				/>
				<path
					d="M12,3 v2.2 M12,18.8 V21 M3,12 h2.2 M18.8,12 H21 M5.6,5.6 l1.6,1.6 M16.8,16.8 l1.6,1.6 M18.4,5.6 l-1.6,1.6 M7.2,16.8 l-1.6,1.6"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
				/>
			</svg>
		</span>
		<h1>{m.settings_title()}</h1>
	</div>

	<div class="vol-list">
		<!-- Music -->
		<div class="vol-row" data-kind="music" style={`--fill:${music}%`}>
			<div class="vol-head">
				<span class="vol-glyph" aria-hidden="true">
					<svg viewBox="0 0 24 24" width="22" height="22">
						<path
							d="M9,17.5 V6.5 L19,4.5 V15.5"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linejoin="round"
							stroke-linecap="round"
						/>
						<ellipse cx="6.6" cy="17.6" rx="2.6" ry="2.2" fill="currentColor" />
						<ellipse cx="16.6" cy="15.6" rx="2.6" ry="2.2" fill="currentColor" />
					</svg>
				</span>
				<label class="vol-label" for="vol-music">{m.settings_music()}</label>
				<output class="vol-value" for="vol-music">{music}%</output>
			</div>
			<input
				id="vol-music"
				class="vol-range"
				type="range"
				min="0"
				max="100"
				step="1"
				value={music}
				aria-valuetext={`${music}%`}
				oninput={(event) => update('music', event.currentTarget.value)}
			/>
		</div>

		<!-- Sound effects -->
		<div class="vol-row" data-kind="sfx" style={`--fill:${sfx}%`}>
			<div class="vol-head">
				<span class="vol-glyph" aria-hidden="true">
					<svg viewBox="0 0 24 24" width="22" height="22">
						<path
							d="M4,9.5 v5 h3.4 L12,18.5 V5.5 L7.4,9.5 Z"
							fill="currentColor"
							stroke="currentColor"
							stroke-width="1.6"
							stroke-linejoin="round"
						/>
						<path
							d="M15.2,8.6 a4.6,4.6 0 0,1 0,6.8 M17.8,6 a8.2,8.2 0 0,1 0,12"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
						/>
					</svg>
				</span>
				<label class="vol-label" for="vol-sfx">{m.settings_sfx()}</label>
				<output class="vol-value" for="vol-sfx">{sfx}%</output>
			</div>
			<input
				id="vol-sfx"
				class="vol-range"
				type="range"
				min="0"
				max="100"
				step="1"
				value={sfx}
				aria-valuetext={`${sfx}%`}
				oninput={(event) => update('sfx', event.currentTarget.value)}
				onchange={previewSfx}
			/>
		</div>

		<!-- TTS voice -->
		<div class="vol-row" data-kind="tts" style={`--fill:${tts}%`}>
			<div class="vol-head">
				<span class="vol-glyph" aria-hidden="true">
					<svg viewBox="0 0 24 24" width="22" height="22">
						<path
							d="M4,5.5 h16 a1.5,1.5 0 0,1 1.5,1.5 v8 a1.5,1.5 0 0,1 -1.5,1.5 h-7.2 L8.2,19.8 v-3.3 H4 A1.5,1.5 0 0,1 2.5,15 V7 A1.5,1.5 0 0,1 4,5.5 Z"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linejoin="round"
						/>
						<circle cx="8" cy="11" r="1.3" fill="currentColor" />
						<circle cx="12" cy="11" r="1.3" fill="currentColor" />
						<circle cx="16" cy="11" r="1.3" fill="currentColor" />
					</svg>
				</span>
				<label class="vol-label" for="vol-tts">{m.settings_tts()}</label>
				<output class="vol-value" for="vol-tts">{tts}%</output>
				<button
					class="vol-test"
					type="button"
					onclick={previewVoice}
					aria-label={m.settings_tts_test()}
					title={m.settings_tts_test()}
				>
					<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
						<path
							d="M8,5.5 L18,12 L8,18.5 Z"
							fill="currentColor"
							stroke="currentColor"
							stroke-width="1.6"
							stroke-linejoin="round"
						/>
					</svg>
				</button>
			</div>
			<input
				id="vol-tts"
				class="vol-range"
				type="range"
				min="0"
				max="100"
				step="1"
				value={tts}
				aria-valuetext={`${tts}%`}
				oninput={(event) => update('tts', event.currentTarget.value)}
				onchange={previewVoice}
			/>
		</div>
	</div>
</div>

<style>
	.settings-card {
		max-width: 34rem;
		margin: 0 auto;
		padding: 1.35rem 1.3rem 1.5rem;
	}
	.settings-head {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin: 0 0 1.1rem;
	}
	.settings-badge {
		display: grid;
		place-items: center;
		flex: none;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 1rem;
		background: #fff3dd;
		color: #9a6414;
		border: 2px solid #f4d8a6;
	}
	.settings-head h1 {
		margin: 0;
		font-size: 2rem;
		line-height: 1.1;
		font-weight: 800;
		color: var(--ink);
	}

	.vol-list {
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
	}
	.vol-row {
		padding: 0.85rem 0.95rem 0.75rem;
		border-radius: 1.35rem;
		background: #fffaf0;
		border: 2px solid var(--line);
	}
	.vol-head {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin-bottom: 0.35rem;
	}
	.vol-glyph {
		display: grid;
		place-items: center;
		flex: none;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 0.8rem;
		background: var(--card);
		border: 2px solid var(--line);
		color: #8a5a15;
	}
	.vol-label {
		flex: 1 1 auto;
		font-size: 1.2rem;
		font-weight: 800;
		color: var(--ink);
	}
	.vol-value {
		flex: none;
		min-width: 3.2rem;
		text-align: right;
		font-size: 1.05rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--ink-soft);
	}
	.vol-test {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		padding: 0;
		border-radius: 50%;
		border: 2px solid #f4d8a6;
		background: #ffe9c4;
		color: #8a5a15;
		cursor: pointer;
		box-shadow: 0 0.2rem 0 #e6c185;
	}
	.vol-test:hover {
		background: #ffe0aa;
	}

	.vol-range {
		-webkit-appearance: none;
		appearance: none;
		display: block;
		width: 100%;
		height: 3rem;
		margin: 0;
		padding: 0;
		background: transparent;
		cursor: pointer;
		touch-action: pan-y;
	}
	.vol-range:focus-visible {
		outline: 4px solid var(--sky);
		outline-offset: 2px;
		border-radius: 999px;
	}
	.vol-range::-webkit-slider-runnable-track {
		height: 0.9rem;
		border-radius: 999px;
		border: 2px solid var(--line);
		background: linear-gradient(
			90deg,
			var(--honey) 0 var(--fill, 100%),
			#ead9bd var(--fill, 100%) 100%
		);
	}
	.vol-range::-webkit-slider-thumb {
		-webkit-appearance: none;
		appearance: none;
		width: 2rem;
		height: 2rem;
		margin-top: -0.75rem;
		border-radius: 50%;
		border: 3px solid var(--honey);
		background: #fffdf7;
		box-shadow: 0 0.2rem 0.5rem rgba(122, 84, 52, 0.28);
	}
	.vol-range::-moz-range-track {
		height: 0.9rem;
		border-radius: 999px;
		border: 2px solid var(--line);
		background: #ead9bd;
	}
	.vol-range::-moz-range-progress {
		height: 0.9rem;
		border-radius: 999px;
		background: var(--honey);
	}
	.vol-range::-moz-range-thumb {
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 50%;
		border: 3px solid var(--honey);
		background: #fffdf7;
		box-shadow: 0 0.2rem 0.5rem rgba(122, 84, 52, 0.28);
	}

	@media (max-width: 26rem) {
		.settings-card {
			padding: 1.1rem 0.9rem 1.2rem;
		}
		.settings-head h1 {
			font-size: 1.7rem;
		}
		.vol-row {
			padding: 0.7rem 0.75rem 0.6rem;
		}
		.vol-label {
			font-size: 1.05rem;
		}
		.vol-glyph {
			width: 2.1rem;
			height: 2.1rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.vol-test {
			transition: none;
		}
	}
</style>
