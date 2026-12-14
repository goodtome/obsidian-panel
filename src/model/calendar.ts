/**
 * The month grid, and the rule for marking a day.
 *
 * Kept pure and free of `obsidian` so the parts that are easy to get wrong,
 * which weekday a month starts on, a filename that merely *looks* like a date,
 * a week that straddles two months, a folder name that is a prefix of another
 * folder's name, are covered by tests rather than found by looking at a
 * calendar.
 */

export const WEEK_STARTS = ["monday", "sunday"] as const;

export type WeekStart = (typeof WEEK_STARTS)[number];

import { isEnglish } from "../i18n.ts";

/** Monday first, which is the order most of the world reads a calendar in. */
const WEEKDAY_LABELS = ["一", "二", "三", "四", "五", "六", "日"] as const;
const WEEKDAY_LABELS_EN = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] as const;

export interface CalendarCell {
	/** Day of the month, or `null` for the blanks that pad the first and last week. */
	day: number | null;
	/** Paths of the notes that mark this day, in a stable order. */
	notes: readonly string[];
}

function pad(value: number): string {
	return String(value).padStart(2, "0");
}

function basename(path: string): string {
	const cut = path.lastIndexOf("/");
	return cut === -1 ? path : path.slice(cut + 1);
}

/** `20261103` for the 3rd of November 2026. */
export function dayKey(year: number, month: number, day: number): string {
	return `${year}${pad(month + 1)}${pad(day)}`;
}

/**
 * `2026-11-03`, for when a date is shown to someone rather than compared.
 *
 * Separate from `dayKey` because the two answer different questions: the key is
 * a lookup that must never be pretty, this one is a tooltip on a day that has no
 * note yet, where the month and year are the part the cell cannot show.
 */
export function dayLabel(year: number, month: number, day: number): string {
	return `${year}-${pad(month + 1)}-${pad(day)}`;
}

/**
 * The date a filename starts with, as `YYYYMMDD`, or `null` if it starts with
 * no date at all.
 *
 * Separators are optional and may be `-`, `_` or `.`, because a vault tends to
 * accumulate more than one convention: `20261103.md`, `2026-11-03_每日计划复盘.md`
 * and `2026_11_03` all mean the third of November. A digit may not follow the
 * day, so `261030_1044125641@…` is not a date. It is a licence file that
 * happens to start with six digits.
 */
export function leadingDateKey(name: string): string | null {
	const match = /^(\d{4})[-_.]?(\d{2})[-_.]?(\d{2})(?!\d)/.exec(name);
	return match ? `${match[1]}${match[2]}${match[3]}` : null;
}

/**
 * The folders a `folder` field names, cleaned and in order.
 *
 * Every field that takes a folder is read this way, the calendar's, and the
 * `target` of every node that scopes by folder, so "these two folders" is
 * spelled the same wherever it is asked for.
 *
 * Several may be named at once (separated by a comma or a newline) for a vault
 * that keeps an archive of older reviews beside the current ones. The order is
 * part of the answer, not just an implementation detail: the first one is also
 * where a newly created day's note goes, so that a calendar marking two folders
 * does not have to be told twice where "here" is.
 */
export function markScopes(folder: string): string[] {
	return folder
		.split(/[\n,，;；]/)
		.map((part) => part.trim().replace(/\/+$/, ""))
		.filter((part) => part.length > 0);
}

/**
 * Which days have a note, keyed by `YYYYMMDD`.
 *
 * A note marks a day when it sits in, or under, one of the folders named in
 * `folder`, and its filename starts with that date. Subfolders count, because
 * daily notes get filed by year as often as not, and several folders may be
 * named at once (separated by a comma or a newline) for a vault that keeps an
 * archive of older reviews beside the current ones.
 *
 * An empty folder marks nothing rather than falling back to the whole vault:
 * this vault alone has 646 dated filenames, including weekly reports and a
 * licence key, and a calendar that counted those would be wrong in a way that
 * looks like a bug in the calendar.
 */
export function markDays(
	paths: readonly string[],
	folder: string,
): Map<string, string[]> {
	const marks = new Map<string, string[]>();
	const scopes = markScopes(folder);
	if (scopes.length === 0) return marks;

	// The trailing slash is what keeps `400-项目笔记备份` out of `400-项目笔记`.
	const prefixes = scopes.map((scope) => `${scope}/`);
	for (const path of paths) {
		if (!prefixes.some((prefix) => path.startsWith(prefix))) continue;
		const key = leadingDateKey(basename(path));
		if (!key) continue;

		const existing = marks.get(key);
		if (existing) existing.push(path);
		else marks.set(key, [path]);
	}

	// A stable order, so the note a click opens does not change between reloads.
	for (const list of marks.values()) list.sort();
	return marks;
}

/** `0` for Sunday … `6` for Saturday, the way `Date.getDay` counts. */
function firstWeekdayOffset(weekStart: WeekStart): number {
	return weekStart === "monday" ? 1 : 0;
}

/**
 * The weeks of one month, each with exactly seven cells.
 *
 * Rows are as many as the month needs. A February that fits in four weeks does
 * not get two blank rows, and `null` days pad the ends so the columns line up
 * under the weekday headings.
 */
export function monthGrid(
	year: number,
	month: number,
	weekStart: WeekStart,
	marks: ReadonlyMap<string, readonly string[]>,
): CalendarCell[][] {
	const first = new Date(year, month, 1);
	const lead = (first.getDay() - firstWeekdayOffset(weekStart) + 7) % 7;
	const total = new Date(year, month + 1, 0).getDate();

	const cells: CalendarCell[] = [];
	for (let i = 0; i < lead; i += 1) cells.push({ day: null, notes: [] });
	for (let day = 1; day <= total; day += 1) {
		cells.push({ day, notes: marks.get(dayKey(year, month, day)) ?? [] });
	}
	while (cells.length % 7 !== 0) cells.push({ day: null, notes: [] });

	const weeks: CalendarCell[][] = [];
	for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
	return weeks;
}

/** The seven column headings, rotated to match the chosen first day. */
export function weekdayLabels(weekStart: WeekStart): string[] {
	const offset = weekStart === "monday" ? 0 : 6;
	const labels = isEnglish() ? WEEKDAY_LABELS_EN : WEEKDAY_LABELS;
	return Array.from({ length: 7 }, (_, index) => labels[(index + offset) % 7]);
}

/** How many days of the shown month have a note. */
export function markedCount(weeks: readonly (readonly CalendarCell[])[]): number {
	let count = 0;
	for (const week of weeks) {
		for (const cell of week) {
			if (cell.day !== null && cell.notes.length > 0) count += 1;
		}
	}
	return count;
}

/** The month `delta` months away, carrying into the year in either direction. */
export function shiftMonth(
	year: number,
	month: number,
	delta: number,
): { year: number; month: number } {
	const shifted = new Date(year, month + delta, 1);
	return { year: shifted.getFullYear(), month: shifted.getMonth() };
}
