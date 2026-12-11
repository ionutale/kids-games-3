import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { GAME_SPECS } from './game-specs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const MANIFEST_PATH = path.join(ROOT, 'ios/Generated/Content/manifest.json');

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

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const file = writeManifest();
	console.log(`Wrote ${file}`);
}
