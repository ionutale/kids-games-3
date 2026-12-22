import { describe, expect, test } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
	AREAS,
	AREA_MARK,
	AREA_NAME_KEY,
	GAMES,
	ROOM_SAMPLES,
	areaStats,
	continueGame,
	gamesForArea,
	roomSamples,
	spotlightGame
} from './home-catalog';

const LOCALES = ['it', 'ro', 'en', 'de'] as const;

function messages(locale: string): Record<string, string> {
	const file = path.join(process.cwd(), 'messages', `${locale}.json`);
	return JSON.parse(fs.readFileSync(file, 'utf8'));
}

describe('home catalog', () => {
	test('lists all 98 games with unique ids and paths', () => {
		expect(GAMES).toHaveLength(98);
		expect(new Set(GAMES.map((game) => game.id)).size).toBe(98);
		expect(new Set(GAMES.map((game) => game.path)).size).toBe(98);
		for (const game of GAMES) expect(game.path).toBe(`/play/${game.id}`);
		const counts = Object.fromEntries(
			AREAS.map((area) => [area, gamesForArea(GAMES, area).length])
		);
		expect(counts).toEqual({ numbers: 19, letters: 16, logic: 21, world: 27, daily: 15 });
	});

	test('every catalog path has a real play route directory', () => {
		const playDir = path.join(process.cwd(), 'src/routes/play');
		const routes = new Set(
			fs
				.readdirSync(playDir, { withFileTypes: true })
				.filter((entry) => entry.isDirectory())
				.map((entry) => entry.name)
		);
		const missing = GAMES.filter((game) => !routes.has(game.id)).map((game) => game.id);
		expect(missing).toEqual([]);
		expect(routes.size).toBe(GAMES.length);
	});

	test('every catalog message key exists in all four locales', () => {
		const keys = new Set<string>([
			'home_choose_room',
			'home_rooms',
			'home_start_here',
			'home_games',
			'home_levels',
			'continuePlaying',
			'progress',
			'allGames',
			'allAreas',
			'play',
			'tagline'
		]);
		for (const game of GAMES) {
			keys.add(game.nameKey);
			keys.add(game.descKey);
		}
		for (const area of AREAS) keys.add(AREA_NAME_KEY[area]);
		for (const locale of LOCALES) {
			const table = messages(locale);
			for (const key of keys) {
				expect(typeof table[key], `${locale}: ${key}`).toBe('string');
				expect(table[key].trim().length, `${locale}: ${key}`).toBeGreaterThan(0);
			}
		}
	});

	test('area badges are unique and room samples belong to their area', () => {
		expect(new Set(AREAS.map((area) => AREA_MARK[area])).size).toBe(AREAS.length);
		for (const area of AREAS) {
			expect(ROOM_SAMPLES[area]).toHaveLength(3);
			const samples = roomSamples(GAMES, area);
			expect(samples).toHaveLength(3);
			for (const sample of samples) expect(sample.area).toBe(area);
		}
	});

	test('thumb descriptors carry the props their art component needs', () => {
		const required: Record<string, string[]> = {
			fruit: ['fruit'],
			shape: ['shape', 'color'],
			bunny: ['emotion'],
			step: ['step'],
			brush: ['step'],
			bath: ['step'],
			food: ['food'],
			clothes: ['clothes'],
			weather: ['weather'],
			season: ['season'],
			jigsaw: ['scene'],
			homeAnimal: ['animal'],
			senses: ['cue'],
			batch: ['game', 'scene'],
			openclosed: ['subject'],
			place: ['place'],
			dayjobs: ['scene'],
			safe: ['scene'],
			hunger: ['cue'],
			recycle: ['item'],
			clock: ['hour', 'part'],
			coin: ['value'],
			daynight: ['scene'],
			wetdry: ['scene'],
			hotcold: ['scene'],
			nearfar: ['scene'],
			insideoutside: ['scene'],
			updown: ['scene'],
			leftright: ['side', 'cue'],
			path: ['layout'],
			plantanimal: ['subject'],
			landwaterair: ['subject'],
			weight: ['object'],
			setface: ['face'],
			sides: ['shape'],
			firstsound: ['word'],
			sentenceorder: ['story', 'step'],
			letter: ['text'],
			body: []
		};
		for (const game of GAMES) {
			const keys = required[game.thumb.k];
			expect(keys, `${game.id}: unknown thumb kind ${game.thumb.k}`).toBeDefined();
			for (const key of keys) {
				expect(game.thumb[key], `${game.id}: ${game.thumb.k}.${key}`).toBeDefined();
			}
		}
	});
});

describe('home progress helpers', () => {
	test('areaStats counts started games and cleared levels', () => {
		const cleared = { 'count-fruit': 10, adding: 4, 'color-shapes': 3 };
		expect(areaStats(GAMES, 'numbers', cleared)).toEqual({
			games: 19,
			started: 2,
			done: 14,
			total: 190
		});
		expect(areaStats(GAMES, 'logic', cleared)).toEqual({
			games: 21,
			started: 1,
			done: 3,
			total: 210
		});
		expect(areaStats(GAMES, 'daily', {})).toEqual({ games: 15, started: 0, done: 0, total: 150 });
	});

	test('continueGame picks the most advanced in-progress game', () => {
		expect(continueGame(GAMES, {})).toBeNull();
		expect(continueGame(GAMES, { 'count-fruit': 10 })).toBeNull();
		expect(continueGame(GAMES, { 'count-fruit': 10, adding: 2, bath: 5 })?.id).toBe('bath');
		expect(continueGame(GAMES, { 'new-old': 3, letters: 3 })).toBeTruthy();
	});

	test('spotlightGame prefers the room in-progress game, else the first game', () => {
		const cleared = { 'new-old': 3, bath: 5 };
		const world = spotlightGame(GAMES, 'world', cleared);
		expect(world?.game.id).toBe('new-old');
		expect(world?.inProgress).toBe(true);
		expect(spotlightGame(GAMES, 'daily', cleared)?.game.id).toBe('bath');
		const logic = spotlightGame(GAMES, 'logic', cleared);
		expect(logic?.game.id).toBe('color-shapes');
		expect(logic?.inProgress).toBe(false);
		// A finished game is not "in progress": the first game of the room shows.
		expect(spotlightGame(GAMES, 'daily', { bath: 10 })?.game.id).toBe('feelings');
	});
});
