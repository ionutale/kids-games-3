/**
 * Native round builders for the Logic games.
 *
 * Each entry in `LOGIC_BUILDERS` turns one web game's pure rules into the
 * Swift `GameContent` JSON contract. `LOGIC_GAME_IDS` is derived from the
 * registry, so the pack writer and tests pick up a new game automatically.
 * All 21 Logic games are registered here: Logic A (8) and Logic B (13).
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

import { getAboveLevel, pickRounds as pickAboveRounds } from '../../../src/lib/above-below.ts';
import {
	getSetLevel,
	isFruitFace,
	pickRounds as pickSetRounds
} from '../../../src/lib/complete-set.ts';
import {
	getFrontBehindLevel,
	pickRounds as pickFrontBehindRounds
} from '../../../src/lib/front-behind.ts';
import { getJigsawLevel, pickRounds as pickJigsawRounds } from '../../../src/lib/jigsaw.ts';
import { getPathLevel, pickRounds as pickPathRounds } from '../../../src/lib/follow-path.ts';
import {
	getInOnUnderLevel,
	pickRounds as pickInOnUnderRounds
} from '../../../src/lib/in-on-under.ts';
import {
	getInsideOutsideLevel,
	pickRounds as pickInsideOutsideRounds
} from '../../../src/lib/inside-outside.ts';
import {
	getLeftRightLevel,
	pickRounds as pickLeftRightRounds
} from '../../../src/lib/left-right.ts';
import { getNearFarLevel, pickRounds as pickNearFarRounds } from '../../../src/lib/near-far.ts';
import { getPositionLevel, pickRounds as pickPositionRounds } from '../../../src/lib/position.ts';
import { getSortLevel, pickRounds as pickSortRounds } from '../../../src/lib/sort-color.ts';
import { getKindLevel, pickRounds as pickKindRounds } from '../../../src/lib/sort-kind.ts';
import { getUpDownLevel, pickRounds as pickUpDownRounds } from '../../../src/lib/up-down.ts';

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
 */
const LOGIC_SCENE_LAYOUTS = new Set([
	'shapeGroup',
	'memoryGrid',
	'itemRow',
	'itemColumn',
	'pattern',
	'jigsaw',
	'path',
	'image'
]);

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

/** An `image` scene resolves one exported asset instead of drawing items. */
function imageScene(id, spec, assetKey) {
	if (spec.sceneLayout !== 'image') {
		throw new Error(`Game '${id}' must use the image layout for '${assetKey}'`);
	}
	return { ...scene(spec.sceneLayout, []), assetKey };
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

/*
 * Logic B art namespaces, all keyed by the web component that draws them:
 * `set.<face>` (SetFaceArt for ball/star/heart/block; fruit faces use `fruit.*`),
 * `kind.<face>` (KindArt), `path.<layout>` (PathArt),
 * `leftright.<side>.<cue>.<subtle|bold>` (LeftRightArt),
 * `batch.<game>.<scene>` (BatchSceneArt, in-on-under/front-behind),
 * `nearfar.<scene>` (NearFarArt), `insideoutside.<scene>` (InsideOutsideArt),
 * `updown.<scene>` (UpDownArt) and
 * `jigsaw.<scene>.<rows>x<cols>.<row>-<col>` (the picture fragment behind one
 * JigsawPiece). The grid is part of the key because the web crops the scene
 * proportionally to the board, so the same scene/slot on a different grid is a
 * different image. Image scenes put those keys in `assetKey`.
 */

function rowPosition(index, count) {
	return Number(((index + 0.5) / count).toFixed(4));
}

/** Text answers carry the visible word and the same accessible name. */
function textOption(id, label) {
	return { id, label, art: null, accessibilityLabel: label };
}

/**
 * `SetFaceArt` draws fruit faces with FruitArt and the other four faces itself,
 * so fruit faces reuse the `fruit.*` namespace used by the other Logic games.
 */
function setFaceArt(face) {
	return isFruitFace(face) ? `fruit.${face}` : `set.${face}`;
}

function setFaceLabel(locale, face) {
	if (isFruitFace(face)) return fruitLabel(locale, face);
	if (face === 'ball') return message(locale, 'kind_face_ball');
	if (face === 'star') return message(locale, 'shape_star');
	if (face === 'heart') return message(locale, 'shape_heart');
	if (face === 'block') return message(locale, 'kind_face_block');
	throw new Error(`Unknown set face '${face}'`);
}

/** `KindArt` draws all eighteen faces; the bucket labels are the three kinds. */
function kindFaceLabel(locale, face) {
	return message(locale, `kind_face_${face}`);
}

function kindBucketLabel(locale, kind) {
	return message(locale, `kind_${kind}`);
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
				scene: logicScene(spec, []),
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
				scene: logicScene(spec, []),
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
 * Jigsaw is the only free Logic B game. The payload carries one piece per board
 * slot (the web deals the same pieces into a tray), in the web's scrambled tray
 * order. Each piece art key is `jigsaw.<scene>.<rows>x<cols>.<row>-<col>` so
 * Task 13 can draw the matching picture fragment behind native tabs; the grid is
 * in the key because the fragment is a proportional crop of the scene. The board
 * slots use the web's `<row>-<col>` ids.
 */
function buildJigsaw(locale, id, spec) {
	if (spec.sceneLayout !== 'jigsaw') {
		throw new Error(`Game '${id}' must use the jigsaw layout`);
	}
	const levels = buildLevels(id, (level, rand) => {
		const config = getJigsawLevel(level);
		if (!config) throw new Error(`jigsaw has no level ${level}`);
		const rounds = pickJigsawRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const slotIDs = round.pieces.map((piece) => piece.id);
			const pieceByID = new Map(round.pieces.map((piece) => [piece.id, piece]));
			const pieces = round.tray.map((pieceID) => {
				const piece = pieceByID.get(pieceID);
				if (!piece) throw new Error(`jigsaw tray references unknown piece '${pieceID}'`);
				return {
					id: piece.id,
					slotID: piece.id,
					art: { key: `jigsaw.${round.scene}.${round.rows}x${round.cols}.${piece.id}` }
				};
			});

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'jigsaw_prompt'),
				hint: message(locale, 'jigsaw_hint'),
				scene: logicScene(spec, []),
				payload: {
					kind: 'jigsaw',
					payload: {
						pieces,
						board: { columns: round.cols, rows: round.rows, slotIDs }
					}
				}
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/**
 * The web shows a row of the same fruit and asks for a place in the row. The
 * tappable fruits are the choice options, so the scene stays empty and the row
 * is never rendered twice.
 */
function buildPosition(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getPositionLevel(level);
		if (!config) throw new Error(`position has no level ${level}`);
		const rounds = pickPositionRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const options = Array.from({ length: round.length }, (_, index) => ({
				id: `slot-${index + 1}`,
				label: null,
				art: { key: `fruit.${config.fruit}` },
				// The web aria-label is the position number; every fruit is identical.
				accessibilityLabel: String(index + 1)
			}));

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, `pos_${round.ask}`),
				hint: message(locale, `pos_hint_${round.ask}`),
				scene: logicScene(spec, []),
				payload: choicePayload(options, `slot-${round.answerIndex + 1}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/**
 * Two matching faces sit in the scene with a `?` slot; the tappable pictures are
 * the options. This mirrors the web's `set-row` + `set-answers` split.
 */
function buildCompleteSet(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getSetLevel(level);
		if (!config) throw new Error(`complete-set has no level ${level}`);
		const rounds = pickSetRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const slots = round.shown.length + 1;
			const items = round.shown.map((face, index) => ({
				id: `shown-${index + 1}`,
				label: null,
				art: { key: setFaceArt(face) },
				x: rowPosition(index, slots),
				y: 0.42,
				scale: 1
			}));
			items.push({
				id: 'blank',
				label: '?',
				x: rowPosition(round.shown.length, slots),
				y: 0.42,
				scale: 1
			});

			const options = round.options.map((face) => ({
				id: `face-${face}`,
				label: null,
				art: { key: setFaceArt(face) },
				accessibilityLabel: setFaceLabel(locale, face)
			}));

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'set_prompt'),
				hint: message(locale, 'set_hint'),
				scene: logicScene(spec, items),
				payload: choicePayload(options, `face-${round.answer}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/**
 * The three-fruit stack lives in the scene; the answers are the position words.
 * The web taps a fruit, but the controller ruling allows a spatial scene with
 * text options, and this keeps the picture set from being duplicated.
 */
function buildAboveBelow(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getAboveLevel(level);
		if (!config) throw new Error(`above-below has no level ${level}`);
		const rounds = pickAboveRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const items = round.items.map((fruit, index) => ({
				id: `fruit-${index + 1}`,
				label: null,
				art: { key: `fruit.${fruit}` },
				x: 0.5,
				y: Number((0.22 + index * 0.28).toFixed(4)),
				scale: 1.2
			}));
			const options = ['above', 'below', 'between'].map((spot) =>
				textOption(spot, message(locale, `above_${spot}`))
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'above_prompt', {
					place: message(locale, `above_${round.ask}`)
				}),
				hint: message(locale, 'above_hint'),
				scene: logicScene(spec, items),
				payload: choicePayload(options, round.ask)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildLeftRight(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getLeftRightLevel(level);
		if (!config) throw new Error(`left-right has no level ${level}`);
		const rounds = pickLeftRightRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const weight = round.subtle ? 'subtle' : 'bold';
			const options = round.options.map((side) =>
				textOption(side, side === 'left' ? message(locale, 'lr_left') : message(locale, 'lr_right'))
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'lr_prompt'),
				hint: message(locale, 'lr_hint'),
				scene: imageScene(id, spec, `leftright.${round.side}.${round.cue}.${weight}`),
				payload: choicePayload(options, round.answer)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/** Loose shapes are the sort items; the buckets are the colors. */
function buildSortColor(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getSortLevel(level);
		if (!config) throw new Error(`sort-color has no level ${level}`);
		const rounds = pickSortRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const buckets = round.buckets.map((color) => ({
				id: color,
				label: message(locale, `color_${color}`),
				art: null
			}));
			const items = round.items.map((item, index) => ({
				id: `item-${index + 1}`,
				label: null,
				art: { key: `shape.${item.color}.${item.shape}` },
				accessibilityLabel: message(locale, `color_${item.color}`)
			}));
			const correctBucket = Object.fromEntries(
				round.items.map((item, index) => [`item-${index + 1}`, item.color])
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'sort_prompt'),
				hint: message(locale, 'sort_hint'),
				scene: logicScene(spec, []),
				payload: { kind: 'sort', payload: { items, buckets, correctBucket } }
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/** Loose pictures are the sort items; the buckets are the three kinds. */
function buildSortKind(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getKindLevel(level);
		if (!config) throw new Error(`sort-kind has no level ${level}`);
		const rounds = pickKindRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const buckets = round.buckets.map((kind) => ({
				id: kind,
				label: kindBucketLabel(locale, kind),
				art: null
			}));
			const items = round.items.map((item, index) => ({
				id: `item-${index + 1}`,
				label: null,
				art: { key: `kind.${item.face}` },
				accessibilityLabel: kindFaceLabel(locale, item.face)
			}));
			const correctBucket = Object.fromEntries(
				round.items.map((item, index) => [`item-${index + 1}`, item.kind])
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'kind_prompt'),
				hint: message(locale, 'kind_hint'),
				scene: logicScene(spec, []),
				payload: { kind: 'sort', payload: { items, buckets, correctBucket } }
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/** One `PathArt` fork in the scene; the four directions are text answers. */
function buildFollowPath(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getPathLevel(level);
		if (!config) throw new Error(`follow-path has no level ${level}`);
		const rounds = pickPathRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const options = round.options.map((dir) => textOption(dir, message(locale, `path_${dir}`)));

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'path_prompt'),
				hint: message(locale, 'path_hint'),
				scene: logicScene(spec, [
					{
						id: 'fork',
						art: { key: `path.${round.layout}` },
						x: 0.5,
						y: 0.5,
						scale: 1.2
					}
				]),
				payload: choicePayload(options, round.answer)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/** `BatchSceneArt game="in-on-under" scene=…`; answers are in/on/under. */
function buildInOnUnder(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getInOnUnderLevel(level);
		if (!config) throw new Error(`in-on-under has no level ${level}`);
		const rounds = pickInOnUnderRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const options = round.options.map((value) =>
				textOption(value, message(locale, `inonunder_${value}`))
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'inonunder_prompt'),
				hint: message(locale, 'inonunder_hint'),
				scene: imageScene(id, spec, `batch.in-on-under.${round.scene}`),
				payload: choicePayload(options, round.answer)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/** `BatchSceneArt game="front-behind" scene=…`; answers are front/behind. */
function buildFrontBehind(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getFrontBehindLevel(level);
		if (!config) throw new Error(`front-behind has no level ${level}`);
		const rounds = pickFrontBehindRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const options = round.options.map((value) =>
				textOption(
					value,
					value === 'front'
						? message(locale, 'frontbehind_front')
						: message(locale, 'frontbehind_behind')
				)
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'frontbehind_prompt'),
				hint: message(locale, 'frontbehind_hint'),
				scene: imageScene(id, spec, `batch.front-behind.${round.scene}`),
				payload: choicePayload(options, round.answer)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildNearFar(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getNearFarLevel(level);
		if (!config) throw new Error(`near-far has no level ${level}`);
		const rounds = pickNearFarRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const options = round.options.map((value) =>
				textOption(
					value,
					value === 'near' ? message(locale, 'nearfar_near') : message(locale, 'nearfar_far')
				)
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'nearfar_prompt'),
				hint: message(locale, 'nearfar_hint'),
				scene: imageScene(id, spec, `nearfar.${round.scene}`),
				payload: choicePayload(options, round.answer)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildInsideOutside(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getInsideOutsideLevel(level);
		if (!config) throw new Error(`inside-outside has no level ${level}`);
		const rounds = pickInsideOutsideRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const options = round.options.map((value) =>
				textOption(
					value,
					value === 'inside' ? message(locale, 'inout_inside') : message(locale, 'inout_outside')
				)
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'inout_prompt'),
				hint: message(locale, 'inout_hint'),
				scene: imageScene(id, spec, `insideoutside.${round.scene}`),
				payload: choicePayload(options, round.answer)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildUpDown(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getUpDownLevel(level);
		if (!config) throw new Error(`up-down has no level ${level}`);
		const rounds = pickUpDownRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const options = round.options.map((value) =>
				textOption(
					value,
					value === 'up' ? message(locale, 'updown_up') : message(locale, 'updown_down')
				)
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'updown_prompt'),
				hint: message(locale, 'updown_hint'),
				scene: imageScene(id, spec, `updown.${round.scene}`),
				payload: choicePayload(options, round.answer)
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
	'shadow-match': buildShadowMatch,
	jigsaw: buildJigsaw,
	position: buildPosition,
	'complete-set': buildCompleteSet,
	'above-below': buildAboveBelow,
	'left-right': buildLeftRight,
	'sort-color': buildSortColor,
	'sort-kind': buildSortKind,
	'follow-path': buildFollowPath,
	'in-on-under': buildInOnUnder,
	'front-behind': buildFrontBehind,
	'near-far': buildNearFar,
	'inside-outside': buildInsideOutside,
	'up-down': buildUpDown
};

export const LOGIC_GAME_IDS = Object.freeze(Object.keys(LOGIC_BUILDERS));

/** Every Logic game is registered; kept as an explicit empty list for callers. */
export const PENDING_LOGIC_GAME_IDS = Object.freeze([]);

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
