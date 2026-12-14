/**
 * Grouping for the chart node.
 *
 * Kept pure and free of `obsidian` so the awkward parts, a note sitting in the
 * source folder itself, a tag whose sub-tags should count, a month with nothing
 * in it, are covered by tests rather than discovered on a dashboard.
 *
 * `scopeNotes` here is the one scoping rule every data node uses, the count,
 * the chart, the list, the timeline, the heatmap, so two nodes asked for the
 * same folder cannot report different numbers.
 */

import { isEnglish, t } from "../i18n.ts";
import { markScopes } from "./calendar.ts";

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
 * The accepted values, declared once.
 *
 * `specs.ts` builds the inspector's dropdowns out of these arrays rather than
 * repeating them, so the two cannot drift: adding a grouping here adds it to
 * the dropdown, and the test suite pins each array against the spec's options.
 */
export const CHART_SOURCES = ["folder", "tag", "all"] as const;
export const CHART_GROUPINGS = ["month", "folder", "tag", "property"] as const;
export const CHART_KINDS = ["bar", "column", "line", "pie"] as const;

export type ChartSource = (typeof CHART_SOURCES)[number];
export type ChartGroupBy = (typeof CHART_GROUPINGS)[number];
export type ChartKind = (typeof CHART_KINDS)[number];

/** What a bucket is called when the notes have no folder or tag to name it by. */
export const ROOT_LABEL = t("（根目录）", "(vault root)");

/** The slice that collects whatever `top` cut off, so a pie still sums to one. */
export const REST_LABEL = t("其他", "Other");

/** One note, reduced to the four things a chart can be built from. */
export interface ChartNote {
	path: string;
	/** Path of the containing folder; empty at the vault root. */
	folder: string;
	/** Creation time, in milliseconds. */
	ctime: number;
	/** Tags, each with its leading `#`. */
	tags: readonly string[];
	/**
	 * Frontmatter values, as strings, for the keys a node asked for.
	 *
	 * Optional because reading frontmatter is the one part of collecting notes
	 * that is not free: a chart grouped by folder must not pay for it, and the
	 * caller decides which keys it needs.
	 */
	values?: Readonly<Record<string, string>>;
}

export interface ChartBucket {
	label: string;
	value: number;
}

export interface ChartOptions {
	source: ChartSource;
	target: string;
	groupBy: ChartGroupBy;
	/** The frontmatter key to group by, when `groupBy` is `property`. */
	property?: string;
	top: number;
	now: Date;
	/**
	 * Inclusive bounds on a note's creation time, or null for no bound.
	 *
	 * Instants rather than dates: the caller turns a date field into the *end*
	 * of that day (`endOfDay`), because a range that stops at midnight on its
	 * last day loses that day's notes. Optional so that a chart with no range
	 * needs no ceremony.
	 */
	since?: Date | null;
	until?: Date | null;
}

/**
 * A tag matches itself and anything nested under it, the way `tag:#a` does in
 * Obsidian's own search: filtering by `#项目` should not silently miss
 * `#项目/进行中`.
 */
export function tagMatches(tags: readonly string[], target: string): boolean {
	const needle = normalizeTag(target);
	if (!needle) return false;
	return tags.some((tag) => tag === needle || tag.startsWith(`${needle}/`));
}

/** `项目` and `#项目` mean the same thing to a person typing in a field. */
export function normalizeTag(value: string): string {
	const text = value.trim();
	if (!text) return "";
	return text.startsWith("#") ? text : `#${text}`;
}

/** The notes a chart is built from. */
export function scopeNotes(
	notes: readonly ChartNote[],
	source: ChartSource,
	target: string,
): ChartNote[] {
	if (source === "all") return [...notes];

	const needle = target.trim().replace(/\/+$/, "");
	if (!needle) return [];

	if (source === "folder") {
		// A folder field may name several folders, the same way the calendar's
		// does: a body of work kept in an archive beside its current notes is
		// still one body of work, and asking for it twice is how you say so.
		const prefixes = markScopes(needle).map((scope) => `${scope}/`);
		if (prefixes.length === 0) return [];
		return notes.filter((note) => prefixes.some((prefix) => note.path.startsWith(prefix)));
	}

	return notes.filter((note) => tagMatches(note.tags, needle));
}

/**
 * The buckets to draw, already ordered.
 *
 * Months are a time series: the whole range comes back in calendar order,
 * including the empty months, because a gap is information. Every other
 * grouping is a ranking, so it is sorted by size and cut to `top`.
 */
export function buildChart(
	notes: readonly ChartNote[],
	options: ChartOptions,
): ChartBucket[] {
	const scoped = withinRange(
		scopeNotes(notes, options.source, options.target),
		options.since,
		options.until,
	);

	if (options.groupBy === "month") return byMonth(scoped, options);

	const counts = new Map<string, number>();
	for (const note of scoped) {
		for (const label of labelsFor(note, options)) {
			counts.set(label, (counts.get(label) ?? 0) + 1);
		}
	}

	return [...counts]
		.map(([label, value]) => ({ label, value }))
		// Ties break on the label, not on vault order: otherwise the same chart
		// reshuffles itself between reloads for no reason the reader can see.
		// A plain code-unit comparison rather than `localeCompare`, so the order
		// does not depend on which ICU data the runtime happens to ship.
		.sort((a, b) => b.value - a.value || (a.label < b.label ? -1 : a.label > b.label ? 1 : 0))
		.slice(0, Math.max(options.top, 1));
}

function labelsFor(note: ChartNote, options: ChartOptions): string[] {
	if (options.groupBy === "tag") {
		return note.tags.map((tag) => tag.replace(/^#/, ""));
	}
	if (options.groupBy === "property") {
		return propertyLabels(note, options.property);
	}
	return [folderLabel(note, options.source, options.target)];
}

/** What a bucket is called when the grouped property is missing or blank. */
export const EMPTY_LABEL = t("（未填写）", "(empty)");

/**
 * The values a note has for the grouped property.
 *
 * A key can hold several values. A note may write `type: 个人,写作项目`, so
 * commas split, the same way one note counts under several tags. A note that
 * does not fill the key is its own bucket rather than being dropped: "not
 * filled in" is a fact about the vault, and hiding it would make the rest of
 * the chart look complete.
 */
function propertyLabels(note: ChartNote, key: string | undefined): string[] {
	const raw = key ? note.values?.[key] ?? "" : "";
	const values = raw
		.split(/[,，]/)
		.map((value) => value.trim())
		.filter(Boolean);
	return values.length > 0 ? values : [EMPTY_LABEL];
}

/**
 * The first folder below the scope, so a chart of `400-项目笔记` reads as
 * "420-公司项目" rather than repeating the prefix on every row.
 */
function folderLabel(note: ChartNote, source: ChartSource, target: string): string {
	let rest = note.folder;

	if (source === "folder") {
		// Several folders read as one collection, so strip whichever one holds
		// the note. The longest scope wins when one sits inside another.
		const scopes = markScopes(target)
			.map((scope) => scope.trim().replace(/\/+$/, ""))
			.filter((scope) => scope !== "")
			.sort((a, b) => b.length - a.length);
		for (const scope of scopes) {
			if (rest === scope) return ROOT_LABEL;
			if (rest.startsWith(`${scope}/`)) {
				rest = rest.slice(scope.length + 1);
				break;
			}
		}
	}

	const first = rest.split("/")[0];
	return first || ROOT_LABEL;
}

/**
 * The notes inside the range, if one was given. Both ends are inclusive.
 *
 * Exported because the count offers the same range: "本月新增 12 篇" is the
 * question a plain count cannot answer, and it should answer it with the same
 * rule the chart's range follows, created time with both ends inclusive, rather
 * than with a second interpretation of the same two fields.
 */
export function withinRange(
	notes: readonly ChartNote[],
	since: Date | null | undefined,
	until: Date | null | undefined,
): ChartNote[] {
	const from = since?.getTime() ?? null;
	const to = until?.getTime() ?? null;
	if (from === null && to === null) return [...notes];

	return notes.filter((note) => {
		if (from !== null && note.ctime < from) return false;
		if (to !== null && note.ctime > to) return false;
		return true;
	});
}

/**
 * A month series over the range, or over the current year when there is none.
 *
 * Naming a range moves the axis with it, so `2024-01-01`–`2024-12-31` draws
 * 2024 rather than this year's twelve months with 2024's notes filtered out of
 * them. A range that runs backwards draws nothing at all, which is what it
 * says.
 */
function byMonth(notes: readonly ChartNote[], options: ChartOptions): ChartBucket[] {
	const start = options.since ?? new Date(options.now.getFullYear(), 0, 1);
	const end =
		options.until ?? new Date(options.now.getFullYear(), 11, 31, 23, 59, 59, 999);
	if (end.getTime() < start.getTime()) return [];

	const months = monthsBetween(start, end);
	const at = new Map(months.map((month, index) => [`${month.year}-${month.month}`, index]));
	const counts = new Array<number>(months.length).fill(0);

	for (const note of notes) {
		const date = new Date(note.ctime);
		const index = at.get(`${date.getFullYear()}-${date.getMonth()}`);
		if (index !== undefined) counts[index] += 1;
	}

	// `01 月` reads best over one year; a series that crosses into another needs
	// the year on the label, and the two formats never mix within one chart.
	const withYear = months[0].year !== months[months.length - 1].year;
	return months.map((month, index) => ({
		label: withYear
			? `${month.year}-${String(month.month + 1).padStart(2, "0")}`
			: isEnglish()
				? MONTHS_SHORT[month.month]
				: `${String(month.month + 1).padStart(2, "0")} 月`,
		value: counts[index],
	}));
}

/** Every month from `start`'s to `end`'s, in order. */
function monthsBetween(start: Date, end: Date): Array<{ year: number; month: number }> {
	const months: Array<{ year: number; month: number }> = [];
	const last = { year: end.getFullYear(), month: end.getMonth() };
	let year = start.getFullYear();
	let month = start.getMonth();

	while (year < last.year || (year === last.year && month <= last.month)) {
		months.push({ year, month });
		month += 1;
		if (month === 12) {
			month = 0;
			year += 1;
		}
	}

	return months;
}

export interface PieSlice extends ChartBucket {
	/** This slice's share of the whole, 0..1. */
	fraction: number;
	/** Where the slice begins, as a share of the circle, 0..1. */
	start: number;
}

/**
 * The slices of a pie, with their shares and where each one begins.
 *
 * The running offset is computed here rather than in the renderer because it is
 * the part that goes wrong: a pie whose slices are each the right size but laid
 * end to end wrongly looks like a data error rather than a drawing bug.
 *
 * `top` cuts a ranking, so the remainder comes back as 其他. A pie is read as
 * the whole, and one that silently showed only the top eight folders would be a
 * lie about the shape of the vault. A month series is a timeline, not a
 * ranking, so it is never cut.
 */
export function pieSlices(
	notes: readonly ChartNote[],
	options: ChartOptions,
): { slices: PieSlice[]; total: number } {
	// Every bucket, then cut here: `buildChart` cannot report what it dropped,
	// and asking it for everything is cheaper than changing its return type.
	const all = buildChart(notes, { ...options, top: Infinity });
	const kept =
		options.groupBy === "month" ? all : all.slice(0, Math.max(options.top, 1));
	const rest = all
		.slice(kept.length)
		.reduce((sum, bucket) => sum + bucket.value, 0);
	const buckets = rest > 0 ? [...kept, { label: REST_LABEL, value: rest }] : kept;

	const total = buckets.reduce((sum, bucket) => sum + bucket.value, 0);
	if (total <= 0) return { slices: [], total: 0 };

	let start = 0;
	const slices = buckets.map((bucket) => {
		const fraction = bucket.value / total;
		const slice = { ...bucket, fraction, start };
		start += fraction;
		return slice;
	});

	return { slices, total };
}
