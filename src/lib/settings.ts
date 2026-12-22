/**
 * Audio volume preferences (0–100 %) for music, sound effects and the TTS
 * voice. Stored separately from progress and mute; malformed or missing values
 * fall back to full volume so the app never gets stuck silent.
 */
import type { KeyValueStorage } from './progress.js';

export const AUDIO_SETTINGS_KEY = 'lumi-audio';
export const VOLUME_MIN = 0;
export const VOLUME_MAX = 100;

export interface AudioSettings {
	music: number;
	sfx: number;
	tts: number;
}

export const DEFAULT_AUDIO_SETTINGS: Readonly<AudioSettings> = Object.freeze({
	music: 100,
	sfx: 100,
	tts: 100
});

/** Rounds a finite volume to a whole percent and clamps it to 0..100. */
export function clampVolume(value: number): number {
	if (!Number.isFinite(value)) return VOLUME_MAX;
	return Math.min(VOLUME_MAX, Math.max(VOLUME_MIN, Math.round(value)));
}

function volumeOr(value: unknown, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) ? clampVolume(value) : fallback;
}

export function loadAudioSettings(storage?: KeyValueStorage | null): AudioSettings {
	const defaults = { ...DEFAULT_AUDIO_SETTINGS };
	if (!storage) return defaults;
	try {
		const raw = storage.getItem(AUDIO_SETTINGS_KEY);
		if (!raw) return defaults;
		const parsed: unknown = JSON.parse(raw);
		if (!parsed || typeof parsed !== 'object') return defaults;
		const record = parsed as Record<string, unknown>;
		return {
			music: volumeOr(record.music, defaults.music),
			sfx: volumeOr(record.sfx, defaults.sfx),
			tts: volumeOr(record.tts, defaults.tts)
		};
	} catch {
		return defaults;
	}
}

export function saveAudioSettings(settings: AudioSettings, storage: KeyValueStorage): void {
	const safe: AudioSettings = {
		music: clampVolume(settings.music),
		sfx: clampVolume(settings.sfx),
		tts: clampVolume(settings.tts)
	};
	try {
		storage.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(safe));
	} catch {
		/* private mode / storage full: keep the in-memory values for this session */
	}
}
