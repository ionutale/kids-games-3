/**
 * Homepage catalog — the 98 shipped Lumi games in shelf order, each with its
 * learning area and a representative illustration descriptor for the room
 * doors, spotlight cards and room lists. Pure data + pure helpers (no Svelte,
 * no paraglide) so it can be unit-tested.
 */
export type AreaId = 'numbers' | 'letters' | 'logic' | 'world' | 'daily';

export interface Thumb {
	k: string;
	[key: string]: unknown;
}

export interface HomeGame {
	id: string;
	path: string;
	area: AreaId;
	nameKey: string;
	descKey: string;
	thumb: Thumb;
}

export const AREAS: AreaId[] = ['numbers', 'letters', 'logic', 'world', 'daily'];

export const AREA_NAME_KEY: Record<AreaId, string> = {
	numbers: 'areaNumbers',
	letters: 'areaLetters',
	logic: 'areaLogic',
	world: 'areaWorld',
	daily: 'areaDaily'
};

/** Locale-neutral glyph shown in each area's badge. */
export const AREA_MARK: Record<AreaId, string> = {
	numbers: '123',
	letters: 'Aa',
	logic: '✦',
	world: '☀',
	daily: '♥'
};

export const GAMES: HomeGame[] = [
	{
		id: 'count-fruit',
		path: '/play/count-fruit',
		area: 'numbers',
		nameKey: 'game_name',
		descKey: 'game_desc',
		thumb: { k: 'fruit', fruit: 'apple', happy: true }
	},
	{
		id: 'color-shapes',
		path: '/play/color-shapes',
		area: 'logic',
		nameKey: 'shapes_name',
		descKey: 'shapes_desc',
		thumb: { k: 'shape', shape: 'star', color: 'blue', happy: true }
	},
	{
		id: 'feelings',
		path: '/play/feelings',
		area: 'daily',
		nameKey: 'feelings_name',
		descKey: 'feelings_desc',
		thumb: { k: 'bunny', emotion: 'happy' }
	},
	{
		id: 'letters',
		path: '/play/letters',
		area: 'letters',
		nameKey: 'letters_name',
		descKey: 'letters_desc',
		thumb: { k: 'letter', text: 'Aa' }
	},
	{
		id: 'adding',
		path: '/play/adding',
		area: 'numbers',
		nameKey: 'adding_name',
		descKey: 'adding_desc',
		thumb: { k: 'fruit', fruit: 'apple', happy: true }
	},
	{
		id: 'wash-hands',
		path: '/play/wash-hands',
		area: 'daily',
		nameKey: 'wash_name',
		descKey: 'wash_desc',
		thumb: { k: 'step', step: 'soap' }
	},
	{
		id: 'brush-teeth',
		path: '/play/brush-teeth',
		area: 'daily',
		nameKey: 'brush_name',
		descKey: 'brush_desc',
		thumb: { k: 'brush', step: 'paste' }
	},
	{
		id: 'bath',
		path: '/play/bath',
		area: 'daily',
		nameKey: 'bath_name',
		descKey: 'bath_desc',
		thumb: { k: 'bath', step: 'water' }
	},
	{
		id: 'subtract',
		path: '/play/subtract',
		area: 'numbers',
		nameKey: 'subtract_name',
		descKey: 'subtract_desc',
		thumb: { k: 'fruit', fruit: 'pear' }
	},
	{
		id: 'memory',
		path: '/play/memory',
		area: 'logic',
		nameKey: 'memory_name',
		descKey: 'memory_desc',
		thumb: { k: 'shape', shape: 'heart', color: 'purple' }
	},
	{
		id: 'odd-one',
		path: '/play/odd-one',
		area: 'logic',
		nameKey: 'odd_name',
		descKey: 'odd_desc',
		thumb: { k: 'shape', shape: 'triangle', color: 'orange' }
	},
	{
		id: 'more-less',
		path: '/play/more-less',
		area: 'numbers',
		nameKey: 'more_name',
		descKey: 'more_desc',
		thumb: { k: 'fruit', fruit: 'grapes' }
	},
	{
		id: 'opposites',
		path: '/play/opposites',
		area: 'letters',
		nameKey: 'opp_name',
		descKey: 'opp_desc',
		thumb: { k: 'bunny', emotion: 'sad' }
	},
	{
		id: 'read-word',
		path: '/play/read-word',
		area: 'letters',
		nameKey: 'read_name',
		descKey: 'read_desc',
		thumb: { k: 'fruit', fruit: 'banana' }
	},
	{
		id: 'small-big',
		path: '/play/small-big',
		area: 'numbers',
		nameKey: 'order_name',
		descKey: 'order_desc',
		thumb: { k: 'fruit', fruit: 'pear', happy: true }
	},
	{
		id: 'missing',
		path: '/play/missing',
		area: 'numbers',
		nameKey: 'miss_name',
		descKey: 'miss_desc',
		thumb: { k: 'fruit', fruit: 'orange' }
	},
	{
		id: 'position',
		path: '/play/position',
		area: 'logic',
		nameKey: 'pos_name',
		descKey: 'pos_desc',
		thumb: { k: 'fruit', fruit: 'strawberry' }
	},
	{
		id: 'match-count',
		path: '/play/match-count',
		area: 'numbers',
		nameKey: 'match_name',
		descKey: 'match_desc',
		thumb: { k: 'fruit', fruit: 'strawberry' }
	},
	{
		id: 'pattern',
		path: '/play/pattern',
		area: 'logic',
		nameKey: 'pat_name',
		descKey: 'pat_desc',
		thumb: { k: 'shape', shape: 'circle', color: 'red' }
	},
	{
		id: 'sides',
		path: '/play/sides',
		area: 'logic',
		nameKey: 'sides_name',
		descKey: 'sides_desc',
		thumb: { k: 'sides', shape: 'triangle', happy: true }
	},
	{
		id: 'shape-pattern',
		path: '/play/shape-pattern',
		area: 'logic',
		nameKey: 'shp_name',
		descKey: 'shp_desc',
		thumb: { k: 'shape', shape: 'circle', color: 'blue' }
	},
	{
		id: 'same-pair',
		path: '/play/same-pair',
		area: 'logic',
		nameKey: 'same_name',
		descKey: 'same_desc',
		thumb: { k: 'shape', shape: 'square', color: 'yellow' }
	},
	{
		id: 'next-number',
		path: '/play/next-number',
		area: 'numbers',
		nameKey: 'next_name',
		descKey: 'next_desc',
		thumb: { k: 'fruit', fruit: 'orange', happy: true }
	},
	{
		id: 'abc-order',
		path: '/play/abc-order',
		area: 'letters',
		nameKey: 'abc_name',
		descKey: 'abc_desc',
		thumb: { k: 'letter', text: 'AB' }
	},
	{
		id: 'before-after',
		path: '/play/before-after',
		area: 'letters',
		nameKey: 'bef_name',
		descKey: 'bef_desc',
		thumb: { k: 'letter', text: 'BC' }
	},
	{
		id: 'rhyme',
		path: '/play/rhyme',
		area: 'letters',
		nameKey: 'rhyme_name',
		descKey: 'rhyme_desc',
		thumb: { k: 'fruit', fruit: 'cherry' }
	},
	{
		id: 'syllable',
		path: '/play/syllable',
		area: 'letters',
		nameKey: 'syl_name',
		descKey: 'syl_desc',
		thumb: { k: 'fruit', fruit: 'lemon' }
	},
	{
		id: 'sort-color',
		path: '/play/sort-color',
		area: 'logic',
		nameKey: 'sort_name',
		descKey: 'sort_desc',
		thumb: { k: 'shape', shape: 'square', color: 'green' }
	},
	{
		id: 'sort-kind',
		path: '/play/sort-kind',
		area: 'logic',
		nameKey: 'kind_name',
		descKey: 'kind_desc',
		thumb: { k: 'setface', face: 'heart' }
	},
	{
		id: 'shadow-match',
		path: '/play/shadow-match',
		area: 'logic',
		nameKey: 'shadow_name',
		descKey: 'shadow_desc',
		thumb: { k: 'shape', shape: 'triangle', color: 'purple' }
	},
	{
		id: 'what-time',
		path: '/play/what-time',
		area: 'world',
		nameKey: 'time_name',
		descKey: 'time_desc',
		thumb: { k: 'clock', hour: 9, part: 'morning' }
	},
	{
		id: 'seasons',
		path: '/play/seasons',
		area: 'world',
		nameKey: 'season_name',
		descKey: 'season_desc',
		thumb: { k: 'season', season: 'spring' }
	},
	{
		id: 'days-week',
		path: '/play/days-week',
		area: 'world',
		nameKey: 'days_name',
		descKey: 'days_desc',
		thumb: { k: 'fruit', fruit: 'orange', happy: true }
	},
	{
		id: 'months',
		path: '/play/months',
		area: 'world',
		nameKey: 'months_name',
		descKey: 'months_desc',
		thumb: { k: 'season', season: 'autumn' }
	},
	{
		id: 'weather',
		path: '/play/weather',
		area: 'world',
		nameKey: 'weather_name',
		descKey: 'weather_desc',
		thumb: { k: 'weather', weather: 'rainy' }
	},
	{
		id: 'left-right',
		path: '/play/left-right',
		area: 'logic',
		nameKey: 'lr_name',
		descKey: 'lr_desc',
		thumb: { k: 'leftright', side: 'left', cue: 'arrow' }
	},
	{
		id: 'jigsaw',
		path: '/play/jigsaw',
		area: 'logic',
		nameKey: 'jigsaw_name',
		descKey: 'jigsaw_desc',
		thumb: { k: 'jigsaw', scene: 'sun' }
	},
	{
		id: 'skip-count',
		path: '/play/skip-count',
		area: 'numbers',
		nameKey: 'skip_name',
		descKey: 'skip_desc',
		thumb: { k: 'fruit', fruit: 'lemon', happy: true }
	},
	{
		id: 'half-share',
		path: '/play/half-share',
		area: 'numbers',
		nameKey: 'half_name',
		descKey: 'half_desc',
		thumb: { k: 'fruit', fruit: 'watermelon' }
	},
	{
		id: 'compare-numbers',
		path: '/play/compare-numbers',
		area: 'numbers',
		nameKey: 'cmp_name',
		descKey: 'cmp_desc',
		thumb: { k: 'fruit', fruit: 'strawberry', happy: true }
	},
	{
		id: 'place-value',
		path: '/play/place-value',
		area: 'numbers',
		nameKey: 'place_name',
		descKey: 'place_desc',
		thumb: { k: 'fruit', fruit: 'banana', happy: true }
	},
	{
		id: 'blend-sounds',
		path: '/play/blend-sounds',
		area: 'letters',
		nameKey: 'blend_name',
		descKey: 'blend_desc',
		thumb: { k: 'firstsound', word: 'fish' }
	},
	{
		id: 'letter-case',
		path: '/play/letter-case',
		area: 'letters',
		nameKey: 'case_name',
		descKey: 'case_desc',
		thumb: { k: 'letter', text: 'Bb' }
	},
	{
		id: 'spell-word',
		path: '/play/spell-word',
		area: 'letters',
		nameKey: 'spell_name',
		descKey: 'spell_desc',
		thumb: { k: 'fruit', fruit: 'peach' }
	},
	{
		id: 'body-parts',
		path: '/play/body-parts',
		area: 'world',
		nameKey: 'body_name',
		descKey: 'body_desc',
		thumb: { k: 'body' }
	},
	{
		id: 'map-places',
		path: '/play/map-places',
		area: 'world',
		nameKey: 'map_name',
		descKey: 'map_desc',
		thumb: { k: 'place', place: 'store' }
	},
	{
		id: 'healthy-choice',
		path: '/play/healthy-choice',
		area: 'daily',
		nameKey: 'healthy_name',
		descKey: 'healthy_desc',
		thumb: { k: 'food', food: 'carrot' }
	},
	{
		id: 'above-below',
		path: '/play/above-below',
		area: 'logic',
		nameKey: 'above_name',
		descKey: 'above_desc',
		thumb: { k: 'fruit', fruit: 'grapes', happy: true }
	},
	{
		id: 'complete-set',
		path: '/play/complete-set',
		area: 'logic',
		nameKey: 'set_name',
		descKey: 'set_desc',
		thumb: { k: 'setface', face: 'ball' }
	},
	{
		id: 'follow-path',
		path: '/play/follow-path',
		area: 'logic',
		nameKey: 'path_name',
		descKey: 'path_desc',
		thumb: { k: 'path', layout: 'straight-right' }
	},
	{
		id: 'money-coins',
		path: '/play/money-coins',
		area: 'numbers',
		nameKey: 'money_name',
		descKey: 'money_desc',
		thumb: { k: 'coin', value: 1 }
	},
	{
		id: 'dress-weather',
		path: '/play/dress-weather',
		area: 'daily',
		nameKey: 'dress_name',
		descKey: 'dress_desc',
		thumb: { k: 'clothes', clothes: 'raincoat' }
	},
	{
		id: 'heavy-light',
		path: '/play/heavy-light',
		area: 'world',
		nameKey: 'heavy_name',
		descKey: 'heavy_desc',
		thumb: { k: 'weight', object: 'rock' }
	},
	{
		id: 'animal-homes',
		path: '/play/animal-homes',
		area: 'world',
		nameKey: 'homes_name',
		descKey: 'homes_desc',
		thumb: { k: 'homeAnimal', animal: 'bird' }
	},
	{
		id: 'day-night',
		path: '/play/day-night',
		area: 'world',
		nameKey: 'daynight_name',
		descKey: 'daynight_desc',
		thumb: { k: 'daynight', scene: 'sunny' }
	},
	{
		id: 'inside-outside',
		path: '/play/inside-outside',
		area: 'logic',
		nameKey: 'inout_name',
		descKey: 'inout_desc',
		thumb: { k: 'insideoutside', scene: 'kitchen' }
	},
	{
		id: 'land-water-air',
		path: '/play/land-water-air',
		area: 'world',
		nameKey: 'habitat_name',
		descKey: 'habitat_desc',
		thumb: { k: 'landwaterair', subject: 'bird' }
	},
	{
		id: 'wet-dry',
		path: '/play/wet-dry',
		area: 'world',
		nameKey: 'wetdry_name',
		descKey: 'wetdry_desc',
		thumb: { k: 'wetdry', scene: 'puddle' }
	},
	{
		id: 'plant-animal',
		path: '/play/plant-animal',
		area: 'world',
		nameKey: 'plantani_name',
		descKey: 'plantani_desc',
		thumb: { k: 'plantanimal', subject: 'flower' }
	},
	{
		id: 'sink-float',
		path: '/play/sink-float',
		area: 'world',
		nameKey: 'sinkfloat_name',
		descKey: 'sinkfloat_desc',
		thumb: { k: 'jigsaw', scene: 'boat' }
	},
	{
		id: 'day-jobs',
		path: '/play/day-jobs',
		area: 'daily',
		nameKey: 'dayjobs_name',
		descKey: 'dayjobs_desc',
		thumb: { k: 'dayjobs', scene: 'fire' }
	},
	{
		id: 'recycle-sort',
		path: '/play/recycle-sort',
		area: 'daily',
		nameKey: 'recycle_name',
		descKey: 'recycle_desc',
		thumb: { k: 'recycle', item: 'bottle' }
	},
	{
		id: 'hungry-thirsty',
		path: '/play/hungry-thirsty',
		area: 'daily',
		nameKey: 'hunger_name',
		descKey: 'hunger_desc',
		thumb: { k: 'hunger', cue: 'water' }
	},
	{
		id: 'safe-choice',
		path: '/play/safe-choice',
		area: 'daily',
		nameKey: 'safe_name',
		descKey: 'safe_desc',
		thumb: { k: 'safe', scene: 'crosswalk' }
	},
	{
		id: 'five-senses',
		path: '/play/five-senses',
		area: 'world',
		nameKey: 'senses_name',
		descKey: 'senses_desc',
		thumb: { k: 'senses', cue: 'rainbow' }
	},
	{
		id: 'same-number',
		path: '/play/same-number',
		area: 'numbers',
		nameKey: 'samenum_name',
		descKey: 'samenum_desc',
		thumb: { k: 'fruit', fruit: 'grapes', happy: true }
	},
	{
		id: 'num-before-after',
		path: '/play/num-before-after',
		area: 'numbers',
		nameKey: 'numba_name',
		descKey: 'numba_desc',
		thumb: { k: 'fruit', fruit: 'banana' }
	},
	{
		id: 'make-ten',
		path: '/play/make-ten',
		area: 'numbers',
		nameKey: 'maketen_name',
		descKey: 'maketen_desc',
		thumb: { k: 'fruit', fruit: 'strawberry', happy: true }
	},
	{
		id: 'first-sound',
		path: '/play/first-sound',
		area: 'letters',
		nameKey: 'firstsound_name',
		descKey: 'firstsound_desc',
		thumb: { k: 'firstsound', word: 'sun' }
	},
	{
		id: 'word-length',
		path: '/play/word-length',
		area: 'letters',
		nameKey: 'wordlen_name',
		descKey: 'wordlen_desc',
		thumb: { k: 'fruit', fruit: 'orange' }
	},
	{
		id: 'sentence-order',
		path: '/play/sentence-order',
		area: 'letters',
		nameKey: 'sentord_name',
		descKey: 'sentord_desc',
		thumb: { k: 'sentenceorder', story: 'plant', step: 0 }
	},
	{
		id: 'near-far',
		path: '/play/near-far',
		area: 'logic',
		nameKey: 'nearfar_name',
		descKey: 'nearfar_desc',
		thumb: { k: 'nearfar', scene: 'ball-near' }
	},
	{
		id: 'open-closed',
		path: '/play/open-closed',
		area: 'world',
		nameKey: 'openclosed_name',
		descKey: 'openclosed_desc',
		thumb: { k: 'openclosed', subject: 'door-open' }
	},
	{
		id: 'up-down',
		path: '/play/up-down',
		area: 'logic',
		nameKey: 'updown_name',
		descKey: 'updown_desc',
		thumb: { k: 'updown', scene: 'rocket' }
	},
	{
		id: 'hot-cold',
		path: '/play/hot-cold',
		area: 'world',
		nameKey: 'hotcold_name',
		descKey: 'hotcold_desc',
		thumb: { k: 'hotcold', scene: 'sun' }
	},
	{
		id: 'loud-quiet',
		path: '/play/loud-quiet',
		area: 'world',
		nameKey: 'loudquiet_name',
		descKey: 'loudquiet_desc',
		thumb: { k: 'batch', game: 'loud-quiet', scene: 'drum' }
	},
	{
		id: 'full-empty',
		path: '/play/full-empty',
		area: 'world',
		nameKey: 'fullempty_name',
		descKey: 'fullempty_desc',
		thumb: { k: 'batch', game: 'full-empty', scene: 'bowl-full' }
	},
	{
		id: 'stop-go',
		path: '/play/stop-go',
		area: 'daily',
		nameKey: 'stopgo_name',
		descKey: 'stopgo_desc',
		thumb: { k: 'batch', game: 'stop-go', scene: 'red-light' }
	},
	{
		id: 'hard-soft',
		path: '/play/hard-soft',
		area: 'world',
		nameKey: 'hardsoft_name',
		descKey: 'hardsoft_desc',
		thumb: { k: 'batch', game: 'hard-soft', scene: 'rock' }
	},
	{
		id: 'rough-smooth',
		path: '/play/rough-smooth',
		area: 'world',
		nameKey: 'roughsmooth_name',
		descKey: 'roughsmooth_desc',
		thumb: { k: 'batch', game: 'rough-smooth', scene: 'pinecone' }
	},
	{
		id: 'object-size',
		path: '/play/object-size',
		area: 'world',
		nameKey: 'objsize_name',
		descKey: 'objsize_desc',
		thumb: { k: 'batch', game: 'object-size', scene: 'elephant' }
	},
	{
		id: 'new-old',
		path: '/play/new-old',
		area: 'world',
		nameKey: 'newold_name',
		descKey: 'newold_desc',
		thumb: { k: 'batch', game: 'new-old', scene: 'shiny-shoe' }
	},
	{
		id: 'morning-evening',
		path: '/play/morning-evening',
		area: 'daily',
		nameKey: 'morneve_name',
		descKey: 'morneve_desc',
		thumb: { k: 'batch', game: 'morning-evening', scene: 'sunrise' }
	},
	{
		id: 'clean-dirty',
		path: '/play/clean-dirty',
		area: 'daily',
		nameKey: 'cleandirty_name',
		descKey: 'cleandirty_desc',
		thumb: { k: 'batch', game: 'clean-dirty', scene: 'clean-plate' }
	},
	{
		id: 'share-keep',
		path: '/play/share-keep',
		area: 'daily',
		nameKey: 'sharekeep_name',
		descKey: 'sharekeep_desc',
		thumb: { k: 'batch', game: 'share-keep', scene: 'two-kids-toy' }
	},
	{
		id: 'ask-grab',
		path: '/play/ask-grab',
		area: 'daily',
		nameKey: 'askgrab_name',
		descKey: 'askgrab_desc',
		thumb: { k: 'batch', game: 'ask-grab', scene: 'raise-hand' }
	},
	{
		id: 'magnet-or-not',
		path: '/play/magnet-or-not',
		area: 'world',
		nameKey: 'magnet_name',
		descKey: 'magnet_desc',
		thumb: { k: 'batch', game: 'magnet-or-not', scene: 'key' }
	},
	{
		id: 'solid-liquid',
		path: '/play/solid-liquid',
		area: 'world',
		nameKey: 'solidliq_name',
		descKey: 'solidliq_desc',
		thumb: { k: 'batch', game: 'solid-liquid', scene: 'ice-cube' }
	},
	{
		id: 'day-night-animal',
		path: '/play/day-night-animal',
		area: 'world',
		nameKey: 'dna_name',
		descKey: 'dna_desc',
		thumb: { k: 'batch', game: 'day-night-animal', scene: 'rooster' }
	},
	{
		id: 'double-number',
		path: '/play/double-number',
		area: 'numbers',
		nameKey: 'doublenum_name',
		descKey: 'doublenum_desc',
		thumb: { k: 'fruit', fruit: 'cherry' }
	},
	{
		id: 'even-odd',
		path: '/play/even-odd',
		area: 'numbers',
		nameKey: 'evenodd_name',
		descKey: 'evenodd_desc',
		thumb: { k: 'fruit', fruit: 'peach' }
	},
	{
		id: 'how-many-more',
		path: '/play/how-many-more',
		area: 'numbers',
		nameKey: 'howmore_name',
		descKey: 'howmore_desc',
		thumb: { k: 'fruit', fruit: 'peach', happy: true }
	},
	{
		id: 'last-sound',
		path: '/play/last-sound',
		area: 'letters',
		nameKey: 'lastsound_name',
		descKey: 'lastsound_desc',
		thumb: { k: 'firstsound', word: 'cat' }
	},
	{
		id: 'real-word',
		path: '/play/real-word',
		area: 'letters',
		nameKey: 'realword_name',
		descKey: 'realword_desc',
		thumb: { k: 'firstsound', word: 'dog' }
	},
	{
		id: 'word-or-picture',
		path: '/play/word-or-picture',
		area: 'letters',
		nameKey: 'wop_name',
		descKey: 'wop_desc',
		thumb: { k: 'fruit', fruit: 'lemon', happy: true }
	},
	{
		id: 'in-on-under',
		path: '/play/in-on-under',
		area: 'logic',
		nameKey: 'inonunder_name',
		descKey: 'inonunder_desc',
		thumb: { k: 'batch', game: 'in-on-under', scene: 'ball-in' }
	},
	{
		id: 'front-behind',
		path: '/play/front-behind',
		area: 'logic',
		nameKey: 'frontbehind_name',
		descKey: 'frontbehind_desc',
		thumb: { k: 'batch', game: 'front-behind', scene: 'ball-front' }
	},
	{
		id: 'push-pull',
		path: '/play/push-pull',
		area: 'world',
		nameKey: 'pushpull_name',
		descKey: 'pushpull_desc',
		thumb: { k: 'batch', game: 'push-pull', scene: 'push-door' }
	}
];

/** Games of one area, in shelf order. */
export function gamesForArea(games: readonly HomeGame[], area: AreaId): HomeGame[] {
	return games.filter((game) => game.area === area);
}

export interface AreaStats {
	games: number;
	started: number;
	done: number;
	total: number;
}

/** Aggregate progress for one area: games, started games, cleared levels. */
export function areaStats(
	games: readonly HomeGame[],
	area: AreaId,
	cleared: Record<string, number>
): AreaStats {
	const list = gamesForArea(games, area);
	let started = 0;
	let done = 0;
	for (const game of list) {
		const count = cleared[game.id] ?? 0;
		if (count > 0) started += 1;
		done += count;
	}
	return { games: list.length, started, done, total: list.length * 10 };
}

/** The in-progress game (1..9 cleared levels) closest to completion, if any. */
export function continueGame(
	games: readonly HomeGame[],
	cleared: Record<string, number>
): HomeGame | null {
	let best: HomeGame | null = null;
	for (const game of games) {
		const done = cleared[game.id] ?? 0;
		if (done >= 1 && done < 10 && (!best || done > (cleared[best.id] ?? 0))) best = game;
	}
	return best;
}

export interface Spotlight {
	game: HomeGame;
	inProgress: boolean;
}

/**
 * The "Next up" card of a room: its most-progressed in-progress game, or else
 * the first game of the room.
 */
export function spotlightGame(
	games: readonly HomeGame[],
	area: AreaId,
	cleared: Record<string, number>
): Spotlight | null {
	const list = gamesForArea(games, area);
	let best: HomeGame | null = null;
	for (const game of list) {
		const done = cleared[game.id] ?? 0;
		if (done >= 1 && done < 10 && (!best || done > (cleared[best.id] ?? 0))) best = game;
	}
	if (best) return { game: best, inProgress: true };
	return list[0] ? { game: list[0], inProgress: false } : null;
}

/** Three representative games shown as the art collage on each room door. */
export const ROOM_SAMPLES: Record<AreaId, readonly string[]> = {
	numbers: ['count-fruit', 'missing', 'money-coins'],
	letters: ['letters', 'spell-word', 'blend-sounds'],
	logic: ['color-shapes', 'jigsaw', 'follow-path'],
	world: ['what-time', 'seasons', 'animal-homes'],
	daily: ['wash-hands', 'feelings', 'healthy-choice']
};

export function roomSamples(games: readonly HomeGame[], area: AreaId): HomeGame[] {
	return ROOM_SAMPLES[area]
		.map((id) => games.find((game) => game.id === id))
		.filter((game): game is HomeGame => !!game);
}
