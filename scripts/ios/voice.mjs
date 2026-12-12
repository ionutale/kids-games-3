import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SUPPORTED_LOCALES } from './round-utils.mjs';
import {
	readVoiceManifest,
	uniqueVoiceClips,
	validateVoiceManifest,
	voicePathFor
} from './voice-manifest.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DEFAULT_STUDIO = 'http://127.0.0.1:7910';
const STUDIO_TOKEN_FILE = path.join(ROOT, '../music-sfx-voice-studio/data/token');
const DEFAULT_MANIFEST = path.join(ROOT, 'ios/Generated/Content/voice.json');

/**
 * A calm adult female narrator, slow and clear, identical in feel across the
 * four languages. Qwen speaks IT/EN/DE with the Serena preset; Romanian uses
 * the studio's Doina character because Qwen has no Romanian and MOSS does.
 */
export const VOICE_STYLE =
	'calm adult female narrator, slow and clear, gentle and warm, reading to young children';

export const LOCALE_VOICES = Object.freeze({
	it: { voice: 'serena', language: 'Italian', instruct: `${VOICE_STYLE}, Italian` },
	ro: { voice: 'Doina', language: 'Romanian', instruct: `${VOICE_STYLE}, Romanian` },
	en: { voice: 'serena', language: 'English', instruct: `${VOICE_STYLE}, English` },
	de: { voice: 'serena', language: 'German', instruct: `${VOICE_STYLE}, German` }
});

/**
 * Generation-only fallback for Romanian, used when MOSS is not available or is
 * too slow to finish the pack. The macOS Ioana voice is a calm adult female
 * Romanian narrator; the result is still a bundled m4a with no runtime TTS.
 */
export const MACOS_VOICES = Object.freeze({
	ro: { voice: 'Ioana', rate: 155 }
});

function parseArgs(argv) {
	const options = {
		manifest: DEFAULT_MANIFEST,
		studio: process.env.STUDIO_URL || DEFAULT_STUDIO,
		locales: [...SUPPORTED_LOCALES],
		limit: Infinity,
		force: false,
		dryRun: false,
		prune: false,
		provider: 'studio',
		retries: 4,
		concurrency: 1
	};

	for (let index = 0; index < argv.length; index += 1) {
		const arg = argv[index];
		const value = () => {
			const next = argv[index + 1];
			if (next === undefined || next.startsWith('--')) throw new Error(`${arg} needs a value`);
			index += 1;
			return next;
		};
		if (arg === '--manifest') options.manifest = path.resolve(value());
		else if (arg === '--studio') options.studio = value().replace(/\/$/, '');
		else if (arg === '--locale' || arg === '--locales') {
			options.locales = value()
				.split(',')
				.map((locale) => locale.trim())
				.filter(Boolean);
		} else if (arg === '--limit') options.limit = Number(value());
		else if (arg === '--force') options.force = true;
		else if (arg === '--dry-run') options.dryRun = true;
		else if (arg === '--prune') options.prune = true;
		else if (arg === '--provider') options.provider = value();
		else if (arg === '--retries') options.retries = Number(value());
		else if (arg === '--concurrency') options.concurrency = Number(value());
		else throw new Error(`unknown argument '${arg}'`);
	}

	for (const locale of options.locales) {
		if (!SUPPORTED_LOCALES.includes(locale)) {
			throw new Error(`unsupported locale '${locale}' (expected ${SUPPORTED_LOCALES.join(', ')})`);
		}
	}
	if (Number.isNaN(options.limit) || options.limit < 0) {
		throw new Error('--limit must be a non-negative number');
	}
	if (options.concurrency !== 1) {
		throw new Error('the studio has one GPU lane, so --concurrency must be 1');
	}
	if (!['studio', 'macos'].includes(options.provider)) {
		throw new Error(`--provider must be 'studio' or 'macos', got '${options.provider}'`);
	}
	if (options.provider === 'macos') {
		for (const locale of options.locales) {
			if (!MACOS_VOICES[locale]) {
				throw new Error(`--provider macos has no voice for '${locale}'`);
			}
		}
	}
	return options;
}

function studioToken() {
	if (process.env.STUDIO_TOKEN) return process.env.STUDIO_TOKEN.trim();
	try {
		return fs.readFileSync(STUDIO_TOKEN_FILE, 'utf8').trim();
	} catch {
		throw new Error(
			`no studio token: set STUDIO_TOKEN or create ${STUDIO_TOKEN_FILE} (start the studio first)`
		);
	}
}

async function checkStudio(studio) {
	let response;
	try {
		response = await fetch(`${studio}/health`, { signal: AbortSignal.timeout(5000) });
	} catch (error) {
		throw new Error(
			`the studio is not reachable at ${studio} (${error.message}); start it with ` +
				`'(cd ../music-sfx-voice-studio && .venv/bin/python -m studio)'`
		);
	}
	if (!response.ok) throw new Error(`studio /health returned ${response.status}`);
	const health = await response.json();
	if (!health.ok) throw new Error(`studio /health is not ok: ${JSON.stringify(health)}`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function withRetries(label, retries, run) {
	let lastError;
	for (let attempt = 1; attempt <= retries; attempt += 1) {
		try {
			return await run(attempt);
		} catch (error) {
			lastError = error;
			if (error.fatal || attempt === retries) break;
			const delay = Math.min(500 * 2 ** (attempt - 1), 8000);
			console.error(
				`  retry ${attempt}/${retries - 1} for ${label} in ${delay}ms: ${error.message}`
			);
			await sleep(delay);
		}
	}
	throw lastError;
}

async function postVoice(studio, token, locale, text) {
	const config = LOCALE_VOICES[locale];
	if (!config) throw new Error(`no voice configured for '${locale}'`);

	const response = await fetch(`${studio}/voice`, {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${token}`,
			'Content-Type': 'application/json'
		},
		body: JSON.stringify({
			text,
			voice: config.voice,
			instruct: config.instruct,
			language: config.language
		}),
		// The first MOSS line loads an 8B checkpoint, so allow a long start.
		signal: AbortSignal.timeout(900_000)
	});

	const body = await response.text();
	if (!response.ok) {
		const retryAfter = Number(response.headers.get('retry-after'));
		const error = new Error(
			`studio /voice ${response.status} for ${locale} '${text}': ${body.slice(0, 500)}`
		);
		error.fatal = response.status === 401 || response.status === 422;
		if (response.status === 409 && Number.isFinite(retryAfter)) await sleep(retryAfter * 1000);
		throw error;
	}
	let take;
	try {
		take = JSON.parse(body);
	} catch {
		throw new Error(
			`studio /voice returned non-JSON for ${locale} '${text}': ${body.slice(0, 200)}`
		);
	}
	if (!take.url) throw new Error(`studio /voice returned no audio url for ${locale} '${text}'`);
	return { url: `${studio}${take.url}`, seconds: take.seconds };
}

async function downloadWav(url, token, file) {
	const response = await fetch(url, {
		headers: { Authorization: `Bearer ${token}` },
		signal: AbortSignal.timeout(120_000)
	});
	if (!response.ok) throw new Error(`downloading ${url} returned ${response.status}`);
	const bytes = Buffer.from(await response.arrayBuffer());
	if (bytes.length < 1000) throw new Error(`downloaded WAV is empty (${bytes.length} bytes)`);
	fs.writeFileSync(file, bytes);
	return bytes.length;
}

function toM4a(input, m4a) {
	try {
		execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '64000', input, m4a], {
			stdio: ['ignore', 'ignore', 'pipe']
		});
	} catch (error) {
		throw new Error(`afconvert failed: ${error.stderr?.toString().trim() || error.message}`);
	}
	if (!fs.existsSync(m4a) || fs.statSync(m4a).size < 500) {
		throw new Error(`afconvert produced an empty m4a at ${m4a}`);
	}
}

/** macOS `say` fallback: one AIFF line, then the same AAC conversion. */
function synthesizeMacos(clip, force) {
	const target = voicePathFor(clip.file);
	if (!force && fs.existsSync(target) && fs.statSync(target).size > 0) {
		return { skipped: true, bytes: fs.statSync(target).size };
	}
	const config = MACOS_VOICES[clip.locale];
	if (!config) {
		throw new Error(`no macOS voice configured for '${clip.locale}'`);
	}

	fs.mkdirSync(path.dirname(target), { recursive: true });
	const temporaryAiff = path.join(os.tmpdir(), `lumi-say-${process.pid}-${Date.now()}.aiff`);
	const partial = `${target}.partial`;
	try {
		execFileSync(
			'say',
			['-v', config.voice, '-r', String(config.rate), '-o', temporaryAiff, clip.text],
			{ stdio: ['ignore', 'ignore', 'pipe'] }
		);
		toM4a(temporaryAiff, partial);
		fs.renameSync(partial, target);
		return { skipped: false, bytes: fs.statSync(target).size };
	} finally {
		fs.rmSync(temporaryAiff, { force: true });
		fs.rmSync(partial, { force: true });
	}
}

async function synthesize(studio, token, clip, force, retries) {
	const target = voicePathFor(clip.file);
	if (!force && fs.existsSync(target) && fs.statSync(target).size > 0) {
		return { skipped: true, bytes: fs.statSync(target).size };
	}

	fs.mkdirSync(path.dirname(target), { recursive: true });
	const temporaryWav = path.join(os.tmpdir(), `lumi-voice-${process.pid}-${Date.now()}.wav`);
	const partial = `${target}.partial`;
	try {
		const take = await withRetries(
			`${clip.locale} '${clip.text.slice(0, 40)}'`,
			retries,
			async () => {
				const result = await postVoice(studio, token, clip.locale, clip.text);
				await downloadWav(result.url, token, temporaryWav);
				return result;
			}
		);
		toM4a(temporaryWav, partial);
		fs.renameSync(partial, target);
		return { skipped: false, bytes: fs.statSync(target).size, seconds: take.seconds };
	} finally {
		fs.rmSync(temporaryWav, { force: true });
		fs.rmSync(partial, { force: true });
	}
}

function formatDuration(seconds) {
	const whole = Math.round(seconds);
	const minutes = Math.floor(whole / 60);
	const rest = whole % 60;
	return `${minutes}m${String(rest).padStart(2, '0')}s`;
}

function pruneUnreferenced(manifest, locales) {
	const referenced = new Set(uniqueVoiceClips(manifest).map((clip) => voicePathFor(clip.file)));
	let removed = 0;
	for (const locale of locales) {
		const directory = path.dirname(voicePathFor(`Voice/${locale}/x.m4a`));
		if (!fs.existsSync(directory)) continue;
		for (const name of fs.readdirSync(directory)) {
			if (!name.endsWith('.m4a')) continue;
			const file = path.join(directory, name);
			if (!referenced.has(file)) {
				fs.rmSync(file);
				removed += 1;
			}
		}
	}
	return removed;
}

function verify(manifest, locales) {
	const missing = [];
	for (const clip of uniqueVoiceClips(manifest)) {
		if (!locales.includes(clip.locale)) continue;
		const file = voicePathFor(clip.file);
		if (!fs.existsSync(file) || fs.statSync(file).size === 0) missing.push(clip.file);
	}
	if (missing.length > 0) {
		throw new Error(
			`${missing.length} voice clips are missing after generation, e.g. ${missing
				.slice(0, 10)
				.join(', ')}`
		);
	}
}

async function main(argv) {
	const options = parseArgs(argv);
	const manifest = readVoiceManifest(options.manifest);
	validateVoiceManifest(manifest);

	const clips = uniqueVoiceClips(manifest).filter((clip) => options.locales.includes(clip.locale));
	const selected = clips.slice(0, options.limit);

	const perLocale = Object.fromEntries(options.locales.map((locale) => [locale, 0]));
	for (const clip of clips) perLocale[clip.locale] += 1;

	console.log(
		`voice: ${selected.length}/${clips.length} unique clips this run ` +
			`(${JSON.stringify(perLocale)}; ${manifest.entries.length} manifest entries, ` +
			`${options.provider} provider)`
	);
	if (options.dryRun) {
		for (const clip of selected.slice(0, 5)) console.log(`  ${clip.file}  ${clip.text}`);
		if (selected.length > 5) console.log(`  … ${selected.length - 5} more`);
		return;
	}

	const macos = options.provider === 'macos';
	const token = macos ? null : studioToken();
	if (!macos) await checkStudio(options.studio);

	const started = Date.now();
	let generated = 0;
	let skipped = 0;
	let bytes = 0;

	for (const [index, clip] of selected.entries()) {
		const result = macos
			? synthesizeMacos(clip, options.force)
			: await synthesize(options.studio, token, clip, options.force, options.retries);
		if (result.skipped) skipped += 1;
		else generated += 1;
		bytes += result.bytes;

		const done = index + 1;
		if (done % 25 === 0 || done === selected.length) {
			const elapsed = (Date.now() - started) / 1000;
			const rate = done / Math.max(elapsed, 0.001);
			const remaining = (selected.length - done) / Math.max(rate, 0.001);
			console.log(
				`  ${done}/${selected.length} ${clip.locale} ` +
					`(${generated} generated, ${skipped} cached) ` +
					`${rate.toFixed(2)}/s, eta ${formatDuration(remaining)}, ${formatDuration(elapsed)} elapsed`
			);
		}
	}

	if (options.prune) {
		const removed = pruneUnreferenced(manifest, options.locales);
		console.log(`  pruned ${removed} unreferenced clips`);
	}

	// `--limit` is only for sampling; a full run must leave every key's clip.
	if (options.limit === Infinity || options.limit >= clips.length)
		verify(manifest, options.locales);

	console.log(
		`voice: generated ${generated}, reused ${skipped}, ${(bytes / 1_000_000).toFixed(1)} MB ` +
			`in ${formatDuration((Date.now() - started) / 1000)}`
	);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	main(process.argv.slice(2)).catch((error) => {
		console.error(`voice: ${error.message}`);
		process.exitCode = 1;
	});
}
