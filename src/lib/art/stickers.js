/**
 * Web key -> sticker image resolver.
 *
 * `art/stickers/sources.json` is the canonical shared sticker index and
 * `stickers.generated.js` is generated from it by
 * `scripts/stickers/build-map.mjs`. Every art key is validated through
 * `describeArtKey` from the iOS registry so unknown keys fail loudly instead
 * of silently falling back; keys without a generated sticker return `null`
 * and existing components keep rendering their legacy SVG.
 */
import { describeArtKey } from '../ios-art/registry.js';
import { JIGSAW_SCENES, STICKER_MAP, STICKER_STYLE_VERSION } from './stickers.generated.js';

export { STICKER_STYLE_VERSION };

/**
 * When true (used by the iOS legacy SVG exporter and `/ios-art?legacy=1`),
 * components render their legacy SVG bodies instead of sticker `<image>` tags
 * so `rsvg-convert` still has real vector art to convert to PDF.
 * @type {boolean}
 */
let legacyRendering = false;

/** @param {boolean} enabled */
export function setLegacyStickerRendering(enabled) {
	legacyRendering = Boolean(enabled);
}

/** @returns {boolean} */
export function isLegacyStickerRendering() {
	return legacyRendering;
}

/**
 * @typedef {object} StickerAsset
 * @property {string} src
 * @property {number} width
 * @property {number} height
 * @property {string} source
 * @property {string} status
 */

/**
 * Resolves one art key to its generated sticker asset, or `null` when the key
 * is valid but has no sticker yet (legacy SVG fallback). Throws for unknown
 * or malformed keys.
 * @param {string} key
 * @returns {StickerAsset | null}
 */
export function stickerForKey(key) {
	if (typeof key !== 'string' || key.length === 0) {
		throw new Error('Art key must be a non-empty string');
	}
	describeArtKey(key);
	if (legacyRendering) return null;
	return STICKER_MAP[key] ?? null;
}

/**
 * @param {string} key
 * @returns {string | null}
 */
export function stickerSrc(key) {
	return stickerForKey(key)?.src ?? null;
}

/**
 * @param {string} key
 * @returns {boolean}
 */
export function hasSticker(key) {
	return stickerForKey(key) !== null;
}

/**
 * Like `stickerForKey` but throws when the key has no generated sticker yet.
 * @param {string} key
 * @returns {StickerAsset}
 */
export function requireSticker(key) {
	const sticker = stickerForKey(key);
	if (!sticker) {
		throw new Error(`No sticker image generated for art key '${key}'`);
	}
	return sticker;
}

/**
 * Whole-scene preview sticker for one jigsaw scene (`sun`, `tree`, `house`,
 * `boat`, `flower`), or `null` when the scene has no sticker (legacy SVG
 * fallback) or legacy rendering is active.
 * @param {string} scene
 * @returns {{ src: string, width: number, height: number, status: string } | null}
 */
export function jigsawSceneSticker(scene) {
	if (typeof scene !== 'string' || scene.length === 0) return null;
	if (legacyRendering) return null;
	return JIGSAW_SCENES[scene] ?? null;
}

/**
 * @param {string} scene
 * @returns {string | null}
 */
export function jigsawSceneSrc(scene) {
	return jigsawSceneSticker(scene)?.src ?? null;
}

/**
 * Builds the registry art key for one jigsaw piece crop.
 * @param {string} scene
 * @param {number} rows
 * @param {number} cols
 * @param {number} row
 * @param {number} col
 * @returns {string}
 */
export function jigsawCropKey(scene, rows, cols, row, col) {
	return `jigsaw.${scene}.${rows}x${cols}.${row}-${col}`;
}

/**
 * Maps the semantic props of the existing art components to the same art key
 * string that `src/lib/ios-art/registry.js` derives for that descriptor.
 * Only components wired to sticker rendering are listed.
 * @param {string} component
 * @param {Record<string, unknown>} props
 * @returns {string | null}
 */
export function artKeyForComponent(component, props) {
	const record = props ?? {};
	switch (component) {
		case 'FruitArt':
			return typeof record.fruit === 'string' ? `fruit.${record.fruit}` : null;
		case 'ShapeArt':
			return typeof record.color === 'string' && typeof record.shape === 'string'
				? `shape.${record.color}.${record.shape}`
				: null;
		case 'KindArt':
			return typeof record.face === 'string' ? `kind.${record.face}` : null;
		case 'WeatherArt':
			return typeof record.weather === 'string' ? `weather.${record.weather}` : null;
		case 'SeasonArt':
			return typeof record.season === 'string' ? `season.${record.season}` : null;
		case 'BodyArt':
			return 'body.figure';
		case 'HomeArt':
			return typeof record.home === 'string' ? `home.${record.home}` : null;
		case 'HomeAnimalArt':
			return typeof record.animal === 'string' ? `homeanimal.${record.animal}` : null;
		case 'FiveSensesArt':
			return typeof record.cue === 'string' ? `senses.${record.cue}` : null;
		case 'StepArt':
			return typeof record.step === 'string' ? `wash.step.${record.step}` : null;
		case 'BatchSceneArt':
			return typeof record.game === 'string' && typeof record.scene === 'string'
				? `batch.${record.game}.${record.scene}`
				: null;
		case 'BunnyFace':
			return typeof record.emotion === 'string' ? `face.${record.emotion}` : null;
		case 'OppositeArt':
			if (typeof record.sky === 'string') return `opposite.sky.${record.sky}`;
			if (typeof record.way === 'string') return `opposite.way.${record.way}`;
			return null;
		default:
			return null;
	}
}
