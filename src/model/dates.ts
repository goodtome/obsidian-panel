/**
 * Date arithmetic for the progress widget.
 *
 * Kept pure and free of `obsidian` so the awkward parts, a boundary field the
 * user typed by hand, a range that runs backwards, are covered by tests rather
 * than discovered on someone's dashboard.
 */

/** Midnight local time on the same calendar day. */
export function startOfDay(date: Date): Date {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Whether two instants fall on the same calendar day, local time.
 *
 * Read through `startOfDay` rather than by comparing three getters, so the
 * answer here is the same one the day-based widgets get when they normalize a
 * date before doing arithmetic on it.
 */
export function sameDay(a: Date, b: Date): boolean {
	return startOfDay(a).getTime() === startOfDay(b).getTime();
}

/**
 * The last instant of a day, so a range ending "today" is not over at midnight.
 *
 * Exported for the chart's range fields, which take a date and mean all of it:
 * a filter that stopped at midnight on its last day would quietly lose that
 * day's notes.
 */
export function endOfDay(date: Date): Date {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}

/**
 * Reads a boundary field: `YYYY-MM-DD`, a relative word, anything `Date` can
 * parse, or `null` for empty and nonsense. Returning `null` rather than a
 * fallback lets the caller decide what an unset boundary means.
 *
 * The relative words are what keep a "this year" progress bar from needing a
 * hand-edit every January.
 */
export function parseBoundary(value: string): Date | null {
	const text = value.trim();
	if (!text) return null;

	const now = new Date();
	switch (text.toLowerCase().replace(/[\s_-]/g, "")) {
		case "today":
			return startOfDay(now);
		case "startofyear":
			return new Date(now.getFullYear(), 0, 1);
		case "endofyear":
			return endOfDay(new Date(now.getFullYear(), 11, 31));
		case "startofmonth":
			return new Date(now.getFullYear(), now.getMonth(), 1);
		case "endofmonth":
			return endOfDay(new Date(now.getFullYear(), now.getMonth() + 1, 0));
		default:
			break;
	}

	const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
	if (iso) {
		const [, year, month, day] = iso.map(Number);
		const date = new Date(year, month - 1, day);
		if (Number.isNaN(date.getTime())) return null;
		// `new Date` rolls 2026-02-30 forward into March, which would silently
		// turn a typo into a plausible-looking range. Reject it instead.
		if (date.getMonth() !== month - 1 || date.getDate() !== day) return null;
		return date;
	}

	const parsed = new Date(text);
	return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * A calendar day as notes actually write one.
 *
 * `2026-11-04`, `2026/11/4`, `20261104`, and a property that carries a time
 * after the date all read as that day. Parsed by hand into a local date rather
 * than handed to `new Date(text)`: that parse is UTC for a bare `YYYY-MM-DD`,
 * so a note dated the 4th would sit on the 3rd for anyone west of Greenwich.
 *
 * **Why the trailing guard:** `20240728232242` is a plausible uid, and a loose
 * date regex would read its first eight digits as a day. Requiring the match to
 * end there (or be followed by a space or `T`) keeps long numbers out.
 */
export function parseDayKey(value: string): Date | null {
	const text = value.trim();
	const m = /^(\d{4})[-/.]?(\d{1,2})[-/.]?(\d{1,2})(?:[ T]|$)/.exec(text);
	if (!m) return null;

	const day = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
	if (Number.isNaN(day.getTime())) return null;
	// A day of 30 in February rolls forward into March. Reject it instead.
	if (day.getMonth() !== Number(m[2]) - 1 || day.getDate() !== Number(m[3])) return null;
	return day;
}

/** How far `now` has travelled from `start` to `end`, clamped to 0..1. */
export function progressBetween(start: Date, end: Date, now: Date): number {
	const span = end.getTime() - start.getTime();
	if (span <= 0) return now.getTime() >= end.getTime() ? 1 : 0;
	return Math.min(Math.max((now.getTime() - start.getTime()) / span, 0), 1);
}

/** Whole days from `from` to `to`, rounded up; negative once `to` is past. */
export function daysBetween(from: Date, to: Date): number {
	// Compare wall-clock time, not instants: a daylight-saving switch between
	// the two dates would otherwise add or drop an hour and tip the rounding.
	const wall = (date: Date) => date.getTime() - date.getTimezoneOffset() * 60_000;
	return Math.ceil((wall(to) - wall(from)) / 86_400_000);
}

/**
 * The default range: this calendar year, ending on the last instant of
 * December 31 so that "days remaining" reaches zero on the final day rather
 * than one.
 */
export function yearRange(now: Date): { start: Date; end: Date } {
	const year = now.getFullYear();
	return {
		start: new Date(year, 0, 1),
		end: new Date(year, 11, 31, 23, 59, 59, 999),
	};
}
