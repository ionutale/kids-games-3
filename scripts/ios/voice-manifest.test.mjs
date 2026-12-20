import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildVoiceManifest } from './content.mjs';
import {
	VOICE_DIR,
	resolveVoiceManifest,
	validateVoiceManifest,
	voiceFilePath
} from './voice-manifest.mjs';

test('voice file paths are stable, content-addressed and locale-scoped', () => {
	const first = voiceFilePath('it', 'Quante mele?');
	const again = voiceFilePath('it', 'Quante mele?');
	const otherText = voiceFilePath('it', 'Tocca il numero giusto.');
	const otherLocale = voiceFilePath('ro', 'Quante mele?');

	assert.equal(first, again, 'same text resolves to the same clip');
	assert.match(first, /^Voice\/it\/[0-9a-f]{16}\.m4a$/);
	assert.notEqual(first, otherText, 'different text gets a different clip');
	assert.match(otherLocale, /^Voice\/ro\//);
	assert.equal(VOICE_DIR, 'Voice');
});

test('resolveVoiceManifest adds a file to every entry and keeps key/text/order', () => {
	const source = {
		schemaVersion: 1,
		entries: [
			{ key: 'a', locale: 'it', text: 'Ciao' },
			{ key: 'b', locale: 'it', text: 'Ciao' },
			{ key: 'a', locale: 'ro', text: 'Bună' }
		]
	};

	const resolved = resolveVoiceManifest(source);
	assert.deepEqual(
		resolved.entries.map(({ key, locale, text }) => ({ key, locale, text })),
		source.entries
	);
	assert.deepEqual(
		resolved.entries.map((entry) => entry.file),
		[voiceFilePath('it', 'Ciao'), voiceFilePath('it', 'Ciao'), voiceFilePath('ro', 'Bună')]
	);
	assert.equal(resolved.entries[0].file, resolved.entries[1].file, 'identical text shares a clip');
});

test('resolveVoiceManifest is idempotent when the manifest already has files', () => {
	const resolved = resolveVoiceManifest({
		schemaVersion: 1,
		entries: [{ key: 'a', locale: 'en', text: 'Hello', file: 'stale/path.m4a' }]
	});
	assert.equal(resolved.entries[0].file, voiceFilePath('en', 'Hello'));
});

test('validateVoiceManifest accepts a complete four-locale manifest', () => {
	const source = {
		schemaVersion: 1,
		entries: ['it', 'ro', 'en', 'de'].map((locale) => ({
			key: 'ui.correctTap',
			locale,
			text: 'Hai indovinato!'
		}))
	};

	assert.doesNotThrow(() => validateVoiceManifest(resolveVoiceManifest(source)));
});

test('validateVoiceManifest rejects a key that is missing a locale', () => {
	const manifest = resolveVoiceManifest({
		schemaVersion: 1,
		entries: ['it', 'ro', 'en'].map((locale) => ({ key: 'a', locale, text: 'x' }))
	});

	assert.throws(() => validateVoiceManifest(manifest), /"a" has 3 locales/);
});

test('validateVoiceManifest rejects duplicate keys, bad folders and collisions', () => {
	const duplicate = resolveVoiceManifest({
		schemaVersion: 1,
		entries: ['it', 'ro', 'en', 'de', 'it'].map((locale) => ({ key: 'a', locale, text: 'x' }))
	});
	assert.throws(() => validateVoiceManifest(duplicate), /duplicate "a" for "it"/);

	const badFolder = resolveVoiceManifest({
		schemaVersion: 1,
		entries: ['it', 'ro', 'en', 'de'].map((locale) => ({ key: 'a', locale, text: 'x' }))
	});
	badFolder.entries[0].file = 'Voice/ro/deadbeefdeadbeef.m4a';
	assert.throws(() => validateVoiceManifest(badFolder), /folder/);

	const collision = resolveVoiceManifest({
		schemaVersion: 1,
		entries: ['it', 'ro', 'en', 'de'].map((locale) => ({ key: 'a', locale, text: 'x' }))
	});
	collision.entries[1].file = collision.entries[0].file;
	assert.throws(() => validateVoiceManifest(collision), /collision|folder/);
});

test('the generated voice manifest covers all four locales with one clip each', () => {
	const manifest = buildVoiceManifest();
	assert.equal(manifest.schemaVersion, 1);
	assert.equal(manifest.entries.length, 24_252);

	const keyLocales = new Map();
	const perLocale = new Map();
	for (const entry of manifest.entries) {
		assert.match(entry.file, /^Voice\/(it|ro|en|de)\/[0-9a-f]{16}\.m4a$/);
		assert.equal(entry.file.split('/')[1], entry.locale, `${entry.key}: ${entry.locale} folder`);
		assert.ok(entry.text.trim().length > 0, `${entry.key}: text`);

		if (!keyLocales.has(entry.key)) keyLocales.set(entry.key, new Set());
		keyLocales.get(entry.key).add(entry.locale);
		perLocale.set(entry.locale, (perLocale.get(entry.locale) ?? 0) + 1);
	}

	assert.equal(keyLocales.size, 6_063);
	for (const [key, locales] of keyLocales) {
		assert.deepEqual([...locales].sort(), ['de', 'en', 'it', 'ro'], `${key}: locales`);
	}
	assert.deepEqual(Object.fromEntries(perLocale), { it: 6_063, ro: 6_063, en: 6_063, de: 6_063 });

	assert.doesNotThrow(() => validateVoiceManifest(manifest));
});
