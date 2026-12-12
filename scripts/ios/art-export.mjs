#!/usr/bin/env node
/**
 * Exports every art key in the generated content pack to a PDF-backed asset
 * catalog imageset.
 *
 * Pipeline:
 *   1. validate the registry against `ios/Generated/Content/content.*.json`;
 *   2. start the existing Vite dev app and open `/ios-art`;
 *   3. drive `window.__renderArtKey(key)` and extract the rendered SVG;
 *   4. convert the SVG to PDF with `rsvg-convert`;
 *   5. write `ios/Lumi/Resources/Assets.xcassets/Art/<name>.imageset`;
 *   6. write `ios/Generated/Content/art-manifest.json`.
 *
 * Playwright and librsvg are build-only tools. The iOS app itself has no
 * dependency on them and loads the compiled asset catalog at runtime.
 */

import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

import { assetNameForKey } from '../../src/lib/ios-art/registry.js';
import {
	buildArtRegistry,
	describeRegistryReport,
	registryCounts,
	repoRoot
} from './art-registry.mjs';

const ASSET_CATALOG = 'ios/Lumi/Resources/Assets.xcassets';
const ART_GROUP = 'Art';
const MANIFEST = 'ios/Generated/Content/art-manifest.json';
const CONCURRENCY = 8;

function fail(message) {
	throw new Error(`[art-export] ${message}`);
}

/**
 * Uses Playwright's bundled Chromium when installed, then the system Chrome
 * channel. CI installs the bundled browser with `pnpm exec playwright install
 * chromium`; local machines can run the exporter without a second download.
 */
async function launchChromium() {
	try {
		return await chromium.launch({ headless: true });
	} catch (error) {
		try {
			return await chromium.launch({ headless: true, channel: 'chrome' });
		} catch {
			throw error;
		}
	}
}

function readOrCreate(file, contents) {
	if (!fs.existsSync(file)) fs.writeFileSync(file, `${JSON.stringify(contents, null, 2)}\n`);
}

function imagesetContents(filename) {
	return {
		images: [{ filename, idiom: 'universal' }],
		info: { author: 'xcode', version: 1 },
		properties: { 'preserves-vector-representation': true }
	};
}

function writeIfChanged(file, contents) {
	if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === contents) return false;
	fs.writeFileSync(file, contents);
	return true;
}

/** Returns an unused localhost port. */
async function freePort() {
	const server = net.createServer();
	await new Promise((resolve, reject) => {
		server.once('error', reject);
		server.listen(0, '127.0.0.1', resolve);
	});
	const address = server.address();
	await new Promise((resolve) => server.close(resolve));
	if (!address || typeof address === 'string') fail('Could not allocate a dev-server port');
	return address.port;
}

async function waitForServer(url, child, logs, timeoutMs = 60_000) {
	const start = Date.now();
	while (Date.now() - start < timeoutMs) {
		if (child.exitCode !== null) {
			fail(`Vite exited before ${url} was ready:\n${logs.join('')}`);
		}
		try {
			const response = await fetch(url, { redirect: 'manual' });
			if (response.ok || response.status === 304) return;
		} catch {
			// Not listening yet.
		}
		await new Promise((resolve) => setTimeout(resolve, 250));
	}
	fail(`Timed out waiting for ${url}:\n${logs.join('')}`);
}

async function startDevServer(root) {
	const port = await freePort();
	const logs = [];
	const child = spawn(
		'pnpm',
		['exec', 'vite', 'dev', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
		{
			cwd: root,
			env: { ...process.env, BROWSER: 'none', FORCE_COLOR: '0' },
			stdio: ['ignore', 'pipe', 'pipe']
		}
	);
	child.stdout.on('data', (chunk) => logs.push(chunk.toString()));
	child.stderr.on('data', (chunk) => logs.push(chunk.toString()));
	const url = `http://127.0.0.1:${port}/ios-art`;
	await waitForServer(url, child, logs);
	return { url, child, logs };
}

/** Extracts one variant's root SVG, applying crop, silhouette or scale. */
async function extractSvg(page, descriptor) {
	const result = await page.evaluate(async (input) => {
		const harness = /** @type {any} */ (window);
		harness.__renderArtKey(input.key);
		// Svelte flushes state changes in a microtask; two frames also let the
		// browser paint before the SVG is cloned.
		await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

		const stage = document.querySelector('[data-art-stage]');
		if (!stage) return { error: 'missing [data-art-stage]' };
		const error = stage.querySelector('[data-art-error]');
		if (error) return { error: error.textContent ?? 'unknown harness error' };
		const svg = stage.querySelector('svg');
		if (!svg) return { error: 'stage contains no svg' };

		const box = svg.viewBox.baseVal;
		let x = box && box.width > 0 ? box.x : 0;
		let y = box && box.height > 0 ? box.y : 0;
		let width = box && box.width > 0 ? box.width : svg.getBoundingClientRect().width;
		let height = box && box.height > 0 ? box.height : svg.getBoundingClientRect().height;
		if (!width || !height) return { error: 'svg has no viewBox or size' };

		const clone = svg.cloneNode(true);
		clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
		clone.setAttribute('preserveAspectRatio', 'xMidYMid meet');

		for (const element of clone.querySelectorAll('*')) {
			element.removeAttribute('class');
		}
		clone.removeAttribute('class');

		if (input.crop) {
			const cellWidth = width / input.crop.cols;
			const cellHeight = height / input.crop.rows;
			x += input.crop.col * cellWidth;
			y += input.crop.row * cellHeight;
			width = cellWidth;
			height = cellHeight;
		}

		if (input.silhouette) {
			for (const element of clone.querySelectorAll('*')) {
				const fill = element.getAttribute('fill');
				if (fill && fill !== 'none') element.setAttribute('fill', '#000');
				const stroke = element.getAttribute('stroke');
				if (stroke && stroke !== 'none') element.setAttribute('stroke', '#000');
			}
		}

		if (input.scale && input.scale !== 1) {
			const centerX = x + width / 2;
			const centerY = y + height / 2;
			const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
			group.setAttribute(
				'transform',
				`translate(${centerX} ${centerY}) scale(${input.scale}) translate(${-centerX} ${-centerY})`
			);
			while (clone.firstChild) group.appendChild(clone.firstChild);
			clone.appendChild(group);
		}

		clone.setAttribute('viewBox', `${x} ${y} ${width} ${height}`);
		clone.setAttribute('width', String(width));
		clone.setAttribute('height', String(height));

		return { svg: new XMLSerializer().serializeToString(clone) };
	}, descriptor);

	if (result.error) fail(`Renderer failed for '${descriptor.key}': ${result.error}`);
	return result.svg;
}

async function mapLimit(items, limit, worker) {
	let cursor = 0;
	const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
		while (cursor < items.length) {
			const index = cursor;
			cursor += 1;
			await worker(items[index], index);
		}
	});
	await Promise.all(runners);
}

/** Families whose variants must not render the same SVG. */
const DISTINCT_RENDERED_FAMILIES = [
	{
		name: 'opposite.way',
		keys: ['opposite.way.up', 'opposite.way.down', 'opposite.way.left', 'opposite.way.side']
	}
];

/**
 * Guards against a harness remount/prop-snapshot bug: every member of a
 * distinct family must produce different SVG. `OppositeArt` snapshots `turn`,
 * so a reused component instance made down/left/side identical to up.
 */
function assertDistinctRenderedFamilies(rendered) {
	const byKey = new Map(rendered.map((item) => [item.key, item.svg]));
	for (const family of DISTINCT_RENDERED_FAMILIES) {
		const svgs = family.keys.map((key) => byKey.get(key));
		if (svgs.some((svg) => !svg)) {
			fail(`Distinct-family check could not find every ${family.name} key`);
		}
		if (new Set(svgs).size !== svgs.length) {
			fail(`Distinct-family check failed: ${family.name} variants rendered identical SVG`);
		}
	}
}

/**
 * Swaps a fully written staging directory into place. The old catalog is only
 * moved aside after every render and PDF conversion succeeded, and restored if
 * the final rename fails.
 */
function replaceDirectory(staging, target) {
	const backup = `${target}.backup-${process.pid}-${Date.now()}`;
	const hadTarget = fs.existsSync(target);
	if (hadTarget) fs.renameSync(target, backup);
	try {
		fs.renameSync(staging, target);
	} catch (error) {
		if (hadTarget) fs.renameSync(backup, target);
		throw error;
	}
	if (hadTarget) fs.rmSync(backup, { recursive: true, force: true });
}

export async function exportArt({ root = repoRoot(), log = console.log } = {}) {
	const registry = buildArtRegistry({ root });
	const counts = registryCounts(registry);
	log(describeRegistryReport(registry));

	try {
		execFileSync('rsvg-convert', ['--version'], { stdio: 'ignore' });
	} catch {
		fail('rsvg-convert is required. Install librsvg (e.g. `brew install librsvg`).');
	}

	const catalogRoot = path.join(root, ASSET_CATALOG);
	const artRoot = path.join(catalogRoot, ART_GROUP);
	fs.mkdirSync(catalogRoot, { recursive: true });
	readOrCreate(path.join(catalogRoot, 'Contents.json'), {
		info: { author: 'xcode', version: 1 }
	});

	// Render into a sibling staging directory on the same volume. The committed
	// Art group is only replaced after every render/PDF succeeded, so a failed
	// export leaves the previous catalog intact.
	let stagingRoot = fs.mkdtempSync(path.join(catalogRoot, '.Art-staging-'));
	writeIfChanged(
		path.join(stagingRoot, 'Contents.json'),
		`${JSON.stringify({ info: { author: 'xcode', version: 1 } }, null, 2)}\n`
	);

	const server = await startDevServer(root);
	const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-art-export-'));
	let browser;

	try {
		browser = await launchChromium();
		const context = await browser.newContext({ viewport: { width: 1000, height: 1000 } });
		const page = await context.newPage();
		const pageErrors = [];
		page.on('pageerror', (error) => pageErrors.push(error.message));

		await page.goto(server.url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
		await page.waitForFunction(() => window.__artHarnessReady === true, undefined, {
			timeout: 60_000
		});

		const rendered = [];
		let index = 0;
		for (const [key, descriptor] of registry) {
			index += 1;
			const svg = await extractSvg(page, descriptor);
			rendered.push({ key, descriptor, svg });
			if (index % 100 === 0) log(`  rendered ${index}/${counts.total}`);
		}

		if (pageErrors.length > 0) fail(`Page errors while rendering:\n${pageErrors.join('\n')}`);
		assertDistinctRenderedFamilies(rendered);

		const tempFiles = new Map();
		for (const item of rendered) {
			const slug = assetNameForKey(item.key);
			const file = path.join(tempRoot, `${slug}.svg`);
			fs.writeFileSync(file, item.svg);
			tempFiles.set(item.key, file);
		}

		let written = 0;
		await mapLimit(rendered, CONCURRENCY, async (item) => {
			const assetName = assetNameForKey(item.key);
			const directory = path.join(stagingRoot, `${assetName}.imageset`);
			fs.mkdirSync(directory, { recursive: true });
			const pdfName = `${assetName}.pdf`;
			execFileSync('rsvg-convert', [
				'-f',
				'pdf',
				'-o',
				path.join(directory, pdfName),
				tempFiles.get(item.key)
			]);
			writeIfChanged(
				path.join(directory, 'Contents.json'),
				`${JSON.stringify(imagesetContents(pdfName), null, 2)}\n`
			);
			written += 1;
			if (written % 100 === 0) log(`  wrote ${written}/${counts.total} imagesets`);
		});

		const assets = {};
		for (const item of rendered) {
			const assetName = assetNameForKey(item.key);
			assets[item.key] = {
				assetName,
				file: `${ART_GROUP}/${assetName}.imageset/${assetName}.pdf`
			};
		}

		const manifestPath = path.join(root, MANIFEST);
		const manifestContents = `${JSON.stringify(
			{
				schemaVersion: 1,
				assetType: 'pdf',
				generatedBy: 'scripts/ios/art-export.mjs',
				counts,
				assets
			},
			null,
			2
		)}\n`;
		fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
		const manifestTemp = `${manifestPath}.tmp-${process.pid}`;
		fs.writeFileSync(manifestTemp, manifestContents);

		try {
			replaceDirectory(stagingRoot, artRoot);
			stagingRoot = null;
			fs.renameSync(manifestTemp, manifestPath);
		} catch (error) {
			fs.rmSync(manifestTemp, { force: true });
			throw error;
		}

		log(`Exported ${written} imagesets to ${ASSET_CATALOG}/${ART_GROUP}`);
		log(`Wrote ${MANIFEST}`);
		return { registry, counts, written };
	} finally {
		if (browser) await browser.close();
		server.child.kill('SIGTERM');
		fs.rmSync(tempRoot, { recursive: true, force: true });
		if (stagingRoot && fs.existsSync(stagingRoot)) {
			fs.rmSync(stagingRoot, { recursive: true, force: true });
		}
	}
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	exportArt().catch((error) => {
		console.error(error.stack ?? error.message);
		process.exitCode = 1;
	});
}
