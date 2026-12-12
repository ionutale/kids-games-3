/**
 * Maps every generated content art key to the web Svelte component and props
 * that draw it.
 *
 * This module is shared by the dev-only `/ios-art` harness (browser) and
 * `scripts/ios/art-registry.mjs` (Node). It must stay free of Node APIs and
 * Svelte imports so both sides can use it.
 *
 * A descriptor is one of:
 *   - `{ key, kind: 'component', component, props, silhouette?, scale? }`
 *   - `{ key, kind: 'jigsaw', component: 'JigsawSceneArt', props, crop }`
 *   - `{ key, kind: 'native', native: { width, height, svg } }`
 *
 * `describeArtKey` throws for an unknown namespace instead of silently
 * returning nothing; the exporter and its tests rely on that.
 */

/**
 * @typedef {object} ComponentDescriptor
 * @property {string} key
 * @property {'component'} kind
 * @property {string} component
 * @property {Record<string, unknown>} props
 * @property {boolean} [silhouette]
 * @property {number} [scale]
 *
 * @typedef {object} JigsawDescriptor
 * @property {string} key
 * @property {'jigsaw'} kind
 * @property {'JigsawSceneArt'} component
 * @property {{ scene: string, width: number, height: number }} props
 * @property {{ rows: number, cols: number, row: number, col: number }} crop
 *
 * @typedef {object} NativeDescriptor
 * @property {string} key
 * @property {'native'} kind
 * @property {{ width: number, height: number, svg: string }} native
 *
 * @typedef {ComponentDescriptor | JigsawDescriptor | NativeDescriptor} ArtDescriptor
 */

/** Web component files, relative to the repository root.
 * @type {Record<string, string>}
 */
export const COMPONENT_FILES = Object.freeze({
	FruitArt: 'src/lib/components/FruitArt.svelte',
	ShapeArt: 'src/lib/components/ShapeArt.svelte',
	SidesArt: 'src/lib/components/SidesArt.svelte',
	BunnyFace: 'src/lib/components/BunnyFace.svelte',
	StepArt: 'src/lib/components/StepArt.svelte',
	BathArt: 'src/lib/components/BathArt.svelte',
	BrushArt: 'src/lib/components/BrushArt.svelte',
	SeasonArt: 'src/lib/components/SeasonArt.svelte',
	WeatherArt: 'src/lib/components/WeatherArt.svelte',
	BodyArt: 'src/lib/components/BodyArt.svelte',
	FiveSensesArt: 'src/lib/components/FiveSensesArt.svelte',
	DayNightArt: 'src/lib/components/DayNightArt.svelte',
	HomeAnimalArt: 'src/lib/components/HomeAnimalArt.svelte',
	HomeArt: 'src/lib/components/HomeArt.svelte',
	LandWaterAirArt: 'src/lib/components/LandWaterAirArt.svelte',
	PlantAnimalArt: 'src/lib/components/PlantAnimalArt.svelte',
	PlaceArt: 'src/lib/components/PlaceArt.svelte',
	SetFaceArt: 'src/lib/components/SetFaceArt.svelte',
	KindArt: 'src/lib/components/KindArt.svelte',
	PathArt: 'src/lib/components/PathArt.svelte',
	LeftRightArt: 'src/lib/components/LeftRightArt.svelte',
	NearFarArt: 'src/lib/components/NearFarArt.svelte',
	InsideOutsideArt: 'src/lib/components/InsideOutsideArt.svelte',
	UpDownArt: 'src/lib/components/UpDownArt.svelte',
	SentenceOrderArt: 'src/lib/components/SentenceOrderArt.svelte',
	WeightArt: 'src/lib/components/WeightArt.svelte',
	OppositeArt: 'src/lib/components/OppositeArt.svelte',
	FirstSoundArt: 'src/lib/components/FirstSoundArt.svelte',
	BatchSceneArt: 'src/lib/components/BatchSceneArt.svelte',
	RecycleArt: 'src/lib/components/RecycleArt.svelte',
	FoodArt: 'src/lib/components/FoodArt.svelte',
	ClothesArt: 'src/lib/components/ClothesArt.svelte',
	DayJobsArt: 'src/lib/components/DayJobsArt.svelte',
	HungryThirstyArt: 'src/lib/components/HungryThirstyArt.svelte',
	SafeChoiceArt: 'src/lib/components/SafeChoiceArt.svelte',
	WetDryArt: 'src/lib/components/WetDryArt.svelte',
	HotColdArt: 'src/lib/components/HotColdArt.svelte',
	OpenClosedArt: 'src/lib/components/OpenClosedArt.svelte',
	CoinArt: 'src/lib/components/CoinArt.svelte',
	JigsawSceneArt: 'src/lib/components/JigsawSceneArt.svelte'
});

const ART_COMPONENTS = new Set(Object.keys(COMPONENT_FILES));

const JIGSAW_PATTERN = /^jigsaw\.([a-z0-9-]+)\.(\d+)x(\d+)\.(\d+)-(\d+)$/;
const SHADOW_FACE_PATTERN = /^shadow\.face\.([a-z-]+)$/;
const SHADOW_FRUIT_PATTERN = /^shadow\.fruit\.([a-z-]+)$/;
const SHADOW_SHAPE_PATTERN = /^shadow\.shape\.([a-z-]+)\.([a-z-]+)$/;
const SHAPE_PATTERN = /^shape\.([a-z-]+)\.([a-z-]+)$/;
const SENTENCE_ORDER_PATTERN = /^sentence-order\.([a-z-]+)\.(\d+)$/;
const LEFT_RIGHT_PATTERN = /^leftright\.(left|right)\.([a-z-]+)\.(bold|subtle)$/;
const OPPOSITE_SIZE_PATTERN = /^opposite\.size\.([a-z-]+)\.(big|mid|small)$/;
const OPPOSITE_SKY_PATTERN = /^opposite\.sky\.([a-z-]+)$/;
const OPPOSITE_WAY_PATTERN = /^opposite\.way\.([a-z-]+)$/;

/** @type {Record<string, string>} */
const STEP_ART = Object.freeze({
	wash: 'StepArt',
	brush: 'BrushArt',
	bath: 'BathArt'
});

/** @type {Record<string, string | null>} */
const SIMPLE_PREFIXES = Object.freeze({
	fruit: 'FruitArt',
	face: 'BunnyFace',
	sides: 'SidesArt',
	set: 'SetFaceArt',
	kind: 'KindArt',
	path: 'PathArt',
	place: 'PlaceArt',
	dayjobs: 'DayJobsArt',
	daynight: 'DayNightArt',
	home: 'HomeArt',
	homeanimal: 'HomeAnimalArt',
	nearfar: 'NearFarArt',
	insideoutside: 'InsideOutsideArt',
	updown: 'UpDownArt',
	landwaterair: 'LandWaterAirArt',
	plantanimal: 'PlantAnimalArt',
	senses: 'FiveSensesArt',
	season: 'SeasonArt',
	weather: 'WeatherArt',
	hunger: 'HungryThirstyArt',
	safe: 'SafeChoiceArt',
	food: 'FoodArt',
	clothes: 'ClothesArt',
	weight: 'WeightArt',
	wetdry: 'WetDryArt',
	hotcold: 'HotColdArt',
	openclosed: 'OpenClosedArt',
	recycle: null // recycle.item.* has a special shape
});

/** Single-key object prop names for the `SIMPLE_PREFIXES` components.
 * @type {Record<string, string>}
 */
const SIMPLE_PROP = Object.freeze({
	FruitArt: 'fruit',
	BunnyFace: 'emotion',
	SidesArt: 'shape',
	SetFaceArt: 'face',
	KindArt: 'face',
	PathArt: 'layout',
	PlaceArt: 'place',
	DayJobsArt: 'scene',
	DayNightArt: 'scene',
	HomeArt: 'home',
	HomeAnimalArt: 'animal',
	NearFarArt: 'scene',
	InsideOutsideArt: 'scene',
	UpDownArt: 'scene',
	LandWaterAirArt: 'subject',
	PlantAnimalArt: 'subject',
	FiveSensesArt: 'cue',
	SeasonArt: 'season',
	WeatherArt: 'weather',
	HungryThirstyArt: 'cue',
	SafeChoiceArt: 'scene',
	FoodArt: 'food',
	ClothesArt: 'clothes',
	WeightArt: 'object',
	WetDryArt: 'scene',
	HotColdArt: 'scene',
	OpenClosedArt: 'subject'
});

/** The web renders the misspelled `cup` last-sound round with the cat card.
 * @type {Record<string, string>}
 */
const LAST_SOUND_ALIASES = Object.freeze({ cup: 'cat' });

/** @type {Record<string, string>} */
const SINKFLOAT_OBJECTS = Object.freeze({
	boat: '<path d="M6,24 L34,24 L28,32 H12 Z" fill="#c45c3a"/><rect x="18" y="8" width="3" height="16" fill="#8b5a3c"/><path d="M21,10 L32,18 H21 Z" fill="#fff8e0"/>',
	coin: '<circle cx="20" cy="20" r="12" fill="#f0c060" stroke="#d4a020" stroke-width="3"/><text x="20" y="25" text-anchor="middle" font-size="12" fill="#a07010" font-weight="700">1</text>',
	cork: '<rect x="12" y="10" width="16" height="20" rx="3" fill="#d4a574" stroke="#b08050" stroke-width="2"/><path d="M14,16 H26 M14,22 H26" stroke="#b08050" stroke-width="1.5"/>',
	key: '<circle cx="14" cy="14" r="7" fill="none" stroke="#c0a040" stroke-width="4"/><rect x="18" y="12" width="16" height="4" rx="1" fill="#c0a040"/><rect x="28" y="16" width="3" height="6" fill="#c0a040"/><rect x="24" y="16" width="3" height="4" fill="#c0a040"/>',
	leaf: '<path d="M20,6 C32,14 32,28 20,34 C8,28 8,14 20,6 Z" fill="#6fbf73"/><path d="M20,8 V32" stroke="#4a8a4a" stroke-width="2"/>',
	rock: '<ellipse cx="20" cy="22" rx="14" ry="10" fill="#8a8070"/><ellipse cx="16" cy="18" rx="5" ry="3" fill="#a09888" opacity="0.6"/>'
});

/** A neutral map backdrop for `map-places`; answers are separate place cards. */
const MAP_PLACES_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120" width="160" height="120">
	<rect width="160" height="120" rx="18" fill="#dff2e4"/>
	<path d="M0,78 Q28,62 56,74 T112,72 T160,84 V120 H0 Z" fill="#b9dfc2"/>
	<path d="M0,92 Q40,80 78,92 T160,90 V120 H0 Z" fill="#9fd0aa"/>
	<path d="M28,0 V120" stroke="#f7f0dc" stroke-width="9"/>
	<path d="M0,54 H160" stroke="#f7f0dc" stroke-width="9"/>
	<path d="M104,0 V120" stroke="#f7f0dc" stroke-width="6"/>
	<path d="M0,22 H160" stroke="#f7f0dc" stroke-width="5"/>
	<circle cx="28" cy="54" r="10" fill="#e4574f" stroke="#fff" stroke-width="3"/>
	<circle cx="104" cy="22" r="9" fill="#f5a623" stroke="#fff" stroke-width="3"/>
	<circle cx="132" cy="72" r="9" fill="#5aa9e6" stroke="#fff" stroke-width="3"/>
	<circle cx="62" cy="96" r="8" fill="#9b7ed9" stroke="#fff" stroke-width="3"/>
	<rect x="14" y="10" width="16" height="13" rx="2" fill="#f4d6a8" stroke="#c45c3a" stroke-width="2"/>
	<rect x="78" y="82" width="18" height="14" rx="2" fill="#7ec8e8" stroke="#4a8fc0" stroke-width="2"/>
</svg>`;

/** @param {string} object @returns {string} */
function nativeSinkFloat(object) {
	const body = SINKFLOAT_OBJECTS[object];
	if (!body) throw new Error(`No native SinkFloatTank art for object '${object}'`);
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
	<rect width="120" height="120" rx="18" fill="#eef7fc"/>
	<rect x="14" y="16" width="92" height="90" rx="14" fill="#dff2fb" stroke="#7aa0b8" stroke-width="2"/>
	<path d="M16,64 Q36,56 56,64 T104,64 V90 Q104,104 90,104 H30 Q16,104 16,90 Z" fill="#5aa8d8" opacity="0.85"/>
	<path d="M16,64 Q36,56 56,64 T104,64" stroke="#7ec8e8" stroke-width="4" fill="none"/>
	<g transform="translate(40 32)">${body}</g>
</svg>`;
}

/**
 * @param {string} key
 * @param {string} name
 * @param {Record<string, unknown>} props
 * @param {{ silhouette?: boolean, scale?: number }} [extra]
 * @returns {ComponentDescriptor}
 */
function component(key, name, props, extra = {}) {
	if (!ART_COMPONENTS.has(name)) {
		throw new Error(`Unknown art component '${name}' for key '${key}'`);
	}
	return { key, kind: 'component', component: name, props, ...extra };
}

/**
 * Describes one art key. Throws a descriptive error for an unknown key so the
 * registry can fail the export instead of writing a missing image.
 * @param {string} key
 * @returns {ArtDescriptor}
 */
export function describeArtKey(key) {
	if (typeof key !== 'string' || key.length === 0) {
		throw new Error('Art key must be a non-empty string');
	}

	const jigsaw = JIGSAW_PATTERN.exec(key);
	if (jigsaw) {
		const [, scene, rowsText, colsText, rowText, colText] = jigsaw;
		const rows = Number(rowsText);
		const cols = Number(colsText);
		const row = Number(rowText);
		const col = Number(colText);
		if (row >= rows || col >= cols) {
			throw new Error(`Jigsaw key '${key}' names a slot outside its ${rows}x${cols} grid`);
		}
		return {
			key,
			kind: 'jigsaw',
			component: 'JigsawSceneArt',
			props: { scene, width: 480, height: 480 },
			crop: { rows, cols, row, col }
		};
	}

	let match = SHADOW_FACE_PATTERN.exec(key);
	if (match) return component(key, 'BunnyFace', { emotion: match[1] }, { silhouette: true });

	match = SHADOW_FRUIT_PATTERN.exec(key);
	if (match) return component(key, 'FruitArt', { fruit: match[1] }, { silhouette: true });

	match = SHADOW_SHAPE_PATTERN.exec(key);
	if (match) {
		return component(key, 'ShapeArt', { shape: match[2], color: match[1] }, { silhouette: true });
	}

	match = SHAPE_PATTERN.exec(key);
	if (match) return component(key, 'ShapeArt', { shape: match[2], color: match[1] });

	match = SENTENCE_ORDER_PATTERN.exec(key);
	if (match) {
		return component(key, 'SentenceOrderArt', { story: match[1], step: Number(match[2]) });
	}

	match = LEFT_RIGHT_PATTERN.exec(key);
	if (match) {
		return component(key, 'LeftRightArt', {
			side: match[1],
			cue: match[2],
			subtle: match[3] === 'subtle'
		});
	}

	match = OPPOSITE_SIZE_PATTERN.exec(key);
	if (match) {
		// Keep the big fruit at the component's natural size and shrink mid/small
		// inside the same canvas; every card stays unclipped.
		const scale = match[2] === 'big' ? 1 : match[2] === 'mid' ? 0.78 : 0.52;
		return component(key, 'FruitArt', { fruit: match[1] }, { scale });
	}

	match = OPPOSITE_SKY_PATTERN.exec(key);
	if (match) return component(key, 'OppositeArt', { sky: match[1] });

	match = OPPOSITE_WAY_PATTERN.exec(key);
	if (match) return component(key, 'OppositeArt', { way: match[1] });

	if (key.startsWith('batch.')) {
		const rest = key.slice('batch.'.length);
		const dot = rest.indexOf('.');
		if (dot <= 0 || dot === rest.length - 1) {
			throw new Error(`Malformed batch art key '${key}'`);
		}
		return component(key, 'BatchSceneArt', {
			game: rest.slice(0, dot),
			scene: rest.slice(dot + 1)
		});
	}

	if (key.startsWith('scene.first-sound.')) {
		return component(key, 'FirstSoundArt', { word: key.slice('scene.first-sound.'.length) });
	}

	if (key.startsWith('scene.last-sound.')) {
		const word = key.slice('scene.last-sound.'.length);
		return component(key, 'FirstSoundArt', { word: LAST_SOUND_ALIASES[word] ?? word });
	}

	if (key === 'scene.map-places') {
		return { key, kind: 'native', native: { width: 160, height: 120, svg: MAP_PLACES_SVG } };
	}

	if (key === 'body.figure') return component(key, 'BodyArt', {});

	if (key.startsWith('sinkfloat.')) {
		const object = key.slice('sinkfloat.'.length);
		return {
			key,
			kind: 'native',
			native: { width: 120, height: 120, svg: nativeSinkFloat(object) }
		};
	}

	if (key.startsWith('recycle.item.')) {
		return component(key, 'RecycleArt', { item: key.slice('recycle.item.'.length) });
	}

	if (key.startsWith('coin.')) {
		return component(key, 'CoinArt', { value: Number(key.slice('coin.'.length)) });
	}

	if (key.startsWith('wash.step.')) {
		return component(key, 'StepArt', { step: key.slice('wash.step.'.length) });
	}

	for (const [prefix, componentName] of Object.entries(STEP_ART)) {
		if (prefix === 'wash') continue;
		if (key.startsWith(`${prefix}.step.`)) {
			return component(key, componentName, { step: key.slice(`${prefix}.step.`.length) });
		}
	}

	const dot = key.indexOf('.');
	if (dot <= 0) throw new Error(`Unknown art key '${key}'`);
	const prefix = key.slice(0, dot);
	const value = key.slice(dot + 1);

	if (prefix === 'recycle') {
		if (value.startsWith('item.')) {
			return component(key, 'RecycleArt', { item: value.slice('item.'.length) });
		}
		throw new Error(`Unknown recycle art key '${key}'`);
	}

	const componentName = SIMPLE_PREFIXES[prefix];
	if (!componentName) throw new Error(`Unknown art key namespace '${prefix}' (key '${key}')`);
	const prop = SIMPLE_PROP[componentName];
	return component(key, componentName, { [prop]: value });
}

/**
 * The asset-catalog name for a key. Mirrors `ArtCatalog.assetName(for:)` in
 * Swift; keep the two in sync.
 * @param {string} key
 * @returns {string}
 */
export function assetNameForKey(key) {
	return `art_${key.replace(/[^a-zA-Z0-9]/g, '_')}`;
}

/**
 * True when the component file for a descriptor exists under `root`.
 * @param {ArtDescriptor} descriptor
 * @param {string} root
 * @param {{ existsSync(path: string): boolean }} fs
 * @returns {boolean}
 */
export function componentExists(descriptor, root, fs) {
	if (descriptor.kind === 'native') return true;
	if (descriptor.kind === 'jigsaw')
		return fs.existsSync(`${root}/${COMPONENT_FILES.JigsawSceneArt}`);
	const file = COMPONENT_FILES[descriptor.component];
	return Boolean(file) && fs.existsSync(`${root}/${file}`);
}
