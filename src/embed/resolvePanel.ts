/**
 * Finding the `.panel` file a code block names.
 *
 * Its own module rather than part of `PanelEmbed` because the reference node
 * resolves a panel the same way, and having it import the embed would make the
 * renderer map, which the embed imports, depend on itself.
 */

import { TFile, normalizePath } from "obsidian";
import type { App } from "obsidian";

import { PANEL_EXTENSION } from "../format/schema.ts";

/**
 * Turn a code block's text into a file.
 *
 * Accepts what a person would actually type: a path, a `[[wikilink]]`, or a
 * bare name. Obsidian's link resolution only adds `.md` on its own, so a name
 * with no extension is also tried as a panel. Otherwise `[[演示]]` would fail
 * while `[[演示.panel]]` worked, which is exactly the kind of difference nobody
 * guesses. A full path the link cache does not track falls back to the index.
 */
export function resolvePanelFile(app: App, raw: string, notePath: string): TFile | null {
	const linkpath = linkpathOf(raw);
	if (!linkpath) return null;

	const candidates = [linkpath];
	if (!/\.[a-z0-9]+$/i.test(linkpath)) {
		candidates.push(`${linkpath}.${PANEL_EXTENSION}`);
	}

	for (const candidate of candidates) {
		const linked = app.metadataCache.getFirstLinkpathDest(candidate, notePath);
		if (linked) return linked;
	}
	for (const candidate of candidates) {
		const direct = app.vault.getAbstractFileByPath(normalizePath(candidate));
		if (direct instanceof TFile) return direct;
	}
	return null;
}

function linkpathOf(raw: string): string {
	let text = raw.trim();
	if (text.startsWith("!")) text = text.slice(1).trim();
	const wrapped = /^\[\[([\s\S]+)\]\]$/.exec(text);
	if (wrapped) text = wrapped[1];
	// Drop a heading and an alias: [[file#part|shown text]].
	return text.split("|")[0].split("#")[0].trim();
}
