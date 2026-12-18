#!/usr/bin/env node
/**
 * Aggregates the per-batch sticker manifests into the top-level
 * `art/stickers/sources.json` index used by the web resolver and the iOS
 * exporter. Existing per-batch `sources.json` files stay intact and keep
 * their own schema; this script only reads them.
 *
 *   node scripts/stickers/build-index.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const INDEX_PATH = 'art/stickers/sources.json';

/** Batches read by the aggregator, in display order. */
const BATCHES = [
	{ id: 'feelings-faces', manifest: 'art/stickers/feelings/faces.json', collection: 'stickers' },
	{ id: 'fruits', manifest: 'art/stickers/fruits/sources.json', collection: 'fruits' },
	{ id: 'opposites', manifest: 'art/stickers/opposites/sources.json', collection: 'stickers' },
	{ id: 'shapes', manifest: 'art/stickers/shapes/sources.json', collection: 'stickers' },
	{ id: 'kind', manifest: 'art/stickers/kind/sources.json', collection: 'stickers' },
	{ id: 'weather', manifest: 'art/stickers/weather/sources.json', collection: 'stickers' },
	{ id: 'seasons', manifest: 'art/stickers/seasons/sources.json', collection: 'stickers' },
	{ id: 'body', manifest: 'art/stickers/body/sources.json', collection: 'stickers' },
	{ id: 'home', manifest: 'art/stickers/home/sources.json', collection: 'stickers' },
	{ id: 'senses', manifest: 'art/stickers/senses/sources.json', collection: 'stickers' },
	{ id: 'wash', manifest: 'art/stickers/wash/sources.json', collection: 'stickers' },
	{ id: 'sharekeep', manifest: 'art/stickers/sharekeep/sources.json', collection: 'stickers' },
	{ id: 'jigsaw', manifest: 'art/stickers/jigsaw/sources.json', collection: 'stickers' },
	{ id: 'derived', manifest: 'art/stickers/derived/sources.json', collection: 'stickers' }
];

function urlForWeb(web) {
	if (!web.startsWith('static/'))
		throw new Error(`Sticker web path must start with static/: ${web}`);
	return `/${web.slice('static/'.length)}`;
}

/**
 * @param {{ root?: string }} [options]
 */
export function buildStickerIndex({ root = ROOT } = {}) {
	/** @type {Map<string, any>} */
	const stickers = new Map();
	/** @type {Map<string, any>} */
	const scenes = new Map();
	/** @type {Array<Record<string, unknown>>} */
	const batches = [];

	for (const batch of BATCHES) {
		const file = path.join(root, batch.manifest);
		if (!fs.existsSync(file)) {
			throw new Error(`Missing sticker batch manifest ${batch.manifest}`);
		}
		const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
		const collection = manifest[batch.collection];
		if (!collection || typeof collection !== 'object') {
			throw new Error(`${batch.manifest} has no '${batch.collection}' object`);
		}
		let count = 0;
		for (const [name, raw] of Object.entries(collection)) {
			if (!raw || typeof raw !== 'object') {
				throw new Error(`${batch.manifest}: entry '${name}' is not an object`);
			}
			const entry = /** @type {Record<string, any>} */ (raw);
			const artKey = entry.artKey;
			if (typeof artKey !== 'string' || artKey.length === 0) {
				throw new Error(`${batch.manifest}: entry '${name}' is missing artKey`);
			}
			if (stickers.has(artKey)) {
				throw new Error(`Duplicate sticker artKey '${artKey}' in ${batch.manifest}`);
			}
			const web = entry.web;
			if (typeof web !== 'string' || !fs.existsSync(path.join(root, web))) {
				throw new Error(`${batch.manifest}: missing web asset for '${artKey}': ${web}`);
			}
			const master = typeof entry.master === 'string' ? entry.master : null;
			if (master && !fs.existsSync(path.join(root, master))) {
				throw new Error(`${batch.manifest}: missing master for '${artKey}': ${master}`);
			}
			if (!Array.isArray(entry.size) || entry.size.length !== 2) {
				throw new Error(`${batch.manifest}: entry '${artKey}' needs a [width, height] size`);
			}
			const derivedFrom = typeof entry.derivedFrom === 'string' ? entry.derivedFrom : null;
			const source = derivedFrom || entry.derived ? 'derived' : 'master';
			const record = {
				artKey,
				batch: batch.id,
				name,
				source,
				status: entry.status ?? 'pending',
				master,
				...(entry.metadata ? { metadata: entry.metadata } : {}),
				web,
				url: urlForWeb(web),
				width: Number(entry.size[0]),
				height: Number(entry.size[1]),
				...(typeof entry.seed === 'number' ? { seed: entry.seed } : {}),
				...(entry.model ? { model: entry.model } : {}),
				...(entry.imageId ? { imageId: entry.imageId } : {}),
				...(entry.derived ? { derived: entry.derived } : {}),
				...(derivedFrom ? { derivedFrom } : {}),
				...(entry.derivation ? { derivation: entry.derivation } : {}),
				...(entry.crop ? { crop: entry.crop } : {}),
				...(entry.transparent ? { transparent: true } : {}),
				...(entry.kind ? { kind: entry.kind } : { kind: 'leaf' })
			};
			stickers.set(artKey, record);
			count += 1;
		}
		let scenesCount = 0;
		if (manifest.scenes && typeof manifest.scenes === 'object') {
			for (const [sceneName, raw] of Object.entries(manifest.scenes)) {
				if (!raw || typeof raw !== 'object') {
					throw new Error(`${batch.manifest}: scene '${sceneName}' is not an object`);
				}
				const entry = /** @type {Record<string, any>} */ (raw);
				if (scenes.has(sceneName)) {
					throw new Error(`Duplicate sticker scene '${sceneName}' in ${batch.manifest}`);
				}
				const web = entry.web;
				if (typeof web !== 'string' || !fs.existsSync(path.join(root, web))) {
					throw new Error(`${batch.manifest}: missing web scene asset for '${sceneName}': ${web}`);
				}
				const master = typeof entry.master === 'string' ? entry.master : null;
				if (master && !fs.existsSync(path.join(root, master))) {
					throw new Error(`${batch.manifest}: missing master for scene '${sceneName}': ${master}`);
				}
				if (!Array.isArray(entry.size) || entry.size.length !== 2) {
					throw new Error(`${batch.manifest}: scene '${sceneName}' needs a [width, height] size`);
				}
				scenes.set(sceneName, {
					scene: sceneName,
					batch: batch.id,
					name: sceneName,
					source: 'master',
					status: entry.status ?? 'pending',
					master,
					...(entry.metadata ? { metadata: entry.metadata } : {}),
					web,
					url: urlForWeb(web),
					width: Number(entry.size[0]),
					height: Number(entry.size[1]),
					...(Array.isArray(entry.masterSize)
						? {
								masterWidth: Number(entry.masterSize[0]),
								masterHeight: Number(entry.masterSize[1])
							}
						: {}),
					...(typeof entry.seed === 'number' ? { seed: entry.seed } : {}),
					...(entry.model ? { model: entry.model } : {}),
					...(entry.imageId ? { imageId: entry.imageId } : {})
				});
				scenesCount += 1;
			}
		}
		batches.push({
			id: batch.id,
			manifest: batch.manifest,
			title: manifest.title ?? batch.id,
			status: manifest.status ?? (manifest.approved ? 'approved' : 'pending'),
			approved: manifest.approved ?? null,
			count,
			...(scenesCount > 0 ? { scenes: scenesCount } : {})
		});
	}

	const sorted = Object.fromEntries([...stickers.entries()].sort(([a], [b]) => a.localeCompare(b)));
	const sortedScenes = Object.fromEntries(
		[...scenes.entries()].sort(([a], [b]) => a.localeCompare(b))
	);
	return {
		schemaVersion: 1,
		style: 'A — Realistic 3D film',
		styleVersion: 1,
		styleGuide: 'art/stickers/style/guide.md',
		promptTemplate: 'art/stickers/style/prompt-template.md',
		generatedBy: 'scripts/stickers/build-index.mjs',
		note: 'Top-level shared sticker index (art key -> master/web asset). Per-batch sources.json files stay authoritative for generation metadata and approval notes. Keys without an entry stay on the legacy SVG/PDF path.',
		batches,
		scenes: sortedScenes,
		stickers: sorted
	};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const index = buildStickerIndex();
	const target = path.join(ROOT, INDEX_PATH);
	fs.writeFileSync(target, `${JSON.stringify(index, null, 2)}\n`);
	console.log(`Wrote ${INDEX_PATH}: ${Object.keys(index.stickers).length} sticker keys`);
}
