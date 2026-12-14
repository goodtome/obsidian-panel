/**
 * Choosing and ordering the notes behind a list, a gallery or a timeline.
 *
 * The scope rules are not restated here: they come from `scopeNotes` in
 * `chart.ts`, so a list of a tag and a count of the same tag can never disagree,
 * both call the same function, and an empty folder means nothing in both.
 */

import { t } from "../i18n.ts";
import { scopeNotes } from "./chart.ts";
import type { ChartNote } from "./chart.ts";

/** Where a list gets its notes. Same three scopes as a chart, deliberately. */
export const NOTE_SOURCES = ["folder", "tag", "all"] as const;
export type NoteSource = (typeof NOTE_SOURCES)[number];

export const NOTE_SORTS = ["name", "nameDesc", "created", "modified"] as const;
export type NoteSort = (typeof NOTE_SORTS)[number];

/** How a list draws itself. */
export const NOTE_VIEWS = ["gallery", "list"] as const;
export type NoteView = (typeof NOTE_VIEWS)[number];

/** One note, with the few extra fields a row or a card needs. */
export interface ListedNote extends ChartNote {
	/** File name without `.md`. */
	basename: string;
	/** Last write, in milliseconds. */
	mtime: number;
}

export interface NoteQuery {
	source: NoteSource;
	target: string;
	sort: NoteSort;
	limit: number;
}

/** The notes in scope, ordered, cut to `limit`. */
export function selectNotes(notes: readonly ListedNote[], query: NoteQuery): ListedNote[] {
	const scoped = scopeNotes(notes, query.source, query.target) as ListedNote[];
	scoped.sort(comparatorFor(query.sort));
	return scoped.slice(0, Math.max(1, Math.floor(query.limit)));
}

/**
 * A vertical timeline's order: newest first, by the date the caller assigns.
 *
 * A note with no usable date falls back to its last write rather than being
 * dropped. An old note someone touched today belongs at the top of a timeline,
 * not outside it, and the fallback is why this takes a `dateOf` function
 * instead of a key name: reading frontmatter is the caller's job.
 *
 * Scoping goes through `scopeNotes` like the list does, so a timeline of a tag
 * and a list of the same tag hold the same notes.
 */
export function timelineOrder(
	notes: readonly ListedNote[],
	query: { source: NoteSource; target: string; limit: number },
	dateOf: (note: ListedNote) => number | null,
): ListedNote[] {
	const scoped = scopeNotes(notes, query.source, query.target) as ListedNote[];
	const keyed = scoped.map((note) => ({ note, when: dateOf(note) ?? note.mtime }));
	keyed.sort((a, b) => b.when - a.when || comparePath(a.note, b.note));
	return keyed.slice(0, Math.max(1, Math.floor(query.limit))).map((entry) => entry.note);
}

/** The folder a row shows, or a label for the vault root. */
export function folderLabel(note: ListedNote): string {
	return note.folder || t("根目录", "Vault root");
}

function comparatorFor(sort: NoteSort): (a: ListedNote, b: ListedNote) => number {
	switch (sort) {
		case "name":
			return (a, b) => compareText(a.basename, b.basename) || comparePath(a, b);
		case "nameDesc":
			return (a, b) => compareText(b.basename, a.basename) || comparePath(a, b);
		case "created":
			return (a, b) => b.ctime - a.ctime || comparePath(a, b);
		default:
			return (a, b) => b.mtime - a.mtime || comparePath(a, b);
	}
}

/** Code-unit order, so a tie does not depend on the runtime's ICU data. */
function compareText(a: string, b: string): number {
	return a < b ? -1 : a > b ? 1 : 0;
}

function comparePath(a: ListedNote, b: ListedNote): number {
	return compareText(a.path, b.path);
}
