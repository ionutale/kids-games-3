/**
 * Shared helpers for the native content builders.
 *
 * The builders are build-time tooling: they read the web message files and the
 * pure game modules, then emit the JSON contract that the Swift content loader
 * decodes. Everything here is deterministic so the generated packs are stable.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const MESSAGES_DIR = path.join(ROOT, 'messages');
export const SUPPORTED_LOCALES = Object.freeze(['it', 'ro', 'en', 'de']);

const messageCache = new Map();

export function readMessages(locale) {
	if (!messageCache.has(locale)) {
		const file = path.join(MESSAGES_DIR, `${locale}.json`);
		messageCache.set(locale, JSON.parse(fs.readFileSync(file, 'utf8')));
	}
	return messageCache.get(locale);
}

export function formatMessage(template, values = {}) {
	return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, key) =>
		Object.hasOwn(values, key) ? String(values[key]) : match
	);
}

/** Look up one localized message and fail loudly when a key is missing. */
export function message(locale, key, values) {
	const table = readMessages(locale);
	if (!Object.hasOwn(table, key)) {
		throw new Error(`messages/${locale}.json is missing '${key}'`);
	}
	return formatMessage(table[key], values);
}

/**
 * Deterministic 32-bit PRNG (FNV-1a seed + mulberry32). The same seed always
 * yields the same sequence, so every locale gets an identical structural pack.
 */
export function createRng(seed) {
	let hash = 2166136261 >>> 0;
	for (let index = 0; index < seed.length; index += 1) {
		hash ^= seed.charCodeAt(index);
		hash = Math.imul(hash, 16777619);
	}
	let state = hash >>> 0;
	return function rand() {
		state = (state + 0x6d2b79f5) | 0;
		let value = Math.imul(state ^ (state >>> 15), 1 | state);
		value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
}

export function numberOption(value) {
	return {
		id: `n${value}`,
		label: String(value),
		art: null,
		accessibilityLabel: String(value)
	};
}

export function numberOptions(values) {
	return values.map(numberOption);
}

export function choicePayload(options, correctOptionID, optionLayout = 'row') {
	return {
		kind: 'choice',
		payload: { options, correctOptionID, optionLayout }
	};
}

export function sequencePayload(items, correctOrder, mode = 'order', slots) {
	const payload = { items, correctOrder, mode };
	if (slots !== undefined) payload.slots = slots;
	return { kind: 'sequence', payload };
}

export function scene(layout, items) {
	return { layout, assetKey: null, items };
}

/**
 * One playable round, with the stable id/voiceKey shape promised to the app.
 * `hint` is optional; omit it when the game has no localized hint.
 */
export function makeRound({ gameId, level, roundIndex, prompt, hint, scene: roundScene, payload }) {
	const id = `${gameId}-${level}-${roundIndex + 1}`;
	const round = {
		id,
		prompt,
		voiceKey: `${id}-prompt`,
		scene: roundScene,
		payload
	};
	if (hint) {
		round.hint = { text: hint, voiceKey: `${id}-hint` };
	}
	return round;
}

export function buildLevels(gameId, buildLevel) {
	return Array.from({ length: 10 }, (_, index) => {
		const level = index + 1;
		return {
			level,
			rounds: buildLevel(level, createRng(`${gameId}:${level}`))
		};
	});
}

export function buildGame(locale, { id, spec, levels }) {
	return {
		id,
		area: spec.area,
		isFree: spec.isFree,
		title: message(locale, spec.nameKey),
		kind: spec.kind,
		levels
	};
}

/** Spread `count` items across a horizontal pile centred on `centerX`. */
export function pileItems(prefix, artKey, count, centerX, spread = 0.24, y = 0.55) {
	const items = [];
	const step = count > 1 ? spread / (count - 1) : 0;
	const start = centerX - spread / 2;
	for (let index = 0; index < count; index += 1) {
		items.push({
			id: `${prefix}-${index + 1}`,
			art: { key: artKey },
			x: Number((start + step * index).toFixed(4)),
			y,
			scale: 1
		});
	}
	return items;
}

export function numberRowItems(slots) {
	return slots.map((value, index) => ({
		id: `slot-${index + 1}`,
		label: value === null ? '?' : String(value),
		x: Number(((index + 0.5) / slots.length).toFixed(4)),
		y: 0.5
	}));
}

export function numberCardItems(left, right) {
	return [
		{ id: 'left', label: String(left), x: 0.3, y: 0.5 },
		{ id: 'right', label: String(right), x: 0.7, y: 0.5 }
	];
}
