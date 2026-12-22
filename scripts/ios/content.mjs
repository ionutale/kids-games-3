import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { GAME_SPECS } from './game-specs.mjs';
import { buildDaily, DAILY_GAME_IDS } from './builders/daily.mjs';
import { buildLetters, LETTER_GAME_IDS } from './builders/letters.mjs';
import { buildLogic, LOGIC_GAME_IDS } from './builders/logic.mjs';
import { buildNumbers, NUMBER_GAME_IDS } from './builders/numbers.mjs';
import { buildWorld, WORLD_GAME_IDS } from './builders/world.mjs';
import { message, SUPPORTED_LOCALES } from './round-utils.mjs';
import { redesignCopy } from './redesign-copy.mjs';
import { voiceFilePath } from './voice-manifest.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const CONTENT_DIR = path.join(ROOT, 'ios/Generated/Content');
export const MANIFEST_PATH = path.join(CONTENT_DIR, 'manifest.json');
export const VOICE_PATH = path.join(CONTENT_DIR, 'voice.json');

/**
 * The UI copy the native shell reads while playing. Every key is a web
 * `messages/<locale>.json` key, so the native shell and the web never drift.
 * `level`, `hint2` and `lockedDetail` keep their `{n}` / `{count}` placeholders;
 * the shell formats them.
 */
export const UI_MESSAGE_KEYS = Object.freeze([
	'level',
	'locked',
	'help',
	'back',
	'play',
	'hint1',
	'hint2',
	'correctTap',
	'tryAgain',
	'cheer',
	'levelComplete',
	'nextLevel',
	'replay',
	'allLevels',
	'mute',
	'unmute',
	'language',
	'newLevel',
	'chooseLevel',
	'finishGame',
	'lockedDetail',
	// Home, areas and browsing (Task 19). Every title on Home comes from
	// here so the native shell never hardcodes chrome.
	'continuePlaying',
	'allGames',
	'allAreas',
	'areaNumbers',
	'areaLetters',
	'areaLogic',
	'areaWorld',
	'areaDaily',
	'contentError',
	// Game shell (Task 20). Choice rounds ship now; the remaining payload
	// kinds render this friendly waiting state until Tasks 21/22.
	'gameUnavailable',
	// Parental gate (Task 18). Grown-up copy stays in the same pack so the
	// native shell never hardcodes UI chrome.
	'grownUpsTitle',
	'grownUpsPrompt',
	'cancel',
	// Direct paywall (Task 18).
	'paywallTitle',
	'paywallSubtitle',
	'paywallFeature1',
	'paywallFeature2',
	'paywallFeature3',
	'paywallBuy',
	'paywallRestore',
	'paywallRestoring',
	'paywallRestoreSuccess',
	'paywallRestoreEmpty',
	'paywallPurchaseFailed',
	'paywallFamily',
	'paywallPrivacy',
	'paywallSupport',
	'paywallClose',
	'paywallLoading',
	'paywallStoreUnavailable',
	// Grown-ups settings (Task 23). Reuses `grownUpsTitle`, `language`,
	// `paywallRestore*`, `paywallPrivacy`, `paywallSupport`, `paywallClose`,
	// `cancel` and `mute`/`unmute` from the gate/paywall above.
	'sound',
	'systemLanguage',
	'resetProgress',
	'resetProgressMessage',
	'reset',
	'version'
]);

/** Feedback phrases the voice generator speaks after an answer or a level. */
export const FEEDBACK_VOICE_KEYS = Object.freeze([
	'correctTap',
	'tryAgain',
	'cheer',
	'levelComplete',
	'finishGame'
]);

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

/** Letters packs live beside, never on top of, the Numbers packs. */
export function lettersContentPath(locale) {
	return path.join(CONTENT_DIR, `letters.${locale}.json`);
}

/** Logic packs live beside, never on top of, the Numbers and Letters packs. */
export function logicContentPath(locale) {
	return path.join(CONTENT_DIR, `logic.${locale}.json`);
}

/** World packs live beside the other areas; the full pack merges them. */
export function worldContentPath(locale) {
	return path.join(CONTENT_DIR, `world.${locale}.json`);
}

/** Daily packs live beside the other areas; the full pack merges them. */
export function dailyContentPath(locale) {
	return path.join(CONTENT_DIR, `daily.${locale}.json`);
}

function assertLocale(locale) {
	if (!SUPPORTED_LOCALES.includes(locale)) {
		throw new Error(`Unsupported locale '${locale}' (expected ${SUPPORTED_LOCALES.join(', ')})`);
	}
}

/** Every shell string for one locale, in a stable order. */
export function buildUIValues(locale) {
	assertLocale(locale);
	const values = {};
	for (const key of UI_MESSAGE_KEYS) {
		values[key] = message(locale, key);
	}
	return values;
}

/**
 * Adds the redesigned per-game helper pill and stage-1 help copy (localized)
 * to every game that has them. Games without copy keep their exact legacy
 * shape; `helper`/`help` are omitted rather than emitted as null so older
 * fixtures and strict decoders stay byte-compatible.
 */
export function withRedesignCopy(games, locale) {
	assertLocale(locale);
	return games.map((game) => {
		const copy = redesignCopy(locale, game.id);
		if (!copy) return game;
		const out = { ...game };
		if (copy.helper) out.helper = copy.helper;
		if (copy.help) out.help = copy.help;
		return out;
	});
}

function buildPack(locale, games) {
	assertLocale(locale);
	return {
		schemaVersion: 1,
		locale,
		ui: { values: buildUIValues(locale) },
		games: withRedesignCopy(games, locale)
	};
}

function writePack(pack, file) {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, `${JSON.stringify(pack, null, 2)}\n`);
	return file;
}

/**
 * Every game in manifest order. The area builders are independent, so merge
 * them by id and reorder from the manifest instead of trusting concatenation.
 */
export function buildAllGames(locale) {
	assertLocale(locale);
	const built = [
		...buildNumbers(locale),
		...buildLetters(locale),
		...buildLogic(locale),
		...buildWorld(locale),
		...buildDaily(locale)
	];

	const byId = new Map(built.map((game) => [game.id, game]));
	if (byId.size !== built.length) {
		throw new Error(`Full pack has duplicate game ids for '${locale}'`);
	}

	const games = Object.keys(GAME_SPECS).map((id) => {
		const game = byId.get(id);
		if (!game) throw new Error(`Full pack for '${locale}' is missing '${id}'`);
		return game;
	});

	if (built.length !== games.length) {
		const extra = built.map((game) => game.id).filter((id) => !Object.hasOwn(GAME_SPECS, id));
		throw new Error(`Full pack for '${locale}' has unknown games: ${extra.join(', ')}`);
	}

	return games;
}

/** The full 98-game pack for one locale, in manifest order. */
export function buildFullContentPack(locale) {
	return buildPack(locale, buildAllGames(locale));
}

/**
 * Writes the full pack to `content.<locale>.json`, the file the app bundle
 * loads. The per-area partial writers below remain for inspecting one area.
 */
export function writeFullContentPack(locale, file = contentPath(locale)) {
	return writePack(buildFullContentPack(locale), file);
}

/**
 * A partial content pack for one locale. The Numbers pack keeps its historical
 * `content.<locale>.json` path for inspection; `pnpm ios:content` rewrites that
 * file with the full pack, so rerun it after a `--numbers` inspection.
 */
export function buildContentPack(locale, gameIds = NUMBER_GAME_IDS) {
	return buildPack(locale, buildNumbers(locale, gameIds));
}

export function writeContentPack(locale, file = contentPath(locale), gameIds = NUMBER_GAME_IDS) {
	return writePack(buildContentPack(locale, gameIds), file);
}

/** The Letters partial pack (all 16 games), written to `letters.<locale>.json`. */
export function buildLettersPack(locale, gameIds = LETTER_GAME_IDS) {
	return buildPack(locale, buildLetters(locale, gameIds));
}

export function writeLettersPack(
	locale,
	file = lettersContentPath(locale),
	gameIds = LETTER_GAME_IDS
) {
	return writePack(buildLettersPack(locale, gameIds), file);
}

/** The Logic partial pack (all 21 games), written to `logic.<locale>.json`. */
export function buildLogicPack(locale, gameIds = LOGIC_GAME_IDS) {
	return buildPack(locale, buildLogic(locale, gameIds));
}

export function writeLogicPack(locale, file = logicContentPath(locale), gameIds = LOGIC_GAME_IDS) {
	return writePack(buildLogicPack(locale, gameIds), file);
}

/** The World partial pack (all 27 games), written to `world.<locale>.json`. */
export function buildWorldPack(locale, gameIds = WORLD_GAME_IDS) {
	return buildPack(locale, buildWorld(locale, gameIds));
}

export function writeWorldPack(locale, file = worldContentPath(locale), gameIds = WORLD_GAME_IDS) {
	return writePack(buildWorldPack(locale, gameIds), file);
}

/** The Daily partial pack (all 15 games), written to `daily.<locale>.json`. */
export function buildDailyPack(locale, gameIds = DAILY_GAME_IDS) {
	return buildPack(locale, buildDaily(locale, gameIds));
}

export function writeDailyPack(locale, file = dailyContentPath(locale), gameIds = DAILY_GAME_IDS) {
	return writePack(buildDailyPack(locale, gameIds), file);
}

/**
 * One locale's voice lines: every game title and description, every round
 * prompt and hint (by the pack's `voiceKey`), and the feedback phrases. Task 14
 * reads this manifest, calls the local studio and writes the m4a clips.
 */
export function buildVoiceEntries(locale, pack = buildFullContentPack(locale)) {
	assertLocale(locale);

	const entries = [];
	const add = (key, text) => {
		if (typeof text !== 'string' || text.trim().length === 0) {
			throw new Error(`Voice key '${key}' has no text for '${locale}'`);
		}
		entries.push({ key, locale, text, file: voiceFilePath(locale, text) });
	};

	for (const game of pack.games) {
		const spec = GAME_SPECS[game.id];
		if (!spec) throw new Error(`Voice game '${game.id}' is not in the manifest`);

		add(`game.${game.id}.title`, game.title);
		add(`game.${game.id}.description`, message(locale, spec.descKey));

		for (const level of game.levels) {
			for (const round of level.rounds) {
				add(round.voiceKey, round.prompt);
				if (round.hint?.voiceKey) add(round.hint.voiceKey, round.hint.text);
			}
		}
	}

	for (const key of FEEDBACK_VOICE_KEYS) {
		add(`ui.${key}`, message(locale, key));
	}

	return entries;
}

/** The four-locale voice manifest. Pass prebuilt packs to avoid rebuilding. */
export function buildVoiceManifest(
	packs = SUPPORTED_LOCALES.map((locale) => buildFullContentPack(locale))
) {
	const entries = packs.flatMap((pack) => buildVoiceEntries(pack.locale, pack));
	return { schemaVersion: 1, entries };
}

export function writeVoiceManifest(file = VOICE_PATH, packs) {
	return writePack(buildVoiceManifest(packs), file);
}

/**
 * The app only needs the full `content.<locale>.json` packs plus `voice.json`
 * and `manifest.json`. Remove per-area partial packs from a previous
 * inspection run so the folder reference does not ship them.
 */
function removePartialPacks(dir = CONTENT_DIR) {
	if (!fs.existsSync(dir)) return;
	const pattern = /^(letters|logic|world|daily)\.(it|ro|en|de)\.json$/;
	for (const file of fs.readdirSync(dir)) {
		if (pattern.test(file)) fs.rmSync(path.join(dir, file));
	}
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	if (process.argv.includes('--numbers')) {
		for (const locale of SUPPORTED_LOCALES) {
			console.log(`Wrote ${writeContentPack(locale)}`);
		}
		console.log('Wrote the Numbers-only packs; run `pnpm ios:content` to restore the full packs.');
	} else if (process.argv.includes('--letters')) {
		for (const locale of SUPPORTED_LOCALES) {
			console.log(`Wrote ${writeLettersPack(locale)}`);
		}
	} else if (process.argv.includes('--logic')) {
		for (const locale of SUPPORTED_LOCALES) {
			console.log(`Wrote ${writeLogicPack(locale)}`);
		}
	} else if (process.argv.includes('--world')) {
		for (const locale of SUPPORTED_LOCALES) {
			console.log(`Wrote ${writeWorldPack(locale)}`);
		}
	} else if (process.argv.includes('--daily')) {
		for (const locale of SUPPORTED_LOCALES) {
			console.log(`Wrote ${writeDailyPack(locale)}`);
		}
	} else {
		const packs = [];
		for (const locale of SUPPORTED_LOCALES) {
			const pack = buildFullContentPack(locale);
			packs.push(pack);
			console.log(`Wrote ${writePack(pack, contentPath(locale))}`);
		}
		console.log(`Wrote ${writeVoiceManifest(VOICE_PATH, packs)}`);
		console.log(`Wrote ${writeManifest()}`);
		removePartialPacks();
	}
}
