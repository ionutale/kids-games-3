/**
 * Web read-aloud voice (Text-to-Speech) via the browser's SpeechSynthesis API.
 *
 * The TTS volume setting (0–1, from the settings page's 0–100 % slider)
 * scales every spoken line. When the browser has no speech engine the calls
 * are quiet no-ops and `ttsSupported()` reports false.
 */

const LOCALE_TAG: Record<string, string> = {
	it: 'it-IT',
	ro: 'ro-RO',
	en: 'en-US',
	de: 'de-DE'
};

let ttsVolume = 1;

export function clampTtsVolume(volume: number): number {
	if (!Number.isFinite(volume)) return 1;
	return Math.min(1, Math.max(0, volume));
}

export function setTtsVolume(volume: number): void {
	ttsVolume = clampTtsVolume(volume);
}

export function getTtsVolume(): number {
	return ttsVolume;
}

/** BCP-47 tag for a Lumi locale (defaults to English). */
export function ttsLocaleTag(locale: string): string {
	return LOCALE_TAG[locale] ?? LOCALE_TAG.en;
}

export function ttsSupported(): boolean {
	return (
		typeof window !== 'undefined' &&
		'speechSynthesis' in window &&
		typeof SpeechSynthesisUtterance !== 'undefined'
	);
}

export function stopSpeaking(): void {
	if (!ttsSupported()) return;
	try {
		window.speechSynthesis.cancel();
	} catch {
		/* nothing to stop */
	}
}

/**
 * Speaks one line at the current TTS volume. Returns true when an utterance
 * was queued (the engine may still be silent if the OS voice is missing).
 */
export function speak(text: string, locale: string): boolean {
	if (!text.trim() || ttsVolume <= 0 || !ttsSupported()) return false;
	try {
		const synth = window.speechSynthesis;
		synth.cancel();
		const utterance = new SpeechSynthesisUtterance(text);
		utterance.lang = ttsLocaleTag(locale);
		utterance.rate = 0.92;
		utterance.pitch = 1;
		utterance.volume = ttsVolume;
		synth.speak(utterance);
		return true;
	} catch {
		return false;
	}
}
