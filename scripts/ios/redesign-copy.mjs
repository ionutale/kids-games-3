/**
 * Redesigned per-game copy for the native game shell.
 *
 * Every folded web game added a persistent helper line (shown under the prompt
 * on the web page) and/or a stage-1 `? Help` box. The keys live in
 * `messages/<locale>.json`; this table maps each game id to its keys so the
 * content pack can carry the localized text to iOS without the app reading
 * web-only key names. Games with no entry predate the helper/help pattern.
 */
import { SUPPORTED_LOCALES, message } from './round-utils.mjs';

export const REDESIGN_COPY = Object.freeze({
	'abc-order': { helper: 'abc_chalk_hint', help: 'abc_chalk_help' },
	'above-below': { helper: 'above_ladder_hint', help: 'above_ladder_help' },
	'adding': { helper: null, help: 'adding_market_help' },
	'animal-homes': { helper: null, help: 'homes_garden_help' },
	'ask-grab': { helper: 'askgrab_easel_hint', help: 'askgrab_easel_help' },
	'bath': { helper: 'bath_caddy_hint', help: 'bath_caddy_help' },
	'before-after': { helper: 'bef_train_hint', help: 'bef_train_help' },
	'blend-sounds': { helper: 'blend_smoothie_hint', help: 'blend_smoothie_help' },
	'body-parts': { helper: null, help: 'body_poster_help' },
	'brush-teeth': { helper: 'brush_sink_help', help: null },
	'clean-dirty': { helper: 'cleandirty_yard_hint', help: 'cleandirty_yard_help' },
	'color-shapes': { helper: null, help: 'shapes_crane_help' },
	'compare-numbers': { helper: 'cmp_derby_hint', help: 'cmp_derby_help' },
	'complete-set': { helper: 'set_picnic_hint', help: 'set_picnic_help' },
	'day-jobs': { helper: 'dayjobs_helper', help: 'dayjobs_board_help' },
	'day-night': { helper: 'daynight_window_hint', help: 'daynight_window_help' },
	'day-night-animal': { helper: 'dna_trail_hint', help: 'dna_trail_help' },
	'days-week': { helper: 'days_train_hint', help: 'days_train_help' },
	'double-number': { helper: 'doublenum_wire_hint', help: 'doublenum_wire_help' },
	'dress-weather': { helper: 'dress_room_hint', help: null },
	'even-odd': { helper: 'evenodd_porch_hint', help: 'evenodd_porch_help' },
	'first-sound': { helper: 'firstsound_garden_hint', help: 'firstsound_garden_help' },
	'five-senses': { helper: null, help: 'senses_playroom_help' },
	'follow-path': { helper: 'path_trail_hint', help: 'path_trail_help' },
	'front-behind': { helper: 'fb_theatre_hint', help: 'fb_theatre_help' },
	'full-empty': { helper: 'fullempty_picnic_hint', help: 'fullempty_picnic_help' },
	'half-share': { helper: 'half_picnic_hint', help: 'half_picnic_help' },
	'hard-soft': { helper: 'hardsoft_mat_hint', help: 'hardsoft_mat_help' },
	'healthy-choice': { helper: 'healthy_meadow_hint', help: 'healthy_meadow_help' },
	'heavy-light': { helper: 'heavy_seesaw_hint', help: 'heavy_seesaw_help' },
	'hot-cold': { helper: 'hotcold_thermo_hint', help: 'hotcold_thermo_help' },
	'how-many-more': { helper: 'howmore_picnic_hint', help: 'howmore_picnic_help' },
	'hungry-thirsty': { helper: 'hunger_plate_hint', help: 'hunger_plate_help' },
	'in-on-under': { helper: 'inou_kitchen_hint', help: 'inou_kitchen_help' },
	'inside-outside': { helper: 'inout_door_hint', help: 'inout_door_help' },
	'jigsaw': { helper: null, help: 'jigsaw_golden_help' },
	'land-water-air': { helper: 'habitat_scene_hint', help: 'habitat_scene_help' },
	'last-sound': { helper: 'lastsound_bot_hint', help: 'lastsound_bot_help' },
	'left-right': { helper: 'lr_fork_hint', help: 'lr_fork_help' },
	'letter-case': { helper: 'case_doors_hint', help: 'case_doors_help' },
	'loud-quiet': { helper: 'loudquiet_fader_hint', help: 'loudquiet_fader_help' },
	'magnet-or-not': { helper: 'magnet_crane_hint', help: 'magnet_crane_help' },
	'make-ten': { helper: 'maketen_orchard_hint', help: 'maketen_orchard_help' },
	'map-places': { helper: 'map_atlas_hint', help: 'map_atlas_help' },
	'match-count': { helper: 'match_picnic_hint', help: 'match_picnic_help' },
	'memory': { helper: null, help: 'memory_cottage_help' },
	'missing': { helper: 'missing_stall_hint', help: 'missing_stall_help' },
	'money-coins': { helper: 'money_stand_hint', help: 'money_stand_help' },
	'months': { helper: 'months_wheel_hint', help: 'months_wheel_help' },
	'morning-evening': { helper: 'morneve_tray_hint', help: 'morneve_tray_help' },
	'near-far': { helper: 'nearfar_lever_hint', help: 'nearfar_lever_help' },
	'new-old': { helper: 'newold_shop_hint', help: 'newold_shop_help' },
	'next-number': { helper: 'next_trail_hint', help: 'next_trail_help' },
	'num-before-after': { helper: 'numba_train_hint', help: 'numba_train_help' },
	'object-size': { helper: 'objsize_doors_hint', help: 'objsize_doors_help' },
	'odd-one': { helper: 'odd_shelf_hint', help: 'odd_shelf_help' },
	'open-closed': { helper: 'openclosed_porch_hint', help: 'openclosed_porch_help' },
	'pattern': { helper: null, help: 'pat_meadow_help' },
	'place-value': { helper: 'place_tray_hint', help: 'place_tray_help' },
	'plant-animal': { helper: 'plantani_wheel_hint', help: 'plantani_wheel_help' },
	'position': { helper: 'pos_row_hint', help: 'pos_row_help' },
	'push-pull': { helper: 'pushpull_porch_hint', help: 'pushpull_porch_help' },
	'read-word': { helper: 'read_storybook_hint', help: 'read_storybook_help' },
	'real-word': { helper: 'realword_bot_hint', help: 'realword_bot_help' },
	'recycle-sort': { helper: 'recycle_meadow_hint', help: 'recycle_meadow_help' },
	'rhyme': { helper: 'rhyme_shelf_hint', help: 'rhyme_shelf_help' },
	'rough-smooth': { helper: 'roughsmooth_table_hint', help: 'roughsmooth_table_help' },
	'safe-choice': { helper: 'safe_crossing_hint', help: 'safe_crossing_help' },
	'same-number': { helper: 'samenum_tea_hint', help: 'samenum_tea_help' },
	'same-pair': { helper: 'same_frame_hint', help: 'same_frame_help' },
	'seasons': { helper: null, help: 'season_mail_help' },
	'sentence-order': { helper: 'sentord_line_hint', help: 'sentord_line_help' },
	'shadow-match': { helper: 'shadow_puppet_hint', help: 'shadow_puppet_help' },
	'shape-pattern': { helper: 'shp_bead_hint', help: 'shp_bead_help' },
	'share-keep': { helper: null, help: 'sharekeep_play_help' },
	'sides': { helper: 'sides_garden_hint', help: 'sides_garden_help' },
	'sink-float': { helper: 'sinkfloat_tank_hint', help: 'sinkfloat_tank_help' },
	'skip-count': { helper: 'skip_trail_hint', help: 'skip_trail_help' },
	'small-big': { helper: 'order_shed_hint', help: 'order_shed_help' },
	'solid-liquid': { helper: 'solidliq_kitchen_hint', help: 'solidliq_kitchen_help' },
	'sort-color': { helper: 'sort_station_hint', help: 'sort_station_help' },
	'sort-kind': { helper: 'kind_picnic_hint', help: 'kind_picnic_help' },
	'spell-word': { helper: 'spell_garden_hint', help: 'spell_garden_help' },
	'stop-go': { helper: 'stopgo_signal_hint', help: 'stopgo_signal_help' },
	'subtract': { helper: 'subtract_orchard_hint', help: 'subtract_orchard_help' },
	'syllable': { helper: 'syl_clap_hint', help: 'syl_clap_help' },
	'up-down': { helper: 'updown_lift_hint', help: 'updown_lift_help' },
	'wash-hands': { helper: null, help: 'wash_sink_help' },
	'weather': { helper: 'weather_window_hint', help: 'weather_window_help' },
	'wet-dry': { helper: 'wetdry_pond_hint', help: 'wetdry_pond_help' },
	'what-time': { helper: 'time_tower_hint', help: 'time_tower_help' },
	'word-length': { helper: 'wordlen_train_hint', help: 'wordlen_train_help' },
	'word-or-picture': { helper: 'wop_story_hint', help: 'wop_story_help' },
});

/**
 * Localized helper/help copy for one game, or null when the game has none.
 * @param {string} locale
 * @param {string} gameId
 * @returns {{ helper: string | null, help: string | null } | null}
 */
export function redesignCopy(locale, gameId) {
	if (!SUPPORTED_LOCALES.includes(locale)) {
		throw new Error(`Unsupported locale '${locale}'`);
	}
	const entry = REDESIGN_COPY[gameId];
	if (!entry) return null;
	return {
		helper: entry.helper ? message(locale, entry.helper) : null,
		help: entry.help ? message(locale, entry.help) : null
	};
}
