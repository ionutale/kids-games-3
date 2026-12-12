/**
 * Build-only resolver hook for the web's TypeScript ESM sources.
 *
 * The web modules use the `./name.js` specifier convention for `.ts` files.
 * Node strips TypeScript types natively but resolves that `.js` specifier
 * literally, so a module with a *runtime* `.js` import (for example
 * `src/lib/read-word.ts` importing `CLOSE_FEELINGS`) cannot be loaded by the
 * content generators without help. The hook maps only relative `.js`
 * specifiers under `src/lib/` to their `.ts` source; Vite and the app are
 * untouched, and there is no dependency change.
 *
 * Registered modules must be imported dynamically, after this runs.
 */
import { registerHooks } from 'node:module';

let registered = false;

export function enableTypeScriptSourceResolution() {
	if (registered) return;
	registered = true;
	registerHooks({
		resolve(specifier, context, nextResolve) {
			if (specifier.endsWith('.js') && context.parentURL?.includes('/src/lib/')) {
				try {
					return nextResolve(specifier.replace(/\.js$/, '.ts'), context);
				} catch {
					// Fall back to the literal specifier when no `.ts` sibling exists.
				}
			}
			return nextResolve(specifier, context);
		}
	});
}
