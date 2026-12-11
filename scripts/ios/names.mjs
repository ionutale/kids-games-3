import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PLAY_DIR = path.join(ROOT, 'src/routes/play');
const MESSAGES_DIR = path.join(ROOT, 'messages');
const LOCALES = ['it', 'ro', 'en', 'de'];
const NAME_PATTERN = /\bm\.([A-Za-z0-9_]+_name)\(\)/g;

export function readMessages(locale) {
	const file = path.join(MESSAGES_DIR, `${locale}.json`);
	return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function scanGameNames() {
	const ids = fs
		.readdirSync(PLAY_DIR, { withFileTypes: true })
		.filter((entry) => entry.isDirectory())
		.map((entry) => entry.name)
		.sort();
	const messages = Object.fromEntries(LOCALES.map((locale) => [locale, readMessages(locale)]));
	const names = {};

	for (const id of ids) {
		const pageFiles = [
			path.join(PLAY_DIR, id, '+page.svelte'),
			path.join(PLAY_DIR, id, '[level]', '+page.svelte')
		].filter((file) => fs.existsSync(file));

		if (pageFiles.length === 0) {
			throw new Error(`Game ${id} has no +page.svelte or [level]/+page.svelte`);
		}

		const nameKeys = new Set();
		for (const file of pageFiles) {
			const source = fs.readFileSync(file, 'utf8');
			for (const match of source.matchAll(NAME_PATTERN)) {
				nameKeys.add(match[1]);
			}
		}

		if (nameKeys.size !== 1) {
			throw new Error(
				`Game ${id} must reference exactly one m.<key>_name() call, found: ${[...nameKeys].join(', ') || 'none'}`
			);
		}

		const [nameKey] = nameKeys;
		const descKey = nameKey.replace(/_name$/, '_desc');

		for (const locale of LOCALES) {
			for (const key of [nameKey, descKey]) {
				if (!Object.hasOwn(messages[locale], key)) {
					throw new Error(`Game ${id} is missing ${key} in messages/${locale}.json`);
				}
			}
		}

		names[id] = { nameKey, descKey };
	}

	return names;
}

export const GAME_NAMES = scanGameNames();
