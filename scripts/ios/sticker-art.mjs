/**
 * Sticker branch of the iOS art exporter: reads the shared
 * `art/stickers/sources.json` index, cuts/derives the PNG master for a key and
 * writes a universal PNG imageset. Keys without an index entry stay on the
 * legacy SVG -> PDF path in `art-export.mjs`.
 */
import fs from 'node:fs';
import path from 'node:path';

import { assetNameForKey } from '../../src/lib/ios-art/registry.js';
import {
	cropPng,
	cutoutWarm,
	decodePng,
	encodePng,
	fitPng,
	rotatePngCw,
	scaleInCanvas,
	silhouettePng
} from './png.mjs';

export const STICKER_INDEX_PATH = 'art/stickers/sources.json';

/** @param {string} root */
export function loadStickerIndex(root) {
	const file = path.join(root, STICKER_INDEX_PATH);
	if (!fs.existsSync(file)) return { schemaVersion: 0, stickers: {} };
	const index = JSON.parse(fs.readFileSync(file, 'utf8'));
	if (!index || typeof index !== 'object' || typeof index.stickers !== 'object') {
		throw new Error(`Malformed sticker index ${STICKER_INDEX_PATH}`);
	}
	return index;
}

/**
 * Splits registry keys into sticker/derived keys backed by a master and
 * legacy keys that still need the SVG -> PDF pipeline.
 * @param {Map<string, any>} registry
 * @param {{ stickers: Record<string, any> }} index
 */
export function planArtExport(registry, index) {
	const plan = new Map();
	for (const [key, descriptor] of registry) {
		const entry = index.stickers?.[key];
		const usable = entry && entry.status !== 'rejected' && entry.status !== 'legacy';
		const source = usable
			? entry.source === 'derived' || entry.derivedFrom
				? 'derived'
				: 'sticker'
			: 'legacy';
		plan.set(key, { key, descriptor, source, entry: usable ? entry : null });
	}
	return plan;
}

function rotationFromDerivation(derived) {
	if (typeof derived !== 'string') return 0;
	const match = /rotate\s+(-?\d+(?:\.\d+)?)/i.exec(derived);
	if (!match) return 0;
	// Positive degrees are counter-clockwise (PIL rotate convention); convert
	// to clockwise steps for rotatePngCw.
	const degreesCcw = Number(match[1]);
	return ((-degreesCcw % 360) + 360) % 360;
}

function cutoutLeafMaster(root, entry) {
	if (!entry.master) throw new Error(`Sticker '${entry.artKey}' has no master PNG`);
	const file = path.join(root, entry.master);
	if (!fs.existsSync(file)) throw new Error(`Missing sticker master ${entry.master}`);
	const raw = decodePng(fs.readFileSync(file));
	if (entry.transparent) return raw;
	return cutoutWarm(raw);
}

function scaleFromDerivation(entry) {
	const text = entry.derivation ?? entry.derived ?? '';
	const match = /scale\s+([0-9]*\.?[0-9]+)/i.exec(String(text));
	return match ? Number(match[1]) : null;
}

/**
 * Renders the derived/raw RGBA raster for a sticker key (before final size fit).
 * @param {{ root: string, key: string, index: any, cache?: Map<string, any> }} options
 * @returns {{ image: import('./png.mjs').RgbaImage, entry: any }}
 */
export function renderStickerRgba({ root, key, index, cache = new Map() }) {
	const entry = index.stickers?.[key];
	if (!entry) throw new Error(`No sticker entry for art key '${key}'`);
	if (cache.has(`raw:${key}`)) return { image: cache.get(`raw:${key}`), entry };

	let image;
	if (entry.kind === 'jigsaw' || entry.crop) {
		if (!entry.master) throw new Error(`Jigsaw sticker '${key}' has no scene master PNG`);
		const masterKey = `master:${entry.master}`;
		let master = cache.get(masterKey);
		if (!master) {
			const file = path.join(root, entry.master);
			if (!fs.existsSync(file)) throw new Error(`Missing jigsaw scene master ${entry.master}`);
			master = decodePng(fs.readFileSync(file));
			cache.set(masterKey, master);
		}
		const crop = entry.crop ?? {};
		const rows = Number(crop.rows);
		const cols = Number(crop.cols);
		const row = Number(crop.row);
		const col = Number(crop.col);
		if (![rows, cols, row, col].every(Number.isInteger) || rows < 1 || cols < 1) {
			throw new Error(`Malformed jigsaw crop metadata for '${key}'`);
		}
		const x0 = Math.floor((col * master.width) / cols);
		const x1 = Math.floor(((col + 1) * master.width) / cols);
		const y0 = Math.floor((row * master.height) / rows);
		const y1 = Math.floor(((row + 1) * master.height) / rows);
		image = cropPng(master, x0, y0, x1 - x0, y1 - y0);
	} else if (entry.derivedFrom) {
		const base = renderStickerRgba({ root, key: entry.derivedFrom, index, cache });
		const derivation = String(entry.derivation ?? entry.derived ?? '');
		if (/silhouette/i.test(derivation)) {
			image = silhouettePng(base.image);
		} else {
			const scale = scaleFromDerivation(entry);
			if (scale === null) {
				throw new Error(`Unsupported sticker derivation for '${key}': ${derivation}`);
			}
			image = scaleInCanvas(base.image, scale);
		}
	} else if (entry.kind === 'scene') {
		if (!entry.master) throw new Error(`Sticker scene '${key}' has no master PNG`);
		const file = path.join(root, entry.master);
		if (!fs.existsSync(file)) throw new Error(`Missing sticker master ${entry.master}`);
		image = decodePng(fs.readFileSync(file));
	} else {
		image = cutoutLeafMaster(root, entry);
		const rotation = rotationFromDerivation(entry.derived);
		if (rotation) image = rotatePngCw(image, rotation);
	}

	cache.set(`raw:${key}`, image);
	return { image, entry };
}

/**
 * Renders the final iOS PNG for one sticker key.
 * @param {{ root: string, key: string, index: any, cache?: Map<string, any>, maxLeafSide?: number, maxSceneSide?: number }} options
 */
export function renderStickerPng({
	root,
	key,
	index,
	cache = new Map(),
	maxLeafSide = 512,
	maxSceneSide = 1024
}) {
	const { image: raw, entry } = renderStickerRgba({ root, key, index, cache });
	const fit = entry.kind === 'scene' ? fitPng(raw, maxSceneSide) : fitPng(raw, maxLeafSide);
	const png = encodePng(fit);
	return {
		png,
		width: fit.width,
		height: fit.height,
		entry,
		source: entry.source === 'derived' || entry.derivedFrom ? 'derived' : 'sticker'
	};
}

/** @param {string} filename */
export function imagesetPngContents(filename) {
	return {
		images: [{ filename, idiom: 'universal' }],
		info: { author: 'xcode', version: 1 }
	};
}

/**
 * Builds the v2 art manifest: keys, counts and `assets[key] = { assetName,
 * file }` stay stable; per-asset `format`/`source` describe the mixed PNG/PDF
 * catalog while legacy keys keep their PDF files.
 * @param {{ counts: any, assets: Record<string, any>, stickerCount: number, legacyCount: number }} input
 */
export function buildArtManifest({ counts, assets, stickerCount, legacyCount }) {
	const sortedAssets = Object.fromEntries(
		Object.entries(assets).sort(([a], [b]) => a.localeCompare(b))
	);
	const assetType =
		stickerCount > 0 && legacyCount > 0 ? 'mixed' : stickerCount > 0 ? 'png' : 'pdf';
	return {
		schemaVersion: 2,
		assetType,
		generatedBy: 'scripts/ios/art-export.mjs',
		counts,
		assets: sortedAssets
	};
}

/**
 * Writes one `<assetName>.imageset` directory with a universal PNG.
 * @param {{ root: string, key: string, index: any, artRoot: string, cache?: Map<string, any>, maxLeafSide?: number, maxSceneSide?: number }} options
 */
export function writeStickerImageset({
	root,
	key,
	index,
	artRoot,
	cache = new Map(),
	maxLeafSide = 512,
	maxSceneSide = 1024
}) {
	const assetName = assetNameForKey(key);
	const directory = path.join(artRoot, `${assetName}.imageset`);
	fs.mkdirSync(directory, { recursive: true });
	const filename = `${assetName}.png`;
	const rendered = renderStickerPng({ root, key, index, cache, maxLeafSide, maxSceneSide });
	fs.writeFileSync(path.join(directory, filename), rendered.png);
	fs.writeFileSync(
		path.join(directory, 'Contents.json'),
		`${JSON.stringify(imagesetPngContents(filename), null, 2)}\n`
	);
	return {
		asset: {
			assetName,
			file: `Art/${assetName}.imageset/${filename}`,
			format: 'png',
			source: rendered.source
		},
		width: rendered.width,
		height: rendered.height,
		bytes: rendered.png.length
	};
}
