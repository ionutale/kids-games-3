import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SUPPORTED_LOCALES } from './round-utils.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const CONTENT_DIR = path.join(ROOT, 'ios/Generated/Content');
export const VOICE_PATH = path.join(CONTENT_DIR, 'voice.json');
export const VOICE_DIR = 'Voice';
export const SCHEMA_VERSION = 1;

/**
 * The app ships one m4a per distinct line, addressed by a hash of its text.
 * The name is stable across runs and manifest reorderings, and identical text
 * inside a locale deliberately resolves to the same clip so the generator
 * speaks it once. The `file` is relative to the app bundle's resource root.
 */
export function voiceFilePath(locale, text) {
	if (!SUPPORTED_LOCALES.includes(locale)) {
		throw new Error(
			`Unsupported voice locale '${locale}' (expected ${SUPPORTED_LOCALES.join(', ')})`
		);
	}
	if (typeof text !== 'string' || text.trim().length === 0) {
		throw new Error(`Voice text for '${locale}' must not be empty`);
	}
	const hash = crypto.createHash('sha1').update(text, 'utf8').digest('hex').slice(0, 16);
	return `${VOICE_DIR}/${locale}/${hash}.m4a`;
}

/**
 * Adds `file` to every entry without touching its key, locale, text or order.
 * Recomputes stale paths, so the manifest is the single source of truth for
 * what the generator writes and the player reads.
 */
export function resolveVoiceManifest(manifest) {
	if (!manifest || typeof manifest !== 'object' || !Array.isArray(manifest.entries)) {
		throw new Error('voice manifest must be an object with an entries array');
	}
	if (manifest.schemaVersion !== SCHEMA_VERSION) {
		throw new Error(
			`unsupported voice schemaVersion ${manifest.schemaVersion}; expected ${SCHEMA_VERSION}`
		);
	}

	const entries = manifest.entries.map((entry) => {
		if (!entry || typeof entry !== 'object') {
			throw new Error('voice manifest entries must be objects');
		}
		const { key, locale, text } = entry;
		if (typeof key !== 'string' || key.trim().length === 0) {
			throw new Error('voice entry is missing its key');
		}
		if (!SUPPORTED_LOCALES.includes(locale)) {
			throw new Error(`voice entry '${key}' has unsupported locale '${locale}'`);
		}
		return { ...entry, file: voiceFilePath(locale, text) };
	});

	return { schemaVersion: SCHEMA_VERSION, entries };
}

/**
 * Checks the four-language contract: every key exists exactly once per
 * supported locale, every file path is in its locale folder, and two different
 * texts never collide on one clip.
 */
export function validateVoiceManifest(manifest) {
	if (!manifest || manifest.schemaVersion !== SCHEMA_VERSION) {
		throw new Error(`voice manifest schemaVersion must be ${SCHEMA_VERSION}`);
	}
	if (!Array.isArray(manifest.entries) || manifest.entries.length === 0) {
		throw new Error('voice manifest has no entries');
	}

	const localesByKey = new Map();
	const textsByFile = new Map();
	const expectedLocales = [...SUPPORTED_LOCALES].sort();

	for (const entry of manifest.entries) {
		const { key, locale, text, file } = entry;
		if (typeof key !== 'string' || key.trim().length === 0) {
			throw new Error('voice entry is missing its key');
		}
		if (!SUPPORTED_LOCALES.includes(locale)) {
			throw new Error(`voice entry '${key}' has unsupported locale '${locale}'`);
		}
		if (typeof text !== 'string' || text.trim().length === 0) {
			throw new Error(`voice entry '${key}' for '${locale}' has no text`);
		}
		if (typeof file !== 'string' || !/^Voice\/[a-z]{2}\/[0-9a-f]{16}\.m4a$/.test(file)) {
			throw new Error(`voice entry '${key}' for '${locale}' has an invalid file '${file}'`);
		}
		if (file.split('/')[1] !== locale) {
			throw new Error(`voice entry '${key}' stores '${file}' in the wrong locale folder`);
		}

		if (!localesByKey.has(key)) localesByKey.set(key, new Set());
		if (localesByKey.get(key).has(locale)) {
			throw new Error(`voice manifest has a duplicate "${key}" for "${locale}"`);
		}
		localesByKey.get(key).add(locale);

		const previous = textsByFile.get(file);
		if (previous !== undefined && previous !== text) {
			throw new Error(`voice clip collision at '${file}': '${previous}' vs '${text}'`);
		}
		textsByFile.set(file, text);
	}

	for (const [key, locales] of localesByKey) {
		if (locales.size !== SUPPORTED_LOCALES.length) {
			throw new Error(
				`voice key "${key}" has ${locales.size} locales; expected ${SUPPORTED_LOCALES.length}`
			);
		}
		const sorted = [...locales].sort();
		if (sorted.join(',') !== expectedLocales.join(',')) {
			throw new Error(`voice key "${key}" is missing a locale: ${sorted.join(', ')}`);
		}
	}

	return manifest;
}

/** One synthesis job per distinct (locale, text). Stable locale/hash order. */
export function uniqueVoiceClips(manifest) {
	const clips = new Map();
	for (const entry of manifest.entries) {
		const id = `${entry.locale}\u0000${entry.text}`;
		if (!clips.has(id)) {
			clips.set(id, { locale: entry.locale, text: entry.text, file: entry.file });
		}
	}
	return [...clips.values()].sort(
		(a, b) =>
			SUPPORTED_LOCALES.indexOf(a.locale) - SUPPORTED_LOCALES.indexOf(b.locale) ||
			a.file.localeCompare(b.file)
	);
}

export function voicePathFor(file) {
	return path.join(ROOT, 'ios/Lumi/Resources/Audio', file);
}

export function readVoiceManifest(file = VOICE_PATH) {
	return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function writeVoiceManifest(manifest, file = VOICE_PATH) {
	const resolved = resolveVoiceManifest(manifest);
	validateVoiceManifest(resolved);
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, `${JSON.stringify(resolved, null, 2)}\n`);
	return file;
}

function checkAudioFiles(manifest) {
	const missing = [];
	for (const clip of uniqueVoiceClips(manifest)) {
		const file = voicePathFor(clip.file);
		if (!fs.existsSync(file) || fs.statSync(file).size === 0) missing.push(clip.file);
	}
	if (missing.length > 0) {
		throw new Error(
			`${missing.length} voice clips are missing or empty, e.g. ${missing.slice(0, 5).join(', ')}`
		);
	}
	return uniqueVoiceClips(manifest).length;
}

function main(argv) {
	const args = new Set(argv);
	const manifestFile = args.has('--file') ? argv[argv.indexOf('--file') + 1] : VOICE_PATH;
	const check = args.has('--check');
	const requireAudio = args.has('--require-audio');

	const source = readVoiceManifest(manifestFile);
	const resolved = resolveVoiceManifest(source);
	validateVoiceManifest(resolved);

	if (check) {
		const perLocale = Object.fromEntries(
			SUPPORTED_LOCALES.map((locale) => [
				locale,
				resolved.entries.filter((entry) => entry.locale === locale).length
			])
		);
		const clips = uniqueVoiceClips(resolved).length;
		let audio = '';
		if (requireAudio) audio = `, ${checkAudioFiles(resolved)} clips on disk`;
		console.log(
			`OK ${resolved.entries.length} entries (${JSON.stringify(perLocale)}), ${clips} unique clips${audio}`
		);
		return;
	}

	writeVoiceManifest(source, manifestFile);
	console.log(`Wrote ${manifestFile} (${resolved.entries.length} entries)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	try {
		main(process.argv.slice(2));
	} catch (error) {
		console.error(`voice-manifest: ${error.message}`);
		process.exitCode = 1;
	}
}
