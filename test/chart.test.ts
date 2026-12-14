import assert from "node:assert/strict";
import test from "node:test";

import {
	EMPTY_LABEL,
	REST_LABEL,
	ROOT_LABEL,
	buildChart,
	normalizeTag,
	pieSlices,
	scopeNotes,
	tagMatches,
	withinRange,
} from "../src/model/chart.ts";
import type { ChartNote, ChartOptions } from "../src/model/chart.ts";
import { endOfDay } from "../src/model/dates.ts";

function note(path: string, ctime = 0, tags: string[] = []): ChartNote {
	const cut = path.lastIndexOf("/");
	return {
		path,
		folder: cut === -1 ? "" : path.slice(0, cut),
		ctime,
		tags,
	};
}

const NOTES: ChartNote[] = [
	note("400-项目笔记/420-公司项目/a.md", Date.UTC(2026, 0, 15), ["#工作"]),
	note("400-项目笔记/420-公司项目/b.md", Date.UTC(2026, 0, 20), ["#工作", "#项目/进行中"]),
	note("400-项目笔记/450-学习项目/c.md", Date.UTC(2026, 2, 2), ["#学习"]),
	note("400-项目笔记/d.md", Date.UTC(2026, 2, 9), []),
	note("200-永久笔记/e.md", Date.UTC(2025, 5, 1), ["#工作"]),
];

const NOW = new Date(2026, 10, 2);

test("tagMatches matches a tag and anything nested under it", () => {
	assert.equal(tagMatches(["#项目/进行中"], "项目"), true);
	assert.equal(tagMatches(["#项目/进行中"], "#项目"), true);
	assert.equal(tagMatches(["#项目管理"], "项目"), false);
	assert.equal(tagMatches(["#工作"], "项目"), false);
	assert.equal(tagMatches(["#工作"], ""), false);
});

test("normalizeTag accepts a tag with or without the hash", () => {
	assert.equal(normalizeTag("项目"), "#项目");
	assert.equal(normalizeTag("  #项目  "), "#项目");
	assert.equal(normalizeTag(""), "");
});

test("scopeNotes keeps only the notes under a folder", () => {
	const scoped = scopeNotes(NOTES, "folder", "400-项目笔记");
	assert.deepEqual(
		scoped.map((n) => n.path),
		[
			"400-项目笔记/420-公司项目/a.md",
			"400-项目笔记/420-公司项目/b.md",
			"400-项目笔记/450-学习项目/c.md",
			"400-项目笔记/d.md",
		],
	);
});

test("grouping by a property splits several values and buckets the missing ones", () => {
	const notes: ChartNote[] = [
		{ ...note("a.md"), values: { type: "个人,写作项目" } },
		{ ...note("b.md"), values: { type: "个人" } },
		{ ...note("c.md"), values: {} },
	];
	const buckets = buildChart(notes, {
		source: "all",
		target: "",
		groupBy: "property",
		property: "type",
		top: 10,
		now: NOW,
		since: null,
		until: null,
	});

	// `个人,写作项目` counts once under each value, the way a note with two tags
	// does; a note that never filled the key is still visible as its own bucket.
	assert.deepEqual(buckets, [
		{ label: "个人", value: 2 },
		{ label: "写作项目", value: 1 },
		{ label: EMPTY_LABEL, value: 1 },
	]);
});

test("a blank property name puts everything in one bucket instead of throwing", () => {
	const notes: ChartNote[] = [{ ...note("a.md"), values: { type: "个人" } }];
	const buckets = buildChart(notes, {
		source: "all",
		target: "",
		groupBy: "property",
		property: "",
		top: 10,
		now: NOW,
		since: null,
		until: null,
	});
	assert.deepEqual(buckets, [{ label: EMPTY_LABEL, value: 1 }]);
});

test("withinRange keeps both ends and drops what is outside", () => {
	// `until` is the end of the day, which is what the chart and the count both
	// pass: a range that stopped at midnight would lose its last day.
	const since = new Date(Date.UTC(2026, 0, 15));
	const until = endOfDay(new Date(Date.UTC(2026, 0, 20)));
	assert.deepEqual(
		withinRange(NOTES, since, until).map((n) => n.path),
		["400-项目笔记/420-公司项目/a.md", "400-项目笔记/420-公司项目/b.md"],
	);

	// A one-ended range is a range; no range keeps everything.
	assert.equal(withinRange(NOTES, since, null).length, 4);
	assert.equal(withinRange(NOTES, null, until).length, 3);
	assert.equal(withinRange(NOTES, null, null).length, NOTES.length);
	// Backwards draws nothing, which is what it says.
	assert.equal(withinRange(NOTES, until, since).length, 0);
});

test("scopeNotes matches a folder prefix, not a name that merely starts the same", () => {
	// `400-项目笔记备份` must not be counted as part of `400-项目笔记`.
	const scoped = scopeNotes(
		[note("400-项目笔记备份/x.md"), note("400-项目笔记/y.md")],
		"folder",
		"400-项目笔记",
	);
	assert.deepEqual(scoped.map((n) => n.path), ["400-项目笔记/y.md"]);
});

test("scopeNotes reads a folder field that names more than one folder", () => {
	// The same spelling the calendar's folder field takes, because a body of
	// work is often split between its current notes and an archive.
	const notes = [
		note("日复盘/20260101.md"),
		note("归档/日复盘/20240101.md"),
		note("日复盘备份/20230101.md"),
		note("200-永久笔记/x.md"),
	];
	const scoped = scopeNotes(notes, "folder", "日复盘, 归档/日复盘");
	assert.deepEqual(scoped.map((n) => n.path), [
		"日复盘/20260101.md",
		"归档/日复盘/20240101.md",
	]);

	// A newline or a full-width comma separates them just as well.
	assert.equal(scopeNotes(notes, "folder", "日复盘\n归档/日复盘").length, 2);
	assert.equal(scopeNotes(notes, "folder", "日复盘，归档/日复盘").length, 2);

	// Separators with nothing between them name no folder at all, which matches
	// nothing rather than everything.
	assert.deepEqual(scopeNotes(notes, "folder", " , "), []);
});

test("scopeNotes returns nothing for an empty target", () => {
	assert.deepEqual(scopeNotes(NOTES, "folder", ""), []);
	assert.deepEqual(scopeNotes(NOTES, "folder", "   "), []);
	assert.deepEqual(scopeNotes(NOTES, "tag", ""), []);
});

test("scopeNotes with 'all' keeps everything", () => {
	assert.equal(scopeNotes(NOTES, "all", "").length, NOTES.length);
});

test("buildChart groups by the first folder below the scope", () => {
	const buckets = buildChart(NOTES, {
		source: "folder",
		target: "400-项目笔记",
		groupBy: "folder",
		top: 8,
		now: NOW,
	});
	// The two single-note buckets tie; the catch-all sorts last by code unit.
	assert.deepEqual(buckets, [
		{ label: "420-公司项目", value: 2 },
		{ label: "450-学习项目", value: 1 },
		{ label: ROOT_LABEL, value: 1 },
	]);
});

test("buildChart sorts by size and cuts to `top`", () => {
	const buckets = buildChart(NOTES, {
		source: "folder",
		target: "400-项目笔记",
		groupBy: "folder",
		top: 2,
		now: NOW,
	});
	assert.equal(buckets.length, 2);
	assert.deepEqual(
		buckets.map((b) => b.label),
		["420-公司项目", "450-学习项目"],
	);
});

test("buildChart breaks ties on the label, not on vault order", () => {
	const buckets = buildChart(
		[note("z/b.md"), note("a/b.md"), note("m/b.md"), note("a/a.md")],
		{ source: "all", target: "", groupBy: "folder", top: 8, now: NOW },
	);
	assert.deepEqual(
		buckets.map((b) => `${b.label}:${b.value}`),
		["a:2", "m:1", "z:1"],
	);
});

test("buildChart returns all twelve months in order, empty ones included", () => {
	const buckets = buildChart(NOTES, {
		source: "folder",
		target: "400-项目笔记",
		groupBy: "month",
		top: 3,
		now: NOW,
	});
	assert.equal(buckets.length, 12);
	assert.equal(buckets[0].label, "01 月");
	assert.equal(buckets[0].value, 2);
	assert.equal(buckets[2].value, 2);
	assert.equal(buckets[1].value, 0);
	// Months of another year are outside the window entirely.
	assert.equal(
		buckets.reduce((sum, b) => sum + b.value, 0),
		4,
	);
});

test("buildChart counts a note once per tag when grouping by tag", () => {
	const buckets = buildChart(NOTES, {
		source: "folder",
		target: "400-项目笔记",
		groupBy: "tag",
		top: 8,
		now: NOW,
	});
	assert.deepEqual(buckets, [
		{ label: "工作", value: 2 },
		{ label: "学习", value: 1 },
		{ label: "项目/进行中", value: 1 },
	]);
});

test("buildChart on an empty scope returns an empty list", () => {
	assert.deepEqual(
		buildChart(NOTES, {
			source: "folder",
			target: "没有这个文件夹",
			groupBy: "folder",
			top: 8,
			now: NOW,
		}),
		[],
	);
});

test("buildChart treats a nonsense `top` as at least one bucket", () => {
	const buckets = buildChart(NOTES, {
		source: "all",
		target: "",
		groupBy: "folder",
		top: 0,
		now: NOW,
	});
	assert.equal(buckets.length, 1);
});

test("buildChart labels a vault-root note rather than dropping it", () => {
	const buckets = buildChart([note("loose.md")], {
		source: "all",
		target: "",
		groupBy: "folder",
		top: 8,
		now: NOW,
	});
	assert.deepEqual(buckets, [{ label: ROOT_LABEL, value: 1 }]);
});

/** Local-time creation stamps, because the range and the month are both local. */
const DATED: ChartNote[] = [
	note("日记/2024-01-13_每日计划复盘.md", new Date(2024, 0, 13, 9).getTime()),
	note("日记/2024-06-30.md", new Date(2024, 5, 30, 23, 30).getTime()),
	note("日记/2024-07-01.md", new Date(2024, 6, 1, 0, 30).getTime()),
	note("日记/2025-03-05.md", new Date(2025, 2, 5, 12).getTime()),
];

const ALL: Omit<ChartOptions, "groupBy"> = {
	source: "all",
	target: "",
	top: 8,
	now: NOW,
};

test("a range keeps the notes inside it and drops the rest", () => {
	const buckets = buildChart(DATED, {
		...ALL,
		groupBy: "folder",
		since: new Date(2024, 0, 1),
		until: endOfDay(new Date(2024, 11, 31)),
	});
	assert.deepEqual(buckets, [{ label: "日记", value: 3 }]);
});

test("a range that names a day includes the whole of it", () => {
	const buckets = buildChart(DATED, {
		...ALL,
		groupBy: "folder",
		since: new Date(2024, 5, 30),
		until: endOfDay(new Date(2024, 5, 30)),
	});
	// The 23:30 note counts; the 00:30 note the next morning does not.
	assert.deepEqual(buckets, [{ label: "日记", value: 1 }]);
});

test("a month series follows the range instead of the current year", () => {
	const buckets = buildChart(DATED, {
		...ALL,
		groupBy: "month",
		since: new Date(2024, 0, 1),
		until: endOfDay(new Date(2024, 11, 31)),
	});
	assert.equal(buckets.length, 12);
	assert.equal(buckets[0].label, "01 月");
	assert.deepEqual(
		buckets.map((bucket) => bucket.value),
		[1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0],
	);
});

test("a month series over more than one year puts the year on the label", () => {
	const buckets = buildChart(DATED, {
		...ALL,
		groupBy: "month",
		since: new Date(2024, 11, 1),
		until: endOfDay(new Date(2025, 2, 31)),
	});
	assert.deepEqual(
		buckets.map((bucket) => bucket.label),
		["2024-12", "2025-01", "2025-02", "2025-03"],
	);
	assert.deepEqual(
		buckets.map((bucket) => bucket.value),
		[0, 0, 0, 1],
	);
});

test("a range with no end runs to the end of the current year", () => {
	const buckets = buildChart(DATED, {
		...ALL,
		groupBy: "month",
		since: new Date(2026, 9, 1),
	});
	assert.deepEqual(
		buckets.map((bucket) => bucket.label),
		["10 月", "11 月", "12 月"],
	);
});

test("a range that runs backwards draws nothing", () => {
	const backwards = { since: new Date(2024, 5, 1), until: new Date(2024, 0, 1) };
	assert.deepEqual(buildChart(DATED, { ...ALL, groupBy: "month", ...backwards }), []);
	assert.deepEqual(buildChart(DATED, { ...ALL, groupBy: "folder", ...backwards }), []);
});

test("a range narrows a ranking as well as a timeline", () => {
	const buckets = buildChart(NOTES, {
		source: "folder",
		target: "400-项目笔记",
		groupBy: "folder",
		top: 8,
		now: NOW,
		since: new Date(2026, 2, 1),
	});
	// Only the two March notes are left, so the January folder is gone.
	assert.deepEqual(buckets, [
		{ label: "450-学习项目", value: 1 },
		{ label: ROOT_LABEL, value: 1 },
	]);
});

test("pieSlices lays the slices end to end", () => {
	const { slices, total } = pieSlices(NOTES, {
		source: "folder",
		target: "400-项目笔记",
		groupBy: "folder",
		top: 8,
		now: NOW,
	});
	assert.equal(total, 4);
	assert.deepEqual(
		slices.map((slice) => [slice.label, slice.value, slice.fraction, slice.start]),
		[
			["420-公司项目", 2, 0.5, 0],
			["450-学习项目", 1, 0.25, 0.5],
			[ROOT_LABEL, 1, 0.25, 0.75],
		],
	);
	assert.equal(
		slices.reduce((sum, slice) => sum + slice.fraction, 0),
		1,
		"the shares have to add up to the whole circle",
	);
});

test("pieSlices adds up what `top` cut off instead of dropping it", () => {
	const { slices, total } = pieSlices(NOTES, {
		source: "folder",
		target: "400-项目笔记",
		groupBy: "folder",
		top: 1,
		now: NOW,
	});
	assert.deepEqual(
		slices.map((slice) => `${slice.label}:${slice.value}`),
		["420-公司项目:2", `${REST_LABEL}:2`],
	);
	assert.equal(total, 4, "the pie still sums to the whole scope");
	assert.equal(slices[1].start, 0.5);
});

test("pieSlices never cuts a month series", () => {
	const { slices, total } = pieSlices(NOTES, {
		source: "folder",
		target: "400-项目笔记",
		groupBy: "month",
		top: 2,
		now: NOW,
	});
	assert.equal(slices.length, 12, "a timeline is not a ranking");
	assert.equal(total, 4);
	assert.equal(slices.some((slice) => slice.label === REST_LABEL), false);
});

test("pieSlices has nothing to draw when the scope or range is empty", () => {
	const empty = pieSlices(DATED, { ...ALL, groupBy: "folder", since: new Date(2030, 0, 1) });
	assert.deepEqual(empty, { slices: [], total: 0 });
	assert.deepEqual(pieSlices([], { ...ALL, groupBy: "month" }), { slices: [], total: 0 });
});
