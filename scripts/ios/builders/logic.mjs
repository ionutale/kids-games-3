/**
 * Native round builders for the Logic games.
 *
 * Each entry in `LOGIC_BUILDERS` turns one web game's pure rules into the
 * Swift `GameContent` JSON contract. `LOGIC_GAME_IDS` is derived from the
 * registry, so the pack writer and tests pick up a new game automatically.
 * This task registers Logic A (8 games); Logic B appends the remaining 13
 * builders and removes their ids from `PENDING_LOGIC_GAME_IDS`.
 */

import { GAME_SPECS } from '../game-specs.mjs';
import {
	buildGame,
	buildLevels,
	choicePayload,
	message,
	makeRound,
	numberOptions,
	readMessages,
	scene,
	SUPPORTED_LOCALES
} from '../round-utils.mjs';
import { enableTypeScriptSourceResolution } from '../ts-resolve.mjs';

import {
	figurePhrase,
	getShapeLevel,
	makeFigureOptions,
	pickFigures
} from '../../../src/lib/color-shapes.ts';
import { WORDS } from '../../../src/lib/letters.ts';
import { dealMemory, faceKey, getMemoryLevel } from '../../../src/lib/memory.ts';
import { getPatternLevel, pickRounds as pickPatternRounds } from '../../../src/lib/pattern.ts';
import { getSidesLevel, pickRounds as pickSidesRounds } from '../../../src/lib/sides.ts';
import { getShapePatternLevel, pickShapeRounds } from '../../../src/lib/shape-pattern.ts';

// `odd-one.ts`, `same-pair.ts` and `shadow-match.ts` have runtime `./feelings.js`
// imports, so they must load after the resolver hook is registered.
enableTypeScriptSourceResolution();
const { getOddLevel, isOddCard, makeBoards } = await import('../../../src/lib/odd-one.ts');
const { getSameLevel, pickSameRounds } = await import('../../../src/lib/same-pair.ts');
const { getShadowLevel, pickRounds: pickShadowRounds } =
	await import('../../../src/lib/shadow-match.ts');

/**
 * The manifest layouts the whole Logic area is allowed to render. Every layout
 * is read from `GAME_SPECS[id].sceneLayout`; anything else fails loudly.
 * Logic B extends this set with `jigsaw`, `itemColumn` and `image`.
 */
const LOGIC_SCENE_LAYOUTS = new Set(['shapeGroup', 'memoryGrid', 'itemRow', 'pattern']);

function assertLogicSceneLayout(id, spec) {
	if (!LOGIC_SCENE_LAYOUTS.has(spec.sceneLayout)) {
		throw new Error(
			`Game '${id}' uses scene layout '${spec.sceneLayout}'; Logic supports ` +
				[...LOGIC_SCENE_LAYOUTS].join(', ')
		);
	}
}

/** Every Logic scene takes its layout from the manifest, never a literal. */
function logicScene(spec, items) {
	return scene(spec.sceneLayout, items);
}

/** The page-side `words()` lookup: a missing message renders as empty text. */
function wordsFor(locale) {
	const table = readMessages(locale);
	return (key) => table[key] ?? '';
}

function fruitLabel(locale, fruit) {
	return WORDS[locale]?.[fruit] ?? fruit;
}

/** The localized name used by the pages' `aria-label`s for a picture card. */
function cardLabel(locale, kind, key, color) {
	if (kind === 'fruit') return fruitLabel(locale, key);
	if (kind === 'color') return message(locale, `color_${key}`);
	if (kind === 'shape') return message(locale, `shape_${key}`);
	if (kind === 'feeling') return message(locale, `emotion_${key}`);
	throw new Error(`Unknown picture kind '${kind}'`);
}

/**
 * Art keys follow the web component that draws the picture:
 * `fruit.<id>` for FruitArt, `shape.<color>.<shape>` for ShapeArt,
 * `face.<emotion>` for BunnyFace and `sides.<shape>` for SidesArt.
 */
function pictureArt(kind, key, color, shape = 'circle') {
	if (kind === 'fruit') return `fruit.${key}`;
	if (kind === 'color') return `shape.${key}.${shape}`;
	if (kind === 'shape') return `shape.${color}.${key}`;
	if (kind === 'feeling') return `face.${key}`;
	throw new Error(`Unknown picture kind '${kind}'`);
}

function figureArt(figure) {
	return `shape.${figure.color}.${figure.shape}`;
}

function rowPosition(index, count) {
	return Number(((index + 0.5) / count).toFixed(4));
}

function buildColorShapes(locale, id, spec) {
	const words = wordsFor(locale);
	const levels = buildLevels(id, (level, rand) => {
		const config = getShapeLevel(level);
		if (!config) throw new Error(`color-shapes has no level ${level}`);
		const figures = pickFigures(config, rand);

		return figures.map((target, roundIndex) => {
			const options = makeFigureOptions(config, target, rand).map((figure) => {
				const phrase = figurePhrase(words, locale, figure, true);
				return {
					id: `figure-${figure.color}-${figure.shape}`,
					// The web buttons show only the figure; the phrase is the aria-label.
					label: null,
					art: { key: figureArt(figure) },
					accessibilityLabel: phrase
				};
			});
			const phrase = figurePhrase(words, locale, target, config.fullPrompt);
			const prompt = message(
				locale,
				config.fullPrompt ? 'shapes_prompt_full' : 'shapes_prompt_color',
				{ phrase }
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt,
				hint: message(locale, 'shapes_hint_look'),
				scene: logicScene(
					spec,
					options.map((option, index) => ({
						id: option.id,
						label: null,
						art: option.art,
						x: rowPosition(index, options.length),
						y: 0.5,
						scale: 1
					}))
				),
				payload: choicePayload(options, `figure-${target.color}-${target.shape}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/**
 * Memory is one board per level, not three rounds. Each card carries the
 * `faceKey` as `pairID` so the app can match a pair without re-deriving it.
 */
function buildMemory(locale, id, spec) {
	const words = wordsFor(locale);
	const levels = buildLevels(id, (level, rand) => {
		const config = getMemoryLevel(level);
		if (!config) throw new Error(`memory has no level ${level}`);
		const dealt = dealMemory(config.faces, rand);
		const pairs = config.faces.length;
		const columns = dealt.length <= 4 ? 2 : dealt.length <= 6 ? 3 : 4;
		const cards = dealt.map((face, index) => ({
			id: `card-${index + 1}`,
			pairID: faceKey(face),
			label:
				face.kind === 'fruit'
					? fruitLabel(locale, face.fruit)
					: figurePhrase(words, locale, face, true),
			art: {
				key: face.kind === 'fruit' ? `fruit.${face.fruit}` : figureArt(face)
			}
		}));

		return [
			makeRound({
				gameId: id,
				level,
				roundIndex: 0,
				prompt: message(locale, 'memory_prompt'),
				hint: message(locale, 'memory_hint'),
				scene: logicScene(spec, []),
				payload: { kind: 'memory', payload: { cards, columns, pairs } }
			})
		];
	});
	return buildGame(locale, { id, spec, levels });
}

function buildOddOne(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getOddLevel(level);
		if (!config) throw new Error(`odd-one has no level ${level}`);
		const boards = makeBoards(config, rand);

		return boards.map((board, roundIndex) => {
			const options = board.cards.map((card, index) => ({
				id: `card-${index}`,
				label: null,
				art: { key: pictureArt(board.kind, card.key, board.color, board.shape) },
				accessibilityLabel: cardLabel(locale, board.kind, card.key, board.color)
			}));
			const answerIndex = board.cards.findIndex((card) => isOddCard(board, card));

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'odd_prompt'),
				hint: message(locale, 'odd_hint'),
				scene: logicScene(
					spec,
					options.map((option, index) => ({
						id: option.id,
						label: null,
						art: option.art,
						x: rowPosition(index, options.length),
						y: 0.5,
						scale: 1
					}))
				),
				payload: choicePayload(options, `card-${answerIndex}`, 'grid')
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildPattern(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getPatternLevel(level);
		if (!config) throw new Error(`pattern has no level ${level}`);
		const rounds = pickPatternRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const slots = round.shown.length + 1;
			const items = [
				...round.shown.map((color, index) => ({
					id: `color-${index + 1}`,
					label: null,
					art: { key: `shape.${color}.circle` },
					x: rowPosition(index, slots),
					y: 0.42,
					scale: 1
				})),
				{ id: 'blank', label: '?', x: rowPosition(round.shown.length, slots), y: 0.42, scale: 1 }
			];
			const options = round.options.map((color) => ({
				id: `color-${color}`,
				label: null,
				art: { key: `shape.${color}.circle` },
				accessibilityLabel: message(locale, `color_${color}`)
			}));

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'pat_prompt'),
				hint: message(locale, 'pat_hint'),
				scene: logicScene(spec, items),
				payload: choicePayload(options, `color-${round.answer}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildSides(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getSidesLevel(level);
		if (!config) throw new Error(`sides has no level ${level}`);
		const rounds = pickSidesRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'sides_prompt'),
				hint: message(locale, 'sides_hint'),
				scene: logicScene(spec, [
					{ id: 'shape', art: { key: `sides.${round.shape}` }, x: 0.5, y: 0.42, scale: 1.3 }
				]),
				payload: choicePayload(numberOptions(round.options), `n${round.answer}`)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildShapePattern(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getShapePatternLevel(level);
		if (!config) throw new Error(`shape-pattern has no level ${level}`);
		const rounds = pickShapeRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const slots = round.shown.length + 1;
			const items = [
				...round.shown.map((shape, index) => ({
					id: `shape-${index + 1}`,
					label: null,
					art: { key: `shape.yellow.${shape}` },
					x: rowPosition(index, slots),
					y: 0.42,
					scale: 1
				})),
				{ id: 'blank', label: '?', x: rowPosition(round.shown.length, slots), y: 0.42, scale: 1 }
			];
			const options = round.options.map((shape) => ({
				id: `shape-${shape}`,
				label: null,
				art: { key: `shape.yellow.${shape}` },
				accessibilityLabel: message(locale, `shape_${shape}`)
			}));

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'shp_prompt'),
				hint: message(locale, 'shp_hint'),
				scene: logicScene(spec, items),
				payload: choicePayload(options, `shape-${round.answer}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildSamePair(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getSameLevel(level);
		if (!config) throw new Error(`same-pair has no level ${level}`);
		const rounds = pickSameRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const sides = [
				{ id: 'left', key: round.left, x: 0.3 },
				{ id: 'right', key: round.right, x: 0.7 }
			].map((side) => ({
				id: side.id,
				label: null,
				art: { key: pictureArt(round.kind, side.key, 'yellow') },
				x: side.x,
				y: 0.5,
				scale: 1.2
			}));
			const options = [
				{ id: 'same', label: message(locale, 'same_yes') },
				{ id: 'different', label: message(locale, 'same_no') }
			].map((option) => ({
				...option,
				art: null,
				accessibilityLabel: option.label
			}));

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'same_prompt'),
				hint: message(locale, 'same_hint'),
				scene: logicScene(spec, sides),
				payload: choicePayload(options, round.same ? 'same' : 'different')
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildShadowMatch(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getShadowLevel(level);
		if (!config) throw new Error(`shadow-match has no level ${level}`);
		const rounds = pickShadowRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const options = round.options.map((key) => ({
				id: `picture-${key}`,
				label: null,
				art: { key: pictureArt(round.kind, key, round.color) },
				accessibilityLabel: cardLabel(locale, round.kind, key, round.color)
			}));

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'shadow_prompt'),
				hint: message(locale, 'shadow_hint'),
				scene: logicScene(spec, [
					{
						id: 'shadow',
						// The web silhouettes the answer picture with a CSS filter; the
						// `shadow.` prefix lets the native art registry render that variant.
						art: { key: `shadow.${pictureArt(round.kind, round.answer, round.color)}` },
						x: 0.5,
						y: 0.36,
						scale: 1.5
					}
				]),
				payload: choicePayload(options, `picture-${round.answer}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/**
 * Per-game registry. Adding a builder here automatically adds the game to
 * `LOGIC_GAME_IDS`; the pack writer and the tests iterate the registry.
 */
const LOGIC_BUILDERS = {
	'color-shapes': buildColorShapes,
	memory: buildMemory,
	'odd-one': buildOddOne,
	pattern: buildPattern,
	sides: buildSides,
	'shape-pattern': buildShapePattern,
	'same-pair': buildSamePair,
	'shadow-match': buildShadowMatch
};

export const LOGIC_GAME_IDS = Object.freeze(Object.keys(LOGIC_BUILDERS));

/** The Logic B games, in manifest order. Task 7B registers them. */
export const PENDING_LOGIC_GAME_IDS = Object.freeze([
	'jigsaw',
	'position',
	'complete-set',
	'above-below',
	'left-right',
	'sort-color',
	'sort-kind',
	'follow-path',
	'in-on-under',
	'front-behind',
	'near-far',
	'inside-outside',
	'up-down'
]);

export function buildLogicGame(locale, id) {
	const builder = LOGIC_BUILDERS[id];
	if (!builder) throw new Error(`No Logic builder registered for '${id}'`);
	const spec = GAME_SPECS[id];
	if (!spec) throw new Error(`Game '${id}' is not in the manifest`);
	assertLogicSceneLayout(id, spec);
	return builder(locale, id, spec);
}

/**
 * Build the Logic games for one locale. Callers get every registered game
 * unless they pass an explicit id list.
 */
export function buildLogic(locale, gameIds = LOGIC_GAME_IDS) {
	if (!SUPPORTED_LOCALES.includes(locale)) {
		throw new Error(`Unsupported locale '${locale}' (expected ${SUPPORTED_LOCALES.join(', ')})`);
	}
	const ids = [...gameIds];
	if (ids.length === 0) throw new Error('buildLogic needs at least one game id');
	for (const id of ids) {
		if (!LOGIC_BUILDERS[id]) throw new Error(`No Logic builder registered for '${id}'`);
	}
	return ids.map((id) => buildLogicGame(locale, id));
}
