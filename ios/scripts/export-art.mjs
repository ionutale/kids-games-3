#!/usr/bin/env node
/**
 * Convenience wrapper for running the exporter from `ios/`:
 *
 *   cd ios && node scripts/export-art.mjs
 */
import process from 'node:process';

import { exportArt } from '../../scripts/ios/art-export.mjs';

exportArt().catch((error) => {
	console.error(error.stack ?? error.message);
	process.exitCode = 1;
});
