/** THROWAWAY PROTOTYPE helpers shared by the homepage variants. */
import { m } from '#lib/paraglide/messages.js';
import type { AreaId, HomeGame } from './games';

type MsgFn = (params?: Record<string, unknown>) => string;

/** Calls a paraglide message by runtime key. */
export function msg(key: string, params?: Record<string, unknown>): string {
	const fn = (m as unknown as Record<string, MsgFn | undefined>)[key];
	return fn ? fn(params) : key;
}

export function gameName(game: HomeGame): string {
	return msg(game.nameKey);
}

export function gameDesc(game: HomeGame): string {
	return msg(game.descKey);
}

/** Small typographic mark used for each area's badge. */
export const AREA_GLYPH: Record<AreaId, string> = {
	numbers: '123',
	letters: 'Aa',
	logic: '✦',
	world: '☀',
	daily: '♥'
};

/** First game with cleared levels in progress (1..9), closest to done. */
export function continueGame(games: HomeGame[], cleared: Record<string, number>): HomeGame | null {
	let best: HomeGame | null = null;
	for (const game of games) {
		const done = cleared[game.id] ?? 0;
		if (done >= 1 && done < 10 && (!best || done > (cleared[best.id] ?? 0))) best = game;
	}
	return best;
}

export function areaStats(
	games: HomeGame[],
	area: AreaId,
	cleared: Record<string, number>
): { games: number; started: number; done: number; total: number } {
	const list = games.filter((game) => game.area === area);
	let started = 0;
	let done = 0;
	for (const game of list) {
		const count = cleared[game.id] ?? 0;
		if (count > 0) started += 1;
		done += count;
	}
	return { games: list.length, started, done, total: list.length * 10 };
}
