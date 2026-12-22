/**
 * Applies the persisted audio volume settings to the sound engine and TTS
 * voice. Kept apart from `settings.ts` so the storage/clamping helpers stay
 * pure and unit-testable without Web Audio.
 */
import type { KeyValueStorage } from './progress.js';
import {
	DEFAULT_AUDIO_SETTINGS,
	clampVolume,
	loadAudioSettings,
	saveAudioSettings,
	type AudioSettings
} from './settings.js';
import { getSound } from './sound.js';
import { setTtsVolume } from './tts.js';

/** Pushes 0–100 % volumes to music, sound effects and TTS (0–1 multipliers). */
export function applyAudioSettings(settings: AudioSettings): void {
	const safe: AudioSettings = {
		music: clampVolume(settings.music),
		sfx: clampVolume(settings.sfx),
		tts: clampVolume(settings.tts)
	};
	const sound = getSound();
	sound.setMusicVolume(safe.music / 100);
	sound.setSfxVolume(safe.sfx / 100);
	setTtsVolume(safe.tts / 100);
}

/** Reads the saved settings and applies them; returns the values applied. */
export function loadAndApplyAudioSettings(storage?: KeyValueStorage | null): AudioSettings {
	const settings = loadAudioSettings(storage);
	applyAudioSettings(settings);
	return settings;
}

export { DEFAULT_AUDIO_SETTINGS, clampVolume, saveAudioSettings, type AudioSettings };
