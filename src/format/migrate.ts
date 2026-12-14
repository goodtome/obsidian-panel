/**
 * Version migration chain for `.panel` files.
 *
 * `parsePanel` runs the chain before handing a file to the renderer, so nothing
 * downstream has to know about older shapes. Adding a migration means appending
 * one entry here and bumping `FORMAT_VERSION` in `schema.ts`.
 */

import { FORMAT_VERSION, type PanelFile } from "./schema.ts";

export interface Migration {
	/** The version a file is at once this migration has run. */
	to: number;
	/** Shown in the warning list so the user knows their file was rewritten. */
	describe: string;
	apply(file: PanelFile): void;
}

export const MIGRATIONS: readonly Migration[] = [
	// Version 1 is the initial format. There is nothing to upgrade from yet.
];

export interface MigrationResult {
	/** The version the file was at on disk, or `null` if it was already current. */
	migratedFrom: number | null;
	/** Descriptions of the migrations that ran, in order. */
	applied: string[];
}

/**
 * Rewrites `file` in place up to `FORMAT_VERSION`.
 *
 * Assumes `file.version` is a finite number; `io.ts` normalises that before
 * calling, since a hand-edited file may be missing it entirely.
 */
export function migrate(file: PanelFile): MigrationResult {
	const from = file.version;
	if (from >= FORMAT_VERSION) return { migratedFrom: null, applied: [] };

	const applied: string[] = [];
	for (const migration of MIGRATIONS) {
		if (from >= migration.to || file.version >= migration.to) continue;
		migration.apply(file);
		file.version = migration.to;
		applied.push(migration.describe);
	}

	// A file can be older than the chain's first entry (e.g. a hand-written
	// `{"format":"panel"}` with no version). Stamp it as current rather than
	// looping forever on a gap the chain does not cover.
	file.version = FORMAT_VERSION;
	return { migratedFrom: from, applied };
}
