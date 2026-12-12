import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

import { LOCALE_VOICES, MACOS_VOICES, VOICE_STYLE } from './voice.mjs';
import { VOICE_DIR, voicePathFor } from './voice-manifest.mjs';

test('every locale has one calm female voice, with MOSS for Romanian', () => {
	assert.deepEqual(Object.keys(LOCALE_VOICES), ['it', 'ro', 'en', 'de']);
	for (const [locale, config] of Object.entries(LOCALE_VOICES)) {
		assert.ok(config.voice, `${locale}: voice`);
		assert.ok(config.language, `${locale}: language`);
		assert.match(config.instruct, /calm adult female narrator, slow and clear/);
		assert.ok(config.instruct.includes(config.language), `${locale}: language in style`);
	}
	assert.equal(LOCALE_VOICES.ro.voice, 'Doina');
	assert.equal(LOCALE_VOICES.ro.language, 'Romanian');
	assert.equal(LOCALE_VOICES.it.voice, 'serena');
	assert.match(VOICE_STYLE, /slow and clear/);

	assert.equal(MACOS_VOICES.ro.voice, 'Ioana');
	assert.ok(MACOS_VOICES.ro.rate < 180, 'the fallback speaks slowly');
});

test('clips are written under the bundled Voice folder', () => {
	const file = voicePathFor(`${VOICE_DIR}/de/0123456789abcdef.m4a`);
	assert.ok(file.endsWith(path.join('ios/Lumi/Resources/Audio', 'Voice/de/0123456789abcdef.m4a')));
});
