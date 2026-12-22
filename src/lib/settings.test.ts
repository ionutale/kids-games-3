import { describe, expect, test } from 'vitest';
import {
	AUDIO_SETTINGS_KEY,
	DEFAULT_AUDIO_SETTINGS,
	clampVolume,
	loadAudioSettings,
	saveAudioSettings
} from './settings';
import type { KeyValueStorage } from './progress';

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage {
	const data = { ...initial };
	return {
		getItem: (key) => (key in data ? data[key] : null),
		setItem: (key, value) => {
			data[key] = value;
		}
	};
}

describe('audio settings', () => {
	test('defaults to full volume for music, sound effects and voice', () => {
		expect(DEFAULT_AUDIO_SETTINGS).toEqual({ music: 100, sfx: 100, tts: 100 });
		expect(loadAudioSettings(memoryStorage())).toEqual({ music: 100, sfx: 100, tts: 100 });
		expect(loadAudioSettings(null)).toEqual({ music: 100, sfx: 100, tts: 100 });
	});

	test('clampVolume rounds and limits to 0..100', () => {
		expect(clampVolume(-12)).toBe(0);
		expect(clampVolume(0)).toBe(0);
		expect(clampVolume(42.6)).toBe(43);
		expect(clampVolume(100)).toBe(100);
		expect(clampVolume(140)).toBe(100);
		expect(clampVolume(Number.NaN)).toBe(100);
	});

	test('saves and reloads one volume object under its own key', () => {
		const storage = memoryStorage();
		saveAudioSettings({ music: 30, sfx: 75, tts: 0 }, storage);
		expect(JSON.parse(storage.getItem(AUDIO_SETTINGS_KEY) ?? '{}')).toEqual({
			music: 30,
			sfx: 75,
			tts: 0
		});
		expect(loadAudioSettings(storage)).toEqual({ music: 30, sfx: 75, tts: 0 });
		// Saving clamps out-of-range values.
		saveAudioSettings({ music: 180, sfx: -4, tts: 50.4 }, storage);
		expect(loadAudioSettings(storage)).toEqual({ music: 100, sfx: 0, tts: 50 });
	});

	test('malformed stored values fall back to full volume per field', () => {
		expect(loadAudioSettings(memoryStorage({ [AUDIO_SETTINGS_KEY]: 'not json' }))).toEqual({
			music: 100,
			sfx: 100,
			tts: 100
		});
		expect(
			loadAudioSettings(memoryStorage({ [AUDIO_SETTINGS_KEY]: JSON.stringify({ music: 'loud' }) }))
		).toEqual({ music: 100, sfx: 100, tts: 100 });
		expect(
			loadAudioSettings(
				memoryStorage({ [AUDIO_SETTINGS_KEY]: JSON.stringify({ music: 20, sfx: null, tts: 60 }) })
			)
		).toEqual({ music: 20, sfx: 100, tts: 60 });
	});

	test('a failing storage never throws', () => {
		const broken: KeyValueStorage = {
			getItem: () => {
				throw new Error('nope');
			},
			setItem: () => {
				throw new Error('nope');
			}
		};
		expect(loadAudioSettings(broken)).toEqual({ music: 100, sfx: 100, tts: 100 });
		expect(() => saveAudioSettings({ music: 10, sfx: 20, tts: 30 }, broken)).not.toThrow();
	});
});
