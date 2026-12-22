/**
 * Look up a Paraglide message by runtime key.
 *
 * The homepage catalog and other data-driven screens keep message keys as
 * data (`nameKey`, `descKey`, `AREA_NAME_KEY`) instead of hard-coding 98
 * static calls. Missing keys fail loudly in development and in tests.
 */
import { m } from '#lib/paraglide/messages.js';

type MessageFn = (params?: Record<string, unknown>) => string;

export function msg(key: string, params?: Record<string, unknown>): string {
	const fn = (m as unknown as Record<string, MessageFn | undefined>)[key];
	if (!fn) throw new Error(`Unknown message key: ${key}`);
	return fn(params);
}
