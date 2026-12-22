import { afterEach, describe, expect, test } from 'vitest';
import {
	clampTtsVolume,
	getTtsVolume,
	setTtsVolume,
	speak,
	stopSpeaking,
	ttsLocaleTag,
	ttsSupported
} from './tts';

afterEach(() => setTtsVolume(1));

describe('tts helpers', () => {
	test('maps Lumi locales to BCP-47 language tags', () => {
		expect(ttsLocaleTag('it')).toBe('it-IT');
		expect(ttsLocaleTag('ro')).toBe('ro-RO');
		expect(ttsLocaleTag('en')).toBe('en-US');
		expect(ttsLocaleTag('de')).toBe('de-DE');
		expect(ttsLocaleTag('fr')).toBe('en-US');
	});

	test('clamps the TTS volume multiplier to 0..1', () => {
		expect(clampTtsVolume(-0.5)).toBe(0);
		expect(clampTtsVolume(0)).toBe(0);
		expect(clampTtsVolume(0.42)).toBe(0.42);
		expect(clampTtsVolume(3)).toBe(1);
		expect(clampTtsVolume(Number.NaN)).toBe(1);
		setTtsVolume(0.25);
		expect(getTtsVolume()).toBe(0.25);
		setTtsVolume(9);
		expect(getTtsVolume()).toBe(1);
	});

	test('is a quiet no-op without a speech engine', () => {
		expect(ttsSupported()).toBe(false);
		expect(() => stopSpeaking()).not.toThrow();
		expect(speak('Ciao!', 'it')).toBe(false);
		setTtsVolume(0);
		expect(speak('Ciao!', 'it')).toBe(false);
	});
});
