#!/usr/bin/env node
/**
 * Validates the art registry against the full generated content pack.
 *
 * Every unique `SceneItem.art.key` and `SceneSpec.assetKey` in the four
 * locale packs must have exactly one registry descriptor, and every referenced
 * Svelte component must exist on disk. Running this file directly is the
 * pre-flight check for `art-export.mjs`:
 *
 *   node scripts/ios/art-registry.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import {
	COMPONENT_FILES,
	componentExists,
	describeArtKey
} from '../../src/lib/ios-art/registry.js';

export const LOCALES = Object.freeze(['it', 'ro', 'en', 'de']);
export const CONTENT_DIR = 'ios/Generated/Content';

/** Repository root, independent of the caller's cwd. */
export function repoRoot() {
	return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
}

/** Reads one locale's generated pack. Fails loudly if it is missing. */
export function readPack(locale, root = repoRoot()) {
	const file = path.join(root, CONTENT_DIR, `content.${locale}.json`);
	if (!fs.existsSync(file)) {
		throw new Error(`Missing content pack '${file}'. Run \`pnpm ios:content\` first.`);
	}
	return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/**
 * Recursively collects every art reference in a pack.
 *
 * Returns a `Map<key, Set<source>>` where source is `art` or `assetKey`, plus
 * optional context used in error messages (`game`, `level`, `round`).
 */
export function collectArtKeys(pack) {
	/** @type {Map<string, {sources: Set<string>, contexts: Set<string>}>} */
	const keys = new Map();

	/** @param {unknown} value @param {string} trail */
	function visit(value, trail) {
		if (Array.isArray(value)) {
			value.forEach((entry, index) => visit(entry, `${trail}[${index}]`));
			return;
		}
		if (!value || typeof value !== 'object') return;

		const record = /** @type {Record<string, unknown>} */ (value);

		const art = record.art;
		if (art && typeof art === 'object') {
			const artKey = /** @type {Record<string, unknown>} */ (art).key;
			if (typeof artKey === 'string') add(artKey, 'art', trail);
		}

		if (typeof record.assetKey === 'string') add(record.assetKey, 'assetKey', trail);

		for (const [field, child] of Object.entries(record)) {
			if (field === 'art') continue;
			visit(child, `${trail}.${field}`);
		}
	}

	/** @param {string} key @param {string} source @param {string} trail */
	function add(key, source, trail) {
		const entry = keys.get(key) ?? { sources: new Set(), contexts: new Set() };
		entry.sources.add(source);
		if (entry.contexts.size < 3) entry.contexts.add(trail);
		keys.set(key, entry);
	}

	visit(pack, '');
	return keys;
}

/**
 * Builds the descriptor map for every key referenced by the four packs.
 *
 * Fails on: a missing key descriptor, two conflicting descriptors for the same
 * key, a descriptor that names a missing component file, or an unknown
 * namespace. The returned map preserves sorted key order when iterated.
 */
export function buildArtRegistry({ root = repoRoot(), locales = LOCALES } = {}) {
	const descriptors = new Map();
	const signatures = new Map();

	for (const locale of locales) {
		const pack = readPack(locale, root);
		const keys = collectArtKeys(pack);

		for (const [key, entry] of keys) {
			let descriptor;
			try {
				descriptor = describeArtKey(key);
			} catch (error) {
				throw new Error(
					`${locale}: art key '${key}' has no registry entry (${entry.contexts.join(', ')}): ${error.message}`
				);
			}

			if (!componentExists(descriptor, root, fs)) {
				throw new Error(
					`${locale}: art key '${key}' maps to missing component '${
						descriptor.component ?? 'native'
					}'`
				);
			}

			const signature = JSON.stringify(descriptor);
			const previous = signatures.get(key);
			if (previous && previous.signature !== signature) {
				throw new Error(
					`Duplicate art key '${key}' maps to two different descriptors:\n` +
						`  ${previous.locale}: ${previous.signature}\n` +
						`  ${locale}: ${signature}`
				);
			}
			if (!previous) {
				signatures.set(key, { locale, signature });
				descriptors.set(key, descriptor);
			}
		}
	}

	return new Map([...descriptors.entries()].sort(([a], [b]) => a.localeCompare(b)));
}

/** Counts the registry by kind and jigsaw prefix. */
export function registryCounts(descriptors) {
	let jigsaw = 0;
	let native = 0;
	for (const descriptor of descriptors.values()) {
		if (descriptor.kind === 'jigsaw') jigsaw += 1;
		if (descriptor.kind === 'native') native += 1;
	}
	return {
		total: descriptors.size,
		jigsaw,
		leaf: descriptors.size - jigsaw,
		native,
		components: descriptors.size - jigsaw - native
	};
}

/** Simple terminal report used by the CLI and by the exporter. */
export function describeRegistryReport(registry) {
	const counts = registryCounts(registry);
	return [
		`Art registry: ${counts.total} keys`,
		`  jigsaw fragments: ${counts.jigsaw}`,
		`  leaf/scene component art: ${counts.components}`,
		`  leaf/scene native art: ${counts.native}`,
		`  component files: ${Object.keys(COMPONENT_FILES).length}`
	].join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	try {
		const registry = buildArtRegistry();
		console.log(describeRegistryReport(registry));
	} catch (error) {
		console.error(error.message);
		process.exitCode = 1;
	}
}
