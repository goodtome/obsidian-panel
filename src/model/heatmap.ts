/**
 * The contribution grid: how many notes a day has, laid out a year at a time.
 *
 * Kept pure and free of `obsidian` so the parts that are easy to get wrong, the
 * year that starts mid-week, a leap day, a day with no note in it against a day
 * with one, a scope that matches everything, are covered by tests rather than
 * discovered on a homepage.
 *
 * What is counted is decided by the caller: a note's creation day by default,
 * so the grid answers "how much did I write on this day" rather than "when did I
 * last touch it", which a vault-wide re-save would answer with a solid block.
 */

import { dayKey, leadingDateKey } from "./calendar.ts";
import { scopeNotes } from "./chart.ts";
import type { ChartNote } from "./chart.ts";
import { isEnglish } from "../i18n.ts";
import type { NoteSource } from "./noteList.ts";

const MONTHS_SHORT = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec",
];

/**
 * A note with both of the timestamps this can count, and its filename.
 *
 * `ChartNote` carries only the creation time, because that is what a chart
 * groups by; a grid that can also show "what I worked on" needs the last write
 * too, and one that counts daily notes needs the date the *file* is named after
 * rather than the day it arrived on disk. Asking for both here rather than
 * widening `ChartNote` keeps every other data node's input as narrow as it was.
 */
export interface HeatmapNote extends ChartNote {
	mtime: number;
	/** The file name, with or without `.md`. */
	basename: string;
}

/**
 * Which day a note counts for.
 *
 * `auto` is not laziness, and neither is `filename`:
 *
 *  - A folder or tag is a body of work, and the day the work arrived is its
 *    creation day. For a daily review that is the wrong day a surprising amount
 *    of the time. This vault's 2024 and 2025 reviews were imported in one go, so
 *    402 of them share a `ctime` of 2025-09-10 and the real dates are in the file
 *    names. Hence `filename` first: a note named after a date belongs to that
 *    date, which is the only reading that survives a re-import.
 *  - The whole vault is everything ever imported, where creation time is the
 *    import and the last write is the only thing left that is about a person.
 */
export const HEATMAP_COUNTS = ["auto", "filename", "created", "modified"] as const;
export type HeatmapCount = (typeof HEATMAP_COUNTS)[number];

/** How a date is read off a note. `filename` is `null` when the name has no date. */
export type HeatmapField = "filename" | "ctime" | "mtime";

/** Resolve `auto` against the scope; `all` means the vault, not a body of work. */
export function heatmapField(count: HeatmapCount, source: NoteSource): HeatmapField {
	if (count === "created") return "ctime";
	if (count === "modified") return "mtime";
	if (count === "filename") return "filename";
	return source === "all" ? "mtime" : "filename";
}

/**
 * How far back the grid reaches, in days.
 *
 * Strings, not numbers, because a select's values are strings all the way from
 * the inspector to the file, and a prop that is sometimes `182` and sometimes
 * `"182"` is exactly the kind of quiet mismatch the registry's `selectProp`
 * exists to prevent. `windowDays` turns the chosen one back into a number.
 */
export const HEATMAP_WINDOWS = ["90", "182", "365"] as const;
export type HeatmapWindow = (typeof HEATMAP_WINDOWS)[number];

/** The chosen span in days; anything unrecognised falls back to half a year. */
export function windowDays(window: string): number {
	const days = Number(window);
	return Number.isFinite(days) && days >= 1 ? Math.floor(days) : 182;
}

/** The first column's weekday, the same choice the calendar offers. */
export const HEATMAP_WEEK_STARTS = ["monday", "sunday"] as const;
export type HeatmapWeekStart = (typeof HEATMAP_WEEK_STARTS)[number];

/** One day of the grid. Days with no note are present, with `count: 0`. */
export interface HeatmapDay {
	/** `YYYYMMDD`, the same key the calendar marks days with. */
	key: string;
	/** The day as `YYYY-MM-DD`, for a tooltip; the key is for lookup. */
	label: string;
	/** A local `Date` at midnight, for weekday and column arithmetic. */
	date: Date;
	count: number;
	/** 0 for a day with nothing, 1–4 for the quarter a day falls into. */
	level: number;
}

export interface HeatmapWeek {
	/** Seven days, or fewer in the last column, which ends on the day asked for. */
	days: readonly HeatmapDay[];
}

export interface HeatmapGrid {
	weeks: readonly HeatmapWeek[];
	/** Every day in the range, in order, without padding. */
	days: readonly HeatmapDay[];
	/** Month labels: which column to put each one over, and what it says. */
	months: ReadonlyArray<{ column: number; label: string }>;
	/** The busiest day's count, which is what `level` is relative to. */
	max: number;
	total: number;
	/** Days in the range with at least one note. */
	active: number;
	/** The current run of days with a note, ending on the last day. */
	streak: number;
	from: Date;
	to: Date;
}

/** Two characters for a number, so `2026-1-3` reads as the same width as `2026-12-31`. */
function pad(value: number): string {
	return String(value).padStart(2, "0");
}

/**
 * The range a heatmap covers, aligned to whole weeks and ending on `to`.
 *
 * The start moves back to the first day of a week, so every column holds seven
 * days and the rows line up under the weekday labels. The end does not move: the
 * last column is the week you are in, and its remaining days are simply not
 * drawn.
 */
export function heatmapRange(to: Date, days: number, weekStart: "monday" | "sunday"): {
	from: Date;
	to: Date;
} {
	const end = new Date(to.getFullYear(), to.getMonth(), to.getDate());
	const wanted = Math.max(1, Math.floor(days));
	const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - (wanted - 1));

	// Move back to the first day of a week, so every column holds seven days and
	// the rows line up under the weekday labels.
	const offset = weekStart === "monday" ? 1 : 0;
	const lead = (start.getDay() - offset + 7) % 7;
	return {
		from: new Date(start.getFullYear(), start.getMonth(), start.getDate() - lead),
		to: end,
	};
}

/** `YYYY-MM-DD` for a local day. */
export function heatmapLabel(date: Date): string {
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * The quarter a count falls in, on a scale shared by the whole grid.
 *
 * `max` rather than a fixed threshold: what counts as a busy day depends on the
 * vault, and a scope of forty notes a day would otherwise be one solid colour.
 * Anything above zero is at least level 1, so "some" never looks like "none".
 */
export function heatmapLevel(count: number, max: number): number {
	if (count <= 0) return 0;
	if (max <= 0) return 1;
	return Math.max(1, Math.min(4, Math.ceil((count / max) * 4)));
}

/**
 * How many notes fall on each local day.
 *
 * Keyed by the same `YYYYMMDD` the calendar uses, so the two can be compared by
 * hand when something looks off.
 *
 * A note whose date cannot be read is dropped rather than bucketed somewhere: in
 * `filename` mode that means a note not named after a date is not on this grid
 * at all, which is the honest answer. The grid is about days, not about files.
 */
export function countByDay(
	notes: readonly HeatmapNote[],
	field: HeatmapField,
): Map<string, number> {
	const counts = new Map<string, number>();
	for (const note of notes) {
		const key = keyOf(note, field);
		if (!key) continue;
		counts.set(key, (counts.get(key) ?? 0) + 1);
	}
	return counts;
}

/** The day a note counts for under one reading, or `null` when it has none. */
function keyOf(note: HeatmapNote, field: HeatmapField): string | null {
	if (field === "filename") return leadingDateKey(note.basename);
	const at = new Date(note[field]);
	if (Number.isNaN(at.getTime())) return null;
	return dayKey(at.getFullYear(), at.getMonth(), at.getDate());
}

export interface HeatmapOptions {
	to: Date;
	days: number;
	weekStart: "monday" | "sunday";
	/** Which day a note counts for. `auto` is resolved by the caller. */
	field: HeatmapField;
}

/**
 * The grid, from the notes in scope.
 *
 * The scoping is `scopeNotes`, the same function a count, a chart and a list
 * use, so `#项目` here holds exactly the notes a count of `#项目` reports.
 */
export function buildHeatmap(
	notes: readonly HeatmapNote[],
	query: { source: NoteSource; target: string },
	options: HeatmapOptions,
): HeatmapGrid {
	const scoped = scopeNotes(notes, query.source, query.target) as HeatmapNote[];
	const counts = countByDay(scoped, options.field);
	const { from, to } = heatmapRange(options.to, options.days, options.weekStart);

	const days: HeatmapDay[] = [];
	const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate());
	while (cursor.getTime() <= to.getTime()) {
		const key = dayKey(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
		days.push({
			key,
			label: heatmapLabel(cursor),
			date: new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate()),
			count: counts.get(key) ?? 0,
			level: 0,
		});
		cursor.setDate(cursor.getDate() + 1);
	}

	const max = days.reduce((peak, day) => Math.max(peak, day.count), 0);
	for (const day of days) day.level = heatmapLevel(day.count, max);

	const weeks: HeatmapWeek[] = [];
	for (let i = 0; i < days.length; i += 7) weeks.push({ days: days.slice(i, i + 7) });

	return {
		weeks,
		days,
		months: monthLabels(weeks),
		max,
		total: days.reduce((sum, day) => sum + day.count, 0),
		active: days.filter((day) => day.count > 0).length,
		streak: currentStreak(days),
		from,
		to,
	};
}

/**
 * A label over the first column of each month.
 *
 * The column a month starts in is the first one whose top day falls in it,
 * not the column containing the 1st as a day in the middle, which would put the
 * label over a column that is mostly the month before. The label takes about
 * two columns' width, so a month that begins right after the previous label
 * (a February that starts on a week boundary two columns later) is skipped
 * rather than written on top of it.
 */
function monthLabels(weeks: readonly HeatmapWeek[]): Array<{ column: number; label: string }> {
	const labels: Array<{ column: number; label: string }> = [];
	let last = -2;
	let previous = Number.NaN;
	weeks.forEach((week, column) => {
		const first = week.days[0];
		if (!first) return;
		const month = first.date.getFullYear() * 12 + first.date.getMonth();
		if (month === previous) return;
		previous = month;
		if (column - last < 2) return;
		const monthIndex = first.date.getMonth();
		labels.push({
			column,
			label: isEnglish() ? MONTHS_SHORT[monthIndex] : `${monthIndex + 1}月`,
		});
		last = column;
	});
	return labels;
}

/**
 * Days in a row with a note, counting back from the last day in range.
 *
 * The last day itself may be today with nothing written yet. A streak that
 * reset every morning until the first note of the day would read as a bug. So a
 * zero on the final day is stepped over once, and only a zero before it ends the
 * run.
 */
function currentStreak(days: readonly HeatmapDay[]): number {
	let index = days.length - 1;
	if (index >= 0 && days[index].count === 0) index -= 1;
	let streak = 0;
	while (index >= 0 && days[index].count > 0) {
		streak += 1;
		index -= 1;
	}
	return streak;
}

