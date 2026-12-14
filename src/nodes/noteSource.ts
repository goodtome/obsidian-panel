import { getAllTags, TFile } from "obsidian";
import type { App } from "obsidian";

import type { ListedNote } from "../model/noteList.ts";

/**
 * Every markdown note, reduced to what the data nodes read.
 *
 * Shared by the chart and by the note list and timeline, so a tag filter means
 * the same thing in all three, and so there is one place to change if the
 * shape of "a note" ever does.
 *
 * Tags and frontmatter are read only when asked for: `getAllTags` and a cache
 * lookup per file are the parts of this that are not free, and a chart grouped
 * by folder needs neither.
 */
export function collectNotes(
	app: App,
	withTags: boolean,
	props: readonly string[] = [],
): ListedNote[] {
	const keys = props.map((key) => key.trim()).filter(Boolean);

	return app.vault.getMarkdownFiles().map((file) => {
		const parent = file.parent;
		const cache =
			withTags || keys.length > 0 ? app.metadataCache.getFileCache(file) : null;

		return {
			path: file.path,
			folder: parent && parent.path !== "/" ? parent.path : "",
			ctime: file.stat.ctime,
			mtime: file.stat.mtime,
			basename: file.basename,
			tags: cache ? (getAllTags(cache) ?? []) : [],
			values: keys.length > 0 ? readValues(cache?.frontmatter, keys) : undefined,
		};
	});
}

/**
 * The requested frontmatter keys as strings.
 *
 * YAML turns `20261104` into a number and `type: 个人,写作项目` into one string,
 * but it also turns a YAML list into an array; all three should reach the chart
 * as text, and a list joins with commas so the same split rule applies to both
 * spellings of "several values".
 */
function readValues(
	frontmatter: Record<string, unknown> | undefined,
	keys: readonly string[],
): Record<string, string> {
	const values: Record<string, string> = {};
	for (const key of keys) {
		const value = frontmatter?.[key];
		if (typeof value === "string") values[key] = value;
		else if (typeof value === "number" && Number.isFinite(value)) values[key] = String(value);
		else if (typeof value === "boolean") values[key] = String(value);
		else if (Array.isArray(value)) {
			values[key] = value
				.filter((item) => typeof item === "string" || typeof item === "number")
				.join(",");
		}
	}
	return values;
}

/**
 * One frontmatter value as a trimmed string, or empty when there is nothing
 * usable there.
 *
 * Numbers count as text here: `20261104` written without quotes becomes a
 * number in YAML, and a timeline asked to sort by that property should still
 * see a date rather than silently falling back to modified time.
 */
export function frontmatterString(app: App, file: TFile, key: string): string {
	if (!key.trim()) return "";
	const value = app.metadataCache.getFileCache(file)?.frontmatter?.[key.trim()];
	if (typeof value === "string") return value.trim();
	if (typeof value === "number" && Number.isFinite(value)) return String(value);
	return "";
}

/** The `TFile` behind a listed note, when the path still resolves. */
export function fileOf(app: App, path: string): TFile | null {
	const file = app.vault.getAbstractFileByPath(path);
	return file instanceof TFile ? file : null;
}
