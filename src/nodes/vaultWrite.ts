import type { App, TFile } from "obsidian";

/**
 * Read-modify-write a note's frontmatter, once.
 *
 * Three nodes write properties now, the "修改属性" action, the check-in and the
 * form, and each needs the same three things from Obsidian: the file is
 * re-read inside the write (so an edit landing in another pane is not
 * clobbered), the whole frontmatter block is rewritten in one go, and the write
 * is awaited so a notice can follow it rather than race it. Doing that once here
 * means none of the three re-implements it, and none of them can drift into
 * writing the file twice.
 */
export async function editFrontMatter<T>(
	app: App,
	file: TFile,
	edit: (frontmatter: Record<string, unknown>) => T,
): Promise<T> {
	const box: { value: T | null } = { value: null };
	await app.fileManager.processFrontMatter(file, (frontmatter: Record<string, unknown>) => {
		box.value = edit(frontmatter);
	});
	return box.value as T;
}

/** Set several properties at once, leaving the rest of the frontmatter alone. */
export async function setProperties(
	app: App,
	file: TFile,
	values: Record<string, unknown>,
): Promise<void> {
	await editFrontMatter(app, file, (frontmatter) => {
		Object.assign(frontmatter, values);
	});
}
