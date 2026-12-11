import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { GAME_SPECS } from './game-specs.mjs';
import { buildNumbers, NUMBER_GAME_IDS } from './builders/numbers.mjs';
import { message, SUPPORTED_LOCALES } from './round-utils.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const CONTENT_DIR = path.join(ROOT, 'ios/Generated/Content');
export const MANIFEST_PATH = path.join(CONTENT_DIR, 'manifest.json');

export function buildManifest() {
	return {
		schemaVersion: 1,
		games: GAME_SPECS
	};
}

export function writeManifest(file = MANIFEST_PATH) {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, `${JSON.stringify(buildManifest(), null, 2)}\n`);
	return file;
}

export function contentPath(locale) {
	return path.join(CONTENT_DIR, `content.${locale}.json`);
}

/**
 * A partial content pack for one locale. Task 5 ships the first Numbers half;
 * Task 10 finishes the other areas and writes the full 101-game packs. The
 * manifest is always available, so this is only for inspecting real content.
 */
export function buildContentPack(locale, gameIds = NUMBER_GAME_IDS) {
	if (!SUPPORTED_LOCALES.includes(locale)) {
		throw new Error(`Unsupported locale '${locale}' (expected ${SUPPORTED_LOCALES.join(', ')})`);
	}
	return {
		schemaVersion: 1,
		locale,
		ui: {
			values: {
				level: message(locale, 'level'),
				locked: message(locale, 'locked')
			}
		},
		games: buildNumbers(locale, gameIds)
	};
}

export function writeContentPack(locale, file = contentPath(locale), gameIds = NUMBER_GAME_IDS) {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, `${JSON.stringify(buildContentPack(locale, gameIds), null, 2)}\n`);
	return file;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	if (process.argv.includes('--numbers')) {
		for (const locale of SUPPORTED_LOCALES) {
			console.log(`Wrote ${writeContentPack(locale)}`);
		}
	} else {
		const file = writeManifest();
		console.log(`Wrote ${file}`);
	}
}
