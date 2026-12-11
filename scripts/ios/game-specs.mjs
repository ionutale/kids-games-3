import { GAME_NAMES } from './names.mjs';

export const AREAS = Object.freeze(['numbers', 'letters', 'logic', 'world', 'daily']);
export const KINDS = Object.freeze(['choice', 'sequence', 'sort', 'memory', 'jigsaw', 'spell']);
export const SCENE_LAYOUTS = Object.freeze([
	'fruitGroup',
	'numberRow',
	'numberCard',
	'shapeGroup',
	'pattern',
	'memoryGrid',
	'jigsaw',
	'itemRow',
	'itemColumn',
	'path',
	'clock',
	'scale',
	'placeValue',
	'coin',
	'word',
	'wordParts',
	'letterCard',
	'wordPair',
	'wordOrPicture',
	'letterRow',
	'image'
]);

export const FREE_GAME_IDS = Object.freeze([
	'count-fruit',
	'more-less',
	'letters',
	'opposites',
	'color-shapes',
	'memory',
	'pattern',
	'jigsaw',
	'seasons',
	'five-senses',
	'body-parts',
	'animal-homes',
	'feelings',
	'wash-hands',
	'share-keep'
]);

const FREE = new Set(FREE_GAME_IDS);

// [id, area, kind, sceneLayout, artComponent]
const SPEC_ROWS = [
	// Numbers (21)
	['count-fruit', 'numbers', 'choice', 'fruitGroup', null],
	['adding', 'numbers', 'choice', 'fruitGroup', null],
	['subtract', 'numbers', 'choice', 'fruitGroup', null],
	['more-less', 'numbers', 'choice', 'fruitGroup', null],
	['small-big', 'numbers', 'sequence', 'fruitGroup', null],
	['missing', 'numbers', 'choice', 'numberRow', null],
	['match-count', 'numbers', 'choice', 'fruitGroup', null],
	['next-number', 'numbers', 'choice', 'numberRow', null],
	['one-less', 'numbers', 'choice', 'fruitGroup', null],
	['one-more', 'numbers', 'choice', 'fruitGroup', null],
	['skip-count', 'numbers', 'choice', 'numberRow', null],
	['half-share', 'numbers', 'choice', 'fruitGroup', null],
	['compare-numbers', 'numbers', 'choice', 'numberCard', null],
	['place-value', 'numbers', 'choice', 'placeValue', null],
	['double-number', 'numbers', 'choice', 'numberCard', null],
	['even-odd', 'numbers', 'choice', 'fruitGroup', null],
	['how-many-more', 'numbers', 'choice', 'fruitGroup', null],
	['make-ten', 'numbers', 'choice', 'numberCard', null],
	['same-number', 'numbers', 'choice', 'fruitGroup', null],
	['num-before-after', 'numbers', 'choice', 'numberCard', null],
	['money-coins', 'numbers', 'choice', 'coin', null],

	// Letters (16)
	['letters', 'letters', 'choice', 'fruitGroup', null],
	['read-word', 'letters', 'choice', 'word', null],
	['abc-order', 'letters', 'choice', 'letterRow', null],
	['before-after', 'letters', 'choice', 'letterRow', null],
	['rhyme', 'letters', 'choice', 'wordPair', null],
	['syllable', 'letters', 'choice', 'wordParts', null],
	['blend-sounds', 'letters', 'choice', 'wordParts', null],
	['letter-case', 'letters', 'choice', 'letterCard', null],
	['spell-word', 'letters', 'spell', 'word', null],
	['first-sound', 'letters', 'choice', 'image', 'FirstSoundArt'],
	['word-length', 'letters', 'choice', 'wordPair', null],
	['real-word', 'letters', 'choice', 'word', null],
	['word-or-picture', 'letters', 'choice', 'wordOrPicture', null],
	['last-sound', 'letters', 'choice', 'image', 'FirstSoundArt'],
	['opposites', 'letters', 'choice', 'wordPair', null],
	['sentence-order', 'letters', 'sequence', 'image', 'SentenceOrderArt'],

	// Logic (21)
	['color-shapes', 'logic', 'choice', 'shapeGroup', null],
	['memory', 'logic', 'memory', 'memoryGrid', null],
	['odd-one', 'logic', 'choice', 'itemRow', null],
	['pattern', 'logic', 'choice', 'pattern', null],
	['sides', 'logic', 'choice', 'shapeGroup', null],
	['shape-pattern', 'logic', 'choice', 'pattern', null],
	['same-pair', 'logic', 'choice', 'itemRow', null],
	['shadow-match', 'logic', 'choice', 'itemRow', null],
	['jigsaw', 'logic', 'jigsaw', 'jigsaw', null],
	['position', 'logic', 'choice', 'itemRow', null],
	['complete-set', 'logic', 'choice', 'itemRow', null],
	['above-below', 'logic', 'choice', 'itemColumn', null],
	['left-right', 'logic', 'choice', 'image', 'LeftRightArt'],
	['sort-color', 'logic', 'sort', 'itemRow', null],
	['sort-kind', 'logic', 'sort', 'itemRow', null],
	['follow-path', 'logic', 'choice', 'path', null],
	['in-on-under', 'logic', 'choice', 'image', 'BatchSceneArt'],
	['front-behind', 'logic', 'choice', 'image', 'BatchSceneArt'],
	['near-far', 'logic', 'choice', 'image', 'NearFarArt'],
	['inside-outside', 'logic', 'choice', 'image', 'InsideOutsideArt'],
	['up-down', 'logic', 'choice', 'image', 'UpDownArt'],

	// World (28)
	['seasons', 'world', 'choice', 'image', 'SeasonArt'],
	['weather', 'world', 'choice', 'image', 'WeatherArt'],
	['what-time', 'world', 'choice', 'clock', null],
	['days-week', 'world', 'sequence', 'itemRow', null],
	['months', 'world', 'sequence', 'itemRow', null],
	['body-parts', 'world', 'choice', 'image', 'BodyArt'],
	['animal-homes', 'world', 'choice', 'image', 'HomeAnimalArt'],
	['day-night', 'world', 'choice', 'image', 'DayNightArt'],
	['land-water-air', 'world', 'choice', 'image', 'LandWaterAirArt'],
	['plant-animal', 'world', 'choice', 'image', 'PlantAnimalArt'],
	['sink-float', 'world', 'choice', 'image', 'SinkFloatTank'],
	['five-senses', 'world', 'choice', 'image', 'FiveSensesArt'],
	['day-night-animal', 'world', 'choice', 'image', 'BatchSceneArt'],
	['living-nonliving', 'world', 'choice', 'image', 'BatchSceneArt'],
	['magnet-or-not', 'world', 'choice', 'image', 'BatchSceneArt'],
	['solid-liquid', 'world', 'choice', 'image', 'BatchSceneArt'],
	['heavy-light', 'world', 'choice', 'scale', null],
	['object-size', 'world', 'choice', 'image', 'BatchSceneArt'],
	['hard-soft', 'world', 'choice', 'image', 'BatchSceneArt'],
	['rough-smooth', 'world', 'choice', 'image', 'BatchSceneArt'],
	['wet-dry', 'world', 'choice', 'image', 'WetDryArt'],
	['hot-cold', 'world', 'choice', 'image', 'HotColdArt'],
	['full-empty', 'world', 'choice', 'image', 'BatchSceneArt'],
	['loud-quiet', 'world', 'choice', 'image', 'BatchSceneArt'],
	['new-old', 'world', 'choice', 'image', 'BatchSceneArt'],
	['push-pull', 'world', 'choice', 'image', 'BatchSceneArt'],
	['open-closed', 'world', 'choice', 'image', 'OpenClosedArt'],
	['map-places', 'world', 'choice', 'image', 'PlaceArt'],

	// Daily life (15)
	['wash-hands', 'daily', 'sequence', 'image', 'StepArt'],
	['brush-teeth', 'daily', 'sequence', 'image', 'BrushArt'],
	['bath', 'daily', 'sequence', 'image', 'BathArt'],
	['feelings', 'daily', 'choice', 'image', 'BunnyFace'],
	['healthy-choice', 'daily', 'choice', 'image', 'FoodArt'],
	['dress-weather', 'daily', 'choice', 'image', 'WeatherArt'],
	['day-jobs', 'daily', 'choice', 'image', 'DayJobsArt'],
	['recycle-sort', 'daily', 'sort', 'image', 'RecycleArt'],
	['hungry-thirsty', 'daily', 'choice', 'image', 'HungryThirstyArt'],
	['safe-choice', 'daily', 'choice', 'image', 'SafeChoiceArt'],
	['stop-go', 'daily', 'choice', 'image', 'BatchSceneArt'],
	['share-keep', 'daily', 'choice', 'image', 'BatchSceneArt'],
	['ask-grab', 'daily', 'choice', 'image', 'BatchSceneArt'],
	['morning-evening', 'daily', 'choice', 'image', 'BatchSceneArt'],
	['clean-dirty', 'daily', 'choice', 'image', 'BatchSceneArt']
];

function buildGameSpecs() {
	const specs = {};
	const seen = new Set();

	for (const [id, area, kind, sceneLayout, artComponent] of SPEC_ROWS) {
		if (seen.has(id)) {
			throw new Error(`Duplicate game spec: ${id}`);
		}
		seen.add(id);

		if (!AREAS.includes(area)) {
			throw new Error(`Game ${id} has unknown area ${area}`);
		}
		if (!KINDS.includes(kind)) {
			throw new Error(`Game ${id} has unknown kind ${kind}`);
		}
		if (!SCENE_LAYOUTS.includes(sceneLayout)) {
			throw new Error(`Game ${id} has unknown scene layout ${sceneLayout}`);
		}
		if ((sceneLayout === 'image') !== (typeof artComponent === 'string')) {
			throw new Error(`Game ${id} must set artComponent only for image scenes`);
		}

		const names = GAME_NAMES[id];
		if (!names) {
			throw new Error(`Game ${id} has no m.<key>_name() in its play pages`);
		}

		specs[id] = {
			area,
			isFree: FREE.has(id),
			kind,
			sceneLayout,
			artComponent,
			nameKey: names.nameKey,
			descKey: names.descKey
		};
	}

	const missingFromSpecs = Object.keys(GAME_NAMES).filter((id) => !seen.has(id));
	const extraInSpecs = [...seen].filter((id) => !Object.hasOwn(GAME_NAMES, id));
	if (missingFromSpecs.length > 0 || extraInSpecs.length > 0) {
		throw new Error(
			`GAME_SPECS does not match web games; missing: ${missingFromSpecs.join(', ') || 'none'}; extra: ${extraInSpecs.join(', ') || 'none'}`
		);
	}

	const freeCount = Object.values(specs).filter((spec) => spec.isFree).length;
	if (freeCount !== FREE_GAME_IDS.length) {
		throw new Error(`Expected ${FREE_GAME_IDS.length} free games, found ${freeCount}`);
	}

	return specs;
}

export const GAME_SPECS = buildGameSpecs();
