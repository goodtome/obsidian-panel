/**
 * Reading one excerpt out of the vault.
 *
 * Which file to read comes from the same seed as the choice itself, so a quote
 * costs a dozen `cachedRead` calls at worst and one at best. The alternative,
 * concatenating every note to pick a line from, would read the whole vault each
 * time a dashboard repaints. Walking forward from the seed means a file with
 * nothing quotable in it (a template, an index) is skipped rather than shown
 * empty.
 */

import type { App, TFile } from "obsidian";

import { QUOTE_ATTEMPTS, quoteParagraphs, seedIndex } from "../model/quote.ts";

export interface QuoteReading {
	text: string;
	path: string;
}

/** Markdown notes in scope, in a stable order so a seed means the same thing twice. */
function candidates(app: App, folder: string): TFile[] {
	const needle = folder.trim().replace(/\/+$/, "");
	const files = app.vault
		.getMarkdownFiles()
		.filter((file) => !needle || file.path === needle || file.path.startsWith(`${needle}/`));
	return files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

export async function loadQuote(
	app: App,
	folder: string,
	seed: string,
): Promise<QuoteReading | null> {
	const files = candidates(app, folder);
	if (files.length === 0) return null;

	const start = seedIndex(seed, files.length);
	for (let step = 0; step < Math.min(QUOTE_ATTEMPTS, files.length); step += 1) {
		const file = files[(start + step) % files.length];
		let contents: string;
		try {
			contents = await app.vault.cachedRead(file);
		} catch {
			continue;
		}
		const quotes = quoteParagraphs(contents);
		if (quotes.length > 0) {
			// Seeded by the file too, so the same seed does not walk into the same
			// note and always produce its first paragraph.
			return { text: quotes[seedIndex(`${seed}:${file.path}`, quotes.length)], path: file.path };
		}
	}
	return null;
}
