/**
 * Where a day's note goes, and what it is called.
 *
 * The two fields that decide this are plain text, and the placeholders are
 * explicit braces rather than a moment format string. That is the whole point:
 * moment reads any `D`, `d`, `M`, `Y`, `H`, `m`, `s` or `a` in a string as a
 * token, so a folder called `Daily`, or a name someone typed as `YYYY-MM-DD`
 * after seeing Obsidian's own daily-notes setting, would be rewritten into
 * something nobody asked for, and silently. Braces only mean what they say, and
 * what is left is a pure function with tests rather than a rule learned by
 * watching a filename come out wrong.
 *
 * Kept free of `obsidian` so the awkward cases, a folder field with a trailing
 * slash, a name that already ends in `.md`, a placeholder nobody defined, are
 * covered by tests instead of found in the vault.
 */
import { t } from "../i18n.ts";

/** The name a day's note gets when nothing else is configured. */
export const DEFAULT_DAY_NAME_FORMAT = "{YYYY}{MM}{DD}";

/**
 * The name a "new note" click action gives its note when nothing is configured.
 *
 * To the second, not to the day: the action is a button on a dashboard, so it is
 * pressed more than once a day, and a day-precision name would make every press
 * after the first land on the note the first one made.
 */
export const DEFAULT_QUICK_NAME_FORMAT = "{YYYY}{MM}{DD}-{HH}{mm}{ss}";

/** Used when the name field is empty, so a create cannot produce a nameless file. */
const FALLBACK_NAME = t("未命名", "Untitled");

const TOKENS = /\{(YYYY|MM|DD|HH|mm|ss)\}/g;

function pad(value: number): string {
	return String(value).padStart(2, "0");
}

/**
 * Replace `{YYYY}` / `{MM}` / `{DD}` (and the clock's `{HH}` / `{mm}` / `{ss}`)
 * with that date's numbers; anything else is left alone.
 *
 * The clock tokens exist for names that need to be unique to the second, a
 * form written into a fresh note per submission. A date passed in at midnight,
 * which is what the calendar does, expands them all to `00`.
 */
export function expandDayTokens(text: string, date: Date): string {
	return text.replace(TOKENS, (_match, token: string) => {
		switch (token) {
			case "YYYY":
				return String(date.getFullYear());
			case "MM":
				return pad(date.getMonth() + 1);
			case "DD":
				return pad(date.getDate());
			case "HH":
				return pad(date.getHours());
			case "mm":
				return pad(date.getMinutes());
			default:
				return pad(date.getSeconds());
		}
	});
}

export interface DailyNoteTarget {
	/** The cleaned folder path, or `""` for the vault root. */
	folder: string;
	/** The file name, without `.md`. */
	name: string;
	/** The full vault path, folder and name joined with `.md`. */
	path: string;
}

/**
 * Turn an expanded folder and name into the three things the caller needs.
 *
 * Returned as parts rather than a single path because creating a note needs
 * them apart: Templater takes the folder and the file name as separate
 * arguments. Splitting the path back up at that call site would mean two places
 * deciding what a folder boundary is.
 */
export function dailyNoteTarget(folder: string, name: string): DailyNoteTarget {
	const cleanFolder = folder
		.trim()
		.replace(/\/{2,}/g, "/")
		.replace(/^\/+|\/+$/g, "");
	const cleanName = name.trim().replace(/\.md$/i, "") || FALLBACK_NAME;

	return {
		folder: cleanFolder,
		name: cleanName,
		path: cleanFolder ? `${cleanFolder}/${cleanName}.md` : `${cleanName}.md`,
	};
}
